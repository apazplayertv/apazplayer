import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "@supabase/supabase-js";

const PROJECT_URL=Deno.env.get("SUPABASE_URL")!;
const secretKeys=JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS")||"{}");
const ADMIN_KEY=secretKeys.default||Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const admin=createClient(PROJECT_URL,ADMIN_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const allowedOrigins=new Set(["https://apazplayer.vercel.app","http://127.0.0.1:4174","http://localhost:4174"]);
const encoder=new TextEncoder();

class ApiError extends Error { constructor(message:string,public status=400){super(message);} }
const json=(body:unknown,status=200,origin="")=>new Response(JSON.stringify(body),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store",...(allowedOrigins.has(origin)?{"Access-Control-Allow-Origin":origin,"Vary":"Origin"}:{})}});
const uuid=(value:string)=>/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const clean=(value:unknown,max=300)=>String(value??"").trim().slice(0,max);
const asInt=(value:unknown)=>Number.isFinite(Number(value))?Math.max(0,Math.trunc(Number(value))):0;

function isPrivateIp(ip:string){
  const v=ip.toLowerCase();
  if(v.includes(":"))return v==="::1"||v.startsWith("fe80:")||v.startsWith("fc")||v.startsWith("fd")||v==="::";
  const p=v.split(".").map(Number);if(p.length!==4||p.some(n=>!Number.isInteger(n)||n<0||n>255))return true;
  return p[0]===0||p[0]===10||p[0]===127||p[0]>=224||(p[0]===169&&p[1]===254)||(p[0]===172&&p[1]>=16&&p[1]<=31)||(p[0]===192&&p[1]===168)||(p[0]===100&&p[1]>=64&&p[1]<=127);
}
async function validateRemote(raw:string){
  let url:URL;try{url=new URL(raw);}catch{throw new ApiError("L’adresse du fournisseur n’est pas valide.");}
  if(!["http:","https:"].includes(url.protocol)||url.username||url.password)throw new ApiError("Seules les adresses HTTP ou HTTPS sans identifiants intégrés sont acceptées.");
  const host=url.hostname.replace(/^\[|\]$/g,"");
  if(host==="localhost"||host.endsWith(".local")||(/^\d+[.:]/.test(host)&&isPrivateIp(host)))throw new ApiError("Cette adresse réseau privée n’est pas autorisée.");
  if(!/^\d+[.:]/.test(host)){
    const lookups=await Promise.allSettled([Deno.resolveDns(host,"A"),Deno.resolveDns(host,"AAAA")]);
    const resolved=lookups.flatMap(result=>result.status==="fulfilled"?result.value:[]);
    if(!resolved.length||resolved.some(isPrivateIp))throw new ApiError("L’adresse du fournisseur pointe vers un réseau non autorisé.");
  }
  return url;
}
async function remoteFetch(raw:string,limit=40*1024*1024){
  let url=await validateRemote(raw);
  for(let redirect=0;redirect<4;redirect++){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),45000);
    let response:Response;
    try{response=await fetch(url,{redirect:"manual",signal:controller.signal,headers:{"User-Agent":"ApazPlayer/0.5"}});}catch(e){clearTimeout(timer);throw new ApiError(e instanceof DOMException&&e.name==="AbortError"?"Le fournisseur met trop de temps à répondre.":"Le fournisseur est injoignable.",502);}clearTimeout(timer);
    if(response.status>=300&&response.status<400){const location=response.headers.get("location");if(!location)throw new ApiError("Redirection fournisseur invalide.",502);url=await validateRemote(new URL(location,url).href);continue;}
    if(!response.ok)throw new ApiError(`Le fournisseur a répondu avec l’erreur ${response.status}.`,502);
    const announced=Number(response.headers.get("content-length")||0);if(announced>limit)throw new ApiError("Le catalogue du fournisseur est trop volumineux.",413);
    const bytes=new Uint8Array(await response.arrayBuffer());if(bytes.byteLength>limit)throw new ApiError("Le catalogue du fournisseur est trop volumineux.",413);
    return {bytes,url,response};
  }
  throw new ApiError("Le fournisseur effectue trop de redirections.",502);
}
async function fetchText(url:string){const {bytes}=await remoteFetch(url);return new TextDecoder().decode(bytes);}
async function fetchJson(url:string){const text=await fetchText(url);try{return JSON.parse(text);}catch{throw new ApiError("La réponse du fournisseur n’est pas exploitable.",502);}}
async function digest(value:string){const hash=await crypto.subtle.digest("SHA-256",encoder.encode(value));return [...new Uint8Array(hash)].map(x=>x.toString(16).padStart(2,"0")).join("").slice(0,32);}
function publicImage(raw:unknown,provider:URL){try{const u=new URL(String(raw||""));if(!["http:","https:"].includes(u.protocol))return null;if(u.origin===provider.origin&&[...u.searchParams.keys()].some(k=>/user|pass|token|auth|key/i.test(k)))return null;return u.href.slice(0,2000);}catch{return null;}}
function m3uRows(text:string){
  const lines=text.replace(/^\uFEFF/,"").split(/\r?\n/),rows:any[]=[];let meta:any=null;
  for(const original of lines){const line=original.trim();if(!line)continue;if(line.startsWith("#EXTINF:")){const attrs:any={};for(const m of line.matchAll(/([\w-]+)="([^"]*)"/g))attrs[m[1]]=m[2];meta={name:clean(line.slice(line.lastIndexOf(",")+1),300)||"Chaîne sans nom",category:clean(attrs["group-title"]||"Autres",120),logo:attrs["tvg-logo"]};}else if(!line.startsWith("#")&&meta){rows.push({...meta,url:line});meta=null;}}
  if(!rows.length)throw new ApiError("Cette playlist M3U ne contient aucune entrée lisible.");return rows;
}
function usableM3uRows(text:string,base:string){const rows=[];for(const row of m3uRows(text)){try{const url=new URL(row.url,base);if(["http:","https:"].includes(url.protocol)&&!url.username&&!url.password)rows.push({...row,url:url.href});}catch{/* Entrée fournisseur invalide ignorée. */}}if(!rows.length)throw new ApiError("Cette playlist ne contient aucun flux HTTP ou HTTPS utilisable.");return rows;}
function xtreamUrl(credentials:any,action:string,extra:Record<string,string>={}){const url=new URL("player_api.php",credentials.server.endsWith("/")?credentials.server:credentials.server+"/");url.searchParams.set("username",credentials.username);url.searchParams.set("password",credentials.password);if(action)url.searchParams.set("action",action);for(const [k,v] of Object.entries(extra))url.searchParams.set(k,v);return url.href;}
async function readSecret(sourceId:string){const {data,error}=await admin.rpc("read_source_secret",{p_source_id:sourceId});if(error||!data)throw new ApiError("Les informations de connexion de cette source sont introuvables.",500);return data;}
async function writeSecret(sourceId:string,value:any){const {error}=await admin.rpc("store_source_secret",{p_source_id:sourceId,p_credentials:value});if(error)throw new ApiError("Les informations de connexion n’ont pas pu être chiffrées.",500);}
async function upsertMedia(userId:string,sourceId:string,items:any[],token:string){
  for(let i=0;i<items.length;i+=400){const rows=items.slice(i,i+400).map(item=>({...item,user_id:userId,source_id:sourceId,import_token:token}));const {error}=await admin.from("media_items").upsert(rows,{onConflict:"source_id,kind,provider_id"});if(error)throw new ApiError("Le catalogue n’a pas pu être enregistré.",500);}
  const kinds=[...new Set(items.map(x=>x.kind))];for(const kind of kinds){const {error}=await admin.from("media_items").delete().eq("user_id",userId).eq("source_id",sourceId).eq("kind",kind).neq("import_token",token);if(error)throw new ApiError("Le catalogue n’a pas pu être finalisé.",500);}
}
async function importSource(source:any,credentials:any){
  const token=crypto.randomUUID();let items:any[]=[];let account:any=null;
  if(source.source_type==="m3u"){
    const rows=usableM3uRows(await fetchText(credentials.url),credentials.url);
    items=await Promise.all(rows.map(async(row:any,i:number)=>({kind:"channels",provider_id:await digest(row.url),title:row.name,category:row.category||"Autres",poster_url:null,metadata:{order:i}})));
  }else{
    account=await fetchJson(xtreamUrl(credentials,""));if(!account?.user_info||String(account.user_info.auth)!=="1")throw new ApiError("Le fournisseur a refusé ces identifiants.",401);
    const [liveCats,vodCats,seriesCats,live,vod,series]=await Promise.all([
      fetchJson(xtreamUrl(credentials,"get_live_categories")),fetchJson(xtreamUrl(credentials,"get_vod_categories")),fetchJson(xtreamUrl(credentials,"get_series_categories")),
      fetchJson(xtreamUrl(credentials,"get_live_streams")),fetchJson(xtreamUrl(credentials,"get_vod_streams")),fetchJson(xtreamUrl(credentials,"get_series"))
    ]);
    const maps=[liveCats,vodCats,seriesCats].map((rows:any)=>new Map((Array.isArray(rows)?rows:[]).map((x:any)=>[String(x.category_id),clean(x.category_name,120)||"Autres"])));
    const provider=new URL(credentials.server);
    items.push(...(Array.isArray(live)?live:[]).map((x:any,i:number)=>({kind:"channels",provider_id:String(x.stream_id),title:clean(x.name)||`Chaîne ${x.stream_id}`,category:maps[0].get(String(x.category_id))||"Autres",poster_url:publicImage(x.stream_icon,provider),metadata:{order:asInt(x.num??i),extension:clean(x.container_extension,12)||"ts",epgId:clean(x.epg_channel_id,200)}})));
    items.push(...(Array.isArray(vod)?vod:[]).map((x:any,i:number)=>({kind:"movies",provider_id:String(x.stream_id),title:clean(x.name)||`Film ${x.stream_id}`,category:maps[1].get(String(x.category_id))||"Autres",poster_url:publicImage(x.stream_icon,provider),metadata:{order:asInt(x.num??i),extension:clean(x.container_extension,12)||"mp4",year:clean(x.year,8),rating:clean(x.rating,12)}})));
    items.push(...(Array.isArray(series)?series:[]).map((x:any,i:number)=>({kind:"series",provider_id:String(x.series_id),title:clean(x.name)||`Série ${x.series_id}`,category:maps[2].get(String(x.category_id))||"Autres",poster_url:publicImage(x.cover,provider),metadata:{order:asInt(x.num??i),year:clean(x.year,8),rating:clean(x.rating,12)}})));
  }
  await upsertMedia(source.user_id,source.id,items,token);
  const counts={channels:items.filter(x=>x.kind==="channels").length,movies:items.filter(x=>x.kind==="movies").length,series:items.filter(x=>x.kind==="series").length};
  const {error}=await admin.from("sources").update({sync_status:"ready",channel_count:counts.channels,movie_count:counts.movies,series_count:counts.series,last_error:null,synced_at:new Date().toISOString()}).eq("id",source.id).eq("user_id",source.user_id);if(error)throw new ApiError("La source n’a pas pu être finalisée.",500);
  return counts;
}
async function catalogueCategories(userId:string,sourceId:string,kind:string){const categories=new Map<string,number>();let from=0;while(true){const {data,error}=await admin.from("media_items").select("category").eq("user_id",userId).eq("source_id",sourceId).eq("kind",kind).range(from,from+999);if(error)throw new ApiError("Les catégories sont indisponibles.",500);for(const row of data||[])categories.set(row.category,(categories.get(row.category)||0)+1);if(!data||data.length<1000)break;from+=1000;}return categories;}
async function sourceView(source:any){
  const categories=await catalogueCategories(source.user_id,source.id,"channels");
  return {id:source.id,name:source.name,type:source.source_type,host:source.provider_host||"Source privée",channelCount:source.channel_count,movieCount:source.movie_count,seriesCount:source.series_count,categories:[...categories].sort((a,b)=>a[0].localeCompare(b[0],"fr")).map(([name,count])=>({name,count})),warnings:source.sync_status==="error"&&source.last_error?[source.last_error]:[]};
}
async function listSources(userId:string){const {data,error}=await admin.from("sources").select("*").eq("user_id",userId).order("created_at");if(error)throw new ApiError("Les sources sont indisponibles.",500);return {sources:await Promise.all((data||[]).map(sourceView))};}
async function browse(userId:string,sourceId:string,kind:string,url:URL){
  const page=Math.max(1,asInt(url.searchParams.get("page"))||1),size=50,term=clean(url.searchParams.get("q"),100),category=clean(url.searchParams.get("category"),120),sort=url.searchParams.get("sort");
  let q=admin.from("media_items").select("id,title,category,poster_url,metadata",{count:"exact"}).eq("user_id",userId).eq("source_id",sourceId).eq("kind",kind);if(term)q=q.ilike("title",`%${term.replaceAll("%","\\%").replaceAll("_","\\_")}%`);if(category)q=q.eq("category",category);q=sort==="name"?q.order("title"):sort==="year"?q.order("metadata->year",{ascending:false}).order("title"):q.order("created_at");const {data,count,error}=await q.range((page-1)*size,page*size-1);if(error)throw new ApiError("Le catalogue est indisponible.",500);
  const cats=await catalogueCategories(userId,sourceId,kind);const catalogueTotal=[...cats.values()].reduce((sum,value)=>sum+value,0);
  return {items:(data||[]).map((x:any)=>({id:x.id,name:x.title,category:x.category,hasPoster:Boolean(x.poster_url),posterUrl:x.poster_url,year:x.metadata?.year||"",rating:x.metadata?.rating||""})),total:count||0,catalogueTotal,page,pageSize:size,categories:[...cats].sort((a,b)=>a[0].localeCompare(b[0],"fr")).map(([name,count])=>({name,count}))};
}
async function detail(userId:string,sourceId:string,kind:string,itemId:string){
  const {data:item,error}=await admin.from("media_items").select("*").eq("id",itemId).eq("user_id",userId).eq("source_id",sourceId).eq("kind",kind).maybeSingle();if(error||!item)throw new ApiError("Ce contenu n’existe plus.",404);const credentials=await readSecret(sourceId);if(credentials.type!=="xtream")return {item:{id:item.id,name:item.title,category:item.category,year:item.metadata?.year||""},plot:"",duration:""};
  const info=await fetchJson(xtreamUrl(credentials,kind==="movies"?"get_vod_info":"get_series_info",{[kind==="movies"?"vod_id":"series_id"]:item.provider_id}));const base=info?.info||{};const response:any={item:{id:item.id,name:item.title,category:item.category,year:clean(base.releasedate||base.year||item.metadata?.year,20)},plot:clean(base.plot,4000),duration:clean(base.duration,40),genre:clean(base.genre,200),director:clean(base.director,200),cast:clean(base.cast,1000)};
  if(kind==="series"){const episodes=info?.episodes||{};response.seasons=Object.keys(episodes).sort((a,b)=>Number(a)-Number(b)).map(number=>({number,episodes:(Array.isArray(episodes[number])?episodes[number]:[]).map((e:any)=>({id:String(e.id),number:clean(e.episode_num,10),title:clean(e.title)||`Épisode ${e.episode_num}`,duration:clean(e.info?.duration,40),plot:clean(e.info?.plot,1000)}))}));}return response;
}
async function resolvePlayback(userId:string,sourceId:string,itemId:string,episodeId?:string){
  const {data:item,error}=await admin.from("media_items").select("*").eq("id",itemId).eq("source_id",sourceId).eq("user_id",userId).maybeSingle();if(error||!item)throw new ApiError("Ce contenu n’existe plus.",404);const credentials=await readSecret(sourceId);let streamUrl="";
  if(credentials.type==="m3u"){const rows=usableM3uRows(await fetchText(credentials.url),credentials.url);for(const row of rows)if(await digest(row.url)===item.provider_id){streamUrl=row.url;break;}}
  else {const base=credentials.server.endsWith("/")?credentials.server:credentials.server+"/";if(item.kind==="channels")streamUrl=`${base}live/${encodeURIComponent(credentials.username)}/${encodeURIComponent(credentials.password)}/${encodeURIComponent(item.provider_id)}.m3u8`;else if(item.kind==="movies")streamUrl=`${base}movie/${encodeURIComponent(credentials.username)}/${encodeURIComponent(credentials.password)}/${encodeURIComponent(item.provider_id)}.${item.metadata?.extension||"mp4"}`;else {if(!episodeId)throw new ApiError("Choisis un épisode.");const detailInfo=await fetchJson(xtreamUrl(credentials,"get_series_info",{series_id:item.provider_id}));const episode=(Object.values(detailInfo?.episodes||{}).flat() as any[]).find((x:any)=>String(x.id)===episodeId);if(!episode)throw new ApiError("Cet épisode n’existe plus.",404);streamUrl=`${base}series/${encodeURIComponent(credentials.username)}/${encodeURIComponent(credentials.password)}/${encodeURIComponent(episode.id)}.${clean(episode.container_extension,12)||"mp4"}`;}}
  if(!streamUrl)throw new ApiError("Le flux vidéo est introuvable.",404);await validateRemote(streamUrl);return {url:streamUrl,item:{id:item.id,source:sourceId,kind:item.kind,title:item.title,posterUrl:item.poster_url,providerId:item.provider_id,episode:episodeId||""}};
}

Deno.serve(async req=>{
  const origin=req.headers.get("origin")||"";if(origin&&!allowedOrigins.has(origin))return json({error:"Origine non autorisée."},403,origin);
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers:{"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Access-Control-Max-Age":"86400"}});
  try{
    const token=(req.headers.get("authorization")||"").replace(/^Bearer\s+/i,"");if(!token)throw new ApiError("Connexion requise.",401);const {data:{user},error:userError}=await admin.auth.getUser(token);if(userError||!user)throw new ApiError("Session expirée. Reconnectez-vous.",401);
    const envelope=await req.json();const method=String(envelope.method||"GET").toUpperCase(),path=String(envelope.path||"");const url=new URL(path,"https://apaz.local"),parts=url.pathname.split("/").filter(Boolean);if(parts[0]!=="api")throw new ApiError("Route inconnue.",404);
    if(url.pathname==="/api/sources"&&method==="GET")return json(await listSources(user.id),200,origin);
    if(url.pathname==="/api/sources"&&method==="POST"){
      const input=envelope.body||{},type=input.type==="xtream"?"xtream":"m3u",name=clean(input.name,80);if(!name)throw new ApiError("Donnez un nom à cette source.");let credentials:any,host:string;
      if(type==="xtream"){const server=(await validateRemote(clean(input.server,2000))).href.replace(/\/+$/,"")+"/";if(!clean(input.username,300)||!String(input.password||""))throw new ApiError("Le nom d’utilisateur et le mot de passe sont requis.");credentials={type,server,username:clean(input.username,300),password:String(input.password).slice(0,1000)};host=new URL(server).origin;}
      else {if(input.text)throw new ApiError("Sur le service en ligne, ajoutez la playlist avec son lien M3U. L’import de fichier restera disponible dans l’application installée.");const playlist=(await validateRemote(clean(input.url,3000))).href;credentials={type,url:playlist};host=new URL(playlist).origin;}
      const {data:source,error}=await admin.from("sources").insert({user_id:user.id,name,source_type:type,provider_host:host,sync_status:"syncing"}).select("*").single();if(error)throw new ApiError("La source n’a pas pu être créée.",500);try{await writeSecret(source.id,credentials);await importSource(source,credentials);}catch(e){await admin.from("sources").delete().eq("id",source.id).eq("user_id",user.id);throw e;}const {data:fresh}=await admin.from("sources").select("*").eq("id",source.id).single();return json({source:await sourceView(fresh)},201,origin);
    }
    const sourceId=parts[2];if(parts[1]==="sources"&&uuid(sourceId)){
      const {data:source}=await admin.from("sources").select("*").eq("id",sourceId).eq("user_id",user.id).maybeSingle();if(!source)throw new ApiError("Source introuvable.",404);
      if(parts[3]==="refresh"&&method==="POST"){const credentials=await readSecret(sourceId);await admin.from("sources").update({sync_status:"syncing"}).eq("id",sourceId);try{await importSource(source,credentials);}catch(e){await admin.from("sources").update({sync_status:"error",last_error:e instanceof Error?e.message:"Erreur d’import"}).eq("id",sourceId);throw e;}const {data:fresh}=await admin.from("sources").select("*").eq("id",sourceId).single();return json({source:await sourceView(fresh)},200,origin);}
      if(parts[3]==="remove"&&method==="POST"){const {error}=await admin.from("sources").delete().eq("id",sourceId).eq("user_id",user.id);if(error)throw new ApiError("La source n’a pas pu être supprimée.",500);return json({ok:true},200,origin);}
      if(["channels","movies","series"].includes(parts[3])&&method==="GET"){if(parts[4])return json(await detail(user.id,sourceId,parts[3],parts[4]),200,origin);return json(await browse(user.id,sourceId,parts[3],url),200,origin);}
    }
    if(url.pathname==="/api/playback/resolve"&&method==="POST"){const input=envelope.body||{};return json(await resolvePlayback(user.id,String(input.source),String(input.id),input.episode?String(input.episode):undefined),200,origin);}
    throw new ApiError("Route inconnue.",404);
  }catch(e){const error=e instanceof ApiError?e:new ApiError("Une erreur interne est survenue.",500);if(!(e instanceof ApiError))console.error(e);return json({error:error.message},error.status,origin);}
});

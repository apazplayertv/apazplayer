'use strict';
const crypto=require('crypto'),URL=require('url').URL;
const {Network,address,fault}=require('./network.cjs');
const hash=value=>crypto.createHash('sha256').update(String(value)).digest('hex').slice(0,24);
const normalize=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const text=value=>String(value==null?'':value);
const groups=items=>{const map=new Map();items.forEach(item=>map.set(item.category,(map.get(item.category)||0)+1));return Array.from(map,(entry)=>({name:entry[0],count:entry[1]})).sort((a,b)=>a.name.localeCompare(b.name));};
const cleanSource=s=>({id:s.id,name:s.name,type:s.type,host:s.host,updatedAt:s.updatedAt,channelCount:s.channelCount||0,movieCount:s.movieCount||null,seriesCount:s.seriesCount||null,categories:s.categories||[],warnings:[]});
function publicItem(item){return {id:item.id,name:item.name,category:item.category,year:item.year||'',rating:item.rating||'',hasPoster:/^https?:\/\//i.test(item.poster||''),hasLogo:/^https?:\/\//i.test(item.poster||'')};}
function parseM3u(input,base,id){
 const value=String(input).replace(/^\uFEFF/,'').trim();if(!value.startsWith('#EXTM3U')||/#EXT-X-(TARGETDURATION|STREAM-INF)/.test(value))throw fault('m3u','Cette adresse ne renvoie pas un catalogue M3U.');
 const items=[],seen=new Set();let pending={};
 value.split(/\r?\n/).forEach(raw=>{const line=raw.trim();if(line.startsWith('#EXTINF:')){
  let quoted=false,comma=-1;for(let i=0;i<line.length;i++){if(line[i]==='"')quoted=!quoted;else if(line[i]===','&&!quoted){comma=i;break;}}
  const attributes={};line.replace(/([\w-]+)="([^"]*)"/g,(_,k,v)=>{attributes[k]=v;return '';});pending={name:comma>=0?line.slice(comma+1).trim():attributes['tvg-name']||'Sans titre',category:attributes['group-title']||'Autres',poster:attributes['tvg-logo']||''};
 }else if(line.startsWith('#EXTGRP:'))pending.category=line.slice(8).trim();else if(line&&!line.startsWith('#')){let url;try{url=address(base?new URL(line,base).href:line).href;}catch(e){return;}if(!seen.has(url)){seen.add(url);items.push(Object.assign({id:hash(id+'\0'+url),name:'Sans titre',category:'Autres',url},pending));}pending={};if(items.length>150000)throw fault('too_large','Cette source dépasse 150 000 entrées.');}});
 if(!items.length)throw fault('m3u','Aucun flux HTTP ou HTTPS trouvé.');return items;
}
class Repository{
 constructor(vault,network){this.vault=vault;this.network=network||new Network();this.sources=[];this.cache=new Map();this.pending=new Map();this.details=new Map();this.images=new Map();this.jobs=new Map();this.mutations=Promise.resolve();this.ready=vault.load().then(sources=>{this.sources=sources;});}
 async api(s,action,extra){const url=new URL('player_api.php',s.credentials.server);url.searchParams.set('username',s.credentials.username);url.searchParams.set('password',s.credentials.password);if(action)url.searchParams.set('action',action);Object.keys(extra||{}).forEach(k=>url.searchParams.set(k,extra[k]));return this.network.json(url.href);}
 source(id){const result=this.sources.find(s=>s.id===id);if(!result)throw fault('not_found','Source introuvable.');return result;}
 async account(s){const result=await this.api(s);const user=result&&result.user_info;if(!user||String(user.auth)!=='1')throw fault('auth','Identifiants refusés par le fournisseur.');if(user.status&&String(user.status).toLowerCase()!=='active')throw fault('inactive','Le compte fournisseur est inactif ou expiré.');}
 async create(p,id){
  p=Object.assign({},p);if(p.type==='m3u'&&p.url){const url=address(p.url);if(/\/(get|player_api)\.php$/.test(url.pathname)&&url.searchParams.has('username')&&url.searchParams.has('password'))p={type:'xtream',name:p.name,server:new URL('./',url).href,username:url.searchParams.get('username'),password:url.searchParams.get('password')};}
  const name=text(p.name).trim();if(!name||name.length>80)throw fault('name','Donnez un nom à votre source.');
  const s={id:id||crypto.randomBytes(16).toString('hex'),name,type:p.type,updatedAt:new Date().toISOString()};
  if(p.type==='xtream'){const url=address(p.server);url.pathname=url.pathname.replace(/(?:get|player_api|panel_api)\.php$/,'');if(!url.pathname.endsWith('/'))url.pathname+='/';url.search='';if(!p.username||!p.password)throw fault('auth','Renseignez les identifiants du compte.');s.credentials={server:url.href,username:text(p.username),password:text(p.password)};s.host=url.hostname;await this.account(s);}
  else if(p.type==='m3u'){if(!p.url)throw fault('address','Sur LG, ajoutez une playlist par son adresse HTTP ou HTTPS.');s.credentials={url:address(p.url).href};s.host=address(p.url).hostname;}
  else throw fault('source','Type de source inconnu.');
  const rows=await this.fetchRows(s,'channels');s.channelCount=rows.length;s.categories=groups(rows);return {source:s,rows};
 }
 async fetchRows(s,kind,category,knownGroups){
  if(s.type==='m3u'){if(kind!=='channels')return [];const data=await this.network.get(s.credentials.url);return parseM3u(data.bytes.toString('utf8'),data.url,s.id);}
  const actions={channels:['get_live_streams','get_live_categories'],movies:['get_vod_streams','get_vod_categories'],series:['get_series','get_series_categories']};
  if(!actions[kind])throw fault('kind','Catalogue inconnu.');
  const raw=await this.api(s,actions[kind][0],category==null?{}:{category_id:category});if(!Array.isArray(raw))throw fault('catalogue','Le catalogue du fournisseur est invalide.');
  let categories=knownGroups;if(!categories){try{categories=await this.api(s,actions[kind][1]);}catch(e){categories=[];}}
  const names=new Map((Array.isArray(categories)?categories:[]).map(c=>[String(c.category_id),text(c.category_name)||'Autres'])),seen=new Set(),items=[];
  for(const row of raw){if(!row||row[kind==='series'?'series_id':'stream_id']==null)continue;const providerId=String(row[kind==='series'?'series_id':'stream_id']);if(seen.has(providerId))continue;seen.add(providerId);items.push({id:hash(s.id+'\0'+kind+'\0'+providerId),providerId,name:text(row.name)||'Sans titre',category:names.get(String(row.category_id))||'Autres',poster:text(kind==='series'?row.cover:row.stream_icon),year:text(row.year||row.releaseDate||row.release_date).slice(0,4),rating:text(row.rating),extension:/^[a-z0-9]{1,10}$/i.test(row.container_extension||'')?row.container_extension:'mp4'});if(items.length>150000)throw fault('too_large','Cette source dépasse 150 000 titres.');}
  return items;
 }
 async library(s,kind){
  const key=s.id+':'+kind;if(this.cache.has(key))return this.cache.get(key);
  if(this.pending.has(key))return this.pending.get(key);
  const task=this.fetchRows(s,kind).then(rows=>{this.cache.set(key,rows);this.pending.delete(key);return rows;},async error=>{try{if(error.code==='too_large'&&s.type==='xtream'&&kind!=='channels'){await this.partition(s,kind);return this.cache.get(key);}throw error;}finally{this.pending.delete(key);}});
  this.pending.set(key,task);return task;
 }
 async partition(s,kind,retry){
  const key=s.id+':'+kind;let job=this.jobs.get(key);if(job&&job.status==='loading')return;
  if(!job){const categories=await this.api(s,kind==='movies'?'get_vod_categories':'get_series_categories');if(!Array.isArray(categories)||!categories.length)throw fault('too_large','Catalogue trop volumineux et aucune catégorie disponible.');job={status:'loading',categories,processed:0,failed:[],total:categories.length};this.cache.set(key,[]);this.jobs.set(key,job);}
  const selected=retry?job.failed.slice():job.categories;job.failed=[];job.status='loading';
  // Le client conserve une souscription de session pendant l'import.
  (async()=>{for(const category of selected){if(this.jobs.get(key)!==job)return;try{const rows=await this.fetchRows(s,kind,String(category.category_id),job.categories),known=new Map(this.cache.get(key).map(i=>[i.id,i]));rows.forEach(i=>known.set(i.id,i));if(known.size>150000)throw fault('too_large','Catalogue limité à 150 000 titres.');this.cache.set(key,Array.from(known.values()));}catch(e){job.failed.push(category);}job.processed++;}
   job.status=job.failed.length?'partial':'complete';
  })().catch(()=>{job.status='partial';});
 }
 async entry(s,kind,id){const rows=await this.library(s,kind),item=rows.find(i=>i.id===id);if(!item)throw fault('not_found','Contenu introuvable.');return item;}
 async rawDetail(s,kind,item){const key=s.id+':'+kind+':'+item.id,cached=this.details.get(key);if(cached&&cached.at>Date.now()-300000)return cached.data;const data=await this.api(s,kind==='movies'?'get_vod_info':'get_series_info',kind==='movies'?{vod_id:item.providerId}:{series_id:item.providerId});if(!data||typeof data!=='object'||Array.isArray(data))throw fault('detail','Fiche indisponible.');this.details.set(key,{data,at:Date.now()});if(this.details.size>30)this.details.delete(this.details.keys().next().value);return data;}
 async detail(s,kind,id){const item=await this.entry(s,kind,id),data=await this.rawDetail(s,kind,item),info=data.info||{},result={item:publicItem(item),plot:text(info.plot||info.description),genre:text(info.genre),cast:text(info.cast||info.actors),director:text(info.director),duration:text(info.duration),seasons:[]};
  if(kind==='series')Object.keys(data.episodes||{}).sort((a,b)=>Number(a)-Number(b)).forEach(number=>{const episodes=data.episodes[number];if(!Array.isArray(episodes))return;result.seasons.push({number,episodes:episodes.filter(e=>e&&e.id!=null).map((e,i)=>({id:hash(item.id+'\0'+e.id),number:text(e.episode_num||i+1),title:text(e.title)||'Épisode '+(i+1),duration:text((e.info||{}).duration),plot:text((e.info||{}).plot)})).sort((a,b)=>Number(a.number)-Number(b.number))});});
  return result;
 }
 async resolve(p){const s=this.source(p.source),kind=p.kind;if(!['movies','series','channels'].includes(kind))throw fault('kind','Type de contenu inconnu.');const item=await this.entry(s,kind,p.id);if(s.type==='m3u')return {url:item.url,title:item.name,live:true};
  let provider=item.providerId,ext=item.extension,title=item.name;if(kind!=='channels'){const data=await this.rawDetail(s,kind,item);if(kind==='series'){let episode;Object.keys(data.episodes||{}).forEach(key=>{if(Array.isArray(data.episodes[key]))data.episodes[key].forEach(e=>{if(e&&hash(item.id+'\0'+e.id)===p.episode)episode=e;});});if(!episode)throw fault('not_found','Épisode introuvable.');provider=String(episode.id);ext=episode.container_extension;title+=' — '+text(episode.title);}else ext=(data.movie_data||{}).container_extension||ext;}
  const path=kind==='channels'?'live':kind==='movies'?'movie':'series';ext=kind==='channels'?'m3u8':/^[a-z0-9]{1,10}$/i.test(ext||'')?ext:'mp4';const c=s.credentials;
  const url=c.server+path+'/'+[c.username,c.password,provider+'.'+ext].map(encodeURIComponent).join('/');return {url,fallback:kind==='channels'?url.replace(/\.m3u8$/,'.ts'):null,title,live:kind==='channels'};
 }
 async image(p){const s=this.source(p.source),item=await this.entry(s,p.kind,p.id),url=address(item.poster).href;if(this.images.has(url))return this.images.get(url);const reply=await this.network.get(url,512*1024),b=reply.bytes,mime=b.slice(0,3).equals(Buffer.from([255,216,255]))?'image/jpeg':b.slice(0,4).equals(Buffer.from([137,80,78,71]))?'image/png':b.slice(0,4).toString()==='RIFF'&&b.slice(8,12).toString()==='WEBP'?'image/webp':null;if(!mime)throw fault('image','Image indisponible.');const result={data:'data:'+mime+';base64,'+b.toString('base64')};this.images.set(url,result);if(this.images.size>24)this.images.delete(this.images.keys().next().value);return result;}
 async guide(s,id){const item=await this.entry(s,'channels',id),result={channel:item.name,available:false,now:null,next:null,message:'Le fournisseur ne fournit pas de guide pour cette chaîne.'};if(s.type!=='xtream')return result;const raw=await this.api(s,'get_short_epg',{stream_id:item.providerId,limit:4}),now=Date.now()/1000;
  const decode=value=>{const original=text(value);try{const decoded=Buffer.from(original,'base64').toString('utf8');return decoded&&!/[\uFFFD\x00-\x08]/.test(decoded)?decoded:original;}catch(e){return original;}};
  const list=(Array.isArray(raw.epg_listings)?raw.epg_listings:[]).map(p=>({title:decode(p.title),description:decode(p.description),start:Number(p.start_timestamp),end:Number(p.stop_timestamp||p.end_timestamp)})).filter(p=>p.start>0&&p.end>p.start).sort((a,b)=>a.start-b.start);
  result.now=list.find(p=>p.start<=now&&p.end>now)||null;result.next=list.find(p=>p.start>=(result.now?result.now.end:now))||null;result.available=Boolean(result.now||result.next);return result;
 }
 invalidate(id){for(const map of [this.cache,this.pending,this.details,this.jobs])for(const key of map.keys())if(key.startsWith(id+':'))map.delete(key);this.images.clear();}
 async mutate(path,p){const segments=path.split('/').filter(Boolean);if(segments.length===2){if(this.sources.length>=20)throw fault('limit','Limite de 20 sources atteinte.');const created=await this.create(p),next=this.sources.concat([created.source]);await this.vault.save(next);this.sources=next;this.cache.set(created.source.id+':channels',created.rows);return {source:cleanSource(created.source)};}
  const s=this.source(segments[2]);if(segments[3]==='remove'){const next=this.sources.filter(i=>i.id!==s.id);await this.vault.save(next);this.sources=next;this.invalidate(s.id);return {removed:true};}
  if(segments[3]==='refresh'){const fresh=await this.create(Object.assign({name:s.name,type:s.type},s.credentials),s.id),next=this.sources.map(i=>i.id===s.id?fresh.source:i);await this.vault.save(next);this.sources=next;this.invalidate(s.id);this.cache.set(s.id+':channels',fresh.rows);return {source:cleanSource(fresh.source)};}throw fault('action','Action inconnue.');
 }
 async call(path,method,p){
  await this.ready;if(typeof path!=='string'||path.length>4096||!/^\/api\/sources(?:\/|\?|$)/.test(path))throw fault('action','Action inconnue.');
  const url=new URL(path,'http://local'),parts=url.pathname.split('/').filter(Boolean);
  if(method==='POST'){if(!/^\/api\/sources(?:\/[a-f0-9]{32}\/(remove|refresh))?$/.test(url.pathname))throw fault('action','Action inconnue.');const task=this.mutations.then(()=>this.mutate(url.pathname,p||{}));this.mutations=task.catch(()=>{});return task;}
  if(method!=='GET')throw fault('action','Action inconnue.');
  if(parts.length===2)return {sources:this.sources.map(cleanSource),storage:'webos-private-db8'};
  const s=this.source(parts[2]),kind=parts[3];if(!['movies','series','channels'].includes(kind))throw fault('kind','Catalogue inconnu.');
  if(parts.length===6&&kind==='channels'&&parts[5]==='epg')return this.guide(s,parts[4]);
  if(parts.length===5&&kind!=='channels')return this.detail(s,kind,parts[4]);
  if(parts.length!==4)throw fault('action','Action inconnue.');
  const all=await this.library(s,kind),key=s.id+':'+kind;if(url.searchParams.get('retry')==='1')await this.partition(s,kind,true);
  const q=normalize(url.searchParams.get('q')),category=url.searchParams.get('category');let items=all.filter(item=>(!q||normalize(item.name).includes(q))&&(!category||item.category===category));
  const sort=url.searchParams.get('sort');if(sort==='name')items.sort((a,b)=>a.name.localeCompare(b.name));else if(sort==='year')items.sort((a,b)=>text(b.year).localeCompare(text(a.year)));
  const size=kind==='channels'?50:36,page=Math.min(Math.max(1,parseInt(url.searchParams.get('page'),10)||1),Math.max(1,Math.ceil(items.length/size))),job=this.jobs.get(key);
  return {items:items.slice((page-1)*size,page*size).map(publicItem),total:items.length,catalogueTotal:all.length,page,pageSize:size,categories:groups(all),warning:'',import:job?{status:job.status,processed:job.processed,total:job.total,message:job.status==='loading'?'Chargement progressif par catégories…':job.failed.length+' catégorie(s) indisponible(s).'}:{status:'complete'}};
 }
}
module.exports={Repository,parseM3u,hash,publicItem,cleanSource};

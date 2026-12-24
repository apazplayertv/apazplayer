/* Dépôt local autonome pour Samsung Tizen TV (requêtes directes autorisées par config.xml). */
(()=>{
 'use strict';
 function fault(code,message){const error=new Error(message);error.code=code;return error;}
 const text=value=>String(value==null?'':value);
 const normalize=value=>String(value||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();

 function hash(value){
  const input=String(value);
  let h1=0xdeadbeef^input.length,h2=0x41c6ce57^input.length,h3=0x9e3779b9^input.length;
  for(let i=0;i<input.length;i++){
   const ch=input.charCodeAt(i);
   h1=Math.imul(h1^ch,2654435761);
   h2=Math.imul(h2^ch,1597334677);
   h3=Math.imul(h3^(ch+i),2246822519);
  }
  h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909);
  h2=Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h3^(h3>>>13),3266489909);
  h3=Math.imul(h3^(h3>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909);
  return (h1>>>0).toString(16).padStart(8,'0')+(h2>>>0).toString(16).padStart(8,'0')+(h3>>>0).toString(16).padStart(8,'0');
 }

 function randomId(){
  const bytes=new Uint8Array(16);
  if(window.crypto&&window.crypto.getRandomValues)window.crypto.getRandomValues(bytes);
  else for(let i=0;i<16;i++)bytes[i]=Math.floor(Math.random()*256);
  let out='';for(let i=0;i<bytes.length;i++)out+=bytes[i].toString(16).padStart(2,'0');
  return out;
 }

 function address(raw){
  let parsed;
  try{parsed=new URL(text(raw).trim());}catch(e){throw fault('address','Adresse invalide. Utilisez un lien HTTP ou HTTPS.');}
  if(parsed.protocol!=='http:'&&parsed.protocol!=='https:')throw fault('address','Seules les adresses HTTP ou HTTPS sont acceptées.');
  if(!parsed.hostname)throw fault('address','Adresse serveur incomplète.');
  return parsed;
 }

 const groups=items=>{
  const map=new Map();
  items.forEach(item=>map.set(item.category,(map.get(item.category)||0)+1));
  return Array.from(map,entry=>({name:entry[0],count:entry[1]})).sort((a,b)=>a.name.localeCompare(b.name));
 };

 const cleanSource=s=>({
  id:s.id,name:s.name,type:s.type,host:s.host,updatedAt:s.updatedAt,
  channelCount:s.channelCount||0,movieCount:s.movieCount||null,seriesCount:s.seriesCount||null,
  categories:s.categories||[],warnings:[]
 });

 function publicItem(item){
  const has=/^https?:\/\//i.test(item.poster||'');
  return {id:item.id,name:item.name,category:item.category,year:item.year||'',rating:item.rating||'',hasPoster:has,hasLogo:has};
 }

 function parseM3u(input,base,id){
  const value=String(input).replace(/^\uFEFF/,'').trim();
  if(!value.startsWith('#EXTM3U')||/#EXT-X-(TARGETDURATION|STREAM-INF)/.test(value))throw fault('m3u','Cette adresse ne renvoie pas un catalogue M3U.');
  const items=[],seen=new Set();let pending={};
  value.split(/\r?\n/).forEach(raw=>{
   const line=raw.trim();
   if(line.startsWith('#EXTINF:')){
    let quoted=false,comma=-1;
    for(let i=0;i<line.length;i++){if(line[i]==='"')quoted=!quoted;else if(line[i]===','&&!quoted){comma=i;break;}}
    const attributes={};
    line.replace(/([\w-]+)="([^"]*)"/g,(_,k,v)=>{attributes[k]=v;return '';});
    pending={name:comma>=0?line.slice(comma+1).trim():attributes['tvg-name']||'Sans titre',category:attributes['group-title']||'Autres',poster:attributes['tvg-logo']||''};
   }else if(line.startsWith('#EXTGRP:')){
    pending.category=line.slice(8).trim();
   }else if(line&&!line.startsWith('#')){
    let url;try{url=address(base?new URL(line,base).href:line).href;}catch(e){return;}
    if(!seen.has(url)){seen.add(url);items.push(Object.assign({id:hash(id+'\0'+url),name:'Sans titre',category:'Autres',url},pending));}
    pending={};
    if(items.length>150000)throw fault('too_large','Cette source dépasse 150 000 entrées.');
   }
  });
  if(!items.length)throw fault('m3u','Aucun flux HTTP ou HTTPS trouvé.');
  return items;
 }

 function createVault(){
  const DB='apaz-tizen-vault',STORE='kv',SOURCES='sources',KEY='key',FALLBACK='apaz-tizen-sources-v1';
  const subtle=window.crypto&&window.crypto.subtle?window.crypto.subtle:null;
  const openDb=()=>new Promise((resolve,reject)=>{
   if(!window.indexedDB){reject(new Error('no-idb'));return;}
   const req=indexedDB.open(DB,1);
   req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE))req.result.createObjectStore(STORE);};
   req.onsuccess=()=>resolve(req.result);
   req.onerror=()=>reject(req.error||new Error('idb-open'));
  });
  const idbGet=(db,key)=>new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readonly'),req=tx.objectStore(STORE).get(key);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
  const idbPut=(db,key,value)=>new Promise((resolve,reject)=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).put(value,key);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});
  const toB64=bytes=>{let s='';for(let i=0;i<bytes.length;i++)s+=String.fromCharCode(bytes[i]);return btoa(s);};
  const fromB64=str=>{const bin=atob(str),out=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i);return out;};

  async function cryptoKey(db){
   let raw=await idbGet(db,KEY);
   if(!raw){
    raw=new Uint8Array(32);window.crypto.getRandomValues(raw);
    await idbPut(db,KEY,toB64(raw));
   }else raw=fromB64(raw);
   return subtle.importKey('raw',raw,{name:'AES-GCM'},false,['encrypt','decrypt']);
  }

  return {
   storage:subtle?'tizen-idb-aes-gcm':'tizen-idb-local',
   async load(){
    try{
     const db=await openDb(),stored=await idbGet(db,SOURCES);
     if(!stored)return [];
     if(stored.encrypted&&subtle){
      const key=await cryptoKey(db);
      const plain=await subtle.decrypt({name:'AES-GCM',iv:fromB64(stored.iv)},key,fromB64(stored.data));
      const parsed=JSON.parse(new TextDecoder().decode(plain));
      return Array.isArray(parsed)?parsed:[];
     }
     return Array.isArray(stored.sources)?stored.sources:[];
    }catch(e){
     try{const raw=localStorage.getItem(FALLBACK);const parsed=raw?JSON.parse(raw):[];return Array.isArray(parsed)?parsed:[];}catch(err){return [];}
    }
   },
   async save(sources){
    try{
     const db=await openDb();
     if(subtle){
      const key=await cryptoKey(db),iv=new Uint8Array(12);window.crypto.getRandomValues(iv);
      const encoded=new TextEncoder().encode(JSON.stringify(sources));
      const cipher=await subtle.encrypt({name:'AES-GCM',iv},key,encoded);
      await idbPut(db,SOURCES,{encrypted:true,iv:toB64(iv),data:toB64(new Uint8Array(cipher))});
     }else{
      await idbPut(db,SOURCES,{encrypted:false,sources});
     }
    }catch(e){
     try{localStorage.setItem(FALLBACK,JSON.stringify(sources));}catch(err){}
    }
   }
  };
 }

 function createNetwork(rawFetch){
  const MAX_BYTES=32*1024*1024;
  async function getText(url,signal){
   let response;
   try{response=await rawFetch(url,{method:'GET',signal,credentials:'omit'});}
   catch(error){if(error&&error.name==='AbortError')throw error;throw fault('network','Impossible de joindre le fournisseur. Vérifiez l\'adresse et votre connexion.');}
   if(!response.ok)throw fault('http','Le fournisseur a répondu avec le code HTTP '+response.status+'.');
   const length=Number(response.headers&&response.headers.get('content-length'));
   if(Number.isFinite(length)&&length>MAX_BYTES)throw fault('too_large','La réponse du fournisseur dépasse la limite mémoire de la TV.');
   const body=await response.text();
   if(body.length>MAX_BYTES)throw fault('too_large','La réponse du fournisseur dépasse la limite mémoire de la TV.');
   return {text:body,url:response.url||url};
  }
  return {
   getText,
   async json(url,signal){
    const reply=await getText(url,signal);
    try{return JSON.parse(reply.text);}catch(e){throw fault('json','La réponse du fournisseur n\'est pas un JSON valide.');}
   }
  };
 }

 function decodeBase64Utf8(value){
  const original=text(value);
  try{
   const binary=atob(original),bytes=new Uint8Array(binary.length);
   for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
   const decoded=new TextDecoder('utf-8',{fatal:false}).decode(bytes);
   return decoded&&!/[\uFFFD\x00-\x08]/.test(decoded)?decoded:original;
  }catch(e){return original;}
 }

 class Repository{
  constructor(vault,network){
   this.vault=vault||createVault();
   this.network=network||createNetwork(window.fetch.bind(window));
   this.sources=[];this.cache=new Map();this.pending=new Map();this.details=new Map();this.jobs=new Map();
   this.mutations=Promise.resolve();
   this.ready=this.vault.load().then(sources=>{this.sources=Array.isArray(sources)?sources:[];});
  }
  async api(s,action,extra,signal){
   const url=new URL('player_api.php',s.credentials.server);
   url.searchParams.set('username',s.credentials.username);
   url.searchParams.set('password',s.credentials.password);
   if(action)url.searchParams.set('action',action);
   Object.keys(extra||{}).forEach(k=>url.searchParams.set(k,extra[k]));
   return this.network.json(url.href,signal);
  }
  source(id){const result=this.sources.find(s=>s.id===id);if(!result)throw fault('not_found','Source introuvable.');return result;}
  async account(s,signal){
   const result=await this.api(s,null,null,signal);
   const user=result&&result.user_info;
   if(!user||String(user.auth)!=='1')throw fault('auth','Identifiants refusés par le fournisseur.');
   if(user.status&&String(user.status).toLowerCase()!=='active')throw fault('inactive','Le compte fournisseur est inactif ou expiré.');
  }
  async create(p,id,signal){
   p=Object.assign({},p);
   if(p.type==='m3u'&&p.url){
    const url=address(p.url);
    if(/\/(get|player_api)\.php$/.test(url.pathname)&&url.searchParams.has('username')&&url.searchParams.has('password')){
     p={type:'xtream',name:p.name,server:new URL('./',url).href,username:url.searchParams.get('username'),password:url.searchParams.get('password')};
    }
   }
   const name=text(p.name).trim();
   if(!name||name.length>80)throw fault('name','Donnez un nom à votre source.');
   const s={id:id||randomId(),name,type:p.type,updatedAt:new Date().toISOString()};
   if(p.type==='xtream'){
    const url=address(p.server);
    url.pathname=url.pathname.replace(/(?:get|player_api|panel_api)\.php$/,'');
    if(!url.pathname.endsWith('/'))url.pathname+='/';
    url.search='';
    if(!p.username||!p.password)throw fault('auth','Renseignez les identifiants du compte.');
    s.credentials={server:url.href,username:text(p.username),password:text(p.password)};
    s.host=url.hostname;
    await this.account(s,signal);
   }else if(p.type==='m3u'){
    if(!p.url)throw fault('address','Sur Samsung TV, ajoutez une playlist par son adresse HTTP ou HTTPS.');
    s.credentials={url:address(p.url).href};
    s.host=address(p.url).hostname;
   }else throw fault('source','Type de source inconnu.');
   const rows=await this.fetchRows(s,'channels',null,null,signal);
   s.channelCount=rows.length;s.categories=groups(rows);
   return {source:s,rows};
  }
  async fetchRows(s,kind,category,knownGroups,signal){
   if(s.type==='m3u'){if(kind!=='channels')return [];const data=await this.network.getText(s.credentials.url,signal);return parseM3u(data.text,data.url,s.id);}
   const actions={channels:['get_live_streams','get_live_categories'],movies:['get_vod_streams','get_vod_categories'],series:['get_series','get_series_categories']};
   if(!actions[kind])throw fault('kind','Catalogue inconnu.');
   const raw=await this.api(s,actions[kind][0],category==null?{}:{category_id:category},signal);
   if(!Array.isArray(raw))throw fault('catalogue','Le catalogue du fournisseur est invalide.');
   let categories=knownGroups;
   if(!categories){try{categories=await this.api(s,actions[kind][1],null,signal);}catch(e){categories=[];}}
   const names=new Map((Array.isArray(categories)?categories:[]).map(c=>[String(c.category_id),text(c.category_name)||'Autres'])),seen=new Set(),items=[];
   for(const row of raw){
    if(!row||row[kind==='series'?'series_id':'stream_id']==null)continue;
    const providerId=String(row[kind==='series'?'series_id':'stream_id']);
    if(seen.has(providerId))continue;seen.add(providerId);
    items.push({
     id:hash(s.id+'\0'+kind+'\0'+providerId),providerId,
     name:text(row.name)||'Sans titre',
     category:names.get(String(row.category_id))||'Autres',
     poster:text(kind==='series'?row.cover:row.stream_icon),
     year:text(row.year||row.releaseDate||row.release_date).slice(0,4),
     rating:text(row.rating),
     extension:/^[a-z0-9]{1,10}$/i.test(row.container_extension||'')?row.container_extension:'mp4'
    });
    if(items.length>150000)throw fault('too_large','Cette source dépasse 150 000 titres.');
   }
   return items;
  }
  async library(s,kind,signal){
   const key=s.id+':'+kind;
   if(this.cache.has(key))return this.cache.get(key);
   if(this.pending.has(key))return this.pending.get(key);
   const task=this.fetchRows(s,kind,null,null,signal).then(rows=>{this.cache.set(key,rows);this.pending.delete(key);return rows;},async error=>{
    try{
     if(error.code==='too_large'&&s.type==='xtream'&&kind!=='channels'){await this.partition(s,kind);return this.cache.get(key);}
     throw error;
    }finally{this.pending.delete(key);}
   });
   this.pending.set(key,task);return task;
  }
  async partition(s,kind,retry){
   const key=s.id+':'+kind;let job=this.jobs.get(key);if(job&&job.status==='loading')return;
   if(!job){
    const categories=await this.api(s,kind==='movies'?'get_vod_categories':'get_series_categories');
    if(!Array.isArray(categories)||!categories.length)throw fault('too_large','Catalogue trop volumineux et aucune catégorie disponible.');
    job={status:'loading',categories,processed:0,failed:[],total:categories.length};
    this.cache.set(key,[]);this.jobs.set(key,job);
   }
   const selected=retry?job.failed.slice():job.categories;job.failed=[];job.status='loading';
   (async()=>{
    for(const category of selected){
     if(this.jobs.get(key)!==job)return;
     try{
      const rows=await this.fetchRows(s,kind,String(category.category_id),job.categories),known=new Map(this.cache.get(key).map(i=>[i.id,i]));
      rows.forEach(i=>known.set(i.id,i));
      if(known.size>150000)throw fault('too_large','Catalogue limité à 150 000 titres.');
      this.cache.set(key,Array.from(known.values()));
     }catch(e){job.failed.push(category);}
     job.processed++;
    }
    job.status=job.failed.length?'partial':'complete';
   })().catch(()=>{job.status='partial';});
  }
  async entry(s,kind,id,signal){const rows=await this.library(s,kind,signal),item=rows.find(i=>i.id===id);if(!item)throw fault('not_found','Contenu introuvable.');return item;}
  async rawDetail(s,kind,item,signal){
   const key=s.id+':'+kind+':'+item.id,cached=this.details.get(key);
   if(cached&&cached.at>Date.now()-300000)return cached.data;
   const data=await this.api(s,kind==='movies'?'get_vod_info':'get_series_info',kind==='movies'?{vod_id:item.providerId}:{series_id:item.providerId},signal);
   if(!data||typeof data!=='object'||Array.isArray(data))throw fault('detail','Fiche indisponible.');
   this.details.set(key,{data,at:Date.now()});
   if(this.details.size>30)this.details.delete(this.details.keys().next().value);
   return data;
  }
  async detail(s,kind,id,signal){
   const item=await this.entry(s,kind,id,signal),data=await this.rawDetail(s,kind,item,signal),info=data.info||{};
   const result={item:publicItem(item),plot:text(info.plot||info.description),genre:text(info.genre),cast:text(info.cast||info.actors),director:text(info.director),duration:text(info.duration),seasons:[]};
   if(kind==='series'){
    Object.keys(data.episodes||{}).sort((a,b)=>Number(a)-Number(b)).forEach(number=>{
     const episodes=data.episodes[number];if(!Array.isArray(episodes))return;
     result.seasons.push({
      number,
      episodes:episodes.filter(e=>e&&e.id!=null).map((e,i)=>({
       id:hash(item.id+'\0'+e.id),number:text(e.episode_num||i+1),
       title:text(e.title)||'Épisode '+(i+1),duration:text((e.info||{}).duration),plot:text((e.info||{}).plot)
      })).sort((a,b)=>Number(a.number)-Number(b.number))
     });
    });
   }
   return result;
  }
  async resolve(p,signal){
   await this.ready;
   const s=this.source(p.source),kind=p.kind;
   if(!['movies','series','channels'].includes(kind))throw fault('kind','Type de contenu inconnu.');
   const item=await this.entry(s,kind,p.id,signal);
   if(s.type==='m3u')return {url:item.url,title:item.name,live:true};
   let provider=item.providerId,ext=item.extension,title=item.name;
   if(kind!=='channels'){
    const data=await this.rawDetail(s,kind,item,signal);
    if(kind==='series'){
     let episode;
     Object.keys(data.episodes||{}).forEach(key=>{if(Array.isArray(data.episodes[key]))data.episodes[key].forEach(e=>{if(e&&hash(item.id+'\0'+e.id)===p.episode)episode=e;});});
     if(!episode)throw fault('not_found','Épisode introuvable.');
     provider=String(episode.id);ext=episode.container_extension;title+=' — '+text(episode.title);
    }else ext=(data.movie_data||{}).container_extension||ext;
   }
   const path=kind==='channels'?'live':kind==='movies'?'movie':'series';
   ext=kind==='channels'?'m3u8':/^[a-z0-9]{1,10}$/i.test(ext||'')?ext:'mp4';
   const c=s.credentials;
   const url=c.server+path+'/'+[c.username,c.password,provider+'.'+ext].map(encodeURIComponent).join('/');
   return {url,fallback:kind==='channels'?url.replace(/\.m3u8$/,'.ts'):null,title,live:kind==='channels'};
  }
  async posterUrl(p){
   await this.ready;
   const s=this.source(p.source),item=await this.entry(s,p.kind,p.id);
   return address(item.poster).href;
  }
  async guide(s,id,signal){
   const item=await this.entry(s,'channels',id,signal),result={channel:item.name,available:false,now:null,next:null,message:'Le fournisseur ne fournit pas de guide pour cette chaîne.'};
   if(s.type!=='xtream')return result;
   const raw=await this.api(s,'get_short_epg',{stream_id:item.providerId,limit:4},signal),now=Date.now()/1000;
   const list=(Array.isArray(raw.epg_listings)?raw.epg_listings:[]).map(p=>({
    title:decodeBase64Utf8(p.title),description:decodeBase64Utf8(p.description),
    start:Number(p.start_timestamp),end:Number(p.stop_timestamp||p.end_timestamp)
   })).filter(p=>p.start>0&&p.end>p.start).sort((a,b)=>a.start-b.start);
   result.now=list.find(p=>p.start<=now&&p.end>now)||null;
   result.next=list.find(p=>p.start>=(result.now?result.now.end:now))||null;
   result.available=Boolean(result.now||result.next);
   return result;
  }
  invalidate(id){for(const map of [this.cache,this.pending,this.details,this.jobs])for(const key of map.keys())if(key.startsWith(id+':'))map.delete(key);}
  async mutate(path,p,signal){
   const segments=path.split('/').filter(Boolean);
   if(segments.length===2){
    if(this.sources.length>=20)throw fault('limit','Limite de 20 sources atteinte.');
    const created=await this.create(p,null,signal),next=this.sources.concat([created.source]);
    await this.vault.save(next);this.sources=next;this.cache.set(created.source.id+':channels',created.rows);
    return {source:cleanSource(created.source)};
   }
   const s=this.source(segments[2]);
   if(segments[3]==='remove'){const next=this.sources.filter(i=>i.id!==s.id);await this.vault.save(next);this.sources=next;this.invalidate(s.id);return {removed:true};}
   if(segments[3]==='refresh'){const fresh=await this.create(Object.assign({name:s.name,type:s.type},s.credentials),s.id,signal),next=this.sources.map(i=>i.id===s.id?fresh.source:i);await this.vault.save(next);this.sources=next;this.invalidate(s.id);this.cache.set(s.id+':channels',fresh.rows);return {source:cleanSource(fresh.source)};}
   throw fault('action','Action inconnue.');
  }
  async call(path,method,p,signal){
   await this.ready;
   if(typeof path!=='string'||path.length>4096||!/^\/api\/sources(?:\/|\?|$)/.test(path))throw fault('action','Action inconnue.');
   const url=new URL(path,'http://local'),parts=url.pathname.split('/').filter(Boolean);
   if(method==='POST'){
    if(!/^\/api\/sources(?:\/[a-f0-9]{32}\/(remove|refresh))?$/.test(url.pathname))throw fault('action','Action inconnue.');
    const task=this.mutations.then(()=>this.mutate(url.pathname,p||{},signal));
    this.mutations=task.catch(()=>{});return task;
   }
   if(method!=='GET')throw fault('action','Action inconnue.');
   if(parts.length===2)return {sources:this.sources.map(cleanSource),storage:this.vault.storage};
   const s=this.source(parts[2]),kind=parts[3];
   if(!['movies','series','channels'].includes(kind))throw fault('kind','Catalogue inconnu.');
   if(parts.length===6&&kind==='channels'&&parts[5]==='epg')return this.guide(s,parts[4],signal);
   if(parts.length===5&&kind!=='channels')return this.detail(s,kind,parts[4],signal);
   if(parts.length!==4)throw fault('action','Action inconnue.');
   const all=await this.library(s,kind,signal),key=s.id+':'+kind;
   if(url.searchParams.get('retry')==='1')await this.partition(s,kind,true);
   const q=normalize(url.searchParams.get('q')),category=url.searchParams.get('category');
   let items=all.filter(item=>(!q||normalize(item.name).includes(q))&&(!category||item.category===category));
   const sort=url.searchParams.get('sort');
   if(sort==='name')items.sort((a,b)=>a.name.localeCompare(b.name));
   else if(sort==='year')items.sort((a,b)=>text(b.year).localeCompare(text(a.year)));
   const size=kind==='channels'?50:36,page=Math.min(Math.max(1,parseInt(url.searchParams.get('page'),10)||1),Math.max(1,Math.ceil(items.length/size))),job=this.jobs.get(key);
   return {
    items:items.slice((page-1)*size,page*size).map(publicItem),total:items.length,catalogueTotal:all.length,page,pageSize:size,categories:groups(all),warning:'',
    import:job?{status:job.status,processed:job.processed,total:job.total,message:job.status==='loading'?'Chargement progressif par catégories…':job.failed.length+' catégorie(s) indisponible(s).'}:{status:'complete'}
   };
  }
 }

 window.ApazTizenRepo={Repository,parseM3u,hash,publicItem,cleanSource,createVault,createNetwork};
})();

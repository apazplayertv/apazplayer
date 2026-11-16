import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {gzipSync} from 'node:zlib';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{Repository}=require('../webos/service/repository.cjs'),{Network,address}=require('../webos/service/network.cjs'),{Vault}=require('../webos/service/vault.cjs');
const clone=value=>JSON.parse(JSON.stringify(value));
async function fixture(){
 const calls=[],user='test user&',password='test p&ss+#';
 const server=createServer((req,res)=>{const url=new URL(req.url,'http://local');calls.push(url);
  if(url.pathname==='/gzip'){res.setHeader('Content-Encoding','gzip');res.end(gzipSync(Buffer.from('x'.repeat(2000))));return;}
  if(url.pathname==='/unsafe'){res.writeHead(302,{Location:'file:///private'});res.end();return;}
  if(url.pathname==='/poster'){res.end(Buffer.from([137,80,78,71,13,10,26,10]));return;}
  if(url.pathname==='/playlist'){res.end('#EXTM3U\n#EXTINF:-1 group-title="France",Chaîne test\n/live/one.ts\n');return;}
  if(url.searchParams.get('username')!==user||url.searchParams.get('password')!==password){res.end(JSON.stringify({user_info:{auth:0}}));return;}
  let result;
  switch(url.searchParams.get('action')){
   case 'get_live_streams':result=[{stream_id:10,name:'Chaîne test',category_id:1,stream_icon:base+'/poster'}];break;
   case 'get_vod_streams':result=Array.from({length:40},(_,i)=>({stream_id:i,name:'Film été '+i,category_id:1,container_extension:'mkv'}));break;
   case 'get_series':result=[{series_id:20,name:'Série test',category_id:1}];break;
   case 'get_vod_info':result={info:{plot:'Synopsis'},movie_data:{container_extension:'mp4'}};break;
   case 'get_series_info':result={info:{name:'Série test'},episodes:{2:[{id:31,title:'Retour',episode_num:1}],1:[{id:30,title:'Début',episode_num:1}]}};break;
   case 'get_short_epg':{const now=Date.now()/1000;result={epg_listings:[{title:Buffer.from('Journal').toString('base64'),start_timestamp:now-100,stop_timestamp:now+100},{title:Buffer.from('À suivre').toString('base64'),start_timestamp:now+100,stop_timestamp:now+200}]};break;}
   case null:result={user_info:{auth:1,status:'Active'}};break;
   default:result=[{category_id:1,category_name:'France'}];
  }res.setHeader('Content-Type','application/json');res.end(JSON.stringify(result));
 });await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 let persisted=[];const vault={load:async()=>clone(persisted),save:async data=>{persisted=clone(data);}};
 const repo=new Repository(vault);
 return {repo,vault,calls,base,user,password,close:()=>new Promise(r=>server.close(r))};
}
test('LG repository imports, paginates and resolves private Xtream data; sources survive restart',async()=>{
 const f=await fixture();try{
  const imported=await f.repo.call('/api/sources','POST',{type:'xtream',name:'Salon',server:f.base,username:f.user,password:f.password}),id=imported.source.id,prefix='/api/sources/'+id;
  assert.equal(imported.source.channelCount,1);assert.doesNotMatch(JSON.stringify(imported),/password|test p/);
  const movies=await f.repo.call(prefix+'/movies?page=2&q=ete','GET');assert.equal(movies.total,40);assert.equal(movies.items.length,4);
  const movie=movies.items[0],resolved=await f.repo.resolve({source:id,kind:'movies',id:movie.id});assert.equal(decodeURIComponent(new URL(resolved.url).pathname.split('/')[3]),f.password);assert.match(resolved.url,/\.mp4$/);
  const series=(await f.repo.call(prefix+'/series','GET')).items[0],detail=await f.repo.call(prefix+'/series/'+series.id,'GET');assert.equal(detail.seasons[0].number,'1');assert.equal(detail.seasons[1].number,'2');
  const episode=detail.seasons[0].episodes[0],stream=await f.repo.resolve({source:id,kind:'series',id:series.id,episode:episode.id});assert.match(stream.url,/30\.mp4$/);assert.match(stream.title,/Début/);
  const channel=(await f.repo.call(prefix+'/channels','GET')).items[0],live=await f.repo.resolve({source:id,kind:'channels',id:channel.id});assert.match(live.url,/\.m3u8$/);assert.match(live.fallback,/\.ts$/);
  const guide=await f.repo.guide(f.repo.source(id),channel.id);assert.equal(guide.now.title,'Journal');assert.equal(guide.next.title,'À suivre');
  const image=await f.repo.image({source:id,kind:'channels',id:channel.id});assert.match(image.data,/^data:image\/png;base64,/);
  const again=new Repository(f.vault);assert.equal((await again.call('/api/sources','GET')).sources.length,1);
  await again.call(prefix+'/remove','POST',{});assert.equal((await again.call('/api/sources','GET')).sources.length,0);
 }finally{await f.close();}
});
test('M3U URLs work without Xtream and get.php credentials are recognized',async()=>{
 const f=await fixture();try{
  const m3u=await f.repo.call('/api/sources','POST',{type:'m3u',name:'Playlist',url:f.base+'/playlist'});const channel=(await f.repo.call('/api/sources/'+m3u.source.id+'/channels','GET')).items[0];assert.equal(channel.name,'Chaîne test');
  assert.equal((await f.repo.resolve({source:m3u.source.id,kind:'channels',id:channel.id})).url,f.base+'/live/one.ts');
  const url=new URL('/get.php',f.base);url.searchParams.set('username',f.user);url.searchParams.set('password',f.password);
  const xtream=await f.repo.call('/api/sources','POST',{type:'m3u',name:'Compte',url:url.href});assert.equal(xtream.source.type,'xtream');
  await assert.rejects(f.repo.call('/api/sources','POST',{type:'xtream',name:'Refus',server:f.base,username:'bad',password:'bad'}),{code:'auth'});
 }finally{await f.close();}
});
test('network limits apply after gzip; unsafe redirects and authority credentials are rejected',async()=>{
 const f=await fixture();try{const network=new Network();await assert.rejects(network.get(f.base+'/gzip',1000),{code:'too_large'});await assert.rejects(network.get(f.base+'/unsafe'),{code:'address'});assert.throws(()=>address('https://user:password@example.test'),{code:'address'});}finally{await f.close();}
});
test('private DB8 vault encrypts source data, reloads and refuses tampered records',async()=>{
 let record=null,revision=0;
 const bus=async(uri,payload)=>{if(uri.endsWith('/putKind'))return {returnValue:true};if(uri.endsWith('/find'))return {results:record?[clone(record)]:[]};if(uri.endsWith('/put')){record=clone(payload.objects[0]);record._id='private';record._rev=++revision;return {results:[{id:record._id,rev:record._rev}]};}throw Error('Unexpected method');};
 const first=new Vault(bus);assert.deepEqual(await first.load(),[]);await first.save([{credentials:{password:'private-secret'}}]);assert.doesNotMatch(JSON.stringify(record),/private-secret|password/);
 const again=new Vault(bus);assert.equal((await again.load())[0].credentials.password,'private-secret');
 record.data=Buffer.from('corrupt').toString('base64');await assert.rejects(new Vault(bus).load(),{code:'storage'});
});
test('large VOD replies fall back to incremental category requests without duplicate identifiers',async()=>{
 let saved=[];const network={json:async url=>{const query=new URL(url).searchParams,action=query.get('action');if(!action)return {user_info:{auth:1,status:'Active'}};if(action==='get_live_streams')return [{stream_id:1,name:'TV'}];if(action==='get_vod_streams'&&!query.has('category_id')){const e=new Error('Large');e.code='too_large';throw e;}if(action==='get_vod_streams')return [{stream_id:10,name:'Same',category_id:1},{stream_id:Number(query.get('category_id'))+20,name:'Film',category_id:query.get('category_id')}];return [{category_id:1,category_name:'A'},{category_id:2,category_name:'B'}];}};
 const repo=new Repository({load:async()=>saved,save:async s=>saved=s},network),source=(await repo.call('/api/sources','POST',{type:'xtream',name:'Test',server:'http://example.test',username:'test',password:'test'})).source;
 const path='/api/sources/'+source.id+'/movies';await repo.call(path,'GET');
 for(let i=0;i<20;i++){const page=await repo.call(path,'GET');if(page.import.status==='complete'){assert.equal(page.total,3);return;}await new Promise(setImmediate);}assert.fail('Incremental import did not finish');
});

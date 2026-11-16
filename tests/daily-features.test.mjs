import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const code=await readFile(new URL('../design/experience.js',import.meta.url),'utf8');
const source='a'.repeat(32),other='e'.repeat(32);
const rows=kind=>Array.from({length:72},(_,i)=>({id:(kind==='movies'?'b':'c')+(i+1).toString(16).padStart(23,'0'),name:kind+' '+i,hasPoster:false}));
async function start(storage=new Map(),day=7,id=source,failExtra=false){
 let date=new Date(2026,10,day,12).getTime();class Clock extends Date{constructor(...a){super(...(a.length?a:[date]));}static now(){return date;}}
 let html='';const events={};const current={id,type:'xtream'},requests=[];
 const window={ApazPlayer:{open:item=>window.played=item}};
 vm.runInNewContext(code,{window,Date:Clock,document:{addEventListener:(name,fn)=>events[name]=fn},localStorage:{getItem:key=>storage.get(key)??null,setItem:(key,value)=>storage.set(key,value)},setTimeout,clearTimeout});
 const api=window.ApazExperience;api.init({active:()=>current,paint:()=>html=api.home(current),request:async path=>{requests.push(path);const url=new URL(path,'http://local'),kind=url.pathname.split('/').at(-1);if(kind==='channels')return {items:[]};const page=Number(url.searchParams.get('page')||1);if(page>1&&failExtra)throw Error('Offline');return {items:rows(kind).slice((page-1)*36,page*36),page,pageSize:36,catalogueTotal:72};}});
 html=api.home(current);const flush=async()=>{for(let i=0;i<12;i++)await new Promise(setImmediate);};await flush();
 return {storage,requests,api,window,events,current,flush,html:()=>html,advance:()=>{date+=86400000;events.visibilitychange();},selection:()=>JSON.parse(storage.get('apaz-daily-features:'+id))?.items};
}
test('daily selection is stable all day and after restart, changes the next day and is source scoped',async()=>{
 const f=await start();const ids=f.selection().map(i=>i.id);assert.equal(ids.length,5);
 const plan=()=>JSON.parse(f.storage.get('apaz-daily-features:'+source));
 const filmIds=plan().movies.map(i=>i.id),seriesIds=plan().series.map(i=>i.id);
 assert.equal(filmIds.length,12);assert.equal(seriesIds.length,12);
 assert.ok(filmIds.every(id=>!ids.includes(id)));assert.ok(seriesIds.every(id=>!ids.includes(id)));
 assert.equal(f.selection().filter(i=>i.kind==='movies').length,3);
 f.api.recordPlayback(f.selection()[0],f.selection()[0].name);f.api.refresh();assert.deepEqual(f.selection().map(i=>i.id),ids);
 const again=await start(f.storage);assert.deepEqual(again.selection().map(i=>i.id),ids);
 assert.deepEqual(plan().movies.map(i=>i.id),filmIds);assert.deepEqual(plan().series.map(i=>i.id),seriesIds);
 f.advance();await f.flush();assert.notDeepEqual(f.selection().map(i=>i.id),ids);
 assert.notDeepEqual(plan().movies.map(i=>i.id),filmIds);assert.notDeepEqual(plan().series.map(i=>i.id),seriesIds);
 const second=await start(f.storage,8,other);assert.ok(second.selection().every(i=>i.source===other));
 const item=f.selection()[0];f.events.click({target:{closest:()=>({dataset:{experience:'play',source,kind:item.kind,id:item.id}})}});assert.equal(f.window.played.id,item.id);
});
test('home TV shortcuts prioritize favorites then recent channels, deduplicate and play correctly',async()=>{
 const favorite={id:'d'.repeat(24),source,name:'TF1',category:'France'};
 const recent={id:'f'.repeat(24),source,kind:'channels',name:'M6',title:'M6'};
 const storage=new Map([['apaz-live-favorites',JSON.stringify([favorite,{...favorite,source:other,name:'Autre source'}])],['apaz-watch-history',JSON.stringify([{...favorite,kind:'channels'},recent])]]);
 const f=await start(storage);const tv=f.html().split('Votre télévision, en direct')[1];
 assert.ok(tv.indexOf('TF1')<tv.indexOf('M6'));assert.equal((tv.match(/<strong>TF1<\/strong>/g)||[]).length,1);
 assert.match(tv,/★ Favorite/);assert.match(tv,/Récemment regardée/);assert.doesNotMatch(tv,/Autre source/);
 f.events.click({target:{closest:()=>({dataset:{experience:'play',source,kind:'channels',id:favorite.id}})}});
 assert.equal(f.window.played.id,favorite.id);assert.equal(f.window.played.name,'TF1');
});
test('unwatched titles are prioritized; extra page failures preserve usable suggestions',async()=>{
 const watched=rows('movies').slice(0,36).map(i=>({...i,source,kind:'movies',title:i.name}));const storage=new Map([['apaz-watch-history',JSON.stringify(watched)]]);
 const f=await start(storage);assert.ok(f.selection().filter(i=>i.kind==='movies').every(i=>!watched.some(w=>w.id===i.id)));
 const fallback=await start(new Map(),7,source,true);assert.match(fallback.html(),/feature-hero/);assert.equal((fallback.html().match(/data-experience="slide"/g)||[]).length,5);
});

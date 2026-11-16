import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const code=await readFile(new URL('../design/experience.js',import.meta.url),'utf8');
const source='a'.repeat(32),movie='b'.repeat(24),channel='c'.repeat(24),series='d'.repeat(24);
async function fixture(entries){
 const stored=new Map([['apaz-watch-history',JSON.stringify(entries)]]),events={},requests=[];
 let html='';const current={id:source};
 const window={ApazDesktop:{},ApazPlayer:{open:item=>{window.played=item;}}};
 vm.runInNewContext(code,{window,document:{addEventListener:(type,fn)=>events[type]=fn},localStorage:{getItem:key=>stored.get(key)??null,setItem:(key,value)=>stored.set(key,value)},Date,setTimeout,clearTimeout});
 const api=window.ApazExperience;
 api.init({active:()=>current,paint:()=>{html=api.home(current);},request:async(path,options)=>{requests.push(path);if(path==='/api/playback/resolve'){const item=JSON.parse(options.body);return {title:item.kind==='channels'?'TF1':item.kind==='movies'?'Taxi':'Série — '+item.episode,duration:5400};}return {items:[]};}});
 html=api.home(current);for(let i=0;i<8;i++)await new Promise(setImmediate);
 return {api,stored,requests,window,events,html:()=>html};
}
test('legacy titles repaired without playing; live channels separated from film resumes',async()=>{
 const f=await fixture([{source,id:movie,kind:'movies',name:'Contenu',title:'Contenu',position:600},{source,id:channel,kind:'channels',name:'Contenu',title:'Contenu'},{source:'e'.repeat(32),id:movie,kind:'movies',name:'Autre source'}]);
 const html=f.html();assert.match(html,/Reprendre la lecture/);assert.match(html,/Chaînes récemment regardées/);
 const resume=html.slice(html.indexOf('id="rail-resume"'),html.indexOf('Chaînes récemment regardées'));
 assert.match(resume,/Taxi/);assert.doesNotMatch(resume,/TF1/);assert.match(resume,/80 min restantes/);
 assert.match(html,/Regarder TF1/);assert.doesNotMatch(html,/>Contenu<|Autre source/);
 assert.equal(f.window.played,undefined);
 const saved=JSON.parse(f.stored.get('apaz-watch-history'));assert.equal(saved.find(i=>i.kind==='channels').name,'TF1');
 assert.equal(saved.find(i=>i.source!==source).name,'Autre source');
});
test('each episode resumes with its own identifier; completed films leave the resume row',async()=>{
 const f=await fixture([{source,id:series,kind:'series',episode:'1',title:'Épisode 1'},{source,id:series,kind:'series',episode:'2',title:'Épisode 2'}]);
 f.events.click({target:{closest:()=>({dataset:{experience:'resume',source,kind:'series',id:series,episode:'2'}})}});
 assert.equal(f.window.played.episode,'2');
 f.api.recordPlayback({source,id:movie,kind:'movies'},'Taxi');f.api.updateProgress({source,id:movie,kind:'movies'},5400,5400,true);f.api.refresh();
 assert.doesNotMatch(f.html(),/Taxi/);
});
test('Windows records the resolved title and passes progress to history',async()=>{
 const native=await readFile(new URL('../desktop/native-player.js',import.meta.url),'utf8');let callback,record,progress;
 const window={ApazDesktop:{play:async()=>({title:'TF1'}),onProgress:fn=>callback=fn},ApazExperience:{recordPlayback:(...args)=>record=args,updateProgress:(...args)=>progress=args,refresh(){}}};
 const storage=new Map();vm.runInNewContext(native,{window,document:{body:{classList:{remove(){},add(){}}},getElementById:()=>null,addEventListener(){}},localStorage:{getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)},alert:message=>{throw Error(message);}});
 await window.ApazPlayer.open({source,id:channel,kind:'channels'});assert.equal(record[1],'TF1');
 window.ApazDesktop.play=async()=>({title:'Taxi'});await window.ApazPlayer.open({source,id:movie,kind:'movies'});
 callback({duration:5400});callback({position:120});assert.equal(progress[1],120);assert.equal(progress[2],5400);
 callback({position:0,completed:true});assert.equal(progress[3],true);
});
test('50 VOD resumes survive TV zapping; removing and restarting target the selected entry',async()=>{
 const f=await fixture([]);
 const id=n=>n.toString(16).padStart(24,'0');
 for(let n=1;n<=60;n++)f.api.recordPlayback({source,id:id(n),kind:'movies'},'Film '+n);
 for(let n=100;n<130;n++)f.api.recordPlayback({source,id:id(n),kind:'channels'},'Chaîne '+n);
 let saved=JSON.parse(f.stored.get('apaz-watch-history'));assert.equal(saved.filter(i=>i.kind==='movies').length,50);assert.equal(saved.filter(i=>i.kind==='channels').length,20);
 f.api.refresh();assert.equal((f.html().match(/class="resume-card"/g)||[]).length,50);
 const click=action=>f.events.click({target:{closest:()=>({dataset:{experience:action,source,kind:'movies',id:id(60)}})}});
 click('restart');assert.equal(f.window.played.restart,true);
 click('remove-resume');saved=JSON.parse(f.stored.get('apaz-watch-history'));assert.equal(saved.some(i=>i.id===id(60)),false);assert.equal(saved.filter(i=>i.kind==='channels').length,20);
});

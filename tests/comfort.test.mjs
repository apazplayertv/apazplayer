import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const code=await readFile(new URL('../design/comfort.js',import.meta.url),'utf8');
function fixture(){
 const storage=new Map(),events={},calls=[],played=[],dialogs=[];
 const window={addEventListener(){},ApazPlayer:{open:async item=>played.push(item)}};
 vm.runInNewContext(code,{window,document:{addEventListener:(type,fn)=>events[type]=fn},localStorage:{getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)},Intl,Date,Promise,alert(){}});
 const api=window.ApazComfort;
 api.init({request:async path=>{calls.push(path);return {item:{name:'Série'},seasons:[{number:1,episodes:[{id:'a',number:1,title:'Pilote'}]},{number:2,episodes:[{id:'b',number:1,title:'Retour'},{id:'c',number:2,title:'Fin'}]}]};},paint(){},toast(){},openDialog:html=>dialogs.push(html),closeDialog(){}});
 return {api,storage,events,calls,played,dialogs};
}
test('audio and subtitles preferences persist; unsupported language never becomes a setting',()=>{
 const f=fixture();assert.equal(f.api.preferences().audioLanguage,'fr');assert.equal(f.api.preferences().subtitleLanguage,'off');
 f.api.trackPreference({type:'audio',language:'eng',enabled:true});assert.equal(f.api.preferences().audioLanguage,'en');
 f.api.trackPreference({type:'sub',language:'fra',enabled:true});assert.equal(f.api.preferences().subtitleLanguage,'fr');
 f.api.trackPreference({type:'sub',language:'',enabled:false});assert.equal(f.api.preferences().subtitleLanguage,'off');
 f.api.change({audioLanguage:'not-a-language'});assert.equal(f.api.preferences().audioLanguage,'fr');
 assert.match(f.api.settings(),/MISE À JOUR|Version et mises à jour/);assert.equal(f.calls.length,0);
});
test('series resumes unfinished episode and proposes next across seasons, auto-next is optional',async()=>{
 const f=fixture(),item={source:'source',id:'series',kind:'series',episode:'a'};
 const first=await f.api.series.prepare(item);assert.equal(first.season,'1');assert.equal(first.nextEpisode.episode,'b');assert.equal(first.nextEpisode.season,'2');
 f.api.series.record({...first,position:120});
 const data={item:{name:'Série'},seasons:[{number:1,episodes:[{id:'a',number:1}]},{number:2,episodes:[{id:'b',number:1}]}]};
 assert.equal(f.api.series.resume('source','series',data).episode,'a');
 f.api.series.record({...first,completed:true});assert.equal(f.api.series.resume('source','series',data).episode,'b');
 assert.equal(f.api.preferences().autoNext,true,'auto-next is on by default');
 f.api.change({audioLanguage:'en'});assert.equal(f.api.preferences().autoNext,true,'changing another preference keeps the default');
 f.api.change({autoNext:false});assert.equal(f.api.preferences().autoNext,false);await f.api.series.ended(first);assert.equal(f.played.length,0);
 f.api.change({autoNext:true});await f.api.series.ended(first);assert.equal(f.played[0].episode,'b');
 const last=await f.api.series.prepare({...item,episode:'c'});assert.equal(last.nextEpisode,null);await f.api.series.ended(last);assert.equal(f.played.length,1);
});
test('playback errors are specific, safe and do not falsely diagnose expired accounts from 403',()=>{
 const f=fixture();for(const code of ['401','403','404','429','codec','network','expired','unknown']){const error=f.api.explain({code});assert.ok(error.title&&error.message);}
 assert.doesNotMatch(f.api.explain({code:'403'}).title,/expiré|inactif/);
 f.api.playerError({code:'network',message:'http://secret/password'},null);
 assert.doesNotMatch(f.dialogs.at(-1),/secret|password/);
 assert.match(f.api.explain({message:'404'}).title,/indisponible/);
});
test('Android player retains the episode through native close/open transitions and forwards completion',async()=>{
 const native=await readFile(new URL('../android/native-player.js',import.meta.url),'utf8'),storage=new Map();let progress,ended,next;
 const window={ApazAndroid:{play:value=>{next=JSON.parse(value);}},ApazExperience:{refresh(){},updateProgress:(...args)=>progress=args},ApazComfort:{preferences:()=>({audioLanguage:'en'}),series:{prepare:async item=>({...item,nextEpisode:{episode:'two'}}),ended:item=>ended=item}}};
 vm.runInNewContext(native,{window,localStorage:{setItem:(key,value)=>storage.set(key,value)}});
 await window.ApazPlayer.open({source:'source',kind:'series',id:'series',episode:'one'});
 window.__apazPlayerState(false);window.__apazPlayerState(true);window.__apazPlayerProgress(120,2400,false);
 assert.equal(progress[0].episode,'one');assert.equal(progress[1],120);assert.equal(next.preferences.audioLanguage,'en');
 window.__apazPlayerEnded();assert.equal(ended.episode,'one');
 window.__apazNextEpisode();await new Promise(setImmediate);assert.equal(next.episode,'two');
});

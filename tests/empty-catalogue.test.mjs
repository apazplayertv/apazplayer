import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const code=await readFile(new URL('../design/sources.js',import.meta.url),'utf8');
async function app({sources=[],failure=false,active=null}={}){
 const stored=new Map([['apaz-active-source',JSON.stringify(active||'old-account-source')]]);let dialog='';
 const window={addEventListener(){},ApazLibrary:{init(){},render:()=>'<div>Catalogue réel</div>'},ApazExperience:{init(){},home:()=>'<div>Accueil réel</div>'}};
 vm.runInNewContext(code,{window,document:{activeElement:null,querySelector:()=>null,addEventListener(){}},location:{protocol:'https:'},localStorage:{getItem:key=>stored.get(key)??null,setItem:(key,value)=>stored.set(key,value)},fetch:async path=>{if(failure)throw Error('Service indisponible');return {ok:true,json:async()=>path==='/api/sources'?{sources}:{items:[],total:0,page:1}};},AbortController,URLSearchParams,setTimeout,clearTimeout});
 const initial=window.ApazSources.renderPage('accueil');
 await window.ApazSources.init({render(){},openDialog:html=>{dialog=html;}});
 return {api:window.ApazSources,initial,search(){window.ApazSources.search();return dialog;}};
}
test('fresh installation has no demo on any catalogue page',async()=>{const {api,initial,search}=await app();assert.match(initial,/Chargement/);for(const page of ['accueil','direct','films','series','favoris','categories']){const html=api.renderPage(page);assert.match(html,/Ajouter ma première source/);assert.doesNotMatch(html,/L’autre rive|Station 09|Apaz Cinéma|démonstration/);}assert.equal(api.isActive(),false);assert.match(search(),/première source/);assert.doesNotMatch(api.renderPage('sources'),/démonstration/);});
test('network failure shows retry without falling back to demo',async()=>{const {api}=await app({failure:true});assert.match(api.renderPage('films'),/Service indisponible/);assert.match(api.renderPage('films'),/Réessayer/);});
test('existing source still renders actual content',async()=>{const source={id:'source',name:'Mon compte',categories:[],channelCount:0};const {api}=await app({sources:[source],active:source.id});assert.match(api.renderPage('accueil'),/Accueil réel/);assert.match(api.renderPage('films'),/Catalogue réel/);});

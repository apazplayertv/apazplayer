import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../desktop/i18n.js',import.meta.url),'utf8');
function load(stored,system='fr-FR'){
 const window={},reloads=[],saved=new Map(stored?[['apaz-ui-language',stored]]:[]);
 vm.runInNewContext(source,{window,localStorage:{getItem:k=>saved.has(k)?saved.get(k):null,setItem:(k,v)=>saved.set(k,v)},navigator:{language:system},document:{readyState:'loading',addEventListener(){},documentElement:{}},location:{reload:()=>reloads.push(1)}});
 return {api:window.ApazI18n,reloads,saved};
}
test('French stays the original text and uses fr-FR formatting',()=>{
 const {api}=load('fr');assert.equal(api.lang,'fr');assert.equal(api.locale,'fr-FR');assert.equal(api.t('Paramètres'),'Paramètres');
});
test('English translates labels, plurals, durations and aria text; unknown text is untouched',()=>{
 const {api}=load('en'),t=api.t;
 assert.equal(api.lang,'en');assert.equal(api.locale,'en-GB');
 assert.equal(t('Accueil'),'Home');assert.equal(t('TV en direct'),'Live TV');assert.equal(t('  Ma liste  '),'  My list  ');
 assert.equal(t('1 résultat'),'1 result');assert.equal(t('16 029 résultats'),'16 029 results');
 assert.equal(t('Apaz TV · 120 titres chargés'),'Apaz TV · 120 titles loaded');
 assert.equal(t('Saison 2 · 8 épisodes'),'Season 2 · 8 episodes');
 assert.equal(t('S1 · E3 · 18 min restantes'),'S1 · E3 · 18 min left');
 assert.equal(t('▶ Reprendre S2 · E5'),'▶ Resume S2 · E5');
 assert.equal(t('Films à charger · Séries à charger'),'Movies to load · Series to load');
 assert.equal(t('Retirer des favoris : TF1'),'Remove from favorites: TF1');
 assert.equal(t('Découvrir Taxi'),'Discover Taxi');
 assert.equal(t('Enchaîner automatiquement l’épisode suivant'),'Automatically play the next episode');
 assert.equal(t('Le Parrain'),'Le Parrain');assert.equal(t('Rose'),'Rose');
});
test('the language follows the system on first launch and switching saves it then reloads',()=>{
 assert.equal(load(null,'fr-CA').api.lang,'fr');assert.equal(load(null,'en-US').api.lang,'en');assert.equal(load(null,'es-ES').api.lang,'es');assert.equal(load(null,'pt-BR').api.lang,'pt');assert.equal(load(null,'ar-SA').api.lang,'ar');assert.equal(load(null,'de-DE').api.lang,'en');
 const {api,reloads,saved}=load('fr');api.set('en');assert.equal(saved.get('apaz-ui-language'),'en');assert.equal(reloads.length,1);
 api.set('de');assert.equal(reloads.length,1,'unsupported languages are ignored');
});

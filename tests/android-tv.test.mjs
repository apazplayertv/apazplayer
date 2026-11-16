import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from '@playwright/test';

test('TV remote navigates source fields, filters, shelves and preferences without touch',async()=>{
 const root=resolve('android/app/src/main/assets/web'),source='a'.repeat(32),errors=[];
 const server=createServer(async(req,res)=>{try{const path=new URL(req.url,'http://test').pathname,file=resolve(root,'.'+(path==='/'?'/index.html':path));if(!file.startsWith(root))throw Error();res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml'})[extname(file)]||'application/octet-stream');res.end(await readFile(file));}catch{res.statusCode=404;res.end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  const context=await browser.newContext({viewport:{width:1280,height:720}});
  await context.addInitScript(()=>{
   const request=window.fetch.bind(window);
   window.ApazAndroid={info:()=>JSON.stringify({platform:'android',television:localStorage.getItem('test-device')!=='phone',version:'0.4.0-test'}),setTextEditing:value=>window.tvEditing=value,call:(id,path,method,body)=>request(path,{method,...(method==='GET'?{}:{body})}).then(async response=>window.__apazReply(id,response.status,await response.json())),play:item=>window.played=JSON.parse(item),closePlayer:()=>window.__apazPlayerState(false)};
  });
  await context.route('**/api/**',route=>{const url=new URL(route.request().url());if(url.pathname==='/api/sources')return route.fulfill({json:{sources:[{id:source,name:'Salon TV',type:'xtream',channelCount:2,categories:[{name:'France',count:2}]}]}});if(url.pathname.endsWith('/poster'))return route.fulfill({status:404,body:''});const kind=url.pathname.split('/').pop();let items=Array.from({length:10},(_,i)=>({id:(kind==='movies'?'b':kind==='series'?'c':'d').repeat(22)+String(i).padStart(2,'0'),name:(kind==='channels'?'Chaîne ':kind==='series'?'Série ':'Film ')+i,category:'France',hasPoster:false}));return route.fulfill({json:{items,total:items.length,catalogueTotal:items.length,page:1,pageSize:36,categories:[{name:'France',count:items.length}]}});});
  const page=await context.newPage();page.setDefaultTimeout(10000);page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+server.address().port);await page.locator('.feature-hero').waitFor();
  assert.equal(await page.locator('html').getAttribute('data-apaz-device'),'tv');
  await page.locator('.nav-button[data-id=sources]').focus();await page.keyboard.press('Enter');
  const add=page.locator('[data-source-action=add]').first();await add.focus();await page.keyboard.press('Enter');
  const input=page.locator('#source-name');await input.waitFor();await input.focus();await page.keyboard.press('ArrowDown');assert.equal(await input.evaluate(el=>el===document.activeElement),false);assert.notEqual(await page.evaluate(()=>window.tvEditing),true);
  await input.focus();await page.keyboard.press('Enter');assert.equal(await page.evaluate(()=>window.tvEditing),true);
  await page.keyboard.type('Salon test');await page.keyboard.press('Enter');assert.equal(await input.inputValue(),'Salon test');assert.equal(await page.evaluate(()=>window.tvEditing),false);
  await page.keyboard.press('Escape');await page.waitForFunction(()=>!document.getElementById('dialog').open);
  await page.locator('.nav-button[data-id=direct]').focus();await page.keyboard.press('Enter');const category=page.locator('#source-category');await category.focus();await page.keyboard.press('Enter');
  await page.locator('.tv-options').waitFor();await page.keyboard.press('ArrowDown');await page.keyboard.press('Enter');await page.waitForFunction(()=>document.getElementById('source-category').value==='France');
  assert.equal(await page.locator('.tv-options').count(),0);await page.waitForFunction(()=>document.activeElement.id==='source-category');
  await page.locator('.imported-channel').first().focus();await page.keyboard.press('Enter');assert.equal(await page.evaluate(()=>window.played.kind),'channels');await page.evaluate(()=>window.__apazPlayerState(false));
  await page.locator('.nav-button[data-id=reglages]').focus();await page.keyboard.press('Enter');const audio=page.locator('[data-comfort-pref=audioLanguage]');await audio.focus();await page.keyboard.press('Enter');await page.keyboard.press('ArrowDown');await page.keyboard.press('Enter');assert.equal(await page.evaluate(()=>ApazComfort.preferences().audioLanguage),'en');
  for(const [width,height] of [[1280,720],[960,540],[854,480]]){
   await page.setViewportSize({width,height});await page.locator('.nav-button[data-id=accueil]').focus();await page.keyboard.press('Enter');await page.locator('.feature-hero').waitFor();await page.evaluate(()=>scrollTo(0,0));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),width+' no horizontal page overflow');
   for(const id of ['sources','reglages']){const box=await page.locator('.nav-button[data-id='+id+']').boundingBox();assert.ok(box&&box.x>=30&&box.x+box.width<=width-30,'visible TV menu '+id);}
   await page.locator('#rail-movies .stream-card').first().focus();for(let i=0;i<7;i++)await page.keyboard.press('ArrowRight');
   assert.equal(await page.evaluate(()=>document.activeElement.closest('#rail-movies')?.id),'rail-movies');
   assert.ok(await page.evaluate(()=>{const a=document.activeElement.getBoundingClientRect(),b=document.getElementById('rail-movies').getBoundingClientRect();return a.left>=b.left+4&&a.right<=b.right-4;}),'focused card fully visible');
   if(width===960){await mkdir('.local/design-preview',{recursive:true});await page.screenshot({path:'.local/design-preview/android-tv-960.png'});}
  }
  await page.evaluate(()=>localStorage.setItem('test-device','phone'));await page.setViewportSize({width:390,height:844});await page.reload();await page.locator('.feature-hero').waitFor();assert.equal(await page.locator('html').getAttribute('data-apaz-device'),'phone');assert.equal(await page.evaluate(()=>typeof window.ApazTV),'undefined');assert.ok(await page.locator('.mobile-more').isVisible());
  assert.deepEqual(errors,[]);
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
});

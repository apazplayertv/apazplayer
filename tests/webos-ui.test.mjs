import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from '@playwright/test';
const require=createRequire(import.meta.url),{Repository}=require('../webos/service/repository.cjs');
test('packaged LG app imports an account through Luna, navigates with remote and plays a complete video',{timeout:45000},async()=>{
 const root=resolve('webos/build/app'),media=await readFile('tests/fixtures/lg-eight-seconds.mp4'),requests=[],errors=[];
 const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://test');
  if(url.pathname==='/player_api.php'){
   let result;switch(url.searchParams.get('action')){
    case null:result={user_info:{auth:1,status:'Active'}};break;
    case 'get_live_streams':result=[{stream_id:1,name:'TV de contrôle',category_id:1}];break;
    case 'get_vod_streams':result=[{stream_id:2,name:'Film de contrôle',category_id:1,container_extension:'mp4'}];break;
    case 'get_series':result=[{series_id:3,name:'Série de contrôle',category_id:1}];break;
    case 'get_vod_info':result={info:{plot:'Film de contrôle'},movie_data:{container_extension:'mp4'}};break;
    case 'get_series_info':result={info:{name:'Série de contrôle'},episodes:{1:[{id:10,title:'Épisode 1',episode_num:1},{id:11,title:'Épisode 2',episode_num:2}]}};break;
    default:result=[{category_id:1,category_name:'France'}];
   }res.setHeader('Content-Type','application/json');res.end(JSON.stringify(result));return;
  }
  if(/^\/(movie|series|live)\//.test(url.pathname)){
   let start=0,end=media.length-1;const range=req.headers.range?.match(/bytes=(\d+)-(\d*)/);if(range){start=Number(range[1]);if(range[2])end=Math.min(end,Number(range[2]));res.statusCode=206;res.setHeader('Content-Range',`bytes ${start}-${end}/${media.length}`);}res.setHeader('Content-Type','video/mp4');res.setHeader('Accept-Ranges','bytes');res.setHeader('Content-Length',end-start+1);res.end(media.subarray(start,end+1));return;
  }
  try{const file=resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));if(!file.startsWith(root))throw Error();res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml'})[extname(file)]||'application/octet-stream');res.end(await readFile(file));}catch{res.statusCode=404;res.end();}
 });await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 let saved=[];const repository=new Repository({load:async()=>saved,save:async value=>{saved=JSON.parse(JSON.stringify(value));}});
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  const context=await browser.newContext({viewport:{width:1920,height:1080}});
  await context.exposeBinding('__luna',async(_,uri,payload)=>{requests.push(uri);const method=uri.split('/').pop();try{let data;if(method==='session')return {returnValue:true,subscribed:true};if(method==='request')data=await repository.call(payload.path,payload.method,payload.body);else if(method==='resolve')data=await repository.resolve(payload);else if(method==='image')data=await repository.image(payload);return {returnValue:true,data};}catch(error){return {returnValue:false,errorCode:error.code||'unknown',errorText:error.message};}});
  await context.addInitScript(()=>{window.PalmSystem={identifier:'fr.apaz.player',isKeyboardVisible:false,platformBack:()=>{window.exited=true;}};window.PalmServiceBridge=class{call(uri,payload){window.__luna(uri,JSON.parse(payload)).then(result=>{if(!this.cancelled)this.onservicecallback(JSON.stringify(result));});}cancel(){this.cancelled=true;}};});
  const page=await context.newPage();page.setDefaultTimeout(10000);page.on('pageerror',e=>errors.push(e.message));await page.goto(base);
  await page.getByRole('button',{name:'Ajouter ma source',exact:true}).waitFor();
  assert.equal(await page.locator('#auth-gate').count(),0);assert.equal(await page.locator('.source-launch-notice').count(),0);
  await page.getByRole('button',{name:'Ajouter ma source',exact:true}).click();await page.getByRole('button',{name:'Compte Xtream',exact:true}).click();
  await page.locator('[name=name]').fill('Salon LG');await page.locator('[name=server]').fill(base);await page.locator('[name=username]').fill('fixture');await page.locator('[name=password]').fill('fixture');
  await page.getByRole('button',{name:'Vérifier et ajouter',exact:true}).click();await page.locator('.imported-channel').waitFor();
  await page.locator('.nav-button[data-id=films]').focus();await page.keyboard.press('Enter');await page.locator('.library-card').waitFor();assert.ok(await page.locator('.library-poster').evaluate(el=>el.getBoundingClientRect().height>100));
  await page.locator('.library-card').focus();await page.keyboard.press('Enter');await page.getByRole('button',{name:'▶ Lire le film',exact:true}).waitFor();await page.getByRole('button',{name:'▶ Lire le film',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('.lg-player video')?.currentTime>0.5);assert.equal(await page.locator('.lg-player h2').innerText(),'Film de contrôle');
  const box=await page.locator('.lg-player video').boundingBox();assert.equal(box.width,1920);assert.equal(box.height,1080);
  await page.waitForFunction(()=>document.querySelector('.lg-controls')?.hidden===true,null,{timeout:7000});
  await page.keyboard.press('ArrowUp');await page.getByRole('button',{name:'Audio',exact:true}).click();await page.locator('.lg-tracks').waitFor();
  await page.evaluate(()=>window.dispatchEvent(new KeyboardEvent('keydown',{keyCode:461,bubbles:true})));assert.equal(await page.locator('.lg-tracks').count(),0);
  await page.evaluate(()=>window.dispatchEvent(new KeyboardEvent('keydown',{keyCode:461,bubbles:true})));assert.equal(await page.locator('.lg-player').count(),1);
  await page.evaluate(()=>window.dispatchEvent(new KeyboardEvent('keydown',{keyCode:461,bubbles:true})));assert.equal(await page.locator('.lg-player').count(),0);
  const history=await page.evaluate(()=>JSON.parse(localStorage.getItem('apaz-watch-history')));assert.equal(history[0].name,'Film de contrôle');assert.ok(history[0].position>0);
  await page.locator('#dialog [data-action=close]').click();
  await page.locator('.nav-button[data-id=series]').click();await page.locator('.library-card').click();await page.locator('[data-library=play][data-episode]').first().waitFor();
  await page.evaluate(()=>ApazComfort.change({autoNext:true}));await page.locator('[data-library=play][data-episode]').first().click();
  await page.waitForFunction(()=>document.querySelector('.lg-player video')?.readyState>=1);await page.evaluate(()=>document.querySelector('.lg-player video').currentTime=7.8);
  await page.waitForFunction(()=>document.querySelector('.lg-player h2')?.textContent.includes('Épisode 2'));
  await page.evaluate(()=>ApazPlayer.close());await page.reload();await page.locator('.feature-hero').waitFor();assert.equal(saved.length,1);assert.ok(requests.every(uri=>uri.startsWith('luna://fr.apaz.player.service/')));
  assert.deepEqual(errors,[]);await mkdir('.local/design-preview',{recursive:true});await page.screenshot({path:'.local/design-preview/lg-home.png'});
 }finally{await browser.close();server.closeAllConnections();await new Promise(r=>server.close(r));}
});

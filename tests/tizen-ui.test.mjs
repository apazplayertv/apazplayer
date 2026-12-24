import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from '@playwright/test';

function createFixtureServer(root,media){
 return createServer(async(req,res)=>{
  const url=new URL(req.url,'http://test');
  res.setHeader('Access-Control-Allow-Origin','*');
  if(url.pathname==='/player_api.php'){
   let result;
   switch(url.searchParams.get('action')){
    case null:result={user_info:{auth:1,status:'Active'}};break;
    case 'get_live_streams':result=[{stream_id:1,name:'TV Samsung Test',category_id:1}];break;
    case 'get_vod_streams':result=[{stream_id:2,name:'Film Samsung',category_id:1,container_extension:'mp4'}];break;
    case 'get_series':result=[{series_id:3,name:'Série Samsung',category_id:1}];break;
    case 'get_vod_info':result={info:{plot:'Film de contrôle Samsung'},movie_data:{container_extension:'mp4'}};break;
    case 'get_series_info':result={info:{name:'Série Samsung'},episodes:{1:[{id:10,title:'Épisode 1',episode_num:1},{id:11,title:'Épisode 2',episode_num:2}]}};break;
    default:result=[{category_id:1,category_name:'France'}];
   }
   res.setHeader('Content-Type','application/json');
   res.end(JSON.stringify(result));
   return;
  }
  if(/^\/(movie|series|live)\//.test(url.pathname)){
   let start=0,end=media.length-1;
   const range=req.headers.range?.match(/bytes=(\d+)-(\d*)/);
   if(range){start=Number(range[1]);if(range[2])end=Math.min(end,Number(range[2]));res.statusCode=206;res.setHeader('Content-Range',`bytes ${start}-${end}/${media.length}`);}
   res.setHeader('Content-Type','video/mp4');
   res.setHeader('Accept-Ranges','bytes');
   res.setHeader('Content-Length',end-start+1);
   res.end(media.subarray(start,end+1));
   return;
  }
  if(url.pathname.includes('webapis.js')){
   res.setHeader('Content-Type','text/javascript');
   res.end('/* webapis stub in browser test */');
   return;
  }
  try{
   const file=resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
   if(!file.startsWith(root))throw Error();
   res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.png':'image/png'})[extname(file)]||'application/octet-stream');
   res.end(await readFile(file));
  }catch{res.statusCode=404;res.end();}
 });
}

test('packaged Samsung Tizen app imports Xtream, navigates with Return (10009), plays video and persists in IndexedDB',{timeout:45000},async()=>{
 const root=resolve('tizen/build/app');
 const media=await readFile('tests/fixtures/lg-eight-seconds.mp4');
 const errors=[];
 const server=createFixtureServer(root,media);
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;

 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  const context=await browser.newContext({viewport:{width:1920,height:1080}});
  await context.addInitScript(()=>{
   window.__tizenExited=false;
   window.__registeredKeys=[];
   window.tizen={
    tvinputdevice:{registerKeyBatch:keys=>{window.__registeredKeys=keys;}},
    application:{getCurrentApplication:()=>({exit:()=>{window.__tizenExited=true;}})}
   };
  });
  const page=await context.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror',e=>errors.push(e.message));

  await page.goto(base);
  await page.getByRole('button',{name:'Ajouter ma source',exact:true}).waitFor();
  assert.deepEqual(await page.evaluate(()=>window.__registeredKeys),['MediaPlayPause','MediaPlay','MediaPause','MediaStop','MediaFastForward','MediaRewind']);
  assert.equal(await page.locator('#auth-gate').count(),0);
  assert.equal(await page.locator('.source-launch-notice').count(),0);

  await page.getByRole('button',{name:'Ajouter ma source',exact:true}).click();
  await page.getByRole('button',{name:'Compte Xtream',exact:true}).click();
  await page.locator('[name=name]').fill('Salon Samsung');
  await page.locator('[name=server]').fill(base);
  await page.locator('[name=username]').fill('fixture');
  await page.locator('[name=password]').fill('fixture');
  await page.getByRole('button',{name:'Vérifier et ajouter',exact:true}).click();
  await page.locator('.imported-channel').waitFor();

  await page.locator('.nav-button[data-id=films]').focus();
  await page.keyboard.press('Enter');
  await page.locator('.library-card').waitFor();
  assert.ok(await page.locator('.library-poster').evaluate(el=>el.getBoundingClientRect().height>100));

  await page.locator('.library-card').focus();
  await page.keyboard.press('Enter');
  await page.getByRole('button',{name:'▶ Lire le film',exact:true}).waitFor();
  await page.getByRole('button',{name:'▶ Lire le film',exact:true}).click();

  await page.waitForFunction(()=>document.querySelector('.tizen-player video')?.currentTime>0.5);
  assert.equal(await page.locator('.tizen-player h2').innerText(),'Film Samsung');
  const box=await page.locator('.tizen-player video').boundingBox();
  assert.equal(box.width,1920);assert.equal(box.height,1080);

  await page.waitForFunction(()=>document.querySelector('.tizen-controls')?.hidden===true,null,{timeout:7000});
  await page.keyboard.press('ArrowUp');
  await page.getByRole('button',{name:'Audio',exact:true}).click();
  await page.locator('.tizen-tracks').waitFor();

  // Samsung Return key = 10009 : ferme pistes -> masque contrôles -> ferme lecteur
  await page.evaluate(()=>window.dispatchEvent(new KeyboardEvent('keydown',{keyCode:10009,bubbles:true})));
  assert.equal(await page.locator('.tizen-tracks').count(),0);
  await page.evaluate(()=>window.dispatchEvent(new KeyboardEvent('keydown',{keyCode:10009,bubbles:true})));
  assert.equal(await page.locator('.tizen-player').count(),1);
  await page.evaluate(()=>window.dispatchEvent(new KeyboardEvent('keydown',{keyCode:10009,bubbles:true})));
  assert.equal(await page.locator('.tizen-player').count(),0);

  const history=await page.evaluate(()=>JSON.parse(localStorage.getItem('apaz-watch-history')));
  assert.equal(history[0].name,'Film Samsung');
  assert.ok(history[0].position>0);

  await page.locator('#dialog [data-action=close]').click();
  await page.locator('.nav-button[data-id=series]').click();
  await page.locator('.library-card').click();
  await page.locator('[data-library=play][data-episode]').first().waitFor();
  await page.evaluate(()=>ApazComfort.change({autoNext:true}));
  await page.locator('[data-library=play][data-episode]').first().click();
  await page.waitForFunction(()=>document.querySelector('.tizen-player video')?.readyState>=1);
  await page.evaluate(()=>document.querySelector('.tizen-player video').currentTime=7.8);
  await page.waitForFunction(()=>document.querySelector('.tizen-player h2')?.textContent.includes('Épisode 2'));

  await page.evaluate(()=>ApazPlayer.close());
  await page.reload();
  await page.locator('.feature-hero').waitFor();

  // Retour à la racine -> appelle tizen.application.getCurrentApplication().exit()
  await page.evaluate(()=>window.dispatchEvent(new KeyboardEvent('keydown',{keyCode:10009,bubbles:true})));
  assert.equal(await page.evaluate(()=>window.__tizenExited),true);

  assert.deepEqual(errors,[]);
  await mkdir('.local/design-preview',{recursive:true});
  await page.screenshot({path:'.local/design-preview/tizen-home.png'});
 }finally{
  await browser.close();
  server.closeAllConnections();
  await new Promise(r=>server.close(r));
 }
});

test('Samsung AVPlay engine uses webapis.avplay when available on TV',{timeout:30000},async()=>{
 const root=resolve('tizen/build/app');
 const media=await readFile('tests/fixtures/lg-eight-seconds.mp4');
 const errors=[];
 const server=createFixtureServer(root,media);
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;

 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  const context=await browser.newContext({viewport:{width:1920,height:1080}});
  await context.addInitScript(()=>{
   const log=[];
   let listener=null;
   window.__avLog=log;
   window.webapis={
    avplay:{
     open:url=>log.push(['open',url]),
     setDisplayRect:(x,y,w,h)=>log.push(['rect',x,y,w,h]),
     setDisplayMethod:m=>log.push(['method',m]),
     setListener:l=>{listener=l;log.push(['listener']);},
     prepareAsync:ok=>{log.push(['prepareAsync']);setTimeout(()=>{ok();if(listener&&listener.oncurrentplaytime)listener.oncurrentplaytime(12000);if(listener&&listener.onsubtitlechange)listener.onsubtitlechange(2000,'<i>Bonjour</i>');},20);},
     getDuration:()=>120000,
     play:()=>log.push(['play']),
     pause:()=>log.push(['pause']),
     stop:()=>log.push(['stop']),
     close:()=>log.push(['close']),
     seekTo:ms=>log.push(['seekTo',ms]),
     getTotalTrackInfo:()=>[
      {type:'AUDIO',index:1,extra_info:JSON.stringify({language:'fra'})},
      {type:'TEXT',index:2,extra_info:JSON.stringify({language:'eng'})}
     ],
     setSelectTrack:(t,idx)=>log.push(['selectTrack',t,idx])
    }
   };
  });
  const page=await context.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base);

  await page.getByRole('button',{name:'Ajouter ma source',exact:true}).click();
  await page.getByRole('button',{name:'Compte Xtream',exact:true}).click();
  await page.locator('[name=name]').fill('Samsung AVPlay');
  await page.locator('[name=server]').fill(base);
  await page.locator('[name=username]').fill('fixture');
  await page.locator('[name=password]').fill('fixture');
  await page.getByRole('button',{name:'Vérifier et ajouter',exact:true}).click();
  await page.locator('.imported-channel').waitFor();

  await page.locator('.nav-button[data-id=films]').click();
  await page.locator('.library-card').click();
  await page.evaluate(()=>ApazComfort.change({subtitleLanguage:'en'}));
  await page.getByRole('button',{name:'▶ Lire le film',exact:true}).click();

  await page.locator('object.tizen-avplay').waitFor();
  await page.waitForFunction(()=>document.querySelector('.tizen-subtitle')?.textContent==='Bonjour');

  // MediaPlayPause (10252) -> pause puis play
  await page.evaluate(()=>window.dispatchEvent(new KeyboardEvent('keydown',{keyCode:10252,bubbles:true})));
  await page.evaluate(()=>window.dispatchEvent(new KeyboardEvent('keydown',{keyCode:10252,bubbles:true})));

  // Sélection d'une piste audio AVPlay
  await page.getByRole('button',{name:'Audio',exact:true}).click();
  await page.getByRole('button',{name:'fra',exact:true}).click();

  await page.evaluate(()=>ApazPlayer.close());
  const log=await page.evaluate(()=>window.__avLog);
  assert.ok(log.some(e=>e[0]==='open'&&e[1].includes('/movie/fixture/fixture/2.mp4')));
  assert.ok(log.some(e=>e[0]==='rect'&&e[3]===1920&&e[4]===1080));
  assert.ok(log.some(e=>e[0]==='pause'));
  assert.ok(log.some(e=>e[0]==='selectTrack'&&e[1]==='AUDIO'&&e[2]===1));
  assert.ok(log.some(e=>e[0]==='stop'));
  assert.ok(log.some(e=>e[0]==='close'));
  assert.deepEqual(errors,[]);
 }finally{
  await browser.close();
  server.closeAllConnections();
  await new Promise(r=>server.close(r));
 }
});

import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {readFile,mkdir} from 'node:fs/promises';
import {resolve,join,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from '@playwright/test';

const require=createRequire(import.meta.url);
const {Repository}=require('../service/repository.cjs');
const project=resolve(fileURLToPath(new URL('../..',import.meta.url)));
const root=join(project,'webos/build/app');
const outDir=join(project,'webos/seller-lounge/assets');

await mkdir(outDir,{recursive:true});

const media=await readFile(join(project,'tests/fixtures/lg-eight-seconds.mp4'));
const svg=await readFile(join(project,'design/assets/apaz-bird.svg'),'utf8');

const server=createServer(async(req,res)=>{
 const url=new URL(req.url,'http://demo');
 if(url.pathname==='/player_api.php'){
  let result;
  switch(url.searchParams.get('action')){
   case null:result={user_info:{auth:1,status:'Active'}};break;
   case 'get_live_streams':result=[
    {stream_id:1,name:'Horizon Nature 4K',category_id:1},
    {stream_id:2,name:'Classic Cinema',category_id:1},
    {stream_id:3,name:'World Documentaries',category_id:2},
    {stream_id:4,name:'Acoustic Sessions',category_id:2}
   ];break;
   case 'get_vod_streams':result=[
    {stream_id:10,name:'Northern Odyssey',category_id:1,year:'2025',rating:'8.4',container_extension:'mp4'},
    {stream_id:11,name:'Emerald Trails',category_id:1,year:'2024',rating:'7.9',container_extension:'mp4'},
    {stream_id:12,name:'Night on the Archipelago',category_id:2,year:'2023',rating:'8.1',container_extension:'mp4'},
    {stream_id:13,name:'Aurora',category_id:2,year:'2025',rating:'8.7',container_extension:'mp4'}
   ];break;
   case 'get_series':result=[
    {series_id:20,name:'Northern Chronicles',category_id:1,year:'2025',rating:'8.6'},
    {series_id:21,name:'Light Studio',category_id:2,year:'2024',rating:'8.0'}
   ];break;
   case 'get_vod_info':result={info:{plot:'A visual journey across Nordic landscapes and fjords in ultra high definition.',genre:'Documentary',duration:'01:42:00'},movie_data:{container_extension:'mp4'}};break;
   case 'get_series_info':result={info:{name:'Northern Chronicles'},episodes:{1:[{id:100,title:'First Shore',episode_num:1},{id:101,title:'Winter Mist',episode_num:2}]}};break;
   default:result=[{category_id:1,category_name:'Discovery'},{category_id:2,category_name:'Cinema'}];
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
 try{
  const file=resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
  if(!file.startsWith(root))throw Error();
  res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.png':'image/png'})[extname(file)]||'application/octet-stream');
  res.end(await readFile(file));
 }catch{res.statusCode=404;res.end();}
});

await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
let saved=[];
const repository=new Repository({load:async()=>saved,save:async value=>{saved=JSON.parse(JSON.stringify(value));}});
const browser=await chromium.launch({channel:'msedge',headless:true});

try{
 // 1. Store Icon 400x400
 const iconPage=await browser.newPage({viewport:{width:400,height:400},deviceScaleFactor:1});
 await iconPage.setContent('<style>body{margin:0;width:400px;height:400px;background:#081423;display:grid;place-items:center}svg{width:280px;height:280px}</style>'+svg);
 await iconPage.screenshot({path:join(outDir,'store-icon-400x400.png')});
 await iconPage.close();

 // 2. Screenshots 1280x720 (format exact LG Seller Lounge)
 const context=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1});
 await context.exposeBinding('__luna',async(_,uri,payload)=>{
  const method=uri.split('/').pop();
  try{
   let data;
   if(method==='session')return {returnValue:true,subscribed:true};
   if(method==='request')data=await repository.call(payload.path,payload.method,payload.body);
   else if(method==='resolve')data=await repository.resolve(payload);
   else if(method==='image')data=await repository.image(payload);
   return {returnValue:true,data};
  }catch(error){
   return {returnValue:false,errorCode:error.code||'unknown',errorText:error.message};
  }
 });
 await context.addInitScript(()=>{
  try{localStorage.setItem('apaz-ui-language','en');}catch{}
  window.PalmSystem={identifier:'fr.apaz.player',isKeyboardVisible:false,platformBack:()=>{}};
  window.PalmServiceBridge=class{
   call(uri,payload){window.__luna(uri,JSON.parse(payload)).then(result=>{if(!this.cancelled)this.onservicecallback(JSON.stringify(result));});}
   cancel(){this.cancelled=true;}
  };
 });

 const page=await context.newPage();
 await page.goto(base);
 await page.getByRole('button',{name:'Add my source',exact:true}).click();
 await page.getByRole('button',{name:'Xtream account',exact:true}).click();
 await page.locator('[name=name]').fill('Demo Collection');
 await page.locator('[name=server]').fill(base);
 await page.locator('[name=username]').fill('demo');
 await page.locator('[name=password]').fill('demo');
 await page.getByRole('button',{name:'Verify and add',exact:true}).click();
 await page.locator('.imported-channel').first().waitFor();

 // Capture 4 : Sources
 await page.screenshot({path:join(outDir,'04-sources-1280x720.png')});

 // Capture 1 : Accueil
 await page.locator('.nav-button[data-id=accueil]').click();
 await page.locator('.feature-hero').waitFor();
 await page.screenshot({path:join(outDir,'01-accueil-1280x720.png')});

 // Capture 2 : Catalogue Films
 await page.locator('.nav-button[data-id=films]').click();
 await page.locator('.library-card').first().waitFor();
 await page.screenshot({path:join(outDir,'02-films-1280x720.png')});

 // Capture 3 : Lecteur vidéo avec commandes visibles
 await page.locator('.library-card').first().click();
 await page.locator('[data-library=play]').first().click();
 await page.waitForFunction(()=>document.querySelector('.lg-player video')?.currentTime>0.8);
 await page.keyboard.press('ArrowUp');
 await page.screenshot({path:join(outDir,'03-lecteur-1280x720.png')});

 await context.close();
 console.log('Visuels LG Seller Lounge générés dans webos/seller-lounge/assets/ (400×400 + 4 captures 1280×720).');
}finally{
 await browser.close();
 server.closeAllConnections();
 await new Promise(r=>server.close(r));
}

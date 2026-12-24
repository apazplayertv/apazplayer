import {createServer} from 'node:http';
import {readFile,mkdir,stat} from 'node:fs/promises';
import {resolve,join,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from '@playwright/test';

const project=resolve(fileURLToPath(new URL('../..',import.meta.url)));
const root=join(project,'tizen/build/app');
const outDir=join(project,'android/play-store/assets');
await mkdir(outDir,{recursive:true});

const svg=await readFile(join(project,'design/assets/apaz-bird.svg'),'utf8');
const media=await readFile(join(project,'tests/fixtures/lg-eight-seconds.mp4'));
const server=createServer(async(req,res)=>{
 const url=new URL(req.url,'http://demo');
 res.setHeader('Access-Control-Allow-Origin','*');
 if(url.pathname==='/player_api.php'){
  let result;
  switch(url.searchParams.get('action')){
   case null:result={user_info:{auth:1,status:'Active'}};break;
   case 'get_live_streams':result=[
    {stream_id:1,name:'Horizon Nature 4K',category_id:1},
    {stream_id:2,name:'Ciné Classique',category_id:1},
    {stream_id:3,name:'Documentaires Monde',category_id:2}
   ];break;
   case 'get_vod_streams':result=[
    {stream_id:10,name:'L’Odyssée Boréale',category_id:1,year:'2025',rating:'8.4',container_extension:'mp4'},
    {stream_id:11,name:'Les Sentiers d’Émeraude',category_id:1,year:'2024',rating:'7.9',container_extension:'mp4'},
    {stream_id:12,name:'Nuit sur l’Archipel',category_id:2,year:'2023',rating:'8.1',container_extension:'mp4'},
    {stream_id:13,name:'Aurore',category_id:2,year:'2025',rating:'8.7',container_extension:'mp4'}
   ];break;
   case 'get_series':result=[{series_id:20,name:'Chroniques du Nord',category_id:1,year:'2025',rating:'8.6'}];break;
   case 'get_vod_info':result={info:{plot:'Une traversée visuelle des paysages nordiques en ultra haute définition.',genre:'Documentaire',duration:'01:42:00'},movie_data:{container_extension:'mp4'}};break;
   case 'get_series_info':result={info:{name:'Chroniques du Nord'},episodes:{1:[{id:100,title:'Premier Rivage',episode_num:1}]}};break;
   default:result=[{category_id:1,category_name:'Découverte'},{category_id:2,category_name:'Cinéma'}];
  }
  res.setHeader('Content-Type','application/json');res.end(JSON.stringify(result));return;
 }
 if(/^\/(movie|series|live)\//.test(url.pathname)){res.setHeader('Content-Type','video/mp4');res.end(media);return;}
 if(url.pathname.includes('webapis.js')){res.setHeader('Content-Type','text/javascript');res.end('');return;}
 try{
  const file=resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
  if(!file.startsWith(root))throw Error();
  res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.png':'image/png'})[extname(file)]||'application/octet-stream');
  res.end(await readFile(file));
 }catch{res.statusCode=404;res.end();}
});

await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({channel:'msedge',headless:true});

async function capture(page,prefix,isTv){
 await page.goto(base);
 await page.getByRole('button',{name:'Ajouter ma source',exact:true}).click();
 await page.getByRole('button',{name:'Compte Xtream',exact:true}).click();
 await page.locator('[name=name]').fill('Collection Démo');
 await page.locator('[name=server]').fill(base);
 await page.locator('[name=username]').fill('demo');
 await page.locator('[name=password]').fill('demo');
 await page.getByRole('button',{name:'Vérifier et ajouter',exact:true}).click();
 await page.locator('.imported-channel').first().waitFor();
 await page.locator('.brand').click();
 await page.locator('.feature-hero').waitFor();
 await page.screenshot({path:join(outDir,`${prefix}-01-accueil.png`)});
 await page.locator('.nav-button[data-id=films]').click();
 await page.locator('.library-card').first().waitFor();
 await page.screenshot({path:join(outDir,`${prefix}-02-films.png`)});
 if(isTv){
  await page.locator('.nav-button[data-id=direct]').click();
  await page.waitForTimeout(300);
  await page.screenshot({path:join(outDir,`${prefix}-03-direct.png`)});
 }
}

try{
 const pIcon=await browser.newPage({viewport:{width:512,height:512},deviceScaleFactor:1});
 await pIcon.setContent('<style>html,body{margin:0;width:512px;height:512px;background:#081423;display:grid;place-items:center}svg{width:340px;height:340px}</style>'+svg);
 await pIcon.screenshot({path:join(outDir,'play-icon-512x512.png')});
 await pIcon.close();

 const pFeat=await browser.newPage({viewport:{width:1024,height:500},deviceScaleFactor:1});
 await pFeat.setContent('<style>html,body{margin:0;width:1024px;height:500px;background:radial-gradient(circle at 28% 50%,#153454 0%,#081423 65%,#040a14 100%);display:flex;align-items:center;justify-content:center;font-family:system-ui,-apple-system,sans-serif;color:#eef6ff}svg{width:170px;height:170px;margin-right:34px}h1{margin:0;font-size:66px;font-weight:700;letter-spacing:-1px}h1 span{font-weight:300;color:#7ec8ff}p{margin:10px 0 0;font-size:22px;color:#9cc0e4}</style>'+svg+'<div><h1>apaz<span>player</span></h1><p>Votre cinéma, votre télévision — Mobile &amp; Android TV</p></div>');
 await pFeat.screenshot({path:join(outDir,'feature-graphic-1024x500.png')});
 await pFeat.close();

 const pTvBanner=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
 await pTvBanner.setContent('<style>html,body{margin:0;width:1280px;height:720px;background:radial-gradient(circle at 32% 50%,#16385c 0%,#081423 68%,#040a14 100%);display:flex;align-items:center;justify-content:center;font-family:system-ui,-apple-system,sans-serif;color:#eef6ff}svg{width:220px;height:220px;margin-right:42px}h1{margin:0;font-size:84px;font-weight:700;letter-spacing:-1.5px}h1 span{font-weight:300;color:#7ec8ff}p{margin:14px 0 0;font-size:26px;color:#9cc0e4;letter-spacing:1px}</style>'+svg+'<div><h1>apaz<span>player</span></h1><p>Donnez des ailes à vos envies</p></div>');
 await pTvBanner.screenshot({path:join(outDir,'tv-banner-1280x720.png')});
 await pTvBanner.close();

 const ctxTv=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1});
 await ctxTv.addInitScript(()=>{try{localStorage.setItem('apaz-ui-language','fr');}catch{}});
 await capture(await ctxTv.newPage(),'tv',true);
 await ctxTv.close();

 const ctxPhone=await browser.newContext({viewport:{width:412,height:915},deviceScaleFactor:2});
 await ctxPhone.addInitScript(()=>{try{localStorage.setItem('apaz-ui-language','fr');}catch{}});
 await capture(await ctxPhone.newPage(),'phone',false);
 await ctxPhone.close();

 const files=['play-icon-512x512.png','feature-graphic-1024x500.png','tv-banner-1280x720.png','tv-01-accueil.png','tv-02-films.png','tv-03-direct.png','phone-01-accueil.png','phone-02-films.png'];
 for(const f of files){const s=await stat(join(outDir,f));console.log(f,s.size,'octets');}
}finally{
 await browser.close();
 server.closeAllConnections();
 await new Promise(r=>server.close(r));
}

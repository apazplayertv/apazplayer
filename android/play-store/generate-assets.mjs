import {createServer} from 'node:http';
import {readFile,mkdir,stat} from 'node:fs/promises';
import {resolve,join,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from '@playwright/test';

const project=resolve(fileURLToPath(new URL('../..',import.meta.url)));
const root=join(project,'android/app/src/main/assets/web');
const outDir=join(project,'android/play-store/assets');
await mkdir(outDir,{recursive:true});

const svg=await readFile(join(project,'design/assets/apaz-bird.svg'),'utf8');

function posterSvg(title,subtitle,c1,c2,accent){
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 900">
  <defs>
   <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="${c1}"/>
    <stop offset="100%" stop-color="${c2}"/>
   </linearGradient>
   <radialGradient id="glow" cx="72%" cy="28%" r="60%">
    <stop offset="0%" stop-color="${accent}" stop-opacity="0.48"/>
    <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
   </radialGradient>
   <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
    <stop offset="45%" stop-color="#02060e" stop-opacity="0"/>
    <stop offset="100%" stop-color="#02060e" stop-opacity="0.92"/>
   </linearGradient>
  </defs>
  <rect width="600" height="900" fill="url(#bg)"/>
  <rect width="600" height="900" fill="url(#glow)"/>
  <circle cx="420" cy="260" r="170" fill="none" stroke="${accent}" stroke-opacity="0.18" stroke-width="2"/>
  <circle cx="420" cy="260" r="110" fill="none" stroke="#ffffff" stroke-opacity="0.12" stroke-width="1.5"/>
  <path d="M-40 620 Q160 470 360 560 T660 460 L660 900 L-40 900 Z" fill="${c2}" opacity="0.55"/>
  <path d="M-40 700 Q200 580 420 650 T660 590 L660 900 L-40 900 Z" fill="${c1}" opacity="0.45"/>
  <rect width="600" height="900" fill="url(#fade)"/>
  <text x="44" y="772" fill="#eef6ff" font-family="system-ui,-apple-system,sans-serif" font-size="46" font-weight="800" letter-spacing="-1">${title}</text>
  <text x="44" y="818" fill="${accent}" font-family="system-ui,-apple-system,sans-serif" font-size="22" font-weight="600" letter-spacing="2.5">${subtitle}</text>
 </svg>`;
}

function logoSvg(label,c1,c2,accent){
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200">
  <defs>
   <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="${c1}"/>
    <stop offset="100%" stop-color="${c2}"/>
   </linearGradient>
  </defs>
  <rect width="320" height="200" rx="22" fill="url(#g)"/>
  <rect x="2" y="2" width="316" height="196" rx="20" fill="none" stroke="${accent}" stroke-opacity="0.35" stroke-width="2"/>
  <text x="160" y="114" text-anchor="middle" fill="#eef6ff" font-family="system-ui,-apple-system,sans-serif" font-size="40" font-weight="800" letter-spacing="1">${label}</text>
  <text x="160" y="148" text-anchor="middle" fill="${accent}" font-family="system-ui,-apple-system,sans-serif" font-size="16" font-weight="700" letter-spacing="4">LIVE HD</text>
 </svg>`;
}

const posters={
 '10':posterSvg('Boreal Drift','CINEMA · 4K','#0b2239','#040a14','#52c7ff'),
 '11':posterSvg('Emerald Trail','NATURE · HD','#092b28','#040d10','#3de0b2'),
 '12':posterSvg('Archipelago','DRAMA · 2025','#1f1840','#060712','#8f9dff'),
 '13':posterSvg('Aurora','DOCUMENTARY','#112d4e','#050b16','#64d2ff'),
 '20':posterSvg('North Shore','SERIES · S01','#2b1d3d','#070914','#ff8f70'),
};
const logos={
 '1':logoSvg('HORIZON','#0b2540','#06101f','#52c7ff'),
 '2':logoSvg('CINEMA','#24173c','#080917','#9d8cff'),
 '3':logoSvg('WORLD','#0a2b29','#051013','#3de0b2'),
};

const demoSource={
 id:'00000000000000000000000000000001',
 name:'Demo Library',
 type:'xtream',
 host:'https://demo.local',
 addedAt:'2026-12-01T12:00:00Z',
 refreshedAt:'2026-12-20T12:00:00Z',
 counts:{channels:3,movies:4,series:1},
 active:true
};
const demoChannels=[
 {id:'000000000000000000000001',name:'Horizon Nature 4K',category:'Discovery',logo:'/demo-logo/1',kind:'channels',streamId:'1'},
 {id:'000000000000000000000002',name:'Cinema Classics HD',category:'Cinema',logo:'/demo-logo/2',kind:'channels',streamId:'2'},
 {id:'000000000000000000000003',name:'World Documentaries',category:'Discovery',logo:'/demo-logo/3',kind:'channels',streamId:'3'},
];
const demoMovies=[
 {id:'000000000000000000000010',name:'Boreal Drift',category:'Cinema',year:'2025',rating:'8.4',poster:'/demo-poster/10',kind:'movies',duration:'01:48:00',plot:'A sweeping visual journey through northern landscapes in ultra high definition.'},
 {id:'000000000000000000000011',name:'Emerald Trail',category:'Discovery',year:'2024',rating:'7.9',poster:'/demo-poster/11',kind:'movies',duration:'01:36:00',plot:'Following wild rivers and mountain paths across untouched valleys.'},
 {id:'000000000000000000000012',name:'Archipelago',category:'Cinema',year:'2025',rating:'8.1',poster:'/demo-poster/12',kind:'movies',duration:'01:54:00',plot:'A quiet mystery unfolding across remote islands at dusk.'},
 {id:'000000000000000000000013',name:'Aurora',category:'Discovery',year:'2025',rating:'8.7',poster:'/demo-poster/13',kind:'movies',duration:'01:28:00',plot:'An atmospheric portrait of polar nights and shimmering skies.'},
];
const demoSeries=[
 {id:'000000000000000000000020',name:'North Shore Chronicles',category:'Series',year:'2025',rating:'8.6',poster:'/demo-poster/20',kind:'series',plot:'Episodes exploring coastal communities and seasonal journeys.'},
];

const server=createServer(async(req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1');
 const posterMatch=url.pathname.match(/\/api\/sources\/[^/]+\/(movies|series)\/([a-f0-9]+)\/poster/i);
 if(posterMatch){
  const suffix=posterMatch[2].slice(-2);
  res.setHeader('Content-Type','image/svg+xml');
  res.end(posters[suffix]||posters['10']);return;
 }
 const logoMatch=url.pathname.match(/\/api\/sources\/[^/]+\/channels\/([a-f0-9]+)\/logo/i);
 if(logoMatch){
  const suffix=logoMatch[1].slice(-1);
  res.setHeader('Content-Type','image/svg+xml');
  res.end(logos[suffix]||logos['1']);return;
 }
 if(url.pathname.startsWith('/demo-poster/')){
  const id=url.pathname.split('/').pop();
  res.setHeader('Content-Type','image/svg+xml');
  res.end(posters[id]||posters['10']);return;
 }
 if(url.pathname.startsWith('/demo-logo/')){
  const id=url.pathname.split('/').pop();
  res.setHeader('Content-Type','image/svg+xml');
  res.end(logos[id]||logos['1']);return;
 }
 try{
  const file=resolve(root,'.'+(url.pathname==='/'?'/index.html':url.pathname));
  if(!file.startsWith(root))throw Error();
  const mime=({'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.png':'image/png'})[extname(file)]||'application/octet-stream';
  res.setHeader('Content-Type',mime);
  res.end(await readFile(file));
 }catch{res.statusCode=404;res.end();}
});

await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({channel:'msedge',headless:true});

function installMock(isTv){
 return (tv)=>{
  window.ApazAndroid={
   info:()=>JSON.stringify({platform:'android',television:tv,version:'1.0.30',canSelfUpdate:false,playStore:true}),
   call:(id,path,method,body)=>{
    let resp={};
    if(path==='/api/license'||path==='/api/license/refresh'){
     resp={configured:false,usable:true,status:'active_lifetime'};
    }else if(path==='/api/sources'){
     resp={sources:[{id:'00000000000000000000000000000001',name:'Demo Library',type:'xtream',counts:{channels:3,movies:4,series:1},active:true}],active:'00000000000000000000000000000001'};
    }else if(path.includes('/channels')){
     resp={items:[
      {id:'000000000000000000000001',name:'Horizon Nature 4K',category:'Discovery',hasLogo:true,logo:true,kind:'channels'},
      {id:'000000000000000000000002',name:'Cinema Classics HD',category:'Cinema',hasLogo:true,logo:true,kind:'channels'},
      {id:'000000000000000000000003',name:'World Documentaries',category:'Discovery',hasLogo:true,logo:true,kind:'channels'},
     ],total:3,page:1,pages:1,totalPages:1,pageSize:24,categories:[{name:'Discovery',count:2},{name:'Cinema',count:1}]};
    }else if(path.includes('/movies')){
     resp={items:[
      {id:'000000000000000000000010',name:'Boreal Drift',category:'Cinema',year:'2025',rating:'8.4',hasPoster:true,poster:true,kind:'movies',duration:'01:48:00',plot:'A sweeping visual journey through northern landscapes in ultra high definition.'},
      {id:'000000000000000000000011',name:'Emerald Trail',category:'Discovery',year:'2024',rating:'7.9',hasPoster:true,poster:true,kind:'movies',duration:'01:36:00',plot:'Following wild rivers and mountain paths across untouched valleys.'},
      {id:'000000000000000000000012',name:'Archipelago',category:'Cinema',year:'2025',rating:'8.1',hasPoster:true,poster:true,kind:'movies',duration:'01:54:00',plot:'A quiet mystery unfolding across remote islands at dusk.'},
      {id:'000000000000000000000013',name:'Aurora',category:'Discovery',year:'2025',rating:'8.7',hasPoster:true,poster:true,kind:'movies',duration:'01:28:00',plot:'An atmospheric portrait of polar nights and shimmering skies.'},
     ],total:4,page:1,pages:1,totalPages:1,pageSize:24,categories:[{name:'Cinema',count:2},{name:'Discovery',count:2}]};
    }else if(path.includes('/series')){
     resp={items:[
      {id:'000000000000000000000020',name:'North Shore Chronicles',category:'Series',year:'2025',rating:'8.6',hasPoster:true,poster:true,kind:'series',plot:'Episodes exploring coastal communities and seasonal journeys.'},
     ],total:1,page:1,pages:1,totalPages:1,pageSize:24,categories:[{name:'Series',count:1}]};
    }else{
     resp={items:[],total:0,page:1,pages:1,categories:[]};
    }
    setTimeout(()=>window.__apazReply?.(id,200,resp),10);
   },
   play:()=>{},
   closePlayer:()=>{},
   setTextEditing:()=>{},
   openExternal:()=>{},
   checkUpdate:()=>{},
   installUpdate:()=>{},
  };
  try{
   localStorage.setItem('apaz-ui-language','en');
   localStorage.setItem('apaz-i18n-chosen','1');
  }catch{}
  document.addEventListener('DOMContentLoaded',()=>{
   const s=document.createElement('style');
   s.textContent='.toast,.apaz-toast,[role=status].toast,#toast,.status-toast,#apaz-license-banner,#apaz-web-update-banner{display:none!important}';
   document.head.appendChild(s);
  });
 };
}

async function capture(page,prefix,isTv){
 await page.goto(base,{waitUntil:'networkidle'});
 await page.waitForTimeout(800);
 await page.evaluate(()=>{
  document.querySelectorAll('#apaz-lang-picker,.apaz-lic-overlay,.toast,#toast,[role=status]').forEach(el=>el.remove());
 });
 const langBtn=page.locator('#apaz-lang-picker [data-lang=en]');
 if(await langBtn.count()>0)await langBtn.click();
 await page.waitForTimeout(300);
 await page.evaluate(()=>{document.querySelectorAll('#apaz-lang-picker,.apaz-lic-overlay,.apaz-lic-banner,.toast,#toast').forEach(el=>el.remove());});
 await page.locator('.nav-button[data-id=accueil]').click();
 await page.waitForTimeout(600);
 await page.evaluate(()=>{document.querySelectorAll('.toast,#toast,.apaz-lic-banner,.apaz-lic-overlay').forEach(el=>el.remove());});
 await page.screenshot({path:join(outDir,`${prefix}-01-accueil.png`)});
 await page.locator('.nav-button[data-id=films]').click();
 await page.waitForTimeout(600);
 await page.evaluate(()=>{document.querySelectorAll('.toast,#toast,.apaz-lic-banner,.apaz-lic-overlay').forEach(el=>el.remove());});
 await page.screenshot({path:join(outDir,`${prefix}-02-films.png`)});
 if(isTv){
  await page.locator('.nav-button[data-id=direct]').click();
  await page.waitForTimeout(600);
  await page.evaluate(()=>{document.querySelectorAll('.toast,#toast,.apaz-lic-banner,.apaz-lic-overlay').forEach(el=>el.remove());});
  await page.screenshot({path:join(outDir,`${prefix}-03-direct.png`)});
 }
}

try{
 // Clean icon (512x512)
 const pIcon=await browser.newPage({viewport:{width:512,height:512},deviceScaleFactor:1});
 await pIcon.setContent('<style>html,body{margin:0;width:512px;height:512px;background:radial-gradient(circle at 50% 42%,#102a49 0%,#081423 68%,#040a14 100%);display:grid;place-items:center}svg{width:320px;height:320px;filter:drop-shadow(0 18px 36px rgba(32,164,255,.28))}</style>'+svg);
 await pIcon.screenshot({path:join(outDir,'play-icon-512x512.png')});
 await pIcon.close();

 // Sober, international Play Store feature graphic (1024x500) — logo + wordmark ONLY, no tagline
 const pFeat=await browser.newPage({viewport:{width:1024,height:500},deviceScaleFactor:1});
 await pFeat.setContent('<style>html,body{margin:0;width:1024px;height:500px;background:radial-gradient(ellipse 75% 85% at 50% 50%,#122c4a 0%,#081423 58%,#030711 100%);display:flex;align-items:center;justify-content:center;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:#eef6ff;overflow:hidden}.lockup{display:flex;align-items:center;gap:34px;transform:translateY(-2px)}svg{width:148px;height:148px;display:block;flex:0 0 auto;filter:drop-shadow(0 14px 32px rgba(56,189,248,.22))}h1{margin:0;font-size:74px;line-height:1;font-weight:700;letter-spacing:-2px}h1 span{font-weight:300;color:#7ec8ff}</style><div class="lockup">'+svg+'<h1>apaz<span>player</span></h1></div>');
 await pFeat.screenshot({path:join(outDir,'feature-graphic-1024x500.png')});
 await pFeat.close();

 // Sober, international Android TV banner (1280x720) — logo + wordmark ONLY, no tagline
 const pTvBanner=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
 await pTvBanner.setContent('<style>html,body{margin:0;width:1280px;height:720px;background:radial-gradient(ellipse 75% 85% at 50% 50%,#122c4a 0%,#081423 58%,#030711 100%);display:flex;align-items:center;justify-content:center;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:#eef6ff;overflow:hidden}.lockup{display:flex;align-items:center;gap:42px;transform:translateY(-2px)}svg{width:186px;height:186px;display:block;flex:0 0 auto;filter:drop-shadow(0 18px 40px rgba(56,189,248,.24))}h1{margin:0;font-size:94px;line-height:1;font-weight:700;letter-spacing:-2.4px}h1 span{font-weight:300;color:#7ec8ff}</style><div class="lockup">'+svg+'<h1>apaz<span>player</span></h1></div>');
 await pTvBanner.screenshot({path:join(outDir,'tv-banner-1280x720.png')});
 await pTvBanner.close();

 // Android TV screenshots (1280x720)
 const ctxTv=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1});
 await ctxTv.addInitScript(installMock(true),true);
 await capture(await ctxTv.newPage(),'tv',true);
 await ctxTv.close();

 // Android Phone screenshots (412x915 @ 2x = 824x1830) — real mobile layout!
 const ctxPhone=await browser.newContext({viewport:{width:412,height:915},deviceScaleFactor:2,hasTouch:true,isMobile:true});
 await ctxPhone.addInitScript(installMock(false),false);
 await capture(await ctxPhone.newPage(),'phone',false);
 await ctxPhone.close();

 const files=['play-icon-512x512.png','feature-graphic-1024x500.png','tv-banner-1280x720.png','tv-01-accueil.png','tv-02-films.png','tv-03-direct.png','phone-01-accueil.png','phone-02-films.png'];
 for(const f of files){const s=await stat(join(outDir,f));console.log(f,s.size,'bytes');}
}finally{
 await browser.close();
 server.closeAllConnections();
 await new Promise(r=>server.close(r));
}

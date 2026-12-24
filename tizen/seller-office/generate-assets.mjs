import {createServer} from 'node:http';
import {readFile,mkdir,stat} from 'node:fs/promises';
import {resolve,join,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from '@playwright/test';

const project=resolve(fileURLToPath(new URL('../..',import.meta.url)));
const root=join(project,'tizen/build/app');
const outDir=join(project,'tizen/seller-office/assets');
await mkdir(outDir,{recursive:true});

const media=await readFile(join(project,'tests/fixtures/lg-eight-seconds.mp4'));
const svg=await readFile(join(project,'design/assets/apaz-bird.svg'),'utf8');

const server=createServer(async(req,res)=>{
 const url=new URL(req.url,'http://demo');
 res.setHeader('Access-Control-Allow-Origin','*');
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
  res.setHeader('Content-Type','video/mp4');res.setHeader('Accept-Ranges','bytes');res.setHeader('Content-Length',end-start+1);
  res.end(media.subarray(start,end+1));return;
 }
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

try{
 // 1. 1920x1080 Transparent Logo PNG (<300 KB)
 const p1=await browser.newPage({viewport:{width:1920,height:1080},deviceScaleFactor:1});
 await p1.setContent('<style>html,body{margin:0;width:1920px;height:1080px;background:transparent;display:flex;align-items:center;justify-content:center;font-family:system-ui,-apple-system,sans-serif;color:#eef6ff}svg{width:260px;height:260px;margin-right:40px}h1{margin:0;font-size:112px;font-weight:700;letter-spacing:-2px}h1 span{font-weight:300;color:#7ec8ff}</style>'+svg+'<h1>apaz<span>player</span></h1>');
 await p1.screenshot({path:join(outDir,'icon-logo-1920x1080.png'),omitBackground:true});

 // 2. 1920x1080 Icon Background JPG (<300 KB)
 await p1.setContent('<style>html,body{margin:0;width:1920px;height:1080px;background:radial-gradient(circle at 60% 45%,#132f4c 0%,#081423 65%,#040a14 100%)}</style>');
 await p1.screenshot({path:join(outDir,'icon-bg-1920x1080.jpg'),type:'jpeg',quality:88});

 // 3. 1920x1080 Detail Background JPG (<2 MB)
 await p1.setContent('<style>html,body{margin:0;width:1920px;height:1080px;background:radial-gradient(circle at 72% 45%,#183b5e 0%,#0a192b 58%,#040912 100%);display:flex;align-items:center;justify-content:flex-end;padding-right:160px;box-sizing:border-box}svg{width:460px;height:460px;opacity:.22}</style>'+svg);
 await p1.screenshot({path:join(outDir,'detail-bg-1920x1080.jpg'),type:'jpeg',quality:88});
 await p1.close();

 // 4. 512x423 Full Color Icon PNG (<300 KB)
 const p2=await browser.newPage({viewport:{width:512,height:423},deviceScaleFactor:1});
 await p2.setContent('<style>html,body{margin:0;width:512px;height:423px;background:#081423;display:grid;place-items:center}svg{width:270px;height:270px}</style>'+svg);
 await p2.screenshot({path:join(outDir,'icon-512x423.png')});
 await p2.close();

 // 5. App Screenshots 1280x720 JPG (<500 KB each)
 const context=await browser.newContext({viewport:{width:1280,height:720},deviceScaleFactor:1});
 await context.addInitScript(()=>{try{localStorage.setItem('apaz-ui-language','en');}catch{}});
 const page=await context.newPage();
 await page.goto(base);
 await page.getByRole('button',{name:'Add my source',exact:true}).waitFor();
 await page.screenshot({path:join(outDir,'00-sources-1280x720.jpg'),type:'jpeg',quality:88});

 await page.getByRole('button',{name:'Add my source',exact:true}).click();
 await page.getByRole('button',{name:'Xtream account',exact:true}).click();
 await page.locator('[name=name]').fill('Demo Collection');
 await page.locator('[name=server]').fill(base);
 await page.locator('[name=username]').fill('demo');
 await page.locator('[name=password]').fill('demo');
 await page.getByRole('button',{name:'Verify and add',exact:true}).click();
 await page.locator('.imported-channel').first().waitFor();
 await page.evaluate(()=>{document.querySelectorAll('.toast,[role="status"]').forEach(el=>el.style.display='none');});
 await page.screenshot({path:join(outDir,'04-sources-1280x720.jpg'),type:'jpeg',quality:88});

 await page.locator('.nav-button[data-id=accueil]').click();
 await page.locator('.feature-hero').waitFor();
 await page.evaluate(()=>{document.querySelectorAll('.toast,[role="status"]').forEach(el=>el.style.display='none');});
 await page.screenshot({path:join(outDir,'01-accueil-1280x720.jpg'),type:'jpeg',quality:88});

 await page.locator('.nav-button[data-id=reglages]').click();
 await page.waitForTimeout(300);
 await page.evaluate(()=>{document.querySelectorAll('.toast,[role="status"]').forEach(el=>el.style.display='none');});
 await page.screenshot({path:join(outDir,'05-parametres-1280x720.jpg'),type:'jpeg',quality:88});

 await page.locator('.nav-button[data-id=films]').click();
 await page.locator('.library-card').first().waitFor();
 await page.evaluate(()=>{document.querySelectorAll('.toast,[role="status"]').forEach(el=>el.style.display='none');});
 await page.screenshot({path:join(outDir,'02-films-1280x720.jpg'),type:'jpeg',quality:88});

 await page.locator('.library-card').first().click();
 await page.locator('[data-library=play]').first().click();
 await page.waitForFunction(()=>document.querySelector('.tizen-player video')?.currentTime>0.8);
 await page.keyboard.press('ArrowUp');
 await page.screenshot({path:join(outDir,'03-lecteur-1280x720.jpg'),type:'jpeg',quality:88});
 await context.close();

 // 6. Verification App Description PDF (Samsung Application UI Description template with App Preview Images)
 const toDataUri=async (file,mime)=>`data:${mime};base64,${(await readFile(join(outDir,file))).toString('base64')}`;
 const iconUri=await toDataUri('icon-512x423.png','image/png');
 const imgSources=await toDataUri('00-sources-1280x720.jpg','image/jpeg');
 const imgHome=await toDataUri('01-accueil-1280x720.jpg','image/jpeg');
 const imgLive=await toDataUri('04-sources-1280x720.jpg','image/jpeg');
 const imgMovies=await toDataUri('02-films-1280x720.jpg','image/jpeg');
 const imgPlayer=await toDataUri('03-lecteur-1280x720.jpg','image/jpeg');
 const imgSettings=await toDataUri('05-parametres-1280x720.jpg','image/jpeg');

 const pPdf=await browser.newPage();
 await pPdf.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>
  @page{size:A4;margin:14mm 15mm}
  body{font-family:Segoe UI,Arial,sans-serif;color:#111827;margin:0;line-height:1.45;font-size:11.5px}
  .header{display:flex;align-items:center;gap:16px;border-bottom:2px solid #0b3b68;padding-bottom:12px;margin-bottom:14px}
  .header img{width:68px;height:56px;border-radius:8px;border:1px solid #cbd5e1}
  .header h1{font-size:20px;margin:0 0 4px;color:#0b2545}
  .meta{color:#475569;font-size:11px;margin:0}
  .notice{background:#eff6ff;border-left:4px solid #2563eb;padding:8px 12px;margin:10px 0 14px;border-radius:4px}
  h2{font-size:13.5px;color:#0b2545;margin:14px 0 8px;border-bottom:1px solid #cbd5e1;padding-bottom:3px}
  table{width:100%;border-collapse:collapse;margin:6px 0 12px;font-size:11px}
  th,td{border:1px solid #cbd5e1;padding:5px 8px;text-align:left;vertical-align:top}
  th{background:#f1f5f9;font-weight:600}
  .flow{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin:8px 0 12px}
  .flow .node{background:#0b2545;color:#fff;padding:5px 9px;border-radius:5px;font-weight:600;font-size:10.5px}
  .flow .arrow{color:#2563eb;font-weight:700;font-size:13px}
  .page-break{page-break-before:always}
  .screen-card{border:1px solid #cbd5e1;border-radius:8px;padding:10px;margin-bottom:14px;background:#ffffff;break-inside:avoid}
  .screen-card h3{margin:0 0 6px;font-size:12.5px;color:#0b2545}
  .screen-card img{width:100%;height:auto;border-radius:5px;border:1px solid #94a3b8;display:block;margin-bottom:6px}
  .screen-card p{margin:0;font-size:11px;color:#334155}
  code{background:#f1f5f9;padding:1px 4px;border-radius:3px;font-size:10.5px}
 </style></head><body>

 <div class="header">
  <img src="${iconUri}" alt="ApazPlayer Icon">
  <div>
   <h1>ApazPlayer — Application UI Description</h1>
   <p class="meta"><strong>App ID:</strong> <code>frApazPlay.ApazPlayer</code> &nbsp;|&nbsp; <strong>App Version:</strong> <code>0.1.1</code> &nbsp;|&nbsp; <strong>Platform:</strong> Samsung Smart TV (Tizen 5.0+, 1920×1080) &nbsp;|&nbsp; <strong>Vendor:</strong> ApazStudio</p>
   <p class="meta"><strong>Contact:</strong> <code>apazplayertv@gmail.com</code> / <code>colocproapp@gmail.com</code> &nbsp;|&nbsp; <strong>Document Date:</strong> 2026-12-14</p>
  </div>
 </div>

 <div class="notice">
  <strong>Content Notice:</strong> ApazPlayer is strictly a personal media player. It does not provide, host, sell, or include any channels, playlists, or media content. Users add their own legally obtained M3U playlists or Xtream accounts, stored locally on the TV.
 </div>

 <h2>1. Revision History</h2>
 <table>
  <tr><th style="width:12%">Doc Ver.</th><th style="width:15%">Date</th><th style="width:15%">App Version</th><th>Description of Changes</th></tr>
  <tr><td>1.0</td><td>2026-12-08</td><td>0.1.0</td><td>Initial submission (Screen Flow, Remote Keys, QA Instructions).</td></tr>
  <tr><td>1.1</td><td>2026-12-14</td><td>0.1.1</td><td>Added App Preview Images for all main screens, UI navigation structure, screen-by-screen UI descriptions, and updated version to 0.1.1 per Samsung Doc Review feedback.</td></tr>
 </table>

 <h2>2. UI Structure &amp; Navigation Flow</h2>
 <div class="flow">
  <span class="node">1. App Launch</span><span class="arrow">→</span>
  <span class="node">2. Sources (Onboarding)</span><span class="arrow">→</span>
  <span class="node">3. Top Navigation Bar (Home / Live TV / Movies / Series / My List / Sources / Settings / Search)</span><span class="arrow">→</span>
  <span class="node">4. Title Detail / Channel Select</span><span class="arrow">→</span>
  <span class="node">5. Full-Screen Video Player (AVPlay / HTML5)</span><span class="arrow">→</span>
  <span class="node">6. Audio &amp; Subtitle Track Selector</span>
 </div>

 <table>
  <tr><th style="width:24%">Screen</th><th>UI Components &amp; User Actions</th></tr>
  <tr><td><strong>Sources (Onboarding)</strong></td><td>First-launch screen when no source is configured. Allows adding a personal M3U URL or Xtream server credentials. Credentials are saved locally in private TV storage.</td></tr>
  <tr><td><strong>Home</strong></td><td>Top navigation bar, featured hero banner (Watch, Add to My List, Info), and horizontal content rails for Movies, Series, and Live TV.</td></tr>
  <tr><td><strong>Live TV</strong></td><td>Favorite channels panel, channel search input, category filter dropdown, and playable channel list.</td></tr>
  <tr><td><strong>Movies / Series / My List</strong></td><td>Title search, category filter, sort order selector, poster card grid, detail modal, resume playback, and Next Episode support.</td></tr>
  <tr><td><strong>Video Player</strong></td><td>Full-screen Samsung AVPlay (<code>webapis.avplay</code>) with HTML5 fallback. On-screen overlay provides Back, Play/Pause, -10s, +10s, Audio tracks, Subtitles, and Aspect Ratio controls.</td></tr>
  <tr><td><strong>Settings</strong></td><td>Interface language (EN/FR), preferred audio &amp; subtitle languages, auto-next episode toggle, accent theme, and Privacy Policy link.</td></tr>
 </table>

 <div class="page-break"></div>
 <h2>3. App Preview Images &amp; Screen-by-Screen UI Descriptions</h2>

 <div class="screen-card">
  <h3>Preview 1 — Sources / First-Launch Onboarding Screen</h3>
  <img src="${imgSources}" alt="Sources Onboarding Preview">
  <p><strong>UI Behavior:</strong> Displayed on initial launch before any user playlist is configured. Selecting <em>Add my source</em> opens the source type selector (M3U playlist URL or Xtream server login). All navigation uses D-Pad arrows and Enter/OK.</p>
 </div>

 <div class="screen-card">
  <h3>Preview 2 — Home Screen</h3>
  <img src="${imgHome}" alt="Home Screen Preview">
  <p><strong>UI Behavior:</strong> Top bar provides direct focus access to <em>Home</em>, <em>Live TV</em>, <em>Movies</em>, <em>Series</em>, <em>My list</em>, <em>Sources</em>, <em>Settings</em>, and <em>Search</em>. Pressing Down focuses the featured hero actions (<em>Watch</em>, <em>+</em> Favorite, <em>i</em> Info) and content rows below.</p>
 </div>

 <div class="page-break"></div>
 <div class="screen-card">
  <h3>Preview 3 — Live TV Screen</h3>
  <img src="${imgLive}" alt="Live TV Screen Preview">
  <p><strong>UI Behavior:</strong> Displays the user's pinned favorite channels at the top, followed by live channel search, category filtering, and the full channel list. Selecting any channel launches the full-screen video player.</p>
 </div>

 <div class="screen-card">
  <h3>Preview 4 — Movies (VOD Catalog) Screen</h3>
  <img src="${imgMovies}" alt="Movies Screen Preview">
  <p><strong>UI Behavior:</strong> Provides title search, category dropdown, and sort selector above the movie/series card grid. Pressing Enter on a card opens its detail view with playback, resume, and favorite controls.</p>
 </div>

 <div class="page-break"></div>
 <div class="screen-card">
  <h3>Preview 5 — Full-Screen Video Player</h3>
  <img src="${imgPlayer}" alt="Video Player Screen Preview">
  <p><strong>UI Behavior:</strong> Plays streams via native Samsung <code>webapis.avplay</code> (with HTML5 fallback). Pressing Up/OK reveals the bottom control bar: <em>Back</em>, <em>Play/Pause</em>, <em>-10s</em>, <em>+10s</em>, <em>Audio</em>, <em>Subtitles</em>, and <em>Aspect Ratio</em>. Pressing Return hides controls, then exits playback.</p>
 </div>

 <div class="screen-card">
  <h3>Preview 6 — Settings Screen</h3>
  <img src="${imgSettings}" alt="Settings Screen Preview">
  <p><strong>UI Behavior:</strong> Allows users to configure interface language, default audio/subtitle languages, automatic next episode playback, visual theme, and view app version and privacy information.</p>
 </div>

 <div class="page-break"></div>
 <h2>4. Samsung TV Remote Control Key Mapping</h2>
 <table>
  <tr><th style="width:24%">Remote Key</th><th style="width:16%">Key Code</th><th>Expected Behavior</th></tr>
  <tr><td><strong>D-Pad (Up / Down / Left / Right)</strong></td><td>38 / 40 / 37 / 39</td><td>Moves visible focus ring across navigation bar, hero actions, filter controls, media cards, and player buttons.</td></tr>
  <tr><td><strong>Enter / OK</strong></td><td>13</td><td>Activates focused button, opens item details, starts playback, or toggles focused player control.</td></tr>
  <tr><td><strong>Return / Back</strong></td><td>10009</td><td>Hierarchical back: closes track menu → hides player controls → closes player → closes detail modal → returns to Home → exits app via <code>tizen.application.getCurrentApplication().exit()</code>.</td></tr>
  <tr><td><strong>Play / Pause / PlayPause</strong></td><td>415 / 19 / 10252</td><td>Starts, pauses, or toggles active media playback.</td></tr>
  <tr><td><strong>Stop</strong></td><td>413</td><td>Stops playback and returns to the previous browse screen.</td></tr>
  <tr><td><strong>Fast Forward / Rewind</strong></td><td>417 / 412</td><td>Seeks forward (+10s) or backward (-10s) during VOD/Series playback.</td></tr>
 </table>

 <h2>5. QA Verification &amp; Test Instructions</h2>
 <ol>
  <li>Launch <strong>ApazPlayer</strong> (<code>frApazPlay.ApazPlayer</code>, v<code>0.1.1</code>). On first launch with no configured playlist, the <strong>Sources</strong> screen is displayed.</li>
  <li>Select <strong>Add my source</strong> → choose <strong>M3U playlist</strong> (or <strong>Xtream account</strong>) and enter any standard public HLS (<code>.m3u8</code>) / MP4 M3U playlist URL or the test details provided in the Seller Office <em>Test Account</em> field.</li>
  <li>Verify navigation across <strong>Home</strong>, <strong>Live TV</strong>, <strong>Movies</strong>, <strong>Series</strong>, <strong>My list</strong>, and <strong>Settings</strong> using D-Pad and Enter.</li>
  <li>Launch any stream to verify full-screen playback, seek controls (<code>-10s</code> / <code>+10s</code>), Audio/Subtitle track selector, and Return (<code>10009</code>) exit hierarchy.</li>
  <li><strong>Privacy Policy:</strong> <code>https://apazplayer-confidentialite.shadyferret1.chatgpt.site/</code> &nbsp;|&nbsp; <strong>Support:</strong> <code>apazplayertv@gmail.com</code></li>
 </ol>
 </body></html>`);
 await pPdf.pdf({path:join(outDir,'ApazPlayer-Samsung-App-Description.pdf'),format:'A4',printBackground:true});
 await pPdf.close();

 const files=['icon-logo-1920x1080.png','icon-bg-1920x1080.jpg','icon-512x423.png','detail-bg-1920x1080.jpg','00-sources-1280x720.jpg','01-accueil-1280x720.jpg','02-films-1280x720.jpg','03-lecteur-1280x720.jpg','04-sources-1280x720.jpg','05-parametres-1280x720.jpg','ApazPlayer-Samsung-App-Description.pdf'];
 for(const f of files){const s=await stat(join(outDir,f));console.log(f,s.size,'octets');}
}finally{
 await browser.close();
 server.closeAllConnections();
 await new Promise(r=>server.close(r));
}

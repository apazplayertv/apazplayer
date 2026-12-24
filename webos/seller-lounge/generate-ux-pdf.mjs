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
const screensDir=join(outDir,'ux-screens');

await mkdir(screensDir,{recursive:true});

const media=await readFile(join(project,'tests/fixtures/lg-eight-seconds.mp4'));
const birdSvg=await readFile(join(project,'design/assets/apaz-bird.svg'),'utf8');

function posterSvg(title,subtitle,c1,c2){
 return `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="900" viewBox="0 0 600 900">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${c1}"/>
      <stop offset="100%" stop-color="${c2}"/>
    </linearGradient>
    <radialGradient id="glow" cx="75%" cy="22%" r="60%">
      <stop offset="0%" stop-color="rgba(255,255,255,0.28)"/>
      <stop offset="100%" stop-color="rgba(255,255,255,0)"/>
    </radialGradient>
  </defs>
  <rect width="600" height="900" fill="url(#g)"/>
  <rect width="600" height="900" fill="url(#glow)"/>
  <circle cx="460" cy="180" r="140" fill="rgba(255,255,255,0.08)"/>
  <circle cx="140" cy="640" r="210" fill="rgba(0,0,0,0.18)"/>
  <rect x="44" y="690" width="96" height="5" rx="2.5" fill="rgba(255,255,255,0.65)"/>
  <text x="44" y="758" font-family="Segoe UI, Arial, sans-serif" font-size="46" font-weight="700" fill="#ffffff">${title}</text>
  <text x="44" y="806" font-family="Segoe UI, Arial, sans-serif" font-size="24" fill="rgba(255,255,255,0.82)">${subtitle}</text>
 </svg>`;
}

const posters={
 'aurora.svg':posterSvg('Aurora','Documentary · 2025','#0f3460','#16213e'),
 'odyssey.svg':posterSvg('Northern Odyssey','Adventure · 2025','#134e5e','#0b192c'),
 'emerald.svg':posterSvg('Emerald Trails','Nature · 2024','#1d4350','#09203f'),
 'archipelago.svg':posterSvg('Archipelago','Drama · 2023','#2c3e50','#0f172a'),
 'chronicles.svg':posterSvg('Chronicles','Series · 2025','#1e3a8a','#0c1428'),
 'light.svg':posterSvg('Light Studio','Series · 2024','#0f766e','#081a24'),
};

function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}

let base='';
const server=createServer(async(req,res)=>{
 const url=new URL(req.url,'http://demo');
 if(url.pathname.startsWith('/poster/')){
  const name=url.pathname.slice('/poster/'.length);
  if(posters[name]){
   res.setHeader('Content-Type','image/svg+xml');
   res.end(posters[name]);
   return;
  }
 }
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
    {stream_id:10,name:'Northern Odyssey',category_id:1,year:'2025',rating:'8.4',container_extension:'mp4',stream_icon:`${base}/poster/odyssey.svg`},
    {stream_id:11,name:'Emerald Trails',category_id:1,year:'2024',rating:'7.9',container_extension:'mp4',stream_icon:`${base}/poster/emerald.svg`},
    {stream_id:12,name:'Night on the Archipelago',category_id:2,year:'2023',rating:'8.1',container_extension:'mp4',stream_icon:`${base}/poster/archipelago.svg`},
    {stream_id:13,name:'Aurora',category_id:2,year:'2025',rating:'8.7',container_extension:'mp4',stream_icon:`${base}/poster/aurora.svg`}
   ];break;
   case 'get_series':result=[
    {series_id:20,name:'Northern Chronicles',category_id:1,year:'2025',rating:'8.6',cover:`${base}/poster/chronicles.svg`},
    {series_id:21,name:'Light Studio',category_id:2,year:'2024',rating:'8.0',cover:`${base}/poster/light.svg`}
   ];break;
   case 'get_vod_info':result={info:{plot:'A visual journey across Nordic landscapes and fjords in ultra high definition.',genre:'Documentary',duration:'01:42:00'},movie_data:{container_extension:'mp4'}};break;
   case 'get_series_info':result={info:{name:'Northern Chronicles',plot:'An episodic exploration of coastal life and changing seasons.'},episodes:{1:[{id:100,title:'First Shore',episode_num:1},{id:101,title:'Winter Mist',episode_num:2}]}};break;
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
base='http://127.0.0.1:'+server.address().port;
let saved=[];
const repository=new Repository({load:async()=>saved,save:async value=>{saved=JSON.parse(JSON.stringify(value));}});
const browser=await chromium.launch({channel:'msedge',headless:true});

async function snap(page,filename){
 // Hide transient toast banner if present so screenshots stay clean
 await page.evaluate(()=>{
  const toasts=document.querySelectorAll('.toast, [role="status"]');
  for(const el of toasts){el.style.visibility='hidden';}
 });
 await page.waitForTimeout(250);
 const fullPath=join(screensDir,filename);
 await page.screenshot({path:fullPath});
 const buf=await readFile(fullPath);
 await page.evaluate(()=>{
  const toasts=document.querySelectorAll('.toast, [role="status"]');
  for(const el of toasts){el.style.visibility='';}
 });
 return 'data:image/png;base64,'+buf.toString('base64');
}

try{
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
 await page.waitForTimeout(600);

 // Select English if the first-launch language picker overlay is visible
 const langPicker=page.locator('#apaz-lang-picker');
 if(await langPicker.isVisible().catch(()=>false)){
  await langPicker.locator('button', {hasText:'English'}).first().click();
  await page.waitForTimeout(400);
 }

 // 1. First launch / Onboarding Sources screen
 const imgOnboarding=await snap(page,'01-onboarding-sources.png');

 // 2. Add Source form (Xtream account)
 await page.getByRole('button',{name:'Add my source',exact:true}).click();
 await page.getByRole('button',{name:'Xtream account',exact:true}).click();
 await page.locator('[name=name]').fill('Demo Collection');
 await page.locator('[name=server]').fill(base);
 await page.locator('[name=username]').fill('demo');
 await page.locator('[name=password]').fill('demo');
 await page.waitForTimeout(250);
 const imgAddSource=await snap(page,'02-add-source-form.png');

 // Submit and wait for import
 await page.getByRole('button',{name:'Verify and add',exact:true}).click();
 await page.locator('.imported-channel').first().waitFor();
 await page.waitForTimeout(400);

 // 3. Home screen
 await page.locator('.nav-button[data-id=accueil]').click();
 await page.locator('.feature-hero').waitFor();
 await page.waitForTimeout(400);
 const imgHome=await snap(page,'03-home.png');

 // 4. Live TV
 await page.locator('.nav-button[data-id=direct]').click();
 await page.waitForTimeout(400);
 const imgLive=await snap(page,'04-live-tv.png');

 // 5. Movies Catalogue
 await page.locator('.nav-button[data-id=films]').click();
 await page.locator('.library-card').first().waitFor();
 await page.waitForTimeout(400);
 const imgMovies=await snap(page,'05-movies.png');

 // 6. Movie Detail Modal
 await page.locator('.library-card').first().click();
 await page.locator('[data-library=play]').first().waitFor();
 await page.waitForTimeout(350);
 const imgDetail=await snap(page,'06-movie-detail.png');

 // 7. Video Player with Controls Visible
 await page.locator('[data-library=play]').first().click();
 await page.waitForFunction(()=>document.querySelector('.lg-player video')?.currentTime>0.8);
 await page.keyboard.press('ArrowUp');
 await page.waitForTimeout(300);
 const imgPlayer=await snap(page,'07-video-player.png');

 // Close player (Back twice: hide controls -> exit player)
 await page.keyboard.press('Escape');
 await page.waitForTimeout(200);
 await page.keyboard.press('Escape');
 await page.waitForTimeout(300);
 // Also click Back button if player still open
 if(await page.locator('.lg-player').count()>0){
  await page.locator('.lg-player button').first().click().catch(()=>{});
  await page.waitForTimeout(300);
 }
 // Close detail modal if still open
 await page.keyboard.press('Escape');
 await page.waitForTimeout(300);

 // 8. Series Catalogue
 await page.locator('.nav-button[data-id=series]').click();
 await page.waitForTimeout(400);
 const imgSeries=await snap(page,'08-series.png');

 // 9. Settings
 await page.locator('.nav-button[data-id=reglages]').click();
 await page.waitForTimeout(400);
 const imgSettings=await snap(page,'09-settings.png');

 // 10. My List
 await page.locator('.nav-button[data-id=favoris]').click();
 await page.waitForTimeout(400);
 const imgMyList=await snap(page,'10-my-list.png');

 await context.close();

 const logoDataUri='data:image/svg+xml;base64,'+Buffer.from(birdSvg).toString('base64');

 const html=`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>
  @page { size: A4; margin: 14mm 14mm 16mm 14mm; }
  * { box-sizing: border-box; }
  body { font-family: "Segoe UI", Arial, sans-serif; color: #111827; margin: 0; line-height: 1.42; font-size: 11px; }
  .cover {
    background: linear-gradient(135deg, #071324 0%, #0d2a4a 60%, #15406b 100%);
    color: #fff;
    padding: 20px 24px;
    border-radius: 10px;
    margin-bottom: 14px;
    display: flex;
    align-items: center;
    gap: 18px;
  }
  .cover img { width: 58px; height: 58px; flex-shrink: 0; }
  .cover h1 { margin: 0 0 4px; font-size: 22px; letter-spacing: -0.2px; }
  .cover p { margin: 0; font-size: 11px; color: #cfe2f7; }
  .meta-grid { display: table; width: 100%; border-collapse: collapse; margin-bottom: 12px; }
  .meta-grid td { border: 1px solid #d1d5db; padding: 5px 8px; width: 25%; font-size: 10.5px; }
  .meta-grid .lbl { background: #f3f4f6; font-weight: 600; color: #374151; }
  .note { background: #eff6ff; border-left: 3.5px solid #2563eb; padding: 7px 11px; margin: 10px 0 12px; font-size: 10.5px; color: #1e3a8a; }
  h2 { font-size: 13.5px; margin: 14px 0 6px; padding-bottom: 3px; border-bottom: 1.5px solid #0d2a4a; color: #0d2a4a; page-break-after: avoid; }
  h3 { font-size: 11.5px; margin: 8px 0 3px; color: #111827; page-break-after: avoid; }
  p { margin: 4px 0 6px; }
  ul { margin: 4px 0 8px 16px; padding: 0; }
  li { margin: 2px 0; }
  table { width: 100%; border-collapse: collapse; margin: 6px 0 10px; font-size: 10.2px; }
  th, td { border: 1px solid #d1d5db; padding: 5px 7px; text-align: left; vertical-align: top; }
  th { background: #f3f4f6; font-weight: 600; color: #111827; }
  code { background: #f3f4f6; padding: 1px 4px; border-radius: 3px; font-size: 9.8px; font-family: Consolas, monospace; }
  .flow-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 4px;
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    padding: 8px 10px;
    margin: 8px 0 12px;
    font-size: 9.6px;
    text-align: center;
  }
  .flow-step {
    background: #0d2a4a;
    color: #fff;
    padding: 5px 7px;
    border-radius: 5px;
    font-weight: 600;
    flex: 1;
  }
  .flow-arrow { color: #64748b; font-weight: 700; }
  .screen-grid { display: flex; flex-wrap: wrap; gap: 10px; margin: 6px 0 10px; }
  .screen-card {
    width: calc(50% - 5px);
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    overflow: hidden;
    background: #fff;
    page-break-inside: avoid;
  }
  .screen-card.full { width: 100%; }
  .screen-card img { width: 100%; display: block; border-bottom: 1px solid #e2e8f0; }
  .screen-card .cap { padding: 6px 8px; font-size: 9.8px; color: #334155; }
  .screen-card .cap strong { color: #0d2a4a; display: block; font-size: 10.4px; margin-bottom: 2px; }
  .pb { page-break-before: always; }
</style>
</head>
<body>

  <div class="cover">
    <img src="${logoDataUri}" alt="ApazPlayer Logo">
    <div>
      <h1>ApazPlayer — UX Scenario &amp; QA Guide</h1>
      <p>LG webOS Smart TV Application &nbsp;|&nbsp; Actual App Screenshots, User Flows &amp; Remote Control Specification</p>
    </div>
  </div>

  <table class="meta-grid">
    <tr><td class="lbl">Application Title</td><td><strong>ApazPlayer</strong></td><td class="lbl">App ID</td><td><code>fr.apaz.player</code></td></tr>
    <tr><td class="lbl">Version</td><td><code>1.0.0</code></td><td class="lbl">Category</td><td>Entertainment</td></tr>
    <tr><td class="lbl">Target Platform</td><td>webOS 6.0+ (LG TV 2021+)</td><td class="lbl">Resolution</td><td><code>1920 × 1080</code> (Full HD)</td></tr>
    <tr><td class="lbl">Vendor / Seller</td><td>ApazStudio / ApazPlayer</td><td class="lbl">Input Support</td><td>D-Pad &amp; Magic Remote Pointer</td></tr>
  </table>

  <div class="note">
    <strong>Important Disclaimer:</strong> ApazPlayer is strictly a personal media player. It does <strong>not</strong> include, host, sell, or promote any TV channels, movies, series, or playlists. Users must add their own legally obtained sources (M3U playlists or Xtream accounts). All source credentials and watch history are stored locally on the TV in private DB8 storage.
  </div>

  <h2>1. Application Overview &amp; Navigation Flow</h2>
  <p>ApazPlayer uses a clean <strong>top navigation bar</strong> designed for 10-foot TV viewing with clear blue focus indicators for both standard directional remote keys (D-Pad) and the LG Magic Remote pointer. The top bar provides direct access to: <strong>Home</strong>, <strong>Live TV</strong>, <strong>Movies</strong>, <strong>Series</strong>, <strong>My list</strong>, <strong>Sources</strong>, <strong>Settings</strong>, and global <strong>Search</strong>.</p>

  <div class="flow-bar">
    <div class="flow-step">1. Launch / Splash</div><span class="flow-arrow">→</span>
    <div class="flow-step">2. Sources (Onboarding)</div><span class="flow-arrow">→</span>
    <div class="flow-step">3. Home / Live / Movies / Series</div><span class="flow-arrow">→</span>
    <div class="flow-step">4. Detail Modal</div><span class="flow-arrow">→</span>
    <div class="flow-step">5. Video Player</div>
  </div>

  <h2>2. Scenario A — First Launch &amp; Adding a User Source</h2>
  <p>When the app launches for the first time with no configured source, it opens directly on the <strong>Sources</strong> onboarding screen. Users choose between adding an <strong>M3U playlist</strong> (HTTP/HTTPS URL) or an <strong>Xtream account</strong> (server URL, username, password). Credentials are verified before saving locally in private DB8 storage.</p>

  <div class="screen-grid">
    <div class="screen-card">
      <img src="${imgOnboarding}" alt="Onboarding Sources Screen">
      <div class="cap">
        <strong>Step 1 — First Launch (Sources Onboarding)</strong>
        Displayed when no source is registered yet. Select <em>Add my source</em> to begin setup. Notice no content or channels are preloaded.
      </div>
    </div>
    <div class="screen-card">
      <img src="${imgAddSource}" alt="Add Source Xtream Form">
      <div class="cap">
        <strong>Step 2 — Add Source Form (M3U / Xtream)</strong>
        User enters source label, server URL, username, and password, then clicks <em>Verify and add</em> to validate and import the catalogue.
      </div>
    </div>
  </div>

  <h2>3. Scenario B — Home Screen &amp; Live TV Browsing</h2>
  <p>Once a source is imported, the <strong>Home</strong> screen displays a featured hero carousel, quick actions (<em>Watch</em>, <em>Add to My List</em>, <em>Info</em>), and content rows. Switching to <strong>Live TV</strong> lets users browse favorite channels and search or filter all imported channels by category or sort order.</p>

  <div class="screen-grid">
    <div class="screen-card">
      <img src="${imgHome}" alt="Home Screen">
      <div class="cap">
        <strong>Step 3 — Home Screen</strong>
        Top navigation bar with active blue focus ring on <em>Home</em>, global Search icon, clock, featured hero banner, and quick category rows.
      </div>
    </div>
    <div class="screen-card">
      <img src="${imgLive}" alt="Live TV Screen">
      <div class="cap">
        <strong>Step 4 — Live TV</strong>
        Displays <em>My favorite channels</em> at the top and <em>All channels</em> below with live search input, category dropdown, and sorting controls.
      </div>
    </div>
  </div>

  <div class="pb"></div>

  <h2>4. Scenario C — Movies, Series &amp; Detail Modal</h2>
  <p>The <strong>Movies</strong> and <strong>Series</strong> tabs present paginated grids with title search, category filtering, and sorting. Selecting any poster opens the <strong>Detail Modal</strong> showing synopsis, metadata (year, genre, duration, rating), favorite toggle, and the primary <em>Watch</em> action to launch playback.</p>

  <div class="screen-grid">
    <div class="screen-card">
      <img src="${imgMovies}" alt="Movies Catalogue">
      <div class="cap">
        <strong>Step 5 — Movies Catalogue</strong>
        Grid view of imported VOD movies with Search, Category filter, and Sort dropdowns. Focus moves cleanly with D-Pad arrows or Magic Remote pointer.
      </div>
    </div>
    <div class="screen-card">
      <img src="${imgDetail}" alt="Movie Detail Modal">
      <div class="cap">
        <strong>Step 6 — Item Detail Modal</strong>
        Shows full title information, plot summary, and action buttons (<em>Watch</em>, add to favorites, close). Pressing Back returns to the catalogue grid.
      </div>
    </div>
    <div class="screen-card">
      <img src="${imgSeries}" alt="Series Catalogue">
      <div class="cap">
        <strong>Step 7 — Series Catalogue</strong>
        Browse imported series and select a title to view seasons, episodes, and resume progress. Auto-play next episode can be toggled in Settings.
      </div>
    </div>
    <div class="screen-card">
      <img src="${imgMyList}" alt="My List Favorites">
      <div class="cap">
        <strong>Step 8 — My List (Favorites &amp; Saved Titles)</strong>
        Centralizes all movies, series, and channels starred by the user for one-click access across sessions.
      </div>
    </div>
  </div>

  <h2>5. Scenario D — Full-Screen Video Player &amp; Overlay Controls</h2>
  <p>Launching any stream opens the full-screen HTML5 video player (1920×1080). Controls auto-hide during playback and reappear when pressing <strong>Up</strong> or moving the Magic Remote pointer. Available controls include <strong>Back</strong>, <strong>Play / Pause</strong>, <strong>-10s / +10s seek</strong> (VOD), <strong>Audio track selector</strong>, <strong>Subtitles selector</strong>, and <strong>Aspect ratio (Fill / Fit)</strong> toggle.</p>

  <div class="screen-grid">
    <div class="screen-card full">
      <img src="${imgPlayer}" alt="Video Player with Overlay Controls" style="max-height:330px;object-fit:contain;background:#000;">
      <div class="cap">
        <strong>Step 9 — Video Player (Overlay Controls Visible)</strong>
        Displays media title, progress seek bar, and remote-friendly buttons for Back, Play/Pause, ±10s skip, Audio tracks, Subtitles, and Fill/Fit aspect ratio.
      </div>
    </div>
  </div>

  <div class="pb"></div>

  <h2>6. Scenario E — Settings &amp; User Preferences</h2>
  <p>The <strong>Settings</strong> screen allows users to personalize ApazPlayer: interface language, preferred audio and subtitle languages, automatic next-episode playback, theme color, and access to the Privacy Policy.</p>

  <div class="screen-grid">
    <div class="screen-card full">
      <img src="${imgSettings}" alt="Settings Screen" style="max-height:320px;object-fit:contain;background:#071324;">
      <div class="cap">
        <strong>Step 10 — Settings Screen</strong>
        Configure audio/subtitle defaults, playback behavior, visual theme, and view legal/privacy information. All preferences persist locally.
      </div>
    </div>
  </div>

  <h2>7. Remote Control &amp; LG Magic Remote Key Mapping</h2>
  <table>
    <tr><th style="width:28%">Remote Key / Input</th><th>Expected Behavior Across ApazPlayer</th></tr>
    <tr><td><strong>D-Pad (Up / Down / Left / Right)</strong></td><td>Moves the blue focus ring across top navigation, hero actions, catalogue cards, dialogs, and player controls. In the video player: <strong>Up</strong> shows controls, <strong>Down</strong> hides controls, <strong>Left / Right</strong> seeks ±10s when controls are hidden.</td></tr>
    <tr><td><strong>Magic Remote Pointer &amp; OK / Enter</strong></td><td>Direct point-and-click selection on any menu item, card, dialog button, or player control. Pressing <strong>OK / Enter</strong> confirms selection or toggles Play/Pause in the video player.</td></tr>
    <tr><td><strong>Back Key (keyCode <code>461</code>)</strong></td><td>
      Follows a deterministic 6-step hierarchy:<br>
      1) Closes open audio/subtitle track dialog &nbsp;→&nbsp;
      2) Hides visible player overlay controls &nbsp;→&nbsp;
      3) Exits the video player &nbsp;→&nbsp;
      4) Closes any open detail/source modal &nbsp;→&nbsp;
      5) Navigates back to <strong>Home</strong> &nbsp;→&nbsp;
      6) Prompts <em>"Exit ApazPlayer?"</em> confirmation dialog calling <code>webOS.platformBack()</code>.
    </td></tr>
    <tr><td><strong>Media Playback Keys</strong></td><td>Play (<code>415</code>), Pause (<code>19</code>), Stop / Close Player (<code>413</code>), Fast-Forward +10s (<code>417</code>), Rewind -10s (<code>412</code>).</td></tr>
  </table>

  <h2>8. Error Handling, Network Loss &amp; QA Testing Guide</h2>
  <table>
    <tr><th style="width:28%">Test Case</th><th>How to Verify &amp; Expected Result</th></tr>
    <tr><td><strong>Network Disconnection</strong></td><td>Disconnect Wi-Fi/Ethernet while using the app. A non-blocking warning banner appears at the top of the screen while keeping remote navigation and Exit (Back key <code>461</code>) fully functional.</td></tr>
    <tr><td><strong>Invalid Source Credentials</strong></td><td>On the Sources form, enter an unreachable URL or invalid credentials. The app shows a clear inline error message without crashing or freezing navigation.</td></tr>
    <tr><td><strong>Demo Playback Verification</strong></td><td>From <strong>Sources → Add my source → M3U playlist</strong> (or <strong>Xtream account</strong>), enter any valid public HLS (<code>.m3u8</code>) / MP4 playlist URL to verify import, catalogue browsing, detail modal, and full-screen video playback.</td></tr>
    <tr><td><strong>Data Privacy &amp; Storage</strong></td><td>All sources, credentials, favorites, and watch history remain stored locally in private webOS DB8 storage and <code>localStorage</code>. No external ApazPlayer backend server is contacted.</td></tr>
  </table>

  <div class="note">
    <strong>QA &amp; Support Contact:</strong> <code>colocproapp@gmail.com</code> &nbsp;|&nbsp;
    <strong>Privacy Policy:</strong> <code>https://apazplayer-confidentialite.shadyferret1.chatgpt.site/</code><br>
    <em>Note: Screenshots in this document are captured directly from the ApazPlayer webOS build using royalty-free placeholder artwork and sample metadata. No copyrighted streams or channels are included.</em>
  </div>

</body>
</html>`;

const pdfPage=await browser.newPage();
await pdfPage.setContent(html,{waitUntil:'load'});
await pdfPage.waitForTimeout(300);
await pdfPage.pdf({
 path:join(outDir,'ApazPlayer-LG-UX-Scenario.pdf'),
 format:'A4',
 printBackground:true,
 displayHeaderFooter:true,
 headerTemplate:'<span></span>',
 footerTemplate:'<div style="font-size:8px;color:#64748b;width:100%;text-align:center;font-family:Segoe UI,Arial,sans-serif;">ApazPlayer (fr.apaz.player) — LG webOS UX Scenario &amp; QA Guide &nbsp;|&nbsp; Page <span class="pageNumber"></span> / <span class="totalPages"></span></div>',
 margin:{top:'10mm',bottom:'12mm',left:'10mm',right:'10mm'}
});
console.log('PDF UX Scenario généré avec 10 vraies captures : webos/seller-lounge/assets/ApazPlayer-LG-UX-Scenario.pdf');
}finally{
 await browser.close();
 server.closeAllConnections();
 await new Promise(r=>server.close(r));
}

const {app,BrowserWindow,ipcMain,session,dialog,protocol,screen,shell}=require('electron');
const {spawn}=require('node:child_process');
const {randomBytes}=require('node:crypto');
const {join}=require('node:path');
const net=require('node:net');
const {unlinkSync,readFileSync,writeFileSync,createWriteStream,renameSync}=require('node:fs');
const {runtimePaths,ipcPath}=require('./platform.cjs');
const {startStorage}=require('./mac-storage.cjs');
let storage,playerPipe;
let mainWindow,service,mpv,socket,base='',secret=randomBytes(32).toString('hex'),current=null,lastPosition=0,completed=false,quitting=false,fullscreen=false;
protocol.registerSchemesAsPrivileged([{scheme:'apaz',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true,stream:true}}]);
const root=app.isPackaged?process.resourcesPath:join(__dirname,'runtime');
const paths=runtimePaths(root,process.platform);
function makeLimiter(max){let active=0;const queue=[];return async fn=>{if(active>=max)await new Promise(resolve=>queue.push(resolve));active++;try{return await fn();}finally{active--;queue.shift()?.();}};}
const apiLimit=makeLimiter(8),mediaLimit=makeLimiter(8);
const isMediaPath=pathname=>/\/(logo|poster)$/.test(pathname);
async function localResponse(path,options,media=false){return (media?mediaLimit:apiLimit)(async()=>{const response=await fetch(base+path,options);return{status:response.status,headers:response.headers,body:await response.arrayBuffer()};});}
function windowStatePath(){return join(app.getPath('userData'),'window-state.json');}
function playerPrefsPath(){return join(app.getPath('userData'),'player-prefs.json');}
function loadPlayerPrefs(){
 try{
  const saved=JSON.parse(readFileSync(playerPrefsPath(),'utf8'));
  const v=Number(saved.volume);
  return {volume:Number.isFinite(v)?Math.max(0,Math.min(100,Math.round(v))):50,maximized:Boolean(saved.maximized)};
 }catch{}
 return {volume:50,maximized:false};
}
let prefsSaveTimer=null,playerPrefs=null;
function savePlayerPrefs(patch={},immediate=false){
 if(!playerPrefs)playerPrefs=loadPlayerPrefs();
 if(Number.isFinite(patch.volume))playerPrefs.volume=Math.max(0,Math.min(100,Math.round(patch.volume)));
 if(typeof patch.maximized==='boolean')playerPrefs.maximized=patch.maximized;
 if(prefsSaveTimer){clearTimeout(prefsSaveTimer);prefsSaveTimer=null;}
 const write=()=>{try{writeFileSync(playerPrefsPath(),JSON.stringify(playerPrefs));}catch{}};
 if(immediate)write();
 else{prefsSaveTimer=setTimeout(write,400);prefsSaveTimer.unref?.();}
}
function loadWindowBounds(){
 try{
  const saved=JSON.parse(readFileSync(windowStatePath(),'utf8'));
  const width=Math.max(800,Math.min(3840,Number(saved.width)||1440));
  const height=Math.max(600,Math.min(2160,Number(saved.height)||920));
  const bounds={width,height,maximized:Boolean(saved.maximized)};
  if(Number.isFinite(saved.x)&&Number.isFinite(saved.y)){
   const visible=screen.getAllDisplays().some(d=>{const a=d.workArea;return saved.x+100>a.x&&saved.x<a.x+a.width-100&&saved.y+50>a.y&&saved.y<a.y+a.height-50;});
   if(visible){bounds.x=saved.x;bounds.y=saved.y;}
  }
  return bounds;
 }catch{return {width:1440,height:920,maximized:false};}
}
function saveWindowBounds(win){
 if(!win||win.isDestroyed())return;
 try{
  const maximized=win.isMaximized();
  const b=maximized?win.getNormalBounds():win.getBounds();
  writeFileSync(windowStatePath(),JSON.stringify({x:b.x,y:b.y,width:b.width,height:b.height,maximized}));
 }catch{}
}
app.setAppUserModelId('fr.apaz.player.windows');
if(process.env.APAZ_TEST_DATA)app.setPath('userData',process.env.APAZ_TEST_DATA);
if(!app.requestSingleInstanceLock())app.quit();
else {
 app.on('second-instance',()=>{mainWindow?.show();mainWindow?.focus();});
 const trusted=event=>event.sender===mainWindow?.webContents&&event.senderFrame?.url.startsWith('apaz://player/');
 const send=data=>{data={requestId:current?.requestId,...data};if(mainWindow&&!mainWindow.isDestroyed())mainWindow.webContents.send('apaz:progress',data);};
 const command=value=>{if(socket&&!socket.destroyed)socket.write(JSON.stringify({command:value})+'\n');};
 function closePlayer(keepFullscreen=false){
  if(playerPrefs)savePlayerPrefs({},true);
  if(current)send({position:lastPosition,completed,closed:true});current=null;
  const child=mpv;mpv=null;
  const sock=socket;socket=null;
  if(sock&&!sock.destroyed){try{sock.write(JSON.stringify({command:['quit']})+'\n');}catch{}sock.end();}
  if(child&&child.exitCode===null){const killer=setTimeout(()=>{try{if(child.exitCode===null)child.kill();}catch{}},250);killer.unref();child.once('exit',()=>clearTimeout(killer));}
  if((process.platform==='darwin'||process.platform==='linux')&&playerPipe){try{unlinkSync(playerPipe);}catch{}playerPipe=null;}
  if(!quitting&&!keepFullscreen){mainWindow?.show();mainWindow?.focus();}
 }
 function backend(){return new Promise((resolve,reject)=>{
  const prodLicenseEnv=app.isPackaged?{APAZ_PANEL_URL:process.env.APAZ_PANEL_URL||'https://panel.apazplayer.com',APAZ_LICENSE_PUBLIC_KEY_B64:process.env.APAZ_LICENSE_PUBLIC_KEY_B64||'LS0tLS1CRUdJTiBQVUJMSUMgS0VZLS0tLS0KTUNvd0JRWURLMlZ3QXlFQWZFMDUvRHhNalZqMS9Ma1BrSEdLZm9RbkJHcTl3OFIweUZjMlJZMDF2SU09Ci0tLS0tRU5EIFBVQkxJQyBLRVktLS0tLQo='}:{};
  service=spawn(paths.backend,[...paths.args,'--port','0','--data-dir',join(app.getPath('userData'),'catalogue'),'--parent-pid',String(process.pid)],{windowsHide:true,env:{...prodLicenseEnv,...process.env,APAZ_APP_VERSION:app.getVersion(),APAZ_DESKTOP_TOKEN:secret,...(storage?{APAZ_STORAGE_URL:storage.url}:{})},stdio:['ignore','pipe','pipe']});
  let out='';const timer=setTimeout(()=>reject(Error('Le service local ne démarre pas.')),20000);
  service.stderr.on('data',()=>{});
  service.stdout.on('data',chunk=>{if(base)return;out+=chunk.toString();if(out.length>8192)out=out.slice(-4096);const match=out.match(/http:\/\/127\.0\.0\.1:(\d+)/);if(match){base=match[0];out='';clearTimeout(timer);resolve();}});
  service.once('error',()=>{clearTimeout(timer);reject(Error('Le service local est introuvable.'));});service.once('exit',()=>{clearTimeout(timer);if(!base)reject(Error('Le service local s’est arrêté au démarrage.'));else if(!quitting){dialog.showErrorBox('ApazPlayer','Le service local s’est arrêté. Relancez l’application.');app.quit();}});
 });}
 async function request(path,body){const response=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json','X-Apaz-Desktop':secret},body:JSON.stringify(body)});const result=await response.json();if(!response.ok)throw Error(result.code==='provider_http'?(String(result.error||'').match(/HTTP (401|403|404|429)/)?.[1]||'unknown'):(result.code||'unknown'));return result;}
 let failureCode='unknown',launchVersion=0;
 function playbackFailure(){send({error:failureCode});closePlayer();}
 function finishMedia(){if(!current||completed)return;completed=true;const en=current.uiLanguage==='en';command(['show-text',current.nextEpisode?(current.preferences?.autoNext?(en?'Playback finished · next episode…':'Lecture terminée · épisode suivant…'):(en?'Playback finished · press N for the next episode':'Lecture terminée · N pour lire l’épisode suivant')):(en?'Playback finished':'Lecture terminée'),15000]);send({position:0,completed:true,ended:true});}
 async function play(item){
  if(!item||typeof item!=='object'||JSON.stringify(item).length>10000)throw Error('Contenu invalide.');
  const keepFullscreen=Boolean(current)&&fullscreen;
  const generation=++launchVersion;closePlayer(keepFullscreen);failureCode='unknown';const media=await request('/api/playback/resolve',item);if(generation!==launchVersion)throw Error('cancelled');current=item;lastPosition=Math.max(0,Number(item.position)||0);completed=false;
  const pipe=ipcPath(process.platform,(process.platform==='darwin'||process.platform==='linux')?'/tmp':app.getPath('temp'),randomBytes(12).toString('hex'));playerPipe=pipe;
  const uiLang=/^(fr|en|es|pt|ar|ja|zh|ru|de|it|nl)$/.test(item.uiLanguage)?item.uiLanguage:'fr';
  if(!playerPrefs)playerPrefs=loadPlayerPrefs();
  mpv=spawn(paths.mpv,['--no-config','--no-terminal','--idle=yes','--force-window=yes','--no-border','--window-dragging=yes','--geometry=1280x720',...(keepFullscreen?['--fullscreen']:(playerPrefs.maximized?['--window-maximized=yes']:[])),'--volume='+String(playerPrefs.volume),'--input-ipc-server='+pipe,'--input-conf='+join(root,'input.conf'),'--hwdec=auto-safe','--osc=no','--osd-bar=no','--cache=yes','--demuxer-max-bytes=64MiB','--demuxer-max-back-bytes=16MiB','--network-timeout=25','--title=ApazPlayer - '+media.title,'--force-media-title='+media.title,'--keep-open=yes','--script='+join(root,'player-menu.lua'),'--script='+join(root,'apaz-osc.lua'),'--script-opts=apaz-lang='+uiLang+',apaz-live='+(media.live?'yes':'no')+',apaz-has-next='+(item.nextEpisode?'yes':'no'),'--alang='+((/^(fr|en|es|de|it|pt|ar|ja)$/.test(item.preferences?.audioLanguage))?item.preferences.audioLanguage:''),'--slang='+((/^(fr|en|es|de|it|pt|ar|ja)$/.test(item.preferences?.subtitleLanguage))?item.preferences.subtitleLanguage:''),...(item.preferences?.subtitleLanguage==='off'?['--sid=no']:[])],{windowsHide:false,stdio:'ignore'});
  const child=mpv;mpv.once('error',()=>{failureCode='engine';playbackFailure();});mpv.once('exit',()=>{if(mpv===child)closePlayer();});
  await new Promise((resolve,reject)=>{
   let attempts=0;
   function connect(){if(mpv!==child)return reject(Error('Lecture annulée.'));const candidate=net.createConnection(pipe);candidate.once('error',()=>{candidate.destroy();if(++attempts>80){closePlayer();reject(Error('Le lecteur ne répond pas.'));}else setTimeout(connect,100);});candidate.once('connect',()=>{socket=candidate;resolve();});}connect();
  });
  const resume=lastPosition;let pending='';socket.on('data',chunk=>{pending+=chunk.toString();let end;while((end=pending.indexOf('\n'))>=0){const line=pending.slice(0,end);pending=pending.slice(end+1);try{const data=JSON.parse(line);if(data.event==='file-loaded'&&!media.live&&resume>0)command(['seek',resume,'absolute']);if(data.event==='property-change'&&data.name==='fullscreen'){fullscreen=Boolean(data.data);send({fullscreen});}if(data.event==='property-change'&&data.name==='window-maximized'&&typeof data.data==='boolean'&&!fullscreen){savePlayerPrefs({maximized:data.data});}if(data.event==='property-change'&&data.name==='volume'&&Number.isFinite(data.data)){savePlayerPrefs({volume:data.data});}if(data.event==='property-change'&&data.name==='time-pos'&&Number.isFinite(data.data)){lastPosition=data.data;send({position:lastPosition,closed:false});}if(data.event==='property-change'&&data.name==='duration'&&Number.isFinite(data.data))send({duration:data.data});if((data.event==='property-change'&&data.name==='eof-reached'&&data.data===true)||(data.event==='end-file'&&data.reason==='eof'))finishMedia();if(data.event==='end-file'&&data.reason==='error')playbackFailure();if(data.event==='log-message'){const message=String(data.text||'');if(/\b(401|403|404|429)\b/.test(message))failureCode=message.match(/\b(401|403|404|429)\b/)[1];else if(failureCode==='unknown'&&/codec|decoder|unsupported format/i.test(message))failureCode='codec';else if(failureCode==='unknown'&&/timed out|connection|network|resolve host/i.test(message))failureCode='network';}if(data.event==='client-message'){if(data.args?.[0]==='apaz-next')send({nextRequested:true});if(data.args?.[0]==='apaz-prev')send({prevRequested:true});if(data.args?.[0]==='apaz-last')send({lastRequested:true});if(data.args?.[0]==='apaz-track')send({trackSelection:{type:data.args[1],language:data.args[2],enabled:data.args[3]==='yes'}});}}catch{}}});
  command(['request_log_messages','warn']);
  command(['observe_property',1,'time-pos']);command(['observe_property',2,'duration']);command(['observe_property',3,'fullscreen']);command(['observe_property',4,'eof-reached']);command(['observe_property',5,'volume']);command(['observe_property',6,'window-maximized']);command(['loadfile',media.url,'replace']);
  return {title:media.title};
 }
let pendingUpdate=null,updateBusy=false;
const UPDATE_REPO='apazplayertv/apazplayer';
function parseVersion(value){const m=String(value||'').match(/(\d+)\.(\d+)\.(\d+)/);return m?m.slice(1).map(Number):null;}
function isNewerVersion(candidate,current){const a=parseVersion(candidate),b=parseVersion(current);if(!a||!b)return false;for(let i=0;i<3;i++){if(a[i]!==b[i])return a[i]>b[i];}return false;}
function emitUpdate(state){if(mainWindow&&!mainWindow.isDestroyed())mainWindow.webContents.send('apaz:update-state',state);}
async function checkForUpdates(){
 if(process.platform!=='win32')return {status:'unsupported'};
 try{
  const res=await fetch(`https://api.github.com/repos/${UPDATE_REPO}/releases?per_page=15`,{headers:{'User-Agent':'ApazPlayer/'+app.getVersion(),'Accept':'application/vnd.github+json'},signal:AbortSignal.timeout(10000)});
  if(!res.ok)return {status:'idle'};
  const releases=await res.json();
  if(!Array.isArray(releases))return {status:'idle'};
  const portableTarget=process.env.PORTABLE_EXECUTABLE_FILE||'';
  let best=null;
  for(const rel of releases){
   if(!rel||rel.draft||rel.prerelease)continue;
   const match=String(rel.tag_name||'').match(/^windows-v(\d+\.\d+\.\d+)$/);
   if(!match)continue;
   const version=match[1];
   if(!isNewerVersion(version,app.getVersion()))continue;
   if(best&&!isNewerVersion(version,best.version))continue;
   const assets=Array.isArray(rel.assets)?rel.assets:[];
   const wanted=portableTarget?`ApazPlayer-Portable-${version}-Windows-x64.exe`:`ApazPlayer-Setup-${version}-Windows-x64.exe`;
   const asset=assets.find(a=>a&&a.name===wanted&&typeof a.browser_download_url==='string'&&a.browser_download_url.startsWith(`https://github.com/${UPDATE_REPO}/releases/download/`));
   if(asset)best={version,url:asset.browser_download_url,filename:asset.name,portable:Boolean(portableTarget)};
  }
  pendingUpdate=best;
  const state=best?{status:'available',version:best.version,currentVersion:app.getVersion()}:{status:'up-to-date',currentVersion:app.getVersion()};
  if(best)emitUpdate(state);
  return state;
 }catch{return {status:'idle'};}
}
async function installUpdate(lang='fr'){
 if(!pendingUpdate||updateBusy||process.platform!=='win32')return {ok:false};
 updateBusy=true;
 const splashI18n={
  fr:{t:v=>`Mise à jour d’ApazPlayer v${v}…`,b:'Installation en cours. ApazPlayer va se relancer automatiquement dans quelques secondes, merci de patienter…'},
  en:{t:v=>`Updating ApazPlayer to v${v}…`,b:'Installing the update. ApazPlayer will restart automatically in a few seconds, please wait…'},
  es:{t:v=>`Actualizando ApazPlayer a v${v}…`,b:'Instalación en curso. ApazPlayer se reiniciará automáticamente en unos segundos, por favor espera…'},
  pt:{t:v=>`A atualizar o ApazPlayer para v${v}…`,b:'Instalação em curso. O ApazPlayer vai reiniciar automaticamente dentro de alguns segundos, aguarde…'},
  ar:{t:v=>`جارٍ تحديث ApazPlayer إلى v${v}…`,b:'جارٍ التثبيت. سيعيد ApazPlayer التشغيل تلقائياً خلال بضع ثوانٍ، يرجى الانتظار…'},
  ja:{t:v=>`ApazPlayer v${v} にアップデート中…`,b:'インストール中です。数秒後にApazPlayerが自動で再起動しますのでお待ちください…'}
 };
 const loc=splashI18n[lang]?lang:'fr';
 const {version,url,filename,portable}=pendingUpdate;
 const partPath=join(app.getPath('temp'),filename+'.part');
 const finalPath=join(app.getPath('temp'),filename);
 try{
  emitUpdate({status:'downloading',version,percent:0});
  const res=await fetch(url,{headers:{'User-Agent':'ApazPlayer/'+app.getVersion()},redirect:'follow',signal:AbortSignal.timeout(300000)});
  if(!res.ok||!res.body)throw Error('Téléchargement impossible.');
  const total=Number(res.headers.get('content-length'))||0;
  let received=0,lastPct=-1;
  const out=createWriteStream(partPath);
  const reader=res.body.getReader();
  while(true){
   const {done,value}=await reader.read();
   if(done)break;
   received+=value.byteLength;
   if(!out.write(Buffer.from(value)))await new Promise(r=>out.once('drain',r));
   const pct=total>0?Math.min(99,Math.round(received*100/total)):0;
   if(pct!==lastPct){lastPct=pct;emitUpdate({status:'downloading',version,percent:pct});}
  }
  await new Promise((resolve,reject)=>{out.on('finish',resolve);out.on('error',reject);out.end();});
  try{unlinkSync(finalPath);}catch{}
  renameSync(partPath,finalPath);
  emitUpdate({status:'installing',version});
  const token=randomBytes(6).toString('hex');
  const helper=join(app.getPath('temp'),'apaz-update-'+token+'.js');
  const splash=join(app.getPath('temp'),'apaz-splash-'+token+'.ps1');
  const flag=join(app.getPath('temp'),'apaz-updating-'+token+'.flag');
  const psStr=s=>"'"+String(s).replace(/'/g,"''")+"'";
  const splashTitle=splashI18n[loc].t(version);
  const splashBody=splashI18n[loc].b;
  const rtlLines=loc==='ar'?"$f.RightToLeft = 'Yes'\n$f.RightToLeftLayout = $true\n":'';
  const psScript=`Add-Type -AssemblyName System.Windows.Forms,System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()
$flag = ${psStr(flag)}
$f = New-Object System.Windows.Forms.Form
$f.FormBorderStyle = 'None'
$f.StartPosition = 'CenterScreen'
$f.Size = New-Object System.Drawing.Size(450, 168)
$f.BackColor = [System.Drawing.Color]::FromArgb(7, 20, 38)
$f.TopMost = $true
$f.ShowInTaskbar = $true
$f.Text = 'ApazPlayer'
${rtlLines}$f.Add_Paint({ param($s,$e); $p = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(69,184,255),1); $e.Graphics.DrawRectangle($p,0,0,$s.Width-1,$s.Height-1); $p.Dispose() })
$t1 = New-Object System.Windows.Forms.Label
$t1.Text = ${psStr(splashTitle)}
$t1.Font = New-Object System.Drawing.Font('Segoe UI', 12, [System.Drawing.FontStyle]::Bold)
$t1.ForeColor = [System.Drawing.Color]::FromArgb(237, 247, 255)
$t1.SetBounds(24, 24, 402, 28)
$t2 = New-Object System.Windows.Forms.Label
$t2.Text = ${psStr(splashBody)}
$t2.Font = New-Object System.Drawing.Font('Segoe UI', 9.5)
$t2.ForeColor = [System.Drawing.Color]::FromArgb(165, 198, 224)
$t2.SetBounds(24, 58, 402, 46)
$bar = New-Object System.Windows.Forms.ProgressBar
$bar.Style = 'Marquee'
$bar.MarqueeAnimationSpeed = 28
$bar.SetBounds(24, 120, 402, 16)
$f.Controls.AddRange(@($t1, $t2, $bar))
$ticks = 0
$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 300
$timer.Add_Tick({ $script:ticks++; if (-not (Test-Path $flag) -or $script:ticks -gt 400) { $timer.Stop(); $f.Close() } })
$timer.Start()
[System.Windows.Forms.Application]::Run($f)
`;
  writeFileSync(flag,'1','utf8');
  writeFileSync(splash,'\ufeff'+psScript,'utf8');
  const jsStr=s=>JSON.stringify(String(s)).replace(/[^\x20-\x7e]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
  const launchSplash=`try{sh.Run('powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -STA -File "'+splash+'"',0,false);}catch(e){}`;
  const cleanup=`WScript.Sleep(1500);try{fso.DeleteFile(flag,true);}catch(e){}WScript.Sleep(600);try{fso.DeleteFile(splash,true);}catch(e){}try{fso.DeleteFile(WScript.ScriptFullName,true);}catch(e){}`;
  const script=portable
   ?`var sh=new ActiveXObject('WScript.Shell'),fso=new ActiveXObject('Scripting.FileSystemObject'),src=${jsStr(finalPath)},dst=${jsStr(process.env.PORTABLE_EXECUTABLE_FILE)},splash=${jsStr(splash)},flag=${jsStr(flag)};${launchSplash}WScript.Sleep(2200);for(var i=0;i<20;i++){try{fso.CopyFile(src,dst,true);break;}catch(e){WScript.Sleep(500);}}try{fso.DeleteFile(src,true);}catch(e){}try{sh.Run('"'+dst+'"',1,false);}catch(e){}${cleanup}\r\n`
   :`var sh=new ActiveXObject('WScript.Shell'),fso=new ActiveXObject('Scripting.FileSystemObject'),installer=${jsStr(finalPath)},appExe=${jsStr(process.execPath)},splash=${jsStr(splash)},flag=${jsStr(flag)};${launchSplash}WScript.Sleep(2200);try{sh.Run('"'+installer+'" /S',0,true);}catch(e){}try{sh.Run('"'+appExe+'"',1,false);}catch(e){}try{fso.DeleteFile(installer,true);}catch(e){}${cleanup}\r\n`;
  writeFileSync(helper,script,'utf8');
  const updater=spawn('wscript.exe',['//B','//NoLogo',helper],{detached:true,windowsHide:true,stdio:'ignore'});
  updater.unref();
  quitting=true;closePlayer();service?.kill();
  setTimeout(()=>app.quit(),900);
  return {ok:true};
 }catch{
  try{unlinkSync(partPath);}catch{}
  updateBusy=false;
  emitUpdate({status:'error',version});
  return {ok:false};
 }
}
 ipcMain.handle('apaz:info',event=>{if(!trusted(event))throw Error('Accès refusé.');return {platform:process.platform==='darwin'?'mac':process.platform==='linux'?'linux':'windows',version:app.getVersion()};});
 ipcMain.handle('apaz:play',(event,item)=>{if(!trusted(event))throw Error('Accès refusé.');return play(item);});
 ipcMain.handle('apaz:close-player',event=>{if(!trusted(event))throw Error('Accès refusé.');launchVersion++;closePlayer();});
 ipcMain.handle('apaz:check-update',event=>{if(!trusted(event))throw Error('Accès refusé.');return checkForUpdates();});
 ipcMain.handle('apaz:install-update',(event,lang)=>{if(!trusted(event))throw Error('Accès refusé.');return installUpdate(lang);});
 app.whenReady().then(async()=>{try{
  if(process.platform==='darwin'||process.platform==='linux')storage=await startStorage(require('electron').safeStorage,secret);
  await backend();await session.defaultSession.clearCache();protocol.handle('apaz',async request=>{const url=new URL(request.url);if(url.hostname!=='player')return new Response(null,{status:403});const media=isMediaPath(url.pathname);try{const result=await localResponse(url.pathname+url.search,{method:request.method,headers:{'X-Apaz-Desktop':secret,...(request.headers.has('content-type')?{'Content-Type':request.headers.get('content-type')}:{})},body:['GET','HEAD'].includes(request.method)?undefined:await request.arrayBuffer()},media);const headers=new Headers(result.headers);if(!media)headers.set('Cache-Control','no-store');if(url.pathname.endsWith('.js'))headers.set('Content-Type','text/javascript');if(url.pathname.endsWith('.svg'))headers.set('Content-Type','image/svg+xml');if(url.pathname.endsWith('.css'))headers.set('Content-Type','text/css');return new Response(result.body,{status:result.status,headers});}catch{return Response.json({error:'Le service local est indisponible.'},{status:502});}});
  session.defaultSession.setPermissionRequestHandler((_web,_permission,callback)=>callback(false));
  const bounds=loadWindowBounds();
  mainWindow=new BrowserWindow({title:'ApazPlayer',width:bounds.width,height:bounds.height,...(bounds.x!==undefined?{x:bounds.x,y:bounds.y}:{}),minWidth:800,minHeight:600,backgroundColor:'#00050d',autoHideMenuBar:true,icon:join(root,'icon.png'),webPreferences:{preload:join(__dirname,'preload.cjs'),nodeIntegration:false,contextIsolation:true,sandbox:true}});
  if(bounds.maximized)mainWindow.maximize();
  mainWindow.on('close',()=>saveWindowBounds(mainWindow));
  const allowedExternalOrigins=new Set(['https://panel.apazplayer.com','https://apazplayer-panel.vercel.app','https://apazplayer.com','https://www.apazplayer.com']);
  if(process.env.APAZ_PANEL_URL){try{const u=new URL(process.env.APAZ_PANEL_URL);if(u.protocol==='https:'||(u.protocol==='http:'&&(u.hostname==='localhost'||u.hostname==='127.0.0.1')))allowedExternalOrigins.add(u.origin);}catch{}}
  const isAllowedExternalUrl=raw=>{try{const u=new URL(String(raw||''));return (u.protocol==='https:'||(u.protocol==='http:'&&(u.hostname==='localhost'||u.hostname==='127.0.0.1')))&&allowedExternalOrigins.has(u.origin);}catch{return false;}};
  mainWindow.setMenu(null);mainWindow.webContents.setWindowOpenHandler(({url})=>{if(isAllowedExternalUrl(url))shell.openExternal(url).catch(()=>{});return {action:'deny'};});mainWindow.webContents.on('will-navigate',(event,url)=>{if(!url.startsWith('apaz://player/')){event.preventDefault();if(isAllowedExternalUrl(url))shell.openExternal(url).catch(()=>{});}});mainWindow.webContents.on('will-attach-webview',event=>event.preventDefault());
  await mainWindow.loadURL('apaz://player/');
  if(process.platform==='win32'&&!process.env.APAZ_TEST_DATA){setTimeout(()=>{checkForUpdates().catch(()=>{});},2000);}
 }catch{dialog.showErrorBox('ApazPlayer','Impossible de démarrer l’application. Réinstallez-la puis réessayez.');app.quit();}});
 app.on('window-all-closed',()=>app.quit());
 app.on('before-quit',()=>{quitting=true;closePlayer();service?.kill();storage?.close();});
}

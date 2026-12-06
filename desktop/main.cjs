const {app,BrowserWindow,ipcMain,session,dialog,protocol,screen}=require('electron');
const {spawn}=require('node:child_process');
const {randomBytes}=require('node:crypto');
const {join}=require('node:path');
const net=require('node:net');
const {unlinkSync,readFileSync,writeFileSync}=require('node:fs');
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
  if(current)send({position:lastPosition,completed,closed:true});current=null;
  const child=mpv;mpv=null;
  const sock=socket;socket=null;
  if(sock&&!sock.destroyed){try{sock.write(JSON.stringify({command:['quit']})+'\n');}catch{}sock.end();}
  if(child&&child.exitCode===null){const killer=setTimeout(()=>{try{if(child.exitCode===null)child.kill();}catch{}},250);killer.unref();child.once('exit',()=>clearTimeout(killer));}
  if(process.platform==='darwin'&&playerPipe){try{unlinkSync(playerPipe);}catch{}playerPipe=null;}
  if(!quitting&&!keepFullscreen){mainWindow?.show();mainWindow?.focus();}
 }
 function backend(){return new Promise((resolve,reject)=>{
  service=spawn(paths.backend,[...paths.args,'--port','0','--data-dir',join(app.getPath('userData'),'catalogue'),'--parent-pid',String(process.pid)],{windowsHide:true,env:{...process.env,APAZ_DESKTOP_TOKEN:secret,...(storage?{APAZ_STORAGE_URL:storage.url}:{})},stdio:['ignore','pipe','pipe']});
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
  const pipe=ipcPath(process.platform,process.platform==='darwin'?'/tmp':app.getPath('temp'),randomBytes(12).toString('hex'));playerPipe=pipe;
  mpv=spawn(paths.mpv,['--no-config','--no-terminal','--idle=yes','--force-window=yes','--geometry=1280x720',...(keepFullscreen?['--fullscreen']:[]),'--input-ipc-server='+pipe,'--input-conf='+join(root,'input.conf'),'--hwdec=auto-safe','--osc=yes','--cache=yes','--demuxer-max-bytes=64MiB','--demuxer-max-back-bytes=16MiB','--network-timeout=25','--title=ApazPlayer - '+media.title,'--force-media-title='+media.title,'--keep-open=yes','--script='+join(root,'player-menu.lua'),'--script-opts=apaz-lang='+(item.uiLanguage==='en'?'en':'fr'),'--alang='+((/^(fr|en|es|de|it|pt|ar)$/.test(item.preferences?.audioLanguage))?item.preferences.audioLanguage:''),'--slang='+((/^(fr|en|es|de|it|pt|ar)$/.test(item.preferences?.subtitleLanguage))?item.preferences.subtitleLanguage:''),...(item.preferences?.subtitleLanguage==='off'?['--sid=no']:[])],{windowsHide:false,stdio:'ignore'});
  const child=mpv;mpv.once('error',()=>{failureCode='engine';playbackFailure();});mpv.once('exit',()=>{if(mpv===child)closePlayer();});
  await new Promise((resolve,reject)=>{
   let attempts=0;
   function connect(){if(mpv!==child)return reject(Error('Lecture annulée.'));const candidate=net.createConnection(pipe);candidate.once('error',()=>{candidate.destroy();if(++attempts>80){closePlayer();reject(Error('Le lecteur ne répond pas.'));}else setTimeout(connect,100);});candidate.once('connect',()=>{socket=candidate;resolve();});}connect();
  });
  const resume=lastPosition;let pending='';socket.on('data',chunk=>{pending+=chunk.toString();let end;while((end=pending.indexOf('\n'))>=0){const line=pending.slice(0,end);pending=pending.slice(end+1);try{const data=JSON.parse(line);if(data.event==='file-loaded'&&!media.live&&resume>0)command(['seek',resume,'absolute']);if(data.event==='property-change'&&data.name==='fullscreen'){fullscreen=Boolean(data.data);send({fullscreen});}if(data.event==='property-change'&&data.name==='time-pos'&&Number.isFinite(data.data)){lastPosition=data.data;send({position:lastPosition,closed:false});}if(data.event==='property-change'&&data.name==='duration'&&Number.isFinite(data.data))send({duration:data.data});if((data.event==='property-change'&&data.name==='eof-reached'&&data.data===true)||(data.event==='end-file'&&data.reason==='eof'))finishMedia();if(data.event==='end-file'&&data.reason==='error')playbackFailure();if(data.event==='log-message'){const message=String(data.text||'');if(/\b(401|403|404|429)\b/.test(message))failureCode=message.match(/\b(401|403|404|429)\b/)[1];else if(failureCode==='unknown'&&/codec|decoder|unsupported format/i.test(message))failureCode='codec';else if(failureCode==='unknown'&&/timed out|connection|network|resolve host/i.test(message))failureCode='network';}if(data.event==='client-message'){if(data.args?.[0]==='apaz-next')send({nextRequested:true});if(data.args?.[0]==='apaz-track')send({trackSelection:{type:data.args[1],language:data.args[2],enabled:data.args[3]==='yes'}});}}catch{}}});
  command(['request_log_messages','warn']);
  command(['observe_property',1,'time-pos']);command(['observe_property',2,'duration']);command(['observe_property',3,'fullscreen']);command(['observe_property',4,'eof-reached']);command(['loadfile',media.url,'replace']);
  return {title:media.title};
 }
 ipcMain.handle('apaz:info',event=>{if(!trusted(event))throw Error('Accès refusé.');return {platform:process.platform==='darwin'?'mac':'windows',version:app.getVersion()};});
 ipcMain.handle('apaz:play',(event,item)=>{if(!trusted(event))throw Error('Accès refusé.');return play(item);});
 ipcMain.handle('apaz:close-player',event=>{if(!trusted(event))throw Error('Accès refusé.');launchVersion++;closePlayer();});
 app.whenReady().then(async()=>{try{
  if(process.platform==='darwin')storage=await startStorage(require('electron').safeStorage,secret);
  await backend();await session.defaultSession.clearCache();protocol.handle('apaz',async request=>{const url=new URL(request.url);if(url.hostname!=='player')return new Response(null,{status:403});const media=isMediaPath(url.pathname);try{const result=await localResponse(url.pathname+url.search,{method:request.method,headers:{'X-Apaz-Desktop':secret,...(request.headers.has('content-type')?{'Content-Type':request.headers.get('content-type')}:{})},body:['GET','HEAD'].includes(request.method)?undefined:await request.arrayBuffer()},media);const headers=new Headers(result.headers);if(!media)headers.set('Cache-Control','no-store');if(url.pathname.endsWith('.js'))headers.set('Content-Type','text/javascript');if(url.pathname.endsWith('.svg'))headers.set('Content-Type','image/svg+xml');if(url.pathname.endsWith('.css'))headers.set('Content-Type','text/css');return new Response(result.body,{status:result.status,headers});}catch{return Response.json({error:'Le service local est indisponible.'},{status:502});}});
  session.defaultSession.setPermissionRequestHandler((_web,_permission,callback)=>callback(false));
  const bounds=loadWindowBounds();
  mainWindow=new BrowserWindow({title:'ApazPlayer',width:bounds.width,height:bounds.height,...(bounds.x!==undefined?{x:bounds.x,y:bounds.y}:{}),minWidth:800,minHeight:600,backgroundColor:'#00050d',autoHideMenuBar:true,icon:join(root,'icon.png'),webPreferences:{preload:join(__dirname,'preload.cjs'),nodeIntegration:false,contextIsolation:true,sandbox:true}});
  if(bounds.maximized)mainWindow.maximize();
  mainWindow.on('close',()=>saveWindowBounds(mainWindow));
  mainWindow.setMenu(null);mainWindow.webContents.setWindowOpenHandler(()=>({action:'deny'}));mainWindow.webContents.on('will-navigate',(event,url)=>{if(!url.startsWith('apaz://player/'))event.preventDefault();});mainWindow.webContents.on('will-attach-webview',event=>event.preventDefault());
  await mainWindow.loadURL('apaz://player/');
 }catch{dialog.showErrorBox('ApazPlayer','Impossible de démarrer l’application. Réinstallez-la puis réessayez.');app.quit();}});
 app.on('window-all-closed',()=>app.quit());
 app.on('before-quit',()=>{quitting=true;closePlayer();service?.kill();storage?.close();});
}

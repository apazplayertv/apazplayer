const {app,BrowserWindow,ipcMain,session,dialog,protocol}=require('electron');
const {spawn}=require('node:child_process');
const {randomBytes}=require('node:crypto');
const {join}=require('node:path');
const net=require('node:net');
let mainWindow,playerWindow,service,mpv,socket,base='',secret=randomBytes(32).toString('hex'),current=null,lastPosition=0,completed=false,quitting=false;
protocol.registerSchemesAsPrivileged([{scheme:'apaz',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true,stream:true}}]);
const root=app.isPackaged?process.resourcesPath:join(__dirname,'runtime');
let activeRequests=0;const requestQueue=[];
async function localResponse(path,options){if(activeRequests>=4)await new Promise(resolve=>requestQueue.push(resolve));activeRequests++;try{const response=await fetch(base+path,options);return{status:response.status,headers:response.headers,body:await response.arrayBuffer()};}finally{activeRequests--;requestQueue.shift()?.();}}
app.setAppUserModelId('fr.apaz.player.windows');
if(process.env.APAZ_TEST_DATA)app.setPath('userData',process.env.APAZ_TEST_DATA);
if(!app.requestSingleInstanceLock())app.quit();
else {
 app.on('second-instance',()=>{(playerWindow||mainWindow)?.show();(playerWindow||mainWindow)?.focus();});
 const trusted=event=>event.sender===mainWindow?.webContents&&event.senderFrame?.url.startsWith('apaz://player/');
 const send=data=>{if(mainWindow&&!mainWindow.isDestroyed())mainWindow.webContents.send('apaz:progress',data);};
 const command=value=>{if(socket&&!socket.destroyed)socket.write(JSON.stringify({command:value})+'\n');};
 function closePlayer(){
  if(current||playerWindow)send({position:lastPosition,completed,closed:true});current=null;command(['quit']);socket?.destroy();socket=null;mpv?.kill();mpv=null;
  const window=playerWindow;playerWindow=null;if(window&&!window.isDestroyed())window.destroy();if(!quitting){mainWindow?.show();mainWindow?.focus();}
 }
 function backend(){return new Promise((resolve,reject)=>{
  service=spawn(join(root,'python','python.exe'),['-I',join(root,'backend','server.py'),'--port','0','--data-dir',join(app.getPath('userData'),'catalogue')],{windowsHide:true,env:{...process.env,APAZ_DESKTOP_TOKEN:secret},stdio:['ignore','pipe','pipe']});
  let out='';const timer=setTimeout(()=>reject(Error('Le service local ne démarre pas.')),20000);
  service.stdout.on('data',chunk=>{out+=chunk.toString();const match=out.match(/http:\/\/127\.0\.0\.1:(\d+)/);if(match){base=match[0];clearTimeout(timer);resolve();}});
  service.once('error',()=>{clearTimeout(timer);reject(Error('Le service local est introuvable.'));});service.once('exit',()=>{clearTimeout(timer);if(!base)reject(Error('Le service local s’est arrêté au démarrage.'));else if(!quitting){dialog.showErrorBox('ApazPlayer','Le service local s’est arrêté. Relancez l’application.');app.quit();}});
 });}
 async function request(path,body){const response=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json','X-Apaz-Desktop':secret},body:JSON.stringify(body)});const result=await response.json();if(!response.ok)throw Error(result.error||'Le contenu est indisponible.');return result;}
 async function play(item){
  if(!item||typeof item!=='object'||JSON.stringify(item).length>10000)throw Error('Contenu invalide.');
  closePlayer();const media=await request('/api/playback/resolve',item);current=item;lastPosition=Math.max(0,Number(item.position)||0);completed=false;
  const pipe='\\\\.\\pipe\\apaz-player-'+randomBytes(12).toString('hex');
  mpv=spawn(join(root,'mpv','mpv.exe'),['--no-config','--no-terminal','--idle=yes','--force-window=yes','--geometry=1280x720','--input-ipc-server='+pipe,'--input-conf='+join(root,'input.conf'),'--hwdec=auto-safe','--osc=yes','--cache=yes','--demuxer-max-bytes=64MiB','--demuxer-max-back-bytes=16MiB','--network-timeout=25','--title=ApazPlayer - '+media.title,'--force-media-title='+media.title,'--keep-open=yes'],{windowsHide:false,stdio:'ignore'});
  const process=mpv;mpv.once('error',()=>{dialog.showErrorBox('Lecteur ApazPlayer','Le moteur vidéo n’a pas pu démarrer.');closePlayer();});mpv.once('exit',()=>{if(mpv===process)closePlayer();});
  await new Promise((resolve,reject)=>{
   let attempts=0;
   function connect(){if(mpv!==process)return reject(Error('Lecture annulée.'));const candidate=net.createConnection(pipe);candidate.once('error',()=>{candidate.destroy();if(++attempts>80){closePlayer();reject(Error('Le lecteur ne répond pas.'));}else setTimeout(connect,100);});candidate.once('connect',()=>{socket=candidate;resolve();});}connect();
  });
  const resume=lastPosition;let pending='';socket.on('data',chunk=>{pending+=chunk.toString();let end;while((end=pending.indexOf('\n'))>=0){const line=pending.slice(0,end);pending=pending.slice(end+1);try{const data=JSON.parse(line);if(data.event==='file-loaded'&&!media.live&&resume>0)command(['seek',resume,'absolute']);if(data.event==='property-change'&&data.name==='fullscreen')send({fullscreen:Boolean(data.data)});if(data.event==='property-change'&&data.name==='time-pos'&&Number.isFinite(data.data)){lastPosition=data.data;send({position:lastPosition,closed:false});}if(data.event==='property-change'&&data.name==='duration'&&Number.isFinite(data.data))send({duration:data.data});if(data.event==='end-file'&&data.reason==='eof'){completed=true;send({position:0,completed:true});}if(data.event==='end-file'&&data.reason==='error')dialog.showErrorBox('Lecture indisponible','Le fournisseur n’a pas fourni de vidéo lisible. Vérifiez votre source et sa limite de connexions.');}catch{}}});
  command(['observe_property',1,'time-pos']);command(['observe_property',2,'duration']);command(['observe_property',3,'fullscreen']);command(['loadfile',media.url,'replace']);
  return {title:media.title};
 }
 ipcMain.handle('apaz:play',(event,item)=>{if(!trusted(event))throw Error('Accès refusé.');return play(item);});
 ipcMain.handle('apaz:close-player',event=>{if(!trusted(event))throw Error('Accès refusé.');closePlayer();});
 app.whenReady().then(async()=>{try{
  await backend();await session.defaultSession.clearCache();protocol.handle('apaz',async request=>{const url=new URL(request.url);if(url.hostname!=='player')return new Response(null,{status:403});try{const result=await localResponse(url.pathname+url.search,{method:request.method,headers:{'X-Apaz-Desktop':secret,...(request.headers.has('content-type')?{'Content-Type':request.headers.get('content-type')}:{})},body:['GET','HEAD'].includes(request.method)?undefined:await request.arrayBuffer()});const headers=new Headers(result.headers);headers.set('Cache-Control','no-store');if(url.pathname.endsWith('.js'))headers.set('Content-Type','text/javascript');if(url.pathname.endsWith('.svg'))headers.set('Content-Type','image/svg+xml');if(url.pathname.endsWith('.css'))headers.set('Content-Type','text/css');return new Response(result.body,{status:result.status,headers});}catch{return Response.json({error:'Le service local est indisponible.'},{status:502});}});
  session.defaultSession.setPermissionRequestHandler((_web,_permission,callback)=>callback(false));
  mainWindow=new BrowserWindow({title:'ApazPlayer',width:1440,height:920,minWidth:800,minHeight:600,backgroundColor:'#00050d',autoHideMenuBar:true,icon:join(root,'icon.png'),webPreferences:{preload:join(__dirname,'preload.cjs'),nodeIntegration:false,contextIsolation:true,sandbox:true}});
  mainWindow.setMenu(null);mainWindow.webContents.setWindowOpenHandler(()=>({action:'deny'}));mainWindow.webContents.on('will-navigate',(event,url)=>{if(!url.startsWith('apaz://player/'))event.preventDefault();});mainWindow.webContents.on('will-attach-webview',event=>event.preventDefault());
  await mainWindow.loadURL('apaz://player/');
 }catch{dialog.showErrorBox('ApazPlayer','Impossible de démarrer l’application. Réinstallez-la puis réessayez.');app.quit();}});
 app.on('window-all-closed',()=>app.quit());
 app.on('before-quit',()=>{quitting=true;closePlayer();service?.kill();});
}

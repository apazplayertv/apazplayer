/* Passerelle locale Samsung Tizen TV : API interne, télécommande et cycles de vie. */
(()=>{
 'use strict';
 document.documentElement.dataset.apazDevice='tv';
 document.documentElement.dataset.apazPlatform='tizen';
 if(!String.prototype.replaceAll)String.prototype.replaceAll=function(find,value){return this.split(find).join(value);};

 const originalFetch=window.fetch.bind(window);
 const repository=new window.ApazTizenRepo.Repository(null,window.ApazTizenRepo.createNetwork(originalFetch));

 function registerMediaKeys(){
  try{
   if(window.tizen&&window.tizen.tvinputdevice&&window.tizen.tvinputdevice.registerKeyBatch){
    window.tizen.tvinputdevice.registerKeyBatch(['MediaPlayPause','MediaPlay','MediaPause','MediaStop','MediaFastForward','MediaRewind']);
   }else if(window.tizen&&window.tizen.tvinputdevice&&window.tizen.tvinputdevice.registerKey){
    ['MediaPlayPause','MediaPlay','MediaPause','MediaStop','MediaFastForward','MediaRewind'].forEach(k=>{try{window.tizen.tvinputdevice.registerKey(k);}catch(e){}});
   }
  }catch(e){}
 }
 registerMediaKeys();

 window.fetch=(resource,options={})=>{
  const value=typeof resource==='string'?resource:resource.url;
  if(!value.startsWith('/api/'))return originalFetch(resource,options);
  let body;
  try{body=options.body?JSON.parse(options.body):{};}catch(e){return Promise.reject(new Error('Requête invalide.'));}
  const task=value==='/api/playback/resolve'
   ?repository.resolve(body,options.signal)
   :repository.call(value,options.method||'GET',body,options.signal);
  return task.then(
   data=>new Response(JSON.stringify(data),{status:200,headers:{'Content-Type':'application/json'}}),
   error=>{
    if(error&&error.name==='AbortError')throw error;
    return new Response(JSON.stringify({error:error&&error.message?error.message:'Erreur interne.',code:error&&error.code?error.code:'service'}),{status:400,headers:{'Content-Type':'application/json'}});
   }
  );
 };

 const keyboard=()=>Boolean(document.activeElement&&document.activeElement.matches&&document.activeElement.matches('input,textarea,select'));
 const isAVPlayAvailable=()=>Boolean(window.webapis&&window.webapis.avplay);

 window.ApazAndroid={
  info:()=>JSON.stringify({platform:'tizen',version:'0.1.1 · Samsung Tizen',television:true}),
  setTextEditing:value=>{if(!value&&document.activeElement&&document.activeElement.matches('input,textarea'))document.activeElement.blur();}
 };
 window.ApazTizen={
  repository,
  resolve:(payload,signal)=>repository.resolve(payload,signal),
  keyboard,
  isAVPlayAvailable,
  exit:()=>{try{if(window.tizen&&window.tizen.application)window.tizen.application.getCurrentApplication().exit();}catch(e){}}
 };

 const observer=new IntersectionObserver(entries=>{
  for(const entry of entries){
   if(!entry.isIntersecting)continue;
   const img=entry.target;observer.unobserve(img);
   const path=img.dataset.tizenImage.split('/');
   repository.posterUrl({source:path[3],kind:path[4],id:path[5]}).then(url=>{if(img.isConnected)img.src=url;},()=>{img.hidden=true;});
  }
 });

 function scanDom(){
  document.querySelectorAll('img[src^="/api/sources/"]').forEach(img=>{
   if(img.dataset.tizenImage)return;
   img.dataset.tizenImage=img.getAttribute('src');
   img.removeAttribute('src');
   observer.observe(img);
  });
  document.documentElement.dataset.tizenDialog=document.querySelector('dialog[open]')?'open':'closed';
 }
 new MutationObserver(scanDom).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});

 window.addEventListener('keydown',event=>{
  const back=event.keyCode===10009||event.key==='Escape';
  if(!back)return;
  if(keyboard()&&event.keyCode!==10009)return;
  event.preventDefault();event.stopImmediatePropagation();
  if(keyboard()&&document.activeElement)document.activeElement.blur();
  if(window.ApazPlayer&&window.ApazPlayer.isOpen()){window.ApazPlayer.back();return;}
  if(window.ApazTV&&window.ApazTV.back())return;
  const dialog=document.querySelector('dialog[open]');
  if(dialog){const close=dialog.querySelector('[data-action=close]');if(close)close.click();return;}
  const nav=document.querySelector('.nav-button[aria-current]');
  if(nav&&nav.dataset.id!=='accueil'){const home=document.querySelector('.nav-button[data-id=accueil]');if(home)home.click();return;}
  window.ApazTizen.exit();
 },true);
})();

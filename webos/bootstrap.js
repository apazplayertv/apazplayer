/* Aucun serveur HTTP : les requêtes passent par le bus local de la TV. */
(()=>{
 'use strict';
 document.documentElement.dataset.apazDevice='tv';
 document.documentElement.dataset.apazPlatform='webos';
 if(!String.prototype.replaceAll)String.prototype.replaceAll=function(find,value){return this.split(find).join(value);};
 const service='luna://fr.apaz.player.service';
 function call(method,parameters,signal){
  return new Promise((resolve,reject)=>{
   let request,settled=false;const finish=(error,data)=>{if(settled)return;settled=true;clearTimeout(timer);if(signal)signal.removeEventListener('abort',abort);if(error)reject(error);else resolve(data);};
   const abort=()=>{if(request)request.cancel();finish(new DOMException('Requête annulée','AbortError'));};
   const timer=setTimeout(()=>{if(request)request.cancel();const error=new Error('Le fournisseur met trop de temps à répondre. Réessayez.');error.code='timeout';finish(error);},115000);
   if(signal&&signal.aborted){abort();return;}if(signal)signal.addEventListener('abort',abort,{once:true});
   if(!window.webOS||!window.webOS.service){finish(new Error('Le service LG est indisponible. Ouvrez cette application sur la TV.'));return;}
   request=window.webOS.service.request(service,{method,parameters,onSuccess:result=>finish(null,result.data),onFailure:result=>{const error=new Error(result.errorText||'Le service local LG est indisponible.');error.code=result.errorCode||'service';finish(error);}});
  });
 }
 const original=window.fetch.bind(window);
 window.fetch=(resource,options={})=>{
  const value=typeof resource==='string'?resource:resource.url;
  if(!value.startsWith('/api/'))return original(resource,options);
  let body;try{body=JSON.parse(options.body||'{}');}catch{return Promise.reject(new Error('Requête invalide.'));}
  const method=value==='/api/playback/resolve'?'resolve':'request',parameters=method==='resolve'?body:{path:value,method:options.method||'GET',body};
  return call(method,parameters,options.signal).then(data=>new Response(JSON.stringify(data),{status:200,headers:{'Content-Type':'application/json'}}),error=>{if(error.name==='AbortError')throw error;return new Response(JSON.stringify({error:error.message,code:error.code}),{status:400,headers:{'Content-Type':'application/json'}});});
 };
 const keyboard=()=>Boolean(window.PalmSystem&&window.PalmSystem.isKeyboardVisible);
 window.ApazAndroid={info:()=>JSON.stringify({platform:'webos',version:'1.0.0 · LG webOS',television:true}),setTextEditing:value=>{if(!value&&document.activeElement.matches('input,textarea'))document.activeElement.blur();}};
 window.ApazWebOS={call,keyboard};
 let session;
 if(window.webOS&&window.webOS.service)session=window.webOS.service.request(service,{method:'session',subscribe:true,parameters:{subscribe:true},onSuccess:()=>{},onFailure:()=>{}});
 window.addEventListener('unload',()=>{if(session)session.cancel();});
 // Les images restent opaques à l'interface et ne déclenchent aucun relais PC.
 const observer=new IntersectionObserver(entries=>{for(const entry of entries){if(!entry.isIntersecting)continue;const img=entry.target;observer.unobserve(img);const path=img.dataset.webosImage.split('/');call('image',{source:path[3],kind:path[4],id:path[5]}).then(result=>{if(img.isConnected)img.src=result.data;},()=>{img.hidden=true;});}});
 function images(){document.querySelectorAll('img[src^="/api/sources/"]').forEach(img=>{if(img.dataset.webosImage)return;img.dataset.webosImage=img.getAttribute('src');img.removeAttribute('src');observer.observe(img);});document.documentElement.dataset.webosDialog=document.querySelector('dialog[open]')?'open':'closed';}
 new MutationObserver(images).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});
 const en=()=>window.ApazI18n&&window.ApazI18n.lang==='en';
 let netBanner=null,exitModal=null;
 function updateNetwork(){
  if(navigator.onLine===false){
   if(!netBanner){netBanner=document.createElement('div');netBanner.className='lg-offline';netBanner.setAttribute('role','alert');netBanner.textContent=en()?'Network connection lost. Check your Wi-Fi or Ethernet connection.':'Connexion réseau perdue. Vérifiez votre connexion Wi-Fi ou Ethernet.';document.body.append(netBanner);}
  }else if(netBanner){netBanner.remove();netBanner=null;}
 }
 window.addEventListener('offline',updateNetwork);
 window.addEventListener('online',updateNetwork);
 if(navigator.onLine===false)updateNetwork();
 function askExit(){
  if(exitModal){exitModal.remove();exitModal=null;return;}
  const origin=document.activeElement;
  exitModal=document.createElement('dialog');exitModal.className='lg-exit';exitModal.setAttribute('aria-label',en()?'Exit application':'Quitter l’application');
  const title=document.createElement('h2');title.textContent=en()?'Exit ApazPlayer?':'Quitter ApazPlayer ?';
  const row=document.createElement('div');row.className='lg-exit-actions';
  const stay=document.createElement('button');stay.type='button';stay.textContent=en()?'Cancel':'Annuler';
  const leave=document.createElement('button');leave.type='button';leave.textContent=en()?'Exit':'Quitter';
  const closeModal=()=>{if(!exitModal)return;exitModal.remove();exitModal=null;if(origin&&origin.isConnected)origin.focus();};
  stay.addEventListener('click',closeModal);
  leave.addEventListener('click',()=>{closeModal();if(window.webOS&&window.webOS.platformBack)window.webOS.platformBack();});
  exitModal.addEventListener('keydown',e=>{
   if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();e.stopImmediatePropagation();(document.activeElement===stay?leave:stay).focus();}
   else if(e.keyCode===461||e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();closeModal();}
  });
  row.append(stay,leave);exitModal.append(title,row);document.body.append(exitModal);exitModal.showModal();stay.focus();
 }
 window.addEventListener('keydown',event=>{
  const back=event.keyCode===461||event.key==='Escape';if(!back||keyboard())return;
  event.preventDefault();event.stopImmediatePropagation();
  if(exitModal){exitModal.querySelector('button').click();return;}
  if(window.ApazPlayer&&window.ApazPlayer.isOpen()){window.ApazPlayer.back();return;}
  if(window.ApazTV&&window.ApazTV.back())return;
  const dialog=document.querySelector('dialog[open]');
  if(dialog){const close=dialog.querySelector('[data-action=close]');if(close)close.click();return;}
  const nav=document.querySelector('.nav-button[aria-current]');if(nav&&nav.dataset.id!=='accueil'){document.querySelector('.nav-button[data-id=accueil]').click();return;}
  askExit();
 },true);
 document.addEventListener('mouseover',event=>{const target=event.target.closest('button[data-focus],.brand');if(target&&!(window.ApazPlayer&&window.ApazPlayer.isOpen()))target.focus({preventScroll:true});});
})();

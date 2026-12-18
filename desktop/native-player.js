(()=>{
 document.body.classList.remove('auth-pending','auth-locked');document.body.classList.add('auth-ready');document.getElementById('auth-gate')?.remove();
 let playing=null,version=0;
 window.ApazPlayer={
  async open(input){const task=++version;try{const item=await(window.ApazComfort?.series.prepare(input)||input);if(task!==version)return;const key='apaz-position:'+item.source+':'+item.kind+':'+item.id+':'+(item.episode||'');const position=item.restart||item.kind==='channels'?0:Number(localStorage.getItem(key))||0;playing={...item,key,duration:null,requestId:task};const media=await window.ApazDesktop.play({...item,position,requestId:task,preferences:window.ApazComfort?.preferences(),uiLanguage:window.ApazI18n?.lang||'fr'});if(task!==version)return;if(!playing)return;window.ApazExperience?.recordPlayback(item,media.title||item.name||item.title);window.ApazExperience?.updateProgress(item,position);}catch(e){if(task!==version)return;playing=null;if(window.ApazComfort)window.ApazComfort.playerError(e,input);else alert(e.message||'Lecture indisponible.');}},
  close:()=>window.ApazDesktop.close(),isOpen:()=>Boolean(playing)
 };
 window.ApazDesktop.onProgress(data=>{if(!playing||(data.requestId!==undefined&&data.requestId!==playing.requestId))return;const item=playing;if(data.trackSelection)window.ApazComfort?.trackPreference(data.trackSelection);if(data.duration!==undefined)item.duration=data.duration;if(data.position!==undefined&&item.kind!=='channels'){localStorage.setItem(item.key,String(data.completed?0:data.position));window.ApazExperience?.updateProgress(item,data.position,item.duration,Boolean(data.completed));}if(data.error)window.ApazComfort?.playerError({code:data.error},item);if(data.closed){window.ApazExperience?.refresh();playing=null;}if(data.nextRequested&&item.nextEpisode)window.ApazPlayer.open(item.nextEpisode);else if(data.nextRequested&&item.nextChannel)window.ApazPlayer.open(item.nextChannel);else if(data.prevRequested&&item.prevChannel)window.ApazPlayer.open(item.prevChannel);else if(data.lastRequested&&item.lastChannel)window.ApazPlayer.open(item.lastChannel);else if(data.ended)window.ApazComfort?.series.ended(item);});
 if(window.ApazDesktop?.onUpdateState){
  const style=document.createElement('style');
  style.textContent='#apaz-update-banner{position:fixed;right:20px;bottom:20px;z-index:9999;display:flex;align-items:center;gap:10px;padding:10px 16px;border-radius:999px;border:1px solid rgba(159,231,255,.35);background:rgba(7,20,38,.94);color:#edf7ff;font:600 13px/1.2 system-ui,sans-serif;box-shadow:0 10px 28px rgba(0,0,0,.45);backdrop-filter:blur(10px);cursor:pointer;transition:transform .15s,background .15s}#apaz-update-banner:hover,#apaz-update-banner:focus-visible{background:rgba(16,42,74,.98);transform:translateY(-1px);outline:2px solid #45b8ff;outline-offset:2px}#apaz-update-banner[disabled]{cursor:wait;opacity:.88}#apaz-update-banner .dot{width:8px;height:8px;border-radius:50%;background:#45b8ff;box-shadow:0 0 8px #45b8ff}#apaz-update-banner .cta{color:#9fe7ff;font-weight:700}#apaz-update-modal{position:fixed;inset:0;z-index:10000;display:flex;align-items:center;justify-content:center;background:rgba(0,5,13,.82);backdrop-filter:blur(8px);font-family:system-ui,sans-serif}#apaz-update-modal .card{width:min(440px,90vw);padding:26px 28px;border-radius:18px;border:1px solid rgba(69,184,255,.4);background:#071426;color:#edf7ff;box-shadow:0 24px 60px rgba(0,0,0,.6)}#apaz-update-modal h3{margin:0 0 8px;font-size:18px;font-weight:700}#apaz-update-modal p{margin:0 0 18px;font-size:14px;line-height:1.5;color:#a5c6e0}#apaz-update-modal .bar{height:6px;border-radius:999px;background:rgba(159,231,255,.16);overflow:hidden}#apaz-update-modal .bar>span{display:block;width:40%;height:100%;border-radius:999px;background:linear-gradient(90deg,#45b8ff,#9fe7ff);animation:apaz-indet 1.2s ease-in-out infinite}@keyframes apaz-indet{0%{transform:translateX(-100%)}100%{transform:translateX(300%)}}';
  document.head.appendChild(style);
  const UTXT={
   fr:{upd:'Mise à jour',cta:'Mettre à jour',dl:'Téléchargement',inst:'Installation en cours…',err:'Échec de la mise à jour',retry:'Réessayer',mTitle:v=>`Mise à jour d’ApazPlayer v${v}…`,mBody:'L’application va se fermer puis se relancer automatiquement dans quelques secondes. Merci de patienter…'},
   en:{upd:'Update',cta:'Update now',dl:'Downloading',inst:'Installing update…',err:'Update failed',retry:'Retry',mTitle:v=>`Updating ApazPlayer to v${v}…`,mBody:'The app will close and restart automatically in a few seconds. Please wait…'},
   es:{upd:'Actualización',cta:'Actualizar',dl:'Descargando',inst:'Instalando actualización…',err:'Error al actualizar',retry:'Reintentar',mTitle:v=>`Actualizando ApazPlayer a v${v}…`,mBody:'La aplicación se cerrará y volverá a abrirse automáticamente en unos segundos. Por favor, espera…'},
   pt:{upd:'Atualização',cta:'Atualizar',dl:'A transferir',inst:'A instalar atualização…',err:'Falha na atualização',retry:'Tentar novamente',mTitle:v=>`A atualizar o ApazPlayer para v${v}…`,mBody:'A aplicação vai fechar e reiniciar automaticamente dentro de alguns segundos. Aguarde…'},
   ar:{upd:'تحديث',cta:'تحديث الآن',dl:'جارٍ التحميل',inst:'جارٍ التثبيت…',err:'فشل التحديث',retry:'إعادة المحاولة',mTitle:v=>`جارٍ تحديث ApazPlayer إلى v${v}…`,mBody:'سيُغلق التطبيق ويعيد التشغيل تلقائياً خلال بضع ثوانٍ. يرجى الانتظار…'}
  };
  let banner=null,modal=null;
  function renderUpdate(state){
   if(!state||!['available','downloading','installing','error'].includes(state.status)){banner?.remove();banner=null;modal?.remove();modal=null;return;}
   if(!banner){
    banner=document.createElement('button');
    banner.id='apaz-update-banner';
    banner.type='button';
    banner.setAttribute('data-focus','');
    banner.addEventListener('click',()=>{if(!banner.disabled)window.ApazDesktop.installUpdate(window.ApazI18n?.lang||'fr');});
    document.body.appendChild(banner);
   }
   const lang=UTXT[window.ApazI18n?.lang]?window.ApazI18n.lang:'fr';
   const t=UTXT[lang];
   banner.disabled=state.status==='downloading'||state.status==='installing';
   if(state.status==='available'){modal?.remove();modal=null;banner.innerHTML=`<span class="dot" aria-hidden="true"></span><span>${t.upd} v${state.version}</span><span class="cta">${t.cta}</span>`;}
   else if(state.status==='downloading'){modal?.remove();modal=null;banner.innerHTML=`<span class="dot" aria-hidden="true"></span><span>${t.dl} v${state.version}… ${state.percent||0}%</span>`;}
   else if(state.status==='installing'){
    banner.innerHTML=`<span class="dot" aria-hidden="true"></span><span>${t.inst}</span>`;
    if(!modal){
     modal=document.createElement('div');
     modal.id='apaz-update-modal';
     modal.setAttribute('role','status');
     if(lang==='ar')modal.setAttribute('dir','rtl');
     modal.innerHTML=`<div class="card"><h3>${t.mTitle(state.version)}</h3><p>${t.mBody}</p><div class="bar"><span></span></div></div>`;
     document.body.appendChild(modal);
    }
   }
   else if(state.status==='error'){modal?.remove();modal=null;banner.innerHTML=`<span class="dot" aria-hidden="true"></span><span>${t.err}</span><span class="cta">${t.retry}</span>`;}
  }
  window.ApazDesktop.onUpdateState(renderUpdate);
 }
})();

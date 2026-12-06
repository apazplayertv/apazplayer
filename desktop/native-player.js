(()=>{
 document.body.classList.remove('auth-pending','auth-locked');document.body.classList.add('auth-ready');document.getElementById('auth-gate')?.remove();
 let playing=null,version=0;
 window.ApazPlayer={
  async open(input){const task=++version;try{const item=await(window.ApazComfort?.series.prepare(input)||input);if(task!==version)return;const key='apaz-position:'+item.source+':'+item.kind+':'+item.id+':'+(item.episode||'');const position=item.restart||item.kind==='channels'?0:Number(localStorage.getItem(key))||0;playing={...item,key,duration:null,requestId:task};const media=await window.ApazDesktop.play({...item,position,requestId:task,preferences:window.ApazComfort?.preferences(),uiLanguage:window.ApazI18n?.lang||'fr'});if(task!==version)return;if(!playing)return;window.ApazExperience?.recordPlayback(item,media.title||item.name||item.title);window.ApazExperience?.updateProgress(item,position);}catch(e){if(task!==version)return;playing=null;if(window.ApazComfort)window.ApazComfort.playerError(e,input);else alert(e.message||'Lecture indisponible.');}},
  close:()=>window.ApazDesktop.close(),isOpen:()=>Boolean(playing)
 };
 window.ApazDesktop.onProgress(data=>{if(!playing||(data.requestId!==undefined&&data.requestId!==playing.requestId))return;const item=playing;if(data.trackSelection)window.ApazComfort?.trackPreference(data.trackSelection);if(data.duration!==undefined)item.duration=data.duration;if(data.position!==undefined&&item.kind!=='channels'){localStorage.setItem(item.key,String(data.completed?0:data.position));window.ApazExperience?.updateProgress(item,data.position,item.duration,Boolean(data.completed));}if(data.error)window.ApazComfort?.playerError({code:data.error},item);if(data.closed){window.ApazExperience?.refresh();playing=null;}if(data.nextRequested&&item.nextEpisode)window.ApazPlayer.open(item.nextEpisode);else if(data.ended)window.ApazComfort?.series.ended(item);});
 if(window.ApazDesktop?.onUpdateState){
  const style=document.createElement('style');
  style.textContent='#apaz-update-banner{position:fixed;right:20px;bottom:20px;z-index:9999;display:flex;align-items:center;gap:10px;padding:10px 16px;border-radius:999px;border:1px solid rgba(159,231,255,.35);background:rgba(7,20,38,.94);color:#edf7ff;font:600 13px/1.2 system-ui,sans-serif;box-shadow:0 10px 28px rgba(0,0,0,.45);backdrop-filter:blur(10px);cursor:pointer;transition:transform .15s,background .15s}#apaz-update-banner:hover,#apaz-update-banner:focus-visible{background:rgba(16,42,74,.98);transform:translateY(-1px);outline:2px solid #45b8ff;outline-offset:2px}#apaz-update-banner[disabled]{cursor:wait;opacity:.88}#apaz-update-banner .dot{width:8px;height:8px;border-radius:50%;background:#45b8ff;box-shadow:0 0 8px #45b8ff}#apaz-update-banner .cta{color:#9fe7ff;font-weight:700}';
  document.head.appendChild(style);
  let banner=null;
  function renderUpdate(state){
   if(!state||!['available','downloading','installing','error'].includes(state.status)){banner?.remove();banner=null;return;}
   if(!banner){
    banner=document.createElement('button');
    banner.id='apaz-update-banner';
    banner.type='button';
    banner.setAttribute('data-focus','');
    banner.addEventListener('click',()=>{if(!banner.disabled)window.ApazDesktop.installUpdate();});
    document.body.appendChild(banner);
   }
   const en=window.ApazI18n?.lang==='en';
   banner.disabled=state.status==='downloading'||state.status==='installing';
   if(state.status==='available')banner.innerHTML=`<span class="dot" aria-hidden="true"></span><span>${en?'Update':'Mise à jour'} v${state.version}</span><span class="cta">${en?'Update now':'Mettre à jour'}</span>`;
   else if(state.status==='downloading')banner.innerHTML=`<span class="dot" aria-hidden="true"></span><span>${en?'Downloading':'Téléchargement'} v${state.version}… ${state.percent||0}%</span>`;
   else if(state.status==='installing')banner.innerHTML=`<span class="dot" aria-hidden="true"></span><span>${en?'Installing update…':'Installation en cours…'}</span>`;
   else if(state.status==='error')banner.innerHTML=`<span class="dot" aria-hidden="true"></span><span>${en?'Update failed':'Échec de la mise à jour'}</span><span class="cta">${en?'Retry':'Réessayer'}</span>`;
  }
  window.ApazDesktop.onUpdateState(renderUpdate);
 }
})();

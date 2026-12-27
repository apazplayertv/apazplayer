/* Pont local vers Android : aucun appel au service du PC. */
(() => {
  'use strict';
  let deviceInfo={};
  try{deviceInfo=JSON.parse(window.ApazAndroid.info());document.documentElement.dataset.apazDevice=deviceInfo.television?'tv':'phone';}catch{/* Le mode tactile reste la valeur par défaut. */}
  const pending=new Map();let sequence=0;
  window.__apazReply=(id,status,body)=>{const request=pending.get(id);if(!request)return;pending.delete(id);clearTimeout(request.timer);request.cleanup();request.resolve(new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}}));};
  const original=window.fetch.bind(window);
  window.fetch=(resource,options={})=>{
    const url=new URL(typeof resource==='string'?resource:resource.url,location.href);
    if(url.origin!==location.origin||!url.pathname.startsWith('/api/'))return original(resource,options);
    return new Promise((resolve,reject)=>{
      const id=String(++sequence),signal=options.signal;
      const abort=()=>{clearTimeout(pending.get(id)?.timer);pending.delete(id);signal?.removeEventListener('abort',abort);reject(new DOMException('Requête annulée','AbortError'));};
      if(signal?.aborted){abort();return;}
      const timer=setTimeout(()=>{pending.delete(id);signal?.removeEventListener('abort',abort);reject(new Error('Le fournisseur met trop de temps à répondre. Réessayez.'));},120000);
      pending.set(id,{resolve,reject,timer,cleanup:()=>signal?.removeEventListener('abort',abort)});signal?.addEventListener('abort',abort,{once:true});
      window.ApazAndroid.call(id,url.pathname+url.search,options.method||'GET',String(options.body||'{}'));
    });
  };

  // Vérification automatique des mises à jour APK (hors Google Play)
  if(window.ApazAndroid?.checkUpdate&&deviceInfo.canSelfUpdate&&!deviceInfo.playStore){
    const showUpdateBanner=(info)=>{
      if(!info?.available||!info?.url||document.getElementById('apaz-android-update-banner'))return;
      const bar=document.createElement('div');
      bar.id='apaz-android-update-banner';
      bar.setAttribute('role','status');
      bar.style.cssText='position:fixed;left:16px;right:16px;bottom:16px;z-index:99999;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding:12px 16px;border-radius:16px;background:rgba(9,16,32,0.96);border:1px solid rgba(125,237,229,0.35);color:#fff;font-family:system-ui,-apple-system,sans-serif;box-shadow:0 16px 40px rgba(0,0,0,0.45);backdrop-filter:blur(12px)';
      const text=document.createElement('div');
      text.style.cssText='font-size:13px;line-height:1.35';
      text.textContent=`Mise à jour disponible : v${info.version} (actuelle : v${info.currentVersion})`;
      const actions=document.createElement('div');
      actions.style.cssText='display:flex;gap:8px;align-items:center';
      const btn=document.createElement('button');
      btn.type='button';
      btn.dataset.focus='';
      btn.textContent='Mettre à jour';
      btn.style.cssText='padding:8px 14px;border-radius:999px;border:0;background:#7dede5;color:#06111f;font-weight:700;font-size:12px;cursor:pointer';
      const close=document.createElement('button');
      close.type='button';
      close.dataset.focus='';
      close.textContent='Plus tard';
      close.style.cssText='padding:8px 12px;border-radius:999px;border:1px solid rgba(255,255,255,0.2);background:transparent;color:#cbd5e1;font-size:12px;cursor:pointer';
      close.onclick=()=>bar.remove();
      btn.onclick=()=>{
        btn.disabled=true;
        btn.textContent='Téléchargement…';
        try{window.ApazAndroid.installUpdate(info.url);}catch{btn.disabled=false;btn.textContent='Réessayer';}
      };
      actions.append(btn,close);
      bar.append(text,actions);
      document.body.appendChild(bar);
      window.__apazUpdateProgress=(state,progress,message)=>{
        if(state==='downloading')text.textContent=`Téléchargement de la mise à jour… ${Math.max(0,Math.min(100,Number(progress)||0))}%`;
        else if(state==='error'||state==='permission'){
          text.textContent=message||'Impossible d’installer la mise à jour.';
          btn.disabled=false;
          btn.textContent='Réessayer';
        }else if(message){
          text.textContent=message;
        }
      };
    };
    window.__apazUpdateResult=showUpdateBanner;
    window.setTimeout(()=>{try{window.ApazAndroid.checkUpdate();}catch{}},4000);
  }
})();

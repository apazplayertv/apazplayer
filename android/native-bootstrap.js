/* Pont local vers Android : aucun appel au service du PC. */
(() => {
  'use strict';
  try{const info=JSON.parse(window.ApazAndroid.info());document.documentElement.dataset.apazDevice=info.television?'tv':'phone';}catch{/* Le mode tactile reste la valeur par défaut. */}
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
})();

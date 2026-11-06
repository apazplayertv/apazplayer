(()=>{
 document.body.classList.remove('auth-pending','auth-locked');document.body.classList.add('auth-ready');document.getElementById('auth-gate')?.remove();
 window.ApazAuth={name:()=> 'Cet ordinateur',initials:()=> 'AP',decorate:()=>{}};
 let playing=null;
 window.ApazPlayer={
  async open(item){try{const key='apaz-position:'+item.source+':'+item.kind+':'+item.id+':'+(item.episode||'');const position=item.kind==='channels'?0:Number(localStorage.getItem(key))||0;await window.ApazDesktop.play({...item,position});playing={...item,key};window.ApazExperience?.recordPlayback(item,item.name||item.title||'Contenu');}catch(e){alert(e.message||'Impossible de lancer la lecture.');}},
  close:()=>window.ApazDesktop.close(),isOpen:()=>Boolean(playing)
 };
 window.ApazDesktop.onProgress(data=>{if(!playing)return;if(data.position!==undefined&&playing.kind!=='channels')localStorage.setItem(playing.key,String(data.completed?0:data.position));if(data.closed)playing=null;});
 document.addEventListener('click',event=>{const account=event.target.closest('[data-action="account"]');if(!account)return;event.stopImmediatePropagation();const dialog=document.getElementById('dialog');dialog.innerHTML='<div class="dialog-body"><h2 id="dialog-title">ApazPlayer Windows</h2><p>Vos sources, favoris et reprises sont conservés sur cet ordinateur. Aucun compte ApazPlayer n’est nécessaire.</p><button class="primary" data-action="close" data-focus>Fermer</button></div>';dialog.showModal();},true);
})();

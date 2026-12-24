/* Le menu suit l'intention de défilement, sans déplacer le contenu. */
(() => {
  'use strict';
  const root=document.documentElement,menu=document.querySelector('.sidebar');
  if(!menu)return;
  let previous=window.scrollY,direction=0,travel=0,frame=0,keyboardUntil=0;
  const show=()=>{root.classList.remove('menu-away');travel=0;};
  function update(){
    frame=0;
    const maximum=Math.max(0,document.documentElement.scrollHeight-window.innerHeight);
    const current=Math.max(0,Math.min(window.scrollY,maximum));
    const delta=current-previous;previous=current;
    if(current<40||document.querySelector('dialog[open]')||performance.now()<keyboardUntil){show();return;}
    if(Math.abs(delta)<1)return;
    const next=Math.sign(delta);
    if(next!==direction){direction=next;travel=0;}
    travel+=Math.abs(delta);
    if(direction>0&&travel>=28)root.classList.add('menu-away');
    else if(direction<0&&travel>=12)show();
  }
  window.addEventListener('scroll',()=>{if(!frame)frame=requestAnimationFrame(update);},{passive:true});
  window.addEventListener('resize',()=>{previous=window.scrollY;show();},{passive:true});
  document.addEventListener('keydown',event=>{
    if(['Tab','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Escape'].includes(event.key)){
      keyboardUntil=performance.now()+1000;show();
    }
  },true);
  for(const name of ['pointerdown','touchstart','wheel'])document.addEventListener(name,()=>{keyboardUntil=0;},{passive:true});
  menu.addEventListener('focusin',show);
  document.addEventListener('click',event=>{if(event.target.closest('[data-action="page"],.brand'))show();});
})();

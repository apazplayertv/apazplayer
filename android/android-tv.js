/* Navigation spatiale réservée aux TV ; les formulaires gardent un mode de saisie explicite. */
(()=>{
 'use strict';
 if(document.documentElement.dataset.apazDevice!=='tv')return;
 let editing=null,selection=null,origin=null,lastFocus=null,lastDialog=null,dialogUserNavigated=false,frame=0;
 const TEXT_INPUT='input:not([type=checkbox]):not([type=radio]):not([type=file]),textarea';
 const CLOSE_BTN='[data-action=close],.close-button,[aria-label="Fermer"],[aria-label="Fermer la fiche"],[aria-label="Close"]';
 const PRIMARY_BTN='.primary,[data-library=play],[data-action=play],[data-action=resume],[data-action=retry]';
 const root=()=>selection?.open?selection:document.getElementById('apaz-who-overlay')||document.querySelector('dialog[open]')||document;
 const visible=el=>el&&el.isConnected&&!el.disabled&&!el.hidden&&el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden';
 const targets=()=>[...root().querySelectorAll('[data-focus],.brand')].filter(visible);
 function lockInputs(){
  for(const el of document.querySelectorAll(TEXT_INPUT)){
   if(el===editing||(editing?.id&&el.id===editing.id))continue;
   if(!el.readOnly){el.readOnly=true;el.dataset.tvLocked='1';}
  }
 }
 function focus(el){if(!visible(el))return;el.focus({preventScroll:true});el.scrollIntoView({block:'nearest',inline:el.closest('.content-rail,.live-rail')?'center':'nearest',behavior:'instant'});document.documentElement.classList.remove('menu-away');}
 function preferredDialogTarget(list){
  return list.find(el=>el.matches('.pin-key'))
   ||list.find(el=>el.matches(PRIMARY_BTN))
   ||list.find(el=>!el.matches(CLOSE_BTN))
   ||list[0];
 }
 function restoreFocus(){
  lockInputs();
  if(window.ApazPlayer?.isOpen())return;
  if(editing){
   if(!editing.isConnected&&editing.id){
    const same=document.getElementById(editing.id);
    if(same){same.readOnly=false;editing=same;same.focus({preventScroll:true});try{same.setSelectionRange(same.value.length,same.value.length);}catch{}}
   }
   if(editing.isConnected)return;
   editing=null;document.documentElement.classList.remove('tv-editing');window.ApazAndroid?.setTextEditing?.(false);
  }
  const activeDialog=document.getElementById('apaz-who-overlay')||document.querySelector('dialog[open]')||null;
  const dialogJustOpened=activeDialog&&activeDialog!==lastDialog;
  if(activeDialog!==lastDialog){lastDialog=activeDialog;dialogUserNavigated=false;}
  const list=targets();
  if(!list.length)return;
  if(dialogJustOpened){
   focus(preferredDialogTarget(list));
   return;
  }
  if(activeDialog&&activeDialog.id==='apaz-who-overlay'){
   const pick=list.find(el=>el.matches('[data-who-pick]'));
   if(pick&&!list.includes(document.activeElement))focus(pick);
   return;
  }
  if(activeDialog&&!dialogUserNavigated){
   const preferred=preferredDialogTarget(list);
   if(preferred&&!preferred.matches(CLOSE_BTN)&&(document.activeElement?.matches(CLOSE_BTN)||!list.includes(document.activeElement))){
    focus(preferred);
    return;
   }
  }
  if(visible(document.activeElement)&&list.includes(document.activeElement))return;
  if(activeDialog){
   focus(preferredDialogTarget(list));
   return;
  }
  const restored=lastFocus&&list.find(el=>el.id&&el.id===lastFocus.id||el.tagName===lastFocus.tag&&Object.entries(lastFocus.data).every(([k,v])=>el.dataset[k]===v)&&Object.keys(lastFocus.data).length>0);
  focus(restored||list.find(el=>el.matches('.nav-button[aria-current]'))||list[0]);
 }
 function endEdit(){if(!editing)return false;const previous=editing;editing=null;if(previous.dataset.tvLocked==='1')previous.readOnly=true;document.documentElement.classList.remove('tv-editing');window.ApazAndroid?.setTextEditing?.(false);if(previous.isConnected){previous.dispatchEvent(new Event('apaz:tv-commit',{bubbles:true}));focus(previous);}return true;}
 function closeOptions(){if(!selection)return;const previous=origin;selection.close();selection.remove();selection=null;origin=null;focus(previous);}
 function options(select){
  if(!select.options.length)return;
  origin=select;selection=document.createElement('dialog');selection.className='tv-options';selection.setAttribute('aria-label',select.closest('label')?.querySelector('span')?.textContent||'Choisir une option');
  const heading=document.createElement('h2');heading.textContent=selection.getAttribute('aria-label');selection.append(heading);
  const close=document.createElement('button');close.textContent='Retour';close.dataset.focus='';close.addEventListener('click',closeOptions);selection.append(close);
  for(const option of select.options){const button=document.createElement('button');button.type='button';button.dataset.focus='';button.disabled=option.disabled;button.textContent=(option.selected?'✓ ':'')+option.textContent;button.setAttribute('aria-pressed',String(option.selected));button.addEventListener('click',()=>{select.value=option.value;closeOptions();select.dispatchEvent(new Event('change',{bubbles:true}));});selection.append(button);}
  selection.addEventListener('cancel',event=>{event.preventDefault();closeOptions();});document.body.append(selection);selection.showModal();focus(selection.querySelector('[aria-pressed=true]')||close);
 }
 function gridMove(current,dir){
  if(dir==='ArrowRight'&&current.matches('.live-cat-btn')){
   const firstItem=document.querySelector('#content .live-main .library-card[data-focus],#content .live-main .imported-channel[data-focus],#content .live-main [data-focus]');
   if(visible(firstItem)){focus(firstItem);return true;}
  }
  const grid=current.closest('.library-grid');
  if(!grid)return false;
  const items=[...grid.querySelectorAll('.library-card[data-focus]')].filter(visible);
  const idx=items.indexOf(current);
  if(idx<0||items.length<2)return false;
  const firstTop=items[0].getBoundingClientRect().top;
  let cols=1;
  while(cols<items.length&&Math.abs(items[cols].getBoundingClientRect().top-firstTop)<12)cols++;
  if(dir==='ArrowLeft'){
   if(idx%cols>0){focus(items[idx-1]);return true;}
   const catBtn=document.querySelector('#content .live-cats-panel .live-cat-btn.is-active[data-focus],#content .live-cats-panel .live-cat-btn[data-focus]');
   if(visible(catBtn)){focus(catBtn);return true;}
   return false;
  }
  if(dir==='ArrowRight'){if(idx%cols<cols-1&&idx+1<items.length){focus(items[idx+1]);return true;}return false;}
  if(dir==='ArrowUp'){if(idx>=cols){focus(items[idx-cols]);return true;}return false;}
  if(dir==='ArrowDown'){if(idx+cols<items.length){focus(items[idx+cols]);return true;}return false;}
  return false;
 }
 function key(key){
  if(window.ApazPlayer?.isOpen())return false;
  if(editing){if(key==='Enter'||key==='Escape')return endEdit();return false;}
  if(key==='Escape')return back();
  const list=targets(),current=document.activeElement;
  if(!list.includes(current)){restoreFocus();return true;}
  if(key==='Enter'){
   if(current.matches('select'))options(current);
   else if(current.matches(TEXT_INPUT)){current.readOnly=false;editing=current;document.documentElement.classList.add('tv-editing');current.focus({preventScroll:true});try{current.setSelectionRange(current.value.length,current.value.length);}catch{}window.ApazAndroid?.setTextEditing?.(true);}
   else current.click();
   return true;
  }
  if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(key))return false;
  if(root()!==document)dialogUserNavigated=true;
  if(root()===document&&gridMove(current,key))return true;
  const horizontal=key==='ArrowLeft'||key==='ArrowRight',positive=key==='ArrowRight'||key==='ArrowDown';
  if(current.closest('#navigation')&&key==='ArrowDown'&&root()===document){
   const contentTarget=document.querySelector('#content .live-cat-btn.is-active[data-focus],#content .live-cat-btn[data-focus],#content .feature-hero .primary[data-focus],#content .library-card[data-focus],#content .stream-card[data-focus],#content [data-focus]');
   focus(contentTarget);return true;
  }
  const a=current.getBoundingClientRect();let best=null,score=Infinity;
  for(const item of list){if(item===current)continue;const b=item.getBoundingClientRect();const dx=b.x+b.width/2-a.x-a.width/2,dy=b.y+b.height/2-a.y-a.height/2,main=horizontal?dx:dy,cross=Math.abs(horizontal?dy:dx);
   if((positive?main:-main)<4)continue;
   const overlap=horizontal?Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top):Math.min(a.right,b.right)-Math.max(a.left,b.left);
   const candidate=Math.abs(main)+cross*2.5+(overlap>0?0:10000);
   if(candidate<score){score=candidate;best=item;}
  }
  focus(best);return true;
 }
 function back(){if(endEdit())return true;if(selection){closeOptions();return true;}const who=document.getElementById('apaz-who-overlay');if(who){if(who.dataset.mandatory!=='1')who.remove();return true;}return false;}
 function focusTop(preserveScroll=false){
  lastFocus=null;
  if(!preserveScroll){
   try{window.scrollTo({top:0,left:0,behavior:'instant'});}catch{window.scrollTo(0,0);}
   if(document.documentElement)document.documentElement.scrollTop=0;
   if(document.body)document.body.scrollTop=0;
  }
  const first=document.querySelector('#content .library-card[data-focus],#content .imported-channel[data-focus],#content .stream-card[data-focus],#content [data-focus]');
  if(first&&visible(first)){first.focus({preventScroll:true});}
 }
 document.addEventListener('focusin',event=>{if(event.target.matches('[data-focus],.brand'))lastFocus={id:event.target.id,tag:event.target.tagName,data:{...event.target.dataset}};});
 document.addEventListener('keydown',event=>{if(event.repeat&&event.key==='Enter'){event.preventDefault();event.stopImmediatePropagation();return;}if(key(event.key)){event.preventDefault();event.stopImmediatePropagation();}},true);
 document.addEventListener('pointerdown',()=>endEdit());
 new MutationObserver(()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;restoreFocus();});}).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});
 const hint=document.createElement('p');hint.className='tv-remote-hint';hint.textContent='↑ ↓ ← → Naviguer · OK Choisir / saisir · Retour Revenir';document.querySelector('footer')?.append(hint);
 window.ApazTV={key,back,endEdit,restoreFocus,focusTop};restoreFocus();
})();

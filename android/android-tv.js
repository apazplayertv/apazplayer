/* Navigation spatiale réservée aux TV ; les formulaires gardent un mode de saisie explicite. */
(()=>{
 'use strict';
 if(document.documentElement.dataset.apazDevice!=='tv')return;
 let editing=null,selection=null,origin=null,lastFocus=null,frame=0;
 const root=()=>selection?.open?selection:document.querySelector('dialog[open]')||document;
 const visible=el=>el&&el.isConnected&&!el.disabled&&!el.hidden&&el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden';
 const targets=()=>[...root().querySelectorAll('[data-focus],.brand')].filter(visible);
 function focus(el){if(!visible(el))return;el.focus({preventScroll:true});el.scrollIntoView({block:'nearest',inline:el.closest('.content-rail,.live-rail')?'center':'nearest',behavior:'instant'});document.documentElement.classList.remove('menu-away');}
 function restoreFocus(){
  if(window.ApazPlayer?.isOpen()||visible(document.activeElement)&&targets().includes(document.activeElement))return;
  const list=targets();const restored=lastFocus&&list.find(el=>el.id&&el.id===lastFocus.id||el.tagName===lastFocus.tag&&Object.entries(lastFocus.data).every(([k,v])=>el.dataset[k]===v)&&Object.keys(lastFocus.data).length>0);
  focus(restored||list.find(el=>el.matches('.nav-button[aria-current]'))||list[0]);
 }
 function endEdit(){if(!editing)return false;const previous=editing;editing=null;document.documentElement.classList.remove('tv-editing');window.ApazAndroid?.setTextEditing?.(false);focus(previous);return true;}
 function closeOptions(){if(!selection)return;const previous=origin;selection.close();selection.remove();selection=null;origin=null;focus(previous);}
 function options(select){
  if(!select.options.length)return;
  origin=select;selection=document.createElement('dialog');selection.className='tv-options';selection.setAttribute('aria-label',select.closest('label')?.querySelector('span')?.textContent||'Choisir une option');
  const heading=document.createElement('h2');heading.textContent=selection.getAttribute('aria-label');selection.append(heading);
  const close=document.createElement('button');close.textContent='Retour';close.dataset.focus='';close.addEventListener('click',closeOptions);selection.append(close);
  for(const option of select.options){const button=document.createElement('button');button.type='button';button.dataset.focus='';button.disabled=option.disabled;button.textContent=(option.selected?'✓ ':'')+option.textContent;button.setAttribute('aria-pressed',String(option.selected));button.addEventListener('click',()=>{select.value=option.value;closeOptions();select.dispatchEvent(new Event('change',{bubbles:true}));});selection.append(button);}
  selection.addEventListener('cancel',event=>{event.preventDefault();closeOptions();});document.body.append(selection);selection.showModal();focus(selection.querySelector('[aria-pressed=true]')||close);
 }
 function key(key){
  if(window.ApazPlayer?.isOpen())return false;
  if(editing){if(key==='Enter'||key==='Escape')return endEdit();return false;}
  if(key==='Escape')return back();
  const list=targets(),current=document.activeElement;
  if(!list.includes(current)){restoreFocus();return true;}
  if(key==='Enter'){
   if(current.matches('select'))options(current);
   else if(current.matches('input:not([type=checkbox]):not([type=radio]):not([type=file]),textarea')){editing=current;document.documentElement.classList.add('tv-editing');window.ApazAndroid?.setTextEditing?.(true);}
   else current.click();
   return true;
  }
  if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(key))return false;
  const horizontal=key==='ArrowLeft'||key==='ArrowRight',positive=key==='ArrowRight'||key==='ArrowDown';
  if(current.closest('#navigation')&&key==='ArrowDown'&&root()===document){focus(document.querySelector('#content [data-focus]'));return true;}
  const a=current.getBoundingClientRect();let best=null,score=Infinity;
  for(const item of list){if(item===current)continue;const b=item.getBoundingClientRect();const dx=b.x+b.width/2-a.x-a.width/2,dy=b.y+b.height/2-a.y-a.height/2,main=horizontal?dx:dy,cross=Math.abs(horizontal?dy:dx);
   if((positive?main:-main)<4)continue;
   const overlap=horizontal?Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top):Math.min(a.right,b.right)-Math.max(a.left,b.left);
   const candidate=Math.abs(main)+cross*2.5+(overlap>0?0:10000);
   if(candidate<score){score=candidate;best=item;}
  }
  focus(best);return true;
 }
 function back(){if(endEdit())return true;if(selection){closeOptions();return true;}return false;}
 document.addEventListener('focusin',event=>{if(event.target.matches('[data-focus],.brand'))lastFocus={id:event.target.id,tag:event.target.tagName,data:{...event.target.dataset}};});
 document.addEventListener('keydown',event=>{if(event.repeat&&event.key==='Enter'){event.preventDefault();event.stopImmediatePropagation();return;}if(key(event.key)){event.preventDefault();event.stopImmediatePropagation();}},true);
 document.addEventListener('pointerdown',()=>endEdit());
 new MutationObserver(()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;restoreFocus();});}).observe(document.body,{childList:true,subtree:true});
 const hint=document.createElement('p');hint.className='tv-remote-hint';hint.textContent='↑ ↓ ← → Naviguer · OK Choisir / saisir · Retour Revenir';document.querySelector('footer')?.append(hint);
 window.ApazTV={key,back,endEdit,restoreFocus};restoreFocus();
})();

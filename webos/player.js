/* Lecture HTML5 pilotée par le moteur multimédia webOS, sans transcodage distant. */
(()=>{
 'use strict';
 let panel=null,video=null,item=null,generation=0,hideTimer,progressTimer,origin,recorded=false,selection=null,buttons=[],controls,bufferTimer;
 const clock=value=>{const seconds=Math.max(0,Math.floor(value||0));return (seconds>=3600?Math.floor(seconds/3600)+':':'')+String(Math.floor(seconds/60)%60).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');};
 const positionKey=p=>'apaz-position:'+p.source+':'+p.kind+':'+p.id+':'+(p.episode||'');
 function save(completed){if(!video||!item||item.kind==='channels')return;completed=Boolean(completed||video.ended);const position=completed?0:Math.max(0,video.currentTime||0),duration=Number.isFinite(video.duration)?video.duration:0;try{localStorage.setItem(positionKey(item),String(position));}catch{}window.ApazExperience?.updateProgress(item,position,duration,Boolean(completed));}
 function status(message){const node=panel?.querySelector('.lg-status');if(node){node.textContent=message;node.hidden=!message;}}
 function show(){if(!panel)return;controls.hidden=false;clearTimeout(hideTimer);if(video&&!video.paused&&!selection)hideTimer=setTimeout(hide,3500);}
 function hide(){if(!panel||selection)return;controls.hidden=true;video.focus();}
 function close(){generation++;clearTimeout(hideTimer);clearTimeout(bufferTimer);clearInterval(progressTimer);save(false);if(video){video.pause();video.removeAttribute('src');video.load();}panel?.remove();panel=null;video=null;selection=null;document.documentElement.classList.remove('lg-playing');window.ApazExperience?.refresh();if(origin?.isConnected)origin.focus();window.ApazTV?.restoreFocus();}
 function back(){if(selection){selection.remove();selection=null;show();return;}if(!controls.hidden){hide();return;}close();}
 function seek(delta){if(!video||item.kind==='channels'||!Number.isFinite(video.duration))return;video.currentTime=Math.max(0,Math.min(video.duration,video.currentTime+delta));show();}
 function toggle(){if(!video)return;if(video.paused)video.play().catch(()=>status('Appuyez sur Lecture pour démarrer.'));else video.pause();show();}
 function button(label,action){const node=document.createElement('button');node.type='button';node.textContent=label;node.addEventListener('click',()=>{action();show();});node.addEventListener('focus',show);buttons.push(node);return node;}
 function choose(type){
  selection?.remove();selection=document.createElement('section');selection.className='lg-tracks';selection.setAttribute('role','dialog');selection.setAttribute('aria-label',type==='audio'?'Audio':'Sous-titres');
  const list=type==='audio'?video.audioTracks:video.textTracks,rows=[];
  const add=(label,action)=>{const node=document.createElement('button');node.textContent=label;node.addEventListener('click',()=>{action();selection.remove();selection=null;show();buttons.find(b=>b.textContent===(type==='audio'?'Audio':'Sous-titres'))?.focus();});selection.append(node);rows.push(node);};
  add('Retour',()=>{});
  if(type==='sub')add('Désactivés',()=>{if(list)for(let i=0;i<list.length;i++)list[i].mode='disabled';window.ApazComfort?.trackPreference({type:'sub',enabled:false});});
  if(list&&list.length)for(let i=0;i<list.length;i++){const track=list[i];add(track.label||track.language||'Piste '+(i+1),()=>{for(let j=0;j<list.length;j++){if(type==='audio')list[j].enabled=j===i;else list[j].mode=j===i?'showing':'disabled';}window.ApazComfort?.trackPreference({type,language:track.language,enabled:true});});}
  else{const note=document.createElement('p');note.textContent='Aucune piste supplémentaire exposée par ce flux sur la TV.';selection.append(note);}
  panel.append(selection);rows[0].focus();clearTimeout(hideTimer);
 }
 function trackPreferences(){const prefs=window.ApazComfort?.preferences();if(!prefs||!video)return;const iso=value=>({fra:'fr',fre:'fr',eng:'en',spa:'es',deu:'de',ger:'de',ita:'it',por:'pt',ara:'ar'})[value]||value;for(const [type,language] of [['audio',prefs.audioLanguage],['sub',prefs.subtitleLanguage]]){const list=type==='audio'?video.audioTracks:video.textTracks;if(!list||language==='auto')continue;let selected=-1;for(let i=0;i<list.length;i++)if(iso(list[i].language)===language&&selected<0)selected=i;if(type==='audio'&&selected<0)continue;for(let i=0;i<list.length;i++){if(type==='audio')list[i].enabled=i===selected;else list[i].mode=language!=='off'&&i===selected?'showing':'disabled';}}}
 async function open(input){
  close();const task=++generation;origin=document.activeElement;const prepared=await(window.ApazComfort?.series.prepare(input)||input);if(task!==generation)return;
  try{
   const media=await window.ApazWebOS.call('resolve',prepared);if(task!==generation)return;item=prepared;recorded=false;buttons=[];
   panel=document.createElement('dialog');panel.className='lg-player';panel.setAttribute('aria-label','Lecteur ApazPlayer');document.documentElement.classList.add('lg-playing');
   video=document.createElement('video');video.tabIndex=0;video.autoplay=true;video.playsInline=true;video.preload='auto';panel.append(video);
   controls=document.createElement('div');controls.className='lg-controls';
   const title=document.createElement('h2');title.textContent=media.title;controls.append(title);
   const timeline=document.createElement('div');timeline.className='lg-timeline';const time=document.createElement('span'),slider=document.createElement('input');slider.type='range';slider.min=0;slider.max=1;slider.step=1;slider.value=0;slider.setAttribute('aria-label','Position de lecture');slider.hidden=media.live;slider.addEventListener('input',()=>{if(video)video.currentTime=Number(slider.value);});slider.addEventListener('focus',show);timeline.append(time,slider);controls.append(timeline);
   const row=document.createElement('div');row.className='lg-actions';row.append(button('Retour',close),button('Lecture / Pause',toggle));if(!media.live)row.append(button('−10 s',()=>seek(-10)),button('+10 s',()=>seek(10)));
   row.append(button('Audio',()=>choose('audio')),button('Sous-titres',()=>choose('sub')),button('Remplir',()=>{video.classList.toggle('lg-fill');}));if(prepared.nextEpisode)row.append(button('Épisode suivant',()=>open(prepared.nextEpisode)));controls.append(row);panel.append(controls);
   const message=document.createElement('p');message.className='lg-status';panel.append(message);document.body.append(panel);panel.showModal();
   const saved=prepared.restart||media.live?0:Number(localStorage.getItem(positionKey(prepared)))||0;let resumed=false,fallback=false;
   video.addEventListener('loadedmetadata',()=>{if(task!==generation)return;if(!resumed){resumed=true;if(saved>0&&Number.isFinite(video.duration))video.currentTime=Math.min(saved,Math.max(0,video.duration-1));}trackPreferences();});
   video.addEventListener('playing',()=>{if(task!==generation)return;clearTimeout(bufferTimer);status('');if(!recorded){recorded=true;window.ApazExperience?.recordPlayback(prepared,media.title);}show();});
   video.addEventListener('pause',show);
   video.addEventListener('waiting',()=>{if(task!==generation)return;status('Mise en mémoire tampon…');clearTimeout(bufferTimer);bufferTimer=setTimeout(()=>{if(video&&!video.paused)status('Le flux attend des données du fournisseur.');},25000);});
   video.addEventListener('error',()=>{if(!panel||task!==generation)return;if(media.fallback&&!fallback){fallback=true;video.removeAttribute('src');video.load();video.src=media.fallback;video.play().catch(()=>{});return;}const code=video.error?.code===3?'codec':video.error?.code===2?'network':'unknown';close();window.ApazComfort?.playerError({code},prepared);});
   video.addEventListener('ended',()=>{if(task!==generation)return;clearTimeout(hideTimer);save(true);status('Lecture terminée.');show();window.ApazComfort?.series.ended(prepared);});
   if(video.audioTracks)video.audioTracks.addEventListener('addtrack',trackPreferences);video.textTracks.addEventListener('addtrack',trackPreferences);
   progressTimer=setInterval(()=>{if(!video)return;save(false);time.textContent=clock(video.currentTime)+(Number.isFinite(video.duration)?' / '+clock(video.duration):' · DIRECT');if(Number.isFinite(video.duration)){slider.max=video.duration;slider.value=video.currentTime;}},2000);
   panel.addEventListener('mousemove',show);panel.addEventListener('click',event=>{if(event.target===video)show();});video.src=media.url;video.play().catch(()=>{status('Sélectionnez Lecture pour démarrer.');show();});video.focus();show();
  }catch(error){if(task===generation)window.ApazComfort?.playerError(error,prepared);}
 }
 document.addEventListener('keydown',event=>{
  if(!panel||event.keyCode===461||event.key==='Escape')return;
  const key=event.key,code=event.keyCode;let handled=true;
  if(selection){const rows=[...selection.querySelectorAll('button')],index=Math.max(0,rows.indexOf(document.activeElement));if(key==='ArrowUp'||key==='ArrowDown')rows[(index+(key==='ArrowDown'?1:-1)+rows.length)%rows.length].focus();else if(key==='Enter')document.activeElement.click();else handled=false;}
  else if(code===415){video.play().catch(()=>{});show();}else if(code===19){video.pause();show();}else if(code===413)close();else if(code===417)seek(10);else if(code===412)seek(-10);
  else if(key==='Enter'){if(document.activeElement.tagName==='BUTTON')document.activeElement.click();else toggle();}
  else if(key==='ArrowUp'){show();buttons[0].focus();}
  else if(key==='ArrowDown'){hide();}
  else if(key==='ArrowLeft'||key==='ArrowRight'){if(controls.hidden)seek(key==='ArrowRight'?10:-10);else if(document.activeElement.tagName==='INPUT')return;else{const index=Math.max(0,buttons.indexOf(document.activeElement));buttons[(index+(key==='ArrowRight'?1:-1)+buttons.length)%buttons.length].focus();}}
  else handled=false;
  if(handled){event.preventDefault();event.stopImmediatePropagation();}
 },true);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)close();});
 window.ApazPlayer={open,close,back,isOpen:()=>Boolean(panel)};
})();

/* Lecteur Samsung Tizen : moteur AVPlay natif (webapis.avplay) avec repli HTML5 <video>. */
(()=>{
 'use strict';
 let panel=null,video=null,avObj=null,item=null,generation=0,hideTimer,progressTimer,origin,recorded=false,selection=null,buttons=[],controls,bufferTimer,subtitleEl=null;
 let useAVPlay=false,avPaused=false,avTime=0,avDuration=0,avFill=false,avSubEnabled=true;

 const clock=value=>{const seconds=Math.max(0,Math.floor(value||0));return (seconds>=3600?Math.floor(seconds/3600)+':':'')+String(Math.floor(seconds/60)%60).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');};
 const positionKey=p=>'apaz-position:'+p.source+':'+p.kind+':'+p.id+':'+(p.episode||'');

 function currentTime(){return useAVPlay?avTime:(video?video.currentTime||0:0);}
 function currentDuration(){return useAVPlay?(avDuration>0?avDuration:NaN):(video&&Number.isFinite(video.duration)?video.duration:NaN);}
 function isPaused(){return useAVPlay?avPaused:Boolean(!video||video.paused);}

 function save(completed){
  if(!panel||!item||item.kind==='channels')return;
  completed=Boolean(completed||(!useAVPlay&&video&&video.ended));
  const dur=currentDuration(),position=completed?0:Math.max(0,currentTime()),duration=Number.isFinite(dur)?dur:0;
  try{localStorage.setItem(positionKey(item),String(position));}catch(e){}
  if(window.ApazExperience)window.ApazExperience.updateProgress(item,position,duration,Boolean(completed));
 }

 function status(message){const node=panel&&panel.querySelector('.tizen-status');if(node){node.textContent=message;node.hidden=!message;}}
 function show(){if(!panel)return;controls.hidden=false;clearTimeout(hideTimer);if(!isPaused()&&!selection)hideTimer=setTimeout(hide,3500);}
 function hide(){if(!panel||selection)return;controls.hidden=true;if(video)video.focus();else if(panel)panel.focus();}

 function stopAVPlay(){
  if(!useAVPlay||!window.webapis||!window.webapis.avplay)return;
  try{window.webapis.avplay.stop();}catch(e){}
  try{window.webapis.avplay.close();}catch(e){}
 }

 function close(){
  generation++;clearTimeout(hideTimer);clearTimeout(bufferTimer);clearInterval(progressTimer);
  save(false);
  if(useAVPlay)stopAVPlay();
  if(video){video.pause();video.removeAttribute('src');video.load();}
  if(panel)panel.remove();
  panel=null;video=null;avObj=null;subtitleEl=null;selection=null;useAVPlay=false;avPaused=false;avTime=0;avDuration=0;
  document.documentElement.classList.remove('tizen-playing','tizen-avplay-active');
  if(window.ApazExperience)window.ApazExperience.refresh();
  if(origin&&origin.isConnected)origin.focus();
  if(window.ApazTV)window.ApazTV.restoreFocus();
 }

 function back(){if(selection){selection.remove();selection=null;show();return;}if(controls&&!controls.hidden){hide();return;}close();}

 function seek(delta){
  if(!panel||!item||item.kind==='channels')return;
  const dur=currentDuration();if(!Number.isFinite(dur)||dur<=0)return;
  const target=Math.max(0,Math.min(dur,currentTime()+delta));
  if(useAVPlay){
   try{window.webapis.avplay.seekTo(Math.floor(target*1000));avTime=target;}catch(e){}
  }else if(video){
   video.currentTime=target;
  }
  show();
 }

 function playAction(){
  if(!panel)return;
  if(useAVPlay){try{window.webapis.avplay.play();avPaused=false;}catch(e){}}
  else if(video){video.play().catch(()=>status('Appuyez sur Lecture pour démarrer.'));}
  show();
 }

 function pauseAction(){
  if(!panel)return;
  if(useAVPlay){try{window.webapis.avplay.pause();avPaused=true;}catch(e){}}
  else if(video){video.pause();}
  show();
 }

 function toggle(){if(isPaused())playAction();else pauseAction();}

 function button(label,action){
  const node=document.createElement('button');node.type='button';node.textContent=label;
  node.addEventListener('click',()=>{action();show();});node.addEventListener('focus',show);
  buttons.push(node);return node;
 }

 function parseAVPlayInfo(extra){
  try{const parsed=typeof extra==='string'?JSON.parse(extra):extra;return parsed||{};}catch(e){return {};}
 }

 function choose(type){
  if(selection)selection.remove();
  selection=document.createElement('section');selection.className='tizen-tracks';
  selection.setAttribute('role','dialog');selection.setAttribute('aria-label',type==='audio'?'Audio':'Sous-titres');
  const rows=[];
  const add=(label,action)=>{
   const node=document.createElement('button');node.type='button';node.textContent=label;
   node.addEventListener('click',()=>{
    action();selection.remove();selection=null;show();
    const target=buttons.find(b=>b.textContent===(type==='audio'?'Audio':'Sous-titres'));if(target)target.focus();
   });
   selection.append(node);rows.push(node);
  };
  add('Retour',()=>{});

  if(useAVPlay&&window.webapis&&window.webapis.avplay){
   let tracks=[];
   try{tracks=window.webapis.avplay.getTotalTrackInfo()||[];}catch(e){tracks=[];}
   const wanted=type==='audio'?'AUDIO':'TEXT';
   const filtered=tracks.filter(t=>t&&t.type===wanted);
   if(type==='sub'){
    add('Désactivés',()=>{avSubEnabled=false;if(subtitleEl){subtitleEl.textContent='';subtitleEl.hidden=true;}if(window.ApazComfort)window.ApazComfort.trackPreference({type:'sub',enabled:false});});
   }
   if(filtered.length){
    filtered.forEach((track,i)=>{
     const info=parseAVPlayInfo(track.extra_info),lang=info.language||info.track_lang||'';
     const label=lang||('Piste '+(i+1));
     add(label,()=>{
      try{
       if(type==='sub')avSubEnabled=true;
       window.webapis.avplay.setSelectTrack(wanted,track.index);
      }catch(e){}
      if(window.ApazComfort)window.ApazComfort.trackPreference({type,language:lang,enabled:true});
     });
    });
   }else{
    const note=document.createElement('p');note.textContent='Aucune piste supplémentaire exposée par ce flux sur la TV.';selection.append(note);
   }
  }else if(video){
   const list=type==='audio'?video.audioTracks:video.textTracks;
   if(type==='sub'){
    add('Désactivés',()=>{if(list)for(let i=0;i<list.length;i++)list[i].mode='disabled';if(window.ApazComfort)window.ApazComfort.trackPreference({type:'sub',enabled:false});});
   }
   if(list&&list.length){
    for(let i=0;i<list.length;i++){
     const track=list[i];
     add(track.label||track.language||'Piste '+(i+1),()=>{
      for(let j=0;j<list.length;j++){if(type==='audio')list[j].enabled=j===i;else list[j].mode=j===i?'showing':'disabled';}
      if(window.ApazComfort)window.ApazComfort.trackPreference({type,language:track.language,enabled:true});
     });
    }
   }else{
    const note=document.createElement('p');note.textContent='Aucune piste supplémentaire exposée par ce flux sur la TV.';selection.append(note);
   }
  }
  panel.append(selection);rows[0].focus();clearTimeout(hideTimer);
 }

 function trackPreferencesHtml5(){
  const prefs=window.ApazComfort&&window.ApazComfort.preferences();if(!prefs||!video)return;
  const iso=value=>({fra:'fr',fre:'fr',eng:'en',spa:'es',deu:'de',ger:'de',ita:'it',por:'pt',ara:'ar'})[value]||value;
  for(const [type,language] of [['audio',prefs.audioLanguage],['sub',prefs.subtitleLanguage]]){
   const list=type==='audio'?video.audioTracks:video.textTracks;if(!list||language==='auto')continue;
   let selected=-1;for(let i=0;i<list.length;i++)if(iso(list[i].language)===language&&selected<0)selected=i;
   if(type==='audio'&&selected<0)continue;
   for(let i=0;i<list.length;i++){if(type==='audio')list[i].enabled=i===selected;else list[i].mode=language!=='off'&&i===selected?'showing':'disabled';}
  }
 }

 function trackPreferencesAVPlay(){
  const prefs=window.ApazComfort&&window.ApazComfort.preferences();if(!prefs||!window.webapis||!window.webapis.avplay)return;
  const iso=value=>({fra:'fr',fre:'fr',eng:'en',spa:'es',deu:'de',ger:'de',ita:'it',por:'pt',ara:'ar'})[value]||value;
  let tracks=[];try{tracks=window.webapis.avplay.getTotalTrackInfo()||[];}catch(e){return;}
  if(prefs.audioLanguage&&prefs.audioLanguage!=='auto'){
   const match=tracks.find(t=>t.type==='AUDIO'&&iso(parseAVPlayInfo(t.extra_info).language)===prefs.audioLanguage);
   if(match)try{window.webapis.avplay.setSelectTrack('AUDIO',match.index);}catch(e){}
  }
  if(prefs.subtitleLanguage==='off'){avSubEnabled=false;if(subtitleEl)subtitleEl.hidden=true;}
  else if(prefs.subtitleLanguage&&prefs.subtitleLanguage!=='auto'){
   const match=tracks.find(t=>t.type==='TEXT'&&iso(parseAVPlayInfo(t.extra_info).language)===prefs.subtitleLanguage);
   if(match){avSubEnabled=true;try{window.webapis.avplay.setSelectTrack('TEXT',match.index);}catch(e){}}
  }
 }

 async function open(input){
  close();
  const task=++generation;origin=document.activeElement;
  const prepared=await(window.ApazComfort&&window.ApazComfort.series?window.ApazComfort.series.prepare(input):input);
  if(task!==generation)return;
  try{
   const media=await window.ApazTizen.resolve(prepared);
   if(task!==generation)return;
   item=prepared;recorded=false;buttons=[];avTime=0;avDuration=0;avPaused=false;avFill=false;avSubEnabled=true;
   useAVPlay=window.ApazTizen.isAVPlayAvailable();

   panel=document.createElement('dialog');panel.className='tizen-player';panel.tabIndex=0;panel.setAttribute('aria-label','Lecteur ApazPlayer');
   document.documentElement.classList.add('tizen-playing');
   if(useAVPlay)document.documentElement.classList.add('tizen-avplay-active');

   if(useAVPlay){
    avObj=document.createElement('object');avObj.type='application/avplayer';avObj.className='tizen-avplay';
    panel.append(avObj);
    subtitleEl=document.createElement('div');subtitleEl.className='tizen-subtitle';subtitleEl.hidden=true;
    panel.append(subtitleEl);
   }else{
    video=document.createElement('video');video.tabIndex=0;video.autoplay=true;video.playsInline=true;video.preload='auto';
    panel.append(video);
   }

   controls=document.createElement('div');controls.className='tizen-controls';
   const title=document.createElement('h2');title.textContent=media.title;controls.append(title);
   const timeline=document.createElement('div');timeline.className='tizen-timeline';
   const time=document.createElement('span'),slider=document.createElement('input');
   slider.type='range';slider.min=0;slider.max=1;slider.step=1;slider.value=0;
   slider.setAttribute('aria-label','Position de lecture');slider.hidden=media.live;
   slider.addEventListener('input',()=>{
    const target=Number(slider.value);
    if(useAVPlay){try{window.webapis.avplay.seekTo(Math.floor(target*1000));avTime=target;}catch(e){}}
    else if(video)video.currentTime=target;
   });
   slider.addEventListener('focus',show);
   timeline.append(time,slider);controls.append(timeline);

   const row=document.createElement('div');row.className='tizen-actions';
   row.append(button('Retour',close),button('Lecture / Pause',toggle));
   if(!media.live)row.append(button('−10 s',()=>seek(-10)),button('+10 s',()=>seek(10)));
   row.append(
    button('Audio',()=>choose('audio')),
    button('Sous-titres',()=>choose('sub')),
    button('Remplir',()=>{
     if(useAVPlay){
      avFill=!avFill;
      try{window.webapis.avplay.setDisplayMethod(avFill?'PLAYER_DISPLAY_MODE_FULL_SCREEN':'PLAYER_DISPLAY_MODE_LETTER_BOX');}catch(e){}
     }else if(video){
      video.classList.toggle('tizen-fill');
     }
    })
   );
   if(prepared.nextEpisode)row.append(button('Épisode suivant',()=>open(prepared.nextEpisode)));
   controls.append(row);panel.append(controls);

   const message=document.createElement('p');message.className='tizen-status';message.hidden=true;panel.append(message);
   document.body.append(panel);panel.showModal();

   const saved=prepared.restart||media.live?0:Number(localStorage.getItem(positionKey(prepared)))||0;
   let resumed=false,fallback=false;

   progressTimer=setInterval(()=>{
    if(!panel)return;
    save(false);
    const cur=currentTime(),dur=currentDuration();
    time.textContent=clock(cur)+(Number.isFinite(dur)&&dur>0?' / '+clock(dur):' · DIRECT');
    if(Number.isFinite(dur)&&dur>0){slider.max=dur;slider.value=cur;}
   },2000);

   if(useAVPlay){
    const startAVPlay=url=>{
     try{
      const av=window.webapis.avplay;
      try{av.stop();av.close();}catch(e){}
      av.open(url);
      av.setDisplayRect(0,0,1920,1080);
      av.setDisplayMethod('PLAYER_DISPLAY_MODE_LETTER_BOX');
      av.setListener({
       onbufferingstart:()=>{if(task===generation)status('Mise en mémoire tampon…');},
       onbufferingprogress:percent=>{if(task===generation&&percent<100)status('Mise en mémoire tampon… '+percent+' %');},
       onbufferingcomplete:()=>{
        if(task!==generation)return;
        status('');
        if(!recorded){recorded=true;if(window.ApazExperience)window.ApazExperience.recordPlayback(prepared,media.title);}
        show();
       },
       oncurrentplaytime:ms=>{if(task===generation)avTime=Math.max(0,(ms||0)/1000);},
       onsubtitlechange:(_duration,text)=>{
        if(task!==generation||!subtitleEl)return;
        if(!avSubEnabled||!text){subtitleEl.textContent='';subtitleEl.hidden=true;return;}
        subtitleEl.textContent=String(text).replace(/<[^>]*>/g,'').trim();
        subtitleEl.hidden=!subtitleEl.textContent;
       },
       onstreamcompleted:()=>{
        if(task!==generation)return;
        clearTimeout(hideTimer);save(true);status('Lecture terminée.');show();
        if(window.ApazComfort&&window.ApazComfort.series)window.ApazComfort.series.ended(prepared);
       },
       onerror:errType=>{
        if(!panel||task!==generation)return;
        if(media.fallback&&!fallback){fallback=true;startAVPlay(media.fallback);return;}
        const code=/NETWORK|CONNECTION|TIMEOUT/i.test(String(errType))?'network':/CODEC|FORMAT/i.test(String(errType))?'codec':'unknown';
        close();if(window.ApazComfort)window.ApazComfort.playerError({code},prepared);
       }
      });
      av.prepareAsync(()=>{
       if(task!==generation)return;
       try{const d=av.getDuration();avDuration=d>0?d/1000:0;}catch(e){avDuration=0;}
       if(!resumed&&saved>0&&avDuration>1){resumed=true;try{av.seekTo(Math.floor(Math.min(saved,avDuration-1)*1000));}catch(e){}}
       trackPreferencesAVPlay();
       av.play();avPaused=false;
       if(!recorded){recorded=true;if(window.ApazExperience)window.ApazExperience.recordPlayback(prepared,media.title);}
       show();
      },()=>{
       if(!panel||task!==generation)return;
       if(media.fallback&&!fallback){fallback=true;startAVPlay(media.fallback);return;}
       close();if(window.ApazComfort)window.ApazComfort.playerError({code:'network'},prepared);
      });
     }catch(e){
      close();if(window.ApazComfort)window.ApazComfort.playerError({code:'unknown'},prepared);
     }
    };
    startAVPlay(media.url);
    panel.focus();show();
   }else{
    video.addEventListener('loadedmetadata',()=>{
     if(task!==generation)return;
     if(!resumed){resumed=true;if(saved>0&&Number.isFinite(video.duration))video.currentTime=Math.min(saved,Math.max(0,video.duration-1));}
     trackPreferencesHtml5();
    });
    video.addEventListener('playing',()=>{
     if(task!==generation)return;
     clearTimeout(bufferTimer);status('');
     if(!recorded){recorded=true;if(window.ApazExperience)window.ApazExperience.recordPlayback(prepared,media.title);}
     show();
    });
    video.addEventListener('pause',show);
    video.addEventListener('waiting',()=>{
     if(task!==generation)return;
     status('Mise en mémoire tampon…');clearTimeout(bufferTimer);
     bufferTimer=setTimeout(()=>{if(video&&!video.paused)status('Le flux attend des données du fournisseur.');},25000);
    });
    video.addEventListener('error',()=>{
     if(!panel||task!==generation)return;
     if(media.fallback&&!fallback){fallback=true;video.removeAttribute('src');video.load();video.src=media.fallback;video.play().catch(()=>{});return;}
     const code=video.error&&video.error.code===3?'codec':video.error&&video.error.code===2?'network':'unknown';
     close();if(window.ApazComfort)window.ApazComfort.playerError({code},prepared);
    });
    video.addEventListener('ended',()=>{
     if(task!==generation)return;
     clearTimeout(hideTimer);save(true);status('Lecture terminée.');show();
     if(window.ApazComfort&&window.ApazComfort.series)window.ApazComfort.series.ended(prepared);
    });
    if(video.audioTracks)video.audioTracks.addEventListener('addtrack',trackPreferencesHtml5);
    if(video.textTracks)video.textTracks.addEventListener('addtrack',trackPreferencesHtml5);
    panel.addEventListener('mousemove',show);
    panel.addEventListener('click',event=>{if(event.target===video)show();});
    video.src=media.url;
    video.play().catch(()=>{status('Sélectionnez Lecture pour démarrer.');show();});
    video.focus();show();
   }
  }catch(error){
   if(task===generation&&window.ApazComfort)window.ApazComfort.playerError(error,prepared);
  }
 }

 window.addEventListener('keydown',event=>{
  if(!panel||event.keyCode===10009||event.key==='Escape')return;
  const key=event.key,code=event.keyCode;let handled=true;
  if(selection){
   const rows=[...selection.querySelectorAll('button')],index=Math.max(0,rows.indexOf(document.activeElement));
   if(key==='ArrowUp'||key==='ArrowDown')rows[(index+(key==='ArrowDown'?1:-1)+rows.length)%rows.length].focus();
   else if(key==='Enter')document.activeElement.click();
   else handled=false;
  }
  else if(code===415)playAction();
  else if(code===19)pauseAction();
  else if(code===10252)toggle();
  else if(code===413)close();
  else if(code===417)seek(10);
  else if(code===412)seek(-10);
  else if(key==='Enter'){if(document.activeElement&&document.activeElement.tagName==='BUTTON')document.activeElement.click();else toggle();}
  else if(key==='ArrowUp'){show();if(buttons[0])buttons[0].focus();}
  else if(key==='ArrowDown'){hide();}
  else if(key==='ArrowLeft'||key==='ArrowRight'){
   if(controls.hidden)seek(key==='ArrowRight'?10:-10);
   else if(document.activeElement&&document.activeElement.tagName==='INPUT')return;
   else{const index=Math.max(0,buttons.indexOf(document.activeElement));buttons[(index+(key==='ArrowRight'?1:-1)+buttons.length)%buttons.length].focus();}
  }else handled=false;
  if(handled){event.preventDefault();event.stopImmediatePropagation();}
 },true);

 document.addEventListener('visibilitychange',()=>{if(document.hidden)close();});
 window.ApazPlayer={open,close,back,isOpen:()=>Boolean(panel)};
})();

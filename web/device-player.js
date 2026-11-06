import { Input, UrlSource, ALL_FORMATS, Output, Mp4OutputFormat, AppendOnlyStreamTarget, Conversion } from 'mediabunny';

// Repackage compatible encoded packets on the device; never download the entire film.
window.ApazDevicePlayer={async open(video,url,start,{onDuration,onError,live=false}={}){
  const MediaSourceClass=window.MediaSource||window.ManagedMediaSource;
  if(!MediaSourceClass)throw Error('Ce navigateur ne permet pas l’adaptation de ce format sur l’appareil.');
  let cancelled=false,conversion,sourceBuffer,networkMessage='';
  const safeError=e=>new Error(networkMessage||(/https?:|\/api\/|fetch/i.test(e.message)?'Connexion au flux vidéo impossible. Vérifie sa disponibilité et les restrictions du fournisseur.':e.message));
  const input=new Input({source:new UrlSource(url,{maxCacheSize:16*1024*1024,parallelism:1,getRetryDelay:n=>n<3?Math.min(2**n,4):null,async fetchFn(resource,options){const response=await fetch(resource,options);if(!response.ok){const detail=await response.clone().json().catch(()=>null);networkMessage=detail?.error||'Le fournisseur ne permet pas d’ouvrir ce flux vidéo.';}return response;}}),formats:ALL_FORMATS});
  const media=new MediaSourceClass(),objectUrl=URL.createObjectURL(media);
  const dispose=()=>{cancelled=true;conversion?.cancel().catch(()=>{});input.dispose();URL.revokeObjectURL(objectUrl);};
  const check=()=>{if(cancelled)throw Error('Lecture fermée.');};
  const opened=new Promise(resolve=>media.addEventListener('sourceopen',resolve,{once:true}));
  video.src=objectUrl;video.disableRemotePlayback=true;video.load();
  try {
    const tracks=(await Promise.all([input.getPrimaryVideoTrack(),input.getPrimaryAudioTrack()])).filter(Boolean);
    const codecs=(await Promise.all(tracks.map(t=>t.getCodecParameterString()))).filter(Boolean);
    const mime='video/mp4; codecs="'+codecs.join(', ')+'"';
    if(!tracks.some(t=>t.isVideoTrack())||!MediaSourceClass.isTypeSupported(mime))throw Error('Le codec de cette vidéo n’est pas pris en charge par cet appareil.');
    const duration=await input.getDurationFromMetadata(undefined,{skipLiveWait:true});check();if(duration&&Number.isFinite(duration))onDuration?.(duration);
    await opened;check();sourceBuffer=media.addSourceBuffer(mime);
    const update=action=>new Promise((resolve,reject)=>{
      check();const done=()=>{sourceBuffer.removeEventListener('error',failed);resolve();},failed=()=>{sourceBuffer.removeEventListener('updateend',done);reject(Error('Le navigateur refuse les données vidéo adaptées.'));};
      sourceBuffer.addEventListener('updateend',done,{once:true});sourceBuffer.addEventListener('error',failed,{once:true});
      try{action();}catch(e){sourceBuffer.removeEventListener('updateend',done);sourceBuffer.removeEventListener('error',failed);reject(e);}
    });
    const output=new Output({format:new Mp4OutputFormat({fastStart:'fragmented',minimumFragmentDuration:2}),target:new AppendOnlyStreamTarget(new WritableStream({async write(data){
      check();while(!cancelled&&sourceBuffer.buffered.length&&sourceBuffer.buffered.end(sourceBuffer.buffered.length-1)-video.currentTime>45)await new Promise(r=>setTimeout(r,200));check();
      if(video.currentTime>30&&sourceBuffer.buffered.length&&sourceBuffer.buffered.start(0)<video.currentTime-25)await update(()=>sourceBuffer.remove(0,video.currentTime-20));
      await update(()=>sourceBuffer.appendBuffer(data));
    }}))});
    conversion=await Conversion.init({input,output,tracks:'primary',trim:live?undefined:{start},copy:{mode:'forced',shiftTolerance:Infinity},showWarnings:false});
    if(!conversion.isValid||conversion.discardedTracks.some(t=>!['max_track_count_reached','max_track_count_of_type_reached'].includes(t.reason)))throw Error('Ce flux nécessite un codec que cet appareil ne peut pas lire directement.');
    conversion.execute().then(()=>{if(!cancelled&&media.readyState==='open')media.endOfStream();}).catch(e=>{if(!cancelled)onError?.(safeError(e));});
    return {destroy:dispose};
  } catch(e){dispose();throw safeError(e);}
}};

"""Lecteur local : résolution privée des médias et adaptation HLS avec FFmpeg."""
import hashlib
import json
import math
import re
import shutil
import subprocess
import os
import threading
import time
import uuid
from pathlib import Path
from urllib.parse import quote


def duration(info):
    try:
        seconds=float(info.get('duration_secs') or 0)
        if math.isfinite(seconds) and seconds>0:return seconds
    except (TypeError,ValueError):pass
    text=str(info.get('duration') or '')
    if re.fullmatch(r'\d+:\d\d(?::\d\d)?',text):
        value=0
        for part in text.split(':'):value=value*60+int(part)
        return value or None
    return None


class Playback:
    def __init__(self,store,libraries,root,error):
        self.store,self.libraries,self.root,self.error=store,libraries,Path(root).resolve(),error
        self.lock=threading.RLock();self.start_lock=threading.Lock();self.sessions={};self._series_cache={}
        threading.Thread(target=self.watch,daemon=True).start()

    def media_duration(self,url,fallback):
        executable=shutil.which('ffprobe')
        if not executable:return fallback
        try:
            result=subprocess.run([executable,'-v','error','-rw_timeout','15000000','-show_entries','format=duration','-of','json',url],capture_output=True,timeout=20,creationflags=subprocess.CREATE_NO_WINDOW if os.name=='nt' else 0)
            value=float(json.loads(result.stdout).get('format',{}).get('duration',0))
            if result.returncode==0 and math.isfinite(value) and value>0:return value
        except (OSError,subprocess.TimeoutExpired,ValueError,TypeError):pass
        return fallback

    def resolve(self,payload):
        source=self.store.get(str(payload.get('source','')))
        kind=payload.get('kind');item_id=payload.get('id')
        if kind=='channels':
            item=next((c for c in source['channels'] if c['id']==item_id),None)
            if not item:raise self.error('Chaîne introuvable.','not_found',404)
            catchup=payload.get('catchup')
            if isinstance(catchup,dict) and source.get('type')=='xtream' and item.get('providerId'):
                start_ts=int(catchup.get('start') or 0)
                dur_min=max(1,min(720,int(catchup.get('durationMin') or 60)))
                if start_ts>0:
                    from datetime import datetime,timezone
                    start_fmt=datetime.fromtimestamp(start_ts,tz=timezone.utc).strftime('%Y-%m-%d:%H-%M')
                    c=source['credentials']
                    url=c['server']+'timeshift/'+'/'.join(quote(str(v),safe='') for v in (c['username'],c['password'],str(dur_min),start_fmt,str(item['providerId'])+'.ts'))
                    title=item['name']+(' — '+str(catchup.get('title')) if catchup.get('title') else ' (Replay)')
                    return url,title,False,dur_min*60
            return item['url'],item['name'],True,None
        if kind not in ('movies','series'):raise self.error('Type de contenu inconnu.')
        item=self.libraries.entry(source['id'],kind,item_id)
        info=None
        if kind=='series':
            cache_key=(source['id'],item['providerId'])
            with self.lock:
                cached=self._series_cache.get(cache_key)
                if cached and cached[0]>time.monotonic()-300:info=cached[1]
        if info is None:
            info=self.libraries.api(source,'get_vod_info' if kind=='movies' else 'get_series_info',**{('vod_id' if kind=='movies' else 'series_id'):item['providerId']})
            if kind=='series' and isinstance(info,dict):
                with self.lock:
                    if len(self._series_cache)>=32:self._series_cache.pop(next(iter(self._series_cache)))
                    self._series_cache[(source['id'],item['providerId'])]=(time.monotonic(),info)
        if not isinstance(info,dict):raise self.error('Le fournisseur ne renvoie pas les informations de lecture.')
        provider_id,extension,title=item['providerId'],item['extension'],item['name']
        details=info.get('info') if isinstance(info.get('info'),dict) else {}
        if kind=='series':
            episodes=info.get('episodes',{})
            episode=None
            for values in episodes.values() if isinstance(episodes,dict) else []:
                for e in values if isinstance(values,list) else []:
                    if isinstance(e,dict) and e.get('id') is not None and hashlib.sha256((item_id+'\0'+str(e['id'])).encode()).hexdigest()[:24]==payload.get('episode'):
                        episode=e;break
                if episode is not None:break
            if episode is None:raise self.error('Épisode introuvable.','not_found',404)
            provider_id=str(episode['id']);extension=str(episode.get('container_extension') or 'mp4')
            title+=' — '+str(episode.get('title') or 'Épisode')
            details=episode.get('info') if isinstance(episode.get('info'),dict) else {}
        elif isinstance(info.get('movie_data'),dict):
            extension=str(info['movie_data'].get('container_extension') or extension)
        if not re.fullmatch(r'[A-Za-z0-9]{1,10}',extension):extension='mp4'
        c=source['credentials'];path='movie' if kind=='movies' else 'series'
        url=c['server']+path+'/'+'/'.join(quote(str(v),safe='') for v in (c['username'],c['password'],provider_id+'.'+extension))
        return url,title,False,duration(details)

    def start(self,payload):
        with self.start_lock:return self._start(payload)

    def _start(self,payload):
        executable=shutil.which('ffmpeg')
        if not executable:raise self.error('FFmpeg est nécessaire pour la lecture sur ce PC.','ffmpeg_missing',503)
        try:offset=float(payload.get('offset',0))
        except (ValueError,TypeError):raise self.error('Position de lecture invalide.')
        if not math.isfinite(offset) or offset<0 or offset>1209600:raise self.error('Position de lecture invalide.')
        url,title,live,total=self.resolve(payload)
        if not live:total=self.media_duration(url,total)
        if live:offset=0
        if total:offset=min(offset,max(0,total-1))
        with self.lock:
            self.stop_all()
            token=uuid.uuid4().hex;folder=self.root/token;folder.mkdir(parents=True)
            args=[executable,'-hide_banner','-loglevel','error','-nostdin','-y','-rw_timeout','30000000']
            if url.startswith(('http://','https://')):args+=['-reconnect','1','-reconnect_streamed','1','-reconnect_delay_max','5']
            if not live:args+=['-readrate','1','-readrate_initial_burst','30','-readrate_catchup','1.5']
            if offset:args+=['-ss',str(offset)]
            args+=['-i',url,'-map','0:v:0','-map','0:a:0?','-sn','-dn','-vf','scale=1280:720:force_original_aspect_ratio=decrease:force_divisible_by=2','-c:v','libx264','-preset','ultrafast','-crf','23','-maxrate','5000k','-bufsize','10000k','-threads','2','-pix_fmt','yuv420p','-c:a','aac','-ac','2','-b:a','128k','-force_key_frames','expr:gte(t,n_forced*2)','-f','hls','-hls_time','2','-hls_list_size','45','-hls_delete_threshold','10','-hls_flags','delete_segments+independent_segments+temp_file','-hls_segment_filename',str(folder/'seg%06d.ts'),str(folder/'index.m3u8')]
            try:
                process=subprocess.Popen(args,stdin=subprocess.DEVNULL,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,creationflags=subprocess.CREATE_NO_WINDOW if os.name=='nt' else 0)
            except OSError:
                self.remove_folder(folder)
                raise self.error('Le moteur vidéo n’a pas pu démarrer.','engine',503) from None
            self.sessions[token]={'process':process,'folder':folder,'created':time.monotonic(),'seen':time.monotonic(),'title':title,'live':live,'duration':total,'offset':offset}
            return {'token':token,'title':title,'live':live,'duration':total,'offset':offset}

    def get(self,token):
        with self.lock:
            s=self.sessions.get(token)
            if not s:raise self.error('La session de lecture est terminée. Relance le contenu.','session',404)
            s['seen']=time.monotonic();return s

    def status(self,token):
        s=self.get(token);manifest=s['folder']/'index.m3u8'
        try:text=manifest.read_text() if manifest.exists() else ''
        except OSError:text=''
        buffered=sum(float(v) for v in re.findall(r'#EXTINF:([\d.]+)',text))
        ready=bool(text) and (buffered>=(12 if s.get('live') else 10) or '#EXT-X-ENDLIST' in text)
        exit_code=s['process'].poll()
        if exit_code is not None and (exit_code!=0 or not ready):
            return {'state':'error','message':'Le fournisseur n’a pas fourni de vidéo exploitable. Vérifie le flux, ton abonnement et sa limite de connexions.'}
        if not ready and time.monotonic()-s['created']>40:
            self.stop(token)
            return {'state':'error','message':'Le flux met trop de temps à démarrer. Réessaie ou choisis un autre contenu.'}
        return {'state':'ready' if ready else 'preparing'}

    def remove_folder(self,folder):
        if folder.resolve().parent==self.root and re.fullmatch('[a-f0-9]{32}',folder.name):shutil.rmtree(folder,ignore_errors=True)

    def stop(self,token):
        with self.lock:
            s=self.sessions.pop(token,None)
            if s:
                if s['process'].poll() is None:
                    s['process'].terminate()
                    try:s['process'].wait(timeout=3)
                    except subprocess.TimeoutExpired:s['process'].kill();s['process'].wait(timeout=2)
                self.remove_folder(s['folder'])

    def stop_all(self):
        for token in list(self.sessions):self.stop(token)

    def watch(self):
        while True:
            time.sleep(10)
            with self.lock:
                for token,s in list(self.sessions.items()):
                    if time.monotonic()-s['seen']>300:self.stop(token)

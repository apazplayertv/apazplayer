import { createClient } from '@supabase/supabase-js';

const config=window.ApazCloudConfig||{};
const emailRedirectTo='https://apazplayer.vercel.app/';
const enabled=Boolean(config.url&&config.publishableKey);
const client=enabled?createClient(config.url,config.publishableKey,{
  auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true},
  global:{headers:{'X-Client-Info':'apazplayer-web/0.5.0'}}
}):null;

async function currentUser(){const {data,error}=await client.auth.getUser();if(error)throw error;if(!data.user)throw new Error('Connexion requise.');return data.user;}
async function request(path,options={}){
  const method=String(options.method||'GET').toUpperCase();let body=options.body;
  if(typeof body==='string'){try{body=JSON.parse(body);}catch{body={};}}
  const {data,error}=await client.functions.invoke('iptv-api',{body:{path,method,body:body||{}}});
  if(error){let message='Le service ApazPlayer est momentanément indisponible.';try{const detail=await error.context?.json();if(detail?.error)message=detail.error;}catch{}throw new Error(message);}
  return data;
}
async function settings(){const user=await currentUser();const {data,error}=await client.from('user_settings').select('active_source_id,preferences').eq('user_id',user.id).maybeSingle();if(error)throw error;return data||{active_source_id:null,preferences:{}};}
async function setActiveSource(sourceId){const user=await currentUser();const {error}=await client.from('user_settings').upsert({user_id:user.id,active_source_id:sourceId||null},{onConflict:'user_id'});if(error)throw error;}
async function personalization(){
  const user=await currentUser();const [{data:favorites,error:favError},{data:history,error:historyError},{data:progress,error:progressError}]=await Promise.all([
    client.from('favorites').select('media_id,created_at').eq('user_id',user.id).order('created_at',{ascending:false}),
    client.from('playback_history').select('*').eq('user_id',user.id).order('last_played_at',{ascending:false}).limit(100),
    client.from('watch_progress').select('media_id,position_seconds,duration_seconds,updated_at').eq('user_id',user.id)
  ]);if(favError)throw favError;if(historyError)throw historyError;if(progressError)throw progressError;
  const ids=[...new Set((favorites||[]).map(x=>x.media_id))];let media=[];if(ids.length){const result=await client.from('media_items').select('id,source_id,kind,title,category,poster_url,metadata').in('id',ids);if(result.error)throw result.error;media=result.data||[];}
  const byId=new Map(media.map(item=>[item.id,item]));return {
    favorites:(favorites||[]).map(row=>byId.get(row.media_id)).filter(Boolean).map(item=>({id:item.id,source:item.source_id,kind:item.kind,name:item.title,category:item.category,posterUrl:item.poster_url,hasPoster:Boolean(item.poster_url),year:item.metadata?.year||'',rating:item.metadata?.rating||''})),
    history:(history||[]).map(row=>({id:row.media_id,source:row.source_id,kind:row.kind==='episodes'?'series':row.kind,name:row.title,title:row.title,posterUrl:row.poster_url,hasPoster:Boolean(row.poster_url),episode:row.episode_provider_id||'',position:row.position_seconds,duration:row.duration_seconds,at:new Date(row.last_played_at).getTime()})).filter(x=>x.id),
    progress:progress||[]
  };
}
async function setFavorite(item,on){const user=await currentUser();const query=client.from('favorites');const {error}=on?await query.upsert({user_id:user.id,media_id:item.id},{onConflict:'user_id,media_id'}):await query.delete().eq('user_id',user.id).eq('media_id',item.id);if(error)throw error;}
async function recordPlayback(item,title,position=0,duration=null,completed=false){const user=await currentUser();const episode=item.episode||'';const kind=episode?'episodes':item.kind;const row={user_id:user.id,media_id:item.id,source_id:item.source,kind,provider_id:item.providerId||item.id,episode_provider_id:episode,title:title||item.name||item.title||'Contenu',poster_url:item.posterUrl||null,position_seconds:Math.max(0,Math.trunc(position||0)),duration_seconds:duration?Math.max(0,Math.trunc(duration)):null,completed:Boolean(completed),last_played_at:new Date().toISOString()};const {error}=await client.from('playback_history').upsert(row,{onConflict:'user_id,media_id,episode_provider_id'});if(error)throw error;}
async function saveProgress(item,position,duration){if(item.kind==='channels')return;const user=await currentUser();const row={user_id:user.id,media_id:item.id,position_seconds:Math.max(0,Math.trunc(position||0)),duration_seconds:duration?Math.max(0,Math.trunc(duration)):null,updated_at:new Date().toISOString()};const {error}=await client.from('watch_progress').upsert(row,{onConflict:'user_id,media_id'});if(error)throw error;await recordPlayback(item,item.title||item.name,position,duration,false);}
async function position(mediaId){const user=await currentUser();const {data,error}=await client.from('watch_progress').select('position_seconds,duration_seconds').eq('user_id',user.id).eq('media_id',mediaId).maybeSingle();if(error)throw error;return data||{position_seconds:0,duration_seconds:null};}

window.ApazCloud={
  enabled,
  async media(item){const {data,error}=await client.auth.getSession();if(error||!data.session)throw new Error('Reconnecte-toi pour lancer la lecture.');const response=await fetch('/api/media',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+data.session.access_token},body:JSON.stringify(item)});const result=await response.json();if(!response.ok)throw new Error(result.error||'Le relais vidéo est indisponible.');return result;},
  async session(){if(!client)return null;const {data,error}=await client.auth.getSession();if(error)throw error;return data.session;},
  async signUp(email,password,username){const {data,error}=await client.auth.signUp({email,password,options:{data:{username},emailRedirectTo}});if(error)throw error;return data;},
  async resendConfirmation(email){const {error}=await client.auth.resend({type:'signup',email,options:{emailRedirectTo}});if(error)throw error;},
  async admin(action,body={}){const {data,error}=await client.functions.invoke('admin-api',{body:{action,...body}});if(error){let message='Accès administrateur refusé ou service indisponible.';try{message=(await error.context.json()).error||message;}catch{}throw new Error(message);}return data;},
  async signIn(email,password){const {data,error}=await client.auth.signInWithPassword({email,password});if(error)throw error;return data;},
  async signOut(){if(!client)return;const {error}=await client.auth.signOut({scope:'local'});if(error)throw error;},
  request,settings,setActiveSource,personalization,setFavorite,recordPlayback,saveProgress,position,
  onChange(callback){if(!client)return()=>{};const {data}=client.auth.onAuthStateChange((event,session)=>callback(event,session));return()=>data.subscription.unsubscribe();}
};

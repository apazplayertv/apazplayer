import { createClient } from '@supabase/supabase-js';

const config=window.ApazCloudConfig||{};
const enabled=Boolean(config.url&&config.publishableKey);
const client=enabled?createClient(config.url,config.publishableKey,{
  auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true},
  global:{headers:{'X-Client-Info':'apazplayer-web/0.4.0'}}
}):null;

window.ApazCloud={
  enabled,
  async session(){if(!client)return null;const {data,error}=await client.auth.getSession();if(error)throw error;return data.session;},
  async signUp(email,password,username){const {data,error}=await client.auth.signUp({email,password,options:{data:{username},emailRedirectTo:window.location.origin}});if(error)throw error;return data;},
  async signIn(email,password){const {data,error}=await client.auth.signInWithPassword({email,password});if(error)throw error;return data;},
  async signOut(){if(!client)return;const {error}=await client.auth.signOut({scope:'local'});if(error)throw error;},
  onChange(callback){if(!client)return()=>{};const {data}=client.auth.onAuthStateChange((event,session)=>callback(event,session));return()=>data.subscription.unsubscribe();}
};

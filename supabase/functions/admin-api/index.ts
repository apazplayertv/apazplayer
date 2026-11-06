import {createClient} from 'npm:@supabase/supabase-js@2.119.0';
const url=Deno.env.get('SUPABASE_URL')!;
const keys=JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}');
const db=createClient(url,keys.default||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}});
const origins=new Set(['https://apazplayer.vercel.app','http://127.0.0.1:4174','http://localhost:4174']);
class Failure extends Error{constructor(message:string,public status=400){super(message);}}
function checked(result:any){if(result.error)throw new Failure('L’opération n’a pas abouti. Vérifiez les informations saisies et réessayez.',502);return result.data;}
const uid=(v:any)=>typeof v==='string'&&/^[0-9a-f-]{36}$/i.test(v);
function safeUser(u:any){return {id:u.id,email:u.email,username:u.user_metadata?.username||'',created_at:u.created_at,last_sign_in_at:u.last_sign_in_at,email_confirmed_at:u.email_confirmed_at,banned_until:u.banned_until};}
Deno.serve(async req=>{
 const origin=req.headers.get('origin')||'';
 const headers={'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin',...(origins.has(origin)?{'Access-Control-Allow-Origin':origin}:{})};
 const reply=(data:any,status=200)=>new Response(JSON.stringify(data),{status,headers});
 if(origin&&!origins.has(origin))return reply({error:'Origine non autorisée.'},403);
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers:{...headers,'Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info','Access-Control-Allow-Methods':'POST,OPTIONS'}});
 try{
  if(req.method!=='POST')throw new Failure('Méthode non autorisée.',405);
  const token=(req.headers.get('Authorization')||'').replace(/^Bearer\s+/i,'');
  const {data:{user},error}=await db.auth.getUser(token);if(error||!user||!user.email_confirmed_at)throw new Failure('Connexion requise.',401);
  let claims;try{claims=JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));}catch{throw new Failure('Session invalide.',401);}
  const valid=checked(await db.rpc('admin_session_valid',{p_user:user.id,p_session:claims.session_id}));if(!valid)throw new Failure('Cet espace est réservé aux administrateurs.',403);
  const input=await req.json(),action=input.action;
  const audit=async(name:string,target:string|null)=>{checked(await db.from('admin_audit').insert({actor_id:user.id,target_id:target,action:name}));};
  if(action==='overview'){
   const counts=await Promise.all(['profiles','sources','favorites','playback_history'].map(async table=>{const result=await db.from(table).select('*',{head:true,count:'exact'});checked(result);return result.count||0;}));
   const sources=checked(await db.from('sources').select('id,user_id,name,source_type,sync_status,channel_count,movie_count,series_count,last_error,synced_at').order('created_at',{ascending:false}).limit(100));
   const auditRows=checked(await db.from('admin_audit').select('id,actor_id,target_id,action,created_at').order('created_at',{ascending:false}).limit(50));
   return reply({counts:{users:counts[0],sources:counts[1],favorites:counts[2],history:counts[3]},sources,audit:auditRows,checked_at:new Date().toISOString()});
  }
  if(action==='users'){
   const page=Math.max(1,Math.min(100000,Math.trunc(Number(input.page)||1)));const data=checked(await db.auth.admin.listUsers({page,perPage:50}));return reply({users:data.users.map(safeUser),page,total:data.total,nextPage:data.nextPage});
  }
  if(action==='create'){
   const email=String(input.email||'').trim().toLowerCase(),username=String(input.username||'').trim();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||username.length<2||username.length>32)throw new Failure('Indiquez un e-mail et un nom de 2 à 32 caractères.');
   const password=String(input.password||'');if(password.length<12||password.length>128)throw new Failure('Le mot de passe initial doit contenir de 12 à 128 caractères.');
   await audit('user.create.requested',null);
   const data=checked(await db.auth.admin.createUser({email,password,user_metadata:{username},email_confirm:false}));await audit('user.created',data.user.id);
   return reply({user:safeUser(data.user),message:'Compte créé. L’utilisateur doit demander son lien de confirmation sur l’écran de connexion.'});
  }
  if(action==='detail'){
   if(!uid(input.id))throw new Failure('Utilisateur invalide.');const data=checked(await db.auth.admin.getUserById(input.id));
   const [sources,history,favorites,activity]=await Promise.all([
    db.from('sources').select('id,name,source_type,sync_status,channel_count,movie_count,series_count,synced_at,last_error').eq('user_id',input.id),
    db.from('playback_history').select('title,kind,last_played_at,position_seconds,duration_seconds').eq('user_id',input.id).order('last_played_at',{ascending:false}).limit(30),
    db.from('favorites').select('*',{head:true,count:'exact'}).eq('user_id',input.id),
    db.rpc('admin_auth_activity',{p_user:input.id})
   ]);return reply({user:safeUser(data.user),sources:checked(sources),history:checked(history),favoriteCount:(checked(favorites),favorites.count||0),activity:checked(activity)});
  }
  if(action==='suspend'||action==='reactivate'){
   if(!uid(input.id)||input.id===user.id)throw new Failure('Vous ne pouvez pas suspendre votre propre compte.');
   const membership=checked(await db.from('admin_members').select('user_id').eq('user_id',input.id).maybeSingle());if(membership)throw new Failure('Un compte administrateur ne peut pas être suspendu ici.');
   await audit(`user.${action}.requested`,input.id);checked(await db.auth.admin.updateUserById(input.id,{ban_duration:action==='suspend'?'876000h':'none'}));await audit(`user.${action}.completed`,input.id);return reply({ok:true});
  }
  throw new Failure('Action inconnue.',404);
 }catch(e){return reply({error:e instanceof Failure?e.message:'Service administrateur momentanément indisponible.'},e instanceof Failure?e.status:500);}
});

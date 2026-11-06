(()=>{
  'use strict';
  const PROFILE_KEY='apaz-local-profile-v1', SESSION_KEY='apaz-session-v1';
  const body=document.body,form=document.getElementById('auth-form'),gate=document.getElementById('auth-gate');
  const username=document.getElementById('auth-username'),password=document.getElementById('auth-password'),confirm=document.getElementById('auth-confirm');
  const confirmRow=document.getElementById('auth-confirm-row'),error=document.getElementById('auth-error'),submit=document.getElementById('auth-submit');
  const title=document.getElementById('auth-title'),intro=document.getElementById('auth-intro'),step=document.getElementById('auth-step'),strength=document.getElementById('auth-strength');
  let profile=readProfile(),creating=!profile,failures=0,blockedUntil=0;

  function readProfile(){try{const value=JSON.parse(localStorage.getItem(PROFILE_KEY));return value&&value.version===1&&value.username&&value.salt&&value.verifier?value:null;}catch{return null;}}
  function bytes(value){return Uint8Array.from(atob(value),c=>c.charCodeAt(0));}
  function encoded(value){return btoa(String.fromCharCode(...new Uint8Array(value)));}
  async function derive(secret,salt){
    const material=await crypto.subtle.importKey('raw',new TextEncoder().encode(secret),'PBKDF2',false,['deriveBits']);
    return crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt,iterations:210000},material,256);
  }
  function same(a,b){if(a.length!==b.length)return false;let value=0;for(let i=0;i<a.length;i++)value|=a.charCodeAt(i)^b.charCodeAt(i);return value===0;}
  function initials(value){return value.trim().split(/\s+/).slice(0,2).map(part=>part[0]?.toUpperCase()||'').join('')||'AP';}
  function validName(value){return /^[\p{L}\p{N}][\p{L}\p{N} ._'-]{1,31}$/u.test(value);}
  function score(secret){let n=secret.length>=8?1:0;if(secret.length>=12)n++;if(/[a-zà-ÿ]/i.test(secret)&&/\d/.test(secret))n++;if(/[^\p{L}\p{N}]/u.test(secret)&&secret.length>=12)n++;return Math.min(4,n);}
  function updateStrength(){const n=score(password.value);strength.dataset.score=String(n);strength.querySelector('span').textContent=['8 caractères minimum','Encore un petit effort','Correct','Solide','Excellent'][n];}
  function showError(message){error.textContent=message;}
  function configure(){
    creating=!profile;confirmRow.hidden=!creating;confirm.required=creating;password.autocomplete=creating?'new-password':'current-password';
    step.textContent=creating?'PREMIER LANCEMENT':'BON RETOUR PARMI NOUS';
    title.textContent=creating?'Créez votre espace':'Heureux de vous revoir';
    intro.textContent=creating?'Un profil personnel pour retrouver vos sources, vos favoris et vos reprises.':'Connectez-vous pour retrouver votre univers ApazPlayer.';
    submit.querySelector('span').textContent=creating?'Créer mon espace':'Se connecter';
    strength.hidden=!creating;username.readOnly=!creating;if(profile)username.value=profile.username;
  }
  function unlock(){
    sessionStorage.setItem(SESSION_KEY,'unlocked');
    body.classList.remove('auth-pending','auth-locked');body.classList.add('auth-ready');
    gate.setAttribute('aria-hidden','true');decorate();setTimeout(()=>document.querySelector('[data-focus]')?.focus(),380);
  }
  function lock(){
    sessionStorage.removeItem(SESSION_KEY);body.classList.remove('auth-ready','auth-pending');body.classList.add('auth-locked');
    gate.removeAttribute('aria-hidden');password.value='';confirm.value='';showError('');configure();setTimeout(()=>password.focus(),50);
  }
  function decorate(){
    const name=profile?.username||'ApazPlayer';const badge=initials(name);document.querySelectorAll('.avatar').forEach(node=>{node.textContent=badge;node.setAttribute('aria-label',`Profil de ${name}`);});
    document.querySelectorAll('[data-auth-name]').forEach(node=>node.textContent=name);document.querySelectorAll('[data-auth-initials]').forEach(node=>node.textContent=badge);
  }
  async function create(){
    const name=username.value.trim(),secret=password.value;
    if(!validName(name))throw new Error('Choisissez un nom de 2 à 32 caractères, sans symbole spécial.');
    if(secret.length<8)throw new Error('Le mot de passe doit contenir au moins 8 caractères.');
    if(secret!==confirm.value)throw new Error('Les deux mots de passe ne correspondent pas.');
    const salt=crypto.getRandomValues(new Uint8Array(16));const verifier=await derive(secret,salt);
    profile={version:1,username:name,salt:encoded(salt),verifier:encoded(verifier),createdAt:new Date().toISOString()};
    localStorage.setItem(PROFILE_KEY,JSON.stringify(profile));unlock();
  }
  async function login(){
    const now=Date.now();if(now<blockedUntil)throw new Error(`Patientez ${Math.ceil((blockedUntil-now)/1000)} secondes avant de réessayer.`);
    const verifier=encoded(await derive(password.value,bytes(profile.salt)));
    if(!same(verifier,profile.verifier)){failures++;if(failures>=5){blockedUntil=Date.now()+30000;failures=0;}throw new Error('Mot de passe incorrect. Vérifiez votre saisie.');}
    failures=0;unlock();
  }
  form.addEventListener('submit',async event=>{
    event.preventDefault();showError('');submit.disabled=true;submit.querySelector('span').textContent=creating?'Création…':'Connexion…';
    try{if(!crypto?.subtle)throw new Error('La protection du profil n’est pas disponible dans ce navigateur.');await (creating?create():login());}
    catch(reason){showError(reason?.message||'Impossible d’ouvrir votre espace.');}
    finally{submit.disabled=false;if(!body.classList.contains('auth-ready'))configure();}
  });
  password.addEventListener('input',updateStrength);
  document.addEventListener('click',event=>{
    const reveal=event.target.closest('[data-auth-action="reveal"]');if(reveal){const visible=password.type==='text';password.type=visible?'password':'text';confirm.type=visible?'password':'text';reveal.textContent=visible?'Afficher':'Masquer';reveal.setAttribute('aria-pressed',String(!visible));return;}
    const button=event.target.closest('[data-action]');if(button?.dataset.action==='logout'){document.getElementById('dialog')?.close();lock();}
  });
  window.ApazAuth={lock,name:()=>profile?.username||'ApazPlayer',initials:()=>initials(profile?.username||'AP'),decorate};
  configure();updateStrength();
  if(profile&&sessionStorage.getItem(SESSION_KEY)==='unlocked')unlock();else{body.classList.remove('auth-pending');body.classList.add('auth-locked');setTimeout(()=>creating?username.focus():password.focus(),60);}
})();

/* Préférences et parcours communs aux lecteurs Windows et Android. */
(()=>{
 'use strict';
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key))??fallback;}catch{return fallback;}};
 const save=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));}catch{}};
 const languages=[['auto','Automatique'],['fr','Français'],['en','Anglais'],['es','Espagnol'],['de','Allemand'],['it','Italien'],['pt','Portugais'],['ar','Arabe']];
 let hooks,info={platform:'preview',version:'Aperçu local'},guideVersion=0,latestUpdate=null,updateChecked=false,parentalUnlocked=false,parentalCallback=null;
 const ADULT_RE=/\b(adult|adults|xxx|18\+|\+18|erotic|erotique|érotique|porn|x-rated|for adults|hentai)\b/i;
 function pinHash(pin){let h=2166136261;const s='apaz-pin-v1:'+String(pin||'');for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0).toString(16).padStart(8,'0');}
 function catKey(sourceId){return 'apaz-cat-prefs:'+sourceId;}
 function readCatPrefs(sourceId){const raw=read(catKey(sourceId),{});return {pinned:Array.isArray(raw.pinned)?raw.pinned:[],hidden:Array.isArray(raw.hidden)?raw.hidden:[]};}
 function writeCatPrefs(sourceId,prefs){save(catKey(sourceId),prefs);}
 const catToken=(kind,name)=>`${kind}:${name}`;
 const categoriesApi={
  isPinned(sourceId,kind,name){return readCatPrefs(sourceId).pinned.includes(catToken(kind,name));},
  isHidden(sourceId,kind,name){return readCatPrefs(sourceId).hidden.includes(catToken(kind,name));},
  hiddenCount(sourceId,kind){const prefix=kind?kind+':':'';return readCatPrefs(sourceId).hidden.filter(t=>!prefix||t.startsWith(prefix)).length;},
  togglePin(sourceId,kind,name){const p=readCatPrefs(sourceId),tok=catToken(kind,name);p.pinned=p.pinned.includes(tok)?p.pinned.filter(x=>x!==tok):[...p.pinned,tok];if(p.pinned.includes(tok))p.hidden=p.hidden.filter(x=>x!==tok);writeCatPrefs(sourceId,p);return p.pinned.includes(tok);},
  toggleHide(sourceId,kind,name){const p=readCatPrefs(sourceId),tok=catToken(kind,name);p.hidden=p.hidden.includes(tok)?p.hidden.filter(x=>x!==tok):[...p.hidden,tok];if(p.hidden.includes(tok))p.pinned=p.pinned.filter(x=>x!==tok);writeCatPrefs(sourceId,p);return p.hidden.includes(tok);},
  orderAndFilter(sourceId,kind,list,includeHidden=false){
   if(!sourceId||!Array.isArray(list))return list||[];
   const p=readCatPrefs(sourceId);
   const pinSet=new Set(p.pinned),hidSet=new Set(p.hidden);
   const visible=includeHidden?list.slice():list.filter(c=>!hidSet.has(catToken(kind,c.name)));
   const pinned=[],normal=[];
   for(const c of visible){if(pinSet.has(catToken(kind,c.name)))pinned.push(c);else normal.push(c);}
   return [...pinned,...normal];
  }
 };
 function readParental(){const raw=read('apaz-parental-v1',{});return {pinHash:typeof raw.pinHash==='string'&&raw.pinHash?raw.pinHash:null,lockAdult:raw.lockAdult!==false,lockedCategories:Array.isArray(raw.lockedCategories)?raw.lockedCategories:[]};}
 function writeParental(next){save('apaz-parental-v1',next);}
 const parentalApi={
  enabled(){return Boolean(readParental().pinHash);},
  unlocked(){return parentalUnlocked;},
  isAdultName(name){return ADULT_RE.test(String(name||''));},
  isLocked(categoryName){const p=readParental();if(!p.pinHash||parentalUnlocked)return false;const name=String(categoryName||'');return (p.lockAdult&&ADULT_RE.test(name))||p.lockedCategories.includes(name);},
  lock(){parentalUnlocked=false;hooks?.paint?.();hooks?.toast?.('Contrôle parental verrouillé');},
  guard(categoryName,onAllow){
   if(!this.isLocked(categoryName)){onAllow();return;}
   if(!hooks){onAllow();return;}
   parentalCallback=onAllow;
   hooks.openDialog(`<div class="dialog-body"><div class="dialog-topline"><span class="pill">CONTRÔLE PARENTAL</span><button class="close-button" data-focus data-action="close" aria-label="Fermer">×</button></div><h2 id="dialog-title">Contenu verrouillé</h2><p>Saisissez votre code PIN pour accéder à <strong>${esc(categoryName||'cette catégorie')}</strong>.</p><form id="apaz-parental-unlock-form"><label class="field"><span>Code PIN (4 à 6 chiffres)</span><input id="apaz-parental-pin-input" data-focus type="password" inputmode="numeric" pattern="[0-9]{4,6}" maxlength="6" required autocomplete="off"></label><div id="apaz-parental-error" class="source-error" role="alert" hidden></div><div class="button-row"><button type="submit" class="primary" data-focus>Déverrouiller</button><button type="button" class="secondary" data-focus data-action="close">Annuler</button></div></form></div>`);
   document.getElementById('apaz-parental-pin-input')?.focus();
  },
  openSetup(mode='set'){
   if(!hooks)return;
   const hasPin=Boolean(readParental().pinHash);
   const title=mode==='disable'?'Désactiver le contrôle parental':hasPin?'Modifier le code PIN':'Activer le contrôle parental';
   hooks.openDialog(`<div class="dialog-body"><div class="dialog-topline"><span class="pill">CONTRÔLE PARENTAL</span><button class="close-button" data-focus data-action="close" aria-label="Fermer">×</button></div><h2 id="dialog-title">${title}</h2><form id="apaz-parental-setup-form" data-mode="${mode}">${hasPin?'<label class="field"><span>Code PIN actuel</span><input name="currentPin" data-focus type="password" inputmode="numeric" maxlength="6" required autocomplete="off"></label>':''}${mode!=='disable'?'<label class="field"><span>Nouveau code PIN (4 à 6 chiffres)</span><input name="newPin" data-focus type="password" inputmode="numeric" pattern="[0-9]{4,6}" maxlength="6" required autocomplete="off"></label><label class="field"><span>Confirmer le code PIN</span><input name="confirmPin" data-focus type="password" inputmode="numeric" pattern="[0-9]{4,6}" maxlength="6" required autocomplete="off"></label>':''}<div id="apaz-parental-setup-error" class="source-error" role="alert" hidden></div><div class="button-row"><button type="submit" class="primary" data-focus>${mode==='disable'?'Désactiver':'Enregistrer'}</button><button type="button" class="secondary" data-focus data-action="close">Annuler</button></div></form></div>`);
   document.querySelector('#apaz-parental-setup-form input')?.focus();
  }
 };
 function parseSemver(v){const m=String(v||'').match(/(\d+)\.(\d+)\.(\d+)/);return m?m.slice(1).map(Number):null;}
 function isNewerVersion(cand,curr){const a=parseSemver(cand),b=parseSemver(curr);if(!a||!b)return false;for(let i=0;i<3;i++)if(a[i]!==b[i])return a[i]>b[i];return false;}
 async function checkRemoteUpdate(){
  if(updateChecked||window.ApazDesktop?.onUpdateState)return;
  const plat=info.platform==='android'||info.platform==='android_tv'?'android':info.platform==='windows'?'windows':null;
  if(!plat||!parseSemver(info.version))return;
  updateChecked=true;
  try{
   const ctrl=new AbortController();const t=setTimeout(()=>ctrl.abort(),4500);
   const res=await fetch('https://apazplayer.com/api/latest',{cache:'no-store',signal:ctrl.signal});
   clearTimeout(t);
   if(!res.ok)return;
   const data=await res.json();
   const entry=data?.[plat];
   if(!entry?.version||!isNewerVersion(entry.version,info.version))return;
   const url=plat==='android'?(entry.apk||'https://apazplayer.com/apk'):(entry.setup||'https://apazplayer.com');
   latestUpdate={version:entry.version,url};
   showUpdateBanner(latestUpdate);
   hooks?.paint?.();
  }catch{}
 }
 function showUpdateBanner(upd){
  if(!upd||document.getElementById('apaz-web-update-banner')||sessionStorage.getItem('apaz-upd-dismissed')===upd.version)return;
  const el=document.createElement('div');el.id='apaz-web-update-banner';el.className='apaz-update-pill';
  el.innerHTML=`<span class="apaz-update-dot" aria-hidden="true"></span><span>Nouvelle version <strong>v${esc(upd.version)}</strong> disponible</span><a class="primary" href="${esc(upd.url)}" target="_blank" rel="noopener">Mettre à jour</a><button type="button" class="close-button" aria-label="Fermer">×</button>`;
  el.querySelector('.close-button')?.addEventListener('click',()=>{sessionStorage.setItem('apaz-upd-dismissed',upd.version);el.remove();});
  document.body.appendChild(el);
 }
 function isAutoRefreshEnabled(){return read('apaz-auto-refresh',true)!==false;}
 function setAutoRefreshEnabled(val){save('apaz-auto-refresh',Boolean(val));}
 function preferences(){const p=read('apaz-player-preferences',{});return {audioLanguage:languages.some(([id])=>id===p.audioLanguage)?p.audioLanguage:'fr',subtitleLanguage:['off',...languages.map(l=>l[0])].includes(p.subtitleLanguage)?p.subtitleLanguage:'off',autoNext:p.autoNextChosen===true?p.autoNext===true:true};}
 function change(values){const prev=read('apaz-player-preferences',{});const next={...preferences(),...values};if('autoNext' in values)next.autoNextChosen=true;else if(prev.autoNextChosen===true)next.autoNextChosen=true;save('apaz-player-preferences',next);}
 function trackPreference(track){const language=({fra:'fr',fre:'fr',eng:'en',spa:'es',deu:'de',ger:'de',ita:'it',por:'pt',ara:'ar'})[track.language]||track.language;if(track.type==='sub'&&!track.enabled)change({subtitleLanguage:'off'});else if(languages.some(([id])=>id===language))change(track.type==='audio'?{audioLanguage:language}:{subtitleLanguage:language});}
 const seriesKey=(source,id)=>'apaz-series-progress:'+source+':'+id;
 function lastEpisode(source,id){const last=read(seriesKey(source,id),null);return last&&typeof last.episode==='string'?last:null;}
 function episodes(source,id,data){return (data.seasons||[]).flatMap(season=>(season.episodes||[]).map(e=>({source,kind:'series',id,episode:e.id,name:data.item?.name||'Série',episodeTitle:e.title,season:String(season.number),episodeNumber:String(e.number)})));}
 async function prepare(item){if(item.kind!=='series'||!item.episode||!hooks)return item;try{const data=await hooks.request(`/api/sources/${item.source}/series/${item.id}`);const all=episodes(item.source,item.id,data),index=all.findIndex(e=>e.episode===item.episode);if(index>=0)return {...item,...all[index],nextEpisode:all[index+1]||null};}catch{/* La lecture reste possible si seule la fiche est indisponible. */}return item;}
 function record(item){if(item.kind==='series'&&item.episode)save(seriesKey(item.source,item.id),{episode:item.episode,season:item.season||'',episodeNumber:item.episodeNumber||'',episodeTitle:item.episodeTitle||'',completed:Boolean(item.completed),position:Number(item.position)||0,at:Date.now()});}
 function resume(source,id,data){const all=episodes(source,id,data),last=lastEpisode(source,id);if(!last)return null;const index=all.findIndex(e=>e.episode===last.episode);return index<0?null:last.completed?(all[index+1]||null):all[index];}
 async function ended(item){if(!item?.nextEpisode)return;hooks?.toast('Épisode suivant disponible');if(preferences().autoNext)await window.ApazPlayer.open(item.nextEpisode);}
 function settings(){const p=preferences(),par=readParental(),options=(value,sub=false)=>[...(sub?[['off','Désactivés']]:[]),...languages].map(([id,label])=>`<option value="${id}" ${value===id?'selected':''}>${label}</option>`).join('');return `<section class="settings-panel"><h2>Votre lecture</h2>${globalThis.ApazI18n?`<label class="field"><span>Langue de l’application</span><select data-focus data-comfort-pref="uiLanguage">${globalThis.ApazI18n.languages.map(([id,label])=>`<option value="${id}" ${globalThis.ApazI18n.lang===id?'selected':''}>${label}</option>`).join('')}</select><small>La langue change immédiatement ; le lecteur vidéo utilise cette langue pour ses messages.</small></label>`:''}<label class="field"><span>Langue audio préférée</span><select data-focus data-comfort-pref="audioLanguage">${options(p.audioLanguage)}</select></label><label class="field"><span>Sous-titres préférés</span><select data-focus data-comfort-pref="subtitleLanguage">${options(p.subtitleLanguage,true)}</select><small>La sélection dépend des pistes présentes dans chaque vidéo. Vous pouvez la modifier pendant la lecture.</small></label><label class="comfort-switch"><input data-focus type="checkbox" data-comfort-pref="autoNext" ${p.autoNext?'checked':''}><span>Enchaîner automatiquement l’épisode suivant</span></label><label class="comfort-switch"><input data-focus type="checkbox" data-comfort-pref="autoRefresh" ${isAutoRefreshEnabled()?'checked':''}><span>Actualiser automatiquement mes sources en arrière-plan</span></label></section><section class="settings-panel"><h2>Contrôle parental</h2><div class="status-row"><span>État</span><span>${par.pinHash?(parentalUnlocked?'Actif (déverrouillé pour cette session)':'Actif (verrouillé)'):'Désactivé'}</span></div>${par.pinHash?`<label class="comfort-switch" style="margin:10px 0"><input data-focus type="checkbox" data-comfort-pref="lockAdult" ${par.lockAdult?'checked':''}><span>Verrouiller automatiquement les catégories +18 / Adultes</span></label>`:''}<div class="button-row" style="margin:12px 0"><button class="primary" data-focus data-comfort="parental-set">${par.pinHash?'Modifier le code PIN':'Activer avec un code PIN'}</button>${par.pinHash&&parentalUnlocked?'<button class="secondary" data-focus data-comfort="parental-lock">Verrouiller maintenant</button>':''}${par.pinHash?'<button class="secondary" data-focus data-comfort="parental-disable">Désactiver</button>':''}</div></section><section class="settings-panel"><h2>Version et mises à jour</h2><div class="status-row"><span>Version installée</span><span>${esc(info.version)}</span></div>${latestUpdate?`<div class="status-row"><span>Nouvelle version disponible</span><span><strong>v${esc(latestUpdate.version)}</strong></span></div>`:''}<div class="button-row" style="margin:12px 0">${latestUpdate?`<a class="primary" data-focus href="${esc(latestUpdate.url)}" target="_blank" rel="noopener">Télécharger v${esc(latestUpdate.version)}</a>`:''}<button class="primary" data-focus data-comfort="license">Activation & Licence (MAC / QR Code)</button><button class="secondary" data-focus data-comfort="update-help">Comment mettre à jour ?</button></div><p class="settings-description">${info.platform==='windows'?'Dans le lecteur : A pour l’audio, S pour les sous-titres, N pour l’épisode suivant.':info.platform==='android'?'Touchez le lecteur pour afficher les commandes et choisir vos pistes.':''}</p></section>`;}
 function explain(error){const code=String(error?.code||error?.message||error||'');if(/expired|inactive/i.test(code))return {title:'Compte fournisseur inactif',message:'Le fournisseur indique que ce compte est expiré ou inactif. Vérifiez votre abonnement auprès de lui.',action:'sources'};if(/429/.test(code))return {title:'Fournisseur temporairement saturé',message:'Le fournisseur refuse momentanément de nouvelles requêtes. Patientez quelques instants avant de réessayer.',action:'retry'};if(/limit|connections/i.test(code))return {title:'Limite de connexions signalée',message:'Le fournisseur signale une limite de connexions. Arrêtez les lectures sur les autres appareils puis réessayez.',action:'retry'};if(/401|403|auth|refus/i.test(code))return {title:'Accès refusé par le fournisseur',message:'Vérifiez les identifiants et les restrictions de votre abonnement. Un refus d’accès ne permet pas à lui seul de conclure que le compte est expiré.',action:'sources'};if(/codec|decod|format|unsupported/i.test(code))return {title:'Format vidéo incompatible',message:'Le lecteur ne peut pas décoder ce flux. Essayez une autre version du contenu ou vérifiez les formats proposés par le fournisseur.',action:'retry'};if(/404|not_found|introuvable/i.test(code))return {title:'Contenu indisponible',message:'Ce contenu n’est plus accessible à l’adresse fournie. Actualisez votre source depuis Sources.',action:'sources'};if(/network|timeout|connect|réseau|offline/i.test(code))return {title:'Connexion au flux interrompue',message:'Vérifiez votre connexion Internet puis réessayez. Le serveur du fournisseur peut également être temporairement indisponible.',action:'retry'};return {title:'Lecture indisponible',message:'Le flux n’a pas pu être lu. Réessayez ou choisissez une autre version du contenu ; la cause exacte n’est pas fournie par le serveur.',action:'retry'};}
 let retryItem=null;
 function playerError(error,item){retryItem=item;const e=explain(error);if(!hooks){alert(e.message);return;}hooks.openDialog(`<div class="dialog-body"><div class="dialog-topline"><span class="pill">LECTURE</span><button class="close-button" data-focus data-action="close" aria-label="Fermer">×</button></div><h2 id="dialog-title">${esc(e.title)}</h2><p>${esc(e.message)}</p><div class="button-row">${e.action==='retry'&&item?'<button class="primary" data-focus data-comfort="retry">Réessayer</button>':''}<button class="secondary" data-focus data-action="page" data-id="sources">Gérer mes sources</button></div></div>`);}
 async function guide(source,id){if(!hooks)return;const version=++guideVersion;hooks.openDialog('<div class="dialog-body"><div class="dialog-topline"><h2 id="dialog-title">Guide TV</h2><button class="close-button" data-focus data-action="close" aria-label="Fermer le guide">×</button></div><div id="comfort-guide" role="status">Chargement du programme…</div></div>');try{const data=await hooks.request(`/api/sources/${source}/channels/${id}/epg`);const target=document.getElementById('comfort-guide');if(version!==guideVersion||!target)return;const time=p=>p?.start?new Intl.DateTimeFormat((globalThis.ApazI18n?.locale||'fr-FR'),{hour:'2-digit',minute:'2-digit'}).format(new Date(p.start*1000)):'';const program=(label,p)=>`<section class="guide-program"><span class="live-eyebrow">${label} ${esc(time(p))}</span><h3>${esc(p?.title||'Programme non renseigné')}</h3>${p?.description?`<p>${esc(p.description)}</p>`:''}</section>`;
  const catchupList=Array.isArray(data.catchup)&&data.catchup.length?`<section class="guide-catchup"><span class="live-eyebrow">REPLAY DISPONIBLE (${data.archiveDays||1} J)</span>${data.catchup.map(p=>{const durMin=Math.max(1,Math.round(((p.end||0)-(p.start||0))/60));return `<article class="catchup-row"><div><strong>${esc(p.title||'Programme')}</strong><small>${esc(time(p))} · ${durMin} min</small></div><button class="secondary" data-focus data-comfort="replay" data-source="${esc(source)}" data-id="${esc(id)}" data-start="${p.start}" data-dur="${durMin}" data-title="${esc(p.title||'')}">▶ Replay</button></article>`;}).join('')}</section>`:'';
  target.innerHTML=`<h3>${esc(data.channel||'Chaîne TV')}</h3>${data.available?(data.now?program('En cours',data.now):'<p>Programme en cours non renseigné.</p>')+(data.next?program('À suivre',data.next):'<p>Programme suivant non renseigné.</p>')+catchupList:`<p>${esc(data.message||'Le fournisseur ne fournit pas de guide pour cette chaîne.')}</p>`}`;}catch{const target=document.getElementById('comfort-guide');if(version===guideVersion&&target)target.textContent='Le guide est momentanément indisponible. La chaîne peut toujours être regardée.';}}
 document.addEventListener('change',event=>{const key=event.target.dataset?.comfortPref;if(key==='uiLanguage'){globalThis.ApazI18n?.set(event.target.value);return;}if(key==='lockAdult'){const par=readParental();par.lockAdult=event.target.checked;writeParental(par);hooks?.toast('Contrôle parental mis à jour');return;}if(key==='autoRefresh'){setAutoRefreshEnabled(event.target.checked);hooks?.toast('Préférence enregistrée');return;}if(!['audioLanguage','subtitleLanguage','autoNext'].includes(key))return;change({[key]:key==='autoNext'?event.target.checked:event.target.value});hooks?.toast('Préférence enregistrée');});
 document.addEventListener('submit',event=>{
  if(event.target.id==='apaz-parental-unlock-form'){
   event.preventDefault();
   const input=document.getElementById('apaz-parental-pin-input');
   const err=document.getElementById('apaz-parental-error');
   const val=String(input?.value||'').trim();
   if(pinHash(val)!==readParental().pinHash){if(err){err.textContent='Code PIN incorrect.';err.hidden=false;}input?.select();return;}
   parentalUnlocked=true;const cb=parentalCallback;parentalCallback=null;hooks?.closeDialog();hooks?.toast('Contrôle parental déverrouillé');if(cb)cb();return;
  }
  if(event.target.id==='apaz-parental-setup-form'){
   event.preventDefault();
   const mode=event.target.dataset.mode,fd=new FormData(event.target),err=document.getElementById('apaz-parental-setup-error');
   const par=readParental();
   if(par.pinHash&&pinHash(String(fd.get('currentPin')||'').trim())!==par.pinHash){if(err){err.textContent='Code PIN actuel incorrect.';err.hidden=false;}return;}
   if(mode==='disable'){par.pinHash=null;parentalUnlocked=false;writeParental(par);hooks?.closeDialog();hooks?.paint();hooks?.toast('Contrôle parental désactivé');return;}
   const np=String(fd.get('newPin')||'').trim(),cp=String(fd.get('confirmPin')||'').trim();
   if(!/^\d{4,6}$/.test(np)){if(err){err.textContent='Le code PIN doit contenir 4 à 6 chiffres.';err.hidden=false;}return;}
   if(np!==cp){if(err){err.textContent='Les deux codes PIN ne correspondent pas.';err.hidden=false;}return;}
   par.pinHash=pinHash(np);parentalUnlocked=false;writeParental(par);hooks?.closeDialog();hooks?.paint();hooks?.toast('Code PIN enregistré');
  }
 });
 document.addEventListener('click',event=>{const button=event.target.closest('[data-comfort]');if(!button)return;if(button.dataset.comfort==='license'){window.ApazLicense?.open();return;}if(button.dataset.comfort==='parental-set'){parentalApi.openSetup('set');return;}if(button.dataset.comfort==='parental-disable'){parentalApi.openSetup('disable');return;}if(button.dataset.comfort==='parental-lock'){parentalApi.lock();return;}if(button.dataset.comfort==='guide')guide(button.dataset.source,button.dataset.id);else if(button.dataset.comfort==='replay'){hooks?.closeDialog();window.ApazPlayer.open({source:button.dataset.source,kind:'channels',id:button.dataset.id,catchup:{start:Number(button.dataset.start),durationMin:Number(button.dataset.dur)||60,title:button.dataset.title||''}});}else if(button.dataset.comfort==='retry'&&retryItem){hooks.closeDialog();window.ApazPlayer.open(retryItem);}else if(button.dataset.comfort==='update-help')hooks?.openDialog(`<div class="dialog-body"><div class="dialog-topline"><span class="pill">MISE À JOUR MANUELLE</span><button class="close-button" data-focus data-action="close" aria-label="Fermer">×</button></div><h2 id="dialog-title">Garder ApazPlayer à jour</h2><p>Version installée : ${esc(info.version)}.</p><p>Récupérez la nouvelle version auprès de la personne qui vous a fourni ApazPlayer. Fermez le lecteur et l’application, puis installez le nouveau fichier par-dessus la version actuelle.</p><p>Conservez l’application existante : la désinstaller peut effacer ses données locales. Sous Android, la mise à jour doit utiliser la même signature que la version installée.</p></div>`);});
 document.addEventListener('error',event=>{if(event.target?.classList?.contains('channel-brand-image'))event.target.hidden=true;},true);
 window.ApazComfort={preferences,isAutoRefreshEnabled,change,trackPreference,settings,playerError,explain,guide,categories:categoriesApi,parental:parentalApi,series:{prepare,record,resume,last:lastEpisode,ended},init:callbacks=>{hooks=callbacks;const result=window.ApazDesktop?.info?.()||(window.ApazAndroid?.info?JSON.parse(window.ApazAndroid.info()):null);Promise.resolve(result).then(value=>{if(value){info=value;hooks.paint();checkRemoteUpdate();}}).catch(()=>{});}};
})();

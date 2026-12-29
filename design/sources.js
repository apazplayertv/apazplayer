/* Sources réelles : les identifiants restent sur le service local, jamais dans localStorage. */
(() => {
  'use strict';
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function read(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } }
  function save(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* État non sensible uniquement. */ } }
  const state = {sources:[],active:read('apaz-active-source',null),online:false,initializing:true,error:'',items:[],total:0,page:1,q:'',category:'',sort:'provider',quality:'',loading:false,channelError:'',importing:false,type:'xtream',inputMode:'url',abort:null};
  let hooks, searchTimer, lastPlayedChannel=null, currentPlayedChannel=null, epgCache=new Map(), epgFetchToken=0;
  const savedLiveFavorites=read('apaz-live-favorites',[]);
  let liveFavorites=Array.isArray(savedLiveFavorites)?savedLiveFavorites.filter(i=>i&&typeof i.id==='string'&&typeof i.source==='string'&&typeof i.name==='string'):[];
  const isLiveFavorite=channel=>liveFavorites.some(i=>i.source===state.active&&i.id===channel.id);
  function favoriteChannels(){const items=liveFavorites.filter(i=>i.source===state.active);return `<section class="live-favorites" aria-labelledby="live-favorites-title"><div class="live-section-heading"><div><span class="live-eyebrow">VOTRE SÉLECTION</span><h2 id="live-favorites-title">Mes chaînes favorites <span>${items.length}</span></h2></div><span class="live-favorites-hint">Un clic pour retrouver votre direct</span></div>${items.length?`<div class="imported-grid">${items.map(channelButton).join('')}</div>`:'<div class="live-favorites-empty"><span aria-hidden="true">☆</span><p>Votre télévision, à portée de main.<small>Appuyez sur l’étoile d’une chaîne pour la retrouver ici à chaque visite.</small></p></div>'}</section>`;}
  const active = () => state.sources.find(s=>s.id===state.active);
  function paint() {
    const element=document.activeElement, id=element?.id, start=element?.selectionStart, end=element?.selectionEnd;
    hooks.render();
    if(id){const replacement=document.getElementById(id);replacement?.focus();if(replacement?.setSelectionRange&&typeof start==='number')replacement.setSelectionRange(start,end);}
  }
  async function request(path, options={}) {
    if(location.protocol==='file:')throw new Error('Cette page a été ouverte comme un fichier. Lance Lancer-ApazPlayer.cmd puis utilise http://127.0.0.1:4174/ pour connecter ta source.');
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(), options.method==='POST'||/\/(movies|series)/.test(path)?100000:15000);
    const {signal:external,...rest}=options;
    const abort=()=>controller.abort(); external?.addEventListener('abort',abort,{once:true});
    try {
      const response=await fetch(path,{...rest,cache:'no-store',credentials:'same-origin',headers:{'Content-Type':'application/json',...(rest.headers||{})},signal:controller.signal});
      let body;try{body=await response.json();}catch{throw new Error('Le service des sources est indisponible. Recharge cette page depuis l’application locale.');}
      if(!response.ok)throw new Error(body.error||'L’opération n’a pas abouti. Réessaie.');
      return body;
    } catch(error) {
      if(error.name==='AbortError')throw new Error(external?.aborted?'Requête remplacée.':'Le chargement prend trop de temps. Réessaie dans un instant.');
      if(error instanceof TypeError)throw new Error('Le service local est injoignable. Vérifie qu’ApazPlayer est bien démarré puis recharge cette page.');
      throw error;
    } finally {clearTimeout(timer);external?.removeEventListener('abort',abort);}
  }
  async function sync() {
    const body=await request('/api/sources');state.sources=body.sources;state.online=true;state.error='';
    if(state.active&&!active()){state.active=null;save('apaz-active-source',null);}
    try{if(!state.active&&state.sources.length===1&&localStorage.getItem('apaz-active-source')===null){state.active=state.sources[0].id;save('apaz-active-source',state.active);}}catch{}
  }
  async function loadChannels() {
    state.abort?.abort();const controller=new AbortController();state.abort=controller;
    if(!active()){state.loading=false;state.items=[];state.total=0;return paint();}
    const sourceId=state.active;state.loading=true;state.channelError='';paint();
    const query=new URLSearchParams({q:state.q,category:state.category,sort:state.sort,quality:state.quality,page:String(state.page)});
    try {
      const body=await request(`/api/sources/${sourceId}/channels?${query}`,{signal:controller.signal});
      if(controller.signal.aborted||sourceId!==state.active)return;
      state.items=body.items;state.total=body.total;state.page=body.page;
      loadVisibleEpg(sourceId, body.items);
    } catch(error) {if(!controller.signal.aborted&&sourceId===state.active){state.items=[];state.channelError=error.message;}}
    finally {if(state.abort===controller){state.loading=false;paint();}}
  }
  async function loadVisibleEpg(sourceId, items) {
    const src=active();if(!src||src.id!==sourceId||src.type!=='xtream'||!Array.isArray(items)||!items.length)return;
    const token=++epgFetchToken;
    const missing=items.slice(0,18).map(i=>i.id).filter(id=>!epgCache.has(sourceId+':'+id));
    if(!missing.length)return;
    try {
      const body=await request(`/api/sources/${sourceId}/epg/batch`,{method:'POST',body:JSON.stringify({ids:missing})});
      if(token!==epgFetchToken||state.active!==sourceId)return;
      const map=body?.items||{};
      let updated=false;
      for(const [id,val] of Object.entries(map)){epgCache.set(sourceId+':'+id,val);if(val?.now)updated=true;}
      if(updated)paint();
    } catch {}
  }
  function badge() {
    const source=active();
    const label=document.querySelector('.source-label');
    if(label){label.innerHTML=`<span class="status-dot"></span><span class="active-source-name">${esc(source?.name||'Mon espace')}</span><span class="source-tag">${source?'CONNECTÉ':'À CONNECTER'}</span>`;label.title=source?.name||'Aucune source connectée';}
    const footer=document.querySelector('.prototype-label');if(footer)footer.textContent=source?'APAZPLAYER · LECTEUR CONNECTÉ':'APAZPLAYER · VOTRE ESPACE PERSONNEL';
  }
  function summary(source) {return `<div class="source-card-top"><span class="pill">${source.type==='xtream'?'XTREAM':'M3U'}</span><span class="source-health">● Connectée</span></div><h2>${esc(source.name)}</h2><p>${esc(source.host)}</p><div class="source-stats"><strong>${Number(source.channelCount).toLocaleString((globalThis.ApazI18n?.locale||'fr-FR'))}</strong><span>chaînes / entrées importées</span></div><p>${source.movieCount==null?'Films à charger':source.movieCount.toLocaleString((globalThis.ApazI18n?.locale||'fr-FR'))+' films'} · ${source.seriesCount==null?'Séries à charger':source.seriesCount.toLocaleString((globalThis.ApazI18n?.locale||'fr-FR'))+' séries'}</p>${source.account?.expiresAt?`<p>Compte fournisseur jusqu’au ${esc(new Intl.DateTimeFormat((globalThis.ApazI18n?.locale||'fr-FR'),{dateStyle:'medium'}).format(new Date(source.account.expiresAt*1000)))}</p>`:''}${source.warnings?.map(w=>`<div class="source-warning">${esc(w)}</div>`).join('')||''}`;}
  const isPaidLicense = () => (window.ApazLicense?.isPaidLicense ? window.ApazLicense.isPaidLicense() : true);
  const isAndroidPlay = () => {
    try {
      if (!window.ApazAndroid?.info) return false;
      const info = JSON.parse(window.ApazAndroid.info());
      return Boolean(info && (info.playStore === true || info.canSelfUpdate === false));
    } catch { return false; }
  };
  const canAddLocalSource = () => isPaidLicense() || isAndroidPlay();
  function cloudQrCard() {
    const lic = window.ApazLicense?.getState?.() || null;
    const qrImg = lic?.member_qr_data_url || lic?.qr_data_url || '';
    const memberCode = lic?.member_code || '';
    const paid = isPaidLicense();
    return `<section class="source-qr-card">
      <div class="source-qr-visual">
        ${qrImg ? `<img src="${esc(qrImg)}" alt="QR Code Espace Membre">` : `<div class="source-qr-placeholder">QR Code</div>`}
      </div>
      <div class="source-qr-info">
        <span class="pill">${paid ? 'ESPACE MEMBRE · ILLIMITÉ' : 'ESPACE MEMBRE'}</span>
        <h2>${paid ? 'Gérez vos playlists depuis votre téléphone' : 'Scannez pour ajouter votre playlist'}</h2>
        <p>${paid
          ? 'Ajoutez autant de playlists M3U ou Xtream que vous voulez depuis votre Espace Membre (ou en local), puis cliquez sur Actualiser.'
          : 'Pendant l’essai gratuit, ajoutez votre playlist directement depuis votre Espace Membre (1 playlist incluse). Une fois ajoutée, cliquez sur Actualiser pour la voir apparaître ici.'}</p>
        ${memberCode ? `<div class="source-qr-code">Code Membre : <code>${esc(memberCode)}</code> · <span>panel.apazplayer.com/vip</span></div>` : ''}
        <div class="button-row">
          <button class="primary" data-focus data-zone="content" data-source-action="sync-cloud">↻ Actualiser mes playlists</button>
          <button class="secondary" data-focus data-zone="content" data-source-action="open-qr">Agrandir le QR Code</button>
        </div>
      </div>
    </section>`;
  }
  function sourcesPage() {
    const paid = isPaidLicense();
    const canAdd = canAddLocalSource();
    const play = isAndroidPlay();
    const intro = paid
      ? 'Gérez vos playlists locales ou synchronisées depuis votre Espace Membre.'
      : (play
          ? 'Ajoutez votre playlist M3U ou compte Xtream directement sur cet appareil.'
          : 'Scannez le QR Code pour ajouter votre playlist depuis votre Espace Membre.');
    const note = paid
      ? 'Licence active : ajout local et playlists illimitées débloqués.'
      : (canAdd
          ? 'Mode essai : ajoutez votre playlist M3U ou Xtream directement sur cet appareil.'
          : 'Mode essai : l’ajout de playlist se fait via le QR Code / Espace Membre. Activez une licence pour débloquer l’ajout local illimité.');
    return `<div class="source-heading"><div><h1 class="page-title">Vos sources</h1><p class="page-intro">${intro}</p></div><div class="button-row">${canAdd ? '<button class="primary" data-focus data-zone="content" data-source-action="add">+ Ajouter une source</button>' : ''}<button class="${canAdd ? 'secondary' : 'primary'}" data-focus data-zone="content" data-source-action="sync-cloud">↻ Actualiser</button><button class="secondary" data-focus data-zone="content" data-source-action="open-qr">QR Code · Espace Membre</button></div></div>${!paid && !play ? cloudQrCard() : ''}${state.initializing?'<p role="status" class="source-note">Chargement des sources sauvegardées…</p>':''}${state.error?`<div class="source-error" role="alert">${esc(state.error)} <button class="text-button" data-focus data-source-action="retry">Réessayer</button></div>`:''}<div class="sources-grid">${state.sources.map(s=>`<section class="source-card ${s.id===state.active?'is-active':''}">${summary(s)}<div class="button-row"><button class="${s.id===state.active?'secondary':'primary'}" data-focus data-zone="content" data-source-action="activate" data-id="${s.id}">${s.id===state.active?'Voir les chaînes':'Utiliser cette source'}</button><button class="secondary" data-focus data-source-action="refresh" data-id="${s.id}">Actualiser</button><button class="secondary" data-focus data-source-action="push-cloud" data-id="${s.id}">☁ Cloud</button><button class="text-button" data-focus data-source-action="remove" data-id="${s.id}">Retirer</button></div></section>`).join('')}${!state.initializing&&!state.sources.length?(canAdd?'<div class="empty-state"><h2>Votre première source.</h2><p>Une URL M3U, un fichier M3U ou les trois informations de votre compte Xtream suffisent pour commencer.</p><div class="button-row"><button class="primary" data-focus data-zone="content" data-source-action="add">Ajouter ma source</button><button class="secondary" data-focus data-zone="content" data-source-action="open-qr">QR Code · Smartphone / Licence</button></div></div>':'<div class="empty-state"><h2>Votre première source.</h2><p>Scannez le QR Code ci-dessus depuis votre téléphone pour ajouter votre playlist sur votre Espace Membre, puis cliquez sur Actualiser.</p><div class="button-row"><button class="primary" data-focus data-zone="content" data-source-action="sync-cloud">↻ Actualiser mes playlists</button><button class="secondary" data-focus data-zone="content" data-source-action="open-qr">QR Code · Smartphone / Licence</button></div></div>'):''}</div><div class="source-local-note">${note}</div>`;
  }
  function epgBar(channel){
    const entry=epgCache.get(state.active+':'+channel.id);
    const now=entry?.now;if(!now||!now.title)return '';
    const t=Date.now()/1000,dur=Math.max(1,(now.end||0)-(now.start||0)),pct=Math.max(0,Math.min(100,Math.round(((t-(now.start||0))/dur)*100)));
    return `<span class="live-epg-now" title="${esc(now.title)}"><span class="live-epg-title">${esc(now.title)}</span><span class="live-epg-progress"><i style="width:${pct}%"></i></span></span>`;
  }
  function channelButton(channel) {const favorite=isLiveFavorite(channel);return `<article class="live-channel-card ${favorite?'is-favorite':''}"><button class="imported-channel" data-focus data-zone="content" data-source-action="channel-info" data-id="${esc(channel.id)}" aria-label="Regarder ${esc(channel.name)}"><span class="channel-logo"><span>${esc([...channel.name][0]||'▶')}</span>${channel.hasLogo?'<img class="channel-brand-image" loading="lazy" alt="" src="/api/sources/'+state.active+'/channels/'+channel.id+'/logo">':''}</span><span class="live-channel-text"><strong>${esc(channel.name)}${channel.archive?' <span class="replay-badge">REPLAY</span>':''}</strong><small>${esc(channel.category)}</small>${epgBar(channel)}<span class="live-watch">▶ Regarder</span></span></button><button class="guide-button" data-focus data-comfort="guide" data-source="${state.active}" data-id="${esc(channel.id)}" aria-label="Programme de ${esc(channel.name)}">${channel.archive?'Guide & Replay':'Programme'}</button><button class="live-favorite-toggle" data-focus data-source-action="favorite-channel" data-id="${esc(channel.id)}" aria-pressed="${favorite}" aria-label="${favorite?'Retirer des favoris':'Ajouter aux favoris'} : ${esc(channel.name)}">${favorite?'★':'☆'}</button></article>`;}
  function realPage(page) {
    const source=active();if(!source)return null;
    if(page==='categories')return window.ApazCategories.render(source);
    if(page==='accueil')return window.ApazExperience.home(source);
    if(page==='legacy-home')return `<section class="connected-hero"><span class="pill">VOTRE SOURCE EST CONNECTÉE</span><h1>${esc(source.name)}</h1><p>${source.channelCount.toLocaleString((globalThis.ApazI18n?.locale||'fr-FR'))} chaînes / entrées retrouvées · ${esc(source.host)}</p><div class="button-row"><button class="primary" data-focus data-zone="content" data-action="page" data-id="direct">Parcourir les chaînes →</button><button class="secondary" data-focus data-action="page" data-id="sources">Gérer mes sources</button></div></section><div class="section-heading"><h2>Votre catalogue importé</h2><span>Sans mélange avec la démonstration</span></div><div class="imported-grid">${state.items.slice(0,8).map(channelButton).join('')}</div>`;
    if(page==='direct'){const catApi=window.ApazComfort?.categories,parApi=window.ApazComfort?.parental;const orderedCats=catApi?catApi.orderAndFilter(source.id,'channels',source.categories||[]):source.categories||[];const visibleItems=state.items.filter(ch=>!catApi?.isHidden(source.id,'channels',ch.category)&&!parApi?.isHiddenAdult(ch.category));const qualityLabels={'':'Toutes les qualités',sd:'SD',hd:'HD',fhd:'FHD','4k':'4K / UHD',hevc:'HEVC',raw:'RAW'};const catButtons=`<button type="button" class="live-cat-btn ${state.category===''?'is-active':''}" data-focus data-source-action="select-category" data-id=""><span>Toutes les chaînes</span><small>${source.channelCount.toLocaleString((globalThis.ApazI18n?.locale||'fr-FR'))}</small></button>${orderedCats.map(c=>`<button type="button" class="live-cat-btn ${state.category===c.name?'is-active':''}" data-focus data-source-action="select-category" data-id="${esc(c.name)}"><span>${catApi?.isPinned(source.id,'channels',c.name)?'📌 ':''}${parApi?.isLocked(c.name)?'🔒 ':''}${esc(c.name)}</span><small>${c.count}</small></button>`).join('')}`;const hasFilter=Boolean(state.q||state.quality);return `${favoriteChannels()}<div class="live-split"><aside class="live-cats-panel" aria-label="Catégories TV">${catButtons}</aside><div class="live-main"><div class="catalog-toolbar live-toolbar"><label class="field"><span>Rechercher une chaîne</span><input id="source-channel-search" data-focus type="search" value="${esc(state.q)}" placeholder="Ex. M6, Canal+, TF1…"></label><label class="field"><span>Qualité</span><select id="source-quality" data-focus>${Object.entries(qualityLabels).map(([val,label])=>`<option value="${val}" ${state.quality===val?'selected':''}>${label}</option>`).join('')}</select></label><button type="button" class="secondary" data-focus data-action="page" data-id="categories">⚙ Gérer catégories</button></div>${state.channelError?`<div class="source-error" role="alert">${esc(state.channelError)} <button class="text-button" data-focus data-source-action="reload-channels">Réessayer</button></div>`:''}${state.loading?'<div class="catalog-loading" role="status">Chargement des chaînes…</div>':`<div class="catalog-result" role="status"><span>${state.category?`<strong>${esc(state.category)}</strong> · `:''}${state.total.toLocaleString((globalThis.ApazI18n?.locale||'fr-FR'))} résultat${state.total!==1?'s':''}${state.quality?` · <strong>${esc(qualityLabels[state.quality]||state.quality.toUpperCase())}</strong>`:''}</span>${hasFilter?'<button type="button" class="text-button filter-reset" data-focus data-source-action="clear-filters">✕ Réinitialiser</button>':''}</div><div class="imported-grid">${visibleItems.map(channelButton).join('')}</div>${!visibleItems.length?'<p class="source-note">Aucune chaîne ne correspond à ces critères.</p>':''}`}<div class="pagination"><button type="button" class="secondary" data-focus data-source-action="previous" ${state.page<=1||state.loading?'disabled':''}>← Précédent</button><span>Page ${state.page} / ${Math.max(1,Math.ceil(state.total/50))}</span><button type="button" class="secondary" data-focus data-source-action="next" ${state.page*50>=state.total||state.loading?'disabled':''}>Suivant →</button></div><p class="source-note">Sélectionne une chaîne pour démarrer la lecture.</p></div></div>`;}
    if(page==='films'||page==='series')return window.ApazLibrary.render(page,source);
    if(page==='favoris')return window.ApazExperience.favorites(source);
    if(['legacy-favoris'].includes(page))return `<h1 class="page-title">${page==='films'?'Films':page==='series'?'Séries':'Favoris'}</h1><div class="empty-state"><h2>Votre source est bien connectée.</h2><p>${page==='favoris'?'Les favoris de vos chaînes seront intégrés avec le lecteur. Les favoris fictifs restent dans la démonstration.':'Cette étape importe le catalogue des chaînes. La connexion des films, séries et épisodes sera ajoutée ensuite.'}</p><button class="primary" data-focus data-action="page" data-id="direct">Voir mes chaînes</button></div>`;
    return null;
  }
  function sourceForm() {
    const previousName=document.querySelector('#source-form [name="name"]')?.value||'';
    const type=state.type;
    const fileChoice=`<button type="button" class="chip" data-focus data-source-action="input-mode" data-id="file" aria-pressed="${state.inputMode==='file'}">Fichier M3U</button>`;
    hooks.openDialog(`<div class="dialog-body"><div class="dialog-topline"><span class="pill">VOTRE CATALOGUE</span><button class="close-button" data-focus data-action="close" aria-label="Fermer l’ajout de source">×</button></div><h2 id="dialog-title">Ajouter une source</h2><p>Utilisez les informations fournies avec votre compte ou votre playlist.</p><div class="filter-row" aria-label="Type de source"><button class="chip" data-focus data-source-action="form-type" data-id="xtream" aria-pressed="${type==='xtream'}">Compte Xtream</button><button class="chip" data-focus data-source-action="form-type" data-id="m3u" aria-pressed="${type==='m3u'}">Playlist M3U</button></div><form id="source-form"><label class="field"><span>Nom de la source</span><input id="source-name" name="name" data-focus required maxlength="80" placeholder="Ex. Mon salon" autocomplete="off"></label>${type==='m3u'?`<div class="filter-row"><button type="button" class="chip" data-focus data-source-action="input-mode" data-id="url" aria-pressed="${state.inputMode==='url'}">Lien de playlist</button>${fileChoice}</div>${state.inputMode==='url'?'<label class="field"><span>Adresse de la playlist M3U</span><input name="url" data-focus required type="url" inputmode="url" autocapitalize="none" placeholder="https://votre-fournisseur/playlist.m3u" autocomplete="off" spellcheck="false"><small>Collez le lien complet, avec ses paramètres éventuels.</small></label>':'<label class="field"><span>Fichier de playlist</span><input name="file" data-focus type="file" required accept=".m3u,.m3u8,text/plain,audio/x-mpegurl"><small>Le fichier est lu localement. Taille maximale : 64 Mo.</small></label>'}`:'<label class="field"><span>Adresse du serveur</span><input name="server" data-focus required type="url" inputmode="url" autocapitalize="none" placeholder="http://votre-serveur:8080" autocomplete="off" spellcheck="false"><small>Incluez le port si votre fournisseur en indique un.</small></label><div class="source-two-fields"><label class="field"><span>Nom d’utilisateur</span><input name="username" data-focus required autocapitalize="none" autocorrect="off" autocomplete="off" spellcheck="false"></label><label class="field"><span>Mot de passe</span><input name="password" data-focus required autocapitalize="none" autocorrect="off" type="password" autocomplete="off"></label></div>'}<div id="source-form-error" class="source-error" role="alert" hidden></div><div id="source-form-status" class="source-note" role="status" aria-live="polite"></div><div class="button-row source-form-actions"><button type="submit" class="primary" data-focus>Vérifier et ajouter</button><button type="button" class="secondary" data-focus data-action="close">Annuler</button></div><small class="source-privacy">${'Les informations sont transmises à votre fournisseur par le service local, puis sauvegardées chiffrées sur ce PC.'}</small></form></div>`);
    const nameInput=document.getElementById('source-name');if(nameInput)nameInput.value=previousName;nameInput?.focus();
  }
  async function submit(form) {
    if(state.importing)return;
    const fields=new FormData(form), payload={type:state.type,name:fields.get('name')?.trim()};
    const error=document.getElementById('source-form-error'),status=document.getElementById('source-form-status');
    error.hidden=true;state.importing=true;
    const controls=[...document.getElementById('dialog').querySelectorAll('button,input')];controls.forEach(el=>el.disabled=true);
    status.textContent='Connexion au fournisseur et vérification du catalogue… Cela peut prendre jusqu’à une minute.';
    try {
      if(state.type==='xtream'){payload.server=fields.get('server')?.trim();payload.username=fields.get('username')?.trim();payload.password=fields.get('password');}
      else if(state.inputMode==='file'){const file=fields.get('file');if(!file?.size)throw new Error('Choisis un fichier M3U non vide.');if(file.size>64*1024*1024)throw new Error('Le fichier dépasse 64 Mo.');payload.text=await file.text();payload.filename=file.name;}
      else payload.url=fields.get('url')?.trim();
      const body=await request('/api/sources',{method:'POST',body:JSON.stringify(payload)});
      state.sources=state.sources.filter(s=>s.id!==body.source.id).concat(body.source);state.online=true;state.error='';state.active=body.source.id;save('apaz-active-source',state.active);state.page=1;state.q='';state.category='';state.items=[];
      state.importing=false;hooks.closeDialog();hooks.setPage('direct');await loadChannels();document.getElementById('source-channel-search')?.focus();hooks.toast(`${body.source.channelCount.toLocaleString((globalThis.ApazI18n?.locale||'fr-FR'))} chaînes / entrées importées`);
    } catch(problem) {error.textContent=problem.message;error.hidden=false;status.textContent='';}
    finally {state.importing=false;controls.forEach(el=>el.disabled=false);}
  }
  async function activate(id) {state.active=id;save('apaz-active-source',id);state.items=[];state.q='';state.category='';state.page=1;hooks.setPage('direct');await loadChannels();document.getElementById('source-channel-search')?.focus();}
  async function autoRefresh() {
    if(window.ApazComfort?.isAutoRefreshEnabled?.()===false)return;
    const source=active();if(!source||state.autoRefreshing||!(Date.now()-Date.parse(source.updatedAt)>=6*3600*1000))return;
    state.autoRefreshing=true;
    try {
      const body=await request(`/api/sources/${source.id}/refresh`,{method:'POST',body:'{}'});
      if(!state.sources.some(s=>s.id===source.id))return;
      state.sources=state.sources.map(s=>s.id===source.id?body.source:s);
      window.ApazLibrary.invalidate(source.id);window.ApazExperience.invalidate(source.id);window.ApazCategories?.invalidate(source.id);
      paint();
    } catch {/* L’actualisation automatique reste silencieuse : le catalogue déjà chargé continue de fonctionner. */}
    finally {state.autoRefreshing=false;}
  }
  async function refresh(id) {
    const source=state.sources.find(s=>s.id===id);if(!source)return;
    hooks.openDialog(`<div class="dialog-body"><span class="pill">ACTUALISATION</span><h2 id="dialog-title">${esc(source.name)}</h2><p id="refresh-status" role="status">Vérification du fournisseur et mise à jour du catalogue…</p><div id="refresh-actions"></div></div>`);
    state.importing=true;
    try {const body=await request(`/api/sources/${id}/refresh`,{method:'POST',body:'{}'});state.sources=state.sources.map(s=>s.id===id?body.source:s);window.ApazLibrary.invalidate(id);window.ApazExperience.invalidate(id);window.ApazCategories?.invalidate(id);document.getElementById('refresh-status').textContent=`Catalogue actualisé : ${body.source.channelCount.toLocaleString((globalThis.ApazI18n?.locale||'fr-FR'))} chaînes / entrées.`;if(state.active===id)await loadChannels();}
    catch(error){document.getElementById('refresh-status').textContent=error.message;}
    finally {state.importing=false;document.getElementById('refresh-actions').innerHTML='<button class="primary" data-focus data-action="close">Fermer</button>';document.querySelector('#refresh-actions button')?.focus();paint();}
  }
  function askRemove(id) {const source=state.sources.find(s=>s.id===id);if(!source)return;hooks.openDialog(`<div class="dialog-body"><h2 id="dialog-title">Retirer ${esc(source.name)} ?</h2><p>Cette source sera retirée de cet appareil. Votre abonnement chez le fournisseur reste inchangé.</p><div id="remove-error" role="alert" class="source-error" hidden></div><div class="button-row"><button class="secondary" data-focus data-action="close">Garder la source</button><button class="primary" data-focus data-source-action="confirm-remove" data-id="${id}">Retirer la source</button></div></div>`);}
  async function remove(id) {if(state.importing)return;state.importing=true;try{await request(`/api/sources/${id}/remove`,{method:'POST',body:'{}'});state.sources=state.sources.filter(s=>s.id!==id);if(state.active===id){state.active=null;state.abort?.abort();save('apaz-active-source',null);}state.importing=false;hooks.closeDialog();hooks.setPage('sources');hooks.toast('Source retirée de cet appareil');}catch(error){const box=document.getElementById('remove-error');box.hidden=false;box.textContent=error.message;}finally{state.importing=false;}}
  function buildChannelPayload(id){
    const list=state.items.length?state.items:liveFavorites.filter(i=>i.source===state.active);
    const idx=list.findIndex(c=>c.id===id);
    const ch=idx>=0?list[idx]:liveFavorites.find(i=>i.source===state.active&&i.id===id);
    const prev=idx>0?list[idx-1]:(list.length>1?list[list.length-1]:null);
    const next=idx>=0&&idx+1<list.length?list[idx+1]:(list.length>1?list[0]:null);
    if(currentPlayedChannel&&currentPlayedChannel.id!==id)lastPlayedChannel=currentPlayedChannel;
    const payload={source:state.active,kind:'channels',id,...(prev&&prev.id!==id?{prevChannel:{source:state.active,kind:'channels',id:prev.id,name:prev.name}}:{}) ,...(next&&next.id!==id?{nextChannel:{source:state.active,kind:'channels',id:next.id,name:next.name}}:{}) ,...(lastPlayedChannel&&lastPlayedChannel.id!==id?{lastChannel:{source:state.active,kind:'channels',id:lastPlayedChannel.id,name:lastPlayedChannel.name}}:{})};
    currentPlayedChannel={source:state.active,kind:'channels',id,name:ch?.name||''};
    return {payload,category:ch?.category||''};
  }
  function channelInfo(id) {
    const {payload,category}=buildChannelPayload(id);
    const openCh=()=>window.ApazPlayer.open(payload);
    if(window.ApazComfort?.parental&&category)window.ApazComfort.parental.guard(category,openCh);
    else openCh();
  }
  function toggleChannelFavorite(id){const channel=state.items.find(i=>i.id===id)||liveFavorites.find(i=>i.source===state.active&&i.id===id);if(!channel)return;const adding=!isLiveFavorite(channel);const entry={source:state.active,id:channel.id,name:channel.name,category:channel.category||'',hasLogo:Boolean(channel.hasLogo),updated_at:Date.now()};if(adding){liveFavorites.unshift({...entry,deleted:false});window.ApazLibrarySync?.addLiveFavorite?.(entry);}else{liveFavorites=liveFavorites.filter(i=>!(i.source===state.active&&i.id===id));window.ApazLibrarySync?.removeLiveFavorite?.(entry);}save('apaz-live-favorites',liveFavorites);paint();document.querySelectorAll('.live-favorite-toggle').forEach(b=>{if(b.dataset.id===id&&!document.activeElement?.matches('.live-favorite-toggle'))b.focus({preventScroll:true});});hooks.toast(adding?'Chaîne ajoutée aux favoris':'Chaîne retirée des favoris');}
  function emptyCatalogue(){
    if(state.initializing)return '<section class="empty-state" role="status"><h2>Chargement de votre espace…</h2></section>';
    if(state.error)return `<section class="empty-state"><h2>Votre catalogue est indisponible</h2><p role="alert">${esc(state.error)}</p><button class="primary" data-focus data-source-action="retry">Réessayer</button></section>`;
    if(state.sources.length)return '<section class="empty-state"><h1>Choisissez votre source</h1><p>Sélectionnez une source pour retrouver votre catalogue.</p><button class="primary" data-focus data-action="page" data-id="sources">Voir mes sources</button></section>';
    const canAdd = canAddLocalSource();
    return `<section class="empty-state"><span class="pill">BIENVENUE SUR APAZPLAYER</span><h1>Votre catalogue commence ici</h1><p>${canAdd ? 'Ajoutez votre playlist M3U (URL ou fichier) ou votre compte Xtream directement sur cet appareil pour retrouver vos chaînes, films et séries.' : 'Scannez le QR Code dans Sources pour gérer vos playlists depuis votre Espace Membre.'}</p><div class="button-row">${canAdd ? '<button class="primary" data-focus data-source-action="add">+ Ajouter ma première source</button>' : '<button class="primary" data-focus data-action="page" data-id="sources">Aller dans Sources</button>'}<button class="secondary" data-focus data-source-action="open-qr">QR Code · Espace Membre</button></div><p>Aucun contenu n’est fourni par ApazPlayer.</p></section>`;
  }
  window.ApazSources = {
    async init(callbacks) {hooks=callbacks;window.ApazComfort?.init({...hooks,request,paint,active});window.ApazLibrary.init({request,paint,openDialog:hooks.openDialog,active});window.ApazCategories?.init({request,paint,active,toast:hooks.toast,setPage:hooks.setPage,channels:category=>{state.category=category;state.q='';state.page=1;state.items=[];hooks.setPage('direct');loadChannels();}});window.ApazExperience.init({request,paint,active,openDialog:hooks.openDialog});if(location.protocol==='file:'){const notice=document.createElement('div');notice.className='source-launch-notice';notice.innerHTML='<strong>Ouvrir ApazPlayer pour connecter une source</strong><span>Cette copie affiche seulement l’interface. Lance Lancer-ApazPlayer.cmd, puis utilise l’application locale.</span><a href="http://127.0.0.1:4174/">Ouvrir l’application locale →</a>';document.body.prepend(notice);}try{await sync();}catch(error){state.error=error.message;}finally{state.initializing=false;paint();try{window.dispatchEvent(new CustomEvent('apaz:sources-ready',{detail:{hasSource:state.sources.length>0||Boolean(active())}}));}catch{}}if(active())await loadChannels();autoRefresh();},
    renderPage(page) {if(page==='sources')return sourcesPage();if(!active()&&['accueil','direct','films','series','favoris','categories'].includes(page))return emptyCatalogue();return realPage(page);},
    isReady:()=>!state.initializing,
    hasAnySource:()=>state.sources.length>0||Boolean(active()),
    isActive:()=>Boolean(active()), name:()=>esc(active()?.name||'Aucune source'), badge,
    isBusy:()=>state.importing,
    search() {if(active())window.ApazExperience.search();else hooks.openDialog(`<div class="dialog-body"><h2 id="dialog-title">Ajoutez votre première source</h2><p>La recherche sera disponible une fois votre playlist M3U ou compte Xtream connecté.</p><button class="primary" data-focus data-source-action="add">Ajouter une source</button><button class="secondary" data-focus data-action="close">Fermer</button></div>`);},
    add:()=>{if(!canAddLocalSource()){hooks?.toast?.('Scannez le QR Code pour ajouter votre playlist depuis votre Espace Membre (ou activez une licence pour l’ajout local).');window.ApazLicense?.open?.();return;}state.type='xtream';state.inputMode='url';sourceForm();}
  };
  document.addEventListener('submit',event=>{if(event.target.id==='source-form'){event.preventDefault();submit(event.target);}});
  document.addEventListener('click',async event=>{
    const button=event.target.closest('[data-source-action]');if(!button||!hooks||state.importing)return;
    const {sourceAction:action,id}=button.dataset;
    if(action==='add')window.ApazSources.add();
    else if(action==='open-qr')window.ApazLicense?.open?.();
    else if(action==='sync-cloud'){
      try{
        hooks.toast('Synchronisation de vos playlists…');
        await window.ApazLicense?.syncNow?.();
        await sync();
        paint();
        hooks.toast(state.sources.length ? `${state.sources.length} source(s) synchronisée(s)` : 'Aucune nouvelle playlist trouvée sur votre Espace Membre');
      }catch(error){hooks.toast(error?.message||'Impossible de synchroniser pour le moment.');}
    }
    else if(action==='form-type'){state.type=id;sourceForm();}
    else if(action==='input-mode'){state.inputMode=id;sourceForm();}
    else if(action==='activate')await activate(id);
    else if(action==='refresh')await refresh(id);
    else if(action==='push-cloud'){
      const lic=window.ApazLicense?.getState?.();
      const token=lic?.device_token||'';
      if(!token){hooks.toast('Activez d’abord votre appareil via le QR Code.');return;}
      button.disabled=true;const prevLabel=button.textContent;button.textContent='Envoi…';
      try{
        const res=await request(`/api/sources/${id}/push-cloud`,{method:'POST',body:JSON.stringify({device_token:token})});
        if(res.already_exists)hooks.toast('Déjà présente dans le cloud.');
        else if(res.synced)hooks.toast('Envoyée vers le cloud et partagée sur vos appareils.');
        else hooks.toast('Playlist envoyée vers le cloud.');
      }catch(err){hooks.toast(err.message||'Impossible d’envoyer vers le cloud.');}
      finally{button.disabled=false;button.textContent=prevLabel;}
    }
    else if(action==='remove')askRemove(id);
    else if(action==='confirm-remove')await remove(id);
    else if(action==='demo'){state.abort?.abort();state.active=null;state.items=[];save('apaz-active-source',null);hooks.setPage('accueil');}
    else if(action==='channel-info')channelInfo(id);
    else if(action==='favorite-channel')toggleChannelFavorite(id);
    else if(action==='reload-channels')await loadChannels();
    else if(action==='clear-filters'){state.q='';state.quality='';state.page=1;await loadChannels();}
    else if(action==='select-category'){
      const val=id||'';
      const panel=document.querySelector('.live-cats-panel');
      const savedTop=panel?.scrollTop||0, savedLeft=panel?.scrollLeft||0;
      const apply=async()=>{
        state.category=val;state.page=1;
        await loadChannels();
        requestAnimationFrame(()=>{
          const nextPanel=document.querySelector('.live-cats-panel');
          if(nextPanel){nextPanel.scrollTop=savedTop;nextPanel.scrollLeft=savedLeft;}
          const activeBtn=nextPanel?.querySelector('.live-cat-btn.is-active');
          activeBtn?.scrollIntoView({block:'nearest',inline:'center',behavior:'smooth'});
        });
      };
      if(val&&window.ApazComfort?.parental?.isLocked(val)){window.ApazComfort.parental.guard(val,apply);return;}
      await apply();
    }
    else if(action==='previous'||action==='next'){const nextPage=Math.max(1,state.page+(action==='next'?1:-1));if(nextPage===state.page)return;state.page=nextPage;await loadChannels();const startY=window.scrollY||document.documentElement?.scrollTop||0;const anchor=document.querySelector('#content .catalog-result, #content .imported-grid');const nav=document.querySelector('.sidebar');const navOffset=nav&&getComputedStyle(nav).position==='sticky'?Math.ceil(nav.getBoundingClientRect().height+22):14;const targetY=anchor?Math.max(0,Math.round(anchor.getBoundingClientRect().top+startY-navOffset)):0;const reduce=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;if(Math.abs(startY-targetY)<=2||reduce){window.scrollTo(0,targetY);if(window.ApazTV?.focusTop)window.ApazTV.focusTop(true);}else{const t0=performance.now();const step=now=>{const p=Math.min(1,(now-t0)/280);window.scrollTo(0,Math.round(startY+(targetY-startY)*(1-Math.pow(1-p,3))));if(p<1)requestAnimationFrame(step);else if(window.ApazTV?.focusTop)window.ApazTV.focusTop(true);};requestAnimationFrame(step);}}
    else if(action==='retry'){try{await sync();}catch(error){state.error=error.message;}paint();}
  });
  document.addEventListener('input',event=>{if(event.target.id==='source-channel-search'){state.q=event.target.value;state.page=1;clearTimeout(searchTimer);searchTimer=setTimeout(loadChannels,300);}});
  window.addEventListener('apaz:license-updated',()=>{if(!hooks)return;const page=document.querySelector('.nav-button[aria-current="page"]')?.dataset.id;if(page==='sources'||page==='reglages')paint();});
  window.addEventListener('apaz:library-synced',()=>{liveFavorites=read('apaz-live-favorites',[]);if(!hooks)return;const page=document.querySelector('.nav-button[aria-current="page"]')?.dataset.id;if(page!=='direct')return;if(document.activeElement?.matches?.('input,textarea,select'))return;const sy=window.scrollY||0;paint();if(sy>0)try{window.scrollTo({top:sy,left:0,behavior:'instant'});}catch{window.scrollTo(0,sy);}});
  document.addEventListener('change',event=>{if(event.target.id==='source-category'){const val=event.target.value;const apply=()=>{state.category=val;state.page=1;loadChannels();};if(val&&window.ApazComfort?.parental?.isLocked(val)){event.target.value=state.category;window.ApazComfort.parental.guard(val,apply);return;}apply();}else if(event.target.id==='source-quality'){state.quality=event.target.value;state.page=1;loadChannels();}else if(event.target.id==='source-sort'){state.sort=event.target.value;state.page=1;loadChannels();}});
})();

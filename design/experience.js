/* Interface éditoriale : données de la source active, historique et liste locale. */
(() => {
  'use strict';
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const clean=v=>String(v||'').replace(/^(?:4K-NF|4K|FR|NF|VIP)\s*[-:]\s*/i,'').replace(/\s*\(\d{4}\)\s*$/,'');
  function read(key){try{const a=JSON.parse(localStorage.getItem(key));return Array.isArray(a)?a.filter(x=>x&&/^[a-f0-9]{32}$/.test(x.source)&&/^[a-f0-9]{24}$/.test(x.id)&&['movies','series','channels'].includes(x.kind)).slice(0,100):[];}catch{return [];}}
  function save(key,value){try{localStorage.setItem(key,JSON.stringify(value));}catch{}}
  let hooks,searchTimer,searchVersion=0;let searchItems=[];const caches=new Map();let list=read('apaz-my-list'),history=read('apaz-watch-history');
  const same=(a,b)=>a.source===b.source&&a.kind===b.kind&&a.id===b.id;
  const listed=item=>list.some(x=>same(x,item));
  function localDay(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
  function dailyHash(value){let h=2166136261;for(const char of value)h=Math.imul(h^char.charCodeAt(0),16777619);return h>>>0;}
  function dailyKey(source){return 'apaz-daily-features:'+source.id;}
  function storedDaily(source,day){try{const saved=JSON.parse(localStorage.getItem(dailyKey(source)));const valid=(items,max,kind)=>Array.isArray(items)&&items.length<=max&&items.every(i=>i&&i.source===source.id&&(kind?i.kind===kind:['movies','series'].includes(i.kind))&&/^[a-f0-9]{24}$/.test(i.id)&&typeof i.name==='string');if(saved?.day===day&&saved.version===(source.updatedAt||'')&&valid(saved.items,5)&&Array.isArray(saved.recent)&&valid(saved.recent,12)&&(!saved.movies||valid(saved.movies,12,'movies'))&&(!saved.series||valid(saved.series,12,'series')))return saved;}catch{}return null;}
  function storedFeatures(source,day){return storedDaily(source,day)?.items||null;}
  async function dailyFeatures(source,c,results){
    const saved=storedDaily(source,c.day);if(saved&&saved.movies&&saved.series){c.movies=saved.movies;c.series=saved.series;c.recent=saved.recent;return saved.items;}
    const chosen=[],shelves={movies:[],series:[]},recent=[];
    for(const [index,kind,count] of [[0,'movies',3],[1,'series',2]]){
      const result=results[index];if(result.status!=='fulfilled')continue;
      const data=result.value;let pool=[...(data.items||[])];
      const pages=Math.ceil(Number(data.catalogueTotal||data.total||0)/Number(data.pageSize||36));
      if(pages>1){const page=2+dailyHash(source.id+'|'+c.day+'|'+kind)%Math.min(pages-1,100000);try{const extra=await hooks.request(`/api/sources/${source.id}/${kind}?page=${page}`);pool.push(...extra.items);}catch{/* La première page reste disponible. */}}
      pool=[...new Map(pool.map(i=>[i.id,{...i,source:source.id,kind}])).values()];
      let fresh=[];
      if(kind==='movies')try{const pagesAdded=await Promise.all([1,2].map(n=>hooks.request(`/api/sources/${source.id}/${kind}?sort=added&page=${n}`)));fresh=[...new Map(pagesAdded.flatMap(r=>r.items||[]).filter(i=>Number(i.added)>0).map(i=>[i.id,{...i,source:source.id,kind}])).values()];}catch{/* Sans date d’ajout, la sélection du jour reste aléatoire. */}
      recent.push(...fresh.slice(0,12));
      const seen=new Set(history.filter(i=>i.source===source.id&&i.kind===kind).map(i=>i.id));
      const daily=(a,b)=>Number(seen.has(a.id))-Number(seen.has(b.id))||dailyHash(source.id+'|'+c.day+'|'+a.id)-dailyHash(source.id+'|'+c.day+'|'+b.id)||a.id.localeCompare(b.id);
      pool.sort(daily);fresh.sort(daily);
      const featured=saved?.items.filter(i=>i.kind===kind)||(fresh.length?fresh:pool).slice(0,count);
      chosen.push(...featured);
      const featuredIds=new Set(featured.map(i=>i.id));
      shelves[kind]=[...pool.filter(i=>!featuredIds.has(i.id)),...pool.filter(i=>featuredIds.has(i.id))].slice(0,12);
    }
    c.movies=shelves.movies;c.series=shelves.series;c.recent=recent.sort((a,b)=>b.added-a.added).slice(0,12);shelves.recent=c.recent;
    if(chosen.length&&!c.errors.length&&!results.some(r=>r.status==='fulfilled'&&r.value.import?.status==='loading'))save(dailyKey(source),{day:c.day,version:source.updatedAt||'',items:chosen,...shelves});
    return chosen;
  }
  function homeChannels(source,c){
    let favorites=[];try{const value=JSON.parse(localStorage.getItem('apaz-live-favorites'));if(Array.isArray(value))favorites=value;}catch{}
    const valid=i=>i&&i.source===source.id&&/^[a-f0-9]{24}$/.test(i.id)&&typeof i.name==='string'&&!/^#+/.test(i.name);
    const candidates=[...favorites.filter(valid).map(i=>({...i,kind:'channels',shortcut:'favorite'})),...history.filter(i=>i.kind==='channels'&&valid(i)).map(i=>({...i,name:historyTitle(i),shortcut:'recent'})),...c.channels.filter(i=>!/^#+/.test(i.name))];
    const unique=new Map();for(const item of candidates){if(!unique.has(item.id))unique.set(item.id,item);if(unique.size===8)break;}
    c.homeChannels=[...unique.values()];
    return c.homeChannels;
  }
  function checkDailyChange(){const source=hooks?.active(),c=source&&caches.get(source.id);if(c&&document.visibilityState!=='hidden'&&(c.day!==localDay()||c.importing)){if(c.day===localDay()&&!c.loading)load(source,c);else hooks.paint();}}
  const validTitle=value=>typeof value==='string'&&value.trim()&&!['contenu','undefined','null'].includes(value.trim().toLowerCase());
  const historyTitle=item=>validTitle(item.title)?item.title:validTitle(item.name)?item.name:item.kind==='channels'?'Chaîne à retrouver':'Titre à retrouver';
  const positionKey=item=>'apaz-position:'+item.source+':'+item.kind+':'+item.id+':'+(item.episode||'');
  function progress(item){let position=Number(item.position)||0;try{const saved=localStorage.getItem(positionKey(item));if(saved!==null)position=Number(saved)||0;}catch{}return {position:Math.max(0,position),duration:Math.max(0,Number(item.duration)||0)};}
  const minutes=value=>Math.max(1,Math.ceil(value/60))+' min';
  function resumeLabel(item){const p=progress(item);return p.duration>p.position?minutes(p.duration-p.position)+' restantes':p.position>0?'Reprendre à '+minutes(p.position):'Reprendre la lecture';}
  function channelLogo(sourceId,item,label){const initial=esc([...(label||'▶').trim()][0]||'▶');const src=item.logoUrl||(item.hasLogo!==false?`/api/sources/${sourceId}/channels/${item.id}/logo`:'');return `<span class="live-rail-logo channel-logo"><span>${initial}</span>${src?`<img class="channel-brand-image" loading="lazy" alt="" src="${src}">`:''}</span>`;}
  function recentChannels(items){if(!items.length)return '';return `<section class="shelf"><div class="shelf-heading"><h2>Chaînes récemment regardées</h2><button class="shelf-more" data-focus data-action="page" data-id="direct">Toutes les chaînes ›</button></div><div class="live-rail">${items.map(item=>{const label=clean(historyTitle(item));return `<button data-focus data-experience="recent-live" data-source="${item.source}" data-kind="channels" data-id="${item.id}" aria-label="Regarder ${esc(historyTitle(item))}"><span class="live-rail-head">${channelLogo(item.source,item,label)}<span class="live-pill">● DIRECT</span></span><strong>${esc(label)}</strong><small>Regarder en direct</small></button>`;}).join('')}</div></section>`;}
  const posterTried=new Set();
  const titleTried=new Set();
  async function repairHistory(source,c){
    if(c.loading||c.historyRepairing)return;c.historyRepairing=true;let changed=false;
    try{
      for(const item of history.filter(i=>i.source===source.id)){
        const rkey=item.source+':'+item.kind+':'+item.id+':'+(item.episode||'');
        if(!validTitle(item.title)&&!validTitle(item.name)&&!titleTried.has(rkey)){
          titleTried.add(rkey);
          const known=c[item.kind]?.find(i=>i.id===item.id);
          let title=known?.name;
          try{
            if(window.ApazDesktop){const data=await hooks.request('/api/playback/resolve',{method:'POST',body:JSON.stringify({source:item.source,kind:item.kind,id:item.id,episode:item.episode})});title=data.title;if(data.duration)item.duration=data.duration;}
            else if(!title&&item.kind!=='channels'){const data=await hooks.request(`/api/sources/${item.source}/${item.kind}/${item.id}`);title=data.item?.name;if(item.episode){for(const season of data.seasons||[]){const episode=season.episodes?.find(e=>e.id===item.episode);if(episode){title+=' — '+episode.title;break;}}}}
          }catch{/* Les entrées non résolues sont conservées pour une prochaine visite. */}
          if(validTitle(title)){item.title=title;item.name=title;changed=true;}
        }
        const hasUnsafeHttpPoster=typeof item.posterUrl==='string'&&/^http:\/\//i.test(item.posterUrl);
        if(item.kind!=='channels'&&!item.deleted&&!item.completed&&(!item.posterUrl||hasUnsafeHttpPoster)&&!posterTried.has(rkey)){
          posterTried.add(rkey);
          if(hasUnsafeHttpPoster)delete item.posterUrl;
          const known=c[item.kind]?.find(i=>i.id===item.id);
          if(known?.posterUrl&&!/^http:\/\//i.test(known.posterUrl)){item.posterUrl=known.posterUrl;changed=true;continue;}
          const raw=String(item.title||item.name||'').trim();
          const seriesCandidates=item.kind==='series'?[
            raw.split(' / ')[0],
            raw.includes(' · ')?raw.split(' · ').slice(1).join(' · '):'',
            raw.replace(/^[^·]*·\s*/,'').replace(/\s*[-—–]\s*S\d{1,2}\s*E\d{1,3}\b.*$/i,''),
            clean(raw.replace(/^[^·]*·\s*/,'').replace(/\s*[-—–]\s*S\d{1,2}\s*E\d{1,3}\b.*$/i,'')).replace(/\s*\([A-Z]{2,3}\)\s*$/,'')
          ]:[raw];
          const seenQ=new Set();
          let foundLocal=false;
          for(const cand of seriesCandidates){
            const q=String(cand||'').trim();
            if(q.length<2||seenQ.has(q.toLowerCase()))continue;
            seenQ.add(q.toLowerCase());
            try{
              const data=await hooks.request(`/api/sources/${item.source}/${item.kind}?q=${encodeURIComponent(q)}`);
              const norm=s=>String(s||'').trim().toLowerCase();
              const target=norm(q);
              const match=(data.items||[]).find(i=>norm(i.name)===target)||(data.items||[])[0];
              if(match?.id){item.posterUrl=(match.posterUrl&&!/^http:\/\//i.test(match.posterUrl))?match.posterUrl:`/api/sources/${item.source}/${item.kind}/${match.id}/poster`;changed=true;foundLocal=true;break;}
            }catch{/* Conservé sans jaquette si la recherche échoue. */}
          }
          if(!foundLocal){
            const remotePoster=item.poster_url||item.poster||'';
            if(/^https:\/\//i.test(remotePoster)){item.posterUrl=remotePoster;changed=true;}
          }
        }
      }
      if(changed){save('apaz-watch-history',history);if(hooks.active()?.id===source.id)hooks.paint();}
    }finally{c.historyRepairing=false;}
  }
  function poster(item){if(item.kind==='channels')return '';const u=item.posterUrl||item.poster_url||'';if(u&&!/^http:\/\//i.test(u))return u;return `/api/sources/${item.source}/${item.kind}/${item.id}/poster`;}
  function artwork(item,cls=''){return `<div class="stream-art ${cls}">${item.hasPoster!==false&&poster(item)?`<img loading="lazy" src="${poster(item)}" alt="">`:''}<i aria-hidden="true">▶</i></div>`;}
  function card(item,action='detail'){const p=progress(item);return `<button class="stream-card" data-focus data-experience="${action}" data-source="${item.source}" data-kind="${item.kind}" data-id="${item.id}" ${item.episode?`data-episode="${item.episode}"`:''} aria-label="${action==='resume'?'Reprendre':'Découvrir'} ${esc(clean(item.name||item.title))}">${action==='resume'?`<div class="stream-art resume-art">${item.hasPoster!==false&&poster(item)?`<img loading="lazy" src="${poster(item)}" alt="">`:''}<span class="resume-play-badge" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.14v14l11-7-11-7z"/></svg></span></div>`:artwork(item)}${action==='resume'&&p.duration>0?`<span class="resume-progress" aria-hidden="true"><i style="width:${Math.min(100,p.position/p.duration*100)}%"></i></span>`:''}<strong>${esc(clean(item.name||item.title))}</strong><small>${action==='resume'?esc(resumeLabel(item)):esc(item.category||item.year||(item.kind==='series'?'Série':'Film'))}</small></button>`;}
  function resumeCard(item){const attrs=`data-source="${item.source}" data-kind="${item.kind}" data-id="${item.id}" data-episode="${item.episode||''}"`;return `<article class="resume-card">${card(item,'resume')}<div class="resume-actions"><button class="resume-icon-btn resume-restart-btn" data-focus data-experience="restart" ${attrs} title="Du début" aria-label="Recommencer ${esc(historyTitle(item))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5V2L7 6.5 12 11V8a5 5 0 1 1-4.58 3H5.35A7 7 0 1 0 12 5z"/></svg></button><button class="resume-icon-btn resume-remove-btn" data-focus data-experience="remove-resume" ${attrs} title="Retirer" aria-label="Retirer ${esc(historyTitle(item))} de la reprise"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18.3 5.71 12 12l6.3 6.29-1.41 1.42L10.59 13.4 4.3 19.71 2.89 18.3 9.17 12 2.89 5.71 4.3 4.29l6.29 6.3 6.3-6.3z"/></svg></button></div></article>`;}
  function shelf(title,items,id,kind,action='detail'){if(!items.length)return '';return `<section class="shelf"><div class="shelf-heading"><h2>${esc(title)}</h2><div>${kind?`<button class="shelf-more" data-focus data-action="page" data-id="${kind==='movies'?'films':'series'}">Tout voir ›</button>`:''}<button data-focus class="rail-arrow" data-experience="scroll" data-rail="${id}" data-direction="-1" aria-label="Précédents : ${esc(title)}">‹</button><button data-focus class="rail-arrow" data-experience="scroll" data-rail="${id}" data-direction="1" aria-label="Suivants : ${esc(title)}">›</button></div></div><div class="content-rail" id="${id}">${items.map(i=>action==='resume'?resumeCard(i):card(i,action)).join('')}</div></section>`;}
  function cache(source){if(!caches.has(source.id)||caches.get(source.id).day!==localDay()){const c={day:localDay(),features:storedFeatures(source,localDay())||[],loading:true,movies:[],series:[],recent:[],channels:[],errors:[],slide:0};caches.set(source.id,c);load(source,c);}return caches.get(source.id);}
  async function load(source,c){clearTimeout(c.poll);c.loading=true;c.errors=[];const results=await Promise.allSettled([hooks.request(`/api/sources/${source.id}/movies`),hooks.request(`/api/sources/${source.id}/series`),hooks.request(`/api/sources/${source.id}/channels`)]);for(let i=0;i<3;i++){const kind=['movies','series','channels'][i],r=results[i];if(r.status==='fulfilled')c[kind]=r.value.items.slice(0,12).map(item=>({...item,source:source.id,kind}));else if(kind==='channels'||source.type==='xtream')c.errors.push(kind==='movies'?'Les films ne sont pas disponibles pour le moment.':kind==='series'?'Les séries ne sont pas disponibles pour le moment.':'Le direct est temporairement indisponible.');}c.features=await dailyFeatures(source,c,results);c.importing=results.some(r=>r.status==='fulfilled'&&r.value.import?.status==='loading');c.loading=false;if(c.importing)c.poll=setTimeout(()=>{if(caches.get(source.id)===c&&hooks.active()?.id===source.id&&document.visibilityState!=='hidden')load(source,c);},3000);if(caches.get(source.id)===c&&hooks.active()?.id===source.id)hooks.paint();}
  function findItem(source,kind,id){const c=caches.get(source);return c?.features?.find(i=>i.kind===kind&&i.id===id)||c?.recent?.find(i=>i.kind===kind&&i.id===id)||c?.homeChannels?.find(i=>kind==='channels'&&i.id===id)||c?.[kind]?.find(i=>i.id===id)||searchItems.find(i=>same(i,{source,kind,id}))||list.find(i=>same(i,{source,kind,id}))||history.find(i=>same(i,{source,kind,id}));}
  function isBlockedAdult(i){const p=window.ApazComfort?.parental;if(!p?.hideAdult?.())return false;return Boolean(p.isAdultName?.(i?.category)||p.isAdultName?.(i?.name));}
  function home(source){const c=cache(source);repairHistory(source,c);const live=homeChannels(source,c).filter(i=>!isBlockedAdult(i));const features=(c.features||[]).filter(i=>!isBlockedAdult(i));const safeRecent=(c.recent||[]).filter(i=>!isBlockedAdult(i));const safeMovies=(c.movies||[]).filter(i=>!isBlockedAdult(i));const safeSeries=(c.series||[]).filter(i=>!isBlockedAdult(i));const feature=features[c.slide%Math.max(1,features.length)];const seenSeries=new Set();const resumes=history.filter(i=>{if(i.source!==source.id||i.kind==='channels'||i.completed||i.deleted||isBlockedAdult(i))return false;if(i.kind==='series'&&i.id){const key=i.source+':'+i.id;if(seenSeries.has(key))return false;seenSeries.add(key);}return true;}).slice(0,50).map(i=>({...i,name:historyTitle(i),title:historyTitle(i)}));const recent=history.filter(i=>i.source===source.id&&i.kind==='channels'&&!i.deleted&&!isBlockedAdult(i)).slice(0,12);const favorites=list.filter(i=>i.source===source.id&&!isBlockedAdult(i));return `${feature?`<section class="feature-hero" aria-roledescription="carrousel" aria-label="À découvrir dans votre catalogue"><button class="hero-arrow hero-arrow-prev" data-focus data-experience="hero-prev" aria-label="Sélection précédente" ${features.length<2?'disabled':''}><svg viewBox="0 0 24 40" aria-hidden="true"><path d="m18 5-12 15 12 15"/></svg></button><button class="hero-arrow hero-arrow-next" data-focus data-experience="hero-next" aria-label="Sélection suivante" ${features.length<2?'disabled':''}><svg viewBox="0 0 24 40" aria-hidden="true"><path d="m6 5 12 15-12 15"/></svg></button><div class="feature-picture"><img src="${poster(feature)}" alt="" class="feature-backdrop"><img src="${poster(feature)}" alt="" class="feature-poster"></div><div class="feature-copy"><span class="feature-eyebrow">À DÉCOUVRIR SUR APAZPLAYER</span><h1>${esc(clean(feature.name))}</h1><div class="feature-meta"><span>${feature.kind==='movies'?'Film':'Série'}</span>${feature.year?`<span>${esc(feature.year)}</span>`:''}${feature.rating?`<span>★ ${esc(feature.rating)}</span>`:''}</div><p>Installez-vous. Retrouvez ce titre et tout votre catalogue dans votre espace.</p><div class="feature-actions"><button class="watch-button" data-focus data-experience="${feature.kind==='movies'?'play':'detail'}" data-source="${source.id}" data-kind="${feature.kind}" data-id="${feature.id}">▶ ${feature.kind==='movies'?'Regarder':'Découvrir les épisodes'}</button><button class="round-action" data-focus data-experience="list" data-source="${source.id}" data-kind="${feature.kind}" data-id="${feature.id}" aria-label="${listed(feature)?'Retirer de':'Ajouter à'} Ma liste">${listed(feature)?'✓':'+'}</button><button class="round-action" data-focus data-experience="detail" data-source="${source.id}" data-kind="${feature.kind}" data-id="${feature.id}" aria-label="Informations sur ${esc(clean(feature.name))}">i</button></div><span class="availability"><span>✓</span> Dans votre catalogue</span></div><div class="feature-pagination">${features.map((_,i)=>`<button data-focus data-experience="slide" data-index="${i}" aria-label="Sélection ${i+1}" aria-pressed="${i===c.slide}"></button>`).join('')}</div></section>`:`<section class="feature-empty"><span class="feature-eyebrow">VOTRE ESPACE APAZPLAYER</span><h1>Qu’allez-vous regarder ?</h1><p>${c.loading?'Préparation de votre sélection…':'Retrouvez votre télévision en direct et gérez vos sources.'}</p><button class="watch-button" data-focus data-action="page" data-id="direct">Explorer le direct →</button></section>`}${c.errors.length?`<div class="source-warning">${c.errors.map(esc).join(' ')} <button data-focus class="shelf-more" data-experience="retry">Réessayer</button></div>`:''}${shelf('Reprendre la lecture',resumes,'rail-resume',null,'resume')}${shelf('Nouveautés',safeRecent,'rail-new',null)}${recentChannels(recent)}${shelf('Des films pour votre soirée',safeMovies,'rail-movies','movies')}${shelf('Votre prochaine série',safeSeries,'rail-series','series')}${shelf('Ma liste',favorites,'rail-list',null)}${live.length?`<section class="shelf"><div class="shelf-heading"><h2>Votre télévision, en direct</h2><button class="shelf-more" data-focus data-action="page" data-id="direct">Toutes les chaînes ›</button></div><div class="live-rail">${live.map(i=>`<button data-focus data-experience="play" data-source="${source.id}" data-kind="channels" data-id="${i.id}"><span class="live-rail-head">${channelLogo(source.id,i,i.name)}<span class="live-pill">● DIRECT</span></span><strong>${esc(i.name)}</strong><small>${i.shortcut==='favorite'?'★ Favorite':i.shortcut==='recent'?'Récemment regardée':esc(i.category)}</small></button>`).join('')}</div></section>`:''}`;}
  function favorites(source){const items=list.filter(i=>i.source===source.id);return `${items.length?`<div class="saved-grid">${items.map(i=>`<article class="saved-card">${card(i)}<button class="text-button saved-remove" data-focus data-experience="list" data-source="${i.source}" data-kind="${i.kind}" data-id="${i.id}">Retirer de Ma liste</button></article>`).join('')}</div>`:'<div class="empty-state"><h2>Vos prochaines envies commencent ici.</h2><p>Utilisez le bouton + sur une fiche pour garder un film ou une série à portée de main.</p><button class="watch-button" data-focus data-action="page" data-id="films">Explorer les films</button></div>'}`;}
  function toggle(item){const origin=document.activeElement;const action=origin?.dataset.experience,adding=!listed(item);if(!adding){list=list.filter(i=>!same(i,item));window.ApazLibrarySync?.removeMyList?.(item);}else{const stamped={...item,deleted:false,at:Date.now()};list.unshift(stamped);window.ApazLibrarySync?.addMyList?.(stamped);}save('apaz-my-list',list.slice(0,100));hooks.paint();document.querySelectorAll('[data-detail-list]').forEach(b=>{b.textContent=listed(item)?'✓ Dans Ma liste':'+ Ma liste';});if(action)document.querySelector(`[data-experience="${action}"][data-id="${item.id}"]`)?.focus();}
  function search(){searchItems=[];searchVersion++;hooks.openDialog('<div class="dialog-body"><div class="dialog-topline"><h2 id="dialog-title">Qu’avez-vous envie de regarder ?</h2><button class="close-button" data-focus data-action="close" aria-label="Fermer la recherche">×</button></div><div class="search-form"><input id="discovery-search" type="search" placeholder="Un film, une série, une chaîne…" aria-label="Rechercher dans votre catalogue" autocomplete="off"></div><div id="discovery-results" aria-live="polite"><p>Saisissez un titre pour explorer votre catalogue.</p></div></div>');document.getElementById('discovery-search').focus();}
  async function searchAll(query,version){const target=document.getElementById('discovery-results'),source=hooks.active();if(!target||!source)return;if(!query.trim()){target.innerHTML='<p>Saisissez un titre pour explorer votre catalogue.</p>';return;}target.textContent='Recherche en cours…';const kinds=['movies','series','channels'];const results=await Promise.allSettled(kinds.map(kind=>hooks.request(`/api/sources/${source.id}/${kind}?q=${encodeURIComponent(query)}`)));if(version!==searchVersion||!document.getElementById('discovery-results'))return;searchItems=[];let html='';results.forEach((r,index)=>{if(r.status!=='fulfilled')return;const items=r.value.items.slice(0,6).map(item=>({...item,source:source.id,kind:kinds[index]}));searchItems.push(...items);if(items.length)html+=`<section class="search-group"><h3>${['Films','Séries','Chaînes TV'][index]}</h3>${items.map(i=>`<button class="search-result" data-focus data-experience="${i.kind==='channels'?'play':'detail'}" data-source="${i.source}" data-kind="${i.kind}" data-id="${i.id}"><strong>${esc(clean(i.name))}</strong><span>${esc(i.year||i.category)}</span></button>`).join('')}</section>`;});document.getElementById('discovery-results').innerHTML=html||(results.every(r=>r.status==='rejected')?'<p role="alert">Le catalogue est indisponible pour le moment. Réessayez dans quelques instants.</p>':'<p>Aucun résultat pour cette recherche.</p>');}
  window.ApazExperience={init:callbacks=>{hooks=callbacks;if(typeof setInterval==='function')setInterval(checkDailyChange,60000);},home,favorites,listed,toggle,search,count:()=>list.filter(i=>i.source===hooks?.active()?.id).length,
    recordPlayback(item,title){const known=findItem(item.source,item.kind,item.id);const label=validTitle(title)?title:validTitle(item.title)?item.title:validTitle(item.name)?item.name:known?.name;const previous=history.find(i=>same(i,item)&&(i.episode||'')===(item.episode||''));history=history.filter(i=>!(same(i,item)&&(i.episode||'')===(item.episode||'')));const entry={...known,...previous,...item,title:label,name:label,completed:false,at:Date.now()};history.unshift(entry);let vod=0,live=0;history=history.filter(i=>i.kind==='channels'?++live<=20:++vod<=50);window.ApazComfort?.series.record(entry);save('apaz-watch-history',history);},
    updateProgress(item,position,duration,completed=false){const entry=history.find(i=>same(i,item)&&(i.episode||'')===(item.episode||''));if(!entry||item.kind==='channels')return;entry.position=Math.max(0,Number(position)||0);if(Number(duration)>0)entry.duration=Number(duration);entry.completed=completed;if(completed||Date.now()-(entry.lastSaved||0)>5000){window.ApazComfort?.series.record(entry);entry.lastSaved=Date.now();save('apaz-watch-history',history);}},
    refresh(){save('apaz-watch-history',history);hooks?.paint();},
    invalidate:id=>{clearTimeout(caches.get(id)?.poll);caches.delete(id);}};
  let heroTouch=null,suppressHeroClickUntil=0,lastHeroDir=0;
  function stepHero(source,action,indexOverride){
    const c=cache(source),count=c.features.length;if(!count)return false;
    const prev=c.slide;
    const index=action==='slide'?Number(indexOverride):(c.slide+(action==='hero-next'?1:-1)+count)%count;
    lastHeroDir=action==='hero-next'?1:action==='hero-prev'?-1:(index>prev?1:index<prev?-1:0);
    c.slide=index;hooks.paint();
    if(lastHeroDir){
      const hero=document.querySelector('.feature-hero');
      if(hero){hero.classList.add(lastHeroDir>0?'is-sliding-next':'is-sliding-prev');setTimeout(()=>hero.classList.remove('is-sliding-next','is-sliding-prev'),360);}
    }
    return true;
  }
  document.addEventListener('touchstart',e=>{
    const hero=e.target.closest?.('.feature-hero');
    if(!hero||!hooks||e.touches.length!==1||e.target.closest('input,select,textarea'))return;
    const source=hooks.active();if(!source)return;
    const c=cache(source);if(!c.features||c.features.length<2)return;
    const t=e.touches[0];
    heroTouch={hero,sourceId:source.id,x0:t.clientX,y0:t.clientY,dx:0,dy:0,t0:Date.now(),axis:null};
  },{passive:true});
  document.addEventListener('touchmove',e=>{
    if(!heroTouch||e.touches.length!==1)return;
    const t=e.touches[0];
    const dx=t.clientX-heroTouch.x0,dy=t.clientY-heroTouch.y0;
    heroTouch.dx=dx;heroTouch.dy=dy;
    if(!heroTouch.axis){
      if(Math.abs(dx)<10&&Math.abs(dy)<10)return;
      heroTouch.axis=Math.abs(dx)>Math.abs(dy)*1.15?'x':'y';
    }
    if(heroTouch.axis!=='x')return;
    const drag=Math.max(-96,Math.min(96,dx*0.55));
    const opacity=String(Math.max(0.55,1-Math.abs(dx)/420));
    heroTouch.hero.classList.add('is-swiping');
    for(const el of heroTouch.hero.querySelectorAll('.feature-picture,.feature-copy')){
      el.style.transform=`translate3d(${drag}px,0,0)`;
      el.style.opacity=opacity;
    }
  },{passive:true});
  function resetHeroDrag(hero){
    if(!hero)return;
    hero.classList.remove('is-swiping');
    for(const el of hero.querySelectorAll('.feature-picture,.feature-copy')){
      el.style.transform='';
      el.style.opacity='';
    }
  }
  document.addEventListener('touchend',()=>{
    if(!heroTouch)return;
    const state=heroTouch;heroTouch=null;
    const elapsed=Date.now()-state.t0;
    resetHeroDrag(state.hero);
    if(state.axis!=='x')return;
    const source=hooks?.active();if(!source||source.id!==state.sourceId)return;
    if(Math.abs(state.dx)>=48||(Math.abs(state.dx)>=28&&elapsed<260)){
      suppressHeroClickUntil=Date.now()+350;
      stepHero(source,state.dx<0?'hero-next':'hero-prev');
    }
  },{passive:true});
  document.addEventListener('touchcancel',()=>{
    if(!heroTouch)return;
    resetHeroDrag(heroTouch.hero);
    heroTouch=null;
  },{passive:true});
  document.addEventListener('click',e=>{
    if(e.target.closest?.('.feature-hero')&&Date.now()<suppressHeroClickUntil){e.preventDefault();e.stopPropagation();return;}
    const button=e.target.closest('[data-experience]');if(!button||!hooks)return;const action=button.dataset.experience;const source=hooks.active();if(!source)return;if(action==='scroll'){const rail=document.getElementById(button.dataset.rail);rail?.scrollBy({left:Number(button.dataset.direction)*rail.clientWidth*.8,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});return;}if(['slide','hero-prev','hero-next'].includes(action)){if(!stepHero(source,action,button.dataset.index))return;const index=cache(source).slide;document.querySelector(action==='slide'?`[data-experience="slide"][data-index="${index}"]`:`[data-experience="${action}"]`)?.focus({preventScroll:true});return;}if(action==='retry'){load(source,cache(source));return;}const item=['resume','recent-live','restart','remove-resume'].includes(action)?history.find(i=>same(i,{source:button.dataset.source,kind:button.dataset.kind,id:button.dataset.id})&&(i.episode||'')===(button.dataset.episode||'')):findItem(button.dataset.source,button.dataset.kind,button.dataset.id);if(!item)return;if(action==='remove-resume'){const now=Date.now();const targets=item.kind==='series'&&item.id?history.filter(i=>same(i,item)&&!i.completed&&!i.deleted):[item];const targetSet=new Set(targets);const tombs=targets.map(t=>({...t,completed:true,deleted:true,position:0,at:now}));history=history.filter(i=>!targetSet.has(i));history.unshift(...tombs);targets.forEach(t=>{try{localStorage.setItem(positionKey(t),'0');}catch{}window.ApazLibrarySync?.removeResume?.(t);});save('apaz-watch-history',history);hooks.paint();return;}if(action==='restart')localStorage.setItem(positionKey(item),'0');if(action==='restart'||action==='play'||action==='resume'||action==='recent-live'){window.ApazPlayer.open({source:item.source,kind:item.kind,id:item.id,name:item.name,title:item.title,restart:action==='restart',...(item.episode?{episode:item.episode}:{})});}else if(action==='list')toggle(item);else window.ApazLibrary.openItem(source,item.kind,item.id,item);},true);
  document.addEventListener('error',e=>{
    const t=e.target;
    if(!t||t.tagName!=='IMG'||!t.closest('.stream-art'))return;
    const btn=t.closest('[data-experience="resume"]');
    t.remove();
    if(!btn||!hooks)return;
    const source=hooks.active();if(!source)return;
    const item=history.find(i=>same(i,{source:btn.dataset.source,kind:btn.dataset.kind,id:btn.dataset.id})&&(i.episode||'')===(btn.dataset.episode||''));
    if(!item||item.kind==='channels')return;
    const rkey=item.source+':'+item.kind+':'+item.id+':'+(item.episode||'');
    if(posterTried.has(rkey))return;
    item.posterUrl='';
    repairHistory(source,cache(source));
  },true);
  document.addEventListener('visibilitychange',checkDailyChange);
  window.addEventListener?.('apaz:library-synced',()=>{list=read('apaz-my-list');history=read('apaz-watch-history');if(!hooks?.paint)return;const page=document.querySelector('.nav-button[aria-current="page"]')?.dataset.id;if(page!=='accueil'&&page!=='liste')return;if(document.activeElement?.matches?.('input,textarea,select'))return;const sy=window.scrollY||0;hooks.paint();if(sy>0)try{window.scrollTo({top:sy,left:0,behavior:'instant'});}catch{window.scrollTo(0,sy);}});
  document.addEventListener('input',e=>{if(e.target.id==='discovery-search'){const version=++searchVersion;clearTimeout(searchTimer);searchTimer=setTimeout(()=>searchAll(e.target.value,version),300);}});
})();

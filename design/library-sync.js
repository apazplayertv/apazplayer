/* Synchronisation cloud V2 (reprise de lecture, favoris, historique) pour appareils liés. */
(() => {
  'use strict';

  const PANEL_URL = 'https://panel.apazplayer.com';
  const CACHE_KEY = 'apaz-license-cache-v1';
  const META_KEY = 'apaz-lib-sync-meta-v1';
  const PUSH_DEBOUNCE_MS = 5_000;
  const PULL_INTERVAL_MS = 30_000;

  let pushTimer = 0;
  let pulling = false;
  let pushing = false;
  let applyingRemote = false;
  let initialPushDone = false;
  let lastVersion = 0;

  function getAuthHeaders() {
    const pick = (obj) => {
      if (!obj || typeof obj !== 'object') return null;
      if (obj.device_token) {
        return { Authorization: 'Bearer ' + obj.device_token };
      }
      if (obj.mac_address && obj.device_key) {
        return {
          'x-device-mac': String(obj.mac_address),
          'x-device-key': String(obj.device_key),
        };
      }
      return null;
    };
    try {
      const fromCache = pick(JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'));
      if (fromCache) return fromCache;
    } catch {}
    try {
      const fromLic = pick(window.ApazLicense?.getState?.());
      if (fromLic) return fromLic;
    } catch {}
    return null;
  }

  function readMeta() {
    try {
      return JSON.parse(localStorage.getItem(META_KEY) || '{}') || {};
    } catch {
      return {};
    }
  }

  function saveMeta(meta) {
    try {
      origSetItem.call(localStorage, META_KEY, JSON.stringify(meta));
    } catch {}
  }

  function readJsonArray(key) {
    try {
      const v = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(v) ? v : [];
    } catch {
      return [];
    }
  }

  function itemKey(it) {
    if (!it || typeof it !== 'object') return '';
    const s = String(it.source || '');
    const k = String(it.kind || '');
    const i = String(it.id || '');
    const e = String(it.episode || '');
    if (!i) return '';
    return e ? `${s}:${k}:${i}:${e}` : `${s}:${k}:${i}`;
  }

  function itemTimestamp(it) {
    if (!it || typeof it !== 'object') return 0;
    const raw = it.updatedAt ?? it.updated_at ?? it.watchedAt ?? it.watched_at ?? it.at ?? 0;
    if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
    if (typeof raw === 'string') {
      const parsed = Date.parse(raw);
      if (Number.isFinite(parsed)) return parsed;
    }
    return 0;
  }

  function favKey(entry) {
    if (typeof entry === 'string') {
      const s = entry.trim();
      if (!s || s === '[object Object]') return null;
      return `str:${s}`;
    }
    if (entry && typeof entry === 'object' && entry.id) {
      const s = String(entry.source || '');
      return s ? `obj:${s}:${entry.id}` : `obj:${entry.id}`;
    }
    return null;
  }

  function cleanLiveFavorites(arr) {
    return arr.filter((entry) => favKey(entry) !== null).slice(0, 200);
  }

  function hasLocalData(snapshot) {
    return (
      snapshot.my_list.length > 0 ||
      snapshot.live_favorites.length > 0 ||
      snapshot.watch_history.length > 0 ||
      Object.keys(snapshot.resume_positions).length > 0 ||
      Object.keys(snapshot.series_progress).length > 0
    );
  }

  function collectSnapshot() {
    const meta = readMeta();
    const posTimes = meta.posTimes || {};
    const seriesTimes = meta.seriesTimes || {};
    const now = Date.now();

    const resumePositions = {};
    const seriesProgress = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (k.startsWith('apaz-position:')) {
        const val = Number(localStorage.getItem(k) || 0);
        if (Number.isFinite(val) && val > 0) {
          resumePositions[k] = {
            position: Math.round(val),
            updated_at: Number(posTimes[k] || now),
          };
        }
      } else if (k.startsWith('apaz-series-progress:')) {
        try {
          const data = JSON.parse(localStorage.getItem(k) || 'null');
          if (data && typeof data === 'object') {
            seriesProgress[k] = {
              data,
              updated_at: Number(seriesTimes[k] || now),
            };
          }
        } catch {}
      }
    }

    const removedHistoryKeys = Array.isArray(meta.removedHistoryKeys) ? meta.removedHistoryKeys.slice(-100) : [];
    const removedResumeKeys = Array.isArray(meta.removedResumeKeys) ? meta.removedResumeKeys.slice(-100) : [];
    const removedMyListKeys = Array.isArray(meta.removedMyListKeys) ? meta.removedMyListKeys.slice(-100) : [];
    const removedLiveFavKeys = Array.isArray(meta.removedLiveFavKeys) ? meta.removedLiveFavKeys.slice(-100) : [];
    return {
      my_list: readJsonArray('apaz-my-list').slice(0, 100),
      ...(removedMyListKeys.length ? { removed_my_list_keys: removedMyListKeys } : {}),
      live_favorites: cleanLiveFavorites(readJsonArray('apaz-live-favorites')),
      ...(removedLiveFavKeys.length ? { removed_live_favorite_keys: removedLiveFavKeys } : {}),
      watch_history: readJsonArray('apaz-watch-history').slice(0, 100),
      ...(removedHistoryKeys.length ? { removed_history_keys: removedHistoryKeys } : {}),
      resume_positions: resumePositions,
      ...(removedResumeKeys.length ? { removed_resume_keys: removedResumeKeys } : {}),
      series_progress: seriesProgress,
    };
  }

  function applyRemoteState(data) {
    if (!data || data.synced !== true) return false;
    let changed = false;
    const meta = readMeta();
    const posTimes = meta.posTimes || {};
    const seriesTimes = meta.seriesTimes || {};

    applyingRemote = true;
    try {
      if (Array.isArray(data.my_list) && data.my_list.length > 0) {
        const cur = readJsonArray('apaz-my-list');
        const map = new Map();
        for (const it of cur) {
          const k = itemKey(it);
          if (k) map.set(k, it);
        }
        const removedLocal = new Set(Array.isArray(meta.removedMyListKeys) ? meta.removedMyListKeys : []);
        let listChanged = false;
        for (const it of data.my_list) {
          const k = itemKey(it);
          if (!k) continue;
          const prev = map.get(k);
          const isDel = Boolean(it && it.deleted);
          if (isDel) {
            if (prev) {
              const rTs = itemTimestamp(it);
              const lTs = itemTimestamp(prev);
              if (rTs >= lTs) {
                map.delete(k);
                listChanged = true;
              }
            }
            removedLocal.add(k);
            continue;
          }
          if (!prev && !removedLocal.has(k)) {
            map.set(k, it);
            listChanged = true;
          }
        }
        if (listChanged) {
          changed = true;
          try {
            origSetItem.call(
              localStorage,
              'apaz-my-list',
              JSON.stringify(Array.from(map.values()).filter((x) => !x?.deleted).slice(0, 100))
            );
          } catch {}
        }
      }

      if (Array.isArray(data.live_favorites) && data.live_favorites.length > 0) {
        const cur = cleanLiveFavorites(readJsonArray('apaz-live-favorites'));
        const map = new Map();
        for (const entry of cur) {
          const k = favKey(entry);
          if (k) map.set(k, entry);
        }
        const removedFavLocal = new Set(Array.isArray(meta.removedLiveFavKeys) ? meta.removedLiveFavKeys : []);
        let favChanged = false;
        for (const entry of data.live_favorites) {
          const k = favKey(entry);
          if (!k) continue;
          const prev = map.get(k);
          const isDel = typeof entry === 'object' && Boolean(entry && entry.deleted);
          if (isDel) {
            if (prev) {
              const rTs = itemTimestamp(entry);
              const lTs = itemTimestamp(prev);
              if (rTs >= lTs) {
                map.delete(k);
                favChanged = true;
              }
            }
            removedFavLocal.add(k);
            continue;
          }
          if (!prev && !removedFavLocal.has(k)) {
            map.set(k, entry);
            favChanged = true;
          }
        }
        if (favChanged) {
          changed = true;
          try {
            origSetItem.call(
              localStorage,
              'apaz-live-favorites',
              JSON.stringify(Array.from(map.values()).filter((x) => !(typeof x === 'object' && x?.deleted)).slice(0, 200))
            );
          } catch {}
        }
      }

      if (Array.isArray(data.watch_history) && data.watch_history.length > 0) {
        const cur = readJsonArray('apaz-watch-history');
        const map = new Map();
        for (const it of cur) {
          const k = itemKey(it);
          if (k) map.set(k, it);
        }
        let historyChanged = false;
        for (const it of data.watch_history) {
          const k = itemKey(it);
          if (!k) continue;
          const prev = map.get(k);
          const rTs = itemTimestamp(it);
          const lTs = itemTimestamp(prev);
          if (!prev || rTs > lTs || (it.deleted && !prev.deleted && rTs >= lTs)) {
            map.set(k, prev ? { ...prev, ...it } : it);
            historyChanged = true;
          }
        }
        if (historyChanged) {
          changed = true;
          const all = Array.from(map.values())
            .sort((a, b) => itemTimestamp(b) - itemTimestamp(a));
          const merged = [
            ...all.filter((x) => !x.deleted).slice(0, 50),
            ...all.filter((x) => Boolean(x.deleted)).slice(0, 50),
          ];
          try {
            origSetItem.call(localStorage, 'apaz-watch-history', JSON.stringify(merged));
          } catch {}
        }
      }

      if (data.resume_positions && typeof data.resume_positions === 'object') {
        for (const [k, entry] of Object.entries(data.resume_positions)) {
          if (!k.startsWith('apaz-position:') || !entry || typeof entry.position !== 'number') continue;
          const remoteTs = Number(entry.updated_at || 0);
          const localTs = Number(posTimes[k] || 0);
          if (remoteTs > localTs) {
            try { origSetItem.call(localStorage, k, String(entry.position)); } catch {}
            posTimes[k] = remoteTs;
            changed = true;
          }
        }
      }

      if (data.series_progress && typeof data.series_progress === 'object') {
        for (const [k, entry] of Object.entries(data.series_progress)) {
          if (!k.startsWith('apaz-series-progress:') || !entry || !entry.data) continue;
          const remoteTs = Number(entry.updated_at || 0);
          const localTs = Number(seriesTimes[k] || 0);
          if (remoteTs > localTs) {
            try { origSetItem.call(localStorage, k, JSON.stringify(entry.data)); } catch {}
            seriesTimes[k] = remoteTs;
            changed = true;
          }
        }
      }

      meta.posTimes = posTimes;
      meta.seriesTimes = seriesTimes;
      saveMeta(meta);
      if (typeof data.version === 'number') lastVersion = data.version;
    } finally {
      applyingRemote = false;
    }

    if (changed) {
      try {
        window.dispatchEvent(new CustomEvent('apaz:library-synced', { detail: { version: lastVersion } }));
      } catch {}
    }
    return changed;
  }

  function activeProfileId() {
    try {
      const raw = window.localStorage.getItem('apaz-family-profile');
      if (!raw) return 'principal';
      const parsed = raw.startsWith('"') ? JSON.parse(raw) : raw;
      const clean = String(parsed || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
      return clean || 'principal';
    } catch {
      return 'principal';
    }
  }

  function snapshotLocalState() {
    const pos = {};
    const series = {};
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith('apaz-position:')) pos[k] = window.localStorage.getItem(k);
      else if (k && k.startsWith('apaz-series-progress:')) series[k] = window.localStorage.getItem(k);
    }
    return {
      myList: window.localStorage.getItem('apaz-my-list'),
      liveFavs: window.localStorage.getItem('apaz-live-favorites'),
      history: window.localStorage.getItem('apaz-watch-history'),
      meta: window.localStorage.getItem(META_KEY),
      pos,
      series,
    };
  }

  function restoreLocalState(snap) {
    applyingRemote = true;
    try {
      const toRemove = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        if (k && (k.startsWith('apaz-position:') || k.startsWith('apaz-series-progress:'))) toRemove.push(k);
      }
      for (const k of toRemove) window.localStorage.removeItem(k);
      const setOrRemove = (k, val) => {
        if (val === null || val === undefined) window.localStorage.removeItem(k);
        else origSetItem.call(window.localStorage, k, val);
      };
      setOrRemove('apaz-my-list', snap?.myList ?? null);
      setOrRemove('apaz-live-favorites', snap?.liveFavs ?? null);
      setOrRemove('apaz-watch-history', snap?.history ?? null);
      setOrRemove(META_KEY, snap?.meta ?? null);
      if (snap?.pos) for (const [k, v] of Object.entries(snap.pos)) if (v !== null) origSetItem.call(window.localStorage, k, v);
      if (snap?.series) for (const [k, v] of Object.entries(snap.series)) if (v !== null) origSetItem.call(window.localStorage, k, v);
    } finally {
      applyingRemote = false;
    }
  }

  function saveProfilesFromResponse(data) {
    if (Array.isArray(data?.profiles) && data.profiles.length > 0) {
      try {
        origSetItem.call(window.localStorage, 'apaz-family-profiles-list', JSON.stringify(data.profiles));
        window.dispatchEvent(new CustomEvent('apaz:profiles-updated', { detail: { profiles: data.profiles } }));
      } catch {}
    }
  }

  async function pull() {
    if (pulling) return false;
    const headers = getAuthHeaders();
    if (!headers) return false;
    const profileId = activeProfileId();
    pulling = true;
    try {
      const qs = `?profile=${encodeURIComponent(profileId)}&include_profiles=1`;
      const res = await fetch(`${PANEL_URL}/api/v1/device/library${qs}`, {
        method: 'GET',
        headers: { ...headers, Accept: 'application/json' },
        cache: 'no-store',
      });
      if (!res.ok) return false;
      const data = await res.json();
      saveProfilesFromResponse(data);
      const changed = applyRemoteState(data);

      // Push initial state once for devices that already had watch history before linking
      if (data && data.synced === true && !initialPushDone && profileId === 'principal') {
        initialPushDone = true;
        const snapshot = collectSnapshot();
        if (hasLocalData(snapshot)) {
          void pushNow();
        }
      }
      return changed;
    } catch {
      return false;
    } finally {
      pulling = false;
    }
  }

  async function pushNow() {
    if (pushing) return false;
    const headers = getAuthHeaders();
    if (!headers) return false;
    const profileId = activeProfileId();
    pushing = true;
    try {
      const snapshot = collectSnapshot();
      const qs = `?profile=${encodeURIComponent(profileId)}`;
      const res = await fetch(`${PANEL_URL}/api/v1/device/library${qs}`, {
        method: 'POST',
        headers: {
          ...headers,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({ ...snapshot, profile: profileId }),
      });
      if (!res.ok) return false;
      const data = await res.json();
      if (data && data.synced === true) {
        const meta = readMeta();
        let metaChanged = false;
        const prune = (field, sent) => {
          if (!Array.isArray(sent) || !sent.length || !Array.isArray(meta[field])) return;
          const sentSet = new Set(sent);
          const next = meta[field].filter((k) => !sentSet.has(k));
          if (next.length !== meta[field].length) {
            meta[field] = next;
            metaChanged = true;
          }
        };
        prune('removedHistoryKeys', snapshot.removed_history_keys);
        prune('removedResumeKeys', snapshot.removed_resume_keys);
        prune('removedMyListKeys', snapshot.removed_my_list_keys);
        prune('removedLiveFavKeys', snapshot.removed_live_favorite_keys);
        if (metaChanged) saveMeta(meta);
      }
      saveProfilesFromResponse(data);
      return applyRemoteState(data);
    } catch {
      return false;
    } finally {
      pushing = false;
    }
  }

  async function switchProfile(nextProfileId, explicitPrevId) {
    const prevId = String(explicitPrevId || activeProfileId() || 'principal').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '') || 'principal';
    const nextId = String(nextProfileId || 'principal').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '') || 'principal';
    if (pushTimer) { window.clearTimeout(pushTimer); pushTimer = 0; }
    if (prevId !== nextId) {
      try {
        origSetItem.call(window.localStorage, 'apaz-prof-snap:' + prevId, JSON.stringify(snapshotLocalState()));
        const rawNext = window.localStorage.getItem('apaz-prof-snap:' + nextId);
        restoreLocalState(rawNext ? JSON.parse(rawNext) : null);
      } catch {}
    } else if (nextId !== 'principal' && !window.localStorage.getItem('apaz-prof-snap:' + nextId)) {
      // Safety net if caller persisted profile id first before switching
      try { restoreLocalState(null); } catch {}
    }
    try { origSetItem.call(window.localStorage, 'apaz-family-profile', JSON.stringify(nextId)); } catch {}
    lastVersion = 0;
    initialPushDone = true;
    try {
      window.dispatchEvent(new CustomEvent('apaz:library-synced', { detail: { version: 0, profile: nextId } }));
    } catch {}
    await pull();
    return true;
  }

  function schedulePush() {
    if (applyingRemote) return;
    if (pushTimer) window.clearTimeout(pushTimer);
    pushTimer = window.setTimeout(() => {
      pushTimer = 0;
      void pushNow();
    }, PUSH_DEBOUNCE_MS);
  }

  // Stamp updated_at transparently whenever playback position / favorites / history are saved
  const origSetItem = Storage.prototype.setItem;
  Storage.prototype.setItem = function patchedSetItem(k, v) {
    origSetItem.call(this, k, v);
    if (applyingRemote || this !== window.localStorage || typeof k !== 'string') return;
    if (k.startsWith('apaz-position:')) {
      const meta = readMeta();
      meta.posTimes = meta.posTimes || {};
      meta.posTimes[k] = Date.now();
      origSetItem.call(this, META_KEY, JSON.stringify(meta));
      schedulePush();
    } else if (k.startsWith('apaz-series-progress:')) {
      const meta = readMeta();
      meta.seriesTimes = meta.seriesTimes || {};
      meta.seriesTimes[k] = Date.now();
      origSetItem.call(this, META_KEY, JSON.stringify(meta));
      schedulePush();
    } else if (k === 'apaz-my-list' || k === 'apaz-live-favorites' || k === 'apaz-watch-history') {
      schedulePush();
    }
  };

  window.addEventListener('apaz:license', () => {
    void pull();
  });
  window.addEventListener('apaz:license-updated', () => {
    void pull();
  });
  window.addEventListener('apaz:sources-ready', () => {
    void pull();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void pull();
  });
  window.addEventListener('focus', () => {
    void pull();
  });
  window.addEventListener('beforeunload', () => {
    if (pushTimer) {
      window.clearTimeout(pushTimer);
      void pushNow();
    }
  });

  // Initial pull + periodic gentle refresh
  window.setTimeout(() => {
    void pull();
  }, 1500);
  window.setInterval(() => {
    if (document.visibilityState === 'visible') void pull();
  }, PULL_INTERVAL_MS);

  function removeResume(item) {
    const k = itemKey(item);
    if (!k) return;
    const posKey = 'apaz-position:' + item.source + ':' + item.kind + ':' + item.id + ':' + (item.episode || '');
    const meta = readMeta();
    const hSet = new Set(Array.isArray(meta.removedHistoryKeys) ? meta.removedHistoryKeys : []);
    hSet.add(k);
    const rSet = new Set(Array.isArray(meta.removedResumeKeys) ? meta.removedResumeKeys : []);
    rSet.add(posKey);
    meta.removedHistoryKeys = Array.from(hSet).slice(-100);
    meta.removedResumeKeys = Array.from(rSet).slice(-100);
    meta.posTimes = meta.posTimes || {};
    meta.posTimes[posKey] = Date.now();
    saveMeta(meta);
    schedulePush();
  }

  function removeMyList(item) {
    const k = itemKey(item);
    if (!k) return;
    const meta = readMeta();
    const set = new Set(Array.isArray(meta.removedMyListKeys) ? meta.removedMyListKeys : []);
    set.add(k);
    meta.removedMyListKeys = Array.from(set).slice(-100);
    saveMeta(meta);
    schedulePush();
  }

  function addMyList(item) {
    const k = itemKey(item);
    if (!k) return;
    const meta = readMeta();
    if (Array.isArray(meta.removedMyListKeys)) {
      meta.removedMyListKeys = meta.removedMyListKeys.filter((x) => x !== k);
      saveMeta(meta);
    }
    schedulePush();
  }

  function removeLiveFavorite(entry) {
    const k = favKey(entry);
    if (!k) return;
    const meta = readMeta();
    const set = new Set(Array.isArray(meta.removedLiveFavKeys) ? meta.removedLiveFavKeys : []);
    set.add(k);
    meta.removedLiveFavKeys = Array.from(set).slice(-100);
    saveMeta(meta);
    schedulePush();
  }

  function addLiveFavorite(entry) {
    const k = favKey(entry);
    if (!k) return;
    const meta = readMeta();
    if (Array.isArray(meta.removedLiveFavKeys)) {
      meta.removedLiveFavKeys = meta.removedLiveFavKeys.filter((x) => x !== k);
      saveMeta(meta);
    }
    schedulePush();
  }

  window.ApazLibrarySync = {
    pull,
    pushNow,
    switchProfile,
    removeResume,
    removeMyList,
    addMyList,
    removeLiveFavorite,
    addLiveFavorite,
  };
})();

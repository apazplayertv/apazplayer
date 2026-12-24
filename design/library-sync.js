/* Synchronisation cloud V2 (reprise de lecture, favoris, historique) pour appareils liés. */
(() => {
  'use strict';

  const PANEL_URL = 'https://panel.apazplayer.com';
  const CACHE_KEY = 'apaz-license-cache-v1';
  const META_KEY = 'apaz-lib-sync-meta-v1';
  const PUSH_DEBOUNCE_MS = 12_000;
  const PULL_INTERVAL_MS = 90_000;

  let pushTimer = 0;
  let pulling = false;
  let pushing = false;
  let lastVersion = 0;

  function getAuthHeaders() {
    try {
      const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (!cached) return null;
      if (cached.device_token) {
        return { Authorization: 'Bearer ' + cached.device_token };
      }
      if (cached.mac_address && cached.device_key) {
        return {
          'x-device-mac': String(cached.mac_address),
          'x-device-key': String(cached.device_key),
        };
      }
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
      localStorage.setItem(META_KEY, JSON.stringify(meta));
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

    return {
      my_list: readJsonArray('apaz-my-list').slice(0, 100),
      live_favorites: readJsonArray('apaz-live-favorites').map(String).slice(0, 200),
      watch_history: readJsonArray('apaz-watch-history').slice(0, 50),
      resume_positions: resumePositions,
      series_progress: seriesProgress,
    };
  }

  function applyRemoteState(data) {
    if (!data || data.synced !== true) return false;
    let changed = false;
    const meta = readMeta();
    const posTimes = meta.posTimes || {};
    const seriesTimes = meta.seriesTimes || {};

    if (Array.isArray(data.my_list) && data.my_list.length > 0) {
      const cur = readJsonArray('apaz-my-list');
      const map = new Map();
      for (const it of cur) if (it?.id) map.set(`${it.source}:${it.kind}:${it.id}`, it);
      for (const it of data.my_list) {
        if (!it?.id) continue;
        const k = `${it.source}:${it.kind}:${it.id}`;
        if (!map.has(k)) {
          map.set(k, it);
          changed = true;
        }
      }
      if (changed) {
        try { localStorage.setItem('apaz-my-list', JSON.stringify(Array.from(map.values()).slice(0, 100))); } catch {}
      }
    }

    if (Array.isArray(data.live_favorites) && data.live_favorites.length > 0) {
      const cur = new Set(readJsonArray('apaz-live-favorites').map(String));
      const before = cur.size;
      for (const id of data.live_favorites) if (id) cur.add(String(id));
      if (cur.size !== before) {
        changed = true;
        try { localStorage.setItem('apaz-live-favorites', JSON.stringify(Array.from(cur).slice(0, 200))); } catch {}
      }
    }

    if (Array.isArray(data.watch_history) && data.watch_history.length > 0) {
      const cur = readJsonArray('apaz-watch-history');
      const map = new Map();
      for (const it of cur) if (it?.id) map.set(`${it.source}:${it.kind}:${it.id}`, it);
      for (const it of data.watch_history) {
        if (!it?.id) continue;
        const k = `${it.source}:${it.kind}:${it.id}`;
        const prev = map.get(k);
        const rTs = Number(it.updatedAt || it.updated_at || it.watchedAt || 0);
        const lTs = Number(prev?.updatedAt || prev?.updated_at || prev?.watchedAt || 0);
        if (!prev || rTs > lTs) {
          map.set(k, prev ? { ...prev, ...it } : it);
          changed = true;
        }
      }
      const merged = Array.from(map.values())
        .sort((a, b) => Number(b.updatedAt || b.watchedAt || 0) - Number(a.updatedAt || a.watchedAt || 0))
        .slice(0, 50);
      try { localStorage.setItem('apaz-watch-history', JSON.stringify(merged)); } catch {}
    }

    if (data.resume_positions && typeof data.resume_positions === 'object') {
      for (const [k, entry] of Object.entries(data.resume_positions)) {
        if (!k.startsWith('apaz-position:') || !entry || typeof entry.position !== 'number') continue;
        const remoteTs = Number(entry.updated_at || 0);
        const localTs = Number(posTimes[k] || 0);
        if (remoteTs > localTs) {
          try { localStorage.setItem(k, String(entry.position)); } catch {}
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
          try { localStorage.setItem(k, JSON.stringify(entry.data)); } catch {}
          seriesTimes[k] = remoteTs;
          changed = true;
        }
      }
    }

    meta.posTimes = posTimes;
    meta.seriesTimes = seriesTimes;
    saveMeta(meta);
    if (typeof data.version === 'number') lastVersion = data.version;

    if (changed) {
      try { window.dispatchEvent(new CustomEvent('apaz:library-synced', { detail: { version: lastVersion } })); } catch {}
    }
    return changed;
  }

  async function pull() {
    if (pulling) return false;
    const headers = getAuthHeaders();
    if (!headers) return false;
    pulling = true;
    try {
      const res = await fetch(`${PANEL_URL}/api/v1/device/library`, {
        method: 'GET',
        headers: { ...headers, Accept: 'application/json' },
        cache: 'no-store',
      });
      if (!res.ok) return false;
      const data = await res.json();
      return applyRemoteState(data);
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
    pushing = true;
    try {
      const snapshot = collectSnapshot();
      const res = await fetch(`${PANEL_URL}/api/v1/device/library`, {
        method: 'POST',
        headers: {
          ...headers,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(snapshot),
      });
      if (!res.ok) return false;
      const data = await res.json();
      return applyRemoteState(data);
    } catch {
      return false;
    } finally {
      pushing = false;
    }
  }

  function schedulePush() {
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
    if (this !== window.localStorage || typeof k !== 'string') return;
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
  window.addEventListener('beforeunload', () => {
    if (pushTimer) {
      window.clearTimeout(pushTimer);
      void pushNow();
    }
  });

  // Initial pull + periodic gentle refresh
  window.setTimeout(() => {
    void pull();
  }, 2500);
  window.setInterval(() => {
    if (document.visibilityState === 'visible') void pull();
  }, PULL_INTERVAL_MS);

  window.ApazLibrarySync = { pull, pushNow };
})();

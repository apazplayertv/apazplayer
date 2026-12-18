/* Licence & Activation ApazPlayer (MAC + Device Key + essai 30 jours)
 * - Windows / macOS : passe par le service local /api/license (Ed25519 + MachineGuid).
 * - Android TV / Samsung Tizen / LG webOS : handshake direct HTTPS vers apazplayer-panel.vercel.app.
 */
(() => {
  'use strict';

  const PANEL_URL = 'https://panel.apazplayer.com';
  const CACHE_KEY = 'apaz-license-cache-v1';
  const SEED_KEY = 'apaz-device-seed-v1';
  const WELCOME_KEY = 'apaz-trial-welcomed-v1';
  const SYNC_VER_KEY = 'apaz-playlists-synced-ver-v1';

  const esc = (v) =>
    String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let state = null;
  let directMode = false;

  function detectClientPlatform() {
    if (window.ApazTizen || (typeof webapis !== 'undefined' && webapis.productinfo)) return 'tizen';
    if (window.ApazWebOS || typeof webOS !== 'undefined') return 'webos';
    if (/Android/i.test(navigator.userAgent || '')) {
      return /TV|BRAVIA|AFT|Shield|MIBOX|GoogleTV/i.test(navigator.userAgent || '') ? 'android_tv' : 'android';
    }
    return 'unknown';
  }

  function getDirectFingerprint(plat) {
    try {
      if (plat === 'tizen' && typeof webapis !== 'undefined' && webapis.productinfo && webapis.productinfo.getDuid) {
        const duid = webapis.productinfo.getDuid();
        if (duid) return 'tizen:' + duid;
      }
    } catch {}
    try {
      let seed = localStorage.getItem(SEED_KEY);
      if (!seed) {
        seed = plat + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
        localStorage.setItem(SEED_KEY, seed);
      }
      return seed;
    } catch {
      return plat + '-ephemeral';
    }
  }

  function evaluateDirectResponse(resp, offline) {
    const payload = resp?.certificate?.payload || {};
    let usable = Boolean(payload.usable);
    let offlineExpired = false;
    if (offline && payload.grace_until) {
      const graceMs = Date.parse(payload.grace_until);
      if (Number.isFinite(graceMs) && Date.now() > graceMs) {
        usable = false;
        offlineExpired = true;
      }
    }
    return {
      configured: true,
      mac_address: resp.mac_address || payload.mac_address,
      device_key: resp.device_key,
      device_token: resp.device_token,
      portal_url: resp.portal_url || PANEL_URL + '/portal',
      qr_url: resp.qr_url,
      qr_data_url: resp.qr_data_url || '',
      status: payload.status || 'expired',
      usable,
      days_remaining: payload.days_remaining ?? null,
      trial_ends_at: payload.trial_ends_at || null,
      license_expires_at: payload.license_expires_at || null,
      playlists_version: payload.playlists_version || 1,
      offline: Boolean(offline),
      offline_expired: offlineExpired,
    };
  }

  async function readLocalSourceCounts() {
    try {
      const r = await fetch('/api/sources', { cache: 'no-store' });
      if (!r.ok) return null;
      const body = await r.json();
      const list = Array.isArray(body?.sources) ? body.sources : [];
      let xtream = 0;
      let m3u = 0;
      for (const s of list) {
        if (s?.type === 'xtream') xtream += 1;
        else if (s?.type === 'm3u') m3u += 1;
      }
      return {
        local_sources_count: list.length,
        local_xtream_count: xtream,
        local_m3u_count: m3u,
      };
    } catch {
      return null;
    }
  }

  async function directHandshake(syncPlaylists) {
    const plat = detectClientPlatform();
    const fp = getDirectFingerprint(plat);
    let cached = null;
    try { cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); } catch {}
    const counts = await readLocalSourceCounts();

    try {
      const res = await fetch(PANEL_URL + '/api/v1/device/handshake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          app_id: 'apazplayer',
          hardware_fingerprint: fp,
          mac_address: cached?.mac_address || undefined,
          platform: plat,
          app_version: '1.0.0',
          ...(counts || {}),
        }),
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      try { localStorage.setItem(CACHE_KEY, JSON.stringify(data)); } catch {}
      const evaluated = evaluateDirectResponse(data, false);
      let synced = 0;
      if (syncPlaylists && evaluated.usable && data.device_token) {
        synced = await syncDirectPlaylists(data.device_token);
      }
      return { license: evaluated, synced };
    } catch {
      if (cached) {
        return { license: evaluateDirectResponse(cached, true), synced: 0 };
      }
      return {
        license: {
          configured: true,
          status: 'offline_unregistered',
          usable: false,
          offline: true,
          error: 'Serveur d’activation injoignable. Vérifiez votre connexion Internet.',
        },
        synced: 0,
      };
    }
  }

  async function syncDirectPlaylists(deviceToken) {
    try {
      const res = await fetch(PANEL_URL + '/api/v1/device/playlists', {
        headers: { Authorization: 'Bearer ' + deviceToken },
      });
      if (!res.ok) return 0;
      const body = await res.json();
      const list = Array.isArray(body.playlists) ? body.playlists : [];
      let synced = 0;
      for (const pl of list) {
        const payload =
          pl.type === 'm3u'
            ? { name: pl.name, type: 'm3u', url: pl.url }
            : pl.type === 'xtream'
              ? { name: pl.name, type: 'xtream', server: pl.server, username: pl.username, password: pl.password }
              : null;
        if (!payload) continue;
        try {
          const r = await fetch('/api/sources', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          if (r.ok) synced += 1;
        } catch {}
      }
      return synced;
    } catch {
      return 0;
    }
  }

  function formatDate(iso) {
    if (!iso) return '—';
    try {
      return new Intl.DateTimeFormat(globalThis.ApazI18n?.locale || 'fr-FR', { dateStyle: 'medium' }).format(new Date(iso));
    } catch {
      return iso;
    }
  }

  function removeOverlays() {
    document.getElementById('apaz-license-banner')?.remove();
    document.getElementById('apaz-license-lock')?.remove();
  }

  function renderModal(blocking) {
    document.getElementById('apaz-license-lock')?.remove();
    const wrap = document.createElement('div');
    wrap.id = 'apaz-license-lock';
    wrap.className = `apaz-lic-overlay ${blocking ? 'is-blocking' : ''}`;
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');

    const title = blocking
      ? (state.status === 'banned' ? 'Appareil suspendu' : 'Votre période d’essai gratuit est terminée')
      : 'Activation & Portail ApazPlayer';

    const subtitle = blocking
      ? 'Activez cet appareil depuis votre téléphone ou ordinateur sur le portail ApazPlayer, puis cliquez sur « Actualiser ».'
      : (state.status === 'active_lifetime'
          ? 'Licence À vie active sur cet appareil. Vous pouvez gérer vos playlists à distance sur le portail.'
          : state.status === 'active_1y'
            ? `Licence 1 An active jusqu’au ${formatDate(state.license_expires_at)}.`
            : `Essai gratuit actif : ${state.days_remaining ?? 0} jour(s) restant(s) (fin le ${formatDate(state.trial_ends_at)}).`);

    wrap.innerHTML = `
      <div class="apaz-lic-card">
        <div class="apaz-lic-head">
          <span class="apaz-lic-pill">${esc(state.status === 'active_lifetime' ? 'LICENCE À VIE' : state.status === 'active_1y' ? 'LICENCE 1 AN' : state.status === 'trial' ? 'ESSAI 14 JOURS' : 'ACTIVATION REQUISE')}</span>
          ${blocking ? '' : '<button type="button" class="apaz-lic-close" data-lic-close aria-label="Fermer">×</button>'}
        </div>
        <h2>${esc(title)}</h2>
        <p class="apaz-lic-sub">${esc(subtitle)}</p>

        <div class="apaz-lic-body ${state.qr_data_url ? 'has-qr' : ''}">
          ${state.qr_data_url ? `<div class="apaz-lic-qr-wrap"><img class="apaz-lic-qr" src="${esc(state.qr_data_url)}" alt="QR Code d’activation ApazPlayer" width="164" height="164"><span>Scannez avec votre téléphone</span></div>` : ''}
          <div class="apaz-lic-info">
            <div class="apaz-lic-creds">
              <div class="apaz-lic-box">
                <span>ADRESSE MAC</span>
                <strong dir="ltr">${esc(state.mac_address || '—')}</strong>
              </div>
              <div class="apaz-lic-box">
                <span>DEVICE KEY</span>
                <strong dir="ltr">${esc(state.device_key || '—')}</strong>
              </div>
            </div>
            ${state.portal_url ? `<p class="apaz-lic-url">Portail : <code dir="ltr">${esc(state.portal_url)}</code></p>` : ''}
          </div>
        </div>
        ${state.error ? `<p class="apaz-lic-err">${esc(state.error)}</p>` : ''}

        <div class="apaz-lic-actions">
          <button type="button" class="apaz-lic-btn-primary" data-lic-refresh>J’ai activé mon appareil — Actualiser</button>
          ${state.qr_url ? `<a class="apaz-lic-btn-ghost" href="${esc(state.qr_url + (state.qr_url.includes('?') ? '&' : '?') + 'lang=' + encodeURIComponent(globalThis.ApazI18n?.lang || 'fr'))}" target="_blank" rel="noopener noreferrer">Activer sur le portail</a>` : ''}
          ${blocking ? '' : '<button type="button" class="apaz-lic-btn-ghost" data-lic-close>Continuer l’essai</button>'}
        </div>
      </div>
    `;

    wrap.querySelectorAll('[data-lic-close]').forEach((el) => el.addEventListener('click', () => wrap.remove()));
    wrap.querySelector('[data-lic-refresh]')?.addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      btn.disabled = true;
      btn.textContent = 'Vérification…';
      try {
        if (directMode) {
          const out = await directHandshake(true);
          state = out.license;
          if (state?.usable && !state.offline && state.playlists_version) {
            try { localStorage.setItem(SYNC_VER_KEY, String(state.playlists_version)); } catch {}
          }
          applyState();
          if (out.synced > 0) window.location.reload();
        } else {
          const res = await fetch('/api/license/refresh', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sync_playlists: true }),
          });
          if (res.ok) {
            const data = await res.json();
            state = data.license;
            if (state?.usable && !state.offline && state.playlists_version) {
              try { localStorage.setItem(SYNC_VER_KEY, String(state.playlists_version)); } catch {}
            }
            applyState();
            if (data.synced_playlists > 0) window.location.reload();
          }
        }
      } finally {
        btn.disabled = false;
        btn.textContent = 'J’ai activé mon appareil — Actualiser';
      }
    });

    document.body.appendChild(wrap);
  }

  function applyState() {
    removeOverlays();
    if (!state || !state.configured) return;

    let pill = document.getElementById('apaz-lic-sidebar-btn');
    const bottom = document.querySelector('.sidebar-bottom');
    if (bottom && !pill) {
      pill = document.createElement('button');
      pill.id = 'apaz-lic-sidebar-btn';
      pill.type = 'button';
      pill.className = 'apaz-lic-pill-btn';
      pill.addEventListener('click', () => renderModal(false));
      bottom.parentElement?.insertBefore(pill, bottom);
    }
    if (pill) {
      pill.textContent =
        state.status === 'active_lifetime'
          ? `MAC ${state.mac_address} · À vie`
          : state.status === 'active_1y'
            ? `MAC ${state.mac_address} · Actif`
            : `MAC ${state.mac_address} · J-${state.days_remaining ?? 0}`;
    }

    if (!state.usable) {
      if (globalThis.ApazI18n?.needsLanguageChoice) {
        window.addEventListener('apaz:language-chosen', () => renderModal(true), { once: true });
      } else {
        renderModal(true);
      }
      return;
    }

    if (state.status === 'trial') {
      const days = typeof state.days_remaining === 'number' ? state.days_remaining : 14;
      const bar = document.createElement('div');
      bar.id = 'apaz-license-banner';
      bar.className = `apaz-lic-banner ${days <= 5 ? 'is-urgent' : ''}`;
      bar.innerHTML = `
        <span class="apaz-lic-banner-desktop">Version d’essai 14 jours : <strong>${days} jour(s) restant(s)</strong> · MAC <code dir="ltr">${esc(state.mac_address)}</code></span>
        <span class="apaz-lic-banner-mobile">Essai gratuit : <strong>${days}j restants</strong></span>
        <button type="button" data-lic-open>Activer</button>
      `;
      bar.querySelector('[data-lic-open]')?.addEventListener('click', () => renderModal(false));
      document.querySelector('.workspace')?.prepend(bar);

      // Informe clairement l'utilisateur dès le 1er lancement qu'il est en essai 30 jours
      // et qu'il peut activer immédiatement son adresse MAC.
      let welcomed = false;
      try { welcomed = localStorage.getItem(WELCOME_KEY) === state.mac_address; } catch {}
      if (!welcomed) {
        const openWelcome = () => {
          try { localStorage.setItem(WELCOME_KEY, state.mac_address || '1'); } catch {}
          renderModal(false);
        };
        if (globalThis.ApazI18n?.needsLanguageChoice) {
          window.addEventListener('apaz:language-chosen', openWelcome, { once: true });
        } else {
          openWelcome();
        }
      }
    }
  }

  function readSyncedVersion() {
    try { return Number(localStorage.getItem(SYNC_VER_KEY) || '0'); } catch { return 0; }
  }

  function writeSyncedVersion(ver) {
    try { localStorage.setItem(SYNC_VER_KEY, String(ver)); } catch {}
  }

  async function maybeAutoSyncPlaylists(lic) {
    if (!lic || !lic.usable || lic.offline) return;
    const targetVer = Number(lic.playlists_version || 1);
    if (readSyncedVersion() === targetVer) return;
    try {
      if (directMode) {
        if (!lic.device_token) return;
        const synced = await syncDirectPlaylists(lic.device_token);
        writeSyncedVersion(targetVer);
        if (synced > 0) window.location.reload();
      } else {
        const res = await fetch('/api/license/refresh', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sync_playlists: true }),
        });
        if (!res.ok) return;
        const data = await res.json();
        if (data.license) {
          state = data.license;
          applyState();
        }
        writeSyncedVersion(Number(data.license?.playlists_version || targetVer));
        if (data.synced_playlists > 0) window.location.reload();
      }
    } catch {
      // Silencieux : ne bloque jamais l'interface si le réseau coupe.
    }
  }

  async function init() {
    if (location.protocol === 'file:' && !window.ApazTizen && !window.ApazWebOS) return;
    const plat = detectClientPlatform();
    // Sur Samsung Tizen et LG webOS, on effectue le handshake HTTPS direct.
    // Sur Android / Android TV (window.ApazAndroid) et Windows/macOS, on passe par /api/license natif.
    if (!window.ApazAndroid && (plat === 'tizen' || plat === 'webos')) {
      directMode = true;
      const out = await directHandshake(false);
      state = out.license;
      applyState();
      maybeAutoSyncPlaylists(state);
      return;
    }
    try {
      const res = await fetch('/api/license', { cache: 'no-store', credentials: 'same-origin' });
      if (!res.ok) return;
      state = await res.json();
      applyState();
      if (!state?.configured) return;
      // Rafraîchit la licence en arrière-plan au démarrage pour capter les activations
      // et les nouvelles playlists ajoutées depuis panel.apazplayer.com/portal.
      fetch('/api/license/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sync_playlists: false }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.license) {
            state = data.license;
            applyState();
            maybeAutoSyncPlaylists(state);
          }
        })
        .catch(() => {});
    } catch {
      // Mode dev local sans panel configuré.
    }
  }

  window.ApazLicense = { init, open: () => state && renderModal(false) };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();

/* Licence & Activation ApazPlayer (MAC + Device Key + essai 72h / 1 An offert via Espace VIP)
 * - Windows / macOS : passe par le service local /api/license (Ed25519 + MachineGuid).
 * - Android / Android TV : passe par /api/license natif (Android ID + cache 72h).
 * - Samsung Tizen / LG webOS : handshake direct HTTPS vers panel.apazplayer.com.
 */
(() => {
  'use strict';

  const PANEL_URL = 'https://panel.apazplayer.com';
  const CACHE_KEY = 'apaz-license-cache-v1';
  const SEED_KEY = 'apaz-device-seed-v1';
  const SESSION_PROMPT_KEY = 'apaz-trial-prompted-session-v1';
  const OFFER_ACK_KEY = 'apaz-trial-offer-ack-v1';
  const SYNC_VER_KEY = 'apaz-playlists-synced-ver-v1';
  let waitingForSourcesReady = false;
  let sourcesReadyTimer = 0;

  const esc = (v) =>
    String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const LIC_I18N = {
    fr: {
      bannedTitle: 'Appareil suspendu',
      expiredTitle: 'Prolongez votre essai depuis votre téléphone',
      modalTitle: 'Espace Membre & Playlists',
      trialTitle: 'Ajoutez votre playlist en 30 secondes',
      blockingSub: 'Votre période d’essai est terminée. Scannez ce QR code pour continuer sur cet appareil.',
      lifetimeSub: 'Licence À vie active sur cet appareil. Gérez vos playlists M3U/Xtream depuis votre Espace Membre.',
      yearSub: (d) => `Licence 1 An active jusqu’au ${d}. Gérez vos playlists M3U/Xtream depuis votre Espace Membre.`,
      trialSub: (days, end) => `Scannez ce QR code avec votre téléphone pour coller votre lien M3U ou Xtream (${days} jour(s) restant(s) · fin le ${end}).`,
      pillLifetime: 'LICENCE À VIE',
      pillYear: 'LICENCE 1 AN',
      pillTrial: '1 SCAN = AJOUT RAPIDE',
      pillExpired: '1 SCAN = AJOUT RAPIDE',
      close: 'Fermer',
      scanPhone: 'Scannez avec votre téléphone',
      macLabel: 'ADRESSE MAC',
      keyLabel: 'DEVICE KEY',
      memberLabel: 'CODE MEMBRE',
      portalLabel: 'Portail :',
      syncBtn: 'Synchroniser playlists / Actualiser',
      checking: 'Synchronisation…',
      openPortal: 'Ouvrir le portail',
      continueTrial: 'Continuer l’essai',
      continueApp: 'Continuer',
      bannerDesktop: (days, mac) => `Essai : <strong>${days} jour(s) restant(s)</strong> · MAC <code dir="ltr">${mac}</code>`,
      bannerMobile: (days) => `Essai : <strong>${days}j</strong> restants`,
      activateBtn: 'Espace Membre / QR Code',
      pillLifetimeShort: (mac) => `MAC ${mac} · À vie`,
      pillActiveShort: (mac) => `MAC ${mac} · Actif`,
      pillTrialShort: (mac, days) => `MAC ${mac} · J-${days}`,
      offlineErr: 'Serveur injoignable. Vérifiez votre connexion Internet.',
      qrBadge: '1 SCAN = TOUT GÉRER',
      qrBadgeOffer: 'AJOUTER MA PLAYLIST',
      memberDirectNote: 'Connexion directe en 1 scan',
      openMember: 'Ouvrir l’Espace Membre',
      copyCodeBtn: 'Copier le Code Membre',
      copiedBtn: 'Code copié ✓',
      step1Title: 'Scannez le QR code avec votre téléphone',
      step1Desc: 'Ouvrez la page sécurisée directement depuis l’appareil photo.',
      step2Title: 'Ajoutez votre playlist M3U ou Xtream',
      step2Desc: 'Collez votre lien en quelques secondes, sans rien taper.',
      step3Title: 'Actualisez dans Sources pour regarder',
      step3Desc: 'Vos chaînes, films et séries s’affichent automatiquement.',
    },
    en: {
      bannedTitle: 'Device suspended',
      expiredTitle: 'Extend your trial from your phone',
      modalTitle: 'Member Area & Playlists',
      trialTitle: 'Add your playlist in 30 seconds',
      blockingSub: 'Your trial period has ended. Scan this QR code to continue on this device.',
      lifetimeSub: 'Lifetime license active on this device. Manage your M3U/Xtream playlists from your Member Area.',
      yearSub: (d) => `1-Year license active until ${d}. Manage your M3U/Xtream playlists from your Member Area.`,
      trialSub: (days, end) => `Scan this QR code with your phone to paste your M3U or Xtream link (${days} day(s) left · ends ${end}).`,
      pillLifetime: 'LIFETIME LICENSE',
      pillYear: '1-YEAR LICENSE',
      pillTrial: '1 SCAN = QUICK ADD',
      pillExpired: '1 SCAN = QUICK ADD',
      close: 'Close',
      scanPhone: 'Scan with your phone',
      macLabel: 'MAC ADDRESS',
      keyLabel: 'DEVICE KEY',
      memberLabel: 'MEMBER CODE',
      portalLabel: 'Portal:',
      syncBtn: 'Sync playlists / Refresh',
      checking: 'Syncing…',
      openPortal: 'Open portal',
      continueTrial: 'Continue free trial',
      continueApp: 'Continue',
      bannerDesktop: (days, mac) => `Trial: <strong>${days} day(s) left</strong> · MAC <code dir="ltr">${mac}</code>`,
      bannerMobile: (days) => `Trial: <strong>${days}d</strong> left`,
      activateBtn: 'Member Area / QR',
      pillLifetimeShort: (mac) => `MAC ${mac} · Lifetime`,
      pillActiveShort: (mac) => `MAC ${mac} · Active`,
      pillTrialShort: (mac, days) => `MAC ${mac} · ${days}d left`,
      offlineErr: 'Server unreachable. Check your Internet connection.',
      qrBadge: '1 SCAN = MANAGE ALL',
      qrBadgeOffer: 'ADD MY PLAYLIST',
      memberDirectNote: 'Instant 1-scan sign-in',
      openMember: 'Open Member Area',
      copyCodeBtn: 'Copy Member Code',
      copiedBtn: 'Code copied ✓',
      step1Title: 'Scan the QR code with your phone',
      step1Desc: 'Open the secure page directly from your camera.',
      step2Title: 'Add your M3U or Xtream playlist',
      step2Desc: 'Paste your link in seconds without typing on the device.',
      step3Title: 'Refresh in Sources to watch',
      step3Desc: 'Your channels, movies and series appear automatically.',
    },
    es: {
      bannedTitle: 'Dispositivo suspendido',
      expiredTitle: 'Amplía tu prueba desde tu móvil',
      modalTitle: 'Área de Miembro y Listas',
      trialTitle: 'Añade tu lista en 30 segundos',
      blockingSub: 'Tu periodo de prueba ha terminado. Escanea este código QR para continuar en este dispositivo.',
      lifetimeSub: 'Licencia de por vida activa. Gestiona tus listas M3U/Xtream desde tu Área de Miembro.',
      yearSub: (d) => `Licencia de 1 Año activa hasta el ${d}. Gestiona tus listas M3U/Xtream desde tu Área de Miembro.`,
      trialSub: (days, end) => `Escanea este código QR con tu móvil para pegar tu enlace M3U o Xtream (${days} día(s) restante(s) · hasta el ${end}).`,
      pillLifetime: 'LICENCIA DE POR VIDA',
      pillYear: 'LICENCIA 1 AÑO',
      pillTrial: '1 ESCANEO = AÑADIR RÁPIDO',
      pillExpired: '1 ESCANEO = AÑADIR RÁPIDO',
      close: 'Cerrar',
      scanPhone: 'Escanea con tu móvil',
      macLabel: 'DIRECCIÓN MAC',
      keyLabel: 'DEVICE KEY',
      memberLabel: 'CÓDIGO MIEMBRO',
      portalLabel: 'Portal:',
      syncBtn: 'Sincronizar listas / Actualizar',
      checking: 'Sincronizando…',
      openPortal: 'Abrir portal',
      continueTrial: 'Continuar prueba',
      continueApp: 'Continuar',
      bannerDesktop: (days, mac) => `Prueba: <strong>${days} día(s) restante(s)</strong> · MAC <code dir="ltr">${mac}</code>`,
      bannerMobile: (days) => `Prueba: <strong>${days}d</strong>`,
      activateBtn: 'Área de Miembro / QR',
      pillLifetimeShort: (mac) => `MAC ${mac} · Vitalicia`,
      pillActiveShort: (mac) => `MAC ${mac} · Activa`,
      pillTrialShort: (mac, days) => `MAC ${mac} · ${days}d`,
      offlineErr: 'Servidor inaccesible. Comprueba tu conexión.',
      qrBadge: '1 ESCANEO = GESTIÓN TOTAL',
      qrBadgeOffer: 'AÑADIR MI LISTA',
      memberDirectNote: 'Acceso directo en 1 escaneo',
      openMember: 'Abrir Área de Miembro',
      copyCodeBtn: 'Copiar Código Miembro',
      copiedBtn: 'Código copiado ✓',
      step1Title: 'Escanea el código QR con tu móvil',
      step1Desc: 'Abre la página segura directamente desde la cámara.',
      step2Title: 'Añade tu lista M3U o Xtream',
      step2Desc: 'Pega tu enlace en segundos, sin escribir nada.',
      step3Title: 'Actualiza en Fuentes para ver',
      step3Desc: 'Tus canales, películas y series aparecen automáticamente.',
    },
    pt: {
      bannedTitle: 'Dispositivo suspenso',
      expiredTitle: 'Prolongue o seu teste pelo telemóvel',
      modalTitle: 'Área de Membro e Playlists',
      trialTitle: 'Adicione a sua playlist em 30 segundos',
      blockingSub: 'O seu período de teste terminou. Leia este código QR para continuar neste dispositivo.',
      lifetimeSub: 'Licença vitalícia ativa. Gira as suas playlists M3U/Xtream na sua Área de Membro.',
      yearSub: (d) => `Licença de 1 Ano ativa até ${d}. Gira as suas playlists M3U/Xtream na sua Área de Membro.`,
      trialSub: (days, end) => `Leia este código QR com o telemóvel para colar o seu link M3U ou Xtream (${days} dia(s) restante(s) · até ${end}).`,
      pillLifetime: 'LICENÇA VITALÍCIA',
      pillYear: 'LICENÇA 1 ANO',
      pillTrial: '1 SCAN = ADIÇÃO RÁPIDA',
      pillExpired: '1 SCAN = ADIÇÃO RÁPIDA',
      close: 'Fechar',
      scanPhone: 'Leia com o telemóvel',
      macLabel: 'ENDEREÇO MAC',
      keyLabel: 'DEVICE KEY',
      memberLabel: 'CÓDIGO MEMBRO',
      portalLabel: 'Portal:',
      syncBtn: 'Sincronizar playlists / Atualizar',
      checking: 'A sincronizar…',
      openPortal: 'Abrir portal',
      continueTrial: 'Continuar teste',
      continueApp: 'Continuar',
      bannerDesktop: (days, mac) => `Teste: <strong>${days} dia(s) restante(s)</strong> · MAC <code dir="ltr">${mac}</code>`,
      bannerMobile: (days) => `Teste: <strong>${days}d</strong>`,
      activateBtn: 'Área de Membro / QR',
      pillLifetimeShort: (mac) => `MAC ${mac} · Vitalícia`,
      pillActiveShort: (mac) => `MAC ${mac} · Ativa`,
      pillTrialShort: (mac, days) => `MAC ${mac} · ${days}d`,
      offlineErr: 'Servidor indisponível. Verifique a ligação à Internet.',
      qrBadge: '1 SCAN = GERIR TUDO',
      qrBadgeOffer: 'ADICIONAR PLAYLIST',
      memberDirectNote: 'Acesso direto em 1 scan',
      openMember: 'Abrir Área de Membro',
      copyCodeBtn: 'Copiar Código Membro',
      copiedBtn: 'Código copiado ✓',
      step1Title: 'Leia o código QR com o telemóvel',
      step1Desc: 'Abra a página segura diretamente pela câmara.',
      step2Title: 'Adicione a sua playlist M3U ou Xtream',
      step2Desc: 'Cole o seu link em segundos, sem escrever nada.',
      step3Title: 'Atualize em Fontes para ver',
      step3Desc: 'Os seus canais, filmes e séries aparecem automaticamente.',
    },
    ar: {
      bannedTitle: 'الجهاز موقوف',
      expiredTitle: 'مدّد تجربتك من هاتفك',
      modalTitle: 'مساحة الأعضاء وقوائم التشغيل',
      trialTitle: 'أضف قائمتك خلال 30 ثانية',
      blockingSub: 'انتهت فترة التجربة. امسح رمز QR هذا للمتابعة على هذا الجهاز.',
      lifetimeSub: 'الترخيص مدى الحياة نشط على هذا الجهاز. أدر قوائم M3U/Xtream من مساحة الأعضاء.',
      yearSub: (d) => `ترخيص سنة واحدة نشط حتى ${d}. أدر قوائم M3U/Xtream من مساحة الأعضاء.`,
      trialSub: (days, end) => `امسح رمز QR هذا بهاتفك للصق رابط M3U أو Xtream (${days} يوم متبقٍ · حتى ${end}).`,
      pillLifetime: 'ترخيص مدى الحياة',
      pillYear: 'ترخيص سنة واحدة',
      pillTrial: 'مسحة واحدة = إضافة سريعة',
      pillExpired: 'مسحة واحدة = إضافة سريعة',
      close: 'إغلاق',
      scanPhone: 'امسح الرمز بهاتفك',
      macLabel: 'عنوان MAC',
      keyLabel: 'DEVICE KEY',
      memberLabel: 'رمز العضو',
      portalLabel: 'البوابة:',
      syncBtn: 'مزامنة القوائم / تحديث',
      checking: 'جارٍ المزامنة…',
      openPortal: 'فتح البوابة',
      continueTrial: 'متابعة التجربة',
      continueApp: 'متابعة',
      bannerDesktop: (days, mac) => `التجربة: <strong>متبقي ${days} يوم</strong> · MAC <code dir="ltr">${mac}</code>`,
      bannerMobile: (days) => `التجربة: <strong>${days} يوم</strong>`,
      activateBtn: 'مساحة الأعضاء / QR',
      pillLifetimeShort: (mac) => `MAC ${mac} · مدى الحياة`,
      pillActiveShort: (mac) => `MAC ${mac} · نشط`,
      pillTrialShort: (mac, days) => `MAC ${mac} · ${days} يوم`,
      offlineErr: 'تعذر الاتصال بالخادم. تحقق من اتصالك بالإنترنت.',
      qrBadge: 'مسحة واحدة لإدارة كل شيء',
      qrBadgeOffer: 'إضافة قائمتي',
      memberDirectNote: 'دخول مباشر بمسحة واحدة',
      openMember: 'فتح مساحة الأعضاء',
      copyCodeBtn: 'نسخ رمز العضو',
      copiedBtn: 'تم نسخ الرمز ✓',
      step1Title: 'امسح رمز QR بهاتفك',
      step1Desc: 'افتح الصفحة الآمنة مباشرة من الكاميرا.',
      step2Title: 'أضف قائمة M3U أو Xtream',
      step2Desc: 'الصق رابطك خلال ثوانٍ دون كتابة يدوية.',
      step3Title: 'حدّث في المصادر للمشاهدة',
      step3Desc: 'تظهر قنواتك وأفلامك ومسلسلاتك تلقائياً.',
    },
    ja: {
      bannedTitle: 'デバイス利用停止',
      expiredTitle: 'スマホからトライアルを延長',
      modalTitle: 'メンバーエリア・プレイリスト',
      trialTitle: '30秒でプレイリストを追加',
      blockingSub: 'トライアル期間が終了しました。QRコードをスキャンして続行してください。',
      lifetimeSub: '永久ライセンスが有効です。メンバーエリアからM3U/Xtreamプレイリストを管理できます。',
      yearSub: (d) => `1年ライセンス有効期限：${d}。メンバーエリアからM3U/Xtreamプレイリストを管理できます。`,
      trialSub: (days, end) => `スマホでQRコードをスキャンしてM3U/Xtreamリンクを貼り付けてください（残り${days}日 · ${end}まで）。`,
      pillLifetime: '永久ライセンス',
      pillYear: '1年ライセンス',
      pillTrial: '1スキャン = かんたん追加',
      pillExpired: '1スキャン = かんたん追加',
      close: '閉じる',
      scanPhone: 'スマホでスキャン',
      macLabel: 'MACアドレス',
      keyLabel: 'デバイスキー',
      memberLabel: 'メンバーコード',
      portalLabel: 'ポータル：',
      syncBtn: 'プレイリスト同期 / 更新',
      checking: '同期中…',
      openPortal: 'ポータルを開く',
      continueTrial: 'トライアルを続ける',
      continueApp: '続ける',
      bannerDesktop: (days, mac) => `トライアル：<strong>残り${days}日</strong> · MAC <code dir="ltr">${mac}</code>`,
      bannerMobile: (days) => `お試し：<strong>残り${days}日</strong>`,
      activateBtn: 'メンバーエリア / QR',
      pillLifetimeShort: (mac) => `MAC ${mac} · 永久`,
      pillActiveShort: (mac) => `MAC ${mac} · 有効`,
      pillTrialShort: (mac, days) => `MAC ${mac} · 残り${days}日`,
      offlineErr: 'サーバーに接続できません。インターネット接続をご確認ください。',
      qrBadge: '1スキャンで一括管理',
      qrBadgeOffer: 'プレイリストを追加',
      memberDirectNote: '1スキャンで自動ログイン',
      openMember: 'メンバーエリアを開く',
      copyCodeBtn: 'メンバーコードをコピー',
      copiedBtn: 'コピーしました ✓',
      step1Title: 'スマホでQRコードをスキャン',
      step1Desc: 'カメラから安全なページを直接開きます。',
      step2Title: 'M3UまたはXtreamを追加',
      step2Desc: '数秒でリンクを貼り付けられます。',
      step3Title: 'ソースを更新して視聴',
      step3Desc: 'チャンネル・映画・ドラマが自動で表示されます。',
    },
  };

  function currentLang() {
    const l = String(globalThis.ApazI18n?.lang || 'en').toLowerCase().slice(0, 2);
    return LIC_I18N[l] ? l : 'en';
  }

  function L() {
    return LIC_I18N[currentLang()] || LIC_I18N.en;
  }

  let state = null;
  let directMode = false;
  let qrPollTimer = null;
  let waitingForLangChoice = false;

  function stopQrPoll() {
    if (qrPollTimer) {
      window.clearInterval(qrPollTimer);
      qrPollTimer = null;
    }
  }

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
      member_code: resp.member_code || null,
      member_qr_url: resp.member_qr_url || '',
      member_qr_data_url: resp.member_qr_data_url || '',
      device_token: resp.device_token,
      portal_url: resp.portal_url || PANEL_URL + '/vip',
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

  async function directHandshake(syncPlaylists, reason) {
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
          app_version: '1.0.2',
          lang: currentLang(),
          reason: reason || 'startup',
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
          error: L().offlineErr,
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

  async function refreshFromBackend(syncPlaylists, reason) {
    if (directMode) {
      return directHandshake(syncPlaylists, reason || 'refresh');
    }
    const res = await fetch('/api/license/refresh', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sync_playlists: Boolean(syncPlaylists),
        lang: currentLang(),
        reason: reason || 'refresh',
      }),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return { license: data.license, synced: Number(data.synced_playlists || 0) };
  }

  function formatDate(iso) {
    if (!iso) return '—';
    try {
      return new Intl.DateTimeFormat(globalThis.ApazI18n?.locale || 'en-GB', { dateStyle: 'medium' }).format(new Date(iso));
    } catch {
      return iso;
    }
  }

  function removeOverlays() {
    stopQrPoll();
    document.getElementById('apaz-license-banner')?.remove();
    document.getElementById('apaz-license-lock')?.remove();
  }

  function isPlayStore() {
    if (!window.ApazAndroid?.info) return false;
    try {
      const info = JSON.parse(window.ApazAndroid.info());
      if (info && (info.playStore === true || info.canSelfUpdate === false)) return true;
    } catch {}
    return false;
  }

  function isAndroidPhone() {
    if (!window.ApazAndroid) return false;
    if (isPlayStore()) return false;
    if (document.documentElement.dataset.apazDevice === 'tv') return false;
    try {
      const info = JSON.parse(window.ApazAndroid.info());
      if (info && info.television) return false;
    } catch {}
    return true;
  }

  function buildVipLink() {
    const raw = state?.member_qr_url || state?.qr_url || `${PANEL_URL}/vip`;
    const lang = currentLang();
    if (/\/v\/[^/?#]+/i.test(raw)) {
      if (/[?&]l=/.test(raw)) {
        return raw.replace(/([?&]l=)[^&]*/i, '$1' + encodeURIComponent(lang));
      }
      return raw + (raw.includes('?') ? '&' : '?') + 'l=' + encodeURIComponent(lang);
    }
    if (/[?&]lang=/.test(raw)) {
      return raw.replace(/([?&]lang=)[^&]*/i, '$1' + encodeURIComponent(lang));
    }
    return raw + (raw.includes('?') ? '&' : '?') + 'lang=' + encodeURIComponent(lang);
  }

  function renderModal(blocking) {
    stopQrPoll();
    document.getElementById('apaz-license-lock')?.remove();
    const t = L();
    const wrap = document.createElement('div');
    wrap.id = 'apaz-license-lock';
    wrap.className = `apaz-lic-overlay ${blocking ? 'is-blocking' : ''}`;
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('data-no-i18n', '1');

    const title = blocking
      ? (state.status === 'banned' ? t.bannedTitle : t.expiredTitle)
      : (state.status === 'trial' ? t.trialTitle : t.modalTitle);

    const qrBadgeLabel = (blocking || state.status === 'trial') ? t.qrBadgeOffer : t.qrBadge;

    const subtitle = blocking
      ? t.blockingSub
      : (state.status === 'active_lifetime'
          ? t.lifetimeSub
          : state.status === 'active_1y'
            ? t.yearSub(formatDate(state.license_expires_at))
            : t.trialSub(state.days_remaining ?? 0, formatDate(state.trial_ends_at)));

    const pillLabel =
      state.status === 'active_lifetime'
        ? t.pillLifetime
        : state.status === 'active_1y'
          ? t.pillYear
          : state.status === 'trial'
            ? t.pillTrial
            : t.pillExpired;

    const vipHref = buildVipLink();
    const qrImgSrc = state.member_qr_data_url || state.qr_data_url || '';
    const continueLabel = state.status === 'trial' ? t.continueTrial : t.continueApp;
    const canOpenVip = isAndroidPhone();

    wrap.innerHTML = `
      <div class="apaz-lic-card apaz-lic-card-wide">
        <div class="apaz-lic-head">
          <span class="apaz-lic-pill">${esc(pillLabel)}</span>
          ${blocking ? '' : `<button type="button" class="apaz-lic-close" data-lic-close aria-label="${esc(t.close)}">×</button>`}
        </div>
        <h2>${esc(title)}</h2>
        <p class="apaz-lic-sub">${esc(subtitle)}</p>

        <div class="apaz-lic-unified">
          <div class="apaz-lic-qr-panel">
            <span class="apaz-lic-subbadge is-member">${esc(qrBadgeLabel)}</span>
            ${qrImgSrc
              ? (canOpenVip
                  ? `<a class="apaz-lic-qr-wrap is-member is-clickable" data-lic-open-vip href="${esc(vipHref)}" dir="ltr" aria-label="${esc(t.openMember)}"><img class="apaz-lic-qr is-large" src="${esc(qrImgSrc)}" alt="QR Code Espace Membre" width="212" height="212"></a>`
                  : `<div class="apaz-lic-qr-wrap is-member" dir="ltr"><img class="apaz-lic-qr is-large" src="${esc(qrImgSrc)}" alt="QR Code Espace Membre" width="212" height="212"></div>`)
              : ''}
            ${canOpenVip
              ? `<a class="apaz-lic-support-link" data-lic-open-vip href="${esc(vipHref)}" dir="ltr">panel.apazplayer.com/vip</a>`
              : `<span class="apaz-lic-support-link" dir="ltr">panel.apazplayer.com/vip</span>`}
          </div>

          <div class="apaz-lic-right-col">
            <div class="apaz-lic-id-card">
              <div class="apaz-lic-member-highlight">
                <span class="apaz-lic-id-label is-gold">${esc(t.memberLabel)}</span>
                <strong class="apaz-lic-member-code" dir="ltr">${esc(state.member_code || '—')}</strong>
                <span class="apaz-lic-id-note">${esc(t.memberDirectNote)}</span>
              </div>
              <div class="apaz-lic-id-divider"></div>
              <div class="apaz-lic-device-creds">
                <div class="apaz-lic-id-row">
                  <span class="apaz-lic-id-label">${esc(t.macLabel)}</span>
                  <strong dir="ltr">${esc(state.mac_address || '—')}</strong>
                </div>
                <div class="apaz-lic-id-row">
                  <span class="apaz-lic-id-label">${esc(t.keyLabel)}</span>
                  <strong class="is-accent" dir="ltr">${esc(state.device_key || '—')}</strong>
                </div>
              </div>
            </div>

            <div class="apaz-lic-steps-card">
              <div class="apaz-lic-step">
                <span class="apaz-lic-step-num">1</span>
                <div>
                  <strong>${esc(t.step1Title)}</strong>
                  <p>${esc(t.step1Desc)}</p>
                </div>
              </div>
              <div class="apaz-lic-step">
                <span class="apaz-lic-step-num">2</span>
                <div>
                  <strong>${esc(t.step2Title)}</strong>
                  <p>${esc(t.step2Desc)}</p>
                </div>
              </div>
              <div class="apaz-lic-step">
                <span class="apaz-lic-step-num">3</span>
                <div>
                  <strong>${esc(t.step3Title)}</strong>
                  <p>${esc(t.step3Desc)}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
        ${state.error ? `<p class="apaz-lic-err">${esc(state.error)}</p>` : ''}

        <div class="apaz-lic-actions">
          ${blocking
            ? `<button type="button" class="apaz-lic-btn-primary" data-focus data-lic-refresh>${esc(t.syncBtn)}</button>`
            : `<button type="button" class="apaz-lic-btn-primary" data-focus data-lic-close>${esc(continueLabel)}</button>
               <button type="button" class="apaz-lic-btn-ghost" data-focus data-lic-refresh>${esc(t.syncBtn)}</button>`}
          ${canOpenVip
            ? `<a class="apaz-lic-btn-ghost is-member-cta" data-focus data-lic-open-vip href="${esc(vipHref)}">${esc(t.openMember)}</a>`
            : ''}
          ${state.member_code
            ? `<button type="button" class="apaz-lic-btn-ghost${canOpenVip ? '' : ' is-member-cta'}" data-focus data-lic-copy-code>${esc(t.copyCodeBtn)}</button>`
            : ''}
        </div>
      </div>
    `;

    const closeModal = async () => {
      stopQrPoll();
      wrap.remove();
      // On mémorise la validation si l'utilisateur bénéficie d'une offre étendue (30j+).
      if (!blocking && state && (state.offer_claimed === true || Number(state.days_remaining || 0) > 30)) {
        try { localStorage.setItem(OFFER_ACK_KEY, String(state.mac_address || '1')); } catch {}
      }
      // Si l'utilisateur vient de scanner le QR et d'ajouter sa playlist puis clique "Continuer",
      // on déclenche une synchro silencieuse si aucune source locale n'est encore présente.
      if (!blocking && !window.ApazSources?.isActive?.()) {
        try {
          const out = await refreshFromBackend(true, 'refresh');
          if (out?.license) {
            state = out.license;
            if (state.usable && !state.offline && state.playlists_version) {
              writeSyncedVersion(state.playlists_version);
            }
          }
          if (out?.synced > 0) window.location.reload();
        } catch {}
      }
    };

    wrap.querySelectorAll('[data-lic-close]').forEach((el) => el.addEventListener('click', closeModal));
    wrap.querySelectorAll('[data-lic-open-vip]').forEach((el) => {
      el.addEventListener('click', (ev) => {
        if (isPlayStore()) {
          ev.preventDefault();
          return;
        }
        if (window.ApazAndroid?.openExternal) {
          ev.preventDefault();
          window.ApazAndroid.openExternal(vipHref);
        }
      });
    });
    wrap.querySelector('[data-lic-copy-code]')?.addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      const code = String(state?.member_code || '').trim();
      if (!code) return;
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(code);
        } else {
          const ta = document.createElement('textarea');
          ta.value = code;
          ta.style.position = 'fixed';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          ta.remove();
        }
        btn.textContent = t.copiedBtn;
        window.setTimeout(() => {
          btn.textContent = t.copyCodeBtn;
        }, 2000);
      } catch {}
    });
    wrap.querySelector('[data-lic-refresh]')?.addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      btn.disabled = true;
      btn.textContent = t.checking;
      try {
        const out = await refreshFromBackend(true, 'refresh');
        if (out?.license) {
          state = out.license;
          if (state.usable && !state.offline && state.playlists_version) {
            writeSyncedVersion(state.playlists_version);
          }
          applyState();
          if (out.synced > 0) window.location.reload();
        }
      } finally {
        btn.disabled = false;
        btn.textContent = t.syncBtn;
      }
    });

    document.body.appendChild(wrap);
    const licCard = wrap.querySelector('.apaz-lic-card');
    if (licCard) licCard.scrollTop = 0;
    wrap.scrollTop = 0;
    const isNarrow = Boolean(window.matchMedia?.('(max-width: 760px)').matches);
    const focusEl = isNarrow
      ? (wrap.querySelector('.apaz-lic-close') || wrap.querySelector('.apaz-lic-btn-primary'))
      : wrap.querySelector('.apaz-lic-btn-primary');
    focusEl?.focus?.({ preventScroll: true });

    // Auto-polling discret toutes les 10s tant que la fenêtre QR est ouverte
    // pour capter immédiatement une playlist ajoutée ou une licence activée depuis le smartphone.
    const prevVersion = Number(state?.playlists_version || 0);
    const prevStatus = state?.status;
    qrPollTimer = window.setInterval(async () => {
      if (!document.getElementById('apaz-license-lock')) {
        stopQrPoll();
        return;
      }
      try {
        const out = await refreshFromBackend(false, 'refresh');
        if (!out?.license) return;
        const next = out.license;
        const versionChanged = Number(next.playlists_version || 0) > prevVersion;
        const statusChanged = next.status !== prevStatus && next.usable;
        if (versionChanged || statusChanged) {
          stopQrPoll();
          const syncedOut = await refreshFromBackend(true, 'refresh');
          state = syncedOut?.license || next;
          if (state.usable && !state.offline && state.playlists_version) {
            writeSyncedVersion(state.playlists_version);
          }
          applyState();
          if ((syncedOut?.synced || 0) > 0 || statusChanged) {
            window.location.reload();
          }
        }
      } catch {}
    }, 10_000);
  }

  function applyState() {
    const existingModal = document.getElementById('apaz-license-lock');
    const modalWasOpen = Boolean(existingModal);
    const modalWasBlocking = Boolean(existingModal?.classList.contains('is-blocking'));
    removeOverlays();
    if (!state || !state.configured) return;
    const t = L();
    try { window.dispatchEvent(new CustomEvent('apaz:license', { detail: state })); } catch {}

    let pill = document.getElementById('apaz-lic-sidebar-btn');
    const bottom = document.querySelector('.sidebar-bottom');
    if (bottom && !pill) {
      pill = document.createElement('button');
      pill.id = 'apaz-lic-sidebar-btn';
      pill.type = 'button';
      pill.className = 'apaz-lic-pill-btn';
      pill.setAttribute('data-no-i18n', '1');
      pill.addEventListener('click', () => openModalWithFreshLang());
      bottom.parentElement?.insertBefore(pill, bottom);
    }
    if (pill) {
      pill.textContent =
        state.status === 'active_lifetime'
          ? t.pillLifetimeShort(state.mac_address)
          : state.status === 'active_1y'
            ? t.pillActiveShort(state.mac_address)
            : t.pillTrialShort(state.mac_address, state.days_remaining ?? 0);
    }

    if (!state.usable) {
      if (globalThis.ApazI18n?.needsLanguageChoice) {
        if (!waitingForLangChoice) {
          waitingForLangChoice = true;
          window.addEventListener('apaz:language-chosen', () => {
            waitingForLangChoice = false;
            openModalWithFreshLang(true);
          }, { once: true });
        }
      } else {
        renderModal(true);
      }
      return;
    }

    if (state.status === 'trial') {
      const days = typeof state.days_remaining === 'number' ? state.days_remaining : 3;
      const bar = document.createElement('div');
      bar.id = 'apaz-license-banner';
      bar.className = `apaz-lic-banner ${days <= 5 ? 'is-urgent' : ''}`;
      bar.setAttribute('data-no-i18n', '1');
      bar.innerHTML = `
        <span class="apaz-lic-banner-desktop">${t.bannerDesktop(days, esc(state.mac_address))}</span>
        <span class="apaz-lic-banner-mobile">${t.bannerMobile(days)}</span>
        <button type="button" data-lic-open>${esc(t.activateBtn)}</button>
      `;
      bar.querySelector('[data-lic-open]')?.addEventListener('click', () => openModalWithFreshLang(false));
      document.querySelector('.workspace')?.prepend(bar);

      let promptedThisLaunch = false;
      try { promptedThisLaunch = sessionStorage.getItem(SESSION_PROMPT_KEY) === '1'; } catch {}
      if (!promptedThisLaunch) {
        const shouldOpenForTrial = () => {
          if (!state || !state.usable || state.status !== 'trial') return false;
          const sourcesApi = window.ApazSources;
          const hasSource = Boolean(sourcesApi?.hasAnySource?.() || sourcesApi?.isActive?.());
          if (hasSource) return false;
          let offerAck = false;
          try {
            const ack = localStorage.getItem(OFFER_ACK_KEY);
            offerAck = Boolean(ack && (!state.mac_address || ack === String(state.mac_address)));
          } catch {}
          if (offerAck && (state.offer_claimed === true || Number(state.days_remaining || 0) >= 28)) {
            return false;
          }
          return true;
        };

        const openTrialStartup = () => {
          waitingForLangChoice = false;
          waitingForSourcesReady = false;
          if (sourcesReadyTimer) {
            window.clearTimeout(sourcesReadyTimer);
            sourcesReadyTimer = 0;
          }
          if (!shouldOpenForTrial()) {
            try { sessionStorage.setItem(SESSION_PROMPT_KEY, '1'); } catch {}
            return;
          }
          try { sessionStorage.setItem(SESSION_PROMPT_KEY, '1'); } catch {}
          openModalWithFreshLang(false);
        };

        const waitForSourcesThenOpen = () => {
          const sourcesApi = window.ApazSources;
          if (sourcesApi && typeof sourcesApi.isReady === 'function' && !sourcesApi.isReady()) {
            if (!waitingForSourcesReady) {
              waitingForSourcesReady = true;
              const onReady = () => {
                if (waitingForSourcesReady) openTrialStartup();
              };
              window.addEventListener('apaz:sources-ready', onReady, { once: true });
              sourcesReadyTimer = window.setTimeout(onReady, 2500);
            }
            return;
          }
          openTrialStartup();
        };

        if (globalThis.ApazI18n?.needsLanguageChoice) {
          if (!waitingForLangChoice) {
            waitingForLangChoice = true;
            window.addEventListener('apaz:language-chosen', waitForSourcesThenOpen, { once: true });
          }
        } else {
          waitForSourcesThenOpen();
        }
      } else if (modalWasOpen) {
        renderModal(false);
      }
    } else if (modalWasOpen && !modalWasBlocking) {
      renderModal(false);
    }
    try { window.dispatchEvent(new CustomEvent('apaz:license-updated', { detail: state })); } catch {}
  }

  async function openModalWithFreshLang(blocking = false) {
    if (!state) return;
    // Regénère le QR code unifié (/v/CODE?l=xx ou /vip?lang=xx) côté serveur si besoin
    const lang = currentLang();
    const desiredRe = new RegExp(`[?&](?:lang|l)=${lang}(?:&|$)`, 'i');
    const targetQrUrl = state.member_qr_url || state.qr_url || '';
    const hasQrImg = Boolean(state.member_qr_data_url || state.qr_data_url);
    if (!targetQrUrl || !desiredRe.test(targetQrUrl) || !hasQrImg) {
      try {
        const out = await refreshFromBackend(false, 'refresh');
        if (out?.license) state = out.license;
      } catch {}
    }
    renderModal(blocking);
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
      const out = await refreshFromBackend(true, 'refresh');
      if (!out) return;
      if (out.license) {
        state = out.license;
        applyState();
      }
      writeSyncedVersion(Number(out.license?.playlists_version || targetVer));
      if (out.synced > 0) window.location.reload();
    } catch {
      // Silencieux : ne bloque jamais l'interface si le réseau coupe.
    }
  }

  async function init() {
    if (location.protocol === 'file:' && !window.ApazTizen && !window.ApazWebOS) return;
    const plat = detectClientPlatform();
    if (!window.ApazAndroid && (plat === 'tizen' || plat === 'webos')) {
      directMode = true;
      const out = await directHandshake(false, 'startup');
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
      refreshFromBackend(false, 'startup')
        .then((out) => {
          if (out?.license) {
            state = out.license;
            applyState();
            maybeAutoSyncPlaylists(state);
          }
        })
        .catch(() => {});
    } catch {
      // Mode dev local sans panel configuré.
    }
  }

  async function syncNow() {
    const out = await refreshFromBackend(true, 'refresh');
    if (out?.license) {
      state = out.license;
      applyState();
    }
    return out;
  }

  function isPaidLicense() {
    if (/[?&]preview_trial=1(?:&|$)/.test(location.search)) return false;
    if (!state || !state.configured) return true;
    return state.status === 'active_1y' || state.status === 'active_lifetime';
  }

  window.ApazLicense = {
    init,
    open: () => openModalWithFreshLang(false),
    getState: () => state,
    getVipUrl: () => buildVipLink(),
    isPaidLicense,
    syncNow,
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();

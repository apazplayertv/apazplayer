/* Licence & Activation ApazPlayer (MAC + Device Key + essai 14 jours)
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
  const SYNC_VER_KEY = 'apaz-playlists-synced-ver-v1';

  const esc = (v) =>
    String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const LIC_I18N = {
    fr: {
      bannedTitle: 'Appareil suspendu',
      expiredTitle: 'Votre période d’essai gratuit est terminée',
      modalTitle: 'Espace Membre & Playlists',
      blockingSub: 'Scannez ce QR Code ou rendez-vous sur votre Espace Membre pour gérer cet appareil, puis cliquez sur « Synchroniser / Actualiser ».',
      lifetimeSub: 'Licence À vie active sur cet appareil. Gérez vos playlists et votre support depuis votre Espace Membre.',
      yearSub: (d) => `Licence 1 An active jusqu’au ${d}.`,
      trialSub: (days, end) => `Essai gratuit actif : ${days} jour(s) restant(s) (fin le ${end}). Scannez ce QR Code pour gérer vos playlists depuis votre téléphone.`,
      pillLifetime: 'LICENCE À VIE',
      pillYear: 'LICENCE 1 AN',
      pillTrial: 'ESSAI 14 JOURS',
      pillExpired: 'COMPTE REQUIS',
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
      bannerDesktop: (days, mac) => `Version d’essai 14 jours : <strong>${days} jour(s) restant(s)</strong> · MAC <code dir="ltr">${mac}</code>`,
      bannerMobile: (days) => `Essai gratuit : <strong>${days}j restants</strong>`,
      activateBtn: 'Mon espace / QR Code',
      pillLifetimeShort: (mac) => `MAC ${mac} · À vie`,
      pillActiveShort: (mac) => `MAC ${mac} · Actif`,
      pillTrialShort: (mac, days) => `MAC ${mac} · J-${days}`,
      offlineErr: 'Serveur injoignable. Vérifiez votre connexion Internet.',
      qrBadge: '★ 1 SCAN = GESTION PLAYLISTS',
      memberDirectNote: 'Connexion directe en 1 scan',
      openMember: 'Ouvrir l’Espace Membre',
      copyCodeBtn: 'Copier le Code Membre',
      copiedBtn: 'Code copié ✓',
      step1Title: 'Envoyez vos playlists M3U / Xtream depuis votre téléphone',
      step1Desc: 'Synchronisation automatique chiffrée dès que vous actualisez.',
      step2Title: 'Synchronisez votre compte et vos appareils en 1 scan',
      step2Desc: 'Retrouvez cet appareil et vos paramètres depuis votre espace web.',
      step3Title: 'Support technique & messagerie 7j/7',
      step3Desc: 'Enregistrez vos coordonnées et échangez avec notre équipe.',
    },
    en: {
      bannedTitle: 'Device suspended',
      expiredTitle: 'Your free trial has ended',
      modalTitle: 'Member Area & Playlists',
      blockingSub: 'Scan this QR Code or visit your Member Area to manage this device, then click “Sync / Refresh”.',
      lifetimeSub: 'Lifetime license active on this device. Manage your playlists and support from your Member Area.',
      yearSub: (d) => `1-Year license active until ${d}.`,
      trialSub: (days, end) => `Free trial active: ${days} day(s) left (ends ${end}). Scan this QR Code to manage your playlists from your phone.`,
      pillLifetime: 'LIFETIME LICENSE',
      pillYear: '1-YEAR LICENSE',
      pillTrial: '14-DAY FREE TRIAL',
      pillExpired: 'ACCOUNT REQUIRED',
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
      bannerDesktop: (days, mac) => `14-day free trial: <strong>${days} day(s) left</strong> · MAC <code dir="ltr">${mac}</code>`,
      bannerMobile: (days) => `Free trial: <strong>${days}d left</strong>`,
      activateBtn: 'Member Area / QR',
      pillLifetimeShort: (mac) => `MAC ${mac} · Lifetime`,
      pillActiveShort: (mac) => `MAC ${mac} · Active`,
      pillTrialShort: (mac, days) => `MAC ${mac} · ${days}d left`,
      offlineErr: 'Server unreachable. Check your Internet connection.',
      qrBadge: '★ 1 SCAN = PLAYLIST MANAGER',
      memberDirectNote: 'Instant 1-scan sign-in',
      openMember: 'Open Member Area',
      copyCodeBtn: 'Copy Member Code',
      copiedBtn: 'Code copied ✓',
      step1Title: 'Send your M3U / Xtream playlists from your phone',
      step1Desc: 'Encrypted auto-sync as soon as you refresh.',
      step2Title: 'Sync your account & devices in 1 scan',
      step2Desc: 'Manage this device and your settings from your web space.',
      step3Title: 'Technical support & messaging 7/7',
      step3Desc: 'Save your contact details and chat with our team.',
    },
    es: {
      bannedTitle: 'Dispositivo suspendido',
      expiredTitle: 'Tu periodo de prueba gratuita ha terminado',
      modalTitle: 'Área de Miembro y Listas',
      blockingSub: 'Escanea este código QR o accede a tu Área de Miembro para gestionar este dispositivo y pulsa «Sincronizar / Actualizar».',
      lifetimeSub: 'Licencia de por vida activa. Gestiona tus listas y el soporte desde tu Área de Miembro.',
      yearSub: (d) => `Licencia de 1 Año activa hasta el ${d}.`,
      trialSub: (days, end) => `Prueba gratuita activa: ${days} día(s) restante(s) (hasta el ${end}). Escanea este código QR para gestionar tus listas desde tu móvil.`,
      pillLifetime: 'LICENCIA DE POR VIDA',
      pillYear: 'LICENCIA 1 AÑO',
      pillTrial: 'PRUEBA 14 DÍAS',
      pillExpired: 'CUENTA REQUERIDA',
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
      bannerDesktop: (days, mac) => `Prueba gratuita 14 días: <strong>${days} día(s) restante(s)</strong> · MAC <code dir="ltr">${mac}</code>`,
      bannerMobile: (days) => `Prueba gratis: <strong>${days}d restantes</strong>`,
      activateBtn: 'Mi espacio / QR',
      pillLifetimeShort: (mac) => `MAC ${mac} · Vitalicia`,
      pillActiveShort: (mac) => `MAC ${mac} · Activa`,
      pillTrialShort: (mac, days) => `MAC ${mac} · ${days}d`,
      offlineErr: 'Servidor inaccesible. Comprueba tu conexión.',
      qrBadge: '★ 1 ESCANEO = GESTIÓN LISTAS',
      memberDirectNote: 'Acceso directo en 1 escaneo',
      openMember: 'Abrir Área de Miembro',
      copyCodeBtn: 'Copiar Código Miembro',
      copiedBtn: 'Código copiado ✓',
      step1Title: 'Envía tus listas M3U / Xtream desde tu móvil',
      step1Desc: 'Sincronización cifrada automática al actualizar.',
      step2Title: 'Sincroniza tu cuenta y dispositivos en 1 escaneo',
      step2Desc: 'Gestiona este dispositivo y tus ajustes desde tu espacio web.',
      step3Title: 'Soporte técnico y mensajería 7/7',
      step3Desc: 'Guarda tus datos de contacto y habla con nuestro equipo.',
    },
    pt: {
      bannedTitle: 'Dispositivo suspenso',
      expiredTitle: 'O seu teste gratuito terminou',
      modalTitle: 'Área de Membro e Playlists',
      blockingSub: 'Leia este código QR ou aceda à sua Área de Membro para gerir este dispositivo e clique em «Sincronizar / Atualizar».',
      lifetimeSub: 'Licença vitalícia ativa neste dispositivo. Gira as suas playlists e suporte na sua Área de Membro.',
      yearSub: (d) => `Licença de 1 Ano ativa até ${d}.`,
      trialSub: (days, end) => `Teste gratuito ativo: ${days} dia(s) restante(s) (termina a ${end}). Leia este código QR para gerir as suas playlists pelo telemóvel.`,
      pillLifetime: 'LICENÇA VITALÍCIA',
      pillYear: 'LICENÇA 1 ANO',
      pillTrial: 'TESTE 14 DIAS',
      pillExpired: 'CONTA NECESSÁRIA',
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
      bannerDesktop: (days, mac) => `Teste gratuito 14 dias: <strong>${days} dia(s) restante(s)</strong> · MAC <code dir="ltr">${mac}</code>`,
      bannerMobile: (days) => `Teste grátis: <strong>${days}d restantes</strong>`,
      activateBtn: 'Minha área / QR',
      pillLifetimeShort: (mac) => `MAC ${mac} · Vitalícia`,
      pillActiveShort: (mac) => `MAC ${mac} · Ativa`,
      pillTrialShort: (mac, days) => `MAC ${mac} · ${days}d`,
      offlineErr: 'Servidor indisponível. Verifique a ligação à Internet.',
      qrBadge: '★ 1 SCAN = GESTÃO PLAYLISTS',
      memberDirectNote: 'Acesso direto em 1 scan',
      openMember: 'Abrir Área de Membro',
      copyCodeBtn: 'Copiar Código Membro',
      copiedBtn: 'Código copiado ✓',
      step1Title: 'Envie as suas playlists M3U / Xtream pelo telemóvel',
      step1Desc: 'Sincronização cifrada automática assim que atualizar.',
      step2Title: 'Sincronize a sua conta e dispositivos em 1 scan',
      step2Desc: 'Gira este dispositivo e as suas definições no seu espaço web.',
      step3Title: 'Suporte técnico e mensagens 7/7',
      step3Desc: 'Guarde os seus contactos e fale com a nossa equipa.',
    },
    ar: {
      bannedTitle: 'الجهاز موقوف',
      expiredTitle: 'انتهت الفترة التجريبية المجانية',
      modalTitle: 'مساحة الأعضاء وقوائم التشغيل',
      blockingSub: 'امسح رمز QR هذا أو افتح مساحة الأعضاء لإدارة هذا الجهاز ثم اضغط «مزامنة / تحديث».',
      lifetimeSub: 'الترخيص مدى الحياة نشط على هذا الجهاز. أدر قوائم التشغيل والدعم من مساحة الأعضاء.',
      yearSub: (d) => `ترخيص سنة واحدة نشط حتى ${d}.`,
      trialSub: (days, end) => `تجربة مجانية نشطة: متبقي ${days} يوم/أيام (تنتهي في ${end}). امسح رمز QR هذا لإدارة قوائم التشغيل من هاتفك.`,
      pillLifetime: 'ترخيص مدى الحياة',
      pillYear: 'ترخيص سنة واحدة',
      pillTrial: 'تجربة 14 يوماً',
      pillExpired: 'الحساب مطلوب',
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
      bannerDesktop: (days, mac) => `تجربة مجانية 14 يوماً: <strong>متبقي ${days} يوم</strong> · MAC <code dir="ltr">${mac}</code>`,
      bannerMobile: (days) => `تجربة مجانية: <strong>${days} يوم</strong>`,
      activateBtn: 'مساحتي / رمز QR',
      pillLifetimeShort: (mac) => `MAC ${mac} · مدى الحياة`,
      pillActiveShort: (mac) => `MAC ${mac} · نشط`,
      pillTrialShort: (mac, days) => `MAC ${mac} · ${days} يوم`,
      offlineErr: 'تعذر الاتصال بالخادم. تحقق من اتصالك بالإنترنت.',
      qrBadge: '★ مسح واحد لإدارة القوائم',
      memberDirectNote: 'دخول مباشر بمسحة واحدة',
      openMember: 'فتح مساحة الأعضاء',
      copyCodeBtn: 'نسخ رمز العضو',
      copiedBtn: 'تم نسخ الرمز ✓',
      step1Title: 'أرسل قوائم M3U / Xtream من هاتفك بسهولة',
      step1Desc: 'مزامنة مشفرة تلقائية فور التحديث.',
      step2Title: 'زامن حسابك وأجهزتك بمسحة واحدة',
      step2Desc: 'أدر هذا الجهاز وإعداداتك من مساحتك على الويب.',
      step3Title: 'الدعم الفني والمراسلة طوال الأسبوع',
      step3Desc: 'احفظ بياناتك وتواصل مع فريقنا.',
    },
    ja: {
      bannedTitle: 'デバイス利用停止',
      expiredTitle: '無料トライアル期間が終了しました',
      modalTitle: 'メンバーエリア・プレイリスト',
      blockingSub: 'このQRコードをスキャンするかメンバーエリアでデバイスを管理し、「同期 / 更新」をクリックしてください。',
      lifetimeSub: 'このデバイスで永久ライセンスが有効です。メンバーエリアからプレイリスト管理やサポートを利用できます。',
      yearSub: (d) => `1年ライセンス有効期限：${d}。`,
      trialSub: (days, end) => `無料トライアル中：残り${days}日（${end}まで）。このQRコードをスキャンしてスマホからプレイリストを管理できます。`,
      pillLifetime: '永久ライセンス',
      pillYear: '1年ライセンス',
      pillTrial: '14日間無料トライアル',
      pillExpired: 'アカウントが必要です',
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
      bannerDesktop: (days, mac) => `14日間無料トライアル：<strong>残り${days}日</strong> · MAC <code dir="ltr">${mac}</code>`,
      bannerMobile: (days) => `無料トライアル：<strong>残り${days}日</strong>`,
      activateBtn: 'メンバー / QRコード',
      pillLifetimeShort: (mac) => `MAC ${mac} · 永久`,
      pillActiveShort: (mac) => `MAC ${mac} · 有効`,
      pillTrialShort: (mac, days) => `MAC ${mac} · 残り${days}日`,
      offlineErr: 'サーバーに接続できません。インターネット接続をご確認ください。',
      qrBadge: '★ 1スキャンでプレイリスト管理',
      memberDirectNote: '1スキャンで自動ログイン',
      openMember: 'メンバーエリアを開く',
      copyCodeBtn: 'メンバーコードをコピー',
      copiedBtn: 'コピーしました ✓',
      step1Title: 'スマホからM3U / Xtreamプレイリストを送信',
      step1Desc: '更新ボタンを押すだけで暗号化自動同期。',
      step2Title: '1スキャンでアカウントとデバイスを同期',
      step2Desc: 'Webメンバーエリアからこのデバイスと設定を管理。',
      step3Title: 'テクニカルサポート・メッセージ機能',
      step3Desc: '連絡先を登録してサポートチームへ連絡できます。',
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

  function buildVipLink() {
    const raw = state?.member_qr_url || state?.qr_url || `${PANEL_URL}/vip`;
    const lang = currentLang();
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
      : t.modalTitle;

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
            <span class="apaz-lic-subbadge is-member">${esc(t.qrBadge)}</span>
            ${qrImgSrc ? `<div class="apaz-lic-qr-wrap is-member" dir="ltr"><img class="apaz-lic-qr is-large" src="${esc(qrImgSrc)}" alt="QR Code Espace Membre" width="212" height="212"></div>` : ''}
            <span class="apaz-lic-support-link" dir="ltr">panel.apazplayer.com/vip</span>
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
          ${state.member_code
            ? `<button type="button" class="apaz-lic-btn-ghost is-member-cta" data-focus data-lic-copy-code>${esc(t.copyCodeBtn)}</button>`
            : ''}
        </div>
      </div>
    `;

    const closeModal = async () => {
      stopQrPoll();
      wrap.remove();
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
    wrap.querySelector('.apaz-lic-btn-primary')?.focus?.();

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
      const days = typeof state.days_remaining === 'number' ? state.days_remaining : 14;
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
        const openTrialStartup = () => {
          waitingForLangChoice = false;
          try { sessionStorage.setItem(SESSION_PROMPT_KEY, '1'); } catch {}
          openModalWithFreshLang(false);
        };
        if (globalThis.ApazI18n?.needsLanguageChoice) {
          if (!waitingForLangChoice) {
            waitingForLangChoice = true;
            window.addEventListener('apaz:language-chosen', openTrialStartup, { once: true });
          }
        } else {
          openTrialStartup();
        }
      } else if (modalWasOpen) {
        renderModal(false);
      }
    } else if (modalWasOpen && !modalWasBlocking) {
      renderModal(false);
    }
  }

  async function openModalWithFreshLang(blocking = false) {
    if (!state) return;
    // Regénère le QR code unifié (/vip) côté serveur avec &lang=<langue_choisie> si besoin
    const desired = `lang=${currentLang()}`;
    const targetQrUrl = state.member_qr_url || state.qr_url || '';
    const hasQrImg = Boolean(state.member_qr_data_url || state.qr_data_url);
    if (!targetQrUrl || !targetQrUrl.includes(desired) || !hasQrImg) {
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

  window.ApazLicense = { init, open: () => openModalWithFreshLang(false), getState: () => state, getVipUrl: () => buildVipLink() };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();

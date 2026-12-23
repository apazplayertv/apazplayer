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
  const SYNC_VER_KEY = 'apaz-playlists-synced-ver-v1';

  const esc = (v) =>
    String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const LIC_I18N = {
    fr: {
      bannedTitle: 'Appareil suspendu',
      expiredTitle: 'Prolongez votre essai (+7 jours offerts)',
      modalTitle: 'Espace Membre & Playlists',
      trialTitle: '72h offertes · +7 jours bonus en 1 scan',
      blockingSub: 'Vos 72h d’essai sont terminées. Scannez ce QR Code pour activer +7 jours offerts (sans CB) ou votre licence depuis votre Espace Membre.',
      lifetimeSub: 'Licence À vie active sur cet appareil. Gérez vos playlists M3U/Xtream illimitées et vos Passes VIP depuis votre Espace Membre.',
      yearSub: (d) => `Licence 1 An active jusqu’au ${d}. Gérez vos playlists M3U/Xtream illimitées et vos Passes VIP depuis votre Espace Membre.`,
      trialSub: (days, end) => `${days} jour(s) d’essai restant(s) (fin le ${end}). Scannez pour ajouter votre playlist et activer +7 jours offerts.`,
      pillLifetime: 'LICENCE À VIE',
      pillYear: 'LICENCE 1 AN',
      pillTrial: 'ESSAI 72H · +7 JOURS OFFERTS',
      pillExpired: '+7 JOURS OFFERTS',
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
      bannerDesktop: (days, mac) => `Essai : <strong>${days} jour(s) restant(s)</strong> · +7 jours offerts sur l’Espace Membre · MAC <code dir="ltr">${mac}</code>`,
      bannerMobile: (days) => `Essai : <strong>${days}j</strong> · +7j offerts`,
      activateBtn: 'Espace Membre / QR Code',
      pillLifetimeShort: (mac) => `MAC ${mac} · À vie`,
      pillActiveShort: (mac) => `MAC ${mac} · Actif`,
      pillTrialShort: (mac, days) => `MAC ${mac} · J-${days}`,
      offlineErr: 'Serveur injoignable. Vérifiez votre connexion Internet.',
      qrBadge: '★ 1 SCAN = TOUT GÉRER',
      qrBadgeOffer: '72H + 7 JOURS OFFERTS · SANS CB',
      memberDirectNote: 'Connexion directe en 1 scan',
      openMember: 'Ouvrir l’Espace Membre',
      copyCodeBtn: 'Copier le Code Membre',
      copiedBtn: 'Code copié ✓',
      step1Title: 'Activez +7 jours supplémentaires offerts en 1 clic',
      step1Desc: 'Prolongation immédiate sur cet appareil, sans carte bancaire.',
      step2Title: 'Ajoutez votre playlist M3U / Xtream depuis votre téléphone',
      step2Desc: '1 playlist incluse en essai · Illimité avec Licence 1 An ou À vie.',
      step3Title: 'Actualisez dans Sources pour charger vos chaînes',
      step3Desc: 'Ajoutez sur votre Espace Membre puis cliquez sur Actualiser.',
    },
    en: {
      bannedTitle: 'Device suspended',
      expiredTitle: 'Extend your trial (+7 free days)',
      modalTitle: 'Member Area & Playlists',
      trialTitle: '72h free · +7 bonus days in 1 scan',
      blockingSub: 'Your 72h trial has ended. Scan this QR Code to activate +7 free days (no card) or your license from your Member Area.',
      lifetimeSub: 'Lifetime license active on this device. Manage unlimited M3U/Xtream playlists and VIP Passes from your Member Area.',
      yearSub: (d) => `1-Year license active until ${d}. Manage unlimited M3U/Xtream playlists and VIP Passes from your Member Area.`,
      trialSub: (days, end) => `${days} trial day(s) left (ends ${end}). Scan to add your playlist and unlock +7 free days.`,
      pillLifetime: 'LIFETIME LICENSE',
      pillYear: '1-YEAR LICENSE',
      pillTrial: '72H TRIAL · +7 FREE DAYS',
      pillExpired: '+7 FREE DAYS',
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
      bannerDesktop: (days, mac) => `Trial: <strong>${days} day(s) left</strong> · +7 free days in Member Area · MAC <code dir="ltr">${mac}</code>`,
      bannerMobile: (days) => `Trial: <strong>${days}d</strong> · +7d free`,
      activateBtn: 'Member Area / QR',
      pillLifetimeShort: (mac) => `MAC ${mac} · Lifetime`,
      pillActiveShort: (mac) => `MAC ${mac} · Active`,
      pillTrialShort: (mac, days) => `MAC ${mac} · ${days}d left`,
      offlineErr: 'Server unreachable. Check your Internet connection.',
      qrBadge: '★ 1 SCAN = MANAGE ALL',
      qrBadgeOffer: '72H + 7 FREE DAYS · NO CARD',
      memberDirectNote: 'Instant 1-scan sign-in',
      openMember: 'Open Member Area',
      copyCodeBtn: 'Copy Member Code',
      copiedBtn: 'Code copied ✓',
      step1Title: 'Activate +7 extra free days in 1 click',
      step1Desc: 'Instant extension on this device, no credit card required.',
      step2Title: 'Add your M3U / Xtream playlist from your phone',
      step2Desc: '1 playlist included in trial · Unlimited with 1-Year or Lifetime license.',
      step3Title: 'Refresh in Sources to load your channels',
      step3Desc: 'Add in your Member Area then click Refresh.',
    },
    es: {
      bannedTitle: 'Dispositivo suspendido',
      expiredTitle: 'Desbloquea tu 1 Año gratis (0 EUR)',
      modalTitle: 'Área de Miembro y Listas',
      trialTitle: '1 Año Gratis - Actívalo en 1 escaneo',
      blockingSub: 'Tus 72h de prueba han terminado. Escanea este código QR para activar 1 Año gratis (0 EUR, sin tarjeta) desde tu Área VIP.',
      lifetimeSub: 'Licencia de por vida activa. Gestiona tus listas M3U/Xtream y tus Pases VIP desde tu Área de Miembro.',
      yearSub: (d) => `Licencia de 1 Año activa hasta el ${d}. Gestiona tus listas M3U/Xtream y tus Pases VIP desde tu Área de Miembro.`,
      trialSub: (days, end) => `${days} día(s) de prueba restante(s) (hasta el ${end}). Escanea para activar 1 Año gratis (0 EUR, sin tarjeta) y tus ventajas VIP.`,
      pillLifetime: 'LICENCIA DE POR VIDA',
      pillYear: 'LICENCIA 1 AÑO',
      pillTrial: 'PRUEBA 72H · 1 AÑO GRATIS',
      pillExpired: '1 AÑO GRATIS',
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
      bannerDesktop: (days, mac) => `Prueba 72h: <strong>${days} día(s) restante(s)</strong> · 1 Año gratis (0 EUR, sin tarjeta) · MAC <code dir="ltr">${mac}</code>`,
      bannerMobile: (days) => `Prueba 72h: <strong>${days}d</strong> · 1 Año gratis`,
      activateBtn: 'Activar 1 Año / QR',
      pillLifetimeShort: (mac) => `MAC ${mac} · Vitalicia`,
      pillActiveShort: (mac) => `MAC ${mac} · Activa`,
      pillTrialShort: (mac, days) => `MAC ${mac} · ${days}d`,
      offlineErr: 'Servidor inaccesible. Comprueba tu conexión.',
      qrBadge: '★ 1 ESCANEO = GESTIÓN TOTAL',
      qrBadgeOffer: '0 EUR · SIN TARJETA · 10 SEG',
      memberDirectNote: 'Acceso directo en 1 escaneo',
      openMember: 'Abrir Área de Miembro',
      copyCodeBtn: 'Copiar Código Miembro',
      copiedBtn: 'Código copiado ✓',
      step1Title: 'Activa tu licencia gratis de 1 Año (0 EUR) en 1 clic',
      step1Desc: 'Desbloqueo automático en este dispositivo, sin tarjeta bancaria.',
      step2Title: 'Descubre nuestros Pases VIP y ventajas',
      step2Desc: 'Acceso directo a tu Área VIP al abrir el código QR.',
      step3Title: 'Envía tus listas M3U / Xtream desde tu móvil',
      step3Desc: 'Sincronización cifrada sin escribir manualmente.',
    },
    pt: {
      bannedTitle: 'Dispositivo suspenso',
      expiredTitle: 'Desbloqueie o seu 1 Ano grátis (0 EUR)',
      modalTitle: 'Área de Membro e Playlists',
      trialTitle: '1 Ano Grátis - Ative em 1 scan',
      blockingSub: 'As suas 72h de teste terminaram. Leia este código QR para ativar 1 Ano grátis (0 EUR, sem cartão) na sua Área VIP.',
      lifetimeSub: 'Licença vitalícia ativa. Gira as suas playlists M3U/Xtream e Passes VIP na sua Área de Membro.',
      yearSub: (d) => `Licença de 1 Ano ativa até ${d}. Gira as suas playlists M3U/Xtream e Passes VIP na sua Área de Membro.`,
      trialSub: (days, end) => `${days} dia(s) de teste restante(s) (termina a ${end}). Leia para ativar 1 Ano grátis (0 EUR, sem cartão) e vantagens VIP.`,
      pillLifetime: 'LICENÇA VITALÍCIA',
      pillYear: 'LICENÇA 1 ANO',
      pillTrial: 'TESTE 72H · 1 ANO GRÁTIS',
      pillExpired: '1 ANO GRÁTIS',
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
      bannerDesktop: (days, mac) => `Teste 72h: <strong>${days} dia(s) restante(s)</strong> · 1 Ano grátis (0 EUR, sem cartão) · MAC <code dir="ltr">${mac}</code>`,
      bannerMobile: (days) => `Teste 72h: <strong>${days}d</strong> · 1 Ano grátis`,
      activateBtn: 'Ativar 1 Ano / QR',
      pillLifetimeShort: (mac) => `MAC ${mac} · Vitalícia`,
      pillActiveShort: (mac) => `MAC ${mac} · Ativa`,
      pillTrialShort: (mac, days) => `MAC ${mac} · ${days}d`,
      offlineErr: 'Servidor indisponível. Verifique a ligação à Internet.',
      qrBadge: '★ 1 SCAN = GERIR TUDO',
      qrBadgeOffer: '0 EUR · SEM CARTÃO · 10 SEG',
      memberDirectNote: 'Acesso direto em 1 scan',
      openMember: 'Abrir Área de Membro',
      copyCodeBtn: 'Copiar Código Membro',
      copiedBtn: 'Código copiado ✓',
      step1Title: 'Ative a sua licença grátis de 1 Ano (0 EUR) em 1 clique',
      step1Desc: 'Desbloqueio automático neste dispositivo, sem cartão bancário.',
      step2Title: 'Descubra os nossos Passes VIP e vantagens',
      step2Desc: 'Acesso direto à sua Área VIP ao abrir o código QR.',
      step3Title: 'Envie as suas playlists M3U / Xtream pelo telemóvel',
      step3Desc: 'Sincronização encriptada sem escrever manualmente.',
    },
    ar: {
      bannedTitle: 'الجهاز موقوف',
      expiredTitle: 'فعّل سنتك المجانية (0 EUR)',
      modalTitle: 'مساحة الأعضاء وقوائم التشغيل',
      trialTitle: 'سنة مجانية - فعّلها بمسحة واحدة',
      blockingSub: 'انتهت تجربة الـ72 ساعة. امسح رمز QR هذا لتفعيل سنة مجانية (0 EUR، بدون بطاقة) من مساحة VIP.',
      lifetimeSub: 'الترخيص مدى الحياة نشط على هذا الجهاز. أدر قوائم M3U/Xtream وباقات VIP من مساحة الأعضاء.',
      yearSub: (d) => `ترخيص سنة واحدة نشط حتى ${d}. أدر قوائم M3U/Xtream وباقات VIP من مساحة الأعضاء.`,
      trialSub: (days, end) => `متبقي ${days} يوم/أيام من التجربة (تنتهي في ${end}). امسح لتفعيل سنة مجانية (0 EUR، بدون بطاقة) ومزايا VIP.`,
      pillLifetime: 'ترخيص مدى الحياة',
      pillYear: 'ترخيص سنة واحدة',
      pillTrial: 'تجربة 72 ساعة · سنة مجانية',
      pillExpired: 'سنة مجانية',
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
      bannerDesktop: (days, mac) => `تجربة 72 ساعة: <strong>متبقي ${days} يوم</strong> · سنة مجانية (0 EUR، بدون بطاقة) · MAC <code dir="ltr">${mac}</code>`,
      bannerMobile: (days) => `تجربة 72 ساعة: <strong>${days} يوم</strong> · سنة مجانية`,
      activateBtn: 'تفعيل سنة / QR',
      pillLifetimeShort: (mac) => `MAC ${mac} · مدى الحياة`,
      pillActiveShort: (mac) => `MAC ${mac} · نشط`,
      pillTrialShort: (mac, days) => `MAC ${mac} · ${days} يوم`,
      offlineErr: 'تعذر الاتصال بالخادم. تحقق من اتصالك بالإنترنت.',
      qrBadge: '★ مسحة واحدة لإدارة كل شيء',
      qrBadgeOffer: '0 EUR · بدون بطاقة · 10 ثوانٍ',
      memberDirectNote: 'دخول مباشر بمسحة واحدة',
      openMember: 'فتح مساحة الأعضاء',
      copyCodeBtn: 'نسخ رمز العضو',
      copiedBtn: 'تم نسخ الرمز ✓',
      step1Title: 'فعّل ترخيصك المجاني لسنة (0 EUR) بنقرة واحدة',
      step1Desc: 'فتح تلقائي على هذا الجهاز بدون بطاقة بنكية.',
      step2Title: 'اكتشف باقات VIP ومزايا الأعضاء',
      step2Desc: 'وصول مباشر إلى مساحة VIP فور فتح رمز QR.',
      step3Title: 'أرسل قوائم M3U / Xtream من هاتفك بسهولة',
      step3Desc: 'مزامنة مشفرة دون كتابة يدوية.',
    },
    ja: {
      bannedTitle: 'デバイス利用停止',
      expiredTitle: '無料1年ライセンスを解除（0 EUR）',
      modalTitle: 'メンバーエリア・プレイリスト',
      trialTitle: '無料1年 - 1スキャンで有効化',
      blockingSub: '72時間の無料トライアルが終了しました。QRコードをスキャンしてVIPエリアから無料1年（0 EUR・カード不要）を有効化してください。',
      lifetimeSub: '永久ライセンスが有効です。メンバーエリアからM3U/XtreamプレイリストとVIPパスを管理できます。',
      yearSub: (d) => `1年ライセンス有効期限：${d}。メンバーエリアからM3U/XtreamプレイリストとVIPパスを管理できます。`,
      trialSub: (days, end) => `トライアル残り${days}日（${end}まで）。スキャンして無料1年（0 EUR・カード不要）とVIP特典を有効化。`,
      pillLifetime: '永久ライセンス',
      pillYear: '1年ライセンス',
      pillTrial: '72時間お試し · 1年無料',
      pillExpired: '1年無料',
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
      bannerDesktop: (days, mac) => `72時間トライアル：<strong>残り${days}日</strong> · 1年無料（0 EUR・カード不要） · MAC <code dir="ltr">${mac}</code>`,
      bannerMobile: (days) => `72時間お試し：<strong>残り${days}日</strong> · 1年無料`,
      activateBtn: '1年無料を有効化 / QR',
      pillLifetimeShort: (mac) => `MAC ${mac} · 永久`,
      pillActiveShort: (mac) => `MAC ${mac} · 有効`,
      pillTrialShort: (mac, days) => `MAC ${mac} · 残り${days}日`,
      offlineErr: 'サーバーに接続できません。インターネット接続をご確認ください。',
      qrBadge: '★ 1スキャンで一括管理',
      qrBadgeOffer: '0 EUR · カード不要 · 10秒',
      memberDirectNote: '1スキャンで自動ログイン',
      openMember: 'メンバーエリアを開く',
      copyCodeBtn: 'メンバーコードをコピー',
      copiedBtn: 'コピーしました ✓',
      step1Title: '無料1年ライセンス（0 EUR）をワンクリックで有効化',
      step1Desc: 'クレジットカード不要で自動解除されます。',
      step2Title: 'VIPパスとメンバー特典を見る',
      step2Desc: 'QRコードを開くだけでVIPエリアへ直接アクセス。',
      step3Title: 'スマホからM3U / Xtreamプレイリストを送信',
      step3Desc: '手入力不要の暗号化同期。',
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

  function isAndroidPhone() {
    if (!window.ApazAndroid) return false;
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

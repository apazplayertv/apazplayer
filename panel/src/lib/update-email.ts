import type { BulkEmailMessage, MailLocale } from "./mail";
import { resolveWelcomeLocale } from "./welcome-email";

export function getPlatformDownloadUrl(platform?: string | null, appVersion?: string | null): string {
  if (/vega/i.test(appVersion || "")) return "https://apazplayer.com/android-tv";
  const map: Record<string, string> = {
    ps5: "https://apazplayer.com/ps5",
    windows: "https://apazplayer.com/windows",
    macos: "https://apazplayer.com/mac",
    android: "https://apazplayer.com/android-tv",
    android_tv: "https://apazplayer.com/android-tv",
    tizen: "https://apazplayer.com/samsung-tizen",
    webos: "https://apazplayer.com/lg-webos",
  };
  return (platform && map[platform]) || "https://apazplayer.com";
}

export function formatPlatformForEmail(platform?: string | null, appVersion?: string | null): string {
  if (/vega/i.test(appVersion || "")) return "Amazon Fire TV (Vega OS)";
  const map: Record<string, string> = {
    ps5: "PlayStation 5",
    windows: "Windows",
    macos: "macOS",
    android: "Android",
    android_tv: "Android TV",
    tizen: "Samsung Smart TV",
    webos: "LG Smart TV",
    ios: "iOS",
  };
  return (platform && map[platform]) || "ApazPlayer";
}

export function buildUpdateAnnouncementEmail(params: {
  to: string;
  version: string;
  countryCode?: string | null;
  platform?: string | null;
  appVersion?: string | null;
  overridePlatform?: string | null;
  notesByLocale?: Partial<Record<MailLocale, string>>;
}): { locale: MailLocale; message: BulkEmailMessage } {
  const locale = resolveWelcomeLocale(params.countryCode);
  const effPlatform =
    params.overridePlatform && params.overridePlatform !== "auto"
      ? params.overridePlatform
      : params.platform;
  const deviceLabel = formatPlatformForEmail(effPlatform, params.appVersion);
  const downloadUrl = getPlatformDownloadUrl(effPlatform, params.appVersion);
  const ver = params.version.trim().replace(/^v/i, "");

  const customNote =
    params.notesByLocale?.[locale]?.trim() ||
    params.notesByLocale?.en?.trim() ||
    params.notesByLocale?.fr?.trim() ||
    "";

  const isPs5 = effPlatform === "ps5";
  const isStorePlatform =
    effPlatform === "android" ||
    effPlatform === "android_tv" ||
    effPlatform === "tizen" ||
    effPlatform === "webos" ||
    /vega/i.test(params.appVersion || "");

  const copy: Record<
    MailLocale,
    {
      subject: string;
      badge: string;
      headline: string;
      ctaLabel: string;
      defaultNotes: string;
      intro: string;
      notesHeader: string;
      howToUpdate: string;
      keepLicense: string;
      optOut: string;
    }
  > = {
    fr: {
      subject: `Nouvelle mise à jour ApazPlayer v${ver} disponible (${deviceLabel})`,
      badge: `MISE À JOUR v${ver}`,
      headline: `ApazPlayer v${ver} est disponible !`,
      ctaLabel: `Mettre à jour / Télécharger v${ver}`,
      intro: `Bonjour,\n\nUne nouvelle mise à jour d'ApazPlayer (v${ver}) pour ${deviceLabel} vient d'être publiée.`,
      notesHeader: "Au programme de cette version :",
      defaultNotes:
        "• Améliorations de fluidité et de stabilité du lecteur\n• Optimisations de l'interface et de la navigation\n• Correctifs généraux pour une meilleure expérience",
      howToUpdate: isPs5
        ? "Comment mettre à jour : mettez à jour directement depuis le Prospero Store sur votre PS5, ou téléchargez la dernière version depuis notre site officiel ci-dessous."
        : isStorePlatform
          ? "Comment mettre à jour : mettez à jour directement depuis votre boutique d'applications (Store), ou téléchargez la dernière version depuis notre site officiel ci-dessous."
          : "Comment mettre à jour : téléchargez et installez simplement la dernière version depuis notre site officiel ci-dessous.",
      keepLicense:
        "Votre licence active et vos playlists sont automatiquement conservées lors de la mise à jour.\n\nBesoin d'aide ? Répondez directement à cet e-mail ou écrivez-nous à support@apazplayer.com.",
      optOut:
        "Vous recevez cet e-mail en tant que détenteur d'une licence ApazPlayer. Pour ne plus recevoir les annonces de mise à jour, répondez simplement STOP.",
    },
    en: {
      subject: `New ApazPlayer v${ver} update available (${deviceLabel})`,
      badge: `UPDATE v${ver}`,
      headline: `ApazPlayer v${ver} is now available!`,
      ctaLabel: `Update / Download v${ver}`,
      intro: `Hello,\n\nA new ApazPlayer update (v${ver}) for ${deviceLabel} has just been released.`,
      notesHeader: "What's new in this release:",
      defaultNotes:
        "• Improved player smoothness and playback stability\n• Interface and navigation optimizations\n• General fixes for an even better viewing experience",
      howToUpdate: isPs5
        ? "How to update: update directly from Prospero Store on your PS5, or download the latest release from our official website below."
        : isStorePlatform
          ? "How to update: update directly from your app store, or download the latest release from our official website below."
          : "How to update: simply download and install the latest release from our official website below.",
      keepLicense:
        "Your active license and playlists are automatically preserved when updating.\n\nNeed help? Simply reply to this email or contact us at support@apazplayer.com.",
      optOut:
        "You are receiving this email as an ApazPlayer license holder. Reply STOP at any time to opt out of update announcements.",
    },
    es: {
      subject: `Nueva actualización ApazPlayer v${ver} disponible (${deviceLabel})`,
      badge: `ACTUALIZACIÓN v${ver}`,
      headline: `¡ApazPlayer v${ver} ya está disponible!`,
      ctaLabel: `Actualizar / Descargar v${ver}`,
      intro: `Hola,\n\nAcabamos de lanzar una nueva actualización de ApazPlayer (v${ver}) para ${deviceLabel}.`,
      notesHeader: "Novedades de esta versión:",
      defaultNotes:
        "• Mejoras de fluidez y estabilidad en la reproducción\n• Optimizaciones de la interfaz y navegación\n• Correcciones generales para una mejor experiencia",
      howToUpdate: isPs5
        ? "Cómo actualizar: actualiza directamente desde Prospero Store en tu PS5, o descarga la última versión en nuestra web oficial abajo."
        : isStorePlatform
          ? "Cómo actualizar: actualiza directamente desde tu tienda de aplicaciones, o descarga la última versión en nuestra web oficial abajo."
          : "Cómo actualizar: descarga e instala la última versión desde nuestra web oficial abajo.",
      keepLicense:
        "Tu licencia activa y tus playlists se conservan automáticamente al actualizar.\n\n¿Necesitas ayuda? Responde a este correo o escríbenos a support@apazplayer.com.",
      optOut:
        "Recibes este correo por tener una licencia de ApazPlayer. Responde STOP si no deseas recibir más avisos de actualizaciones.",
    },
    pt: {
      subject: `Nova atualização ApazPlayer v${ver} disponível (${deviceLabel})`,
      badge: `ATUALIZAÇÃO v${ver}`,
      headline: `ApazPlayer v${ver} já está disponível!`,
      ctaLabel: `Atualizar / Baixar v${ver}`,
      intro: `Olá,\n\nUma nova atualização do ApazPlayer (v${ver}) para ${deviceLabel} acabou de ser lançada.`,
      notesHeader: "Novidades desta versão:",
      defaultNotes:
        "• Melhorias de fluidez e estabilidade na reprodução\n• Otimizações na interface e na navegação\n• Correções gerais para uma experiência ainda melhor",
      howToUpdate: isPs5
        ? "Como atualizar: atualize diretamente pela Prospero Store no seu PS5, ou baixe a versão mais recente em nosso site oficial abaixo."
        : isStorePlatform
          ? "Como atualizar: atualize diretamente pela sua loja de aplicativos, ou baixe a versão mais recente em nosso site oficial abaixo."
          : "Como atualizar: baixe e instale a versão mais recente em nosso site oficial abaixo.",
      keepLicense:
        "Sua licença ativa e suas playlists são mantidas automaticamente ao atualizar.\n\nPrecisa de ajuda? Responda a este e-mail ou escreva para support@apazplayer.com.",
      optOut:
        "Você recebe este e-mail por possuir uma licença do ApazPlayer. Responda STOP para não receber mais avisos de atualização.",
    },
    ar: {
      subject: `تحديث جديد لـ ApazPlayer v${ver} متاح الآن (${deviceLabel})`,
      badge: `تحديث v${ver}`,
      headline: `الإصدار الجديد ApazPlayer v${ver} متاح الآن!`,
      ctaLabel: `تحديث / تحميل v${ver}`,
      intro: `مرحبًا،\n\nيتوفر الآن تحديث جديد لتطبيق ApazPlayer (v${ver}) على ${deviceLabel}.`,
      notesHeader: "أبرز ما في هذا التحديث:",
      defaultNotes:
        "• تحسينات في سرعة واستقرار المشغل\n• تحسينات في الواجهة وسهولة التصفح\n• إصلاحات عامة لتجربة مشاهدة أفضل",
      howToUpdate: isPs5
        ? "طريقة التحديث: يمكنك التحديث مباشرة من متجر Prospero Store على PS5، أو تحميل أحدث إصدار من موقعنا الرسمي أدناه."
        : isStorePlatform
          ? "طريقة التحديث: يمكنك التحديث مباشرة من متجر التطبيقات، أو تحميل أحدث إصدار من موقعنا الرسمي أدناه."
          : "طريقة التحديث: قم بتحميل وتثبيت أحدث إصدار من موقعنا الرسمي أدناه.",
      keepLicense:
        "يتم الاحتفاظ برخصتك المفعّلة وقوائم التشغيل تلقائيًا عند التحديث.\n\nهل تحتاج إلى مساعدة؟ يمكنك الرد مباشرة على هذا البريد أو مراسلتنا على support@apazplayer.com.",
      optOut:
        "يصلك هذا البريد بصفتك حامل رخصة ApazPlayer. لإيقاف إشعارات التحديثات، يكفي الرد بكلمة STOP.",
    },
    ja: {
      subject: `ApazPlayer v${ver} 新しいアップデートが利用可能です (${deviceLabel})`,
      badge: `アップデート v${ver}`,
      headline: `ApazPlayer v${ver} がリリースされました！`,
      ctaLabel: `v${ver} をアップデート / ダウンロード`,
      intro: `こんにちは。\n\n${deviceLabel} 向けの ApazPlayer 新バージョン (v${ver}) が公開されました。`,
      notesHeader: "このバージョンの主な変更点：",
      defaultNotes:
        "• プレーヤーの動作速度と安定性の向上\n• インターフェースおよび操作性の改善\n• より快適な視聴体験のための全般的な修正",
      howToUpdate: isPs5
        ? "アップデート方法：PS5のProspero Storeから直接更新するか、下の公式サイトから最新バージョンをダウンロードしてください。"
        : isStorePlatform
          ? "アップデート方法：お使いのアプリストアから直接更新するか、下の公式サイトから最新バージョンをダウンロードしてください。"
          : "アップデート方法：下の公式サイトから最新バージョンをダウンロードしてインストールしてください。",
      keepLicense:
        "有効なライセンスとプレイリストはアップデート後も自動的に保持されます。\n\nご不明な点があれば、このメールにそのまま返信するか support@apazplayer.com までご連絡ください。",
      optOut:
        "このメールはApazPlayerライセンスをお持ちのお客様にお送りしています。アップデート通知の配信停止をご希望の場合は STOP とご返信ください。",
    },
    zh: {
      subject: `ApazPlayer v${ver} 新版本已发布 (${deviceLabel})`,
      badge: `版本更新 v${ver}`,
      headline: `ApazPlayer v${ver} 现已发布！`,
      ctaLabel: `更新 / 下载 v${ver}`,
      intro: `您好，\n\n适用于 ${deviceLabel} 的 ApazPlayer 新版本 (v${ver}) 现已发布。`,
      notesHeader: "本版本更新内容：",
      defaultNotes:
        "• 提升播放器流畅度与稳定性\n• 优化界面与遥控器导航体验\n• 常规修复，带来更佳观影体验",
      howToUpdate: isPs5
        ? "更新方式：直接在 PS5 的 Prospero Store 更新，或从下方官方网站下载最新版本。"
        : isStorePlatform
          ? "更新方式：直接从您的应用商店更新，或从下方官方网站下载最新版本。"
          : "更新方式：从下方官方网站下载并安装最新版本即可。",
      keepLicense:
        "更新后您的有效许可证和播放列表将自动保留。\n\n如需帮助，请直接回复此邮件或联系 support@apazplayer.com。",
      optOut:
        "您收到此邮件是因为您是 ApazPlayer 许可证持有者。如需退订更新通知，直接回复 STOP 即可。",
    },
    ru: {
      subject: `Доступно обновление ApazPlayer v${ver} (${deviceLabel})`,
      badge: `ОБНОВЛЕНИЕ v${ver}`,
      headline: `Вышла новая версия ApazPlayer v${ver}!`,
      ctaLabel: `Обновить / Скачать v${ver}`,
      intro: `Здравствуйте!\n\nВышло новое обновление ApazPlayer (v${ver}) для ${deviceLabel}.`,
      notesHeader: "Что нового в этой версии:",
      defaultNotes:
        "• Повышена плавность и стабильность воспроизведения\n• Улучшены интерфейс и навигация\n• Общие исправления для ещё более комфортного просмотра",
      howToUpdate: isPs5
        ? "Как обновить: обновите приложение напрямую в Prospero Store на PS5 или скачайте последнюю версию с нашего официального сайта ниже."
        : isStorePlatform
          ? "Как обновить: обновите приложение через магазин приложений или скачайте последнюю версию с официального сайта ниже."
          : "Как обновить: просто скачайте и установите последнюю версию с нашего официального сайта ниже.",
      keepLicense:
        "Ваша активная лицензия и плейлисты автоматически сохраняются при обновлении.\n\nНужна помощь? Ответьте на это письмо или напишите на support@apazplayer.com.",
      optOut:
        "Вы получили это письмо как владелец лицензии ApazPlayer. Чтобы отписаться от уведомлений об обновлениях, ответьте STOP.",
    },
    de: {
      subject: `Neues ApazPlayer-Update v${ver} verfügbar (${deviceLabel})`,
      badge: `UPDATE v${ver}`,
      headline: `ApazPlayer v${ver} ist jetzt verfügbar!`,
      ctaLabel: `v${ver} aktualisieren / herunterladen`,
      intro: `Hallo,\n\nein neues ApazPlayer-Update (v${ver}) für ${deviceLabel} wurde soeben veröffentlicht.`,
      notesHeader: "Das ist neu in dieser Version:",
      defaultNotes:
        "• Verbesserte Flüssigkeit und Stabilität des Players\n• Optimierungen an Benutzeroberfläche und Navigation\n• Allgemeine Fehlerbehebungen für ein noch besseres Seherlebnis",
      howToUpdate: isPs5
        ? "So aktualisierst du: Aktualisiere direkt über den Prospero Store auf deiner PS5 oder lade die neueste Version von unserer offiziellen Website herunter."
        : isStorePlatform
          ? "So aktualisierst du: Aktualisiere direkt über deinen App-Store oder lade die neueste Version von unserer offiziellen Website herunter."
          : "So aktualisierst du: Lade einfach die neueste Version von unserer offiziellen Website herunter und installiere sie.",
      keepLicense:
        "Deine aktive Lizenz und deine Playlists bleiben beim Update automatisch erhalten.\n\nBrauchst du Hilfe? Antworte einfach auf diese E-Mail oder schreibe uns an support@apazplayer.com.",
      optOut:
        "Du erhältst diese E-Mail als Inhaber einer ApazPlayer-Lizenz. Antworte jederzeit mit STOP, um keine Update-Benachrichtigungen mehr zu erhalten.",
    },
    it: {
      subject: `Nuovo aggiornamento ApazPlayer v${ver} disponibile (${deviceLabel})`,
      badge: `AGGIORNAMENTO v${ver}`,
      headline: `ApazPlayer v${ver} è ora disponibile!`,
      ctaLabel: `Aggiorna / Scarica v${ver}`,
      intro: `Ciao,\n\nè appena stato rilasciato un nuovo aggiornamento di ApazPlayer (v${ver}) per ${deviceLabel}.`,
      notesHeader: "Novità di questa versione:",
      defaultNotes:
        "• Migliorata la fluidità e la stabilità della riproduzione\n• Ottimizzazioni dell'interfaccia e della navigazione\n• Correzioni generali per un'esperienza ancora migliore",
      howToUpdate: isPs5
        ? "Come aggiornare: aggiorna direttamente da Prospero Store sulla tua PS5 oppure scarica l'ultima versione dal nostro sito ufficiale qui sotto."
        : isStorePlatform
          ? "Come aggiornare: aggiorna direttamente dal tuo app store oppure scarica l'ultima versione dal nostro sito ufficiale qui sotto."
          : "Come aggiornare: scarica e installa semplicemente l'ultima versione dal nostro sito ufficiale qui sotto.",
      keepLicense:
        "La tua licenza attiva e le tue playlist vengono conservate automaticamente durante l'aggiornamento.\n\nHai bisogno di aiuto? Rispondi a questa email o scrivici a support@apazplayer.com.",
      optOut:
        "Ricevi questa email come titolare di una licenza ApazPlayer. Rispondi STOP in qualsiasi momento per non ricevere più avvisi di aggiornamento.",
    },
    nl: {
      subject: `Nieuwe ApazPlayer-update v${ver} beschikbaar (${deviceLabel})`,
      badge: `UPDATE v${ver}`,
      headline: `ApazPlayer v${ver} is nu beschikbaar!`,
      ctaLabel: `v${ver} bijwerken / downloaden`,
      intro: `Hallo,\n\ner is zojuist een nieuwe update van ApazPlayer (v${ver}) voor ${deviceLabel} uitgebracht.`,
      notesHeader: "Wat is er nieuw in deze versie:",
      defaultNotes:
        "• Verbeterde vloeiendheid en stabiliteit van de speler\n• Optimalisaties aan de interface en navigatie\n• Algemene oplossingen voor een nog betere kijkervaring",
      howToUpdate: isPs5
        ? "Zo werk je bij: update rechtstreeks vanuit de Prospero Store op je PS5 of download de nieuwste versie via onze officiële website hieronder."
        : isStorePlatform
          ? "Zo werk je bij: update rechtstreeks via je app store of download de nieuwste versie via onze officiële website hieronder."
          : "Zo werk je bij: download en installeer eenvoudig de nieuwste versie via onze officiële website hieronder.",
      keepLicense:
        "Je actieve licentie en afspeellijsten blijven bij het bijwerken automatisch behouden.\n\nHulp nodig? Beantwoord deze e-mail of neem contact op via support@apazplayer.com.",
      optOut:
        "Je ontvangt deze e-mail als houder van een ApazPlayer-licentie. Antwoord op elk moment STOP om je af te melden voor update-meldingen.",
    },
    pl: {
      subject: `Nowa aktualizacja ApazPlayer v${ver} dostępna (${deviceLabel})`,
      badge: `AKTUALIZACJA v${ver}`,
      headline: `ApazPlayer v${ver} jest już dostępny!`,
      ctaLabel: `Zaktualizuj / Pobierz v${ver}`,
      intro: `Cześć,\n\nwłaśnie udostępniliśmy nową aktualizację ApazPlayer (v${ver}) dla urządzenia ${deviceLabel}.`,
      notesHeader: "Co nowego w tej wersji:",
      defaultNotes:
        "• Lepsza płynność i stabilność odtwarzania\n• Ulepszenia interfejsu i nawigacji\n• Ogólne poprawki dla jeszcze lepszych wrażeń",
      howToUpdate: isPs5
        ? "Jak zaktualizować: zaktualizuj bezpośrednio w Prospero Store na PS5 lub pobierz najnowszą wersję z naszej oficjalnej strony poniżej."
        : isStorePlatform
          ? "Jak zaktualizować: zaktualizuj w sklepie z aplikacjami lub pobierz najnowszą wersję z naszej oficjalnej strony poniżej."
          : "Jak zaktualizować: pobierz i zainstaluj najnowszą wersję z naszej oficjalnej strony poniżej.",
      keepLicense:
        "Twoja aktywna licencja i listy zostają automatycznie zachowane po aktualizacji.\n\nPotrzebujesz pomocy? Odpowiedz na tę wiadomość lub napisz na support@apazplayer.com.",
      optOut:
        "Otrzymujesz tę wiadomość jako posiadacz licencji ApazPlayer. Odpowiedz STOP, aby zrezygnować z powiadomień o aktualizacjach.",
    },
    tr: {
      subject: `Yeni ApazPlayer v${ver} güncellemesi mevcut (${deviceLabel})`,
      badge: `GÜNCELLEME v${ver}`,
      headline: `ApazPlayer v${ver} kullanıma sunuldu!`,
      ctaLabel: `v${ver} Güncelle / İndir`,
      intro: `Merhaba,\n\n${deviceLabel} için yeni bir ApazPlayer güncellemesi (v${ver}) yayınlandı.`,
      notesHeader: "Bu sürümdeki yenilikler:",
      defaultNotes:
        "• Oynatıcı akıcılığı ve kararlılığı artırıldı\n• Arayüz ve gezinme iyileştirildi\n• Daha iyi bir izleme deneyimi için genel düzeltmeler",
      howToUpdate: isPs5
        ? "Nasıl güncellenir: PS5'inizdeki Prospero Store üzerinden doğrudan güncelleyin veya aşağıdaki resmi sitemizden en son sürümü indirin."
        : isStorePlatform
          ? "Nasıl güncellenir: uygulama mağazanızdan doğrudan güncelleyin veya aşağıdaki resmi sitemizden en son sürümü indirin."
          : "Nasıl güncellenir: aşağıdaki resmi sitemizden en son sürümü indirip kurmanız yeterlidir.",
      keepLicense:
        "Aktif lisansınız ve listeleriniz güncelleme sırasında otomatik olarak korunur.\n\nYardıma mı ihtiyacınız var? Bu e-postayı yanıtlayın veya support@apazplayer.com adresine yazın.",
      optOut:
        "Bu e-postayı bir ApazPlayer lisans sahibi olarak alıyorsunuz. Güncelleme bildirimlerinden çıkmak için STOP yazarak yanıtlayabilirsiniz.",
    },
  };

  const c = copy[locale];
  const notesBody = customNote || c.defaultNotes;
  const text = [
    c.intro,
    `${c.notesHeader}\n${notesBody}`,
    c.howToUpdate,
    c.keepLicense,
    c.optOut,
  ].join("\n\n");

  return {
    locale,
    message: {
      to: params.to,
      subject: c.subject,
      badge: c.badge,
      headline: c.headline,
      ctaLabel: c.ctaLabel,
      ctaUrl: downloadUrl,
      text,
      lang: locale,
    },
  };
}

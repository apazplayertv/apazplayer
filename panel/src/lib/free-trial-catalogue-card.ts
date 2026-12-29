import type { PanelLang } from "@/lib/i18n";

export interface FreeTrialCatalogueCtaCopy {
  eyebrow: string;
  title: string;
  subtitle: string;
  button: string;
}

export const FREE_TRIAL_CATALOGUE_CTA: Record<PanelLang, FreeTrialCatalogueCtaCopy> = {
  fr: {
    eyebrow: "Aperçu inclus",
    title: "Consulter notre catalogue",
    subtitle: "Films 4K, séries & TV en direct",
    button: "Ouvrir",
  },
  en: {
    eyebrow: "Included preview",
    title: "Browse our catalogue",
    subtitle: "4K movies, series & live TV",
    button: "Open",
  },
  es: {
    eyebrow: "Vista previa",
    title: "Consultar nuestro catálogo",
    subtitle: "Películas 4K, series y TV en vivo",
    button: "Abrir",
  },
  pt: {
    eyebrow: "Prévia incluída",
    title: "Consultar nosso catálogo",
    subtitle: "Filmes 4K, séries e TV ao vivo",
    button: "Abrir",
  },
  ar: {
    eyebrow: "معاينة الكتالوج",
    title: "تصفح الكتالوج الخاص بنا",
    subtitle: "أفلام 4K ومسلسلات وبث مباشر",
    button: "فتح",
  },
  ja: {
    eyebrow: "プレビュー",
    title: "カタログを見る",
    subtitle: "4K映画・シリーズ・ライブTV",
    button: "開く",
  },
  zh: {
    eyebrow: "片库预览",
    title: "浏览我们的片库",
    subtitle: "4K 电影、剧集与直播电视",
    button: "打开",
  },
  ru: {
    eyebrow: "Обзор каталога",
    title: "Смотреть наш каталог",
    subtitle: "Фильмы 4K, сериалы и ТВ онлайн",
    button: "Открыть",
  },
  de: {
    eyebrow: "Katalog-Vorschau",
    title: "Unseren Katalog ansehen",
    subtitle: "4K-Filme, Serien & Live-TV",
    button: "Öffnen",
  },
  it: {
    eyebrow: "Anteprima catalogo",
    title: "Consulta il nostro catalogo",
    subtitle: "Film 4K, serie e TV in diretta",
    button: "Apri",
  },
  nl: {
    eyebrow: "Catalogusvoorbeeld",
    title: "Bekijk onze catalogus",
    subtitle: "4K-films, series & live tv",
    button: "Openen",
  },
  pl: {
    eyebrow: "Podgląd katalogu",
    title: "Zobacz nasz katalog",
    subtitle: "Filmy 4K, seriale i TV na żywo",
    button: "Otwórz",
  },
  tr: {
    eyebrow: "Katalog önizleme",
    title: "Kataloğumuza göz atın",
    subtitle: "4K filmler, diziler ve canlı TV",
    button: "Aç",
  },
};

export function getFreeTrialTeaserImageSrc(lang: PanelLang): string {
  return !lang || lang === "fr"
    ? "/vip/vip-teaser-card.jpg?v=4"
    : `/vip/vip-teaser-card-${lang}.jpg?v=4`;
}

export function detectFree14DayMessageLang(text: string): PanelLang | null {
  if (!text || !/apazplayer/i.test(text)) return null;
  if (!text.includes("+14") && !text.includes("14 يوماً")) return null;

  // Source 1: /api/vip/claim-free-year (13 languages)
  if (/Vos \+14 jours d'essai gratuit du lecteur ApazPlayer/i.test(text)) return "fr";
  if (/Your \+14-day free trial of the ApazPlayer app/i.test(text)) return "en";
  if (/Tus \+14 días de prueba gratuita de la app ApazPlayer/i.test(text)) return "es";
  if (/Os seus \+14 dias de teste gratuito da app ApazPlayer/i.test(text)) return "pt";
  if (/تم تفعيل \+14 يوماً تجربة مجانية لتطبيق ApazPlayer/.test(text)) return "ar";
  if (/ApazPlayer アプリ単体 \+14日間無料体験が/.test(text)) return "ja";
  if (/ApazPlayer 应用 \+14 天免费试用已激活/.test(text)) return "zh";
  if (/Ваши \+14 дней бесплатной пробы приложения ApazPlayer/i.test(text)) return "ru";
  if (/Deine \+14 Tage kostenlose Testphase der ApazPlayer-App/i.test(text)) return "de";
  if (/I tuoi \+14 giorni di prova gratuita dell'app ApazPlayer/i.test(text)) return "it";
  if (/Je \+14 dagen gratis proef van de ApazPlayer-app/i.test(text)) return "nl";
  if (/Twoje \+14 dni darmowego testu aplikacji ApazPlayer/i.test(text)) return "pl";
  if (/ApazPlayer uygulama \+14 gün ücretsiz denemeniz/i.test(text)) return "tr";

  // Source 2: /api/vip/playlists (playlist added + auto +14 days, 13 languages)
  if (/Vos \+14 jours d'essai offerts sont également actifs/i.test(text)) return "fr";
  if (/Your \+14 free trial days are also active/i.test(text)) return "en";
  if (/Tus \+14 días gratis también están activos/i.test(text)) return "es";
  if (/Os seus \+14 dias grátis também estão ativos/i.test(text)) return "pt";
  if (/كما تم تفعيل 14 يوماً مجانياً إضافياً حتى/.test(text)) return "ar";
  if (/\+14日間無料トライアルも/.test(text)) return "ja";
  if (/您的 \+14 天免费试用也已激活/.test(text)) return "zh";
  if (/Также активированы \+14 бесплатных дней/.test(text)) return "ru";
  if (/Deine \+14 Gratis-Tage sind ebenfalls/.test(text)) return "de";
  if (/I tuoi \+14 giorni gratis sono attivi/.test(text)) return "it";
  if (/Je \+14 gratis dagen zijn ook actief/.test(text)) return "nl";
  if (/Twoje \+14 darmowych dni próbnych jest również aktywne/.test(text)) return "pl";
  if (/\+14 ücretsiz deneme gününüz de/.test(text)) return "tr";

  return null;
}

export function isFree14DayActivationMessage(text: string): boolean {
  return detectFree14DayMessageLang(text) !== null;
}

const CATALOGUE_CARD_MARKER_RE = /\n?\[APAZ_CATALOGUE_CARD(?::([a-z]{2}))?(?::([A-Z]{2}))?\]\s*/i;

export interface ParsedCatalogueCardMarker {
  text: string;
  hasCatalogueCard: boolean;
  lang: PanelLang | null;
  countryCode: string | null;
}

const SUPPORTED_CARD_LANGS = new Set<PanelLang>([
  "fr",
  "en",
  "es",
  "pt",
  "ar",
  "ja",
  "zh",
  "ru",
  "de",
  "it",
  "nl",
  "pl",
  "tr",
]);

/**
 * Extracts and strips the invisible `[APAZ_CATALOGUE_CARD:lang:CC]` marker
 * inserted by the admin "Catalogue" button in Support messaging.
 */
export function extractCatalogueCardMarker(raw: string): ParsedCatalogueCardMarker {
  if (!raw) return { text: "", hasCatalogueCard: false, lang: null, countryCode: null };
  const match = raw.match(CATALOGUE_CARD_MARKER_RE);
  if (!match) {
    return { text: raw, hasCatalogueCard: false, lang: null, countryCode: null };
  }
  const rawLang = (match[1] || "").toLowerCase() as PanelLang;
  const lang = SUPPORTED_CARD_LANGS.has(rawLang) ? rawLang : null;
  const rawCc = (match[2] || "").toUpperCase();
  const countryCode = /^[A-Z]{2}$/.test(rawCc) ? rawCc : null;
  const cleaned = raw.replace(new RegExp(CATALOGUE_CARD_MARKER_RE.source, "gi"), "").trimEnd();
  return {
    text: cleaned,
    hasCatalogueCard: true,
    lang,
    countryCode,
  };
}

const CATALOGUE_CARD_INTRO: Record<PanelLang, string> = {
  fr: "Voici notre catalogue adapté à votre région 👇 Cliquez sur « Ouvrir » ci-dessous pour découvrir les packs disponibles :",
  en: "Here is our catalogue tailored to your region 👇 Tap “Open” below to view all available packs:",
  es: "Aquí tienes nuestro catálogo adaptado a tu región 👇 Pulsa «Abrir» abajo para ver todos los packs disponibles:",
  pt: "Aqui está o nosso catálogo adaptado à sua região 👇 Clique em «Abrir» abaixo para ver todos os pacotes disponíveis:",
  ar: "إليك الكتالوج الخاص بمنطقتك 👇 اضغط على «فتح» أدناه لاكتشاف جميع الباقات المتاحة:",
  ja: "お住まいの地域向けカタログはこちらです 👇 下の「開く」をタップして全プランをご覧ください：",
  zh: "以下是为您所在地区精选的片库目录 👇 点击下方“打开”查看全部可用套餐：",
  ru: "Вот наш каталог для вашего региона 👇 Нажмите «Открыть» ниже, чтобы посмотреть все доступные пакеты:",
  de: "Hier ist unser Katalog für Ihre Region 👇 Tippen Sie unten auf „Öffnen“, um alle verfügbaren Pakete zu sehen:",
  it: "Ecco il nostro catalogo adatto alla tua regione 👇 Tocca «Apri» qui sotto per vedere tutti i pacchetti disponibili:",
  nl: "Hier is onze catalogus voor jouw regio 👇 Tik hieronder op “Openen” om alle beschikbare pakketten te bekijken:",
  pl: "Oto nasz katalog dopasowany do Twojego regionu 👇 Kliknij „Otwórz” poniżej, aby zobaczyć wszystkie dostępne pakiety:",
  tr: "Bölgenize özel kataloğumuz burada 👇 Mevcut tüm paketleri görmek için aşağıdan «Aç» butonuna dokunun:",
};

export function buildCatalogueCardMessage(
  lang: PanelLang,
  countryCode?: string | null
): string {
  const safeLang = SUPPORTED_CARD_LANGS.has(lang) ? lang : "fr";
  const cc = (countryCode || "").trim().toUpperCase();
  const marker = /^[A-Z]{2}$/.test(cc)
    ? `[APAZ_CATALOGUE_CARD:${safeLang}:${cc}]`
    : `[APAZ_CATALOGUE_CARD:${safeLang}]`;
  const intro = CATALOGUE_CARD_INTRO[safeLang] || CATALOGUE_CARD_INTRO.fr;
  return `${intro}\n${marker}`;
}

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
  if (!text || !text.includes("+14") || !/apazplayer/i.test(text)) return null;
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
  return null;
}

export function isFree14DayActivationMessage(text: string): boolean {
  return detectFree14DayMessageLang(text) !== null;
}

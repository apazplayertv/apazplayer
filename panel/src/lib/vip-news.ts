import type { PanelLang } from "@/lib/i18n";

export const VIP_NEWS_ACTION = "admin.settings.vip_news";
export const VIP_NEWS_TARGET = "vip_news";
export const MAX_VIP_NEWS_ITEMS = 12;
export const MAX_PUBLIC_VIP_NEWS_ITEMS = 4;

export const VIP_NEWS_LANG_CODES: readonly PanelLang[] = [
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
];

export type VipNewsCategory =
  | "ps5"
  | "android"
  | "windows"
  | "tv"
  | "sync"
  | "feature"
  | "offer"
  | "info";

export type VipNewsAudience = "all" | "catalog";

export type VipNewsTranslations = Partial<Record<PanelLang, string>>;

export interface VipNewsItem {
  id: string;
  tag: VipNewsCategory;
  audience?: VipNewsAudience;
  text_fr: string;
  text_en?: string;
  translations?: VipNewsTranslations;
  link_url?: string;
  link_label_fr?: string;
  link_label_en?: string;
  link_label_translations?: VipNewsTranslations;
  expires_at?: string;
  active: boolean;
  created_at: string;
}

export interface VipNewsState {
  enabled: boolean;
  items: VipNewsItem[];
  updated_at: string | null;
  updated_by_role: string | null;
}

export const VIP_NEWS_CATEGORIES: Array<{
  id: VipNewsCategory;
  label_fr: string;
  label_en: string;
}> = [
  { id: "ps5", label_fr: "PS5", label_en: "PS5" },
  { id: "android", label_fr: "Android", label_en: "Android" },
  { id: "windows", label_fr: "Windows", label_en: "Windows" },
  { id: "tv", label_fr: "TV", label_en: "TV" },
  { id: "sync", label_fr: "Synchro", label_en: "Sync" },
  { id: "feature", label_fr: "Nouveauté", label_en: "New" },
  { id: "offer", label_fr: "Offre", label_en: "Offer" },
  { id: "info", label_fr: "Info", label_en: "Info" },
];

const TAG_LABELS_I18N: Record<PanelLang, Record<"sync" | "feature" | "offer" | "info", string>> = {
  fr: { sync: "Synchro", feature: "Nouveauté", offer: "Offre", info: "Info" },
  en: { sync: "Sync", feature: "New", offer: "Offer", info: "Info" },
  es: { sync: "Sincro", feature: "Novedad", offer: "Oferta", info: "Info" },
  pt: { sync: "Sincro", feature: "Novidade", offer: "Oferta", info: "Info" },
  ar: { sync: "مزامنة", feature: "جديد", offer: "عرض", info: "معلومات" },
  ja: { sync: "同期", feature: "新機能", offer: "特典", info: "お知らせ" },
  zh: { sync: "同步", feature: "新功能", offer: "优惠", info: "通知" },
  ru: { sync: "Синхр.", feature: "Новое", offer: "Акция", info: "Инфо" },
  de: { sync: "Sync", feature: "Neu", offer: "Angebot", info: "Info" },
  it: { sync: "Sync", feature: "Novità", offer: "Offerta", info: "Info" },
  nl: { sync: "Sync", feature: "Nieuw", offer: "Aanbieding", info: "Info" },
  pl: { sync: "Sync", feature: "Nowość", offer: "Oferta", info: "Info" },
  tr: { sync: "Eşitleme", feature: "Yeni", offer: "Fırsat", info: "Bilgi" },
};

const RELATIVE_DATE_I18N: Record<
  PanelLang,
  { today: string; yesterday: string; daysAgo: (n: number) => string; locale: string }
> = {
  fr: { today: "Aujourd'hui", yesterday: "Hier", daysAgo: (n) => `Il y a ${n} j`, locale: "fr-FR" },
  en: { today: "Today", yesterday: "Yesterday", daysAgo: (n) => `${n}d ago`, locale: "en-US" },
  es: { today: "Hoy", yesterday: "Ayer", daysAgo: (n) => `Hace ${n} d`, locale: "es-ES" },
  pt: { today: "Hoje", yesterday: "Ontem", daysAgo: (n) => `Há ${n} d`, locale: "pt-PT" },
  ar: { today: "اليوم", yesterday: "أمس", daysAgo: (n) => `قبل ${n} ي`, locale: "ar" },
  ja: { today: "今日", yesterday: "昨日", daysAgo: (n) => `${n}日前`, locale: "ja-JP" },
  zh: { today: "今天", yesterday: "昨天", daysAgo: (n) => `${n}天前`, locale: "zh-CN" },
  ru: { today: "Сегодня", yesterday: "Вчера", daysAgo: (n) => `${n} дн. назад`, locale: "ru-RU" },
  de: { today: "Heute", yesterday: "Gestern", daysAgo: (n) => `Vor ${n} T.`, locale: "de-DE" },
  it: { today: "Oggi", yesterday: "Ieri", daysAgo: (n) => `${n} g fa`, locale: "it-IT" },
  nl: { today: "Vandaag", yesterday: "Gisteren", daysAgo: (n) => `${n} d geleden`, locale: "nl-NL" },
  pl: { today: "Dzisiaj", yesterday: "Wczoraj", daysAgo: (n) => `${n} dn. temu`, locale: "pl-PL" },
  tr: { today: "Bugün", yesterday: "Dün", daysAgo: (n) => `${n} g önce`, locale: "tr-TR" },
};

const UI_COPY_I18N: Record<PanelLang, { view: string; moreTitle: string; dismiss: string }> = {
  fr: { view: "Voir", moreTitle: "Voir les dernières actualités", dismiss: "Fermer l'actualité" },
  en: { view: "View", moreTitle: "See recent updates", dismiss: "Dismiss update" },
  es: { view: "Ver", moreTitle: "Ver novedades recientes", dismiss: "Cerrar aviso" },
  pt: { view: "Ver", moreTitle: "Ver novidades recentes", dismiss: "Fechar aviso" },
  ar: { view: "عرض", moreTitle: "عرض آخر التحديثات", dismiss: "إغلاق الإشعار" },
  ja: { view: "見る", moreTitle: "最新情報を見る", dismiss: "閉じる" },
  zh: { view: "查看", moreTitle: "查看最新动态", dismiss: "关闭通知" },
  ru: { view: "Открыть", moreTitle: "Последние обновления", dismiss: "Закрыть" },
  de: { view: "Ansehen", moreTitle: "Letzte Neuigkeiten", dismiss: "Schließen" },
  it: { view: "Vedi", moreTitle: "Vedi gli ultimi aggiornamenti", dismiss: "Chiudi" },
  nl: { view: "Bekijk", moreTitle: "Recente updates bekijken", dismiss: "Sluiten" },
  pl: { view: "Zobacz", moreTitle: "Zobacz ostatnie zmiany", dismiss: "Zamknij" },
  tr: { view: "Gör", moreTitle: "Son güncellemeleri gör", dismiss: "Kapat" },
};

const VALID_TAGS = new Set<VipNewsCategory>(VIP_NEWS_CATEGORIES.map((c) => c.id));
const VALID_LANGS = new Set<PanelLang>(VIP_NEWS_LANG_CODES);

export function normalizeVipNewsTag(value: unknown): VipNewsCategory {
  if (typeof value === "string" && VALID_TAGS.has(value as VipNewsCategory)) {
    return value as VipNewsCategory;
  }
  return "feature";
}

export function normalizeVipNewsAudience(
  value: unknown,
  tag: VipNewsCategory
): VipNewsAudience {
  if (value === "catalog" || value === "all") return value;
  // Offer items default strictly to catalog-authorized users for safety
  return tag === "offer" ? "catalog" : "all";
}

export function sanitizeVipNewsUrl(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith("#") || trimmed.startsWith("/")) {
    if (trimmed.startsWith("//")) return undefined;
    return trimmed.slice(0, 300);
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString().slice(0, 300);
    }
  } catch {
    return undefined;
  }
  return undefined;
}

export function sanitizeVipNewsExpiresAt(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  // Accept YYYY-MM-DD (interpreted as end of day UTC so the offer stays visible all day)
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const iso = `${trimmed}T23:59:59.999Z`;
    return Number.isNaN(Date.parse(iso)) ? undefined : iso;
  }
  const ts = Date.parse(trimmed);
  if (Number.isNaN(ts)) return undefined;
  return new Date(ts).toISOString();
}

export function sanitizeVipNewsTranslations(
  raw: unknown,
  maxLen: number
): VipNewsTranslations | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const out: VipNewsTranslations = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!VALID_LANGS.has(key as PanelLang)) continue;
    if (typeof value === "string" && value.trim()) {
      out[key as PanelLang] = value.trim().slice(0, maxLen);
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export function sanitizeVipNewsItems(raw: unknown): VipNewsItem[] {
  if (!Array.isArray(raw)) return [];
  const items: VipNewsItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const obj = entry as Record<string, unknown>;
    const text_fr = typeof obj.text_fr === "string" ? obj.text_fr.trim().slice(0, 160) : "";
    if (!text_fr) continue;
    const id =
      typeof obj.id === "string" && obj.id.trim()
        ? obj.id.trim().slice(0, 64)
        : `news_${Date.now()}_${items.length}`;
    const tag = normalizeVipNewsTag(obj.tag);
    const audience = normalizeVipNewsAudience(obj.audience, tag);
    const text_en =
      typeof obj.text_en === "string" && obj.text_en.trim()
        ? obj.text_en.trim().slice(0, 160)
        : undefined;
    const translations = sanitizeVipNewsTranslations(obj.translations, 260);
    const link_url = sanitizeVipNewsUrl(obj.link_url);
    const link_label_fr =
      link_url && typeof obj.link_label_fr === "string" && obj.link_label_fr.trim()
        ? obj.link_label_fr.trim().slice(0, 40)
        : undefined;
    const link_label_en =
      link_url && typeof obj.link_label_en === "string" && obj.link_label_en.trim()
        ? obj.link_label_en.trim().slice(0, 40)
        : undefined;
    const link_label_translations = link_url
      ? sanitizeVipNewsTranslations(obj.link_label_translations, 60)
      : undefined;
    const expires_at = sanitizeVipNewsExpiresAt(obj.expires_at);
    const created_at =
      typeof obj.created_at === "string" && !Number.isNaN(Date.parse(obj.created_at))
        ? obj.created_at
        : new Date().toISOString();

    items.push({
      id,
      tag,
      audience,
      text_fr,
      ...(text_en ? { text_en } : {}),
      ...(translations ? { translations } : {}),
      ...(link_url ? { link_url } : {}),
      ...(link_label_fr ? { link_label_fr } : {}),
      ...(link_label_en ? { link_label_en } : {}),
      ...(link_label_translations ? { link_label_translations } : {}),
      ...(expires_at ? { expires_at } : {}),
      active: typeof obj.active === "boolean" ? obj.active : true,
      created_at,
    });
    if (items.length >= MAX_VIP_NEWS_ITEMS) break;
  }

  items.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  return items;
}

export function isVipNewsCatalogOnly(item: VipNewsItem): boolean {
  return item.audience === "catalog" || (item.audience === undefined && item.tag === "offer");
}

export function getActiveVipNewsItems(
  state: VipNewsState,
  options?: { canSeeCatalog?: boolean; now?: Date }
): VipNewsItem[] {
  if (!state.enabled) return [];
  const canSeeCatalog = Boolean(options?.canSeeCatalog);
  const nowMs = (options?.now ?? new Date()).getTime();
  return state.items
    .filter((item) => {
      if (!item.active) return false;
      if (item.expires_at) {
        const expMs = Date.parse(item.expires_at);
        if (!Number.isNaN(expMs) && expMs <= nowMs) return false;
      }
      if (isVipNewsCatalogOnly(item) && !canSeeCatalog) return false;
      return true;
    })
    .slice(0, MAX_PUBLIC_VIP_NEWS_ITEMS);
}

export function resolveVipNewsText(item: VipNewsItem, lang: PanelLang): string {
  if (lang === "fr") return item.text_fr;
  return item.translations?.[lang] || item.text_en || item.translations?.en || item.text_fr;
}

export function resolveVipNewsLinkLabel(item: VipNewsItem, lang: PanelLang): string {
  if (lang === "fr") return item.link_label_fr || UI_COPY_I18N.fr.view;
  return (
    item.link_label_translations?.[lang] ||
    item.link_label_en ||
    item.link_label_translations?.en ||
    item.link_label_fr ||
    UI_COPY_I18N[lang]?.view ||
    UI_COPY_I18N.en.view
  );
}

export function getVipNewsUiCopy(lang: PanelLang): {
  view: string;
  moreTitle: string;
  dismiss: string;
} {
  return UI_COPY_I18N[lang] || UI_COPY_I18N.en;
}

export function formatRelativeNewsDate(iso: string, lang: PanelLang | boolean): string {
  const code: PanelLang = typeof lang === "boolean" ? (lang ? "fr" : "en") : lang;
  const copy = RELATIVE_DATE_I18N[code] || RELATIVE_DATE_I18N.en;
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return "";
  const diffMs = Date.now() - ts;
  const diffDays = Math.floor(diffMs / 86_400_000);
  if (diffDays <= 0) return copy.today;
  if (diffDays === 1) return copy.yesterday;
  if (diffDays < 14) return copy.daysAgo(diffDays);
  try {
    return new Intl.DateTimeFormat(copy.locale, {
      day: "numeric",
      month: "short",
    }).format(new Date(ts));
  } catch {
    return "";
  }
}

export function formatShortNewsDate(iso: string, lang: PanelLang = "fr"): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return "";
  const copy = RELATIVE_DATE_I18N[lang] || RELATIVE_DATE_I18N.en;
  try {
    return new Intl.DateTimeFormat(copy.locale, {
      day: "numeric",
      month: "short",
    }).format(new Date(ts));
  } catch {
    return "";
  }
}

export function getVipNewsTagLabel(tag: VipNewsCategory, lang: PanelLang | boolean): string {
  const code: PanelLang = typeof lang === "boolean" ? (lang ? "fr" : "en") : lang;
  if (tag === "sync" || tag === "feature" || tag === "offer" || tag === "info") {
    return (TAG_LABELS_I18N[code] || TAG_LABELS_I18N.en)[tag];
  }
  const found = VIP_NEWS_CATEGORIES.find((c) => c.id === tag);
  return found ? found.label_en : (TAG_LABELS_I18N[code] || TAG_LABELS_I18N.en).feature;
}

export const VIP_NEWS_ACTION = "admin.settings.vip_news";
export const VIP_NEWS_TARGET = "vip_news";
export const MAX_VIP_NEWS_ITEMS = 12;
export const MAX_PUBLIC_VIP_NEWS_ITEMS = 4;

export type VipNewsCategory =
  | "ps5"
  | "android"
  | "windows"
  | "tv"
  | "sync"
  | "feature"
  | "info";

export interface VipNewsItem {
  id: string;
  tag: VipNewsCategory;
  text_fr: string;
  text_en?: string;
  link_url?: string;
  link_label_fr?: string;
  link_label_en?: string;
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
  { id: "info", label_fr: "Info", label_en: "Info" },
];

const VALID_TAGS = new Set<VipNewsCategory>(VIP_NEWS_CATEGORIES.map((c) => c.id));

export function normalizeVipNewsTag(value: unknown): VipNewsCategory {
  if (typeof value === "string" && VALID_TAGS.has(value as VipNewsCategory)) {
    return value as VipNewsCategory;
  }
  return "feature";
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
    const text_en =
      typeof obj.text_en === "string" && obj.text_en.trim()
        ? obj.text_en.trim().slice(0, 160)
        : undefined;
    const link_url = sanitizeVipNewsUrl(obj.link_url);
    const link_label_fr =
      link_url && typeof obj.link_label_fr === "string" && obj.link_label_fr.trim()
        ? obj.link_label_fr.trim().slice(0, 40)
        : undefined;
    const link_label_en =
      link_url && typeof obj.link_label_en === "string" && obj.link_label_en.trim()
        ? obj.link_label_en.trim().slice(0, 40)
        : undefined;
    const created_at =
      typeof obj.created_at === "string" && !Number.isNaN(Date.parse(obj.created_at))
        ? obj.created_at
        : new Date().toISOString();

    items.push({
      id,
      tag: normalizeVipNewsTag(obj.tag),
      text_fr,
      ...(text_en ? { text_en } : {}),
      ...(link_url ? { link_url } : {}),
      ...(link_label_fr ? { link_label_fr } : {}),
      ...(link_label_en ? { link_label_en } : {}),
      active: typeof obj.active === "boolean" ? obj.active : true,
      created_at,
    });
    if (items.length >= MAX_VIP_NEWS_ITEMS) break;
  }

  items.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  return items;
}

export function getActiveVipNewsItems(state: VipNewsState): VipNewsItem[] {
  if (!state.enabled) return [];
  return state.items.filter((item) => item.active).slice(0, MAX_PUBLIC_VIP_NEWS_ITEMS);
}

export function formatRelativeNewsDate(iso: string, isFr: boolean): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return "";
  const diffMs = Date.now() - ts;
  const diffDays = Math.floor(diffMs / 86_400_000);
  if (diffDays <= 0) return isFr ? "Aujourd'hui" : "Today";
  if (diffDays === 1) return isFr ? "Hier" : "Yesterday";
  if (diffDays < 14) return isFr ? `Il y a ${diffDays} j` : `${diffDays}d ago`;
  try {
    return new Intl.DateTimeFormat(isFr ? "fr-FR" : "en-US", {
      day: "numeric",
      month: "short",
    }).format(new Date(ts));
  } catch {
    return "";
  }
}

export function getVipNewsTagLabel(tag: VipNewsCategory, isFr: boolean): string {
  const found = VIP_NEWS_CATEGORIES.find((c) => c.id === tag);
  if (!found) return isFr ? "Nouveauté" : "New";
  return isFr ? found.label_fr : found.label_en;
}

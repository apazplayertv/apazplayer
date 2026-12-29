import type { PanelLang } from "./i18n";

/**
 * Free +14-day trial extension offer enabled for all platforms.
 * New devices start with a 72-hour trial and can unlock +14 extra days for free
 * (0 €, no card) directly inside their /vip Member Area while staying in `trial`
 * status (1 playlist max until a paid 1-Year or Lifetime license is activated).
 *
 * Existing devices already in `active_1y` or `active_lifetime` are never affected.
 * NOTE: `FREE_OFFER_NOTE_TAG` stays unchanged for backward compatibility with
 * existing devices that already claimed the legacy +30-day offer (prevents double-claim).
 */
export const FREE_OFFER_TRIAL_HOURS = 72;
export const FREE_OFFER_DURATION_DAYS = 14;
export const FREE_OFFER_NOTE_TAG = "Offre +1 mois offert (VIP)";
export const TRIAL_MAX_PLAYLISTS = 1;
export const YEARLY_MAX_PLAYLISTS = 3;
export const LIFETIME_MAX_PLAYLISTS = 10;

// Existing devices temporarily exempted from the paid playlist cap
const GRANDFATHERED_UNLIMITED_PLAYLIST_MACS = new Set<string>([
  "4A:9A:64:5A:B9:8F",
]);

export function isDeviceLicensePaid(effectiveStatus: string | null | undefined): boolean {
  const eff = String(effectiveStatus || "").toLowerCase();
  return eff === "active_1y" || eff === "active_lifetime";
}

export function getMaxPlaylistsForStatus(
  effectiveStatus: string | null | undefined,
  macAddress?: string | null
): number | null {
  if (macAddress && GRANDFATHERED_UNLIMITED_PLAYLIST_MACS.has(macAddress.toUpperCase())) {
    return null;
  }
  const eff = String(effectiveStatus || "").toLowerCase();
  if (eff === "active_lifetime") return LIFETIME_MAX_PLAYLISTS;
  if (eff === "active_1y") return YEARLY_MAX_PLAYLISTS;
  return TRIAL_MAX_PLAYLISTS;
}

export const FREE_1Y_CLAIM_PLATFORMS = new Set<string>([
  "ps5",
  "android",
  "android_tv",
  "windows",
  "macos",
  "tizen",
  "webos",
  "ios",
  "unknown",
]);

export function isPlatformEligibleForFreeYearOffer(platform: string | null | undefined): boolean {
  const key = String(platform || "unknown").trim().toLowerCase();
  return FREE_1Y_CLAIM_PLATFORMS.has(key);
}

export function hasDeviceClaimedFreeOffer(device: {
  note?: string | null;
}): boolean {
  const note = String(device.note || "");
  return (
    note.includes(FREE_OFFER_NOTE_TAG) ||
    note.includes("Offre +7 jours offerts (VIP)") ||
    note.includes("Offre 1 an offert (VIP)") ||
    note.includes("Offre PS5 1 an offert")
  );
}

/**
 * Determines whether a device can still claim its free +1-month offer on /vip.
 * Allowed when the device is in `trial` or `expired` (even weeks later!),
 * never when `banned`, `active_lifetime`, or already on `active_1y`.
 */
export function canDeviceClaimFreeYear(device: {
  platform?: string | null;
  status?: string | null;
  effective_status?: string | null;
  license_activated_at?: string | null;
  note?: string | null;
}): boolean {
  if (!isPlatformEligibleForFreeYearOffer(device.platform)) return false;
  const eff = String(device.effective_status || device.status || "").toLowerCase();
  if (eff === "banned" || eff === "active_lifetime" || eff === "active_1y") return false;
  if (device.status === "banned" || device.status === "active_lifetime" || device.status === "active_1y") {
    return false;
  }
  // Never allow claiming twice if the device already claimed the +1m bonus, legacy +7d bonus, or legacy 1y offer
  if (hasDeviceClaimedFreeOffer(device)) {
    return false;
  }
  // Allow both `trial` and `expired` (even long after the 72h trial ended)
  return eff === "trial" || eff === "expired";
}

export function getFreeOfferPlatformLabel(platform: string | null | undefined, lang: PanelLang): string {
  const key = String(platform || "unknown").trim().toLowerCase();
  switch (key) {
    case "ps5":
      return "PS5";
    case "android_tv":
      return "Android TV";
    case "android":
      return "Android";
    case "windows":
      return "Windows";
    case "macos":
      return "macOS";
    case "tizen":
      return "Samsung Smart TV";
    case "webos":
      return "LG Smart TV";
    case "ios":
      return "iPhone / iPad";
    default: {
      const generic: Record<PanelLang, string> = {
        fr: "ApazPlayer",
        en: "ApazPlayer",
        es: "ApazPlayer",
        pt: "ApazPlayer",
        ar: "ApazPlayer",
        ja: "ApazPlayer",
        zh: "ApazPlayer",
        ru: "ApazPlayer",
        de: "ApazPlayer",
        it: "ApazPlayer",
        nl: "ApazPlayer",
        pl: "ApazPlayer",
        tr: "ApazPlayer",
      };
      return generic[lang] || "ApazPlayer";
    }
  }
}

export function buildShortVipQrUrl(baseUrl: string, memberCode: string, lang?: string | null): string {
  const cleanBase = baseUrl.replace(/\/+$/, "");
  const cleanCode = String(memberCode || "").trim().toUpperCase();
  const safeLang = lang ? String(lang).trim().toLowerCase() : "";
  const query = safeLang && /^[a-z]{2}$/.test(safeLang) ? `?l=${encodeURIComponent(safeLang)}` : "";
  return `${cleanBase}/v/${encodeURIComponent(cleanCode)}${query}`;
}

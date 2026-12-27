import { getClientIp } from "./rate-limit";

const DEFAULT_BLOCKED_COUNTRIES: string[] = [];

/**
 * Previously blocked countries recovered from history so the admin panel
 * can re-block or unblock them in one click from the VIP visibility banner.
 */
export const VIP_RECENT_BLOCKED_COUNTRY_PRESETS: ReadonlyArray<{ code: string; label: string }> = [
  { code: "FR", label: "France" },
  { code: "IT", label: "Italie" },
  { code: "GR", label: "Grèce" },
  { code: "GB", label: "Royaume-Uni" },
  { code: "ES", label: "Espagne" },
  { code: "SG", label: "Singapour" },
  { code: "KR", label: "Corée du Sud" },
];

export const VIP_LEGACY_BLOCKED_COUNTRY_PRESETS: ReadonlyArray<{ code: string; label: string }> = [
  { code: "DE", label: "Allemagne" },
  { code: "BE", label: "Belgique" },
  { code: "CH", label: "Suisse" },
  { code: "NL", label: "Pays-Bas" },
];

export const VIP_MAGHREB_BLOCKED_COUNTRY_PRESETS: ReadonlyArray<{ code: string; label: string }> = [
  { code: "DZ", label: "Algérie" },
  { code: "MA", label: "Maroc" },
  { code: "TN", label: "Tunisie" },
];

export const VIP_ALL_COUNTRY_LABELS: Record<string, string> = Object.fromEntries(
  [
    ...VIP_RECENT_BLOCKED_COUNTRY_PRESETS,
    ...VIP_LEGACY_BLOCKED_COUNTRY_PRESETS,
    ...VIP_MAGHREB_BLOCKED_COUNTRY_PRESETS,
  ].map((c) => [c.code, c.label])
);

export function normalizeCountryCodes(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const cc = item.trim().toUpperCase();
    if (/^[A-Z]{2}$/.test(cc)) {
      seen.add(cc);
    }
  }
  return Array.from(seen).sort();
}
const DEFAULT_ALLOWED_IPS: string[] = [];
const DEFAULT_ALLOWED_MACS: string[] = [];
const DEFAULT_ALLOWED_CODES: string[] = [];

function normalizeIp(raw: string): string {
  let ip = raw.trim().toLowerCase();
  if (!ip || ip === "unknown") return "";
  if (ip.startsWith("[")) {
    const end = ip.indexOf("]");
    if (end !== -1) ip = ip.slice(1, end);
  }
  if (ip.startsWith("::ffff:")) {
    ip = ip.slice(7);
  }
  // Strip port from IPv4:port
  if (ip.includes(".") && ip.includes(":")) {
    const parts = ip.split(":");
    if (parts.length === 2) ip = parts[0];
  }
  // Expand IPv6 for canonical comparison
  if (ip.includes(":") && /^[0-9a-f:]+$/.test(ip)) {
    const halves = ip.split("::");
    if (halves.length === 2) {
      const left = halves[0] ? halves[0].split(":") : [];
      const right = halves[1] ? halves[1].split(":") : [];
      const missing = 8 - left.length - right.length;
      if (missing >= 0) {
        const full = [...left, ...Array(missing).fill("0"), ...right];
        return full.map((g) => g.padStart(4, "0")).join(":");
      }
    } else if (halves.length === 1) {
      const parts = ip.split(":");
      if (parts.length === 8) {
        return parts.map((g) => g.padStart(4, "0")).join(":");
      }
    }
  }
  return ip;
}

function getAllowedIps(): Set<string> {
  const allowed = new Set<string>();
  for (const ip of DEFAULT_ALLOWED_IPS) {
    const norm = normalizeIp(ip);
    if (norm) allowed.add(norm);
  }
  const envRaw = (process.env.VIP_ALLOWED_IPS || "").trim();
  if (envRaw) {
    for (const part of envRaw.split(",")) {
      const norm = normalizeIp(part);
      if (norm) allowed.add(norm);
    }
  }
  return allowed;
}

function isIpAllowed(request?: Request): boolean {
  if (!request) return false;
  const clientIp = normalizeIp(getClientIp(request));
  if (!clientIp) return false;
  return getAllowedIps().has(clientIp);
}

function normalizeMac(raw?: string | null): string {
  return String(raw || "").trim().toUpperCase();
}

function getAllowedMacs(): Set<string> {
  const allowed = new Set<string>();
  for (const mac of DEFAULT_ALLOWED_MACS) {
    const norm = normalizeMac(mac);
    if (norm) allowed.add(norm);
  }
  const envRaw = (process.env.VIP_ALLOWED_MACS || "").trim();
  if (envRaw) {
    for (const part of envRaw.split(",")) {
      const norm = normalizeMac(part);
      if (norm) allowed.add(norm);
    }
  }
  return allowed;
}

function getAllowedCodes(): Set<string> {
  const allowed = new Set<string>();
  for (const code of DEFAULT_ALLOWED_CODES) {
    const norm = code.trim().toUpperCase();
    if (norm) allowed.add(norm);
  }
  const envRaw = (process.env.VIP_ALLOWED_CODES || "").trim();
  if (envRaw) {
    for (const part of envRaw.split(",")) {
      const norm = part.trim().toUpperCase();
      if (norm) allowed.add(norm);
    }
  }
  return allowed;
}

function getBlockedCountries(): Set<string> {
  const envRaw = (process.env.VIP_BLOCKED_COUNTRIES || "").trim();
  if (!envRaw) return new Set(DEFAULT_BLOCKED_COUNTRIES);
  const parsed = envRaw
    .split(",")
    .map((c) => c.trim().toUpperCase())
    .filter((c) => /^[A-Z]{2}$/.test(c));
  return new Set(parsed.length > 0 ? parsed : DEFAULT_BLOCKED_COUNTRIES);
}

export function getRequestCountry(request: Request): string | null {
  const raw =
    request.headers.get("x-vercel-ip-country") ||
    request.headers.get("cf-ipcountry") ||
    "";
  const cc = raw.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(cc) ? cc : null;
}

/**
 * Checks whether the Private VIP Shop / VIP Pass catalogue is unavailable
 * for the given request IP country (and optionally the device's recorded country).
 * Admin MASTER sessions and explicitly allowlisted IPs bypass this so the owner
 * can view/manage the shop from anywhere.
 */
export function isVipRegionBlocked(params: {
  request?: Request;
  deviceCountry?: string | null;
  sessionCode?: string | null;
  macAddress?: string | null;
  blockedCountries?: string[] | Set<string> | null;
}): boolean {
  if (params.sessionCode === "MASTER") return false;
  if (process.env.NODE_ENV === "development") return false;
  if (params.sessionCode && getAllowedCodes().has(params.sessionCode.trim().toUpperCase())) {
    return false;
  }
  if (params.macAddress && getAllowedMacs().has(normalizeMac(params.macAddress))) {
    return false;
  }
  if (isIpAllowed(params.request)) return false;

  const blocked =
    params.blockedCountries !== undefined && params.blockedCountries !== null
      ? params.blockedCountries instanceof Set
        ? params.blockedCountries
        : new Set(normalizeCountryCodes(params.blockedCountries))
      : getBlockedCountries();
  if (blocked.size === 0) return false;

  const reqCountry = params.request ? getRequestCountry(params.request) : null;
  if (reqCountry && blocked.has(reqCountry)) return true;

  const devCountry = params.deviceCountry?.trim().toUpperCase() || null;
  if (devCountry && blocked.has(devCountry)) return true;

  return false;
}

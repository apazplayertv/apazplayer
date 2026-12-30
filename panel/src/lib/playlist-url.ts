/**
 * Normalizes user-entered playlist URLs (M3U URL or Xtream server URL).
 * Handles inputs like "server.com:8080" by automatically prepending "http://",
 * and ensures only valid http:// or https:// URLs with a real hostname pass.
 */
export function normalizePlaylistUrl(raw: string): string {
  const cleaned = String(raw ?? "")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/[\r\n\t]+/g, "")
    .trim();
  if (!cleaned) return "";
  if (/^https?:\/\//i.test(cleaned)) return cleaned;
  if (cleaned.includes("://")) return cleaned; // Preserve non-http schemes so validation rejects them
  return `http://${cleaned}`;
}

export function isValidHttpUrl(raw: string): boolean {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return false;
    }
    return Boolean(parsed.hostname && parsed.host);
  } catch {
    return false;
  }
}

export function normalizeAndValidateHttpUrl(
  raw: string,
  options?: { maxLength?: number; stripTrailingSlashes?: boolean }
): string | null {
  const normalized = normalizePlaylistUrl(raw);
  if (!normalized) return null;
  if (options?.maxLength && normalized.length > options.maxLength) return null;
  if (!isValidHttpUrl(normalized)) return null;
  return options?.stripTrailingSlashes ? normalized.replace(/\/+$/, "") : normalized;
}

const SENSITIVE_QUERY_PARAMS = new Set([
  "username",
  "user",
  "u",
  "password",
  "pass",
  "pwd",
  "p",
  "token",
  "auth",
  "key",
  "apikey",
  "api_key",
  "secret",
  "sig",
  "signature",
]);

/**
 * Masks sensitive credentials inside an M3U URL (userinfo & common query params)
 * while preserving the protocol, host, and path so users can recognize their playlist.
 */
export function maskPlaylistUrl(raw: string): string {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed) return "";
  try {
    const parsed = new URL(trimmed);
    const hasUserinfo = Boolean(parsed.username || parsed.password);
    let maskedQuery = "";
    if (parsed.search) {
      const parts: string[] = [];
      for (const [k, v] of parsed.searchParams.entries()) {
        if (SENSITIVE_QUERY_PARAMS.has(k.toLowerCase()) && v) {
          parts.push(`${encodeURIComponent(k)}=••••`);
        } else {
          parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(v)}`);
        }
      }
      maskedQuery = parts.length > 0 ? `?${parts.join("&")}` : "";
    }
    const userinfo = hasUserinfo ? "••••@" : "";
    return `${parsed.protocol}//${userinfo}${parsed.host}${parsed.pathname}${maskedQuery}`;
  } catch {
    return "••••••••";
  }
}

export function isMaskedPlaylistUrl(raw: string): boolean {
  return String(raw ?? "").includes("••••");
}

export type PlaylistUrlHint =
  | "empty"
  | "ok"
  | "invalid"
  | "shortener"
  | "local"
  | "non_iptv";

const SHORTENER_HOSTS = new Set([
  "bit.ly",
  "tinyurl.com",
  "t.co",
  "is.gd",
  "cutt.ly",
  "rb.gy",
  "shorturl.at",
  "goo.gl",
]);

function isLocalHostname(host: string): boolean {
  if (host === "localhost" || host.endsWith(".local") || host === "mafreebox.freebox.fr") {
    return true;
  }
  if (/^(127|10|0)\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
  if (/^172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
  return false;
}

/**
 * Detects URLs that look like a direct M3U playlist link rather than an Xtream server origin,
 * e.g. GitHub Pages lists (iptv-org.github.io), .m3u/.m3u8 files, or get.php?type=m3u_plus links.
 */
export function isLikelyM3uUrl(raw: string): boolean {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed || isMaskedPlaylistUrl(trimmed)) return false;
  const normalized = normalizePlaylistUrl(trimmed);
  if (!isValidHttpUrl(normalized)) return false;
  try {
    const parsed = new URL(normalized);
    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname.toLowerCase();
    const typeParam = (parsed.searchParams.get("type") || "").toLowerCase();
    if (
      host.endsWith(".github.io") ||
      host === "raw.githubusercontent.com" ||
      host === "gist.githubusercontent.com"
    ) {
      return true;
    }
    if (path.endsWith(".m3u") || path.endsWith(".m3u8")) return true;
    if (path.endsWith("/get.php") || typeParam === "m3u" || typeParam === "m3u_plus") {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Lightweight, non-blocking client hint for playlist URL / Xtream server inputs.
 * Helps catch common mistakes (shortened links, local LAN addresses, typos, Stremio addons)
 * without cluttering the form or blocking custom domains.
 */
export function classifyPlaylistUrlHint(raw: string): PlaylistUrlHint {
  const trimmed = String(raw ?? "").trim();
  if (!trimmed) return "empty";
  if (isMaskedPlaylistUrl(trimmed)) return "empty";
  const normalized = normalizePlaylistUrl(trimmed);
  if (!isValidHttpUrl(normalized)) return "invalid";
  try {
    const host = new URL(normalized).hostname.toLowerCase();
    if (!host || (!host.includes(".") && host !== "localhost")) return "invalid";
    if (isLocalHostname(host)) return "local";
    if (SHORTENER_HOSTS.has(host)) return "shortener";
    if (host.endsWith("torrentio.strem.fun") || host.endsWith(".strem.fun")) return "non_iptv";
    return "ok";
  } catch {
    return "invalid";
  }
}

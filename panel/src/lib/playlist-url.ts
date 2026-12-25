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

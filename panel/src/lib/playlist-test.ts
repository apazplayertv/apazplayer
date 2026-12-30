import { lookup } from "node:dns/promises";
import net from "node:net";

export type PlaylistTestKind =
  | "ok"
  | "auth_error"
  | "inactive"
  | "blocked_or_unreachable"
  | "invalid_input";

export interface XtreamTestResult {
  ok: boolean;
  kind: PlaylistTestKind;
  authenticated?: boolean;
  status?: string;
  active_cons?: string;
  max_connections?: string;
  exp_date?: string | null;
  ms: number;
  http_status?: number;
  error?: string | null;
}

const MAX_RESPONSE_BYTES = 256 * 1024; // 256 KB max to avoid memory exhaustion
const MAX_REDIRECTS = 2;
const REQUEST_TIMEOUT_MS = 8000;

function isPrivateIpv4(ip: string): boolean {
  const parts = ip.split(".").map((n) => Number(n));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
  if (a === 127) return true; // 127.0.0.0/8 (loopback)
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 (link-local / cloud metadata)
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 192 && b === 0 && parts[2] === 2) return true; // TEST-NET-1
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15
  if (a >= 224) return true; // Multicast & reserved
  return false;
}

function isPrivateIpv6(rawIp: string): boolean {
  const ip = rawIp.toLowerCase().split("%")[0];
  if (ip === "::" || ip === "::1") return true;
  // IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1)
  if (ip.startsWith("::ffff:")) {
    const v4 = ip.slice(7);
    if (net.isIPv4(v4)) return isPrivateIpv4(v4);
    return true;
  }
  // Unique local fc00::/7 (fc.. / fd..)
  if (/^f[cd][0-9a-f]{2}:/.test(ip)) return true;
  // Link-local fe80::/10 (fe8.. - feb..)
  if (/^fe[89ab][0-9a-f]:/.test(ip)) return true;
  // Multicast ff00::/8
  if (ip.startsWith("ff")) return true;
  return false;
}

export function isPrivateIpAddress(ip: string): boolean {
  const family = net.isIP(ip);
  if (family === 4) return isPrivateIpv4(ip);
  if (family === 6) return isPrivateIpv6(ip);
  return true;
}

export function isBlockedHostname(hostname: string): boolean {
  const h = hostname.trim().toLowerCase().replace(/^\[|\]$/g, "");
  if (!h) return true;
  if (
    h === "localhost" ||
    h.endsWith(".localhost") ||
    h.endsWith(".local") ||
    h.endsWith(".internal") ||
    h.endsWith(".home.arpa") ||
    h === "metadata" ||
    h === "metadata.google.internal"
  ) {
    return true;
  }
  if (net.isIP(h) !== 0) {
    return isPrivateIpAddress(h);
  }
  return false;
}

async function assertSafeTargetUrl(target: URL): Promise<string | null> {
  if (target.protocol !== "http:" && target.protocol !== "https:") {
    return "Protocole http:// ou https:// requis.";
  }
  if (target.username || target.password) {
    return "URL non autorisée.";
  }
  const hostname = target.hostname.replace(/^\[|\]$/g, "");
  if (isBlockedHostname(hostname)) {
    return "Hôte non autorisé.";
  }

  // If it's a literal IP, isBlockedHostname already validated it.
  if (net.isIP(hostname) !== 0) {
    return null;
  }

  // DNS resolution check to block domains pointing to private/internal IPs (SSRF / DNS rebinding mitigation).
  try {
    const records = await lookup(hostname, { all: true, verbatim: true });
    if (!records || records.length === 0) {
      return "Impossible de résoudre ce nom de domaine.";
    }
    for (const rec of records) {
      if (isPrivateIpAddress(rec.address)) {
        return "Hôte non autorisé.";
      }
    }
  } catch {
    return "Impossible de résoudre ce nom de domaine.";
  }

  return null;
}

async function readTextWithLimit(resp: Response, maxBytes: number): Promise<string> {
  if (!resp.body) return "";
  const reader = resp.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        const remaining = maxBytes - (total - value.byteLength);
        if (remaining > 0) chunks.push(value.slice(0, remaining));
        await reader.cancel().catch(() => {});
        break;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const merged = new Uint8Array(Math.min(total, maxBytes));
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(merged);
}

export async function testXtreamCredentials(params: {
  server: string;
  username: string;
  password: string;
  userAgent?: string;
}): Promise<XtreamTestResult> {
  const startedAt = Date.now();

  let base: URL;
  try {
    const raw = /^https?:\/\//i.test(params.server)
      ? params.server
      : `http://${params.server}`;
    base = new URL(raw);
  } catch {
    return {
      ok: false,
      kind: "invalid_input",
      ms: Date.now() - startedAt,
      error: "URL serveur invalide.",
    };
  }

  const initialErr = await assertSafeTargetUrl(base);
  if (initialErr) {
    return {
      ok: false,
      kind:
        initialErr === "Impossible de résoudre ce nom de domaine."
          ? "blocked_or_unreachable"
          : "invalid_input",
      ms: Date.now() - startedAt,
      error: initialErr,
    };
  }

  const cleanOrigin = `${base.origin}${base.pathname.replace(/\/+$/, "")}`;
  let currentUrl = new URL(`${cleanOrigin}/player_api.php`);
  currentUrl.searchParams.set("username", params.username);
  currentUrl.searchParams.set("password", params.password);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    let resp: Response | null = null;

    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      resp = await fetch(currentUrl.toString(), {
        method: "GET",
        signal: controller.signal,
        redirect: "manual",
        cache: "no-store",
        headers: {
          Accept: "application/json, text/plain, */*",
          "User-Agent": params.userAgent || "ApazPlayer/PlaylistTest",
        },
      });

      if (resp.status >= 300 && resp.status < 400) {
        const location = resp.headers.get("location");
        if (!location || hop === MAX_REDIRECTS) {
          return {
            ok: false,
            kind: "blocked_or_unreachable",
            ms: Date.now() - startedAt,
            http_status: resp.status,
            error: "Trop de redirections ou redirection invalide.",
          };
        }
        let nextUrl: URL;
        try {
          nextUrl = new URL(location, currentUrl);
        } catch {
          return {
            ok: false,
            kind: "blocked_or_unreachable",
            ms: Date.now() - startedAt,
            http_status: resp.status,
            error: "Redirection invalide.",
          };
        }
        const hopErr = await assertSafeTargetUrl(nextUrl);
        if (hopErr) {
          return {
            ok: false,
            kind: "invalid_input",
            ms: Date.now() - startedAt,
            http_status: resp.status,
            error: hopErr,
          };
        }
        currentUrl = nextUrl;
        continue;
      }

      break;
    }

    if (!resp) {
      return {
        ok: false,
        kind: "blocked_or_unreachable",
        ms: Date.now() - startedAt,
        error: "Impossible de joindre ce serveur Xtream.",
      };
    }

    const ms = Date.now() - startedAt;
    const text = await readTextWithLimit(resp, MAX_RESPONSE_BYTES);

    if (!resp.ok) {
      return {
        ok: false,
        kind: resp.status === 401 ? "auth_error" : "blocked_or_unreachable",
        ms,
        http_status: resp.status,
        error: `Le serveur a répondu HTTP ${resp.status}.`,
      };
    }

    const trimmed = text.trim();
    if (/^<!doctype\s+html|^<html/i.test(trimmed)) {
      return {
        ok: false,
        kind: "blocked_or_unreachable",
        ms,
        http_status: resp.status,
        error: "Ce serveur renvoie une page HTML (pas une API Xtream JSON).",
      };
    }

    let parsed: {
      user_info?: {
        auth?: number | string;
        status?: string;
        active_cons?: number | string;
        max_connections?: number | string;
        exp_date?: number | string | null;
      };
    };
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return {
        ok: false,
        kind: "blocked_or_unreachable",
        ms,
        http_status: resp.status,
        error: "Réponse invalide (JSON Xtream introuvable).",
      };
    }

    const info = parsed?.user_info;
    const authenticated = Number(info?.auth) === 1;
    const status = String(info?.status || "").trim() || "Unknown";
    const activeCons = info?.active_cons != null ? String(info.active_cons) : "?";
    const maxCons = info?.max_connections != null ? String(info.max_connections) : "?";
    const expUnix = info?.exp_date ? Number(info.exp_date) : null;
    const expIso =
      expUnix && Number.isFinite(expUnix) && expUnix > 0
        ? new Date(expUnix * 1000).toISOString()
        : null;

    if (!authenticated) {
      return {
        ok: false,
        kind: "auth_error",
        authenticated: false,
        status,
        active_cons: activeCons,
        max_connections: maxCons,
        exp_date: expIso,
        ms,
        http_status: resp.status,
        error: "Identifiants refusés par le serveur Xtream.",
      };
    }

    if (status.toLowerCase() !== "active") {
      return {
        ok: false,
        kind: "inactive",
        authenticated: true,
        status,
        active_cons: activeCons,
        max_connections: maxCons,
        exp_date: expIso,
        ms,
        http_status: resp.status,
        error: `Compte non actif (statut : ${status}).`,
      };
    }

    return {
      ok: true,
      kind: "ok",
      authenticated: true,
      status,
      active_cons: activeCons,
      max_connections: maxCons,
      exp_date: expIso,
      ms,
      http_status: resp.status,
      error: null,
    };
  } catch (err) {
    const ms = Date.now() - startedAt;
    const aborted = err instanceof Error && err.name === "AbortError";
    return {
      ok: false,
      kind: "blocked_or_unreachable",
      ms,
      error: aborted
        ? "Délai dépassé (> 8 s) — serveur trop lent ou injoignable."
        : "Impossible de joindre ce serveur Xtream.",
    };
  } finally {
    clearTimeout(timer);
  }
}

import { NextResponse } from "next/server";
import { checkRateLimit, getRequestGeoMeta } from "./rate-limit";
import { createSupabaseAdmin, isSupabaseConfigured } from "./supabase/server";

export type IpGuardMode = "block" | "log";
export type IpGuardAction = "allow" | "block" | "would_block" | "rate_limited";
export type IpGuardRuleKind = "allow_ip" | "block_ip" | "block_asn";

export interface IpGuardSettings {
  enabled: boolean;
  mode: IpGuardMode;
  block_bogon: boolean;
  block_datacenter: boolean;
  block_proxy: boolean;
  block_tor: boolean;
  block_vpn: boolean;
  block_abuser: boolean;
  block_crawler: boolean;
  block_government: boolean;
  block_business: boolean;
  block_education: boolean;
  allowed_countries: string[];
  fail_open: boolean;
  protect_handshake: boolean;
  cache_ttl_hours: number;
  rate_limit_max: number;
  rate_limit_window_sec: number;
  updated_at?: string;
}

export interface IpGuardRule {
  id: string;
  kind: IpGuardRuleKind;
  value: string;
  note: string;
  created_by: string | null;
  created_at: string;
}

export interface IpClassification {
  ip: string;
  country_code: string | null;
  city: string | null;
  asn: number | null;
  asn_type: string | null;
  company_name: string | null;
  company_type: string | null;
  is_mobile: boolean;
  is_datacenter: boolean;
  is_vpn: boolean;
  is_proxy: boolean;
  is_tor: boolean;
  is_abuser: boolean;
  is_crawler: boolean;
  is_bogon: boolean;
  network_type: string;
  risk_score: number;
  raw?: Record<string, unknown>;
  fetched_at?: string;
  expires_at?: string;
  cached?: boolean;
}

export interface IpGuardDecision {
  ip: string;
  allow: boolean;
  action: IpGuardAction;
  reason: string;
  flags: string[];
  risk_score: number;
  network_type: string;
  country_code: string | null;
  city: string | null;
  asn: number | null;
  org: string | null;
}

export const DEFAULT_IP_GUARD_SETTINGS: IpGuardSettings = {
  enabled: true,
  mode: "block",
  block_bogon: true,
  block_datacenter: false,
  block_proxy: false,
  block_tor: true,
  block_vpn: false,
  block_abuser: false,
  block_crawler: true,
  block_government: true,
  block_business: false,
  block_education: false,
  allowed_countries: [],
  fail_open: true,
  protect_handshake: false,
  cache_ttl_hours: 24,
  rate_limit_max: 60,
  rate_limit_window_sec: 60,
};

interface ConfigMemo {
  settings: IpGuardSettings;
  rules: IpGuardRule[];
  schemaReady: boolean;
  expiresAt: number;
}

let configMemo: ConfigMemo | null = null;
const memoryIpCache = new Map<string, { data: IpClassification; expiresAt: number }>();
const lookupFailCache = new Map<string, number>();
const autoBanCheckCooldown = new Map<string, number>();
let apiCircuitOpenUntil = 0;
let lastLookupErrorLoggedAt = 0;

const AUTO_BAN_IP_THRESHOLD = 4;
const AUTO_BAN_IP_WINDOW_MIN = 15;
const AUTO_BAN_SUBNET_THRESHOLD = 4;
const AUTO_BAN_SUBNET_WINDOW_MIN = 10;
const AUTO_BAN_COOLDOWN_MS = 60_000;
const LOOKUP_FAIL_TTL_MS = 2 * 60_000;
const API_CIRCUIT_TTL_MS = 30_000;

export function getIpv4Subnet24(ip: string): string | null {
  const clean = normalizeIp(ip);
  if (!isValidIpv4(clean)) return null;
  const parts = clean.split(".");
  return `${parts[0]}.${parts[1]}.${parts[2]}.0/24`;
}

function subnetOverlapsAllowlist(subnet24: string, allowRules: IpGuardRule[]): boolean {
  const prefix = subnet24.replace(/\.0\/24$/, ".");
  for (const r of allowRules) {
    const target = (r.value || "").trim();
    if (!target) continue;
    if (matchesCidrOrIp(subnet24.replace("/24", ""), target)) return true;
    if (target.startsWith(prefix)) return true;
    const baseIp = normalizeIp(target.split("/")[0]);
    if (baseIp && matchesCidrOrIp(baseIp, subnet24)) return true;
  }
  return false;
}

function pruneMapByExpiry(map: Map<string, number>, now: number, maxSize: number) {
  if (map.size <= maxSize) return;
  for (const [k, exp] of map) {
    if (exp <= now) map.delete(k);
  }
  while (map.size > maxSize) {
    const first = map.keys().next().value;
    if (!first) break;
    map.delete(first);
  }
}

export function invalidateIpGuardConfigCache() {
  configMemo = null;
}

export function normalizeIp(raw: string | null | undefined): string {
  if (!raw) return "";
  let ip = raw.trim();
  if (ip.startsWith("[")) {
    const end = ip.indexOf("]");
    if (end !== -1) ip = ip.slice(1, end);
  }
  if (ip.toLowerCase().startsWith("::ffff:")) {
    ip = ip.slice(7);
  }
  if (ip.includes(".") && ip.includes(":")) {
    const parts = ip.split(":");
    if (parts.length === 2 && isValidIpv4(parts[0])) {
      ip = parts[0];
    }
  }
  return isValidIpv4(ip) || isValidIpv6(ip) ? ip : "";
}

function isValidIpv4(ip: string): boolean {
  const parts = ip.split(".");
  if (parts.length !== 4) return false;
  return parts.every((p) => /^\d{1,3}$/.test(p) && Number(p) >= 0 && Number(p) <= 255);
}

function isValidIpv6(ip: string): boolean {
  return ip.includes(":") && /^[0-9a-fA-F:]+$/.test(ip) && ip.length <= 45;
}

function ipv4ToInt(ip: string): number | null {
  if (!isValidIpv4(ip)) return null;
  const parts = ip.split(".").map(Number);
  return (
    (((parts[0] << 24) >>> 0) +
      ((parts[1] << 16) >>> 0) +
      ((parts[2] << 8) >>> 0) +
      parts[3]) >>>
    0
  );
}

export function matchesCidrOrIp(ip: string, ruleValue: string): boolean {
  const cleanIp = normalizeIp(ip);
  const target = (ruleValue || "").trim();
  if (!cleanIp || !target) return false;
  if (!target.includes("/")) {
    return cleanIp === normalizeIp(target);
  }
  const [subnet, prefixStr] = target.split("/");
  const prefix = Number(prefixStr);
  if (!isValidIpv4(cleanIp) || !isValidIpv4(subnet) || !Number.isInteger(prefix) || prefix < 0 || prefix > 32) {
    return false;
  }
  const ipInt = ipv4ToInt(cleanIp);
  const netInt = ipv4ToInt(subnet);
  if (ipInt === null || netInt === null) return false;
  const mask = prefix === 0 ? 0 : (~((1 << (32 - prefix)) - 1)) >>> 0;
  return ((ipInt & mask) >>> 0) === ((netInt & mask) >>> 0);
}

export function isPrivateIp(ip: string): boolean {
  const clean = normalizeIp(ip);
  if (!clean) return true;
  if (
    clean === "::1" ||
    clean.toLowerCase().startsWith("fc") ||
    clean.toLowerCase().startsWith("fd") ||
    clean.toLowerCase().startsWith("fe80:")
  ) {
    return true;
  }
  if (!isValidIpv4(clean)) return false;
  const ranges = [
    "0.0.0.0/8",
    "10.0.0.0/8",
    "100.64.0.0/10",
    "127.0.0.0/8",
    "169.254.0.0/16",
    "172.16.0.0/12",
    "192.168.0.0/16",
  ];
  return ranges.some((r) => matchesCidrOrIp(clean, r));
}

export function isMissingTableError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { code?: string; message?: string };
  if (e.code === "42P01" || e.code === "PGRST205") return true;
  return /relation .* does not exist|could not find the table/i.test(e.message || "");
}

export async function loadIpGuardConfig(): Promise<{
  settings: IpGuardSettings;
  rules: IpGuardRule[];
  schemaReady: boolean;
}> {
  if (configMemo && Date.now() < configMemo.expiresAt) {
    return {
      settings: configMemo.settings,
      rules: configMemo.rules,
      schemaReady: configMemo.schemaReady,
    };
  }

  if (!isSupabaseConfigured()) {
    return { settings: { ...DEFAULT_IP_GUARD_SETTINGS }, rules: [], schemaReady: false };
  }

  try {
    const admin = createSupabaseAdmin();
    const [settingsRes, rulesRes] = await Promise.all([
      admin.from("ip_guard_settings").select("*").eq("id", 1).maybeSingle(),
      admin.from("ip_guard_rules").select("*").order("created_at", { ascending: false }).limit(500),
    ]);

    if (settingsRes.error && isMissingTableError(settingsRes.error)) {
      configMemo = {
        settings: { ...DEFAULT_IP_GUARD_SETTINGS },
        rules: [],
        schemaReady: false,
        expiresAt: Date.now() + 60_000,
      };
      return { settings: configMemo.settings, rules: [], schemaReady: false };
    }

    const raw = (settingsRes.data || {}) as Partial<IpGuardSettings>;
    const settings: IpGuardSettings = {
      ...DEFAULT_IP_GUARD_SETTINGS,
      ...raw,
      allowed_countries: Array.isArray(raw.allowed_countries)
        ? raw.allowed_countries.map((c) => String(c).trim().toUpperCase()).filter(Boolean)
        : [],
    };
    const rules = Array.isArray(rulesRes.data) ? (rulesRes.data as IpGuardRule[]) : [];

    configMemo = {
      settings,
      rules,
      schemaReady: true,
      expiresAt: Date.now() + 30_000,
    };
    return { settings, rules, schemaReady: true };
  } catch {
    return { settings: { ...DEFAULT_IP_GUARD_SETTINGS }, rules: [], schemaReady: false };
  }
}

export function computeRiskScore(c: Omit<IpClassification, "risk_score">): number {
  let score = 0;
  if (c.is_tor) score += 90;
  if (c.is_abuser) score += 70;
  if (c.is_bogon) score += 80;
  if (c.company_type === "government" || c.asn_type === "government") score += 85;
  if (c.is_proxy) score += 65;
  if (c.is_datacenter || c.company_type === "hosting" || c.asn_type === "hosting") score += 60;
  if (c.is_crawler) score += 55;
  if (c.is_vpn) score += 45;
  if (c.company_type === "business" || c.asn_type === "business") score += 20;
  if (c.is_mobile || c.company_type === "isp" || c.asn_type === "isp") {
    score = Math.max(0, score - 10);
  }
  return Math.min(100, Math.max(0, score));
}

export function parseIpApiResponse(ip: string, data: Record<string, unknown>): IpClassification {
  const asnObj = (data.asn && typeof data.asn === "object" ? data.asn : {}) as Record<string, unknown>;
  const companyObj = (data.company && typeof data.company === "object" ? data.company : {}) as Record<string, unknown>;
  const locObj = (data.location && typeof data.location === "object" ? data.location : {}) as Record<string, unknown>;

  const asnRaw = Number(asnObj.asn);
  const asn = Number.isFinite(asnRaw) && asnRaw > 0 ? asnRaw : null;
  const asnType = typeof asnObj.type === "string" ? asnObj.type.trim().toLowerCase() : null;
  const companyType = typeof companyObj.type === "string" ? companyObj.type.trim().toLowerCase() : null;
  const companyName =
    typeof companyObj.name === "string" && companyObj.name.trim()
      ? companyObj.name.trim().slice(0, 120)
      : typeof asnObj.org === "string" && asnObj.org.trim()
        ? asnObj.org.trim().slice(0, 120)
        : null;
  const countryRaw = typeof locObj.country_code === "string" ? locObj.country_code.trim().toUpperCase() : "";
  const cityRaw = typeof locObj.city === "string" ? locObj.city.trim().slice(0, 80) : "";

  const isMobile = Boolean(data.is_mobile);
  const isDatacenter = Boolean(data.is_datacenter);
  const networkType = isMobile
    ? "mobile"
    : companyType || asnType || (isDatacenter ? "hosting" : "unknown");

  const base: Omit<IpClassification, "risk_score"> = {
    ip,
    country_code: /^[A-Z]{2}$/.test(countryRaw) ? countryRaw : null,
    city: cityRaw || null,
    asn,
    asn_type: asnType,
    company_name: companyName,
    company_type: companyType,
    is_mobile: isMobile,
    is_datacenter: isDatacenter,
    is_vpn: Boolean(data.is_vpn),
    is_proxy: Boolean(data.is_proxy),
    is_tor: Boolean(data.is_tor),
    is_abuser: Boolean(data.is_abuser),
    is_crawler: Boolean(data.is_crawler),
    is_bogon: Boolean(data.is_bogon),
    network_type: networkType,
    raw: data,
  };

  return {
    ...base,
    risk_score: computeRiskScore(base),
  };
}

export async function lookupAndCacheIp(
  rawIp: string,
  options?: { forceRefresh?: boolean; ttlHours?: number; persist?: boolean }
): Promise<IpClassification | null> {
  const ip = normalizeIp(rawIp);
  if (!ip || isPrivateIp(ip)) return null;

  const ttlHours = options?.ttlHours ?? 24;
  const ttlMs = ttlHours * 3600_000;
  const persist = options?.persist !== false;

  if (!options?.forceRefresh) {
    const failUntil = lookupFailCache.get(ip);
    if (failUntil && Date.now() < failUntil) {
      return null;
    }

    const mem = memoryIpCache.get(ip);
    if (mem && Date.now() < mem.expiresAt) {
      return { ...mem.data, cached: true };
    }

    if (Date.now() < apiCircuitOpenUntil) {
      return null;
    }

    if (persist && isSupabaseConfigured()) {
      try {
        const admin = createSupabaseAdmin();
        const { data, error } = await admin
          .from("ip_guard_cache")
          .select("*")
          .eq("ip", ip)
          .gt("expires_at", new Date().toISOString())
          .maybeSingle();
        if (!error && data) {
          const item = data as IpClassification;
          memoryIpCache.set(ip, { data: item, expiresAt: Date.now() + 5 * 60_000 });
          return { ...item, cached: true };
        }
      } catch {
        // Continue to live lookup
      }
    }
  }

  const url = new URL("https://api.ipapi.is/");
  url.searchParams.set("q", ip);
  const apiKey = (process.env.IPAPI_IS_KEY || "").trim();
  if (apiKey) url.searchParams.set("key", apiKey);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);

  try {
    const res = await fetch(url, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    if (!res.ok) {
      const now = Date.now();
      lookupFailCache.set(ip, now + LOOKUP_FAIL_TTL_MS);
      pruneMapByExpiry(lookupFailCache, now, 2000);
      if (res.status === 429 || res.status >= 500) {
        apiCircuitOpenUntil = now + API_CIRCUIT_TTL_MS;
      }
      return null;
    }
    const json = (await res.json()) as Record<string, unknown>;
    const parsed = parseIpApiResponse(ip, json);
    const nowIso = new Date().toISOString();
    const expiresIso = new Date(Date.now() + ttlMs).toISOString();

    memoryIpCache.set(ip, { data: parsed, expiresAt: Date.now() + 5 * 60_000 });
    if (memoryIpCache.size > 5000) {
      const now = Date.now();
      for (const [k, v] of memoryIpCache) {
        if (v.expiresAt <= now) memoryIpCache.delete(k);
      }
      while (memoryIpCache.size > 5000) {
        const firstKey = memoryIpCache.keys().next().value;
        if (!firstKey) break;
        memoryIpCache.delete(firstKey);
      }
    }

    if (persist && isSupabaseConfigured()) {
      try {
        const admin = createSupabaseAdmin();
        await admin.from("ip_guard_cache").upsert({
          ip: parsed.ip,
          country_code: parsed.country_code,
          city: parsed.city,
          asn: parsed.asn,
          asn_type: parsed.asn_type,
          company_name: parsed.company_name,
          company_type: parsed.company_type,
          is_mobile: parsed.is_mobile,
          is_datacenter: parsed.is_datacenter,
          is_vpn: parsed.is_vpn,
          is_proxy: parsed.is_proxy,
          is_tor: parsed.is_tor,
          is_abuser: parsed.is_abuser,
          is_crawler: parsed.is_crawler,
          is_bogon: parsed.is_bogon,
          network_type: parsed.network_type,
          risk_score: parsed.risk_score,
          raw: parsed.raw || {},
          fetched_at: nowIso,
          expires_at: expiresIso,
        });
      } catch {
        // Non-blocking cache persistence failure
      }
    }

    return { ...parsed, fetched_at: nowIso, expires_at: expiresIso, cached: false };
  } catch {
    const now = Date.now();
    lookupFailCache.set(ip, now + LOOKUP_FAIL_TTL_MS);
    pruneMapByExpiry(lookupFailCache, now, 2000);
    apiCircuitOpenUntil = now + API_CIRCUIT_TTL_MS;
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function evaluateClassification(
  classification: IpClassification,
  settings: IpGuardSettings,
  rules: IpGuardRule[]
): { allow: boolean; reason: string; flags: string[] } {
  const flags: string[] = [];
  const companyType = (classification.company_type || "").toLowerCase();
  const asnType = (classification.asn_type || "").toLowerCase();

  if (classification.is_mobile) flags.push("MOBILE");
  else if (companyType === "isp" || asnType === "isp") flags.push("RESIDENTIAL");

  if (classification.is_bogon) flags.push("BOGON");
  if (companyType === "government" || asnType === "government") flags.push("GOVERNMENT");
  if (classification.is_datacenter || companyType === "hosting" || asnType === "hosting") flags.push("DATACENTER");
  if (classification.is_tor) flags.push("TOR");
  if (classification.is_proxy) flags.push("PROXY");
  if (classification.is_vpn) flags.push("VPN");
  if (classification.is_abuser) flags.push("ABUSER");
  if (classification.is_crawler) flags.push("CRAWLER");
  if (companyType === "business" || asnType === "business") flags.push("BUSINESS");
  if (companyType === "education" || asnType === "education") flags.push("EDUCATION");

  const blockedAsns = new Set(
    rules
      .filter((r) => r.kind === "block_asn")
      .map((r) => Number(String(r.value).replace(/^AS/i, "").trim()))
      .filter((n) => Number.isFinite(n) && n > 0)
  );

  const reasons: string[] = [];
  if (classification.asn && blockedAsns.has(classification.asn)) reasons.push("blocked_asn");
  if (settings.block_bogon && classification.is_bogon) reasons.push("bogon");
  if (settings.block_government && (companyType === "government" || asnType === "government")) reasons.push("government");
  if (settings.block_datacenter && (classification.is_datacenter || companyType === "hosting" || asnType === "hosting")) {
    reasons.push("datacenter");
  }
  if (settings.block_tor && classification.is_tor) reasons.push("tor");
  if (settings.block_proxy && classification.is_proxy) reasons.push("proxy");
  if (settings.block_vpn && classification.is_vpn) reasons.push("vpn");
  if (settings.block_abuser && classification.is_abuser) reasons.push("abuser");
  if (settings.block_crawler && classification.is_crawler) reasons.push("crawler");
  if (settings.block_business && (companyType === "business" || asnType === "business")) reasons.push("business");
  if (settings.block_education && (companyType === "education" || asnType === "education")) reasons.push("education");

  if (
    settings.allowed_countries.length > 0 &&
    (!classification.country_code || !settings.allowed_countries.includes(classification.country_code))
  ) {
    reasons.push("country_not_allowed");
    flags.push("GEO_BLOCK");
  }

  if (reasons.length > 0) {
    return { allow: false, reason: reasons.join(","), flags };
  }

  return {
    allow: true,
    reason: classification.is_mobile
      ? "mobile_4g_5g_ok"
      : companyType === "isp" || asnType === "isp"
        ? "residential_isp_ok"
        : "ok",
    flags,
  };
}

export async function recordIpGuardEvent(event: {
  ip: string;
  action: IpGuardAction;
  reason: string;
  risk_score: number;
  flags: string[];
  network_type: string;
  country_code: string | null;
  city: string | null;
  asn: number | null;
  org: string | null;
  method: string;
  path: string;
  user_agent: string | null;
  source: string;
}) {
  if (!isSupabaseConfigured()) return;
  try {
    const admin = createSupabaseAdmin();
    await admin.from("ip_guard_events").insert({
      ip: event.ip,
      action: event.action,
      reason: event.reason.slice(0, 180),
      risk_score: Math.min(100, Math.max(0, Math.round(event.risk_score))),
      flags: event.flags.slice(0, 10),
      network_type: event.network_type.slice(0, 40),
      country_code: event.country_code,
      city: event.city,
      asn: event.asn,
      org: event.org ? event.org.slice(0, 120) : null,
      method: event.method.slice(0, 12),
      path: event.path.slice(0, 200),
      user_agent: event.user_agent ? event.user_agent.slice(0, 220) : null,
      source: event.source.slice(0, 40),
    });
  } catch {
    // Logging must never break request handling
  }
}

async function maybeAutoBanIpOrSubnet(params: {
  ip: string;
  reason: string;
  allowRules: IpGuardRule[];
  blockRules: IpGuardRule[];
  schemaReady: boolean;
  blockModeActive: boolean;
}): Promise<void> {
  if (!params.schemaReady || !params.blockModeActive || !isSupabaseConfigured()) return;
  if (isPrivateIp(params.ip)) return;

  const now = Date.now();
  const cooldownKey = `ip:${params.ip}`;
  const cdUntil = autoBanCheckCooldown.get(cooldownKey);
  if (cdUntil && now < cdUntil) return;
  autoBanCheckCooldown.set(cooldownKey, now + AUTO_BAN_COOLDOWN_MS);
  pruneMapByExpiry(autoBanCheckCooldown, now, 5000);

  const alreadyBlockedExact = params.blockRules.some((r) => matchesCidrOrIp(params.ip, r.value));
  if (alreadyBlockedExact) return;

  try {
    const admin = createSupabaseAdmin();

    // 1. Escalade auto sur récidive d'une même IP (rate_limit uniquement pour éviter les faux positifs clients/VPN/CGNAT)
    if (params.reason !== "rate_limit_exceeded") return;

    const ipSinceIso = new Date(now - AUTO_BAN_IP_WINDOW_MIN * 60_000).toISOString();
    const { count: ipHits } = await admin
      .from("ip_guard_events")
      .select("id", { count: "exact", head: true })
      .eq("ip", params.ip)
      .eq("action", "rate_limited")
      .gte("created_at", ipSinceIso);

    if ((ipHits || 0) >= AUTO_BAN_IP_THRESHOLD) {
      await admin.from("ip_guard_rules").upsert(
        {
          kind: "block_ip",
          value: params.ip,
          note: `AUTO: flood rate-limit (${ipHits} alertes/${AUTO_BAN_IP_WINDOW_MIN}min)`.slice(0, 140),
          created_by: "auto-guard",
        },
        { onConflict: "kind,value", ignoreDuplicates: true }
      );
      invalidateIpGuardConfigCache();
    }
    // Pas d'auto-ban de sous-réseau /24 : les FAI mobiles/CGNAT partagent les /24 entre de nombreux clients légitimes.
  } catch {
    // Auto-ban must never break request handling
  }
}

export async function enforceIpGuard(
  request: Request,
  options: { source: string; forceLogOnly?: boolean }
): Promise<{ blockedResponse: NextResponse | null; decision: IpGuardDecision }> {
  const geo = getRequestGeoMeta(request);
  const ip = normalizeIp(geo.ip);
  const url = new URL(request.url);
  const reqPath = url.pathname;
  const method = request.method;

  if (!ip || isPrivateIp(ip)) {
    return {
      blockedResponse: null,
      decision: {
        ip: ip || "local",
        allow: true,
        action: "allow",
        reason: "private_ip",
        flags: ["PRIVATE"],
        risk_score: 0,
        network_type: "private",
        country_code: geo.country,
        city: geo.city,
        asn: null,
        org: null,
      },
    };
  }

  const { settings, rules, schemaReady } = await loadIpGuardConfig();
  if (!settings.enabled) {
    return {
      blockedResponse: null,
      decision: {
        ip,
        allow: true,
        action: "allow",
        reason: "guard_disabled",
        flags: [],
        risk_score: 0,
        network_type: "unknown",
        country_code: geo.country,
        city: geo.city,
        asn: null,
        org: null,
      },
    };
  }

  const allowRules = rules.filter((r) => r.kind === "allow_ip");
  if (allowRules.some((r) => matchesCidrOrIp(ip, r.value))) {
    return {
      blockedResponse: null,
      decision: {
        ip,
        allow: true,
        action: "allow",
        reason: "allowlist",
        flags: ["ALLOWLIST"],
        risk_score: 0,
        network_type: "allowlist",
        country_code: geo.country,
        city: geo.city,
        asn: null,
        org: null,
      },
    };
  }

  const blockModeActive = settings.mode === "block" && !options.forceLogOnly;

  const blockRules = rules.filter((r) => r.kind === "block_ip");
  if (blockRules.some((r) => matchesCidrOrIp(ip, r.value))) {
    const decision: IpGuardDecision = {
      ip,
      allow: false,
      action: blockModeActive ? "block" : "would_block",
      reason: "denylist",
      flags: ["DENYLIST"],
      risk_score: 100,
      network_type: "blocked",
      country_code: geo.country,
      city: geo.city,
      asn: null,
      org: null,
    };
    if (schemaReady) {
      await recordIpGuardEvent({
        ...decision,
        method,
        path: reqPath,
        user_agent: geo.userAgent,
        source: options.source,
      });
    }
    return {
      blockedResponse: blockModeActive
        ? NextResponse.json({ error: "Accès refusé par la politique de sécurité." }, { status: 403 })
        : null,
      decision,
    };
  }

  // Anti-rafale même pour les IP résidentielles / 4G-5G
  const rl = checkRateLimit(
    `ipguard:${options.source}:${ip}`,
    settings.rate_limit_max,
    settings.rate_limit_window_sec * 1000
  );
  if (!rl.allowed) {
    const decision: IpGuardDecision = {
      ip,
      allow: false,
      action: "rate_limited",
      reason: "rate_limit_exceeded",
      flags: ["RATE_LIMIT"],
      risk_score: 75,
      network_type: "unknown",
      country_code: geo.country,
      city: geo.city,
      asn: null,
      org: null,
    };
    if (schemaReady) {
      await recordIpGuardEvent({
        ...decision,
        method,
        path: reqPath,
        user_agent: geo.userAgent,
        source: options.source,
      });
      await maybeAutoBanIpOrSubnet({
        ip,
        reason: decision.reason,
        allowRules,
        blockRules,
        schemaReady,
        blockModeActive,
      });
    }
    return {
      blockedResponse: NextResponse.json(
        { error: "Trop de requêtes. Réessayez plus tard." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
      ),
      decision,
    };
  }

  const classification = await lookupAndCacheIp(ip, {
    ttlHours: settings.cache_ttl_hours,
    persist: schemaReady,
  });

  if (!classification) {
    const decision: IpGuardDecision = {
      ip,
      allow: settings.fail_open,
      action: settings.fail_open ? "allow" : blockModeActive ? "block" : "would_block",
      reason: "lookup_unavailable",
      flags: ["API_DEGRADED"],
      risk_score: 0,
      network_type: "unknown",
      country_code: geo.country,
      city: geo.city,
      asn: null,
      org: null,
    };
    if (schemaReady && Date.now() - lastLookupErrorLoggedAt > 60_000) {
      lastLookupErrorLoggedAt = Date.now();
      await recordIpGuardEvent({
        ...decision,
        method,
        path: reqPath,
        user_agent: geo.userAgent,
        source: options.source,
      });
    }
    return {
      blockedResponse:
        !settings.fail_open && blockModeActive
          ? NextResponse.json({ error: "Accès temporairement refusé." }, { status: 403 })
          : null,
      decision,
    };
  }

  const evalResult = evaluateClassification(classification, settings, rules);
  const action: IpGuardAction = evalResult.allow
    ? "allow"
    : blockModeActive
      ? "block"
      : "would_block";

  const decision: IpGuardDecision = {
    ip,
    allow: evalResult.allow,
    action,
    reason: evalResult.reason,
    flags: evalResult.flags,
    risk_score: classification.risk_score,
    network_type: classification.network_type,
    country_code: classification.country_code || geo.country,
    city: classification.city || geo.city,
    asn: classification.asn,
    org: classification.company_name,
  };

  if (schemaReady) {
    // Pour limiter le bruit en base, on enregistre toujours les blocages/alertes et les 1ères détections d'IP autorisées non en cache
    if (!evalResult.allow || !classification.cached) {
      await recordIpGuardEvent({
        ...decision,
        method,
        path: reqPath,
        user_agent: geo.userAgent,
        source: options.source,
      });
    }
    if (!evalResult.allow) {
      await maybeAutoBanIpOrSubnet({
        ip,
        reason: evalResult.reason,
        allowRules,
        blockRules,
        schemaReady,
        blockModeActive,
      });
    }
  }

  return {
    blockedResponse:
      !evalResult.allow && blockModeActive
        ? NextResponse.json({ error: "Accès refusé par la politique de sécurité." }, { status: 403 })
        : null,
    decision,
  };
}

/**
 * Detects consumer private relay egress (e.g. Apple iCloud Private Relay),
 * which routes through Cloudflare/Fastly hosting IPs and gets flagged as
 * `datacenter` / `hosting` by ipapi.is even for normal iPhone/Safari users.
 */
export function isConsumerPrivateRelay(classification: IpClassification): boolean {
  const raw = classification.raw;
  if (!raw || typeof raw !== "object") return false;

  const egress = raw.egress_service;
  if (egress && typeof egress === "object") {
    const e = egress as Record<string, unknown>;
    const egressType = typeof e.type === "string" ? e.type.trim().toLowerCase() : "";
    const provider = typeof e.provider === "string" ? e.provider.trim().toLowerCase() : "";
    if (egressType === "private_relay" || provider.includes("icloud private relay")) {
      return true;
    }
  }

  const dc = raw.datacenter;
  if (dc && typeof dc === "object") {
    const d = dc as Record<string, unknown>;
    const dcName = typeof d.datacenter === "string" ? d.datacenter.trim().toLowerCase() : "";
    if (dcName.includes("icloud private relay")) {
      return true;
    }
  }

  return false;
}

/**
 * Checks whether the VIP Pass catalogue should be hidden/blocked for high-risk
 * non-consumer networks (datacenter/hosting, VPN, proxy, Tor, bogon, abuser, crawler, government)
 * without blocking logins or app handshakes.
 * Always fails open if ipapi.is is unavailable.
 */
export async function isVipCatalogNetworkBlocked(params: {
  request: Request;
  sessionCode?: string | null;
  source?: string;
}): Promise<{ blocked: boolean; reason: string | null }> {
  if (params.sessionCode === "MASTER") return { blocked: false, reason: null };
  if (process.env.NODE_ENV === "development") return { blocked: false, reason: null };

  const geo = getRequestGeoMeta(params.request);
  const ip = normalizeIp(geo.ip);
  if (!ip || isPrivateIp(ip)) return { blocked: false, reason: null };

  try {
    const { settings, rules, schemaReady } = await loadIpGuardConfig();

    const allowRules = rules.filter((r) => r.kind === "allow_ip");
    if (allowRules.some((r) => matchesCidrOrIp(ip, r.value))) {
      return { blocked: false, reason: null };
    }

    const blockRules = rules.filter((r) => r.kind === "block_ip");
    if (blockRules.some((r) => matchesCidrOrIp(ip, r.value))) {
      return { blocked: true, reason: "denylist" };
    }

    const classification = await lookupAndCacheIp(ip, {
      ttlHours: settings.cache_ttl_hours,
      persist: schemaReady,
    });
    if (!classification) {
      return { blocked: false, reason: null };
    }

    const companyType = (classification.company_type || "").toLowerCase();
    const asnType = (classification.asn_type || "").toLowerCase();
    const isPrivateRelay = isConsumerPrivateRelay(classification);
    const isConsumerNetwork =
      classification.is_mobile || companyType === "isp" || asnType === "isp";
    const isHostingNetwork =
      classification.is_datacenter || companyType === "hosting" || asnType === "hosting";
    const isLikelyCleanIspFalsePositive =
      isConsumerNetwork &&
      !classification.is_proxy &&
      !classification.is_vpn &&
      !classification.is_tor &&
      !classification.is_abuser &&
      classification.risk_score < 70;
    const isLikelyCleanConsumerAbuserFalsePositive =
      isConsumerNetwork &&
      !isHostingNetwork &&
      !classification.is_proxy &&
      !classification.is_vpn &&
      !classification.is_tor &&
      classification.risk_score < 70;

    const catalogSettings: IpGuardSettings = {
      ...settings,
      block_bogon: true,
      // Allow legitimate Apple iCloud Private Relay egress and clean residential/mobile ISP IPs
      // misflagged as datacenter by ipapi.is (no proxy/vpn/tor/abuser, risk_score < 70).
      block_datacenter: !isPrivateRelay && !isLikelyCleanIspFalsePositive,
      // Avoid false positives on residential/mobile ISP IPs or consumer private relay flagged as PROXY
      block_proxy: !isPrivateRelay && (!isConsumerNetwork || isHostingNetwork),
      block_tor: true,
      block_vpn: !isPrivateRelay,
      // Shared iCloud Private Relay egress IPs and clean residential/mobile ISP IPs (< 70 risk,
      // non-hosting, no proxy/vpn/tor) are occasionally flagged as ABUSER by ipapi.is.
      block_abuser: !isPrivateRelay && !isLikelyCleanConsumerAbuserFalsePositive,
      block_crawler: true,
      block_government: true,
      block_business: false,
      block_education: false,
      allowed_countries: [],
    };

    const evalResult = evaluateClassification(classification, catalogSettings, rules);
    if (!evalResult.allow) {
      if (schemaReady) {
        const url = new URL(params.request.url);
        await recordIpGuardEvent({
          ip,
          action: "block",
          reason: `vip_catalog:${evalResult.reason}`,
          risk_score: classification.risk_score,
          flags: evalResult.flags,
          network_type: classification.network_type,
          country_code: classification.country_code || geo.country,
          city: classification.city || geo.city,
          asn: classification.asn,
          org: classification.company_name,
          method: params.request.method,
          path: url.pathname,
          user_agent: geo.userAgent,
          source: params.source || "vip_catalog",
        });
      }
      return { blocked: true, reason: evalResult.reason };
    }

    return { blocked: false, reason: null };
  } catch {
    return { blocked: false, reason: null };
  }
}

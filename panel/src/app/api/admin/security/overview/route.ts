import { NextResponse } from "next/server";
import { requirePanelUser } from "@/lib/auth";
import {
  DEFAULT_IP_GUARD_SETTINGS,
  isMissingTableError,
  loadIpGuardConfig,
} from "@/lib/ip-guard";
import { detectReviewBot } from "@/lib/review-bot-detector";
import { createSupabaseAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const url = new URL(request.url);
  const filter = (url.searchParams.get("filter") || "all").toLowerCase();
  const q = (url.searchParams.get("q") || "").trim().toLowerCase();
  const limit = Math.min(250, Math.max(20, Number(url.searchParams.get("limit") || 120)));

  const admin = createSupabaseAdmin();
  const { settings, rules, schemaReady } = await loadIpGuardConfig();

  // Toujours remonter les appareils classifiés comme bots stores depuis devices (même avant la migration 021)
  const devicesRes = await admin
    .from("devices")
    .select(
      "id, mac_address, platform, app_version, country_code, city, last_ip, status, handshake_count, local_sources_count, last_seen_at, created_at"
    )
    .not("last_ip", "is", null)
    .order("last_seen_at", { ascending: false })
    .limit(200);

  const storeReviewIps: Array<{
    ip: string;
    vendor: string;
    reason: string;
    country_code: string | null;
    city: string | null;
    platform: string;
    last_seen_at: string;
    mac_address: string;
  }> = [];
  const seenStoreIps = new Set<string>();

  for (const d of devicesRes.data || []) {
    const bot = detectReviewBot({
      last_ip: d.last_ip,
      city: d.city,
      country_code: d.country_code,
      effective_status: d.status,
      local_sources_count: d.local_sources_count,
    });
    if (bot.isReviewBot && d.last_ip && !seenStoreIps.has(d.last_ip)) {
      seenStoreIps.add(d.last_ip);
      storeReviewIps.push({
        ip: d.last_ip,
        vendor: bot.vendor || "Store",
        reason: bot.reason || "Datacenter store",
        country_code: d.country_code,
        city: d.city,
        platform: d.platform,
        last_seen_at: d.last_seen_at,
        mac_address: d.mac_address,
      });
    }
  }

  if (!schemaReady) {
    return NextResponse.json({
      schema_ready: false,
      api_key_configured: Boolean((process.env.IPAPI_IS_KEY || "").trim()),
      settings: DEFAULT_IP_GUARD_SETTINGS,
      rules: [],
      kpis: {
        total_events: 0,
        blocked_count: 0,
        would_block_count: 0,
        rate_limited_count: 0,
        allowed_count: 0,
        datacenter_count: 0,
        vpn_proxy_tor_count: 0,
        government_count: 0,
        crawler_abuser_count: 0,
        store_bots_count: storeReviewIps.length,
        unique_blocked_ips: 0,
        block_rate_pct: 0,
      },
      threat_breakdown: [
        { key: "STORE_BOT", label: "Bots / QA Stores", count: storeReviewIps.length },
      ],
      top_blocked_ips: [],
      events: [],
      store_review_ips: storeReviewIps,
    });
  }

  const since7d = new Date(Date.now() - 7 * 24 * 3600_000).toISOString();
  let eventsQuery = admin
    .from("ip_guard_events")
    .select("*")
    .gte("created_at", since7d)
    .order("created_at", { ascending: false })
    .limit(500);

  if (filter === "blocked") {
    eventsQuery = eventsQuery.in("action", ["block", "rate_limited"]);
  } else if (filter === "would_block") {
    eventsQuery = eventsQuery.eq("action", "would_block");
  } else if (filter === "allowed") {
    eventsQuery = eventsQuery.eq("action", "allow");
  }

  const eventsRes = await eventsQuery;
  if (eventsRes.error && isMissingTableError(eventsRes.error)) {
    return NextResponse.json({
      schema_ready: false,
      api_key_configured: Boolean((process.env.IPAPI_IS_KEY || "").trim()),
      settings: DEFAULT_IP_GUARD_SETTINGS,
      rules: [],
      kpis: {
        total_events: 0,
        blocked_count: 0,
        would_block_count: 0,
        rate_limited_count: 0,
        allowed_count: 0,
        datacenter_count: 0,
        vpn_proxy_tor_count: 0,
        government_count: 0,
        crawler_abuser_count: 0,
        store_bots_count: storeReviewIps.length,
        unique_blocked_ips: 0,
        block_rate_pct: 0,
      },
      threat_breakdown: [
        { key: "STORE_BOT", label: "Bots / QA Stores", count: storeReviewIps.length },
      ],
      top_blocked_ips: [],
      events: [],
      store_review_ips: storeReviewIps,
    });
  }

  const allEvents = (eventsRes.data || []) as Array<{
    id: string;
    ip: string;
    action: string;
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
    created_at: string;
  }>;

  let blockedCount = 0;
  let wouldBlockCount = 0;
  let rateLimitedCount = 0;
  let allowedCount = 0;
  let datacenterCount = 0;
  let vpnProxyTorCount = 0;
  let govCount = 0;
  let crawlerAbuserCount = 0;

  const uniqueBlockedIps = new Set<string>();
  const ipCounter = new Map<string, { ip: string; count: number; country_code: string | null; org: string | null; last_reason: string; last_seen_at: string }>();
  const flagCounts: Record<string, number> = {
    DATACENTER: 0,
    VPN: 0,
    PROXY: 0,
    TOR: 0,
    GOVERNMENT: 0,
    CRAWLER: 0,
    ABUSER: 0,
    RATE_LIMIT: 0,
    DENYLIST: 0,
  };

  for (const ev of allEvents) {
    const flags = Array.isArray(ev.flags) ? ev.flags : [];
    const isBlocked = ev.action === "block" || ev.action === "rate_limited";
    if (ev.action === "block") blockedCount += 1;
    else if (ev.action === "rate_limited") rateLimitedCount += 1;
    else if (ev.action === "would_block") wouldBlockCount += 1;
    else allowedCount += 1;

    if (flags.includes("DATACENTER")) datacenterCount += 1;
    if (flags.includes("VPN") || flags.includes("PROXY") || flags.includes("TOR")) vpnProxyTorCount += 1;
    if (flags.includes("GOVERNMENT")) govCount += 1;
    if (flags.includes("CRAWLER") || flags.includes("ABUSER")) crawlerAbuserCount += 1;

    for (const f of flags) {
      if (f in flagCounts) flagCounts[f] += 1;
    }

    if (isBlocked || ev.action === "would_block") {
      uniqueBlockedIps.add(ev.ip);
      const prev = ipCounter.get(ev.ip);
      if (prev) {
        prev.count += 1;
      } else {
        ipCounter.set(ev.ip, {
          ip: ev.ip,
          count: 1,
          country_code: ev.country_code,
          org: ev.org,
          last_reason: ev.reason,
          last_seen_at: ev.created_at,
        });
      }
    }
  }

  let filteredEvents = allEvents;
  if (filter === "datacenter") {
    filteredEvents = allEvents.filter((e) => (e.flags || []).includes("DATACENTER"));
  } else if (filter === "vpn") {
    filteredEvents = allEvents.filter((e) =>
      (e.flags || []).some((f) => f === "VPN" || f === "PROXY" || f === "TOR")
    );
  } else if (filter === "gov") {
    filteredEvents = allEvents.filter((e) => (e.flags || []).includes("GOVERNMENT"));
  } else if (filter === "bots") {
    filteredEvents = allEvents.filter((e) =>
      (e.flags || []).some((f) => f === "CRAWLER" || f === "ABUSER" || f === "RATE_LIMIT")
    );
  }

  if (q) {
    filteredEvents = filteredEvents.filter((e) =>
      [e.ip, e.country_code, e.city, e.org, e.reason, e.path, e.asn ? `AS${e.asn}` : ""]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }

  const totalEvents = allEvents.length;
  const totalBlocked = blockedCount + rateLimitedCount;
  const blockRatePct = totalEvents > 0 ? Math.round((totalBlocked / totalEvents) * 100) : 0;

  return NextResponse.json({
    schema_ready: true,
    api_key_configured: Boolean((process.env.IPAPI_IS_KEY || "").trim()),
    settings,
    rules,
    kpis: {
      total_events: totalEvents,
      blocked_count: totalBlocked,
      would_block_count: wouldBlockCount,
      rate_limited_count: rateLimitedCount,
      allowed_count: allowedCount,
      datacenter_count: datacenterCount,
      vpn_proxy_tor_count: vpnProxyTorCount,
      government_count: govCount,
      crawler_abuser_count: crawlerAbuserCount,
      store_bots_count: storeReviewIps.length,
      unique_blocked_ips: uniqueBlockedIps.size,
      block_rate_pct: blockRatePct,
    },
    threat_breakdown: [
      { key: "DATACENTER", label: "Datacenter / Cloud", count: flagCounts.DATACENTER },
      { key: "VPN", label: "VPN", count: flagCounts.VPN },
      { key: "PROXY", label: "Proxy", count: flagCounts.PROXY },
      { key: "TOR", label: "Tor", count: flagCounts.TOR },
      { key: "GOVERNMENT", label: "Gouvernemental", count: flagCounts.GOVERNMENT },
      { key: "CRAWLER", label: "Crawler / Bot", count: flagCounts.CRAWLER },
      { key: "ABUSER", label: "Abus / Scanner", count: flagCounts.ABUSER },
      { key: "RATE_LIMIT", label: "Anti-rafale (429)", count: flagCounts.RATE_LIMIT },
      { key: "DENYLIST", label: "Liste noire manuelle", count: flagCounts.DENYLIST },
      { key: "STORE_BOT", label: "Bots / QA Stores", count: storeReviewIps.length },
    ],
    top_blocked_ips: Array.from(ipCounter.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 10),
    events: filteredEvents.slice(0, limit),
    store_review_ips: storeReviewIps,
  });
}

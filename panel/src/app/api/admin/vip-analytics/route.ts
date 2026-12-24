import { NextResponse } from "next/server";
import { requirePanelUser } from "@/lib/auth";
import { createSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";
import { getExcludedVipTestIps, isExcludedVipTestIp } from "@/lib/vip-analytics-filters";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RawAnalyticsRow {
  id: string;
  session_id: string;
  vip_code: string | null;
  device_id: string | null;
  mac_address: string | null;
  is_authenticated: boolean;
  event_name: string;
  category: string;
  label: string;
  page_path: string;
  duration_ms: number | null;
  metadata: Record<string, unknown> | null;
  country_code: string | null;
  city: string | null;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
}

type RangeKey = "24h" | "7d" | "30d" | "all";

function getSinceIso(range: RangeKey): string | null {
  const now = Date.now();
  if (range === "24h") return new Date(now - 24 * 3600_000).toISOString();
  if (range === "7d") return new Date(now - 7 * 24 * 3600_000).toISOString();
  if (range === "30d") return new Date(now - 30 * 24 * 3600_000).toISOString();
  return null;
}

function dayKey(iso: string): string {
  return iso.slice(0, 10);
}

export async function GET(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase non configuré." }, { status: 503 });
  }

  const { searchParams } = new URL(request.url);
  const rawRange = searchParams.get("range") || "7d";
  const range: RangeKey = ["24h", "7d", "30d", "all"].includes(rawRange)
    ? (rawRange as RangeKey)
    : "7d";
  const q = (searchParams.get("q") || "").trim().toLowerCase();
  const categoryFilter = (searchParams.get("category") || "").trim().toLowerCase();
  const excludeTest = searchParams.get("excludeTest") !== "0";
  const excludedIps = getExcludedVipTestIps();
  const sinceIso = getSinceIso(range);

  const admin = createSupabaseAdmin();
  let query = admin
    .from("vip_analytics_events")
    .select(
      "id, session_id, vip_code, device_id, mac_address, is_authenticated, event_name, category, label, page_path, duration_ms, metadata, country_code, city, ip_address, user_agent, created_at"
    )
    .order("created_at", { ascending: false })
    .limit(5000);

  if (sinceIso) {
    query = query.gte("created_at", sinceIso);
  }

  const { data, error } = await query;
  if (error) {
    if (error.message?.includes("does not exist") || error.code === "42P01") {
      return NextResponse.json({
        migrationRequired: true,
        range,
        summary: null,
        downloads: [],
        funnel: [],
        topEvents: [],
        daily: [],
        sessions: [],
        recentEvents: [],
      });
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  let rows = (data || []) as RawAnalyticsRow[];
  const totalUnfiltered = rows.length;
  let excludedTestEvents = 0;

  if (excludeTest) {
    const before = rows.length;
    rows = rows.filter((r) => !isExcludedVipTestIp(r.ip_address, excludedIps));
    excludedTestEvents = before - rows.length;
  }

  if (categoryFilter && categoryFilter !== "all") {
    rows = rows.filter((r) => r.category === categoryFilter);
  }
  if (q) {
    rows = rows.filter((r) => {
      const hay = [
        r.session_id,
        r.vip_code || "",
        r.mac_address || "",
        r.event_name,
        r.category,
        r.label,
        r.country_code || "",
        r.city || "",
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }

  // Group by session
  const sessionMap = new Map<
    string,
    {
      session_id: string;
      vip_code: string | null;
      device_id: string | null;
      mac_address: string | null;
      is_authenticated: boolean;
      country_code: string | null;
      city: string | null;
      first_seen_at: string;
      last_seen_at: string;
      duration_ms: number;
      events_count: number;
      actions: Set<string>;
      downloads: Set<string>;
      has_refund_click: boolean;
      has_catalogue: boolean;
      has_reviews: boolean;
      has_playlist_add: boolean;
      has_playlist_delete: boolean;
      has_playlist_form_open: boolean;
      has_playlist_form_error: boolean;
      has_playlist_form_abandon: boolean;
      has_qr_landing: boolean;
      has_boutique_open: boolean;
      has_checkout: boolean;
    }
  >();

  const downloadCounts = new Map<string, { target: string; count: number; sessions: Set<string> }>();
  const topEventCounts = new Map<
    string,
    { event_name: string; category: string; label: string; count: number; sessions: Set<string> }
  >();
  const dailyMap = new Map<
    string,
    {
      day: string;
      events: number;
      sessions: Set<string>;
      downloads: number;
      refund_clicks: number;
      playlist_adds: number;
    }
  >();

  const uniqueVipCodes = new Set<string>();
  let totalDownloads = 0;
  let playlistAdds = 0;
  let playlistDeletes = 0;
  let playlistFormOpens = 0;
  let playlistFormErrors = 0;
  let playlistFormAbandons = 0;
  let qrLandings = 0;
  let catalogueOpens = 0;
  let reviewsViews = 0;
  let refundClicks = 0;
  let checkoutClicks = 0;

  for (const row of rows) {
    if (row.vip_code) uniqueVipCodes.add(row.vip_code);

    let s = sessionMap.get(row.session_id);
    if (!s) {
      s = {
        session_id: row.session_id,
        vip_code: row.vip_code,
        device_id: row.device_id,
        mac_address: row.mac_address,
        is_authenticated: row.is_authenticated,
        country_code: row.country_code,
        city: row.city,
        first_seen_at: row.created_at,
        last_seen_at: row.created_at,
        duration_ms: 0,
        events_count: 0,
        actions: new Set(),
        downloads: new Set(),
        has_refund_click: false,
        has_catalogue: false,
        has_reviews: false,
        has_playlist_add: false,
        has_playlist_delete: false,
        has_playlist_form_open: false,
        has_playlist_form_error: false,
        has_playlist_form_abandon: false,
        has_qr_landing: false,
        has_boutique_open: false,
        has_checkout: false,
      };
      sessionMap.set(row.session_id, s);
    }

    if (!s.vip_code && row.vip_code) s.vip_code = row.vip_code;
    if (!s.device_id && row.device_id) s.device_id = row.device_id;
    if (!s.mac_address && row.mac_address) s.mac_address = row.mac_address;
    if (row.is_authenticated) s.is_authenticated = true;
    if (!s.country_code && row.country_code) s.country_code = row.country_code;
    if (!s.city && row.city) s.city = row.city;
    if (row.created_at < s.first_seen_at) s.first_seen_at = row.created_at;
    if (row.created_at > s.last_seen_at) s.last_seen_at = row.created_at;
    if (typeof row.duration_ms === "number" && row.duration_ms > s.duration_ms) {
      s.duration_ms = row.duration_ms;
    }
    s.events_count += 1;
    s.actions.add(row.event_name);

    const dKey = dayKey(row.created_at);
    let dEntry = dailyMap.get(dKey);
    if (!dEntry) {
      dEntry = {
        day: dKey,
        events: 0,
        sessions: new Set(),
        downloads: 0,
        refund_clicks: 0,
        playlist_adds: 0,
      };
      dailyMap.set(dKey, dEntry);
    }
    dEntry.events += 1;
    dEntry.sessions.add(row.session_id);

    // KPIs & flags
    if (row.event_name === "app_download_click") {
      totalDownloads += 1;
      dEntry.downloads += 1;
      const target = row.label || "other";
      s.downloads.add(target);
      const existing = downloadCounts.get(target) || { target, count: 0, sessions: new Set() };
      existing.count += 1;
      existing.sessions.add(row.session_id);
      downloadCounts.set(target, existing);
    } else if (row.event_name === "downloader_code_copy" || row.event_name === "downloader_link_copy") {
      const target = row.event_name === "downloader_code_copy" ? "downloader_code" : "downloader_link";
      const existing = downloadCounts.get(target) || { target, count: 0, sessions: new Set() };
      existing.count += 1;
      existing.sessions.add(row.session_id);
      downloadCounts.set(target, existing);
    } else if (row.event_name === "playlist_add") {
      playlistAdds += 1;
      dEntry.playlist_adds += 1;
      s.has_playlist_add = true;
    } else if (row.event_name === "playlist_delete") {
      playlistDeletes += 1;
      s.has_playlist_delete = true;
    } else if (row.event_name === "playlist_form_open") {
      playlistFormOpens += 1;
      s.has_playlist_form_open = true;
    } else if (row.event_name === "playlist_form_error") {
      playlistFormErrors += 1;
      s.has_playlist_form_error = true;
    } else if (row.event_name === "playlist_form_abandon") {
      playlistFormAbandons += 1;
      s.has_playlist_form_abandon = true;
    } else if (row.event_name === "qr_landing") {
      qrLandings += 1;
      s.has_qr_landing = true;
    } else if (row.event_name === "boutique_open" || row.event_name === "boutique_unlock") {
      s.has_boutique_open = true;
    } else if (row.event_name === "catalogue_open") {
      catalogueOpens += 1;
      s.has_catalogue = true;
    } else if (row.event_name === "reviews_view") {
      reviewsViews += 1;
      s.has_reviews = true;
    } else if (row.event_name === "refund_request_click") {
      refundClicks += 1;
      dEntry.refund_clicks += 1;
      s.has_refund_click = true;
    } else if (row.event_name === "checkout_click" || row.event_name === "cart_add") {
      if (row.event_name === "checkout_click") checkoutClicks += 1;
      s.has_checkout = true;
    }

    // Ignore raw heartbeats in topEvents list
    if (row.event_name !== "session_heartbeat" && row.event_name !== "session_end") {
      const tKey = `${row.event_name}::${row.label || ""}`;
      const te = topEventCounts.get(tKey) || {
        event_name: row.event_name,
        category: row.category,
        label: row.label || "",
        count: 0,
        sessions: new Set(),
      };
      te.count += 1;
      te.sessions.add(row.session_id);
      topEventCounts.set(tKey, te);
    }
  }

  const allSessions = Array.from(sessionMap.values());
  const authenticatedSessions = allSessions.filter((s) => s.is_authenticated).length;
  const anonymousSessions = allSessions.length - authenticatedSessions;

  // Fallback duration from timestamps if heartbeat didn't report duration
  const durationsSec = allSessions.map((s) => {
    if (s.duration_ms > 0) return Math.round(s.duration_ms / 1000);
    const diff = Date.parse(s.last_seen_at) - Date.parse(s.first_seen_at);
    return diff > 0 ? Math.min(3600, Math.round(diff / 1000)) : 0;
  });
  const nonZeroDurations = durationsSec.filter((d) => d > 0);
  const avgSessionDurationSec =
    nonZeroDurations.length > 0
      ? Math.round(nonZeroDurations.reduce((a, b) => a + b, 0) / nonZeroDurations.length)
      : 0;

  const totalSess = allSessions.length;
  const funnel = [
    { key: "visited", label: "Visite /vip", count: totalSess },
    {
      key: "authenticated",
      label: "Connectés (VIP)",
      count: authenticatedSessions,
    },
    {
      key: "catalogue",
      label: "Catalogue ouvert",
      count: allSessions.filter((s) => s.has_catalogue).length,
    },
    {
      key: "reviews",
      label: "Avis consultés",
      count: allSessions.filter((s) => s.has_reviews).length,
    },
    {
      key: "download",
      label: "Téléchargement app",
      count: allSessions.filter((s) => s.downloads.size > 0).length,
    },
    {
      key: "qr_landing",
      label: "Arrivée QR code",
      count: allSessions.filter((s) => s.has_qr_landing).length,
    },
    {
      key: "playlist_form_open",
      label: "Formulaire playlist ouvert",
      count: allSessions.filter((s) => s.has_playlist_form_open).length,
    },
    {
      key: "playlist_form_error",
      label: "Erreur ajout playlist",
      count: allSessions.filter((s) => s.has_playlist_form_error).length,
    },
    {
      key: "playlist_add",
      label: "Playlist ajoutée",
      count: allSessions.filter((s) => s.has_playlist_add).length,
    },
    {
      key: "boutique_open",
      label: "Boutique Pass VIP ouverte",
      count: allSessions.filter((s) => s.has_boutique_open).length,
    },
    {
      key: "checkout",
      label: "Panier / Checkout",
      count: allSessions.filter((s) => s.has_checkout).length,
    },
    {
      key: "refund",
      label: "Clic remboursement",
      count: allSessions.filter((s) => s.has_refund_click).length,
    },
  ];

  const downloads = Array.from(downloadCounts.values())
    .map((d) => ({ target: d.target, count: d.count, unique_sessions: d.sessions.size }))
    .sort((a, b) => b.count - a.count);

  const topEvents = Array.from(topEventCounts.values())
    .map((e) => ({
      event_name: e.event_name,
      category: e.category,
      label: e.label,
      count: e.count,
      unique_sessions: e.sessions.size,
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 20);

  const daily = Array.from(dailyMap.values())
    .map((d) => ({
      day: d.day,
      events: d.events,
      sessions: d.sessions.size,
      downloads: d.downloads,
      refund_clicks: d.refund_clicks,
      playlist_adds: d.playlist_adds,
    }))
    .sort((a, b) => a.day.localeCompare(b.day));

  const sessions = allSessions
    .map((s) => {
      const spanSec = Math.max(
        0,
        Math.round((Date.parse(s.last_seen_at) - Date.parse(s.first_seen_at)) / 1000)
      );
      const durationSec = s.duration_ms > 0 ? Math.round(s.duration_ms / 1000) : Math.min(3600, spanSec);
      return {
        session_id: s.session_id,
        vip_code: s.vip_code,
        device_id: s.device_id,
        mac_address: s.mac_address,
        is_authenticated: s.is_authenticated,
        country_code: s.country_code,
        city: s.city,
        first_seen_at: s.first_seen_at,
        last_seen_at: s.last_seen_at,
        duration_sec: durationSec,
        events_count: s.events_count,
        downloads: Array.from(s.downloads),
        has_refund_click: s.has_refund_click,
        has_catalogue: s.has_catalogue,
        has_reviews: s.has_reviews,
        has_playlist_add: s.has_playlist_add,
        has_playlist_delete: s.has_playlist_delete,
        has_checkout: s.has_checkout,
      };
    })
    .sort((a, b) => b.last_seen_at.localeCompare(a.last_seen_at))
    .slice(0, 100);

  const recentEvents = rows
    .filter((r) => r.event_name !== "session_heartbeat")
    .slice(0, 150);

  return NextResponse.json({
    migrationRequired: false,
    range,
    excludeTest,
    excludedTestEvents,
    totalUnfiltered,
    summary: {
      totalEvents: rows.length,
      uniqueSessions: totalSess,
      authenticatedSessions,
      anonymousSessions,
      uniqueVipCodes: uniqueVipCodes.size,
      avgSessionDurationSec,
      totalDownloads,
      playlistAdds,
      playlistDeletes,
      playlistFormOpens,
      playlistFormErrors,
      playlistFormAbandons,
      qrLandings,
      catalogueOpens,
      reviewsViews,
      refundClicks,
      checkoutClicks,
    },
    downloads,
    funnel,
    topEvents,
    daily,
    sessions,
    recentEvents,
  });
}

export async function DELETE(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase non configuré." }, { status: 503 });
  }

  const { searchParams } = new URL(request.url);
  const days = Math.max(7, Math.min(365, Number(searchParams.get("olderThanDays") || 90)));
  const cutoffIso = new Date(Date.now() - days * 24 * 3600_000).toISOString();

  const admin = createSupabaseAdmin();
  const { error, count } = await admin
    .from("vip_analytics_events")
    .delete({ count: "exact" })
    .lt("created_at", cutoffIso);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  return NextResponse.json({ ok: true, deleted: count ?? 0, olderThanDays: days });
}

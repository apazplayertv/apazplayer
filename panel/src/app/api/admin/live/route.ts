import { NextResponse } from "next/server";
import { requirePanelUser } from "@/lib/auth";
import { computeEffectiveLicense } from "@/lib/crypto";
import { extractDeviceContact } from "@/lib/device-contact";
import { detectReviewBot } from "@/lib/review-bot-detector";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import type {
  DeviceActiveSourceType,
  DeviceLiveState,
  DeviceRow,
} from "@/lib/types";
import { deriveDeviceMemberCode } from "@/lib/vip-auth";
import { formatVipPassShort, resolveVipPassMaps } from "@/lib/vip-pass";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_WINDOWS_MIN = new Set([3, 5, 15, 60]);

export interface LiveDeviceEntry {
  id: string;
  mac_address: string;
  member_code: string;
  contact_name: string | null;
  contact_email: string | null;
  platform: string;
  platform_key: string;
  app_version: string;
  device_model: string | null;
  country_code: string | null;
  city: string | null;
  effective_status: string;
  vip_pass_short: string | null;
  playlists_count: number;
  local_sources_count: number;
  local_xtream_count: number;
  local_m3u_count: number;
  has_playlist: boolean;
  live_state: DeviceLiveState | null;
  is_playing: boolean;
  active_source_type: DeviceActiveSourceType | null;
  inferred_source_type: DeviceActiveSourceType | null;
  active_playlist_id: string | null;
  active_playlist_name: string | null;
  online_via: "heartbeat" | "handshake";
  last_active_at: string;
  seconds_ago: number;
  session_duration_sec: number | null;
  handshake_count: number;
  is_review_bot: boolean;
  review_bot_vendor: string | null;
}

function isPlayingState(state: DeviceLiveState | null | undefined): boolean {
  return state === "playing_live" || state === "playing_vod" || state === "playing_series";
}

function getPlatformKey(platform: string | null, appVersion: string | null): string {
  if (/vega/i.test(appVersion || "")) return "vega_os";
  return (platform || "unknown").toLowerCase();
}

function isMissingHeartbeatColumnError(message: string | undefined): boolean {
  return /last_heartbeat_at|live_state|active_source_type|live_session_started_at/i.test(
    message || ""
  );
}

function isMissingActivePlaylistColumnError(message: string | undefined): boolean {
  return /active_playlist_id|active_playlist_name/i.test(message || "");
}

function inferSourceType(row: {
  active_source_type?: DeviceActiveSourceType | null;
  playlists_count: number;
  local_xtream_count: number;
  local_m3u_count: number;
}): DeviceActiveSourceType | null {
  if (row.active_source_type) return row.active_source_type;
  if (row.local_xtream_count > 0) return "xtream";
  if (row.local_m3u_count > 0) return "m3u";
  if (row.playlists_count > 0) return "portal";
  return null;
}

export async function GET(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const url = new URL(request.url);
  const rawWindow = Number.parseInt(url.searchParams.get("window") || "15", 10);
  const windowMinutes = ALLOWED_WINDOWS_MIN.has(rawWindow) ? rawWindow : 15;
  const includeBots = url.searchParams.get("include_bots") === "1";

  const admin = createSupabaseAdmin();
  const now = new Date();
  const nowMs = now.getTime();
  const cutoff24hIso = new Date(nowMs - 24 * 3_600_000).toISOString();

  const fullSelect =
    "id, app_id, mac_address, member_code, platform, app_version, country_code, city, last_ip, device_model, handshake_count, local_sources_count, local_xtream_count, local_m3u_count, status, trial_starts_at, trial_ends_at, license_activated_at, license_expires_at, note, contact_name, contact_email, last_seen_at, last_heartbeat_at, live_state, active_source_type, active_playlist_id, active_playlist_name, live_session_started_at, created_at";

  const heartbeatOnlySelect =
    "id, app_id, mac_address, member_code, platform, app_version, country_code, city, last_ip, device_model, handshake_count, local_sources_count, local_xtream_count, local_m3u_count, status, trial_starts_at, trial_ends_at, license_activated_at, license_expires_at, note, contact_name, contact_email, last_seen_at, last_heartbeat_at, live_state, active_source_type, live_session_started_at, created_at";

  const fallbackSelect =
    "id, app_id, mac_address, member_code, platform, app_version, country_code, city, last_ip, device_model, handshake_count, local_sources_count, local_xtream_count, local_m3u_count, status, trial_starts_at, trial_ends_at, license_activated_at, license_expires_at, note, contact_name, contact_email, last_seen_at, created_at";

  const [devicesRes, auditsRes, paymentsRes] = await Promise.all([
    admin
      .from("devices")
      .select(fullSelect)
      .gte("last_seen_at", cutoff24hIso)
      .order("last_seen_at", { ascending: false })
      .limit(400),
    admin
      .from("audit_logs")
      .select("action, target_id, metadata, created_at")
      .in("action", ["vip.stripe_paid", "boutique.order_paid", "admin.device.set_vip_pass"])
      .order("created_at", { ascending: false })
      .limit(500),
    admin
      .from("payments")
      .select("id, provider, status, device_id, customer_email, metadata, created_at, completed_at")
      .eq("status", "completed")
      .order("created_at", { ascending: false })
      .limit(300),
  ]);

  let heartbeatEnabled = true;
  let rows = ((devicesRes.data || []) as unknown) as Array<Record<string, unknown>>;

  if (devicesRes.error) {
    if (isMissingActivePlaylistColumnError(devicesRes.error.message)) {
      const retry = await admin
        .from("devices")
        .select(heartbeatOnlySelect)
        .gte("last_seen_at", cutoff24hIso)
        .order("last_seen_at", { ascending: false })
        .limit(400);
      rows = ((retry.data || []) as unknown) as Array<Record<string, unknown>>;
    } else if (isMissingHeartbeatColumnError(devicesRes.error.message)) {
      heartbeatEnabled = false;
      const retry = await admin
        .from("devices")
        .select(fallbackSelect)
        .gte("last_seen_at", cutoff24hIso)
        .order("last_seen_at", { ascending: false })
        .limit(400);
      rows = ((retry.data || []) as unknown) as Array<Record<string, unknown>>;
    } else if (/member_code|contact_/i.test(devicesRes.error.message || "")) {
      heartbeatEnabled = false;
      const minimalSelect =
        "id, app_id, mac_address, platform, app_version, country_code, city, last_ip, device_model, handshake_count, local_sources_count, local_xtream_count, local_m3u_count, status, trial_starts_at, trial_ends_at, license_activated_at, license_expires_at, note, last_seen_at, created_at";
      const retry = await admin
        .from("devices")
        .select(minimalSelect)
        .gte("last_seen_at", cutoff24hIso)
        .order("last_seen_at", { ascending: false })
        .limit(400);
      rows = ((retry.data || []) as unknown) as Array<Record<string, unknown>>;
    } else {
      return NextResponse.json(
        { error: "Impossible de charger la présence en direct." },
        { status: 500 }
      );
    }
  }

  // Count portal playlists for loaded devices
  const playlistCounts = new Map<string, number>();
  const deviceIds = rows.map((r) => String(r.id || "")).filter(Boolean);
  if (deviceIds.length > 0) {
    const chunkSize = 150;
    const chunks: string[][] = [];
    for (let i = 0; i < deviceIds.length; i += chunkSize) {
      chunks.push(deviceIds.slice(i, i + chunkSize));
    }
    const results = await Promise.all(
      chunks.map((ids) => admin.from("device_playlists").select("device_id").in("device_id", ids))
    );
    for (const res of results) {
      for (const p of res.data || []) {
        const id = String(p.device_id);
        playlistCounts.set(id, (playlistCounts.get(id) || 0) + 1);
      }
    }
  }

  const vipPassMaps = resolveVipPassMaps({
    audits: auditsRes.data || [],
    payments: paymentsRes.data || [],
    nowMs,
  });

  const windowMs = windowMinutes * 60_000;
  const min15Ms = 15 * 60_000;
  const min60Ms = 60 * 60_000;

  let online5m = 0;
  let online15m = 0;
  let online1h = 0;
  let online24h = 0;
  let botsFiltered = 0;

  // Build 24 hourly buckets (oldest -> current hour)
  const currentHourFloorMs = Math.floor(nowMs / 3_600_000) * 3_600_000;
  const hourly24h: Array<{ iso_hour: string; label: string; count: number; with_playlist: number }> = [];
  for (let i = 23; i >= 0; i--) {
    const bucketMs = currentHourFloorMs - i * 3_600_000;
    const dt = new Date(bucketMs);
    hourly24h.push({
      iso_hour: dt.toISOString(),
      label: `${String(dt.getUTCHours()).padStart(2, "0")}h`,
      count: 0,
      with_playlist: 0,
    });
  }

  const liveDevices: LiveDeviceEntry[] = [];
  const byPlatform: Record<string, number> = {};
  const byCountry: Record<string, number> = {};
  const bySource: Record<string, number> = {
    xtream: 0,
    m3u: 0,
    portal: 0,
    none: 0,
  };
  const byState: Record<string, number> = {
    playing_live: 0,
    playing_vod: 0,
    playing_series: 0,
    browsing: 0,
    idle: 0,
    active: 0,
  };

  for (const raw of rows) {
    const id = String(raw.id || "");
    const mac = String(raw.mac_address || "").trim().toUpperCase();
    const lastSeenAt = typeof raw.last_seen_at === "string" ? raw.last_seen_at : "";
    const lastHeartbeatAt =
      typeof raw.last_heartbeat_at === "string" ? raw.last_heartbeat_at : null;

    const seenMs = lastSeenAt ? Date.parse(lastSeenAt) : 0;
    const hbMs = lastHeartbeatAt ? Date.parse(lastHeartbeatAt) : 0;
    const useHb = Number.isFinite(hbMs) && hbMs > 0 && hbMs >= seenMs - 5_000;
    const lastActiveMs = useHb ? hbMs : seenMs;
    const lastActiveAt = useHb && lastHeartbeatAt ? lastHeartbeatAt : lastSeenAt;

    if (!Number.isFinite(lastActiveMs) || lastActiveMs <= 0) continue;
    const ageMs = Math.max(0, nowMs - lastActiveMs);

    const playlistsCount = playlistCounts.get(id) || 0;
    const localSourcesCount = Number(raw.local_sources_count || 0);
    const localXtreamCount = Number(raw.local_xtream_count || 0);
    const localM3uCount = Number(raw.local_m3u_count || 0);
    const hasPlaylist = Math.max(playlistsCount, localSourcesCount) > 0;

    const effective = computeEffectiveLicense(
      {
        status: raw.status as DeviceRow["status"],
        trial_ends_at: String(raw.trial_ends_at || ""),
        license_expires_at:
          typeof raw.license_expires_at === "string" ? raw.license_expires_at : null,
      },
      now
    );

    const botCheck = detectReviewBot({
      last_ip: typeof raw.last_ip === "string" ? raw.last_ip : null,
      city: typeof raw.city === "string" ? raw.city : null,
      country_code: typeof raw.country_code === "string" ? raw.country_code : null,
      effective_status: effective.status,
      local_sources_count: localSourcesCount,
      playlists_count: playlistsCount,
    });

    if (botCheck.isReviewBot && !includeBots) {
      if (ageMs <= windowMs) botsFiltered += 1;
      continue;
    }

    if (ageMs <= 5 * 60_000) online5m += 1;
    if (ageMs <= min15Ms) online15m += 1;
    if (ageMs <= min60Ms) online1h += 1;
    online24h += 1;

    const bucketIndex = 23 - Math.floor((currentHourFloorMs + 3_600_000 - lastActiveMs) / 3_600_000);
    if (bucketIndex >= 0 && bucketIndex < 24) {
      hourly24h[bucketIndex].count += 1;
      if (hasPlaylist) hourly24h[bucketIndex].with_playlist += 1;
    }

    if (ageMs > windowMs) continue;

    const liveState = (typeof raw.live_state === "string"
      ? raw.live_state
      : null) as DeviceLiveState | null;
    const activeSourceType = (typeof raw.active_source_type === "string"
      ? raw.active_source_type
      : null) as DeviceActiveSourceType | null;
    const inferredSource = inferSourceType({
      active_source_type: activeSourceType,
      playlists_count: playlistsCount,
      local_xtream_count: localXtreamCount,
      local_m3u_count: localM3uCount,
    });

    const parsedContact = extractDeviceContact(raw);
    const contactName = parsedContact.name || null;
    const contactEmail = parsedContact.email || null;

    const vipInfo = vipPassMaps.byDeviceId.get(id) || vipPassMaps.byMac.get(mac) || null;
    const sessionStartRaw =
      typeof raw.live_session_started_at === "string" ? raw.live_session_started_at : null;
    const sessionStartMs = sessionStartRaw ? Date.parse(sessionStartRaw) : 0;
    const sessionDurationSec =
      useHb &&
      Number.isFinite(sessionStartMs) &&
      sessionStartMs > 0 &&
      lastActiveMs >= sessionStartMs
        ? Math.round((lastActiveMs - sessionStartMs) / 1000)
        : null;

    const platform = typeof raw.platform === "string" ? raw.platform : "unknown";
    const appVersion = typeof raw.app_version === "string" ? raw.app_version : "";
    const platformKey = getPlatformKey(platform, appVersion);
    const countryCode =
      typeof raw.country_code === "string" && raw.country_code.trim()
        ? raw.country_code.trim().toUpperCase()
        : "XX";

    const entry: LiveDeviceEntry = {
      id,
      mac_address: mac,
      member_code:
        (typeof raw.member_code === "string" && raw.member_code.trim()) ||
        deriveDeviceMemberCode(mac),
      contact_name: contactName,
      contact_email: contactEmail,
      platform,
      platform_key: platformKey,
      app_version: appVersion,
      device_model: typeof raw.device_model === "string" ? raw.device_model : null,
      country_code: countryCode === "XX" ? null : countryCode,
      city: typeof raw.city === "string" ? raw.city : null,
      effective_status: effective.status,
      vip_pass_short: vipInfo ? formatVipPassShort(vipInfo.plan) : null,
      playlists_count: playlistsCount,
      local_sources_count: localSourcesCount,
      local_xtream_count: localXtreamCount,
      local_m3u_count: localM3uCount,
      has_playlist: hasPlaylist,
      live_state: liveState,
      is_playing: isPlayingState(liveState),
      active_source_type: activeSourceType,
      inferred_source_type: inferredSource,
      active_playlist_id:
        typeof raw.active_playlist_id === "string" && raw.active_playlist_id.trim()
          ? raw.active_playlist_id.trim()
          : null,
      active_playlist_name:
        typeof raw.active_playlist_name === "string" && raw.active_playlist_name.trim()
          ? raw.active_playlist_name.trim()
          : null,
      online_via: useHb && lastHeartbeatAt ? "heartbeat" : "handshake",
      last_active_at: lastActiveAt,
      seconds_ago: Math.round(ageMs / 1000),
      session_duration_sec: sessionDurationSec,
      handshake_count: Number(raw.handshake_count || 1),
      is_review_bot: botCheck.isReviewBot,
      review_bot_vendor: botCheck.vendor,
    };

    liveDevices.push(entry);

    byPlatform[platformKey] = (byPlatform[platformKey] || 0) + 1;
    byCountry[countryCode] = (byCountry[countryCode] || 0) + 1;
    if (inferredSource === "xtream") bySource.xtream += 1;
    else if (inferredSource === "m3u") bySource.m3u += 1;
    else if (inferredSource === "portal") bySource.portal += 1;
    else bySource.none += 1;

    if (liveState && liveState in byState) {
      byState[liveState] += 1;
    } else {
      byState.active += 1;
    }
  }

  // Sort: currently playing first, then most recently active
  liveDevices.sort((a, b) => {
    if (a.is_playing !== b.is_playing) return a.is_playing ? -1 : 1;
    return a.seconds_ago - b.seconds_ago;
  });

  const playingNow = liveDevices.filter((d) => d.is_playing).length;
  const withPlaylistNow = liveDevices.filter((d) => d.has_playlist).length;
  const heartbeatClients = liveDevices.filter((d) => d.online_via === "heartbeat").length;

  let peakHour = hourly24h[0] || { label: "00h", count: 0 };
  for (const h of hourly24h) {
    if (h.count > peakHour.count) peakHour = h;
  }

  return NextResponse.json({
    server_time: now.toISOString(),
    window_minutes: windowMinutes,
    heartbeat_enabled: heartbeatEnabled,
    summary: {
      live_now: liveDevices.length,
      playing_now: playingNow,
      with_playlist_now: withPlaylistNow,
      heartbeat_clients: heartbeatClients,
      online_5m: online5m,
      online_15m: online15m,
      online_1h: online1h,
      online_24h: online24h,
      bots_filtered: botsFiltered,
      peak_24h_count: peakHour.count,
      peak_24h_label: peakHour.label,
    },
    hourly_24h: hourly24h,
    by_platform: byPlatform,
    by_country: byCountry,
    by_source: bySource,
    by_state: byState,
    devices: liveDevices,
  });
}

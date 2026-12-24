import { NextResponse } from "next/server";
import { z } from "zod";
import {
  computeEffectiveLicense,
  normalizeMac,
  verifySecret,
  verifyToken,
} from "@/lib/crypto";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import type { DeviceRow } from "@/lib/types";

export const runtime = "nodejs";

const SESSION_GAP_RESET_MS = 5 * 60_000;
const RECOMMENDED_INTERVAL_SEC = 60;

const HeartbeatSchema = z
  .object({
    state: z
      .enum(["idle", "browsing", "playing_live", "playing_vod", "playing_series"])
      .optional(),
    source_type: z.enum(["xtream", "m3u", "portal"]).nullable().optional(),
    platform: z
      .enum([
        "windows",
        "macos",
        "android",
        "android_tv",
        "ps5",
        "tizen",
        "webos",
        "ios",
        "unknown",
      ])
      .optional(),
    app_version: z.string().max(32).optional(),
    local_sources_count: z.number().int().min(0).max(500).optional(),
    local_xtream_count: z.number().int().min(0).max(500).optional(),
    local_m3u_count: z.number().int().min(0).max(500).optional(),
  })
  .optional();

function isMissingHeartbeatColumnError(message: string | undefined): boolean {
  return /last_heartbeat_at|live_state|active_source_type|live_session_started_at/i.test(
    message || ""
  );
}

/**
 * Lightweight foreground heartbeat endpoint for player apps.
 * Stores strictly technical state (no stream URLs, credentials, or content titles).
 */
export async function POST(request: Request) {
  const ip = getClientIp(request);
  const admin = createSupabaseAdmin();
  let device: DeviceRow | null = null;

  const authHeader = request.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const claims = verifyToken(authHeader.slice(7).trim());
    if (claims && claims.kind === "device") {
      const { data } = await admin
        .from("devices")
        .select("*")
        .eq("id", claims.sub)
        .eq("mac_address", claims.mac)
        .maybeSingle();
      if (data) device = data as DeviceRow;
    }
  }

  // Fallback auth via MAC + Device Key (useful on TV / PS5 clients)
  if (!device) {
    const mac = request.headers.get("x-device-mac");
    const key = request.headers.get("x-device-key");
    if (mac && key) {
      const normMac = normalizeMac(mac);
      const rlKey = checkRateLimit(`heartbeat_key:${ip}:${normMac}`, 12, 60_000);
      if (!rlKey.allowed) {
        return NextResponse.json(
          { error: "Trop de requêtes heartbeat." },
          { status: 429, headers: { "Retry-After": String(rlKey.retryAfterSec) } }
        );
      }
      const { data } = await admin
        .from("devices")
        .select("*")
        .eq("mac_address", normMac)
        .maybeSingle();
      if (data && verifySecret(key, data.device_key_hash)) {
        device = data as DeviceRow;
      }
    }
  }

  if (!device) {
    return NextResponse.json(
      { error: "Appareil non authentifié." },
      { status: 401 }
    );
  }

  const rl = checkRateLimit(`heartbeat:${device.id}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Trop de requêtes heartbeat." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  let body: z.infer<typeof HeartbeatSchema> = undefined;
  const contentType = request.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    try {
      const raw = await request.json();
      body = HeartbeatSchema.parse(raw);
    } catch {
      return NextResponse.json(
        { error: "Payload heartbeat invalide." },
        { status: 400 }
      );
    }
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const nowMs = now.getTime();

  const baseUpdates: Record<string, unknown> = {
    last_seen_at: nowIso,
    last_ip: ip,
  };

  if (body?.platform && body.platform !== "unknown") {
    baseUpdates.platform = body.platform;
  }
  if (body?.app_version) {
    baseUpdates.app_version = body.app_version;
  }
  if (
    body?.local_sources_count !== undefined ||
    body?.local_xtream_count !== undefined ||
    body?.local_m3u_count !== undefined
  ) {
    const xtream = body.local_xtream_count ?? device.local_xtream_count ?? 0;
    const m3u = body.local_m3u_count ?? device.local_m3u_count ?? 0;
    const total =
      body.local_sources_count !== undefined
        ? Math.max(body.local_sources_count, xtream + m3u)
        : xtream + m3u;
    baseUpdates.local_sources_count = total;
    if (body.local_xtream_count !== undefined) baseUpdates.local_xtream_count = xtream;
    if (body.local_m3u_count !== undefined) baseUpdates.local_m3u_count = m3u;
  }

  const prevHbIso = device.last_heartbeat_at || device.last_seen_at || null;
  const prevHbMs = prevHbIso ? Date.parse(prevHbIso) : 0;
  const isSameSession =
    Number.isFinite(prevHbMs) && prevHbMs > 0 && nowMs - prevHbMs <= SESSION_GAP_RESET_MS;

  const sessionStartedAt =
    isSameSession && device.live_session_started_at
      ? device.live_session_started_at
      : nowIso;

  const liveUpdates: Record<string, unknown> = {
    ...baseUpdates,
    last_heartbeat_at: nowIso,
    live_state: body?.state ?? device.live_state ?? "browsing",
    active_source_type:
      body?.source_type !== undefined
        ? body.source_type
        : device.active_source_type ?? null,
    live_session_started_at: sessionStartedAt,
  };

  let mode: "heartbeat" | "fallback_last_seen" = "heartbeat";
  const { error: updateErr } = await admin
    .from("devices")
    .update(liveUpdates)
    .eq("id", device.id);

  if (updateErr) {
    if (isMissingHeartbeatColumnError(updateErr.message)) {
      // Migration 026 not yet applied — fall back cleanly to last_seen_at
      mode = "fallback_last_seen";
      await admin.from("devices").update(baseUpdates).eq("id", device.id);
    } else {
      return NextResponse.json(
        { error: "Impossible d'enregistrer le heartbeat." },
        { status: 500 }
      );
    }
  }

  const effective = computeEffectiveLicense(device, now);

  return NextResponse.json({
    ok: true,
    mode,
    server_time: nowIso,
    next_interval_sec: RECOMMENDED_INTERVAL_SEC,
    status: effective.status,
    usable: effective.usable,
  });
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccountLinkForDevice } from "@/lib/account-sync";
import { normalizeMac, verifySecret, verifyToken } from "@/lib/crypto";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import type { DeviceRow } from "@/lib/types";

export const runtime = "nodejs";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, x-device-mac, x-device-key, Accept",
  "Access-Control-Max-Age": "86400",
};

function jsonCors(body: unknown, init?: { status?: number }) {
  return NextResponse.json(body, {
    status: init?.status ?? 200,
    headers: CORS_HEADERS,
  });
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

const PositionEntrySchema = z.object({
  position: z.number().finite().min(0).max(86_400 * 7),
  duration: z.number().finite().min(0).max(86_400 * 7).optional(),
  updated_at: z.number().finite().min(0),
});

const PushLibrarySchema = z.object({
  my_list: z.array(z.record(z.string(), z.unknown())).max(100).optional(),
  live_favorites: z
    .array(z.union([z.string().max(120), z.record(z.string(), z.unknown())]))
    .max(200)
    .optional(),
  watch_history: z.array(z.record(z.string(), z.unknown())).max(100).optional(),
  resume_positions: z.record(z.string().max(180), PositionEntrySchema).optional(),
  series_progress: z
    .record(
      z.string().max(180),
      z.object({
        data: z.unknown(),
        updated_at: z.number().finite().min(0),
      })
    )
    .optional(),
});

interface LibraryStateRow {
  account_id: string;
  my_list: Array<Record<string, unknown>>;
  live_favorites: Array<string | Record<string, unknown>>;
  watch_history: Array<Record<string, unknown>>;
  resume_positions: Record<string, { position: number; duration?: number; updated_at: number }>;
  series_progress: Record<string, { data: unknown; updated_at: number }>;
  version: number;
  updated_at: string;
}

async function authenticateDevice(
  request: Request,
  admin: ReturnType<typeof createSupabaseAdmin>
): Promise<DeviceRow | null> {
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
      if (data) return data as DeviceRow;
    }
  }

  const mac = request.headers.get("x-device-mac");
  const key = request.headers.get("x-device-key");
  if (mac && key) {
    const { data } = await admin
      .from("devices")
      .select("*")
      .eq("mac_address", normalizeMac(mac))
      .maybeSingle();
    if (data && verifySecret(key, data.device_key_hash)) {
      return data as DeviceRow;
    }
  }

  return null;
}

function itemKey(item: Record<string, unknown>): string {
  const s = String(item.source || "");
  const k = String(item.kind || "");
  const i = String(item.id || "");
  const e = String(item.episode || "");
  return e ? `${s}:${k}:${i}:${e}` : `${s}:${k}:${i}`;
}

function itemTimestamp(item: Record<string, unknown>): number {
  const raw =
    item.updatedAt ??
    item.updated_at ??
    item.watchedAt ??
    item.watched_at ??
    item.at ??
    0;
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  if (typeof raw === "string") {
    const parsed = Date.parse(raw);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

function favoriteKey(entry: string | Record<string, unknown>): string | null {
  if (typeof entry === "string") {
    const trimmed = entry.trim();
    if (!trimmed || trimmed === "[object Object]") return null;
    return `str:${trimmed}`;
  }
  if (entry && typeof entry === "object") {
    const id = String(entry.id || "").trim();
    if (!id) return null;
    const source = String(entry.source || "").trim();
    return source ? `obj:${source}:${id}` : `obj:${id}`;
  }
  return null;
}

function mergeLiveFavorites(
  existing: Array<string | Record<string, unknown>>,
  incoming: Array<string | Record<string, unknown>>,
  limit: number
): Array<string | Record<string, unknown>> {
  const map = new Map<string, string | Record<string, unknown>>();
  for (const entry of existing) {
    const key = favoriteKey(entry);
    if (key) map.set(key, entry);
  }
  for (const entry of incoming) {
    const key = favoriteKey(entry);
    if (!key) continue;
    if (!map.has(key) || typeof entry === "object") {
      map.set(key, entry);
    }
  }
  return Array.from(map.values()).slice(0, limit);
}

function mergeArrayByKey(
  existing: Array<Record<string, unknown>>,
  incoming: Array<Record<string, unknown>>,
  limit: number,
  sortByTime: boolean
): Array<Record<string, unknown>> {
  const map = new Map<string, Record<string, unknown>>();
  for (const item of existing) {
    const key = itemKey(item);
    if (key !== "::") map.set(key, item);
  }
  for (const item of incoming) {
    const key = itemKey(item);
    if (key === "::") continue;
    const prev = map.get(key);
    if (!prev || itemTimestamp(item) >= itemTimestamp(prev)) {
      map.set(key, prev ? { ...prev, ...item } : item);
    }
  }
  const merged = Array.from(map.values());
  if (sortByTime) {
    merged.sort((a, b) => itemTimestamp(b) - itemTimestamp(a));
  }
  return merged.slice(0, limit);
}

/**
 * GET /api/v1/device/library
 * Returns merged cloud library state (Continue Watching, Favorites, Recents)
 * when the device is linked to an apaz_accounts group with sync_enabled = true.
 */
export async function GET(request: Request) {
  const admin = createSupabaseAdmin();
  const device = await authenticateDevice(request, admin);
  if (!device) {
    return jsonCors({ error: "Appareil non authentifié." }, { status: 401 });
  }

  const link = await getAccountLinkForDevice(admin, device.id);
  if (!link || !link.sync_enabled) {
    return jsonCors({ synced: false });
  }

  const { data, error } = await admin
    .from("account_library_state")
    .select("*")
    .eq("account_id", link.account_id)
    .maybeSingle();

  if (error) {
    if (error.code === "42P01" || error.code === "PGRST205") {
      return jsonCors({ synced: false });
    }
    return jsonCors({ error: "Erreur lecture bibliothèque." }, { status: 500 });
  }

  const row = data as LibraryStateRow | null;
  if (!row) {
    return jsonCors({
      synced: true,
      version: 0,
      my_list: [],
      live_favorites: [],
      watch_history: [],
      resume_positions: {},
      series_progress: {},
      updated_at: null,
    });
  }

  return jsonCors({
    synced: true,
    version: row.version || 1,
    my_list: Array.isArray(row.my_list) ? row.my_list : [],
    live_favorites: Array.isArray(row.live_favorites) ? row.live_favorites : [],
    watch_history: Array.isArray(row.watch_history) ? row.watch_history : [],
    resume_positions: row.resume_positions || {},
    series_progress: row.series_progress || {},
    updated_at: row.updated_at,
  });
}

/**
 * POST /api/v1/device/library
 * Non-destructive merge of device library state into the shared account.
 */
export async function POST(request: Request) {
  const admin = createSupabaseAdmin();
  const device = await authenticateDevice(request, admin);
  if (!device) {
    return jsonCors({ error: "Appareil non authentifié." }, { status: 401 });
  }

  const link = await getAccountLinkForDevice(admin, device.id);
  if (!link || !link.sync_enabled) {
    return jsonCors({ synced: false });
  }

  let body: z.infer<typeof PushLibrarySchema>;
  try {
    body = PushLibrarySchema.parse(await request.json());
  } catch {
    return jsonCors({ error: "Payload bibliothèque invalide." }, { status: 400 });
  }

  const { data: existingData, error: readErr } = await admin
    .from("account_library_state")
    .select("*")
    .eq("account_id", link.account_id)
    .maybeSingle();

  if (readErr) {
    if (readErr.code === "42P01" || readErr.code === "PGRST205") {
      return jsonCors({ synced: false });
    }
    return jsonCors({ error: "Erreur lecture bibliothèque." }, { status: 500 });
  }

  const prev = existingData as LibraryStateRow | null;

  const myList = body.my_list
    ? mergeArrayByKey(
        Array.isArray(prev?.my_list) ? prev.my_list : [],
        body.my_list,
        100,
        false
      )
    : Array.isArray(prev?.my_list)
      ? prev.my_list
      : [];

  const liveFavorites = body.live_favorites
    ? mergeLiveFavorites(
        Array.isArray(prev?.live_favorites) ? prev.live_favorites : [],
        body.live_favorites,
        200
      )
    : mergeLiveFavorites(Array.isArray(prev?.live_favorites) ? prev.live_favorites : [], [], 200);

  const watchHistory = body.watch_history
    ? mergeArrayByKey(
        Array.isArray(prev?.watch_history) ? prev.watch_history : [],
        body.watch_history,
        50,
        true
      )
    : Array.isArray(prev?.watch_history)
      ? prev.watch_history
      : [];

  // Last-write-wins per resume key
  const resumePositions: Record<string, { position: number; duration?: number; updated_at: number }> = {
    ...(prev?.resume_positions || {}),
  };
  if (body.resume_positions) {
    for (const [k, entry] of Object.entries(body.resume_positions)) {
      const cur = resumePositions[k];
      if (!cur || entry.updated_at >= cur.updated_at) {
        resumePositions[k] = entry;
      }
    }
  }
  // Keep at most 300 most recent resume entries
  const trimmedResume = Object.fromEntries(
    Object.entries(resumePositions)
      .sort((a, b) => (b[1].updated_at || 0) - (a[1].updated_at || 0))
      .slice(0, 300)
  );

  // Last-write-wins per series progress key
  const seriesProgress: Record<string, { data?: unknown; updated_at: number }> = {
    ...(prev?.series_progress || {}),
  };
  if (body.series_progress) {
    for (const [k, entry] of Object.entries(body.series_progress)) {
      const cur = seriesProgress[k];
      if (!cur || entry.updated_at >= cur.updated_at) {
        seriesProgress[k] = entry;
      }
    }
  }
  const trimmedSeries = Object.fromEntries(
    Object.entries(seriesProgress)
      .sort((a, b) => (b[1].updated_at || 0) - (a[1].updated_at || 0))
      .slice(0, 150)
  );

  const nextVersion = Number(prev?.version || 0) + 1;
  const nowIso = new Date().toISOString();

  const { error: upsertErr } = await admin.from("account_library_state").upsert({
    account_id: link.account_id,
    my_list: myList,
    live_favorites: liveFavorites,
    watch_history: watchHistory,
    resume_positions: trimmedResume,
    series_progress: trimmedSeries,
    version: nextVersion,
    updated_at: nowIso,
  });

  if (upsertErr) {
    return jsonCors({ error: "Impossible de sauvegarder la bibliothèque." }, { status: 500 });
  }

  return jsonCors({
    synced: true,
    version: nextVersion,
    my_list: myList,
    live_favorites: liveFavorites,
    watch_history: watchHistory,
    resume_positions: trimmedResume,
    series_progress: trimmedSeries,
    updated_at: nowIso,
  });
}

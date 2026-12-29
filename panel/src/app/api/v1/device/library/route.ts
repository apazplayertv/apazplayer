import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccountLinkForDevice } from "@/lib/account-sync";
import { normalizeMac, verifySecret, verifyToken } from "@/lib/crypto";
import {
  isPrincipalProfile,
  parseProfilesState,
  readProfileSlice,
  sanitizeProfileId,
} from "@/lib/family-profiles";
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
  profile: z.string().max(40).optional(),
  my_list: z.array(z.record(z.string(), z.unknown())).max(100).optional(),
  removed_my_list_keys: z.array(z.string().max(220)).max(100).optional(),
  live_favorites: z
    .array(z.union([z.string().max(120), z.record(z.string(), z.unknown())]))
    .max(200)
    .optional(),
  removed_live_favorite_keys: z.array(z.string().max(220)).max(100).optional(),
  watch_history: z.array(z.record(z.string(), z.unknown())).max(100).optional(),
  removed_history_keys: z.array(z.string().max(220)).max(100).optional(),
  resume_positions: z.record(z.string().max(180), PositionEntrySchema).optional(),
  removed_resume_keys: z.array(z.string().max(180)).max(100).optional(),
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
  profiles_state?: unknown;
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

function favTimestamp(entry: string | Record<string, unknown> | undefined): number {
  if (!entry || typeof entry !== "object") return 0;
  return itemTimestamp(entry);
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
    const prev = map.get(key);
    if (!prev) {
      map.set(key, entry);
      continue;
    }
    const prevDeleted = typeof prev === "object" && Boolean(prev.deleted);
    const nextDeleted = typeof entry === "object" && Boolean(entry.deleted);
    const prevTs = favTimestamp(prev);
    const nextTs = favTimestamp(entry);
    if (nextDeleted && !prevDeleted && nextTs >= prevTs) {
      map.set(key, entry);
    } else if (prevDeleted && !nextDeleted) {
      if (nextTs > prevTs) {
        map.set(key, typeof entry === "object" ? { ...entry, deleted: false } : entry);
      }
    } else if (nextTs >= prevTs && (typeof entry === "object" || typeof prev !== "object")) {
      map.set(key, entry);
    }
  }
  const all = Array.from(map.values());
  const active = all.filter((e) => !(typeof e === "object" && e.deleted)).slice(0, limit);
  const tombstones = all.filter((e) => typeof e === "object" && Boolean(e.deleted)).slice(0, 100);
  return [...active, ...tombstones];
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
    if (!prev) {
      map.set(key, item);
      continue;
    }
    const prevTs = itemTimestamp(prev);
    const nextTs = itemTimestamp(item);
    const prevDeleted = Boolean(prev.deleted);
    const nextDeleted = Boolean(item.deleted);
    if (nextDeleted && !prevDeleted && nextTs >= prevTs) {
      map.set(key, {
        ...prev,
        ...item,
        completed: true,
        deleted: true,
        position: 0,
      });
    } else if (prevDeleted && !nextDeleted) {
      // Resurrect a deleted resume item on a newer playback event, or same-second active playback (>0s)
      if (nextTs > prevTs || (nextTs >= prevTs && Number(item.position) > 0)) {
        map.set(key, { ...prev, ...item, deleted: false });
      }
    } else if (nextTs >= prevTs) {
      map.set(key, { ...prev, ...item });
    }
  }
  const merged = Array.from(map.values());
  if (sortByTime) {
    merged.sort((a, b) => itemTimestamp(b) - itemTimestamp(a));
  }
  // Keep tombstones up to limit without letting them crowd out active items
  const active = merged.filter((x) => !x.deleted).slice(0, limit);
  const tombstones = merged.filter((x) => Boolean(x.deleted)).slice(0, 50);
  return [...active, ...tombstones];
}

function filterDeletedPositions(
  watchHistory: Array<Record<string, unknown>>,
  resumePositions: Record<string, { position: number; duration?: number; updated_at: number }>
) {
  const deletedPrefixes = new Set<string>();
  for (const item of watchHistory) {
    if (!item || !item.deleted) continue;
    const s = String(item.source || "");
    const k = String(item.kind || "");
    const id = String(item.id || "");
    if (s && k && id) deletedPrefixes.add(`apaz-position:${s}:${k}:${id}:`);
  }
  if (deletedPrefixes.size === 0) return resumePositions;
  const out: Record<string, { position: number; duration?: number; updated_at: number }> = {};
  for (const [key, val] of Object.entries(resumePositions)) {
    let blocked = false;
    for (const p of deletedPrefixes) {
      if (key.startsWith(p)) {
        blocked = true;
        break;
      }
    }
    if (!blocked) out[key] = val;
  }
  return out;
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

  const url = new URL(request.url);
  const rawProfileParam = url.searchParams.get("profile");
  const requestedProfile = sanitizeProfileId(rawProfileParam);
  const includeProfiles =
    url.searchParams.get("include_profiles") === "1" || rawProfileParam !== null;
  const isSecondary = !isPrincipalProfile(requestedProfile);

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
  const parsedProfiles = includeProfiles ? parseProfilesState(row?.profiles_state) : null;

  if (isSecondary) {
    const slice = readProfileSlice(row?.profiles_state, requestedProfile);
    return jsonCors({
      synced: true,
      profile: requestedProfile,
      profiles: parsedProfiles?.profiles || [],
      version: slice.version,
      my_list: slice.my_list,
      live_favorites: slice.live_favorites,
      watch_history: slice.watch_history,
      resume_positions: filterDeletedPositions(slice.watch_history, slice.resume_positions),
      series_progress: slice.series_progress,
      updated_at: slice.updated_at,
    });
  }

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
      ...(includeProfiles ? { profile: "principal", profiles: parsedProfiles?.profiles || [] } : {}),
    });
  }

  const principalHistory = Array.isArray(row.watch_history) ? row.watch_history : [];
  return jsonCors({
    synced: true,
    version: row.version || 1,
    my_list: Array.isArray(row.my_list) ? row.my_list : [],
    live_favorites: Array.isArray(row.live_favorites) ? row.live_favorites : [],
    watch_history: principalHistory,
    resume_positions: filterDeletedPositions(principalHistory, row.resume_positions || {}),
    series_progress: row.series_progress || {},
    updated_at: row.updated_at,
    ...(includeProfiles ? { profile: "principal", profiles: parsedProfiles?.profiles || [] } : {}),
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
  const url = new URL(request.url);
  const rawProfile = body.profile ?? url.searchParams.get("profile");
  const requestedProfile = sanitizeProfileId(rawProfile);
  const isSecondary = !isPrincipalProfile(requestedProfile);
  const parsedProfiles = parseProfilesState(prev?.profiles_state);
  const activeBase = isSecondary
    ? readProfileSlice(prev?.profiles_state, requestedProfile)
    : {
        my_list: Array.isArray(prev?.my_list) ? prev.my_list : [],
        live_favorites: Array.isArray(prev?.live_favorites) ? prev.live_favorites : [],
        watch_history: Array.isArray(prev?.watch_history) ? prev.watch_history : [],
        resume_positions: prev?.resume_positions || {},
        series_progress: prev?.series_progress || {},
        version: Number(prev?.version || 0),
        updated_at: prev?.updated_at || null,
      };

  const nowMs = Date.now();
  const removedMyListKeys = new Set(body.removed_my_list_keys || []);
  const incomingMyList = (body.my_list || []).map((item) => {
    const k = itemKey(item);
    if (k !== "::" && (removedMyListKeys.has(k) || Boolean(item.deleted))) {
      return { ...item, deleted: true, at: Math.max(itemTimestamp(item), nowMs) };
    }
    return item;
  });
  for (const key of removedMyListKeys) {
    const parts = key.split(":");
    if (parts.length < 3) continue;
    const [source, kind, id, ...epParts] = parts;
    const episode = epParts.join(":");
    if (!incomingMyList.some((it) => itemKey(it) === key)) {
      incomingMyList.push({
        source,
        kind,
        id,
        ...(episode ? { episode } : {}),
        deleted: true,
        at: nowMs,
      });
    }
  }
  const myList =
    body.my_list || removedMyListKeys.size > 0
      ? mergeArrayByKey(activeBase.my_list, incomingMyList, 100, false)
      : activeBase.my_list;

  const removedLiveFavKeys = new Set(body.removed_live_favorite_keys || []);
  const incomingLiveFavs = (body.live_favorites || []).map((entry) => {
    const fk = favoriteKey(entry);
    if (fk && removedLiveFavKeys.has(fk)) {
      return typeof entry === "object"
        ? { ...entry, deleted: true, updated_at: Math.max(favTimestamp(entry), nowMs) }
        : { id: entry, deleted: true, updated_at: nowMs };
    }
    return entry;
  });
  for (const fk of removedLiveFavKeys) {
    if (incomingLiveFavs.some((e) => favoriteKey(e) === fk)) continue;
    if (fk.startsWith("obj:")) {
      const rest = fk.slice(4);
      const colon = rest.indexOf(":");
      const source = colon > -1 ? rest.slice(0, colon) : "";
      const id = colon > -1 ? rest.slice(colon + 1) : rest;
      incomingLiveFavs.push({ ...(source ? { source } : {}), id, deleted: true, updated_at: nowMs });
    } else if (fk.startsWith("str:")) {
      incomingLiveFavs.push({ id: fk.slice(4), deleted: true, updated_at: nowMs });
    }
  }
  const liveFavorites =
    body.live_favorites || removedLiveFavKeys.size > 0
      ? mergeLiveFavorites(activeBase.live_favorites, incomingLiveFavs, 200)
      : mergeLiveFavorites(activeBase.live_favorites, [], 200);

  const existingHistoryByKey = new Map<string, Record<string, unknown>>();
  for (const prev of activeBase.watch_history) {
    const pk = itemKey(prev);
    if (pk !== "::") existingHistoryByKey.set(pk, prev);
  }

  const removedHistoryKeys = new Set(body.removed_history_keys || []);
  const incomingWatchHistory = (body.watch_history || []).map((rawItem) => {
    // Clamp client clocks to server nowMs so a fast PS5/TV clock never blocks a later delete.
    const rawTs = itemTimestamp(rawItem);
    const item = rawTs > nowMs ? { ...rawItem, at: nowMs } : rawItem;
    const k = itemKey(item);
    if (k === "::") return item;
    if (Boolean(item.deleted)) {
      return {
        ...item,
        completed: true,
        deleted: true,
        position: 0,
        at: Math.max(itemTimestamp(item), nowMs),
      };
    }
    // Stale client replays send old removed_history_keys forever; never overwrite active playback
    // and never re-stamp already-deleted tombstones with nowMs.
    if (removedHistoryKeys.has(k) && !(Number(item.position) > 0)) {
      const existing = existingHistoryByKey.get(k);
      if (existing?.deleted) return existing;
      return {
        ...item,
        completed: true,
        deleted: true,
        position: 0,
        at: Math.max(itemTimestamp(item), nowMs),
      };
    }
    return item;
  });

  for (const key of removedHistoryKeys) {
    const parts = key.split(":");
    if (parts.length < 3) continue;
    const [source, kind, id, ...epParts] = parts;
    const episode = epParts.join(":");
    if (!incomingWatchHistory.some((it) => itemKey(it) === key)) {
      const existing = existingHistoryByKey.get(key);
      // Skip if already marked deleted (prevents stale replays from bumping tombstone timestamp)
      if (existing?.deleted) continue;
      incomingWatchHistory.push({
        source,
        kind,
        id,
        ...(episode ? { episode } : {}),
        completed: true,
        deleted: true,
        position: 0,
        at: nowMs,
      });
    }
  }

  const watchHistory =
    body.watch_history || removedHistoryKeys.size > 0
      ? mergeArrayByKey(activeBase.watch_history, incomingWatchHistory, 50, true)
      : activeBase.watch_history;

  // Last-write-wins per resume key
  const resumePositions: Record<string, { position: number; duration?: number; updated_at: number }> = {
    ...activeBase.resume_positions,
  };
  if (body.resume_positions) {
    for (const [k, rawEntry] of Object.entries(body.resume_positions)) {
      const entry = rawEntry.updated_at > nowMs ? { ...rawEntry, updated_at: nowMs } : rawEntry;
      const cur = resumePositions[k];
      if (!cur || entry.updated_at >= cur.updated_at) {
        resumePositions[k] = entry;
      }
    }
  }
  if (body.removed_resume_keys) {
    for (const k of body.removed_resume_keys) {
      resumePositions[k] = { position: 0, updated_at: nowMs };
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
    ...activeBase.series_progress,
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

  const nowIso = new Date().toISOString();

  if (isSecondary) {
    const nextSliceVersion = Number(activeBase.version || 0) + 1;
    const nextProfilesState = {
      profiles: parsedProfiles.profiles,
      states: {
        ...parsedProfiles.states,
        [requestedProfile]: {
          my_list: myList,
          live_favorites: liveFavorites,
          watch_history: watchHistory,
          resume_positions: trimmedResume,
          series_progress: trimmedSeries,
          version: nextSliceVersion,
          updated_at: nowIso,
        },
      },
    };

    // Write ONLY profiles_state; preserve top-level Principal columns untouched.
    const { error: upsertErr } = prev
      ? await admin
          .from("account_library_state")
          .update({ profiles_state: nextProfilesState })
          .eq("account_id", link.account_id)
      : await admin.from("account_library_state").insert({
          account_id: link.account_id,
          profiles_state: nextProfilesState,
        });

    if (upsertErr) {
      return jsonCors({ error: "Impossible de sauvegarder le profil." }, { status: 500 });
    }

    return jsonCors({
      synced: true,
      profile: requestedProfile,
      profiles: parsedProfiles.profiles,
      version: nextSliceVersion,
      my_list: myList,
      live_favorites: liveFavorites,
      watch_history: watchHistory,
      resume_positions: trimmedResume,
      series_progress: trimmedSeries,
      updated_at: nowIso,
    });
  }

  const nextVersion = Number(prev?.version || 0) + 1;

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
    ...(rawProfile !== undefined && rawProfile !== null
      ? { profile: "principal", profiles: parsedProfiles.profiles }
      : {}),
  });
}

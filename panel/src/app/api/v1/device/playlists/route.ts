import { NextResponse } from "next/server";
import { z } from "zod";
import {
  computeEffectiveLicense,
  decryptJson,
  encryptJson,
  normalizeMac,
  verifySecret,
  verifyToken,
} from "@/lib/crypto";
import { checkRateLimitShared, getClientIp } from "@/lib/rate-limit";
import { getAccountLinkForDevice, getSyncedPlaylistsForDevice } from "@/lib/account-sync";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import type { DevicePlaylistRow, DeviceRow, PlaylistPayload } from "@/lib/types";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, x-device-mac, x-device-key, Accept",
  "Access-Control-Max-Age": "86400",
};

function jsonCors(body: unknown, init?: { status?: number; headers?: Record<string, string> }) {
  return NextResponse.json(body, {
    status: init?.status ?? 200,
    headers: { ...CORS_HEADERS, ...(init?.headers || {}) },
  });
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

const PushPlaylistSchema = z.object({
  name: z.string().trim().min(1).max(120),
  type: z.enum(["xtream", "m3u"]),
  server: z.string().trim().max(500).optional(),
  username: z.string().trim().max(200).optional(),
  password: z.string().max(200).optional(),
  url: z.string().trim().max(2000).optional(),
});

function playlistKey(p: PlaylistPayload, fallbackName = ""): string {
  if (p.type === "xtream") {
    const server = String(p.server || "").trim().toLowerCase().replace(/\/+$/, "");
    const user = String(p.username || "").trim();
    if (server && user) return `xtream|${server}|${user}`;
  } else if (p.type === "m3u") {
    const url = String(p.url || "").trim().replace(/\/+$/, "");
    if (url) return `m3u|${url}`;
  }
  return `name|${fallbackName.trim().toLowerCase()}`;
}

async function authenticatePlaylistDevice(
  request: Request,
  admin: ReturnType<typeof createSupabaseAdmin>,
  ratePrefix: string
): Promise<{ device: DeviceRow | null; limited?: { retryAfterSec: number } }> {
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
      if (data) return { device: data as DeviceRow };
    }
  }

  const mac = request.headers.get("x-device-mac");
  const key = request.headers.get("x-device-key");
  if (mac && key) {
    const ip = getClientIp(request);
    const normMac = normalizeMac(mac);
    const rl = await checkRateLimitShared(`${ratePrefix}:${ip}:${normMac}`, 10, 60_000);
    if (!rl.allowed) {
      return { device: null, limited: { retryAfterSec: rl.retryAfterSec } };
    }
    const { data } = await admin
      .from("devices")
      .select("*")
      .eq("mac_address", normMac)
      .maybeSingle();
    if (data && verifySecret(key, data.device_key_hash)) {
      return { device: data as DeviceRow };
    }
  }
  return { device: null };
}

export async function GET(request: Request) {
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

  // Fallback authentification directe MAC + Key (pratique sur TV / PS5)
  if (!device) {
    const mac = request.headers.get("x-device-mac");
    const key = request.headers.get("x-device-key");
    if (mac && key) {
      const ip = getClientIp(request);
      const normMac = normalizeMac(mac);
      const rl = await checkRateLimitShared(`device_playlists:${ip}:${normMac}`, 10, 60_000);
      if (!rl.allowed) {
        return NextResponse.json(
          { error: "Trop de tentatives. Réessayez dans un instant." },
          { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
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

  const effective = computeEffectiveLicense(device);
  if (!effective.usable) {
    return NextResponse.json(
      {
        error: "Licence expirée ou suspendue. Activez votre appareil sur le portail.",
        status: effective.status,
      },
      { status: 402 }
    );
  }

  // Sync multi-appareils optionnelle (V1) : si l'appareil est lié à un compte
  // avec sync_enabled=true, renvoie les playlists partagées ; sinon fallback
  // transparent vers device_playlists (aucun impact sur la production).
  try {
    const synced = await getSyncedPlaylistsForDevice(admin, device);
    if (synced) {
      return NextResponse.json(synced);
    }
  } catch {
    // Fallback silencieux vers device_playlists
  }

  const { data: rows, error } = await admin
    .from("device_playlists")
    .select("*")
    .eq("device_id", device.id)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json(
      { error: "Impossible de charger les playlists." },
      { status: 500 }
    );
  }

  const playlists = ((rows || []) as DevicePlaylistRow[]).map((row) => {
    const decrypted = decryptJson<PlaylistPayload>(
      row.payload_enc,
      row.payload_iv,
      row.payload_tag
    );
    return {
      id: row.id,
      name: row.name,
      ...decrypted,
      has_pin: Boolean(row.pin_hash),
      is_locked_by_reseller: row.is_locked_by_reseller,
      updated_at: row.updated_at,
    };
  });

  return NextResponse.json({
    mac_address: device.mac_address,
    playlists_version: device.playlists_version,
    playlists,
  });
}

/**
 * POST /api/v1/device/playlists
 * Permet à un appareil authentifié d'envoyer une source locale vers le cloud
 * (ajout additif dédupliqué dans device_playlists et, si l'appareil est lié,
 * dans account_playlists pour tous les appareils du groupe).
 */
export async function POST(request: Request) {
  const admin = createSupabaseAdmin();
  const auth = await authenticatePlaylistDevice(request, admin, "device_playlists_push");
  if (auth.limited) {
    return jsonCors(
      { error: "Trop de tentatives. Réessayez dans un instant." },
      { status: 429, headers: { "Retry-After": String(auth.limited.retryAfterSec) } }
    );
  }
  const device = auth.device;
  if (!device) {
    return jsonCors({ error: "Appareil non authentifié." }, { status: 401 });
  }

  const effective = computeEffectiveLicense(device);
  if (!effective.usable) {
    return jsonCors(
      { error: "Licence expirée ou suspendue. Activez votre appareil sur le portail." },
      { status: 402 }
    );
  }

  let body: z.infer<typeof PushPlaylistSchema>;
  try {
    body = PushPlaylistSchema.parse(await request.json());
  } catch {
    return jsonCors({ error: "Informations de playlist invalides." }, { status: 400 });
  }

  let payload: PlaylistPayload;
  if (body.type === "xtream") {
    if (!body.server || !body.username || !body.password) {
      return jsonCors({ error: "Serveur, utilisateur et mot de passe Xtream requis." }, { status: 400 });
    }
    payload = {
      type: "xtream",
      server: body.server.replace(/\/+$/, ""),
      username: body.username,
      password: body.password,
    };
  } else {
    if (!body.url) {
      return jsonCors({ error: "URL M3U requise." }, { status: 400 });
    }
    payload = { type: "m3u", url: body.url };
  }

  const incomingKey = playlistKey(payload, body.name);
  const encrypted = encryptJson(payload);

  // 1) Ajout additif dans device_playlists (sans doublon)
  const { data: localRows } = await admin
    .from("device_playlists")
    .select("id, name, payload_enc, payload_iv, payload_tag, sort_order")
    .eq("device_id", device.id);

  let alreadyLocal = false;
  let maxLocalOrder = 0;
  let playlistId: string | null = null;
  for (const row of localRows || []) {
    maxLocalOrder = Math.max(maxLocalOrder, Number(row.sort_order || 0) + 1);
    try {
      const dec = decryptJson<PlaylistPayload>(row.payload_enc, row.payload_iv, row.payload_tag);
      if (playlistKey(dec, row.name) === incomingKey) {
        alreadyLocal = true;
        playlistId = String(row.id);
        break;
      }
    } catch {
      // Ignore une entrée illisible
    }
  }

  if (!alreadyLocal) {
    const { data: inserted, error: insErr } = await admin
      .from("device_playlists")
      .insert({
        device_id: device.id,
        name: body.name,
        payload_enc: encrypted.enc,
        payload_iv: encrypted.iv,
        payload_tag: encrypted.tag,
        sort_order: maxLocalOrder,
      })
      .select("id")
      .single();
    if (insErr) {
      return jsonCors({ error: "Impossible d'enregistrer la playlist dans le cloud." }, { status: 500 });
    }
    playlistId = inserted?.id ? String(inserted.id) : null;
  }

  // 2) Si l'appareil est lié à un compte avec sync_enabled=true, ajout additif dans account_playlists
  let synced = false;
  let alreadyAccount = false;
  let playlistsVersion = Number(device.playlists_version || 1);
  try {
    const link = await getAccountLinkForDevice(admin, device.id);
    if (link && link.sync_enabled) {
      const { data: accRows } = await admin
        .from("account_playlists")
        .select("id, name, payload_enc, payload_iv, payload_tag, sort_order")
        .eq("account_id", link.account_id)
        .is("deleted_at", null);

      let maxAccOrder = 0;
      for (const row of accRows || []) {
        maxAccOrder = Math.max(maxAccOrder, Number(row.sort_order || 0) + 1);
        try {
          const dec = decryptJson<PlaylistPayload>(row.payload_enc, row.payload_iv, row.payload_tag);
          if (playlistKey(dec, row.name) === incomingKey) {
            alreadyAccount = true;
            playlistId = String(row.id);
            break;
          }
        } catch {
          // Ignore une entrée illisible
        }
      }

      if (!alreadyAccount) {
        const { data: accIns } = await admin
          .from("account_playlists")
          .insert({
            account_id: link.account_id,
            name: body.name,
            payload_enc: encrypted.enc,
            payload_iv: encrypted.iv,
            payload_tag: encrypted.tag,
            sort_order: maxAccOrder,
          })
          .select("id")
          .single();
        if (accIns?.id) playlistId = String(accIns.id);

        const { data: account } = await admin
          .from("apaz_accounts")
          .select("id, playlists_version")
          .eq("id", link.account_id)
          .maybeSingle();

        playlistsVersion = Math.max(playlistsVersion, Number(account?.playlists_version || 1)) + 1;
        await admin
          .from("apaz_accounts")
          .update({
            playlists_version: playlistsVersion,
            updated_at: new Date().toISOString(),
          })
          .eq("id", link.account_id);

        const { data: peers } = await admin
          .from("account_devices")
          .select("device_id")
          .eq("account_id", link.account_id)
          .eq("sync_enabled", true);

        const peerIds = (peers || []).map((p) => p.device_id);
        if (peerIds.length > 0) {
          await admin
            .from("devices")
            .update({ playlists_version: playlistsVersion })
            .in("id", peerIds);
        }
      }
      synced = true;
    }
  } catch {
    // Fallback silencieux si la table account_* n'est pas disponible
  }

  return jsonCors({
    ok: true,
    id: playlistId,
    already_exists: synced ? alreadyAccount : alreadyLocal,
    synced,
    playlists_version: playlistsVersion,
  });
}

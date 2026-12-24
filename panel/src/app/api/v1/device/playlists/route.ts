import { NextResponse } from "next/server";
import {
  computeEffectiveLicense,
  decryptJson,
  normalizeMac,
  verifySecret,
  verifyToken,
} from "@/lib/crypto";
import { checkRateLimitShared, getClientIp } from "@/lib/rate-limit";
import { getSyncedPlaylistsForDevice } from "@/lib/account-sync";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import type { DevicePlaylistRow, DeviceRow, PlaylistPayload } from "@/lib/types";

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

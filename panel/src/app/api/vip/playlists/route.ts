import { NextResponse } from "next/server";
import { z } from "zod";
import { syncAccountPlaylistsFromDevice } from "@/lib/account-sync";
import { writeAuditLog } from "@/lib/auth";
import { computeEffectiveLicense, decryptJson, encryptJson, extractHostPreview, hashSecret } from "@/lib/crypto";
import { getMaxPlaylistsForStatus } from "@/lib/free-offer";
import { isValidHttpUrl, maskPlaylistUrl, normalizePlaylistUrl } from "@/lib/playlist-url";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import type { DevicePlaylistRow, PlaylistPayload } from "@/lib/types";
import { resolveVipSessionAndDevice } from "@/lib/vip-device";

export const runtime = "nodejs";

const HttpUrlSchema = (maxLen: number) =>
  z
    .string()
    .trim()
    .transform((v) => normalizePlaylistUrl(v))
    .refine((v) => v.length > 0 && v.length <= maxLen && isValidHttpUrl(v), {
      message: "URL invalide (http:// ou https:// requis).",
    });

const PlaylistCreateSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("m3u"),
    name: z.string().trim().min(1).max(80),
    url: HttpUrlSchema(4096),
    pin: z.string().trim().regex(/^\d{4,6}$/).optional().or(z.literal("")),
  }),
  z.object({
    type: z.literal("xtream"),
    name: z.string().trim().min(1).max(80),
    server: HttpUrlSchema(1024),
    username: z.string().trim().min(1).max(256),
    password: z.string().trim().min(1).max(256),
    pin: z.string().trim().regex(/^\d{4,6}$/).optional().or(z.literal("")),
  }),
]);

export async function GET() {
  const { session, device } = await resolveVipSessionAndDevice();
  if (!session) {
    return NextResponse.json(
      { error: "Member access required.", error_code: "auth_required" },
      { status: 401 }
    );
  }
  if (!device) {
    return NextResponse.json({ playlists: [] });
  }

  const admin = createSupabaseAdmin();
  const { data, error } = await admin
    .from("device_playlists")
    .select("*")
    .eq("device_id", device.id)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json(
      { error: "Unable to load playlists.", error_code: "playlist_load_failed" },
      { status: 500 }
    );
  }

  const playlists = ((data || []) as DevicePlaylistRow[]).map((row) => {
    let decrypted: PlaylistPayload | null = null;
    try {
      decrypted = decryptJson<PlaylistPayload>(
        row.payload_enc,
        row.payload_iv,
        row.payload_tag
      );
    } catch {
      decrypted = null;
    }

    return {
      id: row.id,
      name: row.name,
      type: row.type,
      host_preview: row.host_preview,
      is_locked_by_reseller: row.is_locked_by_reseller,
      has_pin: Boolean(row.pin_hash),
      url:
        decrypted?.type === "m3u"
          ? row.is_locked_by_reseller
            ? "••••••••"
            : maskPlaylistUrl(decrypted.url)
          : undefined,
      server:
        decrypted?.type === "xtream"
          ? row.is_locked_by_reseller
            ? "••••••••"
            : decrypted.server
          : undefined,
      username:
        decrypted?.type === "xtream"
          ? row.is_locked_by_reseller
            ? "••••"
            : decrypted.username
          : undefined,
      updated_at: row.updated_at,
    };
  });

  return NextResponse.json({ playlists });
}

export async function POST(request: Request) {
  const { session, device } = await resolveVipSessionAndDevice();
  if (!session) {
    return NextResponse.json(
      { error: "Member access required.", error_code: "auth_required" },
      { status: 401 }
    );
  }
  if (!device) {
    return NextResponse.json(
      {
        error: "No ApazPlayer device linked to this member code.",
        error_code: "device_not_found",
      },
      { status: 404 }
    );
  }

  let body: z.infer<typeof PlaylistCreateSchema>;
  try {
    body = PlaylistCreateSchema.parse(await request.json());
  } catch {
    return NextResponse.json(
      {
        error:
          "Invalid playlist details. Please check the URL (http:// or https://) and required fields.",
        error_code: "invalid_playlist_input",
      },
      { status: 400 }
    );
  }

  const payload: PlaylistPayload =
    body.type === "m3u"
      ? { type: "m3u", url: body.url }
      : {
          type: "xtream",
          server: body.server.replace(/\/+$/, ""),
          username: body.username,
          password: body.password,
        };

  const encrypted = encryptJson(payload);
  const hostPreview = extractHostPreview(payload);
  const pinHash = body.pin ? hashSecret(body.pin) : null;

  const admin = createSupabaseAdmin();

  const eff = computeEffectiveLicense(device, new Date());
  const maxPlaylists = getMaxPlaylistsForStatus(eff.status);
  if (maxPlaylists !== null) {
    const { count: existingCount } = await admin
      .from("device_playlists")
      .select("id", { count: "exact", head: true })
      .eq("device_id", device.id);
    if ((existingCount ?? 0) >= maxPlaylists) {
      return NextResponse.json(
        {
          error:
            "Votre essai gratuit est limité à 1 playlist. Activez une Licence 1 An ou À vie pour ajouter des playlists illimitées.",
          error_code: "playlist_limit_reached",
          max_playlists: maxPlaylists,
        },
        { status: 403 }
      );
    }
  }

  const { data: created, error } = await admin
    .from("device_playlists")
    .insert({
      device_id: device.id,
      name: body.name,
      type: body.type,
      payload_enc: encrypted.enc,
      payload_iv: encrypted.iv,
      payload_tag: encrypted.tag,
      host_preview: hostPreview,
      pin_hash: pinHash,
      is_locked_by_reseller: false,
    })
    .select("id, name, type, host_preview, created_at")
    .single();

  if (error) {
    return NextResponse.json(
      { error: "Unable to add this playlist.", error_code: "playlist_add_failed" },
      { status: 500 }
    );
  }

  await admin
    .from("devices")
    .update({ playlists_version: (device.playlists_version || 0) + 1 })
    .eq("id", device.id);

  try {
    await syncAccountPlaylistsFromDevice(admin, device.id);
  } catch {
    // Fallback silencieux pour ne jamais bloquer l'ajout de playlist
  }

  await writeAuditLog({
    actorRole: "b2c_device",
    action: "vip.playlist.add",
    targetType: "device",
    targetId: device.id,
    metadata: { playlist_id: created.id, type: body.type, host: hostPreview },
  });

  return NextResponse.json({ playlist: created }, { status: 201 });
}

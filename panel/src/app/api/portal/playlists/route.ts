import { NextResponse } from "next/server";
import { z } from "zod";
import { syncAccountPlaylistsFromDevice } from "@/lib/account-sync";
import { getPortalDevice, writeAuditLog } from "@/lib/auth";
import { computeEffectiveLicense, encryptJson, extractHostPreview, hashSecret } from "@/lib/crypto";
import { getMaxPlaylistsForStatus } from "@/lib/free-offer";
import { isValidHttpUrl, normalizePlaylistUrl } from "@/lib/playlist-url";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import type { PlaylistPayload } from "@/lib/types";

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

export async function POST(request: Request) {
  const device = await getPortalDevice();
  if (!device) {
    return NextResponse.json({ error: "Session expirée." }, { status: 401 });
  }

  let body: z.infer<typeof PlaylistCreateSchema>;
  try {
    body = PlaylistCreateSchema.parse(await request.json());
  } catch {
    return NextResponse.json(
      { error: "Informations de playlist invalides. Vérifiez l'URL (http:// ou https://) et les champs requis." },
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
  const maxPlaylists = getMaxPlaylistsForStatus(eff.status, device.mac_address);
  if (maxPlaylists !== null) {
    const { count: existingCount } = await admin
      .from("device_playlists")
      .select("id", { count: "exact", head: true })
      .eq("device_id", device.id);
    if ((existingCount ?? 0) >= maxPlaylists) {
      const errorMessage =
        eff.status === "active_lifetime"
          ? `Votre Licence À vie est limitée à ${maxPlaylists} playlists.`
          : eff.status === "active_1y"
            ? `Votre Licence 1 An est limitée à ${maxPlaylists} playlists. Passez à la Licence À vie pour ajouter jusqu'à 10 playlists.`
            : "Votre essai gratuit est limité à 1 playlist. Activez une Licence 1 An (jusqu'à 3 playlists) ou À vie (jusqu'à 10 playlists).";
      return NextResponse.json(
        {
          error: errorMessage,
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
      { error: "Impossible d'ajouter cette playlist." },
      { status: 500 }
    );
  }

  await admin
    .from("devices")
    .update({ playlists_version: device.playlists_version + 1 })
    .eq("id", device.id);

  try {
    await syncAccountPlaylistsFromDevice(admin, device.id);
  } catch {
    // Fallback silencieux pour ne jamais bloquer l'ajout de playlist
  }

  await writeAuditLog({
    actorRole: "b2c_device",
    action: "portal.playlist.add",
    targetType: "device",
    targetId: device.id,
    metadata: { playlist_id: created.id, type: body.type, host: hostPreview },
  });

  return NextResponse.json({ playlist: created }, { status: 201 });
}

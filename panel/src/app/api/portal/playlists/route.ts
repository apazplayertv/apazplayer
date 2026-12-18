import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalDevice, writeAuditLog } from "@/lib/auth";
import { encryptJson, extractHostPreview, hashSecret } from "@/lib/crypto";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import type { PlaylistPayload } from "@/lib/types";

const PlaylistCreateSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("m3u"),
    name: z.string().trim().min(1).max(80),
    url: z.string().trim().url().max(4096),
    pin: z.string().trim().regex(/^\d{4,6}$/).optional().or(z.literal("")),
  }),
  z.object({
    type: z.literal("xtream"),
    name: z.string().trim().min(1).max(80),
    server: z.string().trim().url().max(1024),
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

  await writeAuditLog({
    actorRole: "b2c_device",
    action: "portal.playlist.add",
    targetType: "device",
    targetId: device.id,
    metadata: { playlist_id: created.id, type: body.type, host: hostPreview },
  });

  return NextResponse.json({ playlist: created }, { status: 201 });
}

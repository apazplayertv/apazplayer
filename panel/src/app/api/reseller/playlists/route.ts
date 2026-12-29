import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePanelUser, writeAuditLog } from "@/lib/auth";
import { syncAccountPlaylistsFromDevice } from "@/lib/account-sync";
import { encryptJson, extractHostPreview } from "@/lib/crypto";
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

const ResellerPlaylistSchema = z.discriminatedUnion("type", [
  z.object({
    device_id: z.string().uuid(),
    type: z.literal("m3u"),
    name: z.string().trim().min(1).max(80),
    url: HttpUrlSchema(4096),
    is_locked_by_reseller: z.boolean().default(true),
  }),
  z.object({
    device_id: z.string().uuid(),
    type: z.literal("xtream"),
    name: z.string().trim().min(1).max(80),
    server: HttpUrlSchema(1024),
    username: z.string().trim().min(1).max(256),
    password: z.string().trim().min(1).max(256),
    is_locked_by_reseller: z.boolean().default(true),
  }),
]);

export async function GET(request: Request) {
  const auth = await requirePanelUser(["reseller", "sub_reseller", "super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { profile } = auth;
  const url = new URL(request.url);
  const deviceId = (url.searchParams.get("device_id") || "").trim();
  if (!/^[0-9a-f-]{36}$/i.test(deviceId)) {
    return NextResponse.json({ error: "Identifiant d'appareil invalide." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const { data: device } = await admin
    .from("devices")
    .select("id, managed_by_reseller_id")
    .eq("id", deviceId)
    .maybeSingle();

  if (!device) {
    return NextResponse.json({ error: "Appareil introuvable." }, { status: 404 });
  }
  if (
    profile.role !== "super_admin" &&
    device.managed_by_reseller_id !== profile.id
  ) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }

  const { data: playlists, error } = await admin
    .from("device_playlists")
    .select("id, name, type, host_preview, is_locked_by_reseller, sort_order, created_at")
    .eq("device_id", device.id)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: "Impossible de charger les playlists." }, { status: 500 });
  }

  return NextResponse.json({ playlists: playlists || [] });
}

export async function POST(request: Request) {
  const auth = await requirePanelUser(["reseller", "sub_reseller", "super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { profile } = auth;

  let body: z.infer<typeof ResellerPlaylistSchema>;
  try {
    body = ResellerPlaylistSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Données de playlist invalides." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const { data: device } = await admin
    .from("devices")
    .select("id, mac_address, managed_by_reseller_id, playlists_version")
    .eq("id", body.device_id)
    .maybeSingle();

  if (!device) {
    return NextResponse.json({ error: "Appareil introuvable." }, { status: 404 });
  }
  if (
    profile.role !== "super_admin" &&
    device.managed_by_reseller_id !== profile.id
  ) {
    return NextResponse.json(
      { error: "Cet appareil n'est pas rattaché à votre compte revendeur." },
      { status: 403 }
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

  const enc = encryptJson(payload);
  const hostPreview = extractHostPreview(payload);

  const { data: created, error } = await admin
    .from("device_playlists")
    .insert({
      device_id: device.id,
      name: body.name,
      type: body.type,
      payload_enc: enc.enc,
      payload_iv: enc.iv,
      payload_tag: enc.tag,
      host_preview: hostPreview,
      is_locked_by_reseller: body.is_locked_by_reseller,
    })
    .select("id, name, type, host_preview, is_locked_by_reseller")
    .single();

  if (error) {
    return NextResponse.json({ error: "Impossible d'ajouter la playlist." }, { status: 500 });
  }

  await admin
    .from("devices")
    .update({ playlists_version: device.playlists_version + 1 })
    .eq("id", device.id);

  try {
    await syncAccountPlaylistsFromDevice(admin, device.id);
  } catch {
    // Fallback silencieux pour ne jamais bloquer l'ajout admin/revendeur
  }

  await writeAuditLog({
    actorId: profile.id,
    actorRole: profile.role,
    action: "reseller.playlist.add",
    targetType: "device",
    targetId: device.id,
    metadata: { mac: device.mac_address, host: hostPreview },
  });

  return NextResponse.json({ playlist: created }, { status: 201 });
}

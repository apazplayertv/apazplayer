import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePanelUser, writeAuditLog } from "@/lib/auth";
import { syncAccountPlaylistsFromDevice } from "@/lib/account-sync";
import { encryptJson, extractHostPreview, isValidMac, normalizeMac } from "@/lib/crypto";
import { getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import type { PlaylistPayload } from "@/lib/types";

const ActivateSchema = z.object({
  mac_address: z.string().min(12).max(32),
  app_id: z.string().regex(/^[a-z0-9_-]{2,40}$/).default("apazplayer"),
  plan: z.enum(["1y", "lifetime"]),
  note: z.string().max(160).optional(),
  playlist: z
    .discriminatedUnion("type", [
      z.object({
        type: z.literal("m3u"),
        name: z.string().trim().min(1).max(80),
        url: z.string().trim().url().max(4096),
        lock: z.boolean().default(false),
      }),
      z.object({
        type: z.literal("xtream"),
        name: z.string().trim().min(1).max(80),
        server: z.string().trim().url().max(1024),
        username: z.string().trim().min(1).max(256),
        password: z.string().trim().min(1).max(256),
        lock: z.boolean().default(false),
      }),
    ])
    .optional(),
});

export async function POST(request: Request) {
  const auth = await requirePanelUser(["reseller", "sub_reseller", "super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { profile } = auth;

  let body: z.infer<typeof ActivateSchema>;
  try {
    body = ActivateSchema.parse(await request.json());
  } catch {
    return NextResponse.json(
      { error: "Paramètres d'activation invalides." },
      { status: 400 }
    );
  }

  const mac = normalizeMac(body.mac_address);
  if (!isValidMac(mac)) {
    return NextResponse.json(
      { error: "Format d'adresse MAC invalide (ex. A4:7F:2C:91:0B:E3)." },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdmin();
  const { data, error } = await admin.rpc("rpc_activate_device_with_credits", {
    p_reseller_id: profile.id,
    p_mac: mac,
    p_app_id: body.app_id,
    p_plan: body.plan,
    p_note: body.note || null,
  });

  if (error) {
    return NextResponse.json(
      { error: error.message || "Échec de l'activation." },
      { status: 400 }
    );
  }

  // Injection optionnelle d'une playlist dès l'activation (flux ultra-rapide style IBOSOL)
  if (body.playlist && data?.device_id) {
    const payload: PlaylistPayload =
      body.playlist.type === "m3u"
        ? { type: "m3u", url: body.playlist.url }
        : {
            type: "xtream",
            server: body.playlist.server.replace(/\/+$/, ""),
            username: body.playlist.username,
            password: body.playlist.password,
          };
    const enc = encryptJson(payload);
    await admin.from("device_playlists").insert({
      device_id: data.device_id,
      name: body.playlist.name,
      type: body.playlist.type,
      payload_enc: enc.enc,
      payload_iv: enc.iv,
      payload_tag: enc.tag,
      host_preview: extractHostPreview(payload),
      is_locked_by_reseller: body.playlist.lock,
    });
    const { data: dev } = await admin
      .from("devices")
      .select("playlists_version")
      .eq("id", data.device_id)
      .single();
    if (dev) {
      await admin
        .from("devices")
        .update({ playlists_version: dev.playlists_version + 1 })
        .eq("id", data.device_id);
    }
    try {
      await syncAccountPlaylistsFromDevice(admin, String(data.device_id));
    } catch {
      // Fallback silencieux pour ne jamais bloquer l'activation
    }
  }

  await writeAuditLog({
    actorId: profile.id,
    actorRole: profile.role,
    action: `reseller.activate.${body.plan}`,
    targetType: "device",
    targetId: String(data?.device_id || ""),
    metadata: { mac, app_id: body.app_id, with_playlist: Boolean(body.playlist) },
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ ok: true, result: data });
}

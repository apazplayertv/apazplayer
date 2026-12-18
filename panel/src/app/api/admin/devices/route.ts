import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePanelUser, writeAuditLog } from "@/lib/auth";
import { encryptString, generateDeviceKey, hashSecret, isValidMac, normalizeMac } from "@/lib/crypto";
import { getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdmin } from "@/lib/supabase/server";

const AdminDeviceActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("activate_1y"),
    mac_address: z.string(),
    app_id: z.string().default("apazplayer"),
    note: z.string().max(160).optional(),
  }),
  z.object({
    action: z.literal("activate_lifetime"),
    mac_address: z.string(),
    app_id: z.string().default("apazplayer"),
    note: z.string().max(160).optional(),
  }),
  z.object({
    action: z.literal("extend_trial"),
    device_id: z.string().uuid(),
    extra_days: z.number().int().min(1).max(365).default(30),
  }),
  z.object({
    action: z.literal("ban"),
    device_id: z.string().uuid(),
  }),
  z.object({
    action: z.literal("unban"),
    device_id: z.string().uuid(),
  }),
  z.object({
    action: z.literal("update_note"),
    device_id: z.string().uuid(),
    note: z.string().max(160),
  }),
  z.object({
    action: z.literal("create_manual"),
    mac_address: z.string(),
    app_id: z.string().default("apazplayer"),
    platform: z
      .enum(["windows", "macos", "android", "android_tv", "ps5", "tizen", "webos", "ios", "unknown"])
      .default("unknown"),
    note: z.string().max(160).default(""),
  }),
]);

export async function POST(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { profile } = auth;
  const ip = getClientIp(request);

  let body: z.infer<typeof AdminDeviceActionSchema>;
  try {
    body = AdminDeviceActionSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Action appareil invalide." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const now = new Date();
  const nowIso = now.toISOString();

  if (body.action === "create_manual") {
    const mac = normalizeMac(body.mac_address);
    if (!isValidMac(mac)) {
      return NextResponse.json({ error: "Format d'adresse MAC invalide." }, { status: 400 });
    }
    const plainKey = generateDeviceKey();
    const enc = encryptString(plainKey);
    const trialEnds = new Date(now.getTime() + 30 * 86_400_000).toISOString();
    const { data, error } = await admin
      .from("devices")
      .insert({
        app_id: body.app_id,
        mac_address: mac,
        device_key_hash: hashSecret(plainKey),
        device_key_enc: enc.enc,
        device_key_iv: enc.iv,
        device_key_tag: enc.tag,
        platform: body.platform,
        status: "trial",
        trial_starts_at: nowIso,
        trial_ends_at: trialEnds,
        note: body.note,
      })
      .select("id, mac_address")
      .single();

    if (error) {
      return NextResponse.json(
        { error: "Impossible de créer cet appareil (MAC déjà existante ?)." },
        { status: 400 }
      );
    }

    await writeAuditLog({
      actorId: profile.id,
      actorRole: "super_admin",
      action: "admin.device.create_manual",
      targetType: "device",
      targetId: data.id,
      metadata: { mac },
      ipAddress: ip,
    });
    return NextResponse.json({ ok: true, mac_address: mac, device_key: plainKey }, { status: 201 });
  }

  if (body.action === "activate_1y" || body.action === "activate_lifetime") {
    const mac = normalizeMac(body.mac_address);
    if (!isValidMac(mac)) {
      return NextResponse.json({ error: "Format d'adresse MAC invalide." }, { status: 400 });
    }
    const { data: device } = await admin
      .from("devices")
      .select("*")
      .eq("app_id", body.app_id)
      .eq("mac_address", mac)
      .maybeSingle();

    if (!device) {
      return NextResponse.json(
        { error: "Appareil introuvable pour cette adresse MAC." },
        { status: 404 }
      );
    }

    const newStatus = body.action === "activate_lifetime" ? "active_lifetime" : "active_1y";
    const base =
      device.license_expires_at && new Date(device.license_expires_at) > now
        ? new Date(device.license_expires_at)
        : now;
    const newExpires =
      newStatus === "active_lifetime"
        ? null
        : new Date(base.getTime() + 365 * 86_400_000).toISOString();

    await admin
      .from("devices")
      .update({
        status: newStatus,
        license_activated_at: device.license_activated_at || nowIso,
        license_expires_at: newExpires,
        note: body.note ? body.note : device.note,
      })
      .eq("id", device.id);

    await writeAuditLog({
      actorId: profile.id,
      actorRole: "super_admin",
      action: `admin.device.${body.action}`,
      targetType: "device",
      targetId: device.id,
      metadata: { mac },
      ipAddress: ip,
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "extend_trial") {
    const { data: device } = await admin
      .from("devices")
      .select("id, trial_ends_at, mac_address")
      .eq("id", body.device_id)
      .maybeSingle();
    if (!device) {
      return NextResponse.json({ error: "Appareil introuvable." }, { status: 404 });
    }
    const base = new Date(device.trial_ends_at) > now ? new Date(device.trial_ends_at) : now;
    const nextEnd = new Date(base.getTime() + body.extra_days * 86_400_000).toISOString();
    await admin
      .from("devices")
      .update({ status: "trial", trial_ends_at: nextEnd })
      .eq("id", device.id);

    await writeAuditLog({
      actorId: profile.id,
      actorRole: "super_admin",
      action: "admin.device.extend_trial",
      targetType: "device",
      targetId: device.id,
      metadata: { extra_days: body.extra_days, mac: device.mac_address },
      ipAddress: ip,
    });
    return NextResponse.json({ ok: true, trial_ends_at: nextEnd });
  }

  if (body.action === "ban" || body.action === "unban") {
    const nextStatus = body.action === "ban" ? "banned" : "trial";
    await admin
      .from("devices")
      .update({ status: nextStatus })
      .eq("id", body.device_id);

    await writeAuditLog({
      actorId: profile.id,
      actorRole: "super_admin",
      action: `admin.device.${body.action}`,
      targetType: "device",
      targetId: body.device_id,
      ipAddress: ip,
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "update_note") {
    const cleaned = body.note.trim();
    const { error } = await admin
      .from("devices")
      .update({ note: cleaned })
      .eq("id", body.device_id);
    if (error) {
      return NextResponse.json({ error: "Impossible de mettre à jour la note." }, { status: 500 });
    }
    await writeAuditLog({
      actorId: profile.id,
      actorRole: "super_admin",
      action: "admin.device.update_note",
      targetType: "device",
      targetId: body.device_id,
      metadata: { note: cleaned },
      ipAddress: ip,
    });
    return NextResponse.json({ ok: true, note: cleaned });
  }

  return NextResponse.json({ error: "Action inconnue." }, { status: 400 });
}

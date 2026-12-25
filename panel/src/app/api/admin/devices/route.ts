import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePanelUser, writeAuditLog } from "@/lib/auth";
import {
  computeEffectiveLicense,
  encryptString,
  generateDeviceKey,
  hashSecret,
  isValidMac,
  normalizeMac,
} from "@/lib/crypto";
import { extractDeviceContact, stripContactFromNote } from "@/lib/device-contact";
import { getClientIp } from "@/lib/rate-limit";
import { detectReviewBot } from "@/lib/review-bot-detector";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import type { DeviceRow } from "@/lib/types";
import { deriveDeviceMemberCode } from "@/lib/vip-auth";
import { findDeviceByMemberCode } from "@/lib/vip-device";
import { computeVipPassExpiry, VIP_PASS_LABELS } from "@/lib/vip-pass";

const DEVICE_FULL_SELECT =
  "id, app_id, mac_address, member_code, platform, app_version, country_code, city, latitude, longitude, last_ip, device_model, handshake_count, local_sources_count, local_xtream_count, local_m3u_count, status, trial_starts_at, trial_ends_at, license_activated_at, license_expires_at, managed_by_reseller_id, note, contact_email, contact_name, contact_phone, contact_updated_at, transfer_count, last_seen_at, created_at";

const DEVICE_FALLBACK_SELECT =
  "id, app_id, mac_address, platform, app_version, country_code, city, last_ip, device_model, handshake_count, local_sources_count, local_xtream_count, local_m3u_count, status, trial_starts_at, trial_ends_at, license_activated_at, license_expires_at, managed_by_reseller_id, note, transfer_count, last_seen_at, created_at";

function sanitizeOrSearch(raw: string): string {
  // Strip PostgREST `.or()` delimiter characters to prevent filter injection
  return raw.replace(/[,()%*\\]/g, " ").trim().slice(0, 80);
}

export async function GET(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = createSupabaseAdmin();
  const url = new URL(request.url);
  const rawQ = (url.searchParams.get("q") || "").trim();
  const safeQ = sanitizeOrSearch(rawQ);
  const limit = Math.min(500, Math.max(1, Number(url.searchParams.get("limit")) || 300));
  const offset = Math.max(0, Number(url.searchParams.get("offset")) || 0);

  const buildQuery = (selectCols: string, includeExtendedCols: boolean) => {
    let query = admin
      .from("devices")
      .select(selectCols, { count: "exact" })
      .order("last_seen_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (safeQ) {
      const pattern = `%${safeQ}%`;
      const clauses = [
        `mac_address.ilike.${pattern}`,
        `note.ilike.${pattern}`,
        `city.ilike.${pattern}`,
        `country_code.ilike.${pattern}`,
        `platform.ilike.${pattern}`,
        `app_version.ilike.${pattern}`,
        `device_model.ilike.${pattern}`,
      ];
      if (includeExtendedCols) {
        clauses.push(
          `member_code.ilike.${pattern}`,
          `contact_email.ilike.${pattern}`,
          `contact_name.ilike.${pattern}`,
          `contact_phone.ilike.${pattern}`
        );
      }
      query = query.or(clauses.join(","));
    }
    return query;
  };

  let { data, error, count } = await buildQuery(DEVICE_FULL_SELECT, true);
  if (error && /member_code|contact_|latitude|longitude/i.test(error.message || "")) {
    const retry = await buildQuery(DEVICE_FALLBACK_SELECT, false);
    data = retry.data;
    error = retry.error;
    count = retry.count;
  }

  if (error) {
    return NextResponse.json(
      { error: "Impossible de charger les appareils." },
      { status: 500 }
    );
  }

  const deviceRows = ((data || []) as unknown) as Array<Record<string, unknown>>;

  // If searching an exact APZ-XXXXXX member code that hasn't been backfilled yet, resolve it directly
  const normCodeCandidate = rawQ.toUpperCase().replace(/\s+/g, "");
  if (
    /^APZ-[A-Z2-9]{6}$/.test(normCodeCandidate) &&
    deviceRows.length === 0
  ) {
    const found = await findDeviceByMemberCode<Record<string, unknown>>(
      admin,
      normCodeCandidate,
      DEVICE_FULL_SELECT,
      DEVICE_FALLBACK_SELECT
    );
    if (found) {
      deviceRows.push(found);
      count = 1;
    }
  }

  const playlistCounts = new Map<string, number>();
  const loadedDeviceIds = deviceRows.map((r) => String(r.id || "")).filter(Boolean);
  if (loadedDeviceIds.length > 0) {
    const chunkSize = 150;
    const chunks: string[][] = [];
    for (let i = 0; i < loadedDeviceIds.length; i += chunkSize) {
      chunks.push(loadedDeviceIds.slice(i, i + chunkSize));
    }
    const plChunkResults = await Promise.all(
      chunks.map((ids) =>
        admin.from("device_playlists").select("device_id").in("device_id", ids)
      )
    );
    for (const chunkRes of plChunkResults) {
      for (const row of chunkRes.data || []) {
        playlistCounts.set(row.device_id, (playlistCounts.get(row.device_id) || 0) + 1);
      }
    }
  }

  const now = new Date();
  const devices = deviceRows.map((raw) => {
    const d = raw as unknown as DeviceRow;
    const eff = computeEffectiveLicense(d, now);
    const contact = extractDeviceContact(raw);
    const playlistsCount = playlistCounts.get(d.id) || 0;
    const localSourcesCount = Number(d.local_sources_count || 0);
    const lastIp = typeof raw.last_ip === "string" ? raw.last_ip : null;
    const reviewBot = detectReviewBot({
      last_ip: lastIp,
      city: d.city,
      country_code: d.country_code,
      effective_status: eff.status,
      local_sources_count: localSourcesCount,
      playlists_count: playlistsCount,
    });
    return {
      ...d,
      last_ip: lastIp,
      is_review_bot: reviewBot.isReviewBot,
      review_bot_vendor: reviewBot.vendor,
      review_bot_reason: reviewBot.reason,
      note: stripContactFromNote(d.note),
      contact_name: contact.name,
      contact_email: contact.email,
      contact_phone: contact.phone,
      member_code:
        (typeof raw.member_code === "string" && raw.member_code) ||
        (d.mac_address ? deriveDeviceMemberCode(d.mac_address) : null),
      vip_login_count: 0,
      vip_last_login_at: null,
      latitude: typeof d.latitude === "number" ? d.latitude : null,
      longitude: typeof d.longitude === "number" ? d.longitude : null,
      playlists_count: playlistsCount,
      local_sources_count: localSourcesCount,
      local_xtream_count: Number(d.local_xtream_count || 0),
      local_m3u_count: Number(d.local_m3u_count || 0),
      effective_status: eff.status,
      days_remaining: eff.daysRemaining,
    };
  });

  const total = typeof count === "number" ? count : offset + devices.length;
  return NextResponse.json({
    devices,
    total,
    offset,
    limit,
    has_more: offset + devices.length < total,
  });
}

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
    action: z.literal("reset_vip_mfa"),
    device_id: z.string().uuid(),
  }),
  z.object({
    action: z.literal("update_note"),
    device_id: z.string().uuid(),
    note: z.string().max(160),
  }),
  z.object({
    action: z.literal("set_vip_pass"),
    device_id: z.string().uuid(),
    plan: z.enum(["48h", "1m", "3m", "6m", "12m", "none"]),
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
    const baseInsert = {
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
    };
    let { data, error } = await admin
      .from("devices")
      .insert({
        ...baseInsert,
        member_code: deriveDeviceMemberCode(mac),
      })
      .select("id, mac_address")
      .single();

    if (error && /member_code/i.test(error.message || "")) {
      const retry = await admin
        .from("devices")
        .insert(baseInsert)
        .select("id, mac_address")
        .single();
      data = retry.data;
      error = retry.error;
    }

    if (error || !data) {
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

  if (body.action === "reset_vip_mfa") {
    await admin.from("vip_device_mfa").delete().eq("device_id", body.device_id);
    await writeAuditLog({
      actorId: profile.id,
      actorRole: "super_admin",
      action: "admin.device.reset_vip_mfa",
      targetType: "device",
      targetId: body.device_id,
      ipAddress: ip,
    });
    return NextResponse.json({ ok: true });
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

  if (body.action === "set_vip_pass") {
    const { data: device } = await admin
      .from("devices")
      .select("id, mac_address")
      .eq("id", body.device_id)
      .maybeSingle();
    if (!device) {
      return NextResponse.json({ error: "Appareil introuvable." }, { status: 404 });
    }

    const mac = device.mac_address ? String(device.mac_address).trim().toUpperCase() : "";
    const expiresAt = body.plan === "none" ? null : computeVipPassExpiry(nowIso, body.plan);
    const label = body.plan === "none" ? null : VIP_PASS_LABELS[body.plan];

    await writeAuditLog({
      actorId: profile.id,
      actorRole: "super_admin",
      action: "admin.device.set_vip_pass",
      targetType: "device",
      targetId: device.id,
      metadata: {
        mac,
        plan: body.plan,
        label,
        expires_at: expiresAt,
        manual: true,
      },
      ipAddress: ip,
    });

    return NextResponse.json({
      ok: true,
      vip_pass:
        body.plan === "none"
          ? null
          : {
              plan: body.plan,
              label,
              activated_at: nowIso,
              expires_at: expiresAt,
              source: "manual" as const,
            },
    });
  }

  return NextResponse.json({ error: "Action inconnue." }, { status: 400 });
}

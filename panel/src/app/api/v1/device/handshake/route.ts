import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { z } from "zod";
import {
  computeEffectiveLicense,
  decryptString,
  deriveVirtualMac,
  encryptString,
  generateDeviceKey,
  generateRandomVirtualMac,
  hashFingerprint,
  hashSecret,
  isValidMac,
  normalizeMac,
  signLicenseCertificate,
  signToken,
  verifySecret,
} from "@/lib/crypto";
import { extractDeviceTelemetry } from "@/lib/device-telemetry";
import {
  buildShortVipQrUrl,
  FREE_OFFER_TRIAL_HOURS,
  hasDeviceClaimedFreeOffer,
} from "@/lib/free-offer";
import { enforceIpGuard, loadIpGuardConfig } from "@/lib/ip-guard";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import type { DeviceRow } from "@/lib/types";
import { deriveDeviceMemberCode } from "@/lib/vip-auth";

const HandshakeSchema = z.object({
  app_id: z.string().regex(/^[a-z0-9_-]{2,40}$/).default("apazplayer"),
  hardware_fingerprint: z.string().min(8).max(256).optional(),
  mac_address: z.string().max(32).optional(),
  device_key: z.string().min(4).max(32).optional(),
  platform: z
    .enum([
      "windows",
      "macos",
      "linux",
      "android",
      "android_tv",
      "ps5",
      "tizen",
      "webos",
      "ios",
      "unknown",
    ])
    .default("unknown"),
  app_version: z.string().max(32).default(""),
  lang: z.enum(["fr", "en", "es", "pt", "ar", "ja", "zh", "ru", "de", "it", "nl", "pl", "tr"]).optional(),
  reason: z.enum(["startup", "refresh", "sources"]).optional(),
  local_sources_count: z.number().int().min(0).max(500).optional(),
  local_xtream_count: z.number().int().min(0).max(500).optional(),
  local_m3u_count: z.number().int().min(0).max(500).optional(),
});

export async function POST(request: Request) {
  const guardConfig = await loadIpGuardConfig();
  const guard = await enforceIpGuard(request, {
    source: "device_handshake",
    forceLogOnly: !guardConfig.settings.protect_handshake,
  });
  if (guard.blockedResponse) return guard.blockedResponse;

  const ip = getClientIp(request);
  const limit = checkRateLimit(`handshake:${ip}`, 30, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Trop de requêtes. Réessayez dans un instant." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
    );
  }

  let body: z.infer<typeof HandshakeSchema>;
  try {
    body = HandshakeSchema.parse(await request.json());
  } catch {
    return NextResponse.json(
      { error: "Requête handshake invalide." },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdmin();
  const { data: appRow, error: appErr } = await admin
    .from("apps")
    .select("*")
    .eq("id", body.app_id)
    .eq("active", true)
    .maybeSingle();

  if (appErr || !appRow) {
    return NextResponse.json(
      { error: "Application inconnue ou désactivée." },
      { status: 404 }
    );
  }

  const fpHash = body.hardware_fingerprint
    ? hashFingerprint(body.hardware_fingerprint)
    : null;
  const reqMac =
    body.mac_address && isValidMac(body.mac_address)
      ? normalizeMac(body.mac_address)
      : null;

  let device: DeviceRow | null = null;
  let authenticatedViaKey = false;

  // 1. Priorité à l'empreinte matérielle (empêche le reset de l'essai par réinstallation
  //    et prouve la possession matérielle de l'appareil)
  if (fpHash) {
    const { data } = await admin
      .from("devices")
      .select("*")
      .eq("app_id", body.app_id)
      .eq("hardware_fingerprint_hash", fpHash)
      .maybeSingle();
    if (data) device = data as DeviceRow;
  }

  // 2. Fallback sur l'adresse MAC connue : exige une preuve de possession (device_key valide)
  //    pour empêcher toute prise de contrôle ou vol de playlists par simple connaissance de la MAC.
  if (!device && reqMac) {
    const { data } = await admin
      .from("devices")
      .select("*")
      .eq("app_id", body.app_id)
      .eq("mac_address", reqMac)
      .maybeSingle();
    if (data) {
      const candidate = data as DeviceRow;
      if (!body.device_key || !verifySecret(body.device_key, candidate.device_key_hash)) {
        return NextResponse.json(
          { error: "Authentification de l'appareil invalide pour cette adresse MAC." },
          { status: 403 }
        );
      }
      device = candidate;
      authenticatedViaKey = true;
    }
  }

  if (!device && !fpHash) {
    return NextResponse.json(
      { error: "Empreinte matérielle requise pour enregistrer un nouvel appareil." },
      { status: 400 }
    );
  }

  const now = new Date();
  const nowIso = now.toISOString();
  const telemetry = extractDeviceTelemetry(request, body.platform, body.app_version);

  const hasLocalSourceMetrics =
    body.local_sources_count !== undefined ||
    body.local_xtream_count !== undefined ||
    body.local_m3u_count !== undefined;
  const reportedXtream = body.local_xtream_count ?? 0;
  const reportedM3u = body.local_m3u_count ?? 0;
  const reportedTotal =
    body.local_sources_count !== undefined
      ? Math.max(body.local_sources_count, reportedXtream + reportedM3u)
      : reportedXtream + reportedM3u;

  if (!device) {
    // Premier lancement : création de la MAC virtuelle déterministe + Device Key
    // Option 1 (toutes plateformes) : essai gratuit 72h, puis +1 mois offert (30j, 1 playlist max) à débloquer en 1 clic sur /vip.
    // Les appareils déjà existants en base (active_1y / active_lifetime) ne sont jamais modifiés.
    const virtualMac = body.hardware_fingerprint
      ? deriveVirtualMac(body.hardware_fingerprint, body.app_id)
      : reqMac || generateRandomVirtualMac();

    const plainKey = generateDeviceKey();
    const keyHash = hashSecret(plainKey);
    const keyEnc = encryptString(plainKey);
    const trialEnds = new Date(
      now.getTime() + FREE_OFFER_TRIAL_HOURS * 3_600_000
    ).toISOString();

    const baseInsert = {
      app_id: body.app_id,
      mac_address: virtualMac,
      device_key_hash: keyHash,
      device_key_enc: keyEnc.enc,
      device_key_iv: keyEnc.iv,
      device_key_tag: keyEnc.tag,
      hardware_fingerprint_hash: fpHash,
      platform: body.platform,
      app_version: body.app_version,
      country_code: telemetry.country_code,
      city: telemetry.city,
      device_model: telemetry.device_model,
      handshake_count: 1,
      local_sources_count: hasLocalSourceMetrics ? reportedTotal : 0,
      local_xtream_count: hasLocalSourceMetrics ? reportedXtream : 0,
      local_m3u_count: hasLocalSourceMetrics ? reportedM3u : 0,
      status: "trial",
      trial_starts_at: nowIso,
      trial_ends_at: trialEnds,
      license_expires_at: null,
      note: "",
      last_ip: ip,
      last_seen_at: nowIso,
    };

    const computedMemberCode = deriveDeviceMemberCode(virtualMac);
    const baseInsertWithCode = {
      ...baseInsert,
      member_code: computedMemberCode,
    };
    let { data: inserted, error: insertErr } = await admin
      .from("devices")
      .insert({
        ...baseInsertWithCode,
        latitude: telemetry.latitude,
        longitude: telemetry.longitude,
      })
      .select("*")
      .single();

    if (insertErr && /latitude|longitude/i.test(insertErr.message || "")) {
      const retry = await admin
        .from("devices")
        .insert(baseInsertWithCode)
        .select("*")
        .single();
      inserted = retry.data;
      insertErr = retry.error;
    }

    if (insertErr && /member_code/i.test(insertErr.message || "")) {
      const retry = await admin.from("devices").insert(baseInsert).select("*").single();
      inserted = retry.data;
      insertErr = retry.error;
    }

    if (insertErr || !inserted) {
      return NextResponse.json(
        { error: "Impossible d'enregistrer cet appareil." },
        { status: 500 }
      );
    }
    device = inserted as DeviceRow;
  } else {
    // Mise à jour de la date de dernier contact et synchronisation du statut expiré si dépassé
    const resolvedPlatform =
      body.platform !== "unknown" ? body.platform : device.platform;
    const prevLastSeenMs = device.last_seen_at ? Date.parse(device.last_seen_at) : 0;
    const elapsedSinceLastMs = Number.isFinite(prevLastSeenMs)
      ? now.getTime() - prevLastSeenMs
      : Infinity;
    // Ne pas gonfler le compteur d'ouvertures lors d'un clic répété sur "Actualiser"
    // ou de rafraîchissements rapides (< 2 min) sur le même lancement.
    const isManualRefreshOrSync = body.reason === "refresh" || body.reason === "sources";
    const shouldIncrementOpens = !isManualRefreshOrSync && elapsedSinceLastMs >= 120_000;
    const updates: Record<string, unknown> = {
      last_seen_at: nowIso,
      last_ip: ip,
      platform: resolvedPlatform,
      app_version: body.app_version || device.app_version,
      country_code: telemetry.country_code || device.country_code || null,
      city: telemetry.city || device.city || null,
      device_model: telemetry.device_model || device.device_model || null,
      handshake_count:
        Number(device.handshake_count || 1) + (shouldIncrementOpens ? 1 : 0),
    };

    const nextTrialEndsAt = device.trial_ends_at;
    const nextLicenseExpiresAt = device.license_expires_at;
    const nextStatus = device.status;

    const effective = computeEffectiveLicense(
      {
        ...device,
        status: nextStatus,
        trial_ends_at: nextTrialEndsAt,
        license_expires_at: nextLicenseExpiresAt,
      },
      now
    );
    if (hasLocalSourceMetrics) {
      updates.local_sources_count = reportedTotal;
      if (body.local_xtream_count !== undefined || body.local_m3u_count !== undefined) {
        updates.local_xtream_count = reportedXtream;
        updates.local_m3u_count = reportedM3u;
      }
    }
    if (fpHash && !device.hardware_fingerprint_hash && authenticatedViaKey) {
      updates.hardware_fingerprint_hash = fpHash;
    }
    if (effective.status === "expired" && nextStatus !== "expired") {
      updates.status = "expired";
    }
    const computedMemberCode =
      !device.member_code && device.mac_address
        ? deriveDeviceMemberCode(device.mac_address)
        : null;
    const updatesWithCode = {
      ...updates,
      ...(computedMemberCode ? { member_code: computedMemberCode } : {}),
    };
    let { data: updated, error: updateErr } = await admin
      .from("devices")
      .update({
        ...updatesWithCode,
        ...(telemetry.latitude !== null && telemetry.longitude !== null
          ? { latitude: telemetry.latitude, longitude: telemetry.longitude }
          : {}),
      })
      .eq("id", device.id)
      .select("*")
      .single();
    if (updateErr && /latitude|longitude/i.test(updateErr.message || "")) {
      const retry = await admin
        .from("devices")
        .update(updatesWithCode)
        .eq("id", device.id)
        .select("*")
        .single();
      updated = retry.data;
      updateErr = retry.error;
    }
    if (updateErr && /member_code/i.test(updateErr.message || "")) {
      const retry = await admin
        .from("devices")
        .update(updates)
        .eq("id", device.id)
        .select("*")
        .single();
      updated = retry.data;
    }
    if (updated) device = updated as DeviceRow;
  }

  const effective = computeEffectiveLicense(device, now);
  const graceHours = Number(appRow.grace_hours || 72);
  const graceUntil = new Date(now.getTime() + graceHours * 3_600_000).toISOString();

  const certificate = signLicenseCertificate({
    app_id: device.app_id,
    device_id: device.id,
    mac_address: device.mac_address,
    status: effective.status,
    usable: effective.usable,
    days_remaining: effective.daysRemaining,
    trial_ends_at: device.trial_ends_at,
    license_expires_at: device.license_expires_at,
    server_time: nowIso,
    grace_until: graceUntil,
    playlists_version: device.playlists_version,
  });

  const plainDeviceKey = decryptString(
    device.device_key_enc,
    device.device_key_iv,
    device.device_key_tag
  );

  const deviceToken = signToken(
    {
      sub: device.id,
      kind: "device",
      mac: device.mac_address,
      app_id: device.app_id,
    },
    60 * 60 * 24
  );

  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/+$/, "");
  const portalUrl = `${baseUrl}/portal`;

  const memberCode = deriveDeviceMemberCode(device.mac_address);
  // Short QR URL (/v/APZ-XXXXXX?l=fr) so QR codes stay low-density and fast to scan from a couch.
  const memberQrUrl = buildShortVipQrUrl(baseUrl, memberCode, body.lang);
  let memberQrDataUrl = "";
  try {
    memberQrDataUrl = await QRCode.toDataURL(memberQrUrl, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 240,
      color: { dark: "#02050d", light: "#ffffff" },
    });
  } catch {
    memberQrDataUrl = "";
  }

  // Unified 1-scan flow: primary QR code also opens the private Member Area (/vip)
  // directly (license activation, playlist sync, and support are all integrated there).
  const qrUrl = memberQrUrl;
  const qrDataUrl = memberQrDataUrl;

  const offerClaimed = hasDeviceClaimedFreeOffer(device);

  return NextResponse.json({
    mac_address: device.mac_address,
    device_key: plainDeviceKey,
    member_code: memberCode,
    member_qr_url: memberQrUrl,
    member_qr_data_url: memberQrDataUrl,
    device_token: deviceToken,
    portal_url: portalUrl,
    qr_url: qrUrl,
    qr_data_url: qrDataUrl,
    offer_claimed: offerClaimed,
    certificate,
  });
}

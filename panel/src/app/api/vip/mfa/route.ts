import { NextResponse } from "next/server";
import { z } from "zod";
import { writeAuditLog } from "@/lib/auth";
import { decryptString, encryptString } from "@/lib/crypto";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";
import {
  buildTotpUri,
  generateTotpQrDataUrl,
  generateTotpSecret,
  isMissingVipMfaTable,
  verifyTotpCode,
} from "@/lib/totp";
import { getVipSession } from "@/lib/vip-auth";
import { resolveSessionDevice } from "@/lib/vip-bonus";

export const runtime = "nodejs";

const ActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("enroll") }),
  z.object({
    action: z.literal("verify"),
    code: z.string().trim().regex(/^\d{6}$/, "Le code doit contenir exactement 6 chiffres."),
  }),
  z.object({
    action: z.literal("disable"),
    code: z.string().trim().regex(/^\d{6}$/, "Saisissez votre code Google Authenticator actuel (6 chiffres)."),
  }),
]);

export async function GET() {
  const session = await getVipSession();
  if (!session) {
    return NextResponse.json({ error: "Accès membre requis." }, { status: 401 });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ available: false, enabled: false, enabled_at: null });
  }

  const admin = createSupabaseAdmin();
  const device = await resolveSessionDevice(admin, session);
  if (!device) {
    return NextResponse.json({ available: false, enabled: false, enabled_at: null });
  }

  const { data, error } = await admin
    .from("vip_device_mfa")
    .select("enabled, enabled_at")
    .eq("device_id", device.id)
    .maybeSingle();

  if (error) {
    if (isMissingVipMfaTable(error)) {
      return NextResponse.json({ available: false, enabled: false, enabled_at: null });
    }
    return NextResponse.json({ error: "Impossible de lire le statut 2FA." }, { status: 500 });
  }

  return NextResponse.json(
    {
      available: true,
      enabled: Boolean(data?.enabled),
      enabled_at: data?.enabled_at || null,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST(request: Request) {
  const session = await getVipSession();
  if (!session) {
    return NextResponse.json({ error: "Accès membre requis." }, { status: 401 });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Service indisponible." }, { status: 503 });
  }

  const ip = getClientIp(request);
  const rl = checkRateLimit(`vip-mfa-manage:${ip}`, 12, 5 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Trop de tentatives. Réessayez dans quelques minutes." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  let body: z.infer<typeof ActionSchema>;
  try {
    body = ActionSchema.parse(await request.json());
  } catch (err) {
    const msg = err instanceof z.ZodError ? err.issues[0]?.message : "Requête invalide.";
    return NextResponse.json({ error: msg || "Requête invalide." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const device = await resolveSessionDevice(admin, session);
  if (!device) {
    return NextResponse.json({ error: "Appareil introuvable pour ce code membre." }, { status: 404 });
  }

  if (body.action === "enroll") {
    const { data: existing, error: readErr } = await admin
      .from("vip_device_mfa")
      .select("enabled")
      .eq("device_id", device.id)
      .maybeSingle();
    if (readErr) {
      if (isMissingVipMfaTable(readErr)) {
        return NextResponse.json({ error: "2FA momentanément indisponible." }, { status: 503 });
      }
      return NextResponse.json({ error: "Impossible d'initialiser la 2FA." }, { status: 500 });
    }
    if (existing?.enabled) {
      return NextResponse.json({ error: "La 2FA est déjà activée sur cet espace." }, { status: 409 });
    }

    const secret = generateTotpSecret();
    const { enc, iv, tag } = encryptString(secret);
    const nowIso = new Date().toISOString();

    const { error: upsertErr } = await admin.from("vip_device_mfa").upsert(
      {
        device_id: device.id,
        mac_address: device.mac_address,
        secret_enc: enc,
        secret_iv: iv,
        secret_tag: tag,
        enabled: false,
        enabled_at: null,
        updated_at: nowIso,
      },
      { onConflict: "device_id" }
    );

    if (upsertErr) {
      console.error("[vip/mfa] enroll upsert failed:", upsertErr);
      return NextResponse.json({ error: "Impossible d'initialiser la 2FA." }, { status: 500 });
    }

    const uri = buildTotpUri({
      secret,
      accountName: session.code,
      issuer: "ApazPlayer VIP",
    });
    const qrDataUrl = await generateTotpQrDataUrl(uri);

    return NextResponse.json({
      qr_data_url: qrDataUrl,
      secret,
      uri,
    });
  }

  if (body.action === "verify") {
    const { data: row, error: fetchErr } = await admin
      .from("vip_device_mfa")
      .select("secret_enc, secret_iv, secret_tag, enabled")
      .eq("device_id", device.id)
      .maybeSingle();

    if (fetchErr || !row) {
      return NextResponse.json({ error: "Aucune configuration 2FA en cours. Recommencez." }, { status: 400 });
    }

    let secret = "";
    try {
      secret = decryptString(row.secret_enc, row.secret_iv, row.secret_tag);
    } catch {
      return NextResponse.json({ error: "Clé 2FA illisible. Veuillez recommencer." }, { status: 500 });
    }

    if (!verifyTotpCode(secret, body.code)) {
      return NextResponse.json({ error: "Code à 6 chiffres incorrect ou expiré." }, { status: 400 });
    }

    const nowIso = new Date().toISOString();
    const { error: updErr } = await admin
      .from("vip_device_mfa")
      .update({ enabled: true, enabled_at: nowIso, updated_at: nowIso })
      .eq("device_id", device.id);

    if (updErr) {
      return NextResponse.json({ error: "Impossible d'activer la 2FA." }, { status: 500 });
    }

    await writeAuditLog({
      actorRole: "member",
      action: "vip.mfa_enabled",
      targetType: "device",
      targetId: device.id,
      metadata: { member_code: session.code, mac_address: device.mac_address },
      ipAddress: ip,
    });

    return NextResponse.json({ ok: true, enabled: true, enabled_at: nowIso });
  }

  if (body.action === "disable") {
    const { data: row } = await admin
      .from("vip_device_mfa")
      .select("secret_enc, secret_iv, secret_tag, enabled")
      .eq("device_id", device.id)
      .maybeSingle();

    if (!row || !row.enabled) {
      return NextResponse.json({ ok: true, enabled: false });
    }

    let secret = "";
    try {
      secret = decryptString(row.secret_enc, row.secret_iv, row.secret_tag);
    } catch {
      return NextResponse.json({ error: "Erreur de vérification 2FA." }, { status: 500 });
    }

    if (!verifyTotpCode(secret, body.code)) {
      return NextResponse.json(
        { error: "Code Google Authenticator incorrect. Impossible de désactiver la 2FA." },
        { status: 400 }
      );
    }

    await admin.from("vip_device_mfa").delete().eq("device_id", device.id);

    await writeAuditLog({
      actorRole: "member",
      action: "vip.mfa_disabled",
      targetType: "device",
      targetId: device.id,
      metadata: { member_code: session.code, mac_address: device.mac_address },
      ipAddress: ip,
    });

    return NextResponse.json({ ok: true, enabled: false });
  }

  return NextResponse.json({ error: "Action inconnue." }, { status: 400 });
}

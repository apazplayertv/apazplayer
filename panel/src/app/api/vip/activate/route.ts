import { NextResponse } from "next/server";
import { z } from "zod";
import { writeAuditLog } from "@/lib/auth";
import { computeEffectiveLicense } from "@/lib/crypto";
import { extractDeviceContact } from "@/lib/device-contact";
import { normalizeLang } from "@/lib/i18n";
import type { MailLocale } from "@/lib/mail";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";
import type { DeviceRow } from "@/lib/types";
import { deriveDeviceMemberCode, getVipSession } from "@/lib/vip-auth";
import { resolveSessionDevice } from "@/lib/vip-bonus";
import { findDeviceByMemberCode } from "@/lib/vip-device";
import {
  formatPlatformLabel,
  maskMacAddress,
  notifyVoucherActivated,
} from "@/lib/vip-external-voucher";

export const runtime = "nodejs";

const MEMBER_CODE_RE = /^APZ-[A-Z2-9]{6}$/;

const ActivateSchema = z.object({
  member_code: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase().replace(/\s+/g, ""))
    .refine((v) => MEMBER_CODE_RE.test(v), "Numéro de membre invalide (format APZ-XXXXXX)."),
  voucher_code: z
    .string()
    .trim()
    .transform((v) => v.toUpperCase().replace(/\s+/g, ""))
    .refine((v) => /^[A-Z0-9-]{8,32}$/.test(v), "Format de code voucher invalide."),
  lang: z
    .string()
    .trim()
    .max(16)
    .optional()
    .transform((v) => (v ? (normalizeLang(v) as MailLocale) : ("fr" as MailLocale))),
});

const DEVICE_PREVIEW_SELECT =
  "id, mac_address, member_code, platform, app_version, status, trial_starts_at, trial_ends_at, license_activated_at, license_expires_at";

/** GET /api/vip/activate?member_code=APZ-XXXXXX — Aperçu sécurisé de l'appareil cible avant activation. */
export async function GET(request: Request) {
  const session = await getVipSession();
  if (!session) {
    return NextResponse.json({ error: "Accès membre requis." }, { status: 401 });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Service indisponible." }, { status: 503 });
  }

  const ip = getClientIp(request);
  const limit = checkRateLimit(`vip-activate-preview:${ip}`, 20, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Trop de vérifications. Patientez un instant." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
    );
  }

  const url = new URL(request.url);
  const rawCode = (url.searchParams.get("member_code") || "").trim().toUpperCase().replace(/\s+/g, "");
  if (!MEMBER_CODE_RE.test(rawCode)) {
    return NextResponse.json({ error: "Format attendu : APZ-XXXXXX." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const target = await findDeviceByMemberCode<Record<string, unknown>>(
    admin,
    rawCode,
    DEVICE_PREVIEW_SELECT,
    "id, mac_address, platform, app_version, status, trial_starts_at, trial_ends_at, license_activated_at, license_expires_at"
  );

  if (!target || !target.mac_address) {
    return NextResponse.json({ error: "Aucun appareil trouvé avec ce numéro de membre." }, { status: 404 });
  }

  const d = target as unknown as DeviceRow;
  const eff = computeEffectiveLicense(d, new Date());
  const resolvedCode =
    typeof target.member_code === "string" && target.member_code
      ? target.member_code
      : deriveDeviceMemberCode(d.mac_address);

  return NextResponse.json(
    {
      ok: true,
      device: {
        member_code: resolvedCode,
        platform: formatPlatformLabel(d.platform),
        raw_platform: d.platform,
        masked_mac: maskMacAddress(d.mac_address),
        effective_status: eff.status,
        days_remaining: eff.daysRemaining,
        is_current_device: session.deviceId ? session.deviceId === d.id : session.code === resolvedCode,
      },
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

/** POST /api/vip/activate — Active automatiquement l'appareil cible (MAC corrélée au numéro de membre) avec le voucher. */
export async function POST(request: Request) {
  const session = await getVipSession();
  if (!session) {
    return NextResponse.json({ error: "Accès membre requis." }, { status: 401 });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Service indisponible." }, { status: 503 });
  }

  const ip = getClientIp(request);
  const limit = checkRateLimit(`vip-activate:${ip}`, 6, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Trop de tentatives. Réessayez dans une minute." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
    );
  }

  let body: z.infer<typeof ActivateSchema>;
  try {
    body = ActivateSchema.parse(await request.json());
  } catch (err) {
    const msg = err instanceof z.ZodError ? err.issues[0]?.message : "Données invalides.";
    return NextResponse.json({ error: msg || "Données invalides." }, { status: 400 });
  }

  if (body.voucher_code.startsWith("BON-")) {
    return NextResponse.json(
      {
        error:
          "Ce code est un numéro de suivi de commande, pas un code d'activation de licence. Utilisez votre clé APAZ-...",
      },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdmin();
  const target = await findDeviceByMemberCode<Record<string, unknown>>(
    admin,
    body.member_code,
    DEVICE_PREVIEW_SELECT,
    "id, mac_address, platform, app_version, status, trial_starts_at, trial_ends_at, license_activated_at, license_expires_at"
  );

  if (!target || !target.id || !target.mac_address) {
    return NextResponse.json(
      { error: "Appareil introuvable. Vérifiez le numéro de membre affiché dans l'application." },
      { status: 404 }
    );
  }

  const targetId = String(target.id);
  const targetMac = String(target.mac_address);
  const targetPlatform = formatPlatformLabel(String(target.platform || ""));
  const targetMaskedMac = maskMacAddress(targetMac);

  const { data: activation, error: redeemErr } = await admin.rpc("rpc_redeem_voucher", {
    p_code: body.voucher_code,
    p_device_id: targetId,
  });

  if (redeemErr) {
    return NextResponse.json(
      { error: redeemErr.message || "Code voucher invalide ou déjà utilisé." },
      { status: 400 }
    );
  }

  // Resolve source device contact to send Messagerie + Email confirmation
  const sourceDevice = await resolveSessionDevice(admin, session);
  let contactEmail: string | null = null;
  let contactName: string | null = null;
  if (sourceDevice) {
    const { data: srcRow } = await admin
      .from("devices")
      .select("note, contact_email, contact_name")
      .eq("id", sourceDevice.id)
      .maybeSingle();
    const contact = extractDeviceContact(srcRow as Record<string, unknown> | null);
    contactEmail = contact.email;
    contactName = contact.name;
  }

  const act = (activation || {}) as { status?: string; expires_at?: string | null };
  const plan = act.status === "active_lifetime" ? "lifetime" : "1y";

  await notifyVoucherActivated(admin, {
    sourceDeviceId: sourceDevice?.id || targetId,
    sourceMac: sourceDevice?.mac_address || targetMac,
    sourceMemberCode: session.code,
    contactEmail,
    contactName,
    targetMemberCode: body.member_code,
    targetPlatform,
    targetMaskedMac,
    voucherCode: body.voucher_code,
    plan,
    lang: body.lang || "fr",
  });

  await writeAuditLog({
    actorRole: "b2c_device",
    action: "vip.voucher.activate_device",
    targetType: "device",
    targetId,
    metadata: {
      source_member_code: session.code,
      target_member_code: body.member_code,
      voucher_code: body.voucher_code,
      activation,
    },
    ipAddress: ip,
  });

  return NextResponse.json({
    ok: true,
    activation,
    device: {
      member_code: body.member_code,
      platform: targetPlatform,
      masked_mac: targetMaskedMac,
      effective_status: act.status || "active_1y",
      license_expires_at: act.expires_at || null,
    },
  });
}

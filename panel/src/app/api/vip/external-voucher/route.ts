import { NextResponse } from "next/server";
import { z } from "zod";
import { writeAuditLog } from "@/lib/auth";
import { saveDeviceContact } from "@/lib/device-contact";
import { checkEmailDomain } from "@/lib/email-check";
import { normalizeLang } from "@/lib/i18n";
import type { MailLocale } from "@/lib/mail";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";
import { getVipSession, setVipBoutiqueUnlockedCookie } from "@/lib/vip-auth";
import { resolveSessionDevice } from "@/lib/vip-bonus";
import {
  getExternalVoucherState,
  isMissingExternalVoucherTable,
  notifyExternalVoucherClaimed,
} from "@/lib/vip-external-voucher";

export const runtime = "nodejs";

const ClaimExternalVoucherSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Indiquez votre pseudo (2 caractères minimum).")
    .max(60),
  email: z
    .string()
    .trim()
    .max(160)
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Adresse e-mail invalide."),
  lang: z
    .string()
    .trim()
    .max(16)
    .optional()
    .transform((v) => (v ? (normalizeLang(v) as MailLocale) : ("fr" as MailLocale))),
});

export async function GET() {
  const session = await getVipSession();
  if (!session) {
    return NextResponse.json({ error: "Accès membre requis." }, { status: 401 });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ enabled: false, claimed: false, code: null, plan: null, created_at: null, redeemed_at: null });
  }
  try {
    const admin = createSupabaseAdmin();
    const device = await resolveSessionDevice(admin, session);
    const state = await getExternalVoucherState(admin, device);
    return NextResponse.json(state, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[vip/external-voucher] GET failed:", err);
    return NextResponse.json({ enabled: false, claimed: false, code: null, plan: null, created_at: null, redeemed_at: null });
  }
}

export async function POST() {
  return NextResponse.json(
    { error: "Cette offre n'est plus disponible.", code: "offer_closed" },
    { status: 410 }
  );
}

// Ancien flux voucher 2e écran (désactivé, conservé pour référence)
async function legacyClaim(request: Request) {
  const session = await getVipSession();
  if (!session) {
    return NextResponse.json({ error: "Accès membre requis." }, { status: 401 });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Service indisponible." }, { status: 503 });
  }

  const ip = getClientIp(request);
  const limit = checkRateLimit(`vip-ext-voucher:${ip}`, 6, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Trop de tentatives. Réessayez dans un instant." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
    );
  }

  let body: z.infer<typeof ClaimExternalVoucherSchema>;
  try {
    body = ClaimExternalVoucherSchema.parse(await request.json());
  } catch (err) {
    const msg = err instanceof z.ZodError ? err.issues[0]?.message : "Données invalides.";
    return NextResponse.json({ error: msg || "Données invalides." }, { status: 400 });
  }

  const emailCheck = await checkEmailDomain(body.email);
  if (!emailCheck.ok) {
    return NextResponse.json(
      {
        error:
          emailCheck.reason === "disposable"
            ? "Les adresses e-mail temporaires ne sont pas acceptées."
            : "Cette adresse e-mail semble invalide.",
        code: "invalid_email",
      },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdmin();
  const device = await resolveSessionDevice(admin, session);
  if (!device) {
    return NextResponse.json({ error: "Appareil introuvable pour ce code membre." }, { status: 404 });
  }

  const { data: rpcRes, error: rpcErr } = await admin.rpc("rpc_claim_vip_external_voucher", {
    p_device_id: device.id,
    p_mac: device.mac_address,
    p_member_code: session.code,
    p_name: body.name,
    p_email: body.email,
    p_plan: "1y",
    p_lang: body.lang || "fr",
    p_ip: ip,
  });

  if (rpcErr) {
    if (isMissingExternalVoucherTable(rpcErr)) {
      return NextResponse.json(
        { error: "Offre en cours d'initialisation (migration 020 requise)." },
        { status: 503 }
      );
    }
    console.error("[vip/external-voucher] RPC failed:", rpcErr);
    return NextResponse.json({ error: "Impossible de générer le code pour le moment." }, { status: 500 });
  }

  const result = rpcRes as {
    ok: boolean;
    error?: string;
    already_claimed?: boolean;
    code?: string;
    plan?: string;
  };

  if (!result?.ok) {
    if (result?.error === "email_used") {
      return NextResponse.json(
        { error: "Un code voucher a déjà été envoyé à cette adresse e-mail.", code: "email_used" },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "Impossible de réclamer ce code." }, { status: 400 });
  }

  // Persist contact info on device so it stays pre-filled across the VIP panel
  try {
    await saveDeviceContact(admin, device.id, {
      name: body.name,
      email: body.email,
    });
  } catch (e) {
    console.warn("[vip/external-voucher] saveDeviceContact warning:", e);
  }

  const voucherCode = String(result.code || "");
  if (!result.already_claimed && voucherCode) {
    await notifyExternalVoucherClaimed(admin, {
      deviceId: device.id,
      macAddress: device.mac_address,
      memberCode: session.code,
      name: body.name,
      email: body.email,
      voucherCode,
      lang: body.lang || "fr",
    });

    await writeAuditLog({
      actorRole: "b2c_device",
      action: "vip.external_voucher.claimed",
      targetType: "device",
      targetId: device.id,
      metadata: {
        member_code: session.code,
        voucher_code: voucherCode,
        plan: result.plan || "1y",
        email: body.email,
      },
      ipAddress: ip,
    });
  }

  await setVipBoutiqueUnlockedCookie(session.code).catch(() => {});

  const nextState = await getExternalVoucherState(admin, device);
  return NextResponse.json(nextState, { headers: { "Cache-Control": "no-store" } });
}

void legacyClaim;

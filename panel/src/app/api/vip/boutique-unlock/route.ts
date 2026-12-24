import { NextResponse } from "next/server";
import { z } from "zod";
import { writeAuditLog } from "@/lib/auth";
import { saveDeviceContact } from "@/lib/device-contact";
import { checkEmailDomain } from "@/lib/email-check";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";
import { getVipSession, setVipBoutiqueUnlockedCookie } from "@/lib/vip-auth";
import { resolveSessionDevice } from "@/lib/vip-bonus";
import { isVipRegionBlocked } from "@/lib/vip-region";

export const runtime = "nodejs";

const ALLOWED_AVATAR_PRESETS = new Set([
  "fox",
  "cat",
  "panda",
  "owl",
  "lion",
  "wolf",
  "koala",
  "bird",
  // Legacy preset ids kept valid
  "shroom",
  "triforce",
  "pac",
  "invader",
  "ghost",
  "controller",
  "rocket",
  "ninja",
  "crown",
  "gamepad",
  "popcorn",
  "flame",
  "tv",
  "star",
  "shield",
]);

const UnlockSchema = z.object({
  name: z
    .string()
    .trim()
    .max(24, "Le pseudo est limité à 24 caractères.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  avatar: z
    .string()
    .trim()
    .max(220_000)
    .optional()
    .default("fox")
    .refine(
      (v) =>
        ALLOWED_AVATAR_PRESETS.has(v) ||
        /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v),
      "Format d'avatar invalide."
    ),
  email: z
    .string()
    .trim()
    .max(160)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null))
    .refine(
      (v) => v === null || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
      "Adresse e-mail invalide."
    ),
  phone: z
    .string()
    .trim()
    .max(40)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  captcha_token: z.string().trim().min(1, "Veuillez valider la vérification anti-robot."),
});

async function verifyTurnstileToken(token: string, ip: string): Promise<{ ok: boolean; error?: string }> {
  const secret = (process.env.TURNSTILE_SECRET_KEY || "").trim();
  if (!secret) {
    if (process.env.NODE_ENV !== "production") {
      return { ok: true };
    }
    return { ok: false, error: "Vérification anti-robot non configurée sur le serveur." };
  }

  try {
    const formData = new URLSearchParams();
    formData.set("secret", secret);
    formData.set("response", token);
    if (ip && ip !== "unknown") {
      formData.set("remoteip", ip);
    }

    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: formData.toString(),
      cache: "no-store",
    });
    const data = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      "error-codes"?: string[];
    };
    if (!res.ok || !data.success) {
      console.warn("[vip/boutique-unlock] Turnstile verification failed:", data["error-codes"] || res.status);
      return { ok: false, error: "Vérification anti-robot expirée ou invalide. Réessayez." };
    }
    return { ok: true };
  } catch (err) {
    console.error("[vip/boutique-unlock] Turnstile fetch error:", err);
    return { ok: false, error: "Impossible de vérifier le contrôle anti-robot. Réessayez." };
  }
}

export async function POST(request: Request) {
  const session = await getVipSession();
  if (!session) {
    return NextResponse.json({ error: "Accès membre requis." }, { status: 401 });
  }
  if (
    isVipRegionBlocked({
      request,
      sessionCode: session.code,
      macAddress: session.macAddress,
    })
  ) {
    return NextResponse.json(
      { error: "Cette offre n'est pas disponible dans votre région." },
      { status: 403 }
    );
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Service indisponible." }, { status: 503 });
  }

  const ip = getClientIp(request);
  const limit = checkRateLimit(`vip-boutique-unlock:${ip}`, 10, 5 * 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Trop de tentatives. Réessayez dans quelques minutes." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
    );
  }

  let body: z.infer<typeof UnlockSchema>;
  try {
    body = UnlockSchema.parse(await request.json());
  } catch (err) {
    const msg = err instanceof z.ZodError ? err.issues[0]?.message : "Données invalides.";
    return NextResponse.json({ error: msg || "Données invalides." }, { status: 400 });
  }

  // Verify Cloudflare Turnstile server-side
  const captchaCheck = await verifyTurnstileToken(body.captcha_token, ip);
  if (!captchaCheck.ok) {
    return NextResponse.json({ error: captchaCheck.error }, { status: 400 });
  }

  // Block disposable or invalid email domains only when email is provided
  if (body.email) {
    const emailCheck = await checkEmailDomain(body.email);
    if (!emailCheck.ok) {
      return NextResponse.json(
        {
          error:
            emailCheck.reason === "disposable"
              ? "Les adresses e-mail temporaires ne sont pas acceptées."
              : "Cette adresse e-mail semble invalide. Vérifiez-la.",
          code: "invalid_email",
        },
        { status: 400 }
      );
    }
  }

  const admin = createSupabaseAdmin();
  const device = await resolveSessionDevice(admin, session);
  if (!device) {
    return NextResponse.json({ error: "Appareil introuvable pour ce code membre." }, { status: 404 });
  }

  try {
    if (body.name || body.email || body.phone) {
      await saveDeviceContact(admin, device.id, {
        ...(body.name ? { name: body.name } : {}),
        ...(body.email ? { email: body.email } : {}),
        ...(body.phone ? { phone: body.phone } : {}),
      });
    }
  } catch (err) {
    console.error("[vip/boutique-unlock] saveDeviceContact failed:", err);
    return NextResponse.json({ error: "Impossible d'enregistrer votre profil membre." }, { status: 500 });
  }

  await setVipBoutiqueUnlockedCookie(session.code, device.mac_address);

  await writeAuditLog({
    actorRole: "member",
    action: "vip.boutique_unlocked",
    targetType: "device",
    targetId: device.id,
    metadata: {
      member_code: session.code,
      mac_address: device.mac_address,
      name: body.name,
      avatar: body.avatar,
      email: body.email,
      has_phone: Boolean(body.phone),
    },
    ipAddress: ip,
  });

  return NextResponse.json({
    ok: true,
    unlocked: true,
    contact: {
      name: body.name,
      email: body.email,
      phone: body.phone,
    },
    avatar: body.avatar,
  });
}

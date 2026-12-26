import { NextResponse } from "next/server";
import { z } from "zod";
import { writeAuditLog } from "@/lib/auth";
import { saveDeviceContact } from "@/lib/device-contact";
import { checkEmailDomain } from "@/lib/email-check";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";
import { getVipSession, setVipBoutiqueUnlockedCookie } from "@/lib/vip-auth";
import { resolveSessionDevice } from "@/lib/vip-bonus";
import { isVipCatalogNetworkBlocked } from "@/lib/ip-guard";
import { isVipRegionBlocked } from "@/lib/vip-region";
import { getVipPassesVisibilityState } from "@/lib/vip-visibility";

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
  captcha_token: z.string().trim().optional(),
});

export async function POST(request: Request) {
  const session = await getVipSession();
  if (!session) {
    return NextResponse.json({ error: "Accès membre requis." }, { status: 401 });
  }
  const vipVisibility = await getVipPassesVisibilityState();
  const catalogNetworkBlock = await isVipCatalogNetworkBlocked({
    request,
    sessionCode: session.code,
    source: "vip_boutique_unlock",
  });
  if (
    isVipRegionBlocked({
      request,
      sessionCode: session.code,
      macAddress: session.macAddress,
      blockedCountries: vipVisibility.blocked_countries,
    }) ||
    catalogNetworkBlock.blocked
  ) {
    return NextResponse.json(
      { error: "Cette offre n'est pas disponible dans votre région." },
      { status: 403 }
    );
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Service indisponible." }, { status: 503 });
  }
  if (!vipVisibility.visible) {
    return NextResponse.json(
      { error: "Les Pass VIP sont temporairement indisponibles." },
      { status: 403 }
    );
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

  // Authenticated session + rate limit already protect this endpoint (Turnstile verified at login).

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

import { NextResponse } from "next/server";
import { z } from "zod";
import { writeAuditLog } from "@/lib/auth";
import { extractDeviceContact, saveDeviceContact } from "@/lib/device-contact";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";
import { getVipSession, setVipBoutiqueUnlockedCookie } from "@/lib/vip-auth";
import { findDeviceByMemberCode } from "@/lib/vip-device";
import { sendVipMemberWelcomeEmail } from "@/lib/welcome-email";

export const runtime = "nodejs";

const ContactSchema = z.object({
  email: z
    .string()
    .trim()
    .max(160)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null))
    .refine((v) => v === null || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), {
      message: "Adresse e-mail invalide.",
    }),
  name: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  phone: z
    .string()
    .trim()
    .max(40)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  lang: z
    .string()
    .trim()
    .max(10)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export async function POST(request: Request) {
  const session = await getVipSession();
  if (!session) {
    return NextResponse.json({ error: "Accès membre requis." }, { status: 401 });
  }

  const ip = getClientIp(request);
  const limit = checkRateLimit(`vip-contact:${ip}`, 20, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Trop de requêtes. Réessayez dans un instant." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
    );
  }

  let body: z.infer<typeof ContactSchema>;
  try {
    body = ContactSchema.parse(await request.json());
  } catch (err) {
    const msg = err instanceof z.ZodError ? err.issues[0]?.message : "Données invalides.";
    return NextResponse.json({ error: msg || "Données invalides." }, { status: 400 });
  }

  if (!body.email && !body.phone) {
    return NextResponse.json(
      { error: "Renseignez au moins une adresse e-mail ou un numéro de téléphone." },
      { status: 400 }
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      ok: true,
      contact: { email: body.email, name: body.name, phone: body.phone },
    });
  }

  const admin = createSupabaseAdmin();
  let deviceId: string | null = session.deviceId || null;

  if (!deviceId && session.macAddress) {
    const { data } = await admin
      .from("devices")
      .select("id")
      .eq("mac_address", session.macAddress)
      .maybeSingle();
    if (data?.id) deviceId = String(data.id);
  }

  if (!deviceId && /^APZ-[A-Z2-9]{6}$/i.test(session.code)) {
    const found = await findDeviceByMemberCode<{ id: string; mac_address: string }>(
      admin,
      session.code,
      "id, mac_address"
    );
    if (found?.id) deviceId = String(found.id);
  }

  if (!deviceId) {
    return NextResponse.json(
      { error: "Appareil introuvable pour ce code membre." },
      { status: 404 }
    );
  }

  try {
    const { data: existingDevice } = await admin
      .from("devices")
      .select("*")
      .eq("id", deviceId)
      .maybeSingle();
    const existingRow = (existingDevice || null) as Record<string, unknown> | null;
    const prevContact = extractDeviceContact(existingRow);
    const deviceMac =
      (typeof existingRow?.mac_address === "string" && existingRow.mac_address) ||
      session.macAddress ||
      null;
    const deviceCountry =
      (typeof existingRow?.country_code === "string" && existingRow.country_code) ||
      (typeof existingRow?.last_country === "string" && existingRow.last_country) ||
      null;

    const saved = await saveDeviceContact(admin, deviceId, {
      email: body.email,
      name: body.name,
      phone: body.phone,
    });

    const isNewEmail =
      Boolean(saved.email) &&
      saved.email!.trim().toLowerCase() !== (prevContact.email || "").trim().toLowerCase();

    let welcomeEmailSent = false;
    if (isNewEmail && saved.email) {
      const res = await sendVipMemberWelcomeEmail({
        to: saved.email,
        memberCode: session.code,
        macAddress: deviceMac,
        customerName: saved.name,
        lang: body.lang,
        countryCode: deviceCountry,
      }).catch(() => ({ sent: false }));
      welcomeEmailSent = Boolean(res?.sent);
    }

    if (saved.email && saved.name) {
      await setVipBoutiqueUnlockedCookie(session.code, deviceMac || "").catch(() => {});
    }

    await writeAuditLog({
      actorRole: "member",
      action: "vip.contact_saved",
      targetType: "device",
      targetId: deviceId,
      metadata: {
        member_code: session.code,
        email: saved.email,
        name: saved.name,
        phone: saved.phone,
        welcome_email_sent: welcomeEmailSent,
      },
    });
    return NextResponse.json({ ok: true, contact: saved, welcomeEmailSent });
  } catch (err) {
    console.error("[vip/contact] save failed:", err);
    return NextResponse.json(
      { error: "Impossible d'enregistrer vos coordonnées pour le moment." },
      { status: 500 }
    );
  }
}

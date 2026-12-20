import { NextResponse } from "next/server";
import { z } from "zod";
import { writeAuditLog } from "@/lib/auth";
import { saveDeviceContact } from "@/lib/device-contact";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";
import { deriveDeviceMemberCode, getVipSession } from "@/lib/vip-auth";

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
    const { data: candidates } = await admin
      .from("devices")
      .select("id, mac_address")
      .neq("status", "banned")
      .order("last_seen_at", { ascending: false })
      .limit(5000);
    const normCode = session.code.toUpperCase();
    const found = (candidates || []).find(
      (c) => c.mac_address && deriveDeviceMemberCode(c.mac_address) === normCode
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
    const saved = await saveDeviceContact(admin, deviceId, {
      email: body.email,
      name: body.name,
      phone: body.phone,
    });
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
      },
    });
    return NextResponse.json({ ok: true, contact: saved });
  } catch (err) {
    console.error("[vip/contact] save failed:", err);
    return NextResponse.json(
      { error: "Impossible d'enregistrer vos coordonnées pour le moment." },
      { status: 500 }
    );
  }
}

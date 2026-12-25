import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePanelUser, writeAuditLog } from "@/lib/auth";
import { extractDeviceContact } from "@/lib/device-contact";
import { getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { deriveDeviceMemberCode } from "@/lib/vip-auth";
import {
  postBonusFollowupVipMessage,
  postPassEndingSoonVipMessage,
} from "@/lib/vip-bonus-email";
import { normalizeMailLocale, resolveWelcomeLocale } from "@/lib/welcome-email";

export const runtime = "nodejs";

const FollowupSchema = z.object({
  device_id: z.string().uuid(),
  tier: z.enum(["24h", "48h"]).default("48h"),
  expires_at: z.string().nullable().optional(),
  mode: z.enum(["auto", "ending", "followup"]).default("auto"),
});

export async function POST(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { profile } = auth;
  const ip = getClientIp(request);

  let body: z.infer<typeof FollowupSchema>;
  try {
    body = FollowupSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Paramètres invalides." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const [{ data: device, error: devErr }, { data: latestClaim }] = await Promise.all([
    admin
      .from("devices")
      .select("id, mac_address, member_code, country_code, note, contact_name, contact_email, contact_phone")
      .eq("id", body.device_id)
      .maybeSingle(),
    admin
      .from("vip_bonus_claims")
      .select("lang")
      .eq("device_id", body.device_id)
      .order("claimed_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  if (devErr || !device) {
    return NextResponse.json({ error: "Appareil introuvable." }, { status: 404 });
  }

  const contact = extractDeviceContact(device as unknown as Record<string, unknown>);
  const macNorm = device.mac_address ? String(device.mac_address).trim().toUpperCase() : "";
  const memberCode =
    (typeof device.member_code === "string" && device.member_code.trim()) ||
    (macNorm ? deriveDeviceMemberCode(macNorm) : "");
  const lang = latestClaim?.lang
    ? normalizeMailLocale(latestClaim.lang, device.country_code)
    : resolveWelcomeLocale(device.country_code);
  const durationHours = body.tier === "48h" ? 48 : 24;

  const endsAtDate =
    body.expires_at && Number.isFinite(Date.parse(body.expires_at))
      ? new Date(body.expires_at)
      : null;
  const resolvedMode =
    body.mode === "auto"
      ? endsAtDate && endsAtDate.getTime() <= Date.now()
        ? "followup"
        : "ending"
      : body.mode;

  const result =
    resolvedMode === "followup"
      ? await postBonusFollowupVipMessage(admin, {
          deviceId: device.id,
          macAddress: macNorm || null,
          memberCode,
          email: contact.email || "",
          name: contact.name || "",
          lang,
          durationHours,
        })
      : await postPassEndingSoonVipMessage(admin, {
          deviceId: device.id,
          macAddress: macNorm || null,
          memberCode,
          email: contact.email || "",
          name: contact.name || "",
          lang,
          endsAt: endsAtDate,
          durationHours,
        });

  if (!result.sent) {
    return NextResponse.json(
      { error: "Impossible d'envoyer le message dans la messagerie VIP." },
      { status: 500 }
    );
  }

  await writeAuditLog({
    actorId: profile.id,
    actorRole: "super_admin",
    action: "vip.pass_followup_manual_sent",
    targetType: "device",
    targetId: device.id,
    metadata: {
      mac: macNorm || null,
      member_code: memberCode,
      plan: body.tier,
      mode: resolvedMode,
      lang,
      ticket_id: result.ticketId,
      expires_at: body.expires_at || null,
    },
    ipAddress: ip,
  });

  return NextResponse.json({
    ok: true,
    sent: true,
    lang,
    mode: resolvedMode,
    ticket_id: result.ticketId,
  });
}

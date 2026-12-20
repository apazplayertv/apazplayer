import { NextResponse } from "next/server";
import { requirePanelUser, writeAuditLog } from "@/lib/auth";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { deriveDeviceMemberCode, issuePersonalVipCode } from "@/lib/vip-auth";
import { resolveWelcomeLocale, sendVipInviteEmail } from "@/lib/welcome-email";

export const runtime = "nodejs";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "Identifiant de paiement invalide." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const { data: payment } = await admin
    .from("payments")
    .select("id, kind, device_id, customer_email, metadata")
    .eq("id", id)
    .maybeSingle();

  if (!payment) {
    return NextResponse.json({ error: "Paiement introuvable." }, { status: 404 });
  }
  if (!payment.customer_email) {
    return NextResponse.json(
      { error: "Aucune adresse e-mail client associée à ce paiement." },
      { status: 400 }
    );
  }

  const meta = (payment.metadata || {}) as Record<string, unknown>;
  let macAddress: string | null =
    typeof meta.mac_address === "string" ? meta.mac_address : null;
  let countryCode: string | null = null;

  if (payment.device_id) {
    const { data: device } = await admin
      .from("devices")
      .select("mac_address, country_code")
      .eq("id", payment.device_id)
      .maybeSingle();
    if (device) {
      macAddress = device.mac_address || macAddress;
      countryCode = device.country_code || null;
    }
  } else if (macAddress) {
    const { data: device } = await admin
      .from("devices")
      .select("country_code")
      .eq("mac_address", macAddress)
      .maybeSingle();
    if (device) countryCode = device.country_code || null;
  }

  const locale = resolveWelcomeLocale(countryCode);
  const label = [payment.customer_email, macAddress || "", countryCode || ""]
    .filter(Boolean)
    .join(" · ");

  const code = macAddress
    ? deriveDeviceMemberCode(macAddress)
    : await issuePersonalVipCode({
        label: label || payment.customer_email,
        expiresInHours: 24 * 30,
        createdBy: auth.profile.id,
      });

  if (!code) {
    return NextResponse.json(
      { error: "Impossible de générer un code VIP personnel." },
      { status: 500 }
    );
  }

  try {
    const res = await sendVipInviteEmail({
      to: payment.customer_email,
      code,
      macAddress,
      locale,
    });
    if (!res.sent) {
      return NextResponse.json(
        { error: "Service e-mail non configuré sur le serveur." },
        { status: 500 }
      );
    }

    await writeAuditLog({
      actorId: auth.profile.id,
      actorRole: "super_admin",
      action: "admin.payment.vip_invite",
      targetType: "payment",
      targetId: payment.id,
      metadata: {
        to: payment.customer_email,
        code,
        locale: res.locale,
        mac: macAddress,
      },
    });

    return NextResponse.json({
      ok: true,
      to: payment.customer_email,
      code,
      locale: res.locale,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Échec de l'envoi de l'invitation VIP.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

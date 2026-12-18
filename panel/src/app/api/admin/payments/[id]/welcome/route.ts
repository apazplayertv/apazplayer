import { NextResponse } from "next/server";
import { requirePanelUser, writeAuditLog } from "@/lib/auth";
import { decryptString } from "@/lib/crypto";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { sendCustomerWelcomeEmail } from "@/lib/welcome-email";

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
    .select("id, provider, kind, amount_cents, currency, status, device_id, customer_email, metadata")
    .eq("id", id)
    .maybeSingle();

  if (!payment) {
    return NextResponse.json({ error: "Paiement introuvable." }, { status: 404 });
  }
  if (payment.kind !== "b2c_1y" && payment.kind !== "b2c_lifetime") {
    return NextResponse.json({ error: "Ce paiement n'est pas une licence client." }, { status: 400 });
  }
  if (!payment.customer_email) {
    return NextResponse.json({ error: "Aucune adresse e-mail client associée à ce paiement." }, { status: 400 });
  }

  const meta = (payment.metadata || {}) as Record<string, unknown>;
  let device: {
    id: string;
    mac_address: string;
    device_key_enc: string | null;
    device_key_iv: string | null;
    device_key_tag: string | null;
    country_code: string | null;
    city: string | null;
    platform: string | null;
    app_version: string | null;
  } | null = null;

  if (payment.device_id) {
    const { data } = await admin
      .from("devices")
      .select("id, mac_address, device_key_enc, device_key_iv, device_key_tag, country_code, city, platform, app_version")
      .eq("id", payment.device_id)
      .maybeSingle();
    if (data) device = data;
  }
  if (!device && typeof meta.mac_address === "string") {
    const { data } = await admin
      .from("devices")
      .select("id, mac_address, device_key_enc, device_key_iv, device_key_tag, country_code, city, platform, app_version")
      .eq("mac_address", meta.mac_address)
      .maybeSingle();
    if (data) device = data;
  }

  const macAddress =
    device?.mac_address || (typeof meta.mac_address === "string" ? meta.mac_address : "—");
  let plainDeviceKey: string | null = null;
  if (device?.device_key_enc && device?.device_key_iv && device?.device_key_tag) {
    try {
      plainDeviceKey = decryptString(device.device_key_enc, device.device_key_iv, device.device_key_tag);
    } catch {
      plainDeviceKey = null;
    }
  }

  try {
    const res = await sendCustomerWelcomeEmail({
      to: payment.customer_email,
      kind: payment.kind,
      macAddress,
      deviceKey: plainDeviceKey,
      amountCents: payment.amount_cents,
      currency: payment.currency,
      provider: payment.provider,
      countryCode: device?.country_code ?? null,
      city: device?.city ?? null,
      platform: device?.platform ?? null,
      appVersion: device?.app_version ?? null,
    });
    if (!res.sent) {
      return NextResponse.json({ error: "Service e-mail non configuré." }, { status: 500 });
    }

    await writeAuditLog({
      actorId: auth.profile.id,
      actorRole: "super_admin",
      action: "admin.payment.welcome_email",
      targetType: "payment",
      targetId: payment.id,
      metadata: { to: payment.customer_email, locale: res.locale, mac: macAddress },
    });

    return NextResponse.json({ ok: true, to: payment.customer_email, locale: res.locale });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Échec de l'envoi de l'e-mail.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

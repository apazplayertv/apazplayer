import { NextResponse } from "next/server";
import { z } from "zod";
import { saveDeviceContact } from "@/lib/device-contact";
import {
  createStripeCheckout,
  isStripeConfigured,
  type StripeCheckoutLineItem,
} from "@/lib/payments/stripe";
import { getPortalMultiPack, type PortalPlanCode } from "@/lib/portal-packs";
import { createSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";
import type { DeviceRow } from "@/lib/types";
import { deriveDeviceMemberCode, getVipSession } from "@/lib/vip-auth";

export const runtime = "nodejs";

const PlanCodeEnum = z.enum([
  "b2c_1y",
  "b2c_lifetime",
  "b2c_family_5",
  "b2c_home_10",
  "b2c_pro_20",
]);

const CartItemSchema = z.object({
  code: PlanCodeEnum,
  quantity: z.number().int().min(1).max(20).default(1),
});

const ContactSchema = z
  .object({
    name: z.string().trim().max(120).optional(),
    email: z.string().trim().max(160).optional(),
    phone: z.string().trim().max(60).optional(),
  })
  .optional();

const LicenseCheckoutSchema = z
  .object({
    plan_code: PlanCodeEnum.optional(),
    items: z.array(CartItemSchema).min(1).max(10).optional(),
    contact: ContactSchema,
  })
  .refine((d) => Boolean(d.plan_code) || Boolean(d.items && d.items.length > 0), {
    message: "Panier vide.",
  });

async function resolveMemberDevice(
  admin: ReturnType<typeof createSupabaseAdmin>,
  session: { code: string; deviceId: string | null; macAddress: string | null }
): Promise<DeviceRow | null> {
  if (session.deviceId) {
    const { data } = await admin
      .from("devices")
      .select("*")
      .eq("id", session.deviceId)
      .maybeSingle();
    if (data) return data as DeviceRow;
  }
  if (session.macAddress) {
    const { data } = await admin
      .from("devices")
      .select("*")
      .eq("mac_address", session.macAddress)
      .maybeSingle();
    if (data) return data as DeviceRow;
  }
  if (/^APZ-[A-Z2-9]{6}$/i.test(session.code)) {
    const { data: candidates } = await admin
      .from("devices")
      .select("*")
      .neq("status", "banned")
      .order("last_seen_at", { ascending: false })
      .limit(5000);
    const normCode = session.code.toUpperCase();
    const found = (candidates || []).find(
      (c) => c.mac_address && deriveDeviceMemberCode(c.mac_address) === normCode
    );
    if (found) return found as DeviceRow;
  }
  return null;
}

export async function POST(request: Request) {
  const session = await getVipSession();
  if (!session) {
    return NextResponse.json({ error: "Session membre requise." }, { status: 401 });
  }
  if (!isSupabaseConfigured() || !isStripeConfigured()) {
    return NextResponse.json({ error: "Paiement indisponible pour le moment." }, { status: 503 });
  }

  let body: z.infer<typeof LicenseCheckoutSchema>;
  try {
    body = LicenseCheckoutSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Offre invalide." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const device = await resolveMemberDevice(admin, session);
  if (!device) {
    return NextResponse.json(
      {
        error:
          "Aucun appareil lié à ce code membre. Ouvrez le Portail MAC pour activer votre appareil.",
      },
      { status: 404 }
    );
  }
  if (device.status === "banned") {
    return NextResponse.json({ error: "Cet appareil est banni." }, { status: 403 });
  }

  const rawItems: Array<{ code: PortalPlanCode; quantity: number }> =
    body.items && body.items.length > 0
      ? body.items
      : body.plan_code
        ? [{ code: body.plan_code, quantity: 1 }]
        : [];

  const mergedMap = new Map<PortalPlanCode, number>();
  for (const item of rawItems) {
    const isLicense = item.code === "b2c_1y" || item.code === "b2c_lifetime";
    const cur = mergedMap.get(item.code) || 0;
    mergedMap.set(item.code, isLicense ? 1 : Math.min(20, cur + item.quantity));
  }

  const has1y = mergedMap.has("b2c_1y");
  const hasLifetime = mergedMap.has("b2c_lifetime");
  if (has1y && hasLifetime) {
    return NextResponse.json(
      { error: "Choisissez une seule licence (1 An ou À Vie) dans le panier." },
      { status: 400 }
    );
  }

  const licenseCode: "b2c_1y" | "b2c_lifetime" | null = hasLifetime
    ? "b2c_lifetime"
    : has1y
      ? "b2c_1y"
      : null;

  if (licenseCode && device.status === "active_lifetime") {
    return NextResponse.json(
      { error: "Cet appareil dispose déjà d'une licence À Vie." },
      { status: 400 }
    );
  }

  const cleanContact = {
    name: body.contact?.name?.trim() || null,
    email: body.contact?.email?.trim() || null,
    phone: body.contact?.phone?.trim() || null,
  };
  if (cleanContact.name || cleanContact.email || cleanContact.phone) {
    try {
      await saveDeviceContact(admin, device.id, cleanContact);
    } catch (err) {
      console.error("[vip/license-checkout] saveDeviceContact failed:", err);
    }
  }

  const lineItems: StripeCheckoutLineItem[] = [];
  const cartSummary: Array<{
    code: PortalPlanCode;
    label: string;
    quantity: number;
    unit_cents: number;
    is_boutique: boolean;
  }> = [];
  let totalCents = 0;
  let currency = "EUR";
  const boutiqueLabels: string[] = [];

  for (const [code, qty] of mergedMap.entries()) {
    const multiPack = getPortalMultiPack(code);
    if (multiPack) {
      totalCents += multiPack.priceCents * qty;
      currency = multiPack.currency;
      boutiqueLabels.push(qty > 1 ? `${qty}× ${multiPack.shortLabel}` : multiPack.shortLabel);
      lineItems.push({
        name: `ApazPlayer — ${multiPack.label}`,
        description: multiPack.productTag,
        amountCents: multiPack.priceCents,
        quantity: qty,
      });
      cartSummary.push({
        code,
        label: multiPack.shortLabel,
        quantity: qty,
        unit_cents: multiPack.priceCents,
        is_boutique: true,
      });
    } else {
      const { data: dbPlan } = await admin
        .from("pricing_plans")
        .select("*")
        .eq("code", code)
        .eq("active", true)
        .maybeSingle();
      if (!dbPlan) {
        return NextResponse.json({ error: "Offre tarifaire introuvable." }, { status: 404 });
      }
      totalCents += dbPlan.price_cents;
      currency = dbPlan.currency || "EUR";
      lineItems.push({
        name: `ApazPlayer — ${dbPlan.label} (${device.mac_address})`,
        description:
          dbPlan.description || "Licence logicielle ApazPlayer (lecteur multimédia uniquement).",
        amountCents: dbPlan.price_cents,
        quantity: 1,
      });
      cartSummary.push({
        code,
        label: dbPlan.label,
        quantity: 1,
        unit_cents: dbPlan.price_cents,
        is_boutique: false,
      });
    }
  }

  if (totalCents <= 0 || lineItems.length === 0) {
    return NextResponse.json({ error: "Panier vide." }, { status: 400 });
  }

  const hasBoutique = boutiqueLabels.length > 0;
  const packLabel = hasBoutique ? boutiqueLabels.join(" + ") : null;
  const combinedLabel = [
    licenseCode === "b2c_lifetime"
      ? "Licence À Vie"
      : licenseCode === "b2c_1y"
        ? "Licence 1 An"
        : null,
    packLabel,
  ]
    .filter(Boolean)
    .join(" + ");

  const paymentKind: "b2c_1y" | "b2c_lifetime" = licenseCode || "b2c_lifetime";
  const skipLicenseActivation = !licenseCode;

  const baseUrl = (
    process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin
  ).replace(/\/+$/, "");

  const { data: payment, error: payErr } = await admin
    .from("payments")
    .insert({
      provider: "stripe",
      provider_order_id: `pending_${crypto.randomUUID()}`,
      kind: paymentKind,
      amount_cents: totalCents,
      currency,
      status: "pending",
      device_id: device.id,
      customer_email: cleanContact.email,
      metadata: {
        mac_address: device.mac_address,
        plan_code: licenseCode || cartSummary[0].code,
        cart_items: cartSummary,
        skip_license_activation: skipLicenseActivation,
        ...(hasBoutique
          ? {
              pack_label: packLabel,
              order_voucher: true,
              extra_vouchers_count: 1,
              manual_capture: true,
            }
          : {}),
        ...(cleanContact.name ? { contact_name: cleanContact.name } : {}),
        ...(cleanContact.email ? { contact_email: cleanContact.email } : {}),
        ...(cleanContact.phone ? { contact_phone: cleanContact.phone } : {}),
      },
    })
    .select("*")
    .single();

  if (payErr || !payment) {
    return NextResponse.json({ error: "Impossible d'initialiser le paiement." }, { status: 500 });
  }

  try {
    const checkout = await createStripeCheckout({
      paymentId: payment.id,
      kind: paymentKind,
      label: `${combinedLabel} (${device.mac_address})`,
      description: combinedLabel,
      amountCents: totalCents,
      currency,
      customerEmail: cleanContact.email || undefined,
      successUrl: `${baseUrl}/api/portal/stripe-return?session_id={CHECKOUT_SESSION_ID}&from=vip`,
      cancelUrl: `${baseUrl}/vip?canceled=1`,
      metadata: {
        device_id: device.id,
        mac_address: device.mac_address,
        ...(hasBoutique ? { manual_capture: "true" } : {}),
      },
      lineItems,
      captureMethod: hasBoutique ? "manual" : "automatic",
    });

    await admin
      .from("payments")
      .update({ provider_order_id: checkout.id })
      .eq("id", payment.id);

    return NextResponse.json({ checkout_url: checkout.url });
  } catch (err) {
    await admin.from("payments").update({ status: "failed" }).eq("id", payment.id);
    return NextResponse.json(
      { error: (err as Error).message || "Erreur prestataire de paiement." },
      { status: 502 }
    );
  }
}

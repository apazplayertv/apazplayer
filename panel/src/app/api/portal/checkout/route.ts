import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalDevice } from "@/lib/auth";
import { saveDeviceContact } from "@/lib/device-contact";
import {
  buildPayPalMeUrl,
  createPayPalOrder,
  getPayPalMeHandle,
  getPayPalMode,
} from "@/lib/payments/paypal";
import {
  createStripeCheckout,
  expireStripeCheckoutSession,
  retrieveStripeCheckoutSession,
  type StripeCheckoutLineItem,
} from "@/lib/payments/stripe";
import { getPortalMultiPack, type PortalPlanCode } from "@/lib/portal-packs";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { normalizeLang } from "@/lib/i18n";

// Public Client Portal (/portal) ONLY allows software licenses (1 Year / Lifetime).
// Hardware accessories (Hubs & Docks) are strictly restricted to authenticated Members on /vip.
const PlanCodeEnum = z.enum(["b2c_1y", "b2c_lifetime"]);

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

const CheckoutSchema = z
  .object({
    plan_code: PlanCodeEnum.optional(),
    items: z.array(CartItemSchema).min(1).max(10).optional(),
    provider: z.enum(["stripe", "paypal"]),
    contact: ContactSchema,
    lang: z.string().trim().max(16).optional(),
  })
  .refine((d) => Boolean(d.plan_code) || Boolean(d.items && d.items.length > 0), {
    message: "Panier vide.",
  });

export async function POST(request: Request) {
  const device = await getPortalDevice();
  if (!device) {
    return NextResponse.json({ error: "Session expirée." }, { status: 401 });
  }
  if (device.status === "banned") {
    return NextResponse.json({ error: "Cet appareil est banni." }, { status: 403 });
  }

  let body: z.infer<typeof CheckoutSchema>;
  try {
    body = CheckoutSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Paramètres de paiement invalides." }, { status: 400 });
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
      { error: "Cet appareil dispose déjà d'une licence À vie." },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdmin();

  const cleanContact = {
    name: body.contact?.name?.trim() || null,
    email: body.contact?.email?.trim() || null,
    phone: body.contact?.phone?.trim() || null,
  };
  if (cleanContact.name || cleanContact.email || cleanContact.phone) {
    try {
      await saveDeviceContact(admin, device.id, cleanContact);
    } catch (err) {
      console.error("[portal/checkout] saveDeviceContact failed:", err);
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
        description:
          multiPack.productTag ||
          "Assistance technique et accompagnement prioritaire ApazPlayer.",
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
      const unitCents = code === "b2c_lifetime" ? 999 : dbPlan.price_cents;
      totalCents += unitCents;
      currency = dbPlan.currency || "EUR";
      lineItems.push({
        name: `ApazPlayer — ${dbPlan.label} (${device.mac_address})`,
        description:
          dbPlan.description || "Licence logicielle ApazPlayer (lecteur multimédia uniquement).",
        amountCents: unitCents,
        quantity: 1,
      });
      cartSummary.push({
        code,
        label: dbPlan.label,
        quantity: 1,
        unit_cents: unitCents,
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

  if (body.provider === "paypal" && getPayPalMode() === "paypal_me") {
    const paypalMeUrl = buildPayPalMeUrl(totalCents, currency);
    return NextResponse.json({
      mode: "paypal_me",
      paypal_me_url: paypalMeUrl,
      paypal_me_handle: getPayPalMeHandle(),
      plan_code: licenseCode || cartSummary[0].code,
      plan_label: combinedLabel,
      amount_cents: totalCents,
      currency,
      reference: `${device.mac_address} - ${combinedLabel}`.slice(0, 80),
    });
  }

  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/+$/, "");

  const clientLang = normalizeLang(
    body.lang || request.headers.get("accept-language")?.split(",")[0] || "fr"
  );

  // Deduplicate Stripe Checkout sessions: reuse an identical open session for this device,
  // or expire/close stale pending Stripe sessions so the admin panel stays clean.
  if (body.provider === "stripe") {
    const requestedPlanCode = licenseCode || cartSummary[0].code;
    const { data: existingPending } = await admin
      .from("payments")
      .select("id, provider_order_id, kind, amount_cents, currency, customer_email, metadata, created_at")
      .eq("device_id", device.id)
      .eq("provider", "stripe")
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(5);

    for (const prev of existingPending || []) {
      const prevOrderId = typeof prev.provider_order_id === "string" ? prev.provider_order_id : "";
      const prevMeta = (prev.metadata && typeof prev.metadata === "object"
        ? prev.metadata
        : {}) as Record<string, unknown>;
      const prevPlanCode = typeof prevMeta.plan_code === "string" ? prevMeta.plan_code : null;
      const isSameCart =
        prevPlanCode === requestedPlanCode &&
        prev.amount_cents === totalCents &&
        (prev.currency || "EUR").toUpperCase() === currency.toUpperCase() &&
        (prev.customer_email || null) === (cleanContact.email || null);

      if (prevOrderId.startsWith("cs_")) {
        try {
          const insp = await retrieveStripeCheckoutSession(prevOrderId);
          const expiresMs = insp.expiresAt ? Date.parse(insp.expiresAt) : 0;
          const hasEnoughTimeLeft = expiresMs - Date.now() > 5 * 60 * 1000;
          if (
            isSameCart &&
            insp.status === "open" &&
            insp.paymentStatus === "unpaid" &&
            !insp.paymentIntentId &&
            insp.url &&
            hasEnoughTimeLeft
          ) {
            return NextResponse.json({ checkout_url: insp.url, reused: true });
          }

          if (insp.status === "open") {
            await expireStripeCheckoutSession(prevOrderId);
          }
          await admin
            .from("payments")
            .update({
              status: "failed",
              metadata: {
                ...prevMeta,
                expire_reason:
                  insp.status === "expired"
                    ? "checkout_session_expired"
                    : "replaced_by_new_checkout",
                expired_at: new Date().toISOString(),
              },
            })
            .eq("id", prev.id)
            .eq("status", "pending");
        } catch (err) {
          console.error("[portal/checkout] failed to inspect/expire previous stripe session:", err);
        }
      }
    }
  }

  const { data: payment, error: payErr } = await admin
    .from("payments")
    .insert({
      provider: body.provider,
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
        lang: clientLang,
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
    return NextResponse.json(
      { error: "Impossible d'initialiser le paiement." },
      { status: 500 }
    );
  }

  try {
    if (body.provider === "stripe") {
      const session = await createStripeCheckout({
        paymentId: payment.id,
        kind: paymentKind,
        label: `${combinedLabel} (${device.mac_address})`,
        description: combinedLabel,
        amountCents: totalCents,
        currency,
        customerEmail: cleanContact.email || undefined,
        locale: clientLang,
        successUrl: `${baseUrl}/api/portal/stripe-return?session_id={CHECKOUT_SESSION_ID}`,
        cancelUrl: `${baseUrl}/portal?payment=cancelled`,
        metadata: {
          device_id: device.id,
          mac_address: device.mac_address,
          lang: clientLang,
          ...(hasBoutique ? { manual_capture: "true" } : {}),
        },
        lineItems,
        captureMethod: hasBoutique ? "manual" : "automatic",
      });

      await admin
        .from("payments")
        .update({ provider_order_id: session.id })
        .eq("id", payment.id);

      return NextResponse.json({ checkout_url: session.url });
    } else {
      const order = await createPayPalOrder({
        paymentId: payment.id,
        label: `${combinedLabel} (${device.mac_address})`,
        amountCents: totalCents,
        currency,
        returnUrl: `${baseUrl}/api/portal/paypal-return`,
        cancelUrl: `${baseUrl}/portal?payment=cancelled`,
      });

      await admin
        .from("payments")
        .update({ provider_order_id: order.id })
        .eq("id", payment.id);

      return NextResponse.json({ checkout_url: order.approveUrl });
    }
  } catch (err) {
    await admin.from("payments").update({ status: "failed" }).eq("id", payment.id);
    return NextResponse.json(
      { error: (err as Error).message || "Erreur prestataire de paiement." },
      { status: 502 }
    );
  }
}

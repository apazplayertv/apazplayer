import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalDevice } from "@/lib/auth";
import { createPayPalOrder } from "@/lib/payments/paypal";
import { createStripeCheckout } from "@/lib/payments/stripe";
import { createSupabaseAdmin } from "@/lib/supabase/server";

const CheckoutSchema = z.object({
  plan_code: z.enum(["b2c_1y", "b2c_lifetime"]),
  provider: z.enum(["stripe", "paypal"]),
});

export async function POST(request: Request) {
  const device = await getPortalDevice();
  if (!device) {
    return NextResponse.json({ error: "Session expirée." }, { status: 401 });
  }
  if (device.status === "banned") {
    return NextResponse.json({ error: "Cet appareil est banni." }, { status: 403 });
  }
  if (device.status === "active_lifetime") {
    return NextResponse.json(
      { error: "Cet appareil dispose déjà d'une licence À vie." },
      { status: 400 }
    );
  }

  let body: z.infer<typeof CheckoutSchema>;
  try {
    body = CheckoutSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Paramètres de paiement invalides." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const { data: plan } = await admin
    .from("pricing_plans")
    .select("*")
    .eq("code", body.plan_code)
    .eq("active", true)
    .maybeSingle();

  if (!plan) {
    return NextResponse.json({ error: "Offre tarifaire introuvable." }, { status: 404 });
  }

  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/+$/, "");

  const { data: payment, error: payErr } = await admin
    .from("payments")
    .insert({
      provider: body.provider,
      provider_order_id: `pending_${crypto.randomUUID()}`,
      kind: plan.kind,
      amount_cents: plan.price_cents,
      currency: plan.currency,
      status: "pending",
      device_id: device.id,
      metadata: { mac_address: device.mac_address, plan_code: plan.code },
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
        kind: plan.kind,
        label: `${plan.label} (${device.mac_address})`,
        description: plan.description,
        amountCents: plan.price_cents,
        currency: plan.currency,
        successUrl: `${baseUrl}/api/portal/stripe-return?session_id={CHECKOUT_SESSION_ID}`,
        cancelUrl: `${baseUrl}/portal?payment=cancelled`,
        metadata: { device_id: device.id, mac_address: device.mac_address },
      });

      await admin
        .from("payments")
        .update({ provider_order_id: session.id })
        .eq("id", payment.id);

      return NextResponse.json({ checkout_url: session.url });
    } else {
      const order = await createPayPalOrder({
        paymentId: payment.id,
        label: `${plan.label} (${device.mac_address})`,
        amountCents: plan.price_cents,
        currency: plan.currency,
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

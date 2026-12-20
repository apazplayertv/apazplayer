import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePanelUser } from "@/lib/auth";
import { buildPayPalMeUrl, createPayPalOrder, getPayPalMeHandle, getPayPalMode } from "@/lib/payments/paypal";
import { createStripeCheckout } from "@/lib/payments/stripe";
import { createSupabaseAdmin } from "@/lib/supabase/server";

const ResellerCheckoutSchema = z.object({
  plan_code: z.string().min(2).max(40),
  provider: z.enum(["stripe", "paypal"]),
});

export async function POST(request: Request) {
  const auth = await requirePanelUser(["reseller", "sub_reseller", "super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { profile } = auth;
  if (profile.role === "sub_reseller") {
    return NextResponse.json(
      { error: "Les sous-revendeurs doivent recharger leurs crédits auprès de leur revendeur principal." },
      { status: 403 }
    );
  }

  let body: z.infer<typeof ResellerCheckoutSchema>;
  try {
    body = ResellerCheckoutSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Pack de crédits invalide." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const { data: plan } = await admin
    .from("pricing_plans")
    .select("*")
    .eq("code", body.plan_code)
    .eq("kind", "b2b_credits")
    .eq("active", true)
    .maybeSingle();

  if (!plan || plan.credits_granted <= 0) {
    return NextResponse.json({ error: "Pack de crédits introuvable." }, { status: 404 });
  }

  if (body.provider === "paypal" && getPayPalMode() === "paypal_me") {
    const paypalMeUrl = buildPayPalMeUrl(plan.price_cents, plan.currency);
    return NextResponse.json({
      mode: "paypal_me",
      paypal_me_url: paypalMeUrl,
      paypal_me_handle: getPayPalMeHandle(),
      plan_code: plan.code,
      plan_label: `${plan.label} (${plan.credits_granted} crédits)`,
      amount_cents: plan.price_cents,
      currency: plan.currency,
      reference: `Revendeur ${profile.email} - ${plan.credits_granted} credits`,
    });
  }

  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/+$/, "");

  const { data: payment, error: payErr } = await admin
    .from("payments")
    .insert({
      provider: body.provider,
      provider_order_id: `pending_${crypto.randomUUID()}`,
      kind: "b2b_credits",
      amount_cents: plan.price_cents,
      currency: plan.currency,
      status: "pending",
      reseller_id: profile.id,
      credits_amount: plan.credits_granted,
      customer_email: profile.email,
      metadata: { plan_code: plan.code },
    })
    .select("*")
    .single();

  if (payErr || !payment) {
    return NextResponse.json(
      { error: "Impossible de préparer le paiement." },
      { status: 500 }
    );
  }

  try {
    if (body.provider === "stripe") {
      const session = await createStripeCheckout({
        paymentId: payment.id,
        kind: "b2b_credits",
        label: `${plan.label} (${plan.credits_granted} crédits)`,
        description: plan.description,
        amountCents: plan.price_cents,
        currency: plan.currency,
        customerEmail: profile.email,
        successUrl: `${baseUrl}/api/reseller/stripe-return?session_id={CHECKOUT_SESSION_ID}`,
        cancelUrl: `${baseUrl}/reseller?payment=cancelled`,
        metadata: {
          reseller_id: profile.id,
          credits_amount: String(plan.credits_granted),
        },
      });
      await admin
        .from("payments")
        .update({ provider_order_id: session.id })
        .eq("id", payment.id);
      return NextResponse.json({ checkout_url: session.url });
    } else {
      const order = await createPayPalOrder({
        paymentId: payment.id,
        label: `${plan.label} (${plan.credits_granted} crédits)`,
        amountCents: plan.price_cents,
        currency: plan.currency,
        returnUrl: `${baseUrl}/api/reseller/paypal-return`,
        cancelUrl: `${baseUrl}/reseller?payment=cancelled`,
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

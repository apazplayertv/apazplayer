import { NextResponse } from "next/server";
import { requirePanelUser, writeAuditLog } from "@/lib/auth";
import { fulfillCompletedPayment } from "@/lib/payments/fulfillment";
import {
  captureStripePaymentIntent,
  getStripe,
  isStripeConfigured,
} from "@/lib/payments/stripe";
import { createSupabaseAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  if (!isStripeConfigured()) {
    return NextResponse.json({ error: "Stripe n'est pas configuré." }, { status: 503 });
  }

  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "Identifiant de paiement invalide." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const { data: payment } = await admin
    .from("payments")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!payment) {
    return NextResponse.json({ error: "Paiement introuvable." }, { status: 404 });
  }
  if (payment.status === "completed") {
    return NextResponse.json({ ok: true, already_captured: true });
  }

  const meta = (payment.metadata || {}) as Record<string, unknown>;
  let piId =
    typeof meta.stripe_payment_intent_id === "string" && meta.stripe_payment_intent_id.trim()
      ? meta.stripe_payment_intent_id.trim()
      : null;

  if (!piId && typeof payment.provider_order_id === "string" && payment.provider_order_id.startsWith("cs_")) {
    try {
      const session = await getStripe().checkout.sessions.retrieve(payment.provider_order_id);
      piId =
        typeof session.payment_intent === "string"
          ? session.payment_intent
          : session.payment_intent?.id || null;
    } catch (err) {
      console.error("[admin/capture] session lookup failed:", err);
    }
  }

  if (!piId) {
    return NextResponse.json(
      { error: "Empreinte Stripe (PaymentIntent) introuvable pour cette commande." },
      { status: 400 }
    );
  }

  try {
    const pi = await getStripe().paymentIntents.retrieve(piId);
    if (pi.status === "requires_capture") {
      await captureStripePaymentIntent(piId);
    } else if (pi.status !== "succeeded") {
      return NextResponse.json(
        { error: `Impossible d'encaisser : statut Stripe actuel = ${pi.status}.` },
        { status: 400 }
      );
    }

    await admin
      .from("payments")
      .update({
        metadata: {
          ...meta,
          stripe_payment_intent_id: piId,
          stripe_auth_status: "captured",
          stripe_captured_at: new Date().toISOString(),
          stripe_captured_by: auth.profile.id,
        },
      })
      .eq("id", payment.id);

    await fulfillCompletedPayment({
      paymentId: payment.id,
      providerEventId: `admin_capture_${piId}`,
      customerEmail: payment.customer_email,
    });

    await writeAuditLog({
      actorId: auth.profile.id,
      actorRole: "super_admin",
      action: "admin.stripe.capture",
      targetType: "payment",
      targetId: payment.id,
      metadata: {
        stripe_payment_intent_id: piId,
        tracking_code: meta.order_ticket_code || null,
        amount_cents: payment.amount_cents,
      },
    });

    return NextResponse.json({ ok: true, captured: true, payment_intent_id: piId });
  } catch (err) {
    console.error("[admin/capture] Stripe capture failed:", err);
    return NextResponse.json(
      { error: (err as Error).message || "Échec de la capture Stripe." },
      { status: 502 }
    );
  }
}

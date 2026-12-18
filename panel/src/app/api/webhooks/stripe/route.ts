import { NextResponse } from "next/server";
import { getStripe } from "@/lib/payments/stripe";
import { fulfillCompletedPayment } from "@/lib/payments/fulfillment";
import { writeAuditLog } from "@/lib/auth";
import { getMailConfig, sendSupportEmail } from "@/lib/mail";

async function notifyAdminStripeAlert(subject: string, lines: string[]) {
  const cfg = getMailConfig();
  if (!cfg) return;
  try {
    await sendSupportEmail({
      to: cfg.user,
      subject,
      badge: "ALERTE STRIPE",
      headline: subject,
      includeSignature: true,
      ctaLabel: "Ouvrir le panel Admin",
      ctaUrl: "https://panel.apazplayer.com/admin",
      text: lines.join("\n"),
    });
  } catch (err) {
    console.error("[stripe webhook] admin alert email failed:", err);
  }
}

export async function POST(request: Request) {
  const sig = request.headers.get("stripe-signature");
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!sig || !webhookSecret) {
    return NextResponse.json(
      { error: "Signature ou secret webhook Stripe manquant." },
      { status: 400 }
    );
  }

  const rawBody = await request.text();
  let event;
  try {
    event = getStripe().webhooks.constructEvent(rawBody, sig, webhookSecret);
  } catch (err) {
    return NextResponse.json(
      { error: `Signature Stripe invalide: ${(err as Error).message}` },
      { status: 400 }
    );
  }

  try {
    if (
      event.type === "checkout.session.completed" ||
      event.type === "checkout.session.async_payment_succeeded"
    ) {
      const session = event.data.object;
      const paymentId = session.metadata?.payment_id;
      if (
        paymentId &&
        (session.payment_status === "paid" ||
          event.type === "checkout.session.async_payment_succeeded")
      ) {
        await fulfillCompletedPayment({
          paymentId,
          providerEventId: event.id,
          customerEmail: session.customer_details?.email || session.customer_email,
        });
      }
    } else if (event.type === "charge.refunded") {
      const charge = event.data.object;
      const amount = ((charge.amount_refunded || 0) / 100).toFixed(2).replace(".", ",");
      await writeAuditLog({
        actorRole: "payment_webhook",
        action: "payment.stripe.refunded",
        targetType: "payment",
        targetId: charge.id,
        metadata: {
          amount_refunded: charge.amount_refunded,
          currency: charge.currency,
          email: charge.billing_details?.email || charge.receipt_email,
        },
      });
      await notifyAdminStripeAlert(`Remboursement Stripe (${amount} ${(charge.currency || "eur").toUpperCase()})`, [
        "Un remboursement Stripe vient d'être enregistré :",
        "",
        `Charge ID : ${charge.id}`,
        `Montant remboursé : ${amount} ${(charge.currency || "eur").toUpperCase()}`,
        `E-mail : ${charge.billing_details?.email || charge.receipt_email || "Non renseigné"}`,
        "",
        "Pensez à vérifier si des crédits revendeur ou une licence doivent être ajustés manuellement.",
      ]);
    } else if (event.type === "charge.dispute.created") {
      const dispute = event.data.object;
      const amount = ((dispute.amount || 0) / 100).toFixed(2).replace(".", ",");
      await writeAuditLog({
        actorRole: "payment_webhook",
        action: "payment.stripe.dispute",
        targetType: "payment",
        targetId: dispute.id,
        metadata: {
          charge_id: typeof dispute.charge === "string" ? dispute.charge : dispute.charge?.id,
          amount: dispute.amount,
          reason: dispute.reason,
        },
      });
      await notifyAdminStripeAlert(`Litige Stripe ouvert (${amount} ${(dispute.currency || "eur").toUpperCase()})`, [
        "Un litige (chargeback) Stripe vient d'être ouvert :",
        "",
        `Dispute ID : ${dispute.id}`,
        `Motif : ${dispute.reason}`,
        `Montant : ${amount} ${(dispute.currency || "eur").toUpperCase()}`,
        "",
        "Vérifiez le compte concerné dans le panel Admin.",
      ]);
    }
    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("[stripe webhook] fulfillment error:", err);
    return NextResponse.json(
      { error: "Erreur traitement webhook Stripe." },
      { status: 500 }
    );
  }
}

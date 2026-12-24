import { NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth";
import { verifyStripeCheckoutSession } from "@/lib/payments/stripe";
import {
  fulfillCompletedPayment,
  recordAuthorizedBoutiquePayment,
} from "@/lib/payments/fulfillment";
import { sendAdminTelegramAlert } from "@/lib/telegram";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const sessionId = url.searchParams.get("session_id")?.trim();
  const fromVip = url.searchParams.get("from") === "vip";
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || url.origin).replace(/\/+$/, "");

  if (!sessionId || !sessionId.startsWith("cs_")) {
    return NextResponse.redirect(fromVip ? `${baseUrl}/vip?canceled=1` : `${baseUrl}/portal?payment=error`);
  }

  try {
    const verified = await verifyStripeCheckoutSession(sessionId);
    if (verified.authorized && verified.paymentId && verified.paymentIntentId) {
      await recordAuthorizedBoutiquePayment({
        paymentId: verified.paymentId,
        paymentIntentId: verified.paymentIntentId,
        customerEmail: verified.customerEmail,
        customerName: verified.customerName,
      });
      return NextResponse.redirect(
        fromVip ? `${baseUrl}/vip?paid=1` : `${baseUrl}/portal?payment=pending&provider=stripe`
      );
    }
    if (
      verified.paid &&
      verified.paymentId &&
      (verified.kind === "b2c_1y" || verified.kind === "b2c_lifetime")
    ) {
      await fulfillCompletedPayment({
        paymentId: verified.paymentId,
        providerEventId: `stripe_cs_${sessionId}`,
        customerEmail: verified.customerEmail,
        customerName: verified.customerName,
      });
      return NextResponse.redirect(
        fromVip ? `${baseUrl}/vip?paid=1` : `${baseUrl}/portal?payment=success&provider=stripe`
      );
    }
    return NextResponse.redirect(
      fromVip ? `${baseUrl}/vip?paid=1` : `${baseUrl}/portal?payment=pending&provider=stripe`
    );
  } catch (err) {
    console.error("[portal stripe-return] error:", err);
    const errObj = err as { message?: string; code?: string } | null;
    const errMsg = errObj?.message || String(err);
    await Promise.all([
      writeAuditLog({
        actorRole: "payment_webhook",
        action: "payment.stripe.return_error",
        targetType: "payment",
        targetId: sessionId,
        metadata: {
          session_id: sessionId,
          from_vip: fromVip,
          error_code: errObj?.code || null,
          error_message: errMsg,
        },
      }).catch(() => {}),
      sendAdminTelegramAlert({
        title: "🚨 ERREUR RETOUR STRIPE (/api/portal/stripe-return)",
        lines: [
          `Session : ${sessionId}`,
          `Origine : ${fromVip ? "Espace VIP" : "Portail"}`,
          `Erreur : ${errObj?.code ? `[${errObj.code}] ` : ""}${errMsg}`,
        ],
        ctaLabel: "Ouvrir le panel Admin",
        ctaUrl: "https://panel.apazplayer.com/admin",
      }).catch(() => {}),
    ]);
    return NextResponse.redirect(fromVip ? `${baseUrl}/vip?canceled=1` : `${baseUrl}/portal?payment=error`);
  }
}

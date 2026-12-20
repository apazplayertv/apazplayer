import { NextResponse } from "next/server";
import { verifyStripeCheckoutSession } from "@/lib/payments/stripe";
import {
  fulfillCompletedPayment,
  recordAuthorizedBoutiquePayment,
} from "@/lib/payments/fulfillment";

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
    return NextResponse.redirect(fromVip ? `${baseUrl}/vip?canceled=1` : `${baseUrl}/portal?payment=error`);
  }
}

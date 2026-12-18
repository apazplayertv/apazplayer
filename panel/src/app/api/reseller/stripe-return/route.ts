import { NextResponse } from "next/server";
import { verifyStripeCheckoutSession } from "@/lib/payments/stripe";
import { fulfillCompletedPayment } from "@/lib/payments/fulfillment";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const sessionId = url.searchParams.get("session_id")?.trim();
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || url.origin).replace(/\/+$/, "");

  if (!sessionId || !sessionId.startsWith("cs_")) {
    return NextResponse.redirect(`${baseUrl}/reseller?payment=error`);
  }

  try {
    const verified = await verifyStripeCheckoutSession(sessionId);
    if (verified.paid && verified.paymentId && verified.kind === "b2b_credits") {
      await fulfillCompletedPayment({
        paymentId: verified.paymentId,
        providerEventId: `stripe_cs_${sessionId}`,
        customerEmail: verified.customerEmail,
      });
      return NextResponse.redirect(`${baseUrl}/reseller?payment=success&provider=stripe`);
    }
    return NextResponse.redirect(`${baseUrl}/reseller?payment=pending&provider=stripe`);
  } catch (err) {
    console.error("[reseller stripe-return] error:", err);
    return NextResponse.redirect(`${baseUrl}/reseller?payment=error`);
  }
}

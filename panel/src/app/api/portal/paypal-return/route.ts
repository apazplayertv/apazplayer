import { NextResponse } from "next/server";
import { capturePayPalOrder } from "@/lib/payments/paypal";
import { fulfillCompletedPayment } from "@/lib/payments/fulfillment";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const orderId = url.searchParams.get("token");
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || url.origin).replace(/\/+$/, "");

  if (!orderId) {
    return NextResponse.redirect(`${baseUrl}/portal?payment=error`);
  }

  try {
    const captured = await capturePayPalOrder(orderId);
    if (captured.status === "COMPLETED" && captured.paymentId) {
      await fulfillCompletedPayment({
        paymentId: captured.paymentId,
        providerEventId: captured.captureId ? `pp_cap_${captured.captureId}` : null,
        customerEmail: captured.payerEmail,
      });
      return NextResponse.redirect(`${baseUrl}/portal?payment=success&provider=paypal`);
    }
    return NextResponse.redirect(`${baseUrl}/portal?payment=pending`);
  } catch (err) {
    console.error("[portal paypal-return] error:", err);
    return NextResponse.redirect(`${baseUrl}/portal?payment=error`);
  }
}

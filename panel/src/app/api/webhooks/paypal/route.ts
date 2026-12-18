import { NextResponse } from "next/server";
import { verifyPayPalWebhookSignature } from "@/lib/payments/paypal";
import { fulfillCompletedPayment } from "@/lib/payments/fulfillment";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const valid = await verifyPayPalWebhookSignature({
    headers: request.headers,
    rawBody,
  });

  if (!valid) {
    return NextResponse.json(
      { error: "Signature webhook PayPal invalide." },
      { status: 400 }
    );
  }

  try {
    const event = JSON.parse(rawBody) as {
      id?: string;
      event_type?: string;
      resource?: {
        custom_id?: string;
        payer?: { email_address?: string };
        purchase_units?: Array<{ custom_id?: string }>;
      };
    };

    if (
      event.event_type === "PAYMENT.CAPTURE.COMPLETED" ||
      event.event_type === "CHECKOUT.ORDER.APPROVED"
    ) {
      const paymentId =
        event.resource?.custom_id || event.resource?.purchase_units?.[0]?.custom_id;
      if (paymentId) {
        await fulfillCompletedPayment({
          paymentId,
          providerEventId: event.id || null,
          customerEmail: event.resource?.payer?.email_address || null,
        });
      }
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("[paypal webhook] error:", err);
    return NextResponse.json(
      { error: "Erreur traitement webhook PayPal." },
      { status: 500 }
    );
  }
}

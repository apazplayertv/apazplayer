import { NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth";
import { verifyPayPalWebhookSignature } from "@/lib/payments/paypal";
import { fulfillCompletedPayment } from "@/lib/payments/fulfillment";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { sendAdminTelegramAlert } from "@/lib/telegram";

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
        id?: string;
        status?: string;
        custom_id?: string;
        amount?: { value?: string; currency_code?: string };
        payer?: { email_address?: string };
        purchase_units?: Array<{ custom_id?: string }>;
      };
    };

    // Ne jamais activer sur CHECKOUT.ORDER.APPROVED (fonds non capturés).
    // Uniquement sur PAYMENT.CAPTURE.COMPLETED avec statut COMPLETED et montant vérifié.
    if (event.event_type === "PAYMENT.CAPTURE.COMPLETED") {
      if (event.resource?.status && event.resource.status.toUpperCase() !== "COMPLETED") {
        return NextResponse.json({ received: true, ignored: "capture_not_completed" });
      }

      const paymentId =
        event.resource?.custom_id || event.resource?.purchase_units?.[0]?.custom_id;
      if (paymentId) {
        const admin = createSupabaseAdmin();
        const { data: expectedPayment } = await admin
          .from("payments")
          .select("amount_cents, currency")
          .eq("id", paymentId)
          .maybeSingle();

        if (!expectedPayment) {
          console.warn("[paypal webhook] payment not found:", paymentId);
          return NextResponse.json({ received: true, ignored: "payment_not_found" });
        }

        const capturedValue = event.resource?.amount?.value;
        const capturedCurrency = event.resource?.amount?.currency_code;
        if (capturedValue !== undefined && capturedCurrency !== undefined) {
          const capturedCents = Math.round(Number.parseFloat(capturedValue) * 100);
          const expectedCents = Number(expectedPayment.amount_cents);
          const expectedCurrency = String(expectedPayment.currency || "EUR").toUpperCase();
          if (
            !Number.isFinite(capturedCents) ||
            capturedCents < expectedCents ||
            capturedCurrency.toUpperCase() !== expectedCurrency
          ) {
            console.error("[paypal webhook] amount/currency mismatch:", {
              paymentId,
              capturedCents,
              expectedCents,
              capturedCurrency,
              expectedCurrency,
            });
            return NextResponse.json(
              { error: "Montant ou devise PayPal incohérent." },
              { status: 400 }
            );
          }
        }

        const captureId = event.resource?.id;
        await fulfillCompletedPayment({
          paymentId,
          providerEventId: captureId ? `pp_cap_${captureId}` : event.id || null,
          customerEmail: event.resource?.payer?.email_address || null,
        });
      }
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("[paypal webhook] error:", err);
    const errObj = err as { message?: string; code?: string } | null;
    const errMsg = errObj?.message || String(err);
    await Promise.all([
      writeAuditLog({
        actorRole: "payment_webhook",
        action: "payment.paypal.webhook_error",
        targetType: "payment",
        targetId: "paypal_webhook",
        metadata: {
          error_code: errObj?.code || null,
          error_message: errMsg,
        },
      }).catch(() => {}),
      sendAdminTelegramAlert({
        title: "🚨 ERREUR WEBHOOK PAYPAL",
        lines: [
          "Le traitement d'un webhook PayPal a échoué (HTTP 500) :",
          `Erreur : ${errObj?.code ? `[${errObj.code}] ` : ""}${errMsg}`,
        ],
        ctaLabel: "Ouvrir le panel Admin",
        ctaUrl: "https://panel.apazplayer.com/admin",
      }).catch(() => {}),
    ]);
    return NextResponse.json(
      { error: "Erreur traitement webhook PayPal." },
      { status: 500 }
    );
  }
}

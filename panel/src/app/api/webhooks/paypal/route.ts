import { NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth";
import { verifyPayPalWebhookSignature } from "@/lib/payments/paypal";
import { fulfillCompletedPayment } from "@/lib/payments/fulfillment";
import { revokePaymentEntitlements } from "@/lib/payments/revocation";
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
    } else if (
      event.event_type === "PAYMENT.CAPTURE.REFUNDED" ||
      event.event_type === "PAYMENT.CAPTURE.REVERSED"
    ) {
      const admin = createSupabaseAdmin();
      const paymentIdHint =
        event.resource?.custom_id || event.resource?.purchase_units?.[0]?.custom_id || null;
      const resourceId = event.resource?.id || null;

      let matchedPayment: {
        id: string;
        kind: string;
        status: string;
        device_id: string | null;
        metadata: Record<string, unknown> | null;
      } | null = null;

      if (paymentIdHint) {
        const { data } = await admin
          .from("payments")
          .select("id, kind, status, device_id, metadata")
          .eq("id", paymentIdHint)
          .maybeSingle();
        matchedPayment = data;
      }
      if (!matchedPayment && resourceId) {
        const { data } = await admin
          .from("payments")
          .select("id, kind, status, device_id, metadata")
          .eq("provider", "paypal")
          .eq("provider_event_id", `pp_cap_${resourceId}`)
          .maybeSingle();
        matchedPayment = data;
      }

      let revokeLines: string[] = [];
      if (matchedPayment) {
        const prevMeta =
          matchedPayment.metadata && typeof matchedPayment.metadata === "object"
            ? matchedPayment.metadata
            : {};
        const nowIso = new Date().toISOString();

        if (matchedPayment.status !== "refunded") {
          await admin
            .from("payments")
            .update({
              status: "refunded",
              metadata: {
                ...prevMeta,
                paypal_refund_event_id: event.id || null,
                paypal_refund_event_type: event.event_type,
                refunded_at: nowIso,
              },
            })
            .eq("id", matchedPayment.id);
        }

        const revocation = await revokePaymentEntitlements({
          admin,
          payment: matchedPayment,
          reason: event.event_type === "PAYMENT.CAPTURE.REVERSED" ? "dispute" : "refund",
          nowIso,
        });
        revokeLines = revocation.summaryLines;
      }

      await writeAuditLog({
        actorRole: "payment_webhook",
        action: "payment.paypal.refunded",
        targetType: "payment",
        targetId: matchedPayment?.id || resourceId || event.id || "paypal_refund",
        metadata: {
          paypal_event_id: event.id || null,
          paypal_event_type: event.event_type,
          payment_id: matchedPayment?.id || null,
          revocation_summary: revokeLines,
        },
      });

      await sendAdminTelegramAlert({
        title: `🔄 Remboursement PayPal (${event.event_type})`,
        lines: [
          matchedPayment
            ? `Payment ID (panel) : ${matchedPayment.id} (${matchedPayment.kind})`
            : "Paiement non retrouvé automatiquement dans public.payments.",
          "",
          ...(revokeLines.length > 0
            ? revokeLines
            : ["Vérifiez manuellement la licence et les clés associées."]),
        ],
        ctaLabel: "Ouvrir le panel Admin",
        ctaUrl: "https://panel.apazplayer.com/admin",
      }).catch(() => {});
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

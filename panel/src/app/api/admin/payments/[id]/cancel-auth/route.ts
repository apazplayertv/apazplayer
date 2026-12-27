import { NextResponse } from "next/server";
import { requirePanelUser, writeAuditLog } from "@/lib/auth";
import {
  cancelStripePaymentIntent,
  getStripe,
  isStripeConfigured,
} from "@/lib/payments/stripe";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import type { MailLocale } from "@/lib/mail";
import { normalizeMailLocale } from "@/lib/welcome-email";

export const runtime = "nodejs";

const CANCEL_AUTH_MESSAGE: Record<MailLocale, string> = {
  fr: "❌ Empreinte Stripe annulée manuellement par l'équipe. Aucun montant n'a été débité sur votre carte.",
  en: "❌ Stripe pre-authorization cancelled by our team. No amount has been charged to your card.",
  es: "❌ Preautorización de Stripe cancelada por nuestro equipo. No se ha realizado ningún cargo en tu tarjeta.",
  pt: "❌ Pré-autorização do Stripe cancelada pela nossa equipe. Nenhum valor foi cobrado no seu cartão.",
  ar: "❌ تم إلغاء الحجز المبدئي في Stripe من قِبل فريقنا. لم يتم خصم أي مبلغ من بطاقتك.",
  ja: "❌ Stripeの仮押さえは担当チームによりキャンセルされました。カードへの請求は一切発生していません。",
  zh: "❌ 我们的团队已取消 Stripe 预授权。您的银行卡未被扣款。",
  ru: "❌ Предавторизация Stripe отменена нашей командой. С вашей карты ничего не списано.",
  de: "❌ Stripe-Vorautorisierung wurde von unserem Team storniert. Ihrer Karte wurde kein Betrag belastet.",
  it: "❌ Pre-autorizzazione Stripe annullata dal nostro team. Nessun importo è stato addebitato sulla tua carta.",
  nl: "❌ Stripe-pre-autorisatie geannuleerd door ons team. Er is geen bedrag van je kaart afgeschreven.",
  pl: "❌ Preautoryzacja Stripe została anulowana przez nasz zespół. Żadna kwota nie została pobrana z Twojej karty.",
  tr: "❌ Stripe ön provizyonu ekibimiz tarafından iptal edildi. Kartınızdan herhangi bir tutar çekilmedi.",
};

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
    return NextResponse.json(
      { error: "Ce paiement a déjà été encaissé." },
      { status: 400 }
    );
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
      console.error("[admin/cancel-auth] session lookup failed:", err);
    }
  }

  try {
    if (piId) {
      const pi = await getStripe().paymentIntents.retrieve(piId);
      if (pi.status === "requires_capture" || pi.status === "requires_payment_method" || pi.status === "requires_confirmation") {
        await cancelStripePaymentIntent(piId);
      }
    }

    const cancelledAt = new Date().toISOString();
    await admin
      .from("payments")
      .update({
        status: "cancelled",
        metadata: {
          ...meta,
          stripe_payment_intent_id: piId,
          stripe_auth_status: "cancelled",
          stripe_cancelled_at: cancelledAt,
          stripe_cancelled_by: auth.profile.id,
        },
      })
      .eq("id", payment.id);

    const orderCode =
      typeof meta.order_ticket_code === "string" ? meta.order_ticket_code.trim() : null;
    if (orderCode) {
      const { data: ticket } = await admin
        .from("support_tickets")
        .select("id")
        .eq("ticket_code", orderCode)
        .maybeSingle();
      if (ticket?.id) {
        let countryCode: string | null = null;
        if (payment.device_id) {
          const { data: dev } = await admin
            .from("devices")
            .select("country_code")
            .eq("id", payment.device_id)
            .maybeSingle();
          if (dev && typeof dev.country_code === "string") countryCode = dev.country_code;
        }
        const locale = normalizeMailLocale(
          typeof meta.lang === "string" ? meta.lang : null,
          countryCode
        );
        await admin.from("support_messages").insert({
          ticket_id: ticket.id,
          sender: "admin",
          body: CANCEL_AUTH_MESSAGE[locale],
        });
        await admin
          .from("support_tickets")
          .update({
            status: "resolved",
            unread_by_admin: false,
            unread_by_user: true,
            updated_at: cancelledAt,
          })
          .eq("id", ticket.id);
      }
    }

    await writeAuditLog({
      actorId: auth.profile.id,
      actorRole: "super_admin",
      action: "admin.stripe.cancel_auth",
      targetType: "payment",
      targetId: payment.id,
      metadata: {
        stripe_payment_intent_id: piId,
        tracking_code: orderCode,
        amount_cents: payment.amount_cents,
      },
    });

    return NextResponse.json({ ok: true, cancelled: true });
  } catch (err) {
    console.error("[admin/cancel-auth] Stripe cancel failed:", err);
    return NextResponse.json(
      { error: (err as Error).message || "Échec de l'annulation Stripe." },
      { status: 502 }
    );
  }
}

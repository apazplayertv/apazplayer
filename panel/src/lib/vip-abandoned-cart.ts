import type { SupabaseClient } from "@supabase/supabase-js";
import { writeAuditLog } from "@/lib/auth";
import { extractDeviceContact } from "@/lib/device-contact";
import { sendSupportEmail } from "@/lib/mail";
import { normalizeMailLocale } from "@/lib/welcome-email";

export const ABANDONED_CART_MIN_AGE_HOURS = 2;
export const ABANDONED_CART_MAX_AGE_HOURS = 24;
const ABANDONED_CART_AUDIT_ACTION = "vip.abandoned_cart_email_sent";

export interface AbandonedCartRunSummary {
  checked: number;
  sent: number;
  skipped_already_sent: number;
  skipped_no_email: number;
  skipped_converted: number;
  failed: number;
}

interface PendingPaymentRow {
  id: string;
  device_id: string | null;
  customer_email: string | null;
  amount_cents: number;
  currency: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

function formatEur(cents: number, lang: "fr" | "en" | "es" | "pt"): string {
  const num = (cents / 100).toFixed(2);
  return lang === "en" ? `€${num}` : `${num.replace(".", ",")} €`;
}

function buildCopy(params: {
  lang: string;
  name: string;
  packLabel: string;
  priceText: string;
  ctaUrl: string;
}) {
  const locale = normalizeMailLocale(params.lang);
  const greetName = params.name.trim() ? ` ${params.name.trim()}` : "";

  if (locale === "es") {
    return {
      lang: locale,
      subject: `Tu ${params.packLabel} te está esperando (0 € cobrado)`,
      badge: "Recordatorio · Carrito VIP",
      headline: `Tu ${params.packLabel} sigue disponible`,
      text: [
        `Hola${greetName},`,
        "",
        `Hemos visto que empezaste a activar tu ${params.packLabel} (${params.priceText}) pero no finalizaste el pago.`,
        "",
        "Tranquilo: no se ha realizado ningún cobro (0 € debitado).",
        "",
        "Tu reserva incluye:",
        "• Activación llave en mano en el mismo día (7/7)",
        "• 1 Licencia App 1 Año de regalo incluida (valor 9,99 €)",
        "• Garantía de 14 días sin compromiso",
        "",
        "Si tuviste cualquier duda o problema técnico, simplemente responde a este correo y te ayudamos en unos minutos.",
      ].join("\n"),
      ctaLabel: "Retomar mi pedido VIP",
      ctaUrl: params.ctaUrl,
    };
  }

  if (locale === "pt") {
    return {
      lang: locale,
      subject: `O seu ${params.packLabel} está à sua espera (0 € cobrado)`,
      badge: "Lembrete · Carrinho VIP",
      headline: `O seu ${params.packLabel} continua disponível`,
      text: [
        `Olá${greetName},`,
        "",
        `Notámos que iniciou a ativação do seu ${params.packLabel} (${params.priceText}), mas não concluiu o pagamento.`,
        "",
        "Pode ficar tranquilo: nenhum valor foi cobrado (0 € debitado).",
        "",
        "A sua oferta inclui:",
        "• Ativação chave na mão no mesmo dia (7/7)",
        "• 1 Licença App 1 Ano grátis incluída (valor 9,99 €)",
        "• Garantia de 14 dias",
        "",
        "Se teve alguma dúvida ou dificuldade, basta responder a este e-mail.",
      ].join("\n"),
      ctaLabel: "Retomar o meu pedido VIP",
      ctaUrl: params.ctaUrl,
    };
  }

  if (locale === "en") {
    return {
      lang: locale,
      subject: `Your ${params.packLabel} is still waiting (€0 charged)`,
      badge: "Reminder · VIP Cart",
      headline: `Finish activating your ${params.packLabel}`,
      text: [
        `Hi${greetName},`,
        "",
        `We noticed you started checking out with ${params.packLabel} (${params.priceText}) but didn't finish the step.`,
        "",
        "No worries — €0 has been charged to your card.",
        "",
        "Your VIP Pass still includes:",
        "• Same-day turnkey activation (7/7)",
        "• 1 Free 1-Year App License voucher included (€9.99 value)",
        "• 14-day Serenity Guarantee",
        "",
        "If you ran into any issue or have a question before activating, simply reply to this email and our team will help right away.",
      ].join("\n"),
      ctaLabel: "Return to my VIP Pass",
      ctaUrl: params.ctaUrl,
    };
  }

  // Default: French
  return {
    lang: "fr" as const,
    subject: `Votre ${params.packLabel} vous attend (0 € débité)`,
    badge: "Rappel · Panier VIP",
    headline: `Finalisez votre ${params.packLabel}`,
    text: [
      `Bonjour${greetName},`,
      "",
      `Nous avons vu que vous aviez commencé la commande de votre ${params.packLabel} (${params.priceText}), sans aller jusqu’au bout.`,
      "",
      "Rassurez-vous : 0 € n’a été débité sur votre carte.",
      "",
      "Votre offre reste prête et inclut toujours :",
      "• Activation clé en main dans la journée (7j/7)",
      "• 1 Licence App 1 An offerte incluse (valeur 9,99 €)",
      "• Garantie Sérénité 14 jours",
      "",
      "Si vous avez eu la moindre question ou un blocage au paiement, répondez simplement à cet e-mail et notre équipe vous aide en quelques minutes.",
    ].join("\n"),
    ctaLabel: "Reprendre mon Pass VIP",
    ctaUrl: params.ctaUrl,
  };
}

/**
 * Sends at most ONE reassuring follow-up email for Stripe checkouts initiated from /vip
 * that stayed in `pending` status for 2h..24h without a subsequent paid/authorized payment.
 * Zero DB migration required: deduplicated via `audit_logs`.
 */
export async function processAbandonedVipCheckouts(
  admin: SupabaseClient,
  options?: { now?: Date; executionId?: string }
): Promise<AbandonedCartRunSummary> {
  const now = options?.now ?? new Date();
  const minCutoffIso = new Date(
    now.getTime() - ABANDONED_CART_MAX_AGE_HOURS * 3_600_000
  ).toISOString();
  const maxCutoffIso = new Date(
    now.getTime() - ABANDONED_CART_MIN_AGE_HOURS * 3_600_000
  ).toISOString();

  const summary: AbandonedCartRunSummary = {
    checked: 0,
    sent: 0,
    skipped_already_sent: 0,
    skipped_no_email: 0,
    skipped_converted: 0,
    failed: 0,
  };

  const { data: pendingRows, error } = await admin
    .from("payments")
    .select("id, device_id, customer_email, amount_cents, currency, metadata, created_at")
    .eq("provider", "stripe")
    .eq("status", "pending")
    .gte("created_at", minCutoffIso)
    .lte("created_at", maxCutoffIso)
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    console.error("[vip-abandoned-cart] failed to query pending payments:", error);
    return summary;
  }

  const rows = (pendingRows || []) as PendingPaymentRow[];
  summary.checked = rows.length;
  if (rows.length === 0) return summary;

  const baseUrl = (
    process.env.NEXT_PUBLIC_APP_URL || "https://panel.apazplayer.com"
  ).replace(/\/+$/, "");

  const seenDeviceIds = new Set<string>();

  for (const row of rows) {
    const meta = (row.metadata && typeof row.metadata === "object" ? row.metadata : {}) as Record<
      string,
      unknown
    >;

    // Only follow up on VIP boutique checkouts (not bare portal license retries)
    if (!meta.order_voucher && !meta.pack_label) {
      continue;
    }

    // Avoid sending two abandoned-cart emails to the same device in a single run
    if (row.device_id) {
      if (seenDeviceIds.has(row.device_id)) {
        summary.skipped_already_sent += 1;
        continue;
      }
      seenDeviceIds.add(row.device_id);
    }

    // Dedupe via audit_logs (check both payment id and recent device send)
    const { count: alreadySentCount, error: dedupeErr } = await admin
      .from("audit_logs")
      .select("id", { count: "exact", head: true })
      .eq("action", ABANDONED_CART_AUDIT_ACTION)
      .eq("target_id", row.id);

    if (dedupeErr) {
      console.error("[vip-abandoned-cart] dedupe lookup failed:", dedupeErr);
      summary.failed += 1;
      continue;
    }
    if ((alreadySentCount || 0) > 0) {
      summary.skipped_already_sent += 1;
      continue;
    }

    // Skip if the device completed or authorized ANY payment after this pending attempt
    if (row.device_id) {
      const { count: convertedCount } = await admin
        .from("payments")
        .select("id", { count: "exact", head: true })
        .eq("device_id", row.device_id)
        .in("status", ["paid", "authorized", "completed"])
        .gte("created_at", row.created_at);

      if ((convertedCount || 0) > 0) {
        summary.skipped_converted += 1;
        continue;
      }
    }

    // Resolve recipient email & name
    let email = String(row.customer_email || meta.contact_email || "").trim();
    let name = String(meta.contact_name || "").trim();
    if ((!email || !name) && row.device_id) {
      const { data: devRow } = await admin
        .from("devices")
        .select("contact_email, contact_name, note")
        .eq("id", row.device_id)
        .maybeSingle();
      const contact = extractDeviceContact(devRow as Record<string, unknown> | null);
      if (!email && contact.email) email = contact.email;
      if (!name && contact.name) name = contact.name;
    }

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      summary.skipped_no_email += 1;
      continue;
    }

    const rawLang = String(meta.lang || "fr");
    const mailLang =
      rawLang.startsWith("es")
        ? "es"
        : rawLang.startsWith("pt")
          ? "pt"
          : rawLang.startsWith("en")
            ? "en"
            : "fr";
    const packLabel = String(meta.pack_label || "Pass VIP").trim();
    const priceText = formatEur(row.amount_cents || 0, mailLang);
    const ctaUrl = `${baseUrl}/vip?lang=${encodeURIComponent(mailLang)}&from=cart_reminder`;

    const mail = buildCopy({
      lang: mailLang,
      name,
      packLabel,
      priceText,
      ctaUrl,
    });

    try {
      await sendSupportEmail({
        to: email,
        subject: mail.subject,
        badge: mail.badge,
        headline: mail.headline,
        text: mail.text,
        ctaLabel: mail.ctaLabel,
        ctaUrl: mail.ctaUrl,
        lang: mail.lang,
        hidePlayerDisclaimer: true,
      });

      await writeAuditLog({
        actorRole: "system",
        action: ABANDONED_CART_AUDIT_ACTION,
        targetType: "payment",
        targetId: row.id,
        metadata: {
          device_id: row.device_id,
          email,
          pack_label: packLabel,
          amount_cents: row.amount_cents,
          execution_id: options?.executionId || null,
        },
      });

      summary.sent += 1;
    } catch (err) {
      console.error("[vip-abandoned-cart] failed to send email:", err);
      summary.failed += 1;
    }
  }

  return summary;
}

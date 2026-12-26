import type { SupabaseClient } from "@supabase/supabase-js";
import { escapeTelegramHtml, sendTelegramText } from "./telegram";

const AUTH_VALIDITY_HOURS = 7 * 24; // Stripe manual-capture authorizations expire after 7 days (168h)

function formatAmount(cents: number, currency: string): string {
  const val = (cents / 100).toFixed(2).replace(".", ",");
  const cur = (currency || "EUR").toUpperCase();
  return `${val} ${cur === "EUR" ? "€" : cur}`;
}

export interface PreAuthReminderSummary {
  checked: number;
  reminded48h: number;
  reminded12h: number;
  errors: number;
}

/**
 * Checks pending Stripe manual-capture (requires_capture) pre-authorizations
 * for Pass VIP / Boutique orders and sends audible Telegram reminders when they
 * are within 48h (J+5) or 12h (final urgent alert) of expiring.
 */
export async function processPreAuthExpiryReminders(
  admin: SupabaseClient,
  now: Date = new Date()
): Promise<PreAuthReminderSummary> {
  const summary: PreAuthReminderSummary = {
    checked: 0,
    reminded48h: 0,
    reminded12h: 0,
    errors: 0,
  };

  const { data: rows, error } = await admin
    .from("payments")
    .select("id, amount_cents, currency, customer_email, created_at, metadata")
    .eq("status", "pending")
    .contains("metadata", { stripe_auth_status: "requires_capture" })
    .limit(100);

  if (error || !rows || rows.length === 0) {
    return summary;
  }

  for (const row of rows) {
    summary.checked += 1;
    const meta = ((row.metadata || {}) as Record<string, unknown>);
    const authAtRaw =
      typeof meta.stripe_authorized_at === "string" && meta.stripe_authorized_at
        ? meta.stripe_authorized_at
        : row.created_at;
    const authAtMs = Date.parse(String(authAtRaw));
    if (!Number.isFinite(authAtMs)) continue;

    const elapsedHours = (now.getTime() - authAtMs) / (1000 * 60 * 60);
    const remainingHours = AUTH_VALIDITY_HOURS - elapsedHours;

    // Ignore already expired (> 168h) or not yet within 48h window
    if (remainingHours <= 0 || remainingHours > 48) continue;

    const already48h = Boolean(meta.telegram_reminded_48h_at);
    const already12h = Boolean(meta.telegram_reminded_12h_at);

    let tier: "48h" | "12h" | null = null;
    if (remainingHours <= 12 && !already12h) {
      tier = "12h";
    } else if (remainingHours <= 48 && !already48h) {
      tier = "48h";
    }
    if (!tier) continue;

    const orderCode =
      typeof meta.order_ticket_code === "string" && meta.order_ticket_code
        ? meta.order_ticket_code
        : row.id.slice(0, 8).toUpperCase();
    const packLabel =
      typeof meta.pack_label === "string" && meta.pack_label
        ? meta.pack_label
        : "Pass VIP";
    const contactName =
      typeof meta.contact_name === "string" ? meta.contact_name : null;
    const contactPhone =
      typeof meta.contact_phone === "string" ? meta.contact_phone : null;
    const contactEmail =
      (typeof row.customer_email === "string" && row.customer_email) ||
      (typeof meta.contact_email === "string" ? meta.contact_email : null);
    const mac = typeof meta.mac_address === "string" ? meta.mac_address : null;

    const amountStr = formatAmount(Number(row.amount_cents || 0), String(row.currency || "EUR"));
    const hoursRounded = Math.max(1, Math.round(remainingHours));
    const isUrgent = tier === "12h";

    try {
      const title = isUrgent
        ? `🚨 URGENT — EMPREINTE EXPIRE DANS ~${hoursRounded}H · ${orderCode}`
        : `⏰ RELANCE — EMPREINTE PASS VIP (${hoursRounded}H RESTANTES) · ${orderCode}`;
      const bodyLines = [
        `Offre : ${packLabel}`,
        `Montant réservé : ${amountStr}`,
        `Client : ${contactName || "Non renseigné"}`,
        contactPhone ? `Téléphone : ${contactPhone}` : null,
        contactEmail ? `E-mail : ${contactEmail}` : null,
        mac ? `MAC : ${mac}` : null,
        "",
        isUrgent
          ? "Dernier rappel avant l'expiration automatique Stripe (7 jours). Valide ou annule dès maintenant."
          : "Cette pré-autorisation Stripe arrive bientôt à expiration (7 jours). Pense à la valider ou l'annuler.",
      ]
        .filter((l): l is string => typeof l === "string" && l.length > 0)
        .map((l) => escapeTelegramHtml(l));

      const sent = await sendTelegramText({
        text: `<b>${escapeTelegramHtml(title)}</b>\n\n${bodyLines.join("\n")}`,
        buttons: [
          [
            { text: "✅ Encaisser", callback_data: `preauth:cap:${row.id}` },
            { text: "❌ Annuler l'empreinte", callback_data: `preauth:can:${row.id}` },
          ],
          [{ text: "Ouvrir le panel Admin", url: "https://panel.apazplayer.com/admin" }],
        ],
        silent: false,
      });

      if (sent.sent) {
        const nextMeta: Record<string, unknown> = {
          ...meta,
          ...(tier === "12h"
            ? { telegram_reminded_12h_at: now.toISOString(), telegram_reminded_48h_at: meta.telegram_reminded_48h_at || now.toISOString() }
            : { telegram_reminded_48h_at: now.toISOString() }),
        };
        await admin
          .from("payments")
          .update({ metadata: nextMeta })
          .eq("id", row.id);

        if (tier === "12h") summary.reminded12h += 1;
        else summary.reminded48h += 1;
      }
    } catch (err) {
      summary.errors += 1;
      console.error("[preauth-reminder] failed for payment", row.id, err);
    }
  }

  return summary;
}

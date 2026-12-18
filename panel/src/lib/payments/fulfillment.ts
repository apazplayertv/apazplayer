import { createSupabaseAdmin } from "../supabase/server";
import { writeAuditLog } from "../auth";
import { decryptString } from "../crypto";
import { getMailConfig, sendSupportEmail } from "../mail";
import { sendCustomerWelcomeEmail } from "../welcome-email";

function formatEurCents(cents: number, currency: string): string {
  const value = (cents / 100).toFixed(2).replace(".", ",");
  return `${value} ${currency.toUpperCase() === "EUR" ? "€" : currency.toUpperCase()}`;
}

async function notifySaleByEmail(params: {
  kindLabel: string;
  amountCents: number;
  currency: string;
  provider: string;
  targetLabel: string;
  customerEmail?: string | null;
}) {
  const cfg = getMailConfig();
  if (!cfg) return;
  const amount = formatEurCents(params.amountCents, params.currency);
  try {
    await sendSupportEmail({
      to: cfg.user,
      replyTo: params.customerEmail || undefined,
      subject: `Nouveau paiement ${amount} — ${params.kindLabel}`,
      badge: `PAIEMENT ${params.provider.toUpperCase()}`,
      headline: `Vente confirmée : ${amount}`,
      includeSignature: true,
      ctaLabel: "Voir dans le panel Admin",
      ctaUrl: "https://panel.apazplayer.com/admin",
      text: [
        "Bonne nouvelle ! Un nouveau paiement vient d'être validé sur ApazPlayer :",
        "",
        `Offre : ${params.kindLabel}`,
        `Montant : ${amount}`,
        `Prestataire : ${params.provider.toUpperCase()}`,
        `Cible : ${params.targetLabel}`,
        `E-mail client : ${params.customerEmail || "Non renseigné"}`,
      ].join("\n"),
    });
  } catch (err) {
    console.error("[fulfillment] sale email alert failed:", err);
  }
}

async function notifyResellerReceiptByEmail(params: {
  to: string;
  displayName: string;
  creditsAdded: number;
  newBalance: number | null;
  amountCents: number;
  currency: string;
  provider: string;
}) {
  const cfg = getMailConfig();
  if (!cfg || !params.to) return;
  const amount = formatEurCents(params.amountCents, params.currency);
  try {
    await sendSupportEmail({
      to: params.to,
      subject: `Confirmation de recharge : +${params.creditsAdded} crédits ApazPlayer`,
      badge: "RECHARGE CONFIRMÉE",
      headline: `+${params.creditsAdded} crédits ajoutés à votre compte`,
      includeSignature: true,
      ctaLabel: "Ouvrir mon panel Revendeur",
      ctaUrl: "https://panel.apazplayer.com/reseller",
      text: [
        `Bonjour ${params.displayName},`,
        "",
        "Votre achat de crédits ApazPlayer a bien été validé et crédité automatiquement :",
        "",
        `Crédits ajoutés : +${params.creditsAdded} crédits`,
        ...(params.newBalance !== null ? [`Nouveau solde : ${params.newBalance} crédits`] : []),
        `Montant réglé : ${amount}`,
        `Moyen de paiement : ${params.provider.toUpperCase()}`,
        "",
        "Rappel : 1 crédit = 1 licence 1 An · 2 crédits = 1 licence À Vie.",
        "Merci pour votre confiance !",
      ].join("\n"),
    });
  } catch (err) {
    console.error("[fulfillment] reseller receipt email failed:", err);
  }
}

interface PaymentRecord {
  id: string;
  provider: "stripe" | "paypal";
  provider_order_id: string;
  kind: "b2c_1y" | "b2c_lifetime" | "b2b_credits";
  status: string;
  device_id: string | null;
  reseller_id: string | null;
  credits_amount: number;
  amount_cents: number;
  currency: string;
}

/**
 * Idempotently fulfills a completed payment (Stripe or PayPal).
 * Uses an atomic conditional update `status = 'pending' -> 'completed'` so concurrent
 * webhooks + return-URL captures can NEVER double-credit or double-extend a license.
 */
export async function fulfillCompletedPayment(params: {
  paymentId: string;
  providerEventId?: string | null;
  customerEmail?: string | null;
}): Promise<{ fulfilled: boolean; alreadyCompleted: boolean }> {
  const admin = createSupabaseAdmin();
  const nowIso = new Date().toISOString();

  const updateFields: Record<string, unknown> = {
    status: "completed",
    completed_at: nowIso,
  };
  if (params.providerEventId) {
    updateFields.provider_event_id = params.providerEventId;
  }
  if (params.customerEmail) {
    updateFields.customer_email = params.customerEmail;
  }

  const { data: claimed, error: claimErr } = await admin
    .from("payments")
    .update(updateFields)
    .eq("id", params.paymentId)
    .eq("status", "pending")
    .select("*")
    .maybeSingle();

  if (claimErr) {
    // Unique constraint on provider_event_id means already processed
    if (claimErr.code === "23505") {
      return { fulfilled: false, alreadyCompleted: true };
    }
    throw claimErr;
  }

  if (!claimed) {
    const { data: existing } = await admin
      .from("payments")
      .select("status")
      .eq("id", params.paymentId)
      .maybeSingle();
    return {
      fulfilled: false,
      alreadyCompleted: existing?.status === "completed",
    };
  }

  const payment = claimed as PaymentRecord;

  if (payment.kind === "b2c_1y" || payment.kind === "b2c_lifetime") {
    if (!payment.device_id) {
      throw new Error(`Payment ${payment.id} missing device_id`);
    }
    const { data: device } = await admin
      .from("devices")
      .select("id, status, license_activated_at, license_expires_at, mac_address, device_key_enc, device_key_iv, device_key_tag, country_code, city, platform, app_version")
      .eq("id", payment.device_id)
      .single();

    if (!device) {
      throw new Error(`Device ${payment.device_id} not found for payment ${payment.id}`);
    }

    const now = new Date();
    let newStatus: "active_1y" | "active_lifetime" = "active_1y";
    let newExpires: string | null = null;

    if (payment.kind === "b2c_lifetime") {
      newStatus = "active_lifetime";
      newExpires = null;
    } else {
      const base =
        device.license_expires_at && new Date(device.license_expires_at) > now
          ? new Date(device.license_expires_at)
          : now;
      newExpires = new Date(base.getTime() + 365 * 86_400_000).toISOString();
    }

    await admin
      .from("devices")
      .update({
        status: newStatus,
        license_activated_at: device.license_activated_at || nowIso,
        license_expires_at: newExpires,
      })
      .eq("id", device.id);

    await writeAuditLog({
      actorRole: "payment_webhook",
      action: `payment.${payment.kind}`,
      targetType: "device",
      targetId: device.id,
      metadata: {
        payment_id: payment.id,
        provider: payment.provider,
        mac: device.mac_address,
        amount_cents: payment.amount_cents,
      },
    });

    const customerEmail = params.customerEmail || (claimed as { customer_email?: string | null }).customer_email || null;
    const locLabel = [device.city, device.country_code].filter(Boolean).join(", ");
    let plainDeviceKey: string | null = null;
    if (device.device_key_enc && device.device_key_iv && device.device_key_tag) {
      try {
        plainDeviceKey = decryptString(device.device_key_enc, device.device_key_iv, device.device_key_tag);
      } catch {
        plainDeviceKey = null;
      }
    }

    await Promise.all([
      notifySaleByEmail({
        kindLabel: payment.kind === "b2c_lifetime" ? "Licence À Vie" : "Licence 1 An",
        amountCents: payment.amount_cents,
        currency: payment.currency,
        provider: payment.provider,
        targetLabel: locLabel ? `MAC ${device.mac_address} (${locLabel})` : `MAC ${device.mac_address}`,
        customerEmail,
      }),
      customerEmail
        ? sendCustomerWelcomeEmail({
            to: customerEmail,
            kind: payment.kind,
            macAddress: device.mac_address,
            deviceKey: plainDeviceKey,
            amountCents: payment.amount_cents,
            currency: payment.currency,
            provider: payment.provider,
            countryCode: device.country_code,
            city: device.city,
            platform: device.platform,
            appVersion: device.app_version,
          }).catch((err) => {
            console.error("[fulfillment] customer welcome email failed:", err);
          })
        : Promise.resolve(),
    ]);

    return { fulfilled: true, alreadyCompleted: false };
  }

  if (payment.kind === "b2b_credits") {
    if (!payment.reseller_id || payment.credits_amount <= 0) {
      throw new Error(`Invalid B2B payment ${payment.id}`);
    }
    const { data: rpcData, error: rpcErr } = await admin.rpc("rpc_adjust_credits", {
      p_actor_id: payment.reseller_id,
      p_target_reseller_id: payment.reseller_id,
      p_delta: payment.credits_amount,
      p_reason: "purchase",
      p_payment_id: payment.id,
      p_note: `Achat ${payment.credits_amount} crédits (${payment.provider.toUpperCase()})`,
    });
    if (rpcErr) throw rpcErr;

    const { data: resellerProfile } = await admin
      .from("profiles")
      .select("email, display_name, credits_balance")
      .eq("id", payment.reseller_id)
      .maybeSingle();

    const newBalance =
      typeof (rpcData as { credits_balance?: unknown } | null)?.credits_balance === "number"
        ? ((rpcData as { credits_balance: number }).credits_balance)
        : (resellerProfile?.credits_balance ?? null);

    await writeAuditLog({
      actorId: payment.reseller_id,
      actorRole: "reseller",
      action: "payment.b2b_credits",
      targetType: "profile",
      targetId: payment.reseller_id,
      metadata: {
        payment_id: payment.id,
        provider: payment.provider,
        credits: payment.credits_amount,
        amount_cents: payment.amount_cents,
      },
    });

    const resellerEmail = resellerProfile?.email || params.customerEmail;
    const resellerName = resellerProfile?.display_name || "Revendeur";

    await Promise.all([
      notifySaleByEmail({
        kindLabel: `Pack Revendeur (${payment.credits_amount} crédits)`,
        amountCents: payment.amount_cents,
        currency: payment.currency,
        provider: payment.provider,
        targetLabel: `${resellerName} (${payment.reseller_id})`,
        customerEmail: resellerEmail,
      }),
      resellerEmail
        ? notifyResellerReceiptByEmail({
            to: resellerEmail,
            displayName: resellerName,
            creditsAdded: payment.credits_amount,
            newBalance,
            amountCents: payment.amount_cents,
            currency: payment.currency,
            provider: payment.provider,
          })
        : Promise.resolve(),
    ]);

    return { fulfilled: true, alreadyCompleted: false };
  }

  return { fulfilled: false, alreadyCompleted: false };
}

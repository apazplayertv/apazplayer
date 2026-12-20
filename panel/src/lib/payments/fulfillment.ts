import crypto from "crypto";
import { createSupabaseAdmin } from "../supabase/server";
import { writeAuditLog } from "../auth";
import { decryptString, generateVoucherCode, hashSecret } from "../crypto";
import { extractDeviceContact } from "../device-contact";
import { getMailConfig, sendSupportEmail } from "../mail";
import {
  sendCustomerWelcomeEmail,
  sendVipPassRequestEmail,
  sendVipPassValidatedEmail,
} from "../welcome-email";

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

interface FulfillRpcResult {
  fulfilled: boolean;
  already_completed: boolean;
  payment?: PaymentRecord & { customer_email?: string | null };
  device?: {
    id: string;
    mac_address: string;
    device_key_enc: string | null;
    device_key_iv: string | null;
    device_key_tag: string | null;
    country_code: string | null;
    city: string | null;
    platform: string | null;
    app_version: string | null;
  };
  new_balance?: number | null;
  reseller?: {
    email: string | null;
    display_name: string | null;
  };
}

/**
 * Idempotently and atomically fulfills a completed payment (Stripe or PayPal).
 * Uses `rpc_fulfill_payment` so the payment status transition and the license
 * activation / reseller credit grant happen inside a single Postgres transaction
 * (preventing dropped paid orders on transient errors and preventing double-credit).
 */
export async function fulfillCompletedPayment(params: {
  paymentId: string;
  providerEventId?: string | null;
  customerEmail?: string | null;
}): Promise<{ fulfilled: boolean; alreadyCompleted: boolean }> {
  const admin = createSupabaseAdmin();

  // Inspect metadata first to handle pure boutique orders (skip_license_activation)
  // without activating a device license via rpc_fulfill_payment
  let preMeta: Record<string, unknown> = {};
  let prePayment: (PaymentRecord & { customer_email?: string | null; metadata?: Record<string, unknown> }) | null = null;
  try {
    const { data: pRow } = await admin
      .from("payments")
      .select("id, provider, provider_order_id, kind, status, device_id, reseller_id, credits_amount, amount_cents, currency, customer_email, metadata")
      .eq("id", params.paymentId)
      .maybeSingle();
    if (pRow) {
      prePayment = pRow as PaymentRecord & { customer_email?: string | null; metadata?: Record<string, unknown> };
      preMeta = (pRow.metadata || {}) as Record<string, unknown>;
    }
  } catch {
    // fallback to normal RPC path
  }

  const skipLicenseActivation = Boolean(preMeta.skip_license_activation);
  let result: FulfillRpcResult | null = null;

  if (skipLicenseActivation && prePayment) {
    if (prePayment.status === "completed") {
      return { fulfilled: false, alreadyCompleted: true };
    }
    if (prePayment.status !== "pending") {
      return { fulfilled: false, alreadyCompleted: false };
    }

    const { data: updatedPay, error: updErr } = await admin
      .from("payments")
      .update({
        status: "completed",
        completed_at: new Date().toISOString(),
        ...(params.providerEventId ? { provider_event_id: params.providerEventId } : {}),
        ...(params.customerEmail ? { customer_email: params.customerEmail } : {}),
      })
      .eq("id", params.paymentId)
      .eq("status", "pending")
      .select("id, provider, provider_order_id, kind, status, device_id, reseller_id, credits_amount, amount_cents, currency, customer_email")
      .maybeSingle();

    if (updErr) {
      if (updErr.code === "23505") {
        return { fulfilled: false, alreadyCompleted: true };
      }
      throw updErr;
    }
    if (!updatedPay) {
      return { fulfilled: false, alreadyCompleted: true };
    }

    let devObj: FulfillRpcResult["device"] | undefined;
    if (updatedPay.device_id) {
      const { data: dRow } = await admin
        .from("devices")
        .select("id, mac_address, device_key_enc, device_key_iv, device_key_tag, country_code, city, platform, app_version")
        .eq("id", updatedPay.device_id)
        .maybeSingle();
      if (dRow) devObj = dRow as FulfillRpcResult["device"];
    }

    result = {
      fulfilled: true,
      already_completed: false,
      payment: updatedPay as PaymentRecord & { customer_email?: string | null },
      device: devObj,
    };
  } else {
    const { data: rpcRaw, error: rpcErr } = await admin.rpc("rpc_fulfill_payment", {
      p_payment_id: params.paymentId,
      p_provider_event_id: params.providerEventId ?? null,
      p_customer_email: params.customerEmail ?? null,
    });

    if (rpcErr) {
      if (rpcErr.code === "23505") {
        return { fulfilled: false, alreadyCompleted: true };
      }
      throw rpcErr;
    }

    result = rpcRaw as FulfillRpcResult | null;
  }

  if (!result || !result.fulfilled || !result.payment) {
    return {
      fulfilled: false,
      alreadyCompleted: Boolean(result?.already_completed),
    };
  }

  const payment = result.payment;

  if ((payment.kind === "b2c_1y" || payment.kind === "b2c_lifetime") && result.device) {
    const device = result.device;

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

    const customerEmail = params.customerEmail || payment.customer_email || null;
    const locLabel = [device.city, device.country_code].filter(Boolean).join(", ");
    let plainDeviceKey: string | null = null;
    if (device.device_key_enc && device.device_key_iv && device.device_key_tag) {
      try {
        plainDeviceKey = decryptString(device.device_key_enc, device.device_key_iv, device.device_key_tag);
      } catch {
        plainDeviceKey = null;
      }
    }

    // Check if this payment is a Boutique Order / Pack -> generate dispatch voucher code(s) idempotently
    let packLabel: string | null = null;
    let preAuthTicketCode = "";
    let isOrderVoucher = false;
    let generatedVoucherCodes: string[] = [];
    try {
      const { data: payMetaRow } = await admin
        .from("payments")
        .select("metadata")
        .eq("id", payment.id)
        .maybeSingle();
      const meta = (payMetaRow?.metadata || {}) as Record<string, unknown>;
      const extraCount = Number(meta.extra_vouchers_count || 0);
      isOrderVoucher = Boolean(meta.order_voucher);
      if (typeof meta.order_ticket_code === "string" && meta.order_ticket_code.trim()) {
        preAuthTicketCode = meta.order_ticket_code.trim();
      }
      if (typeof meta.pack_label === "string" && meta.pack_label.trim()) {
        packLabel = meta.pack_label.trim();
      }
      if (Number.isInteger(extraCount) && extraCount > 0 && extraCount <= 50) {
        const noteTag = `pack:${payment.id}`;
        const { data: existingVouchers } = await admin
          .from("vouchers")
          .select("code")
          .eq("note", noteTag);
        if (existingVouchers && existingVouchers.length > 0) {
          generatedVoucherCodes = existingVouchers.map((v) => v.code);
        } else {
          const rows = Array.from({ length: extraCount }, () => ({
            code: generateVoucherCode(isOrderVoucher ? "BON" : "APAZ"),
            app_id: "apazplayer",
            plan: "lifetime",
            note: noteTag,
          }));
          const { data: insertedVouchers } = await admin
            .from("vouchers")
            .insert(rows)
            .select("code");
          generatedVoucherCodes = (insertedVouchers || []).map((v) => v.code);
        }
      }
    } catch (err) {
      console.error("[fulfillment] order voucher generation failed:", err);
    }

    const targetWithVoucher =
      isOrderVoucher && generatedVoucherCodes.length > 0
        ? `Bon usine : ${generatedVoucherCodes[0]} · MAC ${device.mac_address}${locLabel ? ` (${locLabel})` : ""}`
        : locLabel
          ? `MAC ${device.mac_address} (${locLabel})`
          : `MAC ${device.mac_address}`;

    // If this is a Boutique physical order (T-shirt, Sweat, Costume), create a live Admin alert ticket + audit log
    let contactEmail = customerEmail;
    let contactName: string | null = null;
    let contactPhone: string | null = null;
    if (isOrderVoucher && generatedVoucherCodes.length > 0) {
      const orderCode = preAuthTicketCode || generatedVoucherCodes[0];
      try {
        const { data: fullDevRow } = await admin
          .from("devices")
          .select("*")
          .eq("id", device.id)
          .maybeSingle();
        const devContact = extractDeviceContact(
          (fullDevRow || null) as Record<string, unknown> | null
        );
        contactEmail = customerEmail || devContact.email || null;
        contactName = devContact.name || null;
        contactPhone = devContact.phone || null;

        const { data: existingTicket } = await admin
          .from("support_tickets")
          .select("id")
          .eq("ticket_code", orderCode)
          .maybeSingle();

        const amountStr = formatEurCents(payment.amount_cents, payment.currency);
        if (!existingTicket) {
          const orderBody = [
            `Nouvelle commande Boutique payée (${payment.provider.toUpperCase()})`,
            `Numéro de commande (Bon usine) : ${orderCode}`,
            `Produit : ${packLabel || "Produit officiel ApazPlayer"}`,
            `Montant réglé : ${amountStr}`,
            "",
            "Informations de contact client :",
            `Nom : ${contactName || "Non renseigné"}`,
            `E-mail : ${contactEmail || "Non renseigné"}`,
            `Téléphone : ${contactPhone || "Non renseigné"}`,
            `Adresse MAC : ${device.mac_address}`,
            ...(locLabel ? [`Localisation : ${locLabel}`] : []),
          ].join("\n");

          const { data: createdTicket } = await admin
            .from("support_tickets")
            .insert({
              ticket_code: orderCode,
              access_token_hash: hashSecret(crypto.randomBytes(16).toString("hex")),
              email: contactEmail || "client@apazplayer.com",
              mac_address: device.mac_address,
              platform: device.platform || "other",
              category: "activation",
              subject: `[Boutique] ${packLabel || "Commande Officielle"} · ${orderCode}`.slice(0, 140),
              status: "open",
              unread_by_admin: true,
              unread_by_user: false,
            })
            .select("id")
            .single();

          if (createdTicket?.id) {
            await admin.from("support_messages").insert({
              ticket_id: createdTicket.id,
              sender: "user",
              body: orderBody,
            });
          }
        } else {
          await admin.from("support_messages").insert({
            ticket_id: existingTicket.id,
            sender: "admin",
            body: `✅ Paiement Stripe validé et encaissé (${amountStr}). Bon usine : ${generatedVoucherCodes[0]}.`,
          });
          await admin
            .from("support_tickets")
            .update({ updated_at: new Date().toISOString() })
            .eq("id", existingTicket.id);
        }

        await writeAuditLog({
          actorRole: "payment_webhook",
          action: "boutique.order_paid",
          targetType: "device",
          targetId: device.id,
          metadata: {
            tracking_code: orderCode,
            payment_id: payment.id,
            order_kind: "boutique",
            plan_label: packLabel || "Produit officiel ApazPlayer",
            amount_total: payment.amount_cents,
            payment_method: payment.provider,
            contact_email: contactEmail,
            contact_name: contactName,
            contact_phone: contactPhone,
          },
        });
      } catch (err) {
        console.error("[fulfillment] boutique live alert creation failed:", err);
      }
    }

    const adminTargetLabel = [
      targetWithVoucher,
      contactName ? `Client : ${contactName}` : null,
      contactPhone ? `Tél : ${contactPhone}` : null,
    ]
      .filter(Boolean)
      .join(" · ");

    const emailTasks: Promise<unknown>[] = [
      notifySaleByEmail({
        kindLabel:
          !skipLicenseActivation && packLabel
            ? `${payment.kind === "b2c_lifetime" ? "Licence À Vie" : "Licence 1 An"} + ${packLabel}`
            : packLabel || (payment.kind === "b2c_lifetime" ? "Licence À Vie" : "Licence 1 An"),
        amountCents: payment.amount_cents,
        currency: payment.currency,
        provider: payment.provider,
        targetLabel: adminTargetLabel,
        customerEmail: contactEmail,
      }),
      !skipLicenseActivation && contactEmail
        ? sendCustomerWelcomeEmail({
            to: contactEmail,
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
    ];

    if (contactEmail && generatedVoucherCodes.length > 0) {
      const cfg = getMailConfig();
      if (cfg) {
        if (isOrderVoucher) {
          const orderCode = preAuthTicketCode || generatedVoucherCodes[0];
          emailTasks.push(
            sendVipPassValidatedEmail({
              to: contactEmail,
              orderCode,
              packLabel,
              amountCents: payment.amount_cents,
              currency: payment.currency,
              provider: payment.provider,
              macAddress: device.mac_address,
              countryCode: device.country_code,
              clientName: contactName,
            }).catch((err) => {
              console.error("[fulfillment] vip pass validated email failed:", err);
            })
          );
        } else {
          emailTasks.push(
            sendSupportEmail({
              to: contactEmail,
              subject: `Vos ${generatedVoucherCodes.length} codes d'activation ApazPlayer — ${packLabel || "Pack Multi-Appareils"}`,
              badge: "PACK MULTI-APPAREILS",
              headline: `Vos ${generatedVoucherCodes.length} codes d'activation À Vie`,
              includeSignature: true,
              ctaLabel: "Ouvrir mon Portail ApazPlayer",
              ctaUrl: "https://panel.apazplayer.com/portal",
              text: [
                "Merci pour votre commande ApazPlayer !",
                "",
                `Offre : ${packLabel || "Pack Multi-Appareils"}`,
                `1er appareil activé (MAC) : ${device.mac_address}`,
                "",
                `Voici vos ${generatedVoucherCodes.length} codes d'activation À Vie (utilisables sur Android, Fire Stick, Windows, Samsung, LG et PS5) :`,
                "",
                ...generatedVoucherCodes.map((code, idx) => `${idx + 1}. ${code}`),
                "",
                "Comment les utiliser :",
                "Connectez chaque nouvel appareil sur https://panel.apazplayer.com/portal avec son adresse MAC et sa clé, puis saisissez simplement l'un des codes ci-dessus dans « Code d'activation ».",
              ].join("\n"),
            }).catch((err) => {
              console.error("[fulfillment] multi-device vouchers email failed:", err);
            })
          );
        }
      }
    }

    await Promise.all(emailTasks);

    return { fulfilled: true, alreadyCompleted: false };
  }

  if (payment.kind === "b2b_credits" && payment.reseller_id) {
    const newBalance = typeof result.new_balance === "number" ? result.new_balance : null;
    const resellerEmail = result.reseller?.email || params.customerEmail || null;
    const resellerName = result.reseller?.display_name || "Revendeur";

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

/**
 * Records a Stripe manual-capture pre-authorization (requires_capture) for a
 * Boutique hardware order WITHOUT charging the card or fulfilling yet.
 * Creates an idempotent live BON-XXXXXX order ticket so the Super-Admin can
 * chat with the customer and click "Valider & encaisser Stripe" or "Annuler".
 */
export async function recordAuthorizedBoutiquePayment(params: {
  paymentId: string;
  paymentIntentId: string;
  customerEmail?: string | null;
}): Promise<{ ok: boolean; alreadyRecorded?: boolean; ticketCode?: string }> {
  const admin = createSupabaseAdmin();
  const { data: payment } = await admin
    .from("payments")
    .select("*")
    .eq("id", params.paymentId)
    .maybeSingle();

  if (!payment) {
    return { ok: false };
  }
  if (payment.status === "completed") {
    return { ok: true, alreadyRecorded: true };
  }

  const prevMeta = (payment.metadata || {}) as Record<string, unknown>;
  if (
    prevMeta.stripe_auth_status === "requires_capture" &&
    typeof prevMeta.order_ticket_code === "string"
  ) {
    return {
      ok: true,
      alreadyRecorded: true,
      ticketCode: prevMeta.order_ticket_code,
    };
  }

  const orderCode =
    typeof prevMeta.order_ticket_code === "string" && prevMeta.order_ticket_code.trim()
      ? prevMeta.order_ticket_code.trim()
      : `BON-${crypto.randomInt(100000, 999999)}`;

  const packLabel =
    typeof prevMeta.pack_label === "string" && prevMeta.pack_label.trim()
      ? prevMeta.pack_label.trim()
      : "Produit officiel ApazPlayer";

  const authorizedAt = new Date().toISOString();
  const mergedMeta = {
    ...prevMeta,
    stripe_payment_intent_id: params.paymentIntentId,
    stripe_auth_status: "requires_capture",
    stripe_authorized_at: authorizedAt,
    order_ticket_code: orderCode,
  };

  await admin
    .from("payments")
    .update({
      customer_email: params.customerEmail || payment.customer_email || null,
      metadata: mergedMeta,
    })
    .eq("id", payment.id);

  let macAddress = typeof prevMeta.mac_address === "string" ? prevMeta.mac_address : "";
  let platform = "other";
  let countryCode: string | null = null;
  let contactEmail =
    params.customerEmail ||
    payment.customer_email ||
    (typeof prevMeta.contact_email === "string" ? prevMeta.contact_email : null);
  let contactName = typeof prevMeta.contact_name === "string" ? prevMeta.contact_name : null;
  let contactPhone = typeof prevMeta.contact_phone === "string" ? prevMeta.contact_phone : null;

  if (payment.device_id) {
    const { data: fullDevRow } = await admin
      .from("devices")
      .select("*")
      .eq("id", payment.device_id)
      .maybeSingle();
    if (fullDevRow) {
      macAddress = String(fullDevRow.mac_address || macAddress);
      platform = String(fullDevRow.platform || platform);
      countryCode = typeof fullDevRow.country_code === "string" ? fullDevRow.country_code : null;
      const devContact = extractDeviceContact(fullDevRow as Record<string, unknown>);
      contactEmail = contactEmail || devContact.email || null;
      contactName = contactName || devContact.name || null;
      contactPhone = contactPhone || devContact.phone || null;
    }
  }

  const amountStr = formatEurCents(payment.amount_cents, payment.currency);

  const { data: existingTicket } = await admin
    .from("support_tickets")
    .select("id")
    .eq("ticket_code", orderCode)
    .maybeSingle();

  if (!existingTicket) {
    const orderBody = [
      `⏳ EMPREINTE STRIPE PRÉ-AUTORISÉE — À VALIDER MANUELLEMENT (${amountStr})`,
      `Numéro de commande : ${orderCode}`,
      `Produit : ${packLabel}`,
      `Montant réservé : ${amountStr} (non débité tant que vous n'avez pas validé)`,
      `Stripe PaymentIntent : ${params.paymentIntentId}`,
      "",
      "Informations de contact client :",
      `Nom : ${contactName || "Non renseigné"}`,
      `E-mail : ${contactEmail || "Non renseigné"}`,
      `Téléphone : ${contactPhone || "Non renseigné"}`,
      `Adresse MAC : ${macAddress || "—"}`,
      "",
      "Échangez avec le client sur la livraison, puis cliquez sur « Valider & encaisser Stripe » ou « Annuler empreinte » dans votre bandeau Admin (validité 7 jours).",
    ].join("\n");

    const { data: createdTicket } = await admin
      .from("support_tickets")
      .insert({
        ticket_code: orderCode,
        access_token_hash: hashSecret(crypto.randomBytes(16).toString("hex")),
        email: contactEmail || "client@apazplayer.com",
        mac_address: macAddress || null,
        platform,
        category: "activation",
        subject: `[Boutique · À valider] ${packLabel} · ${orderCode}`.slice(0, 140),
        status: "open",
        unread_by_admin: true,
        unread_by_user: false,
      })
      .select("id")
      .single();

    if (createdTicket?.id) {
      await admin.from("support_messages").insert({
        ticket_id: createdTicket.id,
        sender: "user",
        body: orderBody,
      });
    }
  }

  await writeAuditLog({
    actorRole: "payment_webhook",
    action: "boutique.order_authorized",
    targetType: "device",
    targetId: payment.device_id || payment.id,
    metadata: {
      tracking_code: orderCode,
      payment_id: payment.id,
      stripe_payment_intent_id: params.paymentIntentId,
      stripe_authorized_at: authorizedAt,
      order_kind: "boutique",
      plan_label: packLabel,
      amount_total: payment.amount_cents,
      payment_method: "stripe",
      contact_email: contactEmail,
      contact_name: contactName,
      contact_phone: contactPhone,
    },
  });

  const cfg = getMailConfig();
  if (cfg) {
    await Promise.all([
      sendSupportEmail({
        to: cfg.user,
        replyTo: contactEmail || undefined,
        subject: `⏳ Empreinte Stripe à valider (${amountStr}) — ${packLabel}`,
        badge: "PRÉ-AUTORISATION STRIPE",
        headline: `Commande Boutique à valider : ${amountStr}`,
        includeSignature: true,
        ctaLabel: "Valider dans le panel Admin",
        ctaUrl: "https://panel.apazplayer.com/admin",
        text: [
          "Une nouvelle commande Boutique a été pré-autorisée par carte sur Stripe (non encore débitée) :",
          "",
          `Commande : ${orderCode}`,
          `Produit : ${packLabel}`,
          `Montant réservé : ${amountStr}`,
          `Client : ${contactName || "Non renseigné"} · ${contactPhone || "—"} · ${contactEmail || "—"}`,
          `MAC : ${macAddress || "—"}`,
          "",
          "Contactez le client puis cliquez sur « Valider & encaisser Stripe » dans votre bandeau Admin (sous 7 jours).",
        ].join("\n"),
      }).catch((err) => {
        console.error("[fulfillment] pre-auth email alert failed:", err);
      }),
      contactEmail
        ? sendVipPassRequestEmail({
            to: contactEmail,
            orderCode,
            packLabel,
            amountCents: payment.amount_cents,
            currency: payment.currency,
            macAddress,
            countryCode,
            clientName: contactName,
          }).catch((err) => {
            console.error("[fulfillment] vip pass request email failed:", err);
          })
        : Promise.resolve(),
    ]);
  }

  return { ok: true, alreadyRecorded: false, ticketCode: orderCode };
}

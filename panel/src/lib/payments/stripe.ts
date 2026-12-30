import Stripe from "stripe";

let stripeInstance: Stripe | null = null;

export function isStripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY?.trim());
}

export function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) {
    throw new Error("STRIPE_SECRET_KEY n'est pas configurée.");
  }
  if (!stripeInstance) {
    stripeInstance = new Stripe(key);
  }
  return stripeInstance;
}

export interface StripeCheckoutLineItem {
  name: string;
  description?: string;
  amountCents: number;
  quantity: number;
}

export function resolveStripeLocale(
  lang?: string | null
): Stripe.Checkout.SessionCreateParams.Locale | undefined {
  const normalized = (lang || "").trim().toLowerCase().slice(0, 2);
  const map: Record<string, Stripe.Checkout.SessionCreateParams.Locale> = {
    fr: "fr",
    en: "en",
    es: "es",
    pt: "pt",
    de: "de",
    it: "it",
    nl: "nl",
    ja: "ja",
    zh: "zh",
    ru: "ru",
    pl: "pl",
    tr: "tr",
    da: "da",
  };
  return map[normalized];
}

export async function createStripeCheckout(params: {
  paymentId: string;
  kind: "b2c_1y" | "b2c_lifetime" | "b2b_credits";
  label: string;
  description: string;
  amountCents: number;
  currency: string;
  successUrl: string;
  cancelUrl: string;
  customerEmail?: string;
  locale?: string;
  metadata: Record<string, string>;
  lineItems?: StripeCheckoutLineItem[];
  captureMethod?: "automatic" | "manual";
}): Promise<{ id: string; url: string }> {
  const stripe = getStripe();
  const isB2B = params.kind === "b2b_credits";
  const resolvedLineItems =
    params.lineItems && params.lineItems.length > 0
      ? params.lineItems.map((item) => ({
          quantity: Math.max(1, Math.floor(item.quantity)),
          price_data: {
            currency: params.currency.toLowerCase(),
            unit_amount: item.amountCents,
            product_data: {
              name: item.name,
              ...(item.description ? { description: item.description } : {}),
            },
          },
        }))
      : [
          {
            quantity: 1,
            price_data: {
              currency: params.currency.toLowerCase(),
              unit_amount: params.amountCents,
              product_data: {
                name: `ApazPlayer — ${params.label}`,
                description:
                  params.description ||
                  "Licence logicielle ApazPlayer (lecteur multimédia uniquement).",
              },
            },
          },
        ];

  const stripeLocale = resolveStripeLocale(params.locale || params.metadata?.lang);
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    expires_at: Math.floor(Date.now() / 1000) + 35 * 60,
    ...(stripeLocale ? { locale: stripeLocale } : {}),
    billing_address_collection: isB2B ? "required" : "auto",
    customer_email: params.customerEmail,
    ...(isB2B
      ? {
          invoice_creation: { enabled: true },
          tax_id_collection: { enabled: true },
        }
      : {}),
    line_items: resolvedLineItems,
    payment_intent_data: {
      ...(params.captureMethod === "manual" ? { capture_method: "manual" } : {}),
      metadata: {
        payment_id: params.paymentId,
        kind: params.kind,
        ...params.metadata,
      },
    },
    metadata: {
      payment_id: params.paymentId,
      kind: params.kind,
      ...params.metadata,
    },
    success_url: params.successUrl,
    cancel_url: params.cancelUrl,
  });

  if (!session.url) {
    throw new Error("Impossible de créer la session Stripe Checkout.");
  }
  return { id: session.id, url: session.url };
}

export async function verifyStripeCheckoutSession(sessionId: string): Promise<{
  paid: boolean;
  authorized: boolean;
  paymentIntentId: string | null;
  paymentId: string | null;
  kind: string | null;
  customerEmail: string | null;
  customerName: string | null;
}> {
  const stripe = getStripe();
  const session = await stripe.checkout.sessions.retrieve(sessionId, {
    expand: ["payment_intent"],
  });
  const pi =
    typeof session.payment_intent === "object" && session.payment_intent !== null
      ? session.payment_intent
      : null;
  const paymentIntentId =
    pi?.id || (typeof session.payment_intent === "string" ? session.payment_intent : null);
  const authorized = pi?.status === "requires_capture";
  const paid = session.payment_status === "paid" && !authorized;
  return {
    paid,
    authorized,
    paymentIntentId,
    paymentId: session.metadata?.payment_id || null,
    kind: session.metadata?.kind || null,
    customerEmail: session.customer_details?.email || session.customer_email || null,
    customerName: session.customer_details?.name?.trim() || null,
  };
}

export async function captureStripePaymentIntent(paymentIntentId: string) {
  const stripe = getStripe();
  return stripe.paymentIntents.capture(paymentIntentId);
}

export async function cancelStripePaymentIntent(paymentIntentId: string) {
  const stripe = getStripe();
  return stripe.paymentIntents.cancel(paymentIntentId);
}

export interface StripeSessionInspectResult {
  id: string;
  url: string | null;
  status: string | null;
  paymentStatus: string | null;
  expiresAt: string | null;
  paymentIntentId: string | null;
  paymentIntentStatus: string | null;
  customerEmail: string | null;
  lastErrorCode: string | null;
}

const STRIPE_SESSION_CACHE_TTL_MS = 60_000;
const STRIPE_SESSION_EXPIRED_TTL_MS = 5 * 60_000;
const stripeSessionCache = new Map<
  string,
  { expiresAt: number; data: StripeSessionInspectResult }
>();

export async function retrieveStripeCheckoutSession(
  sessionId: string
): Promise<StripeSessionInspectResult> {
  const cached = stripeSessionCache.get(sessionId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }
  const stripe = getStripe();
  const session = await stripe.checkout.sessions.retrieve(sessionId, {
    expand: ["payment_intent"],
  });
  const pi =
    typeof session.payment_intent === "object" && session.payment_intent !== null
      ? session.payment_intent
      : null;
  const result: StripeSessionInspectResult = {
    id: session.id,
    url: session.url ?? null,
    status: session.status ?? null,
    paymentStatus: session.payment_status ?? null,
    expiresAt: session.expires_at ? new Date(session.expires_at * 1000).toISOString() : null,
    paymentIntentId:
      pi?.id || (typeof session.payment_intent === "string" ? session.payment_intent : null),
    paymentIntentStatus: pi?.status ?? null,
    customerEmail: session.customer_details?.email || session.customer_email || null,
    lastErrorCode:
      pi?.last_payment_error?.decline_code || pi?.last_payment_error?.code || null,
  };
  const ttl =
    result.status === "expired" || result.status === "complete"
      ? STRIPE_SESSION_EXPIRED_TTL_MS
      : STRIPE_SESSION_CACHE_TTL_MS;
  if (stripeSessionCache.size > 100) {
    const firstKey = stripeSessionCache.keys().next().value;
    if (firstKey) stripeSessionCache.delete(firstKey);
  }
  stripeSessionCache.set(sessionId, { expiresAt: Date.now() + ttl, data: result });
  return result;
}

export async function expireStripeCheckoutSession(sessionId: string): Promise<boolean> {
  const stripe = getStripe();
  try {
    await stripe.checkout.sessions.expire(sessionId);
    return true;
  } catch {
    return false;
  }
}

export interface StripeTxnFeeInfo {
  balanceTxnId: string;
  chargeId: string | null;
  paymentIntentId: string | null;
  paymentId: string | null;
  amountCents: number;
  feeCents: number;
  netCents: number;
  currency: string;
  type: string;
}

export interface StripeReconciliationSnapshot {
  syncedAt: string;
  currency: string;
  availableCents: number;
  pendingCents: number;
  totalBalanceCents: number;
  totalChargeFeesCents: number;
  totalRefundFeesLostCents: number;
  totalDisputeFeesCents: number;
  byPaymentId: Record<string, StripeTxnFeeInfo>;
  byPaymentIntentId: Record<string, StripeTxnFeeInfo>;
  byChargeId: Record<string, StripeTxnFeeInfo>;
  refundFeeLostByPaymentIntentId: Record<string, number>;
  refundFeeLostByChargeId: Record<string, number>;
  refundFeeLostByPaymentId: Record<string, number>;
}

const STRIPE_RECON_CACHE_TTL_MS = 120_000;
let stripeReconCache: { expiresAt: number; snapshot: StripeReconciliationSnapshot } | null = null;

export function invalidateStripeReconciliationCache(): void {
  stripeReconCache = null;
}

export function getCachedStripeReconciliationSnapshot(): StripeReconciliationSnapshot | null {
  if (stripeReconCache && stripeReconCache.expiresAt > Date.now()) {
    return stripeReconCache.snapshot;
  }
  return null;
}

export async function retrieveStripeChargeFeeDetails(params: {
  chargeId?: string | null;
  paymentIntentId?: string | null;
  sessionId?: string | null;
}): Promise<StripeTxnFeeInfo | null> {
  const stripe = getStripe();
  try {
    let charge: Stripe.Charge | null = null;
    if (params.chargeId) {
      charge = await stripe.charges.retrieve(params.chargeId, {
        expand: ["balance_transaction"],
      });
    } else if (params.paymentIntentId) {
      const pi = await stripe.paymentIntents.retrieve(params.paymentIntentId, {
        expand: ["latest_charge.balance_transaction"],
      });
      if (pi.latest_charge && typeof pi.latest_charge === "object") {
        charge = pi.latest_charge;
      }
    } else if (params.sessionId && params.sessionId.startsWith("cs_")) {
      const session = await stripe.checkout.sessions.retrieve(params.sessionId, {
        expand: ["payment_intent.latest_charge.balance_transaction"],
      });
      const pi =
        session.payment_intent && typeof session.payment_intent === "object"
          ? session.payment_intent
          : null;
      if (pi?.latest_charge && typeof pi.latest_charge === "object") {
        charge = pi.latest_charge;
      }
    }

    if (!charge) return null;
    const bt =
      charge.balance_transaction && typeof charge.balance_transaction === "object"
        ? charge.balance_transaction
        : null;
    if (!bt) return null;

    const piId =
      typeof charge.payment_intent === "string"
        ? charge.payment_intent
        : charge.payment_intent?.id || params.paymentIntentId || null;

    return {
      balanceTxnId: bt.id,
      chargeId: charge.id,
      paymentIntentId: piId,
      paymentId: charge.metadata?.payment_id || null,
      amountCents: bt.amount,
      feeCents: bt.fee,
      netCents: bt.net,
      currency: (bt.currency || "eur").toUpperCase(),
      type: bt.type,
    };
  } catch {
    return null;
  }
}

export async function fetchStripeReconciliationSnapshot(opts?: {
  forceRefresh?: boolean;
}): Promise<StripeReconciliationSnapshot | null> {
  if (!isStripeConfigured()) return null;
  if (!opts?.forceRefresh && stripeReconCache && stripeReconCache.expiresAt > Date.now()) {
    return stripeReconCache.snapshot;
  }

  const stripe = getStripe();
  try {
    const [balance, txnPages] = await Promise.all([
      stripe.balance.retrieve(),
      (async () => {
        const all: Stripe.BalanceTransaction[] = [];
        let startingAfter: string | undefined;
        for (let page = 0; page < 5; page++) {
          const res = await stripe.balanceTransactions.list({
            limit: 100,
            ...(startingAfter ? { starting_after: startingAfter } : {}),
            expand: ["data.source"],
          });
          all.push(...res.data);
          if (!res.has_more || res.data.length === 0) break;
          startingAfter = res.data[res.data.length - 1].id;
        }
        return all;
      })(),
    ]);

    const availableCents = balance.available
      .filter((b) => b.currency.toLowerCase() === "eur")
      .reduce((acc, b) => acc + b.amount, 0);
    const pendingCents = balance.pending
      .filter((b) => b.currency.toLowerCase() === "eur")
      .reduce((acc, b) => acc + b.amount, 0);

    const byPaymentId: Record<string, StripeTxnFeeInfo> = {};
    const byPaymentIntentId: Record<string, StripeTxnFeeInfo> = {};
    const byChargeId: Record<string, StripeTxnFeeInfo> = {};

    const chargeByChargeId = new Map<string, StripeTxnFeeInfo>();
    const refundTransactions: Array<{
      chargeId: string | null;
      paymentIntentId: string | null;
      paymentId: string | null;
      refundAmountCents: number;
      refundFeeCents: number;
    }> = [];

    let totalChargeFeesCents = 0;
    let totalDisputeFeesCents = 0;

    for (const bt of txnPages) {
      if ((bt.currency || "").toLowerCase() !== "eur") continue;
      const src =
        bt.source && typeof bt.source === "object"
          ? (bt.source as unknown as Record<string, unknown>)
          : null;
      const srcObjType = typeof src?.object === "string" ? src.object : null;

      if (bt.type === "charge" || bt.type === "payment") {
        const chargeId =
          srcObjType === "charge" && typeof src?.id === "string"
            ? src.id
            : typeof bt.source === "string"
              ? bt.source
              : null;
        const piRaw = src?.payment_intent;
        const piId =
          typeof piRaw === "string"
            ? piRaw
            : piRaw && typeof piRaw === "object" && typeof (piRaw as { id?: unknown }).id === "string"
              ? (piRaw as { id: string }).id
              : null;
        const meta =
          src?.metadata && typeof src.metadata === "object"
            ? (src.metadata as Record<string, unknown>)
            : null;
        const paymentId = typeof meta?.payment_id === "string" ? meta.payment_id : null;

        const info: StripeTxnFeeInfo = {
          balanceTxnId: bt.id,
          chargeId,
          paymentIntentId: piId,
          paymentId,
          amountCents: bt.amount,
          feeCents: bt.fee,
          netCents: bt.net,
          currency: (bt.currency || "eur").toUpperCase(),
          type: bt.type,
        };
        if (chargeId) {
          byChargeId[chargeId] = info;
          chargeByChargeId.set(chargeId, info);
        }
        if (piId) byPaymentIntentId[piId] = info;
        if (paymentId) byPaymentId[paymentId] = info;
        totalChargeFeesCents += bt.fee;
      } else if (bt.type === "refund" || bt.type === "payment_refund") {
        const chargeRaw = src?.charge;
        const chargeId =
          typeof chargeRaw === "string"
            ? chargeRaw
            : chargeRaw && typeof chargeRaw === "object" && typeof (chargeRaw as { id?: unknown }).id === "string"
              ? (chargeRaw as { id: string }).id
              : null;
        const piRaw = src?.payment_intent;
        const piId =
          typeof piRaw === "string"
            ? piRaw
            : piRaw && typeof piRaw === "object" && typeof (piRaw as { id?: unknown }).id === "string"
              ? (piRaw as { id: string }).id
              : null;
        const meta =
          src?.metadata && typeof src.metadata === "object"
            ? (src.metadata as Record<string, unknown>)
            : null;
        const paymentId = typeof meta?.payment_id === "string" ? meta.payment_id : null;

        refundTransactions.push({
          chargeId,
          paymentIntentId: piId,
          paymentId,
          refundAmountCents: Math.abs(bt.amount),
          refundFeeCents: bt.fee, // negative if Stripe refunded part of the fee, usually 0
        });
      } else if (bt.type === "adjustment") {
        totalDisputeFeesCents += bt.fee;
      }
    }

    // Track unrefunded fees retained by Stripe on refunded charges
    const refundFeeLostByChargeId: Record<string, number> = {};
    const refundFeeLostByPaymentIntentId: Record<string, number> = {};
    const refundFeeLostByPaymentId: Record<string, number> = {};
    let totalRefundFeesLostCents = 0;

    for (const ref of refundTransactions) {
      const orig =
        (ref.chargeId ? chargeByChargeId.get(ref.chargeId) : undefined) ||
        (ref.paymentIntentId ? byPaymentIntentId[ref.paymentIntentId] : undefined) ||
        (ref.paymentId ? byPaymentId[ref.paymentId] : undefined);
      if (!orig) continue;

      const isFullRefund = ref.refundAmountCents >= orig.amountCents && orig.amountCents > 0;
      // On refund, Stripe retains orig.feeCents (ref.refundFeeCents is 0 or negative if fee refunded).
      // Any original fee NOT refunded becomes a net loss on that refunded charge.
      const feeLost = Math.max(0, isFullRefund ? orig.feeCents + ref.refundFeeCents : ref.refundFeeCents);
      if (feeLost <= 0) continue;

      totalRefundFeesLostCents += feeLost;
      if (orig.chargeId) {
        refundFeeLostByChargeId[orig.chargeId] = (refundFeeLostByChargeId[orig.chargeId] || 0) + feeLost;
      }
      if (orig.paymentIntentId) {
        refundFeeLostByPaymentIntentId[orig.paymentIntentId] =
          (refundFeeLostByPaymentIntentId[orig.paymentIntentId] || 0) + feeLost;
      }
      if (orig.paymentId) {
        refundFeeLostByPaymentId[orig.paymentId] =
          (refundFeeLostByPaymentId[orig.paymentId] || 0) + feeLost;
      }
    }

    const snapshot: StripeReconciliationSnapshot = {
      syncedAt: new Date().toISOString(),
      currency: "EUR",
      availableCents,
      pendingCents,
      totalBalanceCents: availableCents + pendingCents,
      totalChargeFeesCents,
      totalRefundFeesLostCents,
      totalDisputeFeesCents,
      byPaymentId,
      byPaymentIntentId,
      byChargeId,
      refundFeeLostByPaymentIntentId,
      refundFeeLostByChargeId,
      refundFeeLostByPaymentId,
    };

    stripeReconCache = {
      expiresAt: Date.now() + STRIPE_RECON_CACHE_TTL_MS,
      snapshot,
    };
    return snapshot;
  } catch (err) {
    console.error("[stripe] reconciliation snapshot failed:", err);
    return null;
  }
}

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
    ...(params.captureMethod === "manual"
      ? {
          payment_intent_data: {
            capture_method: "manual",
            metadata: {
              payment_id: params.paymentId,
              kind: params.kind,
              ...params.metadata,
            },
          },
        }
      : {}),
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

export async function retrieveStripeCheckoutSession(
  sessionId: string
): Promise<StripeSessionInspectResult> {
  const stripe = getStripe();
  const session = await stripe.checkout.sessions.retrieve(sessionId, {
    expand: ["payment_intent"],
  });
  const pi =
    typeof session.payment_intent === "object" && session.payment_intent !== null
      ? session.payment_intent
      : null;
  return {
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

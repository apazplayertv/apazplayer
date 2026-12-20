export function isPayPalApiConfigured(): boolean {
  return Boolean(
    process.env.PAYPAL_CLIENT_ID?.trim() &&
      process.env.PAYPAL_CLIENT_SECRET?.trim()
  );
}

export function getPayPalMeHandle(): string {
  const raw = process.env.PAYPAL_ME_HANDLE;
  if (!raw) return "";
  const trimmed = raw
    .trim()
    .replace(/^@/, "")
    .replace(/^https?:\/\/(www\.)?paypal\.me\//i, "")
    .replace(/\/.*$/, "");
  if (!trimmed || trimmed.toLowerCase() === "none" || trimmed.toLowerCase() === "disabled") {
    return "";
  }
  return trimmed;
}

export function isPayPalMeConfigured(): boolean {
  return Boolean(getPayPalMeHandle());
}

export function getPayPalMode(): "api" | "paypal_me" | "none" {
  if (isPayPalApiConfigured()) return "api";
  if (isPayPalMeConfigured()) return "paypal_me";
  return "none";
}

export function isPayPalConfigured(): boolean {
  return getPayPalMode() !== "none";
}

export function buildPayPalMeUrl(amountCents: number, currency: string): string {
  const handle = getPayPalMeHandle();
  if (!handle) {
    throw new Error("PAYPAL_ME_HANDLE n'est pas configuré.");
  }
  const value = (amountCents / 100).toFixed(2);
  const curr = (currency || "EUR").trim().toUpperCase();
  return `https://paypal.me/${encodeURIComponent(handle)}/${value}${curr}`;
}

function getPayPalBaseUrl(): string {
  return process.env.PAYPAL_MODE === "live"
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com";
}

async function getPayPalAccessToken(): Promise<string> {
  const clientId = process.env.PAYPAL_CLIENT_ID?.trim();
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    throw new Error("PAYPAL_CLIENT_ID et PAYPAL_CLIENT_SECRET sont requis.");
  }
  const auth = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");
  const res = await fetch(`${getPayPalBaseUrl()}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Échec authentification PayPal (${res.status}): ${text}`);
  }
  const data = (await res.json()) as { access_token: string };
  return data.access_token;
}

export async function createPayPalOrder(params: {
  paymentId: string;
  label: string;
  amountCents: number;
  currency: string;
  returnUrl: string;
  cancelUrl: string;
}): Promise<{ id: string; approveUrl: string }> {
  const token = await getPayPalAccessToken();
  const value = (params.amountCents / 100).toFixed(2);
  const res = await fetch(`${getPayPalBaseUrl()}/v2/checkout/orders`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [
        {
          custom_id: params.paymentId,
          description: `ApazPlayer — ${params.label}`,
          amount: {
            currency_code: params.currency.toUpperCase(),
            value,
          },
        },
      ],
      payment_source: {
        paypal: {
          experience_context: {
            brand_name: "ApazPlayer",
            user_action: "PAY_NOW",
            return_url: params.returnUrl,
            cancel_url: params.cancelUrl,
          },
        },
      },
    }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Erreur création commande PayPal (${res.status}): ${text}`);
  }
  const data = (await res.json()) as {
    id: string;
    links?: Array<{ rel: string; href: string }>;
  };
  const approve =
    data.links?.find((l) => l.rel === "payer-action" || l.rel === "approve")?.href;
  if (!approve) {
    throw new Error("Lien de validation PayPal introuvable.");
  }
  return { id: data.id, approveUrl: approve };
}

export async function capturePayPalOrder(orderId: string): Promise<{
  status: string;
  paymentId: string | null;
  payerEmail: string | null;
  captureId: string | null;
}> {
  const token = await getPayPalAccessToken();
  const res = await fetch(
    `${getPayPalBaseUrl()}/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    }
  );
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Erreur capture PayPal (${res.status}): ${text}`);
  }
  const data = (await res.json()) as {
    status: string;
    payer?: { email_address?: string };
    purchase_units?: Array<{
      custom_id?: string;
      payments?: { captures?: Array<{ id?: string; custom_id?: string }> };
    }>;
  };
  const unit = data.purchase_units?.[0];
  const capture = unit?.payments?.captures?.[0];
  return {
    status: data.status,
    paymentId: capture?.custom_id || unit?.custom_id || null,
    payerEmail: data.payer?.email_address || null,
    captureId: capture?.id || null,
  };
}

export async function verifyPayPalWebhookSignature(params: {
  headers: Headers;
  rawBody: string;
}): Promise<boolean> {
  const webhookId = process.env.PAYPAL_WEBHOOK_ID?.trim();
  if (!webhookId) return false;
  const token = await getPayPalAccessToken();
  const body = {
    auth_algo: params.headers.get("paypal-auth-algo"),
    cert_url: params.headers.get("paypal-cert-url"),
    transmission_id: params.headers.get("paypal-transmission-id"),
    transmission_sig: params.headers.get("paypal-transmission-sig"),
    transmission_time: params.headers.get("paypal-transmission-time"),
    webhook_id: webhookId,
    webhook_event: JSON.parse(params.rawBody),
  };
  const res = await fetch(
    `${getPayPalBaseUrl()}/v1/notifications/verify-webhook-signature`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    }
  );
  if (!res.ok) return false;
  const data = (await res.json()) as { verification_status?: string };
  return data.verification_status === "SUCCESS";
}

import { NextResponse } from "next/server";
import { requirePanelUser, writeAuditLog } from "@/lib/auth";
import { decryptString } from "@/lib/crypto";
import { sendSupportEmail, type MailLocale } from "@/lib/mail";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { resolveWelcomeLocale } from "@/lib/welcome-email";

export const runtime = "nodejs";

const VALID_LOCALES = new Set<MailLocale>(["fr", "en", "es", "pt", "ar", "ja", "zh", "ru", "de", "it", "nl", "pl", "tr"]);

const BADGE_BY_LOCALE: Record<MailLocale, string> = {
  fr: "Support Client",
  en: "Customer Support",
  es: "Soporte al Cliente",
  pt: "Suporte ao Cliente",
  ar: "دعم العملاء",
  ja: "カスタマーサポート",
  zh: "客户支持",
  ru: "Служба поддержки",
  de: "Kundensupport",
  it: "Supporto Clienti",
  nl: "Klantenservice",
  pl: "Obsługa Klienta",
  tr: "Müşteri Desteği",
};

const PORTAL_CTA_BY_LOCALE: Record<MailLocale, string> = {
  fr: "Ouvrir mon portail ApazPlayer",
  en: "Open my ApazPlayer Portal",
  es: "Abrir mi portal ApazPlayer",
  pt: "Abrir meu portal ApazPlayer",
  ar: "فتح بوابة ApazPlayer الخاصة بي",
  ja: "ApazPlayer ポータルを開く",
  zh: "打开我的 ApazPlayer 门户",
  ru: "Открыть портал ApazPlayer",
  de: "Mein ApazPlayer-Portal öffnen",
  it: "Apri il mio portale ApazPlayer",
  nl: "Open mijn ApazPlayer-portaal",
  pl: "Otwórz mój portal ApazPlayer",
  tr: "ApazPlayer Portalımı Aç",
};

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "Identifiant de paiement invalide." }, { status: 400 });
  }

  let body: {
    subject?: string;
    text?: string;
    lang?: string;
    includePortalLink?: boolean;
    template?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }

  const subject = String(body.subject || "").trim().slice(0, 200);
  const text = String(body.text || "").trim().slice(0, 10_000);
  const includePortalLink = Boolean(body.includePortalLink);
  const template = typeof body.template === "string" ? body.template.trim().slice(0, 64) : undefined;

  if (!subject || !text) {
    return NextResponse.json({ error: "Objet et message requis." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const { data: payment } = await admin
    .from("payments")
    .select("id, kind, device_id, customer_email, metadata")
    .eq("id", id)
    .maybeSingle();

  if (!payment) {
    return NextResponse.json({ error: "Paiement introuvable." }, { status: 404 });
  }
  if (!payment.customer_email) {
    return NextResponse.json(
      { error: "Aucune adresse e-mail client associée à ce paiement." },
      { status: 400 }
    );
  }

  const meta = (payment.metadata || {}) as Record<string, unknown>;
  let device: {
    id: string;
    mac_address: string;
    device_key_enc: string | null;
    device_key_iv: string | null;
    device_key_tag: string | null;
    country_code: string | null;
  } | null = null;

  if (payment.device_id) {
    const { data } = await admin
      .from("devices")
      .select("id, mac_address, device_key_enc, device_key_iv, device_key_tag, country_code")
      .eq("id", payment.device_id)
      .maybeSingle();
    if (data) device = data;
  }
  if (!device && typeof meta.mac_address === "string") {
    const { data } = await admin
      .from("devices")
      .select("id, mac_address, device_key_enc, device_key_iv, device_key_tag, country_code")
      .eq("mac_address", meta.mac_address)
      .maybeSingle();
    if (data) device = data;
  }

  const macAddress =
    device?.mac_address || (typeof meta.mac_address === "string" ? meta.mac_address : null);

  const requestedLang = typeof body.lang === "string" ? (body.lang.trim().toLowerCase() as MailLocale) : null;
  const locale: MailLocale =
    requestedLang && VALID_LOCALES.has(requestedLang)
      ? requestedLang
      : resolveWelcomeLocale(device?.country_code ?? null);

  let portalUrl: string | undefined;
  if (includePortalLink) {
    let plainDeviceKey: string | null = null;
    if (device?.device_key_enc && device?.device_key_iv && device?.device_key_tag) {
      try {
        plainDeviceKey = decryptString(
          device.device_key_enc,
          device.device_key_iv,
          device.device_key_tag
        );
      } catch {
        plainDeviceKey = null;
      }
    }
    portalUrl =
      plainDeviceKey && macAddress
        ? `https://panel.apazplayer.com/portal?mac=${encodeURIComponent(macAddress)}&key=${encodeURIComponent(plainDeviceKey)}`
        : "https://panel.apazplayer.com/portal";
  }

  try {
    const res = await sendSupportEmail({
      to: payment.customer_email,
      subject,
      text,
      includeSignature: true,
      badge: BADGE_BY_LOCALE[locale],
      headline: subject,
      ...(portalUrl ? { ctaLabel: PORTAL_CTA_BY_LOCALE[locale], ctaUrl: portalUrl } : {}),
      lang: locale,
    });

    await writeAuditLog({
      actorId: auth.profile.id,
      actorRole: "super_admin",
      action: "admin.payment.custom_email",
      targetType: "payment",
      targetId: payment.id,
      metadata: {
        to: payment.customer_email,
        subject,
        locale,
        mac: macAddress,
        include_portal_link: includePortalLink,
        ...(template ? { template } : {}),
      },
    });

    return NextResponse.json({
      ok: true,
      to: payment.customer_email,
      locale,
      messageId: res.messageId,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Échec de l'envoi de l'e-mail.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

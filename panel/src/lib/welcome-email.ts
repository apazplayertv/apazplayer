import { getMailConfig, sendSupportEmail, type MailLocale } from "./mail";

const FR_COUNTRIES = new Set([
  "FR", "BE", "CH", "LU", "MC", "MA", "DZ", "TN", "SN", "CI", "CM", "GA", "RE", "BF", "ML",
]);
const ES_COUNTRIES = new Set([
  "ES", "MX", "AR", "CO", "CL", "PE", "VE", "EC", "GT", "CU", "DO", "HN", "PY", "SV", "CR", "PA", "UY",
]);
const PT_COUNTRIES = new Set(["BR", "PT", "AO", "MZ"]);
const AR_COUNTRIES = new Set(["SA", "AE", "EG", "SY", "LY", "QA", "KW", "BH", "OM", "JO", "LB", "IQ"]);

export function resolveWelcomeLocale(countryCode?: string | null): MailLocale {
  const cc = (countryCode || "").trim().toUpperCase();
  if (FR_COUNTRIES.has(cc)) return "fr";
  if (ES_COUNTRIES.has(cc)) return "es";
  if (PT_COUNTRIES.has(cc)) return "pt";
  if (AR_COUNTRIES.has(cc)) return "ar";
  return "en";
}

function formatAmount(cents: number, currency: string, locale: MailLocale): string {
  const sep = locale === "en" ? "." : ",";
  const value = (cents / 100).toFixed(2).replace(".", sep);
  const sym = currency.toUpperCase() === "EUR" ? "€" : currency.toUpperCase();
  return `${value} ${sym}`;
}

function formatPlatformPretty(platform?: string | null, appVersion?: string | null): string {
  if (/vega/i.test(appVersion || "")) return "Amazon Fire TV (Vega OS)";
  const map: Record<string, string> = {
    ps5: "PlayStation 5",
    windows: "Windows",
    macos: "macOS",
    android: "Android",
    android_tv: "Android TV",
    tizen: "Samsung Smart TV",
    webos: "LG Smart TV",
    ios: "iOS",
  };
  return (platform && map[platform]) || platform?.toUpperCase() || "ApazPlayer";
}

export async function sendCustomerWelcomeEmail(params: {
  to: string;
  kind: "b2c_1y" | "b2c_lifetime";
  macAddress: string;
  deviceKey?: string | null;
  amountCents: number;
  currency: string;
  provider: string;
  countryCode?: string | null;
  city?: string | null;
  platform?: string | null;
  appVersion?: string | null;
}): Promise<{ sent: boolean; locale: MailLocale }> {
  const cfg = getMailConfig();
  const locale = resolveWelcomeLocale(params.countryCode);
  if (!cfg || !params.to) {
    return { sent: false, locale };
  }

  const isLifetime = params.kind === "b2c_lifetime";
  const amount = formatAmount(params.amountCents, params.currency, locale);
  const deviceLabel = formatPlatformPretty(params.platform, params.appVersion);
  const providerLabel = params.provider.toUpperCase();
  const portalUrl =
    params.deviceKey && params.macAddress && params.macAddress !== "—"
      ? `https://panel.apazplayer.com/portal?mac=${encodeURIComponent(params.macAddress)}&key=${encodeURIComponent(params.deviceKey)}`
      : "https://panel.apazplayer.com/portal";

  const copy: Record<
    MailLocale,
    {
      subject: string;
      badge: string;
      headline: string;
      ctaLabel: string;
      text: string;
    }
  > = {
    fr: {
      subject: isLifetime
        ? "Bienvenue sur ApazPlayer — Votre licence À Vie est active !"
        : "Bienvenue sur ApazPlayer — Votre licence 1 An est active !",
      badge: isLifetime ? "LICENCE À VIE ACTIVÉE" : "LICENCE 1 AN ACTIVÉE",
      headline: "Merci et bienvenue sur ApazPlayer !",
      ctaLabel: "Ouvrir mon Portail Client",
      text: [
        "Bonjour,",
        "",
        "Merci pour votre confiance ! Votre licence ApazPlayer vient d'être activée automatiquement sur votre appareil :",
        "",
        `Formule : ${isLifetime ? "Licence À Vie" : "Licence 1 An"}`,
        `Adresse MAC : ${params.macAddress}`,
        ...(params.deviceKey ? [`Device Key : ${params.deviceKey}`] : []),
        `Appareil : ${deviceLabel}`,
        `Montant réglé : ${amount} (${providerLabel})`,
        "",
        "Comment ajouter votre playlist en 20 secondes :",
        "1. Cliquez sur le bouton ci-dessous : vous serez connecté automatiquement à votre Portail Client.",
        "2. Collez votre lien M3U ou saisissez vos identifiants Xtream.",
        "3. Relancez ou actualisez ApazPlayer sur votre appareil : votre playlist se synchronise automatiquement.",
        "",
        "Besoin d'aide ? Répondez directement à cet e-mail ou écrivez-nous à support@apazplayer.com — notre équipe vous répond rapidement.",
      ].join("\n"),
    },
    en: {
      subject: isLifetime
        ? "Welcome to ApazPlayer — Your Lifetime License is Active!"
        : "Welcome to ApazPlayer — Your 1-Year License is Active!",
      badge: isLifetime ? "LIFETIME LICENSE ACTIVE" : "1-YEAR LICENSE ACTIVE",
      headline: "Thank you & welcome to ApazPlayer!",
      ctaLabel: "Open my Client Portal",
      text: [
        "Hello,",
        "",
        "Thank you for your purchase! Your ApazPlayer license is now active on your device:",
        "",
        `Plan: ${isLifetime ? "Lifetime License" : "1-Year License"}`,
        `MAC Address: ${params.macAddress}`,
        ...(params.deviceKey ? [`Device Key: ${params.deviceKey}`] : []),
        `Device: ${deviceLabel}`,
        `Amount Paid: ${amount} (${providerLabel})`,
        "",
        "How to add your playlist in 20 seconds:",
        "1. Click the button below to open your Client Portal (you will be signed in automatically).",
        "2. Paste your M3U URL or enter your Xtream credentials.",
        "3. Restart or refresh ApazPlayer on your device and your playlist will sync automatically.",
        "",
        "Need any help? Simply reply to this email or contact us anytime at support@apazplayer.com — our team is here to help.",
      ].join("\n"),
    },
    es: {
      subject: isLifetime
        ? "Bienvenido a ApazPlayer — ¡Tu licencia de por vida está activa!"
        : "Bienvenido a ApazPlayer — ¡Tu licencia de 1 año está activa!",
      badge: isLifetime ? "LICENCIA DE POR VIDA ACTIVA" : "LICENCIA 1 AÑO ACTIVA",
      headline: "¡Gracias y bienvenido a ApazPlayer!",
      ctaLabel: "Abrir mi Portal de Cliente",
      text: [
        "Hola,",
        "",
        "¡Gracias por tu compra! Tu licencia de ApazPlayer ya está activada automáticamente en tu dispositivo:",
        "",
        `Plan: ${isLifetime ? "Licencia de por vida" : "Licencia de 1 año"}`,
        `Dirección MAC: ${params.macAddress}`,
        ...(params.deviceKey ? [`Device Key: ${params.deviceKey}`] : []),
        `Dispositivo: ${deviceLabel}`,
        `Importe pagado: ${amount} (${providerLabel})`,
        "",
        "Cómo añadir tu playlist en 20 segundos:",
        "1. Abre ApazPlayer en tu dispositivo y escanea el código QR (o haz clic en el botón de abajo).",
        "2. Inicia sesión con tu dirección MAC y Device Key, y añade tu enlace M3U o tus datos Xtream.",
        "3. Reinicia la app y tu playlist se sincronizará automáticamente.",
        "",
        "¿Necesitas ayuda? Responde directamente a este correo o escríbenos a support@apazplayer.com.",
      ].join("\n"),
    },
    pt: {
      subject: isLifetime
        ? "Bem-vindo ao ApazPlayer — Sua licença Vitalícia está ativa!"
        : "Bem-vindo ao ApazPlayer — Sua licença de 1 Ano está ativa!",
      badge: isLifetime ? "LICENÇA VITALÍCIA ATIVA" : "LICENÇA 1 ANO ATIVA",
      headline: "Obrigado e bem-vindo ao ApazPlayer!",
      ctaLabel: "Abrir meu Portal do Cliente",
      text: [
        "Olá,",
        "",
        "Obrigado pela sua compra! Sua licença ApazPlayer já está ativada automaticamente no seu dispositivo:",
        "",
        `Plano: ${isLifetime ? "Licença Vitalícia" : "Licença de 1 Ano"}`,
        `Endereço MAC: ${params.macAddress}`,
        ...(params.deviceKey ? [`Device Key: ${params.deviceKey}`] : []),
        `Dispositivo: ${deviceLabel}`,
        `Valor pago: ${amount} (${providerLabel})`,
        "",
        "Como adicionar sua playlist em 20 segundos:",
        "1. Abra o ApazPlayer no seu dispositivo e escaneie o QR code (ou clique no botão abaixo).",
        "2. Entre com seu endereço MAC e Device Key e adicione seu link M3U ou dados Xtream.",
        "3. Reinicie o aplicativo e sua playlist será sincronizada automaticamente.",
        "",
        "Precisa de ajuda? Responda diretamente a este e-mail ou escreva para support@apazplayer.com.",
      ].join("\n"),
    },
    ar: {
      subject: isLifetime
        ? "مرحبًا بك في ApazPlayer — تم تفعيل رخصتك مدى الحياة!"
        : "مرحبًا بك في ApazPlayer — تم تفعيل رخصتك لمدة سنة!",
      badge: isLifetime ? "رخصة مدى الحياة مفعّلة" : "رخصة سنة واحدة مفعّلة",
      headline: "شكرًا لك ومرحبًا بك في ApazPlayer!",
      ctaLabel: "فتح بوابة العميل",
      text: [
        "مرحبًا،",
        "",
        "شكرًا لثقتك بنا! تم تفعيل رخصة ApazPlayer تلقائيًا على جهازك:",
        "",
        `الباقة: ${isLifetime ? "رخصة مدى الحياة" : "رخصة سنة واحدة"}`,
        `عنوان MAC: ${params.macAddress}`,
        ...(params.deviceKey ? [`Device Key: ${params.deviceKey}`] : []),
        `الجهاز: ${deviceLabel}`,
        `المبلغ المدفوع: ${amount} (${providerLabel})`,
        "",
        "لإضافة قائمة التشغيل الخاصة بك بسهولة:",
        "1. افتح تطبيق ApazPlayer على جهازك وامسح رمز QR (أو اضغط على الزر أدناه).",
        "2. سجّل الدخول باستخدام عنوان MAC و Device Key وأضف رابط M3U أو بيانات Xtream الخاصة بك.",
        "3. أعد تشغيل التطبيق وستتم مزامنة قائمتك تلقائيًا.",
        "",
        "هل تحتاج إلى مساعدة؟ يمكنك الرد مباشرة على هذا البريد أو مراسلتنا على support@apazplayer.com.",
      ].join("\n"),
    },
  };

  const c = copy[locale];
  await sendSupportEmail({
    to: params.to,
    replyTo: cfg.user,
    subject: c.subject,
    badge: c.badge,
    headline: c.headline,
    includeSignature: true,
    ctaLabel: c.ctaLabel,
    ctaUrl: portalUrl,
    text: c.text,
    lang: locale,
  });

  return { sent: true, locale };
}

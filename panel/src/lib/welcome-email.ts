import {
  getMailConfig,
  sendSupportEmail,
  type EmailSecondaryBlock,
  type MailLocale,
} from "./mail";
import { deriveDeviceMemberCode } from "./vip-auth";

const FR_COUNTRIES = new Set([
  "FR", "BE", "CH", "LU", "MC", "MA", "DZ", "TN", "SN", "CI", "CM", "GA", "RE", "BF", "ML",
]);
const ES_COUNTRIES = new Set([
  "ES", "MX", "AR", "CO", "CL", "PE", "VE", "EC", "GT", "CU", "DO", "HN", "PY", "SV", "CR", "PA", "UY",
]);
const PT_COUNTRIES = new Set(["BR", "PT", "AO", "MZ"]);
const AR_COUNTRIES = new Set(["SA", "AE", "EG", "SY", "LY", "QA", "KW", "BH", "OM", "JO", "LB", "IQ"]);
const JA_COUNTRIES = new Set(["JP"]);
const ZH_COUNTRIES = new Set(["CN", "TW", "HK", "MO"]);
const RU_COUNTRIES = new Set(["RU", "BY", "KZ", "KG"]);
const DE_COUNTRIES = new Set(["DE", "AT"]);
const IT_COUNTRIES = new Set(["IT", "SM", "VA"]);
const NL_COUNTRIES = new Set(["NL"]);
const PL_COUNTRIES = new Set(["PL"]);
const TR_COUNTRIES = new Set(["TR"]);

export function resolveWelcomeLocale(countryCode?: string | null): MailLocale {
  const cc = (countryCode || "").trim().toUpperCase();
  if (FR_COUNTRIES.has(cc)) return "fr";
  if (ES_COUNTRIES.has(cc)) return "es";
  if (PT_COUNTRIES.has(cc)) return "pt";
  if (AR_COUNTRIES.has(cc)) return "ar";
  if (JA_COUNTRIES.has(cc)) return "ja";
  if (ZH_COUNTRIES.has(cc)) return "zh";
  if (RU_COUNTRIES.has(cc)) return "ru";
  if (DE_COUNTRIES.has(cc)) return "de";
  if (IT_COUNTRIES.has(cc)) return "it";
  if (NL_COUNTRIES.has(cc)) return "nl";
  if (PL_COUNTRIES.has(cc)) return "pl";
  if (TR_COUNTRIES.has(cc)) return "tr";
  return "en";
}

function formatAmount(cents: number, currency: string, locale: MailLocale): string {
  const sep = locale === "en" || locale === "ja" || locale === "zh" ? "." : ",";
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
  lang?: string | null;
  city?: string | null;
  platform?: string | null;
  appVersion?: string | null;
}): Promise<{ sent: boolean; locale: MailLocale }> {
  const cfg = getMailConfig();
  const locale = normalizeMailLocale(params.lang, params.countryCode);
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

  // Use the device's permanent personal Member Code (APZ-XXXXXX) when MAC is known.
  // Legacy VIP-XXXXXX access codes are no longer issued.
  const hasMac = Boolean(params.macAddress && params.macAddress !== "—");
  const vipCode = hasMac ? deriveDeviceMemberCode(params.macAddress) : null;
  const vipParams = new URLSearchParams();
  if (vipCode) vipParams.set("code", vipCode);
  if (params.macAddress && params.macAddress !== "—") vipParams.set("mac", params.macAddress);
  vipParams.set("email", params.to);
  vipParams.set("lang", locale);
  const vipMagicUrl = `https://panel.apazplayer.com/vip?${vipParams.toString()}`;

  const vipSection: Record<MailLocale, string[]> = {
    fr: vipCode
      ? [
          "",
          "--- ACCÈS PRIVÉ MEMBRE (ESPACE VIP) ---",
          "En tant que membre ApazPlayer, vous bénéficiez d'un accès privé à notre espace offres & bouquets internationaux (1 mois, 3 mois, 6 mois ou 1 an sans engagement, activés sur votre adresse MAC) :",
          `Lien direct (pré-rempli) : ${vipMagicUrl}`,
          `Votre code personnel : ${vipCode}`,
        ]
      : [],
    en: vipCode
      ? [
          "",
          "--- PRIVATE MEMBER ACCESS (VIP AREA) ---",
          "As an ApazPlayer member, you have private access to our international bouquets & plans (1, 3, 6 or 12-month plans with no auto-renewal, activated directly on your MAC address):",
          `Direct link (pre-filled): ${vipMagicUrl}`,
          `Your personal code: ${vipCode}`,
        ]
      : [],
    es: vipCode
      ? [
          "",
          "--- ACCESO PRIVADO MIEMBRO (ESPACIO VIP) ---",
          "Como miembro de ApazPlayer, tienes acceso privado a nuestros paquetes internacionales (planes de 1, 3, 6 o 12 meses sin renovación automática, activados en tu dirección MAC):",
          `Enlace directo (prerrellenado): ${vipMagicUrl}`,
          `Tu código personal: ${vipCode}`,
        ]
      : [],
    pt: vipCode
      ? [
          "",
          "--- ACESSO PRIVADO MEMBRO (ESPAÇO VIP) ---",
          "Como membro ApazPlayer, você tem acesso privado aos nossos pacotes internacionais (planos de 1, 3, 6 ou 12 meses sem renovação automática, ativados no seu endereço MAC):",
          `Link direto (pré-preenchido): ${vipMagicUrl}`,
          `Seu código pessoal: ${vipCode}`,
        ]
      : [],
    ar: vipCode
      ? [
          "",
          "--- دخول خاص للأعضاء (المساحة VIP) ---",
          "كعضو في ApazPlayer، يمكنك الدخول إلى المساحة الخاصة لاستعراض جميع الباقات العالمية (خطط شهر، 3 أشهر، 6 أشهر أو سنة بدون تجديد تلقائي، مفعّلة مباشرة على عنوان MAC):",
          `الرابط المباشر: ${vipMagicUrl}`,
          `رمز الدخول الشخصي: ${vipCode}`,
        ]
      : [],
    ja: vipCode
      ? [
          "",
          "--- メンバー専用アクセス (VIPエリア) ---",
          "ApazPlayerメンバーとして、国際パッケージの専用エリアにアクセスいただけます（自動更新なしの1・3・6・12ヶ月プラン、MACアドレスへ直接有効化）：",
          `ダイレクトリンク: ${vipMagicUrl}`,
          `個人アクセスコード: ${vipCode}`,
        ]
      : [],
    zh: vipCode
      ? [
          "",
          "--- 会员专属通道 (VIP 专区) ---",
          "作为 ApazPlayer 会员，您可以私密访问我们的国际频道与点播套餐专区（1、3、6 或 12 个月灵活方案，无自动续费，直接在您的 MAC 地址上激活）：",
          `直达链接：${vipMagicUrl}`,
          `您的专属代码：${vipCode}`,
        ]
      : [],
    ru: vipCode
      ? [
          "",
          "--- ПРИВАТНЫЙ ДОСТУП (VIP-ЗОНА) ---",
          "Как участник ApazPlayer вы получаете приватный доступ к международным пакетам (1, 3, 6 или 12 месяцев без автопродления, активация прямо на ваш MAC-адрес):",
          `Прямая ссылка: ${vipMagicUrl}`,
          `Ваш личный код: ${vipCode}`,
        ]
      : [],
    de: vipCode
      ? [
          "",
          "--- PRIVATER MITGLIEDZUGANG (VIP-BEREICH) ---",
          "Als Mitglied von ApazPlayer hast du privaten Zugang zu unseren internationalen Bouquets & Plänen (1, 3, 6 oder 12 Monate Pläne ohne automatische Verlängerung, direkt auf deiner MAC-Adresse aktiviert):",
          `Direkter Link (vorab ausgefüllt): ${vipMagicUrl}`,
          `Dein persönlicher Code: ${vipCode}`,
        ]
      : [],
    it: vipCode
      ? [
          "",
          "--- ACCESSO PRIVATO MEMBRO (AREA VIP) ---",
          "Come membro di ApazPlayer, hai accesso privato ai nostri bouquet e piani internazionali (piani di 1, 3, 6 o 12 mesi senza rinnovo automatico, attivati direttamente sul tuo indirizzo MAC):",
          `Link diretto (precompilato): ${vipMagicUrl}`,
          `Il tuo codice personale: ${vipCode}`,
        ]
      : [],
    nl: vipCode
      ? [
          "",
          "--- PRIVÉ LID TOEGANG (VIP GEBIED) ---",
          "Als lid van ApazPlayer heb je privé toegang tot onze internationale bouquets & plannen (1, 3, 6 of 12 maanden plannen zonder automatische verlenging, direct geactiveerd op je MAC-adres):",
          `Directe link (vooraf ingevuld): ${vipMagicUrl}`,
          `Je persoonlijke code: ${vipCode}`,
        ]
      : [],
    pl: vipCode
      ? [
          "",
          "--- PRYWATNY DOSTĘP CZŁONKOWSKI (STREFA VIP) ---",
          "Jako członek ApazPlayer masz prywatny dostęp do naszych międzynarodowych pakietów i planów (1, 3, 6 lub 12 miesięcy bez automatycznego odnawiania, aktywowane bezpośrednio na adresie MAC):",
          `Bezpośredni link (uzupełniony): ${vipMagicUrl}`,
          `Twój osobisty kod: ${vipCode}`,
        ]
      : [],
    tr: vipCode
      ? [
          "",
          "--- ÖZEL ÜYE ERİŞİMİ (VIP ALANI) ---",
          "ApazPlayer üyesi olarak uluslararası paket ve planlarımıza özel erişiminiz vardır (otomatik yenileme olmadan 1, 3, 6 veya 12 ay, doğrudan MAC adresinizde etkinleştirilir):",
          `Doğrudan bağlantı (önceden doldurulmuş): ${vipMagicUrl}`,
          `Kişisel kodunuz: ${vipCode}`,
        ]
      : [],
  };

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
        "1. Haz clic en el botón de abajo: iniciarás sesión automáticamente en tu Portal de Cliente.",
        "2. Pega tu enlace M3U o introduce tus credenciales Xtream.",
        "3. Reinicia o actualiza ApazPlayer en tu dispositivo y tu playlist se sincronizará automáticamente.",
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
        "1. Clique no botão abaixo: você entrará automaticamente no seu Portal do Cliente.",
        "2. Cole seu link M3U ou insira suas credenciais Xtream.",
        "3. Reinicie ou atualize o ApazPlayer no seu dispositivo e sua playlist será sincronizada automaticamente.",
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
        "لإضافة قائمة التشغيل الخاصة بك في 20 ثانية:",
        "1. اضغط على الزر أدناه للدخول تلقائيًا إلى بوابة العميل الخاصة بك.",
        "2. الصق رابط M3U أو أدخل بيانات Xtream الخاصة بك.",
        "3. أعد تشغيل تطبيق ApazPlayer أو حدّثه على جهازك وستتم مزامنة قائمتك تلقائيًا.",
        "",
        "هل تحتاج إلى مساعدة؟ يمكنك الرد مباشرة على هذا البريد أو مراسلتنا على support@apazplayer.com.",
      ].join("\n"),
    },
    ja: {
      subject: isLifetime
        ? "ApazPlayerへようこそ — 永久ライセンスが有効になりました！"
        : "ApazPlayerへようこそ — 1年ライセンスが有効になりました！",
      badge: isLifetime ? "永久ライセンス有効" : "1年ライセンス有効",
      headline: "ありがとうございます！ApazPlayerへようこそ",
      ctaLabel: "クライアントポータルを開く",
      text: [
        "こんにちは。",
        "",
        "ご利用ありがとうございます！お使いのデバイスでApazPlayerライセンスが自動的に有効化されました：",
        "",
        `プラン：${isLifetime ? "永久ライセンス" : "1年ライセンス"}`,
        `MACアドレス：${params.macAddress}`,
        ...(params.deviceKey ? [`デバイスキー：${params.deviceKey}`] : []),
        `デバイス：${deviceLabel}`,
        `お支払い金額：${amount} (${providerLabel})`,
        "",
        "プレイリストを20秒で追加する方法：",
        "1. 下のボタンをクリックすると、クライアントポータルに自動ログインします。",
        "2. M3Uリンクを貼り付けるか、Xtreamアカウント情報を入力します。",
        "3. デバイスでApazPlayerを再起動（または更新）すると、プレイリストが自動的に同期されます。",
        "",
        "ご不明な点がございましたら、このメールに直接返信するか support@apazplayer.com までご連絡ください。",
      ].join("\n"),
    },
    zh: {
      subject: isLifetime
        ? "欢迎使用 ApazPlayer — 您的永久许可证已激活！"
        : "欢迎使用 ApazPlayer — 您的 1 年许可证已激活！",
      badge: isLifetime ? "永久许可证有效" : "1 年许可证有效",
      headline: "感谢支持！欢迎使用 ApazPlayer",
      ctaLabel: "打开客户门户",
      text: [
        "您好，",
        "",
        "感谢您的支持！您的 ApazPlayer 许可证已在设备上自动激活：",
        "",
        `方案：${isLifetime ? "永久许可证" : "1 年许可证"}`,
        `MAC 地址：${params.macAddress}`,
        ...(params.deviceKey ? [`设备密钥：${params.deviceKey}`] : []),
        `设备：${deviceLabel}`,
        `实付金额：${amount} (${providerLabel})`,
        "",
        "20 秒快速添加您的播放列表：",
        "1. 点击下方按钮自动登录您的客户门户。",
        "2. 粘贴您的 M3U 链接或输入 Xtream 账号信息。",
        "3. 在设备上重启或刷新 ApazPlayer，播放列表将自动同步。",
        "",
        "如需帮助，请直接回复此邮件或联系 support@apazplayer.com。",
      ].join("\n"),
    },
    ru: {
      subject: isLifetime
        ? "Добро пожаловать в ApazPlayer — пожизненная лицензия активна!"
        : "Добро пожаловать в ApazPlayer — лицензия на 1 год активна!",
      badge: isLifetime ? "ПОЖИЗНЕННАЯ ЛИЦЕНЗИЯ" : "ЛИЦЕНЗИЯ НА 1 ГОД",
      headline: "Спасибо! Добро пожаловать в ApazPlayer",
      ctaLabel: "Открыть портал клиента",
      text: [
        "Здравствуйте!",
        "",
        "Спасибо за покупку! Ваша лицензия ApazPlayer автоматически активирована на устройстве:",
        "",
        `Тариф: ${isLifetime ? "Пожизненная лицензия" : "Лицензия на 1 год"}`,
        `MAC-адрес: ${params.macAddress}`,
        ...(params.deviceKey ? [`Ключ устройства: ${params.deviceKey}`] : []),
        `Устройство: ${deviceLabel}`,
        `Оплачено: ${amount} (${providerLabel})`,
        "",
        "Как добавить плейлист за 20 секунд:",
        "1. Нажмите кнопку ниже для автоматического входа в портал клиента.",
        "2. Вставьте ссылку M3U или данные аккаунта Xtream.",
        "3. Перезапустите или обновите ApazPlayer на устройстве — плейлист синхронизируется автоматически.",
        "",
        "Нужна помощь? Ответьте на это письмо или напишите на support@apazplayer.com.",
      ].join("\n"),
    },
    de: {
      subject: isLifetime
        ? "Willkommen bei ApazPlayer – Deine lebenslange Lizenz ist aktiv!"
        : "Willkommen bei ApazPlayer – Deine 1-Jahres-Lizenz ist aktiv!",
      badge: isLifetime ? "LEBENSLAUFENDE LIZENZ AKTIV" : "1-JAHRES-LIZENZ AKTIV",
      headline: "Danke und willkommen bei ApazPlayer!",
      ctaLabel: "Öffne mein Kundenportal",
      text: [
        "Hallo,",
        "",
        "Danke für deinen Kauf! Deine ApazPlayer-Lizenz ist jetzt auf deinem Gerät aktiv:",
        "",
        `Plan: ${isLifetime ? "Lebenslange Lizenz" : "1-Jahres-Lizenz"}`,
        `MAC-Adresse: ${params.macAddress}`,
        ...(params.deviceKey ? [`Geräteschlüssel: ${params.deviceKey}`] : []),
        `Gerät: ${deviceLabel}`,
        `Betrag: ${amount} (${providerLabel})`,
        "",
        "So fügst du deine Playlist in 20 Sekunden hinzu:",
        "1. Klicke auf den Button unten, um dein Kundenportal zu öffnen (du wirst automatisch angemeldet).",
        "2. Füge deine M3U-URL ein oder gib deine Xtream-Zugangsdaten ein.",
        "3. Starte ApazPlayer auf deinem Gerät neu oder aktualisiere es, und deine Playlist wird automatisch synchronisiert.",
        "",
        "Brauchst du Hilfe? Antworte einfach auf diese E-Mail oder kontaktiere uns jederzeit unter support@apazplayer.com – unser Team ist hier, um zu helfen.",
      ].join("\n"),
    },
    it: {
      subject: isLifetime
        ? "Benvenuto in ApazPlayer – La tua licenza a vita è attiva!"
        : "Benvenuto in ApazPlayer – La tua licenza di 1 anno è attiva!",
      badge: isLifetime ? "LICENZA A VITA ATTIVA" : "LICENZA DI 1 ANNO ATTIVA",
      headline: "Grazie e benvenuto in ApazPlayer!",
      ctaLabel: "Apri il mio Portale Clienti",
      text: [
        "Ciao,",
        "",
        "Grazie per il tuo acquisto! La tua licenza ApazPlayer è ora attiva sul tuo dispositivo:",
        "",
        `Piano: ${isLifetime ? "Licenza a vita" : "Licenza di 1 anno"}`,
        `Indirizzo MAC: ${params.macAddress}`,
        ...(params.deviceKey ? [`Chiave dispositivo: ${params.deviceKey}`] : []),
        `Dispositivo: ${deviceLabel}`,
        `Importo pagato: ${amount} (${providerLabel})`,
        "",
        "Come aggiungere la tua playlist in 20 secondi:",
        "1. Clicca sul pulsante qui sotto per aprire il tuo Portale Clienti (verrai automaticamente registrato).",
        "2. Incolla il tuo URL M3U o inserisci le tue credenziali Xtream.",
        "3. Riavvia o aggiorna ApazPlayer sul tuo dispositivo e la tua playlist si sincronizzerà automaticamente.",
        "",
        "Hai bisogno di aiuto? Rispondi semplicemente a questa email o contattaci in qualsiasi momento a support@apazplayer.com – il nostro team è qui per aiutarti.",
      ].join("\n"),
    },
    nl: {
      subject: isLifetime
        ? "Welkom bij ApazPlayer – Je levenslange licentie is actief!"
        : "Welkom bij ApazPlayer – Je 1-jarige licentie is actief!",
      badge: isLifetime ? "LEVENSLANG LICENTIE ACTIEF" : "1-JAAR LICENTIE ACTIEF",
      headline: "Bedankt en welkom bij ApazPlayer!",
      ctaLabel: "Open mijn Klantenportaal",
      text: [
        "Hallo,",
        "",
        "Bedankt voor je aankoop! Je ApazPlayer-licentie is nu actief op je apparaat:",
        "",
        `Plan: ${isLifetime ? "Levenslange licentie" : "1-Jarige licentie"}`,
        `MAC-adres: ${params.macAddress}`,
        ...(params.deviceKey ? [`Apparaatsleutel: ${params.deviceKey}`] : []),
        `Apparaat: ${deviceLabel}`,
        `Betaald bedrag: ${amount} (${providerLabel})`,
        "",
        "Hoe je je afspeellijst in 20 seconden toevoegt:",
        "1. Klik op de knop hieronder om je Klantenportaal te openen (je wordt automatisch ingelogd).",
        "2. Plak je M3U-URL of voer je Xtream-inloggegevens in.",
        "3. Start ApazPlayer op je apparaat opnieuw op of vernieuw het, en je afspeellijst wordt automatisch gesynchroniseerd.",
        "",
        "Heb je hulp nodig? Beantwoord deze e-mail gewoon of neem op elk moment contact met ons op via support@apazplayer.com – ons team staat klaar om te helpen.",
      ].join("\n"),
    },
    pl: {
      subject: isLifetime
        ? "Witamy w ApazPlayer — Twoja dożywotnia licencja jest aktywna!"
        : "Witamy w ApazPlayer — Twoja roczna licencja jest aktywna!",
      badge: isLifetime ? "LICENCJA DOŻYWOTNIA AKTYWNA" : "LICENCJA 1 ROK AKTYWNA",
      headline: "Dziękujemy i witamy w ApazPlayer!",
      ctaLabel: "Otwórz mój Portal Klienta",
      text: [
        "Cześć,",
        "",
        "Dziękujemy za zakup! Twoja licencja ApazPlayer jest już aktywna na Twoim urządzeniu:",
        "",
        `Plan: ${isLifetime ? "Licencja dożywotnia" : "Licencja 1 rok"}`,
        `Adres MAC: ${params.macAddress}`,
        ...(params.deviceKey ? [`Klucz urządzenia: ${params.deviceKey}`] : []),
        `Urządzenie: ${deviceLabel}`,
        `Zapłacona kwota: ${amount} (${providerLabel})`,
        "",
        "Jak dodać listę w 20 sekund:",
        "1. Kliknij przycisk poniżej, aby otworzyć Portal Klienta (zalogujesz się automatycznie).",
        "2. Wklej adres URL listy M3U lub wpisz dane Xtream.",
        "3. Uruchom ponownie lub odśwież ApazPlayer na swoim urządzeniu — lista zsynchronizuje się automatycznie.",
        "",
        "Potrzebujesz pomocy? Odpowiedz na tę wiadomość lub napisz na support@apazplayer.com.",
      ].join("\n"),
    },
    tr: {
      subject: isLifetime
        ? "ApazPlayer'a hoş geldiniz — Ömür boyu lisansınız aktif!"
        : "ApazPlayer'a hoş geldiniz — 1 yıllık lisansınız aktif!",
      badge: isLifetime ? "ÖMÜR BOYU LİSANS AKTİF" : "1 YILLIK LİSANS AKTİF",
      headline: "Teşekkürler ve ApazPlayer'a hoş geldiniz!",
      ctaLabel: "Müşteri Portalımı Aç",
      text: [
        "Merhaba,",
        "",
        "Satın aldığınız için teşekkür ederiz! ApazPlayer lisansınız cihazınızda artık aktif:",
        "",
        `Plan: ${isLifetime ? "Ömür boyu lisans" : "1 Yıllık lisans"}`,
        `MAC Adresi: ${params.macAddress}`,
        ...(params.deviceKey ? [`Cihaz anahtarı: ${params.deviceKey}`] : []),
        `Cihaz: ${deviceLabel}`,
        `Ödenen tutar: ${amount} (${providerLabel})`,
        "",
        "Listenizi 20 saniyede nasıl eklersiniz:",
        "1. Müşteri Portalınızı açmak için aşağıdaki düğmeye tıklayın (otomatik giriş yapılır).",
        "2. M3U URL'nizi yapıştırın veya Xtream bilgilerinizi girin.",
        "3. Cihazınızda ApazPlayer'ı yeniden başlatın veya yenileyin; listeniz otomatik eşitlenecektir.",
        "",
        "Yardıma mı ihtiyacınız var? Bu e-postayı yanıtlayın veya support@apazplayer.com adresine yazın.",
      ].join("\n"),
    },
  };

  const vipSecondaryBlock: Record<MailLocale, EmailSecondaryBlock | undefined> = {
    fr: vipCode
      ? {
          badge: "ACCÈS PRIVÉ MEMBRE · VIP",
          title: "Votre espace offres & bouquets internationaux",
          body: "En tant que membre ApazPlayer, accédez à notre espace privé : formules 1, 3, 6 mois ou 1 an activées directement sur votre adresse MAC.",
          codeLabel: "Code personnel :",
          codeValue: vipCode,
          ctaLabel: "Accéder à mon Espace VIP",
          ctaUrl: vipMagicUrl,
        }
      : undefined,
    en: vipCode
      ? {
          badge: "PRIVATE MEMBER ACCESS · VIP",
          title: "Your private international bouquets area",
          body: "As an ApazPlayer member, you have private access to our international bouquets & plans: 1, 3, 6-month or 1-year plans activated directly on your MAC address.",
          codeLabel: "Personal code:",
          codeValue: vipCode,
          ctaLabel: "Open my VIP Area",
          ctaUrl: vipMagicUrl,
        }
      : undefined,
    es: vipCode
      ? {
          badge: "ACCESO PRIVADO · VIP",
          title: "Tu espacio privado de paquetes internacionales",
          body: "Como miembro de ApazPlayer, tienes acceso privado a nuestros paquetes internacionales: planes de 1, 3, 6 meses o 1 año activados en tu dirección MAC.",
          codeLabel: "Código personal:",
          codeValue: vipCode,
          ctaLabel: "Entrar a mi Espacio VIP",
          ctaUrl: vipMagicUrl,
        }
      : undefined,
    pt: vipCode
      ? {
          badge: "ACESSO PRIVADO · VIP",
          title: "Seu espaço privado de pacotes internacionais",
          body: "Como membro ApazPlayer, você tem acesso privado aos nossos pacotes internacionais: planos de 1, 3, 6 meses ou 1 ano ativados no seu endereço MAC.",
          codeLabel: "Código pessoal:",
          codeValue: vipCode,
          ctaLabel: "Abrir meu Espaço VIP",
          ctaUrl: vipMagicUrl,
        }
      : undefined,
    ar: vipCode
      ? {
          badge: "دخول خاص للأعضاء · VIP",
          title: "مساحتك الخاصة للباقات العالمية",
          body: "كعضو في ApazPlayer، يمكنك الدخول إلى المساحة الخاصة لاستعراض جميع الباقات العالمية: باقات شهر، 3 أشهر، 6 أشهر أو سنة مفعّلة مباشرة على عنوان MAC.",
          codeLabel: "رمز الدخول:",
          codeValue: vipCode,
          ctaLabel: "فتح المساحة الخاصة VIP",
          ctaUrl: vipMagicUrl,
        }
      : undefined,
    ja: vipCode
      ? {
          badge: "メンバー専用アクセス · VIP",
          title: "国際パッケージ専用エリア",
          body: "ApazPlayerメンバー限定で、国際パッケージの専用エリアをご利用いただけます（1・3・6・12ヶ月プラン、MACアドレスへ直接有効化）。",
          codeLabel: "個人コード：",
          codeValue: vipCode,
          ctaLabel: "VIPエリアを開く",
          ctaUrl: vipMagicUrl,
        }
      : undefined,
    zh: vipCode
      ? {
          badge: "会员专属通道 · VIP",
          title: "您的国际频道套餐专区",
          body: "作为 ApazPlayer 会员，您可以私密访问国际频道与点播套餐专区（1、3、6 或 12 个月方案，直接在 MAC 地址上激活）。",
          codeLabel: "专属代码：",
          codeValue: vipCode,
          ctaLabel: "进入 VIP 专区",
          ctaUrl: vipMagicUrl,
        }
      : undefined,
    ru: vipCode
      ? {
          badge: "ПРИВАТНЫЙ ДОСТУП · VIP",
          title: "Ваша зона международных пакетов",
          body: "Как участник ApazPlayer вы получаете доступ к приватной зоне международных пакетов: планы на 1, 3, 6 или 12 месяцев с активацией прямо на ваш MAC.",
          codeLabel: "Личный код:",
          codeValue: vipCode,
          ctaLabel: "Открыть VIP-зону",
          ctaUrl: vipMagicUrl,
        }
      : undefined,
    de: vipCode
      ? {
          badge: "PRIVATE MITGLIEDSZUGANG · VIP",
          title: "Dein privater internationaler Bouquets-Bereich",
          body: "Als Mitglied von ApazPlayer hast du privaten Zugang zu unseren internationalen Bouquets & Plänen: 1, 3, 6 Monate oder 1 Jahr Pläne, die direkt auf deiner MAC-Adresse aktiviert werden.",
          codeLabel: "Persönlicher Code:",
          codeValue: vipCode,
          ctaLabel: "Öffne meinen VIP-Bereich",
          ctaUrl: vipMagicUrl,
        }
      : undefined,
    it: vipCode
      ? {
          badge: "ACCESSO PRIVATO AI MEMBRI · VIP",
          title: "La tua area privata di bouquet internazionali",
          body: "Come membro di ApazPlayer, hai accesso privato ai nostri bouquet e piani internazionali: piani di 1, 3, 6 mesi o 1 anno attivati direttamente sul tuo indirizzo MAC.",
          codeLabel: "Codice personale:",
          codeValue: vipCode,
          ctaLabel: "Apri la mia area VIP",
          ctaUrl: vipMagicUrl,
        }
      : undefined,
    nl: vipCode
      ? {
          badge: "PRIVÉ LIDMAATSCHAP TOEGANG · VIP",
          title: "Jouw privé internationale bouquets gebied",
          body: "Als lid van ApazPlayer heb je privé toegang tot onze internationale bouquets & plannen: 1, 3, 6 maanden of 1 jaar plannen die direct op jouw MAC-adres worden geactiveerd.",
          codeLabel: "Persoonlijke code:",
          codeValue: vipCode,
          ctaLabel: "Open mijn VIP-gebied",
          ctaUrl: vipMagicUrl,
        }
      : undefined,
    pl: vipCode
      ? {
          badge: "PRYWATNY DOSTĘP · VIP",
          title: "Twoja prywatna strefa pakietów międzynarodowych",
          body: "Jako członek ApazPlayer masz dostęp do naszych pakietów i planów 1, 3, 6 lub 12 miesięcy aktywowanych bezpośrednio na Twoim adresie MAC.",
          codeLabel: "Osobisty kod:",
          codeValue: vipCode,
          ctaLabel: "Otwórz strefę VIP",
          ctaUrl: vipMagicUrl,
        }
      : undefined,
    tr: vipCode
      ? {
          badge: "ÖZEL ÜYE ERİŞİMİ · VIP",
          title: "Özel uluslararası paket alanınız",
          body: "ApazPlayer üyesi olarak doğrudan MAC adresinizde etkinleştirilen 1, 3, 6 veya 12 aylık paketlerimize özel erişiminiz vardır.",
          codeLabel: "Kişisel kod:",
          codeValue: vipCode,
          ctaLabel: "VIP alanımı aç",
          ctaUrl: vipMagicUrl,
        }
      : undefined,
  };

  const c = copy[locale];
  const plainVipExtra = vipSection[locale].length > 0 ? vipSection[locale].join("\n") : undefined;
  await sendSupportEmail({
    to: params.to,
    replyTo: cfg.user,
    subject: c.subject,
    badge: c.badge,
    headline: c.headline,
    includeSignature: true,
    ctaLabel: c.ctaLabel,
    ctaUrl: portalUrl,
    secondaryBlock: vipSecondaryBlock[locale],
    hidePlayerDisclaimer: Boolean(vipCode),
    text: c.text,
    plainTextExtra: plainVipExtra,
    lang: locale,
  });

  return { sent: true, locale };
}

export function localizeVipPassLabel(rawLabel: string | null | undefined, locale: MailLocale): string {
  const s = (rawLabel || "").trim();
  const is3m = /3\s*(mois|month|mes|أشهر|ヶ月|个月|мес)/i.test(s) || /\b3m\b/i.test(s);
  const is6m = /6\s*(mois|month|mes|أشهر|ヶ月|个月|мес)/i.test(s) || /\b6m\b/i.test(s);
  const is12m = /12\s*(mois|month|mes|شهر|ヶ月|个月|мес)|1\s*(an|year|año|ano|年|год)/i.test(s) || /\b12m\b/i.test(s);

  const labels: Record<MailLocale, { m3: string; m6: string; m12: string; fallback: string }> = {
    fr: { m3: "Pass VIP 3 mois", m6: "Pass VIP 6 mois", m12: "Pass VIP 12 mois", fallback: "Pass VIP ApazPlayer" },
    en: { m3: "VIP Pass 3 Months", m6: "VIP Pass 6 Months", m12: "VIP Pass 12 Months", fallback: "ApazPlayer VIP Pass" },
    es: { m3: "Pase VIP 3 Meses", m6: "Pase VIP 6 Meses", m12: "Pase VIP 12 Meses", fallback: "Pase VIP ApazPlayer" },
    pt: { m3: "Passe VIP 3 Meses", m6: "Passe VIP 6 Meses", m12: "Passe VIP 12 Meses", fallback: "Passe VIP ApazPlayer" },
    ar: { m3: "باقة VIP لمدة 3 أشهر", m6: "باقة VIP لمدة 6 أشهر", m12: "باقة VIP لمدة 12 شهراً", fallback: "باقة VIP ApazPlayer" },
    ja: { m3: "VIPパス 3ヶ月", m6: "VIPパス 6ヶ月", m12: "VIPパス 12ヶ月", fallback: "ApazPlayer VIPパス" },
    zh: { m3: "VIP 通行证 3 个月", m6: "VIP 通行证 6 个月", m12: "VIP 通行证 12 个月", fallback: "ApazPlayer VIP 通行证" },
    ru: { m3: "VIP-пасс 3 месяца", m6: "VIP-пасс 6 месяцев", m12: "VIP-пасс 12 месяцев", fallback: "VIP-пасс ApazPlayer" },
    de: { m3: "VIP-Pass 3 Monate", m6: "VIP-Pass 6 Monate", m12: "VIP-Pass 12 Monate", fallback: "ApazPlayer VIP-Pass" },
    it: { m3: "Pass VIP 3 Mesi", m6: "Pass VIP 6 Mesi", m12: "Pass VIP 12 Mesi", fallback: "Pass VIP ApazPlayer" },
    nl: { m3: "VIP-pas 3 Maanden", m6: "VIP-pas 6 Maanden", m12: "VIP-pas 12 Maanden", fallback: "ApazPlayer VIP-pas" },
    pl: { m3: "VIP Pass 3 Miesiące", m6: "VIP Pass 6 Miesięcy", m12: "VIP Pass 12 Miesięcy", fallback: "ApazPlayer VIP Pass" },
    tr: { m3: "VIP Pass 3 Ay", m6: "VIP Pass 6 Ay", m12: "VIP Pass 12 Ay", fallback: "ApazPlayer VIP Pass" },
  };

  const l = labels[locale];
  if (is12m) return l.m12;
  if (is6m) return l.m6;
  if (is3m) return l.m3;
  return s || l.fallback;
}

function buildVipMagicUrl(params: {
  macAddress?: string | null;
  email: string;
  locale: MailLocale;
}): { memberCode: string | null; vipUrl: string } {
  const hasMac = Boolean(params.macAddress && params.macAddress.trim() && params.macAddress !== "—");
  const memberCode = hasMac ? deriveDeviceMemberCode(params.macAddress!.trim()) : null;
  const qp = new URLSearchParams();
  if (memberCode) qp.set("code", memberCode);
  if (hasMac) qp.set("mac", params.macAddress!.trim().toUpperCase());
  qp.set("email", params.email.trim().toLowerCase());
  qp.set("lang", params.locale);
  return { memberCode, vipUrl: `https://panel.apazplayer.com/vip?${qp.toString()}` };
}

export async function sendVipPassRequestEmail(params: {
  to: string;
  orderCode: string;
  packLabel?: string | null;
  amountCents: number;
  currency: string;
  macAddress?: string | null;
  countryCode?: string | null;
  lang?: string | null;
  clientName?: string | null;
  free1yLicenseIncluded?: boolean;
}): Promise<{ sent: boolean; locale: MailLocale }> {
  const cfg = getMailConfig();
  const locale = normalizeMailLocale(params.lang, params.countryCode);
  if (!cfg || !params.to) {
    return { sent: false, locale };
  }

  const planLabel = localizeVipPassLabel(params.packLabel, locale);
  const amount = formatAmount(params.amountCents, params.currency, locale);
  const { memberCode, vipUrl } = buildVipMagicUrl({
    macAddress: params.macAddress,
    email: params.to,
    locale,
  });
  const greeting = params.clientName?.trim() ? ` ${params.clientName.trim()}` : "";
  const macLine = params.macAddress && params.macAddress !== "—" ? params.macAddress : null;

  const copy: Record<
    MailLocale,
    { subject: string; badge: string; headline: string; ctaLabel: string; codeLabel: string; text: string }
  > = {
    fr: {
      subject: `Demande reçue (${params.orderCode}) — ${planLabel}`,
      badge: "DEMANDE ENREGISTRÉE",
      headline: `Votre demande ${planLabel} est bien enregistrée`,
      ctaLabel: "Ouvrir mon Espace Membre VIP",
      codeLabel: "Référence de commande",
      text: [
        `Bonjour${greeting},`,
        "",
        `Merci pour votre demande ! Votre commande ${planLabel} a bien été enregistrée et est en cours de validation par notre équipe.`,
        "",
        `Formule : ${planLabel}`,
        `Référence : ${params.orderCode}`,
        `Montant pré-autorisé : ${amount} (aucun débit avant validation)`,
        ...(macLine ? [`Adresse MAC : ${macLine}`] : []),
        ...(memberCode ? [`Code Membre : ${memberCode}`] : []),
        "",
        "Prochaine étape :",
        "Notre équipe vous recontacte très rapidement (par e-mail, téléphone ou via votre messagerie VIP) pour finaliser l'activation. Votre carte ne sera débitée qu'une fois votre Pass VIP validé.",
      ].join("\n"),
    },
    en: {
      subject: `Request received (${params.orderCode}) — ${planLabel}`,
      badge: "REQUEST RECEIVED",
      headline: `Your ${planLabel} request has been received`,
      ctaLabel: "Open my VIP Member Area",
      codeLabel: "Order reference",
      text: [
        `Hello${greeting},`,
        "",
        `Thank you! Your ${planLabel} request has been recorded and is now being reviewed by our team.`,
        "",
        `Plan: ${planLabel}`,
        `Reference: ${params.orderCode}`,
        `Pre-authorized amount: ${amount} (not charged until validated)`,
        ...(macLine ? [`MAC Address: ${macLine}`] : []),
        ...(memberCode ? [`Member Code: ${memberCode}`] : []),
        "",
        "Next step:",
        "Our team will contact you very shortly (by email, phone, or via your VIP messages) to complete activation. Your card will only be charged once your VIP Pass is validated.",
      ].join("\n"),
    },
    es: {
      subject: `Solicitud recibida (${params.orderCode}) — ${planLabel}`,
      badge: "SOLICITUD REGISTRADA",
      headline: `Tu solicitud de ${planLabel} ha sido registrada`,
      ctaLabel: "Abrir mi Espacio VIP",
      codeLabel: "Referencia de pedido",
      text: [
        `Hola${greeting},`,
        "",
        `¡Gracias! Tu solicitud de ${planLabel} ha sido registrada correctamente y está pendiente de validación por nuestro equipo.`,
        "",
        `Plan: ${planLabel}`,
        `Referencia: ${params.orderCode}`,
        `Importe preautorizado: ${amount} (sin cargo hasta la validación)`,
        ...(macLine ? [`Dirección MAC: ${macLine}`] : []),
        ...(memberCode ? [`Código de miembro: ${memberCode}`] : []),
        "",
        "Siguiente paso:",
        "Nuestro equipo se pondrá en contacto contigo muy pronto (por correo, teléfono o desde tu mensajería VIP) para completar la activación. Tu tarjeta solo se cobrará una vez validado tu Pase VIP.",
      ].join("\n"),
    },
    pt: {
      subject: `Pedido recebido (${params.orderCode}) — ${planLabel}`,
      badge: "PEDIDO REGISTRADO",
      headline: `Seu pedido de ${planLabel} foi registrado`,
      ctaLabel: "Abrir meu Espaço VIP",
      codeLabel: "Referência do pedido",
      text: [
        `Olá${greeting},`,
        "",
        `Obrigado! Seu pedido de ${planLabel} foi registrado e está em análise pela nossa equipe.`,
        "",
        `Plano: ${planLabel}`,
        `Referência: ${params.orderCode}`,
        `Valor pré-autorizado: ${amount} (sem cobrança até a validação)`,
        ...(macLine ? [`Endereço MAC: ${macLine}`] : []),
        ...(memberCode ? [`Código de membro: ${memberCode}`] : []),
        "",
        "Próximo passo:",
        "Nossa equipe entrará em contato muito em breve (por e-mail, telefone ou pelo chat VIP) para concluir a ativação. Seu cartão só será cobrado após a validação do seu Passe VIP.",
      ].join("\n"),
    },
    ar: {
      subject: `تم استلام طلبك (${params.orderCode}) — ${planLabel}`,
      badge: "تم تسجيل الطلب",
      headline: `تم تسجيل طلب ${planLabel} بنجاح`,
      ctaLabel: "فتح المساحة الخاصة VIP",
      codeLabel: "مرجع الطلب",
      text: [
        `مرحباً${greeting}،`,
        "",
        `شكراً لثقتك! تم تسجيل طلب ${planLabel} وهو الآن قيد المراجعة والتأكيد من طرف فريقنا.`,
        "",
        `الباقة: ${planLabel}`,
        `المرجع: ${params.orderCode}`,
        `المبلغ المحجوز مؤقتاً: ${amount} (لا يتم الخصم قبل التفعيل)`,
        ...(macLine ? [`عنوان MAC: ${macLine}`] : []),
        ...(memberCode ? [`رمز العضو: ${memberCode}`] : []),
        "",
        "الخطوة التالية:",
        "سيتواصل معك فريقنا قريباً جداً (عبر البريد الإلكتروني أو الهاتف أو رسائل المساحة الخاصة VIP) لإتمام التفعيل. لن يتم خصم المبلغ من بطاقتك إلا بعد تأكيد باقتك.",
      ].join("\n"),
    },
    ja: {
      subject: `お申し込み受付完了 (${params.orderCode}) — ${planLabel}`,
      badge: "受付完了",
      headline: `${planLabel} のお申し込みを受け付けました`,
      ctaLabel: "VIPメンバーエリアを開く",
      codeLabel: "注文参照コード",
      text: [
        `こんにちは${greeting}。`,
        "",
        `ありがとうございます！${planLabel} のお申し込みを受け付けました。現在スタッフが確認中です。`,
        "",
        `プラン：${planLabel}`,
        `参照コード：${params.orderCode}`,
        `仮承認金額：${amount}（承認されるまで請求されません）`,
        ...(macLine ? [`MACアドレス：${macLine}`] : []),
        ...(memberCode ? [`メンバーコード：${memberCode}`] : []),
        "",
        "次のステップ：",
        "まもなく担当スタッフよりメール・お電話またはVIPメッセージにてご連絡し、有効化を完了いたします。カードへの請求はVIPパスの承認後にのみ行われます。",
      ].join("\n"),
    },
    zh: {
      subject: `订单已收到 (${params.orderCode}) — ${planLabel}`,
      badge: "订单已受理",
      headline: `已收到您的 ${planLabel} 订单`,
      ctaLabel: "打开 VIP 会员专区",
      codeLabel: "订单编号",
      text: [
        `您好${greeting}，`,
        "",
        `感谢支持！我们已收到您的 ${planLabel} 订单，团队正在审核处理。`,
        "",
        `方案：${planLabel}`,
        `订单号：${params.orderCode}`,
        `预授权金额：${amount}（审核通过前不会扣款）`,
        ...(macLine ? [`MAC 地址：${macLine}`] : []),
        ...(memberCode ? [`会员代码：${memberCode}`] : []),
        "",
        "下一步：",
        "我们的团队将很快通过邮件、电话或 VIP 站内消息联系您完成激活。只有在您的 VIP 通行证确认后才会扣款。",
      ].join("\n"),
    },
    ru: {
      subject: `Заказ получен (${params.orderCode}) — ${planLabel}`,
      badge: "ЗАКАЗ ПРИНЯТ",
      headline: `Ваш заказ на ${planLabel} получен`,
      ctaLabel: "Открыть VIP-кабинет",
      codeLabel: "Номер заказа",
      text: [
        `Здравствуйте${greeting}!`,
        "",
        `Спасибо! Мы получили ваш заказ на ${planLabel}, команда уже проверяет его.`,
        "",
        `Тариф: ${planLabel}`,
        `Код заказа: ${params.orderCode}`,
        `Сумма предавторизации: ${amount} (списание только после подтверждения)`,
        ...(macLine ? [`MAC-адрес: ${macLine}`] : []),
        ...(memberCode ? [`Код участника: ${memberCode}`] : []),
        "",
        "Что дальше:",
        "Наша команда скоро свяжется с вами (по почте, телефону или в VIP-чате) для завершения активации. Списание произойдёт только после подтверждения VIP-пасса.",
      ].join("\n"),
    },
    de: {
      subject: `Anfrage erhalten (${params.orderCode}) — ${planLabel}`,
      badge: "ANFRAGE ERHALTEN",
      headline: `Deine ${planLabel} Anfrage wurde erhalten`,
      ctaLabel: "Mein VIP-Mitgliederbereich öffnen",
      codeLabel: "Bestellreferenz",
      text: [
        `Hallo${greeting},`,
        "",
        `Danke! Deine ${planLabel} Anfrage wurde aufgezeichnet und wird nun von unserem Team überprüft.`,
        "",
        `Plan: ${planLabel}`,
        `Referenz: ${params.orderCode}`,
        `Vorautorisierter Betrag: ${amount} (nicht berechnet, bis validiert)`,
        ...(macLine ? [`MAC-Adresse: ${macLine}`] : []),
        ...(memberCode ? [`Mitgliedscode: ${memberCode}`] : []),
        "",
        "Nächster Schritt:",
        "Unser Team wird dich in Kürze kontaktieren (per E-Mail, Telefon oder über deine VIP-Nachrichten), um die Aktivierung abzuschließen. Deine Karte wird erst belastet, wenn dein VIP-Pass validiert ist.",
      ].join("\n"),
    },
    it: {
      subject: `Richiesta ricevuta (${params.orderCode}) — ${planLabel}`,
      badge: "RICHIESTA RICEVUTA",
      headline: `La tua richiesta di ${planLabel} è stata ricevuta`,
      ctaLabel: "Apri la mia Area Membri VIP",
      codeLabel: "Riferimento ordine",
      text: [
        `Ciao${greeting},`,
        "",
        `Grazie! La tua richiesta di ${planLabel} è stata registrata ed è ora in fase di revisione dal nostro team.`,
        "",
        `Piano: ${planLabel}`,
        `Riferimento: ${params.orderCode}`,
        `Importo preautorizzato: ${amount} (non addebitato fino alla validazione)`,
        ...(macLine ? [`Indirizzo MAC: ${macLine}`] : []),
        ...(memberCode ? [`Codice membro: ${memberCode}`] : []),
        "",
        "Prossimo passo:",
        "Il nostro team ti contatterà a breve (via email, telefono o tramite i tuoi messaggi VIP) per completare l'attivazione. La tua carta verrà addebitata solo dopo la validazione del tuo Pass VIP.",
      ].join("\n"),
    },
    nl: {
      subject: `Verzoek ontvangen (${params.orderCode}) — ${planLabel}`,
      badge: "VERZOEK ONTVANGEN",
      headline: `Je ${planLabel} verzoek is ontvangen`,
      ctaLabel: "Open mijn VIP-lidmaatschapgebied",
      codeLabel: "Bestelreferentie",
      text: [
        `Hallo${greeting},`,
        "",
        `Bedankt! Je ${planLabel} verzoek is geregistreerd en wordt nu door ons team beoordeeld.`,
        "",
        `Plan: ${planLabel}`,
        `Referentie: ${params.orderCode}`,
        `Vooraf goedgekeurd bedrag: ${amount} (niet in rekening gebracht tot validatie)`,
        ...(macLine ? [`MAC-adres: ${macLine}`] : []),
        ...(memberCode ? [`Lidmaatschapscode: ${memberCode}`] : []),
        "",
        "Volgende stap:",
        "Ons team zal je binnenkort contacteren (per e-mail, telefoon of via je VIP-berichten) om de activatie te voltooien. Je kaart wordt pas belast zodra je VIP-pas is gevalideerd.",
      ].join("\n"),
    },
    pl: {
      subject: `Prośba otrzymana (${params.orderCode}) — ${planLabel}`,
      badge: "PROŚBA OTRZYMANA",
      headline: `Twoje zamówienie ${planLabel} zostało przyjęte`,
      ctaLabel: "Otwórz moją Strefę VIP",
      codeLabel: "Numer zamówienia",
      text: [
        `Cześć${greeting},`,
        "",
        `Dziękujemy! Twoje zamówienie ${planLabel} zostało zarejestrowane i jest weryfikowane przez nasz zespół.`,
        "",
        `Plan: ${planLabel}`,
        `Numer referencyjny: ${params.orderCode}`,
        `Kwota preautoryzowana: ${amount} (niepobrana przed zatwierdzeniem)`,
        ...(macLine ? [`Adres MAC: ${macLine}`] : []),
        ...(memberCode ? [`Kod członkowski: ${memberCode}`] : []),
        "",
        "Następny krok:",
        "Nasz zespół wkrótce się z Tobą skontaktuje (e-mailem, telefonicznie lub przez wiadomości VIP), aby dokończyć aktywację.",
      ].join("\n"),
    },
    tr: {
      subject: `Talep alındı (${params.orderCode}) — ${planLabel}`,
      badge: "TALEP ALINDI",
      headline: `${planLabel} talebiniz alındı`,
      ctaLabel: "VIP Üye Alanımı Aç",
      codeLabel: "Sipariş referansı",
      text: [
        `Merhaba${greeting},`,
        "",
        `Teşekkürler! ${planLabel} talebiniz kaydedildi ve ekibimiz tarafından inceleniyor.`,
        "",
        `Plan: ${planLabel}`,
        `Referans: ${params.orderCode}`,
        `Ön provizyon tutarı: ${amount} (onaylanana kadar tahsil edilmez)`,
        ...(macLine ? [`MAC Adresi: ${macLine}`] : []),
        ...(memberCode ? [`Üye kodu: ${memberCode}`] : []),
        "",
        "Sonraki adım:",
        "Ekibimiz aktivasyonu tamamlamak için yakında sizinle (e-posta, telefon veya VIP mesajlarınız üzerinden) iletişime geçecektir.",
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
    hidePlayerDisclaimer: true,
    highlightCode: {
      label: c.codeLabel,
      value: params.orderCode,
      hint: memberCode ? `VIP · ${memberCode}` : undefined,
    },
    ctaLabel: c.ctaLabel,
    ctaUrl: vipUrl,
    text: c.text,
    lang: locale,
  });

  return { sent: true, locale };
}

export async function sendVipPassValidatedEmail(params: {
  to: string;
  orderCode: string;
  packLabel?: string | null;
  amountCents: number;
  currency: string;
  provider: string;
  macAddress?: string | null;
  countryCode?: string | null;
  lang?: string | null;
  clientName?: string | null;
  free1yLicenseIncluded?: boolean;
  freeLifetimeLicenseIncluded?: boolean;
  giftVoucherCode?: string | null;
  giftVoucherPlan?: "1y" | "lifetime";
  giftVoucherCount?: number;
}): Promise<{ sent: boolean; locale: MailLocale }> {
  const cfg = getMailConfig();
  const locale = normalizeMailLocale(params.lang, params.countryCode);
  if (!cfg || !params.to) {
    return { sent: false, locale };
  }

  const planLabel = localizeVipPassLabel(params.packLabel, locale);
  const amount = formatAmount(params.amountCents, params.currency, locale);
  const providerLabel = params.provider.toUpperCase();
  const { memberCode, vipUrl } = buildVipMagicUrl({
    macAddress: params.macAddress,
    email: params.to,
    locale,
  });
  const greeting = params.clientName?.trim() ? ` ${params.clientName.trim()}` : "";
  const macLine = params.macAddress && params.macAddress !== "—" ? params.macAddress : null;

  const copy: Record<
    MailLocale,
    { subject: string; badge: string; headline: string; ctaLabel: string; codeLabel: string; text: string }
  > = {
    fr: {
      subject: `Confirmation & Validation (${params.orderCode}) — ${planLabel}`,
      badge: "PASS VIP VALIDÉ",
      headline: `Votre ${planLabel} est validé !`,
      ctaLabel: "Ouvrir mon Espace Membre VIP",
      codeLabel: "Référence validée",
      text: [
        `Bonjour${greeting},`,
        "",
        `Bonne nouvelle ! Votre paiement pour ${planLabel} vient d'être validé et confirmé.`,
        "",
        `Formule : ${planLabel}`,
        `Référence : ${params.orderCode}`,
        `Montant réglé : ${amount} (${providerLabel})`,
        ...(macLine ? [`Adresse MAC : ${macLine}`] : []),
        ...(memberCode ? [`Code Membre : ${memberCode}`] : []),
        "",
        "Votre accès est en cours d'activation / actif sur votre appareil. Redémarrez ou actualisez ApazPlayer si nécessaire.",
        "Besoin d'aide ? Répondez directement à cet e-mail ou écrivez-nous depuis votre messagerie VIP.",
      ].join("\n"),
    },
    en: {
      subject: `Confirmed & Validated (${params.orderCode}) — ${planLabel}`,
      badge: "VIP PASS VALIDATED",
      headline: `Your ${planLabel} is confirmed!`,
      ctaLabel: "Open my VIP Member Area",
      codeLabel: "Validated reference",
      text: [
        `Hello${greeting},`,
        "",
        `Great news! Your payment for ${planLabel} has been validated and confirmed.`,
        "",
        `Plan: ${planLabel}`,
        `Reference: ${params.orderCode}`,
        `Amount paid: ${amount} (${providerLabel})`,
        ...(macLine ? [`MAC Address: ${macLine}`] : []),
        ...(memberCode ? [`Member Code: ${memberCode}`] : []),
        "",
        "Your VIP Pass is now active / being activated on your device. Restart or refresh ApazPlayer if needed.",
        "Need help? Simply reply to this email or message us anytime from your VIP Member Area.",
      ].join("\n"),
    },
    es: {
      subject: `Confirmado y validado (${params.orderCode}) — ${planLabel}`,
      badge: "PASE VIP VALIDADO",
      headline: `¡Tu ${planLabel} está validado!`,
      ctaLabel: "Abrir mi Espacio VIP",
      codeLabel: "Referencia validada",
      text: [
        `Hola${greeting},`,
        "",
        `¡Buenas noticias! Tu pago de ${planLabel} ha sido validado y confirmado.`,
        "",
        `Plan: ${planLabel}`,
        `Referencia: ${params.orderCode}`,
        `Importe pagado: ${amount} (${providerLabel})`,
        ...(macLine ? [`Dirección MAC: ${macLine}`] : []),
        ...(memberCode ? [`Código de miembro: ${memberCode}`] : []),
        "",
        "Tu Pase VIP ya está activo o en curso de activación en tu dispositivo. Reinicia o actualiza ApazPlayer si es necesario.",
        "¿Necesitas ayuda? Responde a este correo o escríbenos desde tu Espacio VIP.",
      ].join("\n"),
    },
    pt: {
      subject: `Confirmado e validado (${params.orderCode}) — ${planLabel}`,
      badge: "PASSE VIP VALIDADO",
      headline: `Seu ${planLabel} foi validado!`,
      ctaLabel: "Abrir meu Espaço VIP",
      codeLabel: "Referência validada",
      text: [
        `Olá${greeting},`,
        "",
        `Ótima notícia! Seu pagamento do ${planLabel} foi validado e confirmado.`,
        "",
        `Plano: ${planLabel}`,
        `Referência: ${params.orderCode}`,
        `Valor pago: ${amount} (${providerLabel})`,
        ...(macLine ? [`Endereço MAC: ${macLine}`] : []),
        ...(memberCode ? [`Código de membro: ${memberCode}`] : []),
        "",
        "Seu Passe VIP já está ativo ou em ativação no seu dispositivo. Reinicie ou atualize o ApazPlayer se necessário.",
        "Precisa de ajuda? Responda a este e-mail ou envie uma mensagem pelo seu Espaço VIP.",
      ].join("\n"),
    },
    ar: {
      subject: `تم التأكيد والتفعيل (${params.orderCode}) — ${planLabel}`,
      badge: "تم تأكيد باقة VIP",
      headline: `تم تأكيد ${planLabel} بنجاح!`,
      ctaLabel: "فتح المساحة الخاصة VIP",
      codeLabel: "المرجع المؤكد",
      text: [
        `مرحباً${greeting}،`,
        "",
        `خبر سار! تم تأكيد واعتماد دفعتك لـ ${planLabel}.`,
        "",
        `الباقة: ${planLabel}`,
        `المرجع: ${params.orderCode}`,
        `المبلغ المدفوع: ${amount} (${providerLabel})`,
        ...(macLine ? [`عنوان MAC: ${macLine}`] : []),
        ...(memberCode ? [`رمز العضو: ${memberCode}`] : []),
        "",
        "باقتك الآن مفعّلة أو قيد التفعيل على جهازك. أعد تشغيل تطبيق ApazPlayer عند الحاجة.",
        "هل تحتاج إلى مساعدة؟ يمكنك الرد مباشرة على هذا البريد أو مراسلتنا من داخل مساحتك الخاصة VIP.",
      ].join("\n"),
    },
    ja: {
      subject: `承認・有効化完了 (${params.orderCode}) — ${planLabel}`,
      badge: "VIPパス承認済み",
      headline: `${planLabel} が承認されました！`,
      ctaLabel: "VIPメンバーエリアを開く",
      codeLabel: "承認済み参照コード",
      text: [
        `こんにちは${greeting}。`,
        "",
        `お知らせです！${planLabel} のお支払いが正式に承認・確定されました。`,
        "",
        `プラン：${planLabel}`,
        `参照コード：${params.orderCode}`,
        `お支払い金額：${amount} (${providerLabel})`,
        ...(macLine ? [`MACアドレス：${macLine}`] : []),
        ...(memberCode ? [`メンバーコード：${memberCode}`] : []),
        "",
        "お使いのデバイスでVIPパスが有効化されています。必要に応じてApazPlayerを再起動または更新してください。",
        "ご不明な点がございましたら、このメールに返信するかVIPエリアからお問い合わせください。",
      ].join("\n"),
    },
    zh: {
      subject: `已确认并激活 (${params.orderCode}) — ${planLabel}`,
      badge: "VIP 通行证已生效",
      headline: `您的 ${planLabel} 已通过审核！`,
      ctaLabel: "打开 VIP 会员专区",
      codeLabel: "已确认订单号",
      text: [
        `您好${greeting}，`,
        "",
        `好消息！您的 ${planLabel} 订单已正式确认并完成扣款。`,
        "",
        `方案：${planLabel}`,
        `订单号：${params.orderCode}`,
        `已付金额：${amount} (${providerLabel})`,
        ...(macLine ? [`MAC 地址：${macLine}`] : []),
        ...(memberCode ? [`会员代码：${memberCode}`] : []),
        "",
        "您的 VIP 通行证已在设备上生效，如有需要请重启或刷新 ApazPlayer。",
        "如需协助，请直接回复此邮件或在 VIP 专区联系我们。",
      ].join("\n"),
    },
    ru: {
      subject: `Подтверждено и активировано (${params.orderCode}) — ${planLabel}`,
      badge: "VIP-ПАСС АКТИВЕН",
      headline: `Ваш ${planLabel} подтверждён!`,
      ctaLabel: "Открыть VIP-кабинет",
      codeLabel: "Подтверждённый код",
      text: [
        `Здравствуйте${greeting}!`,
        "",
        `Отличные новости! Ваш заказ на ${planLabel} подтверждён и оплачен.`,
        "",
        `Тариф: ${planLabel}`,
        `Код заказа: ${params.orderCode}`,
        `Оплачено: ${amount} (${providerLabel})`,
        ...(macLine ? [`MAC-адрес: ${macLine}`] : []),
        ...(memberCode ? [`Код участника: ${memberCode}`] : []),
        "",
        "Ваш VIP-пасс уже активен на устройстве. При необходимости перезапустите или обновите ApazPlayer.",
        "Если нужна помощь — ответьте на это письмо или напишите нам из VIP-кабинета.",
      ].join("\n"),
    },
    de: {
      subject: `Bestätigt & Validiert (${params.orderCode}) — ${planLabel}`,
      badge: "VIP PASS VALIDIERT",
      headline: `Dein ${planLabel} ist bestätigt!`,
      ctaLabel: "Öffne meinen VIP-Mitgliederbereich",
      codeLabel: "Validierte Referenz",
      text: [
        `Hallo${greeting},`,
        "",
        `Tolle Neuigkeiten! Deine Zahlung für ${planLabel} wurde validiert und bestätigt.`,
        "",
        `Plan: ${planLabel}`,
        `Referenz: ${params.orderCode}`,
        `Bezahlt: ${amount} (${providerLabel})`,
        ...(macLine ? [`MAC-Adresse: ${macLine}`] : []),
        ...(memberCode ? [`Mitgliedscode: ${memberCode}`] : []),
        "",
        "Dein VIP-Pass ist jetzt aktiv / wird auf deinem Gerät aktiviert. Starte ApazPlayer neu oder aktualisiere, falls nötig.",
        "Brauchst du Hilfe? Antworte einfach auf diese E-Mail oder schreibe uns jederzeit aus deinem VIP-Mitgliederbereich.",
      ].join("\n"),
    },
    it: {
      subject: `Confermato e Validato (${params.orderCode}) — ${planLabel}`,
      badge: "VIP PASS VALIDATO",
      headline: `Il tuo ${planLabel} è confermato!`,
      ctaLabel: "Apri la mia Area Membri VIP",
      codeLabel: "Riferimento validato",
      text: [
        `Ciao${greeting},`,
        "",
        `Ottime notizie! Il tuo pagamento per ${planLabel} è stato convalidato e confermato.`,
        "",
        `Piano: ${planLabel}`,
        `Riferimento: ${params.orderCode}`,
        `Importo pagato: ${amount} (${providerLabel})`,
        ...(macLine ? [`Indirizzo MAC: ${macLine}`] : []),
        ...(memberCode ? [`Codice membro: ${memberCode}`] : []),
        "",
        "Il tuo Pass VIP è ora attivo / in fase di attivazione sul tuo dispositivo. Riavvia o aggiorna ApazPlayer se necessario.",
        "Hai bisogno di aiuto? Rispondi semplicemente a questa email o contattaci in qualsiasi momento dalla tua Area Membri VIP.",
      ].join("\n"),
    },
    nl: {
      subject: `Bevestigd & Gevalideerd (${params.orderCode}) — ${planLabel}`,
      badge: "VIP PASS GEVALIDEERD",
      headline: `Jouw ${planLabel} is bevestigd!`,
      ctaLabel: "Open mijn VIP-lidmaatschapgebied",
      codeLabel: "Geverifieerde referentie",
      text: [
        `Hallo${greeting},`,
        "",
        `Geweldig nieuws! Je betaling voor ${planLabel} is gevalideerd en bevestigd.`,
        "",
        `Plan: ${planLabel}`,
        `Referentie: ${params.orderCode}`,
        `Betaald bedrag: ${amount} (${providerLabel})`,
        ...(macLine ? [`MAC-adres: ${macLine}`] : []),
        ...(memberCode ? [`Lidcode: ${memberCode}`] : []),
        "",
        "Je VIP-pas is nu actief / wordt geactiveerd op je apparaat. Herstart of vernieuw ApazPlayer indien nodig.",
        "Heb je hulp nodig? Beantwoord deze e-mail of stuur ons op elk moment een bericht vanuit jouw VIP-lidmaatschapgebied.",
      ].join("\n"),
    },
    pl: {
      subject: `Potwierdzono i zatwierdzono (${params.orderCode}) — ${planLabel}`,
      badge: "VIP PASS ZATWIERDZONY",
      headline: `Twój ${planLabel} jest potwierdzony!`,
      ctaLabel: "Otwórz moją Strefę VIP",
      codeLabel: "Zweryfikowany numer",
      text: [
        `Cześć${greeting},`,
        "",
        `Świetna wiadomość! Twoja płatność za ${planLabel} została zatwierdzona i potwierdzona.`,
        "",
        `Plan: ${planLabel}`,
        `Numer referencyjny: ${params.orderCode}`,
        `Zapłacona kwota: ${amount} (${providerLabel})`,
        ...(macLine ? [`Adres MAC: ${macLine}`] : []),
        ...(memberCode ? [`Kod członkowski: ${memberCode}`] : []),
        "",
        "Twój VIP Pass jest już aktywny lub aktywowany na Twoim urządzeniu. W razie potrzeby uruchom ponownie ApazPlayer.",
        "Potrzebujesz pomocy? Odpowiedz na tę wiadomość lub napisz ze swojej Strefy VIP.",
      ].join("\n"),
    },
    tr: {
      subject: `Onaylandı ve Doğrulandı (${params.orderCode}) — ${planLabel}`,
      badge: "VIP PASS ONAYLANDI",
      headline: `${planLabel} paketiniz onaylandı!`,
      ctaLabel: "VIP Üye Alanımı Aç",
      codeLabel: "Doğrulanmış referans",
      text: [
        `Merhaba${greeting},`,
        "",
        `Harika haber! ${planLabel} ödemeniz doğrulandı ve onaylandı.`,
        "",
        `Plan: ${planLabel}`,
        `Referans: ${params.orderCode}`,
        `Ödenen tutar: ${amount} (${providerLabel})`,
        ...(macLine ? [`MAC Adresi: ${macLine}`] : []),
        ...(memberCode ? [`Üye kodu: ${memberCode}`] : []),
        "",
        "VIP Pass'ınız cihazınızda aktif edildi / ediliyor. Gerekirse ApazPlayer'ı yeniden başlatın veya yenileyin.",
        "Yardım gerekirse bu e-postayı yanıtlayın veya VIP Üye Alanınızdan yazın.",
      ].join("\n"),
    },
  };

  const c = copy[locale];
  const giftCode = (params.giftVoucherCode || "").trim();
  const giftPlan: "1y" | "lifetime" = params.giftVoucherPlan === "lifetime" ? "lifetime" : "1y";
  const inferredGiftCount = giftCode ? giftCode.split("·").map((s) => s.trim()).filter(Boolean).length : 0;
  const giftCount = params.giftVoucherCount && params.giftVoucherCount > 0 ? params.giftVoucherCount : inferredGiftCount;
  const isPlural = giftCount > 1;
  const isLt = giftPlan === "lifetime";
  const giftBlockByLocale: Record<MailLocale, string> = {
    fr: `\n\n🎁 CADEAU INCLUS — ${isPlural ? `${giftCount} codes vouchers` : "Code voucher"} Licence ApazPlayer ${isLt ? "À Vie" : "1 An"} offerte${isPlural ? "s" : ""} : ${giftCode}\nUtilisable sur d'autres appareils de votre choix (Windows, Android TV, Fire Stick, Smart TV, Mac…) ou à offrir à vos proches sur https://panel.apazplayer.com/portal\nPour installer ApazPlayer (Windows .exe, APK Android, code Downloader Android TV / Fire Stick…), retrouvez toujours la dernière version dans la section « Applications officielles » tout en bas de votre Espace Membre VIP.`,
    en: `\n\n🎁 BONUS INCLUDED — ${isPlural ? `${giftCount} Free` : "Free"} ${isLt ? "Lifetime" : "1-Year"} ApazPlayer License Voucher${isPlural ? "s" : ""}: ${giftCode}\nActivate ${isPlural ? "them" : "it"} on any other device${isPlural ? "s" : ""} (Windows, Android TV, Fire Stick, Smart TV, Mac…) or gift ${isPlural ? "them" : "it"} at https://panel.apazplayer.com/portal\nTo install ApazPlayer (Windows .exe, Android APK, Downloader code for Android TV / Fire Stick…), always find the latest version in the “Official Apps” section at the bottom of your VIP Member Area.`,
    es: `\n\n🎁 REGALO INCLUIDO — ${isPlural ? `${giftCount} códigos voucher` : "Código voucher"} Licencia ApazPlayer ${isLt ? "De por vida" : "1 Año"} GRATIS: ${giftCode}\nÚsalo${isPlural ? "s" : ""} en otro${isPlural ? "s" : ""} dispositivo${isPlural ? "s" : ""} (Windows, Android TV, Fire Stick, Smart TV, Mac…) o regálalo${isPlural ? "s" : ""} en https://panel.apazplayer.com/portal\nPara instalar ApazPlayer (Windows .exe, APK Android, código Downloader Android TV / Fire Stick…), encuentra siempre la última versión en « Aplicaciones oficiales » al final de tu Espacio VIP.`,
    pt: `\n\n🎁 PRESENTE INCLUÍDO — ${isPlural ? `${giftCount} códigos voucher` : "Código voucher"} Licença ApazPlayer ${isLt ? "Vitalícia" : "1 Ano"} GRÁTIS: ${giftCode}\nUse em outro${isPlural ? "s" : ""} aparelho${isPlural ? "s" : ""} (Windows, Android TV, Fire Stick, Smart TV, Mac…) ou presenteie alguém em https://panel.apazplayer.com/portal\nPara instalar o ApazPlayer (Windows .exe, APK Android, código Downloader Android TV / Fire Stick…), acesse sempre a última versão na seção « Aplicativos oficiais » no final da sua Área VIP.`,
    ar: `\n\n🎁 هدية مضمّنة — ${isPlural ? `${giftCount} رموز قسيمة` : "رمز قسيمة"} ترخيص ApazPlayer ${isLt ? "مدى الحياة" : "لمدة سنة"} مجاناً: ${giftCode}\nفعّل${isPlural ? "ها" : "ه"} على أي جهاز آخر (Windows أو Android TV أو Fire Stick أو Smart TV أو Mac…) أو أهد${isPlural ? "ها" : "ه"} لصديق عبر https://panel.apazplayer.com/portal\nلتثبيت ApazPlayer (Windows و APK لأندرويد ورمز Downloader لأجهزة Android TV/Fire Stick…)، ستجد دائماً أحدث إصدار في قسم « التطبيقات الرسمية » أسفل مساحة الأعضاء VIP.`,
    ja: `\n\n🎁 特典付き — ApazPlayer ${isLt ? "永久" : "1年間"}無料ライセンスバウチャー${isPlural ? `（${giftCount}枚）` : ""}：${giftCode}\n別の端末（Windows / Android TV / Fire Stick / Smart TV / Mac など）で https://panel.apazplayer.com/portal から有効化できます。\n各端末用アプリ（Windows / Android APK / Android TV・Fire Stick用Downloaderコード等）はVIPメンバーエリア最下部の「公式アプリ」からいつでも最新版をダウンロードできます。`,
    zh: `\n\n🎁 附赠好礼 — ${isPlural ? `${giftCount} 个 ` : ""}ApazPlayer ${isLt ? "终身" : "1 年"}免费许可证兑换码：${giftCode}\n可在其他设备（Windows、Android TV、Fire Stick、智能电视、Mac 等）使用或赠送亲友：https://panel.apazplayer.com/portal\n如需下载 ApazPlayer（Windows、Android APK、Android TV / Fire Stick Downloader 代码等），可随时在 VIP 会员专区底部的「官方应用」区域获取最新版。`,
    ru: `\n\n🎁 ПОДАРОК В КОМПЛЕКТЕ — ${isPlural ? `${giftCount} промокода` : "Промокод"} на лицензию ApazPlayer ${isLt ? "навсегда (Lifetime)" : "1 год"} БЕСПЛАТНО: ${giftCode}\nАктивируйте на другом устройстве (Windows, Android TV, Fire Stick, Smart TV, Mac…) или подарите близким на https://panel.apazplayer.com/portal\nСкачать актуальную версию ApazPlayer (Windows .exe, Android APK, код Downloader для Android TV / Fire Stick…) всегда можно в разделе «Официальные приложения» внизу вашего VIP-кабинета.`,
    de: `\n\n🎁 BONUS INKLUSIVE — ${isPlural ? `${giftCount} Kostenlose` : "Kostenloser"} ${isLt ? "Lebenslang" : "1-Jahres"} ApazPlayer Lizenzgutschein${isPlural ? "e" : ""}: ${giftCode}\nAktiviere ${isPlural ? "sie" : "ihn"} auf anderen Geräten (Windows, Android TV, Fire Stick, Smart TV, Mac…) oder verschenke ${isPlural ? "sie" : "ihn"} unter https://panel.apazplayer.com/portal\nUm ApazPlayer (Windows .exe, Android APK, Downloader-Code für Android TV / Fire Stick…) zu installieren, findest du immer die neueste Version im Abschnitt „Offizielle Apps“ am Ende deines VIP-Mitgliederbereichs.`,
    it: `\n\n🎁 BONUS INCLUSO — ${isPlural ? `${giftCount} Voucher` : "Voucher"} Licenza ApazPlayer ${isLt ? "A Vita" : "1 Anno"} GRATIS: ${giftCode}\nAttival${isPlural ? "i" : "o"} su un altro dispositivo (Windows, Android TV, Fire Stick, Smart TV, Mac…) o regalal${isPlural ? "i" : "o"} su https://panel.apazplayer.com/portal\nPer installare ApazPlayer (Windows .exe, APK Android, codice Downloader per Android TV / Fire Stick…), trova sempre l'ultima versione nella sezione “App ufficiali” in fondo al tuo Area Membri VIP.`,
    nl: `\n\n🎁 BONUS INCLUSIEF — ${isPlural ? `${giftCount} Gratis` : "Gratis"} ${isLt ? "Levenslange" : "1-Jaar"} ApazPlayer Licentie Voucher${isPlural ? "s" : ""}: ${giftCode}\nActiveer het op elk ander apparaat (Windows, Android TV, Fire Stick, Smart TV, Mac…) of geef het cadeau aan iemand via https://panel.apazplayer.com/portal\nOm ApazPlayer (Windows .exe, Android APK, Downloader-code voor Android TV / Fire Stick…) te installeren, vind je altijd de nieuwste versie in de sectie “Officiële Apps” onderaan je VIP-lidmaatschap.`,
    pl: `\n\n🎁 BONUS W ZESTAWIE — ${isPlural ? `${giftCount} darmowe vouchery` : "Darmowy voucher"} na ${isLt ? "dożywotnią (Lifetime)" : "1-roczną"} licencję ApazPlayer: ${giftCode}\nAktywuj go na innym urządzeniu (Windows, Android TV, Fire Stick, Smart TV, Mac…) lub podaruj bliskiej osobie na https://panel.apazplayer.com/portal`,
    tr: `\n\n🎁 BONUS DAHİL — Ücretsiz ${isPlural ? `${giftCount} ` : ""}${isLt ? "Ömür Boyu (Lifetime)" : "1 Yıllık"} ApazPlayer Lisans Kuponu: ${giftCode}\nBaşka bir cihazda (Windows, Android TV, Fire Stick, Smart TV, Mac…) etkinleştirin veya https://panel.apazplayer.com/portal üzerinden hediye edin.`,
  };
  const finalText = giftCode ? `${c.text}${giftBlockByLocale[locale]}` : c.text;

  await sendSupportEmail({
    to: params.to,
    replyTo: cfg.user,
    subject: c.subject,
    badge: c.badge,
    headline: c.headline,
    includeSignature: true,
    hidePlayerDisclaimer: true,
    highlightCode: {
      label: giftCode
        ? `${c.codeLabel} · ${isPlural ? `${giftCount}× ` : ""}Voucher ${isLt ? "Lifetime" : "1 An"}`
        : c.codeLabel,
      value: giftCode || params.orderCode,
      hint: giftCode
        ? `Ref. ${params.orderCode}${memberCode ? ` · VIP ${memberCode}` : ""}`
        : memberCode
          ? `VIP · ${memberCode}`
          : undefined,
    },
    ctaLabel: c.ctaLabel,
    ctaUrl: vipUrl,
    text: finalText,
    lang: locale,
  });

  return { sent: true, locale };
}

export async function sendVipInviteEmail(params: {
  to: string;
  code: string;
  macAddress?: string | null;
  locale?: MailLocale;
  clientName?: string | null;
}): Promise<{ sent: boolean; locale: MailLocale }> {
  const cfg = getMailConfig();
  const locale: MailLocale = params.locale || "fr";
  if (!cfg || !params.to) {
    return { sent: false, locale };
  }

  const vipParams = new URLSearchParams();
  vipParams.set("code", params.code);
  if (params.macAddress && params.macAddress.trim()) {
    vipParams.set("mac", params.macAddress.trim().toUpperCase());
  }
  vipParams.set("email", params.to.trim().toLowerCase());
  vipParams.set("lang", locale);
  const magicUrl = `https://panel.apazplayer.com/vip?${vipParams.toString()}`;
  const greetingName = params.clientName?.trim() ? ` ${params.clientName.trim()}` : "";

  const copy: Record<
    MailLocale,
    {
      subject: string;
      badge: string;
      headline: string;
      ctaLabel: string;
      codeLabel: string;
      macHintPrefix: string;
      text: string;
    }
  > = {
    fr: {
      subject: "Votre accès privé VIP ApazPlayer — Bouquets internationaux & Offres membres",
      badge: "ACCÈS PRIVÉ VIP",
      headline: "Votre espace privé est débloqué !",
      ctaLabel: "Accéder à mon Espace VIP",
      codeLabel: "Votre code d'accès personnel",
      macHintPrefix: "Adresse MAC pré-enregistrée :",
      text: [
        `Bonjour${greetingName},`,
        "",
        "Voici votre accès personnel et confidentiel à notre catalogue complet de bouquets par pays (France, UK, Canada, USA, Maghreb, Amérique du Sud, Europe, Monde) avec toutes vos plateformes VOD 4K/8K (Netflix, Disney+, Prime Video, Apple TV+…).",
        "",
        "Depuis votre espace privé, vous pouvez :",
        "• Consulter toutes les chaînes incluses par pays",
        "• Choisir une formule flexible de 1 mois, 3 mois, 6 mois ou 1 an sans engagement",
        "• Activer directement votre bouquet sur votre adresse MAC",
        "",
        "Cliquez simplement sur le bouton ci-dessous : votre accès et vos informations seront pré-remplis automatiquement.",
      ].join("\n"),
    },
    en: {
      subject: "Your Private ApazPlayer VIP Access — International Bouquets & Member Plans",
      badge: "PRIVATE VIP ACCESS",
      headline: "Your private member area is ready!",
      ctaLabel: "Open my VIP Area",
      codeLabel: "Your personal access code",
      macHintPrefix: "Pre-filled MAC Address:",
      text: [
        `Hello${greetingName},`,
        "",
        "Here is your personal private access to our full catalog of country bouquets (USA, UK, Canada, France, Maghreb, Latin America, Europe & Worldwide) with all 4K/8K VOD platforms (Netflix, Disney+, Prime Video, Apple TV+…).",
        "",
        "Inside your private area, you can:",
        "• Browse all top channels included by country",
        "• Choose a flexible 1-month, 3-month, 6-month or 1-year plan with no auto-renewal",
        "• Activate directly on your MAC address",
        "",
        "Simply click the button below — your access code and details will be pre-filled automatically.",
      ].join("\n"),
    },
    es: {
      subject: "Tu acceso privado VIP ApazPlayer — Paquetes internacionales",
      badge: "ACCESO PRIVADO VIP",
      headline: "¡Tu espacio privado está listo!",
      ctaLabel: "Entrar a mi Espacio VIP",
      codeLabel: "Tu código personal de acceso",
      macHintPrefix: "Dirección MAC registrada:",
      text: [
        `Hola${greetingName},`,
        "",
        "Aquí tienes tu acceso personal y confidencial a nuestro catálogo completo de paquetes por país con todas las plataformas VOD 4K/8K (Netflix, Disney+, Prime Video, Apple TV+…).",
        "",
        "Desde tu espacio privado podrás ver los canales de tu país y elegir un plan flexible de 1, 3, 6 meses o 1 año directamente en tu MAC.",
        "",
        "Haz clic en el botón de abajo: tu código y tus datos se rellenarán automáticamente.",
      ].join("\n"),
    },
    pt: {
      subject: "Seu acesso privado VIP ApazPlayer — Pacotes internacionais",
      badge: "ACESSO PRIVADO VIP",
      headline: "Seu espaço privado está liberado!",
      ctaLabel: "Abrir meu Espaço VIP",
      codeLabel: "Seu código pessoal de acesso",
      macHintPrefix: "Endereço MAC registrado:",
      text: [
        `Olá${greetingName},`,
        "",
        "Aqui está seu acesso pessoal ao nosso catálogo completo de pacotes por país (Brasil, Portugal, Europa, EUA, Mundo) com todas as plataformas VOD 4K/8K (Netflix, Disney+, Prime Video, Apple TV+…).",
        "",
        "No seu espaço privado você pode conferir os canais e escolher um plano flexível de 1, 3, 6 meses ou 1 ano diretamente no seu MAC.",
        "",
        "Clique no botão abaixo: seu código e seus dados serão preenchidos automaticamente.",
      ].join("\n"),
    },
    ar: {
      subject: "دخولك الخاص VIP في ApazPlayer — جميع الباقات العالمية",
      badge: "دخول خاص VIP",
      headline: "مساحتك الخاصة جاهزة الآن!",
      ctaLabel: "فتح المساحة الخاصة VIP",
      codeLabel: "رمز الدخول الشخصي",
      macHintPrefix: "عنوان MAC المسجل:",
      text: [
        `مرحباً${greetingName}،`,
        "",
        "إليك رابط الدخول الشخصي إلى كتالوج الباقات العالمية حسب الدولة (المغرب العربي، الشرق الأوسط، فرنسا، بريطانيا، أمريكا…) مع جميع منصات VOD بدقة 4K/8K.",
        "",
        "من داخل مساحتك الخاصة يمكنك استعراض القنوات واختيار اشتراك مرن لمدة شهر، 3 أشهر، 6 أشهر أو سنة مباشرة على جهازك.",
        "",
        "اضغط على الزر أدناه وسيتم ملء رمز الدخول وبياناتك تلقائياً.",
      ].join("\n"),
    },
    ja: {
      subject: "ApazPlayer VIP専用アクセス — 国際パッケージ",
      badge: "VIP 専用アクセス",
      headline: "専用エリアの準備が整いました！",
      ctaLabel: "VIPエリアを開く",
      codeLabel: "個人アクセスコード",
      macHintPrefix: "登録済みMACアドレス：",
      text: [
        `こんにちは${greetingName}。`,
        "",
        "世界各国のパッケージおよび4K/8K VODプラットフォームの完全カタログへアクセスできる個人リンクをお送りします。",
        "",
        "専用エリアではチャンネル一覧を確認し、1・3・6・12ヶ月の柔軟なプランをお使いのMACアドレスへ直接有効化できます。",
        "",
        "下のボタンをクリックすると、アクセスコードと情報が自動入力されます。",
      ].join("\n"),
    },
    zh: {
      subject: "您的 ApazPlayer VIP 专属通道 — 国际频道套餐",
      badge: "VIP 专属通道",
      headline: "您的私密会员专区已就绪！",
      ctaLabel: "打开 VIP 专区",
      codeLabel: "您的专属访问代码",
      macHintPrefix: "已预填 MAC 地址：",
      text: [
        `您好${greetingName}，`,
        "",
        "这是您访问我们完整全球频道套餐目录与 4K/8K VOD 平台的专属链接。",
        "",
        "在专属区域内，您可以浏览各国精选频道，自由选择 1、3、6 或 12 个月方案并直接在您的 MAC 地址上激活。",
        "",
        "点击下方按钮即可自动填入您的访问代码与设备信息。",
      ].join("\n"),
    },
    ru: {
      subject: "Ваш приватный VIP-доступ ApazPlayer — Международные пакеты",
      badge: "ПРИВАТНЫЙ VIP-ДОСТУП",
      headline: "Ваш приватный кабинет готов!",
      ctaLabel: "Открыть VIP-зону",
      codeLabel: "Ваш личный код доступа",
      macHintPrefix: "Предзаполненный MAC-адрес:",
      text: [
        `Здравствуйте${greetingName}!`,
        "",
        "Вот ваш личный доступ к полному каталогу международных пакетов и 4K/8K VOD-платформ.",
        "",
        "В приватном кабинете вы можете посмотреть каналы по странам и выбрать гибкий тариф на 1, 3, 6 или 12 месяцев с активацией прямо на ваш MAC-адрес.",
        "",
        "Нажмите кнопку ниже — код доступа и ваши данные заполнятся автоматически.",
      ].join("\n"),
    },
    de: {
      subject: "Dein privater ApazPlayer VIP-Zugang — Internationale Pakete & Mitgliedspläne",
      badge: "PRIVATER VIP-ZUGANG",
      headline: "Dein privater Mitgliederbereich ist bereit!",
      ctaLabel: "Öffne meinen VIP-Bereich",
      codeLabel: "Dein persönlicher Zugangscode",
      macHintPrefix: "Vorab ausgefüllte MAC-Adresse:",
      text: [
        `Hallo${greetingName},`,
        "",
        "Hier ist dein persönlicher privater Zugang zu unserem vollständigen Katalog der Länderpakete (USA, UK, Kanada, Frankreich, Maghreb, Lateinamerika, Europa & weltweit) mit allen 4K/8K VOD-Plattformen (Netflix, Disney+, Prime Video, Apple TV+…).",
        "",
        "In deinem privaten Bereich kannst du:",
        "• Alle Top-Kanäle nach Ländern durchsuchen",
        "• Einen flexiblen Plan für 1 Monat, 3 Monate, 6 Monate oder 1 Jahr ohne automatische Verlängerung wählen",
        "• Direkt auf deiner MAC-Adresse aktivieren",
        "",
        "Klicke einfach auf die Schaltfläche unten — dein Zugangscode und die Details werden automatisch vorab ausgefüllt.",
      ].join("\n"),
    },
    it: {
      subject: "Il tuo accesso VIP privato ApazPlayer — Pacchetti internazionali & Piani membri",
      badge: "ACCESSO VIP PRIVATO",
      headline: "Il tuo area membri privata è pronta!",
      ctaLabel: "Apri la mia Area VIP",
      codeLabel: "Il tuo codice di accesso personale",
      macHintPrefix: "Indirizzo MAC precompilato:",
      text: [
        `Ciao${greetingName},`,
        "",
        "Ecco il tuo accesso personale e privato al nostro catalogo completo di pacchetti per paese (USA, UK, Canada, Francia, Maghreb, America Latina, Europa & Worldwide) con tutte le piattaforme VOD 4K/8K (Netflix, Disney+, Prime Video, Apple TV+…).",
        "",
        "All'interno della tua area privata, puoi:",
        "• Sfogliare tutti i canali top inclusi per paese",
        "• Scegliere un piano flessibile di 1 mese, 3 mesi, 6 mesi o 1 anno senza rinnovo automatico",
        "• Attivare direttamente sul tuo indirizzo MAC",
        "",
        "Clicca semplicemente sul pulsante qui sotto — il tuo codice di accesso e i dettagli verranno precompilati automaticamente.",
      ].join("\n"),
    },
    nl: {
      subject: "Jouw privé ApazPlayer VIP-toegang — Internationale pakketten & Lidmaatschapsplannen",
      badge: "PRIVÉ VIP-TOEGANG",
      headline: "Jouw privé ledengebied is klaar!",
      ctaLabel: "Open mijn VIP-gebied",
      codeLabel: "Jouw persoonlijke toegangscode",
      macHintPrefix: "Vooraf ingevuld MAC-adres:",
      text: [
        `Hallo${greetingName},`,
        "",
        "Hier is jouw persoonlijke privétoegang tot onze volledige catalogus van landpakketten (VS, VK, Canada, Frankrijk, Maghreb, Latijns-Amerika, Europa & Wereldwijd) met alle 4K/8K VOD-platforms (Netflix, Disney+, Prime Video, Apple TV+…).",
        "",
        "Binnen jouw privégebied kun je:",
        "• Alle topkanalen per land doorbladeren",
        "• Een flexibel plan van 1 maand, 3 maanden, 6 maanden of 1 jaar kiezen zonder automatische verlenging",
        "• Direct activeren op jouw MAC-adres",
        "",
        "Klik eenvoudig op de knop hieronder — jouw toegangscode en details worden automatisch vooraf ingevuld.",
      ].join("\n"),
    },
    pl: {
      subject: "Twój prywatny dostęp ApazPlayer VIP — Pakiety międzynarodowe i plany",
      badge: "PRYWATNY DOSTĘP VIP",
      headline: "Twoja prywatna strefa członkowska jest gotowa!",
      ctaLabel: "Otwórz moją strefę VIP",
      codeLabel: "Twój osobisty kod dostępu",
      macHintPrefix: "Uzupełniony adres MAC:",
      text: [
        `Cześć${greetingName},`,
        "",
        "Oto Twój osobisty dostęp do pełnego katalogu pakietów krajowych (Polska, Europa, USA, Kanada, Świat) ze wszystkimi platformami VOD 4K/8K.",
        "",
        "W prywatnej strefie możesz:",
        "• Przeglądać najlepsze kanały według kraju",
        "• Wybrać elastyczny plan 1, 3, 6 lub 12 miesięcy bez automatycznego odnawiania",
        "• Aktywować bezpośrednio na swoim adresie MAC",
        "",
        "Kliknij przycisk poniżej — Twój kod dostępu zostanie uzupełniony automatycznie.",
      ].join("\n"),
    },
    tr: {
      subject: "Özel ApazPlayer VIP erişiminiz — Uluslararası paketler ve planlar",
      badge: "ÖZEL VIP ERİŞİMİ",
      headline: "Özel üye alanınız hazır!",
      ctaLabel: "VIP alanımı aç",
      codeLabel: "Kişisel erişim kodunuz",
      macHintPrefix: "Önceden doldurulmuş MAC:",
      text: [
        `Merhaba${greetingName},`,
        "",
        "İşte tüm 4K/8K VOD platformlarıyla ülke paketleri kataloğumuza (Türkiye, Avrupa, ABD, Kanada, Dünya) özel erişiminiz.",
        "",
        "Özel alanınızda şunları yapabilirsiniz:",
        "• Ülkelere göre en iyi kanallara göz atın",
        "• Otomatik yenileme olmadan 1, 3, 6 veya 12 aylık esnek bir plan seçin",
        "• Doğrudan MAC adresinizde etkinleştirin",
        "",
        "Aşağıdaki düğmeye tıklayın — erişim kodunuz ve bilgileriniz otomatik olarak doldurulacaktır.",
      ].join("\n"),
    },
  };

  const c = copy[locale];
  const plainCodeExtra = [
    "",
    `${c.codeLabel}: ${params.code}`,
    ...(params.macAddress ? [`${c.macHintPrefix} ${params.macAddress}`] : []),
    magicUrl,
  ].join("\n");

  await sendSupportEmail({
    to: params.to,
    replyTo: cfg.user,
    subject: c.subject,
    badge: c.badge,
    headline: c.headline,
    includeSignature: true,
    highlightCode: {
      label: c.codeLabel,
      value: params.code,
      hint: params.macAddress ? `${c.macHintPrefix} ${params.macAddress}` : undefined,
    },
    ctaLabel: c.ctaLabel,
    ctaUrl: magicUrl,
    hidePlayerDisclaimer: true,
    text: c.text,
    plainTextExtra: plainCodeExtra,
    lang: locale,
  });

  return { sent: true, locale };
}

const VALID_LOCALES = new Set<MailLocale>(["fr", "en", "es", "pt", "ar", "ja", "zh", "ru", "de", "it", "nl", "pl", "tr"]);

export function normalizeMailLocale(
  explicitLang?: string | null,
  countryCode?: string | null
): MailLocale {
  const raw = String(explicitLang || "").trim().toLowerCase().slice(0, 2) as MailLocale;
  if (VALID_LOCALES.has(raw)) return raw;
  return resolveWelcomeLocale(countryCode);
}

/**
 * Sends a clean welcome email with direct VIP Member Area magic link when a member
 * registers their email address in /vip (via "My details" or their first message).
 */
export async function sendVipMemberWelcomeEmail(params: {
  to: string;
  memberCode: string;
  macAddress?: string | null;
  customerName?: string | null;
  lang?: string | null;
  countryCode?: string | null;
}): Promise<{ sent: boolean; locale: MailLocale; reason?: string }> {
  const cfg = getMailConfig();
  if (!cfg) {
    return { sent: false, locale: "fr", reason: "mail_not_configured" };
  }

  const locale = normalizeMailLocale(params.lang, params.countryCode);
  const { memberCode: derivedCode, vipUrl } = buildVipMagicUrl({
    macAddress: params.macAddress,
    email: params.to,
    locale,
  });
  const code = params.memberCode?.trim() || derivedCode || "";
  const mac = params.macAddress?.trim().toUpperCase() || null;
  const cleanName = (params.customerName || "").trim();
  const greetingName = cleanName ? ` ${cleanName}` : "";

  const qp = new URLSearchParams();
  if (code) qp.set("code", code);
  if (mac) qp.set("mac", mac);
  qp.set("email", params.to.trim().toLowerCase());
  qp.set("lang", locale);
  const directUrl = code ? `https://panel.apazplayer.com/vip?${qp.toString()}` : vipUrl;

  const copy: Record<
    MailLocale,
    {
      subject: string;
      badge: string;
      headline: string;
      ctaLabel: string;
      codeLabel: string;
      macHintPrefix: string;
      text: string;
    }
  > = {
    fr: {
      subject: "Bienvenue dans votre Espace Membre VIP ApazPlayer",
      badge: "ESPACE MEMBRE VIP",
      headline: "Votre accès direct est enregistré !",
      ctaLabel: "Ouvrir mon Espace Membre VIP",
      codeLabel: "Votre Code Membre",
      macHintPrefix: "Appareil associé :",
      text: [
        `Bonjour${greetingName},`,
        "",
        "Bienvenue dans votre Espace Membre VIP ApazPlayer ! Vos coordonnées ont bien été enregistrées.",
        "",
        "Gardez précieusement cet e-mail : le bouton ci-dessous vous permet de revenir à tout moment dans votre espace privé (messagerie directe avec le support, gestion de vos playlists, suivi de votre licence et packs VIP) sans avoir besoin de rescanner le QR code sur votre téléviseur.",
        "",
        "Nous restons à votre disposition si vous avez la moindre question.",
      ].join("\n"),
    },
    en: {
      subject: "Welcome to your ApazPlayer VIP Member Area",
      badge: "VIP MEMBER AREA",
      headline: "Your direct access link is ready!",
      ctaLabel: "Open my VIP Member Area",
      codeLabel: "Your Member Code",
      macHintPrefix: "Linked device:",
      text: [
        `Hello${greetingName},`,
        "",
        "Welcome to your ApazPlayer VIP Member Area! Your contact details have been saved.",
        "",
        "Keep this email handy: the button below lets you return to your private area anytime (direct support messaging, playlist management, license status, and VIP passes) without needing to scan the QR code on your TV again.",
        "",
        "Feel free to reach out anytime if you have any questions.",
      ].join("\n"),
    },
    es: {
      subject: "Bienvenido a tu Área de Miembro VIP de ApazPlayer",
      badge: "ÁREA MIEMBRO VIP",
      headline: "¡Tu enlace de acceso directo está listo!",
      ctaLabel: "Abrir mi Área Miembro VIP",
      codeLabel: "Tu Código de Miembro",
      macHintPrefix: "Dispositivo vinculado:",
      text: [
        `Hola${greetingName},`,
        "",
        "¡Bienvenido a tu Área de Miembro VIP de ApazPlayer! Tus datos de contacto se han guardado correctamente.",
        "",
        "Guarda este correo: el botón de abajo te permite volver a tu espacio privado en cualquier momento (mensajería directa con soporte, gestión de playlists, estado de tu licencia y packs VIP) sin tener que volver a escanear el código QR en tu televisor.",
        "",
        "Quedamos a tu disposición para cualquier consulta.",
      ].join("\n"),
    },
    pt: {
      subject: "Bem-vindo à sua Área de Membro VIP ApazPlayer",
      badge: "ÁREA MEMBRO VIP",
      headline: "O seu link de acesso direto está pronto!",
      ctaLabel: "Abrir minha Área Membro VIP",
      codeLabel: "Seu Código de Membro",
      macHintPrefix: "Dispositivo associado:",
      text: [
        `Olá${greetingName},`,
        "",
        "Bem-vindo à sua Área de Membro VIP ApazPlayer! Os seus dados de contacto foram guardados com sucesso.",
        "",
        "Guarde este e-mail: o botão abaixo permite-lhe regressar à sua área privada a qualquer momento (mensagens diretas com o suporte, gestão de playlists, estado da licença e packs VIP) sem precisar de ler novamente o código QR na sua TV.",
        "",
        "Estamos à sua disposição para qualquer dúvida.",
      ].join("\n"),
    },
    ar: {
      subject: "مرحباً بك في مساحة الأعضاء VIP الخاصة بك على ApazPlayer",
      badge: "مساحة الأعضاء VIP",
      headline: "رابط الدخول المباشر جاهز الآن!",
      ctaLabel: "فتح مساحة الأعضاء VIP",
      codeLabel: "رمز العضو الخاص بك",
      macHintPrefix: "الجهاز المرتبط:",
      text: [
        `مرحباً${greetingName}،`,
        "",
        "أهلاً بك في مساحة الأعضاء VIP الخاصة بك على ApazPlayer! تم حفظ بيانات التواصل الخاصة بك بنجاح.",
        "",
        "احتفظ بهذا البريد الإلكتروني: يتيح لك الزر أدناه العودة في أي وقت إلى مساحتك الخاصة (المراسلة المباشرة مع الدعم، إدارة قوائم التشغيل، متابعة الترخيص وباقات VIP) دون الحاجة لإعادة مسح رمز QR على التلفاز.",
        "",
        "نحن دائماً في خدمتك لأي استفسار.",
      ].join("\n"),
    },
    de: {
      subject: "Willkommen in deinem ApazPlayer VIP-Mitgliederbereich",
      badge: "VIP MITGLIEDERBEREICH",
      headline: "Dein direkter Zugangslink ist bereit!",
      ctaLabel: "Öffne meinen VIP-Mitgliederbereich",
      codeLabel: "Dein Mitgliedscode",
      macHintPrefix: "Verknüpftes Gerät:",
      text: [
        `Hallo${greetingName},`,
        "",
        "Willkommen in deinem ApazPlayer VIP-Mitgliederbereich! Deine Kontaktdaten wurden gespeichert.",
        "",
        "Bewahre diese E-Mail auf: Der Button unten ermöglicht es dir, jederzeit in deinen privaten Bereich zurückzukehren (direkte Unterstützung, Playlist-Verwaltung, Lizenzstatus und VIP-Pässe), ohne den QR-Code auf deinem Fernseher erneut scannen zu müssen.",
        "",
        "Zögere nicht, dich jederzeit zu melden, wenn du Fragen hast.",
      ].join("\n"),
    },
    it: {
      subject: "Benvenuto nella tua Area Membri VIP di ApazPlayer",
      badge: "AREA MEMBRI VIP",
      headline: "Il tuo link di accesso diretto è pronto!",
      ctaLabel: "Apri la mia Area Membri VIP",
      codeLabel: "Il tuo Codice Membri",
      macHintPrefix: "Dispositivo collegato:",
      text: [
        `Ciao${greetingName},`,
        "",
        "Benvenuto nella tua Area Membri VIP di ApazPlayer! I tuoi dati di contatto sono stati salvati.",
        "",
        "Tieni questa email a portata di mano: il pulsante qui sotto ti consente di tornare nella tua area privata in qualsiasi momento (messaggistica diretta con il supporto, gestione delle playlist, stato della licenza e pass VIP) senza dover scansionare nuovamente il codice QR sulla tua TV.",
        "",
        "Non esitare a contattarci in qualsiasi momento se hai domande.",
      ].join("\n"),
    },
    nl: {
      subject: "Welkom in jouw ApazPlayer VIP Ledengebied",
      badge: "VIP LEDEN GEBIED",
      headline: "Jouw directe toeganglink is klaar!",
      ctaLabel: "Open mijn VIP Ledengebied",
      codeLabel: "Jouw Leden Code",
      macHintPrefix: "Gekoppeld apparaat:",
      text: [
        `Hallo${greetingName},`,
        "",
        "Welkom in jouw ApazPlayer VIP Ledengebied! Jouw contactgegevens zijn opgeslagen.",
        "",
        "Bewaar deze e-mail: de knop hieronder laat je op elk moment terugkeren naar jouw privégebied (directe ondersteuning, afspeellijstbeheer, licentiestatus en VIP-passen) zonder dat je de QR-code op je tv opnieuw hoeft te scannen.",
        "",
        "Neem gerust contact met ons op als je vragen hebt.",
      ].join("\n"),
    },
    pl: {
      subject: "Witamy w Twojej Strefie Członkowskiej ApazPlayer VIP",
      badge: "STREFA CZŁONKOWSKA VIP",
      headline: "Twój bezpośredni link jest gotowy!",
      ctaLabel: "Otwórz Strefę VIP",
      codeLabel: "Twój kod członkowski",
      macHintPrefix: "Powiązane urządzenie:",
      text: [
        `Cześć${greetingName},`,
        "",
        "Witamy w Strefie Członkowskiej ApazPlayer VIP! Twoje dane kontaktowe zostały zapisane.",
        "",
        "Zachowaj tę wiadomość: przycisk poniżej pozwoli Ci wrócić do prywatnej strefy bez ponownego skanowania kodu QR na telewizorze.",
        "",
        "W razie pytań śmiało napisz do nas.",
      ].join("\n"),
    },
    tr: {
      subject: "ApazPlayer VIP Üye Alanınıza hoş geldiniz",
      badge: "VIP ÜYE ALANI",
      headline: "Doğrudan erişim bağlantınız hazır!",
      ctaLabel: "VIP Üye Alanımı Aç",
      codeLabel: "Üye Kodunuz",
      macHintPrefix: "Bağlı cihaz:",
      text: [
        `Merhaba${greetingName},`,
        "",
        "ApazPlayer VIP Üye Alanınıza hoş geldiniz! İletişim bilgileriniz kaydedildi.",
        "",
        "Bu e-postayı saklayın: aşağıdaki düğme TV'nizdeki QR kodu tekrar taramadan özel alanınıza istediğiniz zaman dönmenizi sağlar.",
        "",
        "Sorunuz olursa bize dilediğiniz zaman yazabilirsiniz.",
      ].join("\n"),
    },
    ja: {
      subject: "ApazPlayer VIPメンバーエリアへようこそ",
      badge: "VIPメンバーエリア",
      headline: "専用ダイレクトリンクをお届けします",
      ctaLabel: "VIPメンバーエリアを開く",
      codeLabel: "メンバーコード",
      macHintPrefix: "連携デバイス：",
      text: [
        `${cleanName ? `${cleanName}様` : "お客様"}`,
        "",
        "ApazPlayer VIPメンバーエリアへようこそ！ご連絡先を登録いたしました。",
        "",
        "このメールを保存しておくと、下のボタンからいつでも専用エリア（サポートへの直接メッセージ、プレイリスト管理、ライセンス確認、VIPパック）へアクセスでき、テレビのQRコードを再スキャンする必要がありません。",
        "",
        "ご不明な点がございましたら、いつでもお気軽にお問い合わせください。",
      ].join("\n"),
    },
    zh: {
      subject: "欢迎来到您的 ApazPlayer VIP 会员专区",
      badge: "VIP 会员专区",
      headline: "您的专属直达链接已准备好！",
      ctaLabel: "打开我的 VIP 会员专区",
      codeLabel: "您的会员代码",
      macHintPrefix: "已关联设备：",
      text: [
        `您好${greetingName}，`,
        "",
        "欢迎来到您的 ApazPlayer VIP 会员专区！您的联系方式已成功保存。",
        "",
        "请保存此邮件：点击下方按钮即可随时返回您的专属专区（与客服直接沟通、管理播放列表、查看授权状态及 VIP 套餐），无需再次扫描电视上的二维码。",
        "",
        "如有任何疑问，欢迎随时联系我们。",
      ].join("\n"),
    },
    ru: {
      subject: "Добро пожаловать в ваш VIP-кабинет ApazPlayer",
      badge: "VIP-КАБИНЕТ УЧАСТНИКА",
      headline: "Ваша прямая ссылка для входа готова!",
      ctaLabel: "Открыть мой VIP-кабинет",
      codeLabel: "Ваш код участника",
      macHintPrefix: "Привязанное устройство:",
      text: [
        `Здравствуйте${greetingName}!`,
        "",
        "Добро пожаловать в ваш VIP-кабинет ApazPlayer! Ваши контактные данные успешно сохранены.",
        "",
        "Сохраните это письмо: кнопка ниже позволяет в любой момент вернуться в ваш личный кабинет (прямой чат с поддержкой, управление плейлистами, статус лицензии и VIP-пакеты) без повторного сканирования QR-кода на телевизоре.",
        "",
        "Если у вас возникнут вопросы, мы всегда на связи.",
      ].join("\n"),
    },
  };

  const c = copy[locale];
  const plainCodeExtra = [
    "",
    ...(code ? [`${c.codeLabel}: ${code}`] : []),
    ...(mac ? [`${c.macHintPrefix} ${mac}`] : []),
    directUrl,
  ].join("\n");

  await sendSupportEmail({
    to: params.to,
    replyTo: cfg.user,
    subject: c.subject,
    badge: c.badge,
    headline: c.headline,
    includeSignature: true,
    highlightCode: code
      ? {
          label: c.codeLabel,
          value: code,
          hint: mac ? `${c.macHintPrefix} ${mac}` : undefined,
        }
      : undefined,
    ctaLabel: c.ctaLabel,
    ctaUrl: directUrl,
    hidePlayerDisclaimer: true,
    text: c.text,
    plainTextExtra: plainCodeExtra,
    lang: locale,
  });

  return { sent: true, locale };
}

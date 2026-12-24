import crypto from "crypto";
import { createSupabaseAdmin } from "../supabase/server";
import { writeAuditLog } from "../auth";
import { decryptString, generateVoucherCode, hashSecret } from "../crypto";
import { extractDeviceContact, saveDeviceContact } from "../device-contact";
import { getMailConfig, sendSupportEmail } from "../mail";
import { sendAdminTelegramAlert } from "../telegram";
import { deriveDeviceMemberCode } from "../vip-auth";
import { postVipThreadMessage } from "../vip-bonus-email";
import {
  localizeVipPassLabel,
  normalizeMailLocale,
  sendCustomerWelcomeEmail,
  sendVipPassRequestEmail,
  sendVipPassValidatedEmail,
} from "../welcome-email";

function buildVipOrderReceivedMemberMessage(params: {
  lang?: string | null;
  countryCode?: string | null;
  packLabel?: string | null;
  orderCode?: string | null;
  amountLabel?: string | null;
  clientName?: string | null;
  free1yLicenseIncluded?: boolean;
}): string {
  const locale = normalizeMailLocale(params.lang, params.countryCode);
  const pack = localizeVipPassLabel(params.packLabel, locale);
  const withLic = Boolean(params.free1yLicenseIncluded);
  const name = (params.clientName || "").trim();
  const ref = params.orderCode ? ` (${params.orderCode})` : "";
  const amt = params.amountLabel ? ` — ${params.amountLabel}` : "";

  switch (locale) {
    case "en":
      return [
        `${name ? `Hello ${name}` : "Hello"} 👋`,
        "",
        `Thank you for your order! Your ${pack}${withLic ? " + FREE 1-Year ApazPlayer License" : ""}${ref}${amt} has been received.`,
        "Our team is personally taking care of your request right away (your card is only pre-authorized and will not be charged until we confirm and activate everything).",
        "We will notify you right here and by email as soon as your Pass VIP is active. Feel free to reply directly in this conversation if you have any questions!",
      ].join("\n");
    case "es":
      return [
        `${name ? `Hola ${name}` : "Hola"} 👋`,
        "",
        `¡Gracias por tu pedido! Hemos recibido tu solicitud para ${pack}${withLic ? " + Licencia ApazPlayer 1 Año GRATIS" : ""}${ref}${amt}.`,
        "Nuestro equipo se encarga personalmente de tu pedido muy pronto (tu tarjeta solo está preautorizada y no se cobrará hasta validar y activar todo).",
        "Te avisaremos aquí mismo y por correo en cuanto tu Pase VIP esté activo. Puedes respondernos directamente en esta conversación si tienes cualquier duda.",
      ].join("\n");
    case "pt":
      return [
        `${name ? `Olá ${name}` : "Olá"} 👋`,
        "",
        `Obrigado pelo seu pedido! Recebemos sua solicitação de ${pack}${withLic ? " + Licença ApazPlayer 1 Ano GRÁTIS" : ""}${ref}${amt}.`,
        "Nossa equipe já está cuidando disso pessoalmente (seu cartão tem apenas uma pré-autorização e só será cobrado após a validação e ativação).",
        "Avisaremos você por aqui e por e-mail assim que seu Passe VIP estiver ativo. Se tiver qualquer dúvida, responda diretamente nesta conversa!",
      ].join("\n");
    case "ar":
      return [
        `${name ? `مرحباً ${name}` : "مرحباً"} 👋`,
        "",
        `شكراً لطلبك! تم استلام طلب ${pack}${withLic ? " + ترخيص ApazPlayer لمدة سنة مجاناً" : ""}${ref}${amt} بنجاح.`,
        "فريقنا يتولى معالجة طلبك شخصياً الآن (تم حجز المبلغ مبدئياً فقط ولن يتم الخصم إلا بعد التأكيد والتفعيل).",
        "سنُعلمك هنا وعبر البريد الإلكتروني فور تفعيل باقة VIP الخاصة بك. يمكنك الرد مباشرة هنا لأي استفسار!",
      ].join("\n");
    case "ja":
      return [
        `${name ? `${name} 様` : "こんにちは"} 👋`,
        "",
        `ご注文ありがとうございます！${pack}${withLic ? "（＋ApazPlayer 1年間ライセンス無料特典）" : ""}${ref}${amt} のお申し込みを受け付けました。`,
        "担当チームが速やかに手続きを進めております（カードは仮押さえのみで、有効化の確認まで決済されません）。",
        "準備が整い次第、こちらのメッセージとメールでお知らせいたします。ご不明な点があればこのままお気軽にご返信ください！",
      ].join("\n");
    case "zh":
      return [
        `${name ? `${name}，您好` : "您好"} 👋`,
        "",
        `感谢您的订购！我们已收到您的 ${pack}${withLic ? "（含免费赠送的 ApazPlayer 1 年期许可证）" : ""}${ref}${amt} 订单。`,
        "我们的团队正在亲自为您处理（您的银行卡目前仅作预授权，确认并激活前不会扣款）。",
        "激活完成后我们会第一时间在这里和通过邮件通知您。如有任何问题，欢迎随时直接在此回复！",
      ].join("\n");
    case "ru":
      return [
        `${name ? `Здравствуйте, ${name}` : "Здравствуйте"} 👋`,
        "",
        `Спасибо за заказ! Ваша заявка на ${pack}${withLic ? " + бесплатная лицензия ApazPlayer на 1 год" : ""}${ref}${amt} принята.`,
        "Наша команда уже лично занимается активацией (средства на карте только зарезервированы и не будут списаны до подтверждения и активации).",
        "Мы сообщим вам прямо здесь и по e-mail, как только ваш VIP-пропуск будет активен. Если есть вопросы — пишите прямо в этот чат!",
      ].join("\n");
    case "de":
      return [
        `${name ? `Hallo ${name}` : "Hallo"} 👋`,
        "",
        `Vielen Dank für deine Bestellung! Dein Antrag für ${pack}${withLic ? " + KOSTENLOSE ApazPlayer-1-Jahres-Lizenz" : ""}${ref}${amt} ist eingegangen.`,
        "Unser Team kümmert sich persönlich darum (deine Karte ist nur vorautorisiert und wird erst nach Bestätigung und Aktivierung belastet).",
        "Wir benachrichtigen dich hier und per E-Mail, sobald dein VIP-Pass aktiv ist. Bei Fragen antworte einfach direkt in diesem Chat!",
      ].join("\n");
    case "it":
      return [
        `${name ? `Ciao ${name}` : "Ciao"} 👋`,
        "",
        `Grazie per il tuo ordine! La tua richiesta per ${pack}${withLic ? " + Licenza ApazPlayer 1 Anno GRATIS" : ""}${ref}${amt} è stata ricevuta.`,
        "Il nostro team se ne sta occupando personalmente (la tua carta è solo preautorizzata e non verrà addebitata fino alla conferma e attivazione).",
        "Ti avviseremo qui e via email non appena il tuo Pass VIP sarà attivo. Per qualsiasi domanda rispondi pure direttamente in questa chat!",
      ].join("\n");
    case "nl":
      return [
        `${name ? `Hallo ${name}` : "Hallo"} 👋`,
        "",
        `Bedankt voor je bestelling! Je aanvraag voor ${pack}${withLic ? " + GRATIS ApazPlayer-licentie van 1 jaar" : ""}${ref}${amt} is ontvangen.`,
        "Ons team behandelt je aanvraag persoonlijk (je kaart is alleen vooraf geautoriseerd en wordt pas belast na bevestiging en activatie).",
        "We laten het je hier en per e-mail weten zodra je VIP-pas actief is. Heb je vragen? Reageer gerust direct in dit gesprek!",
      ].join("\n");
    default:
      return [
        `${name ? `Bonjour ${name}` : "Bonjour"} 👋`,
        "",
        `Merci pour votre commande ! Votre demande de ${pack}${withLic ? " + votre Licence ApazPlayer 1 An offerte" : ""}${ref}${amt} a bien été reçue.`,
        "Notre équipe s'en occupe personnellement très vite (aucun débit n'est effectué tant que tout n'est pas validé et activé).",
        "Nous vous prévenons directement ici ainsi que par e-mail dès que votre Pass VIP est actif. N'hésitez pas à nous répondre directement dans cette conversation si vous avez la moindre question !",
      ].join("\n");
  }
}

function buildVipActivatedMemberMessage(params: {
  lang?: string | null;
  countryCode?: string | null;
  packLabel?: string | null;
  free1yLicenseIncluded?: boolean;
  giftVoucherCode?: string | null;
}): string {
  const locale = normalizeMailLocale(params.lang, params.countryCode);
  const pack = localizeVipPassLabel(params.packLabel, locale);
  const withLic = Boolean(params.free1yLicenseIncluded);
  const gift = (params.giftVoucherCode || "").trim();

  const giftLines = (
    l: ReturnType<typeof normalizeMailLocale>
  ): string[] => {
    if (!gift) return [];
    switch (l) {
      case "en":
        return [
          "",
          `🎁 Bonus included — Your FREE 1-Year ApazPlayer License Voucher: ${gift}`,
          "Use it on any other screen (Windows, Android TV, Fire Stick, Smart TV, Mac…) or gift it to a friend at https://panel.apazplayer.com/portal",
          "Need to install ApazPlayer on that device? Find the latest version (Windows, Android APK, Downloader code for Android TV/Fire Stick…) directly in the “Official Apps” section at the bottom of your VIP Member Area.",
        ];
      case "es":
        return [
          "",
          `🎁 Regalo incluido — Tu código voucher Licencia ApazPlayer 1 Año GRATIS: ${gift}`,
          "Úsalo en cualquier otro dispositivo (Windows, Android TV, Fire Stick, Smart TV, Mac…) o regálalo en https://panel.apazplayer.com/portal",
          "¿Necesitas instalar ApazPlayer en ese dispositivo? Encuentra siempre la última versión (Windows, APK Android, código Downloader para Android TV/Fire Stick…) en la sección « Aplicaciones oficiales » al final de tu Espacio VIP.",
        ];
      case "pt":
        return [
          "",
          `🎁 Presente incluído — Seu código voucher Licença ApazPlayer 1 Ano GRÁTIS: ${gift}`,
          "Use em qualquer outro aparelho (Windows, Android TV, Fire Stick, Smart TV, Mac…) ou presenteie alguém em https://panel.apazplayer.com/portal",
          "Precisa instalar o ApazPlayer nesse aparelho? Baixe sempre a versão mais recente (Windows, APK Android, código Downloader para Android TV/Fire Stick…) na seção « Aplicativos oficiais » no final da sua Área VIP.",
        ];
      case "ar":
        return [
          "",
          `🎁 هدية مضمّنة — رمز قسيمة ترخيص ApazPlayer لمدة سنة مجاناً: ${gift}`,
          "استخدمه على أي جهاز آخر (Windows أو Android TV أو Fire Stick أو Smart TV أو Mac…) أو أهده لصديق عبر https://panel.apazplayer.com/portal",
          "لتثبيت ApazPlayer على الجهاز الجديد، ستجد دائماً أحدث إصدار (Windows و APK لأندرويد ورمز Downloader لأجهزة Android TV/Fire Stick…) في قسم « التطبيقات الرسمية » أسفل مساحة الأعضاء VIP.",
        ];
      case "ja":
        return [
          "",
          `🎁 特典付き — ApazPlayer 1年間無料ライセンスバウチャーコード：${gift}`,
          "別の端末（Windows / Android TV / Fire Stick / Smart TV / Mac など）またはご家族・ご友人用に https://panel.apazplayer.com/portal で有効化できます。",
          "端末へのインストールは、VIPメンバーエリア最下部の「公式アプリ」から常に最新版（Windows・Android APK・Android TV/Fire Stick用Downloaderコード等）を入手できます。",
        ];
      case "zh":
        return [
          "",
          `🎁 附赠好礼 — 您的 ApazPlayer 1 年免费许可证兑换码：${gift}`,
          "可在其他设备（Windows、Android TV、Fire Stick、智能电视、Mac 等）使用或赠送亲友：https://panel.apazplayer.com/portal",
          "如需在该设备安装 ApazPlayer，可在 VIP 会员专区底部的「官方应用」区域随时获取最新版本（Windows、Android APK、Android TV/Fire Stick Downloader 代码等）。",
        ];
      case "ru":
        return [
          "",
          `🎁 Подарок в комплекте — ваш промокод на лицензию ApazPlayer 1 год БЕСПЛАТНО: ${gift}`,
          "Активируйте на любом другом устройстве (Windows, Android TV, Fire Stick, Smart TV, Mac…) или подарите близким на https://panel.apazplayer.com/portal",
          "Чтобы установить ApazPlayer на новое устройство, скачайте актуальную версию (Windows, Android APK, код Downloader для Android TV/Fire Stick…) в разделе «Официальные приложения» внизу вашего VIP-кабинета.",
        ];
      case "de":
        return [
          "",
          `🎁 Bonus inklusive — Dein KOSTENLOSER 1-Jahres-Lizenz-Gutscheincode für ApazPlayer: ${gift}`,
          "Einlösbar auf einem anderen Gerät (Windows, Android TV, Fire Stick, Smart TV, Mac…) oder zum Verschenken unter https://panel.apazplayer.com/portal",
          "Zur Installation auf dem neuen Gerät findest du die neueste Version (Windows, Android-APK, Downloader-Code für Android TV/Fire Stick…) unten im Bereich „Offizielle Apps“ deines VIP-Mitgliederbereichs.",
        ];
      case "it":
        return [
          "",
          `🎁 Bonus incluso — Il tuo codice voucher Licenza ApazPlayer 1 Anno GRATIS: ${gift}`,
          "Utilizzabile su un altro dispositivo (Windows, Android TV, Fire Stick, Smart TV, Mac…) o da regalare su https://panel.apazplayer.com/portal",
          "Per installare ApazPlayer su quel dispositivo trovi sempre l'ultima versione (Windows, APK Android, codice Downloader per Android TV/Fire Stick…) nella sezione « Applicazioni ufficiali » in fondo alla tua Area Membri VIP.",
        ];
      case "nl":
        return [
          "",
          `🎁 Bonus inbegrepen — Jouw GRATIS vouchercode voor 1 jaar ApazPlayer-licentie: ${gift}`,
          "Te gebruiken op een ander apparaat (Windows, Android TV, Fire Stick, Smart TV, Mac…) of om cadeau te doen via https://panel.apazplayer.com/portal",
          "Wil je ApazPlayer op dat apparaat installeren? Vind altijd de nieuwste versie (Windows, Android APK, Downloader-code voor Android TV/Fire Stick…) in de sectie 'Officiële apps' onderaan je VIP-ledengedeelte.",
        ];
      default:
        return [
          "",
          `🎁 Cadeau inclus — Votre code voucher Licence ApazPlayer 1 An offerte : ${gift}`,
          "Utilisable sur un autre appareil de votre choix (Windows, Android TV, Fire Stick, Smart TV, Mac…) ou à offrir à un proche sur https://panel.apazplayer.com/portal",
          "Besoin d'installer ApazPlayer sur cet appareil ? Retrouvez toujours la dernière version (Windows .exe, APK Android, code Downloader Android TV / Fire Stick…) dans la section « Applications officielles » tout en bas de votre Espace Membre VIP.",
        ];
    }
  };

  const extra = giftLines(locale);

  switch (locale) {
    case "en":
      return [
        `✅ All set! Your ${pack}${withLic ? " + FREE 1-Year ApazPlayer License" : ""} is now active on your device.`,
        "No configuration required: simply restart or refresh ApazPlayer and enjoy!",
        ...extra,
        "If you need anything, reply right here anytime.",
      ].join("\n");
    case "es":
      return [
        `✅ ¡Todo listo! Tu ${pack}${withLic ? " + Licencia ApazPlayer 1 Año GRATIS" : ""} ya está activo en tu dispositivo.`,
        "Sin configuración necesaria: reinicia o actualiza ApazPlayer ¡y disfruta al instante!",
        ...extra,
        "Si necesitas ayuda, respóndenos aquí mismo cuando quieras.",
      ].join("\n");
    case "pt":
      return [
        `✅ Tudo pronto! Seu ${pack}${withLic ? " + Licença ApazPlayer 1 Ano GRÁTIS" : ""} já está ativo no seu aparelho.`,
        "Zero configuração necessária: reinicie ou atualize o ApazPlayer e aproveite!",
        ...extra,
        "Se precisar de ajuda, responda diretamente por aqui.",
      ].join("\n");
    case "ar":
      return [
        `✅ كل شيء جاهز! تم تفعيل ${pack}${withLic ? " + ترخيص ApazPlayer لمدة سنة مجاناً" : ""} مباشرة على جهازك.`,
        "لا حاجة لأي إعدادات: فقط أعد تشغيل تطبيق ApazPlayer واستمتع فوراً!",
        ...extra,
        "إذا احتجت أي مساعدة، راسلنا هنا في أي وقت.",
      ].join("\n");
    case "ja":
      return [
        `✅ 準備完了！${pack}${withLic ? "（＋ApazPlayer 1年間ライセンス無料特典）" : ""} がお使いのデバイスで有効化されました。`,
        "設定は不要です：ApazPlayer を再起動または更新してすぐにお楽しみください！",
        ...extra,
        "ご不明な点があればいつでもこちらから返信してください。",
      ].join("\n");
    case "zh":
      return [
        `✅ 全部就绪！您的 ${pack}${withLic ? "（含免费赠送的 ApazPlayer 1 年期许可证）" : ""} 已在您的设备上激活。`,
        "无需任何配置：只需重启或刷新 ApazPlayer 即可立即畅享！",
        ...extra,
        "如有任何需要，随时直接在此回复我们。",
      ].join("\n");
    case "ru":
      return [
        `✅ Всё готово! Ваш ${pack}${withLic ? " + бесплатная лицензия ApazPlayer на 1 год" : ""} активирован прямо на вашем устройстве.`,
        "Настройка не требуется: просто перезапустите или обновите ApazPlayer и наслаждайтесь!",
        ...extra,
        "Если понадобится помощь — напишите нам прямо здесь.",
      ].join("\n");
    case "de":
      return [
        `✅ Alles erledigt! Dein ${pack}${withLic ? " + KOSTENLOSE ApazPlayer-1-Jahres-Lizenz" : ""} ist jetzt auf deinem Gerät aktiv.`,
        "Keine Einrichtung nötig: ApazPlayer einfach neu starten oder aktualisieren und genießen!",
        ...extra,
        "Wenn du Hilfe brauchst, antworte einfach jederzeit hier.",
      ].join("\n");
    case "it":
      return [
        `✅ Tutto pronto! Il tuo ${pack}${withLic ? " + Licenza ApazPlayer 1 Anno GRATIS" : ""} è ora attivo sul tuo dispositivo.`,
        "Nessuna configurazione richiesta: riavvia o aggiorna ApazPlayer e buona visione!",
        ...extra,
        "Se hai bisogno di qualsiasi cosa, rispondi pure qui in qualsiasi momento.",
      ].join("\n");
    case "nl":
      return [
        `✅ Alles staat klaar! Je ${pack}${withLic ? " + GRATIS ApazPlayer-licentie van 1 jaar" : ""} is nu actief op je apparaat.`,
        "Geen instellingen nodig: herstart of vernieuw ApazPlayer en geniet direct!",
        ...extra,
        "Heb je iets nodig? Reageer hier gerust op elk moment.",
      ].join("\n");
    default:
      return [
        `✅ Tout est prêt ! Votre ${pack}${withLic ? " + votre Licence ApazPlayer 1 An offerte" : ""} est activé à distance sur votre appareil.`,
        "Aucune configuration nécessaire : relancez simplement ApazPlayer et profitez immédiatement !",
        ...extra,
        "Besoin de quoi que ce soit ? Répondez-nous directement ici 7j/7.",
      ].join("\n");
  }
}

function formatEurCents(cents: number, currency: string): string {
  const value = (cents / 100).toFixed(2).replace(".", ",");
  return `${value} ${currency.toUpperCase() === "EUR" ? "€" : currency.toUpperCase()}`;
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
  customerName?: string | null;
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
    const customerName = params.customerName?.trim() || null;

    // Persist customer billing name & email on device contact (merge, never overwrite existing fields) and payment metadata
    if (customerName || customerEmail) {
      try {
        if (customerName) {
          const mergedPayMeta = { ...preMeta, customer_name: customerName };
          await admin
            .from("payments")
            .update({ metadata: mergedPayMeta })
            .eq("id", payment.id);
        }
        const { data: devForContact } = await admin
          .from("devices")
          .select("note, contact_email, contact_name, contact_phone, contact_updated_at")
          .eq("id", device.id)
          .maybeSingle();
        const existingContact = extractDeviceContact(
          (devForContact || null) as Record<string, unknown> | null
        );
        const nextName = existingContact.name || customerName;
        const nextEmail = existingContact.email || customerEmail;
        if (
          (nextName && nextName !== existingContact.name) ||
          (nextEmail && nextEmail !== existingContact.email)
        ) {
          await saveDeviceContact(admin, device.id, {
            name: nextName,
            email: nextEmail,
            phone: existingContact.phone,
          });
        }
      } catch (contactErr) {
        console.error("[fulfillment] save billing contact failed:", contactErr);
      }
    }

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
    let free1yLicenseIncluded = false;
    let generatedVoucherCodes: string[] = [];
    let giftVoucherCode: string | null = null;
    let orderLang: string | null = typeof preMeta.lang === "string" ? preMeta.lang : null;
    try {
      const { data: payMetaRow } = await admin
        .from("payments")
        .select("metadata")
        .eq("id", payment.id)
        .maybeSingle();
      const meta = (payMetaRow?.metadata || {}) as Record<string, unknown>;
      const rawExtraCount = Number(meta.extra_vouchers_count || 0);
      isOrderVoucher = Boolean(meta.order_voucher);
      free1yLicenseIncluded = Boolean(meta.free_1y_license_included);
      // Standard license purchases include bonus multi-device keys:
      // 1-Year license -> +1 bonus 1y key (2 screens total)
      // Lifetime license -> +3 bonus lifetime keys (4 screens total)
      const extraCount =
        !isOrderVoucher && rawExtraCount === 0
          ? payment.kind === "b2c_lifetime"
            ? 3
            : payment.kind === "b2c_1y"
              ? 1
              : 0
          : rawExtraCount;
      const bonusVoucherPlan =
        !isOrderVoucher && payment.kind === "b2c_1y" ? "1y" : "lifetime";
      if (typeof meta.lang === "string" && meta.lang.trim()) {
        orderLang = meta.lang.trim();
      }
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
            plan: bonusVoucherPlan,
            note: noteTag,
          }));
          const { data: insertedVouchers } = await admin
            .from("vouchers")
            .insert(rows)
            .select("code");
          generatedVoucherCodes = (insertedVouchers || []).map((v) => v.code);
        }
      }

      // Pour tout achat de Pass VIP (3, 6 ou 12 mois), génère automatiquement
      // 1 code voucher Licence ApazPlayer 1 An (APAZ-...) transférable sur un autre appareil.
      if (isOrderVoucher) {
        const giftNoteTag = `gift_1y:${payment.id}`;
        const { data: existingGift } = await admin
          .from("vouchers")
          .select("code")
          .eq("note", giftNoteTag)
          .maybeSingle();
        if (existingGift?.code) {
          giftVoucherCode = existingGift.code;
        } else {
          const { data: insertedGift } = await admin
            .from("vouchers")
            .insert({
              code: generateVoucherCode("APAZ"),
              app_id: "apazplayer",
              plan: "1y",
              note: giftNoteTag,
            })
            .select("code")
            .single();
          if (insertedGift?.code) {
            giftVoucherCode = insertedGift.code;
          }
        }
      }
    } catch (err) {
      console.error("[fulfillment] order voucher generation failed:", err);
    }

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
            `Commande ${packLabel || "Pass VIP"} (${orderCode})`,
            `Montant : ${amountStr} (${payment.provider.toUpperCase()})`,
            `Adresse MAC : ${device.mac_address}`,
            ...(contactName ? [`Nom : ${contactName}`] : []),
            ...(contactEmail ? [`E-mail : ${contactEmail}`] : []),
            ...(contactPhone ? [`Téléphone : ${contactPhone}`] : []),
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
              unread_by_user: true,
            })
            .select("id")
            .single();

          if (createdTicket?.id) {
            const nowMs = Date.now();
            await admin.from("support_messages").insert([
              {
                ticket_id: createdTicket.id,
                sender: "user",
                body: orderBody,
                created_at: new Date(nowMs).toISOString(),
              },
              {
                ticket_id: createdTicket.id,
                sender: "admin",
                body: buildVipActivatedMemberMessage({
                  lang: orderLang,
                  countryCode: device.country_code,
                  packLabel,
                  free1yLicenseIncluded,
                  giftVoucherCode,
                }),
                created_at: new Date(nowMs + 1000).toISOString(),
              },
            ]);
          }
        } else {
          await admin.from("support_messages").insert({
            ticket_id: existingTicket.id,
            sender: "admin",
            body: buildVipActivatedMemberMessage({
              lang: orderLang,
              countryCode: device.country_code,
              packLabel,
              free1yLicenseIncluded,
              giftVoucherCode,
            }),
          });
          await admin
            .from("support_tickets")
            .update({
              unread_by_user: true,
              updated_at: new Date().toISOString(),
            })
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

        await sendAdminTelegramAlert({
          title: `✅ COMMANDE PASS VIP VALIDÉE (${amountStr})`,
          lines: [
            `Commande : ${orderCode}`,
            `Offre : ${packLabel || "Pass VIP"}`,
            `Montant : ${amountStr} (${payment.provider.toUpperCase()})`,
            `Client : ${contactName || "Non renseigné"}`,
            contactPhone ? `Téléphone : ${contactPhone}` : null,
            contactEmail ? `E-mail : ${contactEmail}` : null,
            `MAC : ${device.mac_address}`,
            locLabel ? `Localisation : ${locLabel}` : null,
          ],
          ctaLabel: "Ouvrir le panel Admin",
          ctaUrl: "https://panel.apazplayer.com/admin",
        }).catch((err) => {
          console.error("[fulfillment] boutique order paid telegram alert failed:", err);
        });
      } catch (err) {
        console.error("[fulfillment] boutique live alert creation failed:", err);
      }
    }

    const emailTasks: Promise<unknown>[] = [
      !skipLicenseActivation && !(isOrderVoucher && free1yLicenseIncluded) && contactEmail
        ? sendCustomerWelcomeEmail({
            to: contactEmail,
            kind: payment.kind,
            macAddress: device.mac_address,
            deviceKey: plainDeviceKey,
            amountCents: payment.amount_cents,
            currency: payment.currency,
            provider: payment.provider,
            countryCode: device.country_code,
            lang: orderLang,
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
              lang: orderLang,
              clientName: contactName,
              free1yLicenseIncluded,
              giftVoucherCode,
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

    if (!isOrderVoucher) {
      // Discreet private welcome message in the member's VIP thread with bonus multi-device keys & VIP catalog unlock
      try {
        const memberCode = deriveDeviceMemberCode(device.mac_address);
        const isLifetime = payment.kind === "b2c_lifetime";
        const keysBlock =
          generatedVoucherCodes.length > 0
            ? [
                "",
                `🔑 Vos ${generatedVoucherCodes.length} clé${generatedVoucherCodes.length > 1 ? "s" : ""} bonus multi-appareils (Windows, Android, Android TV, PS5, Smart TV…) :`,
                ...generatedVoucherCodes.map((code, idx) => `${idx + 1}. ${code}`),
              ]
            : [];
        const vipPerkLine = isLifetime
          ? "🎁 Avantage discret Membre À Vie : votre accès privé au Catalogue Pass VIP est débloqué et un bonus VIP de bienvenue vous attend — répondez simplement à ce message pour l'activer !"
          : "🎁 Avantage discret Membre : votre accès privé au Catalogue Pass VIP est désormais débloqué (avec un essai VIP Flash 24h offert directement depuis votre Espace Membre).";
        await postVipThreadMessage(admin, {
          deviceId: device.id,
          macAddress: device.mac_address,
          memberCode,
          email: contactEmail || "",
          subject: isLifetime
            ? "Licence À Vie activée + 3 clés offertes"
            : "Licence 1 An activée + 1 clé offerte",
          body: [
            `Bonjour${contactName ? ` ${contactName}` : ""} 👋`,
            "",
            `Merci ! Votre ${isLifetime ? "Licence À Vie" : "Licence 1 An"} ApazPlayer est maintenant active sur cet appareil.`,
            "✅ Playlists illimitées + ajout local (Mode Privé) débloqués.",
            ...keysBlock,
            "",
            vipPerkLine,
          ].join("\n"),
          category: "activation",
        });
      } catch (msgErr) {
        console.error("[fulfillment] discreet license welcome message failed:", msgErr);
      }

      const amountStr = formatEurCents(payment.amount_cents, payment.currency);
      const licLabel =
        payment.kind === "b2c_lifetime"
          ? "Licence À Vie"
          : payment.kind === "b2c_1y"
            ? "Licence 1 An"
            : payment.kind;
      emailTasks.push(
        sendAdminTelegramAlert({
          title: `✅ ${licLabel.toUpperCase()} PAYÉE (${amountStr})`,
          lines: [
            `Offre : ${licLabel} (${payment.provider.toUpperCase()})`,
            `MAC : ${device.mac_address}`,
            ...(device.platform ? [`Plateforme : ${device.platform.toUpperCase()}${device.app_version ? ` v${device.app_version}` : ""}`] : []),
            ...(contactEmail ? [`E-mail : ${contactEmail}`] : []),
            ...(locLabel ? [`Localisation : ${locLabel}`] : []),
          ],
          ctaLabel: "Ouvrir le panel Admin",
          ctaUrl: "https://panel.apazplayer.com/admin",
        }).catch((err) => {
          console.error("[fulfillment] license sale telegram alert failed:", err);
        })
      );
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

    if (resellerEmail) {
      await notifyResellerReceiptByEmail({
        to: resellerEmail,
        displayName: resellerName,
        creditsAdded: payment.credits_amount,
        newBalance,
        amountCents: payment.amount_cents,
        currency: payment.currency,
        provider: payment.provider,
      });
    }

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
  customerName?: string | null;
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
    ...(params.customerName?.trim() ? { customer_name: params.customerName.trim() } : {}),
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
      `Demande de commande : ${packLabel} (${orderCode})`,
      `Montant pré-autorisé : ${amountStr} (non débité avant validation)`,
      `Adresse MAC : ${macAddress || "—"}`,
      ...(contactName ? [`Nom : ${contactName}`] : []),
      ...(contactEmail ? [`E-mail : ${contactEmail}`] : []),
      ...(contactPhone ? [`Téléphone : ${contactPhone}`] : []),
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
        unread_by_user: true,
      })
      .select("id")
      .single();

    if (createdTicket?.id) {
      const nowMs = Date.now();
      await admin.from("support_messages").insert([
        {
          ticket_id: createdTicket.id,
          sender: "user",
          body: orderBody,
          created_at: new Date(nowMs).toISOString(),
        },
        {
          ticket_id: createdTicket.id,
          sender: "admin",
          body: buildVipOrderReceivedMemberMessage({
            lang: typeof prevMeta.lang === "string" ? prevMeta.lang : null,
            countryCode,
            packLabel,
            orderCode,
            amountLabel: amountStr,
            clientName: contactName,
            free1yLicenseIncluded: Boolean(prevMeta.free_1y_license_included),
          }),
          created_at: new Date(nowMs + 1000).toISOString(),
        },
      ]);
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

  const telegramAlertPromise = sendAdminTelegramAlert({
    title: `⏳ NOUVELLE DEMANDE PASS VIP (${amountStr})`,
    lines: [
      "Empreinte Stripe pré-autorisée (non débitée avant validation).",
      `Commande : ${orderCode}`,
      `Offre : ${packLabel}`,
      `Montant réservé : ${amountStr}`,
      `Client : ${contactName || "Non renseigné"}`,
      contactPhone ? `Téléphone : ${contactPhone}` : null,
      contactEmail ? `E-mail : ${contactEmail}` : null,
      `MAC : ${macAddress || "—"}`,
      countryCode ? `Pays : ${countryCode}` : null,
    ],
    ctaLabel: "Valider dans le panel Admin",
    ctaUrl: "https://panel.apazplayer.com/admin",
  }).catch((err) => {
    console.error("[fulfillment] pre-auth telegram alert failed:", err);
  });

  const cfg = getMailConfig();
  if (cfg) {
    await Promise.all([
      telegramAlertPromise,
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
            lang: typeof prevMeta.lang === "string" ? prevMeta.lang : null,
            clientName: contactName,
            free1yLicenseIncluded: Boolean(prevMeta.free_1y_license_included),
          }).catch((err) => {
            console.error("[fulfillment] vip pass request email failed:", err);
          })
        : Promise.resolve(),
    ]);
  } else {
    await telegramAlertPromise;
  }

  return { ok: true, alreadyRecorded: false, ticketCode: orderCode };
}

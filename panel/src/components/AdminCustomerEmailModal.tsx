"use client";

import { useEffect, useState } from "react";
import { Globe2, HelpCircle, ListVideo, Loader2, Mail, PencilLine, Send, Sparkles, X } from "lucide-react";

type LocaleCode = "fr" | "en" | "es" | "pt" | "ar" | "ja" | "zh" | "ru" | "de" | "it" | "nl";
export type CustomerEmailTemplateKey = "playlist_help" | "vip_pass_24h" | "general_help" | "custom";

const FR_COUNTRIES = new Set([
  "FR", "BE", "CH", "LU", "MC", "MA", "DZ", "TN", "SN", "CI", "CM", "GA", "RE", "BF", "ML",
]);
const ES_COUNTRIES = new Set([
  "ES", "MX", "AR", "CO", "CL", "PE", "VE", "EC", "GT", "CU", "DO", "HN", "PY", "SV", "CR", "PA", "UY",
]);
const PT_COUNTRIES = new Set(["BR", "PT", "AO", "MZ"]);
const AR_COUNTRIES = new Set(["SA", "AE", "EG", "SY", "LY", "QA", "KW", "BH", "OM", "JO", "LB", "IQ"]);
const ZH_COUNTRIES = new Set(["CN", "TW", "HK", "MO"]);
const RU_COUNTRIES = new Set(["RU", "BY", "KZ", "KG"]);
const DE_COUNTRIES = new Set(["DE", "AT"]);
const IT_COUNTRIES = new Set(["IT", "SM", "VA"]);
const NL_COUNTRIES = new Set(["NL"]);

function detectLocale(countryCode?: string | null): LocaleCode {
  const cc = (countryCode || "").trim().toUpperCase();
  if (FR_COUNTRIES.has(cc)) return "fr";
  if (ES_COUNTRIES.has(cc)) return "es";
  if (PT_COUNTRIES.has(cc)) return "pt";
  if (AR_COUNTRIES.has(cc)) return "ar";
  if (cc === "JP") return "ja";
  if (ZH_COUNTRIES.has(cc)) return "zh";
  if (RU_COUNTRIES.has(cc)) return "ru";
  if (DE_COUNTRIES.has(cc)) return "de";
  if (IT_COUNTRIES.has(cc)) return "it";
  if (NL_COUNTRIES.has(cc)) return "nl";
  return "en";
}

const LOCALE_LABELS: Record<LocaleCode, string> = {
  fr: "FR",
  en: "EN",
  es: "ES",
  pt: "PT",
  ar: "AR",
  ja: "JA",
  zh: "ZH",
  ru: "RU",
  de: "DE",
  it: "IT",
  nl: "NL",
};

function buildTemplate(
  template: CustomerEmailTemplateKey,
  locale: LocaleCode,
  macAddress?: string | null
): { subject: string; text: string; includePortalLink: boolean } {
  if (template === "custom") {
    return { subject: "", text: "", includePortalLink: false };
  }

  const macLine = macAddress ? ` (${macAddress})` : "";

  if (template === "playlist_help") {
    const map: Record<LocaleCode, { subject: string; text: string }> = {
      fr: {
        subject: "Besoin d'aide pour ajouter votre playlist sur ApazPlayer ?",
        text: [
          "Bonjour,",
          "",
          `Merci encore d'avoir activé votre licence ApazPlayer${macLine}.`,
          "",
          "Nous avons remarqué qu'aucune playlist n'a encore été ajoutée sur votre appareil. Rencontrez-vous un souci pour ajouter votre playlist (lien M3U ou identifiants Xtream) ou avez-vous besoin d'un coup de main ?",
          "",
          "Vous pouvez l'ajouter très simplement depuis votre portail personnel en cliquant sur le bouton ci-dessous, ou directement depuis l'application. N'hésitez pas à répondre directement à cet e-mail : nous serons ravis de vous aider étape par étape !",
        ].join("\n"),
      },
      en: {
        subject: "Need help adding your playlist to ApazPlayer?",
        text: [
          "Hello,",
          "",
          `Thank you again for activating your ApazPlayer license${macLine}.`,
          "",
          "We noticed that no playlist has been added to your device yet. Are you having any trouble adding your playlist (M3U link or Xtream credentials), or is there anything we can help you with?",
          "",
          "You can easily add it from your personal portal using the button below, or directly inside the app. Feel free to reply directly to this email — we will be happy to guide you step by step!",
        ].join("\n"),
      },
      es: {
        subject: "¿Necesitas ayuda para añadir tu lista en ApazPlayer?",
        text: [
          "Hola,",
          "",
          `Gracias de nuevo por activar tu licencia de ApazPlayer${macLine}.`,
          "",
          "Hemos notado que todavía no se ha añadido ninguna lista de reproducción en tu dispositivo. ¿Tienes algún problema para añadir tu lista (enlace M3U o credenciales Xtream) o necesitas ayuda?",
          "",
          "Puedes añadirla fácilmente desde tu portal personal haciendo clic en el botón de abajo, o directamente en la aplicación. Solo responde a este correo y estaremos encantados de ayudarte paso a paso.",
        ].join("\n"),
      },
      pt: {
        subject: "Precisa de ajuda para adicionar sua playlist no ApazPlayer?",
        text: [
          "Olá,",
          "",
          `Obrigado novamente por ativar sua licença do ApazPlayer${macLine}.`,
          "",
          "Notamos que ainda não há nenhuma playlist adicionada no seu dispositivo. Está com alguma dificuldade para adicionar sua playlist (link M3U ou dados Xtream) ou precisa de ajuda?",
          "",
          "Você pode adicioná-la facilmente pelo seu portal pessoal no botão abaixo ou diretamente no aplicativo. Basta responder a este e-mail e teremos prazer em ajudar passo a passo!",
        ].join("\n"),
      },
      ar: {
        subject: "هل تحتاج إلى مساعدة لإضافة قائمة التشغيل في ApazPlayer؟",
        text: [
          "مرحباً،",
          "",
          `شكراً مجدداً على تفعيل رخصة ApazPlayer الخاصة بك${macLine}.`,
          "",
          "لاحظنا أنه لم تتم إضافة أي قائمة تشغيل على جهازك بعد. هل تواجه أي مشكلة في إضافة قائمتك (رابط M3U أو بيانات Xtream) أو هل تحتاج إلى أي مساعدة؟",
          "",
          "يمكنك إضافتها بسهولة عبر بوابتك الشخصية من الزر أدناه أو مباشرة من داخل التطبيق. لا تتردد في الرد مباشرة على هذا البريد الإلكتروني وسنكون سعداء بمساعدتك خطوة بخطوة!",
        ].join("\n"),
      },
      ja: {
        subject: "ApazPlayer へのプレイリスト追加でお困りですか？",
        text: [
          "こんにちは。",
          "",
          `ApazPlayer ライセンス${macLine}を有効化していただき誠にありがとうございます。`,
          "",
          "お使いのデバイスにまだプレイリストが追加されていないようです。M3UリンクやXtreamアカウントの追加方法でお困りのことはありませんか？",
          "",
          "下のボタンから個人ポータルで簡単に追加できるほか、アプリ内からも直接追加できます。ご不明な点がございましたら、このメールにそのままご返信ください。",
        ].join("\n"),
      },
      zh: {
        subject: "在 ApazPlayer 中添加播放列表需要帮助吗？",
        text: [
          "您好，",
          "",
          `再次感谢您激活 ApazPlayer 许可证${macLine}。`,
          "",
          "我们注意到您的设备尚未添加任何播放列表。您在添加播放列表（M3U 链接或 Xtream 账号信息）时遇到困难了吗？",
          "",
          "您可以点击下方按钮通过个人门户轻松添加，也可以直接在应用内添加。如需帮助，请直接回复此邮件，我们将一步步为您提供协助！",
        ].join("\n"),
      },
      ru: {
        subject: "Нужна помощь с добавлением плейлиста в ApazPlayer?",
        text: [
          "Здравствуйте!",
          "",
          `Ещё раз спасибо за активацию лицензии ApazPlayer${macLine}.`,
          "",
          "Мы заметили, что на вашем устройстве ещё не добавлен ни один плейлист. Возникли ли сложности с добавлением плейлиста (ссылка M3U или данные Xtream) или вам нужна помощь?",
          "",
          "Вы можете легко добавить его через личный портал по кнопке ниже или прямо в приложении. Просто ответьте на это письмо — мы с радостью поможем вам шаг за шагом!",
        ].join("\n"),
      },
      de: {
        subject: "Brauchen Sie Hilfe beim Hinzufügen Ihrer Playlist zu ApazPlayer?",
        text: [
          "Hallo,",
          "",
          `Vielen Dank nochmals für die Aktivierung Ihrer ApazPlayer-Lizenz${macLine}.`,
          "",
          "Wir haben festgestellt, dass noch keine Playlist auf Ihrem Gerät hinzugefügt wurde. Haben Sie Schwierigkeiten beim Hinzufügen Ihrer Playlist (M3U-Link oder Xtream-Anmeldeinformationen), oder gibt es etwas, bei dem wir Ihnen helfen können?",
          "",
          "Sie können es ganz einfach über Ihr persönliches Portal mit dem untenstehenden Button hinzufügen oder direkt in der App. Zögern Sie nicht, direkt auf diese E-Mail zu antworten – wir helfen Ihnen gerne Schritt für Schritt!",
        ].join("\n"),
      },
      it: {
        subject: "Hai bisogno di aiuto per aggiungere la tua playlist su ApazPlayer?",
        text: [
          "Ciao,",
          "",
          `Grazie ancora per aver attivato la tua licenza ApazPlayer${macLine}.`,
          "",
          "Abbiamo notato che non è stata ancora aggiunta alcuna playlist al tuo dispositivo. Hai problemi ad aggiungere la tua playlist (link M3U o credenziali Xtream), o c'è qualcosa con cui possiamo aiutarti?",
          "",
          "Puoi facilmente aggiungerla dal tuo portale personale utilizzando il pulsante qui sotto, o direttamente all'interno dell'app. Sentiti libero di rispondere direttamente a questa email — saremo felici di guidarti passo dopo passo!",
        ].join("\n"),
      },
      nl: {
        subject: "Heb je hulp nodig bij het toevoegen van je afspeellijst aan ApazPlayer?",
        text: [
          "Hallo,",
          "",
          `Nogmaals bedankt voor het activeren van je ApazPlayer-licentie${macLine}.`,
          "",
          "We hebben opgemerkt dat er nog geen afspeellijst aan je apparaat is toegevoegd. Heb je problemen met het toevoegen van je afspeellijst (M3U-link of Xtream-inloggegevens), of is er iets waar we je mee kunnen helpen?",
          "",
          "Je kunt het eenvoudig toevoegen via je persoonlijke portal met de onderstaande knop, of direct in de app. Voel je vrij om direct op deze e-mail te antwoorden — we helpen je graag stap voor stap!",
        ].join("\n"),
      },
    };
    return { ...map[locale], includePortalLink: true };
  }

  if (template === "vip_pass_24h") {
    const map: Record<LocaleCode, { subject: string; text: string }> = {
      fr: {
        subject: "🎁 Un Pass VIP 24 h offert pour profiter d'ApazPlayer",
        text: [
          "Bonjour,",
          "",
          `Merci encore pour votre confiance et votre licence ApazPlayer${macLine}.`,
          "",
          "Nous avons remarqué que vous n'avez pas encore ajouté de playlist sur votre appareil. Pour vous permettre de tester l'application dans les meilleures conditions, nous vous proposons un Pass VIP 24 h offert (sans engagement).",
          "",
          "Il vous suffit de répondre directement à cet e-mail ou de vous reconnecter à votre espace membre VIP / à l'application ApazPlayer pour que nous l'activions immédiatement sur votre appareil.",
          "",
          "À très vite sur ApazPlayer !",
        ].join("\n"),
      },
      en: {
        subject: "🎁 A free 24-hour VIP Pass to enjoy ApazPlayer",
        text: [
          "Hello,",
          "",
          `Thank you again for your ApazPlayer license${macLine}.`,
          "",
          "We noticed that no playlist has been added to your device yet. To help you get started and enjoy the app smoothly, we would love to offer you a free 24-hour VIP Pass (no commitment).",
          "",
          "Simply reply to this email or log back into your VIP member area / the ApazPlayer app, and we will activate it on your device right away.",
          "",
          "See you soon on ApazPlayer!",
        ].join("\n"),
      },
      es: {
        subject: "🎁 Un Pase VIP 24 h gratis para disfrutar de ApazPlayer",
        text: [
          "Hola,",
          "",
          `Gracias de nuevo por tu licencia de ApazPlayer${macLine}.`,
          "",
          "Hemos notado que todavía no has añadido ninguna lista a tu dispositivo. Para que puedas probar la aplicación sin complicaciones, te ofrecemos un Pase VIP de 24 h gratis (sin compromiso).",
          "",
          "Solo tienes que responder a este correo o volver a conectarte a tu área de miembro VIP / a la app ApazPlayer para que lo activemos de inmediato.",
          "",
          "¡Te esperamos en ApazPlayer!",
        ].join("\n"),
      },
      pt: {
        subject: "🎁 Um Passe VIP 24 h grátis para aproveitar o ApazPlayer",
        text: [
          "Olá,",
          "",
          `Obrigado novamente pela sua licença do ApazPlayer${macLine}.`,
          "",
          "Notamos que ainda não há nenhuma playlist no seu dispositivo. Para ajudar você a começar da melhor forma, oferecemos um Passe VIP de 24 h grátis (sem compromisso).",
          "",
          "Basta responder a este e-mail ou acessar novamente sua área de membro VIP / o aplicativo ApazPlayer para ativarmos imediatamente no seu dispositivo.",
          "",
          "Até breve no ApazPlayer!",
        ].join("\n"),
      },
      ar: {
        subject: "🎁 باقة VIP مجانية لمدة 24 ساعة للاستمتاع بـ ApazPlayer",
        text: [
          "مرحباً،",
          "",
          `شكراً مجدداً على رخصة ApazPlayer الخاصة بك${macLine}.`,
          "",
          "لاحظنا أنه لم تتم إضافة أي قائمة تشغيل على جهازك بعد. لمساعدتك في البدء والاستمتاع بالتطبيق، نقدم لك باقة VIP مجانية لمدة 24 ساعة (دون أي التزام).",
          "",
          "ما عليك سوى الرد على هذا البريد الإلكتروني أو العودة لتسجيل الدخول إلى مساحة الأعضاء VIP أو تطبيق ApazPlayer لتفعيلها فوراً على جهازك.",
          "",
          "نراك قريباً على ApazPlayer!",
        ].join("\n"),
      },
      ja: {
        subject: "🎁 ApazPlayer を快適にお試しいただける 24時間無料 VIP パスのご案内",
        text: [
          "こんにちは。",
          "",
          `ApazPlayer ライセンス${macLine}をご利用いただきありがとうございます。`,
          "",
          "まだデバイスにプレイリストが追加されていないようです。アプリを快適にお試しいただけるよう、24時間無料の VIP パスをご用意いたしました。",
          "",
          "このメールにご返信いただくか、VIP メンバーページまたは ApazPlayer アプリに再度ログインしていただければ、すぐに有効化いたします。",
          "",
          "ApazPlayer でお待ちしています！",
        ].join("\n"),
      },
      zh: {
        subject: "🎁 赠送 24 小时免费 VIP 体验卡，畅享 ApazPlayer",
        text: [
          "您好，",
          "",
          `再次感谢您的 ApazPlayer 许可证${macLine}。`,
          "",
          "我们注意到您的设备尚未添加播放列表。为了让您更顺畅地体验应用，我们为您赠送一张 24 小时免费 VIP 体验卡（无任何绑定）。",
          "",
          "只需直接回复此邮件，或重新登录您的 VIP 会员中心 / ApazPlayer 应用，我们即可立即为您激活。",
          "",
          "期待您在 ApazPlayer 中开启体验！",
        ].join("\n"),
      },
      ru: {
        subject: "🎁 Бесплатный VIP-пасс на 24 часа для знакомства с ApazPlayer",
        text: [
          "Здравствуйте!",
          "",
          `Ещё раз спасибо за вашу лицензию ApazPlayer${macLine}.`,
          "",
          "Мы заметили, что на вашем устройстве ещё не добавлен плейлист. Чтобы вам было проще начать, мы предлагаем вам бесплатный VIP-пасс на 24 часа (без обязательств).",
          "",
          "Просто ответьте на это письмо или войдите в личный кабинет VIP / приложение ApazPlayer — и мы сразу активируем его для вашего устройства.",
          "",
          "До встречи в ApazPlayer!",
        ].join("\n"),
      },
      de: {
        subject: "🎁 Ein kostenloser 24-Stunden VIP-Pass, um ApazPlayer zu genießen",
        text: [
          "Hallo,",
          "",
          `Vielen Dank nochmals für deine ApazPlayer-Lizenz${macLine}.`,
          "",
          "Wir haben festgestellt, dass noch keine Playlist auf deinem Gerät hinzugefügt wurde. Um dir den Einstieg zu erleichtern und die App reibungslos zu genießen, möchten wir dir einen kostenlosen 24-Stunden VIP-Pass (ohne Verpflichtung) anbieten.",
          "",
          "Antworte einfach auf diese E-Mail oder melde dich wieder in deinem VIP-Mitgliederbereich / der ApazPlayer-App an, und wir aktivieren ihn sofort auf deinem Gerät.",
          "",
          "Bis bald auf ApazPlayer!",
        ].join("\n"),
      },
      it: {
        subject: "🎁 Un Pass VIP gratuito di 24 ore per goderti ApazPlayer",
        text: [
          "Ciao,",
          "",
          `Grazie ancora per la tua licenza ApazPlayer${macLine}.`,
          "",
          "Abbiamo notato che non è stata ancora aggiunta alcuna playlist al tuo dispositivo. Per aiutarti a iniziare e goderti l'app senza problemi, ci piacerebbe offrirti un Pass VIP gratuito di 24 ore (senza impegno).",
          "",
          "Basta rispondere a questa email o accedere di nuovo alla tua area membri VIP / all'app ApazPlayer, e lo attiveremo subito sul tuo dispositivo.",
          "",
          "A presto su ApazPlayer!",
        ].join("\n"),
      },
      nl: {
        subject: "🎁 Een gratis VIP-pas van 24 uur om ApazPlayer te genieten",
        text: [
          "Hallo,",
          "",
          `Bedankt nogmaals voor je ApazPlayer-licentie${macLine}.`,
          "",
          "We hebben opgemerkt dat er nog geen afspeellijst aan je apparaat is toegevoegd. Om je te helpen beginnen en de app soepel te genieten, willen we je graag een gratis VIP-pas van 24 uur aanbieden (zonder verplichtingen).",
          "",
          "Beantwoord gewoon deze e-mail of log opnieuw in op je VIP-lidmaatschap / de ApazPlayer-app, en we activeren het meteen op je apparaat.",
          "",
          "Tot snel op ApazPlayer!",
        ].join("\n"),
      },
    };
    return { ...map[locale], includePortalLink: true };
  }

  // general_help
  const map: Record<LocaleCode, { subject: string; text: string }> = {
    fr: {
      subject: "Tout fonctionne bien sur ApazPlayer ?",
      text: [
        "Bonjour,",
        "",
        `Nous revenons rapidement vers vous suite à l'activation de votre licence ApazPlayer${macLine}.`,
        "",
        "Tout fonctionne-t-il correctement de votre côté ? Si vous avez la moindre question ou besoin d'assistance pour configurer l'application, il vous suffit de répondre directement à cet e-mail.",
        "",
        "Bonne utilisation et à votre disposition !",
      ].join("\n"),
    },
    en: {
      subject: "Is everything working smoothly on ApazPlayer?",
      text: [
        "Hello,",
        "",
        `Just checking in after the activation of your ApazPlayer license${macLine}.`,
        "",
        "Is everything working smoothly on your end? If you have any questions or need assistance setting up the app, simply reply directly to this email.",
        "",
        "We are always happy to help!",
      ].join("\n"),
    },
    es: {
      subject: "¿Todo funciona bien en ApazPlayer?",
      text: [
        "Hola,",
        "",
        `Queríamos comprobar que todo funciona correctamente tras la activación de tu licencia de ApazPlayer${macLine}.`,
        "",
        "Si tienes cualquier duda o necesitas ayuda para configurar la aplicación, solo responde directamente a este correo.",
        "",
        "¡Estamos a tu disposición!",
      ].join("\n"),
    },
    pt: {
      subject: "Tudo funcionando bem no ApazPlayer?",
      text: [
        "Olá,",
        "",
        `Estamos passando para saber se está tudo funcionando bem após a ativação da sua licença do ApazPlayer${macLine}.`,
        "",
        "Se tiver qualquer dúvida ou precisar de ajuda para configurar o aplicativo, basta responder diretamente a este e-mail.",
        "",
        "Estamos à disposição!",
      ].join("\n"),
    },
    ar: {
      subject: "هل يعمل كل شيء بشكل جيد على ApazPlayer؟",
      text: [
        "مرحباً،",
        "",
        `نود الاطمئنان بأن كل شيء يعمل بشكل ممتاز بعد تفعيل رخصة ApazPlayer الخاصة بك${macLine}.`,
        "",
        "إذا كان لديك أي سؤال أو احتجت إلى أي مساعدة في إعداد التطبيق، ما عليك سوى الرد مباشرة على هذا البريد الإلكتروني.",
        "",
        "نحن دائماً في خدمتك!",
      ].join("\n"),
    },
    ja: {
      subject: "ApazPlayer は快適にご利用いただけていますか？",
      text: [
        "こんにちは。",
        "",
        `ApazPlayer ライセンス${macLine}を有効化していただいた後のご様子をお伺いしています。`,
        "",
        "問題なくご利用いただけていますでしょうか？設定やご使用方法についてご質問があれば、このメールにそのままご返信ください。",
        "",
        "いつでもサポートいたします！",
      ].join("\n"),
    },
    zh: {
      subject: "ApazPlayer 使用一切顺利吗？",
      text: [
        "您好，",
        "",
        `想跟进确认一下您激活 ApazPlayer 许可证${macLine}后的使用情况。`,
        "",
        "目前一切运行顺利吗？如果您在设置或使用应用方面有任何疑问，直接回复此邮件即可。",
        "",
        "祝您使用愉快，我们随时为您提供支持！",
      ].join("\n"),
    },
    ru: {
      subject: "Всё ли хорошо работает в ApazPlayer?",
      text: [
        "Здравствуйте!",
        "",
        `Пишем, чтобы уточнить, всё ли в порядке после активации вашей лицензии ApazPlayer${macLine}.`,
        "",
        "Всё ли работает без проблем? Если у вас есть вопросы или нужна помощь с настройкой приложения, просто ответьте на это письмо.",
        "",
        "Всегда рады помочь!",
      ].join("\n"),
    },
    de: {
      subject: "Läuft alles reibungslos auf ApazPlayer?",
      text: [
        "Hallo,",
        "",
        `Ich wollte nach dem Aktivieren deiner ApazPlayer-Lizenz${macLine} nachfragen.`,
        "",
        "Läuft alles reibungslos bei dir? Wenn du Fragen hast oder Hilfe bei der Einrichtung der App benötigst, antworte einfach direkt auf diese E-Mail.",
        "",
        "Wir helfen dir jederzeit gerne!",
      ].join("\n"),
    },
    it: {
      subject: "Tutto funziona bene su ApazPlayer?",
      text: [
        "Ciao,",
        "",
        `Volevamo controllare se tutto funziona correttamente dopo l'attivazione della tua licenza ApazPlayer${macLine}.`,
        "",
        "Tutto funziona bene da parte tua? Se hai domande o hai bisogno di assistenza per configurare l'app, rispondi semplicemente a questa email.",
        "",
        "Siamo sempre felici di aiutarti!",
      ].join("\n"),
    },
    nl: {
      subject: "Werkt alles soepel op ApazPlayer?",
      text: [
        "Hallo,",
        "",
        `Ik wilde even checken of alles goed werkt na de activatie van je ApazPlayer-licentie${macLine}.`,
        "",
        "Werkt alles soepel aan jouw kant? Als je vragen hebt of hulp nodig hebt bij het instellen van de app, reageer dan gewoon direct op deze e-mail.",
        "",
        "We helpen je altijd graag!",
      ].join("\n"),
    },
  };
  return { ...map[locale], includePortalLink: false };
}

export interface CustomerEmailTarget {
  paymentId: string;
  customerEmail: string;
  macAddress?: string | null;
  countryCode?: string | null;
  platform?: string | null;
  hasZeroPlaylists?: boolean;
  initialTemplate?: CustomerEmailTemplateKey;
}

interface AdminCustomerEmailModalProps {
  target: CustomerEmailTarget | null;
  onClose: () => void;
  onSent: (summaryText: string) => void;
}

export function AdminCustomerEmailModal({
  target,
  onClose,
  onSent,
}: AdminCustomerEmailModalProps) {
  const [locale, setLocale] = useState<LocaleCode>("fr");
  const [template, setTemplate] = useState<CustomerEmailTemplateKey>("playlist_help");
  const [subject, setSubject] = useState("");
  const [text, setText] = useState("");
  const [includePortalLink, setIncludePortalLink] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!target) return;
    const detected = detectLocale(target.countryCode);
    const initialTpl: CustomerEmailTemplateKey =
      target.initialTemplate || (target.hasZeroPlaylists ? "playlist_help" : "general_help");
    const built = buildTemplate(initialTpl, detected, target.macAddress);
    setLocale(detected);
    setTemplate(initialTpl);
    setSubject(built.subject);
    setText(built.text);
    setIncludePortalLink(built.includePortalLink);
    setError(null);
  }, [target]);

  useEffect(() => {
    if (!target) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !sending) onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [target, sending, onClose]);

  if (!target) return null;

  function applyPreset(nextTpl: CustomerEmailTemplateKey, nextLocale: LocaleCode) {
    setTemplate(nextTpl);
    setLocale(nextLocale);
    const built = buildTemplate(nextTpl, nextLocale, target?.macAddress);
    setSubject(built.subject);
    setText(built.text);
    setIncludePortalLink(built.includePortalLink);
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!target) return;
    const cleanSubject = subject.trim();
    const cleanText = text.trim();
    if (!cleanSubject || !cleanText) {
      setError("Veuillez renseigner un objet et un message.");
      return;
    }

    setSending(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/payments/${target.paymentId}/message`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: cleanSubject,
          text: cleanText,
          lang: locale,
          includePortalLink,
          template,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Impossible d'envoyer l'e-mail.");
      } else {
        onSent(
          `Message envoyé à ${target.customerEmail} (langue : ${String(json.locale || locale).toUpperCase()}).`
        );
        onClose();
      }
    } catch {
      setError("Erreur réseau lors de l'envoi de l'e-mail.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div
        aria-hidden="true"
        onClick={() => !sending && onClose()}
        className="fixed inset-0 bg-[#020814]/80 backdrop-blur-sm"
      />

      <div className="relative z-10 flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#40baff]/30 bg-[#061226] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 px-6 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#40baff]/15 text-[#7dede5]">
                <Mail className="h-4 w-4" />
              </div>
              <h2 className="text-base font-bold text-white">Écrire au client</h2>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[#8e9bb5]">
              <span className="font-semibold text-[#7dede5]">{target.customerEmail}</span>
              {target.macAddress && (
                <>
                  <span>·</span>
                  <span className="mac-mono text-[#c5d9e8]">{target.macAddress}</span>
                </>
              )}
              {target.hasZeroPlaylists && (
                <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                  0 playlist
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={sending}
            onClick={onClose}
            aria-label="Fermer"
            className="rounded-xl border border-white/10 bg-white/5 p-2 text-[#8e9bb5] transition hover:bg-white/10 hover:text-white disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          {/* Templates + Language row */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => applyPreset("playlist_help", locale)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  template === "playlist_help"
                    ? "border-amber-400/50 bg-amber-400/15 text-amber-200"
                    : "border-white/10 bg-white/5 text-[#c5d9e8] hover:bg-white/10 hover:text-white"
                }`}
              >
                <ListVideo className="h-3.5 w-3.5" />
                Aide playlist
              </button>
              <button
                type="button"
                onClick={() => applyPreset("general_help", locale)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  template === "general_help"
                    ? "border-[#40baff]/50 bg-[#40baff]/15 text-[#7dede5]"
                    : "border-white/10 bg-white/5 text-[#c5d9e8] hover:bg-white/10 hover:text-white"
                }`}
              >
                <HelpCircle className="h-3.5 w-3.5" />
                Besoin d&apos;aide ?
              </button>
              <button
                type="button"
                onClick={() => applyPreset("custom", locale)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  template === "custom"
                    ? "border-white/30 bg-white/15 text-white"
                    : "border-white/10 bg-white/5 text-[#c5d9e8] hover:bg-white/10 hover:text-white"
                }`}
              >
                <PencilLine className="h-3.5 w-3.5" />
                Message libre
              </button>
            </div>

            <div className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#040d1c] p-1">
              <Globe2 className="mx-1 h-3.5 w-3.5 text-[#8e9bb5]" />
              {(Object.keys(LOCALE_LABELS) as LocaleCode[]).map((loc) => (
                <button
                  key={loc}
                  type="button"
                  onClick={() => {
                    if (template === "custom") {
                      setLocale(loc);
                    } else {
                      applyPreset(template, loc);
                    }
                  }}
                  className={`rounded-lg px-2 py-0.5 text-[11px] font-bold transition ${
                    locale === loc
                      ? "bg-[#40baff]/25 text-white"
                      : "text-[#8e9bb5] hover:text-white"
                  }`}
                >
                  {LOCALE_LABELS[loc]}
                </button>
              ))}
            </div>
          </div>

          {/* Subject */}
          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#8e9bb5]">
              Objet de l&apos;e-mail
            </label>
            <input
              type="text"
              required
              maxLength={200}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Ex. Besoin d'aide pour ajouter votre playlist ?"
              dir={locale === "ar" ? "rtl" : "ltr"}
              className="input-apaz w-full rounded-xl px-3.5 py-2.5 text-sm"
            />
          </div>

          {/* Message Body */}
          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#8e9bb5]">
              Message (signature ApazPlayer ajoutée automatiquement)
            </label>
            <textarea
              required
              rows={8}
              maxLength={10000}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Écrivez votre message au client…"
              dir={locale === "ar" ? "rtl" : "ltr"}
              className="input-apaz w-full resize-y rounded-xl px-3.5 py-2.5 text-sm leading-relaxed"
            />
          </div>

          {/* Portal CTA Option */}
          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-xs text-[#c5d9e8]">
            <input
              type="checkbox"
              checked={includePortalLink}
              onChange={(e) => setIncludePortalLink(e.target.checked)}
              className="h-4 w-4 accent-[#7dede5]"
            />
            <span>
              Inclure le bouton <strong className="text-white">Ouvrir mon portail ApazPlayer</strong>{" "}
              (pré-rempli avec sa MAC &amp; clé appareil pour ajouter sa playlist en 1 clic)
            </span>
          </label>

          {/* Footer actions */}
          <div className="flex items-center justify-end gap-2 border-t border-white/10 pt-4">
            <button
              type="button"
              disabled={sending}
              onClick={onClose}
              className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-[#c5d9e8] transition hover:bg-white/10 hover:text-white disabled:opacity-40"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={sending || !subject.trim() || !text.trim()}
              className="btn-apaz inline-flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-bold disabled:opacity-40"
            >
              {sending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              {sending ? "Envoi en cours…" : "Envoyer l'e-mail"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

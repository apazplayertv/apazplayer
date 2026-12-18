"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, LifeBuoy, MessageCircle, Plus, RefreshCw, Send, Sparkles, X } from "lucide-react";
import { usePanelI18n } from "@/components/PanelI18nProvider";
import type { PanelLang } from "@/lib/i18n";

interface ChatMessage {
  id: string;
  from: "bot" | "user";
  text: string;
  link?: { label: string; href: string };
}

interface SavedTicketRef {
  code: string;
  token: string;
  subject: string;
  status: string;
}

interface TicketDetail {
  ticket_code: string;
  subject: string;
  status: "open" | "in_progress" | "resolved";
  category: string;
  platform: string;
  mac_address: string | null;
}

interface TicketMsg {
  id: string;
  sender: "user" | "admin";
  body: string;
  created_at: string;
}

const TICKETS_STORAGE_KEY = "apaz-support-tickets-v1";

interface QaItem {
  keywords: string[];
  reply: Record<PanelLang, string>;
  link?: { label: Record<PanelLang, string>; href: string };
}

const UI_COPY: Record<
  PanelLang,
  {
    title: string;
    online: string;
    tooltip: string;
    placeholder: string;
    welcome: string;
    fallback: string;
    tabAssistant: string;
    tabSupport: string;
    newTicketBtn: string;
    myTickets: string;
    emailPh: string;
    macPh: string;
    subjectPh: string;
    msgPh: string;
    sendTicket: string;
    sending: string;
    replyPh: string;
    ticketCreatedNotice: string;
    chips: Array<{ label: string; query: string }>;
  }
> = {
  fr: {
    title: "Assistant ApazPlayer",
    online: "En ligne · Réponse instantanée",
    tooltip: "Besoin d'aide ?",
    placeholder: "Posez votre question…",
    welcome:
      "Bonjour ! Je suis l'assistant ApazPlayer. Posez une question ou ouvrez un ticket Support pour discuter directement avec notre équipe.",
    fallback:
      "Je n'ai pas la réponse exacte à cette question — cliquez sur l'onglet « Ticket Support » juste au-dessus pour écrire directement au créateur d'ApazPlayer !",
    tabAssistant: "Assistant",
    tabSupport: "Ticket Support",
    newTicketBtn: "Nouveau ticket / Signaler un bug",
    myTickets: "Mes tickets",
    emailPh: "Votre adresse e-mail *",
    macPh: "Adresse MAC (optionnel, ex. A4:7F:…)",
    subjectPh: "Objet (ex. Problème d'activation…)*",
    msgPh: "Décrivez votre problème, bug ou suggestion… *",
    sendTicket: "Envoyer au support",
    sending: "Envoi en cours…",
    replyPh: "Répondre au support…",
    ticketCreatedNotice:
      "Votre demande est bien enregistrée ! Un e-mail de confirmation vient de vous être envoyé. Notre équipe vous répondra très rapidement ici et par e-mail.",
    chips: [
      { label: "Essai gratuit 14j", query: "essai gratuit 14 jours" },
      { label: "Tarifs 1 An / À Vie", query: "prix tarifs paiement" },
      { label: "Activer (MAC & QR)", query: "comment activer mac qr code" },
      { label: "Ajouter playlist M3U", query: "ajouter playlist m3u xtream" },
      { label: "Chaînes incluses ?", query: "est-ce que vous fournissez des chaines iptv" },
      { label: "Devenir Revendeur", query: "revendeur b2b credits" },
    ],
  },
  en: {
    title: "ApazPlayer Assistant",
    online: "Online · Instant reply",
    tooltip: "Need help?",
    placeholder: "Ask your question…",
    welcome:
      "Hi! I'm the ApazPlayer assistant. Ask a question or switch to Support Ticket to chat directly with our team.",
    fallback:
      "I don't have the exact answer for that — switch to the “Support Ticket” tab above to message the ApazPlayer team directly!",
    tabAssistant: "Assistant",
    tabSupport: "Support Ticket",
    newTicketBtn: "New ticket / Report a bug",
    myTickets: "My tickets",
    emailPh: "Your email address *",
    macPh: "MAC address (optional, e.g. A4:7F:…)",
    subjectPh: "Subject (e.g. Activation issue…)*",
    msgPh: "Describe your issue, bug or feedback… *",
    sendTicket: "Send to support",
    sending: "Sending…",
    replyPh: "Reply to support…",
    ticketCreatedNotice:
      "Your request has been received! A confirmation email has just been sent to you. Our team will reply shortly right here and by email.",
    chips: [
      { label: "14-day free trial", query: "free trial 14 days" },
      { label: "Pricing (1Y / Lifetime)", query: "price cost payment stripe" },
      { label: "Activate (MAC & QR)", query: "how to activate mac qr code" },
      { label: "Add M3U / Xtream", query: "add playlist m3u xtream" },
      { label: "Channels included?", query: "do you provide channels iptv" },
      { label: "Become a Reseller", query: "reseller b2b credits" },
    ],
  },
  es: {
    title: "Asistente ApazPlayer",
    online: "En línea · Respuesta instantánea",
    tooltip: "¿Necesitas ayuda?",
    placeholder: "Escribe tu pregunta…",
    welcome:
      "¡Hola! Soy el asistente de ApazPlayer. Haz una pregunta o abre un Ticket de Soporte para hablar con nuestro equipo.",
    fallback:
      "Para una ayuda personalizada, abre la pestaña « Ticket Soporte » arriba y escríbenos directamente.",
    tabAssistant: "Asistente",
    tabSupport: "Ticket Soporte",
    newTicketBtn: "Nuevo ticket / Reportar bug",
    myTickets: "Mis tickets",
    emailPh: "Tu correo electrónico *",
    macPh: "Dirección MAC (opcional)",
    subjectPh: "Asunto *",
    msgPh: "Describe tu problema o sugerencia… *",
    sendTicket: "Enviar al soporte",
    sending: "Enviando…",
    replyPh: "Responder al soporte…",
    ticketCreatedNotice:
      "¡Tu solicitud ha sido registrada! Acabamos de enviarte un correo de confirmación. Nuestro equipo te responderá muy pronto aquí y por correo.",
    chips: [
      { label: "Prueba gratis 14d", query: "prueba gratis 14 dias" },
      { label: "Precios (1 Año / Vitalicio)", query: "precio tarifas pago" },
      { label: "Activar (MAC y QR)", query: "como activar mac qr" },
      { label: "Añadir lista M3U", query: "playlist m3u xtream" },
      { label: "¿Incluye canales?", query: "incluye canales iptv" },
      { label: "Ser Revendedor", query: "revendedor creditos b2b" },
    ],
  },
  pt: {
    title: "Assistente ApazPlayer",
    online: "Online · Resposta instantânea",
    tooltip: "Precisa de ajuda?",
    placeholder: "Digite sua pergunta…",
    welcome:
      "Olá! Sou o assistente do ApazPlayer. Tire suas dúvidas ou abra um Ticket de Suporte para falar com nossa equipe.",
    fallback:
      "Para atendimento personalizado, clique na aba « Ticket Suporte » acima e fale diretamente conosco.",
    tabAssistant: "Assistente",
    tabSupport: "Ticket Suporte",
    newTicketBtn: "Novo ticket / Relatar bug",
    myTickets: "Meus tickets",
    emailPh: "Seu e-mail *",
    macPh: "Endereço MAC (opcional)",
    subjectPh: "Assunto *",
    msgPh: "Descreva seu problema ou sugestão… *",
    sendTicket: "Enviar ao suporte",
    sending: "Enviando…",
    replyPh: "Responder ao suporte…",
    ticketCreatedNotice:
      "Sua solicitação foi registrada! Enviamos um e-mail de confirmação para você. Nossa equipe responderá em breve por aqui e por e-mail.",
    chips: [
      { label: "Teste grátis 14d", query: "teste gratis 14 dias" },
      { label: "Preços (1 Ano / Vitalício)", query: "preco pagamento stripe" },
      { label: "Ativar (MAC e QR)", query: "ativar mac qr code" },
      { label: "Adicionar playlist M3U", query: "playlist m3u xtream" },
      { label: "Inclui canais?", query: "fornece canais iptv" },
      { label: "Ser Revendedor", query: "revendedor creditos b2b" },
    ],
  },
  ar: {
    title: "مساعد ApazPlayer",
    online: "متصل · رد فوري",
    tooltip: "هل تحتاج مساعدة؟",
    placeholder: "اكتب سؤالك هنا…",
    welcome:
      "مرحباً! أنا مساعد ApazPlayer. اطرح سؤالك أو افتح تذكرة دعم للتواصل مباشرة مع فريقنا.",
    fallback:
      "لمساعدة مخصصة، اضغط على تبويب « تذكرة دعم » بالأعلى للتواصل مباشرة مع فريق ApazPlayer.",
    tabAssistant: "المساعد",
    tabSupport: "تذكرة دعم",
    newTicketBtn: "تذكرة جديدة / الإبلاغ عن خطأ",
    myTickets: "تذاكري",
    emailPh: "بريدك الإلكتروني *",
    macPh: "عنوان MAC (اختياري)",
    subjectPh: "الموضوع *",
    msgPh: "اشرح مشكلتك أو اقتراحك… *",
    sendTicket: "إرسال للدعم",
    sending: "جاري الإرسال…",
    replyPh: "الرد على الدعم…",
    ticketCreatedNotice:
      "تم تسجيل طلبك بنجاح! تم إرسال بريد تأكيد إلى بريدك الإلكتروني. سيرد فريقنا عليك قريباً هنا وعبر البريد.",
    chips: [
      { label: "تجربة 14 يوماً", query: "تجربة مجانية 14" },
      { label: "الأسعار والدفع", query: "سعر دفع مدى الحياة" },
      { label: "تفعيل MAC و QR", query: "تفعيل mac qr" },
      { label: "إضافة قائمة M3U", query: "قائمة m3u xtream" },
      { label: "هل توجد قنوات؟", query: "قنوات iptv محتوى" },
      { label: "برنامج الموزعين", query: "موزع رصيد b2b" },
    ],
  },
};

const QA_BANK: QaItem[] = [
  {
    keywords: [
      "chaine",
      "chaîne",
      "abonnement iptv",
      "iptv",
      "contenu",
      "film",
      "serie",
      "channel",
      "content",
      "canal",
      "canales",
      "canais",
      "قنوات",
      "محتوى",
      "fournit",
      "provide",
      "incluye",
      "fornece",
    ],
    reply: {
      fr: "ApazPlayer est exclusivement un lecteur multimédia logiciel : nous ne fournissons, n'hébergeons et ne vendons aucune chaîne TV ni abonnement IPTV. L'activation débloque uniquement l'application, dans laquelle vous ajoutez librement vos propres playlists M3U ou comptes Xtream.",
      en: "ApazPlayer is strictly a software media player: we do not provide, host or sell any TV channels or IPTV subscriptions. Activation only unlocks the app, where you freely add your own M3U playlists or Xtream accounts.",
      es: "ApazPlayer es exclusivamente un reproductor multimedia: no proporcionamos, alojamos ni vendemos canales de TV ni suscripciones IPTV. La activación solo desbloquea la app para que añadas tus propias listas M3U o cuentas Xtream.",
      pt: "O ApazPlayer é exclusivamente um reprodutor multimídia: não fornecemos, hospedamos nem vendemos canais de TV ou assinaturas IPTV. A ativação apenas desbloqueia o app para você adicionar suas próprias playlists M3U ou contas Xtream.",
      ar: "ApazPlayer هو مشغل وسائط برمجي فقط: لا نوفر ولا نستضيف ولا نبيع أي قنوات تلفزيونية أو اشتراكات IPTV. التفعيل يفتح التطبيق فقط لتضيف قوائم M3U أو حسابات Xtream الخاصة بك بحرية.",
    },
  },
  {
    keywords: ["essai", "gratuit", "14", "30", "jours", "trial", "free", "prueba", "teste", "تجربة", "مجان"],
    reply: {
      fr: "Vous bénéficiez automatiquement de 14 jours d'essai gratuit dès la première ouverture d'ApazPlayer, sans aucune carte bancaire. Vous pouvez activer votre licence dès le 1er jour ou à la fin de l'essai.",
      en: "You automatically get a 14-day free trial from the first time you open ApazPlayer, with no credit card required. You can activate your license on day 1 or at the end of the trial.",
      es: "Disfrutas automáticamente de 14 días de prueba gratis desde la primera vez que abres ApazPlayer, sin tarjeta bancaria. Puedes activar tu licencia el primer día o al final de la prueba.",
      pt: "Você ganha automaticamente 14 dias de teste grátis na primeira abertura do ApazPlayer, sem cartão de crédito. Pode ativar sua licença no 1º dia ou no fim do teste.",
      ar: "تحصل تلقائياً على تجربة مجانية لمدة 14 يوماً منذ أول فتح لـ ApazPlayer بدون بطاقة بنكية. يمكنك تفعيل رخصتك في اليوم الأول أو عند انتهاء التجربة.",
    },
  },
  {
    keywords: [
      "prix",
      "tarif",
      "cout",
      "coût",
      "combien",
      "paiement",
      "payer",
      "stripe",
      "paypal",
      "carte",
      "vie",
      "an",
      "price",
      "cost",
      "pay",
      "lifetime",
      "precio",
      "pago",
      "preco",
      "pagamento",
      "سعر",
      "دفع",
      "مدى الحياة",
    ],
    reply: {
      fr: "Nos licences sont en paiement unique (aucun abonnement mensuel, aucun prélèvement caché) :\n• Licence 1 An : 5,99 €\n• Licence À Vie : 9,99 € (recommandée, toutes mises à jour incluses)\nLe paiement par carte est 100 % sécurisé via Stripe, et votre écran se débloque instantanément.",
      en: "Our licenses are one-time payments (no monthly subscription, no hidden renewals):\n• 1-Year License: €5.99\n• Lifetime License: €9.99 (recommended, all updates included)\nCard payment is 100% secured by Stripe and unlocks your device instantly.",
      es: "Nuestras licencias son de pago único (sin suscripción mensual ni cobros ocultos):\n• Licencia 1 Año: 5,99 €\n• Licencia De Por Vida: 9,99 € (recomendada, actualizaciones incluidas)\nEl pago con tarjeta es 100 % seguro con Stripe y desbloquea tu pantalla al instante.",
      pt: "Nossas licenças têm pagamento único (sem assinatura mensal nem cobranças ocultas):\n• Licença 1 Ano: 5,99 €\n• Licença Vitalícia: 9,99 € (recomendada, atualizações incluídas)\nPagamento 100% seguro via Stripe com desbloqueio instantâneo.",
      ar: "رخصنا بدفعة واحدة فقط (بدون اشتراك شهري أو تجديد تلقائي):\n• رخصة سنة واحدة: 5.99 €\n• رخصة مدى الحياة: 9.99 € (موصى بها وتشمل جميع التحديثات)\nالدفع مؤمّن بالكامل عبر Stripe ويُفعّل جهازك فوراً.",
    },
    link: {
      label: {
        fr: "Ouvrir le Portail d'activation",
        en: "Open Activation Portal",
        es: "Abrir Portal de activación",
        pt: "Abrir Portal de ativação",
        ar: "فتح بوابة التفعيل",
      },
      href: "/portal",
    },
  },
  {
    keywords: [
      "activer",
      "activation",
      "mac",
      "key",
      "qr",
      "scanner",
      "code",
      "voucher",
      "activate",
      "activar",
      "ativar",
      "تفعيل",
      "رمز",
    ],
    reply: {
      fr: "Pour activer votre appareil en 30 secondes :\n1. Ouvrez ApazPlayer sur votre TV, PS5 ou PC.\n2. Scannez le QR Code affiché à l'écran avec votre téléphone (ou saisissez votre Adresse MAC + Device Key sur le Portail Client).\n3. Choisissez 1 An (5,99 €), À Vie (9,99 €) ou entrez un code Voucher.\n4. Cliquez sur « Actualiser » dans ApazPlayer : c'est débloqué !",
      en: "Activate your device in 30 seconds:\n1. Open ApazPlayer on your TV, PS5 or PC.\n2. Scan the QR Code on screen with your phone (or enter your MAC Address + Device Key in the Client Portal).\n3. Choose 1 Year (€5.99), Lifetime (€9.99), or redeem a Voucher code.\n4. Click “Refresh” in ApazPlayer — you're unlocked!",
      es: "Activa tu dispositivo en 30 segundos:\n1. Abre ApazPlayer en tu TV, PS5 o PC.\n2. Escanea el código QR con tu teléfono (o introduce tu MAC + Device Key en el Portal Cliente).\n3. Elige 1 Año (5,99 €), De Por Vida (9,99 €) o un código Voucher.\n4. Pulsa « Actualizar » en ApazPlayer ¡y listo!",
      pt: "Ative seu dispositivo em 30 segundos:\n1. Abra o ApazPlayer na sua TV, PS5 ou PC.\n2. Escaneie o QR Code com seu celular (ou digite MAC + Device Key no Portal Cliente).\n3. Escolha 1 Ano (5,99 €), Vitalício (9,99 €) ou um código Voucher.\n4. Clique em « Atualizar » no ApazPlayer — desbloqueado!",
      ar: "فعّل جهازك في 30 ثانية:\n1. افتح ApazPlayer على التلفاز أو PS5 أو الكمبيوتر.\n2. امسح رمز QR بهاتفك (أو أدخل عنوان MAC و Device Key في بوابة العميل).\n3. اختر سنة (5.99 €) أو مدى الحياة (9.99 €) أو أدخل رمز قسيمة.\n4. اضغط « تحديث » في التطبيق وسيُفتح فوراً!",
    },
    link: {
      label: {
        fr: "Activer mon appareil",
        en: "Activate my device",
        es: "Activar mi dispositivo",
        pt: "Ativar meu dispositivo",
        ar: "تفعيل جهازي",
      },
      href: "/portal",
    },
  },
  {
    keywords: [
      "playlist",
      "m3u",
      "xtream",
      "source",
      "lien",
      "telecommande",
      "télécommande",
      "distance",
      "pin",
      "lista",
      "قائمة",
    ],
    reply: {
      fr: "Vous n'avez rien à taper à la télécommande ! Connectez-vous sur le Portail Client avec votre MAC + Device Key (ou en scannant le QR Code), puis collez votre lien M3U ou vos identifiants Xtream depuis votre téléphone. Tout est chiffré en AES-256 et synchronisé automatiquement sur votre écran.",
      en: "No need to type with your TV remote! Sign in to the Client Portal with your MAC + Device Key (or scan the QR Code), then paste your M3U link or Xtream credentials from your phone. Everything is AES-256 encrypted and synced automatically.",
      es: "¡No necesitas escribir con el mando! Entra al Portal Cliente con tu MAC + Device Key (o escanea el QR) y pega tu enlace M3U o cuenta Xtream desde tu teléfono. Todo se cifra con AES-256 y se sincroniza automáticamente.",
      pt: "Não precisa digitar no controle remoto! Entre no Portal Cliente com seu MAC + Device Key (ou escaneie o QR Code) e cole seu link M3U ou conta Xtream pelo celular. Tudo é criptografado em AES-256 e sincronizado automaticamente.",
      ar: "لا حاجة للكتابة بجهاز التحكم! سجّل الدخول إلى بوابة العميل بـ MAC و Device Key (أو امسح رمز QR)، ثم الصق رابط M3U أو بيانات Xtream من هاتفك. يتم التشفير بـ AES-256 والمزامنة تلقائياً.",
    },
    link: {
      label: {
        fr: "Gérer mes playlists",
        en: "Manage my playlists",
        es: "Gestionar mis listas",
        pt: "Gerenciar minhas playlists",
        ar: "إدارة قوائم التشغيل",
      },
      href: "/portal",
    },
  },
  {
    keywords: ["revendeur", "reseller", "b2b", "credit", "crédit", "pro", "partenaire", "revendedor", "موزع", "رصيد"],
    reply: {
      fr: "Notre Espace Revendeur B2B propose des tarifs dégressifs réservés aux professionnels avec des crédits sans date d'expiration, activation MAC en 1 clic, création de sous-revendeurs, transfert MAC et remplacement DNS en masse. Écrivez à support@apazplayer.com pour ouvrir votre compte !",
      en: "Our B2B Reseller Panel offers exclusive volume pricing for professionals with non-expiring credits, 1-click MAC activation, sub-resellers, MAC transfer and bulk DNS replacement. Email support@apazplayer.com to open your account!",
      es: "Nuestro Panel Revendedor B2B ofrece tarifas exclusivas para profesionales con créditos sin caducidad, activación MAC en 1 clic, sub-revendedores, transferencia MAC y reemplazo DNS masivo. ¡Escríbenos a support@apazplayer.com!",
      pt: "Nosso Painel Revendedor B2B oferece preços exclusivos para profissionais com créditos sem validade, ativação MAC em 1 clique, sub-revendedores, transferência MAC e troca DNS em massa. Escreva para support@apazplayer.com!",
      ar: "توفر لوحة الموزعين B2B أسعاراً تفضيلية حصرية للمحترفين مع رصيد بدون انتهاء صلاحية، تفعيل MAC بنقرة واحدة، موزعين فرعيين، نقل MAC وتغيير DNS بالجملة. راسلنا على support@apazplayer.com!",
    },
    link: {
      label: {
        fr: "Espace Revendeur",
        en: "Reseller Area",
        es: "Área Revendedor",
        pt: "Área Revendedor",
        ar: "مساحة الموزع",
      },
      href: "/reseller",
    },
  },
  {
    keywords: [
      "appareil",
      "compatible",
      "windows",
      "android",
      "tv",
      "ps5",
      "playstation",
      "samsung",
      "tizen",
      "lg",
      "webos",
      "telecharger",
      "télécharger",
      "download",
      "device",
      "dispositivo",
      "جهاز",
      "تحميل",
    ],
    reply: {
      fr: "ApazPlayer est disponible sur Windows, macOS, Android & Android TV / Google TV, PlayStation 5, Samsung Tizen et LG webOS. Vous pouvez télécharger la dernière version directement depuis notre site officiel.",
      en: "ApazPlayer is available on Windows, macOS, Android & Android TV / Google TV, PlayStation 5, Samsung Tizen and LG webOS. You can download the latest release directly from our official site.",
      es: "ApazPlayer está disponible en Windows, macOS, Android y Android TV / Google TV, PlayStation 5, Samsung Tizen y LG webOS. Puedes descargar la última versión en nuestro sitio oficial.",
      pt: "O ApazPlayer está disponível para Windows, macOS, Android e Android TV / Google TV, PlayStation 5, Samsung Tizen e LG webOS. Baixe a versão mais recente no nosso site oficial.",
      ar: "يتوفر ApazPlayer على Windows و macOS و Android / Android TV و PlayStation 5 و Samsung Tizen و LG webOS. يمكنك تحميل أحدث إصدار من موقعنا الرسمي.",
    },
    link: {
      label: {
        fr: "Télécharger ApazPlayer",
        en: "Download ApazPlayer",
        es: "Descargar ApazPlayer",
        pt: "Baixar ApazPlayer",
        ar: "تحميل ApazPlayer",
      },
      href: "https://apazplayer.com",
    },
  },
];

function normalizeQuery(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function findBestAnswer(query: string, lang: PanelLang): { text: string; link?: { label: string; href: string } } {
  const q = normalizeQuery(query);
  let bestScore = 0;
  let bestItem: QaItem | null = null;
  for (const item of QA_BANK) {
    let score = 0;
    for (const kw of item.keywords) {
      const nkw = normalizeQuery(kw);
      if (q.includes(nkw)) score += nkw.length >= 5 ? 3 : 2;
    }
    if (score > bestScore) {
      bestScore = score;
      bestItem = item;
    }
  }
  if (bestItem && bestScore > 0) {
    return {
      text: bestItem.reply[lang],
      link: bestItem.link ? { label: bestItem.link.label[lang], href: bestItem.link.href } : undefined,
    };
  }
  return { text: UI_COPY[lang].fallback };
}

function loadSavedTickets(): SavedTicketRef[] {
  try {
    const raw = localStorage.getItem(TICKETS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveTickets(list: SavedTicketRef[]) {
  try {
    localStorage.setItem(TICKETS_STORAGE_KEY, JSON.stringify(list.slice(0, 15)));
  } catch {
    // ignore storage errors
  }
}

export function SupportChatWidget() {
  const { lang } = usePanelI18n();
  const copy = UI_COPY[lang] ?? UI_COPY.fr;
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"assistant" | "support">("assistant");

  // Assistant state
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // Support ticket state
  const [savedTickets, setSavedTickets] = useState<SavedTicketRef[]>([]);
  const [supportView, setSupportView] = useState<"list" | "new" | "thread">("list");
  const [activeRef, setActiveRef] = useState<SavedTicketRef | null>(null);
  const [activeTicket, setActiveTicket] = useState<TicketDetail | null>(null);
  const [threadMsgs, setThreadMsgs] = useState<TicketMsg[]>([]);
  const [threadReply, setThreadReply] = useState("");
  const [ticketBusy, setTicketBusy] = useState(false);
  const [ticketErr, setTicketErr] = useState("");

  // New ticket form
  const [tEmail, setTEmail] = useState("");
  const [tMac, setTMac] = useState("");
  const [tPlatform, setTPlatform] = useState("windows");
  const [tCategory, setTCategory] = useState("bug");
  const [tSubject, setTSubject] = useState("");
  const [tMessage, setTMessage] = useState("");

  useEffect(() => {
    setSavedTickets(loadSavedTickets());
  }, []);

  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 0 || (prev.length === 1 && prev[0].id === "welcome")) {
        return [{ id: "welcome", from: "bot", text: copy.welcome }];
      }
      return prev;
    });
  }, [copy.welcome]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, typing, open, threadMsgs, supportView, mode]);

  function sendQuery(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, from: "user", text: trimmed }]);
    setInput("");
    setTyping(true);
    setTimeout(() => {
      const ans = findBestAnswer(trimmed, lang);
      setMessages((prev) => [
        ...prev,
        { id: `b-${Date.now()}`, from: "bot", text: ans.text, link: ans.link },
      ]);
      setTyping(false);
    }, 300);
  }

  const openThread = useCallback(async (ref: SavedTicketRef) => {
    setActiveRef(ref);
    setSupportView("thread");
    setTicketBusy(true);
    setTicketErr("");
    try {
      const res = await fetch(
        `/api/support/tickets/${encodeURIComponent(ref.code)}?token=${encodeURIComponent(ref.token)}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (res.ok) {
        setActiveTicket(data.ticket);
        setThreadMsgs(data.messages || []);
        setSavedTickets((prev) => {
          const next = prev.map((x) =>
            x.code === ref.code ? { ...x, status: data.ticket.status } : x
          );
          saveTickets(next);
          return next;
        });
      } else {
        setTicketErr(data.error || "Ticket introuvable.");
      }
    } catch {
      setTicketErr("Erreur réseau.");
    } finally {
      setTicketBusy(false);
    }
  }, []);

  async function createTicket(e: React.FormEvent) {
    e.preventDefault();
    setTicketBusy(true);
    setTicketErr("");
    try {
      const res = await fetch("/api/support/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: tEmail,
          mac_address: tMac,
          platform: tPlatform,
          category: tCategory,
          subject: tSubject,
          message: tMessage,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setTicketErr(data.error || "Impossible d'envoyer le ticket.");
        return;
      }
      const newRef: SavedTicketRef = {
        code: data.ticket_code,
        token: data.access_token,
        subject: data.ticket.subject,
        status: data.ticket.status,
      };
      const updated = [newRef, ...savedTickets];
      setSavedTickets(updated);
      saveTickets(updated);
      setActiveRef(newRef);
      setActiveTicket(data.ticket);
      setThreadMsgs(data.messages || []);
      setTSubject("");
      setTMessage("");
      setSupportView("thread");
    } catch {
      setTicketErr("Erreur réseau.");
    } finally {
      setTicketBusy(false);
    }
  }

  async function sendTicketReply(e: React.FormEvent) {
    e.preventDefault();
    if (!activeRef || !threadReply.trim()) return;
    setTicketBusy(true);
    setTicketErr("");
    try {
      const res = await fetch(`/api/support/tickets/${encodeURIComponent(activeRef.code)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: activeRef.token, body: threadReply.trim() }),
      });
      const data = await res.json();
      if (res.ok && data.message) {
        setThreadMsgs((prev) => [...prev, data.message]);
        setThreadReply("");
      } else {
        setTicketErr(data.error || "Impossible d'envoyer.");
      }
    } finally {
      setTicketBusy(false);
    }
  }

  return (
    <div
      data-no-i18n
      dir={lang === "ar" ? "rtl" : "ltr"}
      className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3"
    >
      {open && (
        <div
          role="dialog"
          aria-label={copy.title}
          className="flex h-[540px] max-h-[82vh] w-[372px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-3xl border border-[#7dede5]/30 bg-[#071124]/95 shadow-[0_30px_90px_-15px_rgba(0,0,0,0.9)] backdrop-blur-2xl"
        >
          {/* Header */}
          <div className="border-b border-white/10 bg-gradient-to-r from-[#4870f4]/25 via-[#40baff]/20 to-[#7dede5]/20 px-4 pb-3 pt-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="relative flex h-9 w-9 items-center justify-center rounded-2xl bg-[#040a18] ring-1 ring-[#7dede5]/40">
                  <img src="/apaz-bird.svg" alt="" className="h-5 w-6" />
                  <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-[#071124]" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-bold text-white">
                    {copy.title}
                    <Sparkles className="h-3.5 w-3.5 text-[#7dede5]" />
                  </div>
                  <div className="text-[11px] text-emerald-300">{copy.online}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white/8 text-[#c5d9e8] transition hover:bg-white/15 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* 2-Tab Switcher: Assistant vs Support Ticket */}
            <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-xl bg-[#040a18]/70 p-1">
              <button
                type="button"
                onClick={() => setMode("assistant")}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
                  mode === "assistant"
                    ? "bg-[#40baff]/25 text-white"
                    : "text-[#8e9bb5] hover:text-white"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                {copy.tabAssistant}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("support");
                  if (savedTickets.length === 0) setSupportView("new");
                }}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
                  mode === "support"
                    ? "bg-[#7dede5]/25 text-white"
                    : "text-[#8e9bb5] hover:text-white"
                }`}
              >
                <LifeBuoy className="h-3.5 w-3.5" />
                {copy.tabSupport}
              </button>
            </div>
          </div>

          {/* MODE 1: INSTANT ASSISTANT */}
          {mode === "assistant" && (
            <>
              <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${m.from === "user" ? "items-end" : "items-start"}`}
                  >
                    <div
                      className={`max-w-[86%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                        m.from === "user"
                          ? "bg-gradient-to-r from-[#40baff] to-[#4870f4] font-medium text-[#02101f]"
                          : "border border-white/10 bg-white/[0.06] text-[#e6f1fb]"
                      }`}
                    >
                      {m.text}
                    </div>
                    {m.link && (
                      <a
                        href={m.link.href}
                        target={m.link.href.startsWith("http") ? "_blank" : undefined}
                        rel={m.link.href.startsWith("http") ? "noopener noreferrer" : undefined}
                        className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-[#7dede5]/35 bg-[#7dede5]/12 px-3 py-1 text-[11px] font-semibold text-[#7dede5] transition hover:bg-[#7dede5]/22"
                      >
                        {m.link.label} →
                      </a>
                    )}
                  </div>
                ))}

                {typing && (
                  <div className="inline-flex items-center gap-1 rounded-2xl border border-white/10 bg-white/[0.06] px-3.5 py-2.5">
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#7dede5]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#7dede5] [animation-delay:120ms]" />
                    <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#7dede5] [animation-delay:240ms]" />
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {copy.chips.map((c) => (
                    <button
                      key={c.label}
                      type="button"
                      onClick={() => sendQuery(c.label)}
                      className="rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-[#c5d9e8] transition hover:border-[#7dede5]/45 hover:bg-[#7dede5]/12 hover:text-white"
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendQuery(input);
                }}
                className="flex items-center gap-2 border-t border-white/10 bg-[#040a18]/90 px-3 py-2.5"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={copy.placeholder}
                  className="flex-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white placeholder-[#8e9bb5] outline-none focus:border-[#7dede5]/50"
                />
                <button
                  type="submit"
                  disabled={!input.trim()}
                  aria-label="Send"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-[#7dede5] to-[#40baff] text-[#02101f] transition hover:brightness-110 disabled:opacity-40"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </>
          )}

          {/* MODE 2: SUPPORT TICKETS */}
          {mode === "support" && (
            <div className="flex flex-1 flex-col overflow-hidden">
              {supportView === "list" && (
                <div className="flex flex-1 flex-col overflow-y-auto p-4">
                  <button
                    type="button"
                    onClick={() => {
                      setTicketErr("");
                      setSupportView("new");
                    }}
                    className="btn-apaz flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs"
                  >
                    <Plus className="h-4 w-4" />
                    {copy.newTicketBtn}
                  </button>

                  <div className="mt-4 text-[11px] font-bold uppercase tracking-wider text-[#8e9bb5]">
                    {copy.myTickets} ({savedTickets.length})
                  </div>
                  <div className="mt-2 space-y-2">
                    {savedTickets.map((t) => (
                      <button
                        key={t.code}
                        type="button"
                        onClick={() => openThread(t)}
                        className="w-full rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-left transition hover:border-[#7dede5]/40 hover:bg-white/[0.08]"
                      >
                        <div className="flex items-center justify-between">
                          <span className="mac-mono text-xs font-bold text-[#7dede5]">{t.code}</span>
                          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-[#c5d9e8]">
                            {t.status}
                          </span>
                        </div>
                        <div className="mt-1 truncate text-xs font-semibold text-white">
                          {t.subject}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {supportView === "new" && (
                <form
                  onSubmit={createTicket}
                  className="flex flex-1 flex-col gap-2.5 overflow-y-auto p-4"
                >
                  {savedTickets.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSupportView("list")}
                      className="inline-flex items-center gap-1 self-start text-[11px] font-semibold text-[#7dede5] hover:underline"
                    >
                      <ArrowLeft className="h-3 w-3" /> {copy.myTickets}
                    </button>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={tCategory}
                      onChange={(e) => setTCategory(e.target.value)}
                      className="rounded-xl border border-white/10 bg-[#040a18] px-2.5 py-2 text-xs text-white outline-none"
                    >
                      <option value="bug">Bug / Problème</option>
                      <option value="activation">Activation / MAC</option>
                      <option value="payment">Paiement</option>
                      <option value="suggestion">Suggestion</option>
                      <option value="support">Autre question</option>
                    </select>
                    <select
                      value={tPlatform}
                      onChange={(e) => setTPlatform(e.target.value)}
                      className="rounded-xl border border-white/10 bg-[#040a18] px-2.5 py-2 text-xs text-white outline-none"
                    >
                      <option value="windows">Windows</option>
                      <option value="android_tv">Android / TV</option>
                      <option value="ps5">PlayStation 5</option>
                      <option value="tizen">Samsung Tizen</option>
                      <option value="webos">LG webOS</option>
                      <option value="macos">macOS</option>
                      <option value="other">Autre</option>
                    </select>
                  </div>

                  <input
                    type="email"
                    required
                    value={tEmail}
                    onChange={(e) => setTEmail(e.target.value)}
                    placeholder={copy.emailPh}
                    className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white placeholder-[#8e9bb5] outline-none focus:border-[#7dede5]/50"
                  />
                  <input
                    type="text"
                    value={tMac}
                    onChange={(e) => setTMac(e.target.value)}
                    placeholder={copy.macPh}
                    className="mac-mono rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white placeholder-[#8e9bb5] outline-none focus:border-[#7dede5]/50"
                  />
                  <input
                    type="text"
                    required
                    value={tSubject}
                    onChange={(e) => setTSubject(e.target.value)}
                    placeholder={copy.subjectPh}
                    className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white placeholder-[#8e9bb5] outline-none focus:border-[#7dede5]/50"
                  />
                  <textarea
                    required
                    rows={4}
                    value={tMessage}
                    onChange={(e) => setTMessage(e.target.value)}
                    placeholder={copy.msgPh}
                    className="resize-none rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white placeholder-[#8e9bb5] outline-none focus:border-[#7dede5]/50"
                  />

                  {ticketErr && (
                    <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-200">
                      {ticketErr}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={ticketBusy}
                    className="btn-apaz mt-auto w-full rounded-xl py-2.5 text-xs disabled:opacity-50"
                  >
                    {ticketBusy ? copy.sending : copy.sendTicket}
                  </button>
                </form>
              )}

              {supportView === "thread" && activeRef && (
                <>
                  <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.03] px-3.5 py-2">
                    <button
                      type="button"
                      onClick={() => setSupportView("list")}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#7dede5] hover:underline"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" /> {activeRef.code}
                    </button>
                    <button
                      type="button"
                      onClick={() => openThread(activeRef)}
                      className="rounded-lg bg-white/8 p-1 text-[#c5d9e8] hover:bg-white/15"
                      title="Actualiser"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div ref={scrollRef} className="flex-1 space-y-2.5 overflow-y-auto px-3.5 py-3">
                    {activeTicket && (
                      <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-[11px] text-[#c5d9e8]">
                        <strong className="text-white">{activeTicket.subject}</strong>
                      </div>
                    )}
                    {ticketErr && (
                      <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-200">
                        {ticketErr}
                      </div>
                    )}
                    {threadMsgs.map((m) => (
                      <div
                        key={m.id}
                        className={`flex flex-col ${m.sender === "user" ? "items-end" : "items-start"}`}
                      >
                        <div
                          className={`max-w-[86%] whitespace-pre-line rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                            m.sender === "user"
                              ? "bg-gradient-to-r from-[#40baff] to-[#4870f4] font-medium text-[#02101f]"
                              : "border border-[#7dede5]/30 bg-[#7dede5]/10 text-[#e6f1fb]"
                          }`}
                        >
                          {m.body}
                        </div>
                      </div>
                    ))}
                    {threadMsgs.length > 0 && !threadMsgs.some((m) => m.sender === "admin") && (
                      <div className="flex flex-col items-start">
                        <div className="max-w-[90%] rounded-2xl border border-emerald-400/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-emerald-100">
                          {copy.ticketCreatedNotice}
                        </div>
                      </div>
                    )}
                  </div>

                  <form
                    onSubmit={sendTicketReply}
                    className="flex items-center gap-2 border-t border-white/10 bg-[#040a18]/90 px-3 py-2.5"
                  >
                    <input
                      type="text"
                      value={threadReply}
                      onChange={(e) => setThreadReply(e.target.value)}
                      placeholder={copy.replyPh}
                      className="flex-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white placeholder-[#8e9bb5] outline-none focus:border-[#7dede5]/50"
                    />
                    <button
                      type="submit"
                      disabled={ticketBusy || !threadReply.trim()}
                      aria-label="Send"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-[#7dede5] to-[#40baff] text-[#02101f] transition hover:brightness-110 disabled:opacity-40"
                    >
                      <Send className="h-4 w-4" />
                    </button>
                  </form>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* Floating launcher bubble */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={copy.title}
        className="group relative flex items-center gap-2.5 rounded-full border border-[#7dede5]/45 bg-gradient-to-r from-[#c8f4ff] via-[#7dede5] to-[#40baff] px-4 py-3 text-xs font-extrabold text-[#02101f] shadow-[0_14px_40px_-8px_rgba(64,186,255,0.75)] transition hover:scale-105 active:scale-95"
      >
        <span className="relative flex h-5 w-5 items-center justify-center">
          {open ? <X className="h-5 w-5" /> : <MessageCircle className="h-5 w-5" />}
          {!open && (
            <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-[#c8f4ff]" />
          )}
        </span>
        <span className="hidden sm:inline">{copy.tooltip}</span>
      </button>
    </div>
  );
}

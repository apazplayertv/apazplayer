import type { SupabaseClient } from "@supabase/supabase-js";
import type { MailLocale } from "@/lib/mail";
import { normalizeMailLocale, resolveWelcomeLocale } from "@/lib/welcome-email";

export interface TicketReplyEmailCopy {
  subjectPrefix: string;
  badgePrefix: string;
  greeting: string;
  intro: (code: string) => string;
  outro: string;
  ctaLabel: string;
}

export interface TicketStatusEmailCopy {
  label: string;
  subjectPrefix: string;
  headline: string;
  greeting: string;
  updatedLine: (code: string, subject: string) => string;
  statusLine: (label: string) => string;
  bodyLine: string;
  ctaLabel: string;
}

export const TICKET_REPLY_COPY: Record<MailLocale, TicketReplyEmailCopy> = {
  fr: {
    subjectPrefix: "Nouvelle réponse",
    badgePrefix: "Réponse Support",
    greeting: "Bonjour,",
    intro: (c) => `Notre équipe Support ApazPlayer vient de répondre à votre ticket ${c} :`,
    outro: "Vous pouvez répondre directement à cet e-mail ou continuer la discussion sur https://panel.apazplayer.com.",
    ctaLabel: "Ouvrir ApazPlayer Panel",
  },
  en: {
    subjectPrefix: "New reply",
    badgePrefix: "Support Reply",
    greeting: "Hello,",
    intro: (c) => `Our ApazPlayer Support team has just replied to your ticket ${c}:`,
    outro: "You can reply directly to this email or continue the conversation at https://panel.apazplayer.com.",
    ctaLabel: "Open ApazPlayer Panel",
  },
  es: {
    subjectPrefix: "Nueva respuesta",
    badgePrefix: "Respuesta de Soporte",
    greeting: "Hola,",
    intro: (c) => `Nuestro equipo de Soporte ApazPlayer acaba de responder a tu ticket ${c}:`,
    outro: "Puedes responder directamente a este correo o continuar la conversación en https://panel.apazplayer.com.",
    ctaLabel: "Abrir Panel ApazPlayer",
  },
  pt: {
    subjectPrefix: "Nova resposta",
    badgePrefix: "Resposta de Suporte",
    greeting: "Olá,",
    intro: (c) => `Nossa equipe de Suporte ApazPlayer acabou de responder ao seu ticket ${c}:`,
    outro: "Você pode responder diretamente a este e-mail ou continuar a conversa em https://panel.apazplayer.com.",
    ctaLabel: "Abrir Painel ApazPlayer",
  },
  ar: {
    subjectPrefix: "رد جديد",
    badgePrefix: "رد الدعم",
    greeting: "مرحباً،",
    intro: (c) => `لقد ردّ فريق دعم ApazPlayer للتو على تذكرتك ${c}:`,
    outro: "يمكنك الرد مباشرة على هذا البريد الإلكتروني أو متابعة المحادثة عبر https://panel.apazplayer.com.",
    ctaLabel: "فتح لوحة ApazPlayer",
  },
  ja: {
    subjectPrefix: "新しい返信",
    badgePrefix: "サポート返信",
    greeting: "こんにちは。",
    intro: (c) => `ApazPlayer サポートチームがチケット ${c} に返信しました：`,
    outro: "このメールに直接返信いただくか、https://panel.apazplayer.com でやり取りを続けていただけます。",
    ctaLabel: "ApazPlayer パネルを開く",
  },
  zh: {
    subjectPrefix: "新回复",
    badgePrefix: "客服回复",
    greeting: "您好，",
    intro: (c) => `ApazPlayer 客服团队刚刚回复了您的工单 ${c}：`,
    outro: "您可以直接回复此邮件，或前往 https://panel.apazplayer.com 继续对话。",
    ctaLabel: "打开 ApazPlayer 面板",
  },
  ru: {
    subjectPrefix: "Новый ответ",
    badgePrefix: "Ответ поддержки",
    greeting: "Здравствуйте!",
    intro: (c) => `Команда поддержки ApazPlayer только что ответила на ваш тикет ${c}:`,
    outro: "Вы можете ответить прямо на это письмо или продолжить диалог на https://panel.apazplayer.com.",
    ctaLabel: "Открыть панель ApazPlayer",
  },
  de: {
    subjectPrefix: "Neue Antwort",
    badgePrefix: "Support-Antwort",
    greeting: "Hallo,",
    intro: (c) => `Unser ApazPlayer-Supportteam hat gerade auf dein Ticket ${c} geantwortet:`,
    outro: "Du kannst direkt auf diese E-Mail antworten oder das Gespräch auf https://panel.apazplayer.com fortsetzen.",
    ctaLabel: "ApazPlayer Panel öffnen",
  },
  it: {
    subjectPrefix: "Nuova risposta",
    badgePrefix: "Risposta Supporto",
    greeting: "Ciao,",
    intro: (c) => `Il nostro team di Supporto ApazPlayer ha appena risposto al tuo ticket ${c}:`,
    outro: "Puoi rispondere direttamente a questa email o continuare la conversazione su https://panel.apazplayer.com.",
    ctaLabel: "Apri ApazPlayer Panel",
  },
  nl: {
    subjectPrefix: "Nieuw antwoord",
    badgePrefix: "Supportantwoord",
    greeting: "Hallo,",
    intro: (c) => `Ons ApazPlayer-supportteam heeft zojuist gereageerd op je ticket ${c}:`,
    outro: "Je kunt direct op deze e-mail reageren of het gesprek voortzetten op https://panel.apazplayer.com.",
    ctaLabel: "Open ApazPlayer Panel",
  },
  pl: {
    subjectPrefix: "Nowa odpowiedź",
    badgePrefix: "Odpowiedź wsparcia",
    greeting: "Cześć,",
    intro: (c) => `Nasz zespół wsparcia ApazPlayer właśnie odpowiedział na Twoje zgłoszenie ${c}:`,
    outro: "Możesz odpowiedzieć bezpośrednio na tę wiadomość lub kontynuować rozmowę na https://panel.apazplayer.com.",
    ctaLabel: "Otwórz Panel ApazPlayer",
  },
  tr: {
    subjectPrefix: "Yeni yanıt",
    badgePrefix: "Destek Yanıtı",
    greeting: "Merhaba,",
    intro: (c) => `ApazPlayer Destek ekibimiz ${c} numaralı talebinize yanıt verdi:`,
    outro: "Bu e-postayı doğrudan yanıtlayabilir veya görüşmeye https://panel.apazplayer.com adresinden devam edebilirsiniz.",
    ctaLabel: "ApazPlayer Panelini Aç",
  },
};

type TicketStatusKey = "open" | "in_progress" | "resolved";

const STATUS_META: Record<MailLocale, Record<TicketStatusKey, Omit<TicketStatusEmailCopy, "greeting" | "updatedLine" | "statusLine" | "ctaLabel">>> = {
  fr: {
    open: { label: "Ouvert", subjectPrefix: "Ticket rouvert", headline: "Ticket rouvert", bodyLine: "Votre demande a été remise au statut « Ouvert » et reste suivie par notre équipe." },
    in_progress: { label: "En cours de traitement", subjectPrefix: "Prise en charge en cours", headline: "Prise en charge en cours", bodyLine: "Bonne nouvelle : votre demande est actuellement en cours de traitement par notre équipe support. Nous revenons vers vous très rapidement." },
    resolved: { label: "Résolu", subjectPrefix: "Demande résolue", headline: "Demande résolue", bodyLine: "Votre demande a été marquée comme « Résolue ». Si vous avez encore la moindre question, il vous suffit de répondre à cet e-mail ou de rouvrir votre ticket sur https://panel.apazplayer.com." },
  },
  en: {
    open: { label: "Open", subjectPrefix: "Ticket reopened", headline: "Ticket reopened", bodyLine: "Your request has been set back to \"Open\" and remains monitored by our team." },
    in_progress: { label: "In progress", subjectPrefix: "Now in progress", headline: "Now in progress", bodyLine: "Good news: your request is currently being handled by our support team. We'll get back to you very soon." },
    resolved: { label: "Resolved", subjectPrefix: "Request resolved", headline: "Request resolved", bodyLine: "Your request has been marked as \"Resolved\". If you still have any questions, simply reply to this email or reopen your ticket at https://panel.apazplayer.com." },
  },
  es: {
    open: { label: "Abierto", subjectPrefix: "Ticket reabierto", headline: "Ticket reabierto", bodyLine: "Tu solicitud ha vuelto al estado «Abierto» y sigue siendo atendida por nuestro equipo." },
    in_progress: { label: "En curso", subjectPrefix: "En tratamiento", headline: "En tratamiento", bodyLine: "Nuestro equipo de soporte está atendiendo tu solicitud. Te responderemos muy pronto." },
    resolved: { label: "Resuelto", subjectPrefix: "Solicitud resuelta", headline: "Solicitud resuelta", bodyLine: "Tu solicitud se ha marcado como «Resuelta». Si tienes cualquier duda, responde a este correo o reabre tu ticket en https://panel.apazplayer.com." },
  },
  pt: {
    open: { label: "Aberto", subjectPrefix: "Ticket reaberto", headline: "Ticket reaberto", bodyLine: "Seu pedido voltou ao status «Aberto» e continua sendo acompanhado pela nossa equipe." },
    in_progress: { label: "Em andamento", subjectPrefix: "Em atendimento", headline: "Em atendimento", bodyLine: "Nossa equipe de suporte está analisando seu pedido. Retornaremos muito em breve." },
    resolved: { label: "Resolvido", subjectPrefix: "Pedido resolvido", headline: "Pedido resolvido", bodyLine: "Seu pedido foi marcado como «Resolvido». Se ainda tiver dúvidas, basta responder a este e-mail ou reabrir seu ticket em https://panel.apazplayer.com." },
  },
  ar: {
    open: { label: "مفتوحة", subjectPrefix: "إعادة فتح التذكرة", headline: "إعادة فتح التذكرة", bodyLine: "تمت إعادة تذكرتك إلى حالة «مفتوحة» وما زالت قيد المتابعة من فريقنا." },
    in_progress: { label: "قيد المعالجة", subjectPrefix: "جارٍ المعالجة", headline: "جارٍ المعالجة", bodyLine: "خبر سار: يقوم فريق الدعم حالياً بمعالجة طلبك وسنعود إليك قريباً جداً." },
    resolved: { label: "تم الحل", subjectPrefix: "تم حل الطلب", headline: "تم حل الطلب", bodyLine: "تم تحديد طلبك كـ «تم الحل». إذا كان لديك أي سؤال آخر، يمكنك الرد على هذا البريد أو إعادة فتح التذكرة عبر https://panel.apazplayer.com." },
  },
  ja: {
    open: { label: "受付中", subjectPrefix: "チケット再開", headline: "チケット再開", bodyLine: "お問い合わせは「受付中」に戻され、担当チームが引き続き対応しています。" },
    in_progress: { label: "対応中", subjectPrefix: "対応を開始しました", headline: "対応を開始しました", bodyLine: "サポートチームが現在お問い合わせを対応中です。まもなくご連絡いたします。" },
    resolved: { label: "解決済み", subjectPrefix: "対応完了", headline: "対応完了", bodyLine: "お問い合わせは「解決済み」になりました。ご不明な点があれば、このメールに返信いただくか https://panel.apazplayer.com から再開してください。" },
  },
  zh: {
    open: { label: "已开启", subjectPrefix: "工单已重新开启", headline: "工单已重新开启", bodyLine: "您的请求已恢复为“已开启”状态，团队正在继续跟进。" },
    in_progress: { label: "处理中", subjectPrefix: "正在处理", headline: "正在处理", bodyLine: "好消息：我们的客服团队正在处理您的请求，很快会回复您。" },
    resolved: { label: "已解决", subjectPrefix: "请求已解决", headline: "请求已解决", bodyLine: "您的请求已标记为“已解决”。如仍有疑问，请直接回复此邮件或在 https://panel.apazplayer.com 重新开启工单。" },
  },
  ru: {
    open: { label: "Открыт", subjectPrefix: "Тикет открыт снова", headline: "Тикет открыт снова", bodyLine: "Ваше обращение снова в статусе «Открыт» и находится под контролем нашей команды." },
    in_progress: { label: "В работе", subjectPrefix: "Принято в работу", headline: "Принято в работу", bodyLine: "Хорошие новости: команда поддержки уже занимается вашим обращением. Скоро ответим." },
    resolved: { label: "Решён", subjectPrefix: "Запрос решён", headline: "Запрос решён", bodyLine: "Ваше обращение отмечено как «Решён». Если остались вопросы, просто ответьте на это письмо или откройте тикет снова на https://panel.apazplayer.com." },
  },
  de: {
    open: { label: "Offen", subjectPrefix: "Ticket wieder geöffnet", headline: "Ticket wieder geöffnet", bodyLine: "Deine Anfrage steht wieder auf „Offen“ und wird weiter von unserem Team betreut." },
    in_progress: { label: "In Bearbeitung", subjectPrefix: "Wird bearbeitet", headline: "Wird bearbeitet", bodyLine: "Gute Nachrichten: Dein Anliegen wird aktuell von unserem Supportteam bearbeitet. Wir melden uns sehr bald." },
    resolved: { label: "Gelöst", subjectPrefix: "Anfrage gelöst", headline: "Anfrage gelöst", bodyLine: "Deine Anfrage wurde als „Gelöst“ markiert. Bei weiteren Fragen antworte einfach auf diese E-Mail oder öffne dein Ticket auf https://panel.apazplayer.com erneut." },
  },
  it: {
    open: { label: "Aperto", subjectPrefix: "Ticket riaperto", headline: "Ticket riaperto", bodyLine: "La tua richiesta è stata riportata allo stato «Aperto» ed è seguita dal nostro team." },
    in_progress: { label: "In lavorazione", subjectPrefix: "Presa in carico", headline: "Presa in carico", bodyLine: "Il nostro team di supporto sta gestendo la tua richiesta. Ti risponderemo molto presto." },
    resolved: { label: "Risolto", subjectPrefix: "Richiesta risolta", headline: "Richiesta risolta", bodyLine: "La tua richiesta è stata contrassegnata come «Risolta». Per qualsiasi altra domanda, rispondi a questa email o riapri il ticket su https://panel.apazplayer.com." },
  },
  nl: {
    open: { label: "Open", subjectPrefix: "Ticket heropend", headline: "Ticket heropend", bodyLine: "Je verzoek staat weer op \"Open\" en wordt gevolgd door ons team." },
    in_progress: { label: "In behandeling", subjectPrefix: "In behandeling genomen", headline: "In behandeling genomen", bodyLine: "Goed nieuws: ons supportteam behandelt je verzoek momenteel. We komen snel bij je terug." },
    resolved: { label: "Opgelost", subjectPrefix: "Verzoek opgelost", headline: "Verzoek opgelost", bodyLine: "Je verzoek is gemarkeerd als \"Opgelost\". Heb je nog vragen, reageer dan op deze e-mail of heropen je ticket via https://panel.apazplayer.com." },
  },
  pl: {
    open: { label: "Otwarte", subjectPrefix: "Zgłoszenie ponownie otwarte", headline: "Zgłoszenie ponownie otwarte", bodyLine: "Twoje zgłoszenie ma ponownie status „Otwarte” i jest monitorowane przez nasz zespół." },
    in_progress: { label: "W trakcie", subjectPrefix: "W trakcie realizacji", headline: "W trakcie realizacji", bodyLine: "Dobra wiadomość: nasz zespół wsparcia zajmuje się obecnie Twoją sprawą. Wkrótce wrócimy z odpowiedzią." },
    resolved: { label: "Rozwiązane", subjectPrefix: "Sprawa rozwiązana", headline: "Sprawa rozwiązana", bodyLine: "Twoje zgłoszenie zostało oznaczone jako „Rozwiązane”. Jeśli masz kolejne pytania, odpowiedz na tę wiadomość lub otwórz je ponownie na https://panel.apazplayer.com." },
  },
  tr: {
    open: { label: "Açık", subjectPrefix: "Talep yeniden açıldı", headline: "Talep yeniden açıldı", bodyLine: "Talebiniz yeniden «Açık» durumuna alındı ve ekibimiz tarafından takip ediliyor." },
    in_progress: { label: "İşlemde", subjectPrefix: "İnceleniyor", headline: "İnceleniyor", bodyLine: "Güzel haber: destek ekibimiz şu anda talebinizle ilgileniyor. Kısa süre içinde size dönüş yapacağız." },
    resolved: { label: "Çözüldü", subjectPrefix: "Talep çözüldü", headline: "Talep çözüldü", bodyLine: "Talebiniz «Çözüldü» olarak işaretlendi. Başka sorularınız varsa bu e-postayı yanıtlayabilir veya https://panel.apazplayer.com adresinden yeniden açabilirsiniz." },
  },
};

const STATUS_TEMPLATE_LINES: Record<
  MailLocale,
  {
    updatedLine: (code: string, subject: string) => string;
    statusLine: (label: string) => string;
  }
> = {
  fr: {
    updatedLine: (c, s) => `Mise à jour de votre ticket ${c} (« ${s} ») :`,
    statusLine: (l) => `Nouveau statut : ${l}`,
  },
  en: {
    updatedLine: (c, s) => `Update on your ticket ${c} ("${s}"):`,
    statusLine: (l) => `New status: ${l}`,
  },
  es: {
    updatedLine: (c, s) => `Actualización de tu ticket ${c} («${s}»):`,
    statusLine: (l) => `Nuevo estado: ${l}`,
  },
  pt: {
    updatedLine: (c, s) => `Atualização do seu ticket ${c} («${s}»):`,
    statusLine: (l) => `Novo status: ${l}`,
  },
  ar: {
    updatedLine: (c, s) => `تحديث بخصوص تذكرتك ${c} («${s}»):`,
    statusLine: (l) => `الحالة الجديدة: ${l}`,
  },
  ja: {
    updatedLine: (c, s) => `チケット ${c}（「${s}」）の更新：`,
    statusLine: (l) => `新しいステータス：${l}`,
  },
  zh: {
    updatedLine: (c, s) => `您的工单 ${c}（「${s}」）有新进展：`,
    statusLine: (l) => `新状态：${l}`,
  },
  ru: {
    updatedLine: (c, s) => `Обновление по вашему тикету ${c} («${s}»):`,
    statusLine: (l) => `Новый статус: ${l}`,
  },
  de: {
    updatedLine: (c, s) => `Update zu deinem Ticket ${c} („${s}“):`,
    statusLine: (l) => `Neuer Status: ${l}`,
  },
  it: {
    updatedLine: (c, s) => `Aggiornamento del tuo ticket ${c} («${s}»):`,
    statusLine: (l) => `Nuovo stato: ${l}`,
  },
  nl: {
    updatedLine: (c, s) => `Update voor je ticket ${c} ("${s}"):`,
    statusLine: (l) => `Nieuwe status: ${l}`,
  },
  pl: {
    updatedLine: (c, s) => `Aktualizacja zgłoszenia ${c} („${s}”):`,
    statusLine: (l) => `Nowy status: ${l}`,
  },
  tr: {
    updatedLine: (c, s) => `${c} («${s}») numaralı talebinizle ilgili güncelleme:`,
    statusLine: (l) => `Yeni durum: ${l}`,
  },
};

export interface TicketCreatedEmailCopy {
  subject: (code: string) => string;
  badge: (code: string) => string;
  headline: string;
  body: (code: string, subject: string) => string;
  ctaLabel: string;
}

export const TICKET_CREATED_COPY: Record<MailLocale, TicketCreatedEmailCopy> = {
  fr: {
    subject: (c) => `[${c}] Nous avons bien reçu votre demande — Support ApazPlayer`,
    badge: (c) => `Ticket Support · ${c}`,
    headline: "Nous avons bien reçu votre demande",
    body: (c, s) =>
      `Bonjour,\n\nMerci de nous avoir contactés !\nVotre demande de support a bien été enregistrée sous la référence ${c} (« ${s} »).\n\nNotre équipe examine votre message et vous répondra dans les plus brefs délais.\nVous pouvez suivre la discussion directement dans la bulle Support sur https://panel.apazplayer.com ou simplement répondre à cet e-mail si vous avez un complément à ajouter.\n\nMerci pour votre confiance,`,
    ctaLabel: "Ouvrir le Portail Client",
  },
  en: {
    subject: (c) => `[${c}] We received your request — ApazPlayer Support`,
    badge: (c) => `Support Ticket · ${c}`,
    headline: "We received your request",
    body: (c, s) =>
      `Hello,\n\nThank you for contacting us!\nYour support request has been registered under reference ${c} ("${s}").\n\nOur team is reviewing your message and will reply as soon as possible.\nYou can follow the conversation in the Support bubble at https://panel.apazplayer.com or simply reply to this email to add more details.\n\nThank you for your trust,`,
    ctaLabel: "Open Customer Portal",
  },
  es: {
    subject: (c) => `[${c}] Hemos recibido tu solicitud — Soporte ApazPlayer`,
    badge: (c) => `Ticket de Soporte · ${c}`,
    headline: "Hemos recibido tu solicitud",
    body: (c, s) =>
      `Hola,\n\n¡Gracias por contactarnos!\nTu solicitud de soporte ha quedado registrada con la referencia ${c} («${s}»).\n\nNuestro equipo está revisando tu mensaje y te responderá lo antes posible.\nPuedes seguir la conversación en la burbuja de Soporte en https://panel.apazplayer.com o responder directamente a este correo si quieres añadir algún detalle.\n\nGracias por tu confianza,`,
    ctaLabel: "Abrir Portal Cliente",
  },
  pt: {
    subject: (c) => `[${c}] Recebemos seu pedido — Suporte ApazPlayer`,
    badge: (c) => `Ticket de Suporte · ${c}`,
    headline: "Recebemos seu pedido",
    body: (c, s) =>
      `Olá,\n\nObrigado por entrar em contato!\nSeu pedido de suporte foi registrado com a referência ${c} («${s}»).\n\nNossa equipe está analisando sua mensagem e responderá o mais rápido possível.\nVocê pode acompanhar a conversa no chat de Suporte em https://panel.apazplayer.com ou responder diretamente a este e-mail para adicionar detalhes.\n\nObrigado pela confiança,`,
    ctaLabel: "Abrir Portal do Cliente",
  },
  ar: {
    subject: (c) => `[${c}] تم استلام طلبك — دعم ApazPlayer`,
    badge: (c) => `تذكرة دعم · ${c}`,
    headline: "تم استلام طلبك",
    body: (c, s) =>
      `مرحباً،\n\nشكراً لتواصلك معنا!\nتم تسجيل طلب الدعم الخاص بك تحت الرقم المرجعي ${c} («${s}»).\n\nيقوم فريقنا بمراجعة رسالتك وسيرد عليك في أقرب وقت ممكن.\nيمكنك متابعة المحادثة من زر الدعم عبر https://panel.apazplayer.com أو الرد مباشرة على هذا البريد لإضافة أي تفاصيل.\n\nشكراً لثقتك،`,
    ctaLabel: "فتح بوابة العملاء",
  },
  ja: {
    subject: (c) => `[${c}] お問い合わせを受け付けました — ApazPlayer サポート`,
    badge: (c) => `サポートチケット · ${c}`,
    headline: "お問い合わせを受け付けました",
    body: (c, s) =>
      `こんにちは。\n\nお問い合わせいただきありがとうございます。\nサポートのご依頼を管理番号 ${c}（「${s}」）で受け付けました。\n\n担当チームが確認のうえ、できる限り早くご返信いたします。\nhttps://panel.apazplayer.com のサポートチャットから進捗をご確認いただくか、このメールに直接返信して補足をお送りいただけます。\n\nよろしくお願いいたします。`,
    ctaLabel: "カスタマーポータルを開く",
  },
  zh: {
    subject: (c) => `[${c}] 我们已收到您的请求 — ApazPlayer 客服`,
    badge: (c) => `客服工单 · ${c}`,
    headline: "我们已收到您的请求",
    body: (c, s) =>
      `您好，\n\n感谢您联系我们！\n您的客服请求已登记，编号为 ${c}（「${s}」）。\n\n我们的团队正在查看您的留言，并会尽快回复。\n您可以在 https://panel.apazplayer.com 的客服窗口跟进进度，或直接回复此邮件补充信息。\n\n感谢您的信任，`,
    ctaLabel: "打开客户门户",
  },
  ru: {
    subject: (c) => `[${c}] Мы получили ваш запрос — Поддержка ApazPlayer`,
    badge: (c) => `Тикет поддержки · ${c}`,
    headline: "Мы получили ваш запрос",
    body: (c, s) =>
      `Здравствуйте!\n\nСпасибо, что обратились к нам!\nВаш запрос зарегистрирован под номером ${c} («${s}»).\n\nНаша команда изучает ваше сообщение и ответит в ближайшее время.\nВы можете следить за диалогом в чате поддержки на https://panel.apazplayer.com или просто ответить на это письмо, если хотите добавить детали.\n\nСпасибо за доверие!`,
    ctaLabel: "Открыть портал клиента",
  },
  de: {
    subject: (c) => `[${c}] Wir haben deine Anfrage erhalten — ApazPlayer Support`,
    badge: (c) => `Support-Ticket · ${c}`,
    headline: "Wir haben deine Anfrage erhalten",
    body: (c, s) =>
      `Hallo,\n\nvielen Dank für deine Nachricht!\nDeine Support-Anfrage wurde unter der Referenz ${c} („${s}“) gespeichert.\n\nUnser Team prüft dein Anliegen und antwortet dir so schnell wie möglich.\nDu kannst die Unterhaltung im Support-Chat auf https://panel.apazplayer.com verfolgen oder einfach auf diese E-Mail antworten, um weitere Details zu ergänzen.\n\nVielen Dank für dein Vertrauen,`,
    ctaLabel: "Kundenportal öffnen",
  },
  it: {
    subject: (c) => `[${c}] Abbiamo ricevuto la tua richiesta — Supporto ApazPlayer`,
    badge: (c) => `Ticket Supporto · ${c}`,
    headline: "Abbiamo ricevuto la tua richiesta",
    body: (c, s) =>
      `Ciao,\n\ngrazie per averci contattato!\nLa tua richiesta di supporto è stata registrata con il riferimento ${c} («${s}»).\n\nIl nostro team sta esaminando il tuo messaggio e ti risponderà il prima possibile.\nPuoi seguire la conversazione nella bolla Supporto su https://panel.apazplayer.com o rispondere direttamente a questa email per aggiungere dettagli.\n\nGrazie per la fiducia,`,
    ctaLabel: "Apri Portale Clienti",
  },
  nl: {
    subject: (c) => `[${c}] We hebben je verzoek ontvangen — ApazPlayer Support`,
    badge: (c) => `Supportticket · ${c}`,
    headline: "We hebben je verzoek ontvangen",
    body: (c, s) =>
      `Hallo,\n\nbedankt voor je bericht!\nJe supportverzoek is geregistreerd onder referentie ${c} ("${s}").\n\nOns team bekijkt je bericht en reageert zo snel mogelijk.\nJe kunt het gesprek volgen via de supportknop op https://panel.apazplayer.com of direct op deze e-mail reageren om extra details toe te voegen.\n\nBedankt voor je vertrouwen,`,
    ctaLabel: "Open Klantenportaal",
  },
  pl: {
    subject: (c) => `[${c}] Otrzymaliśmy Twoje zgłoszenie — Wsparcie ApazPlayer`,
    badge: (c) => `Zgłoszenie · ${c}`,
    headline: "Otrzymaliśmy Twoje zgłoszenie",
    body: (c, s) =>
      `Cześć,\n\ndziękujemy za kontakt!\nTwoje zgłoszenie zostało zarejestrowane pod numerem ${c} („${s}”).\n\nNasz zespół analizuje wiadomość i odpowie najszybciej, jak to możliwe.\nMożesz śledzić rozmowę na https://panel.apazplayer.com lub odpowiedzieć bezpośrednio na tę wiadomość.\n\nDziękujemy za zaufanie,`,
    ctaLabel: "Otwórz Portal Klienta",
  },
  tr: {
    subject: (c) => `[${c}] Talebiniz bize ulaştı — ApazPlayer Destek`,
    badge: (c) => `Destek Talebi · ${c}`,
    headline: "Talebiniz bize ulaştı",
    body: (c, s) =>
      `Merhaba,\n\nbizimle iletişime geçtiğiniz için teşekkür ederiz!\nDestek talebiniz ${c} («${s}») referansıyla kaydedildi.\n\nEkibimiz mesajınızı inceliyor ve en kısa sürede dönüş yapacaktır.\nGörüşmeyi https://panel.apazplayer.com adresinden takip edebilir veya ek detaylar için bu e-postayı doğrudan yanıtlayabilirsiniz.\n\nGüveniniz için teşekkür ederiz,`,
    ctaLabel: "Müşteri Portalını Aç",
  },
};

export function getTicketStatusEmailCopy(locale: MailLocale, status: string): TicketStatusEmailCopy | null {
  if (status !== "open" && status !== "in_progress" && status !== "resolved") return null;
  const loc = STATUS_META[locale] ? locale : "en";
  const reply = TICKET_REPLY_COPY[loc];
  const lines = STATUS_TEMPLATE_LINES[loc];
  return {
    ...STATUS_META[loc][status],
    greeting: reply.greeting,
    updatedLine: lines.updatedLine,
    statusLine: lines.statusLine,
    ctaLabel: reply.ctaLabel,
  };
}

/**
 * Resolves the best email locale for a support ticket by checking:
 * 1) the latest vip_bonus_claims.lang for its MAC address,
 * 2) the device's country_code via resolveWelcomeLocale,
 * 3) fallback to French only if unknown.
 */
export async function resolveTicketEmailLocale(
  admin: SupabaseClient,
  macAddress?: string | null
): Promise<MailLocale> {
  const mac = String(macAddress || "").trim().toUpperCase();
  if (!mac) return "fr";
  try {
    const [claimRes, devRes] = await Promise.all([
      admin
        .from("vip_bonus_claims")
        .select("lang")
        .ilike("mac_address", mac)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
      admin
        .from("devices")
        .select("country_code")
        .ilike("mac_address", mac)
        .maybeSingle(),
    ]);
    const claimLang =
      typeof (claimRes.data as { lang?: unknown } | null)?.lang === "string"
        ? (claimRes.data as { lang: string }).lang.trim()
        : "";
    if (claimLang) {
      return normalizeMailLocale(claimLang);
    }
    const countryCode =
      typeof (devRes.data as { country_code?: unknown } | null)?.country_code === "string"
        ? (devRes.data as { country_code: string }).country_code.trim()
        : "";
    if (countryCode) {
      return resolveWelcomeLocale(countryCode);
    }
  } catch {
    // Fallback below
  }
  return "fr";
}

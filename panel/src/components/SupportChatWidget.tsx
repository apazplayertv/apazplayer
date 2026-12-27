"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowLeft, Headphones, LifeBuoy, MessageCircle, Plus, RefreshCw, Send, Sparkles, X } from "lucide-react";
import { usePanelI18n } from "@/components/PanelI18nProvider";
import { SupportHoursBanner } from "@/components/SupportHoursBanner";
import type { PanelLang } from "@/lib/i18n";
import { VIP_ASSISTANT_UI, findVipAssistantAnswer } from "@/lib/vip-assistant-qa";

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
      { label: "Chaînes incluses ?", query: "est-ce que vous fournissez des chaines" },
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
      { label: "Channels included?", query: "do you provide channels" },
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
      { label: "¿Incluye canales?", query: "incluye canales" },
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
      { label: "Inclui canais?", query: "fornece canais" },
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
      { label: "هل توجد قنوات؟", query: "قنوات محتوى" },
      { label: "برنامج الموزعين", query: "موزع رصيد b2b" },
    ],
  },
  ja: {
    title: "ApazPlayer アシスタント",
    online: "オンライン · 24時間対応",
    tooltip: "お困りですか？",
    placeholder: "質問を入力してください…",
    welcome:
      "こんにちは！ApazPlayerアシスタントです。ご質問を入力するか、上の「サポートチケット」タブからチームに直接ご連絡ください。",
    fallback:
      "個別のサポートが必要な場合は、上の「サポートチケット」タブからApazPlayerチームに直接お問い合わせください。",
    tabAssistant: "アシスタント",
    tabSupport: "サポートチケット",
    newTicketBtn: "新規チケット / 不具合を報告",
    myTickets: "マイチケット",
    emailPh: "メールアドレス *",
    macPh: "MACアドレス（任意）",
    subjectPh: "件名 *",
    msgPh: "お困りの内容やご要望をご記入ください… *",
    sendTicket: "サポートに送信",
    sending: "送信中…",
    replyPh: "サポートに返信…",
    ticketCreatedNotice:
      "お問い合わせを受け付けました！確認メールを送信しました。担当者よりこちらとメールにて迅速にご返信いたします。",
    chips: [
      { label: "14日間無料トライアル", query: "無料 トライアル 14" },
      { label: "料金・お支払い", query: "料金 価格 支払い 永久" },
      { label: "MAC・QR有効化", query: "有効化 mac qr" },
      { label: "M3Uプレイリスト追加", query: "プレイリスト m3u xtream" },
      { label: "チャンネルは含まれる？", query: "チャンネル コンテンツ" },
      { label: "販売代理店プログラム", query: "代理店 クレジット b2b" },
    ],
  },
  zh: {
    title: "ApazPlayer 智能助手",
    online: "在线 · 即时回复",
    tooltip: "需要帮助？",
    placeholder: "请输入您的问题…",
    welcome:
      "您好！我是 ApazPlayer 助手。您可以直接提问，或切换到上方的“支持工单”标签与我们的团队直接沟通。",
    fallback:
      "如需更精准的协助，请点击上方的“支持工单”标签，直接给 ApazPlayer 团队留言！",
    tabAssistant: "智能助手",
    tabSupport: "支持工单",
    newTicketBtn: "新建工单 / 反馈问题",
    myTickets: "我的工单",
    emailPh: "您的电子邮箱 *",
    macPh: "MAC 地址（可选，如 A4:7F:…）",
    subjectPh: "主题（如：激活问题…）*",
    msgPh: "请描述您的问题、Bug 或建议… *",
    sendTicket: "发送给支持团队",
    sending: "发送中…",
    replyPh: "回复支持团队…",
    ticketCreatedNotice:
      "您的请求已登记！我们已向您发送确认邮件，团队成员将很快在此处及通过邮件回复您。",
    chips: [
      { label: "14 天免费试用", query: "免费 试用 14" },
      { label: "价格与付款", query: "价格 费用 支付 终身" },
      { label: "激活 (MAC / QR)", query: "激活 mac qr 二维码" },
      { label: "添加 M3U / Xtream", query: "播放列表 m3u xtream" },
      { label: "包含电视频道吗？", query: "频道 内容" },
      { label: "成为经销商", query: "经销商 积分 b2b" },
    ],
  },
  ru: {
    title: "Ассистент ApazPlayer",
    online: "Онлайн · Мгновенный ответ",
    tooltip: "Нужна помощь?",
    placeholder: "Задайте ваш вопрос…",
    welcome:
      "Здравствуйте! Я ассистент ApazPlayer. Задайте вопрос или перейдите на вкладку «Тикет поддержки», чтобы написать нашей команде напрямую.",
    fallback:
      "У меня нет точного ответа на этот вопрос — откройте вкладку «Тикет поддержки» выше, чтобы написать команде ApazPlayer напрямую!",
    tabAssistant: "Ассистент",
    tabSupport: "Тикет поддержки",
    newTicketBtn: "Новый тикет / Сообщить об ошибке",
    myTickets: "Мои тикеты",
    emailPh: "Ваш адрес эл. почты *",
    macPh: "MAC-адрес (необязательно, напр. A4:7F:…)",
    subjectPh: "Тема (напр. Проблема с активацией…)*",
    msgPh: "Опишите проблему, ошибку или предложение… *",
    sendTicket: "Отправить в поддержку",
    sending: "Отправка…",
    replyPh: "Ответить поддержке…",
    ticketCreatedNotice:
      "Ваш запрос зарегистрирован! Мы отправили письмо с подтверждением. Наша команда скоро ответит здесь и по эл. почте.",
    chips: [
      { label: "Пробный период 14 дн.", query: "пробный бесплатно 14" },
      { label: "Цены (1 год / Навсегда)", query: "цена оплата навсегда" },
      { label: "Активация (MAC / QR)", query: "активация mac qr" },
      { label: "Добавить M3U / Xtream", query: "плейлист m3u xtream" },
      { label: "Есть ли каналы?", query: "каналы контент" },
      { label: "Стать реселлером", query: "реселлер кредиты b2b" },
    ],
  },
  de: {
    title: "ApazPlayer-Assistent",
    online: "Online · Sofortige Antwort",
    tooltip: "Brauchst du Hilfe?",
    placeholder: "Stelle deine Frage…",
    welcome:
      "Hallo! Ich bin der ApazPlayer-Assistent. Stelle eine Frage oder wechsle zu Support-Ticket, um direkt mit unserem Team zu chatten.",
    fallback:
      "Ich habe nicht die genaue Antwort darauf – wechsle zum Tab „Support Ticket“ oben, um das ApazPlayer-Team direkt zu kontaktieren!",
    tabAssistant: "Assistent",
    tabSupport: "Support Ticket",
    newTicketBtn: "Neues Ticket / Fehler melden",
    myTickets: "Meine Tickets",
    emailPh: "Deine E-Mail-Adresse *",
    macPh: "MAC-Adresse (optional, z.B. A4:7F:…)",
    subjectPh: "Betreff (z.B. Aktivierungsproblem…)*",
    msgPh: "Beschreibe dein Problem, Fehler oder Feedback… *",
    sendTicket: "An den Support senden",
    sending: "Wird gesendet…",
    replyPh: "Antwort an den Support…",
    ticketCreatedNotice:
      "Deine Anfrage wurde erhalten! Eine Bestätigungs-E-Mail wurde gerade an dich gesendet. Unser Team wird dir hier und per E-Mail in Kürze antworten.",
    chips: [
      { label: "14-tägige kostenlose Testversion", query: "kostenlose testversion 14 tage" },
      { label: "Preise (1 Jahr / Lebenslang)", query: "preis kosten zahlung stripe" },
      { label: "Aktivieren (MAC & QR)", query: "wie man mac qr code aktiviert" },
      { label: "M3U / Xtream hinzufügen", query: "playlist m3u xtream hinzufügen" },
      { label: "Sind Kanäle enthalten?", query: "bietet ihr kanäle an" },
      { label: "Werde Wiederverkäufer", query: "wiederverkäufer b2b credits" },
    ],
  },
  it: {
    title: "Assistente ApazPlayer",
    online: "Online · Risposta immediata",
    tooltip: "Hai bisogno di aiuto?",
    placeholder: "Fai la tua domanda…",
    welcome:
      "Ciao! Sono l'assistente di ApazPlayer. Fai una domanda o passa a Support Ticket per chattare direttamente con il nostro team.",
    fallback:
      "Non ho la risposta esatta a questo — passa alla scheda “Support Ticket” sopra per contattare direttamente il team di ApazPlayer!",
    tabAssistant: "Assistente",
    tabSupport: "Support Ticket",
    newTicketBtn: "Nuovo ticket / Segnala un bug",
    myTickets: "I miei ticket",
    emailPh: "Il tuo indirizzo email *",
    macPh: "Indirizzo MAC (opzionale, es. A4:7F:…)",
    subjectPh: "Oggetto (es. Problema di attivazione…)*",
    msgPh: "Descrivi il tuo problema, bug o feedback… *",
    sendTicket: "Invia al supporto",
    sending: "Invio in corso…",
    replyPh: "Rispondi al supporto…",
    ticketCreatedNotice:
      "La tua richiesta è stata ricevuta! Un'email di conferma è stata appena inviata a te. Il nostro team risponderà a breve qui e via email.",
    chips: [
      { label: "Prova gratuita di 14 giorni", query: "prova gratuita 14 giorni" },
      { label: "Prezzi (1 anno / a vita)", query: "prezzo costo pagamento stripe" },
      { label: "Attiva (MAC & QR)", query: "come attivare mac qr code" },
      { label: "Aggiungi M3U / Xtream", query: "aggiungi playlist m3u xtream" },
      { label: "Canali inclusi?", query: "fornite canali" },
      { label: "Diventa un rivenditore", query: "rivenditore b2b crediti" },
    ],
  },
  nl: {
    title: "ApazPlayer Assistent",
    online: "Online · Directe reactie",
    tooltip: "Heb je hulp nodig?",
    placeholder: "Stel je vraag…",
    welcome:
      "Hallo! Ik ben de ApazPlayer-assistent. Stel een vraag of ga naar Support Ticket om direct met ons team te chatten.",
    fallback:
      "Ik heb niet het exacte antwoord daarop – ga naar het tabblad “Support Ticket” hierboven om het ApazPlayer-team direct te berichten!",
    tabAssistant: "Assistent",
    tabSupport: "Support Ticket",
    newTicketBtn: "Nieuw ticket / Meld een bug",
    myTickets: "Mijn tickets",
    emailPh: "Je e-mailadres *",
    macPh: "MAC-adres (optioneel, bijv. A4:7F:…)",
    subjectPh: "Onderwerp (bijv. Activatieprobleem…)*",
    msgPh: "Beschrijf je probleem, bug of feedback… *",
    sendTicket: "Verstuur naar support",
    sending: "Versturen…",
    replyPh: "Antwoord aan support…",
    ticketCreatedNotice:
      "Je aanvraag is ontvangen! Een bevestigingsmail is zojuist naar je verzonden. Ons team zal hier en per e-mail binnenkort reageren.",
    chips: [
      { label: "14 dagen gratis proefperiode", query: "gratis proefperiode 14 dagen" },
      { label: "Prijzen (1 jaar / levenslang)", query: "prijs kosten betaling stripe" },
      { label: "Activeren (MAC & QR)", query: "hoe mac qr code te activeren" },
      { label: "Voeg M3U / Xtream toe", query: "voeg afspeellijst m3u xtream toe" },
      { label: "Kanalen inbegrepen?", query: "bieden jullie kanalen aan" },
      { label: "Word een wederverkoper", query: "wederverkoper b2b credits" },
    ],
  },
  pl: {
    title: "Asystent ApazPlayer",
    online: "Online · Natychmiastowa odpowiedź",
    tooltip: "Potrzebujesz pomocy?",
    placeholder: "Zadaj pytanie…",
    welcome:
      "Cześć! Jestem asystentem ApazPlayer. Zadaj pytanie lub przejdź do zakładki Zgłoszenie, aby napisać do naszego zespołu.",
    fallback:
      "Nie mam dokładnej odpowiedzi — otwórz zakładkę „Zgłoszenie” powyżej, aby napisać bezpośrednio do zespołu ApazPlayer!",
    tabAssistant: "Asystent",
    tabSupport: "Zgłoszenie",
    newTicketBtn: "Nowe zgłoszenie / Zgłoś błąd",
    myTickets: "Moje zgłoszenia",
    emailPh: "Twój e-mail *",
    macPh: "Adres MAC (opcjonalnie, np. A4:7F:…)",
    subjectPh: "Temat (np. Problem z aktywacją…)*",
    msgPh: "Opisz problem, błąd lub opinię… *",
    sendTicket: "Wyślij do wsparcia",
    sending: "Wysyłanie…",
    replyPh: "Odpowiedz wsparciu…",
    ticketCreatedNotice:
      "Twoje zgłoszenie zostało przyjęte! Wysłaliśmy potwierdzenie e-mailem. Nasz zespół wkrótce odpowie tutaj i mailowo.",
    chips: [
      { label: "14 dni za darmo", query: "darmowy okres próbny 14 dni" },
      { label: "Ceny (1 rok / dożywotnia)", query: "cena koszt płatność stripe" },
      { label: "Aktywacja (MAC i QR)", query: "jak aktywować mac kod qr" },
      { label: "Dodaj M3U / Xtream", query: "dodaj listę m3u xtream" },
      { label: "Czy są kanały?", query: "czy dostarczacie kanały" },
      { label: "Zostań partnerem", query: "reseller b2b kredyty" },
    ],
  },
  tr: {
    title: "ApazPlayer Asistanı",
    online: "Çevrimiçi · Anında yanıt",
    tooltip: "Yardıma mı ihtiyacınız var?",
    placeholder: "Sorunuzu yazın…",
    welcome:
      "Merhaba! Ben ApazPlayer asistanıyım. Soru sorabilir veya ekibimizle sohbet etmek için Destek Talebi sekmesine geçebilirsiniz.",
    fallback:
      "Bunun için kesin yanıtım yok — ApazPlayer ekibine doğrudan yazmak için yukarıdaki “Destek Talebi” sekmesine geçin!",
    tabAssistant: "Asistan",
    tabSupport: "Destek Talebi",
    newTicketBtn: "Yeni talep / Hata bildir",
    myTickets: "Taleplerim",
    emailPh: "E-posta adresiniz *",
    macPh: "MAC Adresi (isteğe bağlı, ör. A4:7F:…)",
    subjectPh: "Konu (ör. Aktivasyon sorunu…)*",
    msgPh: "Sorununuzu, hatayı veya görüşünüzü yazın… *",
    sendTicket: "Desteğe gönder",
    sending: "Gönderiliyor…",
    replyPh: "Desteğe yanıt ver…",
    ticketCreatedNotice:
      "Talebiniz alındı! Az önce onay e-postası gönderdik. Ekibimiz yakında buradan ve e-postayla yanıt verecektir.",
    chips: [
      { label: "14 gün ücretsiz deneme", query: "ücretsiz deneme 14 gün" },
      { label: "Fiyatlar (1 yıl / ömür boyu)", query: "fiyat ücret ödeme stripe" },
      { label: "Aktivasyon (MAC ve QR)", query: "mac qr kod nasıl etkinleştirilir" },
      { label: "M3U / Xtream ekle", query: "m3u xtream liste ekle" },
      { label: "Kanallar dahil mi?", query: "kanal sağlıyor musunuz" },
      { label: "Bayi olun", query: "bayi b2b kredi" },
    ],
  },
};

const QA_BANK: QaItem[] = [
  {
    keywords: [
      "chaine",
      "chaîne",
      "abonnement",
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
      "チャンネル",
      "コンテンツ",
      "频道",
      "内容",
      "电影",
      "剧集",
      "каналы",
      "канал",
      "контент",
      "подписка",
    ],
    reply: {
      fr: "ApazPlayer est exclusivement un lecteur multimédia logiciel : nous ne fournissons, n'hébergeons et ne vendons aucune chaîne TV ni aucun abonnement. L'activation débloque uniquement l'application, dans laquelle vous ajoutez librement vos propres playlists M3U ou comptes Xtream.",
      en: "ApazPlayer is strictly a software media player: we do not provide, host or sell any TV channels or subscriptions. Activation only unlocks the app, where you freely add your own M3U playlists or Xtream accounts.",
      es: "ApazPlayer es exclusivamente un reproductor multimedia: no proporcionamos, alojamos ni vendemos canales de TV ni suscripciones. La activación solo desbloquea la app para que añadas tus propias listas M3U o cuentas Xtream.",
      pt: "O ApazPlayer é exclusivamente um reprodutor multimídia: não fornecemos, hospedamos nem vendemos canais de TV ou assinaturas. A ativação apenas desbloqueia o app para você adicionar suas próprias playlists M3U ou contas Xtream.",
      ar: "ApazPlayer هو مشغل وسائط برمجي فقط: لا نوفر ولا نستضيف ولا نبيع أي قنوات تلفزيونية أو اشتراكات. التفعيل يفتح التطبيق فقط لتضيف قوائم M3U أو حسابات Xtream الخاصة بك بحرية.",
      ja: "ApazPlayerはソフトウェアメディアプレーヤー専用です。TVチャンネルやサブスクリプションの提供・ホスティング・販売は一切行っていません。ライセンス有効化はアプリのロックを解除するものであり、ご自身のM3UプレイリストやXtreamアカウントを自由に追加していただけます。",
      zh: "ApazPlayer 仅是一款软件媒体播放器：我们不提供、不托管也不销售任何电视频道或订阅。激活仅用于解锁播放器应用，您可以在其中自由添加自己的 M3U 播放列表或 Xtream 账号。",
      ru: "ApazPlayer — это исключительно программный медиаплеер: мы не предоставляем, не размещаем и не продаём телеканалы или подписки. Активация лишь разблокирует приложение, куда вы самостоятельно добавляете свои плейлисты M3U или аккаунты Xtream.",
      de: "ApazPlayer ist strikt ein Software-Mediaplayer: Wir bieten keine TV-Kanäle oder Abonnements an, hosten oder verkaufen diese. Die Aktivierung schaltet nur die App frei, in der du deine eigenen M3U-Playlists oder Xtream-Konten frei hinzufügen kannst.",
      it: "ApazPlayer è strettamente un lettore multimediale software: non forniamo, ospitiamo o vendiamo canali TV o abbonamenti. L'attivazione sblocca solo l'app, dove puoi aggiungere liberamente le tue playlist M3U o account Xtream.",
      nl: "ApazPlayer is strikt een softwaremediaplayer: we bieden geen tv-zenders of abonnementen aan, hosten of verkopen deze. Activatie ontgrendelt alleen de app, waar je vrij je eigen M3U-afspeellijsten of Xtream-accounts kunt toevoegen.",
      pl: "ApazPlayer jest wyłącznie odtwarzaczem multimedialnym: nie dostarczamy, nie hostujemy ani nie sprzedajemy kanałów TV czy subskrypcji. Aktywacja odblokowuje jedynie aplikację, do której możesz dodać własne listy M3U lub konta Xtream.",
      tr: "ApazPlayer yalnızca bir yazılım medya oynatıcısıdır: TV kanalları veya abonelik sağlamaz, barındırmaz veya satmayız. Aktivasyon yalnızca kendi M3U listelerinizi veya Xtream hesaplarınızı ekleyebileceğiniz uygulamanın kilidini açar.",
    },
  },
  {
    keywords: ["essai", "gratuit", "14", "30", "jours", "trial", "free", "prueba", "teste", "تجربة", "مجان", "無料", "トライアル", "免费", "试用", "пробный", "бесплатно"],
    reply: {
      fr: "Vous bénéficiez automatiquement de 14 jours d'essai gratuit dès la première ouverture d'ApazPlayer, sans aucune carte bancaire. Vous pouvez activer votre licence dès le 1er jour ou à la fin de l'essai.",
      en: "You automatically get a 14-day free trial from the first time you open ApazPlayer, with no credit card required. You can activate your license on day 1 or at the end of the trial.",
      es: "Disfrutas automáticamente de 14 días de prueba gratis desde la primera vez que abres ApazPlayer, sin tarjeta bancaria. Puedes activar tu licencia el primer día o al final de la prueba.",
      pt: "Você ganha automaticamente 14 dias de teste grátis na primeira abertura do ApazPlayer, sem cartão de crédito. Pode ativar sua licença no 1º dia ou no fim do teste.",
      ar: "تحصل تلقائياً على تجربة مجانية لمدة 14 يوماً منذ أول فتح لـ ApazPlayer بدون بطاقة بنكية. يمكنك تفعيل رخصتك في اليوم الأول أو عند انتهاء التجربة.",
      ja: "ApazPlayerを初めて開いた瞬間から、クレジットカード不要で14日間の無料トライアルを自動的にご利用いただけます。初日でもトライアル終了時でも、いつでもライセンスを有効化できます。",
      zh: "首次打开 ApazPlayer 即可自动享受 14 天免费试用，无需绑定银行卡。您可以在第 1 天或试用结束时随时激活许可证。",
      ru: "При первом запуске ApazPlayer вы автоматически получаете 14 дней бесплатного пробного периода без привязки карты. Активировать лицензию можно сразу или по окончании пробного периода.",
      de: "Du erhältst automatisch eine 14-tägige kostenlose Testversion ab dem ersten Mal, dass du ApazPlayer öffnest, ohne dass eine Kreditkarte erforderlich ist. Du kannst deine Lizenz am ersten Tag oder am Ende der Testphase aktivieren.",
      it: "Ottieni automaticamente una prova gratuita di 14 giorni dalla prima volta che apri ApazPlayer, senza bisogno di una carta di credito. Puoi attivare la tua licenza il primo giorno o alla fine della prova.",
      nl: "Je krijgt automatisch een gratis proefperiode van 14 dagen vanaf het eerste moment dat je ApazPlayer opent, zonder dat een creditcard vereist is. Je kunt je licentie op de eerste dag of aan het einde van de proefperiode activeren.",
      pl: "Automatycznie otrzymujesz 14-dniowy bezpłatny okres próbny od pierwszego uruchomienia ApazPlayer, bez karty płatniczej. Licencję możesz aktywować w dowolnym momencie.",
      tr: "ApazPlayer'ı ilk açtığınız andan itibaren kredi kartı gerekmeden otomatik olarak 14 günlük ücretsiz deneme kazanırsınız. Lisansınızı ilk gün veya deneme sonunda etkinleştirebilirsiniz.",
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
      "料金",
      "価格",
      "支払い",
      "永久",
      "价格",
      "费用",
      "支付",
      "付款",
      "终身",
      "цена",
      "стоимость",
      "оплата",
      "навсегда",
    ],
    reply: {
      fr: "Nos licences sont en paiement unique (aucun abonnement mensuel, aucun prélèvement caché) :\n• Licence 1 An : 5,99 €\n• Licence À Vie : 9,99 € (recommandée, toutes mises à jour incluses)\nLe paiement par carte est 100 % sécurisé via Stripe, et votre écran se débloque instantanément.",
      en: "Our licenses are one-time payments (no monthly subscription, no hidden renewals):\n• 1-Year License: €5.99\n• Lifetime License: €9.99 (recommended, all updates included)\nCard payment is 100% secured by Stripe and unlocks your device instantly.",
      es: "Nuestras licencias son de pago único (sin suscripción mensual ni cobros ocultos):\n• Licencia 1 Año: 5,99 €\n• Licencia De Por Vida: 9,99 € (recomendada, actualizaciones incluidas)\nEl pago con tarjeta es 100 % seguro con Stripe y desbloquea tu pantalla al instante.",
      pt: "Nossas licenças têm pagamento único (sem assinatura mensal nem cobranças ocultas):\n• Licença 1 Ano: 5,99 €\n• Licença Vitalícia: 9,99 € (recomendada, atualizações incluídas)\nPagamento 100% seguro via Stripe com desbloqueio instantâneo.",
      ar: "رخصنا بدفعة واحدة فقط (بدون اشتراك شهري أو تجديد تلقائي):\n• رخصة سنة واحدة: 5.99 €\n• رخصة مدى الحياة: 9.99 € (موصى بها وتشمل جميع التحديثات)\nالدفع مؤمّن بالكامل عبر Stripe ويُفعّل جهازك فوراً.",
      ja: "ライセンスはすべて買い切り決済です（月額課金・自動更新なし）：\n• 1年ライセンス：5.99 €\n• 永久ライセンス：9.99 €（おすすめ・全アップデート込み）\nStripeによる安全なカード決済で、デバイスが即座に有効化されます。",
      zh: "我们的许可证均为一次性买断（无月度订阅，无自动续费）：\n• 1 年许可证：5.99 €\n• 终身许可证：9.99 €（推荐，包含所有更新）\n通过 Stripe 进行 100% 安全的银行卡支付，付款后设备立即解锁。",
      ru: "Все наши лицензии оплачиваются один раз (без ежемесячной подписки и скрытых списаний):\n• Лицензия на 1 год: 5,99 €\n• Пожизненная лицензия: 9,99 € (рекомендуем, все обновления включены)\nОплата картой через Stripe на 100% безопасна и мгновенно разблокирует устройство.",
      de: "Unsere Lizenzen sind einmalige Zahlungen (kein monatliches Abonnement, keine versteckten Verlängerungen):\n• 1-Jahres-Lizenz: €5,99\n• Lebenslange Lizenz: €9,99 (empfohlen, alle Updates inklusive)\nDie Kartenzahlung ist zu 100 % durch Stripe gesichert und schaltet dein Gerät sofort frei.",
      it: "Le nostre licenze sono pagamenti una tantum (nessun abbonamento mensile, nessun rinnovo nascosto):\n• Licenza di 1 anno: €5,99\n• Licenza a vita: €9,99 (consigliata, tutti gli aggiornamenti inclusi)\nIl pagamento con carta è 100% sicuro tramite Stripe e sblocca il tuo dispositivo immediatamente.",
      nl: "Onze licenties zijn eenmalige betalingen (geen maandabonnement, geen verborgen verlengingen):\n• 1-Jaar Licentie: €5,99\n• Levenslange Licentie: €9,99 (aanbevolen, alle updates inbegrepen)\nBetaling per kaart is 100% beveiligd door Stripe en ontgrendelt je apparaat onmiddellijk.",
      pl: "Nasze licencje to płatność jednorazowa (bez abonamentu i ukrytych odnowień):\n• Licencja 1 rok: 5,99 €\n• Licencja dożywotnia: 9,99 € (polecana, wszystkie aktualizacje w cenie)\nPłatność kartą jest w 100% zabezpieczona przez Stripe i natychmiast odblokowuje urządzenie.",
      tr: "Lisanslarımız tek seferlik ödemedir (aylık abonelik veya gizli yenileme yok):\n• 1 Yıllık Lisans: 5,99 €\n• Ömür Boyu Lisans: 9,99 € (önerilen, tüm güncellemeler dahil)\nKart ödemesi %100 Stripe güvencesindedir ve cihazınızı anında açar.",
    },
    link: {
      label: {
        fr: "Ouvrir le Portail d'activation",
        en: "Open Activation Portal",
        es: "Abrir Portal de activación",
        pt: "Abrir Portal de ativação",
        ar: "فتح بوابة التفعيل",
        ja: "アクティベーションポータルを開く",
        zh: "打开激活门户",
        ru: "Открыть портал активации",
        de: "Aktivierungsportal öffnen",
        it: "Apri il Portale di Attivazione",
        nl: "Activatieportaal openen",
        pl: "Otwórz portal aktywacji",
        tr: "Aktivasyon portalını aç",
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
      "有効化",
      "激活",
      "二维码",
      "兑换码",
      "активация",
      "активировать",
      "код",
    ],
    reply: {
      fr: "Pour activer votre appareil en 30 secondes :\n1. Ouvrez ApazPlayer sur votre TV, PS5 ou PC.\n2. Scannez le QR Code affiché à l'écran avec votre téléphone (ou saisissez votre Adresse MAC + Device Key sur le Portail Client).\n3. Choisissez 1 An (5,99 €), À Vie (9,99 €) ou entrez un code Voucher.\n4. Cliquez sur « Actualiser » dans ApazPlayer : c'est débloqué !",
      en: "Activate your device in 30 seconds:\n1. Open ApazPlayer on your TV, PS5 or PC.\n2. Scan the QR Code on screen with your phone (or enter your MAC Address + Device Key in the Client Portal).\n3. Choose 1 Year (€5.99), Lifetime (€9.99), or redeem a Voucher code.\n4. Click “Refresh” in ApazPlayer — you're unlocked!",
      es: "Activa tu dispositivo en 30 segundos:\n1. Abre ApazPlayer en tu TV, PS5 o PC.\n2. Escanea el código QR con tu teléfono (o introduce tu MAC + Device Key en el Portal Cliente).\n3. Elige 1 Año (5,99 €), De Por Vida (9,99 €) o un código Voucher.\n4. Pulsa « Actualizar » en ApazPlayer ¡y listo!",
      pt: "Ative seu dispositivo em 30 segundos:\n1. Abra o ApazPlayer na sua TV, PS5 ou PC.\n2. Escaneie o QR Code com seu celular (ou digite MAC + Device Key no Portal Cliente).\n3. Escolha 1 Ano (5,99 €), Vitalício (9,99 €) ou um código Voucher.\n4. Clique em « Atualizar » no ApazPlayer — desbloqueado!",
      ar: "فعّل جهازك في 30 ثانية:\n1. افتح ApazPlayer على التلفاز أو PS5 أو الكمبيوتر.\n2. امسح رمز QR بهاتفك (أو أدخل عنوان MAC و Device Key في بوابة العميل).\n3. اختر سنة (5.99 €) أو مدى الحياة (9.99 €) أو أدخل رمز قسيمة.\n4. اضغط « تحديث » في التطبيق وسيُفتح فوراً!",
      ja: "30秒でデバイスを有効化できます：\n1. TV・PS5・PCでApazPlayerを開きます。\n2. 画面のQRコードをスマホでスキャン（またはクライアントポータルでMACアドレスとデバイスキーを入力）します。\n3. 1年（5.99 €）、永久（9.99 €）、またはバウチャーコードを選択します。\n4. ApazPlayerで「更新」を押すと即座に有効化されます！",
      zh: "30 秒即可激活您的设备：\n1. 在电视、PS5 或电脑上打开 ApazPlayer。\n2. 用手机扫描屏幕上的二维码（或在客户门户中输入 MAC 地址 + Device Key）。\n3. 选择 1 年（5.99 €）、终身（9.99 €）或输入预付兑换码。\n4. 在 ApazPlayer 中点击“刷新”，即刻解锁！",
      ru: "Активируйте устройство за 30 секунд:\n1. Откройте ApazPlayer на ТВ, PS5 или ПК.\n2. Отсканируйте QR-код на экране телефоном (или введите MAC-адрес и Device Key в Клиентском портале).\n3. Выберите 1 год (5,99 €), Навсегда (9,99 €) или введите ваучер.\n4. Нажмите «Обновить» в ApazPlayer — готово!",
      de: "Aktiviere dein Gerät in 30 Sekunden:\n1. Öffne ApazPlayer auf deinem TV, PS5 oder PC.\n2. Scanne den QR-Code auf dem Bildschirm mit deinem Handy (oder gib deine MAC-Adresse + Device Key im Client-Portal ein).\n3. Wähle 1 Jahr (€5,99), Lebenslang (€9,99) oder löse einen Gutschein-Code ein.\n4. Klicke auf „Aktualisieren“ in ApazPlayer — du bist freigeschaltet!",
      it: "Attiva il tuo dispositivo in 30 secondi:\n1. Apri ApazPlayer sulla tua TV, PS5 o PC.\n2. Scansiona il codice QR sullo schermo con il tuo telefono (o inserisci il tuo indirizzo MAC + Device Key nel Portale Clienti).\n3. Scegli 1 anno (€5,99), a vita (€9,99) o riscattare un codice voucher.\n4. Clicca su “Aggiorna” in ApazPlayer — sei sbloccato!",
      nl: "Activeer je apparaat in 30 seconden:\n1. Open ApazPlayer op je TV, PS5 of PC.\n2. Scan de QR-code op het scherm met je telefoon (of voer je MAC-adres + Device Key in het Klantenportaal in).\n3. Kies 1 jaar (€5,99), levenslang (€9,99) of verzilver een vouchercode.\n4. Klik op “Vernieuwen” in ApazPlayer — je bent ontgrendeld!",
      pl: "Aktywuj urządzenie w 30 sekund:\n1. Otwórz ApazPlayer na TV, PS5 lub PC.\n2. Zeskanuj kod QR telefonem (lub wpisz MAC + klucz w Portalu Klienta).\n3. Wybierz 1 rok (5,99 €), dożywotnią (9,99 €) lub użyj kodu vouchera.\n4. Kliknij „Odśwież” w ApazPlayer — gotowe!",
      tr: "Cihazınızı 30 saniyede etkinleştirin:\n1. TV, PS5 veya PC'de ApazPlayer'ı açın.\n2. Ekrandaki QR kodu telefonunuzla tarayın (veya MAC + Cihaz Anahtarını Müşteri Portalına girin).\n3. 1 yıl (5,99 €), ömür boyu (9,99 €) seçin veya kupon kodu kullanın.\n4. ApazPlayer'da “Yenile”ye tıklayın — kilidiniz açıldı!",
    },
    link: {
      label: {
        fr: "Activer mon appareil",
        en: "Activate my device",
        es: "Activar mi dispositivo",
        pt: "Ativar meu dispositivo",
        ar: "تفعيل جهازي",
        ja: "デバイスを有効化",
        zh: "激活我的设备",
        ru: "Активировать устройство",
        de: "Aktiviere mein Gerät",
        it: "Attiva il mio dispositivo",
        nl: "Activeer mijn apparaat",
        pl: "Aktywuj moje urządzenie",
        tr: "Cihazımı etkinleştir",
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
      "プレイリスト",
      "播放列表",
      "плейлист",
    ],
    reply: {
      fr: "Vous n'avez rien à taper à la télécommande ! Connectez-vous sur le Portail Client avec votre MAC + Device Key (ou en scannant le QR Code), puis collez votre lien M3U ou vos identifiants Xtream depuis votre téléphone. Tout est chiffré en AES-256 et synchronisé automatiquement sur votre écran.",
      en: "No need to type with your TV remote! Sign in to the Client Portal with your MAC + Device Key (or scan the QR Code), then paste your M3U link or Xtream credentials from your phone. Everything is AES-256 encrypted and synced automatically.",
      es: "¡No necesitas escribir con el mando! Entra al Portal Cliente con tu MAC + Device Key (o escanea el QR) y pega tu enlace M3U o cuenta Xtream desde tu teléfono. Todo se cifra con AES-256 y se sincroniza automáticamente.",
      pt: "Não precisa digitar no controle remoto! Entre no Portal Cliente com seu MAC + Device Key (ou escaneie o QR Code) e cole seu link M3U ou conta Xtream pelo celular. Tudo é criptografado em AES-256 e sincronizado automaticamente.",
      ar: "لا حاجة للكتابة بجهاز التحكم! سجّل الدخول إلى بوابة العميل بـ MAC و Device Key (أو امسح رمز QR)، ثم الصق رابط M3U أو بيانات Xtream من هاتفك. يتم التشفير بـ AES-256 والمزامنة تلقائياً.",
      ja: "リモコンでの文字入力は不要です！MACアドレスとデバイスキーでクライアントポータルにログイン（またはQRコードをスキャン）し、スマホからM3UリンクやXtream情報を貼り付けてください。すべてAES-256で暗号化され、画面に自動同期されます。",
      zh: "无需用电视遥控器逐字输入！使用 MAC 地址 + Device Key 登录客户门户（或直接扫描二维码），然后在手机上粘贴您的 M3U 链接或 Xtream 账号。所有信息均经 AES-256 加密并自动同步到您的设备。",
      ru: "Не нужно вводить ссылки с пульта ТВ! Войдите в Клиентский портал по MAC + Device Key (или отсканируйте QR-код) и вставьте ссылку M3U или данные Xtream с телефона. Всё шифруется по AES-256 и синхронизируется автоматически.",
      de: "Keine Notwendigkeit, mit deiner TV-Fernbedienung zu tippen! Melde dich im Kundenportal mit deiner MAC + Geräte-Schlüssel an (oder scanne den QR-Code), und füge dann deinen M3U-Link oder Xtream-Anmeldeinformationen von deinem Telefon ein. Alles ist AES-256 verschlüsselt und wird automatisch synchronisiert.",
      it: "Non c'è bisogno di digitare con il telecomando della TV! Accedi al Portale Clienti con il tuo MAC + Chiave Dispositivo (o scansiona il Codice QR), quindi incolla il tuo link M3U o le credenziali Xtream dal tuo telefono. Tutto è crittografato con AES-256 e sincronizzato automaticamente.",
      nl: "Geen behoefte om met je TV-afstandsbediening te typen! Meld je aan bij het Klantenportaal met je MAC + Apparaatsleutel (of scan de QR-code), en plak vervolgens je M3U-link of Xtream-inloggegevens van je telefoon. Alles is AES-256 versleuteld en wordt automatisch gesynchroniseerd.",
      pl: "Nie musisz pisać pilotem na TV! Zaloguj się do Portalu Klienta kodem MAC + kluczem (lub zeskanuj kod QR) i wklej link M3U albo dane Xtream z telefonu. Wszystko jest szyfrowane AES-256 i synchronizuje się automatycznie.",
      tr: "TV kumandasıyla yazmanıza gerek yok! MAC + Cihaz Anahtarınızla Müşteri Portalına giriş yapın (veya QR kodu tarayın) ve telefonunuzdan M3U bağlantınızı veya Xtream bilgilerinizi yapıştırın. Her şey AES-256 ile şifrelenir ve otomatik eşitlenir.",
    },
    link: {
      label: {
        fr: "Gérer mes playlists",
        en: "Manage my playlists",
        es: "Gestionar mis listas",
        pt: "Gerenciar minhas playlists",
        ar: "إدارة قوائم التشغيل",
        ja: "プレイリストを管理",
        zh: "管理我的播放列表",
        ru: "Управлять плейлистами",
        de: "Verwalte meine Wiedergabelisten",
        it: "Gestisci le mie playlist",
        nl: "Beheer mijn afspeellijsten",
        pl: "Zarządzaj moimi listami",
        tr: "Listelerimi yönet",
      },
      href: "/portal",
    },
  },
  {
    keywords: ["revendeur", "reseller", "b2b", "credit", "crédit", "pro", "partenaire", "revendedor", "موزع", "رصيد", "代理店", "クレジット", "经销商", "积分", "реселлер", "кредиты"],
    reply: {
      fr: "Notre Espace Revendeur B2B propose des tarifs dégressifs réservés aux professionnels avec des crédits sans date d'expiration, activation MAC en 1 clic, création de sous-revendeurs, transfert MAC et remplacement DNS en masse. Écrivez à support@apazplayer.com pour ouvrir votre compte !",
      en: "Our B2B Reseller Panel offers exclusive volume pricing for professionals with non-expiring credits, 1-click MAC activation, sub-resellers, MAC transfer and bulk DNS replacement. Email support@apazplayer.com to open your account!",
      es: "Nuestro Panel Revendedor B2B ofrece tarifas exclusivas para profesionales con créditos sin caducidad, activación MAC en 1 clic, sub-revendedores, transferencia MAC y reemplazo DNS masivo. ¡Escríbenos a support@apazplayer.com!",
      pt: "Nosso Painel Revendedor B2B oferece preços exclusivos para profissionais com créditos sem validade, ativação MAC em 1 clique, sub-revendedores, transferência MAC e troca DNS em massa. Escreva para support@apazplayer.com!",
      ar: "توفر لوحة الموزعين B2B أسعاراً تفضيلية حصرية للمحترفين مع رصيد بدون انتهاء صلاحية، تفعيل MAC بنقرة واحدة، موزعين فرعيين، نقل MAC وتغيير DNS بالجملة. راسلنا على support@apazplayer.com!",
      ja: "B2B販売代理店パネルでは、法人様向けのボリューム割引、有効期限なしのクレジット、ワンクリックMAC有効化、サブ代理店管理、MAC移行・一括DNS変更を提供しています。アカウント開設は support@apazplayer.com までご連絡ください！",
      zh: "我们的 B2B 经销商后台为专业合作伙伴提供阶梯优惠价：积分永久有效、一键激活 MAC、子经销商管理、MAC 转移以及批量更换 DNS。请发送邮件至 support@apazplayer.com 开通您的账户！",
      ru: "Наша B2B-панель реселлера предлагает выгодные оптовые тарифы: бессрочные кредиты, активацию MAC в 1 клик, создание субреселлеров, перенос MAC и массовую замену DNS. Напишите на support@apazplayer.com для открытия аккаунта!",
      de: "Unser B2B-Reseller-Panel bietet exklusive Mengenpreise für Fachleute mit unbefristeten Guthaben, 1-Klick-MAC-Aktivierung, Sub-Reseller, MAC-Transfer und Massen-DNS-Ersetzung. E-Mail an support@apazplayer.com, um dein Konto zu eröffnen!",
      it: "Il nostro pannello rivenditore B2B offre prezzi esclusivi per volume per professionisti con crediti non scaduti, attivazione MAC con un clic, sub-rivenditori, trasferimento MAC e sostituzione DNS in blocco. Invia un'email a support@apazplayer.com per aprire il tuo account!",
      nl: "Ons B2B-resellerpaneel biedt exclusieve volumekortingen voor professionals met niet-vervalde tegoeden, 1-klik MAC-activatie, sub-resellers, MAC-overdracht en bulk DNS-vervanging. Stuur een e-mail naar support@apazplayer.com om je account te openen!",
      pl: "Nasz panel partnerski B2B oferuje rabaty ilościowe z niewygasającymi kredytami, aktywację MAC jednym kliknięciem, sub-resellerów i masową zmianę DNS. Napisz na support@apazplayer.com, aby otworzyć konto!",
      tr: "B2B bayi panelimiz süresi dolmayan krediler, 1 tıkla MAC aktivasyonu, alt bayiler, MAC transferi ve toplu DNS değiştirme ile özel toptan fiyatlar sunar. Hesabınızı açmak için support@apazplayer.com adresine yazın!",
    },
    link: {
      label: {
        fr: "Espace Revendeur",
        en: "Reseller Area",
        es: "Área Revendedor",
        pt: "Área Revendedor",
        ar: "مساحة الموزع",
        ja: "販売代理店エリア",
        zh: "经销商专区",
        ru: "Кабинет реселлера",
        de: "Wiederverkäuferbereich",
        it: "Area Rivenditore",
        nl: "Resellergebied",
        pl: "Strefa Partnerów",
        tr: "Bayi Alanı",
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
      "デバイス",
      "対応",
      "ダウンロード",
      "设备",
      "兼容",
      "下载",
      "устройство",
      "скачать",
      "совместим",
    ],
    reply: {
      fr: "ApazPlayer est disponible sur Windows, macOS, Android & Android TV / Google TV, PlayStation 5, Samsung Tizen et LG webOS. Vous pouvez télécharger la dernière version directement depuis notre site officiel.",
      en: "ApazPlayer is available on Windows, macOS, Android & Android TV / Google TV, PlayStation 5, Samsung Tizen and LG webOS. You can download the latest release directly from our official site.",
      es: "ApazPlayer está disponible en Windows, macOS, Android y Android TV / Google TV, PlayStation 5, Samsung Tizen y LG webOS. Puedes descargar la última versión en nuestro sitio oficial.",
      pt: "O ApazPlayer está disponível para Windows, macOS, Android e Android TV / Google TV, PlayStation 5, Samsung Tizen e LG webOS. Baixe a versão mais recente no nosso site oficial.",
      ar: "يتوفر ApazPlayer على Windows و macOS و Android / Android TV و PlayStation 5 و Samsung Tizen و LG webOS. يمكنك تحميل أحدث إصدار من موقعنا الرسمي.",
      ja: "ApazPlayerはWindows、macOS、Android / Android TV / Google TV、PlayStation 5、Samsung Tizen、LG webOSに対応しています。公式サイトから最新バージョンをダウンロードできます。",
      zh: "ApazPlayer 支持 Windows、macOS、Android 与 Android TV / Google TV、PlayStation 5、Samsung Tizen 以及 LG webOS。您可以直接从官网下载最新版本。",
      ru: "ApazPlayer доступен на Windows, macOS, Android и Android TV / Google TV, PlayStation 5, Samsung Tizen и LG webOS. Вы можете скачать последнюю версию на нашем официальном сайте.",
      de: "ApazPlayer ist verfügbar auf Windows, macOS, Android & Android TV / Google TV, PlayStation 5, Samsung Tizen und LG webOS. Du kannst die neueste Version direkt von unserer offiziellen Seite herunterladen.",
      it: "ApazPlayer è disponibile su Windows, macOS, Android e Android TV / Google TV, PlayStation 5, Samsung Tizen e LG webOS. Puoi scaricare l'ultima versione direttamente dal nostro sito ufficiale.",
      nl: "ApazPlayer is beschikbaar op Windows, macOS, Android en Android TV / Google TV, PlayStation 5, Samsung Tizen en LG webOS. Je kunt de nieuwste versie rechtstreeks van onze officiële site downloaden.",
      pl: "ApazPlayer jest dostępny na Windows, macOS, Android i Android TV / Google TV, PlayStation 5, Samsung Tizen oraz LG webOS. Najnowszą wersję pobierzesz z naszej oficjalnej strony.",
      tr: "ApazPlayer; Windows, macOS, Android ve Android TV / Google TV, PlayStation 5, Samsung Tizen ve LG webOS platformlarında kullanılabilir. En son sürümü resmi sitemizden indirebilirsiniz.",
    },
    link: {
      label: {
        fr: "Télécharger ApazPlayer",
        en: "Download ApazPlayer",
        es: "Descargar ApazPlayer",
        pt: "Baixar ApazPlayer",
        ar: "تحميل ApazPlayer",
        ja: "ApazPlayer をダウンロード",
        zh: "下载 ApazPlayer",
        ru: "Скачать ApazPlayer",
        de: "Lade ApazPlayer herunter",
        it: "Scarica ApazPlayer",
        nl: "Download ApazPlayer",
        pl: "Pobierz ApazPlayer",
        tr: "ApazPlayer'ı indir",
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

const HANDOFF_COPY: Record<
  PanelLang,
  {
    title: string;
    subtitle: string;
    ctaBtn: string;
    manualLink: string;
    emailPh: string;
    macPh: string;
    confirmBtn: string;
    transferring: string;
    cancel: string;
    aiFirstHint: string;
    tryAiBtn: string;
  }
> = {
  fr: {
    title: "Transfert vers un conseiller humain",
    subtitle:
      "Votre historique sera transmis tel quel à notre équipe — vous n'aurez rien à réexpliquer.",
    ctaBtn: "Transférer cet échange à notre équipe",
    manualLink: "Problème non résolu ? Parler à un conseiller",
    emailPh: "Votre adresse e-mail *",
    macPh: "Adresse MAC (optionnel, ex. AA:BB:…)",
    confirmBtn: "Transférer en direct",
    transferring: "Transfert en cours…",
    cancel: "Continuer avec l'IA",
    aiFirstHint: "Notre assistant IA résout la plupart des soucis instantanément (et transfère automatiquement en cas de besoin).",
    tryAiBtn: "Essayer l'IA d'abord",
  },
  en: {
    title: "Transfer to human support",
    subtitle:
      "Your conversation will be sent directly to our team — no need to repeat anything.",
    ctaBtn: "Transfer this chat to our team",
    manualLink: "Still not resolved? Talk to a human agent",
    emailPh: "Your email address *",
    macPh: "MAC address (optional, e.g. AA:BB:…)",
    confirmBtn: "Transfer live now",
    transferring: "Transferring…",
    cancel: "Continue with AI",
    aiFirstHint: "Our AI assistant solves most issues instantly (and automatically hands over to our team if needed).",
    tryAiBtn: "Ask AI first",
  },
  es: {
    title: "Transferir a soporte humano",
    subtitle:
      "Tu conversación se enviará completa a nuestro equipo — sin repetir nada.",
    ctaBtn: "Transferir este chat a nuestro equipo",
    manualLink: "¿Sigue sin resolverse? Hablar con un agente",
    emailPh: "Tu correo electrónico *",
    macPh: "Dirección MAC (opcional)",
    confirmBtn: "Transferir ahora",
    transferring: "Transfiriendo…",
    cancel: "Seguir con la IA",
    aiFirstHint: "Nuestro asistente IA resuelve la mayoría de problemas al instante y transfiere al equipo si hace falta.",
    tryAiBtn: "Probar la IA primero",
  },
  pt: {
    title: "Transferir para suporte humano",
    subtitle:
      "Sua conversa será enviada completa para nossa equipe — sem precisar repetir nada.",
    ctaBtn: "Transferir este chat para nossa equipe",
    manualLink: "Ainda não resolveu? Falar com um atendente",
    emailPh: "Seu e-mail *",
    macPh: "Endereço MAC (opcional)",
    confirmBtn: "Transferir agora",
    transferring: "Transferindo…",
    cancel: "Continuar com a IA",
    aiFirstHint: "Nosso assistente IA resolve a maioria dos problemas na hora e transfere para a equipe se precisar.",
    tryAiBtn: "Tentar IA primeiro",
  },
  ar: {
    title: "التحويل إلى الدعم البشري",
    subtitle: "سيتم إرسال كامل المحادثة لفريقنا مباشرة دون الحاجة لإعادة الشرح.",
    ctaBtn: "تحويل هذه المحادثة إلى فريقنا",
    manualLink: "لم تُحل المشكلة؟ التحدث مع موظف",
    emailPh: "بريدك الإلكتروني *",
    macPh: "عنوان MAC (اختياري)",
    confirmBtn: "تحويل مباشر الآن",
    transferring: "جاري التحويل…",
    cancel: "المتابعة مع الذكاء الاصطناعي",
    aiFirstHint: "مساعدنا الذكي يحل أغلب المشاكل فوراً ويحوّلك لفريقنا تلقائياً عند الحاجة.",
    tryAiBtn: "جرّب المساعد أولاً",
  },
  ja: {
    title: "担当者へ引き継ぎ",
    subtitle: "会話履歴がそのままサポートチームに共有されるため、同じ説明を繰り返す必要はありません。",
    ctaBtn: "このチャットを担当者へ引き継ぐ",
    manualLink: "解決しませんか？担当者に相談する",
    emailPh: "メールアドレス *",
    macPh: "MACアドレス（任意・例：AA:BB:…）",
    confirmBtn: "今すぐ引き継ぐ",
    transferring: "引き継ぎ中…",
    cancel: "AIと続ける",
    aiFirstHint: "AIアシスタントが多くの問題を即座に解決し、必要に応じて自動で担当者へ引き継ぎます。",
    tryAiBtn: "まずAIに質問する",
  },
  zh: {
    title: "转接人工客服",
    subtitle: "您的聊天记录将完整发送给我们的团队，无需重复描述问题。",
    ctaBtn: "将此对话转接给客服团队",
    manualLink: "问题仍未解决？联系人工客服",
    emailPh: "您的电子邮箱 *",
    macPh: "MAC 地址（可选，如 AA:BB:…）",
    confirmBtn: "立即转接",
    transferring: "正在转接…",
    cancel: "继续与 AI 对话",
    aiFirstHint: "我们的 AI 助手可即时解决大多数问题，必要时也会自动转接给人工团队。",
    tryAiBtn: "先问问 AI",
  },
  ru: {
    title: "Перевод на специалиста",
    subtitle: "История переписки будет передана нашей команде — ничего объяснять заново не придётся.",
    ctaBtn: "Передать этот чат нашей команде",
    manualLink: "Проблема не решена? Связаться со специалистом",
    emailPh: "Ваш адрес эл. почты *",
    macPh: "MAC-адрес (необязательно, напр. AA:BB:…)",
    confirmBtn: "Передать сейчас",
    transferring: "Передача…",
    cancel: "Продолжить с ИИ",
    aiFirstHint: "Наш ИИ-ассистент мгновенно решает большинство вопросов и при необходимости переводит чат на команду.",
    tryAiBtn: "Сначала спросить ИИ",
  },
  de: {
    title: "Übertragung an den menschlichen Support",
    subtitle:
      "Deine Unterhaltung wird direkt an unser Team gesendet – du musst nichts wiederholen.",
    ctaBtn: "Dieses Gespräch an unser Team übertragen",
    manualLink: "Immer noch nicht gelöst? Sprich mit einem menschlichen Agenten",
    emailPh: "Deine E-Mail-Adresse *",
    macPh: "MAC-Adresse (optional, z.B. AA:BB:…)",
    confirmBtn: "Jetzt live übertragen",
    transferring: "Übertrage…",
    cancel: "Mit KI fortfahren",
    aiFirstHint: "Unser KI-Assistent löst die meisten Probleme sofort (und übergibt automatisch an unser Team, falls nötig).",
    tryAiBtn: "Frag zuerst die KI",
  },
  it: {
    title: "Trasferisci al supporto umano",
    subtitle:
      "La tua conversazione sarà inviata direttamente al nostro team — non è necessario ripetere nulla.",
    ctaBtn: "Trasferisci questa chat al nostro team",
    manualLink: "Ancora non risolto? Parla con un agente umano",
    emailPh: "Il tuo indirizzo email *",
    macPh: "Indirizzo MAC (opzionale, es. AA:BB:…)",
    confirmBtn: "Trasferisci ora in diretta",
    transferring: "Trasferimento in corso…",
    cancel: "Continua con l'IA",
    aiFirstHint: "Il nostro assistente IA risolve la maggior parte dei problemi istantaneamente (e passa automaticamente al nostro team se necessario).",
    tryAiBtn: "Chiedi prima all'IA",
  },
  nl: {
    title: "Overdragen aan menselijke ondersteuning",
    subtitle:
      "Je gesprek wordt rechtstreeks naar ons team gestuurd — je hoeft niets te herhalen.",
    ctaBtn: "Dit gesprek naar ons team overdragen",
    manualLink: "Nog steeds niet opgelost? Praat met een menselijke agent",
    emailPh: "Je e-mailadres *",
    macPh: "MAC-adres (optioneel, bijv. AA:BB:…)",
    confirmBtn: "Nu live overdragen",
    transferring: "Overdragen…",
    cancel: "Doorgaan met AI",
    aiFirstHint: "Onze AI-assistent lost de meeste problemen onmiddellijk op (en geeft automatisch door aan ons team indien nodig).",
    tryAiBtn: "Vraag eerst AI",
  },
  pl: {
    title: "Przekaż do zespołu wsparcia",
    subtitle: "Twoja rozmowa trafi bezpośrednio do naszego zespołu — nie musisz nic powtarzać.",
    ctaBtn: "Przekaż tę rozmowę zespołowi",
    manualLink: "Nadal nierozwiązane? Porozmawiaj z doradcą",
    emailPh: "Twój e-mail *",
    macPh: "Adres MAC (opcjonalnie, np. AA:BB:…)",
    confirmBtn: "Przekaż teraz",
    transferring: "Przekazywanie…",
    cancel: "Kontynuuj z AI",
    aiFirstHint: "Nasz asystent AI rozwiązuje większość problemów od razu (i przekazuje do zespołu w razie potrzeby).",
    tryAiBtn: "Zapytaj najpierw AI",
  },
  tr: {
    title: "Destek ekibine aktar",
    subtitle: "Sohbetiniz doğrudan ekibimize iletilir — hiçbir şeyi tekrarlamanız gerekmez.",
    ctaBtn: "Bu sohbeti ekibimize aktar",
    manualLink: "Hâlâ çözülmedi mi? Bir danışmanla görüşün",
    emailPh: "E-posta adresiniz *",
    macPh: "MAC Adresi (isteğe bağlı, ör. AA:BB:…)",
    confirmBtn: "Şimdi canlı aktar",
    transferring: "Aktarılıyor…",
    cancel: "AI ile devam et",
    aiFirstHint: "AI asistanımız çoğu sorunu anında çözer (gerekirse otomatik olarak ekibimize aktarır).",
    tryAiBtn: "Önce AI'ya sor",
  },
};

export function SupportChatWidget() {
  const pathname = usePathname();
  const isVipRoute = Boolean(pathname?.startsWith("/vip"));
  const { lang } = usePanelI18n();
  const baseCopy = UI_COPY[lang] ?? UI_COPY.fr;
  const vipCopy = VIP_ASSISTANT_UI[lang] ?? VIP_ASSISTANT_UI.fr;
  const handoff = HANDOFF_COPY[lang] ?? HANDOFF_COPY.fr;
  const copy = isVipRoute
    ? {
        ...baseCopy,
        title: vipCopy.title,
        online: vipCopy.online,
        welcome: vipCopy.welcome,
        fallback: vipCopy.fallback,
        chips: vipCopy.chips,
      }
    : baseCopy;
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"assistant" | "support">("assistant");

  // Assistant state
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // AI -> Human escalation state
  const [escalationReady, setEscalationReady] = useState(false);
  const [escalationFormOpen, setEscalationFormOpen] = useState(false);
  const [escalationCategory, setEscalationCategory] = useState("support");
  const [escalationSubject, setEscalationSubject] = useState("");
  const [escalationEmail, setEscalationEmail] = useState("");
  const [escalationMac, setEscalationMac] = useState("");
  const [escalationBusy, setEscalationBusy] = useState(false);
  const [escalationErr, setEscalationErr] = useState("");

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
  }, [messages, typing, open, threadMsgs, supportView, mode, escalationReady, escalationFormOpen]);

  const userTurnsCount = messages.filter((m) => m.from === "user").length;

  async function sendQuery(text: string) {
    const trimmed = text.trim();
    if (!trimmed || typing) return;
    const historySnapshot = messages
      .filter((m) => m.id !== "welcome")
      .slice(-10)
      .map((m) => ({
        role: m.from === "user" ? ("user" as const) : ("assistant" as const),
        content: m.text.slice(0, 750),
      }));

    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, from: "user", text: trimmed }]);
    setInput("");
    setTyping(true);

    try {
      const res = await fetch("/api/support/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed.slice(0, 600),
          lang,
          is_vip: isVipRoute,
          history: historySnapshot,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && typeof data.reply === "string" && data.reply.trim()) {
        setMessages((prev) => [
          ...prev,
          { id: `b-${Date.now()}`, from: "bot", text: data.reply.trim() },
        ]);
        if (typeof data.prefill_mac === "string" && data.prefill_mac && !escalationMac) {
          setEscalationMac(data.prefill_mac);
        }
        if (typeof data.suggested_category === "string") {
          setEscalationCategory(data.suggested_category);
        }
        if (typeof data.suggested_subject === "string" && data.suggested_subject.trim()) {
          setEscalationSubject(data.suggested_subject.trim());
        }
        if (data.should_escalate) {
          setEscalationReady(true);
        }
        setTyping(false);
        return;
      }
      if (res.status === 429 && typeof data.error === "string") {
        setMessages((prev) => [
          ...prev,
          { id: `b-${Date.now()}`, from: "bot", text: data.error },
        ]);
        setEscalationReady(true);
        setTyping(false);
        return;
      }
    } catch {
      // Offline fallback below
    }

    const ans: { text: string; link?: { label: string; href: string } } = isVipRoute
      ? findVipAssistantAnswer(trimmed, lang)
      : findBestAnswer(trimmed, lang);
    setMessages((prev) => [
      ...prev,
      { id: `b-${Date.now()}`, from: "bot", text: ans.text, link: ans.link },
    ]);
    setTyping(false);
  }

  async function submitEscalation(e: React.FormEvent) {
    e.preventDefault();
    if (!escalationEmail.trim() || escalationBusy) return;
    setEscalationBusy(true);
    setEscalationErr("");
    try {
      const convoLines = messages
        .filter((m) => m.id !== "welcome")
        .map((m) => `${m.from === "user" ? "Client" : "Assistant IA"}: ${m.text}`);
      const transcript = [
        "--- TRANSFERT AUTOMATIQUE DEPUIS L'ASSISTANT IA ---",
        `Page : ${pathname || "/"}`,
        `Langue : ${lang.toUpperCase()}`,
        "",
        ...convoLines,
      ].join("\n");

      const firstUserMsg = messages.find((m) => m.from === "user")?.text || "Demande d'assistance";
      const rawSubject = escalationSubject.trim() || firstUserMsg.slice(0, 70);
      const finalSubject = `[Escalade IA] ${rawSubject}`.slice(0, 140);

      const res = await fetch("/api/support/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: escalationEmail.trim(),
          mac_address: escalationMac.trim(),
          platform: tPlatform || "other",
          category: escalationCategory || "support",
          subject: finalSubject,
          message: transcript.slice(0, 3950),
          lang,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setEscalationErr(data.error || "Impossible de transférer la demande.");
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
      setEscalationFormOpen(false);
      setEscalationReady(false);
      setMode("support");
      setSupportView("thread");
    } catch {
      setEscalationErr("Erreur réseau.");
    } finally {
      setEscalationBusy(false);
    }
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
          lang,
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

  if (pathname?.startsWith("/admin") || pathname?.startsWith("/vip")) {
    return null;
  }

  const isRtl = lang === "ar";
  const selectCopy = {
    fr: {
      bug: "Bug / Problème",
      activation: "Activation / MAC",
      payment: "Paiement",
      suggestion: "Suggestion",
      support: "Autre question",
      other: "Autre",
      refresh: "Actualiser",
    },
    en: {
      bug: "Bug / Issue",
      activation: "Activation / MAC",
      payment: "Payment",
      suggestion: "Suggestion",
      support: "Other question",
      other: "Other",
      refresh: "Refresh",
    },
    es: {
      bug: "Error / Problema",
      activation: "Activación / MAC",
      payment: "Pago",
      suggestion: "Sugerencia",
      support: "Otra pregunta",
      other: "Otro",
      refresh: "Actualizar",
    },
    pt: {
      bug: "Bug / Problema",
      activation: "Ativação / MAC",
      payment: "Pagamento",
      suggestion: "Sugestão",
      support: "Outra pergunta",
      other: "Outro",
      refresh: "Atualizar",
    },
    ar: {
      bug: "مشكلة / خطأ",
      activation: "التفعيل / MAC",
      payment: "الدفع",
      suggestion: "اقتراح",
      support: "سؤال آخر",
      other: "أخرى",
      refresh: "تحديث",
    },
    ja: {
      bug: "不具合・トラブル",
      activation: "有効化 / MAC",
      payment: "お支払い",
      suggestion: "ご要望・提案",
      support: "その他の質問",
      other: "その他",
      refresh: "更新",
    },
    zh: {
      bug: "Bug / 故障",
      activation: "激活 / MAC",
      payment: "付款问题",
      suggestion: "功能建议",
      support: "其他问题",
      other: "其他",
      refresh: "刷新",
    },
    ru: {
      bug: "Ошибка / Проблема",
      activation: "Активация / MAC",
      payment: "Оплата",
      suggestion: "Предложение",
      support: "Другой вопрос",
      other: "Другое",
      refresh: "Обновить",
    },
    de: {
      bug: "Fehler / Problem",
      activation: "Aktivierung / MAC",
      payment: "Zahlung",
      suggestion: "Vorschlag",
      support: "Andere Frage",
      other: "Sonstiges",
      refresh: "Aktualisieren",
    },
    it: {
      bug: "Bug / Problema",
      activation: "Attivazione / MAC",
      payment: "Pagamento",
      suggestion: "Suggerimento",
      support: "Altra domanda",
      other: "Altro",
      refresh: "Aggiorna",
    },
    nl: {
      bug: "Fout / Probleem",
      activation: "Activatie / MAC",
      payment: "Betaling",
      suggestion: "Suggestie",
      support: "Andere vraag",
      other: "Overig",
      refresh: "Vernieuwen",
    },
    pl: {
      bug: "Błąd / Problem",
      activation: "Aktywacja / MAC",
      payment: "Płatność",
      suggestion: "Sugestia",
      support: "Inne pytanie",
      other: "Inne",
      refresh: "Odśwież",
    },
    tr: {
      bug: "Hata / Sorun",
      activation: "Aktivasyon / MAC",
      payment: "Ödeme",
      suggestion: "Öneri",
      support: "Diğer soru",
      other: "Diğer",
      refresh: "Yenile",
    },
  }[lang];

  return (
    <div
      data-no-i18n
      dir={isRtl ? "rtl" : "ltr"}
      className={`fixed bottom-5 z-50 flex flex-col gap-3 ${
        isRtl ? "left-5 items-start" : "right-5 items-end"
      }`}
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

            {/* 2-Tab Switcher: only show Support Ticket tab if user already has tickets or AI escalated */}
            {(savedTickets.length > 0 || escalationReady || mode === "support") && (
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
            )}
          </div>

          <SupportHoursBanner lang={lang} compact />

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

                {/* Inline AI -> Human Handoff Card */}
                {(escalationReady || escalationFormOpen) && (
                  <div className="rounded-2xl border border-[#7dede5]/40 bg-gradient-to-br from-[#40baff]/12 to-[#7dede5]/10 p-3 text-xs">
                    <div className="flex items-center gap-2 font-bold text-white">
                      <Headphones className="h-4 w-4 text-[#7dede5]" />
                      {handoff.title}
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#c5d9e8]">
                      {handoff.subtitle}
                    </p>

                    {!escalationFormOpen ? (
                      <button
                        type="button"
                        onClick={() => {
                          setEscalationErr("");
                          setEscalationFormOpen(true);
                        }}
                        className="btn-apaz mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs"
                      >
                        <Headphones className="h-3.5 w-3.5" />
                        {handoff.ctaBtn}
                      </button>
                    ) : (
                      <form onSubmit={submitEscalation} className="mt-2.5 space-y-2">
                        <input
                          type="email"
                          required
                          value={escalationEmail}
                          onChange={(e) => setEscalationEmail(e.target.value)}
                          placeholder={handoff.emailPh}
                          className="w-full rounded-xl border border-white/15 bg-[#040a18]/80 px-3 py-2 text-xs text-white placeholder-[#8e9bb5] outline-none focus:border-[#7dede5]/60"
                        />
                        <input
                          type="text"
                          value={escalationMac}
                          onChange={(e) => setEscalationMac(e.target.value)}
                          placeholder={handoff.macPh}
                          className="mac-mono w-full rounded-xl border border-white/15 bg-[#040a18]/80 px-3 py-2 text-xs text-white placeholder-[#8e9bb5] outline-none focus:border-[#7dede5]/60"
                        />
                        {escalationErr && (
                          <div className="rounded-lg border border-rose-500/35 bg-rose-500/15 px-2.5 py-1.5 text-[11px] text-rose-200">
                            {escalationErr}
                          </div>
                        )}
                        <div className="flex items-center gap-2">
                          <button
                            type="submit"
                            disabled={escalationBusy}
                            className="btn-apaz flex-1 rounded-xl py-2 text-xs disabled:opacity-50"
                          >
                            {escalationBusy ? handoff.transferring : handoff.confirmBtn}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEscalationFormOpen(false)}
                            className="rounded-xl border border-white/15 bg-white/5 px-2.5 py-2 text-[11px] text-[#c5d9e8] hover:bg-white/10"
                          >
                            {handoff.cancel}
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}

                {!escalationReady && !escalationFormOpen && userTurnsCount >= 2 && (
                  <button
                    type="button"
                    onClick={() => {
                      setEscalationErr("");
                      setEscalationReady(true);
                      setEscalationFormOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#7dede5]/30 bg-[#7dede5]/10 px-3 py-1 text-[11px] font-semibold text-[#c8f4ff] transition hover:bg-[#7dede5]/20"
                  >
                    <Headphones className="h-3 w-3 text-[#7dede5]" />
                    {handoff.manualLink}
                  </button>
                )}

                {userTurnsCount === 0 && (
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
                )}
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

                  {userTurnsCount === 0 && (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-[#7dede5]/25 bg-[#7dede5]/8 px-3 py-2 text-[11px] text-[#c8f4ff]">
                      <span className="leading-snug">{handoff.aiFirstHint}</span>
                      <button
                        type="button"
                        onClick={() => setMode("assistant")}
                        className="shrink-0 rounded-lg bg-[#7dede5]/20 px-2 py-1 text-[10px] font-bold text-white hover:bg-[#7dede5]/30"
                      >
                        {handoff.tryAiBtn}
                      </button>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={tCategory}
                      onChange={(e) => setTCategory(e.target.value)}
                      className="rounded-xl border border-white/10 bg-[#040a18] px-2.5 py-2 text-xs text-white outline-none"
                    >
                      <option value="bug">{selectCopy.bug}</option>
                      <option value="activation">{selectCopy.activation}</option>
                      <option value="payment">{selectCopy.payment}</option>
                      <option value="suggestion">{selectCopy.suggestion}</option>
                      <option value="support">{selectCopy.support}</option>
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
                      <option value="other">{selectCopy.other}</option>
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
                      title={selectCopy.refresh}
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

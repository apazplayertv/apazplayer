"use client";

import { useCallback, useEffect, useState } from "react";
import { BookOpen, CheckCircle2, ChevronDown, Clock, Gift, Loader2, Sparkles, X } from "lucide-react";
import type { PanelLang } from "@/lib/i18n";
import type { BonusState } from "@/components/VipBonusBubble";
import { getChristmasFlashSaleStatus } from "@/lib/portal-packs";

interface TrialCopy {
  kicker: string;
  title: string;
  badge: string;
  sub: string;
  highlights: string[];
  priceLabel: string;
  pricePill: string;
  noteLine: string;
  cta: string;
  pendingBadge: string;
  pendingTitle: string;
  pendingSub: string;
  activeBadge: string;
  activeTitle: string;
  activeSub: (endLabel: string) => string;
  expiredBadge: string;
  expiredTitle: string;
  expiredSub: string;
  formTitle: string;
  formSub: string;
  namePh: string;
  emailPh: string;
  phonePh: string;
  submit: string;
  cancel: string;
  sending: string;
  errGeneric: string;
  successToast: string;
  catalogueBadge: string;
  catalogueAria: string;
}

const COPY: Record<PanelLang, TrialCopy> = {
  fr: {
    kicker: "Essai sur demande",
    title: "Pass VIP 24 h d'essai",
    badge: "Gratuit",
    sub: "Testez notre accès VIP avant de choisir votre formule. Activation manuelle par notre équipe.",
    highlights: [
      "Activation manuelle sur votre appareil (7j/7)",
      "Sans carte bancaire et sans engagement",
      "Décompte de 24 h uniquement à l'activation",
      "Un seul essai par appareil · Notification ici et par e-mail",
    ],
    priceLabel: "0,00 €",
    pricePill: "Offert · 24 h",
    noteLine: "Demande transmise directement à notre équipe",
    cta: "Demander un essai 24 h",
    pendingBadge: "En attente",
    pendingTitle: "Demande envoyée",
    pendingSub: "Notre équipe a bien reçu votre demande et vous préviendra ici et par e-mail dès l'activation (le décompte de 24 h démarre à l'activation).",
    activeBadge: "Actif",
    activeTitle: "Pass VIP 24 h actif",
    activeSub: (e) => `Actif jusqu'au ${e}. Profitez-en bien !`,
    expiredBadge: "Terminé",
    expiredTitle: "Essai 24 h utilisé",
    expiredSub: "Vous avez déjà profité de votre essai sur cet appareil. Choisissez un Pass 3, 6 ou 12 mois pour continuer.",
    formTitle: "Demander votre essai 24 h",
    formSub: "Sans carte bancaire et sans engagement. Un seul essai par appareil.",
    namePh: "Votre prénom ou pseudo (optionnel)",
    emailPh: "Votre adresse e-mail *",
    phonePh: "WhatsApp / Tél. (optionnel)",
    submit: "Envoyer ma demande",
    cancel: "Annuler",
    sending: "Envoi en cours…",
    errGeneric: "Impossible d'envoyer votre demande. Réessayez.",
    successToast: "Demande envoyée !",
    catalogueBadge: "Catalogue",
    catalogueAria: "Voir le catalogue Pass VIP",
  },
  en: {
    kicker: "Trial on request",
    title: "VIP Pass 24h Trial",
    badge: "Free",
    sub: "Test our VIP access before choosing a plan. Manual activation by our team.",
    highlights: [
      "Manual activation on your device (7/7)",
      "No credit card and no commitment",
      "24h countdown starts only on activation",
      "One trial per device · Notified here & by email",
    ],
    priceLabel: "0.00 €",
    pricePill: "Free · 24h",
    noteLine: "Request sent directly to our team",
    cta: "Request a 24h trial",
    pendingBadge: "Pending",
    pendingTitle: "Request sent",
    pendingSub: "Our team received your request and will notify you here and by email once activated (the 24h countdown starts on activation).",
    activeBadge: "Active",
    activeTitle: "24h VIP Pass active",
    activeSub: (e) => `Active until ${e}. Enjoy!`,
    expiredBadge: "Ended",
    expiredTitle: "24h trial used",
    expiredSub: "You have already used your trial on this device. Choose a 3, 6 or 12-month Pass to continue.",
    formTitle: "Request your 24h trial",
    formSub: "No credit card and no commitment. One trial per device.",
    namePh: "Your first name or nickname (optional)",
    emailPh: "Your email address *",
    phonePh: "WhatsApp / Phone (optional)",
    submit: "Send my request",
    cancel: "Cancel",
    sending: "Sending…",
    errGeneric: "Unable to send your request. Please try again.",
    successToast: "Request sent!",
    catalogueBadge: "Catalog",
    catalogueAria: "View VIP Pass catalog",
  },
  es: {
    kicker: "Prueba bajo solicitud",
    title: "Pase VIP 24 h de prueba",
    badge: "Gratis",
    sub: "Prueba nuestro acceso VIP antes de elegir tu plan. Activación manual por nuestro equipo.",
    highlights: [
      "Activación manual en tu dispositivo (7/7)",
      "Sin tarjeta y sin compromiso",
      "Las 24 h empiezan solo al activar",
      "Una prueba por dispositivo · Aviso aquí y por correo",
    ],
    priceLabel: "0,00 €",
    pricePill: "Gratis · 24 h",
    noteLine: "Solicitud enviada directamente a nuestro equipo",
    cta: "Solicitar prueba 24 h",
    pendingBadge: "Pendiente",
    pendingTitle: "Solicitud enviada",
    pendingSub: "Nuestro equipo la ha recibido y te avisará aquí y por correo cuando esté activa (las 24 h empiezan al activar).",
    activeBadge: "Activo",
    activeTitle: "Pase VIP 24 h activo",
    activeSub: (e) => `Activo hasta ${e}. ¡Disfrútalo!`,
    expiredBadge: "Terminado",
    expiredTitle: "Prueba 24 h usada",
    expiredSub: "Ya usaste tu prueba en este dispositivo. Elige un Pase de 3, 6 o 12 meses para continuar.",
    formTitle: "Solicita tu prueba 24 h",
    formSub: "Sin tarjeta y sin compromiso. Una prueba por dispositivo.",
    namePh: "Tu nombre o alias (opcional)",
    emailPh: "Tu correo electrónico *",
    phonePh: "WhatsApp / Tel. (opcional)",
    submit: "Enviar solicitud",
    cancel: "Cancelar",
    sending: "Enviando…",
    errGeneric: "No se pudo enviar la solicitud. Inténtalo de nuevo.",
    successToast: "¡Solicitud enviada!",
    catalogueBadge: "Catálogo",
    catalogueAria: "Ver el catálogo Pase VIP",
  },
  pt: {
    kicker: "Teste sob pedido",
    title: "Passe VIP 24 h de teste",
    badge: "Grátis",
    sub: "Teste nosso acesso VIP antes de escolher seu plano. Ativação manual pela nossa equipe.",
    highlights: [
      "Ativação manual no seu aparelho (7/7)",
      "Sem cartão e sem compromisso",
      "Contagem de 24 h só na ativação",
      "Um teste por aparelho · Aviso aqui e por e-mail",
    ],
    priceLabel: "0,00 €",
    pricePill: "Grátis · 24 h",
    noteLine: "Pedido enviado diretamente à nossa equipe",
    cta: "Pedir teste 24 h",
    pendingBadge: "Pendente",
    pendingTitle: "Pedido enviado",
    pendingSub: "Nossa equipe recebeu seu pedido e avisará por aqui e por e-mail assim que estiver ativo.",
    activeBadge: "Ativo",
    activeTitle: "Passe VIP 24 h ativo",
    activeSub: (e) => `Ativo até ${e}. Aproveite!`,
    expiredBadge: "Concluído",
    expiredTitle: "Teste 24 h usado",
    expiredSub: "Você já usou seu teste neste aparelho. Escolha um Passe de 3, 6 ou 12 meses para continuar.",
    formTitle: "Peça seu teste 24 h",
    formSub: "Sem cartão e sem compromisso. Um teste por aparelho.",
    namePh: "Seu nome ou apelido (opcional)",
    emailPh: "Seu e-mail *",
    phonePh: "WhatsApp / Tel. (opcional)",
    submit: "Enviar pedido",
    cancel: "Cancelar",
    sending: "Enviando…",
    errGeneric: "Não foi possível enviar o pedido. Tente novamente.",
    successToast: "Pedido enviado!",
    catalogueBadge: "Catálogo",
    catalogueAria: "Ver o catálogo Passe VIP",
  },
  de: {
    kicker: "Test auf Anfrage",
    title: "VIP-Pass 24 Std. Test",
    badge: "Gratis",
    sub: "Teste unseren VIP-Zugang vor deiner Wahl. Manuelle Aktivierung durch unser Team.",
    highlights: [
      "Manuelle Aktivierung auf deinem Gerät (7/7)",
      "Ohne Kreditkarte und ohne Bindung",
      "24-Std.-Timer startet erst bei Aktivierung",
      "Ein Test pro Gerät · Info hier & per E-Mail",
    ],
    priceLabel: "0,00 €",
    pricePill: "Gratis · 24 Std.",
    noteLine: "Anfrage geht direkt an unser Team",
    cta: "24-Std.-Test anfragen",
    pendingBadge: "Ausstehend",
    pendingTitle: "Anfrage gesendet",
    pendingSub: "Unser Team hat deine Anfrage erhalten und informiert dich hier und per E-Mail nach der Aktivierung.",
    activeBadge: "Aktiv",
    activeTitle: "24-Std.-VIP-Pass aktiv",
    activeSub: (e) => `Aktiv bis ${e}. Viel Spaß!`,
    expiredBadge: "Beendet",
    expiredTitle: "24-Std.-Test genutzt",
    expiredSub: "Du hast deinen Test auf diesem Gerät bereits genutzt. Wähle einen 3-, 6- oder 12-Monats-Pass.",
    formTitle: "24-Std.-Test anfragen",
    formSub: "Ohne Karte und ohne Bindung. Ein Test pro Gerät.",
    namePh: "Vorname oder Spitzname (optional)",
    emailPh: "Deine E-Mail-Adresse *",
    phonePh: "WhatsApp / Tel. (optional)",
    submit: "Anfrage senden",
    cancel: "Abbrechen",
    sending: "Wird gesendet…",
    errGeneric: "Anfrage konnte nicht gesendet werden.",
    successToast: "Anfrage gesendet!",
    catalogueBadge: "Katalog",
    catalogueAria: "VIP-Pass-Katalog ansehen",
  },
  it: {
    kicker: "Prova su richiesta",
    title: "Pass VIP 24 h di prova",
    badge: "Gratis",
    sub: "Prova il nostro accesso VIP prima di scegliere il piano. Attivazione manuale del team.",
    highlights: [
      "Attivazione manuale sul tuo dispositivo (7/7)",
      "Senza carta e senza impegno",
      "Le 24 h partono solo all'attivazione",
      "Una prova per dispositivo · Avviso qui e via email",
    ],
    priceLabel: "0,00 €",
    pricePill: "Gratis · 24 h",
    noteLine: "Richiesta inviata direttamente al team",
    cta: "Richiedi prova 24 h",
    pendingBadge: "In attesa",
    pendingTitle: "Richiesta inviata",
    pendingSub: "Il team ha ricevuto la tua richiesta e ti avviserà qui e via email appena sarà attiva.",
    activeBadge: "Attivo",
    activeTitle: "Pass VIP 24 h attivo",
    activeSub: (e) => `Attivo fino al ${e}. Buon divertimento!`,
    expiredBadge: "Terminato",
    expiredTitle: "Prova 24 h usata",
    expiredSub: "Hai già usufruito della prova su questo dispositivo. Scegli un Pass da 3, 6 o 12 mesi.",
    formTitle: "Richiedi la tua prova 24 h",
    formSub: "Senza carta e senza impegno. Una prova per dispositivo.",
    namePh: "Nome o nickname (opzionale)",
    emailPh: "Il tuo indirizzo email *",
    phonePh: "WhatsApp / Tel. (opzionale)",
    submit: "Invia richiesta",
    cancel: "Annulla",
    sending: "Invio in corso…",
    errGeneric: "Impossibile inviare la richiesta. Riprova.",
    successToast: "Richiesta inviata!",
    catalogueBadge: "Catalogo",
    catalogueAria: "Vedi catalogo Pass VIP",
  },
  nl: {
    kicker: "Proef op aanvraag",
    title: "VIP-pas 24 uur test",
    badge: "Gratis",
    sub: "Test onze VIP-toegang voordat je kiest. Handmatige activatie door ons team.",
    highlights: [
      "Handmatige activatie op jouw apparaat (7/7)",
      "Zonder creditcard en zonder verplichting",
      "24 uur gaat pas in bij activatie",
      "Eén test per apparaat · Bericht hier & per e-mail",
    ],
    priceLabel: "0,00 €",
    pricePill: "Gratis · 24 u",
    noteLine: "Aanvraag gaat direct naar ons team",
    cta: "24-uurs test aanvragen",
    pendingBadge: "In wacht",
    pendingTitle: "Aanvraag verzonden",
    pendingSub: "Ons team heeft je aanvraag ontvangen en laat het je hier en per e-mail weten zodra deze actief is.",
    activeBadge: "Actief",
    activeTitle: "24-uurs VIP-pas actief",
    activeSub: (e) => `Actief tot ${e}. Veel plezier!`,
    expiredBadge: "Afgelopen",
    expiredTitle: "24-uurs test gebruikt",
    expiredSub: "Je hebt je test op dit apparaat al gebruikt. Kies een 3-, 6- of 12-maandenpas om door te gaan.",
    formTitle: "Vraag je 24-uurs test aan",
    formSub: "Zonder kaart en zonder verplichting. Eén test per apparaat.",
    namePh: "Voornaam of bijnaam (optioneel)",
    emailPh: "Je e-mailadres *",
    phonePh: "WhatsApp / Tel. (optioneel)",
    submit: "Aanvraag versturen",
    cancel: "Annuleren",
    sending: "Verzenden…",
    errGeneric: "Kon aanvraag niet versturen. Probeer opnieuw.",
    successToast: "Aanvraag verzonden!",
    catalogueBadge: "Catalogus",
    catalogueAria: "Bekijk VIP-pas catalogus",
  },
  pl: {
    kicker: "Test na życzenie",
    title: "Test VIP Pass 24 godz.",
    badge: "Gratis",
    sub: "Przetestuj dostęp VIP przed wyborem. Ręczna aktywacja przez nasz zespół.",
    highlights: [
      "Ręczna aktywacja na Twoim urządzeniu (7/7)",
      "Bez karty i bez zobowiązań",
      "24 godz. liczy się dopiero od aktywacji",
      "Jeden test na urządzenie · Wiadomość tutaj i e-mailem",
    ],
    priceLabel: "0,00 €",
    pricePill: "Gratis · 24 godz.",
    noteLine: "Prośba trafia bezpośrednio do naszego zespołu",
    cta: "Poproś o test 24 godz.",
    pendingBadge: "Oczekuje",
    pendingTitle: "Prośba wysłana",
    pendingSub: "Nasz zespół otrzymał prośbę i powiadomi Cię tutaj oraz e-mailem po aktywacji.",
    activeBadge: "Aktywny",
    activeTitle: "VIP Pass 24 godz. aktywny",
    activeSub: (e) => `Aktywny do ${e}. Miłego oglądania!`,
    expiredBadge: "Zakończony",
    expiredTitle: "Test 24 godz. wykorzystany",
    expiredSub: "Wykorzystałeś już test na tym urządzeniu. Wybierz pakiet 3, 6 lub 12 miesięcy, aby kontynuować.",
    formTitle: "Poproś o test 24 godz.",
    formSub: "Bez karty i bez zobowiązań. Jeden test na urządzenie.",
    namePh: "Imię lub pseudonim (opcjonalnie)",
    emailPh: "Twój e-mail *",
    phonePh: "WhatsApp / Tel. (opcjonalnie)",
    submit: "Wyślij prośbę",
    cancel: "Anuluj",
    sending: "Wysyłanie…",
    errGeneric: "Nie udało się wysłać prośby. Spróbuj ponownie.",
    successToast: "Prośba wysłana!",
    catalogueBadge: "Katalog",
    catalogueAria: "Zobacz katalog VIP Pass",
  },
  tr: {
    kicker: "İsteğe bağlı test",
    title: "24 Saatlik VIP Pass Testi",
    badge: "Ücretsiz",
    sub: "Seçim yapmadan önce VIP erişimimizi deneyin. Ekibimiz tarafından manuel olarak etkinleştirilir.",
    highlights: [
      "Cihazınızda manuel aktivasyon (7/7)",
      "Kredi kartı ve taahhüt yok",
      "24 saat yalnızca aktivasyonda başlar",
      "Cihaz başına 1 test · Burada ve e-postayla bildirim",
    ],
    priceLabel: "0,00 €",
    pricePill: "Ücretsiz · 24 saat",
    noteLine: "Talep doğrudan ekibimize iletilir",
    cta: "24 saatlik test iste",
    pendingBadge: "Beklemede",
    pendingTitle: "Talep gönderildi",
    pendingSub: "Ekibimiz talebinizi aldı ve aktif olduğunda buradan ve e-postayla haber verecektir.",
    activeBadge: "Aktif",
    activeTitle: "24 saatlik VIP Pass aktif",
    activeSub: (e) => `${e} tarihine kadar aktif. İyi seyirler!`,
    expiredBadge: "Süresi doldu",
    expiredTitle: "24 saatlik test kullanıldı",
    expiredSub: "Bu cihazda testinizi zaten kullandınız. Devam etmek için 3, 6 veya 12 aylık paket seçin.",
    formTitle: "24 saatlik testinizi isteyin",
    formSub: "Kart ve taahhüt yok. Cihaz başına bir test.",
    namePh: "Ad veya takma ad (isteğe bağlı)",
    emailPh: "E-posta adresiniz *",
    phonePh: "WhatsApp / Tel. (isteğe bağlı)",
    submit: "Talep gönder",
    cancel: "İptal",
    sending: "Gönderiliyor…",
    errGeneric: "Talep gönderilemedi. Tekrar deneyin.",
    successToast: "Talep gönderildi!",
    catalogueBadge: "Katalog",
    catalogueAria: "VIP Pass kataloğunu gör",
  },
  ru: {
    kicker: "Тест по запросу",
    title: "VIP-пасс 24 ч тест",
    badge: "Бесплатно",
    sub: "Протестируйте VIP-доступ перед выбором тарифа. Ручная активация нашей командой.",
    highlights: [
      "Ручная активация на вашем устройстве (7/7)",
      "Без карты и без обязательств",
      "Отсчёт 24 ч начинается с активации",
      "Один тест на устройство · Уведомление здесь и по e-mail",
    ],
    priceLabel: "0,00 €",
    pricePill: "Бесплатно · 24 ч",
    noteLine: "Запрос отправляется напрямую команде",
    cta: "Запросить тест 24 ч",
    pendingBadge: "Ожидание",
    pendingTitle: "Запрос отправлен",
    pendingSub: "Команда получила ваш запрос и уведомит вас здесь и по e-mail сразу после активации.",
    activeBadge: "Активен",
    activeTitle: "VIP-пасс 24 ч активен",
    activeSub: (e) => `Активен до ${e}. Приятного просмотра!`,
    expiredBadge: "Завершён",
    expiredTitle: "Тест 24 ч использован",
    expiredSub: "Вы уже использовали тест на этом устройстве. Выберите пасс на 3, 6 или 12 месяцев.",
    formTitle: "Запросить тест на 24 ч",
    formSub: "Без карты и без обязательств. Один тест на устройство.",
    namePh: "Имя или никнейм (необязательно)",
    emailPh: "Ваш e-mail *",
    phonePh: "WhatsApp / Тел. (необязательно)",
    submit: "Отправить запрос",
    cancel: "Отмена",
    sending: "Отправка…",
    errGeneric: "Не удалось отправить запрос. Попробуйте снова.",
    successToast: "Запрос отправлен!",
    catalogueBadge: "Каталог",
    catalogueAria: "Открыть каталог VIP-пасс",
  },
  ar: {
    kicker: "تجربة عند الطلب",
    title: "باقة VIP تجربة 24 ساعة",
    badge: "مجاني",
    sub: "جرّب وصول VIP قبل اختيار باقتك. تفعيل يدوي من فريقنا.",
    highlights: [
      "تفعيل يدوي على جهازك (7/7)",
      "بدون بطاقة بنكية وبدون التزام",
      "يبدأ عداد 24 ساعة عند التفعيل فقط",
      "تجربة واحدة لكل جهاز · إشعار هنا وبالبريد",
    ],
    priceLabel: "0,00 €",
    pricePill: "مجاني · 24 ساعة",
    noteLine: "يصل طلبك مباشرة إلى فريقنا",
    cta: "اطلب تجربة 24 ساعة",
    pendingBadge: "قيد الانتظار",
    pendingTitle: "تم إرسال الطلب",
    pendingSub: "استلم فريقنا طلبك وسيُعلمك هنا وعبر البريد فور التفعيل (يبدأ العداد عند التفعيل).",
    activeBadge: "نشط",
    activeTitle: "تجربة 24 ساعة نشطة",
    activeSub: (e) => `نشطة حتى ${e}. استمتع!`,
    expiredBadge: "منتهية",
    expiredTitle: "تم استخدام التجربة",
    expiredSub: "لقد استخدمت تجربتك بالفعل على هذا الجهاز. اختر باقة 3 أو 6 أو 12 شهراً للمتابعة.",
    formTitle: "اطلب تجربة 24 ساعة",
    formSub: "بدون بطاقة وبدون التزام. تجربة واحدة لكل جهاز.",
    namePh: "الاسم أو اللقب (اختياري)",
    emailPh: "بريدك الإلكتروني *",
    phonePh: "واتساب / هاتف (اختياري)",
    submit: "إرسال الطلب",
    cancel: "إلغاء",
    sending: "جارٍ الإرسال…",
    errGeneric: "تعذّر إرسال الطلب. حاول مرة أخرى.",
    successToast: "تم إرسال الطلب!",
    catalogueBadge: "الكتالوج",
    catalogueAria: "عرض كتالوج باقة VIP",
  },
  ja: {
    kicker: "リクエスト制トライアル",
    title: "VIPパス 24時間体験",
    badge: "無料",
    sub: "プラン選択前にVIPアクセスを体験。担当チームが手動で有効化します。",
    highlights: [
      "端末上で手動有効化（年中無休）",
      "カード不要・縛りなし",
      "24時間カウントは有効化後から開始",
      "1端末1回限り・ここ＆メールで通知",
    ],
    priceLabel: "0.00 €",
    pricePill: "無料 · 24時間",
    noteLine: "担当チームへ直接届きます",
    cta: "24時間体験を申請",
    pendingBadge: "承認待ち",
    pendingTitle: "申請を送信しました",
    pendingSub: "担当チームが申請を受け取りました。有効化後、こちらとメールでお知らせします。",
    activeBadge: "有効",
    activeTitle: "24時間VIPパス有効中",
    activeSub: (e) => `${e} まで有効です。お楽しみください！`,
    expiredBadge: "終了",
    expiredTitle: "24時間体験は利用済み",
    expiredSub: "この端末ではすでに体験済みです。3・6・12ヶ月パスをお選びください。",
    formTitle: "24時間体験を申請",
    formSub: "カード不要・縛りなし。1端末につき1回限り。",
    namePh: "お名前・ニックネーム（任意）",
    emailPh: "メールアドレス *",
    phonePh: "WhatsApp / 電話（任意）",
    submit: "申請を送信",
    cancel: "キャンセル",
    sending: "送信中…",
    errGeneric: "送信できませんでした。もう一度お試しください。",
    successToast: "送信しました！",
    catalogueBadge: "カタログ",
    catalogueAria: "VIPパスカタログを見る",
  },
  zh: {
    kicker: "按需申请体验",
    title: "VIP 通行证 24小时体验",
    badge: "免费",
    sub: "在选择套餐前先体验 VIP 访问权限，由团队为您手动激活。",
    highlights: [
      "在您的设备上手动激活（7天在线）",
      "无需银行卡，无绑定",
      "激活后才开始 24 小时倒计时",
      "每台设备限一次 · 站内与邮件通知",
    ],
    priceLabel: "0.00 €",
    pricePill: "免费 · 24小时",
    noteLine: "申请直接发送至我们的团队",
    cta: "申请 24 小时体验",
    pendingBadge: "待处理",
    pendingTitle: "申请已提交",
    pendingSub: "团队已收到您的申请，激活后会立即在这里和通过邮件通知您。",
    activeBadge: "已激活",
    activeTitle: "24 小时体验已激活",
    activeSub: (e) => `有效期至 ${e}，祝您体验愉快！`,
    expiredBadge: "已结束",
    expiredTitle: "体验已使用",
    expiredSub: "此设备已使用过 24 小时体验。请选择 3、6 或 12 个月套餐继续使用。",
    formTitle: "申请 24 小时体验",
    formSub: "无需银行卡，无绑定。每台设备限一次。",
    namePh: "称呼或昵称（选填）",
    emailPh: "电子邮箱 *",
    phonePh: "WhatsApp / 电话（选填）",
    submit: "提交申请",
    cancel: "取消",
    sending: "提交中…",
    errGeneric: "无法提交申请，请重试。",
    successToast: "已提交！",
    catalogueBadge: "目录",
    catalogueAria: "查看 VIP 通行证目录",
  },
};

export function getTrialPassImagePath(lang: PanelLang): string {
  if (lang === "fr") return "/products/pack-assistance-24h.jpg";
  return `/products/pack-assistance-24h-${lang}.jpg`;
}

export function VipTrialRequestCard({
  lang,
  defaultName = "",
  defaultEmail = "",
  defaultPhone = "",
  onRequested,
  onOpenCatalogue,
}: {
  lang: PanelLang;
  defaultName?: string;
  defaultEmail?: string;
  defaultPhone?: string;
  onRequested?: (contact?: { email?: string; phone?: string }) => void;
  onOpenCatalogue?: () => void;
}) {
  const c = COPY[lang] || COPY.en;
  const [state, setState] = useState<BonusState | null>(null);
  const [open, setOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const detailsCopy =
    lang === "fr"
      ? { show: "Voir le détail", hide: "Masquer le détail" }
      : lang === "es"
        ? { show: "Ver detalles", hide: "Ocultar detalles" }
        : lang === "pt"
          ? { show: "Ver detalhes", hide: "Ocultar detalhes" }
          : lang === "de"
            ? { show: "Details anzeigen", hide: "Details ausblenden" }
            : lang === "it"
              ? { show: "Vedi dettagli", hide: "Nascondi dettagli" }
              : lang === "nl"
                ? { show: "Details bekijken", hide: "Details verbergen" }
                : lang === "ru"
                  ? { show: "Подробнее", hide: "Скрыть" }
                  : lang === "ar"
                    ? { show: "عرض التفاصيل", hide: "إخفاء التفاصيل" }
                    : lang === "ja"
                      ? { show: "詳細を見る", hide: "詳細を閉じる" }
                      : lang === "zh"
                        ? { show: "查看详情", hide: "收起详情" }
                        : { show: "View details", hide: "Hide details" };
  const [name, setName] = useState(defaultName);
  const [email, setEmail] = useState(defaultEmail);
  const [phone, setPhone] = useState(defaultPhone);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justSent, setJustSent] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/vip/bonus", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as BonusState;
      setState(json);
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (defaultName && !name) setName(defaultName);
    if (defaultEmail && !email) setEmail(defaultEmail);
    if (defaultPhone && !phone) setPhone(defaultPhone);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultName, defaultEmail, defaultPhone]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/vip/bonus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim() || undefined,
          email: email.trim(),
          phone: phone.trim() || undefined,
          lang,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || c.errGeneric);
        if (json.code === "already_claimed" || json.code === "quota_reached") void load();
        return;
      }
      setState(json as BonusState);
      setOpen(false);
      setJustSent(true);
      onRequested?.({
        email: email.trim() || undefined,
        phone: phone.trim() || undefined,
      });
    } catch {
      setError(c.errGeneric);
    } finally {
      setBusy(false);
    }
  }

  // Keep the 2×2 grid balanced by rendering the card even while loading
  const claim = state?.claim || null;
  if (state && !state.enabled) return null;

  const isPending = claim?.status === "pending";
  const isActive = claim?.status === "active";
  const isExpired = claim?.status === "expired";

  const endLabel =
    isActive && claim?.ends_at
      ? new Date(claim.ends_at).toLocaleString(lang === "fr" ? "fr-FR" : undefined, {
          day: "2-digit",
          month: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "";

  const quota = state?.quota ?? 3;
  const remaining = typeof state?.remaining === "number" ? state.remaining : null;
  const isSoldOut = !claim && remaining !== null && remaining <= 0;
  const isLow = remaining !== null && remaining > 0 && remaining <= 1;
  const fillPct = remaining !== null ? Math.max(0, Math.min(100, Math.round((remaining / Math.max(quota, 1)) * 100))) : 100;

  const quotaCopy =
    lang === "fr"
      ? {
          label: (r: number, q: number) => `${r}/${q} essai${r > 1 ? "s" : ""} 24 h restant${r > 1 ? "s" : ""} aujourd'hui`,
          soldBadge: "Complet",
          soldTitle: "Quota du jour atteint",
          soldSub: "Les 3 essais du jour ont été demandés. Nouvelles places dès minuit (heure de Paris).",
        }
      : lang === "es"
        ? {
            label: (r: number, q: number) => `${r}/${q} prueba${r > 1 ? "s" : ""} 24 h restante${r > 1 ? "s" : ""} hoy`,
            soldBadge: "Completo",
            soldTitle: "Cupo de hoy agotado",
            soldSub: "Las 3 pruebas de hoy ya se solicitaron. Nuevas plazas a medianoche (hora de París).",
          }
        : lang === "pt"
          ? {
              label: (r: number, q: number) => `${r}/${q} teste${r > 1 ? "s" : ""} 24 h restante${r > 1 ? "s" : ""} hoje`,
              soldBadge: "Esgotado",
              soldTitle: "Cota de hoje esgotada",
              soldSub: "Os 3 testes de hoje já foram solicitados. Novas vagas à meia-noite (hora de Paris).",
            }
          : lang === "ar"
            ? {
                label: (r: number, q: number) => `${r}/${q} تجربة 24 س متبقية اليوم`,
                soldBadge: "مكتمل",
                soldTitle: "اكتملت حصة اليوم",
                soldSub: "تم طلب التجارب الـ 3 لهذا اليوم. تفتح مقاعد جديدة عند منتصف الليل (بتوقيت باريس).",
              }
            : lang === "de"
              ? {
                  label: (r: number, q: number) => `${r}/${q} 24-Std.-Tests heute übrig`,
                  soldBadge: "Voll",
                  soldTitle: "Tageskontingent erreicht",
                  soldSub: "Alle 3 Tests für heute wurden angefragt. Neue Plätze um Mitternacht (Pariser Zeit).",
                }
              : lang === "it"
                ? {
                    label: (r: number, q: number) => `${r}/${q} ${r > 1 ? "prove" : "prova"} 24 h rimast${r > 1 ? "e" : "a"} oggi`,
                    soldBadge: "Completo",
                    soldTitle: "Quota giornaliera raggiunta",
                    soldSub: "Le 3 prove di oggi sono state richieste. Nuovi posti a mezzanotte (ora di Parigi).",
                  }
                : lang === "nl"
                  ? {
                      label: (r: number, q: number) => `${r}/${q} 24u-tests vandaag resterend`,
                      soldBadge: "Vol",
                      soldTitle: "Daglimiet bereikt",
                      soldSub: "De 3 proefversies van vandaag zijn aangevraagd. Nieuwe plekken om middernacht (Parijse tijd).",
                    }
                  : lang === "ru"
                    ? {
                        label: (r: number, q: number) => `Осталось ${r}/${q} тестов на 24 ч сегодня`,
                        soldBadge: "Заполнено",
                        soldTitle: "Дневной лимит исчерпан",
                        soldSub: "Все 3 теста на сегодня уже запрошены. Новые места откроются в полночь (по Парижу).",
                      }
                    : lang === "ja"
                      ? {
                          label: (r: number, q: number) => `本日残り ${r}/${q}（24時間お試し）`,
                          soldBadge: "満枠",
                          soldTitle: "本日の上限に達しました",
                          soldSub: "本日の3件の無料お試しは終了しました。パリ時間の深夜0時に再開します。",
                        }
                      : lang === "zh"
                        ? {
                            label: (r: number, q: number) => `今日剩余 ${r}/${q} 个 24 小时试用名额`,
                            soldBadge: "已满",
                            soldTitle: "今日名额已满",
                            soldSub: "今天的 3 个免费试用名额已被申请。新名额将于巴黎时间午夜开放。",
                          }
                        : {
                            label: (r: number, q: number) => `${r}/${q} 24h trial${r > 1 ? "s" : ""} left today`,
                            soldBadge: "Full",
                            soldTitle: "Daily limit reached",
                            soldSub: "All 3 free trials for today have been requested. Fresh spots open at midnight (Paris time).",
                          };

  const flashSale = getChristmasFlashSaleStatus();
  const isPausedForFlash = flashSale.phase === "christmas_flash";
  const pausedCopy =
    lang === "fr"
      ? {
          badge: "Complet",
          title: "Victime de son succès",
          sub: "Les essais gratuits 24 h sont temporairement en pause pendant la Vente Flash de Noël (forte demande sur nos activations clés en main). Reprise le 26 décembre — en attendant, profitez du Pass VIP 1 mois à 14,99 € ou 3 mois Flash à 24,99 € (Paiement unique · Garantie 14 jours).",
        }
      : lang === "es"
        ? {
            badge: "Completo",
            title: "Alta demanda · En pausa",
            sub: "Las pruebas gratis de 24 h están en pausa durante el Flash de Navidad. Regresan el 26 de diciembre — aprovecha el Pase VIP 3 meses a 24,99 € (0 € antes de validar · Garantía 14 días).",
          }
        : lang === "pt"
          ? {
              badge: "Lotado",
              title: "Alta procura · Em pausa",
              sub: "Os testes grátis de 24 h estão em pausa durante o Flash de Natal. Retorno em 26 de dezembro — aproveite o Passe VIP 3 meses por 24,99 € (0 € antes da validação · Garantia 14 dias).",
            }
          : lang === "de"
            ? {
                badge: "Voll",
                title: "Pausiert (hohe Nachfrage)",
                sub: "Kostenlose 24h-Tests pausieren während des Weihnachts-Flashs bis 26. Dez. — sichern Sie sich den VIP-Pass 1 Monat für 14,99 € oder 3 Monate für 24,99 € (Einmalzahlung · 14 Tage Garantie).",
              }
            : lang === "it"
              ? {
                  badge: "Completo",
                  title: "In pausa (alta richiesta)",
                  sub: "Le prove gratis 24 h sono in pausa durante il Flash di Natale fino al 26 dic. — approfitta del Pass VIP 3 mesi a 24,99 € (0 € prima della conferma · Garanzia 14 giorni).",
                }
              : lang === "nl"
                ? {
                    badge: "Vol",
                    title: "Gepauzeerd (hoge vraag)",
                    sub: "Gratis 24u-proefpassen zijn gepauzeerd tijdens de Kerst-Flash tot 26 dec. — pak de VIP-pas 1 mnd. voor €14,99 of 3 mnd. voor €24,99 (Eenmalige betaling · 14 dagen garantie).",
                  }
                : lang === "ru"
                  ? {
                      badge: "Заполнено",
                      title: "Пауза (высокий спрос)",
                      sub: "Бесплатные 24-часовые тесты приостановлены на время флеш-акции до 26 дек. — возьмите VIP 3 мес. за 24,99 € (0 € до подтверждения · гарантия 14 дней).",
                    }
                  : lang === "ar"
                    ? {
                        badge: "مكتمل",
                        title: "متوقف مؤقتاً بسبب الإقبال",
                        sub: "التجارب المجانية 24 ساعة متوقفة مؤقتاً حتى 26 ديسمبر بسبب عرض فلاش العيد — استفد من باقة VIP 3 أشهر بسعر 24,99 € (0 € قبل التأكيد · ضمان 14 يوماً).",
                      }
                    : lang === "ja"
                      ? {
                          badge: "満枠",
                          title: "ご好評につき一時停止中",
                          sub: "クリスマス限定セール中は24時間無料お試しを一時停止しています（12/26再開）。今ならVIP 3ヶ月パスが24.99 €です。",
                        }
                      : lang === "zh"
                        ? {
                            badge: "已满",
                            title: "需求火爆 · 暂停开放",
                            sub: "圣诞闪购期间暂停24小时免费试用（12月26日恢复）。推荐直接选择 VIP 3个月 24.99 €（确认前0 €扣款 · 14天保障）。",
                          }
                        : {
                            badge: "Full",
                            title: "Paused due to high demand",
                            sub: "Free 24h trials are temporarily paused during the Christmas Flash Sale and resume on December 26. In the meantime, grab the 1-month VIP Pass at €14.99 or 3-month at €24.99 (One-time payment · 14-day guarantee).",
                          };

  const statusBadge = isPending
    ? c.pendingBadge
    : isActive
      ? c.activeBadge
      : isExpired
        ? c.expiredBadge
        : isPausedForFlash
          ? pausedCopy.badge
          : isSoldOut
            ? quotaCopy.soldBadge
            : c.badge;

  const badgeClasses = isPending
    ? "bg-amber-400/15 text-amber-200 border border-amber-400/35"
    : isActive
      ? "bg-emerald-400/15 text-emerald-200 border border-emerald-400/35"
      : isPausedForFlash
        ? "bg-rose-400/15 text-rose-200 border border-rose-400/35"
        : isExpired || isSoldOut
          ? "bg-white/[0.06] text-[#8e9bb5]"
          : "border border-[#7dede5]/20 bg-[#7dede5]/[0.08] text-[#9be7e2]";

  return (
    <div
      className={`group flex flex-col justify-between rounded-[28px] border bg-gradient-to-b from-white/[0.04] to-white/[0.015] p-5 backdrop-blur-2xl transition hover:from-white/[0.055] ${
        isActive
          ? "border-emerald-400/40"
          : isPending
            ? "border-amber-400/40"
            : "border-white/[0.09] hover:border-[#7dede5]/25"
      }`}
    >
      <div>
        <button
          type="button"
          onClick={() => onOpenCatalogue?.()}
          aria-label={c.catalogueAria}
          className="relative mb-3.5 block w-full aspect-[16/9] overflow-hidden rounded-2xl border border-white/[0.08] bg-black/30 text-left focus:outline-none focus:ring-2 focus:ring-[#7dede5]/50"
        >
          <img
            src={getTrialPassImagePath(lang)}
            alt={c.title}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
          />
          {onOpenCatalogue && (
            <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/65 px-2.5 py-1 text-[10px] font-medium text-[#e2eef8] backdrop-blur-md transition group-hover:border-[#7dede5]/45 group-hover:text-[#7dede5]">
              <BookOpen className="h-3 w-3" />
              <span>{c.catalogueBadge}</span>
            </span>
          )}
        </button>

        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[15.5px] font-semibold tracking-tight text-[#eaf2fa]">{c.title}</h3>
          <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold tracking-wide ${badgeClasses}`}>
            {statusBadge}
          </span>
        </div>
        <div className="mt-0.5 text-[10px] font-medium uppercase tracking-[0.12em] text-[#7e96b0]">
          {c.kicker}
        </div>

        {/* Prominent price block matching the 3/6/12m cards */}
        <div className="mt-3.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
          <span className="text-[30px] leading-none font-bold tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-[#f8fafc] via-[#d7e8f7] to-[#7dede5]">
            {c.priceLabel}
          </span>
          <span className="rounded-full border border-emerald-400/25 bg-emerald-400/12 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-200">
            {c.pricePill}
          </span>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
          <span className={`font-semibold ${isPausedForFlash && !claim ? "text-rose-200" : "text-[#7dede5]/90"}`}>
            {!claim && isPausedForFlash
              ? pausedCopy.title
              : !claim && remaining !== null
                ? isSoldOut
                  ? quotaCopy.soldTitle
                  : quotaCopy.label(remaining, quota)
                : c.noteLine}
          </span>
        </div>
      </div>

      <div className="mt-4 space-y-2">
        {isPending ? (
          <div className="flex items-start gap-2.5 rounded-2xl border border-amber-400/35 bg-amber-400/[0.08] p-3">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-amber-100">
                {justSent ? c.successToast : c.pendingTitle}
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-amber-100/75">{c.pendingSub}</p>
            </div>
          </div>
        ) : isActive ? (
          <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-400/35 bg-emerald-500/[0.09] p-3">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-emerald-100">{c.activeTitle}</p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-emerald-100/75">
                {endLabel ? c.activeSub(endLabel) : c.activeTitle}
              </p>
            </div>
          </div>
        ) : isExpired ? (
          <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3 text-[11px] leading-relaxed text-[#8e9bb5]">
            <p className="font-semibold text-[#c5d9e8]">{c.expiredTitle}</p>
            <p className="mt-0.5">{c.expiredSub}</p>
          </div>
        ) : isPausedForFlash ? (
          <div className="rounded-2xl border border-rose-300/25 bg-rose-500/[0.08] p-3 text-[11px] leading-relaxed text-[#e5d8dc]">
            <p className="font-semibold text-rose-200">{pausedCopy.title}</p>
            <p className="mt-0.5 text-[#d1c0c5]">{pausedCopy.sub}</p>
          </div>
        ) : isSoldOut ? (
          <div className="rounded-2xl border border-amber-300/20 bg-amber-300/[0.06] p-3 text-[11px] leading-relaxed text-[#c5d9e8]">
            <p className="font-semibold text-amber-200">{quotaCopy.soldTitle}</p>
            <p className="mt-0.5 text-[#a8bcd6]">{quotaCopy.soldSub}</p>
          </div>
        ) : !open ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setError(null);
                setOpen(true);
              }}
              className="flex flex-1 items-center justify-center gap-2 rounded-2xl border border-[#7dede5]/35 bg-gradient-to-r from-[#0e3647] via-[#13485c] to-[#0e3647] py-2.5 text-xs font-semibold tracking-wide text-[#e6f6ff] shadow-[0_10px_24px_-12px_rgba(56,189,248,0.45)] transition hover:border-[#7dede5]/60 hover:brightness-110"
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{c.cta}</span>
            </button>
            {onOpenCatalogue && (
              <button
                type="button"
                onClick={() => onOpenCatalogue()}
                title={c.catalogueAria}
                aria-label={c.catalogueAria}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/12 bg-white/[0.04] text-[#cbd9e8] transition hover:border-[#7dede5]/45 hover:bg-[#7dede5]/12 hover:text-[#7dede5]"
              >
                <BookOpen className="h-4 w-4" />
              </button>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-2.5 rounded-2xl border border-[#7dede5]/25 bg-black/30 p-3.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-white">{c.formTitle}</p>
                <p className="mt-0.5 text-[10.5px] text-[#8e9bb5]">{c.formSub}</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full p-1 text-[#8e9bb5] transition hover:bg-white/10 hover:text-white"
                aria-label={c.cancel}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="space-y-2">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={c.namePh}
                maxLength={60}
                className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white placeholder:text-[#6e7e99] outline-none focus:border-[#7dede5]/60"
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={c.emailPh}
                maxLength={160}
                className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white placeholder:text-[#6e7e99] outline-none focus:border-[#7dede5]/60"
              />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={c.phonePh}
                maxLength={40}
                className="w-full rounded-xl border border-white/15 bg-black/40 px-3 py-2 text-xs text-white placeholder:text-[#6e7e99] outline-none focus:border-[#7dede5]/60"
              />
            </div>

            {error && (
              <p className="rounded-xl border border-rose-400/35 bg-rose-500/10 px-3 py-2 text-[11px] font-medium text-rose-200">
                {error}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-xl border border-white/12 bg-white/[0.04] px-3 py-1.5 text-[11.5px] font-medium text-[#c5d9e8] transition hover:bg-white/[0.1]"
              >
                {c.cancel}
              </button>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#7dede5]/40 bg-gradient-to-r from-[#0e3647] via-[#13485c] to-[#0e3647] px-3.5 py-1.5 text-[11.5px] font-semibold text-[#e6f6ff] transition hover:border-[#7dede5]/70 disabled:opacity-50"
              >
                {busy ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    {c.sending}
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    {c.submit}
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* Collapsible details section (closed by default, matching 3/6/12m cards) */}
        <button
          type="button"
          onClick={() => setDetailsOpen((v) => !v)}
          aria-expanded={detailsOpen}
          className="flex w-full items-center justify-center gap-1.5 rounded-xl py-1.5 text-[11px] font-medium text-[#8ba3be] transition hover:bg-white/[0.04] hover:text-[#cfe3f5]"
        >
          <span>{detailsOpen ? detailsCopy.hide : detailsCopy.show}</span>
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform duration-200 ${
              detailsOpen ? "rotate-180 text-[#7dede5]" : ""
            }`}
          />
        </button>

        {detailsOpen && (
          <div className="space-y-2.5 rounded-2xl border border-white/[0.07] bg-black/25 p-3.5 text-left">
            <p className="text-[11.5px] leading-relaxed text-[#94a8c0]">{c.sub}</p>
            <ul className="space-y-1.5 text-[11px] text-[#b4c8df]">
              {c.highlights.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7dede5]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#7dede5]/25 bg-[#7dede5]/[0.08] px-2.5 py-1 text-[10.5px] font-medium text-[#c8f7f3]">
              <Gift className="h-3 w-3 shrink-0 text-[#7dede5]" />
              <span>{c.noteLine}</span>
            </div>
            {!claim && remaining !== null && (
              <div className="rounded-xl border border-white/[0.08] bg-black/30 px-3 py-2">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-medium text-[#c5d9e8]">
                    {isSoldOut ? quotaCopy.soldTitle : quotaCopy.label(remaining, quota)}
                  </span>
                  <span
                    className={`tabular-nums font-semibold ${
                      isSoldOut ? "text-[#8e9bb5]" : isLow ? "text-amber-300" : "text-[#7dede5]"
                    }`}
                  >
                    {remaining}/{quota}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full rounded-full transition-[width] duration-700 ${
                      isSoldOut
                        ? "bg-white/20"
                        : isLow
                          ? "bg-gradient-to-r from-amber-400 to-rose-400"
                          : "bg-gradient-to-r from-[#7dede5] to-emerald-300"
                    }`}
                    style={{ width: `${fillPct}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

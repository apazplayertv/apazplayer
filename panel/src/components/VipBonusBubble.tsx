"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, Clock, Gift, Loader2, MessageSquare, Send, Sparkles } from "lucide-react";
import type { PanelLang } from "@/lib/i18n";
import { isChristmasSeason } from "@/components/VipChristmasSnow";

export interface BonusClaim {
  status: "pending" | "active" | "expired" | "cancelled";
  claimed_at: string;
  activated_at: string | null;
  ends_at: string | null;
  duration_hours?: number | null;
  extension_used?: boolean;
}

export interface BonusState {
  enabled: boolean;
  quota?: number;
  remaining?: number;
  hours?: number;
  ended?: boolean;
  claim?: BonusClaim | null;
}

interface Copy {
  badge: string;
  title: string;
  sub: string;
  highlights: [string, string, string];
  remaining: (n: number, q: number) => string;
  lastOnes: string;
  cta: string;
  noCard: string;
  formTitle: string;
  formSub: string;
  moreFields: string;
  name: string;
  email: string;
  phone: string;
  optIn: string;
  submit: string;
  later: string;
  loading: string;
  success: string;
  pendingTitle: string;
  pendingSub: string;
  activeTitle: string;
  activeSub: string;
  write: string;
  expiredTitle: string;
  expiredSub: string;
  seePasses: string;
  soldTitle: string;
  soldSub: string;
  errGeneric: string;
}

const COPY: Record<PanelLang, Copy> = {
  fr: {
    badge: "VIP Flash · Offert",
    title: "Pass VIP · 24 h gratuites",
    sub: "Testez notre accès VIP en parallèle. Vos playlists restent intactes.",
    highlights: ["Sans carte", "Sans engagement", "Playlists intactes"],
    remaining: (n, q) => `${n}/${q} aujourd'hui`,
    lastOnes: "Dernières",
    cta: "Activer mes 24 h",
    noCard: "Sans carte · Sans engagement",
    formTitle: "Recevez vos 24 h VIP",
    formSub: "Activation rapide 7j/7. Confirmation par e-mail & messagerie.",
    moreFields: "+ WhatsApp (optionnel)",
    name: "Pseudo *",
    email: "E-mail *",
    phone: "WhatsApp / Tél. (optionnel)",
    optIn: "Recevoir les bonus exclusifs",
    submit: "Recevoir mes 24 h",
    later: "Annuler",
    loading: "Réservation…",
    success: "Réservé !",
    pendingTitle: "Pass VIP 24 h réservé",
    pendingSub: "Activation en cours (7j/7). Le chrono démarre à l'activation.",
    activeTitle: "Pass VIP 24 h actif",
    activeSub: "Temps restant",
    write: "Messagerie",
    expiredTitle: "Pass VIP 24 h terminé",
    expiredSub: "Continuez avec un Pass VIP 3, 6 ou 12 mois.",
    seePasses: "Voir les Pass VIP",
    soldTitle: "Complet aujourd'hui",
    soldSub: "Nouvelles places dès demain.",
    errGeneric: "Impossible de réserver. Réessayez.",
  },
  en: {
    badge: "VIP Flash · Free",
    title: "VIP Pass · 24 h free",
    sub: "Try our VIP access alongside your setup. Playlists stay untouched.",
    highlights: ["No card", "No commitment", "Playlists intact"],
    remaining: (n, q) => `${n}/${q} today`,
    lastOnes: "Last ones",
    cta: "Claim 24 h free",
    noCard: "No card · No commitment",
    formTitle: "Get your 24 h VIP",
    formSub: "Fast 7/7 activation. Confirmed via email & inbox.",
    moreFields: "+ WhatsApp (optional)",
    name: "Nickname *",
    email: "Email *",
    phone: "WhatsApp / Phone (optional)",
    optIn: "Receive exclusive bonuses",
    submit: "Claim my 24 h",
    later: "Cancel",
    loading: "Reserving…",
    success: "Reserved!",
    pendingTitle: "24 h VIP Pass reserved",
    pendingSub: "Activating shortly (7/7). Countdown starts on activation.",
    activeTitle: "24 h VIP Pass active",
    activeSub: "Time left",
    write: "Messages",
    expiredTitle: "24 h VIP Pass ended",
    expiredSub: "Continue with a 3, 6 or 12-month VIP Pass.",
    seePasses: "See VIP Passes",
    soldTitle: "Full for today",
    soldSub: "Fresh spots open tomorrow.",
    errGeneric: "Unable to reserve. Please try again.",
  },
  es: {
    badge: "Regalo de bienvenida · Además de tu licencia app",
    title: "Pase VIP · 24 h gratis",
    sub: "Prueba nuestro acceso VIP llave en mano en paralelo en tu dispositivo, sin tocar tus playlists actuales.",
    highlights: ["Listo en tu equipo", "No toca tus playlists", "Sin compromiso"],
    remaining: (n, q) => `${n} / ${q} plazas hoy`,
    lastOnes: "¡Últimas!",
    cta: "Aprovechar",
    noCard: "Sin tarjeta · Sin compromiso",
    formTitle: "¿Dónde te avisamos?",
    formSub: "Con tu alias y tu correo basta: nuestro equipo activa tu Pase VIP en el mismo día (7/7) en tu dispositivo y te avisa en cuanto esté listo.",
    moreFields: "+ Añadir WhatsApp / Teléfono (opcional)",
    name: "Tu alias o nombre *",
    email: "Tu correo electrónico *",
    phone: "WhatsApp / Teléfono (opcional)",
    optIn: "Recibir promos y bonus exclusivos (baja en 1 clic)",
    submit: "Recibir mis 24 h gratis",
    later: "Más tarde",
    loading: "Reservando tu Pase VIP…",
    success: "¡Reservado!",
    pendingTitle: "Tu Pase VIP está reservado",
    pendingSub: "Nuestro equipo lo activa personalmente en el mismo día (7/7). Recibirás un correo cuando esté activo: la cuenta atrás de 24 h empieza entonces.",
    activeTitle: "Tu Pase VIP está activo",
    activeSub: "Tiempo restante",
    write: "Escribir a nuestro equipo",
    expiredTitle: "Tu Pase VIP gratuito ha terminado",
    expiredSub: "Continúa la asistencia con un Pase VIP de 3, 6 o 12 meses.",
    seePasses: "Ver Pases VIP",
    soldTitle: "Plazas de hoy agotadas",
    soldSub: "Se han reclamado todas las plazas de hoy. ¡Mañana se abren nuevas plazas!",
    errGeneric: "No se pudo reservar ahora. Inténtalo de nuevo.",
  },
  pt: {
    badge: "Presente de boas-vindas · Além da licença do app",
    title: "Passe VIP · 24 h grátis",
    sub: "Teste nosso acesso VIP pronto em paralelo no seu aparelho, sem mexer nas suas playlists atuais.",
    highlights: ["Pronto no aparelho", "Não altera suas playlists", "Sem compromisso"],
    remaining: (n, q) => `${n} / ${q} vagas hoje`,
    lastOnes: "Últimas!",
    cta: "Aproveitar",
    noCard: "Sem cartão · Sem compromisso",
    formTitle: "Onde avisamos você?",
    formSub: "Seu apelido e seu e-mail bastam: nossa equipe ativa seu Passe VIP no mesmo dia (7/7) no seu dispositivo e avisa assim que estiver pronto.",
    moreFields: "+ Adicionar WhatsApp / Telefone (opcional)",
    name: "Seu apelido ou nome *",
    email: "Seu endereço de e-mail *",
    phone: "WhatsApp / Telefone (opcional)",
    optIn: "Receber promoções e bônus exclusivos (cancelamento em 1 clique)",
    submit: "Receber minhas 24 h grátis",
    later: "Depois",
    loading: "Reservando seu Passe VIP…",
    success: "Reservado!",
    pendingTitle: "Seu Passe VIP está reservado",
    pendingSub: "Nossa equipe o ativa pessoalmente no mesmo dia (7/7). Você receberá um e-mail quando estiver ativo: a contagem de 24 h só começa então.",
    activeTitle: "Seu Passe VIP está ativo",
    activeSub: "Tempo restante",
    write: "Escrever para nossa equipe",
    expiredTitle: "Seu Passe VIP grátis terminou",
    expiredSub: "Continue com a assistência com um Passe VIP de 3, 6 ou 12 meses.",
    seePasses: "Ver Passes VIP",
    soldTitle: "Vagas de hoje esgotadas",
    soldSub: "Todas as vagas de hoje foram preenchidas. Novas vagas abrem amanhã!",
    errGeneric: "Não foi possível reservar agora. Tente novamente.",
  },
  ar: {
    badge: "هدية ترحيب · إضافةً إلى رخصة التطبيق",
    title: "بطاقة VIP · 24 ساعة مجاناً",
    sub: "جرّب وصول VIP الجاهز بالتوازي على جهازك دون المساس بقوائم التشغيل الحالية.",
    highlights: ["جاهز على جهازك", "لا يمس قوائمك", "بدون التزام"],
    remaining: (n, q) => `${n} / ${q} متبقية اليوم`,
    lastOnes: "الأخيرة!",
    cta: "احصل عليها",
    noCard: "بدون بطاقة · بدون التزام",
    formTitle: "أين نُخبرك؟",
    formSub: "يكفي اسمك المستعار وبريدك الإلكتروني: يفعّل فريقنا بطاقة VIP خلال نفس اليوم (7/7) على جهازك ويخبرك فور جاهزيتها.",
    moreFields: "+ إضافة واتساب / هاتف (اختياري)",
    name: "اسمك المستعار أو الأول *",
    email: "بريدك الإلكتروني *",
    phone: "واتساب / هاتف (اختياري)",
    optIn: "تلقي العروض والمكافآت الحصرية (إلغاء بنقرة واحدة)",
    submit: "احصل على 24 ساعة مجاناً",
    later: "لاحقاً",
    loading: "جاري حجز بطاقة VIP…",
    success: "تم الحجز!",
    pendingTitle: "تم حجز بطاقة VIP الخاصة بك",
    pendingSub: "يفعّلها فريقنا شخصياً خلال نفس اليوم (7/7). ستصلك رسالة عند التفعيل: يبدأ عدّ 24 ساعة حينها فقط.",
    activeTitle: "بطاقة VIP نشطة",
    activeSub: "الوقت المتبقي",
    write: "راسل فريقنا",
    expiredTitle: "انتهت بطاقة VIP المجانية",
    expiredSub: "تابع المساعدة ببطاقة VIP لمدة 3 أو 6 أو 12 شهراً.",
    seePasses: "عرض بطاقات VIP",
    soldTitle: "اكتملت مقاعد اليوم",
    soldSub: "تم حجز جميع المقاعد المجانية اليوم. تُفتح مقاعد جديدة غداً!",
    errGeneric: "تعذر الحجز حالياً. حاول مرة أخرى.",
  },
  ja: {
    badge: "ウェルカムギフト · アプリライセンスとは別特典",
    title: "VIPパス · 24時間無料",
    sub: "現在のプレイリストはそのままで、すぐ使えるVIPアクセスを端末でお試しいただけます。",
    highlights: ["すぐ使える", "既存リストに影響なし", "縛りなし"],
    remaining: (n, q) => `本日残り ${n} / ${q}`,
    lastOnes: "ラスト！",
    cta: "受け取る",
    noCard: "カード不要 · 縛りなし",
    formTitle: "どこにお知らせしますか？",
    formSub: "ニックネームとメールアドレスだけでOK。担当チームが当日中（年中無休）に端末でVIPパスを有効化し、完了次第お知らせします。",
    moreFields: "+ WhatsApp / 電話を追加（任意）",
    name: "ニックネーム・お名前 *",
    email: "メールアドレス *",
    phone: "WhatsApp / 電話（任意）",
    optIn: "限定プロモーションやボーナスを受け取る（ワンクリック解除可）",
    submit: "無料24時間を受け取る",
    later: "あとで",
    loading: "VIPパスを予約中…",
    success: "予約完了！",
    pendingTitle: "VIPパスを予約しました",
    pendingSub: "担当チームが当日中（年中無休）に個別に有効化します。有効になり次第メールが届き、その時点から24時間のカウントダウンが始まります。",
    activeTitle: "VIPパスが有効です",
    activeSub: "残り時間",
    write: "チームに連絡する",
    expiredTitle: "無料VIPパスは終了しました",
    expiredSub: "3・6・12ヶ月のVIPパスでサポートを継続できます。",
    seePasses: "VIPパスを見る",
    soldTitle: "本日の枠は終了しました",
    soldSub: "本日の無料枠はすべて埋まりました。明日また新しい枠が開きます！",
    errGeneric: "現在予約できません。もう一度お試しください。",
  },
  zh: {
    badge: "欢迎礼遇 · 独立于应用许可证",
    title: "VIP 通行证 · 免费 24 小时",
    sub: "在您的设备上并行体验即装即用的 VIP 通道，不影响您现有的播放列表。",
    highlights: ["即装即用", "不影响现有列表", "无绑定"],
    remaining: (n, q) => `今日剩余 ${n} / ${q}`,
    lastOnes: "最后名额！",
    cta: "立即领取",
    noCard: "无需银行卡 · 无绑定",
    formTitle: "我们该通过哪里通知您？",
    formSub: "只需填写昵称和邮箱：我们的团队将在当天（全年无休）为您的设备激活 VIP 通行证，就绪后第一时间通知您。",
    moreFields: "+ 添加 WhatsApp / 电话（可选）",
    name: "您的昵称或称呼 *",
    email: "您的电子邮箱 *",
    phone: "WhatsApp / 电话（可选）",
    optIn: "接收专属优惠与奖励（一键退订）",
    submit: "领取我的免费 24 小时",
    later: "稍后",
    loading: "正在预留您的 VIP 通行证…",
    success: "已预留！",
    pendingTitle: "您的 VIP 通行证已预留",
    pendingSub: "我们的团队会在当天（7天在线）亲自为您激活。激活后您将收到邮件，24 小时倒计时从那时才开始。",
    activeTitle: "您的 VIP 通行证已生效",
    activeSub: "剩余时间",
    write: "联系我们的团队",
    expiredTitle: "您的免费 VIP 通行证已结束",
    expiredSub: "购买 3、6 或 12 个月 VIP 通行证，继续获得协助。",
    seePasses: "查看 VIP 通行证",
    soldTitle: "今日名额已满",
    soldSub: "今天的免费名额已全部领完，明天将开放新名额！",
    errGeneric: "暂时无法预留，请重试。",
  },
  ru: {
    badge: "Приветственный подарок · Дополнительно к лицензии",
    title: "VIP-пропуск · 24 ч бесплатно",
    sub: "Протестируйте наш готовый VIP-доступ параллельно на вашем устройстве — ваши текущие плейлисты не затронуты.",
    highlights: ["Под ключ", "Не трогает ваши плейлисты", "Без обязательств"],
    remaining: (n, q) => `Сегодня ${n} / ${q}`,
    lastOnes: "Последние!",
    cta: "Забрать",
    noCard: "Без карты · Без обязательств",
    formTitle: "Куда сообщить вам?",
    formSub: "Достаточно ника и e-mail: наша команда активирует VIP-пропуск в течение дня (7/7) на вашем устройстве и сразу сообщим.",
    moreFields: "+ Добавить WhatsApp / Телефон (необязательно)",
    name: "Ваш ник или имя *",
    email: "Ваш e-mail *",
    phone: "WhatsApp / Телефон (необязательно)",
    optIn: "Получать эксклюзивные акции и бонусы (отписка в 1 клик)",
    submit: "Получить 24 ч бесплатно",
    later: "Позже",
    loading: "Бронируем ваш VIP-пропуск…",
    success: "Забронировано!",
    pendingTitle: "Ваш VIP-пропуск зарезервирован",
    pendingSub: "Наша команда активирует его лично в течение дня (7/7). Вы получите e-mail, когда он станет активным: отсчёт 24 ч начнётся только тогда.",
    activeTitle: "Ваш VIP-пропуск активен",
    activeSub: "Осталось времени",
    write: "Написать команде",
    expiredTitle: "Бесплатный VIP-пропуск завершён",
    expiredSub: "Продолжите сопровождение с VIP-пропуском на 3, 6 или 12 месяцев.",
    seePasses: "Смотреть VIP-пропуска",
    soldTitle: "Места на сегодня разобраны",
    soldSub: "Все сегодняшние бонусы уже разобрали. Новые места откроются завтра!",
    errGeneric: "Сейчас не удалось забронировать. Попробуйте ещё раз.",
  },
  de: {
    badge: "VIP Flash · Kostenlos",
    title: "VIP Pass · 24 h kostenlos",
    sub: "Probiere unseren VIP-Zugang zusammen mit deinem Setup aus. Playlists bleiben unverändert.",
    highlights: ["Keine Karte", "Keine Verpflichtung", "Playlists intakt"],
    remaining: (n, q) => `${n}/${q} heute`,
    lastOnes: "Letzte Plätze",
    cta: "24 h kostenlos beanspruchen",
    noCard: "Keine Karte · Keine Verpflichtung",
    formTitle: "Erhalte deinen 24 h VIP",
    formSub: "Schnelle Aktivierung 7/7. Bestätigt per E-Mail & Postfach.",
    moreFields: "+ WhatsApp (optional)",
    name: "Spitzname *",
    email: "E-Mail *",
    phone: "WhatsApp / Telefon (optional)",
    optIn: "Exklusive Boni erhalten",
    submit: "Mein 24 h beanspruchen",
    later: "Später",
    loading: "Reservierung…",
    success: "Reserviert!",
    pendingTitle: "24 h VIP Pass reserviert",
    pendingSub: "Wird in Kürze aktiviert (7/7). Der Countdown beginnt mit der Aktivierung.",
    activeTitle: "24 h VIP Pass aktiv",
    activeSub: "Verbleibende Zeit",
    write: "Nachrichten",
    expiredTitle: "24 h VIP Pass beendet",
    expiredSub: "Setze mit einem 3, 6 oder 12-monatigen VIP Pass fort.",
    seePasses: "VIP Pässe ansehen",
    soldTitle: "Heute ausverkauft",
    soldSub: "Frische Plätze öffnen morgen.",
    errGeneric: "Reservierung nicht möglich. Bitte versuche es erneut.",
  },
  it: {
    badge: "VIP Flash · Gratuito",
    title: "Pass VIP · 24 h gratis",
    sub: "Prova il nostro accesso VIP insieme al tuo setup. Le playlist rimangono intatte.",
    highlights: ["Nessuna carta", "Nessun impegno", "Playlist intatte"],
    remaining: (n, q) => `${n}/${q} oggi`,
    lastOnes: "Ultimi posti",
    cta: "Richiedi 24 h gratis",
    noCard: "Nessuna carta · Nessun impegno",
    formTitle: "Ottieni il tuo VIP di 24 h",
    formSub: "Attivazione rapida 7/7. Confermato via email e inbox.",
    moreFields: "+ WhatsApp (opzionale)",
    name: "Soprannome *",
    email: "Email *",
    phone: "WhatsApp / Telefono (opzionale)",
    optIn: "Ricevi bonus esclusivi",
    submit: "Richiedi le mie 24 h",
    later: "Annulla",
    loading: "Riservando…",
    success: "Riservato!",
    pendingTitle: "Pass VIP di 24 h riservato",
    pendingSub: "Attivazione a breve (7/7). Il countdown inizia all'attivazione.",
    activeTitle: "Pass VIP di 24 h attivo",
    activeSub: "Tempo rimanente",
    write: "Messaggi",
    expiredTitle: "Pass VIP di 24 h scaduto",
    expiredSub: "Continua con un Pass VIP di 3, 6 o 12 mesi.",
    seePasses: "Vedi Pass VIP",
    soldTitle: "Esaurito per oggi",
    soldSub: "Nuovi posti disponibili domani.",
    errGeneric: "Impossibile riservare. Riprova per favore.",
  },
  nl: {
    badge: "VIP Flash · Gratis",
    title: "VIP Pas · 24 u gratis",
    sub: "Probeer onze VIP-toegang naast je setup. Playlists blijven intact.",
    highlights: ["Geen kaart", "Geen verplichtingen", "Playlists intact"],
    remaining: (n, q) => `${n}/${q} vandaag`,
    lastOnes: "Laatste plaatsen",
    cta: "Claim 24 u gratis",
    noCard: "Geen kaart · Geen verplichtingen",
    formTitle: "Ontvang je 24 u VIP",
    formSub: "Snelle activatie 7/7. Bevestigd via e-mail & inbox.",
    moreFields: "+ WhatsApp (optioneel)",
    name: "Bijnaam *",
    email: "E-mail *",
    phone: "WhatsApp / Telefoon (optioneel)",
    optIn: "Ontvang exclusieve bonussen",
    submit: "Claim mijn 24 u",
    later: "Annuleren",
    loading: "Reserveren…",
    success: "Gereserveerd!",
    pendingTitle: "24 u VIP Pas gereserveerd",
    pendingSub: "Wordt binnenkort geactiveerd (7/7). De countdown begint bij activatie.",
    activeTitle: "24 u VIP Pas actief",
    activeSub: "Overgebleven tijd",
    write: "Berichten",
    expiredTitle: "24 u VIP Pas verlopen",
    expiredSub: "Ga verder met een VIP Pas van 3, 6 of 12 maanden.",
    seePasses: "Bekijk VIP Passen",
    soldTitle: "Vol voor vandaag",
    soldSub: "Nieuwe plaatsen openen morgen.",
    errGeneric: "Niet mogelijk om te reserveren. Probeer het opnieuw.",
  },
  pl: {
    badge: "VIP Flash · Gratis",
    title: "VIP Pass · 24 godz. gratis",
    sub: "Przetestuj dostęp VIP bez zmian na swoich listach.",
    highlights: ["Bez karty", "Bez zobowiązań", "Listy bez zmian"],
    remaining: (n, q) => `${n}/${q} dzisiaj`,
    lastOnes: "Ostatnie miejsca",
    cta: "Odbierz 24 godz. gratis",
    noCard: "Bez karty · Bez zobowiązań",
    formTitle: "Odbierz 24 godz. VIP",
    formSub: "Szybka aktywacja 7/7. Potwierdzenie e-mailem i w skrzynce.",
    moreFields: "+ WhatsApp (opcjonalnie)",
    name: "Pseudonim *",
    email: "E-mail *",
    phone: "WhatsApp / Telefon (opcjonalnie)",
    optIn: "Otrzymuj ekskluzywne bonusy",
    submit: "Odbierz 24 godz.",
    later: "Anuluj",
    loading: "Rezerwacja…",
    success: "Zarezerwowano!",
    pendingTitle: "VIP Pass 24 godz. zarezerwowany",
    pendingSub: "Aktywacja wkrótce (7/7). Odliczanie zaczyna się po aktywacji.",
    activeTitle: "VIP Pass 24 godz. aktywny",
    activeSub: "Pozostały czas",
    write: "Wiadomości",
    expiredTitle: "VIP Pass 24 godz. wygasł",
    expiredSub: "Kontynuuj z pakietem VIP Pass 3, 6 lub 12 miesięcy.",
    seePasses: "Zobacz VIP Pass",
    soldTitle: "Brak miejsc na dziś",
    soldSub: "Nowe miejsca pojawią się jutro.",
    errGeneric: "Nie udało się zarezerwować. Spróbuj ponownie.",
  },
  tr: {
    badge: "VIP Flash · Ücretsiz",
    title: "VIP Pass · 24 saat ücretsiz",
    sub: "Listelerinize dokunmadan VIP erişimimizi deneyin.",
    highlights: ["Kart yok", "Taahhüt yok", "Listeler korunur"],
    remaining: (n, q) => `Bugün ${n}/${q}`,
    lastOnes: "Son kontenjanlar",
    cta: "24 saat ücretsiz al",
    noCard: "Kart yok · Taahhüt yok",
    formTitle: "24 saatlik VIP'nizi alın",
    formSub: "Hızlı aktivasyon 7/7. E-posta ve gelen kutusuyla onaylanır.",
    moreFields: "+ WhatsApp (isteğe bağlı)",
    name: "Takma ad *",
    email: "E-posta *",
    phone: "WhatsApp / Telefon (isteğe bağlı)",
    optIn: "Özel bonuslar al",
    submit: "24 saatimi al",
    later: "İptal",
    loading: "Ayrılıyor…",
    success: "Ayrıldı!",
    pendingTitle: "24 saatlik VIP Pass ayrıldı",
    pendingSub: "Yakında etkinleştirilecek (7/7). Geri sayım aktivasyonda başlar.",
    activeTitle: "24 saatlik VIP Pass aktif",
    activeSub: "Kalan süre",
    write: "Mesajlar",
    expiredTitle: "24 saatlik VIP Pass sona erdi",
    expiredSub: "3, 6 veya 12 aylık VIP Pass ile devam edin.",
    seePasses: "VIP Pass'ları gör",
    soldTitle: "Bugünlük doldu",
    soldSub: "Yeni kontenjanlar yarın açılır.",
    errGeneric: "Rezervasyon yapılamadı. Tekrar deneyin.",
  },
};

const FEEDBACK_COPY: Record<
  PanelLang,
  {
    prompt: string;
    placeholder: string;
    send: string;
    sending: string;
    sent: string;
    openThread: string;
    subject: string;
    errSend: string;
    chips: [string, string];
    upgradeChip: string;
    upgradeCta: string;
  }
> = {
  fr: {
    prompt: "Comment se passe votre essai ? Envoyez-nous votre retour directement ici :",
    placeholder: "Écrivez votre message ou retour à l'équipe…",
    send: "Envoyer",
    sending: "Envoi…",
    sent: "Message envoyé ! Notre équipe vous répond très vite.",
    openThread: "Voir mes messages",
    subject: "Retour Pass VIP offert",
    errSend: "Impossible d'envoyer le message.",
    chips: ["Tout fonctionne parfaitement 👍", "J'ai besoin d'aide"],
    upgradeChip: "Passer au Pass VIP (3, 6 ou 12 mois) →",
    upgradeCta: "Voir les Pass VIP (3, 6 ou 12 mois)",
  },
  en: {
    prompt: "How is your test going? Send us your feedback directly here:",
    placeholder: "Write your message or feedback to our team…",
    send: "Send",
    sending: "Sending…",
    sent: "Message sent! Our team will reply very soon.",
    openThread: "View my messages",
    subject: "Free VIP Pass feedback",
    errSend: "Unable to send message.",
    chips: ["Everything works great 👍", "I need help setting up"],
    upgradeChip: "Upgrade to a VIP Pass (3, 6 or 12 months) →",
    upgradeCta: "See VIP Passes (3, 6 or 12 months)",
  },
  es: {
    prompt: "¿Cómo va tu prueba? Envíanos tu opinión directamente aquí:",
    placeholder: "Escribe tu mensaje o comentario al equipo…",
    send: "Enviar",
    sending: "Enviando…",
    sent: "¡Mensaje enviado! Nuestro equipo te responderá muy pronto.",
    openThread: "Ver mis mensajes",
    subject: "Opinión Pase VIP gratis",
    errSend: "No se pudo enviar el mensaje.",
    chips: ["Todo funciona perfecto 👍", "Necesito ayuda"],
    upgradeChip: "Pasar al Pase VIP (3, 6 o 12 meses) →",
    upgradeCta: "Ver Pases VIP (3, 6 o 12 meses)",
  },
  pt: {
    prompt: "Como está o seu teste? Envie seu feedback diretamente aqui:",
    placeholder: "Escreva sua mensagem ou feedback para a equipe…",
    send: "Enviar",
    sending: "Enviando…",
    sent: "Mensagem enviada! Nossa equipe responderá em breve.",
    openThread: "Ver minhas mensagens",
    subject: "Feedback Passe VIP grátis",
    errSend: "Não foi possível enviar a mensagem.",
    chips: ["Tudo funcionando perfeitamente 👍", "Preciso de ajuda"],
    upgradeChip: "Mudar para o Passe VIP (3, 6 ou 12 meses) →",
    upgradeCta: "Ver Passes VIP (3, 6 ou 12 meses)",
  },
  ar: {
    prompt: "كيف تسير تجربتك؟ أرسل لنا رأيك مباشرة هنا:",
    placeholder: "اكتب رسالتك أو ملاحظتك للفريق…",
    send: "إرسال",
    sending: "جاري الإرسال…",
    sent: "تم إرسال الرسالة! سيرد عليك فريقنا قريباً.",
    openThread: "عرض رسائلي",
    subject: "ملاحظات بطاقة VIP المجانية",
    errSend: "تعذر إرسال الرسالة.",
    chips: ["كل شيء يعمل بشكل ممتاز 👍", "أحتاج مساعدة"],
    upgradeChip: "الانتقال إلى بطاقة VIP (3 أو 6 أو 12 شهراً) ←",
    upgradeCta: "عرض بطاقات VIP (3 أو 6 أو 12 شهراً)",
  },
  ja: {
    prompt: "お試しはいかがでしょうか？ご感想やご質問をこちらから直接お送りください：",
    placeholder: "チームへのメッセージやご感想を入力…",
    send: "送信",
    sending: "送信中…",
    sent: "送信しました！担当チームよりすぐにお返事します。",
    openThread: "メッセージを見る",
    subject: "無料VIPパスのご感想",
    errSend: "メッセージを送信できませんでした。",
    chips: ["問題なく動作しています 👍", "設定のサポートが必要"],
    upgradeChip: "VIPパス（3・6・12ヶ月）へアップグレード →",
    upgradeCta: "VIPパスを見る（3・6・12ヶ月）",
  },
  zh: {
    prompt: "您的体验如何？欢迎直接在这里给我们留言反馈：",
    placeholder: "输入您的消息或反馈给团队…",
    send: "发送",
    sending: "发送中…",
    sent: "消息已发送！我们的团队会尽快回复您。",
    openThread: "查看我的消息",
    subject: "免费 VIP 通行证反馈",
    errSend: "无法发送消息。",
    chips: ["一切运行非常流畅 👍", "我需要配置帮助"],
    upgradeChip: "升级 VIP 通行证（3、6 或 12 个月）→",
    upgradeCta: "查看 VIP 通行证（3、6 或 12 个月）",
  },
  ru: {
    prompt: "Как проходит тест? Напишите нам отзыв или вопрос прямо здесь:",
    placeholder: "Напишите сообщение или отзыв команде…",
    send: "Отправить",
    sending: "Отправка…",
    sent: "Сообщение отправлено! Наша команда скоро ответит.",
    openThread: "Мои сообщения",
    subject: "Отзыв о бесплатном VIP-пропуске",
    errSend: "Не удалось отправить сообщение.",
    chips: ["Всё работает отлично 👍", "Нужна помощь с настройкой"],
    upgradeChip: "Перейти на VIP-пропуск (3, 6 или 12 мес.) →",
    upgradeCta: "Смотреть VIP-пропуска (3, 6 или 12 мес.)",
  },
  de: {
    prompt: "Wie läuft dein Test? Schicke uns dein Feedback direkt hier:",
    placeholder: "Schreibe deine Nachricht oder dein Feedback an unser Team…",
    send: "Senden",
    sending: "Wird gesendet…",
    sent: "Nachricht gesendet! Unser Team wird dir sehr bald antworten.",
    openThread: "Meine Nachrichten ansehen",
    subject: "Feedback zum kostenlosen VIP-Pass",
    errSend: "Nachricht konnte nicht gesendet werden.",
    chips: ["Alles funktioniert großartig 👍", "Ich benötige Hilfe bei der Einrichtung"],
    upgradeChip: "Upgrade auf einen VIP-Pass (3, 6 oder 12 Monate) →",
    upgradeCta: "VIP-Pässe ansehen (3, 6 oder 12 Monate)",
  },
  it: {
    prompt: "Come sta andando il tuo test? Inviaci il tuo feedback direttamente qui:",
    placeholder: "Scrivi il tuo messaggio o feedback al nostro team…",
    send: "Invia",
    sending: "Invio in corso…",
    sent: "Messaggio inviato! Il nostro team risponderà molto presto.",
    openThread: "Visualizza i miei messaggi",
    subject: "Feedback sul pass VIP gratuito",
    errSend: "Impossibile inviare il messaggio.",
    chips: ["Tutto funziona alla grande 👍", "Ho bisogno di aiuto per la configurazione"],
    upgradeChip: "Aggiorna a un pass VIP (3, 6 o 12 mesi) →",
    upgradeCta: "Vedi pass VIP (3, 6 o 12 mesi)",
  },
  nl: {
    prompt: "Hoe gaat je test? Stuur ons hier je feedback rechtstreeks:",
    placeholder: "Schrijf je bericht of feedback aan ons team…",
    send: "Verzenden",
    sending: "Verzenden…",
    sent: "Bericht verzonden! Ons team zal zeer snel reageren.",
    openThread: "Bekijk mijn berichten",
    subject: "Feedback over gratis VIP-pas",
    errSend: "Bericht kon niet worden verzonden.",
    chips: ["Alles werkt geweldig 👍", "Ik heb hulp nodig bij het instellen"],
    upgradeChip: "Upgrade naar een VIP-pas (3, 6 of 12 maanden) →",
    upgradeCta: "Bekijk VIP-passen (3, 6 of 12 maanden)",
  },
  pl: {
    prompt: "Jak przebiega test? Wyślij nam swoją opinię tutaj:",
    placeholder: "Napisz wiadomość lub opinię do naszego zespołu…",
    send: "Wyślij",
    sending: "Wysyłanie…",
    sent: "Wiadomość wysłana! Nasz zespół wkrótce odpowie.",
    openThread: "Zobacz moje wiadomości",
    subject: "Opinia o darmowym VIP Pass",
    errSend: "Nie udało się wysłać wiadomości.",
    chips: ["Wszystko działa świetnie 👍", "Potrzebuję pomocy w konfiguracji"],
    upgradeChip: "Przejdź na VIP Pass (3, 6 lub 12 mies.) →",
    upgradeCta: "Zobacz VIP Pass (3, 6 lub 12 mies.)",
  },
  tr: {
    prompt: "Denemeniz nasıl gidiyor? Görüşünüzü buradan iletin:",
    placeholder: "Ekibimize mesajınızı veya geri bildiriminizi yazın…",
    send: "Gönder",
    sending: "Gönderiliyor…",
    sent: "Mesaj gönderildi! Ekibimiz kısa süre içinde yanıt verecektir.",
    openThread: "Mesajlarımı gör",
    subject: "Ücretsiz VIP Pass geri bildirimi",
    errSend: "Mesaj gönderilemedi.",
    chips: ["Her şey harika çalışıyor 👍", "Kurulum için yardıma ihtiyacım var"],
    upgradeChip: "VIP Pass'a geç (3, 6 veya 12 ay) →",
    upgradeCta: "VIP Pass'ları gör (3, 6 veya 12 ay)",
  },
};

const SPARKS = Array.from({ length: 16 }, (_, i) => {
  const angle = (i / 16) * Math.PI * 2;
  const dist = 90 + (i % 4) * 28;
  return {
    sx: `${Math.round(Math.cos(angle) * dist)}px`,
    sy: `${Math.round(Math.sin(angle) * dist)}px`,
    delay: `${(i % 5) * 0.06}s`,
    size: 8 + (i % 3) * 4,
  };
});

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export function VipBonusBubble({
  lang,
  initialState,
  defaultName,
  defaultEmail,
  defaultPhone,
  openFormSignal,
  onOpenMessages,
  onOpenCatalog,
  onClaimed,
}: {
  lang: PanelLang;
  initialState?: BonusState | null;
  defaultName?: string;
  defaultEmail?: string;
  defaultPhone?: string;
  openFormSignal?: number;
  onOpenMessages: () => void;
  onOpenCatalog?: () => void;
  onClaimed?: () => void;
}) {
  const c = COPY[lang] || COPY.fr;
  const [state, setState] = useState<BonusState | null>(initialState ?? null);
  const [formOpen, setFormOpen] = useState(false);
  const [showOptional, setShowOptional] = useState(false);
  const [name, setName] = useState(defaultName || "");
  const [email, setEmail] = useState(defaultEmail || "");
  const [phone, setPhone] = useState(defaultPhone || "");
  const [optIn, setOptIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [celebrate, setCelebrate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [popKey, setPopKey] = useState(0);
  const lastRemaining = useRef<number | null>(null);
  const ctaTrackedRef = useRef(false);
  const fb = FEEDBACK_COPY[lang] || FEEDBACK_COPY.fr;
  const [fbText, setFbText] = useState("");
  const [fbBusy, setFbBusy] = useState(false);
  const [fbSent, setFbSent] = useState(false);
  const [fbErr, setFbErr] = useState<string | null>(null);

  useEffect(() => {
    if (initialState) {
      setState((prev) => prev ?? initialState);
    }
  }, [initialState]);

  useEffect(() => {
    if (!openFormSignal) return;
    if (!state?.claim && (state?.remaining ?? 0) > 0) {
      setError(null);
      setFormOpen(true);
    }
  }, [openFormSignal, state?.claim, state?.remaining]);

  async function sendFeedback(textOverride?: string) {
    const clean = (textOverride ?? fbText).trim();
    if (!clean || fbBusy) return;
    setFbBusy(true);
    setFbErr(null);
    try {
      const res = await fetch("/api/vip/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: fb.subject,
          message: clean,
          email: email.trim() || defaultEmail || undefined,
          lang,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFbErr(json.error || fb.errSend);
      } else {
        setFbText("");
        setFbSent(true);
      }
    } catch {
      setFbErr(fb.errSend);
    } finally {
      setFbBusy(false);
    }
  }

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/vip/bonus", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as BonusState;
      setState(json);
    } catch {
      // silent: the bubble simply keeps its last known state
    }
  }, []);

  useEffect(() => {
    if (!initialState) {
      void load();
    }
    // Note: /api/vip/bonus is retired (always returns { enabled: false, ended: true, claim: null }),
    // so no background polling interval is needed.
  }, [load, initialState]);

  useEffect(() => {
    if (defaultName && !name) setName(defaultName);
    if (defaultEmail && !email) setEmail(defaultEmail);
    if (defaultPhone && !phone) setPhone(defaultPhone);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultName, defaultEmail, defaultPhone]);

  // Flash the counter whenever someone else claims a bonus
  useEffect(() => {
    if (typeof state?.remaining !== "number") return;
    if (lastRemaining.current !== null && lastRemaining.current !== state.remaining) {
      setPopKey((k) => k + 1);
    }
    lastRemaining.current = state.remaining;
  }, [state?.remaining]);

  const active = state?.claim?.status === "active";
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [active]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    const started = Date.now();
    try {
      const res = await fetch("/api/vip/bonus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim() || undefined,
          email: email.trim(),
          phone: phone.trim() || undefined,
          marketing_opt_in: optIn,
          lang,
        }),
      });
      const json = await res.json().catch(() => ({}));
      // Brief deliberate loading feedback without slowing down mobile users
      const wait = Math.max(0, 700 - (Date.now() - started));
      if (wait) await new Promise((r) => setTimeout(r, wait));
      if (!res.ok) {
        setError(json.error || c.errGeneric);
        if (json.code) void load();
        return;
      }
      setState(json as BonusState);
      setFormOpen(false);
      setCelebrate(true);
      onClaimed?.();
      window.setTimeout(() => setCelebrate(false), 2600);
    } catch {
      setError(c.errGeneric);
    } finally {
      setBusy(false);
    }
  }

  if (!state?.enabled) return null;
  const claim = state.claim || null;
  const quota = state.quota || 10;
  const remaining = state.remaining ?? 0;
  if (state.ended && !claim) return null;

  const shell =
    "vip-bento-card flex h-full flex-col justify-between rounded-[24px] border border-amber-300/25 bg-gradient-to-br from-amber-300/[0.09] via-[#0b1324]/85 to-fuchsia-400/[0.06] p-5 backdrop-blur-2xl";

  const sparkles = celebrate && (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-20">
      {SPARKS.map((s, i) => (
        <span
          key={i}
          className="bonus-spark"
          style={{
            ["--sx" as string]: s.sx,
            ["--sy" as string]: s.sy,
            animationDelay: s.delay,
            width: s.size,
            height: s.size,
          }}
        >
          <Sparkles className="h-full w-full text-amber-300" />
        </span>
      ))}
    </div>
  );

  // SOLD OUT (no claim)
  if (!claim && remaining <= 0) {
    return (
      <section className={`${shell} opacity-80`}>
        <div className="flex items-center gap-3">
          <Gift className="h-5 w-5 shrink-0 text-[#8e9bb5]" />
          <div>
            <p className="text-sm font-semibold text-white">{c.soldTitle}</p>
            <p className="mt-0.5 text-xs text-[#8e9bb5]">{c.soldSub}</p>
          </div>
        </div>
      </section>
    );
  }

  // ACTIVE → countdown
  if (claim?.status === "active" && claim.ends_at) {
    const endMs = new Date(claim.ends_at).getTime();
    const startMs = claim.activated_at ? new Date(claim.activated_at).getTime() : endMs - 24 * 3600_000;
    const totalMs = Math.max(endMs - startMs, 1);
    const isLongPass = totalMs > 48 * 3600_000;
    const left = Math.max(endMs - now, 0);
    const pct = Math.min(100, Math.max(0, (left / totalMs) * 100));
    const days = Math.floor(left / 86_400_000);
    const h = Math.floor((left % (isLongPass ? 86_400_000 : Number.MAX_SAFE_INTEGER)) / 3600_000);
    const m = Math.floor((left % 3600_000) / 60_000);
    const s = Math.floor((left % 60_000) / 1000);
    const dayUnit = lang === "fr" ? "j" : lang === "de" ? "T" : "d";
    const activeTitle = isLongPass
      ? lang === "fr"
        ? "Pass & essai 1 mois en cours"
        : lang === "en"
          ? "1-month VIP Pass & trial active"
          : c.activeTitle.replace(/24\s*h/i, "1 month")
      : c.activeTitle;
    return (
      <section id="vip-bonus-bubble" className={`${shell} bonus-glow !rounded-[22px] !px-5 !py-3.5`}>
        {sparkles}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              <span>{activeTitle}</span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-[11px] text-[#8e9bb5]">{c.activeSub}</span>
              <span className="mac-mono text-xl font-semibold tracking-tight text-white sm:text-2xl" data-no-i18n>
                {isLongPass && days > 0
                  ? `${days}${dayUnit} ${pad(h)}:${pad(m)}:${pad(s)}`
                  : `${pad(Math.floor(left / 3600_000))}:${pad(m)}:${pad(s)}`}
              </span>
            </div>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            {onOpenCatalog && (
              <button
                type="button"
                onClick={onOpenCatalog}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#060911] shadow-[0_10px_28px_-10px_rgba(251,191,36,0.55)] transition hover:bg-white/90 sm:w-auto"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {fb.upgradeCta}
              </button>
            )}
            <button
              type="button"
              onClick={onOpenMessages}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-white/[0.14] sm:w-auto"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              {c.write}
            </button>
          </div>
        </div>
        <div className="mt-2.5 h-1 overflow-hidden rounded-full bg-white/10">
          <div className="h-full rounded-full bg-gradient-to-r from-emerald-300 to-amber-300 transition-[width] duration-1000" style={{ width: `${pct}%` }} />
        </div>

        {/* Inline quick feedback / direct message box */}
        <div className="mt-2.5 border-t border-white/10 pt-2.5">
          {fbSent ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                {fb.sent}
              </span>
              <button
                type="button"
                onClick={onOpenMessages}
                className="font-semibold text-white underline underline-offset-2 hover:text-emerald-100"
              >
                {fb.openThread}
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[11px] font-medium text-[#c5d9e8]">{fb.prompt}</span>
                {fb.chips.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    disabled={fbBusy}
                    onClick={() => void sendFeedback(chip)}
                    className="rounded-full border border-white/12 bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium text-white/90 transition hover:border-amber-300/40 hover:bg-amber-300/15 hover:text-white disabled:opacity-50"
                  >
                    {chip}
                  </button>
                ))}
                {onOpenCatalog && (
                  <button
                    type="button"
                    onClick={onOpenCatalog}
                    className="rounded-full border border-amber-300/40 bg-amber-300/15 px-2.5 py-1 text-[11px] font-semibold text-amber-100 transition hover:bg-amber-300/25 hover:text-white"
                  >
                    {fb.upgradeChip}
                  </button>
                )}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendFeedback();
                }}
                className="flex w-full gap-2 sm:flex-row lg:max-w-sm lg:shrink-0"
              >
                <input
                  value={fbText}
                  onChange={(e) => setFbText(e.target.value)}
                  placeholder={fb.placeholder}
                  maxLength={1000}
                  className="w-full flex-1 rounded-full border border-white/12 bg-black/25 px-3.5 py-1.5 text-xs text-white outline-none placeholder:text-[#6e7e99] focus:border-amber-300/60"
                />
                <button
                  type="submit"
                  disabled={fbBusy || fbText.trim().length < 2}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-[#060911] transition hover:bg-white/90 disabled:opacity-40"
                >
                  {fbBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                  {fbBusy ? fb.sending : fb.send}
                </button>
              </form>
              {fbErr && <p className="text-[11px] text-rose-300">{fbErr}</p>}
            </div>
          )}
        </div>
      </section>
    );
  }

  // PENDING → waiting for team activation
  if (claim?.status === "pending") {
    return (
      <section id="vip-bonus-bubble" className={`${shell} bonus-glow !rounded-[22px] !px-5 !py-3.5`}>
        {sparkles}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-300/60" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-amber-300" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white">
                {celebrate ? `${c.success} 🎉 ` : ""}
                {c.pendingTitle}
              </p>
              <p className="mt-0.5 text-xs leading-snug text-[#8e9bb5]">{c.pendingSub}</p>
            </div>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            {onOpenCatalog && (
              <button
                type="button"
                onClick={onOpenCatalog}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#060911] transition hover:bg-white/90 sm:w-auto"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {c.seePasses}
              </button>
            )}
            <button
              type="button"
              onClick={onOpenMessages}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-full border border-white/12 bg-white/[0.05] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-white/[0.12] sm:w-auto"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              {c.write}
            </button>
          </div>
        </div>
      </section>
    );
  }

  // EXPIRED → upsell directly to 3 / 6 / 12-month VIP Passes
  if (claim?.status === "expired") {
    return (
      <section className={`${shell} bonus-glow !rounded-[22px] !px-5 !py-3.5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white">{c.expiredTitle}</p>
            <p className="mt-0.5 text-xs text-[#8e9bb5]">{c.expiredSub}</p>
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            {onOpenCatalog && (
              <button
                type="button"
                onClick={onOpenCatalog}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#060911] transition hover:bg-white/90 sm:w-auto"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {fb.upgradeCta}
              </button>
            )}
          </div>
        </div>
      </section>
    );
  }

  // OFFER (no claim yet)
  const low = remaining <= 3;
  const fillPct = Math.max(4, Math.round((remaining / quota) * 100));

  return (
    <section id="vip-bonus-bubble" className={`${shell} bonus-glow`}>
      {sparkles}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-amber-300/10 blur-3xl"
      />

      {!formOpen && !busy && (
        <div className="relative z-10 flex h-full flex-col justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-amber-300/12 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-200">
                <Sparkles className="h-3 w-3 shrink-0" />
                {isChristmasSeason() ? `🎄 ${c.badge}` : c.badge}
              </span>
              <span
                key={popKey}
                className={`text-[11px] font-semibold tabular-nums ${low ? "text-rose-300" : "text-amber-200/90"} ${popKey ? "bonus-pop" : ""}`}
              >
                {c.remaining(remaining, quota)}
              </span>
            </div>
            <h2 className="mt-3 text-lg font-semibold tracking-tight text-white sm:text-xl">{c.title}</h2>
            <p className="mt-1 text-xs leading-relaxed text-[#a8bcd6]">{c.sub}</p>
          </div>

          <div>
            <div className="relative h-1.5 overflow-hidden rounded-full bg-white/10">
              <div
                className={`bonus-shimmer relative h-full overflow-hidden rounded-full transition-[width] duration-700 ${
                  low ? "bg-gradient-to-r from-rose-400 to-orange-300" : "bg-gradient-to-r from-amber-300 to-fuchsia-300"
                }`}
                style={{ width: `${fillPct}%` }}
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setFormOpen(true);
                if (!ctaTrackedRef.current) {
                  ctaTrackedRef.current = true;
                  void fetch("/api/vip/bonus", {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ action: "cta_clicked", lang }),
                  }).catch(() => {});
                }
              }}
              className="cta-sweep mt-3.5 inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-[#060911] shadow-[0_10px_28px_-10px_rgba(251,191,36,0.6)] transition hover:bg-white/90 active:scale-[0.98]"
            >
              <Gift className="h-3.5 w-3.5" />
              {c.cta}
            </button>
          </div>
        </div>
      )}

      {busy && (
        <div className="relative z-10 py-4 text-center">
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-amber-300" />
          <p className="mt-3 text-sm font-semibold text-white">{c.loading}</p>
          <div className="mx-auto mt-4 h-2 max-w-xs overflow-hidden rounded-full bg-white/10">
            <div className="bonus-loadbar bonus-shimmer relative h-full overflow-hidden rounded-full bg-gradient-to-r from-amber-300 to-fuchsia-300" />
          </div>
        </div>
      )}

      {formOpen && !busy && (
        <form onSubmit={submit} className="relative z-10 space-y-3">
          <div>
            <h2 className="text-base font-semibold text-white sm:text-lg">{c.formTitle}</h2>
            <p className="mt-1 text-xs leading-relaxed text-[#a8bcd6]">{c.formSub}</p>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <input
              required
              autoFocus
              minLength={2}
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={c.name}
              autoComplete="nickname"
              className="w-full rounded-xl border border-white/15 bg-black/30 px-3.5 py-3 text-[16px] text-white outline-none placeholder:text-[#6e7e99] focus:border-amber-300/70 sm:py-2.5 sm:text-sm"
            />
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={c.email}
              autoComplete="email"
              className="w-full rounded-xl border border-white/15 bg-black/30 px-3.5 py-3 text-[16px] text-white outline-none placeholder:text-[#6e7e99] focus:border-amber-300/70 sm:py-2.5 sm:text-sm"
            />
          </div>
          {showOptional ? (
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder={c.phone}
              autoComplete="tel"
              className="w-full rounded-xl border border-white/12 bg-black/25 px-3.5 py-2.5 text-[16px] text-white outline-none placeholder:text-[#6e7e99] focus:border-amber-300/60 sm:text-sm"
            />
          ) : (
            <button
              type="button"
              onClick={() => setShowOptional(true)}
              className="text-left text-[11px] font-medium text-[#8e9bb5] transition hover:text-amber-200"
            >
              {c.moreFields}
            </button>
          )}
          <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-[#a8bcd6]">
            <input
              type="checkbox"
              checked={optIn}
              onChange={(e) => setOptIn(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-amber-300"
            />
            <span>{c.optIn}</span>
          </label>
          {error && <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-xs text-rose-200">{error}</p>}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="submit"
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-white px-5 py-3 text-sm font-semibold text-[#060911] transition hover:bg-white/90 active:scale-[0.98] sm:flex-none"
            >
              <Clock className="h-4 w-4" />
              {c.submit}
            </button>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-full px-4 py-3 text-xs font-medium text-[#8e9bb5] transition hover:text-white"
            >
              {c.later}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

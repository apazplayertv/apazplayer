"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronRight,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  KeyRound,
  ListVideo,
  Loader2,
  Lock,
  Mail,
  MessageCircle,
  MessageSquare,
  Paperclip,
  Pencil,
  Phone,
  Plus,
  Send,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  Tv,
  User,
  X,
} from "lucide-react";
import type { PanelLang } from "@/lib/i18n";
import {
  MessageAttachmentsView,
  PendingAttachmentsStrip,
} from "@/components/MessageAttachments";
import {
  ALLOWED_ATTACHMENT_ACCEPT,
  parseMessageAttachments,
  type MessageAttachment,
} from "@/lib/support-attachments";
import {
  getLicenseImagePath,
  getLocalizedPortalMultiPack,
  PORTAL_MULTI_PACKS,
  type PortalPlanCode,
} from "@/lib/portal-packs";
import {
  PortalCartDrawer,
  type CartContact,
  type CartEntry,
} from "@/components/PortalCartDrawer";
import { VipInstallAppBanner } from "@/components/VipInstallAppBanner";

export interface MemberDeviceSummary {
  id: string;
  mac_address: string;
  platform: string;
  app_version: string;
  effective_status: string;
  days_remaining: number | null;
  trial_ends_at: string;
  license_expires_at: string | null;
  playlists_count: number;
  local_sources_count: number;
  portal_url: string;
}

export interface MemberContactInfo {
  email: string | null;
  name: string | null;
  phone: string | null;
}

export interface MemberMePayload {
  code: string;
  customer_email: string | null;
  contact?: MemberContactInfo | null;
  device: MemberDeviceSummary | null;
  pack_vouchers?: Array<{
    code: string;
    plan: string;
    redeemed_at: string | null;
    created_at: string;
  }>;
  unread_messages: number;
  tickets_count: number;
}

interface ThreadMessage {
  id: string;
  sender: "user" | "admin";
  body: string;
  created_at: string;
}

interface MemberThread {
  id: string;
  ticket_code: string;
  subject: string;
  status: string;
  unread_by_user: boolean;
  unread_by_admin?: boolean;
  updated_at: string;
  messages: ThreadMessage[];
}

const HUB_COPY: Record<
  PanelLang,
  {
    heroBadge: string;
    welcomeTitle: string;
    welcomeSub: string;
    memberCodeLabel: string;
    macLabel: string;
    licenseLabel: string;
    playlistsLabel: string;
    statusLifetime: string;
    status1y: string;
    statusTrial: string;
    statusExpired: string;
    playlistsActive: string;
    playlistsNone: string;
    shopBtn: string;
    msgQuickBtn: string;
    unreadBanner: string;
    unreadBtn: string;
    universesTitle: string;
    universesSub: string;
    uSportsTitle: string;
    uSportsSub: string;
    uCinemaTitle: string;
    uCinemaSub: string;
    uSeriesTitle: string;
    uSeriesSub: string;
    uFamilyTitle: string;
    uFamilySub: string;
    platformsStripLabel: string;
    servicesTitle: string;
    msgCardTitle: string;
    msgCardSub: string;
    msgCardBtn: string;
    portalCardTitle: string;
    portalCardSub: string;
    portalCardBtn: string;
    updateCardTitle: string;
    updateCardSub: string;
    updateCardBtn: string;
    guideTitle: string;
    step1Title: string;
    step1Desc: string;
    step2Title: string;
    step2DescEmpty: string;
    step2DescReady: string;
    step3Title: string;
    step3Desc: string;
    inboxTitle: string;
    inboxSub: string;
    newMsgBtn: string;
    noThreads: string;
    subjectPlaceholder: string;
    emailPlaceholder: string;
    messagePlaceholder: string;
    replyPlaceholder: string;
    sendBtn: string;
    sending: string;
    teamName: string;
    youLabel: string;
    statusOpen: string;
    statusProgress: string;
    statusResolved: string;
  }
> = {
  fr: {
    heroBadge: "ESPACE MEMBRE PRIVÉ · APAZPLAYER",
    welcomeTitle: "Bienvenue dans votre Espace Membre",
    welcomeSub:
      "Votre hub personnel : suivez votre appareil, gérez vos playlists et échangez en direct avec notre équipe.",
    memberCodeLabel: "Code Membre",
    macLabel: "Adresse MAC",
    licenseLabel: "Licence App",
    playlistsLabel: "Playlists",
    statusLifetime: "Licence À Vie",
    status1y: "Licence 1 An",
    statusTrial: "Essai gratuit",
    statusExpired: "Expirée",
    playlistsActive: "active(s)",
    playlistsNone: "À configurer",
    shopBtn: "Outils Membre",
    msgQuickBtn: "Écrire à notre équipe",
    unreadBanner: "Notre équipe vous a répondu dans votre messagerie !",
    unreadBtn: "Lire la réponse",
    universesTitle: "Compatibilité de votre lecteur",
    universesSub: "Profitez de vos propres playlists M3U / Xtream en 4K HDR sur tous vos écrans.",
    uSportsTitle: "Lecture fluide 4K",
    uSportsSub: "Décodage matériel haute fluidité pour vos flux en direct",
    uCinemaTitle: "Cinéma & 4K HDR",
    uCinemaSub: "Prise en charge des pistes audio multiples et sous-titres",
    uSeriesTitle: "Organisation Séries",
    uSeriesSub: "Classement par saisons, reprise de lecture et favoris",
    uFamilyTitle: "Contrôle parental",
    uFamilySub: "Verrouillage par code PIN et gestion multi-écrans",
    platformsStripLabel: "Compatibilité multi-écrans",
    servicesTitle: "Outils & services de votre compte",
    msgCardTitle: "Messagerie directe",
    msgCardSub:
      "Une question sur la configuration de votre appareil, vos playlists ou votre licence ? Écrivez directement à notre équipe 7j/7.",
    msgCardBtn: "Ouvrir ma Messagerie",
    portalCardTitle: "Portail Playlists & Licence",
    portalCardSub:
      "Ajoutez ou modifiez vos playlists M3U / Xtream en 20 secondes sur votre appareil (connexion pré-remplie).",
    portalCardBtn: "Ouvrir mon Portail",
    updateCardTitle: "Dernière version ApazPlayer",
    updateCardSub:
      "Téléchargez la mise à jour la plus récente pour Windows, Android TV, PlayStation 5 ou Smart TV.",
    updateCardBtn: "Voir les téléchargements",
    guideTitle: "Bien démarrer en 3 étapes",
    step1Title: "1. Application connectée",
    step1Desc: "Votre appareil est reconnu et synchronisé avec votre Code Membre personnel.",
    step2Title: "2. Vos playlists M3U / Xtream",
    step2DescEmpty:
      "Aucune playlist détectée pour le moment : ajoutez votre propre lien M3U ou compte Xtream dans le Portail.",
    step2DescReady: "Playlist déjà active sur votre appareil — tout est prêt pour profiter en 4K.",
    step3Title: "3. Assistance prioritaire",
    step3Desc: "Besoin d’un conseil sur la configuration ou votre appareil ? Notre équipe répond directement dans Messagerie.",
    inboxTitle: "Messagerie directe ApazPlayer",
    inboxSub: "Échangez directement avec notre équipe. Vos messages sont automatiquement liés à votre appareil.",
    newMsgBtn: "Nouveau message",
    noThreads: "Aucune conversation pour le moment. Cliquez sur « Nouveau message » pour nous écrire !",
    subjectPlaceholder: "Objet (ex. Aide configuration, licence, appareil…)",
    emailPlaceholder: "Votre e-mail (optionnel, pour recevoir une alerte par mail)",
    messagePlaceholder: "Écrivez votre message ici…",
    replyPlaceholder: "Écrire une réponse…",
    sendBtn: "Envoyer",
    sending: "Envoi…",
    teamName: "Équipe ApazPlayer",
    youLabel: "Vous",
    statusOpen: "Ouvert",
    statusProgress: "En cours",
    statusResolved: "Résolu",
  },
  en: {
    heroBadge: "PRIVATE MEMBER AREA · APAZPLAYER",
    welcomeTitle: "Welcome to your Member Area",
    welcomeSub:
      "Your personal hub: check your device status, manage your playlists, and message our support team directly.",
    memberCodeLabel: "Member Code",
    macLabel: "MAC Address",
    licenseLabel: "App License",
    playlistsLabel: "Playlists",
    statusLifetime: "Lifetime License",
    status1y: "1-Year License",
    statusTrial: "Free Trial",
    statusExpired: "Expired",
    playlistsActive: "active",
    playlistsNone: "Not set yet",
    shopBtn: "Member Tools",
    msgQuickBtn: "Message our team",
    unreadBanner: "Our team replied to your message!",
    unreadBtn: "Read reply",
    universesTitle: "Your player capabilities",
    universesSub: "Enjoy your own M3U / Xtream playlists in 4K HDR across all your screens.",
    uSportsTitle: "Smooth 4K Playback",
    uSportsSub: "Hardware-accelerated decoding for your live streams",
    uCinemaTitle: "Cinema & 4K HDR",
    uCinemaSub: "Multi-audio tracks and subtitles support",
    uSeriesTitle: "Series Organization",
    uSeriesSub: "Seasons grouping, resume playback, and favorites",
    uFamilyTitle: "Parental Control",
    uFamilySub: "PIN protection and multi-screen management",
    platformsStripLabel: "Multi-screen compatibility",
    servicesTitle: "Your member tools & services",
    msgCardTitle: "Direct Messaging",
    msgCardSub:
      "Have a question about device setup, playlists, or your license? Message our team directly 7/7.",
    msgCardBtn: "Open Messaging",
    portalCardTitle: "Playlists & License Portal",
    portalCardSub:
      "Add or update your M3U / Xtream playlists in 20 seconds on your device (pre-filled login).",
    portalCardBtn: "Open my Portal",
    updateCardTitle: "Latest ApazPlayer Version",
    updateCardSub:
      "Download the latest release for Windows, Android TV, PlayStation 5, or Smart TV.",
    updateCardBtn: "View downloads",
    guideTitle: "Quick start in 3 steps",
    step1Title: "1. App connected",
    step1Desc: "Your device is recognized and linked to your personal Member Code.",
    step2Title: "2. Your M3U / Xtream playlists",
    step2DescEmpty:
      "No playlist detected yet: add your own M3U link or Xtream account in the Portal.",
    step2DescReady: "Playlist active on your device — you are all set to stream in 4K.",
    step3Title: "3. Priority assistance",
    step3Desc: "Need help with setup or your license? Message us directly in Messages.",
    inboxTitle: "ApazPlayer Direct Messaging",
    inboxSub: "Chat directly with our support team. Your messages are automatically linked to your device.",
    newMsgBtn: "New message",
    noThreads: "No conversations yet. Click “New message” to contact our team!",
    subjectPlaceholder: "Subject (e.g. Setup help, license, device…)",
    emailPlaceholder: "Your email (optional, for reply notifications)",
    messagePlaceholder: "Write your message here…",
    replyPlaceholder: "Write a reply…",
    sendBtn: "Send",
    sending: "Sending…",
    teamName: "ApazPlayer Team",
    youLabel: "You",
    statusOpen: "Open",
    statusProgress: "In progress",
    statusResolved: "Resolved",
  },
  es: {
    heroBadge: "ÁREA PRIVADA DE MIEMBRO · APAZPLAYER",
    welcomeTitle: "Bienvenido a tu Área de Miembro",
    welcomeSub:
      "Tu espacio personal: consulta tu dispositivo, gestiona tus playlists y escribe directamente a nuestro equipo.",
    memberCodeLabel: "Código de Miembro",
    macLabel: "Dirección MAC",
    licenseLabel: "Licencia App",
    playlistsLabel: "Playlists",
    statusLifetime: "Licencia De por vida",
    status1y: "Licencia 1 Año",
    statusTrial: "Prueba gratis",
    statusExpired: "Expirada",
    playlistsActive: "activa(s)",
    playlistsNone: "Sin configurar",
    shopBtn: "Herramientas",
    msgQuickBtn: "Escribir al equipo",
    unreadBanner: "¡Nuestro equipo ha respondido a tu mensaje!",
    unreadBtn: "Leer respuesta",
    universesTitle: "Funciones de tu reproductor",
    universesSub: "Disfruta de tus propias listas M3U / Xtream en 4K HDR en todas tus pantallas.",
    uSportsTitle: "Reproducción 4K fluida",
    uSportsSub: "Decodificación por hardware de alta fluidez",
    uCinemaTitle: "Cine y 4K HDR",
    uCinemaSub: "Compatibilidad con múltiples audios y subtítulos",
    uSeriesTitle: "Organización de Series",
    uSeriesSub: "Temporadas, reanudación de reproducción y favoritos",
    uFamilyTitle: "Control parental",
    uFamilySub: "Protección por PIN y gestión multipantalla",
    platformsStripLabel: "Compatibilidad multipantalla",
    servicesTitle: "Herramientas y servicios de tu cuenta",
    msgCardTitle: "Mensajería directa",
    msgCardSub: "¿Tienes una pregunta sobre tu dispositivo o licencia? Escribe directamente a nuestro equipo.",
    msgCardBtn: "Abrir Mensajería",
    portalCardTitle: "Portal de Playlists y Licencia",
    portalCardSub: "Añade o modifica tus playlists M3U / Xtream en 20 segundos en tu dispositivo.",
    portalCardBtn: "Abrir mi Portal",
    updateCardTitle: "Última versión ApazPlayer",
    updateCardSub: "Descarga la actualización más reciente para Windows, Android TV, PS5 o Smart TV.",
    updateCardBtn: "Ver descargas",
    guideTitle: "Empieza en 3 pasos",
    step1Title: "1. App conectada",
    step1Desc: "Tu dispositivo está vinculado a tu Código de Miembro personal.",
    step2Title: "2. Tus playlists M3U / Xtream",
    step2DescEmpty: "Aún no hay playlist detectada: añade tu propio enlace M3U o cuenta Xtream en el Portal.",
    step2DescReady: "Playlist activa en tu dispositivo — todo listo para disfrutar en 4K.",
    step3Title: "3. Soporte prioritario",
    step3Desc: "¿Necesitas ayuda? Nuestro equipo responde directamente en la pestaña Mensajería.",
    inboxTitle: "Mensajería directa ApazPlayer",
    inboxSub: "Comunícate directamente con nuestro equipo desde tu espacio personal.",
    newMsgBtn: "Nuevo mensaje",
    noThreads: "Aún no hay conversaciones. ¡Haz clic en «Nuevo mensaje» para escribirnos!",
    subjectPlaceholder: "Asunto (ej. Ayuda de configuración, licencia, dispositivo…)",
    emailPlaceholder: "Tu correo (opcional, para recibir aviso de respuesta)",
    messagePlaceholder: "Escribe tu mensaje aquí…",
    replyPlaceholder: "Escribir una respuesta…",
    sendBtn: "Enviar",
    sending: "Enviando…",
    teamName: "Equipo ApazPlayer",
    youLabel: "Tú",
    statusOpen: "Abierto",
    statusProgress: "En curso",
    statusResolved: "Resuelto",
  },
  pt: {
    heroBadge: "ÁREA PRIVADA DE MEMBRO · APAZPLAYER",
    welcomeTitle: "Bem-vindo à sua Área de Membro",
    welcomeSub:
      "Seu hub pessoal: acompanhe seu dispositivo, gerencie suas playlists e fale diretamente com nossa equipe.",
    memberCodeLabel: "Código de Membro",
    macLabel: "Endereço MAC",
    licenseLabel: "Licença App",
    playlistsLabel: "Playlists",
    statusLifetime: "Licença Vitalícia",
    status1y: "Licença 1 Ano",
    statusTrial: "Teste grátis",
    statusExpired: "Expirada",
    playlistsActive: "ativa(s)",
    playlistsNone: "A configurar",
    shopBtn: "Ferramentas",
    msgQuickBtn: "Falar com a equipe",
    unreadBanner: "Nossa equipe respondeu à sua mensagem!",
    unreadBtn: "Ler resposta",
    universesTitle: "Recursos do seu player",
    universesSub: "Aproveite suas próprias playlists M3U / Xtream em 4K HDR em todas as telas.",
    uSportsTitle: "Reprodução 4K fluida",
    uSportsSub: "Decodificação por hardware de alta fluidez",
    uCinemaTitle: "Cinema & 4K HDR",
    uCinemaSub: "Suporte a múltiplas faixas de áudio e legendas",
    uSeriesTitle: "Organização de Séries",
    uSeriesSub: "Temporadas, retomada de reprodução e favoritos",
    uFamilyTitle: "Controle parental",
    uFamilySub: "Proteção por PIN e gestão multi-telas",
    platformsStripLabel: "Compatibilidade multi-telas",
    servicesTitle: "Ferramentas e serviços da sua conta",
    msgCardTitle: "Mensagens diretas",
    msgCardSub: "Tem alguma dúvida sobre configuração ou licença? Fale diretamente com nossa equipe aqui.",
    msgCardBtn: "Abrir Mensagens",
    portalCardTitle: "Portal de Playlists e Licença",
    portalCardSub: "Adicione ou atualize suas playlists M3U / Xtream em 20 segundos no seu dispositivo.",
    portalCardBtn: "Abrir meu Portal",
    updateCardTitle: "Última versão ApazPlayer",
    updateCardSub: "Baixe a versão mais recente para Windows, Android TV, PS5 ou Smart TV.",
    updateCardBtn: "Ver downloads",
    guideTitle: "Comece em 3 passos",
    step1Title: "1. App conectado",
    step1Desc: "Seu dispositivo está reconhecido e vinculado ao seu Código de Membro.",
    step2Title: "2. Suas playlists M3U / Xtream",
    step2DescEmpty: "Nenhuma playlist detectada ainda: adicione seu próprio link M3U ou conta Xtream no Portal.",
    step2DescReady: "Playlist ativa no seu dispositivo — tudo pronto para assistir em 4K.",
    step3Title: "3. Suporte prioritário",
    step3Desc: "Precisa de ajuda? Nossa equipe responde diretamente na aba Mensagens.",
    inboxTitle: "Mensagens diretas ApazPlayer",
    inboxSub: "Converse diretamente com nossa equipe. Suas mensagens ficam vinculadas ao seu dispositivo.",
    newMsgBtn: "Nova mensagem",
    noThreads: "Nenhuma conversa ainda. Clique em «Nova mensagem» para falar conosco!",
    subjectPlaceholder: "Assunto (ex. Ajuda de configuração, licença, dispositivo…)",
    emailPlaceholder: "Seu e-mail (opcional, para aviso de resposta)",
    messagePlaceholder: "Escreva sua mensagem aqui…",
    replyPlaceholder: "Escrever uma resposta…",
    sendBtn: "Enviar",
    sending: "Enviando…",
    teamName: "Equipe ApazPlayer",
    youLabel: "Você",
    statusOpen: "Aberto",
    statusProgress: "Em andamento",
    statusResolved: "Resolvido",
  },
  ar: {
    heroBadge: "مساحة الأعضاء الخاصة · APAZPLAYER",
    welcomeTitle: "مرحباً بك في مساحة الأعضاء",
    welcomeSub:
      "مساحتك الشخصية: تابع حالة جهازك، أدر قوائم التشغيل الخاصة بك، وتواصل مباشرة مع فريق الدعم.",
    memberCodeLabel: "رمز العضو",
    macLabel: "عنوان MAC",
    licenseLabel: "رخصة التطبيق",
    playlistsLabel: "قوائم التشغيل",
    statusLifetime: "رخصة مدى الحياة",
    status1y: "رخصة سنة",
    statusTrial: "فترة تجريبية",
    statusExpired: "منتهية",
    playlistsActive: "نشطة",
    playlistsNone: "لم تُضف بعد",
    shopBtn: "أدوات العضو",
    msgQuickBtn: "مراسلة فريقنا",
    unreadBanner: "قام فريقنا بالرد على رسالتك!",
    unreadBtn: "قراءة الرد",
    universesTitle: "مزايا مشغل الوسائط",
    universesSub: "استمتع بقوائم M3U / Xtream الخاصة بك بدقة 4K HDR على جميع شاشاتك.",
    uSportsTitle: "تشغيل سلس بدقة 4K",
    uSportsSub: "فك تشفير عتادي عالي السلاسة لبثك المباشر",
    uCinemaTitle: "سينما و 4K HDR",
    uCinemaSub: "دعم مسارات الصوت المتعددة والترجمة",
    uSeriesTitle: "تنظيم المسلسلات",
    uSeriesSub: "ترتيب المواسم واستئناف المشاهدة والمفضلة",
    uFamilyTitle: "الرقابة الأبوية",
    uFamilySub: "قفل برمز PIN وإدارة متعددة الشاشات",
    platformsStripLabel: "توافق متعدد الشاشات",
    servicesTitle: "أدوات وخدمات حسابك",
    msgCardTitle: "المراسلة المباشرة",
    msgCardSub: "لديك سؤال حول إعداد جهازك أو رخصتك؟ راسل فريقنا مباشرة من هنا.",
    msgCardBtn: "فتح الرسائل",
    portalCardTitle: "بوابة قوائم التشغيل والرخصة",
    portalCardSub: "أضف أو عدّل قوائم M3U / Xtream في 20 ثانية على جهازك.",
    portalCardBtn: "فتح بوابتك",
    updateCardTitle: "أحدث إصدار من ApazPlayer",
    updateCardSub: "حمّل أحدث نسخة لأجهزة Windows و Android TV و PS5 و Smart TV.",
    updateCardBtn: "عرض التحميلات",
    guideTitle: "ابدأ في 3 خطوات",
    step1Title: "1. التطبيق متصل",
    step1Desc: "جهازك مرتبط تلقائياً برمز العضو الشخصي الخاص بك.",
    step2Title: "2. قوائم M3U / Xtream الخاصة بك",
    step2DescEmpty: "لا توجد قائمة تشغيل بعد: أضف رابط M3U أو حساب Xtream الخاص بك في البوابة.",
    step2DescReady: "قائمة التشغيل نشطة على جهازك — كل شيء جاهز للمشاهدة بدقة 4K.",
    step3Title: "3. دعم بأولوية",
    step3Desc: "تحتاج مساعدة؟ يرد فريقنا مباشرة داخل قسم الرسائل.",
    inboxTitle: "المراسلة المباشرة ApazPlayer",
    inboxSub: "تواصل مباشرة مع فريق الدعم. رسائلك مرتبطة تلقائياً بجهازك.",
    newMsgBtn: "رسالة جديدة",
    noThreads: "لا توجد محادثات بعد. اضغط على «رسالة جديدة» لمراسلتنا!",
    subjectPlaceholder: "الموضوع (مثال: مساعدة في الإعداد، الرخصة، الجهاز…)",
    emailPlaceholder: "بريدك الإلكتروني (اختياري للإشعارات)",
    messagePlaceholder: "اكتب رسالتك هنا…",
    replyPlaceholder: "اكتب رداً…",
    sendBtn: "إرسال",
    sending: "جاري الإرسال…",
    teamName: "فريق ApazPlayer",
    youLabel: "أنت",
    statusOpen: "مفتوح",
    statusProgress: "قيد المعالجة",
    statusResolved: "تم الحل",
  },
  ja: {
    heroBadge: "専用メンバーエリア · APAZPLAYER",
    welcomeTitle: "メンバーエリアへようこそ",
    welcomeSub:
      "マイスペース：デバイスの状態確認、プレイリスト管理、サポートチームとの直接メッセージが行えます。",
    memberCodeLabel: "メンバーコード",
    macLabel: "MACアドレス",
    licenseLabel: "アプリライセンス",
    playlistsLabel: "プレイリスト",
    statusLifetime: "永久ライセンス",
    status1y: "1年ライセンス",
    statusTrial: "無料トライアル",
    statusExpired: "期限切れ",
    playlistsActive: "有効",
    playlistsNone: "未登録",
    shopBtn: "メンバーツール",
    msgQuickBtn: "チームにメッセージを送る",
    unreadBanner: "サポートチームから返信があります！",
    unreadBtn: "返信を読む",
    universesTitle: "プレーヤー機能",
    universesSub: "ご自身のM3U / Xtreamプレイリストを4K HDRで快適に再生。",
    uSportsTitle: "スムーズな4K再生",
    uSportsSub: "ハードウェアデコードによる滑らかな再生",
    uCinemaTitle: "シネマ & 4K HDR",
    uCinemaSub: "マルチ音声トラックと字幕に対応",
    uSeriesTitle: "シリーズ管理",
    uSeriesSub: "シーズン整理、続きから再生、お気に入り機能",
    uFamilyTitle: "ペアレンタルコントロール",
    uFamilySub: "PINロックとマルチデバイス管理",
    platformsStripLabel: "マルチデバイス対応",
    servicesTitle: "アカウントツール・サービス",
    msgCardTitle: "ダイレクトメッセージ",
    msgCardSub: "設定やライセンスについてのご質問は、ここからチームに直接お問い合わせください。",
    msgCardBtn: "メッセージを開く",
    portalCardTitle: "プレイリスト・ライセンスポータル",
    portalCardSub: "20秒でお使いのデバイスにM3U / Xtreamプレイリストを追加・編集できます。",
    portalCardBtn: "ポータルを開く",
    updateCardTitle: "最新版の ApazPlayer",
    updateCardSub: "Windows、Android TV、PS5、Smart TV向けの最新バージョンをダウンロード。",
    updateCardBtn: "ダウンロードを見る",
    guideTitle: "3ステップで開始",
    step1Title: "1. アプリ接続済み",
    step1Desc: "お使いのデバイスは個人のメンバーコードに自動連携されています。",
    step2Title: "2. M3U / Xtream プレイリスト",
    step2DescEmpty: "プレイリスト未登録：ポータルからご自身のM3UリンクまたはXtreamアカウントを追加してください。",
    step2DescReady: "プレイリストが有効です — すぐに4K視聴をお楽しみいただけます。",
    step3Title: "3. 優先サポート",
    step3Desc: "お困りの際はメッセージ画面からチームが直接サポートいたします。",
    inboxTitle: "ApazPlayer ダイレクトメッセージ",
    inboxSub: "サポートチームに直接連絡できます。メッセージは自動的にデバイスに紐づきます。",
    newMsgBtn: "新規メッセージ",
    noThreads: "まだメッセージはありません。「新規メッセージ」からお問い合わせください！",
    subjectPlaceholder: "件名（例：設定サポート、ライセンス、デバイス…）",
    emailPlaceholder: "メールアドレス（通知用・任意）",
    messagePlaceholder: "メッセージを入力してください…",
    replyPlaceholder: "返信を入力…",
    sendBtn: "送信",
    sending: "送信中…",
    teamName: "ApazPlayer チーム",
    youLabel: "あなた",
    statusOpen: "受付中",
    statusProgress: "対応中",
    statusResolved: "解決済み",
  },
  zh: {
    heroBadge: "私密会员专区 · APAZPLAYER",
    welcomeTitle: "欢迎来到您的会员专区",
    welcomeSub:
      "您的个人中心：查看设备状态、管理播放列表，并直接与我们的支持团队沟通。",
    memberCodeLabel: "会员码",
    macLabel: "MAC 地址",
    licenseLabel: "应用许可证",
    playlistsLabel: "播放列表",
    statusLifetime: "终身许可证",
    status1y: "1 年许可证",
    statusTrial: "免费试用",
    statusExpired: "已过期",
    playlistsActive: "个已启用",
    playlistsNone: "待配置",
    shopBtn: "会员工具",
    msgQuickBtn: "联系我们的团队",
    unreadBanner: "我们的团队在消息中回复了您！",
    unreadBtn: "查看回复",
    universesTitle: "播放器功能特性",
    universesSub: "在您的所有屏幕上以 4K HDR 畅享您自己的 M3U / Xtream 播放列表。",
    uSportsTitle: "流畅 4K 播放",
    uSportsSub: "硬件加速解码，直播流播放顺滑流畅",
    uCinemaTitle: "影院级 4K HDR",
    uCinemaSub: "支持多音轨切换与字幕加载",
    uSeriesTitle: "剧集智能整理",
    uSeriesSub: "按季分类、断点续播与收藏管理",
    uFamilyTitle: "家长控制",
    uFamilySub: "PIN 码锁定与多屏管理",
    platformsStripLabel: "多屏设备兼容",
    servicesTitle: "您的账户工具与服务",
    msgCardTitle: "直接消息",
    msgCardSub:
      "对设备配置、播放列表或许可证有疑问？每周 7 天随时直接联系我们的团队。",
    msgCardBtn: "打开消息",
    portalCardTitle: "播放列表与许可证门户",
    portalCardSub:
      "20 秒内即可为您的设备添加或修改 M3U / Xtream 播放列表（自动预填登录）。",
    portalCardBtn: "打开我的门户",
    updateCardTitle: "最新版 ApazPlayer",
    updateCardSub:
      "下载适用于 Windows、Android TV、PlayStation 5 或智能电视的最新版本。",
    updateCardBtn: "查看下载",
    guideTitle: "3 步快速开始",
    step1Title: "1. 应用已连接",
    step1Desc: "您的设备已自动识别并与您的专属会员码绑定。",
    step2Title: "2. 您的 M3U / Xtream 播放列表",
    step2DescEmpty:
      "暂未检测到播放列表：请在门户中添加您自己的 M3U 链接或 Xtream 账号。",
    step2DescReady: "播放列表已在您的设备上生效 — 随时畅享 4K 观影体验。",
    step3Title: "3. 优先技术支持",
    step3Desc: "需要配置或设备相关帮助？我们的团队将在消息中直接为您解答。",
    inboxTitle: "ApazPlayer 直接消息",
    inboxSub: "与我们的支持团队直接对话，您的消息将自动关联至当前设备。",
    newMsgBtn: "新建消息",
    noThreads: "暂无对话。点击“新建消息”联系我们！",
    subjectPlaceholder: "主题（如：配置协助、许可证、设备…）",
    emailPlaceholder: "您的邮箱（可选，用于接收回复通知）",
    messagePlaceholder: "在此输入您的消息…",
    replyPlaceholder: "输入回复…",
    sendBtn: "发送",
    sending: "发送中…",
    teamName: "ApazPlayer 团队",
    youLabel: "您",
    statusOpen: "待处理",
    statusProgress: "处理中",
    statusResolved: "已解决",
  },
  ru: {
    heroBadge: "ЗАКРЫТЫЙ КАБИНЕТ УЧАСТНИКА · APAZPLAYER",
    welcomeTitle: "Добро пожаловать в личный кабинет",
    welcomeSub:
      "Ваш персональный центр: статус устройства, управление плейлистами и прямая связь с нашей командой.",
    memberCodeLabel: "Код участника",
    macLabel: "MAC-адрес",
    licenseLabel: "Лицензия",
    playlistsLabel: "Плейлисты",
    statusLifetime: "Пожизненная",
    status1y: "Лицензия 1 год",
    statusTrial: "Пробный период",
    statusExpired: "Истекла",
    playlistsActive: "акт.",
    playlistsNone: "Не настроен",
    shopBtn: "Инструменты",
    msgQuickBtn: "Написать команде",
    unreadBanner: "Наша команда ответила на ваше сообщение!",
    unreadBtn: "Прочитать ответ",
    universesTitle: "Возможности плеера",
    universesSub: "Смотрите собственные плейлисты M3U / Xtream в 4K HDR на всех ваших экранах.",
    uSportsTitle: "Плавное 4K-воспроизведение",
    uSportsSub: "Аппаратное декодирование для прямых трансляций",
    uCinemaTitle: "Кино и 4K HDR",
    uCinemaSub: "Поддержка нескольких аудиодорожек и субтитров",
    uSeriesTitle: "Организация сериалов",
    uSeriesSub: "Группировка по сезонам, продолжение просмотра и избранное",
    uFamilyTitle: "Родительский контроль",
    uFamilySub: "Защита PIN-кодом и управление несколькими экранами",
    platformsStripLabel: "Совместимость со всеми экранами",
    servicesTitle: "Инструменты и сервисы аккаунта",
    msgCardTitle: "Прямые сообщения",
    msgCardSub:
      "Есть вопрос по настройке устройства, плейлистам или лицензии? Напишите нашей команде 7 дней в неделю.",
    msgCardBtn: "Открыть сообщения",
    portalCardTitle: "Портал плейлистов и лицензий",
    portalCardSub:
      "Добавляйте или обновляйте плейлисты M3U / Xtream за 20 секунд (вход уже предзаполнен).",
    portalCardBtn: "Открыть портал",
    updateCardTitle: "Последняя версия ApazPlayer",
    updateCardSub:
      "Скачайте актуальное обновление для Windows, Android TV, PlayStation 5 или Smart TV.",
    updateCardBtn: "Перейти к загрузкам",
    guideTitle: "Быстрый старт за 3 шага",
    step1Title: "1. Приложение подключено",
    step1Desc: "Ваше устройство определено и привязано к вашему персональному коду участника.",
    step2Title: "2. Ваши плейлисты M3U / Xtream",
    step2DescEmpty:
      "Плейлисты пока не обнаружены: добавьте собственную ссылку M3U или аккаунт Xtream на портале.",
    step2DescReady: "Плейлист активен на вашем устройстве — всё готово к просмотру в 4K.",
    step3Title: "3. Приоритетная поддержка",
    step3Desc: "Нужна помощь с настройкой или лицензией? Наша команда отвечает прямо в разделе «Сообщения».",
    inboxTitle: "Прямые сообщения ApazPlayer",
    inboxSub: "Общайтесь напрямую с нашей службой поддержки. Сообщения автоматически привязаны к вашему устройству.",
    newMsgBtn: "Новое сообщение",
    noThreads: "Переписок пока нет. Нажмите «Новое сообщение», чтобы написать нам!",
    subjectPlaceholder: "Тема (напр. Помощь с настройкой, лицензия, устройство…)",
    emailPlaceholder: "Ваш e-mail (необязательно, для уведомлений об ответе)",
    messagePlaceholder: "Напишите ваше сообщение здесь…",
    replyPlaceholder: "Написать ответ…",
    sendBtn: "Отправить",
    sending: "Отправка…",
    teamName: "Команда ApazPlayer",
    youLabel: "Вы",
    statusOpen: "Открыт",
    statusProgress: "В работе",
    statusResolved: "Решён",
  },
};

function formatTimeShort(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

interface VipPlaylistItem {
  id: string;
  name: string;
  type: "m3u" | "xtream";
  host_preview: string;
  is_locked_by_reseller: boolean;
  has_pin: boolean;
  url?: string;
  server?: string;
  username?: string;
  updated_at?: string;
}

const PLAYLIST_COPY: Record<
  PanelLang,
  {
    title: string;
    subtitle: string;
    addBtn: string;
    emptyTitle: string;
    emptySub: string;
    localBadge: string;
    localCardTitle: (n: number) => string;
    localCardSub: string;
    typeXtream: string;
    typeM3u: string;
    nameLabel: string;
    namePlaceholder: string;
    urlLabel: string;
    urlPlaceholder: string;
    serverLabel: string;
    serverPlaceholder: string;
    userLabel: string;
    passLabel: string;
    passKeepPlaceholder: string;
    pinLabel: string;
    pinPlaceholder: string;
    saveAdd: string;
    saveEdit: string;
    saving: string;
    cancel: string;
    editBtn: string;
    deleteBtn: string;
    confirmDelete: string;
    lockedBadge: string;
    pinBadge: string;
    syncHint: string;
    addedOk: string;
    updatedOk: string;
    deletedOk: string;
    errorGeneric: string;
  }
> = {
  fr: {
    title: "Mes Playlists",
    subtitle: "Ajoutez, modifiez ou supprimez vos playlists M3U / Xtream — synchronisé automatiquement sur votre appareil.",
    addBtn: "Ajouter une playlist",
    emptyTitle: "Aucune playlist configurée",
    emptySub: "Ajoutez votre lien M3U ou vos identifiants Xtream Codes ici pour les retrouver automatiquement dans ApazPlayer.",
    localBadge: "Local · Appareil",
    localCardTitle: (n) =>
      `${n} playlist${n > 1 ? "s" : ""} locale${n > 1 ? "s" : ""} active${n > 1 ? "s" : ""} sur votre appareil`,
    localCardSub: "Configurée directement dans l'application ApazPlayer (modifiable depuis l'app). Vous pouvez aussi ajouter des playlists cloud ici.",
    typeXtream: "Xtream Codes",
    typeM3u: "Lien M3U",
    nameLabel: "Nom de la playlist",
    namePlaceholder: "Ex : Salon 4K, Sport & Ciné…",
    urlLabel: "URL M3U complète",
    urlPlaceholder: "http://serveur.com/get.php?username=...",
    serverLabel: "URL du serveur",
    serverPlaceholder: "http://serveur.com:8080",
    userLabel: "Identifiant",
    passLabel: "Mot de passe",
    passKeepPlaceholder: "Laisser vide pour conserver l'actuel",
    pinLabel: "Code PIN parental (optionnel)",
    pinPlaceholder: "4 à 6 chiffres",
    saveAdd: "Enregistrer la playlist",
    saveEdit: "Mettre à jour",
    saving: "Enregistrement…",
    cancel: "Annuler",
    editBtn: "Modifier",
    deleteBtn: "Supprimer",
    confirmDelete: "Confirmer ?",
    lockedBadge: "Protégée",
    pinBadge: "PIN",
    syncHint: "Synchronisation immédiate à la prochaine ouverture ou actualisation d'ApazPlayer.",
    addedOk: "Playlist ajoutée et synchronisée avec votre appareil.",
    updatedOk: "Playlist mise à jour avec succès.",
    deletedOk: "Playlist supprimée.",
    errorGeneric: "Une erreur est survenue. Vérifiez vos informations.",
  },
  en: {
    title: "My Playlists",
    subtitle: "Add, edit, or remove your M3U / Xtream playlists — synced automatically to your device.",
    addBtn: "Add playlist",
    emptyTitle: "No playlists yet",
    emptySub: "Add your M3U URL or Xtream Codes credentials here to sync them automatically to ApazPlayer.",
    localBadge: "Local · Device",
    localCardTitle: (n) =>
      `${n} local playlist${n > 1 ? "s" : ""} active on your device`,
    localCardSub: "Added directly inside the ApazPlayer app (editable from the app). You can also add cloud-synced playlists here.",
    typeXtream: "Xtream Codes",
    typeM3u: "M3U Link",
    nameLabel: "Playlist name",
    namePlaceholder: "e.g. Living Room 4K, Sports…",
    urlLabel: "Full M3U URL",
    urlPlaceholder: "http://server.com/get.php?username=...",
    serverLabel: "Server URL",
    serverPlaceholder: "http://server.com:8080",
    userLabel: "Username",
    passLabel: "Password",
    passKeepPlaceholder: "Leave blank to keep current password",
    pinLabel: "Parental PIN (optional)",
    pinPlaceholder: "4 to 6 digits",
    saveAdd: "Save playlist",
    saveEdit: "Update playlist",
    saving: "Saving…",
    cancel: "Cancel",
    editBtn: "Edit",
    deleteBtn: "Delete",
    confirmDelete: "Confirm?",
    lockedBadge: "Protected",
    pinBadge: "PIN",
    syncHint: "Synced automatically next time you open or refresh ApazPlayer.",
    addedOk: "Playlist added and synced to your device.",
    updatedOk: "Playlist updated successfully.",
    deletedOk: "Playlist deleted.",
    errorGeneric: "Something went wrong. Please check your details.",
  },
  es: {
    title: "Mis Playlists",
    subtitle: "Añade, edita o elimina tus playlists M3U / Xtream — sincronizadas automáticamente con tu dispositivo.",
    addBtn: "Añadir playlist",
    emptyTitle: "Ninguna playlist configurada",
    emptySub: "Añade tu enlace M3U o tus datos Xtream Codes aquí para sincronizarlos automáticamente en ApazPlayer.",
    localBadge: "Local · Dispositivo",
    localCardTitle: (n) =>
      `${n} playlist${n > 1 ? "s" : ""} local${n > 1 ? "es" : ""} activa${n > 1 ? "s" : ""} en tu dispositivo`,
    localCardSub: "Configurada directamente en la app ApazPlayer (editable desde la app). También puedes añadir playlists en la nube aquí.",
    typeXtream: "Xtream Codes",
    typeM3u: "Enlace M3U",
    nameLabel: "Nombre de la playlist",
    namePlaceholder: "Ej: Salón 4K, Deportes…",
    urlLabel: "URL M3U completa",
    urlPlaceholder: "http://servidor.com/get.php?username=...",
    serverLabel: "URL del servidor",
    serverPlaceholder: "http://servidor.com:8080",
    userLabel: "Usuario",
    passLabel: "Contraseña",
    passKeepPlaceholder: "Dejar vacío para mantener la actual",
    pinLabel: "PIN parental (opcional)",
    pinPlaceholder: "4 a 6 dígitos",
    saveAdd: "Guardar playlist",
    saveEdit: "Actualizar",
    saving: "Guardando…",
    cancel: "Cancelar",
    editBtn: "Editar",
    deleteBtn: "Eliminar",
    confirmDelete: "¿Confirmar?",
    lockedBadge: "Protegida",
    pinBadge: "PIN",
    syncHint: "Sincronización inmediata al abrir o actualizar ApazPlayer.",
    addedOk: "Playlist añadida y sincronizada.",
    updatedOk: "Playlist actualizada correctamente.",
    deletedOk: "Playlist eliminada.",
    errorGeneric: "Ha ocurrido un error. Revisa los campos.",
  },
  pt: {
    title: "Minhas Playlists",
    subtitle: "Adicione, edite ou remova suas playlists M3U / Xtream — sincronizadas automaticamente no seu dispositivo.",
    addBtn: "Adicionar playlist",
    emptyTitle: "Nenhuma playlist configurada",
    emptySub: "Adicione seu link M3U ou credenciais Xtream Codes aqui para sincronizar no ApazPlayer.",
    localBadge: "Local · Dispositivo",
    localCardTitle: (n) =>
      `${n} playlist${n > 1 ? "s" : ""} loca${n > 1 ? "is" : "l"} ativa${n > 1 ? "s" : ""} no dispositivo`,
    localCardSub: "Configurada diretamente no app ApazPlayer (editável no app). Você também pode adicionar playlists na nuvem aqui.",
    typeXtream: "Xtream Codes",
    typeM3u: "Link M3U",
    nameLabel: "Nome da playlist",
    namePlaceholder: "Ex: Sala 4K, Esportes…",
    urlLabel: "URL M3U completa",
    urlPlaceholder: "http://servidor.com/get.php?username=...",
    serverLabel: "URL do servidor",
    serverPlaceholder: "http://servidor.com:8080",
    userLabel: "Usuário",
    passLabel: "Senha",
    passKeepPlaceholder: "Deixe em branco para manter a atual",
    pinLabel: "PIN parental (opcional)",
    pinPlaceholder: "4 a 6 dígitos",
    saveAdd: "Salvar playlist",
    saveEdit: "Atualizar",
    saving: "Salvando…",
    cancel: "Cancelar",
    editBtn: "Editar",
    deleteBtn: "Excluir",
    confirmDelete: "Confirmar?",
    lockedBadge: "Protegida",
    pinBadge: "PIN",
    syncHint: "Sincronização automática ao abrir ou atualizar o ApazPlayer.",
    addedOk: "Playlist adicionada e sincronizada.",
    updatedOk: "Playlist atualizada com sucesso.",
    deletedOk: "Playlist removida.",
    errorGeneric: "Ocorreu um erro. Verifique os dados.",
  },
  ar: {
    title: "قوائم التشغيل الخاصة بي",
    subtitle: "أضف أو عدّل أو احذف قوائم M3U / Xtream — تتم المزامنة تلقائياً مع جهازك.",
    addBtn: "إضافة قائمة",
    emptyTitle: "لا توجد قوائم تشغيل حالياً",
    emptySub: "أضف رابط M3U أو بيانات Xtream Codes هنا لمزامنتها تلقائياً داخل ApazPlayer.",
    localBadge: "محلية · الجهاز",
    localCardTitle: (n) => `${n} قائمة محلية نشطة على جهازك`,
    localCardSub: "مضافة مباشرة داخل تطبيق ApazPlayer (تُعدل من التطبيق). يمكنك أيضاً إضافة قوائم سحابية هنا.",
    typeXtream: "Xtream Codes",
    typeM3u: "رابط M3U",
    nameLabel: "اسم القائمة",
    namePlaceholder: "مثال: غرفة المعيشة 4K...",
    urlLabel: "رابط M3U الكامل",
    urlPlaceholder: "http://server.com/get.php?username=...",
    serverLabel: "رابط السيرفر",
    serverPlaceholder: "http://server.com:8080",
    userLabel: "اسم المستخدم",
    passLabel: "كلمة المرور",
    passKeepPlaceholder: "اتركه فارغاً للاحتفاظ بكلمة المرور الحالية",
    pinLabel: "رمز PIN عائلي (اختياري)",
    pinPlaceholder: "4 إلى 6 أرقام",
    saveAdd: "حفظ القائمة",
    saveEdit: "تحديث القائمة",
    saving: "جاري الحفظ…",
    cancel: "إلغاء",
    editBtn: "تعديل",
    deleteBtn: "حذف",
    confirmDelete: "تأكيد؟",
    lockedBadge: "محمية",
    pinBadge: "PIN",
    syncHint: "تتم المزامنة تلقائياً عند فتح أو تحديث تطبيق ApazPlayer.",
    addedOk: "تمت إضافة القائمة ومزامنتها بنجاح.",
    updatedOk: "تم تحديث القائمة بنجاح.",
    deletedOk: "تم حذف القائمة.",
    errorGeneric: "حدث خطأ. يرجى التحقق من البيانات.",
  },
  ja: {
    title: "マイプレイリスト",
    subtitle: "M3U / Xtreamプレイリストを追加・編集・削除できます（デバイスへ自動同期）。",
    addBtn: "プレイリストを追加",
    emptyTitle: "プレイリストはまだありません",
    emptySub: "M3UリンクまたはXtream Codes情報を追加すると、ApazPlayerに自動同期されます。",
    localBadge: "ローカル · 本体",
    localCardTitle: (n) => `本体に ${n} 件のローカルプレイリストがあります`,
    localCardSub: "ApazPlayerアプリ内で直接追加されたソースです。ここからクラウドプレイリストも追加できます。",
    typeXtream: "Xtream Codes",
    typeM3u: "M3U リンク",
    nameLabel: "プレイリスト名",
    namePlaceholder: "例：リビング 4K...",
    urlLabel: "M3U URL",
    urlPlaceholder: "http://server.com/get.php?username=...",
    serverLabel: "サーバーURL",
    serverPlaceholder: "http://server.com:8080",
    userLabel: "ユーザー名",
    passLabel: "パスワード",
    passKeepPlaceholder: "現在のパスワードを維持する場合は空欄",
    pinLabel: "ペアレンタルPIN（任意）",
    pinPlaceholder: "4〜6桁の数字",
    saveAdd: "プレイリストを保存",
    saveEdit: "プレイリストを更新",
    saving: "保存中…",
    cancel: "キャンセル",
    editBtn: "編集",
    deleteBtn: "削除",
    confirmDelete: "削除しますか？",
    lockedBadge: "保護済み",
    pinBadge: "PIN",
    syncHint: "ApazPlayerを開くか更新すると自動的に同期されます。",
    addedOk: "プレイリストを追加・同期しました。",
    updatedOk: "プレイリストを更新しました。",
    deletedOk: "プレイリストを削除しました。",
    errorGeneric: "エラーが発生しました。入力内容をご確認ください。",
  },
  zh: {
    title: "我的播放列表",
    subtitle: "添加、编辑或删除您的 M3U / Xtream 播放列表 — 自动同步到您的设备。",
    addBtn: "添加播放列表",
    emptyTitle: "暂未配置播放列表",
    emptySub: "在此添加您的 M3U 链接或 Xtream Codes 账号，即可自动同步到 ApazPlayer。",
    localBadge: "本地 · 设备",
    localCardTitle: (n) => `您的设备上有 ${n} 个本地播放列表处于启用状态`,
    localCardSub: "直接在 ApazPlayer 应用内添加（可在应用中修改）。您也可以在此添加云端播放列表。",
    typeXtream: "Xtream Codes",
    typeM3u: "M3U 链接",
    nameLabel: "播放列表名称",
    namePlaceholder: "例如：客厅 4K、体育与影院…",
    urlLabel: "完整 M3U 链接",
    urlPlaceholder: "http://server.com/get.php?username=...",
    serverLabel: "服务器地址",
    serverPlaceholder: "http://server.com:8080",
    userLabel: "用户名",
    passLabel: "密码",
    passKeepPlaceholder: "留空以保留当前密码",
    pinLabel: "家长控制 PIN 码（可选）",
    pinPlaceholder: "4 至 6 位数字",
    saveAdd: "保存播放列表",
    saveEdit: "更新播放列表",
    saving: "保存中…",
    cancel: "取消",
    editBtn: "编辑",
    deleteBtn: "删除",
    confirmDelete: "确认删除？",
    lockedBadge: "受保护",
    pinBadge: "PIN",
    syncHint: "下次打开或刷新 ApazPlayer 时自动同步。",
    addedOk: "播放列表已添加并同步至您的设备。",
    updatedOk: "播放列表已更新。",
    deletedOk: "播放列表已删除。",
    errorGeneric: "发生错误，请检查您填写的信息。",
  },
  ru: {
    title: "Мои плейлисты",
    subtitle: "Добавляйте, изменяйте или удаляйте плейлисты M3U / Xtream — они автоматически синхронизируются с устройством.",
    addBtn: "Добавить плейлист",
    emptyTitle: "Плейлисты не настроены",
    emptySub: "Добавьте ссылку M3U или данные Xtream Codes здесь, чтобы они автоматически появились в ApazPlayer.",
    localBadge: "Локально · Устройство",
    localCardTitle: (n) => `На устройстве активно локальных плейлистов: ${n}`,
    localCardSub: "Добавлено прямо в приложении ApazPlayer (редактируется в приложении). Здесь также можно добавить облачные плейлисты.",
    typeXtream: "Xtream Codes",
    typeM3u: "Ссылка M3U",
    nameLabel: "Название плейлиста",
    namePlaceholder: "Напр.: Гостиная 4K, Спорт и Кино…",
    urlLabel: "Полная ссылка M3U",
    urlPlaceholder: "http://server.com/get.php?username=...",
    serverLabel: "URL сервера",
    serverPlaceholder: "http://server.com:8080",
    userLabel: "Логин",
    passLabel: "Пароль",
    passKeepPlaceholder: "Оставьте пустым, чтобы сохранить текущий",
    pinLabel: "Родительский PIN (необязательно)",
    pinPlaceholder: "От 4 до 6 цифр",
    saveAdd: "Сохранить плейлист",
    saveEdit: "Обновить",
    saving: "Сохранение…",
    cancel: "Отмена",
    editBtn: "Изменить",
    deleteBtn: "Удалить",
    confirmDelete: "Подтвердить?",
    lockedBadge: "Защищён",
    pinBadge: "PIN",
    syncHint: "Автоматическая синхронизация при следующем запуске или обновлении ApazPlayer.",
    addedOk: "Плейлист добавлен и синхронизирован с устройством.",
    updatedOk: "Плейлист успешно обновлён.",
    deletedOk: "Плейлист удалён.",
    errorGeneric: "Произошла ошибка. Проверьте введённые данные.",
  },
};

function MemberPlaylistsSection({
  lang,
  platform,
  localSourcesCount,
  onCloudCountChange,
}: {
  lang: PanelLang;
  platform: string;
  localSourcesCount: number;
  onCloudCountChange: (count: number) => void;
}) {
  const p = PLAYLIST_COPY[lang] || PLAYLIST_COPY.fr;
  const [playlists, setPlaylists] = useState<VipPlaylistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [type, setType] = useState<"xtream" | "m3u">("xtream");
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [server, setServer] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [pin, setPin] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const loadPlaylists = useCallback(async () => {
    try {
      const res = await fetch("/api/vip/playlists", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const list = (data.playlists || []) as VipPlaylistItem[];
      setPlaylists(list);
      onCloudCountChange(list.length);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [onCloudCountChange]);

  useEffect(() => {
    loadPlaylists();
  }, [loadPlaylists]);

  function openAddForm() {
    setEditingId(null);
    setType("xtream");
    setName("");
    setUrl("");
    setServer("");
    setUsername("");
    setPassword("");
    setPin("");
    setFeedback(null);
    setFormOpen(true);
  }

  function openEditForm(item: VipPlaylistItem) {
    setEditingId(item.id);
    setType(item.type);
    setName(item.name);
    setUrl(item.url || "");
    setServer(item.server || "");
    setUsername(item.username || "");
    setPassword("");
    setPin("");
    setFeedback(null);
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setEditingId(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const body =
        type === "m3u"
          ? { type: "m3u", name: name.trim(), url: url.trim(), pin: pin.trim() }
          : {
              type: "xtream",
              name: name.trim(),
              server: server.trim(),
              username: username.trim(),
              password: password.trim(),
              pin: pin.trim(),
            };

      const endpoint = editingId
        ? `/api/vip/playlists/${encodeURIComponent(editingId)}`
        : "/api/vip/playlists";
      const res = await fetch(endpoint, {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ kind: "err", text: data.error || p.errorGeneric });
        return;
      }
      setFeedback({ kind: "ok", text: editingId ? p.updatedOk : p.addedOk });
      closeForm();
      await loadPlaylists();
    } catch {
      setFeedback({ kind: "err", text: p.errorGeneric });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    setDeletingId(id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/vip/playlists/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ kind: "err", text: data.error || p.errorGeneric });
        return;
      }
      setConfirmDeleteId(null);
      if (editingId === id) closeForm();
      setFeedback({ kind: "ok", text: p.deletedOk });
      await loadPlaylists();
    } catch {
      setFeedback({ kind: "err", text: p.errorGeneric });
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="rounded-[28px] border border-white/[0.09] bg-white/[0.03] p-5 backdrop-blur-2xl sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <ListVideo className="h-4 w-4 shrink-0 text-[#7dede5]" />
            <h2 className="text-base font-semibold tracking-tight text-white sm:text-lg">{p.title}</h2>
            <span className="rounded-full bg-white/[0.08] px-2 py-0.5 text-[11px] font-medium text-[#c5d9e8]">
              {playlists.length + localSourcesCount}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#8e9bb5]">{p.subtitle}</p>
        </div>

        {!formOpen && (
          <button
            type="button"
            onClick={openAddForm}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#060911] transition hover:bg-white/90"
          >
            <Plus className="h-3.5 w-3.5" />
            {p.addBtn}
          </button>
        )}
      </div>

      {feedback && (
        <div
          className={`mt-4 flex items-center justify-between gap-2 rounded-2xl border px-4 py-3 text-xs font-medium ${
            feedback.kind === "ok"
              ? "border-emerald-400/25 bg-emerald-500/10 text-emerald-200"
              : "border-rose-500/25 bg-rose-500/10 text-rose-200"
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="opacity-70 hover:opacity-100"
            aria-label="Close"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="mt-5 rounded-2xl border border-white/[0.09] bg-black/25 p-4 sm:p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex rounded-2xl border border-white/[0.07] bg-black/30 p-1 text-xs font-medium">
              <button
                type="button"
                onClick={() => setType("xtream")}
                className={`rounded-xl px-3.5 py-1.5 transition ${
                  type === "xtream"
                    ? "bg-white/[0.14] text-white"
                    : "text-[#8e9bb5] hover:text-white"
                }`}
              >
                {p.typeXtream}
              </button>
              <button
                type="button"
                onClick={() => setType("m3u")}
                className={`rounded-xl px-3.5 py-1.5 transition ${
                  type === "m3u"
                    ? "bg-white/[0.14] text-white"
                    : "text-[#8e9bb5] hover:text-white"
                }`}
              >
                {p.typeM3u}
              </button>
            </div>
            <button
              type="button"
              onClick={closeForm}
              className="rounded-xl p-1.5 text-[#8e9bb5] transition hover:bg-white/10 hover:text-white"
              aria-label={p.cancel}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#8e9bb5]">{p.nameLabel}</label>
              <input
                type="text"
                required
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={p.namePlaceholder}
                className="mt-1.5 w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-2.5 text-xs text-white placeholder-[#5d6b85] outline-none transition focus:border-white/30"
              />
            </div>

            {type === "m3u" ? (
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#8e9bb5]">{p.urlLabel}</label>
                <input
                  type="url"
                  required
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder={p.urlPlaceholder}
                  className="mt-1.5 w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-2.5 font-mono text-xs text-white placeholder-[#5d6b85] outline-none transition focus:border-white/30"
                />
              </div>
            ) : (
              <>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#8e9bb5]">
                    {p.serverLabel}
                  </label>
                  <input
                    type="url"
                    required
                    value={server}
                    onChange={(e) => setServer(e.target.value)}
                    placeholder={p.serverPlaceholder}
                    className="mt-1.5 w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-2.5 font-mono text-xs text-white placeholder-[#5d6b85] outline-none transition focus:border-white/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#8e9bb5]">
                    {p.userLabel}
                  </label>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="mt-1.5 w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-2.5 font-mono text-xs text-white placeholder-[#5d6b85] outline-none transition focus:border-white/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#8e9bb5]">
                    {p.passLabel}
                  </label>
                  <input
                    type="password"
                    required={!editingId}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={editingId ? p.passKeepPlaceholder : "••••••••"}
                    className="mt-1.5 w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-2.5 font-mono text-xs text-white placeholder-[#5d6b85] outline-none transition focus:border-white/30"
                  />
                </div>
              </>
            )}

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#8e9bb5]">{p.pinLabel}</label>
              <input
                type="text"
                inputMode="numeric"
                pattern="\d{4,6}"
                maxLength={6}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder={p.pinPlaceholder}
                className="mt-1.5 w-full max-w-[200px] rounded-2xl border border-white/12 bg-black/30 px-4 py-2 font-mono text-xs text-white placeholder-[#5d6b85] outline-none transition focus:border-white/30"
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-4">
            <span className="text-[11px] text-[#6e7e99]">{p.syncHint}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={closeForm}
                className="rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-[#c5d9e8] transition hover:bg-white/[0.09]"
              >
                {p.cancel}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-2xl bg-white px-4 py-2 text-xs font-semibold text-[#060911] transition hover:bg-white/90 disabled:opacity-60"
              >
                {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {saving ? p.saving : editingId ? p.saveEdit : p.saveAdd}
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="mt-4">
        {loading ? (
          <div className="flex items-center justify-center py-6 text-[#8e9bb5]">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
        ) : playlists.length === 0 && localSourcesCount === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/[0.1] bg-black/15 px-4 py-7 text-center">
            <div className="text-sm font-medium text-white">{p.emptyTitle}</div>
            <p className="mx-auto mt-1 max-w-md text-xs text-[#8e9bb5]">{p.emptySub}</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {playlists.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.025] px-4 py-3.5 transition hover:border-white/[0.14] sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                        item.type === "xtream"
                          ? "border-violet-400/35 bg-violet-400/15 text-violet-200"
                          : "border-sky-400/35 bg-sky-400/15 text-sky-200"
                      }`}
                    >
                      {item.type === "xtream" ? "Xtream" : "M3U"}
                    </span>
                    <span className="truncate text-sm font-extrabold text-white">{item.name}</span>
                    {item.has_pin && (
                      <span className="rounded-md border border-amber-400/30 bg-amber-400/12 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                        {p.pinBadge}
                      </span>
                    )}
                    {item.is_locked_by_reseller && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/8 px-2 py-0.5 text-[10px] font-bold text-[#c8daec]">
                        <Lock className="h-2.5 w-2.5" />
                        {p.lockedBadge}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 truncate font-mono text-[11px] text-[#8e9bb5]">
                    {item.host_preview}
                    {item.type === "xtream" && item.username && !item.is_locked_by_reseller
                      ? ` · ${item.username}`
                      : ""}
                  </div>
                </div>

                {!item.is_locked_by_reseller && (
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEditForm(item)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/5 px-3 py-1.5 text-xs font-semibold text-[#d5e5f5] transition hover:border-[#7dede5]/45 hover:bg-[#7dede5]/12 hover:text-white"
                    >
                      <Pencil className="h-3.5 w-3.5 text-[#7dede5]" />
                      {p.editBtn}
                    </button>

                    {confirmDeleteId === item.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={deletingId === item.id}
                          onClick={() => handleDelete(item.id)}
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-400/50 bg-rose-500/25 px-3 py-1.5 text-xs font-bold text-rose-100 transition hover:bg-rose-500/40 disabled:opacity-60"
                        >
                          {deletingId === item.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="h-3.5 w-3.5" />
                          )}
                          {p.confirmDelete}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-xl border border-white/10 bg-white/5 p-1.5 text-[#8e9bb5] hover:text-white"
                          aria-label={p.cancel}
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/20 bg-rose-500/8 px-3 py-1.5 text-xs font-semibold text-rose-200 transition hover:border-rose-400/45 hover:bg-rose-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {p.deleteBtn}
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}

            {localSourcesCount > 0 && (
              <div className="flex flex-col justify-between gap-3 rounded-2xl border border-emerald-400/25 bg-emerald-400/[0.06] px-4 py-3.5 sm:flex-row sm:items-center">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-md border border-emerald-400/35 bg-emerald-400/15 px-2 py-0.5 text-[10px] font-extrabold uppercase text-emerald-200">
                      <Tv className="h-2.5 w-2.5" />
                      {p.localBadge}
                    </span>
                    <span className="text-sm font-extrabold text-white">
                      {p.localCardTitle(localSourcesCount)}
                    </span>
                    {platform && (
                      <span className="rounded-md border border-white/12 bg-white/6 px-2 py-0.5 text-[10px] font-bold uppercase text-[#c8daec]">
                        {platform}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#9fb8d4]">{p.localCardSub}</p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

const CONTACT_CARD_COPY: Record<
  PanelLang,
  {
    badge: string;
    title: string;
    subtitle: string;
    emailPh: string;
    namePh: string;
    phonePh: string;
    saveBtn: string;
    saving: string;
    laterBtn: string;
    privacy: string;
    savedOk: string;
    errRequired: string;
    errGeneric: string;
  }
> = {
  fr: {
    badge: "SUIVI & SUPPORT PRIORITAIRE",
    title: "Restons en contact pour votre appareil",
    subtitle:
      "Laissez votre e-mail (et votre nom ou WhatsApp en option) pour recevoir vos avantages membres, les mises à jour et une assistance rapide.",
    emailPh: "Votre adresse e-mail (recommandé)",
    namePh: "Prénom / Nom (optionnel)",
    phonePh: "WhatsApp / Téléphone (optionnel)",
    saveBtn: "Enregistrer",
    saving: "Enregistrement…",
    laterBtn: "Plus tard",
    privacy: "Uniquement pour le support et le suivi de votre appareil — aucun spam.",
    savedOk: "Merci ! Vos coordonnées ont bien été enregistrées.",
    errRequired: "Renseignez au moins une adresse e-mail ou un numéro de téléphone.",
    errGeneric: "Impossible d'enregistrer pour le moment.",
  },
  en: {
    badge: "PRIORITY SUPPORT & UPDATES",
    title: "Stay connected for your device",
    subtitle:
      "Leave your email (and optionally your name or WhatsApp) to receive member perks, app updates, and fast technical help.",
    emailPh: "Your email address (recommended)",
    namePh: "First / Last name (optional)",
    phonePh: "WhatsApp / Phone (optional)",
    saveBtn: "Save",
    saving: "Saving…",
    laterBtn: "Later",
    privacy: "Used strictly for support and your device — zero spam.",
    savedOk: "Thank you! Your contact details have been saved.",
    errRequired: "Please enter at least an email address or a phone number.",
    errGeneric: "Could not save your contact details right now.",
  },
  es: {
    badge: "SOPORTE PRIORITARIO Y ACTUALIZACIONES",
    title: "Mantente en contacto para tu dispositivo",
    subtitle:
      "Deja tu correo (y opcionalmente tu nombre o WhatsApp) para recibir ventajas de miembro, actualizaciones y ayuda rápida.",
    emailPh: "Tu correo electrónico (recomendado)",
    namePh: "Nombre (opcional)",
    phonePh: "WhatsApp / Teléfono (opcional)",
    saveBtn: "Guardar",
    saving: "Guardando…",
    laterBtn: "Más tarde",
    privacy: "Solo para soporte y seguimiento de tu dispositivo — cero spam.",
    savedOk: "¡Gracias! Tus datos de contacto se han guardado.",
    errRequired: "Indica al menos un correo electrónico o un número de teléfono.",
    errGeneric: "No se pudieron guardar tus datos en este momento.",
  },
  pt: {
    badge: "SUPORTE PRIORITÁRIO E ATUALIZAÇÕES",
    title: "Fique em contacto para o seu dispositivo",
    subtitle:
      "Deixe o seu e-mail (e opcionalmente o seu nome ou WhatsApp) para receber vantagens de membro, atualizações e ajuda rápida.",
    emailPh: "Seu endereço de e-mail (recomendado)",
    namePh: "Nome (opcional)",
    phonePh: "WhatsApp / Telefone (opcional)",
    saveBtn: "Guardar",
    saving: "A guardar…",
    laterBtn: "Mais tarde",
    privacy: "Usado apenas para suporte e acompanhamento do seu dispositivo — sem spam.",
    savedOk: "Obrigado! Os seus contactos foram guardados.",
    errRequired: "Indique pelo menos um e-mail ou um número de telefone.",
    errGeneric: "Não foi possível guardar neste momento.",
  },
  ar: {
    badge: "دعم بأولوية وتحديثات",
    title: "ابقَ على تواصل بخصوص جهازك",
    subtitle:
      "اترك بريدك الإلكتروني (واختيارياً اسمك أو واتساب) لتلقي مزايا الأعضاء والتحديثات والدعم السريع.",
    emailPh: "بريدك الإلكتروني (موصى به)",
    namePh: "الاسم (اختياري)",
    phonePh: "واتساب / الهاتف (اختياري)",
    saveBtn: "حفظ",
    saving: "جاري الحفظ…",
    laterBtn: "لاحقاً",
    privacy: "يُستخدم فقط للدعم ومتابعة جهازك — بدون أي رسائل مزعجة.",
    savedOk: "شكراً لك! تم حفظ بيانات التواصل بنجاح.",
    errRequired: "يرجى إدخال البريد الإلكتروني أو رقم الهاتف على الأقل.",
    errGeneric: "تعذّر حفظ البيانات حالياً.",
  },
  ja: {
    badge: "優先サポート・アップデート通知",
    title: "デバイスのサポート連絡先を登録",
    subtitle:
      "メールアドレス（および任意でお名前・電話番号）を登録すると、メンバー特典やアップデート情報、迅速なサポートを受け取れます。",
    emailPh: "メールアドレス（推奨）",
    namePh: "お名前（任意）",
    phonePh: "電話番号 / WhatsApp（任意）",
    saveBtn: "保存する",
    saving: "保存中…",
    laterBtn: "あとで",
    privacy: "サポートおよびご利用デバイスのご案内のみに使用します（スパムなし）。",
    savedOk: "ありがとうございます！連絡先を保存しました。",
    errRequired: "メールアドレスまたは電話番号のいずれかを入力してください。",
    errGeneric: "現在保存できませんでした。",
  },
  zh: {
    badge: "优先支持与更新通知",
    title: "保持联系，畅享设备专属服务",
    subtitle:
      "留下您的电子邮箱（以及可选的姓名或 WhatsApp），以便接收会员礼遇、应用更新与快速技术支持。",
    emailPh: "您的电子邮箱（推荐）",
    namePh: "姓名（可选）",
    phonePh: "WhatsApp / 电话（可选）",
    saveBtn: "保存",
    saving: "保存中…",
    laterBtn: "稍后再说",
    privacy: "仅用于技术支持与设备服务跟进 — 绝无垃圾邮件。",
    savedOk: "感谢！您的联系方式已保存。",
    errRequired: "请至少填写电子邮箱或电话号码。",
    errGeneric: "暂时无法保存，请稍后重试。",
  },
  ru: {
    badge: "ПРИОРИТЕТНАЯ ПОДДЕРЖКА И ОБНОВЛЕНИЯ",
    title: "Оставайтесь на связи по вашему устройству",
    subtitle:
      "Оставьте ваш e-mail (и при желании имя или WhatsApp), чтобы получать бонусы участников, обновления и быструю помощь.",
    emailPh: "Ваш адрес эл. почты (рекомендуется)",
    namePh: "Имя / Фамилия (необязательно)",
    phonePh: "WhatsApp / Телефон (необязательно)",
    saveBtn: "Сохранить",
    saving: "Сохранение…",
    laterBtn: "Позже",
    privacy: "Только для поддержки и сопровождения устройства — никакого спама.",
    savedOk: "Спасибо! Ваши контактные данные сохранены.",
    errRequired: "Укажите хотя бы адрес эл. почты или номер телефона.",
    errGeneric: "Не удалось сохранить данные прямо сейчас.",
  },
};

function MemberContactCard({
  lang,
  deviceId,
  initialContact,
}: {
  lang: PanelLang;
  deviceId: string;
  initialContact?: MemberContactInfo | null;
}) {
  const t = CONTACT_CARD_COPY[lang] || CONTACT_CARD_COPY.fr;
  const dismissKey = `apaz-vip-contact-later:${deviceId}`;
  const [dismissed, setDismissed] = useState(false);
  const [saved, setSaved] = useState(
    Boolean(initialContact?.email || initialContact?.phone)
  );
  const [showThanks, setShowThanks] = useState(false);
  const [email, setEmail] = useState(initialContact?.email || "");
  const [name, setName] = useState(initialContact?.name || "");
  const [phone, setPhone] = useState(initialContact?.phone || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(dismissKey) === "1") setDismissed(true);
    } catch {
      // ignore
    }
  }, [dismissKey]);

  useEffect(() => {
    if (initialContact?.email || initialContact?.phone) {
      setSaved(true);
    }
  }, [initialContact?.email, initialContact?.phone]);

  if (showThanks) {
    return (
      <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-400/35 bg-emerald-500/12 px-4 py-3 text-xs font-semibold text-emerald-100 sm:px-5 sm:text-sm">
        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" />
        <span>{t.savedOk}</span>
      </div>
    );
  }

  if (saved || dismissed) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() && !phone.trim()) {
      setError(t.errRequired);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/vip/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim() || undefined,
          name: name.trim() || undefined,
          phone: phone.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || t.errGeneric);
      } else {
        setSaved(true);
        setShowThanks(true);
      }
    } catch {
      setError(t.errGeneric);
    } finally {
      setBusy(false);
    }
  }

  function handleLater() {
    setDismissed(true);
    try {
      sessionStorage.setItem(dismissKey, "1");
    } catch {
      // ignore
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="group relative overflow-hidden rounded-2xl border border-[#7dede5]/35 bg-[#040c1a] p-4 shadow-[0_18px_50px_-20px_rgba(64,186,255,0.4)] sm:rounded-3xl sm:p-6"
    >
      <img
        src="/vip/priority-support-bg.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-55 transition duration-700 group-hover:scale-[1.02] group-hover:opacity-65"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#040c1a]/95 via-[#061326]/82 to-[#071a30]/45"
      />
      <div className="relative z-10">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#7dede5]/35 bg-[#7dede5]/12 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-[#7dede5]">
            <Mail className="h-3 w-3 shrink-0" />
            {t.badge}
          </span>
          <h2 className="mt-2 text-base font-extrabold text-white sm:text-lg">{t.title}</h2>
          <p className="mt-1 text-xs leading-relaxed text-[#b6cae0] sm:text-sm">{t.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={handleLater}
          className="text-xs font-semibold text-[#8e9bb5] transition hover:text-white"
        >
          {t.laterBtn}
        </button>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <label className="relative flex items-center">
          <Mail className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#7dede5]" />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={t.emailPh}
            autoComplete="email"
            className="w-full rounded-xl border border-[#7dede5]/35 bg-[#020814]/85 py-2.5 pl-10 pr-3.5 text-xs text-white placeholder-[#788aa8] backdrop-blur-sm outline-none transition focus:border-[#7dede5] sm:text-sm"
          />
        </label>
        <label className="relative flex items-center">
          <User className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#8e9bb5]" />
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t.namePh}
            autoComplete="name"
            maxLength={100}
            className="w-full rounded-xl border border-white/15 bg-[#020814]/85 py-2.5 pl-10 pr-3.5 text-xs text-white placeholder-[#788aa8] backdrop-blur-sm outline-none transition focus:border-[#7dede5]/60 sm:text-sm"
          />
        </label>
        <label className="relative flex items-center">
          <Phone className="pointer-events-none absolute left-3.5 h-4 w-4 text-[#8e9bb5]" />
          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder={t.phonePh}
            autoComplete="tel"
            maxLength={40}
            className="w-full rounded-xl border border-white/15 bg-[#020814]/85 py-2.5 pl-10 pr-3.5 text-xs text-white placeholder-[#788aa8] backdrop-blur-sm outline-none transition focus:border-[#7dede5]/60 sm:text-sm"
          />
        </label>
      </div>

      {error && <p className="mt-2.5 text-xs font-semibold text-rose-300">{error}</p>}

      <div className="mt-3.5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <span className="text-[11px] text-[#8e9bb5]">{t.privacy}</span>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleLater}
            className="rounded-xl border border-white/12 bg-white/5 px-3.5 py-2 text-xs font-semibold text-[#c5d7eb] transition hover:bg-white/10"
          >
            {t.laterBtn}
          </button>
          <button
            type="submit"
            disabled={busy}
            className="btn-apaz inline-flex items-center justify-center gap-1.5 rounded-xl px-5 py-2 text-xs font-extrabold disabled:opacity-60"
          >
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {busy ? t.saving : t.saveBtn}
          </button>
        </div>
      </div>
      </div>
    </form>
  );
}

const MEMBER_COMMERCE_COPY: Record<
  PanelLang,
  {
    heroBoutiqueBtn: string;
    heroActivateBtn: string;
    copyMemberCodeTitle: string;
    closeAria: string;
    trialDaysLeft: (days: number) => string;
    licensesHeading: string;
    licensesBadge: string;
    licensePromoBanner: string;
    licensesSub: (mac: string) => string;
    license1yTitle: string;
    license1yBadge: string;
    license1yPromo: string;
    license1yDesc: (mac: string) => string;
    license1yBtn: string;
    licenseLifetimeTitle: string;
    licenseLifetimeBadge: string;
    licenseLifetimePromo: string;
    licenseLifetimeDesc: (mac: string) => string;
    licenseLifetimeBtn: string;
    oneTimePayment: string;
    redirecting: string;
    boutiqueHeading: string;
    boutiqueBadge: string;
    boutiqueSub: string;
    boutiqueCartBtn: (count: number) => string;
    vouchersHeading: (count: number) => string;
    vouchersSub: string;
    voucherRedeemed: string;
    voucherPending: string;
    copyBtn: string;
    copiedBtn: string;
    inCartAddOne: (qty: number) => string;
    addToCartPrice: (price: string) => string;
    viewBoutiqueCart: string;
    errCheckout: string;
    errNetwork: string;
    errSendMsg: string;
    errSendReply: string;
    loading: string;
  }
> = {
  fr: {
    heroBoutiqueBtn: "Pass VIP ↓",
    heroActivateBtn: "Activer ma licence ↓",
    copyMemberCodeTitle: "Copier le Code Membre",
    closeAria: "Fermer",
    trialDaysLeft: (d) => `J-${d}`,
    licensesHeading: "Licences ApazPlayer",
    licensesBadge: "Activation automatique instantanée",
    licensePromoBanner: "Offre de lancement jusqu'au 31 déc.",
    licensesSub: (mac) =>
      `Débloquez immédiatement le lecteur sur cet appareil (${mac}) en un paiement unique, sans renouvellement automatique.`,
    license1yTitle: "Licence 1 An",
    license1yBadge: "1 appareil",
    license1yPromo: "-40% · Jusqu'au 31 déc.",
    license1yDesc: (mac) =>
      `Activation complète du lecteur ApazPlayer pendant 12 mois sur votre MAC (${mac}).`,
    license1yBtn: "Activer 1 An — 5,99 €",
    licenseLifetimeTitle: "Licence À Vie",
    licenseLifetimeBadge: "Recommandée",
    licenseLifetimePromo: "-38% · Jusqu'au 31 déc.",
    licenseLifetimeDesc: (mac) =>
      `Activation permanente du lecteur ApazPlayer sur votre MAC (${mac}), sans renouvellement.`,
    licenseLifetimeBtn: "Activer À Vie — 9,99 €",
    oneTimePayment: "paiement unique",
    redirecting: "Redirection…",
    boutiqueHeading: "Assistance Utilisateur",
    boutiqueBadge: "Validation avec notre équipe avant débit",
    boutiqueSub:
      "Accompagnement technique dédié (3, 6 ou 12 mois).",
    boutiqueCartBtn: (n) => `Panier (${n})`,
    vouchersHeading: (n) => `Vos références Assistance (${n})`,
    vouchersSub:
      "Conservez cette référence pour le suivi direct de votre assistance avec notre équipe.",
    voucherRedeemed: "Assistance activée",
    voucherPending: "Demande active · Prise en charge en cours",
    copyBtn: "Copier",
    copiedBtn: "Copié ✓",
    inCartAddOne: (qty) => `Dans le panier (${qty}) · +1`,
    addToCartPrice: (price) => `Ajouter au panier — ${price}`,
    viewBoutiqueCart: "Voir le panier Boutique →",
    errCheckout: "Impossible de lancer le paiement.",
    errNetwork: "Erreur réseau. Veuillez réessayer.",
    errSendMsg: "Erreur lors de l'envoi.",
    errSendReply: "Impossible d'envoyer la réponse.",
    loading: "Chargement…",
  },
  en: {
    heroBoutiqueBtn: "VIP Pass ↓",
    heroActivateBtn: "Activate my license ↓",
    copyMemberCodeTitle: "Copy Member Code",
    closeAria: "Close",
    trialDaysLeft: (d) => `${d}d left`,
    licensesHeading: "ApazPlayer Licenses",
    licensesBadge: "Instant automatic activation",
    licensePromoBanner: "Launch offer until Dec 31",
    licensesSub: (mac) =>
      `Unlock the player immediately on this device (${mac}) with a one-time payment and no automatic renewal.`,
    license1yTitle: "1-Year License",
    license1yBadge: "1 device",
    license1yPromo: "-40% · Until Dec 31",
    license1yDesc: (mac) =>
      `Full ApazPlayer activation for 12 months on your MAC (${mac}).`,
    license1yBtn: "Activate 1 Year — 5.99 €",
    licenseLifetimeTitle: "Lifetime License",
    licenseLifetimeBadge: "Recommended",
    licenseLifetimePromo: "-38% · Until Dec 31",
    licenseLifetimeDesc: (mac) =>
      `Permanent ApazPlayer activation on your MAC (${mac}), with no renewal.`,
    licenseLifetimeBtn: "Activate Lifetime — 9.99 €",
    oneTimePayment: "one-time payment",
    redirecting: "Redirecting…",
    boutiqueHeading: "User Assistance",
    boutiqueBadge: "Confirmed with our team before capture",
    boutiqueSub:
      "Dedicated technical support (3, 6, or 12 months).",
    boutiqueCartBtn: (n) => `Cart (${n})`,
    vouchersHeading: (n) => `Your Assistance References (${n})`,
    vouchersSub:
      "Keep this reference for direct follow-up on your assistance with our team.",
    voucherRedeemed: "Assistance active",
    voucherPending: "Active request · Team follow-up in progress",
    copyBtn: "Copy",
    copiedBtn: "Copied ✓",
    inCartAddOne: (qty) => `In cart (${qty}) · +1`,
    addToCartPrice: (price) => `Add to cart — ${price}`,
    viewBoutiqueCart: "View Shop Cart →",
    errCheckout: "Unable to start checkout.",
    errNetwork: "Network error. Please try again.",
    errSendMsg: "Error while sending message.",
    errSendReply: "Unable to send reply.",
    loading: "Loading…",
  },
  es: {
    heroBoutiqueBtn: "Pase VIP ↓",
    heroActivateBtn: "Activar mi licencia ↓",
    copyMemberCodeTitle: "Copiar Código de Miembro",
    closeAria: "Cerrar",
    trialDaysLeft: (d) => `${d}d restantes`,
    licensesHeading: "Licencias ApazPlayer",
    licensesBadge: "Activación automática instantánea",
    licensePromoBanner: "Oferta de lanzamiento hasta el 31 dic.",
    licensesSub: (mac) =>
      `Desbloquea el reproductor al instante en este dispositivo (${mac}) con un pago único, sin renovación automática.`,
    license1yTitle: "Licencia 1 Año",
    license1yBadge: "1 dispositivo",
    license1yPromo: "-40% · Hasta 31 dic.",
    license1yDesc: (mac) =>
      `Activación completa del reproductor ApazPlayer durante 12 meses en tu MAC (${mac}).`,
    license1yBtn: "Activar 1 Año — 5,99 €",
    licenseLifetimeTitle: "Licencia De Por Vida",
    licenseLifetimeBadge: "Recomendada",
    licenseLifetimePromo: "-38% · Hasta 31 dic.",
    licenseLifetimeDesc: (mac) =>
      `Activación permanente del reproductor ApazPlayer en tu MAC (${mac}), sin renovación.`,
    licenseLifetimeBtn: "Activar De Por Vida — 9,99 €",
    oneTimePayment: "pago único",
    redirecting: "Redirigiendo…",
    boutiqueHeading: "Asistencia Usuario",
    boutiqueBadge: "Validación con nuestro equipo antes del cobro",
    boutiqueSub:
      "Soporte técnico dedicado (3, 6 o 12 meses).",
    boutiqueCartBtn: (n) => `Carrito (${n})`,
    vouchersHeading: (n) => `Tus referencias de Asistencia (${n})`,
    vouchersSub:
      "Guarda esta referencia para el seguimiento directo con nuestro equipo.",
    voucherRedeemed: "Asistencia activada",
    voucherPending: "Solicitud activa · Seguimiento en curso",
    copyBtn: "Copiar",
    copiedBtn: "Copiado ✓",
    inCartAddOne: (qty) => `En el carrito (${qty}) · +1`,
    addToCartPrice: (price) => `Añadir al carrito — ${price}`,
    viewBoutiqueCart: "Ver carrito de Tienda →",
    errCheckout: "No se pudo iniciar el pago.",
    errNetwork: "Error de red. Inténtalo de nuevo.",
    errSendMsg: "Error al enviar el mensaje.",
    errSendReply: "No se pudo enviar la respuesta.",
    loading: "Cargando…",
  },
  pt: {
    heroBoutiqueBtn: "Passe VIP ↓",
    heroActivateBtn: "Ativar minha licença ↓",
    copyMemberCodeTitle: "Copiar Código de Membro",
    closeAria: "Fechar",
    trialDaysLeft: (d) => `${d}d restantes`,
    licensesHeading: "Licenças ApazPlayer",
    licensesBadge: "Ativação automática instantânea",
    licensePromoBanner: "Oferta de lançamento até 31 dez.",
    licensesSub: (mac) =>
      `Desbloqueie imediatamente o player neste dispositivo (${mac}) com pagamento único, sem renovação automática.`,
    license1yTitle: "Licença 1 Ano",
    license1yBadge: "1 dispositivo",
    license1yPromo: "-40% · Até 31 dez.",
    license1yDesc: (mac) =>
      `Ativação completa do player ApazPlayer por 12 meses no seu MAC (${mac}).`,
    license1yBtn: "Ativar 1 Ano — 5,99 €",
    licenseLifetimeTitle: "Licença Vitalícia",
    licenseLifetimeBadge: "Recomendada",
    licenseLifetimePromo: "-38% · Até 31 dez.",
    licenseLifetimeDesc: (mac) =>
      `Ativação permanente do player ApazPlayer no seu MAC (${mac}), sem renovação.`,
    licenseLifetimeBtn: "Ativar Vitalícia — 9,99 €",
    oneTimePayment: "pagamento único",
    redirecting: "Redirecionando…",
    boutiqueHeading: "Assistência Utilizador",
    boutiqueBadge: "Validação com nossa equipe antes da cobrança",
    boutiqueSub:
      "Suporte técnico dedicado (3, 6 ou 12 meses).",
    boutiqueCartBtn: (n) => `Carrinho (${n})`,
    vouchersHeading: (n) => `Suas referências de Assistência (${n})`,
    vouchersSub:
      "Guarde esta referência para o acompanhamento direto com nossa equipe.",
    voucherRedeemed: "Assistência ativada",
    voucherPending: "Pedido ativo · Acompanhamento em curso",
    copyBtn: "Copiar",
    copiedBtn: "Copiado ✓",
    inCartAddOne: (qty) => `No carrinho (${qty}) · +1`,
    addToCartPrice: (price) => `Adicionar ao carrinho — ${price}`,
    viewBoutiqueCart: "Ver carrinho da Loja →",
    errCheckout: "Não foi possível iniciar o pagamento.",
    errNetwork: "Erro de rede. Tente novamente.",
    errSendMsg: "Erro ao enviar a mensagem.",
    errSendReply: "Não foi possível enviar a resposta.",
    loading: "Carregando…",
  },
  ar: {
    heroBoutiqueBtn: "باقة VIP ↓",
    heroActivateBtn: "تفعيل ترخيصي ↓",
    copyMemberCodeTitle: "نسخ رمز العضو",
    closeAria: "إغلاق",
    trialDaysLeft: (d) => `${d} يوم متبقٍ`,
    licensesHeading: "تراخيص ApazPlayer",
    licensesBadge: "تفعيل تلقائي فوري",
    licensePromoBanner: "عرض الإطلاق حتى 31 ديسمبر",
    licensesSub: (mac) =>
      `افتح المشغل فوراً على هذا الجهاز (${mac}) بدفعة واحدة فقط وبدون تجديد تلقائي.`,
    license1yTitle: "ترخيص سنة واحدة",
    license1yBadge: "جهاز واحد",
    license1yPromo: "خصم 40% · حتى 31 ديسمبر",
    license1yDesc: (mac) =>
      `تفعيل كامل لمشغل ApazPlayer لمدة 12 شهراً على عنوان MAC الخاص بك (${mac}).`,
    license1yBtn: "تفعيل سنة — 5,99 €",
    licenseLifetimeTitle: "ترخيص مدى الحياة",
    licenseLifetimeBadge: "موصى به",
    licenseLifetimePromo: "خصم 38% · حتى 31 ديسمبر",
    licenseLifetimeDesc: (mac) =>
      `تفعيل دائم لمشغل ApazPlayer على عنوان MAC الخاص بك (${mac}) بدون تجديد.`,
    licenseLifetimeBtn: "تفعيل مدى الحياة — 9,99 €",
    oneTimePayment: "دفعة واحدة",
    redirecting: "جاري التحويل…",
    boutiqueHeading: "مساعدة المستخدم",
    boutiqueBadge: "التأكيد مع فريقنا قبل الخصم",
    boutiqueSub:
      "دعم فني مخصص (3 أو 6 أو 12 شهراً).",
    boutiqueCartBtn: (n) => `السلة (${n})`,
    vouchersHeading: (n) => `مراجع خدمة المساعدة الخاصة بك (${n})`,
    vouchersSub:
      "احتفظ بهذا المرجع للمتابعة المباشرة لخدمة المساعدة مع فريقنا.",
    voucherRedeemed: "تم تفعيل المساعدة",
    voucherPending: "طلب نشط · جاري المتابعة مع فريقنا",
    copyBtn: "نسخ",
    copiedBtn: "تم النسخ ✓",
    inCartAddOne: (qty) => `في السلة (${qty}) · +1`,
    addToCartPrice: (price) => `إضافة إلى السلة — ${price}`,
    viewBoutiqueCart: "عرض سلة المتجر ←",
    errCheckout: "تعذر بدء عملية الدفع.",
    errNetwork: "خطأ في الشبكة. يرجى المحاولة مرة أخرى.",
    errSendMsg: "حدث خطأ أثناء الإرسال.",
    errSendReply: "تعذر إرسال الرد.",
    loading: "جاري التحميل…",
  },
  ja: {
    heroBoutiqueBtn: "VIPパス ↓",
    heroActivateBtn: "ライセンスを有効化 ↓",
    copyMemberCodeTitle: "メンバーコードをコピー",
    closeAria: "閉じる",
    trialDaysLeft: (d) => `残り${d}日`,
    licensesHeading: "ApazPlayer ライセンス",
    licensesBadge: "即時自動アクティベーション",
    licensePromoBanner: "12月31日までのローンチ特価",
    licensesSub: (mac) =>
      `このデバイス (${mac}) のプレーヤーを買い切り決済で即座にロック解除（自動更新なし）。`,
    license1yTitle: "1年ライセンス",
    license1yBadge: "1台",
    license1yPromo: "40%オフ · 12月31日まで",
    license1yDesc: (mac) =>
      `お使いのMAC (${mac}) でApazPlayerを12ヶ月間フル有効化します。`,
    license1yBtn: "1年を有効化 — 5.99 €",
    licenseLifetimeTitle: "永久ライセンス",
    licenseLifetimeBadge: "おすすめ",
    licenseLifetimePromo: "38%オフ · 12月31日まで",
    licenseLifetimeDesc: (mac) =>
      `お使いのMAC (${mac}) でApazPlayerを永久に有効化します（更新不要）。`,
    licenseLifetimeBtn: "永久を有効化 — 9.99 €",
    oneTimePayment: "買い切り決済",
    redirecting: "移動中…",
    boutiqueHeading: "ユーザーサポート",
    boutiqueBadge: "決済確定前にチームが確認",
    boutiqueSub:
      "専任テクニカルサポート（3・6・12ヶ月）。",
    boutiqueCartBtn: (n) => `カート (${n})`,
    vouchersHeading: (n) => `サポート受付番号 (${n})`,
    vouchersSub:
      "チームとの直接フォローのため、この受付番号を保管してください。",
    voucherRedeemed: "サポート有効化済み",
    voucherPending: "受付中 · チームよりご連絡いたします",
    copyBtn: "コピー",
    copiedBtn: "コピー済み ✓",
    inCartAddOne: (qty) => `カート内 (${qty}) · +1`,
    addToCartPrice: (price) => `カートに追加 — ${price}`,
    viewBoutiqueCart: "ショップカートを見る →",
    errCheckout: "決済を開始できませんでした。",
    errNetwork: "ネットワークエラー。もう一度お試しください。",
    errSendMsg: "送信中にエラーが発生しました。",
    errSendReply: "返信を送信できませんでした。",
    loading: "読み込み中…",
  },
  zh: {
    heroBoutiqueBtn: "VIP 通行证 ↓",
    heroActivateBtn: "激活我的许可证 ↓",
    copyMemberCodeTitle: "复制会员码",
    closeAria: "关闭",
    trialDaysLeft: (d) => `剩余 ${d} 天`,
    licensesHeading: "ApazPlayer 许可证",
    licensesBadge: "即时自动激活",
    licensePromoBanner: "首发特惠截止至 12 月 31 日",
    licensesSub: (mac) =>
      `一次性买断，立即解锁此设备 (${mac}) 的播放器，无自动续费。`,
    license1yTitle: "1 年许可证",
    license1yBadge: "1 台设备",
    license1yPromo: "立省 40% · 截止至 12 月 31 日",
    license1yDesc: (mac) =>
      `在您的 MAC (${mac}) 上完整激活 ApazPlayer 播放器 12 个月。`,
    license1yBtn: "激活 1 年 — 5.99 €",
    licenseLifetimeTitle: "终身许可证",
    licenseLifetimeBadge: "推荐",
    licenseLifetimePromo: "立省 38% · 截止至 12 月 31 日",
    licenseLifetimeDesc: (mac) =>
      `在您的 MAC (${mac}) 上永久激活 ApazPlayer 播放器，无需续费。`,
    licenseLifetimeBtn: "激活终身 — 9.99 €",
    oneTimePayment: "一次性付款",
    redirecting: "正在跳转…",
    boutiqueHeading: "用户技术协助",
    boutiqueBadge: "扣款前由团队确认",
    boutiqueSub: "专属技术支持与协助（3、6 或 12 个月）。",
    boutiqueCartBtn: (n) => `购物车 (${n})`,
    vouchersHeading: (n) => `您的协助服务编号 (${n})`,
    vouchersSub: "请妥善保管此编号，以便与我们的团队直接跟进协助进度。",
    voucherRedeemed: "协助服务已启用",
    voucherPending: "请求有效 · 团队正在跟进",
    copyBtn: "复制",
    copiedBtn: "已复制 ✓",
    inCartAddOne: (qty) => `已在购物车 (${qty}) · +1`,
    addToCartPrice: (price) => `加入购物车 — ${price}`,
    viewBoutiqueCart: "查看商店购物车 →",
    errCheckout: "无法发起支付。",
    errNetwork: "网络错误，请重试。",
    errSendMsg: "发送消息时出错。",
    errSendReply: "无法发送回复。",
    loading: "加载中…",
  },
  ru: {
    heroBoutiqueBtn: "VIP-пасс ↓",
    heroActivateBtn: "Активировать лицензию ↓",
    copyMemberCodeTitle: "Скопировать код участника",
    closeAria: "Закрыть",
    trialDaysLeft: (d) => `осталось ${d} дн.`,
    licensesHeading: "Лицензии ApazPlayer",
    licensesBadge: "Мгновенная автоактивация",
    licensePromoBanner: "Стартовая скидка до 31 дек.",
    licensesSub: (mac) =>
      `Мгновенно разблокируйте плеер на этом устройстве (${mac}) разовым платежом без автопродления.`,
    license1yTitle: "Лицензия на 1 год",
    license1yBadge: "1 устройство",
    license1yPromo: "-40% · До 31 дек.",
    license1yDesc: (mac) =>
      `Полная активация плеера ApazPlayer на 12 месяцев для вашего MAC (${mac}).`,
    license1yBtn: "Активировать на 1 год — 5,99 €",
    licenseLifetimeTitle: "Пожизненная лицензия",
    licenseLifetimeBadge: "Рекомендуем",
    licenseLifetimePromo: "-38% · До 31 дек.",
    licenseLifetimeDesc: (mac) =>
      `Постоянная активация плеера ApazPlayer для вашего MAC (${mac}) без продлений.`,
    licenseLifetimeBtn: "Активировать навсегда — 9,99 €",
    oneTimePayment: "разовый платёж",
    redirecting: "Переход…",
    boutiqueHeading: "Помощь пользователям",
    boutiqueBadge: "Подтверждение с командой до списания",
    boutiqueSub: "Персональная техническая поддержка (3, 6 или 12 месяцев).",
    boutiqueCartBtn: (n) => `Корзина (${n})`,
    vouchersHeading: (n) => `Ваши коды поддержки (${n})`,
    vouchersSub: "Сохраните этот код для прямого сопровождения нашей командой.",
    voucherRedeemed: "Поддержка активна",
    voucherPending: "Запрос активен · В обработке",
    copyBtn: "Копировать",
    copiedBtn: "Скопировано ✓",
    inCartAddOne: (qty) => `В корзине (${qty}) · +1`,
    addToCartPrice: (price) => `В корзину — ${price}`,
    viewBoutiqueCart: "Открыть корзину →",
    errCheckout: "Не удалось начать оплату.",
    errNetwork: "Ошибка сети. Попробуйте ещё раз.",
    errSendMsg: "Ошибка при отправке сообщения.",
    errSendReply: "Не удалось отправить ответ.",
    loading: "Загрузка…",
  },
};

const LINK_CODE_COPY: Record<
  PanelLang,
  {
    title: string;
    subtitle: string;
    placeholder: string;
    btn: string;
    loading: string;
    hint: string;
    errInvalid: string;
    errNetwork: string;
  }
> = {
  fr: {
    title: "Associer votre appareil",
    subtitle: "Saisissez le Code Membre affiché dans les paramètres de votre application ApazPlayer.",
    placeholder: "APZ-XXXXXX",
    btn: "Connecter",
    loading: "Connexion…",
    hint: "ApazPlayer → Paramètres → Espace Membre",
    errInvalid: "Code membre invalide ou introuvable.",
    errNetwork: "Erreur réseau. Réessayez.",
  },
  en: {
    title: "Link your device",
    subtitle: "Enter the Member Code displayed in your ApazPlayer app settings.",
    placeholder: "APZ-XXXXXX",
    btn: "Connect",
    loading: "Connecting…",
    hint: "ApazPlayer → Settings → Member Area",
    errInvalid: "Invalid or unknown member code.",
    errNetwork: "Network error. Please try again.",
  },
  es: {
    title: "Vincular tu dispositivo",
    subtitle: "Introduce el Código de Miembro que aparece en los ajustes de ApazPlayer.",
    placeholder: "APZ-XXXXXX",
    btn: "Conectar",
    loading: "Conectando…",
    hint: "ApazPlayer → Ajustes → Soporte",
    errInvalid: "Código de miembro inválido.",
    errNetwork: "Error de red. Inténtalo de nuevo.",
  },
  pt: {
    title: "Associar o seu dispositivo",
    subtitle: "Digite o Código de Membro exibido nas configurações do ApazPlayer.",
    placeholder: "APZ-XXXXXX",
    btn: "Conectar",
    loading: "Conectando…",
    hint: "ApazPlayer → Configurações → Suporte",
    errInvalid: "Código de membro inválido.",
    errNetwork: "Erro de rede. Tente novamente.",
  },
  ar: {
    title: "ربط جهازك",
    subtitle: "أدخل رمز العضو الظاهر في إعدادات تطبيق ApazPlayer.",
    placeholder: "APZ-XXXXXX",
    btn: "ربط",
    loading: "جاري الربط…",
    hint: "ApazPlayer ← الإعدادات ← الدعم",
    errInvalid: "رمز العضو غير صالح.",
    errNetwork: "خطأ في الشبكة. حاول مرة أخرى.",
  },
  ja: {
    title: "デバイスを連携する",
    subtitle: "ApazPlayer アプリの設定画面に表示されているメンバーコードを入力してください。",
    placeholder: "APZ-XXXXXX",
    btn: "連携する",
    loading: "連携中…",
    hint: "ApazPlayer → 設定 → サポート",
    errInvalid: "メンバーコードが無効です。",
    errNetwork: "ネットワークエラー。もう一度お試しください。",
  },
  zh: {
    title: "绑定您的设备",
    subtitle: "请输入 ApazPlayer 应用设置中显示的会员码。",
    placeholder: "APZ-XXXXXX",
    btn: "立即绑定",
    loading: "绑定中…",
    hint: "ApazPlayer → 设置 → 会员专区",
    errInvalid: "会员码无效或未找到。",
    errNetwork: "网络错误，请重试。",
  },
  ru: {
    title: "Привязать устройство",
    subtitle: "Введите код участника, указанный в настройках приложения ApazPlayer.",
    placeholder: "APZ-XXXXXX",
    btn: "Привязать",
    loading: "Подключение…",
    hint: "ApazPlayer → Настройки → Кабинет участника",
    errInvalid: "Недействительный или неизвестный код участника.",
    errNetwork: "Ошибка сети. Попробуйте ещё раз.",
  },
};

const PASS_ASK_COPY: Record<
  PanelLang,
  {
    aria: string;
    subject: (label: string, price: string) => string;
    body: (label: string) => string;
  }
> = {
  fr: {
    aria: "Poser une question sur cette offre",
    subject: (label, price) => `Question — ${label} (${price})`,
    body: (label) => `Bonjour, j'aimerais avoir plus d'informations sur le ${label}.`,
  },
  en: {
    aria: "Ask a question about this offer",
    subject: (label, price) => `Question — ${label} (${price})`,
    body: (label) => `Hello, I would like more information about the ${label}.`,
  },
  es: {
    aria: "Hacer una pregunta sobre esta oferta",
    subject: (label, price) => `Pregunta — ${label} (${price})`,
    body: (label) => `Hola, me gustaría recibir más información sobre el ${label}.`,
  },
  pt: {
    aria: "Fazer uma pergunta sobre esta oferta",
    subject: (label, price) => `Dúvida — ${label} (${price})`,
    body: (label) => `Olá, gostaria de mais informações sobre o ${label}.`,
  },
  ar: {
    aria: "طرح سؤال حول هذا العرض",
    subject: (label, price) => `استفسار — ${label} (${price})`,
    body: (label) => `مرحباً، أود الحصول على مزيد من المعلومات حول ${label}.`,
  },
  ja: {
    aria: "このプランについて質問する",
    subject: (label, price) => `質問 — ${label} (${price})`,
    body: (label) => `こんにちは。${label} について詳しく教えてください。`,
  },
  zh: {
    aria: "咨询此方案",
    subject: (label, price) => `咨询 — ${label} (${price})`,
    body: (label) => `您好，我想了解更多关于 ${label} 的详情。`,
  },
  ru: {
    aria: "Задать вопрос об этом предложении",
    subject: (label, price) => `Вопрос — ${label} (${price})`,
    body: (label) => `Здравствуйте! Хочу узнать подробнее о «${label}».`,
  },
};

export function MemberHomeTab({
  lang,
  me,
  onOpenCatalog,
  onOpenMessages,
  onDeviceLinked,
}: {
  lang: PanelLang;
  me: MemberMePayload | null;
  onOpenCatalog?: () => void;
  onOpenMessages: (draft?: { subject: string; body: string }) => void;
  onDeviceLinked?: () => void;
}) {
  const c = HUB_COPY[lang] || HUB_COPY.fr;
  const shop = MEMBER_COMMERCE_COPY[lang] || MEMBER_COMMERCE_COPY.fr;
  const linkCopy = LINK_CODE_COPY[lang] || LINK_CODE_COPY.fr;
  const askCopy = PASS_ASK_COPY[lang] || PASS_ASK_COPY.fr;
  const dev = me?.device || null;
  const [linkCode, setLinkCode] = useState("");
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkErr, setLinkErr] = useState<string | null>(null);

  async function handleLinkMemberCode(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = linkCode.trim().toUpperCase();
    if (!cleaned) return;
    setLinkBusy(true);
    setLinkErr(null);
    try {
      const res = await fetch("/api/vip/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: cleaned }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.authenticated) {
        setLinkErr(json.error || linkCopy.errInvalid);
      } else {
        setLinkCode("");
        onDeviceLinked?.();
      }
    } catch {
      setLinkErr(linkCopy.errNetwork);
    } finally {
      setLinkBusy(false);
    }
  }
  const [cloudCountOverride, setCloudCountOverride] = useState<number | null>(null);
  const cloudCount = cloudCountOverride ?? (dev?.playlists_count || 0);
  const totalPl = dev ? cloudCount + dev.local_sources_count : 0;
  const [copiedCode, setCopiedCode] = useState(false);
  const [licenseBusy, setLicenseBusy] = useState<string | null>(null);
  const [licenseErr, setLicenseErr] = useState("");
  const [copiedVoucher, setCopiedVoucher] = useState<string | null>(null);
  const [cartItems, setCartItems] = useState<CartEntry[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [cartBusy, setCartBusy] = useState(false);
  const [cartError, setCartError] = useState<string | null>(null);

  // Discreet inline member profile contact state (integrated inside the hero)
  const contactCopy = CONTACT_CARD_COPY[lang] || CONTACT_CARD_COPY.fr;
  const initialEmail = me?.contact?.email || me?.customer_email || "";
  const initialName = me?.contact?.name || "";
  const initialPhone = me?.contact?.phone || "";
  const [contactOpen, setContactOpen] = useState(false);
  const [contactEmail, setContactEmail] = useState(initialEmail);
  const [contactName, setContactName] = useState(initialName);
  const [contactPhone, setContactPhone] = useState(initialPhone);
  const [contactSaved, setContactSaved] = useState(Boolean(initialEmail || initialPhone));
  const [contactBusy, setContactBusy] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactSavedFlash, setContactSavedFlash] = useState(false);

  useEffect(() => {
    const nextEmail = me?.contact?.email || me?.customer_email || "";
    const nextName = me?.contact?.name || "";
    const nextPhone = me?.contact?.phone || "";
    if (nextEmail && !contactEmail) setContactEmail(nextEmail);
    if (nextName && !contactName) setContactName(nextName);
    if (nextPhone && !contactPhone) setContactPhone(nextPhone);
    if (nextEmail || nextPhone) setContactSaved(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.contact?.email, me?.contact?.name, me?.contact?.phone, me?.customer_email]);

  async function handleSaveContact(e: React.FormEvent) {
    e.preventDefault();
    if (!contactEmail.trim() && !contactPhone.trim()) {
      setContactError(contactCopy.errRequired);
      return;
    }
    setContactBusy(true);
    setContactError(null);
    try {
      const res = await fetch("/api/vip/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: contactEmail.trim() || undefined,
          name: contactName.trim() || undefined,
          phone: contactPhone.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setContactError(data.error || contactCopy.errGeneric);
      } else {
        setContactSaved(true);
        setContactSavedFlash(true);
        setContactOpen(false);
        setTimeout(() => setContactSavedFlash(false), 3500);
      }
    } catch {
      setContactError(contactCopy.errGeneric);
    } finally {
      setContactBusy(false);
    }
  }

  const contactPillLabel =
    lang === "fr"
      ? "Mes coordonnées"
      : lang === "en"
      ? "My details"
      : lang === "es"
      ? "Mis datos"
      : lang === "pt"
      ? "Meus dados"
      : lang === "ar"
      ? "بياناتي"
      : lang === "zh"
      ? "我的联系方式"
      : lang === "ru"
      ? "Мои контакты"
      : "連絡先";

  const contactSavedLabel =
    contactEmail.trim() ||
    contactPhone.trim() ||
    (lang === "fr"
      ? "Profil enregistré"
      : lang === "en"
      ? "Profile saved"
      : lang === "es"
      ? "Perfil guardado"
      : lang === "pt"
      ? "Perfil salvo"
      : lang === "ar"
      ? "تم حفظ الملف"
      : lang === "zh"
      ? "资料已保存"
      : lang === "ru"
      ? "Профиль сохранён"
      : "保存済み");

  function addToCart(entry: Omit<CartEntry, "quantity">) {
    setCartError(null);
    setCartItems((prev) => {
      if (entry.isLicense) {
        const withoutLicenses = prev.filter((i) => !i.isLicense);
        return [{ ...entry, quantity: 1 }, ...withoutLicenses];
      }
      const existing = prev.find((i) => i.code === entry.code);
      if (existing) {
        return prev.map((i) =>
          i.code === entry.code ? { ...i, quantity: Math.min(20, i.quantity + 1) } : i
        );
      }
      return [...prev, { ...entry, quantity: 1 }];
    });
  }

  function updateCartQty(code: PortalPlanCode, delta: number) {
    setCartItems((prev) =>
      prev
        .map((i) =>
          i.code === code ? { ...i, quantity: Math.min(20, i.quantity + delta) } : i
        )
        .filter((i) => i.quantity > 0)
    );
  }

  function removeFromCart(code: PortalPlanCode) {
    setCartItems((prev) => prev.filter((i) => i.code !== code));
  }

  async function handleMemberCartCheckout(_provider: "stripe" | "paypal", contact: CartContact) {
    if (cartItems.length === 0) return;
    setCartBusy(true);
    setCartError(null);
    setLicenseErr("");
    try {
      const res = await fetch("/api/vip/license-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: cartItems.map((i) => ({ code: i.code, quantity: i.quantity })),
          contact,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setCartError(json.error || shop.errCheckout);
        return;
      }
      if (json.checkout_url) {
        window.location.href = json.checkout_url;
        return;
      }
      setCartError(shop.errCheckout);
    } catch {
      setCartError(shop.errNetwork);
    } finally {
      setCartBusy(false);
    }
  }

  async function handleMemberLicenseCheckout(planCode: PortalPlanCode) {
    if (licenseBusy) return;
    setLicenseBusy(planCode);
    setLicenseErr("");
    try {
      const res = await fetch("/api/vip/license-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan_code: planCode }),
      });
      const json = await res.json();
      if (!res.ok) {
        setLicenseErr(json.error || shop.errCheckout);
        return;
      }
      if (json.checkout_url) {
        window.location.href = json.checkout_url;
        return;
      }
    } catch {
      setLicenseErr(shop.errNetwork);
    } finally {
      setLicenseBusy(null);
    }
  }

  const statusText = dev
    ? dev.effective_status === "active_lifetime"
      ? c.statusLifetime
      : dev.effective_status === "active_1y"
      ? c.status1y
      : dev.effective_status === "trial"
      ? `${c.statusTrial}${dev.days_remaining !== null ? ` (${shop.trialDaysLeft(dev.days_remaining)})` : ""}`
      : c.statusExpired
    : "—";

  async function handleCopyCode() {
    if (!me?.code) return;
    try {
      await navigator.clipboard.writeText(me.code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // ignore
    }
  }

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Unread message alert */}
      {me && me.unread_messages > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-amber-400/25 bg-amber-400/[0.08] px-4 py-3 text-sm text-amber-100 backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-3.5">
          <div className="flex items-center gap-2.5 text-xs font-medium sm:text-sm">
            <MessageSquare className="h-4 w-4 shrink-0 text-amber-300" />
            <span>{c.unreadBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => onOpenMessages()}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#060911] transition hover:bg-white/90 sm:w-auto sm:py-1.5"
          >
            {c.unreadBtn}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Install ApazPlayer Web App bubble (mobile only, auto-hides when installed) */}
      <VipInstallAppBanner lang={lang} memberCode={me?.code} />

      {/* APPLE-STYLE FROSTED MEMBER HERO */}
      <section className="relative overflow-hidden rounded-[28px] border border-white/[0.09] bg-white/[0.03] backdrop-blur-2xl">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-amber-300/[0.06] blur-3xl"
        />

        <div className="relative z-10 p-5 sm:p-9">
          <div className="flex flex-col gap-5 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
            <div className="max-w-xl">
              <div className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-amber-300">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{c.heroBadge}</span>
              </div>
              <h1 className="mt-3 text-2xl font-semibold leading-tight tracking-tight text-white sm:text-4xl">
                {c.welcomeTitle}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-[#8e9bb5]">
                {c.welcomeSub}
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-2.5">
                {onOpenCatalog && (
                  <button
                    type="button"
                    onClick={onOpenCatalog}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-[#060911] transition hover:bg-white/90 sm:w-auto"
                  >
                    <Sparkles className="h-3.5 w-3.5 shrink-0" />
                    <span>{c.shopBtn}</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onOpenMessages()}
                  className={
                    onOpenCatalog
                      ? "inline-flex w-full items-center justify-center gap-2 rounded-full border border-white/12 bg-white/[0.04] px-4 py-2.5 text-xs font-medium text-white transition hover:bg-white/[0.1] sm:w-auto"
                      : "inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-[#060911] transition hover:bg-white/90 sm:w-auto"
                  }
                >
                  <MessageSquare className="h-3.5 w-3.5 shrink-0" />
                  <span>{c.msgQuickBtn}</span>
                </button>
                {dev && (
                  <button
                    type="button"
                    onClick={() => {
                      document
                        .getElementById(
                          dev.effective_status === "active_lifetime"
                            ? "member-boutique-section"
                            : "member-licenses-section"
                        )
                        ?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-white/12 bg-white/[0.04] px-4 py-2.5 text-xs font-medium text-white transition hover:bg-white/[0.1] sm:w-auto"
                  >
                    <CreditCard className="h-3.5 w-3.5 shrink-0 text-[#7dede5]" />
                    <span>
                      {dev.effective_status === "active_lifetime"
                        ? shop.heroBoutiqueBtn
                        : shop.heroActivateBtn}
                    </span>
                  </button>
                )}
                {dev && (
                  <button
                    type="button"
                    onClick={() => {
                      setContactError(null);
                      setContactOpen((v) => !v);
                    }}
                    className={`inline-flex w-full items-center justify-center gap-2 rounded-full border px-4 py-2.5 text-xs font-medium transition sm:w-auto ${
                      contactSaved
                        ? "border-emerald-400/25 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/15"
                        : "border-white/12 bg-white/[0.04] text-[#c5d9e8] hover:bg-white/[0.1] hover:text-white"
                    }`}
                  >
                    {contactSaved ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    ) : (
                      <Mail className="h-3.5 w-3.5 shrink-0 text-[#8e9bb5]" />
                    )}
                    <span className="max-w-[190px] truncate">
                      {contactSaved ? contactSavedLabel : contactPillLabel}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {me?.code && me.code !== "MASTER" && (
              <button
                type="button"
                onClick={handleCopyCode}
                title={shop.copyMemberCodeTitle}
                className="flex w-full items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/25 px-4 py-3 text-left transition hover:border-white/20 sm:inline-flex sm:w-auto sm:justify-start"
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-400/12 text-amber-300">
                    <KeyRound className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-[10px] font-medium uppercase tracking-wider text-[#8e9bb5]">
                      {c.memberCodeLabel}
                    </div>
                    <div className="font-mono text-sm font-semibold text-white">
                      {me.code}
                    </div>
                  </div>
                </div>
                <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#8e9bb5] transition hover:text-white">
                  {copiedCode ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </span>
              </button>
            )}
          </div>

          {/* Discreet expandable profile contact bar inside the hero */}
          {dev && contactSavedFlash && !contactOpen && (
            <div className="mt-4 inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-medium text-emerald-200">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              <span>{contactCopy.savedOk}</span>
            </div>
          )}

          {dev && contactOpen && (
            <form
              onSubmit={handleSaveContact}
              className="mt-5 rounded-2xl border border-white/10 bg-black/25 p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white">
                  <Mail className="h-3.5 w-3.5 text-[#7dede5]" />
                  {contactCopy.title}
                </span>
                <button
                  type="button"
                  onClick={() => setContactOpen(false)}
                  aria-label={shop.closeAria}
                  className="rounded-lg p-1 text-[#8e9bb5] transition hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                <label className="relative flex items-center sm:col-span-4">
                  <Mail className="pointer-events-none absolute left-3.5 h-3.5 w-3.5 text-[#6e7e99]" />
                  <input
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder={contactCopy.emailPh}
                    autoComplete="email"
                    className="w-full rounded-2xl border border-white/12 bg-black/30 py-2.5 pl-9 pr-3 text-xs text-white placeholder-[#5d6b85] outline-none transition focus:border-white/30"
                  />
                </label>
                <label className="relative flex items-center sm:col-span-3">
                  <User className="pointer-events-none absolute left-3.5 h-3.5 w-3.5 text-[#6e7e99]" />
                  <input
                    type="text"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder={contactCopy.namePh}
                    autoComplete="name"
                    maxLength={100}
                    className="w-full rounded-2xl border border-white/12 bg-black/30 py-2.5 pl-9 pr-3 text-xs text-white placeholder-[#5d6b85] outline-none transition focus:border-white/30"
                  />
                </label>
                <label className="relative flex items-center sm:col-span-3">
                  <Phone className="pointer-events-none absolute left-3.5 h-3.5 w-3.5 text-[#6e7e99]" />
                  <input
                    type="tel"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder={contactCopy.phonePh}
                    autoComplete="tel"
                    maxLength={40}
                    className="w-full rounded-2xl border border-white/12 bg-black/30 py-2.5 pl-9 pr-3 text-xs text-white placeholder-[#5d6b85] outline-none transition focus:border-white/30"
                  />
                </label>
                <button
                  type="submit"
                  disabled={contactBusy}
                  className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-white px-4 py-2.5 text-xs font-semibold text-[#060911] transition hover:bg-white/90 disabled:opacity-60 sm:col-span-2"
                >
                  {contactBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {contactBusy ? contactCopy.saving : contactCopy.saveBtn}
                </button>
              </div>
              {contactError ? (
                <p className="mt-2 text-xs font-medium text-rose-300">{contactError}</p>
              ) : (
                <p className="mt-2 text-[11px] text-[#6e7e99]">{contactCopy.privacy}</p>
              )}
            </form>
          )}

          {dev && (
            <div className="mt-6 grid grid-cols-2 gap-2.5 border-t border-white/[0.08] pt-5 sm:grid-cols-3 sm:gap-3">
              <div className="col-span-2 rounded-2xl border border-white/[0.07] bg-black/25 px-4 py-3 sm:col-span-1">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#8e9bb5]">
                  <Tv className="h-3.5 w-3.5 shrink-0 text-[#7dede5]" />
                  {c.macLabel}
                </div>
                <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-2 sm:block">
                  <div className="font-mono text-sm font-semibold text-white">{dev.mac_address}</div>
                  <div className="text-[11px] uppercase text-[#6e7e99]">
                    {dev.platform.replace("_", " ")} {dev.app_version ? `v${dev.app_version}` : ""}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-white/[0.07] bg-black/25 px-4 py-3">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#8e9bb5]">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <span className="truncate">{c.licenseLabel}</span>
                </div>
                <div className="mt-1 text-xs font-semibold text-emerald-300 sm:text-sm">{statusText}</div>
              </div>

              <div className="rounded-2xl border border-white/[0.07] bg-black/25 px-4 py-3">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#8e9bb5]">
                  <ListVideo className="h-3.5 w-3.5 shrink-0 text-[#7dede5]" />
                  <span className="truncate">{c.playlistsLabel}</span>
                </div>
                <div
                  className={`mt-1 text-xs font-semibold sm:text-sm ${
                    totalPl > 0 ? "text-white" : "text-amber-200"
                  }`}
                >
                  {totalPl > 0 ? `${totalPl} ${c.playlistsActive}` : c.playlistsNone}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {!dev && (
        <section className="rounded-[28px] border border-white/[0.09] bg-white/[0.03] p-6 backdrop-blur-2xl sm:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-md">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-[#7dede5]">
                <KeyRound className="h-3.5 w-3.5" />
                <span>{c.memberCodeLabel}</span>
              </div>
              <h2 className="mt-2 text-lg font-semibold tracking-tight text-white sm:text-xl">
                {linkCopy.title}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#8e9bb5]">
                {linkCopy.subtitle}
              </p>
            </div>

            <form onSubmit={handleLinkMemberCode} className="w-full max-w-sm space-y-2.5">
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  required
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={24}
                  dir="ltr"
                  value={linkCode}
                  onChange={(e) => setLinkCode(e.target.value)}
                  placeholder={linkCopy.placeholder}
                  className="mac-mono w-full flex-1 rounded-2xl border border-white/12 bg-black/30 px-4 py-3 text-sm font-medium uppercase tracking-wider text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30 focus:bg-black/45"
                />
                <button
                  type="submit"
                  disabled={linkBusy || !linkCode.trim()}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-white px-5 py-3 text-sm font-semibold text-[#060911] transition hover:bg-white/90 active:scale-[0.98] disabled:opacity-50"
                >
                  {linkBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>{linkBusy ? linkCopy.loading : linkCopy.btn}</span>
                </button>
              </div>
              {linkErr ? (
                <p className="text-xs font-medium text-rose-300">{linkErr}</p>
              ) : (
                <p className="text-[11px] text-[#6e7e99]">{linkCopy.hint}</p>
              )}
            </form>
          </div>
        </section>
      )}

      {dev && (
        <MemberPlaylistsSection
          lang={lang}
          platform={dev.platform}
          localSourcesCount={dev.local_sources_count}
          onCloudCountChange={setCloudCountOverride}
        />
      )}

      {/* SECTION 1 : Licences ApazPlayer */}
      {dev && dev.effective_status !== "active_lifetime" && (
        <section id="member-licenses-section" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3 px-1">
            <div>
              <h2 className="text-lg font-semibold tracking-tight text-white">
                {shop.licensesHeading}
              </h2>
              <p className="mt-1 text-xs text-[#8e9bb5]">
                {shop.licensesSub(dev.mac_address)}
              </p>
            </div>
          </div>

          {licenseErr && (
            <div className="rounded-2xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-200">
              {licenseErr}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="group flex flex-col justify-between rounded-[28px] border border-white/[0.09] bg-white/[0.03] p-6 backdrop-blur-2xl transition hover:bg-white/[0.045]">
              <div>
                <div className="mb-5 aspect-[16/9] overflow-hidden rounded-2xl border border-white/[0.08] bg-black/30">
                  <img
                    src={getLicenseImagePath("b2c_1y", lang)}
                    alt={shop.license1yTitle}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-semibold tracking-tight text-white">{shop.license1yTitle}</h3>
                  <span className="rounded-full bg-white/[0.08] px-2.5 py-0.5 text-[11px] font-medium text-[#c5d9e8]">
                    {shop.license1yPromo}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#8e9bb5]">
                  {shop.license1yDesc(dev.mac_address)}
                </p>
                <div className="mt-5 flex items-baseline gap-2">
                  <span className="text-3xl font-semibold tracking-tight text-white">
                    {lang === "en" || lang === "ja" || lang === "zh" ? "5.99 €" : "5,99 €"}
                  </span>
                  <span className="text-sm text-[#6e7e99] line-through">
                    {lang === "en" || lang === "ja" || lang === "zh" ? "9.99 €" : "9,99 €"}
                  </span>
                  <span className="text-xs text-[#8e9bb5]">{shop.oneTimePayment}</span>
                </div>
              </div>
              <div className="mt-6">
                <button
                  type="button"
                  disabled={licenseBusy !== null}
                  onClick={() => handleMemberLicenseCheckout("b2c_1y")}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/[0.06] py-3 text-xs font-semibold text-white transition hover:bg-white/[0.12] disabled:opacity-50"
                >
                  <CreditCard className="h-4 w-4" />
                  {licenseBusy === "b2c_1y" ? shop.redirecting : shop.license1yBtn}
                </button>
              </div>
            </div>

            <div className="group flex flex-col justify-between rounded-[28px] border border-white/20 bg-white/[0.04] p-6 backdrop-blur-2xl transition hover:bg-white/[0.055]">
              <div>
                <div className="mb-5 aspect-[16/9] overflow-hidden rounded-2xl border border-white/[0.08] bg-black/30">
                  <img
                    src={getLicenseImagePath("b2c_lifetime", lang)}
                    alt={shop.licenseLifetimeTitle}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-base font-semibold tracking-tight text-white">{shop.licenseLifetimeTitle}</h3>
                  <span className="rounded-full bg-[#7dede5]/15 px-2.5 py-0.5 text-[11px] font-medium text-[#7dede5]">
                    {shop.licenseLifetimePromo}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[#8e9bb5]">
                  {shop.licenseLifetimeDesc(dev.mac_address)}
                </p>
                <div className="mt-5 flex items-baseline gap-2">
                  <span className="text-3xl font-semibold tracking-tight text-white">
                    {lang === "en" || lang === "ja" || lang === "zh" ? "9.99 €" : "9,99 €"}
                  </span>
                  <span className="text-sm text-[#6e7e99] line-through">
                    {lang === "en" || lang === "ja" || lang === "zh" ? "15.99 €" : "15,99 €"}
                  </span>
                  <span className="text-xs text-[#8e9bb5]">{shop.oneTimePayment}</span>
                </div>
              </div>
              <div className="mt-6">
                <button
                  type="button"
                  disabled={licenseBusy !== null}
                  onClick={() => handleMemberLicenseCheckout("b2c_lifetime")}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white py-3 text-xs font-semibold text-[#060911] transition hover:bg-white/90 disabled:opacity-50"
                >
                  <CreditCard className="h-4 w-4" />
                  {licenseBusy === "b2c_lifetime" ? shop.redirecting : shop.licenseLifetimeBtn}
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* SECTION 2 : Assistance Utilisateur */}
      {dev && (
        <section
          id="member-boutique-section"
          className="space-y-4 border-t border-white/[0.08] pt-8"
        >
          {cartItems.length > 0 && (
            <div className="flex justify-end px-1">
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#060911] transition hover:bg-white/90"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>
                  {shop.boutiqueCartBtn(cartItems.reduce((acc, i) => acc + i.quantity, 0))}
                </span>
              </button>
            </div>
          )}

          {me?.pack_vouchers && me.pack_vouchers.length > 0 && (
            <div className="rounded-[28px] border border-white/[0.09] bg-white/[0.03] p-5 backdrop-blur-2xl">
              <h3 className="text-sm font-semibold text-white">
                {shop.vouchersHeading(me.pack_vouchers.length)}
              </h3>
              <p className="mt-0.5 text-xs text-[#8e9bb5]">
                {shop.vouchersSub}
              </p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {me.pack_vouchers.map((v) => (
                  <div
                    key={v.code}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-white/[0.08] bg-black/25 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-xs font-semibold text-white">{v.code}</div>
                      <div className="text-[10px] text-[#8e9bb5]">
                        {v.redeemed_at ? shop.voucherRedeemed : shop.voucherPending}
                      </div>
                    </div>
                    {!v.redeemed_at && (
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(v.code);
                          setCopiedVoucher(v.code);
                          setTimeout(() => setCopiedVoucher(null), 1600);
                        }}
                        className="shrink-0 rounded-xl border border-white/12 bg-white/[0.06] px-2.5 py-1 text-[10.5px] font-medium text-white transition hover:bg-white/[0.12]"
                      >
                        {copiedVoucher === v.code ? shop.copiedBtn : shop.copyBtn}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {PORTAL_MULTI_PACKS.map((rawPack) => {
              const pack = getLocalizedPortalMultiPack(rawPack, lang);
              const priceStr =
                (lang === "en" || lang === "ja" || lang === "zh"
                  ? (pack.priceCents / 100).toFixed(2)
                  : (pack.priceCents / 100).toFixed(2).replace(".", ",")) + " €";
              const compareStr =
                (lang === "en" || lang === "ja" || lang === "zh"
                  ? (pack.compareAtCents / 100).toFixed(2)
                  : (pack.compareAtCents / 100).toFixed(2).replace(".", ",")) + " €";
              return (
                <div
                  key={pack.code}
                  className={`group flex flex-col justify-between rounded-[28px] border bg-white/[0.03] p-6 backdrop-blur-2xl transition hover:bg-white/[0.045] ${
                    pack.highlighted ? "border-white/20" : "border-white/[0.09]"
                  }`}
                >
                  <div>
                    <div className="mb-4 aspect-[16/9] overflow-hidden rounded-2xl border border-white/[0.08] bg-black/30">
                      <img
                        src={pack.image}
                        alt={pack.shortLabel}
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                      />
                    </div>
                    {pack.productTag && (
                      <div className="mb-1 text-[10px] font-medium uppercase tracking-wider text-[#8e9bb5]">
                        {pack.productTag}
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-semibold tracking-tight text-white">{pack.shortLabel}</h3>
                      <span className="shrink-0 rounded-full bg-white/[0.08] px-2.5 py-0.5 text-[10.5px] font-medium text-[#c5d9e8]">
                        {pack.badge}
                      </span>
                    </div>
                    {pack.description && (
                      <p className="mt-1.5 text-xs leading-relaxed text-[#8e9bb5]">{pack.description}</p>
                    )}
                    {pack.highlights && pack.highlights.length > 0 ? (
                      <ul className="mt-3 space-y-1.5 text-[11px] text-[#a8bcd6]">
                        {pack.highlights.map((item) => (
                          <li key={item} className="flex items-start gap-2">
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7dede5]" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-1.5 text-[11px] font-medium text-[#c5d9e8]">
                        {pack.platformsSummary}
                      </p>
                    )}
                    <div className="mt-4 flex items-baseline gap-2">
                      <span className="text-2xl font-semibold tracking-tight text-white">{priceStr}</span>
                      <span className="text-xs text-[#6e7e99] line-through">
                        {compareStr}
                      </span>
                    </div>
                  </div>
                  <div className="mt-5 space-y-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          addToCart({
                            code: pack.code,
                            label: pack.shortLabel,
                            subtitle: pack.productTag,
                            image: pack.image,
                            unitCents: pack.priceCents,
                            currency: pack.currency,
                            isLicense: false,
                          })
                        }
                        className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-white py-2.5 text-xs font-semibold text-[#060911] transition hover:bg-white/90"
                      >
                        <ShoppingBag className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">
                          {(() => {
                            const qty = cartItems.find((i) => i.code === pack.code)?.quantity || 0;
                            return qty > 0
                              ? shop.inCartAddOne(qty)
                              : shop.addToCartPrice(priceStr);
                          })()}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onOpenMessages({
                            subject: askCopy.subject(pack.shortLabel, priceStr),
                            body: askCopy.body(pack.shortLabel),
                          })
                        }
                        title={askCopy.aria}
                        aria-label={askCopy.aria}
                        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/15 bg-white/[0.06] text-white transition hover:border-white/30 hover:bg-white/[0.14]"
                      >
                        <MessageCircle className="h-4 w-4" />
                      </button>
                    </div>
                    {cartItems.some((i) => i.code === pack.code) && (
                      <button
                        type="button"
                        onClick={() => setCartOpen(true)}
                        className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/12 bg-white/[0.05] py-2 text-xs font-medium text-white transition hover:bg-white/[0.1]"
                      >
                        {shop.viewBoutiqueCart}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
      <PortalCartDrawer
        lang={lang}
        items={cartItems}
        open={cartOpen}
        onOpenChange={setCartOpen}
        onUpdateQty={updateCartQty}
        onRemove={removeFromCart}
        onClear={() => setCartItems([])}
        onCheckout={handleMemberCartCheckout}
        busy={cartBusy}
        error={cartError}
        stripeEnabled={true}
        paypalEnabled={false}
        initialContact={{
          name: me?.contact?.name || "",
          email: me?.contact?.email || "",
          phone: me?.contact?.phone || "",
        }}
      />
    </div>
  );
}

function formatFriendlySubject(subject: string): string {
  return subject
    .replace(/^\[VIP\]\s*/i, "")
    .replace(/^\[Membre\s+[^\]]+\]\s*/i, "")
    .replace(/\s*·\s*[0-9A-F]{2}(?::[0-9A-F]{2}){5}\s*$/i, "")
    .trim();
}

export function MemberMessagesTab({
  lang,
  defaultEmail,
  initialDraft,
  onDraftConsumed,
  onUnreadChanged,
}: {
  lang: PanelLang;
  defaultEmail: string;
  initialDraft?: { subject: string; body: string } | null;
  onDraftConsumed?: () => void;
  onUnreadChanged: (unread: number) => void;
}) {
  const c = HUB_COPY[lang] || HUB_COPY.fr;
  const shop = MEMBER_COMMERCE_COPY[lang] || MEMBER_COMMERCE_COPY.fr;
  const [threads, setThreads] = useState<MemberThread[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);

  // New conversation form
  const [subject, setSubject] = useState("");
  const [email, setEmail] = useState(defaultEmail || "");
  const [body, setBody] = useState("");
  // Reply form
  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [pendingAttachments, setPendingAttachments] = useState<MessageAttachment[]>([]);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [confirmDeleteMsgId, setConfirmDeleteMsgId] = useState<string | null>(null);
  const [deletingMsgId, setDeletingMsgId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadThreads = useCallback(
    async (markReadId?: string) => {
      try {
        const q = markReadId ? `?mark_read=${encodeURIComponent(markReadId)}` : "";
        const res = await fetch(`/api/vip/messages${q}`, { cache: "no-store" });
        if (!res.ok) return;
        const json = await res.json();
        const list: MemberThread[] = Array.isArray(json.threads) ? json.threads : [];
        setThreads(list);
        onUnreadChanged(list.filter((t) => t.unread_by_user).length);
        if (!selectedId && list.length > 0 && !showNew) {
          setSelectedId(list[0].id);
        }
      } finally {
        setLoading(false);
      }
    },
    [onUnreadChanged, selectedId, showNew]
  );

  useEffect(() => {
    loadThreads();
  }, [loadThreads]);

  // Live 15s auto-refresh while the Messages tab is visible
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        loadThreads();
      }
    }, 15_000);
    return () => window.clearInterval(id);
  }, [loadThreads]);

  useEffect(() => {
    if (defaultEmail && !email) setEmail(defaultEmail);
  }, [defaultEmail, email]);

  useEffect(() => {
    if (!initialDraft) return;
    setShowNew(true);
    setMobileDetailOpen(true);
    setSubject(initialDraft.subject);
    setBody(initialDraft.body);
    setError("");
    onDraftConsumed?.();
  }, [initialDraft, onDraftConsumed]);

  const activeThread = threads.find((t) => t.id === selectedId) || null;

  // Auto-scroll to latest message when opening a conversation or receiving/sending a message
  useEffect(() => {
    if (!activeThread || showNew) return;
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [activeThread?.id, activeThread?.messages.length, showNew, mobileDetailOpen]);

  function handleSelectThread(t: MemberThread) {
    setShowNew(false);
    setSelectedId(t.id);
    setMobileDetailOpen(true);
    setError("");
    if (t.unread_by_user) {
      loadThreads(t.id);
    }
  }

  async function handleCreateThread(e: React.FormEvent) {
    e.preventDefault();
    const cleanBody = body.trim();
    if (!cleanBody) return;
    const autoSubject =
      subject.trim() ||
      cleanBody.replace(/\s+/g, " ").slice(0, 64) + (cleanBody.length > 64 ? "…" : "");
    setSending(true);
    setError("");
    try {
      const res = await fetch("/api/vip/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: autoSubject,
          email: email.trim(),
          message: cleanBody,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || shop.errSendMsg);
        return;
      }
      setSubject("");
      setBody("");
      setShowNew(false);
      if (json.thread) {
        setThreads((prev) => [json.thread, ...prev]);
        setSelectedId(json.thread.id);
      } else {
        await loadThreads();
      }
    } finally {
      setSending(false);
    }
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!activeThread || files.length === 0) return;
    setUploadingFile(true);
    setError("");
    try {
      for (const file of files.slice(0, 5)) {
        const fd = new FormData();
        fd.append("ticket_id", activeThread.id);
        fd.append("file", file);
        const res = await fetch("/api/vip/messages/attachments", {
          method: "POST",
          body: fd,
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.attachment) {
          setError(data.error || shop.errSendReply);
          break;
        }
        setPendingAttachments((prev) => [...prev, data.attachment as MessageAttachment]);
      }
    } catch {
      setError(shop.errNetwork);
    } finally {
      setUploadingFile(false);
    }
  }

  async function handleDeleteMessage(msgId: string) {
    if (!activeThread) return;
    setDeletingMsgId(msgId);
    setError("");
    try {
      const res = await fetch(`/api/vip/messages?message_id=${encodeURIComponent(msgId)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setThreads((prev) =>
          prev.map((t) =>
            t.id === activeThread.id
              ? { ...t, messages: t.messages.filter((m) => m.id !== msgId) }
              : t
          )
        );
        setConfirmDeleteMsgId(null);
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error || shop.errNetwork);
      }
    } finally {
      setDeletingMsgId(null);
    }
  }

  async function handleSendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!activeThread || (!replyText.trim() && pendingAttachments.length === 0)) return;
    setSending(true);
    setError("");
    try {
      const res = await fetch("/api/vip/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticket_id: activeThread.id,
          message: replyText.trim(),
          attachments: pendingAttachments,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || shop.errSendReply);
        return;
      }
      setReplyText("");
      setPendingAttachments([]);
      await loadThreads();
    } finally {
      setSending(false);
    }
  }

  const showMobileList = threads.length > 0 && !mobileDetailOpen && !showNew;
  const backLabel =
    lang === "fr"
      ? "Conversations"
      : lang === "es"
      ? "Conversaciones"
      : lang === "pt"
      ? "Conversas"
      : lang === "ar"
      ? "المحادثات"
      : lang === "ja"
      ? "会話一覧"
      : lang === "zh"
      ? "对话列表"
      : lang === "ru"
      ? "Переписки"
      : "Conversations";

  const newBadgeLabel =
    lang === "fr"
      ? "Nouveau"
      : lang === "es"
        ? "Nuevo"
        : lang === "pt"
          ? "Novo"
          : lang === "ar"
            ? "جديد"
            : lang === "ja"
              ? "新着"
              : lang === "zh"
                ? "新消息"
                : lang === "ru"
                  ? "Новое"
                  : "New";

  const statusPillClass = (status: string) =>
    status === "resolved"
      ? "border-emerald-400/35 bg-emerald-400/12 text-emerald-300"
      : status === "in_progress"
        ? "border-sky-400/35 bg-sky-400/12 text-sky-300"
        : "border-amber-400/35 bg-amber-400/12 text-amber-200";

  const statusLabel = (status: string) =>
    status === "resolved"
      ? c.statusResolved
      : status === "in_progress"
        ? c.statusProgress
        : c.statusOpen;

  return (
    <div className="min-w-0 max-w-full space-y-5 overflow-x-hidden">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight text-white sm:text-2xl">{c.inboxTitle}</h1>
          <p className="mt-1 text-xs text-[#8e9bb5]">{c.inboxSub}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowNew(true);
            setMobileDetailOpen(true);
            setError("");
          }}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-white px-4 py-2.5 text-xs font-semibold text-[#060911] transition hover:bg-white/90 sm:w-auto"
        >
          <Plus className="h-4 w-4" />
          {c.newMsgBtn}
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-[28px] border border-white/[0.09] bg-white/[0.03] p-12 text-xs text-[#8e9bb5] backdrop-blur-2xl">
          <Loader2 className="h-4 w-4 animate-spin text-[#7dede5]" />
          {shop.loading}
        </div>
      ) : (
        <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[310px_minmax(0,1fr)] lg:gap-5">
          {/* Left: Thread List */}
          <div
            className={`min-w-0 max-w-full space-y-2 overflow-hidden rounded-[28px] border border-white/[0.09] bg-white/[0.03] p-3.5 backdrop-blur-2xl sm:p-4 ${
              showMobileList ? "block" : "hidden lg:block"
            }`}
          >
            {threads.length === 0 ? (
              <p className="p-4 text-center text-xs text-[#8e9bb5]">{c.noThreads}</p>
            ) : (
              threads.map((t) => {
                const isActive = !showNew && t.id === selectedId;
                const cleanTitle = formatFriendlySubject(t.subject) || t.ticket_code;
                const lastMsg = t.messages[t.messages.length - 1];
                const lastParsed = lastMsg ? parseMessageAttachments(lastMsg.body) : null;
                const lastPreview = lastParsed
                  ? lastParsed.text.replace(/\s+/g, " ").trim() ||
                    (lastParsed.attachments.length > 0 ? `📎 ${lastParsed.attachments[0].name}` : "")
                  : "";
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => handleSelectThread(t)}
                    className={`group flex w-full min-w-0 items-center gap-3 overflow-hidden rounded-2xl border p-3.5 text-left transition active:scale-[0.99] ${
                      isActive
                        ? "border-white/20 bg-white/[0.08]"
                        : t.unread_by_user
                          ? "border-amber-400/25 bg-amber-400/[0.05] hover:bg-amber-400/[0.09]"
                          : "border-white/[0.06] bg-white/[0.02] hover:border-white/[0.14] hover:bg-white/[0.05]"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="shrink-0 font-mono text-[10.5px] font-medium text-[#8e9bb5]">
                            {t.ticket_code}
                          </span>
                          <span
                            className={`shrink-0 rounded-full border px-2 py-0.5 text-[9.5px] font-semibold ${statusPillClass(t.status)}`}
                          >
                            {statusLabel(t.status)}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          {t.unread_by_user && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2 py-0.5 text-[9.5px] font-bold text-[#120d02]">
                              {newBadgeLabel}
                            </span>
                          )}
                          <span className="text-[10px] text-[#6e7e99]">
                            {formatTimeShort(t.updated_at)}
                          </span>
                        </div>
                      </div>

                      <div className="mt-1.5 line-clamp-2 break-words text-[13px] font-medium leading-snug text-white">
                        {cleanTitle}
                      </div>

                      {lastPreview && (
                        <p className="mt-1 truncate text-[11px] text-[#8e9bb5]">
                          <span className="font-medium text-[#c5d9e8]">
                            {lastMsg.sender === "admin" ? `${c.teamName} : ` : `${c.youLabel} : `}
                          </span>
                          {lastPreview}
                        </p>
                      )}
                    </div>

                    <ChevronRight className="h-4 w-4 shrink-0 text-[#6e7e99] transition group-hover:translate-x-0.5 group-hover:text-white" />
                  </button>
                );
              })
            )}
          </div>

          {/* Right: New Message or Active Chat */}
          <div
            className={`flex min-h-[420px] min-w-0 max-w-full flex-col justify-between overflow-hidden rounded-[28px] border border-white/[0.09] bg-white/[0.03] p-4 backdrop-blur-2xl sm:min-h-[460px] sm:p-6 ${
              showMobileList ? "hidden lg:flex" : "flex"
            }`}
          >
            {threads.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setMobileDetailOpen(false);
                  setShowNew(false);
                }}
                className="mb-3 inline-flex w-fit items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs font-medium text-[#c5d9e8] transition hover:bg-white/[0.1] hover:text-white lg:hidden"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                {backLabel}
              </button>
            )}

            {showNew || !activeThread ? (
              <form onSubmit={handleCreateThread} className="space-y-3.5 sm:space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-semibold tracking-tight text-white">{c.newMsgBtn}</h2>
                  {subject.trim() && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#7dede5]/25 bg-[#7dede5]/10 px-3 py-1 text-[11px] font-medium text-[#c8f4ff]">
                      {subject.trim()}
                    </span>
                  )}
                </div>
                <textarea
                  required
                  rows={5}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      if (!sending && body.trim()) {
                        e.currentTarget.form?.requestSubmit();
                      }
                    }
                  }}
                  placeholder={c.messagePlaceholder}
                  maxLength={3000}
                  className="w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-3.5 text-[16px] text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30 sm:text-sm"
                />
                {error && (
                  <div className="rounded-2xl border border-rose-500/25 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
                    {error}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={sending || !body.trim()}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-[#060911] transition hover:bg-white/90 disabled:opacity-40 sm:w-auto"
                >
                  {sending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  {sending ? c.sending : c.sendBtn}
                </button>
              </form>
            ) : (
              <>
                <div className="border-b border-white/[0.08] pb-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h2 className="break-words text-sm font-semibold leading-snug text-white sm:text-base">
                        {formatFriendlySubject(activeThread.subject) || activeThread.subject}
                      </h2>
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[10.5px] text-[#8e9bb5]">
                          {activeThread.ticket_code}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusPillClass(activeThread.status)}`}
                        >
                          {statusLabel(activeThread.status)}
                        </span>
                        <span className="inline-flex items-center gap-1 text-[10.5px] text-emerald-300/90">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                          {c.teamName}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="my-4 max-h-[55vh] flex-1 space-y-3 overflow-y-auto pr-1 lg:max-h-[460px]">
                  {activeThread.messages.map((msg, idx) => {
                    const isUser = msg.sender === "user";
                    const parsed = parseMessageAttachments(msg.body);
                    const isConfirming = confirmDeleteMsgId === msg.id;
                    const lastUserIdx = activeThread.messages.reduce(
                      (acc, item, i) => (item.sender === "user" ? i : acc),
                      -1
                    );
                    const showReceipt = isUser && idx === lastUserIdx;
                    const seenByTeam = activeThread.unread_by_admin === false;
                    return (
                      <div
                        key={msg.id}
                        className={`group flex min-w-0 flex-col ${isUser ? "items-end" : "items-start"}`}
                      >
                        <div className="mb-1 flex items-center gap-1.5 text-[10px] font-medium text-[#6e7e99]">
                          <span>{isUser ? c.youLabel : c.teamName}</span>
                          <span>·</span>
                          <span>{formatTimeShort(msg.created_at)}</span>
                          {isUser &&
                            (isConfirming ? (
                              <span className="ml-1 inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={deletingMsgId === msg.id}
                                  onClick={() => handleDeleteMessage(msg.id)}
                                  className="rounded-md bg-rose-500/25 px-1.5 py-0.5 text-[10px] font-semibold text-rose-200 hover:bg-rose-500/40"
                                >
                                  {deletingMsgId === msg.id
                                    ? "…"
                                    : lang === "fr"
                                      ? "Supprimer"
                                      : lang === "es"
                                        ? "Eliminar"
                                        : lang === "pt"
                                          ? "Excluir"
                                          : lang === "ar"
                                            ? "حذف"
                                            : lang === "ja"
                                              ? "削除"
                                              : lang === "zh"
                                                ? "删除"
                                                : lang === "ru"
                                                  ? "Удалить"
                                                  : "Delete"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteMsgId(null)}
                                  className="rounded-md p-0.5 text-[#8e9bb5] hover:text-white"
                                  aria-label="Cancel"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteMsgId(msg.id)}
                                title={
                                  lang === "fr"
                                    ? "Supprimer ce message"
                                    : lang === "zh"
                                      ? "删除此消息"
                                      : lang === "ru"
                                        ? "Удалить сообщение"
                                        : "Delete message"
                                }
                                className="ml-0.5 rounded-md p-0.5 text-[#6e7e99] opacity-70 transition hover:bg-rose-500/15 hover:text-rose-300 sm:opacity-0 sm:group-hover:opacity-100"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            ))}
                        </div>
                        <div
                          className={`max-w-[90%] break-words whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-[13px] leading-relaxed sm:max-w-[82%] sm:text-xs ${
                            isUser
                              ? "rounded-tr-sm bg-white text-[#060911]"
                              : "rounded-tl-sm border border-white/[0.08] bg-white/[0.06] text-white/95"
                          }`}
                        >
                          {parsed.text}
                          <MessageAttachmentsView
                            attachments={parsed.attachments}
                            lightBubble={isUser}
                          />
                        </div>
                        {showReceipt && (
                          <span
                            className={`mt-1 inline-flex items-center gap-1 text-[10px] font-medium ${
                              seenByTeam ? "text-[#7dede5]" : "text-[#6e7e99]"
                            }`}
                          >
                            {seenByTeam ? (
                              <>
                                <CheckCheck className="h-3 w-3" />
                                {lang === "fr"
                                  ? "Vu par l'équipe"
                                  : lang === "es"
                                    ? "Visto por el equipo"
                                    : lang === "pt"
                                      ? "Visto pela equipe"
                                      : lang === "ar"
                                        ? "تمت القراءة"
                                        : lang === "ja"
                                          ? "既読"
                                          : lang === "zh"
                                            ? "团队已读"
                                            : lang === "ru"
                                              ? "Просмотрено командой"
                                              : "Seen by team"}
                              </>
                            ) : (
                              <>
                                <Check className="h-3 w-3" />
                                {lang === "fr"
                                  ? "Envoyé"
                                  : lang === "es"
                                    ? "Enviado"
                                    : lang === "pt"
                                      ? "Enviado"
                                      : lang === "ar"
                                        ? "تم الإرسال"
                                        : lang === "ja"
                                          ? "送信済み"
                                          : lang === "zh"
                                            ? "已发送"
                                            : lang === "ru"
                                              ? "Отправлено"
                                              : "Sent"}
                              </>
                            )}
                          </span>
                        )}
                      </div>
                    );
                  })}
                  <div ref={messagesEndRef} />
                </div>

                <form onSubmit={handleSendReply} className="space-y-2 border-t border-white/[0.08] pt-3.5">
                  {error && (
                    <div className="rounded-2xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-200">
                      {error}
                    </div>
                  )}
                  <PendingAttachmentsStrip
                    attachments={pendingAttachments}
                    onRemove={(id) =>
                      setPendingAttachments((prev) => prev.filter((a) => a.id !== id))
                    }
                  />
                  <div className="flex items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      accept={ALLOWED_ATTACHMENT_ACCEPT}
                      onChange={handleFileSelect}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingFile || pendingAttachments.length >= 5}
                      onClick={() => fileInputRef.current?.click()}
                      title={
                        lang === "fr"
                          ? "Joindre un fichier"
                          : lang === "zh"
                            ? "添加附件"
                            : lang === "ru"
                              ? "Прикрепить файл"
                              : "Attach a file"
                      }
                      aria-label={
                        lang === "fr"
                          ? "Joindre un fichier"
                          : lang === "zh"
                            ? "添加附件"
                            : lang === "ru"
                              ? "Прикрепить файл"
                              : "Attach a file"
                      }
                      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/12 bg-white/[0.04] text-[#c5d9e8] transition hover:border-white/25 hover:bg-white/[0.1] hover:text-white disabled:opacity-40 sm:h-10 sm:w-10"
                    >
                      {uploadingFile ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Paperclip className="h-4 w-4" />
                      )}
                    </button>
                    <input
                      type="text"
                      required={pendingAttachments.length === 0}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder={c.replyPlaceholder}
                      maxLength={3000}
                      className="min-w-0 flex-1 rounded-2xl border border-white/12 bg-black/30 px-4 py-2.5 text-[16px] text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30 sm:text-sm"
                    />
                    <button
                      type="submit"
                      disabled={sending || uploadingFile || (!replyText.trim() && pendingAttachments.length === 0)}
                      aria-label={c.sendBtn}
                      className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-white px-4 text-xs font-semibold text-[#060911] transition hover:bg-white/90 disabled:opacity-40 sm:h-auto sm:py-2.5"
                    >
                      {sending ? (
                        <Loader2 className="h-4 w-4 animate-spin sm:h-3.5 sm:w-3.5" />
                      ) : (
                        <Send className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                      )}
                      <span className="hidden sm:inline">{c.sendBtn}</span>
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

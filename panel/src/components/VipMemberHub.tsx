"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { PromoCountdown } from "@/components/PromoCountdown";
import {
  Activity,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Gift,
  KeyRound,
  ListVideo,
  Loader2,
  Lock,
  Mail,
  MailPlus,
  Maximize2,
  MessageCircle,
  MessageSquare,
  Minimize2,
  Paperclip,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  Send,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  Tv,
  User,
  X,
} from "lucide-react";
import {
  extractCatalogueCardMarker,
  FREE_TRIAL_CATALOGUE_CTA,
  getFreeTrialTeaserImageSrc,
  isFree14DayActivationMessage,
} from "@/lib/free-trial-catalogue-card";
import type { PanelLang } from "@/lib/i18n";
import { trackVipEvent } from "@/lib/vip-analytics";
import { classifyPlaylistUrlHint, isLikelyM3uUrl, normalizePlaylistUrl, type PlaylistUrlHint } from "@/lib/playlist-url";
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
  getChristmasFlashSaleStatus,
  getLicenseImagePath,
  getLocalizedPortalMultiPack,
  getPortalMultiPacks,
  PORTAL_MULTI_PACKS,
  type PortalMultiPackCode,
  type PortalPlanCode,
} from "@/lib/portal-packs";
import type { CartEntry } from "@/components/PortalCartDrawer";
import { VipInstallAppBanner } from "@/components/VipInstallAppBanner";
import { VipNewsBubble } from "@/components/VipNewsBubble";
import { VipAiTriagePanel } from "@/components/VipAiTriagePanel";
import { SupportHoursBanner } from "@/components/SupportHoursBanner";
import {
  hasPendingAiEscalation,
  isThreadAiActive,
  stripAiMarkers,
} from "@/lib/vip-thread-ai";
import type { BonusState } from "@/components/VipBonusBubble";
import { VipFreeYearCard } from "@/components/VipFreeYearCard";
import { VipNoPlaylistTrialCard } from "@/components/VipNoPlaylistTrialCard";
import { VipSyncPlaylistBanner } from "@/components/VipSyncPlaylistBanner";
import { getVipStockCopy, type VipPassStockPublic } from "@/lib/vip-credits-rules";
import { VipPassPodiumCarousel } from "@/components/VipPassPodiumCarousel";
import { VipCatalogueSpotlightTeaser } from "@/components/VipCatalogueSpotlightTeaser";
import { AppDownloadsSection } from "@/components/AppDownloadsSection";
import { isChristmasSeason } from "@/components/VipChristmasSnow";
import type { ExternalVoucherState } from "@/lib/vip-external-voucher";
import { VipAvatarBadge, VipBoutiqueGate } from "@/components/VipBoutiqueGate";
import {
  formatCatalogueLocalPrice,
  LOCAL_CURRENCY_NOTE,
  resolveCatalogueCurrency,
} from "@/lib/local-currency";
import {
  DraftFilesStrip,
  EmojiPickerButton,
  VoiceDictationButton,
  VoiceListeningPill,
  VoiceRecorderButton,
} from "@/components/ChatComposerTools";

export interface MemberDeviceSummary {
  id: string;
  mac_address: string;
  platform: string;
  app_version: string;
  latest_version?: string | null;
  update_available?: boolean;
  country_code?: string | null;
  effective_status: string;
  days_remaining: number | null;
  trial_ends_at: string;
  license_expires_at: string | null;
  free_year_claimable?: boolean;
  free_offer_claimed?: boolean;
  no_playlist_extension_claimable?: boolean;
  no_playlist_extension_claimed?: boolean;
  playlists_count: number;
  local_sources_count: number;
  portal_url: string;
}

export interface MemberContactInfo {
  email: string | null;
  name: string | null;
  phone: string | null;
}

export interface MemberVipOrder {
  id: string;
  pack_label: string;
  order_code: string | null;
  status: "validating" | "validated";
  gift_voucher_code: string | null;
  created_at: string;
  estimated_activation_at?: string | null;
  eta_countdown?: string | null;
  progress_pct?: number | null;
  support_is_online?: boolean | null;
}

export interface MemberMePayload {
  code: string;
  customer_email: string | null;
  contact?: MemberContactInfo | null;
  vip_avatar?: string | null;
  device: MemberDeviceSummary | null;
  visitor_country?: string | null;
  pack_vouchers?: Array<{
    code: string;
    plan: string;
    redeemed_at: string | null;
    created_at: string;
  }>;
  vip_orders?: MemberVipOrder[];
  vip_pass?: {
    plan: "1m" | "3m" | "6m" | "12m";
    label: string;
    activated_at: string;
    expires_at: string | null;
    source: "manual" | "stripe" | "boutique";
  } | null;
  unread_messages: number;
  tickets_count: number;
  bonus?: BonusState | null;
  external_voucher?: ExternalVoucherState | null;
  boutique_unlocked?: boolean;
  vip_passes_visible?: boolean;
  vip_pass_stock?: VipPassStockPublic | null;
  vip_region_blocked?: boolean;
  mfa_enabled?: boolean;
  has_paid_purchase?: boolean;
  license_credit?: {
    eligible: boolean;
    amount_cents: number;
    currency: string;
    kind?: "b2c_1y" | "b2c_lifetime" | null;
  } | null;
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
  de: {
    heroBadge: "PRIVATER MITGLIEDBEREICH · APAZPLAYER",
    welcomeTitle: "Willkommen in deinem Mitgliederbereich",
    welcomeSub:
      "Dein persönliches Zentrum: Überprüfe den Status deines Geräts, verwalte deine Playlists und kontaktiere direkt unser Support-Team.",
    memberCodeLabel: "Mitgliedscode",
    macLabel: "MAC-Adresse",
    licenseLabel: "App-Lizenz",
    playlistsLabel: "Playlists",
    statusLifetime: "Lebenslange Lizenz",
    status1y: "1-Jahres-Lizenz",
    statusTrial: "Kostenlose Testversion",
    statusExpired: "Abgelaufen",
    playlistsActive: "aktiv",
    playlistsNone: "Noch nicht festgelegt",
    shopBtn: "Mitgliedswerkzeuge",
    msgQuickBtn: "Nachricht an unser Team",
    unreadBanner: "Unser Team hat auf deine Nachricht geantwortet!",
    unreadBtn: "Antwort lesen",
    universesTitle: "Deine Player-Fähigkeiten",
    universesSub: "Genieße deine eigenen M3U / Xtream-Playlists in 4K HDR auf all deinen Bildschirmen.",
    uSportsTitle: "Ruckelfreie 4K-Wiedergabe",
    uSportsSub: "Hardwarebeschleunigte Dekodierung für deine Live-Streams",
    uCinemaTitle: "Kino & 4K HDR",
    uCinemaSub: "Unterstützung für mehrere Audio-Tracks und Untertitel",
    uSeriesTitle: "Serienorganisation",
    uSeriesSub: "Staffelgruppierung, Fortsetzung der Wiedergabe und Favoriten",
    uFamilyTitle: "Elternkontrolle",
    uFamilySub: "PIN-Schutz und Verwaltung mehrerer Bildschirme",
    platformsStripLabel: "Kompatibilität mit mehreren Bildschirmen",
    servicesTitle: "Deine Mitgliedswerkzeuge & Dienstleistungen",
    msgCardTitle: "Direktnachrichten",
    msgCardSub:
      "Hast du eine Frage zur Geräteeinrichtung, Playlists oder deiner Lizenz? Kontaktiere unser Team direkt 7/7.",
    msgCardBtn: "Nachrichten öffnen",
    portalCardTitle: "Playlists & Lizenzportal",
    portalCardSub:
      "Füge deine M3U / Xtream-Playlists in 20 Sekunden auf deinem Gerät hinzu oder aktualisiere sie (vorab ausgefüllte Anmeldung).",
    portalCardBtn: "Mein Portal öffnen",
    updateCardTitle: "Neueste ApazPlayer-Version",
    updateCardSub:
      "Lade die neueste Version für Windows, Android TV, PlayStation 5 oder Smart TV herunter.",
    updateCardBtn: "Downloads anzeigen",
    guideTitle: "Schnellstart in 3 Schritten",
    step1Title: "1. App verbunden",
    step1Desc: "Dein Gerät wird erkannt und mit deinem persönlichen Mitgliedscode verknüpft.",
    step2Title: "2. Deine M3U / Xtream-Playlists",
    step2DescEmpty:
      "Noch keine Playlist erkannt: Füge deinen eigenen M3U-Link oder Xtream-Account im Portal hinzu.",
    step2DescReady: "Playlist aktiv auf deinem Gerät — du bist bereit, in 4K zu streamen.",
    step3Title: "3. Priorisierte Unterstützung",
    step3Desc: "Brauchst du Hilfe bei der Einrichtung oder deiner Lizenz? Kontaktiere uns direkt in Nachrichten.",
    inboxTitle: "ApazPlayer Direktnachrichten",
    inboxSub: "Chatte direkt mit unserem Support-Team. Deine Nachrichten sind automatisch mit deinem Gerät verknüpft.",
    newMsgBtn: "Neue Nachricht",
    noThreads: "Noch keine Gespräche. Klicke auf „Neue Nachricht“, um unser Team zu kontaktieren!",
    subjectPlaceholder: "Betreff (z.B. Hilfe bei der Einrichtung, Lizenz, Gerät…)",
    emailPlaceholder: "Deine E-Mail (optional, für Antwortbenachrichtigungen)",
    messagePlaceholder: "Schreibe hier deine Nachricht…",
    replyPlaceholder: "Schreibe eine Antwort…",
    sendBtn: "Senden",
    sending: "Wird gesendet…",
    teamName: "ApazPlayer-Team",
    youLabel: "Du",
    statusOpen: "Offen",
    statusProgress: "In Bearbeitung",
    statusResolved: "Gelöst"
  },
  it: {
    heroBadge: "AREA RISERVATA AI MEMBRI · APAZPLAYER",
    welcomeTitle: "Benvenuto nella tua Area Membri",
    welcomeSub:
      "Il tuo hub personale: controlla lo stato del tuo dispositivo, gestisci le tue playlist e contatta direttamente il nostro team di supporto.",
    memberCodeLabel: "Codice Membro",
    macLabel: "Indirizzo MAC",
    licenseLabel: "Licenza App",
    playlistsLabel: "Playlist",
    statusLifetime: "Licenza a vita",
    status1y: "Licenza di 1 anno",
    statusTrial: "Prova gratuita",
    statusExpired: "Scaduta",
    playlistsActive: "attiva",
    playlistsNone: "Non impostata ancora",
    shopBtn: "Strumenti per Membri",
    msgQuickBtn: "Contatta il nostro team",
    unreadBanner: "Il nostro team ha risposto al tuo messaggio!",
    unreadBtn: "Leggi risposta",
    universesTitle: "Le tue capacità del player",
    universesSub: "Goditi le tue playlist M3U / Xtream in 4K HDR su tutti i tuoi schermi.",
    uSportsTitle: "Riproduzione fluida in 4K",
    uSportsSub: "Decodifica accelerata dall'hardware per i tuoi live stream",
    uCinemaTitle: "Cinema & 4K HDR",
    uCinemaSub: "Supporto per più tracce audio e sottotitoli",
    uSeriesTitle: "Organizzazione delle Serie",
    uSeriesSub: "Raggruppamento delle stagioni, riprendi la riproduzione e preferiti",
    uFamilyTitle: "Controllo Genitori",
    uFamilySub: "Protezione con PIN e gestione multi-schermo",
    platformsStripLabel: "Compatibilità multi-schermo",
    servicesTitle: "I tuoi strumenti e servizi per membri",
    msgCardTitle: "Messaggistica Diretta",
    msgCardSub:
      "Hai domande sulla configurazione del dispositivo, playlist o licenza? Contatta il nostro team direttamente 7/7.",
    msgCardBtn: "Apri Messaggistica",
    portalCardTitle: "Portale Playlist & Licenza",
    portalCardSub:
      "Aggiungi o aggiorna le tue playlist M3U / Xtream in 20 secondi sul tuo dispositivo (accesso precompilato).",
    portalCardBtn: "Apri il mio Portale",
    updateCardTitle: "Ultima Versione di ApazPlayer",
    updateCardSub:
      "Scarica l'ultima versione per Windows, Android TV, PlayStation 5 o Smart TV.",
    updateCardBtn: "Visualizza download",
    guideTitle: "Avvio rapido in 3 passaggi",
    step1Title: "1. App connessa",
    step1Desc: "Il tuo dispositivo è riconosciuto e collegato al tuo Codice Membro personale.",
    step2Title: "2. Le tue playlist M3U / Xtream",
    step2DescEmpty:
      "Nessuna playlist rilevata: aggiungi il tuo link M3U o account Xtream nel Portale.",
    step2DescReady: "Playlist attiva sul tuo dispositivo — sei pronto per lo streaming in 4K.",
    step3Title: "3. Assistenza prioritaria",
    step3Desc: "Hai bisogno di aiuto con la configurazione o la tua licenza? Contattaci direttamente nei Messaggi.",
    inboxTitle: "Messaggistica Diretta ApazPlayer",
    inboxSub: "Chatta direttamente con il nostro team di supporto. I tuoi messaggi sono automaticamente collegati al tuo dispositivo.",
    newMsgBtn: "Nuovo messaggio",
    noThreads: "Nessuna conversazione ancora. Clicca su “Nuovo messaggio” per contattare il nostro team!",
    subjectPlaceholder: "Oggetto (es. Aiuto configurazione, licenza, dispositivo…)",
    emailPlaceholder: "La tua email (opzionale, per notifiche di risposta)",
    messagePlaceholder: "Scrivi qui il tuo messaggio…",
    replyPlaceholder: "Scrivi una risposta…",
    sendBtn: "Invia",
    sending: "Invio in corso…",
    teamName: "Team ApazPlayer",
    youLabel: "Tu",
    statusOpen: "Aperto",
    statusProgress: "In corso",
    statusResolved: "Risolto"
  },
  nl: {
    heroBadge: "PRIVÉ LIDGEBIED · APAZPLAYER",
    welcomeTitle: "Welkom in jouw Ledengebied",
    welcomeSub:
      "Jouw persoonlijke hub: controleer de status van je apparaat, beheer je afspeellijsten en neem rechtstreeks contact op met ons ondersteuningsteam.",
    memberCodeLabel: "Lidcode",
    macLabel: "MAC-adres",
    licenseLabel: "App-licentie",
    playlistsLabel: "Afspeellijsten",
    statusLifetime: "Levenslange licentie",
    status1y: "1-Jaar Licentie",
    statusTrial: "Gratis Proefperiode",
    statusExpired: "Verlopen",
    playlistsActive: "actief",
    playlistsNone: "Nog niet ingesteld",
    shopBtn: "Lidgereedschappen",
    msgQuickBtn: "Stuur een bericht naar ons team",
    unreadBanner: "Ons team heeft op je bericht gereageerd!",
    unreadBtn: "Lees antwoord",
    universesTitle: "Jouw speler mogelijkheden",
    universesSub: "Geniet van je eigen M3U / Xtream afspeellijsten in 4K HDR op al je schermen.",
    uSportsTitle: "Vloeiende 4K Afspelen",
    uSportsSub: "Hardwareversnelde decodering voor je live streams",
    uCinemaTitle: "Bioscoop & 4K HDR",
    uCinemaSub: "Ondersteuning voor meerdere audiotracks en ondertitels",
    uSeriesTitle: "Serieorganisatie",
    uSeriesSub: "Seizoensgroepering, hervat afspelen en favorieten",
    uFamilyTitle: "Ouderlijke Controle",
    uFamilySub: "PIN-bescherming en multi-schermbeheer",
    platformsStripLabel: "Multi-scherm compatibiliteit",
    servicesTitle: "Jouw lidgereedschappen & diensten",
    msgCardTitle: "Directe Berichten",
    msgCardSub:
      "Heb je een vraag over de apparaatinstelling, afspeellijsten of je licentie? Neem rechtstreeks contact op met ons team 7/7.",
    msgCardBtn: "Berichten openen",
    portalCardTitle: "Afspeellijsten & Licentieportaal",
    portalCardSub:
      "Voeg je M3U / Xtream afspeellijsten in 20 seconden toe of werk ze bij op je apparaat (vooraf ingevulde aanmelding).",
    portalCardBtn: "Open mijn Portaal",
    updateCardTitle: "Laatste ApazPlayer Versie",
    updateCardSub:
      "Download de nieuwste versie voor Windows, Android TV, PlayStation 5 of Smart TV.",
    updateCardBtn: "Bekijk downloads",
    guideTitle: "Snelle start in 3 stappen",
    step1Title: "1. App verbonden",
    step1Desc: "Je apparaat wordt herkend en gekoppeld aan je persoonlijke Lidcode.",
    step2Title: "2. Jouw M3U / Xtream afspeellijsten",
    step2DescEmpty:
      "Geen afspeellijst gedetecteerd: voeg je eigen M3U-link of Xtream-account toe in het Portaal.",
    step2DescReady: "Afspeellijst actief op je apparaat — je bent helemaal klaar om in 4K te streamen.",
    step3Title: "3. Prioriteit ondersteuning",
    step3Desc: "Heb je hulp nodig bij de installatie of je licentie? Neem rechtstreeks contact met ons op in Berichten.",
    inboxTitle: "ApazPlayer Directe Berichten",
    inboxSub: "Chat direct met ons ondersteuningsteam. Je berichten zijn automatisch gekoppeld aan je apparaat.",
    newMsgBtn: "Nieuw bericht",
    noThreads: "Nog geen gesprekken. Klik op “Nieuw bericht” om contact op te nemen met ons team!",
    subjectPlaceholder: "Onderwerp (bijv. Hulp bij installatie, licentie, apparaat…)",
    emailPlaceholder: "Je e-mail (optioneel, voor antwoordmeldingen)",
    messagePlaceholder: "Schrijf hier je bericht…",
    replyPlaceholder: "Schrijf een antwoord…",
    sendBtn: "Verzenden",
    sending: "Verzenden…",
    teamName: "ApazPlayer Team",
    youLabel: "Jij",
    statusOpen: "Open",
    statusProgress: "In behandeling",
    statusResolved: "Opgelost"
  },
  pl: {
    heroBadge: "PRYWATNA STREFA CZŁONKOWSKA · APAZPLAYER",
    welcomeTitle: "Witamy w Twojej Strefie Członkowskiej",
    welcomeSub:
      "Twoje osobiste centrum: sprawdzaj status urządzenia, zarządzaj listami i kontaktuj się z naszym zespołem wsparcia.",
    memberCodeLabel: "Kod członkowski",
    macLabel: "Adres MAC",
    licenseLabel: "Licencja aplikacji",
    playlistsLabel: "Listy odtwarzania",
    statusLifetime: "Licencja dożywotnia",
    status1y: "Licencja 1 rok",
    statusTrial: "Okres próbny",
    statusExpired: "Wygasła",
    playlistsActive: "aktywne",
    playlistsNone: "Jeszcze nie dodano",
    shopBtn: "Narzędzia członka",
    msgQuickBtn: "Wyślij wiadomość do zespołu",
    unreadBanner: "Nasz zespół odpowiedział na Twoją wiadomość!",
    unreadBtn: "Przeczytaj odpowiedź",
    universesTitle: "Możliwości Twojego odtwarzacza",
    universesSub: "Korzystaj z własnych list M3U / Xtream w 4K HDR na wszystkich ekranach.",
    uSportsTitle: "Płynne odtwarzanie 4K",
    uSportsSub: "Sprzętowe dekodowanie transmisji na żywo",
    uCinemaTitle: "Kino i 4K HDR",
    uCinemaSub: "Obsługa wielu ścieżek audio i napisów",
    uSeriesTitle: "Organizacja seriali",
    uSeriesSub: "Grupowanie sezonów, wznawianie i ulubione",
    uFamilyTitle: "Kontrola rodzicielska",
    uFamilySub: "Ochrona PIN i zarządzanie wieloma ekranami",
    platformsStripLabel: "Zgodność z wieloma ekranami",
    servicesTitle: "Twoje narzędzia i usługi",
    msgCardTitle: "Wiadomości bezpośrednie",
    msgCardSub: "Pytanie o konfigurację, listy lub licencję? Napisz bezpośrednio do naszego zespołu 7/7.",
    msgCardBtn: "Otwórz wiadomości",
    portalCardTitle: "Portal list i licencji",
    portalCardSub: "Dodaj lub zaktualizuj listy M3U / Xtream w 20 sekund.",
    portalCardBtn: "Otwórz mój portal",
    updateCardTitle: "Najnowsza wersja ApazPlayer",
    updateCardSub: "Pobierz najnowszą wersję na Windows, Android TV, PlayStation 5 lub Smart TV.",
    updateCardBtn: "Zobacz pobieranie",
    guideTitle: "Szybki start w 3 krokach",
    step1Title: "1. Aplikacja połączona",
    step1Desc: "Twoje urządzenie jest rozpoznane i powiązane z kodem członkowskim.",
    step2Title: "2. Twoje listy M3U / Xtream",
    step2DescEmpty: "Nie wykryto listy: dodaj link M3U lub konto Xtream w Portalu.",
    step2DescReady: "Lista aktywna na urządzeniu — wszystko gotowe do oglądania w 4K.",
    step3Title: "3. Priorytetowe wsparcie",
    step3Desc: "Potrzebujesz pomocy z instalacją lub licencją? Napisz w Wiadomościach.",
    inboxTitle: "Wiadomości ApazPlayer",
    inboxSub: "Rozmawiaj bezpośrednio z zespołem. Wiadomości są powiązane z Twoim urządzeniem.",
    newMsgBtn: "Nowa wiadomość",
    noThreads: "Brak rozmów. Kliknij „Nowa wiadomość”, aby napisać do zespołu!",
    subjectPlaceholder: "Temat (np. Pomoc w konfiguracji, licencja, urządzenie…)",
    emailPlaceholder: "Twój e-mail (opcjonalnie, do powiadomień)",
    messagePlaceholder: "Napisz wiadomość…",
    replyPlaceholder: "Napisz odpowiedź…",
    sendBtn: "Wyślij",
    sending: "Wysyłanie…",
    teamName: "Zespół ApazPlayer",
    youLabel: "Ty",
    statusOpen: "Otwarte",
    statusProgress: "W trakcie",
    statusResolved: "Rozwiązane"
  },
  tr: {
    heroBadge: "ÖZEL ÜYE ALANI · APAZPLAYER",
    welcomeTitle: "Üye Alanınıza Hoş Geldiniz",
    welcomeSub:
      "Kişisel merkeziniz: cihaz durumunuzu kontrol edin, listelerinizi yönetin ve destek ekibimizle doğrudan iletişime geçin.",
    memberCodeLabel: "Üye kodu",
    macLabel: "MAC Adresi",
    licenseLabel: "Uygulama lisansı",
    playlistsLabel: "Oynatma listeleri",
    statusLifetime: "Ömür boyu lisans",
    status1y: "1 Yıllık lisans",
    statusTrial: "Ücretsiz deneme",
    statusExpired: "Süresi doldu",
    playlistsActive: "aktif",
    playlistsNone: "Henüz eklenmedi",
    shopBtn: "Üye araçları",
    msgQuickBtn: "Ekibimize mesaj gönder",
    unreadBanner: "Ekibimiz mesajınızı yanıtladı!",
    unreadBtn: "Yanıtı oku",
    universesTitle: "Oynatıcınızın özellikleri",
    universesSub: "Kendi M3U / Xtream listelerinizi tüm ekranlarınızda 4K HDR izleyin.",
    uSportsTitle: "Akıcı 4K oynatma",
    uSportsSub: "Canlı yayınlar için donanım hızlandırmalı kod çözme",
    uCinemaTitle: "Sinema ve 4K HDR",
    uCinemaSub: "Çoklu ses ve altyazı desteği",
    uSeriesTitle: "Dizi düzenleme",
    uSeriesSub: "Sezon gruplama, kaldığın yerden devam ve favoriler",
    uFamilyTitle: "Ebeveyn denetimi",
    uFamilySub: "PIN koruması ve çoklu ekran yönetimi",
    platformsStripLabel: "Çoklu ekran uyumluluğu",
    servicesTitle: "Üye araçlarınız ve hizmetleriniz",
    msgCardTitle: "Doğrudan mesajlar",
    msgCardSub: "Kurulum, liste veya lisans hakkında sorunuz mu var? Ekibimize 7/7 yazın.",
    msgCardBtn: "Mesajları aç",
    portalCardTitle: "Listeler ve lisans portalı",
    portalCardSub: "M3U / Xtream listelerinizi 20 saniyede ekleyin veya güncelleyin.",
    portalCardBtn: "Portalımı aç",
    updateCardTitle: "En son ApazPlayer sürümü",
    updateCardSub: "Windows, Android TV, PlayStation 5 veya Smart TV için en son sürümü indirin.",
    updateCardBtn: "İndirmeleri gör",
    guideTitle: "3 adımda hızlı başlangıç",
    step1Title: "1. Uygulama bağlı",
    step1Desc: "Cihazınız tanındı ve kişisel Üye Kodunuza bağlandı.",
    step2Title: "2. M3U / Xtream listeleriniz",
    step2DescEmpty: "Liste bulunamadı: Portalda M3U bağlantınızı veya Xtream hesabınızı ekleyin.",
    step2DescReady: "Liste cihazınızda aktif — 4K izlemeye hazırsınız.",
    step3Title: "3. Öncelikli destek",
    step3Desc: "Kurulum veya lisans için yardım mı gerekiyor? Mesajlardan bize yazın.",
    inboxTitle: "ApazPlayer Doğrudan Mesajlar",
    inboxSub: "Destek ekibimizle doğrudan sohbet edin. Mesajlar cihazınıza otomatik bağlanır.",
    newMsgBtn: "Yeni mesaj",
    noThreads: "Henüz sohbet yok. Ekibimize ulaşmak için “Yeni mesaj”a tıklayın!",
    subjectPlaceholder: "Konu (ör. Kurulum yardımı, lisans, cihaz…)",
    emailPlaceholder: "E-postanız (isteğe bağlı, yanıt bildirimleri için)",
    messagePlaceholder: "Mesajınızı buraya yazın…",
    replyPlaceholder: "Bir yanıt yazın…",
    sendBtn: "Gönder",
    sending: "Gönderiliyor…",
    teamName: "ApazPlayer Ekibi",
    youLabel: "Siz",
    statusOpen: "Açık",
    statusProgress: "İşlemde",
    statusResolved: "Çözüldü"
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

const M3U_IN_XTREAM_HINT: Record<PanelLang, { text: string; cta: string }> = {
  fr: { text: "Cela ressemble à un lien M3U.", cta: "Basculer en M3U" },
  en: { text: "This looks like an M3U link.", cta: "Switch to M3U" },
  es: { text: "Esto parece un enlace M3U.", cta: "Cambiar a M3U" },
  pt: { text: "Isto parece um link M3U.", cta: "Mudar para M3U" },
  ar: { text: "يبدو أن هذا رابط M3U.", cta: "التبديل إلى M3U" },
  ja: { text: "M3Uリンクのようです。", cta: "M3Uに切り替え" },
  zh: { text: "这看起来像是一个 M3U 链接。", cta: "切换到 M3U" },
  ru: { text: "Похоже, это ссылка M3U.", cta: "Переключить на M3U" },
  de: { text: "Das sieht nach einem M3U-Link aus.", cta: "Zu M3U wechseln" },
  it: { text: "Sembra un link M3U.", cta: "Passa a M3U" },
  nl: { text: "Dit lijkt op een M3U-link.", cta: "Overschakelen naar M3U" },
  pl: { text: "To wygląda na link M3U.", cta: "Przełącz na M3U" },
  tr: { text: "Bu bir M3U bağlantısı gibi görünüyor.", cta: "M3U'ya geç" },
};

const URL_HINT_LABELS: Record<
  PanelLang,
  Record<Exclude<PlaylistUrlHint, "empty" | "ok">, string>
> = {
  fr: {
    invalid: "Lien http(s):// invalide",
    shortener: "Lien raccourci déconseillé",
    local: "Adresse locale inaccessible",
    non_iptv: "Source non compatible IPTV",
  },
  en: {
    invalid: "Invalid http(s):// URL",
    shortener: "Shortened link not recommended",
    local: "Local address unreachable",
    non_iptv: "Not an IPTV playlist",
  },
  es: {
    invalid: "Enlace http(s):// inválido",
    shortener: "Enlace acortado no recomendado",
    local: "Dirección local inaccesible",
    non_iptv: "No compatible con IPTV",
  },
  pt: {
    invalid: "Link http(s):// inválido",
    shortener: "Link encurtado não recomendado",
    local: "Endereço local inacessível",
    non_iptv: "Não compatível com IPTV",
  },
  ar: {
    invalid: "رابط http(s):// غير صالح",
    shortener: "الرابط المختصر غير موصى به",
    local: "عنوان محلي غير متاح",
    non_iptv: "مصدر غير متوافق مع IPTV",
  },
  ja: {
    invalid: "無効な http(s):// URL",
    shortener: "短縮URLは非推奨です",
    local: "ローカルアドレスは接続不可",
    non_iptv: "IPTV非対応のリンクです",
  },
  zh: {
    invalid: "无效的 http(s):// 链接",
    shortener: "不建议使用短链接",
    local: "无法访问本地地址",
    non_iptv: "非兼容的 IPTV 源",
  },
  ru: {
    invalid: "Некорректная ссылка http(s)://",
    shortener: "Короткие ссылки не рекомендуются",
    local: "Локальный адрес недоступен",
    non_iptv: "Несовместимый с IPTV источник",
  },
  de: {
    invalid: "Ungültige http(s):// URL",
    shortener: "Kurzlink nicht empfohlen",
    local: "Lokale Adresse nicht erreichbar",
    non_iptv: "Nicht IPTV-kompatibel",
  },
  it: {
    invalid: "Link http(s):// non valido",
    shortener: "Link abbreviato sconsigliato",
    local: "Indirizzo locale non raggiungibile",
    non_iptv: "Non compatibile con IPTV",
  },
  nl: {
    invalid: "Ongeldige http(s):// URL",
    shortener: "Verkorte link niet aanbevolen",
    local: "Lokaal adres niet bereikbaar",
    non_iptv: "Niet compatibel met IPTV",
  },
  pl: {
    invalid: "Nieprawidłowy adres http(s)://",
    shortener: "Skrócony link nie jest zalecany",
    local: "Adres lokalny niedostępny",
    non_iptv: "Niekompatybilne z IPTV",
  },
  tr: {
    invalid: "Geçersiz http(s):// URL",
    shortener: "Kısaltılmış bağlantı önerilmez",
    local: "Yerel adrese erişilemiyor",
    non_iptv: "IPTV ile uyumlu değil",
  },
};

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
    emptySub: "Ajoutez votre lien M3U ou Xtream pour synchroniser l'app.",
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
    emptySub: "Add your M3U or Xtream link to sync the app.",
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
    emptySub: "Añade tu enlace M3U o Xtream para sincronizar la app.",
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
    emptySub: "Adicione seu link M3U ou Xtream para sincronizar o app.",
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
    emptySub: "أضف رابط M3U أو Xtream لمزامنة التطبيق.",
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
    emptySub: "M3UまたはXtreamを追加してアプリを同期。",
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
    emptySub: "添加 M3U 或 Xtream 链接即可同步应用。",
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
    emptySub: "Добавьте ссылку M3U или Xtream для синхронизации.",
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
  de: {
    title: "Meine Playlists",
    subtitle: "Füge deine M3U / Xtream Playlists hinzu, bearbeite oder entferne sie – automatisch mit deinem Gerät synchronisiert.",
    addBtn: "Playlist hinzufügen",
    emptyTitle: "Noch keine Playlists",
    emptySub: "M3U- oder Xtream-Link hinzufügen, um die App zu synchronisieren.",
    localBadge: "Lokal · Gerät",
    localCardTitle: (n) =>
      `${n} lokale Playlist${n > 1 ? "s" : ""} aktiv auf deinem Gerät`,
    localCardSub: "Direkt in der ApazPlayer-App hinzugefügt (aus der App bearbeitbar). Du kannst hier auch cloud-synchronisierte Playlists hinzufügen.",
    typeXtream: "Xtream Codes",
    typeM3u: "M3U-Link",
    nameLabel: "Playlist-Name",
    namePlaceholder: "z.B. Wohnzimmer 4K, Sport…",
    urlLabel: "Vollständige M3U-URL",
    urlPlaceholder: "http://server.com/get.php?username=...",
    serverLabel: "Server-URL",
    serverPlaceholder: "http://server.com:8080",
    userLabel: "Benutzername",
    passLabel: "Passwort",
    passKeepPlaceholder: "Leer lassen, um das aktuelle Passwort beizubehalten",
    pinLabel: "Eltern-PIN (optional)",
    pinPlaceholder: "4 bis 6 Ziffern",
    saveAdd: "Playlist speichern",
    saveEdit: "Playlist aktualisieren",
    saving: "Speichern…",
    cancel: "Abbrechen",
    editBtn: "Bearbeiten",
    deleteBtn: "Löschen",
    confirmDelete: "Bestätigen?",
    lockedBadge: "Geschützt",
    pinBadge: "PIN",
    syncHint: "Automatisch synchronisiert, wenn du ApazPlayer das nächste Mal öffnest oder aktualisierst.",
    addedOk: "Playlist hinzugefügt und mit deinem Gerät synchronisiert.",
    updatedOk: "Playlist erfolgreich aktualisiert.",
    deletedOk: "Playlist gelöscht.",
    errorGeneric: "Etwas ist schiefgelaufen. Bitte überprüfe deine Angaben.",
  },
  it: {
    title: "Le mie Playlist",
    subtitle: "Aggiungi, modifica o rimuovi le tue playlist M3U / Xtream — sincronizzate automaticamente con il tuo dispositivo.",
    addBtn: "Aggiungi playlist",
    emptyTitle: "Nessuna playlist ancora",
    emptySub: "Aggiungi il link M3U o Xtream per sincronizzare l'app.",
    localBadge: "Locale · Dispositivo",
    localCardTitle: (n) =>
      `${n} playlist locale${n > 1 ? "e" : ""} attive sul tuo dispositivo`,
    localCardSub: "Aggiunta direttamente all'interno dell'app ApazPlayer (modificabile dall'app). Puoi anche aggiungere playlist sincronizzate nel cloud qui.",
    typeXtream: "Xtream Codes",
    typeM3u: "Link M3U",
    nameLabel: "Nome playlist",
    namePlaceholder: "es. Soggiorno 4K, Sport…",
    urlLabel: "URL M3U completo",
    urlPlaceholder: "http://server.com/get.php?username=...",
    serverLabel: "URL del server",
    serverPlaceholder: "http://server.com:8080",
    userLabel: "Nome utente",
    passLabel: "Password",
    passKeepPlaceholder: "Lascia vuoto per mantenere la password attuale",
    pinLabel: "PIN parentale (opzionale)",
    pinPlaceholder: "4 a 6 cifre",
    saveAdd: "Salva playlist",
    saveEdit: "Aggiorna playlist",
    saving: "Salvataggio…",
    cancel: "Annulla",
    editBtn: "Modifica",
    deleteBtn: "Elimina",
    confirmDelete: "Conferma?",
    lockedBadge: "Protetta",
    pinBadge: "PIN",
    syncHint: "Sincronizzato automaticamente la prossima volta che apri o aggiorni ApazPlayer.",
    addedOk: "Playlist aggiunta e sincronizzata con il tuo dispositivo.",
    updatedOk: "Playlist aggiornata con successo.",
    deletedOk: "Playlist eliminata.",
    errorGeneric: "Qualcosa è andato storto. Controlla i tuoi dettagli.",
  },
  nl: {
    title: "Mijn Afspeellijsten",
    subtitle: "Voeg je M3U / Xtream afspeellijsten toe, bewerk of verwijder ze – automatisch gesynchroniseerd met je apparaat.",
    addBtn: "Voeg afspeellijst toe",
    emptyTitle: "Nog geen afspeellijsten",
    emptySub: "Voeg je M3U- of Xtream-link toe om de app te synchroniseren.",
    localBadge: "Lokaal · Apparaat",
    localCardTitle: (n) =>
      `${n} lokale afspeellijst${n > 1 ? "s" : ""} actief op je apparaat`,
    localCardSub: "Direct toegevoegd in de ApazPlayer-app (bewerkbaar vanuit de app). Je kunt hier ook cloud-gesynchroniseerde afspeellijsten toevoegen.",
    typeXtream: "Xtream Codes",
    typeM3u: "M3U-link",
    nameLabel: "Afspeellijst naam",
    namePlaceholder: "bijv. Woonkamer 4K, Sport…",
    urlLabel: "Volledige M3U-URL",
    urlPlaceholder: "http://server.com/get.php?username=...",
    serverLabel: "Server-URL",
    serverPlaceholder: "http://server.com:8080",
    userLabel: "Gebruikersnaam",
    passLabel: "Wachtwoord",
    passKeepPlaceholder: "Leeg laten om het huidige wachtwoord te behouden",
    pinLabel: "Ouderlijk PIN (optioneel)",
    pinPlaceholder: "4 tot 6 cijfers",
    saveAdd: "Sla afspeellijst op",
    saveEdit: "Werk afspeellijst bij",
    saving: "Opslaan…",
    cancel: "Annuleren",
    editBtn: "Bewerken",
    deleteBtn: "Verwijderen",
    confirmDelete: "Bevestigen?",
    lockedBadge: "Beschermd",
    pinBadge: "PIN",
    syncHint: "Automatisch gesynchroniseerd de volgende keer dat je ApazPlayer opent of vernieuwt.",
    addedOk: "Afspeellijst toegevoegd en gesynchroniseerd met je apparaat.",
    updatedOk: "Afspeellijst succesvol bijgewerkt.",
    deletedOk: "Afspeellijst verwijderd.",
    errorGeneric: "Er is iets misgegaan. Controleer je gegevens.",
  },
  pl: {
    title: "Moje listy",
    subtitle: "Dodawaj, edytuj lub usuwaj listy M3U / Xtream — automatyczna synchronizacja z urządzeniem.",
    addBtn: "Dodaj listę",
    emptyTitle: "Brak list",
    emptySub: "Dodaj swój link M3U lub Xtream, aby zsynchronizować aplikację.",
    localBadge: "Lokalna · Urządzenie",
    localCardTitle: (n) => `${n} lokalnych list aktywnych na urządzeniu`,
    localCardSub: "Dodane bezpośrednio w aplikacji ApazPlayer. Tutaj możesz też dodać listy z chmury.",
    typeXtream: "Xtream Codes",
    typeM3u: "Link M3U",
    nameLabel: "Nazwa listy",
    namePlaceholder: "np. Salon 4K, Sport…",
    urlLabel: "Pełny adres URL M3U",
    urlPlaceholder: "http://server.com/get.php?username=...",
    serverLabel: "URL serwera",
    serverPlaceholder: "http://server.com:8080",
    userLabel: "Nazwa użytkownika",
    passLabel: "Hasło",
    passKeepPlaceholder: "Zostaw puste, aby zachować obecne hasło",
    pinLabel: "PIN rodzicielski (opcjonalnie)",
    pinPlaceholder: "4 do 6 cyfr",
    saveAdd: "Zapisz listę",
    saveEdit: "Zaktualizuj listę",
    saving: "Zapisywanie…",
    cancel: "Anuluj",
    editBtn: "Edytuj",
    deleteBtn: "Usuń",
    confirmDelete: "Potwierdzić?",
    lockedBadge: "Chroniona",
    pinBadge: "PIN",
    syncHint: "Synchronizacja automatyczna przy kolejnym uruchomieniu lub odświeżeniu ApazPlayer.",
    addedOk: "Lista dodana i zsynchronizowana z urządzeniem.",
    updatedOk: "Lista zaktualizowana.",
    deletedOk: "Lista usunięta.",
    errorGeneric: "Coś poszło nie tak. Sprawdź wprowadzone dane.",
  },
  tr: {
    title: "Listelerim",
    subtitle: "M3U / Xtream listelerinizi ekleyin, düzenleyin veya silin — cihazınızla otomatik eşitlenir.",
    addBtn: "Liste ekle",
    emptyTitle: "Henüz liste yok",
    emptySub: "Uygulamayı eşitlemek için M3U veya Xtream bağlantınızı ekleyin.",
    localBadge: "Yerel · Cihaz",
    localCardTitle: (n) => `Cihazınızda ${n} yerel liste aktif`,
    localCardSub: "Doğrudan ApazPlayer uygulamasında eklendi. Buradan bulut listeleri de ekleyebilirsiniz.",
    typeXtream: "Xtream Codes",
    typeM3u: "M3U bağlantısı",
    nameLabel: "Liste adı",
    namePlaceholder: "ör. Salon 4K, Spor…",
    urlLabel: "Tam M3U URL'si",
    urlPlaceholder: "http://server.com/get.php?username=...",
    serverLabel: "Sunucu URL'si",
    serverPlaceholder: "http://server.com:8080",
    userLabel: "Kullanıcı adı",
    passLabel: "Şifre",
    passKeepPlaceholder: "Mevcut şifreyi korumak için boş bırakın",
    pinLabel: "Ebeveyn PIN'i (isteğe bağlı)",
    pinPlaceholder: "4 ila 6 rakam",
    saveAdd: "Listeyi kaydet",
    saveEdit: "Listeyi güncelle",
    saving: "Kaydediliyor…",
    cancel: "İptal",
    editBtn: "Düzenle",
    deleteBtn: "Sil",
    confirmDelete: "Onayla?",
    lockedBadge: "Korumalı",
    pinBadge: "PIN",
    syncHint: "ApazPlayer bir sonraki açılışında veya yenilendiğinde otomatik eşitlenir.",
    addedOk: "Liste eklendi ve cihazınızla eşitlendi.",
    updatedOk: "Liste güncellendi.",
    deletedOk: "Liste silindi.",
    errorGeneric: "Bir sorun oluştu. Bilgilerinizi kontrol edin.",
  },
};

function MemberPlaylistsSection({
  lang,
  platform,
  effectiveStatus,
  localSourcesCount,
  initialTotalCount,
  onCloudCountChange,
  freeYearClaimable,
  onJumpToFreeYear,
  onFreeMonthAutoActivated,
  bonusAvailable,
  onOpenBonus,
  voucherAvailable,
  onOpenVoucher,
  onExploreVipPasses,
  onExploreLicenses,
}: {
  lang: PanelLang;
  platform: string;
  effectiveStatus?: string;
  localSourcesCount: number;
  initialTotalCount: number;
  onCloudCountChange: (count: number) => void;
  freeYearClaimable?: boolean;
  onJumpToFreeYear?: () => void;
  onFreeMonthAutoActivated?: () => void;
  bonusAvailable?: boolean;
  onOpenBonus?: () => void;
  voucherAvailable?: boolean;
  onOpenVoucher?: () => void;
  onExploreVipPasses?: (source: string) => void;
  onExploreLicenses?: () => void;
}) {
  const p = PLAYLIST_COPY[lang] || PLAYLIST_COPY.fr;
  const isPaidLicense =
    effectiveStatus === "active_1y" || effectiveStatus === "active_lifetime";
  const resolvePlaylistError = useCallback(
    (code: unknown, fallback?: string): string => {
      const c = typeof code === "string" ? code : "";
      const map: Record<PanelLang, Record<string, string>> = {
        fr: {
          invalid_playlist_input:
            "Informations de playlist invalides. Vérifiez l'URL (http:// ou https://) et les champs requis.",
          xtream_password_required: "Le mot de passe Xtream est requis.",
          reseller_locked: "Cette playlist est protégée par votre revendeur.",
          playlist_not_found: "Playlist introuvable.",
          device_not_found: "Aucun appareil ApazPlayer lié à ce code membre.",
          auth_required: "Session expirée. Veuillez vous reconnecter.",
          playlist_limit_reached:
            "Limite de playlists atteinte (1 en essai, 3 en Licence 1 An, 10 en Licence À vie).",
        },
        en: {
          invalid_playlist_input:
            "Invalid playlist details. Check the URL (http:// or https://) and required fields.",
          xtream_password_required: "Xtream password is required.",
          reseller_locked: "This playlist is locked by your reseller.",
          playlist_not_found: "Playlist not found.",
          device_not_found: "No ApazPlayer device is linked to this member code.",
          auth_required: "Session expired. Please sign in again.",
          playlist_limit_reached:
            "Playlist limit reached (1 in trial, 3 on 1-Year License, 10 on Lifetime License).",
        },
        es: {
          invalid_playlist_input:
            "Datos de lista no válidos. Comprueba la URL (http:// o https://) y los campos obligatorios.",
          xtream_password_required: "La contraseña de Xtream es obligatoria.",
          reseller_locked: "Esta lista está protegida por tu distribuidor.",
          playlist_not_found: "Lista no encontrada.",
          device_not_found: "No hay ningún dispositivo ApazPlayer vinculado a este código.",
          auth_required: "Sesión caducada. Vuelve a iniciar sesión.",
        },
        pt: {
          invalid_playlist_input:
            "Dados da playlist inválidos. Verifique o URL (http:// ou https://) e os campos obrigatórios.",
          xtream_password_required: "A senha Xtream é obrigatória.",
          reseller_locked: "Esta playlist está bloqueada pelo seu revendedor.",
          playlist_not_found: "Playlist não encontrada.",
          device_not_found: "Nenhum dispositivo ApazPlayer vinculado a este código.",
          auth_required: "Sessão expirada. Inicie sessão novamente.",
        },
        de: {
          invalid_playlist_input:
            "Ungültige Playlist-Angaben. Prüfe die URL (http:// oder https://) und alle Pflichtfelder.",
          xtream_password_required: "Xtream-Passwort ist erforderlich.",
          reseller_locked: "Diese Playlist wird von deinem Reseller geschützt.",
          playlist_not_found: "Playlist nicht gefunden.",
          device_not_found: "Kein ApazPlayer-Gerät mit diesem Mitgliedscode verknüpft.",
          auth_required: "Sitzung abgelaufen. Bitte erneut anmelden.",
        },
        it: {
          invalid_playlist_input:
            "Dati playlist non validi. Controlla l'URL (http:// o https://) e i campi obbligatori.",
          xtream_password_required: "La password Xtream è obbligatoria.",
          reseller_locked: "Questa playlist è protetta dal tuo rivenditore.",
          playlist_not_found: "Playlist non trovata.",
          device_not_found: "Nessun dispositivo ApazPlayer collegato a questo codice.",
          auth_required: "Sessione scaduta. Effettua nuovamente l'accesso.",
        },
        nl: {
          invalid_playlist_input:
            "Ongeldige afspeellijstgegevens. Controleer de URL (http:// of https://) en verplichte velden.",
          xtream_password_required: "Xtream-wachtwoord is vereist.",
          reseller_locked: "Deze afspeellijst is vergrendeld door je reseller.",
          playlist_not_found: "Afspeellijst niet gevonden.",
          device_not_found: "Geen ApazPlayer-apparaat gekoppeld aan deze lidcode.",
          auth_required: "Sessie verlopen. Log opnieuw in.",
        },
        ar: {
          invalid_playlist_input:
            "بيانات القائمة غير صالحة. تحقق من الرابط (http:// أو https://) والحقول المطلوبة.",
          xtream_password_required: "كلمة مرور Xtream مطلوبة.",
          reseller_locked: "هذه القائمة محمية من قبل الموزع.",
          playlist_not_found: "القائمة غير موجودة.",
          device_not_found: "لا يوجد جهاز ApazPlayer مرتبط بهذا الرمز.",
          auth_required: "انتهت الجلسة. يرجى تسجيل الدخول مجدداً.",
        },
        ja: {
          invalid_playlist_input:
            "プレイリスト情報が無効です。URL（http:// または https://）と必須項目を確認してください。",
          xtream_password_required: "Xtreamパスワードが必要です。",
          reseller_locked: "このプレイリストはリセラーによりロックされています。",
          playlist_not_found: "プレイリストが見つかりません。",
          device_not_found: "この会員コードに紐づくApazPlayer端末がありません。",
          auth_required: "セッションの有効期限が切れました。再度ログインしてください。",
        },
        zh: {
          invalid_playlist_input:
            "播放列表信息无效。请检查 URL（http:// 或 https://）及必填字段。",
          xtream_password_required: "需要填写 Xtream 密码。",
          reseller_locked: "此播放列表已被您的经销商锁定。",
          playlist_not_found: "未找到播放列表。",
          device_not_found: "此会员码尚未绑定 ApazPlayer 设备。",
          auth_required: "会话已过期，请重新登录。",
        },
        ru: {
          invalid_playlist_input:
            "Некорректные данные плейлиста. Проверьте URL (http:// или https://) и обязательные поля.",
          xtream_password_required: "Требуется пароль Xtream.",
          reseller_locked: "Этот плейлист защищён вашим реселлером.",
          playlist_not_found: "Плейлист не найден.",
          device_not_found: "К этому коду участника не привязано устройство ApazPlayer.",
          auth_required: "Сессия истекла. Войдите снова.",
        },
        pl: {
          invalid_playlist_input:
            "Nieprawidłowe dane listy. Sprawdź adres URL (http:// lub https://) i wymagane pola.",
          xtream_password_required: "Wymagane jest hasło Xtream.",
          reseller_locked: "Ta lista jest zablokowana przez partnera.",
          playlist_not_found: "Nie znaleziono listy.",
          device_not_found: "Brak urządzenia ApazPlayer powiązanego z tym kodem.",
          auth_required: "Sesja wygasła. Zaloguj się ponownie.",
        },
        tr: {
          invalid_playlist_input:
            "Geçersiz liste bilgileri. Lütfen URL'yi (http:// veya https://) ve zorunlu alanları kontrol edin.",
          xtream_password_required: "Xtream şifresi gerekli.",
          reseller_locked: "Bu liste bayiniz tarafından kilitlenmiştir.",
          playlist_not_found: "Liste bulunamadı.",
          device_not_found: "Bu üye koduna bağlı ApazPlayer cihazı yok.",
          auth_required: "Oturum süresi doldu. Lütfen tekrar giriş yapın.",
        },
      };
      const localized = (map[lang] || map.en)[c];
      if (localized) return localized;
      return fallback || p.errorGeneric;
    },
    [lang, p.errorGeneric]
  );

  const vipFallbackCopy =
    lang === "fr"
      ? {
          errorHint: "Souci de configuration ou pas encore de playlist ? Nos Pass VIP clé en main sont activés 7j/7 par notre équipe.",
          errorBtn: "Voir les Pass VIP",
        }
      : lang === "es"
        ? {
            errorHint: "¿Problemas con la lista o aún no tienes una? Nuestros Pases VIP llave en mano se activan 7/7 por nuestro equipo.",
            errorBtn: "Ver Pases VIP",
          }
        : lang === "pt"
          ? {
              errorHint: "Dificuldade na playlist ou ainda não tem uma? Os nossos Passes VIP prontos a usar são ativados 7/7 pela nossa equipa.",
              errorBtn: "Ver Passes VIP",
            }
          : lang === "de"
            ? {
                errorHint: "Probleme mit der Playlist oder noch keine vorhanden? Unsere schlüsselfertigen VIP-Pässe werden 7/7 von unserem Team eingerichtet.",
                errorBtn: "VIP-Pässe ansehen",
              }
            : lang === "it"
              ? {
                  errorHint: "Problemi con la playlist o non ne hai ancora una? I nostri Pass VIP chiavi in mano sono attivati 7/7 dal nostro team.",
                  errorBtn: "Vedi Pass VIP",
                }
              : lang === "nl"
                ? {
                    errorHint: "Lukt het niet of nog geen afspeellijst? Onze kant-en-klare VIP-passen worden 7/7 door ons team ingesteld.",
                    errorBtn: "Bekijk VIP-passen",
                  }
                : lang === "ar"
                  ? {
                      errorHint: "تواجه مشكلة في القائمة أو لا تملك واحدة بعد؟ باقات VIP الجاهزة يفعّلها فريقنا 7/7.",
                      errorBtn: "عرض باقات VIP",
                    }
                  : lang === "ja"
                    ? {
                        errorHint: "設定でお困りですか？おまかせVIPパスなら専任チームが毎日セットアップします。",
                        errorBtn: "VIPパスを見る",
                      }
                    : lang === "zh"
                      ? {
                          errorHint: "配置遇到问题或还没有播放列表？选择一站式 VIP 通行证，团队 7/7 为您代配。",
                          errorBtn: "查看 VIP 通行证",
                        }
                      : lang === "ru"
                        ? {
                            errorHint: "Сложности с плейлистом или его ещё нет? VIP-пропуска под ключ настраиваются нашей командой 7/7.",
                            errorBtn: "Смотреть VIP-пропуска",
                          }
                        : {
                            errorHint: "Having trouble or don't have a playlist yet? Our turnkey VIP Passes are set up 7/7 by our team.",
                            errorBtn: "View VIP Passes",
                          };
  const [sectionOpen, setSectionOpen] = useState(false);
  const [playlists, setPlaylists] = useState<VipPlaylistItem[]>([]);
  const [serverMaxPlaylists, setServerMaxPlaylists] = useState<number | null | undefined>(undefined);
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
  const [testingPlaylist, setTestingPlaylist] = useState(false);
  const [testResult, setTestResult] = useState<{
    kind: "ok" | "warn" | "err";
    text: string;
  } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [justAddedPlaylist, setJustAddedPlaylist] = useState(false);
  const [autoActivatedFreeMonth, setAutoActivatedFreeMonth] = useState(false);
  const [showSecurityInfo, setShowSecurityInfo] = useState(false);

  const securityCopy: { line: string; detail: string } = (
    {
      fr: {
        line: "Identifiants chiffrés (AES-256) · Mot de passe masqué après l'envoi",
        detail:
          "Vos liens M3U et identifiants Xtream sont transmis en HTTPS et chiffrés (AES-256-GCM) en base de données. Le mot de passe est masqué et l'accès est strictement limité à votre appareil authentifié.",
      },
      en: {
        line: "Encrypted credentials (AES-256) · Password hidden after saving",
        detail:
          "Your M3U links and Xtream credentials are sent over HTTPS and encrypted (AES-256-GCM) in the database. Your password is masked and access is restricted to your authenticated device.",
      },
      es: {
        line: "Credenciales cifradas (AES-256) · Contraseña oculta tras el envío",
        detail:
          "Tus enlaces M3U y credenciales Xtream se envían por HTTPS y se cifran (AES-256-GCM) en la base de datos. La contraseña se oculta y el acceso queda limitado a tu dispositivo autenticado.",
      },
      pt: {
        line: "Credenciais criptografadas (AES-256) · Senha oculta após o envio",
        detail:
          "Seus links M3U e credenciais Xtream são enviados via HTTPS e criptografados (AES-256-GCM) no banco de dados. A senha fica oculta e o acesso é restrito ao seu dispositivo autenticado.",
      },
      de: {
        line: "Verschlüsselte Zugangsdaten (AES-256) · Passwort nach dem Senden ausgeblendet",
        detail:
          "Deine M3U-Links und Xtream-Zugangsdaten werden per HTTPS übertragen und verschlüsselt (AES-256-GCM) in der Datenbank gespeichert. Das Passwort ist verborgen und der Zugriff auf dein authentifiziertes Gerät beschränkt.",
      },
      it: {
        line: "Credenziali crittografate (AES-256) · Password nascosta dopo l'invio",
        detail:
          "I tuoi link M3U e le credenziali Xtream sono trasmessi via HTTPS e crittografati (AES-256-GCM) nel database. La password è mascherata e l'accesso è limitato al tuo dispositivo autenticato.",
      },
      nl: {
        line: "Versleutelde inloggegevens (AES-256) · Wachtwoord verborgen na verzenden",
        detail:
          "Je M3U-links en Xtream-inloggegevens worden via HTTPS verzonden en versleuteld (AES-256-GCM) opgeslagen in de database. Het wachtwoord is verborgen en toegang is beperkt tot je geverifieerde apparaat.",
      },
      ar: {
        line: "بيانات مشفرة (AES-256) · كلمة المرور مخفية بعد الإرسال",
        detail:
          "يتم إرسال روابط M3U وبيانات Xtream عبر HTTPS وتشفيرها (AES-256-GCM) في قاعدة البيانات. يتم إخفاء كلمة المرور ويقتصر الوصول على جهازك الموثق.",
      },
      ja: {
        line: "認証情報は暗号化 (AES-256) · 保存後はパスワード非表示",
        detail:
          "M3UリンクとXtreamの認証情報はHTTPSで送信され、データベースにAES-256-GCMで暗号化保存されます。パスワードはマスクされ、認証済みデバイスのみがアクセスできます。",
      },
      zh: {
        line: "凭据已加密 (AES-256) · 保存后隐藏密码",
        detail:
          "您的 M3U 链接和 Xtream 凭据通过 HTTPS 传输，并以 AES-256-GCM 加密存储在数据库中。密码会被隐藏，且仅限您的已验证设备访问。",
      },
      ru: {
        line: "Данные зашифрованы (AES-256) · Пароль скрыт после отправки",
        detail:
          "Ваши ссылки M3U и данные Xtream передаются по HTTPS и шифруются (AES-256-GCM) в базе данных. Пароль скрыт, а доступ ограничен только вашим авторизованным устройством.",
      },
    } as Record<PanelLang, { line: string; detail: string }>
  )[lang];

  const bonusPromptCopy =
    lang === "fr"
      ? {
          emptyHint: "Pas encore de playlist ? Essayez notre Pass VIP 24 h offert, configuré pour vous.",
          emptyBtn: "Activer mes 24 h offertes",
          afterTitle: "Envie de comparer gratuitement pendant 24 h ?",
          afterSub:
            "Testez notre Pass VIP clé en main en parallèle sur votre appareil, sans toucher à votre playlist.",
          afterBtn: "Profiter des 24 h offertes",
        }
      : lang === "es"
        ? {
            emptyHint: "¿Aún sin playlist? Prueba nuestro Pase VIP de 24 h gratis, listo en tu equipo.",
            emptyBtn: "Activar mis 24 h gratis",
            afterTitle: "¿Quieres comparar gratis durante 24 h?",
            afterSub:
              "Prueba nuestro Pase VIP llave en mano en paralelo en tu dispositivo, sin tocar tu playlist.",
            afterBtn: "Aprovechar 24 h gratis",
          }
        : lang === "pt"
          ? {
              emptyHint: "Ainda sem playlist? Teste nosso Passe VIP de 24 h grátis, pronto no seu aparelho.",
              emptyBtn: "Ativar minhas 24 h grátis",
              afterTitle: "Quer comparar grátis por 24 h?",
              afterSub:
                "Teste nosso Passe VIP pronto em paralelo no seu aparelho, sem mexer na sua playlist.",
              afterBtn: "Aproveitar 24 h grátis",
            }
          : lang === "ar"
            ? {
                emptyHint: "ليس لديك قائمة بعد؟ جرّب بطاقة VIP المجانية لمدة 24 ساعة جاهزة على جهازك.",
                emptyBtn: "تفعيل 24 ساعة مجاناً",
                afterTitle: "هل ترغب بالمقارنة مجاناً لمدة 24 ساعة؟",
                afterSub: "جرّب بطاقة VIP الجاهزة بالتوازي على جهازك دون المساس بقائمتك الحالية.",
                afterBtn: "احصل على 24 ساعة مجاناً",
              }
            : lang === "ja"
              ? {
                  emptyHint: "プレイリストがまだない方は、すぐ使える無料24時間VIPパスをお試しください。",
                  emptyBtn: "無料24時間を受け取る",
                  afterTitle: "無料で24時間比べてみませんか？",
                  afterSub: "現在のプレイリストはそのままで、すぐ使えるVIPパスを並行してお試しいただけます。",
                  afterBtn: "無料24時間を受け取る",
                }
              : lang === "zh"
                ? {
                    emptyHint: "还没有播放列表？免费体验即装即用的 24 小时 VIP 通行证。",
                    emptyBtn: "领取免费 24 小时",
                    afterTitle: "想免费体验 24 小时对比一下吗？",
                    afterSub: "在设备上并行体验即装即用的 VIP 通行证，不影响您刚添加的播放列表。",
                    afterBtn: "领取免费 24 小时",
                  }
                : lang === "ru"
                  ? {
                      emptyHint: "Ещё нет плейлиста? Попробуйте бесплатный VIP-пропуск на 24 ч под ключ.",
                      emptyBtn: "Получить 24 ч бесплатно",
                      afterTitle: "Хотите сравнить бесплатно 24 часа?",
                      afterSub:
                        "Протестируйте наш готовый VIP-пропуск параллельно на устройстве — ваш плейлист не изменится.",
                      afterBtn: "Забрать 24 ч бесплатно",
                    }
                  : {
                      emptyHint: "No playlist yet? Try our free 24 h turnkey VIP Pass on your device.",
                      emptyBtn: "Claim my free 24 h",
                      afterTitle: "Want to compare for free for 24 h?",
                      afterSub:
                        "Try our turnkey VIP Pass alongside your setup on your device, without touching your playlist.",
                      afterBtn: "Claim free 24 h",
                    };

  const loadPlaylists = useCallback(async () => {
    try {
      const res = await fetch("/api/vip/playlists", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const list = (data.playlists || []) as VipPlaylistItem[];
      setPlaylists(list);
      if ("max_playlists" in data) {
        setServerMaxPlaylists(
          typeof data.max_playlists === "number" ? data.max_playlists : null
        );
      }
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

  const formAbandonSentRef = useRef(false);
  const formSnapshotRef = useRef({
    open: false,
    editing: false,
    type: "xtream" as "xtream" | "m3u",
    hadName: false,
    hadEndpoint: false,
    hadCreds: false,
  });

  useEffect(() => {
    formSnapshotRef.current = {
      open: formOpen,
      editing: Boolean(editingId),
      type,
      hadName: Boolean(name.trim()),
      hadEndpoint: Boolean(url.trim() || server.trim()),
      hadCreds: Boolean(username.trim() || password.trim()),
    };
  }, [formOpen, editingId, type, name, url, server, username, password]);

  const emitFormAbandon = useCallback((reason: "cancel" | "pagehide" | "hidden") => {
    const snap = formSnapshotRef.current;
    if (!snap.open || snap.editing || formAbandonSentRef.current) return;
    formAbandonSentRef.current = true;
    trackVipEvent({
      event_name: "playlist_form_abandon",
      category: "playlist",
      label: snap.type,
      metadata: {
        reason,
        had_name: snap.hadName,
        had_endpoint: snap.hadEndpoint,
        had_creds: snap.hadCreds,
      },
    });
  }, []);

  useEffect(() => {
    if (!formOpen || editingId) return;
    const DRAFT_KEY = "apaz-vip-playlist-draft-v1";
    try {
      const hasAny = Boolean(name.trim() || url.trim() || server.trim() || username.trim());
      if (hasAny) {
        window.sessionStorage.setItem(
          DRAFT_KEY,
          JSON.stringify({ type, name, url, server, username })
        );
      } else {
        window.sessionStorage.removeItem(DRAFT_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, [formOpen, editingId, type, name, url, server, username]);

  useEffect(() => {
    if (!formOpen || editingId) return;
    const onPageHide = () => emitFormAbandon("pagehide");
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") emitFormAbandon("hidden");
    };
    window.addEventListener("pagehide", onPageHide);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [formOpen, editingId, emitFormAbandon]);

  function openAddForm() {
    formAbandonSentRef.current = false;
    setEditingId(null);
    let restored: {
      type?: "xtream" | "m3u";
      name?: string;
      url?: string;
      server?: string;
      username?: string;
    } | null = null;
    try {
      const raw = window.sessionStorage.getItem("apaz-vip-playlist-draft-v1");
      if (raw) restored = JSON.parse(raw);
    } catch {
      restored = null;
    }
    setType(restored?.type === "m3u" ? "m3u" : "xtream");
    setName(typeof restored?.name === "string" ? restored.name : "");
    setUrl(typeof restored?.url === "string" ? restored.url : "");
    setServer(typeof restored?.server === "string" ? restored.server : "");
    setUsername(typeof restored?.username === "string" ? restored.username : "");
    setPassword("");
    setPin("");
    setFeedback(null);
    setTestResult(null);
    setFormOpen(true);
    trackVipEvent({
      event_name: "playlist_form_open",
      category: "playlist",
      label: "add",
      metadata: {
        existing_cloud: playlists.length,
        existing_local: localSourcesCount,
        restored_draft: Boolean(restored),
      },
    });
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
    setTestResult(null);
    setFormOpen(true);
  }

  function closeForm(submitted = false) {
    if (submitted) {
      formAbandonSentRef.current = true;
    } else if (!editingId) {
      emitFormAbandon("cancel");
    }
    try {
      window.sessionStorage.removeItem("apaz-vip-playlist-draft-v1");
    } catch {
      // ignore storage errors
    }
    setFormOpen(false);
    setEditingId(null);
    setTestResult(null);
  }

  const testCopy: {
    btn: string;
    testing: string;
    okPrefix: string;
    expPrefix: string;
    authError: string;
    inactive: string;
    unreachable: string;
    rateLimited: string;
    genericError: string;
    networkError: string;
  } = (
    {
      fr: {
        btn: "Tester la connexion",
        testing: "Test en cours…",
        okPrefix: "Validée",
        expPrefix: "exp.",
        authError: "Identifiants refusés par le serveur Xtream.",
        inactive: "Compte non actif ou expiré",
        unreachable:
          "Vérification impossible depuis notre serveur (votre fournisseur bloque peut-être les tests externes). Vous pouvez quand même enregistrer et tester sur votre TV.",
        rateLimited: "Trop de tests en peu de temps. Patientez quelques secondes.",
        genericError: "Test échoué.",
        networkError: "Erreur réseau lors du test.",
      },
      en: {
        btn: "Test connection",
        testing: "Testing…",
        okPrefix: "Verified",
        expPrefix: "exp.",
        authError: "Credentials rejected by the Xtream server.",
        inactive: "Account inactive or expired",
        unreachable:
          "Unable to verify from our server (your provider may block external checks). You can still save and test on your TV.",
        rateLimited: "Too many tests. Please wait a few seconds.",
        genericError: "Test failed.",
        networkError: "Network error while testing.",
      },
      es: {
        btn: "Probar conexión",
        testing: "Probando…",
        okPrefix: "Validada",
        expPrefix: "exp.",
        authError: "Credenciales rechazadas por el servidor Xtream.",
        inactive: "Cuenta inactiva o caducada",
        unreachable:
          "No se pudo verificar desde nuestro servidor (tu proveedor quizá bloquea pruebas externas). Puedes guardarla y probar en tu TV.",
        rateLimited: "Demasiadas pruebas. Espera unos segundos.",
        genericError: "Prueba fallida.",
        networkError: "Error de red durante la prueba.",
      },
      pt: {
        btn: "Testar conexão",
        testing: "Testando…",
        okPrefix: "Validada",
        expPrefix: "exp.",
        authError: "Credenciais recusadas pelo servidor Xtream.",
        inactive: "Conta inativa ou expirada",
        unreachable:
          "Não foi possível verificar pelo nosso servidor (seu provedor pode bloquear testes externos). Você pode salvar e testar na sua TV.",
        rateLimited: "Muitos testes. Aguarde alguns segundos.",
        genericError: "Teste falhou.",
        networkError: "Erro de rede ao testar.",
      },
      de: {
        btn: "Verbindung testen",
        testing: "Teste…",
        okPrefix: "Bestätigt",
        expPrefix: "bis",
        authError: "Zugangsdaten vom Xtream-Server abgelehnt.",
        inactive: "Konto inaktiv oder abgelaufen",
        unreachable:
          "Prüfung über unseren Server nicht möglich (dein Anbieter blockiert evtl. externe Tests). Du kannst trotzdem speichern und am TV testen.",
        rateLimited: "Zu viele Tests. Bitte kurz warten.",
        genericError: "Test fehlgeschlagen.",
        networkError: "Netzwerkfehler beim Test.",
      },
      it: {
        btn: "Testa connessione",
        testing: "Test in corso…",
        okPrefix: "Validata",
        expPrefix: "scad.",
        authError: "Credenziali rifiutate dal server Xtream.",
        inactive: "Account non attivo o scaduto",
        unreachable:
          "Impossibile verificare dal nostro server (il fornitore potrebbe bloccare i test esterni). Puoi comunque salvare e provare sulla TV.",
        rateLimited: "Troppi test. Attendi qualche secondo.",
        genericError: "Test fallito.",
        networkError: "Errore di rete durante il test.",
      },
      nl: {
        btn: "Verbinding testen",
        testing: "Testen…",
        okPrefix: "Geverifieerd",
        expPrefix: "verl.",
        authError: "Inloggegevens geweigerd door de Xtream-server.",
        inactive: "Account inactief of verlopen",
        unreachable:
          "Kan niet verifiëren vanaf onze server (je provider blokkeert mogelijk externe tests). Je kunt wel opslaan en op je TV testen.",
        rateLimited: "Te veel tests. Wacht even.",
        genericError: "Test mislukt.",
        networkError: "Netwerkfout tijdens het testen.",
      },
      ar: {
        btn: "اختبار الاتصال",
        testing: "جاري الاختبار…",
        okPrefix: "تم التحقق",
        expPrefix: "انتهاء",
        authError: "رفض خادم Xtream بيانات الدخول.",
        inactive: "الحساب غير نشط أو منتهي الصلاحية",
        unreachable:
          "تعذّر التحقق من خادمنا (قد يحظر مزودك الاختبارات الخارجية). يمكنك الحفظ والتجربة مباشرة على التلفاز.",
        rateLimited: "عدد كبير جداً من الاختبارات. انتظر بضع ثوانٍ.",
        genericError: "فشل الاختبار.",
        networkError: "خطأ في الشبكة أثناء الاختبار.",
      },
      ja: {
        btn: "接続テスト",
        testing: "テスト中…",
        okPrefix: "確認済み",
        expPrefix: "期限",
        authError: "Xtreamサーバーにより認証が拒否されました。",
        inactive: "アカウントが無効または期限切れです",
        unreachable:
          "サーバーから確認できませんでした（外部テストをブロックしている可能性があります）。保存してTVで確認できます。",
        rateLimited: "テスト回数が多すぎます。数秒お待ちください。",
        genericError: "テストに失敗しました。",
        networkError: "テスト中にネットワークエラーが発生しました。",
      },
      zh: {
        btn: "测试连接",
        testing: "测试中…",
        okPrefix: "已验证",
        expPrefix: "到期",
        authError: "Xtream 服务器拒绝了凭据。",
        inactive: "账户未激活或已过期",
        unreachable:
          "无法从我们的服务器验证（服务商可能屏蔽了外部测试）。您仍可保存并在电视上测试。",
        rateLimited: "测试过于频繁，请稍后再试。",
        genericError: "测试失败。",
        networkError: "测试时发生网络错误。",
      },
      ru: {
        btn: "Проверить подключение",
        testing: "Проверка…",
        okPrefix: "Проверено",
        expPrefix: "до",
        authError: "Сервер Xtream отклонил данные входа.",
        inactive: "Аккаунт неактивен или истёк",
        unreachable:
          "Не удалось проверить с нашего сервера (провайдер может блокировать внешние проверки). Вы всё равно можете сохранить и проверить на ТВ.",
        rateLimited: "Слишком много проверок. Подождите несколько секунд.",
        genericError: "Проверка не удалась.",
        networkError: "Ошибка сети при проверке.",
      },
    } as Record<
      PanelLang,
      {
        btn: string;
        testing: string;
        okPrefix: string;
        expPrefix: string;
        authError: string;
        inactive: string;
        unreachable: string;
        rateLimited: string;
        genericError: string;
        networkError: string;
      }
    >
  )[lang];

  async function handleTestXtream() {
    if (!server.trim() || !username.trim()) return;
    if (!password && !editingId) return;
    setTestingPlaylist(true);
    setTestResult(null);
    try {
      const res = await fetch("/api/vip/playlists/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          server: normalizePlaylistUrl(server),
          username: username.trim(),
          password,
          ...(editingId && !password ? { playlist_id: editingId } : {}),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        kind?: string;
        status?: string;
        active_cons?: string;
        max_connections?: string;
        exp_date?: string | null;
        ms?: number;
        error?: string | null;
      };
      if (res.status === 429 || json.kind === "rate_limited") {
        setTestResult({ kind: "warn", text: testCopy.rateLimited });
        return;
      }
      if (json.ok) {
        const expTxt = json.exp_date
          ? ` · ${testCopy.expPrefix} ${new Date(json.exp_date).toLocaleDateString(lang === "fr" ? "fr-FR" : lang)}`
          : "";
        const consTxt =
          json.active_cons && json.max_connections
            ? ` (${json.active_cons}/${json.max_connections})`
            : "";
        setTestResult({
          kind: "ok",
          text: `${testCopy.okPrefix} · ${json.status || "Active"}${consTxt}${expTxt} · ${json.ms ?? "?"} ms`,
        });
      } else if (json.kind === "auth_error") {
        setTestResult({ kind: "err", text: testCopy.authError });
      } else if (json.kind === "inactive") {
        setTestResult({
          kind: "err",
          text: json.status
            ? `${testCopy.inactive} (${json.status})`
            : testCopy.inactive,
        });
      } else if (json.kind === "blocked_or_unreachable") {
        setTestResult({ kind: "warn", text: testCopy.unreachable });
      } else {
        setTestResult({
          kind: "err",
          text: json.error || testCopy.genericError,
        });
      }
    } catch {
      setTestResult({ kind: "warn", text: testCopy.networkError });
    } finally {
      setTestingPlaylist(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const body =
        type === "m3u"
          ? {
              type: "m3u",
              name: name.trim(),
              url: normalizePlaylistUrl(url),
              pin: pin.trim(),
              lang,
            }
          : {
              type: "xtream",
              name: name.trim(),
              server: normalizePlaylistUrl(server),
              username: username.trim(),
              password: password.trim(),
              pin: pin.trim(),
              lang,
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
        const localizedErr = resolvePlaylistError(data.error_code, data.error);
        trackVipEvent({
          event_name: "playlist_form_error",
          category: "playlist",
          label: type,
          metadata: {
            status: res.status,
            is_edit: Boolean(editingId),
            error_code: String(data.error_code || ""),
            ...(data.error_field ? { error_field: String(data.error_field) } : {}),
            ...(Array.isArray(data.error_fields) && data.error_fields.length > 0
              ? { error_fields: data.error_fields.map((f: unknown) => String(f)).slice(0, 5) }
              : {}),
            ...(Array.isArray(data.issue_codes) && data.issue_codes.length > 0
              ? { issue_codes: data.issue_codes.map((c: unknown) => String(c)).slice(0, 5) }
              : {}),
            error_preview: String(localizedErr).slice(0, 80),
          },
        });
        setFeedback({ kind: "err", text: localizedErr });
        return;
      }
      const wasNew = !editingId;
      const autoActivated = Boolean(wasNew && data.free_month_auto_activated);
      trackVipEvent({
        event_name: wasNew ? "playlist_add" : "playlist_edit",
        category: "playlist",
        label: type,
      });
      if (autoActivated) {
        setAutoActivatedFreeMonth(true);
        trackVipEvent({
          event_name: "free_year_claimed",
          category: "engagement",
          label: "auto_first_playlist",
        });
        onFreeMonthAutoActivated?.();
      }
      setFeedback({ kind: "ok", text: editingId ? p.updatedOk : p.addedOk });
      if (wasNew) setJustAddedPlaylist(true);
      closeForm(true);
      await loadPlaylists();
    } catch {
      trackVipEvent({
        event_name: "playlist_form_error",
        category: "playlist",
        label: type,
        metadata: {
          status: 0,
          reason: "network_error",
          is_edit: Boolean(editingId),
        },
      });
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
        setFeedback({
          kind: "err",
          text: resolvePlaylistError(data.error_code, data.error),
        });
        return;
      }
      setConfirmDeleteId(null);
      trackVipEvent({
        event_name: "playlist_delete",
        category: "playlist",
        label: "delete",
      });
      if (editingId === id) closeForm(true);
      setFeedback({ kind: "ok", text: p.deletedOk });
      await loadPlaylists();
    } catch {
      setFeedback({ kind: "err", text: p.errorGeneric });
    } finally {
      setDeletingId(null);
    }
  }

  const extraLocalCount = Math.max(0, localSourcesCount - playlists.length);
  const totalCount = loading ? initialTotalCount : playlists.length + extraLocalCount;
  const fallbackMaxPlaylists =
    effectiveStatus === "active_lifetime"
      ? 10
      : effectiveStatus === "active_1y"
        ? 3
        : 1;
  const maxPlaylists =
    serverMaxPlaylists !== undefined ? serverMaxPlaylists : fallbackMaxPlaylists;
  const isLifetimeLicense = effectiveStatus === "active_lifetime";
  const trialLimitReached =
    maxPlaylists !== null && playlists.length >= maxPlaylists;
  const canUpgradeForMorePlaylists = trialLimitReached && !isLifetimeLicense;
  const limitCopy: {
    trialBadge: string;
    unlimitedBadge: string;
    upgradeTitle: string;
    upgradeSub: string;
    upgradeBtn: string;
  } = (
    {
      fr: {
        trialBadge: "1 max en essai",
        unlimitedBadge: "Illimité",
        upgradeTitle: "Limite de 1 playlist atteinte (essai gratuit)",
        upgradeSub:
          "Passez à la Licence 1 An (3 max) ou À vie (10 max) pour ajouter plus de playlists.",
        upgradeBtn: "Débloquer plus de playlists",
      },
      en: {
        trialBadge: "1 max in trial",
        unlimitedBadge: "Unlimited",
        upgradeTitle: "1 playlist limit reached (free trial)",
        upgradeSub:
          "Upgrade to a 1-Year (up to 3) or Lifetime (up to 10) License to add more playlists.",
        upgradeBtn: "Unlock more playlists",
      },
      es: {
        trialBadge: "Máx. 1 en prueba",
        unlimitedBadge: "Ilimitado",
        upgradeTitle: "Límite de 1 lista alcanzado (prueba gratuita)",
        upgradeSub:
          "Pasa a una Licencia de 1 Año o De Por Vida para añadir listas ilimitadas.",
        upgradeBtn: "Desbloquear listas ilimitadas",
      },
      pt: {
        trialBadge: "Máx. 1 no teste",
        unlimitedBadge: "Ilimitado",
        upgradeTitle: "Limite de 1 playlist atingido (teste grátis)",
        upgradeSub:
          "Mude para a Licença de 1 Ano ou Vitalícia para adicionar playlists ilimitadas.",
        upgradeBtn: "Desbloquear playlists ilimitadas",
      },
      de: {
        trialBadge: "Max. 1 im Test",
        unlimitedBadge: "Unbegrenzt",
        upgradeTitle: "Limit von 1 Playlist erreicht (Gratis-Test)",
        upgradeSub:
          "Wechsle zur 1-Jahres- oder lebenslangen Lizenz für unbegrenzte Playlists.",
        upgradeBtn: "Unbegrenzte Playlists freischalten",
      },
      it: {
        trialBadge: "Max 1 in prova",
        unlimitedBadge: "Illimitato",
        upgradeTitle: "Limite di 1 playlist raggiunto (prova gratuita)",
        upgradeSub:
          "Passa alla Licenza da 1 Anno o a Vita per aggiungere playlist illimitate.",
        upgradeBtn: "Sblocca playlist illimitate",
      },
      nl: {
        trialBadge: "Max. 1 in proef",
        unlimitedBadge: "Onbeperkt",
        upgradeTitle: "Limiet van 1 afspeellijst bereikt (gratis proef)",
        upgradeSub:
          "Upgrade naar een licentie van 1 jaar of levenslang voor onbeperkte afspeellijsten.",
        upgradeBtn: "Onbeperkte afspeellijsten ontgrendelen",
      },
      ar: {
        trialBadge: "1 كحد أقصى في التجربة",
        unlimitedBadge: "غير محدود",
        upgradeTitle: "تم الوصول إلى حد قائمة واحدة (التجربة المجانية)",
        upgradeSub:
          "قم بالترقية إلى ترخيص لمدة سنة أو مدى الحياة لإضافة قوائم غير محدودة.",
        upgradeBtn: "فتح قوائم تشغيل غير محدودة",
      },
      ja: {
        trialBadge: "トライアル最大1件",
        unlimitedBadge: "無制限",
        upgradeTitle: "プレイリスト1件の上限に達しました（無料トライアル）",
        upgradeSub:
          "1年または永久ライセンスにアップグレードして無制限に追加できます。",
        upgradeBtn: "無制限プレイリストを解放",
      },
      zh: {
        trialBadge: "试用期最多1个",
        unlimitedBadge: "无限制",
        upgradeTitle: "已达 1 个播放列表上限（免费试用）",
        upgradeSub: "升级至 1 年或终身许可证即可添加无限播放列表。",
        upgradeBtn: "解锁无限播放列表",
      },
      ru: {
        trialBadge: "Макс. 1 в триале",
        unlimitedBadge: "Безлимитно",
        upgradeTitle: "Достигнут лимит 1 плейлиста (бесплатный тест)",
        upgradeSub:
          "Перейдите на годовую или пожизненную лицензию для безлимитных плейлистов.",
        upgradeBtn: "Разблокировать безлимитные плейлисты",
      },
    } as Record<
      PanelLang,
      {
        trialBadge: string;
        unlimitedBadge: string;
        upgradeTitle: string;
        upgradeSub: string;
        upgradeBtn: string;
      }
    >
  )[lang];
  const manageLabel: string = (
    {
      fr: "Gérer",
      en: "Manage",
      es: "Gestionar",
      pt: "Gerenciar",
      de: "Verwalten",
      it: "Gestisci",
      nl: "Beheren",
      ar: "إدارة",
      ja: "管理",
      zh: "管理",
      ru: "Открыть",
    } as Record<PanelLang, string>
  )[lang];
  const collapseLabel: string = (
    {
      fr: "Réduire",
      en: "Collapse",
      es: "Contraer",
      pt: "Recolher",
      de: "Einklappen",
      it: "Comprimi",
      nl: "Inklappen",
      ar: "طي",
      ja: "閉じる",
      zh: "收起",
      ru: "Свернуть",
    } as Record<PanelLang, string>
  )[lang];

  if (!sectionOpen) {
    const isEmptyCanAdd = totalCount === 0 && !trialLimitReached;
    return (
      <section>
        <button
          type="button"
          onClick={() => {
            setSectionOpen(true);
            if (isEmptyCanAdd) openAddForm();
          }}
          aria-expanded={false}
          className="playlists-sparkle group relative flex w-full flex-col items-center justify-center gap-3 overflow-hidden rounded-[24px] border border-[#7dede5]/25 bg-[#050a14] px-5 py-4 text-center backdrop-blur-2xl transition hover:border-[#7dede5]/55 sm:flex-row sm:justify-between sm:px-6"
        >
          <img
            src="/vip/playlists-horizon-bg.jpg"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-bottom opacity-95 transition duration-500 group-hover:scale-[1.03] group-hover:opacity-100"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#050a14]/30 via-[#050a14]/10 to-[#040812]/25"
          />
          <div className="relative z-10 flex items-center justify-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#7dede5]/25 bg-[#7dede5]/10 text-[#7dede5] backdrop-blur-md">
              <ListVideo className="h-4 w-4" />
            </div>
            <h2 className="bg-gradient-to-r from-white via-amber-100 to-amber-200 bg-clip-text text-base font-semibold tracking-tight text-transparent">
              {p.title}
            </h2>
            <span className="rounded-full bg-white/[0.1] px-2 py-0.5 text-[11px] font-medium text-[#d4e4f2]">
              {totalCount}
            </span>
          </div>

          {isEmptyCanAdd ? (
            <span className="relative z-10 inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#060911] transition group-hover:bg-white/90">
              <Plus className="h-3.5 w-3.5" />
              <span>{p.addBtn}</span>
            </span>
          ) : (
            <span className="relative z-10 inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/15 bg-[#0d1626]/75 px-4 py-1.5 text-xs font-medium text-white backdrop-blur-md transition group-hover:border-white/30 group-hover:bg-[#132036]/85">
              <span>{manageLabel}</span>
              <ChevronDown className="h-3.5 w-3.5" />
            </span>
          )}
        </button>
      </section>
    );
  }

  return (
    <section
      className="relative overflow-hidden rounded-[28px] border border-[#7dede5]/15 bg-[#050a14] p-5 backdrop-blur-2xl sm:p-6"
    >
      <img
        src="/vip/playlists-horizon-bg.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-bottom opacity-45"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#050a14]/55 via-[#050a14]/70 to-[#040812]/80"
      />
      <div className="relative z-10">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <ListVideo className="h-4 w-4 shrink-0 text-[#7dede5]" />
          <h2 className="text-base font-semibold tracking-tight text-white">
            {p.title}
          </h2>
          {totalCount > 0 && (
            <span className="rounded-full bg-white/[0.08] px-2 py-0.5 text-[11px] font-medium text-[#c5d9e8]">
              {totalCount}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {!formOpen && !trialLimitReached && totalCount > 0 && (
            <button
              type="button"
              onClick={openAddForm}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-[#060911] transition hover:bg-white/90"
            >
              <Plus className="h-3.5 w-3.5" />
              {p.addBtn}
            </button>
          )}
          {!formOpen && trialLimitReached && (onExploreLicenses || isLifetimeLicense) && (
            <button
              type="button"
              onClick={canUpgradeForMorePlaylists ? onExploreLicenses : undefined}
              disabled={!canUpgradeForMorePlaylists}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-amber-300/25 bg-amber-400/10 px-3 py-1 text-[11px] font-medium text-amber-200 transition hover:border-amber-300/45 hover:bg-amber-400/15 hover:text-amber-100 disabled:cursor-default disabled:hover:border-amber-300/25 disabled:hover:bg-amber-400/10"
            >
              <Lock className="h-3 w-3 shrink-0" />
              <span>
                {!isPaidLicense
                  ? limitCopy.trialBadge
                  : `${playlists.length} / ${maxPlaylists} max`}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setSectionOpen(false)}
            aria-expanded={true}
            aria-label={collapseLabel}
            title={collapseLabel}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-[#9fb0c9] transition hover:border-white/20 hover:bg-white/[0.08] hover:text-white"
          >
            <ChevronDown className="h-3.5 w-3.5 rotate-180" />
          </button>
        </div>
      </div>

      {feedback && !(justAddedPlaylist && feedback.kind === "ok") && (
        <div
          className={`mt-4 flex flex-col gap-2.5 rounded-2xl border px-4 py-3 text-xs font-medium ${
            feedback.kind === "ok"
              ? "border-emerald-400/25 bg-emerald-500/10 text-emerald-200"
              : "border-rose-500/25 bg-rose-500/10 text-rose-200"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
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
          {feedback.kind === "err" && (onExploreVipPasses || (bonusAvailable && onOpenBonus)) && (
            <div className="flex flex-col gap-2 border-t border-rose-400/20 pt-2.5 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-[11px] font-normal text-amber-100/90">
                {vipFallbackCopy.errorHint}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {bonusAvailable && onOpenBonus && (
                  <button
                    type="button"
                    onClick={onOpenBonus}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-300/15 px-3 py-1 text-[11px] font-semibold text-amber-100 transition hover:bg-amber-300/25 hover:text-white"
                  >
                    <Sparkles className="h-3 w-3 text-amber-300" />
                    <span>{bonusPromptCopy.emptyBtn}</span>
                  </button>
                )}
                {onExploreVipPasses && (
                  <button
                    type="button"
                    onClick={() => onExploreVipPasses("playlist_error_helper")}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#fef08a] via-[#facc15] to-[#eab308] px-3 py-1 text-[11px] font-bold text-[#0a0d14] transition hover:brightness-105"
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>{vipFallbackCopy.errorBtn}</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {justAddedPlaylist && (autoActivatedFreeMonth || (onExploreVipPasses && !freeYearClaimable)) && (
        <div className="mt-3 flex flex-col gap-2.5 rounded-2xl border border-white/[0.10] bg-white/[0.03] px-4 py-3 backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
              <CheckCircle2 className="h-3.5 w-3.5" />
            </span>
            <p className="text-[13px] font-medium tracking-[-0.01em] text-white">
              {autoActivatedFreeMonth
                ? (
                    {
                      fr: "Playlist prête · Essai lecteur +7 j activé",
                      en: "Playlist ready · +14d player trial active",
                      es: "Lista lista · Prueba reproductor +14 d activa",
                      pt: "Playlist pronta · Teste leitor +14 d ativo",
                      de: "Playlist bereit · +14 T. Player-Test aktiv",
                      it: "Playlist pronta · Prova player +14 gg attiva",
                      nl: "Afspeellijst klaar · +14 dgn speler-proef actief",
                      ar: "القائمة جاهزة · تجربة المشغل +7 يوماً مفعلة",
                      ja: "プレイリスト準備完了 · +7日プレーヤー体験有効",
                      zh: "播放列表已就绪 · +7 天播放器试用已激活",
                      ru: "Плейлист готов · +7 дн. пробы плеера активны",
                    } as Record<PanelLang, string>
                  )[lang]
                : (
                    {
                      fr: "Playlist ajoutée avec succès",
                      en: "Playlist added successfully",
                      es: "Lista añadida correctamente",
                      pt: "Playlist adicionada com sucesso",
                      de: "Playlist erfolgreich hinzugefügt",
                      it: "Playlist aggiunta con successo",
                      nl: "Afspeellijst succesvol toegevoegd",
                      ar: "تمت إضافة قائمة التشغيل بنجاح",
                      ja: "プレイリストを追加しました",
                      zh: "播放列表已成功添加",
                      ru: "Плейлист успешно добавлен",
                    } as Record<PanelLang, string>
                  )[lang]}
            </p>
          </div>
          {onExploreVipPasses && (
            <button
              type="button"
              onClick={() => onExploreVipPasses(autoActivatedFreeMonth ? "post_playlist_auto_month" : "post_playlist_ready")}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-4 py-1.5 text-[12px] font-medium text-white transition hover:border-white/30 hover:bg-white/[0.11]"
            >
              <span>
                {(
                  {
                    fr: "Voir le catalogue",
                    en: "Explore catalog",
                    es: "Ver catálogo",
                    pt: "Ver catálogo",
                    de: "Katalog ansehen",
                    it: "Vedi catalogo",
                    nl: "Bekijk catalogus",
                    ar: "عرض الكتالوج",
                    ja: "カタログを見る",
                    zh: "浏览目录",
                    ru: "Открыть каталог",
                  } as Record<PanelLang, string>
                )[lang]}
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-white/70" />
            </button>
          )}
        </div>
      )}

      {!justAddedPlaylist && !autoActivatedFreeMonth && freeYearClaimable && onJumpToFreeYear && playlists.length === 0 && localSourcesCount === 0 && (
        <div className="mt-2.5 flex justify-center">
          <button
            type="button"
            onClick={() => {
              trackVipEvent({
                event_name: "free_year_nudge_click",
                category: "engagement",
                label: "discreet_no_playlist_link",
              });
              onJumpToFreeYear();
            }}
            className="text-[12px] text-white/45 transition hover:text-white/80"
          >
            {(
              {
                fr: "Prolonger l'essai gratuit du lecteur (+7 j, sans contenu) →",
                en: "Extend free player trial (+14d, no content) →",
                es: "Ampliar prueba gratuita de la app (+14 d, sin contenido) →",
                pt: "Prolongar teste gratuito do leitor (+14 d, sem conteúdo) →",
                de: "Kostenlosen Player-Test verlängern (+14 T., ohne Inhalte) →",
                it: "Estendi prova gratuita player (+14 gg, senza contenuti) →",
                nl: "Gratis speler-proef verlengen (+14 dgn, zonder inhoud) →",
                ar: "تمديد تجربة المشغل المجانية (+7 يوماً بدون محتوى) ←",
                ja: "プレーヤー無料体験を延長（+7日・コンテンツ不含）→",
                zh: "延长播放器免费试用（+7 天，不含内容）→",
                ru: "Продлить пробу плеера (+7 дн., без контента) →",
              } as Record<PanelLang, string>
            )[lang]}
          </button>
        </div>
      )}

      {justAddedPlaylist && !autoActivatedFreeMonth && freeYearClaimable && onJumpToFreeYear && (
        <div className="mt-3 flex flex-col gap-3 rounded-2xl border border-emerald-400/35 bg-gradient-to-r from-emerald-500/[0.14] via-[#0c162b]/90 to-amber-300/[0.10] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-2 text-xs font-semibold text-white">
            <Gift className="h-4 w-4 shrink-0 text-emerald-300" />
            <span className="truncate">
              {(
                {
                  fr: "Playlist prête ! Prolongez votre essai lecteur (+7 j offerts, sans contenu).",
                  en: "Playlist ready! Extend your free app trial (+7 days, no content).",
                  es: "¡Lista lista! Amplía tu prueba de la app (+7 días gratis, sin contenido).",
                  pt: "Playlist pronta! Prolongue seu teste da app (+7 dias grátis, sem conteúdo).",
                  de: "Playlist bereit! Verlängere deinen App-Test (+7 Tage gratis, ohne Inhalte).",
                  it: "Playlist pronta! Estendi la prova dell'app (+7 giorni gratis, senza contenuti).",
                  nl: "Afspeellijst klaar! Verleng je app-proef (+7 dagen gratis, zonder inhoud).",
                  ar: "القائمة جاهزة! مدّد تجربة التطبيق المجانية (+7 يوماً بدون محتوى).",
                  ja: "プレイリスト準備完了！アプリ無料体験を+7日延長できます（コンテンツ不含）。",
                  zh: "播放列表已就绪！可延长应用免费试用（+7 天，不含内容）。",
                  ru: "Плейлист готов! Продлите пробу приложения (+7 дн., без контента).",
                } as Record<PanelLang, string>
              )[lang]}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              trackVipEvent({
                event_name: "free_year_nudge_click",
                category: "engagement",
                label: "post_playlist_banner",
              });
              onJumpToFreeYear();
            }}
            className="cta-sweep inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-emerald-400 px-3.5 py-1.5 text-xs font-semibold text-[#052e16] shadow-[0_8px_20px_-8px_rgba(16,185,129,0.55)] transition hover:bg-emerald-300"
          >
            <Gift className="h-3 w-3" />
            <span>
              {(
                {
                  fr: "Prolonger (+7 j)",
                  en: "Extend (+14d)",
                  es: "Ampliar (+14 d)",
                  pt: "Prolongar (+14 d)",
                  de: "Verlängern (+14 T.)",
                  it: "Estendi (+14 gg)",
                  nl: "Verlengen (+14 d)",
                  ar: "تمديد (+7 يوماً)",
                  ja: "延長（+7日）",
                  zh: "延长 (+7天)",
                  ru: "Продлить (+7 дн.)",
                } as Record<PanelLang, string>
              )[lang]}
            </span>
          </button>
        </div>
      )}

      {justAddedPlaylist && ((bonusAvailable && onOpenBonus) || (voucherAvailable && onOpenVoucher)) && (
        <div className="mt-3 flex flex-col gap-3 rounded-2xl border border-cyan-300/25 bg-gradient-to-r from-amber-300/[0.09] via-[#0c162b]/90 to-cyan-400/[0.11] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-2 text-xs font-semibold text-white">
            <Sparkles className="h-4 w-4 shrink-0 text-amber-300" />
            <span className="truncate">
              {(
                {
                  fr: "Playlist prête ! Profitez de vos cadeaux offerts :",
                  en: "Playlist ready! Claim your free gifts:",
                  es: "¡Lista lista! Disfruta de tus regalos gratis:",
                  pt: "Playlist pronta! Aproveite seus presentes grátis:",
                  de: "Playlist bereit! Sichere dir deine Gratis-Geschenke:",
                  it: "Playlist pronta! Approfitta dei tuoi regali omaggio:",
                  nl: "Afspeellijst klaar! Claim je gratis cadeaus:",
                  ar: "قائمة التشغيل جاهزة! احصل على هداياك المجانية:",
                  ja: "プレイリスト準備完了！無料特典を受け取りましょう：",
                  zh: "播放列表已就绪！领取您的免费好礼：",
                  ru: "Плейлист готов! Заберите ваши подарки:",
                } as Record<PanelLang, string>
              )[lang]}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {bonusAvailable && onOpenBonus && (
              <button
                type="button"
                onClick={onOpenBonus}
                className="cta-sweep inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-[#060911] shadow-[0_8px_20px_-8px_rgba(251,191,36,0.55)] transition hover:bg-white/90"
              >
                <Sparkles className="h-3 w-3" />
                <span>VIP Flash 24 h</span>
              </button>
            )}
            {voucherAvailable && onOpenVoucher && (
              <button
                type="button"
                onClick={onOpenVoucher}
                className="btn-apaz cta-sweep inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold"
              >
                <KeyRound className="h-3 w-3" />
                <span>
                  {(
                    {
                      fr: "Voucher 2ᵉ écran",
                      en: "2nd-screen voucher",
                      es: "Voucher 2.ª pantalla",
                      pt: "Voucher 2.ª tela",
                      de: "Gutschein 2. Bildschirm",
                      it: "Voucher 2° schermo",
                      nl: "Voucher 2e scherm",
                      ar: "قسيمة الشاشة الثانية",
                      ja: "2台目用バウチャー",
                      zh: "第2块屏幕兑换券",
                      ru: "Ваучер на 2-й экран",
                    } as Record<PanelLang, string>
                  )[lang]}
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="mt-5 border-t border-white/[0.07] pt-5"
        >
          <div className="flex justify-center">
            <div className="inline-grid w-full max-w-[300px] grid-cols-2 rounded-full border border-white/[0.08] bg-white/[0.04] p-1 text-xs font-medium">
              <button
                type="button"
                onClick={() => setType("xtream")}
                className={`rounded-full px-3.5 py-1.5 transition ${
                  type === "xtream"
                    ? "bg-white text-[#060911] font-semibold shadow-sm"
                    : "text-[#8e9bb5] hover:text-white"
                }`}
              >
                {p.typeXtream}
              </button>
              <button
                type="button"
                onClick={() => setType("m3u")}
                className={`rounded-full px-3.5 py-1.5 transition ${
                  type === "m3u"
                    ? "bg-white text-[#060911] font-semibold shadow-sm"
                    : "text-[#8e9bb5] hover:text-white"
                }`}
              >
                {p.typeM3u}
              </button>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-3.5">
            <div className="col-span-2">
              <label className="block text-[11px] font-medium text-[#8e9bb5]">{p.nameLabel}</label>
              <input
                type="text"
                required
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={p.namePlaceholder}
                className="mt-1.5 w-full rounded-xl border border-white/[0.1] bg-white/[0.03] px-3.5 py-2.5 text-xs text-white placeholder-[#5a6882] outline-none transition focus:border-cyan-300/45 focus:bg-white/[0.05]"
              />
            </div>

            {type === "m3u" ? (() => {
              const urlHint = classifyPlaylistUrlHint(url);
              const warn =
                urlHint === "invalid" ||
                urlHint === "shortener" ||
                urlHint === "local" ||
                urlHint === "non_iptv";
              const hintText = warn ? URL_HINT_LABELS[lang]?.[urlHint] || URL_HINT_LABELS.en[urlHint] : "";
              return (
                <div className="col-span-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-[11px] font-medium text-[#8e9bb5]">{p.urlLabel}</label>
                    <span className="rounded-md border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 font-mono text-[10px] text-[#6d7c98]">
                      http(s):// · .m3u
                    </span>
                  </div>
                  <div className="relative mt-1.5">
                    <input
                      type="text"
                      inputMode="url"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      required={!editingId}
                      value={url}
                      onChange={(e) => setUrl(e.target.value)}
                      placeholder={editingId ? p.passKeepPlaceholder : p.urlPlaceholder}
                      className={`w-full rounded-xl border bg-white/[0.03] py-2.5 pl-3.5 pr-9 font-mono text-xs text-white placeholder-[#5a6882] outline-none transition focus:bg-white/[0.05] ${
                        warn
                          ? "border-amber-400/45 focus:border-amber-400/70"
                          : urlHint === "ok"
                            ? "border-emerald-400/35 focus:border-emerald-400/60"
                            : "border-white/[0.1] focus:border-cyan-300/45"
                      }`}
                    />
                    {urlHint === "ok" && (
                      <Check
                        aria-hidden="true"
                        className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-emerald-400/85"
                      />
                    )}
                    {warn && (
                      <AlertCircle
                        aria-hidden="true"
                        className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-amber-400/90"
                      />
                    )}
                  </div>
                  {warn && (
                    <p className="mt-1 text-[10px] text-amber-300/85">{hintText}</p>
                  )}
                </div>
              );
            })() : (() => {
              const serverHint = classifyPlaylistUrlHint(server);
              const looksLikeM3u = isLikelyM3uUrl(server);
              const m3uHint = M3U_IN_XTREAM_HINT[lang] || M3U_IN_XTREAM_HINT.en;
              const warn =
                serverHint === "invalid" ||
                serverHint === "shortener" ||
                serverHint === "local" ||
                serverHint === "non_iptv";
              const hintText = warn ? URL_HINT_LABELS[lang]?.[serverHint] || URL_HINT_LABELS.en[serverHint] : "";
              return (
                <>
                  <div className="col-span-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="block text-[11px] font-medium text-[#8e9bb5]">
                        {p.serverLabel}
                      </label>
                      <span className="rounded-md border border-white/[0.08] bg-white/[0.03] px-1.5 py-0.5 font-mono text-[10px] text-[#6d7c98]">
                        http://host:port
                      </span>
                    </div>
                    <div className="relative mt-1.5">
                      <input
                        type="text"
                        inputMode="url"
                        autoCapitalize="none"
                        autoCorrect="off"
                        spellCheck={false}
                        required
                        value={server}
                        onChange={(e) => {
                          setServer(e.target.value);
                          setTestResult(null);
                        }}
                        placeholder={p.serverPlaceholder}
                        className={`w-full rounded-xl border bg-white/[0.03] py-2.5 pl-3.5 pr-9 font-mono text-xs text-white placeholder-[#5a6882] outline-none transition focus:bg-white/[0.05] ${
                          warn
                            ? "border-amber-400/45 focus:border-amber-400/70"
                            : serverHint === "ok"
                              ? "border-emerald-400/35 focus:border-emerald-400/60"
                              : "border-white/[0.1] focus:border-cyan-300/45"
                        }`}
                      />
                      {serverHint === "ok" && (
                        <Check
                          aria-hidden="true"
                          className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-emerald-400/85"
                        />
                      )}
                      {warn && (
                        <AlertCircle
                          aria-hidden="true"
                          className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-amber-400/90"
                        />
                      )}
                    </div>
                    {warn && (
                      <p className="mt-1 text-[10px] text-amber-300/85">{hintText}</p>
                    )}
                    {!warn && looksLikeM3u && (
                      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-400/30 bg-amber-500/10 px-2.5 py-1.5 text-[10px] text-amber-200">
                        <span>{m3uHint.text}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setUrl(server.trim());
                            setType("m3u");
                            setTestResult(null);
                          }}
                          className="rounded-md border border-amber-300/40 bg-amber-400/15 px-2 py-0.5 font-semibold text-amber-100 transition hover:bg-amber-400/25"
                        >
                          {m3uHint.cta}
                        </button>
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#8e9bb5]">
                      {p.userLabel}
                    </label>
                    <input
                      type="text"
                      required
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        setTestResult(null);
                      }}
                      className="mt-1.5 w-full rounded-xl border border-white/[0.1] bg-white/[0.03] px-3.5 py-2.5 font-mono text-xs text-white placeholder-[#5a6882] outline-none transition focus:border-cyan-300/45 focus:bg-white/[0.05]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#8e9bb5]">
                      {p.passLabel}
                    </label>
                    <input
                      type="password"
                      required={!editingId}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setTestResult(null);
                      }}
                      placeholder={editingId ? p.passKeepPlaceholder : "••••••••"}
                      className="mt-1.5 w-full rounded-xl border border-white/[0.1] bg-white/[0.03] px-3.5 py-2.5 font-mono text-xs text-white placeholder-[#5a6882] outline-none transition focus:border-cyan-300/45 focus:bg-white/[0.05]"
                    />
                  </div>
                  <div className="col-span-2 flex flex-wrap items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      disabled={
                        testingPlaylist ||
                        !server.trim() ||
                        !username.trim() ||
                        (!password && !editingId)
                      }
                      onClick={handleTestXtream}
                      className="inline-flex items-center gap-1.5 rounded-full border border-cyan-300/25 bg-cyan-500/10 px-3 py-1.5 text-[11px] font-medium text-cyan-200 transition hover:bg-cyan-500/20 disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      {testingPlaylist ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Activity className="h-3.5 w-3.5" />
                      )}
                      <span>{testingPlaylist ? testCopy.testing : testCopy.btn}</span>
                    </button>
                    {testResult && (
                      <div
                        role="status"
                        className={`inline-flex max-w-full items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-medium ${
                          testResult.kind === "ok"
                            ? "border-emerald-400/35 bg-emerald-500/10 text-emerald-200"
                            : testResult.kind === "warn"
                              ? "border-amber-400/35 bg-amber-500/10 text-amber-200"
                              : "border-rose-400/35 bg-rose-500/10 text-rose-200"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`h-2 w-2 shrink-0 rounded-full ${
                            testResult.kind === "ok"
                              ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]"
                              : testResult.kind === "warn"
                                ? "bg-amber-400"
                                : "bg-rose-400"
                          }`}
                        />
                        <span className="leading-snug">{testResult.text}</span>
                      </div>
                    )}
                  </div>
                </>
              );
            })()}

          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] text-[#7a89a6]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400/75" />
              <span>AES-256</span>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => closeForm(false)}
                className="rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-medium text-[#c5d9e8] transition hover:bg-white/[0.09] hover:text-white"
              >
                {p.cancel}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-5 py-2 text-xs font-semibold text-[#060911] transition hover:bg-white/90 active:scale-[0.98] disabled:opacity-60"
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
          !formOpen && (
            <div className="flex flex-col items-center justify-center gap-3.5 py-7 text-center">
              <p className="text-xs text-[#8e9bb5]">M3U · Xtream</p>
              <button
                type="button"
                onClick={openAddForm}
                className="inline-flex items-center gap-1.5 rounded-full bg-white px-5 py-2.5 text-xs font-semibold text-[#060911] transition hover:bg-white/90 active:scale-[0.98]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{p.addBtn}</span>
              </button>
            </div>
          )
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

            {extraLocalCount > 0 && (
              <div className="flex flex-col justify-between gap-3 rounded-2xl border border-emerald-400/25 bg-emerald-400/[0.06] px-4 py-3.5 sm:flex-row sm:items-center">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-md border border-emerald-400/35 bg-emerald-400/15 px-2 py-0.5 text-[10px] font-extrabold uppercase text-emerald-200">
                      <Tv className="h-2.5 w-2.5" />
                      {p.localBadge}
                    </span>
                    <span className="text-sm font-extrabold text-white">
                      {p.localCardTitle(extraLocalCount)}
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

        {canUpgradeForMorePlaylists && !formOpen && onExploreLicenses && (
          <div className="mt-4 flex flex-col gap-2.5 border-t border-white/[0.07] pt-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-2 text-[12px] text-white/60">
              <Lock className="h-3.5 w-3.5 shrink-0 text-amber-300/80" />
              <span className="truncate">
                {!isPaidLicense
                  ? limitCopy.upgradeTitle
                  : lang === "fr"
                    ? `Limite de ${maxPlaylists} playlists atteinte (Licence 1 An)`
                    : `${maxPlaylists} playlist limit reached (1-Year License)`}
              </span>
            </div>
            <button
              type="button"
              onClick={onExploreLicenses}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border border-amber-300/25 bg-amber-400/10 px-3.5 py-1.5 text-[12px] font-medium text-amber-200 transition hover:border-amber-300/45 hover:bg-amber-400/15 hover:text-amber-100"
            >
              <span>
                {!isPaidLicense
                  ? limitCopy.upgradeBtn
                  : lang === "fr"
                    ? "Passer À Vie (10 max)"
                    : "Upgrade to Lifetime (10 max)"}
              </span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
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
      "Laissez votre e-mail et votre pseudo pour recevoir vos avantages membres, les mises à jour et une assistance rapide.",
    emailPh: "Votre adresse e-mail (recommandé)",
    namePh: "Pseudo (optionnel)",
    phonePh: "WhatsApp / Téléphone (optionnel)",
    saveBtn: "Enregistrer",
    saving: "Enregistrement…",
    laterBtn: "Plus tard",
    privacy: "Uniquement pour le support et le suivi de votre appareil — aucun spam.",
    savedOk: "Merci ! Vos coordonnées ont bien été enregistrées.",
    errRequired: "Renseignez votre adresse e-mail.",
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
  de: {
    badge: "PRIORITÄTSSUPPORT & UPDATES",
    title: "Bleib verbunden für dein Gerät",
    subtitle:
      "Hinterlasse deine E-Mail (und optional deinen Namen oder WhatsApp), um Mitgliedsvorteile, App-Updates und schnelle technische Hilfe zu erhalten.",
    emailPh: "Deine E-Mail-Adresse (empfohlen)",
    namePh: "Vorname / Nachname (optional)",
    phonePh: "WhatsApp / Telefon (optional)",
    saveBtn: "Speichern",
    saving: "Speichern…",
    laterBtn: "Später",
    privacy: "Wird ausschließlich für Support und dein Gerät verwendet – null Spam.",
    savedOk: "Danke! Deine Kontaktdaten wurden gespeichert.",
    errRequired: "Bitte gib mindestens eine E-Mail-Adresse oder eine Telefonnummer ein.",
    errGeneric: "Deine Kontaktdaten konnten gerade nicht gespeichert werden.",
  },
  it: {
    badge: "SUPPORTO PRIORITARIO & AGGIORNAMENTI",
    title: "Rimani connesso per il tuo dispositivo",
    subtitle:
      "Lascia la tua email (e opzionalmente il tuo nome o WhatsApp) per ricevere vantaggi per i membri, aggiornamenti dell'app e assistenza tecnica veloce.",
    emailPh: "Il tuo indirizzo email (consigliato)",
    namePh: "Nome / Cognome (opzionale)",
    phonePh: "WhatsApp / Telefono (opzionale)",
    saveBtn: "Salva",
    saving: "Salvataggio…",
    laterBtn: "Più tardi",
    privacy: "Utilizzato esclusivamente per supporto e il tuo dispositivo – zero spam.",
    savedOk: "Grazie! I tuoi dettagli di contatto sono stati salvati.",
    errRequired: "Per favore inserisci almeno un indirizzo email o un numero di telefono.",
    errGeneric: "Non è stato possibile salvare i tuoi dettagli di contatto in questo momento.",
  },
  nl: {
    badge: "PRIORITEITSONDERSTEUNING & UPDATES",
    title: "Blijf verbonden voor je apparaat",
    subtitle:
      "Laat je e-mail achter (en optioneel je naam of WhatsApp) om lidvoordelen, app-updates en snelle technische hulp te ontvangen.",
    emailPh: "Je e-mailadres (aanbevolen)",
    namePh: "Voornaam / Achternaam (optioneel)",
    phonePh: "WhatsApp / Telefoon (optioneel)",
    saveBtn: "Opslaan",
    saving: "Opslaan…",
    laterBtn: "Later",
    privacy: "Wordt strikt gebruikt voor ondersteuning en je apparaat – geen spam.",
    savedOk: "Bedankt! Je contactgegevens zijn opgeslagen.",
    errRequired: "Voer alsjeblieft minimaal een e-mailadres of een telefoonnummer in.",
    errGeneric: "Je contactgegevens konden op dit moment niet worden opgeslagen.",
  },
  pl: {
    badge: "PRIORYTETOWE WSPARCIE I AKTUALIZACJE",
    title: "Bądź na bieżąco dla swojego urządzenia",
    subtitle: "Zostaw e-mail (i opcjonalnie imię lub WhatsApp), aby otrzymywać bonusy, aktualizacje i szybką pomoc.",
    emailPh: "Twój e-mail (zalecane)",
    namePh: "Imię / Nazwisko (opcjonalnie)",
    phonePh: "WhatsApp / Telefon (opcjonalnie)",
    saveBtn: "Zapisz",
    saving: "Zapisywanie…",
    laterBtn: "Później",
    privacy: "Wykorzystywane wyłącznie do wsparcia i obsługi urządzenia — zero spamu.",
    savedOk: "Dziękujemy! Twoje dane kontaktowe zostały zapisane.",
    errRequired: "Podaj przynajmniej adres e-mail lub numer telefonu.",
    errGeneric: "Nie można teraz zapisać danych kontaktowych.",
  },
  tr: {
    badge: "ÖNCELİKLİ DESTEK VE GÜNCELLEMELER",
    title: "Cihazınız için bağlantıda kalın",
    subtitle: "Üye avantajları, uygulama güncellemeleri ve hızlı destek için e-postanızı bırakın.",
    emailPh: "E-posta adresiniz (önerilir)",
    namePh: "Ad / Soyad (isteğe bağlı)",
    phonePh: "WhatsApp / Telefon (isteğe bağlı)",
    saveBtn: "Kaydet",
    saving: "Kaydediliyor…",
    laterBtn: "Daha sonra",
    privacy: "Yalnızca destek ve cihazınız için kullanılır — spam yok.",
    savedOk: "Teşekkürler! İletişim bilgileriniz kaydedildi.",
    errRequired: "Lütfen en az bir e-posta veya telefon numarası girin.",
    errGeneric: "İletişim bilgileriniz şu anda kaydedilemedi.",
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
          lang,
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

      <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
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
    license1yFeatDevices: string;
    license1yFeatPlaylists: string;
    license1yFeatCatalog: string;
    licenseLifetimeTitle: string;
    licenseLifetimeBadge: string;
    licenseLifetimePromo: string;
    licenseLifetimeGift: string;
    licenseLifetimeGiftPerk: string;
    licenseLifetimeDesc: (mac: string) => string;
    licenseLifetimeBtn: string;
    licenseLifetimeFeatDevices: string;
    licenseLifetimeFeatPlaylists: string;
    licenseLifetimeFeatCatalog: string;
    licenseFeatCloudSync: string;
    licenseFeatUpdates: string;
  licenseFeatFriends: string;
    licenseBonusNote: string;
    vipGateBadge: string;
    vipGateDesc: string;
    vipGateBtn: string;
    vipGateFreeMonthBadge: string;
    vipGateFreeMonthDesc: string;
    vipGateFreeMonthBtn: string;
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
    licensePromoBanner: "Offre de lancement jusqu'au 3 janv.",
    licensesSub: (mac) =>
      `Débloquez immédiatement le lecteur sur cet appareil (${mac}) en un paiement unique, sans renouvellement automatique.`,
    license1yTitle: "Licence 1 An",
    license1yBadge: "2 appareils",
    license1yPromo: "",
    license1yDesc: (mac) =>
      `Lecteur activé 12 mois · MAC : ${mac}.`,
    license1yBtn: "Activer 1 An — 5,99 €",
    license1yFeatDevices: "2 appareils inclus (cet appareil + 1 clé offerte)",
    license1yFeatPlaylists: "Jusqu'à 3 playlists + ajout local (Mode Privé)",
    license1yFeatCatalog: "Support prioritaire 7j/7",
    licenseLifetimeTitle: "Licence À Vie",
    licenseLifetimeBadge: "Recommandée",
    licenseLifetimePromo: "",
    licenseLifetimeGift: "1 mois Pass VIP offert",
    licenseLifetimeGiftPerk: "Inclus : 1 mois de Pass VIP offert",
    licenseLifetimeDesc: (mac) =>
      `Lecteur activé à vie · Sans renouvellement.`,
    licenseLifetimeBtn: "Activer À Vie — 9,99 €",
    licenseLifetimeFeatDevices: "3 appareils inclus (cet appareil + 2 clés offertes)",
    licenseLifetimeFeatPlaylists: "Jusqu'à 10 playlists + ajout local (Mode Privé)",
    licenseLifetimeFeatCatalog: "Support prioritaire 7j/7",
    licenseFeatCloudSync: "Synchro cloud & reprise de lecture multi-écrans",
    licenseFeatUpdates: "Mises à jour régulières & nouveautés incluses",
    licenseFeatFriends: "Espace Amis & recommandations entre proches",
    licenseBonusNote:
      "Clés valables sur Windows, Android, Android TV et PS5 (bientôt LG, Samsung, Fire Stick).",
    vipGateBadge: "ACCÈS VIP",
    vipGateDesc: "Activez une Licence pour accéder aux Pass VIP.",
    vipGateBtn: "Activer ma Licence",
    vipGateFreeMonthBadge: "CATALOGUE PASS VIP",
    vipGateFreeMonthDesc: "Prolongez d'abord l'essai du lecteur ApazPlayer (+7 j offerts, sans contenu inclus) pour afficher le catalogue des Pass VIP.",
    vipGateFreeMonthBtn: "Prolonger mon essai lecteur (+7 j)",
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
    licensePromoBanner: "Launch offer until Jan 3",
    licensesSub: (mac) =>
      `Unlock the player immediately on this device (${mac}) with a one-time payment and no automatic renewal.`,
    license1yTitle: "1-Year License",
    license1yBadge: "2 devices",
    license1yPromo: "",
    license1yDesc: (mac) =>
      `Player active 12 months · MAC: ${mac}.`,
    license1yBtn: "Activate 1 Year — 5.99 €",
    license1yFeatDevices: "2 devices included (this device + 1 free key)",
    license1yFeatPlaylists: "Up to 3 playlists + local add (Private Mode)",
    license1yFeatCatalog: "Priority 7/7 support",
    licenseLifetimeTitle: "Lifetime License",
    licenseLifetimeBadge: "Recommended",
    licenseLifetimePromo: "",
    licenseLifetimeGift: "1 free month VIP Pass",
    licenseLifetimeGiftPerk: "Included: 1 free month of VIP Pass",
    licenseLifetimeDesc: (mac) =>
      `Player active for life · No renewal.`,
    licenseLifetimeBtn: "Activate Lifetime — 9.99 €",
    licenseLifetimeFeatDevices: "3 devices included (this device + 2 free keys)",
    licenseLifetimeFeatPlaylists: "Up to 10 playlists + local add (Private Mode)",
    licenseLifetimeFeatCatalog: "Priority 7/7 support",
    licenseFeatCloudSync: "Cloud sync & cross-device resume",
    licenseFeatUpdates: "Regular updates & new features included",
    licenseFeatFriends: "Friends space & recommendations sharing",
    licenseBonusNote:
      "Keys work on Windows, Android, Android TV and PS5 (soon LG, Samsung, Fire Stick).",
    vipGateBadge: "VIP ACCESS",
    vipGateDesc: "Activate a License to access VIP Passes.",
    vipGateBtn: "Activate my License",
    vipGateFreeMonthBadge: "VIP PASS CATALOGUE",
    vipGateFreeMonthDesc: "Extend your ApazPlayer app trial (+7 free days, no content included) to unlock the VIP Pass catalogue.",
    vipGateFreeMonthBtn: "Extend app trial (+7 days)",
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
    licensePromoBanner: "Oferta de lanzamiento hasta el 3 ene.",
    licensesSub: (mac) =>
      `Desbloquea el reproductor al instante en este dispositivo (${mac}) con un pago único, sin renovación automática.`,
    license1yTitle: "Licencia 1 Año",
    license1yBadge: "2 dispositivos",
    license1yPromo: "",
    license1yDesc: (mac) =>
      `Reproductor activo 12 meses · MAC: ${mac}.`,
    license1yBtn: "Activar 1 Año — 5,99 €",
    license1yFeatDevices: "2 dispositivos incluidos (este dispositivo + 1 clave gratis)",
    license1yFeatPlaylists: "Hasta 3 listas + añadido local (Modo Privado)",
    license1yFeatCatalog: "Soporte prioritario 7/7",
    licenseLifetimeTitle: "Licencia De Por Vida",
    licenseLifetimeBadge: "Recomendada",
    licenseLifetimePromo: "",
    licenseLifetimeGift: "1 mes Pase VIP gratis",
    licenseLifetimeGiftPerk: "Incluido: 1 mes de Pase VIP gratis",
    licenseLifetimeDesc: (mac) =>
      `Reproductor activo de por vida · Sin renovación.`,
    licenseLifetimeBtn: "Activar De Por Vida — 9,99 €",
    licenseLifetimeFeatDevices: "3 dispositivos incluidos (este dispositivo + 2 claves gratis)",
    licenseLifetimeFeatPlaylists: "Hasta 10 listas + añadido local (Modo Privado)",
    licenseLifetimeFeatCatalog: "Soporte prioritario 7/7",
    licenseFeatCloudSync: "Sincronización en la nube y reanudación multi-pantalla",
    licenseFeatUpdates: "Actualizaciones periódicas y novedades incluidas",
    licenseFeatFriends: "Espacio Amigos y recomendaciones compartidas",
    licenseBonusNote:
      "Claves válidas en Windows, Android, Android TV y PS5 (pronto LG, Samsung, Fire Stick).",
    vipGateBadge: "ACCESO VIP",
    vipGateDesc: "Activa una Licencia para ver los Pases VIP.",
    vipGateBtn: "Activar mi Licencia",
    vipGateFreeMonthBadge: "CATÁLOGO PASES VIP",
    vipGateFreeMonthDesc: "Amplía la prueba de la app ApazPlayer (+7 días gratis, sin contenido incluido) para ver los Pases VIP.",
    vipGateFreeMonthBtn: "Ampliar prueba app (+7 días)",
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
    licensePromoBanner: "Oferta de lançamento até 3 jan.",
    licensesSub: (mac) =>
      `Desbloqueie imediatamente o player neste dispositivo (${mac}) com pagamento único, sem renovação automática.`,
    license1yTitle: "Licença 1 Ano",
    license1yBadge: "2 dispositivos",
    license1yPromo: "",
    license1yDesc: (mac) =>
      `Player ativo 12 meses · MAC: ${mac}.`,
    license1yBtn: "Ativar 1 Ano — 5,99 €",
    license1yFeatDevices: "2 dispositivos incluídos (este dispositivo + 1 chave grátis)",
    license1yFeatPlaylists: "Até 3 playlists + adição local (Modo Privado)",
    license1yFeatCatalog: "Suporte prioritário 7/7",
    licenseLifetimeTitle: "Licença Vitalícia",
    licenseLifetimeBadge: "Recomendada",
    licenseLifetimePromo: "",
    licenseLifetimeGift: "1 mês Passe VIP grátis",
    licenseLifetimeGiftPerk: "Incluído: 1 mês de Passe VIP grátis",
    licenseLifetimeDesc: (mac) =>
      `Player ativo para sempre · Sem renovação.`,
    licenseLifetimeBtn: "Ativar Vitalícia — 9,99 €",
    licenseLifetimeFeatDevices: "3 dispositivos incluídos (este dispositivo + 2 chaves grátis)",
    licenseLifetimeFeatPlaylists: "Até 10 playlists + adição local (Modo Privado)",
    licenseLifetimeFeatCatalog: "Suporte prioritário 7/7",
    licenseFeatCloudSync: "Sincronização na nuvem e retomada multi-tela",
    licenseFeatUpdates: "Atualizações regulares e novidades incluídas",
    licenseFeatFriends: "Espaço Amigos e recomendações entre amigos",
    licenseBonusNote:
      "Chaves válidas em Windows, Android, Android TV e PS5 (em breve LG, Samsung, Fire Stick).",
    vipGateBadge: "ACESSO VIP",
    vipGateDesc: "Ative uma Licença para ver os Passes VIP.",
    vipGateBtn: "Ativar minha Licença",
    vipGateFreeMonthBadge: "CATÁLOGO PASSES VIP",
    vipGateFreeMonthDesc: "Prolongue o teste da app ApazPlayer (+7 dias grátis, sem conteúdo incluído) para ver os Passes VIP.",
    vipGateFreeMonthBtn: "Prolongar teste app (+7 dias)",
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
    licensePromoBanner: "عرض الإطلاق حتى 3 يناير",
    licensesSub: (mac) =>
      `افتح المشغل فوراً على هذا الجهاز (${mac}) بدفعة واحدة فقط وبدون تجديد تلقائي.`,
    license1yTitle: "ترخيص سنة واحدة",
    license1yBadge: "جهازان",
    license1yPromo: "",
    license1yDesc: (mac) =>
      `مشغل مفعّل 12 شهراً · MAC: ${mac}.`,
    license1yBtn: "تفعيل سنة — 5,99 €",
    license1yFeatDevices: "جهازان مشمولان (هذا الجهاز + مفتاح مجاني واحد)",
    license1yFeatPlaylists: "حتى 3 قوائم تشغيل + إضافة محلية (الوضع الخاص)",
    license1yFeatCatalog: "دعم ذو أولوية 7/7",
    licenseLifetimeTitle: "ترخيص مدى الحياة",
    licenseLifetimeBadge: "موصى به",
    licenseLifetimePromo: "",
    licenseLifetimeGift: "شهر VIP مجاناً",
    licenseLifetimeGiftPerk: "مشمول: شهر مجاني من باقة VIP",
    licenseLifetimeDesc: (mac) =>
      `مشغل مفعّل مدى الحياة · بدون تجديد.`,
    licenseLifetimeBtn: "تفعيل مدى الحياة — 9,99 €",
    licenseLifetimeFeatDevices: "3 أجهزة مشمولة (هذا الجهاز + مفتاحان مجانيان)",
    licenseLifetimeFeatPlaylists: "حتى 10 قوائم تشغيل + إضافة محلية (الوضع الخاص)",
    licenseLifetimeFeatCatalog: "دعم ذو أولوية 7/7",
    licenseFeatCloudSync: "مزامنة سحابية واستئناف التشغيل عبر الأجهزة",
    licenseFeatUpdates: "تحديثات منتظمة وميزات جديدة مشمولة",
    licenseFeatFriends: "مساحة الأصدقاء ومشاركة التوصيات",
    licenseBonusNote:
      "المفاتيح صالحة على Windows وAndroid وAndroid TV وPS5 (وقريباً LG وSamsung وFire Stick).",
    vipGateBadge: "وصول VIP",
    vipGateDesc: "فعّل ترخيصاً للوصول إلى باقات VIP.",
    vipGateBtn: "تفعيل الترخيص",
    vipGateFreeMonthBadge: "كتالوج باقات VIP",
    vipGateFreeMonthDesc: "مدّد تجربة تطبيق ApazPlayer المجانية (+7 يوماً بدون محتوى) لعرض باقات VIP.",
    vipGateFreeMonthBtn: "تمديد تجربة التطبيق (+7 يوماً)",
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
    licensePromoBanner: "1月3日までのローンチ特価",
    licensesSub: (mac) =>
      `このデバイス (${mac}) のプレーヤーを買い切り決済で即座にロック解除（自動更新なし）。`,
    license1yTitle: "1年ライセンス",
    license1yBadge: "2台",
    license1yPromo: "",
    license1yDesc: (mac) =>
      `12ヶ月有効 · MAC: ${mac}`,
    license1yBtn: "1年を有効化 — 5.99 €",
    license1yFeatDevices: "2台対応（このデバイス + 無料キー1本）",
    license1yFeatPlaylists: "最大3個のプレイリスト + ローカル追加（プライベートモード）",
    license1yFeatCatalog: "7/7 優先サポート",
    licenseLifetimeTitle: "永久ライセンス",
    licenseLifetimeBadge: "おすすめ",
    licenseLifetimePromo: "",
    licenseLifetimeGift: "VIPパス1ヶ月無料",
    licenseLifetimeGiftPerk: "特典：VIPパス1ヶ月分付き",
    licenseLifetimeDesc: (mac) =>
      `永久有効 · 更新不要`,
    licenseLifetimeBtn: "永久を有効化 — 9.99 €",
    licenseLifetimeFeatDevices: "3台対応（このデバイス + 無料キー2本）",
    licenseLifetimeFeatPlaylists: "最大10個のプレイリスト + ローカル追加（プライベートモード）",
    licenseLifetimeFeatCatalog: "7/7 優先サポート",
    licenseFeatCloudSync: "クラウド同期・複数端末での続き再生",
    licenseFeatUpdates: "定期アップデートと新機能が含まれます",
    licenseFeatFriends: "フレンド機能・おすすめ作品シェア",
    licenseBonusNote:
      "キーはWindows・Android・Android TV・PS5対応（LG・Samsung・Fire Stick近日対応）。",
    vipGateBadge: "VIPアクセス",
    vipGateDesc: "ライセンスを有効化してVIPパスを表示。",
    vipGateBtn: "ライセンスを有効化",
    vipGateFreeMonthBadge: "VIPパスカタログ",
    vipGateFreeMonthDesc: "ApazPlayerアプリ無料体験（+7日・コンテンツ不含）を延長してVIPパスを表示します。",
    vipGateFreeMonthBtn: "アプリ無料体験を延長（+7日）",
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
    licensePromoBanner: "首发特惠截止至 1 月 3 日",
    licensesSub: (mac) =>
      `一次性买断，立即解锁此设备 (${mac}) 的播放器，无自动续费。`,
    license1yTitle: "1 年许可证",
    license1yBadge: "2 台设备",
    license1yPromo: "",
    license1yDesc: (mac) =>
      `12 个月有效 · MAC: ${mac}`,
    license1yBtn: "激活 1 年 — 5.99 €",
    license1yFeatDevices: "包含 2 台设备（当前设备 + 1 个免费密钥）",
    license1yFeatPlaylists: "最多 3 个播放列表 + 本地添加（隐私模式）",
    license1yFeatCatalog: "7/7 优先支持",
    licenseLifetimeTitle: "终身许可证",
    licenseLifetimeBadge: "推荐",
    licenseLifetimePromo: "",
    licenseLifetimeGift: "赠送 1 个月 VIP 通行证",
    licenseLifetimeGiftPerk: "包含：免费赠送 1 个月 VIP 通行证",
    licenseLifetimeDesc: (mac) =>
      `永久有效 · 无需续费`,
    licenseLifetimeBtn: "激活终身 — 9.99 €",
    licenseLifetimeFeatDevices: "包含 3 台设备（当前设备 + 2 个免费密钥）",
    licenseLifetimeFeatPlaylists: "最多 10 个播放列表 + 本地添加（隐私模式）",
    licenseLifetimeFeatCatalog: "7/7 优先支持",
    licenseFeatCloudSync: "云端同步与多设备断点续播",
    licenseFeatUpdates: "包含定期更新与新功能",
    licenseFeatFriends: "好友空间与影片推荐分享",
    licenseBonusNote:
      "密钥支持 Windows、Android、Android TV、PS5（即将支持 LG、Samsung、Fire Stick）。",
    vipGateBadge: "VIP 访问",
    vipGateDesc: "激活许可证即可查看 VIP 通行证。",
    vipGateBtn: "激活许可证",
    vipGateFreeMonthBadge: "VIP 通行证目录",
    vipGateFreeMonthDesc: "先延长 ApazPlayer 应用免费试用（+7 天，不含内容）即可查看 VIP 通行证。",
    vipGateFreeMonthBtn: "延长应用试用（+7 天）",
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
    licensePromoBanner: "Стартовая скидка до 3 янв.",
    licensesSub: (mac) =>
      `Мгновенно разблокируйте плеер на этом устройстве (${mac}) разовым платежом без автопродления.`,
    license1yTitle: "Лицензия на 1 год",
    license1yBadge: "2 устройства",
    license1yPromo: "",
    license1yDesc: (mac) =>
      `Активен 12 месяцев · MAC: ${mac}.`,
    license1yBtn: "Активировать на 1 год — 5,99 €",
    license1yFeatDevices: "2 устройства включено (это устройство + 1 бесплатный ключ)",
    license1yFeatPlaylists: "До 3 плейлистов + локальное добавление (приватный режим)",
    license1yFeatCatalog: "Приоритетная поддержка 7/7",
    licenseLifetimeTitle: "Пожизненная лицензия",
    licenseLifetimeBadge: "Рекомендуем",
    licenseLifetimePromo: "",
    licenseLifetimeGift: "1 месяц VIP-пасса в подарок",
    licenseLifetimeGiftPerk: "Включено: 1 месяц VIP-пасса бесплатно",
    licenseLifetimeDesc: (mac) =>
      `Активен навсегда · Без продлений.`,
    licenseLifetimeBtn: "Активировать навсегда — 9,99 €",
    licenseLifetimeFeatDevices: "3 устройства включено (это устройство + 2 бесплатных ключа)",
    licenseLifetimeFeatPlaylists: "До 10 плейлистов + локальное добавление (приватный режим)",
    licenseLifetimeFeatCatalog: "Приоритетная поддержка 7/7",
    licenseFeatCloudSync: "Облачная синхронизация и продолжение на любом экране",
    licenseFeatUpdates: "Регулярные обновления и новые функции включены",
    licenseFeatFriends: "Раздел «Друзья» и обмен рекомендациями",
    licenseBonusNote:
      "Ключи для Windows, Android, Android TV и PS5 (скоро LG, Samsung, Fire Stick).",
    vipGateBadge: "ДОСТУП VIP",
    vipGateDesc: "Активируйте лицензию, чтобы открыть VIP-пропуска.",
    vipGateBtn: "Активировать лицензию",
    vipGateFreeMonthBadge: "КАТАЛОГ VIP-ПРОПУСКОВ",
    vipGateFreeMonthDesc: "Продлите пробу приложения ApazPlayer (+7 дн. бесплатно, без контента), чтобы открыть VIP-пропуска.",
    vipGateFreeMonthBtn: "Продлить пробу приложения (+7 дн.)",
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
  de: {
    heroBoutiqueBtn: "VIP Pass ↓",
    heroActivateBtn: "Aktiviere meine Lizenz ↓",
    copyMemberCodeTitle: "Mitgliedscode kopieren",
    closeAria: "Schließen",
    trialDaysLeft: (d) => `${d} Tage übrig`,
    licensesHeading: "ApazPlayer Lizenzen",
    licensesBadge: "Sofortige automatische Aktivierung",
    licensePromoBanner: "Einführungsangebot bis 3. Januar",
    licensesSub: (mac) =>
      `Entsperre den Player sofort auf diesem Gerät (${mac}) mit einer einmaligen Zahlung und ohne automatische Verlängerung.`,
    license1yTitle: "1-Jahres-Lizenz",
    license1yBadge: "2 Geräte",
    license1yPromo: "",
    license1yDesc: (mac) =>
      `12 Monate aktiv · MAC: ${mac}.`,
    license1yBtn: "Aktiviere 1 Jahr — 5,99 €",
    license1yFeatDevices: "2 Geräte inklusive (dieses Gerät + 1 Gratis-Schlüssel)",
    license1yFeatPlaylists: "Bis zu 3 Playlists + lokal hinzufügen (Privatmodus)",
    license1yFeatCatalog: "Prioritäts-Support 7/7",
    licenseLifetimeTitle: "Lebenslange Lizenz",
    licenseLifetimeBadge: "Empfohlen",
    licenseLifetimePromo: "",
    licenseLifetimeGift: "1 Monat VIP-Pass gratis",
    licenseLifetimeGiftPerk: "Inklusive: 1 Monat VIP-Pass gratis",
    licenseLifetimeDesc: (mac) =>
      `Lebenslang aktiv · Ohne Verlängerung.`,
    licenseLifetimeBtn: "Aktiviere lebenslang — 9,99 €",
    licenseLifetimeFeatDevices: "3 Geräte inklusive (dieses Gerät + 2 Gratis-Schlüssel)",
    licenseLifetimeFeatPlaylists: "Bis zu 10 Playlists + lokal hinzufügen (Privatmodus)",
    licenseLifetimeFeatCatalog: "Prioritäts-Support 7/7",
    licenseFeatCloudSync: "Cloud-Sync & geräteübergreifendes Weiterspielen",
    licenseFeatUpdates: "Regelmäßige Updates & neue Funktionen inklusive",
    licenseFeatFriends: "Freundebereich & Empfehlungen teilen",
    licenseBonusNote:
      "Schlüssel für Windows, Android, Android TV und PS5 (bald LG, Samsung, Fire Stick).",
    vipGateBadge: "VIP-ZUGANG",
    vipGateDesc: "Aktiviere eine Lizenz für die VIP-Pässe.",
    vipGateBtn: "Lizenz aktivieren",
    vipGateFreeMonthBadge: "VIP-PASS-KATALOG",
    vipGateFreeMonthDesc: "Verlängere zuerst deinen ApazPlayer-App-Test (+7 Tage gratis, ohne Inhalte), um die VIP-Pässe zu sehen.",
    vipGateFreeMonthBtn: "App-Test verlengen (+14 T.)",
    oneTimePayment: "einmalige Zahlung",
    redirecting: "Weiterleitung…",
    boutiqueHeading: "Benutzerhilfe",
    boutiqueBadge: "Vor der Erfassung mit unserem Team bestätigt",
    boutiqueSub:
      "Dedizierter technischer Support (3, 6 oder 12 Monate).",
    boutiqueCartBtn: (n) => `Warenkorb (${n})`,
    vouchersHeading: (n) => `Deine Unterstützungsreferenzen (${n})`,
    vouchersSub:
      "Bewahre diese Referenz für eine direkte Nachverfolgung deiner Unterstützung mit unserem Team auf.",
    voucherRedeemed: "Unterstützung aktiv",
    voucherPending: "Aktive Anfrage · Teamverfolgung läuft",
    copyBtn: "Kopieren",
    copiedBtn: "Kopiert ✓",
    inCartAddOne: (qty) => `Im Warenkorb (${qty}) · +1`,
    addToCartPrice: (price) => `In den Warenkorb — ${price}`,
    viewBoutiqueCart: "Warenkorb anzeigen →",
    errCheckout: "Zahlung konnte nicht gestartet werden.",
    errNetwork: "Netzwerkfehler. Bitte versuche es erneut.",
    errSendMsg: "Fehler beim Senden der Nachricht.",
    errSendReply: "Antwort konnte nicht gesendet werden.",
    loading: "Laden…"
  },
  it: {
    heroBoutiqueBtn: "Pass VIP ↓",
    heroActivateBtn: "Attiva la mia licenza ↓",
    copyMemberCodeTitle: "Copia Codice Membro",
    closeAria: "Chiudi",
    trialDaysLeft: (d) => `${d} giorni rimasti`,
    licensesHeading: "Licenze ApazPlayer",
    licensesBadge: "Attivazione automatica istantanea",
    licensePromoBanner: "Offerta di lancio fino al 3 gennaio",
    licensesSub: (mac) =>
      `Sblocca il lettore immediatamente su questo dispositivo (${mac}) con un pagamento una tantum e senza rinnovo automatico.`,
    license1yTitle: "Licenza di 1 anno",
    license1yBadge: "2 dispositivos",
    license1yPromo: "",
    license1yDesc: (mac) =>
      `Attivo 12 mesi · MAC: ${mac}.`,
    license1yBtn: "Attiva 1 anno — 5,99 €",
    license1yFeatDevices: "2 dispositivi inclusi (questo dispositivo + 1 chiave omaggio)",
    license1yFeatPlaylists: "Fino a 3 playlist + aggiunta locale (Modalità Privata)",
    license1yFeatCatalog: "Supporto prioritario 7/7",
    licenseLifetimeTitle: "Licenza a vita",
    licenseLifetimeBadge: "Consigliata",
    licenseLifetimePromo: "",
    licenseLifetimeGift: "1 mese Pass VIP omaggio",
    licenseLifetimeGiftPerk: "Incluso: 1 mese di Pass VIP in omaggio",
    licenseLifetimeDesc: (mac) =>
      `Attivo a vita · Senza rinnovo.`,
    licenseLifetimeBtn: "Attiva a vita — 9,99 €",
    licenseLifetimeFeatDevices: "3 dispositivi inclusi (questo dispositivo + 2 chiavi omaggio)",
    licenseLifetimeFeatPlaylists: "Fino a 10 playlist + aggiunta locale (Modalità Privata)",
    licenseLifetimeFeatCatalog: "Supporto prioritario 7/7",
    licenseFeatCloudSync: "Sincronizzazione cloud e ripresa multi-schermo",
    licenseFeatUpdates: "Aggiornamenti regolari e novità inclusi",
    licenseFeatFriends: "Spazio Amici e condivisione consigli",
    licenseBonusNote:
      "Chiavi per Windows, Android, Android TV e PS5 (presto LG, Samsung, Fire Stick).",
    vipGateBadge: "ACCESSO VIP",
    vipGateDesc: "Attiva una Licenza per vedere i Pass VIP.",
    vipGateBtn: "Attiva Licenza",
    vipGateFreeMonthBadge: "CATALOGO PASS VIP",
    vipGateFreeMonthDesc: "Estendi la prova dell'app ApazPlayer (+7 giorni gratis, senza contenuti inclusi) per vedere i Pass VIP.",
    vipGateFreeMonthBtn: "Estendi prova app (+14 gg)",
    oneTimePayment: "pagamento una tantum",
    redirecting: "Reindirizzamento…",
    boutiqueHeading: "Assistenza Utente",
    boutiqueBadge: "Confermata con il nostro team prima della cattura",
    boutiqueSub:
      "Supporto tecnico dedicato (3, 6 o 12 mesi).",
    boutiqueCartBtn: (n) => `Carrello (${n})`,
    vouchersHeading: (n) => `Le tue Riferimenti di Assistenza (${n})`,
    vouchersSub:
      "Conserva questo riferimento per un follow-up diretto con il nostro team.",
    voucherRedeemed: "Assistenza attiva",
    voucherPending: "Richiesta attiva · Follow-up del team in corso",
    copyBtn: "Copia",
    copiedBtn: "Copiato ✓",
    inCartAddOne: (qty) => `Nel carrello (${qty}) · +1`,
    addToCartPrice: (price) => `Aggiungi al carrello — ${price}`,
    viewBoutiqueCart: "Visualizza Carrello →",
    errCheckout: "Impossibile avviare il pagamento.",
    errNetwork: "Errore di rete. Riprova.",
    errSendMsg: "Errore durante l'invio del messaggio.",
    errSendReply: "Impossibile inviare la risposta.",
    loading: "Caricamento…"
  },
  nl: {
    heroBoutiqueBtn: "VIP Pas ↓",
    heroActivateBtn: "Activeer mijn licentie ↓",
    copyMemberCodeTitle: "Kopieer Lidcode",
    closeAria: "Sluiten",
    trialDaysLeft: (d) => `${d}d over`,
    licensesHeading: "ApazPlayer Licenties",
    licensesBadge: "Directe automatische activatie",
    licensePromoBanner: "Lancering aanbieding tot 3 jan.",
    licensesSub: (mac) =>
      `Ontgrendel de speler onmiddellijk op dit apparaat (${mac}) met een eenmalige betaling en zonder automatische verlenging.`,
    license1yTitle: "1-Jaar Licentie",
    license1yBadge: "2 apparaten",
    license1yPromo: "",
    license1yDesc: (mac) =>
      `12 maanden actief · MAC: ${mac}.`,
    license1yBtn: "Activeer 1 Jaar — 5,99 €",
    license1yFeatDevices: "2 apparaten inbegrepen (dit apparaat + 1 gratis sleutel)",
    license1yFeatPlaylists: "Tot 3 afspeellijsten + lokaal toevoegen (Privémodus)",
    license1yFeatCatalog: "Prioritaire 7/7 ondersteuning",
    licenseLifetimeTitle: "Levenslange Licentie",
    licenseLifetimeBadge: "Aanbevolen",
    licenseLifetimePromo: "",
    licenseLifetimeGift: "1 maand VIP-pas cadeau",
    licenseLifetimeGiftPerk: "Inbegrepen: 1 maand VIP-pas gratis",
    licenseLifetimeDesc: (mac) =>
      `Levenslang actief · Zonder verlenging.`,
    licenseLifetimeBtn: "Activeer Levenslang — 9,99 €",
    licenseLifetimeFeatDevices: "3 apparaten inbegrepen (dit apparaat + 2 gratis sleutels)",
    licenseLifetimeFeatPlaylists: "Tot 10 afspeellijsten + lokaal toevoegen (Privémodus)",
    licenseLifetimeFeatCatalog: "Prioritaire 7/7 ondersteuning",
    licenseFeatCloudSync: "Cloudsync & verderkijken op elk apparaat",
    licenseFeatUpdates: "Regelmatige updates & nieuwe functies inbegrepen",
    licenseFeatFriends: "Vriendenruimte & aanbevelingen delen",
    licenseBonusNote:
      "Sleutels voor Windows, Android, Android TV en PS5 (binnenkort LG, Samsung, Fire Stick).",
    vipGateBadge: "VIP-TOEGANG",
    vipGateDesc: "Activeer een Licentie om de VIP-passen te zien.",
    vipGateBtn: "Licentie activeren",
    vipGateFreeMonthBadge: "VIP-PASSENCATALOGUS",
    vipGateFreeMonthDesc: "Verleng eerst je ApazPlayer app-proef (+7 dagen gratis, zonder inhoud) om de VIP-passen te zien.",
    vipGateFreeMonthBtn: "App-proef verlengen (+14 dgn)",
    oneTimePayment: "eenmalige betaling",
    redirecting: "Doorverwijzen…",
    boutiqueHeading: "Gebruikershulp",
    boutiqueBadge: "Bevestigd met ons team voor de registratie",
    boutiqueSub:
      "Toegewijde technische ondersteuning (3, 6 of 12 maanden).",
    boutiqueCartBtn: (n) => `Winkelwagentje (${n})`,
    vouchersHeading: (n) => `Jouw Hulp Referenties (${n})`,
    vouchersSub:
      "Bewaar deze referentie voor directe opvolging van jouw hulp met ons team.",
    voucherRedeemed: "Hulp actief",
    voucherPending: "Actief verzoek · Team opvolging in uitvoering",
    copyBtn: "Kopiëren",
    copiedBtn: "Gekopieerd ✓",
    inCartAddOne: (qty) => `In winkelwagentje (${qty}) · +1`,
    addToCartPrice: (price) => `Voeg toe aan winkelwagentje — ${price}`,
    viewBoutiqueCart: "Bekijk Winkelwagentje →",
    errCheckout: "Kan de betaling niet starten.",
    errNetwork: "Netwerkfout. Probeer het opnieuw.",
    errSendMsg: "Fout bij het verzenden van het bericht.",
    errSendReply: "Kan het antwoord niet verzenden.",
    loading: "Laden…"
  },
  pl: {
    heroBoutiqueBtn: "VIP Pass ↓",
    heroActivateBtn: "Aktywuj moją licencję ↓",
    copyMemberCodeTitle: "Kopiuj kod członkowski",
    closeAria: "Zamknij",
    trialDaysLeft: (d) => `${d} dni zostało`,
    licensesHeading: "Licencje ApazPlayer",
    licensesBadge: "Natychmiastowa automatyczna aktywacja",
    licensePromoBanner: "Oferta specjalna do 3 stycznia",
    licensesSub: (mac) => `Odblokuj odtwarzacz natychmiast na tym urządzeniu (${mac}) jednorazową płatnością bez automatycznego odnawiania.`,
    license1yTitle: "Licencja 1 rok",
    license1yBadge: "2 urządzenia",
    license1yPromo: "",
    license1yDesc: (mac) => `Aktywna przez 12 miesięcy · MAC: ${mac}.`,
    license1yBtn: "Aktywuj 1 rok — 5,99 €",
    license1yFeatDevices: "2 urządzenia w zestawie (to urządzenie + 1 darmowy klucz)",
    license1yFeatPlaylists: "Do 3 list + dodawanie lokalne (tryb prywatny)",
    license1yFeatCatalog: "Priorytetowe wsparcie 7/7",
    licenseLifetimeTitle: "Licencja dożywotnia",
    licenseLifetimeBadge: "Polecana",
    licenseLifetimePromo: "",
    licenseLifetimeGift: "1 miesiąc VIP Pass gratis",
    licenseLifetimeGiftPerk: "W zestawie: 1 miesiąc VIP Pass gratis",
    licenseLifetimeDesc: () => `Aktywna na zawsze · Bez odnowień.`,
    licenseLifetimeBtn: "Aktywuj dożywotnią — 9,99 €",
    licenseLifetimeFeatDevices: "3 urządzenia w zestawie (to urządzenie + 2 darmowe klucze)",
    licenseLifetimeFeatPlaylists: "Do 10 list + dodawanie lokalne (tryb prywatny)",
    licenseLifetimeFeatCatalog: "Priorytetowe wsparcie 7/7",
    licenseFeatCloudSync: "Synchronizacja w chmurze i wznawianie na każdym urządzeniu",
    licenseFeatUpdates: "Regularne aktualizacje i nowe funkcje w cenie",
    licenseFeatFriends: "Strefa Znajomych i polecanie tytułów",
    licenseBonusNote: "Klucze działają na Windows, Android, Android TV i PS5 (wkrótce LG, Samsung, Fire Stick).",
    vipGateBadge: "DOSTĘP VIP",
    vipGateDesc: "Aktywuj licencję, aby zobaczyć pakiety VIP Pass.",
    vipGateBtn: "Aktywuj licencję",
    vipGateFreeMonthBadge: "KATALOG VIP PASS",
    vipGateFreeMonthDesc: "Przedłuż test aplikacji ApazPlayer (+7 dni gratis, bez treści), aby zobaczyć pakiety VIP Pass.",
    vipGateFreeMonthBtn: "Przedłuż test aplikacji (+7 dni)",
    oneTimePayment: "płatność jednorazowa",
    redirecting: "Przekierowanie…",
    boutiqueHeading: "Pomoc techniczna",
    boutiqueBadge: "Potwierdzone z zespołem przed rejestracją",
    boutiqueSub: "Dedykowane wsparcie techniczne (3, 6 lub 12 miesięcy).",
    boutiqueCartBtn: (n) => `Koszyk (${n})`,
    vouchersHeading: (n) => `Twoje numery referencyjne (${n})`,
    vouchersSub: "Zachowaj ten numer do bezpośredniego kontaktu z naszym zespołem.",
    voucherRedeemed: "Pomoc aktywna",
    voucherPending: "Aktywne zgłoszenie · W trakcie realizacji",
    copyBtn: "Kopiuj",
    copiedBtn: "Skopiowano ✓",
    inCartAddOne: (qty) => `W koszyku (${qty}) · +1`,
    addToCartPrice: (price) => `Dodaj do koszyka — ${price}`,
    viewBoutiqueCart: "Zobacz koszyk →",
    errCheckout: "Nie udało się rozpocząć płatności.",
    errNetwork: "Błąd sieci. Spróbuj ponownie.",
    errSendMsg: "Błąd podczas wysyłania wiadomości.",
    errSendReply: "Nie udało się wysłać odpowiedzi.",
    loading: "Ładowanie…"
  },
  tr: {
    heroBoutiqueBtn: "VIP Pass ↓",
    heroActivateBtn: "Lisansımı etkinleştir ↓",
    copyMemberCodeTitle: "Üye kodunu kopyala",
    closeAria: "Kapat",
    trialDaysLeft: (d) => `${d} gün kaldı`,
    licensesHeading: "ApazPlayer Lisansları",
    licensesBadge: "Anında otomatik aktivasyon",
    licensePromoBanner: "3 Ocak'a kadar özel teklif",
    licensesSub: (mac) => `Otomatik yenileme olmadan tek seferlik ödeme ile bu cihazda (${mac}) oynatıcının kilidini hemen açın.`,
    license1yTitle: "1 Yıllık Lisans",
    license1yBadge: "2 cihaz",
    license1yPromo: "",
    license1yDesc: (mac) => `12 ay aktif · MAC: ${mac}.`,
    license1yBtn: "1 Yıl Etkinleştir — 5,99 €",
    license1yFeatDevices: "2 cihaz dahil (bu cihaz + 1 ücretsiz anahtar)",
    license1yFeatPlaylists: "3 listeye kadar + yerel ekleme (Özel mod)",
    license1yFeatCatalog: "Öncelikli 7/7 destek",
    licenseLifetimeTitle: "Ömür Boyu Lisans",
    licenseLifetimeBadge: "Önerilen",
    licenseLifetimePromo: "",
    licenseLifetimeGift: "1 ay VIP Pass hediye",
    licenseLifetimeGiftPerk: "Dahil: 1 ay ücretsiz VIP Pass",
    licenseLifetimeDesc: () => `Ömür boyu aktif · Yenileme yok.`,
    licenseLifetimeBtn: "Ömür Boyu Etkinleştir — 9,99 €",
    licenseLifetimeFeatDevices: "3 cihaz dahil (bu cihaz + 2 ücretsiz anahtar)",
    licenseLifetimeFeatPlaylists: "10 listeye kadar + yerel ekleme (Özel mod)",
    licenseLifetimeFeatCatalog: "Öncelikli 7/7 destek",
    licenseFeatCloudSync: "Bulut eşitleme ve her cihazda kaldığın yerden devam",
    licenseFeatUpdates: "Düzenli güncellemeler ve yeni özellikler dahil",
    licenseFeatFriends: "Arkadaşlar alanı ve öneri paylaşımı",
    licenseBonusNote: "Anahtarlar Windows, Android, Android TV ve PS5'te geçerlidir (yakında LG, Samsung, Fire Stick).",
    vipGateBadge: "VIP ERİŞİMİ",
    vipGateDesc: "VIP Pass'ları görmek için bir lisans etkinleştirin.",
    vipGateBtn: "Lisans etkinleştir",
    vipGateFreeMonthBadge: "VIP PASS KATALOĞU",
    vipGateFreeMonthDesc: "VIP Pass kataloğunu görmek için önce ApazPlayer uygulama denemenizi uzatın (+7 gün ücretsiz, içerik dahil değil).",
    vipGateFreeMonthBtn: "Uygulama denemesini uzat (+7 gün)",
    oneTimePayment: "tek seferlik ödeme",
    redirecting: "Yönlendiriliyor…",
    boutiqueHeading: "Kullanıcı desteği",
    boutiqueBadge: "Kayıt öncesi ekibimizle onaylanır",
    boutiqueSub: "Özel teknik destek (3, 6 veya 12 ay).",
    boutiqueCartBtn: (n) => `Sepet (${n})`,
    vouchersHeading: (n) => `Destek referanslarınız (${n})`,
    vouchersSub: "Ekibimizle doğrudan takip için bu referansı saklayın.",
    voucherRedeemed: "Destek aktif",
    voucherPending: "Aktif talep · Ekip takibi sürüyor",
    copyBtn: "Kopyala",
    copiedBtn: "Kopyalandı ✓",
    inCartAddOne: (qty) => `Sepette (${qty}) · +1`,
    addToCartPrice: (price) => `Sepete ekle — ${price}`,
    viewBoutiqueCart: "Sepeti gör →",
    errCheckout: "Ödeme başlatılamadı.",
    errNetwork: "Ağ hatası. Lütfen tekrar deneyin.",
    errSendMsg: "Mesaj gönderilirken hata oluştu.",
    errSendReply: "Yanıt gönderilemedi.",
    loading: "Yükleniyor…"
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
  de: {
    title: "Verknüpfe dein Gerät",
    subtitle: "Gib den Mitgliedscode ein, der in den Einstellungen deiner ApazPlayer-App angezeigt wird.",
    placeholder: "APZ-XXXXXX",
    btn: "Verbinden",
    loading: "Verbindet…",
    hint: "ApazPlayer → Einstellungen → Mitgliederbereich",
    errInvalid: "Ungültiger oder unbekannter Mitgliedscode.",
    errNetwork: "Netzwerkfehler. Bitte versuche es erneut.",
  },
  it: {
    title: "Collega il tuo dispositivo",
    subtitle: "Inserisci il Codice Membro visualizzato nelle impostazioni della tua app ApazPlayer.",
    placeholder: "APZ-XXXXXX",
    btn: "Collegare",
    loading: "Collegando…",
    hint: "ApazPlayer → Impostazioni → Area Membri",
    errInvalid: "Codice membro non valido o sconosciuto.",
    errNetwork: "Errore di rete. Riprova.",
  },
  nl: {
    title: "Koppel je apparaat",
    subtitle: "Voer de lidcode in die in de instellingen van je ApazPlayer-app wordt weergegeven.",
    placeholder: "APZ-XXXXXX",
    btn: "Verbinden",
    loading: "Verbinden…",
    hint: "ApazPlayer → Instellingen → Ledengebied",
    errInvalid: "Ongeldige of onbekende lidcode.",
    errNetwork: "Netwerkfout. Probeer het opnieuw.",
  },
  pl: {
    title: "Połącz swoje urządzenie",
    subtitle: "Wpisz kod członkowski widoczny w ustawieniach aplikacji ApazPlayer.",
    placeholder: "APZ-XXXXXX",
    btn: "Połącz",
    loading: "Łączenie…",
    hint: "ApazPlayer → Ustawienia → Strefa Członkowska",
    errInvalid: "Nieprawidłowy lub nieznany kod członkowski.",
    errNetwork: "Błąd sieci. Spróbuj ponownie.",
  },
  tr: {
    title: "Cihazınızı bağlayın",
    subtitle: "ApazPlayer uygulamanızın ayarlarında gösterilen üye kodunu girin.",
    placeholder: "APZ-XXXXXX",
    btn: "Bağlan",
    loading: "Bağlanıyor…",
    hint: "ApazPlayer → Ayarlar → Üye Alanı",
    errInvalid: "Geçersiz veya bilinmeyen üye kodu.",
    errNetwork: "Ağ hatası. Lütfen tekrar deneyin.",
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
  de: {
    aria: "Stelle eine Frage zu diesem Angebot",
    subject: (label, price) => `Frage — ${label} (${price})`,
    body: (label) => `Hallo, ich hätte gerne mehr Informationen über das ${label}.`,
  },
  it: {
    aria: "Fai una domanda su questa offerta",
    subject: (label, price) => `Domanda — ${label} (${price})`,
    body: (label) => `Ciao, vorrei avere maggiori informazioni sul ${label}.`,
  },
  nl: {
    aria: "Stel een vraag over deze aanbieding",
    subject: (label, price) => `Vraag — ${label} (${price})`,
    body: (label) => `Hallo, ik zou graag meer informatie willen over de ${label}.`,
  },
  pl: {
    aria: "Zadaj pytanie o tę ofertę",
    subject: (label, price) => `Pytanie — ${label} (${price})`,
    body: (label) => `Cześć, chciałbym uzyskać więcej informacji o ${label}.`,
  },
  tr: {
    aria: "Bu teklif hakkında soru sor",
    subject: (label, price) => `Soru — ${label} (${price})`,
    body: (label) => `Merhaba, ${label} hakkında daha fazla bilgi almak istiyorum.`,
  },
};

const PASS_CATALOGUE_COPY: Record<
  PanelLang,
  {
    cardAria: string;
    cardBadge: string;
    bannerTitle: string;
    bannerSub: string;
    bannerBtn: string;
  }
> = {
  fr: {
    cardAria: "Voir le catalogue Pass VIP",
    cardBadge: "Catalogue",
    bannerTitle: "Catalogue Pass VIP",
    bannerSub: "Consultez le détail complet de nos offres et commandez directement en 1 clic.",
    bannerBtn: "Voir le catalogue",
  },
  en: {
    cardAria: "View VIP Pass catalogue",
    cardBadge: "Catalogue",
    bannerTitle: "VIP Pass Catalogue",
    bannerSub: "Browse all offer details in your language and order directly in 1 click.",
    bannerBtn: "View catalogue",
  },
  es: {
    cardAria: "Ver el catálogo Pase VIP",
    cardBadge: "Catálogo",
    bannerTitle: "Catálogo Pase VIP",
    bannerSub: "Consulta todos los detalles de nuestras ofertas y haz tu pedido en 1 clic.",
    bannerBtn: "Ver catálogo",
  },
  pt: {
    cardAria: "Ver o catálogo Passe VIP",
    cardBadge: "Catálogo",
    bannerTitle: "Catálogo Passe VIP",
    bannerSub: "Veja todos os detalhes das nossas ofertas e faça seu pedido em 1 clique.",
    bannerBtn: "Ver catálogo",
  },
  ar: {
    cardAria: "عرض كتالوج باقة VIP",
    cardBadge: "الكتالوج",
    bannerTitle: "كتالوج باقة VIP",
    bannerSub: "تصفح تفاصيل عروضنا الكاملة واطلب مباشرة بنقرة واحدة.",
    bannerBtn: "عرض الكتالوج",
  },
  ja: {
    cardAria: "VIPパス カタログを見る",
    cardBadge: "カタログ",
    bannerTitle: "VIPパス カタログ",
    bannerSub: "プランの詳細をご覧いただき、そのまま1クリックでご注文いただけます。",
    bannerBtn: "カタログを見る",
  },
  zh: {
    cardAria: "查看 VIP 通行证目录",
    cardBadge: "目录",
    bannerTitle: "VIP 通行证目录",
    bannerSub: "浏览完整方案详情，无需返回即可一键下单。",
    bannerBtn: "查看目录",
  },
  ru: {
    cardAria: "Открыть каталог VIP-пропуска",
    cardBadge: "Каталог",
    bannerTitle: "Каталог VIP-пропуска",
    bannerSub: "Ознакомьтесь с подробностями тарифов и оформите заказ в 1 клик.",
    bannerBtn: "Открыть каталог",
  },
  de: {
    cardAria: "VIP-Pass-Katalog anzeigen",
    cardBadge: "Katalog",
    bannerTitle: "VIP-Pass-Katalog",
    bannerSub: "Durchstöbere alle Angebotsdetails in deiner Sprache und bestelle direkt mit einem Klick.",
    bannerBtn: "Katalog anzeigen",
  },
  it: {
    cardAria: "Visualizza il catalogo Pass VIP",
    cardBadge: "Catalogo",
    bannerTitle: "Catalogo Pass VIP",
    bannerSub: "Esplora tutti i dettagli delle offerte nella tua lingua e ordina direttamente con un clic.",
    bannerBtn: "Visualizza catalogo",
  },
  nl: {
    cardAria: "Bekijk VIP-Pas catalogus",
    cardBadge: "Catalogus",
    bannerTitle: "VIP-Pas Catalogus",
    bannerSub: "Blader door alle details van aanbiedingen in jouw taal en bestel direct met één klik.",
    bannerBtn: "Bekijk catalogus",
  },
  pl: {
    cardAria: "Zobacz katalog VIP Pass",
    cardBadge: "Katalog",
    bannerTitle: "Katalog VIP Pass",
    bannerSub: "Przeglądaj wszystkie szczegóły ofert w swoim języku i zamów jednym kliknięciem.",
    bannerBtn: "Zobacz katalog",
  },
  tr: {
    cardAria: "VIP Pass kataloğunu gör",
    cardBadge: "Katalog",
    bannerTitle: "VIP Pass Kataloğu",
    bannerSub: "Tüm teklif detaylarını kendi dilinizde inceleyin ve tek tıkla sipariş verin.",
    bannerBtn: "Kataloğu gör",
  },
};

const REFUND_GUARANTEE_COPY: Record<
  PanelLang,
  {
    badge: string;
    title: string;
    desc: string;
    btn: string;
    msgSubject: string;
    msgBody: string;
  }
> = {
  fr: {
    badge: "Garantie 14 jours · Droit de rétractation",
    title: "Garantie sérénité & Remboursement",
    desc: "Un souci avec votre activation ou l'offre ne vous convient pas ? Vous disposez de 14 jours pour demander un remboursement directement dans votre messagerie — réponse rapide 7j/7.",
    btn: "Demander un remboursement",
    msgSubject: "Demande de remboursement (Garantie 14 jours)",
    msgBody:
      "Bonjour,\n\nJe souhaite effectuer une demande de remboursement (garantie 14 jours) concernant ma commande.\n\nMotif / précision : ",
  },
  en: {
    badge: "14-Day Guarantee · Right of Withdrawal",
    title: "Peace-of-Mind Guarantee & Refunds",
    desc: "Having an issue with your activation or not satisfied with your plan? You have 14 days to request a refund directly via your messaging tab — fast 7/7 response.",
    btn: "Request a refund",
    msgSubject: "Refund request (14-day guarantee)",
    msgBody:
      "Hello,\n\nI would like to request a refund (14-day guarantee) regarding my order.\n\nReason / details: ",
  },
  es: {
    badge: "Garantía 14 días · Derecho de desistimiento",
    title: "Garantía de tranquilidad y Reembolso",
    desc: "¿Algún problema con tu activación o la oferta no te convence? Dispones de 14 días para solicitar un reembolso directamente desde tu mensajería — respuesta rápida 7/7.",
    btn: "Solicitar un reembolso",
    msgSubject: "Solicitud de reembolso (Garantía 14 días)",
    msgBody:
      "Hola,\n\nDeseo solicitar un reembolso (garantía de 14 días) respecto a mi pedido.\n\nMotivo / detalle: ",
  },
  pt: {
    badge: "Garantia 14 dias · Direito de arrependimento",
    title: "Garantia de tranquilidade e Reembolso",
    desc: "Algum problema com a sua ativação ou a oferta não atendeu às expectativas? Você tem 14 dias para solicitar reembolso diretamente pelas mensagens — resposta rápida 7/7.",
    btn: "Solicitar reembolso",
    msgSubject: "Solicitação de reembolso (Garantia 14 dias)",
    msgBody:
      "Olá,\n\nGostaria de solicitar um reembolso (garantia de 14 dias) referente ao meu pedido.\n\nMotivo / detalhe: ",
  },
  ar: {
    badge: "ضمان 14 يوماً · حق الاسترداد",
    title: "ضمان راحة البال واسترداد المبلغ",
    desc: "هل واجهت مشكلة في التفعيل أو لم يناسبك العرض؟ لديك 14 يوماً لطلب استرداد المبلغ مباشرة عبر الرسائل — رد سريع طوال الأسبوع 7/7.",
    btn: "طلب استرداد المبلغ",
    msgSubject: "طلب استرداد المبلغ (ضمان 14 يوماً)",
    msgBody:
      "مرحباً،\n\nأرغب في تقديم طلب استرداد المبلغ (ضمن ضمان 14 يوماً) بخصوص طلبي.\n\nالسبب / التفاصيل: ",
  },
  ja: {
    badge: "14日間返金保証",
    title: "安心の14日間返金保証",
    desc: "アクティベーションに問題がある場合やご満足いただけない場合、14日以内であればメッセージから直接返金を申請いただけます（年中無休・迅速対応）。",
    btn: "返金を申請する",
    msgSubject: "返金申請（14日間保証）",
    msgBody:
      "こんにちは。\n\nご注文について14日間返金保証の申請を希望します。\n\n理由・詳細：",
  },
  zh: {
    badge: "14 天退款保障",
    title: "无忧保障与退款申请",
    desc: "如果激活遇到问题或方案不符合您的预期，您可在 14 天内直接通过站内消息申请退款 — 7×24 小时快速响应。",
    btn: "申请退款",
    msgSubject: "退款申请（14 天保障）",
    msgBody:
      "您好，\n\n我希望就我的订单申请退款（14 天退款保障）。\n\n原因 / 说明：",
  },
  ru: {
    badge: "Гарантия 14 дней · Право на возврат",
    title: "Гарантия спокойствия и Возврат",
    desc: "Возникли сложности с активацией или тариф не подошёл? В течение 14 дней вы можете запросить возврат средств напрямую в сообщениях — быстрый ответ 7/7.",
    btn: "Запросить возврат",
    msgSubject: "Запрос на возврат средств (Гарантия 14 дней)",
    msgBody:
      "Здравствуйте!\n\nЯ хотел(а) бы запросить возврат средств (гарантия 14 дней) по моему заказу.\n\nПричина / комментарий: ",
  },
  de: {
    badge: "14-Tage-Garantie · Widerrufsrecht",
    title: "Sorglos-Garantie & Rückerstattungen",
    desc: "Hast du ein Problem mit deiner Aktivierung oder bist du mit deinem Plan nicht zufrieden? Du hast 14 Tage Zeit, um direkt über deinen Nachrichtenbereich eine Rückerstattung zu beantragen — schnelle Antwort 7/7.",
    btn: "Rückerstattung anfordern",
    msgSubject: "Rückerstattungsanfrage (14-Tage-Garantie)",
    msgBody:
      "Hallo,\n\nIch möchte eine Rückerstattung (14-Tage-Garantie) für meine Bestellung anfordern.\n\nGrund / Details: ",
  },
  it: {
    badge: "Garanzia 14 giorni · Diritto di recesso",
    title: "Garanzia di tranquillità & Rimborsi",
    desc: "Hai un problema con la tua attivazione o non sei soddisfatto del tuo piano? Hai 14 giorni per richiedere un rimborso direttamente tramite la tua area messaggi — risposta rapida 7/7.",
    btn: "Richiedi un rimborso",
    msgSubject: "Richiesta di rimborso (garanzia 14 giorni)",
    msgBody:
      "Ciao,\n\nVorrei richiedere un rimborso (garanzia 14 giorni) per il mio ordine.\n\nMotivo / dettagli: ",
  },
  nl: {
    badge: "14-Dagen Garantie · Herroepingsrecht",
    title: "Gemoedsrust Garantie & Terugbetalingen",
    desc: "Heb je een probleem met je activatie of ben je niet tevreden met je plan? Je hebt 14 dagen om rechtstreeks via je berichten tabblad een terugbetaling aan te vragen — snelle reactie 7/7.",
    btn: "Vraag een terugbetaling aan",
    msgSubject: "Terugbetalingsverzoek (14-dagen garantie)",
    msgBody:
      "Hallo,\n\nIk wil een terugbetaling aanvragen (14-dagen garantie) voor mijn bestelling.\n\nReden / details: ",
  },
  pl: {
    badge: "14-dniowa gwarancja · Prawo odstąpienia",
    title: "Gwarancja spokoju i zwroty",
    desc: "Masz problem z aktywacją lub oferta Ci nie odpowiada? Masz 14 dni, aby poprosić o zwrot bezpośrednio w wiadomościach — szybka odpowiedź 7/7.",
    btn: "Poproś o zwrot",
    msgSubject: "Prośba o zwrot (14-dniowa gwarancja)",
    msgBody:
      "Cześć,\n\nChciałbym zgłosić prośbę o zwrot środków (14-dniowa gwarancja) za moje zamówienie.\n\nPowód / szczegóły: ",
  },
  tr: {
    badge: "14 Gün Garanti · Cayma Hakkı",
    title: "Güven Garantisi ve İade",
    desc: "Aktivasyonunuzda sorun mu yaşadınız veya plan size uygun değil mi? Doğrudan mesajlardan 14 gün içinde iade talep edebilirsiniz — 7/7 hızlı yanıt.",
    btn: "İade talep et",
    msgSubject: "İade talebi (14 gün garanti)",
    msgBody:
      "Merhaba,\n\nSiparişim için 14 günlük garanti kapsamında iade talep etmek istiyorum.\n\nNeden / detaylar: ",
  },
};

export function MemberHomeTab({
  lang,
  me,
  cartItems,
  onAddToCart,
  onOpenCart,
  onOpenCatalog,
  onOpenCatalogue,
  onOpenMessages,
  onOpenActivation,
  onDeviceLinked,
  externalVoucherOpenSignal,
  hideBoutiqueSection = false,
  onlyBoutiqueSection = false,
  onInterceptBoutiqueOpen,
}: {
  lang: PanelLang;
  me: MemberMePayload | null;
  cartItems: CartEntry[];
  onAddToCart: (entry: Omit<CartEntry, "quantity">) => void;
  onOpenCart: () => void;
  onOpenCatalog?: () => void;
  onOpenCatalogue: (packCode?: PortalMultiPackCode, source?: string) => void;
  onOpenMessages: (draft?: { subject: string; body: string }) => void;
  onOpenActivation?: (voucherCode?: string) => void;
  onDeviceLinked?: () => void;
  externalVoucherOpenSignal?: number;
  hideBoutiqueSection?: boolean;
  onlyBoutiqueSection?: boolean;
  onInterceptBoutiqueOpen?: () => void;
}) {
  const c = HUB_COPY[lang] || HUB_COPY.fr;
  const shop = MEMBER_COMMERCE_COPY[lang] || MEMBER_COMMERCE_COPY.fr;
  const linkCopy = LINK_CODE_COPY[lang] || LINK_CODE_COPY.fr;
  const catCopy = PASS_CATALOGUE_COPY[lang] || PASS_CATALOGUE_COPY.fr;
  const flashSale = getChristmasFlashSaleStatus();
  const flashBadgeText =
    flashSale.phase === "christmas_flash"
      ? lang === "fr"
        ? `Flash Noël · ${flashSale.jLabel} · fin le 25 déc. 23h59`
        : lang === "es"
          ? `Flash Navidad · ${flashSale.daysLeft >= 1 ? `D-${flashSale.daysLeft}` : "Último día"} · hasta 25 dic.`
          : lang === "pt"
            ? `Flash Natal · ${flashSale.daysLeft >= 1 ? `D-${flashSale.daysLeft}` : "Último dia"} · até 25 dez.`
            : lang === "de"
              ? `Weihnachts-Flash · ${flashSale.daysLeft >= 1 ? `T-${flashSale.daysLeft}` : "Letzter Tag"} · bis 25. Dez.`
              : lang === "it"
                ? `Flash Natale · ${flashSale.daysLeft >= 1 ? `G-${flashSale.daysLeft}` : "Ultimo giorno"} · fino al 25 dic.`
                : lang === "nl"
                  ? `Kerst-Flash · ${flashSale.daysLeft >= 1 ? `D-${flashSale.daysLeft}` : "Laatste dag"} · tot 25 dec.`
                  : lang === "ru"
                    ? `Флеш-акция · ${flashSale.daysLeft >= 1 ? `Д-${flashSale.daysLeft}` : "Последний день"} · до 25 дек.`
                    : lang === "ar"
                      ? `عرض فلاش · ${flashSale.daysLeft >= 1 ? `${flashSale.daysLeft} أيام` : "اليوم الأخير"} · حتى 25 ديسمبر`
                      : lang === "ja"
                        ? `クリスマス限定 · ${flashSale.daysLeft >= 1 ? `残り${flashSale.daysLeft}日` : "最終日"} · 12/25まで`
                        : lang === "zh"
                          ? `圣诞闪购 · ${flashSale.daysLeft >= 1 ? `倒计时${flashSale.daysLeft}天` : "最后一天"} · 12/25止`
                          : `Xmas Flash · ${flashSale.daysLeft >= 1 ? `D-${flashSale.daysLeft}` : "Last day"} · ends Dec 25`
      : flashSale.phase === "year_end_soft"
        ? lang === "fr"
          ? `Spécial Fêtes · ${flashSale.jLabel} · fin le 31 déc. 23h59`
          : lang === "es"
            ? `Especial Fiestas · ${flashSale.daysLeft >= 1 ? `D-${flashSale.daysLeft}` : "Último día"} · hasta 31 dic.`
            : lang === "pt"
              ? `Especial Festas · ${flashSale.daysLeft >= 1 ? `D-${flashSale.daysLeft}` : "Último dia"} · até 31 dez.`
              : lang === "de"
                ? `Feiertags-Angebot · ${flashSale.daysLeft >= 1 ? `T-${flashSale.daysLeft}` : "Letzter Tag"} · bis 31. Dez.`
                : lang === "it"
                  ? `Speciale Feste · ${flashSale.daysLeft >= 1 ? `G-${flashSale.daysLeft}` : "Ultimo giorno"} · fino al 31 dic.`
                  : lang === "nl"
                    ? `Feestdagen-actie · ${flashSale.daysLeft >= 1 ? `D-${flashSale.daysLeft}` : "Laatste dag"} · tot 31 dec.`
                    : lang === "ru"
                      ? `Новогодняя акция · ${flashSale.daysLeft >= 1 ? `Д-${flashSale.daysLeft}` : "Последний день"} · до 31 дек.`
                      : lang === "ar"
                        ? `عرض الأعياد · ${flashSale.daysLeft >= 1 ? `${flashSale.daysLeft} أيام` : "اليوم الأخير"} · حتى 31 ديسمبر`
                        : lang === "ja"
                          ? `年末年始セール · ${flashSale.daysLeft >= 1 ? `残り${flashSale.daysLeft}日` : "最終日"} · 12/31まで`
                          : lang === "zh"
                            ? `年末特惠 · ${flashSale.daysLeft >= 1 ? `倒计时${flashSale.daysLeft}天` : "最后一天"} · 12/31止`
                            : `Holiday Sale · ${flashSale.daysLeft >= 1 ? `D-${flashSale.daysLeft}` : "Last day"} · ends Dec 31`
        : (
            {
              fr: "Activé dans la journée · 7j/7",
              en: "Activated same day · 7/7",
              es: "Activado en el mismo día · 7/7",
              pt: "Ativado no mesmo dia · 7/7",
              de: "Am selben Tag aktiviert · 7/7",
              it: "Attivato in giornata · 7/7",
              nl: "Dezelfde dag geactiveerd · 7/7",
              ar: "تفعيل خلال نفس اليوم · 7/7",
              ja: "当日中に有効化 · 年中無休",
              zh: "当天激活 · 7天在线",
              ru: "Активация в течение дня · 7/7",
            } as Record<PanelLang, string>
          )[lang];
  const refundCopy = REFUND_GUARANTEE_COPY[lang] || REFUND_GUARANTEE_COPY.fr;
  const hasPaidPurchase = Boolean(me?.has_paid_purchase);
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
  const totalPl = dev ? Math.max(cloudCount, dev.local_sources_count) : 0;
  const [boutiqueOpen, setBoutiqueOpen] = useState(onlyBoutiqueSection);
  const [vipAvatar, setVipAvatar] = useState<string | null>(() => me?.vip_avatar || null);
  useEffect(() => {
    if (me?.vip_avatar) setVipAvatar(me.vip_avatar);
  }, [me?.vip_avatar]);
  const [freeYearClaimedThisSession, setFreeYearClaimedThisSession] = useState(false);
  const [noPlaylistTrialClaimedThisSession, setNoPlaylistTrialClaimedThisSession] = useState(false);
  const [claimingInlineFreeMonth, setClaimingInlineFreeMonth] = useState(false);
  const [inlineFreeMonthError, setInlineFreeMonthError] = useState<string | null>(null);

  async function handleClaimFreeMonthInline(source: string) {
    if (claimingInlineFreeMonth || !dev) return;
    setClaimingInlineFreeMonth(true);
    setInlineFreeMonthError(null);
    try {
      const res = await fetch("/api/vip/claim-free-year", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lang }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setInlineFreeMonthError(
          typeof data.error === "string" && data.error.trim()
            ? data.error
            : lang === "fr"
              ? "Impossible d'activer votre essai gratuit pour le moment."
              : "Could not activate your free app trial right now."
        );
        return;
      }
      setFreeYearClaimedThisSession(true);
      trackVipEvent({
        event_name: "free_year_claimed",
        category: "engagement",
        label: source,
      });
      onDeviceLinked?.();
      setTimeout(() => {
        onOpenMessages();
      }, 1400);
    } catch {
      setInlineFreeMonthError(
        lang === "fr"
          ? "Erreur réseau. Veuillez réessayer."
          : "Network error. Please try again."
      );
    } finally {
      setClaimingInlineFreeMonth(false);
    }
  }
  const [passViewMode, setPassViewMode] = useState<"podium" | "grid">("grid");
  const [giftBurstKey, setGiftBurstKey] = useState(0);
  const boutiqueToggleCopy =
    lang === "fr"
      ? {
          title: "Pass VIP",
          sub: "",
          open: "Ouvrir",
          close: "Réduire",
        }
      : lang === "es"
        ? {
            title: "Pases VIP",
            sub: "",
            open: "Abrir",
            close: "Contraer",
          }
        : lang === "pt"
          ? {
              title: "Pass VIP",
              sub: "",
              open: "Abrir",
              close: "Recolher",
            }
          : lang === "ar"
            ? {
                title: "باقات VIP",
                sub: "",
                open: "فتح",
                close: "طي",
              }
            : lang === "ja"
              ? {
                  title: "VIPパス",
                  sub: "",
                  open: "開く",
                  close: "閉じる",
                }
              : lang === "zh"
                ? {
                    title: "VIP 通行证",
                    sub: "",
                    open: "开启",
                    close: "收起",
                  }
                : lang === "ru"
                  ? {
                      title: "VIP-пакеты",
                      sub: "",
                      open: "Открыть",
                      close: "Свернуть",
                    }
                  : {
                      title: "VIP Passes",
                      sub: "",
                      open: "Open",
                      close: "Collapse",
                    };
  const [copiedCode, setCopiedCode] = useState(false);
  const [licenseBusy, setLicenseBusy] = useState<string | null>(null);
  const [licenseErr, setLicenseErr] = useState("");
  const [copiedVoucher, setCopiedVoucher] = useState<string | null>(null);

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
  const [boutiqueUnlocked, setBoutiqueUnlocked] = useState(
    () => Boolean(me?.boutique_unlocked && !me?.vip_region_blocked && me?.vip_passes_visible !== false)
  );
  const [bonusOpenSignal, setBonusOpenSignal] = useState(0);
  const [localVoucherOpenSignal, setLocalVoucherOpenSignal] = useState(0);
  const [copiedGiftCode, setCopiedGiftCode] = useState<string | null>(null);

  const vipOrderStatusCopy =
    lang === "fr"
      ? {
          validatingBadge: "En cours de validation",
          validatingSub:
            "Activé par notre équipe dans la journée (7j/7). Votre code voucher Licence 1 An offert apparaîtra ici dès validation.",
          validatedBadge: "Validé & actif",
          validatedSub:
            "Votre Pass VIP est validé et actif sur votre appareil. Relancez ApazPlayer si besoin.",
          giftLabel: "Votre code voucher Licence 1 An offert (autre appareil) :",
          copyBtn: "Copier",
          copiedBtn: "Copié ✓",
          followBtn: "Suivre dans Messagerie",
        }
      : lang === "es"
        ? {
            validatingBadge: "En validación",
            validatingSub:
              "Activado por nuestro equipo en el mismo día (7/7) · Sin cobro antes de validar. Tu código voucher Licencia 1 Año gratis aparecerá aquí al validarse.",
            validatedBadge: "Validado y activo",
            validatedSub:
              "Tu Pase VIP está validado y activo en tu dispositivo. Reinicia ApazPlayer si es necesario.",
            giftLabel: "Tu código voucher Licencia 1 Año gratis (otro dispositivo):",
            copyBtn: "Copiar",
            copiedBtn: "Copiado ✓",
            followBtn: "Ver en Mensajes",
          }
        : lang === "pt"
          ? {
              validatingBadge: "Em validação",
              validatingSub:
                "Ativado pela nossa equipe no mesmo dia (7/7) · Sem cobrança antes da validação. Seu código voucher Licença 1 Ano grátis aparecerá aqui assim que validado.",
              validatedBadge: "Validado e ativo",
              validatedSub:
                "Seu Passe VIP está validado e ativo no seu aparelho. Reinicie o ApazPlayer se precisar.",
              giftLabel: "Seu código voucher Licença 1 Ano grátis (outro aparelho):",
              copyBtn: "Copiar",
              copiedBtn: "Copiado ✓",
              followBtn: "Ver em Mensagens",
            }
          : lang === "ar"
            ? {
                validatingBadge: "قيد التفعيل",
                validatingSub:
                  "يفعّله فريقنا خلال نفس اليوم (7/7) · لا خصم قبل التأكيد. سيظهر رمز قسيمة ترخيص السنة المجاني هنا فور التفعيل.",
                validatedBadge: "مفعّل ونشط",
                validatedSub:
                  "باقة VIP الخاصة بك مفعّلة ونشطة على جهازك. أعد تشغيل ApazPlayer إذا لزم الأمر.",
                giftLabel: "رمز قسيمة ترخيص سنة مجاناً (لجهاز آخر):",
                copyBtn: "نسخ",
                copiedBtn: "تم النسخ ✓",
                followBtn: "متابعة في الرسائل",
              }
            : lang === "ja"
              ? {
                  validatingBadge: "確認・有効化中",
                  validatingSub:
                    "担当チームが当日中（年中無休）に有効化します · 有効化まで請求はありません。無料の1年バウチャーコードも完了時にここへ表示されます。",
                  validatedBadge: "有効化済み",
                  validatedSub:
                    "VIPパスは有効になりました。必要に応じて ApazPlayer を再起動してください。",
                  giftLabel: "無料1年ライセンスバウチャー（別端末用）：",
                  copyBtn: "コピー",
                  copiedBtn: "コピー済 ✓",
                  followBtn: "メッセージで確認",
                }
              : lang === "zh"
                ? {
                    validatingBadge: "正在审核激活",
                    validatingSub:
                      "我们的团队将在当天（7天在线）为您激活 · 确认前不扣款。附赠的 1 年期许可证兑换码将在激活后显示在此处。",
                    validatedBadge: "已验证并生效",
                    validatedSub:
                      "您的 VIP 通行证已在设备上生效，如有需要请重启 ApazPlayer。",
                    giftLabel: "附赠的 1 年期许可证兑换码（其他设备可用）：",
                    copyBtn: "复制",
                    copiedBtn: "已复制 ✓",
                    followBtn: "在消息中查看",
                  }
                : lang === "ru"
                  ? {
                      validatingBadge: "На проверке и активации",
                      validatingSub:
                        "Команда активирует в течение дня (7/7) · Без списания до подтверждения. Подарочный промокод лицензии на 1 год появится здесь сразу после активации.",
                      validatedBadge: "Подтверждён и активен",
                      validatedSub:
                        "Ваш VIP-пропуск активен на устройстве. При необходимости перезапустите ApazPlayer.",
                      giftLabel: "Подарочный промокод лицензии на 1 год (для другого устройства):",
                      copyBtn: "Копировать",
                      copiedBtn: "Скопировано ✓",
                      followBtn: "Открыть сообщения",
                    }
                  : {
                      validatingBadge: "Pending validation",
                      validatingSub:
                        "Activated by our team the same day (7/7) · No charge before validation. Your free 1-Year License Voucher code will appear here once validated.",
                      validatedBadge: "Validated & active",
                      validatedSub:
                        "Your VIP Pass is validated and active on your device. Restart ApazPlayer if needed.",
                      giftLabel: "Your free 1-Year License Voucher code (extra device):",
                      copyBtn: "Copy",
                      copiedBtn: "Copied ✓",
                      followBtn: "Track in Messages",
                    };

  const bonusAvailable = false && Boolean(
    me?.bonus?.enabled &&
      !me?.bonus?.ended &&
      !me?.bonus?.claim &&
      (me?.bonus?.remaining ?? 0) > 0
  );

  const voucherAvailable = false && Boolean(
    me?.external_voucher?.enabled && !me?.external_voucher?.claimed
  );

  function handleTriggerBonus() {
    setBonusOpenSignal((n) => n + 1);
    window.setTimeout(() => {
      document
        .getElementById("vip-bonus-bubble")
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 40);
  }

  function handleTriggerExternalVoucher() {
    setLocalVoucherOpenSignal((n) => n + 1);
    window.setTimeout(() => {
      document
        .getElementById("vip-multiscreen-card")
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 40);
  }

  const croCopy =
    lang === "fr"
      ? {
          previewBadge: "Tarifs privés · Membres identifiés",
          previewTitle: "Débloquez vos tarifs membres cachés",
          previewSub:
            "Offres 1, 3, 6 et 12 mois en paiement unique · 1 Licence App 1 An offerte · Sans abonnement, garantie 14j.",
          previewCta: "Débloquer la Boutique en 10 s",
          previewOrTry24h: "Ou tester d'abord 24 h gratuitement ↑",
          previewLocked: "Tarif membre caché",
          upsellActive:
            "Votre Pass VIP est en cours — passez sur un Pass 3, 6 ou 12 mois sans coupure (1 Licence App 1 An offerte incluse).",
          upsellExpired:
            "Votre Pass VIP offert est terminé — continuez sans coupure avec un Pass VIP et économisez jusqu'à 30 €.",
          perMonth: (p: string) => `soit ${p} / mois`,
          saveAmount: (a: string) => `Économisez ${a}`,
          choosePass: (p: string) => `Choisir ce Pass · ${p}`,
          trustNoCharge: "Paiement unique · Garantie 14j",
          trustGuarantee: "Garantie Sérénité 14 jours",
          trustSecure: "Paiement sécurisé Stripe",
          reviewsPill: "★ Avis membres vérifiés",
        }
      : lang === "es"
        ? {
            previewBadge: "Tarifas privadas · Miembros",
            previewTitle: "Desbloquea tus precios privados",
            previewSub:
              "Pases de 3, 6 y 12 meses en pago único · 1 Licencia App 1 Año gratis · Sin suscripción, 0 € antes de validar.",
            previewCta: "Desbloquear la Tienda en 10 s",
            previewOrTry24h: "O probar primero 24 h gratis ↑",
            previewLocked: "Precio miembro oculto",
            upsellActive:
              "Tu Pase VIP está en marcha — pasa a un Pase de 3, 6 o 12 meses sin cortes (Licencia App 1 Año gratis incluida).",
            upsellExpired:
              "Tu Pase VIP gratuito terminó — continúa sin cortes con un Pase VIP y ahorra hasta 30 €.",
            perMonth: (p: string) => `solo ${p} / mes`,
            saveAmount: (a: string) => `Ahorra ${a}`,
            choosePass: (p: string) => `Elegir este Pase · ${p}`,
            trustNoCharge: "Pago único · Garantía 14d",
            trustGuarantee: "Garantía 14 días",
            trustSecure: "Pago seguro Stripe",
            reviewsPill: "★ Opiniones verificadas",
          }
        : lang === "pt"
          ? {
              previewBadge: "Preços privados · Membros",
              previewTitle: "Desbloqueie seus preços de membro",
              previewSub:
                "Passes de 3, 6 e 12 meses em pagamento único · 1 Licença App 1 Ano grátis · Sem assinatura, 0 € antes da validação.",
              previewCta: "Desbloquear Loja em 10 s",
              previewOrTry24h: "Ou testar primeiro 24 h grátis ↑",
              previewLocked: "Preço de membro oculto",
              upsellActive:
                "Seu Passe VIP está ativo — passe para 3, 6 ou 12 meses sem interrupção (Licença App 1 Ano grátis incluída).",
              upsellExpired:
                "Seu Passe VIP gratuito terminou — continue sem interrupção com um Passe VIP e economize até 30 €.",
              perMonth: (p: string) => `apenas ${p} / mês`,
              saveAmount: (a: string) => `Economize ${a}`,
              choosePass: (p: string) => `Escolher este Passe · ${p}`,
              trustNoCharge: "Pagamento único · Garantia 14d",
              trustGuarantee: "Garantia 14 dias",
              trustSecure: "Pagamento seguro Stripe",
              reviewsPill: "★ Avaliações verificadas",
            }
          : lang === "ar"
            ? {
                previewBadge: "أسعار خاصة · للأعضاء",
                previewTitle: "افتح أسعار الأعضاء المخفية",
                previewSub:
                  "باقات 3 و6 و12 شهراً بدفع لمرة واحدة · رخصة سنة مجاناً · بدون اشتراك، لا خصم قبل التفعيل.",
                previewCta: "افتح المتجر خلال 10 ثوانٍ",
                previewOrTry24h: "أو جرّب 24 ساعة مجاناً أولاً ↑",
                previewLocked: "سعر مخفي للأعضاء",
                upsellActive:
                  "باقة VIP الخاصة بك قيد التشغيل — انتقل لباقة 3 أو 6 أو 12 شهراً دون انقطاع (مع رخصة سنة مجاناً).",
                upsellExpired:
                  "انتهت باقة VIP المجانية — استمر دون انقطاع مع باقة VIP ووفّر حتى 30 €.",
                perMonth: (p: string) => `أي ${p} / شهر`,
                saveAmount: (a: string) => `وفّر ${a}`,
                choosePass: (p: string) => `اختر هذه الباقة · ${p}`,
                trustNoCharge: "لا خصم قبل التفعيل",
                trustGuarantee: "ضمان 14 يوماً",
                trustSecure: "دفع آمن Stripe",
                reviewsPill: "★ تقييمات الأعضاء",
              }
            : lang === "ja"
              ? {
                  previewBadge: "会員限定プライス",
                  previewTitle: "会員限定のシークレット価格を開く",
                  previewSub:
                    "3・6・12ヶ月パスは一回払い · 1年ライセンス無料付属 · 自動更新なし、有効化まで請求なし。",
                  previewCta: "10秒でショップを開く",
                  previewOrTry24h: "まずは無料24時間をお試し ↑",
                  previewLocked: "会員限定価格",
                  upsellActive:
                    "VIPパスご利用中 — そのまま3・6・12ヶ月パスへ切替可能（1年ライセンス無料付属）。",
                  upsellExpired:
                    "無料VIPパスが終了しました — VIPパスで最大30 €お得に継続できます。",
                  perMonth: (p: string) => `月額換算 ${p}`,
                  saveAmount: (a: string) => `${a} お得`,
                  choosePass: (p: string) => `このパスを選ぶ · ${p}`,
                  trustNoCharge: "有効化まで請求なし",
                  trustGuarantee: "14日間返金保証",
                  trustSecure: "Stripe安全決済",
                  reviewsPill: "★ 会員レビュー",
                }
              : lang === "zh"
                ? {
                    previewBadge: "会员专属隐藏价",
                    previewTitle: "解锁你的会员专属价格",
                    previewSub:
                      "3/6/12个月通行证一次性付款 · 附赠1年应用许可证 · 无自动续费，激活前0扣款。",
                    previewCta: "10秒解锁私密商店",
                    previewOrTry24h: "或先免费试用24小时 ↑",
                    previewLocked: "会员专属隐藏价",
                    upsellActive:
                      "你的 VIP 通行证进行中 — 无缝升级3/6/12个月通行证（附赠1年许可证）。",
                    upsellExpired:
                      "赠送的 VIP 通行证已结束 — 选择VIP通行证无缝继续，立省高达 30 €。",
                    perMonth: (p: string) => `折合 ${p} / 月`,
                    saveAmount: (a: string) => `立省 ${a}`,
                    choosePass: (p: string) => `选择此套餐 · ${p}`,
                    trustNoCharge: "激活前 0 € 扣款",
                    trustGuarantee: "14天安心保障",
                    trustSecure: "Stripe 安全支付",
                    reviewsPill: "★ 会员真实评价",
                  }
                : lang === "ru"
                  ? {
                      previewBadge: "Закрытые цены · Участникам",
                      previewTitle: "Откройте скрытые цены для участников",
                      previewSub:
                        "Пакеты на 3, 6 и 12 мес. — разовый платёж · Лицензия на 1 год в подарок · Без подписки, 0 € до активации.",
                      previewCta: "Открыть магазин за 10 сек.",
                      previewOrTry24h: "Или сначала тест 24 ч бесплатно ↑",
                      previewLocked: "Цена скрыта",
                      upsellActive:
                        "Ваш VIP-пасс активен — перейдите на 3, 6 или 12 месяцев без пауз (лицензия на 1 год в подарок).",
                      upsellExpired:
                        "Подарочный VIP-пасс завершён — продолжите без перерыва с VIP-пассом и сэкономьте до 30 €.",
                      perMonth: (p: string) => `всего ${p} / мес.`,
                      saveAmount: (a: string) => `Выгода ${a}`,
                      choosePass: (p: string) => `Выбрать · ${p}`,
                      trustNoCharge: "0 € до активации",
                      trustGuarantee: "Гарантия 14 дней",
                      trustSecure: "Безопасная оплата Stripe",
                      reviewsPill: "★ Отзывы участников",
                    }
                  : lang === "de"
                    ? {
                        previewBadge: "Mitgliederpreise · Privat",
                        previewTitle: "Entsperre deine versteckten Mitgliederpreise",
                        previewSub:
                          "1-, 3-, 6- & 12-Monats-Pässe als Einmalzahlung · 1-Jahres-Lizenz gratis · Kein Abo, 14 Tage Garantie.",
                        previewCta: "Shop in 10 Sek. entsperren",
                        previewOrTry24h: "Oder erst 24 h kostenlos testen ↑",
                        previewLocked: "Preis verborgen",
                        upsellActive:
                          "Dein VIP-Pass läuft — wechsle nahtlos auf 3, 6 oder 12 Monate (1-Jahres-App-Lizenz gratis inklusive).",
                        upsellExpired:
                          "Dein kostenloser VIP-Pass ist beendet — mache nahtlos weiter und spare bis zu 30 €.",
                        perMonth: (p: string) => `nur ${p} / Monat`,
                        saveAmount: (a: string) => `${a} sparen`,
                        choosePass: (p: string) => `Pass wählen · ${p}`,
                        trustNoCharge: "Einmalzahlung · 14 Tage Garantie",
                        trustGuarantee: "14 Tage Garantie",
                        trustSecure: "Sichere Stripe-Zahlung",
                        reviewsPill: "★ Verifizierte Bewertungen",
                      }
                    : lang === "it"
                      ? {
                          previewBadge: "Prezzi privati · Membri",
                          previewTitle: "Sblocca i tuoi prezzi riservati ai membri",
                          previewSub:
                            "Pass da 3, 6 e 12 mesi in pagamento unico · 1 Licenza App 1 Anno gratis · Nessun abbonamento.",
                          previewCta: "Sblocca il Negozio in 10 s",
                          previewOrTry24h: "Oppure prova prima 24 h gratis ↑",
                          previewLocked: "Prezzo riservato",
                          upsellActive:
                            "Il tuo Pass VIP è attivo — passa a 3, 6 o 12 mesi senza interruzioni (Licenza App 1 Anno gratis inclusa).",
                          upsellExpired:
                            "Il tuo Pass VIP gratuito è terminato — continua senza interruzioni e risparmia fino a 30 €.",
                          perMonth: (p: string) => `solo ${p} / mese`,
                          saveAmount: (a: string) => `Risparmi ${a}`,
                          choosePass: (p: string) => `Scegli questo Pass · ${p}`,
                          trustNoCharge: "0 € prima dell'attivazione",
                          trustGuarantee: "Garanzia 14 giorni",
                          trustSecure: "Pagamento sicuro Stripe",
                          reviewsPill: "★ Recensioni verificate",
                        }
                      : lang === "nl"
                        ? {
                            previewBadge: "Ledenprijzen · Privé",
                            previewTitle: "Ontgrendel je verborgen ledenprijzen",
                            previewSub:
                              "1-, 3-, 6- & 12-maandenpassen als eenmalige betaling · 1-Jaar App-licentie gratis · Geen abonnement, 14 dagen garantie.",
                            previewCta: "Winkel ontgrendelen in 10 sec.",
                            previewOrTry24h: "Of probeer eerst 24 u gratis ↑",
                            previewLocked: "Ledenprijs verborgen",
                            upsellActive:
                              "Je VIP-pas loopt — stap naadloos over op 3, 6 of 12 maanden (1-Jaar App-licentie gratis inbegrepen).",
                            upsellExpired:
                              "Je gratis VIP-pas is afgelopen — ga zonder onderbreking verder en bespaar tot € 30.",
                            perMonth: (p: string) => `slechts ${p} / maand`,
                            saveAmount: (a: string) => `Bespaar ${a}`,
                            choosePass: (p: string) => `Kies deze pas · ${p}`,
                            trustNoCharge: "Eenmalige betaling · 14 dagen garantie",
                            trustGuarantee: "14 dagen garantie",
                            trustSecure: "Veilig betalen via Stripe",
                            reviewsPill: "★ Geverifieerde reviews",
                          }
                        : {
                            previewBadge: "Private rates · Identified members",
                            previewTitle: "Unlock your hidden member prices",
                            previewSub:
                              "1, 3, 6 & 12-month passes · One-time payment · Free 1-Year App License included · No subscription, 14-day guarantee.",
                            previewCta: "Unlock Shop in 10 sec",
                            previewOrTry24h: "Or try 24 h free first ↑",
                            previewLocked: "Hidden member price",
                            upsellActive:
                              "Your VIP Pass is active — upgrade seamlessly to 3, 6 or 12 months (Free 1-Year App License included).",
                            upsellExpired:
                              "Your complimentary VIP Pass has ended — continue seamlessly with a VIP Pass and save up to €30.",
                            perMonth: (p: string) => `just ${p} / mo`,
                            saveAmount: (a: string) => `Save ${a}`,
                            choosePass: (p: string) => `Choose this Pass · ${p}`,
                            trustNoCharge: "One-time payment · 14-day guarantee",
                            trustGuarantee: "14-day Serenity Guarantee",
                            trustSecure: "Secure Stripe checkout",
                            reviewsPill: "★ Verified member reviews",
                          };

  const isShopStage = Boolean(dev && (boutiqueUnlocked || me?.bonus?.claim));
  const effectiveCountry = me?.visitor_country || dev?.country_code || null;
  const localCurrency = resolveCatalogueCurrency(effectiveCountry, lang);
  const fmtEur = (cents: number) =>
    (lang === "en" || lang === "ja" || lang === "zh"
      ? (cents / 100).toFixed(2)
      : (cents / 100).toFixed(2).replace(".", ",")) + " €";
  const localPrice = (cents: number) =>
    formatCatalogueLocalPrice(cents, effectiveCountry, lang);

  useEffect(() => {
    if (me) {
      setBoutiqueUnlocked(
        Boolean(me.boutique_unlocked && !me.vip_region_blocked && me.vip_passes_visible !== false)
      );
    }
  }, [me?.vip_region_blocked, me?.boutique_unlocked, me?.vip_passes_visible]);

  useEffect(() => {
    const nextEmail = me?.contact?.email || me?.customer_email || "";
    const nextName = me?.contact?.name || "";
    const nextPhone = me?.contact?.phone || "";
    setContactEmail(nextEmail);
    setContactName(nextName);
    setContactPhone(nextPhone);
    setContactSaved(Boolean(nextEmail || nextPhone));
  }, [me?.code, me?.contact?.email, me?.contact?.name, me?.contact?.phone, me?.customer_email]);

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
          lang,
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

  async function handleMemberLicenseCheckout(planCode: PortalPlanCode) {
    if (licenseBusy) return;
    setLicenseBusy(planCode);
    setLicenseErr("");
    try {
      const res = await fetch("/api/vip/license-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan_code: planCode, lang }),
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
    <div className="flex flex-col gap-6 sm:gap-8">
      {!onlyBoutiqueSection && (
        <>
      {/* Subtle cyan-magenta news pill managed from Admin -> VIP */}
      <VipNewsBubble
        lang={lang}
        catalogBlocked={Boolean(me?.vip_region_blocked || me?.vip_passes_visible === false)}
        onOpenCatalog={() => onOpenCatalogue("b2c_vip_1m", "vip_news_offer")}
      />

      {/* Second-chance +14d trial card for expired devices with 0 playlists and 0 playback */}
      {me &&
        dev &&
        !dev.free_year_claimable &&
        !freeYearClaimedThisSession &&
        (dev.no_playlist_extension_claimable || noPlaylistTrialClaimedThisSession) && (
          <VipNoPlaylistTrialCard
            lang={lang}
            platform={dev.platform}
            onClaimed={() => {
              setNoPlaylistTrialClaimedThisSession(true);
              trackVipEvent({
                event_name: "no_playlist_trial_claimed",
                category: "engagement",
                label: dev.platform || "unknown",
              });
              onDeviceLinked?.();
            }}
            onAddPlaylist={() => {
              document
                .getElementById("member-playlists-section")
                ?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
          />
        )}

      {/* Free +1-month activation hero card (72h trial -> +30d free in 1 click, all platforms) */}
      {me && dev && (dev.free_year_claimable || freeYearClaimedThisSession) && (
        <VipFreeYearCard
          lang={lang}
          memberCode={me.code}
          platform={dev.platform}
          effectiveStatus={dev.effective_status}
          trialEndsAt={dev.trial_ends_at}
          onClaimed={() => {
            setFreeYearClaimedThisSession(true);
            trackVipEvent({
              event_name: "free_year_claimed",
              category: "engagement",
              label: dev.platform || "unknown",
            });
            onDeviceLinked?.();
          }}
          onAddPlaylist={() => {
            document
              .getElementById("member-playlists-section")
              ?.scrollIntoView({ behavior: "smooth", block: "start" });
          }}
          onExploreVipPasses={() => {
            if (hideBoutiqueSection) {
              onOpenMessages();
              return;
            }
            setBoutiqueOpen(true);
            trackVipEvent({
              event_name: "boutique_open",
              category: "commerce",
              label: "free_year_success_cta",
            });
            setTimeout(() => {
              document
                .getElementById("member-boutique-section")
                ?.scrollIntoView({ behavior: "smooth", block: "start" });
            }, 80);
          }}
        />
      )}

      {/* 1-click cross-device playlist sync banner when this device has 0 playlist */}
      {totalPl === 0 && (
        <div className="order-1">
          <VipSyncPlaylistBanner
            lang={lang}
            currentMemberCode={me?.code}
            onSynced={() => onDeviceLinked?.()}
          />
        </div>
      )}

      {/* Unread message alert */}
      {me && me.unread_messages > 0 && (
        <div className="order-1 flex flex-col gap-3 rounded-2xl border border-amber-400/25 bg-amber-400/[0.08] px-4 py-3 text-sm text-amber-100 backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-3.5">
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

      {/* Live Pass VIP Order Status Bubble (amber = validating same-day, green = validated & active) */}
      {me?.vip_orders && me.vip_orders.length > 0 && (
        <div className="order-2 space-y-3">
          {me.vip_orders.map((order) => {
            const isValidated = order.status === "validated";
            return (
              <div
                key={order.id}
                className={`rounded-[24px] border p-4 backdrop-blur-2xl sm:p-5 ${
                  isValidated
                    ? "border-emerald-400/35 bg-gradient-to-r from-emerald-500/[0.14] via-emerald-400/[0.06] to-white/[0.02] shadow-[0_12px_32px_-16px_rgba(16,185,129,0.5)]"
                    : "border-amber-300/35 bg-gradient-to-r from-amber-400/[0.13] via-amber-300/[0.05] to-white/[0.02] shadow-[0_12px_32px_-16px_rgba(251,191,36,0.45)]"
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    {isValidated ? (
                      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-emerald-400/40 bg-emerald-400/15 text-emerald-300">
                        <CheckCircle2 className="h-4 w-4" />
                      </div>
                    ) : (
                      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-amber-300/40 bg-amber-300/15">
                        <span className="relative flex h-3 w-3">
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-300 opacity-75" />
                          <span className="relative inline-flex h-3 w-3 rounded-full bg-amber-300" />
                        </span>
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-white">
                          {order.pack_label}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${
                            isValidated
                              ? "border border-emerald-400/35 bg-emerald-400/15 text-emerald-200"
                              : "border border-amber-300/35 bg-amber-300/15 text-amber-200"
                          }`}
                        >
                          {isValidated
                            ? vipOrderStatusCopy.validatedBadge
                            : vipOrderStatusCopy.validatingBadge}
                        </span>
                        {order.order_code && (
                          <span className="font-mono text-[10.5px] text-[#8e9bb5]">
                            {order.order_code}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#c5d9e8]">
                        {isValidated
                          ? vipOrderStatusCopy.validatedSub
                          : vipOrderStatusCopy.validatingSub}
                      </p>
                      {!isValidated && order.eta_countdown && (
                        <div className="mt-3 max-w-md space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-medium text-amber-200">
                              {lang === "fr"
                                ? `Activation estimée dans ${order.eta_countdown}`
                                : `Estimated activation in ${order.eta_countdown}`}
                            </span>
                            <span className="font-mono text-[10.5px] text-amber-100/80">
                              {Math.min(95, Math.max(10, order.progress_pct ?? 20))}%
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-amber-400 via-yellow-300 to-emerald-300 transition-all duration-700"
                              style={{ width: `${Math.min(95, Math.max(10, order.progress_pct ?? 20))}%` }}
                            />
                          </div>
                          <div className="text-[10.5px] text-[#9eb2cc]">
                            {order.support_is_online === false
                              ? lang === "fr"
                                ? "Notre équipe est temporairement absente — activation dès son retour, aucune action requise."
                                : "Our team is temporarily away — activation will complete automatically upon return, no action needed."
                              : lang === "fr"
                                ? "Paiement confirmé — notre équipe finalise l'activation de vos chaînes."
                                : "Payment confirmed — our team is finalizing your channels right now."}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenMessages()}
                    className="inline-flex w-full shrink-0 items-center justify-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-medium text-white transition hover:bg-white/[0.14] sm:w-auto"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    <span>{vipOrderStatusCopy.followBtn}</span>
                  </button>
                </div>

                {isValidated && order.gift_voucher_code && (
                  <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-emerald-400/30 bg-black/25 px-3.5 py-2.5">
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-emerald-200">
                        🎁 {vipOrderStatusCopy.giftLabel}
                      </div>
                      <div className="mt-0.5 font-mono text-sm font-bold tracking-wide text-white">
                        {order.gift_voucher_code}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!order.gift_voucher_code) return;
                        try {
                          await navigator.clipboard.writeText(order.gift_voucher_code);
                          setCopiedGiftCode(order.gift_voucher_code);
                          window.setTimeout(() => setCopiedGiftCode(null), 2000);
                        } catch {
                          // ignore
                        }
                      }}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-[#060911] transition hover:bg-white/90"
                    >
                      {copiedGiftCode === order.gift_voucher_code ? (
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {copiedGiftCode === order.gift_voucher_code
                          ? vipOrderStatusCopy.copiedBtn
                          : vipOrderStatusCopy.copyBtn}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* 24h Pass active/pending/expired bubble moved to the Activation tab to keep Home clean */}

      {/* Quick-access playlists button removed: playlists section is directly visible below */}

      {!dev && (
        <section className="order-4 rounded-[28px] border border-white/[0.09] bg-white/[0.03] p-6 backdrop-blur-2xl sm:p-8">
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
        </>
      )}

      {/* SECTION 3 : Pass VIP / Boutique */}
      {!hideBoutiqueSection && dev && !me?.vip_region_blocked && me?.vip_passes_visible !== false && (
        <section id="member-boutique-section" className="order-6 space-y-4">
          {!(
            dev.effective_status === "active_1y" ||
            dev.effective_status === "active_lifetime" ||
            dev.free_offer_claimed ||
            freeYearClaimedThisSession
          ) ? (
            <button
              type="button"
              disabled={claimingInlineFreeMonth}
              onClick={() => {
                if (dev.free_year_claimable) {
                  void handleClaimFreeMonthInline("vip_gate_card");
                  return;
                }
                document
                  .getElementById("member-licenses-section")
                  ?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
              className="group relative flex w-full flex-col items-center justify-center overflow-hidden rounded-[28px] border border-amber-200/15 bg-gradient-to-b from-[#0d111a]/95 via-[#090d16]/98 to-[#070a11] px-6 py-9 text-center shadow-[0_24px_60px_-28px_rgba(0,0,0,0.85)] backdrop-blur-2xl transition duration-500 hover:border-amber-200/35 hover:shadow-[0_28px_70px_-26px_rgba(212,175,55,0.16)] disabled:cursor-wait disabled:opacity-80 sm:py-10"
            >
              {/* Ultra-subtle top gold hairline */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-14 top-0 h-px bg-gradient-to-r from-transparent via-amber-200/35 to-transparent transition duration-500 group-hover:via-amber-200/60"
              />
              {/* Soft warm ambient glow behind the golden bird */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-[38%] h-36 w-36 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-300/[0.08] blur-3xl transition duration-700 group-hover:scale-110 group-hover:bg-amber-300/[0.14]"
              />

              {/* Sculpted champagne-gold ApazPlayer bird-play logo: gently soaring & shimmering */}
              <div className="apaz-hero-bird-float relative mb-4 flex h-16 w-20 items-center justify-center">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 72 64"
                  fill="none"
                  className="h-14 w-16 drop-shadow-[0_10px_24px_rgba(212,175,55,0.25)]"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="vipGateGoldWing" x1="5" y1="7" x2="39" y2="40" gradientUnits="userSpaceOnUse">
                      <stop stopColor="#FFF3C4" />
                      <stop offset="0.52" stopColor="#DFBA57" />
                      <stop offset="1" stopColor="#9C7222" />
                    </linearGradient>
                    <linearGradient id="vipGateGoldBody" x1="62" y1="22" x2="17" y2="55" gradientUnits="userSpaceOnUse">
                      <stop stopColor="#FBEAB0" />
                      <stop offset="0.45" stopColor="#D4AF37" />
                      <stop offset="1" stopColor="#8F671B" />
                    </linearGradient>
                    <linearGradient id="vipGateGoldTail" x1="5" y1="27" x2="29" y2="44" gradientUnits="userSpaceOnUse">
                      <stop stopColor="#C89D32" />
                      <stop offset="1" stopColor="#7C5616" />
                    </linearGradient>
                    <linearGradient id="vipGateGoldShine" x1="0" y1="0" x2="26" y2="0" gradientUnits="userSpaceOnUse">
                      <stop stopColor="#FFFFFF" stopOpacity="0" />
                      <stop offset="0.5" stopColor="#FFFBEA" stopOpacity="0.95" />
                      <stop stopColor="#FFFFFF" stopOpacity="0" />
                    </linearGradient>
                    <mask id="vipGatePlayMask">
                      <path fill="white" d="M0 0h72v64H0z" />
                      <path fill="black" d="m35 32 10 5-10 5z" />
                    </mask>
                    <mask id="vipGateBirdMask">
                      <path d="M5 7c15 2 29 10 37 22L28 38C25 24 13 18 5 7Z" fill="white" />
                      <path d="m5 27 24 9-8 8C14 40 9 34 5 27Z" fill="white" />
                      <path d="m12 57 14-21 10-6 5-7c4-6 12-6 16 1l10 5-12 3c-4 10-15 17-30 18L12 57Z" fill="white" mask="url(#vipGatePlayMask)" />
                    </mask>
                  </defs>

                  <path d="M5 7c15 2 29 10 37 22L28 38C25 24 13 18 5 7Z" fill="url(#vipGateGoldWing)" />
                  <path d="m5 27 24 9-8 8C14 40 9 34 5 27Z" fill="url(#vipGateGoldTail)" />
                  <path d="m12 57 14-21 10-6 5-7c4-6 12-6 16 1l10 5-12 3c-4 10-15 17-30 18L12 57Z" fill="url(#vipGateGoldBody)" mask="url(#vipGatePlayMask)" />

                  <g mask="url(#vipGateBirdMask)">
                    <rect
                      x="0"
                      y="0"
                      width="28"
                      height="68"
                      fill="url(#vipGateGoldShine)"
                      className="vip-gold-sheen"
                    />
                  </g>

                  <path
                    d="m35 32 10 5-10 5z"
                    stroke="#FDE68A"
                    strokeOpacity="0.45"
                    strokeWidth="0.65"
                    strokeLinejoin="round"
                  />

                  <path
                    d="M52 17L53.1 20.4L56.5 21.5L53.1 22.6L52 26L50.9 22.6L47.5 21.5L50.9 20.4L52 17Z"
                    fill="#FFF8DC"
                    className="vip-gold-glint"
                  />
                  <path
                    d="M16 9L16.75 11.25L19 12L16.75 12.75L16 15L15.25 12.75L13 12L15.25 11.25L16 9Z"
                    fill="#FDE68A"
                    className="vip-gold-glint-2"
                  />
                </svg>
              </div>

              <h3 className="relative text-lg font-medium tracking-[0.02em] text-white/95">
                {dev.free_year_claimable
                  ? shop.vipGateFreeMonthBadge
                  : shop.vipGateBadge}
              </h3>

              <p className="relative mt-1.5 max-w-md text-xs leading-relaxed text-[#8e9bb5]">
                {dev.free_year_claimable
                  ? shop.vipGateFreeMonthDesc
                  : shop.vipGateDesc}
              </p>

              <span className="relative mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium tracking-[0.06em] text-amber-200/80 transition duration-300 group-hover:text-amber-100">
                {claimingInlineFreeMonth ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>{lang === "fr" ? "Activation…" : "Activating…"}</span>
                  </>
                ) : (
                  <>
                    <span>
                      {dev.free_year_claimable
                        ? shop.vipGateFreeMonthBtn
                        : shop.vipGateBtn}
                    </span>
                    <ChevronRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5" />
                  </>
                )}
              </span>
              {inlineFreeMonthError && (
                <p className="relative mt-2.5 text-[11.5px] text-rose-300/90">
                  {inlineFreeMonthError}
                </p>
              )}
            </button>
          ) : !boutiqueOpen && boutiqueUnlocked ? (
            <button
              type="button"
              onClick={() => {
                if (onInterceptBoutiqueOpen) {
                  trackVipEvent({
                    event_name: "boutique_open",
                    category: "commerce",
                    label: "home_to_ai_chat",
                  });
                  onInterceptBoutiqueOpen();
                  return;
                }
                setGiftBurstKey((k) => k + 1);
                setBoutiqueOpen(true);
                trackVipEvent({
                  event_name: "boutique_open",
                  category: "commerce",
                  label: "banner_toggle",
                });
              }}
              aria-expanded={false}
              className="group relative flex w-full flex-col items-center justify-center gap-3 overflow-hidden rounded-[28px] border border-amber-300/25 bg-gradient-to-r from-red-500/[0.09] via-white/[0.03] to-amber-400/[0.07] px-5 py-4 text-center backdrop-blur-2xl transition hover:border-amber-300/45 hover:from-red-500/[0.14] hover:via-white/[0.05] hover:to-amber-400/[0.12] sm:flex-row sm:justify-between sm:px-6 sm:text-left"
            >
              <div className="flex min-w-0 flex-col items-center gap-2.5 sm:flex-row sm:gap-3.5">
                <div className="xmas-gift-tile relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-2xl transition-transform duration-300 group-hover:scale-105">
                  {/* Sparkling Christmas stars */}
                  <span
                    aria-hidden="true"
                    className="xmas-spark-1 pointer-events-none absolute right-1 top-0.5 text-[8px] leading-none text-amber-200 drop-shadow-[0_0_4px_rgba(253,224,71,0.95)]"
                  >
                    ✦
                  </span>
                  <span
                    aria-hidden="true"
                    className="xmas-spark-2 pointer-events-none absolute left-1 top-1.5 text-[6px] leading-none text-white drop-shadow-[0_0_4px_rgba(255,255,255,0.9)]"
                  >
                    ✦
                  </span>
                  <span
                    aria-hidden="true"
                    className="xmas-spark-3 pointer-events-none absolute bottom-1 right-1 text-[6px] leading-none text-amber-100 drop-shadow-[0_0_4px_rgba(251,191,36,0.9)]"
                  >
                    ✧
                  </span>

                  {/* Festive Christmas Gift Box SVG */}
                  <svg
                    viewBox="0 0 32 32"
                    fill="none"
                    aria-hidden="true"
                    className="xmas-gift-icon relative z-10 h-7 w-7 drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)] transition-transform duration-300"
                  >
                    <defs>
                      <linearGradient id="xmasBoxGrad" x1="6" y1="13" x2="26" y2="28" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#ff5a5f" />
                        <stop offset="55%" stopColor="#dc2626" />
                        <stop offset="100%" stopColor="#991b1b" />
                      </linearGradient>
                      <linearGradient id="xmasLidGrad" x1="4" y1="9" x2="28" y2="15" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#ff7477" />
                        <stop offset="60%" stopColor="#ef4444" />
                        <stop offset="100%" stopColor="#b91c1c" />
                      </linearGradient>
                      <linearGradient id="xmasGoldGrad" x1="12" y1="4" x2="20" y2="28" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#fef08a" />
                        <stop offset="45%" stopColor="#fbbf24" />
                        <stop offset="100%" stopColor="#d97706" />
                      </linearGradient>
                    </defs>
                    {/* Box body */}
                    <rect x="6" y="14" width="20" height="13.5" rx="2.5" fill="url(#xmasBoxGrad)" />
                    {/* Box bottom subtle shadow */}
                    <rect x="6" y="24.5" width="20" height="3" rx="1.5" fill="rgba(0,0,0,0.18)" />
                    {/* Lid */}
                    <rect x="4" y="10.2" width="24" height="5" rx="1.8" fill="url(#xmasLidGrad)" />
                    {/* Lid underside shadow */}
                    <rect x="6" y="15.2" width="20" height="1.2" fill="rgba(0,0,0,0.2)" />
                    {/* Vertical gold ribbon */}
                    <rect x="14.1" y="10.2" width="3.8" height="17.3" fill="url(#xmasGoldGrad)" />
                    {/* Horizontal gold ribbon */}
                    <rect x="6" y="19.1" width="20" height="3" fill="url(#xmasGoldGrad)" opacity="0.92" />
                    {/* Ribbon bow left loop */}
                    <path
                      d="M16 10.2C14.2 6.2 9.4 5.4 9.2 8.2C9 10.2 12.6 10.6 16 10.2Z"
                      fill="url(#xmasGoldGrad)"
                      stroke="#b45309"
                      strokeWidth="0.4"
                    />
                    {/* Ribbon bow right loop */}
                    <path
                      d="M16 10.2C17.8 6.2 22.6 5.4 22.8 8.2C23 10.2 19.4 10.6 16 10.2Z"
                      fill="url(#xmasGoldGrad)"
                      stroke="#b45309"
                      strokeWidth="0.4"
                    />
                    {/* Bow knot center */}
                    <circle cx="16" cy="10.1" r="1.85" fill="#fde047" stroke="#d97706" strokeWidth="0.5" />
                    {/* Gloss highlight */}
                    <rect x="7.8" y="11.2" width="5" height="1" rx="0.5" fill="rgba(255,255,255,0.45)" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                    <h2 className="bg-gradient-to-r from-white via-amber-100 to-amber-200 bg-clip-text text-sm font-bold tracking-tight text-transparent sm:text-base">
                      {boutiqueToggleCopy.title}
                    </h2>
                    <span className="inline-flex items-center gap-1 rounded-full border border-red-400/35 bg-gradient-to-r from-red-500/20 to-amber-400/15 px-2 py-0.5 text-[10px] font-semibold text-amber-100 shadow-[0_0_12px_-5px_rgba(248,113,113,0.7)]">
                      <span>{flashSale.active ? "🔥" : "🎄"}</span>
                      <span>{flashBadgeText}</span>
                    </span>
                    {!boutiqueUnlocked && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-300/25 bg-amber-300/10 px-2 py-0.5 text-[10px] font-medium text-amber-200">
                        <Lock className="h-2.5 w-2.5" />
                        VIP
                      </span>
                    )}
                    {cartItems.length > 0 && (
                      <span className="rounded-full bg-white px-2 py-0.5 text-[10.5px] font-semibold text-[#060911]">
                        {cartItems.reduce((acc, i) => acc + i.quantity, 0)}
                      </span>
                    )}
                  </div>
                  {boutiqueToggleCopy.sub && (
                    <p className="mt-0.5 text-xs leading-snug text-[#8e9bb5]">
                      {boutiqueToggleCopy.sub}
                    </p>
                  )}
                </div>
              </div>

              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.06] px-3.5 py-1.5 text-xs font-medium text-white transition group-hover:border-white/25 group-hover:bg-white/[0.12]">
                <span>{boutiqueToggleCopy.open}</span>
                <ChevronDown className="h-3.5 w-3.5" />
              </span>
            </button>
          ) : !boutiqueOpen ? (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => {
                  if (onInterceptBoutiqueOpen) {
                    trackVipEvent({
                      event_name: "boutique_open",
                      category: "commerce",
                      label: "home_locked_to_ai_chat",
                    });
                    onInterceptBoutiqueOpen();
                    return;
                  }
                  setBoutiqueOpen(true);
                  trackVipEvent({
                    event_name: "boutique_open",
                    category: "commerce",
                    label: "locked_preview_cta",
                  });
                }}
                className="group relative flex w-full flex-col items-center justify-center overflow-hidden rounded-[26px] border border-amber-200/15 bg-gradient-to-b from-[#0d111a]/95 via-[#090d16]/98 to-[#070a11] px-6 py-10 text-center shadow-[0_24px_60px_-28px_rgba(0,0,0,0.85)] transition duration-500 hover:border-amber-200/35 hover:shadow-[0_28px_70px_-26px_rgba(212,175,55,0.16)] sm:py-12"
              >
                {/* Ultra-subtle top hairline */}
                <div className="pointer-events-none absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-amber-200/35 to-transparent opacity-80 transition duration-500 group-hover:via-amber-200/60" />

                {/* Discreet ambient warm halo behind the golden emblem */}
                <div className="pointer-events-none absolute left-1/2 top-[44%] h-40 w-40 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-300/[0.08] blur-3xl transition duration-700 group-hover:scale-110 group-hover:bg-amber-300/[0.13]" />

                {/* Sculpted gold ApazPlayer bird-play emblem with masked shimmer */}
                <div className="relative mb-5 flex h-20 w-24 items-center justify-center transition duration-500 group-hover:scale-[1.04]">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 72 64"
                    fill="none"
                    className="h-16 w-[72px] drop-shadow-[0_10px_24px_rgba(212,175,55,0.22)]"
                    aria-hidden="true"
                  >
                    <defs>
                      <linearGradient id="vipGoldWing" x1="5" y1="7" x2="39" y2="40" gradientUnits="userSpaceOnUse">
                        <stop stopColor="#FFF3C4" />
                        <stop offset="0.52" stopColor="#DFBA57" />
                        <stop offset="1" stopColor="#9C7222" />
                      </linearGradient>
                      <linearGradient id="vipGoldBody" x1="62" y1="22" x2="17" y2="55" gradientUnits="userSpaceOnUse">
                        <stop stopColor="#FBEAB0" />
                        <stop offset="0.45" stopColor="#D4AF37" />
                        <stop offset="1" stopColor="#8F671B" />
                      </linearGradient>
                      <linearGradient id="vipGoldTail" x1="5" y1="27" x2="29" y2="44" gradientUnits="userSpaceOnUse">
                        <stop stopColor="#C89D32" />
                        <stop offset="1" stopColor="#7C5616" />
                      </linearGradient>
                      <linearGradient id="vipGoldShine" x1="0" y1="0" x2="26" y2="0" gradientUnits="userSpaceOnUse">
                        <stop stopColor="#FFFFFF" stopOpacity="0" />
                        <stop offset="0.5" stopColor="#FFFBEA" stopOpacity="0.95" />
                        <stop stopColor="#FFFFFF" stopOpacity="0" />
                      </linearGradient>
                      <mask id="vipGoldPlayMask">
                        <path fill="white" d="M0 0h72v64H0z" />
                        <path fill="black" d="m35 32 10 5-10 5z" />
                      </mask>
                      <mask id="vipGoldBirdMask">
                        <path d="M5 7c15 2 29 10 37 22L28 38C25 24 13 18 5 7Z" fill="white" />
                        <path d="m5 27 24 9-8 8C14 40 9 34 5 27Z" fill="white" />
                        <path d="m12 57 14-21 10-6 5-7c4-6 12-6 16 1l10 5-12 3c-4 10-15 17-30 18L12 57Z" fill="white" mask="url(#vipGoldPlayMask)" />
                      </mask>
                    </defs>

                    {/* Base brushed champagne gold emblem */}
                    <path d="M5 7c15 2 29 10 37 22L28 38C25 24 13 18 5 7Z" fill="url(#vipGoldWing)" />
                    <path d="m5 27 24 9-8 8C14 40 9 34 5 27Z" fill="url(#vipGoldTail)" />
                    <path d="m12 57 14-21 10-6 5-7c4-6 12-6 16 1l10 5-12 3c-4 10-15 17-30 18L12 57Z" fill="url(#vipGoldBody)" mask="url(#vipGoldPlayMask)" />

                    {/* Metallic shimmer sweep strictly clipped to the bird */}
                    <g mask="url(#vipGoldBirdMask)">
                      <rect
                        x="0"
                        y="0"
                        width="28"
                        height="68"
                        fill="url(#vipGoldShine)"
                        className="vip-gold-sheen"
                      />
                    </g>

                    {/* Subtle warm highlight inside the play cutout */}
                    <path
                      d="m35 32 10 5-10 5z"
                      stroke="#FDE68A"
                      strokeOpacity="0.45"
                      strokeWidth="0.65"
                      strokeLinejoin="round"
                    />

                    {/* Two tiny discreet jewelry glints */}
                    <path
                      d="M52 17L53.1 20.4L56.5 21.5L53.1 22.6L52 26L50.9 22.6L47.5 21.5L50.9 20.4L52 17Z"
                      fill="#FFF8DC"
                      className="vip-gold-glint"
                    />
                    <path
                      d="M16 9L16.75 11.25L19 12L16.75 12.75L16 15L15.25 12.75L13 12L15.25 11.25L16 9Z"
                      fill="#FDE68A"
                      className="vip-gold-glint-2"
                    />
                  </svg>
                </div>

                {/* Minimal title */}
                <h2 className="relative text-lg font-medium tracking-[0.02em] text-white/95 sm:text-[21px]">
                  {lang === "fr"
                    ? "Pass VIP"
                    : lang === "es"
                      ? "Pases VIP"
                      : lang === "pt"
                        ? "Passes VIP"
                        : lang === "de"
                          ? "VIP-Pässe"
                          : lang === "it"
                            ? "Pass VIP"
                            : lang === "nl"
                              ? "VIP-passen"
                              : lang === "ar"
                                ? "باقات VIP"
                                : lang === "ja"
                                  ? "VIPパス"
                                  : lang === "zh"
                                    ? "VIP 通行证"
                                    : lang === "ru"
                                      ? "VIP-пропуска"
                                      : "VIP Passes"}
                </h2>

                {/* Discreet invitation cue */}
                <span className="relative mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium tracking-[0.08em] text-amber-200/75 uppercase transition duration-300 group-hover:text-amber-100">
                  <span>
                    {lang === "fr"
                      ? "Découvrir"
                      : lang === "es"
                        ? "Descubrir"
                        : lang === "pt"
                          ? "Descobrir"
                          : lang === "de"
                            ? "Entdecken"
                            : lang === "it"
                              ? "Scopri"
                              : lang === "nl"
                                ? "Ontdek"
                                : lang === "ar"
                                  ? "اكتشف"
                                  : lang === "ja"
                                    ? "見る"
                                    : lang === "zh"
                                      ? "探索"
                                      : lang === "ru"
                                        ? "Открыть"
                                        : "Discover"}
                  </span>
                  <ChevronRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5" />
                </span>
              </button>

              {bonusAvailable && (
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={handleTriggerBonus}
                    className="text-[11px] font-medium text-amber-200/70 underline-offset-4 transition hover:text-amber-100 hover:underline"
                  >
                    {croCopy.previewOrTry24h}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div key={`vip-open-${giftBurstKey}`} className="xmas-unwrap-reveal relative space-y-4 border-t border-white/[0.08] pt-6">
              {giftBurstKey > 0 && (
                <div aria-hidden="true" className="pointer-events-none absolute left-0 top-4 z-30 h-12 w-12">
                  {[
                    { ch: "✦", bx: "-46px", by: "-58px", br: "140deg", col: "#fde047", sz: "14px", dl: "0ms" },
                    { ch: "❄", bx: "-12px", by: "-72px", br: "190deg", col: "#e0f2fe", sz: "12px", dl: "40ms" },
                    { ch: "✦", bx: "34px", by: "-78px", br: "-150deg", col: "#fbbf24", sz: "15px", dl: "20ms" },
                    { ch: "✧", bx: "74px", by: "-56px", br: "120deg", col: "#fef08a", sz: "13px", dl: "60ms" },
                    { ch: "❄", bx: "102px", by: "-30px", br: "-180deg", col: "#ffffff", sz: "11px", dl: "30ms" },
                    { ch: "✦", bx: "124px", by: "-8px", br: "200deg", col: "#f87171", sz: "12px", dl: "50ms" },
                    { ch: "✧", bx: "96px", by: "26px", br: "140deg", col: "#34d399", sz: "13px", dl: "70ms" },
                    { ch: "✦", bx: "64px", by: "44px", br: "-130deg", col: "#fde047", sz: "11px", dl: "40ms" },
                    { ch: "❄", bx: "24px", by: "52px", br: "170deg", col: "#bae6fd", sz: "12px", dl: "80ms" },
                    { ch: "✦", bx: "-28px", by: "36px", br: "-160deg", col: "#fb7185", sz: "12px", dl: "55ms" },
                    { ch: "✧", bx: "-52px", by: "-14px", br: "130deg", col: "#fde68a", sz: "13px", dl: "35ms" },
                    { ch: "✦", bx: "152px", by: "-42px", br: "160deg", col: "#fde047", sz: "11px", dl: "90ms" },
                  ].map((p, i) => (
                    <span
                      key={i}
                      className="xmas-burst-particle"
                      style={{
                        ["--bx" as string]: p.bx,
                        ["--by" as string]: p.by,
                        ["--br" as string]: p.br,
                        color: p.col,
                        fontSize: p.sz,
                        animationDelay: p.dl,
                        textShadow: `0 0 8px ${p.col}`,
                      }}
                    >
                      {p.ch}
                    </span>
                  ))}
                </div>
              )}
              {(me?.bonus?.claim?.status === "active" || me?.bonus?.claim?.status === "expired") && (
                <div className="rounded-2xl border border-amber-300/30 bg-amber-300/[0.08] px-4 py-3 text-xs font-medium leading-relaxed text-amber-100 sm:text-sm">
                  {me.bonus.claim.status === "active"
                    ? me.device?.effective_status === "lifetime"
                      ? (
                          {
                            fr: "Votre Licence À Vie et votre Pass VIP sont bien actifs — merci pour votre confiance ! Vous pouvez prolonger à tout moment avec un Pass 3, 6 ou 12 mois.",
                            en: "Your Lifetime License and VIP Pass are both active — thank you for your trust! You can extend anytime with a 3, 6, or 12-month Pass.",
                            es: "Tu Licencia de por Vida y tu Pase VIP están activos — ¡gracias por tu confianza! Puedes ampliar en cualquier momento con un Pase de 3, 6 o 12 meses.",
                            pt: "Sua Licença Vitalícia e seu Passe VIP estão ativos — obrigado pela confiança! Você pode estender a qualquer momento com um Passe de 3, 6 ou 12 meses.",
                            de: "Deine Lifetime-Lizenz und dein VIP-Pass sind aktiv — vielen Dank für dein Vertrauen! Du kannst jederzeit mit einem 3-, 6- oder 12-Monats-Pass verlängern.",
                            it: "La tua Licenza a Vita e il tuo Pass VIP sono attivi — grazie per la fiducia! Puoi estendere in qualsiasi momento con un Pass da 3, 6 o 12 mesi.",
                            nl: "Je Lifetime-licentie en VIP-pas zijn actief — bedankt voor je vertrouwen! Je kunt op elk moment verlengen met een 3-, 6- of 12-maandenpas.",
                            ar: "رخصتك مدى الحياة وباقة VIP الخاصة بك مفعّلتان — شكراً لثقتك! يمكنك التمديد في أي وقت بباقة 3 أو 6 أو 12 شهراً.",
                            ja: "ライフタイムライセンスとVIPパスはどちらも有効です — ご利用ありがとうございます！いつでも3・6・12ヶ月パスで延長できます。",
                            zh: "您的终身许可证和 VIP 通行证均已激活 — 感谢您的信任！您随时可以选择 3、6 或 12 个月通行证续费。",
                            ru: "Ваша пожизненная лицензия и VIP-пасс активны — спасибо за доверие! Вы можете продлить доступ в любое время на 3, 6 или 12 месяцев.",
                          } as Record<PanelLang, string>
                        )[lang] || croCopy.upsellActive
                      : croCopy.upsellActive
                    : croCopy.upsellExpired}
                </div>
              )}
              <div className="flex flex-col items-center gap-3 px-1 text-center">
                <div className="flex flex-col items-center gap-2">
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <div
                      aria-hidden="true"
                      className={`${giftBurstKey > 0 ? "xmas-santa-pop" : ""} relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-red-400/40 bg-gradient-to-br from-red-500/30 via-rose-500/20 to-amber-300/20 text-xl shadow-[0_0_22px_-6px_rgba(239,68,68,0.6)]`}
                    >
                      <span className="leading-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.45)]">🎅</span>
                      <span className="pointer-events-none absolute -right-1 -top-1 text-[10px] leading-none text-amber-200 drop-shadow-[0_0_6px_rgba(253,224,71,0.95)]">
                        ✦
                      </span>
                    </div>
                    <h2 className="bg-gradient-to-r from-white via-amber-100 to-amber-200 bg-clip-text text-lg font-bold tracking-tight text-transparent sm:text-xl">
                      {boutiqueToggleCopy.title}
                    </h2>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full border border-red-400/35 bg-gradient-to-r from-red-500/20 to-amber-400/15 px-2.5 py-0.5 text-[10.5px] font-semibold text-amber-100 shadow-[0_0_14px_-6px_rgba(248,113,113,0.7)]">
                      <span>{flashSale.active ? "🔥" : "🎄"}</span>
                      <span>{flashBadgeText}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2.5 py-0.5 text-[10.5px] font-medium text-emerald-200">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      {(
                        {
                          fr: "Activé dans la journée · 7j/7",
                          en: "Activated same day · 7/7",
                          es: "Activado en el mismo día · 7/7",
                          pt: "Ativado no mesmo dia · 7/7",
                          de: "Am selben Tag aktiviert · 7/7",
                          it: "Attivato in giornata · 7/7",
                          nl: "Dezelfde dag geactiveerd · 7/7",
                          ar: "تفعيل خلال نفس اليوم · 7/7",
                          ja: "当日中に有効化 · 年中無休",
                          zh: "当天激活 · 7天在线",
                          ru: "Активация в течение дня · 7/7",
                        } as Record<PanelLang, string>
                      )[lang]}
                    </span>
                  </div>
                  {boutiqueToggleCopy.sub && (
                    <p className="mt-0.5 text-xs text-[#8e9bb5]">{boutiqueToggleCopy.sub}</p>
                  )}
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <div className="inline-flex rounded-full border border-white/12 bg-black/40 p-0.5 text-[11px] backdrop-blur-md">
                    <button
                      type="button"
                      onClick={() => {
                        setPassViewMode("podium");
                        trackVipEvent({
                          event_name: "podium_view_toggle",
                          category: "commerce",
                          label: "podium",
                        });
                      }}
                      className={`rounded-full px-3 py-1 font-semibold transition ${
                        passViewMode === "podium"
                          ? "bg-white text-[#060911]"
                          : "text-[#9fb0c9] hover:text-white"
                      }`}
                    >
                      Podium
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPassViewMode("grid");
                        trackVipEvent({
                          event_name: "podium_view_toggle",
                          category: "commerce",
                          label: "grid",
                        });
                      }}
                      className={`rounded-full px-3 py-1 font-semibold transition ${
                        passViewMode === "grid"
                          ? "bg-white text-[#060911]"
                          : "text-[#9fb0c9] hover:text-white"
                      }`}
                    >
                      {(
                        {
                          fr: "Grille",
                          en: "Grid",
                          es: "Cuadrícula",
                          pt: "Grade",
                          de: "Raster",
                          it: "Griglia",
                          nl: "Raster",
                          ar: "شبكة",
                          ja: "グリッド",
                          zh: "网格",
                          ru: "Сетка",
                        } as Record<PanelLang, string>
                      )[lang]}
                    </button>
                  </div>
                  {cartItems.length > 0 && (
                    <button
                      type="button"
                      onClick={onOpenCart}
                      className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#060911] transition hover:bg-white/90"
                    >
                      <ShoppingBag className="h-3.5 w-3.5" />
                      <span>
                        {shop.boutiqueCartBtn(cartItems.reduce((acc, i) => acc + i.quantity, 0))}
                      </span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setBoutiqueOpen(false);
                      trackVipEvent({
                        event_name: "boutique_close",
                        category: "commerce",
                        label: "header_toggle",
                      });
                    }}
                    aria-expanded={true}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.05] px-3.5 py-1.5 text-xs font-medium text-[#c5d9e8] transition hover:border-white/25 hover:bg-white/[0.1] hover:text-white"
                  >
                    <span>{boutiqueToggleCopy.close}</span>
                    <ChevronDown className="h-3.5 w-3.5 rotate-180" />
                  </button>
                </div>
              </div>

          {passViewMode === "podium" ? (
            <VipPassPodiumCarousel
              lang={lang}
              cartItems={cartItems}
              vipPassStock={me?.vip_pass_stock ?? null}
              onAddToCart={onAddToCart}
              onOpenCart={onOpenCart}
              onOpenCatalogue={onOpenCatalogue}
              fmtEur={fmtEur}
              localPrice={localPrice}
              perMonthLabel={croCopy.perMonth}
              saveAmountLabel={croCopy.saveAmount}
              choosePassLabel={croCopy.choosePass}
              inCartAddOneLabel={shop.inCartAddOne}
              viewCartLabel={shop.viewBoutiqueCart}
              catalogueBtnLabel={catCopy.bannerBtn}
              catalogueAriaLabel={catCopy.cardAria}
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
              const realSavingsCents = Math.max(0, pack.compareAtCents - pack.priceCents);
              return (
                <div
                  key={pack.code}
                  className={`group flex h-full flex-col rounded-[26px] border p-5 backdrop-blur-2xl transition duration-300 ${
                    pack.highlighted
                      ? "border-amber-300/45 bg-gradient-to-b from-amber-300/[0.06] via-white/[0.03] to-white/[0.015] shadow-[0_20px_50px_-28px_rgba(251,191,36,0.35)]"
                      : pack.code === "b2c_home_10"
                        ? "border-sky-300/25 bg-gradient-to-b from-sky-300/[0.04] via-white/[0.025] to-white/[0.015] hover:border-sky-300/45"
                        : "border-white/[0.09] bg-white/[0.025] hover:border-[#7dede5]/35 hover:bg-white/[0.04]"
                  }`}
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => onOpenCatalogue(pack.code)}
                      aria-label={catCopy.cardAria}
                      className="relative mb-4 block w-full aspect-[16/9] overflow-hidden rounded-2xl border border-white/[0.08] bg-black/30 text-left focus:outline-none focus:ring-2 focus:ring-amber-300/50"
                    >
                      <img
                        src={pack.image}
                        alt={pack.shortLabel}
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                      />
                    </button>

                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold tracking-wide ${
                          pack.highlighted
                            ? "bg-amber-300 text-[#090d16]"
                            : "border border-white/12 bg-white/[0.05] text-white/75"
                        }`}
                      >
                        {pack.badge}
                      </span>
                      <span className="truncate text-[10.5px] font-medium uppercase tracking-[0.12em] text-[#8ba3be]">
                        {pack.productTag}
                      </span>
                    </div>

                    <h3
                      className={`mt-2.5 text-lg font-extrabold tracking-tight ${
                        pack.code === "b2c_pro_20"
                          ? "text-amber-300"
                          : pack.code === "b2c_home_10"
                            ? "text-sky-300"
                            : "text-[#7dede5]"
                      }`}
                    >
                      {pack.shortLabel}
                    </h3>

                    {/* Clean Apple-style price block */}
                    <div className="mt-2 flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                      <span
                        className={`text-[30px] leading-none font-semibold tracking-[-0.02em] ${
                          pack.highlighted ? "text-amber-100" : "text-white"
                        }`}
                      >
                        {localPrice(pack.priceCents) || priceStr}
                      </span>
                      {pack.compareAtCents > pack.priceCents && (
                        <span className="text-xs font-normal text-white/35 line-through">
                          {localPrice(pack.compareAtCents) || compareStr}
                        </span>
                      )}
                      {localPrice(pack.priceCents) && (
                        <span className="rounded-full border border-white/12 bg-white/[0.05] px-2 py-0.5 text-[10.5px] font-medium text-white/75">
                          ≈ {priceStr}
                        </span>
                      )}
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[11.5px]">
                      <span className="text-[#8ba3be]">{croCopy.trustNoCharge}</span>
                      {realSavingsCents > 0 && (
                        <span className="rounded-full border border-emerald-400/25 bg-emerald-400/12 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-200">
                          {croCopy.saveAmount(fmtEur(realSavingsCents))}
                        </span>
                      )}
                      {(() => {
                        const stock = me?.vip_pass_stock;
                        const avail =
                          stock?.tracking_enabled &&
                          stock.passes_available &&
                          typeof stock.passes_available[pack.code] === "number"
                            ? stock.passes_available[pack.code]
                            : null;
                        if (
                          avail === null ||
                          avail > 5 ||
                          (!stock?.show_stock && avail > 0)
                        ) {
                          return null;
                        }
                        const stockCopy = getVipStockCopy(lang);
                        return (
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${
                              avail <= 0
                                ? "border-rose-400/45 bg-rose-500/20 text-rose-200"
                                : avail <= 5
                                  ? "border-amber-300/45 bg-amber-400/15 text-amber-200"
                                  : "border-white/15 bg-white/[0.06] text-[#d5e3f4]"
                            }`}
                          >
                            {avail <= 0 ? stockCopy.soldOut : stockCopy.leftShort(avail)}
                          </span>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Single full-width CTA right under the price */}
                  <div className="mt-4 flex flex-1 flex-col gap-2.5">
                    {(() => {
                      const stock = me?.vip_pass_stock;
                      const avail =
                        stock?.tracking_enabled &&
                        stock.passes_available &&
                        typeof stock.passes_available[pack.code] === "number"
                          ? stock.passes_available[pack.code]
                          : null;
                      const qty = cartItems.find((i) => i.code === pack.code)?.quantity || 0;
                      const isSoldOut = avail !== null && avail <= 0;
                      const isMaxInCart = avail !== null && qty >= avail;
                      const stockCopy = getVipStockCopy(lang);
                      return (
                        <button
                          type="button"
                          disabled={isSoldOut || isMaxInCart}
                          onClick={() => {
                            if (isSoldOut || isMaxInCart) return;
                            trackVipEvent({
                              event_name: "cart_add",
                              category: "commerce",
                              label: pack.code,
                              metadata: {
                                source: "pass_card",
                                price_cents: pack.priceCents,
                                months: pack.months,
                              },
                            });
                            onAddToCart({
                              code: pack.code,
                              label: pack.shortLabel,
                              subtitle: pack.productTag,
                              image: pack.image,
                              unitCents: pack.priceCents,
                              currency: pack.currency,
                              isLicense: false,
                            });
                            onOpenCart();
                          }}
                          className={`flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-[13px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-55 ${
                            isSoldOut
                              ? "border border-rose-400/35 bg-rose-500/15 text-rose-200"
                              : pack.highlighted
                                ? "bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-300 text-[#090d16] shadow-[0_12px_26px_-10px_rgba(251,191,36,0.55)] hover:brightness-105"
                                : "border border-white/15 bg-white/[0.07] text-white hover:border-[#7dede5]/45 hover:bg-white/[0.12]"
                          }`}
                        >
                          <span className="truncate">
                            {isSoldOut
                              ? stockCopy.outOfStock
                              : isMaxInCart
                                ? stockCopy.maxReached(qty)
                                : qty > 0
                                  ? shop.inCartAddOne(qty)
                                  : (() => {
                                      const baseLabel = (
                                        {
                                          fr: "Choisir",
                                          en: "Select",
                                          es: "Elegir",
                                          pt: "Escolher",
                                          de: "Auswählen",
                                          it: "Scegli",
                                          nl: "Kiezen",
                                          ar: "اختيار",
                                          ja: "選択",
                                          zh: "选择",
                                          ru: "Выбрать",
                                        } as Record<PanelLang, string>
                                      )[lang];
                                      return `${baseLabel} · ${priceStr}`;
                                    })()}
                          </span>
                        </button>
                      );
                    })()}
                    {cartItems.some((i) => i.code === pack.code) && (
                      <button
                        type="button"
                        onClick={onOpenCart}
                        className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/12 bg-white/[0.05] py-2 text-xs font-medium text-[#dce8f5] transition hover:bg-white/[0.1]"
                      >
                        {shop.viewBoutiqueCart}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onOpenCatalogue(pack.code)}
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#7dede5]/20 bg-[#7dede5]/[0.05] py-1.5 text-[11px] font-medium text-[#7dede5] transition hover:border-[#7dede5]/40 hover:bg-[#7dede5]/[0.1] hover:text-[#b2f5f0]"
                    >
                      <span>{catCopy.bannerBtn}</span>
                      <ArrowRight className="h-3 w-3" />
                    </button>

                    <div className="flex flex-1 flex-col justify-between space-y-2.5 rounded-2xl border border-white/[0.07] bg-black/25 p-3.5 text-left">
                      <div className="space-y-2.5">
                        {pack.description && (
                          <p className="text-[11.5px] leading-relaxed text-[#94a8c0]">
                            {pack.description}
                          </p>
                        )}
                        {pack.highlights && pack.highlights.length > 0 ? (
                          <ul className="space-y-1.5 text-[11px] text-[#b4c8df]">
                            {pack.highlights.map((item) => (
                              <li key={item} className="flex items-start gap-2">
                                <CheckCircle2
                                  className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                                    pack.code === "b2c_pro_20"
                                      ? "text-amber-300"
                                      : pack.code === "b2c_home_10"
                                        ? "text-sky-300"
                                        : "text-[#7dede5]"
                                  }`}
                                />
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-[11px] font-medium text-[#c5d9e8]">
                            {pack.platformsSummary}
                          </p>
                        )}
                      </div>
                      <div className="inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-full border border-amber-300/25 bg-amber-300/[0.08] px-2.5 py-1 text-[10.5px] font-medium text-amber-100">
                        <Gift className="h-3 w-3 shrink-0 text-amber-300" />
                        <span>
                          {pack.code === "b2c_pro_20"
                            ? lang === "fr"
                              ? "+ 2 Licences À Vie offertes (31,98 €)"
                              : "+ 2 free Lifetime Licenses (€31.98)"
                            : pack.code === "b2c_home_10"
                              ? lang === "fr"
                                ? "+ 2 Licences 1 An offertes (19,98 €)"
                                : "+ 2 free 1-Year Licenses (€19.98)"
                              : dev &&
                                  dev.effective_status !== "active_1y" &&
                                  dev.effective_status !== "active_lifetime"
                                ? lang === "fr"
                                  ? "+ 2 Licences 1 An offertes (19,98 €)"
                                  : "+ 2 free 1-Year Licenses (€19.98)"
                                : lang === "fr"
                                  ? "+ 1 Licence 1 An offerte (9,99 €)"
                                  : "+ 1 free 1-Year License (€9.99)"}
                        </span>
                      </div>
                      {localCurrency && (
                        <p className="text-[10px] text-[#7e8ea8]">
                          {(LOCAL_CURRENCY_NOTE[lang] || LOCAL_CURRENCY_NOTE.fr)(localCurrency.currency)}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          )}

          <div className="grid justify-items-center gap-2 rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.05] px-4 py-3 text-center text-[11.5px] font-medium text-emerald-100 sm:grid-cols-3">
            <span className="inline-flex items-center justify-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-300" />{croCopy.trustNoCharge}</span>
            <span className="inline-flex items-center justify-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-300" />{croCopy.trustGuarantee}</span>
            <span className="inline-flex items-center justify-center gap-1.5"><Lock className="h-3.5 w-3.5 shrink-0 text-emerald-300" />{croCopy.trustSecure}</span>
          </div>
            </div>
          )}
        </section>
      )}

      {!onlyBoutiqueSection && (
        <>
      {/* SECTION 1 : Mes Playlists */}
      {dev && (
        <div id="member-playlists-section" className="order-5 scroll-mt-6 space-y-5">
        <MemberPlaylistsSection
          lang={lang}
          platform={dev.platform}
          effectiveStatus={dev.effective_status}
          localSourcesCount={dev.local_sources_count}
          initialTotalCount={dev.playlists_count + dev.local_sources_count}
          onCloudCountChange={setCloudCountOverride}
          freeYearClaimable={Boolean(dev.free_year_claimable && !freeYearClaimedThisSession)}
          onJumpToFreeYear={() => {
            void handleClaimFreeMonthInline("discreet_no_playlist_link");
          }}
          onFreeMonthAutoActivated={() => {
            setFreeYearClaimedThisSession(true);
            onDeviceLinked?.();
          }}
          bonusAvailable={bonusAvailable}
          onOpenBonus={handleTriggerBonus}
          voucherAvailable={voucherAvailable}
          onOpenVoucher={handleTriggerExternalVoucher}
          onExploreLicenses={() => {
            document
              .getElementById("member-licenses-section")
              ?.scrollIntoView({ behavior: "smooth", block: "start" });
          }}
          onExploreVipPasses={(source) => {
            if (hideBoutiqueSection) {
              onOpenMessages();
              return;
            }
            setBoutiqueOpen(true);
            trackVipEvent({
              event_name: "boutique_open",
              category: "commerce",
              label: source,
            });
            setTimeout(() => {
              document
                .getElementById("member-boutique-section")
                ?.scrollIntoView({ behavior: "smooth", block: "start" });
            }, 80);
          }}
        />
        </div>
      )}

      {/* SECTION 2 : Licences ApazPlayer */}
      {dev && dev.effective_status !== "active_lifetime" && (
        <section id="member-licenses-section" className="order-8 scroll-mt-6 space-y-4">
          {licenseErr && (
            <div className="rounded-2xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-200">
              {licenseErr}
            </div>
          )}

          <PromoCountdown />

          <div className="grid gap-4 sm:grid-cols-2">
            {(() => {
              const is1yAlreadyActive = dev.effective_status === "active_1y";
              return (
                <div
                  id="member-license-1y"
                  className={`group flex scroll-mt-24 flex-col justify-between overflow-hidden rounded-[26px] border p-5 backdrop-blur-2xl transition sm:p-6 ${
                    is1yAlreadyActive
                      ? "border-emerald-400/30 bg-emerald-500/[0.04]"
                      : "border-white/[0.09] bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.045]"
                  }`}
                >
                  <div>
                    <div className="mb-4 aspect-[16/9] overflow-hidden rounded-2xl border border-white/[0.07] bg-black/30">
                      <img
                        src={getLicenseImagePath("b2c_1y", lang)}
                        alt={shop.license1yTitle}
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-start gap-2">
                      {is1yAlreadyActive ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" />
                          {c.status1y}
                        </span>
                      ) : (
                        <span className="inline-flex shrink-0 items-center rounded-full border border-white/[0.1] bg-white/[0.06] px-2.5 py-0.5 text-[10.5px] font-medium text-[#c5d9e8]">
                          {shop.license1yPromo}
                        </span>
                      )}
                    </div>
                    <ul className="mt-3 space-y-1.5 text-xs text-[#a9bdd4]">
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-300/85" />
                        <span>{shop.license1yFeatDevices}</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-300/85" />
                        <span>{shop.license1yFeatPlaylists}</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-sky-300/85" />
                        <span>{shop.licenseFeatCloudSync}</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-cyan-300/90" />
                        <span>{shop.licenseFeatUpdates}</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-amber-300/85" />
                        <span>{shop.license1yFeatCatalog}</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-violet-300/85" />
                        <span>{shop.licenseFeatFriends}</span>
                      </li>
                    </ul>
                    <div className="mt-5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                      <span className="text-3xl font-semibold tracking-tight text-white">
                        {lang === "en" || lang === "ja" || lang === "zh" ? "5.99 €" : "5,99 €"}
                      </span>
                      <span className="text-sm text-[#7e8ea8] line-through">
                        {lang === "en" || lang === "ja" || lang === "zh" ? "9.99 €" : "9,99 €"}
                      </span>
                      {localPrice(599) && (
                        <span className="rounded-full border border-amber-300/25 bg-amber-300/10 px-2 py-0.5 text-[11px] font-semibold text-amber-200">
                          {localPrice(599)}
                        </span>
                      )}
                      <span className="text-xs text-[#7e8ea8]">{shop.oneTimePayment}</span>
                    </div>
                    {localCurrency && (
                      <p className="mt-1 text-[10px] text-[#6e7e99]">
                        {(LOCAL_CURRENCY_NOTE[lang] || LOCAL_CURRENCY_NOTE.fr)(localCurrency.currency)}
                      </p>
                    )}
                  </div>
                  <div className="mt-5">
                    {is1yAlreadyActive ? (
                      <div className="flex w-full items-center justify-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/15 py-2.5 text-xs font-semibold text-emerald-200">
                        <ShieldCheck className="h-4 w-4 text-emerald-300" />
                        {c.status1y}
                        {dev.days_remaining !== null ? ` · ${shop.trialDaysLeft(dev.days_remaining)}` : ""}
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={licenseBusy !== null}
                        onClick={() => handleMemberLicenseCheckout("b2c_1y")}
                        className="flex w-full items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.06] py-2.5 text-xs font-semibold text-white transition hover:border-white/30 hover:bg-white/[0.12] active:scale-[0.99] disabled:opacity-50"
                      >
                        <CreditCard className="h-3.5 w-3.5 opacity-80" />
                        {licenseBusy === "b2c_1y" ? shop.redirecting : shop.license1yBtn}
                      </button>
                    )}
                  </div>
                </div>
              );
            })()}

            <div className="group relative flex flex-col justify-between overflow-hidden rounded-[26px] border border-[#7dede5]/30 bg-gradient-to-b from-cyan-400/[0.08] via-[#091829]/80 to-[#060c18]/90 p-5 shadow-[0_20px_50px_-28px_rgba(64,186,255,0.45),inset_0_1px_0_rgba(255,255,255,0.1)] backdrop-blur-2xl transition hover:border-[#7dede5]/45 sm:p-6">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-[#7dede5]/60 to-transparent"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-cyan-400/15 blur-3xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -left-10 bottom-10 h-28 w-28 rounded-full bg-amber-400/[0.08] blur-3xl"
              />
              <div className="relative">
                <div className="mb-4 aspect-[16/9] overflow-hidden rounded-2xl border border-white/[0.1] bg-black/30">
                  <img
                    src={getLicenseImagePath("b2c_lifetime", lang)}
                    alt={shop.licenseLifetimeTitle}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-[10.5px] font-semibold text-emerald-300">
                    <CheckCircle2 className="h-3 w-3" />
                    {c.statusLifetime}
                  </span>
                  {shop.licenseLifetimePromo && (
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <span className="inline-flex items-center rounded-full border border-[#7dede5]/30 bg-[#7dede5]/12 px-2.5 py-0.5 text-[10.5px] font-medium text-[#9ef2eb]">
                        {shop.licenseLifetimePromo}
                      </span>
                    </div>
                  )}
                </div>
                <ul className="mt-3 space-y-1.5 text-xs text-[#c2d8ec]">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#7dede5]" />
                    <span>{shop.licenseLifetimeFeatDevices}</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#7dede5]" />
                    <span>{shop.licenseLifetimeFeatPlaylists}</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-sky-300" />
                    <span>{shop.licenseFeatCloudSync}</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
                    <span>{shop.licenseFeatUpdates}</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                    <span>{shop.licenseLifetimeFeatCatalog}</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-violet-300" />
                    <span>{shop.licenseFeatFriends}</span>
                  </li>
                </ul>
                <div className="mt-5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                  <span className="text-3xl font-semibold tracking-tight text-white">
                    {lang === "en" || lang === "ja" || lang === "zh" ? "9.99 €" : "9,99 €"}
                  </span>
                  <span className="text-sm text-[#7e8ea8] line-through">
                    {lang === "en" || lang === "ja" || lang === "zh" ? "15.99 €" : "15,99 €"}
                  </span>
                  {localPrice(999) && (
                    <span className="rounded-full border border-amber-300/25 bg-amber-300/10 px-2 py-0.5 text-[11px] font-semibold text-amber-200">
                      {localPrice(999)}
                    </span>
                  )}
                  <span className="text-xs text-[#8ea5bf]">{shop.oneTimePayment}</span>
                </div>
                {localCurrency && (
                  <p className="mt-1 text-[10px] text-[#7e8ea8]">
                    {(LOCAL_CURRENCY_NOTE[lang] || LOCAL_CURRENCY_NOTE.fr)(localCurrency.currency)}
                  </p>
                )}
              </div>
              <div className="relative mt-5">
                <div className="apaz-cta-halo w-full">
                  <button
                    type="button"
                    disabled={licenseBusy !== null}
                    onClick={() => handleMemberLicenseCheckout("b2c_lifetime")}
                    className="flex w-full items-center justify-center gap-2 rounded-full bg-white py-2.5 text-xs font-semibold text-[#060911] transition hover:bg-white/95 active:scale-[0.99] disabled:opacity-50"
                  >
                    <CreditCard className="h-3.5 w-3.5 opacity-80" />
                    {licenseBusy === "b2c_lifetime" ? shop.redirecting : shop.licenseLifetimeBtn}
                  </button>
                </div>
              </div>
            </div>
          </div>
          <p className="pt-0.5 text-center text-[11px] tracking-wide text-[#70839e]">
            PS5 · Android TV · Mobile · Windows
          </p>
        </section>
      )}

      {/* Subtle Apple-style collapsed pill for official releases */}
      <div className="order-[9]">
        <AppDownloadsSection
          lang={lang}
          collapsible
          defaultOpen={false}
          compactTrigger
        />
      </div>

      {/* Discreet mysterious spotlight teaser to open the VIP Pass catalogue */}
      {dev && !me?.vip_region_blocked && me?.vip_passes_visible !== false && (
        <div className="order-6">
          <VipCatalogueSpotlightTeaser
            lang={lang}
            onOpen={() => onOpenCatalogue("b2c_vip_1m", "home_spotlight_teaser")}
          />
        </div>
      )}

      {/* Compact centered 14-day refund guarantee row — only visible after a paid license or VIP Pass purchase */}
      {hasPaidPurchase && (
      <section className="order-[13] flex flex-col items-center justify-center gap-2.5 rounded-[24px] border border-white/[0.08] bg-white/[0.025] px-5 py-4 text-center backdrop-blur-2xl sm:px-6">
        <div className="inline-flex items-center justify-center gap-2 text-xs font-semibold text-emerald-200">
          <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-300" />
          <span>{refundCopy.badge}</span>
        </div>
        <button
          type="button"
          onClick={() => {
            trackVipEvent({
              event_name: "refund_request_click",
              category: "refund",
              label: "guarantee_button",
            });
            onOpenMessages({
              subject: refundCopy.msgSubject,
              body: refundCopy.msgBody,
            });
          }}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border border-white/12 bg-white/[0.05] px-4 py-2 text-xs font-semibold text-white transition hover:border-emerald-400/40 hover:bg-emerald-400/10 hover:text-emerald-100"
        >
          <RotateCcw className="h-3.5 w-3.5 text-emerald-300" />
          <span>{refundCopy.btn}</span>
        </button>
      </section>
      )}

      {/* Install ApazPlayer Web App bubble (mobile only, auto-hides when installed) — placed at the very bottom */}
      <div className="order-[14] empty:hidden">
        <VipInstallAppBanner lang={lang} memberCode={me?.code} />
      </div>
        </>
      )}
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
  boutiqueUnlocked = false,
  refundEligible = false,
  defaultName = "",
  defaultEmail,
  defaultPhone = "",
  initialDraft,
  onDraftConsumed,
  onUnreadChanged,
  onContactSaved,
  onRevealVipPass,
  onOpenCatalogue,
  openAiSignal = 0,
  vipIntroMode = false,
}: {
  lang: PanelLang;
  boutiqueUnlocked?: boolean;
  refundEligible?: boolean;
  defaultName?: string;
  defaultEmail: string;
  defaultPhone?: string;
  initialDraft?: { subject: string; body: string } | null;
  onDraftConsumed?: () => void;
  onUnreadChanged: (unread: number) => void;
  onContactSaved?: (contact: { email?: string; phone?: string }) => void;
  onRevealVipPass?: () => void;
  onOpenCatalogue?: () => void;
  openAiSignal?: number;
  vipIntroMode?: boolean;
}) {
  const c = HUB_COPY[lang] || HUB_COPY.fr;
  const shop = MEMBER_COMMERCE_COPY[lang] || MEMBER_COMMERCE_COPY.fr;
  const [threads, setThreads] = useState<MemberThread[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [aiEscalatedToHuman, setAiEscalatedToHuman] = useState(false);
  const [hiddenAiContext, setHiddenAiContext] = useState("");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);

  // New conversation form
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState<"support" | "activation" | "payment" | "bug" | "suggestion">("support");
  const [email, setEmail] = useState(defaultEmail || "");
  const [phone, setPhone] = useState(defaultPhone || "");
  const [contactSavedLocal, setContactSavedLocal] = useState(
    Boolean((defaultEmail || "").trim() || (defaultPhone || "").trim())
  );
  const [body, setBody] = useState("");
  const [newMsgFiles, setNewMsgFiles] = useState<File[]>([]);
  const [newListening, setNewListening] = useState(false);
  const [newInterim, setNewInterim] = useState("");
  // Reply form
  const [replyText, setReplyText] = useState("");
  const [replyListening, setReplyListening] = useState(false);
  const [replyInterim, setReplyInterim] = useState("");
  const [sending, setSending] = useState(false);
  const [escalating, setEscalating] = useState(false);
  const [error, setError] = useState("");
  const [pendingAttachments, setPendingAttachments] = useState<MessageAttachment[]>([]);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [confirmDeleteMsgId, setConfirmDeleteMsgId] = useState<string | null>(null);
  const [deletingMsgId, setDeletingMsgId] = useState<string | null>(null);
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const newFileInputRef = useRef<HTMLInputElement | null>(null);
  const newTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const replyInputRef = useRef<HTMLInputElement | null>(null);
  const deletedMsgIdsRef = useRef<Set<string>>(new Set());
  const threadsReqSeqRef = useRef(0);

  const loadThreads = useCallback(
    async (markReadId?: string) => {
      const reqId = ++threadsReqSeqRef.current;
      try {
        const q = markReadId ? `?mark_read=${encodeURIComponent(markReadId)}` : "";
        const res = await fetch(`/api/vip/messages${q}`, { cache: "no-store" });
        if (!res.ok) return;
        const json = await res.json();
        if (reqId !== threadsReqSeqRef.current) return;
        const rawList: MemberThread[] = Array.isArray(json.threads) ? json.threads : [];
        const list = rawList.map((t) => ({
          ...t,
          messages: (t.messages || []).filter((m) => !deletedMsgIdsRef.current.has(m.id)),
        }));
        setThreads(list);
        onUnreadChanged(list.filter((t) => t.unread_by_user).length);
        if (!selectedId && list.length > 0 && !showNew) {
          setSelectedId(list[0].id);
        }
      } finally {
        if (reqId === threadsReqSeqRef.current) setLoading(false);
      }
    },
    [onUnreadChanged, selectedId, showNew]
  );

  useEffect(() => {
    loadThreads();
  }, [loadThreads]);

  // Track which user message IDs already triggered an auto-reply grace check
  const autoReplyAttemptedRef = useRef<Set<string>>(new Set());

  // Compute whether the active thread is actively waiting for a reply (recent user message)
  const activeWaitingThread = threads.find((t) => t.id === selectedId) || null;
  const lastActiveMsg =
    activeWaitingThread && activeWaitingThread.messages.length > 0
      ? activeWaitingThread.messages[activeWaitingThread.messages.length - 1]
      : null;
  const isActivelyWaitingForReply = Boolean(
    lastActiveMsg &&
      lastActiveMsg.sender === "user" &&
      !stripAiMarkers(lastActiveMsg.body).isEscalatedNote &&
      Date.now() - Date.parse(lastActiveMsg.created_at) < 10 * 60_000
  );

  // Fast 6s polling while awaiting a reply (otherwise 30s) when the Messages tab is visible
  useEffect(() => {
    const intervalMs = isActivelyWaitingForReply ? 6_000 : 30_000;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        loadThreads();
      }
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [loadThreads, isActivelyWaitingForReply]);

  // Automatic AI takeover after a 70s grace period on eligible threads if human support hasn't replied yet
  useEffect(() => {
    if (!activeWaitingThread || !lastActiveMsg) return;
    if (lastActiveMsg.sender !== "user") return;
    if (stripAiMarkers(lastActiveMsg.body).isEscalatedNote) return;
    if (!isThreadAiActive(activeWaitingThread.subject, activeWaitingThread.messages)) return;
    if (autoReplyAttemptedRef.current.has(lastActiveMsg.id)) return;

    const elapsedMs = Date.now() - Date.parse(lastActiveMsg.created_at);
    if (!Number.isFinite(elapsedMs) || elapsedMs > 10 * 60_000) return;

    const delayMs = Math.max(1_000, 70_000 - elapsedMs);
    const ticketId = activeWaitingThread.id;
    const msgId = lastActiveMsg.id;

    const timer = window.setTimeout(async () => {
      if (autoReplyAttemptedRef.current.has(msgId)) return;
      autoReplyAttemptedRef.current.add(msgId);
      try {
        const res = await fetch("/api/vip/messages/auto-reply", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ticket_id: ticketId, lang }),
        });
        if (res.ok) {
          const json = await res.json();
          if (json?.ai_handled) {
            await loadThreads();
          }
        }
      } catch {
        // Silent retry isn't needed; human support still sees the unread message.
      }
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [activeWaitingThread, lastActiveMsg, lang, loadThreads]);

  useEffect(() => {
    if (defaultEmail && !email) setEmail(defaultEmail);
    if (defaultPhone && !phone) setPhone(defaultPhone);
    if ((defaultEmail || "").trim() || (defaultPhone || "").trim()) {
      setContactSavedLocal(true);
    }
  }, [defaultEmail, defaultPhone, email, phone]);

  useEffect(() => {
    if (!initialDraft) return;
    setShowNew(true);
    setAiEscalatedToHuman(true);
    setMobileDetailOpen(true);
    setSubject(initialDraft.subject);
    setBody(initialDraft.body);
    setError("");
    onDraftConsumed?.();
  }, [initialDraft, onDraftConsumed]);

  useEffect(() => {
    if (!openAiSignal) return;
    setShowNew(true);
    setAiEscalatedToHuman(false);
    setMobileDetailOpen(true);
    setError("");
  }, [openAiSignal]);

  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsFullscreen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isFullscreen]);

  const activeThread = threads.find((t) => t.id === selectedId) || null;

  // Auto-scroll only inside the messages list (never the page viewport, which would hide the composer on mobile)
  useEffect(() => {
    if (!activeThread || showNew) return;
    const container = messagesContainerRef.current;
    if (!container) return;
    container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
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

  const subjectPresetsCopy: {
    label: string;
    items: Array<{
      label: string;
      category: "support" | "activation" | "payment" | "bug" | "suggestion";
      vipOnly?: boolean;
      refundOnly?: boolean;
    }>;
  } =
    lang === "en"
      ? {
          label: "Choose a topic (optional):",
          items: [
            { label: "VIP Pass & Offers", category: "payment", vipOnly: true },
            { label: "Activation / License", category: "activation" },
            { label: "Connection / Playlist issue", category: "bug" },
            { label: "Playback issue / Bug", category: "bug" },
            { label: "Question about the app", category: "support" },
            { label: "Change device / MAC", category: "activation" },
            { label: "Refund request", category: "payment", refundOnly: true },
            { label: "Suggestion / Other", category: "suggestion" },
          ],
        }
      : lang === "es"
      ? {
          label: "Elige un tema (opcional):",
          items: [
            { label: "Pase VIP y Ofertas", category: "payment", vipOnly: true },
            { label: "Activación / Licencia", category: "activation" },
            { label: "Problema de conexión / Playlist", category: "bug" },
            { label: "Problema de reproducción / Bug", category: "bug" },
            { label: "Consulta sobre la app", category: "support" },
            { label: "Cambio de dispositivo / MAC", category: "activation" },
            { label: "Solicitud de reembolso", category: "payment", refundOnly: true },
            { label: "Sugerencia / Otro", category: "suggestion" },
          ],
        }
      : lang === "pt"
      ? {
          label: "Escolha um assunto (opcional):",
          items: [
            { label: "Passe VIP e Ofertas", category: "payment", vipOnly: true },
            { label: "Ativação / Licença", category: "activation" },
            { label: "Problema de conexão / Playlist", category: "bug" },
            { label: "Problema de reprodução / Bug", category: "bug" },
            { label: "Dúvida sobre o aplicativo", category: "support" },
            { label: "Troca de dispositivo / MAC", category: "activation" },
            { label: "Pedido de reembolso", category: "payment", refundOnly: true },
            { label: "Sugestão / Outro", category: "suggestion" },
          ],
        }
      : lang === "ar"
      ? {
          label: "اختر موضوعاً (اختياري):",
          items: [
            { label: "باقة VIP والعروض", category: "payment", vipOnly: true },
            { label: "التفعيل / الترخيص", category: "activation" },
            { label: "مشكلة اتصال / قائمة تشغيل", category: "bug" },
            { label: "مشكلة تشغيل / عطل", category: "bug" },
            { label: "استفسار حول التطبيق", category: "support" },
            { label: "تغيير الجهاز / MAC", category: "activation" },
            { label: "طلب استرداد الأموال", category: "payment", refundOnly: true },
            { label: "اقتراح / طلب آخر", category: "suggestion" },
          ],
        }
      : lang === "ja"
      ? {
          label: "トピックを選択（任意）：",
          items: [
            { label: "VIPパス・プラン", category: "payment", vipOnly: true },
            { label: "有効化・ライセンス", category: "activation" },
            { label: "接続・プレイリストの不具合", category: "bug" },
            { label: "再生トラブル・バグ", category: "bug" },
            { label: "アプリに関する質問", category: "support" },
            { label: "デバイス・MAC変更", category: "activation" },
            { label: "返金リクエスト", category: "payment", refundOnly: true },
            { label: "ご要望・その他", category: "suggestion" },
          ],
        }
      : lang === "zh"
      ? {
          label: "选择主题（可选）：",
          items: [
            { label: "VIP 套餐与优惠", category: "payment", vipOnly: true },
            { label: "激活 / 授权许可", category: "activation" },
            { label: "连接 / 播放列表问题", category: "bug" },
            { label: "播放故障 / Bug", category: "bug" },
            { label: "应用使用咨询", category: "support" },
            { label: "更换设备 / MAC", category: "activation" },
            { label: "申请退款", category: "payment", refundOnly: true },
            { label: "建议 / 其他问题", category: "suggestion" },
          ],
        }
      : lang === "ru"
      ? {
          label: "Выберите тему (необязательно):",
          items: [
            { label: "VIP-пакеты и предложения", category: "payment", vipOnly: true },
            { label: "Активация / Лицензия", category: "activation" },
            { label: "Проблема с подключением / Плейлистом", category: "bug" },
            { label: "Ошибка воспроизведения / Баг", category: "bug" },
            { label: "Вопрос по приложению", category: "support" },
            { label: "Смена устройства / MAC", category: "activation" },
            { label: "Запрос на возврат средств", category: "payment", refundOnly: true },
            { label: "Предложение / Другое", category: "suggestion" },
          ],
        }
      : {
          label: "Choisissez un sujet (rapide) :",
          items: [
            { label: "Pass VIP & Offres", category: "payment", vipOnly: true },
            { label: "Activation / Licence", category: "activation" },
            { label: "Problème de connexion / Playlist", category: "bug" },
            { label: "Problème de lecture / Bug", category: "bug" },
            { label: "Question sur l’application", category: "support" },
            { label: "Changement d’appareil / MAC", category: "activation" },
            { label: "Demande de remboursement", category: "payment", refundOnly: true },
            { label: "Suggestion / Autre demande", category: "suggestion" },
          ],
        };

  const contactReqCopy =
    lang === "en"
      ? {
          title: "How can we reply to you?",
          sub: "Optional — leave your email to be notified of our reply.",
          emailPh: "Email (e.g. name@email.com)",
          err: "",
        }
      : lang === "es"
      ? {
          title: "¿Dónde podemos responderte?",
          sub: "Opcional — indica tu e-mail para recibir aviso de nuestra respuesta.",
          emailPh: "E-mail (ej. nombre@correo.com)",
          err: "",
        }
      : lang === "pt"
      ? {
          title: "Onde podemos responder?",
          sub: "Opcional — informe seu e-mail para ser avisado da nossa resposta.",
          emailPh: "E-mail (ex. nome@email.com)",
          err: "",
        }
      : lang === "ar"
      ? {
          title: "كيف يمكننا الرد عليك؟",
          sub: "اختياري — أدخل بريدك الإلكتروني ليصلك تنبيه عند ردنا.",
          emailPh: "البريد الإلكتروني (name@email.com)",
          err: "",
        }
      : lang === "ja"
      ? {
          title: "返信先をご入力ください",
          sub: "任意 — 返信通知を受け取る場合はメールアドレスをご入力ください。",
          emailPh: "メールアドレス",
          err: "",
        }
      : {
          title: "Où pouvons-nous vous répondre ?",
          sub: "Facultatif — laissez votre e-mail pour être prévenu de notre réponse.",
          emailPh: "E-mail (ex. prenom@mail.com)",
          err: "",
        };

  function insertIntoBody(addition: string, addSpace = false) {
    const el = newTextareaRef.current;
    if (el && typeof el.selectionStart === "number" && typeof el.selectionEnd === "number") {
      const start = el.selectionStart;
      const end = el.selectionEnd;
      setBody((prev) => {
        const before = prev.slice(0, start);
        const after = prev.slice(end);
        const sep = addSpace && before.length > 0 && !/\s$/.test(before) ? " " : "";
        return `${before}${sep}${addition}${after}`.slice(0, 3000);
      });
      return;
    }
    setBody((prev) => {
      const sep = addSpace && prev.length > 0 && !/\s$/.test(prev) ? " " : "";
      return `${prev}${sep}${addition}`.slice(0, 3000);
    });
  }

  function insertIntoReply(addition: string, addSpace = false) {
    const el = replyInputRef.current;
    if (el && typeof el.selectionStart === "number" && typeof el.selectionEnd === "number") {
      const start = el.selectionStart;
      const end = el.selectionEnd;
      setReplyText((prev) => {
        const before = prev.slice(0, start);
        const after = prev.slice(end);
        const sep = addSpace && before.length > 0 && !/\s$/.test(before) ? " " : "";
        return `${before}${sep}${addition}${after}`.slice(0, 3000);
      });
      return;
    }
    setReplyText((prev) => {
      const sep = addSpace && prev.length > 0 && !/\s$/.test(prev) ? " " : "";
      return `${prev}${sep}${addition}`.slice(0, 3000);
    });
  }

  function handleNewFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(e.target.files || []);
    e.target.value = "";
    if (picked.length === 0) return;
    setError("");
    setNewMsgFiles((prev) => [...prev, ...picked].slice(0, 5));
  }

  async function handleCreateThread(e: React.FormEvent) {
    e.preventDefault();
    const cleanBody = body.trim();
    if (!cleanBody && newMsgFiles.length === 0) return;
    const cleanEmail = email.trim();
    const cleanPhone = phone.trim();
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail);
    const phoneDigits = cleanPhone.replace(/[^\d]/g, "");
    const phoneOk = phoneDigits.length >= 8 && !/^(\d)\1+$/.test(phoneDigits);
    const autoSubject =
      subject.trim() ||
      (cleanBody
        ? cleanBody.replace(/\s+/g, " ").slice(0, 64) + (cleanBody.length > 64 ? "…" : "")
        : `📎 ${newMsgFiles[0]?.name || "Pièce jointe"}`);
    setSending(true);
    setError("");
    try {
      let res: Response;
      if (newMsgFiles.length > 0) {
        const fd = new FormData();
        fd.append("subject", autoSubject);
        if (cleanEmail) fd.append("email", cleanEmail);
        if (cleanPhone) fd.append("phone", cleanPhone);
        fd.append("lang", lang);
        fd.append("category", category);
        fd.append("message", cleanBody);
        if (hiddenAiContext) fd.append("ai_context", hiddenAiContext);
        for (const f of newMsgFiles.slice(0, 5)) {
          fd.append("files", f);
        }
        res = await fetch("/api/vip/messages", {
          method: "POST",
          body: fd,
        });
      } else {
        res = await fetch("/api/vip/messages", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            subject: autoSubject,
            email: cleanEmail,
            phone: cleanPhone,
            lang,
            category,
            message: cleanBody,
            ...(hiddenAiContext ? { ai_context: hiddenAiContext } : {}),
          }),
        });
      }
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || shop.errSendMsg);
        return;
      }
      if (emailOk || phoneOk) {
        setContactSavedLocal(true);
        onContactSaved?.({
          email: emailOk ? cleanEmail : undefined,
          phone: phoneOk ? cleanPhone : undefined,
        });
      }
      setSubject("");
      setCategory("support");
      setBody("");
      setHiddenAiContext("");
      setNewMsgFiles([]);
      setShowNew(false);
      setAiEscalatedToHuman(false);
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

  async function handleVoiceReplyRecorded(file: File) {
    if (!activeThread) return;
    const threadId = activeThread.id;
    setUploadingFile(true);
    setSending(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("ticket_id", threadId);
      fd.append("file", file);
      const uploadRes = await fetch("/api/vip/messages/attachments", {
        method: "POST",
        body: fd,
      });
      const uploadData = await uploadRes.json().catch(() => ({}));
      if (!uploadRes.ok || !uploadData.attachment) {
        setError(uploadData.error || shop.errSendReply);
        return;
      }
      const res = await fetch("/api/vip/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticket_id: threadId,
          message: replyText.trim(),
          attachments: [uploadData.attachment as MessageAttachment, ...pendingAttachments].slice(0, 5),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.message) {
        setError(json.error || shop.errSendReply);
        return;
      }
      setThreads((prev) =>
        prev.map((t) =>
          t.id === threadId
            ? {
                ...t,
                status: "open",
                unread_by_admin: true,
                unread_by_user: false,
                updated_at: new Date().toISOString(),
                messages: [...t.messages, json.message],
              }
            : t
        )
      );
      setReplyText("");
      setPendingAttachments([]);
    } catch {
      setError(shop.errNetwork);
    } finally {
      setUploadingFile(false);
      setSending(false);
    }
  }

  async function handleDeleteMessage(msgId: string) {
    if (!activeThread) return;
    const threadId = activeThread.id;
    setDeletingMsgId(msgId);
    setError("");
    try {
      const res = await fetch(`/api/vip/messages?message_id=${encodeURIComponent(msgId)}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        deletedMsgIdsRef.current.add(msgId);
        threadsReqSeqRef.current += 1;
        setThreads((prev) =>
          prev.map((t) =>
            t.id === threadId
              ? {
                  ...t,
                  ...(data.updated_at ? { updated_at: data.updated_at } : {}),
                  messages: t.messages.filter((m) => m.id !== msgId),
                }
              : t
          )
        );
        setConfirmDeleteMsgId(null);
      } else {
        setError(data.error || shop.errNetwork);
      }
    } finally {
      setDeletingMsgId(null);
    }
  }

  async function handleEscalateThread() {
    if (!activeThread || escalating) return;
    setEscalating(true);
    setError("");
    try {
      const res = await fetch("/api/vip/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticket_id: activeThread.id,
          escalate_to_human: true,
          lang,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || shop.errSendReply);
        return;
      }
      if (json.message) {
        setThreads((prev) =>
          prev.map((t) =>
            t.id === activeThread.id
              ? {
                  ...t,
                  status: "open",
                  unread_by_admin: true,
                  unread_by_user: false,
                  updated_at: new Date().toISOString(),
                  messages: [...t.messages, json.message],
                }
              : t
          )
        );
      } else {
        await loadThreads();
      }
    } catch {
      setError(shop.errNetwork);
    } finally {
      setEscalating(false);
    }
  }

  async function handleSendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!activeThread || (!replyText.trim() && pendingAttachments.length === 0)) return;
    const threadId = activeThread.id;
    const textToSend = replyText.trim();
    const attsToSend = pendingAttachments;
    const aiMode =
      attsToSend.length === 0 && isThreadAiActive(activeThread.subject, activeThread.messages);
    const optimisticId = `tmp-u-${Date.now()}`;

    setSending(true);
    setError("");
    setReplyText("");
    setPendingAttachments([]);

    if (aiMode && textToSend) {
      setThreads((prev) =>
        prev.map((t) =>
          t.id === threadId
            ? {
                ...t,
                messages: [
                  ...t.messages,
                  {
                    id: optimisticId,
                    sender: "user",
                    body: textToSend,
                    created_at: new Date().toISOString(),
                  },
                ],
              }
            : t
        )
      );
    }

    try {
      const res = await fetch("/api/vip/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ticket_id: threadId,
          message: textToSend,
          attachments: attsToSend,
          lang,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (aiMode) {
          setThreads((prev) =>
            prev.map((t) =>
              t.id === threadId
                ? { ...t, messages: t.messages.filter((m) => m.id !== optimisticId) }
                : t
            )
          );
          setReplyText(textToSend);
          setPendingAttachments(attsToSend);
        }
        setError(json.error || shop.errSendReply);
        return;
      }
      if (json.ai_handled && json.message) {
        if (json.show_vip_pass_panel && boutiqueUnlocked) {
          onRevealVipPass?.();
        }
        setThreads((prev) =>
          prev.map((t) => {
            if (t.id !== threadId) return t;
            const withoutTmp = t.messages.filter((m) => m.id !== optimisticId);
            const nextMsgs = json.ai_message
              ? [...withoutTmp, json.message, json.ai_message]
              : [...withoutTmp, json.message];
            return {
              ...t,
              status: "open",
              unread_by_admin: false,
              unread_by_user: false,
              updated_at: new Date().toISOString(),
              messages: nextMsgs,
            };
          })
        );
      } else {
        await loadThreads();
      }
    } catch {
      if (aiMode) {
        setThreads((prev) =>
          prev.map((t) =>
            t.id === threadId
              ? { ...t, messages: t.messages.filter((m) => m.id !== optimisticId) }
              : t
          )
        );
        setReplyText(textToSend);
        setPendingAttachments(attsToSend);
      }
      setError(shop.errNetwork);
    } finally {
      setSending(false);
    }
  }

  const showMobileList = threads.length > 0 && !mobileDetailOpen && !showNew;
  const backLabel: string = (
    {
      fr: "Conversations",
      en: "Conversations",
      es: "Conversaciones",
      pt: "Conversas",
      de: "Unterhaltungen",
      it: "Conversazioni",
      nl: "Gesprekken",
      ar: "المحادثات",
      ja: "会話一覧",
      zh: "对话列表",
      ru: "Переписки",
    } as Record<PanelLang, string>
  )[lang];

  const newBadgeLabel: string = (
    {
      fr: "Nouveau",
      en: "New",
      es: "Nuevo",
      pt: "Novo",
      de: "Neu",
      it: "Nuovo",
      nl: "Nieuw",
      ar: "جديد",
      ja: "新着",
      zh: "新消息",
      ru: "Новое",
    } as Record<PanelLang, string>
  )[lang];

  const attachFileLabel: string = (
    {
      fr: "Joindre un fichier",
      en: "Attach a file",
      es: "Adjuntar un archivo",
      pt: "Anexar um arquivo",
      de: "Datei anhängen",
      it: "Allega un file",
      nl: "Bestand bijvoegen",
      ar: "إرفاق ملف",
      ja: "ファイルを添付",
      zh: "添加附件",
      ru: "Прикрепить файл",
    } as Record<PanelLang, string>
  )[lang];

  const deleteLabel: string = (
    {
      fr: "Supprimer",
      en: "Delete",
      es: "Eliminar",
      pt: "Excluir",
      de: "Löschen",
      it: "Elimina",
      nl: "Verwijderen",
      ar: "حذف",
      ja: "削除",
      zh: "删除",
      ru: "Удалить",
    } as Record<PanelLang, string>
  )[lang];

  const deleteMsgLabel: string = (
    {
      fr: "Supprimer ce message",
      en: "Delete message",
      es: "Eliminar este mensaje",
      pt: "Excluir esta mensagem",
      de: "Nachricht löschen",
      it: "Elimina questo messaggio",
      nl: "Bericht verwijderen",
      ar: "حذف هذه الرسالة",
      ja: "このメッセージを削除",
      zh: "删除此消息",
      ru: "Удалить сообщение",
    } as Record<PanelLang, string>
  )[lang];

  const cancelLabel: string = (
    {
      fr: "Annuler",
      en: "Cancel",
      es: "Cancelar",
      pt: "Cancelar",
      de: "Abbrechen",
      it: "Annulla",
      nl: "Annuleren",
      ar: "إلغاء",
      ja: "キャンセル",
      zh: "取消",
      ru: "Отмена",
    } as Record<PanelLang, string>
  )[lang];

  const seenByTeamLabel: string = (
    {
      fr: "Vu par l'équipe",
      en: "Seen by team",
      es: "Visto por el equipo",
      pt: "Visto pela equipe",
      de: "Vom Team gesehen",
      it: "Visto dal team",
      nl: "Gezien door het team",
      ar: "تمت القراءة",
      ja: "既読",
      zh: "团队已读",
      ru: "Просмотрено командой",
    } as Record<PanelLang, string>
  )[lang];

  const sentLabel: string = (
    {
      fr: "Envoyé",
      en: "Sent",
      es: "Enviado",
      pt: "Enviado",
      de: "Gesendet",
      it: "Inviato",
      nl: "Verzonden",
      ar: "تم الإرسال",
      ja: "送信済み",
      zh: "已发送",
      ru: "Отправлено",
    } as Record<PanelLang, string>
  )[lang];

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

  const xmas = isChristmasSeason();

  return (
    <div className="min-w-0 max-w-full space-y-4 overflow-x-hidden sm:space-y-5">
      <SupportHoursBanner lang={lang} />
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
            <button
              type="button"
              onClick={() => {
                setShowNew(true);
                setMobileDetailOpen(true);
              }}
              className={`mb-1 flex w-full items-center justify-center gap-2 rounded-2xl border px-3.5 py-2.5 text-xs font-semibold transition active:scale-[0.99] ${
                showNew
                  ? "border-[#7dede5]/70 bg-[#7dede5]/22 text-[#e8ffff] shadow-[0_0_20px_-6px_rgba(125,237,229,0.55)]"
                  : "border-[#7dede5]/45 bg-[#7dede5]/15 text-[#c8f4ff] shadow-[0_0_18px_-6px_rgba(125,237,229,0.45)] hover:border-[#7dede5]/70 hover:bg-[#7dede5]/25 hover:text-white"
              }`}
            >
              <Plus className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{c.newMsgBtn}</span>
            </button>
            {threads.length === 0 ? (
              <p className="p-4 text-center text-xs text-[#8e9bb5]">{c.noThreads}</p>
            ) : (
              threads.map((t) => {
                const isActive = !showNew && t.id === selectedId;
                const cleanTitle = formatFriendlySubject(t.subject) || t.ticket_code;
                const lastMsg = t.messages[t.messages.length - 1];
                const lastParsed = lastMsg ? parseMessageAttachments(lastMsg.body) : null;
                const lastPreview = lastParsed
                  ? stripAiMarkers(lastParsed.text).text.replace(/\s+/g, " ").trim() ||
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
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-1.5">
                          <span className="shrink-0 font-mono text-[10.5px] font-semibold text-[#8e9bb5]">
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

                      <div className="mt-1 truncate text-[13px] font-semibold leading-snug text-white">
                        {cleanTitle}
                      </div>

                      {lastPreview && (
                        <p className="mt-0.5 truncate text-[11px] text-[#8e9bb5]">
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
            className={
              isFullscreen
                ? "fixed inset-0 z-50 flex h-[100dvh] w-full flex-col overflow-hidden bg-[#070b14]/98 p-4 backdrop-blur-2xl sm:p-6"
                : `flex min-w-0 max-w-full flex-col rounded-[28px] border border-white/[0.09] bg-white/[0.03] p-4 backdrop-blur-2xl sm:p-6 ${
                    showNew || !activeThread ? "" : "min-h-[420px] sm:min-h-[460px]"
                  } ${showMobileList ? "hidden lg:flex" : "flex"}`
            }
          >
            {threads.length > 0 && !isFullscreen && (
              <button
                type="button"
                onClick={() => {
                  setMobileDetailOpen(false);
                  setShowNew(false);
                }}
                className="mb-4 inline-flex w-fit items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs font-medium text-[#c5d9e8] transition hover:bg-white/[0.1] hover:text-white lg:hidden"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                {backLabel}
              </button>
            )}

            {showNew || !activeThread ? (
              !aiEscalatedToHuman ? (
                <VipAiTriagePanel
                  lang={lang}
                  boutiqueUnlocked={boutiqueUnlocked}
                  vipIntroMode={vipIntroMode}
                  isFullscreen={isFullscreen}
                  onRevealVipPass={onRevealVipPass}
                  headerAction={
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setShowNew(true);
                          setAiEscalatedToHuman(true);
                          setHiddenAiContext("");
                          setBody("");
                          setMobileDetailOpen(true);
                          setError("");
                        }}
                        title={c.newMsgBtn}
                        aria-label={c.newMsgBtn}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#7dede5]/40 bg-[#7dede5]/15 text-[#c8f4ff] shadow-[0_0_14px_-4px_rgba(125,237,229,0.45)] transition hover:border-[#7dede5] hover:bg-[#7dede5] hover:text-[#02101f]"
                      >
                        <MailPlus className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsFullscreen((v) => !v)}
                        title={
                          isFullscreen
                            ? lang === "fr" ? "Quitter le plein écran" : "Exit fullscreen"
                            : lang === "fr" ? "Plein écran" : "Fullscreen"
                        }
                        aria-label={
                          isFullscreen
                            ? lang === "fr" ? "Quitter le plein écran" : "Exit fullscreen"
                            : lang === "fr" ? "Plein écran" : "Fullscreen"
                        }
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/12 bg-white/[0.05] text-[#c5d9e8] transition hover:border-white/25 hover:bg-white/[0.12] hover:text-white"
                      >
                        {isFullscreen ? (
                          <Minimize2 className="h-3.5 w-3.5" />
                        ) : (
                          <Maximize2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  }
                  onEscalate={({ subject: nextSub, category: nextCat, body: nextBody, aiContext: nextAiContext }) => {
                    setSubject(nextSub);
                    setCategory(nextCat);
                    setBody(nextBody || "");
                    setHiddenAiContext(nextAiContext || "");
                    setAiEscalatedToHuman(true);
                  }}
                />
              ) : (
              <form
                onSubmit={handleCreateThread}
                className={`space-y-3.5 sm:space-y-4 ${isFullscreen ? "flex min-h-0 flex-1 flex-col" : ""}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-semibold tracking-tight text-white">{c.newMsgBtn}</h2>
                    {subject.trim() && (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#7dede5]/25 bg-[#7dede5]/10 px-3 py-1 text-[11px] font-medium text-[#c8f4ff]">
                        {subject.trim()}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsFullscreen((v) => !v)}
                    title={
                      isFullscreen
                        ? lang === "fr" ? "Quitter le plein écran" : "Exit fullscreen"
                        : lang === "fr" ? "Plein écran" : "Fullscreen"
                    }
                    aria-label={
                      isFullscreen
                        ? lang === "fr" ? "Quitter le plein écran" : "Exit fullscreen"
                        : lang === "fr" ? "Plein écran" : "Fullscreen"
                    }
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/12 bg-white/[0.05] text-[#c5d9e8] transition hover:border-white/25 hover:bg-white/[0.12] hover:text-white"
                  >
                    {isFullscreen ? (
                      <Minimize2 className="h-3.5 w-3.5" />
                    ) : (
                      <Maximize2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-[#8e9bb5]">
                    {subjectPresetsCopy.label}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {subjectPresetsCopy.items
                      .filter(
                        (item) =>
                          (!item.vipOnly || boutiqueUnlocked) &&
                          (!item.refundOnly || refundEligible)
                      )
                      .map((item) => {
                      const active = subject.trim() === item.label;
                      return (
                        <button
                          key={item.label}
                          type="button"
                          onClick={() => {
                            if (active) {
                              setSubject("");
                              setCategory("support");
                            } else {
                              setSubject(item.label);
                              setCategory(item.category);
                            }
                          }}
                          className={`rounded-full border px-3 py-1.5 text-[11px] font-medium transition active:scale-[0.98] ${
                            active
                              ? "border-[#7dede5]/60 bg-[#7dede5]/20 text-white shadow-[0_0_12px_rgba(125,237,229,0.2)]"
                              : "border-white/12 bg-white/[0.04] text-[#c5d9e8] hover:border-white/25 hover:bg-white/[0.09] hover:text-white"
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                {!contactSavedLocal && (
                  <div className="space-y-2.5 rounded-2xl border border-[#7dede5]/25 bg-[#7dede5]/[0.06] p-3.5">
                    <div>
                      <div className="text-xs font-semibold text-[#c8f4ff]">
                        {contactReqCopy.title}
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#9db4d2]">{contactReqCopy.sub}</p>
                    </div>
                    <div>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={contactReqCopy.emailPh}
                        className="w-full rounded-xl border border-white/15 bg-black/35 px-3.5 py-2.5 text-sm text-white placeholder:text-[#6e7e99] outline-none transition focus:border-[#7dede5]/50 sm:text-xs"
                      />
                    </div>
                  </div>
                )}

                <DraftFilesStrip
                  files={newMsgFiles}
                  lang={lang}
                  onRemove={(idx) =>
                    setNewMsgFiles((prev) => prev.filter((_, i) => i !== idx))
                  }
                />

                {newListening && <VoiceListeningPill lang={lang} interim={newInterim} />}

                <textarea
                  ref={newTextareaRef}
                  required={newMsgFiles.length === 0}
                  rows={isFullscreen ? 12 : 6}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      if (!sending && (body.trim() || newMsgFiles.length > 0)) {
                        e.currentTarget.form?.requestSubmit();
                      }
                    }
                  }}
                  placeholder={c.messagePlaceholder}
                  maxLength={3000}
                  className={`w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-3.5 text-[16px] text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30 sm:text-sm ${
                    isFullscreen ? "min-h-0 flex-1 resize-none" : ""
                  }`}
                />
                {error && (
                  <div className="rounded-2xl border border-rose-500/25 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
                    {error}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2">
                    <input
                      ref={newFileInputRef}
                      type="file"
                      multiple
                      accept={ALLOWED_ATTACHMENT_ACCEPT}
                      onChange={handleNewFileSelect}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={sending || newMsgFiles.length >= 5}
                      onClick={() => newFileInputRef.current?.click()}
                      title={attachFileLabel}
                      aria-label={attachFileLabel}
                      className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-white/12 bg-white/[0.04] text-[#c5d9e8] transition hover:border-white/25 hover:bg-white/[0.1] hover:text-white disabled:opacity-40"
                    >
                      <Paperclip className="h-4 w-4" />
                    </button>
                    <EmojiPickerButton
                      lang={lang}
                      disabled={sending}
                      onSelect={(emoji) => insertIntoBody(emoji, false)}
                    />
                    <VoiceRecorderButton
                      lang={lang}
                      disabled={sending || newMsgFiles.length >= 5}
                      onRecorded={(file) => {
                        setError("");
                        setNewMsgFiles((prev) => [...prev, file].slice(0, 5));
                      }}
                      onError={setError}
                      actionLabel="attach"
                    />
                    <VoiceDictationButton
                      lang={lang}
                      disabled={sending}
                      onTranscript={(text) => insertIntoBody(text, true)}
                      onListeningChange={setNewListening}
                      onInterimChange={setNewInterim}
                      onError={setError}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={sending || (!body.trim() && newMsgFiles.length === 0)}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-[#060911] transition hover:bg-white/90 disabled:opacity-40 sm:flex-initial"
                  >
                    {sending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    {sending ? c.sending : c.sendBtn}
                  </button>
                </div>
              </form>
              )
            ) : (
              (() => {
                const threadAiActive = isThreadAiActive(activeThread.subject, activeThread.messages);
                const threadShowEscalate =
                  threadAiActive && hasPendingAiEscalation(activeThread.messages);
                const threadHasUserMsg = activeThread.messages.some((m) => m.sender === "user");
                const aiBadgeLabel: string = (
                  {
                    fr: "Assistant",
                    en: "Assistant",
                    es: "Asistente",
                    pt: "Assistente",
                    de: "Assistent",
                    it: "Assistente",
                    nl: "Assistent",
                    ar: "المساعد",
                    ja: "アシスタント",
                    zh: "助手",
                    ru: "Ассистент",
                  } as Record<PanelLang, string>
                )[lang];
                const escalateTitleLabel: string = (
                  {
                    fr: "Besoin de notre équipe ?",
                    en: "Need our human team?",
                    es: "¿Necesitas a nuestro equipo?",
                    pt: "Precisa da nossa equipe?",
                    de: "Brauchst du unser Team?",
                    it: "Hai bisogno del nostro team?",
                    nl: "Heb je ons team nodig?",
                    ar: "هل تحتاج إلى فريقنا البشري؟",
                    ja: "担当チームへのご連絡",
                    zh: "需要人工团队协助？",
                    ru: "Нужна помощь специалиста?",
                  } as Record<PanelLang, string>
                )[lang];
                const escalateSubLabel: string = (
                  {
                    fr: "Transférez cette conversation à un conseiller humain avec tout l'historique.",
                    en: "Transfer this conversation to a human advisor with the full history.",
                    es: "Transfiere esta conversación a un asesor humano con todo el historial.",
                    pt: "Transfira esta conversa para um atendente humano com todo o histórico.",
                    de: "Leite dieses Gespräch mit dem gesamten Verlauf an einen Berater weiter.",
                    it: "Trasferisci questa conversazione a un consulente umano con tutta la cronologia.",
                    nl: "Stuur dit gesprek met de volledige geschiedenis door naar een adviseur.",
                    ar: "حوّل هذه المحادثة إلى مستشار بشري مع كامل السجل.",
                    ja: "これまでの履歴を含めて担当スタッフへ引き継ぎます。",
                    zh: "将此对话及完整记录转交给人工顾问。",
                    ru: "Передайте этот диалог специалисту вместе со всей историей.",
                  } as Record<PanelLang, string>
                )[lang];
                const escalateBtnLabel: string = (
                  {
                    fr: "Contacter l'équipe humaine",
                    en: "Contact human team",
                    es: "Hablar con el equipo",
                    pt: "Falar com a equipe",
                    de: "Team kontaktieren",
                    it: "Contatta il team umano",
                    nl: "Contacteer het team",
                    ar: "التواصل مع الفريق",
                    ja: "担当チームに連絡する",
                    zh: "联系人工团队",
                    ru: "Связаться с командой",
                  } as Record<PanelLang, string>
                )[lang];
                return (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <span className="shrink-0 rounded-md bg-white/[0.06] px-2 py-0.5 font-mono text-[10.5px] font-semibold text-[#9fb2c9]">
                      {activeThread.ticket_code}
                    </span>
                    <h2
                      title={formatFriendlySubject(activeThread.subject) || activeThread.subject}
                      className="min-w-0 truncate text-sm font-semibold text-white sm:text-[15px]"
                    >
                      {formatFriendlySubject(activeThread.subject) || activeThread.subject}
                    </h2>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${statusPillClass(activeThread.status)}`}
                    >
                      {statusLabel(activeThread.status)}
                    </span>
                    {threadAiActive ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#7dede5]/30 bg-[#7dede5]/10 px-2.5 py-0.5 text-[10.5px] font-medium text-[#7dede5]">
                        <img
                          src="/apaz-bird.svg"
                          alt=""
                          className="h-3.5 w-3.5 object-contain"
                        />
                        {aiBadgeLabel}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/20 bg-emerald-500/10 px-2.5 py-0.5 text-[10.5px] font-medium text-emerald-300/95">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                        {c.teamName}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setIsFullscreen((v) => !v)}
                      title={
                        isFullscreen
                          ? lang === "fr" ? "Quitter le plein écran" : "Exit fullscreen"
                          : lang === "fr" ? "Plein écran" : "Fullscreen"
                      }
                      aria-label={
                        isFullscreen
                          ? lang === "fr" ? "Quitter le plein écran" : "Exit fullscreen"
                          : lang === "fr" ? "Plein écran" : "Fullscreen"
                      }
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/12 bg-white/[0.05] text-[#c5d9e8] transition hover:border-white/25 hover:bg-white/[0.12] hover:text-white"
                    >
                      {isFullscreen ? (
                        <Minimize2 className="h-3.5 w-3.5" />
                      ) : (
                        <Maximize2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                <div
                  ref={messagesContainerRef}
                  className={`my-4 flex-1 space-y-3 overflow-y-auto pr-1 ${
                    isFullscreen ? "min-h-0" : "max-h-[55vh] lg:max-h-[460px]"
                  }`}
                >
                  {activeThread.messages.map((msg, idx) => {
                    const isUser = msg.sender === "user";
                    const parsed = parseMessageAttachments(msg.body);
                    const aiParsed = stripAiMarkers(parsed.text);
                    const catParsed = extractCatalogueCardMarker(aiParsed.text);
                    const visibleText = catParsed.text;
                    const isConfirming = confirmDeleteMsgId === msg.id;
                    const lastUserIdx = activeThread.messages.reduce(
                      (acc, item, i) =>
                        item.sender === "user" && !stripAiMarkers(item.body).isEscalatedNote
                          ? i
                          : acc,
                      -1
                    );
                    const showReceipt =
                      isUser &&
                      !aiParsed.isEscalatedNote &&
                      !threadAiActive &&
                      idx === lastUserIdx;
                    const seenByTeam = activeThread.unread_by_admin === false;

                    if (aiParsed.isEscalatedNote) {
                      return (
                        <div key={msg.id} className="flex justify-center py-1">
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-amber-400/10 px-3 py-1 text-[10.5px] font-medium text-amber-200">
                            <User className="h-3 w-3" />
                            {aiParsed.text}
                          </span>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={msg.id}
                        className={`group flex min-w-0 flex-col ${isUser ? "items-end" : "items-start"}`}
                      >
                        <div className="mb-1 flex items-center gap-1.5 text-[10px] font-medium text-[#6e7e99]">
                          {aiParsed.isAi && (
                            <img
                              src="/apaz-bird.svg"
                              alt=""
                              className="h-3.5 w-3.5 object-contain"
                            />
                          )}
                          <span className={aiParsed.isAi ? "text-[#7dede5]" : undefined}>
                            {isUser ? c.youLabel : aiParsed.isAi ? aiBadgeLabel : c.teamName}
                          </span>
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
                                  {deletingMsgId === msg.id ? "…" : deleteLabel}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteMsgId(null)}
                                  className="rounded-md p-0.5 text-[#8e9bb5] hover:text-white"
                                  aria-label={cancelLabel}
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteMsgId(msg.id)}
                                title={deleteMsgLabel}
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
                              : aiParsed.isAi
                                ? "rounded-tl-sm border border-[#7dede5]/25 bg-[#7dede5]/[0.07] text-[#e6f7f6]"
                                : "rounded-tl-sm border border-white/[0.08] bg-white/[0.06] text-white/95"
                          }`}
                        >
                          {visibleText}
                          <MessageAttachmentsView
                            attachments={parsed.attachments}
                            lightBubble={isUser}
                          />
                        </div>
                        {!isUser &&
                          !aiParsed.isAi &&
                          onOpenCatalogue &&
                          (catParsed.hasCatalogueCard ||
                            isFree14DayActivationMessage(visibleText)) && (() => {
                            const cardLang = catParsed.lang || lang;
                            const cta = FREE_TRIAL_CATALOGUE_CTA[cardLang] || FREE_TRIAL_CATALOGUE_CTA.fr;
                            const isRtl = cardLang === "ar";
                            const teaserSrc = getFreeTrialTeaserImageSrc(cardLang);
                            return (
                              <button
                                type="button"
                                dir={isRtl ? "rtl" : "ltr"}
                                onClick={() => {
                                  trackVipEvent({
                                    event_name: "catalogue_open_from_14d_msg",
                                    category: "catalogue",
                                    label: "free_trial_message_cta",
                                  });
                                  onOpenCatalogue();
                                }}
                                className="group mt-2 flex w-full max-w-[90%] cursor-pointer flex-col overflow-hidden rounded-2xl border border-[#38bdf8]/35 bg-[#071525]/90 text-left shadow-[0_14px_34px_-18px_rgba(56,189,248,0.45)] transition duration-200 hover:border-[#7dede5]/60 hover:bg-[#091c31] focus:outline-none focus:ring-2 focus:ring-[#7dede5]/40 active:scale-[0.99] sm:max-w-[360px]"
                              >
                                <div className="relative w-full overflow-hidden border-b border-white/[0.08] bg-[#060d18]">
                                  <img
                                    src={teaserSrc}
                                    alt={cta.title}
                                    loading="eager"
                                    draggable={false}
                                    className="block aspect-[1200/420] w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                                  />
                                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#071525]/80 via-transparent to-transparent" />
                                </div>
                                <div className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5">
                                  <div className={`min-w-0 ${isRtl ? "text-right" : "text-left"}`}>
                                    <div className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#7dede5]">
                                      <Sparkles className="h-3 w-3 shrink-0" />
                                      <span>{cta.eyebrow}</span>
                                    </div>
                                    <div className="truncate text-[13px] font-bold text-white sm:text-xs">
                                      {cta.title}
                                    </div>
                                    <div className="truncate text-[11px] text-[#9eb4cc]">
                                      {cta.subtitle}
                                    </div>
                                  </div>
                                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-gradient-to-r from-[#38bdf8] to-[#0ea5e9] px-3 py-1.5 text-[11px] font-bold text-[#041320] shadow-[0_6px_18px_-6px_rgba(56,189,248,0.6)] transition group-hover:brightness-110">
                                    <span>{cta.button}</span>
                                    <ChevronRight className={`h-3.5 w-3.5 ${isRtl ? "rotate-180" : ""}`} />
                                  </span>
                                </div>
                              </button>
                            );
                          })()}
                        {showReceipt && (
                          <span
                            className={`mt-1 inline-flex items-center gap-1 text-[10px] font-medium ${
                              seenByTeam ? "text-[#7dede5]" : "text-[#6e7e99]"
                            }`}
                          >
                            {seenByTeam ? (
                              <>
                                <CheckCheck className="h-3 w-3" />
                                {seenByTeamLabel}
                              </>
                            ) : (
                              <>
                                <Check className="h-3 w-3" />
                                {sentLabel}
                              </>
                            )}
                          </span>
                        )}
                      </div>
                    );
                  })}
                  {isActivelyWaitingForReply && !sending && (
                    <div className="flex justify-center pt-1">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#7dede5]/20 bg-[#7dede5]/[0.05] px-3 py-1 text-[10.5px] font-medium text-[#b8ebe8]">
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#7dede5]" />
                        {({
                          fr: "Bien reçu — un conseiller arrive (relais IA auto après ~1 min si besoin).",
                          en: "Got it — an advisor is coming (auto AI reply after ~1 min if needed).",
                          de: "Erhalten — ein Berater kommt gleich (auto. KI-Antwort nach ~1 Min.).",
                          es: "Recibido — un asesor llega en breve (respuesta IA tras ~1 min si hace falta).",
                          pt: "Recebido — um atendente já chega (resposta IA após ~1 min se precisar).",
                          it: "Ricevuto — un consulente sta arrivando (risposta IA dopo ~1 min se serve).",
                          nl: "Ontvangen — een adviseur komt eraan (auto AI-antwoord na ~1 min indien nodig).",
                          ar: "تم الاستلام — سيصل المستشار قريباً (رد آلي بعد دقيقة تقريباً عند الحاجة).",
                          ja: "受信しました — 担当者が対応します（必要に応じて約1分後にAIが返信します）。",
                          zh: "已收到 — 顾问即将回复（如有需要约1分钟后由AI自动跟进）。",
                          ru: "Получено — консультант скоро ответит (автоответ ИИ через ~1 мин при необходимости).",
                          pl: "Otrzymano — doradca zaraz odpowie (auto-odpowiedź AI po ~1 min w razie potrzeby).",
                          tr: "Alındı — bir danışman geliyor (gerekirse ~1 dk sonra otomatik AI yanıtı).",
                        } as Record<PanelLang, string>)[lang] ||
                          "Got it — an advisor is coming (auto AI reply after ~1 min if needed)."}
                      </span>
                    </div>
                  )}
                  {sending && threadAiActive && (
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#7dede5]/30 bg-[#7dede5]/10">
                        <img
                          src="/apaz-bird.svg"
                          alt="ApazPlayer"
                          className="h-5 w-5 animate-pulse object-contain"
                        />
                      </span>
                      <div className="flex flex-col gap-1.5 rounded-2xl border border-[#7dede5]/20 bg-[#7dede5]/[0.06] px-3.5 py-2.5">
                        <div className="h-1.5 w-24 overflow-hidden rounded-full bg-white/10">
                          <div className="h-full w-1/2 animate-[pulse_1.1s_ease-in-out_infinite] rounded-full bg-gradient-to-r from-[#40baff] via-[#7dede5] to-[#40baff]" />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {threadShowEscalate && (
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300/35 bg-amber-400/[0.08] px-4 py-3">
                    <div className="min-w-0 space-y-0.5">
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-200">
                        <User className="h-3.5 w-3.5" />
                        <span>{escalateTitleLabel}</span>
                      </div>
                      <p className="text-[11px] text-[#c5d9e8]">{escalateSubLabel}</p>
                    </div>
                    <button
                      type="button"
                      disabled={escalating}
                      onClick={() => void handleEscalateThread()}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#060911] transition hover:bg-white/90 disabled:opacity-50"
                    >
                      {escalating ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <ArrowRight className="h-3.5 w-3.5" />
                      )}
                      <span>{escalateBtnLabel}</span>
                    </button>
                  </div>
                )}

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
                  {replyListening && <VoiceListeningPill lang={lang} interim={replyInterim} />}
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept={ALLOWED_ATTACHMENT_ACCEPT}
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <input
                      ref={replyInputRef}
                      type="text"
                      required={pendingAttachments.length === 0}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder={c.replyPlaceholder}
                      maxLength={3000}
                      className="order-1 min-h-[44px] w-full min-w-0 rounded-2xl border border-white/12 bg-black/30 px-4 py-2.5 text-[16px] text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30 sm:order-2 sm:min-h-0 sm:flex-1 sm:text-sm"
                    />
                    <div className="order-2 flex items-center justify-between gap-2 sm:contents">
                      <div className="flex items-center gap-1.5 sm:order-1 sm:gap-2">
                        <button
                          type="button"
                          disabled={uploadingFile || pendingAttachments.length >= 5}
                          onClick={() => fileInputRef.current?.click()}
                          title={attachFileLabel}
                          aria-label={attachFileLabel}
                          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-white/12 bg-white/[0.04] text-[#c5d9e8] transition hover:border-white/25 hover:bg-white/[0.1] hover:text-white disabled:opacity-40 sm:h-10 sm:w-10"
                        >
                          {uploadingFile ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Paperclip className="h-4 w-4" />
                          )}
                        </button>
                        <EmojiPickerButton
                          lang={lang}
                          disabled={sending || uploadingFile}
                          onSelect={(emoji) => insertIntoReply(emoji, false)}
                        />
                      </div>
                      <div className="flex items-center gap-1.5 sm:order-3 sm:gap-2">
                        <VoiceRecorderButton
                          lang={lang}
                          disabled={sending || uploadingFile}
                          onRecorded={handleVoiceReplyRecorded}
                          onError={setError}
                          actionLabel="send"
                        />
                        <VoiceDictationButton
                          lang={lang}
                          disabled={sending || uploadingFile}
                          onTranscript={(text) => insertIntoReply(text, true)}
                          onListeningChange={setReplyListening}
                          onInterimChange={setReplyInterim}
                          onError={setError}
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
                    </div>
                  </div>
                  {threadAiActive && threadHasUserMsg && !threadShowEscalate && (
                    <div className="flex justify-end pt-1">
                      <button
                        type="button"
                        disabled={escalating}
                        onClick={() => void handleEscalateThread()}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#8e9bb5] underline-offset-4 transition hover:text-[#c8f4ff] hover:underline disabled:opacity-50"
                      >
                        <span>{escalateBtnLabel}</span>
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </form>
              </>
                );
              })()
            )}
          </div>
        </div>
      )}
    </div>
  );
}

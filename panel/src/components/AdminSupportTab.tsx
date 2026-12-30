"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  Bot,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronRight,
  Clock,
  Crown,
  Download,
  Gamepad2,
  Languages,
  Loader2,
  Mail,
  Maximize2,
  MessageSquare,
  Minimize2,
  Monitor,
  Paperclip,
  Phone,
  RefreshCw,
  Search,
  Send,
  Smartphone,
  Sparkles,
  Trash2,
  Tv,
  User,
  Wand2,
  X,
} from "lucide-react";
import { AdminAiCopilotPanel } from "@/components/AdminAiCopilotPanel";
import { resolveCatalogueFollowupLang } from "@/lib/catalogue-followup-rules";
import {
  buildCatalogueCardMessage,
  detectFree14DayMessageLang,
  extractCatalogueCardMarker,
  FREE_TRIAL_CATALOGUE_CTA,
  getFreeTrialTeaserImageSrc,
} from "@/lib/free-trial-catalogue-card";
import { AdminOfflineReminderBanner } from "@/components/AdminSupportPresenceControl";
import {
  MessageAttachmentsView,
  PendingAttachmentsStrip,
} from "@/components/MessageAttachments";
import {
  APK_SHORT_URL,
  DOWNLOAD_URLS,
  DOWNLOADER_AFTV_URL,
  DOWNLOADER_CODE,
} from "@/components/AppDownloadsSection";
import { VoiceDictationButton, VoiceListeningPill } from "@/components/ChatComposerTools";
import { formatDateFr } from "@/components/StatusBadge";
import {
  ALLOWED_ATTACHMENT_ACCEPT,
  parseMessageAttachments,
  type MessageAttachment,
} from "@/lib/support-attachments";
import { stripAiMarkers } from "@/lib/vip-thread-ai";

interface TicketPresence {
  vip_last_login_at: string | null;
  vip_login_count: number;
  app_last_seen_at: string | null;
  device_status: string | null;
  playlists_count: number;
  country_code?: string | null;
}

interface TicketContact {
  email: string | null;
  phone: string | null;
  name: string | null;
}

export interface TicketSummary {
  id: string;
  ticket_code: string;
  email: string;
  mac_address: string | null;
  platform: string;
  category: string;
  subject: string;
  status: "open" | "in_progress" | "resolved";
  unread_by_admin: boolean;
  unread_by_user?: boolean;
  created_at: string;
  updated_at: string;
  contact?: TicketContact | null;
  presence?: TicketPresence | null;
}

function getPresenceInfo(iso: string | null | undefined): {
  state: "online" | "recent" | "offline" | "none";
  label: string;
} {
  if (!iso) return { state: "none", label: "Jamais vu" };
  const diffMs = Date.now() - Date.parse(iso);
  if (!Number.isFinite(diffMs) || diffMs < 0) return { state: "online", label: "En ligne" };
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 5) return { state: "online", label: "En ligne" };
  if (diffMin < 60) return { state: "recent", label: `il y a ${diffMin} min` };
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return { state: "offline", label: `il y a ${diffH} h` };
  const diffD = Math.floor(diffH / 24);
  return { state: "offline", label: `il y a ${diffD} j` };
}

interface TicketMessage {
  id: string;
  sender: "user" | "admin";
  body: string;
  created_at: string;
  emailed_at?: string | null;
  emailed_to?: string | null;
}

function canEmailTicket(email?: string | null): boolean {
  const e = String(email || "").trim().toLowerCase();
  if (!e || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return false;
  if (e.endsWith(".local") || e.endsWith("@member.apazplayer.local")) return false;
  return true;
}

function getTicketContactDisplay(t: TicketSummary): {
  realEmail: string | null;
  phone: string | null;
  name: string | null;
  whatsappHref: string | null;
  senderLabel: string;
} {
  const realEmail = canEmailTicket(t.email)
    ? t.email
    : canEmailTicket(t.contact?.email)
      ? t.contact!.email!
      : null;
  const phone = t.contact?.phone?.trim() || null;
  const name = t.contact?.name?.trim() || null;
  const digits = phone ? phone.replace(/[^\d]/g, "") : "";
  const whatsappHref = digits.length >= 8 ? `https://wa.me/${digits}` : null;
  const senderLabel = name || realEmail || phone || "Membre VIP";
  return { realEmail, phone, name, whatsappHref, senderLabel };
}

const STATUS_META: Record<string, { label: string; cls: string }> = {
  open: { label: "Ouvert", cls: "border-amber-400/40 bg-amber-400/15 text-amber-200" },
  in_progress: { label: "En cours", cls: "border-sky-400/40 bg-sky-400/15 text-sky-200" },
  resolved: { label: "Résolu", cls: "border-emerald-400/40 bg-emerald-400/15 text-emerald-200" },
};

const CAT_LABELS: Record<string, string> = {
  activation: "Activation",
  payment: "Paiement",
  bug: "Bug",
  suggestion: "Suggestion",
  support: "Question",
};

type UpdatePlatformKey = "ps5" | "windows" | "android";
type UpdateMsgLang = "fr" | "es" | "en" | "pt" | "ar" | "ja" | "zh" | "ru" | "de" | "it" | "nl";
type VipPassDurationKey = "48h" | "1m" | "6m" | "12m";

const VALID_QUICK_LANGS: UpdateMsgLang[] = [
  "fr",
  "en",
  "es",
  "pt",
  "ar",
  "ja",
  "zh",
  "ru",
  "de",
  "it",
  "nl",
];

function resolveQuickMsgLang(
  autoTranslateLang: string | null | undefined,
  aiDetectedLang: string | null | undefined,
  countryCode: string | null | undefined
): UpdateMsgLang {
  if (autoTranslateLang && VALID_QUICK_LANGS.includes(autoTranslateLang as UpdateMsgLang)) {
    return autoTranslateLang as UpdateMsgLang;
  }
  if (aiDetectedLang && VALID_QUICK_LANGS.includes(aiDetectedLang as UpdateMsgLang)) {
    return aiDetectedLang as UpdateMsgLang;
  }
  if (countryCode && countryCode.trim()) {
    const inferred = resolveCatalogueFollowupLang({ countryCode });
    if (VALID_QUICK_LANGS.includes(inferred as UpdateMsgLang)) {
      return inferred as UpdateMsgLang;
    }
    return "en";
  }
  return "fr";
}

const AUTO_TRANSLATE_LANGS: ReadonlyArray<{ code: string; label: string }> = [
  { code: "en", label: "Anglais (EN)" },
  { code: "es", label: "Espagnol (ES)" },
  { code: "pt", label: "Portugais (PT)" },
  { code: "ar", label: "Arabe (AR)" },
  { code: "ja", label: "Japonais (JA)" },
  { code: "zh", label: "Chinois (ZH)" },
  { code: "ru", label: "Russe (RU)" },
  { code: "de", label: "Allemand (DE)" },
  { code: "it", label: "Italien (IT)" },
  { code: "nl", label: "Néerlandais (NL)" },
  { code: "pl", label: "Polonais (PL)" },
  { code: "tr", label: "Turc (TR)" },
];

const AUTO_TRANSLATE_CODES = new Set(AUTO_TRANSLATE_LANGS.map((l) => l.code));

const VIP_PASS_QUICK_BUTTONS: Array<{ key: VipPassDurationKey; label: string; title: string }> = [
  { key: "48h", label: "48h", title: "Insérer le message d'activation du Pass VIP 48 heures" },
  { key: "1m", label: "1 mois", title: "Insérer le message d'activation du Pass VIP 1 mois" },
  { key: "6m", label: "6 mois", title: "Insérer le message d'activation du Pass VIP 6 mois" },
  { key: "12m", label: "12 mois", title: "Insérer le message d'activation du Pass VIP 12 mois" },
];

const VIP_PASS_DURATION_LABELS: Record<VipPassDurationKey, Record<UpdateMsgLang, string>> = {
  "48h": {
    fr: "48 heures",
    en: "48 hours",
    es: "48 horas",
    pt: "48 horas",
    ar: "48 ساعة",
    ja: "48時間",
    zh: "48小时",
    ru: "48 часов",
    de: "48 Stunden",
    it: "48 ore",
    nl: "48 uur",
  },
  "1m": {
    fr: "1 mois",
    en: "1 month",
    es: "1 mes",
    pt: "1 mês",
    ar: "شهر واحد",
    ja: "1か月",
    zh: "1个月",
    ru: "1 месяц",
    de: "1 Monat",
    it: "1 mese",
    nl: "1 maand",
  },
  "6m": {
    fr: "6 mois",
    en: "6 months",
    es: "6 meses",
    pt: "6 meses",
    ar: "6 أشهر",
    ja: "6か月",
    zh: "6个月",
    ru: "6 месяцев",
    de: "6 Monate",
    it: "6 mesi",
    nl: "6 maanden",
  },
  "12m": {
    fr: "12 mois",
    en: "12 months",
    es: "12 meses",
    pt: "12 meses",
    ar: "12 شهرًا",
    ja: "12か月",
    zh: "12个月",
    ru: "12 месяцев",
    de: "12 Monate",
    it: "12 mesi",
    nl: "12 maanden",
  },
};

function formatDeviceLabel(platform?: string | null): string | null {
  const raw = String(platform || "").trim();
  const lower = raw.toLowerCase();
  if (!raw || lower === "web" || lower === "other" || lower === "unknown" || lower === "autre") {
    return null;
  }
  if (lower.includes("ps5") || lower.includes("playstation")) return "PS5";
  if (lower.includes("win")) return "Windows";
  if (lower.includes("fire")) return "Firestick";
  if (lower.includes("android tv")) return "Android TV";
  if (lower.includes("android")) return "Android";
  if (lower.includes("webos") || lower.includes("lg")) return "LG webOS";
  if (lower.includes("tizen") || lower.includes("samsung")) return "Samsung Tizen";
  if (lower.includes("ios") || lower.includes("iphone") || lower.includes("ipad")) return "iOS";
  if (lower.includes("mac")) return "Mac";
  if (lower.includes("linux")) return "Linux";
  return raw;
}

function buildVipPassActivatedMessage(
  duration: VipPassDurationKey,
  lang: UpdateMsgLang,
  platform?: string | null
): string {
  const dur = VIP_PASS_DURATION_LABELS[duration][lang];
  const device = formatDeviceLabel(platform);

  switch (lang) {
    case "en":
      return `Your ApazTV VIP Pass (${dur}) has just been activated! ✅\n\nYou can find it in your sources${device ? ` on your ${device}` : ""} (refresh ApazPlayer if needed).\nFeel free to reply here if you have any questions. Enjoy!`;
    case "es":
      return `¡Tu Pase VIP ApazTV (${dur}) acaba de ser activado! ✅\n\nYa puedes encontrarlo en tus fuentes${device ? ` en tu ${device}` : ""} (actualiza ApazPlayer si es necesario).\nNo dudes en responder aquí si tienes alguna pregunta. ¡Que lo disfrutes!`;
    case "pt":
      return `O seu Passe VIP ApazTV (${dur}) acabou de ser ativado! ✅\n\nPode encontrá-lo nas suas fontes${device ? ` no seu ${device}` : ""} (atualize o ApazPlayer se necessário).\nFique à vontade para responder aqui se tiver alguma dúvida. Aproveite!`;
    case "ar":
      return `تم تفعيل باقة VIP ApazTV (${dur}) الخاصة بك للتو! ✅\n\nيمكنك العثور عليها في قائمة المصادر${device ? ` على جهاز ${device}` : ""} (قم بتحديث ApazPlayer إذا لزم الأمر).\nلا تتردد في الرد هنا إذا كان لديك أي سؤال. مشاهدة ممتعة!`;
    case "ja":
      return `ApazTV VIPパス（${dur}）が有効化されました！✅\n\n${device ? `${device} の` : ""}ソース一覧からご確認いただけます（必要に応じて ApazPlayer を更新してください）。\nご不明な点がございましたら、お気軽にご返信ください。お楽しみください！`;
    case "zh":
      return `您的 ApazTV VIP 通行证（${dur}）已激活！✅\n\n您可以在${device ? ` ${device} 的` : ""}片源列表中找到它（如有需要请刷新 ApazPlayer）。\n如有任何问题，欢迎随时在此回复。祝您使用愉快！`;
    case "ru":
      return `Ваш VIP-пасс ApazTV (${dur}) только что активирован! ✅\n\nВы найдёте его в своих источниках${device ? ` на ${device}` : ""} (при необходимости обновите ApazPlayer).\nЕсли возникнут вопросы — просто ответьте здесь. Приятного просмотра!`;
    case "de":
      return `Ihr ApazTV VIP-Pass (${dur}) wurde soeben aktiviert! ✅\n\nSie finden ihn in Ihren Quellen${device ? ` auf Ihrem ${device}` : ""} (aktualisieren Sie ApazPlayer bei Bedarf).\nBei Fragen antworten Sie einfach hier. Viel Spaß!`;
    case "it":
      return `Il tuo Pass VIP ApazTV (${dur}) è stato appena attivato! ✅\n\nPuoi trovarlo nelle tue sorgenti${device ? ` sul tuo ${device}` : ""} (aggiorna ApazPlayer se necessario).\nSe hai domande, rispondi pure qui. Buon divertimento!`;
    case "nl":
      return `Je ApazTV VIP-pas (${dur}) is zojuist geactiveerd! ✅\n\nJe vindt deze bij je bronnen${device ? ` op je ${device}` : ""} (ververs ApazPlayer indien nodig).\nLaat het hier gerust weten als je vragen hebt. Veel plezier!`;
    default:
      return `Votre Pass VIP ApazTV (${dur}) vient d'être activé ! ✅\n\nVous pouvez le retrouver dans vos sources${device ? ` sur votre ${device}` : ""} (rafraîchissez ApazPlayer si besoin).\nN'hésitez pas à me répondre ici si vous avez la moindre question. Bon visionnage !`;
  }
}

function buildAppUpdateMessage(
  platform: UpdatePlatformKey,
  lang: UpdateMsgLang,
  version?: string
): string {
  const vTag = version ? ` v${version.replace(/^v/i, "")}` : "";
  if (platform === "ps5") {
    switch (lang) {
      case "es":
        return `¡Hola! Ya está disponible una nueva actualización de ApazPlayer${vTag} para PlayStation 5 🎮\n\nTambién está actualizada y disponible en Prospero Store.\n\nO puedes descargarla directamente aquí:\n${DOWNLOAD_URLS.ps5}`;
      case "en":
        return `Hello! A new ApazPlayer${vTag} update is now available for PlayStation 5 🎮\n\nIt is also up to date and available on Prospero Store.\n\nOr you can download it directly here:\n${DOWNLOAD_URLS.ps5}`;
      case "pt":
        return `Olá! Uma nova atualização do ApazPlayer${vTag} já está disponível para PlayStation 5 🎮\n\nTambém está atualizada e disponível na Prospero Store.\n\nOu pode transferi-la diretamente aqui:\n${DOWNLOAD_URLS.ps5}`;
      case "ar":
        return `مرحبًا! يتوفر الآن تحديث جديد لتطبيق ApazPlayer${vTag} لجهاز PlayStation 5 🎮\n\nالتحديث متاح أيضًا ومحدّث على Prospero Store.\n\nأو يمكنك تحميله مباشرة من هنا:\n${DOWNLOAD_URLS.ps5}`;
      case "ja":
        return `こんにちは！PlayStation 5 向けの ApazPlayer${vTag} 最新アップデートが公開されました 🎮\n\nProspero Store でも最新版が利用可能です。\n\nまたは、こちらから直接ダウンロードできます：\n${DOWNLOAD_URLS.ps5}`;
      case "zh":
        return `您好！PlayStation 5 版 ApazPlayer${vTag} 最新更新已发布 🎮\n\nProspero Store 上也已同步更新。\n\n或者您可以直接在此下载：\n${DOWNLOAD_URLS.ps5}`;
      case "ru":
        return `Здравствуйте! Вышло новое обновление ApazPlayer${vTag} для PlayStation 5 🎮\n\nОно также уже доступно в Prospero Store.\n\nИли вы можете скачать его напрямую здесь:\n${DOWNLOAD_URLS.ps5}`;
      case "de":
        return `Hallo! Ein neues Update für ApazPlayer${vTag} auf PlayStation 5 ist jetzt verfügbar 🎮\n\nEs ist auch im Prospero Store aktuell und verfügbar.\n\nOder Sie können es direkt hier herunterladen:\n${DOWNLOAD_URLS.ps5}`;
      case "it":
        return `Ciao! È disponibile un nuovo aggiornamento di ApazPlayer${vTag} per PlayStation 5 🎮\n\nÈ aggiornato e disponibile anche su Prospero Store.\n\nOppure puoi scaricarlo direttamente qui:\n${DOWNLOAD_URLS.ps5}`;
      case "nl":
        return `Hallo! Er is nu een nieuwe update van ApazPlayer${vTag} beschikbaar voor PlayStation 5 🎮\n\nDeze is ook up-to-date en beschikbaar in de Prospero Store.\n\nOf download hem direct hier:\n${DOWNLOAD_URLS.ps5}`;
      default:
        return `Bonjour ! Une nouvelle mise à jour d'ApazPlayer${vTag} vient de sortir pour PlayStation 5 🎮\n\nElle est aussi à jour et disponible directement sur Prospero Store.\n\nOu vous pouvez la télécharger ici :\n${DOWNLOAD_URLS.ps5}`;
    }
  }
  if (platform === "windows") {
    switch (lang) {
      case "es":
        return `¡Hola! Ya está disponible una nueva actualización de ApazPlayer${vTag} para Windows 💻\n\nPuedes descargarla directamente aquí:\n${DOWNLOAD_URLS.windows}\n\n(Versión portátil: ${DOWNLOAD_URLS.windowsPortable})`;
      case "en":
        return `Hello! A new ApazPlayer${vTag} update is now available for Windows 💻\n\nYou can download it directly here:\n${DOWNLOAD_URLS.windows}\n\n(Portable version: ${DOWNLOAD_URLS.windowsPortable})`;
      case "pt":
        return `Olá! Uma nova atualização do ApazPlayer${vTag} já está disponível para Windows 💻\n\nPode transferi-la diretamente aqui:\n${DOWNLOAD_URLS.windows}\n\n(Versão portátil: ${DOWNLOAD_URLS.windowsPortable})`;
      case "ar":
        return `مرحبًا! يتوفر الآن تحديث جديد لتطبيق ApazPlayer${vTag} لنظام Windows 💻\n\nيمكنك تحميله مباشرة من هنا:\n${DOWNLOAD_URLS.windows}\n\n(النسخة المحمولة: ${DOWNLOAD_URLS.windowsPortable})`;
      case "ja":
        return `こんにちは！Windows 向けの ApazPlayer${vTag} 最新アップデートが公開されました 💻\n\nこちらから直接ダウンロードできます：\n${DOWNLOAD_URLS.windows}\n\n（ポータブル版：${DOWNLOAD_URLS.windowsPortable}）`;
      case "zh":
        return `您好！Windows 版 ApazPlayer${vTag} 最新更新已发布 💻\n\n您可以直接在此下载：\n${DOWNLOAD_URLS.windows}\n\n（便携版：${DOWNLOAD_URLS.windowsPortable}）`;
      case "ru":
        return `Здравствуйте! Вышло новое обновление ApazPlayer${vTag} для Windows 💻\n\nСкачать можно напрямую здесь:\n${DOWNLOAD_URLS.windows}\n\n(Портативная версия: ${DOWNLOAD_URLS.windowsPortable})`;
      case "de":
        return `Hallo! Ein neues Update für ApazPlayer${vTag} auf Windows ist jetzt verfügbar 💻\n\nSie können es direkt hier herunterladen:\n${DOWNLOAD_URLS.windows}\n\n(Portable Version: ${DOWNLOAD_URLS.windowsPortable})`;
      case "it":
        return `Ciao! È disponibile un nuovo aggiornamento di ApazPlayer${vTag} per Windows 💻\n\nPuoi scaricarlo direttamente qui:\n${DOWNLOAD_URLS.windows}\n\n(Versione portatile: ${DOWNLOAD_URLS.windowsPortable})`;
      case "nl":
        return `Hallo! Er is nu een nieuwe update van ApazPlayer${vTag} beschikbaar voor Windows 💻\n\nJe kunt hem direct hier downloaden:\n${DOWNLOAD_URLS.windows}\n\n(Portable versie: ${DOWNLOAD_URLS.windowsPortable})`;
      default:
        return `Bonjour ! Une nouvelle mise à jour d'ApazPlayer${vTag} vient de sortir pour Windows 💻\n\nVous pouvez la télécharger directement ici :\n${DOWNLOAD_URLS.windows}\n\n(Version portable : ${DOWNLOAD_URLS.windowsPortable})`;
    }
  }
  // Android & Android TV
  switch (lang) {
    case "es":
      return `¡Hola! Ya está disponible una nueva actualización de ApazPlayer${vTag} para Android / Android TV 📺\n\nDescarga directa (APK): ${APK_SHORT_URL}\n• Código Downloader (Firestick / Android TV): ${DOWNLOADER_CODE} (${DOWNLOADER_AFTV_URL})`;
    case "en":
      return `Hello! A new ApazPlayer${vTag} update is now available for Android / Android TV 📺\n\nDirect download (APK): ${APK_SHORT_URL}\n• Downloader code (Firestick / Android TV): ${DOWNLOADER_CODE} (${DOWNLOADER_AFTV_URL})`;
    case "pt":
      return `Olá! Uma nova atualização do ApazPlayer${vTag} já está disponível para Android / Android TV 📺\n\nTransferência direta (APK): ${APK_SHORT_URL}\n• Código Downloader (Firestick / Android TV): ${DOWNLOADER_CODE} (${DOWNLOADER_AFTV_URL})`;
    case "ar":
      return `مرحبًا! يتوفر الآن تحديث جديد لتطبيق ApazPlayer${vTag} لأجهزة Android / Android TV 📺\n\nتحميل مباشر (APK): ${APK_SHORT_URL}\n• رمز Downloader (Firestick / Android TV): ${DOWNLOADER_CODE} (${DOWNLOADER_AFTV_URL})`;
    case "ja":
      return `こんにちは！Android / Android TV 向けの ApazPlayer${vTag} 最新アップデートが公開されました 📺\n\n直接ダウンロード（APK）：${APK_SHORT_URL}\n• Downloader コード（Firestick / Android TV）：${DOWNLOADER_CODE}（${DOWNLOADER_AFTV_URL}）`;
    case "zh":
      return `您好！Android / Android TV 版 ApazPlayer${vTag} 最新更新已发布 📺\n\n直接下载（APK）：${APK_SHORT_URL}\n• Downloader 代码（Firestick / Android TV）：${DOWNLOADER_CODE}（${DOWNLOADER_AFTV_URL}）`;
    case "ru":
      return `Здравствуйте! Вышло новое обновление ApazPlayer${vTag} для Android / Android TV 📺\n\nПрямая загрузка (APK): ${APK_SHORT_URL}\n• Код Downloader (Firestick / Android TV): ${DOWNLOADER_CODE} (${DOWNLOADER_AFTV_URL})`;
    case "de":
      return `Hallo! Ein neues Update für ApazPlayer${vTag} auf Android / Android TV ist jetzt verfügbar 📺\n\nDirekt-Download (APK): ${APK_SHORT_URL}\n• Downloader-Code (Firestick / Android TV): ${DOWNLOADER_CODE} (${DOWNLOADER_AFTV_URL})`;
    case "it":
      return `Ciao! È disponibile un nuovo aggiornamento di ApazPlayer${vTag} per Android / Android TV 📺\n\nDownload diretto (APK): ${APK_SHORT_URL}\n• Codice Downloader (Firestick / Android TV): ${DOWNLOADER_CODE} (${DOWNLOADER_AFTV_URL})`;
    case "nl":
      return `Hallo! Er is nu een nieuwe update van ApazPlayer${vTag} beschikbaar voor Android / Android TV 📺\n\nDirecte download (APK): ${APK_SHORT_URL}\n• Downloader-code (Firestick / Android TV): ${DOWNLOADER_CODE} (${DOWNLOADER_AFTV_URL})`;
    default:
      return `Bonjour ! Une nouvelle mise à jour d'ApazPlayer${vTag} vient de sortir pour Android / Android TV 📺\n\nTéléchargement direct (APK) : ${APK_SHORT_URL}\n• Code Downloader (Firestick / Android TV) : ${DOWNLOADER_CODE} (${DOWNLOADER_AFTV_URL})`;
  }
}

export function AdminSupportTab({
  cachedTickets,
  onTicketsUpdated,
  onUnreadChange,
  initialTicketId,
  initialTicketCode,
  onInitialTicketHandled,
  onOpenDeviceByMac,
}: {
  cachedTickets?: TicketSummary[] | null;
  onTicketsUpdated?: (list: TicketSummary[]) => void;
  onUnreadChange?: (count: number) => void;
  initialTicketId?: string | null;
  initialTicketCode?: string | null;
  onInitialTicketHandled?: () => void;
  onOpenDeviceByMac?: (mac: string) => void;
}) {
  const hasCachedTickets = Array.isArray(cachedTickets) && cachedTickets.length > 0;
  const [tickets, setTickets] = useState<TicketSummary[]>(() =>
    hasCachedTickets ? cachedTickets! : []
  );
  const [filter, setFilter] = useState<"all" | "unread" | "open" | "in_progress" | "resolved">("in_progress");
  const [searchQuery, setSearchQuery] = useState("");
  const [focusMode, setFocusMode] = useState(false);
  const [loading, setLoading] = useState(!hasCachedTickets);
  const [selected, setSelected] = useState<TicketSummary | null>(null);
  const [messages, setMessages] = useState<TicketMessage[]>([]);
  const [loadingThread, setLoadingThread] = useState(false);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [pendingAttachments, setPendingAttachments] = useState<MessageAttachment[]>([]);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [confirmDeleteMsgId, setConfirmDeleteMsgId] = useState<string | null>(null);
  const [deletingMsgId, setDeletingMsgId] = useState<string | null>(null);
  const [notifyEmailOnSend, setNotifyEmailOnSend] = useState(false);
  const [pushingEmailMsgId, setPushingEmailMsgId] = useState<string | null>(null);
  const [emailedMsgIds, setEmailedMsgIds] = useState<Record<string, boolean>>({});
  const [err, setErr] = useState("");
  const threadRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // AI Copilot state
  const [aiBusy, setAiBusy] = useState(false);
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [translatingMsgId, setTranslatingMsgId] = useState<string | null>(null);
  const [showTranslations, setShowTranslations] = useState(true);
  const [translatedSubject, setTranslatedSubject] = useState<string | null>(null);
  const [translatedMsgs, setTranslatedMsgs] = useState<Record<string, string>>({});
  const [aiInstruction, setAiInstruction] = useState("");
  const [aiDetectedLang, setAiDetectedLang] = useState<string | null>(null);
  const [aiSummaryFr, setAiSummaryFr] = useState<string | null>(null);
  const [aiReplyFr, setAiReplyFr] = useState<string | null>(null);
  const [replyListening, setReplyListening] = useState(false);
  const [replyInterim, setReplyInterim] = useState("");
  const [aiListening, setAiListening] = useState(false);
  const [aiInterim, setAiInterim] = useState("");
  const [autoTranslateLang, setAutoTranslateLang] = useState<string>("");
  const [draftAlreadyTranslated, setDraftAlreadyTranslated] = useState(false);
  const [updateMenuOpen, setUpdateMenuOpen] = useState(false);
  const [latestVersions, setLatestVersions] = useState<{
    ps5?: string;
    windows?: string;
    android?: string;
  }>({});
  const updateMenuRef = useRef<HTMLDivElement | null>(null);
  const [reconnectNotice, setReconnectNotice] = useState<string | null>(null);
  const [mobileThreadOpen, setMobileThreadOpen] = useState(false);
  const [mobileDetailsOpen, setMobileDetailsOpen] = useState(false);
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const knownOnlineRef = useRef<Set<string>>(new Set());
  const shouldStickToBottomRef = useRef(true);
  const selectedRef = useRef<TicketSummary | null>(null);
  selectedRef.current = selected;
  const deletedTicketIdsRef = useRef<Set<string>>(new Set());
  const deletedMsgIdsRef = useRef<Set<string>>(new Set());
  const ticketsReqSeqRef = useRef(0);
  const threadReqSeqRef = useRef(0);

  const loadTickets = useCallback(
    async (silent = false) => {
      const reqId = ++ticketsReqSeqRef.current;
      if (!silent) {
        setLoading(true);
        setErr("");
      }
      try {
        const res = await fetch("/api/admin/tickets?status=all", { cache: "no-store" });
        const data = await res.json();
        if (reqId !== ticketsReqSeqRef.current) return;
        if (res.ok) {
          const rawList: TicketSummary[] = data.tickets || [];
          const list = rawList.filter((t) => !deletedTicketIdsRef.current.has(t.id));
          setTickets(list);
          onTicketsUpdated?.(list);
          onUnreadChange?.(list.filter((t) => t.unread_by_admin).length);

          // Check if any previously offline client just came back online on VIP
          const curSel = selectedRef.current;
          const nextOnline = new Set<string>();
          for (const item of list) {
            const vipState = getPresenceInfo(item.presence?.vip_last_login_at).state;
            if (vipState === "online") {
              nextOnline.add(item.id);
              if (
                silent &&
                !knownOnlineRef.current.has(item.id) &&
                curSel &&
                curSel.id === item.id
              ) {
                setReconnectNotice(
                  `${item.mac_address || item.ticket_code} vient de se reconnecter sur l'espace VIP !`
                );
                window.setTimeout(() => setReconnectNotice(null), 10_000);
              }
            }
          }
          knownOnlineRef.current = nextOnline;

          // Keep the currently selected ticket's presence & read receipt synced live
          if (curSel && !deletedTicketIdsRef.current.has(curSel.id)) {
            const fresh = list.find((x) => x.id === curSel.id);
            if (fresh) {
              setSelected((prev) =>
                prev && prev.id === fresh.id
                  ? {
                      ...prev,
                      unread_by_user: fresh.unread_by_user,
                      presence: fresh.presence ?? prev.presence,
                    }
                  : prev
              );
              // Also silently sync messages if the ticket updated while open
              if (silent && (fresh.unread_by_admin || fresh.updated_at !== curSel.updated_at)) {
                const threadReqId = ++threadReqSeqRef.current;
                fetch(`/api/admin/tickets/${fresh.id}`, { cache: "no-store" })
                  .then((r) => (r.ok ? r.json() : null))
                  .then((threadData) => {
                    if (
                      threadReqId === threadReqSeqRef.current &&
                      threadData?.messages &&
                      selectedRef.current?.id === fresh.id
                    ) {
                      const filteredMsgs = (threadData.messages as TicketMessage[]).filter(
                        (m) => !deletedMsgIdsRef.current.has(m.id)
                      );
                      setMessages(filteredMsgs);
                      setSelected((prev) =>
                        prev && prev.id === fresh.id
                          ? { ...prev, updated_at: fresh.updated_at, unread_by_admin: false }
                          : prev
                      );
                    }
                  })
                  .catch(() => {});
              }
            }
          }
        } else if (!silent) {
          setErr(data.error || "Impossible de charger les tickets.");
        }
      } catch {
        if (!silent && reqId === ticketsReqSeqRef.current) setErr("Erreur réseau.");
      } finally {
        if (!silent && reqId === ticketsReqSeqRef.current) setLoading(false);
      }
    },
    [onTicketsUpdated, onUnreadChange]
  );

  useEffect(() => {
    void loadTickets(hasCachedTickets);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadTickets]);

  // Fetch latest official app versions once for the quick-update button
  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/latest-versions", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.versions) {
          setLatestVersions({
            ps5: data.versions.ps5 || "",
            windows: data.versions.windows || "",
            android: data.versions.android || "",
          });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // Close update menu on outside click & refresh latest versions when opened
  useEffect(() => {
    if (!updateMenuOpen) return;
    let cancelled = false;
    fetch("/api/admin/latest-versions", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.versions) {
          setLatestVersions({
            ps5: data.versions.ps5 || "",
            windows: data.versions.windows || "",
            android: data.versions.android || "",
          });
        }
      })
      .catch(() => {});
    const onDocClick = (ev: MouseEvent) => {
      if (updateMenuRef.current && !updateMenuRef.current.contains(ev.target as Node)) {
        setUpdateMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => {
      cancelled = true;
      document.removeEventListener("mousedown", onDocClick);
    };
  }, [updateMenuOpen]);

  // Live 30s polling while tab is visible for VIP presence LEDs & read receipts
  useEffect(() => {
    const id = window.setInterval(() => {
      if (!document.hidden) void loadTickets(true);
    }, 30_000);
    const onVis = () => {
      if (!document.hidden) void loadTickets(true);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [loadTickets]);

  useEffect(() => {
    if ((!initialTicketId && !initialTicketCode) || tickets.length === 0) return;
    const normCode = initialTicketCode ? initialTicketCode.trim().toUpperCase() : null;
    const match = tickets.find(
      (t) =>
        (initialTicketId && t.id === initialTicketId) ||
        (normCode && t.ticket_code.toUpperCase() === normCode)
    );
    if (match) {
      void openTicket(match);
      onInitialTicketHandled?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTicketId, initialTicketCode, tickets]);

  async function openTicket(t: TicketSummary) {
    const threadReqId = ++threadReqSeqRef.current;
    selectedRef.current = t;
    shouldStickToBottomRef.current = true;
    setShowScrollBottom(false);
    setMobileDetailsOpen(false);
    setMobileToolsOpen(false);
    setSelected(t);
    setMessages([]);
    setMobileThreadOpen(true);
    setLoadingThread(true);
    setErr("");
    setReply("");
    const hasDeliverableEmail =
      Boolean(t.email) &&
      t.email.includes("@") &&
      !t.email.toLowerCase().endsWith("@member.apazplayer.local");
    setNotifyEmailOnSend(hasDeliverableEmail);
    setPushingEmailMsgId(null);
    setEmailedMsgIds({});
    setTranslatedSubject(null);
    setTranslatedMsgs({});
    setTranslatingMsgId(null);
    setAiInstruction("");
    setAiDetectedLang(null);
    setAiSummaryFr(null);
    setAiReplyFr(null);
    setShowTranslations(true);
    try {
      const res = await fetch(`/api/admin/tickets/${t.id}`, { cache: "no-store" });
      const data = await res.json();
      if (res.ok && threadReqId === threadReqSeqRef.current) {
        if (selectedRef.current?.id === t.id) {
          setSelected((prev) => ({
            ...data.ticket,
            presence: prev?.id === t.id ? (prev.presence ?? t.presence) : t.presence,
          }));
          const filteredMsgs = ((data.messages || []) as TicketMessage[]).filter(
            (m) => !deletedMsgIdsRef.current.has(m.id)
          );
          setMessages(filteredMsgs);
        }
        setTickets((prev) => {
          const next = prev.map((x) => (x.id === t.id ? { ...x, unread_by_admin: false } : x));
          onUnreadChange?.(next.filter((x) => x.unread_by_admin).length);
          return next;
        });
      }
    } finally {
      if (threadReqId === threadReqSeqRef.current) setLoadingThread(false);
    }
  }

  useEffect(() => {
    const el = threadRef.current;
    if (!el) return;
    if (shouldStickToBottomRef.current) {
      el.scrollTop = el.scrollHeight;
      setShowScrollBottom(false);
    }
  }, [messages, selected?.id]);

  function handleThreadScroll() {
    const el = threadRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom <= 120;
    shouldStickToBottomRef.current = nearBottom;
    setShowScrollBottom(!nearBottom);
  }

  function scrollThreadToBottom(smooth = true) {
    const el = threadRef.current;
    if (!el) return;
    shouldStickToBottomRef.current = true;
    setShowScrollBottom(false);
    el.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "auto" });
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!selected || files.length === 0) return;
    setUploadingFile(true);
    setErr("");
    try {
      for (const file of files.slice(0, 5)) {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch(`/api/admin/tickets/${selected.id}/attachments`, {
          method: "POST",
          body: fd,
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.attachment) {
          setErr(data.error || "Impossible d'envoyer le fichier.");
          break;
        }
        setPendingAttachments((prev) => [...prev, data.attachment as MessageAttachment]);
      }
    } catch {
      setErr("Erreur réseau pendant l'envoi du fichier.");
    } finally {
      setUploadingFile(false);
    }
  }

  function appendDictatedText(prev: string, text: string): string {
    const clean = text.trim();
    if (!clean) return prev;
    const base = prev.trimEnd();
    return base ? `${base} ${clean}` : clean;
  }

  async function deleteMessage(msgId: string) {
    if (!selected) return;
    const ticketId = selected.id;
    setDeletingMsgId(msgId);
    setErr("");
    try {
      const res = await fetch(`/api/admin/tickets/${ticketId}/messages/${msgId}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        deletedMsgIdsRef.current.add(msgId);
        threadReqSeqRef.current += 1;
        ticketsReqSeqRef.current += 1;
        setMessages((prev) => prev.filter((m) => m.id !== msgId));
        if (data.updated_at) {
          setSelected((prev) =>
            prev && prev.id === ticketId ? { ...prev, updated_at: data.updated_at } : prev
          );
          setTickets((prev) =>
            prev.map((x) => (x.id === ticketId ? { ...x, updated_at: data.updated_at } : x))
          );
        }
        setConfirmDeleteMsgId(null);
      } else {
        setErr(data.error || "Impossible de supprimer ce message.");
      }
    } finally {
      setDeletingMsgId(null);
    }
  }

  async function pushMessageByEmail(msgId: string) {
    if (!selected || pushingEmailMsgId) return;
    setPushingEmailMsgId(msgId);
    setErr("");
    try {
      const res = await fetch(`/api/admin/tickets/${selected.id}/messages/${msgId}`, {
        method: "POST",
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.ok) {
        setEmailedMsgIds((prev) => ({ ...prev, [msgId]: true }));
        setMessages((prev) =>
          prev.map((m) =>
            m.id === msgId
              ? {
                  ...m,
                  emailed_at: data.emailed_at || new Date().toISOString(),
                  emailed_to: data.emailed_to || data.sentTo || selected.email,
                }
              : m
          )
        );
      } else {
        setErr(data.error || "Impossible d'envoyer ce message par e-mail.");
      }
    } catch {
      setErr("Erreur réseau pendant l'envoi de l'e-mail.");
    } finally {
      setPushingEmailMsgId(null);
    }
  }

  async function sendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || (!reply.trim() && pendingAttachments.length === 0)) return;
    setSending(true);
    setErr("");
    try {
      let bodyToSend = reply.trim();
      if (
        bodyToSend &&
        autoTranslateLang &&
        !draftAlreadyTranslated &&
        AUTO_TRANSLATE_CODES.has(autoTranslateLang)
      ) {
        const trRes = await fetch("/api/admin/ai", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "translate",
            text: bodyToSend,
            target_lang: autoTranslateLang,
          }),
        });
        const trData = await trRes.json().catch(() => ({}));
        if (trRes.ok && trData.translated) {
          bodyToSend = String(trData.translated).trim();
        }
      }

      const res = await fetch(`/api/admin/tickets/${selected.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          body: bodyToSend,
          status: selected.status === "resolved" ? "resolved" : "in_progress",
          attachments: pendingAttachments,
          notifyEmail: notifyEmailOnSend,
        }),
      });
      const data = await res.json();
      if (res.ok && data.message) {
        shouldStickToBottomRef.current = true;
        setMessages((prev) => [...prev, data.message]);
        if (data.emailSent) {
          setEmailedMsgIds((prev) => ({ ...prev, [data.message.id]: true }));
        }
        setSelected((prev) =>
          prev ? { ...prev, status: data.status, unread_by_user: true } : prev
        );
        setTickets((prev) =>
          prev.map((x) =>
            x.id === selected.id
              ? { ...x, status: data.status, unread_by_user: true, updated_at: new Date().toISOString() }
              : x
          )
        );
        setReply("");
        const hasDeliverableEmail =
          Boolean(selected.email) &&
          selected.email.includes("@") &&
          !selected.email.toLowerCase().endsWith("@member.apazplayer.local");
        setNotifyEmailOnSend(hasDeliverableEmail);
        setPendingAttachments([]);
        setAiInstruction("");
        setAiReplyFr(null);
        setDraftAlreadyTranslated(false);
      } else {
        setErr(data.error || "Erreur d'envoi.");
      }
    } finally {
      setSending(false);
    }
  }

  async function deleteTicket() {
    if (!selected) return;
    if (!confirm(`Supprimer définitivement le ticket ${selected.ticket_code} et son historique ?`)) {
      return;
    }
    setDeleting(true);
    setErr("");
    try {
      const res = await fetch(`/api/admin/tickets/${selected.id}`, { method: "DELETE" });
      if (res.ok) {
        const deletedId = selected.id;
        deletedTicketIdsRef.current.add(deletedId);
        ticketsReqSeqRef.current += 1;
        threadReqSeqRef.current += 1;
        selectedRef.current = null;
        setSelected(null);
        setMobileThreadOpen(false);
        setMessages([]);
        setTickets((prev) => {
          const next = prev.filter((x) => x.id !== deletedId);
          onUnreadChange?.(next.filter((x) => x.unread_by_admin).length);
          return next;
        });
      } else {
        const data = await res.json().catch(() => ({}));
        setErr(data.error || "Impossible de supprimer ce ticket.");
      }
    } finally {
      setDeleting(false);
    }
  }

  async function updateStatus(status: "open" | "in_progress" | "resolved") {
    if (!selected) return;
    const res = await fetch(`/api/admin/tickets/${selected.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setSelected((prev) => (prev ? { ...prev, status } : prev));
      setTickets((prev) => prev.map((x) => (x.id === selected.id ? { ...x, status } : x)));
    }
  }

  async function handleTranslateSingleMessage(msg: TicketMessage) {
    if (translatingMsgId) return;
    if (translatedMsgs[msg.id]) {
      setShowTranslations((v) => !v);
      return;
    }
    const clean = stripAiMarkers(parseMessageAttachments(msg.body).text).text;
    if (!clean) return;
    setTranslatingMsgId(msg.id);
    setErr("");
    try {
      const res = await fetch("/api/admin/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "translate",
          text: clean,
          target_lang: "fr",
        }),
      });
      const data = await res.json();
      if (data?.translated) {
        setTranslatedMsgs((prev) => ({ ...prev, [msg.id]: data.translated }));
        setShowTranslations(true);
      }
      if (data?.detected_lang && data.detected_lang !== "unknown") {
        setAiDetectedLang(data.detected_lang);
        if (AUTO_TRANSLATE_CODES.has(data.detected_lang)) {
          setAutoTranslateLang(data.detected_lang);
        }
      }
    } catch {
      setErr("Impossible de traduire ce message pour le moment.");
    } finally {
      setTranslatingMsgId(null);
    }
  }

  async function handleTranslateTicket() {
    if (!selected || translating) return;
    const clientMsgs = messages.filter((m) => m.sender === "user");
    const toTranslate = (clientMsgs.length > 0 ? clientMsgs : messages).filter((m) => {
      const clean = stripAiMarkers(parseMessageAttachments(m.body).text).text;
      return clean.length > 0 && !translatedMsgs[m.id];
    });
    if (toTranslate.length === 0 && (Object.keys(translatedMsgs).length > 0 || translatedSubject)) {
      setShowTranslations((v) => !v);
      return;
    }
    setTranslating(true);
    setErr("");
    try {
      const results = await Promise.all([
        !translatedSubject
          ? fetch("/api/admin/ai", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "translate", text: selected.subject, target_lang: "fr" }),
            }).then((r) => r.json())
          : Promise.resolve(null),
        ...toTranslate.map((m) =>
          fetch("/api/admin/ai", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "translate",
              text: stripAiMarkers(parseMessageAttachments(m.body).text).text,
              target_lang: "fr",
            }),
          })
            .then((r) => r.json())
            .then((d) => ({ id: m.id, ...d }))
        ),
      ]);

      const subjRes = results[0];
      if (subjRes?.translated) setTranslatedSubject(subjRes.translated);
      const map: Record<string, string> = { ...translatedMsgs };
      let lastLang: string | null = null;
      for (const item of results.slice(1)) {
        if (item?.translated) map[item.id] = item.translated;
        if (item?.detected_lang && item.detected_lang !== "unknown") {
          lastLang = item.detected_lang;
        }
      }
      setTranslatedMsgs(map);
      if (lastLang) {
        setAiDetectedLang(lastLang);
        if (AUTO_TRANSLATE_CODES.has(lastLang)) {
          setAutoTranslateLang(lastLang);
        }
      }
      setShowTranslations(true);
    } catch {
      setErr("Impossible de traduire ce ticket pour le moment.");
    } finally {
      setTranslating(false);
    }
  }

  async function handleAiDraft(customInstruction?: string) {
    if (!selected || aiBusy || messages.length === 0) return;
    setAiBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/admin/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "draft_reply",
          channel: "ticket",
          subject: selected.subject,
          mac_address: selected.mac_address,
          client_email: selected.email,
          instruction: (customInstruction ?? aiInstruction).trim(),
          conversation: messages.map((m) => ({
            sender: m.sender === "admin" ? "admin" : "client",
            text: m.body,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Erreur lors de la génération IA.");
        return;
      }
      if (data.reply) setReply(data.reply);
      if (data.detected_lang) setAiDetectedLang(data.detected_lang);
      if (data.summary_fr) setAiSummaryFr(data.summary_fr);
      setAiReplyFr(data.reply_fr || null);
    } catch {
      setErr("Erreur réseau IA.");
    } finally {
      setAiBusy(false);
    }
  }

  async function handleAiRewrite(
    instructionText: string,
    targetLang: "auto" | "fr" | "en" | "es" | "pt" | "ar" | "ja" | "zh" | "ru" | "de" | "it" | "nl" = "auto"
  ) {
    if (!selected || aiBusy) return;
    if (!reply.trim()) {
      await handleAiDraft(instructionText);
      return;
    }
    setAiBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/admin/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "rewrite",
          draft: reply.trim(),
          instruction: instructionText.trim() || "Améliore la formulation : clair, poli et concis.",
          target_lang: targetLang,
          context_subject: selected.subject,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Erreur lors de la reformulation IA.");
        return;
      }
      if (data.reply) setReply(data.reply);
      if (data.detected_lang) setAiDetectedLang(data.detected_lang);
      setAiReplyFr(data.reply_fr || null);
    } catch {
      setErr("Erreur réseau IA.");
    } finally {
      setAiBusy(false);
    }
  }

  const filterCounts = {
    all: tickets.length,
    unread: tickets.filter((t) => t.unread_by_admin).length,
    open: tickets.filter((t) => t.status === "open").length,
    in_progress: tickets.filter((t) => t.status === "in_progress").length,
    resolved: tickets.filter((t) => t.status === "resolved").length,
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleTickets = tickets.filter((t) => {
    if (filter === "unread" && !t.unread_by_admin) return false;
    if (filter !== "all" && filter !== "unread" && t.status !== filter) return false;
    if (!normalizedQuery) return true;
    const cd = getTicketContactDisplay(t);
    const haystack = [
      t.ticket_code,
      t.subject,
      t.email,
      t.mac_address || "",
      cd.name || "",
      cd.realEmail || "",
      cd.phone || "",
      CAT_LABELS[t.category] || t.category,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });

  return (
    <section
      data-no-i18n
      className={`grid h-full min-h-0 min-w-0 max-w-full flex-1 gap-3 overflow-hidden sm:gap-4 ${
        focusMode && selected
          ? "lg:grid-cols-1"
          : "lg:grid-cols-[360px_minmax(0,1fr)] xl:grid-cols-[400px_minmax(0,1fr)] 2xl:grid-cols-[430px_minmax(0,1fr)]"
      }`}
    >
      {/* Left list */}
      <div
        className={`glass-card h-full min-h-0 min-w-0 max-w-full flex-col overflow-hidden rounded-3xl p-3 sm:p-3.5 ${
          focusMode && selected
            ? "hidden"
            : mobileThreadOpen && selected
              ? "hidden lg:flex"
              : "flex"
        }`}
      >
        <div className="shrink-0 space-y-2.5 border-b border-white/10 pb-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-wrap gap-1">
              {(
                [
                  ["all", "Tous", filterCounts.all],
                  ["unread", "Non lus", filterCounts.unread],
                  ["open", "Ouverts", filterCounts.open],
                  ["in_progress", "En cours", filterCounts.in_progress],
                  ["resolved", "Résolus", filterCounts.resolved],
                ] as const
              ).map(([id, label, count]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFilter(id)}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                    filter === id
                      ? id === "unread"
                        ? "bg-[#7dede5]/25 text-[#c8f4ff] ring-1 ring-[#7dede5]/40"
                        : "bg-[#40baff]/25 text-white ring-1 ring-[#40baff]/40"
                      : "bg-white/5 text-[#8e9bb5] hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <span>{label}</span>
                  <span
                    className={`rounded-full px-1.5 py-px text-[10px] font-bold leading-tight ${
                      id === "unread" && count > 0
                        ? "bg-[#7dede5] text-[#02101f]"
                        : filter === id
                          ? "bg-white/20 text-white"
                          : "bg-white/[0.07] text-[#8e9bb5]"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => loadTickets(false)}
              title="Actualiser"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/5 text-[#c5d9e8] transition hover:bg-white/10 hover:text-white"
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7e91ad]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher un ticket, nom, e-mail, MAC…"
              className="input-apaz w-full rounded-xl py-1.5 pl-8 pr-8 text-xs text-white placeholder:text-[#7e91ad]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Effacer la recherche"
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-[#8e9bb5] transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {err && (
          <div className="mt-2.5 shrink-0 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            {err}
          </div>
        )}

        <div className="admin-scrollbar mt-2.5 min-h-0 flex-1 space-y-1.5 overflow-y-auto pr-1.5">
          {loading ? (
            <div className="py-12 text-center text-xs text-[#8e9bb5]">Chargement des tickets…</div>
          ) : visibleTickets.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/10 py-12 text-center text-xs text-[#8e9bb5]">
              {searchQuery
                ? "Aucun ticket ne correspond à votre recherche."
                : "Aucun ticket dans cette catégorie."}
            </div>
          ) : (
            visibleTickets.map((t) => {
              const sm = STATUS_META[t.status] || STATUS_META.open;
              const isSel = selected?.id === t.id;
              const cd = getTicketContactDisplay(t);
              const primaryContact = cd.name || cd.realEmail || cd.phone || t.mac_address || "Sans coordonnées";
              const vipP = t.presence ? getPresenceInfo(t.presence.vip_last_login_at) : null;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => openTicket(t)}
                  className={`relative w-full min-w-0 max-w-full overflow-hidden rounded-2xl border px-3 py-2.5 text-left transition ${
                    isSel
                      ? "border-[#7dede5]/55 bg-[#7dede5]/[0.11] shadow-[0_0_24px_rgba(125,237,229,0.08)]"
                      : t.unread_by_admin
                        ? "border-[#7dede5]/30 bg-[#7dede5]/[0.05] hover:border-[#7dede5]/45 hover:bg-[#7dede5]/[0.08]"
                        : "border-white/[0.07] bg-white/[0.025] hover:border-white/20 hover:bg-white/[0.055]"
                  }`}
                >
                  {t.unread_by_admin && (
                    <span className="absolute inset-y-2.5 left-0 w-[3px] rounded-r-full bg-[#7dede5] shadow-[0_0_8px_#7dede5]" />
                  )}
                  {/* Row 1: Code + Category | Status */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-1.5">
                      {t.unread_by_admin && (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-[#7dede5] shadow-[0_0_6px_#7dede5]" title="Non lu" />
                      )}
                      <span className="mac-mono shrink-0 text-[11px] font-bold text-[#7dede5]">
                        {t.ticket_code}
                      </span>
                      <span className="truncate rounded-md bg-white/[0.07] px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wide text-[#a8bdd4]">
                        {CAT_LABELS[t.category] || t.category}
                      </span>
                    </div>
                    <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${sm.cls}`}>
                      {sm.label}
                    </span>
                  </div>

                  {/* Row 2: Subject (up to 2 lines for better readability) */}
                  <div
                    className={`mt-1.5 line-clamp-2 text-[13px] leading-snug ${
                      t.unread_by_admin ? "font-bold text-white" : "font-semibold text-[#eaf2ff]"
                    }`}
                  >
                    {t.subject}
                  </div>

                  {/* Row 3: Contact + Presence inline */}
                  <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-[#8e9bb5]">
                    <span className="min-w-0 truncate">
                      {primaryContact}
                    </span>
                    {vipP && (
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                          vipP.state === "online"
                            ? "bg-emerald-500/15 text-emerald-300"
                            : vipP.state === "recent"
                              ? "bg-amber-400/12 text-amber-200"
                              : "bg-white/[0.05] text-[#7e8fa8]"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            vipP.state === "online"
                              ? "animate-pulse bg-emerald-400"
                              : vipP.state === "recent"
                                ? "bg-amber-300"
                                : "bg-[#6e7e99]"
                          }`}
                        />
                        {vipP.state === "online" ? "En ligne" : vipP.label}
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right conversation */}
      <div
        className={`glass-card h-full min-h-0 min-w-0 max-w-full flex-col overflow-hidden rounded-3xl p-2.5 sm:p-4 lg:p-5 ${
          mobileThreadOpen && selected ? "flex" : "hidden lg:flex"
        }`}
      >
        {!selected ? (
          <div className="flex flex-1 flex-col items-center justify-center text-center text-sm text-[#8e9bb5]">
            <MessageSquare className="mb-3 h-10 w-10 text-[#40baff]/50" />
            Sélectionnez un ticket à gauche pour lire et répondre au client.
          </div>
        ) : (
          <>
            {/* Mobile compact top bar */}
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 pb-2 lg:hidden">
              <div className="flex min-w-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMobileThreadOpen(false)}
                  aria-label="Retour aux tickets"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/12 bg-white/[0.06] text-white transition hover:bg-white/[0.12]"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="mac-mono text-[11px] font-bold text-[#7dede5]">
                      {selected.ticket_code}
                    </span>
                    <span
                      className={`rounded-full border px-1.5 py-px text-[9.5px] font-semibold ${
                        (STATUS_META[selected.status] || STATUS_META.open).cls
                      }`}
                    >
                      {(STATUS_META[selected.status] || STATUS_META.open).label}
                    </span>
                  </div>
                  <div className="truncate text-xs font-semibold text-white">
                    {selected.subject}
                  </div>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {selected.mac_address && onOpenDeviceByMac && (
                  <button
                    type="button"
                    onClick={() => onOpenDeviceByMac(selected.mac_address!)}
                    title={`Ouvrir le profil (${selected.mac_address})`}
                    aria-label="Ouvrir le profil client"
                    className="inline-flex h-8 items-center gap-1 rounded-full border border-[#7dede5]/35 bg-[#7dede5]/12 px-2.5 text-[11px] font-semibold text-[#c8f4ff] transition hover:border-[#7dede5]/60 hover:bg-[#7dede5]/22 hover:text-white"
                  >
                    <Tv className="h-3.5 w-3.5 shrink-0 text-[#7dede5]" />
                    <span className="hidden sm:inline">Profil</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={translating || messages.length === 0}
                  onClick={handleTranslateTicket}
                  title="Traduire en français"
                  aria-label="Traduire en français"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#7dede5]/30 bg-[#7dede5]/10 text-[#c8f4ff] transition hover:bg-[#7dede5]/20 disabled:opacity-50"
                >
                  {translating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Languages className="h-3.5 w-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setMobileDetailsOpen((v) => !v)}
                  className={`inline-flex h-8 items-center gap-1 rounded-full border px-2.5 text-[11px] font-semibold transition ${
                    mobileDetailsOpen
                      ? "border-[#7dede5]/45 bg-[#7dede5]/15 text-[#c8f4ff]"
                      : "border-white/12 bg-white/[0.06] text-[#c5d9e8] hover:bg-white/[0.12]"
                  }`}
                >
                  {mobileDetailsOpen ? "Masquer" : "Infos"}
                </button>
              </div>
            </div>

            <div
              className={`shrink-0 space-y-2 border-b border-white/10 pb-2.5 ${
                mobileDetailsOpen ? "max-h-[42vh] overflow-y-auto pt-2" : "hidden lg:block"
              }`}
            >
              {/* Row 1: Ticket Code + Subject | Segmented Status + Quick Actions */}
              <div className="flex min-w-0 flex-col gap-2 xl:flex-row xl:items-center xl:justify-between">
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <span className="mac-mono hidden shrink-0 rounded-lg bg-[#7dede5]/15 px-2 py-0.5 text-[11px] font-bold text-[#7dede5] lg:inline-block">
                    {selected.ticket_code}
                  </span>
                  <h3
                    title={selected.subject}
                    className="min-w-0 truncate text-[15px] font-bold text-white"
                  >
                    {selected.subject}
                  </h3>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setFocusMode((v) => !v)}
                    title={focusMode ? "Afficher la liste des tickets" : "Agrandir la conversation en plein écran"}
                    className="hidden items-center gap-1 rounded-full border border-white/12 bg-white/[0.05] px-2.5 py-1 text-[11px] font-semibold text-[#c5d9e8] transition hover:border-white/25 hover:bg-white/[0.1] hover:text-white lg:inline-flex"
                  >
                    {focusMode ? (
                      <>
                        <Minimize2 className="h-3 w-3" />
                        Liste
                      </>
                    ) : (
                      <>
                        <Maximize2 className="h-3 w-3" />
                        Focus
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={translating || messages.length === 0}
                    onClick={handleTranslateTicket}
                    title="Traduire les messages du client en français"
                    className="inline-flex items-center gap-1 rounded-full border border-[#7dede5]/30 bg-[#7dede5]/10 px-2.5 py-1 text-[11px] font-semibold text-[#c8f4ff] transition hover:bg-[#7dede5]/20 disabled:opacity-50"
                  >
                    {translating ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Languages className="h-3 w-3" />
                    )}
                    {translating
                      ? "Traduction…"
                      : Object.keys(translatedMsgs).length > 0
                        ? showTranslations
                          ? "Masquer FR"
                          : "Voir FR"
                        : "Traduire FR"}
                  </button>

                  <div className="inline-flex items-center rounded-full border border-white/10 bg-white/[0.04] p-0.5">
                    {(["open", "in_progress", "resolved"] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => updateStatus(st)}
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                          selected.status === st
                            ? `border ${STATUS_META[st].cls}`
                            : "border border-transparent text-[#8e9bb5] hover:text-white"
                        }`}
                      >
                        {st === "resolved" && <CheckCircle2 className="h-3 w-3" />}
                        {STATUS_META[st].label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={deleting}
                    onClick={deleteTicket}
                    title="Supprimer ce ticket"
                    aria-label="Supprimer ce ticket"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-rose-500/25 bg-rose-500/10 text-rose-300 transition hover:border-rose-400/50 hover:bg-rose-500/20 hover:text-rose-100 disabled:opacity-50"
                  >
                    {deleting ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </div>

              {/* Row 2: Unified full-width metadata & presence bar */}
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 rounded-xl border border-white/[0.07] bg-white/[0.025] px-3 py-2 text-[11px] text-[#9fb2c9]">
                {(() => {
                  const cd = getTicketContactDisplay(selected);
                  return (
                    <>
                      {cd.name && (
                        <span className="inline-flex items-center gap-1 font-semibold text-white">
                          <User className="h-3 w-3 shrink-0 text-[#7dede5]" />
                          {cd.name}
                        </span>
                      )}
                      {cd.realEmail && (
                        <span className="inline-flex min-w-0 items-center gap-1 truncate text-[#c8d8eb]">
                          <Mail className="h-3 w-3 shrink-0 text-[#7e91ad]" />
                          <span className="truncate">{cd.realEmail}</span>
                        </span>
                      )}
                      {cd.phone &&
                        (cd.whatsappHref ? (
                          <a
                            href={cd.whatsappHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Ouvrir sur WhatsApp"
                            className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/12 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-200 transition hover:bg-emerald-500/20"
                          >
                            <Phone className="h-2.5 w-2.5 shrink-0" />
                            {cd.phone}
                          </a>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-emerald-300">
                            <Phone className="h-3 w-3 shrink-0" />
                            {cd.phone}
                          </span>
                        ))}
                      {!cd.realEmail && !cd.phone && (
                        <span className="inline-flex items-center gap-1 text-amber-200/80">
                          <Mail className="h-3 w-3 shrink-0" /> Sans coordonnées
                        </span>
                      )}
                    </>
                  );
                })()}

                {selected.mac_address && (
                  <>
                    <span className="hidden h-3 w-px bg-white/10 sm:inline-block" />
                    {onOpenDeviceByMac ? (
                      <button
                        type="button"
                        onClick={() => onOpenDeviceByMac(selected.mac_address!)}
                        title="Ouvrir la fiche complète de cet appareil"
                        className="mac-mono inline-flex items-center gap-1 rounded-full border border-[#7dede5]/30 bg-[#7dede5]/10 px-2 py-0.5 text-[10.5px] font-semibold text-[#c8f4ff] transition hover:border-[#7dede5]/60 hover:bg-[#7dede5]/20 hover:text-white"
                      >
                        <Tv className="h-3 w-3 shrink-0 text-[#7dede5]" />
                        <span>{selected.mac_address}</span>
                        <span className="font-sans text-[10px] font-bold text-[#7dede5]">
                          · Profil
                        </span>
                      </button>
                    ) : (
                      <span className="mac-mono inline-flex items-center gap-1 text-[#c8f4ff]">
                        <Tv className="h-3 w-3 shrink-0" />
                        {selected.mac_address}
                      </span>
                    )}
                  </>
                )}

                {selected.presence && (() => {
                  const vipP = getPresenceInfo(selected.presence.vip_last_login_at);
                  const appP = getPresenceInfo(selected.presence.app_last_seen_at);
                  return (
                    <>
                      <span className="hidden h-3 w-px bg-white/10 sm:inline-block" />
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${
                          vipP.state === "online"
                            ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-200"
                            : vipP.state === "recent"
                              ? "border-amber-400/30 bg-amber-400/12 text-amber-200"
                              : "border-white/10 bg-white/[0.04] text-[#9fb2c9]"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            vipP.state === "online"
                              ? "animate-pulse bg-emerald-400 shadow-[0_0_8px_#34d399]"
                              : vipP.state === "recent"
                                ? "bg-amber-300"
                                : "bg-[#6e7e99]"
                          }`}
                        />
                        {vipP.state === "online"
                          ? "VIP en ligne"
                          : vipP.state === "none"
                            ? "VIP : jamais co."
                            : `VIP ${vipP.label}`}
                      </span>
                      {selected.presence.app_last_seen_at && (
                        <span className="inline-flex items-center gap-1 text-[10.5px] text-[#9fb2c9]">
                          <Tv className="h-3 w-3 text-[#7dede5]/80" />
                          App {appP.label}
                        </span>
                      )}
                      {selected.presence.playlists_count > 0 && (
                        <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10.5px] font-medium text-[#c8f4ff]">
                          {selected.presence.playlists_count} playlist{selected.presence.playlists_count > 1 ? "s" : ""}
                        </span>
                      )}
                    </>
                  );
                })()}

                <span className="ml-auto inline-flex items-center gap-1 text-[10.5px] text-[#6e7e99]">
                  <Clock className="h-3 w-3 shrink-0" />
                  {formatDateFr(selected.created_at)}
                </span>
              </div>

              {showTranslations && translatedSubject && translatedSubject !== selected.subject && (
                <div className="break-words text-xs italic text-[#7dede5]">
                  FR : {translatedSubject}
                </div>
              )}
              {aiSummaryFr && (
                <div className="inline-flex max-w-full items-start gap-1.5 rounded-lg border border-[#7dede5]/25 bg-[#7dede5]/8 px-2.5 py-1 text-[11px] text-[#c8f4ff]">
                  <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-[#7dede5]" />
                  <span className="break-words">{aiSummaryFr}</span>
                </div>
              )}
              {reconnectNotice && (
                <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                  <span>{reconnectNotice}</span>
                </div>
              )}
            </div>

            <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
              <div
                key={selected.id}
                ref={threadRef}
                onScroll={handleThreadScroll}
                className="admin-scrollbar min-h-0 min-w-0 flex-1 space-y-3 overflow-x-hidden overflow-y-auto py-3 pr-1.5"
              >
              {loadingThread ? (
                <div className="py-12 text-center text-xs text-[#8e9bb5]">Chargement…</div>
              ) : (
                messages.map((m, idx) => {
                  const parsed = parseMessageAttachments(m.body);
                  const aiParsed = stripAiMarkers(parsed.text);
                  const catParsed = extractCatalogueCardMarker(aiParsed.text);
                  const visibleText = catParsed.text;
                  const isAdmin = m.sender === "admin";
                  const isConfirming = confirmDeleteMsgId === m.id;
                  const lastAdminIdx = messages.reduce(
                    (acc, item, i) => (item.sender === "admin" ? i : acc),
                    -1
                  );
                  const showReceipt = isAdmin && !aiParsed.isAi && idx === lastAdminIdx;
                  const seenByClient = selected.unread_by_user === false;
                  if (aiParsed.isEscalatedNote) {
                    return (
                      <div key={m.id} className="flex justify-center py-1">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/35 bg-amber-400/10 px-3 py-1 text-[10.5px] font-semibold text-amber-200">
                          {aiParsed.text}
                        </span>
                      </div>
                    );
                  }
                  return (
                    <div
                      key={m.id}
                      className={`group flex min-w-0 max-w-full flex-col ${isAdmin ? "items-end" : "items-start"}`}
                    >
                      <div className="mb-1 flex min-w-0 max-w-full flex-wrap items-center gap-2">
                        <span
                          className={`break-all text-[10px] font-semibold uppercase tracking-wider ${
                            aiParsed.isAi ? "text-[#7dede5]" : "text-[#8e9bb5]"
                          }`}
                        >
                          {isAdmin
                            ? aiParsed.isAi
                              ? "Assistant IA (auto)"
                              : "Vous (Support ApazPlayer)"
                            : getTicketContactDisplay(selected).senderLabel}
                        </span>
                        {isConfirming ? (
                          <span className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={deletingMsgId === m.id}
                              onClick={() => deleteMessage(m.id)}
                              className="rounded-md bg-rose-500/25 px-1.5 py-0.5 text-[10px] font-bold text-rose-200 hover:bg-rose-500/40"
                            >
                              {deletingMsgId === m.id ? "…" : "Supprimer"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteMsgId(null)}
                              className="rounded-md p-0.5 text-[#8e9bb5] hover:text-white"
                              aria-label="Annuler"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteMsgId(m.id)}
                            title="Supprimer ce message"
                            className="rounded-md p-0.5 text-[#6e7e99] opacity-70 transition hover:bg-rose-500/15 hover:text-rose-300 sm:opacity-0 sm:group-hover:opacity-100"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                      <div
                        className={`min-w-0 max-w-[92%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-[12.5px] leading-relaxed [overflow-wrap:anywhere] sm:max-w-[82%] sm:px-4 ${
                          isAdmin
                            ? aiParsed.isAi
                              ? "rounded-tr-sm border border-[#7dede5]/30 bg-[#7dede5]/10 font-medium text-[#d8f8f6]"
                              : "rounded-tr-sm bg-gradient-to-r from-[#40baff] to-[#4870f4] font-medium text-[#02101f]"
                            : "rounded-tl-sm border border-white/10 bg-white/[0.06] text-[#e6f1fb]"
                        }`}
                      >
                        {visibleText}
                        <MessageAttachmentsView
                          attachments={parsed.attachments}
                          lightBubble={isAdmin && !aiParsed.isAi}
                        />
                      </div>
                      {isAdmin &&
                        !aiParsed.isAi &&
                        (() => {
                          const msgLang = catParsed.hasCatalogueCard
                            ? catParsed.lang || "fr"
                            : detectFree14DayMessageLang(visibleText);
                          if (!msgLang) return null;
                          const cta = FREE_TRIAL_CATALOGUE_CTA[msgLang] || FREE_TRIAL_CATALOGUE_CTA.fr;
                          const isRtl = msgLang === "ar";
                          const teaserSrc = getFreeTrialTeaserImageSrc(msgLang);
                          const ccBadge = catParsed.countryCode ? ` · ${catParsed.countryCode}` : "";
                          return (
                            <a
                              href="/vip"
                              target="_blank"
                              rel="noopener noreferrer"
                              dir={isRtl ? "rtl" : "ltr"}
                              className="group mt-2 flex w-full max-w-[92%] flex-col overflow-hidden rounded-2xl border border-[#38bdf8]/40 bg-[#071525]/90 text-left shadow-[0_14px_34px_-18px_rgba(56,189,248,0.45)] transition duration-200 hover:border-[#7dede5]/65 hover:bg-[#091c31] sm:max-w-[360px]"
                            >
                              <div className="relative w-full overflow-hidden border-b border-white/[0.08] bg-[#060d18]">
                                <img
                                  src={teaserSrc}
                                  alt={cta.title}
                                  loading="eager"
                                  draggable={false}
                                  className="block aspect-[1200/420] w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                                />
                                <span
                                  className={`absolute top-2 rounded-full border border-white/20 bg-black/55 px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-wider text-sky-200 backdrop-blur-md ${
                                    isRtl ? "left-2" : "right-2"
                                  }`}
                                >
                                  Aperçu client · {msgLang.toUpperCase()}{ccBadge}
                                </span>
                                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#071525]/80 via-transparent to-transparent" />
                              </div>
                              <div className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5">
                                <div className={`min-w-0 ${isRtl ? "text-right" : "text-left"}`}>
                                  <div className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#7dede5]">
                                    <Sparkles className="h-3 w-3 shrink-0" />
                                    <span>{cta.eyebrow}</span>
                                  </div>
                                  <div className="truncate text-[12.5px] font-bold text-white">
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
                            </a>
                          );
                        })()}
                      {isAdmin && (
                        <div className="mt-1 flex flex-wrap items-center justify-end gap-2">
                          {canEmailTicket(selected.email) &&
                            (m.emailed_at || emailedMsgIds[m.id] ? (
                              <span
                                title={`Envoyé par e-mail${m.emailed_to ? ` à ${m.emailed_to}` : ""}${m.emailed_at ? ` le ${formatDateFr(m.emailed_at)}` : ""}`}
                                className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300"
                              >
                                <Mail className="h-2.5 w-2.5" /> Envoyé par mail
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={pushingEmailMsgId === m.id}
                                onClick={() => pushMessageByEmail(m.id)}
                                title={`Envoyer ce message par e-mail à ${selected.email}`}
                                className={`inline-flex items-center gap-1 rounded-full border border-white/12 bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-[#9fb3cc] transition hover:border-[#7dede5]/40 hover:bg-[#7dede5]/12 hover:text-[#c8f4ff] disabled:opacity-50 ${
                                  showReceipt ? "opacity-100" : "opacity-80 sm:opacity-0 sm:group-hover:opacity-100"
                                }`}
                              >
                                {pushingEmailMsgId === m.id ? (
                                  <Loader2 className="h-2.5 w-2.5 animate-spin" />
                                ) : (
                                  <Mail className="h-2.5 w-2.5" />
                                )}
                                {pushingEmailMsgId === m.id ? "Envoi mail…" : "Envoyer ce msg par mail"}
                              </button>
                            ))}
                          {showReceipt && (
                            <span
                              className={`inline-flex items-center gap-1 text-[10px] font-medium ${
                                seenByClient ? "text-[#7dede5]" : "text-[#6e7e99]"
                              }`}
                            >
                              {seenByClient ? (
                                <>
                                  <CheckCheck className="h-3 w-3" /> Vu par le client
                                </>
                              ) : (
                                <>
                                  <Check className="h-3 w-3" /> Envoyé
                                </>
                              )}
                            </span>
                          )}
                        </div>
                      )}
                      {!isAdmin && aiParsed.text.trim().length > 0 && (
                        <div className="mt-1 flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={translatingMsgId === m.id || translating}
                            onClick={() => handleTranslateSingleMessage(m)}
                            title="Traduire ce message en français"
                            className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-[#9fb3cc] transition hover:border-[#7dede5]/40 hover:bg-[#7dede5]/12 hover:text-[#c8f4ff] disabled:opacity-50"
                          >
                            {translatingMsgId === m.id ? (
                              <Loader2 className="h-2.5 w-2.5 animate-spin" />
                            ) : (
                              <Languages className="h-2.5 w-2.5 text-[#7dede5]" />
                            )}
                            {translatingMsgId === m.id
                              ? "Traduction…"
                              : translatedMsgs[m.id]
                                ? showTranslations
                                  ? "Masquer FR"
                                  : "Voir FR"
                                : "Traduire FR"}
                          </button>
                        </div>
                      )}
                      {showTranslations && translatedMsgs[m.id] && (
                        <div className="mt-1 max-w-[85%] whitespace-pre-wrap break-words rounded-xl border border-[#7dede5]/25 bg-[#7dede5]/[0.07] px-3.5 py-2 text-[11px] leading-relaxed text-[#c8f4ff]">
                          <span className="mr-1.5 font-bold uppercase tracking-wider text-[#7dede5]">
                            FR :
                          </span>
                          {translatedMsgs[m.id]}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
              </div>
              {showScrollBottom && (
                <button
                  type="button"
                  onClick={() => scrollThreadToBottom(true)}
                  title="Aller aux derniers messages"
                  className="absolute bottom-3 right-3 z-10 inline-flex items-center gap-1.5 rounded-full border border-[#7dede5]/45 bg-[#0b1629]/95 px-3 py-1.5 text-[11px] font-semibold text-[#c8f4ff] shadow-[0_8px_24px_rgba(0,0,0,0.45)] backdrop-blur-md transition hover:border-[#7dede5] hover:bg-[#112440] hover:text-white"
                >
                  <ArrowDown className="h-3.5 w-3.5 text-[#7dede5]" />
                  <span>Derniers messages</span>
                </button>
              )}
            </div>

            {/* Mobile toggle for AI / MAJ / VIP tools */}
            <div className="flex shrink-0 items-center justify-between gap-2 border-t border-white/10 pt-1.5 lg:hidden">
              <button
                type="button"
                onClick={() => setMobileToolsOpen((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                  mobileToolsOpen || copilotOpen
                    ? "border-[#7dede5]/45 bg-[#7dede5]/15 text-[#c8f4ff]"
                    : "border-white/12 bg-white/[0.05] text-[#c5d9e8]"
                }`}
              >
                <Sparkles className="h-3 w-3 text-[#7dede5]" />
                <span>{mobileToolsOpen ? "Masquer outils IA & VIP" : "Outils IA, MAJ & VIP"}</span>
              </button>
              {canEmailTicket(selected.email) && (
                <button
                  type="button"
                  onClick={() => setNotifyEmailOnSend((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[10.5px] font-semibold transition ${
                    notifyEmailOnSend
                      ? "border-emerald-400/50 bg-emerald-400/18 text-emerald-200"
                      : "border-white/12 bg-white/[0.04] text-[#8e9bb5]"
                  }`}
                >
                  {notifyEmailOnSend ? <Check className="h-3 w-3" /> : <Mail className="h-3 w-3" />}
                  <span>Mail {notifyEmailOnSend ? "OUI" : ""}</span>
                </button>
              )}
            </div>

            {/* AI Copilot bar */}
            <div
              className={`shrink-0 space-y-1.5 border-t border-white/10 pt-2 ${
                mobileToolsOpen || copilotOpen ? "block" : "hidden lg:block"
              }`}
            >
              {copilotOpen && selected && (
                <div className="max-h-[34vh] overflow-y-auto">
                  <AdminAiCopilotPanel
                    key={selected.id}
                    ticketId={selected.id}
                    subject={selected.subject}
                    macAddress={selected.mac_address}
                    platform={selected.platform}
                    clientEmail={selected.email}
                    presence={(() => {
                      const vip = getPresenceInfo(selected.presence?.vip_last_login_at);
                      const app = getPresenceInfo(selected.presence?.app_last_seen_at);
                      return {
                        vip_state: vip.state,
                        vip_label: vip.label,
                        app_state: app.state,
                        app_label: app.label,
                        playlists_count: selected.presence?.playlists_count ?? 0,
                        device_status: selected.presence?.device_status ?? null,
                      };
                    })()}
                    conversation={messages.map((m) => ({
                      sender: m.sender === "admin" ? "admin" : "client",
                      text: m.body,
                    }))}
                    onClose={() => setCopilotOpen(false)}
                    onInsertReply={({ reply: nextReply, lang, replyFr }) => {
                      setReply(nextReply);
                      if (lang) setAiDetectedLang(lang);
                      setAiReplyFr(replyFr || null);
                      setDraftAlreadyTranslated(
                        Boolean(autoTranslateLang && lang === autoTranslateLang)
                      );
                    }}
                  />
                </div>
              )}

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={aiBusy || messages.length === 0}
                  onClick={() => handleAiDraft()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#7dede5]/40 bg-[#7dede5]/12 px-3 py-1.5 text-[11px] font-bold text-[#c8f4ff] transition hover:bg-[#7dede5]/22 disabled:opacity-50"
                >
                  {aiBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5 text-[#7dede5]" />
                  )}
                  {aiBusy ? "Rédaction IA…" : "Proposer une réponse IA"}
                </button>

                <button
                  type="button"
                  disabled={messages.length === 0}
                  onClick={() => setCopilotOpen((v) => !v)}
                  title="Ouvrir ton assistant IA privé pour analyser cette conversation"
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-bold transition disabled:opacity-50 ${
                    copilotOpen
                      ? "border-violet-400/60 bg-violet-500/28 text-white shadow-[0_0_16px_rgba(139,92,246,0.28)]"
                      : "border-violet-400/35 bg-violet-500/12 text-violet-200 hover:bg-violet-500/22"
                  }`}
                >
                  <Bot className="h-3.5 w-3.5 text-violet-300" />
                  Copilote IA
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const cc = selected?.presence?.country_code || null;
                    const resolvedLang = resolveQuickMsgLang(
                      autoTranslateLang,
                      aiDetectedLang,
                      cc
                    );
                    const msg = buildCatalogueCardMessage(resolvedLang, cc);
                    setReply(msg);
                    setDraftAlreadyTranslated(
                      Boolean(autoTranslateLang && resolvedLang === autoTranslateLang)
                    );
                    setAiReplyFr(
                      resolvedLang !== "fr"
                        ? extractCatalogueCardMarker(buildCatalogueCardMessage("fr", cc)).text
                        : null
                    );
                  }}
                  title={`Insérer la carte Catalogue adaptée à la langue & localisation du client${
                    selected?.presence?.country_code ? ` (${selected.presence.country_code})` : ""
                  }`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/35 bg-sky-400/12 px-3 py-1.5 text-[11px] font-bold text-sky-200 transition hover:border-sky-300/60 hover:bg-sky-400/22 hover:text-white"
                >
                  <Sparkles className="h-3.5 w-3.5 text-sky-300" />
                  Catalogue
                  {selected?.presence?.country_code ? (
                    <span className="rounded bg-sky-400/20 px-1 py-0.5 text-[9px] font-semibold uppercase text-sky-100">
                      {selected.presence.country_code}
                    </span>
                  ) : null}
                </button>

                <div ref={updateMenuRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setUpdateMenuOpen((v) => !v)}
                    title="Insérer un message prêt à envoyer avec le lien de la dernière mise à jour"
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-semibold transition ${
                      updateMenuOpen
                        ? "border-emerald-400/50 bg-emerald-400/20 text-emerald-100"
                        : "border-emerald-400/30 bg-emerald-400/10 text-emerald-200 hover:bg-emerald-400/20"
                    }`}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Lien MAJ
                  </button>

                  {updateMenuOpen && (() => {
                    const resolvedLang = resolveQuickMsgLang(
                      autoTranslateLang,
                      aiDetectedLang,
                      selected?.presence?.country_code
                    );
                    const clientPlatform = String(selected?.platform || "").toLowerCase();
                    const options: Array<{
                      key: UpdatePlatformKey;
                      label: string;
                      sub: string;
                      version?: string;
                      icon: typeof Gamepad2;
                      match: boolean;
                    }> = [
                      {
                        key: "ps5",
                        label: "PlayStation 5",
                        sub: "Prospero Store · .zip",
                        version: latestVersions.ps5,
                        icon: Gamepad2,
                        match: clientPlatform.includes("ps5") || clientPlatform.includes("playstation"),
                      },
                      {
                        key: "windows",
                        label: "Windows",
                        sub: "Setup .exe + portable",
                        version: latestVersions.windows,
                        icon: Monitor,
                        match: clientPlatform.includes("win"),
                      },
                      {
                        key: "android",
                        label: "Android & TV",
                        sub: `APK + Downloader ${DOWNLOADER_CODE}`,
                        version: latestVersions.android,
                        icon: Smartphone,
                        match: clientPlatform.includes("android") || clientPlatform.includes("fire"),
                      },
                    ];

                    return (
                      <div className="absolute bottom-full left-0 z-40 mb-2 w-64 rounded-2xl border border-white/15 bg-[#0b1324]/98 p-1.5 shadow-2xl backdrop-blur-xl">
                        <div className="flex items-center justify-between px-2.5 py-1.5">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#8e9bb5]">
                            Dernière mise à jour
                          </span>
                          <span className="rounded-full bg-[#7dede5]/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#7dede5]">
                            {resolvedLang}
                          </span>
                        </div>
                        <div className="space-y-0.5">
                          {options.map((opt) => {
                            const Icon = opt.icon;
                            return (
                              <button
                                key={opt.key}
                                type="button"
                                onClick={() => {
                                  const msg = buildAppUpdateMessage(
                                    opt.key,
                                    resolvedLang,
                                    opt.version
                                  );
                                  setReply(msg);
                                  setDraftAlreadyTranslated(
                                    Boolean(autoTranslateLang && resolvedLang === autoTranslateLang)
                                  );
                                  setUpdateMenuOpen(false);
                                }}
                                className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition hover:bg-white/10"
                              >
                                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-400/15 text-emerald-300">
                                  <Icon className="h-3.5 w-3.5" />
                                </span>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5">
                                    <span className="text-xs font-semibold text-white">
                                      {opt.label}
                                    </span>
                                    {opt.version && (
                                      <span className="rounded bg-white/10 px-1 py-0.5 text-[9px] font-medium text-[#c5d9e8]">
                                        v{opt.version.replace(/^v/i, "")}
                                      </span>
                                    )}
                                    {opt.match && (
                                      <span className="rounded bg-emerald-400/20 px-1 py-0.5 text-[9px] font-semibold text-emerald-300">
                                        Client
                                      </span>
                                    )}
                                  </div>
                                  <div className="truncate text-[10px] text-[#8e9bb5]">
                                    {opt.sub}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {(() => {
                  const resolvedLang = resolveQuickMsgLang(
                    autoTranslateLang,
                    aiDetectedLang,
                    selected?.presence?.country_code
                  );
                  return (
                    <div
                      className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-amber-400/25 bg-amber-400/[0.06] p-0.5"
                      title={`Pass VIP — insertion automatique (${resolvedLang.toUpperCase()})`}
                    >
                      <span className="inline-flex items-center gap-1 pl-2 pr-1 text-[10px] font-bold uppercase tracking-wider text-amber-300/90">
                        <Crown className="h-3 w-3" />
                        VIP
                      </span>
                      {VIP_PASS_QUICK_BUTTONS.map((btn) => (
                        <button
                          key={btn.key}
                          type="button"
                          onClick={() => {
                            const msg = buildVipPassActivatedMessage(
                              btn.key,
                              resolvedLang,
                              selected?.platform
                            );
                            setReply(msg);
                            setDraftAlreadyTranslated(
                              Boolean(autoTranslateLang && resolvedLang === autoTranslateLang)
                            );
                            setAiReplyFr(
                              resolvedLang !== "fr"
                                ? buildVipPassActivatedMessage(btn.key, "fr", selected?.platform)
                                : null
                            );
                          }}
                          title={`${btn.title} (${resolvedLang.toUpperCase()})`}
                          className="rounded-lg border border-amber-400/25 bg-amber-400/12 px-2 py-1 text-[11px] font-semibold text-amber-100 transition hover:border-amber-300/50 hover:bg-amber-400/25 hover:text-white"
                        >
                          {btn.label}
                        </button>
                      ))}
                    </div>
                  );
                })()}

                {reply.trim() && (
                  <>
                    <button
                      type="button"
                      disabled={aiBusy}
                      onClick={() => handleAiRewrite("Rends cette réponse plus courte et directe.")}
                      className="rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px] font-medium text-[#c5d9e8] transition hover:bg-white/10 disabled:opacity-50"
                    >
                      Plus court
                    </button>
                    <button
                      type="button"
                      disabled={aiBusy}
                      onClick={() => handleAiRewrite("Reformule de manière plus professionnelle et chaleureuse.")}
                      className="rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px] font-medium text-[#c5d9e8] transition hover:bg-white/10 disabled:opacity-50"
                    >
                      Plus pro
                    </button>
                    {aiDetectedLang &&
                      ["en", "es", "pt", "ar", "ja", "zh", "ru", "de", "it", "nl"].includes(aiDetectedLang) && (
                        <button
                          type="button"
                          disabled={aiBusy}
                          onClick={() =>
                            handleAiRewrite(
                              "Traduis fidèlement ma réponse dans la langue du client avec un ton support naturel.",
                              aiDetectedLang as "en" | "es" | "pt" | "ar" | "ja" | "zh" | "ru" | "de" | "it" | "nl"
                            )
                          }
                          className="rounded-xl border border-amber-400/35 bg-amber-400/12 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200 transition hover:bg-amber-400/20 disabled:opacity-50"
                        >
                          Traduire → {aiDetectedLang.toUpperCase()}
                        </button>
                      )}
                  </>
                )}
              </div>

              {aiListening && <VoiceListeningPill lang="fr" interim={aiInterim} />}
              <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center">
                <input
                  type="text"
                  value={aiInstruction}
                  onChange={(e) => setAiInstruction(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (!aiBusy && aiInstruction.trim()) {
                        handleAiRewrite(aiInstruction);
                      }
                    }
                  }}
                  placeholder="Consigne IA (ex: dis-lui que sa ligne est activée…)"
                  className="input-apaz w-full min-w-0 rounded-xl px-3 py-1.5 text-xs text-white placeholder:text-[#8e9bb5]/75 sm:flex-1 sm:text-[11px]"
                />
                <div className="flex shrink-0 items-center gap-1.5">
                  <VoiceDictationButton
                    lang="fr"
                    size="sm"
                    icon="mic"
                    disabled={aiBusy}
                    title="Dicter la consigne IA (texte)"
                    onTranscript={(text) =>
                      setAiInstruction((prev) => appendDictatedText(prev, text))
                    }
                    onListeningChange={setAiListening}
                    onInterimChange={setAiInterim}
                    onError={setErr}
                  />
                  <button
                    type="button"
                    disabled={aiBusy || (!aiInstruction.trim() && !reply.trim())}
                    onClick={() => handleAiRewrite(aiInstruction)}
                    className="inline-flex flex-1 shrink-0 items-center justify-center gap-1 rounded-xl border border-white/15 bg-white/8 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-white/15 disabled:opacity-40 sm:flex-initial"
                  >
                    <Wand2 className="h-3 w-3 text-[#7dede5]" />
                    Reformuler
                  </button>
                </div>
              </div>
            </div>

            <AdminOfflineReminderBanner />
            <form onSubmit={sendReply} className="mt-1.5 shrink-0 min-w-0 space-y-1.5">
              <PendingAttachmentsStrip
                attachments={pendingAttachments}
                onRemove={(id) =>
                  setPendingAttachments((prev) => prev.filter((a) => a.id !== id))
                }
              />
              <div
                className={`flex-wrap items-center gap-2 text-[11px] ${
                  mobileToolsOpen ? "flex" : "hidden lg:flex"
                }`}
              >
                <label className="inline-flex max-w-full flex-wrap items-center gap-1.5 text-[#8e9bb5]">
                  <Languages className="h-3.5 w-3.5 shrink-0 text-[#7dede5]" />
                  <span>Auto-traduire à l&apos;envoi :</span>
                  <select
                    value={autoTranslateLang}
                    onChange={(e) => {
                      setAutoTranslateLang(e.target.value);
                      setDraftAlreadyTranslated(false);
                    }}
                    className="max-w-full rounded-lg border border-white/12 bg-[#070d1a] px-2 py-1 text-[11px] font-medium text-white outline-none focus:border-[#7dede5]/50"
                  >
                    <option value="">Désactivé (tel quel)</option>
                    {AUTO_TRANSLATE_LANGS.map((lang) => (
                      <option key={lang.code} value={lang.code}>
                        {lang.label}
                      </option>
                    ))}
                  </select>
                </label>
                {autoTranslateLang && (
                  <span className="rounded-full bg-[#7dede5]/12 px-2 py-0.5 text-[10px] font-medium text-[#7dede5]">
                    FR → {autoTranslateLang.toUpperCase()}
                  </span>
                )}
                {canEmailTicket(selected.email) && (
                  <button
                    type="button"
                    onClick={() => setNotifyEmailOnSend((v) => !v)}
                    title={`Si activé, la PROCHAINE réponse envoyée partira aussi par e-mail à ${selected.email}`}
                    className={`ml-auto inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                      notifyEmailOnSend
                        ? "border-emerald-400/50 bg-emerald-400/18 text-emerald-200"
                        : "border-white/12 bg-white/[0.04] text-[#8e9bb5] hover:border-white/25 hover:text-white"
                    }`}
                  >
                    {notifyEmailOnSend ? <Check className="h-3 w-3" /> : <Mail className="h-3 w-3" />}
                    {notifyEmailOnSend
                      ? "Aussi par mail à l'envoi : OUI"
                      : "Aussi par mail à l'envoi"}
                  </button>
                )}
              </div>
              {replyListening && <VoiceListeningPill lang="fr" interim={replyInterim} />}
              <div className="flex items-end gap-1.5 sm:gap-2">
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
                  title="Joindre un fichier (image, audio, PDF, TXT, M3U, ZIP — max 10 Mo)"
                  aria-label="Joindre un fichier"
                  className="inline-flex h-10 w-9 shrink-0 items-center justify-center rounded-xl border border-white/12 bg-white/[0.05] text-[#c5d9e8] transition hover:border-white/25 hover:bg-white/[0.1] hover:text-white disabled:opacity-40 sm:w-10"
                >
                  {uploadingFile ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Paperclip className="h-4 w-4" />
                  )}
                </button>
                <textarea
                  rows={1}
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      if (!sending && (reply.trim() || pendingAttachments.length > 0)) {
                        e.currentTarget.form?.requestSubmit();
                      }
                    }
                  }}
                  placeholder="Écrivez votre réponse…"
                  className="input-apaz max-h-32 min-h-[40px] min-w-0 flex-1 resize-y rounded-xl px-3 py-2 text-sm leading-snug sm:max-h-40 sm:min-h-[52px] sm:px-3.5 sm:text-xs"
                />
                <VoiceDictationButton
                  lang="fr"
                  icon="mic"
                  disabled={sending}
                  title="Dicter le message en texte"
                  onTranscript={(text) => {
                    setReply((prev) => appendDictatedText(prev, text));
                    setDraftAlreadyTranslated(false);
                  }}
                  onListeningChange={setReplyListening}
                  onInterimChange={setReplyInterim}
                  onError={setErr}
                />
                <button
                  type="submit"
                  disabled={sending || uploadingFile || (!reply.trim() && pendingAttachments.length === 0)}
                  aria-label="Répondre"
                  className="btn-apaz inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 text-xs disabled:opacity-40 sm:px-4"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{sending ? "Envoi…" : "Répondre"}</span>
                </button>
              </div>
              {aiReplyFr && (
                <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/[0.07] px-3 py-2 text-[11px] leading-relaxed text-emerald-100">
                  <span className="font-bold text-emerald-300">
                    Aperçu FR du brouillon
                    {(autoTranslateLang || aiDetectedLang)
                      ? ` (${(autoTranslateLang || aiDetectedLang || "").toUpperCase()})`
                      : ""}{" "}
                    :
                  </span>{" "}
                  {aiReplyFr}
                </div>
              )}
            </form>
          </>
        )}
      </div>
    </section>
  );
}

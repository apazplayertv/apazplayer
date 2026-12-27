"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowDown, CheckCircle2, Clock, Gift, ListVideo, Loader2, Sparkles, ShieldCheck } from "lucide-react";
import type { PanelLang } from "@/lib/i18n";
import { FREE_OFFER_DURATION_DAYS, getFreeOfferPlatformLabel } from "@/lib/free-offer";
import { trackVipEvent } from "@/lib/vip-analytics";

interface FreeYearCopy {
  badge: (plat: string) => string;
  heroTitle: (plat: string) => string;
  cta: string;
  activating: string;
  trustLine: string;
  successBadge: string;
  successTitle: (plat: string) => string;
  successSub: (dateStr: string) => string;
  successVipHint: string;
  successPlaylistCta: string;
  successCta: string;
  errorGeneric: string;
  errorNetwork: string;
  hoursLeft: (h: number) => string;
  daysLeft: (d: number) => string;
}

const FREE_YEAR_COPY: Record<PanelLang, FreeYearCopy> = {
  fr: {
    badge: (plat) => `BONUS ${plat.toUpperCase()}`,
    heroTitle: (plat) => `+1 mois offert sur votre ${plat}`,
    cta: "Activer mon mois offert",
    activating: "Activation en cours…",
    trustLine: "Sans carte bancaire · 1 playlist incluse · Activation immédiate",
    successBadge: "+1 MOIS ACTIVÉ",
    successTitle: (plat) => `Votre ${plat} est prolongé d'1 mois !`,
    successSub: (dateStr) =>
      `Valable jusqu'au ${dateStr}. Ajoutez votre playlist ci-dessous.`,
    successVipHint:
      "Catalogue des Pass VIP débloqué (cumulable après votre mois offert).",
    successPlaylistCta: "Ajouter ma playlist",
    successCta: "Découvrir les Pass VIP",
    errorGeneric: "Impossible d'activer votre mois offert pour le moment.",
    errorNetwork: "Erreur réseau. Veuillez réessayer.",
    hoursLeft: (h) => `${h}h restantes`,
    daysLeft: (d) => `${d}j restant${d > 1 ? "s" : ""}`,
  },
  en: {
    badge: (plat) => `${plat.toUpperCase()} BONUS`,
    heroTitle: (plat) => `+1 Free Month on your ${plat}`,
    cta: "Activate my free month",
    activating: "Activating…",
    trustLine: "No credit card · 1 playlist included · Instant activation",
    successBadge: "+1 FREE MONTH ACTIVE",
    successTitle: (plat) => `Your ${plat} is extended by 1 month!`,
    successSub: (dateStr) =>
      `Valid until ${dateStr}. Add your playlist below.`,
    successVipHint:
      "VIP Pass catalog unlocked (starts after your free month).",
    successPlaylistCta: "Add my playlist",
    successCta: "Explore VIP Passes",
    errorGeneric: "Could not activate your free month right now.",
    errorNetwork: "Network error. Please try again.",
    hoursLeft: (h) => `${h}h left`,
    daysLeft: (d) => `${d}d left`,
  },
  es: {
    badge: (plat) => `BONO ${plat.toUpperCase()}`,
    heroTitle: (plat) => `+1 mes gratis en tu ${plat}`,
    cta: "Activar mi mes gratis",
    activating: "Activando…",
    trustLine: "Sin tarjeta · 1 lista incluida · Activación inmediata",
    successBadge: "+1 MES ACTIVADO",
    successTitle: (plat) => `¡Tu ${plat} se amplió 1 mes!`,
    successSub: (dateStr) =>
      `Válido hasta el ${dateStr}. Añade tu lista abajo.`,
    successVipHint:
      "Catálogo de Pases VIP desbloqueado (acumulable tras tu mes gratis).",
    successPlaylistCta: "Añadir mi lista",
    successCta: "Descubrir Pases VIP",
    errorGeneric: "No se pudo activar tu mes gratis ahora mismo.",
    errorNetwork: "Error de red. Inténtalo de nuevo.",
    hoursLeft: (h) => `${h}h restantes`,
    daysLeft: (d) => `${d}d restantes`,
  },
  pt: {
    badge: (plat) => `BÓNUS ${plat.toUpperCase()}`,
    heroTitle: (plat) => `+1 mês grátis no seu ${plat}`,
    cta: "Ativar o meu mês grátis",
    activating: "A ativar…",
    trustLine: "Sem cartão · 1 playlist incluída · Ativação imediata",
    successBadge: "+1 MÊS ATIVADO",
    successTitle: (plat) => `O seu ${plat} foi prolongado por 1 mês!`,
    successSub: (dateStr) =>
      `Válido até ${dateStr}. Adicione a sua playlist abaixo.`,
    successVipHint:
      "Catálogo de Passes VIP desbloqueado (começa após o seu mês grátis).",
    successPlaylistCta: "Adicionar playlist",
    successCta: "Ver Passes VIP",
    errorGeneric: "Não foi possível ativar o seu mês grátis neste momento.",
    errorNetwork: "Erro de rede. Tente novamente.",
    hoursLeft: (h) => `${h}h restantes`,
    daysLeft: (d) => `${d}d restantes`,
  },
  ar: {
    badge: (plat) => `مكافأة ${plat.toUpperCase()}`,
    heroTitle: (plat) => `شهر مجاني إضافي على ${plat}`,
    cta: "تفعيل شهري المجاني",
    activating: "جارٍ التفعيل…",
    trustLine: "بدون بطاقة بنكية · قائمة واحدة · تفعيل فوري",
    successBadge: "تم تفعيل الشهر المجاني",
    successTitle: (plat) => `تم تمديد ${plat} لمدة شهر إضافي!`,
    successSub: (dateStr) =>
      `صالح حتى ${dateStr}. أضف قائمتك أدناه.`,
    successVipHint:
      "تم فتح كتالوج باقات VIP (يبدأ بعد شهرك المجاني).",
    successPlaylistCta: "إضافة قائمتي",
    successCta: "اكتشف باقات VIP",
    errorGeneric: "تعذر تفعيل الشهر المجاني حالياً.",
    errorNetwork: "خطأ في الشبكة. يرجى المحاولة مجدداً.",
    hoursLeft: (h) => `متبقي ${h} ساعة`,
    daysLeft: (d) => `متبقي ${d} يوم`,
  },
  ja: {
    badge: (plat) => `${plat.toUpperCase()} 特典`,
    heroTitle: (plat) => `${plat} に +1ヶ月無料延長`,
    cta: "+1ヶ月無料を有効化する",
    activating: "有効化中…",
    trustLine: "カード不要 · プレイリスト1件込み · 即時反映",
    successBadge: "+1ヶ月延長 有効",
    successTitle: (plat) => `${plat} が +1ヶ月延長されました！`,
    successSub: (dateStr) =>
      `有効期限：${dateStr}。下からプレイリストを追加してください。`,
    successVipHint:
      "VIPパスカタログ解放済み（無料期間終了後に開始）。",
    successPlaylistCta: "プレイリストを追加",
    successCta: "VIPパスを見る",
    errorGeneric: "現在、+1ヶ月の無料延長を有効化できませんでした。",
    errorNetwork: "ネットワークエラー。もう一度お試しください。",
    hoursLeft: (h) => `残り${h}時間`,
    daysLeft: (d) => `残り${d}日`,
  },
  zh: {
    badge: (plat) => `${plat.toUpperCase()} 额外礼遇`,
    heroTitle: (plat) => `${plat} 额外赠送 +1 个月免费试用`,
    cta: "激活我的 +1 个月免费试用",
    activating: "正在激活…",
    trustLine: "无需银行卡 · 含 1 个播放列表 · 立即激活",
    successBadge: "+1 个月试用已激活",
    successTitle: (plat) => `您的 ${plat} 已成功延长 1 个月！`,
    successSub: (dateStr) =>
      `有效期至 ${dateStr}，请在下方添加播放列表。`,
    successVipHint:
      "VIP 通行证目录已解锁（免费月结束后生效）。",
    successPlaylistCta: "添加我的播放列表",
    successCta: "探索 VIP 通行证",
    errorGeneric: "暂时无法激活 +1 个月免费试用。",
    errorNetwork: "网络错误，请重试。",
    hoursLeft: (h) => `剩余 ${h} 小时`,
    daysLeft: (d) => `剩余 ${d} 天`,
  },
  ru: {
    badge: (plat) => `БОНУС ${plat.toUpperCase()}`,
    heroTitle: (plat) => `+1 месяц бесплатно на ${plat}`,
    cta: "Активировать +1 бесплатный месяц",
    activating: "Активация…",
    trustLine: "Без карты · 1 плейлист включён · Мгновенная активация",
    successBadge: "+1 МЕСЯЦ АКТИВИРОВАН",
    successTitle: (plat) => `Ваш ${plat} продлён на 1 месяц!`,
    successSub: (dateStr) =>
      `Действует до ${dateStr}. Добавьте плейлист ниже.`,
    successVipHint:
      "Каталог VIP-пропусков открыт (стартует после бесплатного месяца).",
    successPlaylistCta: "Добавить плейлист",
    successCta: "Смотреть VIP-пропуска",
    errorGeneric: "Не удалось активировать бесплатный месяц.",
    errorNetwork: "Ошибка сети. Попробуйте ещё раз.",
    hoursLeft: (h) => `осталось ${h}ч`,
    daysLeft: (d) => `осталось ${d}д`,
  },
  de: {
    badge: (plat) => `${plat.toUpperCase()}-BONUS`,
    heroTitle: (plat) => `+1 Gratis-Monat auf deinem ${plat}`,
    cta: "Meinen Gratis-Monat aktivieren",
    activating: "Wird aktiviert…",
    trustLine: "Ohne Kreditkarte · 1 Playlist inklusive · Sofort aktiv",
    successBadge: "+1 GRATIS-MONAT AKTIV",
    successTitle: (plat) => `Dein ${plat} wurde um 1 Monat verlängert!`,
    successSub: (dateStr) =>
      `Gültig bis ${dateStr}. Füge unten deine Playlist hinzu.`,
    successVipHint:
      "VIP-Pass-Katalog freigeschaltet (startet nach deinem Gratis-Monat).",
    successPlaylistCta: "Meine Playlist hinzufügen",
    successCta: "VIP-Pässe entdecken",
    errorGeneric: "Der Gratis-Monat konnte gerade nicht aktiviert werden.",
    errorNetwork: "Netzwerkfehler. Bitte erneut versuchen.",
    hoursLeft: (h) => `noch ${h} Std.`,
    daysLeft: (d) => `noch ${d} T.`,
  },
  it: {
    badge: (plat) => `BONUS ${plat.toUpperCase()}`,
    heroTitle: (plat) => `+1 mese gratis sul tuo ${plat}`,
    cta: "Attiva il mio mese gratis",
    activating: "Attivazione in corso…",
    trustLine: "Senza carta · 1 playlist inclusa · Attivazione immediata",
    successBadge: "+1 MESE ATTIVO",
    successTitle: (plat) => `Il tuo ${plat} è stato esteso di 1 mese!`,
    successSub: (dateStr) =>
      `Valido fino al ${dateStr}. Aggiungi la tua playlist qui sotto.`,
    successVipHint:
      "Catalogo Pass VIP sbloccato (parte dopo il mese gratis).",
    successPlaylistCta: "Aggiungi la mia playlist",
    successCta: "Scopri i Pass VIP",
    errorGeneric: "Impossibile attivare il mese gratis al momento.",
    errorNetwork: "Errore di rete. Riprova.",
    hoursLeft: (h) => `${h}h rimaste`,
    daysLeft: (d) => `${d}g rimasti`,
  },
  nl: {
    badge: (plat) => `${plat.toUpperCase()}-BONUS`,
    heroTitle: (plat) => `+1 gratis maand op je ${plat}`,
    cta: "Activeer mijn gratis maand",
    activating: "Activeren…",
    trustLine: "Zonder creditcard · 1 afspeellijst inbegrepen · Direct actief",
    successBadge: "+1 GRATIS MAAND ACTIEF",
    successTitle: (plat) => `Je ${plat} is met 1 maand verlengd!`,
    successSub: (dateStr) =>
      `Geldig tot ${dateStr}. Voeg hieronder je afspeellijst toe.`,
    successVipHint:
      "VIP-passencatalogus ontgrendeld (start na je gratis maand).",
    successPlaylistCta: "Mijn afspeellijst toevoegen",
    successCta: "Ontdek VIP-passen",
    errorGeneric: "Kan de gratis maand nu niet activeren.",
    errorNetwork: "Netwerkfout. Probeer opnieuw.",
    hoursLeft: (h) => `nog ${h}u`,
    daysLeft: (d) => `nog ${d}d`,
  },
  pl: {
    badge: (plat) => `BONUS ${plat.toUpperCase()}`,
    heroTitle: (plat) => `+1 darmowy miesiąc na ${plat}`,
    cta: "Aktywuj darmowy miesiąc",
    activating: "Aktywowanie…",
    trustLine: "Bez karty · 1 lista w zestawie · Natychmiast aktywny",
    successBadge: "+1 DARMOWY MIESIĄC AKTYWNY",
    successTitle: (plat) => `Twój ${plat} został przedłużony o 1 miesiąc!`,
    successSub: (dateStr) =>
      `Ważny do ${dateStr}. Dodaj swoją listę poniżej.`,
    successVipHint:
      "Katalog VIP Pass odblokowany (start po darmowym miesiącu).",
    successPlaylistCta: "Dodaj moją listę",
    successCta: "Odkryj VIP Pass",
    errorGeneric: "Nie można teraz aktywować darmowego miesiąca.",
    errorNetwork: "Błąd sieci. Spróbuj ponownie.",
    hoursLeft: (h) => `zostało ${h} godz.`,
    daysLeft: (d) => `zostało ${d} dni`,
  },
  tr: {
    badge: (plat) => `${plat.toUpperCase()} BONUSU`,
    heroTitle: (plat) => `${plat} cihazınızda +1 ücretsiz ay`,
    cta: "Ücretsiz ayımı etkinleştir",
    activating: "Etkinleştiriliyor…",
    trustLine: "Kart gerekmez · 1 liste dahil · Anında aktif",
    successBadge: "+1 ÜCRETSİZ AY AKTİF",
    successTitle: (plat) => `${plat} cihazınız 1 ay uzatıldı!`,
    successSub: (dateStr) =>
      `${dateStr} tarihine kadar geçerli. Listenizi aşağıdan ekleyin.`,
    successVipHint:
      "VIP Pass kataloğu açıldı (ücretsiz ayınızdan sonra başlar).",
    successPlaylistCta: "Listemi ekle",
    successCta: "VIP Pass'ları keşfet",
    errorGeneric: "Ücretsiz ay şu anda etkinleştirilemiyor.",
    errorNetwork: "Ağ hatası. Tekrar deneyin.",
    hoursLeft: (h) => `${h} sa kaldı`,
    daysLeft: (d) => `${d} g kaldı`,
  },
};

function formatDateByLang(iso: string, lang: PanelLang): string {
  try {
    const d = new Date(iso);
    return new Intl.DateTimeFormat(lang, {
      day: "2-digit",
      month: "long",
      year: "numeric",
    }).format(d);
  } catch {
    return iso.slice(0, 10);
  }
}

export function VipFreeYearCard({
  lang,
  memberCode: _memberCode,
  platform,
  effectiveStatus,
  trialEndsAt,
  onClaimed,
  onAddPlaylist,
  onExploreVipPasses,
}: {
  lang: PanelLang;
  memberCode: string;
  platform: string;
  effectiveStatus: string;
  trialEndsAt: string;
  onClaimed: (expiresAt: string) => void;
  onAddPlaylist: () => void;
  onExploreVipPasses: () => void;
}) {
  const c = FREE_YEAR_COPY[lang] || FREE_YEAR_COPY.en;
  const platLabel = getFreeOfferPlatformLabel(platform, lang);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [claimedExpiresAt, setClaimedExpiresAt] = useState<string | null>(null);
  const viewedTrackedRef = useRef(false);

  useEffect(() => {
    if (viewedTrackedRef.current || claimedExpiresAt) return;
    viewedTrackedRef.current = true;
    trackVipEvent({
      event_name: "free_year_card_viewed",
      category: "engagement",
      label: platform || "unknown",
    });
  }, [platform, claimedExpiresAt]);

  const msLeft = Math.max(0, Date.parse(trialEndsAt) - Date.now());
  const hoursLeft = Math.max(1, Math.ceil(msLeft / 3_600_000));
  const remainingLabel =
    hoursLeft <= 72 ? c.hoursLeft(hoursLeft) : c.daysLeft(Math.ceil(hoursLeft / 24));
  const isExpired = effectiveStatus === "expired" || msLeft <= 0;

  async function handleClaim() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/vip/claim-free-year", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lang }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || c.errorGeneric);
        return;
      }
      const exp =
        typeof json.trial_ends_at === "string"
          ? json.trial_ends_at
          : typeof json.license_expires_at === "string"
            ? json.license_expires_at
            : new Date(Date.now() + FREE_OFFER_DURATION_DAYS * 86_400_000).toISOString();
      setClaimedExpiresAt(exp);
      onClaimed(exp);
    } catch {
      setError(c.errorNetwork);
    } finally {
      setBusy(false);
    }
  }

  if (claimedExpiresAt) {
    return (
      <section
        id="free-offer-hero-section"
        className="order-0 relative overflow-hidden rounded-[28px] border border-emerald-400/40 bg-gradient-to-br from-emerald-500/20 via-[#07201a]/90 to-[#050d16]/95 p-6 shadow-[0_24px_60px_-24px_rgba(16,185,129,0.55)] backdrop-blur-2xl sm:p-7"
      >
        <div className="pointer-events-none absolute left-1/2 top-0 h-44 w-44 -translate-x-1/2 rounded-full bg-emerald-400/20 blur-3xl sm:left-auto sm:right-0 sm:translate-x-0" />
        <div className="relative flex flex-col items-center gap-5 text-center sm:flex-row sm:items-center sm:justify-between sm:text-left">
          <div className="flex flex-col items-center gap-3.5 sm:flex-row sm:items-center sm:gap-4">
            <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
              <span
                aria-hidden="true"
                className="absolute inset-0 animate-pulse rounded-full bg-gradient-to-tr from-emerald-400/45 via-cyan-300/35 to-sky-400/40 blur-xl"
              />
              <span
                aria-hidden="true"
                className="absolute inset-0 rounded-full border border-emerald-300/45 bg-gradient-to-b from-white/[0.12] to-emerald-500/[0.08] shadow-[0_0_28px_-6px_rgba(52,211,153,0.65),inset_0_1px_0_rgba(255,255,255,0.22)]"
              />
              <img
                src="/apaz-bird.svg"
                alt="ApazPlayer"
                className="relative h-8 w-9 drop-shadow-[0_0_12px_rgba(56,189,248,0.85)]"
              />
              <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border border-[#051a14] bg-emerald-400 text-[#03150f] shadow-md">
                <CheckCircle2 className="h-3.5 w-3.5 stroke-[2.6]" />
              </span>
            </div>
            <div className="space-y-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/35 bg-emerald-400/15 px-3 py-0.5 text-[10px] font-bold tracking-[0.14em] text-emerald-200">
                <Sparkles className="h-3 w-3" />
                {c.successBadge}
              </span>
              <h2 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
                {c.successTitle(platLabel)}
              </h2>
              <p className="max-w-xl text-sm leading-relaxed text-emerald-100/85">
                {c.successSub(formatDateByLang(claimedExpiresAt, lang))}
              </p>
            </div>
          </div>
          <div className="flex w-full flex-wrap items-center justify-center gap-2.5 sm:w-auto sm:justify-end">
            <button
              type="button"
              onClick={onAddPlaylist}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/[0.08] px-4 py-3 text-sm font-semibold text-white transition hover:border-white/35 hover:bg-white/[0.14] active:scale-[0.98]"
            >
              <ListVideo className="h-4 w-4 text-emerald-300" />
              <span>{c.successPlaylistCta}</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      id="free-offer-hero-section"
      className="order-0 group relative overflow-hidden rounded-[28px] border border-cyan-300/20 bg-gradient-to-b from-[#0f192b]/95 via-[#0a101c]/98 to-[#070b12] px-6 py-8 text-center shadow-[0_24px_60px_-28px_rgba(34,211,238,0.22)] backdrop-blur-2xl sm:px-8 sm:py-9"
    >
      {/* Ultra-subtle top hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-14 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/40 to-transparent"
      />
      {/* Discreet ambient glow behind the soaring bird */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-[38%] h-36 w-36 -translate-x-1/2 -translate-y-1/2 rounded-full bg-cyan-400/[0.11] blur-3xl transition duration-700 group-hover:scale-110 group-hover:bg-cyan-300/[0.16]"
      />

      <div className="relative flex flex-col items-center">
        {/* Signature ApazPlayer bird-play logo: gently soaring & shimmering */}
        <div className="apaz-hero-bird-float relative mb-4 flex h-16 w-20 items-center justify-center">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 72 64"
            fill="none"
            className="h-14 w-16 drop-shadow-[0_10px_24px_rgba(64,186,255,0.28)]"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="freeBirdWing" x1="5" y1="7" x2="39" y2="40" gradientUnits="userSpaceOnUse">
                <stop stopColor="#D6F8FF" />
                <stop offset="1" stopColor="#4884FF" />
              </linearGradient>
              <linearGradient id="freeBirdBody" x1="62" y1="22" x2="17" y2="55" gradientUnits="userSpaceOnUse">
                <stop stopColor="#7DEDE5" />
                <stop offset="0.48" stopColor="#40BAFF" />
                <stop offset="1" stopColor="#4870F4" />
              </linearGradient>
              <linearGradient id="freeBirdShine" x1="0" y1="0" x2="26" y2="0" gradientUnits="userSpaceOnUse">
                <stop stopColor="#FFFFFF" stopOpacity="0" />
                <stop offset="0.5" stopColor="#F0FDFF" stopOpacity="0.92" />
                <stop stopColor="#FFFFFF" stopOpacity="0" />
              </linearGradient>
              <mask id="freeBirdPlayMask">
                <path fill="white" d="M0 0h72v64H0z" />
                <path fill="black" d="m35 32 10 5-10 5z" />
              </mask>
              <mask id="freeBirdShapeMask">
                <path d="M5 7c15 2 29 10 37 22L28 38C25 24 13 18 5 7Z" fill="white" />
                <path d="m5 27 24 9-8 8C14 40 9 34 5 27Z" fill="white" />
                <path d="m12 57 14-21 10-6 5-7c4-6 12-6 16 1l10 5-12 3c-4 10-15 17-30 18L12 57Z" fill="white" mask="url(#freeBirdPlayMask)" />
              </mask>
            </defs>

            <path d="M5 7c15 2 29 10 37 22L28 38C25 24 13 18 5 7Z" fill="url(#freeBirdWing)" />
            <path d="m5 27 24 9-8 8C14 40 9 34 5 27Z" fill="#427CEB" />
            <path d="m12 57 14-21 10-6 5-7c4-6 12-6 16 1l10 5-12 3c-4 10-15 17-30 18L12 57Z" fill="url(#freeBirdBody)" mask="url(#freeBirdPlayMask)" />

            <g mask="url(#freeBirdShapeMask)">
              <rect
                x="0"
                y="0"
                width="28"
                height="68"
                fill="url(#freeBirdShine)"
                className="vip-gold-sheen"
              />
            </g>

            {/* Discreet twinkling glints */}
            <path
              d="M55 15L56.1 18.4L59.5 19.5L56.1 20.6L55 24L53.9 20.6L50.5 19.5L53.9 18.4L55 15Z"
              fill="#E0F7FF"
              className="vip-gold-glint"
            />
            <path
              d="M14 10L14.7 12.1L16.8 12.8L14.7 13.5L14 15.6L13.3 13.5L11.2 12.8L13.3 12.1L14 10Z"
              fill="#A5F3FC"
              className="vip-gold-glint-2"
            />
          </svg>
        </div>

        <span className="mb-2.5 inline-flex items-center gap-1.5 rounded-full border border-cyan-300/30 bg-cyan-400/10 px-3 py-0.5 text-[10px] font-bold tracking-[0.14em] text-cyan-200">
          <Sparkles className="h-3 w-3 shrink-0" />
          <span>{c.badge(platLabel)}</span>
        </span>

        <h2 className="text-lg font-semibold leading-snug tracking-tight text-white sm:text-xl">
          {c.heroTitle(platLabel)}
        </h2>

        {!isExpired && (
          <span className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-medium text-[#8e9bb5]">
            <Clock className="h-3 w-3 text-[#7dede5]/85" />
            <span>{remainingLabel}</span>
          </span>
        )}

        {error && (
          <p className="mt-3 w-full max-w-sm rounded-xl border border-rose-400/25 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-100">
            {error}
          </p>
        )}

        <div className="apaz-cta-halo mt-5 w-full max-w-[260px] sm:w-auto">
          <button
            type="button"
            onClick={handleClaim}
            disabled={busy}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-6 py-2.5 text-xs font-semibold text-[#060911] transition hover:bg-white/95 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto sm:text-sm"
          >
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>{busy ? c.activating : c.cta}</span>
          </button>
        </div>

        <p className="mt-3.5 inline-flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-medium text-emerald-100/80 sm:text-xs">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-300/90" />
          <span>{c.trustLine}</span>
        </p>
      </div>
    </section>
  );
}

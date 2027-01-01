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
    badge: (plat) => `ESSAI LECTEUR ${plat.toUpperCase()}`,
    heroTitle: (plat) => `+7 jours d'essai gratuit du lecteur ${plat}`,
    cta: "Prolonger mon essai gratuit (7 j)",
    activating: "Activation en cours…",
    trustLine: "Sans carte · Activation immédiate",
    successBadge: "+7 JOURS D'ESSAI LECTEUR",
    successTitle: (plat) => `Votre lecteur ${plat} est prolongé de 7 jours !`,
    successSub: (dateStr) =>
      `Valable jusqu'au ${dateStr}. Lecteur ApazPlayer seul (aucune chaîne ni contenu inclus) : ajoutez votre propre playlist ci-dessous.`,
    successVipHint:
      "Le catalogue des Pass VIP (service distinct avec contenu) est maintenant débloqué.",
    successPlaylistCta: "Ajouter ma playlist",
    successCta: "Découvrir les Pass VIP",
    errorGeneric: "Impossible d'activer votre essai gratuit pour le moment.",
    errorNetwork: "Erreur réseau. Veuillez réessayer.",
    hoursLeft: (h) => `${h}h restantes`,
    daysLeft: (d) => `${d}j restant${d > 1 ? "s" : ""}`,
  },
  en: {
    badge: (plat) => `${plat.toUpperCase()} PLAYER TRIAL`,
    heroTitle: (plat) => `+7 Free Days on your ${plat} Player`,
    cta: "Extend my free app trial (7 days)",
    activating: "Activating…",
    trustLine: "No card · Instant activation",
    successBadge: "+7 DAYS PLAYER TRIAL",
    successTitle: (plat) => `Your ${plat} player is extended by 7 days!`,
    successSub: (dateStr) =>
      `Valid until ${dateStr}. Empty ApazPlayer app only (no channels or content included): add your own playlist below.`,
    successVipHint:
      "The VIP Pass catalog (separate service with content) is now unlocked.",
    successPlaylistCta: "Add my playlist",
    successCta: "Explore VIP Passes",
    errorGeneric: "Could not activate your free trial right now.",
    errorNetwork: "Network error. Please try again.",
    hoursLeft: (h) => `${h}h left`,
    daysLeft: (d) => `${d}d left`,
  },
  es: {
    badge: (plat) => `PRUEBA REPRODUCTOR ${plat.toUpperCase()}`,
    heroTitle: (plat) => `+7 días gratis del reproductor ${plat}`,
    cta: "Ampliar prueba gratuita (7 días)",
    activating: "Activando…",
    trustLine: "Sin tarjeta · Activación inmediata",
    successBadge: "+7 DÍAS DE PRUEBA APP",
    successTitle: (plat) => `¡Tu reproductor ${plat} se amplió 7 días!`,
    successSub: (dateStr) =>
      `Válido hasta el ${dateStr}. Solo app ApazPlayer (sin canales ni contenido): añade tu propia lista abajo.`,
    successVipHint:
      "Catálogo de Pases VIP (servicio aparte con contenido) desbloqueado.",
    successPlaylistCta: "Añadir mi lista",
    successCta: "Descubrir Pases VIP",
    errorGeneric: "No se pudo activar tu prueba gratuita ahora mismo.",
    errorNetwork: "Error de red. Inténtalo de nuevo.",
    hoursLeft: (h) => `${h}h restantes`,
    daysLeft: (d) => `${d}d restantes`,
  },
  pt: {
    badge: (plat) => `TESTE REPRODUTOR ${plat.toUpperCase()}`,
    heroTitle: (plat) => `+7 dias grátis no leitor ${plat}`,
    cta: "Prolongar teste gratuito (7 dias)",
    activating: "A ativar…",
    trustLine: "Sem cartão · Ativação imediata",
    successBadge: "+7 DIAS DE TESTE APP",
    successTitle: (plat) => `O seu leitor ${plat} foi prolongado por 7 dias!`,
    successSub: (dateStr) =>
      `Válido até ${dateStr}. Apenas app ApazPlayer (sem canais nem conteúdo): adicione a sua playlist abaixo.`,
    successVipHint:
      "Catálogo de Passes VIP (serviço separado com conteúdo) desbloqueado.",
    successPlaylistCta: "Adicionar playlist",
    successCta: "Ver Passes VIP",
    errorGeneric: "Não foi possível ativar o seu teste gratuito neste momento.",
    errorNetwork: "Erro de rede. Tente novamente.",
    hoursLeft: (h) => `${h}h restantes`,
    daysLeft: (d) => `${d}d restantes`,
  },
  ar: {
    badge: (plat) => `تجربة مشغل ${plat.toUpperCase()}`,
    heroTitle: (plat) => `+7 يوماً تجربة مجانية لمشغل ${plat}`,
    cta: "تمديد تجربة التطبيق المجانية (7 يوماً)",
    activating: "جارٍ التفعيل…",
    trustLine: "بدون بطاقة · تفعيل فوري",
    successBadge: "تم تمديد تجربة التطبيق +7 يوماً",
    successTitle: (plat) => `تم تمديد مشغل ${plat} لمدة 7 يوماً!`,
    successSub: (dateStr) =>
      `صالح حتى ${dateStr}. تطبيق ApazPlayer فقط (بدون قنوات أو محتوى): أضف قائمتك أدناه.`,
    successVipHint:
      "تم فتح كتالوج باقات VIP (خدمة منفصلة مع محتوى).",
    successPlaylistCta: "إضافة قائمتي",
    successCta: "اكتشف باقات VIP",
    errorGeneric: "تعذر تفعيل التجربة المجانية حالياً.",
    errorNetwork: "خطأ في الشبكة. يرجى المحاولة مجدداً.",
    hoursLeft: (h) => `متبقي ${h} ساعة`,
    daysLeft: (d) => `متبقي ${d} يوم`,
  },
  ja: {
    badge: (plat) => `${plat.toUpperCase()} プレーヤー体験`,
    heroTitle: (plat) => `${plat} プレーヤー無料体験を +7日延長`,
    cta: "アプリ無料体験を延長（+7日）",
    activating: "有効化中…",
    trustLine: "カード不要 · 即時反映",
    successBadge: "+7日 アプリ無料体験",
    successTitle: (plat) => `${plat} プレーヤーが7日間延長されました！`,
    successSub: (dateStr) =>
      `有効期限：${dateStr}。ApazPlayerアプリ単体（チャンネル・コンテンツ不含）です。下からご自身のプレイリストを追加してください。`,
    successVipHint:
      "VIPパスカタログ（別サービスのコンテンツ付き）が解放されました。",
    successPlaylistCta: "プレイリストを追加",
    successCta: "VIPパスを見る",
    errorGeneric: "現在、無料体験を有効化できませんでした。",
    errorNetwork: "ネットワークエラー。もう一度お試しください。",
    hoursLeft: (h) => `残り${h}時間`,
    daysLeft: (d) => `残り${d}日`,
  },
  zh: {
    badge: (plat) => `${plat.toUpperCase()} 播放器试用`,
    heroTitle: (plat) => `${plat} 播放器免费试用 +7 天`,
    cta: "延长应用免费试用（+7 天）",
    activating: "正在激活…",
    trustLine: "无需银行卡 · 立即激活",
    successBadge: "+7 天应用试用",
    successTitle: (plat) => `您的 ${plat} 播放器已延长 7 天！`,
    successSub: (dateStr) =>
      `有效期至 ${dateStr}。仅限 ApazPlayer 空播放器（不含频道或内容），请在下方添加您自己的播放列表。`,
    successVipHint:
      "VIP 通行证目录（含内容的独立服务）已解锁。",
    successPlaylistCta: "添加我的播放列表",
    successCta: "探索 VIP 通行证",
    errorGeneric: "暂时无法激活免费试用。",
    errorNetwork: "网络错误，请重试。",
    hoursLeft: (h) => `剩余 ${h} 小时`,
    daysLeft: (d) => `剩余 ${d} 天`,
  },
  ru: {
    badge: (plat) => `ПРОБНЫЙ ПЕРИОД ${plat.toUpperCase()}`,
    heroTitle: (plat) => `+7 дней бесплатно для плеера ${plat}`,
    cta: "Продлить пробу приложения (+7 дн.)",
    activating: "Активация…",
    trustLine: "Без карты · Мгновенная активация",
    successBadge: "+7 ДНЕЙ ПРОБНОГО ПЛЕЕРА",
    successTitle: (plat) => `Ваш плеер ${plat} продлён на 7 дней!`,
    successSub: (dateStr) =>
      `Действует до ${dateStr}. Только приложение ApazPlayer (без каналов и контента): добавьте свой плейлист ниже.`,
    successVipHint:
      "Каталог VIP-пропусков (отдельный сервис с контентом) открыт.",
    successPlaylistCta: "Добавить плейлист",
    successCta: "Смотреть VIP-пропуска",
    errorGeneric: "Не удалось активировать бесплатный период.",
    errorNetwork: "Ошибка сети. Попробуйте ещё раз.",
    hoursLeft: (h) => `осталось ${h}ч`,
    daysLeft: (d) => `осталось ${d}д`,
  },
  de: {
    badge: (plat) => `${plat.toUpperCase()}-PLAYER-TEST`,
    heroTitle: (plat) => `+7 Tage kostenloser ${plat}-Player-Test`,
    cta: "Kostenlosen App-Test verlängern (14 T.)",
    activating: "Wird aktiviert…",
    trustLine: "Ohne Kreditkarte · Sofort aktiv",
    successBadge: "+7 TAGE PLAYER-TEST",
    successTitle: (plat) => `Dein ${plat}-Player wurde um 7 Tage verlängert!`,
    successSub: (dateStr) =>
      `Gültig bis ${dateStr}. Nur leere ApazPlayer-App (keine Sender/Inhalte enthalten): füge unten deine eigene Playlist hinzu.`,
    successVipHint:
      "VIP-Pass-Katalog (separater Service mit Inhalten) freigeschaltet.",
    successPlaylistCta: "Meine Playlist hinzufügen",
    successCta: "VIP-Pässe entdecken",
    errorGeneric: "Der kostenlose Test konnte gerade nicht aktiviert werden.",
    errorNetwork: "Netzwerkfehler. Bitte erneut versuchen.",
    hoursLeft: (h) => `noch ${h} Std.`,
    daysLeft: (d) => `noch ${d} T.`,
  },
  it: {
    badge: (plat) => `PROVA PLAYER ${plat.toUpperCase()}`,
    heroTitle: (plat) => `+7 giorni gratis per il player ${plat}`,
    cta: "Estendi prova gratuita app (14 gg)",
    activating: "Attivazione in corso…",
    trustLine: "Senza carta · Attivazione immediata",
    successBadge: "+7 GIORNI PROVA APP",
    successTitle: (plat) => `Il tuo player ${plat} è stato esteso di 7 giorni!`,
    successSub: (dateStr) =>
      `Valido fino al ${dateStr}. Solo app ApazPlayer (senza canali o contenuti inclusi): aggiungi la tua playlist qui sotto.`,
    successVipHint:
      "Catalogo Pass VIP (servizio separato con contenuti) sbloccato.",
    successPlaylistCta: "Aggiungi la mia playlist",
    successCta: "Scopri i Pass VIP",
    errorGeneric: "Impossibile attivare la prova gratuita al momento.",
    errorNetwork: "Errore di rete. Riprova.",
    hoursLeft: (h) => `${h}h rimaste`,
    daysLeft: (d) => `${d}g rimasti`,
  },
  nl: {
    badge: (plat) => `${plat.toUpperCase()} SPELER-PROEF`,
    heroTitle: (plat) => `+7 dagen gratis voor je ${plat}-speler`,
    cta: "Gratis app-proef verlengen (14 dgn)",
    activating: "Activeren…",
    trustLine: "Zonder kaart · Direct actief",
    successBadge: "+7 DAGEN SPELER-PROEF",
    successTitle: (plat) => `Je ${plat}-speler is met 7 dagen verlengd!`,
    successSub: (dateStr) =>
      `Geldig tot ${dateStr}. Alleen lege ApazPlayer-app (geen zenders of inhoud inbegrepen): voeg hieronder je eigen lijst toe.`,
    successVipHint:
      "VIP-passencatalogus (aparte service met inhoud) ontgrendeld.",
    successPlaylistCta: "Mijn afspeellijst toevoegen",
    successCta: "Ontdek VIP-passen",
    errorGeneric: "Kan de gratis proef nu niet activeren.",
    errorNetwork: "Netwerkfout. Probeer opnieuw.",
    hoursLeft: (h) => `nog ${h}u`,
    daysLeft: (d) => `nog ${d}d`,
  },
  pl: {
    badge: (plat) => `TEST ODTWARZACZA ${plat.toUpperCase()}`,
    heroTitle: (plat) => `+7 dni darmowego testu odtwarzacza ${plat}`,
    cta: "Przedłuż darmowy test aplikacji (7 dni)",
    activating: "Aktywowanie…",
    trustLine: "Bez karty · Natychmiast aktywny",
    successBadge: "+7 DNI TESTU APLIKACJI",
    successTitle: (plat) => `Twój odtwarzacz ${plat} został przedłużony o 7 dni!`,
    successSub: (dateStr) =>
      `Ważny do ${dateStr}. Tylko pusta aplikacja ApazPlayer (bez kanałów i treści): dodaj własną listę poniżej.`,
    successVipHint:
      "Katalog VIP Pass (osobna usługa z treściami) odblokowany.",
    successPlaylistCta: "Dodaj moją listę",
    successCta: "Odkryj VIP Pass",
    errorGeneric: "Nie można teraz aktywować darmowego testu.",
    errorNetwork: "Błąd sieci. Spróbuj ponownie.",
    hoursLeft: (h) => `zostało ${h} godz.`,
    daysLeft: (d) => `zostało ${d} dni`,
  },
  tr: {
    badge: (plat) => `${plat.toUpperCase()} OYNATICI DENEMESİ`,
    heroTitle: (plat) => `${plat} oynatıcıda +7 gün ücretsiz deneme`,
    cta: "Ücretsiz uygulama denemesini uzat (+7 gün)",
    activating: "Etkinleştiriliyor…",
    trustLine: "Kart gerekmez · Anında aktif",
    successBadge: "+7 GÜN UYGULAMA DENEMESİ",
    successTitle: (plat) => `${plat} oynatıcınız 7 gün uzatıldı!`,
    successSub: (dateStr) =>
      `${dateStr} tarihine kadar geçerli. Yalnızca ApazPlayer boş uygulaması (kanal veya içerik dahil değil): kendi listenizi aşağıdan ekleyin.`,
    successVipHint:
      "VIP Pass kataloğu (içerikli ayrı hizmet) açıldı.",
    successPlaylistCta: "Listemi ekle",
    successCta: "VIP Pass'ları keşfet",
    errorGeneric: "Ücretsiz deneme şu anda etkinleştirilemiyor.",
    errorNetwork: "Ağ hatası. Tekrar deneyin.",
    hoursLeft: (h) => `${h} sa kaldı`,
    daysLeft: (d) => `${d} g kaldı`,
  },
};

const GIFT_BADGE_LABEL: Record<PanelLang, string> = {
  fr: `${FREE_OFFER_DURATION_DAYS} jours offerts`,
  en: `${FREE_OFFER_DURATION_DAYS} free days`,
  es: `${FREE_OFFER_DURATION_DAYS} días gratis`,
  pt: `${FREE_OFFER_DURATION_DAYS} dias grátis`,
  ar: `${FREE_OFFER_DURATION_DAYS} أيام مجاناً`,
  ja: `${FREE_OFFER_DURATION_DAYS}日間無料`,
  zh: `免费 ${FREE_OFFER_DURATION_DAYS} 天`,
  ru: `${FREE_OFFER_DURATION_DAYS} дней бесплатно`,
  de: `${FREE_OFFER_DURATION_DAYS} Tage gratis`,
  it: `${FREE_OFFER_DURATION_DAYS} giorni gratis`,
  nl: `${FREE_OFFER_DURATION_DAYS} dagen gratis`,
  pl: `${FREE_OFFER_DURATION_DAYS} dni gratis`,
  tr: `${FREE_OFFER_DURATION_DAYS} gün ücretsiz`,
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
  const [takingOff, setTakingOff] = useState(false);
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
    setTakingOff(true);
    setError("");
    const flightStart = Date.now();
    try {
      const res = await fetch("/api/vip/claim-free-year", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lang }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setTakingOff(false);
        setError(json.error || c.errorGeneric);
        return;
      }
      const exp =
        typeof json.trial_ends_at === "string"
          ? json.trial_ends_at
          : typeof json.license_expires_at === "string"
            ? json.license_expires_at
            : new Date(Date.now() + FREE_OFFER_DURATION_DAYS * 86_400_000).toISOString();
      const elapsed = Date.now() - flightStart;
      if (elapsed < 560) {
        await new Promise((r) => window.setTimeout(r, 560 - elapsed));
      }
      setClaimedExpiresAt(exp);
      onClaimed(exp);
    } catch {
      setTakingOff(false);
      setError(c.errorNetwork);
    } finally {
      setBusy(false);
    }
  }

  function formatShortDate(iso: string): string {
    try {
      return new Intl.DateTimeFormat(lang, { day: "numeric", month: "short" }).format(new Date(iso));
    } catch {
      return iso.slice(5, 10);
    }
  }

  if (claimedExpiresAt) {
    return (
      <section
        id="free-offer-hero-section"
        className="order-0 mx-auto w-full max-w-md"
      >
        <div className="relative flex items-center justify-between gap-3 overflow-hidden rounded-full border border-emerald-400/45 bg-gradient-to-r from-[#07261f]/95 via-[#071824]/95 to-[#140a24]/95 px-4 py-2.5 shadow-[0_12px_36px_-14px_rgba(16,185,129,0.55)] backdrop-blur-2xl">
          <div className="flex min-w-0 items-center gap-3">
            <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-emerald-300/45 bg-emerald-400/15">
              <CheckCircle2 className="h-4.5 w-4.5 text-emerald-300" />
            </span>
            <div className="flex min-w-0 items-center gap-2">
              <span className="rounded-full bg-gradient-to-r from-emerald-300 to-[#00e5ff] px-2 py-0.5 text-xs font-extrabold text-[#03150f] tabular-nums">
                +{FREE_OFFER_DURATION_DAYS}j
              </span>
              <span className="truncate text-xs font-medium text-emerald-100/90">
                → {formatShortDate(claimedExpiresAt)}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onAddPlaylist}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/20 bg-white/[0.08] px-3 py-1.5 text-[11px] font-semibold text-white transition hover:border-emerald-300/50 hover:bg-emerald-400/15 active:scale-95"
          >
            <ListVideo className="h-3.5 w-3.5 text-emerald-300" />
            <span>{c.successPlaylistCta}</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      id="free-offer-hero-section"
      className="order-0 mx-auto w-full max-w-md"
    >
      <button
        type="button"
        onClick={handleClaim}
        disabled={busy}
        aria-label={c.cta}
        className="group relative flex w-full items-center justify-between gap-3 overflow-visible rounded-full border border-transparent bg-[#0a0818]/90 px-4 py-2.5 text-left shadow-[0_14px_38px_-14px_rgba(0,229,255,0.42),0_14px_38px_-14px_rgba(255,95,162,0.45)] backdrop-blur-2xl transition duration-300 hover:scale-[1.015] active:scale-[0.985] disabled:cursor-wait"
        style={{
          backgroundImage:
            "linear-gradient(#0b081b, #0b081b), linear-gradient(120deg, #00e5ff, #a855f7, #ff5fa2)",
          backgroundOrigin: "border-box",
          backgroundClip: "padding-box, border-box",
        }}
      >
        {/* Subtle flying trail burst when activated */}
        {takingOff && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-6 top-1/2 h-10 w-10 -translate-y-1/2 animate-ping rounded-full bg-gradient-to-r from-[#00e5ff]/60 to-[#ff5fa2]/60"
          />
        )}

        {/* Left: Apaz Bird that literally takes flight on click */}
        <div className="flex flex-1 items-center justify-center gap-3">
          <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#00e5ff]/20 via-purple-500/15 to-[#ff5fa2]/25 shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]">
            <img
              src="/apaz-bird.svg"
              alt="ApazPlayer"
              className="h-7 w-7 drop-shadow-[0_0_12px_rgba(0,229,255,0.8)] will-change-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              style={{
                transition: takingOff
                  ? "transform 680ms cubic-bezier(0.22, 1, 0.36, 1), opacity 600ms ease-out"
                  : "transform 280ms ease-out",
                transform: takingOff
                  ? "translate(160px, -74px) rotate(-20deg) scale(1.35)"
                  : "translate(0, 0)",
                opacity: takingOff ? 0 : 1,
              }}
            />
            {takingOff && (
              <Sparkles className="absolute h-4 w-4 animate-pulse text-[#00e5ff]" />
            )}
          </div>

          {/* Clear localized 7 free days Gift badge */}
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#00e5ff] via-[#b47cff] to-[#ff5fa2] px-3 py-0.5 text-xs font-black tracking-tight text-[#080614] whitespace-nowrap shadow-[0_0_18px_-4px_rgba(255,95,162,0.7)]">
              <Gift className="h-3.5 w-3.5 stroke-[2.6]" />
              {GIFT_BADGE_LABEL[lang] || GIFT_BADGE_LABEL.en}
            </span>
            <span className="text-xs font-semibold text-white/90">
              {platLabel}
            </span>
            {!isExpired && (
              <span className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 text-[10px] font-medium text-[#9fb4d4]">
                <Clock className="h-2.5 w-2.5 text-[#00e5ff]" />
                {remainingLabel}
              </span>
            )}
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin text-[#00e5ff]" />}
          </div>
        </div>
      </button>

      {error && (
        <p className="mt-2 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3 py-1.5 text-center text-xs font-medium text-rose-100">
          {error}
        </p>
      )}
    </section>
  );
}

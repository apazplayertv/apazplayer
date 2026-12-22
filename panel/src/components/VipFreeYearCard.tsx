"use client";

import React, { useState } from "react";
import { ArrowDown, CheckCircle2, Clock, Gift, ListVideo, Loader2, Sparkles, ShieldCheck } from "lucide-react";
import type { PanelLang } from "@/lib/i18n";
import { getFreeOfferPlatformLabel } from "@/lib/free-offer";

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
    badge: (plat) => `CADEAU ${plat.toUpperCase()}`,
    heroTitle: (plat) => `1 An offert sur votre ${plat}`,
    cta: "Activer mon année offerte",
    activating: "Activation en cours…",
    trustLine: "Sans carte bancaire · Activation immédiate",
    successBadge: "LICENCE 1 AN ACTIVÉE",
    successTitle: (plat) => `Votre ${plat} est activé pour 1 An !`,
    successSub: (dateStr) =>
      `Valable jusqu'au ${dateStr}. Votre application se débloque automatiquement (ou appuyez sur Actualiser).`,
    successVipHint:
      "Pas de playlist ? Nos Passes VIP clé en main incluent l'activation 7j/7 (0 € débité avant validation · garantie 14 j).",
    successPlaylistCta: "Ajouter ma playlist",
    successCta: "Découvrir les Passes VIP",
    errorGeneric: "Impossible d'activer votre licence gratuite pour le moment.",
    errorNetwork: "Erreur réseau. Veuillez réessayer.",
    hoursLeft: (h) => `${h}h restantes`,
    daysLeft: (d) => `${d}j restant${d > 1 ? "s" : ""}`,
  },
  en: {
    badge: (plat) => `${plat.toUpperCase()} GIFT`,
    heroTitle: (plat) => `1 Free Year on your ${plat}`,
    cta: "Activate my free year",
    activating: "Activating…",
    trustLine: "No credit card · Instant activation",
    successBadge: "1-YEAR LICENSE ACTIVE",
    successTitle: (plat) => `Your ${plat} is unlocked for 1 Year!`,
    successSub: (dateStr) =>
      `Valid until ${dateStr}. Your app unlocks automatically (or press Refresh).`,
    successVipHint:
      "No playlist yet? Our turnkey VIP Passes include 7/7 setup (€0 charged before activation · 14-day guarantee).",
    successPlaylistCta: "Add my playlist",
    successCta: "Explore VIP Passes",
    errorGeneric: "Could not activate your free license right now.",
    errorNetwork: "Network error. Please try again.",
    hoursLeft: (h) => `${h}h left`,
    daysLeft: (d) => `${d}d left`,
  },
  es: {
    badge: (plat) => `REGALO ${plat.toUpperCase()}`,
    heroTitle: (plat) => `1 Año gratis en tu ${plat}`,
    cta: "Activar mi año gratis",
    activating: "Activando…",
    trustLine: "Sin tarjeta · Activación inmediata",
    successBadge: "LICENCIA 1 AÑO ACTIVA",
    successTitle: (plat) => `¡Tu ${plat} está activado por 1 Año!`,
    successSub: (dateStr) =>
      `Válida hasta el ${dateStr}. Tu app se desbloquea automáticamente (o pulsa Actualizar).`,
    successVipHint:
      "¿Sin lista todavía? Nuestros Pases VIP llave en mano incluyen configuración 7/7 (0 € antes de activar · garantía 14 días).",
    successPlaylistCta: "Añadir mi lista",
    successCta: "Descubrir Pases VIP",
    errorGeneric: "No se pudo activar tu licencia gratuita ahora mismo.",
    errorNetwork: "Error de red. Inténtalo de nuevo.",
    hoursLeft: (h) => `${h}h restantes`,
    daysLeft: (d) => `${d}d restantes`,
  },
  pt: {
    badge: (plat) => `PRESENTE ${plat.toUpperCase()}`,
    heroTitle: (plat) => `1 Ano grátis no seu ${plat}`,
    cta: "Ativar o meu ano grátis",
    activating: "A ativar…",
    trustLine: "Sem cartão · Ativação imediata",
    successBadge: "LICENÇA 1 ANO ATIVA",
    successTitle: (plat) => `O seu ${plat} está ativo por 1 Ano!`,
    successSub: (dateStr) =>
      `Válida até ${dateStr}. A sua app desbloqueia automaticamente (ou prima Atualizar).`,
    successVipHint:
      "Sem playlist ainda? Os nossos Passes VIP prontos a usar incluem ativação 7/7 (0 € antes de ativar · garantia 14 dias).",
    successPlaylistCta: "Adicionar playlist",
    successCta: "Ver Passes VIP",
    errorGeneric: "Não foi possível ativar a sua licença gratuita neste momento.",
    errorNetwork: "Erro de rede. Tente novamente.",
    hoursLeft: (h) => `${h}h restantes`,
    daysLeft: (d) => `${d}d restantes`,
  },
  ar: {
    badge: (plat) => `هدية ${plat.toUpperCase()}`,
    heroTitle: (plat) => `سنة مجانية على ${plat}`,
    cta: "تفعيل سنتي المجانية",
    activating: "جارٍ التفعيل…",
    trustLine: "بدون بطاقة بنكية · تفعيل فوري",
    successBadge: "تم تفعيل ترخيص سنة كاملة",
    successTitle: (plat) => `تم تفعيل ${plat} لمدة سنة كاملة!`,
    successSub: (dateStr) =>
      `صالح حتى ${dateStr}. سيتم فتح التطبيق تلقائياً (أو اضغط على تحديث).`,
    successVipHint:
      "ليس لديك قائمة بعد؟ باقات VIP الجاهزة تشمل الإعداد 7/7 (0 € قبل التفعيل · ضمان 14 يوماً).",
    successPlaylistCta: "إضافة قائمتي",
    successCta: "اكتشف باقات VIP",
    errorGeneric: "تعذر تفعيل الترخيص المجاني حالياً.",
    errorNetwork: "خطأ في الشبكة. يرجى المحاولة مجدداً.",
    hoursLeft: (h) => `متبقي ${h} ساعة`,
    daysLeft: (d) => `متبقي ${d} يوم`,
  },
  ja: {
    badge: (plat) => `${plat.toUpperCase()} 特典`,
    heroTitle: (plat) => `${plat} 1年間無料ライセンス`,
    cta: "無料1年を有効化する",
    activating: "有効化中…",
    trustLine: "カード不要 · 即時アクティベーション",
    successBadge: "1年ライセンス有効",
    successTitle: (plat) => `${plat} が1年間有効になりました！`,
    successSub: (dateStr) =>
      `有効期限：${dateStr}。アプリは自動的に解除されます（または更新を押してください）。`,
    successVipHint:
      "プレイリストをお持ちでない方へ：おまかせVIPパス（有効化まで0円・14日間保証・毎日サポート）。",
    successPlaylistCta: "プレイリストを追加",
    successCta: "VIPパスを見る",
    errorGeneric: "現在、無料ライセンスを有効化できませんでした。",
    errorNetwork: "ネットワークエラー。もう一度お試しください。",
    hoursLeft: (h) => `残り${h}時間`,
    daysLeft: (d) => `残り${d}日`,
  },
  zh: {
    badge: (plat) => `${plat.toUpperCase()} 专属礼遇`,
    heroTitle: (plat) => `${plat} 免费 1 年许可证`,
    cta: "激活我的免费 1 年",
    activating: "正在激活…",
    trustLine: "无需银行卡 · 立即激活",
    successBadge: "1 年许可证已激活",
    successTitle: (plat) => `您的 ${plat} 已成功激活 1 年！`,
    successSub: (dateStr) =>
      `有效期至 ${dateStr}。应用将自动解锁（或点击刷新）。`,
    successVipHint:
      "还没有播放列表？选择一站式 VIP 通行证，全天候代配（激活前不扣款 · 14 天保障）。",
    successPlaylistCta: "添加我的播放列表",
    successCta: "探索 VIP 通行证",
    errorGeneric: "暂时无法激活免费许可证。",
    errorNetwork: "网络错误，请重试。",
    hoursLeft: (h) => `剩余 ${h} 小时`,
    daysLeft: (d) => `剩余 ${d} 天`,
  },
  ru: {
    badge: (plat) => `ПОДАРОК ${plat.toUpperCase()}`,
    heroTitle: (plat) => `1 год бесплатно на ${plat}`,
    cta: "Активировать бесплатный год",
    activating: "Активация…",
    trustLine: "Без карты · Мгновенная активация",
    successBadge: "ЛИЦЕНЗИЯ НА 1 ГОД АКТИВНА",
    successTitle: (plat) => `Ваш ${plat} активирован на 1 год!`,
    successSub: (dateStr) =>
      `Действует до ${dateStr}. Приложение разблокируется автоматически (или нажмите Обновить).`,
    successVipHint:
      "Нет плейлиста? VIP-пропуска под ключ с настройкой 7/7 (0 € до активации · гарантия 14 дней).",
    successPlaylistCta: "Добавить плейлист",
    successCta: "Смотреть VIP-пропуска",
    errorGeneric: "Не удалось активировать бесплатную лицензию.",
    errorNetwork: "Ошибка сети. Попробуйте ещё раз.",
    hoursLeft: (h) => `осталось ${h}ч`,
    daysLeft: (d) => `осталось ${d}д`,
  },
  de: {
    badge: (plat) => `${plat.toUpperCase()}-GESCHENK`,
    heroTitle: (plat) => `1 Jahr gratis auf deinem ${plat}`,
    cta: "Mein Gratis-Jahr aktivieren",
    activating: "Wird aktiviert…",
    trustLine: "Ohne Kreditkarte · Sofort freigeschaltet",
    successBadge: "1-JAHRES-LIZENZ AKTIV",
    successTitle: (plat) => `Dein ${plat} ist für 1 Jahr aktiviert!`,
    successSub: (dateStr) =>
      `Gültig bis ${dateStr}. Deine App wird automatisch entsperrt (oder drücke Aktualisieren).`,
    successVipHint:
      "Noch keine Playlist? Unsere schlüsselfertigen VIP-Pässe bieten 7/7-Einrichtung (0 € vor Aktivierung · 14 Tage Garantie).",
    successPlaylistCta: "Meine Playlist hinzufügen",
    successCta: "VIP-Pässe entdecken",
    errorGeneric: "Die kostenlose Lizenz konnte gerade nicht aktiviert werden.",
    errorNetwork: "Netzwerkfehler. Bitte erneut versuchen.",
    hoursLeft: (h) => `noch ${h} Std.`,
    daysLeft: (d) => `noch ${d} T.`,
  },
  it: {
    badge: (plat) => `REGALO ${plat.toUpperCase()}`,
    heroTitle: (plat) => `1 Anno gratis sul tuo ${plat}`,
    cta: "Attiva il mio anno gratis",
    activating: "Attivazione in corso…",
    trustLine: "Senza carta · Attivazione immediata",
    successBadge: "LICENZA 1 ANNO ATTIVA",
    successTitle: (plat) => `Il tuo ${plat} è attivo per 1 Anno!`,
    successSub: (dateStr) =>
      `Valida fino al ${dateStr}. L'app si sblocca automaticamente (o premi Aggiorna).`,
    successVipHint:
      "Non hai ancora una playlist? I nostri Pass VIP chiavi in mano includono attivazione 7/7 (0 € prima dell'attivazione · garanzia 14 giorni).",
    successPlaylistCta: "Aggiungi la mia playlist",
    successCta: "Scopri i Pass VIP",
    errorGeneric: "Impossibile attivare la licenza gratuita al momento.",
    errorNetwork: "Errore di rete. Riprova.",
    hoursLeft: (h) => `${h}h rimaste`,
    daysLeft: (d) => `${d}g rimasti`,
  },
  nl: {
    badge: (plat) => `${plat.toUpperCase()}-CADEAU`,
    heroTitle: (plat) => `1 Jaar gratis op je ${plat}`,
    cta: "Activeer mijn gratis jaar",
    activating: "Activeren…",
    trustLine: "Zonder creditcard · Direct geactiveerd",
    successBadge: "1-JAARSLICENTIE ACTIEF",
    successTitle: (plat) => `Je ${plat} is 1 jaar actief!`,
    successSub: (dateStr) =>
      `Geldig tot ${dateStr}. Je app ontgrendelt automatisch (of druk op Vernieuwen).`,
    successVipHint:
      "Nog geen afspeellijst? Onze kant-en-klare VIP-passen zijn incl. 7/7 activatie (€0 vóór activatie · 14 dagen garantie).",
    successPlaylistCta: "Mijn afspeellijst toevoegen",
    successCta: "Ontdek VIP-passen",
    errorGeneric: "Kan de gratis licentie nu niet activeren.",
    errorNetwork: "Netwerkfout. Probeer opnieuw.",
    hoursLeft: (h) => `nog ${h}u`,
    daysLeft: (d) => `nog ${d}d`,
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
        typeof json.license_expires_at === "string"
          ? json.license_expires_at
          : new Date(Date.now() + 365 * 86_400_000).toISOString();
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
      <section className="order-0 relative overflow-hidden rounded-[28px] border border-emerald-400/40 bg-gradient-to-br from-emerald-500/20 via-[#07201a]/90 to-[#050d16]/95 p-6 shadow-[0_24px_60px_-24px_rgba(16,185,129,0.55)] backdrop-blur-2xl sm:p-7">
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
              <p className="max-w-xl text-xs leading-relaxed text-amber-200/85">
                {c.successVipHint}
              </p>
            </div>
          </div>
          <div className="flex w-full flex-wrap items-center justify-center gap-2.5 sm:w-auto sm:justify-end">
            <button
              type="button"
              onClick={onExploreVipPasses}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#fef08a] via-[#facc15] to-[#eab308] px-5 py-3 text-sm font-bold text-[#0a0d14] shadow-[0_0_24px_-6px_rgba(250,204,21,0.6)] ring-1 ring-amber-100/60 transition hover:scale-[1.02] hover:brightness-105 active:scale-[0.98]"
            >
              <Sparkles className="h-4 w-4" />
              <span>{c.successCta}</span>
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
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
    <section className="order-0 relative overflow-hidden rounded-[26px] border border-emerald-400/25 bg-gradient-to-b from-emerald-500/[0.11] via-[#07151a]/92 to-[#060b14]/96 p-6 text-center shadow-[0_24px_60px_-28px_rgba(16,185,129,0.45)] backdrop-blur-2xl sm:p-7 sm:text-left">
      <div className="pointer-events-none absolute left-1/2 -top-16 h-44 w-64 -translate-x-1/2 rounded-full bg-emerald-400/15 blur-3xl sm:left-0 sm:translate-x-0" />
      <div className="relative flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col items-center space-y-2.5 sm:items-start">
          <div className="inline-flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/30 bg-emerald-400/12 px-3 py-1 text-[10px] font-bold tracking-[0.14em] text-emerald-200">
              <Gift className="h-3 w-3" />
              <span>{c.badge(platLabel)}</span>
              {!isExpired && (
                <>
                  <span className="opacity-40">·</span>
                  <Clock className="h-3 w-3 text-emerald-300" />
                  <span className="font-semibold tracking-normal">{remainingLabel}</span>
                </>
              )}
            </span>
          </div>

          <h2 className="text-[22px] font-bold leading-tight tracking-tight text-white sm:text-2xl">
            {c.heroTitle(platLabel)}
          </h2>

          <p className="inline-flex items-center justify-center gap-1.5 text-xs font-medium text-[#9fb5c9] sm:justify-start">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-300/90" />
            <span>{c.trustLine}</span>
          </p>

          {error && (
            <p className="w-full rounded-xl border border-rose-400/30 bg-rose-500/15 px-3 py-2 text-xs font-medium text-rose-100">
              {error}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={handleClaim}
          disabled={busy}
          className="inline-flex w-full max-w-xs shrink-0 items-center justify-center gap-2 rounded-2xl bg-emerald-400 px-6 py-3.5 text-sm font-bold text-[#03140e] shadow-[0_12px_30px_-10px_rgba(52,211,153,0.55)] transition hover:scale-[1.01] hover:bg-emerald-300 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-65 sm:w-auto"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Gift className="h-4 w-4" />}
          <span>{busy ? c.activating : c.cta}</span>
        </button>
      </div>
    </section>
  );
}

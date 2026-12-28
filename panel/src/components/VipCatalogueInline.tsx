"use client";

import React, { useEffect, useState } from "react";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Gift,
  Loader2,
  Maximize2,
  ShieldCheck,
  ShoppingBag,
} from "lucide-react";
import type { PanelLang } from "@/lib/i18n";
import {
  formatLocalApproxPrice,
  resolveLocalCurrency,
} from "@/lib/local-currency";
import {
  getLocalizedPortalMultiPack,
  PORTAL_MULTI_PACKS,
  type PortalMultiPackCode,
} from "@/lib/portal-packs";
import type { CartEntry } from "@/components/PortalCartDrawer";

interface PageMeta {
  page: number;
  width: number;
  height: number;
  bytes: number;
}

interface CatalogueManifestEntry {
  lang: string;
  pageCount: number;
  pages: PageMeta[];
}

interface VipCatalogueInlineProps {
  lang: PanelLang;
  countryCode?: string | null;
  cartItems: CartEntry[];
  eligibleForFree1yLicense?: boolean;
  onOrderPack: (packCode: PortalMultiPackCode) => void;
  onOpenFullscreen: (packCode: PortalMultiPackCode) => void;
}

const MONTHS_BY_CODE: Record<PortalMultiPackCode, number> = {
  b2c_vip_1m: 1,
  b2c_family_5: 3,
  b2c_home_10: 6,
  b2c_pro_20: 12,
};

const COPY: Record<
  PanelLang,
  {
    title: string;
    subtitle: string;
    fullscreen: string;
    loading: string;
    errorLoad: string;
    retry: string;
    pageOf: (cur: number, total: number) => string;
    perMonth: (price: string) => string;
    shortMonths: Record<PortalMultiPackCode, string>;
    orderBtn: (price: string) => string;
    orderInCartBtn: (price: string) => string;
    trust: string;
    freeLicenseBanner: string;
  }
> = {
  fr: {
    title: "Catalogue Pass VIP",
    subtitle: "Pass VIP avec contenu clé en main (distinct de l'essai gratuit 30 j du lecteur ApazPlayer).",
    fullscreen: "Plein écran",
    loading: "Chargement du catalogue…",
    errorLoad: "Impossible de charger le catalogue pour le moment.",
    retry: "Réessayer",
    pageOf: (cur, total) => `Page ${cur} / ${total}`,
    perMonth: (p) => `${p}/mois`,
    shortMonths: { b2c_vip_1m: "1 mois", b2c_family_5: "3 mois", b2c_home_10: "6 mois", b2c_pro_20: "12 mois" },
    orderBtn: (p) => `Commander — ${p}`,
    orderInCartBtn: (p) => `Finaliser la commande — ${p}`,
    trust: "Paiement unique sans prélèvement auto · Activation 7j/7 · Garantie 14j",
    freeLicenseBanner: "Licence ApazPlayer 1 An incluse avec votre Pass VIP",
  },
  en: {
    title: "VIP Pass Catalogue",
    subtitle: "Turnkey VIP Pass with content (separate from the free 30-day ApazPlayer app trial).",
    fullscreen: "Fullscreen",
    loading: "Loading catalogue…",
    errorLoad: "Unable to load the catalogue right now.",
    retry: "Retry",
    pageOf: (cur, total) => `Page ${cur} / ${total}`,
    perMonth: (p) => `${p}/mo`,
    shortMonths: { b2c_vip_1m: "1 month", b2c_family_5: "3 months", b2c_home_10: "6 months", b2c_pro_20: "12 months" },
    orderBtn: (p) => `Order — ${p}`,
    orderInCartBtn: (p) => `Complete order — ${p}`,
    trust: "One-time payment, no auto-renewal · Same-day activation 7/7 · 14-day guarantee",
    freeLicenseBanner: "1-Year ApazPlayer license included with your VIP Pass",
  },
  es: {
    title: "Catálogo Pase VIP",
    subtitle: "Pase VIP con contenido llave en mano (distinto de la prueba de 30 días de la app).",
    fullscreen: "Pantalla completa",
    loading: "Cargando catálogo…",
    errorLoad: "No se puede cargar el catálogo en este momento.",
    retry: "Reintentar",
    pageOf: (cur, total) => `Página ${cur} / ${total}`,
    perMonth: (p) => `${p}/mes`,
    shortMonths: { b2c_vip_1m: "1 mes", b2c_family_5: "3 meses", b2c_home_10: "6 meses", b2c_pro_20: "12 meses" },
    orderBtn: (p) => `Pedir — ${p}`,
    orderInCartBtn: (p) => `Finalizar pedido — ${p}`,
    trust: "Pago único sin renovación auto · Activación 7/7 · Garantía 14 días",
    freeLicenseBanner: "Licencia ApazPlayer 1 Año incluida con tu Pase VIP",
  },
  pt: {
    title: "Catálogo Passe VIP",
    subtitle: "Passe VIP com conteúdo pronto (distinto do teste de 30 dias da app).",
    fullscreen: "Tela cheia",
    loading: "Carregando catálogo…",
    errorLoad: "Não foi possível carregar o catálogo agora.",
    retry: "Tentar novamente",
    pageOf: (cur, total) => `Página ${cur} / ${total}`,
    perMonth: (p) => `${p}/mês`,
    shortMonths: { b2c_vip_1m: "1 mês", b2c_family_5: "3 meses", b2c_home_10: "6 meses", b2c_pro_20: "12 meses" },
    orderBtn: (p) => `Pedir — ${p}`,
    orderInCartBtn: (p) => `Finalizar pedido — ${p}`,
    trust: "Pagamento único sem renovação auto · Ativação 7/7 · Garantia 14 dias",
    freeLicenseBanner: "Licença ApazPlayer 1 Ano incluída no seu Passe VIP",
  },
  ar: {
    title: "كتالوج باقة VIP",
    subtitle: "باقة VIP بمحتوى جاهز (منفصلة عن تجربة التطبيق المجانية 30 يوماً).",
    fullscreen: "ملء الشاشة",
    loading: "جاري تحميل الكتالوج…",
    errorLoad: "تعذر تحميل الكتالوج حالياً.",
    retry: "إعادة المحاولة",
    pageOf: (cur, total) => `صفحة ${cur} / ${total}`,
    perMonth: (p) => `${p}/شهرياً`,
    shortMonths: { b2c_vip_1m: "شهر واحد", b2c_family_5: "3 أشهر", b2c_home_10: "6 أشهر", b2c_pro_20: "12 شهراً" },
    orderBtn: (p) => `اطلب — ${p}`,
    orderInCartBtn: (p) => `إتمام الطلب — ${p}`,
    trust: "دفع لمرة واحدة بدون تجديد تلقائي · تفعيل يومي 7/7 · ضمان 14 يوماً",
    freeLicenseBanner: "ترخيص ApazPlayer لمدة سنة مشمول مع باقة VIP",
  },
  ja: {
    title: "VIPパス カタログ",
    subtitle: "コンテンツ付きVIPパス（アプリ30日間無料体験とは別）。",
    fullscreen: "全画面表示",
    loading: "カタログを読み込み中…",
    errorLoad: "現在カタログを読み込めません。",
    retry: "再試行",
    pageOf: (cur, total) => `${cur} / ${total} ページ`,
    perMonth: (p) => `${p}/月`,
    shortMonths: { b2c_vip_1m: "1ヶ月", b2c_family_5: "3ヶ月", b2c_home_10: "6ヶ月", b2c_pro_20: "12ヶ月" },
    orderBtn: (p) => `注文する — ${p}`,
    orderInCartBtn: (p) => `注文を完了 — ${p}`,
    trust: "一回払い・自動更新なし · 毎日対応 · 14日間保証",
    freeLicenseBanner: "VIPパスに1年間ApazPlayerライセンス付属",
  },
  zh: {
    title: "VIP 通行证目录",
    subtitle: "含内容的 VIP 通行证（与 30 天应用免费试用不同）。",
    fullscreen: "全屏查看",
    loading: "正在加载目录…",
    errorLoad: "暂时无法加载目录。",
    retry: "重试",
    pageOf: (cur, total) => `第 ${cur} / ${total} 页`,
    perMonth: (p) => `${p}/月`,
    shortMonths: { b2c_vip_1m: "1 个月", b2c_family_5: "3 个月", b2c_home_10: "6 个月", b2c_pro_20: "12 个月" },
    orderBtn: (p) => `立即订购 — ${p}`,
    orderInCartBtn: (p) => `完成订单 — ${p}`,
    trust: "一次性付款无自动续费 · 7天当日激活 · 14天保障",
    freeLicenseBanner: "VIP 通行证赠送 1 年 ApazPlayer 许可证",
  },
  ru: {
    title: "Каталог VIP-пропусков",
    subtitle: "VIP-пропуск с контентом (отдельно от 30-дневной пробы приложения).",
    fullscreen: "На весь экран",
    loading: "Загрузка каталога…",
    errorLoad: "Сейчас не удалось загрузить каталог.",
    retry: "Повторить",
    pageOf: (cur, total) => `Стр. ${cur} / ${total}`,
    perMonth: (p) => `${p}/мес`,
    shortMonths: { b2c_vip_1m: "1 мес", b2c_family_5: "3 мес", b2c_home_10: "6 мес", b2c_pro_20: "12 мес" },
    orderBtn: (p) => `Заказать — ${p}`,
    orderInCartBtn: (p) => `Оформить заказ — ${p}`,
    trust: "Разовый платёж без автопродления · Активация 7/7 · Гарантия 14 дней",
    freeLicenseBanner: "Лицензия ApazPlayer на 1 год включена в VIP-пропуск",
  },
  de: {
    title: "VIP-Pass Katalog",
    subtitle: "VIP-Pass mit Inhalten (getrennt vom 30-Tage-App-Test).",
    fullscreen: "Vollbild",
    loading: "Katalog wird geladen…",
    errorLoad: "Der Katalog kann derzeit nicht geladen werden.",
    retry: "Erneut versuchen",
    pageOf: (cur, total) => `Seite ${cur} / ${total}`,
    perMonth: (p) => `${p}/Mon.`,
    shortMonths: { b2c_vip_1m: "1 Monat", b2c_family_5: "3 Monate", b2c_home_10: "6 Monate", b2c_pro_20: "12 Monate" },
    orderBtn: (p) => `Bestellen — ${p}`,
    orderInCartBtn: (p) => `Bestellung abschließen — ${p}`,
    trust: "Einmalzahlung ohne Abo · Aktivierung 7/7 · 14 Tage Garantie",
    freeLicenseBanner: "1-Jahres-ApazPlayer-Lizenz inklusive",
  },
  it: {
    title: "Catalogo Pass VIP",
    subtitle: "Pass VIP con contenuti inclusi (distinto dalla prova app di 30 giorni).",
    fullscreen: "Schermo intero",
    loading: "Caricamento catalogo…",
    errorLoad: "Impossibile caricare il catalogo al momento.",
    retry: "Riprova",
    pageOf: (cur, total) => `Pagina ${cur} / ${total}`,
    perMonth: (p) => `${p}/mese`,
    shortMonths: { b2c_vip_1m: "1 mese", b2c_family_5: "3 mesi", b2c_home_10: "6 mesi", b2c_pro_20: "12 mesi" },
    orderBtn: (p) => `Ordina — ${p}`,
    orderInCartBtn: (p) => `Completa ordine — ${p}`,
    trust: "Pagamento unico senza rinnovo auto · Attivazione 7/7 · Garanzia 14 giorni",
    freeLicenseBanner: "Licenza ApazPlayer 1 Anno inclusa nel Pass VIP",
  },
  nl: {
    title: "VIP-pas Catalogus",
    subtitle: "VIP-pas met inhoud (los van de 30-daagse app-proef).",
    fullscreen: "Volledig scherm",
    loading: "Catalogus laden…",
    errorLoad: "Catalogus kan momenteel niet worden geladen.",
    retry: "Opnieuw proberen",
    pageOf: (cur, total) => `Pagina ${cur} / ${total}`,
    perMonth: (p) => `${p}/mnd`,
    shortMonths: { b2c_vip_1m: "1 mnd", b2c_family_5: "3 mnd", b2c_home_10: "6 mnd", b2c_pro_20: "12 mnd" },
    orderBtn: (p) => `Bestellen — ${p}`,
    orderInCartBtn: (p) => `Bestelling afronden — ${p}`,
    trust: "Eenmalige betaling zonder automatische verlenging · 7/7 · 14 dagen garantie",
    freeLicenseBanner: "1 jaar ApazPlayer-licentie inbegrepen bij je VIP-pas",
  },
  pl: {
    title: "Katalog VIP Pass",
    subtitle: "VIP Pass z treściami (osobno od 30-dniowego testu aplikacji).",
    fullscreen: "Pełny ekran",
    loading: "Ładowanie katalogu…",
    errorLoad: "Nie można teraz wczytać katalogu.",
    retry: "Spróbuj ponownie",
    pageOf: (cur, total) => `Strona ${cur} / ${total}`,
    perMonth: (p) => `${p}/mies.`,
    shortMonths: { b2c_vip_1m: "1 mies.", b2c_family_5: "3 mies.", b2c_home_10: "6 mies.", b2c_pro_20: "12 mies." },
    orderBtn: (p) => `Zamów — ${p}`,
    orderInCartBtn: (p) => `Dokończ zamówienie — ${p}`,
    trust: "Jednorazowa płatność bez automatycznego odnawiania · 7/7 · 14 dni gwarancji",
    freeLicenseBanner: "Roczna licencja ApazPlayer wliczona w VIP Pass",
  },
  tr: {
    title: "VIP Pass Kataloğu",
    subtitle: "İçerikli VIP Pass (30 günlük uygulama denemesinden ayrıdır).",
    fullscreen: "Tam ekran",
    loading: "Katalog yükleniyor…",
    errorLoad: "Katalog şu anda yüklenemiyor.",
    retry: "Tekrar dene",
    pageOf: (cur, total) => `Sayfa ${cur} / ${total}`,
    perMonth: (p) => `${p}/ay`,
    shortMonths: { b2c_vip_1m: "1 ay", b2c_family_5: "3 ay", b2c_home_10: "6 ay", b2c_pro_20: "12 ay" },
    orderBtn: (p) => `Sipariş ver — ${p}`,
    orderInCartBtn: (p) => `Siparişi tamamla — ${p}`,
    trust: "Otomatik yenileme olmadan tek seferlik ödeme · 7/7 · 14 gün garanti",
    freeLicenseBanner: "VIP Pass ile 1 yıllık ApazPlayer lisansı dahil",
  },
};

function formatPriceEur(cents: number, lang: PanelLang): string {
  const num = (cents / 100).toFixed(2);
  if (lang === "en" || lang === "ja" || lang === "zh") return `€${num}`;
  return `${num.replace(".", ",")} €`;
}

export function VipCatalogueInline({
  lang,
  countryCode,
  cartItems,
  eligibleForFree1yLicense = false,
  onOrderPack,
  onOpenFullscreen,
}: VipCatalogueInlineProps) {
  const t = COPY[lang] || COPY.fr;
  const isRtl = lang === "ar";
  const [manifest, setManifest] = useState<CatalogueManifestEntry | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedCode, setSelectedCode] = useState<PortalMultiPackCode>("b2c_vip_1m");

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch(`/api/vip/catalogue?lang=${encodeURIComponent(lang)}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) {
          const errBody = (await res.json().catch(() => null)) as { error?: string } | null;
          throw new Error(errBody?.error || t.errorLoad);
        }
        return (await res.json()) as CatalogueManifestEntry;
      })
      .then((data) => {
        if (cancelled) return;
        setManifest(data);
        setCurrentPage(1);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          const msg = err instanceof Error && err.message ? err.message : t.errorLoad;
          setError(msg);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [lang, retryTick, t.errorLoad]);

  const localizedPacks = PORTAL_MULTI_PACKS.map((p) => getLocalizedPortalMultiPack(p, lang));
  const selectedPack =
    localizedPacks.find((p) => p.code === selectedCode) || localizedPacks[1] || localizedPacks[0];
  const selectedPriceStr = formatPriceEur(selectedPack.priceCents, lang);
  const selectedInCart = cartItems.some((i) => i.code === selectedPack.code);
  const localCurrency = resolveLocalCurrency(countryCode);
  const localApprox = localCurrency
    ? formatLocalApproxPrice(selectedPack.priceCents, countryCode, lang)
    : null;

  const activePageMeta =
    manifest?.pages.find((p) => p.page === currentPage) || manifest?.pages[0] || null;

  return (
    <section
      id="vip-messages-catalogue"
      dir={isRtl ? "rtl" : "ltr"}
      className="scroll-mt-6 overflow-hidden rounded-3xl border border-white/[0.1] bg-gradient-to-b from-[#071123]/95 via-[#050c19]/95 to-[#040914]/95 shadow-[0_24px_70px_-20px_rgba(0,0,0,0.75)] backdrop-blur-xl"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-4 py-3.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#7dede5]/30 bg-[#7dede5]/10 text-[#7dede5]">
            <BookOpen className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="truncate text-sm font-semibold text-white">{t.title}</h3>
              {manifest && (
                <span className="shrink-0 rounded-full border border-white/10 bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold text-[#9db4d2]">
                  {t.pageOf(currentPage, manifest.pageCount)}
                </span>
              )}
            </div>
            <p className="truncate text-[11px] text-[#8e9bb5]">{t.subtitle}</p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onOpenFullscreen(selectedCode)}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.06] px-3 py-1.5 text-[11px] font-medium text-[#d8e6f5] transition hover:border-[#7dede5]/40 hover:bg-[#7dede5]/10 hover:text-white"
        >
          <Maximize2 className="h-3.5 w-3.5" />
          <span>{t.fullscreen}</span>
        </button>
      </div>

      {/* Inline page carousel */}
      <div className="relative bg-black/30 px-3 py-4 sm:px-5">
        {loading && (
          <div className="flex min-h-[260px] flex-col items-center justify-center gap-2.5 text-xs text-[#8e9bb5]">
            <Loader2 className="h-5 w-5 animate-spin text-[#7dede5]" />
            <span>{t.loading}</span>
          </div>
        )}

        {!loading && error && (
          <div className="flex min-h-[200px] flex-col items-center justify-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-center">
            <p className="text-xs text-rose-200">{error}</p>
            <button
              type="button"
              onClick={() => setRetryTick((n) => n + 1)}
              className="rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-[#060911] transition hover:bg-white/90"
            >
              {t.retry}
            </button>
          </div>
        )}

        {!loading && !error && manifest && activePageMeta && (
          <div className="mx-auto max-w-2xl">
            <div
              className="relative overflow-hidden rounded-2xl border border-white/[0.1] bg-[#070d1b] shadow-[0_14px_40px_rgba(0,0,0,0.55)]"
              style={{ aspectRatio: `${activePageMeta.width} / ${activePageMeta.height}` }}
            >
              <img
                src={`/api/vip/catalogue?lang=${encodeURIComponent(manifest.lang)}&page=${activePageMeta.page}&v=${activePageMeta.bytes}`}
                alt={`${t.title} — ${t.pageOf(activePageMeta.page, manifest.pageCount)}`}
                loading="eager"
                decoding="async"
                draggable={false}
                onContextMenu={(e) => e.preventDefault()}
                onClick={() => onOpenFullscreen(selectedCode)}
                style={{ WebkitTouchCallout: "none" }}
                className="h-full w-full cursor-pointer select-none object-contain"
              />

              {manifest.pageCount > 1 && (
                <>
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    aria-label="Previous page"
                    className="absolute left-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-[#040917]/80 text-white backdrop-blur transition hover:bg-[#040917] disabled:opacity-30"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={currentPage >= manifest.pageCount}
                    onClick={() => setCurrentPage((p) => Math.min(manifest.pageCount, p + 1))}
                    aria-label="Next page"
                    className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-[#040917]/80 text-white backdrop-blur transition hover:bg-[#040917] disabled:opacity-30"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </>
              )}
            </div>

            {manifest.pageCount > 1 && (
              <div className="mt-3 flex items-center justify-center gap-1.5">
                {manifest.pages.map((p) => (
                  <button
                    key={p.page}
                    type="button"
                    onClick={() => setCurrentPage(p.page)}
                    aria-label={t.pageOf(p.page, manifest.pageCount)}
                    className={`h-1.5 rounded-full transition-all ${
                      p.page === currentPage
                        ? "w-6 bg-[#7dede5]"
                        : "w-1.5 bg-white/25 hover:bg-white/45"
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 3 / 6 / 12 month selector + direct order button */}
      <div className="space-y-3 border-t border-white/[0.08] bg-[#040916]/80 px-4 py-4 sm:px-5">
        {eligibleForFree1yLicense && (
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-medium text-emerald-200">
            <Gift className="h-3.5 w-3.5 shrink-0" />
            <span>{t.freeLicenseBanner}</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {localizedPacks.map((pack) => {
            const active = pack.code === selectedCode;
            const months = MONTHS_BY_CODE[pack.code];
            const perMonthCents = Math.round(pack.priceCents / months);
            return (
              <button
                key={pack.code}
                type="button"
                onClick={() => setSelectedCode(pack.code)}
                className={`flex flex-col items-center justify-center rounded-2xl border px-2 py-2.5 text-center transition ${
                  active
                    ? "border-[#7dede5]/60 bg-[#7dede5]/12 text-white shadow-[0_0_24px_-8px_rgba(125,237,229,0.55)]"
                    : "border-white/10 bg-white/[0.03] text-[#c5d9e8] hover:border-white/25 hover:bg-white/[0.06]"
                }`}
              >
                <span className="text-xs font-semibold">{t.shortMonths[pack.code]}</span>
                <span className="mt-0.5 text-sm font-bold text-white">
                  {formatPriceEur(pack.priceCents, lang)}
                </span>
                <span className="mt-0.5 text-[10px] text-[#8fa5c2]">
                  {t.perMonth(formatPriceEur(perMonthCents, lang))}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => onOrderPack(selectedCode)}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#40baff] to-[#7dede5] px-5 py-3 text-xs font-bold text-[#02101f] shadow-[0_10px_30px_-10px_rgba(64,186,255,0.65)] transition hover:brightness-110 sm:text-sm"
        >
          <ShoppingBag className="h-4 w-4" />
          <span>{selectedInCart ? t.orderInCartBtn(selectedPriceStr) : t.orderBtn(selectedPriceStr)}</span>
          {localApprox && <span className="font-normal opacity-80">({localApprox})</span>}
        </button>

        <div className="flex items-center justify-center gap-1.5 text-center text-[10px] text-[#7e91ad]">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#7dede5]/80" />
          <span>{t.trust}</span>
        </div>
      </div>
    </section>
  );
}

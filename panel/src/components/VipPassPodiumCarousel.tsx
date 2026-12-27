"use client";

import { useRef, useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight, ShieldCheck, ShoppingBag } from "lucide-react";
import type { PanelLang } from "@/lib/i18n";
import {
  getLocalizedPortalMultiPack,
  getPortalMultiPacks,
  type PortalMultiPack,
  type PortalMultiPackCode,
} from "@/lib/portal-packs";
import type { CartEntry } from "@/components/PortalCartDrawer";
import { trackVipEvent } from "@/lib/vip-analytics";

interface VipPassPodiumCarouselProps {
  lang: PanelLang;
  cartItems: CartEntry[];
  onAddToCart: (entry: Omit<CartEntry, "quantity">) => void;
  onOpenCart: () => void;
  onOpenCatalogue: (packCode?: PortalMultiPackCode) => void;
  fmtEur: (cents: number) => string;
  localPrice: (cents: number) => string | null;
  perMonthLabel: (priceStr: string) => string;
  saveAmountLabel: (priceStr: string) => string;
  choosePassLabel: (priceStr: string) => string;
  inCartAddOneLabel: (qty: number) => string;
  viewCartLabel: string;
  catalogueBtnLabel: string;
  catalogueAriaLabel: string;
}

const PODIUM_COPY: Record<
  PanelLang,
  { prevPass: string; nextPass: string; swipeHint: string; trustLine: string }
> = {
  fr: {
    prevPass: "Offre précédente",
    nextPass: "Offre suivante",
    swipeHint: "← Glissez sur les côtés pour comparer les offres →",
    trustLine: "Paiement unique · Garantie 14j · PayPal, Carte & Apple Pay",
  },
  en: {
    prevPass: "Previous pass",
    nextPass: "Next pass",
    swipeHint: "← Swipe left or right to compare passes →",
    trustLine: "One-time payment · 14-day guarantee · PayPal, Card & Apple Pay",
  },
  es: {
    prevPass: "Oferta anterior",
    nextPass: "Siguiente oferta",
    swipeHint: "← Desliza hacia los lados para comparar las ofertas →",
    trustLine: "0 € antes de confirmar · Garantía 14 días · PayPal, Tarjeta y Apple Pay",
  },
  pt: {
    prevPass: "Oferta anterior",
    nextPass: "Próxima oferta",
    swipeHint: "← Deslize para os lados para comparar as ofertas →",
    trustLine: "0 € antes da confirmação · Garantia 14 dias · PayPal, Cartão e Apple Pay",
  },
  ar: {
    prevPass: "العرض السابق",
    nextPass: "العرض التالي",
    swipeHint: "→ اسحب يميناً أو يساراً لمقارنة العروض ←",
    trustLine: "0 € قبل التأكيد · ضمان 14 يوماً · PayPal وبطاقة وApple Pay",
  },
  ja: {
    prevPass: "前のパス",
    nextPass: "次のパス",
    swipeHint: "← 左右にスワイプしてパスを比較 →",
    trustLine: "確認まで請求0€ · 14日間保証 · PayPal / カード / Apple Pay",
  },
  zh: {
    prevPass: "上一个方案",
    nextPass: "下一个方案",
    swipeHint: "← 左右滑动比较方案 →",
    trustLine: "确认前 0 € 扣款 · 14 天保障 · PayPal、银行卡和 Apple Pay",
  },
  ru: {
    prevPass: "Предыдущий тариф",
    nextPass: "Следующий тариф",
    swipeHint: "← Листайте влево или вправо, чтобы сравнить тарифы →",
    trustLine: "0 € до подтверждения · Гарантия 14 дней · PayPal, карта и Apple Pay",
  },
  de: {
    prevPass: "Vorheriger Pass",
    nextPass: "Nächster Pass",
    swipeHint: "← Nach links oder rechts wischen, um Pässe zu vergleichen →",
    trustLine: "Einmalzahlung · 14-Tage-Garantie · PayPal, Karte & Apple Pay",
  },
  it: {
    prevPass: "Offerta precedente",
    nextPass: "Offerta successiva",
    swipeHint: "← Scorri a sinistra o a destra per confrontare i pass →",
    trustLine: "0 € prima della conferma · Garanzia 14g · PayPal, Carta e Apple Pay",
  },
  nl: {
    prevPass: "Vorige pas",
    nextPass: "Volgende pas",
    swipeHint: "← Veeg naar links of rechts om passen te vergelijken →",
    trustLine: "Eenmalige betaling · 14 dagen garantie · PayPal, kaart & Apple Pay",
  },
  pl: {
    prevPass: "Poprzedni pakiet",
    nextPass: "Następny pakiet",
    swipeHint: "← Przesuń w lewo lub prawo, aby porównać pakiety →",
    trustLine: "Jednorazowa płatność · 14 dni gwarancji · PayPal, karta i Apple Pay",
  },
  tr: {
    prevPass: "Önceki paket",
    nextPass: "Sonraki paket",
    swipeHint: "← Paketleri karşılaştırmak için sola veya sağa kaydırın →",
    trustLine: "Tek seferlik ödeme · 14 gün garanti · PayPal, kart ve Apple Pay",
  },
};

function getCircularOffset(index: number, activeIndex: number, total: number): number {
  let diff = index - activeIndex;
  const half = Math.floor(total / 2);
  if (diff > half) diff -= total;
  if (diff < -half) diff += total;
  return diff;
}

function formatPriceStr(cents: number, lang: PanelLang): string {
  const num = (cents / 100).toFixed(2);
  return `${lang === "en" || lang === "ja" || lang === "zh" ? num : num.replace(".", ",")} €`;
}

export function VipPassPodiumCarousel({
  lang,
  cartItems,
  onAddToCart,
  onOpenCart,
  onOpenCatalogue,
  fmtEur,
  localPrice,
  perMonthLabel,
  saveAmountLabel,
  choosePassLabel,
  inCartAddOneLabel,
  viewCartLabel,
  catalogueBtnLabel,
  catalogueAriaLabel,
}: VipPassPodiumCarouselProps) {
  const packs: PortalMultiPack[] = getPortalMultiPacks().map((raw) =>
    getLocalizedPortalMultiPack(raw, lang)
  );
  const defaultIdx = Math.max(
    0,
    packs.findIndex((p) => p.code === "b2c_family_5")
  );
  const [activeIndex, setActiveIndex] = useState<number>(defaultIdx);
  const [dragDeltaX, setDragDeltaX] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const dragStartXRef = useRef<number | null>(null);
  const dragStartYRef = useRef<number | null>(null);
  const movedHorizRef = useRef<boolean>(false);

  const total = packs.length;

  function goTo(nextIdx: number, source: "arrow" | "swipe" | "side_card") {
    const wrapped = ((nextIdx % total) + total) % total;
    if (wrapped === activeIndex) return;
    setActiveIndex(wrapped);
    trackVipEvent({
      event_name: "podium_swipe",
      category: "commerce",
      label: packs[wrapped].code,
      metadata: { source, index: wrapped },
    });
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if ((e.target as HTMLElement).closest("button")) return;
    dragStartXRef.current = e.clientX;
    dragStartYRef.current = e.clientY;
    movedHorizRef.current = false;
    setIsDragging(true);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (dragStartXRef.current === null || dragStartYRef.current === null) return;
    const dx = e.clientX - dragStartXRef.current;
    const dy = e.clientY - dragStartYRef.current;
    if (!movedHorizRef.current && Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 8) {
      // Vertical scroll intent: release drag
      dragStartXRef.current = null;
      dragStartYRef.current = null;
      setIsDragging(false);
      setDragDeltaX(0);
      return;
    }
    if (Math.abs(dx) > 6) {
      movedHorizRef.current = true;
      setDragDeltaX(Math.max(-140, Math.min(140, dx)));
    }
  }

  function finishDrag() {
    if (dragStartXRef.current === null) return;
    if (dragDeltaX <= -48) {
      goTo(activeIndex + 1, "swipe");
    } else if (dragDeltaX >= 48) {
      goTo(activeIndex - 1, "swipe");
    }
    dragStartXRef.current = null;
    dragStartYRef.current = null;
    setIsDragging(false);
    setDragDeltaX(0);
  }

  const activePack = packs[activeIndex];
  const priceStr = formatPriceStr(activePack.priceCents, lang);
  const compareStr = formatPriceStr(activePack.compareAtCents, lang);
  const realSavingsCents = Math.max(0, activePack.compareAtCents - activePack.priceCents);
  const activeQty = cartItems.find((i) => i.code === activePack.code)?.quantity || 0;
  const progressPct = total > 1 ? (activeIndex / (total - 1)) * 100 : 50;
  const copy = PODIUM_COPY[lang] || PODIUM_COPY.en;

  return (
    <div className="relative overflow-hidden rounded-[30px] border border-white/[0.09] bg-[#04070d] px-4 py-6 sm:px-8 sm:py-8">
      {/* Subtle HUD corner brackets (showroom style) */}
      <span aria-hidden="true" className="pointer-events-none absolute left-4 top-4 h-4 w-4 border-l border-t border-white/20" />
      <span aria-hidden="true" className="pointer-events-none absolute right-4 top-4 h-4 w-4 border-r border-t border-white/20" />
      <span aria-hidden="true" className="pointer-events-none absolute bottom-4 left-4 h-4 w-4 border-b border-l border-white/20" />
      <span aria-hidden="true" className="pointer-events-none absolute bottom-4 right-4 h-4 w-4 border-b border-r border-white/20" />

      {/* Overhead neon spotlight */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute left-1/2 top-0 h-[340px] w-[520px] -translate-x-1/2 rounded-full blur-3xl transition-colors duration-500 ${
          activePack.highlighted
            ? "bg-[radial-gradient(ellipse_at_top,rgba(251,191,36,0.22),rgba(251,191,36,0.04)_55%,transparent_75%)]"
            : "bg-[radial-gradient(ellipse_at_top,rgba(125,237,229,0.18),rgba(56,189,248,0.04)_55%,transparent_75%)]"
        }`}
      />

      {/* Interactive 3-card Podium stage */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        onPointerLeave={finishDrag}
        className="relative mx-auto flex h-[230px] max-w-4xl select-none items-center justify-center touch-pan-y sm:h-[290px]"
        style={{ cursor: isDragging ? "grabbing" : "grab" }}
      >
        {/* Podium floor oval shadow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-3 left-1/2 h-10 w-[72%] max-w-[460px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,0.14),rgba(125,237,229,0.05)_45%,transparent_72%)] blur-md"
        />

        {/* Prev / Next glass arrows */}
        <button
          type="button"
          onClick={() => goTo(activeIndex - 1, "arrow")}
          aria-label={copy.prevPass}
          className="absolute left-0 top-1/2 z-30 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/30 bg-black/45 text-white backdrop-blur-md transition duration-200 hover:scale-105 hover:border-white hover:bg-white hover:text-black sm:left-2 sm:h-12 sm:w-12"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={() => goTo(activeIndex + 1, "arrow")}
          aria-label={copy.nextPass}
          className="absolute right-0 top-1/2 z-30 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/30 bg-black/45 text-white backdrop-blur-md transition duration-200 hover:scale-105 hover:border-white hover:bg-white hover:text-black sm:right-2 sm:h-12 sm:w-12"
        >
          <ChevronRight className="h-5 w-5" />
        </button>

        {/* Slides */}
        {packs.map((pack, idx) => {
          const offset = getCircularOffset(idx, activeIndex, total);
          const isCenter = offset === 0;
          const isSide = Math.abs(offset) === 1;
          const translatePct = offset * 62;
          const scale = isCenter ? 1 : 0.72;
          const dragShiftPx = dragDeltaX * (isCenter ? 0.65 : 0.35);

          return (
            <div
              key={pack.code}
              onClick={() => {
                if (movedHorizRef.current) return;
                if (isCenter) {
                  onOpenCatalogue(pack.code);
                } else {
                  goTo(idx, "side_card");
                }
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  if (isCenter) onOpenCatalogue(pack.code);
                  else goTo(idx, "side_card");
                }
              }}
              aria-label={isCenter ? catalogueAriaLabel : pack.shortLabel}
              className={`absolute w-[78%] max-w-[430px] overflow-hidden rounded-2xl border bg-black/60 shadow-2xl ${
                isCenter
                  ? pack.highlighted
                    ? "z-20 border-amber-300/60 shadow-[0_24px_64px_-18px_rgba(251,191,36,0.45)]"
                    : "z-20 border-[#7dede5]/55 shadow-[0_24px_64px_-18px_rgba(125,237,229,0.35)]"
                  : isSide
                    ? "z-10 border-white/15 opacity-60 hover:opacity-80"
                    : "pointer-events-none z-0 border-white/10 opacity-0"
              }`}
              style={{
                transform: `translateX(calc(${translatePct}% + ${dragShiftPx}px)) scale(${scale})`,
                filter: isCenter
                  ? "brightness(1) contrast(1.03)"
                  : "brightness(0.45) saturate(0.75) blur(1.2px)",
                transition: isDragging
                  ? "filter 300ms ease, opacity 300ms ease"
                  : "transform 520ms cubic-bezier(0.22, 0.8, 0.28, 1), filter 400ms ease, opacity 400ms ease",
              }}
            >
              <div className="relative aspect-[16/9] w-full">
                <img
                  src={pack.image}
                  alt={pack.shortLabel}
                  draggable={false}
                  className="h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                {isCenter && (
                  <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-full border border-white/20 bg-black/65 px-2.5 py-1 text-[10.5px] font-medium text-white backdrop-blur-md">
                    <BookOpen className="h-3 w-3 text-[#7dede5]" />
                    <span>{catalogueBtnLabel}</span>
                  </span>
                )}
                {isCenter && (
                  <span
                    className={`absolute left-2.5 top-2.5 rounded-full px-2.5 py-1 text-[10.5px] font-semibold backdrop-blur-md ${
                      pack.highlighted
                        ? "border border-amber-300/45 bg-amber-400/20 text-amber-100"
                        : "border border-[#7dede5]/35 bg-[#7dede5]/15 text-[#c8f7f3]"
                    }`}
                  >
                    {pack.badge}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Single glowing progress track (matches showroom style) */}
      <div className="relative mx-auto mt-1 mb-5 h-[2px] w-[58%] max-w-[340px] rounded-full bg-white/15">
        <div
          aria-hidden="true"
          className={`absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full transition-[left] duration-500 ease-[cubic-bezier(0.22,0.8,0.28,1)] ${
            activePack.highlighted
              ? "bg-amber-200 shadow-[0_0_14px_rgba(251,191,36,0.95)]"
              : "bg-white shadow-[0_0_14px_rgba(255,255,255,0.9)]"
          }`}
          style={{ left: `${progressPct}%` }}
        />
      </div>

      {/* Focused Active Pass Info & Actions */}
      <div className="mx-auto max-w-xl text-center">
        <div className="text-[10.5px] font-medium uppercase tracking-[0.22em] text-[#8ba3be]">
          {activePack.productTag}
        </div>
        <h3
          className={`mt-1 text-2xl font-black uppercase italic tracking-tight sm:text-4xl ${
            activePack.code === "b2c_pro_20"
              ? "text-amber-300"
              : activePack.code === "b2c_home_10"
                ? "text-sky-300"
                : "text-[#7dede5]"
          }`}
        >
          {activePack.shortLabel}
        </h3>

        <div className="mt-3 flex flex-wrap items-baseline justify-center gap-x-3 gap-y-1">
          <span
            className={`text-3xl font-extrabold tracking-tight text-transparent bg-clip-text sm:text-4xl ${
              activePack.highlighted
                ? "bg-gradient-to-r from-amber-100 via-amber-200 to-yellow-300"
                : "bg-gradient-to-r from-[#f8fafc] via-[#d7e8f7] to-[#7dede5]"
            }`}
          >
            {priceStr}
          </span>
          {activePack.compareAtCents > activePack.priceCents && (
            <span className="text-sm font-medium text-[#64748b] line-through">{compareStr}</span>
          )}
          {localPrice(activePack.priceCents) && (
            <span className="rounded-full border border-amber-300/25 bg-amber-300/10 px-2 py-0.5 text-[11px] font-semibold text-amber-200">
              {localPrice(activePack.priceCents)}
            </span>
          )}
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-xs">
          <span className="font-semibold text-[#7dede5]">
            {perMonthLabel(fmtEur(Math.round(activePack.priceCents / activePack.months)))}
          </span>
          {realSavingsCents > 0 && (
            <span className="rounded-full border border-emerald-400/25 bg-emerald-400/12 px-2.5 py-0.5 font-semibold text-emerald-200">
              {saveAmountLabel(fmtEur(realSavingsCents))}
            </span>
          )}
        </div>

        <div className="mt-5 flex flex-col items-center justify-center gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={() => {
              trackVipEvent({
                event_name: "cart_add",
                category: "commerce",
                label: activePack.code,
                metadata: {
                  source: "podium_carousel",
                  price_cents: activePack.priceCents,
                  months: activePack.months,
                },
              });
              onAddToCart({
                code: activePack.code,
                label: activePack.shortLabel,
                subtitle: activePack.productTag,
                image: activePack.image,
                unitCents: activePack.priceCents,
                currency: activePack.currency,
                isLicense: false,
              });
              onOpenCart();
            }}
            className={`inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-3 text-xs font-bold tracking-wide transition sm:w-auto ${
              activePack.highlighted
                ? "bg-gradient-to-r from-amber-300 via-yellow-200 to-amber-300 text-[#090d16] shadow-[0_14px_30px_-12px_rgba(251,191,36,0.65)] hover:brightness-105"
                : "border border-[#7dede5]/40 bg-gradient-to-r from-[#0e3647] via-[#13485c] to-[#0e3647] text-[#e6f6ff] shadow-[0_12px_28px_-12px_rgba(56,189,248,0.5)] hover:border-[#7dede5]/70 hover:brightness-110"
            }`}
          >
            <ShoppingBag className="h-4 w-4 shrink-0" />
            <span>{activeQty > 0 ? inCartAddOneLabel(activeQty) : choosePassLabel(priceStr)}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenCatalogue(activePack.code)}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.05] px-5 py-3 text-xs font-semibold text-white transition hover:border-[#7dede5]/45 hover:bg-[#7dede5]/12 hover:text-[#7dede5] sm:w-auto"
          >
            <BookOpen className="h-4 w-4 shrink-0" />
            <span>{catalogueBtnLabel}</span>
          </button>
        </div>

        {activeQty > 0 && (
          <button
            type="button"
            onClick={onOpenCart}
            className="mt-2.5 inline-flex items-center justify-center rounded-full border border-white/12 bg-white/[0.05] px-4 py-1.5 text-[11.5px] font-medium text-[#dce8f5] transition hover:bg-white/[0.1]"
          >
            {viewCartLabel}
          </button>
        )}

        <p className="mt-3 inline-flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-medium text-emerald-200/90">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
          <span>{copy.trustLine}</span>
        </p>

        <p className="mt-2 text-[11px] text-[#7e96b0]">
          {copy.swipeHint}
        </p>
      </div>
    </div>
  );
}

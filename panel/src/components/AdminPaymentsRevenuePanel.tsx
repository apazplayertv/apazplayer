"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  CalendarDays,
  CreditCard,
  Minus,
  TrendingUp,
  Trophy,
  Wallet,
} from "lucide-react";
import { formatPrice } from "@/components/StatusBadge";

export interface RevenuePaymentItem {
  id: string;
  provider: string;
  kind: string;
  amount_cents: number;
  currency: string;
  status: string;
  credits_amount?: number;
  fee_cents?: number | null;
  net_cents?: number | null;
  device_platform?: string | null;
  created_at: string;
  completed_at?: string | null;
}

export interface RevenueRefundItem {
  id: string;
  amount_cents: number;
  fee_cents?: number | null;
  refunded_at?: string | null;
  created_at: string;
}

interface AdminPaymentsRevenuePanelProps {
  payments: RevenuePaymentItem[];
  refundedPayments?: RevenueRefundItem[];
}

type RangeDays = 7 | 14 | 30 | 90;
type MetricMode = "net" | "gross";
type CurveMode = "daily" | "cumulative";

interface DayBucket {
  key: string;
  date: Date;
  shortLabel: string;
  axisLabel: string;
  fullLabel: string;
  grossCents: number;
  netCents: number;
  feesCents: number;
  count: number;
  cumulativeGrossCents: number;
  cumulativeNetCents: number;
}

function dayKeyLocal(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatCompactEur(cents: number): string {
  const euros = cents / 100;
  if (Math.abs(euros) >= 1000) {
    return `${(euros / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} k€`;
  }
  const hasDecimals = Math.abs(euros % 1) > 0.001;
  return `${euros.toLocaleString("fr-FR", {
    minimumFractionDigits: hasDecimals && Math.abs(euros) < 10 ? 2 : 0,
    maximumFractionDigits: hasDecimals && Math.abs(euros) < 10 ? 2 : 0,
  })} €`;
}

function getNetCents(p: RevenuePaymentItem): number {
  if (typeof p.net_cents === "number" && Number.isFinite(p.net_cents)) {
    return p.net_cents;
  }
  if (typeof p.fee_cents === "number" && Number.isFinite(p.fee_cents)) {
    return p.amount_cents - p.fee_cents;
  }
  return p.amount_cents;
}

function getFeeCents(p: RevenuePaymentItem): number {
  if (typeof p.fee_cents === "number" && Number.isFinite(p.fee_cents)) {
    return Math.max(0, p.fee_cents);
  }
  if (typeof p.net_cents === "number" && Number.isFinite(p.net_cents)) {
    return Math.max(0, p.amount_cents - p.net_cents);
  }
  return 0;
}

function buildNiceTicks(maxVal: number, count = 4): number[] {
  if (maxVal <= 0) return [0, 1000, 2000, 3000];
  const rawStep = maxVal / (count - 1);
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const normalized = rawStep / magnitude;
  let step: number;
  if (normalized <= 1) step = 1 * magnitude;
  else if (normalized <= 2) step = 2 * magnitude;
  else if (normalized <= 2.5) step = 2.5 * magnitude;
  else if (normalized <= 5) step = 5 * magnitude;
  else step = 10 * magnitude;

  const ticks: number[] = [];
  for (let i = 0; i < count; i++) {
    ticks.push(Math.round(i * step));
  }
  return ticks;
}

/**
 * Monotone cubic interpolation (Fritsch-Carlson) so revenue curves
 * stay smooth and never overshoot below zero between data points.
 */
function buildMonotonePath(points: Array<{ x: number; y: number }>): string {
  const n = points.length;
  if (n === 0) return "";
  if (n === 1) return `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  if (n === 2) {
    return `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)} L ${points[1].x.toFixed(2)} ${points[1].y.toFixed(2)}`;
  }

  const dx: number[] = [];
  const dy: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const dxi = points[i + 1].x - points[i].x;
    const dyi = points[i + 1].y - points[i].y;
    dx.push(dxi);
    dy.push(dyi);
    m.push(dxi === 0 ? 0 : dyi / dxi);
  }

  const tangents: number[] = new Array(n).fill(0);
  tangents[0] = m[0];
  tangents[n - 1] = m[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (m[i - 1] * m[i] <= 0) {
      tangents[i] = 0;
    } else {
      tangents[i] = (m[i - 1] + m[i]) / 2;
    }
  }

  for (let i = 0; i < n - 1; i++) {
    if (Math.abs(m[i]) < 1e-9) {
      tangents[i] = 0;
      tangents[i + 1] = 0;
    } else {
      const a = tangents[i] / m[i];
      const b = tangents[i + 1] / m[i];
      const sq = a * a + b * b;
      if (sq > 9) {
        const tau = 3 / Math.sqrt(sq);
        tangents[i] = tau * a * m[i];
        tangents[i + 1] = tau * b * m[i];
      }
    }
  }

  let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    const cp1x = points[i].x + h;
    const cp1y = points[i].y + tangents[i] * h;
    const cp2x = points[i + 1].x - h;
    const cp2y = points[i + 1].y - tangents[i + 1] * h;
    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${points[i + 1].x.toFixed(2)} ${points[i + 1].y.toFixed(2)}`;
  }
  return d;
}

export function AdminPaymentsRevenuePanel({
  payments,
  refundedPayments = [],
}: AdminPaymentsRevenuePanelProps) {
  const [rangeDays, setRangeDays] = useState<RangeDays>(30);
  const [metric, setMetric] = useState<MetricMode>("net");
  const [curveMode, setCurveMode] = useState<CurveMode>("daily");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const chartContainerRef = useRef<HTMLDivElement | null>(null);
  const [containerWidth, setContainerWidth] = useState(760);

  useEffect(() => {
    const el = chartContainerRef.current;
    if (!el) return;
    const update = () => {
      const next = Math.round(el.clientWidth);
      if (next > 0) setContainerWidth(next);
    };
    update();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const analytics = useMemo(() => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const currentStartMs = todayStart.getTime() - (rangeDays - 1) * 86_400_000;
    const prevStartMs = currentStartMs - rangeDays * 86_400_000;
    const tomorrowStartMs = todayStart.getTime() + 86_400_000;

    const buckets: DayBucket[] = [];
    const bucketIdx = new Map<string, number>();
    const shortFmt = new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short" });
    const fullFmt = new Intl.DateTimeFormat("fr-FR", {
      weekday: "short",
      day: "numeric",
      month: "long",
    });

    for (let i = rangeDays - 1; i >= 0; i--) {
      const dt = new Date(todayStart.getTime() - i * 86_400_000);
      const key = dayKeyLocal(dt);
      bucketIdx.set(key, buckets.length);
      buckets.push({
        key,
        date: dt,
        shortLabel: shortFmt.format(dt),
        axisLabel: shortFmt.format(dt),
        fullLabel: fullFmt.format(dt),
        grossCents: 0,
        netCents: 0,
        feesCents: 0,
        count: 0,
        cumulativeGrossCents: 0,
        cumulativeNetCents: 0,
      });
    }

    let currentGross = 0;
    let currentNet = 0;
    let currentFees = 0;
    let currentCount = 0;

    let prevGross = 0;
    let prevNet = 0;
    let prevCount = 0;

    let stripeNet = 0;
    let stripeGross = 0;
    let stripeCount = 0;
    let paypalNet = 0;
    let paypalGross = 0;
    let paypalCount = 0;

    let count1y = 0;
    let countLifetime = 0;
    let countOther = 0;

    let hasAnyFees = false;

    for (const p of payments) {
      const rawDate = p.completed_at || p.created_at;
      const ms = Date.parse(rawDate);
      if (!Number.isFinite(ms)) continue;

      const gross = p.amount_cents || 0;
      const net = getNetCents(p);
      const fee = getFeeCents(p);
      if (fee > 0) hasAnyFees = true;

      if (ms >= currentStartMs && ms < tomorrowStartMs) {
        const key = dayKeyLocal(new Date(ms));
        const idx = bucketIdx.get(key);
        if (idx !== undefined) {
          buckets[idx].grossCents += gross;
          buckets[idx].netCents += net;
          buckets[idx].feesCents += fee;
          buckets[idx].count += 1;
        }
        currentGross += gross;
        currentNet += net;
        currentFees += fee;
        currentCount += 1;

        if (p.provider === "paypal") {
          paypalGross += gross;
          paypalNet += net;
          paypalCount += 1;
        } else {
          stripeGross += gross;
          stripeNet += net;
          stripeCount += 1;
        }

        if (p.kind === "b2c_lifetime") countLifetime += 1;
        else if (p.kind === "b2c_1y") count1y += 1;
        else countOther += 1;
      } else if (ms >= prevStartMs && ms < currentStartMs) {
        prevGross += gross;
        prevNet += net;
        prevCount += 1;
      }
    }

    let runningGross = 0;
    let runningNet = 0;
    for (const b of buckets) {
      runningGross += b.grossCents;
      runningNet += b.netCents;
      b.cumulativeGrossCents = runningGross;
      b.cumulativeNetCents = runningNet;
    }

    let refundCount = 0;
    let refundCents = 0;
    for (const r of refundedPayments) {
      const ms = Date.parse(r.refunded_at || r.created_at);
      if (!Number.isFinite(ms)) continue;
      if (ms >= currentStartMs && ms < tomorrowStartMs) {
        refundCount += 1;
        refundCents += r.amount_cents || 0;
      }
    }

    const totalCurrent = metric === "net" ? currentNet : currentGross;
    const totalPrev = metric === "net" ? prevNet : prevGross;
    const trendPct =
      totalPrev > 0 ? ((totalCurrent - totalPrev) / totalPrev) * 100 : null;

    const todayBucket = buckets[buckets.length - 1];
    const yesterdayBucket = buckets.length >= 2 ? buckets[buckets.length - 2] : null;
    const todayValue = todayBucket
      ? metric === "net"
        ? todayBucket.netCents
        : todayBucket.grossCents
      : 0;
    const yesterdayValue = yesterdayBucket
      ? metric === "net"
        ? yesterdayBucket.netCents
        : yesterdayBucket.grossCents
      : 0;

    let bestBucket: DayBucket | null = null;
    let bestValue = 0;
    let activeDays = 0;
    for (const b of buckets) {
      const v = metric === "net" ? b.netCents : b.grossCents;
      if (b.count > 0) activeDays += 1;
      if (v > bestValue) {
        bestValue = v;
        bestBucket = b;
      }
    }

    const avgOrder = currentCount > 0 ? Math.round(totalCurrent / currentCount) : 0;
    const avgPerDay = rangeDays > 0 ? Math.round(totalCurrent / rangeDays) : 0;

    const stripeTotal = metric === "net" ? stripeNet : stripeGross;
    const paypalTotal = metric === "net" ? paypalNet : paypalGross;

    return {
      buckets,
      currentGross,
      currentNet,
      currentFees,
      currentCount,
      prevCount,
      totalCurrent,
      totalPrev,
      trendPct,
      todayValue,
      todayCount: todayBucket?.count ?? 0,
      yesterdayValue,
      bestBucket,
      bestValue,
      activeDays,
      avgOrder,
      avgPerDay,
      stripeTotal,
      stripeCount,
      paypalTotal,
      paypalCount,
      count1y,
      countLifetime,
      countOther,
      refundCount,
      refundCents,
      hasAnyFees,
    };
  }, [payments, refundedPayments, rangeDays, metric]);

  const seriesValues = useMemo(
    () =>
      analytics.buckets.map((b) =>
        curveMode === "cumulative"
          ? metric === "net"
            ? b.cumulativeNetCents
            : b.cumulativeGrossCents
          : metric === "net"
            ? b.netCents
            : b.grossCents
      ),
    [analytics.buckets, curveMode, metric]
  );

  // SVG layout
  const chartHeight = 210;
  const padLeft = 50;
  const padRight = 14;
  const padTop = 16;
  const padBottom = 28;
  const plotW = Math.max(180, containerWidth - padLeft - padRight);
  const plotH = chartHeight - padTop - padBottom;

  const rawMax = Math.max(0, ...seriesValues);
  const yTicks = buildNiceTicks(rawMax, 4);
  const yMax = Math.max(yTicks[yTicks.length - 1] || 1000, 100);

  const points = useMemo(() => {
    const n = seriesValues.length;
    return seriesValues.map((val, i) => {
      const x = n <= 1 ? padLeft + plotW / 2 : padLeft + (i / (n - 1)) * plotW;
      const y = padTop + plotH - (Math.max(0, val) / yMax) * plotH;
      return { x, y, val };
    });
  }, [seriesValues, padLeft, plotW, padTop, plotH, yMax]);

  const linePath = useMemo(() => buildMonotonePath(points), [points]);
  const areaPath = useMemo(() => {
    if (points.length === 0) return "";
    const baseY = padTop + plotH;
    const first = points[0];
    const last = points[points.length - 1];
    return `${linePath} L ${last.x.toFixed(2)} ${baseY.toFixed(2)} L ${first.x.toFixed(2)} ${baseY.toFixed(2)} Z`;
  }, [linePath, points, padTop, plotH]);

  const axisTickIndices = useMemo(() => {
    const n = analytics.buckets.length;
    if (n <= 7) return Array.from({ length: n }, (_, i) => i);
    const maxLabels = containerWidth < 480 ? 4 : containerWidth < 720 ? 5 : 7;
    const step = Math.ceil((n - 1) / (maxLabels - 1));
    const indices: number[] = [];
    for (let i = 0; i < n; i += step) indices.push(i);
    if (indices[indices.length - 1] !== n - 1) {
      if (n - 1 - indices[indices.length - 1] < step * 0.45) {
        indices[indices.length - 1] = n - 1;
      } else {
        indices.push(n - 1);
      }
    }
    return indices;
  }, [analytics.buckets.length, containerWidth]);

  const activePoint = hoveredIdx !== null ? points[hoveredIdx] : null;
  const activeBucket = hoveredIdx !== null ? analytics.buckets[hoveredIdx] : null;
  const bestIdx = useMemo(() => {
    if (!analytics.bestBucket) return -1;
    return analytics.buckets.findIndex((b) => b.key === analytics.bestBucket?.key);
  }, [analytics.buckets, analytics.bestBucket]);
  const bestPoint = bestIdx >= 0 ? points[bestIdx] : null;
  const avgLineY = useMemo(() => {
    if (curveMode !== "daily" || analytics.avgPerDay <= 0) return null;
    const clamped = Math.min(yMax, Math.max(0, analytics.avgPerDay));
    return padTop + plotH - (clamped / yMax) * plotH;
  }, [curveMode, analytics.avgPerDay, yMax, padTop, plotH]);
  const totalPlans = analytics.count1y + analytics.countLifetime;
  const lifetimeShare =
    totalPlans > 0 ? Math.round((analytics.countLifetime / totalPlans) * 100) : 0;
  const oneYearShare = totalPlans > 0 ? Math.max(0, 100 - lifetimeShare) : 0;
  const todayVsBestPct =
    analytics.bestValue > 0
      ? Math.min(100, Math.round((analytics.todayValue / analytics.bestValue) * 100))
      : 0;
  const prevHoverValue =
    hoveredIdx !== null && hoveredIdx > 0 ? seriesValues[hoveredIdx - 1] : null;
  const hoverDeltaVsPrev =
    curveMode === "daily" &&
    activePoint !== null &&
    prevHoverValue !== null &&
    prevHoverValue > 0
      ? ((activePoint.val - prevHoverValue) / prevHoverValue) * 100
      : null;

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const rel = Math.max(0, Math.min(1, (x - padLeft) / plotW));
    const idx = Math.round(rel * Math.max(0, analytics.buckets.length - 1));
    setHoveredIdx(idx);
  }

  const trendIsUp = analytics.trendPct !== null && analytics.trendPct > 0.4;
  const trendIsDown = analytics.trendPct !== null && analytics.trendPct < -0.4;
  const stripeShare =
    analytics.totalCurrent > 0
      ? Math.round((analytics.stripeTotal / analytics.totalCurrent) * 100)
      : 0;
  const paypalShare =
    analytics.totalCurrent > 0 ? Math.max(0, 100 - stripeShare) : 0;

  return (
    <section className="glass-card relative overflow-hidden rounded-3xl border border-white/[0.09] p-5 sm:p-6">
      {/* Subtle ambient glow accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-emerald-400/[0.08] blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 left-12 h-56 w-56 rounded-full bg-[#40baff]/[0.07] blur-3xl"
      />

      {/* Header */}
      <div className="relative mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-emerald-400/25 bg-gradient-to-br from-emerald-400/20 via-[#7dede5]/15 to-[#40baff]/15 text-[#7dede5] shadow-[0_0_24px_-6px_rgba(125,237,229,0.45)]">
            <TrendingUp className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-[15px] font-semibold tracking-tight text-white">
              Aperçu financier
            </h2>
            <p className="mt-0.5 text-xs text-[#8e9bb5]">
              Revenus {metric === "net" ? "nets encaissés" : "bruts"} sur les {rangeDays} derniers jours
              {analytics.activeDays > 0
                ? ` · ${analytics.activeDays} jour${analytics.activeDays > 1 ? "s" : ""} avec vente`
                : ""}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Daily / Cumulative */}
          <div className="inline-flex rounded-xl border border-white/10 bg-white/[0.03] p-0.5">
            {(
              [
                { id: "daily", label: "Jour" },
                { id: "cumulative", label: "Cumulé" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setCurveMode(opt.id)}
                className={`rounded-[10px] px-2.5 py-1 text-[11px] font-medium transition ${
                  curveMode === opt.id
                    ? "bg-white/12 text-white shadow-sm"
                    : "text-[#8e9bb5] hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Net / Gross */}
          <div className="inline-flex rounded-xl border border-white/10 bg-white/[0.03] p-0.5">
            {(
              [
                { id: "net", label: "Net" },
                { id: "gross", label: "Brut" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMetric(opt.id)}
                className={`rounded-[10px] px-2.5 py-1 text-[11px] font-medium transition ${
                  metric === opt.id
                    ? "bg-white/12 text-white shadow-sm"
                    : "text-[#8e9bb5] hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Timeframe */}
          <div className="inline-flex rounded-xl border border-white/10 bg-white/[0.03] p-0.5">
            {([7, 14, 30, 90] as const).map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => setRangeDays(days)}
                className={`rounded-[10px] px-2.5 py-1 text-[11px] font-medium tabular-nums transition ${
                  rangeDays === days
                    ? "bg-[#7dede5]/15 text-[#7dede5] ring-1 ring-[#7dede5]/35"
                    : "text-[#8e9bb5] hover:text-white"
                }`}
              >
                {days} j
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="relative mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {/* Total */}
        <div className="group relative overflow-hidden rounded-2xl border border-emerald-400/20 bg-gradient-to-br from-emerald-500/[0.08] via-white/[0.025] to-transparent px-4 py-3.5 transition hover:border-emerald-400/35">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-[#9fb3cc]">
              Total ({rangeDays} j)
            </span>
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-emerald-400/15 text-emerald-300">
              <Wallet className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-baseline gap-2">
            <span className="text-xl font-bold tracking-tight text-white tabular-nums sm:text-[23px]">
              {formatPrice(analytics.totalCurrent)}
            </span>
            {analytics.trendPct !== null ? (
              <span
                title={`Période précédente : ${formatPrice(analytics.totalPrev)}`}
                className={`inline-flex items-center gap-0.5 rounded-full border px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                  trendIsUp
                    ? "border-emerald-400/30 bg-emerald-500/15 text-emerald-300"
                    : trendIsDown
                      ? "border-rose-400/30 bg-rose-500/15 text-rose-300"
                      : "border-white/10 bg-white/8 text-[#a6b5cc]"
                }`}
              >
                {trendIsUp ? (
                  <ArrowUpRight className="h-3 w-3" />
                ) : trendIsDown ? (
                  <ArrowDownRight className="h-3 w-3" />
                ) : (
                  <Minus className="h-3 w-3" />
                )}
                {analytics.trendPct > 0 ? "+" : ""}
                {analytics.trendPct.toFixed(1)}%
              </span>
            ) : (
              <span className="rounded-full border border-emerald-400/20 bg-emerald-400/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-200/80">
                En hausse
              </span>
            )}
          </div>
          <div className="mt-1.5 text-[11px] text-[#8396b3] tabular-nums">
            {analytics.currentCount} vente{analytics.currentCount > 1 ? "s" : ""} · moy.{" "}
            <span className="text-[#c5d9e8]">{formatPrice(analytics.avgPerDay)}/j</span>
          </div>
        </div>

        {/* Today */}
        <div className="group relative overflow-hidden rounded-2xl border border-[#40baff]/20 bg-gradient-to-br from-[#40baff]/[0.08] via-white/[0.025] to-transparent px-4 py-3.5 transition hover:border-[#40baff]/35">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-[#9fb3cc]">Aujourd&apos;hui</span>
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#40baff]/15 text-[#7ccfff]">
              <CalendarDays className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="mt-1.5 text-xl font-bold tracking-tight text-white tabular-nums sm:text-[23px]">
            {formatPrice(analytics.todayValue)}
          </div>
          <div className="mt-1.5 text-[11px] text-[#8396b3] tabular-nums">
            {analytics.todayCount > 0
              ? `${analytics.todayCount} vente${analytics.todayCount > 1 ? "s" : ""} · hier ${formatPrice(analytics.yesterdayValue)}`
              : `Aucune vente · hier ${formatPrice(analytics.yesterdayValue)}`}
          </div>
          {analytics.bestValue > 0 && (
            <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#40baff] to-[#7dede5] transition-all duration-500"
                style={{ width: `${Math.max(analytics.todayValue > 0 ? 6 : 0, todayVsBestPct)}%` }}
              />
            </div>
          )}
        </div>

        {/* Average order */}
        <div className="group relative overflow-hidden rounded-2xl border border-indigo-400/20 bg-gradient-to-br from-indigo-500/[0.08] via-white/[0.025] to-transparent px-4 py-3.5 transition hover:border-indigo-400/35">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-[#9fb3cc]">Panier moyen</span>
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-400/15 text-indigo-300">
              <CreditCard className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="mt-1.5 text-xl font-bold tracking-tight text-white tabular-nums sm:text-[23px]">
            {analytics.currentCount > 0 ? formatPrice(analytics.avgOrder) : "—"}
          </div>
          <div className="mt-1.5 text-[11px] text-[#8396b3] tabular-nums">
            {analytics.count1y} × 1 An · {analytics.countLifetime} × À Vie
          </div>
          {totalPlans > 0 && (
            <div className="mt-2 flex h-1 w-full overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className="h-full bg-indigo-400 transition-all duration-500"
                style={{ width: `${oneYearShare}%` }}
                title={`1 An : ${oneYearShare}%`}
              />
              <div
                className="h-full bg-[#7dede5] transition-all duration-500"
                style={{ width: `${lifetimeShare}%` }}
                title={`À Vie : ${lifetimeShare}%`}
              />
            </div>
          )}
        </div>

        {/* Best day */}
        <div className="group relative overflow-hidden rounded-2xl border border-amber-400/20 bg-gradient-to-br from-amber-400/[0.08] via-white/[0.025] to-transparent px-4 py-3.5 transition hover:border-amber-400/35">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-[#9fb3cc]">Meilleur jour</span>
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-400/15 text-amber-300">
              <Trophy className="h-3.5 w-3.5" />
            </span>
          </div>
          <div className="mt-1.5 text-xl font-bold tracking-tight text-amber-200 tabular-nums sm:text-[23px]">
            {analytics.bestBucket ? formatPrice(analytics.bestValue) : "—"}
          </div>
          <div className="mt-1.5 text-[11px] text-[#8396b3]">
            {analytics.bestBucket
              ? `${analytics.bestBucket.shortLabel} (${analytics.bestBucket.count} vente${analytics.bestBucket.count > 1 ? "s" : ""})`
              : "En attente de ventes"}
          </div>
        </div>
      </div>

      {/* Main Curve Chart */}
      <div
        ref={chartContainerRef}
        className="relative select-none rounded-2xl border border-white/[0.06] bg-[#060c18]/55 pt-2 pb-1"
        onPointerMove={handlePointerMove}
        onPointerLeave={() => setHoveredIdx(null)}
      >
        <svg
          width="100%"
          height={chartHeight}
          viewBox={`0 0 ${containerWidth} ${chartHeight}`}
          className="block overflow-visible"
          role="img"
          aria-label={`Courbe des revenus ${metric === "net" ? "nets" : "bruts"} sur ${rangeDays} jours`}
        >
          <defs>
            <linearGradient id="apazRevArea" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#34d399" stopOpacity="0.28" />
              <stop offset="40%" stopColor="#40baff" stopOpacity="0.12" />
              <stop offset="100%" stopColor="#40baff" stopOpacity="0" />
            </linearGradient>
            <linearGradient id="apazRevLine" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#40baff" />
              <stop offset="55%" stopColor="#7dede5" />
              <stop offset="100%" stopColor="#34d399" />
            </linearGradient>
            <filter id="apazLineGlow" x="-10%" y="-20%" width="120%" height="150%">
              <feGaussianBlur stdDeviation="2.8" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Horizontal Grid + Y Axis */}
          {yTicks.map((tick) => {
            const y = padTop + plotH - (tick / yMax) * plotH;
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={containerWidth - padRight}
                  y2={y}
                  stroke={tick === 0 ? "rgba(255,255,255,0.12)" : "rgba(255,255,255,0.055)"}
                  strokeDasharray={tick === 0 ? undefined : "3 4"}
                />
                <text
                  x={padLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-[#6e7e99] text-[10px] tabular-nums"
                >
                  {formatCompactEur(tick)}
                </text>
              </g>
            );
          })}

          {/* Subtle daily sales bars behind the curve */}
          {curveMode === "daily" &&
            points.map((pt, i) => {
              if (pt.val <= 0) return null;
              const barW = Math.max(3, Math.min(14, (plotW / Math.max(1, points.length)) * 0.38));
              const barH = Math.max(2, padTop + plotH - pt.y);
              const isPeak = i === bestIdx;
              return (
                <rect
                  key={`bar-${analytics.buckets[i].key}`}
                  x={pt.x - barW / 2}
                  y={pt.y}
                  width={barW}
                  height={barH}
                  rx={2}
                  fill={isPeak ? "rgba(251,191,36,0.16)" : "rgba(125,237,229,0.09)"}
                />
              );
            })}

          {/* Daily average reference line */}
          {avgLineY !== null && (
            <g className="pointer-events-none">
              <line
                x1={padLeft}
                y1={avgLineY}
                x2={containerWidth - padRight}
                y2={avgLineY}
                stroke="rgba(167,139,250,0.42)"
                strokeWidth={1}
                strokeDasharray="4 4"
              />
              <text
                x={containerWidth - padRight - 2}
                y={avgLineY - 5}
                textAnchor="end"
                className="fill-violet-300/85 text-[9.5px] font-medium tabular-nums"
              >
                moy. {formatCompactEur(analytics.avgPerDay)}/j
              </text>
            </g>
          )}

          {/* Area Fill */}
          {areaPath && <path d={areaPath} fill="url(#apazRevArea)" />}

          {/* Smooth Revenue Curve with subtle glow */}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke="url(#apazRevLine)"
              strokeWidth={2.4}
              strokeLinecap="round"
              strokeLinejoin="round"
              filter="url(#apazLineGlow)"
            />
          )}

          {/* Dots on active sales days */}
          {points.map((pt, i) => {
            if (pt.val <= 0) return null;
            if (rangeDays > 30 && i !== bestIdx && hoveredIdx !== i) return null;
            const isPeak = i === bestIdx;
            if (isPeak && hoveredIdx !== i) return null;
            return (
              <circle
                key={analytics.buckets[i].key}
                cx={pt.x}
                cy={pt.y}
                r={hoveredIdx === i ? 4.5 : rangeDays <= 14 ? 3 : 2.2}
                fill={isPeak ? "#fbbf24" : "#060c18"}
                stroke={isPeak ? "#fde68a" : "#7dede5"}
                strokeWidth={hoveredIdx === i ? 2.5 : 1.75}
              />
            );
          })}

          {/* Highlighted peak marker */}
          {curveMode === "daily" && bestPoint && analytics.bestBucket && hoveredIdx === null && (
            <g className="pointer-events-none">
              <circle cx={bestPoint.x} cy={bestPoint.y} r={7.5} fill="rgba(251,191,36,0.18)" />
              <circle
                cx={bestPoint.x}
                cy={bestPoint.y}
                r={3.5}
                fill="#060c18"
                stroke="#fbbf24"
                strokeWidth={2}
              />
            </g>
          )}

          {/* Hover crosshair & active dot */}
          {activePoint && (
            <g className="pointer-events-none">
              <line
                x1={activePoint.x}
                y1={padTop}
                x2={activePoint.x}
                y2={padTop + plotH}
                stroke="rgba(125,237,229,0.28)"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
              <circle
                cx={activePoint.x}
                cy={activePoint.y}
                r={8}
                fill="rgba(125,237,229,0.16)"
              />
              <circle
                cx={activePoint.x}
                cy={activePoint.y}
                r={4}
                fill="#060c18"
                stroke="#7dede5"
                strokeWidth={2.2}
              />
            </g>
          )}

          {/* X Axis Labels */}
          {axisTickIndices.map((idx) => {
            const pt = points[idx];
            const b = analytics.buckets[idx];
            if (!pt || !b) return null;
            const anchor =
              idx === 0
                ? "start"
                : idx === analytics.buckets.length - 1
                  ? "end"
                  : "middle";
            return (
              <text
                key={b.key}
                x={pt.x}
                y={chartHeight - 8}
                textAnchor={anchor}
                className={`text-[10px] tabular-nums transition ${
                  hoveredIdx === idx ? "fill-[#c8f4ff] font-medium" : "fill-[#6e7e99]"
                }`}
              >
                {b.axisLabel}
              </text>
            );
          })}
        </svg>

        {/* Floating Tooltip */}
        {activePoint && activeBucket && (
          <div
            className="pointer-events-none absolute top-3 z-10 min-w-[164px] rounded-xl border border-white/15 bg-[#0a1324]/95 px-3 py-2.5 shadow-xl shadow-black/40 backdrop-blur-md"
            style={
              activePoint.x > containerWidth * 0.62
                ? { right: Math.max(12, containerWidth - activePoint.x + 12) }
                : { left: Math.max(12, activePoint.x + 12) }
            }
          >
            <div className="text-[11px] font-medium capitalize text-[#9ab0ce]">
              {activeBucket.fullLabel}
            </div>
            <div className="mt-1 flex items-baseline justify-between gap-3">
              <span className="text-sm font-semibold text-white tabular-nums">
                {formatPrice(activePoint.val)}
              </span>
              <span className="text-[10px] font-medium text-[#7dede5]">
                {curveMode === "cumulative" ? "cumulé" : metric === "net" ? "net" : "brut"}
              </span>
            </div>
            <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-[#8e9bb5] tabular-nums">
              <span>
                {activeBucket.count > 0
                  ? `${activeBucket.count} vente${activeBucket.count > 1 ? "s" : ""}`
                  : "Aucune vente"}
              </span>
              {hoverDeltaVsPrev !== null && (
                <span
                  className={`font-medium ${
                    hoverDeltaVsPrev >= 0 ? "text-emerald-300" : "text-rose-300"
                  }`}
                >
                  {hoverDeltaVsPrev >= 0 ? "+" : ""}
                  {hoverDeltaVsPrev.toFixed(0)}% vs veille
                </span>
              )}
            </div>
            {curveMode === "daily" && activeBucket.feesCents > 0 && (
              <div className="mt-1 border-t border-white/10 pt-1 text-[10px] text-[#7888a6] tabular-nums">
                Brut {formatPrice(activeBucket.grossCents)} · Frais -
                {formatPrice(activeBucket.feesCents)}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Breakdown Footer */}
      <div className="relative mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-2.5 border-t border-white/[0.07] pt-3.5 text-[11px] text-[#8e9bb5]">
        <div className="flex flex-wrap items-center gap-4">
          <div className="inline-flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#40baff] shadow-[0_0_8px_rgba(64,186,255,0.6)]" />
            <span>
              Stripe{" "}
              <strong className="font-semibold text-white tabular-nums">
                {formatPrice(analytics.stripeTotal)}
              </strong>
              {analytics.totalCurrent > 0 && (
                <span className="ml-1 text-[#6e7e99] tabular-nums">
                  ({stripeShare}% · {analytics.stripeCount})
                </span>
              )}
            </span>
          </div>
          <div className="inline-flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#34d399] shadow-[0_0_8px_rgba(52,211,153,0.6)]" />
            <span>
              PayPal{" "}
              <strong className="font-semibold text-white tabular-nums">
                {formatPrice(analytics.paypalTotal)}
              </strong>
              {analytics.totalCurrent > 0 && (
                <span className="ml-1 text-[#6e7e99] tabular-nums">
                  ({paypalShare}% · {analytics.paypalCount})
                </span>
              )}
            </span>
          </div>
          {analytics.totalCurrent > 0 && (
            <div className="hidden h-1.5 w-24 overflow-hidden rounded-full bg-white/[0.08] sm:flex">
              <div
                className="h-full bg-[#40baff] transition-all duration-500"
                style={{ width: `${stripeShare}%` }}
              />
              <div
                className="h-full bg-[#34d399] transition-all duration-500"
                style={{ width: `${paypalShare}%` }}
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 tabular-nums">
          {analytics.currentFees > 0 && (
            <span>
              Frais :{" "}
              <strong className="font-medium text-amber-200/90">
                -{formatPrice(analytics.currentFees)}
              </strong>
            </span>
          )}
          {analytics.refundCount > 0 && (
            <span>
              Remb. :{" "}
              <strong className="font-medium text-rose-300/90">
                {analytics.refundCount} (-{formatPrice(analytics.refundCents)})
              </strong>
            </span>
          )}
          {analytics.countOther > 0 && (
            <span>B2B / autre : {analytics.countOther}</span>
          )}
        </div>
      </div>
    </section>
  );
}

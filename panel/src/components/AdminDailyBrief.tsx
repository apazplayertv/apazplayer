"use client";

import { useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CreditCard,
  Globe2,
  KeyRound,
  ListVideo,
  Sparkles,
  Tv,
} from "lucide-react";
import { formatPrice } from "@/components/StatusBadge";
import { CountryFlag } from "@/components/CountryFlag";

export interface DailyBriefDevice {
  id: string;
  platform: string;
  app_version: string;
  country_code: string | null;
  city: string | null;
  handshake_count: number;
  playlists_count: number;
  local_sources_count: number;
  local_xtream_count: number;
  local_m3u_count: number;
  effective_status: string;
  days_remaining: number | null;
  last_seen_at: string;
  created_at: string;
}

export interface DailyBriefPayment {
  id: string;
  amount_cents: number;
  currency: string;
  kind: string;
  created_at: string;
  completed_at: string | null;
}

export interface DailyBriefVipLogin {
  id: string;
  action: string;
  device_id: string | null;
  code: string;
  mac: string | null;
  created_at: string;
}

interface AdminDailyBriefProps {
  devices: DailyBriefDevice[];
  payments: DailyBriefPayment[];
  vipLogins?: DailyBriefVipLogin[];
  pendingPaymentsCount: number;
  supportUnread: number;
  mailUnread: number;
  onAction: (action: {
    type:
      | "filter_24h"
      | "filter_7d"
      | "filter_playlist"
      | "filter_expiring"
      | "filter_country"
      | "filter_version"
      | "tab_payments"
      | "tab_support"
      | "tab_mail"
      | "tab_vip";
    value?: string;
  }) => void;
}

type BriefWindow = "today" | "24h" | "7d";

function countryCodeToFlag(code: string | null): string {
  if (!code || !/^[A-Z]{2}$/i.test(code)) return "🌍";
  return code
    .toUpperCase()
    .split("")
    .map((c) => String.fromCodePoint(127397 + c.charCodeAt(0)))
    .join("");
}

function getPlatformKey(d: { platform: string; app_version?: string | null }): string {
  return /vega/i.test(d.app_version || "") ? "vega_os" : d.platform || "unknown";
}

function formatPlatformShort(key: string): string {
  const labels: Record<string, string> = {
    windows: "Win",
    macos: "Mac",
    android: "And",
    android_tv: "ATV",
    ps5: "PS5",
    vega_os: "Vega",
    tizen: "Tizen",
    webos: "webOS",
    ios: "iOS",
  };
  return labels[key] || key.toUpperCase();
}

export function AdminDailyBrief({
  devices,
  payments,
  vipLogins = [],
  pendingPaymentsCount,
  supportUnread,
  mailUnread,
  onAction,
}: AdminDailyBriefProps) {
  const [windowMode, setWindowMode] = useState<BriefWindow>("today");
  const [collapsed, setCollapsed] = useState(false);

  const brief = useMemo(() => {
    const now = new Date();
    const nowMs = now.getTime();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const cutoffMs =
      windowMode === "today"
        ? startOfToday
        : windowMode === "24h"
          ? nowMs - 24 * 3_600_000
          : nowMs - 7 * 86_400_000;

    let newDevicesCount = 0;
    const newByPlat = new Map<string, number>();

    let activeCount = 0;
    let online1h = 0;
    let activeWithPlaylist = 0;
    let activeXtream = 0;
    let activeM3u = 0;
    let activePortal = 0;

    const countryCounts = new Map<string, number>();
    const versionCounts = new Map<string, number>();
    let expiringSoon = 0;

    for (const d of devices) {
      const createdMs = Date.parse(d.created_at || "");
      const lastSeenMs = Date.parse(d.last_seen_at || "");
      const hasSource = Math.max(d.playlists_count || 0, d.local_sources_count || 0) > 0;

      if (Number.isFinite(createdMs) && createdMs >= cutoffMs) {
        newDevicesCount++;
        const pk = getPlatformKey(d);
        newByPlat.set(pk, (newByPlat.get(pk) || 0) + 1);
      }

      if (Number.isFinite(lastSeenMs) && lastSeenMs >= cutoffMs) {
        activeCount++;
        if (nowMs - lastSeenMs <= 3_600_000) online1h++;
        if (hasSource) activeWithPlaylist++;
        if ((d.local_xtream_count || 0) > 0) activeXtream++;
        if ((d.local_m3u_count || 0) > 0) activeM3u++;
        if ((d.playlists_count || 0) > 0) activePortal++;
        if (d.country_code) {
          const cc = d.country_code.toUpperCase();
          countryCounts.set(cc, (countryCounts.get(cc) || 0) + 1);
        }
        if (d.app_version) {
          versionCounts.set(d.app_version, (versionCounts.get(d.app_version) || 0) + 1);
        }
      }

      if (
        (d.effective_status === "trial" || d.effective_status === "active_1y") &&
        typeof d.days_remaining === "number" &&
        d.days_remaining >= 0 &&
        d.days_remaining <= 3
      ) {
        expiringSoon++;
      }
    }

    let salesCount = 0;
    let salesCents = 0;
    for (const p of payments) {
      const ts = Date.parse(p.completed_at || p.created_at || "");
      if (Number.isFinite(ts) && ts >= cutoffMs) {
        salesCount++;
        salesCents += p.amount_cents || 0;
      }
    }

    const topNewPlats = Array.from(newByPlat.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3);
    const countries = Array.from(countryCounts.entries()).sort((a, b) => b[1] - a[1]);
    const versions = Array.from(versionCounts.entries())
      .sort((a, b) => b[0].localeCompare(a[0], undefined, { numeric: true }))
      .slice(0, 5);

    let vipLoginsCount = 0;
    const vipUniqueSet = new Set<string>();
    for (const v of vipLogins) {
      const ts = Date.parse(v.created_at || "");
      if (Number.isFinite(ts) && ts >= cutoffMs) {
        vipLoginsCount++;
        vipUniqueSet.add(v.device_id || v.mac || v.code || v.id);
      }
    }

    const alertsTotal = pendingPaymentsCount + supportUnread + mailUnread + expiringSoon;

    return {
      newDevicesCount,
      topNewPlats,
      activeCount,
      online1h,
      activeWithPlaylist,
      activeXtream,
      activeM3u,
      activePortal,
      salesCount,
      salesCents,
      vipLoginsCount,
      vipUniqueCount: vipUniqueSet.size,
      countries,
      versions,
      expiringSoon,
      alertsTotal,
    };
  }, [devices, payments, vipLogins, windowMode, pendingPaymentsCount, supportUnread, mailUnread]);

  const dateLabel = useMemo(
    () =>
      new Date().toLocaleDateString("fr-FR", {
        weekday: "short",
        day: "numeric",
        month: "short",
      }),
    []
  );

  return (
    <section
      className="admin-fade-up admin-surface-card relative overflow-hidden rounded-[28px] border border-white/[0.1] p-5 shadow-[0_24px_60px_-28px_rgba(0,0,0,0.85)] backdrop-blur-2xl"
      style={{ animationDelay: "130ms" }}
    >
      <div className="pointer-events-none absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent via-[var(--mint)]/50 to-transparent" />
      <div className="pointer-events-none absolute -right-16 -top-16 h-44 w-44 rounded-full bg-[var(--sky)]/14 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-16 -left-16 h-44 w-44 rounded-full bg-[var(--mint)]/10 blur-3xl" />
      {/* Header */}
      <div className="relative flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--mint)] opacity-70" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[var(--mint)] shadow-[0_0_10px_var(--mint)]" />
          </span>
          <h2 className="text-xs font-semibold tracking-wide text-white">
            Actualité du jour
          </h2>
          <span className="rounded-full border border-white/[0.07] bg-white/[0.05] px-2.5 py-0.5 text-[11px] capitalize text-[#9fb2cc]">
            {dateLabel}
          </span>
          {brief.online1h > 0 && (
            <span className="rounded-full border border-emerald-400/25 bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300 shadow-[0_0_14px_-5px_rgba(52,211,153,0.65)]">
              {brief.online1h} en ligne (&lt; 1 h)
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-full border border-white/[0.1] bg-black/35 p-0.5 text-[11px] shadow-inner">
            {(
              [
                { id: "today", label: "Aujourd'hui" },
                { id: "24h", label: "24 h" },
                { id: "7d", label: "7 jours" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setWindowMode(opt.id)}
                className={`rounded-full px-2.5 py-0.5 font-medium transition-all duration-200 ${
                  windowMode === opt.id
                    ? "bg-gradient-to-r from-[var(--sky)]/30 to-[var(--mint)]/25 text-white shadow-[0_0_12px_-3px_var(--nav-glow-2)]"
                    : "text-[#8e9bb5] hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            title={collapsed ? "Déplier le résumé" : "Réduire le résumé"}
            className="rounded-xl border border-white/[0.08] bg-white/[0.04] p-1.5 text-[#8e9bb5] transition hover:border-[var(--mint)]/35 hover:bg-white/[0.08] hover:text-white"
          >
            {collapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="relative mt-4 space-y-3.5">
          {/* 6 compact clickable daily tiles */}
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
            {/* Tile 1: New installs */}
            <button
              type="button"
              onClick={() =>
                onAction({ type: windowMode === "7d" ? "filter_7d" : "filter_24h" })
              }
              className="admin-glass-card group rounded-2xl border border-white/[0.08] bg-black/30 p-3.5 text-left hover:border-[var(--sky)]/40 hover:bg-[var(--sky)]/[0.06]"
            >
              <div className="flex items-center justify-between text-[11px] font-medium text-[#9fb2cc]">
                <span>Nouveaux appareils</span>
                <Tv className="h-3.5 w-3.5 text-[var(--sky)] transition-transform duration-200 group-hover:scale-110" />
              </div>
              <div className="mt-1.5 text-xl font-bold tracking-tight text-white tabular-nums">
                +{brief.newDevicesCount}
              </div>
              <div className="mt-0.5 truncate text-[10px] text-[#7c90ad]">
                {brief.topNewPlats.length > 0
                  ? brief.topNewPlats
                      .map(([k, n]) => `${n} ${formatPlatformShort(k)}`)
                      .join(" · ")
                  : "Aucune nouvelle MAC"}
              </div>
            </button>

            {/* Tile 2: Active devices */}
            <button
              type="button"
              onClick={() =>
                onAction({ type: windowMode === "7d" ? "filter_7d" : "filter_24h" })
              }
              className="admin-glass-card group rounded-2xl border border-white/[0.08] bg-black/30 p-3.5 text-left hover:border-[var(--mint)]/40 hover:bg-[var(--mint)]/[0.06]"
            >
              <div className="flex items-center justify-between text-[11px] font-medium text-[#9fb2cc]">
                <span>Appareils actifs</span>
                <Activity className="h-3.5 w-3.5 text-[var(--mint)] transition-transform duration-200 group-hover:scale-110" />
              </div>
              <div className="mt-1.5 text-xl font-bold tracking-tight text-white tabular-nums">
                {brief.activeCount}
              </div>
              <div className="mt-0.5 truncate text-[10px] text-[#7c90ad]">
                {brief.countries.length} pays différent{brief.countries.length > 1 ? "s" : ""}
              </div>
            </button>

            {/* Tile 3: Playlists active */}
            <button
              type="button"
              onClick={() => onAction({ type: "filter_playlist" })}
              className="admin-glass-card group rounded-2xl border border-white/[0.08] bg-black/30 p-3.5 text-left hover:border-emerald-400/40 hover:bg-emerald-500/[0.06]"
            >
              <div className="flex items-center justify-between text-[11px] font-medium text-[#9fb2cc]">
                <span>Avec playlist</span>
                <ListVideo className="h-3.5 w-3.5 text-emerald-400 transition-transform duration-200 group-hover:scale-110" />
              </div>
              <div className="mt-1.5 text-xl font-bold tracking-tight text-emerald-300 tabular-nums">
                {brief.activeWithPlaylist}
              </div>
              <div className="mt-0.5 truncate text-[10px] text-[#7c90ad]">
                {brief.activeWithPlaylist > 0
                  ? `${brief.activeXtream} Xtream · ${brief.activeM3u} M3U · ${brief.activePortal} Port.`
                  : "0 source active sur la période"}
              </div>
            </button>

            {/* Tile 4: Sales */}
            <button
              type="button"
              onClick={() => onAction({ type: "tab_payments" })}
              className={`admin-glass-card group rounded-2xl border p-3.5 text-left ${
                brief.salesCount > 0
                  ? "border-emerald-400/30 bg-emerald-500/[0.09] hover:border-emerald-400/55 hover:bg-emerald-500/[0.14]"
                  : "border-white/[0.08] bg-black/30 hover:border-emerald-400/35 hover:bg-emerald-500/[0.06]"
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-medium text-[#9fb2cc]">
                <span>Ventes</span>
                <CreditCard className="h-3.5 w-3.5 text-emerald-300 transition-transform duration-200 group-hover:scale-110" />
              </div>
              <div className="mt-1.5 text-xl font-bold tracking-tight text-emerald-300 tabular-nums">
                {formatPrice(brief.salesCents)}
              </div>
              <div className="mt-0.5 truncate text-[10px] text-[#8e9bb5]">
                {brief.salesCount > 0
                  ? `${brief.salesCount} paiement${brief.salesCount > 1 ? "s" : ""} validé${brief.salesCount > 1 ? "s" : ""}`
                  : "Aucune vente sur la période"}
              </div>
            </button>

            {/* Tile 5: VIP / Member space logins */}
            <button
              type="button"
              onClick={() => onAction({ type: "tab_vip" })}
              className={`admin-glass-card group rounded-2xl border p-3.5 text-left ${
                brief.vipLoginsCount > 0
                  ? "border-[var(--mint)]/25 bg-[var(--mint)]/[0.06] hover:border-[var(--mint)]/45 hover:bg-[var(--mint)]/[0.1]"
                  : "border-white/[0.08] bg-black/30 hover:border-[var(--mint)]/35 hover:bg-[var(--mint)]/[0.05]"
              }`}
            >
              <div className="flex items-center justify-between text-[11px] font-medium text-[#9fb2cc]">
                <span>Espace membre</span>
                <KeyRound className="h-3.5 w-3.5 text-[var(--mint)] transition-transform duration-200 group-hover:scale-110" />
              </div>
              <div className="mt-1.5 text-xl font-bold tracking-tight text-white tabular-nums">
                {brief.vipLoginsCount}
              </div>
              <div className="mt-0.5 truncate text-[10px] text-[#7c90ad]">
                {brief.vipUniqueCount > 0
                  ? `${brief.vipUniqueCount} membre${brief.vipUniqueCount > 1 ? "s" : ""} unique${brief.vipUniqueCount > 1 ? "s" : ""}`
                  : "Aucune connexion /vip"}
              </div>
            </button>

            {/* Tile 6: Alerts / Action needed */}
            <div className="admin-glass-card rounded-2xl border border-white/[0.08] bg-black/30 p-3.5 hover:border-amber-300/35">
              <div>
                <div className="flex items-center justify-between text-[11px] font-medium text-[#8e9bb5]">
                  <span>À surveiller</span>
                  {brief.alertsTotal > 0 ? (
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-300" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  )}
                </div>
                {brief.alertsTotal === 0 ? (
                  <div className="mt-2 text-xs font-semibold text-emerald-300">
                    ✓ Tout est calme
                  </div>
                ) : (
                  <div className="mt-1.5 flex flex-wrap gap-1 text-[10px]">
                    {pendingPaymentsCount > 0 && (
                      <button
                        type="button"
                        onClick={() => onAction({ type: "tab_payments" })}
                        className="rounded-md bg-amber-400/20 px-1.5 py-0.5 font-bold text-amber-200 hover:bg-amber-400/30"
                      >
                        {pendingPaymentsCount} PayPal.Me
                      </button>
                    )}
                    {supportUnread > 0 && (
                      <button
                        type="button"
                        onClick={() => onAction({ type: "tab_support" })}
                        className="rounded-md bg-[#7dede5]/20 px-1.5 py-0.5 font-bold text-[#7dede5] hover:bg-[#7dede5]/30"
                      >
                        {supportUnread} ticket{supportUnread > 1 ? "s" : ""}
                      </button>
                    )}
                    {mailUnread > 0 && (
                      <button
                        type="button"
                        onClick={() => onAction({ type: "tab_mail" })}
                        className="rounded-md bg-[#40baff]/20 px-1.5 py-0.5 font-bold text-[#c8f4ff] hover:bg-[#40baff]/30"
                      >
                        {mailUnread} mail{mailUnread > 1 ? "s" : ""}
                      </button>
                    )}
                    {brief.expiringSoon > 0 && (
                      <button
                        type="button"
                        onClick={() => onAction({ type: "filter_expiring" })}
                        className="rounded-md bg-rose-500/20 px-1.5 py-0.5 font-bold text-rose-200 hover:bg-rose-500/30"
                      >
                        {brief.expiringSoon} expire ≤ 3j
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Bottom strip: Active countries + Active versions */}
          {(brief.countries.length > 0 || brief.versions.length > 0) && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/5 pt-3 text-[11px]">
              {brief.countries.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 font-semibold text-[#8e9bb5]">
                    <Globe2 className="h-3.5 w-3.5 text-[var(--mint)]" />
                    Pays ({brief.countries.length}) :
                  </span>
                  {brief.countries.slice(0, 12).map(([cc, count]) => (
                    <button
                      key={cc}
                      type="button"
                      onClick={() => onAction({ type: "filter_country", value: cc })}
                      className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-semibold text-[#c5d9e8] transition hover:border-[var(--mint)]/50 hover:text-white"
                    >
                      <CountryFlag code={cc} width={15} />
                      <span>{cc}</span>
                      <span className="text-[var(--mint)]">{count}</span>
                    </button>
                  ))}
                  {brief.countries.length > 12 && (
                    <span className="text-[10px] text-[#8e9bb5]">
                      +{brief.countries.length - 12} autres
                    </span>
                  )}
                </div>
              )}

              {brief.versions.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-semibold text-[#8e9bb5]">Versions :</span>
                  {brief.versions.map(([ver, count]) => (
                    <button
                      key={ver}
                      type="button"
                      onClick={() => onAction({ type: "filter_version", value: ver })}
                      className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-semibold text-[var(--mint)] transition hover:border-[var(--mint)]/50 hover:bg-white/10"
                    >
                      v{ver} <span className="text-[#8e9bb5]">({count})</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

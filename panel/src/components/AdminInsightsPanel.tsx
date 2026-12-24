"use client";

import { useMemo, useState } from "react";
import { Activity, BarChart3, Flame, Sparkles, TrendingUp, Zap } from "lucide-react";
import { CountryFlag } from "@/components/CountryFlag";

export interface InsightsDevice {
  id: string;
  mac_address: string;
  platform: string;
  app_version: string;
  country_code: string | null;
  city: string | null;
  device_model: string | null;
  handshake_count: number;
  playlists_count: number;
  local_sources_count: number;
  local_xtream_count: number;
  local_m3u_count: number;
  effective_status: string;
  last_seen_at: string;
  created_at: string;
}

interface AdminInsightsPanelProps {
  devices: InsightsDevice[];
  onQuickFilter: (action: {
    type: "all" | "engaged" | "with_playlist" | "paid" | "platform" | "mac";
    value?: string;
  }) => void;
}

function getPlatformKey(d: { platform: string; app_version?: string | null }): string {
  return /vega/i.test(d.app_version || "") ? "vega_os" : d.platform || "unknown";
}

function formatPlatformLabel(key: string): string {
  const labels: Record<string, string> = {
    windows: "Windows",
    macos: "macOS",
    android: "Android",
    android_tv: "Android TV",
    ps5: "PS5",
    vega_os: "Vega OS",
    tizen: "Tizen",
    webos: "webOS",
    ios: "iOS",
    unknown: "Autre",
  };
  return labels[key] || key.toUpperCase();
}

function countryCodeToFlag(code: string | null): string {
  if (!code || !/^[A-Z]{2}$/i.test(code)) return "🌍";
  return code
    .toUpperCase()
    .split("")
    .map((c) => String.fromCodePoint(127397 + c.charCodeAt(0)))
    .join("");
}

function formatRelativeShort(iso: string): string {
  const diffMin = Math.floor((Date.now() - Date.parse(iso)) / 60_000);
  if (!Number.isFinite(diffMin)) return "—";
  if (diffMin < 2) return "À l'instant";
  if (diffMin < 60) return `${diffMin} min`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `${diffH} h`;
  return `${Math.floor(diffH / 24)} j`;
}

function pct(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 1000) / 10;
}

function dayKeyLocal(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function AdminInsightsPanel({ devices, onQuickFilter }: AdminInsightsPanelProps) {
  const [hoveredDayIdx, setHoveredDayIdx] = useState<number | null>(null);

  const stats = useMemo(() => {
    const now = Date.now();
    const total = devices.length;
    let engaged = 0;
    let withPlaylist = 0;
    let paid = 0;
    let paidWithPlaylist = 0;
    let active1h = 0;
    let active24h = 0;
    let active7d = 0;
    let new7d = 0;
    let xtreamDevices = 0;
    let m3uDevices = 0;
    let portalDevices = 0;

    const byPlat = new Map<
      string,
      { total: number; playlist: number; paid: number; active24h: number }
    >();

    // Prepare 14-day buckets (oldest -> today)
    const days: Array<{ key: string; label: string; active: number; created: number }> = [];
    const dayIndex = new Map<string, number>();
    for (let i = 13; i >= 0; i--) {
      const dt = new Date(now - i * 86_400_000);
      const key = dayKeyLocal(dt);
      const label = dt.toLocaleDateString("fr-FR", { day: "2-digit", month: "short" });
      dayIndex.set(key, days.length);
      days.push({ key, label, active: 0, created: 0 });
    }

    for (const d of devices) {
      const hasSrc = Math.max(d.playlists_count || 0, d.local_sources_count || 0) > 0;
      const isPaid = d.effective_status === "active_1y" || d.effective_status === "active_lifetime";
      const opens = d.handshake_count || 1;

      if (opens >= 2) engaged++;
      if (hasSrc) {
        withPlaylist++;
        if (isPaid) paidWithPlaylist++;
      }
      if (isPaid) paid++;
      if ((d.local_xtream_count || 0) > 0) xtreamDevices++;
      if ((d.local_m3u_count || 0) > 0) m3uDevices++;
      if ((d.playlists_count || 0) > 0) portalDevices++;

      const lastMs = Date.parse(d.last_seen_at || "");
      const createdMs = Date.parse(d.created_at || "");
      const ageH = Number.isFinite(lastMs) ? (now - lastMs) / 3_600_000 : Infinity;
      const createdAgeD = Number.isFinite(createdMs) ? (now - createdMs) / 86_400_000 : Infinity;

      if (ageH <= 1) active1h++;
      if (ageH <= 24) active24h++;
      if (ageH <= 24 * 7) active7d++;
      if (createdAgeD <= 7) new7d++;

      if (Number.isFinite(lastMs)) {
        const idx = dayIndex.get(dayKeyLocal(new Date(lastMs)));
        if (idx !== undefined) days[idx].active++;
      }
      if (Number.isFinite(createdMs)) {
        const idx = dayIndex.get(dayKeyLocal(new Date(createdMs)));
        if (idx !== undefined) days[idx].created++;
      }

      const pKey = getPlatformKey(d);
      const pRow = byPlat.get(pKey) || { total: 0, playlist: 0, paid: 0, active24h: 0 };
      pRow.total++;
      if (hasSrc) pRow.playlist++;
      if (isPaid) pRow.paid++;
      if (ageH <= 24) pRow.active24h++;
      byPlat.set(pKey, pRow);
    }

    const platforms = Array.from(byPlat.entries())
      .map(([key, v]) => ({ key, label: formatPlatformLabel(key), ...v }))
      .sort((a, b) => b.total - a.total);

    const recentFeed = [...devices]
      .sort((a, b) => (Date.parse(b.last_seen_at || "") || 0) - (Date.parse(a.last_seen_at || "") || 0))
      .slice(0, 5);

    const maxDayVal = Math.max(1, ...days.map((d) => Math.max(d.active, d.created)));

    return {
      total,
      engaged,
      withPlaylist,
      paid,
      paidWithPlaylist,
      playlistToPaidRate: pct(paidWithPlaylist, withPlaylist),
      active1h,
      active24h,
      active7d,
      new7d,
      xtreamDevices,
      m3uDevices,
      portalDevices,
      platforms,
      days,
      maxDayVal,
      recentFeed,
    };
  }, [devices]);

  const funnelSteps = [
    {
      id: "all" as const,
      label: "Installés",
      count: stats.total,
      rate: 100,
      barClass: "from-[#40baff]/70 to-[#40baff]",
      textClass: "text-[#c5d9e8]",
    },
    {
      id: "engaged" as const,
      label: "Engagés (≥ 2 ouv.)",
      count: stats.engaged,
      rate: pct(stats.engaged, stats.total),
      barClass: "from-[#40baff] to-[#7dede5]",
      textClass: "text-[#7dede5]",
    },
    {
      id: "with_playlist" as const,
      label: "Playlist intégrée",
      count: stats.withPlaylist,
      rate: pct(stats.withPlaylist, stats.total),
      barClass: "from-[#7dede5] to-teal-300",
      textClass: "text-[#7dede5]",
    },
    {
      id: "paid" as const,
      label: "Clients payants",
      count: stats.paid,
      rate: pct(stats.paid, stats.total),
      barClass: "from-emerald-400 to-emerald-300",
      textClass: "text-emerald-300",
    },
  ];

  const hoveredDay = hoveredDayIdx !== null ? stats.days[hoveredDayIdx] : null;

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      {/* CARD 1: Conversion Funnel */}
      <div className="glass-card flex flex-col justify-between rounded-3xl border border-white/10 p-5 lg:col-span-4">
        <div>
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-white">
              <TrendingUp className="h-4 w-4 text-emerald-400" />
              <span>Entonnoir de conversion</span>
            </div>
            <span className="text-[10px] text-[#8e9bb5]">Cliquer pour filtrer</span>
          </div>

          <div className="mt-4 space-y-3">
            {funnelSteps.map((step) => (
              <button
                key={step.id}
                type="button"
                onClick={() => onQuickFilter({ type: step.id })}
                className="group block w-full text-left"
              >
                <div className="mb-1 flex items-center justify-between text-[11px]">
                  <span className="font-medium text-[#c5d9e8] transition group-hover:text-white">
                    {step.label}
                  </span>
                  <span className="tabular-nums">
                    <strong className="text-white">{step.count}</strong>{" "}
                    <span className={step.textClass}>({step.rate}%)</span>
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${step.barClass} transition-all duration-500 group-hover:brightness-125`}
                    style={{ width: `${Math.max(step.count > 0 ? 4 : 0, step.rate)}%` }}
                  />
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Killer insight footer */}
        <div className="mt-4 space-y-2 border-t border-white/10 pt-3">
          <div className="flex items-center justify-between rounded-xl border border-emerald-400/20 bg-emerald-500/[0.07] px-3 py-2 text-[11px]">
            <span className="inline-flex items-center gap-1.5 text-emerald-200">
              <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
              Conversion avec playlist
            </span>
            <strong className="text-sm font-extrabold text-emerald-300">
              {stats.playlistToPaidRate}%
            </strong>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[10px] text-[#8e9bb5]">
            <span>Sources :</span>
            <span className="rounded bg-white/5 px-1.5 py-0.5 text-[#c5d9e8]">
              Xtream : <strong className="text-white">{stats.xtreamDevices}</strong>
            </span>
            <span className="rounded bg-white/5 px-1.5 py-0.5 text-[#c5d9e8]">
              M3U : <strong className="text-white">{stats.m3uDevices}</strong>
            </span>
            <span className="rounded bg-white/5 px-1.5 py-0.5 text-[#c5d9e8]">
              Portail : <strong className="text-white">{stats.portalDevices}</strong>
            </span>
          </div>
        </div>
      </div>

      {/* CARD 2: Conversion by Platform */}
      <div className="glass-card flex flex-col justify-between rounded-3xl border border-white/10 p-5 lg:col-span-4">
        <div>
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-white">
              <BarChart3 className="h-4 w-4 text-[#40baff]" />
              <span>Performance par matériel</span>
            </div>
            <div className="flex items-center gap-2 text-[10px] text-[#8e9bb5]">
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-[#7dede5]" /> Playlist
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Payant
              </span>
            </div>
          </div>

          <div className="mt-4 space-y-2.5">
            {stats.platforms.slice(0, 6).map((p) => {
              const plRate = pct(p.playlist, p.total);
              const paidRate = pct(p.paid, p.total);
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => onQuickFilter({ type: "platform", value: p.key })}
                  className="group block w-full rounded-xl border border-white/[0.04] bg-white/[0.02] px-3 py-2 text-left transition hover:border-[#40baff]/35 hover:bg-white/[0.05]"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white">{p.label}</span>
                      <span className="rounded-full bg-white/5 px-1.5 py-0.2 text-[10px] text-[#8e9bb5]">
                        {p.total}
                      </span>
                    </div>
                    <div className="flex items-center gap-2.5 tabular-nums text-[10px]">
                      <span className="text-[#7dede5]">{plRate}% pl.</span>
                      <span className="font-semibold text-emerald-300">{paidRate}% pay.</span>
                    </div>
                  </div>
                  <div className="mt-1.5 flex h-1.5 w-full gap-0.5 overflow-hidden rounded-full bg-white/[0.06]">
                    <div
                      className="h-full rounded-full bg-emerald-400 transition-all duration-500"
                      style={{ width: `${paidRate}%` }}
                    />
                    <div
                      className="h-full rounded-full bg-[#7dede5]/80 transition-all duration-500"
                      style={{ width: `${Math.max(0, plRate - paidRate)}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* CARD 3: 14-day Activity + Live Feed */}
      <div className="glass-card flex flex-col justify-between rounded-3xl border border-white/10 p-5 lg:col-span-4">
        <div>
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-white">
              <Activity className="h-4 w-4 text-[#7dede5]" />
              <span>Suivi d&apos;activité</span>
            </div>
            <span className="text-[10px] text-[#8e9bb5]">14 derniers jours</span>
          </div>

          {/* 4 live micro-KPIs */}
          <div className="mt-3 grid grid-cols-4 gap-1.5">
            <div className="rounded-xl border border-[#7dede5]/25 bg-[#7dede5]/[0.07] px-2 py-1.5 text-center">
              <div className="flex items-center justify-center gap-1 text-sm font-extrabold text-[#7dede5]">
                <Zap className="h-3 w-3" />
                {stats.active1h}
              </div>
              <div className="text-[9px] text-[#8e9bb5]">&lt; 1 h</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.03] px-2 py-1.5 text-center">
              <div className="text-sm font-extrabold text-white">{stats.active24h}</div>
              <div className="text-[9px] text-[#8e9bb5]">24 h</div>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.03] px-2 py-1.5 text-center">
              <div className="text-sm font-extrabold text-white">{stats.active7d}</div>
              <div className="text-[9px] text-[#8e9bb5]">7 j</div>
            </div>
            <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/[0.06] px-2 py-1.5 text-center">
              <div className="text-sm font-extrabold text-emerald-300">+{stats.new7d}</div>
              <div className="text-[9px] text-[#8e9bb5]">Nouv. 7j</div>
            </div>
          </div>

          {/* 14-day mini bar chart */}
          <div className="mt-3 rounded-2xl border border-white/[0.06] bg-[#040d1c]/60 px-3 pb-2 pt-2.5">
            <div className="mb-1.5 flex items-center justify-between text-[10px]">
              {hoveredDay ? (
                <span className="font-semibold text-white">
                  {hoveredDay.label} ·{" "}
                  <span className="text-[#7dede5]">{hoveredDay.active} actifs</span> ·{" "}
                  <span className="text-emerald-300">+{hoveredDay.created} nouv.</span>
                </span>
              ) : (
                <span className="text-[#8e9bb5]">Survoler un jour pour le détail</span>
              )}
            </div>
            <div className="flex h-16 items-end gap-1" onMouseLeave={() => setHoveredDayIdx(null)}>
              {stats.days.map((day, idx) => {
                const activeH = Math.round((day.active / stats.maxDayVal) * 100);
                const createdH = Math.round((day.created / stats.maxDayVal) * 100);
                const isHov = hoveredDayIdx === idx;
                return (
                  <div
                    key={day.key}
                    onMouseEnter={() => setHoveredDayIdx(idx)}
                    className={`flex h-full flex-1 cursor-pointer items-end justify-center gap-[1px] rounded-t px-[1px] transition ${
                      isHov ? "bg-white/10" : ""
                    }`}
                  >
                    <div
                      className="w-1/2 rounded-t bg-gradient-to-t from-[#40baff]/50 to-[#7dede5] transition-all"
                      style={{ height: `${Math.max(day.active > 0 ? 12 : 4, activeH)}%`, opacity: day.active > 0 ? 1 : 0.2 }}
                    />
                    <div
                      className="w-1/2 rounded-t bg-emerald-400/85 transition-all"
                      style={{ height: `${Math.max(day.created > 0 ? 12 : 0, createdH)}%` }}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Compact Live Activity Feed */}
        <div className="mt-3 border-t border-white/10 pt-2.5">
          <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#8e9bb5]">
            <Flame className="h-3 w-3 text-[#7dede5]" />
            Derniers actifs
          </div>
          <div className="space-y-1">
            {stats.recentFeed.map((d) => {
              const hasSrc = Math.max(d.playlists_count || 0, d.local_sources_count || 0) > 0;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => onQuickFilter({ type: "mac", value: d.mac_address })}
                  className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1 text-left text-[11px] transition hover:bg-white/[0.06]"
                >
                  <div className="flex min-w-0 items-center gap-1.5">
                    <CountryFlag code={d.country_code} width={16} />
                    <span className="truncate font-semibold text-white">
                      {formatPlatformLabel(getPlatformKey(d))}
                    </span>
                    <span className="truncate text-[10px] text-[#8e9bb5]">
                      {d.city || d.country_code || d.mac_address.slice(0, 8)}
                    </span>
                    {hasSrc && (
                      <span className="shrink-0 rounded bg-[#7dede5]/15 px-1 text-[9px] font-bold text-[#7dede5]">
                        PL
                      </span>
                    )}
                  </div>
                  <span className="shrink-0 tabular-nums text-[10px] text-[#8e9bb5]">
                    {formatRelativeShort(d.last_seen_at)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

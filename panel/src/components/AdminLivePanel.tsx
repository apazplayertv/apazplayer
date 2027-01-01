"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  ChevronRight,
  Clock,
  Crown,
  Film,
  Globe2,
  ListVideo,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Search,
  Sparkles,
  Tv,
  Users,
  Wifi,
} from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import { CountryFlag } from "@/components/CountryFlag";

interface LiveDeviceEntry {
  id: string;
  mac_address: string;
  member_code: string;
  contact_name: string | null;
  contact_email: string | null;
  platform: string;
  platform_key: string;
  app_version: string;
  device_model: string | null;
  country_code: string | null;
  city: string | null;
  effective_status: string;
  vip_pass_short: string | null;
  playlists_count: number;
  local_sources_count: number;
  local_xtream_count: number;
  local_m3u_count: number;
  has_playlist: boolean;
  live_state: "idle" | "browsing" | "playing_live" | "playing_vod" | "playing_series" | null;
  is_playing: boolean;
  active_source_type: "xtream" | "m3u" | "portal" | null;
  inferred_source_type: "xtream" | "m3u" | "portal" | null;
  active_playlist_id?: string | null;
  active_playlist_name?: string | null;
  online_via: "heartbeat" | "handshake";
  last_active_at: string;
  seconds_ago: number;
  session_duration_sec: number | null;
  handshake_count: number;
  is_review_bot: boolean;
  review_bot_vendor: string | null;
}

interface LiveApiResponse {
  server_time: string;
  window_minutes: number;
  heartbeat_enabled: boolean;
  summary: {
    live_now: number;
    playing_now: number;
    with_playlist_now: number;
    heartbeat_clients: number;
    online_5m: number;
    online_15m: number;
    online_1h: number;
    online_24h: number;
    bots_filtered: number;
    peak_24h_count?: number;
    peak_24h_label?: string;
  };
  hourly_24h?: Array<{
    iso_hour: string;
    label: string;
    count: number;
    with_playlist: number;
  }>;
  by_platform: Record<string, number>;
  by_country: Record<string, number>;
  by_source: {
    xtream: number;
    m3u: number;
    portal: number;
    none: number;
  };
  by_state: Record<string, number>;
  devices: LiveDeviceEntry[];
}

interface AdminLivePanelProps {
  onSelectDevice: (deviceId: string) => void;
  onLiveCountChange?: (count: number) => void;
}

type WindowOption = 3 | 5 | 15 | 60;
type QuickFilter = "all" | "playing" | "playlist" | "paid";

const WINDOW_OPTIONS: Array<{ value: WindowOption; label: string }> = [
  { value: 3, label: "3 min" },
  { value: 5, label: "5 min" },
  { value: 15, label: "15 min" },
  { value: 60, label: "1 h" },
];

const PLATFORM_LABELS: Record<string, string> = {
  windows: "Windows",
  macos: "macOS",
  android: "Android",
  android_tv: "Android TV",
  ps5: "PS5",
  vega_os: "Vega OS",
  tizen: "Samsung Tizen",
  webos: "LG webOS",
  ios: "iOS",
  unknown: "Autre",
};

const SOURCE_LABELS: Record<"xtream" | "m3u" | "portal" | "none", { label: string; color: string; pill: string }> = {
  xtream: {
    label: "Xtream",
    color: "from-cyan-400 to-[#7dede5]",
    pill: "border-[#7dede5]/35 bg-[#7dede5]/12 text-[#b8fff9]",
  },
  m3u: {
    label: "M3U",
    color: "from-indigo-400 to-sky-400",
    pill: "border-sky-400/35 bg-sky-400/12 text-sky-200",
  },
  portal: {
    label: "Portail",
    color: "from-emerald-400 to-teal-300",
    pill: "border-emerald-400/35 bg-emerald-400/12 text-emerald-200",
  },
  none: {
    label: "Sans source",
    color: "from-slate-500 to-slate-400",
    pill: "border-white/10 bg-white/[0.04] text-[#8e9bb5]",
  },
};

function countryCodeToFlag(code: string | null): string {
  if (!code || !/^[A-Z]{2}$/i.test(code)) return "🌍";
  return code
    .toUpperCase()
    .split("")
    .map((c) => String.fromCodePoint(127397 + c.charCodeAt(0)))
    .join("");
}

function formatAgo(sec: number): string {
  if (sec < 15) return "À l'instant";
  if (sec < 60) return `il y a ${sec} s`;
  const m = Math.floor(sec / 60);
  if (m < 60) return `il y a ${m} min`;
  const h = Math.floor(m / 60);
  return `il y a ${h} h`;
}

function formatDuration(sec: number | null): string | null {
  if (sec === null || sec < 30) return null;
  const m = Math.floor(sec / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem > 0 ? `${h}h${String(rem).padStart(2, "0")}` : `${h}h`;
}

function getStateMeta(d: LiveDeviceEntry): {
  label: string;
  dot: string;
  badge: string;
  icon: "live" | "vod" | "series" | "active";
} {
  if (d.live_state === "playing_live") {
    return {
      label: "TV en direct",
      dot: "bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.9)] animate-pulse",
      badge: "border-emerald-400/35 bg-emerald-500/15 text-emerald-200",
      icon: "live",
    };
  }
  if (d.live_state === "playing_vod") {
    const isPs5 = (d.platform || "").toLowerCase() === "ps5";
    return {
      label: isPs5 ? "Film / Série" : "Film",
      dot: "bg-cyan-400 shadow-[0_0_10px_rgba(34,211,238,0.85)] animate-pulse",
      badge: "border-cyan-400/35 bg-cyan-500/15 text-cyan-200",
      icon: "vod",
    };
  }
  if (d.live_state === "playing_series") {
    return {
      label: "Série",
      dot: "bg-violet-400 shadow-[0_0_10px_rgba(167,139,250,0.85)] animate-pulse",
      badge: "border-violet-400/35 bg-violet-500/15 text-violet-200",
      icon: "series",
    };
  }
  if (d.live_state === "browsing") {
    return {
      label: "Navigation",
      dot: "bg-[#7dede5]",
      badge: "border-[#7dede5]/30 bg-[#7dede5]/10 text-[#b8fff9]",
      icon: "active",
    };
  }
  return {
    label: d.seconds_ago <= 180 ? "Connecté" : "Actif",
    dot: d.seconds_ago <= 180 ? "bg-emerald-400 animate-pulse" : "bg-[#7dede5]/80",
    badge:
      d.seconds_ago <= 180
        ? "border-emerald-400/30 bg-emerald-500/12 text-emerald-200"
        : "border-white/15 bg-white/[0.05] text-[#c5d9e8]",
    icon: "active",
  };
}

export function AdminLivePanel({
  onSelectDevice,
  onLiveCountChange,
}: AdminLivePanelProps) {
  const [windowMin, setWindowMin] = useState<WindowOption>(15);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [includeBots, setIncludeBots] = useState(false);
  const [data, setData] = useState<LiveApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number>(Date.now());
  const [tickSec, setTickSec] = useState(0);

  const [quickFilter, setQuickFilter] = useState<QuickFilter>("all");
  const [platformFilter, setPlatformFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [hoveredHourIdx, setHoveredHourIdx] = useState<number | null>(null);

  const fetchLive = useCallback(
    async (silent = false) => {
      if (silent) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await fetch(
          `/api/admin/live?window=${windowMin}&include_bots=${includeBots ? "1" : "0"}`,
          { cache: "no-store" }
        );
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError(json.error || "Impossible de charger la vue en direct.");
          return;
        }
        setError(null);
        setData(json as LiveApiResponse);
        setLastUpdatedAt(Date.now());
        setTickSec(0);
        if (onLiveCountChange && typeof json?.summary?.live_now === "number") {
          onLiveCountChange(json.summary.live_now);
        }
      } catch {
        setError("Erreur réseau lors de la mise à jour en direct.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [windowMin, includeBots, onLiveCountChange]
  );

  useEffect(() => {
    void fetchLive(false);
  }, [fetchLive]);

  useEffect(() => {
    if (!autoRefresh) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void fetchLive(true);
      }
    }, 60_000);
    const onVis = () => {
      if (document.visibilityState === "visible") void fetchLive(true);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [autoRefresh, fetchLive]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setTickSec(Math.floor((Date.now() - lastUpdatedAt) / 1000));
    }, 1000);
    return () => window.clearInterval(id);
  }, [lastUpdatedAt]);

  const filteredDevices = useMemo(() => {
    const list = data?.devices || [];
    const q = searchQuery.trim().toLowerCase();
    return list.filter((d) => {
      if (quickFilter === "playing" && !d.is_playing) return false;
      if (quickFilter === "playlist" && !d.has_playlist) return false;
      if (
        quickFilter === "paid" &&
        !d.vip_pass_short &&
        d.effective_status !== "active_1y" &&
        d.effective_status !== "active_lifetime"
      ) {
        return false;
      }
      if (platformFilter !== "all" && d.platform_key !== platformFilter) return false;
      if (q) {
        const hay = [
          d.mac_address,
          d.member_code,
          d.contact_name,
          d.contact_email,
          d.city,
          d.country_code,
          d.device_model,
          d.platform_key,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data?.devices, quickFilter, platformFilter, searchQuery]);

  const platformRows = useMemo(() => {
    const entries = Object.entries(data?.by_platform || {}).sort((a, b) => b[1] - a[1]);
    const total = Math.max(1, data?.summary.live_now || 0);
    return entries.map(([key, count]) => ({
      key,
      label: PLATFORM_LABELS[key] || key.toUpperCase(),
      count,
      pct: Math.round((count / total) * 100),
    }));
  }, [data?.by_platform, data?.summary.live_now]);

  const countryRows = useMemo(() => {
    const entries = Object.entries(data?.by_country || {})
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
    const total = Math.max(1, data?.summary.live_now || 0);
    return entries.map(([code, count]) => ({
      code,
      flag: code === "XX" ? "🌍" : countryCodeToFlag(code),
      label: code === "XX" ? "Inconnu" : code,
      count,
      pct: Math.round((count / total) * 100),
    }));
  }, [data?.by_country, data?.summary.live_now]);

  const sourceRows = useMemo(() => {
    const src = data?.by_source || { xtream: 0, m3u: 0, portal: 0, none: 0 };
    const total = Math.max(1, data?.summary.live_now || 0);
    return (["xtream", "m3u", "portal", "none"] as const).map((key) => ({
      key,
      ...SOURCE_LABELS[key],
      count: src[key] || 0,
      pct: Math.round(((src[key] || 0) / total) * 100),
    }));
  }, [data?.by_source, data?.summary.live_now]);

  const summary = data?.summary;
  const hourly24h = data?.hourly_24h || [];
  const maxHourly = Math.max(1, ...hourly24h.map((h) => h.count));
  const hoveredHour = hoveredHourIdx !== null ? hourly24h[hoveredHourIdx] || null : null;

  return (
    <div className="space-y-5">
      {/* HERO LIVE BANNER */}
      <section className="glass-card relative overflow-hidden rounded-3xl border border-emerald-400/20 p-5 sm:p-7">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-emerald-400/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-[#7dede5]/10 blur-3xl" />

        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          {/* Giant Live Counter */}
          <div className="flex items-center gap-5">
            <div className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-3xl border border-emerald-400/35 bg-emerald-500/12 shadow-[0_0_40px_rgba(52,211,153,0.2)] sm:h-24 sm:w-24">
              <span className="absolute right-2.5 top-2.5 flex h-3 w-3">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-3 w-3 rounded-full bg-emerald-400" />
              </span>
              <span className="text-3xl font-extrabold tracking-tight text-white tabular-nums sm:text-4xl">
                {loading && !data ? "—" : summary?.live_now ?? 0}
              </span>
            </div>

            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-200">
                <Radio className="h-3.5 w-3.5 animate-pulse" />
                <span>Audience en direct · ApazPlayer</span>
              </div>
              <p className="mt-2.5 text-xs text-[#8e9bb5]">
                {summary ? (
                  <>
                    <span className="font-semibold text-[#7dede5]">
                      {summary.with_playlist_now}
                    </span>{" "}
                    avec playlist
                    {summary.playing_now > 0 && (
                      <>
                        {" "}
                        ·{" "}
                        <span className="font-semibold text-emerald-300">
                          {summary.playing_now}
                        </span>{" "}
                        en lecture active
                      </>
                    )}
                    {summary.bots_filtered > 0 && (
                      <> · {summary.bots_filtered} bot(s) filtré(s)</>
                    )}
                    {" · "}
                    Mis à jour {tickSec < 2 ? "à l'instant" : `il y a ${tickSec} s`}
                  </>
                ) : (
                  "Analyse des sessions actives…"
                )}
              </p>
            </div>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-full border border-white/10 bg-black/30 p-1">
              {WINDOW_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setWindowMin(opt.value)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    windowMin === opt.value
                      ? "bg-[#7dede5] text-[#02101f] shadow-[0_0_14px_rgba(125,237,229,0.4)]"
                      : "text-[#8e9bb5] hover:text-white"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setAutoRefresh((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-2 text-xs font-medium transition ${
                autoRefresh
                  ? "border-emerald-400/30 bg-emerald-500/12 text-emerald-200 hover:bg-emerald-500/20"
                  : "border-white/10 bg-white/[0.04] text-[#8e9bb5] hover:text-white"
              }`}
              title="Rafraîchissement automatique toutes les 15 secondes"
            >
              {autoRefresh ? (
                <Pause className="h-3.5 w-3.5" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              <span>{autoRefresh ? "Live 15 s" : "En pause"}</span>
            </button>

            <button
              type="button"
              onClick={() => void fetchLive(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-3 py-2 text-xs font-medium text-white transition hover:bg-white/10 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
              <span>Actualiser</span>
            </button>
          </div>
        </div>

        {/* Mini Horizon KPI Strip */}
        <div className="relative mt-5 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[
            { label: "Actifs < 5 min", value: summary?.online_5m ?? 0, accent: "text-emerald-300" },
            { label: "Actifs < 15 min", value: summary?.online_15m ?? 0, accent: "text-[#7dede5]" },
            { label: "Actifs < 1 h", value: summary?.online_1h ?? 0, accent: "text-sky-300" },
            { label: "Actifs 24 h", value: summary?.online_24h ?? 0, accent: "text-white" },
            {
              label: "Sur une playlist",
              value: summary?.with_playlist_now ?? 0,
              accent: "text-amber-200",
            },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-2xl border border-white/[0.08] bg-black/25 px-4 py-3"
            >
              <p className="text-[11px] font-medium text-[#8e9bb5]">{item.label}</p>
              <p className={`mt-1 text-2xl font-bold tabular-nums ${item.accent}`}>
                {loading && !data ? "—" : item.value}
              </p>
            </div>
          ))}
        </div>

        {/* Heartbeat readiness notice */}
        {data && !data.heartbeat_enabled && (
          <div className="relative mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300/25 bg-amber-400/[0.06] px-4 py-2.5 text-xs text-amber-100">
            <div className="flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              <span>
                Mode compatibilité actif (basé sur <code className="rounded bg-black/30 px-1 py-0.5">last_seen_at</code>).
                Exécutez la migration{" "}
                <code className="rounded bg-black/30 px-1 py-0.5">026_device_live_heartbeat.sql</code>{" "}
                dans Supabase pour activer le suivi exact « en lecture » et la durée de session via{" "}
                <code className="rounded bg-black/30 px-1 py-0.5">/api/v1/device/heartbeat</code>.
              </span>
            </div>
          </div>
        )}

        {error && (
          <div className="relative mt-4 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
            {error}
          </div>
        )}
      </section>

      {/* 24H AUDIENCE CHART */}
      {hourly24h.length > 0 && (
        <section className="glass-card overflow-hidden rounded-3xl border border-white/10 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-white">
              <Activity className="h-4 w-4 text-emerald-400" />
              <span>Audience des dernières 24 heures</span>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-[#8e9bb5]">
              {hoveredHour ? (
                <span className="rounded-full border border-[#7dede5]/30 bg-[#7dede5]/10 px-2.5 py-0.5 font-semibold text-[#c8fff9] tabular-nums">
                  {hoveredHour.label} UTC : {hoveredHour.count} actif(s) · {hoveredHour.with_playlist} avec playlist
                </span>
              ) : (
                <span className="tabular-nums">
                  Pic 24 h :{" "}
                  <strong className="text-emerald-300">
                    {summary?.peak_24h_count ?? 0}
                  </strong>{" "}
                  à {summary?.peak_24h_label ?? "—"} UTC
                </span>
              )}
            </div>
          </div>

          <div
            className="mt-4 flex h-28 w-full items-end gap-[2px] sm:gap-1"
            onMouseLeave={() => setHoveredHourIdx(null)}
          >
            {hourly24h.map((bucket, idx) => {
              const heightPct = bucket.count > 0 ? Math.max(8, Math.round((bucket.count / maxHourly) * 100)) : 3;
              const playlistPct =
                bucket.count > 0 ? Math.round((bucket.with_playlist / bucket.count) * 100) : 0;
              const isHovered = hoveredHourIdx === idx;
              const isCurrent = idx === hourly24h.length - 1;
              const showLabel = idx % 4 === 0 || isCurrent;
              return (
                <button
                  key={bucket.iso_hour}
                  type="button"
                  onMouseEnter={() => setHoveredHourIdx(idx)}
                  onFocus={() => setHoveredHourIdx(idx)}
                  title={`${bucket.label} UTC — ${bucket.count} actif(s), ${bucket.with_playlist} avec playlist`}
                  className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5 outline-none"
                >
                  <div className="relative flex w-full flex-1 items-end justify-center">
                    <div
                      className={`relative w-full overflow-hidden rounded-t-md transition-all duration-300 ${
                        bucket.count === 0
                          ? "bg-white/[0.06]"
                          : isHovered || isCurrent
                          ? "bg-gradient-to-t from-emerald-500/70 to-[#7dede5] shadow-[0_0_14px_rgba(125,237,229,0.45)]"
                          : "bg-gradient-to-t from-sky-500/45 to-[#7dede5]/75 group-hover:to-[#7dede5]"
                      }`}
                      style={{ height: `${heightPct}%` }}
                    >
                      {bucket.count > 0 && playlistPct > 0 && (
                        <div
                          className="absolute inset-x-0 bottom-0 bg-emerald-400/55"
                          style={{ height: `${playlistPct}%` }}
                        />
                      )}
                    </div>
                  </div>
                  <span
                    className={`h-3 whitespace-nowrap text-[9px] leading-none tabular-nums ${
                      showLabel
                        ? isCurrent
                          ? "font-bold text-emerald-300"
                          : "text-[#7e8ea8]"
                        : "text-transparent"
                    }`}
                  >
                    {showLabel ? bucket.label : ""}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex items-center justify-end gap-4 text-[10px] text-[#8e9bb5]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm bg-[#7dede5]/75" />
              Appareils actifs
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-sm bg-emerald-400/70" />
              Avec playlist
            </span>
          </div>
        </section>
      )}

      {/* BREAKDOWN CARDS */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Platforms */}
        <div className="glass-card rounded-3xl border border-white/10 p-5">
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-2 text-xs font-bold text-white">
              <Tv className="h-4 w-4 text-[#7dede5]" />
              <span>Plateformes en direct</span>
            </div>
            {platformFilter !== "all" && (
              <button
                type="button"
                onClick={() => setPlatformFilter("all")}
                className="text-[11px] font-medium text-[#7dede5] hover:underline"
              >
                Tout afficher
              </button>
            )}
          </div>
          <div className="mt-4 space-y-2.5">
            {platformRows.length === 0 ? (
              <p className="text-xs text-[#8e9bb5]">Aucune plateforme active.</p>
            ) : (
              platformRows.map((p) => {
                const selected = platformFilter === p.key;
                return (
                  <button
                    key={p.key}
                    type="button"
                    onClick={() => setPlatformFilter(selected ? "all" : p.key)}
                    className={`block w-full rounded-xl p-1.5 text-left transition ${
                      selected ? "bg-[#7dede5]/10 ring-1 ring-[#7dede5]/40" : "hover:bg-white/[0.04]"
                    }`}
                  >
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-medium text-white">{p.label}</span>
                      <span className="tabular-nums text-[#c5d9e8]">
                        {p.count} <span className="text-[#8e9bb5]">({p.pct}%)</span>
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#40baff] to-[#7dede5] transition-all duration-500"
                        style={{ width: `${Math.max(4, p.pct)}%` }}
                      />
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Sources */}
        <div className="glass-card rounded-3xl border border-white/10 p-5">
          <div className="inline-flex items-center gap-2 text-xs font-bold text-white">
            <ListVideo className="h-4 w-4 text-emerald-400" />
            <span>Playlists & Sources actives</span>
          </div>
          <div className="mt-4 space-y-3">
            {sourceRows.map((s) => (
              <div key={s.key}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-medium text-white">{s.label}</span>
                  <span className="tabular-nums text-[#c5d9e8]">
                    {s.count} <span className="text-[#8e9bb5]">({s.pct}%)</span>
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${s.color} transition-all duration-500`}
                    style={{ width: `${s.count > 0 ? Math.max(4, s.pct) : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Countries */}
        <div className="glass-card rounded-3xl border border-white/10 p-5">
          <div className="inline-flex items-center gap-2 text-xs font-bold text-white">
            <Globe2 className="h-4 w-4 text-sky-300" />
            <span>Pays connectés</span>
          </div>
          <div className="mt-4 space-y-2.5">
            {countryRows.length === 0 ? (
              <p className="text-xs text-[#8e9bb5]">Aucun pays détecté.</p>
            ) : (
              countryRows.map((c) => (
                <div key={c.code} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <CountryFlag code={c.code === "XX" ? null : c.code} width={18} />
                    <span className="font-medium text-white">{c.label}</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <div className="h-1.5 w-20 overflow-hidden rounded-full bg-white/[0.08]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-300"
                        style={{ width: `${Math.max(5, c.pct)}%` }}
                      />
                    </div>
                    <span className="w-6 text-right font-semibold tabular-nums text-[#c5d9e8]">
                      {c.count}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* LIVE USERS TABLE */}
      <section className="glass-card overflow-hidden rounded-3xl border border-white/10">
        <div className="flex flex-col gap-3 border-b border-white/[0.08] p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="mr-1 inline-flex items-center gap-2 text-sm font-bold text-white">
              <Users className="h-4 w-4 text-[#7dede5]" />
              <span>Utilisateurs en direct</span>
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#7dede5]">
                {filteredDevices.length}
              </span>
            </div>

            {(
              [
                { id: "all", label: "Tous" },
                { id: "playlist", label: "Avec playlist" },
                { id: "playing", label: "En lecture" },
                { id: "paid", label: "VIP / Payant" },
              ] as Array<{ id: QuickFilter; label: string }>
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setQuickFilter(f.id)}
                className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${
                  quickFilter === f.id
                    ? "border-[#7dede5]/45 bg-[#7dede5]/18 text-[#c8fff9]"
                    : "border-white/10 bg-white/[0.03] text-[#8e9bb5] hover:text-white"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7e8ea8]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="MAC, code, ville, nom…"
                className="w-52 rounded-full border border-white/10 bg-black/30 py-1.5 pl-8 pr-3 text-xs text-white placeholder-[#6f7e99] outline-none focus:border-[#7dede5]/50"
              />
            </label>

            <button
              type="button"
              onClick={() => setIncludeBots((v) => !v)}
              className={`rounded-full border px-2.5 py-1.5 text-[11px] font-medium transition ${
                includeBots
                  ? "border-amber-400/35 bg-amber-400/15 text-amber-200"
                  : "border-white/10 bg-white/[0.03] text-[#8e9bb5] hover:text-white"
              }`}
              title="Afficher ou masquer les appareils détectés comme bots de review store"
            >
              {includeBots ? "Bots affichés" : "Bots masqués"}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          {filteredDevices.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
              <Wifi className="h-7 w-7 text-[#6f7e99]" />
              <p className="text-sm font-medium text-white">
                {loading
                  ? "Recherche des appareils connectés…"
                  : "Aucun appareil ne correspond à ce filtre."}
              </p>
              <p className="text-xs text-[#8e9bb5]">
                Essayez d’élargir la fenêtre temporelle (ex. 1 h) ou de réinitialiser les filtres.
              </p>
            </div>
          ) : (
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="border-b border-white/[0.06] bg-black/20 text-[11px] uppercase tracking-wider text-[#7e8ea8]">
                <tr>
                  <th className="px-4 py-3 font-semibold">État</th>
                  <th className="px-4 py-3 font-semibold">Appareil / Utilisateur</th>
                  <th className="px-4 py-3 font-semibold">Plateforme</th>
                  <th className="px-4 py-3 font-semibold">Localisation</th>
                  <th className="px-4 py-3 font-semibold">Playlist / Source</th>
                  <th className="px-4 py-3 font-semibold">Licence</th>
                  <th className="px-4 py-3 text-right font-semibold">Activité</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {filteredDevices.map((d) => {
                  const st = getStateMeta(d);
                  const srcKey = d.inferred_source_type || "none";
                  const srcMeta = SOURCE_LABELS[srcKey];
                  const durationLabel = formatDuration(d.session_duration_sec);

                  return (
                    <tr
                      key={d.id}
                      onClick={() => onSelectDevice(d.id)}
                      className="cursor-pointer transition hover:bg-white/[0.04]"
                    >
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${st.badge}`}
                        >
                          <span className={`h-2 w-2 rounded-full ${st.dot}`} />
                          {st.icon === "vod" && <Film className="h-3 w-3" />}
                          {st.icon === "live" && <Activity className="h-3 w-3" />}
                          <span>{st.label}</span>
                        </span>
                      </td>

                      <td className="px-4 py-3">
                        <div className="font-semibold text-white">
                          {d.contact_name || d.member_code}
                          {d.vip_pass_short && (
                            <span className="ml-2 inline-flex items-center gap-1 rounded-full border border-amber-300/35 bg-amber-400/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                              <Crown className="h-2.5 w-2.5" />
                              {d.vip_pass_short}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-[#8e9bb5]">
                          {d.mac_address}
                          {d.contact_name ? ` · ${d.member_code}` : ""}
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <div className="font-medium text-white">
                          {PLATFORM_LABELS[d.platform_key] || d.platform}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#8e9bb5]">
                          {d.device_model || (d.app_version ? `v${d.app_version}` : "—")}
                        </div>
                      </td>

                      <td className="px-4 py-3 text-[#c5d9e8]">
                        <div className="flex items-center gap-1.5">
                          <CountryFlag code={d.country_code} width={18} />
                          <span>
                            {d.city ? `${d.city}, ` : ""}
                            {d.country_code || "—"}
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${srcMeta.pill}`}
                        >
                          {srcMeta.label}
                          {d.has_playlist && (
                            <span className="opacity-75">
                              · {Math.max(d.playlists_count, d.local_sources_count)}
                            </span>
                          )}
                        </span>
                        {d.active_playlist_name && (
                          <div
                            className="mt-1 max-w-[160px] truncate text-[11px] font-medium text-[#cbd5e1]"
                            title={d.active_playlist_name}
                          >
                            {d.active_playlist_name}
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        <StatusBadge status={d.effective_status} />
                      </td>

                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <div>
                            <div className="font-semibold text-white tabular-nums">
                              {formatAgo(d.seconds_ago)}
                            </div>
                            {durationLabel ? (
                              <div className="mt-0.5 inline-flex items-center gap-1 text-[10px] text-[#7dede5]">
                                <Clock className="h-2.5 w-2.5" />
                                session {durationLabel}
                              </div>
                            ) : (
                              <div className="mt-0.5 text-[10px] text-[#6f7e99]">
                                {d.online_via === "heartbeat" ? "heartbeat" : "handshake"}
                              </div>
                            )}
                          </div>
                          <ChevronRight className="h-4 w-4 text-[#6f7e99]" />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}

"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  BellRing,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  Loader2,
  Mail,
  MessageSquare,
  Phone,
  Plus,
  Send,
  Timer,
  Tv,
  Wifi,
  WifiOff,
} from "lucide-react";
import { CountryFlag } from "@/components/CountryFlag";

export interface Pass24hMonitorItem {
  key: string;
  claim_id: string | null;
  device_id: string | null;
  mac_address: string | null;
  member_code: string | null;
  source: "bonus" | "manual";
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  lang: string;
  platform: string | null;
  app_version: string | null;
  country_code: string | null;
  city: string | null;
  activated_at: string;
  ends_at: string;
  duration_hours: number;
  is_expired: boolean;
  last_seen_at: string | null;
  handshake_count: number;
  playlists_count: number;
  local_sources_count: number;
  vip_last_login_at: string | null;
  vip_login_count: number;
  app_connected_after: boolean;
  vip_connected_after: boolean;
  online_now: boolean;
  connection_status: "active_app" | "vip_only" | "never_connected";
  nudged_at: string | null;
  nudged_auto?: boolean;
}

type StatusFilter = "all" | "never_connected" | "vip_only" | "active_app";

function countryCodeToFlag(code: string | null | undefined): string {
  if (!code || !/^[A-Z]{2}$/i.test(code)) return "";
  return code
    .toUpperCase()
    .split("")
    .map((c) => String.fromCodePoint(127397 + c.charCodeAt(0)))
    .join("");
}

function formatPlatformLabel(platform: string | null, appVersion?: string | null): string {
  const key = /vega/i.test(appVersion || "") ? "vega_os" : platform || "";
  const labels: Record<string, string> = {
    windows: "Windows",
    macos: "macOS",
    android: "Android",
    android_tv: "Android TV",
    ps5: "PS5",
    vega_os: "Vega OS",
    tizen: "Samsung Tizen",
    webos: "LG webOS",
    ios: "iOS",
  };
  return labels[key] || (key ? key.toUpperCase() : "Appareil");
}

function formatRelativeAgo(iso: string | null): string {
  if (!iso) return "Jamais";
  const diffMin = Math.floor((Date.now() - Date.parse(iso)) / 60_000);
  if (!Number.isFinite(diffMin)) return "—";
  if (diffMin < 2) return "À l'instant";
  if (diffMin < 60) return `Il y a ${diffMin} min`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `Il y a ${diffH} h`;
  const diffD = Math.floor(diffH / 24);
  return `Il y a ${diffD} j`;
}

function formatRemaining(endsIso: string): { label: string; expired: boolean; pctElapsed: number } {
  const endsMs = Date.parse(endsIso);
  const nowMs = Date.now();
  if (!Number.isFinite(endsMs)) return { label: "—", expired: false, pctElapsed: 0 };
  const diffMs = endsMs - nowMs;
  if (diffMs <= 0) {
    const agoMin = Math.max(1, Math.floor(Math.abs(diffMs) / 60_000));
    const agoH = Math.floor(agoMin / 60);
    return {
      label: agoH >= 1 ? `Expiré il y a ${agoH} h` : `Expiré il y a ${agoMin} min`,
      expired: true,
      pctElapsed: 100,
    };
  }
  const totalMin = Math.ceil(diffMs / 60_000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return {
    label: h > 0 ? `Reste ${h} h ${m > 0 ? `${String(m).padStart(2, "0")}` : ""}`.trim() : `Reste ${m} min`,
    expired: false,
    pctElapsed: 0,
  };
}

function formatExactElapsed(iso: string | null): string {
  if (!iso) return "—";
  const startMs = Date.parse(iso);
  if (!Number.isFinite(startMs)) return "—";
  const totalMin = Math.max(0, Math.floor((Date.now() - startMs) / 60_000));
  if (totalMin < 2) return "à l'instant";
  if (totalMin < 60) return `il y a ${totalMin} min`;
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h < 24) {
    return m > 0 ? `il y a ${h} h ${String(m).padStart(2, "0")}` : `il y a ${h} h`;
  }
  const d = Math.floor(h / 24);
  return `il y a ${d} j`;
}

function computeRemainingPct(activatedIso: string, endsIso: string): number {
  const startMs = Date.parse(activatedIso);
  const endMs = Date.parse(endsIso);
  const nowMs = Date.now();
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) return 0;
  if (nowMs >= endMs) return 0;
  const ratio = ((endMs - nowMs) / (endMs - startMs)) * 100;
  return Math.max(2, Math.min(100, Math.round(ratio)));
}

function formatWhatsappHref(phone: string | null): string | null {
  if (!phone) return null;
  const digits = phone.replace(/[^\d+]/g, "");
  const clean = digits.startsWith("+") ? digits.slice(1) : digits.startsWith("00") ? digits.slice(2) : digits;
  if (clean.length < 8) return null;
  return `https://wa.me/${clean}`;
}

export function AdminPass24hMonitor({
  items,
  onOpenDevice,
  onOpenCustomEmail,
  onNudge,
  onExtend24h,
}: {
  items: Pass24hMonitorItem[];
  onOpenDevice: (deviceId: string) => void;
  onOpenCustomEmail: (item: Pass24hMonitorItem) => void;
  onNudge: (item: Pass24hMonitorItem) => Promise<void>;
  onExtend24h: (item: Pass24hMonitorItem) => Promise<void>;
}) {
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [collapsed, setCollapsed] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [copiedMac, setCopiedMac] = useState<string | null>(null);

  const counts = useMemo(() => {
    let never = 0;
    let vipOnly = 0;
    let activeApp = 0;
    let onlineNow = 0;
    for (const it of items) {
      if (it.connection_status === "never_connected") never++;
      else if (it.connection_status === "vip_only") vipOnly++;
      else activeApp++;
      if (it.online_now) onlineNow++;
    }
    return { total: items.length, never, vipOnly, activeApp, onlineNow };
  }, [items]);

  const filtered = useMemo(() => {
    if (filter === "all") return items;
    return items.filter((it) => it.connection_status === filter);
  }, [items, filter]);

  async function handleCopyMac(mac: string) {
    try {
      await navigator.clipboard.writeText(mac);
      setCopiedMac(mac);
      setTimeout(() => setCopiedMac(null), 1500);
    } catch {
      // ignore
    }
  }

  async function handleNudgeClick(item: Pass24hMonitorItem) {
    const label = item.contact_name || item.contact_email || item.mac_address || "ce client";
    if (item.nudged_at) {
      const ok = window.confirm(
        `${label} a déjà été relancé (${formatRelativeAgo(item.nudged_at)}). Envoyer une nouvelle relance par e-mail et messagerie VIP ?`
      );
      if (!ok) return;
    }
    setBusyKey(`nudge:${item.key}`);
    try {
      await onNudge(item);
    } finally {
      setBusyKey(null);
    }
  }

  async function handleExtendClick(item: Pass24hMonitorItem) {
    const label = item.contact_name || item.contact_email || item.mac_address || "ce client";
    const ok = window.confirm(
      `Prolonger / réinitialiser le Pass VIP 24 h de ${label} pour 24 heures à partir de maintenant ?`
    );
    if (!ok) return;
    setBusyKey(`extend:${item.key}`);
    try {
      await onExtend24h(item);
    } finally {
      setBusyKey(null);
    }
  }

  // Compact quiet bar when no active (or recently expired unused) 24h passes exist
  if (items.length === 0) {
    return (
      <section
        className="admin-fade-up admin-glass-card flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-white/[0.09] bg-gradient-to-r from-[#0a152a]/75 via-[#081020]/70 to-[#0a152a]/75 px-5 py-4 backdrop-blur-2xl"
        style={{ animationDelay: "105ms" }}
      >
        <div className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-[#40baff]/35 to-transparent" />
        <div className="relative flex items-center gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#40baff]/25 bg-[#40baff]/10 text-[#7dede5]">
            <Timer className="h-4 w-4" />
          </div>
          <div>
            <div className="text-xs font-semibold tracking-tight text-white sm:text-sm">
              Suivi des Pass 24 h en direct
            </div>
            <div className="text-[11px] text-[#8e9bb5]">
              Aucun Pass 24 h actif en ce moment — dès qu&apos;un pass 24 h est activé, vous verrez ici qui s&apos;est connecté et qui relancer.
            </div>
          </div>
        </div>
      </section>
    );
  }

  const hasInactive = counts.never > 0 || counts.vipOnly > 0;

  return (
    <section
      className={`admin-fade-up relative overflow-hidden rounded-[28px] border p-5 shadow-[0_24px_60px_-28px_rgba(0,0,0,0.85)] backdrop-blur-2xl ${
        counts.never > 0
          ? "border-amber-400/30 bg-gradient-to-br from-[#1b1424]/85 via-[#0d1224]/82 to-[#091326]/85"
          : "border-[#7dede5]/25 bg-gradient-to-br from-[#0b1b2e]/85 via-[#081224]/82 to-[#091529]/85"
      }`}
      style={{ animationDelay: "105ms" }}
    >
      <div
        className={`pointer-events-none absolute inset-x-12 top-0 h-px bg-gradient-to-r from-transparent ${
          counts.never > 0 ? "via-amber-400/55" : "via-[#7dede5]/50"
        } to-transparent`}
      />
      <div className="pointer-events-none absolute -right-16 -top-16 h-44 w-44 rounded-full bg-amber-400/8 blur-3xl" />

      {/* Header */}
      <div className="relative flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className={`flex h-9 w-9 items-center justify-center rounded-2xl border ${
              counts.never > 0
                ? "border-amber-400/35 bg-amber-400/15 text-amber-300 shadow-[0_0_20px_-4px_rgba(251,191,36,0.5)]"
                : "border-emerald-400/35 bg-emerald-400/15 text-emerald-300 shadow-[0_0_20px_-4px_rgba(52,211,153,0.45)]"
            }`}
          >
            <Timer className="h-4 w-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold tracking-tight text-white">
                Suivi des Pass 24 h
              </h2>
              <span className="rounded-full border border-white/10 bg-white/[0.06] px-2 py-0.5 text-[11px] font-bold text-white tabular-nums">
                {counts.total}
              </span>
              {counts.never > 0 && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/40 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-rose-200">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-rose-400" />
                  </span>
                  {counts.never} sans connexion
                </span>
              )}
              {counts.onlineNow > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-medium text-emerald-300">
                  <Wifi className="h-3 w-3" />
                  {counts.onlineNow} en ligne
                </span>
              )}
              <span
                title="Relance automatique par e-mail et message VIP dès qu'il reste 12 h (si aucune connexion sur l'app)"
                className="inline-flex items-center gap-1 rounded-full border border-[#7dede5]/25 bg-[#7dede5]/10 px-2.5 py-0.5 text-[10.5px] font-medium text-[#9ce2ff]"
              >
                <BellRing className="h-3 w-3 text-[#7dede5]" />
                Relance auto à 12 h
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-[#8e9bb5]">
              {hasInactive
                ? "Repérez en un coup d'œil qui utilise son Pass 24 h et relancez ceux qui ne se sont pas encore connectés."
                : "Tous vos utilisateurs Pass 24 h se sont bien connectés sur ApazPlayer !"}
            </p>
          </div>
        </div>

        {/* Filter pills + collapse */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap items-center rounded-full border border-white/[0.1] bg-black/35 p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={`rounded-full px-2.5 py-1 font-medium transition ${
                filter === "all"
                  ? "bg-white/15 text-white"
                  : "text-[#8e9bb5] hover:text-white"
              }`}
            >
              Tous ({counts.total})
            </button>
            <button
              type="button"
              onClick={() => setFilter("never_connected")}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium transition ${
                filter === "never_connected"
                  ? "bg-rose-500/30 text-rose-100"
                  : counts.never > 0
                    ? "text-rose-300 hover:text-rose-100"
                    : "text-[#6e7e99] hover:text-white"
              }`}
            >
              <WifiOff className="h-3 w-3" />
              0 connexion ({counts.never})
            </button>
            {counts.vipOnly > 0 && (
              <button
                type="button"
                onClick={() => setFilter("vip_only")}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium transition ${
                  filter === "vip_only"
                    ? "bg-amber-400/30 text-amber-100"
                    : "text-amber-300 hover:text-amber-100"
                }`}
              >
                <Eye className="h-3 w-3" />
                VIP seul ({counts.vipOnly})
              </button>
            )}
            <button
              type="button"
              onClick={() => setFilter("active_app")}
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium transition ${
                filter === "active_app"
                  ? "bg-emerald-500/30 text-emerald-100"
                  : "text-emerald-300 hover:text-emerald-100"
              }`}
            >
              <CheckCircle2 className="h-3 w-3" />
              Connectés ({counts.activeApp})
            </button>
          </div>

          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            title={collapsed ? "Déplier le suivi Pass 24 h" : "Réduire le suivi Pass 24 h"}
            className="rounded-xl border border-white/[0.08] bg-white/[0.04] p-1.5 text-[#8e9bb5] transition hover:border-white/25 hover:bg-white/[0.08] hover:text-white"
          >
            {collapsed ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {/* Cards list */}
      {!collapsed && (
        <div className="relative mt-4 space-y-2.5">
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3 text-center text-xs text-[#8e9bb5]">
              Aucun utilisateur dans cette catégorie.
            </div>
          ) : (
            filtered.map((item) => {
              const rem = formatRemaining(item.ends_at);
              const pctRemaining = computeRemainingPct(item.activated_at, item.ends_at);
              const remainingMs = Date.parse(item.ends_at || "") - Date.now();
              const remainingHours = Number.isFinite(remainingMs) ? remainingMs / 3_600_000 : 0;
              const autoNudgeSoon =
                item.connection_status !== "active_app" &&
                !item.is_expired &&
                !item.nudged_at &&
                remainingHours > 12 &&
                remainingHours <= 14;
              const activatedAgoMin = Math.max(
                0,
                Math.floor((Date.now() - Date.parse(item.activated_at || "")) / 60_000)
              );
              const isFreshWait =
                item.connection_status === "never_connected" && !item.is_expired && activatedAgoMin < 120;
              const sourcesTotal = Math.max(item.playlists_count || 0, item.local_sources_count || 0);
              const location = [item.city, item.country_code?.toUpperCase()].filter(Boolean).join(", ");
              const waHref = formatWhatsappHref(item.contact_phone);
              const isNudging = busyKey === `nudge:${item.key}`;
              const isExtending = busyKey === `extend:${item.key}`;
              const canNudge = Boolean(item.claim_id || item.device_id);
              const canExtend = Boolean(item.claim_id || item.device_id);

              const cardTone =
                item.connection_status === "never_connected"
                  ? item.is_expired
                    ? "border-rose-400/40 bg-rose-500/[0.07]"
                    : isFreshWait
                      ? "border-amber-400/25 bg-amber-500/[0.04]"
                      : "border-rose-400/35 bg-gradient-to-r from-rose-500/[0.09] via-amber-500/[0.04] to-transparent"
                  : item.connection_status === "vip_only"
                    ? "border-amber-400/30 bg-amber-500/[0.05]"
                    : "border-emerald-400/20 bg-emerald-500/[0.04]";

              return (
                <div
                  key={item.key}
                  className={`rounded-2xl border px-4 py-3.5 transition-all hover:border-white/25 ${cardTone}`}
                >
                  <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                    {/* Left: Identity + Connection status */}
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {/* Primary connection status pill */}
                        {item.connection_status === "active_app" ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-200">
                            <span
                              className={`h-2 w-2 rounded-full bg-emerald-400 ${
                                item.online_now ? "animate-pulse shadow-[0_0_8px_#34d399]" : ""
                              }`}
                            />
                            {item.online_now ? "En ligne sur l'app" : "Connecté sur l'app"}
                          </span>
                        ) : item.connection_status === "vip_only" ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
                            <Eye className="h-3 w-3" />
                            Espace VIP seul · App non ouverte
                          </span>
                        ) : item.is_expired ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/50 bg-rose-500/25 px-2.5 py-0.5 text-[11px] font-bold text-rose-100">
                            <AlertTriangle className="h-3 w-3" />
                            Expiré · 0 connexion !
                          </span>
                        ) : isFreshWait ? (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/35 bg-amber-400/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
                            <Clock className="h-3 w-3" />
                            En attente de 1ʳᵉ connexion
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/45 bg-rose-500/20 px-2.5 py-0.5 text-[11px] font-bold text-rose-200">
                            <WifiOff className="h-3 w-3" />
                            Aucune connexion !
                          </span>
                        )}

                        <span className="truncate text-sm font-semibold text-white">
                          {item.contact_name || item.contact_email || item.mac_address || "Client"}
                        </span>

                        {item.platform && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.05] px-2 py-0.5 text-[10.5px] font-medium text-[#c5d9e8]">
                            <Tv className="h-3 w-3 text-[#7dede5]" />
                            {formatPlatformLabel(item.platform, item.app_version)}
                          </span>
                        )}

                        {location && (
                          <span className="inline-flex items-center gap-1.5 text-[11px] text-[#9fb2cc]">
                            <CountryFlag code={item.country_code} width={16} />
                            <span>{location}</span>
                          </span>
                        )}

                        {item.source === "manual" && (
                          <span className="rounded-full border border-indigo-400/30 bg-indigo-500/15 px-2 py-0.5 text-[10px] font-medium text-indigo-200">
                            Pass manuel
                          </span>
                        )}

                        {item.nudged_at && (
                          <span
                            title={`Dernière relance ${item.nudged_auto ? "automatique " : "manuelle "}envoyée ${formatRelativeAgo(item.nudged_at)}`}
                            className="inline-flex items-center gap-1 rounded-full border border-[#7dede5]/35 bg-[#7dede5]/12 px-2 py-0.5 text-[10.5px] font-semibold text-[#7dede5]"
                          >
                            <Check className="h-3 w-3" />
                            {item.nudged_auto ? "Relancé auto" : "Relancé"} ({formatRelativeAgo(item.nudged_at)})
                          </span>
                        )}
                        {autoNudgeSoon && (
                          <span
                            title="La relance automatique partira automatiquement dès qu'il restera 12 h"
                            className="inline-flex items-center gap-1 rounded-full border border-sky-400/30 bg-sky-500/10 px-2 py-0.5 text-[10px] font-medium text-sky-200"
                          >
                            <Clock className="h-2.5 w-2.5" />
                            Relance auto proche
                          </span>
                        )}
                      </div>

                      {/* Contact & MAC strip */}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-[#8e9bb5]">
                        {item.mac_address && (
                          <button
                            type="button"
                            onClick={() => void handleCopyMac(item.mac_address as string)}
                            title="Copier la MAC"
                            className="mac-mono inline-flex items-center gap-1 rounded-md border border-white/[0.08] bg-black/25 px-1.5 py-0.5 text-[11px] text-[#c5d9e8] transition hover:border-[#7dede5]/40 hover:text-white"
                          >
                            {item.mac_address}
                            {copiedMac === item.mac_address ? (
                              <Check className="h-3 w-3 text-emerald-300" />
                            ) : (
                              <Copy className="h-2.5 w-2.5 opacity-60" />
                            )}
                          </button>
                        )}
                        {item.contact_email && (
                          <span className="inline-flex items-center gap-1 text-[#b7c7de]">
                            <Mail className="h-3 w-3 text-[#7dede5]/70" />
                            {item.contact_email}
                          </span>
                        )}
                        {item.contact_phone && (
                          <span className="inline-flex items-center gap-1 text-[#b7c7de]">
                            <Phone className="h-3 w-3 text-emerald-300/80" />
                            {item.contact_phone}
                            {waHref && (
                              <a
                                href={waHref}
                                target="_blank"
                                rel="noreferrer"
                                title="Contacter sur WhatsApp"
                                className="ml-0.5 inline-flex items-center gap-0.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-1.5 py-0.2 text-[10px] font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
                              >
                                WhatsApp
                                <ExternalLink className="h-2.5 w-2.5" />
                              </a>
                            )}
                          </span>
                        )}
                      </div>

                      {/* Connection telemetry detail */}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]">
                        <span
                          className={
                            item.app_connected_after
                              ? "text-emerald-200"
                              : "text-rose-200/90"
                          }
                        >
                          <strong>ApazPlayer :</strong>{" "}
                          {item.app_connected_after
                            ? `${formatRelativeAgo(item.last_seen_at)} · ${
                                sourcesTotal > 0
                                  ? `${sourcesTotal} source${sourcesTotal > 1 ? "s" : ""}`
                                  : "0 source"
                              }`
                            : item.last_seen_at
                              ? `non ouvert depuis activation (vu avant : ${formatRelativeAgo(item.last_seen_at)})`
                              : "jamais ouvert"}
                        </span>
                        <span
                          className={
                            item.vip_connected_after ? "text-[#9ce2ff]" : "text-[#7c90ad]"
                          }
                        >
                          <strong>Espace VIP :</strong>{" "}
                          {item.vip_connected_after
                            ? `visité ${formatRelativeAgo(item.vip_last_login_at)}`
                            : item.vip_last_login_at
                              ? `dernier accès ${formatRelativeAgo(item.vip_last_login_at)}`
                              : "jamais visité"}
                        </span>
                      </div>

                      {/* Remaining time bar for 24h window (left-to-right = time left, marker at 50% = 12h auto-nudge) */}
                      <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
                        <div className="relative h-1.5 w-full max-w-[240px] overflow-hidden rounded-full bg-white/[0.08]">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              item.connection_status === "active_app"
                                ? "bg-gradient-to-r from-[#7dede5] to-emerald-400"
                                : item.is_expired || pctRemaining <= 25
                                  ? "bg-gradient-to-r from-rose-400 to-amber-400"
                                  : pctRemaining <= 50
                                    ? "bg-gradient-to-r from-amber-400 to-yellow-300"
                                    : "bg-gradient-to-r from-[#40baff] to-[#7dede5]"
                            }`}
                            style={{ width: `${pctRemaining}%` }}
                          />
                          {!item.is_expired && (
                            <span
                              aria-hidden="true"
                              title="Seuil relance auto (12 h restantes)"
                              className="pointer-events-none absolute top-0 h-full w-px bg-white/45"
                              style={{ left: "50%" }}
                            />
                          )}
                        </div>
                        <span
                          className={`text-[10.5px] font-semibold tabular-nums ${
                            rem.expired
                              ? "text-rose-300"
                              : item.connection_status !== "active_app" && pctRemaining <= 50
                                ? "text-amber-200"
                                : "text-[#9fb2cc]"
                          }`}
                        >
                          {rem.label}
                        </span>
                        <span className="text-[10.5px] tabular-nums text-[#6e7e99]">
                          · activé {formatExactElapsed(item.activated_at)}
                        </span>
                      </div>
                    </div>

                    {/* Right: Quick Actions */}
                    <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                      {canNudge && item.connection_status !== "active_app" && (
                        <button
                          type="button"
                          disabled={busyKey !== null}
                          onClick={() => void handleNudgeClick(item)}
                          title="Envoyer un rappel doux par e-mail + message dans son espace VIP"
                          className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition disabled:opacity-60 ${
                            item.nudged_at
                              ? "border border-[#7dede5]/35 bg-[#7dede5]/12 text-[#7dede5] hover:bg-[#7dede5]/20"
                              : "bg-gradient-to-r from-amber-300 to-amber-200 text-[#090d18] shadow-[0_6px_20px_-6px_rgba(251,191,36,0.75)] hover:brightness-105"
                          }`}
                        >
                          {isNudging ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <BellRing className="h-3.5 w-3.5" />
                          )}
                          {item.nudged_at ? "Relancer à nouveau" : "Relancer"}
                        </button>
                      )}

                      {canExtend && (
                        <button
                          type="button"
                          disabled={busyKey !== null}
                          onClick={() => void handleExtendClick(item)}
                          title="Offrir / prolonger de 24 h supplémentaires"
                          className="inline-flex items-center gap-1 rounded-full border border-amber-300/35 bg-amber-300/12 px-3 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-amber-300/22 disabled:opacity-60"
                        >
                          {isExtending ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Plus className="h-3 w-3" />
                          )}
                          24 h
                        </button>
                      )}

                      {item.contact_email && (
                        <button
                          type="button"
                          onClick={() => onOpenCustomEmail(item)}
                          title="Écrire un e-mail personnalisé"
                          className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-white transition hover:border-[#7dede5]/45 hover:bg-white/[0.12]"
                        >
                          <Send className="h-3 w-3 text-[#7dede5]" />
                          E-mail
                        </button>
                      )}

                      {item.device_id && (
                        <button
                          type="button"
                          onClick={() => onOpenDevice(item.device_id as string)}
                          className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-white transition hover:border-[#40baff]/45 hover:bg-white/[0.12]"
                        >
                          <MessageSquare className="h-3 w-3 text-[#40baff]" />
                          Appareil
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </section>
  );
}

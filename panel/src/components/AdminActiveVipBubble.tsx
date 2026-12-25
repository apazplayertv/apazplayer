"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  Clock,
  Crown,
  Loader2,
  MessageSquare,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Tv,
  Wifi,
} from "lucide-react";
import { CountryFlag } from "@/components/CountryFlag";

type ActiveVipTier = "24h" | "48h" | "1m" | "3m" | "6m" | "12m";
type TierFilter = "all" | ActiveVipTier;

interface ActiveVipEntry {
  key: string;
  tier: ActiveVipTier;
  label: string;
  source: "bonus" | "manual" | "stripe" | "boutique";
  device_id: string | null;
  mac_address: string | null;
  member_code: string | null;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  platform: string | null;
  app_version: string | null;
  country_code: string | null;
  city: string | null;
  activated_at: string;
  expires_at: string | null;
  duration_hours: number | null;
  last_seen_at: string | null;
  online_now: boolean;
  vip_last_login_at: string | null;
  vip_online_now: boolean;
}

interface ActiveVipCounts {
  total: number;
  "24h": number;
  "48h": number;
  "1m": number;
  "3m": number;
  "6m": number;
  "12m": number;
  online: number;
}

const TIER_META: Record<
  ActiveVipTier,
  {
    short: string;
    pillCls: string;
    badgeCls: string;
    dotCls: string;
    barCls: string;
    activeFilterCls: string;
  }
> = {
  "24h": {
    short: "24 h",
    pillCls: "border-amber-400/35 bg-amber-400/12 text-amber-200",
    badgeCls: "border-amber-400/40 bg-amber-400/15 text-amber-100",
    dotCls: "bg-amber-400",
    barCls: "from-amber-400 to-yellow-300",
    activeFilterCls: "bg-amber-400/25 text-amber-100 border-amber-400/45",
  },
  "48h": {
    short: "48 h",
    pillCls: "border-orange-400/35 bg-orange-400/12 text-orange-200",
    badgeCls: "border-orange-400/40 bg-orange-400/15 text-orange-100",
    dotCls: "bg-orange-400",
    barCls: "from-orange-400 to-amber-300",
    activeFilterCls: "bg-orange-400/25 text-orange-100 border-orange-400/45",
  },
  "1m": {
    short: "1 mois",
    pillCls: "border-emerald-400/35 bg-emerald-400/12 text-emerald-200",
    badgeCls: "border-emerald-400/40 bg-emerald-400/15 text-emerald-100",
    dotCls: "bg-emerald-400",
    barCls: "from-emerald-400 to-teal-300",
    activeFilterCls: "bg-emerald-400/25 text-emerald-100 border-emerald-400/45",
  },
  "3m": {
    short: "3 mois",
    pillCls: "border-sky-400/35 bg-sky-400/12 text-sky-200",
    badgeCls: "border-sky-400/40 bg-sky-400/15 text-sky-100",
    dotCls: "bg-sky-400",
    barCls: "from-sky-400 to-cyan-300",
    activeFilterCls: "bg-sky-400/25 text-sky-100 border-sky-400/45",
  },
  "6m": {
    short: "6 mois",
    pillCls: "border-violet-400/35 bg-violet-400/12 text-violet-200",
    badgeCls: "border-violet-400/40 bg-violet-400/15 text-violet-100",
    dotCls: "bg-violet-400",
    barCls: "from-violet-400 to-fuchsia-300",
    activeFilterCls: "bg-violet-400/25 text-violet-100 border-violet-400/45",
  },
  "12m": {
    short: "12 mois",
    pillCls: "border-fuchsia-400/35 bg-fuchsia-400/12 text-fuchsia-200",
    badgeCls: "border-fuchsia-400/40 bg-fuchsia-400/15 text-fuchsia-100",
    dotCls: "bg-fuchsia-400",
    barCls: "from-fuchsia-400 to-pink-300",
    activeFilterCls: "bg-fuchsia-400/25 text-fuchsia-100 border-fuchsia-400/45",
  },
};

const SOURCE_LABELS: Record<ActiveVipEntry["source"], string> = {
  bonus: "Bonus 24 h",
  manual: "Manuel",
  stripe: "Stripe",
  boutique: "Boutique",
};

function countryCodeToFlag(code: string | null | undefined): string {
  if (!code || !/^[A-Z]{2}$/i.test(code)) return "";
  return code
    .toUpperCase()
    .split("")
    .map((c) => String.fromCodePoint(127397 + c.charCodeAt(0)))
    .join("");
}

function formatPlatformShort(platform: string | null, appVersion?: string | null): string {
  if (!platform) return "";
  if (/vega/i.test(appVersion || "")) return "Vega OS";
  const map: Record<string, string> = {
    windows: "Windows",
    macos: "macOS",
    android: "Android",
    android_tv: "Android TV",
    ps5: "PS5",
    tizen: "Tizen",
    webos: "webOS",
    ios: "iOS",
  };
  return map[platform] || platform.toUpperCase();
}

function formatRemaining(expiresAt: string | null): string {
  if (!expiresAt) return "Actif";
  const expMs = Date.parse(expiresAt);
  if (!Number.isFinite(expMs)) return "Actif";
  const diffMs = expMs - Date.now();
  if (diffMs <= 0) return "Expire bientôt";
  const totalMin = Math.ceil(diffMs / 60_000);
  if (totalMin < 60) return `Reste ${totalMin} min`;
  const totalH = Math.floor(totalMin / 60);
  const remMin = totalMin % 60;
  if (totalH < 48) {
    return remMin > 0 ? `Reste ${totalH} h ${String(remMin).padStart(2, "0")}` : `Reste ${totalH} h`;
  }
  const days = Math.floor(totalH / 24);
  if (days < 45) return `Reste ${days} j`;
  const months = Math.floor(days / 30);
  const remDays = days % 30;
  return remDays >= 5 ? `Reste ${months} mois ${remDays} j` : `Reste ${months} mois`;
}

function computeRemainingPct(activatedAt: string, expiresAt: string | null): number {
  if (!expiresAt) return 100;
  const startMs = Date.parse(activatedAt);
  const endMs = Date.parse(expiresAt);
  const nowMs = Date.now();
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) return 50;
  if (nowMs >= endMs) return 0;
  return Math.max(4, Math.min(100, Math.round(((endMs - nowMs) / (endMs - startMs)) * 100)));
}

function formatShortDate(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("fr-FR", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "—";
  }
}

function formatLastSeen(iso: string | null): {
  label: string;
  state: "online" | "recent" | "offline" | "none";
} {
  if (!iso) return { label: "Jamais", state: "none" };
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return { label: "Jamais", state: "none" };
  const diffMs = Date.now() - ts;
  if (diffMs < 0) return { label: "En ligne", state: "online" };
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 15) return { label: diffMin < 5 ? "En ligne" : `il y a ${diffMin} min`, state: "online" };
  if (diffMin < 60) return { label: `il y a ${diffMin} min`, state: "recent" };
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return { label: `il y a ${diffH} h`, state: "offline" };
  const diffD = Math.floor(diffH / 24);
  if (diffD < 30) return { label: `il y a ${diffD} j`, state: "offline" };
  return { label: formatShortDate(iso), state: "offline" };
}

export function AdminActiveVipBubble({
  onSelectDevice,
  onOpenSupportTicket,
}: {
  onSelectDevice?: (deviceId: string) => void;
  onOpenSupportTicket?: (ticketId: string, ticketCode?: string | null) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [filter, setFilter] = useState<TierFilter>("all");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [openingMsgKey, setOpeningMsgKey] = useState<string | null>(null);
  const [sendingFollowupKey, setSendingFollowupKey] = useState<string | null>(null);
  const [sentFollowupNotice, setSentFollowupNotice] = useState<{
    key: string;
    lang: string;
    ticketId: string | null;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<ActiveVipEntry[]>([]);
  const [counts, setCounts] = useState<ActiveVipCounts>({
    total: 0,
    "24h": 0,
    "48h": 0,
    "1m": 0,
    "3m": 0,
    "6m": 0,
    "12m": 0,
    online: 0,
  });

  const loadActive = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/vip-active", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Impossible de charger les accès VIP actifs.");
        return;
      }
      setItems(Array.isArray(data.items) ? data.items : []);
      if (data.counts) setCounts(data.counts);
    } catch {
      setError("Erreur réseau.");
    } finally {
      setLoading(false);
    }
  }, []);

  const handleOpenMessaging = useCallback(
    async (item: ActiveVipEntry) => {
      if (!item.device_id || !onOpenSupportTicket || openingMsgKey) return;
      setOpeningMsgKey(item.key);
      setError(null);
      try {
        const res = await fetch("/api/admin/tickets", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            device_id: item.device_id,
            open_only: true,
          }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ticket?.id) {
          setError(json.error || "Impossible d'ouvrir la messagerie de cet utilisateur.");
          return;
        }
        onOpenSupportTicket(json.ticket.id, json.ticket.ticket_code || null);
      } catch {
        setError("Erreur réseau.");
      } finally {
        setOpeningMsgKey(null);
      }
    },
    [onOpenSupportTicket, openingMsgKey]
  );

  const handleSendFollowup = useCallback(
    async (item: ActiveVipEntry) => {
      if (!item.device_id || (item.tier !== "24h" && item.tier !== "48h") || sendingFollowupKey) {
        return;
      }
      setSendingFollowupKey(item.key);
      setError(null);
      try {
        const res = await fetch("/api/admin/vip-active/followup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            device_id: item.device_id,
            tier: item.tier,
            expires_at: item.expires_at,
            mode: "auto",
          }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || !json.ok) {
          setError(json.error || "Impossible d'envoyer le message de suivi.");
          return;
        }
        setSentFollowupNotice({
          key: item.key,
          lang: String(json.lang || "fr").toUpperCase(),
          ticketId: json.ticket_id || null,
        });
      } catch {
        setError("Erreur réseau.");
      } finally {
        setSendingFollowupKey(null);
      }
    },
    [sendingFollowupKey]
  );

  useEffect(() => {
    void loadActive();
  }, [loadActive]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (filter !== "all" && it.tier !== filter) return false;
      if (!q) return true;
      return `${it.contact_name || ""} ${it.contact_email || ""} ${it.mac_address || ""} ${it.member_code || ""} ${it.city || ""} ${it.country_code || ""} ${it.platform || ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [items, filter, search]);

  const tierOrder: ActiveVipTier[] = ["24h", "48h", "1m", "3m", "6m", "12m"];

  return (
    <section className="relative overflow-hidden rounded-[26px] border border-[#7dede5]/20 bg-gradient-to-r from-[#0d1428]/90 via-[#0a1326]/88 to-[#131128]/90 shadow-[0_20px_55px_-28px_rgba(0,0,0,0.85)] backdrop-blur-2xl transition-all duration-300">
      {/* Subtle top hairline glow */}
      <div className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-[#7dede5]/50 to-transparent" />
      <div className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-fuchsia-500/10 blur-3xl" />

      {/* Clickable collapsed pill header */}
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="group relative flex w-full flex-wrap items-center justify-between gap-3 px-5 py-4 text-left transition hover:bg-white/[0.025]"
      >
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#7dede5]/30 bg-gradient-to-br from-[#7dede5]/18 to-fuchsia-500/18 text-[#c8f4ff] shadow-[0_0_24px_-6px_rgba(125,237,229,0.5)]">
            <Crown className="h-4 w-4" />
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-bold tracking-tight text-white">
                Accès VIP actifs
              </span>

              {loading && counts.total === 0 ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#7dede5]" />
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.08] px-2.5 py-0.5 text-[11px] font-bold text-white tabular-nums">
                  {counts.total > 0 && (
                    <span className="relative flex h-1.5 w-1.5">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    </span>
                  )}
                  {counts.total}
                </span>
              )}

              {counts.online > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/12 px-2 py-0.5 text-[10.5px] font-medium text-emerald-300">
                  <Wifi className="h-3 w-3" />
                  {counts.online} en ligne
                </span>
              )}
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              {tierOrder.map((tier) => {
                const count = counts[tier];
                const meta = TIER_META[tier];
                return (
                  <span
                    key={tier}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10.5px] font-semibold tabular-nums transition ${
                      count > 0
                        ? meta.pillCls
                        : "border-white/[0.07] bg-white/[0.02] text-[#6e7e99]"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        count > 0 ? meta.dotCls : "bg-white/20"
                      }`}
                    />
                    {meta.short} · {count}
                  </span>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="hidden text-[11px] font-medium text-[#8e9bb5] transition group-hover:text-[#c8f4ff] sm:inline">
            {expanded ? "Replier" : "Voir la liste"}
          </span>
          <span className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.05] text-[#c5d9e8] transition group-hover:border-[#7dede5]/40 group-hover:bg-[#7dede5]/12 group-hover:text-white">
            <ChevronDown
              className={`h-4 w-4 transition-transform duration-300 ${
                expanded ? "rotate-180" : ""
              }`}
            />
          </span>
        </div>
      </button>

      {/* Expandable content */}
      {expanded && (
        <div className="relative border-t border-white/[0.08] px-5 pb-5 pt-4">
          {/* Controls bar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="inline-flex flex-wrap items-center gap-1 rounded-full border border-white/[0.08] bg-black/30 p-1 text-[11px]">
              <button
                type="button"
                onClick={() => setFilter("all")}
                className={`rounded-full border px-2.5 py-1 font-semibold transition ${
                  filter === "all"
                    ? "border-white/20 bg-white/15 text-white"
                    : "border-transparent text-[#8e9bb5] hover:text-white"
                }`}
              >
                Tous ({counts.total})
              </button>
              {tierOrder.map((tier) => {
                const meta = TIER_META[tier];
                const isActive = filter === tier;
                return (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setFilter(tier)}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-semibold transition ${
                      isActive
                        ? meta.activeFilterCls
                        : "border-transparent text-[#8e9bb5] hover:text-white"
                    }`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${meta.dotCls}`} />
                    {meta.short} ({counts[tier]})
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              {items.length >= 4 && (
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8e9bb5]" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Rechercher…"
                    className="input-apaz rounded-full py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-[#8e9bb5]/70"
                  />
                </div>
              )}
              <button
                type="button"
                onClick={() => void loadActive()}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-[11px] font-semibold text-[#c5d9e8] transition hover:bg-white/10 disabled:opacity-60"
              >
                <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
                Actualiser
              </button>
            </div>
          </div>

          {error && (
            <div className="mt-3 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-200">
              {error}
            </div>
          )}

          {/* List */}
          <div className="mt-3.5 space-y-2">
            {loading && items.length === 0 ? (
              <div className="flex items-center justify-center gap-2 py-8 text-xs text-[#8e9bb5]">
                <Loader2 className="h-4 w-4 animate-spin text-[#7dede5]" />
                Chargement des accès VIP actifs…
              </div>
            ) : filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-7 text-center">
                <Sparkles className="h-5 w-5 text-[#7dede5]/60" />
                <p className="mt-2 text-xs font-medium text-[#c5d9e8]">
                  {items.length === 0
                    ? "Aucun accès VIP actif pour le moment."
                    : "Aucun utilisateur ne correspond à ce filtre."}
                </p>
                {items.length === 0 && (
                  <p className="mt-0.5 text-[11px] text-[#8e9bb5]">
                    Dès qu&apos;un accès 24 h, 48 h, 1 mois, 3 mois, 6 mois ou 12 mois est activé, il apparaît ici automatiquement.
                  </p>
                )}
              </div>
            ) : (
              filtered.map((item) => {
                const meta = TIER_META[item.tier];
                const remLabel = formatRemaining(item.expires_at);
                const pct = computeRemainingPct(item.activated_at, item.expires_at);
                const location = [item.city, item.country_code?.toUpperCase()]
                  .filter(Boolean)
                  .join(", ");
                const platformLabel = formatPlatformShort(item.platform, item.app_version);
                const displayName =
                  item.contact_name || item.contact_email || item.mac_address || "Utilisateur VIP";
                const clickable = Boolean(item.device_id && onSelectDevice);
                const appPresence = formatLastSeen(item.last_seen_at);
                const vipPresence = formatLastSeen(item.vip_last_login_at);
                const canMessage = Boolean(item.device_id && onOpenSupportTicket);
                const isOpeningMsg = openingMsgKey === item.key;

                return (
                  <div
                    key={item.key}
                    onClick={() => {
                      if (clickable && item.device_id) onSelectDevice!(item.device_id);
                    }}
                    className={`group/row flex flex-col gap-2.5 rounded-2xl border border-white/[0.08] bg-white/[0.025] px-4 py-3 transition hover:border-white/20 hover:bg-white/[0.05] sm:flex-row sm:items-center sm:justify-between ${
                      clickable ? "cursor-pointer" : ""
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10.5px] font-bold ${meta.badgeCls}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${meta.dotCls}`} />
                          {meta.short}
                        </span>

                        <span className="truncate text-sm font-semibold text-white">
                          {displayName}
                        </span>

                        {(item.online_now || item.vip_online_now) && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                            En ligne
                          </span>
                        )}

                        <span className="rounded-full border border-white/[0.09] bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-[#9fb2cc]">
                          {SOURCE_LABELS[item.source]}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#8e9bb5]">
                        {item.mac_address && (
                          <span className="font-mono text-[#c5d9e8]">{item.mac_address}</span>
                        )}
                        {item.contact_email && item.contact_email !== displayName && (
                          <span className="truncate">{item.contact_email}</span>
                        )}
                        {platformLabel && (
                          <span className="inline-flex items-center gap-1">
                            <Tv className="h-3 w-3 text-[#7dede5]/70" />
                            {platformLabel}
                          </span>
                        )}
                        {location && (
                          <span className="inline-flex items-center gap-1.5">
                            <CountryFlag code={item.country_code} width={16} />
                            <span>{location}</span>
                          </span>
                        )}
                      </div>

                      {/* Last connection: App & Espace VIP */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[10.5px]">
                        <span
                          title={
                            item.last_seen_at
                              ? `Dernière activité sur l'application : ${formatShortDate(item.last_seen_at)}`
                              : "Aucune connexion détectée sur l'application"
                          }
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 ${
                            appPresence.state === "online"
                              ? "border-emerald-400/35 bg-emerald-500/12 text-emerald-200"
                              : appPresence.state === "recent"
                                ? "border-sky-400/30 bg-sky-500/10 text-sky-200"
                                : "border-white/[0.08] bg-white/[0.03] text-[#9fb2cc]"
                          }`}
                        >
                          <Tv className="h-2.5 w-2.5 shrink-0 opacity-80" />
                          <span className="font-medium text-white/75">App</span>
                          <span className="tabular-nums">{appPresence.label}</span>
                        </span>

                        <span
                          title={
                            item.vip_last_login_at
                              ? `Dernière connexion sur l'espace VIP : ${formatShortDate(item.vip_last_login_at)}`
                              : "Aucune connexion enregistrée sur l'espace VIP"
                          }
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 ${
                            vipPresence.state === "online"
                              ? "border-emerald-400/35 bg-emerald-500/12 text-emerald-200"
                              : vipPresence.state === "recent"
                                ? "border-[#7dede5]/35 bg-[#7dede5]/10 text-[#c8f4ff]"
                                : "border-white/[0.08] bg-white/[0.03] text-[#9fb2cc]"
                          }`}
                        >
                          <Crown className="h-2.5 w-2.5 shrink-0 opacity-80" />
                          <span className="font-medium text-white/75">VIP</span>
                          <span className="tabular-nums">{vipPresence.label}</span>
                        </span>
                      </div>
                    </div>

                    {/* Right: Remaining time, expiry & quick message button */}
                    <div className="flex items-center justify-between gap-3 sm:shrink-0 sm:gap-3.5">
                      <div className="flex flex-1 items-center justify-between gap-3 sm:flex-none sm:flex-col sm:items-end sm:gap-1">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-white tabular-nums">
                          <Clock className="h-3 w-3 text-[#7dede5]" />
                          {remLabel}
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-20 overflow-hidden rounded-full bg-white/[0.08]">
                            <div
                              className={`h-full rounded-full bg-gradient-to-r ${meta.barCls}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="text-[10px] text-[#6e7e99]">
                            fin {formatShortDate(item.expires_at)}
                          </span>
                        </div>
                      </div>

                      {(item.tier === "24h" || item.tier === "48h") && item.device_id && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleSendFollowup(item);
                          }}
                          disabled={sendingFollowupKey === item.key}
                          title={
                            sentFollowupNotice?.key === item.key
                              ? `Message envoyé (${sentFollowupNotice.lang})`
                              : "Envoyer un message chaleureux dans sa langue (continuer l'aventure)"
                          }
                          aria-label={`Envoyer un message de suite à ${displayName}`}
                          className={`flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border px-2.5 text-[11px] font-semibold transition disabled:opacity-55 ${
                            sentFollowupNotice?.key === item.key
                              ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                              : "border-orange-400/30 bg-orange-500/12 text-orange-100 hover:border-orange-400/60 hover:bg-orange-500/22 hover:text-white"
                          }`}
                        >
                          {sendingFollowupKey === item.key ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : sentFollowupNotice?.key === item.key ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              <span className="hidden sm:inline">{sentFollowupNotice.lang}</span>
                            </>
                          ) : (
                            <>
                              <Send className="h-3.5 w-3.5" />
                              <span className="hidden sm:inline">Relancer</span>
                            </>
                          )}
                        </button>
                      )}

                      {canMessage && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleOpenMessaging(item);
                          }}
                          disabled={isOpeningMsg}
                          title="Ouvrir sa messagerie VIP"
                          aria-label={`Ouvrir la messagerie de ${displayName}`}
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#7dede5]/25 bg-[#7dede5]/10 text-[#c8f4ff] transition hover:border-[#7dede5]/55 hover:bg-[#7dede5]/20 hover:text-white disabled:opacity-55"
                        >
                          {isOpeningMsg ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <MessageSquare className="h-4 w-4" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </section>
  );
}

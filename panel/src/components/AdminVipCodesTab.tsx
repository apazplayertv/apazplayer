"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { CountryFlag } from "@/components/CountryFlag";
import {
  Activity,
  Ban,
  BarChart3,
  Check,
  Clock,
  Copy,
  ExternalLink,
  KeyRound,
  Link2,
  Mail,
  Monitor,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Smartphone,
  Tablet,
  Trash2,
  Users,
} from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";

interface VipCodeRow {
  id: string;
  code: string;
  label: string;
  max_uses: number | null;
  uses_count: number;
  expires_at: string | null;
  revoked: boolean;
  last_used_at: string | null;
  created_at: string;
}

interface MemberAggRow {
  key: string;
  device_id: string | null;
  code: string;
  mac_address: string | null;
  platform: string | null;
  app_version: string | null;
  country_code: string | null;
  city: string | null;
  effective_status: string | null;
  days_remaining: number | null;
  playlists_count?: number;
  local_sources_count?: number;
  local_xtream_count?: number;
  local_m3u_count?: number;
  note: string;
  login_count: number;
  first_login_at: string;
  last_login_at: string;
  last_ip: string | null;
  last_device_type: string | null;
}

interface RecentVipEvent {
  id: string;
  kind: "member" | "vip_code";
  code: string;
  device_id: string | null;
  mac_address: string | null;
  label: string;
  platform: string | null;
  country: string | null;
  city: string | null;
  device_type: string | null;
  ip_address: string | null;
  created_at: string;
}

interface VipMemberStats {
  summary: {
    total_logins: number;
    member_logins: number;
    code_logins: number;
    unique_members: number;
    unique_all: number;
    logins_today: number;
    logins_24h: number;
    logins_7d: number;
    unique_7d: number;
    total_devices: number;
    adoption_rate: number;
    by_device_type: {
      mobile: number;
      desktop: number;
      tablet: number;
      unknown: number;
    };
  };
  daily_14d: Array<{
    date: string;
    label: string;
    logins: number;
    unique_members: number;
  }>;
  members: MemberAggRow[];
  recent_events: RecentVipEvent[];
}

interface AdminVipCodesTabProps {
  onSelectDevice?: (deviceId: string) => void;
}

function countryCodeToFlag(code: string | null): string {
  if (!code || !/^[A-Z]{2}$/i.test(code)) return "🌍";
  return code
    .toUpperCase()
    .split("")
    .map((c) => String.fromCodePoint(127397 + c.charCodeAt(0)))
    .join("");
}

function formatRelativeTime(iso: string | null): string {
  if (!iso) return "—";
  const diffMin = Math.floor((Date.now() - Date.parse(iso)) / 60_000);
  if (!Number.isFinite(diffMin)) return "—";
  if (diffMin < 2) return "À l'instant";
  if (diffMin < 60) return `Il y a ${diffMin} min`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `Il y a ${diffH} h`;
  const diffD = Math.floor(diffH / 24);
  if (diffD < 30) return `Il y a ${diffD} j`;
  return formatDateTime(iso);
}

function formatPlatformShort(platform: string | null, version?: string | null): string {
  if (!platform) return "—";
  if (/vega/i.test(version || "")) return "Vega OS";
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

function DeviceTypeIcon({ type }: { type: string | null }) {
  if (type === "mobile") {
    return (
      <span title="Mobile" className="inline-flex items-center text-[#7dede5]">
        <Smartphone className="h-3.5 w-3.5" />
      </span>
    );
  }
  if (type === "tablet") {
    return (
      <span title="Tablette" className="inline-flex items-center text-[#c8f4ff]">
        <Tablet className="h-3.5 w-3.5" />
      </span>
    );
  }
  if (type === "desktop") {
    return (
      <span title="Ordinateur" className="inline-flex items-center text-[#8e9bb5]">
        <Monitor className="h-3.5 w-3.5" />
      </span>
    );
  }
  return null;
}

function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function getMemberPlaylistInfo(m: MemberAggRow): {
  active: boolean;
  label: string;
  title: string;
  known: boolean;
} {
  const portal = m.playlists_count || 0;
  const local = m.local_sources_count || 0;
  const xtream = m.local_xtream_count || 0;
  const m3u = m.local_m3u_count || 0;
  const total = Math.max(portal, local);
  const title = `Sources locales : ${local} (${xtream} Xtream, ${m3u} M3U) · Portail : ${portal}`;

  if (!m.effective_status && total === 0) {
    return { active: false, label: "—", title: "Appareil non trouvé", known: false };
  }
  if (total === 0) {
    return { active: false, label: "Aucune", title, known: true };
  }
  if (xtream > 0 && m3u > 0) {
    return { active: true, label: `${total} (${xtream} Xtream, ${m3u} M3U)`, title, known: true };
  }
  if (xtream > 0 && m3u === 0 && xtream === total) {
    return { active: true, label: `${xtream} Xtream`, title, known: true };
  }
  if (m3u > 0 && xtream === 0 && m3u === total) {
    return { active: true, label: `${m3u} M3U`, title, known: true };
  }
  if (local > 0) {
    return { active: true, label: `${total} source${total > 1 ? "s" : ""}`, title, known: true };
  }
  return { active: true, label: `${portal} playlist${portal > 1 ? "s" : ""}`, title, known: true };
}

function getCodeStatus(row: VipCodeRow): { label: string; cls: string } {
  if (row.revoked) {
    return { label: "Révoqué", cls: "border-red-500/35 bg-red-500/12 text-red-300" };
  }
  if (row.expires_at && Date.parse(row.expires_at) <= Date.now()) {
    return { label: "Expiré", cls: "border-amber-400/35 bg-amber-400/12 text-amber-300" };
  }
  if (row.max_uses !== null && row.uses_count >= row.max_uses) {
    return { label: "Épuisé", cls: "border-white/20 bg-white/8 text-[#8e9bb5]" };
  }
  return { label: "Actif", cls: "border-emerald-400/35 bg-emerald-400/12 text-emerald-300" };
}

export function AdminVipCodesTab({ onSelectDevice }: AdminVipCodesTabProps) {
  const [codes, setCodes] = useState<VipCodeRow[]>([]);
  const [memberStats, setMemberStats] = useState<VipMemberStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [tableMissing, setTableMissing] = useState(false);
  const [error, setError] = useState("");
  const [memberView, setMemberView] = useState<"members" | "feed">("members");
  const [memberSearch, setMemberSearch] = useState("");
  const [playlistFilter, setPlaylistFilter] = useState<"all" | "with" | "without">("all");
  const [hoveredDayIdx, setHoveredDayIdx] = useState<number | null>(null);

  const [label, setLabel] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [clientMac, setClientMac] = useState("");
  const [inviteLang, setInviteLang] = useState("fr");
  const [customCode, setCustomCode] = useState("");
  const [expiresHours, setExpiresHours] = useState<string>("720");
  const [maxUses, setMaxUses] = useState<string>("");
  const [creating, setCreating] = useState(false);
  const [lastCreated, setLastCreated] = useState<(VipCodeRow & { email_sent?: boolean; client_email?: string }) | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadCodes = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/vip-codes");
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Erreur lors du chargement des codes VIP.");
        return;
      }
      setCodes(data.codes || []);
      setMemberStats(data.member_stats || null);
      setTableMissing(Boolean(data.table_missing));
    } catch {
      setError("Erreur réseau.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCodes();
  }, [loadCodes]);

  function buildMagicUrl(code: string): string {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    return `${origin}/vip?code=${encodeURIComponent(code)}`;
  }

  function copyText(text: string, key: string) {
    navigator.clipboard?.writeText(text);
    setCopiedId(key);
    setTimeout(() => setCopiedId((cur) => (cur === key ? null : cur)), 2000);
  }

  async function submitCreate(sendEmail: boolean) {
    setCreating(true);
    setError("");
    try {
      const effectiveLabel =
        label.trim() || [clientEmail.trim(), clientMac.trim()].filter(Boolean).join(" · ");
      const res = await fetch("/api/admin/vip-codes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: effectiveLabel,
          custom_code: customCode.trim(),
          expires_in_hours: expiresHours === "never" ? null : Number(expiresHours),
          max_uses: maxUses ? Number(maxUses) : null,
          client_email: clientEmail.trim(),
          mac_address: clientMac.trim(),
          lang: inviteLang,
          send_email: sendEmail,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Impossible de créer le code.");
        return;
      }
      setLastCreated({
        ...data.code,
        email_sent: Boolean(data.email_sent),
        client_email: clientEmail.trim(),
      });
      setLabel("");
      setClientEmail("");
      setClientMac("");
      setCustomCode("");
      await loadCodes();
    } catch {
      setError("Erreur réseau.");
    } finally {
      setCreating(false);
    }
  }

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    void submitCreate(Boolean(clientEmail.trim()));
  }

  async function handleToggleRevoke(row: VipCodeRow) {
    try {
      const res = await fetch("/api/admin/vip-codes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: row.id, revoked: !row.revoked }),
      });
      if (res.ok) await loadCodes();
    } catch {
      // ignore
    }
  }

  async function handleDelete(row: VipCodeRow) {
    if (!window.confirm(`Supprimer définitivement le code VIP ${row.code} ?`)) return;
    try {
      const res = await fetch(`/api/admin/vip-codes?id=${encodeURIComponent(row.id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        await loadCodes();
      } else {
        const err = await res.json().catch(() => ({}));
        console.error("[AdminVipCodesTab] delete failed:", err.error || res.status);
      }
    } catch (err) {
      console.error("[AdminVipCodesTab] delete error:", err);
    }
  }

  const playlistCountsSummary = useMemo(() => {
    let withPlaylist = 0;
    let withoutPlaylist = 0;
    for (const m of memberStats?.members || []) {
      const info = getMemberPlaylistInfo(m);
      if (!info.known) continue;
      if (info.active) withPlaylist++;
      else withoutPlaylist++;
    }
    return { withPlaylist, withoutPlaylist };
  }, [memberStats]);

  const filteredMembers = useMemo(() => {
    const list = memberStats?.members || [];
    const q = memberSearch.trim().toLowerCase();
    return list.filter((m) => {
      if (playlistFilter !== "all") {
        const info = getMemberPlaylistInfo(m);
        if (playlistFilter === "with" && !info.active) return false;
        if (playlistFilter === "without" && (!info.known || info.active)) return false;
      }
      if (!q) return true;
      return `${m.code} ${m.mac_address || ""} ${m.note || ""} ${m.country_code || ""} ${m.city || ""} ${m.platform || ""} ${m.last_ip || ""}`
        .toLowerCase()
        .includes(q);
    });
  }, [memberStats, memberSearch, playlistFilter]);

  const maxDayLogins = useMemo(() => {
    const days = memberStats?.daily_14d || [];
    return Math.max(1, ...days.map((d) => d.logins));
  }, [memberStats]);

  return (
    <section className="space-y-5">
      {/* Member Space Analytics */}
      <div className="glass-card rounded-2xl border border-[#7dede5]/20 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-white">
              <BarChart3 className="h-4 w-4 text-[#7dede5]" />
              Statistiques — Connexions Espace Membre (/vip)
            </h2>
            <p className="mt-0.5 text-xs text-[#8e9bb5]">
              Suivi en temps réel des membres qui se connectent avec leur code membre (APZ-…) ou un code VIP.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadCodes}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-[#c5d9e8] hover:bg-white/10"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Actualiser
            </button>
            <a
              href="/vip"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#7dede5]/35 bg-[#7dede5]/10 px-3.5 py-1.5 text-xs font-semibold text-[#c8f4ff] hover:bg-[#7dede5]/20"
            >
              Ouvrir /vip
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>

        {/* 4 KPI cards */}
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#8e9bb5]">
              <span>Membres uniques</span>
              <Users className="h-4 w-4 text-[#7dede5]" />
            </div>
            <div className="mt-1.5 text-2xl font-extrabold text-white">
              {memberStats?.summary.unique_members ?? "—"}
            </div>
            <div className="mt-1 text-[11px] text-[#7dede5]">
              {memberStats
                ? `${memberStats.summary.adoption_rate}% du parc (${memberStats.summary.total_devices} appareils)`
                : "Chargement…"}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#8e9bb5]">
              <span>Connexions totales</span>
              <Activity className="h-4 w-4 text-[#40baff]" />
            </div>
            <div className="mt-1.5 text-2xl font-extrabold text-white">
              {memberStats?.summary.total_logins ?? "—"}
            </div>
            <div className="mt-1 text-[11px] text-[#8e9bb5]">
              {memberStats
                ? `${memberStats.summary.member_logins} code membre · ${memberStats.summary.code_logins} code VIP`
                : "Chargement…"}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#8e9bb5]">
              <span>Dernières 24 heures</span>
              <Clock className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-1.5 text-2xl font-extrabold text-emerald-300">
              {memberStats?.summary.logins_24h ?? "—"}
            </div>
            <div className="mt-1 text-[11px] text-[#8e9bb5]">
              {memberStats
                ? `dont ${memberStats.summary.logins_today} aujourd'hui`
                : "Chargement…"}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <div className="flex items-center justify-between text-[11px] font-semibold text-[#8e9bb5]">
              <span>7 derniers jours</span>
              <KeyRound className="h-4 w-4 text-amber-300" />
            </div>
            <div className="mt-1.5 text-2xl font-extrabold text-white">
              {memberStats?.summary.logins_7d ?? "—"}
            </div>
            <div className="mt-1 text-[11px] text-[#8e9bb5]">
              {memberStats
                ? `${memberStats.summary.unique_7d} membre${memberStats.summary.unique_7d > 1 ? "s" : ""} unique${memberStats.summary.unique_7d > 1 ? "s" : ""}`
                : "Chargement…"}
            </div>
          </div>
        </div>

        {/* 14-day activity bar chart */}
        {memberStats && memberStats.daily_14d.length > 0 && (
          <div className="mt-4 rounded-2xl border border-white/8 bg-white/[0.02] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#c5d9e8]">
                Activité /vip sur 14 jours
              </span>
              <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#8e9bb5]">
                {hoveredDayIdx !== null && memberStats.daily_14d[hoveredDayIdx] ? (
                  <span className="font-semibold text-[#7dede5]">
                    {memberStats.daily_14d[hoveredDayIdx].label} :{" "}
                    {memberStats.daily_14d[hoveredDayIdx].logins} connexion
                    {memberStats.daily_14d[hoveredDayIdx].logins > 1 ? "s" : ""} (
                    {memberStats.daily_14d[hoveredDayIdx].unique_members} unique
                    {memberStats.daily_14d[hoveredDayIdx].unique_members > 1 ? "s" : ""})
                  </span>
                ) : (
                  <>
                    {memberStats.summary.by_device_type.mobile > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Smartphone className="h-3 w-3 text-[#7dede5]" />
                        {memberStats.summary.by_device_type.mobile} mobile
                      </span>
                    )}
                    {memberStats.summary.by_device_type.desktop > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Monitor className="h-3 w-3 text-[#40baff]" />
                        {memberStats.summary.by_device_type.desktop} PC
                      </span>
                    )}
                    {memberStats.summary.by_device_type.tablet > 0 && (
                      <span className="inline-flex items-center gap-1">
                        <Tablet className="h-3 w-3 text-[#c8f4ff]" />
                        {memberStats.summary.by_device_type.tablet} tablette
                      </span>
                    )}
                  </>
                )}
              </div>
            </div>

            <div className="mt-3 flex h-24 items-end gap-1.5">
              {memberStats.daily_14d.map((day, idx) => {
                const pctH = day.logins > 0 ? Math.max(12, Math.round((day.logins / maxDayLogins) * 100)) : 4;
                const isHovered = hoveredDayIdx === idx;
                return (
                  <div
                    key={day.date}
                    onMouseEnter={() => setHoveredDayIdx(idx)}
                    onMouseLeave={() => setHoveredDayIdx(null)}
                    className="group flex flex-1 flex-col items-center gap-1"
                  >
                    <div className="flex h-20 w-full items-end justify-center">
                      <div
                        style={{ height: `${pctH}%` }}
                        className={`w-full max-w-[26px] rounded-t-md transition-all ${
                          day.logins > 0
                            ? isHovered
                              ? "bg-[#7dede5]"
                              : "bg-gradient-to-t from-[#40baff]/70 to-[#7dede5]/90"
                            : "bg-white/8"
                        }`}
                      />
                    </div>
                    <span className="text-[9px] text-[#8e9bb5]">
                      {idx % 2 === 0 || idx === memberStats.daily_14d.length - 1 ? day.label.split(" ")[0] : ""}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Members vs Live feed switcher */}
        <div className="mt-5 overflow-hidden rounded-2xl border border-white/10">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-white/[0.02] px-4 py-3">
            <div className="inline-flex rounded-xl border border-white/10 bg-white/[0.03] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setMemberView("members")}
                className={`rounded-lg px-3 py-1.5 font-semibold transition ${
                  memberView === "members"
                    ? "bg-[#7dede5]/20 text-[#c8f4ff]"
                    : "text-[#8e9bb5] hover:text-white"
                }`}
              >
                Membres connectés ({memberStats?.members.length ?? 0})
              </button>
              <button
                type="button"
                onClick={() => setMemberView("feed")}
                className={`rounded-lg px-3 py-1.5 font-semibold transition ${
                  memberView === "feed"
                    ? "bg-[#7dede5]/20 text-[#c8f4ff]"
                    : "text-[#8e9bb5] hover:text-white"
                }`}
              >
                Historique des connexions ({memberStats?.recent_events.length ?? 0})
              </button>
            </div>

            {memberView === "members" && (
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-xl border border-white/10 bg-white/[0.03] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setPlaylistFilter("all")}
                    className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                      playlistFilter === "all"
                        ? "bg-white/15 text-white"
                        : "text-[#8e9bb5] hover:text-white"
                    }`}
                  >
                    Tous
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlaylistFilter("with")}
                    className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                      playlistFilter === "with"
                        ? "bg-emerald-400/20 text-emerald-300"
                        : "text-[#8e9bb5] hover:text-emerald-300"
                    }`}
                  >
                    Avec playlist ({playlistCountsSummary.withPlaylist})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlaylistFilter("without")}
                    className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                      playlistFilter === "without"
                        ? "bg-amber-400/20 text-amber-300"
                        : "text-[#8e9bb5] hover:text-amber-300"
                    }`}
                  >
                    Sans ({playlistCountsSummary.withoutPlaylist})
                  </button>
                </div>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8e9bb5]" />
                  <input
                    type="text"
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    placeholder="Filtrer code, MAC, pays, IP…"
                    className="input-apaz rounded-xl py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-[#8e9bb5]/70"
                  />
                </div>
              </div>
            )}
          </div>

          {memberView === "members" ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/8 bg-white/[0.02] text-[11px] uppercase tracking-wider text-[#8e9bb5]">
                  <tr>
                    <th className="px-4 py-2.5">Code membre</th>
                    <th className="px-4 py-2.5">Appareil / MAC</th>
                    <th className="px-4 py-2.5">Pays & Plateforme</th>
                    <th className="px-4 py-2.5">Licence</th>
                    <th className="px-4 py-2.5">Playlist</th>
                    <th className="px-4 py-2.5">Connexions</th>
                    <th className="px-4 py-2.5">Dernière connexion</th>
                    <th className="px-4 py-2.5">IP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  {filteredMembers.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-[#8e9bb5]">
                        {loading
                          ? "Chargement des statistiques membres…"
                          : memberSearch || playlistFilter !== "all"
                            ? "Aucun membre ne correspond à ce filtre."
                            : "Aucune connexion par code membre enregistrée pour le moment."}
                      </td>
                    </tr>
                  ) : (
                    filteredMembers.map((m) => {
                      const pl = getMemberPlaylistInfo(m);
                      return (
                      <tr
                        key={m.key}
                        onClick={() => {
                          if (m.device_id && onSelectDevice) onSelectDevice(m.device_id);
                        }}
                        className={
                          m.device_id && onSelectDevice
                            ? "cursor-pointer transition hover:bg-white/[0.04]"
                            : "hover:bg-white/[0.02]"
                        }
                      >
                        <td className="px-4 py-2.5 font-mono font-bold text-[#7dede5]">
                          {m.code || "—"}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-mono text-white">{m.mac_address || "—"}</div>
                          {m.note && (
                            <div className="mt-0.5 max-w-[200px] truncate text-[10px] text-[#8e9bb5]">
                              {m.note}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-[#c5d9e8]">
                          <div className="flex items-center gap-1.5">
                            <CountryFlag code={m.country_code} width={16} />
                            <span>{m.city || m.country_code || "—"}</span>
                          </div>
                          <div className="mt-0.5 text-[10px] text-[#8e9bb5]">
                            {formatPlatformShort(m.platform, m.app_version)}
                            {m.app_version ? ` · v${m.app_version}` : ""}
                          </div>
                        </td>
                        <td className="px-4 py-2.5">
                          {m.effective_status ? (
                            <StatusBadge status={m.effective_status} />
                          ) : (
                            <span className="text-[#8e9bb5]">—</span>
                          )}
                        </td>
                        <td className="px-4 py-2.5">
                          {!pl.known ? (
                            <span className="text-[#8e9bb5]" title={pl.title}>—</span>
                          ) : pl.active ? (
                            <span
                              title={pl.title}
                              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-emerald-400/35 bg-emerald-400/12 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300"
                            >
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                              {pl.label}
                            </span>
                          ) : (
                            <span
                              title={pl.title}
                              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300"
                            >
                              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                              Aucune
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#7dede5]/30 bg-[#7dede5]/10 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#c8f4ff]">
                            ×{m.login_count}
                          </span>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="flex items-center gap-1.5 text-white">
                            <DeviceTypeIcon type={m.last_device_type} />
                            <span>{formatRelativeTime(m.last_login_at)}</span>
                          </div>
                          <div className="mt-0.5 text-[10px] text-[#8e9bb5]">
                            {formatDateTime(m.last_login_at)}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-[#8e9bb5]">
                          {m.last_ip || "—"}
                        </td>
                      </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/8 bg-white/[0.02] text-[11px] uppercase tracking-wider text-[#8e9bb5]">
                  <tr>
                    <th className="px-4 py-2.5">Date</th>
                    <th className="px-4 py-2.5">Type</th>
                    <th className="px-4 py-2.5">Code</th>
                    <th className="px-4 py-2.5">MAC / Client</th>
                    <th className="px-4 py-2.5">Lieu & Support</th>
                    <th className="px-4 py-2.5">IP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  {(memberStats?.recent_events || []).length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-[#8e9bb5]">
                        {loading ? "Chargement…" : "Aucune connexion récente."}
                      </td>
                    </tr>
                  ) : (
                    (memberStats?.recent_events || []).map((ev) => (
                      <tr
                        key={ev.id}
                        onClick={() => {
                          if (ev.device_id && onSelectDevice) onSelectDevice(ev.device_id);
                        }}
                        className={
                          ev.device_id && onSelectDevice
                            ? "cursor-pointer transition hover:bg-white/[0.04]"
                            : "hover:bg-white/[0.02]"
                        }
                      >
                        <td className="px-4 py-2.5">
                          <div className="text-white">{formatRelativeTime(ev.created_at)}</div>
                          <div className="text-[10px] text-[#8e9bb5]">
                            {formatDateTime(ev.created_at)}
                          </div>
                        </td>
                        <td className="px-4 py-2.5">
                          {ev.kind === "member" ? (
                            <span className="inline-flex rounded-full border border-[#7dede5]/35 bg-[#7dede5]/12 px-2 py-0.5 text-[10px] font-bold text-[#c8f4ff]">
                              Code membre
                            </span>
                          ) : (
                            <span className="inline-flex rounded-full border border-amber-400/35 bg-amber-400/12 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                              Code VIP
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 font-mono font-bold text-[#c8f4ff]">
                          {ev.code || "—"}
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-mono text-white">{ev.mac_address || "—"}</div>
                          {ev.label && (
                            <div className="max-w-[200px] truncate text-[10px] text-[#8e9bb5]">
                              {ev.label}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-[#c5d9e8]">
                          <div className="flex items-center gap-1.5">
                            <CountryFlag code={ev.country} width={16} />
                            <span>{ev.city || ev.country || "—"}</span>
                            <DeviceTypeIcon type={ev.device_type} />
                          </div>
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px] text-[#8e9bb5]">
                          {ev.ip_address || "—"}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {tableMissing && (
        <div className="rounded-2xl border border-amber-400/40 bg-amber-400/10 p-4 text-xs text-amber-200">
          <strong>Migration SQL requise :</strong> Exécutez le fichier{" "}
          <code className="rounded bg-black/40 px-1.5 py-0.5 text-[#7dede5]">
            supabase/migrations/007_vip_access_codes.sql
          </code>{" "}
          dans votre SQL Editor Supabase pour activer les codes VIP individuels par client.
        </div>
      )}

      {/* Generator card */}
      <div className="glass-card rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-white">
              <KeyRound className="h-4 w-4 text-[#7dede5]" />
              Générateur d&apos;accès privé /vip (1 code par client)
            </h2>
            <p className="mt-0.5 text-xs text-[#8e9bb5]">
              Créez un code unique ou un lien magique pour chaque client. Révocable à tout moment en 1 clic.
            </p>
          </div>
          <a
            href="/vip"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-[#7dede5]/35 bg-[#7dede5]/10 px-3.5 py-1.5 text-xs font-semibold text-[#c8f4ff] hover:bg-[#7dede5]/20"
          >
            Ouvrir /vip
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        <form onSubmit={handleCreate} className="mt-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Prénom / note (ex: Karim - Maroc)"
              maxLength={120}
              className="input-apaz rounded-xl px-3.5 py-2.5 text-xs text-white placeholder:text-[#8e9bb5]/70"
            />
            <input
              type="email"
              value={clientEmail}
              onChange={(e) => setClientEmail(e.target.value)}
              placeholder="E-mail client (optionnel — envoi auto)"
              maxLength={160}
              className="input-apaz rounded-xl px-3.5 py-2.5 text-xs text-white placeholder:text-[#8e9bb5]/70"
            />
            <input
              type="text"
              value={clientMac}
              onChange={(e) => setClientMac(e.target.value.toUpperCase())}
              placeholder="MAC à pré-remplir (optionnel)"
              maxLength={17}
              className="input-apaz rounded-xl px-3.5 py-2.5 font-mono text-xs text-[#c8f4ff] placeholder:text-[#8e9bb5]/70"
            />
            <select
              value={inviteLang}
              onChange={(e) => setInviteLang(e.target.value)}
              className="input-apaz rounded-xl px-3.5 py-2.5 text-xs text-white"
            >
              <option value="fr" className="bg-[#081326]">Langue e-mail : Français</option>
              <option value="en" className="bg-[#081326]">Langue e-mail : English</option>
              <option value="es" className="bg-[#081326]">Langue e-mail : Español</option>
              <option value="pt" className="bg-[#081326]">Langue e-mail : Português</option>
              <option value="ar" className="bg-[#081326]">Langue e-mail : العربية</option>
            </select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <select
              value={expiresHours}
              onChange={(e) => setExpiresHours(e.target.value)}
              className="input-apaz rounded-xl px-3.5 py-2.5 text-xs text-white"
            >
              <option value="24" className="bg-[#081326]">Valable 24 heures</option>
              <option value="48" className="bg-[#081326]">Valable 48 heures</option>
              <option value="168" className="bg-[#081326]">Valable 7 jours</option>
              <option value="720" className="bg-[#081326]">Valable 30 jours</option>
              <option value="never" className="bg-[#081326]">Sans expiration</option>
            </select>
            <select
              value={maxUses}
              onChange={(e) => setMaxUses(e.target.value)}
              className="input-apaz rounded-xl px-3.5 py-2.5 text-xs text-white"
            >
              <option value="" className="bg-[#081326]">Accès illimités</option>
              <option value="1" className="bg-[#081326]">1 accès unique</option>
              <option value="3" className="bg-[#081326]">3 accès max</option>
              <option value="5" className="bg-[#081326]">5 accès max</option>
            </select>
            <input
              type="text"
              value={customCode}
              onChange={(e) => setCustomCode(e.target.value.toUpperCase())}
              placeholder="Code perso (optionnel)"
              maxLength={24}
              className="input-apaz rounded-xl px-3.5 py-2.5 font-mono text-xs text-[#c8f4ff] placeholder:text-[#8e9bb5]/70"
            />
            <button
              type="submit"
              disabled={creating || tableMissing}
              className="btn-apaz inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs"
            >
              {clientEmail.trim() ? <Mail className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {creating
                ? "En cours…"
                : clientEmail.trim()
                ? "Générer & Envoyer l'e-mail"
                : "Générer le code"}
            </button>
          </div>
        </form>

        {error && (
          <div className="mt-3 rounded-xl border border-red-500/35 bg-red-500/10 px-3.5 py-2 text-xs text-red-200">
            {error}
          </div>
        )}

        {lastCreated && (
          <div className="mt-4 flex flex-col justify-between gap-3 rounded-2xl border border-emerald-400/35 bg-emerald-400/10 p-4 sm:flex-row sm:items-center">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                {lastCreated.email_sent
                  ? `✅ E-mail d'invitation envoyé à ${lastCreated.client_email}`
                  : `Code prêt à envoyer${lastCreated.label ? ` — ${lastCreated.label}` : ""}`}
              </div>
              <div className="mt-1 font-mono text-base font-extrabold text-white">
                {lastCreated.code}
              </div>
              <div className="mt-0.5 text-[11px] text-emerald-100/80">
                {buildMagicUrl(lastCreated.code)}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => copyText(buildMagicUrl(lastCreated.code), "last-link")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#7dede5] px-3.5 py-2 text-xs font-bold text-[#02101f] hover:opacity-90"
              >
                {copiedId === "last-link" ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
                {copiedId === "last-link" ? "Lien copié !" : "Copier lien direct"}
              </button>
              <button
                type="button"
                onClick={() =>
                  copyText(
                    `Voici votre accès privé aux bouquets et offres :\n${buildMagicUrl(lastCreated.code)}\nCode d'accès : ${lastCreated.code}`,
                    "last-msg"
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/20"
              >
                {copiedId === "last-msg" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedId === "last-msg" ? "Message copié !" : "Copier invitation"}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Codes table */}
      <div className="glass-card overflow-hidden rounded-2xl">
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-3.5">
          <span className="text-xs font-bold uppercase tracking-wider text-[#8e9bb5]">
            Codes générés ({codes.length})
          </span>
          <button
            type="button"
            onClick={loadCodes}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs text-[#c5d9e8] hover:bg-white/10"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Actualiser
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/8 bg-white/[0.02] text-[11px] uppercase tracking-wider text-[#8e9bb5]">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Client / Note</th>
                <th className="px-4 py-3">Statut</th>
                <th className="px-4 py-3">Utilisations</th>
                <th className="px-4 py-3">Expiration</th>
                <th className="px-4 py-3">Dernier accès</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/8">
              {codes.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-[#8e9bb5]">
                    {loading ? "Chargement…" : "Aucun code VIP généré pour le moment."}
                  </td>
                </tr>
              ) : (
                codes.map((row) => {
                  const st = getCodeStatus(row);
                  return (
                    <tr key={row.id} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3 font-mono font-bold text-[#c8f4ff]">{row.code}</td>
                      <td className="px-4 py-3 text-white">{row.label || "—"}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${st.cls}`}>
                          {st.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-[#c5d9e8]">
                        {row.uses_count} / {row.max_uses ?? "∞"}
                      </td>
                      <td className="px-4 py-3 text-[#8e9bb5]">
                        {row.expires_at ? formatDateTime(row.expires_at) : "Illimité"}
                      </td>
                      <td className="px-4 py-3 text-[#8e9bb5]">
                        {formatDateTime(row.last_used_at)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => copyText(buildMagicUrl(row.code), row.id)}
                            title="Copier le lien magique"
                            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-[#c8f4ff] hover:bg-white/12"
                          >
                            {copiedId === row.id ? <Check className="h-3 w-3 text-emerald-300" /> : <Link2 className="h-3 w-3" />}
                            Lien
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleRevoke(row)}
                            title={row.revoked ? "Réactiver" : "Révoquer"}
                            className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-[#c5d9e8] hover:bg-white/12"
                          >
                            {row.revoked ? <RotateCcw className="h-3.5 w-3.5 text-emerald-300" /> : <Ban className="h-3.5 w-3.5 text-amber-300" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(row)}
                            title="Supprimer"
                            className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-red-300 hover:bg-red-500/15"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

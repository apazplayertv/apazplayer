"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  ChevronDown,
  Download,
  Globe2,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Zap,
} from "lucide-react";
import { CountryFlag } from "@/components/CountryFlag";

interface SecuritySettings {
  enabled: boolean;
  mode: "block" | "log";
  block_bogon: boolean;
  block_datacenter: boolean;
  block_proxy: boolean;
  block_tor: boolean;
  block_vpn: boolean;
  block_abuser: boolean;
  block_crawler: boolean;
  block_government: boolean;
  block_business: boolean;
  block_education: boolean;
  allowed_countries: string[];
  fail_open: boolean;
  protect_handshake: boolean;
  cache_ttl_hours: number;
  rate_limit_max: number;
  rate_limit_window_sec: number;
}

interface SecurityRule {
  id: string;
  kind: "allow_ip" | "block_ip" | "block_asn";
  value: string;
  note: string;
  created_by: string | null;
  created_at: string;
}

interface SecurityEvent {
  id: string;
  ip: string;
  action: "allow" | "block" | "would_block" | "rate_limited";
  reason: string;
  risk_score: number;
  flags: string[];
  network_type: string;
  country_code: string | null;
  city: string | null;
  asn: number | null;
  org: string | null;
  method: string;
  path: string;
  user_agent: string | null;
  source: string;
  created_at: string;
}

interface StoreReviewIp {
  ip: string;
  vendor: string;
  reason: string;
  country_code: string | null;
  city: string | null;
  platform: string;
  last_seen_at: string;
  mac_address: string;
}

interface SecurityOverview {
  schema_ready: boolean;
  api_key_configured: boolean;
  settings: SecuritySettings;
  rules: SecurityRule[];
  kpis: {
    total_events: number;
    blocked_count: number;
    would_block_count: number;
    rate_limited_count: number;
    allowed_count: number;
    datacenter_count: number;
    vpn_proxy_tor_count: number;
    government_count: number;
    crawler_abuser_count: number;
    store_bots_count: number;
    unique_blocked_ips: number;
    block_rate_pct: number;
  };
  threat_breakdown: Array<{ key: string; label: string; count: number }>;
  top_blocked_ips: Array<{
    ip: string;
    count: number;
    country_code: string | null;
    org: string | null;
    last_reason: string;
    last_seen_at: string;
  }>;
  events: SecurityEvent[];
  store_review_ips: StoreReviewIp[];
}

interface IpCheckResult {
  ok: boolean;
  ip: string;
  private: boolean;
  classification: {
    country_code: string | null;
    city: string | null;
    asn: number | null;
    company_name: string | null;
    network_type: string;
    risk_score: number;
    is_mobile: boolean;
    is_datacenter: boolean;
    is_vpn: boolean;
    is_proxy: boolean;
    is_tor: boolean;
    is_abuser: boolean;
    is_crawler: boolean;
    cached?: boolean;
  } | null;
  decision: {
    allow: boolean;
    reason: string;
    flags: string[];
  };
}

function countryFlag(code: string | null): string {
  if (!code || !/^[A-Z]{2}$/i.test(code)) return "🌐";
  return code
    .toUpperCase()
    .split("")
    .map((c) => String.fromCodePoint(127397 + c.charCodeAt(0)))
    .join("");
}

function formatRelative(iso: string): string {
  const diffSec = Math.floor((Date.now() - Date.parse(iso)) / 1000);
  if (!Number.isFinite(diffSec) || diffSec < 5) return "À l'instant";
  if (diffSec < 60) return `Il y a ${diffSec} s`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `Il y a ${diffMin} min`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `Il y a ${diffH} h`;
  return new Date(iso).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

function flagBadgeClass(flag: string): string {
  switch (flag) {
    case "TOR":
    case "GOVERNMENT":
    case "ABUSER":
    case "DENYLIST":
      return "border-rose-400/35 bg-rose-500/15 text-rose-200";
    case "DATACENTER":
    case "PROXY":
    case "RATE_LIMIT":
      return "border-amber-400/35 bg-amber-500/15 text-amber-200";
    case "VPN":
    case "CRAWLER":
    case "GEO_BLOCK":
      return "border-purple-400/35 bg-purple-500/15 text-purple-200";
    case "MOBILE":
    case "RESIDENTIAL":
    case "ALLOWLIST":
      return "border-emerald-400/35 bg-emerald-500/15 text-emerald-200";
    default:
      return "border-white/15 bg-white/[0.06] text-[#c8d8f0]";
  }
}

function riskTone(score: number): string {
  if (score >= 70) return "text-rose-300";
  if (score >= 40) return "text-amber-300";
  return "text-emerald-300";
}

function exportEventsCsv(events: SecurityEvent[]) {
  const header = ["date", "ip", "action", "risk_score", "reason", "flags", "network_type", "country", "city", "asn", "org", "method", "path", "source"];
  const escape = (v: unknown) => `"${String(v ?? "").replaceAll('"', '""')}"`;
  const rows = events.map((e) =>
    [
      e.created_at,
      e.ip,
      e.action,
      e.risk_score,
      e.reason,
      (e.flags || []).join("|"),
      e.network_type,
      e.country_code || "",
      e.city || "",
      e.asn ? `AS${e.asn}` : "",
      e.org || "",
      e.method,
      e.path,
      e.source,
    ]
      .map(escape)
      .join(",")
  );
  const blob = new Blob([[header.join(","), ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `ip-guard-events-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

interface AdminSecurityPanelProps {
  variant: "summary" | "full";
  onOpenFull?: () => void;
}

export function AdminSecurityPanel({ variant, onOpenFull }: AdminSecurityPanelProps) {
  const [data, setData] = useState<SecurityOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);

  const [newRuleKind, setNewRuleKind] = useState<"block_ip" | "allow_ip" | "block_asn">("block_ip");
  const [newRuleValue, setNewRuleValue] = useState("");
  const [newRuleNote, setNewRuleNote] = useState("");
  const [countriesInput, setCountriesInput] = useState("");

  const [checkIpInput, setCheckIpInput] = useState("");
  const [checkingIp, setCheckingIp] = useState(false);
  const [checkResult, setCheckResult] = useState<IpCheckResult | null>(null);
  const [summaryExpanded, setSummaryExpanded] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ filter: variant === "summary" ? "all" : filter, limit: variant === "summary" ? "20" : "150" });
      if (variant === "full" && search.trim()) params.set("q", search.trim());
      const res = await fetch(`/api/admin/security/overview?${params.toString()}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Impossible de charger le module Cybersécurité.");
      } else {
        setData(json as SecurityOverview);
        setCountriesInput(((json.settings?.allowed_countries as string[]) || []).join(", "));
      }
    } catch {
      setError("Erreur réseau lors du chargement du centre sécurité.");
    } finally {
      setLoading(false);
    }
  }, [filter, search, variant]);

  useEffect(() => {
    void load();
  }, [load]);

  const patchSettings = async (patch: Partial<SecuritySettings>) => {
    setSavingSettings(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/security/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const json = await res.json();
      if (!res.ok) {
        setNotice({ kind: "err", text: json.error || "Échec de la mise à jour." });
      } else {
        setNotice({ kind: "ok", text: "Politique IP Guard mise à jour." });
        await load();
      }
    } catch {
      setNotice({ kind: "err", text: "Erreur réseau." });
    } finally {
      setSavingSettings(false);
    }
  };

  const addRule = async (kind: "allow_ip" | "block_ip" | "block_asn", value: string, note = "") => {
    setNotice(null);
    try {
      const res = await fetch("/api/admin/security/rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, value, note }),
      });
      const json = await res.json();
      if (!res.ok) {
        setNotice({ kind: "err", text: json.error || "Impossible d'ajouter la règle." });
      } else {
        setNotice({ kind: "ok", text: `Règle ajoutée : ${kind === "allow_ip" ? "Autorisée" : kind === "block_asn" ? "ASN bloqué" : "Bloquée"} (${json.rule?.value || value}).` });
        setNewRuleValue("");
        setNewRuleNote("");
        await load();
      }
    } catch {
      setNotice({ kind: "err", text: "Erreur réseau." });
    }
  };

  const deleteRule = async (id: string) => {
    setNotice(null);
    try {
      const res = await fetch("/api/admin/security/rules", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const json = await res.json();
      if (!res.ok) {
        setNotice({ kind: "err", text: json.error || "Suppression impossible." });
      } else {
        setNotice({ kind: "ok", text: "Règle supprimée." });
        await load();
      }
    } catch {
      setNotice({ kind: "err", text: "Erreur réseau." });
    }
  };

  const runIpCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkIpInput.trim()) return;
    setCheckingIp(true);
    setCheckResult(null);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/security/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ip: checkIpInput.trim(), forceRefresh: true }),
      });
      const json = await res.json();
      if (!res.ok) {
        setNotice({ kind: "err", text: json.error || "Analyse IP impossible." });
      } else {
        setCheckResult(json as IpCheckResult);
      }
    } catch {
      setNotice({ kind: "err", text: "Erreur réseau." });
    } finally {
      setCheckingIp(false);
    }
  };

  const purgeEvents = async (days: number) => {
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/security/events?days=${days}`, { method: "DELETE" });
      const json = await res.json();
      if (!res.ok) {
        setNotice({ kind: "err", text: json.error || "Purge impossible." });
      } else {
        setNotice({ kind: "ok", text: days === 0 ? "Historique purgé." : `Événements de plus de ${days} jours supprimés.` });
        await load();
      }
    } catch {
      setNotice({ kind: "err", text: "Erreur réseau." });
    }
  };

  const maxThreatCount = useMemo(() => {
    if (!data?.threat_breakdown?.length) return 1;
    return Math.max(1, ...data.threat_breakdown.map((t) => t.count));
  }, [data]);

  const recentSuspicious = useMemo(() => {
    if (!data) return [];
    const blocked = data.events.filter((e) => e.action !== "allow").slice(0, 5);
    return blocked;
  }, [data]);

  if (variant === "summary") {
    return (
      <section className="admin-glass-card admin-surface-card rounded-3xl border border-[var(--mint)]/25 p-5 backdrop-blur-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[var(--mint)]/30 bg-[var(--mint)]/12 text-[var(--mint)]">
              {data?.settings.enabled && data?.settings.mode === "block" ? (
                <ShieldCheck className="h-5 w-5" />
              ) : (
                <ShieldAlert className="h-5 w-5 text-amber-300" />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold text-white">Centre Cybersécurité &amp; IP Guard</h2>
                {data && (
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                      !data.schema_ready
                        ? "border-amber-400/35 bg-amber-500/15 text-amber-200"
                        : data.settings.enabled && data.settings.mode === "block"
                          ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-200"
                          : "border-cyan-400/35 bg-cyan-500/15 text-cyan-200"
                    }`}
                  >
                    {!data.schema_ready
                      ? "Migration SQL requise"
                      : !data.settings.enabled
                        ? "Désactivé"
                        : data.settings.mode === "block"
                          ? "Blocage actif"
                          : "Mode test"}
                  </span>
                )}
                {data && !summaryExpanded && (
                  <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium tabular-nums text-[#8ea4c2]">
                    {data.kpis.blocked_count} bloquée{data.kpis.blocked_count > 1 ? "s" : ""} · {data.kpis.total_events} analysées
                  </span>
                )}
              </div>
              {summaryExpanded && (
                <p className="text-xs text-[#8ea4c2]">
                  Filtrage automatique via ipapi.is : autorise 4G/5G &amp; box particuliers, bloque datacenter, VPN, proxy, Tor, bots et gov.
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-[#c8d8f0] hover:bg-white/[0.08]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Actualiser
            </button>
            {onOpenFull && (
              <button
                type="button"
                onClick={onOpenFull}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--mint)]/35 bg-[var(--mint)]/15 px-3.5 py-1.5 text-xs font-semibold text-[var(--ice)] hover:bg-[var(--mint)]/25"
              >
                <Shield className="h-3.5 w-3.5" />
                Ouvrir la sécurité
              </button>
            )}
            <button
              type="button"
              onClick={() => setSummaryExpanded((prev) => !prev)}
              aria-expanded={summaryExpanded}
              className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-[#c8d8f0] hover:bg-white/[0.08]"
            >
              {summaryExpanded ? "Réduire" : "Déplier"}
              <ChevronDown
                className={`h-3.5 w-3.5 transition-transform duration-200 ${summaryExpanded ? "rotate-180" : ""}`}
              />
            </button>
          </div>
        </div>

        {summaryExpanded && error && (
          <div className="mt-3 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            {error}
          </div>
        )}

        {summaryExpanded && data && (
          <>
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
              <div className="rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3 py-2.5">
                <div className="text-[11px] text-[#7f95b4]">Analysées (7j)</div>
                <div className="mt-0.5 text-lg font-bold tabular-nums text-white">{data.kpis.total_events}</div>
              </div>
              <div className="rounded-2xl border border-rose-400/20 bg-rose-500/[0.07] px-3 py-2.5">
                <div className="text-[11px] text-rose-200/80">Bloquées auto</div>
                <div className="mt-0.5 text-lg font-bold tabular-nums text-rose-200">{data.kpis.blocked_count}</div>
                {data.kpis.would_block_count > 0 && (
                  <div className="text-[10px] text-amber-200/90">
                    + {data.kpis.would_block_count} en mode test
                  </div>
                )}
              </div>
              <div className="rounded-2xl border border-amber-400/20 bg-amber-500/[0.07] px-3 py-2.5">
                <div className="text-[11px] text-amber-200/80">Datacenter</div>
                <div className="mt-0.5 text-lg font-bold tabular-nums text-amber-200">{data.kpis.datacenter_count}</div>
              </div>
              <div className="rounded-2xl border border-purple-400/20 bg-purple-500/[0.07] px-3 py-2.5">
                <div className="text-[11px] text-purple-200/80">VPN / Proxy / Tor</div>
                <div className="mt-0.5 text-lg font-bold tabular-nums text-purple-200">{data.kpis.vpn_proxy_tor_count}</div>
              </div>
              <div className="rounded-2xl border border-rose-400/20 bg-rose-500/[0.05] px-3 py-2.5">
                <div className="text-[11px] text-rose-200/80">Gov / Bots</div>
                <div className="mt-0.5 text-lg font-bold tabular-nums text-rose-200">
                  {data.kpis.government_count + data.kpis.crawler_abuser_count}
                </div>
              </div>
              <div className="rounded-2xl border border-cyan-400/20 bg-cyan-500/[0.07] px-3 py-2.5">
                <div className="text-[11px] text-cyan-200/80">Bots Stores QA</div>
                <div className="mt-0.5 text-lg font-bold tabular-nums text-cyan-200">{data.kpis.store_bots_count}</div>
              </div>
            </div>

            {recentSuspicious.length > 0 && (
              <div className="mt-4 space-y-1.5">
                <div className="text-[11px] font-medium uppercase tracking-wider text-[#7f95b4]">
                  Dernières IP étranges / blocages
                </div>
                {recentSuspicious.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <CountryFlag code={ev.country_code} width={16} />
                      <span className="font-mono font-semibold text-white">{ev.ip}</span>
                      {ev.org && <span className="text-[#8ea4c2]">{ev.org}</span>}
                      <span
                        className={`rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${
                          ev.action === "would_block"
                            ? "border-amber-400/35 bg-amber-500/15 text-amber-200"
                            : ev.action === "rate_limited"
                              ? "border-orange-400/35 bg-orange-500/15 text-orange-200"
                              : "border-rose-400/35 bg-rose-500/15 text-rose-200"
                        }`}
                      >
                        {ev.action === "would_block"
                          ? "LOG ONLY"
                          : ev.action === "rate_limited"
                            ? "429"
                            : "BLOQUÉ"}
                      </span>
                      {(ev.flags || []).slice(0, 3).map((f) => (
                        <span key={f} className={`rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${flagBadgeClass(f)}`}>
                          {f}
                        </span>
                      ))}
                    </div>
                    <div className="flex items-center gap-2 text-[11px]">
                      <span className={`font-semibold tabular-nums ${riskTone(ev.risk_score)}`}>Score {ev.risk_score}</span>
                      <span className="text-[#7f95b4]">{formatRelative(ev.created_at)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {recentSuspicious.length === 0 && data.store_review_ips.length > 0 && (
              <div className="mt-4 rounded-xl border border-cyan-400/20 bg-cyan-500/[0.06] px-3 py-2 text-xs text-cyan-100">
                {data.store_review_ips.length} IP de datacenter / QA Stores déjà repérées (Google, Apple, Amazon, Samsung, LG) — visibles dans l&apos;onglet Sécurité.
              </div>
            )}
          </>
        )}
      </section>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header bar */}
      <section className="admin-glass-card rounded-3xl border border-[#7dede5]/25 bg-gradient-to-br from-[#0e2038]/85 via-[#071122]/85 to-[#060c1a]/90 p-5 backdrop-blur-2xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#7dede5]/30 bg-[#7dede5]/12 text-[#7dede5]">
              <Shield className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">Centre Cybersécurité &amp; IP Guard</h1>
              <p className="text-xs text-[#8ea4c2]">
                Surveillance temps réel des IP étranges, blocages automatiques et politiques réseau (4G/5G &amp; box particuliers prioritaires).
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {data?.schema_ready && (
              <>
                <button
                  type="button"
                  disabled={savingSettings}
                  onClick={() => void patchSettings({ enabled: !data.settings.enabled })}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    data.settings.enabled
                      ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                      : "border-white/15 bg-white/[0.05] text-[#9fb2cc] hover:bg-white/[0.1]"
                  }`}
                >
                  {data.settings.enabled ? "Protection ON" : "Protection OFF"}
                </button>
                <button
                  type="button"
                  disabled={savingSettings}
                  onClick={() => void patchSettings({ mode: data.settings.mode === "block" ? "log" : "block" })}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    data.settings.mode === "block"
                      ? "border-rose-400/35 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25"
                      : "border-amber-400/35 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
                  }`}
                >
                  {data.settings.mode === "block" ? "Blocage automatique actif" : "Mode test (log-only)"}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => void load()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-[#c8d8f0] hover:bg-white/[0.08]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Actualiser
            </button>
            <button
              type="button"
              disabled={!data?.events?.length}
              onClick={() => data && exportEventsCsv(data.events)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-[#c8d8f0] hover:bg-white/[0.08] disabled:opacity-40"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
          </div>
        </div>

        {notice && (
          <div
            className={`mt-4 flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
              notice.kind === "ok"
                ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-200"
                : "border-rose-400/30 bg-rose-500/10 text-rose-200"
            }`}
          >
            {notice.kind === "ok" ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
            <span>{notice.text}</span>
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
            {error}
          </div>
        )}

        {data && !data.schema_ready && (
          <div className="mt-4 rounded-2xl border border-amber-400/35 bg-amber-500/10 p-4 text-xs text-amber-100">
            <div className="flex items-center gap-2 font-semibold">
              <AlertTriangle className="h-4 w-4 text-amber-300" />
              Migration Supabase requise pour activer le journal et les règles en base
            </div>
            <p className="mt-1 text-amber-100/80">
              Exécute le fichier <code className="rounded bg-black/30 px-1.5 py-0.5">panel/supabase/migrations/021_ip_guard.sql</code> dans Supabase SQL Editor. Les IP de QA Stores déjà repérées sont affichées ci-dessous dès maintenant.
            </p>
          </div>
        )}

        {data && !data.api_key_configured && (
          <div className="mt-3 rounded-xl border border-cyan-400/25 bg-cyan-500/[0.07] px-3.5 py-2 text-[11px] text-cyan-100">
            Astuce : ajoute la variable d&apos;environnement <code className="rounded bg-black/30 px-1">IPAPI_IS_KEY</code> sur Vercel pour augmenter fortement le quota d&apos;analyses <code className="rounded bg-black/30 px-1">ipapi.is</code>.
          </div>
        )}
      </section>

      {data && (
        <>
          {/* KPIs */}
          <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <div className="admin-glass-card rounded-2xl border border-white/10 bg-[#081224]/80 p-4">
              <div className="text-[11px] text-[#8ea4c2]">Requêtes analysées (7j)</div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-white">{data.kpis.total_events}</div>
              <div className="mt-1 text-[11px] text-[#7f95b4]">{data.kpis.allowed_count} autorisées</div>
            </div>
            <div className="admin-glass-card rounded-2xl border border-rose-400/25 bg-rose-500/[0.08] p-4">
              <div className="text-[11px] text-rose-200/80">Bloquées automatiquement</div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-rose-200">{data.kpis.blocked_count}</div>
              <div className="mt-1 text-[11px] text-rose-200/70">{data.kpis.block_rate_pct}% du trafic analysé</div>
            </div>
            <div className="admin-glass-card rounded-2xl border border-amber-400/25 bg-amber-500/[0.08] p-4">
              <div className="text-[11px] text-amber-200/80">Datacenter / Cloud</div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-amber-200">{data.kpis.datacenter_count}</div>
              <div className="mt-1 text-[11px] text-amber-200/70">{data.kpis.unique_blocked_ips} IP uniques bloquées</div>
            </div>
            <div className="admin-glass-card rounded-2xl border border-purple-400/25 bg-purple-500/[0.08] p-4">
              <div className="text-[11px] text-purple-200/80">VPN / Proxy / Tor</div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-purple-200">{data.kpis.vpn_proxy_tor_count}</div>
              <div className="mt-1 text-[11px] text-purple-200/70">Réseaux d&apos;anonymisation</div>
            </div>
            <div className="admin-glass-card rounded-2xl border border-rose-400/20 bg-rose-500/[0.05] p-4">
              <div className="text-[11px] text-rose-200/80">Gov / Crawlers / Abus</div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-rose-200">
                {data.kpis.government_count + data.kpis.crawler_abuser_count}
              </div>
              <div className="mt-1 text-[11px] text-rose-200/70">Gov : {data.kpis.government_count} · Bots : {data.kpis.crawler_abuser_count}</div>
            </div>
            <div className="admin-glass-card rounded-2xl border border-cyan-400/25 bg-cyan-500/[0.08] p-4">
              <div className="text-[11px] text-cyan-200/80">Bots / QA Stores</div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-cyan-200">{data.kpis.store_bots_count}</div>
              <div className="mt-1 text-[11px] text-cyan-200/70">Google, Apple, Amazon…</div>
            </div>
          </section>

          {/* Breakdown + Live IP checker */}
          <section className="grid gap-4 lg:grid-cols-2">
            <div className="admin-glass-card rounded-3xl border border-white/10 bg-[#081224]/80 p-5">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                <Zap className="h-4 w-4 text-[#7dede5]" />
                Répartition des menaces détectées
              </h2>
              <div className="mt-4 space-y-2.5">
                {data.threat_breakdown.map((item) => {
                  const pct = Math.round((item.count / maxThreatCount) * 100);
                  return (
                    <div key={item.key} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[#c8d8f0]">{item.label}</span>
                        <span className="font-semibold tabular-nums text-white">{item.count}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-white/[0.06]">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#7dede5] to-rose-400 transition-all"
                          style={{ width: `${item.count > 0 ? Math.max(4, pct) : 0}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="admin-glass-card rounded-3xl border border-white/10 bg-[#081224]/80 p-5">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                <Globe2 className="h-4 w-4 text-[#7dede5]" />
                Scanner / tester une adresse IP
              </h2>
              <p className="mt-1 text-xs text-[#8ea4c2]">
                Vérifie immédiatement si une IP est résidentielle, mobile 4G/5G, datacenter, VPN, proxy, Tor ou gouvernementale.
              </p>
              <form onSubmit={runIpCheck} className="mt-4 flex gap-2">
                <input
                  value={checkIpInput}
                  onChange={(e) => setCheckIpInput(e.target.value)}
                  placeholder="Ex: 1.1.1.1 ou 82.120.1.1"
                  className="flex-1 rounded-xl border border-white/15 bg-black/30 px-3 py-2 font-mono text-xs text-white placeholder-[#6f85a4] focus:border-[#7dede5]/50 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={checkingIp || !checkIpInput.trim()}
                  className="rounded-xl border border-[#7dede5]/35 bg-[#7dede5]/15 px-4 py-2 text-xs font-semibold text-[#c8fffb] hover:bg-[#7dede5]/25 disabled:opacity-50"
                >
                  {checkingIp ? "Analyse…" : "Analyser"}
                </button>
              </form>

              {checkResult && (
                <div className="mt-4 rounded-2xl border border-white/10 bg-black/25 p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <CountryFlag code={checkResult.classification?.country_code} width={18} />
                      <span className="font-mono text-sm font-bold text-white">{checkResult.ip}</span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                          checkResult.decision.allow
                            ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-200"
                            : "border-rose-400/35 bg-rose-500/15 text-rose-200"
                        }`}
                      >
                        {checkResult.decision.allow ? "AUTORISÉE" : "BLOQUÉE"}
                      </span>
                    </div>
                    {checkResult.classification && (
                      <span className={`font-bold tabular-nums ${riskTone(checkResult.classification.risk_score)}`}>
                        Score {checkResult.classification.risk_score}/100
                      </span>
                    )}
                  </div>
                  {checkResult.classification && (
                    <div className="mt-2 space-y-1 text-[#b7c7df]">
                      <div>Opérateur : <span className="text-white">{checkResult.classification.company_name || "Inconnu"}</span> {checkResult.classification.asn ? `(AS${checkResult.classification.asn})` : ""}</div>
                      <div>Type réseau : <span className="text-white">{checkResult.classification.network_type}</span> · Raison : <span className="text-white">{checkResult.decision.reason}</span></div>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {checkResult.decision.flags.map((f) => (
                          <span key={f} className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${flagBadgeClass(f)}`}>
                            {f}
                          </span>
                        ))}
                      </div>
                      {data.schema_ready && (
                        <div className="flex gap-2 pt-2">
                          <button
                            type="button"
                            onClick={() => void addRule("block_ip", checkResult.ip, "Bloqué depuis le scanner")}
                            className="rounded-lg border border-rose-400/30 bg-rose-500/15 px-2.5 py-1 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/25"
                          >
                            Bloquer cette IP
                          </button>
                          <button
                            type="button"
                            onClick={() => void addRule("allow_ip", checkResult.ip, "Autorisé depuis le scanner")}
                            className="rounded-lg border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/25"
                          >
                            Mettre en allowlist
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* Events table */}
          <section className="admin-glass-card rounded-3xl border border-white/10 bg-[#081224]/80 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-white">Journal des IP étranges &amp; blocages automatiques</h2>
                <p className="text-xs text-[#8ea4c2]">Derniers 7 jours · {data.events.length} événement(s) affiché(s)</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#7f95b4]" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="IP, pays, ASN, opérateur..."
                    className="rounded-xl border border-white/15 bg-black/30 py-1.5 pl-8 pr-3 text-xs text-white placeholder-[#6f85a4] focus:border-[#7dede5]/50 focus:outline-none"
                  />
                </div>
                {data.schema_ready && (
                  <button
                    type="button"
                    onClick={() => void purgeEvents(7)}
                    className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs text-[#b7c7df] hover:bg-white/[0.08]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Purger &gt;7j
                  </button>
                )}
              </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {[
                { id: "all", label: "Tous" },
                { id: "blocked", label: "Bloqués" },
                { id: "would_block", label: "Mode test" },
                { id: "datacenter", label: "Datacenter" },
                { id: "vpn", label: "VPN/Proxy/Tor" },
                { id: "gov", label: "Gov" },
                { id: "bots", label: "Bots/Abus" },
                { id: "allowed", label: "Autorisés" },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilter(f.id)}
                  className={`rounded-full border px-3 py-1 text-[11px] font-medium transition ${
                    filter === f.id
                      ? "border-[#7dede5]/45 bg-[#7dede5]/18 text-[#c8fffb]"
                      : "border-white/10 bg-white/[0.03] text-[#9fb2cc] hover:bg-white/[0.07]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-xs">
                <thead className="border-b border-white/10 text-[11px] uppercase tracking-wider text-[#7f95b4]">
                  <tr>
                    <th className="py-2 pr-3">Heure</th>
                    <th className="py-2 pr-3">IP / Pays</th>
                    <th className="py-2 pr-3">Opérateur / ASN</th>
                    <th className="py-2 pr-3">Risque &amp; Flags</th>
                    <th className="py-2 pr-3">Action</th>
                    <th className="py-2 pr-3">Route</th>
                    <th className="py-2 text-right">Règle rapide</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {data.events.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-[#7f95b4]">
                        Aucun événement IP Guard enregistré pour ce filtre.
                      </td>
                    </tr>
                  ) : (
                    data.events.map((ev) => (
                      <tr key={ev.id} className="hover:bg-white/[0.025]">
                        <td className="py-2.5 pr-3 whitespace-nowrap text-[#8ea4c2]">{formatRelative(ev.created_at)}</td>
                        <td className="py-2.5 pr-3 whitespace-nowrap">
                          <CountryFlag code={ev.country_code} width={16} className="mr-1.5 align-middle" />
                          <span className="font-mono font-semibold text-white">{ev.ip}</span>
                          {ev.city && <div className="text-[10px] text-[#7f95b4]">{ev.city}{ev.country_code ? `, ${ev.country_code}` : ""}</div>}
                        </td>
                        <td className="py-2.5 pr-3">
                          <div className="max-w-[200px] truncate text-[#d7e5f8]">{ev.org || ev.network_type}</div>
                          {ev.asn && <div className="font-mono text-[10px] text-[#7f95b4]">AS{ev.asn}</div>}
                        </td>
                        <td className="py-2.5 pr-3">
                          <div className="flex flex-wrap items-center gap-1">
                            <span className={`mr-1 font-bold tabular-nums ${riskTone(ev.risk_score)}`}>{ev.risk_score}</span>
                            <span
                        className={`rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${
                          ev.action === "would_block"
                            ? "border-amber-400/35 bg-amber-500/15 text-amber-200"
                            : ev.action === "rate_limited"
                              ? "border-orange-400/35 bg-orange-500/15 text-orange-200"
                              : "border-rose-400/35 bg-rose-500/15 text-rose-200"
                        }`}
                      >
                        {ev.action === "would_block"
                          ? "LOG ONLY"
                          : ev.action === "rate_limited"
                            ? "429"
                            : "BLOQUÉ"}
                      </span>
                      {(ev.flags || []).slice(0, 3).map((f) => (
                              <span key={f} className={`rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${flagBadgeClass(f)}`}>
                                {f}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 whitespace-nowrap">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                              ev.action === "block" || ev.action === "rate_limited"
                                ? "border-rose-400/35 bg-rose-500/15 text-rose-200"
                                : ev.action === "would_block"
                                  ? "border-amber-400/35 bg-amber-500/15 text-amber-200"
                                  : "border-emerald-400/35 bg-emerald-500/15 text-emerald-200"
                            }`}
                          >
                            {ev.action === "block"
                              ? "Bloqué"
                              : ev.action === "rate_limited"
                                ? "429 Rafale"
                                : ev.action === "would_block"
                                  ? "Test"
                                  : "Autorisé"}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-[11px] text-[#9fb2cc]">
                          {ev.method} {ev.path}
                        </td>
                        <td className="py-2.5 text-right whitespace-nowrap">
                          {data.schema_ready && (
                            <div className="inline-flex gap-1">
                              <button
                                type="button"
                                onClick={() => void addRule("allow_ip", ev.ip, "Autorisé depuis le journal")}
                                className="rounded-lg border border-emerald-400/25 bg-emerald-500/10 px-2 py-1 text-[10px] font-semibold text-emerald-200 hover:bg-emerald-500/20"
                              >
                                Autoriser
                              </button>
                              <button
                                type="button"
                                onClick={() => void addRule("block_ip", ev.ip, "Bloqué depuis le journal")}
                                className="rounded-lg border border-rose-400/25 bg-rose-500/10 px-2 py-1 text-[10px] font-semibold text-rose-200 hover:bg-rose-500/20"
                              >
                                Bloquer
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Store QA bots detected from devices */}
          {data.store_review_ips.length > 0 && (
            <section className="admin-glass-card rounded-3xl border border-cyan-400/20 bg-[#081224]/80 p-5">
              <h2 className="text-sm font-semibold text-white">IP de Datacenters / QA Stores repérées sur les appareils</h2>
              <p className="mt-1 text-xs text-[#8ea4c2]">
                Détectées via les plages Google, Amazon, Apple, Samsung et LG (conservées en observation par défaut pour éviter de bloquer la validation des stores).
              </p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {data.store_review_ips.map((s) => (
                  <div key={s.ip} className="rounded-2xl border border-white/10 bg-black/25 p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-white">
                        <CountryFlag code={s.country_code} width={16} />
                        <span>{s.ip}</span>
                      </span>
                      <span className="rounded-full border border-cyan-400/35 bg-cyan-500/15 px-2 py-0.5 text-[10px] font-semibold text-cyan-200">
                        {s.vendor}
                      </span>
                    </div>
                    <div className="mt-1 truncate text-[11px] text-[#8ea4c2]">{s.reason}</div>
                    <div className="mt-1 flex items-center justify-between text-[10px] text-[#7f95b4]">
                      <span>{s.platform} · {formatRelative(s.last_seen_at)}</span>
                      {data.schema_ready && (
                        <button
                          type="button"
                          onClick={() => void addRule("block_ip", s.ip, `Store QA ${s.vendor}`)}
                          className="text-rose-300 hover:underline"
                        >
                          Bloquer
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Rules + Settings */}
          <section className="grid gap-4 lg:grid-cols-2">
            <div className="admin-glass-card rounded-3xl border border-white/10 bg-[#081224]/80 p-5">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                <Ban className="h-4 w-4 text-rose-300" />
                Listes Allowlist / Denylist / ASN bloqués
              </h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void addRule(newRuleKind, newRuleValue, newRuleNote);
                }}
                className="mt-3 grid gap-2 sm:grid-cols-[130px_1fr_1fr_auto]"
              >
                <select
                  value={newRuleKind}
                  onChange={(e) => setNewRuleKind(e.target.value as "block_ip" | "allow_ip" | "block_asn")}
                  className="rounded-xl border border-white/15 bg-[#0a1528] px-2.5 py-2 text-xs text-white"
                >
                  <option value="block_ip">Bloquer IP/CIDR</option>
                  <option value="allow_ip">Autoriser IP/CIDR</option>
                  <option value="block_asn">Bloquer ASN</option>
                </select>
                <input
                  value={newRuleValue}
                  onChange={(e) => setNewRuleValue(e.target.value)}
                  placeholder={newRuleKind === "block_asn" ? "Ex: 16509" : "Ex: 203.0.113.10"}
                  className="rounded-xl border border-white/15 bg-black/30 px-3 py-2 font-mono text-xs text-white placeholder-[#6f85a4]"
                />
                <input
                  value={newRuleNote}
                  onChange={(e) => setNewRuleNote(e.target.value)}
                  placeholder="Note optionnelle"
                  className="rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-xs text-white placeholder-[#6f85a4]"
                />
                <button
                  type="submit"
                  disabled={!data.schema_ready || !newRuleValue.trim()}
                  className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#7dede5]/35 bg-[#7dede5]/15 px-3 py-2 text-xs font-semibold text-[#c8fffb] hover:bg-[#7dede5]/25 disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Ajouter
                </button>
              </form>

              <div className="mt-4 max-h-64 space-y-1.5 overflow-y-auto pr-1">
                {data.rules.length === 0 ? (
                  <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-4 text-center text-xs text-[#7f95b4]">
                    Aucune règle manuelle configurée.
                  </div>
                ) : (
                  data.rules.map((r) => (
                    <div key={r.id} className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3 py-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                            r.kind === "allow_ip"
                              ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-200"
                              : r.kind === "block_asn"
                                ? "border-amber-400/35 bg-amber-500/15 text-amber-200"
                                : "border-rose-400/35 bg-rose-500/15 text-rose-200"
                          }`}
                        >
                          {r.kind === "allow_ip" ? "ALLOW" : r.kind === "block_asn" ? "ASN" : "BLOCK"}
                        </span>
                        <span className="font-mono font-semibold text-white">{r.kind === "block_asn" ? `AS${r.value}` : r.value}</span>
                        {r.created_by === "auto-guard" && (
                          <span className="rounded-full border border-cyan-400/35 bg-cyan-500/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-cyan-200">
                            AUTO
                          </span>
                        )}
                        {r.note && <span className="text-[#8ea4c2]">· {r.note}</span>}
                      </div>
                      <button
                        type="button"
                        onClick={() => void deleteRule(r.id)}
                        className="rounded-lg p-1 text-[#8ea4c2] hover:bg-rose-500/15 hover:text-rose-200"
                        title="Supprimer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="admin-glass-card rounded-3xl border border-white/10 bg-[#081224]/80 p-5">
              <h2 className="text-sm font-semibold text-white">Politiques de blocage automatique</h2>
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {(
                  [
                    ["block_datacenter", "Bloquer Datacenter / Cloud"],
                    ["block_vpn", "Bloquer VPN"],
                    ["block_proxy", "Bloquer Proxies"],
                    ["block_tor", "Bloquer Tor"],
                    ["block_government", "Bloquer IP Gouvernementales"],
                    ["block_abuser", "Bloquer Abus / Scanners"],
                    ["block_crawler", "Bloquer Crawlers / Bots"],
                    ["block_bogon", "Bloquer IP Bogon"],
                    ["block_business", "Bloquer Entreprises (strict)"],
                    ["protect_handshake", "Bloquer aussi /handshake"],
                    ["fail_open", "Fail-open si API hors ligne"],
                  ] as Array<[keyof SecuritySettings, string]>
                ).map(([key, label]) => {
                  const checked = Boolean(data.settings[key]);
                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={!data.schema_ready || savingSettings}
                      onClick={() => void patchSettings({ [key]: !checked })}
                      className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                        checked
                          ? "border-[#7dede5]/35 bg-[#7dede5]/12 text-[#d9fffc]"
                          : "border-white/10 bg-white/[0.03] text-[#9fb2cc]"
                      }`}
                    >
                      <span>{label}</span>
                      <span className={`ml-2 h-2.5 w-2.5 rounded-full ${checked ? "bg-[#7dede5]" : "bg-white/20"}`} />
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                <input
                  value={countriesInput}
                  onChange={(e) => setCountriesInput(e.target.value)}
                  placeholder="Pays autorisés (vide = tous, ex: FR, BE, CH)"
                  className="flex-1 rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-xs text-white placeholder-[#6f85a4]"
                />
                <button
                  type="button"
                  disabled={!data.schema_ready || savingSettings}
                  onClick={() => {
                    const list = countriesInput
                      .split(",")
                      .map((c) => c.trim().toUpperCase())
                      .filter((c) => /^[A-Z]{2}$/.test(c));
                    void patchSettings({ allowed_countries: list });
                  }}
                  className="rounded-xl border border-[#7dede5]/35 bg-[#7dede5]/15 px-3.5 py-2 text-xs font-semibold text-[#c8fffb] hover:bg-[#7dede5]/25 disabled:opacity-40"
                >
                  Appliquer pays
                </button>
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}

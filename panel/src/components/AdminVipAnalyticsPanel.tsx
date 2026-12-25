"use client";

import { useCallback, useEffect, useState } from "react";
import { CountryFlag } from "@/components/CountryFlag";
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Clock,
  Download,
  ExternalLink,
  ListVideo,
  Loader2,
  MousePointerClick,
  RefreshCw,
  RotateCcw,
  Search,
  ShoppingCart,
  Star,
  Trash2,
  Users,
} from "lucide-react";

interface AnalyticsSummary {
  totalEvents: number;
  uniqueSessions: number;
  authenticatedSessions: number;
  anonymousSessions: number;
  uniqueVipCodes: number;
  avgSessionDurationSec: number;
  totalDownloads: number;
  playlistAdds: number;
  playlistDeletes: number;
  catalogueOpens: number;
  reviewsViews: number;
  refundClicks: number;
  checkoutClicks: number;
}

interface DownloadRow {
  target: string;
  count: number;
  unique_sessions: number;
}

interface FunnelStep {
  key: string;
  label: string;
  count: number;
}

interface TopEventRow {
  event_name: string;
  category: string;
  label: string;
  count: number;
  unique_sessions: number;
}

interface SessionRow {
  session_id: string;
  vip_code: string | null;
  device_id: string | null;
  mac_address: string | null;
  is_authenticated: boolean;
  country_code: string | null;
  city: string | null;
  first_seen_at: string;
  last_seen_at: string;
  duration_sec: number;
  events_count: number;
  downloads: string[];
  has_refund_click: boolean;
  has_catalogue: boolean;
  has_reviews: boolean;
  has_playlist_add: boolean;
  has_playlist_delete: boolean;
  has_checkout: boolean;
}

interface EventRow {
  id: string;
  session_id: string;
  vip_code: string | null;
  device_id: string | null;
  mac_address: string | null;
  is_authenticated: boolean;
  event_name: string;
  category: string;
  label: string;
  duration_ms: number | null;
  country_code: string | null;
  city: string | null;
  created_at: string;
}

interface AnalyticsPayload {
  migrationRequired?: boolean;
  range: string;
  excludeTest?: boolean;
  excludedTestEvents?: number;
  summary: AnalyticsSummary | null;
  downloads: DownloadRow[];
  funnel: FunnelStep[];
  topEvents: TopEventRow[];
  sessions: SessionRow[];
  recentEvents: EventRow[];
}

type RangeKey = "24h" | "7d" | "30d" | "all";
type SubView = "sessions" | "events";

const DOWNLOAD_LABELS: Record<string, string> = {
  android: "Android APK",
  windows: "Windows (Setup .exe)",
  windows_portable: "Windows (Portable)",
  ps5: "PlayStation 5 (.zip)",
  ps5_pkg: "PlayStation 5 (.pkg)",
  downloader_code: "Code Downloader (8012916)",
  downloader_link: "Lien Downloader",
  aftv_url: "Lien aftv.news",
};

const EVENT_LABELS: Record<string, string> = {
  vip_page_view: "Ouverture /vip",
  vip_login_success: "Connexion VIP réussie",
  vip_logout: "Déconnexion VIP",
  session_end: "Fin de session",
  tab_change: "Changement d'onglet",
  catalogue_open: "Catalogue ouvert",
  catalogue_page_view: "Page catalogue vue",
  catalogue_close: "Catalogue fermé",
  reviews_view: "Avis consultés",
  review_submit: "Avis déposé",
  downloads_section_open: "Section téléchargements ouverte",
  app_download_click: "Téléchargement app",
  downloader_code_copy: "Code Downloader copié",
  downloader_link_copy: "Lien téléchargement copié",
  share_message_copy: "Message partage copié",
  playlist_add: "Playlist ajoutée",
  playlist_edit: "Playlist modifiée",
  playlist_delete: "Playlist supprimée",
  playlist_form_open: "Formulaire playlist ouvert",
  playlist_form_error: "Erreur ajout playlist",
  playlist_form_abandon: "Formulaire playlist abandonné",
  qr_landing: "Arrivée via QR code",
  refund_request_click: "Clic demande remboursement",
  cart_add: "Ajout panier",
  checkout_click: "Clic checkout / paiement",
  checkout_canceled: "Retour Stripe annulé",
  checkout_paid: "Retour Stripe payé / validé",
  boutique_open: "Boutique Pass VIP ouverte",
  boutique_close: "Boutique Pass VIP fermée",
  boutique_unlock: "Boutique Pass VIP déverrouillée",
  pack_details_toggle: "Détails Pass VIP ouverts/fermés",
};

function formatDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return "0 s";
  if (sec < 60) return `${sec} s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (m < 60) return s > 0 ? `${m} min ${s} s` : `${m} min`;
  const h = Math.floor(m / 60);
  return `${h} h ${m % 60} min`;
}

function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function countryFlag(code: string | null): string {
  if (!code || !/^[A-Z]{2}$/i.test(code)) return "🌍";
  return code
    .toUpperCase()
    .split("")
    .map((c) => String.fromCodePoint(127397 + c.charCodeAt(0)))
    .join("");
}

export function AdminVipAnalyticsPanel({
  onSelectDevice,
}: {
  onSelectDevice?: (deviceId: string) => void;
}) {
  const [range, setRange] = useState<RangeKey>("7d");
  const [excludeTest, setExcludeTest] = useState<boolean>(true);
  const [category, setCategory] = useState<string>("all");
  const [search, setSearch] = useState<string>("");
  const [subView, setSubView] = useState<SubView>("sessions");
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<AnalyticsPayload | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ range, excludeTest: excludeTest ? "1" : "0" });
      if (category !== "all") params.set("category", category);
      if (search.trim()) params.set("q", search.trim());
      const res = await fetch(`/api/admin/vip-analytics?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Erreur de chargement des analytics VIP.");
        return;
      }
      setData(json as AnalyticsPayload);
    } catch {
      setError("Impossible de charger les analytics VIP.");
    } finally {
      setLoading(false);
    }
  }, [range, excludeTest, category, search]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadData();
    }, search ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [loadData, search]);

  const summary = data?.summary;
  const maxFunnel = Math.max(1, ...(data?.funnel.map((f) => f.count) || [1]));
  const maxDownload = Math.max(1, ...(data?.downloads.map((d) => d.count) || [1]));

  return (
    <section className="glass-card space-y-5 rounded-2xl p-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-400/25 bg-sky-500/10 text-sky-300">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-white">Analytics comportementales VIP</h2>
            <p className="text-xs text-[#8e9bb5]">
              Clics, temps passé, catalogue, avis, playlists, téléchargements & demandes de remboursement.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-white/10 bg-black/30 p-0.5 text-xs">
            {(
              [
                { id: "24h", label: "24h" },
                { id: "7d", label: "7j" },
                { id: "30d", label: "30j" },
                { id: "all", label: "Tout" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRange(opt.id)}
                className={`rounded-lg px-2.5 py-1 font-medium transition ${
                  range === opt.id
                    ? "bg-white/15 text-white"
                    : "text-[#8e9bb5] hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setExcludeTest((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
              excludeTest
                ? "border-emerald-400/35 bg-emerald-500/12 text-emerald-200 hover:bg-emerald-500/20"
                : "border-white/10 bg-white/[0.05] text-[#8e9bb5] hover:text-white"
            }`}
            title="Exclure les IP internes / de test (configurable via VIP_ANALYTICS_EXCLUDED_IPS)"
          >
            <span>
              {excludeTest
                ? `Hors tests${data?.excludedTestEvents ? ` (−${data.excludedTestEvents})` : ""}`
                : "Tests inclus"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-white/10 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Actualiser</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6b7b99]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher code VIP, MAC, session, action, pays..."
            className="w-full rounded-xl border border-white/10 bg-black/30 py-2 pl-9 pr-3 text-xs text-white placeholder:text-[#6b7b99] focus:border-sky-400/40 focus:outline-none"
          />
        </div>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-xl border border-white/10 bg-black/40 px-3 py-2 text-xs text-white focus:border-sky-400/40 focus:outline-none"
        >
          <option value="all">Toutes catégories</option>
          <option value="session">Sessions</option>
          <option value="auth">Connexions</option>
          <option value="catalogue">Catalogue</option>
          <option value="reviews">Avis</option>
          <option value="download">Téléchargements</option>
          <option value="playlist">Playlists</option>
          <option value="commerce">Panier / Checkout</option>
          <option value="refund">Remboursement</option>
          <option value="navigation">Navigation</option>
        </select>
      </div>

      {data?.migrationRequired && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-400/30 bg-amber-500/10 p-4 text-xs text-amber-100">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <div>
            <p className="font-semibold">Migration SQL requise</p>
            <p className="mt-1 text-amber-100/80">
              Exécutez <code className="rounded bg-black/30 px-1.5 py-0.5">supabase/migrations/024_vip_analytics.sql</code> dans Supabase pour activer la collecte et l&apos;affichage des analytics VIP.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      {loading && !data && (
        <div className="flex items-center justify-center py-10 text-xs text-[#8e9bb5]">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Chargement des données...
        </div>
      )}

      {summary && (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
            <KpiCard
              icon={<Users className="h-3.5 w-3.5 text-sky-300" />}
              label="Sessions"
              value={String(summary.uniqueSessions)}
              sub={`${summary.authenticatedSessions} VIP · ${summary.anonymousSessions} anon`}
            />
            <KpiCard
              icon={<Clock className="h-3.5 w-3.5 text-indigo-300" />}
              label="Durée moy."
              value={formatDuration(summary.avgSessionDurationSec)}
              sub={`${summary.uniqueVipCodes} codes VIP`}
            />
            <KpiCard
              icon={<Download className="h-3.5 w-3.5 text-emerald-300" />}
              label="Télécharg."
              value={String(summary.totalDownloads)}
              sub="Apps cliquées"
            />
            <KpiCard
              icon={<BookOpen className="h-3.5 w-3.5 text-cyan-300" />}
              label="Catalogue"
              value={String(summary.catalogueOpens)}
              sub="Ouvertures"
            />
            <KpiCard
              icon={<Star className="h-3.5 w-3.5 text-amber-300" />}
              label="Avis vus"
              value={String(summary.reviewsViews)}
              sub="Consultations"
            />
            <KpiCard
              icon={<ListVideo className="h-3.5 w-3.5 text-teal-300" />}
              label="Playlists +"
              value={String(summary.playlistAdds)}
              sub="Ajouts"
            />
            <KpiCard
              icon={<Trash2 className="h-3.5 w-3.5 text-orange-300" />}
              label="Playlists -"
              value={String(summary.playlistDeletes)}
              sub="Suppressions"
            />
            <KpiCard
              icon={<RotateCcw className={`h-3.5 w-3.5 ${summary.refundClicks > 0 ? "text-rose-300" : "text-[#8e9bb5]"}`} />}
              label="Rembours."
              value={String(summary.refundClicks)}
              sub={`${summary.checkoutClicks} checkouts`}
              alert={summary.refundClicks > 0}
            />
          </div>

          {/* Funnel + Downloads + Top events */}
          <div className="grid gap-4 lg:grid-cols-3">
            {/* Funnel */}
            <div className="rounded-xl border border-white/[0.08] bg-black/25 p-4">
              <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-white">
                <MousePointerClick className="h-3.5 w-3.5 text-sky-300" />
                <span>Parcours (sessions uniques)</span>
              </div>
              <div className="space-y-2.5">
                {data.funnel.map((step) => {
                  const pct = Math.round((step.count / maxFunnel) * 100);
                  const isRefund = step.key === "refund";
                  return (
                    <div key={step.key} className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className={isRefund && step.count > 0 ? "font-semibold text-rose-300" : "text-[#c5d9e8]"}>
                          {step.label}
                        </span>
                        <span className="font-semibold text-white">
                          {step.count}{" "}
                          <span className="font-normal text-[#6b7b99]">({pct}%)</span>
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                        <div
                          className={`h-full rounded-full transition-all ${
                            isRefund ? "bg-rose-400" : "bg-sky-400/80"
                          }`}
                          style={{ width: `${Math.max(step.count > 0 ? 4 : 0, pct)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Downloads breakdown */}
            <div className="rounded-xl border border-white/[0.08] bg-black/25 p-4">
              <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-white">
                <Download className="h-3.5 w-3.5 text-emerald-300" />
                <span>Téléchargements par plateforme</span>
              </div>
              {data.downloads.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#6b7b99]">
                  Aucun téléchargement enregistré sur la période.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {data.downloads.map((d) => {
                    const pct = Math.round((d.count / maxDownload) * 100);
                    return (
                      <div key={d.target} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-[#c5d9e8]">
                            {DOWNLOAD_LABELS[d.target] || d.target}
                          </span>
                          <span className="font-semibold text-white">
                            {d.count}{" "}
                            <span className="font-normal text-[#6b7b99]">
                              ({d.unique_sessions} sess.)
                            </span>
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                          <div
                            className="h-full rounded-full bg-emerald-400/80"
                            style={{ width: `${Math.max(6, pct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Top actions */}
            <div className="rounded-xl border border-white/[0.08] bg-black/25 p-4">
              <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-white">
                <ShoppingCart className="h-3.5 w-3.5 text-amber-300" />
                <span>Top actions & clics</span>
              </div>
              {data.topEvents.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#6b7b99]">
                  Aucun événement sur la période.
                </p>
              ) : (
                <div className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
                  {data.topEvents.map((ev) => (
                    <div
                      key={`${ev.event_name}-${ev.label}`}
                      className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.05] bg-white/[0.02] px-2.5 py-1.5 text-[11px]"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-white">
                          {EVENT_LABELS[ev.event_name] || ev.event_name}
                        </p>
                        {ev.label && (
                          <p className="truncate text-[10px] text-[#7c8ea9]">
                            {DOWNLOAD_LABELS[ev.label] || ev.label}
                          </p>
                        )}
                      </div>
                      <span className="shrink-0 rounded-md bg-white/[0.07] px-2 py-0.5 font-semibold text-white">
                        {ev.count}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Sub-view tabs */}
          <div className="flex items-center justify-between gap-3">
            <div className="inline-flex rounded-xl border border-white/10 bg-black/30 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setSubView("sessions")}
                className={`rounded-lg px-3 py-1.5 font-medium transition ${
                  subView === "sessions"
                    ? "bg-white/15 text-white"
                    : "text-[#8e9bb5] hover:text-white"
                }`}
              >
                Sessions récentes ({data.sessions.length})
              </button>
              <button
                type="button"
                onClick={() => setSubView("events")}
                className={`rounded-lg px-3 py-1.5 font-medium transition ${
                  subView === "events"
                    ? "bg-white/15 text-white"
                    : "text-[#8e9bb5] hover:text-white"
                }`}
              >
                Flux d&apos;événements ({data.recentEvents.length})
              </button>
            </div>
            <span className="text-[11px] text-[#6b7b99]">
              {summary.totalEvents} événements au total
            </span>
          </div>

          {/* Sessions table */}
          {subView === "sessions" && (
            <div className="overflow-x-auto rounded-xl border border-white/[0.08]">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="border-b border-white/[0.08] bg-white/[0.03] text-[10.5px] uppercase tracking-wider text-[#7c8ea9]">
                  <tr>
                    <th className="px-3 py-2.5">Visiteur / VIP</th>
                    <th className="px-3 py-2.5">Pays</th>
                    <th className="px-3 py-2.5">Durée</th>
                    <th className="px-3 py-2.5">Actions clés</th>
                    <th className="px-3 py-2.5">Événements</th>
                    <th className="px-3 py-2.5 text-right">Dernière activité</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {data.sessions.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-3 py-8 text-center text-[#6b7b99]">
                        Aucune session enregistrée pour ces filtres.
                      </td>
                    </tr>
                  ) : (
                    data.sessions.map((s) => (
                      <tr key={s.session_id} className="hover:bg-white/[0.02]">
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2">
                            <span
                              className={`h-2 w-2 rounded-full ${
                                s.is_authenticated ? "bg-emerald-400" : "bg-slate-500"
                              }`}
                            />
                            <div>
                              <div className="flex items-center gap-1.5 font-medium text-white">
                                <span>{s.vip_code || "Anonyme"}</span>
                                {s.device_id && onSelectDevice && (
                                  <button
                                    type="button"
                                    onClick={() => onSelectDevice(s.device_id!)}
                                    title="Voir la fiche appareil"
                                    className="text-sky-300 hover:text-sky-200"
                                  >
                                    <ExternalLink className="h-3 w-3" />
                                  </button>
                                )}
                              </div>
                              <div className="text-[10.5px] text-[#6b7b99]">
                                {s.mac_address || s.session_id}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-[#c5d9e8]">
                          <div className="inline-flex items-center gap-1.5">
                            <CountryFlag code={s.country_code} width={16} />
                            <span>
                              {s.country_code || "—"}
                              {s.city ? <span className="text-[#6b7b99]"> · {s.city}</span> : null}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 font-medium text-white">
                          {formatDuration(s.duration_sec)}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex flex-wrap gap-1">
                            {s.has_refund_click && (
                              <span className="rounded-md border border-rose-400/30 bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-rose-200">
                                Remboursement
                              </span>
                            )}
                            {s.downloads.map((d) => (
                              <span
                                key={d}
                                className="rounded-md border border-emerald-400/25 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] text-emerald-200"
                              >
                                ↓ {DOWNLOAD_LABELS[d] || d}
                              </span>
                            ))}
                            {s.has_playlist_add && (
                              <span className="rounded-md border border-teal-400/25 bg-teal-500/10 px-1.5 py-0.5 text-[10px] text-teal-200">
                                + Playlist
                              </span>
                            )}
                            {s.has_playlist_delete && (
                              <span className="rounded-md border border-orange-400/25 bg-orange-500/10 px-1.5 py-0.5 text-[10px] text-orange-200">
                                - Playlist
                              </span>
                            )}
                            {s.has_catalogue && (
                              <span className="rounded-md border border-cyan-400/25 bg-cyan-500/10 px-1.5 py-0.5 text-[10px] text-cyan-200">
                                Catalogue
                              </span>
                            )}
                            {s.has_reviews && (
                              <span className="rounded-md border border-amber-400/25 bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-200">
                                Avis
                              </span>
                            )}
                            {s.has_checkout && (
                              <span className="rounded-md border border-sky-400/25 bg-sky-500/10 px-1.5 py-0.5 text-[10px] text-sky-200">
                                Panier
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-[#c5d9e8]">{s.events_count}</td>
                        <td className="px-3 py-2.5 text-right text-[#8e9bb5]">
                          {formatDateTime(s.last_seen_at)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {/* Raw events stream */}
          {subView === "events" && (
            <div className="max-h-[420px] overflow-auto rounded-xl border border-white/[0.08]">
              <table className="w-full min-w-[700px] text-left text-xs">
                <thead className="sticky top-0 border-b border-white/[0.08] bg-[#0b1220] text-[10.5px] uppercase tracking-wider text-[#7c8ea9]">
                  <tr>
                    <th className="px-3 py-2.5">Date</th>
                    <th className="px-3 py-2.5">VIP / Appareil</th>
                    <th className="px-3 py-2.5">Action</th>
                    <th className="px-3 py-2.5">Détail</th>
                    <th className="px-3 py-2.5 text-right">Pays</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {data.recentEvents.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-3 py-8 text-center text-[#6b7b99]">
                        Aucun événement enregistré.
                      </td>
                    </tr>
                  ) : (
                    data.recentEvents.map((ev) => (
                      <tr key={ev.id} className="hover:bg-white/[0.02]">
                        <td className="whitespace-nowrap px-3 py-2 text-[#8e9bb5]">
                          {formatDateTime(ev.created_at)}
                        </td>
                        <td className="px-3 py-2">
                          <span className="font-medium text-white">
                            {ev.vip_code || "Anonyme"}
                          </span>
                          {ev.mac_address && (
                            <span className="ml-1.5 text-[10px] text-[#6b7b99]">
                              {ev.mac_address}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={`inline-flex rounded-md px-2 py-0.5 text-[10.5px] font-medium ${
                              ev.event_name === "refund_request_click"
                                ? "bg-rose-500/20 text-rose-200"
                                : ev.category === "download"
                                  ? "bg-emerald-500/15 text-emerald-200"
                                  : ev.category === "playlist"
                                    ? "bg-teal-500/15 text-teal-200"
                                    : "bg-white/[0.06] text-[#d5e3f2]"
                            }`}
                          >
                            {EVENT_LABELS[ev.event_name] || ev.event_name}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-[#8e9bb5]">
                          {DOWNLOAD_LABELS[ev.label] || ev.label || "—"}
                          {ev.duration_ms && ev.duration_ms > 0 && (
                            <span className="ml-1.5 text-[#6b7b99]">
                              ({formatDuration(Math.round(ev.duration_ms / 1000))})
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right text-[#c5d9e8]">
                          <span className="inline-flex items-center justify-end gap-1.5">
                            <CountryFlag code={ev.country_code} width={16} />
                            <span>{ev.country_code || "—"}</span>
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function KpiCard({
  icon,
  label,
  value,
  sub,
  alert = false,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
  alert?: boolean;
}) {
  return (
    <div
      className={`rounded-xl border p-3 ${
        alert
          ? "border-rose-400/35 bg-rose-500/10"
          : "border-white/[0.08] bg-black/25"
      }`}
    >
      <div className="flex items-center gap-1.5 text-[10.5px] font-medium text-[#8e9bb5]">
        {icon}
        <span className="truncate">{label}</span>
      </div>
      <div className={`mt-1.5 text-lg font-bold ${alert ? "text-rose-200" : "text-white"}`}>
        {value}
      </div>
      <div className="truncate text-[10px] text-[#6b7b99]">{sub}</div>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  Ban,
  CheckCircle2,
  Coins,
  CreditCard,
  Download,
  Layers,
  LifeBuoy,
  Mail,
  Plus,
  Search,
  Settings,
  Shield,
  Ticket,
  TrendingUp,
  Tv,
  Users,
} from "lucide-react";
import { BrandHeader } from "@/components/BrandHeader";
import { AdminSupportTab } from "@/components/AdminSupportTab";
import { AdminMailTab } from "@/components/AdminMailTab";
import {
  formatDateFr,
  formatMacInput,
  formatPrice,
  StatusBadge,
} from "@/components/StatusBadge";

interface AdminOverview {
  profile: { id: string; display_name: string; email: string };
  kpis: {
    total_devices: number;
    trial_devices: number;
    active_1y: number;
    active_lifetime: number;
    expired_devices: number;
    banned_devices: number;
    conversion_rate: number;
    b2c_revenue_cents: number;
    b2b_revenue_cents: number;
    total_revenue_cents: number;
    credits_in_circulation: number;
    resellers_count: number;
    by_platform: Record<string, number>;
  };
  devices: Array<{
    id: string;
    app_id: string;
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
    days_remaining: number | null;
    trial_ends_at: string;
    license_expires_at: string | null;
    note: string;
    last_seen_at: string;
    created_at: string;
  }>;
  resellers: Array<{
    id: string;
    email: string;
    display_name: string;
    role: string;
    credits_balance: number;
    is_suspended: boolean;
    created_at: string;
  }>;
  payments: Array<{
    id: string;
    provider: string;
    kind: string;
    amount_cents: number;
    currency: string;
    status: string;
    credits_amount: number;
    customer_email: string | null;
    mac_address: string | null;
    reseller_name: string | null;
    created_at: string;
    completed_at: string | null;
  }>;
  vouchers: Array<{
    id: string;
    code: string;
    plan: string;
    redeemed_at: string | null;
    note: string;
    created_at: string;
  }>;
  plans: Array<{
    id: string;
    code: string;
    kind: string;
    label: string;
    description: string;
    price_cents: number;
    currency: string;
    credits_granted: number;
    active: boolean;
  }>;
  apps: Array<{
    id: string;
    name: string;
    trial_days: number;
    grace_hours: number;
    max_transfers_per_year: number;
    active: boolean;
  }>;
  audit_logs: Array<{
    id: string;
    actor_role: string;
    action: string;
    target_type: string;
    target_id: string;
    ip_address: string | null;
    created_at: string;
  }>;
}

type AdminTab = "devices" | "payments" | "support" | "mail" | "resellers" | "vouchers" | "pricing" | "audit";

function countryCodeToFlag(code: string | null): string {
  if (!code || !/^[A-Z]{2}$/i.test(code)) return "🌍";
  return code
    .toUpperCase()
    .split("")
    .map((c) => String.fromCodePoint(127397 + c.charCodeAt(0)))
    .join("");
}

function formatRelativeSeen(iso: string | null): string {
  if (!iso) return "—";
  const diffMin = Math.floor((Date.now() - Date.parse(iso)) / 60_000);
  if (!Number.isFinite(diffMin)) return "—";
  if (diffMin < 2) return "À l'instant";
  if (diffMin < 60) return `Il y a ${diffMin} min`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `Il y a ${diffH} h`;
  const diffD = Math.floor(diffH / 24);
  if (diffD < 30) return `Il y a ${diffD} j`;
  return formatDateFr(iso);
}

function formatDeviceSources(d: {
  playlists_count: number;
  local_sources_count: number;
  local_xtream_count: number;
  local_m3u_count: number;
}): { label: string; title: string } {
  const portal = d.playlists_count || 0;
  const local = d.local_sources_count || 0;
  const xtream = d.local_xtream_count || 0;
  const m3u = d.local_m3u_count || 0;
  const total = Math.max(portal, local);
  const title = `Sources locales : ${local} (${xtream} Xtream, ${m3u} M3U) · Portail : ${portal}`;

  if (total === 0) return { label: "0 source", title };
  if (xtream > 0 && m3u > 0) {
    return { label: `${total} sources (${xtream} Xtream, ${m3u} M3U)`, title };
  }
  if (xtream > 0 && m3u === 0 && xtream === total) {
    return { label: `${xtream} Xtream`, title };
  }
  if (m3u > 0 && xtream === 0 && m3u === total) {
    return { label: `${m3u} M3U`, title };
  }
  if (local > 0) {
    return { label: `${total} source${total > 1 ? "s" : ""}`, title };
  }
  return { label: `${portal} playlist${portal > 1 ? "s" : ""}`, title };
}

export default function AdminPage() {
  const router = useRouter();
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<AdminTab>("devices");
  const [supportUnread, setSupportUnread] = useState(0);
  const [mailUnread, setMailUnread] = useState(0);

  useEffect(() => {
    fetch("/api/admin/tickets?status=all", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && typeof d.unread_count === "number") setSupportUnread(d.unread_count);
      })
      .catch(() => {});
    fetch("/api/admin/mail", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && typeof d.unreadCount === "number") setMailUnread(d.unreadCount);
      })
      .catch(() => {});
  }, []);
  const [q, setQ] = useState("");
  const [banner, setBanner] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Manual device form
  const [manualMac, setManualMac] = useState("");
  const [manualPlatform, setManualPlatform] = useState("windows");

  // New reseller form
  const [rName, setRName] = useState("");
  const [rEmail, setREmail] = useState("");
  const [rPass, setRPass] = useState("");
  const [rCredits, setRCredits] = useState(0);

  // Credit adjustment
  const [adjResellerId, setAdjResellerId] = useState("");
  const [adjDelta, setAdjDelta] = useState(50);
  const [adjNote, setAdjNote] = useState("Pack revendeur validé");

  // New B2B pack form
  const [newPackCredits, setNewPackCredits] = useState(25);
  const [newPackEur, setNewPackEur] = useState("35.00");
  const [newPackLabel, setNewPackLabel] = useState("");
  const [newPackDesc, setNewPackDesc] = useState("");

  // Voucher generator
  const [vPlan, setVPlan] = useState<"1y" | "lifetime">("lifetime");
  const [vQty, setVQty] = useState(5);
  const [vNote, setVNote] = useState("");

  // New App form
  const [appId, setAppId] = useState("");
  const [appName, setAppName] = useState("");
  const [appTrialDays, setAppTrialDays] = useState(14);

  const loadOverview = useCallback(async () => {
    const qs = q ? `?q=${encodeURIComponent(q)}` : "";
    const res = await fetch(`/api/admin/overview${qs}`, { cache: "no-store" });
    if (res.status === 401 || res.status === 403) {
      router.push("/login?space=admin");
      return;
    }
    if (res.ok) setData(await res.json());
    setLoading(false);
  }, [router, q]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  async function handleLogout() {
    await fetch("/api/auth/me", { method: "DELETE" });
    router.push("/login");
  }

  async function runDeviceAction(payload: Record<string, unknown>, okMsg: string) {
    setBusy(true);
    setBanner(null);
    try {
      const res = await fetch("/api/admin/devices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ kind: "err", text: json.error || "Erreur opération appareil." });
      } else {
        setBanner({
          kind: "ok",
          text: json.device_key
            ? `${okMsg} — Device Key générée : ${json.device_key}`
            : okMsg,
        });
        await loadOverview();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateReseller(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setBanner(null);
    try {
      const res = await fetch("/api/admin/resellers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          display_name: rName,
          email: rEmail,
          password: rPass,
          role: "reseller",
          initial_credits: Number(rCredits) || 0,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ kind: "err", text: json.error || "Création impossible." });
      } else {
        setRName("");
        setREmail("");
        setRPass("");
        setBanner({ kind: "ok", text: "Compte revendeur créé et crédité." });
        await loadOverview();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleAdjustCredits(e: React.FormEvent) {
    e.preventDefault();
    if (!adjResellerId) return;
    setBusy(true);
    setBanner(null);
    try {
      const res = await fetch("/api/admin/resellers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "adjust_credits",
          reseller_id: adjResellerId,
          delta: Number(adjDelta),
          note: adjNote,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ kind: "err", text: json.error || "Ajustement impossible." });
      } else {
        setBanner({
          kind: "ok",
          text: `Solde mis à jour (${json.result.credits_balance} crédits).`,
        });
        await loadOverview();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleGenerateVouchers(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setBanner(null);
    try {
      const res = await fetch("/api/admin/vouchers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan: vPlan, quantity: Number(vQty), note: vNote }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ kind: "err", text: json.error || "Génération impossible." });
      } else {
        setBanner({ kind: "ok", text: `${json.vouchers.length} code(s) voucher généré(s).` });
        await loadOverview();
      }
    } finally {
      setBusy(false);
    }
  }

  function exportVouchersCsv() {
    if (!data) return;
    const lines = ["code,plan,statut,note,cree_le"];
    for (const v of data.vouchers) {
      lines.push(
        `${v.code},${v.plan},${v.redeemed_at ? "utilise" : "disponible"},"${(v.note || "").replace(/"/g, '""')}",${v.created_at}`
      );
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "apazplayer-vouchers.csv";
    a.click();
  }

  async function handleUpdatePlan(
    planId: string,
    payload: { price_cents?: number; credits_granted?: number; active?: boolean }
  ) {
    setBusy(true);
    setBanner(null);
    try {
      const res = await fetch("/api/admin/plans", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: planId, ...payload }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ kind: "err", text: json.error || "Mise à jour impossible." });
      } else {
        setBanner({ kind: "ok", text: "Tarif mis à jour en temps réel sur Stripe & PayPal." });
        await loadOverview();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleCreatePack(e: React.FormEvent) {
    e.preventDefault();
    const cents = Math.round(parseFloat(newPackEur.replace(",", ".")) * 100);
    const credits = Math.max(1, Math.round(Number(newPackCredits) || 0));
    if (!Number.isFinite(cents) || cents < 50) {
      setBanner({ kind: "err", text: "Prix invalide (minimum 0,50 €)." });
      return;
    }
    setBusy(true);
    setBanner(null);
    try {
      const label = newPackLabel.trim() || `Pack ${credits} Crédits`;
      const code = `b2b_${credits}`;
      const res = await fetch("/api/admin/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          label,
          description: newPackDesc.trim() || "Recharge de crédits revendeur.",
          price_cents: cents,
          credits_granted: credits,
          currency: "EUR",
          sort_order: 30 + credits,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ kind: "err", text: json.error || "Création du pack impossible." });
      } else {
        setNewPackLabel("");
        setNewPackDesc("");
        setBanner({ kind: "ok", text: `Pack « ${label} » créé et activé.` });
        await loadOverview();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleUpsertApp(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await fetch("/api/admin/apps", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: appId.toLowerCase().trim(),
          name: appName.trim(),
          trial_days: Number(appTrialDays) || 14,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ kind: "err", text: json.error || "Erreur application." });
      } else {
        setAppId("");
        setAppName("");
        setBanner({ kind: "ok", text: "Application enregistrée dans l'écosystème." });
        await loadOverview();
      }
    } finally {
      setBusy(false);
    }
  }

  if (loading || !data) {
    return (
      <div className="min-h-screen">
        <BrandHeader />
        <div className="py-24 text-center text-sm text-[#8e9bb5]">Chargement Super-Admin…</div>
      </div>
    );
  }

  const { kpis } = data;

  return (
    <div className="min-h-screen">
      <BrandHeader
        userLabel={`Super-Admin · ${data.profile.display_name}`}
        showAdminNav
        onLogout={handleLogout}
      />

      <main className="mx-auto max-w-7xl space-y-6 px-3 pb-24 pt-6 sm:px-6 sm:pt-8">
        {banner && (
          <div
            className={`rounded-2xl border px-5 py-3.5 text-sm ${
              banner.kind === "ok"
                ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-200"
                : "border-rose-500/30 bg-rose-500/10 text-rose-200"
            }`}
          >
            {banner.text}
          </div>
        )}

        {/* Executive KPI Grid */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="glass-card rounded-2xl border-[#7dede5]/30 p-5">
            <div className="flex items-center justify-between text-xs font-semibold text-[#7dede5]">
              <span>Revenus totaux</span>
              <TrendingUp className="h-4 w-4" />
            </div>
            <div className="grad-text mt-2 text-3xl font-extrabold">
              {formatPrice(kpis.total_revenue_cents)}
            </div>
            <div className="mt-1 text-[11px] text-[#8e9bb5]">
              B2C {formatPrice(kpis.b2c_revenue_cents)} · B2B {formatPrice(kpis.b2b_revenue_cents)}
            </div>
          </div>

          <div className="glass-card rounded-2xl p-5">
            <div className="flex items-center justify-between text-xs font-semibold text-[#8e9bb5]">
              <span>Appareils enregistrés</span>
              <Tv className="h-4 w-4 text-[#40baff]" />
            </div>
            <div className="mt-2 text-3xl font-extrabold text-white">{kpis.total_devices}</div>
            <div className="mt-1 text-[11px] text-[#8e9bb5]">
              {kpis.trial_devices} essai · {kpis.active_1y + kpis.active_lifetime} payants · {kpis.expired_devices} expirés
            </div>
          </div>

          <div className="glass-card rounded-2xl p-5">
            <div className="flex items-center justify-between text-xs font-semibold text-[#8e9bb5]">
              <span>Conversion Essai → Payant</span>
              <Activity className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-2 text-3xl font-extrabold text-white">{kpis.conversion_rate}%</div>
            <div className="mt-1 text-[11px] text-[#8e9bb5]">
              {kpis.active_lifetime} À vie · {kpis.active_1y} 1 An
            </div>
          </div>

          <div className="glass-card rounded-2xl p-5">
            <div className="flex items-center justify-between text-xs font-semibold text-[#8e9bb5]">
              <span>Réseau Revendeurs</span>
              <Coins className="h-4 w-4 text-[#7dede5]" />
            </div>
            <div className="mt-2 text-3xl font-extrabold text-white">
              {kpis.credits_in_circulation} <span className="text-sm font-normal text-[#8e9bb5]">crédits</span>
            </div>
            <div className="mt-1 text-[11px] text-[#8e9bb5]">
              {kpis.resellers_count} revendeur(s) / sous-revendeur(s)
            </div>
          </div>
        </section>

        {/* Platform breakdown strip */}
        {Object.keys(kpis.by_platform).length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#8e9bb5]">
            <span className="font-semibold text-white">Plateformes :</span>
            {Object.entries(kpis.by_platform).map(([plat, count]) => (
              <span
                key={plat}
                className="rounded-full border border-white/10 bg-white/5 px-3 py-1 uppercase text-[#c5d9e8]"
              >
                {plat} : <strong className="text-white">{count}</strong>
              </span>
            ))}
          </div>
        )}

        {/* Navigation tabs */}
        <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
          {[
            { id: "devices", label: "Appareils", icon: Tv, badge: 0 },
            { id: "payments", label: "Paiements", icon: CreditCard, badge: data.payments?.length || 0 },
            { id: "support", label: "Support & Tickets", icon: LifeBuoy, badge: supportUnread },
            { id: "mail", label: "Boîte Mail", icon: Mail, badge: mailUnread },
            { id: "resellers", label: "Revendeurs & Crédits", icon: Users, badge: 0 },
            { id: "vouchers", label: "Codes Vouchers", icon: Ticket, badge: 0 },
            { id: "pricing", label: "Tarifs & Multi-Apps", icon: Settings, badge: 0 },
            { id: "audit", label: "Journal d'Audit", icon: Shield, badge: 0 },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as AdminTab)}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition ${
                  tab === item.id
                    ? "bg-[#40baff]/20 text-white ring-1 ring-[#40baff]/50"
                    : "bg-white/5 text-[#8e9bb5] hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
                {item.badge > 0 && (
                  <span className="rounded-full bg-[#7dede5] px-1.5 py-0.2 text-[10px] font-extrabold text-[#02101f]">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* TAB: SUPPORT */}
        {tab === "support" && <AdminSupportTab onUnreadChange={setSupportUnread} />}

        {/* TAB: MAIL */}
        {tab === "mail" && <AdminMailTab onUnreadChange={setMailUnread} />}

        {/* TAB: DEVICES */}
        {tab === "devices" && (
          <section className="space-y-5">
            <div className="glass-card flex flex-wrap items-end justify-between gap-4 rounded-2xl p-5">
              <div className="relative w-full max-w-xs">
                <Search className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-[#8e9bb5]" />
                <input
                  type="search"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Filtrer MAC, OS, statut…"
                  className="input-apaz w-full rounded-xl py-2 pl-9 pr-3 text-xs"
                />
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runDeviceAction(
                    { action: "create_manual", mac_address: manualMac, platform: manualPlatform },
                    `Appareil ${manualMac} créé`
                  ).then(() => setManualMac(""));
                }}
                className="flex flex-wrap items-center gap-2"
              >
                <input
                  type="text"
                  required
                  value={manualMac}
                  onChange={(e) => setManualMac(formatMacInput(e.target.value))}
                  placeholder="Créer MAC test (AA:BB:CC:…)"
                  className="input-apaz mac-mono rounded-xl px-3 py-2 text-xs"
                />
                <select
                  value={manualPlatform}
                  onChange={(e) => setManualPlatform(e.target.value)}
                  className="input-apaz rounded-xl px-3 py-2 text-xs"
                >
                  <option value="windows">Windows</option>
                  <option value="android_tv">Android TV</option>
                  <option value="ps5">PS5</option>
                  <option value="tizen">Samsung Tizen</option>
                  <option value="webos">LG webOS</option>
                </select>
                <button type="submit" disabled={busy} className="btn-apaz inline-flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs">
                  <Plus className="h-3.5 w-3.5" /> Créer
                </button>
              </form>
            </div>

            <div className="glass-card overflow-x-auto rounded-3xl p-5">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-[#8e9bb5]">
                  <tr>
                    <th className="pb-3 pr-4">MAC</th>
                    <th className="pb-3 pr-4">OS / Matériel</th>
                    <th className="pb-3 pr-4">Localisation</th>
                    <th className="pb-3 pr-4">Activité</th>
                    <th className="pb-3 pr-4">Statut</th>
                    <th className="pb-3 pr-4">Fin essai / licence</th>
                    <th className="pb-3 text-right">Actions rapides</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {data.devices.map((d) => (
                    <tr key={d.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 pr-4">
                        <div className="mac-mono font-bold text-white">{d.mac_address}</div>
                        {d.note && <div className="text-[11px] text-[#8e9bb5]">{d.note}</div>}
                      </td>
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold uppercase text-[#c5d9e8]">
                            {/vega/i.test(d.app_version || "") ? "VEGA OS" : d.platform}
                          </span>
                          {d.app_version && (
                            <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-[#7dede5]">
                              v{d.app_version}
                            </span>
                          )}
                        </div>
                        {d.device_model && (
                          <div className="mt-0.5 text-[11px] text-[#8e9bb5]">{d.device_model}</div>
                        )}
                      </td>
                      <td className="py-3 pr-4">
                        {d.country_code || d.city ? (
                          <div className="flex items-center gap-1.5 text-[#c5d9e8]">
                            <span>{countryCodeToFlag(d.country_code)}</span>
                            <span>
                              {[d.city, d.country_code].filter(Boolean).join(", ")}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[11px] text-[#8e9bb5]">En attente de reconnexion</span>
                        )}
                      </td>
                      <td className="py-3 pr-4">
                        {(() => {
                          const src = formatDeviceSources(d);
                          return (
                            <>
                              <div className="text-[#c5d9e8]">{formatRelativeSeen(d.last_seen_at)}</div>
                              <div className="mt-0.5 text-[11px] text-[#8e9bb5]" title={src.title}>
                                ×{d.handshake_count || 1} ouv. · {src.label}
                              </div>
                            </>
                          );
                        })()}
                      </td>
                      <td className="py-3 pr-4">
                        <StatusBadge status={d.effective_status} />
                      </td>
                      <td className="py-3 pr-4 text-[#c5d9e8]">
                        {d.effective_status === "active_lifetime"
                          ? "À vie"
                          : formatDateFr(d.license_expires_at || d.trial_ends_at)}
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              runDeviceAction(
                                { action: "activate_1y", mac_address: d.mac_address, app_id: d.app_id },
                                `${d.mac_address} activé 1 An`
                              )
                            }
                            className="rounded-lg bg-emerald-500/15 px-2 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25"
                          >
                            +1 An
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              runDeviceAction(
                                { action: "activate_lifetime", mac_address: d.mac_address, app_id: d.app_id },
                                `${d.mac_address} activé À vie`
                              )
                            }
                            className="rounded-lg bg-[#7dede5]/15 px-2 py-1 text-[11px] font-semibold text-[#7dede5] hover:bg-[#7dede5]/25"
                          >
                            À Vie
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              runDeviceAction(
                                { action: "extend_trial", device_id: d.id, extra_days: 30 },
                                `Essai prolongé de 30 jours`
                              )
                            }
                            className="rounded-lg bg-sky-500/15 px-2 py-1 text-[11px] font-semibold text-sky-300 hover:bg-sky-500/25"
                          >
                            +30j essai
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              runDeviceAction(
                                {
                                  action: d.effective_status === "banned" ? "unban" : "ban",
                                  device_id: d.id,
                                },
                                d.effective_status === "banned" ? "Appareil débanni" : "Appareil banni"
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-500/15 px-2 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/25"
                          >
                            <Ban className="h-3 w-3" />
                            {d.effective_status === "banned" ? "Débannir" : "Bannir"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* TAB: PAYMENTS */}
        {tab === "payments" && (
          <section className="glass-card overflow-x-auto rounded-3xl p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-white">Historique des paiements (Stripe &amp; PayPal)</h2>
                <p className="text-xs text-[#8e9bb5]">
                  Chaque paiement validé active automatiquement l&apos;appareil ou crédite le revendeur et envoie une alerte sur support@apazplayer.com.
                </p>
              </div>
              <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300">
                Total encaissé : {formatPrice(kpis.total_revenue_cents)}
              </span>
            </div>

            {(!data.payments || data.payments.length === 0) ? (
              <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-8 text-center text-sm text-[#8e9bb5]">
                Aucun paiement enregistré pour le moment. Dès qu&apos;un utilisateur paie sur Stripe à la fin de son essai, la vente apparaîtra ici en temps réel.
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-[#8e9bb5]">
                  <tr>
                    <th className="pb-3 pr-4">Date</th>
                    <th className="pb-3 pr-4">Client (E-mail)</th>
                    <th className="pb-3 pr-4">Appareil / Revendeur</th>
                    <th className="pb-3 pr-4">Formule</th>
                    <th className="pb-3 pr-4">Prestataire</th>
                    <th className="pb-3 text-right">Montant</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {data.payments.map((p) => (
                    <tr key={p.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 pr-4 text-[#c5d9e8]">
                        {formatDateFr(p.completed_at || p.created_at)}
                      </td>
                      <td className="py-3 pr-4 font-medium text-white">
                        {p.customer_email || <span className="text-[#8e9bb5]">—</span>}
                      </td>
                      <td className="py-3 pr-4">
                        {p.mac_address ? (
                          <span className="mac-mono font-bold text-[#7dede5]">{p.mac_address}</span>
                        ) : p.reseller_name ? (
                          <span className="text-white">{p.reseller_name}</span>
                        ) : (
                          <span className="text-[#8e9bb5]">—</span>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-[#c5d9e8]">
                        {p.kind === "b2c_lifetime"
                          ? "Licence À Vie"
                          : p.kind === "b2c_1y"
                            ? "Licence 1 An"
                            : `Pack ${p.credits_amount} crédits`}
                      </td>
                      <td className="py-3 pr-4 uppercase text-[#8e9bb5]">{p.provider}</td>
                      <td className="py-3 text-right font-bold text-emerald-300">
                        {formatPrice(p.amount_cents, p.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        )}

        {/* TAB: RESELLERS */}
        {tab === "resellers" && (
          <section className="grid gap-6 lg:grid-cols-5">
            <div className="space-y-6 lg:col-span-2">
              <div className="glass-card rounded-3xl p-6">
                <h2 className="text-base font-bold text-white">Créer un revendeur</h2>
                <form onSubmit={handleCreateReseller} className="mt-4 space-y-3">
                  <input
                    type="text"
                    required
                    value={rName}
                    onChange={(e) => setRName(e.target.value)}
                    placeholder="Nom / Enseigne"
                    className="input-apaz w-full rounded-xl px-3.5 py-2 text-sm"
                  />
                  <input
                    type="email"
                    required
                    value={rEmail}
                    onChange={(e) => setREmail(e.target.value)}
                    placeholder="Email"
                    className="input-apaz w-full rounded-xl px-3.5 py-2 text-sm"
                  />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={rPass}
                    onChange={(e) => setRPass(e.target.value)}
                    placeholder="Mot de passe initial"
                    className="input-apaz w-full rounded-xl px-3.5 py-2 text-sm"
                  />
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-[#8e9bb5]">
                      Crédits initiaux offerts (0 = compte vide)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={rCredits}
                      onChange={(e) => setRCredits(Number(e.target.value))}
                      placeholder="Ex: 0 ou 10"
                      className="input-apaz w-full rounded-xl px-3.5 py-2 text-sm"
                    />
                  </div>
                  <button type="submit" disabled={busy} className="btn-apaz w-full rounded-xl py-2.5 text-xs">
                    Créer le revendeur
                  </button>
                </form>
              </div>

              <div className="glass-card rounded-3xl p-6">
                <h2 className="text-base font-bold text-white">Créditer / Débiter un compte</h2>
                <form onSubmit={handleAdjustCredits} className="mt-4 space-y-3">
                  <select
                    required
                    value={adjResellerId}
                    onChange={(e) => setAdjResellerId(e.target.value)}
                    className="input-apaz w-full rounded-xl px-3 py-2 text-sm"
                  >
                    <option value="">Choisir un revendeur…</option>
                    {data.resellers.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.display_name} ({r.credits_balance} cr)
                      </option>
                    ))}
                  </select>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-[#8e9bb5]">
                      Crédits à ajouter (+) ou retirer (-)
                    </label>
                    <input
                      type="number"
                      required
                      value={adjDelta}
                      onChange={(e) => setAdjDelta(Number(e.target.value))}
                      placeholder="Ex: 50 ou -10"
                      className="input-apaz w-full rounded-xl px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-[#8e9bb5]">
                      Motif (visible dans l&apos;historique)
                    </label>
                    <input
                      type="text"
                      value={adjNote}
                      onChange={(e) => setAdjNote(e.target.value)}
                      placeholder="Motif (virement, crypto, bonus…)"
                      className="input-apaz w-full rounded-xl px-3.5 py-2 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full rounded-xl border border-[#7dede5]/40 bg-[#7dede5]/12 py-2.5 text-xs font-semibold text-white hover:bg-[#7dede5]/20"
                  >
                    Appliquer l&apos;ajustement
                  </button>
                </form>
              </div>
            </div>

            <div className="glass-card rounded-3xl p-6 lg:col-span-3">
              <h2 className="text-base font-bold text-white">Comptes ({data.resellers.length})</h2>
              <div className="mt-4 space-y-2.5">
                {data.resellers.map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-white">{r.display_name}</span>
                        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] uppercase text-[#c5d9e8]">
                          {r.role}
                        </span>
                      </div>
                      <div className="text-xs text-[#8e9bb5]">{r.email}</div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="rounded-full bg-[#7dede5]/15 px-3 py-1 text-xs font-bold text-[#7dede5]">
                        {r.credits_balance} crédits
                      </span>
                      {r.id !== data.profile.id && (
                        <button
                          type="button"
                          onClick={async () => {
                            await fetch("/api/admin/resellers", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                action: "toggle_suspend",
                                reseller_id: r.id,
                                is_suspended: !r.is_suspended,
                              }),
                            });
                            loadOverview();
                          }}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                            r.is_suspended
                              ? "bg-emerald-500/15 text-emerald-300"
                              : "bg-rose-500/15 text-rose-300"
                          }`}
                        >
                          {r.is_suspended ? "Réactiver" : "Suspendre"}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* TAB: VOUCHERS */}
        {tab === "vouchers" && (
          <section className="grid gap-6 lg:grid-cols-5">
            <div className="glass-card rounded-3xl p-6 lg:col-span-2">
              <h2 className="text-base font-bold text-white">Générer des codes Vouchers</h2>
              <p className="mt-1 text-xs text-[#8e9bb5]">
                Distribuez des codes prépayés utilisables sur le portail client MAC + Key.
              </p>
              <form onSubmit={handleGenerateVouchers} className="mt-4 space-y-3">
                <select
                  value={vPlan}
                  onChange={(e) => setVPlan(e.target.value as "1y" | "lifetime")}
                  className="input-apaz w-full rounded-xl px-3.5 py-2.5 text-sm"
                >
                  <option value="1y">Licence 1 An</option>
                  <option value="lifetime">Licence À Vie</option>
                </select>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={vQty}
                  onChange={(e) => setVQty(Number(e.target.value))}
                  placeholder="Quantité (1 à 100)"
                  className="input-apaz w-full rounded-xl px-3.5 py-2.5 text-sm"
                />
                <input
                  type="text"
                  value={vNote}
                  onChange={(e) => setVNote(e.target.value)}
                  placeholder="Campagne / Note (ex. Lancement TikTok)"
                  className="input-apaz w-full rounded-xl px-3.5 py-2.5 text-sm"
                />
                <button type="submit" disabled={busy} className="btn-apaz w-full rounded-xl py-2.5 text-sm">
                  Générer les codes
                </button>
              </form>
            </div>

            <div className="glass-card rounded-3xl p-6 lg:col-span-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-white">Codes récents ({data.vouchers.length})</h2>
                <button
                  type="button"
                  onClick={exportVouchersCsv}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-[#c5d9e8] hover:bg-white/10"
                >
                  <Download className="h-3.5 w-3.5" /> Export CSV
                </button>
              </div>
              <div className="mt-4 max-h-96 space-y-2 overflow-y-auto pr-1">
                {data.vouchers.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5 text-xs"
                  >
                    <div>
                      <span className="mac-mono font-bold text-white">{v.code}</span>
                      <span className="ml-2 rounded bg-[#40baff]/15 px-1.5 py-0.5 text-[10px] uppercase text-[#7dede5]">
                        {v.plan === "lifetime" ? "À vie" : "1 An"}
                      </span>
                      {v.note && <span className="ml-2 text-[#8e9bb5]">{v.note}</span>}
                    </div>
                    <span
                      className={`font-semibold ${
                        v.redeemed_at ? "text-[#8e9bb5]" : "text-emerald-300"
                      }`}
                    >
                      {v.redeemed_at ? `Utilisé le ${formatDateFr(v.redeemed_at)}` : "Disponible"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* TAB: PRICING & MULTI-APP */}
        {tab === "pricing" && (
          <section className="grid gap-6 lg:grid-cols-2">
            <div className="glass-card rounded-3xl p-6">
              <h2 className="text-base font-bold text-white">Grille tarifaire B2C &amp; B2B</h2>
              <p className="mt-1 text-xs text-[#8e9bb5]">
                Modifiez un prix en euros puis validez pour l&apos;appliquer immédiatement sur Stripe et PayPal.
              </p>
              <div className="mt-4 space-y-3">
                {data.plans.map((p) => {
                  const isB2B = p.kind === "b2b_credits" && p.credits_granted > 0;
                  const unitPrice = isB2B ? (p.price_cents / 100 / p.credits_granted).toFixed(2).replace(".", ",") : null;
                  return (
                    <div
                      key={p.id}
                      className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 ${
                        p.active
                          ? "border-white/10 bg-white/[0.03]"
                          : "border-white/5 bg-white/[0.01] opacity-60"
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-white">{p.label}</span>
                          {!p.active && (
                            <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-rose-300">
                              Inactif
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-[#8e9bb5]">
                          {p.code}
                          {isB2B ? ` · ${p.credits_granted} crédits (${unitPrice} €/cr)` : ""}
                        </div>
                      </div>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const fd = new FormData(e.currentTarget);
                          const cents = Math.round(parseFloat(String(fd.get("eur") || "").replace(",", ".")) * 100);
                          if (!Number.isFinite(cents) || cents < 50) return;
                          const creditsRaw = fd.get("credits");
                          const payload: { price_cents: number; credits_granted?: number } = { price_cents: cents };
                          if (isB2B && creditsRaw !== null) {
                            const cr = Math.max(1, Math.round(Number(creditsRaw) || p.credits_granted));
                            payload.credits_granted = cr;
                          }
                          handleUpdatePlan(p.id, payload);
                        }}
                        className="flex flex-wrap items-center gap-2"
                      >
                        {isB2B && (
                          <input
                            name="credits"
                            type="number"
                            min={1}
                            defaultValue={p.credits_granted}
                            title="Nombre de crédits"
                            className="input-apaz w-20 rounded-lg px-2 py-1.5 text-right text-xs"
                          />
                        )}
                        <input
                          name="eur"
                          defaultValue={(p.price_cents / 100).toFixed(2)}
                          title="Prix en euros"
                          className="input-apaz w-24 rounded-lg px-2.5 py-1.5 text-right text-xs"
                        />
                        <span className="text-xs text-[#8e9bb5]">{p.currency}</span>
                        <button
                          type="submit"
                          disabled={busy}
                          title="Enregistrer"
                          className="rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-[#7dede5] hover:bg-white/15"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                        </button>
                        {isB2B && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleUpdatePlan(p.id, { active: !p.active })}
                            className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold ${
                              p.active
                                ? "border-white/15 bg-white/5 text-[#8e9bb5] hover:text-white"
                                : "border-emerald-400/30 bg-emerald-400/10 text-emerald-300"
                            }`}
                          >
                            {p.active ? "Masquer" : "Activer"}
                          </button>
                        )}
                      </form>
                    </div>
                  );
                })}
              </div>

              <form onSubmit={handleCreatePack} className="mt-5 space-y-2.5 border-t border-white/10 pt-5">
                <div className="text-xs font-bold uppercase tracking-wider text-[#7dede5]">
                  Ajouter un pack revendeur
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-[11px] text-[#8e9bb5]">Crédits</label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={newPackCredits}
                      onChange={(e) => setNewPackCredits(Number(e.target.value))}
                      className="input-apaz w-full rounded-xl px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] text-[#8e9bb5]">Prix (EUR)</label>
                    <input
                      type="text"
                      required
                      value={newPackEur}
                      onChange={(e) => setNewPackEur(e.target.value)}
                      placeholder="35.00"
                      className="input-apaz w-full rounded-xl px-3 py-2 text-xs"
                    />
                  </div>
                </div>
                <input
                  type="text"
                  value={newPackLabel}
                  onChange={(e) => setNewPackLabel(e.target.value)}
                  placeholder={`Libellé (ex: Pack ${newPackCredits} Crédits)`}
                  className="input-apaz w-full rounded-xl px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={newPackDesc}
                  onChange={(e) => setNewPackDesc(e.target.value)}
                  placeholder="Description courte (ex: Format intermédiaire)"
                  className="input-apaz w-full rounded-xl px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-xl border border-[#7dede5]/40 bg-[#7dede5]/12 py-2 text-xs font-semibold text-white hover:bg-[#7dede5]/20"
                >
                  Créer ce pack
                </button>
              </form>
            </div>

            <div className="glass-card rounded-3xl p-6">
              <h2 className="flex items-center gap-2 text-base font-bold text-white">
                <Layers className="h-4 w-4 text-[#7dede5]" />
                Applications gérées (Multi-App IBOSOL)
              </h2>
              <div className="mt-4 space-y-2.5">
                {data.apps.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-xs"
                  >
                    <div>
                      <div className="font-bold text-white">{a.name}</div>
                      <div className="mac-mono text-[11px] text-[#8e9bb5]">id: {a.id}</div>
                    </div>
                    <div className="text-right text-[#c5d9e8]">
                      Essai <strong>{a.trial_days}j</strong> · Grâce {a.grace_hours}h
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={handleUpsertApp} className="mt-5 space-y-2.5 border-t border-white/10 pt-5">
                <div className="text-xs font-semibold text-white">Ajouter ou modifier une application</div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    required
                    value={appId}
                    onChange={(e) => setAppId(e.target.value)}
                    placeholder="id (ex. apazpro)"
                    className="input-apaz rounded-xl px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    required
                    value={appName}
                    onChange={(e) => setAppName(e.target.value)}
                    placeholder="Nom affiché"
                    className="input-apaz rounded-xl px-3 py-2 text-xs"
                  />
                  <input
                    type="number"
                    min={0}
                    max={365}
                    value={appTrialDays}
                    onChange={(e) => setAppTrialDays(Number(e.target.value))}
                    placeholder="Essai (j)"
                    className="input-apaz rounded-xl px-3 py-2 text-xs"
                  />
                </div>
                <button type="submit" disabled={busy} className="btn-apaz rounded-xl px-4 py-2 text-xs">
                  Enregistrer l&apos;application
                </button>
              </form>
            </div>
          </section>
        )}

        {/* TAB: AUDIT */}
        {tab === "audit" && (
          <section className="glass-card overflow-x-auto rounded-3xl p-6">
            <h2 className="text-base font-bold text-white">Journal d&apos;audit de sécurité</h2>
            <table className="mt-4 w-full text-left text-xs">
              <thead className="border-b border-white/10 text-[#8e9bb5]">
                <tr>
                  <th className="pb-2.5 pr-4">Date</th>
                  <th className="pb-2.5 pr-4">Rôle</th>
                  <th className="pb-2.5 pr-4">Action</th>
                  <th className="pb-2.5 pr-4">Cible</th>
                  <th className="pb-2.5">IP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {data.audit_logs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2.5 pr-4 text-[#8e9bb5]">{formatDateFr(l.created_at)}</td>
                    <td className="py-2.5 pr-4 text-[#c5d9e8]">{l.actor_role}</td>
                    <td className="mac-mono py-2.5 pr-4 font-semibold text-white">{l.action}</td>
                    <td className="py-2.5 pr-4 text-[#8e9bb5]">
                      {l.target_type} {l.target_id}
                    </td>
                    <td className="py-2.5 text-[#8e9bb5]">{l.ip_address || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
      </main>
    </div>
  );
}

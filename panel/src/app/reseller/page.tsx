"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeftRight,
  Coins,
  CreditCard,
  Globe,
  History,
  Plus,
  Search,
  Send,
  Trash2,
  Tv,
  UserPlus,
  Users,
  Zap,
} from "lucide-react";
import { BrandHeader } from "@/components/BrandHeader";
import {
  formatDateFr,
  formatMacInput,
  formatPrice,
  StatusBadge,
} from "@/components/StatusBadge";

interface ResellerOverview {
  profile: {
    id: string;
    email: string;
    display_name: string;
    role: "super_admin" | "reseller" | "sub_reseller";
    credits_balance: number;
  };
  stats: {
    total_devices: number;
    active_devices: number;
    expiring_soon: number;
    expired_devices: number;
    sub_resellers_count: number;
  };
  devices: Array<{
    id: string;
    app_id: string;
    mac_address: string;
    platform: string;
    effective_status: string;
    days_remaining: number | null;
    license_expires_at: string | null;
    note: string;
    transfer_count: number;
    last_seen_at: string;
    device_playlists: Array<{
      id: string;
      name: string;
      type: string;
      host_preview: string;
      is_locked_by_reseller: boolean;
    }>;
  }>;
  sub_resellers: Array<{
    id: string;
    email: string;
    display_name: string;
    credits_balance: number;
    is_suspended: boolean;
    created_at: string;
  }>;
  ledger: Array<{
    id: string;
    delta: number;
    balance_after: number;
    reason: string;
    note: string;
    created_at: string;
  }>;
  credit_packs: Array<{
    id: string;
    code: string;
    label: string;
    description: string;
    price_cents: number;
    currency: string;
    credits_granted: number;
  }>;
  apps: Array<{ id: string; name: string; trial_days: number }>;
  providers: { stripe: boolean; paypal: boolean };
}

type TabKey = "activate" | "devices" | "tools" | "subs" | "credits";

function ResellerContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<TabKey>("activate");
  const [data, setData] = useState<ResellerOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // Filters
  const [searchQ, setSearchQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Activate form
  const [actMac, setActMac] = useState("");
  const [actApp, setActApp] = useState("apazplayer");
  const [actPlan, setActPlan] = useState<"1y" | "lifetime">("1y");
  const [actNote, setActNote] = useState("");
  const [withPlaylist, setWithPlaylist] = useState(false);
  const [plType, setPlType] = useState<"m3u" | "xtream">("m3u");
  const [plName, setPlName] = useState("Playlist principale");
  const [plUrl, setPlUrl] = useState("");
  const [plServer, setPlServer] = useState("");
  const [plUser, setPlUser] = useState("");
  const [plPass, setPlPass] = useState("");
  const [plLock, setPlLock] = useState(true);
  const [busy, setBusy] = useState(false);

  // Playlist modal for an existing device
  const [plTargetDevice, setPlTargetDevice] = useState<{ id: string; mac: string } | null>(null);

  // MAC Transfer & DNS Replace
  const [oldMac, setOldMac] = useState("");
  const [newMac, setNewMac] = useState("");
  const [oldDomain, setOldDomain] = useState("");
  const [newDomain, setNewDomain] = useState("");

  // Sub-resellers
  const [subName, setSubName] = useState("");
  const [subEmail, setSubEmail] = useState("");
  const [subPass, setSubPass] = useState("");
  const [subCredits, setSubCredits] = useState(0);
  const [transferSubId, setTransferSubId] = useState("");
  const [transferAmount, setTransferAmount] = useState(5);

  const loadOverview = useCallback(async () => {
    const qs = new URLSearchParams();
    if (searchQ) qs.set("q", searchQ);
    if (statusFilter !== "all") qs.set("status", statusFilter);
    const res = await fetch(`/api/reseller/overview?${qs.toString()}`, { cache: "no-store" });
    if (res.status === 401) {
      router.push("/login?space=reseller");
      return;
    }
    if (res.ok) {
      setData(await res.json());
    }
    setLoading(false);
  }, [router, searchQ, statusFilter]);

  useEffect(() => {
    const p = searchParams.get("payment");
    if (p === "success") {
      setBanner({ kind: "ok", text: "Recharge confirmée ! Vos crédits ont été ajoutés à votre solde." });
      setTab("credits");
    } else if (p === "pending") {
      setBanner({ kind: "ok", text: "Paiement en cours de confirmation. Vos crédits seront ajoutés automatiquement dès validation." });
      setTab("credits");
    } else if (p === "cancelled") {
      setBanner({ kind: "err", text: "Achat de crédits annulé." });
      setTab("credits");
    } else if (p === "error") {
      setBanner({ kind: "err", text: "Impossible de vérifier le paiement. Contactez le support si vous avez été débité." });
      setTab("credits");
    }
    loadOverview();
  }, [loadOverview, searchParams]);

  async function handleLogout() {
    await fetch("/api/auth/me", { method: "DELETE" });
    router.push("/login");
  }

  async function handleActivate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setBanner(null);
    try {
      const body: Record<string, unknown> = {
        mac_address: actMac,
        app_id: actApp,
        plan: actPlan,
        note: actNote,
      };
      if (withPlaylist) {
        body.playlist =
          plType === "m3u"
            ? { type: "m3u", name: plName, url: plUrl, lock: plLock }
            : {
                type: "xtream",
                name: plName,
                server: plServer,
                username: plUser,
                password: plPass,
                lock: plLock,
              };
      }
      const res = await fetch("/api/reseller/activate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ kind: "err", text: json.error || "Activation impossible." });
      } else {
        setActMac("");
        setActNote("");
        setPlUrl("");
        setPlServer("");
        setPlUser("");
        setPlPass("");
        setBanner({
          kind: "ok",
          text: `Appareil ${json.result.mac_address} activé ! Nouveau solde : ${json.result.credits_balance} crédit(s).`,
        });
        await loadOverview();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleInjectPlaylist(e: React.FormEvent) {
    e.preventDefault();
    if (!plTargetDevice) return;
    setBusy(true);
    setBanner(null);
    try {
      const payload =
        plType === "m3u"
          ? { device_id: plTargetDevice.id, type: "m3u", name: plName, url: plUrl, is_locked_by_reseller: plLock }
          : {
              device_id: plTargetDevice.id,
              type: "xtream",
              name: plName,
              server: plServer,
              username: plUser,
              password: plPass,
              is_locked_by_reseller: plLock,
            };
      const res = await fetch("/api/reseller/playlists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ kind: "err", text: json.error || "Erreur d'injection." });
      } else {
        setPlTargetDevice(null);
        setPlUrl("");
        setPlServer("");
        setPlUser("");
        setPlPass("");
        setBanner({ kind: "ok", text: "Playlist envoyée sur l'appareil du client." });
        await loadOverview();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteResellerPlaylist(id: string) {
    const res = await fetch(`/api/reseller/playlists/${id}`, { method: "DELETE" });
    if (res.ok) {
      setBanner({ kind: "ok", text: "Playlist supprimée." });
      await loadOverview();
    }
  }

  async function handleTransferMac(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setBanner(null);
    try {
      const res = await fetch("/api/reseller/transfer-mac", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ old_mac: oldMac, new_mac: newMac, app_id: actApp }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ kind: "err", text: json.error || "Transfert impossible." });
      } else {
        setOldMac("");
        setNewMac("");
        setBanner({
          kind: "ok",
          text: `Licence et playlists transférées de ${json.result.old_mac} vers ${json.result.new_mac}.`,
        });
        await loadOverview();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDnsReplace(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setBanner(null);
    try {
      const res = await fetch("/api/reseller/dns-replace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ old_domain: oldDomain, new_domain: newDomain }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ kind: "err", text: json.error || "Remplacement DNS impossible." });
      } else {
        setBanner({
          kind: "ok",
          text: `DNS mis à jour sur ${json.updated_playlists} playlist(s) (${json.affected_devices} appareil(s)).`,
        });
        await loadOverview();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateSub(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setBanner(null);
    try {
      const res = await fetch("/api/reseller/sub-resellers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          display_name: subName,
          email: subEmail,
          password: subPass,
          initial_credits: Number(subCredits) || 0,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ kind: "err", text: json.error || "Création impossible." });
      } else {
        setSubName("");
        setSubEmail("");
        setSubPass("");
        setSubCredits(0);
        setBanner({ kind: "ok", text: "Sous-revendeur créé avec succès." });
        await loadOverview();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSendCredits(e: React.FormEvent) {
    e.preventDefault();
    if (!transferSubId) return;
    setBusy(true);
    setBanner(null);
    try {
      const res = await fetch("/api/reseller/transfer-credits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sub_reseller_id: transferSubId, amount: Number(transferAmount) }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ kind: "err", text: json.error || "Transfert refusé." });
      } else {
        setBanner({ kind: "ok", text: `${transferAmount} crédits transférés au sous-revendeur.` });
        await loadOverview();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleBuyPack(planCode: string, provider: "stripe" | "paypal") {
    setBusy(true);
    setBanner(null);
    try {
      const res = await fetch("/api/reseller/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan_code: planCode, provider }),
      });
      const json = await res.json();
      if (!res.ok || !json.checkout_url) {
        setBanner({ kind: "err", text: json.error || "Erreur checkout." });
      } else {
        window.location.href = json.checkout_url;
      }
    } finally {
      setBusy(false);
    }
  }

  if (loading || !data) {
    return (
      <div className="min-h-screen">
        <BrandHeader />
        <div className="py-24 text-center text-sm text-[#8e9bb5]">Chargement du panel revendeur…</div>
      </div>
    );
  }

  const tabs: Array<{ id: TabKey; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "activate", label: "Activer MAC", icon: Zap },
    { id: "devices", label: `Mes appareils (${data.stats.total_devices})`, icon: Tv },
    { id: "tools", label: "Transfert MAC & DNS", icon: ArrowLeftRight },
    ...(data.profile.role !== "sub_reseller"
      ? [{ id: "subs" as TabKey, label: `Sous-revendeurs (${data.stats.sub_resellers_count})`, icon: Users }]
      : []),
    { id: "credits", label: "Crédits & Historique", icon: Coins },
  ];

  return (
    <div className="min-h-screen">
      <div>
      <BrandHeader
        userLabel={`${data.profile.display_name} · ${data.profile.credits_balance} crédits`}
        showAdminNav={data.profile.role === "super_admin"}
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

        {/* KPI Bar */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="glass-card glass-hover rounded-2xl border-[#7dede5]/35 p-5 shadow-[0_0_30px_-12px_rgba(125,237,229,0.45)]">
            <span className="mac-mono text-[11px] font-semibold uppercase tracking-widest text-[#7dede5]">
              // SOLDE CRÉDITS
            </span>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="grad-text mac-mono text-3xl font-extrabold">
                {data.profile.credits_balance}
              </span>
              <span className="text-xs text-[#8e9bb5]">sans expiration</span>
            </div>
          </div>
          <div className="glass-card glass-hover rounded-2xl p-5">
            <span className="mac-mono text-[11px] font-semibold uppercase tracking-widest text-[#40baff]">
              // APPAREILS ACTIFS
            </span>
            <div className="mac-mono mt-2 text-3xl font-extrabold text-white">
              {data.stats.active_devices}
              <span className="ml-2 text-xs font-normal text-[#8e9bb5]">
                / {data.stats.total_devices} gérés
              </span>
            </div>
          </div>
          <div className="glass-card glass-hover rounded-2xl p-5">
            <span className="mac-mono text-[11px] font-semibold uppercase tracking-widest text-amber-300">
              // EXPIRENT &lt; 15J
            </span>
            <div className="mac-mono mt-2 text-3xl font-extrabold text-white">
              {data.stats.expiring_soon}
            </div>
          </div>
          <div className="glass-card glass-hover rounded-2xl p-5">
            <span className="mac-mono text-[11px] font-semibold uppercase tracking-widest text-[#88a8ff]">
              // SOUS-REVENDEURS
            </span>
            <div className="mac-mono mt-2 text-3xl font-extrabold text-white">
              {data.stats.sub_resellers_count}
            </div>
          </div>
        </section>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
          {tabs.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition ${
                  tab === t.id
                    ? "bg-[#40baff]/20 text-white ring-1 ring-[#40baff]/50"
                    : "bg-white/5 text-[#8e9bb5] hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: ACTIVATE MAC */}
        {tab === "activate" && (
          <section className="glass-card max-w-2xl rounded-3xl p-6 sm:p-8">
            <h2 className="text-xl font-bold text-white">Activation instantanée par MAC</h2>
            <p className="mt-1 text-xs text-[#8e9bb5]">
              Barème IBOSOL : <strong>1 crédit = 1 An</strong> · <strong>2 crédits = À Vie</strong>.
              L&apos;appareil doit avoir ouvert ApazPlayer au moins une fois.
            </p>

            <form onSubmit={handleActivate} className="mt-6 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-[#8e9bb5]">
                    Adresse MAC client
                  </span>
                  <input
                    type="text"
                    required
                    value={actMac}
                    onChange={(e) => setActMac(formatMacInput(e.target.value))}
                    placeholder="A4:7F:2C:91:0B:E3"
                    className="input-apaz mac-mono w-full rounded-xl px-4 py-2.5 text-sm"
                  />
                </label>

                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-[#8e9bb5]">
                    Application
                  </span>
                  <select
                    value={actApp}
                    onChange={(e) => setActApp(e.target.value)}
                    className="input-apaz w-full rounded-xl px-3.5 py-2.5 text-sm"
                  >
                    {data.apps.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setActPlan("1y")}
                  className={`rounded-2xl border p-4 text-left transition ${
                    actPlan === "1y"
                      ? "border-[#40baff] bg-[#40baff]/12"
                      : "border-white/10 bg-white/[0.02]"
                  }`}
                >
                  <div className="text-sm font-bold text-white">Licence 1 An</div>
                  <div className="mt-1 text-xs text-[#7dede5]">Coût : 1 crédit</div>
                </button>
                <button
                  type="button"
                  onClick={() => setActPlan("lifetime")}
                  className={`rounded-2xl border p-4 text-left transition ${
                    actPlan === "lifetime"
                      ? "border-[#7dede5] bg-[#7dede5]/12"
                      : "border-white/10 bg-white/[0.02]"
                  }`}
                >
                  <div className="text-sm font-bold text-white">Licence À Vie</div>
                  <div className="mt-1 text-xs text-[#7dede5]">Coût : 2 crédits</div>
                </button>
              </div>

              <input
                type="text"
                value={actNote}
                onChange={(e) => setActNote(e.target.value)}
                placeholder="Note client (ex. M. Dupont — TV Salon)"
                className="input-apaz w-full rounded-xl px-4 py-2.5 text-sm"
              />

              <label className="flex items-center gap-2.5 text-xs text-[#c5d9e8]">
                <input
                  type="checkbox"
                  checked={withPlaylist}
                  onChange={(e) => setWithPlaylist(e.target.checked)}
                  className="h-4 w-4 accent-[#40baff]"
                />
                Injecter une playlist M3U / Xtream en même temps que l&apos;activation
              </label>

              {withPlaylist && (
                <div className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setPlType("m3u")}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                        plType === "m3u" ? "bg-[#40baff]/20 text-white" : "text-[#8e9bb5]"
                      }`}
                    >
                      M3U
                    </button>
                    <button
                      type="button"
                      onClick={() => setPlType("xtream")}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                        plType === "xtream" ? "bg-[#40baff]/20 text-white" : "text-[#8e9bb5]"
                      }`}
                    >
                      Xtream
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    value={plName}
                    onChange={(e) => setPlName(e.target.value)}
                    placeholder="Nom playlist"
                    className="input-apaz w-full rounded-xl px-3.5 py-2 text-sm"
                  />
                  {plType === "m3u" ? (
                    <input
                      type="url"
                      required
                      value={plUrl}
                      onChange={(e) => setPlUrl(e.target.value)}
                      placeholder="https://..."
                      className="input-apaz w-full rounded-xl px-3.5 py-2 text-sm"
                    />
                  ) : (
                    <div className="grid gap-2 sm:grid-cols-3">
                      <input
                        type="url"
                        required
                        value={plServer}
                        onChange={(e) => setPlServer(e.target.value)}
                        placeholder="http://serveur:8080"
                        className="input-apaz rounded-xl px-3 py-2 text-sm"
                      />
                      <input
                        type="text"
                        required
                        value={plUser}
                        onChange={(e) => setPlUser(e.target.value)}
                        placeholder="Utilisateur"
                        className="input-apaz rounded-xl px-3 py-2 text-sm"
                      />
                      <input
                        type="password"
                        required
                        value={plPass}
                        onChange={(e) => setPlPass(e.target.value)}
                        placeholder="Mot de passe"
                        className="input-apaz rounded-xl px-3 py-2 text-sm"
                      />
                    </div>
                  )}
                  <label className="flex items-center gap-2 text-xs text-[#8e9bb5]">
                    <input
                      type="checkbox"
                      checked={plLock}
                      onChange={(e) => setPlLock(e.target.checked)}
                    />
                    Protéger l&apos;URL (masquer sur le portail client)
                  </label>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="btn-apaz flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm"
              >
                <Zap className="h-4 w-4" />
                {busy
                  ? "Activation en cours…"
                  : `Activer (${actPlan === "1y" ? "1 crédit" : "2 crédits"})`}
              </button>
            </form>
          </section>
        )}

        {/* TAB 2: MANAGED DEVICES */}
        {tab === "devices" && (
          <section className="glass-card rounded-3xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative w-full max-w-xs">
                <Search className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-[#8e9bb5]" />
                <input
                  type="search"
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder="Rechercher MAC ou note…"
                  className="input-apaz w-full rounded-xl py-2 pl-9 pr-3 text-xs"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  ["all", "Tous"],
                  ["active", "Actifs"],
                  ["expiring", "Expire < 15j"],
                  ["expired", "Expirés"],
                ].map(([val, lbl]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setStatusFilter(val)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      statusFilter === val
                        ? "bg-white/15 text-white"
                        : "bg-white/5 text-[#8e9bb5] hover:text-white"
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-[#8e9bb5]">
                  <tr>
                    <th className="pb-3 pr-4">MAC / Note</th>
                    <th className="pb-3 pr-4">Plateforme</th>
                    <th className="pb-3 pr-4">Statut</th>
                    <th className="pb-3 pr-4">Expiration</th>
                    <th className="pb-3 pr-4">Playlists</th>
                    <th className="pb-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {data.devices.map((d) => (
                    <tr key={d.id} className="hover:bg-white/[0.02]">
                      <td className="py-3.5 pr-4">
                        <div className="mac-mono font-bold text-white">{d.mac_address}</div>
                        {d.note && <div className="text-[11px] text-[#8e9bb5]">{d.note}</div>}
                      </td>
                      <td className="py-3.5 pr-4 uppercase text-[#c5d9e8]">{d.platform}</td>
                      <td className="py-3.5 pr-4">
                        <StatusBadge status={d.effective_status} />
                      </td>
                      <td className="py-3.5 pr-4 text-[#c5d9e8]">
                        {d.effective_status === "active_lifetime"
                          ? "Permanent"
                          : formatDateFr(d.license_expires_at)}
                      </td>
                      <td className="py-3.5 pr-4">
                        <div className="flex flex-wrap gap-1.5">
                          {d.device_playlists?.map((pl) => (
                            <span
                              key={pl.id}
                              className="inline-flex items-center gap-1 rounded-md bg-white/8 px-2 py-0.5 text-[11px] text-[#c5d9e8]"
                            >
                              {pl.name} ({pl.host_preview || pl.type})
                              <button
                                type="button"
                                onClick={() => handleDeleteResellerPlaylist(pl.id)}
                                className="text-rose-300 hover:text-rose-200"
                                title="Supprimer"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => setPlTargetDevice({ id: d.id, mac: d.mac_address })}
                          className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-[#7dede5] hover:bg-white/10"
                        >
                          <Plus className="h-3.5 w-3.5" /> Playlist
                        </button>
                      </td>
                    </tr>
                  ))}
                  {data.devices.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-[#8e9bb5]">
                        Aucun appareil trouvé.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {plTargetDevice && (
              <div className="mt-6 rounded-2xl border border-[#40baff]/35 bg-[#070d1a] p-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white">
                    Envoyer une playlist vers{" "}
                    <span className="mac-mono text-[#7dede5]">{plTargetDevice.mac}</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setPlTargetDevice(null)}
                    className="text-xs text-[#8e9bb5] hover:text-white"
                  >
                    Fermer
                  </button>
                </div>
                <form onSubmit={handleInjectPlaylist} className="mt-4 space-y-3">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setPlType("m3u")}
                      className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                        plType === "m3u" ? "bg-[#40baff]/25 text-white" : "bg-white/5 text-[#8e9bb5]"
                      }`}
                    >
                      M3U
                    </button>
                    <button
                      type="button"
                      onClick={() => setPlType("xtream")}
                      className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                        plType === "xtream" ? "bg-[#40baff]/25 text-white" : "bg-white/5 text-[#8e9bb5]"
                      }`}
                    >
                      Xtream
                    </button>
                  </div>
                  <input
                    type="text"
                    required
                    value={plName}
                    onChange={(e) => setPlName(e.target.value)}
                    placeholder="Nom playlist"
                    className="input-apaz w-full rounded-xl px-3.5 py-2 text-sm"
                  />
                  {plType === "m3u" ? (
                    <input
                      type="url"
                      required
                      value={plUrl}
                      onChange={(e) => setPlUrl(e.target.value)}
                      placeholder="https://..."
                      className="input-apaz w-full rounded-xl px-3.5 py-2 text-sm"
                    />
                  ) : (
                    <div className="grid gap-2 sm:grid-cols-3">
                      <input
                        type="url"
                        required
                        value={plServer}
                        onChange={(e) => setPlServer(e.target.value)}
                        placeholder="http://serveur:8080"
                        className="input-apaz rounded-xl px-3 py-2 text-sm"
                      />
                      <input
                        type="text"
                        required
                        value={plUser}
                        onChange={(e) => setPlUser(e.target.value)}
                        placeholder="Utilisateur"
                        className="input-apaz rounded-xl px-3 py-2 text-sm"
                      />
                      <input
                        type="password"
                        required
                        value={plPass}
                        onChange={(e) => setPlPass(e.target.value)}
                        placeholder="Mot de passe"
                        className="input-apaz rounded-xl px-3 py-2 text-sm"
                      />
                    </div>
                  )}
                  <button type="submit" disabled={busy} className="btn-apaz rounded-xl px-5 py-2 text-xs">
                    Envoyer la playlist
                  </button>
                </form>
              </div>
            )}
          </section>
        )}

        {/* TAB 3: MAC TRANSFER & BULK DNS */}
        {tab === "tools" && (
          <section className="grid gap-6 lg:grid-cols-2">
            <div className="glass-card rounded-3xl p-6">
              <h2 className="flex items-center gap-2 text-lg font-bold text-white">
                <ArrowLeftRight className="h-5 w-5 text-[#7dede5]" />
                Transfert de licence MAC → MAC
              </h2>
              <p className="mt-1 text-xs text-[#8e9bb5]">
                Un client change de TV ou de boîtier ? Migrez sa licence active et ses playlists vers sa nouvelle MAC (1 transfert/an inclus).
              </p>
              <form onSubmit={handleTransferMac} className="mt-5 space-y-3">
                <input
                  type="text"
                  required
                  value={oldMac}
                  onChange={(e) => setOldMac(formatMacInput(e.target.value))}
                  placeholder="Ancienne MAC (ex. AA:BB:CC:11:22:33)"
                  className="input-apaz mac-mono w-full rounded-xl px-4 py-2.5 text-sm"
                />
                <input
                  type="text"
                  required
                  value={newMac}
                  onChange={(e) => setNewMac(formatMacInput(e.target.value))}
                  placeholder="Nouvelle MAC (ex. DD:EE:FF:44:55:66)"
                  className="input-apaz mac-mono w-full rounded-xl px-4 py-2.5 text-sm"
                />
                <button type="submit" disabled={busy} className="btn-apaz w-full rounded-xl py-2.5 text-sm">
                  Transférer la licence
                </button>
              </form>
            </div>

            <div className="glass-card rounded-3xl p-6">
              <h2 className="flex items-center gap-2 text-lg font-bold text-white">
                <Globe className="h-5 w-5 text-[#40baff]" />
                Remplacement DNS en masse (IBOSOL)
              </h2>
              <p className="mt-1 text-xs text-[#8e9bb5]">
                Changez instantanément un nom de domaine serveur sur toutes les playlists M3U et Xtream de vos clients gérés.
              </p>
              <form onSubmit={handleDnsReplace} className="mt-5 space-y-3">
                <input
                  type="text"
                  required
                  value={oldDomain}
                  onChange={(e) => setOldDomain(e.target.value)}
                  placeholder="Ancien domaine (ex. old-dns.example:8080)"
                  className="input-apaz w-full rounded-xl px-4 py-2.5 text-sm"
                />
                <input
                  type="text"
                  required
                  value={newDomain}
                  onChange={(e) => setNewDomain(e.target.value)}
                  placeholder="Nouveau domaine (ex. https://new-dns.example)"
                  className="input-apaz w-full rounded-xl px-4 py-2.5 text-sm"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-xl border border-[#40baff]/40 bg-[#40baff]/15 py-2.5 text-sm font-semibold text-white hover:bg-[#40baff]/25"
                >
                  Remplacer sur toute ma flotte
                </button>
              </form>
            </div>
          </section>
        )}

        {/* TAB 4: SUB-RESELLERS */}
        {tab === "subs" && (
          <section className="grid gap-6 lg:grid-cols-5">
            <div className="glass-card space-y-6 rounded-3xl p-6 lg:col-span-2">
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold text-white">
                  <UserPlus className="h-4 w-4 text-[#7dede5]" />
                  Créer un sous-revendeur
                </h2>
                <form onSubmit={handleCreateSub} className="mt-4 space-y-3">
                  <input
                    type="text"
                    required
                    value={subName}
                    onChange={(e) => setSubName(e.target.value)}
                    placeholder="Nom du sous-revendeur"
                    className="input-apaz w-full rounded-xl px-3.5 py-2 text-sm"
                  />
                  <input
                    type="email"
                    required
                    value={subEmail}
                    onChange={(e) => setSubEmail(e.target.value)}
                    placeholder="Email de connexion"
                    className="input-apaz w-full rounded-xl px-3.5 py-2 text-sm"
                  />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={subPass}
                    onChange={(e) => setSubPass(e.target.value)}
                    placeholder="Mot de passe (8 car. min)"
                    className="input-apaz w-full rounded-xl px-3.5 py-2 text-sm"
                  />
                  <input
                    type="number"
                    min={0}
                    value={subCredits}
                    onChange={(e) => setSubCredits(Number(e.target.value))}
                    placeholder="Crédits initiaux"
                    className="input-apaz w-full rounded-xl px-3.5 py-2 text-sm"
                  />
                  <button type="submit" disabled={busy} className="btn-apaz w-full rounded-xl py-2.5 text-xs">
                    Créer le compte
                  </button>
                </form>
              </div>

              {data.sub_resellers.length > 0 && (
                <div className="border-t border-white/10 pt-5">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-white">
                    <Send className="h-4 w-4 text-[#40baff]" />
                    Transférer des crédits
                  </h3>
                  <form onSubmit={handleSendCredits} className="mt-3 space-y-2.5">
                    <select
                      required
                      value={transferSubId}
                      onChange={(e) => setTransferSubId(e.target.value)}
                      className="input-apaz w-full rounded-xl px-3 py-2 text-sm"
                    >
                      <option value="">Choisir un sous-revendeur…</option>
                      {data.sub_resellers.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.display_name} ({s.credits_balance} cr)
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      required
                      value={transferAmount}
                      onChange={(e) => setTransferAmount(Number(e.target.value))}
                      className="input-apaz w-full rounded-xl px-3.5 py-2 text-sm"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full rounded-xl border border-[#7dede5]/35 bg-[#7dede5]/10 py-2 text-xs font-semibold text-[#c8f4ff] hover:bg-[#7dede5]/20"
                    >
                      Envoyer les crédits
                    </button>
                  </form>
                </div>
              )}
            </div>

            <div className="glass-card rounded-3xl p-6 lg:col-span-3">
              <h2 className="text-base font-bold text-white">Votre réseau ({data.sub_resellers.length})</h2>
              <div className="mt-4 space-y-3">
                {data.sub_resellers.map((s) => (
                  <div
                    key={s.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3"
                  >
                    <div>
                      <div className="font-semibold text-white">{s.display_name}</div>
                      <div className="text-xs text-[#8e9bb5]">{s.email}</div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="rounded-full bg-[#7dede5]/15 px-3 py-1 text-xs font-bold text-[#7dede5]">
                        {s.credits_balance} crédits
                      </span>
                      <span
                        className={`text-xs font-semibold ${
                          s.is_suspended ? "text-rose-300" : "text-emerald-300"
                        }`}
                      >
                        {s.is_suspended ? "Suspendu" : "Actif"}
                      </span>
                    </div>
                  </div>
                ))}
                {data.sub_resellers.length === 0 && (
                  <p className="py-8 text-center text-xs text-[#8e9bb5]">
                    Aucun sous-revendeur créé pour le moment.
                  </p>
                )}
              </div>
            </div>
          </section>
        )}

        {/* TAB 5: BUY CREDITS & LEDGER */}
        {tab === "credits" && (
          <section className="space-y-6">
            {data.profile.role === "sub_reseller" ? (
              <div className="glass-card rounded-3xl p-6 text-sm text-[#c5d9e8]">
                <h2 className="text-base font-bold text-white">Recharger vos crédits</h2>
                <p className="mt-2 text-xs text-[#8e9bb5]">
                  En tant que sous-revendeur, vos recharges de crédits s&apos;effectuent directement auprès de votre revendeur principal.
                  Votre solde actuel est de <strong className="text-[#7dede5]">{data.profile.credits_balance} crédit(s)</strong> (1 crédit = 1 An · 2 crédits = À Vie).
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#8e9bb5]">
                  <span>
                    <strong className="text-white">1 crédit</strong> = 1 licence 1 An ·{" "}
                    <strong className="text-white">2 crédits</strong> = 1 licence À Vie
                  </span>
                  <span>Crédit instantané après paiement · Facture PDF Stripe automatique</span>
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {(() => {
                    const baseUnit = data.credit_packs.reduce((max, p) => {
                      const u = p.credits_granted > 0 ? p.price_cents / p.credits_granted : 0;
                      return u > max ? u : max;
                    }, 0);
                    return data.credit_packs.map((pack) => {
                      const unitCents = pack.credits_granted > 0 ? pack.price_cents / pack.credits_granted : 0;
                      const unitStr = (unitCents / 100).toFixed(2).replace(".", ",");
                      const savePct =
                        baseUnit > 0 && unitCents < baseUnit
                          ? Math.round((1 - unitCents / baseUnit) * 100)
                          : 0;
                      const isPopular = pack.code === "b2b_50";
                      const currencySym = pack.currency.toUpperCase() === "EUR" ? "€" : pack.currency.toUpperCase();
                      return (
                        <div
                          key={pack.id}
                          className={`glass-card flex flex-col justify-between rounded-3xl p-5 ${
                            isPopular ? "ring-1 ring-[#7dede5]/50" : ""
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold uppercase tracking-wider text-[#7dede5]">
                                {pack.credits_granted} crédits
                              </span>
                              <div className="flex items-center gap-1.5">
                                {isPopular && (
                                  <span className="rounded-full bg-[#7dede5]/20 px-2 py-0.5 text-[10px] font-bold text-[#7dede5]">
                                    Populaire
                                  </span>
                                )}
                                {savePct > 0 && (
                                  <span className="rounded-full bg-emerald-400/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                                    -{savePct}%
                                  </span>
                                )}
                              </div>
                            </div>
                            <h3 className="mt-1.5 text-lg font-bold text-white">{pack.label}</h3>
                            <p className="mt-1 text-xs text-[#8e9bb5]">{pack.description}</p>
                            <div className="mt-4 text-2xl font-extrabold text-white">
                              {formatPrice(pack.price_cents, pack.currency)}
                            </div>
                            <div className="mt-0.5 text-[11px] text-[#8e9bb5]">
                              soit <strong className="text-[#c5d9e8]">{unitStr} {currencySym}</strong> / crédit
                            </div>
                          </div>
                          <div className="mt-5 space-y-2">
                            <button
                              type="button"
                              disabled={!data.providers.stripe || busy}
                              onClick={() => handleBuyPack(pack.code, "stripe")}
                              className="btn-apaz flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-xs"
                            >
                              <CreditCard className="h-3.5 w-3.5" /> Payer par Stripe
                            </button>
                            <button
                              type="button"
                              disabled={!data.providers.paypal || busy}
                              onClick={() => handleBuyPack(pack.code, "paypal")}
                              className="w-full rounded-xl border border-[#40baff]/30 bg-[#40baff]/10 py-2 text-xs font-semibold text-[#c8f4ff] hover:bg-[#40baff]/20 disabled:opacity-40"
                            >
                              PayPal
                            </button>
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              </>
            )}

            <div className="glass-card rounded-3xl p-6">
              <h2 className="flex items-center gap-2 text-base font-bold text-white">
                <History className="h-4 w-4 text-[#40baff]" />
                Journal comptable des crédits (Ledger immuable)
              </h2>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/10 text-[#8e9bb5]">
                    <tr>
                      <th className="pb-2.5 pr-4">Date</th>
                      <th className="pb-2.5 pr-4">Opération</th>
                      <th className="pb-2.5 pr-4">Variation</th>
                      <th className="pb-2.5 pr-4">Solde après</th>
                      <th className="pb-2.5">Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {data.ledger.map((row) => (
                      <tr key={row.id}>
                        <td className="py-2.5 pr-4 text-[#8e9bb5]">{formatDateFr(row.created_at)}</td>
                        <td className="py-2.5 pr-4 font-medium text-white">{row.reason}</td>
                        <td
                          className={`py-2.5 pr-4 font-bold ${
                            row.delta > 0 ? "text-emerald-300" : "text-amber-300"
                          }`}
                        >
                          {row.delta > 0 ? `+${row.delta}` : row.delta}
                        </td>
                        <td className="py-2.5 pr-4 text-[#c5d9e8]">{row.balance_after}</td>
                        <td className="py-2.5 text-[#8e9bb5]">{row.note || "—"}</td>
                      </tr>
                    ))}
                    {data.ledger.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-[#8e9bb5]">
                          Aucune opération enregistrée.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}
      </main>
      </div>
    </div>
  );
}

export default function ResellerPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen">
          <BrandHeader />
          <div className="py-24 text-center text-sm text-[#8e9bb5]">Chargement du panel…</div>
        </div>
      }
    >
      <ResellerContent />
    </Suspense>
  );
}

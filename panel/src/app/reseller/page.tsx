"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeftRight,
  Coins,
  CreditCard,
  Download,
  Globe,
  History,
  Plus,
  Search,
  Send,
  Shield,
  Trash2,
  Tv,
  UserPlus,
  Users,
  Zap,
} from "lucide-react";
import { BrandHeader } from "@/components/BrandHeader";
import { AdminMfaModal } from "@/components/AdminMfaModal";
import { AppDownloadsSection } from "@/components/AppDownloadsSection";
import { PayPalMeModal, type PayPalMeSession } from "@/components/PayPalMeModal";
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
  pagination?: {
    page: number;
    limit: number;
    total: number;
    has_more: boolean;
  };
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
  providers: {
    stripe: boolean;
    paypal: boolean;
    paypal_mode?: "api" | "paypal_me" | "none";
    paypal_me_handle?: string;
  };
}

type TabKey = "activate" | "devices" | "tools" | "subs" | "credits" | "downloads";

function ResellerContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<TabKey>("activate");
  const [data, setData] = useState<ResellerOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [mfaModalOpen, setMfaModalOpen] = useState(false);
  const [mfaEnabled, setMfaEnabled] = useState<boolean | null>(null);

  useEffect(() => {
    fetch("/api/auth/mfa", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && typeof d.enabled === "boolean") setMfaEnabled(d.enabled);
      })
      .catch(() => {});
  }, []);

  // Filters
  const [searchQ, setSearchQ] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [devicePage, setDevicePage] = useState(1);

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
  const [paypalMeSession, setPaypalMeSession] = useState<PayPalMeSession | null>(null);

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
    if (devicePage > 1) qs.set("page", String(devicePage));
    const res = await fetch(`/api/reseller/overview?${qs.toString()}`, { cache: "no-store" });
    if (res.status === 401) {
      router.replace("/login?space=reseller");
      return;
    }
    if (res.ok) {
      setData(await res.json());
    }
    setLoading(false);
  }, [router, searchQ, statusFilter, devicePage]);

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
      if (!res.ok) {
        setBanner({ kind: "err", text: json.error || "Erreur checkout." });
      } else if (json.mode === "paypal_me" && json.paypal_me_url) {
        setPaypalMeSession({
          paypal_me_url: json.paypal_me_url,
          paypal_me_handle: json.paypal_me_handle || "ApazPlayer",
          plan_code: json.plan_code,
          plan_label: json.plan_label,
          amount_cents: json.amount_cents,
          currency: json.currency,
          reference: json.reference,
        });
      } else if (json.checkout_url) {
        window.location.href = json.checkout_url;
      } else {
        setBanner({ kind: "err", text: "Erreur checkout." });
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
    { id: "downloads", label: "Téléchargements", icon: Download },
  ];

  return (
    <div className="min-h-screen">
      <div>
      <BrandHeader
        userLabel={`${data.profile.display_name} · ${data.profile.credits_balance} crédits`}
        showAdminNav={data.profile.role === "super_admin"}
        onLogout={handleLogout}
        rightSlot={
          <button
            type="button"
            onClick={() => setMfaModalOpen(true)}
            title={
              mfaEnabled
                ? "Double authentification (2FA) activée"
                : "Activer la double authentification (2FA)"
            }
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
              mfaEnabled
                ? "border-emerald-400/30 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                : "border-amber-400/35 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
            }`}
          >
            <Shield className="h-3.5 w-3.5" />
            <span>{mfaEnabled ? "2FA active" : "Activer 2FA"}</span>
          </button>
        }
      />

      <AdminMfaModal
        open={mfaModalOpen}
        onClose={() => setMfaModalOpen(false)}
        onStatusChange={(enabled) => setMfaEnabled(enabled)}
        accountLabel={data.profile.role === "super_admin" ? "Super-Admin" : "Revendeur"}
      />

      <main className="mx-auto max-w-6xl space-y-7 px-5 pb-24 pt-10 sm:px-8 sm:pt-12">
        {banner && (
          <div
            className={`rounded-2xl border px-5 py-3.5 text-sm backdrop-blur-xl ${
              banner.kind === "ok"
                ? "border-emerald-400/25 bg-emerald-500/10 text-emerald-200"
                : "border-rose-500/25 bg-rose-500/10 text-rose-200"
            }`}
          >
            {banner.text}
          </div>
        )}

        {/* KPI Bar */}
        <section className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-3xl border border-white/[0.12] bg-white/[0.035] p-5 backdrop-blur-2xl">
            <span className="text-xs font-medium text-[#8e9bb5]">
              Solde crédits
            </span>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-semibold tracking-tight text-white">
                {data.profile.credits_balance}
              </span>
              <span className="text-xs text-[#6e7e99]">sans expiration</span>
            </div>
          </div>
          <div className="rounded-3xl border border-white/[0.08] bg-white/[0.025] p-5 backdrop-blur-xl">
            <span className="text-xs font-medium text-[#8e9bb5]">
              Appareils actifs
            </span>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-semibold tracking-tight text-white">
                {data.stats.active_devices}
              </span>
              <span className="text-xs text-[#6e7e99]">
                / {data.stats.total_devices} gérés
              </span>
            </div>
          </div>
          <div className="rounded-3xl border border-white/[0.08] bg-white/[0.025] p-5 backdrop-blur-xl">
            <span className="text-xs font-medium text-[#8e9bb5]">
              Expirent &lt; 15j
            </span>
            <div className="mt-2 text-3xl font-semibold tracking-tight text-white">
              {data.stats.expiring_soon}
            </div>
          </div>
          <div className="rounded-3xl border border-white/[0.08] bg-white/[0.025] p-5 backdrop-blur-xl">
            <span className="text-xs font-medium text-[#8e9bb5]">
              Sous-revendeurs
            </span>
            <div className="mt-2 text-3xl font-semibold tracking-tight text-white">
              {data.stats.sub_resellers_count}
            </div>
          </div>
        </section>

        {/* Tabs */}
        <div className="inline-flex flex-wrap gap-1 rounded-2xl border border-white/[0.08] bg-black/30 p-1 backdrop-blur-xl">
          {tabs.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-medium transition ${
                  tab === t.id
                    ? "bg-white/[0.14] text-white shadow-sm"
                    : "text-[#8e9bb5] hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: ACTIVATE MAC */}
        {tab === "activate" && (
          <section className="max-w-2xl rounded-[28px] border border-white/[0.09] bg-white/[0.03] p-6 backdrop-blur-2xl sm:p-8">
            <h2 className="text-lg font-semibold tracking-tight text-white sm:text-xl">
              Activation instantanée par MAC
            </h2>
            <p className="mt-1.5 text-xs text-[#8e9bb5]">
              1 crédit = 1 An · 2 crédits = À Vie. L&apos;appareil doit avoir ouvert ApazPlayer au moins une fois.
            </p>

            <form onSubmit={handleActivate} className="mt-6 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-2 block text-xs font-medium text-[#8e9bb5]">
                    Adresse MAC client
                  </span>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={actMac}
                    onChange={(e) => setActMac(formatMacInput(e.target.value))}
                    placeholder="A4:7F:2C:91:0B:E3"
                    className="mac-mono w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-3 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30 focus:bg-black/45"
                  />
                </label>

                <label className="block">
                  <span className="mb-2 block text-xs font-medium text-[#8e9bb5]">
                    Application
                  </span>
                  <select
                    value={actApp}
                    onChange={(e) => setActApp(e.target.value)}
                    className="w-full rounded-2xl border border-white/12 bg-[#070d1a] px-4 py-3 text-sm text-white outline-none transition focus:border-white/30"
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
                      ? "border-white/25 bg-white/[0.08]"
                      : "border-white/[0.08] bg-black/20 hover:border-white/15"
                  }`}
                >
                  <div className="text-sm font-semibold text-white">Licence 1 An</div>
                  <div className="mt-1 text-xs text-[#8e9bb5]">Coût : 1 crédit</div>
                </button>
                <button
                  type="button"
                  onClick={() => setActPlan("lifetime")}
                  className={`rounded-2xl border p-4 text-left transition ${
                    actPlan === "lifetime"
                      ? "border-white/25 bg-white/[0.08]"
                      : "border-white/[0.08] bg-black/20 hover:border-white/15"
                  }`}
                >
                  <div className="text-sm font-semibold text-white">Licence À Vie</div>
                  <div className="mt-1 text-xs text-[#8e9bb5]">Coût : 2 crédits</div>
                </button>
              </div>

              <input
                type="text"
                value={actNote}
                onChange={(e) => setActNote(e.target.value)}
                placeholder="Note client (ex. M. Dupont — TV Salon)"
                className="w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-3 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30 focus:bg-black/45"
              />

              <label className="flex items-center gap-2.5 text-xs text-[#c5d9e8]">
                <input
                  type="checkbox"
                  checked={withPlaylist}
                  onChange={(e) => setWithPlaylist(e.target.checked)}
                  className="h-4 w-4 accent-white"
                />
                Injecter une playlist M3U / Xtream en même temps que l&apos;activation
              </label>

              {withPlaylist && (
                <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-black/25 p-4">
                  <div className="inline-flex rounded-xl border border-white/[0.07] bg-black/30 p-1">
                    <button
                      type="button"
                      onClick={() => setPlType("m3u")}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                        plType === "m3u" ? "bg-white/[0.14] text-white" : "text-[#8e9bb5] hover:text-white"
                      }`}
                    >
                      M3U
                    </button>
                    <button
                      type="button"
                      onClick={() => setPlType("xtream")}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                        plType === "xtream" ? "bg-white/[0.14] text-white" : "text-[#8e9bb5] hover:text-white"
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
                    className="w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-2.5 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30"
                  />
                  {plType === "m3u" ? (
                    <input
                      type="url"
                      required
                      dir="ltr"
                      value={plUrl}
                      onChange={(e) => setPlUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-2.5 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30"
                    />
                  ) : (
                    <div className="grid gap-2.5 sm:grid-cols-3">
                      <input
                        type="url"
                        required
                        dir="ltr"
                        value={plServer}
                        onChange={(e) => setPlServer(e.target.value)}
                        placeholder="http://serveur:8080"
                        className="rounded-2xl border border-white/12 bg-black/30 px-3.5 py-2.5 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30"
                      />
                      <input
                        type="text"
                        required
                        dir="ltr"
                        value={plUser}
                        onChange={(e) => setPlUser(e.target.value)}
                        placeholder="Utilisateur"
                        className="rounded-2xl border border-white/12 bg-black/30 px-3.5 py-2.5 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30"
                      />
                      <input
                        type="password"
                        required
                        dir="ltr"
                        value={plPass}
                        onChange={(e) => setPlPass(e.target.value)}
                        placeholder="Mot de passe"
                        className="rounded-2xl border border-white/12 bg-black/30 px-3.5 py-2.5 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30"
                      />
                    </div>
                  )}
                  <label className="flex items-center gap-2 text-xs text-[#8e9bb5]">
                    <input
                      type="checkbox"
                      checked={plLock}
                      onChange={(e) => setPlLock(e.target.checked)}
                      className="accent-white"
                    />
                    Protéger l&apos;URL (masquer sur le portail client)
                  </label>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white py-3.5 text-sm font-semibold text-[#060911] transition hover:bg-white/90 active:scale-[0.99] disabled:opacity-50"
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
          <section className="rounded-[28px] border border-white/[0.09] bg-white/[0.03] p-6 backdrop-blur-2xl sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative w-full max-w-xs">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6e7e99]" />
                <input
                  type="search"
                  value={searchQ}
                  onChange={(e) => {
                    setSearchQ(e.target.value);
                    setDevicePage(1);
                  }}
                  placeholder="Rechercher MAC ou note…"
                  className="w-full rounded-2xl border border-white/12 bg-black/30 py-2.5 pl-10 pr-4 text-xs text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30"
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
                    onClick={() => {
                      setStatusFilter(val);
                      setDevicePage(1);
                    }}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                      statusFilter === val
                        ? "bg-white/[0.14] text-white"
                        : "bg-white/[0.04] text-[#8e9bb5] hover:text-white"
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-6 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/[0.08] text-[#6e7e99]">
                  <tr>
                    <th className="pb-3 pr-4 font-medium">MAC / Note</th>
                    <th className="pb-3 pr-4 font-medium">Plateforme</th>
                    <th className="pb-3 pr-4 font-medium">Statut</th>
                    <th className="pb-3 pr-4 font-medium">Expiration</th>
                    <th className="pb-3 pr-4 font-medium">Playlists</th>
                    <th className="pb-3 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {data.devices.map((d) => (
                    <tr key={d.id} className="transition hover:bg-white/[0.02]">
                      <td className="py-3.5 pr-4">
                        <div className="mac-mono font-semibold text-white">{d.mac_address}</div>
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
                              className="inline-flex items-center gap-1 rounded-lg bg-white/[0.07] px-2 py-0.5 text-[11px] text-[#c5d9e8]"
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
                          className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-[11px] font-medium text-white transition hover:bg-white/[0.1]"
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

            {data.pagination && (data.pagination.page > 1 || data.pagination.has_more) && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-4 text-xs text-[#8e9bb5]">
                <span>
                  Page <strong className="text-white">{data.pagination.page}</strong> /{" "}
                  {Math.max(1, Math.ceil(data.pagination.total / data.pagination.limit))} •{" "}
                  {data.pagination.total} appareil{data.pagination.total > 1 ? "s" : ""}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={data.pagination.page <= 1}
                    onClick={() => setDevicePage((p) => Math.max(1, p - 1))}
                    className="rounded-xl border border-white/12 bg-white/[0.04] px-3 py-1.5 font-medium text-white transition hover:bg-white/[0.1] disabled:opacity-40"
                  >
                    Précédent
                  </button>
                  <button
                    type="button"
                    disabled={!data.pagination.has_more}
                    onClick={() => setDevicePage((p) => p + 1)}
                    className="rounded-xl border border-white/12 bg-white/[0.04] px-3 py-1.5 font-medium text-white transition hover:bg-white/[0.1] disabled:opacity-40"
                  >
                    Suivant
                  </button>
                </div>
              </div>
            )}

            {plTargetDevice && (
              <div className="mt-6 rounded-2xl border border-white/12 bg-black/30 p-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-white">
                    Envoyer une playlist vers{" "}
                    <span className="mac-mono text-[#7dede5]">{plTargetDevice.mac}</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setPlTargetDevice(null)}
                    className="text-xs text-[#8e9bb5] transition hover:text-white"
                  >
                    Fermer
                  </button>
                </div>
                <form onSubmit={handleInjectPlaylist} className="mt-4 space-y-3">
                  <div className="inline-flex rounded-xl border border-white/[0.07] bg-black/30 p-1">
                    <button
                      type="button"
                      onClick={() => setPlType("m3u")}
                      className={`rounded-lg px-3 py-1 text-xs font-medium transition ${
                        plType === "m3u" ? "bg-white/[0.14] text-white" : "text-[#8e9bb5] hover:text-white"
                      }`}
                    >
                      M3U
                    </button>
                    <button
                      type="button"
                      onClick={() => setPlType("xtream")}
                      className={`rounded-lg px-3 py-1 text-xs font-medium transition ${
                        plType === "xtream" ? "bg-white/[0.14] text-white" : "text-[#8e9bb5] hover:text-white"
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
                    className="w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-2.5 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30"
                  />
                  {plType === "m3u" ? (
                    <input
                      type="url"
                      required
                      dir="ltr"
                      value={plUrl}
                      onChange={(e) => setPlUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-2.5 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30"
                    />
                  ) : (
                    <div className="grid gap-2.5 sm:grid-cols-3">
                      <input
                        type="url"
                        required
                        dir="ltr"
                        value={plServer}
                        onChange={(e) => setPlServer(e.target.value)}
                        placeholder="http://serveur:8080"
                        className="rounded-2xl border border-white/12 bg-black/30 px-3.5 py-2.5 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30"
                      />
                      <input
                        type="text"
                        required
                        dir="ltr"
                        value={plUser}
                        onChange={(e) => setPlUser(e.target.value)}
                        placeholder="Utilisateur"
                        className="rounded-2xl border border-white/12 bg-black/30 px-3.5 py-2.5 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30"
                      />
                      <input
                        type="password"
                        required
                        dir="ltr"
                        value={plPass}
                        onChange={(e) => setPlPass(e.target.value)}
                        placeholder="Mot de passe"
                        className="rounded-2xl border border-white/12 bg-black/30 px-3.5 py-2.5 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30"
                      />
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={busy}
                    className="rounded-2xl bg-white px-5 py-2.5 text-xs font-semibold text-[#060911] transition hover:bg-white/90 disabled:opacity-50"
                  >
                    Envoyer la playlist
                  </button>
                </form>
              </div>
            )}
          </section>
        )}

        {/* TAB 3: MAC TRANSFER & BULK DNS */}
        {tab === "tools" && (
          <section className="grid gap-5 lg:grid-cols-2">
            <div className="rounded-[28px] border border-white/[0.09] bg-white/[0.03] p-6 backdrop-blur-2xl sm:p-7">
              <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight text-white">
                <ArrowLeftRight className="h-4.5 w-4.5 text-[#7dede5]" />
                Transfert de licence MAC → MAC
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#8e9bb5]">
                Migrez une licence active et ses playlists vers une nouvelle MAC (1 transfert/an inclus).
              </p>
              <form onSubmit={handleTransferMac} className="mt-5 space-y-3">
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={oldMac}
                  onChange={(e) => setOldMac(formatMacInput(e.target.value))}
                  placeholder="Ancienne MAC (ex. AA:BB:CC:11:22:33)"
                  className="mac-mono w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-3 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30"
                />
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={newMac}
                  onChange={(e) => setNewMac(formatMacInput(e.target.value))}
                  placeholder="Nouvelle MAC (ex. DD:EE:FF:44:55:66)"
                  className="mac-mono w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-3 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-2xl bg-white py-3 text-sm font-semibold text-[#060911] transition hover:bg-white/90 disabled:opacity-50"
                >
                  Transférer la licence
                </button>
              </form>
            </div>

            <div className="rounded-[28px] border border-white/[0.09] bg-white/[0.03] p-6 backdrop-blur-2xl sm:p-7">
              <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight text-white">
                <Globe className="h-4.5 w-4.5 text-[#7dede5]" />
                Remplacement DNS en masse
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#8e9bb5]">
                Changez un nom de domaine serveur sur toutes les playlists M3U et Xtream de vos clients gérés.
              </p>
              <form onSubmit={handleDnsReplace} className="mt-5 space-y-3">
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={oldDomain}
                  onChange={(e) => setOldDomain(e.target.value)}
                  placeholder="Ancien domaine (ex. old-dns.example:8080)"
                  className="w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-3 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30"
                />
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={newDomain}
                  onChange={(e) => setNewDomain(e.target.value)}
                  placeholder="Nouveau domaine (ex. https://new-dns.example)"
                  className="w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-3 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-2xl border border-white/15 bg-white/[0.06] py-3 text-sm font-semibold text-white transition hover:bg-white/[0.12] disabled:opacity-50"
                >
                  Remplacer sur toute ma flotte
                </button>
              </form>
            </div>
          </section>
        )}

        {/* TAB 4: SUB-RESELLERS */}
        {tab === "subs" && (
          <section className="grid gap-5 lg:grid-cols-5">
            <div className="space-y-6 rounded-[28px] border border-white/[0.09] bg-white/[0.03] p-6 backdrop-blur-2xl lg:col-span-2">
              <div>
                <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight text-white">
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
                    className="w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-2.5 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30"
                  />
                  <input
                    type="email"
                    required
                    dir="ltr"
                    value={subEmail}
                    onChange={(e) => setSubEmail(e.target.value)}
                    placeholder="Email de connexion"
                    className="w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-2.5 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30"
                  />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={subPass}
                    onChange={(e) => setSubPass(e.target.value)}
                    placeholder="Mot de passe (8 car. min)"
                    className="w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-2.5 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30"
                  />
                  <input
                    type="number"
                    min={0}
                    value={subCredits}
                    onChange={(e) => setSubCredits(Number(e.target.value))}
                    placeholder="Crédits initiaux"
                    className="w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-2.5 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full rounded-2xl bg-white py-2.5 text-xs font-semibold text-[#060911] transition hover:bg-white/90 disabled:opacity-50"
                  >
                    Créer le compte
                  </button>
                </form>
              </div>

              {data.sub_resellers.length > 0 && (
                <div className="border-t border-white/[0.08] pt-5">
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                    <Send className="h-4 w-4 text-[#7dede5]" />
                    Transférer des crédits
                  </h3>
                  <form onSubmit={handleSendCredits} className="mt-3 space-y-2.5">
                    <select
                      required
                      value={transferSubId}
                      onChange={(e) => setTransferSubId(e.target.value)}
                      className="w-full rounded-2xl border border-white/12 bg-[#070d1a] px-4 py-2.5 text-sm text-white outline-none transition focus:border-white/30"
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
                      className="w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-2.5 text-sm text-white outline-none transition focus:border-white/30"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full rounded-2xl border border-white/15 bg-white/[0.06] py-2.5 text-xs font-semibold text-white transition hover:bg-white/[0.12] disabled:opacity-50"
                    >
                      Envoyer les crédits
                    </button>
                  </form>
                </div>
              )}
            </div>

            <div className="rounded-[28px] border border-white/[0.09] bg-white/[0.03] p-6 backdrop-blur-2xl lg:col-span-3">
              <h2 className="text-base font-semibold tracking-tight text-white">
                Votre réseau ({data.sub_resellers.length})
              </h2>
              <div className="mt-4 space-y-2.5">
                {data.sub_resellers.map((s) => (
                  <div
                    key={s.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.025] px-4 py-3.5"
                  >
                    <div>
                      <div className="text-sm font-medium text-white">{s.display_name}</div>
                      <div className="text-xs text-[#8e9bb5]">{s.email}</div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="rounded-full bg-white/[0.08] px-3 py-1 text-xs font-medium text-white">
                        {s.credits_balance} crédits
                      </span>
                      <span
                        className={`text-xs font-medium ${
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
              <div className="rounded-[28px] border border-white/[0.09] bg-white/[0.03] p-6 text-sm text-[#c5d9e8] backdrop-blur-2xl">
                <h2 className="text-base font-semibold text-white">Recharger vos crédits</h2>
                <p className="mt-2 text-xs text-[#8e9bb5]">
                  En tant que sous-revendeur, vos recharges de crédits s&apos;effectuent directement auprès de votre revendeur principal.
                  Votre solde actuel est de <strong className="text-white">{data.profile.credits_balance} crédit(s)</strong> (1 crédit = 1 An · 2 crédits = À Vie).
                </p>
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[#8e9bb5]">
                  <span>
                    <strong className="text-white">1 crédit</strong> = 1 licence 1 An ·{" "}
                    <strong className="text-white">2 crédits</strong> = 1 licence À Vie
                  </span>
                  <span>Crédit instantané après paiement · Facture PDF Stripe</span>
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
                          className={`flex flex-col justify-between rounded-[28px] border bg-white/[0.03] p-5 backdrop-blur-2xl transition hover:bg-white/[0.045] ${
                            isPopular ? "border-white/20" : "border-white/[0.09]"
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-medium text-[#8e9bb5]">
                                {pack.credits_granted} crédits
                              </span>
                              <div className="flex items-center gap-1.5">
                                {isPopular && (
                                  <span className="rounded-full bg-[#7dede5]/15 px-2 py-0.5 text-[10px] font-medium text-[#7dede5]">
                                    Populaire
                                  </span>
                                )}
                                {savePct > 0 && (
                                  <span className="rounded-full bg-white/[0.08] px-2 py-0.5 text-[10px] font-medium text-[#c5d9e8]">
                                    -{savePct}%
                                  </span>
                                )}
                              </div>
                            </div>
                            <h3 className="mt-2 text-base font-semibold tracking-tight text-white">{pack.label}</h3>
                            <p className="mt-1 text-xs text-[#8e9bb5]">{pack.description}</p>
                            <div className="mt-4 text-2xl font-semibold tracking-tight text-white">
                              {formatPrice(pack.price_cents, pack.currency)}
                            </div>
                            <div className="mt-0.5 text-[11px] text-[#6e7e99]">
                              soit <strong className="text-[#c5d9e8]">{unitStr} {currencySym}</strong> / crédit
                            </div>
                          </div>
                          <div className="mt-5 space-y-2">
                            <button
                              type="button"
                              disabled={!data.providers.stripe || busy}
                              onClick={() => handleBuyPack(pack.code, "stripe")}
                              className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-white py-2.5 text-xs font-semibold text-[#060911] transition hover:bg-white/90 disabled:opacity-40"
                            >
                              <CreditCard className="h-3.5 w-3.5" /> Carte / PayPal (Stripe)
                            </button>
                            {data.providers.paypal && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleBuyPack(pack.code, "paypal")}
                                className="w-full rounded-2xl border border-white/12 bg-white/[0.05] py-2 text-xs font-medium text-white transition hover:bg-white/[0.1] disabled:opacity-40"
                              >
                                PayPal
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              </>
            )}

            <div className="rounded-[28px] border border-white/[0.09] bg-white/[0.03] p-6 backdrop-blur-2xl">
              <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight text-white">
                <History className="h-4 w-4 text-[#7dede5]" />
                Journal comptable des crédits
              </h2>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/[0.08] text-[#6e7e99]">
                    <tr>
                      <th className="pb-2.5 pr-4 font-medium">Date</th>
                      <th className="pb-2.5 pr-4 font-medium">Opération</th>
                      <th className="pb-2.5 pr-4 font-medium">Variation</th>
                      <th className="pb-2.5 pr-4 font-medium">Solde après</th>
                      <th className="pb-2.5 font-medium">Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {data.ledger.map((row) => (
                      <tr key={row.id}>
                        <td className="py-3 pr-4 text-[#8e9bb5]">{formatDateFr(row.created_at)}</td>
                        <td className="py-3 pr-4 font-medium text-white">{row.reason}</td>
                        <td
                          className={`py-3 pr-4 font-semibold ${
                            row.delta > 0 ? "text-emerald-300" : "text-amber-300"
                          }`}
                        >
                          {row.delta > 0 ? `+${row.delta}` : row.delta}
                        </td>
                        <td className="py-3 pr-4 text-[#c5d9e8]">{row.balance_after}</td>
                        <td className="py-3 text-[#8e9bb5]">{row.note || "—"}</td>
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

        {/* TAB 6: DOWNLOADS */}
        {tab === "downloads" && (
          <AppDownloadsSection lang="fr" resellerMode />
        )}
      </main>
      <PayPalMeModal
        session={paypalMeSession}
        declareEndpoint="/api/reseller/paypal-me/declare"
        defaultEmail={data.profile.email}
        onClose={() => setPaypalMeSession(null)}
        onDeclared={(message) => {
          setPaypalMeSession(null);
          setBanner({ kind: "ok", text: message });
        }}
      />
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

"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeftRight,
  BookOpen,
  Check,
  Clock,
  Coins,
  Copy,
  CreditCard,
  Download,
  Globe,
  History,
  Plus,
  RefreshCw,
  Search,
  Send,
  Shield,
  Sparkles,
  Trash2,
  Tv,
  UserPlus,
  Users,
  X,
  Zap,
} from "lucide-react";
import { BrandHeader } from "@/components/BrandHeader";
import { AdminMfaModal } from "@/components/AdminMfaModal";
import { AppDownloadsSection } from "@/components/AppDownloadsSection";
import { usePanelI18n } from "@/components/PanelI18nProvider";
import { PayPalMeModal, type PayPalMeSession } from "@/components/PayPalMeModal";
import { ResellerClientKit } from "@/components/ResellerClientKit";
import {
  formatDateFr,
  formatMacInput,
  formatPrice,
  StatusBadge,
} from "@/components/StatusBadge";
import { RESELLER_COPY, toResellerLang } from "@/lib/reseller-i18n";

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

type TabKey = "activate" | "devices" | "kit" | "tools" | "subs" | "credits" | "downloads";

type ActivationRecap = {
  mac: string;
  planLabel: string;
  expiresLabel: string;
};

function ResellerContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { lang } = usePanelI18n();
  const uiLang = toResellerLang(lang);
  const t = RESELLER_COPY[uiLang];

  const [tab, setTab] = useState<TabKey>("activate");
  const [data, setData] = useState<ResellerOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [mfaModalOpen, setMfaModalOpen] = useState(false);
  const [mfaEnabled, setMfaEnabled] = useState<boolean | null>(null);
  const [copiedMac, setCopiedMac] = useState<string | null>(null);
  const [activationRecap, setActivationRecap] = useState<ActivationRecap | null>(null);
  const [copiedRecap, setCopiedRecap] = useState(false);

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
      setBanner({ kind: "ok", text: t.paySuccess });
      setTab("credits");
    } else if (p === "pending") {
      setBanner({ kind: "ok", text: t.payPending });
      setTab("credits");
    } else if (p === "cancelled") {
      setBanner({ kind: "err", text: t.payCancelled });
      setTab("credits");
    } else if (p === "error") {
      setBanner({ kind: "err", text: t.payError });
      setTab("credits");
    }
    loadOverview();
  }, [loadOverview, searchParams, t.payCancelled, t.payError, t.payPending, t.paySuccess]);

  async function handleCopyText(text: string, onDone?: () => void) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    onDone?.();
  }

  function handleCopyMac(mac: string) {
    void handleCopyText(mac, () => {
      setCopiedMac(mac);
      window.setTimeout(() => setCopiedMac((cur) => (cur === mac ? null : cur)), 1800);
    });
  }

  function handleQuickRenew(mac: string, appId: string) {
    setActMac(formatMacInput(mac));
    if (appId) setActApp(appId);
    setTab("activate");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function handleQuickTransfer(mac: string) {
    setOldMac(formatMacInput(mac));
    setTab("tools");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleLogout() {
    await fetch("/api/auth/me", { method: "DELETE" });
    router.push("/login");
  }

  async function handleActivate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setBanner(null);
    setActivationRecap(null);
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
        setBanner({ kind: "err", text: json.error || t.activateErrFallback });
      } else {
        const macOut = String(json.result.mac_address || actMac);
        const planLabel = actPlan === "lifetime" ? t.planLifeTitle : t.plan1yTitle;
        const expiresLabel =
          actPlan === "lifetime"
            ? t.permanent
            : json.result.license_expires_at
              ? formatDateFr(json.result.license_expires_at)
              : "+1 an";
        setActivationRecap({ mac: macOut, planLabel, expiresLabel });
        setCopiedRecap(false);
        setActMac("");
        setActNote("");
        setPlUrl("");
        setPlServer("");
        setPlUser("");
        setPlPass("");
        setBanner({
          kind: "ok",
          text: t.activateSuccessMsg(macOut, Number(json.result.credits_balance ?? 0)),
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
        setBanner({ kind: "err", text: json.error || t.plErrFallback });
      } else {
        setPlTargetDevice(null);
        setPlUrl("");
        setPlServer("");
        setPlUser("");
        setPlPass("");
        setBanner({ kind: "ok", text: t.plSentOk });
        await loadOverview();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteResellerPlaylist(id: string) {
    const res = await fetch(`/api/reseller/playlists/${id}`, { method: "DELETE" });
    if (res.ok) {
      setBanner({ kind: "ok", text: t.plDeletedOk });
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
        setBanner({ kind: "err", text: json.error || t.transferErr });
      } else {
        setOldMac("");
        setNewMac("");
        setBanner({
          kind: "ok",
          text: t.transferOk(json.result.old_mac, json.result.new_mac),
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
        setBanner({ kind: "err", text: json.error || t.dnsErr });
      } else {
        setBanner({
          kind: "ok",
          text: t.dnsOk(Number(json.updated_playlists ?? 0), Number(json.affected_devices ?? 0)),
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
        setBanner({ kind: "err", text: json.error || t.subCreatedErr });
      } else {
        setSubName("");
        setSubEmail("");
        setSubPass("");
        setSubCredits(0);
        setBanner({ kind: "ok", text: t.subCreatedOk });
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
        setBanner({ kind: "err", text: json.error || t.creditsSentErr });
      } else {
        setBanner({ kind: "ok", text: t.creditsSentOk(Number(transferAmount)) });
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
        setBanner({ kind: "err", text: json.error || t.checkoutErr });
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
        setBanner({ kind: "err", text: t.checkoutErr });
      }
    } finally {
      setBusy(false);
    }
  }

  if (loading || !data) {
    return (
      <div className="min-h-screen">
        <BrandHeader />
        <div className="py-24 text-center text-sm text-[#8e9bb5]">{t.loadingPanel}</div>
      </div>
    );
  }

  const tabs: Array<{ id: TabKey; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "activate", label: t.tabActivate, icon: Zap },
    { id: "devices", label: `${t.tabDevices} (${data.stats.total_devices})`, icon: Tv },
    { id: "kit", label: t.tabKit, icon: BookOpen },
    { id: "tools", label: t.tabTools, icon: ArrowLeftRight },
    ...(data.profile.role !== "sub_reseller"
      ? [{ id: "subs" as TabKey, label: `${t.tabSubs} (${data.stats.sub_resellers_count})`, icon: Users }]
      : []),
    { id: "credits", label: t.tabCredits, icon: Coins },
    { id: "downloads", label: t.tabDownloads, icon: Download },
  ];

  const isLowBalance = data.profile.credits_balance <= 2;

  return (
    <div className="min-h-screen">
      <div>
        <BrandHeader
          userLabel={`${data.profile.display_name} · ${data.profile.credits_balance} ${t.creditsUnit}`}
          showAdminNav={data.profile.role === "super_admin"}
          onLogout={handleLogout}
          rightSlot={
            <button
              type="button"
              onClick={() => setMfaModalOpen(true)}
              title={mfaEnabled ? t.mfaTitleActive : t.mfaTitleEnable}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                mfaEnabled
                  ? "border-emerald-400/30 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                  : "border-amber-400/35 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
              }`}
            >
              <Shield className="h-3.5 w-3.5" />
              <span>{mfaEnabled ? t.mfaActive : t.mfaEnable}</span>
            </button>
          }
        />

        <AdminMfaModal
          open={mfaModalOpen}
          onClose={() => setMfaModalOpen(false)}
          onStatusChange={(enabled) => setMfaEnabled(enabled)}
          accountLabel={data.profile.role === "super_admin" ? t.accountSuperAdmin : t.accountReseller}
        />

        <main
          data-no-i18n
          dir={uiLang === "ar" ? "rtl" : "ltr"}
          className="mx-auto max-w-6xl space-y-6 px-5 pb-24 pt-10 sm:px-8 sm:pt-12"
        >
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

          {/* Low credit balance nudge */}
          {isLowBalance && data.profile.role !== "sub_reseller" && tab !== "credits" && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/30 bg-amber-500/10 px-5 py-3.5 backdrop-blur-xl">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-amber-300" />
                <div>
                  <div className="text-xs font-semibold text-amber-200">{t.lowCreditTitle}</div>
                  <p className="mt-0.5 text-xs text-amber-100/80">{t.lowCreditDesc}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setTab("credits")}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-300 px-3.5 py-2 text-xs font-semibold text-[#1a1204] transition hover:bg-amber-200"
              >
                <Coins className="h-3.5 w-3.5" />
                <span>{t.lowCreditBtn}</span>
              </button>
            </div>
          )}

          {/* KPI Bar */}
          <section className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <div
              className={`group relative overflow-hidden rounded-3xl border p-5 backdrop-blur-2xl transition duration-300 hover:-translate-y-0.5 ${
                isLowBalance
                  ? "border-amber-400/30 bg-gradient-to-br from-amber-500/[0.12] via-[#0c1526]/80 to-[#070d1a]/80 shadow-[0_14px_40px_-24px_rgba(251,191,36,0.5)]"
                  : "border-[#7dede5]/25 bg-gradient-to-br from-[#7dede5]/[0.10] via-[#0c1526]/80 to-[#070d1a]/80 shadow-[0_14px_40px_-24px_rgba(125,237,229,0.38)] hover:border-[#7dede5]/40"
              }`}
            >
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full blur-2xl transition ${
                  isLowBalance ? "bg-amber-400/20" : "bg-[#7dede5]/18 group-hover:bg-[#7dede5]/25"
                }`}
              />
              <div className="relative flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#9db0c9]">{t.kpiCredits}</span>
                <span
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border ${
                    isLowBalance
                      ? "border-amber-400/30 bg-amber-400/15 text-amber-300"
                      : "border-[#7dede5]/30 bg-[#7dede5]/15 text-[#7dede5]"
                  }`}
                >
                  <Coins className="h-4 w-4" />
                </span>
              </div>
              <div className="relative mt-3 flex items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-2">
                  <span
                    className={`text-3xl font-semibold tracking-tight ${
                      isLowBalance ? "text-amber-200" : "text-white"
                    }`}
                  >
                    {data.profile.credits_balance}
                  </span>
                  <span className="text-xs text-[#7c8fa8]">{t.kpiCreditsSub}</span>
                </div>
                {data.profile.role !== "sub_reseller" && (
                  <button
                    type="button"
                    onClick={() => setTab("credits")}
                    title={t.tabCredits}
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#7dede5]/30 bg-[#7dede5]/10 text-[#7dede5] transition hover:bg-[#7dede5]/20 hover:text-white"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setStatusFilter("active");
                setDevicePage(1);
                setTab("devices");
              }}
              className="group relative overflow-hidden rounded-3xl border border-[#40baff]/20 bg-gradient-to-br from-[#40baff]/[0.09] via-[#0c1526]/80 to-[#070d1a]/80 p-5 text-start shadow-[0_14px_40px_-24px_rgba(64,186,255,0.32)] backdrop-blur-2xl transition duration-300 hover:-translate-y-0.5 hover:border-[#40baff]/35"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-[#40baff]/16 blur-2xl transition group-hover:bg-[#40baff]/24"
              />
              <div className="relative flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#9db0c9]">{t.kpiActive}</span>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#40baff]/30 bg-[#40baff]/15 text-[#40baff]">
                  <Tv className="h-4 w-4" />
                </span>
              </div>
              <div className="relative mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-semibold tracking-tight text-white">
                  {data.stats.active_devices}
                </span>
                <span className="text-xs text-[#7c8fa8]">
                  / {data.stats.total_devices} {t.kpiManagedSuffix}
                </span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setStatusFilter("expiring");
                setDevicePage(1);
                setTab("devices");
              }}
              className={`group relative overflow-hidden rounded-3xl border p-5 text-start backdrop-blur-2xl transition duration-300 hover:-translate-y-0.5 ${
                data.stats.expiring_soon > 0
                  ? "border-amber-400/30 bg-gradient-to-br from-amber-500/[0.12] via-[#0c1526]/80 to-[#070d1a]/80 shadow-[0_14px_40px_-24px_rgba(251,191,36,0.45)] hover:border-amber-400/45"
                  : "border-white/[0.10] bg-gradient-to-br from-amber-400/[0.045] via-[#0c1526]/80 to-[#070d1a]/80 hover:border-amber-400/25"
              }`}
            >
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full blur-2xl ${
                  data.stats.expiring_soon > 0 ? "bg-amber-400/20" : "bg-amber-400/8"
                }`}
              />
              <div className="relative flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#9db0c9]">{t.kpiExpiring}</span>
                <span
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-xl border ${
                    data.stats.expiring_soon > 0
                      ? "border-amber-400/35 bg-amber-400/15 text-amber-300"
                      : "border-amber-300/20 bg-amber-400/10 text-amber-300/75"
                  }`}
                >
                  {data.stats.expiring_soon > 0 ? (
                    <AlertTriangle className="h-4 w-4" />
                  ) : (
                    <Clock className="h-4 w-4" />
                  )}
                </span>
              </div>
              <div className="relative mt-3 flex items-baseline justify-between gap-2">
                <span className="text-3xl font-semibold tracking-tight text-white">
                  {data.stats.expiring_soon}
                </span>
                {data.stats.expiring_soon > 0 && (
                  <span className="rounded-full border border-amber-400/30 bg-amber-400/15 px-2.5 py-0.5 text-[10px] font-semibold text-amber-200">
                    {t.kpiExpiringAction}
                  </span>
                )}
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                if (data.profile.role !== "sub_reseller") setTab("subs");
              }}
              className="group relative overflow-hidden rounded-3xl border border-[#4870f4]/25 bg-gradient-to-br from-[#4870f4]/[0.11] via-[#0c1526]/80 to-[#070d1a]/80 p-5 text-start shadow-[0_14px_40px_-24px_rgba(72,112,244,0.38)] backdrop-blur-2xl transition duration-300 hover:-translate-y-0.5 hover:border-[#4870f4]/40"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-[#4870f4]/18 blur-2xl transition group-hover:bg-[#4870f4]/26"
              />
              <div className="relative flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#9db0c9]">{t.kpiSubs}</span>
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#818cf8]/30 bg-[#6366f1]/15 text-[#a5b4fc]">
                  <Users className="h-4 w-4" />
                </span>
              </div>
              <div className="relative mt-3 text-3xl font-semibold tracking-tight text-white">
                {data.stats.sub_resellers_count}
              </div>
            </button>
          </section>

          {/* Onboarding strip for brand-new resellers */}
          {data.stats.total_devices === 0 && tab === "activate" && (
            <section className="rounded-3xl border border-[#7dede5]/20 bg-gradient-to-br from-[#7dede5]/[0.06] to-white/[0.02] p-5 backdrop-blur-xl">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                    <Sparkles className="h-4 w-4 text-[#7dede5]" />
                    <span>{t.welcomeTitle}</span>
                  </h2>
                  <p className="mt-1 text-xs text-[#9db0c9]">{t.welcomeDesc}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab("kit")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.07] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-white/[0.14]"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>{t.tabKit}</span>
                </button>
              </div>
              <div className="mt-4 grid gap-2 text-xs text-[#c5d9e8] sm:grid-cols-3">
                <div className="rounded-2xl border border-white/[0.07] bg-black/25 px-3.5 py-2.5">
                  {t.welcomeStep1}
                </div>
                <div className="rounded-2xl border border-white/[0.07] bg-black/25 px-3.5 py-2.5">
                  {t.welcomeStep2}
                </div>
                <div className="rounded-2xl border border-white/[0.07] bg-black/25 px-3.5 py-2.5">
                  {t.welcomeStep3}
                </div>
              </div>
            </section>
          )}

          {/* Tabs */}
          <div className="inline-flex flex-wrap gap-1 rounded-2xl border border-white/[0.1] bg-[#070d1a]/75 p-1.5 shadow-[0_10px_30px_-16px_rgba(0,0,0,0.65)] backdrop-blur-2xl">
            {tabs.map((item) => {
              const Icon = item.icon;
              const isActive = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium transition ${
                    isActive
                      ? "border-[#7dede5]/35 bg-gradient-to-r from-[#40baff]/20 via-[#7dede5]/16 to-[#4870f4]/20 text-white shadow-[0_0_20px_-6px_rgba(64,186,255,0.45)]"
                      : "border-transparent text-[#8e9bb5] hover:bg-white/[0.05] hover:text-white"
                  }`}
                >
                  <Icon className={`h-3.5 w-3.5 ${isActive ? "text-[#7dede5]" : ""}`} />
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* TAB 1: ACTIVATE MAC */}
          {tab === "activate" && (
            <div className="grid gap-5 lg:grid-cols-5">
              <section className="glass-card relative overflow-hidden rounded-[28px] p-6 shadow-[0_24px_64px_-32px_rgba(64,186,255,0.32)] sm:p-8 lg:col-span-3">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -left-24 -top-24 h-56 w-56 rounded-full bg-[#40baff]/12 blur-3xl"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-24 -right-16 h-52 w-52 rounded-full bg-[#7dede5]/10 blur-3xl"
                />
                <div className="relative flex items-start gap-3.5">
                  <div className="icon-orb h-11 w-11 shrink-0 border border-[#7dede5]/30 bg-gradient-to-br from-[#7dede5]/25 via-[#40baff]/20 to-[#4870f4]/25 text-[#c8f4ff]">
                    <Zap className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold tracking-tight text-white sm:text-xl">
                      {t.activateTitle}
                    </h2>
                    <p className="mt-1 text-xs text-[#9db0c9]">{t.activateSub}</p>
                  </div>
                </div>

                <form onSubmit={handleActivate} className="relative mt-6 space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="block">
                      <span className="mb-2 block text-xs font-medium text-[#9db0c9]">
                        {t.macLabel}
                      </span>
                      <input
                        type="text"
                        required
                        dir="ltr"
                        value={actMac}
                        onChange={(e) => setActMac(formatMacInput(e.target.value))}
                        placeholder="A4:7F:2C:91:0B:E3"
                        className="input-apaz mac-mono w-full rounded-2xl px-4 py-3 text-sm placeholder:text-[#5d6b85]"
                      />
                    </label>

                    <label className="block">
                      <span className="mb-2 block text-xs font-medium text-[#9db0c9]">
                        {t.appLabel}
                      </span>
                      <select
                        value={actApp}
                        onChange={(e) => setActApp(e.target.value)}
                        className="input-apaz w-full rounded-2xl px-4 py-3 text-sm"
                      >
                        {data.apps.map((a) => (
                          <option key={a.id} value={a.id} className="bg-[#070d1a] text-white">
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
                      className={`relative rounded-2xl border p-4 text-start transition ${
                        actPlan === "1y"
                          ? "border-[#7dede5]/45 bg-gradient-to-br from-[#7dede5]/[0.14] via-[#40baff]/[0.08] to-[#070d1a]/60 shadow-[0_10px_28px_-14px_rgba(125,237,229,0.5)]"
                          : "border-white/[0.1] bg-[#050b18]/70 hover:border-white/20 hover:bg-[#0c1526]/70"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-sm font-semibold text-white">{t.plan1yTitle}</div>
                        <span
                          className={`inline-flex h-5 w-5 items-center justify-center rounded-full border transition ${
                            actPlan === "1y"
                              ? "border-[#7dede5] bg-[#7dede5] text-[#02101f]"
                              : "border-white/20 bg-transparent text-transparent"
                          }`}
                        >
                          <Check className="h-3 w-3 stroke-[3]" />
                        </span>
                      </div>
                      <div className="mt-1.5 text-xs text-[#9db0c9]">{t.plan1yCost}</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActPlan("lifetime")}
                      className={`relative rounded-2xl border p-4 text-start transition ${
                        actPlan === "lifetime"
                          ? "border-[#40baff]/50 bg-gradient-to-br from-[#40baff]/[0.16] via-[#4870f4]/[0.10] to-[#070d1a]/60 shadow-[0_10px_28px_-14px_rgba(64,186,255,0.55)]"
                          : "border-white/[0.1] bg-[#050b18]/70 hover:border-white/20 hover:bg-[#0c1526]/70"
                      }`}
                    >
                      <span className="absolute -top-2.5 right-3 rounded-full border border-[#7dede5]/35 bg-[#071826] px-2 py-0.5 text-[10px] font-semibold text-[#7dede5]">
                        {t.popularBadge}
                      </span>
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-sm font-semibold text-white">{t.planLifeTitle}</div>
                        <span
                          className={`inline-flex h-5 w-5 items-center justify-center rounded-full border transition ${
                            actPlan === "lifetime"
                              ? "border-[#40baff] bg-[#40baff] text-[#02101f]"
                              : "border-white/20 bg-transparent text-transparent"
                          }`}
                        >
                          <Check className="h-3 w-3 stroke-[3]" />
                        </span>
                      </div>
                      <div className="mt-1.5 text-xs text-[#9db0c9]">{t.planLifeCost}</div>
                    </button>
                  </div>

                  <input
                    type="text"
                    value={actNote}
                    onChange={(e) => setActNote(e.target.value)}
                    placeholder={t.notePlaceholder}
                    className="input-apaz w-full rounded-2xl px-4 py-3 text-sm placeholder:text-[#5d6b85]"
                  />

                  <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[#c5d9e8]">
                    <input
                      type="checkbox"
                      checked={withPlaylist}
                      onChange={(e) => setWithPlaylist(e.target.checked)}
                      className="h-4 w-4 rounded accent-[#7dede5]"
                    />
                    {t.withPlaylistLabel}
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
                        placeholder={t.playlistNamePlaceholder}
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
                            placeholder={t.xtreamServerPlaceholder}
                            className="rounded-2xl border border-white/12 bg-black/30 px-3.5 py-2.5 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30"
                          />
                          <input
                            type="text"
                            required
                            dir="ltr"
                            value={plUser}
                            onChange={(e) => setPlUser(e.target.value)}
                            placeholder={t.xtreamUserPlaceholder}
                            className="rounded-2xl border border-white/12 bg-black/30 px-3.5 py-2.5 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30"
                          />
                          <input
                            type="password"
                            required
                            dir="ltr"
                            value={plPass}
                            onChange={(e) => setPlPass(e.target.value)}
                            placeholder={t.xtreamPassPlaceholder}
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
                        {t.lockUrlLabel}
                      </label>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy}
                    className="btn-apaz flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-sm active:scale-[0.99]"
                  >
                    <Zap className="h-4 w-4" />
                    {busy
                      ? t.activateBusy
                      : actPlan === "1y"
                        ? t.activateSubmit1y
                        : t.activateSubmitLife}
                  </button>
                </form>
              </section>

              {/* Post-activation client recap OR quick kit shortcut + recent activity */}
              <aside className="space-y-4 lg:col-span-2">
                {activationRecap ? (
                  <div className="rounded-[28px] border border-emerald-400/30 bg-gradient-to-br from-emerald-500/[0.12] via-[#0c1526]/85 to-[#070d1a]/85 p-6 shadow-[0_18px_48px_-24px_rgba(16,185,129,0.38)] backdrop-blur-2xl">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-emerald-200">{t.recapTitle}</h3>
                        <p className="mt-1 text-xs text-emerald-100/75">{t.recapSub}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActivationRecap(null)}
                        className="rounded-lg p-1 text-emerald-200/70 transition hover:bg-white/10 hover:text-white"
                        title={t.recapDismiss}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <pre className="mt-4 whitespace-pre-wrap rounded-2xl border border-white/10 bg-black/35 p-4 font-sans text-xs leading-relaxed text-[#e5eefb]">
                      {t.recapMessage(activationRecap)}
                    </pre>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyText(t.recapMessage(activationRecap), () => {
                          setCopiedRecap(true);
                          window.setTimeout(() => setCopiedRecap(false), 2000);
                        })
                      }
                      className={`mt-4 flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-xs font-semibold transition ${
                        copiedRecap
                          ? "bg-emerald-400 text-[#04140d]"
                          : "btn-apaz"
                      }`}
                    >
                      {copiedRecap ? (
                        <>
                          <Check className="h-4 w-4" />
                          <span>{t.recapCopiedBtn}</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-4 w-4" />
                          <span>{t.recapCopyBtn}</span>
                        </>
                      )}
                    </button>
                  </div>
                ) : (
                  <div className="glass-card glass-hover relative overflow-hidden rounded-[28px] p-6">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full bg-[#7dede5]/14 blur-2xl"
                    />
                    <div className="relative inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-[#7dede5]/30 bg-gradient-to-br from-[#7dede5]/20 to-[#40baff]/15 text-[#7dede5] shadow-[0_10px_24px_-10px_rgba(125,237,229,0.5)]">
                      <BookOpen className="h-5 w-5" />
                    </div>
                    <h3 className="relative mt-4 text-base font-semibold tracking-tight text-white">
                      {t.kitTitle}
                    </h3>
                    <p className="relative mt-1.5 text-xs leading-relaxed text-[#9db0c9]">
                      {t.kitSubtitle}
                    </p>
                    <button
                      type="button"
                      onClick={() => setTab("kit")}
                      className="relative mt-5 inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-[#7dede5]/25 bg-[#7dede5]/[0.08] py-2.5 text-xs font-semibold text-[#c8f4ff] transition hover:border-[#7dede5]/45 hover:bg-[#7dede5]/[0.15]"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      <span>{t.tabKit}</span>
                    </button>
                  </div>
                )}

                <div className="glass-card rounded-[28px] p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 text-xs font-semibold text-white">
                      <History className="h-3.5 w-3.5 text-[#40baff]" />
                      <span>{t.ledgerTitle}</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => setTab("credits")}
                      className="text-[11px] font-medium text-[#7dede5] transition hover:text-white"
                    >
                      {t.tabCredits} →
                    </button>
                  </div>
                  {data.ledger.length > 0 ? (
                    <div className="mt-3.5 space-y-2">
                      {data.ledger.slice(0, 4).map((row) => (
                        <div
                          key={row.id}
                          className="flex items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-[#050b18]/65 px-3.5 py-2.5"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-xs font-medium text-white">
                              {row.reason}
                            </div>
                            <div className="truncate text-[11px] text-[#7c8fa8]">
                              {row.note || formatDateFr(row.created_at)}
                            </div>
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              row.delta > 0
                                ? "border border-emerald-400/25 bg-emerald-500/12 text-emerald-300"
                                : "border border-amber-400/25 bg-amber-500/12 text-amber-200"
                            }`}
                          >
                            {row.delta > 0 ? `+${row.delta}` : row.delta}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-3 rounded-2xl border border-white/[0.06] bg-[#050b18]/50 px-3.5 py-4 text-center text-xs text-[#7c8fa8]">
                      {t.noLedger}
                    </p>
                  )}
                </div>
              </aside>
            </div>
          )}

          {/* TAB 2: MANAGED DEVICES */}
          {tab === "devices" && (
            <section className="glass-card rounded-[28px] p-6 sm:p-7">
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
                    placeholder={t.searchPlaceholder}
                    className="w-full rounded-2xl border border-white/12 bg-black/30 py-2.5 pl-10 pr-4 text-xs text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    ["all", t.filterAll],
                    ["active", t.filterActive],
                    ["expiring", t.filterExpiring],
                    ["expired", t.filterExpired],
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
                <table className="w-full text-start text-xs">
                  <thead className="border-b border-white/[0.08] text-[#6e7e99]">
                    <tr>
                      <th className="pb-3 pe-4 font-medium">{t.colMacNote}</th>
                      <th className="pb-3 pe-4 font-medium">{t.colPlatform}</th>
                      <th className="pb-3 pe-4 font-medium">{t.colStatus}</th>
                      <th className="pb-3 pe-4 font-medium">{t.colExpiry}</th>
                      <th className="pb-3 pe-4 font-medium">{t.colPlaylists}</th>
                      <th className="pb-3 text-end font-medium">{t.colActions}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {data.devices.map((d) => (
                      <tr key={d.id} className="transition hover:bg-white/[0.02]">
                        <td className="py-3.5 pe-4">
                          <div className="flex items-center gap-1.5">
                            <span className="mac-mono font-semibold text-white">{d.mac_address}</span>
                            <button
                              type="button"
                              onClick={() => handleCopyMac(d.mac_address)}
                              title={t.actionCopyMac}
                              className="inline-flex h-6 w-6 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-[#8e9bb5] transition hover:bg-white/[0.1] hover:text-white"
                            >
                              {copiedMac === d.mac_address ? (
                                <Check className="h-3 w-3 text-emerald-300" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                            </button>
                          </div>
                          {d.note && <div className="mt-0.5 text-[11px] text-[#8e9bb5]">{d.note}</div>}
                        </td>
                        <td className="py-3.5 pe-4 uppercase text-[#c5d9e8]">{d.platform}</td>
                        <td className="py-3.5 pe-4">
                          <StatusBadge status={d.effective_status} />
                        </td>
                        <td className="py-3.5 pe-4 text-[#c5d9e8]">
                          {d.effective_status === "active_lifetime"
                            ? t.permanent
                            : formatDateFr(d.license_expires_at)}
                        </td>
                        <td className="py-3.5 pe-4">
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
                                  title={t.actionDeletePl}
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="py-3.5 text-end">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleQuickRenew(d.mac_address, d.app_id)}
                              title={t.actionRenew}
                              className="inline-flex items-center gap-1 rounded-xl border border-[#7dede5]/25 bg-[#7dede5]/10 px-2.5 py-1.5 text-[11px] font-medium text-[#7dede5] transition hover:bg-[#7dede5]/20"
                            >
                              <RefreshCw className="h-3 w-3" />
                              <span className="hidden sm:inline">{t.actionRenew}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleQuickTransfer(d.mac_address)}
                              title={t.actionTransfer}
                              className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-medium text-[#c5d9e8] transition hover:bg-white/[0.1] hover:text-white"
                            >
                              <ArrowLeftRight className="h-3 w-3" />
                              <span className="hidden md:inline">{t.actionTransfer}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setPlTargetDevice({ id: d.id, mac: d.mac_address })}
                              className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11px] font-medium text-white transition hover:bg-white/[0.1]"
                            >
                              <Plus className="h-3.5 w-3.5" /> {t.actionPlaylist}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {data.devices.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-10 text-center text-[#8e9bb5]">
                          {t.noDevices}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {data.pagination && (data.pagination.page > 1 || data.pagination.has_more) && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-4 text-xs text-[#8e9bb5]">
                  <span>
                    {t.pageLabel} <strong className="text-white">{data.pagination.page}</strong> /{" "}
                    {Math.max(1, Math.ceil(data.pagination.total / data.pagination.limit))} •{" "}
                    {data.pagination.total}{" "}
                    {data.pagination.total > 1 ? t.devicesWord : t.deviceWord}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={data.pagination.page <= 1}
                      onClick={() => setDevicePage((p) => Math.max(1, p - 1))}
                      className="rounded-xl border border-white/12 bg-white/[0.04] px-3 py-1.5 font-medium text-white transition hover:bg-white/[0.1] disabled:opacity-40"
                    >
                      {t.prevBtn}
                    </button>
                    <button
                      type="button"
                      disabled={!data.pagination.has_more}
                      onClick={() => setDevicePage((p) => p + 1)}
                      className="rounded-xl border border-white/12 bg-white/[0.04] px-3 py-1.5 font-medium text-white transition hover:bg-white/[0.1] disabled:opacity-40"
                    >
                      {t.nextBtn}
                    </button>
                  </div>
                </div>
              )}

              {plTargetDevice && (
                <div className="mt-6 rounded-2xl border border-white/12 bg-black/30 p-5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-white">
                      {t.sendPlTitle}{" "}
                      <span className="mac-mono text-[#7dede5]">{plTargetDevice.mac}</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => setPlTargetDevice(null)}
                      className="text-xs text-[#8e9bb5] transition hover:text-white"
                    >
                      {t.closeBtn}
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
                      placeholder={t.playlistNamePlaceholder}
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
                          placeholder={t.xtreamServerPlaceholder}
                          className="rounded-2xl border border-white/12 bg-black/30 px-3.5 py-2.5 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30"
                        />
                        <input
                          type="text"
                          required
                          dir="ltr"
                          value={plUser}
                          onChange={(e) => setPlUser(e.target.value)}
                          placeholder={t.xtreamUserPlaceholder}
                          className="rounded-2xl border border-white/12 bg-black/30 px-3.5 py-2.5 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30"
                        />
                        <input
                          type="password"
                          required
                          dir="ltr"
                          value={plPass}
                          onChange={(e) => setPlPass(e.target.value)}
                          placeholder={t.xtreamPassPlaceholder}
                          className="rounded-2xl border border-white/12 bg-black/30 px-3.5 py-2.5 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30"
                        />
                      </div>
                    )}
                    <button
                      type="submit"
                      disabled={busy}
                      className="rounded-2xl bg-white px-5 py-2.5 text-xs font-semibold text-[#060911] transition hover:bg-white/90 disabled:opacity-50"
                    >
                      {t.sendPlBtn}
                    </button>
                  </form>
                </div>
              )}
            </section>
          )}

          {/* TAB 3: CLIENT KIT & GUIDES */}
          {tab === "kit" && <ResellerClientKit uiLang={uiLang} />}

          {/* TAB 4: MAC TRANSFER & BULK DNS */}
          {tab === "tools" && (
            <section className="grid gap-5 lg:grid-cols-2">
              <div className="glass-card rounded-[28px] p-6 sm:p-7">
                <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight text-white">
                  <ArrowLeftRight className="h-4.5 w-4.5 text-[#7dede5]" />
                  {t.transferTitle}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#8e9bb5]">
                  {t.transferDesc}
                </p>
                <form onSubmit={handleTransferMac} className="mt-5 space-y-3">
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={oldMac}
                    onChange={(e) => setOldMac(formatMacInput(e.target.value))}
                    placeholder={t.oldMacPlaceholder}
                    className="mac-mono w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-3 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30"
                  />
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={newMac}
                    onChange={(e) => setNewMac(formatMacInput(e.target.value))}
                    placeholder={t.newMacPlaceholder}
                    className="mac-mono w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-3 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full rounded-2xl bg-white py-3 text-sm font-semibold text-[#060911] transition hover:bg-white/90 disabled:opacity-50"
                  >
                    {t.transferBtn}
                  </button>
                </form>
              </div>

              <div className="glass-card rounded-[28px] p-6 sm:p-7">
                <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight text-white">
                  <Globe className="h-4.5 w-4.5 text-[#7dede5]" />
                  {t.dnsTitle}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#8e9bb5]">
                  {t.dnsDesc}
                </p>
                <form onSubmit={handleDnsReplace} className="mt-5 space-y-3">
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={oldDomain}
                    onChange={(e) => setOldDomain(e.target.value)}
                    placeholder={t.oldDnsPlaceholder}
                    className="w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-3 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30"
                  />
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={newDomain}
                    onChange={(e) => setNewDomain(e.target.value)}
                    placeholder={t.newDnsPlaceholder}
                    className="w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-3 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full rounded-2xl border border-white/15 bg-white/[0.06] py-3 text-sm font-semibold text-white transition hover:bg-white/[0.12] disabled:opacity-50"
                  >
                    {t.dnsBtn}
                  </button>
                </form>
              </div>
            </section>
          )}

          {/* TAB 5: SUB-RESELLERS */}
          {tab === "subs" && (
            <section className="grid gap-5 lg:grid-cols-5">
              <div className="space-y-6 rounded-[28px] border border-white/[0.09] bg-white/[0.03] p-6 backdrop-blur-2xl lg:col-span-2">
                <div>
                  <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight text-white">
                    <UserPlus className="h-4 w-4 text-[#7dede5]" />
                    {t.createSubTitle}
                  </h2>
                  <form onSubmit={handleCreateSub} className="mt-4 space-y-3">
                    <input
                      type="text"
                      required
                      value={subName}
                      onChange={(e) => setSubName(e.target.value)}
                      placeholder={t.subNamePlaceholder}
                      className="w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-2.5 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30"
                    />
                    <input
                      type="email"
                      required
                      dir="ltr"
                      value={subEmail}
                      onChange={(e) => setSubEmail(e.target.value)}
                      placeholder={t.subEmailPlaceholder}
                      className="w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-2.5 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30"
                    />
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={subPass}
                      onChange={(e) => setSubPass(e.target.value)}
                      placeholder={t.subPassPlaceholder}
                      className="w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-2.5 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30"
                    />
                    <input
                      type="number"
                      min={0}
                      value={subCredits}
                      onChange={(e) => setSubCredits(Number(e.target.value))}
                      placeholder={t.subCreditsPlaceholder}
                      className="w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-2.5 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full rounded-2xl bg-white py-2.5 text-xs font-semibold text-[#060911] transition hover:bg-white/90 disabled:opacity-50"
                    >
                      {t.createSubBtn}
                    </button>
                  </form>
                </div>

                {data.sub_resellers.length > 0 && (
                  <div className="border-t border-white/[0.08] pt-5">
                    <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                      <Send className="h-4 w-4 text-[#7dede5]" />
                      {t.sendCreditsTitle}
                    </h3>
                    <form onSubmit={handleSendCredits} className="mt-3 space-y-2.5">
                      <select
                        required
                        value={transferSubId}
                        onChange={(e) => setTransferSubId(e.target.value)}
                        className="w-full rounded-2xl border border-white/12 bg-[#070d1a] px-4 py-2.5 text-sm text-white outline-none transition focus:border-white/30"
                      >
                        <option value="">{t.chooseSubPlaceholder}</option>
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
                        {t.sendCreditsBtn}
                      </button>
                    </form>
                  </div>
                )}
              </div>

              <div className="rounded-[28px] border border-white/[0.09] bg-white/[0.03] p-6 backdrop-blur-2xl lg:col-span-3">
                <h2 className="text-base font-semibold tracking-tight text-white">
                  {t.networkTitle} ({data.sub_resellers.length})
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
                          {s.credits_balance} {t.creditsUnit}
                        </span>
                        <span
                          className={`text-xs font-medium ${
                            s.is_suspended ? "text-rose-300" : "text-emerald-300"
                          }`}
                        >
                          {s.is_suspended ? t.statusSuspended : t.statusActive}
                        </span>
                      </div>
                    </div>
                  ))}
                  {data.sub_resellers.length === 0 && (
                    <p className="py-8 text-center text-xs text-[#8e9bb5]">{t.noSubs}</p>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* TAB 6: BUY CREDITS & LEDGER */}
          {tab === "credits" && (
            <section className="space-y-6">
              {data.profile.role === "sub_reseller" ? (
                <div className="rounded-[28px] border border-white/[0.09] bg-white/[0.03] p-6 text-sm text-[#c5d9e8] backdrop-blur-2xl">
                  <h2 className="text-base font-semibold text-white">{t.subCreditsTitle}</h2>
                  <p className="mt-2 text-xs text-[#8e9bb5]">
                    {t.subCreditsDesc(data.profile.credits_balance)}
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[#8e9bb5]">
                    <span>
                      <strong className="text-white">{t.creditsRulePrefix}</strong>{" "}
                      {t.creditsRule1y} · <strong className="text-white">2</strong> {t.creditsRuleLife}
                    </span>
                    <span>{t.creditsInstantInvoice}</span>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {(() => {
                      const baseUnit = data.credit_packs.reduce((max, p) => {
                        const u = p.credits_granted > 0 ? p.price_cents / p.credits_granted : 0;
                        return u > max ? u : max;
                      }, 0);
                      return data.credit_packs.map((pack) => {
                        const unitCents =
                          pack.credits_granted > 0 ? pack.price_cents / pack.credits_granted : 0;
                        const unitStr = (unitCents / 100).toFixed(2).replace(".", ",");
                        const savePct =
                          baseUnit > 0 && unitCents < baseUnit
                            ? Math.round((1 - unitCents / baseUnit) * 100)
                            : 0;
                        const isPopular = pack.code === "b2b_50";
                        const currencySym =
                          pack.currency.toUpperCase() === "EUR" ? "€" : pack.currency.toUpperCase();
                        return (
                          <div
                            key={pack.id}
                            className={`glass-card glass-hover flex flex-col justify-between rounded-[28px] p-5 ${
                              isPopular
                                ? "border-[#7dede5]/40 shadow-[0_18px_48px_-24px_rgba(125,237,229,0.42)]"
                                : ""
                            }`}
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-medium text-[#8e9bb5]">
                                  {pack.credits_granted} {t.creditsUnit}
                                </span>
                                <div className="flex items-center gap-1.5">
                                  {isPopular && (
                                    <span className="rounded-full bg-[#7dede5]/15 px-2 py-0.5 text-[10px] font-medium text-[#7dede5]">
                                      {t.popularBadge}
                                    </span>
                                  )}
                                  {savePct > 0 && (
                                    <span className="rounded-full bg-white/[0.08] px-2 py-0.5 text-[10px] font-medium text-[#c5d9e8]">
                                      -{savePct}%
                                    </span>
                                  )}
                                </div>
                              </div>
                              <h3 className="mt-2 text-base font-semibold tracking-tight text-white">
                                {pack.label}
                              </h3>
                              <p className="mt-1 text-xs text-[#8e9bb5]">{pack.description}</p>
                              <div className="mt-4 text-2xl font-semibold tracking-tight text-white">
                                {formatPrice(pack.price_cents, pack.currency)}
                              </div>
                              <div className="mt-0.5 text-[11px] text-[#6e7e99]">
                                <strong className="text-[#c5d9e8]">
                                  {unitStr} {currencySym}
                                </strong>{" "}
                                {t.perCredit}
                              </div>
                            </div>
                            <div className="mt-5 space-y-2">
                              <button
                                type="button"
                                disabled={!data.providers.stripe || busy}
                                onClick={() => handleBuyPack(pack.code, "stripe")}
                                className={`flex w-full items-center justify-center gap-1.5 rounded-2xl py-2.5 text-xs font-semibold transition disabled:opacity-40 ${
                                  isPopular
                                    ? "btn-apaz"
                                    : "border border-white/15 bg-white/[0.1] text-white hover:bg-white/[0.16]"
                                }`}
                              >
                                <CreditCard className="h-3.5 w-3.5" /> {t.payCardBtn}
                              </button>
                              {data.providers.paypal && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleBuyPack(pack.code, "paypal")}
                                  className="w-full rounded-2xl border border-white/12 bg-white/[0.05] py-2 text-xs font-medium text-white transition hover:bg-white/[0.1] disabled:opacity-40"
                                >
                                  {t.payPaypalBtn}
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
                  {t.ledgerTitle}
                </h2>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-start text-xs">
                    <thead className="border-b border-white/[0.08] text-[#6e7e99]">
                      <tr>
                        <th className="pb-2.5 pe-4 font-medium">{t.colDate}</th>
                        <th className="pb-2.5 pe-4 font-medium">{t.colOp}</th>
                        <th className="pb-2.5 pe-4 font-medium">{t.colDelta}</th>
                        <th className="pb-2.5 pe-4 font-medium">{t.colBalanceAfter}</th>
                        <th className="pb-2.5 font-medium">{t.colNote}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {data.ledger.map((row) => (
                        <tr key={row.id}>
                          <td className="py-3 pe-4 text-[#8e9bb5]">{formatDateFr(row.created_at)}</td>
                          <td className="py-3 pe-4 font-medium text-white">{row.reason}</td>
                          <td
                            className={`py-3 pe-4 font-semibold ${
                              row.delta > 0 ? "text-emerald-300" : "text-amber-300"
                            }`}
                          >
                            {row.delta > 0 ? `+${row.delta}` : row.delta}
                          </td>
                          <td className="py-3 pe-4 text-[#c5d9e8]">{row.balance_after}</td>
                          <td className="py-3 text-[#8e9bb5]">{row.note || "—"}</td>
                        </tr>
                      ))}
                      {data.ledger.length === 0 && (
                        <tr>
                          <td colSpan={5} className="py-8 text-center text-[#8e9bb5]">
                            {t.noLedger}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}

          {/* TAB 7: DOWNLOADS */}
          {tab === "downloads" && <AppDownloadsSection lang={uiLang} resellerMode />}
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
          <div className="py-24 text-center text-sm text-[#8e9bb5]">Loading…</div>
        </div>
      }
    >
      <ResellerContent />
    </Suspense>
  );
}

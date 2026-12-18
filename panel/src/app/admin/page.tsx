"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Ban,
  BarChart3,
  Check,
  CheckCircle2,
  Coins,
  CreditCard,
  Download,
  Globe2,
  Layers,
  LifeBuoy,
  Mail,
  Megaphone,
  Plus,
  RotateCcw,
  Search,
  Settings,
  Shield,
  SlidersHorizontal,
  Ticket,
  TrendingUp,
  Tv,
  Users,
  X,
} from "lucide-react";
import { BrandHeader } from "@/components/BrandHeader";
import { AdminSupportTab } from "@/components/AdminSupportTab";
import { AdminMailTab } from "@/components/AdminMailTab";
import { AdminWorldMap } from "@/components/AdminWorldMap";
import { AdminInsightsPanel } from "@/components/AdminInsightsPanel";
import { AdminDeviceDrawer } from "@/components/AdminDeviceDrawer";
import { AdminUpdateBroadcastModal } from "@/components/AdminUpdateBroadcastModal";
import { AdminDailyBrief } from "@/components/AdminDailyBrief";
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
    latitude?: number | null;
    longitude?: number | null;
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
    device_id?: string | null;
    mac_address: string | null;
    device_country_code?: string | null;
    device_city?: string | null;
    device_platform?: string | null;
    device_app_version?: string | null;
    reseller_name: string | null;
    created_at: string;
    completed_at: string | null;
  }>;
  pending_payments?: Array<{
    id: string;
    provider: string;
    kind: string;
    amount_cents: number;
    currency: string;
    status: string;
    credits_amount: number;
    customer_email: string | null;
    device_id?: string | null;
    mac_address: string | null;
    device_country_code?: string | null;
    device_city?: string | null;
    device_platform?: string | null;
    device_app_version?: string | null;
    reseller_name: string | null;
    reference: string | null;
    payer_note: string | null;
    created_at: string;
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
type SourceFilter = "all" | "with" | "without" | "xtream" | "m3u" | "portal";
type ActivityFilter = "all" | "24h" | "7d" | "inactive_7d" | "engaged";
type ExpiryFilter = "all" | "3d" | "7d";
type SortKey = "last_seen" | "opens" | "expires" | "platform";
type SortDir = "desc" | "asc";

function getDevicePlatformKey(d: { platform: string; app_version?: string | null }): string {
  return /vega/i.test(d.app_version || "") ? "vega_os" : d.platform || "unknown";
}

function formatPlatformLabel(key: string): string {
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
    unknown: "Inconnu",
  };
  return labels[key] || key.toUpperCase();
}

function getDeviceTotalSources(d: { playlists_count: number; local_sources_count: number }): number {
  return Math.max(d.playlists_count || 0, d.local_sources_count || 0);
}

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
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all");
  const [platformFilter, setPlatformFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [activityFilter, setActivityFilter] = useState<ActivityFilter>("all");
  const [expiryFilter, setExpiryFilter] = useState<ExpiryFilter>("all");
  const [countryFilter, setCountryFilter] = useState<string>("all");
  const [versionFilter, setVersionFilter] = useState<string>("all");
  const [sortKey, setSortKey] = useState<SortKey>("last_seen");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [showCreateDevice, setShowCreateDevice] = useState(false);
  const [showMap, setShowMap] = useState(true);
  const [showInsights, setShowInsights] = useState(true);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [paymentPlatformFilter, setPaymentPlatformFilter] = useState<string>("all");
  const [selectedPaymentIds, setSelectedPaymentIds] = useState<string[]>([]);
  const [showUpdateBroadcastModal, setShowUpdateBroadcastModal] = useState(false);
  const [onlyNewDevices, setOnlyNewDevices] = useState(false);
  const [seenDeviceIds, setSeenDeviceIds] = useState<Set<string> | null>(null);
  const [seenPaymentIds, setSeenPaymentIds] = useState<Set<string> | null>(null);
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
    const res = await fetch("/api/admin/overview", { cache: "no-store" });
    if (res.status === 401 || res.status === 403) {
      router.push("/login?space=admin");
      return;
    }
    if (res.ok) setData(await res.json());
    setLoading(false);
  }, [router]);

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

  async function handleSendWelcomeEmail(paymentId: string, customerEmail: string) {
    setBusy(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/admin/payments/${paymentId}/welcome`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ kind: "err", text: json.error || "Impossible d'envoyer le mail de bienvenue." });
      } else {
        setBanner({
          kind: "ok",
          text: `Mail de bienvenue envoyé à ${customerEmail} (langue : ${String(json.locale || "en").toUpperCase()}).`,
        });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handlePendingPaymentAction(paymentId: string, action: "approve" | "reject") {
    const label =
      action === "approve"
        ? "Valider ce paiement PayPal.Me et activer la licence / créditer le compte ?"
        : "Rejeter et annuler cette déclaration PayPal.Me ?";
    if (!confirm(label)) return;
    setBusy(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/admin/payments/${paymentId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ kind: "err", text: json.error || "Erreur lors du traitement du paiement." });
      } else {
        setBanner({
          kind: "ok",
          text:
            action === "approve"
              ? "Paiement PayPal.Me validé ! La licence a été activée / les crédits ont été ajoutés."
              : "Déclaration PayPal.Me rejetée.",
        });
        await loadOverview();
      }
    } finally {
      setBusy(false);
    }
  }

  const allDevices = data?.devices ?? [];
  const allPayments = data?.payments ?? [];

  // Initialize seen sets from localStorage once data arrives
  useEffect(() => {
    if (!data) return;
    if (seenDeviceIds === null) {
      try {
        const raw = window.localStorage.getItem("apaz_admin_seen_devices_v1");
        if (raw) {
          const arr = JSON.parse(raw);
          setSeenDeviceIds(new Set(Array.isArray(arr) ? arr : []));
        } else {
          // First visit: mark devices older than 24h as already seen so only recent arrivals show as new
          const cutoff = Date.now() - 24 * 3_600_000;
          const initial = allDevices
            .filter((d) => {
              const created = Date.parse(d.created_at || "");
              return Number.isFinite(created) && created < cutoff;
            })
            .map((d) => d.id);
          window.localStorage.setItem("apaz_admin_seen_devices_v1", JSON.stringify(initial));
          setSeenDeviceIds(new Set(initial));
        }
      } catch {
        setSeenDeviceIds(new Set());
      }
    }
    if (seenPaymentIds === null) {
      try {
        const raw = window.localStorage.getItem("apaz_admin_seen_payments_v1");
        if (raw) {
          const arr = JSON.parse(raw);
          setSeenPaymentIds(new Set(Array.isArray(arr) ? arr : []));
        } else {
          setSeenPaymentIds(new Set());
        }
      } catch {
        setSeenPaymentIds(new Set());
      }
    }
  }, [data, allDevices, seenDeviceIds, seenPaymentIds]);

  const unseenDeviceIds = useMemo(() => {
    if (!seenDeviceIds) return new Set<string>();
    const s = new Set<string>();
    for (const d of allDevices) {
      if (!seenDeviceIds.has(d.id)) s.add(d.id);
    }
    return s;
  }, [allDevices, seenDeviceIds]);

  const unseenPaymentIds = useMemo(() => {
    if (!seenPaymentIds) return new Set<string>();
    const s = new Set<string>();
    for (const p of allPayments) {
      if (!seenPaymentIds.has(p.id)) s.add(p.id);
    }
    return s;
  }, [allPayments, seenPaymentIds]);

  function markAllDevicesSeen() {
    const next = new Set(seenDeviceIds || []);
    for (const d of allDevices) next.add(d.id);
    setSeenDeviceIds(next);
    setOnlyNewDevices(false);
    try {
      window.localStorage.setItem("apaz_admin_seen_devices_v1", JSON.stringify(Array.from(next)));
    } catch {
      // ignore
    }
  }

  function markPaymentsSeen(ids: string[]) {
    const next = new Set(seenPaymentIds || []);
    for (const id of ids) next.add(id);
    setSeenPaymentIds(next);
    try {
      window.localStorage.setItem("apaz_admin_seen_payments_v1", JSON.stringify(Array.from(next)));
    } catch {
      // ignore
    }
  }

  const selectedDevice = useMemo(
    () => (selectedDeviceId ? allDevices.find((d) => d.id === selectedDeviceId) || null : null),
    [allDevices, selectedDeviceId]
  );
  const paymentPlatforms = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of allPayments) {
      if (p.device_platform) {
        const key = getDevicePlatformKey({
          platform: p.device_platform,
          app_version: p.device_app_version,
        });
        counts.set(key, (counts.get(key) || 0) + 1);
      }
    }
    return Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  }, [allPayments]);

  const filteredPayments = useMemo(() => {
    if (paymentPlatformFilter === "all") return allPayments;
    return allPayments.filter((p) => {
      if (!p.device_platform) return false;
      return (
        getDevicePlatformKey({
          platform: p.device_platform,
          app_version: p.device_app_version,
        }) === paymentPlatformFilter
      );
    });
  }, [allPayments, paymentPlatformFilter]);

  const selectablePayments = useMemo(
    () =>
      filteredPayments.filter(
        (p) => (p.kind === "b2c_1y" || p.kind === "b2c_lifetime") && Boolean(p.customer_email)
      ),
    [filteredPayments]
  );

  const selectedPaymentObjects = useMemo(() => {
    const idSet = new Set(selectedPaymentIds);
    return allPayments.filter(
      (p) => idSet.has(p.id) && (p.kind === "b2c_1y" || p.kind === "b2c_lifetime") && Boolean(p.customer_email)
    );
  }, [allPayments, selectedPaymentIds]);

  const allVisibleSelected =
    selectablePayments.length > 0 &&
    selectablePayments.every((p) => selectedPaymentIds.includes(p.id));

  function toggleSelectAllPayments() {
    if (allVisibleSelected) {
      const visibleIds = new Set(selectablePayments.map((p) => p.id));
      setSelectedPaymentIds((prev) => prev.filter((id) => !visibleIds.has(id)));
    } else {
      const next = new Set(selectedPaymentIds);
      for (const p of selectablePayments) next.add(p.id);
      setSelectedPaymentIds(Array.from(next));
    }
  }

  function togglePaymentSelection(id: string) {
    setSelectedPaymentIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  const filterOptions = useMemo(() => {
    const platCounts = new Map<string, number>();
    const countryCounts = new Map<string, number>();
    const versionSet = new Set<string>();
    let unknownLocationCount = 0;

    for (const d of allDevices) {
      const pKey = getDevicePlatformKey(d);
      platCounts.set(pKey, (platCounts.get(pKey) || 0) + 1);
      if (d.country_code) {
        const cc = d.country_code.toUpperCase();
        countryCounts.set(cc, (countryCounts.get(cc) || 0) + 1);
      } else {
        unknownLocationCount++;
      }
      if (d.app_version) versionSet.add(d.app_version);
    }

    const platforms = Array.from(platCounts.entries()).sort((a, b) => b[1] - a[1]);
    const countries = Array.from(countryCounts.entries()).sort((a, b) => b[1] - a[1]);
    const versions = Array.from(versionSet).sort((a, b) =>
      b.localeCompare(a, undefined, { numeric: true, sensitivity: "base" })
    );

    return { platforms, countries, versions, unknownLocationCount };
  }, [allDevices]);

  const presetCounts = useMemo(() => {
    let withPlaylist = 0;
    let hotProspects = 0;
    let expiringSoon = 0;
    let paid = 0;

    for (const d of allDevices) {
      const hasSource = getDeviceTotalSources(d) > 0;
      if (hasSource) withPlaylist++;
      if (d.effective_status === "trial" && hasSource) hotProspects++;
      if (
        (d.effective_status === "trial" || d.effective_status === "active_1y") &&
        typeof d.days_remaining === "number" &&
        d.days_remaining >= 0 &&
        d.days_remaining <= 3
      ) {
        expiringSoon++;
      }
      if (d.effective_status === "active_1y" || d.effective_status === "active_lifetime") paid++;
    }

    return { total: allDevices.length, withPlaylist, hotProspects, expiringSoon, paid };
  }, [allDevices]);

  const advancedFiltersCount =
    (activityFilter !== "all" ? 1 : 0) +
    (expiryFilter !== "all" ? 1 : 0) +
    (countryFilter !== "all" ? 1 : 0) +
    (versionFilter !== "all" ? 1 : 0);

  const hasAnyFilter =
    q.trim() !== "" ||
    sourceFilter !== "all" ||
    platformFilter !== "all" ||
    statusFilter !== "all" ||
    onlyNewDevices ||
    advancedFiltersCount > 0;

  function resetAllFilters() {
    setQ("");
    setSourceFilter("all");
    setPlatformFilter("all");
    setStatusFilter("all");
    setActivityFilter("all");
    setExpiryFilter("all");
    setCountryFilter("all");
    setVersionFilter("all");
    setOnlyNewDevices(false);
  }

  function applyPreset(preset: "all" | "new" | "with_playlist" | "hot" | "expiring" | "paid") {
    resetAllFilters();
    if (preset === "new") {
      setOnlyNewDevices(true);
    } else if (preset === "with_playlist") {
      setSourceFilter("with");
    } else if (preset === "hot") {
      setSourceFilter("with");
      setStatusFilter("trial");
    } else if (preset === "expiring") {
      setExpiryFilter("3d");
    } else if (preset === "paid") {
      setStatusFilter("paid");
    }
  }

  const activePreset = useMemo(() => {
    if (!hasAnyFilter) return "all";
    if (
      q.trim() === "" &&
      platformFilter === "all" &&
      activityFilter === "all" &&
      countryFilter === "all" &&
      versionFilter === "all"
    ) {
      if (onlyNewDevices && sourceFilter === "all" && statusFilter === "all" && expiryFilter === "all") return "new";
      if (!onlyNewDevices && sourceFilter === "with" && statusFilter === "all" && expiryFilter === "all") return "with_playlist";
      if (!onlyNewDevices && sourceFilter === "with" && statusFilter === "trial" && expiryFilter === "all") return "hot";
      if (!onlyNewDevices && sourceFilter === "all" && statusFilter === "all" && expiryFilter === "3d") return "expiring";
      if (!onlyNewDevices && sourceFilter === "all" && statusFilter === "paid" && expiryFilter === "all") return "paid";
    }
    return null;
  }, [hasAnyFilter, onlyNewDevices, q, platformFilter, activityFilter, countryFilter, versionFilter, sourceFilter, statusFilter, expiryFilter]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((prev) => (prev === "desc" ? "asc" : "desc"));
    } else {
      setSortKey(key);
      setSortDir(key === "expires" || key === "platform" ? "asc" : "desc");
    }
  }

  const filteredDevices = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const nowMs = Date.now();

    const list = allDevices.filter((d) => {
      if (onlyNewDevices && !unseenDeviceIds.has(d.id)) {
        return false;
      }
      if (needle) {
        const platLabel = formatPlatformLabel(getDevicePlatformKey(d));
        const haystack =
          `${d.mac_address} ${d.platform} ${platLabel} ${d.app_version || ""} ${d.country_code || ""} ${d.city || ""} ${d.device_model || ""} ${d.note || ""} ${d.effective_status}`.toLowerCase();
        if (!haystack.includes(needle)) return false;
      }

      if (sourceFilter !== "all") {
        const total = getDeviceTotalSources(d);
        if (sourceFilter === "with" && total === 0) return false;
        if (sourceFilter === "without" && total > 0) return false;
        if (sourceFilter === "xtream" && (d.local_xtream_count || 0) === 0) return false;
        if (sourceFilter === "m3u" && (d.local_m3u_count || 0) === 0) return false;
        if (sourceFilter === "portal" && (d.playlists_count || 0) === 0) return false;
      }

      if (platformFilter !== "all" && getDevicePlatformKey(d) !== platformFilter) {
        return false;
      }

      if (statusFilter !== "all") {
        if (statusFilter === "paid") {
          if (d.effective_status !== "active_1y" && d.effective_status !== "active_lifetime") return false;
        } else if (d.effective_status !== statusFilter) {
          return false;
        }
      }

      if (activityFilter !== "all") {
        const lastMs = d.last_seen_at ? Date.parse(d.last_seen_at) : 0;
        const ageHours = Number.isFinite(lastMs) && lastMs > 0 ? (nowMs - lastMs) / 3_600_000 : Infinity;
        if (activityFilter === "24h" && ageHours > 24) return false;
        if (activityFilter === "7d" && ageHours > 24 * 7) return false;
        if (activityFilter === "inactive_7d" && ageHours <= 24 * 7) return false;
        if (activityFilter === "engaged" && (d.handshake_count || 1) < 3) return false;
      }

      if (expiryFilter !== "all") {
        const maxDays = expiryFilter === "3d" ? 3 : 7;
        const expirable = d.effective_status === "trial" || d.effective_status === "active_1y";
        if (!expirable || typeof d.days_remaining !== "number" || d.days_remaining < 0 || d.days_remaining > maxDays) {
          return false;
        }
      }

      if (countryFilter !== "all") {
        if (countryFilter === "__none__") {
          if (d.country_code) return false;
        } else if ((d.country_code || "").toUpperCase() !== countryFilter) {
          return false;
        }
      }

      if (versionFilter !== "all" && (d.app_version || "") !== versionFilter) {
        return false;
      }

      return true;
    });

    const dir = sortDir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sortKey === "opens") {
        return ((a.handshake_count || 1) - (b.handshake_count || 1)) * dir;
      }
      if (sortKey === "platform") {
        return formatPlatformLabel(getDevicePlatformKey(a)).localeCompare(
          formatPlatformLabel(getDevicePlatformKey(b))
        ) * dir;
      }
      if (sortKey === "expires") {
        const aEnd =
          a.effective_status === "active_lifetime"
            ? Number.MAX_SAFE_INTEGER
            : Date.parse(a.license_expires_at || a.trial_ends_at || "") || 0;
        const bEnd =
          b.effective_status === "active_lifetime"
            ? Number.MAX_SAFE_INTEGER
            : Date.parse(b.license_expires_at || b.trial_ends_at || "") || 0;
        return (aEnd - bEnd) * dir;
      }
      const aSeen = Date.parse(a.last_seen_at || "") || 0;
      const bSeen = Date.parse(b.last_seen_at || "") || 0;
      return (aSeen - bSeen) * dir;
    });
  }, [
    allDevices,
    onlyNewDevices,
    unseenDeviceIds,
    q,
    sourceFilter,
    platformFilter,
    statusFilter,
    activityFilter,
    expiryFilter,
    countryFilter,
    versionFilter,
    sortKey,
    sortDir,
  ]);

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

        {/* Daily Brief / Actualité du jour */}
        <AdminDailyBrief
          devices={allDevices}
          payments={allPayments}
          pendingPaymentsCount={data.pending_payments?.length || 0}
          supportUnread={supportUnread}
          mailUnread={mailUnread}
          onAction={(action) => {
            if (action.type === "tab_payments") {
              setTab("payments");
              return;
            }
            if (action.type === "tab_support") {
              setTab("support");
              return;
            }
            if (action.type === "tab_mail") {
              setTab("mail");
              return;
            }
            setTab("devices");
            resetAllFilters();
            if (action.type === "filter_24h") setActivityFilter("24h");
            else if (action.type === "filter_7d") setActivityFilter("7d");
            else if (action.type === "filter_playlist") setSourceFilter("with");
            else if (action.type === "filter_expiring") setExpiryFilter("3d");
            else if (action.type === "filter_country" && action.value) setCountryFilter(action.value);
            else if (action.type === "filter_version" && action.value) setVersionFilter(action.value);
          }}
        />

        {/* Platform breakdown strip */}
        {Object.keys(kpis.by_platform).length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#8e9bb5]">
            <span className="font-semibold text-white">Plateformes :</span>
            {Object.entries(kpis.by_platform)
              .sort((a, b) => b[1] - a[1])
              .map(([plat, count]) => {
                const isSelected = tab === "devices" && platformFilter === plat;
                return (
                  <button
                    key={plat}
                    type="button"
                    onClick={() => {
                      setTab("devices");
                      setPlatformFilter((prev) => (prev === plat ? "all" : plat));
                    }}
                    className={`rounded-full border px-3 py-1 transition ${
                      isSelected
                        ? "border-[#7dede5]/60 bg-[#7dede5]/15 text-white"
                        : "border-white/10 bg-white/5 text-[#c5d9e8] hover:border-white/25 hover:bg-white/10"
                    }`}
                  >
                    {formatPlatformLabel(plat)} : <strong className="text-white">{count}</strong>
                  </button>
                );
              })}
          </div>
        )}

        {/* Navigation tabs */}
        <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
          {[
            { id: "devices", label: "Appareils", icon: Tv, badge: unseenDeviceIds.size, badgeTone: "cyan" as const },
            {
              id: "payments",
              label: "Paiements",
              icon: CreditCard,
              badge:
                (data.pending_payments?.length || 0) > 0
                  ? data.pending_payments?.length || 0
                  : unseenPaymentIds.size,
              badgeTone:
                (data.pending_payments?.length || 0) > 0 ? ("amber" as const) : ("cyan" as const),
            },
            { id: "support", label: "Support & Tickets", icon: LifeBuoy, badge: supportUnread, badgeTone: "cyan" as const },
            { id: "mail", label: "Boîte Mail", icon: Mail, badge: mailUnread, badgeTone: "cyan" as const },
            { id: "resellers", label: "Revendeurs & Crédits", icon: Users, badge: 0, badgeTone: "cyan" as const },
            { id: "vouchers", label: "Codes Vouchers", icon: Ticket, badge: 0, badgeTone: "cyan" as const },
            { id: "pricing", label: "Tarifs & Multi-Apps", icon: Settings, badge: 0, badgeTone: "cyan" as const },
            { id: "audit", label: "Journal d'Audit", icon: Shield, badge: 0, badgeTone: "cyan" as const },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === "devices" && unseenDeviceIds.size > 0) {
                    markAllDevicesSeen();
                  }
                  setTab(item.id as AdminTab);
                }}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition ${
                  tab === item.id
                    ? "bg-[#40baff]/20 text-white ring-1 ring-[#40baff]/50"
                    : "bg-white/5 text-[#8e9bb5] hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
                {item.badge > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] font-extrabold text-[#02101f] ${
                      item.badgeTone === "amber" ? "bg-amber-400" : "bg-[#7dede5]"
                    }`}
                  >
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
          <section className="space-y-4">
            {/* Streamlined filter bar */}
            <div className="glass-card space-y-3 rounded-2xl p-4">
              {/* Row 1: Search + 3 core filters + More + Create MAC toggle */}
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative min-w-[210px] flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-2.5 h-4 w-4 text-[#8e9bb5]" />
                  <input
                    type="search"
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Rechercher MAC, modèle, ville, note…"
                    className="input-apaz w-full rounded-xl py-2 pl-9 pr-3 text-xs"
                  />
                </div>

                <select
                  aria-label="Filtrer par playlist ou source"
                  value={sourceFilter}
                  onChange={(e) => setSourceFilter(e.target.value as SourceFilter)}
                  className={`input-apaz rounded-xl px-3 py-2 text-xs ${
                    sourceFilter !== "all" ? "!border-[#7dede5]/60 text-white" : ""
                  }`}
                >
                  <option value="all">Sources : Toutes</option>
                  <option value="with">Avec playlist (≥ 1)</option>
                  <option value="without">Sans playlist (0)</option>
                  <option value="xtream">Xtream uniquement</option>
                  <option value="m3u">M3U uniquement</option>
                  <option value="portal">Via portail</option>
                </select>

                <select
                  aria-label="Filtrer par matériel ou OS"
                  value={platformFilter}
                  onChange={(e) => setPlatformFilter(e.target.value)}
                  className={`input-apaz rounded-xl px-3 py-2 text-xs ${
                    platformFilter !== "all" ? "!border-[#7dede5]/60 text-white" : ""
                  }`}
                >
                  <option value="all">Matériel : Tous</option>
                  {filterOptions.platforms.map(([plat, count]) => (
                    <option key={plat} value={plat}>
                      {formatPlatformLabel(plat)} ({count})
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filtrer par statut"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className={`input-apaz rounded-xl px-3 py-2 text-xs ${
                    statusFilter !== "all" ? "!border-[#7dede5]/60 text-white" : ""
                  }`}
                >
                  <option value="all">Statut : Tous</option>
                  <option value="trial">Essai gratuit</option>
                  <option value="paid">Payants (1 An + À Vie)</option>
                  <option value="active_1y">Actif (1 An)</option>
                  <option value="active_lifetime">À Vie</option>
                  <option value="expired">Expiré</option>
                  <option value="banned">Banni</option>
                </select>

                <button
                  type="button"
                  onClick={() => setShowMoreFilters((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    showMoreFilters || advancedFiltersCount > 0
                      ? "border-[#7dede5]/50 bg-[#7dede5]/10 text-[#7dede5]"
                      : "border-white/10 bg-white/5 text-[#c5d9e8] hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Plus
                  {advancedFiltersCount > 0 && (
                    <span className="rounded-full bg-[#7dede5] px-1.5 text-[10px] font-extrabold text-[#02101f]">
                      {advancedFiltersCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setShowMap((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    showMap
                      ? "border-[#7dede5]/50 bg-[#7dede5]/10 text-[#7dede5]"
                      : "border-white/10 bg-white/5 text-[#c5d9e8] hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Globe2 className="h-3.5 w-3.5" />
                  Carte
                </button>

                <button
                  type="button"
                  onClick={() => setShowInsights((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                    showInsights
                      ? "border-[#7dede5]/50 bg-[#7dede5]/10 text-[#7dede5]"
                      : "border-white/10 bg-white/5 text-[#c5d9e8] hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <BarChart3 className="h-3.5 w-3.5" />
                  Analytics
                </button>

                <button
                  type="button"
                  onClick={() => setShowCreateDevice((v) => !v)}
                  className={`ml-auto inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    showCreateDevice
                      ? "border border-white/15 bg-white/10 text-white"
                      : "btn-apaz"
                  }`}
                >
                  {showCreateDevice ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                  MAC test
                </button>
              </div>

              {/* Optional Row: Advanced filters */}
              {showMoreFilters && (
                <div className="flex flex-wrap items-center gap-2.5 border-t border-white/10 pt-3">
                  <select
                    aria-label="Filtrer par activité"
                    value={activityFilter}
                    onChange={(e) => setActivityFilter(e.target.value as ActivityFilter)}
                    className={`input-apaz rounded-xl px-3 py-1.5 text-xs ${
                      activityFilter !== "all" ? "!border-[#7dede5]/60 text-white" : ""
                    }`}
                  >
                    <option value="all">Activité : Toutes</option>
                    <option value="24h">Actifs &lt; 24 h</option>
                    <option value="7d">Actifs 7 derniers jours</option>
                    <option value="inactive_7d">Inactifs &gt; 7 jours</option>
                    <option value="engaged">Engagés (≥ 3 ouv.)</option>
                  </select>

                  <select
                    aria-label="Filtrer par expiration"
                    value={expiryFilter}
                    onChange={(e) => setExpiryFilter(e.target.value as ExpiryFilter)}
                    className={`input-apaz rounded-xl px-3 py-1.5 text-xs ${
                      expiryFilter !== "all" ? "!border-[#7dede5]/60 text-white" : ""
                    }`}
                  >
                    <option value="all">Expiration : Toutes</option>
                    <option value="3d">Expire dans ≤ 3 jours</option>
                    <option value="7d">Expire dans ≤ 7 jours</option>
                  </select>

                  <select
                    aria-label="Filtrer par pays"
                    value={countryFilter}
                    onChange={(e) => setCountryFilter(e.target.value)}
                    className={`input-apaz rounded-xl px-3 py-1.5 text-xs ${
                      countryFilter !== "all" ? "!border-[#7dede5]/60 text-white" : ""
                    }`}
                  >
                    <option value="all">Pays : Tous</option>
                    {filterOptions.countries.map(([cc, count]) => (
                      <option key={cc} value={cc}>
                        {countryCodeToFlag(cc)} {cc} ({count})
                      </option>
                    ))}
                    {filterOptions.unknownLocationCount > 0 && (
                      <option value="__none__">
                        En attente de reconnexion ({filterOptions.unknownLocationCount})
                      </option>
                    )}
                  </select>

                  {filterOptions.versions.length > 0 && (
                    <select
                      aria-label="Filtrer par version"
                      value={versionFilter}
                      onChange={(e) => setVersionFilter(e.target.value)}
                      className={`input-apaz rounded-xl px-3 py-1.5 text-xs ${
                        versionFilter !== "all" ? "!border-[#7dede5]/60 text-white" : ""
                      }`}
                    >
                      <option value="all">Version : Toutes</option>
                      {filterOptions.versions.map((ver) => (
                        <option key={ver} value={ver}>
                          v{ver}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              {/* Optional Row: Manual test MAC creation */}
              {showCreateDevice && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    runDeviceAction(
                      { action: "create_manual", mac_address: manualMac, platform: manualPlatform },
                      `Appareil ${manualMac} créé`
                    ).then(() => {
                      setManualMac("");
                      setShowCreateDevice(false);
                    });
                  }}
                  className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-3"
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
                  <button
                    type="submit"
                    disabled={busy}
                    className="btn-apaz inline-flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs"
                  >
                    <Plus className="h-3.5 w-3.5" /> Créer
                  </button>
                </form>
              )}

              {/* Row 2: Quick presets + live counter + reset */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/5 pt-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { id: "all", label: "Tous", count: presetCounts.total },
                    ...(unseenDeviceIds.size > 0
                      ? [{ id: "new", label: "Nouveaux", count: unseenDeviceIds.size }]
                      : []),
                    { id: "with_playlist", label: "Avec playlist", count: presetCounts.withPlaylist },
                    { id: "hot", label: "Prospects chauds", count: presetCounts.hotProspects },
                    { id: "expiring", label: "Expire ≤ 3j", count: presetCounts.expiringSoon },
                    { id: "paid", label: "Payants", count: presetCounts.paid },
                  ].map((p) => {
                    const active = activePreset === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() =>
                          applyPreset(
                            p.id as "all" | "new" | "with_playlist" | "hot" | "expiring" | "paid"
                          )
                        }
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                          active
                            ? "bg-[#40baff]/20 text-white ring-1 ring-[#40baff]/50"
                            : "bg-white/[0.04] text-[#8e9bb5] hover:bg-white/10 hover:text-white"
                        }`}
                      >
                        {p.label}
                        <span
                          className={`rounded-full px-1.5 text-[10px] ${
                            active ? "bg-[#7dede5]/20 text-[#7dede5]" : "bg-white/5 text-[#8e9bb5]"
                          }`}
                        >
                          {p.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#8e9bb5]">
                  <span>
                    <strong className="text-white">{filteredDevices.length}</strong> / {allDevices.length} appareil
                    {allDevices.length > 1 ? "s" : ""}
                  </span>
                  {unseenDeviceIds.size > 0 && (
                    <button
                      type="button"
                      onClick={markAllDevicesSeen}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1 font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
                    >
                      <Check className="h-3 w-3" /> Marquer comme vus ({unseenDeviceIds.size})
                    </button>
                  )}
                  {hasAnyFilter && (
                    <button
                      type="button"
                      onClick={resetAllFilters}
                      className="inline-flex items-center gap-1 rounded-lg bg-white/5 px-2.5 py-1 font-semibold text-[#7dede5] transition hover:bg-white/10"
                    >
                      <RotateCcw className="h-3 w-3" /> Réinitialiser
                    </button>
                  )}
                </div>
              </div>
            </div>

            {showMap && (
              <AdminWorldMap
                devices={filteredDevices}
                allDevices={allDevices}
                selectedCountry={countryFilter}
                onSelectCountry={setCountryFilter}
                onSelectDevice={(deviceId) => setSelectedDeviceId(deviceId)}
                onRefresh={loadOverview}
              />
            )}

            {showInsights && (
              <AdminInsightsPanel
                devices={allDevices}
                onQuickFilter={(action) => {
                  resetAllFilters();
                  if (action.type === "engaged") setActivityFilter("engaged");
                  else if (action.type === "with_playlist") setSourceFilter("with");
                  else if (action.type === "paid") setStatusFilter("paid");
                  else if (action.type === "platform" && action.value) setPlatformFilter(action.value);
                  else if (action.type === "mac" && action.value) {
                    const found = allDevices.find((item) => item.mac_address === action.value);
                    if (found) setSelectedDeviceId(found.id);
                    else setQ(action.value);
                  }
                }}
              />
            )}

            <div className="glass-card overflow-x-auto rounded-3xl p-5">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-[#8e9bb5]">
                  <tr>
                    <th className="pb-3 pr-4">MAC</th>
                    <th className="pb-3 pr-4">
                      <button
                        type="button"
                        onClick={() => toggleSort("platform")}
                        className="inline-flex items-center gap-1 transition hover:text-white"
                      >
                        OS / Matériel
                        {sortKey === "platform" ? (
                          sortDir === "asc" ? (
                            <ArrowUp className="h-3 w-3 text-[#7dede5]" />
                          ) : (
                            <ArrowDown className="h-3 w-3 text-[#7dede5]" />
                          )
                        ) : (
                          <ArrowUpDown className="h-3 w-3 opacity-40" />
                        )}
                      </button>
                    </th>
                    <th className="pb-3 pr-4">Localisation</th>
                    <th className="pb-3 pr-4">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleSort("last_seen")}
                          className="inline-flex items-center gap-1 transition hover:text-white"
                        >
                          Activité
                          {sortKey === "last_seen" ? (
                            sortDir === "asc" ? (
                              <ArrowUp className="h-3 w-3 text-[#7dede5]" />
                            ) : (
                              <ArrowDown className="h-3 w-3 text-[#7dede5]" />
                            )
                          ) : (
                            <ArrowUpDown className="h-3 w-3 opacity-40" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleSort("opens")}
                          title="Trier par nombre d'ouvertures"
                          className={`rounded px-1.5 py-0.5 text-[10px] transition ${
                            sortKey === "opens"
                              ? "bg-[#7dede5]/15 text-[#7dede5]"
                              : "bg-white/5 text-[#8e9bb5] hover:text-white"
                          }`}
                        >
                          ouv. {sortKey === "opens" ? (sortDir === "desc" ? "↓" : "↑") : ""}
                        </button>
                      </div>
                    </th>
                    <th className="pb-3 pr-4">Statut</th>
                    <th className="pb-3 pr-4">
                      <button
                        type="button"
                        onClick={() => toggleSort("expires")}
                        className="inline-flex items-center gap-1 transition hover:text-white"
                      >
                        Fin essai / licence
                        {sortKey === "expires" ? (
                          sortDir === "asc" ? (
                            <ArrowUp className="h-3 w-3 text-[#7dede5]" />
                          ) : (
                            <ArrowDown className="h-3 w-3 text-[#7dede5]" />
                          )
                        ) : (
                          <ArrowUpDown className="h-3 w-3 opacity-40" />
                        )}
                      </button>
                    </th>
                    <th className="pb-3 text-right">Actions rapides</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filteredDevices.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-xs text-[#8e9bb5]">
                        <div>Aucun appareil ne correspond à ces filtres.</div>
                        {hasAnyFilter && (
                          <button
                            type="button"
                            onClick={resetAllFilters}
                            className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-white/5 px-3 py-1.5 font-semibold text-[#7dede5] hover:bg-white/10"
                          >
                            <RotateCcw className="h-3.5 w-3.5" /> Réinitialiser les filtres
                          </button>
                        )}
                      </td>
                    </tr>
                  ) : (
                    filteredDevices.map((d) => (
                    <tr
                      key={d.id}
                      onClick={() => setSelectedDeviceId(d.id)}
                      className={`group cursor-pointer transition hover:bg-[#40baff]/[0.06] ${
                        selectedDeviceId === d.id ? "bg-[#40baff]/[0.09]" : ""
                      }`}
                    >
                      <td className="py-3 pr-4">
                        <div className="flex items-center gap-2">
                          <span
                            title={
                              getDeviceTotalSources(d) > 0
                                ? "Source active configurée"
                                : "Aucune source configurée"
                            }
                            className={`h-2 w-2 shrink-0 rounded-full ${
                              getDeviceTotalSources(d) > 0
                                ? "bg-emerald-400 shadow-[0_0_8px_#34d399]"
                                : "bg-white/15"
                            }`}
                          />
                          <div className="mac-mono font-bold text-white transition group-hover:text-[#7dede5]">
                            {d.mac_address}
                          </div>
                          {unseenDeviceIds.has(d.id) && (
                            <span className="rounded-full bg-[#7dede5]/15 px-1.5 py-0.2 text-[9px] font-extrabold uppercase tracking-wider text-[#7dede5]">
                              Nouveau
                            </span>
                          )}
                        </div>
                        {d.note && <div className="pl-4 text-[11px] text-[#8e9bb5]">{d.note}</div>}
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
                                ×{d.handshake_count || 1} ouv. ·{" "}
                                <span
                                  className={
                                    getDeviceTotalSources(d) > 0
                                      ? "font-semibold text-emerald-300"
                                      : ""
                                  }
                                >
                                  {src.label}
                                </span>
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
                      <td className="py-3 text-right" onClick={(e) => e.stopPropagation()}>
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
                  ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* TAB: PAYMENTS */}
        {tab === "payments" && (
          <div className="space-y-6">
            {data.pending_payments && data.pending_payments.length > 0 && (
              <section className="glass-card overflow-x-auto rounded-3xl border border-amber-400/35 bg-amber-400/[0.04] p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-amber-200">
                      Paiements PayPal.Me en attente de validation ({data.pending_payments.length})
                    </h2>
                    <p className="text-xs text-[#8e9bb5]">
                      Vérifiez la réception sur votre compte PayPal (<strong className="text-white">paypal.me/ApazPlayer</strong>) puis cliquez sur « Valider &amp; Activer ».
                    </p>
                  </div>
                </div>
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/10 text-[#8e9bb5]">
                    <tr>
                      <th className="pb-3 pr-4">Date</th>
                      <th className="pb-3 pr-4">Compte PayPal / Note</th>
                      <th className="pb-3 pr-4">Cible / Référence</th>
                      <th className="pb-3 pr-4">Formule</th>
                      <th className="pb-3 pr-4 text-right">Montant</th>
                      <th className="pb-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {data.pending_payments.map((p) => (
                      <tr key={p.id} className="hover:bg-white/[0.02]">
                        <td className="py-3 pr-4 text-[#c5d9e8]">
                          {formatDateFr(p.created_at)}
                        </td>
                        <td className="py-3 pr-4">
                          <div className="font-medium text-white">
                            {p.customer_email || <span className="text-[#8e9bb5]">Non renseigné</span>}
                          </div>
                          {p.payer_note && (
                            <div className="mt-0.5 text-[11px] text-[#8e9bb5]">{p.payer_note}</div>
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          {p.mac_address ? (
                            <span className="mac-mono font-bold text-[#7dede5]">{p.mac_address}</span>
                          ) : p.reseller_name ? (
                            <span className="text-white">{p.reseller_name}</span>
                          ) : (
                            <span className="text-[#8e9bb5]">—</span>
                          )}
                          {p.reference && (
                            <div className="mac-mono mt-0.5 text-[10px] text-[#8e9bb5]">{p.reference}</div>
                          )}
                        </td>
                        <td className="py-3 pr-4 text-[#c5d9e8]">
                          {p.kind === "b2c_lifetime"
                            ? "Licence À Vie"
                            : p.kind === "b2c_1y"
                              ? "Licence 1 An"
                              : `Pack ${p.credits_amount} crédits`}
                        </td>
                        <td className="py-3 pr-4 text-right font-bold text-amber-200">
                          {formatPrice(p.amount_cents, p.currency)}
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handlePendingPaymentAction(p.id, "approve")}
                              className="rounded-lg bg-emerald-500/20 px-2.5 py-1.5 text-[11px] font-bold text-emerald-200 transition hover:bg-emerald-500/30 disabled:opacity-40"
                            >
                              Valider &amp; Activer
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handlePendingPaymentAction(p.id, "reject")}
                              className="rounded-lg bg-rose-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-rose-200 transition hover:bg-rose-500/25 disabled:opacity-40"
                            >
                              Rejeter
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}

          <section className="glass-card overflow-x-auto rounded-3xl p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-white">Historique des paiements (Stripe &amp; PayPal)</h2>
                <p className="text-xs text-[#8e9bb5]">
                  Chaque paiement validé active automatiquement l&apos;appareil, envoie un mail de bienvenue au client dans sa langue et une alerte sur support@apazplayer.com.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {unseenPaymentIds.size > 0 && (
                  <button
                    type="button"
                    onClick={() => markPaymentsSeen(Array.from(unseenPaymentIds))}
                    className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
                  >
                    <Check className="h-3.5 w-3.5" />
                    Tout marquer comme vu ({unseenPaymentIds.size})
                  </button>
                )}
                <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-bold text-emerald-300">
                  Total encaissé : {formatPrice(kpis.total_revenue_cents)}
                </span>
              </div>
            </div>

            {(!data.payments || data.payments.length === 0) ? (
              <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-8 text-center text-sm text-[#8e9bb5]">
                Aucun paiement enregistré pour le moment. Dès qu&apos;un utilisateur paie sur Stripe à la fin de son essai, la vente apparaîtra ici en temps réel.
              </div>
            ) : (
              <>
                {/* Bulk Update Announcement Toolbar */}
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.02] px-4 py-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPaymentPlatformFilter("all")}
                      className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                        paymentPlatformFilter === "all"
                          ? "bg-[#40baff]/20 text-white ring-1 ring-[#40baff]/50"
                          : "bg-white/5 text-[#8e9bb5] hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      Tous ({allPayments.length})
                    </button>
                    {paymentPlatforms.map(([plat, count]) => (
                      <button
                        key={plat}
                        type="button"
                        onClick={() => setPaymentPlatformFilter(plat)}
                        className={`rounded-full px-3 py-1 text-[11px] font-semibold transition ${
                          paymentPlatformFilter === plat
                            ? "bg-[#40baff]/20 text-white ring-1 ring-[#40baff]/50"
                            : "bg-white/5 text-[#8e9bb5] hover:bg-white/10 hover:text-white"
                        }`}
                      >
                        {formatPlatformLabel(plat)} ({count})
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {selectablePayments.length > 0 && (
                      <button
                        type="button"
                        onClick={toggleSelectAllPayments}
                        className="rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] font-semibold text-[#c5d9e8] transition hover:bg-white/10 hover:text-white"
                      >
                        {allVisibleSelected ? "Tout désélectionner" : "Tout sélectionner"}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={selectedPaymentObjects.length === 0}
                      onClick={() => setShowUpdateBroadcastModal(true)}
                      className="btn-apaz inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Megaphone className="h-3.5 w-3.5" />
                      Annoncer une mise à jour
                      {selectedPaymentObjects.length > 0 && (
                        <span className="rounded-full bg-[#02101f]/30 px-1.5 py-0.2 text-[10px]">
                          {selectedPaymentObjects.length}
                        </span>
                      )}
                    </button>
                  </div>
                </div>

              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 text-[#8e9bb5]">
                  <tr>
                    <th className="w-8 pb-3 pr-2">
                      <input
                        type="checkbox"
                        aria-label="Tout sélectionner"
                        checked={allVisibleSelected}
                        disabled={selectablePayments.length === 0}
                        onChange={toggleSelectAllPayments}
                        className="h-3.5 w-3.5 cursor-pointer accent-[#7dede5]"
                      />
                    </th>
                    <th className="pb-3 pr-4">Date</th>
                    <th className="pb-3 pr-4">Client (E-mail)</th>
                    <th className="pb-3 pr-4">Appareil / Revendeur</th>
                    <th className="pb-3 pr-4">Localisation</th>
                    <th className="pb-3 pr-4">Formule</th>
                    <th className="pb-3 pr-4">Prestataire</th>
                    <th className="pb-3 pr-4 text-right">Montant</th>
                    <th className="pb-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {filteredPayments.map((p) => {
                    const canSelect =
                      (p.kind === "b2c_1y" || p.kind === "b2c_lifetime") && Boolean(p.customer_email);
                    const isChecked = selectedPaymentIds.includes(p.id);
                    return (
                    <tr
                      key={p.id}
                      className={`hover:bg-white/[0.02] ${isChecked ? "bg-[#40baff]/[0.06]" : ""}`}
                    >
                      <td className="py-3 pr-2">
                        {canSelect ? (
                          <input
                            type="checkbox"
                            aria-label={`Sélectionner ${p.customer_email}`}
                            checked={isChecked}
                            onChange={() => togglePaymentSelection(p.id)}
                            className="h-3.5 w-3.5 cursor-pointer accent-[#7dede5]"
                          />
                        ) : (
                          <span className="text-[#8e9bb5]/40">—</span>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-[#c5d9e8]">
                        <div className="flex items-center gap-2">
                          <span>{formatDateFr(p.completed_at || p.created_at)}</span>
                          {unseenPaymentIds.has(p.id) && (
                            <span className="rounded-full bg-[#7dede5]/15 px-1.5 py-0.2 text-[9px] font-extrabold uppercase tracking-wider text-[#7dede5]">
                              Nouveau
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 pr-4 font-medium text-white">
                        {p.customer_email || <span className="text-[#8e9bb5]">—</span>}
                      </td>
                      <td className="py-3 pr-4">
                        {p.mac_address ? (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                if (p.device_id) setSelectedDeviceId(p.device_id);
                              }}
                              className="mac-mono font-bold text-[#7dede5] transition hover:underline"
                            >
                              {p.mac_address}
                            </button>
                            {p.device_platform && (
                              <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#c5d9e8]">
                                {formatPlatformLabel(
                                  getDevicePlatformKey({
                                    platform: p.device_platform,
                                    app_version: p.device_app_version,
                                  })
                                )}
                              </span>
                            )}
                          </div>
                        ) : p.reseller_name ? (
                          <span className="text-white">{p.reseller_name}</span>
                        ) : (
                          <span className="text-[#8e9bb5]">—</span>
                        )}
                      </td>
                      <td className="py-3 pr-4 text-[#c5d9e8]">
                        {p.device_country_code || p.device_city ? (
                          <span className="inline-flex items-center gap-1.5">
                            <span>{countryCodeToFlag(p.device_country_code || null)}</span>
                            <span>
                              {[p.device_city, p.device_country_code].filter(Boolean).join(", ")}
                            </span>
                          </span>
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
                      <td className="py-3 pr-4 text-right font-bold text-emerald-300">
                        {formatPrice(p.amount_cents, p.currency)}
                      </td>
                      <td className="py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {unseenPaymentIds.has(p.id) && (
                            <button
                              type="button"
                              onClick={() => markPaymentsSeen([p.id])}
                              title="Marquer ce paiement comme vu"
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-2 py-1 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
                            >
                              <Check className="h-3 w-3" />
                              Vu
                            </button>
                          )}
                          {(p.kind === "b2c_1y" || p.kind === "b2c_lifetime") && p.customer_email ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleSendWelcomeEmail(p.id, p.customer_email!)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#7dede5]/30 bg-[#7dede5]/10 px-2.5 py-1 text-[11px] font-semibold text-[#7dede5] transition hover:bg-[#7dede5]/20 disabled:opacity-40"
                            >
                              <Mail className="h-3 w-3" />
                              Bienvenue
                            </button>
                          ) : (
                            !unseenPaymentIds.has(p.id) && <span className="text-[#8e9bb5]">—</span>
                          )}
                        </div>
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
              </>
            )}
          </section>
          </div>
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

      <AdminDeviceDrawer
        device={selectedDevice}
        busy={busy}
        onClose={() => setSelectedDeviceId(null)}
        onDeviceUpdated={loadOverview}
        onRunDeviceAction={runDeviceAction}
      />

      <AdminUpdateBroadcastModal
        open={showUpdateBroadcastModal}
        selectedPayments={selectedPaymentObjects}
        defaultPlatform={paymentPlatformFilter}
        onClose={() => setShowUpdateBroadcastModal(false)}
        onSent={(summaryText) => {
          setBanner({ kind: "ok", text: summaryText });
          setSelectedPaymentIds([]);
        }}
      />
    </div>
  );
}

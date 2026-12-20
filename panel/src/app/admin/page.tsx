"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  Ban,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronDown,
  Coins,
  CreditCard,
  Download,
  Globe2,
  Home,
  KeyRound,
  Layers,
  LifeBuoy,
  ListVideo,
  Mail,
  Megaphone,
  MessageSquare,
  MoreHorizontal,
  Phone,
  Plus,
  RotateCcw,
  Search,
  Send,
  Settings,
  Shield,
  SlidersHorizontal,
  Ticket,
  TrendingUp,
  Tv,
  User,
  Users,
  X,
} from "lucide-react";
import { BrandHeader } from "@/components/BrandHeader";
import { AdminMfaModal } from "@/components/AdminMfaModal";
import { AdminSupportTab } from "@/components/AdminSupportTab";
import { AdminMailTab } from "@/components/AdminMailTab";
import { AdminVipCodesTab } from "@/components/AdminVipCodesTab";
import { AdminVipBonusPanel } from "@/components/AdminVipBonusPanel";
import { AdminVipReviewsPanel } from "@/components/AdminVipReviewsPanel";
import { AdminWorldMap } from "@/components/AdminWorldMap";
import { AdminInsightsPanel } from "@/components/AdminInsightsPanel";
import { AdminDeviceDrawer } from "@/components/AdminDeviceDrawer";
import { AdminUpdateBroadcastModal } from "@/components/AdminUpdateBroadcastModal";
import {
  AdminCustomerEmailModal,
  type CustomerEmailTarget,
} from "@/components/AdminCustomerEmailModal";
import { AdminDailyBrief } from "@/components/AdminDailyBrief";
import {
  AdminVipOrdersAlert,
  playOrderNotificationChime,
  unlockOrderAudio,
  type AdminVipOrder,
} from "@/components/AdminVipOrdersAlert";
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
    member_code?: string | null;
    contact_name?: string | null;
    contact_email?: string | null;
    contact_phone?: string | null;
    vip_login_count?: number;
    vip_last_login_at?: string | null;
    platform: string;
    app_version: string;
    country_code: string | null;
    city: string | null;
    latitude?: number | null;
    longitude?: number | null;
    last_ip?: string | null;
    is_review_bot?: boolean;
    review_bot_vendor?: string | null;
    review_bot_reason?: string | null;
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
    device_playlists_count?: number | null;
    device_local_sources_count?: number | null;
    device_local_xtream_count?: number | null;
    device_local_m3u_count?: number | null;
    device_last_seen_at?: string | null;
    device_handshake_count?: number | null;
    device_effective_status?: string | null;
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
    device_playlists_count?: number | null;
    device_local_sources_count?: number | null;
    device_local_xtream_count?: number | null;
    device_local_m3u_count?: number | null;
    device_last_seen_at?: string | null;
    device_handshake_count?: number | null;
    device_effective_status?: string | null;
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
  vip_logins?: Array<{
    id: string;
    action: string;
    device_id: string | null;
    code: string;
    mac: string | null;
    created_at: string;
  }>;
  vip_orders?: AdminVipOrder[];
}

type AdminTab = "home" | "devices" | "payments" | "support" | "mail" | "vip" | "resellers" | "vouchers" | "pricing" | "audit";
type SourceFilter = "all" | "with" | "without" | "xtream" | "m3u" | "portal";
type ActivityFilter = "all" | "24h" | "7d" | "inactive_7d" | "engaged" | "vip_visited";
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

function getDeviceBehaviorDiagnostic(d: {
  handshake_count: number;
  playlists_count: number;
  local_sources_count: number;
  effective_status: string;
  created_at: string;
  last_seen_at: string;
}): { label: string; tone: string; title: string; spanLabel: string | null } | null {
  const createdMs = Date.parse(d.created_at || "");
  const lastMs = Date.parse(d.last_seen_at || "");
  const opens = d.handshake_count || 1;
  const sources = getDeviceTotalSources(d);
  const isPaid = d.effective_status === "active_1y" || d.effective_status === "active_lifetime";
  const spanMin =
    Number.isFinite(createdMs) && Number.isFinite(lastMs)
      ? Math.max(0, Math.round((lastMs - createdMs) / 60_000))
      : 0;
  const ageMin = Number.isFinite(createdMs)
    ? Math.max(0, Math.round((Date.now() - createdMs) / 60_000))
    : Infinity;

  let spanLabel: string | null = null;
  if (opens >= 2 && Number.isFinite(createdMs) && Number.isFinite(lastMs)) {
    if (spanMin < 60) spanLabel = `en ${Math.max(1, spanMin)} min`;
    else if (spanMin < 1440) spanLabel = `sur ${Math.round(spanMin / 60)} h`;
    else spanLabel = `sur ${Math.round(spanMin / 1440)} j`;
  }

  if (isPaid && sources === 0) {
    return {
      label: "Payé · 0 playlist",
      tone: "border-amber-400/40 bg-amber-500/15 text-amber-200",
      title:
        "Licence payante active sans playlist remontée (ajoutée sans redémarrer l'app, ou client sans abonnement IPTV).",
      spanLabel,
    };
  }
  if (sources === 0 && opens >= 3 && spanMin <= 20) {
    return {
      label: "Bloqué accueil ?",
      tone: "border-rose-400/40 bg-rose-500/15 text-rose-200",
      title: `${opens} requêtes en ${Math.max(1, spanMin)} min avec 0 source — probable appui répété sur Croix (Actualiser) sur l'écran de bienvenue.`,
      spanLabel,
    };
  }
  if (sources > 0 && spanMin >= 1440) {
    return {
      label: "Actif fidèle",
      tone: "border-emerald-400/35 bg-emerald-500/15 text-emerald-200",
      title: `Utilise une playlist sur ${Math.round(spanMin / 1440)} jours.`,
      spanLabel,
    };
  }
  if (sources === 0 && spanMin >= 1440 && opens >= 2) {
    return {
      label: "Revient sans playlist",
      tone: "border-white/15 bg-white/[0.06] text-[#c5d9e8]",
      title: `A rouvert l'app sur ${Math.round(spanMin / 1440)} jours mais n'a pas encore ajouté de playlist.`,
      spanLabel,
    };
  }
  if (sources === 0 && ageMin <= 120) {
    return {
      label: "Nouveau",
      tone: "border-[#40baff]/35 bg-[#40baff]/10 text-[#9ce2ff]",
      title: "Premier lancement récent (< 2 h).",
      spanLabel,
    };
  }
  return spanLabel
    ? {
        label: "",
        tone: "",
        title: "",
        spanLabel,
      }
    : null;
}

export default function AdminPage() {
  const router = useRouter();
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<AdminTab>("home");
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);
  const [supportUnread, setSupportUnread] = useState(0);
  const [mailUnread, setMailUnread] = useState(0);
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | "unsupported">("unsupported");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const knownOrderKeysRef = useRef<Set<string> | null>(null);
  const prevSupportUnreadRef = useRef<number | null>(null);
  const knownTicketTimestampsRef = useRef<Map<string, string> | null>(null);

  // Close "Plus" dropdown when clicking outside
  useEffect(() => {
    if (!moreMenuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setMoreMenuOpen(false);
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, [moreMenuOpen]);

  // Unlock Web Audio on first user interaction so alert chimes always play reliably
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onFirstGesture = () => {
      unlockOrderAudio();
    };
    window.addEventListener("pointerdown", onFirstGesture, { passive: true });
    window.addEventListener("keydown", onFirstGesture, { passive: true });
    return () => {
      window.removeEventListener("pointerdown", onFirstGesture);
      window.removeEventListener("keydown", onFirstGesture);
    };
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      if ("Notification" in window) {
        setNotifPermission(window.Notification.permission);
      }
      try {
        const savedSound = window.localStorage.getItem("apaz_admin_order_sound_v1");
        if (savedSound === "0") setSoundEnabled(false);
      } catch {
        // ignore
      }
    }
  }, []);

  // Live poll support tickets every 15s (even when tab is in background!) so new messages and follow-up replies chime instantly
  useEffect(() => {
    let active = true;
    const pollTickets = async () => {
      try {
        const res = await fetch("/api/admin/tickets?status=all", { cache: "no-store" });
        if (!res.ok || !active) return;
        const d = await res.json();
        const list: Array<{ id: string; updated_at: string; unread_by_admin?: boolean; subject?: string; ticket_code?: string }> =
          Array.isArray(d?.tickets) ? d.tickets : [];
        if (typeof d?.unread_count === "number") {
          setSupportUnread(d.unread_count);
        }

        const nextMap = new Map<string, string>();
        for (const t of list) {
          nextMap.set(t.id, t.updated_at || "");
        }

        if (knownTicketTimestampsRef.current === null) {
          knownTicketTimestampsRef.current = nextMap;
          return;
        }

        const newlyUpdatedUnread = list.filter((t) => {
          if (!t.unread_by_admin) return false;
          const prevTs = knownTicketTimestampsRef.current!.get(t.id);
          return prevTs === undefined || prevTs !== (t.updated_at || "");
        });
        knownTicketTimestampsRef.current = nextMap;

        if (newlyUpdatedUnread.length > 0) {
          if (soundEnabled) {
            playOrderNotificationChime();
          }
          if (
            typeof window !== "undefined" &&
            "Notification" in window &&
            window.Notification.permission === "granted"
          ) {
            const first = newlyUpdatedUnread[0];
            try {
              const n = new window.Notification(
                `💬 Nouveau message — ${first.ticket_code || "Support"}`,
                {
                  body: first.subject || "Un client vient de vous écrire.",
                  icon: "/apaz-bird.svg",
                  tag: `apaz-ticket-${first.id}`,
                }
              );
              n.onclick = () => {
                window.focus();
                setSelectedSupportTicketId(first.id);
                setTab("support");
                n.close();
              };
            } catch {
              // ignore
            }
          }
        }
      } catch {
        // ignore network hiccups
      }
    };

    const pollMail = () => {
      fetch("/api/admin/mail", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (active && d && typeof d.unreadCount === "number") setMailUnread(d.unreadCount);
        })
        .catch(() => {});
    };

    void pollTickets();
    pollMail();
    const ticketTimer = window.setInterval(pollTickets, 15_000);
    const mailTimer = window.setInterval(pollMail, 60_000);
    return () => {
      active = false;
      window.clearInterval(ticketTimer);
      window.clearInterval(mailTimer);
    };
  }, [soundEnabled]);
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
  const [selectedSupportTicketId, setSelectedSupportTicketId] = useState<string | null>(null);
  const [selectedSupportTicketCode, setSelectedSupportTicketCode] = useState<string | null>(null);
  const [paymentPlatformFilter, setPaymentPlatformFilter] = useState<string>("all");
  const [selectedPaymentIds, setSelectedPaymentIds] = useState<string[]>([]);
  const [showUpdateBroadcastModal, setShowUpdateBroadcastModal] = useState(false);
  const [emailModalTarget, setEmailModalTarget] = useState<CustomerEmailTarget | null>(null);
  const [drawerRefreshKey, setDrawerRefreshKey] = useState(0);
  const [onlyNewDevices, setOnlyNewDevices] = useState(false);
  const [hideReviewBots, setHideReviewBots] = useState(true);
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

  // 2FA (MFA TOTP) modal & status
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

  const overviewInFlightRef = useRef(false);

  const loadOverview = useCallback(async () => {
    if (overviewInFlightRef.current) return;
    overviewInFlightRef.current = true;
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      if (res.status === 401 || res.status === 403) {
        router.push("/login?space=admin");
        return;
      }
      if (res.ok) setData(await res.json());
    } catch {
      // Ignore transient network errors during background polling
    } finally {
      overviewInFlightRef.current = false;
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    loadOverview();
    const id = window.setInterval(() => {
      loadOverview();
    }, 20_000);
    const onVis = () => {
      if (!document.hidden) loadOverview();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [loadOverview]);

  // Detect brand-new VIP orders or fresh Stripe confirmations -> chime + browser notification + tab title
  useEffect(() => {
    if (!data) return;
    const orders = data.vip_orders || [];
    const pendingPaypal = data.pending_payments || [];
    const totalPending = orders.length + pendingPaypal.length;

    // Update browser tab title so pending orders and unread messages are impossible to miss
    if (typeof document !== "undefined") {
      if (totalPending > 0) {
        document.title = `(${totalPending}) 🔔 COMMANDE PASS VIP — ApazPlayer Admin`;
      } else if (supportUnread > 0) {
        document.title = `(${supportUnread}) 💬 NOUVEAU MESSAGE — ApazPlayer Admin`;
      } else {
        document.title = "ApazPlayer Panel — Super-Admin";
      }
    }

    const currentKeys = new Set<string>();
    for (const o of orders) {
      currentKeys.add(`vip:${o.ticket_id}:${o.stripe_paid ? "paid" : "open"}`);
    }
    for (const p of pendingPaypal) {
      currentKeys.add(`pp:${p.id}`);
    }

    if (knownOrderKeysRef.current === null) {
      knownOrderKeysRef.current = currentKeys;
      return;
    }

    const newlyArrivedVip = orders.filter(
      (o) => !knownOrderKeysRef.current!.has(`vip:${o.ticket_id}:${o.stripe_paid ? "paid" : "open"}`)
    );
    const newlyArrivedPaypal = pendingPaypal.filter(
      (p) => !knownOrderKeysRef.current!.has(`pp:${p.id}`)
    );
    knownOrderKeysRef.current = currentKeys;

    if (newlyArrivedVip.length === 0 && newlyArrivedPaypal.length === 0) return;

    if (soundEnabled) {
      playOrderNotificationChime();
    }

    if (
      typeof window !== "undefined" &&
      "Notification" in window &&
      window.Notification.permission === "granted"
    ) {
      const firstVip = newlyArrivedVip[0];
      const title = firstVip
        ? firstVip.stripe_paid
          ? `📦 NOUVELLE COMMANDE PASS VIP — ${firstVip.plan_label || firstVip.ticket_code}`
          : `🔔 Nouvelle commande Pass VIP — ${firstVip.plan_label || firstVip.ticket_code}`
        : `💳 Nouveau paiement PayPal.Me à valider`;
      const body = firstVip
        ? [
            `N° ${firstVip.ticket_code}`,
            firstVip.contact_name || null,
            firstVip.contact_phone || null,
            firstVip.email && firstVip.email !== "client@apazplayer.com" ? firstVip.email : null,
          ]
            .filter(Boolean)
            .join(" · ")
        : `${newlyArrivedPaypal.length} déclaration(s) PayPal.Me en attente dans votre panel.`;
      try {
        const n = new window.Notification(title, {
          body,
          icon: "/apaz-bird.svg",
          tag: firstVip ? `apaz-vip-${firstVip.ticket_id}` : "apaz-paypal-pending",
        });
        n.onclick = () => {
          window.focus();
          n.close();
        };
      } catch {
        // ignore notification errors
      }
    }
  }, [data, soundEnabled, supportUnread]);

  // Keep prevSupportUnreadRef synced without double-chiming (ticket poller handles chimes + follow-up replies)
  useEffect(() => {
    prevSupportUnreadRef.current = supportUnread;
  }, [supportUnread]);

  async function handleEnableNotifications() {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    try {
      const perm = await window.Notification.requestPermission();
      setNotifPermission(perm);
      if (perm === "granted") {
        playOrderNotificationChime();
        new window.Notification("Alertes sonores activées ✓", {
          body: "Vous serez averti instantanément pour chaque commande Pass VIP et chaque nouveau message client.",
          icon: "/apaz-bird.svg",
        });
      }
    } catch {
      // ignore
    }
  }

  function handleToggleSound() {
    setSoundEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("apaz_admin_order_sound_v1", next ? "1" : "0");
      } catch {
        // ignore
      }
      return next;
    });
  }

  async function handleMarkVipOrderActivated(ticketId: string, ticketCode: string) {
    setBanner(null);
    const res = await fetch(`/api/admin/tickets/${ticketId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "resolved" }),
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setBanner({ kind: "err", text: json.error || "Impossible de marquer cette commande comme activée." });
      return;
    }
    setBanner({
      kind: "ok",
      text: ticketCode.startsWith("BON-")
        ? `Commande ${ticketCode} marquée comme expédiée ! Un e-mail de confirmation a été envoyé au client.`
        : `Commande ${ticketCode} marquée comme traitée ! Un e-mail de confirmation a été envoyé au client.`,
    });
    setSupportUnread((prev) => Math.max(0, prev - 1));
    await loadOverview();
  }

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
    const objUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = objUrl;
    a.download = "apazplayer-vouchers.csv";
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(objUrl), 1000);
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

  async function handleSendVipInvite(paymentId: string, customerEmail: string) {
    setBusy(true);
    setBanner(null);
    try {
      const res = await fetch(`/api/admin/payments/${paymentId}/vip-invite`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ kind: "err", text: json.error || "Impossible d'envoyer l'invitation VIP." });
      } else {
        setBanner({
          kind: "ok",
          text: `Invitation VIP (${json.code}) envoyée à ${customerEmail} (langue : ${String(json.locale || "fr").toUpperCase()}).`,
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

  const reviewBotsCount = useMemo(
    () => allDevices.filter((d) => Boolean(d.is_review_bot)).length,
    [allDevices]
  );

  const nonBotDevices = useMemo(
    () => allDevices.filter((d) => !d.is_review_bot),
    [allDevices]
  );

  const unseenDeviceIds = useMemo(() => {
    if (!seenDeviceIds) return new Set<string>();
    const s = new Set<string>();
    for (const d of allDevices) {
      if (d.is_review_bot) continue;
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

    const baseList = hideReviewBots ? nonBotDevices : allDevices;
    for (const d of baseList) {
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

    return { total: baseList.length, withPlaylist, hotProspects, expiringSoon, paid };
  }, [allDevices, nonBotDevices, hideReviewBots]);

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
      if (hideReviewBots && d.is_review_bot && !needle) {
        return false;
      }
      if (onlyNewDevices && !unseenDeviceIds.has(d.id)) {
        return false;
      }
      if (needle) {
        const platLabel = formatPlatformLabel(getDevicePlatformKey(d));
        const haystack =
          `${d.mac_address} ${d.member_code || ""} ${d.contact_name || ""} ${d.contact_email || ""} ${d.contact_phone || ""} ${d.platform} ${platLabel} ${d.app_version || ""} ${d.country_code || ""} ${d.city || ""} ${d.last_ip || ""} ${d.review_bot_vendor || ""} ${d.device_model || ""} ${d.note || ""} ${d.effective_status}`.toLowerCase();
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
        if (activityFilter === "engaged" && (d.handshake_count || 1) < 2) return false;
        if (activityFilter === "vip_visited" && (d.vip_login_count || 0) <= 0) return false;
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
    hideReviewBots,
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
  const pendingVipOrdersCount = (data.vip_orders || []).filter(
    (o) => o.status !== "resolved" && o.status !== "cancelled"
  ).length;
  const pendingPaymentsBadge =
    (data.pending_payments?.length || 0) > 0
      ? data.pending_payments?.length || 0
      : unseenPaymentIds.size;

  const secondaryTabs: Array<{
    id: AdminTab;
    label: string;
    icon: typeof Mail;
    badge?: number;
  }> = [
    { id: "mail", label: "Boîte Mail", icon: Mail, badge: mailUnread },
    { id: "vip", label: "Accès VIP", icon: KeyRound },
    { id: "resellers", label: "Revendeurs & Crédits", icon: Users },
    { id: "vouchers", label: "Codes Vouchers", icon: Ticket },
    { id: "pricing", label: "Tarifs & Multi-Apps", icon: Settings },
    { id: "audit", label: "Journal d'Audit", icon: Shield },
  ];
  const activeSecondaryTab = secondaryTabs.find((t) => t.id === tab) || null;

  return (
    <div className="min-h-screen overflow-x-clip">
      <BrandHeader
        userLabel={`Super-Admin · ${data.profile.display_name}`}
        showAdminNav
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
      />

      <main className="mx-auto max-w-7xl space-y-5 px-3 pb-24 pt-5 sm:space-y-6 sm:px-6 sm:pt-7">
        {/* Apple-style Segmented Top Navigation (identical spirit to VIP Member Hub) */}
        <div ref={moreMenuRef} className="relative z-30 space-y-2.5">
          <div className="flex w-full flex-wrap items-center gap-1 rounded-[22px] border border-white/[0.08] bg-white/[0.03] p-1.5 backdrop-blur-2xl sm:inline-flex sm:w-auto sm:rounded-full">
            {[
              { id: "home" as AdminTab, label: "Accueil", icon: Home, badge: pendingVipOrdersCount, badgeTone: "amber" as const },
              { id: "support" as AdminTab, label: "Messagerie", icon: MessageSquare, badge: supportUnread, badgeTone: "amber" as const },
              { id: "devices" as AdminTab, label: "Appareils", icon: Tv, badge: unseenDeviceIds.size, badgeTone: "cyan" as const },
              {
                id: "payments" as AdminTab,
                label: "Paiements",
                icon: CreditCard,
                badge: pendingPaymentsBadge,
                badgeTone: (data.pending_payments?.length || 0) > 0 ? ("amber" as const) : ("cyan" as const),
              },
            ].map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === "devices" && unseenDeviceIds.size > 0) {
                      markAllDevicesSeen();
                    }
                    setTab(item.id);
                    setMoreMenuOpen(false);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition sm:gap-2 sm:px-4 sm:py-2 sm:text-[13px] ${
                    active
                      ? "bg-white/[0.14] text-white shadow-sm"
                      : "text-[#8e9bb5] hover:bg-white/[0.05] hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                  <span>{item.label}</span>
                  {item.badge > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none text-[#02101f] ${
                        item.badgeTone === "amber" ? "bg-amber-300" : "bg-[#7dede5]"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}

            {/* Secondary tools trigger ("Plus") */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setMoreMenuOpen((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition sm:px-4 sm:py-2 sm:text-[13px] ${
                  activeSecondaryTab || moreMenuOpen
                    ? "bg-white/[0.14] text-white shadow-sm"
                    : "text-[#8e9bb5] hover:bg-white/[0.05] hover:text-white"
                }`}
              >
                {activeSecondaryTab ? (
                  <>
                    <activeSecondaryTab.icon className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                    <span>{activeSecondaryTab.label}</span>
                  </>
                ) : (
                  <>
                    <MoreHorizontal className="h-4 w-4 shrink-0" />
                    <span>Plus</span>
                  </>
                )}
                {mailUnread > 0 && tab !== "mail" && (
                  <span className="rounded-full bg-[#7dede5] px-1.5 py-0.5 text-[10px] font-bold leading-none text-[#02101f]">
                    {mailUnread}
                  </span>
                )}
                <ChevronDown
                  className={`h-3.5 w-3.5 shrink-0 transition-transform ${moreMenuOpen ? "rotate-180" : ""}`}
                />
              </button>

              {/* Desktop floating dropdown */}
              {moreMenuOpen && (
                <div className="absolute right-0 z-50 mt-2 hidden w-56 rounded-2xl border border-white/[0.12] bg-[#0a0f1d]/95 p-1.5 shadow-[0_24px_60px_-12px_rgba(0,0,0,0.85)] backdrop-blur-2xl sm:block">
                  {secondaryTabs.map((item) => {
                    const Icon = item.icon;
                    const active = tab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setTab(item.id);
                          setMoreMenuOpen(false);
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-medium transition ${
                          active
                            ? "bg-white/[0.12] text-white"
                            : "text-[#b6c5dc] hover:bg-white/[0.06] hover:text-white"
                        }`}
                      >
                        <span className="inline-flex items-center gap-2.5">
                          <Icon className="h-4 w-4 text-[#8e9bb5]" />
                          {item.label}
                        </span>
                        {item.badge && item.badge > 0 ? (
                          <span className="rounded-full bg-[#7dede5] px-1.5 py-0.5 text-[10px] font-bold leading-none text-[#02101f]">
                            {item.badge}
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Mobile full-width Apple-style 2-column grid menu (never clipped off-screen!) */}
          {moreMenuOpen && (
            <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-white/[0.12] bg-[#0a0f1d]/95 p-2 shadow-[0_20px_50px_-12px_rgba(0,0,0,0.85)] backdrop-blur-2xl sm:hidden">
              {secondaryTabs.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setTab(item.id);
                      setMoreMenuOpen(false);
                    }}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition ${
                      active
                        ? "border-white/20 bg-white/[0.12] text-white"
                        : "border-white/[0.05] bg-white/[0.025] text-[#c5d9e8] active:bg-white/[0.08]"
                    }`}
                  >
                    <span className="inline-flex min-w-0 items-center gap-2">
                      <Icon className="h-4 w-4 shrink-0 text-[#7dede5]" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge && item.badge > 0 ? (
                      <span className="shrink-0 rounded-full bg-[#7dede5] px-1.5 py-0.5 text-[10px] font-bold leading-none text-[#02101f]">
                        {item.badge}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Action feedback banner */}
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

        {/* VIP-style live alert banners (crisp amber/cyan pill with white CTA button) */}
        {supportUnread > 0 && tab !== "support" && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300/25 bg-amber-400/[0.07] px-5 py-3.5 backdrop-blur-xl">
            <div className="flex items-center gap-3 text-sm font-medium text-amber-100">
              <MessageSquare className="h-4 w-4 shrink-0 text-amber-300" />
              <span>
                {supportUnread === 1
                  ? "Un client vous a envoyé un message dans votre messagerie !"
                  : `${supportUnread} messages clients en attente dans votre messagerie !`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setTab("support")}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-black transition hover:bg-white/90"
            >
              Lire les messages
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {pendingVipOrdersCount > 0 && tab !== "home" && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#7dede5]/25 bg-[#7dede5]/[0.07] px-5 py-3.5 backdrop-blur-xl">
            <div className="flex items-center gap-3 text-sm font-medium text-[#d7fbff]">
              <CreditCard className="h-4 w-4 shrink-0 text-[#7dede5]" />
              <span>
                {pendingVipOrdersCount === 1
                  ? "1 commande Pass VIP en attente d'activation !"
                  : `${pendingVipOrdersCount} commandes Pass VIP en attente d'activation !`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setTab("home")}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-black transition hover:bg-white/90"
            >
              Voir la commande
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {mailUnread > 0 && tab !== "mail" && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.12] bg-white/[0.04] px-5 py-3.5 backdrop-blur-xl">
            <div className="flex items-center gap-3 text-sm font-medium text-white/90">
              <Mail className="h-4 w-4 shrink-0 text-[#7dede5]" />
              <span>
                {mailUnread === 1
                  ? "1 nouvel e-mail non lu dans votre boîte mail."
                  : `${mailUnread} nouveaux e-mails non lus dans votre boîte mail.`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setTab("mail")}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-black transition hover:bg-white/90"
            >
              Ouvrir la boîte mail
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* TAB: HOME (Apple-style Executive Overview) */}
        {tab === "home" && (
          <div className="space-y-6">
            {/* #1 PRIORITY: LIVE PASS VIP ORDERS */}
            <AdminVipOrdersAlert
              orders={data.vip_orders || []}
              pendingPaypalCount={data.pending_payments?.length || 0}
              notifPermission={notifPermission}
              soundEnabled={soundEnabled}
              onEnableNotifications={handleEnableNotifications}
              onToggleSound={handleToggleSound}
              onOpenDevice={(deviceId) => setSelectedDeviceId(deviceId)}
              onOpenSupport={(ticketId) => {
                if (ticketId) setSelectedSupportTicketId(ticketId);
                setTab("support");
              }}
              onOpenPayments={() => setTab("payments")}
              onMarkActivated={handleMarkVipOrderActivated}
              onCaptureStripe={async (paymentId, ticketCode) => {
                const res = await fetch(`/api/admin/payments/${paymentId}/capture`, {
                  method: "POST",
                });
                const json = await res.json().catch(() => ({}));
                if (!res.ok) {
                  setBanner({ kind: "err", text: json.error || "Impossible d'encaisser Stripe." });
                  return;
                }
                setBanner({
                  kind: "ok",
                  text: `Paiement Stripe validé et encaissé pour la commande ${ticketCode} !`,
                });
                await loadOverview();
              }}
              onCancelStripeAuth={async (paymentId, ticketCode) => {
                const res = await fetch(`/api/admin/payments/${paymentId}/cancel-auth`, {
                  method: "POST",
                });
                const json = await res.json().catch(() => ({}));
                if (!res.ok) {
                  setBanner({ kind: "err", text: json.error || "Impossible d'annuler l'empreinte Stripe." });
                  return;
                }
                setBanner({
                  kind: "ok",
                  text: `Empreinte Stripe annulée pour ${ticketCode} (client non débité).`,
                });
                await loadOverview();
              }}
            />

            {/* Executive KPI Grid */}
            <section className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-3xl border border-white/[0.12] bg-white/[0.035] p-5 backdrop-blur-2xl">
                <div className="flex items-center justify-between text-xs font-medium text-[#8e9bb5]">
                  <span>Revenus totaux</span>
                  <TrendingUp className="h-4 w-4 text-[#7dede5]" />
                </div>
                <div className="mt-2.5 text-3xl font-semibold tracking-tight text-white">
                  {formatPrice(kpis.total_revenue_cents)}
                </div>
                <div className="mt-1 text-[11px] text-[#6e7e99]">
                  B2C {formatPrice(kpis.b2c_revenue_cents)} · B2B {formatPrice(kpis.b2b_revenue_cents)}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (unseenDeviceIds.size > 0) markAllDevicesSeen();
                  setTab("devices");
                }}
                className="rounded-3xl border border-white/[0.08] bg-white/[0.025] p-5 text-left backdrop-blur-xl transition hover:border-white/[0.16] hover:bg-white/[0.04]"
              >
                <div className="flex items-center justify-between text-xs font-medium text-[#8e9bb5]">
                  <span>Appareils enregistrés</span>
                  <Tv className="h-4 w-4 text-[#8e9bb5]" />
                </div>
                <div className="mt-2.5 text-3xl font-semibold tracking-tight text-white">
                  {kpis.total_devices}
                </div>
                <div className="mt-1 text-[11px] text-[#6e7e99]">
                  {kpis.trial_devices} essai · {kpis.active_1y + kpis.active_lifetime} payants · {kpis.expired_devices} expirés
                </div>
              </button>

              <div className="rounded-3xl border border-white/[0.08] bg-white/[0.025] p-5 backdrop-blur-xl">
                <div className="flex items-center justify-between text-xs font-medium text-[#8e9bb5]">
                  <span>Conversion Essai → Payant</span>
                  <Activity className="h-4 w-4 text-emerald-400" />
                </div>
                <div className="mt-2.5 text-3xl font-semibold tracking-tight text-white">
                  {kpis.conversion_rate}%
                </div>
                <div className="mt-1 text-[11px] text-[#6e7e99]">
                  {kpis.active_lifetime} À vie · {kpis.active_1y} 1 An
                </div>
              </div>

              <button
                type="button"
                onClick={() => setTab("resellers")}
                className="rounded-3xl border border-white/[0.08] bg-white/[0.025] p-5 text-left backdrop-blur-xl transition hover:border-white/[0.16] hover:bg-white/[0.04]"
              >
                <div className="flex items-center justify-between text-xs font-medium text-[#8e9bb5]">
                  <span>Réseau Revendeurs</span>
                  <Coins className="h-4 w-4 text-[#8e9bb5]" />
                </div>
                <div className="mt-2.5 text-3xl font-semibold tracking-tight text-white">
                  {kpis.credits_in_circulation}{" "}
                  <span className="text-sm font-normal text-[#6e7e99]">crédits</span>
                </div>
                <div className="mt-1 text-[11px] text-[#6e7e99]">
                  {kpis.resellers_count} revendeur(s) / sous-revendeur(s)
                </div>
              </button>
            </section>

            {/* Daily Brief / Actualité du jour */}
            <AdminDailyBrief
              devices={nonBotDevices}
              payments={allPayments}
              vipLogins={data.vip_logins || []}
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
                if (action.type === "tab_vip") {
                  setTab("vip");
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
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#6e7e99]">
                <span className="font-medium text-[#8e9bb5]">Plateformes :</span>
                {Object.entries(kpis.by_platform)
                  .sort((a, b) => b[1] - a[1])
                  .map(([plat, count]) => (
                    <button
                      key={plat}
                      type="button"
                      onClick={() => {
                        setTab("devices");
                        setPlatformFilter(plat);
                      }}
                      className="rounded-full border border-white/[0.08] bg-white/[0.03] px-3 py-1 text-[#c5d9e8] transition hover:border-white/15 hover:bg-white/[0.07]"
                    >
                      {formatPlatformLabel(plat)} : <strong className="font-semibold text-white">{count}</strong>
                    </button>
                  ))}
              </div>
            )}
          </div>
        )}

        {/* TAB: SUPPORT */}
        {tab === "support" && (
          <AdminSupportTab
            onUnreadChange={setSupportUnread}
            initialTicketId={selectedSupportTicketId}
            initialTicketCode={selectedSupportTicketCode}
            onInitialTicketHandled={() => {
              setSelectedSupportTicketId(null);
              setSelectedSupportTicketCode(null);
            }}
            onOpenDeviceByMac={(mac) => {
              const norm = mac.trim().toUpperCase();
              const found = allDevices.find(
                (item) => (item.mac_address || "").toUpperCase() === norm
              );
              if (found) {
                setSelectedDeviceId(found.id);
              } else {
                setQ(norm);
                setTab("devices");
              }
            }}
          />
        )}

        {/* TAB: MAIL */}
        {tab === "mail" && (
          <AdminMailTab
            onUnreadChange={setMailUnread}
            onOpenDeviceByMac={(mac) => {
              const norm = mac.trim().toUpperCase();
              const found = allDevices.find(
                (item) => (item.mac_address || "").toUpperCase() === norm
              );
              if (found) {
                setSelectedDeviceId(found.id);
              } else {
                setQ(norm);
                setTab("devices");
              }
            }}
            onOpenTicketByCode={(ticketCode) => {
              setSelectedSupportTicketCode(ticketCode);
              setTab("support");
            }}
          />
        )}

        {/* TAB: VIP ACCESS CODES */}
        {tab === "vip" && (
          <div className="space-y-5">
            <AdminVipBonusPanel onSelectDevice={(deviceId) => setSelectedDeviceId(deviceId)} />
            <AdminVipReviewsPanel onSelectDevice={(deviceId) => setSelectedDeviceId(deviceId)} />
            <AdminVipCodesTab onSelectDevice={(deviceId) => setSelectedDeviceId(deviceId)} />
          </div>
        )}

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
                    <option value="vip_visited">Ont ouvert /vip (Espace membre)</option>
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
                  {reviewBotsCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setHideReviewBots((v) => !v)}
                      title={
                        hideReviewBots
                          ? "Les passages détectés des stores (Google, Amazon, Apple, Samsung, LG) sont masqués des stats et de la liste. Cliquez pour les afficher."
                          : "Les passages des stores sont actuellement affichés. Cliquez pour les masquer."
                      }
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                        hideReviewBots
                          ? "border-violet-400/25 bg-violet-500/10 text-violet-200 hover:bg-violet-500/20"
                          : "border-violet-400/60 bg-violet-500/25 text-white"
                      }`}
                    >
                      <span>🤖</span>
                      <span>
                        {hideReviewBots
                          ? `Bots stores masqués (${reviewBotsCount})`
                          : `Bots stores visibles (${reviewBotsCount})`}
                      </span>
                    </button>
                  )}
                  <span>
                    <strong className="text-white">{filteredDevices.length}</strong> /{" "}
                    {hideReviewBots ? nonBotDevices.length : allDevices.length} appareil
                    {(hideReviewBots ? nonBotDevices.length : allDevices.length) > 1 ? "s" : ""}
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
                          {d.member_code && (
                            <span
                              title="Code Membre de cet appareil"
                              className="rounded border border-amber-400/25 bg-amber-400/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-200"
                            >
                              {d.member_code}
                            </span>
                          )}
                          {(d.vip_login_count || 0) > 0 && (
                            <span
                              title={`Connecté à l'espace membre ${d.vip_login_count} fois${d.vip_last_login_at ? ` — dernier accès : ${formatRelativeSeen(d.vip_last_login_at)}` : ""}`}
                              className="rounded border border-[#7dede5]/35 bg-[#7dede5]/12 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#7dede5]"
                            >
                              VIP ×{d.vip_login_count}
                            </span>
                          )}
                          {unseenDeviceIds.has(d.id) && (
                            <span className="rounded-full bg-[#7dede5]/15 px-1.5 py-0.2 text-[9px] font-extrabold uppercase tracking-wider text-[#7dede5]">
                              Nouveau
                            </span>
                          )}
                          {d.is_review_bot && (
                            <span
                              title={d.review_bot_reason || "Passage détecté d'un store (review / datacenter)"}
                              className="inline-flex items-center gap-1 rounded border border-violet-400/35 bg-violet-500/15 px-1.5 py-0.5 text-[10px] font-bold text-violet-200"
                            >
                              🤖 Review {d.review_bot_vendor || "Store"}
                            </span>
                          )}
                        </div>
                        {(d.contact_name || d.contact_email || d.contact_phone) && (
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 pl-4 text-[11px]">
                            {d.contact_name && (
                              <span className="inline-flex items-center gap-1 font-medium text-[#e4eef8]">
                                <User className="h-3 w-3 text-[#7dede5]/80" />
                                {d.contact_name}
                              </span>
                            )}
                            {d.contact_email && (
                              <span className="inline-flex items-center gap-1 text-[#9fb0cc]">
                                <Mail className="h-3 w-3 text-[#6e7e99]" />
                                {d.contact_email}
                              </span>
                            )}
                            {d.contact_phone && (
                              <span className="inline-flex items-center gap-1 font-mono text-[10.5px] text-[#9fb0cc]">
                                <Phone className="h-3 w-3 text-[#6e7e99]" />
                                {d.contact_phone}
                              </span>
                            )}
                          </div>
                        )}
                        {d.note && (
                          <div className="mt-1 pl-4 text-[11px] italic text-[#8e9bb5]/90">
                            {d.note}
                          </div>
                        )}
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
                          const diag = getDeviceBehaviorDiagnostic(d);
                          return (
                            <>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[#c5d9e8]">{formatRelativeSeen(d.last_seen_at)}</span>
                                {diag?.label && (
                                  <span
                                    title={diag.title}
                                    className={`rounded-full border px-1.5 py-0.5 text-[9px] font-bold tracking-tight ${diag.tone}`}
                                  >
                                    {diag.label}
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 text-[11px] text-[#8e9bb5]" title={src.title}>
                                ×{d.handshake_count || 1} ouv.
                                {diag?.spanLabel ? ` (${diag.spanLabel})` : ""} ·{" "}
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
                            disabled={busy}
                            onClick={() =>
                              runDeviceAction(
                                { action: "activate_1y", mac_address: d.mac_address, app_id: d.app_id },
                                `${d.mac_address} activé 1 An`
                              )
                            }
                            className="rounded-lg bg-emerald-500/15 px-2 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25 disabled:opacity-50"
                          >
                            +1 An
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              runDeviceAction(
                                { action: "activate_lifetime", mac_address: d.mac_address, app_id: d.app_id },
                                `${d.mac_address} activé À vie`
                              )
                            }
                            className="rounded-lg bg-[#7dede5]/15 px-2 py-1 text-[11px] font-semibold text-[#7dede5] hover:bg-[#7dede5]/25 disabled:opacity-50"
                          >
                            À Vie
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              runDeviceAction(
                                { action: "extend_trial", device_id: d.id, extra_days: 30 },
                                `Essai prolongé de 30 jours`
                              )
                            }
                            className="rounded-lg bg-sky-500/15 px-2 py-1 text-[11px] font-semibold text-sky-300 hover:bg-sky-500/25 disabled:opacity-50"
                          >
                            +30j essai
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              const isBanned = d.effective_status === "banned";
                              const msg = isBanned
                                ? `Débannir l'appareil ${d.mac_address} ?`
                                : `Bannir définitivement l'appareil ${d.mac_address} ?`;
                              if (!window.confirm(msg)) return;
                              runDeviceAction(
                                {
                                  action: isBanned ? "unban" : "ban",
                                  device_id: d.id,
                                },
                                isBanned ? "Appareil débanni" : "Appareil banni"
                              );
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-500/15 px-2 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/25 disabled:opacity-50"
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
                    const portalPl = p.device_playlists_count ?? 0;
                    const localPl = p.device_local_sources_count ?? 0;
                    const totalPl = portalPl + localPl;
                    const hasDevice = Boolean(p.device_id);
                    return (
                    <tr
                      key={p.id}
                      onClick={() => {
                        if (p.device_id) setSelectedDeviceId(p.device_id);
                      }}
                      className={`transition hover:bg-white/[0.04] ${
                        hasDevice ? "cursor-pointer" : ""
                      } ${isChecked ? "bg-[#40baff]/[0.06]" : ""} ${
                        hasDevice && selectedDeviceId === p.device_id ? "bg-[#40baff]/[0.09]" : ""
                      }`}
                    >
                      <td className="py-3 pr-2" onClick={(e) => e.stopPropagation()}>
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
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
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
                            {hasDevice && (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  title={
                                    totalPl > 0
                                      ? `${portalPl} portail · ${localPl} local (${p.device_local_xtream_count ?? 0} Xtream, ${p.device_local_m3u_count ?? 0} M3U)`
                                      : "Aucune playlist ajoutée sur le portail ni en local"
                                  }
                                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                    totalPl > 0
                                      ? "bg-emerald-500/15 text-emerald-300"
                                      : "bg-amber-400/12 text-amber-200"
                                  }`}
                                >
                                  <ListVideo className="h-2.5 w-2.5" />
                                  {totalPl > 0
                                    ? `${totalPl} playlist${totalPl > 1 ? "s" : ""}`
                                    : "Aucune playlist"}
                                </span>
                                {p.device_handshake_count ? (
                                  <span className="text-[10px] text-[#8e9bb5]">
                                    ×{p.device_handshake_count} ouv.
                                  </span>
                                ) : null}
                              </div>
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
                      <td className="py-3 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {hasDevice && (
                            <button
                              type="button"
                              onClick={() => setSelectedDeviceId(p.device_id!)}
                              title="Ouvrir la fiche client & appareil (playlists, activité, suivi)"
                              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:border-[#7dede5]/40 hover:bg-[#7dede5]/10 hover:text-[#7dede5]"
                            >
                              <User className="h-3 w-3" />
                              Profil
                            </button>
                          )}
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
                            <>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleSendWelcomeEmail(p.id, p.customer_email!)}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#7dede5]/30 bg-[#7dede5]/10 px-2.5 py-1 text-[11px] font-semibold text-[#7dede5] transition hover:bg-[#7dede5]/20 disabled:opacity-40"
                              >
                                <Mail className="h-3 w-3" />
                                Bienvenue
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleSendVipInvite(p.id, p.customer_email!)}
                                title="Générer un code VIP personnel et envoyer l'invitation /vip par e-mail"
                                className="inline-flex items-center gap-1 rounded-lg border border-amber-400/35 bg-amber-400/12 px-2.5 py-1 text-[11px] font-semibold text-amber-200 transition hover:bg-amber-400/22 disabled:opacity-40"
                              >
                                <KeyRound className="h-3 w-3" />
                                Offre VIP
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  setEmailModalTarget({
                                    paymentId: p.id,
                                    customerEmail: p.customer_email!,
                                    macAddress: p.mac_address,
                                    countryCode: p.device_country_code,
                                    platform: p.device_platform,
                                    hasZeroPlaylists: hasDevice && totalPl === 0,
                                  })
                                }
                                title="Envoyer un message personnalisé ou proposer de l'aide par e-mail"
                                className="inline-flex items-center gap-1 rounded-lg border border-[#40baff]/35 bg-[#40baff]/12 px-2.5 py-1 text-[11px] font-semibold text-[#9ce2ff] transition hover:bg-[#40baff]/22 disabled:opacity-40"
                              >
                                <Send className="h-3 w-3" />
                                Message
                              </button>
                            </>
                          ) : (
                            !hasDevice && !unseenPaymentIds.has(p.id) && <span className="text-[#8e9bb5]">—</span>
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
                    {data.resellers
                      .filter((r) => r.role !== "super_admin")
                      .map((r) => (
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
                          disabled={busy}
                          onClick={async () => {
                            const actionLabel = r.is_suspended ? "Réactiver" : "Suspendre";
                            if (!window.confirm(`${actionLabel} le compte revendeur « ${r.display_name} » ?`)) {
                              return;
                            }
                            setBusy(true);
                            try {
                              const res = await fetch("/api/admin/resellers", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  action: "toggle_suspend",
                                  reseller_id: r.id,
                                  is_suspended: !r.is_suspended,
                                }),
                              });
                              if (!res.ok) {
                                const err = await res.json().catch(() => ({}));
                                setBanner({ kind: "err", text: err.error || "Échec de l'opération." });
                              } else {
                                setBanner({
                                  kind: "ok",
                                  text: r.is_suspended
                                    ? `Compte ${r.display_name} réactivé.`
                                    : `Compte ${r.display_name} suspendu.`,
                                });
                                await loadOverview();
                              }
                            } catch {
                              setBanner({ kind: "err", text: "Erreur réseau." });
                            } finally {
                              setBusy(false);
                            }
                          }}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold disabled:opacity-50 ${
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
        deviceId={selectedDeviceId}
        initialDevice={selectedDevice}
        busy={busy}
        refreshKey={drawerRefreshKey}
        onClose={() => setSelectedDeviceId(null)}
        onDeviceUpdated={loadOverview}
        onRunDeviceAction={runDeviceAction}
        onSendWelcomeEmail={handleSendWelcomeEmail}
        onSendVipInvite={handleSendVipInvite}
        onOpenCustomEmail={setEmailModalTarget}
      />

      <AdminCustomerEmailModal
        target={emailModalTarget}
        onClose={() => setEmailModalTarget(null)}
        onSent={(summaryText) => {
          setBanner({ kind: "ok", text: summaryText });
          setDrawerRefreshKey((k) => k + 1);
        }}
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

"use client";

import { useCallback, useEffect, useState } from "react";
import { stripContactFromNote } from "@/lib/device-contact";
import { formatVipPassShort, type VipPassInfo, type VipPassPlan } from "@/lib/vip-pass";
import { CountryFlag } from "@/components/CountryFlag";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Ban,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Compass,
  Copy,
  CreditCard,
  ExternalLink,
  Film,
  Gift,
  KeyRound,
  ListVideo,
  Loader2,
  Lock,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Plus,
  Save,
  Send,
  Sparkles,
  Trash2,
  Tv,
  X,
} from "lucide-react";
import { formatDateFr, StatusBadge } from "@/components/StatusBadge";
import type { CustomerEmailTarget } from "@/components/AdminCustomerEmailModal";

export interface DrawerDevice {
  id: string;
  app_id: string;
  mac_address: string;
  member_code?: string | null;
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
  trial_ends_at: string;
  license_activated_at?: string | null;
  license_expires_at: string | null;
  note: string;
  last_seen_at: string;
  created_at?: string;
  vip_pass_plan?: VipPassPlan | null;
  vip_pass_label?: string | null;
  vip_pass_expires_at?: string | null;
  vip_pass_source?: "manual" | "stripe" | "boutique" | null;
}

interface PortalPlaylistItem {
  id: string;
  name: string;
  type: "m3u" | "xtream";
  host_preview: string;
  is_locked_by_reseller: boolean;
  created_at: string;
}

type PlaylistCredentials =
  | { type: "m3u"; url: string }
  | { type: "xtream"; server: string; username: string; password: string };

interface ProfilePaymentItem {
  id: string;
  provider: string;
  kind: string;
  amount_cents: number;
  currency: string;
  status: string;
  credits_amount: number;
  customer_email: string | null;
  metadata?: Record<string, unknown> | null;
  created_at: string;
  completed_at: string | null;
}

interface ProfileTicketItem {
  id: string;
  ticket_code: string;
  subject: string;
  category: string;
  status: string;
  unread_by_admin: boolean;
  updated_at: string;
}

interface ProfileComms {
  welcome_sent_at: string | null;
  vip_invite_sent_at: string | null;
  custom_email_sent_at?: string | null;
  vip_pass_offer_sent_at?: string | null;
}

interface ProfileVipActivity {
  login_count: number;
  last_login_at: string | null;
}

interface ActivityHistoryItem {
  id: string;
  live_state: "idle" | "browsing" | "playing_live" | "playing_vod" | "playing_series";
  source_type: "xtream" | "m3u" | "portal" | null;
  playlist_name: string | null;
  started_at: string;
  ended_at: string;
}

interface ProfileActivitySummary {
  live_state: "idle" | "browsing" | "playing_live" | "playing_vod" | "playing_series" | null;
  last_heartbeat_at: string | null;
  active_source_type: "xtream" | "m3u" | "portal" | null;
  active_playlist_name: string | null;
  last_browsing_at: string | null;
  last_live_at: string | null;
  last_vod_at: string | null;
  last_series_at: string | null;
  last_playback_at: string | null;
  last_playback_source_type: "xtream" | "m3u" | "portal" | null;
  latest_playlist_at: string | null;
  has_playback_after_playlist: boolean;
  has_browsing_after_playlist: boolean;
  history: ActivityHistoryItem[];
  migration_ready: boolean;
}

function formatDurationCompact(startedAt: string, endedAt: string): string {
  const s = Date.parse(startedAt);
  const e = Date.parse(endedAt);
  if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) return "< 1 min";
  const sec = Math.round((e - s) / 1000);
  if (sec < 60) return `${sec} s`;
  const min = Math.round(sec / 60);
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const rem = min % 60;
  return rem > 0 ? `${h} h ${rem}` : `${h} h`;
}

function formatSourceShort(src: "xtream" | "m3u" | "portal" | null | undefined): string | null {
  if (src === "xtream") return "Xtream";
  if (src === "m3u") return "M3U";
  if (src === "portal") return "Portail";
  return null;
}

function getActivityStateMeta(
  state: ActivityHistoryItem["live_state"],
  isPs5: boolean
): { label: string; dot: string; badge: string } {
  if (state === "playing_live") {
    return {
      label: "TV en direct",
      dot: "bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.7)]",
      badge: "text-emerald-200",
    };
  }
  if (state === "playing_vod") {
    return {
      label: isPs5 ? "Film / Série" : "Film",
      dot: "bg-cyan-400 shadow-[0_0_6px_rgba(34,211,238,0.65)]",
      badge: "text-cyan-200",
    };
  }
  if (state === "playing_series") {
    return {
      label: "Série",
      dot: "bg-violet-400 shadow-[0_0_6px_rgba(167,139,250,0.65)]",
      badge: "text-violet-200",
    };
  }
  if (state === "browsing") {
    return {
      label: "Navigation",
      dot: "bg-amber-300/90",
      badge: "text-amber-100",
    };
  }
  return {
    label: "Veille",
    dot: "bg-white/30",
    badge: "text-white/60",
  };
}

interface RelatedDeviceItem {
  id: string;
  mac_address: string;
  member_code: string | null;
  platform: string;
  app_version: string;
  effective_status: string;
  playlists_count: number;
  local_sources_count: number;
  contact_email: string | null;
  last_seen_at: string;
  match_reasons: string[];
}

interface ProfileVipBonus {
  id: string;
  mac_address: string;
  member_code: string;
  contact_name: string;
  contact_email: string;
  contact_phone: string | null;
  lang: string;
  status: "pending" | "active" | "expired";
  duration_hours: number;
  claimed_at: string;
  activated_at: string | null;
  ends_at: string | null;
}

interface AdminDeviceDrawerProps {
  deviceId: string | null;
  initialDevice?: DrawerDevice | null;
  busy: boolean;
  refreshKey?: number;
  onClose: () => void;
  onDeviceUpdated: () => Promise<void> | void;
  onRunDeviceAction: (payload: Record<string, unknown>, okMsg: string) => Promise<void>;
  onSendWelcomeEmail?: (paymentId: string, email: string) => Promise<void> | void;
  onSendVipInvite?: (paymentId: string, email: string) => Promise<void> | void;
  onOpenCustomEmail?: (target: CustomerEmailTarget) => void;
  onOpenSupportTicket?: (ticketId: string, ticketCode?: string) => void;
}

const VIP_PASS_OPTIONS: Array<{ value: VipPassPlan | "none"; label: string }> = [
  { value: "none", label: "Off" },
  { value: "48h", label: "48 h" },
  { value: "1m", label: "1 mois" },
  { value: "3m", label: "3 mois" },
  { value: "6m", label: "6 mois" },
  { value: "12m", label: "12 mois" },
];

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

function formatDateTimeFr(iso: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "—";
  return d.toLocaleString("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getSeenTone(iso: string | null): "online" | "recent" | "stale" | "none" {
  if (!iso) return "none";
  const diffMin = (Date.now() - Date.parse(iso)) / 60_000;
  if (!Number.isFinite(diffMin)) return "none";
  if (diffMin < 30) return "online";
  if (diffMin < 60 * 24 * 3) return "recent";
  return "stale";
}

function formatMoney(cents: number, currency: string): string {
  const val = (cents / 100).toFixed(2).replace(".", ",");
  if (currency.toUpperCase() === "EUR") return `${val} €`;
  if (currency.toUpperCase() === "USD") return `${val} $`;
  return `${val} ${currency.toUpperCase()}`;
}

export function AdminDeviceDrawer({
  deviceId,
  initialDevice = null,
  busy,
  refreshKey = 0,
  onClose,
  onDeviceUpdated,
  onRunDeviceAction,
  onSendWelcomeEmail,
  onSendVipInvite,
  onOpenCustomEmail,
  onOpenSupportTicket,
}: AdminDeviceDrawerProps) {
  const [loadedDevice, setLoadedDevice] = useState<DrawerDevice | null>(null);
  const [vipPass, setVipPass] = useState<VipPassInfo | null>(null);
  const [vipPassBusy, setVipPassBusy] = useState(false);
  const [customerEmail, setCustomerEmail] = useState<string | null>(null);
  const [memberContact, setMemberContact] = useState<{
    email: string | null;
    name: string | null;
    phone: string | null;
  }>({ email: null, name: null, phone: null });
  const [playlists, setPlaylists] = useState<PortalPlaylistItem[]>([]);
  const [expandedPlaylistId, setExpandedPlaylistId] = useState<string | null>(null);
  const [playlistCreds, setPlaylistCreds] = useState<Record<string, PlaylistCredentials>>({});
  const [loadingPlaylistId, setLoadingPlaylistId] = useState<string | null>(null);
  const [playlistCredError, setPlaylistCredError] = useState<Record<string, string>>({});
  const [copiedCredKey, setCopiedCredKey] = useState<string | null>(null);
  const [payments, setPayments] = useState<ProfilePaymentItem[]>([]);
  const [tickets, setTickets] = useState<ProfileTicketItem[]>([]);
  const [relatedDevices, setRelatedDevices] = useState<RelatedDeviceItem[]>([]);
  const [linkingPeerId, setLinkingPeerId] = useState<string | null>(null);
  const [transferringPeerId, setTransferringPeerId] = useState<string | null>(null);
  const [linkSyncNotice, setLinkSyncNotice] = useState<{
    tone: "ok" | "err";
    text: string;
  } | null>(null);
  const [comms, setComms] = useState<ProfileComms>({
    welcome_sent_at: null,
    vip_invite_sent_at: null,
  });
  const [vipActivity, setVipActivity] = useState<ProfileVipActivity>({
    login_count: 0,
    last_login_at: null,
  });
  const [activitySummary, setActivitySummary] = useState<ProfileActivitySummary | null>(null);
  const [showAllActivityHistory, setShowAllActivityHistory] = useState(false);
  const [vipBonus, setVipBonus] = useState<ProfileVipBonus | null>(null);
  const [vipMfaEnabled, setVipMfaEnabled] = useState(false);
  const [bonusBusy, setBonusBusy] = useState<string | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [plBusy, setPlBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [copiedMac, setCopiedMac] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);

  // Note editor
  const [noteInput, setNoteInput] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  // Direct VIP message composer
  const [vipMsgOpen, setVipMsgOpen] = useState(false);
  const [vipMsgText, setVipMsgText] = useState("");
  const [sendingVipMsg, setSendingVipMsg] = useState(false);
  const [openingVipThread, setOpeningVipThread] = useState(false);

  // Add playlist form
  const [plType, setPlType] = useState<"xtream" | "m3u">("xtream");
  const [plName, setPlName] = useState("");
  const [plUrl, setPlUrl] = useState("");
  const [plServer, setPlServer] = useState("");
  const [plTesting, setPlTesting] = useState(false);
  const [plTestResult, setPlTestResult] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [plUser, setPlUser] = useState("");
  const [plPass, setPlPass] = useState("");
  const [plLocked, setPlLocked] = useState(true);

  const device = loadedDevice || initialDevice;

  const activeVipPassPlan: VipPassPlan | null =
    vipPass?.plan ?? device?.vip_pass_plan ?? null;
  const activeVipPassExpiresAt: string | null =
    vipPass?.expires_at ?? device?.vip_pass_expires_at ?? null;
  const activeVipPassSource: VipPassInfo["source"] | null =
    vipPass?.source ?? device?.vip_pass_source ?? null;

  const loadProfile = useCallback(async (id: string) => {
    setLoadingProfile(true);
    setProfileError(null);
    try {
      const res = await fetch(`/api/admin/devices/${encodeURIComponent(id)}`, {
        cache: "no-store",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setProfileError(json.error || "Impossible de charger la fiche client.");
        return;
      }
      if (json.device) {
        setLoadedDevice(json.device);
        setNoteInput(stripContactFromNote(json.device.note || ""));
      }
      setVipPass(json.vip_pass || null);
      setCustomerEmail(json.customer_email || null);
      setMemberContact(
        json.member_contact || {
          email: json.customer_email || null,
          name: null,
          phone: null,
        }
      );
      setPlaylists(Array.isArray(json.playlists) ? json.playlists : []);
      setPayments(Array.isArray(json.payments) ? json.payments : []);
      setTickets(Array.isArray(json.tickets) ? json.tickets : []);
      setRelatedDevices(Array.isArray(json.related_devices) ? json.related_devices : []);
      setComms(json.comms || { welcome_sent_at: null, vip_invite_sent_at: null });
      setVipActivity(json.vip_activity || { login_count: 0, last_login_at: null });
      setActivitySummary(json.activity || null);
      setVipBonus(json.vip_bonus || null);
      setVipMfaEnabled(Boolean(json.vip_mfa_enabled));
    } catch {
      setProfileError("Erreur réseau lors du chargement de la fiche.");
    } finally {
      setLoadingProfile(false);
    }
  }, []);

  useEffect(() => {
    if (!deviceId) {
      setLoadedDevice(null);
      setVipPass(null);
      return;
    }
    setLoadedDevice(null);
    setVipPass(
      initialDevice?.vip_pass_plan
        ? {
            plan: initialDevice.vip_pass_plan,
            label:
              initialDevice.vip_pass_label ||
              `Pass VIP ${formatVipPassShort(initialDevice.vip_pass_plan)}`,
            activated_at: "",
            expires_at: initialDevice.vip_pass_expires_at || null,
            source: initialDevice.vip_pass_source || "manual",
          }
        : null
    );
    setCustomerEmail(null);
    setMemberContact({ email: null, name: null, phone: null });
    setPlaylists([]);
    setExpandedPlaylistId(null);
    setPlaylistCreds({});
    setLoadingPlaylistId(null);
    setPlaylistCredError({});
    setCopiedCredKey(null);
    setPayments([]);
    setTickets([]);
    setRelatedDevices([]);
    setLinkingPeerId(null);
    setTransferringPeerId(null);
    setLinkSyncNotice(null);
    setComms({ welcome_sent_at: null, vip_invite_sent_at: null });
    setVipActivity({ login_count: 0, last_login_at: null });
    setActivitySummary(null);
    setShowAllActivityHistory(false);
    setVipBonus(null);
    setVipMfaEnabled(false);
    setNoteInput(stripContactFromNote(initialDevice?.note || ""));
    setVipMsgOpen(false);
    setVipMsgText("");
    setFeedback(null);
    setPlName("");
    setPlUrl("");
    setPlServer("");
    setPlTesting(false);
    setPlTestResult(null);
    setPlUser("");
    setPlPass("");
    loadProfile(deviceId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deviceId, loadProfile]);

  useEffect(() => {
    if (!deviceId || refreshKey === 0) return;
    loadProfile(deviceId);
  }, [deviceId, refreshKey, loadProfile]);

  useEffect(() => {
    if (!deviceId) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [deviceId, onClose]);

  if (!deviceId) return null;

  async function handleCopyMac() {
    if (!device) return;
    try {
      await navigator.clipboard.writeText(device.mac_address);
      setCopiedMac(true);
      setTimeout(() => setCopiedMac(false), 1800);
    } catch {
      // ignore
    }
  }

  async function handleCopyMemberCode() {
    if (!device?.member_code) return;
    try {
      await navigator.clipboard.writeText(device.member_code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // ignore
    }
  }

  async function handleCopyEmail() {
    if (!customerEmail) return;
    try {
      await navigator.clipboard.writeText(customerEmail);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 1800);
    } catch {
      // ignore
    }
  }

  async function handleSetVipPass(plan: VipPassPlan | "none") {
    if (!device || vipPassBusy) return;
    const current = activeVipPassPlan ?? "none";
    if (plan === current) return;

    setVipPassBusy(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/devices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "set_vip_pass",
          device_id: device.id,
          plan,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ kind: "err", text: json.error || "Impossible de mettre à jour le Pass VIP." });
        return;
      }
      setVipPass(json.vip_pass || null);
      setLoadedDevice((prev) =>
        prev
          ? {
              ...prev,
              vip_pass_plan: json.vip_pass?.plan || null,
              vip_pass_label: json.vip_pass?.label || null,
              vip_pass_expires_at: json.vip_pass?.expires_at || null,
              vip_pass_source: json.vip_pass?.source || null,
            }
          : prev
      );
      setFeedback({
        kind: "ok",
        text:
          plan === "none"
            ? "Pass VIP retiré de ce profil."
            : `Pass VIP ${formatVipPassShort(plan)} activé manuellement (visible en fuchsia sur la carte).`,
      });
      await onDeviceUpdated();
    } catch {
      setFeedback({ kind: "err", text: "Erreur réseau lors de la mise à jour du Pass VIP." });
    } finally {
      setVipPassBusy(false);
    }
  }

  async function handleVipBonusAction(hours = 24) {
    if (!vipBonus || !device) return;
    setBonusBusy(`activate_${hours}`);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/vip-bonus", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: vipBonus.id,
          action: "activate",
          hours,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ kind: "err", text: json.error || "Action bonus impossible." });
      } else {
        const langLabel = String(json.lang || vipBonus.lang || "fr").toUpperCase();
        const parts: string[] = [];
        parts.push(
          json.email_sent === false
            ? "e-mail non envoyé"
            : `e-mail envoyé à ${vipBonus.contact_email}`
        );
        parts.push(
          json.vip_message_sent
            ? "message posté dans sa messagerie VIP"
            : "message VIP non posté"
        );
        setFeedback({
          kind: "ok",
          text: `Pass VIP activé (${hours} h · ${langLabel}) — ${parts.join(" + ")}.`,
        });
      }
      await loadProfile(device.id);
      await onDeviceUpdated();
    } catch {
      setFeedback({ kind: "err", text: "Erreur réseau." });
    } finally {
      setBonusBusy(null);
    }
  }

  async function handleSendVipMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!device) return;
    const text = vipMsgText.trim();
    if (text.length < 2) return;
    setSendingVipMsg(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          device_id: device.id,
          message: text,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedback({ kind: "err", text: json.error || "Impossible d'envoyer le message VIP." });
      } else {
        const code = json.ticket?.ticket_code ? ` (${json.ticket.ticket_code})` : "";
        setFeedback({
          kind: "ok",
          text: json.created
            ? `Discussion VIP ouverte${code} et message envoyé au client !`
            : `Message ajouté à sa messagerie VIP${code} !`,
        });
        setVipMsgText("");
        setVipMsgOpen(false);
        await loadProfile(device.id);
      }
    } catch {
      setFeedback({ kind: "err", text: "Erreur réseau." });
    } finally {
      setSendingVipMsg(false);
    }
  }

  async function handleOpenVipThread(existing?: ProfileTicketItem | null) {
    if (!device || !onOpenSupportTicket) return;
    if (existing) {
      onOpenSupportTicket(existing.id, existing.ticket_code);
      return;
    }
    setOpeningVipThread(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          device_id: device.id,
          open_only: true,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.ticket?.id) {
        setFeedback({ kind: "err", text: json.error || "Impossible d'ouvrir la conversation VIP." });
        return;
      }
      onOpenSupportTicket(json.ticket.id, json.ticket.ticket_code);
    } catch {
      setFeedback({ kind: "err", text: "Erreur réseau." });
    } finally {
      setOpeningVipThread(false);
    }
  }

  async function handleSaveNote(e: React.FormEvent) {
    e.preventDefault();
    if (!device) return;
    setSavingNote(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/devices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_note", device_id: device.id, note: noteInput }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ kind: "err", text: json.error || "Impossible d'enregistrer la note." });
      } else {
        setFeedback({ kind: "ok", text: "Note mise à jour." });
        await loadProfile(device.id);
        await onDeviceUpdated();
      }
    } finally {
      setSavingNote(false);
    }
  }

  async function handleAddPlaylist(e: React.FormEvent) {
    e.preventDefault();
    if (!device) return;
    setPlBusy(true);
    setFeedback(null);
    try {
      const payload =
        plType === "m3u"
          ? {
              device_id: device.id,
              type: "m3u" as const,
              name: plName.trim() || "Playlist M3U",
              url: plUrl.trim(),
              is_locked_by_reseller: plLocked,
            }
          : {
              device_id: device.id,
              type: "xtream" as const,
              name: plName.trim() || "Playlist Xtream",
              server: plServer.trim(),
              username: plUser.trim(),
              password: plPass.trim(),
              is_locked_by_reseller: plLocked,
            };

      const res = await fetch("/api/reseller/playlists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ kind: "err", text: json.error || "Impossible d'ajouter la playlist." });
      } else {
        setFeedback({
          kind: "ok",
          text: "Playlist ajoutée ! L'appareil la synchronisera automatiquement.",
        });
        setPlName("");
        setPlUrl("");
        setPlServer("");
    setPlTesting(false);
    setPlTestResult(null);
        setPlUser("");
        setPlPass("");
        await loadProfile(device.id);
        await onDeviceUpdated();
      }
    } finally {
      setPlBusy(false);
    }
  }

  async function handleTogglePlaylist(playlistId: string) {
    if (!device) return;
    const targetPl = playlists.find((p) => p.id === playlistId);
    if (targetPl && !targetPl.is_locked_by_reseller) {
      return;
    }
    if (expandedPlaylistId === playlistId) {
      setExpandedPlaylistId(null);
      return;
    }
    setExpandedPlaylistId(playlistId);
    if (playlistCreds[playlistId] || loadingPlaylistId === playlistId) {
      return;
    }
    setLoadingPlaylistId(playlistId);
    setPlaylistCredError((prev) => {
      const next = { ...prev };
      delete next[playlistId];
      return next;
    });
    try {
      const res = await fetch(`/api/admin/devices/${device.id}/playlists/${playlistId}`);
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.credentials) {
        setPlaylistCredError((prev) => ({
          ...prev,
          [playlistId]: json.error || "Impossible de charger les identifiants.",
        }));
      } else {
        setPlaylistCreds((prev) => ({
          ...prev,
          [playlistId]: json.credentials as PlaylistCredentials,
        }));
      }
    } catch {
      setPlaylistCredError((prev) => ({
        ...prev,
        [playlistId]: "Erreur réseau lors du chargement.",
      }));
    } finally {
      setLoadingPlaylistId((cur) => (cur === playlistId ? null : cur));
    }
  }

  function handleCopyCred(key: string, value: string) {
    navigator.clipboard.writeText(value).catch(() => {});
    setCopiedCredKey(key);
    window.setTimeout(() => {
      setCopiedCredKey((cur) => (cur === key ? null : cur));
    }, 1500);
  }

  async function handleDeletePlaylist(playlistId: string, name: string) {
    if (!device) return;
    if (!confirm(`Supprimer la playlist « ${name} » de cet appareil ?`)) return;
    setPlBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/reseller/playlists/${playlistId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setFeedback({ kind: "err", text: json.error || "Suppression impossible." });
      } else {
        setFeedback({ kind: "ok", text: `Playlist « ${name} » supprimée.` });
        await loadProfile(device.id);
        await onDeviceUpdated();
      }
    } finally {
      setPlBusy(false);
    }
  }

  async function handleRunActionAndReload(payload: Record<string, unknown>, okMsg: string) {
    await onRunDeviceAction(payload, okMsg);
    if (deviceId) await loadProfile(deviceId);
  }

  const platLabel = device
    ? /vega/i.test(device.app_version || "")
      ? "VEGA OS"
      : (device.platform || "—").replace("_", " ").toUpperCase()
    : "—";

  const portalCount = playlists.length;
  const rawLocalCount = device ? Number(device.local_sources_count || 0) : 0;
  const localCount = Math.max(0, rawLocalCount - portalCount);
  const totalSources = portalCount + localCount;
  const latestB2cPayment = payments.find(
    (p) =>
      p.status === "completed" &&
      (p.kind === "b2c_1y" || p.kind === "b2c_lifetime") &&
      Boolean(p.customer_email)
  );

  const sourceLabel =
    activeVipPassSource === "manual"
      ? "Manuel"
      : activeVipPassSource === "stripe"
        ? "Stripe"
        : activeVipPassSource === "boutique"
          ? "Boutique"
          : null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Frosted Backdrop */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-[#01050d]/65 backdrop-blur-md transition-opacity"
      />

      {/* Apple-style elevated glass sheet */}
      <aside className="relative z-10 flex h-full w-full max-w-[520px] flex-col border-l border-white/[0.12] bg-[#06101e]/92 shadow-[-24px_0_80px_rgba(0,0,0,0.65)] backdrop-blur-2xl sm:rounded-l-[28px] sm:overflow-hidden">
        {/* Subtle top ambient accent (fuchsia glow if VIP pass active, else soft cyan) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-44 transition-all duration-500"
          style={{
            background: activeVipPassPlan
              ? "radial-gradient(ellipse 80% 70% at 50% -20%, rgba(240,66,255,0.22) 0%, transparent 72%)"
              : "radial-gradient(ellipse 80% 70% at 50% -20%, rgba(64,186,255,0.16) 0%, transparent 72%)",
          }}
        />

        {/* Header */}
        <div className="relative z-10 flex items-start justify-between gap-3 border-b border-white/[0.08] px-6 pb-4 pt-5">
          <div className="min-w-0 flex-1 space-y-2.5">
            {/* Primary Identity */}
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="truncate text-[19px] font-semibold tracking-[-0.02em] text-white">
                  {memberContact.name || (device ? device.mac_address : "Chargement…")}
                </span>
                {activeVipPassPlan && (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-fuchsia-400/50 bg-fuchsia-500/20 px-2 py-0.5 text-[10px] font-semibold text-fuchsia-200 shadow-[0_0_12px_rgba(240,66,255,0.25)]">
                    <Sparkles className="h-2.5 w-2.5" />
                    VIP {formatVipPassShort(activeVipPassPlan)}
                  </span>
                )}
              </div>

              {/* Secondary monospace MAC + copy */}
              {device && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleCopyMac}
                    title="Copier l'adresse MAC"
                    className="mac-mono inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-0.5 text-[11px] font-medium text-[#c5d9e8] transition hover:border-white/20 hover:bg-white/[0.08] hover:text-white"
                  >
                    <span>{device.mac_address}</span>
                    {copiedMac ? (
                      <Check className="h-3 w-3 text-emerald-400" />
                    ) : (
                      <Copy className="h-2.5 w-2.5 opacity-60" />
                    )}
                  </button>

                  {device.member_code && (
                    <button
                      type="button"
                      onClick={handleCopyMemberCode}
                      title="Cliquer pour copier le Code Membre"
                      className="inline-flex items-center gap-1 rounded-full border border-amber-300/25 bg-amber-400/[0.08] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-amber-200 transition hover:bg-amber-400/15"
                    >
                      <KeyRound className="h-2.5 w-2.5" />
                      {device.member_code}
                      {copiedCode ? (
                        <Check className="h-2.5 w-2.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-2.5 w-2.5 opacity-60" />
                      )}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Contact chips */}
            {(customerEmail || memberContact.phone) && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                {customerEmail && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.07] bg-white/[0.04] py-0.5 pl-2.5 pr-1.5 text-[#7dede5]">
                    <Mail className="h-3 w-3 shrink-0 opacity-80" />
                    <a
                      href={`mailto:${encodeURIComponent(customerEmail)}`}
                      className="max-w-[200px] truncate font-medium hover:underline"
                    >
                      {customerEmail}
                    </a>
                    <button
                      type="button"
                      onClick={handleCopyEmail}
                      title="Copier l'e-mail client"
                      className="rounded-full p-1 text-[#8e9bb5] transition hover:bg-white/10 hover:text-white"
                    >
                      {copiedEmail ? (
                        <Check className="h-2.5 w-2.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-2.5 w-2.5" />
                      )}
                    </button>
                  </span>
                )}

                {memberContact.phone && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/20 bg-emerald-500/[0.08] py-0.5 pl-2.5 pr-1.5 text-emerald-200">
                    <Phone className="h-3 w-3 shrink-0 opacity-85" />
                    <span className="font-medium">{memberContact.phone}</span>
                    {memberContact.phone.replace(/\D/g, "").length >= 7 && (
                      <a
                        href={`https://wa.me/${memberContact.phone.replace(/\D/g, "")}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-100 transition hover:bg-emerald-500/35"
                      >
                        WhatsApp
                      </a>
                    )}
                  </span>
                )}
              </div>
            )}

            {/* Status + location meta */}
            {device && (
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#8e9bb5]">
                <StatusBadge status={device.effective_status} />
                <span className="inline-flex items-center gap-1 font-medium text-[#c5d9e8]">
                  <Tv className="h-3 w-3 text-[#7dede5]" />
                  {platLabel}
                  {device.app_version ? ` v${device.app_version}` : ""}
                </span>
                <span className="opacity-40">·</span>
                <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/35 bg-sky-500/12 px-2 py-0.5 font-semibold text-sky-100">
                  <MapPin className="h-3 w-3 text-sky-300" />
                  <CountryFlag code={device.country_code} width={16} />
                  <span>
                    {[device.city, device.country_code].filter(Boolean).join(", ") ||
                      "Localisation en attente"}
                  </span>
                </span>
                <span className="opacity-40">·</span>
                <span>App {formatRelativeSeen(device.last_seen_at)}</span>
                <span className="opacity-40">·</span>
                <span>×{device.handshake_count || 1}</span>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.06] text-[#a6b6cc] transition hover:bg-white/[0.12] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="relative z-10 flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {profileError && (
            <div className="rounded-2xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
              {profileError}
            </div>
          )}

          {feedback && (
            <div
              className={`rounded-2xl border px-4 py-3 text-xs font-medium backdrop-blur-md ${
                feedback.kind === "ok"
                  ? "border-emerald-400/25 bg-emerald-500/[0.12] text-emerald-100"
                  : "border-rose-500/25 bg-rose-500/[0.12] text-rose-100"
              }`}
            >
              {feedback.text}
            </div>
          )}

          {!device && loadingProfile ? (
            <div className="flex items-center justify-center gap-2 py-16 text-xs text-[#8e9bb5]">
              <Loader2 className="h-4 w-4 animate-spin text-[#7dede5]" />
              Chargement de la fiche client…
            </div>
          ) : (
            device && (
              <>
                {/* Apple-style Bento Glance Strip */}
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-3">
                    <div className="text-[10px] font-medium uppercase tracking-[0.06em] text-[#8e9bb5]">
                      Licence
                    </div>
                    <div className="mt-1 truncate text-[13px] font-semibold text-white">
                      {device.effective_status === "active_lifetime"
                        ? "À vie"
                        : device.effective_status === "active_1y"
                          ? "1 An"
                          : device.effective_status === "banned"
                            ? "Banni"
                            : device.effective_status === "expired"
                              ? "Expiré"
                              : "Essai"}
                    </div>
                    <div className="mt-0.5 truncate text-[10px] text-[#8e9bb5]">
                      {device.effective_status === "active_lifetime"
                        ? "Sans expiration"
                        : formatDateFr(device.license_expires_at || device.trial_ends_at)}
                    </div>
                  </div>

                  <div
                    className={`rounded-2xl border px-3.5 py-3 transition-colors ${
                      activeVipPassPlan
                        ? "border-fuchsia-400/35 bg-fuchsia-500/[0.09]"
                        : "border-white/[0.08] bg-white/[0.03]"
                    }`}
                  >
                    <div className="text-[10px] font-medium uppercase tracking-[0.06em] text-[#8e9bb5]">
                      Pass VIP
                    </div>
                    <div
                      className={`mt-1 truncate text-[13px] font-semibold ${
                        activeVipPassPlan ? "text-fuchsia-200" : "text-white/70"
                      }`}
                    >
                      {activeVipPassPlan ? formatVipPassShort(activeVipPassPlan) : "Aucun"}
                    </div>
                    <div className="mt-0.5 truncate text-[10px] text-[#8e9bb5]">
                      {activeVipPassPlan
                        ? activeVipPassExpiresAt
                          ? `Jusqu'au ${formatDateFr(activeVipPassExpiresAt)}`
                          : sourceLabel || "Actif"
                        : "Hors carte VIP"}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-3">
                    <div className="text-[10px] font-medium uppercase tracking-[0.06em] text-[#8e9bb5]">
                      Playlists
                    </div>
                    <div className="mt-1 truncate text-[13px] font-semibold text-white">
                      {totalSources > 0 ? `${totalSources} active${totalSources > 1 ? "s" : ""}` : "Aucune"}
                    </div>
                    <div className="mt-0.5 truncate text-[10px] text-[#8e9bb5]">
                      {portalCount} portail · {localCount} local
                    </div>
                  </div>
                </div>

                {/* Activity & Last Connections Strip (App + VIP Member Space) */}
                {(() => {
                  const appTone = getSeenTone(device.last_seen_at);
                  const vipTone = getSeenTone(vipActivity.last_login_at);
                  const dotClass = (tone: "online" | "recent" | "stale" | "none") =>
                    tone === "online"
                      ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]"
                      : tone === "recent"
                        ? "bg-amber-300"
                        : tone === "stale"
                          ? "bg-[#6e7e99]"
                          : "bg-white/20";
                  return (
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.06em] text-[#8e9bb5]">
                            <Tv className="h-3 w-3 text-[#7dede5]" />
                            Application
                          </span>
                          <span className={`h-2 w-2 rounded-full ${dotClass(appTone)}`} />
                        </div>
                        <div className="mt-1 truncate text-[13px] font-semibold text-white">
                          {formatRelativeSeen(device.last_seen_at)}
                        </div>
                        <div className="mt-0.5 truncate text-[10px] text-[#8e9bb5]">
                          {device.last_seen_at
                            ? `${formatDateTimeFr(device.last_seen_at)} · ×${device.handshake_count || 1}`
                            : "Jamais détecté"}
                        </div>
                      </div>

                      <div
                        className={`rounded-2xl border px-3.5 py-3 ${
                          vipActivity.last_login_at
                            ? "border-amber-300/20 bg-amber-400/[0.05]"
                            : "border-white/[0.08] bg-white/[0.03]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.06em] text-[#8e9bb5]">
                            <KeyRound className="h-3 w-3 text-amber-300" />
                            Espace VIP
                          </span>
                          <span className={`h-2 w-2 rounded-full ${dotClass(vipTone)}`} />
                        </div>
                        <div
                          className={`mt-1 truncate text-[13px] font-semibold ${
                            vipActivity.last_login_at ? "text-amber-100" : "text-white/55"
                          }`}
                        >
                          {vipActivity.last_login_at
                            ? formatRelativeSeen(vipActivity.last_login_at)
                            : "Jamais connecté"}
                        </div>
                        <div className="mt-0.5 truncate text-[10px] text-[#8e9bb5]">
                          {vipActivity.last_login_at
                            ? `${formatDateTimeFr(vipActivity.last_login_at)} · ×${vipActivity.login_count}`
                            : "Aucune connexion VIP"}
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Activity Validation Summary + State-Transition History */}
                {activitySummary &&
                  (() => {
                    const isPs5Device = (device.platform || "").toLowerCase() === "ps5";
                    const latestVodOrSeriesAt = [
                      activitySummary.last_vod_at,
                      activitySummary.last_series_at,
                    ]
                      .filter((x): x is string => Boolean(x))
                      .sort((a, b) => b.localeCompare(a))[0] || null;

                    const summaryTiles = isPs5Device
                      ? [
                          {
                            key: "live",
                            label: "TV en direct",
                            at: activitySummary.last_live_at,
                            icon: Activity,
                            activeClass: "border-emerald-400/25 bg-emerald-500/[0.08] text-emerald-200",
                            dotClass: "bg-emerald-400",
                          },
                          {
                            key: "vod_series",
                            label: "Film / Série",
                            at: latestVodOrSeriesAt,
                            icon: Film,
                            activeClass: "border-cyan-400/25 bg-cyan-500/[0.08] text-cyan-200",
                            dotClass: "bg-cyan-400",
                          },
                          {
                            key: "browsing",
                            label: "Navigation",
                            at: activitySummary.last_browsing_at,
                            icon: Compass,
                            activeClass: "border-amber-300/20 bg-amber-400/[0.06] text-amber-100",
                            dotClass: "bg-amber-300",
                          },
                        ]
                      : [
                          {
                            key: "live",
                            label: "TV en direct",
                            at: activitySummary.last_live_at,
                            icon: Activity,
                            activeClass: "border-emerald-400/25 bg-emerald-500/[0.08] text-emerald-200",
                            dotClass: "bg-emerald-400",
                          },
                          {
                            key: "vod",
                            label: "Films",
                            at: activitySummary.last_vod_at,
                            icon: Film,
                            activeClass: "border-cyan-400/25 bg-cyan-500/[0.08] text-cyan-200",
                            dotClass: "bg-cyan-400",
                          },
                          {
                            key: "series",
                            label: "Séries",
                            at: activitySummary.last_series_at,
                            icon: Tv,
                            activeClass: "border-violet-400/25 bg-violet-500/[0.08] text-violet-200",
                            dotClass: "bg-violet-400",
                          },
                          {
                            key: "browsing",
                            label: "Navigation",
                            at: activitySummary.last_browsing_at,
                            icon: Compass,
                            activeClass: "border-amber-300/20 bg-amber-400/[0.06] text-amber-100",
                            dotClass: "bg-amber-300",
                          },
                        ];

                    const hasAnyPlaylist = totalSources > 0 || Boolean(activitySummary.latest_playlist_at);
                    const validationBadge = activitySummary.has_playback_after_playlist
                      ? {
                          label: "Lecture validée",
                          cls: "border-emerald-400/30 bg-emerald-500/15 text-emerald-300",
                          ok: true,
                        }
                      : activitySummary.last_playback_at
                        ? {
                            label: "Lecture confirmée",
                            cls: "border-emerald-400/25 bg-emerald-500/10 text-emerald-200",
                            ok: true,
                          }
                        : hasAnyPlaylist &&
                            (activitySummary.has_browsing_after_playlist ||
                              activitySummary.last_browsing_at)
                          ? {
                              label: "Navigation seule",
                              cls: "border-amber-300/30 bg-amber-400/10 text-amber-200",
                              ok: false,
                            }
                          : {
                              label: "Aucune lecture",
                              cls: "border-white/[0.1] bg-white/[0.04] text-[#8e9bb5]",
                              ok: false,
                            };

                    const visibleHistory = showAllActivityHistory
                      ? activitySummary.history
                      : activitySummary.history.slice(0, 8);

                    return (
                      <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                            <Clock className="h-3.5 w-3.5 text-[#7dede5]" />
                            <span>Historique d&apos;activité</span>
                          </div>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${validationBadge.cls}`}
                          >
                            {validationBadge.ok && <CheckCircle2 className="h-3 w-3" />}
                            {validationBadge.label}
                          </span>
                        </div>

                        {/* Option 1: Per-category last seen tiles */}
                        <div
                          className={`grid gap-2 ${
                            isPs5Device ? "grid-cols-3" : "grid-cols-2 sm:grid-cols-4"
                          }`}
                        >
                          {summaryTiles.map((tile) => {
                            const Icon = tile.icon;
                            return (
                              <div
                                key={tile.key}
                                className={`rounded-xl border px-2.5 py-2 transition ${
                                  tile.at
                                    ? tile.activeClass
                                    : "border-white/[0.06] bg-black/20 text-[#7d8ca6]"
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <Icon className="h-3 w-3 shrink-0 opacity-85" />
                                  <span
                                    className={`h-1.5 w-1.5 rounded-full ${
                                      tile.at ? tile.dotClass : "bg-white/15"
                                    }`}
                                  />
                                </div>
                                <div className="mt-1 truncate text-[10px] font-medium opacity-90">
                                  {tile.label}
                                </div>
                                <div
                                  className="mt-0.5 truncate text-[10px] font-semibold"
                                  title={tile.at ? formatDateTimeFr(tile.at) : "Aucune trace"}
                                >
                                  {tile.at ? formatRelativeSeen(tile.at) : "—"}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Option 2: Compact state-transition timeline */}
                        {visibleHistory.length > 0 ? (
                          <div className="space-y-1.5">
                            <div className="divide-y divide-white/[0.05] overflow-hidden rounded-xl border border-white/[0.06] bg-black/25">
                              {visibleHistory.map((item) => {
                                const meta = getActivityStateMeta(item.live_state, isPs5Device);
                                const srcLabel = formatSourceShort(item.source_type);
                                return (
                                  <div
                                    key={item.id}
                                    className="flex items-center justify-between gap-2 px-3 py-1.5 text-[11px]"
                                  >
                                    <div className="flex min-w-0 items-center gap-2">
                                      <span
                                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${meta.dot}`}
                                      />
                                      <span className={`truncate font-medium ${meta.badge}`}>
                                        {meta.label}
                                      </span>
                                      {srcLabel && (
                                        <span className="shrink-0 rounded bg-white/[0.06] px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wide text-[#9db0ce]">
                                          {srcLabel}
                                        </span>
                                      )}
                                      {item.playlist_name && (
                                        <span className="hidden truncate text-[10px] text-[#7d8ca6] sm:inline">
                                          {item.playlist_name}
                                        </span>
                                      )}
                                    </div>
                                    <div className="flex shrink-0 items-center gap-2 text-[10px] text-[#8e9bb5]">
                                      <span className="rounded bg-white/[0.04] px-1.5 py-0.5 font-mono text-[9.5px] text-[#b4c5dc]">
                                        {formatDurationCompact(item.started_at, item.ended_at)}
                                      </span>
                                      <span title={formatDateTimeFr(item.started_at)}>
                                        {formatRelativeSeen(item.ended_at || item.started_at)}
                                      </span>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                            {activitySummary.history.length > 8 && (
                              <button
                                type="button"
                                onClick={() => setShowAllActivityHistory((v) => !v)}
                                className="w-full rounded-lg border border-white/[0.06] bg-white/[0.02] py-1 text-[10px] font-medium text-[#8e9bb5] transition hover:bg-white/[0.06] hover:text-white"
                              >
                                {showAllActivityHistory
                                  ? "Réduire l'historique"
                                  : `Voir les ${activitySummary.history.length} transitions`}
                              </button>
                            )}
                          </div>
                        ) : (
                          <div className="rounded-xl border border-dashed border-white/[0.08] bg-black/20 px-3 py-2 text-center text-[10.5px] text-[#7d8ca6]">
                            {activitySummary.migration_ready
                              ? "Les prochaines navigations et lectures apparaîtront automatiquement ici."
                              : "En attente d'activation de la migration SQL 032 dans Supabase."}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                {/* Discreet Manual Pass VIP Segmented Control (Apple iOS style) */}
                <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg transition ${
                          activeVipPassPlan
                            ? "bg-fuchsia-500/20 text-fuchsia-300"
                            : "bg-white/[0.06] text-[#8e9bb5]"
                        }`}
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                          <span>Pass VIP</span>
                          {sourceLabel && (
                            <span className="rounded-full bg-white/[0.08] px-1.5 py-0.2 text-[9px] font-medium uppercase tracking-wide text-[#b4c5dc]">
                              {sourceLabel}
                            </span>
                          )}
                        </div>
                        <div className="truncate text-[10px] text-[#8e9bb5]">
                          {activeVipPassPlan
                            ? "Affiché en fuchsia néon sur la carte en direct"
                            : "Activation manuelle si payé hors système"}
                        </div>
                      </div>
                    </div>
                    {vipPassBusy && (
                      <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-fuchsia-300" />
                    )}
                  </div>

                  <div
                    role="group"
                    aria-label="Sélection du Pass VIP"
                    className="mt-3 grid grid-cols-6 gap-1 rounded-xl bg-black/35 p-1 ring-1 ring-white/[0.06]"
                  >
                    {VIP_PASS_OPTIONS.map((opt) => {
                      const currentVal = activeVipPassPlan ?? "none";
                      const isSelected = currentVal === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          disabled={vipPassBusy}
                          onClick={() => void handleSetVipPass(opt.value)}
                          className={`rounded-lg py-1.5 text-[11px] font-semibold transition-all duration-200 disabled:opacity-60 ${
                            isSelected
                              ? opt.value === "none"
                                ? "bg-white/[0.14] text-white shadow-sm"
                                : "bg-fuchsia-500/25 text-fuchsia-100 shadow-[0_0_14px_rgba(240,66,255,0.25)] ring-1 ring-fuchsia-400/55"
                              : "text-[#8e9bb5] hover:bg-white/[0.05] hover:text-white"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Usage & Playlists Status Callout */}
                <div
                  className={`rounded-2xl border p-3.5 ${
                    totalSources > 0
                      ? "border-emerald-400/20 bg-emerald-500/[0.06]"
                      : "border-amber-400/20 bg-amber-500/[0.06]"
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {totalSources > 0 ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    ) : (
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="text-xs font-semibold text-white">
                        {totalSources > 0
                          ? `${totalSources} playlist${totalSources > 1 ? "s" : ""} active${totalSources > 1 ? "s" : ""} sur cet appareil`
                          : "Aucune playlist configurée pour le moment"}
                      </div>
                      <div className="text-[11px] text-[#c5d9e8]">
                        {totalSources > 0 ? (
                          <>
                            {portalCount > 0 && (
                              <span>
                                {portalCount} via portail{localCount > 0 ? " · " : ""}
                              </span>
                            )}
                            {localCount > 0 && (
                              <span>
                                {localCount} en local ({device.local_xtream_count} Xtream ·{" "}
                                {device.local_m3u_count} M3U)
                              </span>
                            )}
                          </>
                        ) : (
                          "Le client n'a encore ajouté aucune playlist (portail ou local)."
                        )}
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-0.5 pt-0.5 text-[10px] text-[#8e9bb5]">
                        {device.license_activated_at && (
                          <span>Activé le {formatDateFr(device.license_activated_at)}</span>
                        )}
                        {device.device_model && <span>{device.device_model}</span>}
                        {vipActivity.login_count > 0 && (
                          <span className="font-semibold text-amber-200">
                            ★ Espace VIP ×{vipActivity.login_count} ({formatRelativeSeen(vipActivity.last_login_at)})
                          </span>
                        )}
                      </div>
                      {totalSources === 0 &&
                        latestB2cPayment &&
                        latestB2cPayment.customer_email &&
                        onOpenCustomEmail && (
                          <div className="flex flex-wrap gap-1.5 pt-2">
                            <button
                              type="button"
                              onClick={() =>
                                onOpenCustomEmail({
                                  paymentId: latestB2cPayment.id,
                                  customerEmail: latestB2cPayment.customer_email!,
                                  macAddress: device.mac_address,
                                  countryCode: device.country_code,
                                  platform: device.platform,
                                  hasZeroPlaylists: true,
                                  initialTemplate: "playlist_help",
                                })
                              }
                              className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-400/15 px-3 py-1 text-[11px] font-semibold text-amber-100 transition hover:bg-amber-400/25"
                            >
                              <Send className="h-3 w-3" />
                              Proposer de l&apos;aide par e-mail
                            </button>
                          </div>
                        )}
                    </div>
                  </div>
                </div>

                {/* Related Devices (same client correlation) */}
                {relatedDevices.length > 0 && (
                  <div className="space-y-2.5 rounded-2xl border border-cyan-400/20 bg-cyan-500/[0.05] p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                        <Tv className="h-3.5 w-3.5 text-[#7dede5]" />
                        <span>Même client · Autres appareils ({relatedDevices.length})</span>
                      </div>
                    </div>
                    {linkSyncNotice && (
                      <div
                        className={`rounded-xl border px-3 py-2 text-[11px] ${
                          linkSyncNotice.tone === "ok"
                            ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-200"
                            : "border-red-400/30 bg-red-500/10 text-red-200"
                        }`}
                      >
                        {linkSyncNotice.text}
                      </div>
                    )}
                    <div className="space-y-2">
                      {relatedDevices.map((rel) => {
                        const isLinked = rel.match_reasons.includes("Compte lié");
                        const isBusy = linkingPeerId === rel.id;
                        return (
                          <div
                            key={rel.id}
                            className="rounded-xl border border-white/[0.08] bg-black/25 px-3 py-2.5 text-[11px]"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-semibold uppercase text-white">
                                  {rel.platform.replace(/_/g, " ")}
                                </span>
                                {rel.app_version && (
                                  <span className="rounded bg-white/[0.07] px-1.5 py-0.5 text-[10px] text-slate-300">
                                    v{rel.app_version}
                                  </span>
                                )}
                                {rel.member_code && (
                                  <span className="font-mono text-[10px] text-[#7dede5]">
                                    {rel.member_code}
                                  </span>
                                )}
                              </div>
                              <StatusBadge status={rel.effective_status} />
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-300">
                              <span className="font-mono text-slate-400">{rel.mac_address}</span>
                              <span>·</span>
                              <span>
                                {rel.playlists_count} playlist{rel.playlists_count > 1 ? "s" : ""} / {rel.local_sources_count} source{rel.local_sources_count > 1 ? "s" : ""}
                              </span>
                              {rel.contact_email && (
                                <>
                                  <span>·</span>
                                  <span className="text-cyan-200">{rel.contact_email}</span>
                                </>
                              )}
                            </div>
                            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap gap-1">
                                {rel.match_reasons.map((reason) => (
                                  <span
                                    key={reason}
                                    className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                                      reason === "Compte lié"
                                        ? "border-emerald-400/35 bg-emerald-400/15 text-emerald-200"
                                        : "border-cyan-400/25 bg-cyan-400/10 text-cyan-200"
                                    }`}
                                  >
                                    {reason}
                                  </span>
                                ))}
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={transferringPeerId === rel.id}
                                  onClick={async () => {
                                    if (!device) return;
                                    setTransferringPeerId(rel.id);
                                    setLinkSyncNotice(null);
                                    try {
                                      const res = await fetch(
                                        `/api/admin/devices/${device.id}/transfer`,
                                        {
                                          method: "POST",
                                          headers: { "Content-Type": "application/json" },
                                          body: JSON.stringify({ target_device_id: rel.id }),
                                        }
                                      );
                                      const json = (await res.json().catch(() => ({}))) as {
                                        ok?: boolean;
                                        error?: string;
                                        target_code?: string;
                                        copied_playlists?: number;
                                        updated_tickets?: number;
                                      };
                                      if (!res.ok || !json.ok) {
                                        setLinkSyncNotice({
                                          tone: "err",
                                          text: json.error || "Échec du transfert.",
                                        });
                                        return;
                                      }
                                      setLinkSyncNotice({
                                        tone: "ok",
                                        text: `Transféré vers ${json.target_code || rel.mac_address} (${json.copied_playlists || 0} playlist(s), ${json.updated_tickets || 0} ticket(s) mis à jour).`,
                                      });
                                      await loadProfile(device.id);
                                      onDeviceUpdated?.();
                                    } catch {
                                      setLinkSyncNotice({
                                        tone: "err",
                                        text: "Erreur réseau lors du transfert.",
                                      });
                                    } finally {
                                      setTransferringPeerId(null);
                                    }
                                  }}
                                  title="Copier contact, playlists et e-mail ticket vers cet appareil"
                                  className="inline-flex items-center gap-1 rounded-full border border-amber-300/30 bg-amber-400/15 px-2.5 py-1 text-[10px] font-semibold text-amber-100 transition hover:bg-amber-400/25 disabled:opacity-60"
                                >
                                  {transferringPeerId === rel.id ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : (
                                    <ArrowRight className="h-3 w-3" />
                                  )}
                                  Transférer
                                </button>
                                {isLinked ? (
                                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-1 text-[10px] font-semibold text-emerald-200">
                                    <Check className="h-3 w-3" />
                                    Sync ON
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={async () => {
                                      if (!device) return;
                                      setLinkingPeerId(rel.id);
                                      setLinkSyncNotice(null);
                                      try {
                                        const res = await fetch(
                                          `/api/admin/devices/${device.id}/link-sync`,
                                          {
                                            method: "POST",
                                            headers: { "Content-Type": "application/json" },
                                            body: JSON.stringify({
                                              peer_device_id: rel.id,
                                              notify_client: true,
                                            }),
                                          }
                                        );
                                        const json = (await res.json().catch(() => ({}))) as {
                                          ok?: boolean;
                                          error?: string;
                                          synced_playlists?: number;
                                          ticket_code?: string | null;
                                        };
                                        if (!res.ok || !json.ok) {
                                          setLinkSyncNotice({
                                            tone: "err",
                                            text: json.error || "Impossible de lier et synchroniser.",
                                          });
                                          return;
                                        }
                                        const plTxt =
                                          typeof json.synced_playlists === "number" &&
                                          json.synced_playlists > 0
                                            ? `${json.synced_playlists} playlist(s) synchronisée(s)`
                                            : "Appareils liés";
                                        const msgTxt = json.ticket_code
                                          ? ` · Message envoyé (${json.ticket_code})`
                                          : "";
                                        setLinkSyncNotice({
                                          tone: "ok",
                                          text: `${plTxt}${msgTxt}.`,
                                        });
                                        await loadProfile(device.id);
                                        onDeviceUpdated?.();
                                      } catch {
                                        setLinkSyncNotice({
                                          tone: "err",
                                          text: "Erreur réseau lors de la liaison.",
                                        });
                                      } finally {
                                        setLinkingPeerId(null);
                                      }
                                    }}
                                    className="inline-flex items-center gap-1 rounded-full border border-cyan-300/35 bg-cyan-400/20 px-2.5 py-1 text-[10px] font-semibold text-cyan-100 transition hover:bg-cyan-400/30 disabled:opacity-60"
                                  >
                                    {isBusy ? (
                                      <Loader2 className="h-3 w-3 animate-spin" />
                                    ) : (
                                      <Plus className="h-3 w-3" />
                                    )}
                                    Lier &amp; synchroniser
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Payments & Customer Follow-up */}
                {(payments.length > 0 || tickets.length > 0) && (
                  <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                        <CreditCard className="h-3.5 w-3.5 text-[#7dede5]" />
                        <span>Historique &amp; Suivi client</span>
                      </div>
                      {loadingProfile && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#7dede5]" />
                      )}
                    </div>

                    {payments.length > 0 && (
                      <div className="divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.07] bg-black/25">
                        {payments.map((p) => {
                          const meta = p.metadata && typeof p.metadata === "object" ? p.metadata : null;
                          const expireReason =
                            typeof meta?.expire_reason === "string" ? meta.expire_reason : null;
                          const declineCode =
                            typeof meta?.last_payment_decline_code === "string"
                              ? meta.last_payment_decline_code
                              : null;
                          const errorCode =
                            typeof meta?.last_payment_error_code === "string"
                              ? meta.last_payment_error_code
                              : null;
                          const errorMessage =
                            typeof meta?.last_payment_error_message === "string"
                              ? meta.last_payment_error_message
                              : null;
                          const hasCardError = Boolean(
                            declineCode || errorCode || errorMessage || meta?.last_payment_failed_at
                          );
                          const isExpiredAbandoned =
                            p.status === "failed" &&
                            !hasCardError &&
                            expireReason === "checkout_session_expired";

                          let statusLabel: string | null = null;
                          let statusClass = "text-[#8e9bb5]";
                          let statusTitle: string | undefined;
                          let amountClass = "text-emerald-300";

                          if (p.status === "failed") {
                            if (hasCardError) {
                              const codeHint = declineCode || errorCode;
                              statusLabel = codeHint ? `Refusé (${codeHint})` : "Refusé";
                              statusClass = "text-rose-300";
                              statusTitle = errorMessage || codeHint || "Paiement refusé par Stripe";
                              amountClass = "text-[#8e9bb5] line-through";
                            } else if (isExpiredAbandoned) {
                              statusLabel = "Expiré (abandonné)";
                              statusClass = "text-amber-300/85";
                              statusTitle =
                                "Session Stripe expirée sans tentative de paiement (le client a quitté la page).";
                              amountClass = "text-[#8e9bb5]";
                            } else {
                              statusLabel = "Échoué";
                              statusClass = "text-rose-300";
                              amountClass = "text-[#8e9bb5]";
                            }
                          } else if (p.status === "refunded") {
                            statusLabel = "Remboursé";
                            statusClass = "text-rose-300/90";
                            amountClass = "text-[#8e9bb5] line-through";
                          } else if (p.status === "pending") {
                            statusLabel = "En attente";
                            statusClass = "text-sky-300/85";
                            amountClass = "text-[#8e9bb5]";
                          } else if (p.status === "authorized") {
                            statusLabel = "Pré-autorisé";
                            statusClass = "text-amber-300";
                            amountClass = "text-amber-200";
                          } else if (p.status !== "completed") {
                            statusLabel = p.status;
                            amountClass = "text-[#8e9bb5]";
                          }

                          const packLabel =
                            typeof meta?.pack_label === "string" && meta.pack_label.trim()
                              ? meta.pack_label.trim()
                              : null;
                          const freeLifetimeIncluded =
                            meta?.free_lifetime_license_included === true;
                          const free1yIncluded = meta?.free_1y_license_included === true;
                          const skipLicenseActivation = meta?.skip_license_activation === true;
                          const paymentLabel = packLabel
                            ? freeLifetimeIncluded
                              ? `${packLabel} (+ Licence À Vie offerte)`
                              : free1yIncluded
                                ? `${packLabel} (+ Licence 1 An offerte)`
                                : skipLicenseActivation
                                  ? packLabel
                                  : p.kind === "b2c_lifetime"
                                    ? `${packLabel} + Licence À Vie`
                                    : p.kind === "b2c_1y"
                                      ? `${packLabel} + Licence 1 An`
                                      : packLabel
                            : p.kind === "b2c_lifetime"
                              ? "Licence À Vie"
                              : p.kind === "b2c_1y"
                                ? "Licence 1 An"
                                : `Pack ${p.credits_amount} crédits`;

                          return (
                            <div
                              key={p.id}
                              className="flex items-center justify-between gap-2 px-3 py-2.5 text-[11px]"
                            >
                              <div className="min-w-0">
                                <div className="font-medium text-white">
                                  {paymentLabel}
                                  <span className="ml-1.5 uppercase text-[#8e9bb5]">
                                    · {p.provider}
                                  </span>
                                </div>
                                <div className="text-[10px] text-[#8e9bb5]">
                                  {formatDateFr(p.completed_at || p.created_at)}
                                  {statusLabel && (
                                    <span title={statusTitle} className={`ml-1.5 font-medium ${statusClass}`}>
                                      · {statusLabel}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <span className={`shrink-0 font-semibold ${amountClass}`}>
                                {formatMoney(p.amount_cents, p.currency)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Quick Email / VIP Actions & Status */}
                    {latestB2cPayment && latestB2cPayment.customer_email && (
                      <div className="space-y-2 border-t border-white/[0.07] pt-3">
                        <div className="flex flex-wrap gap-1.5 text-[10px]">
                          <span
                            className={`rounded-full px-2 py-0.5 font-medium ${
                              comms.welcome_sent_at
                                ? "bg-emerald-500/15 text-emerald-300"
                                : "bg-white/[0.06] text-[#8e9bb5]"
                            }`}
                          >
                            {comms.welcome_sent_at
                              ? `Bienvenue · ${formatDateFr(comms.welcome_sent_at)}`
                              : "Bienvenue non envoyé"}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 font-medium ${
                              comms.vip_invite_sent_at
                                ? "bg-amber-400/15 text-amber-200"
                                : "bg-white/[0.06] text-[#8e9bb5]"
                            }`}
                          >
                            {comms.vip_invite_sent_at
                              ? `VIP · ${formatDateFr(comms.vip_invite_sent_at)}`
                              : "Offre VIP non envoyée"}
                          </span>
                          {comms.vip_pass_offer_sent_at && (
                            <span className="rounded-full bg-fuchsia-500/15 px-2 py-0.5 font-medium text-fuchsia-200">
                              Relance VIP 24 h · {formatDateFr(comms.vip_pass_offer_sent_at)}
                            </span>
                          )}
                          {comms.custom_email_sent_at && (
                            <span className="rounded-full bg-[#40baff]/15 px-2 py-0.5 font-medium text-[#9ce2ff]">
                              Message · {formatDateFr(comms.custom_email_sent_at)}
                            </span>
                          )}
                        </div>
                        {(onSendWelcomeEmail || onSendVipInvite || onOpenCustomEmail) && (
                          <div className="flex flex-wrap gap-1.5">
                            {onSendWelcomeEmail && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={async () => {
                                  await onSendWelcomeEmail(
                                    latestB2cPayment.id,
                                    latestB2cPayment.customer_email!
                                  );
                                  await loadProfile(device.id);
                                }}
                                className="inline-flex items-center gap-1 rounded-full border border-[#7dede5]/25 bg-[#7dede5]/10 px-3 py-1.5 text-[11px] font-medium text-[#7dede5] transition hover:bg-[#7dede5]/20 disabled:opacity-40"
                              >
                                <Mail className="h-3 w-3" />
                                Bienvenue
                              </button>
                            )}
                            {onSendVipInvite && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={async () => {
                                  await onSendVipInvite(
                                    latestB2cPayment.id,
                                    latestB2cPayment.customer_email!
                                  );
                                  await loadProfile(device.id);
                                }}
                                className="inline-flex items-center gap-1 rounded-full border border-amber-400/25 bg-amber-400/10 px-3 py-1.5 text-[11px] font-medium text-amber-200 transition hover:bg-amber-400/20 disabled:opacity-40"
                              >
                                <KeyRound className="h-3 w-3" />
                                Offre VIP
                              </button>
                            )}
                            {onOpenCustomEmail && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  onOpenCustomEmail({
                                    paymentId: latestB2cPayment.id,
                                    customerEmail: latestB2cPayment.customer_email!,
                                    macAddress: device.mac_address,
                                    countryCode: device.country_code,
                                    platform: device.platform,
                                    hasZeroPlaylists: totalSources === 0,
                                  })
                                }
                                className="inline-flex items-center gap-1 rounded-full border border-[#40baff]/25 bg-[#40baff]/10 px-3 py-1.5 text-[11px] font-medium text-[#9ce2ff] transition hover:bg-[#40baff]/20 disabled:opacity-40"
                              >
                                <Send className="h-3 w-3" />
                                Écrire
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Linked Support Tickets */}
                    {tickets.length > 0 && (
                      <div className="space-y-1.5 border-t border-white/[0.07] pt-3">
                        <div className="inline-flex items-center gap-1 text-[10px] font-medium uppercase tracking-[0.06em] text-[#8e9bb5]">
                          <MessageSquare className="h-3 w-3" />
                          Tickets support ({tickets.length})
                        </div>
                        <div className="divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.07] bg-black/25">
                          {tickets.map((t) => {
                            const stLabel =
                              t.status === "resolved"
                                ? "Résolu"
                                : t.status === "in_progress"
                                  ? "En cours"
                                  : "Ouvert";
                            const stCls =
                              t.status === "resolved"
                                ? "bg-emerald-500/15 text-emerald-300"
                                : t.status === "in_progress"
                                  ? "bg-[#40baff]/15 text-[#7dede5]"
                                  : "bg-amber-400/15 text-amber-200";
                            const rowContent = (
                              <>
                                <div className="flex min-w-0 flex-1 items-center gap-1.5">
                                  <span className="mac-mono shrink-0 text-[10px] font-semibold text-[#7dede5]">
                                    {t.ticket_code}
                                  </span>
                                  <span title={t.subject} className="min-w-0 truncate text-white">
                                    {t.subject}
                                  </span>
                                </div>
                                <div className="flex shrink-0 items-center gap-1.5">
                                  <span
                                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${stCls}`}
                                  >
                                    {stLabel}
                                  </span>
                                  {onOpenSupportTicket && (
                                    <ExternalLink className="h-3 w-3 text-[#7dede5]/80 transition group-hover:text-[#7dede5]" />
                                  )}
                                </div>
                              </>
                            );
                            if (onOpenSupportTicket) {
                              return (
                                <button
                                  key={t.id}
                                  type="button"
                                  title="Ouvrir cette conversation dans la Messagerie (IA & traduction)"
                                  onClick={() => onOpenSupportTicket(t.id, t.ticket_code)}
                                  className="group flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-[11px] transition hover:bg-white/[0.06]"
                                >
                                  {rowContent}
                                </button>
                              );
                            }
                            return (
                              <div
                                key={t.id}
                                className="flex items-center justify-between gap-2 px-3 py-2 text-[11px]"
                              >
                                {rowContent}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Bonus Pass VIP Claim Card */}
                {vipBonus && (
                  <div className="space-y-3 rounded-2xl border border-amber-300/25 bg-amber-400/[0.06] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Gift className="h-4 w-4 shrink-0 text-amber-300" />
                        <span className="text-xs font-semibold text-white">
                          Bonus Pass VIP (
                          {Number(vipBonus.duration_hours || 24) >= 720
                            ? `${Math.round(Number(vipBonus.duration_hours) / 720)} mois · ${vipBonus.duration_hours} h`
                            : `${vipBonus.duration_hours || 24} h`}
                          )
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                            vipBonus.status === "pending"
                              ? "bg-amber-400/20 text-amber-200"
                              : vipBonus.status === "active"
                                ? "bg-emerald-400/20 text-emerald-200"
                                : "bg-white/10 text-[#8e9bb5]"
                          }`}
                        >
                          {vipBonus.status === "pending"
                            ? "À activer"
                            : vipBonus.status === "active"
                              ? "Actif"
                              : "Terminé"}
                        </span>
                        <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] uppercase text-[#c5d9e8]">
                          {vipBonus.lang}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-0.5 text-[11px] text-[#c5d9e8]">
                      <div>
                        Mail : <strong className="text-white">{vipBonus.contact_email}</strong>
                      </div>
                      {vipBonus.ends_at && (
                        <div className="text-[#8e9bb5]">
                          Fin prévue :{" "}
                          {new Date(vipBonus.ends_at).toLocaleString("fr-FR", {
                            dateStyle: "short",
                            timeStyle: "short",
                          })}
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <button
                        type="button"
                        disabled={bonusBusy !== null}
                        onClick={() => handleVipBonusAction(24)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#060911] transition hover:bg-white/90 disabled:opacity-50"
                      >
                        {bonusBusy === "activate_24" ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Check className="h-3.5 w-3.5" />
                        )}
                        {vipBonus.status === "pending"
                          ? "Activer 24 h (Mail + Message VIP)"
                          : "Prolonger +24 h (Mail + Message VIP)"}
                      </button>
                      <p className="text-[10px] text-[#8e9bb5]">
                        {vipBonus.status === "pending"
                          ? "Démarre le compteur 24 h, envoie le mail et ouvre la discussion VIP ("
                          : "Ajoute 24 h à l'échéance actuelle, envoie le mail et ouvre la discussion VIP ("}
                        {(vipBonus.lang || "fr").toUpperCase()}).
                      </p>
                    </div>
                  </div>
                )}

                {/* Direct VIP Message Composer */}
                {(() => {
                  const preferredTicket =
                    tickets.find((t) => t.status === "open" || t.status === "in_progress") ||
                    tickets[0] ||
                    null;
                  return (
                    <div className="rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#7dede5]/15 text-[#7dede5]">
                            <MessageSquare className="h-3.5 w-3.5" />
                          </span>
                          <span className="text-xs font-semibold text-white">Messagerie VIP</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {onOpenSupportTicket && (
                            <button
                              type="button"
                              disabled={openingVipThread}
                              onClick={() => handleOpenVipThread(preferredTicket)}
                              title={
                                preferredTicket
                                  ? `Ouvrir ${preferredTicket.ticket_code} dans la Messagerie complète (IA & traduction)`
                                  : "Créer et ouvrir une conversation dans la Messagerie complète (IA & traduction)"
                              }
                              className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.14] bg-white/[0.06] px-3 py-1 text-[11px] font-medium text-white transition hover:border-[#7dede5]/40 hover:bg-[#7dede5]/15 hover:text-[#7dede5] disabled:opacity-50"
                            >
                              {openingVipThread ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <ExternalLink className="h-3 w-3" />
                              )}
                              Ouvrir
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setVipMsgOpen((v) => !v)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[#7dede5]/25 bg-[#7dede5]/10 px-3 py-1 text-[11px] font-medium text-[#7dede5] transition hover:bg-[#7dede5]/20"
                          >
                            {vipMsgOpen ? <X className="h-3 w-3" /> : <Send className="h-3 w-3" />}
                            {vipMsgOpen ? "Fermer" : "Écrire"}
                          </button>
                        </div>
                      </div>

                      {vipMsgOpen && (
                        <form onSubmit={handleSendVipMessage} className="mt-3 space-y-2">
                          <textarea
                            value={vipMsgText}
                            onChange={(e) => setVipMsgText(e.target.value)}
                            rows={3}
                            maxLength={4000}
                            placeholder="Écrivez votre message (apparaîtra directement dans la messagerie VIP du client)…"
                            className="input-apaz w-full resize-y rounded-xl px-3 py-2 text-xs leading-relaxed"
                          />
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex min-w-0 flex-col gap-0.5">
                              <span className="text-[10px] text-[#8e9bb5]">
                                {tickets.some((t) => t.status === "open" || t.status === "in_progress")
                                  ? "Ajouté à sa conversation VIP ouverte."
                                  : "Ouvre une nouvelle discussion VIP."}
                              </span>
                              {onOpenSupportTicket && (
                                <button
                                  type="button"
                                  disabled={openingVipThread}
                                  onClick={() => handleOpenVipThread(preferredTicket)}
                                  className="inline-flex w-fit items-center gap-1 text-[10px] font-medium text-[#7dede5] hover:underline disabled:opacity-50"
                                >
                                  {openingVipThread ? (
                                    <Loader2 className="h-2.5 w-2.5 animate-spin" />
                                  ) : (
                                    <Sparkles className="h-2.5 w-2.5" />
                                  )}
                                  Ouvrir dans la messagerie (IA & traduction)
                                </button>
                              )}
                            </div>
                            <button
                              type="submit"
                              disabled={sendingVipMsg || vipMsgText.trim().length < 2}
                              className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#7dede5] px-4 py-1.5 text-[11px] font-semibold text-[#02101f] transition hover:bg-[#9af5ee] disabled:opacity-40"
                            >
                              {sendingVipMsg ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Send className="h-3.5 w-3.5" />
                              )}
                              Envoyer
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  );
                })()}

                {/* Note quick edit */}
                <form
                  onSubmit={handleSaveNote}
                  className="space-y-2 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3.5"
                >
                  <label className="text-[10px] font-medium uppercase tracking-[0.06em] text-[#8e9bb5]">
                    Note interne
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      placeholder="Ex. Client fidèle, PS5 salon, payé virement…"
                      maxLength={160}
                      className="input-apaz flex-1 rounded-xl px-3 py-2 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={savingNote || noteInput.trim() === (device.note || "").trim()}
                      className="inline-flex items-center gap-1 rounded-xl border border-white/[0.12] bg-white/[0.06] px-3 py-2 text-xs font-medium text-white transition hover:bg-white/[0.12] disabled:opacity-35"
                    >
                      <Save className="h-3.5 w-3.5" />
                      OK
                    </button>
                  </div>
                </form>

                {/* Existing Playlists */}
                <div className="space-y-2.5 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4">
                  <div className="flex items-center justify-between">
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                      <ListVideo className="h-3.5 w-3.5 text-[#7dede5]" />
                      <span>Playlists portail ({playlists.length})</span>
                    </div>
                    {localCount > 0 && (
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                        Local : {localCount} ({device.local_xtream_count} X ·{" "}
                        {device.local_m3u_count} M)
                      </span>
                    )}
                  </div>

                  {loadingProfile && playlists.length === 0 ? (
                    <div className="flex items-center gap-2 rounded-xl bg-black/20 p-3.5 text-xs text-[#8e9bb5]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#7dede5]" />
                      Chargement des playlists…
                    </div>
                  ) : playlists.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-white/[0.1] bg-black/20 p-3.5 text-center text-[11px] text-[#8e9bb5]">
                      Aucune playlist poussée depuis le panel.
                    </div>
                  ) : (
                    <div className="divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.07] bg-black/25">
                      {playlists.map((pl) => {
                        const isManagedByAdmin = pl.is_locked_by_reseller;
                        const isExpanded = isManagedByAdmin && expandedPlaylistId === pl.id;
                        const creds = playlistCreds[pl.id];
                        const isLoadingCred = loadingPlaylistId === pl.id;
                        const credErr = playlistCredError[pl.id];
                        return (
                          <div key={pl.id} className="transition">
                            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                              {isManagedByAdmin ? (
                                <button
                                  type="button"
                                  onClick={() => handleTogglePlaylist(pl.id)}
                                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                                  title={
                                    isExpanded
                                      ? "Masquer les identifiants"
                                      : "Voir les identifiants (playlist admin)"
                                  }
                                >
                                  <ChevronDown
                                    className={`h-3.5 w-3.5 shrink-0 text-[#8e9bb5] transition-transform ${
                                      isExpanded ? "rotate-180 text-[#7dede5]" : ""
                                    }`}
                                  />
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5">
                                      <span className="truncate text-xs font-semibold text-white">
                                        {pl.name}
                                      </span>
                                      <span className="rounded bg-[#40baff]/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#7dede5]">
                                        {pl.type}
                                      </span>
                                      <span
                                        title="Playlist gérée par l'admin (verrouillée côté client)"
                                        className="inline-flex items-center gap-1 rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-amber-200"
                                      >
                                        <Lock className="h-2.5 w-2.5" />
                                        Admin
                                      </span>
                                    </div>
                                    <div className="truncate text-[11px] text-[#8e9bb5]">
                                      {pl.host_preview}
                                    </div>
                                  </div>
                                </button>
                              ) : (
                                <div className="flex min-w-0 flex-1 items-center gap-2 text-left">
                                  <Lock className="h-3.5 w-3.5 shrink-0 text-emerald-300/80" />
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5">
                                      <span className="truncate text-xs font-semibold text-white/90">
                                        {pl.name}
                                      </span>
                                      <span className="rounded bg-[#40baff]/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#7dede5]">
                                        {pl.type}
                                      </span>
                                      <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-200">
                                        Privée client
                                      </span>
                                    </div>
                                    <div className="truncate text-[11px] text-[#8e9bb5]">
                                      Identifiants chiffrés — gérée par le client
                                    </div>
                                  </div>
                                </div>
                              )}
                              {isManagedByAdmin && (
                                <button
                                  type="button"
                                  disabled={plBusy}
                                  onClick={() => handleDeletePlaylist(pl.id, pl.name)}
                                  title="Supprimer cette playlist"
                                  className="shrink-0 rounded-full p-1.5 text-rose-300/80 transition hover:bg-rose-500/15 hover:text-rose-200 disabled:opacity-40"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>

                            {isExpanded && (
                              <div className="border-t border-white/[0.06] bg-white/[0.02] px-3.5 py-3">
                                {isLoadingCred ? (
                                  <div className="flex items-center gap-2 text-[11px] text-[#8e9bb5]">
                                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#7dede5]" />
                                    Chargement des identifiants…
                                  </div>
                                ) : credErr ? (
                                  <div className="text-[11px] text-rose-300">{credErr}</div>
                                ) : creds ? (
                                  <div className="space-y-2">
                                    {creds.type === "xtream" ? (
                                      <>
                                        {[
                                          { label: "Serveur", field: "server", value: creds.server },
                                          { label: "Utilisateur", field: "user", value: creds.username },
                                          { label: "Mot de passe", field: "pass", value: creds.password },
                                        ].map(({ label, field, value }) => {
                                          const cKey = `${pl.id}-${field}`;
                                          const isCopied = copiedCredKey === cKey;
                                          return (
                                            <div
                                              key={field}
                                              className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-black/30 px-2.5 py-1.5"
                                            >
                                              <div className="min-w-0 flex-1">
                                                <div className="text-[9px] font-medium uppercase tracking-wider text-[#8e9bb5]">
                                                  {label}
                                                </div>
                                                <div className="select-all truncate font-mono text-[11px] text-white">
                                                  {value}
                                                </div>
                                              </div>
                                              <button
                                                type="button"
                                                onClick={() => handleCopyCred(cKey, value)}
                                                title={`Copier ${label.toLowerCase()}`}
                                                className="shrink-0 rounded-md p-1 text-[#8e9bb5] transition hover:bg-white/[0.08] hover:text-white"
                                              >
                                                {isCopied ? (
                                                  <Check className="h-3.5 w-3.5 text-emerald-300" />
                                                ) : (
                                                  <Copy className="h-3.5 w-3.5" />
                                                )}
                                              </button>
                                            </div>
                                          );
                                        })}
                                      </>
                                    ) : (
                                      <div className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-black/30 px-2.5 py-1.5">
                                        <div className="min-w-0 flex-1">
                                          <div className="text-[9px] font-medium uppercase tracking-wider text-[#8e9bb5]">
                                            URL M3U
                                          </div>
                                          <div className="select-all break-all font-mono text-[11px] text-white">
                                            {creds.url}
                                          </div>
                                        </div>
                                        <button
                                          type="button"
                                          onClick={() => handleCopyCred(`${pl.id}-url`, creds.url)}
                                          title="Copier l'URL M3U"
                                          className="shrink-0 rounded-md p-1 text-[#8e9bb5] transition hover:bg-white/[0.08] hover:text-white"
                                        >
                                          {copiedCredKey === `${pl.id}-url` ? (
                                            <Check className="h-3.5 w-3.5 text-emerald-300" />
                                          ) : (
                                            <Copy className="h-3.5 w-3.5" />
                                          )}
                                        </button>
                                      </div>
                                    )}
                                    {pl.is_locked_by_reseller && (
                                      <div className="flex items-center gap-1.5 pt-0.5 text-[10px] text-amber-300/80">
                                        <Lock className="h-3 w-3 shrink-0" />
                                        <span>Verrouillée côté client — visible uniquement ici (admin).</span>
                                      </div>
                                    )}
                                  </div>
                                ) : null}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Add Playlist Form */}
                <form
                  onSubmit={handleAddPlaylist}
                  className="space-y-3 rounded-2xl border border-[#40baff]/20 bg-[#08172d]/60 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">Ajouter une playlist</span>
                    <div className="inline-flex rounded-lg bg-black/35 p-0.5 text-[11px] ring-1 ring-white/[0.06]">
                      <button
                        type="button"
                        onClick={() => setPlType("xtream")}
                        className={`rounded-md px-2.5 py-1 font-medium transition ${
                          plType === "xtream"
                            ? "bg-white/[0.14] text-white"
                            : "text-[#8e9bb5] hover:text-white"
                        }`}
                      >
                        Xtream
                      </button>
                      <button
                        type="button"
                        onClick={() => setPlType("m3u")}
                        className={`rounded-md px-2.5 py-1 font-medium transition ${
                          plType === "m3u"
                            ? "bg-white/[0.14] text-white"
                            : "text-[#8e9bb5] hover:text-white"
                        }`}
                      >
                        M3U
                      </button>
                    </div>
                  </div>

                  <input
                    type="text"
                    required
                    value={plName}
                    onChange={(e) => setPlName(e.target.value)}
                    placeholder="Nom de la playlist (ex. Abonnement Principal)"
                    className="input-apaz w-full rounded-xl px-3 py-2 text-xs"
                  />

                  {plType === "xtream" ? (
                    <>
                      <input
                        type="url"
                        required
                        value={plServer}
                        onChange={(e) => setPlServer(e.target.value)}
                        placeholder="URL serveur (http://serveur.com:8080)"
                        className="input-apaz w-full rounded-xl px-3 py-2 text-xs"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          required
                          value={plUser}
                          onChange={(e) => setPlUser(e.target.value)}
                          placeholder="Utilisateur"
                          className="input-apaz w-full rounded-xl px-3 py-2 text-xs"
                        />
                        <input
                          type="text"
                          required
                          value={plPass}
                          onChange={(e) => setPlPass(e.target.value)}
                          placeholder="Mot de passe"
                          className="input-apaz w-full rounded-xl px-3 py-2 text-xs"
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={plTesting || !plServer.trim() || !plUser.trim() || !plPass}
                          onClick={async () => {
                            setPlTesting(true);
                            setPlTestResult(null);
                            try {
                              const res = await fetch("/api/admin/playlists/test", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  server: plServer.trim(),
                                  username: plUser.trim(),
                                  password: plPass,
                                }),
                              });
                              const json = (await res.json().catch(() => ({}))) as {
                                ok?: boolean;
                                status?: string;
                                active_cons?: string;
                                max_connections?: string;
                                exp_date?: string | null;
                                ms?: number;
                                error?: string | null;
                              };
                              if (json.ok) {
                                const expTxt = json.exp_date
                                  ? ` · exp. ${new Date(json.exp_date).toLocaleDateString("fr-FR")}`
                                  : "";
                                setPlTestResult({
                                  ok: true,
                                  text: `OK · ${json.status} (${json.active_cons}/${json.max_connections})${expTxt} · ${json.ms ?? "?"} ms`,
                                });
                              } else {
                                setPlTestResult({
                                  ok: false,
                                  text: json.error || "Test échoué.",
                                });
                              }
                            } catch {
                              setPlTestResult({
                                ok: false,
                                text: "Erreur réseau lors du test.",
                              });
                            } finally {
                              setPlTesting(false);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-medium text-cyan-200 transition hover:bg-cyan-500/20 disabled:opacity-45"
                        >
                          {plTesting ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Activity className="h-3 w-3" />
                          )}
                          Tester la connexion Xtream
                        </button>
                        {plTestResult && (
                          <span
                            className={`rounded-lg border px-2 py-1 text-[10px] font-medium ${
                              plTestResult.ok
                                ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-200"
                                : "border-rose-400/30 bg-rose-500/10 text-rose-200"
                            }`}
                          >
                            {plTestResult.text}
                          </span>
                        )}
                      </div>
                    </>
                  ) : (
                    <input
                      type="url"
                      required
                      value={plUrl}
                      onChange={(e) => setPlUrl(e.target.value)}
                      placeholder="URL M3U (https://…/playlist.m3u8)"
                      className="input-apaz w-full rounded-xl px-3 py-2 text-xs"
                    />
                  )}

                  <label className="flex cursor-pointer items-center gap-2 text-[11px] text-[#c5d9e8]">
                    <input
                      type="checkbox"
                      checked={plLocked}
                      onChange={(e) => setPlLocked(e.target.checked)}
                      className="h-3.5 w-3.5 accent-[#7dede5]"
                    />
                    <span>
                      Playlist gérée par l&apos;admin (verrouillée côté client, visible et modifiable ici)
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={plBusy}
                    className="btn-apaz inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold"
                  >
                    {plBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                    Envoyer la playlist à cet appareil
                  </button>
                </form>
              </>
            )
          )}
        </div>

        {/* Sticky Frosted Footer Quick Actions */}
        {device && (
          <div className="relative z-10 border-t border-white/[0.08] bg-[#040a16]/85 px-6 py-4 backdrop-blur-xl">
            <div className="grid grid-cols-5 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  handleRunActionAndReload(
                    {
                      action: "activate_1y",
                      mac_address: device.mac_address,
                      app_id: device.app_id,
                    },
                    `${device.mac_address} activé 1 An`
                  )
                }
                className="rounded-xl border border-emerald-400/20 bg-emerald-500/[0.12] py-2.5 text-[11px] font-semibold text-emerald-200 transition hover:bg-emerald-500/[0.22] disabled:opacity-50"
              >
                +1 An
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  handleRunActionAndReload(
                    {
                      action: "activate_lifetime",
                      mac_address: device.mac_address,
                      app_id: device.app_id,
                    },
                    `${device.mac_address} activé À vie`
                  )
                }
                className="rounded-xl border border-[#7dede5]/25 bg-[#7dede5]/[0.12] py-2.5 text-[11px] font-semibold text-[#b8fff9] transition hover:bg-[#7dede5]/[0.22] disabled:opacity-50"
              >
                À Vie
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  handleRunActionAndReload(
                    { action: "extend_trial", device_id: device.id, extra_days: 14 },
                    `Essai prolongé de 14 jours`
                  )
                }
                className="rounded-xl border border-sky-400/20 bg-sky-500/[0.12] py-2.5 text-[11px] font-semibold text-sky-200 transition hover:bg-sky-500/[0.22] disabled:opacity-50"
              >
                +14j
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  handleRunActionAndReload(
                    { action: "extend_trial", device_id: device.id, extra_days: 30 },
                    `Essai prolongé de 30 jours`
                  )
                }
                className="rounded-xl border border-sky-400/20 bg-sky-500/[0.12] py-2.5 text-[11px] font-semibold text-sky-200 transition hover:bg-sky-500/[0.22] disabled:opacity-50"
              >
                +30j
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  handleRunActionAndReload(
                    {
                      action: device.effective_status === "banned" ? "unban" : "ban",
                      device_id: device.id,
                    },
                    device.effective_status === "banned" ? "Appareil débanni" : "Appareil banni"
                  )
                }
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-rose-400/20 bg-rose-500/[0.12] py-2.5 text-[11px] font-semibold text-rose-200 transition hover:bg-rose-500/[0.22] disabled:opacity-50"
              >
                <Ban className="h-3 w-3" />
                {device.effective_status === "banned" ? "Déban." : "Bannir"}
              </button>
            </div>
            {vipMfaEnabled && (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (!window.confirm("Réinitialiser la 2FA Google Authenticator de ce membre VIP ?")) return;
                  void handleRunActionAndReload(
                    { action: "reset_vip_mfa", device_id: device.id },
                    "2FA VIP réinitialisée pour cet appareil"
                  );
                }}
                className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-400/25 bg-amber-400/[0.08] py-2 text-[11px] font-medium text-amber-200 transition hover:bg-amber-400/[0.16] disabled:opacity-50"
              >
                Réinitialiser la 2FA VIP (téléphone perdu)
              </button>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}

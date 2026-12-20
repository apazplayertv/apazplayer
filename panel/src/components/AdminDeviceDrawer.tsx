"use client";

import { useCallback, useEffect, useState } from "react";
import { stripContactFromNote } from "@/lib/device-contact";
import {
  AlertCircle,
  Ban,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  KeyRound,
  ListVideo,
  Loader2,
  Lock,
  Mail,
  MessageSquare,
  Phone,
  Plus,
  Save,
  Send,
  Trash2,
  Tv,
  User,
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
}

interface PortalPlaylistItem {
  id: string;
  name: string;
  type: "m3u" | "xtream";
  host_preview: string;
  is_locked_by_reseller: boolean;
  created_at: string;
}

interface ProfilePaymentItem {
  id: string;
  provider: string;
  kind: string;
  amount_cents: number;
  currency: string;
  status: string;
  credits_amount: number;
  customer_email: string | null;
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

interface ProfileVipCodeItem {
  id: string;
  code: string;
  uses_count: number;
  max_uses: number | null;
  expires_at: string | null;
  revoked: boolean;
  last_used_at: string | null;
  created_at: string;
}

interface ProfileComms {
  welcome_sent_at: string | null;
  vip_invite_sent_at: string | null;
  custom_email_sent_at?: string | null;
}

interface ProfileVipActivity {
  login_count: number;
  last_login_at: string | null;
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
}: AdminDeviceDrawerProps) {
  const [loadedDevice, setLoadedDevice] = useState<DrawerDevice | null>(null);
  const [customerEmail, setCustomerEmail] = useState<string | null>(null);
  const [memberContact, setMemberContact] = useState<{
    email: string | null;
    name: string | null;
    phone: string | null;
  }>({ email: null, name: null, phone: null });
  const [playlists, setPlaylists] = useState<PortalPlaylistItem[]>([]);
  const [payments, setPayments] = useState<ProfilePaymentItem[]>([]);
  const [tickets, setTickets] = useState<ProfileTicketItem[]>([]);
  const [vipCodes, setVipCodes] = useState<ProfileVipCodeItem[]>([]);
  const [comms, setComms] = useState<ProfileComms>({
    welcome_sent_at: null,
    vip_invite_sent_at: null,
  });
  const [vipActivity, setVipActivity] = useState<ProfileVipActivity>({
    login_count: 0,
    last_login_at: null,
  });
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

  // Add playlist form
  const [plType, setPlType] = useState<"xtream" | "m3u">("xtream");
  const [plName, setPlName] = useState("");
  const [plUrl, setPlUrl] = useState("");
  const [plServer, setPlServer] = useState("");
  const [plUser, setPlUser] = useState("");
  const [plPass, setPlPass] = useState("");
  const [plLocked, setPlLocked] = useState(false);

  const device = loadedDevice || initialDevice;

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
      setVipCodes(Array.isArray(json.vip_codes) ? json.vip_codes : []);
      setComms(json.comms || { welcome_sent_at: null, vip_invite_sent_at: null });
      setVipActivity(json.vip_activity || { login_count: 0, last_login_at: null });
    } catch {
      setProfileError("Erreur réseau lors du chargement de la fiche.");
    } finally {
      setLoadingProfile(false);
    }
  }, []);

  useEffect(() => {
    if (!deviceId) {
      setLoadedDevice(null);
      return;
    }
    setLoadedDevice(null);
    setCustomerEmail(null);
    setMemberContact({ email: null, name: null, phone: null });
    setPlaylists([]);
    setPayments([]);
    setTickets([]);
    setVipCodes([]);
    setComms({ welcome_sent_at: null, vip_invite_sent_at: null });
    setVipActivity({ login_count: 0, last_login_at: null });
    setNoteInput(stripContactFromNote(initialDevice?.note || ""));
    setFeedback(null);
    setPlName("");
    setPlUrl("");
    setPlServer("");
    setPlUser("");
    setPlPass("");
    loadProfile(deviceId);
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
        setPlUser("");
        setPlPass("");
        await loadProfile(device.id);
        await onDeviceUpdated();
      }
    } finally {
      setPlBusy(false);
    }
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
  const localCount = device ? Number(device.local_sources_count || 0) : 0;
  const totalSources = portalCount + localCount;
  const latestB2cPayment = payments.find(
    (p) =>
      p.status === "completed" &&
      (p.kind === "b2c_1y" || p.kind === "b2c_lifetime") &&
      Boolean(p.customer_email)
  );

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-[#020814]/70 backdrop-blur-sm transition-opacity"
      />

      {/* Slide-over panel */}
      <aside className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-[#40baff]/25 bg-[#061226]/95 shadow-2xl backdrop-blur-xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 p-5">
          <div className="min-w-0 space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="mac-mono truncate text-base font-extrabold text-white">
                {device ? device.mac_address : "Chargement…"}
              </span>
              {device && (
                <button
                  type="button"
                  onClick={handleCopyMac}
                  title="Copier l'adresse MAC"
                  className="rounded-lg border border-white/10 bg-white/5 p-1 text-[#8e9bb5] transition hover:bg-white/10 hover:text-white"
                >
                  {copiedMac ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              )}
            </div>

            {memberContact.name && (
              <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                <User className="h-3.5 w-3.5 shrink-0 text-[#7dede5]" />
                <span className="truncate">{memberContact.name}</span>
              </div>
            )}

            {customerEmail && (
              <div className="flex items-center gap-1.5 text-xs text-[#7dede5]">
                <Mail className="h-3.5 w-3.5 shrink-0" />
                <a
                  href={`mailto:${encodeURIComponent(customerEmail)}`}
                  className="truncate font-semibold hover:underline"
                >
                  {customerEmail}
                </a>
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  title="Copier l'e-mail client"
                  className="rounded-md border border-white/10 bg-white/5 p-0.5 text-[#8e9bb5] transition hover:bg-white/10 hover:text-white"
                >
                  {copiedEmail ? (
                    <Check className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                </button>
              </div>
            )}

            {memberContact.phone && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-emerald-300">
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Phone className="h-3.5 w-3.5 shrink-0" />
                  {memberContact.phone}
                </span>
                {memberContact.phone.replace(/\D/g, "").length >= 7 && (
                  <a
                    href={`https://wa.me/${memberContact.phone.replace(/\D/g, "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-md border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-200 transition hover:bg-emerald-500/25"
                  >
                    WhatsApp
                  </a>
                )}
              </div>
            )}

            {device && (
              <>
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <StatusBadge status={device.effective_status} />
                  {device.member_code && (
                    <button
                      type="button"
                      onClick={handleCopyMemberCode}
                      title="Cliquer pour copier le Code Membre"
                      className="inline-flex items-center gap-1 rounded-md border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-200 transition hover:bg-amber-400/20"
                    >
                      <KeyRound className="h-3 w-3" />
                      {device.member_code}
                      {copiedCode ? (
                        <Check className="h-3 w-3 text-emerald-400" />
                      ) : (
                        <Copy className="h-2.5 w-2.5 opacity-70" />
                      )}
                    </button>
                  )}
                  <span className="inline-flex items-center gap-1 rounded-md bg-white/5 px-2 py-0.5 text-[11px] font-semibold text-[#c5d9e8]">
                    <Tv className="h-3 w-3 text-[#7dede5]" />
                    {platLabel}
                    {device.app_version ? ` v${device.app_version}` : ""}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#8e9bb5]">
                  <span>
                    {countryCodeToFlag(device.country_code)}{" "}
                    {[device.city, device.country_code].filter(Boolean).join(", ") ||
                      "En attente de reconnexion"}
                  </span>
                  <span>·</span>
                  <span>Vu {formatRelativeSeen(device.last_seen_at)}</span>
                  <span>·</span>
                  <span>×{device.handshake_count || 1} ouv.</span>
                </div>
                {device.device_model && (
                  <div className="text-[11px] text-[#8e9bb5]">{device.device_model}</div>
                )}
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="rounded-xl border border-white/10 bg-white/5 p-2 text-[#8e9bb5] transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {profileError && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
              {profileError}
            </div>
          )}

          {feedback && (
            <div
              className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                feedback.kind === "ok"
                  ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-200"
                  : "border-rose-500/30 bg-rose-500/10 text-rose-200"
              }`}
            >
              {feedback.text}
            </div>
          )}

          {!device && loadingProfile ? (
            <div className="flex items-center justify-center gap-2 py-12 text-xs text-[#8e9bb5]">
              <Loader2 className="h-4 w-4 animate-spin text-[#7dede5]" />
              Chargement de la fiche client…
            </div>
          ) : (
            device && (
              <>
                {/* Usage & Playlists Status Summary */}
                <div
                  className={`rounded-2xl border p-3.5 ${
                    totalSources > 0
                      ? "border-emerald-400/30 bg-emerald-500/[0.08]"
                      : "border-amber-400/30 bg-amber-500/[0.08]"
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {totalSources > 0 ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    ) : (
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                    )}
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="text-xs font-bold text-white">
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
                                {localCount} en local dans l&apos;app ({device.local_xtream_count}{" "}
                                Xtream · {device.local_m3u_count} M3U)
                              </span>
                            )}
                          </>
                        ) : (
                          "Le client n'a encore ajouté aucune playlist (ni via le portail, ni en local dans l'application)."
                        )}
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 pt-0.5 text-[10px] text-[#8e9bb5]">
                        {device.license_activated_at && (
                          <span>Activé le {formatDateFr(device.license_activated_at)}</span>
                        )}
                        <span>Dernière ouverture : {formatRelativeSeen(device.last_seen_at)}</span>
                        {vipActivity.login_count > 0 && (
                          <span className="font-semibold text-amber-200">
                            ★ Espace VIP consulté (×{vipActivity.login_count} ·{" "}
                            {formatRelativeSeen(vipActivity.last_login_at)})
                          </span>
                        )}
                      </div>
                      {totalSources === 0 &&
                        latestB2cPayment &&
                        latestB2cPayment.customer_email &&
                        onOpenCustomEmail && (
                          <div className="pt-2">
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
                                })
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/45 bg-amber-400/15 px-3 py-1.5 text-[11px] font-bold text-amber-100 transition hover:bg-amber-400/25"
                            >
                              <Send className="h-3 w-3" />
                              Proposer de l&apos;aide par e-mail
                            </button>
                          </div>
                        )}
                    </div>
                  </div>
                </div>

                {/* Payments & Customer Follow-up */}
                {(payments.length > 0 || vipCodes.length > 0 || tickets.length > 0) && (
                  <div className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.02] p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
                        <CreditCard className="h-4 w-4 text-[#7dede5]" />
                        <span>Historique &amp; Suivi client</span>
                      </div>
                      {loadingProfile && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-[#7dede5]" />
                      )}
                    </div>

                    {payments.length > 0 && (
                      <div className="space-y-1.5">
                        {payments.map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#040d1c]/70 px-3 py-2 text-[11px]"
                          >
                            <div className="min-w-0">
                              <div className="font-semibold text-white">
                                {p.kind === "b2c_lifetime"
                                  ? "Licence À Vie"
                                  : p.kind === "b2c_1y"
                                    ? "Licence 1 An"
                                    : `Pack ${p.credits_amount} crédits`}
                                <span className="ml-1.5 uppercase text-[#8e9bb5]">
                                  · {p.provider}
                                </span>
                              </div>
                              <div className="text-[10px] text-[#8e9bb5]">
                                {formatDateFr(p.completed_at || p.created_at)}
                                {p.status !== "completed" ? ` · ${p.status}` : ""}
                              </div>
                            </div>
                            <span className="shrink-0 font-bold text-emerald-300">
                              {formatMoney(p.amount_cents, p.currency)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Quick Email / VIP Actions & Status */}
                    {latestB2cPayment && latestB2cPayment.customer_email && (
                      <div className="space-y-2 border-t border-white/10 pt-2.5">
                        <div className="flex flex-wrap gap-1.5 text-[10px]">
                          <span
                            className={`rounded-full px-2 py-0.5 font-semibold ${
                              comms.welcome_sent_at
                                ? "bg-emerald-500/15 text-emerald-300"
                                : "bg-white/5 text-[#8e9bb5]"
                            }`}
                          >
                            {comms.welcome_sent_at
                              ? `Bienvenue envoyé (${formatDateFr(comms.welcome_sent_at)})`
                              : "Bienvenue non envoyé"}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 font-semibold ${
                              comms.vip_invite_sent_at
                                ? "bg-amber-400/15 text-amber-200"
                                : "bg-white/5 text-[#8e9bb5]"
                            }`}
                          >
                            {comms.vip_invite_sent_at
                              ? `VIP envoyé (${formatDateFr(comms.vip_invite_sent_at)})`
                              : "Offre VIP non envoyée"}
                          </span>
                          {comms.custom_email_sent_at && (
                            <span className="rounded-full bg-[#40baff]/15 px-2 py-0.5 font-semibold text-[#9ce2ff]">
                              Message envoyé ({formatDateFr(comms.custom_email_sent_at)})
                            </span>
                          )}
                        </div>
                        {(onSendWelcomeEmail || onSendVipInvite || onOpenCustomEmail) && (
                          <div className="flex flex-wrap gap-2">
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
                                className="inline-flex items-center gap-1 rounded-lg border border-[#7dede5]/30 bg-[#7dede5]/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#7dede5] transition hover:bg-[#7dede5]/20 disabled:opacity-40"
                              >
                                <Mail className="h-3 w-3" />
                                Envoyer Bienvenue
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
                                className="inline-flex items-center gap-1 rounded-lg border border-amber-400/35 bg-amber-400/12 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200 transition hover:bg-amber-400/22 disabled:opacity-40"
                              >
                                <KeyRound className="h-3 w-3" />
                                Envoyer Offre VIP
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
                                className="inline-flex items-center gap-1 rounded-lg border border-[#40baff]/35 bg-[#40baff]/12 px-2.5 py-1.5 text-[11px] font-semibold text-[#9ce2ff] transition hover:bg-[#40baff]/22 disabled:opacity-40"
                              >
                                <Send className="h-3 w-3" />
                                Écrire un message
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* VIP Codes */}
                    {vipCodes.length > 0 && (
                      <div className="space-y-1.5 border-t border-white/10 pt-2.5">
                        <div className="text-[10px] font-semibold uppercase tracking-wider text-[#8e9bb5]">
                          Codes VIP ({vipCodes.length})
                        </div>
                        {vipCodes.map((v) => (
                          <div
                            key={v.id}
                            className="flex items-center justify-between gap-2 rounded-xl border border-amber-400/20 bg-amber-400/[0.05] px-3 py-1.5 text-[11px]"
                          >
                            <span className="mac-mono font-bold text-amber-200">{v.code}</span>
                            <span className="text-[10px] text-[#c5d9e8]">
                              {v.revoked
                                ? "Révoqué"
                                : `${v.uses_count} util.${v.last_used_at ? ` · ${formatRelativeSeen(v.last_used_at)}` : ""}`}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Linked Support Tickets */}
                    {tickets.length > 0 && (
                      <div className="space-y-1.5 border-t border-white/10 pt-2.5">
                        <div className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#8e9bb5]">
                          <MessageSquare className="h-3 w-3" />
                          Tickets support ({tickets.length})
                        </div>
                        {tickets.map((t) => (
                          <div
                            key={t.id}
                            className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#040d1c]/70 px-3 py-1.5 text-[11px]"
                          >
                            <div className="min-w-0">
                              <span className="mac-mono mr-1.5 text-[10px] font-bold text-[#7dede5]">
                                {t.ticket_code}
                              </span>
                              <span className="truncate text-white">{t.subject}</span>
                            </div>
                            <span className="shrink-0 rounded-full bg-white/5 px-2 py-0.5 text-[10px] text-[#c5d9e8]">
                              {t.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Note quick edit */}
                <form onSubmit={handleSaveNote} className="space-y-1.5">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-[#8e9bb5]">
                    Note client / repère
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={noteInput}
                      onChange={(e) => setNoteInput(e.target.value)}
                      placeholder="Ex. Client VIP, PS5 salon, Test…"
                      maxLength={160}
                      className="input-apaz flex-1 rounded-xl px-3 py-2 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={savingNote || noteInput.trim() === (device.note || "").trim()}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#7dede5]/30 bg-[#7dede5]/10 px-3 py-2 text-xs font-semibold text-[#7dede5] transition hover:bg-[#7dede5]/20 disabled:opacity-35"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Enregistrer
                    </button>
                  </div>
                </form>

                {/* Existing Playlists */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
                      <ListVideo className="h-4 w-4 text-[#7dede5]" />
                      <span>Playlists portail ({playlists.length})</span>
                    </div>
                    {localCount > 0 && (
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                        Local : {localCount} ({device.local_xtream_count} Xtream ·{" "}
                        {device.local_m3u_count} M3U)
                      </span>
                    )}
                  </div>

                  {loadingProfile && playlists.length === 0 ? (
                    <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.02] p-4 text-xs text-[#8e9bb5]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#7dede5]" />
                      Chargement des playlists…
                    </div>
                  ) : playlists.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] p-4 text-center text-xs text-[#8e9bb5]">
                      Aucune playlist poussée depuis le panel sur cet appareil.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {playlists.map((pl) => (
                        <div
                          key={pl.id}
                          className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-xs font-bold text-white">
                                {pl.name}
                              </span>
                              <span className="rounded bg-[#40baff]/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#7dede5]">
                                {pl.type}
                              </span>
                              {pl.is_locked_by_reseller && (
                                <span title="Verrouillée côté client">
                                  <Lock className="h-3 w-3 text-amber-300" />
                                </span>
                              )}
                            </div>
                            <div className="truncate text-[11px] text-[#8e9bb5]">
                              {pl.host_preview}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={plBusy}
                            onClick={() => handleDeletePlaylist(pl.id, pl.name)}
                            title="Supprimer cette playlist"
                            className="rounded-lg bg-rose-500/10 p-1.5 text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-40"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Add Playlist Form */}
                <form
                  onSubmit={handleAddPlaylist}
                  className="space-y-3 rounded-2xl border border-[#40baff]/25 bg-[#081933]/70 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white">Ajouter une playlist</span>
                    <div className="inline-flex rounded-xl border border-white/10 bg-[#040d1c] p-0.5 text-[11px]">
                      <button
                        type="button"
                        onClick={() => setPlType("xtream")}
                        className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                          plType === "xtream"
                            ? "bg-[#40baff]/25 text-white"
                            : "text-[#8e9bb5] hover:text-white"
                        }`}
                      >
                        Xtream
                      </button>
                      <button
                        type="button"
                        onClick={() => setPlType("m3u")}
                        className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                          plType === "m3u"
                            ? "bg-[#40baff]/25 text-white"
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
                    <span>Verrouiller (non modifiable par le client)</span>
                  </label>

                  <button
                    type="submit"
                    disabled={plBusy}
                    className="btn-apaz inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold"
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

        {/* Footer quick license actions */}
        {device && (
          <div className="border-t border-white/10 bg-[#040d1c]/80 p-4">
            <div className="mb-2 flex items-center justify-between text-[11px] text-[#8e9bb5]">
              <span>Expiration</span>
              <strong className="text-[#c5d9e8]">
                {device.effective_status === "active_lifetime"
                  ? "À vie"
                  : formatDateFr(device.license_expires_at || device.trial_ends_at)}
              </strong>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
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
                className="rounded-xl bg-emerald-500/15 py-2 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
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
                className="rounded-xl bg-[#7dede5]/15 py-2 text-[11px] font-semibold text-[#7dede5] transition hover:bg-[#7dede5]/25"
              >
                À Vie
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
                className="rounded-xl bg-sky-500/15 py-2 text-[11px] font-semibold text-sky-300 transition hover:bg-sky-500/25"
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
                className="inline-flex items-center justify-center gap-1 rounded-xl bg-rose-500/15 py-2 text-[11px] font-semibold text-rose-300 transition hover:bg-rose-500/25"
              >
                <Ban className="h-3 w-3" />
                {device.effective_status === "banned" ? "Déban." : "Bannir"}
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}

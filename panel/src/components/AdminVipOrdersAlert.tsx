"use client";

import { useState } from "react";
import { CountryFlag } from "@/components/CountryFlag";
import {
  Bell,
  BellOff,
  BellRing,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Eye,
  Gift,
  Loader2,
  Mail,
  MailX,
  MapPin,
  MessageSquare,
  Package,
  Phone,
  Tv,
  User,
  Volume2,
  VolumeX,
  XCircle,
} from "lucide-react";
import { formatPrice } from "@/components/StatusBadge";

export interface AdminVipOrder {
  ticket_id: string;
  ticket_code: string;
  subject: string;
  status: string;
  unread_by_admin: boolean;
  email: string | null;
  contact_name?: string | null;
  contact_phone?: string | null;
  order_kind?: "boutique" | "vip" | null;
  payment_id?: string | null;
  stripe_auth_status?: "requires_capture" | "captured" | "cancelled" | null;
  stripe_authorized_at?: string | null;
  mac_address: string | null;
  platform: string | null;
  device_id: string | null;
  country_code?: string | null;
  city?: string | null;
  panel_bouquet: string | null;
  preferred_bouquet_label?: string | null;
  detected_country?: string | null;
  plan_id: string | null;
  plan_label: string | null;
  include_adult: boolean;
  price_cents: number | null;
  payment_method: string | null;
  stripe_paid: boolean;
  stripe_paid_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminVipBonusClaim {
  id: string;
  device_id: string | null;
  mac_address: string;
  member_code: string;
  contact_name: string;
  contact_email: string;
  contact_phone: string | null;
  country_code?: string | null;
  city?: string | null;
  lang: string;
  status: string;
  claimed_at: string;
}

export interface AdminVipBonusFollowup {
  id: string;
  device_id: string | null;
  mac_address: string;
  member_code: string;
  contact_name: string;
  contact_email: string;
  contact_phone: string | null;
  country_code?: string | null;
  city?: string | null;
  lang: string;
  status: string;
  duration_hours?: number | null;
  claimed_at: string;
  activated_at: string | null;
  ends_at: string | null;
}

function countryCodeToFlag(code: string | null | undefined): string {
  if (!code || code.length !== 2) return "";
  const upper = code.toUpperCase();
  const base = 0x1f1e6;
  return (
    String.fromCodePoint(base + upper.charCodeAt(0) - 65) +
    String.fromCodePoint(base + upper.charCodeAt(1) - 65)
  );
}

function formatLocationLabel(
  city?: string | null,
  countryCode?: string | null
): { code: string | null; text: string } | null {
  const cleanCode = countryCode?.trim().toUpperCase() || null;
  const parts = [city?.trim(), cleanCode].filter(Boolean);
  if (parts.length === 0) return null;
  return {
    code: cleanCode && cleanCode.length === 2 ? cleanCode : null,
    text: parts.join(", "),
  };
}

const PLAN_SHORT: Record<string, string> = {
  sub_1m: "1 mois",
  sub_3m: "3 mois",
  sub_6m: "6 mois",
  sub_12m: "12 mois",
};

let sharedAudioCtx: AudioContext | null = null;

export function unlockOrderAudio(): void {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === "suspended") {
      void sharedAudioCtx.resume().catch(() => {});
    }
  } catch {
    // ignore
  }
}

interface ChimeNote {
  freq: number;
  delay: number;
  dur: number;
  peak: number;
  shimmer?: number;
}

function playMelodicChime(notes: ChimeNote[]): void {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
      sharedAudioCtx = new AudioCtx();
    }
    const ctx = sharedAudioCtx;
    const playNotes = () => {
      try {
        const now = ctx.currentTime;
        const master = ctx.createGain();
        master.gain.setValueAtTime(0.95, now);
        master.connect(ctx.destination);

        for (const n of notes) {
          const start = now + n.delay;

          // Warm fundamental sine tone (soft bell attack, long smooth decay)
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(n.freq, start);
          gain.gain.setValueAtTime(0.0001, start);
          gain.gain.linearRampToValueAtTime(n.peak, start + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.0001, start + n.dur);
          osc.connect(gain);
          gain.connect(master);
          osc.start(start);
          osc.stop(start + n.dur + 0.04);

          // Subtle harmonic shimmer (octave above, gentle triangle) for richness
          const shimmerGainLevel = n.shimmer ?? n.peak * 0.16;
          if (shimmerGainLevel > 0) {
            const harm = ctx.createOscillator();
            const harmGain = ctx.createGain();
            harm.type = "triangle";
            harm.frequency.setValueAtTime(n.freq * 2, start);
            harmGain.gain.setValueAtTime(0.0001, start);
            harmGain.gain.linearRampToValueAtTime(shimmerGainLevel, start + 0.025);
            harmGain.gain.exponentialRampToValueAtTime(0.0001, start + n.dur * 0.65);
            harm.connect(harmGain);
            harmGain.connect(master);
            harm.start(start);
            harm.stop(start + n.dur * 0.7 + 0.04);
          }
        }
      } catch {
        // autoplay blocked or WebAudio unavailable
      }
    };
    if (ctx.state === "suspended") {
      void ctx.resume().then(playNotes).catch(() => {});
    } else {
      playNotes();
    }
  } catch {
    // autoplay blocked or WebAudio unavailable
  }
}

/**
 * Warm, celebratory ascending bell chime (~3.6s) for new VIP pass orders.
 * Two lush phrases in C major 9th so it's unmistakable and pleasant to hear.
 */
export function playOrderNotificationChime(): void {
  playMelodicChime([
    // Phrase 1: warm ascending invitation (C5 -> E5 -> G5 -> B5 -> C6)
    { freq: 523.25, delay: 0.0, dur: 0.95, peak: 0.18 },
    { freq: 659.25, delay: 0.16, dur: 0.95, peak: 0.18 },
    { freq: 783.99, delay: 0.32, dur: 1.05, peak: 0.2 },
    { freq: 987.77, delay: 0.48, dur: 1.05, peak: 0.17 },
    { freq: 1046.5, delay: 0.66, dur: 1.25, peak: 0.21 },

    // Phrase 2: uplifting echo & resonant bell tail (E5 -> G5 -> C6 -> E6)
    { freq: 659.25, delay: 1.55, dur: 1.1, peak: 0.15 },
    { freq: 783.99, delay: 1.73, dur: 1.15, peak: 0.17 },
    { freq: 1046.5, delay: 1.92, dur: 1.35, peak: 0.2 },
    { freq: 1318.51, delay: 2.12, dur: 1.55, peak: 0.16 },
  ]);
}

/**
 * Gentle, unmistakable melodic chime (~3.4s) for incoming support / VIP messages.
 * Two calm harmonic waves in G major so it's pleasant and distinct from VIP orders.
 */
export function playMessageNotificationChime(): void {
  playMelodicChime([
    // Phrase 1: soft rising chord (G4 -> B4 -> D5 -> G5)
    { freq: 392.0, delay: 0.0, dur: 0.95, peak: 0.16 },
    { freq: 493.88, delay: 0.15, dur: 0.95, peak: 0.16 },
    { freq: 587.33, delay: 0.3, dur: 1.05, peak: 0.18 },
    { freq: 783.99, delay: 0.46, dur: 1.15, peak: 0.19 },

    // Phrase 2: warm resolving melody (A4 -> D5 -> F#5 -> A5 -> G5)
    { freq: 440.0, delay: 1.35, dur: 0.95, peak: 0.15 },
    { freq: 587.33, delay: 1.51, dur: 1.0, peak: 0.16 },
    { freq: 739.99, delay: 1.67, dur: 1.05, peak: 0.17 },
    { freq: 880.0, delay: 1.84, dur: 1.15, peak: 0.17 },
    { freq: 783.99, delay: 2.04, dur: 1.4, peak: 0.19 },
  ]);
}

/**
 * Crisp, bright triple-note chime (~1.8s) for real-time VIP Pass catalogue views.
 * Distinct from VIP orders (warm C major) and incoming messages (calm G major).
 */
export function playCatalogueNotificationChime(): void {
  playMelodicChime([
    // Phrase 1: light, curious sparkle (F5 -> A5 -> C6)
    { freq: 698.46, delay: 0.0, dur: 0.55, peak: 0.15 },
    { freq: 880.0, delay: 0.12, dur: 0.55, peak: 0.16 },
    { freq: 1046.5, delay: 0.25, dur: 0.75, peak: 0.17 },
    // Phrase 2: quick attentive echo (F5 -> C6)
    { freq: 698.46, delay: 0.78, dur: 0.5, peak: 0.12 },
    { freq: 1046.5, delay: 0.92, dur: 0.85, peak: 0.15 },
  ]);
}

/** Soft, melodic ascending chime for new device arrivals (uses the globally unlocked AudioContext). */
export function playDeviceArrivalChime(): void {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!sharedAudioCtx || sharedAudioCtx.state === "closed") {
      sharedAudioCtx = new AudioCtx();
    }
    const ctx = sharedAudioCtx;
    const playNotes = () => {
      try {
        const now = ctx.currentTime;
        // Gentle E-major warm chime (E5 -> G#5 -> B5 -> E6)
        const notes = [
          { freq: 659.25, delay: 0, dur: 0.42, peak: 0.14 },
          { freq: 830.61, delay: 0.11, dur: 0.45, peak: 0.14 },
          { freq: 987.77, delay: 0.22, dur: 0.52, peak: 0.15 },
          { freq: 1318.51, delay: 0.34, dur: 0.68, peak: 0.11 },
        ];
        for (const n of notes) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(n.freq, now + n.delay);
          gain.gain.setValueAtTime(0.0001, now + n.delay);
          gain.gain.linearRampToValueAtTime(n.peak, now + n.delay + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + n.delay + n.dur);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + n.delay);
          osc.stop(now + n.delay + n.dur + 0.02);
        }
      } catch {
        // autoplay blocked or WebAudio unavailable
      }
    };
    if (ctx.state === "suspended") {
      void ctx.resume().then(playNotes).catch(() => {});
    } else {
      playNotes();
    }
  } catch {
    // autoplay blocked or WebAudio unavailable
  }
}

function formatAge(iso: string): string {
  const diffMin = Math.floor((Date.now() - Date.parse(iso)) / 60_000);
  if (!Number.isFinite(diffMin) || diffMin < 1) return "À l'instant";
  if (diffMin < 60) return `Il y a ${diffMin} min`;
  const h = Math.floor(diffMin / 60);
  if (h < 24) return `Il y a ${h} h`;
  const d = Math.floor(h / 24);
  return `Il y a ${d} j`;
}

export function AdminVipOrdersAlert({
  orders,
  bonusClaims = [],
  bonusFollowups = [],
  pendingPaypalCount,
  notifPermission,
  soundEnabled,
  onEnableNotifications,
  onToggleSound,
  onOpenDevice,
  onOpenSupport,
  onOpenPayments,
  onMarkActivated,
  onCaptureStripe,
  onCancelStripeAuth,
  onActivateBonusClaim,
  onMarkBonusActivated,
  onCancelBonusClaim,
  onSendBonusFollowup,
  onDismissBonusFollowup,
}: {
  orders: AdminVipOrder[];
  bonusClaims?: AdminVipBonusClaim[];
  bonusFollowups?: AdminVipBonusFollowup[];
  pendingPaypalCount: number;
  notifPermission: NotificationPermission | "unsupported";
  soundEnabled: boolean;
  onEnableNotifications: () => void;
  onToggleSound: () => void;
  onOpenDevice: (deviceId: string) => void;
  onOpenSupport: (ticketId?: string) => void;
  onOpenPayments: () => void;
  onMarkActivated: (
    ticketId: string,
    ticketCode: string,
    options?: { notifyEmail?: boolean }
  ) => Promise<void>;
  onCaptureStripe?: (paymentId: string, ticketCode: string) => Promise<void>;
  onCancelStripeAuth?: (paymentId: string, ticketCode: string) => Promise<void>;
  onActivateBonusClaim?: (claimId: string, name: string) => Promise<void>;
  onMarkBonusActivated?: (claimId: string, name: string) => Promise<void>;
  onCancelBonusClaim?: (claimId: string) => Promise<void>;
  onSendBonusFollowup?: (claimId: string, name: string) => Promise<void>;
  onDismissBonusFollowup?: (claimId: string) => Promise<void>;
}) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [stripeBusyId, setStripeBusyId] = useState<string | null>(null);
  const [bonusBusyId, setBonusBusyId] = useState<string | null>(null);

  const bonusCount = bonusClaims.length;
  const followupCount = bonusFollowups.length;
  const totalPending = orders.length + pendingPaypalCount + bonusCount + followupCount;
  const paidCount = orders.filter((o) => o.stripe_paid).length;
  const isSupportRequest = (o: AdminVipOrder) =>
    !o.stripe_paid && o.payment_method !== "stripe" && o.payment_method !== "paypal_me";
  const supportReqCount = orders.filter(isSupportRequest).length;
  const isUnpaidOrder = (o: AdminVipOrder) => !o.stripe_paid && !isSupportRequest(o);
  const unpaidCount = orders.filter(isUnpaidOrder).length;
  const readyCount = paidCount + supportReqCount;
  const hasUrgent = readyCount > 0 || pendingPaypalCount > 0 || bonusCount > 0 || followupCount > 0;

  async function handleCopy(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // ignore
    }
  }

  async function handleResolve(o: AdminVipOrder, notifyEmail = true) {
    const isBoutique = o.order_kind === "boutique" || o.ticket_code.startsWith("BON-");
    const unpaidStripe = !o.stripe_paid && o.payment_method === "stripe";
    const emailNote = notifyEmail
      ? "Le client recevra un e-mail de confirmation."
      : "Aucun e-mail ne sera envoyé au client.";
    const msg = isBoutique
      ? `Confirmer que la commande ${o.ticket_code} a bien été expédiée ? ${emailNote}`
      : unpaidStripe
        ? `⚠️ Attention : le paiement Stripe de ${o.ticket_code} (${o.mac_address || "MAC"}) n'est PAS encore confirmé.\n\nVoulez-vous vraiment marquer cette commande comme traitée ? ${emailNote}`
        : `Confirmer que la commande ${o.ticket_code} est traitée ? ${emailNote}`;
    if (!confirm(msg)) {
      return;
    }
    setResolvingId(o.ticket_id);
    try {
      await onMarkActivated(o.ticket_id, o.ticket_code, { notifyEmail });
    } finally {
      setResolvingId(null);
    }
  }

  const controls = (
    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/12 px-2.5 py-1 text-[10.5px] font-bold text-emerald-300 shadow-[0_0_16px_-6px_rgba(52,211,153,0.65)]">
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
        </span>
        Live 20s
      </span>

      <button
        type="button"
        onClick={() => {
          onToggleSound();
          if (!soundEnabled) playOrderNotificationChime();
        }}
        title={soundEnabled ? "Couper le son d'alerte" : "Activer le son d'alerte"}
        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
          soundEnabled
            ? "border-[#7dede5]/35 bg-[#7dede5]/10 text-[#7dede5] hover:bg-[#7dede5]/20"
            : "border-white/12 bg-white/5 text-[#8e9bb5] hover:text-white"
        }`}
      >
        {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
        <span className="hidden sm:inline">{soundEnabled ? "Son actif" : "Son coupé"}</span>
      </button>

      <button
        type="button"
        onClick={() => {
          unlockOrderAudio();
          playOrderNotificationChime();
        }}
        title="Tester la sonnerie de commande Pass VIP (~3,6 s)"
        className="inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-[11px] font-bold text-amber-200 transition hover:bg-amber-400/20"
      >
        <BellRing className="h-3 w-3" />
        <span className="hidden sm:inline">Test VIP</span>
      </button>

      <button
        type="button"
        onClick={() => {
          unlockOrderAudio();
          playMessageNotificationChime();
        }}
        title="Tester la sonnerie de nouveau message (~3,4 s)"
        className="inline-flex items-center gap-1 rounded-full border border-sky-400/30 bg-sky-400/10 px-2.5 py-1 text-[11px] font-bold text-sky-200 transition hover:bg-sky-400/20"
      >
        <MessageSquare className="h-3 w-3" />
        <span className="hidden sm:inline">Test msg</span>
      </button>

      <button
        type="button"
        onClick={() => {
          unlockOrderAudio();
          playCatalogueNotificationChime();
        }}
        title="Tester la sonnerie de consultation catalogue (~1,8 s)"
        className="inline-flex items-center gap-1 rounded-full border border-violet-400/30 bg-violet-400/10 px-2.5 py-1 text-[11px] font-bold text-violet-200 transition hover:bg-violet-400/20"
      >
        <Eye className="h-3 w-3" />
        <span className="hidden sm:inline">Test cat.</span>
      </button>

      {notifPermission === "granted" ? (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/12 px-2.5 py-1 text-[11px] font-bold text-emerald-200">
          <Bell className="h-3.5 w-3.5 text-emerald-300" />
          <span className="hidden sm:inline">Alertes navigateur actives</span>
          <span className="sm:hidden">Alertes ✓</span>
        </span>
      ) : notifPermission === "denied" ? (
        <span
          title="Autorisez les notifications dans les réglages de votre navigateur"
          className="inline-flex items-center gap-1 rounded-full border border-rose-400/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-200"
        >
          <BellOff className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Notifs bloquées</span>
        </span>
      ) : notifPermission === "default" ? (
        <button
          type="button"
          onClick={onEnableNotifications}
          className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/45 bg-amber-400/15 px-3 py-1 text-[11px] font-extrabold text-amber-200 transition hover:bg-amber-400/25"
        >
          <BellRing className="h-3.5 w-3.5" />
          Activer les alertes
        </button>
      ) : null}
    </div>
  );

  // Quiet compact bar when there are zero pending orders
  if (totalPending === 0) {
    return (
      <section className="admin-fade-up admin-glass-card group flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-emerald-400/[0.16] bg-gradient-to-r from-[#091c24]/80 via-[#081224]/75 to-[#08162a]/80 px-5 py-4 backdrop-blur-2xl hover:border-emerald-400/35">
        <div className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-emerald-400/45 to-transparent" />
        <div className="pointer-events-none absolute -left-8 top-1/2 h-24 w-24 -translate-y-1/2 rounded-full bg-emerald-400/12 blur-2xl" />
        <div className="relative flex items-center gap-3.5">
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-emerald-400/25 bg-emerald-400/12 text-emerald-300 shadow-[0_0_22px_-4px_rgba(52,211,153,0.5)] transition-transform duration-300 group-hover:scale-105">
            <Bell className="h-4 w-4" />
          </div>
          <div>
            <div className="text-xs font-semibold tracking-tight text-white sm:text-sm">
              Commandes Pass VIP en direct
            </div>
            <div className="text-[11px] text-[#8e9bb5]">
              Aucune commande en attente — vous serez alerté dès qu&apos;un client commande un Pass VIP (3, 6 ou 12 mois).
            </div>
          </div>
        </div>
        <div className="relative">{controls}</div>
      </section>
    );
  }

  return (
    <section
      className={`relative overflow-hidden rounded-3xl border-2 p-4 sm:p-6 ${
        hasUrgent
          ? "border-amber-400/60 bg-gradient-to-br from-amber-500/[0.14] via-[#091428]/95 to-emerald-500/[0.12] shadow-[0_20px_60px_-20px_rgba(251,191,36,0.45)]"
          : "border-white/15 bg-gradient-to-br from-slate-800/40 via-[#091428]/95 to-slate-900/60"
      }`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/12 pb-3.5">
        <div className="flex items-center gap-3">
          <div
            className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ring-1 ${
              hasUrgent
                ? "bg-amber-400/20 text-amber-300 ring-amber-400/45"
                : "bg-white/8 text-[#8e9bb5] ring-white/15"
            }`}
          >
            <BellRing className={`h-5 w-5 ${hasUrgent ? "animate-bounce" : ""}`} />
            <span
              className={`absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full px-1 text-[10px] font-extrabold text-white shadow ${
                hasUrgent ? "bg-rose-500" : "bg-slate-600"
              }`}
            >
              {totalPending}
            </span>
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-extrabold text-white sm:text-lg">
                {readyCount > 0 && bonusCount > 0
                  ? `${readyCount + bonusCount} demandes Pass VIP en direct`
                  : readyCount > 0
                    ? `${readyCount} commande${readyCount > 1 ? "s" : ""} Boutique en direct`
                    : bonusCount > 0
                      ? `${bonusCount} demande${bonusCount > 1 ? "s" : ""} d'essai Pass VIP 24 h`
                      : followupCount > 0
                        ? `${followupCount} suivi${followupCount > 1 ? "s" : ""} Pass VIP 24 h à relancer`
                        : pendingPaypalCount > 0
                          ? `${pendingPaypalCount} paiement${pendingPaypalCount > 1 ? "s" : ""} PayPal.Me à valider`
                          : `${unpaidCount} commande${unpaidCount > 1 ? "s" : ""} en attente`}
              </h2>
              {bonusCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-300 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#140e02]">
                  <Gift className="h-3 w-3" />
                  {bonusCount} essai{bonusCount > 1 ? "s" : ""} 24 h · Sur demande
                </span>
              )}
              {followupCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#7dede5] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#02101f]">
                  <Clock className="h-3 w-3" />
                  {followupCount} suivi{followupCount > 1 ? "s" : ""} · +24 h écoulées
                </span>
              )}
              {supportReqCount > 0 && (
                <span className="rounded-full bg-[#7dede5] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#02101f]">
                  {supportReqCount} par message · Support
                </span>
              )}
              {paidCount > 0 && (
                <span className="rounded-full bg-emerald-400 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#02101f]">
                  {paidCount} payé{paidCount > 1 ? "s" : ""} · À expédier
                </span>
              )}
              {readyCount > 0 && unpaidCount > 0 && (
                <span className="rounded-full border border-white/15 bg-white/8 px-2.5 py-0.5 text-[10px] font-bold text-[#c5d9e8]">
                  + {unpaidCount} en attente
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-amber-100/80">
              {bonusCount > 0 && readyCount === 0
                ? "Un client a demandé un essai Pass VIP 24 h depuis sa messagerie — cliquez sur « Activer 24 h » pour démarrer le compteur et lui envoyer ses confirmations."
                : supportReqCount > 0
                  ? "Demande reçue dans votre messagerie — contactez le client si besoin puis validez l'expédition."
                  : hasUrgent
                    ? "Récupérez le numéro de commande et les coordonnées du client pour lancer la livraison depuis votre usine, puis cliquez sur « Marquer expédié »."
                    : "Une commande est en attente de confirmation."}
            </p>
          </div>
        </div>

        {controls}
      </div>

      {/* Pending PayPal.Me alert shortcut if any */}
      {pendingPaypalCount > 0 && (
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-400/35 bg-amber-400/10 px-4 py-2.5 text-xs text-amber-100">
          <div className="flex items-center gap-2 font-semibold">
            <CreditCard className="h-4 w-4 text-amber-300" />
            <span>
              {pendingPaypalCount} déclaration{pendingPaypalCount > 1 ? "s" : ""} PayPal.Me en attente de validation
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenPayments}
            className="rounded-full bg-amber-400 px-3.5 py-1 text-[11px] font-extrabold text-[#140e02] transition hover:bg-amber-300"
          >
            Voir dans Paiements →
          </button>
        </div>
      )}

      {/* Pending Pass VIP 24h Bonus Claims */}
      {bonusClaims.length > 0 && (
        <div className="mt-4 space-y-2.5">
          {bonusClaims.map((c) => {
            const macKey = `bonus-mac:${c.id}`;
            const phoneKey = `bonus-phone:${c.id}`;
            const emailKey = `bonus-email:${c.id}`;
            const isBusy = bonusBusyId === c.id;
            return (
              <div
                key={c.id}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-400/55 bg-gradient-to-r from-amber-500/[0.14] via-[#091428]/90 to-amber-400/[0.08] p-3.5 transition sm:p-4 lg:flex-row lg:items-center"
              >
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-300 px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#140e02]">
                      <Gift className="h-3 w-3" />
                      DEMANDE PASS VIP 24 H · ESSAI
                    </span>
                    <span className="rounded-md border border-white/15 bg-white/8 px-2 py-0.5 text-[10.5px] font-bold uppercase text-[#c8f4ff]">
                      {c.lang || "fr"}
                    </span>
                    {(() => {
                      const loc = formatLocationLabel(c.city, c.country_code);
                      if (!loc) return null;
                      return (
                        <span
                          title="Localisation de l'appareil"
                          className="inline-flex items-center gap-1 rounded-md border border-sky-400/35 bg-sky-500/12 px-2 py-0.5 text-[10.5px] font-bold text-sky-100"
                        >
                          <MapPin className="h-3 w-3 text-sky-300" />
                          {loc.code && <CountryFlag code={loc.code} width={15} />}
                          <span>{loc.text}</span>
                        </span>
                      );
                    })()}
                    <span className="inline-flex items-center gap-1 text-[11px] text-[#8e9bb5]">
                      <Clock className="h-3 w-3" />
                      {formatAge(c.claimed_at)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {c.contact_name && (
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/6 px-2.5 py-1 text-xs font-semibold text-white">
                        <User className="h-3 w-3 text-amber-300" />
                        {c.contact_name}
                      </span>
                    )}

                    {c.contact_phone && (
                      <button
                        type="button"
                        onClick={() => handleCopy(c.contact_phone!, phoneKey)}
                        title="Copier le numéro de téléphone"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-1 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/20"
                      >
                        <Phone className="h-3 w-3" />
                        <span>{c.contact_phone}</span>
                        {copiedKey === phoneKey ? (
                          <Check className="h-3 w-3 text-emerald-300" />
                        ) : (
                          <Copy className="h-3 w-3 opacity-75" />
                        )}
                      </button>
                    )}

                    {c.contact_email && (
                      <button
                        type="button"
                        onClick={() => handleCopy(c.contact_email, emailKey)}
                        title="Copier l'adresse e-mail du client"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1 text-xs text-[#c5d9e8] transition hover:border-white/30"
                      >
                        <Mail className="h-3 w-3 text-[#7dede5]" />
                        <span className="truncate">{c.contact_email}</span>
                        {copiedKey === emailKey ? (
                          <Check className="h-3 w-3 text-emerald-400" />
                        ) : (
                          <Copy className="h-3 w-3 opacity-70" />
                        )}
                      </button>
                    )}

                    {c.mac_address && (
                      <button
                        type="button"
                        onClick={() => handleCopy(c.mac_address, macKey)}
                        title="Copier l'adresse MAC"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#7dede5]/35 bg-[#040a18] px-2.5 py-1 font-mono text-xs font-extrabold text-[#c8f4ff] transition hover:border-[#7dede5]/70"
                      >
                        <span>{c.mac_address}</span>
                        {copiedKey === macKey ? (
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="h-3 w-3 opacity-75" />
                        )}
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                  {c.device_id && (
                    <button
                      type="button"
                      onClick={() => onOpenDevice(c.device_id!)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#40baff]/40 bg-[#40baff]/12 px-3 py-2 text-xs font-bold text-[#c8f4ff] transition hover:bg-[#40baff]/22"
                    >
                      <Tv className="h-3.5 w-3.5" />
                      Fiche client
                    </button>
                  )}

                  {onActivateBonusClaim && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={async () => {
                        setBonusBusyId(c.id);
                        try {
                          await onActivateBonusClaim(c.id, c.contact_name || c.contact_email);
                        } finally {
                          setBonusBusyId(null);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-300 px-3.5 py-2 text-xs font-extrabold text-[#140e02] shadow-[0_6px_20px_-6px_rgba(252,211,77,0.8)] transition hover:bg-amber-200 disabled:opacity-50"
                    >
                      {isBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      Activer 24 h
                    </button>
                  )}

                  {onMarkBonusActivated && (
                    <button
                      type="button"
                      disabled={isBusy}
                      title="Marquer comme déjà activé sans renvoyer d'e-mail ni de message VIP"
                      onClick={async () => {
                        setBonusBusyId(c.id);
                        try {
                          await onMarkBonusActivated(c.id, c.contact_name || c.contact_email);
                        } finally {
                          setBonusBusyId(null);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/12 px-3 py-2 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/22 disabled:opacity-50"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Déjà activé
                    </button>
                  )}

                  {onCancelBonusClaim && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={async () => {
                        if (!window.confirm("Annuler cette offre Pass VIP 24 h ? La place sera libérée.")) return;
                        setBonusBusyId(c.id);
                        try {
                          await onCancelBonusClaim(c.id);
                        } finally {
                          setBonusBusyId(null);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/12 px-3 py-2 text-xs font-bold text-rose-200 transition hover:bg-rose-500/22 disabled:opacity-50"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Annuler
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 24h Post-Activation Follow-up Alerts */}
      {bonusFollowups.length > 0 && (
        <div className="mt-4 space-y-2.5">
          {bonusFollowups.map((c) => {
            const macKey = `followup-mac:${c.id}`;
            const phoneKey = `followup-phone:${c.id}`;
            const emailKey = `followup-email:${c.id}`;
            const isBusy = bonusBusyId === `followup:${c.id}`;
            return (
              <div
                key={`followup-${c.id}`}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-[#7dede5]/45 bg-gradient-to-r from-[#0e3040]/55 via-[#091428]/90 to-[#0a2335]/70 p-3.5 transition sm:p-4 lg:flex-row lg:items-center"
              >
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#7dede5] px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#02101f]">
                      <Clock className="h-3 w-3" />
                      PASS VIP {c.duration_hours || 24} H TERMINÉ · À RELANCER
                    </span>
                    <span className="rounded-md border border-white/15 bg-white/8 px-2 py-0.5 text-[10.5px] font-bold uppercase text-[#c8f4ff]">
                      {c.lang || "fr"}
                    </span>
                    {(() => {
                      const loc = formatLocationLabel(c.city, c.country_code);
                      if (!loc) return null;
                      return (
                        <span
                          title="Localisation de l'appareil"
                          className="inline-flex items-center gap-1 rounded-md border border-sky-400/35 bg-sky-500/12 px-2 py-0.5 text-[10.5px] font-bold text-sky-100"
                        >
                          <MapPin className="h-3 w-3 text-sky-300" />
                          {loc.code && <CountryFlag code={loc.code} width={15} />}
                          <span>{loc.text}</span>
                        </span>
                      );
                    })()}
                    {c.ends_at && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-[#9fb2cc]">
                        Expiré {formatAge(c.ends_at)}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {c.contact_name && (
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/6 px-2.5 py-1 text-xs font-semibold text-white">
                        <User className="h-3 w-3 text-[#7dede5]" />
                        {c.contact_name}
                      </span>
                    )}
                    {c.contact_phone && (
                      <button
                        type="button"
                        onClick={() => handleCopy(c.contact_phone!, phoneKey)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-1 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/20"
                      >
                        <Phone className="h-3 w-3" />
                        <span>{c.contact_phone}</span>
                        {copiedKey === phoneKey ? (
                          <Check className="h-3 w-3 text-emerald-300" />
                        ) : (
                          <Copy className="h-3 w-3 opacity-75" />
                        )}
                      </button>
                    )}
                    {c.contact_email && (
                      <button
                        type="button"
                        onClick={() => handleCopy(c.contact_email, emailKey)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1 text-xs text-[#c5d9e8] transition hover:border-white/30"
                      >
                        <Mail className="h-3 w-3 text-[#7dede5]" />
                        <span className="truncate">{c.contact_email}</span>
                        {copiedKey === emailKey ? (
                          <Check className="h-3 w-3 text-emerald-400" />
                        ) : (
                          <Copy className="h-3 w-3 opacity-70" />
                        )}
                      </button>
                    )}
                    {c.mac_address && (
                      <button
                        type="button"
                        onClick={() => handleCopy(c.mac_address, macKey)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#7dede5]/35 bg-[#040a18] px-2.5 py-1 font-mono text-xs font-extrabold text-[#c8f4ff] transition hover:border-[#7dede5]/70"
                      >
                        <span>{c.mac_address}</span>
                        {copiedKey === macKey ? (
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="h-3 w-3 opacity-75" />
                        )}
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                  {c.device_id && (
                    <button
                      type="button"
                      onClick={() => onOpenDevice(c.device_id!)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#40baff]/40 bg-[#40baff]/12 px-3 py-2 text-xs font-bold text-[#c8f4ff] transition hover:bg-[#40baff]/22"
                    >
                      <Tv className="h-3.5 w-3.5" />
                      Fiche client
                    </button>
                  )}

                  {onSendBonusFollowup && (
                    <button
                      type="button"
                      disabled={isBusy}
                      title="Envoie un e-mail + message VIP pour demander un retour et proposer un Pass VIP (3, 6 ou 12 mois)"
                      onClick={async () => {
                        setBonusBusyId(`followup:${c.id}`);
                        try {
                          await onSendBonusFollowup(c.id, c.contact_name || c.contact_email);
                        } finally {
                          setBonusBusyId(null);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#7dede5] px-3.5 py-2 text-xs font-extrabold text-[#02101f] transition hover:bg-[#9af5ee] disabled:opacity-50"
                    >
                      {isBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <MessageSquare className="h-3.5 w-3.5" />
                      )}
                      Relancer (Mail + VIP)
                    </button>
                  )}

                  {onActivateBonusClaim && (
                    <button
                      type="button"
                      disabled={isBusy}
                      title="Prolonger de 24 h + envoyer confirmation"
                      onClick={async () => {
                        setBonusBusyId(`followup:${c.id}`);
                        try {
                          await onActivateBonusClaim(c.id, c.contact_name || c.contact_email);
                        } finally {
                          setBonusBusyId(null);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/40 bg-amber-300/15 px-3 py-2 text-xs font-bold text-amber-100 transition hover:bg-amber-300/25 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      +24 h
                    </button>
                  )}

                  {onDismissBonusFollowup && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={async () => {
                        setBonusBusyId(`followup:${c.id}`);
                        try {
                          await onDismissBonusFollowup(c.id);
                        } finally {
                          setBonusBusyId(null);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/6 px-3 py-2 text-xs font-bold text-[#c5d9e8] transition hover:bg-white/12 disabled:opacity-50"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Clôturer
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* VIP Subscription Orders List */}
      {orders.length > 0 && (
        <div className="mt-4 space-y-3">
          {orders.map((o) => {
            const isBoutique = o.order_kind === "boutique" || o.ticket_code.startsWith("BON-");
            const planDisplay =
              o.plan_label ||
              (o.plan_id ? PLAN_SHORT[o.plan_id] || o.plan_id : isBoutique ? "Commande Boutique" : "Commande");
            const macKey = `mac:${o.ticket_id}`;
            const codeKey = `code:${o.ticket_id}`;
            const phoneKey = `phone:${o.ticket_id}`;
            const emailKey = `email:${o.ticket_id}`;
            const isResolving = resolvingId === o.ticket_id;
            const isPreAuth =
              o.stripe_auth_status === "requires_capture" && Boolean(o.payment_id);
            const isStripeBusy = Boolean(o.payment_id && stripeBusyId === o.payment_id);
            const daysLeftAuth = o.stripe_authorized_at
              ? Math.max(
                  0,
                  Math.ceil(
                    (Date.parse(o.stripe_authorized_at) + 7 * 86_400_000 - Date.now()) / 86_400_000
                  )
                )
              : 7;

            return (
              <div
                key={o.ticket_id}
                className={`flex flex-col justify-between gap-3 rounded-2xl border p-3.5 transition sm:p-4 lg:flex-row lg:items-center ${
                  isPreAuth
                    ? "border-amber-400/60 bg-amber-500/[0.12]"
                    : o.stripe_paid
                      ? "border-emerald-400/55 bg-emerald-500/[0.11]"
                      : isSupportRequest(o)
                        ? "border-[#7dede5]/45 bg-[#40baff]/[0.09]"
                        : "border-white/15 bg-[#050d1e]/85"
                }`}
              >
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {isPreAuth ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#140e02]">
                        <Clock className="h-3 w-3" />
                        EMPREINTE STRIPE À VALIDER ({daysLeftAuth}j)
                      </span>
                    ) : o.stripe_paid ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400 px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#02101f]">
                        <CheckCircle2 className="h-3 w-3" />
                        {o.payment_method === "paypal" ? "PAYÉ PAYPAL" : "PAYÉ STRIPE"}
                      </span>
                    ) : isSupportRequest(o) ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#7dede5] px-2.5 py-0.5 text-[10.5px] font-extrabold text-[#02101f]">
                        <MessageSquare className="h-3 w-3" />
                        DEMANDE MESSAGE
                      </span>
                    ) : o.payment_method === "paypal_me" ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/45 bg-amber-400/18 px-2.5 py-0.5 text-[10.5px] font-extrabold text-amber-200">
                        <CreditCard className="h-3 w-3" />
                        PayPal.Me · À vérifier
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-500/12 px-2.5 py-0.5 text-[10.5px] font-bold text-amber-200">
                        <Clock className="h-3 w-3" />
                        En attente de paiement
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => handleCopy(o.ticket_code, codeKey)}
                      title="Copier le numéro de commande"
                      className="inline-flex items-center gap-1 rounded-lg border border-[#7dede5]/45 bg-[#040a18] px-2 py-0.5 font-mono text-[11px] font-extrabold text-[#7dede5] transition hover:border-[#7dede5]"
                    >
                      <Package className="h-3 w-3" />
                      <span>N° {o.ticket_code}</span>
                      {copiedKey === codeKey ? (
                        <Check className="h-3 w-3 text-emerald-400" />
                      ) : (
                        <Copy className="h-2.5 w-2.5 opacity-75" />
                      )}
                    </button>

                    {o.panel_bouquet && (
                      <span className="rounded-md border border-white/15 bg-white/8 px-2 py-0.5 text-xs font-extrabold text-white">
                        {o.panel_bouquet}
                      </span>
                    )}

                    {o.preferred_bouquet_label && (
                      <span
                        title={
                          o.detected_country
                            ? `Bouquet choisi par le membre (IP détectée : ${o.detected_country})`
                            : "Bouquet choisi par le membre dans le catalogue"
                        }
                        className="inline-flex items-center gap-1 rounded-md border border-cyan-300/45 bg-cyan-400/15 px-2 py-0.5 text-xs font-extrabold text-cyan-100"
                      >
                        <Tv className="h-3 w-3 text-[#7dede5]" />
                        <span>
                          Bouquet choisi : {o.preferred_bouquet_label}
                          {o.detected_country ? ` (IP:${o.detected_country})` : ""}
                        </span>
                      </span>
                    )}

                    <span className="text-xs font-extrabold text-white">{planDisplay}</span>

                    {typeof o.price_cents === "number" && o.price_cents > 0 && (
                      <span className="text-xs font-extrabold text-emerald-300">
                        {formatPrice(o.price_cents)}
                      </span>
                    )}

                    {(() => {
                      const loc = formatLocationLabel(o.city, o.country_code);
                      if (!loc) return null;
                      return (
                        <span
                          title="Localisation de l'appareil"
                          className="inline-flex items-center gap-1 rounded-md border border-sky-400/35 bg-sky-500/12 px-2 py-0.5 text-[10.5px] font-bold text-sky-100"
                        >
                          <MapPin className="h-3 w-3 text-sky-300" />
                          {loc.code && <CountryFlag code={loc.code} width={15} />}
                          <span>{loc.text}</span>
                        </span>
                      );
                    })()}

                    <span className="inline-flex items-center gap-1 text-[11px] text-[#8e9bb5]">
                      <Clock className="h-3 w-3" />
                      {formatAge(o.updated_at || o.created_at)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {o.contact_name && (
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/6 px-2.5 py-1 text-xs font-semibold text-white">
                        <User className="h-3 w-3 text-[#7dede5]" />
                        {o.contact_name}
                      </span>
                    )}

                    {o.contact_phone && (
                      <button
                        type="button"
                        onClick={() => handleCopy(o.contact_phone!, phoneKey)}
                        title="Copier le numéro de téléphone"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-1 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/20"
                      >
                        <Phone className="h-3 w-3" />
                        <span>{o.contact_phone}</span>
                        {copiedKey === phoneKey ? (
                          <Check className="h-3 w-3 text-emerald-300" />
                        ) : (
                          <Copy className="h-3 w-3 opacity-75" />
                        )}
                      </button>
                    )}

                    {o.email && o.email !== "client@apazplayer.com" && (
                      <button
                        type="button"
                        onClick={() => handleCopy(o.email!, emailKey)}
                        title="Copier l'adresse e-mail du client"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-2.5 py-1 text-xs text-[#c5d9e8] transition hover:border-white/30"
                      >
                        <Mail className="h-3 w-3 text-[#7dede5]" />
                        <span className="truncate">{o.email}</span>
                        {copiedKey === emailKey ? (
                          <Check className="h-3 w-3 text-emerald-400" />
                        ) : (
                          <Copy className="h-3 w-3 opacity-70" />
                        )}
                      </button>
                    )}

                    {o.mac_address && (
                      <button
                        type="button"
                        onClick={() => handleCopy(o.mac_address!, macKey)}
                        title="Copier l'adresse MAC"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#7dede5]/35 bg-[#040a18] px-2.5 py-1 font-mono text-xs font-extrabold text-[#c8f4ff] transition hover:border-[#7dede5]/70"
                      >
                        <span>{o.mac_address}</span>
                        {copiedKey === macKey ? (
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="h-3 w-3 opacity-75" />
                        )}
                      </button>
                    )}
                  </div>
                </div>

                {/* Action buttons */}
                <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                  {o.device_id && (
                    <button
                      type="button"
                      onClick={() => onOpenDevice(o.device_id!)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#40baff]/40 bg-[#40baff]/12 px-3 py-2 text-xs font-bold text-[#c8f4ff] transition hover:bg-[#40baff]/22"
                    >
                      <Tv className="h-3.5 w-3.5" />
                      Fiche client
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onOpenSupport(o.ticket_id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#7dede5]/35 bg-[#7dede5]/12 px-3 py-2 text-xs font-bold text-[#c8f4ff] transition hover:bg-[#7dede5]/20"
                  >
                    <MessageSquare className="h-3.5 w-3.5 text-[#7dede5]" />
                    Contacter (Messagerie)
                  </button>

                  {isPreAuth && o.payment_id && onCaptureStripe && (
                    <button
                      type="button"
                      disabled={isStripeBusy}
                      onClick={async () => {
                        if (
                          !window.confirm(
                            `Valider et encaisser définitivement le paiement Stripe pour ${o.ticket_code} ?`
                          )
                        ) {
                          return;
                        }
                        setStripeBusyId(o.payment_id!);
                        try {
                          await onCaptureStripe(o.payment_id!, o.ticket_code);
                        } finally {
                          setStripeBusyId(null);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-3.5 py-2 text-xs font-extrabold text-[#02101f] shadow-[0_6px_20px_-6px_rgba(52,211,153,0.85)] transition hover:bg-emerald-300 disabled:opacity-50"
                    >
                      {isStripeBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      )}
                      Valider & encaisser Stripe
                    </button>
                  )}

                  {isPreAuth && o.payment_id && onCancelStripeAuth && (
                    <button
                      type="button"
                      disabled={isStripeBusy}
                      onClick={async () => {
                        if (
                          !window.confirm(
                            `Annuler l'empreinte Stripe pour ${o.ticket_code} ? Le client ne sera pas débité (0 € de frais).`
                          )
                        ) {
                          return;
                        }
                        setStripeBusyId(o.payment_id!);
                        try {
                          await onCancelStripeAuth(o.payment_id!, o.ticket_code);
                        } finally {
                          setStripeBusyId(null);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/45 bg-rose-500/12 px-3 py-2 text-xs font-bold text-rose-200 transition hover:bg-rose-500/22 disabled:opacity-50"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Annuler empreinte
                    </button>
                  )}

                  {!isPreAuth && (
                    <>
                      <button
                        type="button"
                        disabled={isResolving}
                        onClick={() => handleResolve(o, true)}
                        className={
                          isUnpaidOrder(o)
                            ? "inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/8 px-3.5 py-2 text-xs font-bold text-[#c5d9e8] transition hover:bg-white/15 disabled:opacity-50"
                            : "inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-3.5 py-2 text-xs font-extrabold text-[#02101f] shadow-[0_6px_20px_-6px_rgba(52,211,153,0.8)] transition hover:bg-emerald-300 disabled:opacity-50"
                        }
                      >
                        {isResolving ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        {isUnpaidOrder(o)
                          ? "Clôturer"
                          : isBoutique
                            ? "Marquer expédié"
                            : "Marquer traité"}
                      </button>

                      {!isUnpaidOrder(o) && (
                        <button
                          type="button"
                          disabled={isResolving}
                          onClick={() => handleResolve(o, false)}
                          title="Clôturer la commande sans envoyer d'e-mail au client (évite un doublon si vous lui avez déjà écrit)"
                          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-200 transition hover:border-emerald-400/60 hover:bg-emerald-500/20 disabled:opacity-50"
                        >
                          <MailX className="h-3.5 w-3.5 text-emerald-300" />
                          {isBoutique ? "Expédier sans mail" : "Traiter sans mail"}
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

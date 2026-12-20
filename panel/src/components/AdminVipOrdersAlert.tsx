"use client";

import { useState } from "react";
import {
  Bell,
  BellOff,
  BellRing,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Loader2,
  Mail,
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
  panel_bouquet: string | null;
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

export function playOrderNotificationChime(): void {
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
        const notes = [659.25, 880, 1174.66]; // E5 -> A5 -> D6 crisp alert triad
        notes.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "triangle";
          osc.frequency.value = freq;
          const start = ctx.currentTime + idx * 0.11;
          gain.gain.setValueAtTime(0.0001, start);
          gain.gain.exponentialRampToValueAtTime(0.28, start + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.36);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + 0.4);
        });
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
}: {
  orders: AdminVipOrder[];
  pendingPaypalCount: number;
  notifPermission: NotificationPermission | "unsupported";
  soundEnabled: boolean;
  onEnableNotifications: () => void;
  onToggleSound: () => void;
  onOpenDevice: (deviceId: string) => void;
  onOpenSupport: (ticketId?: string) => void;
  onOpenPayments: () => void;
  onMarkActivated: (ticketId: string, ticketCode: string) => Promise<void>;
  onCaptureStripe?: (paymentId: string, ticketCode: string) => Promise<void>;
  onCancelStripeAuth?: (paymentId: string, ticketCode: string) => Promise<void>;
}) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [stripeBusyId, setStripeBusyId] = useState<string | null>(null);

  const totalPending = orders.length + pendingPaypalCount;
  const paidCount = orders.filter((o) => o.stripe_paid).length;
  const isSupportRequest = (o: AdminVipOrder) =>
    !o.stripe_paid && o.payment_method !== "stripe" && o.payment_method !== "paypal_me";
  const supportReqCount = orders.filter(isSupportRequest).length;
  const isUnpaidOrder = (o: AdminVipOrder) => !o.stripe_paid && !isSupportRequest(o);
  const unpaidCount = orders.filter(isUnpaidOrder).length;
  const readyCount = paidCount + supportReqCount;
  const hasUrgent = readyCount > 0 || pendingPaypalCount > 0;

  async function handleCopy(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // ignore
    }
  }

  async function handleResolve(o: AdminVipOrder) {
    const isBoutique = o.order_kind === "boutique" || o.ticket_code.startsWith("BON-");
    const unpaidStripe = !o.stripe_paid && o.payment_method === "stripe";
    const msg = isBoutique
      ? `Confirmer que la commande ${o.ticket_code} a bien été expédiée depuis votre usine ? Le client recevra un e-mail de confirmation.`
      : unpaidStripe
        ? `⚠️ Attention : le paiement Stripe de ${o.ticket_code} (${o.mac_address || "MAC"}) n'est PAS encore confirmé.\n\nVoulez-vous vraiment marquer cette commande comme traitée ?`
        : `Confirmer que la commande ${o.ticket_code} est traitée ? Le client recevra un e-mail de confirmation.`;
    if (!confirm(msg)) {
      return;
    }
    setResolvingId(o.ticket_id);
    try {
      await onMarkActivated(o.ticket_id, o.ticket_code);
    } finally {
      setResolvingId(null);
    }
  }

  const controls = (
    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1 text-[10.5px] font-bold text-emerald-300">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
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
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-white/[0.08] bg-white/[0.025] px-5 py-3.5 backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-emerald-400/12 text-emerald-300">
            <Bell className="h-4 w-4" />
          </div>
          <div>
            <div className="text-xs font-semibold text-white sm:text-sm">
              Commandes Pass VIP en direct
            </div>
            <div className="text-[11px] text-[#8e9bb5]">
              Aucune commande en attente — vous serez alerté dès qu&apos;un client commande un Pass VIP (3, 6 ou 12 mois).
            </div>
          </div>
        </div>
        {controls}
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
                {readyCount > 0
                  ? `${readyCount} commande${readyCount > 1 ? "s" : ""} Boutique en direct`
                  : pendingPaypalCount > 0
                    ? `${pendingPaypalCount} paiement${pendingPaypalCount > 1 ? "s" : ""} PayPal.Me à valider`
                    : `${unpaidCount} commande${unpaidCount > 1 ? "s" : ""} en attente`}
              </h2>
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
              {supportReqCount > 0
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

                    <span className="text-xs font-extrabold text-white">{planDisplay}</span>

                    {typeof o.price_cents === "number" && o.price_cents > 0 && (
                      <span className="text-xs font-extrabold text-emerald-300">
                        {formatPrice(o.price_cents)}
                      </span>
                    )}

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
                    <button
                      type="button"
                      disabled={isResolving}
                      onClick={() => handleResolve(o)}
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

"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Copy,
  CreditCard,
  KeyRound,
  Link2,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Ticket,
  Trash2,
  Tv,
} from "lucide-react";
import { BrandHeader } from "@/components/BrandHeader";
import { PayPalMeModal, type PayPalMeSession } from "@/components/PayPalMeModal";
import {
  formatDateFr,
  formatMacInput,
  formatPrice,
  StatusBadge,
} from "@/components/StatusBadge";

interface PortalData {
  authenticated: boolean;
  device: {
    id: string;
    app_id: string;
    mac_address: string;
    platform: string;
    app_version: string;
    status: string;
    usable: boolean;
    days_remaining: number | null;
    trial_starts_at: string;
    trial_ends_at: string;
    license_activated_at: string | null;
    license_expires_at: string | null;
    playlists_version: number;
    last_seen_at: string;
  };
  playlists: Array<{
    id: string;
    name: string;
    type: "m3u" | "xtream";
    host_preview: string;
    is_locked_by_reseller: boolean;
    has_pin: boolean;
    updated_at: string;
  }>;
  plans: Array<{
    id: string;
    code: "b2c_1y" | "b2c_lifetime";
    label: string;
    description: string;
    price_cents: number;
    currency: string;
  }>;
  providers: {
    stripe: boolean;
    paypal: boolean;
    paypal_mode?: "api" | "paypal_me" | "none";
    paypal_me_handle?: string;
  };
}

function PortalContent() {
  const searchParams = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<PortalData | null>(null);
  const [macInput, setMacInput] = useState("");
  const [keyInput, setKeyInput] = useState("");
  const [authError, setAuthError] = useState("");
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [banner, setBanner] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // Playlist form state
  const [plType, setPlType] = useState<"m3u" | "xtream">("m3u");
  const [plName, setPlName] = useState("");
  const [plUrl, setPlUrl] = useState("");
  const [plServer, setPlServer] = useState("");
  const [plUser, setPlUser] = useState("");
  const [plPass, setPlPass] = useState("");
  const [plPin, setPlPin] = useState("");
  const [plSaving, setPlSaving] = useState(false);

  // Voucher state
  const [voucherCode, setVoucherCode] = useState("");
  const [voucherBusy, setVoucherBusy] = useState(false);

  // Checkout / Key regen state
  const [checkoutBusy, setCheckoutBusy] = useState<string | null>(null);
  const [paypalMeSession, setPaypalMeSession] = useState<PayPalMeSession | null>(null);
  const [newGeneratedKey, setNewGeneratedKey] = useState<string | null>(null);
  const [confirmOwnPlaylist, setConfirmOwnPlaylist] = useState(false);
  const [highlightDisclaimer, setHighlightDisclaimer] = useState(false);

  const fetchMe = useCallback(async () => {
    try {
      const res = await fetch("/api/portal/me", { cache: "no-store" });
      if (res.ok) {
        setData(await res.json());
      } else {
        setData(null);
      }
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const paymentState = searchParams.get("payment");
    if (paymentState === "success") {
      setBanner({
        kind: "ok",
        text: "Paiement confirmé ! Votre licence ApazPlayer est activée. Cliquez sur « Actualiser » dans votre application.",
      });
    } else if (paymentState === "pending") {
      setBanner({
        kind: "ok",
        text: "Paiement en cours de confirmation. Votre licence sera activée automatiquement dès validation.",
      });
    } else if (paymentState === "cancelled") {
      setBanner({ kind: "err", text: "Paiement annulé. Aucun montant n'a été débité." });
    } else if (paymentState === "error") {
      setBanner({ kind: "err", text: "Le paiement n'a pas pu être finalisé. Réessayez." });
    }

    const qMac = searchParams.get("mac");
    const qKey = searchParams.get("key");
    if (qMac && qKey) {
      setMacInput(formatMacInput(qMac));
      setKeyInput(qKey);
      // Connexion automatique depuis QR Code TV/PS5
      fetch("/api/portal/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mac_address: qMac, device_key: qKey }),
      })
        .then((r) => {
          if (r.ok) {
            window.history.replaceState({}, "", "/portal");
          }
          return fetchMe();
        })
        .catch(() => fetchMe());
    } else {
      fetchMe();
    }
  }, [searchParams, fetchMe]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError("");
    setAuthSubmitting(true);
    try {
      const res = await fetch("/api/portal/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mac_address: macInput, device_key: keyInput }),
      });
      const json = await res.json();
      if (!res.ok) {
        setAuthError(json.error || "Connexion impossible.");
      } else {
        await fetchMe();
      }
    } catch {
      setAuthError("Erreur réseau.");
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/portal/logout", { method: "POST" });
    setData(null);
    setNewGeneratedKey(null);
  }

  async function handleAddPlaylist(e: React.FormEvent) {
    e.preventDefault();
    setPlSaving(true);
    setBanner(null);
    try {
      const body =
        plType === "m3u"
          ? { type: "m3u", name: plName, url: plUrl, pin: plPin }
          : {
              type: "xtream",
              name: plName,
              server: plServer,
              username: plUser,
              password: plPass,
              pin: plPin,
            };
      const res = await fetch("/api/portal/playlists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ kind: "err", text: json.error || "Impossible d'ajouter la playlist." });
      } else {
        setPlName("");
        setPlUrl("");
        setPlServer("");
        setPlUser("");
        setPlPass("");
        setPlPin("");
        setBanner({
          kind: "ok",
          text: "Playlist ajoutée et chiffrée ! Elle apparaîtra au prochain lancement ou clic sur Actualiser dans ApazPlayer.",
        });
        await fetchMe();
      }
    } finally {
      setPlSaving(false);
    }
  }

  async function handleDeletePlaylist(id: string) {
    setBanner(null);
    const res = await fetch(`/api/portal/playlists/${id}`, { method: "DELETE" });
    const json = await res.json();
    if (!res.ok) {
      setBanner({ kind: "err", text: json.error || "Suppression impossible." });
    } else {
      setBanner({ kind: "ok", text: "Playlist retirée de votre appareil." });
      await fetchMe();
    }
  }

  async function handleRedeemVoucher(e: React.FormEvent) {
    e.preventDefault();
    setVoucherBusy(true);
    setBanner(null);
    try {
      const res = await fetch("/api/portal/voucher", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: voucherCode }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ kind: "err", text: json.error || "Code invalide." });
      } else {
        setVoucherCode("");
        setBanner({ kind: "ok", text: "Code activé avec succès ! Votre licence est désormais active." });
        await fetchMe();
      }
    } finally {
      setVoucherBusy(false);
    }
  }

  async function handleCheckout(planCode: "b2c_1y" | "b2c_lifetime", provider: "stripe" | "paypal") {
    setCheckoutBusy(`${planCode}:${provider}`);
    setBanner(null);
    try {
      const res = await fetch("/api/portal/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan_code: planCode, provider }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ kind: "err", text: json.error || "Impossible de lancer le paiement." });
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
        setBanner({ kind: "err", text: "Impossible de lancer le paiement." });
      }
    } finally {
      setCheckoutBusy(null);
    }
  }

  async function handleRegenerateKey() {
    if (!confirm("Régénérer la Device Key ? L'ancienne clé ne permettra plus de se connecter au portail.")) {
      return;
    }
    const res = await fetch("/api/portal/regenerate-key", { method: "POST" });
    const json = await res.json();
    if (res.ok && json.device_key) {
      setNewGeneratedKey(json.device_key);
      setBanner({ kind: "ok", text: "Nouvelle Device Key générée. Notez-la précieusement." });
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen">
        <BrandHeader />
        <div className="mx-auto max-w-4xl px-4 py-24 text-center text-sm text-[#8e9bb5]">
          Chargement de votre espace appareil…
        </div>
      </div>
    );
  }

  if (!data?.authenticated) {
    return (
      <div className="min-h-screen">
        <div>
          <BrandHeader />
          <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
            <div className="grid items-center gap-8 lg:grid-cols-12">
              <div className="glass-card glass-hover rounded-3xl p-8 lg:col-span-6">
                <div className="mb-6">
                  <div className="icon-orb mb-4 h-12 w-12 bg-gradient-to-br from-[#40baff]/30 to-[#7dede5]/30 text-[#c8f4ff]">
                    <Tv className="h-6 w-6" />
                  </div>
                  <h1 className="text-2xl font-extrabold text-white sm:text-3xl">
                    Portail Client <span className="grad-text">ApazPlayer</span>
                  </h1>
                  <p className="mt-2 text-sm text-[#8e9bb5]">
                    Saisissez l&apos;adresse MAC et la Device Key affichées dans{" "}
                    <strong className="text-white">Paramètres → Activation</strong> sur votre TV, PS5 ou PC.
                  </p>
                </div>

                <form onSubmit={handleLogin} className="space-y-4">
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#8e9bb5]">
                      Adresse MAC
                    </span>
                    <input
                      type="text"
                      required
                      value={macInput}
                      onChange={(e) => setMacInput(formatMacInput(e.target.value))}
                      placeholder="A4:7F:2C:91:0B:E3"
                      className="input-apaz mac-mono w-full rounded-xl px-4 py-3 text-base"
                    />
                  </label>

                  <label className="block">
                    <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#8e9bb5]">
                      Device Key (6 chiffres)
                    </span>
                    <input
                      type="text"
                      required
                      value={keyInput}
                      onChange={(e) => setKeyInput(e.target.value.replace(/\s+/g, ""))}
                      placeholder="482917"
                      className="input-apaz mac-mono w-full rounded-xl px-4 py-3 text-base"
                    />
                  </label>

                  {authError && (
                    <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
                      {authError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={authSubmitting}
                    className="btn-apaz w-full rounded-xl py-3.5 text-sm"
                  >
                    {authSubmitting ? "Vérification…" : "Accéder à mon appareil"}
                  </button>
                </form>

                <p className="mt-6 text-center text-[11px] text-[#8e9bb5]">
                  Astuce : scannez le QR Code affiché sur votre TV/PS5 pour vous connecter sans rien taper.
                </p>
              </div>

              <div className="space-y-4 lg:col-span-6">
                <div className="glass-card glass-hover rounded-3xl p-6">
                  <div className="flex items-center justify-between border-b border-white/10 pb-4">
                    <span className="text-sm font-bold text-white">Aperçu de votre espace</span>
                    <span className="rounded-full border border-[#7dede5]/30 bg-[#7dede5]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#7dede5]">
                      Essai 14 jours
                    </span>
                  </div>
                  <div className="mt-4 space-y-3 text-xs">
                    <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#040915]/80 px-4 py-3">
                      <span className="text-[#8e9bb5]">1. Saisissez MAC + Device Key</span>
                      <span className="mac-mono font-bold text-[#c8f4ff]">A4:7F:2C:…</span>
                    </div>
                    <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#040915]/80 px-4 py-3">
                      <span className="text-[#8e9bb5]">2. Envoyez vos playlists</span>
                      <span className="font-semibold text-[#40baff]">M3U · Xtream</span>
                    </div>
                    <div className="flex items-center justify-between rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.06] px-4 py-3">
                      <span className="text-[#c5d9e8]">3. Activez en 1 clic</span>
                      <span className="font-bold text-emerald-300">5,99 € / 9,99 €</span>
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="glass-card glass-hover rounded-2xl p-4">
                    <div className="text-xs font-bold text-[#7dede5]">Paiement unique</div>
                    <p className="mt-1 text-xs text-[#8e9bb5]">
                      Stripe sécurisé, PayPal ou code Voucher — aucun prélèvement caché.
                    </p>
                  </div>
                  <div className="glass-card glass-hover rounded-2xl p-4">
                    <div className="text-xs font-bold text-[#40baff]">Chiffrement AES-256</div>
                    <p className="mt-1 text-xs text-[#8e9bb5]">
                      Vos liens M3U &amp; Xtream sont protégés de bout en bout.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </main>
        </div>
      </div>
    );
  }

  const { device, playlists, plans, providers } = data;
  const trialPct =
    device.status === "trial" && device.days_remaining !== null
      ? Math.max(4, Math.min(100, Math.round((device.days_remaining / 14) * 100)))
      : 0;

  return (
    <div className="min-h-screen">
      <div>
        <BrandHeader
          userLabel={device.mac_address}
          onLogout={handleLogout}
        />

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6">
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

        {/* Carte Statut Appareil */}
        <section className="glass-card rounded-3xl p-6 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="mac-mono text-2xl font-extrabold text-white sm:text-3xl">
                  {device.mac_address}
                </h1>
                <StatusBadge status={device.status} />
              </div>
              <p className="mt-2 text-xs text-[#8e9bb5]">
                Plateforme : <strong className="uppercase text-white">{device.platform}</strong> ·
                Version playlists : <strong className="text-white">v{device.playlists_version}</strong> ·
                Dernier contact : <strong className="text-white">{formatDateFr(device.last_seen_at)}</strong>
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={fetchMe}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-medium text-white hover:bg-white/10"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Actualiser
              </button>
              <button
                type="button"
                onClick={handleRegenerateKey}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs font-medium text-[#c5d9e8] hover:bg-white/10"
              >
                <KeyRound className="h-3.5 w-3.5" />
                Changer Device Key
              </button>
            </div>
          </div>

          {newGeneratedKey && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#7dede5]/40 bg-[#7dede5]/10 px-4 py-3 text-sm text-[#c8f4ff]">
              <span>
                Nouvelle Device Key :{" "}
                <strong className="mac-mono text-lg text-white">{newGeneratedKey}</strong>
              </span>
              <button
                type="button"
                onClick={() => navigator.clipboard.writeText(newGeneratedKey)}
                className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1 text-xs font-semibold text-white hover:bg-white/20"
              >
                <Copy className="h-3.5 w-3.5" />
                Copier
              </button>
            </div>
          )}

          {device.status === "trial" && (
            <div className="mt-6 rounded-2xl border border-sky-400/20 bg-sky-400/5 p-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-sky-200">
                  Période d&apos;essai gratuite (14 jours)
                </span>
                <span className="font-bold text-white">
                  {device.days_remaining} jour(s) restant(s) — fin le {formatDateFr(device.trial_ends_at)}
                </span>
              </div>
              <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#7dede5] to-[#4870f4]"
                  style={{ width: `${trialPct}%` }}
                />
              </div>
            </div>
          )}

          {device.status === "active_1y" && (
            <div className="mt-5 flex items-center gap-2 text-sm text-emerald-300">
              <ShieldCheck className="h-5 w-5" />
              Licence 1 An active jusqu&apos;au <strong>{formatDateFr(device.license_expires_at)}</strong> ({device.days_remaining} jours restants).
            </div>
          )}

          {device.status === "active_lifetime" && (
            <div className="mt-5 flex items-center gap-2 text-sm text-[#7dede5]">
              <Sparkles className="h-5 w-5" />
              Licence <strong>À Vie</strong> activée définitivement sur cet appareil.
            </div>
          )}

          {(device.status === "active_1y" || device.status === "active_lifetime") &&
            playlists.length === 0 && (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#7dede5]/35 bg-[#7dede5]/10 px-4 py-3.5 text-xs text-[#d6f6ff]">
                <div>
                  <div className="font-bold text-white">
                    Dernière étape : ajoutez votre playlist M3U ou Xtream
                  </div>
                  <div className="mt-0.5 text-[#b6dce8]">
                    Votre licence est active ! Envoyez votre source ci-dessous pour qu&apos;elle se synchronise automatiquement sur votre appareil.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    document
                      .getElementById("portal-add-playlist")
                      ?.scrollIntoView({ behavior: "smooth", block: "center" });
                  }}
                  className="btn-apaz shrink-0 rounded-xl px-3.5 py-2 text-xs font-bold"
                >
                  Ajouter ma playlist ↓
                </button>
              </div>
            )}
        </section>

        {/* Section Activation / Paiement (si pas encore Lifetime) */}
        {device.status !== "active_lifetime" && device.status !== "banned" && (
          <div className="space-y-4">
            <label
              id="portal-disclaimer-box"
              className={`flex cursor-pointer items-start gap-3 rounded-2xl border px-4 py-3 text-xs transition ${
                highlightDisclaimer
                  ? "border-amber-400/70 bg-amber-400/10 text-amber-100"
                  : confirmOwnPlaylist
                    ? "border-emerald-400/35 bg-emerald-500/[0.07] text-emerald-100"
                    : "border-white/10 bg-white/[0.03] text-[#c5d9e8] hover:border-white/20"
              }`}
            >
              <input
                type="checkbox"
                checked={confirmOwnPlaylist}
                onChange={(e) => {
                  setConfirmOwnPlaylist(e.target.checked);
                  if (e.target.checked) setHighlightDisclaimer(false);
                }}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#7dede5]"
              />
              <span>
                Je confirme utiliser ma propre playlist M3U ou Xtream —{" "}
                <strong className="text-white">
                  ApazPlayer est exclusivement un lecteur logiciel et ne fournit aucune chaîne TV.
                </strong>
              </span>
            </label>

          <section className="grid gap-6 lg:grid-cols-3">
            {plans.map((plan) => {
              const isLifetime = plan.code === "b2c_lifetime";
              return (
                <div
                  key={plan.id}
                  className={`glass-card flex flex-col justify-between rounded-3xl p-6 ${
                    isLifetime ? "border-[#7dede5]/40 ring-1 ring-[#7dede5]/20" : ""
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-lg font-bold text-white">{plan.label}</h2>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          isLifetime
                            ? "bg-[#7dede5]/15 text-[#7dede5]"
                            : "bg-amber-400/15 text-amber-300"
                        }`}
                      >
                        {isLifetime ? "-38% · Jusqu'au 31 déc." : "-40% · Jusqu'au 31 déc."}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-[#8e9bb5]">{plan.description}</p>
                    <div className="mt-5 flex items-baseline gap-2">
                      <span className="text-3xl font-extrabold text-white">
                        {formatPrice(plan.price_cents, plan.currency)}
                      </span>
                      <span className="text-sm font-semibold text-[#8e9bb5] line-through">
                        {isLifetime ? "15,99 €" : "9,99 €"}
                      </span>
                      <span className="text-xs font-normal text-[#8e9bb5]">
                        paiement unique
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] text-[#7dede5]/85">
                      Cartes internationales acceptées (EUR, USD, GBP, MAD…)
                    </p>
                  </div>

                  <div className="mt-6 space-y-2.5">
                    <button
                      type="button"
                      disabled={!providers.stripe || checkoutBusy !== null}
                      onClick={() => {
                        if (!confirmOwnPlaylist) {
                          setHighlightDisclaimer(true);
                          setBanner({
                            kind: "err",
                            text: "Veuillez cocher la case ci-dessus confirmant qu'ApazPlayer est un lecteur logiciel (aucune chaîne incluse).",
                          });
                          document
                            .getElementById("portal-disclaimer-box")
                            ?.scrollIntoView({ behavior: "smooth", block: "center" });
                          return;
                        }
                        handleCheckout(plan.code, "stripe");
                      }}
                      className="btn-apaz flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm"
                    >
                      <CreditCard className="h-4 w-4" />
                      {checkoutBusy === `${plan.code}:stripe`
                        ? "Redirection Stripe…"
                        : "Payer (Carte · PayPal · Apple Pay)"}
                    </button>
                    {providers.stripe && (
                      <p className="text-center text-[11px] text-[#8e9bb5]">
                        Activation instantanée 24h/24 · Paiement sécurisé Stripe
                      </p>
                    )}
                    {providers.paypal && (
                      <button
                        type="button"
                        disabled={checkoutBusy !== null}
                        onClick={() => {
                          if (!confirmOwnPlaylist) {
                            setHighlightDisclaimer(true);
                            setBanner({
                              kind: "err",
                              text: "Veuillez cocher la case ci-dessus confirmant qu'ApazPlayer est un lecteur logiciel (aucune chaîne incluse).",
                            });
                            document
                              .getElementById("portal-disclaimer-box")
                              ?.scrollIntoView({ behavior: "smooth", block: "center" });
                            return;
                          }
                          handleCheckout(plan.code, "paypal");
                        }}
                        className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#40baff]/35 bg-[#40baff]/10 py-2.5 text-sm font-semibold text-[#c8f4ff] transition hover:bg-[#40baff]/20 disabled:opacity-40"
                      >
                        {checkoutBusy === `${plan.code}:paypal`
                          ? "Redirection PayPal…"
                          : "Payer avec PayPal"}
                      </button>
                    )}
                    {!providers.stripe && !providers.paypal && (
                      <p className="text-center text-[11px] text-amber-300/90">
                        Configurez vos clés Stripe / PayPal dans .env.local pour activer le paiement en ligne.
                      </p>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Activation par Voucher */}
            <div className="glass-card flex flex-col justify-between rounded-3xl p-6">
              <div>
                <div className="mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/8 text-[#7dede5]">
                  <Ticket className="h-5 w-5" />
                </div>
                <h2 className="text-lg font-bold text-white">Code d&apos;activation</h2>
                <p className="mt-1.5 text-xs text-[#8e9bb5]">
                  Vous disposez d&apos;un code prépayé (Voucher) remis par un revendeur ou partenaire ?
                </p>
              </div>
              <form onSubmit={handleRedeemVoucher} className="mt-5 space-y-3">
                <input
                  type="text"
                  required
                  value={voucherCode}
                  onChange={(e) => setVoucherCode(e.target.value.toUpperCase())}
                  placeholder="APAZ-XXXX-XXXX"
                  className="input-apaz mac-mono w-full rounded-xl px-4 py-2.5 text-sm"
                />
                <button
                  type="submit"
                  disabled={voucherBusy}
                  className="w-full rounded-xl border border-white/15 bg-white/10 py-2.5 text-sm font-semibold text-white transition hover:bg-white/15 disabled:opacity-50"
                >
                  {voucherBusy ? "Validation…" : "Activer mon code"}
                </button>
              </form>
            </div>
          </section>
          </div>
        )}

        {/* Section Gestion à distance des Playlists M3U & Xtream */}
        <section id="portal-add-playlist" className="grid gap-6 lg:grid-cols-5">
          <div className="glass-card rounded-3xl p-6 lg:col-span-2">
            <h2 className="flex items-center gap-2 text-lg font-bold text-white">
              <Plus className="h-5 w-5 text-[#7dede5]" />
              Ajouter une playlist à distance
            </h2>
            <p className="mt-1 text-xs text-[#8e9bb5]">
              Envoyez vos liens M3U ou identifiants Xtream directement sur votre TV / PS5 / PC sans tout taper à la télécommande.
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-white/5 p-1">
              <button
                type="button"
                onClick={() => setPlType("m3u")}
                className={`rounded-lg py-2 text-xs font-semibold transition ${
                  plType === "m3u" ? "bg-[#40baff]/20 text-white" : "text-[#8e9bb5]"
                }`}
              >
                Playlist M3U (URL)
              </button>
              <button
                type="button"
                onClick={() => setPlType("xtream")}
                className={`rounded-lg py-2 text-xs font-semibold transition ${
                  plType === "xtream" ? "bg-[#40baff]/20 text-white" : "text-[#8e9bb5]"
                }`}
              >
                Compte Xtream
              </button>
            </div>

            <form onSubmit={handleAddPlaylist} className="mt-4 space-y-3">
              <input
                type="text"
                required
                value={plName}
                onChange={(e) => setPlName(e.target.value)}
                placeholder="Nom (ex. Salon Principal)"
                className="input-apaz w-full rounded-xl px-3.5 py-2.5 text-sm"
              />

              {plType === "m3u" ? (
                <input
                  type="url"
                  required
                  value={plUrl}
                  onChange={(e) => setPlUrl(e.target.value)}
                  placeholder="https://fournisseur.example/playlist.m3u"
                  className="input-apaz w-full rounded-xl px-3.5 py-2.5 text-sm"
                />
              ) : (
                <>
                  <input
                    type="url"
                    required
                    value={plServer}
                    onChange={(e) => setPlServer(e.target.value)}
                    placeholder="http://serveur-xtream.example:8080"
                    className="input-apaz w-full rounded-xl px-3.5 py-2.5 text-sm"
                  />
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      required
                      value={plUser}
                      onChange={(e) => setPlUser(e.target.value)}
                      placeholder="Utilisateur"
                      className="input-apaz w-full rounded-xl px-3.5 py-2.5 text-sm"
                    />
                    <input
                      type="password"
                      required
                      value={plPass}
                      onChange={(e) => setPlPass(e.target.value)}
                      placeholder="Mot de passe"
                      className="input-apaz w-full rounded-xl px-3.5 py-2.5 text-sm"
                    />
                  </div>
                </>
              )}

              <input
                type="text"
                value={plPin}
                onChange={(e) => setPlPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="Code PIN parental (optionnel, 4-6 chiffres)"
                className="input-apaz w-full rounded-xl px-3.5 py-2.5 text-sm"
              />

              <button
                type="submit"
                disabled={plSaving}
                className="btn-apaz w-full rounded-xl py-2.5 text-sm"
              >
                {plSaving ? "Enregistrement chiffré…" : "Envoyer sur mon appareil"}
              </button>
            </form>
          </div>

          <div className="glass-card rounded-3xl p-6 lg:col-span-3">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg font-bold text-white">
                <Link2 className="h-5 w-5 text-[#40baff]" />
                Playlists synchronisées ({playlists.length})
              </h2>
              <span className="text-xs text-[#8e9bb5]">Chiffrement AES-256-GCM</span>
            </div>

            {playlists.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-dashed border-white/10 p-10 text-center text-sm text-[#8e9bb5]">
                Aucune playlist distante configurée pour cet appareil. Ajoutez une URL M3U ou un compte Xtream à gauche.
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                {playlists.map((pl) => (
                  <div
                    key={pl.id}
                    className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-[#40baff]/15 px-2 py-0.5 text-[10px] font-bold uppercase text-[#7dede5]">
                          {pl.type}
                        </span>
                        <span className="truncate font-semibold text-white">{pl.name}</span>
                        {pl.has_pin && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-white/8 px-1.5 py-0.5 text-[10px] text-[#c5d9e8]">
                            <Lock className="h-3 w-3" /> PIN
                          </span>
                        )}
                        {pl.is_locked_by_reseller && (
                          <span className="rounded-md bg-amber-400/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">
                            Protégée revendeur
                          </span>
                        )}
                      </div>
                      <p className="mt-1 truncate text-xs text-[#8e9bb5]">
                        Hôte : {pl.host_preview || "masqué"} · Mise à jour le {formatDateFr(pl.updated_at)}
                      </p>
                    </div>

                    {!pl.is_locked_by_reseller && (
                      <button
                        type="button"
                        onClick={() => handleDeletePlaylist(pl.id)}
                        className="rounded-xl border border-rose-500/25 bg-rose-500/10 p-2 text-rose-300 transition hover:bg-rose-500/20"
                        title="Supprimer cette playlist"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="mt-5 flex items-center gap-2 rounded-xl bg-white/[0.03] px-4 py-3 text-xs text-[#8e9bb5]">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#7dede5]" />
              Rappel : vos sources locales ajoutées directement dans ApazPlayer restent indépendantes et privées.
            </div>
          </div>
        </section>
      </main>
      <PayPalMeModal
        session={paypalMeSession}
        declareEndpoint="/api/portal/paypal-me/declare"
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

export default function PortalPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen">
          <BrandHeader />
          <div className="py-24 text-center text-sm text-[#8e9bb5]">Chargement du portail…</div>
        </div>
      }
    >
      <PortalContent />
    </Suspense>
  );
}

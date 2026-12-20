"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Script from "next/script";
import { ArrowRight, CheckCircle2, KeyRound, Lock, Mail, Send, Shield, Users } from "lucide-react";
import { BrandHeader } from "@/components/BrandHeader";

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        opts: {
          sitekey: string;
          theme?: "dark" | "light" | "auto";
          callback?: (token: string) => void;
          "expired-callback"?: () => void;
          "error-callback"?: () => void;
        }
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId: string) => void;
    };
  }
}

const TURNSTILE_SITE_KEY = (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "").trim();

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const space = searchParams.get("space"); // "reseller" | "admin" | null
  const mfaParam = searchParams.get("mfa");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Étape 2FA (TOTP)
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);
  const [mfaRole, setMfaRole] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState("");
  const [mfaBusy, setMfaBusy] = useState(false);

  // Cloudflare Turnstile (actif si NEXT_PUBLIC_TURNSTILE_SITE_KEY est configuré)
  const [captchaToken, setCaptchaToken] = useState("");
  const [turnstileReady, setTurnstileReady] = useState(false);
  const turnstileContainerRef = useRef<HTMLDivElement | null>(null);
  const turnstileWidgetIdRef = useRef<string | null>(null);

  const resetTurnstile = useCallback(() => {
    setCaptchaToken("");
    if (turnstileWidgetIdRef.current && window.turnstile) {
      try {
        window.turnstile.reset(turnstileWidgetIdRef.current);
      } catch {
        // Ignore reset errors if unmounted
      }
    }
  }, []);

  useEffect(() => {
    if (!TURNSTILE_SITE_KEY || !turnstileReady || mfaFactorId) return;
    const container = turnstileContainerRef.current;
    if (!container || !window.turnstile) return;
    if (turnstileWidgetIdRef.current) return;

    const widgetId = window.turnstile.render(container, {
      sitekey: TURNSTILE_SITE_KEY,
      theme: "dark",
      callback: (token: string) => setCaptchaToken(token),
      "expired-callback": () => setCaptchaToken(""),
      "error-callback": () => setCaptchaToken(""),
    });
    turnstileWidgetIdRef.current = widgetId;

    return () => {
      if (turnstileWidgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(turnstileWidgetIdRef.current);
        } catch {
          // Ignore cleanup errors
        }
      }
      turnstileWidgetIdRef.current = null;
    };
  }, [turnstileReady, mfaFactorId]);

  // Demande d'ouverture de compte revendeur
  const [showRequest, setShowRequest] = useState(false);
  const [reqName, setReqName] = useState("");
  const [reqEmail, setReqEmail] = useState("");
  const [reqVolume, setReqVolume] = useState("10–50 appareils / mois");
  const [reqMessage, setReqMessage] = useState("");
  const [reqBusy, setReqBusy] = useState(false);
  const [reqError, setReqError] = useState("");
  const [reqSentCode, setReqSentCode] = useState<string | null>(null);

  // Si déjà connecté, redirection directe vers son espace (ou étape 2FA si aal1)
  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then(async (data) => {
        if (data?.authenticated && data.profile && !data.profile.is_suspended) {
          if (data.mfa?.required || mfaParam === "1") {
            const mfaRes = await fetch("/api/auth/mfa", { cache: "no-store" });
            if (mfaRes.ok) {
              const mfaData = await mfaRes.json();
              const factor = mfaData.factors?.[0];
              if (factor?.id) {
                setMfaFactorId(factor.id);
                setMfaRole(data.profile.role);
                return;
              }
            }
          }
          if (space === "reseller") router.replace("/reseller");
          else if (data.profile.role === "super_admin") router.replace("/admin");
          else router.replace("/reseller");
        }
      })
      .catch(() => {});
  }, [router, space, mfaParam]);

  function redirectAfterAuth(role?: string | null) {
    if (space === "reseller") {
      router.push("/reseller");
    } else {
      router.push(role === "super_admin" ? "/admin" : "/reseller");
    }
    router.refresh();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (TURNSTILE_SITE_KEY && !captchaToken) {
      setError("Veuillez attendre ou valider la vérification anti-robot.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
          space: space === "admin" || space === "reseller" ? space : null,
          ...(captchaToken ? { captcha_token: captchaToken } : {}),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Identifiants incorrects.");
        resetTurnstile();
        setLoading(false);
        return;
      }

      if (data.mfa_required && data.factor_id) {
        setMfaFactorId(data.factor_id);
        setMfaRole(data.role || null);
        setMfaCode("");
        setLoading(false);
        return;
      }

      redirectAfterAuth(data.role);
    } catch (err) {
      setError((err as Error).message || "Erreur de connexion.");
      resetTurnstile();
    } finally {
      setLoading(false);
    }
  }

  async function handleMfaVerify(e: React.FormEvent) {
    e.preventDefault();
    if (!mfaFactorId) return;
    setError("");
    setMfaBusy(true);
    try {
      const res = await fetch("/api/auth/mfa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify",
          factor_id: mfaFactorId,
          code: mfaCode.replace(/\s+/g, ""),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Code 2FA invalide.");
        setMfaBusy(false);
        return;
      }
      redirectAfterAuth(data.role || mfaRole);
    } catch {
      setError("Erreur réseau lors de la vérification 2FA.");
    } finally {
      setMfaBusy(false);
    }
  }

  async function handleResellerRequest(e: React.FormEvent) {
    e.preventDefault();
    setReqError("");
    setReqBusy(true);
    try {
      const res = await fetch("/api/support/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: reqEmail.trim(),
          category: "support",
          platform: "other",
          subject: `[Demande Revendeur] ${reqName.trim()} (${reqVolume})`,
          message: [
            `Nom / Enseigne : ${reqName.trim()}`,
            `Volume estimé : ${reqVolume}`,
            reqMessage.trim() ? `Message / Contact : ${reqMessage.trim()}` : "",
          ]
            .filter(Boolean)
            .join("\n"),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setReqError(data.error || "Impossible d'envoyer votre demande.");
      } else {
        setReqSentCode(data.ticket_code || "OK");
        setReqName("");
        setReqEmail("");
        setReqMessage("");
      }
    } catch {
      setReqError("Erreur réseau. Réessayez.");
    } finally {
      setReqBusy(false);
    }
  }

  const isAdmin = space === "admin";

  return (
    <div className="min-h-screen">
      <BrandHeader />
      <main className="mx-auto max-w-4xl px-5 pb-24 pt-12 sm:px-8 sm:pt-20">
        {/* Centered Apple-style Hero */}
        <section className="mx-auto max-w-xl text-center">
          <div className="inline-flex items-center gap-2 text-xs font-medium tracking-wide text-[#8e9bb5]">
            {isAdmin ? (
              <Shield className="h-3.5 w-3.5 text-[#7dede5]" />
            ) : (
              <Users className="h-3.5 w-3.5 text-[#7dede5]" />
            )}
            <span>{isAdmin ? "Administration" : "Espace Revendeur"}</span>
          </div>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-5xl sm:leading-[1.08]">
            {isAdmin ? "Console Super-Admin" : "Connexion Revendeur"}
          </h1>
          <p className="mt-3 text-base font-normal text-[#8e9bb5] sm:text-lg">
            {isAdmin
              ? "Accès sécurisé réservé aux administrateurs."
              : "Gérez vos crédits, activez des MAC et suivez vos clients."}
          </p>
        </section>

        {/* Centered Frosted Login Card */}
        <section className="mx-auto mt-10 max-w-md space-y-4 sm:mt-12">
          <div className="relative overflow-hidden rounded-[28px] border border-white/[0.09] bg-white/[0.03] p-6 backdrop-blur-2xl sm:p-8">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-24 -top-24 h-56 w-56 rounded-full bg-[#40baff]/[0.06] blur-3xl"
            />
            {mfaFactorId ? (
              <form onSubmit={handleMfaVerify} className="relative space-y-4">
                <div className="rounded-2xl border border-[#40baff]/25 bg-[#40baff]/10 p-4 text-xs text-[#cdeeff]">
                  <div className="flex items-center gap-2 font-semibold text-white">
                    <KeyRound className="h-4 w-4 text-[#7dede5]" />
                    <span>Vérification en deux étapes (2FA)</span>
                  </div>
                  <p className="mt-1 text-[#9fb3d1]">
                    Saisissez le code à 6 chiffres généré par votre application d&apos;authentification.
                  </p>
                </div>

                <label className="block">
                  <span className="mb-2 block text-xs font-medium text-[#8e9bb5]">
                    Code 2FA (6 chiffres)
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    required
                    autoFocus
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="123456"
                    className="w-full rounded-2xl border border-white/15 bg-black/35 px-4 py-3.5 text-center font-mono text-xl tracking-[0.35em] text-white placeholder:text-[#5d6b85] outline-none transition focus:border-[#7dede5]"
                  />
                </label>

                {error && (
                  <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={mfaBusy || mfaCode.length !== 6}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-white py-3.5 text-sm font-semibold text-[#060911] transition hover:bg-white/90 active:scale-[0.99] disabled:opacity-50"
                >
                  <span>{mfaBusy ? "Vérification…" : "Valider le code"}</span>
                  {!mfaBusy && <ArrowRight className="h-4 w-4 rtl:rotate-180" />}
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    await fetch("/api/auth/me", { method: "DELETE" }).catch(() => {});
                    setMfaFactorId(null);
                    setMfaCode("");
                    setError("");
                  }}
                  className="w-full text-center text-xs text-[#6e7e99] transition hover:text-white"
                >
                  Revenir à la connexion
                </button>
              </form>
            ) : (
            <form onSubmit={handleSubmit} className="relative space-y-4">
              <label className="block">
                <span className="mb-2 block text-xs font-medium text-[#8e9bb5]">
                  Adresse e-mail
                </span>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6e7e99]" />
                  <input
                    type="email"
                    required
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="revendeur@domaine.com"
                    className="w-full rounded-2xl border border-white/12 bg-black/30 py-3.5 pl-11 pr-4 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30 focus:bg-black/45"
                  />
                </div>
              </label>

              <label className="block">
                <span className="mb-2 block text-xs font-medium text-[#8e9bb5]">
                  Mot de passe
                </span>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6e7e99]" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-2xl border border-white/12 bg-black/30 py-3.5 pl-11 pr-4 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30 focus:bg-black/45"
                  />
                </div>
              </label>

              {TURNSTILE_SITE_KEY && (
                <div className="flex justify-center pt-1">
                  <Script
                    src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
                    strategy="afterInteractive"
                    onReady={() => setTurnstileReady(true)}
                  />
                  <div ref={turnstileContainerRef} className="min-h-[65px]" />
                </div>
              )}

              {error && (
                <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading || (Boolean(TURNSTILE_SITE_KEY) && !captchaToken)}
                className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-white py-3.5 text-sm font-semibold text-[#060911] transition hover:bg-white/90 active:scale-[0.99] disabled:opacity-50"
              >
                <span>{loading ? "Connexion en cours…" : "Se connecter"}</span>
                {!loading && <ArrowRight className="h-4 w-4 rtl:rotate-180" />}
              </button>
            </form>
            )}
          </div>

          {/* Become a Reseller Card */}
          {!isAdmin && (
            <div className="rounded-[28px] border border-white/[0.08] bg-white/[0.025] p-6 backdrop-blur-xl">
              <div className="text-center">
                <h2 className="text-sm font-semibold text-white">
                  Pas encore revendeur ApazPlayer ?
                </h2>
                <p className="mt-1 text-xs text-[#8e9bb5]">
                  Tarifs dégressifs pros et crédits sans expiration.
                </p>
              </div>

              {reqSentCode ? (
                <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-emerald-400/25 bg-emerald-500/10 p-4 text-xs text-emerald-200">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                  <div>
                    <strong className="text-white">Demande envoyée ({reqSentCode})</strong>
                    <p className="mt-0.5 text-emerald-100/80">
                      Notre équipe vous répond très rapidement par e-mail avec vos accès revendeur.
                    </p>
                  </div>
                </div>
              ) : !showRequest ? (
                <div className="mt-4 flex flex-col items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowRequest(true)}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/[0.06] py-3 text-xs font-semibold text-white transition hover:bg-white/[0.12]"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Demander un compte Revendeur
                  </button>
                  <a
                    href="mailto:support@apazplayer.com?subject=Demande%20compte%20Revendeur%20ApazPlayer"
                    className="text-xs text-[#6e7e99] transition hover:text-white"
                  >
                    support@apazplayer.com
                  </a>
                </div>
              ) : (
                <form onSubmit={handleResellerRequest} className="mt-4 space-y-2.5">
                  <input
                    type="text"
                    required
                    value={reqName}
                    onChange={(e) => setReqName(e.target.value)}
                    placeholder="Votre nom ou enseigne *"
                    className="w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-2.5 text-xs text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30"
                  />
                  <input
                    type="email"
                    required
                    dir="ltr"
                    value={reqEmail}
                    onChange={(e) => setReqEmail(e.target.value)}
                    placeholder="Votre adresse e-mail *"
                    className="w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-2.5 text-xs text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30"
                  />
                  <select
                    value={reqVolume}
                    onChange={(e) => setReqVolume(e.target.value)}
                    className="w-full rounded-2xl border border-white/12 bg-[#070d1a] px-4 py-2.5 text-xs text-white outline-none transition focus:border-white/30"
                  >
                    <option value="10–50 appareils / mois">10–50 appareils / mois</option>
                    <option value="50–200 appareils / mois">50–200 appareils / mois</option>
                    <option value="200+ appareils / mois">200+ appareils / mois</option>
                  </select>
                  <textarea
                    rows={2}
                    value={reqMessage}
                    onChange={(e) => setReqMessage(e.target.value)}
                    placeholder="Message, WhatsApp ou Telegram (optionnel)"
                    className="w-full resize-none rounded-2xl border border-white/12 bg-black/30 px-4 py-2.5 text-xs text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30"
                  />
                  {reqError && (
                    <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-200">
                      {reqError}
                    </div>
                  )}
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="submit"
                      disabled={reqBusy}
                      className="flex-1 rounded-2xl bg-white py-2.5 text-xs font-semibold text-[#060911] transition hover:bg-white/90 disabled:opacity-50"
                    >
                      {reqBusy ? "Envoi…" : "Envoyer ma demande"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowRequest(false)}
                      className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-xs text-[#8e9bb5] transition hover:bg-white/[0.08] hover:text-white"
                    >
                      Annuler
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          <p className="pt-2 text-center text-xs text-[#6e7e99]">
            Vous souhaitez activer votre propre écran ?{" "}
            <Link href="/portal" className="font-medium text-white transition hover:underline">
              Portail Client
            </Link>
          </p>
        </section>
      </main>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen">
          <BrandHeader />
          <div className="py-24 text-center text-sm text-[#8e9bb5]">Chargement…</div>
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}

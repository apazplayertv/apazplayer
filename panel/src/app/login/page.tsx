"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Lock, Mail, Send, Shield, Users } from "lucide-react";
import { BrandHeader } from "@/components/BrandHeader";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const space = searchParams.get("space"); // "reseller" | "admin" | null

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Demande d'ouverture de compte revendeur
  const [showRequest, setShowRequest] = useState(false);
  const [reqName, setReqName] = useState("");
  const [reqEmail, setReqEmail] = useState("");
  const [reqVolume, setReqVolume] = useState("10–50 appareils / mois");
  const [reqMessage, setReqMessage] = useState("");
  const [reqBusy, setReqBusy] = useState(false);
  const [reqError, setReqError] = useState("");
  const [reqSentCode, setReqSentCode] = useState<string | null>(null);

  // Si déjà connecté, redirection directe vers son espace
  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.authenticated && data.profile && !data.profile.is_suspended) {
          if (space === "reseller") router.replace("/reseller");
          else if (data.profile.role === "super_admin") router.replace("/admin");
          else router.replace("/reseller");
        }
      })
      .catch(() => {});
  }, [router, space]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInErr) {
        setError("Identifiants incorrects ou compte inexistant.");
        setLoading(false);
        return;
      }

      const meRes = await fetch("/api/auth/me", { cache: "no-store" });
      if (!meRes.ok) {
        setError("Profil revendeur/admin introuvable pour ce compte.");
        setLoading(false);
        return;
      }
      const { profile } = await meRes.json();
      if (profile.is_suspended) {
        setError("Ce compte est suspendu.");
        setLoading(false);
        return;
      }
      if (space === "reseller") {
        router.push("/reseller");
      } else {
        router.push(profile.role === "super_admin" ? "/admin" : "/reseller");
      }
      router.refresh();
    } catch (err) {
      setError((err as Error).message || "Erreur de connexion.");
    } finally {
      setLoading(false);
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
      <div>
      <BrandHeader />
      <main className="mx-auto flex max-w-md flex-col px-4 pb-24 pt-10 sm:py-14">
        <div className="glass-card rounded-3xl p-8">
          <div className="mb-6 text-center">
            <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#40baff]/15 text-[#7dede5]">
              {isAdmin ? <Shield className="h-6 w-6" /> : <Users className="h-6 w-6" />}
            </div>
            <h1 className="text-2xl font-extrabold text-white">
              {isAdmin ? "Console Super-Admin" : "Connexion Revendeur"}
            </h1>
            <p className="mt-1.5 text-sm text-[#8e9bb5]">
              {isAdmin
                ? "Accès sécurisé réservé aux administrateurs ApazPlayer."
                : "Connectez-vous pour gérer vos crédits, activer des MAC et suivre vos clients."}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#8e9bb5]">
                Adresse e-mail
              </span>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#8e9bb5]" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="revendeur@domaine.com"
                  className="input-apaz w-full rounded-xl py-3 pl-10 pr-4 text-sm"
                />
              </div>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[#8e9bb5]">
                Mot de passe
              </span>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-[#8e9bb5]" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="input-apaz w-full rounded-xl py-3 pl-10 pr-4 text-sm"
                />
              </div>
            </label>

            {error && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-apaz flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm"
            >
              {loading ? "Connexion en cours…" : "Se connecter"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {!isAdmin && (
            <div className="mt-5 rounded-2xl border border-[#7dede5]/20 bg-[#7dede5]/5 p-4 text-xs text-[#c5d9e8]">
              <div className="text-center">
                <strong className="text-white">Pas encore revendeur ApazPlayer ?</strong>
                <p className="mt-1 text-[#8e9bb5]">
                  Tarifs dégressifs réservés aux pros et crédits sans expiration.
                </p>
              </div>

              {reqSentCode ? (
                <div className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3 text-emerald-200">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <strong className="text-white">Demande envoyée ({reqSentCode}) !</strong>
                    <p className="mt-0.5 text-[11px] text-emerald-100/90">
                      Notre équipe vous répond très rapidement par e-mail avec vos accès revendeur.
                    </p>
                  </div>
                </div>
              ) : !showRequest ? (
                <div className="mt-3 flex flex-col items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowRequest(true)}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#7dede5]/35 bg-[#7dede5]/15 py-2.5 text-xs font-bold text-[#c8f4ff] transition hover:bg-[#7dede5]/25 hover:text-white"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Demander un compte Revendeur
                  </button>
                  <span className="text-[11px] text-[#8e9bb5]">
                    ou écrivez directement à{" "}
                    <a
                      href="mailto:support@apazplayer.com?subject=Demande%20compte%20Revendeur%20ApazPlayer"
                      className="font-semibold text-[#7dede5] hover:underline"
                    >
                      support@apazplayer.com
                    </a>
                  </span>
                </div>
              ) : (
                <form onSubmit={handleResellerRequest} className="mt-3 space-y-2.5">
                  <input
                    type="text"
                    required
                    value={reqName}
                    onChange={(e) => setReqName(e.target.value)}
                    placeholder="Votre nom ou enseigne *"
                    className="input-apaz w-full rounded-xl px-3 py-2 text-xs"
                  />
                  <input
                    type="email"
                    required
                    value={reqEmail}
                    onChange={(e) => setReqEmail(e.target.value)}
                    placeholder="Votre adresse e-mail *"
                    className="input-apaz w-full rounded-xl px-3 py-2 text-xs"
                  />
                  <select
                    value={reqVolume}
                    onChange={(e) => setReqVolume(e.target.value)}
                    className="input-apaz w-full rounded-xl px-3 py-2 text-xs"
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
                    className="input-apaz w-full resize-none rounded-xl px-3 py-2 text-xs"
                  />
                  {reqError && (
                    <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-200">
                      {reqError}
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      disabled={reqBusy}
                      className="btn-apaz flex-1 rounded-xl py-2 text-xs disabled:opacity-50"
                    >
                      {reqBusy ? "Envoi…" : "Envoyer ma demande"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowRequest(false)}
                      className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-[#8e9bb5] hover:text-white"
                    >
                      Annuler
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          <div className="mt-5 border-t border-white/10 pt-5 text-center text-xs text-[#8e9bb5]">
            Vous souhaitez activer votre propre TV / PS5 / PC ?{" "}
            <Link href="/portal" className="font-semibold text-[#7dede5] hover:underline">
              Ouvrir le Portail Client MAC + Key
            </Link>
          </div>
        </div>
      </main>
      </div>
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

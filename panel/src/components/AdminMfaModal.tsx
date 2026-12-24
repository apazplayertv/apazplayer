"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, KeyRound, Shield, ShieldAlert, ShieldCheck, Trash2, X } from "lucide-react";

interface MfaFactor {
  id: string;
  friendly_name: string;
  created_at: string;
}

interface MfaState {
  enabled: boolean;
  required: boolean;
  current_level: string | null;
  next_level: string | null;
  factors: MfaFactor[];
}

export function AdminMfaModal({
  open,
  onClose,
  onStatusChange,
  accountLabel = "Super-Admin",
}: {
  open: boolean;
  onClose: () => void;
  onStatusChange?: (enabled: boolean) => void;
  accountLabel?: string;
}) {
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<MfaState | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Enrollment state
  const [enrolling, setEnrolling] = useState(false);
  const [enrollData, setEnrollData] = useState<{
    factor_id: string;
    qr_code: string;
    secret: string;
  } | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/mfa", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Impossible de charger le statut 2FA.");
      } else {
        setStatus(data);
        onStatusChange?.(Boolean(data.enabled));
      }
    } catch {
      setError("Erreur réseau lors du chargement 2FA.");
    } finally {
      setLoading(false);
    }
  }, [onStatusChange]);

  useEffect(() => {
    if (open) {
      setEnrollData(null);
      setCode("");
      setSuccess("");
      void loadStatus();
    }
  }, [open, loadStatus]);

  async function startEnroll() {
    setEnrolling(true);
    setError("");
    setSuccess("");
    try {
      const res = await fetch("/api/auth/mfa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "enroll", friendly_name: `ApazPlayer ${accountLabel}` }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Impossible d'initialiser la 2FA.");
      } else {
        setEnrollData({
          factor_id: data.factor_id,
          qr_code: data.qr_code,
          secret: data.secret,
        });
      }
    } catch {
      setError("Erreur réseau.");
    } finally {
      setEnrolling(false);
    }
  }

  async function confirmEnroll(e: React.FormEvent) {
    e.preventDefault();
    if (!enrollData) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/auth/mfa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify",
          factor_id: enrollData.factor_id,
          code: code.replace(/\s+/g, ""),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Code invalide.");
      } else {
        setEnrollData(null);
        setCode("");
        setSuccess("Double authentification (2FA) activée avec succès !");
        await loadStatus();
      }
    } catch {
      setError("Erreur réseau.");
    } finally {
      setBusy(false);
    }
  }

  async function removeFactor(factorId: string) {
    if (!confirm("Désactiver la double authentification (2FA) sur votre compte Super-Admin ?")) {
      return;
    }
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      const res = await fetch("/api/auth/mfa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "unenroll", factor_id: factorId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Impossible de désactiver la 2FA.");
      } else {
        setSuccess("Facteur 2FA supprimé.");
        await loadStatus();
      }
    } catch {
      setError("Erreur réseau.");
    } finally {
      setBusy(false);
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-3xl border border-white/12 bg-[#0b1222] p-6 text-white shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-2 text-[#8e9bb5] transition hover:bg-white/10 hover:text-white"
          aria-label="Fermer"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#40baff]/15 text-[#7dede5]">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold">Sécurité Super-Admin (2FA)</h2>
            <p className="text-xs text-[#8e9bb5]">
              Protection TOTP (Google Authenticator, Authy, Apple Passwords)
            </p>
          </div>
        </div>

        <div className="mt-5 space-y-4">
          {loading && !status && (
            <div className="py-6 text-center text-xs text-[#8e9bb5]">Chargement…</div>
          )}

          {error && (
            <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
              {error}
            </div>
          )}

          {success && (
            <div className="flex items-center gap-2 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          {status && !enrollData && (
            <div className="space-y-4">
              {status.enabled ? (
                <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/10 p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-emerald-200">
                    <ShieldCheck className="h-4 w-4" />
                    <span>2FA activée (niveau {status.current_level || "aal2"})</span>
                  </div>
                  <p className="mt-1 text-xs text-emerald-100/75">
                    Un code à 6 chiffres est exigé à chaque connexion et vérifié côté serveur sur toutes les routes admin.
                  </p>
                  <div className="mt-3 space-y-2">
                    {status.factors.map((f) => (
                      <div
                        key={f.id}
                        className="flex items-center justify-between rounded-xl border border-white/10 bg-black/25 px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <KeyRound className="h-3.5 w-3.5 text-[#7dede5]" />
                          <span>{f.friendly_name}</span>
                        </div>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => removeFactor(f.id)}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-rose-300 transition hover:bg-rose-500/15 disabled:opacity-50"
                        >
                          <Trash2 className="h-3 w-3" />
                          Retirer
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-amber-400/25 bg-amber-500/10 p-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-amber-200">
                    <ShieldAlert className="h-4 w-4" />
                    <span>2FA non encore activée</span>
                  </div>
                  <p className="mt-1 text-xs text-amber-100/80">
                    Activez la double authentification TOTP pour bloquer tout accès même si votre mot de passe venait à fuiter.
                  </p>
                  <button
                    type="button"
                    disabled={enrolling}
                    onClick={startEnroll}
                    className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-white py-2.5 text-xs font-semibold text-[#060911] transition hover:bg-white/90 disabled:opacity-50"
                  >
                    <ShieldCheck className="h-4 w-4" />
                    {enrolling ? "Génération du QR Code…" : "Activer la 2FA maintenant"}
                  </button>
                </div>
              )}
            </div>
          )}

          {enrollData && (
            <form onSubmit={confirmEnroll} className="space-y-4">
              <div className="rounded-2xl border border-white/10 bg-black/30 p-4 text-center">
                <p className="text-xs text-[#8e9bb5]">
                  1. Scannez ce QR Code avec votre application d&apos;authentification :
                </p>
                <div className="mx-auto mt-3 inline-block rounded-2xl bg-white p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={enrollData.qr_code}
                    alt="QR Code 2FA TOTP"
                    className="h-44 w-44"
                  />
                </div>
                <p className="mt-3 text-[11px] text-[#8e9bb5]">
                  Ou saisissez la clé manuellement :
                </p>
                <code className="mt-1 block break-all rounded-lg bg-white/5 px-2.5 py-1.5 text-[11px] font-mono text-[#7dede5]">
                  {enrollData.secret}
                </code>
              </div>

              <label className="block">
                <span className="mb-1.5 block text-xs text-[#8e9bb5]">
                  2. Saisissez le code à 6 chiffres affiché par votre application :
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="123456"
                  className="w-full rounded-2xl border border-white/15 bg-black/40 px-4 py-3 text-center text-lg font-mono tracking-[0.35em] text-white outline-none focus:border-[#7dede5]"
                />
              </label>

              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={busy || code.length !== 6}
                  className="flex-1 rounded-2xl bg-white py-2.5 text-xs font-semibold text-[#060911] transition hover:bg-white/90 disabled:opacity-50"
                >
                  {busy ? "Vérification…" : "Confirmer et activer"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEnrollData(null);
                    setCode("");
                  }}
                  className="rounded-2xl border border-white/12 bg-white/5 px-4 py-2.5 text-xs text-[#8e9bb5] hover:text-white"
                >
                  Annuler
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

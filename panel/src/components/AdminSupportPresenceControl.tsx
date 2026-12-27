"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Check, Headphones, Loader2, X } from "lucide-react";
import {
  DEFAULT_SUPPORT_PRESENCE,
  formatCountdown,
  resolveEffectiveSupportStatus,
  SUPPORT_REF_TIMEZONE,
  type SupportPresenceConfig,
  type SupportPresenceMode,
} from "@/lib/support-hours";

export const SUPPORT_PRESENCE_EVENT = "apaz:support-presence-updated";

const DURATION_OPTIONS: Array<{ label: string; minutes: number | null }> = [
  { label: "Sans horaire", minutes: null },
  { label: "30 min", minutes: 30 },
  { label: "1h", minutes: 60 },
  { label: "2h", minutes: 120 },
  { label: "4h", minutes: 240 },
  { label: "6h", minutes: 360 },
  { label: "8h", minutes: 480 },
];

export function AdminSupportPresenceControl() {
  const [config, setConfig] = useState<SupportPresenceConfig>(DEFAULT_SUPPORT_PRESENCE);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);
  const [error, setError] = useState("");
  const [offlineOpen, setOfflineOpen] = useState(false);
  const [customMessage, setCustomMessage] = useState("");
  const [selectedDuration, setSelectedDuration] = useState<number | null>(null);
  const [tick, setTick] = useState(0);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/support-status", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as SupportPresenceConfig;
      setConfig(json);
      if (typeof json.customMessage === "string") setCustomMessage(json.customMessage);
    } catch {
      // Keep default on transient error
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    load();
    const onExternalUpdate = (ev: Event) => {
      const custom = ev as CustomEvent<SupportPresenceConfig>;
      if (custom.detail) {
        setConfig(custom.detail);
      } else {
        load();
      }
    };
    window.addEventListener(SUPPORT_PRESENCE_EVENT, onExternalUpdate);
    const id = window.setInterval(() => setTick((t) => t + 1), 60_000);
    return () => {
      window.removeEventListener(SUPPORT_PRESENCE_EVENT, onExternalUpdate);
      window.clearInterval(id);
    };
  }, [load]);

  const updateStatus = useCallback(
    async (payload: {
      mode: SupportPresenceMode;
      durationMinutes?: number | null;
      returnAt?: string | null;
      customMessage?: string | null;
    }) => {
      setSaving(true);
      setError("");
      setSavedOk(false);
      try {
        const res = await fetch("/api/admin/support-status", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          setError(json.error || "Erreur lors de la mise à jour.");
          return;
        }
        const saved = json as SupportPresenceConfig;
        setConfig(saved);
        setOfflineOpen(false);
        setSavedOk(true);
        window.setTimeout(() => setSavedOk(false), 2500);
        window.dispatchEvent(new CustomEvent(SUPPORT_PRESENCE_EVENT, { detail: saved }));
      } catch {
        setError("Connexion impossible.");
      } finally {
        setSaving(false);
      }
    },
    []
  );

  void tick;
  const effective = resolveEffectiveSupportStatus(config, new Date(), SUPPORT_REF_TIMEZONE, "fr-FR");
  const isOffline = effective.mode === "offline";

  const statusSummary = (() => {
    if (!loaded) return "Chargement…";
    if (!isOffline) return "En ligne · visible côté clients";
    const msg = effective.customMessage ? `« ${effective.customMessage} »` : null;
    if (effective.effectiveState === "returning_soon") {
      return msg ? `Hors ligne · ${msg}` : "Hors ligne · retour imminent";
    }
    if (effective.returnTimeLabel && effective.minutesUntilReturn !== null) {
      const eta = `retour à ${effective.returnTimeLabel} (${formatCountdown(effective.minutesUntilReturn)})`;
      return msg ? `Hors ligne · ${msg} · ${eta}` : `Hors ligne · ${eta}`;
    }
    return msg ? `Hors ligne · ${msg}` : "Hors ligne";
  })();

  return (
    <div className="rounded-2xl border border-white/[0.09] bg-white/[0.03] px-3.5 py-3 backdrop-blur-xl sm:px-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* Current status */}
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${
              isOffline
                ? "border-rose-400/35 bg-rose-400/10 text-rose-300"
                : "border-emerald-400/35 bg-emerald-400/10 text-emerald-300"
            }`}
          >
            <Headphones className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <span>Support humain</span>
              <span
                className={`h-2 w-2 shrink-0 rounded-full ${
                  isOffline
                    ? "bg-rose-400 shadow-[0_0_8px_rgba(251,113,133,0.65)]"
                    : "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.65)]"
                }`}
              />
              {savedOk && (
                <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-emerald-300">
                  <Check className="h-3 w-3" />
                  Enregistré
                </span>
              )}
            </div>
            <p className="truncate text-[11px] text-[#9db4d2]">{statusSummary}</p>
          </div>
        </div>

        {/* Simple 2-way toggle */}
        <div className="flex shrink-0 items-center gap-1.5">
          <div className="inline-flex items-center rounded-xl border border-white/10 bg-black/25 p-0.5">
            <button
              type="button"
              disabled={saving}
              onClick={() => updateStatus({ mode: "online" })}
              className={`inline-flex items-center gap-1.5 rounded-[10px] px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                !isOffline && !offlineOpen
                  ? "bg-emerald-400/20 text-emerald-200"
                  : "text-[#8e9bb5] hover:text-white"
              }`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              En ligne
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => setOfflineOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-[10px] px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                isOffline || offlineOpen
                  ? "bg-rose-400/20 text-rose-200"
                  : "text-[#8e9bb5] hover:text-white"
              }`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
              Absent
            </button>
          </div>

          {saving && <Loader2 className="h-3.5 w-3.5 animate-spin text-[#7dede5]" />}
        </div>
      </div>

      {/* Ultra-simple offline drawer */}
      {offlineOpen && (
        <div className="mt-3 space-y-2.5 rounded-xl border border-white/10 bg-black/30 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium text-[#c5d9e8]">
              Message d&apos;absence (optionnel)
            </span>
            <button
              type="button"
              onClick={() => setOfflineOpen(false)}
              className="rounded-lg p-1 text-[#8e9bb5] hover:bg-white/10 hover:text-white"
              aria-label="Fermer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <input
            type="text"
            maxLength={200}
            value={customMessage}
            onChange={(e) => setCustomMessage(e.target.value)}
            placeholder="Ex : En pause, je reviens ce soir…"
            className="w-full rounded-xl border border-white/12 bg-[#040a18] px-3 py-2 text-xs text-white placeholder-[#6e7e99] outline-none transition focus:border-white/30"
          />

          <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
            <div className="flex flex-wrap items-center gap-1">
              {DURATION_OPTIONS.map((opt) => {
                const active = selectedDuration === opt.minutes;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setSelectedDuration(opt.minutes)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                      active
                        ? "border-rose-400/45 bg-rose-400/15 text-rose-100"
                        : "border-white/10 bg-white/[0.03] text-[#8e9bb5] hover:text-white"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={() =>
                updateStatus({
                  mode: "offline",
                  durationMinutes: selectedDuration,
                  returnAt: selectedDuration === null ? null : undefined,
                  customMessage: customMessage.trim() || null,
                })
              }
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-white px-4 py-1.5 text-xs font-semibold text-[#060911] transition hover:bg-white/90 disabled:opacity-50"
            >
              {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Mettre Absent
            </button>
          </div>
        </div>
      )}

      {error && <p className="mt-2 text-[11px] font-medium text-rose-300">{error}</p>}
    </div>
  );
}

/**
 * Subtle anti-forget reminder shown inside the admin ticket reply view
 * whenever the admin is manually set to `offline`.
 */
export function AdminOfflineReminderBanner() {
  const [config, setConfig] = useState<SupportPresenceConfig | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/support-status", { cache: "no-store" });
      if (!res.ok) return;
      setConfig((await res.json()) as SupportPresenceConfig);
    } catch {
      // Ignore transient errors
    }
  }, []);

  useEffect(() => {
    load();
    const onExternalUpdate = (ev: Event) => {
      const custom = ev as CustomEvent<SupportPresenceConfig>;
      if (custom.detail) setConfig(custom.detail);
      else load();
    };
    window.addEventListener(SUPPORT_PRESENCE_EVENT, onExternalUpdate);
    return () => window.removeEventListener(SUPPORT_PRESENCE_EVENT, onExternalUpdate);
  }, [load]);

  if (!config || config.mode !== "offline") return null;

  const effective = resolveEffectiveSupportStatus(config, new Date(), SUPPORT_REF_TIMEZONE, "fr-FR");
  if (effective.mode !== "offline") return null;

  const switchMode = async (mode: "online") => {
    setBusy(true);
    try {
      const res = await fetch("/api/admin/support-status", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode }),
      });
      if (!res.ok) return;
      const saved = (await res.json()) as SupportPresenceConfig;
      setConfig(saved);
      window.dispatchEvent(new CustomEvent(SUPPORT_PRESENCE_EVENT, { detail: saved }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-400/30 bg-rose-400/10 px-3 py-2 text-[11px] text-rose-100">
      <div className="flex items-center gap-1.5">
        <span className="h-2 w-2 shrink-0 rounded-full bg-rose-400" />
        <span>
          Support actuellement <strong>Absent</strong>
          {effective.customMessage
            ? ` — « ${effective.customMessage} »`
            : effective.effectiveState === "returning_soon"
              ? " (retour imminent)"
              : effective.returnTimeLabel
                ? ` (retour à ${effective.returnTimeLabel})`
                : ""}
        </span>
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={() => switchMode("online")}
        className="rounded-lg border border-emerald-400/45 bg-emerald-400/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-100 transition hover:bg-emerald-400/30 disabled:opacity-50"
      >
        Repasser En ligne
      </button>
    </div>
  );
}

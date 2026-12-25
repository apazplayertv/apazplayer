"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Clock, Headphones, Loader2, Power, RefreshCw, Sparkles, X } from "lucide-react";
import {
  DEFAULT_SUPPORT_PRESENCE,
  formatCountdown,
  resolveEffectiveSupportStatus,
  SUPPORT_REF_TIMEZONE,
  type SupportPresenceConfig,
  type SupportPresenceMode,
  type SupportPresenceReason,
} from "@/lib/support-hours";

export const SUPPORT_PRESENCE_EVENT = "apaz:support-presence-updated";

const DURATION_PRESETS: Array<{ label: string; minutes: number }> = [
  { label: "15 min", minutes: 15 },
  { label: "30 min", minutes: 30 },
  { label: "1h", minutes: 60 },
  { label: "2h", minutes: 120 },
  { label: "4h", minutes: 240 },
];

const REASON_PRESETS: Array<{ code: SupportPresenceReason; label: string }> = [
  { code: "break", label: "Pause" },
  { code: "back_soon", label: "De retour bientôt" },
  { code: "away", label: "Indisponible" },
  { code: "after_hours", label: "Hors horaires" },
  { code: "holiday", label: "Fermeture exceptionnelle" },
];

function getNextParisNoonIso(now: Date = new Date()): string {
  // Compute next 12:00 Europe/Paris reliably using Intl offset
  const partsFmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: SUPPORT_REF_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  });
  const map: Record<string, number> = {};
  for (const p of partsFmt.formatToParts(now)) {
    if (p.type !== "literal") map[p.type] = Number(p.value);
  }
  const dayOffset = map.hour >= 12 ? 1 : 0;
  const guessUtc = Date.UTC(map.year, map.month - 1, map.day + dayOffset, 12, 0, 0, 0);
  const check = new Intl.DateTimeFormat("en-CA", {
    timeZone: SUPPORT_REF_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(guessUtc));
  const cmap: Record<string, number> = {};
  for (const p of check) {
    if (p.type !== "literal") cmap[p.type] = Number(p.value);
  }
  const asUtc = Date.UTC(cmap.year, cmap.month - 1, cmap.day, cmap.hour, cmap.minute, 0, 0);
  const offset = asUtc - guessUtc;
  return new Date(guessUtc - offset).toISOString();
}

function toLocalTimeInputValue(date: Date): string {
  const h = String(date.getHours()).padStart(2, "0");
  const m = String(date.getMinutes()).padStart(2, "0");
  return `${h}:${m}`;
}

function buildIsoFromLocalTime(hhmm: string): string | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  const now = new Date();
  const target = new Date(now);
  target.setHours(h, m, 0, 0);
  if (target.getTime() <= now.getTime()) {
    target.setDate(target.getDate() + 1);
  }
  return target.toISOString();
}

export function AdminSupportPresenceControl() {
  const [config, setConfig] = useState<SupportPresenceConfig>(DEFAULT_SUPPORT_PRESENCE);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [offlineOpen, setOfflineOpen] = useState(false);
  const [selectedReason, setSelectedReason] = useState<SupportPresenceReason | null>("break");
  const [customTime, setCustomTime] = useState(() =>
    toLocalTimeInputValue(new Date(Date.now() + 60 * 60_000))
  );
  const [tick, setTick] = useState(0);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/support-status", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as SupportPresenceConfig;
      setConfig(json);
      if (json.reason) setSelectedReason(json.reason);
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
      reason?: SupportPresenceReason | null;
    }) => {
      setSaving(true);
      setError("");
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
        if (payload.mode !== "offline") {
          setOfflineOpen(false);
        } else {
          setOfflineOpen(false);
        }
        window.dispatchEvent(new CustomEvent(SUPPORT_PRESENCE_EVENT, { detail: saved }));
      } catch {
        setError("Connexion impossible.");
      } finally {
        setSaving(false);
      }
    },
    []
  );

  // Recompute status periodically via `tick`
  void tick;
  const effective = resolveEffectiveSupportStatus(config, new Date(), SUPPORT_REF_TIMEZONE, "fr-FR");

  const statusTone =
    effective.effectiveState === "online"
      ? "border-emerald-400/35 bg-emerald-400/10 text-emerald-200"
      : effective.effectiveState === "returning_soon"
        ? "border-amber-400/40 bg-amber-400/12 text-amber-200"
        : effective.effectiveState === "offline"
          ? "border-rose-400/35 bg-rose-400/10 text-rose-200"
          : "border-white/15 bg-white/[0.05] text-[#c5d9e8]";

  const dotColor =
    effective.effectiveState === "online"
      ? "bg-emerald-400 shadow-[0_0_8px_#34d399]"
      : effective.effectiveState === "returning_soon"
        ? "bg-amber-400 animate-pulse"
        : effective.effectiveState === "offline"
          ? "bg-rose-400"
          : "bg-[#8e9bb5]";

  const statusSummary = (() => {
    if (!loaded) return "Chargement…";
    if (effective.effectiveState === "online") {
      return effective.isManualOverride
        ? "En ligne (forcé manuellement)"
        : `En ligne · Auto (ferme à ${effective.nextChangeTimeLabel})`;
    }
    if (effective.effectiveState === "returning_soon") {
      return "Absent · Retour imminent affiché aux clients";
    }
    if (effective.effectiveState === "offline") {
      if (effective.returnTimeLabel && effective.minutesUntilReturn !== null) {
        return `Absent · Retour à ${effective.returnTimeLabel} (dans ${formatCountdown(effective.minutesUntilReturn)})`;
      }
      return "Absent · Sans heure de retour";
    }
    return `Auto · Hors horaires (ouvre à ${effective.nextChangeTimeLabel} dans ${formatCountdown(effective.minutesUntilChange)})`;
  })();

  return (
    <div className="rounded-2xl border border-white/[0.09] bg-white/[0.03] px-3.5 py-3 backdrop-blur-xl sm:px-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* Current status summary */}
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${statusTone}`}
          >
            <Headphones className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-white">
              <span>Support humain</span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${statusTone}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
                {effective.mode === "online"
                  ? "En ligne"
                  : effective.mode === "offline"
                    ? effective.effectiveState === "returning_soon"
                      ? "Retour imminent"
                      : "Absent"
                    : effective.isOpen
                      ? "Auto · Ouvert"
                      : "Auto · Fermé"}
              </span>
            </div>
            <p className="truncate text-[11px] text-[#9db4d2]">{statusSummary}</p>
          </div>
        </div>

        {/* 3 quick mode buttons */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={saving}
            onClick={() => updateStatus({ mode: "online" })}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
              effective.mode === "online"
                ? "border-emerald-400/50 bg-emerald-400/20 text-emerald-200 shadow-[0_0_16px_-4px_rgba(52,211,153,0.45)]"
                : "border-white/12 bg-white/[0.04] text-[#c5d9e8] hover:border-emerald-400/35 hover:text-white"
            }`}
          >
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            En ligne
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => setOfflineOpen((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
              effective.mode === "offline" || offlineOpen
                ? "border-amber-400/50 bg-amber-400/20 text-amber-200"
                : "border-white/12 bg-white/[0.04] text-[#c5d9e8] hover:border-amber-400/35 hover:text-white"
            }`}
          >
            <Power className="h-3 w-3" />
            Absent
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => updateStatus({ mode: "auto" })}
            title="Suivre les horaires automatiques (12h–06h Paris)"
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
              effective.mode === "auto"
                ? "border-[#7dede5]/45 bg-[#7dede5]/15 text-[#7dede5]"
                : "border-white/12 bg-white/[0.04] text-[#c5d9e8] hover:border-[#7dede5]/35 hover:text-white"
            }`}
          >
            <RefreshCw className="h-3 w-3" />
            Auto
          </button>

          {saving && <Loader2 className="h-3.5 w-3.5 animate-spin text-[#7dede5]" />}
        </div>
      </div>

      {/* Inline quick-picker when setting Offline */}
      {offlineOpen && (
        <div className="mt-3 space-y-2.5 rounded-xl border border-amber-400/25 bg-[#071124]/80 p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-200">
              <Clock className="h-3.5 w-3.5" />
              <span>Dans combien de temps reviens-tu ?</span>
            </div>
            <button
              type="button"
              onClick={() => setOfflineOpen(false)}
              className="rounded-lg p-1 text-[#8e9bb5] hover:bg-white/10 hover:text-white"
              aria-label="Fermer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Optional reason chips (translated in 11 languages on client) */}
          <div className="flex flex-wrap items-center gap-1.5">
            {REASON_PRESETS.map((r) => (
              <button
                key={r.code}
                type="button"
                onClick={() => setSelectedReason((prev) => (prev === r.code ? null : r.code))}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                  selectedReason === r.code
                    ? "border-amber-300/50 bg-amber-400/20 text-amber-100"
                    : "border-white/10 bg-white/[0.03] text-[#9db4d2] hover:text-white"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          {/* Quick durations */}
          <div className="flex flex-wrap items-center gap-1.5">
            {DURATION_PRESETS.map((d) => (
              <button
                key={d.minutes}
                type="button"
                disabled={saving}
                onClick={() =>
                  updateStatus({
                    mode: "offline",
                    durationMinutes: d.minutes,
                    reason: selectedReason,
                  })
                }
                className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-amber-400/20 disabled:opacity-50"
              >
                {d.label}
              </button>
            ))}
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                updateStatus({
                  mode: "offline",
                  returnAt: getNextParisNoonIso(),
                  reason: selectedReason ?? "after_hours",
                })
              }
              className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-amber-400/20 disabled:opacity-50"
            >
              12h (Paris)
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                updateStatus({
                  mode: "offline",
                  returnAt: null,
                  reason: selectedReason,
                })
              }
              className="rounded-xl border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-[#c5d9e8] transition hover:bg-white/10 disabled:opacity-50"
            >
              Sans heure
            </button>
          </div>

          {/* Custom time */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <label className="inline-flex items-center gap-1.5 text-[11px] text-[#9db4d2]">
              <Sparkles className="h-3 w-3 text-[#7dede5]" />
              <span>Heure précise :</span>
            </label>
            <input
              type="time"
              value={customTime}
              onChange={(e) => setCustomTime(e.target.value)}
              className="rounded-lg border border-white/15 bg-[#040a18] px-2.5 py-1 text-xs text-white outline-none focus:border-amber-300/60"
            />
            <button
              type="button"
              disabled={saving || !customTime}
              onClick={() => {
                const iso = buildIsoFromLocalTime(customTime);
                if (!iso) {
                  setError("Heure invalide.");
                  return;
                }
                updateStatus({
                  mode: "offline",
                  returnAt: iso,
                  reason: selectedReason,
                });
              }}
              className="rounded-xl bg-amber-400 px-3 py-1 text-xs font-semibold text-[#060911] transition hover:bg-amber-300 disabled:opacity-50"
            >
              Valider
            </button>
          </div>
        </div>
      )}

      {error && (
        <p className="mt-2 text-[11px] font-medium text-rose-300">{error}</p>
      )}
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

  const switchMode = async (mode: "online" | "auto") => {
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
    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/35 bg-amber-400/10 px-3 py-2 text-[11px] text-amber-100">
      <div className="flex items-center gap-1.5">
        <Power className="h-3.5 w-3.5 shrink-0 text-amber-300" />
        <span>
          Tu es actuellement affiché <strong>Absent</strong>
          {effective.effectiveState === "returning_soon"
            ? " (retour imminent)"
            : effective.returnTimeLabel
              ? ` (retour à ${effective.returnTimeLabel})`
              : ""}
          .
        </span>
      </div>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={busy}
          onClick={() => switchMode("online")}
          className="rounded-lg border border-emerald-400/45 bg-emerald-400/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-100 transition hover:bg-emerald-400/30 disabled:opacity-50"
        >
          Repasser En ligne
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => switchMode("auto")}
          className="rounded-lg border border-white/15 bg-white/[0.06] px-2 py-1 text-[11px] font-medium text-[#c5d9e8] transition hover:bg-white/12 disabled:opacity-50"
        >
          Auto
        </button>
      </div>
    </div>
  );
}

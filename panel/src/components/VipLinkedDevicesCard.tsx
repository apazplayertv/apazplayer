"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  Tv,
  X,
} from "lucide-react";

interface LinkedDeviceItem {
  device_id: string;
  mac_address: string;
  member_code: string;
  platform: string;
  app_version?: string;
  label: string;
  sync_enabled: boolean;
  is_current: boolean;
  is_primary: boolean;
  linked_at: string | null;
}

interface SuggestedDeviceItem {
  member_code: string;
  platform: string;
  app_version?: string;
  playlists_count: number;
  last_seen_at?: string | null;
}

const DISMISSED_SUGGESTIONS_KEY = "apaz_dismissed_suggested_devices";

function readDismissedSuggestions(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(DISMISSED_SUGGESTIONS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

interface AccountResponse {
  migration_ready: boolean;
  account: { id: string; label: string; playlists_version: number } | null;
  current_device_id: string | null;
  min_sync_versions?: Record<string, string>;
  library_sync?: { version: number; updated_at: string } | null;
  devices: LinkedDeviceItem[];
  suggested_devices?: SuggestedDeviceItem[];
}

function isVersionBelow(current: string | undefined, required: string | undefined): boolean {
  if (!required) return false;
  if (!current) return true;
  const parse = (v: string) => {
    const m = v.match(/(\d+)\.(\d+)\.(\d+)/);
    return m ? m.slice(1).map(Number) : null;
  };
  const a = parse(current);
  const b = parse(required);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] < b[i];
  }
  return false;
}

function formatSyncAgo(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 1000));
  if (diffSec < 60) return `il y a ${diffSec} s`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `il y a ${diffMin} min`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `il y a ${diffH} h`;
  return `il y a ${Math.floor(diffH / 24)} j`;
}

export function VipLinkedDevicesCard() {
  const [data, setData] = useState<AccountResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [linkMode, setLinkMode] = useState<"code" | "mac">("code");
  const [memberCodeInput, setMemberCodeInput] = useState("");
  const [mac, setMac] = useState("");
  const [deviceKey, setDeviceKey] = useState("");
  const [label, setLabel] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [dismissedCodes, setDismissedCodes] = useState<string[]>([]);

  useEffect(() => {
    setDismissedCodes(readDismissedSuggestions());
  }, []);

  function dismissSuggestion(memberCode: string) {
    setDismissedCodes((prev) => {
      const next = prev.includes(memberCode) ? prev : [...prev, memberCode];
      try {
        window.localStorage.setItem(DISMISSED_SUGGESTIONS_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/vip/account", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as AccountResponse;
      setData(json);
    } catch {
      // Silencieux pour ne jamais perturber l'Espace Membre
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Si la migration 028 n'est pas encore appliquée en base, on n'affiche rien.
  if (loading || !data || !data.migration_ready) {
    return null;
  }

  async function handleLink(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      const payload =
        linkMode === "code"
          ? { member_code: memberCodeInput.trim().toUpperCase(), label: label.trim() }
          : { mac_address: mac.trim(), device_key: deviceKey.trim(), label: label.trim() };
      const res = await fetch("/api/vip/account/link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error || "Impossible de lier cet appareil.");
        return;
      }
      setMemberCodeInput("");
      setMac("");
      setDeviceKey("");
      setLabel("");
      setShowForm(false);
      setSuccess("Appareil lié avec succès. Vos playlists sont désormais synchronisées.");
      await load();
    } catch {
      setError("Erreur réseau. Réessayez dans un instant.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleSync(item: LinkedDeviceItem) {
    setError(null);
    setBusyId(item.device_id);
    try {
      const res = await fetch(`/api/vip/account/devices/${item.device_id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sync_enabled: !item.sync_enabled }),
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: string };
        setError(json.error || "Impossible de modifier la synchronisation.");
        return;
      }
      await load();
    } finally {
      setBusyId(null);
    }
  }

  async function handleQuickLink(item: SuggestedDeviceItem) {
    setError(null);
    setSuccess(null);
    setBusyId(item.member_code);
    try {
      const res = await fetch("/api/vip/account/link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          member_code: item.member_code,
          label: item.platform.toUpperCase(),
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error || "Impossible de lier cet appareil.");
        return;
      }
      setSuccess(
        item.playlists_count > 0
          ? `${item.platform.toUpperCase()} lié ! ${item.playlists_count} playlist(s) synchronisée(s) automatiquement.`
          : `${item.platform.toUpperCase()} lié avec succès. Vos playlists sont désormais synchronisées.`
      );
      await load();
    } catch {
      setError("Erreur réseau. Réessayez dans un instant.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleUnlink(item: LinkedDeviceItem) {
    setError(null);
    setBusyId(item.device_id);
    try {
      const res = await fetch(`/api/vip/account/devices/${item.device_id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = (await res.json()) as { error?: string };
        setError(json.error || "Impossible de délier cet appareil.");
        return;
      }
      setSuccess(`${item.label} a été délié. Ses playlists locales restent intactes.`);
      await load();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="rounded-[28px] border border-white/[0.08] bg-white/[0.025] p-5 backdrop-blur-2xl sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <Link2 className="h-4 w-4 shrink-0 text-[#7dede5]" />
          <h3 className="text-base font-semibold tracking-tight text-white">Appareils</h3>
          {data.library_sync?.updated_at && (
            <span className="rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-medium text-emerald-200">
              Sync bibliothèque · {formatSyncAgo(data.library_sync.updated_at)}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1 rounded-full border border-white/12 bg-white/[0.04] px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-white/25 hover:bg-white/[0.08] hover:text-white"
            title="Actualiser le statut de synchronisation"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setSuccess(null);
              setShowForm((prev) => !prev);
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.05] px-3.5 py-1.5 text-xs font-medium text-white transition hover:border-white/25 hover:bg-white/[0.1]"
          >
            {showForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            {showForm ? "Fermer" : "Lier"}
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-3 rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
          {error}
        </div>
      )}

      {success && (
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {data.suggested_devices &&
        data.suggested_devices.filter((sib) => !dismissedCodes.includes(sib.member_code)).length > 0 && (
          <div className="mt-3 space-y-2">
            {data.suggested_devices
              .filter((sib) => !dismissedCodes.includes(sib.member_code))
              .map((sib) => (
                <div
                  key={sib.member_code}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cyan-400/25 bg-cyan-500/[0.08] px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    <Tv className="h-4 w-4 shrink-0 text-[#7dede5]" />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-white uppercase">
                          {sib.platform.replace(/_/g, " ")}
                        </span>
                        {sib.app_version && (
                          <span className="font-mono text-[10px] text-[#9fb2ce]">
                            v{sib.app_version.replace(/^v+/i, "")}
                          </span>
                        )}
                        <span className="rounded-full bg-cyan-400/15 px-2 py-0.5 text-[10px] font-medium text-cyan-200">
                          Détecté
                        </span>
                      </div>
                      <p className="mt-0.5 font-mono text-[11px] text-[#9fb2ce]">
                        {sib.member_code}
                        {sib.playlists_count > 0
                          ? ` · ${sib.playlists_count} playlist${sib.playlists_count > 1 ? "s" : ""}`
                          : ""}
                        {sib.last_seen_at ? ` · vu ${formatSyncAgo(sib.last_seen_at)}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busyId === sib.member_code}
                      onClick={() => handleQuickLink(sib)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-cyan-400 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-cyan-300 disabled:opacity-60"
                    >
                      {busyId === sib.member_code ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Link2 className="h-3.5 w-3.5" />
                      )}
                      Lier &amp; synchroniser
                    </button>
                    <button
                      type="button"
                      onClick={() => dismissSuggestion(sib.member_code)}
                      title="Masquer cette suggestion"
                      aria-label="Masquer cette suggestion"
                      className="flex h-7 w-7 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-[#9fb2ce] transition hover:border-white/25 hover:bg-white/[0.1] hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
          </div>
        )}

      {showForm && (
        <form onSubmit={handleLink} className="mt-4 space-y-3 rounded-xl border border-white/10 bg-black/20 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setLinkMode("code")}
              className={`rounded-full px-3 py-1 text-[11px] font-medium transition ${
                linkMode === "code"
                  ? "bg-cyan-400 text-slate-950"
                  : "border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10"
              }`}
            >
              Code membre (APZ-XXXXXX)
            </button>
            <button
              type="button"
              onClick={() => setLinkMode("mac")}
              className={`rounded-full px-3 py-1 text-[11px] font-medium transition ${
                linkMode === "mac"
                  ? "bg-cyan-400 text-slate-950"
                  : "border border-white/15 bg-white/5 text-slate-300 hover:bg-white/10"
              }`}
            >
              MAC + Device Key
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            {linkMode === "code" ? (
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-[11px] font-medium text-slate-300">
                  Code membre de l&apos;autre appareil
                </span>
                <input
                  type="text"
                  required
                  value={memberCodeInput}
                  onChange={(e) => setMemberCodeInput(e.target.value.toUpperCase())}
                  placeholder="APZ-XXXXXX"
                  className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 font-mono text-xs uppercase text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
              </label>
            ) : (
              <>
                <label className="block">
                  <span className="mb-1 block text-[11px] font-medium text-slate-300">Adresse MAC</span>
                  <input
                    type="text"
                    required
                    value={mac}
                    onChange={(e) => setMac(e.target.value)}
                    placeholder="AA:BB:CC:DD:EE:FF"
                    className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[11px] font-medium text-slate-300">Device Key</span>
                  <input
                    type="text"
                    required
                    value={deviceKey}
                    onChange={(e) => setDeviceKey(e.target.value)}
                    placeholder="Clé affichée sur l'écran"
                    className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                  />
                </label>
              </>
            )}
            <label className="block">
              <span className="mb-1 block text-[11px] font-medium text-slate-300">Nom (optionnel)</span>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Ex. Android TV Salon"
                className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </label>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-60"
            >
              {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Link2 className="h-3.5 w-3.5" />}
              Confirmer la liaison
            </button>
          </div>
        </form>
      )}

      <div className="mt-4 space-y-2">
        {data.devices.map((item) => {
          const sameLabelAndPlatform =
            item.label.trim().toLowerCase() === item.platform.trim().toLowerCase();
          const requiredVer = data.min_sync_versions?.[item.platform];
          const needsUpdate = isVersionBelow(item.app_version, requiredVer);
          return (
            <div
              key={item.device_id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3"
            >
              <div className="flex items-center gap-3">
                <Tv className="h-4 w-4 shrink-0 text-[#7dede5]/85" />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-white">{item.label}</span>
                    {!sameLabelAndPlatform && (
                      <span className="rounded-md bg-white/[0.07] px-1.5 py-0.5 text-[10px] uppercase text-slate-300">
                        {item.platform}
                      </span>
                    )}
                    {item.app_version && (
                      <span className="rounded-md bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                        v{item.app_version}
                      </span>
                    )}
                    {item.is_current && (
                      <span className="rounded-full bg-white/[0.08] px-2 py-0.5 text-[10px] font-medium text-[#c5d9e8]">
                        Actuel
                      </span>
                    )}
                    {needsUpdate && requiredVer && (
                      <a
                        href="https://apazplayer.com"
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-full border border-amber-400/35 bg-amber-400/15 px-2 py-0.5 text-[10px] font-medium text-amber-200 transition hover:bg-amber-400/25"
                      >
                        MàJ v{requiredVer}+ requise pour la sync complète
                      </a>
                    )}
                  </div>
                  <p className="mt-0.5 font-mono text-[11px] text-[#8e9bb5]">
                    {item.member_code}
                  </p>
                </div>
              </div>

              {data.account && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busyId === item.device_id}
                    onClick={() => handleToggleSync(item)}
                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                      item.sync_enabled
                        ? "border-emerald-400/30 bg-emerald-500/15 text-emerald-200"
                        : "border-white/15 bg-white/5 text-slate-400"
                    }`}
                  >
                    <RefreshCw className="h-3 w-3" />
                    Sync {item.sync_enabled ? "ON" : "OFF"}
                  </button>
                  {!item.is_current && (
                    <button
                      type="button"
                      disabled={busyId === item.device_id}
                      onClick={() => handleUnlink(item)}
                      className="inline-flex items-center gap-1 rounded-full border border-red-400/20 bg-red-500/10 px-2.5 py-1 text-[11px] font-medium text-red-200 transition hover:bg-red-500/20"
                      title="Délier cet appareil"
                    >
                      <Trash2 className="h-3 w-3" />
                      Délier
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

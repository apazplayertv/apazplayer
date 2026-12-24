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

interface AccountResponse {
  migration_ready: boolean;
  account: { id: string; label: string; playlists_version: number } | null;
  current_device_id: string | null;
  devices: LinkedDeviceItem[];
}

export function VipLinkedDevicesCard() {
  const [data, setData] = useState<AccountResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [mac, setMac] = useState("");
  const [deviceKey, setDeviceKey] = useState("");
  const [label, setLabel] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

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
      const res = await fetch("/api/vip/account/link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mac_address: mac.trim(),
          device_key: deviceKey.trim(),
          label: label.trim(),
        }),
      });
      const json = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !json.ok) {
        setError(json.error || "Impossible de lier cet appareil.");
        return;
      }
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
    <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 backdrop-blur-md">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-400/20 bg-cyan-500/10 text-cyan-300">
            <Link2 className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">Mes appareils synchronisés</h3>
            <p className="text-xs text-slate-400">
              Liez votre PS5, Android, TV ou Windows pour partager vos playlists.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setError(null);
            setSuccess(null);
            setShowForm((prev) => !prev);
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/30 bg-cyan-500/15 px-3 py-2 text-xs font-medium text-cyan-200 transition hover:bg-cyan-500/25"
        >
          {showForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          {showForm ? "Fermer" : "Lier un appareil"}
        </button>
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

      {showForm && (
        <form onSubmit={handleLink} className="mt-4 grid gap-3 rounded-xl border border-white/10 bg-black/20 p-4 sm:grid-cols-3">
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
          <label className="block">
            <span className="mb-1 block text-[11px] font-medium text-slate-300">Nom (optionnel)</span>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Ex. PS5 Salon"
              className="w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </label>
          <div className="sm:col-span-3 flex justify-end">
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
        {data.devices.map((item) => (
          <div
            key={item.device_id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/20 px-3.5 py-2.5"
          >
            <div className="flex items-center gap-3">
              <Tv className="h-4 w-4 text-cyan-300" />
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-white">{item.label}</span>
                  <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-[10px] uppercase text-slate-300">
                    {item.platform}
                  </span>
                  {item.is_current && (
                    <span className="rounded-md bg-cyan-500/20 px-1.5 py-0.5 text-[10px] font-medium text-cyan-200">
                      Cet appareil
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400">
                  Code appareil : <span className="font-mono text-slate-300">{item.member_code}</span>
                </p>
              </div>
            </div>

            {data.account && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busyId === item.device_id}
                  onClick={() => handleToggleSync(item)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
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
                    className="inline-flex items-center gap-1 rounded-lg border border-red-400/20 bg-red-500/10 px-2.5 py-1 text-[11px] font-medium text-red-200 transition hover:bg-red-500/20"
                    title="Délier cet appareil"
                  >
                    <Trash2 className="h-3 w-3" />
                    Délier
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Ban,
  Check,
  Copy,
  ListVideo,
  Loader2,
  Lock,
  Plus,
  Save,
  Trash2,
  Tv,
  X,
} from "lucide-react";
import { formatDateFr, StatusBadge } from "@/components/StatusBadge";

export interface DrawerDevice {
  id: string;
  app_id: string;
  mac_address: string;
  platform: string;
  app_version: string;
  country_code: string | null;
  city: string | null;
  device_model: string | null;
  handshake_count: number;
  playlists_count: number;
  local_sources_count: number;
  local_xtream_count: number;
  local_m3u_count: number;
  effective_status: string;
  trial_ends_at: string;
  license_expires_at: string | null;
  note: string;
  last_seen_at: string;
}

interface PortalPlaylistItem {
  id: string;
  name: string;
  type: "m3u" | "xtream";
  host_preview: string;
  is_locked_by_reseller: boolean;
  created_at: string;
}

interface AdminDeviceDrawerProps {
  device: DrawerDevice | null;
  busy: boolean;
  onClose: () => void;
  onDeviceUpdated: () => Promise<void> | void;
  onRunDeviceAction: (payload: Record<string, unknown>, okMsg: string) => Promise<void>;
}

function countryCodeToFlag(code: string | null): string {
  if (!code || !/^[A-Z]{2}$/i.test(code)) return "🌍";
  return code
    .toUpperCase()
    .split("")
    .map((c) => String.fromCodePoint(127397 + c.charCodeAt(0)))
    .join("");
}

function formatRelativeSeen(iso: string | null): string {
  if (!iso) return "—";
  const diffMin = Math.floor((Date.now() - Date.parse(iso)) / 60_000);
  if (!Number.isFinite(diffMin)) return "—";
  if (diffMin < 2) return "À l'instant";
  if (diffMin < 60) return `Il y a ${diffMin} min`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `Il y a ${diffH} h`;
  const diffD = Math.floor(diffH / 24);
  if (diffD < 30) return `Il y a ${diffD} j`;
  return formatDateFr(iso);
}

export function AdminDeviceDrawer({
  device,
  busy,
  onClose,
  onDeviceUpdated,
  onRunDeviceAction,
}: AdminDeviceDrawerProps) {
  const [playlists, setPlaylists] = useState<PortalPlaylistItem[]>([]);
  const [loadingPl, setLoadingPl] = useState(false);
  const [plBusy, setPlBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [copiedMac, setCopiedMac] = useState(false);

  // Note editor
  const [noteInput, setNoteInput] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  // Add playlist form
  const [plType, setPlType] = useState<"xtream" | "m3u">("xtream");
  const [plName, setPlName] = useState("");
  const [plUrl, setPlUrl] = useState("");
  const [plServer, setPlServer] = useState("");
  const [plUser, setPlUser] = useState("");
  const [plPass, setPlPass] = useState("");
  const [plLocked, setPlLocked] = useState(false);

  const loadPlaylists = useCallback(async (deviceId: string) => {
    setLoadingPl(true);
    try {
      const res = await fetch(`/api/reseller/playlists?device_id=${encodeURIComponent(deviceId)}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const json = await res.json();
        setPlaylists(Array.isArray(json.playlists) ? json.playlists : []);
      }
    } finally {
      setLoadingPl(false);
    }
  }, []);

  useEffect(() => {
    if (!device) return;
    setNoteInput(device.note || "");
    setFeedback(null);
    setPlName("");
    setPlUrl("");
    setPlServer("");
    setPlUser("");
    setPlPass("");
    loadPlaylists(device.id);
  }, [device?.id, loadPlaylists]);

  useEffect(() => {
    if (!device) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [device, onClose]);

  if (!device) return null;

  async function handleCopyMac() {
    if (!device) return;
    try {
      await navigator.clipboard.writeText(device.mac_address);
      setCopiedMac(true);
      setTimeout(() => setCopiedMac(false), 1800);
    } catch {
      // ignore
    }
  }

  async function handleSaveNote(e: React.FormEvent) {
    e.preventDefault();
    if (!device) return;
    setSavingNote(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/devices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "update_note", device_id: device.id, note: noteInput }),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ kind: "err", text: json.error || "Impossible d'enregistrer la note." });
      } else {
        setFeedback({ kind: "ok", text: "Note mise à jour." });
        await onDeviceUpdated();
      }
    } finally {
      setSavingNote(false);
    }
  }

  async function handleAddPlaylist(e: React.FormEvent) {
    e.preventDefault();
    if (!device) return;
    setPlBusy(true);
    setFeedback(null);
    try {
      const payload =
        plType === "m3u"
          ? {
              device_id: device.id,
              type: "m3u" as const,
              name: plName.trim() || "Playlist M3U",
              url: plUrl.trim(),
              is_locked_by_reseller: plLocked,
            }
          : {
              device_id: device.id,
              type: "xtream" as const,
              name: plName.trim() || "Playlist Xtream",
              server: plServer.trim(),
              username: plUser.trim(),
              password: plPass.trim(),
              is_locked_by_reseller: plLocked,
            };

      const res = await fetch("/api/reseller/playlists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setFeedback({ kind: "err", text: json.error || "Impossible d'ajouter la playlist." });
      } else {
        setFeedback({
          kind: "ok",
          text: "Playlist ajoutée ! L'appareil la synchronisera automatiquement.",
        });
        setPlName("");
        setPlUrl("");
        setPlServer("");
        setPlUser("");
        setPlPass("");
        await loadPlaylists(device.id);
        await onDeviceUpdated();
      }
    } finally {
      setPlBusy(false);
    }
  }

  async function handleDeletePlaylist(playlistId: string, name: string) {
    if (!device) return;
    if (!confirm(`Supprimer la playlist « ${name} » de cet appareil ?`)) return;
    setPlBusy(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/reseller/playlists/${playlistId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setFeedback({ kind: "err", text: json.error || "Suppression impossible." });
      } else {
        setFeedback({ kind: "ok", text: `Playlist « ${name} » supprimée.` });
        await loadPlaylists(device.id);
        await onDeviceUpdated();
      }
    } finally {
      setPlBusy(false);
    }
  }

  const platLabel = /vega/i.test(device.app_version || "")
    ? "VEGA OS"
    : (device.platform || "—").replace("_", " ").toUpperCase();

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 bg-[#020814]/70 backdrop-blur-sm transition-opacity"
      />

      {/* Slide-over panel */}
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-[#40baff]/25 bg-[#061226]/95 shadow-2xl backdrop-blur-xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 p-5">
          <div className="min-w-0 space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="mac-mono truncate text-base font-extrabold text-white">
                {device.mac_address}
              </span>
              <button
                type="button"
                onClick={handleCopyMac}
                title="Copier l'adresse MAC"
                className="rounded-lg border border-white/10 bg-white/5 p-1 text-[#8e9bb5] transition hover:bg-white/10 hover:text-white"
              >
                {copiedMac ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <StatusBadge status={device.effective_status} />
              <span className="inline-flex items-center gap-1 rounded-md bg-white/5 px-2 py-0.5 text-[11px] font-semibold text-[#c5d9e8]">
                <Tv className="h-3 w-3 text-[#7dede5]" />
                {platLabel}
                {device.app_version ? ` v${device.app_version}` : ""}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#8e9bb5]">
              <span>
                {countryCodeToFlag(device.country_code)}{" "}
                {[device.city, device.country_code].filter(Boolean).join(", ") ||
                  "En attente de reconnexion"}
              </span>
              <span>·</span>
              <span>{formatRelativeSeen(device.last_seen_at)}</span>
              <span>·</span>
              <span>×{device.handshake_count || 1} ouv.</span>
            </div>
            {device.device_model && (
              <div className="text-[11px] text-[#8e9bb5]">{device.device_model}</div>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="rounded-xl border border-white/10 bg-white/5 p-2 text-[#8e9bb5] transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {feedback && (
            <div
              className={`rounded-xl border px-3.5 py-2.5 text-xs ${
                feedback.kind === "ok"
                  ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-200"
                  : "border-rose-500/30 bg-rose-500/10 text-rose-200"
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* Note quick edit */}
          <form onSubmit={handleSaveNote} className="space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-[#8e9bb5]">
              Note client / repère
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Ex. Client VIP, PS5 salon, Test…"
                maxLength={160}
                className="input-apaz flex-1 rounded-xl px-3 py-2 text-xs"
              />
              <button
                type="submit"
                disabled={savingNote || noteInput.trim() === (device.note || "").trim()}
                className="inline-flex items-center gap-1 rounded-xl border border-[#7dede5]/30 bg-[#7dede5]/10 px-3 py-2 text-xs font-semibold text-[#7dede5] transition hover:bg-[#7dede5]/20 disabled:opacity-35"
              >
                <Save className="h-3.5 w-3.5" />
                Enregistrer
              </button>
            </div>
          </form>

          {/* Existing Playlists */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
                <ListVideo className="h-4 w-4 text-[#7dede5]" />
                <span>Playlists portail ({playlists.length})</span>
              </div>
              {device.local_sources_count > 0 && (
                <span className="rounded-full bg-white/5 px-2 py-0.5 text-[10px] text-[#8e9bb5]">
                  Local : {device.local_sources_count} ({device.local_xtream_count} Xtream ·{" "}
                  {device.local_m3u_count} M3U)
                </span>
              )}
            </div>

            {loadingPl ? (
              <div className="flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.02] p-4 text-xs text-[#8e9bb5]">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#7dede5]" />
                Chargement des playlists…
              </div>
            ) : playlists.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] p-4 text-center text-xs text-[#8e9bb5]">
                Aucune playlist poussée depuis le panel sur cet appareil.
              </div>
            ) : (
              <div className="space-y-2">
                {playlists.map((pl) => (
                  <div
                    key={pl.id}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-bold text-white">{pl.name}</span>
                        <span className="rounded bg-[#40baff]/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#7dede5]">
                          {pl.type}
                        </span>
                        {pl.is_locked_by_reseller && (
                          <span title="Verrouillée côté client">
                            <Lock className="h-3 w-3 text-amber-300" />
                          </span>
                        )}
                      </div>
                      <div className="truncate text-[11px] text-[#8e9bb5]">{pl.host_preview}</div>
                    </div>
                    <button
                      type="button"
                      disabled={plBusy}
                      onClick={() => handleDeletePlaylist(pl.id, pl.name)}
                      title="Supprimer cette playlist"
                      className="rounded-lg bg-rose-500/10 p-1.5 text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Add Playlist Form */}
          <form
            onSubmit={handleAddPlaylist}
            className="space-y-3 rounded-2xl border border-[#40baff]/25 bg-[#081933]/70 p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-white">Ajouter une playlist</span>
              <div className="inline-flex rounded-xl border border-white/10 bg-[#040d1c] p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setPlType("xtream")}
                  className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                    plType === "xtream"
                      ? "bg-[#40baff]/25 text-white"
                      : "text-[#8e9bb5] hover:text-white"
                  }`}
                >
                  Xtream
                </button>
                <button
                  type="button"
                  onClick={() => setPlType("m3u")}
                  className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                    plType === "m3u"
                      ? "bg-[#40baff]/25 text-white"
                      : "text-[#8e9bb5] hover:text-white"
                  }`}
                >
                  M3U
                </button>
              </div>
            </div>

            <input
              type="text"
              required
              value={plName}
              onChange={(e) => setPlName(e.target.value)}
              placeholder="Nom de la playlist (ex. Abonnement Principal)"
              className="input-apaz w-full rounded-xl px-3 py-2 text-xs"
            />

            {plType === "xtream" ? (
              <>
                <input
                  type="url"
                  required
                  value={plServer}
                  onChange={(e) => setPlServer(e.target.value)}
                  placeholder="URL serveur (http://serveur.com:8080)"
                  className="input-apaz w-full rounded-xl px-3 py-2 text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    required
                    value={plUser}
                    onChange={(e) => setPlUser(e.target.value)}
                    placeholder="Utilisateur"
                    className="input-apaz w-full rounded-xl px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    required
                    value={plPass}
                    onChange={(e) => setPlPass(e.target.value)}
                    placeholder="Mot de passe"
                    className="input-apaz w-full rounded-xl px-3 py-2 text-xs"
                  />
                </div>
              </>
            ) : (
              <input
                type="url"
                required
                value={plUrl}
                onChange={(e) => setPlUrl(e.target.value)}
                placeholder="URL M3U (https://…/playlist.m3u8)"
                className="input-apaz w-full rounded-xl px-3 py-2 text-xs"
              />
            )}

            <label className="flex cursor-pointer items-center gap-2 text-[11px] text-[#c5d9e8]">
              <input
                type="checkbox"
                checked={plLocked}
                onChange={(e) => setPlLocked(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#7dede5]"
              />
              <span>Verrouiller (non modifiable par le client)</span>
            </label>

            <button
              type="submit"
              disabled={plBusy}
              className="btn-apaz inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold"
            >
              {plBusy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              Envoyer la playlist à cet appareil
            </button>
          </form>
        </div>

        {/* Footer quick license actions */}
        <div className="border-t border-white/10 bg-[#040d1c]/80 p-4">
          <div className="mb-2 flex items-center justify-between text-[11px] text-[#8e9bb5]">
            <span>Expiration</span>
            <strong className="text-[#c5d9e8]">
              {device.effective_status === "active_lifetime"
                ? "À vie"
                : formatDateFr(device.license_expires_at || device.trial_ends_at)}
            </strong>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                onRunDeviceAction(
                  { action: "activate_1y", mac_address: device.mac_address, app_id: device.app_id },
                  `${device.mac_address} activé 1 An`
                )
              }
              className="rounded-xl bg-emerald-500/15 py-2 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
            >
              +1 An
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                onRunDeviceAction(
                  {
                    action: "activate_lifetime",
                    mac_address: device.mac_address,
                    app_id: device.app_id,
                  },
                  `${device.mac_address} activé À vie`
                )
              }
              className="rounded-xl bg-[#7dede5]/15 py-2 text-[11px] font-semibold text-[#7dede5] transition hover:bg-[#7dede5]/25"
            >
              À Vie
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                onRunDeviceAction(
                  { action: "extend_trial", device_id: device.id, extra_days: 30 },
                  `Essai prolongé de 30 jours`
                )
              }
              className="rounded-xl bg-sky-500/15 py-2 text-[11px] font-semibold text-sky-300 transition hover:bg-sky-500/25"
            >
              +30j
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                onRunDeviceAction(
                  {
                    action: device.effective_status === "banned" ? "unban" : "ban",
                    device_id: device.id,
                  },
                  device.effective_status === "banned" ? "Appareil débanni" : "Appareil banni"
                )
              }
              className="inline-flex items-center justify-center gap-1 rounded-xl bg-rose-500/15 py-2 text-[11px] font-semibold text-rose-300 transition hover:bg-rose-500/25"
            >
              <Ban className="h-3 w-3" />
              {device.effective_status === "banned" ? "Déban." : "Bannir"}
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}

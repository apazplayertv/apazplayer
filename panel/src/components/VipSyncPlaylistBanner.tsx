"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Link2, Loader2, Tv } from "lucide-react";
import type { PanelLang } from "@/lib/i18n";

interface SuggestedPeer {
  member_code: string;
  platform: string;
  playlists_count: number;
}

function formatPlatform(platform: string): string {
  const map: Record<string, string> = {
    ps5: "PS5",
    android_tv: "Android TV",
    android: "Android",
    windows: "Windows",
    macos: "macOS",
    linux: "Linux",
    tizen: "Samsung Tizen",
    webos: "LG webOS",
    ios: "iOS",
  };
  return map[platform] || platform.replace(/_/g, " ").toUpperCase();
}

export function VipSyncPlaylistBanner({
  lang,
  currentMemberCode,
  onSynced,
}: {
  lang: PanelLang;
  currentMemberCode?: string;
  onSynced?: () => void;
}) {
  const [peer, setPeer] = useState<SuggestedPeer | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/vip/account", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as {
        suggested_devices?: SuggestedPeer[];
      };
      const withPlaylists = (json.suggested_devices || []).find(
        (d) => d.playlists_count > 0
      );
      setPeer(withPlaylists || null);
    } catch {
      // Silent best-effort banner
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (!peer && !done) return null;

  const isFr = lang === "fr";
  const peerLabel = peer ? formatPlatform(peer.platform) : "";

  async function handleSync() {
    if (!peer || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/vip/account/link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          member_code: peer.member_code,
          label: peerLabel,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };
      if (!res.ok || !json.ok) {
        setError(
          json.error ||
            (isFr
              ? "Impossible de synchroniser pour le moment."
              : "Could not sync right now.")
        );
        return;
      }
      setDone(true);
      onSynced?.();
    } catch {
      setError(isFr ? "Erreur réseau. Réessayez." : "Network error. Please retry.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <div className="mb-4 flex items-center gap-2.5 rounded-2xl border border-emerald-400/30 bg-emerald-500/12 px-4 py-3 text-xs text-emerald-100">
        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" />
        <span>
          {isFr
            ? "Playlist synchronisée ! Actualisez Sources (ou relancez l'app) pour en profiter."
            : "Playlist synced! Refresh Sources (or restart the app) to start watching."}
        </span>
      </div>
    );
  }

  return (
    <div className="mb-4 rounded-2xl border border-cyan-400/30 bg-gradient-to-r from-cyan-500/[0.12] to-emerald-500/[0.08] p-4 shadow-lg backdrop-blur-xl">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-300/25 bg-cyan-400/15 text-[#7dede5]">
            <Tv className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white">
              {isFr
                ? `Playlist trouvée sur votre ${peerLabel} (${peer!.member_code})`
                : `Playlist found on your ${peerLabel} (${peer!.member_code})`}
            </p>
            <p className="mt-0.5 text-xs text-slate-300">
              {isFr
                ? `Synchronisez vos ${peer!.playlists_count} playlist${peer!.playlists_count > 1 ? "s" : ""} sur cet appareil${currentMemberCode ? ` (${currentMemberCode})` : ""} en 1 clic.`
                : `Sync your ${peer!.playlists_count} playlist${peer!.playlists_count > 1 ? "s" : ""} to this device${currentMemberCode ? ` (${currentMemberCode})` : ""} in 1 click.`}
            </p>
            <p className="mt-1 text-[10.5px] text-slate-400">
              {isFr
                ? "Note : si votre fournisseur IPTV n'autorise qu'1 écran à la fois, évitez de regarder simultanément sur les deux appareils."
                : "Note: if your IPTV provider allows only 1 screen at a time, avoid watching on both devices simultaneously."}
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={handleSync}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full bg-cyan-400 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-cyan-300 disabled:opacity-60"
        >
          {busy ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Link2 className="h-3.5 w-3.5" />
          )}
          {isFr ? "Synchroniser en 1 clic" : "Sync in 1 click"}
        </button>
      </div>
      {error && (
        <p className="mt-2 rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-1.5 text-[11px] text-red-200">
          {error}
        </p>
      )}
    </div>
  );
}

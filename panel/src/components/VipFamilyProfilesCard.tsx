"use client";

import { useEffect, useRef, useState } from "react";

interface FamilyProfile {
  id: string;
  name: string;
  color: string;
  avatar_url: string | null;
  kids: boolean;
}

const COLORS = ["#ffb86c", "#40d9ff", "#b18cff", "#6ee7a8", "#ff7b9c"];
const DEFAULT_AVATARS = new Set(["principal", "famille", "invite", "enfants"]);

function getAvatarSrc(p: FamilyProfile): string | null {
  if (p.avatar_url) return p.avatar_url;
  if (DEFAULT_AVATARS.has(p.id)) return `/avatars/${p.id}.jpg`;
  return null;
}

async function resizeToSquareBlob(file: File, size = 256): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");

  const minSide = Math.min(bitmap.width, bitmap.height);
  const sx = (bitmap.width - minSide) / 2;
  const sy = (bitmap.height - minSide) / 2;
  ctx.drawImage(bitmap, sx, sy, minSide, minSide, 0, 0, size, size);
  bitmap.close?.();

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Compression failed"));
      },
      "image/jpeg",
      0.86
    );
  });
}

export function VipFamilyProfilesCard() {
  const [profiles, setProfiles] = useState<FamilyProfile[]>([]);
  const [maxProfiles, setMaxProfiles] = useState(5);
  const [synced, setSynced] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [editing, setEditing] = useState<FamilyProfile | null>(null);
  const [feedback, setFeedback] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadTargetId = useRef<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/vip/profiles", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (!alive) return;
        if (Array.isArray(data.profiles)) setProfiles(data.profiles);
        if (typeof data.max_profiles === "number") setMaxProfiles(data.max_profiles);
        setSynced(Boolean(data.synced));
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  async function persistProfiles(next: FamilyProfile[], successMsg: string) {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/vip/profiles", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profiles: next }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ kind: "err", text: data.error || "Erreur lors de la sauvegarde." });
        return false;
      }
      if (Array.isArray(data.profiles)) setProfiles(data.profiles);
      setFeedback({ kind: "ok", text: successMsg });
      return true;
    } catch {
      setFeedback({ kind: "err", text: "Erreur réseau. Réessayez." });
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveEdit() {
    if (!editing) return;
    const cleanName = editing.name.trim().slice(0, 24);
    if (!cleanName) return;
    const next = profiles.map((p) => (p.id === editing.id ? { ...editing, name: cleanName } : p));
    const ok = await persistProfiles(next, "Profil enregistré.");
    if (ok) setEditing(null);
  }

  async function handleAddProfile() {
    if (profiles.length >= maxProfiles) return;
    const newId = `profil_${Date.now().toString(36).slice(-6)}`;
    const color = COLORS[profiles.length % COLORS.length];
    const next: FamilyProfile[] = [
      ...profiles,
      { id: newId, name: `Profil ${profiles.length + 1}`, color, avatar_url: null, kids: false },
    ];
    const ok = await persistProfiles(next, "Nouveau profil ajouté.");
    if (ok) setEditing(next[next.length - 1]);
  }

  async function handleDeleteProfile(id: string) {
    if (id === "principal") return;
    const next = profiles.filter((p) => p.id !== id);
    const ok = await persistProfiles(next, "Profil supprimé.");
    if (ok) setEditing(null);
  }

  function triggerUpload(profileId: string) {
    uploadTargetId.current = profileId;
    fileInputRef.current?.click();
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    const targetId = uploadTargetId.current;
    e.target.value = "";
    if (!file || !targetId) return;

    setUploadingId(targetId);
    setFeedback(null);
    try {
      const blob = await resizeToSquareBlob(file, 256);
      const fd = new FormData();
      fd.append("profile_id", targetId);
      fd.append("file", new File([blob], `${targetId}.jpg`, { type: "image/jpeg" }));

      const res = await fetch("/api/vip/profiles/avatar", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ kind: "err", text: data.error || "Impossible d'envoyer l'image." });
        return;
      }
      if (Array.isArray(data.profiles)) {
        setProfiles(data.profiles);
        if (editing?.id === targetId) {
          setEditing(data.profiles.find((p: FamilyProfile) => p.id === targetId) || null);
        }
      }
      setFeedback({ kind: "ok", text: "Photo de profil mise à jour sur tous vos écrans." });
    } catch {
      setFeedback({ kind: "err", text: "Image invalide ou trop lourde." });
    } finally {
      setUploadingId(null);
    }
  }

  async function handleRemoveAvatar(profileId: string) {
    setUploadingId(profileId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/vip/profiles/avatar?profile_id=${encodeURIComponent(profileId)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.profiles)) {
        setProfiles(data.profiles);
        if (editing?.id === profileId) {
          setEditing(data.profiles.find((p: FamilyProfile) => p.id === profileId) || null);
        }
        setFeedback({ kind: "ok", text: "Photo retirée." });
      }
    } finally {
      setUploadingId(null);
    }
  }

  if (loading) return null;

  return (
    <section className="rounded-2xl border border-white/10 bg-[#0b1222]/80 p-5 shadow-lg backdrop-blur-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-white">Profils famille</h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Personnalisez les noms et photos affichés sur PS5, Windows et Android.
          </p>
        </div>
        <span className="rounded-full border border-cyan-400/30 bg-cyan-400/10 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-300">
          {profiles.length} / {maxProfiles}
        </span>
      </div>

      {!synced && (
        <p className="mt-3 rounded-xl border border-amber-400/25 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
          Liez au moins un appareil ci-dessus pour synchroniser vos profils et photos entre vos écrans.
        </p>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={handleFileChange}
      />

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
        {profiles.map((p) => (
          <button
            key={p.id}
            type="button"
            disabled={!synced || saving}
            onClick={() => setEditing({ ...p })}
            className="group flex flex-col items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-center transition hover:border-cyan-400/50 hover:bg-white/[0.06] disabled:opacity-60"
          >
            <div
              className="relative flex h-16 w-16 items-center justify-center overflow-hidden rounded-xl border-2 text-2xl font-bold"
              style={{ borderColor: p.color, backgroundColor: `${p.color}22`, color: p.color }}
            >
              {getAvatarSrc(p) ? (
                <img src={getAvatarSrc(p)!} alt={p.name} className="h-full w-full object-cover" />
              ) : (
                p.name.slice(0, 1).toUpperCase()
              )}
              {uploadingId === p.id && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-[10px] text-white">
                  ...
                </div>
              )}
            </div>
            <div className="w-full truncate text-xs font-semibold text-white">{p.name}</div>
            <div className="text-[10px] text-slate-400">
              {p.kids ? "Enfants · +18 masqué" : p.id === "principal" ? "Principal" : "Modifier"}
            </div>
          </button>
        ))}

        {synced && profiles.length < maxProfiles && (
          <button
            type="button"
            disabled={saving}
            onClick={handleAddProfile}
            className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-white/20 bg-transparent p-3 text-slate-400 transition hover:border-cyan-400/50 hover:text-white"
          >
            <span className="flex h-16 w-16 items-center justify-center rounded-xl bg-white/5 text-2xl">+</span>
            <span className="text-xs font-medium">Ajouter</span>
          </button>
        )}
      </div>

      {editing && (
        <div className="mt-4 rounded-xl border border-white/15 bg-[#070c18] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-semibold text-white">Modifier « {editing.name} »</h4>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="text-xs text-slate-400 hover:text-white"
            >
              Fermer
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-4">
            <div
              className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 text-2xl font-bold"
              style={{
                borderColor: editing.color,
                backgroundColor: `${editing.color}22`,
                color: editing.color,
              }}
            >
              {getAvatarSrc(editing) ? (
                <img src={getAvatarSrc(editing)!} alt={editing.name} className="h-full w-full object-cover" />
              ) : (
                editing.name.slice(0, 1).toUpperCase()
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={uploadingId === editing.id}
                onClick={() => triggerUpload(editing.id)}
                className="rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400"
              >
                {editing.avatar_url ? "Changer la photo" : "Ajouter une photo"}
              </button>
              {editing.avatar_url && (
                <button
                  type="button"
                  disabled={uploadingId === editing.id}
                  onClick={() => handleRemoveAvatar(editing.id)}
                  className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/10"
                >
                  Retirer la photo
                </button>
              )}
            </div>
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="text-[11px] font-medium text-slate-400">Nom du profil</span>
              <input
                type="text"
                maxLength={24}
                value={editing.name}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                className="mt-1 w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white outline-none focus:border-cyan-400"
              />
            </label>
            <div>
              <span className="text-[11px] font-medium text-slate-400">Couleur</span>
              <div className="mt-2 flex items-center gap-2">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-label={c}
                    onClick={() => setEditing({ ...editing, color: c })}
                    className={`h-7 w-7 rounded-full border-2 transition ${
                      editing.color === c ? "scale-110 border-white" : "border-transparent"
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
          </div>

          {editing.id !== "principal" && (
            <label className="mt-3 flex cursor-pointer items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={editing.kids}
                onChange={(e) => setEditing({ ...editing, kids: e.target.checked })}
                className="h-4 w-4 rounded accent-emerald-400"
              />
              Mode Enfants (masque automatiquement les catégories +18)
            </label>
          )}

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-2">
              <button
                type="button"
                disabled={saving || !editing.name.trim()}
                onClick={handleSaveEdit}
                className="rounded-lg bg-emerald-400 px-4 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-300 disabled:opacity-50"
              >
                {saving ? "Enregistrement..." : "Enregistrer"}
              </button>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg border border-white/15 px-3 py-1.5 text-xs text-slate-300 hover:bg-white/10"
              >
                Annuler
              </button>
            </div>
            {editing.id !== "principal" && (
              <button
                type="button"
                disabled={saving}
                onClick={() => handleDeleteProfile(editing.id)}
                className="rounded-lg border border-rose-500/40 px-3 py-1.5 text-xs text-rose-300 hover:bg-rose-500/15"
              >
                Supprimer ce profil
              </button>
            )}
          </div>
        </div>
      )}

      {feedback && (
        <p
          className={`mt-3 text-xs font-medium ${
            feedback.kind === "ok" ? "text-emerald-300" : "text-rose-300"
          }`}
        >
          {feedback.text}
        </p>
      )}
    </section>
  );
}

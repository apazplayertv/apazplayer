"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, ChevronDown, Film, Loader2, Pencil, RefreshCw, Sparkles, Star, Trash2, X } from "lucide-react";
import { VIP_REVIEW_PLATFORM_OPTIONS } from "@/lib/vip-reviews";

interface AdminReviewRow {
  id: string;
  device_id: string | null;
  mac_address: string;
  member_code: string;
  author_name: string;
  platform: string;
  platform_label: string;
  rating: number;
  comment: string;
  photo_url: string | null;
  media_type?: "image" | "video" | null;
  lang: string;
  status: "pending" | "approved" | "rejected";
  featured: boolean;
  created_at: string;
  approved_at: string | null;
}

const STATUS_STYLE: Record<AdminReviewRow["status"], string> = {
  pending: "bg-amber-400/15 text-amber-200",
  approved: "bg-emerald-400/15 text-emerald-200",
  rejected: "bg-rose-400/10 text-rose-200",
};

const STATUS_LABEL: Record<AdminReviewRow["status"], string> = {
  pending: "À valider",
  approved: "Publié",
  rejected: "Refusé",
};

function fmt(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
}

export function AdminVipReviewsPanel({
  onSelectDevice,
  defaultExpanded = false,
}: {
  onSelectDevice?: (deviceId: string) => void;
  defaultExpanded?: boolean;
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [reviews, setReviews] = useState<AdminReviewRow[]>([]);
  const [enabled, setEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "pending" | "approved" | "rejected">("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<{ url: string; type: "image" | "video" } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editComment, setEditComment] = useState("");
  const [editPlatform, setEditPlatform] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/vip-reviews", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        setEnabled(json.enabled !== false);
        setReviews(json.reviews || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function act(id: string, action: "approve" | "reject" | "toggle_featured" | "delete") {
    if (action === "delete" && !window.confirm("Supprimer définitivement cet avis et sa photo ?")) {
      return;
    }
    setBusyId(`${id}:${action}`);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/vip-reviews", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg(json.error || "Action impossible.");
      } else if (action === "approve") {
        setMsg("Avis validé et publié dans l'Espace Membre VIP.");
      } else if (action === "reject") {
        setMsg("Avis refusé (masqué pour les membres).");
      } else if (action === "delete") {
        setMsg("Avis supprimé.");
      }
      await load();
    } finally {
      setBusyId(null);
    }
  }

  function startEdit(review: AdminReviewRow) {
    setEditingId(review.id);
    setEditComment(review.comment);
    setEditPlatform((review.platform || "").trim().toLowerCase());
    setMsg(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditComment("");
    setEditPlatform("");
  }

  async function saveEdit(id: string) {
    const comment = editComment.trim();
    if (!comment) {
      setMsg("Le commentaire ne peut pas être vide.");
      return;
    }
    setBusyId(`${id}:update`);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/vip-reviews", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          action: "update",
          comment,
          platform: editPlatform.trim().toLowerCase(),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg(json.error || "Modification impossible.");
        return;
      }
      setEditingId(null);
      setMsg("Avis mis à jour.");
      await load();
    } finally {
      setBusyId(null);
    }
  }

  const pendingCount = reviews.filter((r) => r.status === "pending").length;
  const approvedCount = reviews.filter((r) => r.status === "approved").length;
  const visible = filter === "all" ? reviews : reviews.filter((r) => r.status === filter);

  return (
    <section className="glass-card rounded-2xl border border-white/[0.08] transition">
      <div
        role="button"
        tabIndex={0}
        aria-expanded={expanded}
        onClick={() => setExpanded((prev) => !prev)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setExpanded((prev) => !prev);
          }
        }}
        className="flex cursor-pointer flex-wrap items-center justify-between gap-3 px-4 py-3 select-none hover:bg-white/[0.02]"
      >
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-amber-300/12 text-amber-300">
            <Star className="h-3.5 w-3.5 fill-amber-300" />
          </span>
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
            <h3 className="text-xs font-semibold text-white/90">Avis clients VIP</h3>
            <span className="text-[11px] text-[#8e9bb5]">
              {loading && reviews.length === 0
                ? "Chargement…"
                : `${reviews.length} total · ${approvedCount} publié${approvedCount > 1 ? "s" : ""}`}
            </span>
            {pendingCount > 0 && (
              <span className="rounded-full bg-amber-400/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                {pendingCount} à valider
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-[#8e9bb5]">{expanded ? "Masquer" : "Gérer"}</span>
          <ChevronDown
            className={`h-4 w-4 text-[#8e9bb5] transition-transform ${expanded ? "rotate-180" : ""}`}
          />
        </div>
      </div>

      {expanded && (
        <div className="space-y-4 border-t border-white/[0.08] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-[#8e9bb5]">
              Modération avant affichage dans l&apos;Espace Membre VIP.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-full border border-white/10 bg-black/25 p-0.5 text-[11px]">
                {(
                  [
                    { id: "all", label: `Tous (${reviews.length})` },
                    { id: "pending", label: `À valider (${pendingCount})` },
                    { id: "approved", label: `Publiés (${approvedCount})` },
                    { id: "rejected", label: "Refusés" },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFilter(f.id)}
                    className={`rounded-full px-2.5 py-1 transition ${
                      filter === f.id ? "bg-white/15 font-semibold text-white" : "text-[#8e9bb5] hover:text-white"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void load()}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.05] px-3 py-1.5 text-xs text-white transition hover:bg-white/[0.12]"
              >
                <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
                Actualiser
              </button>
            </div>
          </div>

          {!enabled && (
        <p className="rounded-xl bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
          La table <code>vip_reviews</code> n&apos;existe pas encore : exécutez la migration <code>016_vip_reviews.sql</code> dans Supabase.
        </p>
      )}
      {msg && <p className="rounded-xl bg-white/[0.06] px-3 py-2 text-xs text-white">{msg}</p>}

      {enabled && visible.length === 0 && !loading && (
        <p className="text-xs text-[#8e9bb5]">Aucun avis dans cette catégorie.</p>
      )}

      <div className="space-y-2.5">
        {visible.map((r) => (
          <div
            key={r.id}
            className="flex flex-col gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] p-3.5 sm:flex-row sm:items-start sm:justify-between"
          >
            <div className="flex min-w-0 flex-1 gap-3">
              {r.photo_url && (
                <button
                  type="button"
                  onClick={() =>
                    setLightbox({
                      url: r.photo_url as string,
                      type: r.media_type === "video" ? "video" : "image",
                    })
                  }
                  className="relative shrink-0 overflow-hidden rounded-xl border border-white/12 bg-black/40"
                  title={r.media_type === "video" ? "Lire la vidéo" : "Agrandir la photo"}
                >
                  {r.media_type === "video" ? (
                    <>
                      <video
                        src={r.photo_url}
                        muted
                        playsInline
                        preload="metadata"
                        className="h-20 w-28 bg-black object-cover"
                      />
                      <span className="absolute inset-0 flex items-center justify-center bg-black/35 text-white">
                        <Film className="h-5 w-5" />
                      </span>
                    </>
                  ) : (
                    <img
                      src={r.photo_url}
                      alt={r.author_name}
                      className="h-20 w-28 object-cover transition hover:opacity-85"
                    />
                  )}
                </button>
              )}
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-white">{r.author_name}</span>
                  <span className="inline-flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        className={`h-3 w-3 ${
                          n <= r.rating ? "fill-amber-300 text-amber-300" : "text-white/20"
                        }`}
                      />
                    ))}
                  </span>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_STYLE[r.status]}`}>
                    {STATUS_LABEL[r.status]}
                  </span>
                  {r.featured && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-300/20 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                      <Sparkles className="h-2.5 w-2.5" />
                      Épinglé
                    </span>
                  )}
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-[#7dede5]">
                    {r.platform_label}
                  </span>
                  <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] uppercase text-[#a8bcd6]">
                    {r.lang}
                  </span>
                </div>
                {editingId === r.id ? (
                  <div className="space-y-2 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="text-[11px] font-medium text-[#9fb2cc]" htmlFor={`review-platform-${r.id}`}>
                        Matériel
                      </label>
                      <select
                        id={`review-platform-${r.id}`}
                        value={editPlatform}
                        onChange={(e) => setEditPlatform(e.target.value)}
                        className="rounded-lg border border-white/15 bg-[#0d1422] px-2.5 py-1 text-xs text-white outline-none focus:border-[#7dede5]/60"
                      >
                        {!VIP_REVIEW_PLATFORM_OPTIONS.some((o) => o.value === editPlatform) && (
                          <option value={editPlatform}>
                            {editPlatform ? r.platform_label : "ApazPlayer"}
                          </option>
                        )}
                        {VIP_REVIEW_PLATFORM_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <textarea
                        value={editComment}
                        onChange={(e) => setEditComment(e.target.value.slice(0, 600))}
                        rows={3}
                        maxLength={600}
                        placeholder="Commentaire du membre…"
                        className="w-full rounded-xl border border-white/15 bg-[#0d1422] px-3 py-2 text-xs leading-relaxed text-white outline-none focus:border-[#7dede5]/60"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[10px] text-[#6e7e99]">{editComment.length}/600</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyId !== null}
                            onClick={cancelEdit}
                            className="rounded-full border border-white/12 px-3 py-1 text-xs text-[#c5d9e8] transition hover:bg-white/[0.08] disabled:opacity-60"
                          >
                            Annuler
                          </button>
                          <button
                            type="button"
                            disabled={busyId !== null || !editComment.trim()}
                            onClick={() => void saveEdit(r.id)}
                            className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#060911] transition hover:bg-white/90 disabled:opacity-60"
                          >
                            {busyId === `${r.id}:update` ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Check className="h-3 w-3" />
                            )}
                            Enregistrer
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="whitespace-pre-line text-xs leading-relaxed text-[#dbe7f5]">{r.comment}</p>
                )}
                <div className="flex flex-wrap items-center gap-x-3 text-[11px] text-[#6e7e99]">
                  <span className="mac-mono">{r.mac_address}</span>
                  <span>Reçu {fmt(r.created_at)}</span>
                  {r.approved_at && <span>Publié {fmt(r.approved_at)}</span>}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={busyId !== null}
                onClick={() => (editingId === r.id ? cancelEdit() : startEdit(r))}
                title="Modifier le commentaire ou le matériel"
                className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs transition disabled:opacity-60 ${
                  editingId === r.id
                    ? "border-[#7dede5]/40 bg-[#7dede5]/15 text-[#7dede5]"
                    : "border-white/12 bg-white/[0.04] text-[#c5d9e8] hover:bg-white/[0.1]"
                }`}
              >
                <Pencil className="h-3 w-3" />
                Modifier
              </button>
              {r.device_id && onSelectDevice && (
                <button
                  type="button"
                  onClick={() => onSelectDevice(r.device_id as string)}
                  className="rounded-full border border-white/12 px-3 py-1.5 text-xs text-white transition hover:bg-white/[0.1]"
                >
                  Appareil
                </button>
              )}
              {r.status !== "approved" && (
                <button
                  type="button"
                  disabled={busyId !== null}
                  onClick={() => void act(r.id, "approve")}
                  className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-[#060911] transition hover:bg-white/90 disabled:opacity-60"
                >
                  {busyId === `${r.id}:approve` ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Check className="h-3 w-3" />
                  )}
                  Approuver
                </button>
              )}
              {r.status === "approved" && (
                <button
                  type="button"
                  disabled={busyId !== null}
                  onClick={() => void act(r.id, "toggle_featured")}
                  title="Mettre en avant en haut des avis"
                  className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium transition disabled:opacity-60 ${
                    r.featured
                      ? "border-amber-300/40 bg-amber-300/20 text-amber-100"
                      : "border-white/12 bg-white/[0.04] text-[#c5d9e8] hover:bg-white/[0.1]"
                  }`}
                >
                  <Sparkles className="h-3 w-3" />
                  {r.featured ? "Épinglé" : "Épingler"}
                </button>
              )}
              {r.status !== "rejected" && (
                <button
                  type="button"
                  disabled={busyId !== null}
                  onClick={() => void act(r.id, "reject")}
                  title="Refuser / masquer"
                  className="inline-flex items-center gap-1 rounded-full border border-white/12 px-3 py-1.5 text-xs text-amber-200 transition hover:bg-amber-400/10 disabled:opacity-60"
                >
                  <X className="h-3 w-3" />
                  Refuser
                </button>
              )}
              <button
                type="button"
                disabled={busyId !== null}
                onClick={() => void act(r.id, "delete")}
                title="Supprimer définitivement"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/12 text-rose-200 transition hover:bg-rose-400/10 disabled:opacity-60"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
        </div>
      )}

      {lightbox && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightbox(null)}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
        >
          <button
            type="button"
            onClick={() => setLightbox(null)}
            aria-label="Fermer"
            className="absolute right-4 top-4 inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/60 text-white transition hover:bg-white/15"
          >
            <X className="h-5 w-5" />
          </button>
          {lightbox.type === "video" ? (
            <video
              src={lightbox.url}
              controls
              autoPlay
              playsInline
              onClick={(e) => e.stopPropagation()}
              className="max-h-[88vh] max-w-[94vw] rounded-2xl border border-white/15 bg-black shadow-2xl"
            />
          ) : (
            <img
              src={lightbox.url}
              alt="Aperçu avis"
              onClick={(e) => e.stopPropagation()}
              className="max-h-[88vh] max-w-[94vw] rounded-2xl border border-white/15 object-contain shadow-2xl"
            />
          )}
        </div>
      )}
    </section>
  );
}

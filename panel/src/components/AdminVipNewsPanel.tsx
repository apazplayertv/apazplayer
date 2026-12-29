"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Calendar,
  Check,
  ChevronDown,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  Loader2,
  Pencil,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  formatRelativeNewsDate,
  formatShortNewsDate,
  getVipNewsTagLabel,
  isVipNewsCatalogOnly,
  VIP_NEWS_CATEGORIES,
  type VipNewsAudience,
  type VipNewsCategory,
  type VipNewsItem,
} from "@/lib/vip-news";

const QUICK_TEMPLATES: Array<{
  label: string;
  tag: VipNewsCategory;
  audience: VipNewsAudience;
  text_fr: string;
  text_en: string;
  link_url?: string;
  link_label_fr?: string;
  link_label_en?: string;
  expires_at?: string;
}> = [
  {
    label: "MàJ PS5",
    tag: "ps5",
    audience: "all",
    text_fr: "Nouvelle mise à jour de l'application PS5 disponible.",
    text_en: "New PS5 app update is now available.",
  },
  {
    label: "MàJ Android",
    tag: "android",
    audience: "all",
    text_fr: "Nouvelle mise à jour Android & Android TV disponible.",
    text_en: "New Android & Android TV update is now available.",
  },
  {
    label: "Synchro",
    tag: "sync",
    audience: "all",
    text_fr: "Synchronisation de vos playlists entre tous vos appareils ajoutée.",
    text_en: "Playlist sync across all your devices is now available.",
  },
  {
    label: "Offre VIP 12m",
    tag: "offer",
    audience: "catalog",
    text_fr: "Offre spéciale Pass VIP 12 mois valable jusqu'au 31 décembre !",
    text_en: "Special 12-month VIP Pass offer valid until December 31!",
    link_url: "#member-boutique-section",
    link_label_fr: "Voir l'offre",
    link_label_en: "See offer",
    expires_at: "2026-12-31",
  },
];

const TAG_STYLE: Record<VipNewsCategory, string> = {
  ps5: "bg-sky-500/15 text-sky-300 border-sky-400/30",
  android: "bg-emerald-500/15 text-emerald-300 border-emerald-400/30",
  windows: "bg-cyan-500/15 text-cyan-300 border-cyan-400/30",
  tv: "bg-indigo-500/15 text-indigo-300 border-indigo-400/30",
  sync: "bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-400/30",
  feature: "bg-cyan-500/15 text-cyan-200 border-cyan-300/30",
  offer: "bg-gradient-to-r from-fuchsia-500/20 to-amber-400/20 text-amber-200 border-amber-300/35",
  info: "bg-slate-500/20 text-slate-200 border-slate-400/30",
};

function makeNewsId(): string {
  return `news_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function isoToDateInput(iso?: string): string {
  if (!iso) return "";
  const match = iso.match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : "";
}

export function AdminVipNewsPanel() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [items, setItems] = useState<VipNewsItem[]>([]);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Composer state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [tag, setTag] = useState<VipNewsCategory>("ps5");
  const [audience, setAudience] = useState<VipNewsAudience>("all");
  const [textFr, setTextFr] = useState("");
  const [textEn, setTextEn] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [linkLabelFr, setLinkLabelFr] = useState("");
  const [linkLabelEn, setLinkLabelEn] = useState("");
  const [expiresDate, setExpiresDate] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);

  const flash = useCallback((type: "ok" | "err", text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/vip-news", { cache: "no-store" });
      if (!res.ok) throw new Error("Impossible de charger les actualités.");
      const data = await res.json();
      setEnabled(Boolean(data.enabled));
      setItems(Array.isArray(data.items) ? data.items : []);
    } catch {
      flash("err", "Erreur lors du chargement des actualités.");
    } finally {
      setLoading(false);
    }
  }, [flash]);

  useEffect(() => {
    void load();
  }, [load]);

  const persist = useCallback(
    async (nextEnabled: boolean, nextItems: VipNewsItem[], okMsg: string) => {
      setSaving(true);
      try {
        const res = await fetch("/api/admin/vip-news", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ enabled: nextEnabled, items: nextItems }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          flash("err", data.error || "Impossible d'enregistrer.");
          return false;
        }
        setEnabled(Boolean(data.enabled));
        setItems(Array.isArray(data.items) ? data.items : nextItems);
        const translated = typeof data.translated_count === "number" ? data.translated_count : 0;
        flash("ok", translated > 0 ? `${okMsg} (${translated} traduite en 13 langues)` : okMsg);
        return true;
      } catch {
        flash("err", "Erreur réseau.");
        return false;
      } finally {
        setSaving(false);
      }
    },
    [flash]
  );

  const resetForm = () => {
    setEditingId(null);
    setTag("ps5");
    setAudience("all");
    setTextFr("");
    setTextEn("");
    setLinkUrl("");
    setLinkLabelFr("");
    setLinkLabelEn("");
    setExpiresDate("");
    setShowAdvanced(false);
  };

  const handleSelectTag = (nextTag: VipNewsCategory) => {
    setTag(nextTag);
    if (nextTag === "offer") {
      setAudience("catalog");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedFr = textFr.trim();
    if (!cleanedFr) return;

    const cleanedEn = textEn.trim() || undefined;
    const cleanedUrl = linkUrl.trim() || undefined;
    const cleanedLabelFr = cleanedUrl ? linkLabelFr.trim() || undefined : undefined;
    const cleanedLabelEn = cleanedUrl ? linkLabelEn.trim() || undefined : undefined;
    const cleanedExpires = expiresDate.trim() || undefined;

    let nextItems: VipNewsItem[];
    if (editingId) {
      nextItems = items.map((it) =>
        it.id === editingId
          ? {
              ...it,
              tag,
              audience,
              text_fr: cleanedFr,
              text_en: cleanedEn,
              link_url: cleanedUrl,
              link_label_fr: cleanedLabelFr,
              link_label_en: cleanedLabelEn,
              expires_at: cleanedExpires,
            }
          : it
      );
    } else {
      const created: VipNewsItem = {
        id: makeNewsId(),
        tag,
        audience,
        text_fr: cleanedFr,
        text_en: cleanedEn,
        link_url: cleanedUrl,
        link_label_fr: cleanedLabelFr,
        link_label_en: cleanedLabelEn,
        expires_at: cleanedExpires,
        active: true,
        created_at: new Date().toISOString(),
      };
      nextItems = [created, ...items].slice(0, 12);
    }

    const ok = await persist(
      enabled,
      nextItems,
      editingId ? "Actualité mise à jour." : "Actualité publiée !"
    );
    if (ok) resetForm();
  };

  const handleEdit = (item: VipNewsItem) => {
    setEditingId(item.id);
    setTag(item.tag);
    setAudience(isVipNewsCatalogOnly(item) ? "catalog" : "all");
    setTextFr(item.text_fr);
    setTextEn(item.text_en || "");
    setLinkUrl(item.link_url || "");
    setLinkLabelFr(item.link_label_fr || "");
    setLinkLabelEn(item.link_label_en || "");
    setExpiresDate(isoToDateInput(item.expires_at));
    if (item.text_en || item.link_url || item.expires_at) setShowAdvanced(true);
  };

  const handleToggleItem = (id: string) => {
    const nextItems = items.map((it) => (it.id === id ? { ...it, active: !it.active } : it));
    void persist(enabled, nextItems, "Visibilité mise à jour.");
  };

  const handleDeleteItem = (id: string) => {
    const nextItems = items.filter((it) => it.id !== id);
    if (editingId === id) resetForm();
    void persist(enabled, nextItems, "Actualité supprimée.");
  };

  const handleToggleGlobal = () => {
    const nextEnabled = !enabled;
    void persist(
      nextEnabled,
      items,
      nextEnabled ? "Bulle d'actualités activée." : "Bulle d'actualités masquée."
    );
  };

  const activeItems = items.filter((it) => it.active);
  const previewText =
    textFr.trim() || activeItems[0]?.text_fr || "Nouvelle mise à jour ApazPlayer disponible.";
  const previewTag = textFr.trim() ? tag : activeItems[0]?.tag || "feature";
  const previewCatalogOnly = textFr.trim()
    ? audience === "catalog"
    : activeItems[0]
      ? isVipNewsCatalogOnly(activeItems[0])
      : false;

  return (
    <section className="rounded-2xl border border-cyan-400/20 bg-slate-950/60 p-4 sm:p-5 backdrop-blur-md">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500/25 to-fuchsia-500/25 border border-cyan-400/25">
            <Sparkles className="h-4 w-4 text-cyan-200" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-white">Bulle Actualités VIP</h3>
            <p className="text-xs text-slate-400">
              Affichée discrètement en haut de l&apos;accueil membre · {activeItems.length} active
              {activeItems.length > 1 ? "s" : ""}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {feedback && (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium ${
                feedback.type === "ok"
                  ? "bg-emerald-500/15 text-emerald-300 border border-emerald-400/25"
                  : "bg-rose-500/15 text-rose-300 border-rose-400/25"
              }`}
            >
              {feedback.type === "ok" && <Check className="h-3 w-3" />}
              {feedback.text}
            </span>
          )}
          <button
            type="button"
            disabled={saving || loading}
            onClick={handleToggleGlobal}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium border transition ${
              enabled
                ? "bg-gradient-to-r from-cyan-500/20 to-fuchsia-500/20 text-cyan-100 border-cyan-400/35 hover:border-fuchsia-400/45"
                : "bg-slate-800/70 text-slate-400 border-slate-700 hover:text-slate-200"
            }`}
          >
            {enabled ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            {enabled ? "Visible" : "Masquée"}
          </button>
        </div>
      </div>

      {/* Live Preview */}
      <div className="mb-4">
        <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-500 mb-1.5">
          <span>Aperçu membre</span>
          {previewCatalogOnly && (
            <span className="inline-flex items-center gap-1 text-amber-300/90 normal-case">
              <ShieldCheck className="h-3 w-3" />
              Visible uniquement si catalogue autorisé
            </span>
          )}
        </div>
        <div className="relative overflow-hidden rounded-full border border-cyan-300/25 bg-gradient-to-r from-cyan-500/[0.10] via-sky-500/[0.06] to-fuchsia-500/[0.10] px-3.5 py-2 flex items-center gap-2.5 text-xs text-slate-100">
          <div className="pointer-events-none absolute -left-6 top-0 h-full w-24 rounded-full bg-cyan-400/20 blur-xl" />
          <div className="pointer-events-none absolute -right-6 top-0 h-full w-24 rounded-full bg-fuchsia-400/20 blur-xl" />
          <span className="relative flex h-2 w-2 shrink-0">
            <span className="absolute inline-flex h-full w-full rounded-full bg-cyan-300 opacity-60 animate-ping" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-gradient-to-r from-cyan-300 to-fuchsia-400" />
          </span>
          <span
            className={`relative shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-wide ${TAG_STYLE[previewTag]}`}
          >
            {getVipNewsTagLabel(previewTag, true)}
          </span>
          <span className="relative truncate text-slate-100/95">{previewText}</span>
          <span className="relative ml-auto shrink-0 text-[10px] text-slate-400 hidden sm:inline">
            Aujourd&apos;hui
          </span>
        </div>
      </div>

      {/* Quick publish form */}
      <form onSubmit={handleSubmit} className="space-y-3">
        {/* Quick templates */}
        {!editingId && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-500 mr-1">Modèles rapides :</span>
            {QUICK_TEMPLATES.map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                onClick={() => {
                  setTag(tpl.tag);
                  setAudience(tpl.audience);
                  setTextFr(tpl.text_fr);
                  setTextEn(tpl.text_en);
                  setLinkUrl(tpl.link_url || "");
                  setLinkLabelFr(tpl.link_label_fr || "");
                  setLinkLabelEn(tpl.link_label_en || "");
                  setExpiresDate(tpl.expires_at || "");
                  if (tpl.link_url || tpl.expires_at) setShowAdvanced(true);
                }}
                className={`rounded-full border px-2.5 py-0.5 text-[11px] transition ${
                  tpl.tag === "offer"
                    ? "border-amber-300/30 bg-amber-500/10 text-amber-200 hover:border-amber-300/50"
                    : "border-white/10 bg-white/[0.04] text-slate-300 hover:border-cyan-400/40 hover:text-cyan-200"
                }`}
              >
                + {tpl.label}
              </button>
            ))}
          </div>
        )}

        {/* Category pills */}
        <div className="flex flex-wrap gap-1.5">
          {VIP_NEWS_CATEGORIES.map((cat) => {
            const active = tag === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleSelectTag(cat.id)}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                  active
                    ? TAG_STYLE[cat.id]
                    : "border-white/10 bg-white/[0.03] text-slate-400 hover:text-slate-200"
                }`}
              >
                {cat.label_fr}
              </button>
            );
          })}
        </div>

        {/* Audience visibility selector */}
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="text-slate-500">Audience :</span>
          <button
            type="button"
            onClick={() => setAudience("all")}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium transition ${
              audience === "all"
                ? "border-cyan-400/40 bg-cyan-500/15 text-cyan-200"
                : "border-white/10 bg-white/[0.03] text-slate-400 hover:text-slate-200"
            }`}
          >
            <Globe className="h-3 w-3" />
            Tout le monde
          </button>
          <button
            type="button"
            onClick={() => setAudience("catalog")}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium transition ${
              audience === "catalog"
                ? "border-amber-300/40 bg-amber-500/15 text-amber-200"
                : "border-white/10 bg-white/[0.03] text-slate-400 hover:text-slate-200"
            }`}
          >
            <ShieldCheck className="h-3 w-3" />
            Catalogue autorisé uniquement
          </button>
          {audience === "catalog" && (
            <span className="text-[10px] text-amber-200/75">
              Respecte automatiquement les blocages pays, VPN/IP et le bouton global catalogue.
            </span>
          )}
        </div>

        {/* Main input + Publish button */}
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <input
              type="text"
              value={textFr}
              onChange={(e) => setTextFr(e.target.value.slice(0, 160))}
              placeholder={
                tag === "offer"
                  ? "Ex. Offre spéciale Pass VIP 12 mois jusqu'au 31 décembre !"
                  : "Ex. Nouvelle mise à jour PS5 v1.0.64 disponible !"
              }
              className="w-full rounded-xl border border-white/10 bg-slate-900/80 px-3.5 py-2 pr-14 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:border-cyan-400/50 focus:outline-none"
            />
            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-500">
              {textFr.length}/160
            </span>
          </div>
          <div className="flex gap-2">
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center justify-center rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-slate-300 hover:text-white transition"
              >
                <X className="h-3.5 w-3.5 mr-1" />
                Annuler
              </button>
            )}
            <button
              type="submit"
              disabled={saving || !textFr.trim()}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-fuchsia-500 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-40 transition whitespace-nowrap"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : editingId ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              {editingId ? "Enregistrer" : "Publier"}
            </button>
          </div>
        </div>

        {/* Optional EN + Link + Expiry */}
        <div>
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-cyan-200 transition"
          >
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${showAdvanced ? "rotate-180" : ""}`}
            />
            Traduction EN / Lien / Date de fin (optionnel)
          </button>

          {showAdvanced && (
            <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-xl border border-white/10 bg-slate-900/40 p-3">
              <div>
                <label className="block text-[10px] uppercase tracking-wide text-slate-500 mb-1">
                  Texte anglais (sinon traduit auto)
                </label>
                <input
                  type="text"
                  value={textEn}
                  onChange={(e) => setTextEn(e.target.value.slice(0, 160))}
                  placeholder="Ex. Special 12-month VIP Pass offer..."
                  className="w-full rounded-lg border border-white/10 bg-slate-950/70 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400/50 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-wide text-slate-500 mb-1">
                  Fin d&apos;affichage (masqué auto après cette date)
                </label>
                <input
                  type="date"
                  value={expiresDate}
                  onChange={(e) => setExpiresDate(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-slate-950/70 px-3 py-1.5 text-xs text-white focus:border-cyan-400/50 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-wide text-slate-500 mb-1">
                  Lien (https://..., /vip ou #member-boutique-section)
                </label>
                <input
                  type="text"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value.slice(0, 300))}
                  placeholder="#member-boutique-section"
                  className="w-full rounded-lg border border-white/10 bg-slate-950/70 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400/50 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] uppercase tracking-wide text-slate-500 mb-1">
                    Libellé FR
                  </label>
                  <input
                    type="text"
                    value={linkLabelFr}
                    onChange={(e) => setLinkLabelFr(e.target.value.slice(0, 40))}
                    placeholder="Voir l'offre"
                    className="w-full rounded-lg border border-white/10 bg-slate-950/70 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400/50 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-wide text-slate-500 mb-1">
                    Libellé EN
                  </label>
                  <input
                    type="text"
                    value={linkLabelEn}
                    onChange={(e) => setLinkLabelEn(e.target.value.slice(0, 40))}
                    placeholder="See offer"
                    className="w-full rounded-lg border border-white/10 bg-slate-950/70 px-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400/50 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </form>

      {/* Existing items list */}
      <div className="mt-4 pt-3 border-t border-white/10">
        {loading ? (
          <div className="flex items-center gap-2 text-xs text-slate-400 py-2">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Chargement…
          </div>
        ) : items.length === 0 ? (
          <p className="text-xs text-slate-500 py-1">
            Aucune actualité publiée. La bulle reste automatiquement masquée côté membre.
          </p>
        ) : (
          <ul className="space-y-2">
            {items.map((item) => {
              const catalogOnly = isVipNewsCatalogOnly(item);
              const isExpired = Boolean(
                item.expires_at && !Number.isNaN(Date.parse(item.expires_at)) && Date.parse(item.expires_at) <= Date.now()
              );
              return (
                <li
                  key={item.id}
                  className={`flex flex-wrap sm:flex-nowrap items-center gap-2 rounded-xl border px-3 py-2 text-xs transition ${
                    item.active && !isExpired
                      ? "border-white/10 bg-white/[0.03] text-slate-200"
                      : "border-white/5 bg-white/[0.01] text-slate-500 opacity-70"
                  }`}
                >
                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${TAG_STYLE[item.tag]}`}
                  >
                    {getVipNewsTagLabel(item.tag, true)}
                  </span>
                  <span className="flex-1 min-w-[160px] truncate">{item.text_fr}</span>
                  {catalogOnly && (
                    <span
                      title="Visible uniquement pour les comptes ayant accès au catalogue"
                      className="shrink-0 inline-flex items-center gap-1 rounded-full border border-amber-300/25 bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-medium text-amber-200"
                    >
                      <ShieldCheck className="h-2.5 w-2.5" />
                      Catalogue
                    </span>
                  )}
                  {item.expires_at && (
                    <span
                      className={`shrink-0 inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[9px] font-medium ${
                        isExpired
                          ? "border-rose-400/25 bg-rose-500/10 text-rose-300"
                          : "border-white/10 bg-white/5 text-slate-300"
                      }`}
                    >
                      <Calendar className="h-2.5 w-2.5" />
                      {isExpired
                        ? "Expirée"
                        : `jusqu'au ${formatShortNewsDate(item.expires_at, "fr")}`}
                    </span>
                  )}
                  {item.translations && Object.keys(item.translations).length >= 5 && (
                    <span className="shrink-0 rounded-full border border-cyan-400/20 bg-cyan-500/10 px-1.5 py-0.5 text-[9px] font-medium text-cyan-200/90">
                      {Object.keys(item.translations).length} langues
                    </span>
                  )}
                  {item.link_url && (
                    <ExternalLink className="h-3 w-3 shrink-0 text-cyan-300/70" />
                  )}
                  <span className="shrink-0 text-[10px] text-slate-500">
                    {formatRelativeNewsDate(item.created_at, true)}
                  </span>
                  <div className="flex items-center gap-1 shrink-0 ml-auto">
                    <button
                      type="button"
                      disabled={saving}
                      title={item.active ? "Masquer" : "Afficher"}
                      onClick={() => handleToggleItem(item.id)}
                      className="rounded-lg p-1.5 hover:bg-white/10 text-slate-400 hover:text-cyan-200 transition"
                    >
                      {item.active ? (
                        <Eye className="h-3.5 w-3.5" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      title="Modifier"
                      onClick={() => handleEdit(item)}
                      className="rounded-lg p-1.5 hover:bg-white/10 text-slate-400 hover:text-white transition"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      title="Supprimer"
                      onClick={() => handleDeleteItem(item.id)}
                      className="rounded-lg p-1.5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 transition"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

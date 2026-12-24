"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Gift, Loader2, Mail, Phone, RefreshCw, Send, Trash2, X } from "lucide-react";

interface BonusClaimRow {
  id: string;
  device_id: string | null;
  mac_address: string;
  member_code: string;
  contact_name: string;
  contact_email: string;
  contact_phone: string | null;
  marketing_opt_in: boolean;
  lang: string;
  status: "pending" | "active" | "expired" | "cancelled";
  claimed_at: string;
  activated_at: string | null;
  ends_at: string | null;
  followup_sent_at?: string | null;
}

const STATUS_STYLE: Record<BonusClaimRow["status"], string> = {
  pending: "bg-amber-400/15 text-amber-200",
  active: "bg-emerald-400/15 text-emerald-200",
  expired: "bg-white/10 text-[#8e9bb5]",
  cancelled: "bg-rose-400/10 text-rose-200",
};

const STATUS_LABEL: Record<BonusClaimRow["status"], string> = {
  pending: "À activer",
  active: "Actif",
  expired: "Terminé",
  cancelled: "Annulé",
};

function fmt(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
}

export function AdminVipBonusPanel({
  onSelectDevice,
  onUpdated,
}: {
  onSelectDevice?: (deviceId: string) => void;
  onUpdated?: () => void | Promise<void>;
}) {
  const [claims, setClaims] = useState<BonusClaimRow[]>([]);
  const [quota, setQuota] = useState(10);
  const [taken, setTaken] = useState(0);
  const [enabled, setEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/vip-bonus", { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        setEnabled(json.enabled !== false);
        setClaims(json.claims || []);
        setQuota(json.quota || 10);
        setTaken(json.taken || 0);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const id = window.setInterval(() => {
      if (!document.hidden) void load();
    }, 90_000);
    return () => window.clearInterval(id);
  }, [load]);

  async function act(
    id: string,
    action: "activate" | "mark_activated" | "send_followup" | "cancel",
    hours?: number,
    meta?: { name?: string; followupSentAt?: string | null }
  ) {
    if (action === "cancel" && !window.confirm("Annuler ce bonus ? La place sera libérée.")) return;
    if (action === "send_followup") {
      const label = meta?.name ? ` (${meta.name})` : "";
      const already = meta?.followupSentAt ? `\n\nAttention : déjà relancé le ${fmt(meta.followupSentAt)}.` : "";
      if (
        !window.confirm(
          `Envoyer une relance${label} par e-mail et dans sa messagerie VIP ?${already}`
        )
      ) {
        return;
      }
    }
    setBusyId(`${id}:${action}:${hours || ""}`);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/vip-bonus", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, action, ...(hours ? { hours } : {}) }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) setMsg(json.error || "Action impossible.");
      else if (action === "activate") {
        const langLabel = String(json.lang || "fr").toUpperCase();
        const emailPart = json.email_sent === false ? "e-mail non envoyé" : "e-mail envoyé";
        const msgPart = json.vip_message_sent ? "message posté dans sa messagerie VIP" : "message VIP non posté";
        setMsg(`Pass VIP activé (${hours || 24} h · ${langLabel}) — ${emailPart} + ${msgPart}.`);
      } else if (action === "mark_activated") {
        setMsg("Bonus marqué comme déjà activé (sans renvoi d'e-mail ni de message VIP).");
      } else if (action === "send_followup") {
        const langLabel = String(json.lang || "fr").toUpperCase();
        const emailPart = json.email_sent === false ? "e-mail non envoyé" : "e-mail envoyé";
        const msgPart = json.vip_message_sent ? "message posté dans sa messagerie VIP" : "message VIP non posté";
        setMsg(`Relance envoyée${meta?.name ? ` à ${meta.name}` : ""} (${langLabel}) — ${emailPart} + ${msgPart}.`);
      }
      await load();
      if (onUpdated) await onUpdated();
    } finally {
      setBusyId(null);
    }
  }

  async function remove(id: string, name: string) {
    const label = name ? ` (${name})` : "";
    if (!window.confirm(`Supprimer définitivement cette ligne${label} ? Elle disparaîtra de la liste.`)) return;
    setBusyId(`${id}:delete`);
    setMsg(null);
    try {
      const res = await fetch(`/api/admin/vip-bonus?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) setMsg(json.error || "Suppression impossible.");
      else setMsg("Ligne supprimée.");
      await load();
      if (onUpdated) await onUpdated();
    } finally {
      setBusyId(null);
    }
  }

  const pending = claims.filter((c) => c.status === "pending").length;

  return (
    <section className="glass-card space-y-4 rounded-2xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-amber-300/15 text-amber-300">
            <Gift className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-white">Bonus Pass VIP</h3>
            <p className="text-xs text-[#8e9bb5]">
              {taken}/{quota} réclamés · {pending} à activer · offre jusqu&apos;au 31 décembre
            </p>
          </div>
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

      {!enabled && (
        <p className="rounded-xl bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
          La table <code>vip_bonus_claims</code> n&apos;existe pas encore : exécutez la migration <code>015_vip_bonus_claims.sql</code> dans Supabase.
        </p>
      )}
      {msg && <p className="rounded-xl bg-white/[0.06] px-3 py-2 text-xs text-white">{msg}</p>}

      {enabled && claims.length === 0 && !loading && (
        <p className="text-xs text-[#8e9bb5]">Aucune réclamation pour le moment.</p>
      )}

      <div className="space-y-2">
        {claims.map((c) => (
          <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-3">
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium text-white">{c.contact_name || "—"}</span>
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_STYLE[c.status]}`}>{STATUS_LABEL[c.status]}</span>
                {c.marketing_opt_in && <span className="rounded-full bg-sky-400/15 px-2 py-0.5 text-[10px] text-sky-200">Opt-in promos</span>}
                {c.followup_sent_at && (
                  <span
                    title={`Relance envoyée le ${fmt(c.followup_sent_at)}`}
                    className="rounded-full bg-violet-400/15 px-2 py-0.5 text-[10px] font-medium text-violet-200"
                  >
                    Relancé
                  </span>
                )}
                <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] uppercase text-[#a8bcd6]">{c.lang}</span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[#8e9bb5]">
                <span className="inline-flex items-center gap-1"><Mail className="h-3 w-3" />{c.contact_email}</span>
                {c.contact_phone && <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" />{c.contact_phone}</span>}
                <span className="mac-mono">{c.mac_address}</span>
              </div>
              <div className="text-[11px] text-[#6e7e99]">
                Demandé {fmt(c.claimed_at)}
                {c.activated_at && ` · activé ${fmt(c.activated_at)} · fin ${fmt(c.ends_at)}`}
              </div>
            </div>
            <div className="flex items-center gap-2">
              {c.device_id && onSelectDevice && (
                <button
                  type="button"
                  onClick={() => onSelectDevice(c.device_id as string)}
                  className="rounded-full border border-white/12 px-3 py-1.5 text-xs text-white transition hover:bg-white/[0.1]"
                >
                  Appareil
                </button>
              )}
              {c.status === "pending" && (
                <>
                  <button
                    type="button"
                    disabled={busyId !== null}
                    onClick={() => void act(c.id, "activate", 24)}
                    title="Démarre le compteur 24 h + envoie le mail et un message dans sa messagerie VIP"
                    className="inline-flex items-center gap-1 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-[#060911] transition hover:bg-white/90 disabled:opacity-60"
                  >
                    {busyId === `${c.id}:activate:24` ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                    Activer 24 h
                  </button>
                  <button
                    type="button"
                    disabled={busyId !== null}
                    onClick={() => void act(c.id, "mark_activated", 24)}
                    title="Marque comme déjà activé sans renvoyer d'e-mail ni de message VIP"
                    className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/20 disabled:opacity-60"
                  >
                    <Check className="h-3 w-3" />
                    Déjà activé
                  </button>
                </>
              )}
              {c.status === "expired" && (
                <button
                  type="button"
                  disabled={busyId !== null}
                  onClick={() =>
                    void act(c.id, "send_followup", undefined, {
                      name: c.contact_name,
                      followupSentAt: c.followup_sent_at,
                    })
                  }
                  title={
                    c.followup_sent_at
                      ? `Déjà relancé le ${fmt(c.followup_sent_at)} — cliquer pour relancer à nouveau`
                      : "Envoyer une relance par e-mail et dans sa messagerie VIP"
                  }
                  className="inline-flex items-center gap-1 rounded-full border border-violet-300/35 bg-violet-400/15 px-3 py-1.5 text-xs font-semibold text-violet-100 transition hover:bg-violet-400/25 disabled:opacity-60"
                >
                  {busyId === `${c.id}:send_followup:` ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Send className="h-3 w-3" />
                  )}
                  Relancer
                </button>
              )}
              {(c.status === "active" || c.status === "expired") && (
                <button
                  type="button"
                  disabled={busyId !== null}
                  onClick={() => void act(c.id, "activate", 24)}
                  title="Prolonge de 24 h + envoie le mail et un message dans sa messagerie VIP"
                  className="inline-flex items-center gap-1 rounded-full border border-amber-300/35 bg-amber-300/15 px-3 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-amber-300/25 disabled:opacity-60"
                >
                  {busyId === `${c.id}:activate:24` ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                  +24 h
                </button>
              )}
              {(c.status === "pending" || c.status === "active") && (
                <button
                  type="button"
                  disabled={busyId !== null}
                  onClick={() => void act(c.id, "cancel")}
                  title="Annuler et libérer la place"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/12 text-rose-200 transition hover:bg-rose-400/10 disabled:opacity-60"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                disabled={busyId !== null}
                onClick={() => void remove(c.id, c.contact_name)}
                title="Supprimer la ligne"
                aria-label="Supprimer la ligne"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/12 text-[#8e9bb5] transition hover:border-rose-400/40 hover:bg-rose-500/15 hover:text-rose-200 disabled:opacity-60"
              >
                {busyId === `${c.id}:delete` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

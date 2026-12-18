"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, Clock, Mail, MessageSquare, RefreshCw, Send, Trash2, Tv } from "lucide-react";
import { formatDateFr } from "@/components/StatusBadge";

interface TicketSummary {
  id: string;
  ticket_code: string;
  email: string;
  mac_address: string | null;
  platform: string;
  category: string;
  subject: string;
  status: "open" | "in_progress" | "resolved";
  unread_by_admin: boolean;
  created_at: string;
  updated_at: string;
}

interface TicketMessage {
  id: string;
  sender: "user" | "admin";
  body: string;
  created_at: string;
}

const STATUS_META: Record<string, { label: string; cls: string }> = {
  open: { label: "Ouvert", cls: "border-amber-400/40 bg-amber-400/15 text-amber-200" },
  in_progress: { label: "En cours", cls: "border-sky-400/40 bg-sky-400/15 text-sky-200" },
  resolved: { label: "Résolu", cls: "border-emerald-400/40 bg-emerald-400/15 text-emerald-200" },
};

const CAT_LABELS: Record<string, string> = {
  activation: "Activation",
  payment: "Paiement",
  bug: "Bug",
  suggestion: "Suggestion",
  support: "Question",
};

export function AdminSupportTab({
  onUnreadChange,
}: {
  onUnreadChange?: (count: number) => void;
}) {
  const [tickets, setTickets] = useState<TicketSummary[]>([]);
  const [filter, setFilter] = useState<"all" | "open" | "in_progress" | "resolved">("all");
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<TicketSummary | null>(null);
  const [messages, setMessages] = useState<TicketMessage[]>([]);
  const [loadingThread, setLoadingThread] = useState(false);
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [err, setErr] = useState("");
  const threadRef = useRef<HTMLDivElement | null>(null);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setErr("");
    try {
      const res = await fetch(`/api/admin/tickets?status=${filter}`, { cache: "no-store" });
      const data = await res.json();
      if (res.ok) {
        setTickets(data.tickets || []);
        onUnreadChange?.(data.unread_count ?? 0);
      } else {
        setErr(data.error || "Impossible de charger les tickets.");
      }
    } catch {
      setErr("Erreur réseau.");
    } finally {
      setLoading(false);
    }
  }, [filter, onUnreadChange]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  async function openTicket(t: TicketSummary) {
    setSelected(t);
    setLoadingThread(true);
    setErr("");
    try {
      const res = await fetch(`/api/admin/tickets/${t.id}`, { cache: "no-store" });
      const data = await res.json();
      if (res.ok) {
        setSelected(data.ticket);
        setMessages(data.messages || []);
        setTickets((prev) => {
          const next = prev.map((x) => (x.id === t.id ? { ...x, unread_by_admin: false } : x));
          onUnreadChange?.(next.filter((x) => x.unread_by_admin).length);
          return next;
        });
      }
    } finally {
      setLoadingThread(false);
    }
  }

  useEffect(() => {
    if (threadRef.current) {
      threadRef.current.scrollTop = threadRef.current.scrollHeight;
    }
  }, [messages]);

  async function sendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || !reply.trim()) return;
    setSending(true);
    setErr("");
    try {
      const res = await fetch(`/api/admin/tickets/${selected.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: reply.trim(), status: "in_progress" }),
      });
      const data = await res.json();
      if (res.ok && data.message) {
        setMessages((prev) => [...prev, data.message]);
        setSelected((prev) => (prev ? { ...prev, status: data.status } : prev));
        setTickets((prev) =>
          prev.map((x) =>
            x.id === selected.id
              ? { ...x, status: data.status, updated_at: new Date().toISOString() }
              : x
          )
        );
        setReply("");
      } else {
        setErr(data.error || "Erreur d'envoi.");
      }
    } finally {
      setSending(false);
    }
  }

  async function deleteTicket() {
    if (!selected) return;
    if (!confirm(`Supprimer définitivement le ticket ${selected.ticket_code} et son historique ?`)) {
      return;
    }
    setDeleting(true);
    setErr("");
    try {
      const res = await fetch(`/api/admin/tickets/${selected.id}`, { method: "DELETE" });
      if (res.ok) {
        const deletedId = selected.id;
        setSelected(null);
        setMessages([]);
        setTickets((prev) => {
          const next = prev.filter((x) => x.id !== deletedId);
          onUnreadChange?.(next.filter((x) => x.unread_by_admin).length);
          return next;
        });
      } else {
        const data = await res.json().catch(() => ({}));
        setErr(data.error || "Impossible de supprimer ce ticket.");
      }
    } finally {
      setDeleting(false);
    }
  }

  async function updateStatus(status: "open" | "in_progress" | "resolved") {
    if (!selected) return;
    const res = await fetch(`/api/admin/tickets/${selected.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      setSelected((prev) => (prev ? { ...prev, status } : prev));
      setTickets((prev) => prev.map((x) => (x.id === selected.id ? { ...x, status } : x)));
    }
  }

  return (
    <section className="grid gap-6 lg:grid-cols-12">
      {/* Left list */}
      <div className="glass-card flex flex-col rounded-3xl p-5 lg:col-span-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["all", "Tous"],
                ["open", "Ouverts"],
                ["in_progress", "En cours"],
                ["resolved", "Résolus"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  filter === id
                    ? "bg-[#40baff]/25 text-white"
                    : "bg-white/5 text-[#8e9bb5] hover:bg-white/10 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={loadTickets}
            className="inline-flex items-center gap-1 rounded-full bg-white/5 px-2.5 py-1 text-xs text-[#c5d9e8] hover:bg-white/10"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>

        {err && (
          <div className="mt-3 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            {err}
          </div>
        )}

        <div className="mt-3 max-h-[540px] space-y-2 overflow-y-auto pr-1">
          {loading ? (
            <div className="py-12 text-center text-xs text-[#8e9bb5]">Chargement des tickets…</div>
          ) : tickets.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/10 py-12 text-center text-xs text-[#8e9bb5]">
              Aucun ticket dans cette catégorie.
            </div>
          ) : (
            tickets.map((t) => {
              const sm = STATUS_META[t.status] || STATUS_META.open;
              const isSel = selected?.id === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => openTicket(t)}
                  className={`w-full rounded-2xl border p-3.5 text-left transition ${
                    isSel
                      ? "border-[#7dede5]/50 bg-[#7dede5]/10"
                      : "border-white/8 bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.06]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {t.unread_by_admin && (
                        <span className="h-2 w-2 rounded-full bg-[#7dede5]" title="Non lu" />
                      )}
                      <span className="mac-mono text-xs font-bold text-[#7dede5]">
                        {t.ticket_code}
                      </span>
                      <span className="rounded-md bg-white/8 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#c5d9e8]">
                        {CAT_LABELS[t.category] || t.category}
                      </span>
                    </div>
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${sm.cls}`}>
                      {sm.label}
                    </span>
                  </div>
                  <div className="mt-1.5 truncate text-sm font-bold text-white">{t.subject}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#8e9bb5]">
                    <span>{t.email}</span>
                    {t.mac_address && <span className="mac-mono text-[#c8f4ff]">{t.mac_address}</span>}
                    <span className="uppercase">{t.platform}</span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right conversation */}
      <div className="glass-card flex h-[620px] flex-col rounded-3xl p-5 lg:col-span-7">
        {!selected ? (
          <div className="flex flex-1 flex-col items-center justify-center text-center text-sm text-[#8e9bb5]">
            <MessageSquare className="mb-3 h-10 w-10 text-[#40baff]/50" />
            Sélectionnez un ticket à gauche pour lire et répondre au client.
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="mac-mono rounded-lg bg-[#7dede5]/15 px-2 py-0.5 text-xs font-bold text-[#7dede5]">
                    {selected.ticket_code}
                  </span>
                  <h3 className="text-base font-bold text-white">{selected.subject}</h3>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-[#8e9bb5]">
                  <span className="inline-flex items-center gap-1">
                    <Mail className="h-3.5 w-3.5" /> {selected.email}
                  </span>
                  {selected.mac_address && (
                    <span className="mac-mono inline-flex items-center gap-1 text-[#c8f4ff]">
                      <Tv className="h-3.5 w-3.5" /> {selected.mac_address}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" /> {formatDateFr(selected.created_at)}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(["open", "in_progress", "resolved"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => updateStatus(st)}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                      selected.status === st
                        ? STATUS_META[st].cls
                        : "border-white/10 bg-white/5 text-[#8e9bb5] hover:text-white"
                    }`}
                  >
                    {st === "resolved" && <CheckCircle2 className="mr-1 inline h-3 w-3" />}
                    {STATUS_META[st].label}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={deleting}
                  onClick={deleteTicket}
                  title="Supprimer ce ticket"
                  className="inline-flex items-center gap-1 rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-200 transition hover:bg-rose-500/20 disabled:opacity-50"
                >
                  <Trash2 className="h-3 w-3" />
                  {deleting ? "…" : "Supprimer"}
                </button>
              </div>
            </div>

            <div ref={threadRef} className="flex-1 space-y-3 overflow-y-auto py-4 pr-1">
              {loadingThread ? (
                <div className="py-12 text-center text-xs text-[#8e9bb5]">Chargement…</div>
              ) : (
                messages.map((m) => (
                  <div
                    key={m.id}
                    className={`flex flex-col ${m.sender === "admin" ? "items-end" : "items-start"}`}
                  >
                    <span className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-[#8e9bb5]">
                      {m.sender === "admin" ? "Vous (Support ApazPlayer)" : selected.email}
                    </span>
                    <div
                      className={`max-w-[85%] whitespace-pre-line rounded-2xl px-4 py-2.5 text-xs leading-relaxed ${
                        m.sender === "admin"
                          ? "bg-gradient-to-r from-[#40baff] to-[#4870f4] font-medium text-[#02101f]"
                          : "border border-white/10 bg-white/[0.06] text-[#e6f1fb]"
                      }`}
                    >
                      {m.body}
                    </div>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={sendReply} className="flex items-center gap-2 border-t border-white/10 pt-3">
              <input
                type="text"
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder="Écrire une réponse au client…"
                className="input-apaz flex-1 rounded-xl px-3.5 py-2.5 text-xs"
              />
              <button
                type="submit"
                disabled={sending || !reply.trim()}
                className="btn-apaz inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs disabled:opacity-40"
              >
                <Send className="h-3.5 w-3.5" />
                {sending ? "Envoi…" : "Répondre"}
              </button>
            </form>
          </>
        )}
      </div>
    </section>
  );
}

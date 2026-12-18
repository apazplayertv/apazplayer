"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  Inbox,
  Mail,
  PenSquare,
  RefreshCw,
  Reply,
  Send,
  Trash2,
} from "lucide-react";
import { formatDateFr } from "@/components/StatusBadge";

interface InboxItem {
  uid: number;
  subject: string;
  fromName: string;
  fromEmail: string;
  date: string;
  seen: boolean;
  messageId: string;
}

interface FullMail {
  uid: number;
  subject: string;
  fromName: string;
  fromEmail: string;
  replyToEmail?: string;
  to: string;
  date: string;
  messageId: string;
  text: string;
}

export function AdminMailTab({
  onUnreadChange,
}: {
  onUnreadChange?: (count: number) => void;
}) {
  const [account, setAccount] = useState("support@apazplayer.com");
  const [items, setItems] = useState<InboxItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");
  const [okMsg, setOkMsg] = useState("");

  const [selected, setSelected] = useState<FullMail | null>(null);
  const [loadingMsg, setLoadingMsg] = useState(false);

  // Reply / Compose state
  const [composeMode, setComposeMode] = useState(false);
  const [toEmail, setToEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [replyToId, setReplyToId] = useState<string | undefined>(undefined);
  const [sending, setSending] = useState(false);
  const [deletingUid, setDeletingUid] = useState<number | null>(null);

  const loadInbox = useCallback(async () => {
    setLoading(true);
    setErr("");
    try {
      const res = await fetch("/api/admin/mail", { cache: "no-store" });
      const data = await res.json();
      if (res.ok) {
        setAccount(data.account || "support@apazplayer.com");
        setItems(data.messages || []);
        onUnreadChange?.(data.unreadCount ?? 0);
      } else {
        setErr(data.error || "Impossible de se connecter à la boîte mail.");
      }
    } catch {
      setErr("Erreur réseau.");
    } finally {
      setLoading(false);
    }
  }, [onUnreadChange]);

  useEffect(() => {
    loadInbox();
  }, [loadInbox]);

  async function openEmail(item: InboxItem) {
    setComposeMode(false);
    setOkMsg("");
    setErr("");
    setLoadingMsg(true);
    try {
      const res = await fetch(`/api/admin/mail/${item.uid}`, { cache: "no-store" });
      const data = await res.json();
      if (res.ok && data.message) {
        const full: FullMail = data.message;
        setSelected(full);
        setToEmail(full.replyToEmail || full.fromEmail);
        setSubject(full.subject.toLowerCase().startsWith("re:") ? full.subject : `Re: ${full.subject}`);
        setReplyToId(full.messageId || undefined);
        setBody("");
        setItems((prev) => {
          const next = prev.map((m) => (m.uid === item.uid ? { ...m, seen: true } : m));
          onUnreadChange?.(next.filter((m) => !m.seen).length);
          return next;
        });
      } else {
        setErr(data.error || "Impossible de lire ce message.");
      }
    } finally {
      setLoadingMsg(false);
    }
  }

  function startCompose() {
    setComposeMode(true);
    setSelected(null);
    setToEmail("");
    setSubject("");
    setBody("");
    setReplyToId(undefined);
    setOkMsg("");
    setErr("");
  }

  async function handleDelete(uid: number) {
    if (!confirm("Supprimer définitivement cet e-mail de la boîte de réception ?")) return;
    setDeletingUid(uid);
    setErr("");
    setOkMsg("");
    try {
      const res = await fetch(`/api/admin/mail/${uid}`, { method: "DELETE" });
      const data = await res.json();
      if (res.ok) {
        setItems((prev) => {
          const next = prev.filter((m) => m.uid !== uid);
          onUnreadChange?.(next.filter((m) => !m.seen).length);
          return next;
        });
        if (selected?.uid === uid) setSelected(null);
        setOkMsg("E-mail supprimé de la boîte de réception.");
      } else {
        setErr(data.error || "Impossible de supprimer cet e-mail.");
      }
    } finally {
      setDeletingUid(null);
    }
  }

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!toEmail.trim() || !subject.trim() || !body.trim()) return;
    setSending(true);
    setErr("");
    setOkMsg("");
    try {
      const res = await fetch("/api/admin/mail/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: toEmail.trim(),
          subject: subject.trim(),
          text: body.trim(),
          inReplyTo: replyToId,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setOkMsg(`E-mail envoyé à ${toEmail.trim()} depuis ${account} !`);
        setBody("");
        if (composeMode) {
          setToEmail("");
          setSubject("");
        }
      } else {
        setErr(data.error || "Échec de l'envoi.");
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="space-y-4">
      {/* Top action bar */}
      <div className="glass-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#40baff]/15 text-[#7dede5]">
            <Mail className="h-4 w-4" />
          </div>
          <div>
            <div className="mac-mono text-sm font-bold text-white">{account}</div>
            <div className="text-[11px] text-[#8e9bb5]">
              Boîte de réception OVH Zimbra synchronisée (IMAP / SMTP)
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={startCompose}
            className="btn-apaz inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs"
          >
            <PenSquare className="h-3.5 w-3.5" />
            Nouveau message
          </button>
          <button
            type="button"
            onClick={loadInbox}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-[#c5d9e8] hover:bg-white/10"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Actualiser
          </button>
          <a
            href="https://webmail.mail.ovh.net/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#7dede5]/30 bg-[#7dede5]/10 px-3 py-2 text-xs font-semibold text-[#c8f4ff] hover:bg-[#7dede5]/20"
          >
            Webmail OVH
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      {err && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          {err}
        </div>
      )}
      {okMsg && (
        <div className="flex items-center gap-2 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {okMsg}
        </div>
      )}

      {/* Split pane inbox */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left list */}
        <div className="glass-card flex flex-col rounded-3xl p-4 lg:col-span-5">
          <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-2.5 text-xs font-bold uppercase tracking-wider text-[#8e9bb5]">
            <span className="inline-flex items-center gap-1.5">
              <Inbox className="h-4 w-4 text-[#7dede5]" />
              Boîte de réception ({items.length})
            </span>
          </div>

          <div className="max-h-[540px] space-y-2 overflow-y-auto pr-1">
            {loading ? (
              <div className="py-12 text-center text-xs text-[#8e9bb5]">
                Connexion à {account}…
              </div>
            ) : items.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-white/10 py-12 text-center text-xs text-[#8e9bb5]">
                Aucun e-mail reçu pour le moment.
              </div>
            ) : (
              items.map((m) => {
                const isSel = !composeMode && selected?.uid === m.uid;
                return (
                  <button
                    key={m.uid}
                    type="button"
                    onClick={() => openEmail(m)}
                    className={`w-full rounded-2xl border p-3.5 text-left transition ${
                      isSel
                        ? "border-[#7dede5]/50 bg-[#7dede5]/10"
                        : "border-white/8 bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.06]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        {!m.seen && (
                          <span className="h-2 w-2 shrink-0 rounded-full bg-[#7dede5]" title="Non lu" />
                        )}
                        <span className="truncate text-xs font-bold text-white">{m.fromName}</span>
                      </div>
                      <span className="shrink-0 text-[10px] text-[#8e9bb5]">
                        {formatDateFr(m.date)}
                      </span>
                    </div>
                    <div
                      className={`mt-1 truncate text-xs ${
                        m.seen ? "text-[#c5d9e8]" : "font-semibold text-white"
                      }`}
                    >
                      {m.subject}
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-[#8e9bb5]">{m.fromEmail}</div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right viewer / composer */}
        <div className="glass-card flex min-h-[580px] flex-col rounded-3xl p-5 lg:col-span-7">
          {composeMode ? (
            <form onSubmit={handleSend} className="flex flex-1 flex-col gap-3">
              <h3 className="text-base font-bold text-white">Nouveau message ({account})</h3>
              <input
                type="email"
                required
                value={toEmail}
                onChange={(e) => setToEmail(e.target.value)}
                placeholder="Destinataire (ex. client@domaine.com)"
                className="input-apaz rounded-xl px-3.5 py-2.5 text-xs"
              />
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Objet"
                className="input-apaz rounded-xl px-3.5 py-2.5 text-xs"
              />
              <textarea
                required
                rows={12}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Écrivez votre message…"
                className="input-apaz flex-1 resize-none rounded-xl p-3.5 text-xs leading-relaxed"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-[#8e9bb5]">
                  Signature officielle <strong className="text-[#7dede5]">ApazPlayer</strong> ajoutée automatiquement
                </span>
                <button
                  type="submit"
                  disabled={sending}
                  className="btn-apaz inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs disabled:opacity-50"
                >
                  <Send className="h-3.5 w-3.5" />
                  {sending ? "Envoi…" : "Envoyer"}
                </button>
              </div>
            </form>
          ) : loadingMsg ? (
            <div className="flex flex-1 items-center justify-center text-xs text-[#8e9bb5]">
              Chargement du message…
            </div>
          ) : !selected ? (
            <div className="flex flex-1 flex-col items-center justify-center text-center text-sm text-[#8e9bb5]">
              <Mail className="mb-3 h-10 w-10 text-[#40baff]/50" />
              Sélectionnez un e-mail à gauche pour le lire et répondre directement depuis{" "}
              <span className="mac-mono mt-1 text-xs text-[#7dede5]">{account}</span>.
            </div>
          ) : (
            <div className="flex flex-1 flex-col">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
                <div className="min-w-0 flex-1">
                  <h3 className="text-base font-bold text-white">{selected.subject}</h3>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#8e9bb5]">
                    <span>
                      De : <strong className="text-white">{selected.fromName}</strong>{" "}
                      <span className="text-[#7dede5]">&lt;{selected.fromEmail}&gt;</span>
                    </span>
                    <span>{formatDateFr(selected.date)}</span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={deletingUid === selected.uid}
                  onClick={() => handleDelete(selected.uid)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/20 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {deletingUid === selected.uid ? "Suppression…" : "Supprimer"}
                </button>
              </div>

              <div className="my-4 max-h-[280px] flex-1 overflow-y-auto whitespace-pre-wrap rounded-2xl border border-white/8 bg-[#040a18]/75 p-4 text-xs leading-relaxed text-[#e6f1fb]">
                {selected.text}
              </div>

              {/* Quick reply form */}
              <form onSubmit={handleSend} className="space-y-2.5 border-t border-white/10 pt-4">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#c5d9e8]">
                  <Reply className="h-3.5 w-3.5 text-[#7dede5]" />
                  Répondre à {toEmail}
                </div>
                <textarea
                  required
                  rows={4}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Écrivez votre réponse…"
                  className="input-apaz w-full resize-none rounded-xl p-3 text-xs leading-relaxed"
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[#8e9bb5]">
                    Signature <strong className="text-[#7dede5]">ApazPlayer</strong> incluse automatiquement
                  </span>
                  <button
                    type="submit"
                    disabled={sending || !body.trim()}
                    className="btn-apaz inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs disabled:opacity-40"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {sending ? "Envoi…" : "Envoyer la réponse"}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  ExternalLink,
  Inbox,
  Languages,
  Loader2,
  Mail,
  MessageSquare,
  PenSquare,
  RefreshCw,
  Reply,
  Send,
  Sparkles,
  Trash2,
  Tv,
  Wand2,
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

function extractMailRefs(subject: string, text: string): {
  mac: string | null;
  ticketCode: string | null;
} {
  const combined = `${subject}\n${text}`;
  const macMatch = /\b([0-9A-F]{2}(?::[0-9A-F]{2}){5})\b/i.exec(combined);
  const ticketMatch = /\b((?:MEM|SUP|TKT)-[A-Z0-9]{4,10})\b/i.exec(combined);
  return {
    mac: macMatch ? macMatch[1].toUpperCase() : null,
    ticketCode: ticketMatch ? ticketMatch[1].toUpperCase() : null,
  };
}

export function AdminMailTab({
  onUnreadChange,
  onOpenDeviceByMac,
  onOpenTicketByCode,
}: {
  onUnreadChange?: (count: number) => void;
  onOpenDeviceByMac?: (mac: string) => void;
  onOpenTicketByCode?: (ticketCode: string) => void;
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

  // AI Copilot state
  const [aiBusy, setAiBusy] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [showTranslation, setShowTranslation] = useState(true);
  const [translatedSubject, setTranslatedSubject] = useState<string | null>(null);
  const [translatedBody, setTranslatedBody] = useState<string | null>(null);
  const [aiInstruction, setAiInstruction] = useState("");
  const [aiDetectedLang, setAiDetectedLang] = useState<string | null>(null);
  const [aiSummaryFr, setAiSummaryFr] = useState<string | null>(null);
  const [aiReplyFr, setAiReplyFr] = useState<string | null>(null);
  const [composeLang, setComposeLang] = useState<"fr" | "en" | "es" | "pt" | "ar" | "ja" | "zh" | "ru" | "de" | "it" | "nl" | "pl" | "tr">("fr");
  const deletedUidsRef = useRef<Set<number>>(new Set());
  const inboxReqSeqRef = useRef(0);

  function resetAiState() {
    setTranslatedSubject(null);
    setTranslatedBody(null);
    setShowTranslation(true);
    setAiInstruction("");
    setAiDetectedLang(null);
    setAiSummaryFr(null);
    setAiReplyFr(null);
  }

  const loadInbox = useCallback(async () => {
    const reqId = ++inboxReqSeqRef.current;
    setLoading(true);
    setErr("");
    try {
      const res = await fetch("/api/admin/mail", { cache: "no-store" });
      const data = await res.json();
      if (reqId !== inboxReqSeqRef.current) return;
      if (res.ok) {
        setAccount(data.account || "support@apazplayer.com");
        const nextItems: InboxItem[] = (data.messages || []).filter(
          (m: InboxItem) => !deletedUidsRef.current.has(m.uid)
        );
        setItems(nextItems);
        onUnreadChange?.(nextItems.filter((m) => !m.seen).length);
      } else {
        setErr(data.error || "Impossible de se connecter à la boîte mail.");
      }
    } catch {
      if (reqId === inboxReqSeqRef.current) setErr("Erreur réseau.");
    } finally {
      if (reqId === inboxReqSeqRef.current) setLoading(false);
    }
  }, [onUnreadChange]);

  useEffect(() => {
    loadInbox();
  }, [loadInbox]);

  async function openEmail(item: InboxItem) {
    setComposeMode(false);
    setOkMsg("");
    setErr("");
    resetAiState();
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
    resetAiState();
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
        deletedUidsRef.current.add(uid);
        inboxReqSeqRef.current += 1;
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
        setAiInstruction("");
        setAiReplyFr(null);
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

  async function handleTranslateEmail() {
    if (!selected || translating) return;
    if (translatedBody || translatedSubject) {
      setShowTranslation((v) => !v);
      return;
    }
    setTranslating(true);
    setErr("");
    try {
      const [subjRes, bodyRes] = await Promise.all([
        fetch("/api/admin/ai", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "translate",
            text: selected.subject,
            target_lang: "fr",
          }),
        }).then((r) => r.json()),
        fetch("/api/admin/ai", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "translate",
            text: selected.text.slice(0, 7500),
            target_lang: "fr",
          }),
        }).then((r) => r.json()),
      ]);
      if (subjRes?.translated) setTranslatedSubject(subjRes.translated);
      if (bodyRes?.translated) setTranslatedBody(bodyRes.translated);
      if (bodyRes?.detected_lang && bodyRes.detected_lang !== "unknown") {
        setAiDetectedLang(bodyRes.detected_lang);
      }
      setShowTranslation(true);
    } catch {
      setErr("Impossible de traduire cet e-mail pour le moment.");
    } finally {
      setTranslating(false);
    }
  }

  async function handleAiDraftReply(customInstruction?: string) {
    if (!selected || aiBusy) return;
    setAiBusy(true);
    setErr("");
    try {
      const macMatch = `${selected.subject} ${selected.text}`.match(
        /\b([0-9a-f]{2}(?::[0-9a-f]{2}){5})\b/i
      );
      const res = await fetch("/api/admin/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "draft_reply",
          channel: "email",
          subject: selected.subject,
          mac_address: macMatch ? macMatch[1].toUpperCase() : null,
          client_email: selected.replyToEmail || selected.fromEmail,
          instruction: (customInstruction ?? aiInstruction).trim(),
          conversation: [{ sender: "client", text: selected.text.slice(0, 3800) }],
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Erreur lors de la génération IA.");
        return;
      }
      if (data.reply) setBody(data.reply);
      if (data.detected_lang) setAiDetectedLang(data.detected_lang);
      if (data.summary_fr) setAiSummaryFr(data.summary_fr);
      setAiReplyFr(data.reply_fr || null);
    } catch {
      setErr("Erreur réseau IA.");
    } finally {
      setAiBusy(false);
    }
  }

  async function handleAiRewrite(
    instructionText: string,
    targetLang: "auto" | "fr" | "en" | "es" | "pt" | "ar" | "ja" | "zh" | "ru" | "de" | "it" | "nl" | "pl" | "tr" = "auto"
  ) {
    if (aiBusy) return;
    if (!body.trim()) {
      if (selected) {
        await handleAiDraftReply(instructionText);
      }
      return;
    }
    setAiBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/admin/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "rewrite",
          draft: body.trim(),
          instruction: instructionText.trim() || "Améliore la formulation : clair, poli et concis.",
          target_lang: targetLang,
          context_subject: subject || selected?.subject || "",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Erreur lors de la reformulation IA.");
        return;
      }
      if (data.reply) setBody(data.reply);
      if (data.detected_lang) setAiDetectedLang(data.detected_lang);
      setAiReplyFr(data.reply_fr || null);
    } catch {
      setErr("Erreur réseau IA.");
    } finally {
      setAiBusy(false);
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
                rows={10}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Écrivez votre message ou une idée rapide en français, puis cliquez sur « Rédiger / Traduire avec l'IA »…"
                className="input-apaz flex-1 resize-none rounded-xl p-3.5 text-xs leading-relaxed"
              />
              {/* AI compose bar */}
              <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.03] p-2.5">
                <select
                  value={composeLang}
                  onChange={(e) =>
                    setComposeLang(e.target.value as "fr" | "en" | "es" | "pt" | "ar" | "ja" | "zh" | "ru" | "de" | "it" | "nl" | "pl" | "tr")
                  }
                  className="input-apaz rounded-xl px-2.5 py-1.5 text-[11px] text-white"
                >
                  <option value="fr" className="bg-[#081326]">Langue : Français</option>
                  <option value="en" className="bg-[#081326]">Langue : English</option>
                  <option value="es" className="bg-[#081326]">Langue : Español</option>
                  <option value="pt" className="bg-[#081326]">Langue : Português</option>
                  <option value="ar" className="bg-[#081326]">Langue : العربية</option>
                  <option value="ja" className="bg-[#081326]">Langue : 日本語</option>
                  <option value="zh" className="bg-[#081326]">Langue : 中文</option>
                  <option value="ru" className="bg-[#081326]">Langue : Русский</option>
                  <option value="de" className="bg-[#081326]">Langue : Deutsch</option>
                  <option value="it" className="bg-[#081326]">Langue : Italiano</option>
                  <option value="nl" className="bg-[#081326]">Langue : Nederlands</option>
                  <option value="pl" className="bg-[#081326]">Langue : Polski</option>
                  <option value="tr" className="bg-[#081326]">Langue : Türkçe</option>
                </select>
                <button
                  type="button"
                  disabled={aiBusy || !body.trim()}
                  onClick={() =>
                    handleAiRewrite(
                      "Rédige un e-mail client clair, poli et concis à partir de ce brouillon.",
                      composeLang
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#7dede5]/40 bg-[#7dede5]/12 px-3 py-1.5 text-[11px] font-bold text-[#c8f4ff] transition hover:bg-[#7dede5]/22 disabled:opacity-40"
                >
                  {aiBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5 text-[#7dede5]" />
                  )}
                  {aiBusy ? "Rédaction…" : "Rédiger / Traduire avec l'IA"}
                </button>
              </div>
              {aiReplyFr && (
                <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/[0.07] px-3 py-2 text-[11px] leading-relaxed text-emerald-100">
                  <span className="font-bold text-emerald-300">
                    Aperçu FR ({(aiDetectedLang || composeLang).toUpperCase()}) :
                  </span>{" "}
                  {aiReplyFr}
                </div>
              )}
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
                  {showTranslation && translatedSubject && translatedSubject !== selected.subject && (
                    <div className="mt-1 text-xs italic text-[#7dede5]">
                      FR : {translatedSubject}
                    </div>
                  )}
                  {aiSummaryFr && (
                    <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg border border-[#7dede5]/25 bg-[#7dede5]/8 px-2.5 py-1 text-[11px] text-[#c8f4ff]">
                      <Sparkles className="h-3 w-3 shrink-0 text-[#7dede5]" />
                      <span>{aiSummaryFr}</span>
                    </div>
                  )}
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#8e9bb5]">
                    <span>
                      De : <strong className="text-white">{selected.fromName}</strong>{" "}
                      <span className="text-[#7dede5]">&lt;{selected.fromEmail}&gt;</span>
                    </span>
                    <span>{formatDateFr(selected.date)}</span>
                  </div>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                  {(() => {
                    const refs = extractMailRefs(selected.subject, selected.text);
                    return (
                      <>
                        {refs.mac && onOpenDeviceByMac && (
                          <button
                            type="button"
                            onClick={() => onOpenDeviceByMac(refs.mac!)}
                            title={`Ouvrir la fiche de l'appareil ${refs.mac}`}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-[#40baff]/40 bg-[#40baff]/12 px-3 py-1.5 text-xs font-semibold text-[#c8f4ff] transition hover:bg-[#40baff]/22"
                          >
                            <Tv className="h-3.5 w-3.5 text-[#7dede5]" />
                            Voir l&apos;appareil
                          </button>
                        )}
                        {refs.ticketCode && onOpenTicketByCode && (
                          <button
                            type="button"
                            onClick={() => onOpenTicketByCode(refs.ticketCode!)}
                            title={`Ouvrir la conversation ${refs.ticketCode} dans la Messagerie`}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-400/12 px-3 py-1.5 text-xs font-semibold text-amber-100 transition hover:bg-amber-400/22"
                          >
                            <MessageSquare className="h-3.5 w-3.5 text-amber-300" />
                            Ouvrir {refs.ticketCode}
                          </button>
                        )}
                      </>
                    );
                  })()}
                  <button
                    type="button"
                    disabled={translating}
                    onClick={handleTranslateEmail}
                    title="Traduire cet e-mail en français"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#7dede5]/35 bg-[#7dede5]/10 px-3 py-1.5 text-xs font-semibold text-[#c8f4ff] transition hover:bg-[#7dede5]/20 disabled:opacity-50"
                  >
                    {translating ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Languages className="h-3.5 w-3.5" />
                    )}
                    {translating
                      ? "Traduction…"
                      : translatedBody
                        ? showTranslation
                          ? "Masquer FR"
                          : "Voir FR"
                        : "Traduire FR"}
                  </button>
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
              </div>

              <div className="my-4 max-h-[260px] flex-1 space-y-3 overflow-y-auto">
                <div className="whitespace-pre-wrap rounded-2xl border border-white/8 bg-[#040a18]/75 p-4 text-xs leading-relaxed text-[#e6f1fb]">
                  {selected.text}
                </div>
                {showTranslation && translatedBody && (
                  <div className="whitespace-pre-wrap rounded-2xl border border-[#7dede5]/30 bg-[#7dede5]/[0.07] p-4 text-xs leading-relaxed text-[#c8f4ff]">
                    <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#7dede5]">
                      Traduction française{aiDetectedLang ? ` (depuis ${aiDetectedLang.toUpperCase()})` : ""}
                    </div>
                    {translatedBody}
                  </div>
                )}
              </div>

              {/* Quick reply form with AI Copilot */}
              <form onSubmit={handleSend} className="space-y-2.5 border-t border-white/10 pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#c5d9e8]">
                    <Reply className="h-3.5 w-3.5 text-[#7dede5]" />
                    Répondre à {toEmail}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={aiBusy}
                      onClick={() => handleAiDraftReply()}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#7dede5]/40 bg-[#7dede5]/12 px-3 py-1 text-[11px] font-bold text-[#c8f4ff] transition hover:bg-[#7dede5]/22 disabled:opacity-50"
                    >
                      {aiBusy ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Sparkles className="h-3 w-3 text-[#7dede5]" />
                      )}
                      {aiBusy ? "Rédaction…" : "Proposer une réponse IA"}
                    </button>
                    {body.trim() && (
                      <>
                        <button
                          type="button"
                          disabled={aiBusy}
                          onClick={() => handleAiRewrite("Rends cette réponse plus courte et directe.")}
                          className="rounded-xl border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-[#c5d9e8] transition hover:bg-white/10 disabled:opacity-50"
                        >
                          Plus court
                        </button>
                        <button
                          type="button"
                          disabled={aiBusy}
                          onClick={() => handleAiRewrite("Reformule de manière plus professionnelle et chaleureuse.")}
                          className="rounded-xl border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-[#c5d9e8] transition hover:bg-white/10 disabled:opacity-50"
                        >
                          Plus pro
                        </button>
                        {aiDetectedLang &&
                          ["en", "es", "pt", "ar", "ja", "zh", "ru", "de", "it", "nl", "pl", "tr"].includes(aiDetectedLang) && (
                            <button
                              type="button"
                              disabled={aiBusy}
                              onClick={() =>
                                handleAiRewrite(
                                  "Traduis fidèlement ma réponse dans la langue du client avec un ton support naturel.",
                                  aiDetectedLang as "en" | "es" | "pt" | "ar" | "ja" | "zh" | "ru" | "de" | "it" | "nl" | "pl" | "tr"
                                )
                              }
                              className="rounded-xl border border-amber-400/35 bg-amber-400/12 px-2.5 py-1 text-[11px] font-semibold text-amber-200 transition hover:bg-amber-400/20 disabled:opacity-50"
                            >
                              Traduire → {aiDetectedLang.toUpperCase()}
                            </button>
                          )}
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={aiInstruction}
                    onChange={(e) => setAiInstruction(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        if (!aiBusy && aiInstruction.trim()) {
                          handleAiRewrite(aiInstruction);
                        }
                      }
                    }}
                    placeholder="Consigne IA (ex: dis-lui que sa licence est activée, demande sa MAC, plus court…)"
                    className="input-apaz flex-1 rounded-xl px-3 py-1.5 text-[11px] text-white placeholder:text-[#8e9bb5]/75"
                  />
                  <button
                    type="button"
                    disabled={aiBusy || (!aiInstruction.trim() && !body.trim())}
                    onClick={() => handleAiRewrite(aiInstruction)}
                    className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/8 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-white/15 disabled:opacity-40"
                  >
                    <Wand2 className="h-3 w-3 text-[#7dede5]" />
                    Reformuler
                  </button>
                </div>

                <textarea
                  required
                  rows={4}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Brouillon modifiable — rien n'est envoyé tant que vous ne cliquez pas sur Envoyer…"
                  className="input-apaz w-full resize-y rounded-xl p-3 text-xs leading-relaxed"
                />

                {aiReplyFr && (
                  <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/[0.07] px-3 py-2 text-[11px] leading-relaxed text-emerald-100">
                    <span className="font-bold text-emerald-300">
                      Aperçu FR du brouillon ({(aiDetectedLang || "").toUpperCase()}) :
                    </span>{" "}
                    {aiReplyFr}
                  </div>
                )}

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

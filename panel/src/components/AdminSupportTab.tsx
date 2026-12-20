"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  Languages,
  Loader2,
  Mail,
  MessageSquare,
  Paperclip,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  Tv,
  Wand2,
  X,
} from "lucide-react";
import {
  MessageAttachmentsView,
  PendingAttachmentsStrip,
} from "@/components/MessageAttachments";
import { playOrderNotificationChime } from "@/components/AdminVipOrdersAlert";
import { formatDateFr } from "@/components/StatusBadge";
import {
  ALLOWED_ATTACHMENT_ACCEPT,
  parseMessageAttachments,
  type MessageAttachment,
} from "@/lib/support-attachments";

interface TicketPresence {
  vip_last_login_at: string | null;
  vip_login_count: number;
  app_last_seen_at: string | null;
  device_status: string | null;
  playlists_count: number;
}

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
  unread_by_user?: boolean;
  created_at: string;
  updated_at: string;
  presence?: TicketPresence | null;
}

function getPresenceInfo(iso: string | null | undefined): {
  state: "online" | "recent" | "offline" | "none";
  label: string;
} {
  if (!iso) return { state: "none", label: "Jamais vu" };
  const diffMs = Date.now() - Date.parse(iso);
  if (!Number.isFinite(diffMs) || diffMs < 0) return { state: "online", label: "En ligne" };
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 5) return { state: "online", label: "En ligne" };
  if (diffMin < 60) return { state: "recent", label: `il y a ${diffMin} min` };
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return { state: "offline", label: `il y a ${diffH} h` };
  const diffD = Math.floor(diffH / 24);
  return { state: "offline", label: `il y a ${diffD} j` };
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
  initialTicketId,
  onInitialTicketHandled,
}: {
  onUnreadChange?: (count: number) => void;
  initialTicketId?: string | null;
  onInitialTicketHandled?: () => void;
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
  const [pendingAttachments, setPendingAttachments] = useState<MessageAttachment[]>([]);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [confirmDeleteMsgId, setConfirmDeleteMsgId] = useState<string | null>(null);
  const [deletingMsgId, setDeletingMsgId] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const threadRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // AI Copilot state
  const [aiBusy, setAiBusy] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [showTranslations, setShowTranslations] = useState(true);
  const [translatedSubject, setTranslatedSubject] = useState<string | null>(null);
  const [translatedMsgs, setTranslatedMsgs] = useState<Record<string, string>>({});
  const [aiInstruction, setAiInstruction] = useState("");
  const [aiDetectedLang, setAiDetectedLang] = useState<string | null>(null);
  const [aiSummaryFr, setAiSummaryFr] = useState<string | null>(null);
  const [aiReplyFr, setAiReplyFr] = useState<string | null>(null);
  const [autoTranslateLang, setAutoTranslateLang] = useState<string>("");
  const [draftAlreadyTranslated, setDraftAlreadyTranslated] = useState(false);
  const [reconnectNotice, setReconnectNotice] = useState<string | null>(null);
  const [mobileThreadOpen, setMobileThreadOpen] = useState(false);
  const knownOnlineRef = useRef<Set<string>>(new Set());
  const selectedRef = useRef<TicketSummary | null>(null);
  selectedRef.current = selected;

  const loadTickets = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoading(true);
        setErr("");
      }
      try {
        const res = await fetch(`/api/admin/tickets?status=${filter}`, { cache: "no-store" });
        const data = await res.json();
        if (res.ok) {
          const list: TicketSummary[] = data.tickets || [];
          setTickets(list);
          onUnreadChange?.(data.unread_count ?? 0);

          // Check if any previously offline client just came back online on VIP
          const curSel = selectedRef.current;
          const nextOnline = new Set<string>();
          for (const item of list) {
            const vipState = getPresenceInfo(item.presence?.vip_last_login_at).state;
            if (vipState === "online") {
              nextOnline.add(item.id);
              if (
                silent &&
                !knownOnlineRef.current.has(item.id) &&
                curSel &&
                curSel.id === item.id
              ) {
                playOrderNotificationChime();
                setReconnectNotice(
                  `${item.mac_address || item.ticket_code} vient de se reconnecter sur l'espace VIP !`
                );
                window.setTimeout(() => setReconnectNotice(null), 10_000);
              }
            }
          }
          knownOnlineRef.current = nextOnline;

          // Keep the currently selected ticket's presence & read receipt synced live
          if (curSel) {
            const fresh = list.find((x) => x.id === curSel.id);
            if (fresh) {
              setSelected((prev) =>
                prev && prev.id === fresh.id
                  ? {
                      ...prev,
                      unread_by_user: fresh.unread_by_user,
                      presence: fresh.presence ?? prev.presence,
                    }
                  : prev
              );
              // Also silently sync messages if the ticket updated while open
              if (silent && (fresh.unread_by_admin || fresh.updated_at !== curSel.updated_at)) {
                fetch(`/api/admin/tickets/${fresh.id}`, { cache: "no-store" })
                  .then((r) => (r.ok ? r.json() : null))
                  .then((threadData) => {
                    if (
                      threadData?.messages &&
                      selectedRef.current?.id === fresh.id
                    ) {
                      setMessages(threadData.messages);
                      setSelected((prev) =>
                        prev && prev.id === fresh.id
                          ? { ...prev, updated_at: fresh.updated_at, unread_by_admin: false }
                          : prev
                      );
                    }
                  })
                  .catch(() => {});
              }
            }
          }
        } else if (!silent) {
          setErr(data.error || "Impossible de charger les tickets.");
        }
      } catch {
        if (!silent) setErr("Erreur réseau.");
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [filter, onUnreadChange]
  );

  useEffect(() => {
    void loadTickets(false);
  }, [filter]);

  // Live 15s polling for VIP presence LEDs & read receipts
  useEffect(() => {
    const id = window.setInterval(() => {
      void loadTickets(true);
    }, 15_000);
    return () => window.clearInterval(id);
  }, [loadTickets]);

  useEffect(() => {
    if (!initialTicketId || tickets.length === 0) return;
    const match = tickets.find((t) => t.id === initialTicketId);
    if (match) {
      void openTicket(match);
      onInitialTicketHandled?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTicketId, tickets]);

  async function openTicket(t: TicketSummary) {
    selectedRef.current = t;
    setSelected(t);
    setMessages([]);
    setMobileThreadOpen(true);
    setLoadingThread(true);
    setErr("");
    setReply("");
    setTranslatedSubject(null);
    setTranslatedMsgs({});
    setAiInstruction("");
    setAiDetectedLang(null);
    setAiSummaryFr(null);
    setAiReplyFr(null);
    setShowTranslations(true);
    try {
      const res = await fetch(`/api/admin/tickets/${t.id}`, { cache: "no-store" });
      const data = await res.json();
      if (res.ok) {
        if (selectedRef.current?.id === t.id) {
          setSelected((prev) => ({
            ...data.ticket,
            presence: prev?.id === t.id ? (prev.presence ?? t.presence) : t.presence,
          }));
          setMessages(data.messages || []);
        }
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

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!selected || files.length === 0) return;
    setUploadingFile(true);
    setErr("");
    try {
      for (const file of files.slice(0, 5)) {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch(`/api/admin/tickets/${selected.id}/attachments`, {
          method: "POST",
          body: fd,
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.attachment) {
          setErr(data.error || "Impossible d'envoyer le fichier.");
          break;
        }
        setPendingAttachments((prev) => [...prev, data.attachment as MessageAttachment]);
      }
    } catch {
      setErr("Erreur réseau pendant l'envoi du fichier.");
    } finally {
      setUploadingFile(false);
    }
  }

  async function deleteMessage(msgId: string) {
    if (!selected) return;
    setDeletingMsgId(msgId);
    setErr("");
    try {
      const res = await fetch(`/api/admin/tickets/${selected.id}/messages/${msgId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setMessages((prev) => prev.filter((m) => m.id !== msgId));
        setConfirmDeleteMsgId(null);
      } else {
        const data = await res.json().catch(() => ({}));
        setErr(data.error || "Impossible de supprimer ce message.");
      }
    } finally {
      setDeletingMsgId(null);
    }
  }

  async function sendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!selected || (!reply.trim() && pendingAttachments.length === 0)) return;
    setSending(true);
    setErr("");
    try {
      let bodyToSend = reply.trim();
      if (
        bodyToSend &&
        autoTranslateLang &&
        !draftAlreadyTranslated &&
        ["en", "es", "pt", "ar", "ja", "zh", "ru"].includes(autoTranslateLang)
      ) {
        const trRes = await fetch("/api/admin/ai", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "translate",
            text: bodyToSend,
            target_lang: autoTranslateLang,
          }),
        });
        const trData = await trRes.json().catch(() => ({}));
        if (trRes.ok && trData.translated) {
          bodyToSend = String(trData.translated).trim();
        }
      }

      const res = await fetch(`/api/admin/tickets/${selected.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          body: bodyToSend,
          status: "in_progress",
          attachments: pendingAttachments,
        }),
      });
      const data = await res.json();
      if (res.ok && data.message) {
        setMessages((prev) => [...prev, data.message]);
        setSelected((prev) =>
          prev ? { ...prev, status: data.status, unread_by_user: true } : prev
        );
        setTickets((prev) =>
          prev.map((x) =>
            x.id === selected.id
              ? { ...x, status: data.status, unread_by_user: true, updated_at: new Date().toISOString() }
              : x
          )
        );
        setReply("");
        setPendingAttachments([]);
        setAiInstruction("");
        setAiReplyFr(null);
        setDraftAlreadyTranslated(false);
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
        setMobileThreadOpen(false);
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

  async function handleTranslateTicket() {
    if (!selected || translating) return;
    const clientMsgs = messages.filter((m) => m.sender === "user");
    const toTranslate = (clientMsgs.length > 0 ? clientMsgs : messages).filter((m) => {
      const clean = parseMessageAttachments(m.body).text;
      return clean.length > 0 && !translatedMsgs[m.id];
    });
    if (toTranslate.length === 0 && (Object.keys(translatedMsgs).length > 0 || translatedSubject)) {
      setShowTranslations((v) => !v);
      return;
    }
    setTranslating(true);
    setErr("");
    try {
      const results = await Promise.all([
        !translatedSubject
          ? fetch("/api/admin/ai", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "translate", text: selected.subject, target_lang: "fr" }),
            }).then((r) => r.json())
          : Promise.resolve(null),
        ...toTranslate.map((m) =>
          fetch("/api/admin/ai", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "translate",
              text: parseMessageAttachments(m.body).text,
              target_lang: "fr",
            }),
          })
            .then((r) => r.json())
            .then((d) => ({ id: m.id, ...d }))
        ),
      ]);

      const subjRes = results[0];
      if (subjRes?.translated) setTranslatedSubject(subjRes.translated);
      const map: Record<string, string> = { ...translatedMsgs };
      let lastLang: string | null = null;
      for (const item of results.slice(1)) {
        if (item?.translated) map[item.id] = item.translated;
        if (item?.detected_lang && item.detected_lang !== "unknown") {
          lastLang = item.detected_lang;
        }
      }
      setTranslatedMsgs(map);
      if (lastLang) {
        setAiDetectedLang(lastLang);
        if (["en", "es", "pt", "ar", "ja", "zh", "ru"].includes(lastLang)) {
          setAutoTranslateLang(lastLang);
        }
      }
      setShowTranslations(true);
    } catch {
      setErr("Impossible de traduire ce ticket pour le moment.");
    } finally {
      setTranslating(false);
    }
  }

  async function handleAiDraft(customInstruction?: string) {
    if (!selected || aiBusy || messages.length === 0) return;
    setAiBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/admin/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "draft_reply",
          channel: "ticket",
          subject: selected.subject,
          mac_address: selected.mac_address,
          client_email: selected.email,
          instruction: (customInstruction ?? aiInstruction).trim(),
          conversation: messages.map((m) => ({
            sender: m.sender === "admin" ? "admin" : "client",
            text: m.body,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Erreur lors de la génération IA.");
        return;
      }
      if (data.reply) setReply(data.reply);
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
    targetLang: "auto" | "fr" | "en" | "es" | "pt" | "ar" | "ja" | "zh" | "ru" = "auto"
  ) {
    if (!selected || aiBusy) return;
    if (!reply.trim()) {
      await handleAiDraft(instructionText);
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
          draft: reply.trim(),
          instruction: instructionText.trim() || "Améliore la formulation : clair, poli et concis.",
          target_lang: targetLang,
          context_subject: selected.subject,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Erreur lors de la reformulation IA.");
        return;
      }
      if (data.reply) setReply(data.reply);
      if (data.detected_lang) setAiDetectedLang(data.detected_lang);
      setAiReplyFr(data.reply_fr || null);
    } catch {
      setErr("Erreur réseau IA.");
    } finally {
      setAiBusy(false);
    }
  }

  return (
    <section data-no-i18n className="grid min-w-0 max-w-full gap-4 overflow-x-hidden sm:gap-6 lg:grid-cols-12">
      {/* Left list */}
      <div
        className={`glass-card min-w-0 max-w-full flex-col overflow-hidden rounded-3xl p-4 sm:p-5 lg:col-span-5 ${
          mobileThreadOpen && selected ? "hidden lg:flex" : "flex"
        }`}
      >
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
            onClick={() => loadTickets(false)}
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
                  className={`w-full min-w-0 max-w-full overflow-hidden rounded-2xl border p-3.5 text-left transition ${
                    isSel
                      ? "border-[#7dede5]/50 bg-[#7dede5]/10"
                      : "border-white/8 bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.06]"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5 sm:gap-2">
                      {t.unread_by_admin && (
                        <span className="h-2 w-2 shrink-0 rounded-full bg-[#7dede5]" title="Non lu" />
                      )}
                      <span className="mac-mono text-xs font-bold text-[#7dede5]">
                        {t.ticket_code}
                      </span>
                      <span className="rounded-md bg-white/8 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[#c5d9e8]">
                        {CAT_LABELS[t.category] || t.category}
                      </span>
                    </div>
                    <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold ${sm.cls}`}>
                      {sm.label}
                    </span>
                  </div>
                  <div className="mt-1.5 truncate text-sm font-bold text-white">{t.subject}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#8e9bb5]">
                    <span className="break-all">{t.email}</span>
                    {t.mac_address && <span className="mac-mono text-[#c8f4ff]">{t.mac_address}</span>}
                    <span className="uppercase">{t.platform}</span>
                  </div>
                  {t.presence && (() => {
                    const vipP = getPresenceInfo(t.presence.vip_last_login_at);
                    return (
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px]">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-medium ${
                            vipP.state === "online"
                              ? "bg-emerald-500/15 text-emerald-300"
                              : vipP.state === "recent"
                                ? "bg-amber-400/12 text-amber-200"
                                : "bg-white/[0.05] text-[#8e9bb5]"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              vipP.state === "online"
                                ? "animate-pulse bg-emerald-400"
                                : vipP.state === "recent"
                                  ? "bg-amber-300"
                                  : "bg-[#6e7e99]"
                            }`}
                          />
                          VIP : {vipP.label}
                        </span>
                        {t.presence.playlists_count > 0 && (
                          <span className="text-[#6e7e99]">
                            {t.presence.playlists_count} playlist{t.presence.playlists_count > 1 ? "s" : ""}
                          </span>
                        )}
                      </div>
                    );
                  })()}
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right conversation */}
      <div
        className={`glass-card min-w-0 max-w-full flex-col overflow-hidden rounded-3xl p-4 sm:p-5 lg:col-span-7 lg:min-h-[640px] ${
          mobileThreadOpen && selected ? "flex min-h-[70vh]" : "hidden lg:flex"
        }`}
      >
        {!selected ? (
          <div className="flex flex-1 flex-col items-center justify-center text-center text-sm text-[#8e9bb5]">
            <MessageSquare className="mb-3 h-10 w-10 text-[#40baff]/50" />
            Sélectionnez un ticket à gauche pour lire et répondre au client.
          </div>
        ) : (
          <>
            {/* Mobile back bar */}
            <div className="mb-3 flex items-center justify-between gap-2 border-b border-white/10 pb-2.5 lg:hidden">
              <button
                type="button"
                onClick={() => setMobileThreadOpen(false)}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.06] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/[0.12]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Retour aux tickets
              </button>
              <span className="mac-mono rounded-lg bg-[#7dede5]/15 px-2 py-0.5 text-[11px] font-bold text-[#7dede5]">
                {selected.ticket_code}
              </span>
            </div>

            <div className="flex min-w-0 flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="mac-mono hidden rounded-lg bg-[#7dede5]/15 px-2 py-0.5 text-xs font-bold text-[#7dede5] lg:inline-block">
                    {selected.ticket_code}
                  </span>
                  <h3 className="break-words text-base font-bold text-white">{selected.subject}</h3>
                </div>
                {showTranslations && translatedSubject && translatedSubject !== selected.subject && (
                  <div className="mt-1 break-words text-xs italic text-[#7dede5]">
                    FR : {translatedSubject}
                  </div>
                )}
                {aiSummaryFr && (
                  <div className="mt-1 inline-flex max-w-full items-start gap-1.5 rounded-lg border border-[#7dede5]/25 bg-[#7dede5]/8 px-2.5 py-1 text-[11px] text-[#c8f4ff]">
                    <Sparkles className="mt-0.5 h-3 w-3 shrink-0 text-[#7dede5]" />
                    <span className="break-words">{aiSummaryFr}</span>
                  </div>
                )}
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#8e9bb5]">
                  <span className="inline-flex min-w-0 items-center gap-1 break-all">
                    <Mail className="h-3.5 w-3.5 shrink-0" /> {selected.email}
                  </span>
                  {selected.mac_address && (
                    <span className="mac-mono inline-flex items-center gap-1 text-[#c8f4ff]">
                      <Tv className="h-3.5 w-3.5 shrink-0" /> {selected.mac_address}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 shrink-0" /> {formatDateFr(selected.created_at)}
                  </span>
                </div>
                {selected.presence && (() => {
                  const vipP = getPresenceInfo(selected.presence.vip_last_login_at);
                  const appP = getPresenceInfo(selected.presence.app_last_seen_at);
                  return (
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-semibold ${
                          vipP.state === "online"
                            ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-200"
                            : vipP.state === "recent"
                              ? "border-amber-400/30 bg-amber-400/12 text-amber-200"
                              : "border-white/10 bg-white/[0.04] text-[#9fb2c9]"
                        }`}
                      >
                        <span
                          className={`h-2 w-2 rounded-full ${
                            vipP.state === "online"
                              ? "animate-pulse bg-emerald-400 shadow-[0_0_8px_#34d399]"
                              : vipP.state === "recent"
                                ? "bg-amber-300"
                                : "bg-[#6e7e99]"
                          }`}
                        />
                        {vipP.state === "online"
                          ? "VIP en ligne"
                          : vipP.state === "none"
                            ? "VIP : jamais connecté"
                            : `VIP vu ${vipP.label}`}
                      </span>
                      {selected.presence.app_last_seen_at && (
                        <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[#9fb2c9]">
                          <Tv className="h-3 w-3 text-[#7dede5]" />
                          App : {appP.label}
                        </span>
                      )}
                      {selected.presence.playlists_count > 0 && (
                        <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[#c8f4ff]">
                          {selected.presence.playlists_count} playlist{selected.presence.playlists_count > 1 ? "s" : ""}
                        </span>
                      )}
                    </div>
                  );
                })()}
                {reconnectNotice && (
                  <div className="mt-2 inline-flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                    <span>{reconnectNotice}</span>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={translating || messages.length === 0}
                  onClick={handleTranslateTicket}
                  title="Traduire les messages du client en français"
                  className="inline-flex items-center gap-1 rounded-full border border-[#7dede5]/35 bg-[#7dede5]/10 px-2.5 py-1 text-[11px] font-semibold text-[#c8f4ff] transition hover:bg-[#7dede5]/20 disabled:opacity-50"
                >
                  {translating ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : (
                    <Languages className="h-3 w-3" />
                  )}
                  {translating
                    ? "Traduction…"
                    : Object.keys(translatedMsgs).length > 0
                      ? showTranslations
                        ? "Masquer FR"
                        : "Voir FR"
                      : "Traduire FR"}
                </button>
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

            <div
              key={selected.id}
              ref={threadRef}
              className="min-w-0 flex-1 space-y-3 overflow-x-hidden overflow-y-auto py-4 pr-1"
            >
              {loadingThread ? (
                <div className="py-12 text-center text-xs text-[#8e9bb5]">Chargement…</div>
              ) : (
                messages.map((m, idx) => {
                  const parsed = parseMessageAttachments(m.body);
                  const isAdmin = m.sender === "admin";
                  const isConfirming = confirmDeleteMsgId === m.id;
                  const lastAdminIdx = messages.reduce(
                    (acc, item, i) => (item.sender === "admin" ? i : acc),
                    -1
                  );
                  const showReceipt = isAdmin && idx === lastAdminIdx;
                  const seenByClient = selected.unread_by_user === false;
                  return (
                    <div
                      key={m.id}
                      className={`group flex min-w-0 max-w-full flex-col ${isAdmin ? "items-end" : "items-start"}`}
                    >
                      <div className="mb-1 flex min-w-0 max-w-full flex-wrap items-center gap-2">
                        <span className="break-all text-[10px] font-semibold uppercase tracking-wider text-[#8e9bb5]">
                          {isAdmin ? "Vous (Support ApazPlayer)" : selected.email}
                        </span>
                        {isConfirming ? (
                          <span className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={deletingMsgId === m.id}
                              onClick={() => deleteMessage(m.id)}
                              className="rounded-md bg-rose-500/25 px-1.5 py-0.5 text-[10px] font-bold text-rose-200 hover:bg-rose-500/40"
                            >
                              {deletingMsgId === m.id ? "…" : "Supprimer"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteMsgId(null)}
                              className="rounded-md p-0.5 text-[#8e9bb5] hover:text-white"
                              aria-label="Annuler"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteMsgId(m.id)}
                            title="Supprimer ce message"
                            className="rounded-md p-0.5 text-[#6e7e99] opacity-70 transition hover:bg-rose-500/15 hover:text-rose-300 sm:opacity-0 sm:group-hover:opacity-100"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                      <div
                        className={`min-w-0 max-w-[92%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed [overflow-wrap:anywhere] sm:max-w-[85%] sm:px-4 ${
                          isAdmin
                            ? "bg-gradient-to-r from-[#40baff] to-[#4870f4] font-medium text-[#02101f]"
                            : "border border-white/10 bg-white/[0.06] text-[#e6f1fb]"
                        }`}
                      >
                        {parsed.text}
                        <MessageAttachmentsView
                          attachments={parsed.attachments}
                          lightBubble={isAdmin}
                        />
                      </div>
                      {showReceipt && (
                        <span
                          className={`mt-1 inline-flex items-center gap-1 text-[10px] font-medium ${
                            seenByClient ? "text-[#7dede5]" : "text-[#6e7e99]"
                          }`}
                        >
                          {seenByClient ? (
                            <>
                              <CheckCheck className="h-3 w-3" /> Vu par le client
                            </>
                          ) : (
                            <>
                              <Check className="h-3 w-3" /> Envoyé
                            </>
                          )}
                        </span>
                      )}
                      {showTranslations && translatedMsgs[m.id] && (
                        <div className="mt-1 max-w-[85%] whitespace-pre-wrap break-words rounded-xl border border-[#7dede5]/25 bg-[#7dede5]/[0.07] px-3.5 py-2 text-[11px] leading-relaxed text-[#c8f4ff]">
                          <span className="mr-1.5 font-bold uppercase tracking-wider text-[#7dede5]">
                            FR :
                          </span>
                          {translatedMsgs[m.id]}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* AI Copilot bar */}
            <div className="space-y-2 border-t border-white/10 pt-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={aiBusy || messages.length === 0}
                  onClick={() => handleAiDraft()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#7dede5]/40 bg-[#7dede5]/12 px-3 py-1.5 text-[11px] font-bold text-[#c8f4ff] transition hover:bg-[#7dede5]/22 disabled:opacity-50"
                >
                  {aiBusy ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5 text-[#7dede5]" />
                  )}
                  {aiBusy ? "Rédaction IA…" : "Proposer une réponse IA"}
                </button>

                {reply.trim() && (
                  <>
                    <button
                      type="button"
                      disabled={aiBusy}
                      onClick={() => handleAiRewrite("Rends cette réponse plus courte et directe.")}
                      className="rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px] font-medium text-[#c5d9e8] transition hover:bg-white/10 disabled:opacity-50"
                    >
                      Plus court
                    </button>
                    <button
                      type="button"
                      disabled={aiBusy}
                      onClick={() => handleAiRewrite("Reformule de manière plus professionnelle et chaleureuse.")}
                      className="rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px] font-medium text-[#c5d9e8] transition hover:bg-white/10 disabled:opacity-50"
                    >
                      Plus pro
                    </button>
                    {aiDetectedLang &&
                      ["en", "es", "pt", "ar", "ja", "zh", "ru"].includes(aiDetectedLang) && (
                        <button
                          type="button"
                          disabled={aiBusy}
                          onClick={() =>
                            handleAiRewrite(
                              "Traduis fidèlement ma réponse dans la langue du client avec un ton support naturel.",
                              aiDetectedLang as "en" | "es" | "pt" | "ar" | "ja" | "zh" | "ru"
                            )
                          }
                          className="rounded-xl border border-amber-400/35 bg-amber-400/12 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200 transition hover:bg-amber-400/20 disabled:opacity-50"
                        >
                          Traduire → {aiDetectedLang.toUpperCase()}
                        </button>
                      )}
                  </>
                )}
              </div>

              <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center">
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
                  placeholder="Consigne IA (ex: dis-lui que sa ligne est activée…)"
                  className="input-apaz w-full min-w-0 rounded-xl px-3 py-1.5 text-xs text-white placeholder:text-[#8e9bb5]/75 sm:flex-1 sm:text-[11px]"
                />
                <button
                  type="button"
                  disabled={aiBusy || (!aiInstruction.trim() && !reply.trim())}
                  onClick={() => handleAiRewrite(aiInstruction)}
                  className="inline-flex shrink-0 items-center justify-center gap-1 rounded-xl border border-white/15 bg-white/8 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-white/15 disabled:opacity-40"
                >
                  <Wand2 className="h-3 w-3 text-[#7dede5]" />
                  Reformuler
                </button>
              </div>
            </div>

            <form onSubmit={sendReply} className="mt-2 min-w-0 space-y-2">
              <PendingAttachmentsStrip
                attachments={pendingAttachments}
                onRemove={(id) =>
                  setPendingAttachments((prev) => prev.filter((a) => a.id !== id))
                }
              />
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <label className="inline-flex max-w-full flex-wrap items-center gap-1.5 text-[#8e9bb5]">
                  <Languages className="h-3.5 w-3.5 shrink-0 text-[#7dede5]" />
                  <span>Auto-traduire à l&apos;envoi :</span>
                  <select
                    value={autoTranslateLang}
                    onChange={(e) => {
                      setAutoTranslateLang(e.target.value);
                      setDraftAlreadyTranslated(false);
                    }}
                    className="max-w-full rounded-lg border border-white/12 bg-[#070d1a] px-2 py-1 text-[11px] font-medium text-white outline-none focus:border-[#7dede5]/50"
                  >
                    <option value="">Désactivé (tel quel)</option>
                    <option value="en">Anglais (EN)</option>
                    <option value="es">Espagnol (ES)</option>
                    <option value="pt">Portugais (PT)</option>
                    <option value="ar">Arabe (AR)</option>
                    <option value="ja">Japonais (JA)</option>
                  </select>
                </label>
                {autoTranslateLang && (
                  <span className="rounded-full bg-[#7dede5]/12 px-2 py-0.5 text-[10px] font-medium text-[#7dede5]">
                    FR → {autoTranslateLang.toUpperCase()}
                  </span>
                )}
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept={ALLOWED_ATTACHMENT_ACCEPT}
                  onChange={handleFileSelect}
                  className="hidden"
                />
                <textarea
                  rows={3}
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      if (!sending && (reply.trim() || pendingAttachments.length > 0)) {
                        e.currentTarget.form?.requestSubmit();
                      }
                    }
                  }}
                  placeholder="Écrivez votre réponse…"
                  className="input-apaz order-1 max-h-48 min-h-[68px] w-full min-w-0 resize-y rounded-xl px-3.5 py-2.5 text-sm leading-relaxed sm:order-2 sm:flex-1 sm:text-xs"
                />
                <div className="order-2 flex items-center justify-between gap-2 sm:contents">
                  <button
                    type="button"
                    disabled={uploadingFile || pendingAttachments.length >= 5}
                    onClick={() => fileInputRef.current?.click()}
                    title="Joindre un fichier (image, PDF, TXT, M3U, ZIP — max 10 Mo)"
                    aria-label="Joindre un fichier"
                    className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.05] px-3 text-xs font-medium text-[#c5d9e8] transition hover:border-white/25 hover:bg-white/[0.1] hover:text-white disabled:opacity-40 sm:order-1 sm:w-10 sm:px-0"
                  >
                    {uploadingFile ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Paperclip className="h-4 w-4" />
                    )}
                    <span className="sm:hidden">Joindre</span>
                  </button>
                  <button
                    type="submit"
                    disabled={sending || uploadingFile || (!reply.trim() && pendingAttachments.length === 0)}
                    className="btn-apaz inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs disabled:opacity-40 sm:order-3"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {sending ? "Envoi…" : "Répondre"}
                  </button>
                </div>
              </div>
              {aiReplyFr && (
                <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/[0.07] px-3 py-2 text-[11px] leading-relaxed text-emerald-100">
                  <span className="font-bold text-emerald-300">
                    Aperçu FR du brouillon ({(aiDetectedLang || "").toUpperCase()}) :
                  </span>{" "}
                  {aiReplyFr}
                </div>
              )}
            </form>
          </>
        )}
      </div>
    </section>
  );
}

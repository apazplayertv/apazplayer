"use client";

import { useState } from "react";
import { Bot, CornerDownLeft, Loader2, Lock, Send, Sparkles, X } from "lucide-react";

export interface CoachPresencePayload {
  vip_state?: string;
  vip_label?: string;
  app_state?: string;
  app_label?: string;
  playlists_count?: number;
  device_status?: string | null;
}

export interface CoachMessagePayload {
  sender: "client" | "admin";
  text: string;
}

interface CoachEntry {
  id: string;
  role: "admin" | "assistant";
  text: string;
  temperature?: "hot" | "warm" | "cold" | "support";
  recommendation?: string;
  suggestedReply?: string;
  suggestedReplyLang?: string;
  suggestedReplyFr?: string;
}

interface AdminAiCopilotPanelProps {
  ticketId: string;
  subject: string;
  macAddress: string | null;
  platform: string;
  clientEmail: string | null;
  presence?: CoachPresencePayload;
  conversation: CoachMessagePayload[];
  onClose: () => void;
  onInsertReply: (payload: { reply: string; lang: string; replyFr: string }) => void;
}

const TEMP_META: Record<
  NonNullable<CoachEntry["temperature"]>,
  { label: string; className: string }
> = {
  hot: {
    label: "Chaud",
    className: "border-emerald-400/40 bg-emerald-400/15 text-emerald-200",
  },
  warm: {
    label: "Tiède",
    className: "border-amber-400/40 bg-amber-400/15 text-amber-200",
  },
  cold: {
    label: "Froid",
    className: "border-slate-400/35 bg-slate-400/12 text-slate-200",
  },
  support: {
    label: "Support",
    className: "border-sky-400/40 bg-sky-400/15 text-sky-200",
  },
};

const QUICK_PROMPTS = [
  "Que faire avec ce client ?",
  "Je lui mets un 48h ou le 1 mois ?",
  "Pourquoi il bloque ?",
  "Réponse courte & ferme",
];

// In-memory per-ticket coaching chat so switching tickets preserves each thread's private advice.
const THREAD_CACHE = new Map<string, CoachEntry[]>();

export function AdminAiCopilotPanel({
  ticketId,
  subject,
  macAddress,
  platform,
  clientEmail,
  presence,
  conversation,
  onClose,
  onInsertReply,
}: AdminAiCopilotPanelProps) {
  const [entries, setEntries] = useState<CoachEntry[]>(() => THREAD_CACHE.get(ticketId) ?? []);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function updateEntries(next: CoachEntry[]) {
    THREAD_CACHE.set(ticketId, next);
    setEntries(next);
  }

  async function askCopilot(customQuestion?: string) {
    const q = (customQuestion ?? question).trim();
    if (busy || conversation.length === 0) return;
    setBusy(true);
    setError("");

    const displayQuestion = q || "Fais-moi un diagnostic rapide et dis-moi ce que je dois faire.";
    const nextWithUser: CoachEntry[] = [
      ...entries,
      {
        id: `u-${Date.now()}`,
        role: "admin",
        text: displayQuestion,
      },
    ];
    updateEntries(nextWithUser);
    if (!customQuestion) setQuestion("");

    try {
      const coachHistory = entries.slice(-8).map((e) => ({
        role: e.role,
        text: e.role === "assistant" && e.recommendation
          ? `${e.text} | Recommandation: ${e.recommendation}`
          : e.text,
      }));

      const res = await fetch("/api/admin/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "coach",
          subject,
          mac_address: macAddress,
          platform,
          client_email: clientEmail,
          presence,
          conversation: conversation.slice(-25),
          question: q,
          coach_history: coachHistory,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Erreur Copilote IA.");
        return;
      }

      const aiEntry: CoachEntry = {
        id: `a-${Date.now()}`,
        role: "assistant",
        text: String(data.analysis_fr || "").trim() || "Analyse indisponible.",
        temperature: data.temperature,
        recommendation: String(data.recommendation_fr || "").trim() || undefined,
        suggestedReply: String(data.suggested_reply || "").trim() || undefined,
        suggestedReplyLang: String(data.suggested_reply_lang || "").trim() || undefined,
        suggestedReplyFr: String(data.suggested_reply_fr || "").trim() || undefined,
      };
      updateEntries([...nextWithUser, aiEntry]);
    } catch {
      setError("Erreur réseau Copilote IA.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-2xl border border-violet-400/30 bg-[#121629]/95 p-3 shadow-[0_12px_36px_rgba(0,0,0,0.45)] backdrop-blur-md">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-violet-400/40 bg-violet-500/20 text-violet-200">
            <Bot className="h-3.5 w-3.5" />
          </span>
          <span className="truncate text-xs font-bold text-violet-100">Copilote IA</span>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-medium text-[#b7c4e0]">
            <Lock className="h-2.5 w-2.5" />
            Privé · invisible du client
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          title="Fermer le copilote"
          className="rounded-lg p-1 text-[#9fb0cc] transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Quick prompts */}
      <div className="mb-2 flex flex-wrap gap-1.5">
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={busy || conversation.length === 0}
            onClick={() => askCopilot(prompt)}
            className="rounded-lg border border-violet-300/20 bg-violet-400/10 px-2.5 py-1 text-[10.5px] font-medium text-violet-100 transition hover:bg-violet-400/20 disabled:opacity-50"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Messages */}
      {entries.length > 0 && (
        <div className="mb-2 max-h-60 space-y-2 overflow-y-auto pr-1">
          {entries.map((entry) =>
            entry.role === "admin" ? (
              <div key={entry.id} className="flex justify-end">
                <div className="max-w-[85%] rounded-xl border border-white/10 bg-white/8 px-2.5 py-1.5 text-[11px] text-[#e6edf8]">
                  {entry.text}
                </div>
              </div>
            ) : (
              <div
                key={entry.id}
                className="space-y-1.5 rounded-xl border border-violet-400/20 bg-violet-500/8 p-2.5 text-[11.5px] leading-relaxed text-[#e8ecfb]"
              >
                <div className="flex items-center gap-1.5">
                  <Sparkles className="h-3 w-3 text-violet-300" />
                  <span className="text-[10px] font-bold uppercase tracking-wider text-violet-200">
                    Avis copilote
                  </span>
                  {entry.temperature && TEMP_META[entry.temperature] && (
                    <span
                      className={`rounded-full border px-1.5 py-0.5 text-[9.5px] font-semibold ${TEMP_META[entry.temperature].className}`}
                    >
                      {TEMP_META[entry.temperature].label}
                    </span>
                  )}
                </div>
                <p className="text-[#dce4f7]">{entry.text}</p>
                {entry.recommendation && (
                  <p className="rounded-lg border border-amber-400/25 bg-amber-400/10 px-2 py-1 text-[11px] font-medium text-amber-100">
                    ➜ {entry.recommendation}
                  </p>
                )}
                {entry.suggestedReply && (
                  <div className="space-y-1.5 rounded-lg border border-[#7dede5]/25 bg-[#0c1222]/80 p-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wide text-[#9ceee8]">
                        Réponse proposée ({(entry.suggestedReplyLang || "en").toUpperCase()})
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onInsertReply({
                            reply: entry.suggestedReply || "",
                            lang: entry.suggestedReplyLang || "en",
                            replyFr: entry.suggestedReplyFr || "",
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-md border border-[#7dede5]/40 bg-[#7dede5]/15 px-2 py-0.5 text-[10px] font-bold text-[#c8f4ff] transition hover:bg-[#7dede5]/25"
                      >
                        <CornerDownLeft className="h-2.5 w-2.5" />
                        Insérer
                      </button>
                    </div>
                    <p className="whitespace-pre-wrap text-[11px] text-white/90">
                      {entry.suggestedReply}
                    </p>
                    {entry.suggestedReplyFr && (
                      <p className="border-t border-white/10 pt-1 text-[10.5px] text-[#9cb0d4]">
                        FR : {entry.suggestedReplyFr}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )
          )}
        </div>
      )}

      {error && (
        <p className="mb-2 rounded-lg border border-rose-400/30 bg-rose-500/10 px-2.5 py-1 text-[11px] text-rose-200">
          {error}
        </p>
      )}

      {/* Ask input */}
      <div className="flex items-center gap-1.5">
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              askCopilot();
            }
          }}
          placeholder="Pose une question privée à ton copilote (ex: je lui mets un 48h ?)"
          className="input-apaz w-full min-w-0 flex-1 rounded-xl px-3 py-1.5 text-[11.5px] text-white placeholder:text-[#8e9bb5]/75"
        />
        <button
          type="button"
          disabled={busy || conversation.length === 0}
          onClick={() => askCopilot()}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-violet-400/45 bg-violet-500/25 px-3 py-1.5 text-[11px] font-bold text-violet-100 transition hover:bg-violet-500/35 disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3 w-3" />}
          {busy ? "Analyse…" : "Demander"}
        </button>
      </div>
    </div>
  );
}

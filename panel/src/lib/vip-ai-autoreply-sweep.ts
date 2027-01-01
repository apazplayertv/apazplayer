import type { SupabaseClient } from "@supabase/supabase-js";
import type { PanelLang } from "@/lib/i18n";
import { parseMessageAttachments } from "@/lib/support-attachments";
import {
  runSupportAi,
  type SupportAiHistoryItem,
} from "@/lib/support-ai-engine";
import { detectTextLang } from "@/lib/support-ai-lang";
import { sendAdminTelegramAlert } from "@/lib/telegram";
import { translateToFrenchIfNeeded } from "@/lib/telegram-translate";
import { findDeviceByMemberCode } from "@/lib/vip-device";
import {
  formatAiMessageBody,
  hasPendingAiEscalation,
  isThreadAiActive,
  stripAiMarkers,
} from "@/lib/vip-thread-ai";

const MIN_WAIT_MS = 90_000;
const LOOKBACK_MS = 6 * 60 * 60_000;
const MAX_TICKETS_PER_RUN = 6;

export interface VipAiSweepSummary {
  checked: number;
  replied: number;
  skipped: number;
  failed: number;
}

function extractMemberCodeFromSubject(subject: string): string | null {
  const match = String(subject || "").match(/\[Membre\s+(APZ-[A-Z2-9]{6})\]/i);
  return match ? match[1].toUpperCase() : null;
}

export async function processPendingVipAiAutoReplies(
  admin: SupabaseClient,
  options?: { executionId?: string }
): Promise<VipAiSweepSummary> {
  const summary: VipAiSweepSummary = {
    checked: 0,
    replied: 0,
    skipped: 0,
    failed: 0,
  };

  const nowMs = Date.now();
  const minUpdatedIso = new Date(nowMs - LOOKBACK_MS).toISOString();
  const maxUpdatedIso = new Date(nowMs - MIN_WAIT_MS).toISOString();

  const { data: tickets, error } = await admin
    .from("support_tickets")
    .select("id, ticket_code, mac_address, subject, email, updated_at")
    .like("ticket_code", "MEM-%")
    .in("status", ["open", "in_progress"])
    .gte("updated_at", minUpdatedIso)
    .lte("updated_at", maxUpdatedIso)
    .order("updated_at", { ascending: true })
    .limit(MAX_TICKETS_PER_RUN);

  if (error || !Array.isArray(tickets) || tickets.length === 0) {
    return summary;
  }

  for (const ticket of tickets) {
    summary.checked += 1;
    try {
      const { data: existingMsgs } = await admin
        .from("support_messages")
        .select("id, sender, body, created_at")
        .eq("ticket_id", ticket.id)
        .order("created_at", { ascending: true });

      const threadMsgs = (existingMsgs || []) as Array<{
        id: string;
        sender: "user" | "admin";
        body: string;
        created_at: string;
      }>;

      if (threadMsgs.length === 0) {
        summary.skipped += 1;
        continue;
      }

      const lastMsg = threadMsgs[threadMsgs.length - 1];
      if (lastMsg.sender !== "user") {
        summary.skipped += 1;
        continue;
      }

      const elapsedMs = Date.now() - Date.parse(lastMsg.created_at);
      if (!Number.isFinite(elapsedMs) || elapsedMs < MIN_WAIT_MS) {
        summary.skipped += 1;
        continue;
      }

      const lastParsed = parseMessageAttachments(lastMsg.body);
      const lastAiParsed = stripAiMarkers(lastParsed.text);
      if (lastAiParsed.isEscalatedNote) {
        summary.skipped += 1;
        continue;
      }

      const lastUserText = lastAiParsed.text.trim();
      if (!lastUserText) {
        summary.skipped += 1;
        continue;
      }

      if (!isThreadAiActive(ticket.subject, threadMsgs)) {
        summary.skipped += 1;
        continue;
      }

      if (hasPendingAiEscalation(threadMsgs)) {
        summary.skipped += 1;
        continue;
      }

      const memberCode = extractMemberCodeFromSubject(ticket.subject);
      const foundDevice = memberCode
        ? await findDeviceByMemberCode<{ id: string; mac_address: string }>(
            admin,
            memberCode,
            "id, mac_address"
          ).catch(() => null)
        : null;
      const fallbackLang: PanelLang = detectTextLang(lastUserText) || "en";
      const history: SupportAiHistoryItem[] = threadMsgs
        .slice(0, -1)
        .slice(-10)
        .map((m) => {
          const clean = stripAiMarkers(parseMessageAttachments(m.body).text).text;
          return {
            role: m.sender === "user" ? ("user" as const) : ("assistant" as const),
            content: clean.slice(0, 750),
          };
        })
        .filter((h) => h.content.length > 0);

      const syntheticReq = new Request(
        "https://panel.apazplayer.com/api/schedules/vip-bonus-followup",
        { method: "POST" }
      );

      const aiResult = await runSupportAi({
        request: syntheticReq,
        message: lastUserText.slice(0, 600),
        lang: fallbackLang,
        history,
        vipSession: memberCode
          ? {
              code: memberCode,
              deviceId: foundDevice?.id ?? null,
              macAddress: ticket.mac_address || foundDevice?.mac_address || null,
            }
          : null,
        threadSubject: ticket.subject,
      });

      // Race check: make sure neither human nor client-side auto-reply answered while LLM ran
      const { data: latestAfter } = await admin
        .from("support_messages")
        .select("id, sender")
        .eq("ticket_id", ticket.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!latestAfter || latestAfter.id !== lastMsg.id || latestAfter.sender !== "user") {
        summary.skipped += 1;
        continue;
      }

      const nowIso = new Date().toISOString();
      const { error: insertErr } = await admin.from("support_messages").insert({
        ticket_id: ticket.id,
        sender: "admin",
        body: formatAiMessageBody(aiResult.reply, aiResult.should_escalate),
      });

      if (insertErr) {
        summary.failed += 1;
        continue;
      }

      await admin
        .from("support_tickets")
        .update({
          status: "open",
          unread_by_admin: aiResult.should_escalate,
          unread_by_user: true,
          updated_at: nowIso,
        })
        .eq("id", ticket.id);

      const preview =
        lastUserText.length > 260 ? `${lastUserText.slice(0, 257)}...` : lastUserText;
      const tr = await translateToFrenchIfNeeded(lastUserText).catch(() => null);
      const msgLines =
        tr && !tr.isFrench && tr.frenchText
          ? [
              `🌐 Langue : ${tr.detectedLang.toUpperCase()} (traduit auto)`,
              `🇫🇷 ${tr.frenchText.length > 280 ? `${tr.frenchText.slice(0, 277)}...` : tr.frenchText}`,
              `Original : ${preview}`,
            ]
          : [preview];

      await sendAdminTelegramAlert({
        title: aiResult.should_escalate
          ? `🤖➡️🙋 RELAIS IA AUTO (serveur) · ${ticket.ticket_code}`
          : `🤖 RÉPONSE IA AUTO (serveur) · ${ticket.ticket_code}`,
        lines: [
          memberCode ? `Membre : ${memberCode}` : null,
          ticket.mac_address ? `MAC : ${ticket.mac_address}` : null,
          options?.executionId ? `Run : ${options.executionId}` : null,
          "",
          ...msgLines,
          "",
          `Réponse IA : ${aiResult.reply.length > 220 ? `${aiResult.reply.slice(0, 217)}...` : aiResult.reply}`,
          "↩️ Glisse sur ce message pour reprendre la main (traduit auto).",
        ],
        ctaLabel: "Ouvrir dans Admin",
        ctaUrl: "https://panel.apazplayer.com/admin",
        silent: false,
      }).catch((err) => {
        console.error("[vip-ai-sweep] telegram alert failed:", err);
      });

      summary.replied += 1;
    } catch (err) {
      console.error("[vip-ai-sweep] failed for ticket:", ticket.ticket_code, err);
      summary.failed += 1;
    }
  }

  return summary;
}

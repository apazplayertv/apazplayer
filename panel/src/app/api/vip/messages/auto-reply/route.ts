import { NextResponse } from "next/server";
import { normalizeLang, type PanelLang } from "@/lib/i18n";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";
import { parseMessageAttachments } from "@/lib/support-attachments";
import {
  runSupportAi,
  type SupportAiHistoryItem,
} from "@/lib/support-ai-engine";
import { sendAdminTelegramAlert } from "@/lib/telegram";
import { translateToFrenchIfNeeded } from "@/lib/telegram-translate";
import { getVipSession } from "@/lib/vip-auth";
import { findDeviceByMemberCode } from "@/lib/vip-device";
import {
  formatAiMessageBody,
  hasPendingAiEscalation,
  isThreadAiActive,
  stripAiMarkers,
} from "@/lib/vip-thread-ai";

export const runtime = "nodejs";

/** Minimum wait time before the AI takes over when human support has not replied yet. */
const GRACE_PERIOD_MS = 60_000;

async function resolveSessionMac(
  admin: ReturnType<typeof createSupabaseAdmin>,
  session: { code: string; macAddress: string | null }
): Promise<string | null> {
  if (session.macAddress) return session.macAddress;
  if (/^APZ-[A-Z2-9]{6}$/i.test(session.code)) {
    const found = await findDeviceByMemberCode<{ id: string; mac_address: string }>(
      admin,
      session.code,
      "id, mac_address"
    );
    if (found?.mac_address) return found.mac_address;
  }
  return null;
}

export async function POST(request: Request) {
  const session = await getVipSession();
  if (!session) {
    return NextResponse.json({ error: "Accès membre requis." }, { status: 401 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ ok: false, skipped: true, reason: "unconfigured" });
  }

  const ip = getClientIp(request);
  const rl = checkRateLimit(`vip:autoreply:${ip}`, 10, 10 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ ok: false, skipped: true, reason: "rate_limited" }, { status: 429 });
  }

  let body: { ticket_id?: string; lang?: string } = {};
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }

  const ticketId = String(body.ticket_id || "").trim();
  if (!/^[0-9a-f-]{36}$/i.test(ticketId)) {
    return NextResponse.json({ error: "ticket_id invalide." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const resolvedMac = await resolveSessionMac(admin, session);

  const { data: ticket } = await admin
    .from("support_tickets")
    .select("id, ticket_code, mac_address, subject, email")
    .eq("id", ticketId)
    .maybeSingle();

  const matchesMac =
    Boolean(resolvedMac) &&
    (ticket?.mac_address || "").toUpperCase() === (resolvedMac || "").toUpperCase();
  const matchesCodePrefix = Boolean(
    ticket?.subject?.toUpperCase().startsWith(`[MEMBRE ${session.code.toUpperCase()}]`)
  );

  if (!ticket || (!matchesMac && !matchesCodePrefix)) {
    return NextResponse.json({ error: "Conversation introuvable." }, { status: 404 });
  }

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
    return NextResponse.json({ ok: true, skipped: true, reason: "empty_thread" });
  }

  const lastMsg = threadMsgs[threadMsgs.length - 1];
  if (lastMsg.sender !== "user") {
    return NextResponse.json({ ok: true, skipped: true, reason: "already_answered" });
  }

  const lastParsed = parseMessageAttachments(lastMsg.body);
  const lastAiParsed = stripAiMarkers(lastParsed.text);
  if (lastAiParsed.isEscalatedNote) {
    return NextResponse.json({ ok: true, skipped: true, reason: "escalated_to_human" });
  }

  const lastUserText = lastAiParsed.text.trim();
  if (!lastUserText) {
    return NextResponse.json({ ok: true, skipped: true, reason: "empty_user_message" });
  }

  if (!isThreadAiActive(ticket.subject, threadMsgs)) {
    return NextResponse.json({ ok: true, skipped: true, reason: "human_owned_thread" });
  }

  if (hasPendingAiEscalation(threadMsgs)) {
    return NextResponse.json({ ok: true, skipped: true, reason: "already_escalated" });
  }

  const elapsedMs = Date.now() - Date.parse(lastMsg.created_at);
  if (!Number.isFinite(elapsedMs) || elapsedMs < GRACE_PERIOD_MS) {
    return NextResponse.json({
      ok: true,
      skipped: true,
      reason: "grace_period_active",
      retry_after_ms: Math.max(1000, GRACE_PERIOD_MS - (Number.isFinite(elapsedMs) ? elapsedMs : 0)),
    });
  }

  const reqLang: PanelLang = normalizeLang(body.lang || "fr");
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

  const aiResult = await runSupportAi({
    request,
    message: lastUserText.slice(0, 600),
    lang: reqLang,
    history,
    vipSession: session,
    threadSubject: ticket.subject,
  });

  // Fresh race check: ensure no admin or AI message was inserted while the LLM was running
  const { data: latestAfter } = await admin
    .from("support_messages")
    .select("id, sender")
    .eq("ticket_id", ticket.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!latestAfter || latestAfter.id !== lastMsg.id || latestAfter.sender !== "user") {
    return NextResponse.json({ ok: true, skipped: true, reason: "race_answered" });
  }

  const nowIso = new Date().toISOString();
  const { data: aiInserted, error: insertErr } = await admin
    .from("support_messages")
    .insert({
      ticket_id: ticket.id,
      sender: "admin",
      body: formatAiMessageBody(aiResult.reply, aiResult.should_escalate),
    })
    .select("id, sender, body, created_at")
    .single();

  if (insertErr || !aiInserted) {
    return NextResponse.json({ error: "Impossible d'enregistrer la réponse IA." }, { status: 500 });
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

  const preview = lastUserText.length > 260 ? `${lastUserText.slice(0, 257)}...` : lastUserText;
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
      ? `🤖➡️🙋 RELAIS IA AUTO (60s) · ${ticket.ticket_code}`
      : `🤖 RÉPONSE IA AUTO (60s) · ${ticket.ticket_code}`,
    lines: [
      `Membre : ${session.code}`,
      ticket.mac_address ? `MAC : ${ticket.mac_address}` : null,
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
    console.error("[vip/messages/auto-reply] telegram alert failed:", err);
  });

  return NextResponse.json({
    ok: true,
    ai_handled: true,
    should_escalate: aiResult.should_escalate,
    show_vip_pass_panel: aiResult.show_vip_pass_panel,
    ai_message: aiInserted,
  });
}

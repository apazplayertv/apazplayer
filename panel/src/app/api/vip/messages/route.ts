import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { hashSecret, normalizeMac } from "@/lib/crypto";
import { extractDeviceContact, saveDeviceContact } from "@/lib/device-contact";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";
import {
  deleteSupportAttachments,
  formatMessageWithAttachments,
  parseMessageAttachments,
  uploadSupportAttachment,
  validateAttachmentFile,
  type MessageAttachment,
} from "@/lib/support-attachments";
import { normalizeLang, type PanelLang } from "@/lib/i18n";
import { resolveEffectiveSupportStatus } from "@/lib/support-hours";
import { getSupportPresenceConfig } from "@/lib/support-presence";
import {
  resolveConversationLang,
  runSupportAi,
  type SupportAiHistoryItem,
} from "@/lib/support-ai-engine";
import { getVipSession } from "@/lib/vip-auth";
import { sendAdminTelegramAlert } from "@/lib/telegram";
import { translateToFrenchIfNeeded } from "@/lib/telegram-translate";
import { findDeviceByMemberCode } from "@/lib/vip-device";
import {
  formatAiMessageBody,
  formatEscalatedNoteBody,
  isThreadAiActive,
  stripAiMarkers,
} from "@/lib/vip-thread-ai";
import { sendVipMemberWelcomeEmail } from "@/lib/welcome-email";

export const runtime = "nodejs";

function generateMemberTicketCode(): string {
  return `MEM-${crypto.randomInt(10000, 99999)}`;
}

function mapPlatform(platform?: string | null): string {
  const allowed = new Set([
    "windows",
    "macos",
    "android",
    "android_tv",
    "ps5",
    "tizen",
    "webos",
    "other",
  ]);
  return platform && allowed.has(platform) ? platform : "other";
}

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

export async function GET(request: Request) {
  const session = await getVipSession();
  if (!session) {
    return NextResponse.json({ error: "Accès membre requis." }, { status: 401 });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ threads: [] });
  }

  const admin = createSupabaseAdmin();
  const url = new URL(request.url);
  const markReadId = (url.searchParams.get("mark_read") || "").trim();
  const resolvedMac = await resolveSessionMac(admin, session);

  const queries = [
    admin
      .from("support_tickets")
      .select("id, ticket_code, email, mac_address, category, subject, status, unread_by_user, unread_by_admin, created_at, updated_at")
      .ilike("subject", `[Membre ${session.code}]%`)
      .order("updated_at", { ascending: false })
      .limit(20),
  ];
  if (resolvedMac) {
    queries.push(
      admin
        .from("support_tickets")
        .select("id, ticket_code, email, mac_address, category, subject, status, unread_by_user, unread_by_admin, created_at, updated_at")
        .ilike("mac_address", resolvedMac)
        .order("updated_at", { ascending: false })
        .limit(20)
    );
  }

  const results = await Promise.all(queries);
  type TicketItem = {
    id: string;
    ticket_code: string;
    email: string;
    mac_address: string | null;
    category: string;
    subject: string;
    status: string;
    unread_by_user: boolean;
    created_at: string;
    updated_at: string;
  };
  const dedup = new Map<string, TicketItem>();
  for (const r of results) {
    for (const row of (r.data || []) as TicketItem[]) {
      if (!dedup.has(row.id)) dedup.set(row.id, row);
    }
  }
  const list = Array.from(dedup.values()).sort((a, b) =>
    (b.updated_at || "").localeCompare(a.updated_at || "")
  );
  if (markReadId && list.some((t) => t.id === markReadId && t.unread_by_user)) {
    await admin
      .from("support_tickets")
      .update({ unread_by_user: false })
      .eq("id", markReadId);
    for (const t of list) {
      if (t.id === markReadId) t.unread_by_user = false;
    }
  }

  // Throttled live VIP presence ping (at most once every 2 minutes per member/MAC)
  if (resolvedMac || session.code) {
    try {
      const twoMinAgo = new Date(Date.now() - 2 * 60_000).toISOString();
      const filterMeta = resolvedMac ? { mac: resolvedMac } : { code: session.code };
      const { data: recent } = await admin
        .from("audit_logs")
        .select("id")
        .in("action", ["vip.member_login", "vip.code_login", "vip.member_ping"])
        .gte("created_at", twoMinAgo)
        .contains("metadata", filterMeta)
        .limit(1);
      if (!recent || recent.length === 0) {
        await admin.from("audit_logs").insert({
          actor_role: "device",
          action: "vip.member_ping",
          target_type: "device",
          target_id: session.deviceId || null,
          metadata: {
            mac: resolvedMac || null,
            mac_address: resolvedMac || null,
            code: session.code,
          },
        });
      }
    } catch {
      // Non-blocking presence ping
    }
  }

  const ticketIds = list.map((t) => t.id);
  const messagesByTicket = new Map<
    string,
    Array<{ id: string; sender: "user" | "admin"; body: string; created_at: string }>
  >();

  if (ticketIds.length > 0) {
    const { data: msgs } = await admin
      .from("support_messages")
      .select("id, ticket_id, sender, body, created_at")
      .in("ticket_id", ticketIds)
      .order("created_at", { ascending: true });

    for (const m of msgs || []) {
      const arr = messagesByTicket.get(m.ticket_id) || [];
      arr.push({
        id: m.id,
        sender: m.sender as "user" | "admin",
        body: m.body,
        created_at: m.created_at,
      });
      messagesByTicket.set(m.ticket_id, arr);
    }
  }

  return NextResponse.json({
    threads: list.map((t) => ({
      ...t,
      messages: messagesByTicket.get(t.id) || [],
    })),
  });
}

export async function POST(request: Request) {
  const session = await getVipSession();
  if (!session) {
    return NextResponse.json({ error: "Accès membre requis." }, { status: 401 });
  }

  const ip = getClientIp(request);
  const rl = checkRateLimit(`vip:msg:${ip}`, 15, 30 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Trop de messages envoyés. Réessayez dans quelques minutes." },
      { status: 429 }
    );
  }

  let body: {
    ticket_id?: string;
    subject?: string;
    message?: string;
    email?: string;
    phone?: string;
    lang?: string;
    category?: string;
    ai_context?: string;
    escalate_to_human?: boolean;
    attachments?: MessageAttachment[];
  } = {};
  let incomingFiles: File[] = [];

  const contentType = (request.headers.get("content-type") || "").toLowerCase();
  if (contentType.includes("multipart/form-data")) {
    try {
      const form = await request.formData();
      body = {
        ticket_id: String(form.get("ticket_id") || "").trim() || undefined,
        subject: String(form.get("subject") || "").trim() || undefined,
        message: String(form.get("message") || ""),
        email: String(form.get("email") || "").trim() || undefined,
        phone: String(form.get("phone") || "").trim() || undefined,
        lang: String(form.get("lang") || "").trim() || undefined,
        category: String(form.get("category") || "").trim() || undefined,
        ai_context: String(form.get("ai_context") || "").trim() || undefined,
      };
      incomingFiles = form
        .getAll("files")
        .filter((f): f is File => f instanceof File && f.size > 0)
        .slice(0, 5);
    } catch {
      return NextResponse.json({ error: "Requête multipart invalide." }, { status: 400 });
    }
  } else {
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
    }
  }

  for (const file of incomingFiles) {
    const check = validateAttachmentFile(file);
    if (!check.ok) {
      return NextResponse.json({ error: check.error }, { status: 400 });
    }
  }

  const rawText = String(body.message || "").trim().slice(0, 3000);
  const incomingAttachments: MessageAttachment[] = Array.isArray(body.attachments)
    ? body.attachments.filter(
        (a) => a && typeof a.path === "string" && typeof a.name === "string"
      ).slice(0, 5)
    : [];
  const isEscalationRequest = Boolean(body.escalate_to_human && body.ticket_id);
  if (!isEscalationRequest && rawText.length < 2 && incomingAttachments.length === 0 && incomingFiles.length === 0) {
    return NextResponse.json({ error: "Votre message est trop court." }, { status: 400 });
  }
  const message = rawText;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Messagerie indisponible." }, { status: 503 });
  }

  const admin = createSupabaseAdmin();
  const resolvedMac = await resolveSessionMac(admin, session);

  // Case 1: Reply to an existing thread belonging to this member's MAC or Member Code
  if (body.ticket_id && /^[0-9a-f-]{36}$/i.test(body.ticket_id)) {
    const { data: ticket } = await admin
      .from("support_tickets")
      .select("id, ticket_code, mac_address, subject, email")
      .eq("id", body.ticket_id)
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

    const reqLang: PanelLang = normalizeLang(body.lang || "fr");
    const ESCALATED_NOTE_TEXT: Record<PanelLang, string> = {
      fr: "Conversation transmise à notre équipe humaine. Un conseiller va vous répondre rapidement.",
      en: "Conversation transferred to our human team. An advisor will reply shortly.",
      es: "Conversación transferida a nuestro equipo humano. Un asesor te responderá pronto.",
      pt: "Conversa transferida para nossa equipe humana. Um atendente responderá em breve.",
      ar: "تم تحويل المحادثة إلى فريقنا البشري. سيرد عليك أحد المستشارين قريباً.",
      ja: "この会話は担当チームへ引き継がれました。担当者が間もなくご連絡します。",
      zh: "对话已转交给人工团队，顾问将尽快回复您。",
      ru: "Диалог передан нашей команде. Специалист скоро ответит.",
      de: "Das Gespräch wurde an unser menschliches Team übergeben. Ein Berater antwortet in Kürze.",
      it: "Conversazione trasferita al nostro team umano. Un consulente risponderà a breve.",
      nl: "Gesprek doorgestuurd naar ons menselijke team. Een adviseur antwoordt je binnenkort.",
      pl: "Rozmowa została przekazana naszemu zespołowi. Doradca wkrótce odpowie.",
      tr: "Görüşme destek ekibimize aktarıldı. Bir danışman kısa süre içinde yanıt verecektir.",
    };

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

    // Sub-case 1A: Explicit handoff from AI assistant to human team
    if (body.escalate_to_human) {
      const escHistory: SupportAiHistoryItem[] = threadMsgs
        .slice(-10)
        .map((m) => ({
          role: m.sender === "user" ? ("user" as const) : ("assistant" as const),
          content: stripAiMarkers(parseMessageAttachments(m.body).text).text,
        }))
        .filter((h) => h.content.length > 0);
      const effectiveEscLang = resolveConversationLang({
        history: escHistory,
        threadSubject: ticket.subject,
        fallbackLang: reqLang,
      });
      const noteText = ESCALATED_NOTE_TEXT[effectiveEscLang] || ESCALATED_NOTE_TEXT.en;
      const { data: escMsg } = await admin
        .from("support_messages")
        .insert({
          ticket_id: ticket.id,
          sender: "user",
          body: formatEscalatedNoteBody(noteText),
        })
        .select("id, sender, body, created_at")
        .single();

      await admin
        .from("support_tickets")
        .update({
          status: "open",
          unread_by_admin: true,
          unread_by_user: false,
          updated_at: new Date().toISOString(),
        })
        .eq("id", ticket.id);

      const recentUserText = threadMsgs
        .filter((m) => m.sender === "user")
        .map((m) => stripAiMarkers(parseMessageAttachments(m.body).text).text)
        .filter(Boolean)
        .slice(-3)
        .join("\n— ");
      const escPreview = recentUserText.length > 320 ? `${recentUserText.slice(0, 317)}...` : recentUserText;
      const escTr = recentUserText ? await translateToFrenchIfNeeded(recentUserText) : null;
      const escLines =
        escTr && !escTr.isFrench && escTr.frenchText
          ? [
              `🌐 Langue : ${escTr.detectedLang.toUpperCase()} (traduit auto)`,
              `🇫🇷 ${escTr.frenchText.length > 350 ? `${escTr.frenchText.slice(0, 347)}...` : escTr.frenchText}`,
              `Original : ${escPreview}`,
            ]
          : [escPreview || "(Demande de relais humain depuis l'échange +7j)"];

      await sendAdminTelegramAlert({
        title: `🙋 RELAIS HUMAIN DEMANDÉ · ${ticket.ticket_code}`,
        lines: [
          `Membre : ${session.code}`,
          ticket.mac_address ? `MAC : ${ticket.mac_address}` : null,
          ticket.email && !ticket.email.endsWith("@member.apazplayer.local") ? `E-mail : ${ticket.email}` : null,
          ticket.subject ? `Objet : ${ticket.subject}` : null,
          "",
          ...escLines,
        ],
        ctaLabel: "Répondre dans le panel Admin",
        ctaUrl: "https://panel.apazplayer.com/admin",
        silent: false,
      }).catch((err) => {
        console.error("[vip/messages] escalation telegram alert failed:", err);
      });

      return NextResponse.json({
        ok: true,
        escalated: true,
        message: escMsg,
      });
    }

    const safeAttachments = incomingAttachments.filter((a) =>
      a.path.startsWith(`${ticket.id}/`)
    );
    const storedBody = formatMessageWithAttachments(message, safeAttachments);

    const { data: inserted, error: msgErr } = await admin
      .from("support_messages")
      .insert({
        ticket_id: ticket.id,
        sender: "user",
        body: storedBody,
      })
      .select("id, sender, body, created_at")
      .single();

    if (msgErr) {
      return NextResponse.json({ error: "Impossible d'envoyer le message." }, { status: 500 });
    }

    // Record immediate VIP presence ping when member replies
    try {
      await admin.from("audit_logs").insert({
        actor_role: "device",
        action: "vip.member_ping",
        target_type: "device",
        target_id: session.deviceId || null,
        metadata: {
          mac: resolvedMac || null,
          mac_address: resolvedMac || null,
          code: session.code,
        },
      });
    } catch {
      // Non-blocking presence ping
    }

    // Sub-case 1B: AI assistant automatically takes over replies inside active +7d / +30d trial threads
    // ONLY when human support is currently offline/absent. When human support is online, the AI pauses
    // so the admin receives the panel unread badge and audible Telegram alert directly.
    let isHumanSupportOnline = false;
    const isTrialAiEligible =
      safeAttachments.length === 0 && isThreadAiActive(ticket.subject, threadMsgs);
    if (isTrialAiEligible && message) {
      const presenceConfig = await getSupportPresenceConfig(admin);
      isHumanSupportOnline = resolveEffectiveSupportStatus(presenceConfig).isOpen;
    }

    const aiActive = isTrialAiEligible && !isHumanSupportOnline;
    if (aiActive && message) {
      const history: SupportAiHistoryItem[] = threadMsgs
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
        message: message.slice(0, 600),
        lang: reqLang,
        history,
        vipSession: session,
        threadSubject: ticket.subject,
      });

      const nowIso = new Date().toISOString();
      const { data: aiInserted } = await admin
        .from("support_messages")
        .insert({
          ticket_id: ticket.id,
          sender: "admin",
          body: formatAiMessageBody(aiResult.reply, aiResult.should_escalate),
        })
        .select("id, sender, body, created_at")
        .single();

      await admin
        .from("support_tickets")
        .update({
          status: "open",
          unread_by_admin: aiResult.should_escalate,
          unread_by_user: false,
          updated_at: nowIso,
        })
        .eq("id", ticket.id);

      const preview = message.length > 300 ? `${message.slice(0, 297)}...` : message;
      const tr = await translateToFrenchIfNeeded(message).catch(() => null);
      const msgLines =
        tr && !tr.isFrench && tr.frenchText
          ? [
              `🌐 Langue : ${tr.detectedLang.toUpperCase()} (traduit auto)`,
              `🇫🇷 ${tr.frenchText.length > 320 ? `${tr.frenchText.slice(0, 317)}...` : tr.frenchText}`,
              `Original : ${preview}`,
            ]
          : [preview];

      if (aiResult.should_escalate) {
        await sendAdminTelegramAlert({
          title: `🤖➡️🙋 IA SUGGESTION DE RELAIS · ${ticket.ticket_code}`,
          lines: [
            `Membre : ${session.code}`,
            ticket.mac_address ? `MAC : ${ticket.mac_address}` : null,
            ticket.subject ? `Objet : ${ticket.subject}` : null,
            "",
            ...msgLines,
            "",
            `Réponse IA envoyée : ${aiResult.reply.length > 220 ? `${aiResult.reply.slice(0, 217)}...` : aiResult.reply}`,
          ],
          ctaLabel: "Prendre le relais dans Admin",
          ctaUrl: "https://panel.apazplayer.com/admin",
          silent: false,
        }).catch((err) => {
          console.error("[vip/messages] ai-escalation telegram alert failed:", err);
        });
      } else {
        await sendAdminTelegramAlert({
          title: `🤖 RÉPONSE IA (ABSENT) · ${ticket.ticket_code}`,
          lines: [
            `Membre : ${session.code}`,
            ticket.mac_address ? `MAC : ${ticket.mac_address}` : null,
            ticket.subject ? `Objet : ${ticket.subject}` : null,
            "",
            ...msgLines,
            "",
            `Réponse IA : ${aiResult.reply.length > 220 ? `${aiResult.reply.slice(0, 217)}...` : aiResult.reply}`,
          ],
          ctaLabel: "Voir l'échange dans Admin",
          ctaUrl: "https://panel.apazplayer.com/admin",
          silent: false,
        }).catch((err) => {
          console.error("[vip/messages] ai-reply telegram alert failed:", err);
        });
      }

      return NextResponse.json({
        ok: true,
        ai_handled: true,
        should_escalate: aiResult.should_escalate,
        show_vip_pass_panel: aiResult.show_vip_pass_panel,
        message: inserted,
        ai_message: aiInserted || null,
      });
    }

    await admin
      .from("support_tickets")
      .update({
        status: "open",
        unread_by_admin: true,
        unread_by_user: false,
        updated_at: new Date().toISOString(),
      })
      .eq("id", ticket.id);

    // Real-time audible Telegram alert for member reply (auto-translated to French if needed)
    const replyPreview = message.length > 280 ? `${message.slice(0, 277)}...` : message;
    const replyTr = message ? await translateToFrenchIfNeeded(message) : null;
    const replyBodyLines =
      replyTr && !replyTr.isFrench && replyTr.frenchText
        ? [
            `🌐 Langue : ${replyTr.detectedLang.toUpperCase()} (traduit auto)`,
            `🇫🇷 ${replyTr.frenchText.length > 350 ? `${replyTr.frenchText.slice(0, 347)}...` : replyTr.frenchText}`,
            `Original : ${replyPreview}`,
          ]
        : [replyPreview || (safeAttachments.length > 0 ? "(Pièce jointe)" : "")];

    await sendAdminTelegramAlert({
      title: `💬 MESSAGE MEMBRE VIP · ${ticket.ticket_code}`,
      lines: [
        `Membre : ${session.code}`,
        ticket.mac_address ? `MAC : ${ticket.mac_address}` : null,
        ticket.email && !ticket.email.endsWith("@member.apazplayer.local") ? `E-mail : ${ticket.email}` : null,
        ticket.subject ? `Objet : ${ticket.subject}` : null,
        safeAttachments.length > 0 ? `📎 ${safeAttachments.length} pièce(s) jointe(s)` : null,
        "",
        ...replyBodyLines,
        "",
        "↩️ Glisse sur ce message pour répondre direct (traduit auto).",
      ],
      ctaLabel: "Répondre dans le panel Admin",
      ctaUrl: "https://panel.apazplayer.com/admin",
      silent: false,
    }).catch((err) => {
      console.error("[vip/messages] reply telegram alert failed:", err);
    });

    // No per-reply email to admin during an ongoing conversation (prevents inbox spam;
    // live alerts, sound chime, browser notifications and the Admin banner handle replies).
    return NextResponse.json({ ok: true, message: inserted });
  }

  // Case 2: Start a brand new conversation from the Member Area
  const subject = String(body.subject || "").trim().slice(0, 120) || "Message depuis l'Espace Membre";
  const rawEmail = String(body.email || "").trim().toLowerCase();
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail) ? rawEmail : null;
  const rawPhone = String(body.phone || "").trim().slice(0, 40);
  const phoneDigits = rawPhone.replace(/[^\d]/g, "");
  const validPhone =
    phoneDigits.length >= 8 && !/^(\d)\1+$/.test(phoneDigits) ? rawPhone : null;
  const allowedCats = new Set(["activation", "payment", "bug", "suggestion", "support"]);
  const category = body.category && allowedCats.has(body.category) ? body.category : "support";

  let devicePlatform = "other";
  let deviceCountry: string | null = null;
  let deviceId: string | null = session.deviceId || null;
  let existingContact: { email: string | null; phone: string | null; name: string | null } = {
    email: null,
    phone: null,
    name: null,
  };
  let fallbackEmail = validEmail;
  if (!deviceId && resolvedMac) {
    const { data: macDev } = await admin
      .from("devices")
      .select("id")
      .eq("mac_address", resolvedMac)
      .maybeSingle();
    if (macDev?.id) deviceId = String(macDev.id);
  }
  if (deviceId) {
    const [devRes, payRes] = await Promise.all([
      admin.from("devices").select("*").eq("id", deviceId).maybeSingle(),
      !fallbackEmail
        ? admin
            .from("payments")
            .select("customer_email")
            .eq("device_id", deviceId)
            .not("customer_email", "is", null)
            .order("created_at", { ascending: false })
            .limit(1)
        : Promise.resolve({ data: [] }),
    ]);
    if (devRes.data) {
      const row = devRes.data as Record<string, unknown>;
      if (typeof row.platform === "string") devicePlatform = mapPlatform(row.platform);
      if (typeof row.country_code === "string") deviceCountry = row.country_code;
      else if (typeof row.last_country === "string") deviceCountry = row.last_country;
      existingContact = extractDeviceContact(row);
    }
    if (!fallbackEmail && existingContact.email) {
      fallbackEmail = existingContact.email.toLowerCase();
    }
    if (!fallbackEmail && payRes.data?.[0]?.customer_email) {
      fallbackEmail = payRes.data[0].customer_email;
    }
  }

  const effectiveEmail = fallbackEmail;
  const effectivePhone = validPhone || existingContact.phone;

  // Persist newly provided contact details on the member's device profile
  const isBrandNewEmail =
    Boolean(validEmail) &&
    validEmail !== (existingContact.email || "").trim().toLowerCase();
  if (deviceId && (validEmail || validPhone)) {
    const nextEmail = validEmail || existingContact.email;
    const nextPhone = validPhone || existingContact.phone;
    if (nextEmail !== existingContact.email || nextPhone !== existingContact.phone) {
      await saveDeviceContact(admin, deviceId, {
        email: nextEmail,
        phone: nextPhone,
        name: existingContact.name,
      }).catch(() => {});
    }
  }

  const mac = resolvedMac ? normalizeMac(resolvedMac) : null;
  if (isBrandNewEmail && validEmail) {
    sendVipMemberWelcomeEmail({
      to: validEmail,
      memberCode: session.code,
      macAddress: mac,
      customerName: existingContact.name,
      lang: body.lang,
      countryCode: deviceCountry,
    }).catch(() => {});
  }
  const ticketEmail = effectiveEmail || `${session.code.toLowerCase()}@member.apazplayer.local`;
  const ticketCode = generateMemberTicketCode();
  const accessTokenHash = hashSecret(crypto.randomBytes(24).toString("hex"));

  const { data: ticket, error: tktErr } = await admin
    .from("support_tickets")
    .insert({
      ticket_code: ticketCode,
      access_token_hash: accessTokenHash,
      email: ticketEmail,
      mac_address: mac,
      platform: devicePlatform,
      category,
      subject: `[Membre ${session.code}] ${subject}`.slice(0, 140),
      status: "open",
      unread_by_admin: true,
      unread_by_user: false,
    })
    .select("id, ticket_code, email, mac_address, category, subject, status, unread_by_user, unread_by_admin, created_at, updated_at")
    .single();

  if (tktErr || !ticket) {
    return NextResponse.json({ error: "Impossible de créer la conversation." }, { status: 500 });
  }

  const uploadedAttachments: MessageAttachment[] = [];
  for (const file of incomingFiles) {
    try {
      const att = await uploadSupportAttachment(admin, ticket.id, file);
      uploadedAttachments.push(att);
    } catch {
      // Skip individual failed upload without failing the whole thread
    }
  }
  const storedFirstBody = formatMessageWithAttachments(message, uploadedAttachments);

  const { data: firstMsg } = await admin
    .from("support_messages")
    .insert({
      ticket_id: ticket.id,
      sender: "user",
      body: storedFirstBody,
    })
    .select("id, sender, body, created_at")
    .single();

  // Real-time audible Telegram alert for new member conversation (auto-translated to French if needed)
  const firstPreview = message.length > 280 ? `${message.slice(0, 277)}...` : message;
  const hiddenAiContext = String(body.ai_context || "").trim().slice(0, 900);
  const firstTr = message ? await translateToFrenchIfNeeded(message) : null;
  const firstBodyLines =
    firstTr && !firstTr.isFrench && firstTr.frenchText
      ? [
          `🌐 Langue : ${firstTr.detectedLang.toUpperCase()} (traduit auto)`,
          `🇫🇷 ${firstTr.frenchText.length > 350 ? `${firstTr.frenchText.slice(0, 347)}...` : firstTr.frenchText}`,
          `Original : ${firstPreview}`,
        ]
      : [firstPreview || (uploadedAttachments.length > 0 ? "(Pièce jointe)" : "")];

  await sendAdminTelegramAlert({
    title: `💬 NOUVEAU MESSAGE MEMBRE VIP · ${ticket.ticket_code}`,
    lines: [
      `Membre : ${session.code}`,
      mac ? `MAC : ${mac}` : null,
      effectiveEmail ? `E-mail : ${effectiveEmail}` : null,
      effectivePhone ? `Téléphone : ${effectivePhone}` : null,
      `Plateforme : ${devicePlatform} · Catégorie : ${category}`,
      `Objet : ${subject}`,
      uploadedAttachments.length > 0 ? `📎 ${uploadedAttachments.length} pièce(s) jointe(s)` : null,
      "",
      ...firstBodyLines,
      ...(hiddenAiContext
        ? [
            "",
            `📝 Résumé échange préalable (masqué au client) :`,
            hiddenAiContext.length > 600 ? `${hiddenAiContext.slice(0, 597)}...` : hiddenAiContext,
          ]
        : []),
    ],
    ctaLabel: "Répondre dans le panel Admin",
    ctaUrl: "https://panel.apazplayer.com/admin",
    silent: false,
  }).catch((err) => {
    console.error("[vip/messages] new thread telegram alert failed:", err);
  });

  // Member messages stay exclusively inside the panel's live Admin messaging
  // (no alert email sent to the real support inbox, which is reserved for VIP Pass requests & security/dispute alerts).
  return NextResponse.json({
    ok: true,
    thread: {
      ...ticket,
      messages: firstMsg ? [firstMsg] : [],
    },
  });
}

export async function DELETE(request: Request) {
  const session = await getVipSession();
  if (!session) {
    return NextResponse.json({ error: "Accès membre requis." }, { status: 401 });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Messagerie indisponible." }, { status: 503 });
  }

  const url = new URL(request.url);
  const messageId = (url.searchParams.get("message_id") || "").trim();
  if (!messageId || !/^[0-9a-f-]{36}$/i.test(messageId)) {
    return NextResponse.json({ error: "Message invalide." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const { data: msg } = await admin
    .from("support_messages")
    .select("id, ticket_id, sender, body")
    .eq("id", messageId)
    .maybeSingle();

  if (!msg) {
    return NextResponse.json({ error: "Message introuvable." }, { status: 404 });
  }
  if (msg.sender !== "user") {
    return NextResponse.json(
      { error: "Vous ne pouvez supprimer que vos propres messages." },
      { status: 403 }
    );
  }

  const { data: ticket } = await admin
    .from("support_tickets")
    .select("id, mac_address, subject")
    .eq("id", msg.ticket_id)
    .maybeSingle();

  const resolvedMac = await resolveSessionMac(admin, session);
  const matchesMac = Boolean(
    resolvedMac &&
      ticket?.mac_address &&
      ticket.mac_address.toUpperCase() === resolvedMac.toUpperCase()
  );
  const matchesCodePrefix = Boolean(
    ticket?.subject?.toUpperCase().startsWith(`[MEMBRE ${session.code.toUpperCase()}]`)
  );

  if (!ticket || (!matchesMac && !matchesCodePrefix)) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }

  const { error } = await admin
    .from("support_messages")
    .delete()
    .eq("id", messageId)
    .eq("ticket_id", ticket.id);

  if (error) {
    return NextResponse.json({ error: "Impossible de supprimer le message." }, { status: 500 });
  }

  const nowIso = new Date().toISOString();
  await admin
    .from("support_tickets")
    .update({ updated_at: nowIso })
    .eq("id", ticket.id);

  const { attachments } = parseMessageAttachments(msg.body || "");
  if (attachments.length > 0) {
    await deleteSupportAttachments(admin, attachments);
  }

  return NextResponse.json({ ok: true, deletedId: messageId, updated_at: nowIso });
}

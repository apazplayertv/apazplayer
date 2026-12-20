import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { hashSecret, normalizeMac } from "@/lib/crypto";
import { getMailConfig, sendSupportEmail } from "@/lib/mail";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";
import {
  deleteSupportAttachments,
  formatMessageWithAttachments,
  parseMessageAttachments,
  stripAttachmentsForEmail,
  type MessageAttachment,
} from "@/lib/support-attachments";
import { deriveDeviceMemberCode, getVipSession } from "@/lib/vip-auth";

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
    const { data: candidates } = await admin
      .from("devices")
      .select("mac_address")
      .neq("status", "banned")
      .order("last_seen_at", { ascending: false })
      .limit(5000);
    const normCode = session.code.toUpperCase();
    const found = (candidates || []).find(
      (c) => c.mac_address && deriveDeviceMemberCode(c.mac_address) === normCode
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
    const twoMinAgo = new Date(Date.now() - 2 * 60_000).toISOString();
    const filterMeta = resolvedMac ? { mac: resolvedMac } : { code: session.code };
    admin
      .from("audit_logs")
      .select("id")
      .in("action", ["vip.member_login", "vip.code_login", "vip.member_ping"])
      .gte("created_at", twoMinAgo)
      .contains("metadata", filterMeta)
      .limit(1)
      .then(({ data: recent }) => {
        if (!recent || recent.length === 0) {
          void admin.from("audit_logs").insert({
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
      })
      .then(undefined, () => {});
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
    category?: string;
    attachments?: MessageAttachment[];
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }

  const rawText = String(body.message || "").trim().slice(0, 3000);
  const incomingAttachments: MessageAttachment[] = Array.isArray(body.attachments)
    ? body.attachments.filter(
        (a) => a && typeof a.path === "string" && typeof a.name === "string"
      ).slice(0, 5)
    : [];
  if (rawText.length < 2 && incomingAttachments.length === 0) {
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

    await admin
      .from("support_tickets")
      .update({
        status: "open",
        unread_by_admin: true,
        unread_by_user: false,
        updated_at: new Date().toISOString(),
      })
      .eq("id", ticket.id);

    // Record immediate VIP presence ping when member replies
    void admin.from("audit_logs").insert({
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

    // No per-reply email to admin during an ongoing conversation (prevents inbox spam;
    // live alerts, sound chime, browser notifications and the Admin banner handle replies).
    return NextResponse.json({ ok: true, message: inserted });
  }

  // Case 2: Start a brand new conversation from the Member Area
  const subject = String(body.subject || "").trim().slice(0, 120) || "Message depuis l'Espace Membre";
  const rawEmail = String(body.email || "").trim().toLowerCase();
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail) ? rawEmail : null;
  const allowedCats = new Set(["activation", "payment", "bug", "suggestion", "support"]);
  const category = body.category && allowedCats.has(body.category) ? body.category : "support";

  let devicePlatform = "other";
  let fallbackEmail = validEmail;
  if (session.deviceId) {
    const [devRes, payRes] = await Promise.all([
      admin.from("devices").select("platform").eq("id", session.deviceId).maybeSingle(),
      !fallbackEmail
        ? admin
            .from("payments")
            .select("customer_email")
            .eq("device_id", session.deviceId)
            .not("customer_email", "is", null)
            .order("created_at", { ascending: false })
            .limit(1)
        : Promise.resolve({ data: [] }),
    ]);
    if (devRes.data?.platform) devicePlatform = mapPlatform(devRes.data.platform);
    if (!fallbackEmail && payRes.data?.[0]?.customer_email) {
      fallbackEmail = payRes.data[0].customer_email;
    }
  }

  const mac = resolvedMac ? normalizeMac(resolvedMac) : null;
  const ticketEmail = fallbackEmail || `${session.code.toLowerCase()}@member.apazplayer.local`;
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

  const { data: firstMsg } = await admin
    .from("support_messages")
    .insert({
      ticket_id: ticket.id,
      sender: "user",
      body: message,
    })
    .select("id, sender, body, created_at")
    .single();

  const cfg = getMailConfig();
  if (cfg) {
    sendSupportEmail({
      to: cfg.user,
      replyTo: validEmail || undefined,
      subject: `[Espace Membre] ${ticketCode} — ${subject}`,
      badge: "NOUVEAU MESSAGE MEMBRE",
      headline: `Message de ${session.code}`,
      includeSignature: true,
      ctaLabel: "Répondre dans le panel Admin",
      ctaUrl: "https://panel.apazplayer.com/admin",
      text: [
        `Code Membre : ${session.code}`,
        ...(mac ? [`Adresse MAC : ${mac}`] : []),
        ...(fallbackEmail ? [`E-mail : ${fallbackEmail}`] : []),
        `Sujet : ${subject}`,
        "",
        stripAttachmentsForEmail(message),
      ].join("\n"),
    }).catch(() => {});
  }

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

  const { attachments } = parseMessageAttachments(msg.body || "");
  if (attachments.length > 0) {
    await deleteSupportAttachments(admin, attachments);
  }

  return NextResponse.json({ ok: true, deletedId: messageId });
}

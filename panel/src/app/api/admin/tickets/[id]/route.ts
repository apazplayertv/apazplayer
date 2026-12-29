import { NextResponse } from "next/server";
import { requirePanelUser } from "@/lib/auth";
import { getMailConfig, isDeliverableEmail, sendSupportEmail } from "@/lib/mail";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import {
  getTicketStatusEmailCopy,
  resolveTicketEmailLocale,
  TICKET_REPLY_COPY,
} from "@/lib/support-email-i18n";
import {
  deleteSupportAttachments,
  formatMessageWithAttachments,
  parseMessageAttachments,
  stripAttachmentsForEmail,
  type MessageAttachment,
} from "@/lib/support-attachments";

export const runtime = "nodejs";

const ALLOWED_STATUS = new Set(["open", "in_progress", "resolved"]);

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const admin = createSupabaseAdmin();

  const { data: ticket, error } = await admin
    .from("support_tickets")
    .select(
      "id, ticket_code, email, mac_address, platform, category, subject, status, unread_by_admin, unread_by_user, created_at, updated_at"
    )
    .eq("id", id)
    .maybeSingle();

  if (error || !ticket) {
    return NextResponse.json({ error: "Ticket introuvable." }, { status: 404 });
  }

  const { data: messages } = await admin
    .from("support_messages")
    .select("id, sender, body, created_at, emailed_at, emailed_to")
    .eq("ticket_id", ticket.id)
    .order("created_at", { ascending: true });

  if (ticket.unread_by_admin) {
    await admin
      .from("support_tickets")
      .update({ unread_by_admin: false })
      .eq("id", ticket.id);
  }

  return NextResponse.json({
    ticket: { ...ticket, unread_by_admin: false },
    messages: messages || [],
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  let payload: {
    body?: string;
    status?: string;
    attachments?: MessageAttachment[];
    notifyEmail?: boolean;
  };
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }

  const rawText = String(payload.body || "").trim().slice(0, 4000);
  const safeAttachments: MessageAttachment[] = Array.isArray(payload.attachments)
    ? payload.attachments
        .filter(
          (a) =>
            a &&
            typeof a.path === "string" &&
            a.path.startsWith(`${id}/`) &&
            typeof a.name === "string"
        )
        .slice(0, 5)
    : [];
  const body = formatMessageWithAttachments(rawText, safeAttachments);
  if (!body) {
    return NextResponse.json({ error: "Réponse vide." }, { status: 400 });
  }
  const admin = createSupabaseAdmin();
  const { data: ticket } = await admin
    .from("support_tickets")
    .select("ticket_code, email, subject, mac_address, status")
    .eq("id", id)
    .maybeSingle();

  const nextStatus =
    payload.status && ALLOWED_STATUS.has(payload.status)
      ? payload.status
      : ticket?.status === "resolved"
        ? "resolved"
        : "in_progress";

  const { data: msg, error } = await admin
    .from("support_messages")
    .insert({
      ticket_id: id,
      sender: "admin",
      body,
    })
    .select("id, sender, body, created_at")
    .single();

  if (error || !msg) {
    return NextResponse.json({ error: "Impossible d'envoyer la réponse." }, { status: 500 });
  }

  await admin
    .from("support_tickets")
    .update({
      status: nextStatus,
      unread_by_admin: false,
      unread_by_user: true,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id);

  let emailSent = false;
  let emailedAt: string | null = null;
  let emailedTo: string | null = null;
  if (payload.notifyEmail === true && ticket && isDeliverableEmail(ticket.email) && getMailConfig()) {
    try {
      const locale = await resolveTicketEmailLocale(admin, ticket.mac_address);
      const copy = TICKET_REPLY_COPY[locale] || TICKET_REPLY_COPY.en;
      await sendSupportEmail({
        to: ticket.email,
        subject: `[${ticket.ticket_code}] ${copy.subjectPrefix} — ${ticket.subject}`,
        text: [
          copy.greeting,
          ``,
          copy.intro(ticket.ticket_code),
          ``,
          stripAttachmentsForEmail(body),
          ``,
          copy.outro,
        ].join("\n"),
        includeSignature: true,
        badge: `${copy.badgePrefix} · ${ticket.ticket_code}`,
        headline: ticket.subject,
        ctaLabel: copy.ctaLabel,
        ctaUrl: "https://panel.apazplayer.com",
        lang: locale,
      });
      emailSent = true;
      emailedAt = new Date().toISOString();
      emailedTo = ticket.email;
      await admin
        .from("support_messages")
        .update({ emailed_at: emailedAt, emailed_to: emailedTo })
        .eq("id", msg.id);
    } catch {
      emailSent = false;
    }
  }

  return NextResponse.json(
    {
      message: { ...msg, emailed_at: emailedAt, emailed_to: emailedTo },
      status: nextStatus,
      emailSent,
    },
    { status: 201 }
  );
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  let payload: { status?: string; notifyEmail?: boolean };
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }

  const status = String(payload.status || "");
  if (!ALLOWED_STATUS.has(status)) {
    return NextResponse.json({ error: "Statut invalide." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const { data: prevTicket } = await admin
    .from("support_tickets")
    .select("ticket_code, email, subject, status, mac_address")
    .eq("id", id)
    .maybeSingle();

  const updatePayload: Record<string, unknown> = { status };
  if (status === "resolved") {
    updatePayload.unread_by_admin = false;
  } else {
    updatePayload.updated_at = new Date().toISOString();
  }

  const { data, error } = await admin
    .from("support_tickets")
    .update(updatePayload)
    .eq("id", id)
    .select("id, status, updated_at")
    .single();

  if (error || !data) {
    return NextResponse.json({ error: "Impossible de mettre à jour le statut." }, { status: 500 });
  }

  if (
    payload.notifyEmail === true &&
    prevTicket &&
    isDeliverableEmail(prevTicket.email) &&
    prevTicket.status !== status &&
    getMailConfig()
  ) {
    const locale = await resolveTicketEmailLocale(admin, prevTicket.mac_address);
    const meta = getTicketStatusEmailCopy(locale, status);
    if (meta) {
      await sendSupportEmail({
        to: prevTicket.email,
        subject: `[${prevTicket.ticket_code}] ${meta.subjectPrefix} — ${prevTicket.subject}`,
        text: [
          meta.greeting,
          ``,
          meta.updatedLine(prevTicket.ticket_code, prevTicket.subject),
          meta.statusLine(meta.label),
          ``,
          meta.bodyLine,
        ].join("\n"),
        includeSignature: true,
        badge: `${prevTicket.ticket_code} · ${meta.label}`,
        headline: meta.headline,
        ctaLabel: meta.ctaLabel,
        ctaUrl: "https://panel.apazplayer.com",
        lang: locale,
      }).catch(() => {});
    }
  }

  return NextResponse.json({ ticket: data });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const admin = createSupabaseAdmin();

  const { data: ticketMsgs } = await admin
    .from("support_messages")
    .select("body")
    .eq("ticket_id", id);

  const { error } = await admin.from("support_tickets").delete().eq("id", id);

  if (error) {
    return NextResponse.json({ error: "Impossible de supprimer ce ticket." }, { status: 500 });
  }

  const allAttachments = (ticketMsgs || []).flatMap(
    (m) => parseMessageAttachments(m.body || "").attachments
  );
  if (allAttachments.length > 0) {
    await deleteSupportAttachments(admin, allAttachments);
  }

  return NextResponse.json({ ok: true, deletedId: id });
}

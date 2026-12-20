import { NextResponse } from "next/server";
import { requirePanelUser } from "@/lib/auth";
import { getMailConfig, isDeliverableEmail, sendSupportEmail } from "@/lib/mail";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import {
  formatMessageWithAttachments,
  stripAttachmentsForEmail,
  type MessageAttachment,
} from "@/lib/support-attachments";

export const runtime = "nodejs";

const ALLOWED_STATUS = new Set(["open", "in_progress", "resolved"]);

const STATUS_EMAIL_COPY: Record<
  string,
  { label: string; subjectPrefix: string; bodyLine: string }
> = {
  open: {
    label: "Ouvert",
    subjectPrefix: "Ticket rouvert",
    bodyLine:
      "Votre demande a été remise au statut « Ouvert » et reste suivie par notre équipe.",
  },
  in_progress: {
    label: "En cours de traitement",
    subjectPrefix: "Prise en charge en cours",
    bodyLine:
      "Bonne nouvelle : votre demande est actuellement « En cours de traitement » par notre équipe support. Nous revenons vers vous très rapidement.",
  },
  resolved: {
    label: "Résolu",
    subjectPrefix: "Demande résolue",
    bodyLine:
      "Votre demande a été marquée comme « Résolue ». Si vous avez encore la moindre question, il vous suffit de répondre à cet e-mail ou de rouvrir votre ticket sur https://panel.apazplayer.com.",
  },
};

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
    .select("id, sender, body, created_at")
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
  let payload: { body?: string; status?: string; attachments?: MessageAttachment[] };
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
  const nextStatus =
    payload.status && ALLOWED_STATUS.has(payload.status) ? payload.status : "in_progress";

  const admin = createSupabaseAdmin();
  const { data: ticket } = await admin
    .from("support_tickets")
    .select("ticket_code, email, subject")
    .eq("id", id)
    .maybeSingle();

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

  if (ticket && isDeliverableEmail(ticket.email) && getMailConfig()) {
    await sendSupportEmail({
      to: ticket.email,
      subject: `[${ticket.ticket_code}] Nouvelle réponse — ${ticket.subject}`,
      text: [
        `Bonjour,`,
        ``,
        `Notre équipe Support ApazPlayer vient de répondre à votre ticket ${ticket.ticket_code} :`,
        ``,
        stripAttachmentsForEmail(body),
        ``,
        `Vous pouvez répondre directement à cet e-mail ou continuer la discussion sur https://panel.apazplayer.com.`,
      ].join("\n"),
      includeSignature: true,
      badge: `Réponse Support · ${ticket.ticket_code}`,
      headline: ticket.subject,
      ctaLabel: "Ouvrir ApazPlayer Panel",
      ctaUrl: "https://panel.apazplayer.com",
    }).catch(() => {});
  }

  return NextResponse.json({ message: msg, status: nextStatus }, { status: 201 });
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
  let payload: { status?: string };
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
    .select("ticket_code, email, subject, status")
    .eq("id", id)
    .maybeSingle();

  const updatePayload: Record<string, unknown> = {
    status,
    updated_at: new Date().toISOString(),
  };
  if (status === "resolved") {
    updatePayload.unread_by_admin = false;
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

  if (prevTicket && isDeliverableEmail(prevTicket.email) && prevTicket.status !== status && getMailConfig()) {
    const meta = STATUS_EMAIL_COPY[status];
    if (meta) {
      await sendSupportEmail({
        to: prevTicket.email,
        subject: `[${prevTicket.ticket_code}] ${meta.subjectPrefix} — ${prevTicket.subject}`,
        text: [
          `Bonjour,`,
          ``,
          `Mise à jour de votre ticket ${prevTicket.ticket_code} (« ${prevTicket.subject} ») :`,
          `Nouveau statut : ${meta.label}`,
          ``,
          meta.bodyLine,
        ].join("\n"),
        includeSignature: true,
        badge: `${prevTicket.ticket_code} · ${meta.label}`,
        headline: meta.subjectPrefix,
        ctaLabel: "Accéder au Panel ApazPlayer",
        ctaUrl: "https://panel.apazplayer.com",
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
  const { error } = await admin.from("support_tickets").delete().eq("id", id);

  if (error) {
    return NextResponse.json({ error: "Impossible de supprimer ce ticket." }, { status: 500 });
  }

  return NextResponse.json({ ok: true, deletedId: id });
}

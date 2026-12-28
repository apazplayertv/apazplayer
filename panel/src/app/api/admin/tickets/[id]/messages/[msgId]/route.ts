import { NextResponse } from "next/server";
import { requirePanelUser } from "@/lib/auth";
import { getMailConfig, isDeliverableEmail, sendSupportEmail } from "@/lib/mail";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import {
  deleteSupportAttachments,
  parseMessageAttachments,
  stripAttachmentsForEmail,
} from "@/lib/support-attachments";

export const runtime = "nodejs";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string; msgId: string }> }
) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id: ticketId, msgId } = await context.params;
  if (!ticketId || !msgId) {
    return NextResponse.json({ error: "Paramètres invalides." }, { status: 400 });
  }

  if (!getMailConfig()) {
    return NextResponse.json(
      { error: "Envoi e-mail non configuré sur le serveur." },
      { status: 503 }
    );
  }

  const admin = createSupabaseAdmin();
  const [{ data: ticket }, { data: msg }] = await Promise.all([
    admin
      .from("support_tickets")
      .select("ticket_code, email, subject")
      .eq("id", ticketId)
      .maybeSingle(),
    admin
      .from("support_messages")
      .select("id, sender, body")
      .eq("id", msgId)
      .eq("ticket_id", ticketId)
      .maybeSingle(),
  ]);

  if (!ticket || !msg) {
    return NextResponse.json({ error: "Message ou ticket introuvable." }, { status: 404 });
  }

  if (!isDeliverableEmail(ticket.email)) {
    return NextResponse.json(
      { error: "Ce client n'a pas d'adresse e-mail valide." },
      { status: 400 }
    );
  }

  try {
    await sendSupportEmail({
      to: ticket.email,
      subject: `[${ticket.ticket_code}] Nouvelle réponse — ${ticket.subject}`,
      text: [
        `Bonjour,`,
        ``,
        `Notre équipe Support ApazPlayer vient de répondre à votre ticket ${ticket.ticket_code} :`,
        ``,
        stripAttachmentsForEmail(msg.body || ""),
        ``,
        `Vous pouvez répondre directement à cet e-mail ou continuer la discussion sur https://panel.apazplayer.com.`,
      ].join("\n"),
      includeSignature: true,
      badge: `Réponse Support · ${ticket.ticket_code}`,
      headline: ticket.subject,
      ctaLabel: "Ouvrir ApazPlayer Panel",
      ctaUrl: "https://panel.apazplayer.com",
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? `Échec de l'envoi e-mail : ${error.message}`
            : "Échec de l'envoi e-mail.",
      },
      { status: 502 }
    );
  }

  const emailedAt = new Date().toISOString();
  await admin
    .from("support_messages")
    .update({ emailed_at: emailedAt, emailed_to: ticket.email })
    .eq("id", msgId)
    .eq("ticket_id", ticketId);

  return NextResponse.json({ ok: true, sentTo: ticket.email, emailed_at: emailedAt, emailed_to: ticket.email });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string; msgId: string }> }
) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id: ticketId, msgId } = await context.params;
  if (!ticketId || !msgId) {
    return NextResponse.json({ error: "Paramètres invalides." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const { data: msg } = await admin
    .from("support_messages")
    .select("id, body")
    .eq("id", msgId)
    .eq("ticket_id", ticketId)
    .maybeSingle();

  if (!msg) {
    return NextResponse.json({ error: "Message introuvable." }, { status: 404 });
  }

  const { error } = await admin
    .from("support_messages")
    .delete()
    .eq("id", msgId)
    .eq("ticket_id", ticketId);

  if (error) {
    return NextResponse.json({ error: "Impossible de supprimer le message." }, { status: 500 });
  }

  const nowIso = new Date().toISOString();
  await admin
    .from("support_tickets")
    .update({ updated_at: nowIso })
    .eq("id", ticketId);

  const { attachments } = parseMessageAttachments(msg.body || "");
  if (attachments.length > 0) {
    await deleteSupportAttachments(admin, attachments);
  }

  return NextResponse.json({ ok: true, deletedId: msgId, updated_at: nowIso });
}

import { NextResponse } from "next/server";
import { requirePanelUser } from "@/lib/auth";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import {
  deleteSupportAttachments,
  parseMessageAttachments,
} from "@/lib/support-attachments";

export const runtime = "nodejs";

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

  const { attachments } = parseMessageAttachments(msg.body || "");
  if (attachments.length > 0) {
    await deleteSupportAttachments(admin, attachments);
  }

  return NextResponse.json({ ok: true, deletedId: msgId });
}

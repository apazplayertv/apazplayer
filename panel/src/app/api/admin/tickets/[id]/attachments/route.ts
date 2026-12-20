import { NextResponse } from "next/server";
import { requirePanelUser } from "@/lib/auth";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { uploadSupportAttachment } from "@/lib/support-attachments";

export const runtime = "nodejs";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id: ticketId } = await context.params;
  if (!ticketId || !/^[0-9a-f-]{36}$/i.test(ticketId)) {
    return NextResponse.json({ error: "Ticket invalide." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const { data: ticket } = await admin
    .from("support_tickets")
    .select("id")
    .eq("id", ticketId)
    .maybeSingle();

  if (!ticket) {
    return NextResponse.json({ error: "Ticket introuvable." }, { status: 404 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Requête multipart invalide." }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Aucun fichier fourni." }, { status: 400 });
  }

  try {
    const attachment = await uploadSupportAttachment(admin, ticketId, file);
    return NextResponse.json({ attachment }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message || "Échec de l'upload." },
      { status: 400 }
    );
  }
}

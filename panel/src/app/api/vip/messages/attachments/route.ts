import { NextResponse } from "next/server";
import { createSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";
import { uploadSupportAttachment } from "@/lib/support-attachments";
import { deriveDeviceMemberCode, getVipSession } from "@/lib/vip-auth";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const session = await getVipSession();
  if (!session) {
    return NextResponse.json({ error: "Accès membre requis." }, { status: 401 });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Service indisponible." }, { status: 503 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Requête multipart invalide." }, { status: 400 });
  }

  const ticketId = String(form.get("ticket_id") || "").trim();
  const file = form.get("file");
  if (!ticketId || !/^[0-9a-f-]{36}$/i.test(ticketId)) {
    return NextResponse.json({ error: "Conversation invalide." }, { status: 400 });
  }
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Aucun fichier fourni." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const { data: ticket } = await admin
    .from("support_tickets")
    .select("id, mac_address, subject")
    .eq("id", ticketId)
    .maybeSingle();

  let resolvedMac = session.macAddress;
  if (!resolvedMac && /^APZ-[A-Z2-9]{6}$/i.test(session.code)) {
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
    if (found?.mac_address) resolvedMac = found.mac_address;
  }

  const matchesMac = Boolean(
    resolvedMac &&
      ticket?.mac_address &&
      ticket.mac_address.toUpperCase() === resolvedMac.toUpperCase()
  );
  const matchesCodePrefix = Boolean(
    ticket?.subject?.toUpperCase().startsWith(`[MEMBRE ${session.code.toUpperCase()}]`)
  );

  if (!ticket || (!matchesMac && !matchesCodePrefix)) {
    return NextResponse.json({ error: "Conversation introuvable." }, { status: 404 });
  }

  try {
    const attachment = await uploadSupportAttachment(admin, ticketId, file);
    return NextResponse.json({ attachment }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message || "Échec de l'envoi du fichier." },
      { status: 400 }
    );
  }
}

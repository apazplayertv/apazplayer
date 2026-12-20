import { NextResponse } from "next/server";
import { requirePanelUser } from "@/lib/auth";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { SUPPORT_ATTACHMENTS_BUCKET } from "@/lib/support-attachments";
import { deriveDeviceMemberCode, getVipSession } from "@/lib/vip-auth";

export const runtime = "nodejs";

async function canAccessTicket(
  admin: ReturnType<typeof createSupabaseAdmin>,
  ticketId: string
): Promise<boolean> {
  // 1. Super-Admin can access any attachment
  const adminAuth = await requirePanelUser(["super_admin"]);
  if (!("error" in adminAuth)) return true;

  // 2. VIP member can access attachments belonging to their own ticket
  const session = await getVipSession();
  if (!session) return false;

  const { data: ticket } = await admin
    .from("support_tickets")
    .select("id, mac_address, subject")
    .eq("id", ticketId)
    .maybeSingle();
  if (!ticket) return false;

  const matchesPrefix = ticket.subject
    ?.toUpperCase()
    .startsWith(`[MEMBRE ${session.code.toUpperCase()}]`);
  if (matchesPrefix) return true;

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

  return Boolean(
    resolvedMac &&
      ticket.mac_address &&
      ticket.mac_address.toUpperCase() === resolvedMac.toUpperCase()
  );
}

export async function GET(
  request: Request,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  if (!Array.isArray(path) || path.length < 2) {
    return NextResponse.json({ error: "Chemin invalide." }, { status: 400 });
  }
  const ticketId = decodeURIComponent(path[0]);
  const storagePath = path.map((seg) => decodeURIComponent(seg)).join("/");
  if (storagePath.includes("..") || !/^[0-9a-f-]{36}$/i.test(ticketId)) {
    return NextResponse.json({ error: "Chemin invalide." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const allowed = await canAccessTicket(admin, ticketId);
  if (!allowed) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }

  const { data, error } = await admin.storage
    .from(SUPPORT_ATTACHMENTS_BUCKET)
    .download(storagePath);

  if (error || !data) {
    return NextResponse.json({ error: "Fichier introuvable." }, { status: 404 });
  }

  const url = new URL(request.url);
  const wantDownload = url.searchParams.get("download") === "1";
  const rawName = storagePath.split("/").pop() || "fichier";
  const displayName = rawName.replace(/^[0-9a-f-]{36}_/i, "") || rawName;
  const contentType = data.type || "application/octet-stream";
  const isInlineSafe = contentType.startsWith("image/") || contentType === "application/pdf";

  const bytes = await data.arrayBuffer();
  return new NextResponse(bytes, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `${!wantDownload && isInlineSafe ? "inline" : "attachment"}; filename="${displayName.replace(/"/g, "")}"`,
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

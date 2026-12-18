import { NextResponse } from "next/server";
import { requirePanelUser } from "@/lib/auth";
import { createSupabaseAdmin } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const url = new URL(request.url);
  const status = (url.searchParams.get("status") || "all").trim();
  const admin = createSupabaseAdmin();

  let query = admin
    .from("support_tickets")
    .select(
      "id, ticket_code, email, mac_address, platform, category, subject, status, unread_by_admin, unread_by_user, created_at, updated_at"
    )
    .order("updated_at", { ascending: false })
    .limit(200);

  if (status === "open" || status === "in_progress" || status === "resolved") {
    query = query.eq("status", status);
  }

  const { data: tickets, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const list = tickets || [];
  const unreadCount = list.filter((t) => t.unread_by_admin).length;

  return NextResponse.json({ tickets: list, unread_count: unreadCount });
}

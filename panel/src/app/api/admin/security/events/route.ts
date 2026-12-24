import { NextResponse } from "next/server";
import { requirePanelUser, writeAuditLog } from "@/lib/auth";
import { isMissingTableError } from "@/lib/ip-guard";
import { getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";

export async function DELETE(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const url = new URL(request.url);
  const olderThanDays = Math.min(365, Math.max(0, Number(url.searchParams.get("days") || 7)));
  const admin = createSupabaseAdmin();

  const query = admin.from("ip_guard_events").delete();
  const cutoff = new Date(Date.now() - olderThanDays * 24 * 3600_000).toISOString();
  const { error } = olderThanDays === 0 ? await query.not("id", "is", null) : await query.lt("created_at", cutoff);

  if (error) {
    if (isMissingTableError(error)) {
      return NextResponse.json(
        { error: "Migration Supabase 021_ip_guard.sql non encore exécutée." },
        { status: 503 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await writeAuditLog({
    actorId: auth.profile.id,
    actorRole: auth.profile.role,
    action: "admin.security.events_purged",
    targetType: "ip_guard_events",
    targetId: String(olderThanDays),
    metadata: { older_than_days: olderThanDays },
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ ok: true, older_than_days: olderThanDays });
}

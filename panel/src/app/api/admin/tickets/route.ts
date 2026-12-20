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

  const [ticketsRes, unreadRes, vipAuditRes] = await Promise.all([
    query,
    admin
      .from("support_tickets")
      .select("id", { count: "exact", head: true })
      .eq("unread_by_admin", true),
    admin
      .from("audit_logs")
      .select("action, target_id, metadata, created_at")
      .in("action", ["vip.member_login", "vip.code_login", "vip.member_ping"])
      .order("created_at", { ascending: false })
      .limit(1000),
  ]);

  if (ticketsRes.error) {
    return NextResponse.json({ error: ticketsRes.error.message }, { status: 500 });
  }

  const list = ticketsRes.data || [];
  const macs = Array.from(
    new Set(
      list
        .map((t) => (t.mac_address ? String(t.mac_address).toUpperCase() : ""))
        .filter(Boolean)
    )
  );

  // Build latest VIP login/ping maps by MAC, device_id, and member code
  // Note: vip.member_login stores metadata.mac + target_id (deviceId) + metadata.code,
  // while vip.member_ping stores metadata.mac / metadata.mac_address + metadata.code.
  const vipByMac = new Map<string, { lastAt: string; count: number }>();
  const vipByDeviceId = new Map<string, { lastAt: string; count: number }>();
  const vipByCode = new Map<string, { lastAt: string; count: number }>();

  const recordVipHit = (
    map: Map<string, { lastAt: string; count: number }>,
    key: string,
    createdAt: string,
    isPing: boolean
  ) => {
    const prev = map.get(key);
    if (!prev) {
      map.set(key, { lastAt: createdAt, count: isPing ? 0 : 1 });
    } else {
      if (createdAt > prev.lastAt) prev.lastAt = createdAt;
      if (!isPing) prev.count += 1;
    }
  };

  for (const row of vipAuditRes.data || []) {
    const meta = (row.metadata || {}) as Record<string, unknown>;
    const isPing = row.action === "vip.member_ping";
    const rawMac =
      (typeof meta.mac === "string" && meta.mac.trim()) ||
      (typeof meta.mac_address === "string" && meta.mac_address.trim()) ||
      "";
    const rawCode =
      (typeof meta.code === "string" && meta.code.trim()) ||
      (typeof meta.member_code === "string" && meta.member_code.trim()) ||
      "";
    const devId = row.target_id ? String(row.target_id) : "";

    if (rawMac) recordVipHit(vipByMac, rawMac.toUpperCase(), row.created_at, isPing);
    if (devId && row.action !== "vip.code_login") {
      recordVipHit(vipByDeviceId, devId, row.created_at, isPing);
    }
    if (rawCode) recordVipHit(vipByCode, rawCode.toUpperCase(), row.created_at, isPing);
  }

  // Fetch matching devices for app last_seen_at & local_sources_count
  const deviceByMac = new Map<
    string,
    { id: string; last_seen_at: string | null; status: string | null; local_sources_count: number }
  >();
  if (macs.length > 0) {
    const { data: devs } = await admin
      .from("devices")
      .select("id, mac_address, last_seen_at, status, local_sources_count")
      .in("mac_address", macs);
    for (const d of devs || []) {
      if (d.mac_address) {
        deviceByMac.set(String(d.mac_address).toUpperCase(), {
          id: d.id,
          last_seen_at: d.last_seen_at || null,
          status: d.status || null,
          local_sources_count: Number(d.local_sources_count || 0),
        });
      }
    }
  }

  const enriched = list.map((t) => {
    const mac = t.mac_address ? String(t.mac_address).toUpperCase() : "";
    const dev = mac ? deviceByMac.get(mac) : undefined;
    const codeFromSubject =
      typeof t.subject === "string"
        ? (t.subject.match(/\[Membre\s+(APZ-[A-Z0-9]+)\]/i)?.[1] || "").toUpperCase()
        : "";
    const codeFromEmail =
      typeof t.email === "string" && t.email.toLowerCase().endsWith("@member.apazplayer.local")
        ? t.email.split("@")[0].toUpperCase()
        : "";
    const memberCode = codeFromSubject || codeFromEmail;

    // Pick the most recent VIP timestamp across MAC, deviceId, and memberCode
    const candidates = [
      mac ? vipByMac.get(mac) : undefined,
      dev?.id ? vipByDeviceId.get(dev.id) : undefined,
      memberCode ? vipByCode.get(memberCode) : undefined,
    ].filter((c): c is { lastAt: string; count: number } => Boolean(c));

    let bestVip: { lastAt: string; count: number } | undefined;
    for (const c of candidates) {
      if (!bestVip || c.lastAt > bestVip.lastAt) {
        bestVip = { lastAt: c.lastAt, count: Math.max(bestVip?.count || 0, c.count) };
      }
    }

    // Fallback: if this ticket was created from the VIP Member Area, the member was at least seen at ticket.created_at
    const isMemberTicket =
      Boolean(memberCode) ||
      (typeof t.ticket_code === "string" && t.ticket_code.toUpperCase().startsWith("MEM-"));
    const vipLastAt = bestVip?.lastAt || (isMemberTicket ? t.created_at : null);

    return {
      ...t,
      presence:
        vipLastAt || dev
          ? {
              vip_last_login_at: vipLastAt,
              vip_login_count: bestVip?.count || (isMemberTicket ? 1 : 0),
              app_last_seen_at: dev?.last_seen_at || null,
              device_status: dev?.status || null,
              playlists_count: dev?.local_sources_count || 0,
            }
          : null,
    };
  });

  const unreadCount = unreadRes.count ?? list.filter((t) => t.unread_by_admin).length;
  return NextResponse.json({ tickets: enriched, unread_count: unreadCount });
}

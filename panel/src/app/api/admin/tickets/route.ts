import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { requirePanelUser, writeAuditLog } from "@/lib/auth";
import { hashSecret, normalizeMac } from "@/lib/crypto";
import { extractDeviceContact, type DeviceContact } from "@/lib/device-contact";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { deriveDeviceMemberCode } from "@/lib/vip-auth";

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

  // Fetch matching devices for app last_seen_at, local_sources_count & member contact
  const deviceByMac = new Map<
    string,
    {
      id: string;
      last_seen_at: string | null;
      status: string | null;
      local_sources_count: number;
      country_code: string | null;
      contact: DeviceContact;
    }
  >();
  if (macs.length > 0) {
    const { data: devs } = await admin
      .from("devices")
      .select(
        "id, mac_address, last_seen_at, status, local_sources_count, country_code, note, contact_email, contact_name, contact_phone, contact_updated_at"
      )
      .in("mac_address", macs);
    for (const d of (devs || []) as Array<Record<string, unknown>>) {
      const dMac = typeof d.mac_address === "string" ? d.mac_address : "";
      if (dMac) {
        deviceByMac.set(dMac.toUpperCase(), {
          id: String(d.id || ""),
          last_seen_at: typeof d.last_seen_at === "string" ? d.last_seen_at : null,
          status: typeof d.status === "string" ? d.status : null,
          local_sources_count: Number(d.local_sources_count || 0),
          country_code:
            typeof d.country_code === "string" && /^[A-Z]{2}$/i.test(d.country_code.trim())
              ? d.country_code.trim().toUpperCase()
              : null,
          contact: extractDeviceContact(d),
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
      contact: dev?.contact
        ? {
            email: dev.contact.email,
            phone: dev.contact.phone,
            name: dev.contact.name,
          }
        : null,
      presence:
        vipLastAt || dev
          ? {
              vip_last_login_at: vipLastAt,
              vip_login_count: bestVip?.count || (isMemberTicket ? 1 : 0),
              app_last_seen_at: dev?.last_seen_at || null,
              device_status: dev?.status || null,
              playlists_count: dev?.local_sources_count || 0,
              country_code: dev?.country_code || null,
            }
          : null,
    };
  });

  const unreadCount = unreadRes.count ?? list.filter((t) => t.unread_by_admin).length;
  return NextResponse.json({ tickets: enriched, unread_count: unreadCount });
}

function mapPlatform(platform?: string | null): string {
  const allowed = new Set(["windows", "macos", "android", "android_tv", "ps5", "tizen", "webos", "other"]);
  return platform && allowed.has(platform) ? platform : "other";
}

export async function POST(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: { device_id?: string; subject?: string; message?: string; open_only?: boolean };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }

  const deviceId = String(body.device_id || "").trim();
  const openOnly = Boolean(body.open_only);
  const message = String(body.message || "").trim().slice(0, 4000);
  const customSubject = String(body.subject || "").trim().slice(0, 100);

  if (!/^[0-9a-f-]{36}$/i.test(deviceId)) {
    return NextResponse.json({ error: "Appareil invalide." }, { status: 400 });
  }
  if (!openOnly && message.length < 2) {
    return NextResponse.json({ error: "Le message est trop court." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const { data: devRow, error: devErr } = await admin
    .from("devices")
    .select("*")
    .eq("id", deviceId)
    .maybeSingle();

  if (devErr || !devRow) {
    return NextResponse.json({ error: "Appareil introuvable." }, { status: 404 });
  }

  const dev = devRow as Record<string, unknown>;
  const rawMac = typeof dev.mac_address === "string" ? dev.mac_address : "";
  const mac = rawMac ? normalizeMac(rawMac) : null;
  const memberCode = mac ? deriveDeviceMemberCode(mac) : "";
  const platform = mapPlatform(typeof dev.platform === "string" ? dev.platform : null);
  const contact = extractDeviceContact(dev);
  const nowIso = new Date().toISOString();

  // Check if an open/in_progress thread already exists for this member
  const lookups = [];
  if (mac) {
    lookups.push(
      admin
        .from("support_tickets")
        .select("id, ticket_code, subject, status, updated_at")
        .ilike("mac_address", mac)
        .in("status", ["open", "in_progress"])
        .order("updated_at", { ascending: false })
        .limit(1)
    );
  }
  if (memberCode) {
    lookups.push(
      admin
        .from("support_tickets")
        .select("id, ticket_code, subject, status, updated_at")
        .ilike("subject", `[Membre ${memberCode}]%`)
        .in("status", ["open", "in_progress"])
        .order("updated_at", { ascending: false })
        .limit(1)
    );
  }

  let existingTicket: { id: string; ticket_code: string; subject: string; status: string; updated_at: string } | null = null;
  if (lookups.length > 0) {
    const results = await Promise.all(lookups);
    for (const r of results) {
      const row = r.data?.[0];
      if (row && (!existingTicket || (row.updated_at || "") > (existingTicket.updated_at || ""))) {
        existingTicket = row;
      }
    }
  }

  if (existingTicket) {
    if (openOnly) {
      return NextResponse.json({
        ok: true,
        created: false,
        ticket: {
          id: existingTicket.id,
          ticket_code: existingTicket.ticket_code,
          subject: existingTicket.subject,
          status: existingTicket.status,
        },
      });
    }
    const { error: msgErr } = await admin.from("support_messages").insert({
      ticket_id: existingTicket.id,
      sender: "admin",
      body: message,
    });
    if (msgErr) {
      return NextResponse.json({ error: "Impossible d'envoyer le message." }, { status: 500 });
    }
    await admin
      .from("support_tickets")
      .update({
        unread_by_user: true,
        unread_by_admin: false,
        updated_at: nowIso,
      })
      .eq("id", existingTicket.id);

    await writeAuditLog({
      actorId: auth.profile.id,
      actorRole: auth.profile.role,
      action: "admin.ticket.vip_message_sent",
      targetType: "support_ticket",
      targetId: existingTicket.id,
      metadata: { device_id: deviceId, mac, member_code: memberCode, created: false },
    });

    return NextResponse.json({
      ok: true,
      created: false,
      ticket: {
        id: existingTicket.id,
        ticket_code: existingTicket.ticket_code,
        subject: existingTicket.subject,
        status: existingTicket.status,
      },
    });
  }

  // Resolve best contact email for the new ticket
  let email = (contact.email || "").trim().toLowerCase();
  if (!email) {
    const [payRes, bonusRes] = await Promise.all([
      admin
        .from("payments")
        .select("customer_email")
        .eq("device_id", deviceId)
        .not("customer_email", "is", null)
        .order("created_at", { ascending: false })
        .limit(1),
      mac
        ? admin
            .from("vip_bonus_claims")
            .select("contact_email")
            .ilike("mac_address", mac)
            .order("claimed_at", { ascending: false })
            .limit(1)
        : Promise.resolve({ data: [] }),
    ]);
    const payEmail = payRes.data?.[0]?.customer_email;
    const bonusEmail = bonusRes.data?.[0]?.contact_email;
    email = String(payEmail || bonusEmail || "").trim().toLowerCase();
  }
  const ticketEmail = email || `${(memberCode || "vip").toLowerCase()}@member.apazplayer.local`;
  const ticketCode = `MEM-${crypto.randomInt(10000, 99999)}`;
  const accessTokenHash = hashSecret(crypto.randomBytes(24).toString("hex"));
  const subjectPrefix = memberCode ? `[Membre ${memberCode}] ` : "";
  const subject = `${subjectPrefix}${customSubject || "Message de l'équipe"}`.slice(0, 140);

  const { data: ticket, error: tktErr } = await admin
    .from("support_tickets")
    .insert({
      ticket_code: ticketCode,
      access_token_hash: accessTokenHash,
      email: ticketEmail,
      mac_address: mac,
      platform,
      category: "support",
      subject,
      status: "open",
      unread_by_admin: false,
      unread_by_user: !openOnly,
    })
    .select("id, ticket_code, subject, status")
    .single();

  if (tktErr || !ticket) {
    return NextResponse.json({ error: "Impossible de créer la conversation VIP." }, { status: 500 });
  }

  if (!openOnly) {
    const { error: msgErr } = await admin.from("support_messages").insert({
      ticket_id: ticket.id,
      sender: "admin",
      body: message,
    });
    if (msgErr) {
      return NextResponse.json({ error: "Conversation créée mais envoi du message impossible." }, { status: 500 });
    }
  }

  await writeAuditLog({
    actorId: auth.profile.id,
    actorRole: auth.profile.role,
    action: openOnly ? "admin.ticket.vip_thread_opened" : "admin.ticket.vip_message_sent",
    targetType: "support_ticket",
    targetId: ticket.id,
    metadata: { device_id: deviceId, mac, member_code: memberCode, created: true },
  });

  return NextResponse.json({
    ok: true,
    created: true,
    ticket,
  });
}

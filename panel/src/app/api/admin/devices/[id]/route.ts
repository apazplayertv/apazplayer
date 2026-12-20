import { NextResponse } from "next/server";
import { requirePanelUser } from "@/lib/auth";
import { computeEffectiveLicense } from "@/lib/crypto";
import { extractDeviceContact, stripContactFromNote } from "@/lib/device-contact";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import type { DeviceRow } from "@/lib/types";
import { deriveDeviceMemberCode } from "@/lib/vip-auth";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "Identifiant d'appareil invalide." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();

  const baseSelect =
    "id, app_id, mac_address, platform, app_version, country_code, city, device_model, handshake_count, local_sources_count, local_xtream_count, local_m3u_count, status, trial_starts_at, trial_ends_at, license_activated_at, license_expires_at, managed_by_reseller_id, note, transfer_count, playlists_version, last_seen_at, created_at";
  let { data: rawDevice, error: devErr } = await admin
    .from("devices")
    .select(`${baseSelect}, contact_email, contact_name, contact_phone, contact_updated_at`)
    .eq("id", id)
    .maybeSingle();
  if (devErr && /contact_/i.test(devErr.message || "")) {
    const retry = await admin.from("devices").select(baseSelect).eq("id", id).maybeSingle();
    rawDevice = retry.data as typeof rawDevice;
    devErr = retry.error;
  }

  if (devErr) {
    return NextResponse.json(
      { error: "Impossible de charger l'appareil." },
      { status: 500 }
    );
  }
  if (!rawDevice) {
    return NextResponse.json({ error: "Appareil introuvable." }, { status: 404 });
  }

  const d = rawDevice as unknown as DeviceRow;
  const eff = computeEffectiveLicense(d, new Date());

  const [playlistsRes, paymentsByDeviceRes, ticketsByMacRes] = await Promise.all([
    admin
      .from("device_playlists")
      .select("id, name, type, host_preview, is_locked_by_reseller, sort_order, created_at")
      .eq("device_id", d.id)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false }),
    admin
      .from("payments")
      .select(
        "id, provider, kind, amount_cents, currency, status, credits_amount, device_id, customer_email, metadata, created_at, completed_at"
      )
      .eq("device_id", d.id)
      .order("created_at", { ascending: false })
      .limit(30),
    d.mac_address
      ? admin
          .from("support_tickets")
          .select("id, ticket_code, email, mac_address, category, subject, status, unread_by_admin, created_at, updated_at")
          .ilike("mac_address", d.mac_address)
          .order("updated_at", { ascending: false })
          .limit(10)
      : Promise.resolve({ data: [] }),
  ]);

  const playlists = playlistsRes.data || [];
  const payments = paymentsByDeviceRes.data || [];
  const memberContact = extractDeviceContact(rawDevice as unknown as Record<string, unknown>);
  const customerEmail =
    memberContact.email ||
    payments.find((p) => p.status === "completed" && p.customer_email)?.customer_email ||
    payments.find((p) => p.customer_email)?.customer_email ||
    null;

  const targetIds = Array.from(
    new Set([d.id, ...payments.map((p) => p.id)])
  );

  const [ticketsByEmailRes, vipByEmailRes, vipByMacRes, auditsRes] = await Promise.all([
    customerEmail
      ? admin
          .from("support_tickets")
          .select("id, ticket_code, email, mac_address, category, subject, status, unread_by_admin, created_at, updated_at")
          .ilike("email", customerEmail)
          .order("updated_at", { ascending: false })
          .limit(10)
      : Promise.resolve({ data: [] }),
    customerEmail
      ? admin
          .from("vip_access_codes")
          .select("id, code, label, uses_count, max_uses, expires_at, revoked, last_used_at, created_at")
          .ilike("label", `%${customerEmail}%`)
          .order("created_at", { ascending: false })
          .limit(5)
      : Promise.resolve({ data: [] }),
    d.mac_address
      ? admin
          .from("vip_access_codes")
          .select("id, code, label, uses_count, max_uses, expires_at, revoked, last_used_at, created_at")
          .ilike("label", `%${d.mac_address}%`)
          .order("created_at", { ascending: false })
          .limit(5)
      : Promise.resolve({ data: [] }),
    targetIds.length > 0
      ? admin
          .from("audit_logs")
          .select("id, action, target_type, target_id, metadata, created_at")
          .in("target_id", targetIds)
          .order("created_at", { ascending: false })
          .limit(30)
      : Promise.resolve({ data: [] }),
  ]);

  // Deduplicate tickets & VIP codes
  interface TicketRow {
    id: string;
    ticket_code: string;
    email: string;
    mac_address: string | null;
    category: string;
    subject: string;
    status: string;
    unread_by_admin: boolean;
    created_at: string;
    updated_at: string;
  }
  interface VipCodeRow {
    id: string;
    code: string;
    label: string;
    uses_count: number;
    max_uses: number | null;
    expires_at: string | null;
    revoked: boolean;
    last_used_at: string | null;
    created_at: string;
  }

  const ticketMap = new Map<string, TicketRow>();
  for (const t of [
    ...((ticketsByMacRes.data || []) as TicketRow[]),
    ...((ticketsByEmailRes.data || []) as TicketRow[]),
  ]) {
    if (t && !ticketMap.has(t.id)) ticketMap.set(t.id, t);
  }
  const tickets = Array.from(ticketMap.values()).sort((a, b) =>
    (b.updated_at || "").localeCompare(a.updated_at || "")
  );

  const vipMap = new Map<string, VipCodeRow>();
  for (const v of [
    ...((vipByEmailRes.data || []) as VipCodeRow[]),
    ...((vipByMacRes.data || []) as VipCodeRow[]),
  ]) {
    if (v && !vipMap.has(v.id)) vipMap.set(v.id, v);
  }
  const vipCodes = Array.from(vipMap.values()).sort((a, b) =>
    (b.created_at || "").localeCompare(a.created_at || "")
  );

  const auditEvents = auditsRes.data || [];
  const welcomeSentAt =
    auditEvents.find((a) => a.action === "admin.payment.welcome_email")?.created_at || null;
  const vipInviteSentAt =
    auditEvents.find((a) => a.action === "admin.payment.vip_invite")?.created_at || null;
  const customEmailSentAt =
    auditEvents.find((a) => a.action === "admin.payment.custom_email")?.created_at || null;
  const vipLogins = auditEvents.filter((a) => a.action === "vip.member_login");
  const vipLastLoginAt = vipLogins[0]?.created_at || null;

  return NextResponse.json({
    device: {
      ...d,
      note: stripContactFromNote(d.note),
      member_code: d.mac_address ? deriveDeviceMemberCode(d.mac_address) : null,
      playlists_count: playlists.length,
      local_sources_count: Number(d.local_sources_count || 0),
      local_xtream_count: Number(d.local_xtream_count || 0),
      local_m3u_count: Number(d.local_m3u_count || 0),
      effective_status: eff.status,
      days_remaining: eff.daysRemaining,
    },
    customer_email: customerEmail,
    member_contact: {
      email: memberContact.email || customerEmail,
      name: memberContact.name,
      phone: memberContact.phone,
    },
    playlists,
    payments,
    tickets,
    vip_codes: vipCodes,
    comms: {
      welcome_sent_at: welcomeSentAt,
      vip_invite_sent_at: vipInviteSentAt,
      custom_email_sent_at: customEmailSentAt,
    },
    vip_activity: {
      login_count: vipLogins.length,
      last_login_at: vipLastLoginAt,
    },
  });
}

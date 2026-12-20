import { NextResponse } from "next/server";
import { computeEffectiveLicense, decryptString } from "@/lib/crypto";
import { extractDeviceContact } from "@/lib/device-contact";
import { createSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";
import type { DeviceRow } from "@/lib/types";
import { deriveDeviceMemberCode, getVipSession } from "@/lib/vip-auth";

export const runtime = "nodejs";

export async function GET() {
  const session = await getVipSession();
  if (!session) {
    return NextResponse.json({ error: "Accès membre requis." }, { status: 401 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      code: session.code,
      device: null,
      unread_messages: 0,
      tickets_count: 0,
    });
  }

  const admin = createSupabaseAdmin();

  let rawDevice: Record<string, unknown> | null = null;
  const baseSelect =
    "id, app_id, mac_address, device_key_enc, device_key_iv, device_key_tag, platform, app_version, status, trial_starts_at, trial_ends_at, license_activated_at, license_expires_at, local_sources_count, local_xtream_count, local_m3u_count, last_seen_at, note";
  const fullSelect = `${baseSelect}, contact_email, contact_name, contact_phone, contact_updated_at`;
  if (session.deviceId) {
    let { data, error } = await admin.from("devices").select(fullSelect).eq("id", session.deviceId).maybeSingle();
    if (error && /contact_/i.test(error.message || "")) {
      const retry = await admin.from("devices").select(baseSelect).eq("id", session.deviceId).maybeSingle();
      data = retry.data as typeof data;
    }
    if (data) rawDevice = data as Record<string, unknown>;
  } else if (session.macAddress) {
    let { data, error } = await admin.from("devices").select(fullSelect).eq("mac_address", session.macAddress).maybeSingle();
    if (error && /contact_/i.test(error.message || "")) {
      const retry = await admin.from("devices").select(baseSelect).eq("mac_address", session.macAddress).maybeSingle();
      data = retry.data as typeof data;
    }
    if (data) rawDevice = data as Record<string, unknown>;
  } else if (/^APZ-[A-Z2-9]{6}$/i.test(session.code)) {
    let { data: candidates, error } = await admin
      .from("devices")
      .select(fullSelect)
      .neq("status", "banned")
      .order("last_seen_at", { ascending: false })
      .limit(5000);
    if (error && /contact_/i.test(error.message || "")) {
      const retry = await admin
        .from("devices")
        .select(baseSelect)
        .neq("status", "banned")
        .order("last_seen_at", { ascending: false })
        .limit(5000);
      candidates = retry.data as typeof candidates;
    }
    const normCode = session.code.toUpperCase();
    const found = (candidates || []).find(
      (c) => c.mac_address && deriveDeviceMemberCode(c.mac_address) === normCode
    );
    if (found) rawDevice = found as Record<string, unknown>;
  }

  let deviceInfo: Record<string, unknown> | null = null;
  let customerEmail: string | null = null;
  let packVouchers: Array<{
    code: string;
    plan: string;
    redeemed_at: string | null;
    created_at: string;
  }> = [];
  let unreadMessages = 0;
  let ticketsCount = 0;

  const { data: byCodeTickets } = await admin
    .from("support_tickets")
    .select("id, unread_by_user")
    .ilike("subject", `[Membre ${session.code}]%`);
  const ticketMap = new Map<string, boolean>();
  for (const t of byCodeTickets || []) {
    ticketMap.set(t.id, Boolean(t.unread_by_user));
  }

  if (rawDevice) {
    const d = rawDevice as unknown as DeviceRow;
    const eff = computeEffectiveLicense(d, new Date());

    const [plRes, payRes, tktRes] = await Promise.all([
      admin.from("device_playlists").select("id", { count: "exact", head: true }).eq("device_id", d.id),
      admin
        .from("payments")
        .select("id, customer_email")
        .eq("device_id", d.id)
        .eq("status", "completed")
        .order("created_at", { ascending: false })
        .limit(10),
      admin
        .from("support_tickets")
        .select("id, unread_by_user")
        .ilike("mac_address", d.mac_address),
    ]);

    const completedPays = payRes.data || [];
    const savedContact = extractDeviceContact(rawDevice);
    customerEmail = savedContact.email || completedPays.find((p) => p.customer_email)?.customer_email || null;
    if (completedPays.length > 0) {
      const noteTags = completedPays.map((p) => `pack:${p.id}`);
      const { data: vRows } = await admin
        .from("vouchers")
        .select("code, plan, redeemed_at, created_at")
        .in("note", noteTags)
        .order("created_at", { ascending: true });
      packVouchers = vRows || [];
    }
    for (const t of tktRes.data || []) {
      ticketMap.set(t.id, Boolean(t.unread_by_user));
    }

    let portalUrl = "/portal";
    if (d.device_key_enc && d.device_key_iv && d.device_key_tag) {
      try {
        const plainKey = decryptString(d.device_key_enc, d.device_key_iv, d.device_key_tag);
        portalUrl = `/portal?mac=${encodeURIComponent(d.mac_address)}&key=${encodeURIComponent(plainKey)}`;
      } catch {
        portalUrl = "/portal";
      }
    }

    deviceInfo = {
      id: d.id,
      mac_address: d.mac_address,
      platform: d.platform,
      app_version: d.app_version,
      effective_status: eff.status,
      days_remaining: eff.daysRemaining,
      trial_ends_at: d.trial_ends_at,
      license_expires_at: d.license_expires_at,
      playlists_count: plRes.count || 0,
      local_sources_count: Number(d.local_sources_count || 0),
      portal_url: portalUrl,
    };
  }

  ticketsCount = ticketMap.size;
  for (const unread of ticketMap.values()) {
    if (unread) unreadMessages++;
  }

  const savedContact = extractDeviceContact(rawDevice);
  const contact = {
    email: savedContact.email || customerEmail || null,
    name: savedContact.name || null,
    phone: savedContact.phone || null,
  };

  return NextResponse.json({
    code: session.code,
    customer_email: customerEmail,
    contact,
    device: deviceInfo,
    pack_vouchers: packVouchers,
    unread_messages: unreadMessages,
    tickets_count: ticketsCount,
  });
}

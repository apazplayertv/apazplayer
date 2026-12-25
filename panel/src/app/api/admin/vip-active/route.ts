import { NextResponse } from "next/server";
import { requirePanelUser } from "@/lib/auth";
import { extractDeviceContact, stripContactFromNote } from "@/lib/device-contact";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { getExcludedVipTestIps, isExcludedVipTestIp } from "@/lib/vip-analytics-filters";
import { deriveDeviceMemberCode } from "@/lib/vip-auth";
import { resolveVipPassMaps, type VipPassInfo, type VipPassPlan } from "@/lib/vip-pass";

export const runtime = "nodejs";

export type ActiveVipTier = "24h" | VipPassPlan;

export interface ActiveVipEntry {
  key: string;
  tier: ActiveVipTier;
  label: string;
  source: "bonus" | "manual" | "stripe" | "boutique";
  device_id: string | null;
  mac_address: string | null;
  member_code: string | null;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  platform: string | null;
  app_version: string | null;
  country_code: string | null;
  city: string | null;
  activated_at: string;
  expires_at: string | null;
  duration_hours: number | null;
  last_seen_at: string | null;
  online_now: boolean;
  vip_last_login_at: string | null;
  vip_online_now: boolean;
}

interface DeviceMetaRow {
  id: string;
  mac_address: string | null;
  member_code: string | null;
  platform: string | null;
  app_version: string | null;
  country_code: string | null;
  city: string | null;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  note: string | null;
  last_seen_at: string | null;
}

const ONLINE_WINDOW_MS = 15 * 60_000;

function isOnlineNow(lastSeenAt: string | null | undefined, nowMs: number): boolean {
  if (!lastSeenAt) return false;
  const ts = Date.parse(lastSeenAt);
  return Number.isFinite(ts) && nowMs - ts <= ONLINE_WINDOW_MS;
}

const TIER_ORDER: Record<ActiveVipTier, number> = {
  "24h": 0,
  "48h": 1,
  "1m": 2,
  "3m": 3,
  "6m": 4,
  "12m": 5,
};

export async function GET() {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = createSupabaseAdmin();
  const now = new Date();
  const nowMs = now.getTime();
  const nowIso = now.toISOString();

  const [bonusActiveRes, auditsRes, paymentsRes, vipLoginsRes, vipEventsRes] = await Promise.all([
    admin
      .from("vip_bonus_claims")
      .select(
        "id, device_id, mac_address, member_code, contact_name, contact_email, contact_phone, lang, duration_hours, activated_at, ends_at"
      )
      .eq("status", "active")
      .not("ends_at", "is", null)
      .gt("ends_at", nowIso)
      .order("ends_at", { ascending: true })
      .limit(200),
    admin
      .from("audit_logs")
      .select("action, target_id, metadata, created_at")
      .in("action", [
        "vip.stripe_paid",
        "boutique.order_paid",
        "admin.device.set_vip_pass",
      ])
      .order("created_at", { ascending: false })
      .limit(1000),
    admin
      .from("payments")
      .select("id, provider, status, device_id, customer_email, metadata, created_at, completed_at")
      .eq("status", "completed")
      .order("created_at", { ascending: false })
      .limit(500),
    admin
      .from("audit_logs")
      .select("target_id, metadata, ip_address, created_at")
      .eq("action", "vip.member_login")
      .order("created_at", { ascending: false })
      .limit(500),
    admin
      .from("vip_analytics_events")
      .select("device_id, mac_address, ip_address, created_at")
      .eq("is_authenticated", true)
      .order("created_at", { ascending: false })
      .limit(500),
  ]);

  const excludedVipTestIps = getExcludedVipTestIps();
  const vipLastByDeviceId = new Map<string, string>();
  const vipLastByMac = new Map<string, string>();

  const recordVipSeen = (devId: string | null, mac: string | null, createdAt: string | null) => {
    if (!createdAt) return;
    if (devId) {
      const prev = vipLastByDeviceId.get(devId);
      if (!prev || createdAt > prev) vipLastByDeviceId.set(devId, createdAt);
    }
    if (mac) {
      const norm = mac.trim().toUpperCase();
      if (norm) {
        const prev = vipLastByMac.get(norm);
        if (!prev || createdAt > prev) vipLastByMac.set(norm, createdAt);
      }
    }
  };

  if (!vipLoginsRes.error) {
    for (const row of vipLoginsRes.data || []) {
      if (isExcludedVipTestIp(row.ip_address, excludedVipTestIps)) continue;
      const meta = (row.metadata || {}) as Record<string, unknown>;
      const devId = row.target_id ? String(row.target_id) : null;
      const mac = typeof meta.mac === "string" ? meta.mac : null;
      recordVipSeen(devId, mac, row.created_at);
    }
  }

  if (!vipEventsRes.error) {
    for (const row of vipEventsRes.data || []) {
      if (isExcludedVipTestIp(row.ip_address, excludedVipTestIps)) continue;
      recordVipSeen(
        row.device_id ? String(row.device_id) : null,
        row.mac_address ? String(row.mac_address) : null,
        row.created_at
      );
    }
  }

  const resolveVipLastSeen = (devId: string | null, mac: string | null): string | null => {
    const byId = devId ? vipLastByDeviceId.get(devId) || null : null;
    const byMac = mac ? vipLastByMac.get(mac.trim().toUpperCase()) || null : null;
    if (byId && byMac) return byId > byMac ? byId : byMac;
    return byId || byMac || null;
  };

  const vipPassMaps = resolveVipPassMaps({
    audits: auditsRes.data || [],
    payments: paymentsRes.data || [],
    nowMs,
  });

  // Collect all device IDs and MACs to enrich in parallel
  const neededDeviceIds = new Set<string>();
  const neededMacs = new Set<string>();

  const bonusRows = bonusActiveRes.error ? [] : bonusActiveRes.data || [];
  for (const b of bonusRows) {
    if (b.device_id) neededDeviceIds.add(String(b.device_id));
    if (b.mac_address) neededMacs.add(String(b.mac_address).trim().toUpperCase());
  }
  for (const devId of vipPassMaps.byDeviceId.keys()) {
    if (/^[0-9a-f-]{36}$/i.test(devId)) neededDeviceIds.add(devId);
  }
  for (const mac of vipPassMaps.byMac.keys()) {
    if (mac) neededMacs.add(mac.toUpperCase());
  }

  const deviceById = new Map<string, DeviceMetaRow>();
  const deviceByMac = new Map<string, DeviceMetaRow>();

  const deviceQueries = [];
  const devIdArr = Array.from(neededDeviceIds);
  const macArr = Array.from(neededMacs);

  for (let i = 0; i < devIdArr.length; i += 200) {
    deviceQueries.push(
      admin
        .from("devices")
        .select(
          "id, mac_address, member_code, platform, app_version, country_code, city, contact_name, contact_email, contact_phone, note, last_seen_at"
        )
        .in("id", devIdArr.slice(i, i + 200))
    );
  }
  for (let i = 0; i < macArr.length; i += 200) {
    deviceQueries.push(
      admin
        .from("devices")
        .select(
          "id, mac_address, member_code, platform, app_version, country_code, city, contact_name, contact_email, contact_phone, note, last_seen_at"
        )
        .in("mac_address", macArr.slice(i, i + 200))
    );
  }

  if (deviceQueries.length > 0) {
    const results = await Promise.all(deviceQueries);
    for (const r of results) {
      for (const row of (r.data || []) as DeviceMetaRow[]) {
        deviceById.set(row.id, row);
        if (row.mac_address) deviceByMac.set(row.mac_address.trim().toUpperCase(), row);
      }
    }
  }

  // Fallback customer email from completed payments for 3m/6m/12m passes
  const paymentEmailByDeviceId = new Map<string, string>();
  const paymentEmailByMac = new Map<string, string>();
  for (const p of paymentsRes.data || []) {
    if (typeof p.customer_email !== "string" || !p.customer_email.trim()) continue;
    const email = p.customer_email.trim();
    if (p.device_id && !paymentEmailByDeviceId.has(String(p.device_id))) {
      paymentEmailByDeviceId.set(String(p.device_id), email);
    }
    const meta = (p.metadata || {}) as Record<string, unknown>;
    const metaMac =
      typeof meta.mac_address === "string" ? meta.mac_address.trim().toUpperCase() : "";
    if (metaMac && !paymentEmailByMac.has(metaMac)) {
      paymentEmailByMac.set(metaMac, email);
    }
  }

  // Deduplicate by canonical key (device_id if known, else uppercase MAC).
  // Long-term passes (3m/6m/12m) take precedence over 24h bonus if both are active on the same device.
  const entriesByKey = new Map<string, ActiveVipEntry>();

  const upsertLongPass = (
    info: VipPassInfo,
    devId: string | null,
    macHint: string | null
  ) => {
    const dev =
      (devId ? deviceById.get(devId) : undefined) ||
      (macHint ? deviceByMac.get(macHint.toUpperCase()) : undefined) ||
      null;
    const mac = dev?.mac_address?.trim().toUpperCase() || macHint?.trim().toUpperCase() || null;
    const canonicalKey = dev?.id ? `dev:${dev.id}` : mac ? `mac:${mac}` : devId ? `dev:${devId}` : "";
    if (!canonicalKey) return;

    const existing = entriesByKey.get(canonicalKey);
    if (existing && existing.tier !== "24h") {
      // Keep the pass with the later expiry (or longer duration)
      const prevExp = existing.expires_at ? Date.parse(existing.expires_at) : Infinity;
      const nextExp = info.expires_at ? Date.parse(info.expires_at) : Infinity;
      if (nextExp <= prevExp) return;
    }

    const contact = dev ? extractDeviceContact(dev as unknown as Record<string, unknown>) : { name: null, email: null, phone: null };
    const cleanNote = dev?.note ? stripContactFromNote(dev.note).trim() : "";
    const fallbackEmail =
      (dev?.id ? paymentEmailByDeviceId.get(dev.id) : undefined) ||
      (mac ? paymentEmailByMac.get(mac) : undefined) ||
      null;

    const resolvedDevId = dev?.id || devId || null;
    const vipLastSeen = resolveVipLastSeen(resolvedDevId, mac);

    entriesByKey.set(canonicalKey, {
      key: canonicalKey,
      tier: info.plan,
      label: info.label,
      source: info.source,
      device_id: resolvedDevId,
      mac_address: mac,
      member_code:
        dev?.member_code || (mac ? deriveDeviceMemberCode(mac) : null),
      contact_name: contact.name || cleanNote || null,
      contact_email: contact.email || fallbackEmail,
      contact_phone: contact.phone || null,
      platform: dev?.platform || null,
      app_version: dev?.app_version || null,
      country_code: dev?.country_code || null,
      city: dev?.city || null,
      activated_at: info.activated_at,
      expires_at: info.expires_at,
      duration_hours: info.plan === "48h" ? 48 : null,
      last_seen_at: dev?.last_seen_at || null,
      online_now: isOnlineNow(dev?.last_seen_at, nowMs),
      vip_last_login_at: vipLastSeen,
      vip_online_now: isOnlineNow(vipLastSeen, nowMs),
    });
  };

  for (const [devId, info] of vipPassMaps.byDeviceId.entries()) {
    upsertLongPass(info, devId, null);
  }
  for (const [mac, info] of vipPassMaps.byMac.entries()) {
    upsertLongPass(info, null, mac);
  }

  // Merge active 24h bonus passes
  for (const b of bonusRows) {
    const devId = b.device_id ? String(b.device_id) : null;
    const macNorm = b.mac_address ? String(b.mac_address).trim().toUpperCase() : null;
    const dev =
      (devId ? deviceById.get(devId) : undefined) ||
      (macNorm ? deviceByMac.get(macNorm) : undefined) ||
      null;
    const mac = dev?.mac_address?.trim().toUpperCase() || macNorm || null;
    const canonicalKey = dev?.id ? `dev:${dev.id}` : mac ? `mac:${mac}` : `bonus:${b.id}`;

    // If user already has an active 3m/6m/12m pass, keep it (don't downgrade display)
    const existing = entriesByKey.get(canonicalKey);
    if (existing) {
      if (!existing.contact_name && b.contact_name) existing.contact_name = b.contact_name;
      if (!existing.contact_email && b.contact_email) existing.contact_email = b.contact_email;
      if (!existing.contact_phone && b.contact_phone) existing.contact_phone = b.contact_phone;
      continue;
    }

    const contact = dev ? extractDeviceContact(dev as unknown as Record<string, unknown>) : { name: null, email: null, phone: null };
    const cleanNote = dev?.note ? stripContactFromNote(dev.note).trim() : "";

    const resolvedDevId = dev?.id || devId || null;
    const vipLastSeen = resolveVipLastSeen(resolvedDevId, mac);

    entriesByKey.set(canonicalKey, {
      key: canonicalKey,
      tier: "24h",
      label: `Pass VIP ${b.duration_hours || 24} h`,
      source: "bonus",
      device_id: resolvedDevId,
      mac_address: mac,
      member_code:
        b.member_code || dev?.member_code || (mac ? deriveDeviceMemberCode(mac) : null),
      contact_name: b.contact_name || contact.name || cleanNote || null,
      contact_email: b.contact_email || contact.email || null,
      contact_phone: b.contact_phone || contact.phone || null,
      platform: dev?.platform || null,
      app_version: dev?.app_version || null,
      country_code: dev?.country_code || null,
      city: dev?.city || null,
      activated_at: b.activated_at || b.ends_at,
      expires_at: b.ends_at,
      duration_hours: b.duration_hours || 24,
      last_seen_at: dev?.last_seen_at || null,
      online_now: isOnlineNow(dev?.last_seen_at, nowMs),
      vip_last_login_at: vipLastSeen,
      vip_online_now: isOnlineNow(vipLastSeen, nowMs),
    });
  }

  // Sort: 24h first (most urgent), then 3m, 6m, 12m; within each tier, soonest expiry first
  const items = Array.from(entriesByKey.values()).sort((a, b) => {
    const orderDiff = TIER_ORDER[a.tier] - TIER_ORDER[b.tier];
    if (orderDiff !== 0) return orderDiff;
    const aExp = a.expires_at ? Date.parse(a.expires_at) : Infinity;
    const bExp = b.expires_at ? Date.parse(b.expires_at) : Infinity;
    return aExp - bExp;
  });

  const counts = {
    total: items.length,
    "24h": 0,
    "48h": 0,
    "1m": 0,
    "3m": 0,
    "6m": 0,
    "12m": 0,
    online: 0,
  };
  for (const it of items) {
    counts[it.tier]++;
    if (it.online_now) counts.online++;
  }

  return NextResponse.json({
    counts,
    items,
    generated_at: nowIso,
  });
}

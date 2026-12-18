import { NextResponse } from "next/server";
import { requirePanelUser } from "@/lib/auth";
import { computeEffectiveLicense } from "@/lib/crypto";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import type { DeviceRow } from "@/lib/types";

export async function GET(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = createSupabaseAdmin();
  const url = new URL(request.url);
  const q = (url.searchParams.get("q") || "").trim().toLowerCase();

  const [
    devicesRes,
    playlistsRes,
    resellersRes,
    paymentsRes,
    pendingPaymentsRes,
    vouchersRes,
    plansRes,
    appsRes,
    auditsRes,
  ] = await Promise.all([
    admin
      .from("devices")
      .select(
        "id, app_id, mac_address, platform, app_version, country_code, city, latitude, longitude, device_model, handshake_count, local_sources_count, local_xtream_count, local_m3u_count, status, trial_starts_at, trial_ends_at, license_activated_at, license_expires_at, managed_by_reseller_id, note, transfer_count, last_seen_at, created_at"
      )
      .order("last_seen_at", { ascending: false })
      .limit(300),
    admin.from("device_playlists").select("device_id"),
    admin
      .from("profiles")
      .select("id, email, display_name, role, parent_id, credits_balance, is_suspended, notes, created_at")
      .order("created_at", { ascending: false }),
    admin
      .from("payments")
      .select(
        "id, provider, kind, amount_cents, currency, status, credits_amount, device_id, reseller_id, customer_email, metadata, created_at, completed_at"
      )
      .eq("status", "completed")
      .order("created_at", { ascending: false })
      .limit(200),
    admin
      .from("payments")
      .select(
        "id, provider, provider_order_id, kind, amount_cents, currency, status, credits_amount, device_id, reseller_id, customer_email, metadata, created_at"
      )
      .eq("provider", "paypal")
      .eq("status", "pending")
      .like("provider_order_id", "paypalme_%")
      .order("created_at", { ascending: false })
      .limit(50),
    admin
      .from("vouchers")
      .select("id, code, app_id, plan, redeemed_by_device_id, redeemed_at, expires_at, note, created_at")
      .order("created_at", { ascending: false })
      .limit(100),
    admin
      .from("pricing_plans")
      .select("*")
      .order("sort_order", { ascending: true }),
    admin
      .from("apps")
      .select("*")
      .order("created_at", { ascending: true }),
    admin
      .from("audit_logs")
      .select("id, actor_role, action, target_type, target_id, metadata, ip_address, created_at")
      .order("created_at", { ascending: false })
      .limit(80),
  ]);

  const playlistCounts = new Map<string, number>();
  for (const row of playlistsRes.data || []) {
    playlistCounts.set(row.device_id, (playlistCounts.get(row.device_id) || 0) + 1);
  }

  let deviceRows = (devicesRes.data || []) as Array<Record<string, unknown>>;
  if (devicesRes.error && /latitude|longitude/i.test(devicesRes.error.message || "")) {
    const fallbackRes = await admin
      .from("devices")
      .select(
        "id, app_id, mac_address, platform, app_version, country_code, city, device_model, handshake_count, local_sources_count, local_xtream_count, local_m3u_count, status, trial_starts_at, trial_ends_at, license_activated_at, license_expires_at, managed_by_reseller_id, note, transfer_count, last_seen_at, created_at"
      )
      .order("last_seen_at", { ascending: false })
      .limit(300);
    deviceRows = (fallbackRes.data || []) as Array<Record<string, unknown>>;
  }

  const now = new Date();
  const allDevices = deviceRows.map((raw) => {
    const d = raw as unknown as DeviceRow;
    const eff = computeEffectiveLicense(d, now);
    return {
      ...d,
      latitude: typeof d.latitude === "number" ? d.latitude : null,
      longitude: typeof d.longitude === "number" ? d.longitude : null,
      playlists_count: playlistCounts.get(d.id) || 0,
      local_sources_count: Number(d.local_sources_count || 0),
      local_xtream_count: Number(d.local_xtream_count || 0),
      local_m3u_count: Number(d.local_m3u_count || 0),
      effective_status: eff.status,
      days_remaining: eff.daysRemaining,
    };
  });

  const byPlatform: Record<string, number> = {};
  let trialCount = 0;
  let active1yCount = 0;
  let activeLifetimeCount = 0;
  let expiredCount = 0;
  let bannedCount = 0;

  for (const d of allDevices) {
    const platKey = /vega/i.test(d.app_version || "") ? "vega_os" : d.platform;
    byPlatform[platKey] = (byPlatform[platKey] || 0) + 1;
    if (d.effective_status === "trial") trialCount++;
    else if (d.effective_status === "active_1y") active1yCount++;
    else if (d.effective_status === "active_lifetime") activeLifetimeCount++;
    else if (d.effective_status === "expired") expiredCount++;
    else if (d.effective_status === "banned") bannedCount++;
  }

  const paidTotal = active1yCount + activeLifetimeCount;
  const conversionRate =
    allDevices.length > 0 ? Math.round((paidTotal / allDevices.length) * 1000) / 10 : 0;

  let b2cRevenueCents = 0;
  let b2bRevenueCents = 0;
  for (const p of paymentsRes.data || []) {
    if (p.kind === "b2b_credits") b2bRevenueCents += p.amount_cents;
    else b2cRevenueCents += p.amount_cents;
  }

  const creditsInCirculation = (resellersRes.data || []).reduce(
    (sum, r) => sum + (r.role !== "super_admin" ? r.credits_balance : 0),
    0
  );

  const filteredDevices = q
    ? allDevices.filter((d) =>
        `${d.mac_address} ${d.platform} ${d.app_version || ""} ${d.country_code || ""} ${d.city || ""} ${d.device_model || ""} ${d.note} ${d.effective_status}`
          .toLowerCase()
          .includes(q)
      )
    : allDevices;

  const deviceById = new Map<string, (typeof allDevices)[number]>();
  const deviceByMac = new Map<string, (typeof allDevices)[number]>();
  for (const d of allDevices) {
    deviceById.set(d.id, d);
    deviceByMac.set(d.mac_address, d);
  }
  const resellerNameById = new Map<string, string>();
  for (const r of resellersRes.data || []) {
    resellerNameById.set(r.id, r.display_name || r.email);
  }
  const enrichedPayments = (paymentsRes.data || []).map((p) => {
    const meta = (p.metadata || {}) as Record<string, unknown>;
    const metaMac = typeof meta.mac_address === "string" ? meta.mac_address : null;
    const matchedDevice =
      (p.device_id ? deviceById.get(p.device_id) : undefined) ||
      (metaMac ? deviceByMac.get(metaMac) : undefined) ||
      null;
    const mac = matchedDevice?.mac_address || metaMac;
    const resellerName = p.reseller_id ? resellerNameById.get(p.reseller_id) || null : null;
    return {
      ...p,
      device_id: matchedDevice?.id || p.device_id || null,
      mac_address: mac,
      device_country_code: matchedDevice?.country_code || null,
      device_city: matchedDevice?.city || null,
      device_platform: matchedDevice?.platform || null,
      device_app_version: matchedDevice?.app_version || null,
      reseller_name: resellerName,
    };
  });

  const enrichedPendingPayments = (pendingPaymentsRes.data || []).map((p) => {
    const meta = (p.metadata || {}) as Record<string, unknown>;
    const mac =
      (p.device_id ? deviceById.get(p.device_id)?.mac_address : null) ||
      (typeof meta.mac_address === "string" ? meta.mac_address : null);
    const resellerName =
      (p.reseller_id ? resellerNameById.get(p.reseller_id) : null) ||
      (typeof meta.reseller_name === "string" ? meta.reseller_name : null);
    return {
      ...p,
      mac_address: mac,
      reseller_name: resellerName,
      reference: typeof meta.reference === "string" ? meta.reference : null,
      payer_note: typeof meta.payer_note === "string" ? meta.payer_note : null,
    };
  });

  return NextResponse.json({
    profile: auth.profile,
    kpis: {
      total_devices: allDevices.length,
      trial_devices: trialCount,
      active_1y: active1yCount,
      active_lifetime: activeLifetimeCount,
      expired_devices: expiredCount,
      banned_devices: bannedCount,
      conversion_rate: conversionRate,
      b2c_revenue_cents: b2cRevenueCents,
      b2b_revenue_cents: b2bRevenueCents,
      total_revenue_cents: b2cRevenueCents + b2bRevenueCents,
      credits_in_circulation: creditsInCirculation,
      resellers_count: (resellersRes.data || []).filter((r) => r.role !== "super_admin").length,
      by_platform: byPlatform,
    },
    devices: filteredDevices,
    resellers: resellersRes.data || [],
    payments: enrichedPayments,
    pending_payments: enrichedPendingPayments,
    vouchers: vouchersRes.data || [],
    plans: plansRes.data || [],
    apps: appsRes.data || [],
    audit_logs: auditsRes.data || [],
  });
}

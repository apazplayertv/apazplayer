import { NextResponse } from "next/server";
import { requirePanelUser } from "@/lib/auth";
import { computeEffectiveLicense } from "@/lib/crypto";
import { extractDeviceContact, stripContactFromNote } from "@/lib/device-contact";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import type { DeviceRow } from "@/lib/types";
import { deriveDeviceMemberCode } from "@/lib/vip-auth";
import { detectReviewBot } from "@/lib/review-bot-detector";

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
    kpiRpcRes,
    resellersRes,
    paymentsRes,
    pendingPaymentsRes,
    vouchersRes,
    plansRes,
    appsRes,
    auditsRes,
    vipLoginsRes,
    vipTicketsRes,
    vipOrderAuditsRes,
  ] = await Promise.all([
    admin
      .from("devices")
      .select(
        "id, app_id, mac_address, platform, app_version, country_code, city, latitude, longitude, last_ip, device_model, handshake_count, local_sources_count, local_xtream_count, local_m3u_count, status, trial_starts_at, trial_ends_at, license_activated_at, license_expires_at, managed_by_reseller_id, note, contact_email, contact_name, contact_phone, contact_updated_at, transfer_count, last_seen_at, created_at"
      )
      .order("last_seen_at", { ascending: false })
      .limit(300),
    admin.rpc("rpc_admin_overview_kpis"),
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
    admin
      .from("audit_logs")
      .select("id, action, target_id, metadata, ip_address, created_at")
      .in("action", ["vip.member_login", "vip.code_login"])
      .order("created_at", { ascending: false })
      .limit(2000),
    admin
      .from("support_tickets")
      .select(
        "id, ticket_code, email, mac_address, platform, subject, status, unread_by_admin, created_at, updated_at"
      )
      .or("ticket_code.like.VIP-%,ticket_code.like.BON-%")
      .neq("status", "resolved")
      .order("updated_at", { ascending: false })
      .limit(40),
    admin
      .from("audit_logs")
      .select("action, target_id, metadata, created_at")
      .in("action", [
        "vip.subscription_requested",
        "vip.stripe_paid",
        "boutique.order_authorized",
        "boutique.order_paid",
      ])
      .order("created_at", { ascending: false })
      .limit(150),
  ]);

  // Aggregate VIP member logins per device (by target_id and by MAC)
  const vipByDeviceId = new Map<string, { count: number; lastAt: string }>();
  const vipByMac = new Map<string, { count: number; lastAt: string }>();
  const vipLoginEvents: Array<{
    id: string;
    action: string;
    device_id: string | null;
    code: string;
    mac: string | null;
    created_at: string;
  }> = [];

  for (const row of vipLoginsRes.data || []) {
    const meta = (row.metadata || {}) as Record<string, unknown>;
    const code = typeof meta.code === "string" ? meta.code : "";
    const mac = typeof meta.mac === "string" ? meta.mac.trim().toUpperCase() : null;
    const isMember = row.action === "vip.member_login";
    const devId = isMember && row.target_id ? String(row.target_id) : null;

    vipLoginEvents.push({
      id: row.id,
      action: row.action,
      device_id: devId,
      code,
      mac,
      created_at: row.created_at,
    });

    if (isMember) {
      if (devId) {
        const cur = vipByDeviceId.get(devId);
        if (!cur) {
          vipByDeviceId.set(devId, { count: 1, lastAt: row.created_at });
        } else {
          cur.count += 1;
          if (row.created_at > cur.lastAt) cur.lastAt = row.created_at;
        }
      }
      if (mac) {
        const cur = vipByMac.get(mac);
        if (!cur) {
          vipByMac.set(mac, { count: 1, lastAt: row.created_at });
        } else {
          cur.count += 1;
          if (row.created_at > cur.lastAt) cur.lastAt = row.created_at;
        }
      }
    }
  }

  let deviceRows = (devicesRes.data || []) as Array<Record<string, unknown>>;
  if (devicesRes.error && /latitude|longitude/i.test(devicesRes.error.message || "")) {
    const fallbackRes = await admin
      .from("devices")
      .select(
        "id, app_id, mac_address, platform, app_version, country_code, city, last_ip, device_model, handshake_count, local_sources_count, local_xtream_count, local_m3u_count, status, trial_starts_at, trial_ends_at, license_activated_at, license_expires_at, managed_by_reseller_id, note, transfer_count, last_seen_at, created_at"
      )
      .order("last_seen_at", { ascending: false })
      .limit(300);
    deviceRows = (fallbackRes.data || []) as Array<Record<string, unknown>>;
  }

  // Compter les playlists uniquement pour les appareils chargés (évite le plafond 1000 lignes de PostgREST)
  const playlistCounts = new Map<string, number>();
  const loadedDeviceIds = deviceRows
    .map((r) => String(r.id || ""))
    .filter(Boolean);
  if (loadedDeviceIds.length > 0) {
    const chunkSize = 150;
    const chunks: string[][] = [];
    for (let i = 0; i < loadedDeviceIds.length; i += chunkSize) {
      chunks.push(loadedDeviceIds.slice(i, i + chunkSize));
    }
    const plChunkResults = await Promise.all(
      chunks.map((ids) =>
        admin.from("device_playlists").select("device_id").in("device_id", ids)
      )
    );
    for (const chunkRes of plChunkResults) {
      for (const row of chunkRes.data || []) {
        playlistCounts.set(row.device_id, (playlistCounts.get(row.device_id) || 0) + 1);
      }
    }
  }

  const now = new Date();
  const allDevices = deviceRows.map((raw) => {
    const d = raw as unknown as DeviceRow;
    const eff = computeEffectiveLicense(d, now);
    const contact = extractDeviceContact(raw);
    const vipInfo =
      vipByDeviceId.get(d.id) ||
      (d.mac_address ? vipByMac.get(d.mac_address.toUpperCase()) : undefined);
    const playlistsCount = playlistCounts.get(d.id) || 0;
    const localSourcesCount = Number(d.local_sources_count || 0);
    const lastIp = typeof raw.last_ip === "string" ? raw.last_ip : null;
    const reviewBot = detectReviewBot({
      last_ip: lastIp,
      city: d.city,
      country_code: d.country_code,
      effective_status: eff.status,
      local_sources_count: localSourcesCount,
      playlists_count: playlistsCount,
    });
    return {
      ...d,
      last_ip: lastIp,
      is_review_bot: reviewBot.isReviewBot,
      review_bot_vendor: reviewBot.vendor,
      review_bot_reason: reviewBot.reason,
      note: stripContactFromNote(d.note),
      contact_name: contact.name,
      contact_email: contact.email,
      contact_phone: contact.phone,
      member_code: d.mac_address ? deriveDeviceMemberCode(d.mac_address) : null,
      vip_login_count: vipInfo?.count || 0,
      vip_last_login_at: vipInfo?.lastAt || null,
      latitude: typeof d.latitude === "number" ? d.latitude : null,
      longitude: typeof d.longitude === "number" ? d.longitude : null,
      playlists_count: playlistsCount,
      local_sources_count: localSourcesCount,
      local_xtream_count: Number(d.local_xtream_count || 0),
      local_m3u_count: Number(d.local_m3u_count || 0),
      effective_status: eff.status,
      days_remaining: eff.daysRemaining,
    };
  });

  const rpcKpis =
    !kpiRpcRes.error && kpiRpcRes.data && typeof kpiRpcRes.data === "object"
      ? (kpiRpcRes.data as {
          total_devices?: number;
          trial_devices?: number;
          active_1y?: number;
          active_lifetime?: number;
          expired_devices?: number;
          banned_devices?: number;
          by_platform?: Record<string, number>;
          b2c_revenue_cents?: number;
          b2b_revenue_cents?: number;
          total_revenue_cents?: number;
        })
      : null;

  const byPlatform: Record<string, number> = rpcKpis?.by_platform || {};
  let trialCount = rpcKpis?.trial_devices ?? 0;
  let active1yCount = rpcKpis?.active_1y ?? 0;
  let activeLifetimeCount = rpcKpis?.active_lifetime ?? 0;
  let expiredCount = rpcKpis?.expired_devices ?? 0;
  let bannedCount = rpcKpis?.banned_devices ?? 0;
  const totalDevicesCount = rpcKpis?.total_devices ?? allDevices.length;

  if (!rpcKpis) {
    for (const d of allDevices) {
      const platKey = /vega/i.test(d.app_version || "") ? "vega_os" : d.platform;
      byPlatform[platKey] = (byPlatform[platKey] || 0) + 1;
      if (d.effective_status === "trial") trialCount++;
      else if (d.effective_status === "active_1y") active1yCount++;
      else if (d.effective_status === "active_lifetime") activeLifetimeCount++;
      else if (d.effective_status === "expired") expiredCount++;
      else if (d.effective_status === "banned") bannedCount++;
    }
  }

  const paidTotal = active1yCount + activeLifetimeCount;
  const conversionRate =
    totalDevicesCount > 0 ? Math.round((paidTotal / totalDevicesCount) * 1000) / 10 : 0;

  let b2cRevenueCents = rpcKpis?.b2c_revenue_cents ?? 0;
  let b2bRevenueCents = rpcKpis?.b2b_revenue_cents ?? 0;
  if (!rpcKpis) {
    for (const p of paymentsRes.data || []) {
      if (p.kind === "b2b_credits") b2bRevenueCents += p.amount_cents;
      else b2cRevenueCents += p.amount_cents;
    }
  }

  const creditsInCirculation = (resellersRes.data || []).reduce(
    (sum, r) => sum + (r.role !== "super_admin" ? r.credits_balance : 0),
    0
  );

  const filteredDevices = q
    ? allDevices.filter((d) =>
        `${d.mac_address} ${d.member_code || ""} ${d.contact_name || ""} ${d.contact_email || ""} ${d.contact_phone || ""} ${d.platform} ${d.app_version || ""} ${d.country_code || ""} ${d.city || ""} ${d.device_model || ""} ${d.note} ${d.effective_status}`
          .toLowerCase()
          .includes(q)
      )
    : allDevices;

  const deviceById = new Map<string, (typeof allDevices)[number]>();
  const deviceByMac = new Map<string, (typeof allDevices)[number]>();
  for (const d of allDevices) {
    deviceById.set(d.id, d);
    if (d.mac_address) deviceByMac.set(d.mac_address.toUpperCase(), d);
  }

  // Fetch any devices referenced by payments that fell outside the 300 most recently seen devices
  const missingPaymentDeviceIds = new Set<string>();
  const missingPaymentMacs = new Set<string>();
  for (const p of paymentsRes.data || []) {
    const meta = (p.metadata || {}) as Record<string, unknown>;
    const metaMac = typeof meta.mac_address === "string" ? meta.mac_address.trim() : null;
    if (p.device_id && !deviceById.has(p.device_id)) {
      missingPaymentDeviceIds.add(p.device_id);
    } else if (!p.device_id && metaMac && !deviceByMac.has(metaMac.toUpperCase())) {
      missingPaymentMacs.add(metaMac.toUpperCase());
    }
  }
  if (missingPaymentDeviceIds.size > 0 || missingPaymentMacs.size > 0) {
    const extraQueries = [];
    if (missingPaymentDeviceIds.size > 0) {
      extraQueries.push(
        admin
          .from("devices")
          .select(
            "id, app_id, mac_address, platform, app_version, country_code, city, device_model, handshake_count, local_sources_count, local_xtream_count, local_m3u_count, status, trial_starts_at, trial_ends_at, license_activated_at, license_expires_at, managed_by_reseller_id, note, transfer_count, last_seen_at, created_at"
          )
          .in("id", Array.from(missingPaymentDeviceIds))
      );
    }
    if (missingPaymentMacs.size > 0) {
      extraQueries.push(
        admin
          .from("devices")
          .select(
            "id, app_id, mac_address, platform, app_version, country_code, city, device_model, handshake_count, local_sources_count, local_xtream_count, local_m3u_count, status, trial_starts_at, trial_ends_at, license_activated_at, license_expires_at, managed_by_reseller_id, note, transfer_count, last_seen_at, created_at"
          )
          .in("mac_address", Array.from(missingPaymentMacs))
      );
    }
    const extraResults = await Promise.all(extraQueries);
    for (const res of extraResults) {
      for (const raw of (res.data || []) as Array<Record<string, unknown>>) {
        const d = raw as unknown as DeviceRow;
        const eff = computeEffectiveLicense(d, now);
        const vipInfo =
          vipByDeviceId.get(d.id) ||
          (d.mac_address ? vipByMac.get(d.mac_address.toUpperCase()) : undefined);
        const contact = extractDeviceContact(d as unknown as Record<string, unknown>);
        const enriched = {
          ...d,
          note: stripContactFromNote(d.note),
          contact_name: contact.name,
          contact_email: contact.email,
          contact_phone: contact.phone,
          member_code: d.mac_address ? deriveDeviceMemberCode(d.mac_address) : null,
          vip_login_count: vipInfo?.count || 0,
          vip_last_login_at: vipInfo?.lastAt || null,
          latitude: null,
          longitude: null,
          playlists_count: playlistCounts.get(d.id) || 0,
          local_sources_count: Number(d.local_sources_count || 0),
          local_xtream_count: Number(d.local_xtream_count || 0),
          local_m3u_count: Number(d.local_m3u_count || 0),
          effective_status: eff.status,
          days_remaining: eff.daysRemaining,
          is_review_bot: false,
          review_bot_vendor: null,
          review_bot_reason: null,
        };
        if (!deviceById.has(enriched.id)) deviceById.set(enriched.id, enriched);
        if (enriched.mac_address && !deviceByMac.has(enriched.mac_address.toUpperCase())) {
          deviceByMac.set(enriched.mac_address.toUpperCase(), enriched);
        }
      }
    }
  }

  const resellerNameById = new Map<string, string>();
  for (const r of resellersRes.data || []) {
    resellerNameById.set(r.id, r.display_name || r.email);
  }
  const enrichedPayments = (paymentsRes.data || []).map((p) => {
    const meta = (p.metadata || {}) as Record<string, unknown>;
    const metaMac = typeof meta.mac_address === "string" ? meta.mac_address.trim() : null;
    const matchedDevice =
      (p.device_id ? deviceById.get(p.device_id) : undefined) ||
      (metaMac ? deviceByMac.get(metaMac.toUpperCase()) : undefined) ||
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
      device_playlists_count: matchedDevice ? matchedDevice.playlists_count : null,
      device_local_sources_count: matchedDevice ? matchedDevice.local_sources_count : null,
      device_local_xtream_count: matchedDevice ? matchedDevice.local_xtream_count : null,
      device_local_m3u_count: matchedDevice ? matchedDevice.local_m3u_count : null,
      device_last_seen_at: matchedDevice?.last_seen_at || null,
      device_handshake_count: matchedDevice ? matchedDevice.handshake_count : null,
      device_effective_status: matchedDevice?.effective_status || null,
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

  const vipOrderMetaByCode = new Map<
    string,
    {
      panel_bouquet: string | null;
      plan_id: string | null;
      plan_label: string | null;
      include_adult: boolean;
      price_cents: number | null;
      payment_method: string | null;
      stripe_paid: boolean;
      stripe_paid_at: string | null;
      stripe_authorized: boolean;
      stripe_authorized_at: string | null;
      payment_id: string | null;
      order_kind: "boutique" | "vip" | null;
      contact_name: string | null;
      contact_phone: string | null;
      contact_email: string | null;
    }
  >();

  for (const row of vipOrderAuditsRes.data || []) {
    const meta = (row.metadata || {}) as Record<string, unknown>;
    const code = typeof meta.tracking_code === "string" ? meta.tracking_code : "";
    if (!code) continue;
    const cur = vipOrderMetaByCode.get(code) || {
      panel_bouquet: null,
      plan_id: null,
      plan_label: null,
      include_adult: false,
      price_cents: null,
      payment_method: null,
      stripe_paid: false,
      stripe_paid_at: null,
      stripe_authorized: false,
      stripe_authorized_at: null,
      payment_id: null,
      order_kind: null,
      contact_name: null,
      contact_phone: null,
      contact_email: null,
    };
    if (row.action === "vip.subscription_requested") {
      if (typeof meta.panel_bouquet === "string") cur.panel_bouquet = meta.panel_bouquet;
      if (typeof meta.plan_id === "string") cur.plan_id = meta.plan_id;
      if (typeof meta.include_adult === "boolean") cur.include_adult = meta.include_adult;
      if (typeof meta.price_cents === "number") cur.price_cents = meta.price_cents;
      if (typeof meta.payment_method === "string") cur.payment_method = meta.payment_method;
    } else if (row.action === "vip.stripe_paid") {
      cur.stripe_paid = true;
      cur.stripe_paid_at = row.created_at;
      if (typeof meta.panel_bouquet === "string" && !cur.panel_bouquet) {
        cur.panel_bouquet = meta.panel_bouquet;
      }
      if (typeof meta.plan_label === "string") cur.plan_label = meta.plan_label;
      if (typeof meta.include_adult === "boolean") cur.include_adult = meta.include_adult;
      if (typeof meta.amount_total === "number") cur.price_cents = meta.amount_total;
    } else if (row.action === "boutique.order_authorized") {
      cur.stripe_authorized = true;
      cur.stripe_authorized_at =
        typeof meta.stripe_authorized_at === "string" ? meta.stripe_authorized_at : row.created_at;
      cur.order_kind = "boutique";
      if (typeof meta.payment_id === "string") cur.payment_id = meta.payment_id;
      if (typeof meta.plan_label === "string" && !cur.plan_label) cur.plan_label = meta.plan_label;
      if (typeof meta.amount_total === "number" && cur.price_cents === null) cur.price_cents = meta.amount_total;
      if (typeof meta.payment_method === "string" && !cur.payment_method) cur.payment_method = meta.payment_method;
      if (typeof meta.contact_name === "string" && meta.contact_name.trim() && !cur.contact_name) {
        cur.contact_name = meta.contact_name.trim();
      }
      if (typeof meta.contact_phone === "string" && meta.contact_phone.trim() && !cur.contact_phone) {
        cur.contact_phone = meta.contact_phone.trim();
      }
      if (typeof meta.contact_email === "string" && meta.contact_email.trim() && !cur.contact_email) {
        cur.contact_email = meta.contact_email.trim();
      }
    } else if (row.action === "boutique.order_paid") {
      cur.stripe_paid = true;
      cur.stripe_paid_at = row.created_at;
      cur.order_kind = "boutique";
      if (typeof meta.payment_id === "string") cur.payment_id = meta.payment_id;
      if (typeof meta.plan_label === "string") cur.plan_label = meta.plan_label;
      if (typeof meta.amount_total === "number") cur.price_cents = meta.amount_total;
      if (typeof meta.payment_method === "string") cur.payment_method = meta.payment_method;
      if (typeof meta.contact_name === "string" && meta.contact_name.trim()) {
        cur.contact_name = meta.contact_name.trim();
      }
      if (typeof meta.contact_phone === "string" && meta.contact_phone.trim()) {
        cur.contact_phone = meta.contact_phone.trim();
      }
      if (typeof meta.contact_email === "string" && meta.contact_email.trim()) {
        cur.contact_email = meta.contact_email.trim();
      }
    }
    vipOrderMetaByCode.set(code, cur);
  }

  const vipOrders = (vipTicketsRes.data || []).map((t) => {
    const meta = vipOrderMetaByCode.get(t.ticket_code);
    const macNorm = t.mac_address ? t.mac_address.trim().toUpperCase() : null;
    const matchedDev = macNorm ? deviceByMac.get(macNorm) || null : null;
    const devContact = extractDeviceContact(
      (matchedDev || null) as Record<string, unknown> | null
    );
    const isBoutique =
      meta?.order_kind === "boutique" || t.ticket_code.startsWith("BON-");
    const isPreAuthorized = Boolean(meta?.stripe_authorized && !meta?.stripe_paid);
    return {
      ticket_id: t.id,
      ticket_code: t.ticket_code,
      subject: t.subject,
      status: t.status,
      unread_by_admin: Boolean(t.unread_by_admin),
      email: meta?.contact_email || devContact.email || t.email,
      contact_name: meta?.contact_name || devContact.name || null,
      contact_phone: meta?.contact_phone || devContact.phone || null,
      order_kind: isBoutique ? ("boutique" as const) : ("vip" as const),
      payment_id: meta?.payment_id || null,
      stripe_auth_status: isPreAuthorized
        ? ("requires_capture" as const)
        : meta?.stripe_paid
          ? ("captured" as const)
          : null,
      stripe_authorized_at: meta?.stripe_authorized_at || null,
      mac_address: t.mac_address,
      platform: matchedDev?.platform || t.platform || null,
      device_id: matchedDev?.id || null,
      panel_bouquet: meta?.panel_bouquet || null,
      plan_id: meta?.plan_id || null,
      plan_label: meta?.plan_label || null,
      include_adult: Boolean(meta?.include_adult),
      price_cents: meta?.price_cents ?? null,
      payment_method: meta?.payment_method || null,
      stripe_paid: Boolean(meta?.stripe_paid) || (isBoutique && !isPreAuthorized),
      stripe_paid_at:
        meta?.stripe_paid_at || (isBoutique && !isPreAuthorized ? t.created_at : null),
      created_at: t.created_at,
      updated_at: t.updated_at,
    };
  });

  // Sort Stripe-paid orders first, then most recently updated
  vipOrders.sort((a, b) => {
    if (a.stripe_paid !== b.stripe_paid) return a.stripe_paid ? -1 : 1;
    return Date.parse(b.updated_at || b.created_at) - Date.parse(a.updated_at || a.created_at);
  });

  return NextResponse.json({
    profile: auth.profile,
    kpis: {
      total_devices: totalDevicesCount,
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
    vip_orders: vipOrders,
    vouchers: vouchersRes.data || [],
    plans: plansRes.data || [],
    apps: appsRes.data || [],
    audit_logs: auditsRes.data || [],
    vip_logins: vipLoginEvents,
  });
}

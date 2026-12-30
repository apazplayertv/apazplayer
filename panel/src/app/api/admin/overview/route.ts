import { getExcludedVipTestIps, isExcludedVipTestIp } from "@/lib/vip-analytics-filters";
import { NextResponse } from "next/server";
import { requirePanelUser } from "@/lib/auth";
import { computeEffectiveLicense, isPs5FreeOfferDevice } from "@/lib/crypto";
import { extractDeviceContact, stripContactFromNote } from "@/lib/device-contact";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import type { DeviceRow } from "@/lib/types";
import { deriveDeviceMemberCode } from "@/lib/vip-auth";
import { backfillMissingMemberCodes } from "@/lib/vip-device";
import { detectReviewBot } from "@/lib/review-bot-detector";
import {
  fetchStripeReconciliationSnapshot,
  getCachedStripeReconciliationSnapshot,
  isStripeConfigured,
  retrieveStripeChargeFeeDetails,
  retrieveStripeCheckoutSession,
} from "@/lib/payments/stripe";
import { resolveVipPassMaps } from "@/lib/vip-pass";
import { getVipPassesVisibilityState } from "@/lib/vip-visibility";

type CachedRefResult = {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  data: any[];
  error: null;
  expiresAt: number;
};

let cachedPlans: CachedRefResult | null = null;
let cachedApps: CachedRefResult | null = null;
let cachedProfiles: CachedRefResult | null = null;

const REF_CACHE_TTL_MS = 5 * 60_000;
const PROFILES_CACHE_TTL_MS = 60_000;

async function fetchCachedRef<T>(
  current: CachedRefResult | null,
  ttlMs: number,
  loader: () => PromiseLike<{ data: T[] | null; error: unknown }>,
  assign: (next: CachedRefResult) => void
) {
  if (current && Date.now() < current.expiresAt) {
    return { data: current.data as T[], error: null };
  }
  const res = await loader();
  if (!res.error && Array.isArray(res.data)) {
    assign({ data: res.data, error: null, expiresAt: Date.now() + ttlMs });
  }
  return res;
}

export async function GET(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = createSupabaseAdmin();
  const url = new URL(request.url);
  const q = (url.searchParams.get("q") || "").trim().toLowerCase();
  const includeStripe = url.searchParams.get("stripe") !== "0";

  const [
    devicesRes,
    kpiRpcRes,
    resellersRes,
    paymentsRes,
    pendingPaymentsRes,
    pendingStripePaymentsRes,
    refundedPaymentsRes,
    vouchersRes,
    plansRes,
    appsRes,
    auditsRes,
    vipLoginsRes,
    vipTicketsRes,
    vipOrderAuditsRes,
    vipBonusClaimsRes,
    vipBonusActiveRes,
    vipBonusFollowupRes,
    vipBonusFollowupAuditsRes,
    vipPassesVisibilityState,
    stripeRecon,
    recentCatalogueViewsRes,
  ] = await Promise.all([
    admin
      .from("devices")
      .select(
        "id, app_id, mac_address, member_code, platform, app_version, country_code, city, latitude, longitude, last_ip, device_model, handshake_count, local_sources_count, local_xtream_count, local_m3u_count, status, trial_starts_at, trial_ends_at, license_activated_at, license_expires_at, managed_by_reseller_id, note, contact_email, contact_name, contact_phone, contact_updated_at, transfer_count, last_seen_at, created_at"
      )
      .order("last_seen_at", { ascending: false })
      .limit(300),
    admin.rpc("rpc_admin_overview_kpis"),
    fetchCachedRef(
      cachedProfiles,
      PROFILES_CACHE_TTL_MS,
      () =>
        admin
          .from("profiles")
          .select("id, email, display_name, role, parent_id, credits_balance, is_suspended, notes, created_at")
          .order("created_at", { ascending: false }),
      (next) => {
        cachedProfiles = next;
      }
    ),
    admin
      .from("payments")
      .select(
        "id, provider, provider_order_id, kind, amount_cents, currency, status, credits_amount, device_id, reseller_id, customer_email, metadata, created_at, completed_at"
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
      .from("payments")
      .select(
        "id, provider, provider_order_id, kind, amount_cents, currency, status, credits_amount, device_id, reseller_id, customer_email, metadata, created_at"
      )
      .eq("provider", "stripe")
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(30),
    admin
      .from("payments")
      .select(
        "id, provider, provider_order_id, kind, amount_cents, currency, status, credits_amount, device_id, reseller_id, customer_email, metadata, created_at, completed_at"
      )
      .eq("status", "refunded")
      .order("created_at", { ascending: false })
      .limit(100),
    admin
      .from("vouchers")
      .select("id, code, app_id, plan, redeemed_by_device_id, redeemed_at, expires_at, note, created_at")
      .order("created_at", { ascending: false })
      .limit(100),
    fetchCachedRef(
      cachedPlans,
      REF_CACHE_TTL_MS,
      () => admin.from("pricing_plans").select("*").order("sort_order", { ascending: true }),
      (next) => {
        cachedPlans = next;
      }
    ),
    fetchCachedRef(
      cachedApps,
      REF_CACHE_TTL_MS,
      () => admin.from("apps").select("*").order("created_at", { ascending: true }),
      (next) => {
        cachedApps = next;
      }
    ),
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
      .limit(500),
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
        "admin.device.set_vip_pass",
      ])
      .order("created_at", { ascending: false })
      .limit(500),
    admin
      .from("vip_bonus_claims")
      .select("id, device_id, mac_address, member_code, contact_name, contact_email, contact_phone, lang, status, claimed_at")
      .eq("status", "pending")
      .order("claimed_at", { ascending: false })
      .limit(25),
    admin
      .from("vip_bonus_claims")
      .select(
        "id, device_id, mac_address, member_code, contact_name, contact_email, contact_phone, lang, duration_hours, activated_at, ends_at"
      )
      .eq("status", "active")
      .not("ends_at", "is", null)
      .gt("ends_at", new Date().toISOString())
      .order("ends_at", { ascending: false })
      .limit(100),
    admin
      .from("vip_bonus_claims")
      .select(
        "id, device_id, mac_address, member_code, contact_name, contact_email, contact_phone, lang, status, duration_hours, claimed_at, activated_at, ends_at"
      )
      .in("status", ["active", "expired"])
      .not("ends_at", "is", null)
      .lte("ends_at", new Date().toISOString())
      .order("ends_at", { ascending: false })
      .limit(25),
    admin
      .from("audit_logs")
      .select("target_id, action, metadata, created_at")
      .in("action", [
        "vip.bonus_followup_sent",
        "vip.bonus_followup_dismissed",
        "vip.pass24h_nudge_sent",
      ])
      .order("created_at", { ascending: false })
      .limit(250),
    getVipPassesVisibilityState(admin),
    isStripeConfigured()
      ? includeStripe
        ? fetchStripeReconciliationSnapshot()
        : Promise.resolve(getCachedStripeReconciliationSnapshot())
      : Promise.resolve(null),
    admin
      .from("vip_analytics_events")
      .select("id, device_id, vip_code, country_code, created_at")
      .eq("event_name", "catalogue_open")
      .gte("created_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
      .order("created_at", { ascending: false })
      .limit(25),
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

  const excludedVipTestIps = getExcludedVipTestIps();
  for (const row of vipLoginsRes.data || []) {
    if (isExcludedVipTestIp(row.ip_address, excludedVipTestIps)) continue;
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

  let deviceRows = ((devicesRes.data || []) as unknown) as Array<Record<string, unknown>>;
  let hasMemberCodeColumn = true;
  if (devicesRes.error && /member_code|latitude|longitude|contact_/i.test(devicesRes.error.message || "")) {
    if (/member_code/i.test(devicesRes.error.message || "")) {
      hasMemberCodeColumn = false;
    }
    const fallbackRes = await admin
      .from("devices")
      .select(
        "id, app_id, mac_address, platform, app_version, country_code, city, last_ip, device_model, handshake_count, local_sources_count, local_xtream_count, local_m3u_count, status, trial_starts_at, trial_ends_at, license_activated_at, license_expires_at, managed_by_reseller_id, note, transfer_count, last_seen_at, created_at"
      )
      .order("last_seen_at", { ascending: false })
      .limit(300);
    deviceRows = ((fallbackRes.data || []) as unknown) as Array<Record<string, unknown>>;
  } else if (hasMemberCodeColumn && deviceRows.length > 0) {
    // Auto-backfill `member_code` on existing rows opportunistically (zero downtime)
    void backfillMissingMemberCodes(admin, deviceRows, 50);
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
  const vipPassMaps = resolveVipPassMaps({
    audits: vipOrderAuditsRes.data || [],
    payments: paymentsRes.data || [],
    nowMs: now.getTime(),
  });
  const activeBonusByDeviceId = new Map<string, { duration_hours: number; activated_at: string; ends_at: string }>();
  const activeBonusByMac = new Map<string, { duration_hours: number; activated_at: string; ends_at: string }>();
  if (!vipBonusActiveRes.error) {
    for (const c of vipBonusActiveRes.data || []) {
      if (!c.ends_at) continue;
      const entry = {
        duration_hours: c.duration_hours || 24,
        activated_at: c.activated_at || c.ends_at,
        ends_at: c.ends_at,
      };
      if (c.device_id && !activeBonusByDeviceId.has(c.device_id)) {
        activeBonusByDeviceId.set(c.device_id, entry);
      }
      const macNorm = c.mac_address ? String(c.mac_address).trim().toUpperCase() : "";
      if (macNorm && !activeBonusByMac.has(macNorm)) {
        activeBonusByMac.set(macNorm, entry);
      }
    }
  }
  const allDevices = deviceRows.map((raw) => {
    const d = raw as unknown as DeviceRow;
    const eff = computeEffectiveLicense(d, now);
    const contact = extractDeviceContact(raw);
    const vipInfo =
      vipByDeviceId.get(d.id) ||
      (d.mac_address ? vipByMac.get(d.mac_address.toUpperCase()) : undefined);
    const activeBonus =
      activeBonusByDeviceId.get(d.id) ||
      (d.mac_address ? activeBonusByMac.get(d.mac_address.toUpperCase()) : undefined) ||
      null;
    const vipPass =
      vipPassMaps.byDeviceId.get(d.id) ||
      (d.mac_address ? vipPassMaps.byMac.get(d.mac_address.toUpperCase()) : undefined) ||
      null;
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
      vip_pass_plan: vipPass?.plan || null,
      vip_pass_label: vipPass?.label || null,
      vip_pass_expires_at: vipPass?.expires_at || null,
      vip_pass_source: vipPass?.source || null,
      latitude: typeof d.latitude === "number" ? d.latitude : null,
      longitude: typeof d.longitude === "number" ? d.longitude : null,
      playlists_count: playlistsCount,
      local_sources_count: localSourcesCount,
      local_xtream_count: Number(d.local_xtream_count || 0),
      local_m3u_count: Number(d.local_m3u_count || 0),
      effective_status: eff.status,
      is_ps5_free_offer: eff.status === "active_1y" && isPs5FreeOfferDevice(d),
      days_remaining: eff.daysRemaining,
    };
  });

  const rpcKpis =
    !kpiRpcRes.error && kpiRpcRes.data && typeof kpiRpcRes.data === "object"
      ? (kpiRpcRes.data as {
          total_devices?: number;
          trial_devices?: number;
          active_1y?: number;
          paid_1y?: number;
          free_ps5_1y?: number;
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
  let paid1yCount = rpcKpis?.paid_1y ?? 0;
  let freePs51yCount = rpcKpis?.free_ps5_1y ?? 0;
  let activeLifetimeCount = rpcKpis?.active_lifetime ?? 0;
  let expiredCount = rpcKpis?.expired_devices ?? 0;
  let bannedCount = rpcKpis?.banned_devices ?? 0;
  const totalDevicesCount = rpcKpis?.total_devices ?? allDevices.length;

  if (!rpcKpis) {
    for (const d of allDevices) {
      const platKey = /vega/i.test(d.app_version || "") ? "vega_os" : d.platform;
      byPlatform[platKey] = (byPlatform[platKey] || 0) + 1;
      if (d.effective_status === "trial") trialCount++;
      else if (d.effective_status === "active_1y") {
        active1yCount++;
        if (d.is_ps5_free_offer) freePs51yCount++;
        else paid1yCount++;
      } else if (d.effective_status === "active_lifetime") activeLifetimeCount++;
      else if (d.effective_status === "expired") expiredCount++;
      else if (d.effective_status === "banned") bannedCount++;
    }
  } else if (rpcKpis.free_ps5_1y === undefined || rpcKpis.paid_1y === undefined) {
    // Fallback exact count when migration 022 has not yet been applied in Supabase
    const freePs5Res = await admin
      .from("devices")
      .select("id", { count: "exact", head: true })
      .eq("platform", "ps5")
      .eq("status", "active_1y")
      .is("license_activated_at", null)
      .gt("license_expires_at", now.toISOString());
    if (!freePs5Res.error && typeof freePs5Res.count === "number") {
      freePs51yCount = freePs5Res.count;
    } else {
      freePs51yCount = allDevices.filter((d) => d.is_ps5_free_offer).length;
    }
    paid1yCount = Math.max(0, active1yCount - freePs51yCount);
  }

  const paidTotal = paid1yCount + activeLifetimeCount;
  const conversionDenominator = Math.max(0, totalDevicesCount - freePs51yCount);
  const conversionRate =
    conversionDenominator > 0
      ? Math.round((paidTotal / conversionDenominator) * 1000) / 10
      : 0;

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

  // Fetch any devices referenced by payments, VIP orders or VIP bonus claims that fell outside the 300 most recently seen devices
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
  for (const t of vipTicketsRes.data || []) {
    const macNorm = t.mac_address ? t.mac_address.trim().toUpperCase() : null;
    if (macNorm && !deviceByMac.has(macNorm)) {
      missingPaymentMacs.add(macNorm);
    }
  }
  for (const c of [
    ...(vipBonusClaimsRes.data || []),
    ...(vipBonusActiveRes.data || []),
    ...(vipBonusFollowupRes.data || []),
  ]) {
    const macNorm = c.mac_address ? c.mac_address.trim().toUpperCase() : null;
    if (c.device_id && !deviceById.has(c.device_id)) {
      missingPaymentDeviceIds.add(c.device_id);
    } else if (macNorm && !deviceByMac.has(macNorm)) {
      missingPaymentMacs.add(macNorm);
    }
  }
  for (const v of vouchersRes.data || []) {
    if (v.redeemed_by_device_id && !deviceById.has(v.redeemed_by_device_id)) {
      missingPaymentDeviceIds.add(v.redeemed_by_device_id);
    }
  }
  if (missingPaymentDeviceIds.size > 0 || missingPaymentMacs.size > 0) {
    const extraQueries = [];
    if (missingPaymentDeviceIds.size > 0) {
      extraQueries.push(
        admin
          .from("devices")
          .select(
            "id, app_id, mac_address, platform, app_version, country_code, city, device_model, handshake_count, local_sources_count, local_xtream_count, local_m3u_count, status, trial_starts_at, trial_ends_at, license_activated_at, license_expires_at, managed_by_reseller_id, note, contact_email, contact_name, contact_phone, transfer_count, last_seen_at, created_at"
          )
          .in("id", Array.from(missingPaymentDeviceIds))
      );
    }
    if (missingPaymentMacs.size > 0) {
      extraQueries.push(
        admin
          .from("devices")
          .select(
            "id, app_id, mac_address, platform, app_version, country_code, city, device_model, handshake_count, local_sources_count, local_xtream_count, local_m3u_count, status, trial_starts_at, trial_ends_at, license_activated_at, license_expires_at, managed_by_reseller_id, note, contact_email, contact_name, contact_phone, transfer_count, last_seen_at, created_at"
          )
          .in("mac_address", Array.from(missingPaymentMacs))
      );
    }
    const extraResults = await Promise.all(extraQueries);
    const extraDevices: Array<Record<string, unknown>> = [];
    const extraDeviceIdsToCount: string[] = [];
    const extraSeenIds = new Set<string>();
    for (const res of extraResults) {
      for (const raw of (res.data || []) as Array<Record<string, unknown>>) {
        const extraId = String(raw.id || "");
        if (!extraId || extraSeenIds.has(extraId)) continue;
        extraSeenIds.add(extraId);
        extraDevices.push(raw);
        if (!playlistCounts.has(extraId)) {
          extraDeviceIdsToCount.push(extraId);
        }
      }
    }
    if (extraDeviceIdsToCount.length > 0) {
      const chunkSize = 150;
      const extraChunks: string[][] = [];
      for (let i = 0; i < extraDeviceIdsToCount.length; i += chunkSize) {
        extraChunks.push(extraDeviceIdsToCount.slice(i, i + chunkSize));
      }
      const extraPlResults = await Promise.all(
        extraChunks.map((ids) =>
          admin.from("device_playlists").select("device_id").in("device_id", ids)
        )
      );
      for (const chunkRes of extraPlResults) {
        for (const row of chunkRes.data || []) {
          playlistCounts.set(row.device_id, (playlistCounts.get(row.device_id) || 0) + 1);
        }
      }
    }
    for (const raw of extraDevices) {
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
          vip_pass_plan: null,
          vip_pass_label: null,
          vip_pass_expires_at: null,
          vip_pass_source: null,
          latitude: null,
          longitude: null,
          playlists_count: playlistCounts.get(d.id) || 0,
          local_sources_count: Number(d.local_sources_count || 0),
          local_xtream_count: Number(d.local_xtream_count || 0),
          local_m3u_count: Number(d.local_m3u_count || 0),
          effective_status: eff.status,
          is_ps5_free_offer: eff.status === "active_1y" && isPs5FreeOfferDevice(d),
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

  const resellerNameById = new Map<string, string>();
  for (const r of resellersRes.data || []) {
    resellerNameById.set(r.id, r.display_name || r.email);
  }

  // Correlate & opportunistically backfill real Stripe fees on completed & refunded Stripe rows
  const stripeFeeBackfillById = new Map<
    string,
    {
      fee_cents: number;
      net_cents: number;
      payment_intent_id: string | null;
      charge_id: string | null;
      balance_txn_id: string | null;
    }
  >();

  const resolveStripeFeeFromSnapshot = (
    p: { id: string; provider: string; metadata: unknown }
  ) => {
    if (p.provider !== "stripe") return null;
    const meta = (p.metadata || {}) as Record<string, unknown>;
    const piId =
      typeof meta.stripe_payment_intent_id === "string" ? meta.stripe_payment_intent_id : null;
    const chargeId =
      typeof meta.stripe_charge_id === "string" ? meta.stripe_charge_id : null;
    const snap = stripeRecon
      ? stripeRecon.byPaymentId[p.id] ||
        (piId ? stripeRecon.byPaymentIntentId[piId] : undefined) ||
        (chargeId ? stripeRecon.byChargeId[chargeId] : undefined) ||
        null
      : null;
    if (snap) {
      return {
        fee_cents: snap.feeCents,
        net_cents: snap.netCents,
        payment_intent_id: snap.paymentIntentId,
        charge_id: snap.chargeId,
        balance_txn_id: snap.balanceTxnId,
      };
    }
    if (typeof meta.stripe_fee_cents === "number" && typeof meta.stripe_net_cents === "number") {
      return {
        fee_cents: meta.stripe_fee_cents,
        net_cents: meta.stripe_net_cents,
        payment_intent_id: piId,
        charge_id: chargeId,
        balance_txn_id:
          typeof meta.stripe_balance_txn_id === "string" ? meta.stripe_balance_txn_id : null,
      };
    }
    return null;
  };

  if (includeStripe && isStripeConfigured()) {
    const missingFeeRows: Array<{
      id: string;
      provider: string;
      provider_order_id: string | null;
      metadata: unknown;
      status: string;
    }> = [];
    for (const p of [...(paymentsRes.data || []), ...(refundedPaymentsRes.data || [])]) {
      if (p.provider !== "stripe") continue;
      if (resolveStripeFeeFromSnapshot(p)) continue;
      if (typeof p.provider_order_id === "string" && p.provider_order_id.startsWith("cs_")) {
        missingFeeRows.push(p);
      }
    }
    if (missingFeeRows.length > 0) {
      await Promise.allSettled(
        missingFeeRows.slice(0, 15).map(async (p) => {
          const meta = (p.metadata || {}) as Record<string, unknown>;
          const feeInfo = await retrieveStripeChargeFeeDetails({
            paymentIntentId:
              typeof meta.stripe_payment_intent_id === "string"
                ? meta.stripe_payment_intent_id
                : null,
            chargeId:
              typeof meta.stripe_charge_id === "string" ? meta.stripe_charge_id : null,
            sessionId: p.provider_order_id,
          });
          if (!feeInfo) return;
          stripeFeeBackfillById.set(p.id, {
            fee_cents: feeInfo.feeCents,
            net_cents: feeInfo.netCents,
            payment_intent_id: feeInfo.paymentIntentId,
            charge_id: feeInfo.chargeId,
            balance_txn_id: feeInfo.balanceTxnId,
          });
          const nextMeta: Record<string, unknown> = {
            ...meta,
            stripe_balance_txn_id: feeInfo.balanceTxnId,
            stripe_charge_id: feeInfo.chargeId,
            ...(feeInfo.paymentIntentId
              ? { stripe_payment_intent_id: feeInfo.paymentIntentId }
              : {}),
            stripe_fee_cents: feeInfo.feeCents,
            stripe_net_cents: feeInfo.netCents,
            ...(p.status === "refunded"
              ? { stripe_refund_fee_lost_cents: Math.max(0, feeInfo.feeCents) }
              : {}),
          };
          void admin.from("payments").update({ metadata: nextMeta }).eq("id", p.id);
        })
      );
    }
  }

  let matchedChargeFeesCents = 0;
  let matchedRefundFeesLostCents = 0;

  const enrichedPayments = (paymentsRes.data || []).map((p) => {
    const meta = (p.metadata || {}) as Record<string, unknown>;
    const metaMac = typeof meta.mac_address === "string" ? meta.mac_address.trim() : null;
    const matchedDevice =
      (p.device_id ? deviceById.get(p.device_id) : undefined) ||
      (metaMac ? deviceByMac.get(metaMac.toUpperCase()) : undefined) ||
      null;
    const mac = matchedDevice?.mac_address || metaMac;
    const resellerName = p.reseller_id ? resellerNameById.get(p.reseller_id) || null : null;
    const customerName =
      (typeof meta.customer_name === "string" && meta.customer_name.trim() ? meta.customer_name.trim() : null) ||
      (typeof meta.contact_name === "string" && meta.contact_name.trim() ? meta.contact_name.trim() : null) ||
      matchedDevice?.contact_name ||
      null;
    const feeResolved = stripeFeeBackfillById.get(p.id) || resolveStripeFeeFromSnapshot(p);
    const feeCents = feeResolved ? feeResolved.fee_cents : null;
    const netCents = feeResolved ? feeResolved.net_cents : p.amount_cents;
    if (feeCents !== null) matchedChargeFeesCents += feeCents;
    return {
      ...p,
      fee_cents: feeCents,
      net_cents: netCents,
      customer_name: customerName,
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
      admin_seen_at: typeof meta.admin_seen_at === "string" ? meta.admin_seen_at : null,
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

  const rawPendingStripe = pendingStripePaymentsRes.data || [];
  const stripeInspectMap = new Map<
    string,
    {
      stripe_state: "requires_action" | "processing" | "open_no_intent" | "expired" | "unknown";
      stripe_payment_intent_id: string | null;
      stripe_expires_at: string | null;
      stripe_email: string | null;
      stripe_error_code: string | null;
    }
  >();

  if (includeStripe && isStripeConfigured() && rawPendingStripe.length > 0) {
    const toInspect = rawPendingStripe
      .filter((p) => typeof p.provider_order_id === "string" && p.provider_order_id.startsWith("cs_"))
      .slice(0, 15);
    await Promise.allSettled(
      toInspect.map(async (p) => {
        const orderId = p.provider_order_id as string;
        try {
          const insp = await retrieveStripeCheckoutSession(orderId);
          let stripe_state:
            | "requires_action"
            | "processing"
            | "open_no_intent"
            | "expired"
            | "unknown" = "unknown";
          if (insp.status === "expired") {
            stripe_state = "expired";
          } else if (insp.paymentIntentStatus === "requires_action") {
            stripe_state = "requires_action";
          } else if (insp.paymentIntentStatus === "processing") {
            stripe_state = "processing";
          } else if (insp.status === "open" && !insp.paymentIntentId) {
            stripe_state = "open_no_intent";
          }
          stripeInspectMap.set(p.id, {
            stripe_state,
            stripe_payment_intent_id: insp.paymentIntentId,
            stripe_expires_at: insp.expiresAt,
            stripe_email: insp.customerEmail,
            stripe_error_code: insp.lastErrorCode,
          });
        } catch {
          // Keep default unknown state if Stripe lookup fails
        }
      })
    );
  }

  const enrichedPendingStripePayments = rawPendingStripe.map((p) => {
    const meta = (p.metadata || {}) as Record<string, unknown>;
    const dev = p.device_id ? deviceById.get(p.device_id) : undefined;
    const mac =
      dev?.mac_address ||
      (typeof meta.mac_address === "string" ? meta.mac_address : null);
    const resellerName =
      (p.reseller_id ? resellerNameById.get(p.reseller_id) : null) ||
      (typeof meta.reseller_name === "string" ? meta.reseller_name : null);
    const insp = stripeInspectMap.get(p.id);
    const email =
      p.customer_email ||
      insp?.stripe_email ||
      (typeof meta.contact_email === "string" ? meta.contact_email : null) ||
      dev?.contact_email ||
      null;
    return {
      ...p,
      customer_name:
        (typeof meta.customer_name === "string" && meta.customer_name.trim() ? meta.customer_name.trim() : null) ||
        (typeof meta.contact_name === "string" && meta.contact_name.trim() ? meta.contact_name.trim() : null) ||
        dev?.contact_name ||
        null,
      customer_email: email,
      mac_address: mac,
      reseller_name: resellerName,
      device_platform: dev?.platform || null,
      device_effective_status: dev?.effective_status || null,
      pack_label: typeof meta.pack_label === "string" ? meta.pack_label : null,
      stripe_state: insp?.stripe_state || "unknown",
      stripe_payment_intent_id: insp?.stripe_payment_intent_id || null,
      stripe_expires_at: insp?.stripe_expires_at || null,
      stripe_error_code: insp?.stripe_error_code || null,
    };
  });

  const enrichedRefundedPayments = (refundedPaymentsRes.data || []).map((p) => {
    const meta = (p.metadata || {}) as Record<string, unknown>;
    const metaMac = typeof meta.mac_address === "string" ? meta.mac_address.trim() : null;
    const matchedDevice =
      (p.device_id ? deviceById.get(p.device_id) : undefined) ||
      (metaMac ? deviceByMac.get(metaMac.toUpperCase()) : undefined) ||
      null;
    const mac = matchedDevice?.mac_address || metaMac;
    const resellerName = p.reseller_id ? resellerNameById.get(p.reseller_id) || null : null;
    const customerName =
      (typeof meta.customer_name === "string" && meta.customer_name.trim() ? meta.customer_name.trim() : null) ||
      (typeof meta.contact_name === "string" && meta.contact_name.trim() ? meta.contact_name.trim() : null) ||
      matchedDevice?.contact_name ||
      null;
    const feeResolved = stripeFeeBackfillById.get(p.id) || resolveStripeFeeFromSnapshot(p);
    const metaPiId =
      typeof meta.stripe_payment_intent_id === "string" ? meta.stripe_payment_intent_id : null;
    const metaChargeId =
      typeof meta.stripe_charge_id === "string" ? meta.stripe_charge_id : null;
    const snapRefundFeeLost = stripeRecon
      ? stripeRecon.refundFeeLostByPaymentId[p.id] ??
        (metaPiId ? stripeRecon.refundFeeLostByPaymentIntentId[metaPiId] : undefined) ??
        (metaChargeId ? stripeRecon.refundFeeLostByChargeId[metaChargeId] : undefined) ??
        null
      : null;
    const feeLostCents =
      typeof snapRefundFeeLost === "number"
        ? snapRefundFeeLost
        : typeof meta.stripe_refund_fee_lost_cents === "number"
          ? meta.stripe_refund_fee_lost_cents
          : feeResolved
            ? Math.max(0, feeResolved.fee_cents)
            : null;
    if (feeLostCents !== null) matchedRefundFeesLostCents += feeLostCents;
    return {
      ...p,
      fee_cents: feeResolved ? feeResolved.fee_cents : null,
      fee_lost_cents: feeLostCents,
      customer_name: customerName,
      device_id: matchedDevice?.id || p.device_id || null,
      mac_address: mac,
      device_country_code: matchedDevice?.country_code || null,
      device_city: matchedDevice?.city || null,
      device_platform: matchedDevice?.platform || null,
      device_effective_status: matchedDevice?.effective_status || null,
      reseller_name: resellerName,
      refunded_at: typeof meta.refunded_at === "string" ? meta.refunded_at : null,
      manual_refund: Boolean(meta.manual_refund),
    };
  });

  const vipOrderMetaByCode = new Map<
    string,
    {
      panel_bouquet: string | null;
      preferred_bouquet_label: string | null;
      detected_country: string | null;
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
      preferred_bouquet_label: null,
      detected_country: null,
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
      if (typeof meta.preferred_bouquet_label === "string" && meta.preferred_bouquet_label.trim()) {
        cur.preferred_bouquet_label = meta.preferred_bouquet_label.trim();
      }
      if (typeof meta.detected_country === "string" && meta.detected_country.trim()) {
        cur.detected_country = meta.detected_country.trim().toUpperCase();
      }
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
      country_code: matchedDev?.country_code || null,
      city: matchedDev?.city || null,
      panel_bouquet: meta?.panel_bouquet || null,
      preferred_bouquet_label: meta?.preferred_bouquet_label || null,
      detected_country: meta?.detected_country || null,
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

  // Compute 24h post-activation bonus follow-ups not yet contacted or dismissed for the current cycle
  const handledFollowupAtById = new Map<string, number>();
  const lastNudgeByKey = new Map<string, { at: string; auto: boolean }>();
  const recordNudge = (key: string | null | undefined, createdAt: string, auto: boolean) => {
    if (!key) return;
    const prev = lastNudgeByKey.get(key);
    if (!prev || createdAt > prev.at) lastNudgeByKey.set(key, { at: createdAt, auto });
  };
  for (const row of vipBonusFollowupAuditsRes.data || []) {
    if (row.action === "vip.pass24h_nudge_sent") {
      const createdAt = row.created_at || "";
      if (!createdAt) continue;
      const meta = (row.metadata || {}) as Record<string, unknown>;
      const isAuto = Boolean(meta.auto);
      if (row.target_id) recordNudge(`id:${row.target_id}`, createdAt, isAuto);
      if (typeof meta.device_id === "string" && meta.device_id) {
        recordNudge(`dev:${meta.device_id}`, createdAt, isAuto);
      }
      if (typeof meta.mac === "string" && meta.mac.trim()) {
        recordNudge(`mac:${meta.mac.trim().toUpperCase()}`, createdAt, isAuto);
      }
      continue;
    }
    if (!row.target_id) continue;
    const ts = Date.parse(row.created_at || "");
    if (!Number.isFinite(ts)) continue;
    const prev = handledFollowupAtById.get(row.target_id) ?? -Infinity;
    if (ts > prev) handledFollowupAtById.set(row.target_id, ts);
  }
  const enrichedBonusClaims = (vipBonusClaimsRes.error ? [] : vipBonusClaimsRes.data || []).map((c) => {
    const macNorm = c.mac_address ? c.mac_address.trim().toUpperCase() : null;
    const matchedDev =
      (c.device_id ? deviceById.get(c.device_id) : undefined) ||
      (macNorm ? deviceByMac.get(macNorm) : undefined) ||
      null;
    return {
      ...c,
      device_id: c.device_id || matchedDev?.id || null,
      country_code: matchedDev?.country_code || null,
      city: matchedDev?.city || null,
    };
  });

  const vipBonusFollowups = vipBonusFollowupRes.error
    ? []
    : (vipBonusFollowupRes.data || [])
        .filter((c) => {
          const endsMs = Date.parse(c.ends_at || "");
          if (!Number.isFinite(endsMs)) return false;
          const handledMs = handledFollowupAtById.get(c.id);
          return handledMs === undefined || handledMs < endsMs;
        })
        .map((c) => {
          const macNorm = c.mac_address ? c.mac_address.trim().toUpperCase() : null;
          const matchedDev =
            (c.device_id ? deviceById.get(c.device_id) : undefined) ||
            (macNorm ? deviceByMac.get(macNorm) : undefined) ||
            null;
          return {
            ...c,
            device_id: c.device_id || matchedDev?.id || null,
            country_code: matchedDev?.country_code || null,
            city: matchedDev?.city || null,
          };
        });

  const grossRevenueCents = b2cRevenueCents + b2bRevenueCents;
  const refundFeesLostCents = stripeRecon
    ? Math.max(matchedRefundFeesLostCents, stripeRecon.totalRefundFeesLostCents)
    : matchedRefundFeesLostCents;
  const chargeFeesCents = stripeRecon
    ? Math.max(
        matchedChargeFeesCents,
        Math.max(0, stripeRecon.totalChargeFeesCents - refundFeesLostCents)
      )
    : matchedChargeFeesCents;
  const disputeFeesCents = stripeRecon ? stripeRecon.totalDisputeFeesCents : 0;
  const totalFeesCents = chargeFeesCents + refundFeesLostCents + disputeFeesCents;
  const totalNetRevenueCents = grossRevenueCents - totalFeesCents;

  return NextResponse.json({
    profile: auth.profile,
    kpis: {
      total_devices: totalDevicesCount,
      trial_devices: trialCount,
      active_1y: active1yCount,
      paid_1y: paid1yCount,
      free_ps5_1y: freePs51yCount,
      paid_devices: paidTotal,
      active_lifetime: activeLifetimeCount,
      expired_devices: expiredCount,
      banned_devices: bannedCount,
      conversion_rate: conversionRate,
      b2c_revenue_cents: b2cRevenueCents,
      b2b_revenue_cents: b2bRevenueCents,
      total_revenue_cents: grossRevenueCents,
      charge_fees_cents: chargeFeesCents,
      refund_fees_lost_cents: refundFeesLostCents,
      dispute_fees_cents: disputeFeesCents,
      total_fees_cents: totalFeesCents,
      total_net_revenue_cents: totalNetRevenueCents,
      stripe_balance_available_cents: stripeRecon ? stripeRecon.availableCents : null,
      stripe_balance_pending_cents: stripeRecon ? stripeRecon.pendingCents : null,
      stripe_balance_total_cents: stripeRecon ? stripeRecon.totalBalanceCents : null,
      stripe_reconciliation_synced_at: stripeRecon ? stripeRecon.syncedAt : null,
      credits_in_circulation: creditsInCirculation,
      resellers_count: (resellersRes.data || []).filter((r) => r.role !== "super_admin").length,
      by_platform: byPlatform,
    },
    devices: filteredDevices,
    resellers: resellersRes.data || [],
    payments: enrichedPayments,
    pending_payments: enrichedPendingPayments,
    pending_stripe_payments: enrichedPendingStripePayments,
    refunded_payments: enrichedRefundedPayments,
    vip_orders: vipOrders,
    vip_bonus_claims: enrichedBonusClaims,
    vip_bonus_followups: vipBonusFollowups,
    vip_passes_visibility: vipPassesVisibilityState,
    recent_catalogue_views: (recentCatalogueViewsRes?.data || []).map((row) => {
      const dev = row.device_id ? deviceById.get(row.device_id) : undefined;
      return {
        id: String(row.id),
        device_id: row.device_id ? String(row.device_id) : null,
        vip_code: row.vip_code ? String(row.vip_code).trim().toUpperCase() : null,
        member_code:
          dev?.member_code || (dev?.mac_address ? deriveDeviceMemberCode(dev.mac_address) : null),
        mac_address: dev?.mac_address || null,
        contact_name: dev?.contact_name || null,
        platform: dev?.platform || null,
        city: dev?.city || null,
        country_code: row.country_code || dev?.country_code || null,
        created_at: String(row.created_at),
      };
    }),
    vouchers: (vouchersRes.data || []).map((v) => {
      const dev = v.redeemed_by_device_id ? deviceById.get(v.redeemed_by_device_id) : undefined;
      return {
        ...v,
        redeemed_by_member_code:
          dev?.member_code || (dev?.mac_address ? deriveDeviceMemberCode(dev.mac_address) : null),
        redeemed_by_mac: dev?.mac_address || null,
      };
    }),
    plans: plansRes.data || [],
    apps: appsRes.data || [],
    audit_logs: auditsRes.data || [],
    vip_logins: vipLoginEvents,
  });
}

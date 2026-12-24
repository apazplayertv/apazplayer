import { NextResponse } from "next/server";
import { requirePanelUser } from "@/lib/auth";
import { computeEffectiveLicense } from "@/lib/crypto";
import { getPayPalMeHandle, getPayPalMode, isPayPalConfigured } from "@/lib/payments/paypal";
import { isStripeConfigured } from "@/lib/payments/stripe";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import type { DeviceRow } from "@/lib/types";

function sanitizeOrSearch(raw: string): string {
  return raw.replace(/[,()%*\\]/g, " ").trim().slice(0, 80);
}

export async function GET(request: Request) {
  const auth = await requirePanelUser(["reseller", "sub_reseller", "super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { profile } = auth;
  const admin = createSupabaseAdmin();

  const url = new URL(request.url);
  const rawQ = (url.searchParams.get("q") || "").trim();
  const safeQ = sanitizeOrSearch(rawQ);
  const statusFilter = (url.searchParams.get("status") || "all").trim();
  const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
  const limit = Math.min(300, Math.max(20, Number(url.searchParams.get("limit")) || 200));
  const from = (page - 1) * limit;
  const to = from + limit - 1;

  const now = new Date();
  const nowIso = now.toISOString();
  const in15DaysIso = new Date(now.getTime() + 15 * 86_400_000).toISOString();

  let devicesQuery = admin
    .from("devices")
    .select(
      "id, app_id, mac_address, platform, status, trial_ends_at, license_activated_at, license_expires_at, note, transfer_count, last_seen_at, created_at, device_playlists(id, name, type, host_preview, is_locked_by_reseller)",
      { count: "exact" }
    )
    .eq("managed_by_reseller_id", profile.id)
    .order("updated_at", { ascending: false })
    .range(from, to);

  if (safeQ) {
    const pattern = `%${safeQ}%`;
    devicesQuery = devicesQuery.or(
      `mac_address.ilike.${pattern},note.ilike.${pattern},platform.ilike.${pattern}`
    );
  }

  if (statusFilter === "active") {
    devicesQuery = devicesQuery.or(
      `status.eq.active_lifetime,and(status.eq.active_1y,license_expires_at.gt.${nowIso})`
    );
  } else if (statusFilter === "expiring") {
    devicesQuery = devicesQuery
      .eq("status", "active_1y")
      .gt("license_expires_at", nowIso)
      .lte("license_expires_at", in15DaysIso);
  } else if (statusFilter === "trial") {
    devicesQuery = devicesQuery.eq("status", "trial").gt("trial_ends_at", nowIso);
  } else if (statusFilter === "banned") {
    devicesQuery = devicesQuery.eq("status", "banned");
  } else if (statusFilter === "expired") {
    devicesQuery = devicesQuery.or(
      `status.eq.expired,and(status.eq.trial,trial_ends_at.lte.${nowIso}),and(status.eq.active_1y,license_expires_at.lte.${nowIso})`
    );
  }

  const [devicesRes, statsRpcRes, subsRes, ledgerRes, plansRes, appsRes] = await Promise.all([
    devicesQuery,
    admin.rpc("rpc_reseller_overview_stats", { p_reseller_id: profile.id }),
    admin
      .from("profiles")
      .select("id, email, display_name, role, credits_balance, is_suspended, created_at")
      .eq("parent_id", profile.id)
      .order("created_at", { ascending: false }),
    admin
      .from("credit_ledger")
      .select("id, delta, balance_after, reason, note, created_at, device_id")
      .eq("reseller_id", profile.id)
      .order("created_at", { ascending: false })
      .limit(50),
    admin
      .from("pricing_plans")
      .select("*")
      .eq("kind", "b2b_credits")
      .eq("active", true)
      .order("sort_order", { ascending: true }),
    admin
      .from("apps")
      .select("id, name, trial_days")
      .eq("active", true)
      .order("name", { ascending: true }),
  ]);

  const enriched = (devicesRes.data || []).map((d) => {
    const eff = computeEffectiveLicense(d as unknown as DeviceRow, now);
    return {
      ...d,
      effective_status: eff.status,
      days_remaining: eff.daysRemaining,
    };
  });

  const rpcStats =
    !statsRpcRes.error && statsRpcRes.data && typeof statsRpcRes.data === "object"
      ? (statsRpcRes.data as {
          total_devices?: number;
          active_devices?: number;
          expiring_soon?: number;
          expired_devices?: number;
        })
      : null;

  const stats = {
    total_devices: rpcStats?.total_devices ?? (devicesRes.count ?? enriched.length),
    active_devices:
      rpcStats?.active_devices ??
      enriched.filter(
        (d) => d.effective_status === "active_1y" || d.effective_status === "active_lifetime"
      ).length,
    expiring_soon:
      rpcStats?.expiring_soon ??
      enriched.filter(
        (d) => d.effective_status === "active_1y" && d.days_remaining !== null && d.days_remaining <= 15
      ).length,
    expired_devices:
      rpcStats?.expired_devices ??
      enriched.filter((d) => d.effective_status === "expired").length,
    sub_resellers_count: (subsRes.data || []).length,
  };

  const filteredTotal = typeof devicesRes.count === "number" ? devicesRes.count : from + enriched.length;

  return NextResponse.json({
    profile,
    stats,
    devices: enriched,
    pagination: {
      page,
      limit,
      total: filteredTotal,
      has_more: from + enriched.length < filteredTotal,
    },
    sub_resellers: subsRes.data || [],
    ledger: ledgerRes.data || [],
    credit_packs: plansRes.data || [],
    apps: appsRes.data || [],
    providers: {
      stripe: isStripeConfigured(),
      paypal: isPayPalConfigured(),
      paypal_mode: getPayPalMode(),
      paypal_me_handle: getPayPalMeHandle(),
    },
  });
}

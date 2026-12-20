import { NextResponse } from "next/server";
import { requirePanelUser } from "@/lib/auth";
import { computeEffectiveLicense } from "@/lib/crypto";
import { getPayPalMeHandle, getPayPalMode, isPayPalConfigured } from "@/lib/payments/paypal";
import { isStripeConfigured } from "@/lib/payments/stripe";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import type { DeviceRow } from "@/lib/types";

export async function GET(request: Request) {
  const auth = await requirePanelUser(["reseller", "sub_reseller", "super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { profile } = auth;
  const admin = createSupabaseAdmin();

  const url = new URL(request.url);
  const q = (url.searchParams.get("q") || "").trim().toLowerCase();
  const statusFilter = (url.searchParams.get("status") || "all").trim();

  const [devicesRes, subsRes, ledgerRes, plansRes, appsRes] = await Promise.all([
    admin
      .from("devices")
      .select(
        "id, app_id, mac_address, platform, status, trial_ends_at, license_activated_at, license_expires_at, note, transfer_count, last_seen_at, created_at, device_playlists(id, name, type, host_preview, is_locked_by_reseller)"
      )
      .eq("managed_by_reseller_id", profile.id)
      .order("updated_at", { ascending: false })
      .limit(200),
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

  const now = new Date();
  const enriched = (devicesRes.data || []).map((d) => {
    const eff = computeEffectiveLicense(d as unknown as DeviceRow, now);
    return {
      ...d,
      effective_status: eff.status,
      days_remaining: eff.daysRemaining,
    };
  });

  const stats = {
    total_devices: enriched.length,
    active_devices: enriched.filter(
      (d) => d.effective_status === "active_1y" || d.effective_status === "active_lifetime"
    ).length,
    expiring_soon: enriched.filter(
      (d) => d.effective_status === "active_1y" && d.days_remaining !== null && d.days_remaining <= 15
    ).length,
    expired_devices: enriched.filter((d) => d.effective_status === "expired").length,
    sub_resellers_count: (subsRes.data || []).length,
  };

  const filteredDevices = enriched.filter((d) => {
    if (statusFilter !== "all") {
      if (statusFilter === "active") {
        if (d.effective_status !== "active_1y" && d.effective_status !== "active_lifetime") return false;
      } else if (statusFilter === "expiring") {
        if (d.effective_status !== "active_1y" || !d.days_remaining || d.days_remaining > 15) return false;
      } else if (d.effective_status !== statusFilter) {
        return false;
      }
    }
    if (q) {
      const hay = `${d.mac_address} ${d.note} ${d.platform}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return NextResponse.json({
    profile,
    stats,
    devices: filteredDevices,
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

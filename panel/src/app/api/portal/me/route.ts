import { NextResponse } from "next/server";
import { getPortalDevice } from "@/lib/auth";
import { computeEffectiveLicense, decryptJson } from "@/lib/crypto";
import { getPayPalMeHandle, getPayPalMode, isPayPalConfigured } from "@/lib/payments/paypal";
import { maskPlaylistUrl } from "@/lib/playlist-url";
import { isStripeConfigured } from "@/lib/payments/stripe";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import type { DevicePlaylistRow, PlaylistPayload } from "@/lib/types";

export async function GET() {
  const device = await getPortalDevice();
  if (!device) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }

  const admin = createSupabaseAdmin();
  const [playlistsRes, plansRes, paymentsRes] = await Promise.all([
    admin
      .from("device_playlists")
      .select("*")
      .eq("device_id", device.id)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true }),
    admin
      .from("pricing_plans")
      .select("*")
      .in("kind", ["b2c_1y", "b2c_lifetime"])
      .eq("active", true)
      .order("sort_order", { ascending: true }),
    admin
      .from("payments")
      .select("id, provider, kind, amount_cents, currency, status, completed_at, created_at")
      .eq("device_id", device.id)
      .eq("status", "completed")
      .order("created_at", { ascending: false })
      .limit(10),
  ]);

  const effective = computeEffectiveLicense(device);
  const playlists = ((playlistsRes.data || []) as DevicePlaylistRow[]).map((row) => {
    const decrypted = decryptJson<PlaylistPayload>(
      row.payload_enc,
      row.payload_iv,
      row.payload_tag
    );
    return {
      id: row.id,
      name: row.name,
      type: row.type,
      host_preview: row.host_preview,
      is_locked_by_reseller: row.is_locked_by_reseller,
      has_pin: Boolean(row.pin_hash),
      url: decrypted.type === "m3u" ? (row.is_locked_by_reseller ? "••••••••" : maskPlaylistUrl(decrypted.url)) : undefined,
      server: decrypted.type === "xtream" ? (row.is_locked_by_reseller ? "••••••••" : decrypted.server) : undefined,
      username: decrypted.type === "xtream" ? (row.is_locked_by_reseller ? "••••" : decrypted.username) : undefined,
      password: decrypted.type === "xtream" ? "••••••••" : undefined,
      updated_at: row.updated_at,
    };
  });

  const completedPayments = paymentsRes.data || [];

  return NextResponse.json({
    authenticated: true,
    device: {
      id: device.id,
      app_id: device.app_id,
      mac_address: device.mac_address,
      platform: device.platform,
      app_version: device.app_version,
      status: effective.status,
      usable: effective.usable,
      days_remaining: effective.daysRemaining,
      trial_starts_at: device.trial_starts_at,
      trial_ends_at: device.trial_ends_at,
      license_activated_at: device.license_activated_at,
      license_expires_at: device.license_expires_at,
      playlists_version: device.playlists_version,
      last_seen_at: device.last_seen_at,
    },
    playlists,
    plans: plansRes.data || [],
    payments: completedPayments,
    providers: {
      stripe: isStripeConfigured(),
      paypal: isPayPalConfigured(),
      paypal_mode: getPayPalMode(),
      paypal_me_handle: getPayPalMeHandle(),
    },
  });
}

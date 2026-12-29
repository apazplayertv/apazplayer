import { NextResponse } from "next/server";
import { isVipCatalogNetworkBlocked } from "@/lib/ip-guard";
import { createSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";
import { getVipSession } from "@/lib/vip-auth";
import { getActiveVipNewsItems } from "@/lib/vip-news";
import { getVipNewsState } from "@/lib/vip-news-server";
import { isVipRegionBlocked } from "@/lib/vip-region";
import { getVipPassesVisibilityState } from "@/lib/vip-visibility";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = await getVipSession();
  if (!session) {
    return NextResponse.json({ error: "Accès membre requis." }, { status: 401 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ enabled: false, has_catalog_access: false, items: [] });
  }

  const admin = createSupabaseAdmin();

  const [state, vipVisibility] = await Promise.all([
    getVipNewsState(admin),
    getVipPassesVisibilityState(admin),
  ]);

  // Fast path: match the exact catalogue visibility & blocking rules from /api/vip/me
  let canSeeCatalog = false;
  if (vipVisibility.visible) {
    let deviceCountry: string | null = null;
    let macAddress: string | null = session.macAddress || null;

    if (session.deviceId) {
      const { data } = await admin
        .from("devices")
        .select("country_code, mac_address")
        .eq("id", session.deviceId)
        .maybeSingle();
      if (data) {
        deviceCountry = typeof data.country_code === "string" ? data.country_code : null;
        if (typeof data.mac_address === "string" && data.mac_address) {
          macAddress = data.mac_address;
        }
      }
    } else if (session.macAddress) {
      const { data } = await admin
        .from("devices")
        .select("country_code, mac_address")
        .eq("mac_address", session.macAddress)
        .maybeSingle();
      if (data) {
        deviceCountry = typeof data.country_code === "string" ? data.country_code : null;
      }
    }

    const vipGeoBlocked = isVipRegionBlocked({
      request,
      deviceCountry,
      sessionCode: session.code,
      macAddress,
      blockedCountries: vipVisibility.blocked_countries,
    });
    const catalogNetworkBlock = vipGeoBlocked
      ? { blocked: false, reason: null }
      : await isVipCatalogNetworkBlocked({
          request,
          sessionCode: session.code,
          source: "vip_news",
        });

    canSeeCatalog = !vipGeoBlocked && !catalogNetworkBlock.blocked;
  }

  return NextResponse.json({
    enabled: state.enabled,
    has_catalog_access: canSeeCatalog,
    items: getActiveVipNewsItems(state, { canSeeCatalog }),
  });
}

import { NextResponse } from "next/server";
import { setPortalSessionCookie } from "@/lib/auth";
import { resolveVipSessionAndDevice } from "@/lib/vip-device";

export const runtime = "nodejs";

/**
 * Safely opens a /portal session cookie directly from a verified VIP session
 * so the device_key never appears in URL query strings, browser history, or logs.
 */
export async function POST() {
  const { session, device } = await resolveVipSessionAndDevice();
  if (!session) {
    return NextResponse.json(
      { error: "Accès membre requis." },
      { status: 401 }
    );
  }
  if (!device) {
    return NextResponse.json({ ok: false, redirect_url: "/portal" });
  }

  await setPortalSessionCookie({
    id: device.id,
    mac_address: device.mac_address,
    app_id: device.app_id,
  });

  return NextResponse.json({ ok: true, redirect_url: "/portal" });
}

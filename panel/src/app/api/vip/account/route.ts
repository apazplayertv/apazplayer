import { NextResponse } from "next/server";
import { getAccountLinkForDevice } from "@/lib/account-sync";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { deriveDeviceMemberCode } from "@/lib/vip-auth";
import { resolveVipSessionAndDevice } from "@/lib/vip-device";

export const runtime = "nodejs";

export async function GET() {
  const { session, device } = await resolveVipSessionAndDevice();
  if (!session) {
    return NextResponse.json(
      { error: "Member access required.", error_code: "auth_required" },
      { status: 401 }
    );
  }
  if (!device) {
    return NextResponse.json({
      migration_ready: true,
      account: null,
      current_device_id: null,
      devices: [],
    });
  }

  const admin = createSupabaseAdmin();

  // Vérification douce : si la migration 028 n'est pas encore jouée,
  // renvoie migration_ready=false (HTTP 200) pour ne jamais casser le portail.
  const probe = await admin.from("apaz_accounts").select("id").limit(1);
  if (probe.error) {
    return NextResponse.json({
      migration_ready: false,
      account: null,
      current_device_id: device.id,
      devices: [],
    });
  }

  const link = await getAccountLinkForDevice(admin, device.id);
  if (!link) {
    return NextResponse.json({
      migration_ready: true,
      account: null,
      current_device_id: device.id,
      devices: [
        {
          device_id: device.id,
          mac_address: device.mac_address,
          member_code: device.member_code || deriveDeviceMemberCode(device.mac_address),
          platform: device.platform,
          label: device.platform.toUpperCase(),
          sync_enabled: true,
          is_current: true,
          is_primary: true,
          linked_at: null,
        },
      ],
    });
  }

  const { data: account } = await admin
    .from("apaz_accounts")
    .select("id, primary_device_id, label, playlists_version, created_at")
    .eq("id", link.account_id)
    .maybeSingle();

  const { data: links } = await admin
    .from("account_devices")
    .select("device_id, label, sync_enabled, linked_at")
    .eq("account_id", link.account_id)
    .order("linked_at", { ascending: true });

  const deviceIds = (links || []).map((l) => l.device_id);
  const { data: deviceRows } = deviceIds.length
    ? await admin
        .from("devices")
        .select("id, mac_address, member_code, platform, app_version, last_seen_at")
        .in("id", deviceIds)
    : { data: [] };

  const deviceMap = new Map(
    (deviceRows || []).map((d) => [d.id, d])
  );

  const devices = (links || []).map((l) => {
    const info = deviceMap.get(l.device_id);
    const mac = info?.mac_address || "";
    return {
      device_id: l.device_id,
      mac_address: mac,
      member_code: info?.member_code || (mac ? deriveDeviceMemberCode(mac) : ""),
      platform: info?.platform || "unknown",
      app_version: info?.app_version || "",
      label: l.label || info?.platform?.toUpperCase() || "Appareil",
      sync_enabled: Boolean(l.sync_enabled),
      is_current: l.device_id === device.id,
      is_primary: account?.primary_device_id === l.device_id,
      linked_at: l.linked_at,
    };
  });

  return NextResponse.json({
    migration_ready: true,
    account: account || null,
    current_device_id: device.id,
    devices,
  });
}

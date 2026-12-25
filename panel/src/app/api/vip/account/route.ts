import { NextResponse } from "next/server";
import { getAccountLinkForDevice } from "@/lib/account-sync";
import { compareAppVersions } from "@/lib/app-version";
import { findSameClientSiblingDevices } from "@/lib/sibling-devices";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { deriveDeviceMemberCode } from "@/lib/vip-auth";
import { resolveVipSessionAndDevice } from "@/lib/vip-device";

export const runtime = "nodejs";

export async function GET(request: Request) {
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

  const minSyncVersions = {
    windows: "1.0.20",
    android: "1.0.38",
    android_tv: "1.0.38",
    ps5: "1.0.38",
  };

  const SUGGEST_MAX_INACTIVE_MS = 14 * 24 * 60 * 60_000;
  const SAME_PLATFORM_REINSTALL_MS = 48 * 60 * 60_000;
  const nowMs = Date.now();
  const currentPlatform = String(device.platform || "").trim().toLowerCase();
  const currentVersion = String(device.app_version || "").trim();

  // Never auto-suggest a sibling on the same platform with a different app version
  // (typical PS5/app update that generated a new device_id / license_seed.txt).
  // Users who genuinely own two consoles on different versions can still link manually.
  const isLikelySameDeviceUpdate = (sibPlatform: string, sibVersion: string): boolean => {
    if (!sibPlatform || sibPlatform !== currentPlatform) return false;
    const cmp = compareAppVersions(sibVersion, currentVersion);
    return cmp !== null && cmp !== 0;
  };

  // Suggest same-client devices that are not yet linked so users can link & sync in 1 click.
  // Skip stale/inactive devices (>14d) and likely same-platform reinstalls (>48h inactive).
  let suggestedDevices: Array<{
    member_code: string;
    platform: string;
    app_version: string;
    playlists_count: number;
    last_seen_at: string | null;
  }> = [];

  if (!link) {
    try {
      const siblings = await findSameClientSiblingDevices(admin, request, device);
      if (siblings.length > 0) {
        const sibIds = siblings.map((s) => s.id);
        const [sibDevsRes, sibPlsRes] = await Promise.all([
          admin
            .from("devices")
            .select("id, platform, app_version, status, last_seen_at")
            .in("id", sibIds),
          admin
            .from("device_playlists")
            .select("device_id")
            .in("device_id", sibIds),
        ]);
        const plCountMap = new Map<string, number>();
        for (const r of sibPlsRes.data || []) {
          plCountMap.set(r.device_id, (plCountMap.get(r.device_id) || 0) + 1);
        }
        const devInfoMap = new Map((sibDevsRes.data || []).map((d) => [d.id, d]));
        suggestedDevices = siblings
          .map((s) => {
            const info = devInfoMap.get(s.id);
            if (!info || info.status === "banned") return null;
            const lastSeenMs = info.last_seen_at ? Date.parse(String(info.last_seen_at)) : 0;
            if (!Number.isFinite(lastSeenMs) || nowMs - lastSeenMs > SUGGEST_MAX_INACTIVE_MS) {
              return null;
            }
            const sibPlatform = String(info.platform || "unknown").trim().toLowerCase();
            const sibVersion = String(info.app_version || "");
            if (sibPlatform === currentPlatform && nowMs - lastSeenMs > SAME_PLATFORM_REINSTALL_MS) {
              return null;
            }
            if (isLikelySameDeviceUpdate(sibPlatform, sibVersion)) {
              return null;
            }
            return {
              member_code: s.memberCode,
              platform: sibPlatform,
              app_version: sibVersion,
              playlists_count: plCountMap.get(s.id) || 0,
              last_seen_at: info.last_seen_at ? String(info.last_seen_at) : null,
            };
          })
          .filter(
            (x): x is {
              member_code: string;
              platform: string;
              app_version: string;
              playlists_count: number;
              last_seen_at: string | null;
            } => Boolean(x)
          );
      }
    } catch {
      suggestedDevices = [];
    }

    return NextResponse.json({
      migration_ready: true,
      account: null,
      current_device_id: device.id,
      min_sync_versions: minSyncVersions,
      library_sync: null,
      devices: [
        {
          device_id: device.id,
          mac_address: device.mac_address,
          member_code: device.member_code || deriveDeviceMemberCode(device.mac_address),
          platform: device.platform,
          app_version: device.app_version || "",
          label: device.platform.toUpperCase(),
          sync_enabled: true,
          is_current: true,
          is_primary: true,
          linked_at: null,
        },
      ],
      suggested_devices: suggestedDevices,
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

  const linkedIdSet = new Set(deviceIds);
  let librarySync: { version: number; updated_at: string } | null = null;
  try {
    const [siblings, libRes] = await Promise.all([
      findSameClientSiblingDevices(admin, request, device),
      admin
        .from("account_library_state")
        .select("version, updated_at")
        .eq("account_id", link.account_id)
        .maybeSingle(),
    ]);
    if (libRes.data && typeof libRes.data.updated_at === "string") {
      librarySync = {
        version: Number(libRes.data.version || 1),
        updated_at: libRes.data.updated_at,
      };
    }
    const unlinkedSibs = siblings.filter((s) => !linkedIdSet.has(s.id));
    if (unlinkedSibs.length > 0) {
      const sibIds = unlinkedSibs.map((s) => s.id);
      const [sibDevsRes, sibPlsRes] = await Promise.all([
        admin.from("devices").select("id, platform, app_version, status, last_seen_at").in("id", sibIds),
        admin.from("device_playlists").select("device_id").in("device_id", sibIds),
      ]);
      const plCountMap = new Map<string, number>();
      for (const r of sibPlsRes.data || []) {
        plCountMap.set(r.device_id, (plCountMap.get(r.device_id) || 0) + 1);
      }
      const devInfoMap = new Map((sibDevsRes.data || []).map((d) => [d.id, d]));
      suggestedDevices = unlinkedSibs
        .map((s) => {
          const info = devInfoMap.get(s.id);
          if (!info || info.status === "banned") return null;
          const lastSeenMs = info.last_seen_at ? Date.parse(String(info.last_seen_at)) : 0;
          if (!Number.isFinite(lastSeenMs) || nowMs - lastSeenMs > SUGGEST_MAX_INACTIVE_MS) {
            return null;
          }
          const sibPlatform = String(info.platform || "unknown").trim().toLowerCase();
          const sibVersion = String(info.app_version || "");
          if (sibPlatform === currentPlatform && nowMs - lastSeenMs > SAME_PLATFORM_REINSTALL_MS) {
            return null;
          }
          if (isLikelySameDeviceUpdate(sibPlatform, sibVersion)) {
            return null;
          }
          return {
            member_code: s.memberCode,
            platform: sibPlatform,
            app_version: sibVersion,
            playlists_count: plCountMap.get(s.id) || 0,
            last_seen_at: info.last_seen_at ? String(info.last_seen_at) : null,
          };
        })
        .filter(
          (x): x is {
            member_code: string;
            platform: string;
            app_version: string;
            playlists_count: number;
            last_seen_at: string | null;
          } => Boolean(x)
        );
    }
  } catch {
    suggestedDevices = [];
  }

  return NextResponse.json({
    migration_ready: true,
    account: account || null,
    current_device_id: device.id,
    min_sync_versions: minSyncVersions,
    library_sync: librarySync,
    devices,
    suggested_devices: suggestedDevices,
  });
}

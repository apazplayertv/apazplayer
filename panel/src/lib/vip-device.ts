import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";
import type { DeviceRow } from "@/lib/types";
import { deriveDeviceMemberCode, getVipSession } from "@/lib/vip-auth";

const MEMBER_CODE_REGEX = /^APZ-[A-Z2-9]{6}$/;

/**
 * Resolves a device by its deterministic Member Code (APZ-XXXXXX).
 *
 * 1. Fast O(1) indexed lookup on `devices.member_code` (post-migration 018).
 * 2. If not found (unbackfilled legacy row or pre-migration DB), paginates in
 *    1,000-row pages (never truncated by PostgREST's 1,000-row max-rows cap)
 *    and automatically backfills `member_code` once found.
 */
export async function findDeviceByMemberCode<T = DeviceRow>(
  admin: SupabaseClient,
  rawCode: string,
  selectColumns = "*",
  fallbackSelectColumns?: string
): Promise<T | null> {
  const normCode = String(rawCode || "").trim().toUpperCase().replace(/\s+/g, "");
  if (!MEMBER_CODE_REGEX.test(normCode)) return null;

  let hasMemberCodeColumn = true;
  let activeSelect = selectColumns;

  // 1. O(1) indexed lookup on `member_code`
  const direct = await admin
    .from("devices")
    .select(activeSelect)
    .eq("member_code", normCode)
    .neq("status", "banned")
    .maybeSingle();

  if (!direct.error && direct.data) {
    return direct.data as unknown as T;
  }

  if (direct.error) {
    const msg = direct.error.message || "";
    if (/member_code/i.test(msg)) {
      hasMemberCodeColumn = false;
    } else if (fallbackSelectColumns && /contact_|latitude|longitude/i.test(msg)) {
      activeSelect = fallbackSelectColumns;
      const retryDirect = await admin
        .from("devices")
        .select(activeSelect)
        .eq("member_code", normCode)
        .neq("status", "banned")
        .maybeSingle();
      if (!retryDirect.error && retryDirect.data) {
        return retryDirect.data as unknown as T;
      }
      if (retryDirect.error && /member_code/i.test(retryDirect.error.message || "")) {
        hasMemberCodeColumn = false;
      }
    }
  }

  // 2. Paginated fallback (only scans rows with member_code IS NULL when column exists)
  const pageSize = 1000;
  const maxPages = 50; // Up to 50,000 unbackfilled rows safely without hitting PostgREST 1,000 cap
  for (let page = 0; page < maxPages; page++) {
    const from = page * pageSize;
    const to = from + pageSize - 1;

    let query = admin
      .from("devices")
      .select("id, mac_address")
      .neq("status", "banned")
      .order("last_seen_at", { ascending: false })
      .range(from, to);

    if (hasMemberCodeColumn) {
      query = query.is("member_code", null);
    }

    const { data: rows, error } = await query;
    if (error || !rows || rows.length === 0) break;

    for (const row of rows) {
      if (row.mac_address && deriveDeviceMemberCode(row.mac_address) === normCode) {
        // Backfill member_code so all future lookups are O(1)
        if (hasMemberCodeColumn) {
          void admin
            .from("devices")
            .update({ member_code: normCode })
            .eq("id", row.id)
            .is("member_code", null);
        }

        if (activeSelect === "id, mac_address" || activeSelect === "mac_address" || activeSelect === "id") {
          return row as unknown as T;
        }

        const full = await admin
          .from("devices")
          .select(activeSelect)
          .eq("id", row.id)
          .maybeSingle();
        if (!full.error && full.data) {
          return full.data as unknown as T;
        }
        if (fallbackSelectColumns) {
          const retryFull = await admin
            .from("devices")
            .select(fallbackSelectColumns)
            .eq("id", row.id)
            .maybeSingle();
          if (!retryFull.error && retryFull.data) {
            return retryFull.data as unknown as T;
          }
        }
        return row as unknown as T;
      }
    }

    if (rows.length < pageSize) break;
  }

  return null;
}

/**
 * Lightweight fire-and-forget backfill for devices missing `member_code`
 * (called opportunistically from admin overview so existing devices migrate automatically).
 */
export async function backfillMissingMemberCodes(
  admin: SupabaseClient,
  devices: Array<{ id?: unknown; mac_address?: unknown; member_code?: unknown }>,
  maxBatch = 50
): Promise<void> {
  const missing = devices
    .filter((d) => typeof d.id === "string" && typeof d.mac_address === "string" && !d.member_code)
    .slice(0, maxBatch);
  if (missing.length === 0) return;

  await Promise.allSettled(
    missing.map((d) =>
      admin
        .from("devices")
        .update({ member_code: deriveDeviceMemberCode(String(d.mac_address)) })
        .eq("id", String(d.id))
        .is("member_code", null)
    )
  );
}

export async function resolveVipSessionAndDevice(): Promise<{
  session: Awaited<ReturnType<typeof getVipSession>>;
  device: DeviceRow | null;
}> {
  const session = await getVipSession();
  if (!session) return { session: null, device: null };
  if (!isSupabaseConfigured()) return { session, device: null };

  const admin = createSupabaseAdmin();

  if (session.deviceId) {
    const { data } = await admin
      .from("devices")
      .select("*")
      .eq("id", session.deviceId)
      .neq("status", "banned")
      .maybeSingle();
    if (data) return { session, device: data as DeviceRow };
  }

  if (session.macAddress) {
    const { data } = await admin
      .from("devices")
      .select("*")
      .eq("mac_address", session.macAddress)
      .neq("status", "banned")
      .maybeSingle();
    if (data) return { session, device: data as DeviceRow };
  }

  if (MEMBER_CODE_REGEX.test(session.code.toUpperCase())) {
    const found = await findDeviceByMemberCode<DeviceRow>(admin, session.code, "*");
    if (found) return { session, device: found };
  }

  return { session, device: null };
}

import { createSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";
import type { DeviceRow } from "@/lib/types";
import { deriveDeviceMemberCode, getVipSession } from "@/lib/vip-auth";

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

  if (/^APZ-[A-Z2-9]{6}$/i.test(session.code)) {
    const { data: candidates } = await admin
      .from("devices")
      .select("*")
      .neq("status", "banned")
      .order("last_seen_at", { ascending: false })
      .limit(5000);
    const normCode = session.code.toUpperCase();
    const found = (candidates || []).find(
      (c) => c.mac_address && deriveDeviceMemberCode(c.mac_address) === normCode
    );
    if (found) return { session, device: found as DeviceRow };
  }

  return { session, device: null };
}

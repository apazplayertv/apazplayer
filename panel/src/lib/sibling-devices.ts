import type { SupabaseClient } from "@supabase/supabase-js";
import { extractDeviceContact } from "@/lib/device-contact";
import { getClientIp } from "@/lib/rate-limit";
import { deriveDeviceMemberCode } from "@/lib/vip-auth";

export interface SiblingDeviceRef {
  id: string;
  memberCode: string;
}

/**
 * Safely finds other devices belonging to the same client:
 * 1) Same verified contact_email on the device profile, OR
 * 2) Exact same (ip_address + user_agent) in audit_logs vip.member_login within 24h.
 *
 * Returns only IDs and derived APZ-XXXXXX member codes (never leaks MAC/email).
 */
export async function findSameClientSiblingDevices(
  admin: SupabaseClient,
  request: Request,
  currentDevice: {
    id: string;
    mac_address: string;
    member_code?: string | null;
    note?: string | null;
    contact_email?: string | null;
  }
): Promise<SiblingDeviceRef[]> {
  const byId = new Map<string, SiblingDeviceRef>();
  const currentCode =
    (typeof currentDevice.member_code === "string" && currentDevice.member_code.trim().toUpperCase()) ||
    (currentDevice.mac_address ? deriveDeviceMemberCode(currentDevice.mac_address) : "");

  const contact = extractDeviceContact(currentDevice as unknown as Record<string, unknown>);
  if (contact.email) {
    const { data: emailSiblings } = await admin
      .from("devices")
      .select("id, mac_address, member_code")
      .ilike("contact_email", contact.email)
      .neq("id", currentDevice.id)
      .limit(10);

    for (const sib of emailSiblings || []) {
      const id = String(sib.id || "");
      if (!id || id === currentDevice.id) continue;
      const code =
        (typeof sib.member_code === "string" && sib.member_code.trim().toUpperCase()) ||
        (sib.mac_address ? deriveDeviceMemberCode(String(sib.mac_address)) : "");
      if (/^APZ-[A-Z2-9]{6}$/.test(code) && code !== currentCode) {
        byId.set(id, { id, memberCode: code });
      }
    }
  }

  const reqIp = getClientIp(request);
  const reqUa = (request.headers.get("user-agent") || "").trim();
  if (reqIp && reqIp !== "unknown") {
    const sinceIso = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
    const { data: recentLogins } = await admin
      .from("audit_logs")
      .select("target_id, metadata")
      .eq("action", "vip.member_login")
      .eq("ip_address", reqIp)
      .gte("created_at", sinceIso)
      .limit(30);

    const candidateIds = Array.from(
      new Set(
        (recentLogins || [])
          .filter((l) => !((l.metadata || {}) as Record<string, unknown>).admin_preview)
          .map((l) => (typeof l.target_id === "string" ? l.target_id : ""))
          .filter((id) => id && id !== currentDevice.id)
      )
    );

    // Fetch last_ip so an admin inspecting a foreign client's /vip never pulls that client in.
    const lastIpById = new Map<string, string>();
    if (candidateIds.length > 0) {
      const { data: candDevs } = await admin
        .from("devices")
        .select("id, last_ip")
        .in("id", candidateIds);
      for (const cd of candDevs || []) {
        if (cd.id && typeof cd.last_ip === "string") {
          lastIpById.set(String(cd.id), cd.last_ip.trim());
        }
      }
    }

    for (const log of recentLogins || []) {
      const meta = (log.metadata || {}) as Record<string, unknown>;
      if (meta.admin_preview) continue;
      const id = typeof log.target_id === "string" ? log.target_id : "";
      const code = typeof meta.code === "string" ? meta.code.trim().toUpperCase() : "";
      if (!id || id === currentDevice.id || !/^APZ-[A-Z2-9]{6}$/.test(code) || code === currentCode) {
        continue;
      }
      const sameLastIp = lastIpById.get(id) === reqIp;
      const samePhoneUa =
        reqUa.length >= 20 &&
        typeof meta.user_agent === "string" &&
        meta.user_agent.trim() === reqUa;
      if (sameLastIp || samePhoneUa) {
        byId.set(id, { id, memberCode: code });
      }
    }
  }

  return Array.from(byId.values()).slice(0, 10);
}

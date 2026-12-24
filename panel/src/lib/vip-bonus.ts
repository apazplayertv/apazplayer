import type { SupabaseClient } from "@supabase/supabase-js";
import type { VipSessionInfo } from "@/lib/vip-auth";
import { findDeviceByMemberCode } from "@/lib/vip-device";

/** Nombre maximum de bonus distribués par jour (réinitialisé à minuit heure de Paris). */
export const BONUS_QUOTA = 3;
/** Durée du Pass VIP offert (décompte démarré à l'activation par l'équipe). */
export const BONUS_HOURS = 24;
/** Fin de l'opération : 31 décembre 2026, 23:59:59 heure de Paris (UTC+1). */
export const BONUS_DEADLINE_ISO = "2026-12-31T22:59:59.000Z";

/** Début de la journée en cours (heure de Paris) en ISO UTC pour le quota journalier. */
export function getParisDayStartIso(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const y = Number(parts.find((p) => p.type === "year")?.value || now.getUTCFullYear());
  const m = Number(parts.find((p) => p.type === "month")?.value || now.getUTCMonth() + 1);
  const d = Number(parts.find((p) => p.type === "day")?.value || now.getUTCDate());
  // Détermine l'offset Paris exact (CET +1 / CEST +2) pour cette date à minuit
  const utcMidnight = new Date(Date.UTC(y, m - 1, d, 0, 0, 0));
  const parisStr = utcMidnight.toLocaleString("en-US", { timeZone: "Europe/Paris" });
  const utcStr = utcMidnight.toLocaleString("en-US", { timeZone: "UTC" });
  const offsetMs = new Date(parisStr).getTime() - new Date(utcStr).getTime();
  return new Date(utcMidnight.getTime() - offsetMs).toISOString();
}

export type BonusStatus = "pending" | "active" | "expired" | "cancelled";

export interface BonusClaimPublic {
  status: BonusStatus;
  claimed_at: string;
  activated_at: string | null;
  ends_at: string | null;
  duration_hours?: number | null;
  extension_used?: boolean;
}

export interface BonusStatePayload {
  enabled: boolean;
  quota?: number;
  remaining?: number;
  hours?: number;
  deadline?: string;
  ended?: boolean;
  claim?: BonusClaimPublic | null;
}

export function isMissingBonusTable(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return err.code === "42P01" || err.code === "PGRST205" || /vip_bonus_claims|claim_vip_bonus/i.test(err.message || "");
}

/** Marque comme expirés les bonus actifs dont la fin est dépassée. */
export async function expireElapsedBonuses(admin: SupabaseClient): Promise<void> {
  await admin
    .from("vip_bonus_claims")
    .update({ status: "expired" })
    .eq("status", "active")
    .lt("ends_at", new Date().toISOString());
}

export async function countTakenBonuses(admin: SupabaseClient): Promise<number | null> {
  const { count, error } = await admin
    .from("vip_bonus_claims")
    .select("id", { count: "exact", head: true })
    .neq("status", "cancelled");
  if (error) return null;
  return count || 0;
}

export async function countTakenBonusesToday(admin: SupabaseClient): Promise<number | null> {
  const dayStartIso = getParisDayStartIso();
  const { count, error } = await admin
    .from("vip_bonus_claims")
    .select("id", { count: "exact", head: true })
    .neq("status", "cancelled")
    .gte("claimed_at", dayStartIso);
  if (error) return null;
  return count || 0;
}

/** Retrouve l'appareil lié à la session membre (id, MAC). */
export async function resolveSessionDevice(
  admin: SupabaseClient,
  session: VipSessionInfo
): Promise<{ id: string; mac_address: string } | null> {
  if (session.deviceId) {
    const { data } = await admin.from("devices").select("id, mac_address").eq("id", session.deviceId).maybeSingle();
    if (data?.id) return { id: String(data.id), mac_address: String(data.mac_address) };
  }
  if (session.macAddress) {
    const { data } = await admin
      .from("devices")
      .select("id, mac_address")
      .eq("mac_address", session.macAddress)
      .maybeSingle();
    if (data?.id) return { id: String(data.id), mac_address: String(data.mac_address) };
  }
  if (/^APZ-[A-Z2-9]{6}$/i.test(session.code)) {
    const found = await findDeviceByMemberCode<{ id: string; mac_address: string }>(
      admin,
      session.code,
      "id, mac_address"
    );
    if (found?.id) return { id: String(found.id), mac_address: String(found.mac_address) };
  }
  return null;
}

/** Construit l'état complet du bonus pour une session membre (réutilisé par /api/vip/bonus et /api/vip/me). */
export async function buildBonusState(
  admin: SupabaseClient,
  session: VipSessionInfo,
  resolvedDevice?: { id: string; mac_address: string } | null
): Promise<BonusStatePayload> {
  try {
    await expireElapsedBonuses(admin);

    const takenToday = await countTakenBonusesToday(admin);
    if (takenToday === null) return { enabled: false };

    const device = resolvedDevice !== undefined ? resolvedDevice : await resolveSessionDevice(admin, session);
    let claim: BonusClaimPublic | null = null;
    if (device) {
      const { data } = await admin
        .from("vip_bonus_claims")
        .select("id, status, duration_hours, claimed_at, activated_at, ends_at")
        .eq("mac_address", device.mac_address)
        .neq("status", "cancelled")
        .maybeSingle();
      if (data) {
        const { count: extCount } = await admin
          .from("audit_logs")
          .select("id", { count: "exact", head: true })
          .eq("target_id", data.id)
          .in("action", ["vip.bonus_extension_requested", "vip.bonus_extended"]);
        claim = {
          status: data.status as BonusStatus,
          claimed_at: data.claimed_at,
          activated_at: data.activated_at,
          ends_at: data.ends_at,
          duration_hours: typeof data.duration_hours === "number" ? data.duration_hours : null,
          extension_used: (extCount || 0) > 0,
        };
      }
    }

    return {
      enabled: true,
      quota: BONUS_QUOTA,
      remaining: Math.max(BONUS_QUOTA - takenToday, 0),
      hours: BONUS_HOURS,
      deadline: BONUS_DEADLINE_ISO,
      ended: Date.now() > new Date(BONUS_DEADLINE_ISO).getTime(),
      claim,
    };
  } catch (err) {
    console.error("[vip-bonus] buildBonusState failed:", err);
    return { enabled: false };
  }
}

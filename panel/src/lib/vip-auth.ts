import crypto from "node:crypto";
import { cookies } from "next/headers";
import { signToken, verifyToken } from "./crypto";
import { createSupabaseAdmin, isSupabaseConfigured } from "./supabase/server";

export const VIP_COOKIE_NAME = "apaz_vip_session";
export const VIP_BOUTIQUE_COOKIE_NAME = "apaz_vip_boutique";
const VIP_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days for persistent PWA/mobile login
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function getVipMasterPassword(): string | null {
  const envPass = process.env.VIP_ACCESS_PASSWORD?.trim();
  if (envPass) return envPass;
  if (process.env.NODE_ENV === "production") {
    return null;
  }
  return "APAZVIP2026";
}

export function verifyMasterPassword(candidate: string): boolean {
  const expected = getVipMasterPassword();
  if (!expected) return false;
  const a = crypto.createHash("sha256").update(String(candidate || "").trim()).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

export function generateVipAccessCode(): string {
  let block = "";
  for (let i = 0; i < 6; i++) {
    block += CODE_ALPHABET[crypto.randomInt(0, CODE_ALPHABET.length)];
  }
  return `VIP-${block.slice(0, 3)}${block.slice(3)}`;
}

/**
 * Deterministic, permanent per-device Member Code (e.g. APZ-7K4M9P) derived
 * via HMAC-SHA256 from the device's normalized MAC address. Zero DB migration
 * required, survives app reinstalls, and lets /vip auto-fill the device MAC.
 */
export function deriveDeviceMemberCode(macAddress: string): string {
  const normalizedMac = String(macAddress || "").trim().toUpperCase();
  const envSecret =
    process.env.SESSION_SECRET_HEX?.trim() ||
    process.env.MAC_DERIVATION_SALT?.trim();
  if (!envSecret && process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET_HEX or MAC_DERIVATION_SALT is required in production");
  }
  const secret = envSecret || "apazplayer-member-code-v1";
  const digest = crypto
    .createHmac("sha256", secret)
    .update(`member-code:${normalizedMac}`)
    .digest();
  let block = "";
  for (let i = 0; i < 6; i++) {
    block += CODE_ALPHABET[digest[i] % CODE_ALPHABET.length];
  }
  return `APZ-${block}`;
}

/**
 * Automatically issues a personal VIP access code in Supabase for a customer
 * (e.g. upon app license purchase or admin email invite).
 */
export async function issuePersonalVipCode(params: {
  label: string;
  expiresInHours?: number | null;
  maxUses?: number | null;
  createdBy?: string | null;
}): Promise<string | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const admin = createSupabaseAdmin();
    const expiresAt =
      params.expiresInHours !== undefined && params.expiresInHours !== null
        ? new Date(Date.now() + params.expiresInHours * 3600_000).toISOString()
        : new Date(Date.now() + 30 * 24 * 3600_000).toISOString();

    for (let attempt = 0; attempt < 4; attempt++) {
      const code = generateVipAccessCode();
      const { error } = await admin.from("vip_access_codes").insert({
        code,
        label: params.label.slice(0, 120),
        max_uses: params.maxUses ?? null,
        expires_at: expiresAt,
        created_by: params.createdBy ?? null,
      });
      if (!error) return code;
      if (error.code !== "23505") {
        console.error("[vip-auth] issuePersonalVipCode insert error:", error.message);
        return null;
      }
    }
    return null;
  } catch (err) {
    console.error("[vip-auth] issuePersonalVipCode failed:", err);
    return null;
  }
}

export type VipVerifyResult =
  | { ok: true; source: "master"; code: "MASTER"; label: string }
  | { ok: true; source: "client_code"; code: string; label: string }
  | { ok: true; source: "device_code"; code: string; label: string; macAddress: string; deviceId: string }
  | { ok: false; reason: "invalid" | "revoked" | "expired" | "max_uses" };

export async function verifyVipCredential(rawCandidate: string): Promise<VipVerifyResult> {
  const candidate = String(rawCandidate || "").trim();
  if (!candidate) return { ok: false, reason: "invalid" };

  // 1. Master password always works
  if (verifyMasterPassword(candidate)) {
    return { ok: true, source: "master", code: "MASTER", label: "Admin" };
  }

  // 2. Per-client access codes in Supabase
  if (!isSupabaseConfigured()) {
    return { ok: false, reason: "invalid" };
  }

  const normalized = candidate.toUpperCase().replace(/\s+/g, "");
  try {
    const admin = createSupabaseAdmin();
    const { data, error } = await admin
      .from("vip_access_codes")
      .select("id, code, label, max_uses, uses_count, expires_at, revoked")
      .eq("code", normalized)
      .maybeSingle();

    if (error || !data) {
      // 3. Per-device deterministic Member Code (APZ-XXXXXX) displayed in app Settings
      if (/^APZ-[A-Z2-9]{6}$/.test(normalized)) {
        const { findDeviceByMemberCode } = await import("./vip-device");
        const found = await findDeviceByMemberCode<{
          id: string;
          mac_address: string;
          status?: string;
        }>(admin, normalized, "id, mac_address, status");
        if (found?.id && found.mac_address) {
          return {
            ok: true,
            source: "device_code",
            code: normalized,
            label: found.mac_address,
            macAddress: found.mac_address,
            deviceId: found.id,
          };
        }
      }
      return { ok: false, reason: "invalid" };
    }
    if (data.revoked) {
      return { ok: false, reason: "revoked" };
    }
    if (data.expires_at && Date.parse(data.expires_at) <= Date.now()) {
      return { ok: false, reason: "expired" };
    }
    if (data.max_uses !== null && data.uses_count >= data.max_uses) {
      return { ok: false, reason: "max_uses" };
    }

    await admin
      .from("vip_access_codes")
      .update({
        uses_count: (data.uses_count || 0) + 1,
        last_used_at: new Date().toISOString(),
      })
      .eq("id", data.id);

    return {
      ok: true,
      source: "client_code",
      code: data.code,
      label: data.label || "",
    };
  } catch (err) {
    console.error("[vip-auth] verifyVipCredential error:", err);
    return { ok: false, reason: "invalid" };
  }
}

export async function setVipSessionCookie(
  code = "MASTER",
  macAddress = "",
  deviceId = ""
): Promise<void> {
  const token = signToken(
    {
      sub: `vip:${code}`,
      kind: "vip",
      mac: macAddress || "",
      app_id: deviceId || "vip",
    },
    VIP_TTL_SECONDS
  );
  const store = await cookies();
  store.set(VIP_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: VIP_TTL_SECONDS,
  });
}

export async function clearVipSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(VIP_COOKIE_NAME);
  store.delete(VIP_BOUTIQUE_COOKIE_NAME);
}

export async function setVipBoutiqueUnlockedCookie(
  code: string,
  macAddress = ""
): Promise<void> {
  const token = signToken(
    {
      sub: `boutique:${code}`,
      kind: "vip_boutique",
      mac: macAddress || "",
      app_id: "boutique",
    },
    VIP_TTL_SECONDS
  );
  const store = await cookies();
  store.set(VIP_BOUTIQUE_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: VIP_TTL_SECONDS,
  });
}

export async function hasVipBoutiqueAccess(session: VipSessionInfo | null): Promise<boolean> {
  if (!session) return false;
  if (session.code === "MASTER") return true;
  const store = await cookies();
  const token = store.get(VIP_BOUTIQUE_COOKIE_NAME)?.value;
  if (!token) return false;
  const claims = verifyToken(token);
  if (!claims || claims.kind !== "vip_boutique") return false;
  return claims.sub === `boutique:${session.code}`;
}

export interface VipSessionInfo {
  code: string;
  macAddress: string | null;
  deviceId: string | null;
}

export async function getVipSession(): Promise<VipSessionInfo | null> {
  const store = await cookies();
  const token = store.get(VIP_COOKIE_NAME)?.value;
  if (!token) return null;
  const claims = verifyToken(token);
  if (!claims || claims.kind !== "vip" || !claims.sub.startsWith("vip:")) return null;
  const code = claims.sub.slice(4);
  const deviceId =
    claims.app_id && /^[0-9a-f-]{36}$/i.test(claims.app_id) ? claims.app_id : null;
  return {
    code,
    macAddress: claims.mac ? claims.mac : null,
    deviceId,
  };
}

export async function hasValidVipSession(): Promise<boolean> {
  return Boolean(await getVipSession());
}

import { cookies } from "next/headers";
import { signToken, verifyToken } from "./crypto";
import { readSupabaseAccessTokenFromCookies } from "./supabase/access-token";
import { createSupabaseAdmin, createSupabaseServerClient, isSupabaseConfigured } from "./supabase/server";
import type { DeviceRow, ProfileRow, UserRole } from "./types";

export const PORTAL_COOKIE_NAME = "apaz_portal_session";

export async function setPortalSessionCookie(device: Pick<DeviceRow, "id" | "mac_address" | "app_id">) {
  const token = signToken(
    {
      sub: device.id,
      kind: "portal",
      mac: device.mac_address,
      app_id: device.app_id,
    },
    60 * 60 * 12
  );
  const store = await cookies();
  store.set(PORTAL_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}

export async function clearPortalSessionCookie() {
  const store = await cookies();
  store.delete(PORTAL_COOKIE_NAME);
}

export async function getPortalDevice(): Promise<DeviceRow | null> {
  if (!isSupabaseConfigured()) return null;
  const store = await cookies();
  const token = store.get(PORTAL_COOKIE_NAME)?.value;
  if (!token) return null;
  const claims = verifyToken(token);
  if (!claims || claims.kind !== "portal") return null;

  const admin = createSupabaseAdmin();
  const { data, error } = await admin
    .from("devices")
    .select("*")
    .eq("id", claims.sub)
    .eq("mac_address", claims.mac)
    .maybeSingle();

  if (error || !data) return null;
  return data as DeviceRow;
}

export async function getAuthenticatedProfile(): Promise<ProfileRow | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return null;

  const admin = createSupabaseAdmin();
  const { data: profile } = await admin
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (!profile) return null;
  return profile as ProfileRow;
}

export interface MfaStatus {
  enabled: boolean;
  required: boolean;
  currentLevel: string | null;
  nextLevel: string | null;
}

export async function getSessionMfaStatus(): Promise<MfaStatus> {
  if (!isSupabaseConfigured()) {
    return { enabled: false, required: false, currentLevel: null, nextLevel: null };
  }
  try {
    const store = await cookies();
    const jwt = readSupabaseAccessTokenFromCookies(store.getAll());
    const supabase = await createSupabaseServerClient();
    const { data, error } = jwt
      ? await supabase.auth.mfa.getAuthenticatorAssuranceLevel(jwt)
      : await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (error || !data) {
      return { enabled: false, required: false, currentLevel: null, nextLevel: null };
    }
    const enabled = data.nextLevel === "aal2";
    const required = enabled && data.currentLevel !== "aal2";
    return {
      enabled,
      required,
      currentLevel: data.currentLevel,
      nextLevel: data.nextLevel,
    };
  } catch {
    return { enabled: false, required: false, currentLevel: null, nextLevel: null };
  }
}

export async function requirePanelUser(
  allowedRoles: UserRole[]
): Promise<{ profile: ProfileRow } | { error: string; status: number }> {
  const profile = await getAuthenticatedProfile();
  if (!profile) {
    return { error: "Authentification requise.", status: 401 };
  }
  if (profile.is_suspended) {
    return { error: "Ce compte est suspendu. Contactez l'administrateur.", status: 403 };
  }
  if (!allowedRoles.includes(profile.role)) {
    return { error: "Droits insuffisants pour accéder à cette ressource.", status: 403 };
  }
  // Si le compte dispose d'une 2FA (TOTP) activée, exiger impérativement aal2
  const mfa = await getSessionMfaStatus();
  if (mfa.required) {
    return { error: "Vérification 2FA requise pour accéder à cet espace.", status: 403 };
  }
  return { profile };
}

export async function writeAuditLog(params: {
  actorId?: string | null;
  actorRole?: string;
  action: string;
  targetType?: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}) {
  try {
    const admin = createSupabaseAdmin();
    await admin.from("audit_logs").insert({
      actor_id: params.actorId ?? null,
      actor_role: params.actorRole ?? "system",
      action: params.action,
      target_type: params.targetType ?? "",
      target_id: params.targetId ?? "",
      metadata: params.metadata ?? {},
      ip_address: params.ipAddress ?? null,
    });
  } catch (err) {
    console.error("[audit_logs] insert failed:", err);
  }
}

import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import {
  DEFAULT_SUPPORT_PRESENCE,
  type SupportPresenceConfig,
  type SupportPresenceMode,
  type SupportPresenceReason,
} from "@/lib/support-hours";

export const SUPPORT_PRESENCE_ACTION = "admin.settings.support_presence";
export const SUPPORT_PRESENCE_TARGET = "support_presence";

const VALID_MODES = new Set<SupportPresenceMode>(["auto", "online", "offline"]);
const VALID_REASONS = new Set<SupportPresenceReason>([
  "break",
  "back_soon",
  "away",
  "after_hours",
  "holiday",
]);

function normalizePresence(
  meta: Record<string, unknown> | null | undefined,
  createdAt: string | null
): SupportPresenceConfig {
  if (!meta) return { ...DEFAULT_SUPPORT_PRESENCE };

  const mode: SupportPresenceMode =
    typeof meta.mode === "string" && VALID_MODES.has(meta.mode as SupportPresenceMode)
      ? (meta.mode as SupportPresenceMode)
      : "online";

  const reason: SupportPresenceReason | null =
    typeof meta.reason === "string" && VALID_REASONS.has(meta.reason as SupportPresenceReason)
      ? (meta.reason as SupportPresenceReason)
      : null;

  const rawCustomMessage =
    typeof meta.customMessage === "string" ? meta.customMessage.trim().slice(0, 200) : "";
  const customMessage = mode === "offline" && rawCustomMessage ? rawCustomMessage : null;

  let customMessageTranslations: Record<string, string> | null = null;
  if (
    mode === "offline" &&
    customMessage &&
    meta.customMessageTranslations &&
    typeof meta.customMessageTranslations === "object"
  ) {
    const cleaned: Record<string, string> = {};
    for (const [k, v] of Object.entries(meta.customMessageTranslations as Record<string, unknown>)) {
      if (typeof v === "string" && v.trim()) {
        cleaned[k.toLowerCase().trim()] = v.trim().slice(0, 260);
      }
    }
    if (Object.keys(cleaned).length > 0) {
      customMessageTranslations = cleaned;
    }
  }

  let returnAt: string | null = null;
  if (mode === "offline" && typeof meta.returnAt === "string" && meta.returnAt.trim()) {
    const parsed = new Date(meta.returnAt);
    if (!Number.isNaN(parsed.getTime())) {
      returnAt = parsed.toISOString();
    }
  }

  return {
    mode: mode === "auto" ? "online" : mode,
    returnAt,
    reason: mode === "offline" ? reason : null,
    customMessage,
    customMessageTranslations,
    updatedAt: createdAt,
  };
}

/**
 * Reads the latest global human support presence override.
 * Stored in `audit_logs` (same pattern as `vip-visibility.ts`, no extra SQL migration required).
 * Safely defaults to `mode: "auto"` when unset or on transient read error.
 */
export async function getSupportPresenceConfig(
  adminClient?: SupabaseClient
): Promise<SupportPresenceConfig> {
  try {
    const admin = adminClient ?? createSupabaseAdmin();
    const { data, error } = await admin
      .from("audit_logs")
      .select("metadata, created_at")
      .eq("action", SUPPORT_PRESENCE_ACTION)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error || !data) {
      return { ...DEFAULT_SUPPORT_PRESENCE };
    }

    return normalizePresence(
      (data.metadata ?? {}) as Record<string, unknown>,
      typeof data.created_at === "string" ? data.created_at : null
    );
  } catch (err) {
    console.error("[support-presence] failed to read setting:", err);
    return { ...DEFAULT_SUPPORT_PRESENCE };
  }
}

export async function setSupportPresenceConfig(params: {
  mode: SupportPresenceMode;
  returnAt?: string | null;
  reason?: SupportPresenceReason | null;
  customMessage?: string | null;
  customMessageTranslations?: Record<string, string> | null;
  actorId?: string | null;
  actorRole?: string | null;
  ipAddress?: string | null;
  adminClient?: SupabaseClient;
}): Promise<SupportPresenceConfig> {
  const admin = params.adminClient ?? createSupabaseAdmin();
  const mode: SupportPresenceMode = VALID_MODES.has(params.mode) ? params.mode : "online";
  const reason: SupportPresenceReason | null =
    mode === "offline" && params.reason && VALID_REASONS.has(params.reason)
      ? params.reason
      : null;
  const rawCustomMessage =
    typeof params.customMessage === "string" ? params.customMessage.trim().slice(0, 200) : "";
  const customMessage = mode === "offline" && rawCustomMessage ? rawCustomMessage : null;
  const customMessageTranslations =
    mode === "offline" && customMessage && params.customMessageTranslations
      ? params.customMessageTranslations
      : null;

  let returnAt: string | null = null;
  if (mode === "offline" && params.returnAt) {
    const parsed = new Date(params.returnAt);
    if (!Number.isNaN(parsed.getTime())) {
      returnAt = parsed.toISOString();
    }
  }

  const nowIso = new Date().toISOString();
  const { data, error } = await admin
    .from("audit_logs")
    .insert({
      actor_id: params.actorId ?? null,
      actor_role: params.actorRole ?? "super_admin",
      action: SUPPORT_PRESENCE_ACTION,
      target_type: SUPPORT_PRESENCE_TARGET,
      target_id: SUPPORT_PRESENCE_TARGET,
      metadata: {
        mode,
        returnAt,
        reason,
        customMessage,
        customMessageTranslations,
      },
      ip_address: params.ipAddress ?? null,
      created_at: nowIso,
    })
    .select("created_at")
    .single();

  if (error) {
    throw new Error(`Failed to persist support presence: ${error.message}`);
  }

  return {
    mode: mode === "auto" ? "online" : mode,
    returnAt,
    reason,
    customMessage,
    customMessageTranslations,
    updatedAt: typeof data?.created_at === "string" ? data.created_at : nowIso,
  };
}

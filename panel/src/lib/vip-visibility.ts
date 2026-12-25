import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { normalizeCountryCodes } from "@/lib/vip-region";

export const VIP_PASSES_VISIBILITY_ACTION = "admin.settings.vip_passes_visibility";
export const VIP_PASSES_VISIBILITY_TARGET = "vip_passes_visibility";

export interface VipPassesVisibilityState {
  visible: boolean;
  blocked_countries: string[];
  updated_at: string | null;
  updated_by_role: string | null;
}

/**
 * Reads the latest global visibility setting and country block list for VIP passes.
 * Stored in `audit_logs` (no extra SQL migration required).
 * Defaults to `visible: true` and `blocked_countries: []` when unset or on transient read error.
 */
export async function getVipPassesVisibilityState(
  adminClient?: SupabaseClient
): Promise<VipPassesVisibilityState> {
  try {
    const admin = adminClient ?? createSupabaseAdmin();
    const { data, error } = await admin
      .from("audit_logs")
      .select("actor_role, metadata, created_at")
      .eq("action", VIP_PASSES_VISIBILITY_ACTION)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error || !data) {
      return {
        visible: true,
        blocked_countries: [],
        updated_at: null,
        updated_by_role: null,
      };
    }

    const meta = (data.metadata ?? {}) as Record<string, unknown>;
    const visible = typeof meta.visible === "boolean" ? meta.visible : true;
    const blocked_countries = Array.isArray(meta.blocked_countries)
      ? normalizeCountryCodes(meta.blocked_countries)
      : [];
    return {
      visible,
      blocked_countries,
      updated_at: typeof data.created_at === "string" ? data.created_at : null,
      updated_by_role: typeof data.actor_role === "string" ? data.actor_role : null,
    };
  } catch (err) {
    console.error("[vip-visibility] failed to read setting:", err);
    return {
      visible: true,
      blocked_countries: [],
      updated_at: null,
      updated_by_role: null,
    };
  }
}

export async function getVipPassesVisible(adminClient?: SupabaseClient): Promise<boolean> {
  const state = await getVipPassesVisibilityState(adminClient);
  return state.visible;
}

import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import {
  sanitizeVipNewsItems,
  VIP_NEWS_ACTION,
  type VipNewsState,
} from "@/lib/vip-news";

/**
 * Reads the latest VIP news feed from `audit_logs` (no extra SQL migration required).
 */
export async function getVipNewsState(
  adminClient?: SupabaseClient
): Promise<VipNewsState> {
  try {
    const admin = adminClient ?? createSupabaseAdmin();
    const { data, error } = await admin
      .from("audit_logs")
      .select("actor_role, metadata, created_at")
      .eq("action", VIP_NEWS_ACTION)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error || !data) {
      return {
        enabled: true,
        items: [],
        updated_at: null,
        updated_by_role: null,
      };
    }

    const meta = (data.metadata ?? {}) as Record<string, unknown>;
    return {
      enabled: typeof meta.enabled === "boolean" ? meta.enabled : true,
      items: sanitizeVipNewsItems(meta.items),
      updated_at: typeof data.created_at === "string" ? data.created_at : null,
      updated_by_role: typeof data.actor_role === "string" ? data.actor_role : null,
    };
  } catch (err) {
    console.error("[vip-news] failed to read news:", err);
    return {
      enabled: true,
      items: [],
      updated_at: null,
      updated_by_role: null,
    };
  }
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePanelUser } from "@/lib/auth";
import { getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { normalizeCountryCodes } from "@/lib/vip-region";
import {
  getVipPassesVisibilityState,
  VIP_PASSES_VISIBILITY_ACTION,
  VIP_PASSES_VISIBILITY_TARGET,
} from "@/lib/vip-visibility";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PatchSchema = z
  .object({
    visible: z.boolean().optional(),
    blocked_countries: z.array(z.string()).max(250).optional(),
  })
  .refine((v) => typeof v.visible === "boolean" || Array.isArray(v.blocked_countries), {
    message: "Aucun paramètre à mettre à jour.",
  });

export async function GET() {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const state = await getVipPassesVisibilityState(createSupabaseAdmin());
  return NextResponse.json(state);
}

export async function PATCH(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: z.infer<typeof PatchSchema>;
  try {
    body = PatchSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Paramètre invalide." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const current = await getVipPassesVisibilityState(admin);
  const nextVisible = typeof body.visible === "boolean" ? body.visible : current.visible;
  const nextBlockedCountries = Array.isArray(body.blocked_countries)
    ? normalizeCountryCodes(body.blocked_countries)
    : current.blocked_countries;

  const updatedAt = new Date().toISOString();
  const { error } = await admin.from("audit_logs").insert({
    actor_id: auth.profile.id,
    actor_role: auth.profile.role,
    action: VIP_PASSES_VISIBILITY_ACTION,
    target_type: "settings",
    target_id: VIP_PASSES_VISIBILITY_TARGET,
    metadata: {
      visible: nextVisible,
      blocked_countries: nextBlockedCountries,
      actor_name: auth.profile.display_name || auth.profile.email,
    },
    ip_address: getClientIp(request),
    created_at: updatedAt,
  });

  if (error) {
    console.error("[vip-visibility] insert failed:", error);
    return NextResponse.json(
      { error: "Impossible d'enregistrer ce réglage." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    visible: nextVisible,
    blocked_countries: nextBlockedCountries,
    updated_at: updatedAt,
    updated_by_role: auth.profile.role,
  });
}

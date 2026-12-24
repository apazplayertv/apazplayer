import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePanelUser, writeAuditLog } from "@/lib/auth";
import { invalidateIpGuardConfigCache, isMissingTableError } from "@/lib/ip-guard";
import { getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";

const SettingsPatchSchema = z.object({
  enabled: z.boolean().optional(),
  mode: z.enum(["block", "log"]).optional(),
  block_bogon: z.boolean().optional(),
  block_datacenter: z.boolean().optional(),
  block_proxy: z.boolean().optional(),
  block_tor: z.boolean().optional(),
  block_vpn: z.boolean().optional(),
  block_abuser: z.boolean().optional(),
  block_crawler: z.boolean().optional(),
  block_government: z.boolean().optional(),
  block_business: z.boolean().optional(),
  block_education: z.boolean().optional(),
  allowed_countries: z.array(z.string().regex(/^[A-Za-z]{2}$/)).max(60).optional(),
  fail_open: z.boolean().optional(),
  protect_handshake: z.boolean().optional(),
  cache_ttl_hours: z.number().int().min(1).max(720).optional(),
  rate_limit_max: z.number().int().min(5).max(1000).optional(),
  rate_limit_window_sec: z.number().int().min(10).max(3600).optional(),
});

export async function PATCH(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: z.infer<typeof SettingsPatchSchema>;
  try {
    body = SettingsPatchSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Paramètres IP Guard invalides." }, { status: 400 });
  }

  const updatePayload: Record<string, unknown> = {
    ...body,
    updated_at: new Date().toISOString(),
  };
  if (body.allowed_countries) {
    updatePayload.allowed_countries = Array.from(
      new Set(body.allowed_countries.map((c) => c.toUpperCase()))
    );
  }

  const admin = createSupabaseAdmin();
  const { data, error } = await admin
    .from("ip_guard_settings")
    .upsert({ id: 1, ...updatePayload }, { onConflict: "id" })
    .select("*")
    .single();

  if (error) {
    if (isMissingTableError(error)) {
      return NextResponse.json(
        { error: "Migration Supabase 021_ip_guard.sql non encore exécutée." },
        { status: 503 }
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  invalidateIpGuardConfigCache();

  await writeAuditLog({
    actorId: auth.profile.id,
    actorRole: auth.profile.role,
    action: "admin.security.settings_updated",
    targetType: "ip_guard_settings",
    targetId: "1",
    metadata: updatePayload,
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ ok: true, settings: data });
}

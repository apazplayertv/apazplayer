import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePanelUser, writeAuditLog } from "@/lib/auth";
import { invalidateIpGuardConfigCache, isMissingTableError, normalizeIp } from "@/lib/ip-guard";
import { getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";

const AddRuleSchema = z.object({
  kind: z.enum(["allow_ip", "block_ip", "block_asn"]),
  value: z.string().min(1).max(64),
  note: z.string().max(180).optional(),
});

const DeleteRuleSchema = z.object({
  id: z.string().uuid().optional(),
  kind: z.enum(["allow_ip", "block_ip", "block_asn"]).optional(),
  value: z.string().max(64).optional(),
});

export async function POST(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: z.infer<typeof AddRuleSchema>;
  try {
    body = AddRuleSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Règle IP/ASN invalide." }, { status: 400 });
  }

  let cleanValue = body.value.trim();
  if (body.kind === "block_asn") {
    const asnNum = Number(cleanValue.replace(/^AS/i, "").trim());
    if (!Number.isInteger(asnNum) || asnNum <= 0) {
      return NextResponse.json({ error: "Numéro ASN invalide (ex: 16509 ou AS16509)." }, { status: 400 });
    }
    cleanValue = String(asnNum);
  } else if (!cleanValue.includes("/")) {
    const norm = normalizeIp(cleanValue);
    if (!norm) {
      return NextResponse.json({ error: "Adresse IP ou CIDR invalide." }, { status: 400 });
    }
    cleanValue = norm;
  }

  const admin = createSupabaseAdmin();

  // Si on ajoute une IP en allowlist, retirer automatiquement la règle block_ip correspondante (et vice versa)
  if (body.kind === "allow_ip") {
    await admin.from("ip_guard_rules").delete().eq("kind", "block_ip").eq("value", cleanValue);
  } else if (body.kind === "block_ip") {
    await admin.from("ip_guard_rules").delete().eq("kind", "allow_ip").eq("value", cleanValue);
  }

  const { data, error } = await admin
    .from("ip_guard_rules")
    .upsert(
      {
        kind: body.kind,
        value: cleanValue,
        note: (body.note || "").trim(),
        created_by: auth.profile.email,
      },
      { onConflict: "kind,value" }
    )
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
    action: "admin.security.rule_added",
    targetType: "ip_guard_rule",
    targetId: data.id,
    metadata: { kind: body.kind, value: cleanValue, note: body.note || "" },
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ ok: true, rule: data });
}

export async function DELETE(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: z.infer<typeof DeleteRuleSchema>;
  try {
    body = DeleteRuleSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Requête de suppression invalide." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  let query = admin.from("ip_guard_rules").delete();
  if (body.id) {
    query = query.eq("id", body.id);
  } else if (body.kind && body.value) {
    query = query.eq("kind", body.kind).eq("value", body.value.trim());
  } else {
    return NextResponse.json({ error: "id ou (kind + value) requis." }, { status: 400 });
  }

  const { error } = await query;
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
    action: "admin.security.rule_deleted",
    targetType: "ip_guard_rule",
    targetId: body.id || body.value || "",
    metadata: body,
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ ok: true });
}

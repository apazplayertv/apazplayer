import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePanelUser, writeAuditLog } from "@/lib/auth";
import { createSupabaseAdmin } from "@/lib/supabase/server";

const UpdatePlanSchema = z.object({
  id: z.string().uuid(),
  label: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(200).optional(),
  price_cents: z.number().int().min(50).max(10_000_000).optional(),
  credits_granted: z.number().int().min(0).max(100_000).optional(),
  active: z.boolean().optional(),
});

const CreatePlanSchema = z.object({
  code: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_-]{3,40}$/),
  label: z.string().trim().min(2).max(80),
  description: z.string().trim().max(200).default(""),
  price_cents: z.number().int().min(50).max(10_000_000),
  credits_granted: z.number().int().min(1).max(100_000),
  currency: z.string().trim().toUpperCase().length(3).default("EUR"),
  sort_order: z.number().int().min(0).max(10_000).default(100),
});

export async function POST(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  let body: z.infer<typeof CreatePlanSchema>;
  try {
    body = CreatePlanSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Paramètres du nouveau pack invalides." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const { data, error } = await admin
    .from("pricing_plans")
    .insert({
      code: body.code,
      kind: "b2b_credits",
      label: body.label,
      description: body.description,
      price_cents: body.price_cents,
      credits_granted: body.credits_granted,
      currency: body.currency,
      sort_order: body.sort_order,
      active: true,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json(
      { error: error.code === "23505" ? "Ce code de pack existe déjà." : "Impossible de créer le pack." },
      { status: 400 }
    );
  }

  await writeAuditLog({
    actorId: auth.profile.id,
    actorRole: "super_admin",
    action: "admin.pricing.create",
    targetType: "pricing_plan",
    targetId: data.id,
    metadata: body,
  });

  return NextResponse.json({ plan: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  let body: z.infer<typeof UpdatePlanSchema>;
  try {
    body = UpdatePlanSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Paramètres tarifaires invalides." }, { status: 400 });
  }

  const { id, ...fields } = body;
  const admin = createSupabaseAdmin();
  const { data, error } = await admin
    .from("pricing_plans")
    .update(fields)
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: "Impossible de mettre à jour le tarif." }, { status: 500 });
  }

  await writeAuditLog({
    actorId: auth.profile.id,
    actorRole: "super_admin",
    action: "admin.pricing.update",
    targetType: "pricing_plan",
    targetId: id,
    metadata: fields,
  });

  return NextResponse.json({ plan: data });
}

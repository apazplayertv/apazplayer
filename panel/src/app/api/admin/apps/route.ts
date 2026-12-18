import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePanelUser, writeAuditLog } from "@/lib/auth";
import { createSupabaseAdmin } from "@/lib/supabase/server";

const UpsertAppSchema = z.object({
  id: z.string().regex(/^[a-z0-9_-]{2,40}$/),
  name: z.string().trim().min(2).max(80),
  trial_days: z.number().int().min(0).max(365).default(30),
  grace_hours: z.number().int().min(1).max(720).default(72),
  max_transfers_per_year: z.number().int().min(0).max(20).default(1),
  active: z.boolean().default(true),
});

export async function POST(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  let body: z.infer<typeof UpsertAppSchema>;
  try {
    body = UpsertAppSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Paramètres application invalides." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const { data, error } = await admin
    .from("apps")
    .upsert(body, { onConflict: "id" })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json(
      { error: "Impossible d'enregistrer l'application." },
      { status: 500 }
    );
  }

  await writeAuditLog({
    actorId: auth.profile.id,
    actorRole: "super_admin",
    action: "admin.app.upsert",
    targetType: "app",
    targetId: body.id,
    metadata: body,
  });

  return NextResponse.json({ app: data });
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePanelUser, writeAuditLog } from "@/lib/auth";
import { generateVoucherCode } from "@/lib/crypto";
import { createSupabaseAdmin } from "@/lib/supabase/server";

const GenerateVouchersSchema = z.object({
  plan: z.enum(["1y", "lifetime"]),
  quantity: z.number().int().min(1).max(100).default(1),
  app_id: z.string().regex(/^[a-z0-9_-]{2,40}$/).default("apazplayer"),
  note: z.string().max(160).default(""),
});

export async function POST(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { profile } = auth;

  let body: z.infer<typeof GenerateVouchersSchema>;
  try {
    body = GenerateVouchersSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Paramètres voucher invalides." }, { status: 400 });
  }

  const rows = Array.from({ length: body.quantity }, () => ({
    code: generateVoucherCode("APAZ"),
    app_id: body.app_id,
    plan: body.plan,
    created_by: profile.id,
    note: body.note,
  }));

  const admin = createSupabaseAdmin();
  const { data, error } = await admin
    .from("vouchers")
    .insert(rows)
    .select("id, code, plan, created_at");

  if (error) {
    return NextResponse.json(
      { error: "Impossible de générer les codes vouchers." },
      { status: 500 }
    );
  }

  await writeAuditLog({
    actorId: profile.id,
    actorRole: "super_admin",
    action: "admin.vouchers.generate",
    targetType: "voucher",
    targetId: body.app_id,
    metadata: { plan: body.plan, quantity: body.quantity },
  });

  return NextResponse.json({ vouchers: data }, { status: 201 });
}

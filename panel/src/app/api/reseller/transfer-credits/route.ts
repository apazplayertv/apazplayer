import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePanelUser, writeAuditLog } from "@/lib/auth";
import { createSupabaseAdmin } from "@/lib/supabase/server";

const TransferCreditsSchema = z.object({
  sub_reseller_id: z.string().uuid(),
  amount: z.number().int().min(1).max(100000),
  note: z.string().max(160).default(""),
});

export async function POST(request: Request) {
  const auth = await requirePanelUser(["reseller", "super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { profile } = auth;

  let body: z.infer<typeof TransferCreditsSchema>;
  try {
    body = TransferCreditsSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Montant ou destinataire invalide." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const { data, error } = await admin.rpc("rpc_transfer_credits", {
    p_from_reseller: profile.id,
    p_to_sub_reseller: body.sub_reseller_id,
    p_amount: body.amount,
    p_note: body.note,
  });

  if (error) {
    return NextResponse.json(
      { error: error.message || "Échec du transfert de crédits." },
      { status: 400 }
    );
  }

  await writeAuditLog({
    actorId: profile.id,
    actorRole: profile.role,
    action: "reseller.credits.transfer",
    targetType: "profile",
    targetId: body.sub_reseller_id,
    metadata: { amount: body.amount, note: body.note },
  });

  return NextResponse.json({ ok: true, balances: data });
}

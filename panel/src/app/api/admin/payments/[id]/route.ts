import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePanelUser, writeAuditLog } from "@/lib/auth";
import { fulfillCompletedPayment } from "@/lib/payments/fulfillment";
import { createSupabaseAdmin } from "@/lib/supabase/server";

const ActionSchema = z.object({
  action: z.enum(["approve", "reject"]),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Identifiant de paiement manquant." }, { status: 400 });
  }

  let body: z.infer<typeof ActionSchema>;
  try {
    body = ActionSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Action invalide (approve ou reject)." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const { data: payment } = await admin
    .from("payments")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!payment) {
    return NextResponse.json({ error: "Paiement introuvable." }, { status: 404 });
  }
  if (payment.status !== "pending") {
    return NextResponse.json(
      { error: `Ce paiement n'est plus en attente (statut : ${payment.status}).` },
      { status: 409 }
    );
  }

  if (body.action === "approve") {
    try {
      const result = await fulfillCompletedPayment({
        paymentId: payment.id,
        providerEventId: `admin_paypalme_${payment.id}`,
        customerEmail: payment.customer_email,
      });
      await writeAuditLog({
        actorId: auth.profile.id,
        actorRole: "super_admin",
        action: "payment.paypal_me_approve",
        targetType: "payment",
        targetId: payment.id,
        metadata: {
          amount_cents: payment.amount_cents,
          kind: payment.kind,
          device_id: payment.device_id,
          reseller_id: payment.reseller_id,
        },
      });
      return NextResponse.json({ ok: true, ...result });
    } catch (err) {
      return NextResponse.json(
        { error: (err as Error).message || "Erreur lors de la validation du paiement." },
        { status: 500 }
      );
    }
  } else {
    const { error: rejErr } = await admin
      .from("payments")
      .update({ status: "failed" })
      .eq("id", payment.id)
      .eq("status", "pending");

    if (rejErr) {
      return NextResponse.json(
        { error: "Impossible de rejeter ce paiement." },
        { status: 500 }
      );
    }

    await writeAuditLog({
      actorId: auth.profile.id,
      actorRole: "super_admin",
      action: "payment.paypal_me_reject",
      targetType: "payment",
      targetId: payment.id,
      metadata: {
        amount_cents: payment.amount_cents,
        kind: payment.kind,
      },
    });

    return NextResponse.json({ ok: true, rejected: true });
  }
}

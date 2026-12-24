import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalDevice } from "@/lib/auth";
import { getPayPalMeHandle, isPayPalMeConfigured } from "@/lib/payments/paypal";
import { createSupabaseAdmin } from "@/lib/supabase/server";

const DeclareSchema = z.object({
  plan_code: z.enum(["b2c_1y", "b2c_lifetime"]),
  payer_email: z.string().trim().max(160).optional().default(""),
  payer_note: z.string().trim().max(300).optional().default(""),
});

export async function POST(request: Request) {
  const device = await getPortalDevice();
  if (!device) {
    return NextResponse.json({ error: "Session expirée." }, { status: 401 });
  }
  if (device.status === "banned") {
    return NextResponse.json({ error: "Cet appareil est banni." }, { status: 403 });
  }
  if (device.status === "active_lifetime") {
    return NextResponse.json(
      { error: "Cet appareil dispose déjà d'une licence À vie." },
      { status: 400 }
    );
  }
  if (!isPayPalMeConfigured()) {
    return NextResponse.json(
      { error: "PayPal.Me n'est pas activé sur ce serveur." },
      { status: 400 }
    );
  }

  let body: z.infer<typeof DeclareSchema>;
  try {
    body = DeclareSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Informations PayPal invalides." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const { data: plan } = await admin
    .from("pricing_plans")
    .select("*")
    .eq("code", body.plan_code)
    .eq("active", true)
    .maybeSingle();

  if (!plan) {
    return NextResponse.json({ error: "Offre tarifaire introuvable." }, { status: 404 });
  }

  const shortPlan = plan.code === "b2c_lifetime" ? "A Vie" : "1 An";
  const reference = `${device.mac_address} - ${shortPlan}`;
  const nowIso = new Date().toISOString();

  const { data: payment, error: payErr } = await admin
    .from("payments")
    .insert({
      provider: "paypal",
      provider_order_id: `paypalme_${crypto.randomUUID()}`,
      kind: plan.kind,
      amount_cents: plan.price_cents,
      currency: plan.currency,
      status: "pending",
      device_id: device.id,
      customer_email: body.payer_email || null,
      metadata: {
        method: "paypal_me",
        paypal_me_handle: getPayPalMeHandle(),
        mac_address: device.mac_address,
        plan_code: plan.code,
        plan_label: plan.label,
        reference,
        payer_note: body.payer_note || "",
        declared_at: nowIso,
      },
    })
    .select("id")
    .single();

  if (payErr || !payment) {
    return NextResponse.json(
      { error: "Impossible d'enregistrer votre déclaration de paiement." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    payment_id: payment.id,
    reference,
  });
}

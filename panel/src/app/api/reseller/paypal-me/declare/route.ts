import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePanelUser } from "@/lib/auth";
import { getMailConfig, sendSupportEmail } from "@/lib/mail";
import { getPayPalMeHandle, isPayPalMeConfigured } from "@/lib/payments/paypal";
import { createSupabaseAdmin } from "@/lib/supabase/server";

const DeclareSchema = z.object({
  plan_code: z.string().min(2).max(40),
  payer_email: z.string().trim().max(160).optional().default(""),
  payer_note: z.string().trim().max(300).optional().default(""),
});

function formatEurCents(cents: number, currency: string): string {
  const value = (cents / 100).toFixed(2).replace(".", ",");
  return `${value} ${currency.toUpperCase() === "EUR" ? "€" : currency.toUpperCase()}`;
}

export async function POST(request: Request) {
  const auth = await requirePanelUser(["reseller", "sub_reseller", "super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { profile } = auth;
  if (profile.role === "sub_reseller") {
    return NextResponse.json(
      { error: "Les sous-revendeurs doivent recharger leurs crédits auprès de leur revendeur principal." },
      { status: 403 }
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
    .eq("kind", "b2b_credits")
    .eq("active", true)
    .maybeSingle();

  if (!plan || plan.credits_granted <= 0) {
    return NextResponse.json({ error: "Pack de crédits introuvable." }, { status: 404 });
  }

  const reference = `Revendeur ${profile.email} - ${plan.credits_granted} credits`;
  const nowIso = new Date().toISOString();
  const payerEmail = body.payer_email || profile.email;

  const { data: payment, error: payErr } = await admin
    .from("payments")
    .insert({
      provider: "paypal",
      provider_order_id: `paypalme_${crypto.randomUUID()}`,
      kind: "b2b_credits",
      amount_cents: plan.price_cents,
      currency: plan.currency,
      status: "pending",
      reseller_id: profile.id,
      credits_amount: plan.credits_granted,
      customer_email: payerEmail,
      metadata: {
        method: "paypal_me",
        paypal_me_handle: getPayPalMeHandle(),
        plan_code: plan.code,
        plan_label: plan.label,
        reseller_email: profile.email,
        reseller_name: profile.display_name || profile.email,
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

  const mailCfg = getMailConfig();
  if (mailCfg) {
    const amount = formatEurCents(plan.price_cents, plan.currency);
    try {
      await sendSupportEmail({
        to: mailCfg.user,
        replyTo: payerEmail && payerEmail.includes("@") ? payerEmail : undefined,
        subject: `[À valider] PayPal.Me Revendeur ${amount} — +${plan.credits_granted} crédits`,
        badge: "PAYPAL.ME REVENDEUR",
        headline: `Recharge PayPal.Me déclarée : ${amount}`,
        includeSignature: true,
        ctaLabel: "Valider en 1 clic dans l'Admin",
        ctaUrl: "https://panel.apazplayer.com/admin",
        text: [
          `Un revendeur vient de déclarer un paiement via paypal.me/${getPayPalMeHandle()} :`,
          "",
          `Revendeur : ${profile.display_name || profile.email} (${profile.email})`,
          `Pack : ${plan.label} (+${plan.credits_granted} crédits)`,
          `Montant attendu : ${amount}`,
          `Référence attendue : ${reference}`,
          `E-mail / Nom PayPal : ${payerEmail}`,
          ...(body.payer_note ? [`Note / ID transaction : ${body.payer_note}`] : []),
          "",
          "Vérifiez la réception sur votre compte PayPal puis cliquez sur « Valider & Créditer » dans le panel Admin (onglet Paiements).",
        ].join("\n"),
      });
    } catch (err) {
      console.error("[reseller paypal-me declare] email alert failed:", err);
    }
  }

  return NextResponse.json({
    ok: true,
    payment_id: payment.id,
    reference,
  });
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { computeEffectiveLicense } from "@/lib/crypto";
import { saveDeviceContact } from "@/lib/device-contact";
import {
  computeLicenseCreditDiscount,
  getAvailableLicenseCredit,
  getLicenseCreditLabel,
  isLicenseCreditEligiblePack,
} from "@/lib/payments/license-credit";
import {
  createStripeCheckout,
  isStripeConfigured,
  type StripeCheckoutLineItem,
} from "@/lib/payments/stripe";
import {
  getLocalizedPortalMultiPack,
  getPortalMultiPack,
  type PortalPlanCode,
} from "@/lib/portal-packs";
import { createSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";
import type { DeviceRow } from "@/lib/types";
import { getVipSession } from "@/lib/vip-auth";
import { computeCartVipCredits, getVipCreditsAvailability } from "@/lib/vip-credits";
import { findDeviceByMemberCode } from "@/lib/vip-device";
import { normalizeLang } from "@/lib/i18n";

export const runtime = "nodejs";

const PlanCodeEnum = z.enum([
  "b2c_1y",
  "b2c_lifetime",
  "b2c_vip_1m",
  "b2c_family_5",
  "b2c_pro_20",
]);

const CartItemSchema = z.object({
  code: PlanCodeEnum,
  quantity: z.number().int().min(1).max(20).default(1),
});

const ContactSchema = z
  .object({
    name: z.string().trim().max(120).optional(),
    email: z.string().trim().max(160).optional(),
    phone: z.string().trim().max(60).optional(),
  })
  .optional();

const LicenseCheckoutSchema = z
  .object({
    plan_code: PlanCodeEnum.optional(),
    items: z.array(CartItemSchema).min(1).max(10).optional(),
    target_member_code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^APZ-[A-Z2-9]{6}$/)
      .optional(),
    contact: ContactSchema,
    lang: z.string().trim().max(16).optional(),
    preferred_bouquet: z.string().trim().max(64).optional(),
    preferred_bouquet_label: z.string().trim().max(120).optional(),
  })
  .refine((d) => Boolean(d.plan_code) || Boolean(d.items && d.items.length > 0), {
    message: "Panier vide.",
  });

async function resolveMemberDevice(
  admin: ReturnType<typeof createSupabaseAdmin>,
  session: { code: string; deviceId: string | null; macAddress: string | null }
): Promise<DeviceRow | null> {
  if (session.deviceId) {
    const { data } = await admin
      .from("devices")
      .select("*")
      .eq("id", session.deviceId)
      .maybeSingle();
    if (data) return data as DeviceRow;
  }
  if (session.macAddress) {
    const { data } = await admin
      .from("devices")
      .select("*")
      .eq("mac_address", session.macAddress)
      .maybeSingle();
    if (data) return data as DeviceRow;
  }
  if (/^APZ-[A-Z2-9]{6}$/i.test(session.code)) {
    const found = await findDeviceByMemberCode<DeviceRow>(admin, session.code, "*");
    if (found) return found;
  }
  return null;
}

export async function POST(request: Request) {
  const session = await getVipSession();
  if (!session) {
    return NextResponse.json({ error: "Session membre requise." }, { status: 401 });
  }
  if (!isSupabaseConfigured() || !isStripeConfigured()) {
    return NextResponse.json({ error: "Paiement indisponible pour le moment." }, { status: 503 });
  }

  let body: z.infer<typeof LicenseCheckoutSchema>;
  try {
    body = LicenseCheckoutSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Offre invalide." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const sessionDevice = await resolveMemberDevice(admin, session);
  let targetDevice: DeviceRow | null = null;
  if (body.target_member_code) {
    targetDevice = await findDeviceByMemberCode<DeviceRow>(
      admin,
      body.target_member_code,
      "*"
    );
    if (!targetDevice) {
      return NextResponse.json(
        {
          error: "Target device not found. Please check the APZ-XXXXXX code.",
          error_code: "target_device_not_found",
        },
        { status: 404 }
      );
    }
  }

  const device = targetDevice || sessionDevice;
  if (!device) {
    return NextResponse.json(
      {
        error:
          "Aucun appareil lié à ce code membre. Ouvrez le Portail MAC pour activer votre appareil.",
        error_code: "device_not_found",
      },
      { status: 404 }
    );
  }
  if (device.status === "banned") {
    return NextResponse.json(
      { error: "Cet appareil est banni.", error_code: "device_banned" },
      { status: 403 }
    );
  }

  const rawItems: Array<{ code: PortalPlanCode; quantity: number }> =
    body.items && body.items.length > 0
      ? body.items
      : body.plan_code
        ? [{ code: body.plan_code, quantity: 1 }]
        : [];

  const mergedMap = new Map<PortalPlanCode, number>();
  for (const item of rawItems) {
    const isLicense = item.code === "b2c_1y" || item.code === "b2c_lifetime";
    const cur = mergedMap.get(item.code) || 0;
    mergedMap.set(item.code, isLicense ? 1 : Math.min(20, cur + item.quantity));
  }

  const has1y = mergedMap.has("b2c_1y");
  const hasLifetime = mergedMap.has("b2c_lifetime");
  if (has1y && hasLifetime) {
    return NextResponse.json(
      { error: "Choisissez une seule licence (1 An ou À Vie) dans le panier." },
      { status: 400 }
    );
  }

  const licenseCode: "b2c_1y" | "b2c_lifetime" | null = hasLifetime
    ? "b2c_lifetime"
    : has1y
      ? "b2c_1y"
      : null;

  if (body.target_member_code && (!licenseCode || mergedMap.size > 1)) {
    return NextResponse.json(
      { error: "Remote device checkout is only available for 1-Year or Lifetime licenses." },
      { status: 400 }
    );
  }

  const currentEffectiveLicense = computeEffectiveLicense(device);
  if (licenseCode && currentEffectiveLicense.status === "active_lifetime") {
    return NextResponse.json(
      {
        error: "Cet appareil dispose déjà d'une licence À Vie.",
        error_code: "already_lifetime",
      },
      { status: 400 }
    );
  }
  if (licenseCode === "b2c_1y" && !hasLifetime && currentEffectiveLicense.status === "active_1y") {
    const daysRemaining = currentEffectiveLicense.daysRemaining ?? 0;
    if (daysRemaining > 300) {
      return NextResponse.json(
        {
          error:
            "Cet appareil dispose déjà d'une licence 1 An récemment activée. Vous pouvez passer à la licence À Vie si souhaité.",
          error_code: "already_active_1y",
        },
        { status: 400 }
      );
    }
  }

  const cleanContact = {
    name: body.contact?.name?.trim() || null,
    email: body.contact?.email?.trim() || null,
    phone: body.contact?.phone?.trim() || null,
  };
  if (sessionDevice && (cleanContact.name || cleanContact.email || cleanContact.phone)) {
    try {
      await saveDeviceContact(admin, sessionDevice.id, cleanContact);
    } catch (err) {
      console.error("[vip/license-checkout] saveDeviceContact failed:", err);
    }
  }

  const clientLang = normalizeLang(
    body.lang || request.headers.get("accept-language")?.split(",")[0] || "fr"
  );
  const isFr = clientLang === "fr";

  const lineItems: StripeCheckoutLineItem[] = [];
  const cartSummary: Array<{
    code: PortalPlanCode;
    label: string;
    quantity: number;
    unit_cents: number;
    is_boutique: boolean;
  }> = [];
  let totalCents = 0;
  let currency = "EUR";
  const boutiqueLabels: string[] = [];

  const STRIPE_EDITION_NAMES: Record<string, string> = {
    b2c_vip_1m: isFr ? "Édition Essential" : "Essential Edition",
    b2c_family_5: isFr ? "Édition Silver" : "Silver Edition",
    b2c_home_10: isFr ? "Édition Gold" : "Gold Edition",
    b2c_pro_20: isFr ? "Édition Prestige" : "Prestige Edition",
  };

  for (const [code, qty] of mergedMap.entries()) {
    const multiPack = getPortalMultiPack(code);
    if (multiPack) {
      const localizedPack = getLocalizedPortalMultiPack(multiPack, clientLang);
      totalCents += multiPack.priceCents * qty;
      currency = multiPack.currency;
      boutiqueLabels.push(qty > 1 ? `${qty}× ${localizedPack.shortLabel}` : localizedPack.shortLabel);
      const editionName = STRIPE_EDITION_NAMES[code] || localizedPack.label;
      lineItems.push({
        name: `ApazPlayer — ${editionName}`,
        description: "",
        amountCents: multiPack.priceCents,
        quantity: qty,
      });
      cartSummary.push({
        code,
        label: localizedPack.shortLabel,
        quantity: qty,
        unit_cents: multiPack.priceCents,
        is_boutique: true,
      });
    } else {
      const { data: dbPlan } = await admin
        .from("pricing_plans")
        .select("*")
        .eq("code", code)
        .eq("active", true)
        .maybeSingle();
      if (!dbPlan) {
        return NextResponse.json({ error: "Offre tarifaire introuvable." }, { status: 404 });
      }
      const unitCents = dbPlan.price_cents;
      totalCents += unitCents;
      currency = dbPlan.currency || "EUR";
      lineItems.push({
        name: `ApazPlayer — ${dbPlan.label} (${device.mac_address})`,
        description:
          dbPlan.description ||
          (isFr
            ? "Licence logicielle ApazPlayer (lecteur multimédia uniquement)."
            : "ApazPlayer software license (media player only)."),
        amountCents: unitCents,
        quantity: 1,
      });
      cartSummary.push({
        code,
        label: dbPlan.label,
        quantity: 1,
        unit_cents: unitCents,
        is_boutique: false,
      });
    }
  }

  if (totalCents <= 0 || lineItems.length === 0) {
    return NextResponse.json({ error: "Panier vide." }, { status: 400 });
  }

  // Enforce global VIP pass credit stock (1 credit = 1 month) before creating any payment / Stripe session.
  const requestedVipCredits = computeCartVipCredits(
    cartSummary.map((c) => ({ code: c.code, quantity: c.quantity }))
  );
  if (requestedVipCredits > 0) {
    const stock = await getVipCreditsAvailability(admin);
    if (
      stock.tracking_enabled &&
      stock.credits_remaining !== null &&
      requestedVipCredits > stock.credits_remaining
    ) {
      const errMsg =
        stock.credits_remaining <= 0
          ? isFr
            ? "Nos Pass VIP sont temporairement épuisés. Revenez très bientôt !"
            : "Our VIP Passes are temporarily sold out. Please check back soon!"
          : isFr
            ? `Stock insuffisant pour ce panier (${requestedVipCredits} mois demandés, ${stock.credits_remaining} mois disponibles).`
            : `Not enough stock for this cart (${requestedVipCredits} months requested, ${stock.credits_remaining} months available).`;
      return NextResponse.json(
        {
          error: errMsg,
          code: "vip_stock_insufficient",
          credits_remaining: stock.credits_remaining,
          passes_available: stock.passes_available,
        },
        { status: 409 }
      );
    }
  }

  const hasBoutique = boutiqueLabels.length > 0;
  const effectiveLicense = computeEffectiveLicense(device);
  const deviceHasActiveLicense =
    effectiveLicense.status === "active_1y" || effectiveLicense.status === "active_lifetime";
  const has12mPass = mergedMap.has("b2c_pro_20");
  const has6mPass = !has12mPass && mergedMap.has("b2c_home_10");
  const includeFreeLicense = hasBoutique && !licenseCode && !deviceHasActiveLicense;
  const includeFreeLifetimeLicense = includeFreeLicense && has12mPass;
  const includeFree1yLicense = includeFreeLicense && !has12mPass;

  // Aligned with PortalCartDrawer.tsx and fulfillment.ts:
  // - 12 months (b2c_pro_20) : Lifetime App License on main device + 2 Lifetime vouchers
  // - 6 months  (b2c_home_10): 1-Year App License on main device + 2 1-Year vouchers
  // - 1/3 months             : 1-Year App License on main device + 1 1-Year voucher
  const giftVoucherCount = has12mPass ? 2 : has6mPass ? 2 : 1;
  const giftVoucherPlan: "1y" | "lifetime" = has12mPass ? "lifetime" : "1y";

  if (hasBoutique && lineItems.length > 0) {
    const first = lineItems[0];
    const plural = giftVoucherCount > 1;
    const planLabel = giftVoucherPlan === "lifetime"
      ? (isFr ? "À Vie" : "Lifetime")
      : (isFr ? "1 An" : "1-Year");
    const keysLabel = isFr
      ? `${giftVoucherCount} clé${plural ? "s" : ""} ${planLabel}`
      : `${giftVoucherCount} ${planLabel} key${plural ? "s" : ""}`;
    first.description = isFr
      ? includeFreeLifetimeLicense
        ? `Licence ApazPlayer À Vie + ${keysLabel}`
        : includeFree1yLicense
          ? `Licence ApazPlayer 1 An + ${keysLabel}`
          : keysLabel
      : includeFreeLifetimeLicense
        ? `ApazPlayer Lifetime License + ${keysLabel}`
        : includeFree1yLicense
          ? `ApazPlayer 1-Year License + ${keysLabel}`
          : keysLabel;
  }

  const packLabel = hasBoutique ? boutiqueLabels.join(" + ") : null;
  const combinedLabel = [
    licenseCode === "b2c_lifetime"
      ? (isFr ? "Licence À Vie" : "Lifetime License")
      : licenseCode === "b2c_1y"
        ? (isFr ? "Licence 1 An" : "1-Year License")
        : includeFreeLifetimeLicense
          ? (isFr ? "Licence À Vie offerte" : "Free Lifetime License")
          : includeFree1yLicense
            ? (isFr ? "Licence 1 An offerte" : "Free 1-Year License")
            : null,
    packLabel,
  ]
    .filter(Boolean)
    .join(" + ");

  const paymentKind: "b2c_1y" | "b2c_lifetime" =
    licenseCode ||
    (includeFreeLifetimeLicense
      ? "b2c_lifetime"
      : includeFree1yLicense
        ? "b2c_1y"
        : has12mPass
          ? "b2c_lifetime"
          : "b2c_1y");
  const skipLicenseActivation = !licenseCode && !includeFreeLicense;

  // Automatic one-time credit for devices with a standalone paid Lifetime license (up to 9.99 € on 12m Pass)
  // or 1-Year license (up to 5.99 € on 3/6/12m Pass), never multiplied by quantity.
  let appliedCreditCents = 0;
  let creditSourcePaymentId: string | null = null;
  let appliedCreditKind: "b2c_1y" | "b2c_lifetime" | null = null;
  const hasEligibleCreditPack =
    !body.target_member_code &&
    Array.from(mergedMap.keys()).some((c) => isLicenseCreditEligiblePack(c));

  if (hasEligibleCreditPack) {
    const credit = await getAvailableLicenseCredit(admin, device.id);
    if (
      credit.eligible &&
      credit.licenseKind &&
      credit.currency === currency.toUpperCase() &&
      credit.sourcePaymentId
    ) {
      const calc = computeLicenseCreditDiscount(
        cartSummary.map((c) => ({ code: c.code, unitCents: c.unit_cents, quantity: c.quantity })),
        credit.amountCents,
        credit.licenseKind
      );
      if (calc.discountCents > 0 && calc.targetCode) {
        const targetEntry = cartSummary.find((c) => c.code === calc.targetCode);
        const lineIdx = cartSummary.findIndex((c) => c.code === calc.targetCode);
        if (targetEntry && lineIdx !== -1 && lineItems[lineIdx]) {
          appliedCreditCents = calc.discountCents;
          creditSourcePaymentId = credit.sourcePaymentId;
          appliedCreditKind = credit.licenseKind;
          totalCents = Math.max(100, totalCents - appliedCreditCents);
          const creditDesc = `${getLicenseCreditLabel(clientLang, credit.licenseKind)} (-${(appliedCreditCents / 100).toFixed(2).replace(".", clientLang === "en" || clientLang === "ja" || clientLang === "zh" ? "." : ",")} €)`;
          const targetLine = lineItems[lineIdx];
          if (targetLine.quantity > 1) {
            const remainderQty = targetLine.quantity - 1;
            const discountedLine: StripeCheckoutLineItem = {
              name: targetLine.name,
              description: targetLine.description
                ? `${targetLine.description} · ${creditDesc}`
                : creditDesc,
              amountCents: Math.max(100, targetLine.amountCents - appliedCreditCents),
              quantity: 1,
            };
            targetLine.quantity = remainderQty;
            lineItems.splice(lineIdx, 0, discountedLine);
          } else {
            targetLine.amountCents = Math.max(100, targetLine.amountCents - appliedCreditCents);
            targetLine.description = targetLine.description
              ? `${targetLine.description} · ${creditDesc}`
              : creditDesc;
          }
        }
      }
    }
  }

  const baseUrl = (
    process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin
  ).replace(/\/+$/, "");

  const preferredBouquet = body.preferred_bouquet || null;
  const preferredBouquetLabel = body.preferred_bouquet_label || null;
  const detectedCountry =
    (request.headers.get("x-vercel-ip-country") || device.country_code || "").trim().toUpperCase().slice(0, 2) || null;

  const { data: payment, error: payErr } = await admin
    .from("payments")
    .insert({
      provider: "stripe",
      provider_order_id: `pending_${crypto.randomUUID()}`,
      kind: paymentKind,
      amount_cents: totalCents,
      currency,
      status: "pending",
      device_id: device.id,
      customer_email: cleanContact.email,
      metadata: {
        mac_address: device.mac_address,
        plan_code: licenseCode || cartSummary[0].code,
        cart_items: cartSummary,
        skip_license_activation: skipLicenseActivation,
        lang: clientLang,
        ...(detectedCountry ? { detected_country: detectedCountry } : {}),
        ...(preferredBouquet ? { preferred_bouquet: preferredBouquet } : {}),
        ...(preferredBouquetLabel ? { preferred_bouquet_label: preferredBouquetLabel } : {}),
        ...(body.target_member_code
          ? {
              target_member_code: body.target_member_code,
              purchased_by_member_code: session.code,
            }
          : {}),
        ...(includeFreeLifetimeLicense
          ? { free_lifetime_license_included: true, free_1y_license_included: false }
          : includeFree1yLicense
            ? { free_1y_license_included: true }
            : {}),
        ...(hasBoutique
          ? {
              pack_label: packLabel,
              order_voucher: true,
              extra_vouchers_count: 1,
              gift_1y_voucher: giftVoucherPlan === "1y",
              gift_vouchers_count: giftVoucherCount,
              gift_vouchers_plan: giftVoucherPlan,
            }
          : {}),
        ...(cleanContact.name ? { contact_name: cleanContact.name } : {}),
        ...(cleanContact.email ? { contact_email: cleanContact.email } : {}),
        ...(cleanContact.phone ? { contact_phone: cleanContact.phone } : {}),
        ...(appliedCreditCents > 0 && creditSourcePaymentId
          ? {
              license_credit_applied: true,
              license_credit_cents: appliedCreditCents,
              license_credit_source_payment_id: creditSourcePaymentId,
              ...(appliedCreditKind ? { license_credit_kind: appliedCreditKind } : {}),
            }
          : {}),
      },
    })
    .select("*")
    .single();

  if (payErr || !payment) {
    return NextResponse.json({ error: "Impossible d'initialiser le paiement." }, { status: 500 });
  }

  try {
    const checkout = await createStripeCheckout({
      paymentId: payment.id,
      kind: paymentKind,
      label: `${combinedLabel} (${device.mac_address})`,
      description: combinedLabel,
      amountCents: totalCents,
      currency,
      customerEmail: cleanContact.email || undefined,
      locale: clientLang,
      successUrl: `${baseUrl}/api/portal/stripe-return?session_id={CHECKOUT_SESSION_ID}&from=vip`,
      cancelUrl: `${baseUrl}/vip?canceled=1`,
      metadata: {
        device_id: device.id,
        mac_address: device.mac_address,
        lang: clientLang,
      },
      lineItems,
      captureMethod: "automatic",
    });

    await admin
      .from("payments")
      .update({ provider_order_id: checkout.id })
      .eq("id", payment.id);

    return NextResponse.json({ checkout_url: checkout.url });
  } catch (err) {
    await admin.from("payments").update({ status: "failed" }).eq("id", payment.id);
    return NextResponse.json(
      { error: (err as Error).message || "Erreur prestataire de paiement." },
      { status: 502 }
    );
  }
}

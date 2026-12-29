import type { SupabaseClient } from "@supabase/supabase-js";
import type { PanelLang } from "@/lib/i18n";

export const LICENSE_CREDIT_MAX_CENTS = 599;

/**
 * VIP Pass durations eligible for the one-time 1-Year License credit (-5.99 € max):
 * 3 months (b2c_family_5), 6 months (b2c_home_10), 12 months (b2c_pro_20).
 * 1-month pass (b2c_vip_1m) is intentionally excluded to protect margin.
 */
export const LICENSE_CREDIT_ELIGIBLE_PACK_CODES = new Set<string>([
  "b2c_family_5",
  "b2c_home_10",
  "b2c_pro_20",
]);

export interface AvailableLicenseCredit {
  eligible: boolean;
  amountCents: number;
  currency: string;
  sourcePaymentId: string | null;
}

const NO_CREDIT: AvailableLicenseCredit = {
  eligible: false,
  amountCents: 0,
  currency: "EUR",
  sourcePaymentId: null,
};

export function isLicenseCreditEligiblePack(code: string): boolean {
  return LICENSE_CREDIT_ELIGIBLE_PACK_CODES.has(code);
}

/**
 * Checks whether a device has an unconsumed standalone paid 1-Year license (`b2c_1y`)
 * that qualifies for an automatic credit (up to 5.99 €) on a 3/6/12-month VIP Pass.
 */
export async function getAvailableLicenseCredit(
  admin: SupabaseClient,
  deviceId: string | null | undefined
): Promise<AvailableLicenseCredit> {
  if (!deviceId) return NO_CREDIT;

  try {
    const { data, error } = await admin
      .from("payments")
      .select("id, kind, amount_cents, currency, status, metadata, created_at")
      .eq("device_id", deviceId)
      .eq("status", "completed")
      .order("created_at", { ascending: false })
      .limit(50);

    if (error || !data || data.length === 0) return NO_CREDIT;

    const consumedSourceIds = new Set<string>();
    for (const row of data) {
      const meta = (row.metadata && typeof row.metadata === "object"
        ? row.metadata
        : {}) as Record<string, unknown>;
      const usedSource =
        typeof meta.license_credit_source_payment_id === "string"
          ? meta.license_credit_source_payment_id.trim()
          : "";
      if (usedSource) {
        consumedSourceIds.add(usedSource);
      }
    }

    for (const row of data) {
      if (row.kind !== "b2c_1y") continue;
      if (typeof row.amount_cents !== "number" || row.amount_cents <= 0) continue;
      if (consumedSourceIds.has(row.id)) continue;

      const meta = (row.metadata && typeof row.metadata === "object"
        ? row.metadata
        : {}) as Record<string, unknown>;

      // Exclude free licenses bundled with a VIP Pass
      if (meta.free_1y_license_included === true) continue;
      if (meta.skip_license_activation === true) continue;

      const planCode = typeof meta.plan_code === "string" ? meta.plan_code : null;
      if (planCode && planCode !== "b2c_1y") continue;

      const creditCents = Math.min(row.amount_cents, LICENSE_CREDIT_MAX_CENTS);
      return {
        eligible: creditCents > 0,
        amountCents: creditCents,
        currency: (typeof row.currency === "string" && row.currency.trim()
          ? row.currency.trim().toUpperCase()
          : "EUR"),
        sourcePaymentId: row.id,
      };
    }

    return NO_CREDIT;
  } catch (err) {
    console.error("[license-credit] lookup failed:", err);
    return NO_CREDIT;
  }
}

/**
 * Computes the actual credit discount (in cents) applicable to a cart.
 * Guarantees at least 100 cents (1.00 €) remains on the discounted item for Stripe.
 */
export function computeLicenseCreditDiscount(
  items: ReadonlyArray<{ code: string; unitCents: number; quantity: number }>,
  availableCreditCents: number
): { discountCents: number; targetCode: string | null } {
  if (!availableCreditCents || availableCreditCents <= 0) {
    return { discountCents: 0, targetCode: null };
  }
  const eligible = items.find(
    (it) => isLicenseCreditEligiblePack(it.code) && it.quantity > 0 && it.unitCents > 100
  );
  if (!eligible) {
    return { discountCents: 0, targetCode: null };
  }
  const maxAllowed = Math.max(0, eligible.unitCents - 100);
  const discountCents = Math.min(availableCreditCents, maxAllowed);
  return {
    discountCents,
    targetCode: discountCents > 0 ? eligible.code : null,
  };
}

export const LICENSE_CREDIT_LABELS: Record<PanelLang, string> = {
  fr: "Crédit Licence 1 An déduit",
  en: "1-Year License credit applied",
  es: "Crédito Licencia 1 Año descontado",
  pt: "Crédito Licença 1 Ano descontado",
  ar: "تم خصم رصيد ترخيص سنة واحدة",
  ja: "1年ライセンス分を自動割引",
  zh: "已自动抵扣 1 年许可证费用",
  ru: "Зачтена стоимость лицензии на 1 год",
  de: "1-Jahres-Lizenz automatisch angerechnet",
  it: "Credito Licenza 1 Anno detratto",
  nl: "1-jaarslicentie automatisch verrekend",
  pl: "Odliczono koszt licencji na 1 rok",
  tr: "1 Yıllık Lisans kredisi düşüldü",
};

export function getLicenseCreditLabel(lang: PanelLang): string {
  return LICENSE_CREDIT_LABELS[lang] || LICENSE_CREDIT_LABELS.fr;
}

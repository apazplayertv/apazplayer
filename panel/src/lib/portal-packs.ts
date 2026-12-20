import type { PanelLang } from "@/lib/i18n";

export type PortalMultiPackCode = "b2c_family_5" | "b2c_home_10" | "b2c_pro_20";

export type PortalPlanCode = "b2c_1y" | "b2c_lifetime" | PortalMultiPackCode;

export interface PortalMultiPack {
  code: PortalMultiPackCode;
  label: string;
  shortLabel: string;
  badge: string;
  productTag: string;
  image: string;
  devicesCount: number;
  priceCents: number;
  compareAtCents: number;
  currency: string;
  description: string;
  highlights: string[];
  platformsSummary: string;
  highlighted?: boolean;
}

export const PORTAL_PLAN_IMAGES: Record<PortalPlanCode, string> = {
  b2c_1y: "/products/license-1year.png",
  b2c_lifetime: "/products/license-lifetime.png",
  b2c_family_5: "/products/pack-assistance-3m.jpg",
  b2c_home_10: "/products/pack-assistance-6m.jpg",
  b2c_pro_20: "/products/pack-assistance-12m.jpg",
};

export function getLicenseImagePath(
  plan: "b2c_1y" | "b2c_lifetime",
  lang: PanelLang
): string {
  const base = plan === "b2c_lifetime" ? "license-lifetime" : "license-1year";
  if (!lang || lang === "fr") return `/products/${base}.png`;
  return `/products/${base}-${lang}.png`;
}

export const PORTAL_MULTI_PACKS: PortalMultiPack[] = [
  {
    code: "b2c_family_5",
    label: "Pass VIP 3 mois",
    shortLabel: "Pass VIP 3 mois",
    badge: "-22%",
    productTag: "",
    image: "/products/pack-assistance-3m.jpg",
    devicesCount: 1,
    priceCents: 3499,
    compareAtCents: 4499,
    currency: "EUR",
    description: "",
    highlights: [],
    platformsSummary: "",
  },
  {
    code: "b2c_home_10",
    label: "Pass VIP 6 mois",
    shortLabel: "Pass VIP 6 mois",
    badge: "Populaire",
    productTag: "",
    image: "/products/pack-assistance-6m.jpg",
    devicesCount: 1,
    priceCents: 5499,
    compareAtCents: 6999,
    currency: "EUR",
    description: "",
    highlights: [],
    platformsSummary: "",
    highlighted: true,
  },
  {
    code: "b2c_pro_20",
    label: "Pass VIP 12 mois",
    shortLabel: "Pass VIP 12 mois",
    badge: "-25%",
    productTag: "",
    image: "/products/pack-assistance-12m.jpg",
    devicesCount: 1,
    priceCents: 8999,
    compareAtCents: 11999,
    currency: "EUR",
    description: "",
    highlights: [],
    platformsSummary: "",
  },
];

export function getPortalMultiPack(code: string): PortalMultiPack | null {
  return PORTAL_MULTI_PACKS.find((p) => p.code === code) ?? null;
}

type LocalizedPackFields = Pick<
  PortalMultiPack,
  "label" | "shortLabel" | "badge" | "productTag" | "description" | "highlights" | "platformsSummary"
>;

const PORTAL_MULTI_PACK_I18N: Record<
  Exclude<PanelLang, "fr">,
  Record<PortalMultiPackCode, LocalizedPackFields>
> = {
  en: {
    b2c_family_5: {
      label: "VIP Pass 3 Months",
      shortLabel: "VIP Pass 3 Months",
      badge: "-22%",
      productTag: "",
      description: "",
      highlights: [],
      platformsSummary: "",
    },
    b2c_home_10: {
      label: "VIP Pass 6 Months",
      shortLabel: "VIP Pass 6 Months",
      badge: "Popular",
      productTag: "",
      description: "",
      highlights: [],
      platformsSummary: "",
    },
    b2c_pro_20: {
      label: "VIP Pass 12 Months",
      shortLabel: "VIP Pass 12 Months",
      badge: "-25%",
      productTag: "",
      description: "",
      highlights: [],
      platformsSummary: "",
    },
  },
  es: {
    b2c_family_5: {
      label: "Pase VIP 3 Meses",
      shortLabel: "Pase VIP 3 Meses",
      badge: "-22%",
      productTag: "",
      description: "",
      highlights: [],
      platformsSummary: "",
    },
    b2c_home_10: {
      label: "Pase VIP 6 Meses",
      shortLabel: "Pase VIP 6 Meses",
      badge: "Popular",
      productTag: "",
      description: "",
      highlights: [],
      platformsSummary: "",
    },
    b2c_pro_20: {
      label: "Pase VIP 12 Meses",
      shortLabel: "Pase VIP 12 Meses",
      badge: "-25%",
      productTag: "",
      description: "",
      highlights: [],
      platformsSummary: "",
    },
  },
  pt: {
    b2c_family_5: {
      label: "Passe VIP 3 Meses",
      shortLabel: "Passe VIP 3 Meses",
      badge: "-22%",
      productTag: "",
      description: "",
      highlights: [],
      platformsSummary: "",
    },
    b2c_home_10: {
      label: "Passe VIP 6 Meses",
      shortLabel: "Passe VIP 6 Meses",
      badge: "Popular",
      productTag: "",
      description: "",
      highlights: [],
      platformsSummary: "",
    },
    b2c_pro_20: {
      label: "Passe VIP 12 Meses",
      shortLabel: "Passe VIP 12 Meses",
      badge: "-25%",
      productTag: "",
      description: "",
      highlights: [],
      platformsSummary: "",
    },
  },
  ar: {
    b2c_family_5: {
      label: "باقة VIP لمدة 3 أشهر",
      shortLabel: "باقة VIP · 3 أشهر",
      badge: "-22%",
      productTag: "",
      description: "",
      highlights: [],
      platformsSummary: "",
    },
    b2c_home_10: {
      label: "باقة VIP لمدة 6 أشهر",
      shortLabel: "باقة VIP · 6 أشهر",
      badge: "الأكثر طلباً",
      productTag: "",
      description: "",
      highlights: [],
      platformsSummary: "",
    },
    b2c_pro_20: {
      label: "باقة VIP لمدة 12 شهراً",
      shortLabel: "باقة VIP · 12 شهراً",
      badge: "-25%",
      productTag: "",
      description: "",
      highlights: [],
      platformsSummary: "",
    },
  },
  ja: {
    b2c_family_5: {
      label: "VIPパス 3ヶ月",
      shortLabel: "VIPパス 3ヶ月",
      badge: "-22%",
      productTag: "",
      description: "",
      highlights: [],
      platformsSummary: "",
    },
    b2c_home_10: {
      label: "VIPパス 6ヶ月",
      shortLabel: "VIPパス 6ヶ月",
      badge: "人気",
      productTag: "",
      description: "",
      highlights: [],
      platformsSummary: "",
    },
    b2c_pro_20: {
      label: "VIPパス 12ヶ月",
      shortLabel: "VIPパス 12ヶ月",
      badge: "-25%",
      productTag: "",
      description: "",
      highlights: [],
      platformsSummary: "",
    },
  },
  zh: {
    b2c_family_5: {
      label: "VIP 通行证 3 个月",
      shortLabel: "VIP 3 个月",
      badge: "-22%",
      productTag: "",
      description: "",
      highlights: [],
      platformsSummary: "",
    },
    b2c_home_10: {
      label: "VIP 通行证 6 个月",
      shortLabel: "VIP 6 个月",
      badge: "热门",
      productTag: "",
      description: "",
      highlights: [],
      platformsSummary: "",
    },
    b2c_pro_20: {
      label: "VIP 通行证 12 个月",
      shortLabel: "VIP 12 个月",
      badge: "-25%",
      productTag: "",
      description: "",
      highlights: [],
      platformsSummary: "",
    },
  },
  ru: {
    b2c_family_5: {
      label: "VIP-пасс 3 месяца",
      shortLabel: "VIP 3 мес.",
      badge: "-22%",
      productTag: "",
      description: "",
      highlights: [],
      platformsSummary: "",
    },
    b2c_home_10: {
      label: "VIP-пасс 6 месяцев",
      shortLabel: "VIP 6 мес.",
      badge: "Хит",
      productTag: "",
      description: "",
      highlights: [],
      platformsSummary: "",
    },
    b2c_pro_20: {
      label: "VIP-пасс 12 месяцев",
      shortLabel: "VIP 12 мес.",
      badge: "-25%",
      productTag: "",
      description: "",
      highlights: [],
      platformsSummary: "",
    },
  },
};

export function getLocalizedPortalMultiPack(
  pack: PortalMultiPack,
  lang: PanelLang
): PortalMultiPack {
  if (lang === "fr") return pack;
  const overrides = PORTAL_MULTI_PACK_I18N[lang]?.[pack.code];
  const localizedImage = pack.image.replace(/\.(png|jpg|jpeg)$/i, `-${lang}.$1`);
  return overrides
    ? { ...pack, ...overrides, image: localizedImage }
    : { ...pack, image: localizedImage };
}

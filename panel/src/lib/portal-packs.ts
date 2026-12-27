import type { PanelLang } from "@/lib/i18n";

export type PortalMultiPackCode = "b2c_vip_1m" | "b2c_family_5" | "b2c_home_10" | "b2c_pro_20";

export type PortalPlanCode = "b2c_1y" | "b2c_lifetime" | PortalMultiPackCode;

export interface PortalMultiPack {
  code: PortalMultiPackCode;
  label: string;
  shortLabel: string;
  badge: string;
  productTag: string;
  image: string;
  months: number;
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
  b2c_vip_1m: "/products/pack-assistance-3m.jpg",
  b2c_family_5: "/products/pack-assistance-3m.jpg",
  b2c_home_10: "/products/pack-assistance-6m.jpg",
  b2c_pro_20: "/products/pack-assistance-12m.jpg",
};

function resolveLicenseImageLang(lang: PanelLang): PanelLang {
  // Localized license artwork exists for all 11 supported languages.
  return lang;
}

export function getLicenseImagePath(
  plan: "b2c_1y" | "b2c_lifetime",
  lang: PanelLang
): string {
  const base = plan === "b2c_lifetime" ? "license-lifetime" : "license-1year";
  const imgLang = resolveLicenseImageLang(lang);
  if (!imgLang || imgLang === "fr") return `/products/${base}.png`;
  return `/products/${base}-${imgLang}.png`;
}

export const PORTAL_MULTI_PACKS: PortalMultiPack[] = [
  {
    code: "b2c_vip_1m",
    label: "Pass VIP 1 mois",
    shortLabel: "Pass VIP 1 mois",
    badge: "Découverte",
    productTag: "Sans engagement",
    image: "/products/pack-assistance-3m.jpg",
    months: 1,
    devicesCount: 1,
    priceCents: 1499,
    compareAtCents: 1499,
    currency: "EUR",
    description: "Idéal pour tester la qualité 4K/8K pendant 1 mois sans renouvellement auto.",
    highlights: [
      "Activation clé en main dans la journée (7j/7)",
      "Paiement unique sans renouvellement automatique",
      "1 voucher Licence App 1 An offert (2e écran)",
      "Support prioritaire 7j/7 & Garantie 14 jours",
    ],
    platformsSummary: "Découverte · 7j/7",
  },
  {
    code: "b2c_family_5",
    label: "Pass VIP 3 mois",
    shortLabel: "Pass VIP 3 mois",
    badge: "",
    productTag: "Accès Rapide",
    image: "/products/pack-assistance-3m.jpg",
    months: 3,
    devicesCount: 1,
    priceCents: 3499,
    compareAtCents: 3499,
    currency: "EUR",
    description: "Activé à distance aujourd'hui. Sans engagement, sans renouvellement auto.",
    highlights: [
      "Activation clé en main dans la journée (7j/7)",
      "Paiement unique sans renouvellement automatique",
      "1 voucher Licence App 1 An offert (2e écran)",
      "Support prioritaire 7j/7 & Garantie 14 jours",
    ],
    platformsSummary: "Clé en main · 7j/7",
  },
  {
    code: "b2c_home_10",
    label: "Pass VIP 6 mois",
    shortLabel: "Pass VIP 6 mois",
    badge: "Populaire",
    productTag: "Le plus choisi",
    image: "/products/pack-assistance-6m.jpg",
    months: 6,
    devicesCount: 1,
    priceCents: 5499,
    compareAtCents: 5499,
    currency: "EUR",
    description: "Notre meilleur équilibre : 6 mois clé en main + 2 licences 1 An offertes.",
    highlights: [
      "Activation clé en main dans la journée (7j/7)",
      "Paiement unique sans renouvellement automatique",
      "2 vouchers Licence App 1 An offerts (autres écrans)",
      "Support prioritaire 7j/7 & Garantie 14 jours",
    ],
    platformsSummary: "Clé en main · 7j/7",
  },
  {
    code: "b2c_pro_20",
    label: "Pass VIP 12 mois",
    shortLabel: "Pass VIP 12 mois",
    badge: "Meilleure offre",
    productTag: "Édition Prestige",
    image: "/products/pack-assistance-12m.jpg",
    months: 12,
    devicesCount: 1,
    priceCents: 8999,
    compareAtCents: 8999,
    currency: "EUR",
    description: "Le tarif mensuel le plus bas : 1 an complet + 3 vouchers À Vie offerts.",
    highlights: [
      "Activation clé en main dans la journée (7j/7)",
      "Paiement unique sans renouvellement automatique",
      "3 vouchers Licence App À Vie offerts (4 écrans à vie)",
      "Support prioritaire 7j/7 & Garantie 14 jours",
    ],
    platformsSummary: "Clé en main · 7j/7",
    highlighted: true,
  },
];

export const CHRISTMAS_FLASH_END_ISO = "2026-12-25T23:59:59+01:00";
export const CHRISTMAS_FLASH_END_MS = Date.parse(CHRISTMAS_FLASH_END_ISO);
export const YEAR_END_SOFT_END_ISO = "2026-12-31T23:59:59+01:00";
export const YEAR_END_SOFT_END_MS = Date.parse(YEAR_END_SOFT_END_ISO);

export type PromoPhase = "christmas_flash" | "year_end_soft" | "regular";

export const CHRISTMAS_FLASH_PRICES: Record<
  PortalMultiPackCode,
  { priceCents: number; compareAtCents: number; discountPct: number }
> = {
  b2c_vip_1m: { priceCents: 1499, compareAtCents: 1499, discountPct: 0 },
  b2c_family_5: { priceCents: 2499, compareAtCents: 3499, discountPct: 29 },
  b2c_home_10: { priceCents: 3999, compareAtCents: 5499, discountPct: 27 },
  b2c_pro_20: { priceCents: 5999, compareAtCents: 8999, discountPct: 33 },
};

export const YEAR_END_SOFT_PRICES: Record<
  PortalMultiPackCode,
  { priceCents: number; compareAtCents: number; discountPct: number }
> = {
  b2c_vip_1m: { priceCents: 1499, compareAtCents: 1499, discountPct: 0 },
  b2c_family_5: { priceCents: 3499, compareAtCents: 3499, discountPct: 0 },
  b2c_home_10: { priceCents: 5499, compareAtCents: 5499, discountPct: 0 },
  b2c_pro_20: { priceCents: 6999, compareAtCents: 8999, discountPct: 22 },
};

export interface ChristmasFlashSaleStatus {
  active: boolean;
  phase: PromoPhase;
  daysLeft: number; // J-3, J-2, J-1, 0 = dernier jour
  jLabel: string; // e.g. "J-3", "J-2", "J-1", "Dernier jour"
  endIso: string;
}

export function getChristmasFlashSaleStatus(nowMs: number = Date.now()): ChristmasFlashSaleStatus {
  if (nowMs < CHRISTMAS_FLASH_END_MS) {
    const diffMs = CHRISTMAS_FLASH_END_MS - nowMs;
    const daysLeft = Math.max(0, Math.floor(diffMs / 86_400_000));
    const jLabel = daysLeft >= 1 ? `J-${daysLeft}` : "Dernier jour";
    return {
      active: true,
      phase: "christmas_flash",
      daysLeft,
      jLabel,
      endIso: CHRISTMAS_FLASH_END_ISO,
    };
  }
  if (nowMs < YEAR_END_SOFT_END_MS) {
    const diffMs = YEAR_END_SOFT_END_MS - nowMs;
    const daysLeft = Math.max(0, Math.floor(diffMs / 86_400_000));
    const jLabel = daysLeft >= 1 ? `J-${daysLeft}` : "Dernier jour";
    return {
      active: true,
      phase: "year_end_soft",
      daysLeft,
      jLabel,
      endIso: YEAR_END_SOFT_END_ISO,
    };
  }
  return { active: false, phase: "regular", daysLeft: 0, jLabel: "", endIso: YEAR_END_SOFT_END_ISO };
}

export function applyChristmasFlashSale(
  pack: PortalMultiPack,
  nowMs: number = Date.now()
): PortalMultiPack {
  const status = getChristmasFlashSaleStatus(nowMs);
  if (status.phase === "regular") return pack;
  const promo =
    status.phase === "christmas_flash"
      ? CHRISTMAS_FLASH_PRICES[pack.code]
      : YEAR_END_SOFT_PRICES[pack.code];
  if (!promo || promo.discountPct <= 0) return pack;
  const badgePrefix = status.phase === "christmas_flash" ? "Flash Noël" : "Spécial Fêtes";
  return {
    ...pack,
    priceCents: promo.priceCents,
    compareAtCents: promo.compareAtCents,
    badge: `${badgePrefix} · -${promo.discountPct}%`,
  };
}

export function getPortalMultiPack(code: string, nowMs: number = Date.now()): PortalMultiPack | null {
  const base = PORTAL_MULTI_PACKS.find((p) => p.code === code) ?? null;
  return base ? applyChristmasFlashSale(base, nowMs) : null;
}

export function getPortalMultiPacks(nowMs: number = Date.now()): PortalMultiPack[] {
  return PORTAL_MULTI_PACKS.map((p) => applyChristmasFlashSale(p, nowMs));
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
    b2c_vip_1m: {
      label: "VIP Pass 1 Month",
      shortLabel: "VIP Pass 1 Month",
      badge: "Starter",
      productTag: "No commitment",
      description: "Ideal to test 4K/8K quality for 1 month with no auto-renewal.",
      highlights: [
        "Turnkey same-day activation (7/7)",
        "One-time payment with no auto-renewal",
        "Free 1-Year App License voucher included (2nd screen)",
        "Priority 7/7 support & 14-day guarantee",
      ],
      platformsSummary: "Starter · 7/7",
    },
    b2c_family_5: {
      label: "VIP Pass 3 Months",
      shortLabel: "VIP Pass 3 Months",
      badge: "",
      productTag: "Quick Access",
      description: "Activated remotely today. No commitment, no auto-renewal.",
      highlights: [
        "Turnkey same-day activation (7/7)",
        "One-time payment with no auto-renewal",
        "Free 1-Year App License voucher included (2nd screen)",
        "Priority 7/7 support & 14-day guarantee",
      ],
      platformsSummary: "Turnkey · 7/7",
    },
    b2c_home_10: {
      label: "VIP Pass 6 Months",
      shortLabel: "VIP Pass 6 Months",
      badge: "Popular",
      productTag: "Most Popular",
      description: "Best balance: 6 months turnkey + 2 free 1-Year license vouchers.",
      highlights: [
        "Turnkey same-day activation (7/7)",
        "One-time payment with no auto-renewal",
        "2 free 1-Year App License vouchers (extra screens)",
        "Priority 7/7 support & 14-day guarantee",
      ],
      platformsSummary: "Turnkey · 7/7",
    },
    b2c_pro_20: {
      label: "VIP Pass 12 Months",
      shortLabel: "VIP Pass 12 Months",
      badge: "Best value",
      productTag: "Prestige Edition",
      description: "Lowest monthly rate: full year + 3 free Lifetime license vouchers.",
      highlights: [
        "Turnkey same-day activation (7/7)",
        "One-time payment with no auto-renewal",
        "3 free Lifetime App License vouchers (4 screens for life)",
        "Priority 7/7 support & 14-day guarantee",
      ],
      platformsSummary: "Turnkey · 7/7",
    },
  },
  es: {
    b2c_vip_1m: {
      label: "Pase VIP 1 Mes",
      shortLabel: "Pase VIP 1 Mes",
      badge: "Prueba",
      productTag: "Sin compromiso",
      description: "Ideal para probar la calidad 4K/8K durante 1 mes sin renovación automática.",
      highlights: [
        "Activación llave en mano en el mismo día (7/7)",
        "Pago único sin renovación automática",
        "1 Licencia App 1 Año gratis incluida (otra pantalla)",
        "Soporte prioritario 7/7 y Garantía 14 días",
      ],
      platformsSummary: "Prueba · 7/7",
    },
    b2c_family_5: {
      label: "Pase VIP 3 Meses",
      shortLabel: "Pase VIP 3 Meses",
      badge: "",
      productTag: "Inicio",
      description: "Ideal para empezar con tranquilidad y sin compromiso largo.",
      highlights: [
        "Activación llave en mano en el mismo día (7/7)",
        "Pago único sin renovación automática",
        "1 Licencia App 1 Año gratis incluida (otra pantalla)",
        "Soporte prioritario 7/7 y Garantía 14 días",
      ],
      platformsSummary: "Llave en mano · 7/7",
    },
    b2c_home_10: {
      label: "Pase VIP 6 Meses",
      shortLabel: "Pase VIP 6 Meses",
      badge: "Popular",
      productTag: "Equilibrio perfecto",
      description: "6 meses de tranquilidad + 2 licencias 1 Año gratis incluidas.",
      highlights: [
        "Activación llave en mano en el mismo día (7/7)",
        "Pago único sin renovación automática",
        "2 vouchers Licencia App 1 Año gratis (otras pantallas)",
        "Soporte prioritario 7/7 y Garantía 14 días",
      ],
      platformsSummary: "Llave en mano · 7/7",
    },
    b2c_pro_20: {
      label: "Pase VIP 12 Meses",
      shortLabel: "Pase VIP 12 Meses",
      badge: "Mejor oferta",
      productTag: "Elección n.º 1",
      description: "1 año completo al menor precio mensual + 3 vouchers De por vida gratis.",
      highlights: [
        "Activación llave en mano en el mismo día (7/7)",
        "Pago único sin renovación automática",
        "3 vouchers Licencia App De por vida gratis (4 pantallas)",
        "Soporte prioritario 7/7 y Garantía 14 días",
      ],
      platformsSummary: "Llave en mano · 7/7",
    },
  },
  pt: {
    b2c_vip_1m: {
      label: "Passe VIP 1 Mês",
      shortLabel: "Passe VIP 1 Mês",
      badge: "Teste",
      productTag: "Sem compromisso",
      description: "Ideal para testar a qualidade 4K/8K por 1 mês sem renovação automática.",
      highlights: [
        "Ativação pronta no mesmo dia (7/7)",
        "Pagamento único sem renovação automática",
        "1 Licença App 1 Ano grátis incluída (outra tela)",
        "Suporte prioritário 7/7 e Garantia 14 dias",
      ],
      platformsSummary: "Teste · 7/7",
    },
    b2c_family_5: {
      label: "Passe VIP 3 Meses",
      shortLabel: "Passe VIP 3 Meses",
      badge: "",
      productTag: "Início",
      description: "Ideal para começar sem compromisso de longo prazo.",
      highlights: [
        "Ativação pronta no mesmo dia (7/7)",
        "Pagamento único sem renovação automática",
        "1 Licença App 1 Ano grátis incluída (outra tela)",
        "Suporte prioritário 7/7 e Garantia 14 dias",
      ],
      platformsSummary: "Pronto · 7/7",
    },
    b2c_home_10: {
      label: "Passe VIP 6 Meses",
      shortLabel: "Passe VIP 6 Meses",
      badge: "Popular",
      productTag: "Equilíbrio ideal",
      description: "6 meses de tranquilidade + 2 licenças 1 Ano grátis incluídas.",
      highlights: [
        "Ativação pronta no mesmo dia (7/7)",
        "Pagamento único sem renovação automática",
        "2 vouchers Licença App 1 Ano grátis (outras telas)",
        "Suporte prioritário 7/7 e Garantia 14 dias",
      ],
      platformsSummary: "Pronto · 7/7",
    },
    b2c_pro_20: {
      label: "Passe VIP 12 Meses",
      shortLabel: "Passe VIP 12 Meses",
      badge: "Melhor oferta",
      productTag: "Escolha nº 1",
      description: "1 ano completo pelo menor preço mensal + 3 vouchers Vitalícios grátis.",
      highlights: [
        "Ativação pronta no mesmo dia (7/7)",
        "Pagamento único sem renovação automática",
        "3 vouchers Licença App Vitalícia grátis (4 telas)",
        "Suporte prioritário 7/7 e Garantia 14 dias",
      ],
      platformsSummary: "Pronto · 7/7",
    },
  },
  ar: {
    b2c_vip_1m: {
      label: "باقة VIP لمدة شهر",
      shortLabel: "باقة VIP · شهر",
      badge: "تجربة",
      productTag: "بدون التزام",
      description: "مثالية لتجربة جودة 4K/8K لمدة شهر واحد بدون تجديد تلقائي.",
      highlights: [
        "تفعيل جاهز في نفس اليوم (7/7)",
        "دفعة واحدة بدون تجديد تلقائي",
        "قسيمة ترخيص سنة مجاناً مشمولة (لجهاز آخر)",
        "دعم أولوي 7/7 وضمان 14 يوماً",
      ],
      platformsSummary: "تجربة · 7/7",
    },
    b2c_family_5: {
      label: "باقة VIP لمدة 3 أشهر",
      shortLabel: "باقة VIP · 3 أشهر",
      badge: "",
      productTag: "بداية",
      description: "مثالية للتجربة بدون التزام طويل الأمد.",
      highlights: [
        "تفعيل جاهز في نفس اليوم (7/7)",
        "دفعة واحدة بدون تجديد تلقائي",
        "قسيمة ترخيص سنة مجاناً مشمولة (لجهاز آخر)",
        "دعم أولوي 7/7 وضمان 14 يوماً",
      ],
      platformsSummary: "جاهز · 7/7",
    },
    b2c_home_10: {
      label: "باقة VIP لمدة 6 أشهر",
      shortLabel: "باقة VIP · 6 أشهر",
      badge: "الأكثر طلباً",
      productTag: "توازن مثالي",
      description: "6 أشهر من الراحة + قسيمتي ترخيص سنة مجاناً.",
      highlights: [
        "تفعيل جاهز في نفس اليوم (7/7)",
        "دفعة واحدة بدون تجديد تلقائي",
        "قسيمتا ترخيص سنة مجاناً (لشاشات إضافية)",
        "دعم أولوي 7/7 وضمان 14 يوماً",
      ],
      platformsSummary: "جاهز · 7/7",
    },
    b2c_pro_20: {
      label: "باقة VIP لمدة 12 شهراً",
      shortLabel: "باقة VIP · 12 شهراً",
      badge: "أفضل قيمة",
      productTag: "الخيار الأول للأعضاء",
      description: "سنة كاملة بأقل سعر شهري + 3 قسائم ترخيص مدى الحياة مجاناً.",
      highlights: [
        "تفعيل جاهز في نفس اليوم (7/7)",
        "دفعة واحدة بدون تجديد تلقائي",
        "3 قسائم ترخيص مدى الحياة مجاناً (4 شاشات)",
        "دعم أولوي 7/7 وضمان 14 يوماً",
      ],
      platformsSummary: "جاهز · 7/7",
    },
  },
  ja: {
    b2c_vip_1m: {
      label: "VIPパス 1ヶ月",
      shortLabel: "VIPパス 1ヶ月",
      badge: "お試し",
      productTag: "縛りなし",
      description: "自動更新なしで1ヶ月間4K/8K画質をお試しいただくのに最適です。",
      highlights: [
        "当日中にそのまま使える状態で有効化（年中無休）",
        "自動更新なしの1回払い決済",
        "別端末用1年ライセンスバウチャー無料付属",
        "優先サポート＆14日間返金保証",
      ],
      platformsSummary: "お試し · 年中無休",
    },
    b2c_family_5: {
      label: "VIPパス 3ヶ月",
      shortLabel: "VIPパス 3ヶ月",
      badge: "",
      productTag: "スターター",
      description: "長期契約なしで気軽に始めたい方に最適。",
      highlights: [
        "当日中にそのまま使える状態で有効化（年中無休）",
        "自動更新なしの1回払い決済",
        "別端末用1年ライセンスバウチャー無料付属",
        "優先サポート＆14日間返金保証",
      ],
      platformsSummary: "当日有効化 · 年中無休",
    },
    b2c_home_10: {
      label: "VIPパス 6ヶ月",
      shortLabel: "VIPパス 6ヶ月",
      badge: "人気",
      productTag: "バランス重視",
      description: "6ヶ月間の安心サポート＋1年ライセンス2枚無料。",
      highlights: [
        "当日中にそのまま使える状態で有効化（年中無休）",
        "自動更新なしの1回払い決済",
        "別端末用1年ライセンスバウチャー2枚無料付属",
        "優先サポート＆14日間返金保証",
      ],
      platformsSummary: "当日有効化 · 年中無休",
    },
    b2c_pro_20: {
      label: "VIPパス 12ヶ月",
      shortLabel: "VIPパス 12ヶ月",
      badge: "最もお得",
      productTag: "メンバー人気No.1",
      description: "最安の月額換算で1年間＋永久ライセンス3枚無料。",
      highlights: [
        "当日中にそのまま使える状態で有効化（年中無休）",
        "自動更新なしの1回払い決済",
        "永久アプリライセンスバウチャー3枚無料（計4端末）",
        "優先サポート＆14日間返金保証",
      ],
      platformsSummary: "当日有効化 · 年中無休",
    },
  },
  zh: {
    b2c_vip_1m: {
      label: "VIP 通行证 1 个月",
      shortLabel: "VIP 1 个月",
      badge: "体验",
      productTag: "无合约限制",
      description: "无自动续费，轻松体验 1 个月 4K/8K 画质。",
      highlights: [
        "当天一站式激活（7天在线）",
        "一次性付款，无自动续费",
        "附赠 1 年期应用许可证兑换码（另一设备可用）",
        "7天优先支持 & 14天安心保障",
      ],
      platformsSummary: "体验 · 7天在线",
    },
    b2c_family_5: {
      label: "VIP 通行证 3 个月",
      shortLabel: "VIP 3 个月",
      badge: "",
      productTag: "入门推荐",
      description: "轻松体验，无长期绑定。",
      highlights: [
        "当天一站式激活（7天在线）",
        "一次性付款，无自动续费",
        "附赠 1 年期应用许可证兑换码（另一设备可用）",
        "7天优先支持 & 14天安心保障",
      ],
      platformsSummary: "当天激活 · 7天在线",
    },
    b2c_home_10: {
      label: "VIP 通行证 6 个月",
      shortLabel: "VIP 6 个月",
      badge: "热门",
      productTag: "均衡之选",
      description: "6个月省心使用 + 附赠 2 个 1 年期许可证。",
      highlights: [
        "当天一站式激活（7天在线）",
        "一次性付款，无自动续费",
        "附赠 2 个 1 年期应用许可证兑换码（额外设备）",
        "7天优先支持 & 14天安心保障",
      ],
      platformsSummary: "当天激活 · 7天在线",
    },
    b2c_pro_20: {
      label: "VIP 通行证 12 个月",
      shortLabel: "VIP 12 个月",
      badge: "超值首选",
      productTag: "会员首选",
      description: "全年最低月均价 + 附赠 3 个终身许可证。",
      highlights: [
        "当天一站式激活（7天在线）",
        "一次性付款，无自动续费",
        "附赠 3 个终身应用许可证兑换码（4 台设备终身）",
        "7天优先支持 & 14天安心保障",
      ],
      platformsSummary: "当天激活 · 7天在线",
    },
  },
  ru: {
    b2c_vip_1m: {
      label: "VIP-пасс 1 месяц",
      shortLabel: "VIP 1 мес.",
      badge: "Тест",
      productTag: "Без обязательств",
      description: "Идеально, чтобы протестировать 4K/8K на 1 месяц без автопродления.",
      highlights: [
        "Активация под ключ в тот же день (7/7)",
        "Разовый платёж без автопродления",
        "Подарочный ваучер лицензии на 1 год (другое устройство)",
        "Приоритетная поддержка 7/7 и гарантия 14 дней",
      ],
      platformsSummary: "Тест · 7/7",
    },
    b2c_family_5: {
      label: "VIP-пасс 3 месяца",
      shortLabel: "VIP 3 мес.",
      badge: "",
      productTag: "Старт",
      description: "Отличный вариант начать без долгих обязательств.",
      highlights: [
        "Активация под ключ в тот же день (7/7)",
        "Разовый платёж без автопродления",
        "Подарочный ваучер лицензии на 1 год (другое устройство)",
        "Приоритетная поддержка 7/7 и гарантия 14 дней",
      ],
      platformsSummary: "Под ключ · 7/7",
    },
    b2c_home_10: {
      label: "VIP-пасс 6 месяцев",
      shortLabel: "VIP 6 мес.",
      badge: "Хит",
      productTag: "Оптимальный выбор",
      description: "6 месяцев спокойствия + 2 годовые лицензии в подарок.",
      highlights: [
        "Активация под ключ в тот же день (7/7)",
        "Разовый платёж без автопродления",
        "2 подарочных ваучера лицензии на 1 год (доп. экраны)",
        "Приоритетная поддержка 7/7 и гарантия 14 дней",
      ],
      platformsSummary: "Под ключ · 7/7",
    },
    b2c_pro_20: {
      label: "VIP-пасс 12 месяцев",
      shortLabel: "VIP 12 мес.",
      badge: "Лучшая цена",
      productTag: "Выбор №1",
      description: "Полный год по минимальной цене + 3 пожизненные лицензии.",
      highlights: [
        "Активация под ключ в тот же день (7/7)",
        "Разовый платёж без автопродления",
        "3 подарочных ваучера пожизненной лицензии (4 экрана)",
        "Приоритетная поддержка 7/7 и гарантия 14 дней",
      ],
      platformsSummary: "Под ключ · 7/7",
    },
  },
  de: {
    b2c_vip_1m: {
      label: "VIP-Pass 1 Monat",
      shortLabel: "VIP 1 Mon.",
      badge: "Starter",
      productTag: "Ohne Bindung",
      description: "Ideal, um 4K/8K-Qualität 1 Monat lang ohne automatische Verlängerung zu testen.",
      highlights: [
        "Schlüsselfertige Aktivierung noch am selben Tag (7/7)",
        "Einmalzahlung ohne automatische Verlängerung",
        "1-Jahres-App-Lizenz-Gutschein gratis inklusive (2. Gerät)",
        "Prioritäts-Support 7/7 & 14-Tage-Garantie",
      ],
      platformsSummary: "Starter · 7/7",
    },
    b2c_family_5: {
      label: "VIP-Pass 3 Monate",
      shortLabel: "VIP 3 Mon.",
      badge: "",
      productTag: "Einstieg",
      description: "Ideal für den flexiblen Start ohne lange Bindung.",
      highlights: [
        "Schlüsselfertige Aktivierung noch am selben Tag (7/7)",
        "Einmalzahlung ohne automatische Verlängerung",
        "1-Jahres-App-Lizenz-Gutschein gratis inklusive (2. Gerät)",
        "Prioritäts-Support 7/7 & 14-Tage-Garantie",
      ],
      platformsSummary: "Schlüsselfertig · 7/7",
    },
    b2c_home_10: {
      label: "VIP-Pass 6 Monate",
      shortLabel: "VIP 6 Mon.",
      badge: "Beliebt",
      productTag: "Perfekte Balance",
      description: "6 Monate Ruhe + 2 kostenlose 1-Jahres-Lizenzen.",
      highlights: [
        "Schlüsselfertige Aktivierung noch am selben Tag (7/7)",
        "Einmalzahlung ohne automatische Verlängerung",
        "2× 1-Jahres-App-Lizenz-Gutscheine gratis (weitere Geräte)",
        "Prioritäts-Support 7/7 & 14-Tage-Garantie",
      ],
      platformsSummary: "Schlüsselfertig · 7/7",
    },
    b2c_pro_20: {
      label: "VIP-Pass 12 Monate",
      shortLabel: "VIP 12 Mon.",
      badge: "Bester Wert",
      productTag: "Wahl Nr. 1",
      description: "Ein ganzes Jahr zum tiefsten Monatspreis + 3 Lifetime-Lizenzen.",
      highlights: [
        "Schlüsselfertige Aktivierung noch am selben Tag (7/7)",
        "Einmalzahlung ohne automatische Verlängerung",
        "3× Lifetime-App-Lizenz-Gutscheine gratis (4 Geräte)",
        "Prioritäts-Support 7/7 & 14-Tage-Garantie",
      ],
      platformsSummary: "Schlüsselfertig · 7/7",
    },
  },
  it: {
    b2c_vip_1m: {
      label: "Pass VIP 1 Mese",
      shortLabel: "VIP 1 Mese",
      badge: "Prova",
      productTag: "Senza vincoli",
      description: "Ideale per provare la qualità 4K/8K per 1 mese senza rinnovo automatico.",
      highlights: [
        "Attivazione chiavi in mano in giornata (7/7)",
        "Pagamento unico senza rinnovo automatico",
        "1 Licenza App 1 Anno gratis inclusa (altro schermo)",
        "Supporto prioritario 7/7 e Garanzia 14 giorni",
      ],
      platformsSummary: "Prova · 7/7",
    },
    b2c_family_5: {
      label: "Pass VIP 3 Mesi",
      shortLabel: "VIP 3 Mesi",
      badge: "",
      productTag: "Inizio",
      description: "Ideale per iniziare senza vincoli a lungo termine.",
      highlights: [
        "Attivazione chiavi in mano in giornata (7/7)",
        "Pagamento unico senza rinnovo automatico",
        "1 Licenza App 1 Anno gratis inclusa (altro schermo)",
        "Supporto prioritario 7/7 e Garanzia 14 giorni",
      ],
      platformsSummary: "Chiavi in mano · 7/7",
    },
    b2c_home_10: {
      label: "Pass VIP 6 Mesi",
      shortLabel: "VIP 6 Mesi",
      badge: "Popolare",
      productTag: "Equilibrio perfetto",
      description: "6 mesi di tranquillità + 2 licenze 1 Anno gratis incluse.",
      highlights: [
        "Attivazione chiavi in mano in giornata (7/7)",
        "Pagamento unico senza rinnovo automatico",
        "2 voucher Licenza App 1 Anno gratis (altri schermi)",
        "Supporto prioritario 7/7 e Garanzia 14 giorni",
      ],
      platformsSummary: "Chiavi in mano · 7/7",
    },
    b2c_pro_20: {
      label: "Pass VIP 12 Mesi",
      shortLabel: "VIP 12 Mesi",
      badge: "Miglior offerta",
      productTag: "Scelta n. 1",
      description: "Un anno intero al prezzo mensile più basso + 3 licenze A vita.",
      highlights: [
        "Attivazione chiavi in mano in giornata (7/7)",
        "Pagamento unico senza rinnovo automatico",
        "3 voucher Licenza App A vita gratis (4 schermi)",
        "Supporto prioritario 7/7 e Garanzia 14 giorni",
      ],
      platformsSummary: "Chiavi in mano · 7/7",
    },
  },
  nl: {
    b2c_vip_1m: {
      label: "VIP-pas 1 Maand",
      shortLabel: "VIP 1 mnd.",
      badge: "Starter",
      productTag: "Zonder verplichting",
      description: "Ideaal om 1 maand 4K/8K-kwaliteit te testen zonder automatische verlenging.",
      highlights: [
        "Kant-en-klare activatie dezelfde dag (7/7)",
        "Eenmalige betaling zonder automatische verlenging",
        "Gratis 1-Jaar App-licentievoucher inbegrepen (2e scherm)",
        "Prioritaire 7/7 ondersteuning & 14 dagen garantie",
      ],
      platformsSummary: "Starter · 7/7",
    },
    b2c_family_5: {
      label: "VIP-pas 3 Maanden",
      shortLabel: "VIP 3 mnd.",
      badge: "",
      productTag: "Start",
      description: "Ideaal om flexibel te beginnen zonder lange verplichting.",
      highlights: [
        "Kant-en-klare activatie dezelfde dag (7/7)",
        "Eenmalige betaling zonder automatische verlenging",
        "Gratis 1-Jaar App-licentievoucher inbegrepen (2e scherm)",
        "Prioritaire 7/7 ondersteuning & 14 dagen garantie",
      ],
      platformsSummary: "Kant-en-klaar · 7/7",
    },
    b2c_home_10: {
      label: "VIP-pas 6 Maanden",
      shortLabel: "VIP 6 mnd.",
      badge: "Populair",
      productTag: "Ideale balans",
      description: "6 maanden zorgeloos + 2 gratis 1-Jaar licentievouchers.",
      highlights: [
        "Kant-en-klare activatie dezelfde dag (7/7)",
        "Eenmalige betaling zonder automatische verlenging",
        "2 gratis 1-Jaar App-licentievouchers (extra schermen)",
        "Prioritaire 7/7 ondersteuning & 14 dagen garantie",
      ],
      platformsSummary: "Kant-en-klaar · 7/7",
    },
    b2c_pro_20: {
      label: "VIP-pas 12 Maanden",
      shortLabel: "VIP 12 mnd.",
      badge: "Beste deal",
      productTag: "Nr. 1 keuze",
      description: "Een heel jaar voor de laagste maandprijs + 3 Lifetime-vouchers.",
      highlights: [
        "Kant-en-klare activatie dezelfde dag (7/7)",
        "Eenmalige betaling zonder automatische verlenging",
        "3 gratis Lifetime App-licentievouchers (4 schermen)",
        "Prioritaire 7/7 ondersteuning & 14 dagen garantie",
      ],
      platformsSummary: "Kant-en-klaar · 7/7",
    },
  },
  pl: {
    b2c_vip_1m: {
      label: "VIP Pass 1 Miesiąc",
      shortLabel: "VIP 1 mies.",
      badge: "Start",
      productTag: "Bez zobowiązań",
      description: "Idealny do przetestowania jakości 4K/8K przez 1 miesiąc bez automatycznego odnawiania.",
      highlights: [
        "Gotowa aktywacja tego samego dnia (7/7)",
        "Jednorazowa płatność bez automatycznego odnawiania",
        "Darmowy voucher na licencję roczną (2. ekran)",
        "Priorytetowe wsparcie 7/7 i 14-dniowa gwarancja",
      ],
      platformsSummary: "Start · 7/7",
    },
    b2c_family_5: {
      label: "VIP Pass 3 Miesiące",
      shortLabel: "VIP 3 mies.",
      badge: "Elastyczny",
      productTag: "Na dobry start",
      description: "Idealny na elastyczny start bez długich zobowiązań.",
      highlights: [
        "Gotowa aktywacja tego samego dnia (7/7)",
        "Jednorazowa płatność bez automatycznego odnawiania",
        "Darmowy voucher na licencję roczną (2. ekran)",
        "Priorytetowe wsparcie 7/7 i 14-dniowa gwarancja",
      ],
      platformsSummary: "Gotowy · 7/7",
    },
    b2c_home_10: {
      label: "VIP Pass 6 Miesięcy",
      shortLabel: "VIP 6 mies.",
      badge: "Popularny",
      productTag: "Idealny balans",
      description: "6 miesięcy spokoju + 2 darmowe vouchery na licencję roczną.",
      highlights: [
        "Gotowa aktywacja tego samego dnia (7/7)",
        "Jednorazowa płatność bez automatycznego odnawiania",
        "2 darmowe vouchery na licencję roczną (dodatkowe ekrany)",
        "Priorytetowe wsparcie 7/7 i 14-dniowa gwarancja",
      ],
      platformsSummary: "Gotowy · 7/7",
    },
    b2c_pro_20: {
      label: "VIP Pass 12 Miesięcy",
      shortLabel: "VIP 12 mies.",
      badge: "Najlepsza oferta",
      productTag: "Wybór nr 1",
      description: "Cały rok w najniższej cenie miesięcznej + 3 vouchery Lifetime.",
      highlights: [
        "Gotowa aktywacja tego samego dnia (7/7)",
        "Jednorazowa płatność bez automatycznego odnawiania",
        "3 darmowe vouchery Lifetime (4 ekrany)",
        "Priorytetowe wsparcie 7/7 i 14-dniowa gwarancja",
      ],
      platformsSummary: "Gotowy · 7/7",
    },
  },
  tr: {
    b2c_vip_1m: {
      label: "VIP Pass 1 Ay",
      shortLabel: "VIP 1 Ay",
      badge: "Başlangıç",
      productTag: "Taahhütsüz",
      description: "Otomatik yenileme olmadan 1 ay boyunca 4K/8K kalitesini denemek için ideal.",
      highlights: [
        "Aynı gün anahtar teslim aktivasyon (7/7)",
        "Otomatik yenileme olmadan tek seferlik ödeme",
        "Ücretsiz 1 Yıllık Uygulama Lisansı kuponu (2. ekran)",
        "Öncelikli 7/7 destek ve 14 gün garanti",
      ],
      platformsSummary: "Başlangıç · 7/7",
    },
    b2c_family_5: {
      label: "VIP Pass 3 Ay",
      shortLabel: "VIP 3 Ay",
      badge: "Esnek",
      productTag: "İyi başlangıç",
      description: "Uzun taahhüt olmadan esnek bir başlangıç için ideal.",
      highlights: [
        "Aynı gün anahtar teslim aktivasyon (7/7)",
        "Otomatik yenileme olmadan tek seferlik ödeme",
        "Ücretsiz 1 Yıllık Uygulama Lisansı kuponu (2. ekran)",
        "Öncelikli 7/7 destek ve 14 gün garanti",
      ],
      platformsSummary: "Hazır · 7/7",
    },
    b2c_home_10: {
      label: "VIP Pass 6 Ay",
      shortLabel: "VIP 6 Ay",
      badge: "Popüler",
      productTag: "İdeal denge",
      description: "6 ay sorunsuz kullanım + 2 ücretsiz 1 Yıllık lisans kuponu.",
      highlights: [
        "Aynı gün anahtar teslim aktivasyon (7/7)",
        "Otomatik yenileme olmadan tek seferlik ödeme",
        "2 ücretsiz 1 Yıllık Uygulama Lisansı kuponu (ek ekranlar)",
        "Öncelikli 7/7 destek ve 14 gün garanti",
      ],
      platformsSummary: "Hazır · 7/7",
    },
    b2c_pro_20: {
      label: "VIP Pass 12 Ay",
      shortLabel: "VIP 12 Ay",
      badge: "En iyi fırsat",
      productTag: "1 numaralı seçim",
      description: "En düşük aylık fiyatla tam 1 yıl + 3 Ömür Boyu kupon.",
      highlights: [
        "Aynı gün anahtar teslim aktivasyon (7/7)",
        "Otomatik yenileme olmadan tek seferlik ödeme",
        "3 ücretsiz Ömür Boyu Uygulama Lisansı kuponu (4 ekran)",
        "Öncelikli 7/7 destek ve 14 gün garanti",
      ],
      platformsSummary: "Hazır · 7/7",
    },
  },
};

export function getLocalizedPortalMultiPack(
  pack: PortalMultiPack,
  lang: PanelLang,
  nowMs: number = Date.now()
): PortalMultiPack {
  const effectiveBase = applyChristmasFlashSale(pack, nowMs);
  const status = getChristmasFlashSaleStatus(nowMs);
  const promo =
    status.phase === "christmas_flash"
      ? CHRISTMAS_FLASH_PRICES[pack.code]
      : status.phase === "year_end_soft"
        ? YEAR_END_SOFT_PRICES[pack.code]
        : null;
  if (lang === "fr") return effectiveBase;
  const overrides = PORTAL_MULTI_PACK_I18N[lang]?.[pack.code];
  const localizedImage = effectiveBase.image.replace(/\.(png|jpg|jpeg)$/i, `-${lang}.$1`);
  const merged = overrides
    ? { ...effectiveBase, ...overrides, image: localizedImage }
    : { ...effectiveBase, image: localizedImage };
  if (promo && promo.discountPct > 0) {
    merged.badge =
      lang === "en"
        ? status.phase === "christmas_flash"
          ? `Xmas Flash · -${promo.discountPct}%`
          : `Holiday Sale · -${promo.discountPct}%`
        : `-${promo.discountPct}%`;
  }
  return merged;
}

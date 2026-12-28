import type { PanelLang } from "./i18n";

export interface LocalCurrencyInfo {
  currency: string;
  rateFromEur: number;
  decimals: number;
}

/**
 * Indicative FX rates relative to 1 EUR (used ONLY for display alongside the authoritative EUR price).
 * Stripe checkout always charges in EUR; these help non-Eurozone members immediately understand the cost.
 */
const CURRENCY_RATES: Record<string, { rate: number; decimals: number }> = {
  // Major / Americas
  USD: { rate: 1.09, decimals: 2 },
  CAD: { rate: 1.49, decimals: 2 },
  MXN: { rate: 21.5, decimals: 0 }, // Mexican Peso
  BRL: { rate: 6.1, decimals: 2 }, // Brazilian Real
  ARS: { rate: 1090, decimals: 0 }, // Argentine Peso
  CLP: { rate: 1040, decimals: 0 }, // Chilean Peso
  COP: { rate: 4650, decimals: 0 }, // Colombian Peso
  PEN: { rate: 4.08, decimals: 2 }, // Peruvian Sol
  UYU: { rate: 46.5, decimals: 0 }, // Uruguayan Peso
  BOB: { rate: 7.55, decimals: 2 }, // Bolivian Boliviano
  PYG: { rate: 8450, decimals: 0 }, // Paraguayan Guarani
  CRC: { rate: 555, decimals: 0 }, // Costa Rican Colon
  DOP: { rate: 66, decimals: 0 }, // Dominican Peso
  GTQ: { rate: 8.4, decimals: 2 }, // Guatemalan Quetzal
  HNL: { rate: 27.6, decimals: 2 }, // Honduran Lempira
  NIO: { rate: 40, decimals: 0 }, // Nicaraguan Cordoba
  JMD: { rate: 171, decimals: 0 }, // Jamaican Dollar
  TTD: { rate: 7.4, decimals: 2 }, // Trinidad & Tobago Dollar
  BSD: { rate: 1.09, decimals: 2 }, // Bahamian Dollar (pegged to USD)
  BYN: { rate: 3.58, decimals: 2 }, // Belarusian Ruble
  SCR: { rate: 15.2, decimals: 2 }, // Seychellois Rupee

  // Non-Euro Europe & CIS
  GBP: { rate: 0.84, decimals: 2 },
  CHF: { rate: 0.94, decimals: 2 },
  PLN: { rate: 4.28, decimals: 2 }, // Polish Zloty
  SEK: { rate: 11.4, decimals: 0 }, // Swedish Krona
  NOK: { rate: 11.8, decimals: 0 }, // Norwegian Krone
  DKK: { rate: 7.46, decimals: 0 }, // Danish Krone
  CZK: { rate: 25.2, decimals: 0 }, // Czech Koruna
  RON: { rate: 4.97, decimals: 0 }, // Romanian Leu
  HUF: { rate: 405, decimals: 0 }, // Hungarian Forint
  BGN: { rate: 1.96, decimals: 2 }, // Bulgarian Lev
  RSD: { rate: 117, decimals: 0 }, // Serbian Dinar
  BAM: { rate: 1.96, decimals: 2 }, // Bosnia Convertible Mark
  MKD: { rate: 61.5, decimals: 0 }, // Macedonian Denar
  ALL: { rate: 99, decimals: 0 }, // Albanian Lek
  ISK: { rate: 150, decimals: 0 }, // Icelandic Krona
  MDL: { rate: 19.6, decimals: 2 }, // Moldovan Leu
  TRY: { rate: 37.5, decimals: 0 }, // Turkish Lira
  RUB: { rate: 105, decimals: 0 }, // Russian Ruble
  UAH: { rate: 45, decimals: 0 }, // Ukrainian Hryvnia
  KZT: { rate: 560, decimals: 0 }, // Kazakhstani Tenge
  UZS: { rate: 14000, decimals: 0 }, // Uzbekistani Som
  GEL: { rate: 2.98, decimals: 2 }, // Georgian Lari
  AMD: { rate: 425, decimals: 0 }, // Armenian Dram
  AZN: { rate: 1.85, decimals: 2 }, // Azerbaijani Manat

  // Maghreb & Middle East
  MAD: { rate: 10.8, decimals: 0 }, // Moroccan Dirham
  DZD: { rate: 146, decimals: 0 }, // Algerian Dinar
  TND: { rate: 3.38, decimals: 0 }, // Tunisian Dinar
  LYD: { rate: 5.3, decimals: 2 }, // Libyan Dinar
  EGP: { rate: 53, decimals: 0 }, // Egyptian Pound
  SDG: { rate: 655, decimals: 0 }, // Sudanese Pound
  AED: { rate: 4.0, decimals: 0 }, // UAE Dirham
  SAR: { rate: 4.09, decimals: 0 }, // Saudi Riyal
  QAR: { rate: 3.97, decimals: 0 }, // Qatari Riyal
  KWD: { rate: 0.33, decimals: 2 }, // Kuwaiti Dinar
  BHD: { rate: 0.41, decimals: 2 }, // Bahraini Dinar
  OMR: { rate: 0.42, decimals: 2 }, // Omani Rial
  JOD: { rate: 0.77, decimals: 2 }, // Jordanian Dinar
  YER: { rate: 272, decimals: 0 }, // Yemeni Rial
  IQD: { rate: 1425, decimals: 0 }, // Iraqi Dinar
  LBP: { rate: 97500, decimals: 0 }, // Lebanese Pound
  ILS: { rate: 4.02, decimals: 0 }, // Israeli Shekel

  // Sub-Saharan Africa
  ZAR: { rate: 19.6, decimals: 0 }, // South African Rand
  BWP: { rate: 14.9, decimals: 0 }, // Botswana Pula
  NAD: { rate: 19.6, decimals: 0 }, // Namibian Dollar
  ZMW: { rate: 29.8, decimals: 0 }, // Zambian Kwacha
  MZN: { rate: 69.5, decimals: 0 }, // Mozambican Metical
  AOA: { rate: 995, decimals: 0 }, // Angolan Kwanza
  NGN: { rate: 1740, decimals: 0 }, // Nigerian Naira
  GHS: { rate: 16.8, decimals: 0 }, // Ghanaian Cedi
  KES: { rate: 141, decimals: 0 }, // Kenyan Shilling
  TZS: { rate: 2860, decimals: 0 }, // Tanzanian Shilling
  UGX: { rate: 4010, decimals: 0 }, // Ugandan Shilling
  RWF: { rate: 1500, decimals: 0 }, // Rwandan Franc
  ETB: { rate: 136, decimals: 0 }, // Ethiopian Birr
  MUR: { rate: 50, decimals: 0 }, // Mauritian Rupee
  MGA: { rate: 5020, decimals: 0 }, // Malagasy Ariary
  GNF: { rate: 9380, decimals: 0 }, // Guinean Franc
  CDF: { rate: 3100, decimals: 0 }, // Congolese Franc
  XOF: { rate: 656, decimals: 0 }, // West African CFA franc
  XAF: { rate: 656, decimals: 0 }, // Central African CFA franc

  // Asia & Oceania
  INR: { rate: 91, decimals: 0 }, // Indian Rupee
  PKR: { rate: 303, decimals: 0 }, // Pakistani Rupee
  BDT: { rate: 130, decimals: 0 }, // Bangladeshi Taka
  LKR: { rate: 325, decimals: 0 }, // Sri Lankan Rupee
  NPR: { rate: 146, decimals: 0 }, // Nepalese Rupee
  JPY: { rate: 165, decimals: 0 }, // Japanese Yen
  CNY: { rate: 7.85, decimals: 0 }, // Chinese Yuan
  TWD: { rate: 35.4, decimals: 0 }, // New Taiwan Dollar
  KRW: { rate: 1510, decimals: 0 }, // South Korean Won
  HKD: { rate: 8.48, decimals: 0 }, // Hong Kong Dollar
  MOP: { rate: 8.73, decimals: 0 }, // Macanese Pataca
  SGD: { rate: 1.46, decimals: 2 }, // Singapore Dollar
  THB: { rate: 37, decimals: 0 }, // Thai Baht
  MYR: { rate: 4.85, decimals: 0 }, // Malaysian Ringgit
  IDR: { rate: 17100, decimals: 0 }, // Indonesian Rupiah
  PHP: { rate: 63, decimals: 0 }, // Philippine Peso
  VND: { rate: 27600, decimals: 0 }, // Vietnamese Dong
  KHR: { rate: 4400, decimals: 0 }, // Cambodian Riel
  AUD: { rate: 1.66, decimals: 2 }, // Australian Dollar
  NZD: { rate: 1.82, decimals: 2 }, // New Zealand Dollar
  FJD: { rate: 2.48, decimals: 2 }, // Fijian Dollar
};

const COUNTRY_TO_CURRENCY: Record<string, string> = {
  // North & Central America + Caribbean
  US: "USD",
  PR: "USD",
  EC: "USD",
  PA: "USD",
  SV: "USD",
  CA: "CAD",
  MX: "MXN",
  CR: "CRC",
  DO: "DOP",
  GT: "GTQ",
  HN: "HNL",
  NI: "NIO",
  JM: "JMD",
  TT: "TTD",
  BS: "BSD",
  BY: "BYN",
  SC: "SCR",

  // South America
  BR: "BRL",
  AR: "ARS",
  CL: "CLP",
  CO: "COP",
  PE: "PEN",
  UY: "UYU",
  BO: "BOB",
  PY: "PYG",

  // Non-Euro Europe & CIS
  GB: "GBP",
  UK: "GBP",
  GG: "GBP",
  JE: "GBP",
  IM: "GBP",
  CH: "CHF",
  LI: "CHF",
  PL: "PLN",
  SE: "SEK",
  NO: "NOK",
  DK: "DKK",
  CZ: "CZK",
  RO: "RON",
  HU: "HUF",
  BG: "BGN",
  RS: "RSD",
  BA: "BAM",
  MK: "MKD",
  AL: "ALL",
  IS: "ISK",
  MD: "MDL",
  TR: "TRY",
  RU: "RUB",
  UA: "UAH",
  KZ: "KZT",
  UZ: "UZS",
  GE: "GEL",
  AM: "AMD",
  AZ: "AZN",

  // Maghreb & Middle East
  MA: "MAD",
  DZ: "DZD",
  TN: "TND",
  LY: "LYD",
  EG: "EGP",
  SD: "SDG",
  AE: "AED",
  SA: "SAR",
  QA: "QAR",
  KW: "KWD",
  BH: "BHD",
  OM: "OMR",
  JO: "JOD",
  YE: "YER",
  IQ: "IQD",
  LB: "LBP",
  IL: "ILS",
  PS: "ILS",

  // Sub-Saharan Africa
  ZA: "ZAR",
  BW: "BWP",
  NA: "NAD",
  ZM: "ZMW",
  MZ: "MZN",
  AO: "AOA",
  NG: "NGN",
  GH: "GHS",
  KE: "KES",
  TZ: "TZS",
  UG: "UGX",
  RW: "RWF",
  ET: "ETB",
  ZW: "USD",
  MU: "MUR",
  MG: "MGA",
  GN: "GNF",
  CD: "CDF",
  SN: "XOF",
  CI: "XOF",
  ML: "XOF",
  BF: "XOF",
  TG: "XOF",
  BJ: "XOF",
  NE: "XOF",
  CM: "XAF",
  GA: "XAF",
  CG: "XAF",
  TD: "XAF",
  CF: "XAF",
  GQ: "XAF",

  // South & East Asia
  IN: "INR",
  PK: "PKR",
  BD: "BDT",
  LK: "LKR",
  NP: "NPR",
  JP: "JPY",
  CN: "CNY",
  TW: "TWD",
  KR: "KRW",
  HK: "HKD",
  MO: "MOP",
  SG: "SGD",
  TH: "THB",
  MY: "MYR",
  ID: "IDR",
  PH: "PHP",
  VN: "VND",
  KH: "KHR",

  // Oceania
  AU: "AUD",
  NZ: "NZD",
  FJ: "FJD",
};

const LOCALE_BY_LANG: Record<PanelLang, string> = {
  fr: "fr-FR",
  en: "en-US",
  es: "es-ES",
  pt: "pt-BR",
  ar: "ar-MA",
  ja: "ja-JP",
  zh: "zh-CN",
  ru: "ru-RU",
  de: "de-DE",
  it: "it-IT",
  nl: "nl-NL",
  pl: "pl-PL",
  tr: "tr-TR",
};

/**
 * Default representative country code for non-EUR catalogue languages.
 * Used when a visitor's IP country is missing or in the Eurozone while viewing
 * a non-EUR language catalogue (so a Chinese catalogue always shows CNY, Japanese
 * shows JPY, Arabic shows SAR, etc.).
 */
const LANG_DEFAULT_COUNTRY: Partial<Record<PanelLang, string>> = {
  zh: "CN",
  ja: "JP",
  ar: "SA",
  ru: "RU",
  pl: "PL",
  tr: "TR",
  en: "GB",
};

/**
 * Resolves the indicative local currency for a 2-letter ISO country code.
 * Returns null for Eurozone or unknown countries (so EUR stays the clean primary price).
 */
export function resolveLocalCurrency(countryCode: string | null | undefined): LocalCurrencyInfo | null {
  if (!countryCode) return null;
  const cc = countryCode.trim().toUpperCase();
  const currency = COUNTRY_TO_CURRENCY[cc];
  if (!currency) return null;
  const entry = CURRENCY_RATES[currency];
  if (!entry) return null;
  return {
    currency,
    rateFromEur: entry.rate,
    decimals: entry.decimals,
  };
}

/**
 * Resolves the effective currency for catalogue display:
 * 1. Visitor's real non-EUR country currency (e.g. MA -> MAD, AE -> AED, GB -> GBP, CN -> CNY, JP -> JPY, SA -> SAR)
 * 2. Fallback to the catalogue language's default currency (zh -> CNY, ja -> JPY, ar -> SAR, ru -> RUB, pl -> PLN, tr -> TRY, en -> USD)
 * 3. Returns null only for Eurozone languages when visitor is in Eurozone / unknown (EUR primary).
 */
export function resolveCatalogueCurrency(
  countryCode: string | null | undefined,
  lang: PanelLang
): LocalCurrencyInfo | null {
  return resolveLocalCurrency(countryCode) || resolveLocalCurrency(LANG_DEFAULT_COUNTRY[lang] || null);
}

/**
 * Formats an EUR cent amount into an approximate local currency display string (e.g. "≈ $98.09" or "≈ 972 MAD").
 * Returns null if the country uses EUR or is unknown.
 */
export function formatLocalApproxPrice(
  eurCents: number,
  countryCode: string | null | undefined,
  lang: PanelLang
): string | null {
  const info = resolveLocalCurrency(countryCode);
  if (!info) return null;
  return `≈ ${formatWithCurrencyInfo(eurCents, info, lang)}`;
}

/**
 * Formats an EUR cent amount directly in the catalogue's resolved local currency (no "≈ " prefix).
 * Falls back to null when EUR should remain the primary price.
 */
export function formatCatalogueLocalPrice(
  eurCents: number,
  countryCode: string | null | undefined,
  lang: PanelLang
): string | null {
  const info = resolveCatalogueCurrency(countryCode, lang);
  if (!info) return null;
  return formatWithCurrencyInfo(eurCents, info, lang);
}

function formatWithCurrencyInfo(
  eurCents: number,
  info: LocalCurrencyInfo,
  lang: PanelLang
): string {
  const raw = (eurCents / 100) * info.rateFromEur;
  const value = info.decimals === 0 ? Math.round(raw) : Math.round(raw * 100) / 100;
  try {
    return new Intl.NumberFormat(LOCALE_BY_LANG[lang] || "en-US", {
      style: "currency",
      currency: info.currency,
      minimumFractionDigits: info.decimals,
      maximumFractionDigits: info.decimals,
    }).format(value);
  } catch {
    return `${value} ${info.currency}`;
  }
}

export const LOCAL_CURRENCY_NOTE: Record<PanelLang, (currency: string) => string> = {
  fr: (cur) => `Conversion indicative en ${cur} · Paiement en EUR`,
  en: (cur) => `Approx. ${cur} shown · Charged in EUR`,
  es: (cur) => `Aprox. en ${cur} · Cobro en EUR`,
  pt: (cur) => `Aprox. em ${cur} · Cobrança em EUR`,
  ar: (cur) => `السعر التقريبي بعملة ${cur} · الدفع باليورو EUR`,
  ja: (cur) => `${cur} 換算（目安）· 決済は EUR`,
  zh: (cur) => `参考价（${cur}）· 按 EUR 结算`,
  ru: (cur) => `Ориентировочно в ${cur} · Оплата в EUR`,
  de: (cur) => `Ca. in ${cur} · Abrechnung in EUR`,
  it: (cur) => `Circa in ${cur} · Addebito in EUR`,
  nl: (cur) => `Ca. in ${cur} · Betaling in EUR`,
  pl: (cur) => `Ok. w ${cur} · Płatność w EUR`,
  tr: (cur) => `Yaklaşık ${cur} · EUR olarak tahsil edilir`,
};

export const LOCAL_CURRENCY_CHECKOUT_NOTE: Record<PanelLang, (currency: string) => string> = {
  fr: (cur) =>
    `Débit sécurisé en EUR · Votre banque convertit automatiquement en ${cur} au taux du jour, sans frais cachés.`,
  en: (cur) =>
    `Charged securely in EUR · Your bank converts automatically to ${cur} at the daily rate, with no hidden fees.`,
  es: (cur) =>
    `Cobro seguro en EUR · Tu banco convierte automáticamente a ${cur} al cambio del día, sin cargos ocultos.`,
  pt: (cur) =>
    `Cobrança segura em EUR · Seu banco converte automaticamente para ${cur} na taxa do dia, sem taxas ocultas.`,
  ar: (cur) =>
    `الدفع الآمن باليورو EUR · يقوم مصرفك بالتحويل التلقائي إلى ${cur} بسعر اليوم دون رسوم خفية.`,
  ja: (cur) =>
    `安全な EUR 決済 · ご利用の銀行が当日レートで ${cur} に自動換算します（隠れた手数料なし）。`,
  zh: (cur) =>
    `以 EUR 安全扣款 · 您的银行会按当日汇率自动折算为 ${cur}，无隐藏费用。`,
  ru: (cur) =>
    `Безопасное списание в EUR · Ваш банк автоматически конвертирует в ${cur} по курсу дня без скрытых комиссий.`,
  de: (cur) =>
    `Sichere Abrechnung in EUR · Ihre Bank rechnet automatisch zum Tageskurs in ${cur} um, ohne versteckte Gebühren.`,
  it: (cur) =>
    `Addebito sicuro in EUR · La tua banca converte automaticamente in ${cur} al cambio del giorno, senza costi nascosti.`,
  nl: (cur) =>
    `Veilig afgerekend in EUR · Uw bank rekent automatisch om naar ${cur} tegen de dagkoers, zonder verborgen kosten.`,
  pl: (cur) =>
    `Bezpieczna płatność w EUR · Twój bank automatycznie przeliczy kwotę na ${cur} po kursie dnia bez ukrytych opłat.`,
  tr: (cur) =>
    `EUR olarak güvenle tahsil edilir · Bankanız gizli ücret olmadan günlük kurdan otomatik olarak ${cur} para birimine çevirir.`,
};

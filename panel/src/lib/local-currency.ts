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
  USD: { rate: 1.09, decimals: 2 },
  CAD: { rate: 1.49, decimals: 2 },
  GBP: { rate: 0.84, decimals: 2 },
  CHF: { rate: 0.94, decimals: 2 },
  MAD: { rate: 10.8, decimals: 0 }, // Moroccan Dirham
  DZD: { rate: 146, decimals: 0 }, // Algerian Dinar
  TND: { rate: 3.38, decimals: 0 }, // Tunisian Dinar
  EGP: { rate: 53, decimals: 0 }, // Egyptian Pound
  AED: { rate: 4.0, decimals: 0 }, // UAE Dirham
  SAR: { rate: 4.09, decimals: 0 }, // Saudi Riyal
  QAR: { rate: 3.97, decimals: 0 }, // Qatari Riyal
  KWD: { rate: 0.33, decimals: 2 }, // Kuwaiti Dinar
  INR: { rate: 91, decimals: 0 }, // Indian Rupee
  PKR: { rate: 303, decimals: 0 }, // Pakistani Rupee
  BRL: { rate: 6.1, decimals: 2 }, // Brazilian Real
  MXN: { rate: 21.5, decimals: 0 }, // Mexican Peso
  ARS: { rate: 1090, decimals: 0 }, // Argentine Peso
  CLP: { rate: 1040, decimals: 0 }, // Chilean Peso
  COP: { rate: 4650, decimals: 0 }, // Colombian Peso
  PEN: { rate: 4.08, decimals: 2 }, // Peruvian Sol
  TRY: { rate: 37.5, decimals: 0 }, // Turkish Lira
  PLN: { rate: 4.28, decimals: 2 }, // Polish Zloty
  SEK: { rate: 11.4, decimals: 0 }, // Swedish Krona
  NOK: { rate: 11.8, decimals: 0 }, // Norwegian Krone
  DKK: { rate: 7.46, decimals: 0 }, // Danish Krone
  CZK: { rate: 25.2, decimals: 0 }, // Czech Koruna
  RON: { rate: 4.97, decimals: 0 }, // Romanian Leu
  HUF: { rate: 405, decimals: 0 }, // Hungarian Forint
  JPY: { rate: 165, decimals: 0 }, // Japanese Yen
  CNY: { rate: 7.85, decimals: 0 }, // Chinese Yuan
  KRW: { rate: 1510, decimals: 0 }, // South Korean Won
  HKD: { rate: 8.48, decimals: 0 }, // Hong Kong Dollar
  SGD: { rate: 1.46, decimals: 2 }, // Singapore Dollar
  THB: { rate: 37, decimals: 0 }, // Thai Baht
  MYR: { rate: 4.85, decimals: 0 }, // Malaysian Ringgit
  IDR: { rate: 17100, decimals: 0 }, // Indonesian Rupiah
  PHP: { rate: 63, decimals: 0 }, // Philippine Peso
  VND: { rate: 27600, decimals: 0 }, // Vietnamese Dong
  AUD: { rate: 1.66, decimals: 2 }, // Australian Dollar
  NZD: { rate: 1.82, decimals: 2 }, // New Zealand Dollar
  ZAR: { rate: 19.6, decimals: 0 }, // South African Rand
  NGN: { rate: 1740, decimals: 0 }, // Nigerian Naira
  XOF: { rate: 656, decimals: 0 }, // West African CFA franc
  XAF: { rate: 656, decimals: 0 }, // Central African CFA franc
  RUB: { rate: 105, decimals: 0 }, // Russian Ruble
  UAH: { rate: 45, decimals: 0 }, // Ukrainian Hryvnia
  ILS: { rate: 4.02, decimals: 0 }, // Israeli Shekel
};

const COUNTRY_TO_CURRENCY: Record<string, string> = {
  // North America
  US: "USD",
  PR: "USD",
  CA: "CAD",
  MX: "MXN",
  // UK & Switzerland
  GB: "GBP",
  UK: "GBP",
  CH: "CHF",
  LI: "CHF",
  // Maghreb & Middle East
  MA: "MAD",
  DZ: "DZD",
  TN: "TND",
  EG: "EGP",
  AE: "AED",
  SA: "SAR",
  QA: "QAR",
  KW: "KWD",
  IL: "ILS",
  TR: "TRY",
  // South & East Asia
  IN: "INR",
  PK: "PKR",
  JP: "JPY",
  CN: "CNY",
  KR: "KRW",
  HK: "HKD",
  SG: "SGD",
  TH: "THB",
  MY: "MYR",
  ID: "IDR",
  PH: "PHP",
  VN: "VND",
  // Oceania
  AU: "AUD",
  NZ: "NZD",
  // Latin America
  BR: "BRL",
  AR: "ARS",
  CL: "CLP",
  CO: "COP",
  PE: "PEN",
  // Non-Euro Europe
  PL: "PLN",
  SE: "SEK",
  NO: "NOK",
  DK: "DKK",
  CZ: "CZK",
  RO: "RON",
  HU: "HUF",
  RU: "RUB",
  UA: "UAH",
  // Africa
  ZA: "ZAR",
  NG: "NGN",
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
 * Formats an EUR cent amount into an approximate local currency display string (e.g. "~$98.09" or "~972 MAD").
 * Returns null if the country uses EUR or is unknown.
 */
export function formatLocalApproxPrice(
  eurCents: number,
  countryCode: string | null | undefined,
  lang: PanelLang
): string | null {
  const info = resolveLocalCurrency(countryCode);
  if (!info) return null;
  const raw = (eurCents / 100) * info.rateFromEur;
  const value = info.decimals === 0 ? Math.round(raw) : Math.round(raw * 100) / 100;
  try {
    const formatted = new Intl.NumberFormat(LOCALE_BY_LANG[lang] || "en-US", {
      style: "currency",
      currency: info.currency,
      minimumFractionDigits: info.decimals,
      maximumFractionDigits: info.decimals,
    }).format(value);
    return `≈ ${formatted}`;
  } catch {
    return `≈ ${value} ${info.currency}`;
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

import type { PanelLang } from "@/lib/i18n";

export type WheelPrizeKey =
  | "lose"
  | "license_1y"
  | "license_lifetime"
  | "activation_android_windows"
  | "bouquet_1m"
  | "bouquet_3m";

export interface WheelSegment {
  index: number;
  key: WheelPrizeKey;
  isWin: boolean;
  /** Primary slice fill color */
  fill: string;
  /** Accent text color */
  textColor: string;
  /** Short 2-line label rendered directly on the wheel */
  shortLabel: Record<PanelLang, [string, string]>;
  /** Full prize title */
  title: Record<PanelLang, string>;
}

const LOSE_SHORT: Record<PanelLang, [string, string]> = {
  fr: ["Pas de", "chance"],
  en: ["No luck", "today"],
  es: ["Sin", "suerte"],
  pt: ["Sem", "sorte"],
  ar: ["حظ أوفر", "غداً"],
  ja: ["残念", "ハズレ"],
  zh: ["再接", "再厉"],
  ru: ["Не повезло", "сегодня"],
  de: ["Leider", "nichts"],
  it: ["Ritenta", "domani"],
  nl: ["Geen", "geluk"],
  pl: ["Brak", "szczęścia"],
  tr: ["Şanssız", "gün"],
};

const LOSE_TITLE: Record<PanelLang, string> = {
  fr: "Pas de chance aujourd'hui",
  en: "No luck today",
  es: "Sin suerte hoy",
  pt: "Sem sorte hoje",
  ar: "حظ أوفر اليوم",
  ja: "今日はハズレでした",
  zh: "今天手气不佳",
  ru: "Сегодня не повезло",
  de: "Heute leider kein Glück",
  it: "Niente fortuna oggi",
  nl: "Vandaag geen geluk",
  pl: "Brak szczęścia dzisiaj",
  tr: "Bugün şansınız yaver gitmedi",
};

export const VIP_WHEEL_SEGMENTS: ReadonlyArray<WheelSegment> = [
  {
    index: 0,
    key: "license_lifetime",
    isWin: true,
    fill: "#f59e0b",
    textColor: "#140e02",
    shortLabel: {
      fr: ["Licence", "À Vie"],
      en: ["Lifetime", "License"],
      es: ["Licencia", "De por vida"],
      pt: ["Licença", "Vitalícia"],
      ar: ["ترخيص", "مدى الحياة"],
      ja: ["永久", "ライセンス"],
      zh: ["终身", "许可证"],
      ru: ["Пожизн.", "лицензия"],
      de: ["Lebenslange", "Lizenz"],
      it: ["Licenza", "a vita"],
      nl: ["Levenslange", "licentie"],
      pl: ["Licencja", "dożywotnia"],
      tr: ["Ömür boyu", "lisans"],
    },
    title: {
      fr: "Licence ApazPlayer À Vie",
      en: "ApazPlayer Lifetime License",
      es: "Licencia ApazPlayer De por vida",
      pt: "Licença ApazPlayer Vitalícia",
      ar: "ترخيص ApazPlayer مدى الحياة",
      ja: "ApazPlayer 永久ライセンス",
      zh: "ApazPlayer 终身许可证",
      ru: "Пожизненная лицензия ApazPlayer",
      de: "ApazPlayer Lebenslange Lizenz",
      it: "Licenza ApazPlayer a vita",
      nl: "ApazPlayer Levenslange licentie",
      pl: "Dożywotnia licencja ApazPlayer",
      tr: "ApazPlayer Ömür Boyu Lisans",
    },
  },
  {
    index: 1,
    key: "lose",
    isWin: false,
    fill: "#0c1930",
    textColor: "#7e95b5",
    shortLabel: LOSE_SHORT,
    title: LOSE_TITLE,
  },
  {
    index: 2,
    key: "bouquet_3m",
    isWin: true,
    fill: "#ec4899",
    textColor: "#ffffff",
    shortLabel: {
      fr: ["Bouquet", "3 Mois"],
      en: ["TV Pack", "3 Months"],
      es: ["Pack TV", "3 Meses"],
      pt: ["Pacote TV", "3 Meses"],
      ar: ["باقة TV", "3 أشهر"],
      ja: ["TVパック", "3ヶ月無料"],
      zh: ["电视套餐", "免费3个月"],
      ru: ["ТВ-пакет", "3 месяца"],
      de: ["TV-Paket", "3 Monate"],
      it: ["Pack TV", "3 Mesi"],
      nl: ["TV-pakket", "3 Maanden"],
      pl: ["Pakiet TV", "3 miesiące"],
      tr: ["TV Paketi", "3 Ay"],
    },
    title: {
      fr: "Bouquet TV VIP · 3 Mois offerts",
      en: "VIP TV Package · 3 Months Free",
      es: "Paquete TV VIP · 3 Meses gratis",
      pt: "Pacote TV VIP · 3 Meses grátis",
      ar: "باقة TV VIP · 3 أشهر مجانية",
      ja: "VIP TVパック・3ヶ月無料",
      zh: "VIP 电视套餐 · 免费 3 个月",
      ru: "VIP ТВ-пакет · 3 месяца бесплатно",
      de: "VIP-TV-Paket · 3 Monate gratis",
      it: "Pacchetto TV VIP · 3 Mesi gratis",
      nl: "VIP TV-pakket · 3 Maanden gratis",
      pl: "Pakiet TV VIP · 3 miesiące gratis",
      tr: "VIP TV Paketi · 3 Ay Ücretsiz",
    },
  },
  {
    index: 3,
    key: "lose",
    isWin: false,
    fill: "#10203b",
    textColor: "#7e95b5",
    shortLabel: LOSE_SHORT,
    title: LOSE_TITLE,
  },
  {
    index: 4,
    key: "license_1y",
    isWin: true,
    fill: "#10b981",
    textColor: "#021a12",
    shortLabel: {
      fr: ["Licence", "1 An"],
      en: ["1-Year", "License"],
      es: ["Licencia", "1 Año"],
      pt: ["Licença", "1 Ano"],
      ar: ["ترخيص", "سنة واحدة"],
      ja: ["1年間", "ライセンス"],
      zh: ["1年期", "许可证"],
      ru: ["Лицензия", "на 1 год"],
      de: ["1-Jahres-", "Lizenz"],
      it: ["Licenza", "1 Anno"],
      nl: ["1-Jaar", "licentie"],
      pl: ["Licencja", "1 rok"],
      tr: ["1 Yıllık", "lisans"],
    },
    title: {
      fr: "Licence ApazPlayer 1 An",
      en: "ApazPlayer 1-Year License",
      es: "Licencia ApazPlayer 1 Año",
      pt: "Licença ApazPlayer 1 Ano",
      ar: "ترخيص ApazPlayer سنة واحدة",
      ja: "ApazPlayer 1年間ライセンス",
      zh: "ApazPlayer 1 年许可证",
      ru: "Лицензия ApazPlayer на 1 год",
      de: "ApazPlayer 1-Jahres-Lizenz",
      it: "Licenza ApazPlayer 1 Anno",
      nl: "ApazPlayer 1-Jaar licentie",
      pl: "Licencja ApazPlayer na 1 rok",
      tr: "ApazPlayer 1 Yıllık Lisans",
    },
  },
  {
    index: 5,
    key: "lose",
    isWin: false,
    fill: "#0c1930",
    textColor: "#7e95b5",
    shortLabel: LOSE_SHORT,
    title: LOSE_TITLE,
  },
  {
    index: 6,
    key: "bouquet_1m",
    isWin: true,
    fill: "#0ea5e9",
    textColor: "#021224",
    shortLabel: {
      fr: ["Bouquet", "1 Mois"],
      en: ["TV Pack", "1 Month"],
      es: ["Pack TV", "1 Mes"],
      pt: ["Pacote TV", "1 Mês"],
      ar: ["باقة TV", "شهر واحد"],
      ja: ["TVパック", "1ヶ月無料"],
      zh: ["电视套餐", "免费1个月"],
      ru: ["ТВ-пакет", "1 месяц"],
      de: ["TV-Paket", "1 Monat"],
      it: ["Pack TV", "1 Mese"],
      nl: ["TV-pakket", "1 Maand"],
      pl: ["Pakiet TV", "1 miesiąc"],
      tr: ["TV Paketi", "1 Ay"],
    },
    title: {
      fr: "Bouquet TV VIP · 1 Mois offert",
      en: "VIP TV Package · 1 Month Free",
      es: "Paquete TV VIP · 1 Mes gratis",
      pt: "Pacote TV VIP · 1 Mês grátis",
      ar: "باقة TV VIP · شهر مجاني",
      ja: "VIP TVパック・1ヶ月無料",
      zh: "VIP 电视套餐 · 免费 1 个月",
      ru: "VIP ТВ-пакет · 1 месяц бесплатно",
      de: "VIP-TV-Paket · 1 Monat gratis",
      it: "Pacchetto TV VIP · 1 Mese gratis",
      nl: "VIP TV-pakket · 1 Maand gratis",
      pl: "Pakiet TV VIP · 1 miesiąc gratis",
      tr: "VIP TV Paketi · 1 Ay Ücretsiz",
    },
  },
  {
    index: 7,
    key: "lose",
    isWin: false,
    fill: "#10203b",
    textColor: "#7e95b5",
    shortLabel: LOSE_SHORT,
    title: LOSE_TITLE,
  },
  {
    index: 8,
    key: "activation_android_windows",
    isWin: true,
    fill: "#8b5cf6",
    textColor: "#ffffff",
    shortLabel: {
      fr: ["Android /", "Windows"],
      en: ["Android /", "Windows"],
      es: ["Android /", "Windows"],
      pt: ["Android /", "Windows"],
      ar: ["Android /", "Windows"],
      ja: ["Android /", "Windows"],
      zh: ["Android /", "Windows"],
      ru: ["Android /", "Windows"],
      de: ["Android /", "Windows"],
      it: ["Android /", "Windows"],
      nl: ["Android /", "Windows"],
      pl: ["Android /", "Windows"],
      tr: ["Android /", "Windows"],
    },
    title: {
      fr: "Activation Android / Windows (1 An)",
      en: "Android / Windows Activation (1 Year)",
      es: "Activación Android / Windows (1 Año)",
      pt: "Ativação Android / Windows (1 Ano)",
      ar: "تفعيل Android / Windows (سنة واحدة)",
      ja: "Android / Windows アクティベーション (1年)",
      zh: "Android / Windows 激活（1 年）",
      ru: "Активация Android / Windows (1 год)",
      de: "Android- / Windows-Aktivierung (1 Jahr)",
      it: "Attivazione Android / Windows (1 Anno)",
      nl: "Android / Windows activering (1 jaar)",
      pl: "Aktywacja Android / Windows (1 rok)",
      tr: "Android / Windows Aktivasyonu (1 Yıl)",
    },
  },
  {
    index: 9,
    key: "lose",
    isWin: false,
    fill: "#0c1930",
    textColor: "#7e95b5",
    shortLabel: LOSE_SHORT,
    title: LOSE_TITLE,
  },
];

export const VIP_WHEEL_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24 hours (1 spin per day)
export const VIP_WHEEL_PITY_TARGET = 7; // Guaranteed prize on 7th spin if 0 wins so far

export interface WheelSpinResult {
  already_spun: boolean;
  prize_key: WheelPrizeKey;
  segment_index: number;
  prize_label: string;
  voucher_code: string | null;
  auto_activated: boolean;
  ticket_code: string | null;
  created_at: string;
  next_spin_at: string;
  total_spins: number;
  has_ever_won: boolean;
  pity_triggered?: boolean;
}

export function getSegmentIndexForPrize(key: WheelPrizeKey): number {
  const seg = VIP_WHEEL_SEGMENTS.find((s) => s.key === key);
  return seg ? seg.index : 1;
}

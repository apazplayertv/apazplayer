import type { PanelLang } from "./i18n";

export type VipRegion = "europe" | "americas" | "mena" | "africa_asia" | "world";

export type VipPlanId = "sub_1m" | "sub_3m" | "sub_6m" | "sub_12m";

export interface VipPlan {
  id: VipPlanId;
  priceCents: number;
  priceDisplay: string;
  monthlyHint?: string;
  badge?: Record<PanelLang, string>;
  title: Record<PanelLang, string>;
  subtitle: Record<PanelLang, string>;
  cta: Record<PanelLang, string>;
  features: Record<PanelLang, string[]>;
  highlighted?: boolean;
}

export interface ChannelGroup {
  category: Record<PanelLang, string>;
  channels: string[];
}

export interface VipBouquet {
  id: string;
  /** Exact bouquet name on the upstream reseller panel */
  panelName: string;
  flag: string;
  /** ISO 3166-1 alpha-2 lowercase country codes for crisp HD flags & card backdrops */
  flagCodes: string[];
  region: VipRegion;
  defaultLangs: PanelLang[];
  localePrefixes: string[];
  name: Record<PanelLang, string>;
  tagline: Record<PanelLang, string>;
  packagesCount: number;
  vodCount: number;
  highlights: string[];
  channelGroups: ChannelGroup[];
  localVodHighlights: string[];
}

export interface StreamingPlatform {
  name: string;
  badge: string;
  accent: string;
  image: string;
  logo: string;
  logoClass?: string;
}

export const STREAMING_PLATFORMS: StreamingPlatform[] = [
  {
    name: "Netflix",
    badge: "4K Dolby Vision",
    accent: "border-red-500/45 hover:border-red-400/80 text-white",
    image: "/vip/plat-netflix.jpg",
    logo: "/vip/logos/netflix.svg",
    logoClass: "h-6 sm:h-7 drop-shadow-[0_2px_10px_rgba(229,9,20,0.55)]",
  },
  {
    name: "Disney+",
    badge: "4K UHD",
    accent: "border-blue-400/45 hover:border-cyan-300/80 text-white",
    image: "/vip/plat-disney.jpg",
    logo: "/vip/logos/disney.svg",
    logoClass: "h-8 sm:h-9 brightness-0 invert drop-shadow-[0_2px_10px_rgba(56,189,248,0.5)]",
  },
  {
    name: "Prime Video",
    badge: "Films & Séries",
    accent: "border-sky-400/45 hover:border-sky-300/80 text-white",
    image: "/vip/plat-prime.jpg",
    logo: "/vip/logos/prime.svg",
    logoClass: "h-7 sm:h-8 brightness-0 invert drop-shadow-[0_2px_10px_rgba(0,168,225,0.55)]",
  },
  {
    name: "Apple TV+",
    badge: "Originals 4K",
    accent: "border-white/30 hover:border-white/65 text-white",
    image: "/vip/hero-cinema.jpg",
    logo: "/vip/logos/appletv.svg",
    logoClass: "h-7 sm:h-8 brightness-0 invert drop-shadow-[0_2px_10px_rgba(255,255,255,0.35)]",
  },
  {
    name: "HBO Max",
    badge: "4K 3840p",
    accent: "border-purple-400/45 hover:border-purple-300/80 text-white",
    image: "/vip/plat-hbo.jpg",
    logo: "/vip/logos/hbomax.svg",
    logoClass: "h-6 sm:h-7 brightness-125 drop-shadow-[0_2px_10px_rgba(168,85,247,0.55)]",
  },
  {
    name: "Paramount+",
    badge: "Dolby Vision",
    accent: "border-blue-400/45 hover:border-blue-300/80 text-white",
    image: "/vip/universe-family.jpg",
    logo: "/vip/logos/paramount.svg",
    logoClass: "h-7 sm:h-8 brightness-0 invert drop-shadow-[0_2px_10px_rgba(59,130,246,0.55)]",
  },
  {
    name: "Discovery+",
    badge: "Docs & Séries",
    accent: "border-emerald-400/45 hover:border-emerald-300/80 text-white",
    image: "/vip/universe-sports.jpg",
    logo: "/vip/logos/discovery.svg",
    logoClass: "h-6 sm:h-7 brightness-0 invert drop-shadow-[0_2px_10px_rgba(52,211,153,0.45)]",
  },
  {
    name: "Crunchyroll",
    badge: "Anime VOST/VF",
    accent: "border-orange-400/45 hover:border-orange-300/80 text-white",
    image: "/vip/plat-crunchyroll.jpg",
    logo: "/vip/logos/crunchyroll.svg",
    logoClass: "h-6 sm:h-7 drop-shadow-[0_2px_10px_rgba(244,117,33,0.55)]",
  },
  {
    name: "Marvel & Cinema 8K",
    badge: "8K / BluRay",
    accent: "border-[#7dede5]/45 hover:border-[#7dede5]/85 text-white",
    image: "/vip/universe-cinema.jpg",
    logo: "/vip/logos/marvel.svg",
    logoClass: "h-7 sm:h-8 rounded-sm drop-shadow-[0_2px_10px_rgba(237,29,36,0.55)]",
  },
];

export const VIP_PLANS: VipPlan[] = [
  {
    id: "sub_1m",
    priceCents: 1499,
    priceDisplay: "14,99 €",
    monthlyHint: "14,99 €/mois",
    badge: {
      fr: "Découverte",
      en: "Starter",
      es: "Prueba 1 Mes",
      pt: "Descoberta",
      ar: "تجربة شهر",
      ja: "スターター",
      zh: "入门体验",
      ru: "Стартовый",
      de: "Starter",
      it: "Starter",
      nl: "Starter",
      pl: "Na start",
      tr: "Başlangıç",
    },
    title: {
      fr: "Abonnement 1 Mois",
      en: "1-Month Subscription",
      es: "Suscripción 1 Mes",
      pt: "Assinatura 1 Mês",
      ar: "اشتراك شهر واحد",
      ja: "1ヶ月プラン",
      zh: "1 个月订阅",
      ru: "Подписка на 1 месяц",
      de: "1-Monatsabonnement",
      it: "Abbonamento di 1 mese",
      nl: "1-Maandabonnement",
      pl: "Subskrypcja 1 miesiąc",
      tr: "1 Aylık Abonelik",
    },
    subtitle: {
      fr: "Idéal pour découvrir la qualité 4K/8K sur votre appareil sans engagement.",
      en: "Ideal to discover 4K/8K quality on your device with no commitment.",
      es: "Ideal para descubrir la calidad 4K/8K en tu dispositivo sin compromiso.",
      pt: "Ideal para conhecer a qualidade 4K/8K no seu dispositivo sem compromisso.",
      ar: "مثالي لتجربة جودة 4K/8K على جهازك بدون أي التزام.",
      ja: "契約縛りなしで4K/8K画質をお試しいただくのに最適です。",
      zh: "无合约限制，轻松在您的设备上体验 4K/8K 超清画质。",
      ru: "Идеально, чтобы оценить качество 4K/8K на вашем устройстве без обязательств.",
      de: "Ideal, um 4K/8K-Qualität auf deinem Gerät ohne Verpflichtung zu entdecken.",
      it: "Ideale per scoprire la qualità 4K/8K sul tuo dispositivo senza impegno.",
      nl: "Ideaal om 4K/8K-kwaliteit op je apparaat te ontdekken zonder verplichtingen.",
      pl: "Idealna, aby poznać jakość 4K/8K na swoim urządzeniu bez zobowiązań.",
      tr: "Cihazınızda taahhütsüz olarak 4K/8K kalitesini keşfetmek için ideal.",
    },
    cta: {
      fr: "Choisir 1 Mois — 14,99 €",
      en: "Choose 1 Month — €14.99",
      es: "Elegir 1 Mes — 14,99 €",
      pt: "Escolher 1 Mês — 14,99 €",
      ar: "اختر شهر واحد — 14,99 €",
      ja: "1ヶ月プランを選択 — 14.99 €",
      zh: "选择 1 个月 — 14.99 €",
      ru: "Выбрать 1 месяц — 14,99 €",
      de: "Wähle 1 Monat — €14,99",
      it: "Scegli 1 Mese — €14,99",
      nl: "Kies 1 Maand — €14,99",
      pl: "Wybierz 1 miesiąc — 14,99 €",
      tr: "1 Ay Seç — 14,99 €",
    },
    features: {
      fr: [
        "1 mois complet sur votre adresse MAC",
        "Bouquet pays au choix + plateformes VOD 4K/8K",
        "Sans renouvellement automatique",
        "Activation rapide le jour même",
      ],
      en: [
        "Full 1 month activated on your MAC address",
        "Country bouquet of your choice + 4K/8K VOD",
        "No automatic renewal",
        "Fast same-day activation",
      ],
      es: [
        "1 mes completo en tu dirección MAC",
        "Paquete de país a elegir + VOD 4K/8K",
        "Sin renovación automática",
        "Activación rápida el mismo día",
      ],
      pt: [
        "1 mês completo no seu endereço MAC",
        "Pacote do país à escolha + VOD 4K/8K",
        "Sem renovação automática",
        "Ativação rápida no mesmo dia",
      ],
      ar: [
        "شهر كامل مفعّل على عنوان MAC",
        "باقة الدولة التي تختارها + VOD بدقة 4K/8K",
        "بدون تجديد تلقائي",
        "تفعيل سريع في نفس اليوم",
      ],
      ja: [
        "MACアドレスで1ヶ月間フル有効化",
        "お好みの国別パッケージ（4K / 8K）",
        "ライブスポーツ、映画＆最新VOD収録",
        "自動更新なし・契約縛りなし",
        "年中無休の迅速な技術サポート",
      ],
      zh: [
        "MAC 地址完整激活 1 个月",
        "自选国家/地区套餐 + 4K/8K 点播片库",
        "不自动续费，无合约限制",
        "当天快速开通激活",
      ],
      ru: [
        "Полный месяц активации на ваш MAC-адрес",
        "Пакет страны на выбор + VOD 4K/8K",
        "Без автоматического продления",
        "Быстрая активация в тот же день",
      ],
      de: ["Voll 1 Monat aktiviert auf deiner MAC-Adresse", "Länder-Bouquet deiner Wahl + 4K/8K VOD", "Keine automatische Verlängerung", "Schnelle Aktivierung am selben Tag"],
      it: ["Attivato 1 mese intero sul tuo indirizzo MAC", "Bouquet di paesi a tua scelta + 4K/8K VOD", "Nessun rinnovo automatico", "Attivazione veloce nello stesso giorno"],
      nl: ["Volledige 1 maand geactiveerd op je MAC-adres", "Landenset naar keuze + 4K/8K VOD", "Geen automatische verlenging", "Snelle activatie op dezelfde dag"],
      pl: ["Pełny 1 miesiąc aktywowany na adresie MAC", "Wybrany pakiet krajowy + VOD 4K/8K", "Bez automatycznego odnawiania", "Szybka aktywacja tego samego dnia"],
      tr: ["MAC adresinizde tam 1 ay aktif", "Seçtiğiniz ülke paketi + 4K/8K VOD", "Otomatik yenileme yok", "Aynı gün hızlı aktivasyon"],
    },
  },
  {
    id: "sub_3m",
    priceCents: 3499,
    priceDisplay: "34,99 €",
    monthlyHint: "11,66 €/mois",
    badge: {
      fr: "Trimestriel",
      en: "Quarterly",
      es: "Trimestral",
      pt: "Trimestral",
      ar: "ربع سنوي",
      ja: "3ヶ月パック",
      zh: "季度套餐",
      ru: "Квартальный",
      de: "Vierteljährlich",
      it: "Trimestrale",
      nl: "Kwartaal",
      pl: "Kwartalny",
      tr: "3 Aylık",
    },
    title: {
      fr: "Abonnement 3 Mois",
      en: "3-Month Subscription",
      es: "Suscripción 3 Meses",
      pt: "Assinatura 3 Meses",
      ar: "اشتراك 3 أشهر",
      ja: "3ヶ月プラン",
      zh: "3 个月订阅",
      ru: "Подписка на 3 месяца",
      de: "3-Monats-Abonnement",
      it: "Abbonamento di 3 mesi",
      nl: "3-Maanden Abonnement",
      pl: "Subskrypcja 3 miesiące",
      tr: "3 Aylık Abonelik",
    },
    subtitle: {
      fr: "3 mois complets à tarif dégressif, sans renouvellement automatique.",
      en: "3 full months at a discounted rate with no auto-renewal.",
      es: "3 meses completos a precio reducido, sin renovación automática.",
      pt: "3 meses completos com desconto e sem renovação automática.",
      ar: "3 أشهر كاملة بسعر مخفض وبدون تجديد تلقائي.",
      ja: "自動更新なしの割引価格で3ヶ月間フル視聴。",
      zh: "享优惠单价畅看 3 个月，不自动续费。",
      ru: "3 полных месяца по выгодной цене без автопродления.",
      de: "3 volle Monate zu einem ermäßigten Preis ohne automatische Verlängerung.",
      it: "3 mesi interi a un prezzo scontato senza rinnovo automatico.",
      nl: "3 volle maanden tegen een gereduceerd tarief zonder automatische verlenging.",
      pl: "3 pełne miesiące w obniżonej cenie bez automatycznego odnawiania.",
      tr: "Otomatik yenileme olmadan indirimli fiyata tam 3 ay.",
    },
    cta: {
      fr: "Choisir 3 Mois — 34,99 €",
      en: "Choose 3 Months — €34.99",
      es: "Elegir 3 Meses — 34,99 €",
      pt: "Escolher 3 Meses — 34,99 €",
      ar: "اختر 3 أشهر — 34,99 €",
      ja: "3ヶ月プランを選択 — 34.99 €",
      zh: "选择 3 个月 — 34.99 €",
      ru: "Выбрать 3 месяца — 34,99 €",
      de: "Wähle 3 Monate — €34,99",
      it: "Scegli 3 Mesi — €34,99",
      nl: "Kies 3 Maanden — €34,99",
      pl: "Wybierz 3 miesiące — 34,99 €",
      tr: "3 Ay Seç — 34,99 €",
    },
    features: {
      fr: [
        "3 mois complets sur votre adresse MAC",
        "Bouquet pays au choix + plateformes VOD 4K/8K",
        "Technologie Anti-Freeze & serveurs haute stabilité",
        "Support 7j/7 & mises à jour VOD quotidiennes",
      ],
      en: [
        "Full 3 months activated on your MAC address",
        "Country bouquet of your choice + 4K/8K VOD",
        "Anti-Freeze technology & high-stability servers",
        "7/7 support & daily VOD updates",
      ],
      es: [
        "3 meses completos en tu dirección MAC",
        "Paquete de país a elegir + VOD 4K/8K",
        "Tecnología Anti-Freeze y alta estabilidad",
        "Soporte 7/7 y actualizaciones diarias de VOD",
      ],
      pt: [
        "3 meses completos no seu endereço MAC",
        "Pacote do país à escolha + VOD 4K/8K",
        "Tecnologia Anti-Freeze e alta estabilidade",
        "Suporte 7/7 e atualizações diárias de VOD",
      ],
      ar: [
        "3 أشهر كاملة مفعلة على عنوان MAC",
        "باقة الدولة التي تختارها + VOD بدقة 4K/8K",
        "تقنية منع التقطيع وسيرفرات فائقة الثبات",
        "دعم 7/7 وتحديثات يومية للأفلام والمسلسلات",
      ],
      ja: [
        "MACアドレスで3ヶ月間フル有効化",
        "お好みの国別パッケージ（4K / 8K）",
        "ライブスポーツ、映画＆最新VOD収録",
        "自動更新なし・買い切り決済",
        "年中無休の迅速な技術サポート",
      ],
      zh: [
        "MAC 地址完整激活 3 个月",
        "自选国家/地区套餐 + 4K/8K 点播片库",
        "防卡顿技术与高稳定服务器",
        "7 天全天候支持与每日片库更新",
      ],
      ru: [
        "Полные 3 месяца активации на ваш MAC-адрес",
        "Пакет страны на выбор + VOD 4K/8K",
        "Технология Anti-Freeze и стабильные серверы",
        "Поддержка 7/7 и ежедневные обновления VOD",
      ],
      de: [
        "Vollständige 3 Monate aktiviert auf deiner MAC-Adresse",
        "Länder-Bouquet deiner Wahl + 4K/8K VOD",
        "Anti-Freeze-Technologie & hochstabile Server",
        "7/7 Support & tägliche VOD-Updates",
      ],
      it: [
        "Attivazione completa di 3 mesi sul tuo indirizzo MAC",
        "Bouquet di paesi a tua scelta + 4K/8K VOD",
        "Tecnologia Anti-Freeze & server ad alta stabilità",
        "Supporto 7/7 & aggiornamenti VOD giornalieri",
      ],
      nl: [
        "Volledige 3 maanden geactiveerd op je MAC-adres",
        "Landenset naar keuze + 4K/8K VOD",
        "Anti-Freeze-technologie & hoogstabiliteitsservers",
        "7/7 ondersteuning & dagelijkse VOD-updates",
      ],
      pl: [
        "Pełne 3 miesiące aktywowane na adresie MAC",
        "Wybrany pakiet krajowy + VOD 4K/8K",
        "Technologia Anti-Freeze i stabilne serwery",
        "Wsparcie 7/7 i codzienne aktualizacje VOD",
      ],
      tr: [
        "MAC adresinizde tam 3 ay aktif",
        "Seçtiğiniz ülke paketi + 4K/8K VOD",
        "Anti-Freeze teknolojisi ve yüksek kararlılıklı sunucular",
        "7/7 destek ve günlük VOD güncellemeleri",
      ],
    },
  },
  {
    id: "sub_6m",
    priceCents: 5499,
    priceDisplay: "54,99 €",
    monthlyHint: "9,17 €/mois",
    badge: {
      fr: "Flexible",
      en: "Flexible",
      es: "Flexible",
      pt: "Flexível",
      ar: "مرن",
      ja: "フレキシブル",
      zh: "灵活半年",
      ru: "Гибкий",
      de: "Flexibel",
      it: "Flessibile",
      nl: "Flexibel",
      pl: "Elastyczny",
      tr: "Esnek",
    },
    title: {
      fr: "Abonnement 6 Mois",
      en: "6-Month Subscription",
      es: "Suscripción 6 Meses",
      pt: "Assinatura 6 Meses",
      ar: "اشتراك 6 أشهر",
      ja: "6ヶ月プラン",
      zh: "6 个月订阅",
      ru: "Подписка на 6 месяцев",
      de: "6-Monats-Abonnement",
      it: "Abbonamento di 6 mesi",
      nl: "6-Maanden Abonnement",
      pl: "Subskrypcja 6 miesięcy",
      tr: "6 Aylık Abonelik",
    },
    subtitle: {
      fr: "Idéal pour profiter de tous vos contenus pendant 6 mois sans renouvellement auto.",
      en: "Ideal to enjoy all your channels and VOD for 6 months with no auto-renewal.",
      es: "Ideal para disfrutar de todo tu contenido durante 6 meses sin renovación automática.",
      pt: "Ideal para aproveitar todo o conteúdo por 6 meses sem renovação automática.",
      ar: "مثالي للاستمتاع بجميع القنوات والأفلام لمدة 6 أشهر بدون تجديد تلقائي.",
      ja: "自動更新なしで6ヶ月間すべてのチャンネルとVODを楽しめます。",
      zh: "无自动续费，畅享 6 个月全部直播频道与点播内容。",
      ru: "Идеально, чтобы смотреть все каналы и VOD 6 месяцев без автопродления.",
      de: "Ideal, um alle deine Kanäle und VOD für 6 Monate ohne automatische Verlängerung zu genießen.",
      it: "Ideale per goderti tutti i tuoi canali e VOD per 6 mesi senza rinnovo automatico.",
      nl: "Ideaal om al je kanalen en VOD 6 maanden lang te genieten zonder automatische verlenging.",
      pl: "Idealna, aby cieszyć się kanałami i VOD przez 6 miesięcy bez automatycznego odnawiania.",
      tr: "Otomatik yenileme olmadan 6 ay boyunca tüm kanallar ve VOD için ideal.",
    },
    cta: {
      fr: "Choisir 6 Mois — 54,99 €",
      en: "Choose 6 Months — €54.99",
      es: "Elegir 6 Meses — 54,99 €",
      pt: "Escolher 6 Meses — 54,99 €",
      ar: "اختر 6 أشهر — 54,99 €",
      ja: "6ヶ月プランを選択 — 54.99 €",
      zh: "选择 6 个月 — 54.99 €",
      ru: "Выбрать 6 месяцев — 54,99 €",
      de: "Wähle 6 Monate — 54,99 €",
      it: "Scegli 6 Mesi — 54,99 €",
      nl: "Kies 6 Maanden — 54,99 €",
      pl: "Wybierz 6 miesięcy — 54,99 €",
      tr: "6 Ay Seç — 54,99 €",
    },
    features: {
      fr: [
        "6 mois complets sur votre adresse MAC",
        "Bouquet pays au choix + plateformes VOD 4K/8K",
        "Technologie Anti-Freeze & serveurs haute stabilité",
        "Mises à jour quotidiennes films & séries + support 7j/7",
      ],
      en: [
        "Full 6 months activated on your MAC address",
        "Country bouquet of your choice + 4K/8K VOD platforms",
        "Anti-Freeze technology & high-stability servers",
        "Daily movies & series updates + 7/7 support",
      ],
      es: [
        "6 meses completos en tu dirección MAC",
        "Paquete de país a elegir + plataformas VOD 4K/8K",
        "Tecnología Anti-Freeze y servidores de alta estabilidad",
        "Actualizaciones diarias de cine y series + soporte 7/7",
      ],
      pt: [
        "6 meses completos no seu endereço MAC",
        "Pacote do país à escolha + plataformas VOD 4K/8K",
        "Tecnologia Anti-Freeze e servidores de alta estabilidade",
        "Atualizações diárias de filmes e séries + suporte 7/7",
      ],
      ar: [
        "6 أشهر كاملة مفعلة على عنوان MAC",
        "باقة الدولة التي تختارها + منصات VOD بدقة 4K/8K",
        "تقنية منع التقطيع وسيرفرات فائقة الثبات",
        "تحديث يومي للأفلام والمسلسلات + دعم 7/7",
      ],
      ja: [
        "MACアドレスで6ヶ月間フル有効化",
        "お好みの国別パッケージ（4K / 8K）",
        "ライブスポーツ、映画＆最新VOD収録",
        "自動更新なし・買い切り決済",
        "年中無休の優先サポート",
      ],
      zh: [
        "MAC 地址完整激活 6 个月",
        "自选国家/地区套餐 + 4K/8K 点播平台",
        "防卡顿技术与高稳定服务器",
        "电影剧集每日更新 + 7 天全天候支持",
      ],
      ru: [
        "Полные 6 месяцев активации на ваш MAC-адрес",
        "Пакет страны на выбор + платформы VOD 4K/8K",
        "Технология Anti-Freeze и стабильные серверы",
        "Ежедневные обновления фильмов и сериалов + поддержка 7/7",
      ],
      de: [
        "Vollständige 6 Monate aktiviert auf deiner MAC-Adresse",
        "Länder-Bouquet deiner Wahl + 4K/8K VOD-Plattformen",
        "Anti-Freeze-Technologie & hochstabile Server",
        "Tägliche Filme & Serienupdates + 7/7 Support",
      ],
      it: [
        "6 mesi completi attivati sul tuo indirizzo MAC",
        "Bouquet di paesi a tua scelta + piattaforme VOD 4K/8K",
        "Tecnologia Anti-Freeze & server ad alta stabilità",
        "Aggiornamenti quotidiani di film e serie + supporto 7/7",
      ],
      nl: [
        "Volledige 6 maanden geactiveerd op je MAC-adres",
        "Landenset naar keuze + 4K/8K VOD-platforms",
        "Anti-Freeze-technologie & hoogstabiliteitsservers",
        "Dagelijkse films & series updates + 7/7 ondersteuning",
      ],
      pl: [
        "Pełne 6 miesięcy aktywowane na adresie MAC",
        "Wybrany pakiet krajowy + platformy VOD 4K/8K",
        "Technologia Anti-Freeze i stabilne serwery",
        "Codzienne aktualizacje filmów/seriali + wsparcie 7/7",
      ],
      tr: [
        "MAC adresinizde tam 6 ay aktif",
        "Seçtiğiniz ülke paketi + 4K/8K VOD platformları",
        "Anti-Freeze teknolojisi ve yüksek kararlılıklı sunucular",
        "Günlük film/dizi güncellemeleri + 7/7 destek",
      ],
    },
  },
  {
    id: "sub_12m",
    priceCents: 8999,
    priceDisplay: "89,99 €",
    monthlyHint: "7,50 €/mois",
    highlighted: true,
    badge: {
      fr: "Meilleure offre",
      en: "Best Value",
      es: "Mejor oferta",
      pt: "Melhor oferta",
      ar: "أفضل عرض",
      ja: "一番お得",
      zh: "超值推荐",
      ru: "Лучшая цена",
      de: "Bester Wert",
      it: "Miglior Valore",
      nl: "Beste Waarde",
      pl: "Najlepsza oferta",
      tr: "En İyi Değer",
    },
    title: {
      fr: "Abonnement 1 An",
      en: "1-Year Subscription",
      es: "Suscripción 1 Año",
      pt: "Assinatura 1 Ano",
      ar: "اشتراك سنة كاملة",
      ja: "1年プラン",
      zh: "1 年订阅",
      ru: "Подписка на 1 год",
      de: "1-Jahres-Abonnement",
      it: "Abbonamento di 1 anno",
      nl: "1-Jarig Abonnement",
      pl: "Subskrypcja 1 rok",
      tr: "1 Yıllık Abonelik",
    },
    subtitle: {
      fr: "12 mois complets au meilleur tarif avec activation prioritaire sur votre MAC.",
      en: "12 full months at the best rate with priority activation on your MAC.",
      es: "12 meses completos al mejor precio con activación prioritaria en tu MAC.",
      pt: "12 meses completos no melhor preço com ativação prioritária no seu MAC.",
      ar: "12 شهراً كاملاً بأفضل سعر مع تفعيل فوري وأولوية على جهازك.",
      ja: "最安レートで12ヶ月間フル視聴（MAC優先有効化付き）。",
      zh: "全年 12 个月超值单价，享 MAC 优先激活通道。",
      ru: "12 полных месяцев по лучшей цене с приоритетной активацией на ваш MAC.",
      de: "12 volle Monate zum besten Preis mit priorisierter Aktivierung auf deinem MAC.",
      it: "12 mesi interi al miglior prezzo con attivazione prioritaria sul tuo MAC.",
      nl: "12 volle maanden tegen de beste prijs met prioritaire activatie op je MAC.",
      pl: "12 pełnych miesięcy w najlepszej cenie z priorytetową aktywacją na MAC.",
      tr: "MAC adresinizde öncelikli aktivasyonla en iyi fiyata tam 12 ay.",
    },
    cta: {
      fr: "Choisir 1 An — 89,99 €",
      en: "Choose 1 Year — €89.99",
      es: "Elegir 1 Año — 89,99 €",
      pt: "Escolher 1 Ano — 89,99 €",
      ar: "اختر سنة كاملة — 89,99 €",
      ja: "1年プランを選択 — 89.99 €",
      zh: "选择 1 年 — 89.99 €",
      ru: "Выбрать 1 год — 89,99 €",
      de: "Wähle 1 Jahr — 89,99 €",
      it: "Scegli 1 anno — 89,99 €",
      nl: "Kies 1 jaar — 89,99 €",
      pl: "Wybierz 1 rok — 89,99 €",
      tr: "1 Yıl Seç — 89,99 €",
    },
    features: {
      fr: [
        "12 mois complets sur votre adresse MAC",
        "Bouquet pays au choix + plateformes VOD 4K/8K",
        "Sports PPV, Ligue des Champions & événements Live",
        "Support prioritaire 7j/7 & changement de bouquet offert",
      ],
      en: [
        "Full 12 months activated on your MAC address",
        "Country bouquet of your choice + 4K/8K VOD platforms",
        "PPV Sports, Champions League & Live events",
        "Priority 7/7 support & free bouquet switch",
      ],
      es: [
        "12 meses completos en tu dirección MAC",
        "Paquete de país a elegir + plataformas VOD 4K/8K",
        "Deportes PPV, Champions League y eventos en vivo",
        "Soporte prioritario 7/7 y cambio de paquete incluido",
      ],
      pt: [
        "12 meses completos no seu endereço MAC",
        "Pacote do país à escolha + plataformas VOD 4K/8K",
        "Esportes PPV, Champions League e eventos ao vivo",
        "Suporte prioritário 7/7 e troca de pacote incluída",
      ],
      ar: [
        "12 شهراً كاملاً مفعلة على عنوان MAC",
        "باقة الدولة التي تختارها + منصات VOD بدقة 4K/8K",
        "الرياضة المباشرة ودوري الأبطال والأحداث العالمية",
        "دعم فني بأولوية 7/7 وتغيير الباقة مجاناً",
      ],
      ja: [
        "MACアドレスで12ヶ月間フル有効化（最安プラン）",
        "お好みの国別パッケージ（4K / 8K）",
        "ライブスポーツ、映画＆最新VOD収録",
        "無料パッケージ変更＆機種変更サポート",
        "自動更新なし・優先サポート",
      ],
      zh: [
        "MAC 地址完整激活 12 个月",
        "自选国家/地区套餐 + 4K/8K 点播平台",
        "体育 PPV、欧冠及全球赛事直播",
        "7 天优先客服支持 + 免费更换套餐",
      ],
      ru: [
        "Полные 12 месяцев активации на ваш MAC-адрес",
        "Пакет страны на выбор + платформы VOD 4K/8K",
        "Спорт PPV, Лига чемпионов и прямые трансляции",
        "Приоритетная поддержка 7/7 и бесплатная смена пакета",
      ],
      de: [
        "Vollständige 12 Monate aktiviert auf deiner MAC-Adresse",
        "Länder-Bouquet deiner Wahl + 4K/8K VOD-Plattformen",
        "PPV-Sport, Champions League & Live-Events",
        "Priorität 7/7 Support & kostenloser Bouquet-Wechsel",
      ],
      it: [
        "12 mesi completi attivati sul tuo indirizzo MAC",
        "Bouquet di paesi a tua scelta + piattaforme VOD 4K/8K",
        "PPV Sport, Champions League & eventi dal vivo",
        "Supporto prioritario 7/7 & cambio bouquet gratuito",
      ],
      nl: [
        "Volledige 12 maanden geactiveerd op je MAC-adres",
        "Landenset naar keuze + 4K/8K VOD-platforms",
        "PPV Sport, Champions League & live evenementen",
        "Prioriteit 7/7 ondersteuning & gratis bouquetwisseling",
      ],
      pl: [
        "Pełne 12 miesięcy aktywowane na adresie MAC",
        "Wybrany pakiet krajowy + platformy VOD 4K/8K",
        "Sport PPV, Liga Mistrzów i wydarzenia na żywo",
        "Priorytetowe wsparcie 7/7 i darmowa zmiana pakietu",
      ],
      tr: [
        "MAC adresinizde tam 12 ay aktif",
        "Seçtiğiniz ülke paketi + 4K/8K VOD platformları",
        "PPV Spor, Şampiyonlar Ligi ve canlı etkinlikler",
        "Öncelikli 7/7 destek ve ücretsiz paket değişikliği",
      ],
    },
  },
];

const CAT_GENERAL: Record<PanelLang, string> = {
  fr: "Généralistes & Divertissement",
  en: "General & Entertainment",
  es: "Generales y Entretenimiento",
  pt: "Gerais e Entretenimento",
  ar: "قنوات عامة وترفيهية",
  ja: "総合・エンターテインメント",
  zh: "综合与娱乐",
  ru: "Общие и развлекательные",
  de: "Allgemein & Unterhaltung",
  it: "Generale & Intrattenimento",
  nl: "Algemeen & Entertainment",
  pl: "Ogólne i rozrywka",
  tr: "Genel ve Eğlence",
};

const CAT_SPORTS: Record<PanelLang, string> = {
  fr: "Sports & PPV",
  en: "Sports & PPV",
  es: "Deportes y PPV",
  pt: "Esportes e PPV",
  ar: "الرياضة والبطولات",
  ja: "スポーツ・PPV",
  zh: "体育与 PPV",
  ru: "Спорт и PPV",
  de: "Sport & PPV",
  it: "Sport e PPV",
  nl: "Sport & PPV",
  pl: "Sport i PPV",
  tr: "Spor ve PPV",
};

const CAT_CINEMA: Record<PanelLang, string> = {
  fr: "Cinéma, Séries & Plateformes",
  en: "Cinema, Series & Platforms",
  es: "Cine, Series y Plataformas",
  pt: "Cinema, Séries e Plataformas",
  ar: "الأفلام والمسلسلات والمنصات",
  ja: "映画・シリーズ・VOD",
  zh: "电影、剧集与点播平台",
  ru: "Кино, сериалы и платформы",
  de: "Kino, Serien & Plattformen",
  it: "Cinema, Serie & Piattaforme",
  nl: "Cinema, Series & Platforms",
  pl: "Kino, seriale i platformy",
  tr: "Sinema, Diziler ve Platformlar",
};

const CAT_NEWS_KIDS: Record<PanelLang, string> = {
  fr: "Infos, Docs & Jeunesse",
  en: "News, Docs & Kids",
  es: "Noticias, Docs e Infantil",
  pt: "Notícias, Docs e Infantil",
  ar: "الأخبار والوثائقيات والأطفال",
  ja: "ニュース・ドキュメンタリー・キッズ",
  zh: "新闻、纪录片与少儿",
  ru: "Новости, документалистика и дети",
  de: "Nachrichten, Dokus & Kinder",
  it: "Notizie, Documentari & Bambini",
  nl: "Nieuws, Documentaires & Kinderen",
  pl: "Wiadomości, dokumenty i dla dzieci",
  tr: "Haber, Belgesel ve Çocuk",
};

export const VIP_BOUQUETS: VipBouquet[] = [
  {
    id: "france",
    panelName: "français",
    flag: "🇫🇷",
    flagCodes: ["fr", "be", "ch"],
    region: "europe",
    defaultLangs: ["fr"],
    localePrefixes: ["fr-fr", "fr-be", "fr-ch", "fr-lu", "fr"],
    name: {
      fr: "France, Belgique & Suisse",
      en: "France, Belgium & Switzerland",
      es: "Francia, Bélgica y Suiza",
      pt: "França, Bélgica e Suíça",
      ar: "فرنسا وبلجيكا وسويسرا",
      ja: "フランス・ベルギー・スイス",
      zh: "法国、比利时与瑞士",
      ru: "Франция, Бельгия и Швейцария",
      de: "Frankreich, Belgien & Schweiz",
      it: "Francia, Belgio e Svizzera",
      nl: "Frankrijk, België & Zwitserland",
      pl: "Francja, Belgia i Szwajcaria",
      tr: "Fransa, Belçika ve İsviçre",
    },
    tagline: {
      fr: "Le bouquet francophone complet : TNT, Canal+, beIN, DAZN, ciné & VOD 4K HDR.",
      en: "Complete French-speaking lineup: TNT, Canal+, beIN, DAZN, cinema & 4K HDR VOD.",
      es: "Paquete francófono completo: TNT, Canal+, beIN, DAZN, cine y VOD 4K HDR.",
      pt: "Pacote francófono completo: TNT, Canal+, beIN, DAZN, cinema e VOD 4K HDR.",
      ar: "الباقة الفرنسية الكاملة: القنوات الوطنية، Canal+، beIN، DAZN وأفلام 4K.",
      ja: "フランス語圏フル構成：TNT、Canal+、beIN、DAZN、映画＆4K HDR VOD。",
      zh: "完整法语区频道：TNT、Canal+、beIN、DAZN、电影及 4K HDR 点播。",
      ru: "Полный франкоязычный пакет: TNT, Canal+, beIN, DAZN, кино и 4K HDR VOD.",
      de: "Komplettes französischsprachiges Angebot: TNT, Canal+, beIN, DAZN, Kino & 4K HDR VOD.",
      it: "Offerta completa in lingua francese: TNT, Canal+, beIN, DAZN, cinema & 4K HDR VOD.",
      nl: "Compleet Franstalig aanbod: TNT, Canal+, beIN, DAZN, cinema & 4K HDR VOD.",
      pl: "Kompletna oferta francuskojęzyczna: TNT, Canal+, beIN, DAZN, kino i VOD 4K HDR.",
      tr: "Eksiksiz Fransızca paket: TNT, Canal+, beIN, DAZN, sinema ve 4K HDR VOD.",
    },
    packagesCount: 18,
    vodCount: 28,
    highlights: ["TF1 4K", "Canal+ Sport & Foot", "beIN Sports", "DAZN / RMC", "Netflix & Disney+ 4K"],
    channelGroups: [
      {
        category: CAT_GENERAL,
        channels: ["TF1 4K", "France 2", "France 3", "France 5", "M6", "Arte", "TMC", "W9", "TFX", "RTL9", "Paris Première", "RTBF La Une", "RTL-TVI", "RTS 1 & 2"],
      },
      {
        category: CAT_SPORTS,
        channels: ["Canal+ Foot", "Canal+ Sport 360", "beIN Sports 1-3 & Max", "DAZN Ligue 1", "RMC Sport 1-2", "Eurosport 1-2", "L'Équipe", "UEFA Champions League PPV", "Tennis 4K"],
      },
      {
        category: CAT_CINEMA,
        channels: ["Canal+", "Canal+ Cinéma(s)", "Canal+ Grand Écran", "Canal+ Box Office", "OCS", "Ciné+ Frisson / Premier", "Paramount Channel", "Warner TV", "Ciné 24/7 Multi-Audio"],
      },
      {
        category: CAT_NEWS_KIDS,
        channels: ["BFM TV", "CNews", "LCI", "France Info", "National Geographic", "Planète+", "Discovery", "Gulli", "Disney Channel", "Canal J", "Télétoon+"],
      },
    ],
    localVodHighlights: ["France 4K HDR Dolby", "Films & Séries VF/VOSTFR", "Québec France", "Belgique FR", "France Sports VOD"],
  },
  {
    id: "uk",
    panelName: "anglais",
    flag: "🇬🇧",
    flagCodes: ["gb", "ie"],
    region: "europe",
    defaultLangs: ["en"],
    localePrefixes: ["en-gb", "en-ie"],
    name: {
      fr: "Royaume-Uni (UK Ultimate)",
      en: "United Kingdom (UK Ultimate)",
      es: "Reino Unido (UK Ultimate)",
      pt: "Reino Unido (UK Ultimate)",
      ar: "المملكة المتحدة (UK)",
      ja: "イギリス (UK アルティメット)",
      zh: "英国（UK 至尊版）",
      ru: "Великобритания (UK Ultimate)",
      de: "Vereinigtes Königreich (UK Ultimate)",
      it: "Regno Unito (UK Ultimate)",
      nl: "Verenigd Koninkrijk (UK Ultimate)",
      pl: "Wielka Brytania (UK Ultimate)",
      tr: "Birleşik Krallık (UK Ultimate)",
    },
    tagline: {
      fr: "Sky Sports, TNT Sports, BBC, ITV, Sky Cinema + chaînes US, Canada & Australie incluses.",
      en: "Sky Sports, TNT Sports, BBC, ITV, Sky Cinema + US, Canada & Australia included.",
      es: "Sky Sports, TNT Sports, BBC, ITV, Sky Cinema + EE.UU., Canadá y Australia.",
      pt: "Sky Sports, TNT Sports, BBC, ITV, Sky Cinema + EUA, Canadá e Austrália.",
      ar: "Sky Sports و TNT Sports و BBC و ITV و Sky Cinema مع قنوات أمريكا وكندا.",
      ja: "Sky Sports、TNT Sports、BBC、ITV、Sky Cinema + 米国・カナダ・豪州込み。",
      zh: "含 Sky Sports、TNT Sports、BBC、ITV、Sky Cinema 及美加澳频道。",
      ru: "Sky Sports, TNT Sports, BBC, ITV, Sky Cinema + каналы США, Канады и Австралии.",
      de: "Sky Sports, TNT Sports, BBC, ITV, Sky Cinema + USA, Kanada & Australien enthalten.",
      it: "Sky Sports, TNT Sports, BBC, ITV, Sky Cinema + USA, Canada e Australia inclusi.",
      nl: "Sky Sports, TNT Sports, BBC, ITV, Sky Cinema + VS, Canada & Australië inbegrepen.",
      pl: "Sky Sports, TNT Sports, BBC, ITV, Sky Cinema + USA, Kanada i Australia.",
      tr: "Sky Sports, TNT Sports, BBC, ITV, Sky Cinema + ABD, Kanada ve Avustralya dahil.",
    },
    packagesCount: 6,
    vodCount: 31,
    highlights: ["Sky Sports UHD", "TNT Sports", "BBC & ITV", "Sky Cinema", "English & 4K VOD"],
    channelGroups: [
      {
        category: CAT_GENERAL,
        channels: ["BBC One", "BBC Two", "ITV 1-4", "Channel 4", "Channel 5", "Sky Showcase", "Sky Atlantic", "Sky Max", "Dave", "Gold", "E4"],
      },
      {
        category: CAT_SPORTS,
        channels: ["Sky Sports Main Event", "Sky Sports Premier League", "Sky Sports F1", "Sky Sports Football", "TNT Sports 1-4", "Eurosport 1-2 UK", "Racing TV", "Tennis PPV"],
      },
      {
        category: CAT_CINEMA,
        channels: ["Sky Cinema Premiere", "Sky Cinema Action", "Sky Cinema Hits", "Film4", "HBO", "Showtime", "Peacock", "Paramount+"],
      },
      {
        category: CAT_NEWS_KIDS,
        channels: ["Sky News", "BBC News", "Discovery UK", "National Geographic", "History", "CBeebies", "CBBC", "Cartoon Network", "Nickelodeon"],
      },
    ],
    localVodHighlights: ["English 4K/8K Movies", "Sky Originals", "Showtime & Peacock", "Viaplay & Joyn", "Top Bluray Multi-Subs"],
  },
  {
    id: "canada",
    panelName: "Canada",
    flag: "🇨🇦",
    flagCodes: ["ca"],
    region: "americas",
    defaultLangs: ["fr", "en"],
    localePrefixes: ["fr-ca", "en-ca"],
    name: {
      fr: "Canada (Québec FR & EN)",
      en: "Canada (English & Québec FR)",
      es: "Canadá (Inglés y Francés)",
      pt: "Canadá (Inglês e Francês)",
      ar: "كندا (فرنسي وإنجليزي)",
      ja: "カナダ（英語＆ケベック仏語）",
      zh: "加拿大（英语与魁北克法语）",
      ru: "Канада (англ. и Квебек фр.)",
      de: "Kanada (Englisch & Québec FR)",
      it: "Canada (Inglese & Québec FR)",
      nl: "Canada (Engels & Québec FR)",
      pl: "Kanada (angielski i Québec FR)",
      tr: "Kanada (İngilizce ve Québec FR)",
    },
    tagline: {
      fr: "Le meilleur du Canada bilingue : TVA, RDS, TSN, Sportsnet, Radio-Canada + USA & France.",
      en: "Best of bilingual Canada: TSN, Sportsnet, CTV, CBC, TVA, RDS + USA & France.",
      es: "Lo mejor de Canadá bilingüe: TSN, Sportsnet, CTV, TVA, RDS + EE.UU. y Francia.",
      pt: "O melhor do Canadá bilíngue: TSN, Sportsnet, CTV, TVA, RDS + EUA e França.",
      ar: "أفضل قنوات كندا بالفرنسية والإنجليزية: TVA و RDS و TSN و Sportsnet مع أمريكا وفرنسا.",
      ja: "カナダ2言語ベスト：TSN、Sportsnet、CTV、CBC、TVA、RDS + 米国・フランス。",
      zh: "加拿大双语精选：TSN、Sportsnet、CTV、CBC、TVA、RDS 及美法频道。",
      ru: "Лучшее из двуязычной Канады: TSN, Sportsnet, CTV, CBC, TVA, RDS + США и Франция.",
      de: "Das Beste aus dem zweisprachigen Kanada: TSN, Sportsnet, CTV, CBC, TVA, RDS + USA & Frankreich.",
      it: "Il meglio del Canada bilingue: TSN, Sportsnet, CTV, CBC, TVA, RDS + USA e Francia.",
      nl: "Het beste van tweetalig Canada: TSN, Sportsnet, CTV, CBC, TVA, RDS + VS en Frankrijk.",
      pl: "Najlepsze z dwujęzycznej Kanady: TSN, Sportsnet, CTV, CBC, TVA, RDS + USA i Francja.",
      tr: "İki dilli Kanada seçkisi: TSN, Sportsnet, CTV, CBC, TVA, RDS + ABD ve Fransa.",
    },
    packagesCount: 15,
    vodCount: 29,
    highlights: ["TVA & TVA Sports", "RDS & TSN 1-5", "Sportsnet NHL", "Radio-Canada & CTV", "VOD Québec & EN"],
    channelGroups: [
      {
        category: CAT_GENERAL,
        channels: ["TVA", "Radio-Canada", "Noovo", "Télé-Québec", "CTV", "CBC", "Global TV", "Citytv", "AddikTV", "Séries Plus", "TF1", "M6"],
      },
      {
        category: CAT_SPORTS,
        channels: ["RDS", "RDS2", "TVA Sports 1-2", "TSN 1-5", "Sportsnet East/West/One", "NHL Network", "NBA TV Canada", "DAZN", "UEFA Champions League"],
      },
      {
        category: CAT_CINEMA,
        channels: ["Super Écran", "Crave 1-4", "HBO Canada", "Starz Canada", "Cinépop", "Box Office 24/7", "Prime Video", "Hulu"],
      },
      {
        category: CAT_NEWS_KIDS,
        channels: ["LCN", "RDI", "CBC News", "CP24", "CTV News", "Canal D", "Historia", "Télétoon", "YTV", "Treehouse", "Nickelodeon"],
      },
    ],
    localVodHighlights: ["Québec France VOD", "France 4K HDR", "English 4K/8K", "Showtime & Peacock", "Nickelodeon"],
  },
  {
    id: "usa",
    panelName: "USA",
    flag: "🇺🇸",
    flagCodes: ["us"],
    region: "americas",
    defaultLangs: ["en"],
    localePrefixes: ["en-us", "en"],
    name: {
      fr: "États-Unis (USA Ultimate)",
      en: "United States (USA Ultimate)",
      es: "Estados Unidos (USA Ultimate)",
      pt: "Estados Unidos (USA Ultimate)",
      ar: "الولايات المتحدة (USA)",
      ja: "アメリカ (USA アルティメット)",
      zh: "美国（USA 至尊版）",
      ru: "США (USA Ultimate)",
      de: "Vereinigte Staaten (USA Ultimate)",
      it: "Stati Uniti (USA Ultimate)",
      nl: "Verenigde Staten (USA Ultimate)",
      pl: "Stany Zjednoczone (USA Ultimate)",
      tr: "Amerika Birleşik Devletleri (USA Ultimate)",
    },
    tagline: {
      fr: "Toutes les grandes chaînes US : ESPN, NFL, NBA, HBO, FOX, NBC, CBS, ABC + Canada & UK.",
      en: "All major US networks: ESPN, NFL, NBA, HBO, FOX, NBC, CBS, ABC + Canada & UK.",
      es: "Todas las cadenas de EE.UU.: ESPN, NFL, NBA, HBO, FOX, NBC, CBS, ABC + Latino.",
      pt: "Todas as redes dos EUA: ESPN, NFL, NBA, HBO, FOX, NBC, CBS, ABC + Canadá e UK.",
      ar: "جميع القنوات الأمريكية الكبرى: ESPN و NFL و NBA و HBO و FOX و NBC و CBS.",
      ja: "米国主要局すべて：ESPN、NFL、NBA、HBO、FOX、NBC、CBS、ABC + カナダ・英国。",
      zh: "美国主流大台全覆盖：ESPN、NFL、NBA、HBO、FOX、NBC、CBS、ABC 及加英频道。",
      ru: "Все главные сети США: ESPN, NFL, NBA, HBO, FOX, NBC, CBS, ABC + Канада и UK.",
      de: "Alle großen US-Netzwerke: ESPN, NFL, NBA, HBO, FOX, NBC, CBS, ABC + Kanada & UK.",
      it: "Tutti i principali network statunitensi: ESPN, NFL, NBA, HBO, FOX, NBC, CBS, ABC + Canada e Regno Unito.",
      nl: "Alle grote Amerikaanse netwerken: ESPN, NFL, NBA, HBO, FOX, NBC, CBS, ABC + Canada & VK.",
      pl: "Główne sieci USA: ESPN, NFL, NBA, HBO, FOX, NBC, CBS, ABC + Kanada i UK.",
      tr: "Başlıca ABD ağları: ESPN, NFL, NBA, HBO, FOX, NBC, CBS, ABC + Kanada ve İngiltere.",
    },
    packagesCount: 16,
    vodCount: 28,
    highlights: ["ESPN & Fox Sports", "NFL / NBA / MLB / NHL", "HBO & Showtime", "NBC / CBS / ABC / FOX", "4K US VOD"],
    channelGroups: [
      {
        category: CAT_GENERAL,
        channels: ["NBC", "CBS", "ABC", "FOX", "The CW", "USA Network", "TNT", "TBS", "FX", "AMC", "Bravo", "Comedy Central"],
      },
      {
        category: CAT_SPORTS,
        channels: ["ESPN", "ESPN2", "Fox Sports 1 & 2", "NFL Network", "NFL RedZone", "NBA TV", "MLB Network", "NHL Network", "CBS Sports", "beIN Sports USA"],
      },
      {
        category: CAT_CINEMA,
        channels: ["HBO", "HBO2", "Showtime", "Starz", "Cinemax", "Epix / MGM+", "Paramount Network", "Box Office", "Hulu & Prime 24/7"],
      },
      {
        category: CAT_NEWS_KIDS,
        channels: ["CNN", "Fox News", "MSNBC", "CNBC", "Bloomberg", "Discovery", "History", "Nat Geo", "Disney Channel", "Cartoon Network", "Nickelodeon"],
      },
    ],
    localVodHighlights: ["English 4K/8K Movies", "Showtime & Peacock", "Latino España", "Soccer VOD", "Nickelodeon"],
  },
  {
    id: "maghreb",
    panelName: "Maghreb",
    flag: "🇲🇦",
    flagCodes: ["ma", "tn", "dz"],
    region: "mena",
    defaultLangs: ["ar", "fr"],
    localePrefixes: ["ar-ma", "ar-tn", "ar-dz", "ar-ly"],
    name: {
      fr: "Maghreb (Maroc, Tunisie, Algérie)",
      en: "Maghreb (Morocco, Tunisia, Algeria)",
      es: "Magreb (Marruecos, Túnez, Argelia)",
      pt: "Magrebe (Marrocos, Tunísia, Argélia)",
      ar: "المغرب العربي (المغرب، تونس، الجزائر)",
      ja: "マグレブ（モロッコ・チュニジア・アルジェリア）",
      zh: "马格里布（摩洛哥、突尼斯、阿尔及利亚）",
      ru: "Магриб (Марокко, Тунис, Алжир)",
      de: "Maghreb (Marokko, Tunesien, Algerien)",
      it: "Maghreb (Marocco, Tunisia, Algeria)",
      nl: "Maghreb (Marokko, Tunesië, Algerije)",
      pl: "Maghreb (Maroko, Tunezja, Algieria)",
      tr: "Mağrip (Fas, Tunus, Cezayir)",
    },
    tagline: {
      fr: "2M, Al Aoula, Watania, El Hiwar, ENTV, beIN Sports 8K/4K, MBC, Shahid + chaînes France.",
      en: "2M, Al Aoula, Watania, El Hiwar, ENTV, beIN Sports 8K/4K, MBC, Shahid + France.",
      es: "2M, Al Aoula, Watania, El Hiwar, ENTV, beIN Sports 8K/4K, MBC, Shahid + Francia.",
      pt: "2M, Al Aoula, Watania, El Hiwar, ENTV, beIN Sports 8K/4K, MBC, Shahid + França.",
      ar: "القنوات المغربية والتونسية والجزائرية، beIN Sports 8K، MBC، شاهد وقنوات فرنسا.",
      ja: "2M、Al Aoula、Watania、beIN Sports 8K/4K、MBC、Shahid + フランス。",
      zh: "含 2M、Al Aoula、Watania、El Hiwar、beIN Sports 8K/4K、MBC、Shahid 及法国频道。",
      ru: "2M, Al Aoula, Watania, El Hiwar, ENTV, beIN Sports 8K/4K, MBC, Shahid + Франция.",
      de: "2M, Al Aoula, Watania, El Hiwar, ENTV, beIN Sports 8K/4K, MBC, Shahid + Frankreich.",
      it: "2M, Al Aoula, Watania, El Hiwar, ENTV, beIN Sports 8K/4K, MBC, Shahid + Francia.",
      nl: "2M, Al Aoula, Watania, El Hiwar, ENTV, beIN Sports 8K/4K, MBC, Shahid + Frankrijk.",
      pl: "2M, Al Aoula, Watania, El Hiwar, ENTV, beIN Sports 8K/4K, MBC, Shahid + Francja.",
      tr: "2M, Al Aoula, Watania, El Hiwar, ENTV, beIN Sports 8K/4K, MBC, Shahid + Fransa.",
    },
    packagesCount: 27,
    vodCount: 52,
    highlights: ["2M & Al Aoula", "El Hiwar & Watania", "beIN Sports 8K/4K", "MBC & Shahid VIP", "Chaînes France incluses"],
    channelGroups: [
      {
        category: CAT_GENERAL,
        channels: ["2M Maroc", "Al Aoula", "Medi1 TV", "Tamazight", "El Hiwar Ettounsi", "Watania 1 & 2", "Nessma", "Attessia", "ENTV Algérie", "Echorouk TV", "Ennahar TV", "MBC 1-5", "TF1 & M6"],
      },
      {
        category: CAT_SPORTS,
        channels: ["beIN Sports 8K & 4K", "beIN Sports Full 1-9", "Arryadia Maroc", "El Heddaf TV", "UEFA Champions League", "Football PPV", "Canal+ Foot"],
      },
      {
        category: CAT_CINEMA,
        channels: ["Shahid VIP", "Shahid Cinema", "OSN Platinum", "Rotana Cinema & Drama", "beIN Movies 4K", "MBC 2 & Max", "MBC Action", "Netflix 24/7"],
      },
      {
        category: CAT_NEWS_KIDS,
        channels: ["Al Jazeera", "Al Arabiya", "France 24 Arabe", "Quran HD", "Assadissa", "Spacetoon", "MBC3", "Nat Geo Abu Dhabi", "Documentary"],
      },
    ],
    localVodHighlights: ["Séries & Films Marocains", "Séries & Films Tunisiens", "Séries & Films Algériens", "Ramadan Maghreb", "Shahid Originals & France 4K"],
  },
  {
    id: "middle_east",
    panelName: "Moyen-Orient / Arabe",
    flag: "🇸🇦",
    flagCodes: ["sa", "ae", "eg", "lb"],
    region: "mena",
    defaultLangs: ["ar"],
    localePrefixes: ["ar-sa", "ar-ae", "ar-eg", "ar-qa", "ar-kw", "ar-lb", "ar-jo", "ar"],
    name: {
      fr: "Moyen-Orient & Monde Arabe",
      en: "Middle East & Arabic",
      es: "Oriente Medio y Árabe",
      pt: "Oriente Médio e Árabe",
      ar: "الشرق الأوسط والعالم العربي",
      ja: "中東・アラブ圏",
      zh: "中东与阿拉伯地区",
      ru: "Ближний Восток и арабские страны",
      de: "Nahost & Arabisch",
      it: "Medio Oriente & Arabo",
      nl: "Midden-Oosten & Arabisch",
      pl: "Bliski Wschód i kraje arabskie",
      tr: "Orta Doğu ve Arapça",
    },
    tagline: {
      fr: "MBC, Shahid VIP, OSN, beIN Sports 8K, SSC/Thmanyah, AD Sports 4K + Golfe, Égypte & Levant.",
      en: "MBC, Shahid VIP, OSN, beIN Sports 8K, SSC/Thmanyah, AD Sports 4K + Gulf, Egypt & Levant.",
      es: "MBC, Shahid VIP, OSN, beIN Sports 8K, AD Sports 4K + Golfo, Egipto y Levante.",
      pt: "MBC, Shahid VIP, OSN, beIN Sports 8K, AD Sports 4K + Golfo, Egito e Levante.",
      ar: "MBC، شاهد VIP، OSN، beIN Sports 8K، ثمانية، أبوظبي الرياضية، قنوات الخليج ومصر والشام.",
      ja: "MBC、Shahid VIP、OSN、beIN Sports 8K、SSC、AD Sports 4K + 湾岸・エジプト。",
      zh: "MBC、Shahid VIP、OSN、beIN Sports 8K、AD Sports 4K 及海湾、埃及与黎凡特频道。",
      ru: "MBC, Shahid VIP, OSN, beIN Sports 8K, SSC, AD Sports 4K + страны Залива, Египет и Левант.",
      de: "MBC, Shahid VIP, OSN, beIN Sports 8K, SSC/Thmanyah, AD Sports 4K + Golf, Ägypten & Levante.",
      it: "MBC, Shahid VIP, OSN, beIN Sports 8K, SSC/Thmanyah, AD Sports 4K + Golf, Egitto & Levante.",
      nl: "MBC, Shahid VIP, OSN, beIN Sports 8K, SSC/Thmanyah, AD Sports 4K + Golf, Egypte & Levante.",
      pl: "MBC, Shahid VIP, OSN, beIN Sports 8K, SSC/Thmanyah, AD Sports 4K + Zatoka, Egipt i Lewant.",
      tr: "MBC, Shahid VIP, OSN, beIN Sports 8K, SSC/Thmanyah, AD Sports 4K + Körfez, Mısır ve Levant.",
    },
    packagesCount: 42,
    vodCount: 47,
    highlights: ["beIN Sports 8K/4K", "Shahid VIP & OSN", "MBC & Rotana", "AD Sports & TOD PPV", "Égypte, Golfe & Levant"],
    channelGroups: [
      {
        category: CAT_GENERAL,
        channels: ["MBC 1-5", "MBC Drama", "Dubai TV", "Abu Dhabi TV", "Saudi TV", "ON E", "DMC", "CBC Egypt", "LBCI", "MTV Lebanon", "Roya TV", "Al Sumaria"],
      },
      {
        category: CAT_SPORTS,
        channels: ["beIN Sports 8K/4K/Full", "TOD Sport PPV", "StarzPlay / AD Sports 4K", "DAZN MENA PPV", "Shahid PPV", "UEFA Champions League"],
      },
      {
        category: CAT_CINEMA,
        channels: ["Shahid VIP", "Shahid Cinema", "OSN Platinum", "GOBX Platinum", "Rotana & ART", "Watch It", "Weyyak", "beIN Entertainment 4K"],
      },
      {
        category: CAT_NEWS_KIDS,
        channels: ["Al Jazeera", "Al Arabiya", "Sky News Arabia", "Quran HD", "Islamic TV", "MBC3", "Anghami & Music", "Documentary"],
      },
    ],
    localVodHighlights: ["Shahid & Watch It Originals", "Séries Égyptiennes, Syriennes & Golfe", "Séries Turques doublées/sous-titrées", "OSN+ 4K", "UFC Arabia"],
  },
  {
    id: "latam",
    panelName: "Amérique du Sud / Latino",
    flag: "🇦🇷",
    flagCodes: ["ar", "mx", "co"],
    region: "americas",
    defaultLangs: ["es"],
    localePrefixes: ["es-ar", "es-mx", "es-co", "es-cl", "es-pe", "es-ve", "es-419"],
    name: {
      fr: "Amérique du Sud & Latino",
      en: "South America & Latino",
      es: "Sudamérica y Latino",
      pt: "América do Sul e Latino",
      ar: "أمريكا الجنوبية واللاتينية",
      ja: "南米・ラテンアメリカ",
      zh: "南美与拉丁美洲",
      ru: "Южная Америка и Латино",
      de: "Südamerika & Latino",
      it: "Sud America & Latino",
      nl: "Zuid-Amerika & Latino",
      pl: "Ameryka Południowa i Latino",
      tr: "Güney Amerika ve Latin",
    },
    tagline: {
      fr: "Argentine, Mexique, Colombie, Venezuela, Caraïbes : ESPN, TyC, TNT Sports, Televisa & Liga.",
      en: "Argentina, Mexico, Colombia, Venezuela, Caribbean: ESPN, TyC, TNT Sports, Televisa.",
      es: "Argentina, México, Colombia, Venezuela, Caribe: ESPN, TyC, TNT Sports, Televisa, TUDN.",
      pt: "Argentina, México, Colômbia, Venezuela, Caribe: ESPN, TyC, TNT Sports, Televisa.",
      ar: "الأرجنتين والمكسيك وأمريكا اللاتينية: ESPN و TyC و TNT Sports و Televisa.",
      ja: "アルゼンチン、メキシコ、コロンビア等：ESPN、TyC、TNT Sports、Televisa。",
      zh: "阿根廷、墨西哥、哥伦比亚、委内瑞拉及加勒比：ESPN、TyC、TNT Sports、Televisa。",
      ru: "Аргентина, Мексика, Колумбия, Венесуэла, Карибы: ESPN, TyC, TNT Sports, Televisa.",
      de: "Argentinien, Mexiko, Kolumbien, Venezuela, Karibik: ESPN, TyC, TNT Sports, Televisa.",
      it: "Argentina, Messico, Colombia, Venezuela, Caraibi: ESPN, TyC, TNT Sports, Televisa.",
      nl: "Argentinië, Mexico, Colombia, Venezuela, Cariben: ESPN, TyC, TNT Sports, Televisa.",
      pl: "Argentyna, Meksyk, Kolumbia, Wenezuela, Karaiby: ESPN, TyC, TNT Sports, Televisa.",
      tr: "Arjantin, Meksika, Kolombiya, Venezuela, Karayipler: ESPN, TyC, TNT Sports, Televisa.",
    },
    packagesCount: 17,
    vodCount: 28,
    highlights: ["ESPN & Fox Sports Latino", "TyC & TNT Sports", "Telefe & Televisa", "TUDN & Univision", "VOD Latino & España"],
    channelGroups: [
      {
        category: CAT_GENERAL,
        channels: ["Telefe", "El Trece", "América TV", "Las Estrellas", "TV Azteca", "Caracol", "RCN", "Univision", "Telemundo", "Venevisión"],
      },
      {
        category: CAT_SPORTS,
        channels: ["ESPN Latino 1-4", "Fox Sports 1-3", "TyC Sports", "TNT Sports", "TUDN", "DSports", "Claro Sports", "UEFA Champions League"],
      },
      {
        category: CAT_CINEMA,
        channels: ["HBO Latino", "Warner Channel", "TNT", "Space", "Cinecanal", "Universal TV", "Prime Video", "Netflix 24/7"],
      },
      {
        category: CAT_NEWS_KIDS,
        channels: ["TN Todo Noticias", "C5N", "CNN en Español", "Discovery Latino", "Nat Geo", "Cartoon Network", "Disney Channel"],
      },
    ],
    localVodHighlights: ["Latino España VOD", "Cinéma & Séries Espagnol", "Portugal / Brasil", "Soccer VOD"],
  },
  {
    id: "brazil",
    panelName: "Brésil",
    flag: "🇧🇷",
    flagCodes: ["br"],
    region: "americas",
    defaultLangs: ["pt"],
    localePrefixes: ["pt-br"],
    name: {
      fr: "Brésil (Brasil Ultimate)",
      en: "Brazil (Brasil Ultimate)",
      es: "Brasil (Brasil Ultimate)",
      pt: "Brasil (Brasil Ultimate)",
      ar: "البرازيل (Brasil)",
      ja: "ブラジル (Brasil アルティメット)",
      zh: "巴西（Brasil 至尊版）",
      ru: "Бразилия (Brasil Ultimate)",
      de: "Brasilien (Brasil Ultimate)",
      it: "Brasile (Brasil Ultimate)",
      nl: "Brazilië (Brasil Ultimate)",
      pl: "Brazylia (Brasil Ultimate)",
      tr: "Brezilya (Brasil Ultimate)",
    },
    tagline: {
      fr: "Globo, SporTV, Premiere FC, ESPN Brasil, Telecine, SBT, Record + Portugal inclus.",
      en: "Globo, SporTV, Premiere FC, ESPN Brasil, Telecine, SBT, Record + Portugal included.",
      es: "Globo, SporTV, Premiere FC, ESPN Brasil, Telecine, SBT, Record + Portugal.",
      pt: "Globo, SporTV, Premiere FC, ESPN Brasil, Telecine, SBT, Record + Portugal incluído.",
      ar: "قنوات البرازيل الكاملة: Globo و SporTV و Premiere FC و ESPN Brasil و Telecine.",
      ja: "Globo、SporTV、Premiere FC、ESPN Brasil、Telecine、SBT + ポルトガル込み。",
      zh: "Globo、SporTV、Premiere FC、ESPN Brasil、Telecine、SBT、Record 及葡萄牙频道。",
      ru: "Globo, SporTV, Premiere FC, ESPN Brasil, Telecine, SBT, Record + Португалия.",
      de: "Globo, SporTV, Premiere FC, ESPN Brasil, Telecine, SBT, Record + Portugal enthalten.",
      it: "Globo, SporTV, Premiere FC, ESPN Brasil, Telecine, SBT, Record + Portogallo inclusi.",
      nl: "Globo, SporTV, Premiere FC, ESPN Brasil, Telecine, SBT, Record + Portugal inbegrepen.",
      pl: "Globo, SporTV, Premiere FC, ESPN Brasil, Telecine, SBT, Record + Portugalia.",
      tr: "Globo, SporTV, Premiere FC, ESPN Brasil, Telecine, SBT, Record + Portekiz dahil.",
    },
    packagesCount: 13,
    vodCount: 26,
    highlights: ["Globo & SBT", "Premiere FC & SporTV", "ESPN Brasil & Combate", "Telecine & HBO", "VOD Brasil & PT"],
    channelGroups: [
      {
        category: CAT_GENERAL,
        channels: ["TV Globo", "SBT", "Record TV", "Band", "RedeTV!", "Multishow", "GNT", "Viva", "RTP / SIC / TVI"],
      },
      {
        category: CAT_SPORTS,
        channels: ["SporTV 1-3", "Premiere 1-8", "ESPN Brasil 1-4", "Combate", "BandSports", "UEFA Champions League", "Football PPV"],
      },
      {
        category: CAT_CINEMA,
        channels: ["Telecine Premium", "Telecine Action", "Telecine Pipoca", "HBO Brasil", "Megapix", "TNT", "Prime Video"],
      },
      {
        category: CAT_NEWS_KIDS,
        channels: ["GloboNews", "CNN Brasil", "Jovem Pan News", "Discovery Brasil", "Animal Planet", "Gloob", "Cartoon Network BR"],
      },
    ],
    localVodHighlights: ["Filmes & Séries Brasil", "Portugal / Brasil VOD", "Novelas & Séries PT-BR", "Soccer VOD"],
  },
  {
    id: "spain",
    panelName: "Espagne",
    flag: "🇪🇸",
    flagCodes: ["es"],
    region: "europe",
    defaultLangs: ["es"],
    localePrefixes: ["es-es", "es"],
    name: {
      fr: "Espagne (España Ultimate)",
      en: "Spain (España Ultimate)",
      es: "España (España Ultimate)",
      pt: "Espanha (España Ultimate)",
      ar: "إسبانيا (España)",
      ja: "スペイン (España アルティメット)",
      zh: "西班牙（España 至尊版）",
      ru: "Испания (España Ultimate)",
      de: "Spanien (España Ultimate)",
      it: "Spagna (España Ultimate)",
      nl: "Spanje (España Ultimate)",
      pl: "Hiszpania (España Ultimate)",
      tr: "İspanya (España Ultimate)",
    },
    tagline: {
      fr: "Movistar LaLiga, DAZN, Champions League, Antena 3, Telecinco, La 1 + VOD Espagne.",
      en: "Movistar LaLiga, DAZN, Champions League, Antena 3, Telecinco, La 1 + Spain VOD.",
      es: "Movistar LaLiga, DAZN, Liga de Campeones, Antena 3, Telecinco, La 1 + VOD España.",
      pt: "Movistar LaLiga, DAZN, Champions League, Antena 3, Telecinco, La 1 + VOD Espanha.",
      ar: "Movistar LaLiga و DAZN ودوري الأبطال والقنوات الإسبانية الرئيسية مع مكتبة VOD.",
      ja: "Movistar LaLiga、DAZN、欧州CL、Antena 3、Telecinco、La 1 + スペインVOD。",
      zh: "Movistar 西甲、DAZN、欧冠、Antena 3、Telecinco、La 1 及西班牙点播片库。",
      ru: "Movistar LaLiga, DAZN, Лига чемпионов, Antena 3, Telecinco, La 1 + испанский VOD.",
      de: "Movistar LaLiga, DAZN, Champions League, Antena 3, Telecinco, La 1 + Spanien VOD.",
      it: "Movistar LaLiga, DAZN, Champions League, Antena 3, Telecinco, La 1 + Spagna VOD.",
      nl: "Movistar LaLiga, DAZN, Champions League, Antena 3, Telecinco, La 1 + Spanje VOD.",
      pl: "Movistar LaLiga, DAZN, Liga Mistrzów, Antena 3, Telecinco, La 1 + VOD Hiszpania.",
      tr: "Movistar LaLiga, DAZN, Şampiyonlar Ligi, Antena 3, Telecinco, La 1 + İspanya VOD.",
    },
    packagesCount: 11,
    vodCount: 25,
    highlights: ["Movistar LaLiga", "DAZN España", "Antena 3 & La 1", "Movistar Estrenos", "VOD España & Latino"],
    channelGroups: [
      {
        category: CAT_GENERAL,
        channels: ["La 1", "La 2", "Antena 3", "Telecinco", "Cuatro", "La Sexta", "Movistar Plus+", "Neox", "Nova", "Mega"],
      },
      {
        category: CAT_SPORTS,
        channels: ["Movistar LaLiga TV", "Movistar Liga de Campeones", "DAZN LaLiga", "DAZN F1 & MotoGP", "#Vamos", "Eurosport 1-2", "Teledeporte"],
      },
      {
        category: CAT_CINEMA,
        channels: ["Movistar Estrenos", "Movistar Acción", "Movistar Drama", "TCM", "Canal Hollywood", "AMC", "AXN", "Warner TV"],
      },
      {
        category: CAT_NEWS_KIDS,
        channels: ["Canal 24 Horas", "National Geographic", "Historia", "DMAX", "Clan", "Boing", "Disney Channel ES"],
      },
    ],
    localVodHighlights: ["Cine & Series España", "Latino España VOD", "Soccer VOD"],
  },
  {
    id: "portugal",
    panelName: "Portugal",
    flag: "🇵🇹",
    flagCodes: ["pt"],
    region: "europe",
    defaultLangs: ["pt"],
    localePrefixes: ["pt-pt", "pt"],
    name: {
      fr: "Portugal",
      en: "Portugal",
      es: "Portugal",
      pt: "Portugal",
      ar: "البرتغال",
      ja: "ポルトガル",
      zh: "葡萄牙",
      ru: "Португалия",
      de: "Portugal",
      it: "Portogallo",
      nl: "Portugal",
      pl: "Portugalia",
      tr: "Portekiz",
    },
    tagline: {
      fr: "Sport TV 1-6, DAZN Portugal, BTV, RTP, SIC, TVI, TVCine + Brésil inclus.",
      en: "Sport TV 1-6, DAZN Portugal, BTV, RTP, SIC, TVI, TVCine + Brazil included.",
      es: "Sport TV 1-6, DAZN Portugal, BTV, RTP, SIC, TVI, TVCine + Brasil incluido.",
      pt: "Sport TV 1-6, DAZN Portugal, BTV, RTP, SIC, TVI, TVCine + Brasil incluído.",
      ar: "Sport TV 1-6 و DAZN Portugal و RTP و SIC و TVI مع قنوات البرازيل.",
      ja: "Sport TV 1-6、DAZN Portugal、BTV、RTP、SIC、TVI、TVCine + ブラジル込み。",
      zh: "Sport TV 1-6、DAZN Portugal、BTV、RTP、SIC、TVI、TVCine 及巴西频道。",
      ru: "Sport TV 1-6, DAZN Portugal, BTV, RTP, SIC, TVI, TVCine + Бразилия.",
      de: "Sport TV 1-6, DAZN Portugal, BTV, RTP, SIC, TVI, TVCine + Brasil enthalten.",
      it: "Sport TV 1-6, DAZN Portogallo, BTV, RTP, SIC, TVI, TVCine + Brasile incluso.",
      nl: "Sport TV 1-6, DAZN Portugal, BTV, RTP, SIC, TVI, TVCine + Brazilië inbegrepen.",
      pl: "Sport TV 1-6, DAZN Portugal, BTV, RTP, SIC, TVI, TVCine + Brazylia.",
      tr: "Sport TV 1-6, DAZN Portugal, BTV, RTP, SIC, TVI, TVCine + Brezilya dahil.",
    },
    packagesCount: 11,
    vodCount: 25,
    highlights: ["Sport TV 1-6", "DAZN Portugal & BTV", "RTP / SIC / TVI", "TVCine Top", "VOD Portugal/Brasil"],
    channelGroups: [
      {
        category: CAT_GENERAL,
        channels: ["RTP 1", "RTP 2", "SIC", "TVI", "CMTV", "SIC Mulher", "TVI Ficção", "Globo Portugal"],
      },
      {
        category: CAT_SPORTS,
        channels: ["Sport TV 1-6", "DAZN Portugal 1-6", "BTV", "Canal 11", "Sporting TV", "Porto Canal", "Eurosport PT"],
      },
      {
        category: CAT_CINEMA,
        channels: ["TVCine Top", "TVCine Edition", "TVCine Emotion", "TVCine Action", "Canal Hollywood", "AXN", "STAR Channel"],
      },
      {
        category: CAT_NEWS_KIDS,
        channels: ["SIC Notícias", "CNN Portugal", "RTP3", "National Geographic", "Odisseia", "Canal Panda", "Disney Channel PT"],
      },
    ],
    localVodHighlights: ["Portugal / Brasil VOD", "Filmes & Séries PT", "Soccer VOD"],
  },
  {
    id: "italy",
    panelName: "Italie",
    flag: "🇮🇹",
    flagCodes: ["it"],
    region: "europe",
    defaultLangs: [],
    localePrefixes: ["it"],
    name: {
      fr: "Italie (Italia Ultimate)",
      en: "Italy (Italia Ultimate)",
      es: "Italia (Italia Ultimate)",
      pt: "Itália (Italia Ultimate)",
      ar: "إيطاليا",
      ja: "イタリア (Italia アルティメット)",
      zh: "意大利（Italia 至尊版）",
      ru: "Италия (Italia Ultimate)",
      de: "Italien (Italia Ultimate)",
      it: "Italia (Italia Ultimate)",
      nl: "Italië (Italia Ultimate)",
      pl: "Włochy (Italia Ultimate)",
      tr: "İtalya (Italia Ultimate)",
    },
    tagline: {
      fr: "Sky Sport, DAZN Serie A, Rai 1-3, Canale 5, Sky Cinema, Sky Atlantic + Suisse.",
      en: "Sky Sport, DAZN Serie A, Rai 1-3, Canale 5, Sky Cinema, Sky Atlantic + Switzerland.",
      es: "Sky Sport, DAZN Serie A, Rai 1-3, Canale 5, Sky Cinema, Sky Atlantic + Suiza.",
      pt: "Sky Sport, DAZN Serie A, Rai 1-3, Canale 5, Sky Cinema, Sky Atlantic + Suíça.",
      ar: "Sky Sport و DAZN للدوري الإيطالي و Rai و Canale 5 و Sky Cinema.",
      ja: "Sky Sport、DAZN セリエA、Rai 1-3、Canale 5、Sky Cinema + スイス。",
      zh: "Sky Sport、DAZN 意甲、Rai 1-3、Canale 5、Sky Cinema、Sky Atlantic 及瑞士频道。",
      ru: "Sky Sport, DAZN Серия A, Rai 1-3, Canale 5, Sky Cinema, Sky Atlantic + Швейцария.",
      de: "Sky Sport, DAZN Serie A, Rai 1-3, Canale 5, Sky Cinema, Sky Atlantic + Schweiz.",
      it: "Sky Sport, DAZN Serie A, Rai 1-3, Canale 5, Sky Cinema, Sky Atlantic + Svizzera.",
      nl: "Sky Sport, DAZN Serie A, Rai 1-3, Canale 5, Sky Cinema, Sky Atlantic + Zwitserland.",
      pl: "Sky Sport, DAZN Serie A, Rai 1-3, Canale 5, Sky Cinema, Sky Atlantic + Szwajcaria.",
      tr: "Sky Sport, DAZN Serie A, Rai 1-3, Canale 5, Sky Cinema, Sky Atlantic + İsviçre.",
    },
    packagesCount: 11,
    vodCount: 24,
    highlights: ["DAZN Serie A", "Sky Sport F1/Calcio", "Rai 1-3 & Mediaset", "Sky Cinema & Atlantic", "VOD Italia"],
    channelGroups: [
      {
        category: CAT_GENERAL,
        channels: ["Rai 1", "Rai 2", "Rai 3", "Canale 5", "Italia 1", "Rete 4", "La7", "TV8", "Nove", "Sky Uno"],
      },
      {
        category: CAT_SPORTS,
        channels: ["DAZN Italia 1-2", "Sky Sport Uno", "Sky Sport Calcio", "Sky Sport F1", "Sky Sport MotoGP", "Sky Sport Tennis", "Eurosport IT"],
      },
      {
        category: CAT_CINEMA,
        channels: ["Sky Cinema Uno", "Sky Cinema Due", "Sky Cinema Action", "Sky Atlantic", "Sky Serie", "Rai Movie", "Iris"],
      },
      {
        category: CAT_NEWS_KIDS,
        channels: ["Sky TG24", "Rai News 24", "Focus", "Real Time", "DMAX", "Rai Yoyo", "Boing", "Cartoonito"],
      },
    ],
    localVodHighlights: ["Film & Serie Italia", "Soccer VOD"],
  },
  {
    id: "germany",
    panelName: "Allemagne / DACH",
    flag: "🇩🇪",
    flagCodes: ["de", "at", "ch"],
    region: "europe",
    defaultLangs: [],
    localePrefixes: ["de"],
    name: {
      fr: "Allemagne, Autriche & Suisse (DACH)",
      en: "Germany, Austria & Switzerland (DACH)",
      es: "Alemania, Austria y Suiza (DACH)",
      pt: "Alemanha, Áustria e Suíça (DACH)",
      ar: "ألمانيا والنمسا وسويسرا",
      ja: "ドイツ・オーストリア・スイス (DACH)",
      zh: "德国、奥地利与瑞士（DACH）",
      ru: "Германия, Австрия и Швейцария (DACH)",
      de: "Deutschland, Österreich & Schweiz (DACH)",
      it: "Germania, Austria e Svizzera (DACH)",
      nl: "Duitsland, Oostenrijk & Zwitserland (DACH)",
      pl: "Niemcy, Austria i Szwajcaria (DACH)",
      tr: "Almanya, Avusturya ve İsviçre (DACH)",
    },
    tagline: {
      fr: "Sky Sport Bundesliga, DAZN DE, ARD, ZDF, RTL, ProSieben, ORF, SRF + Joyn & Sky VOD.",
      en: "Sky Sport Bundesliga, DAZN DE, ARD, ZDF, RTL, ProSieben, ORF, SRF + Joyn & Sky VOD.",
      es: "Sky Sport Bundesliga, DAZN DE, ARD, ZDF, RTL, ProSieben, ORF, SRF + Joyn & Sky VOD.",
      pt: "Sky Sport Bundesliga, DAZN DE, ARD, ZDF, RTL, ProSieben, ORF, SRF + Joyn & Sky VOD.",
      ar: "Sky Sport Bundesliga و DAZN DE و ARD و ZDF و RTL و ORF و SRF.",
      ja: "Sky Sport ブンデスリーガ、DAZN DE、ARD、ZDF、RTL、ORF、SRF + VOD。",
      zh: "Sky Sport 德甲、DAZN DE、ARD、ZDF、RTL、ProSieben、ORF、SRF 及 Joyn/Sky 点播。",
      ru: "Sky Sport Бундеслига, DAZN DE, ARD, ZDF, RTL, ProSieben, ORF, SRF + Joyn и Sky VOD.",
      de: "Sky Sport Bundesliga, DAZN DE, ARD, ZDF, RTL, ProSieben, ORF, SRF + Joyn & Sky VOD.",
      it: "Sky Sport Bundesliga, DAZN DE, ARD, ZDF, RTL, ProSieben, ORF, SRF + Joyn & Sky VOD.",
      nl: "Sky Sport Bundesliga, DAZN DE, ARD, ZDF, RTL, ProSieben, ORF, SRF + Joyn & Sky VOD.",
      pl: "Sky Sport Bundesliga, DAZN DE, ARD, ZDF, RTL, ProSieben, ORF, SRF + Joyn & Sky VOD.",
      tr: "Sky Sport Bundesliga, DAZN DE, ARD, ZDF, RTL, ProSieben, ORF, SRF + Joyn ve Sky VOD.",
    },
    packagesCount: 13,
    vodCount: 27,
    highlights: ["Sky Bundesliga & F1", "DAZN DE", "ARD / ZDF / RTL", "ORF & SRF", "VOD Germany & Joyn"],
    channelGroups: [
      {
        category: CAT_GENERAL,
        channels: ["Das Erste (ARD)", "ZDF", "RTL", "Sat.1", "ProSieben", "VOX", "Kabel Eins", "RTLZWEI", "ORF 1-2", "ServusTV", "SRF 1-2"],
      },
      {
        category: CAT_SPORTS,
        channels: ["Sky Sport Bundesliga 1-10", "Sky Sport F1", "Sky Sport Top Event", "DAZN 1-2 DE", "MagentaSport", "Sport1", "Eurosport DE"],
      },
      {
        category: CAT_CINEMA,
        channels: ["Sky Cinema Premieren", "Sky Cinema Action", "Sky Atlantic", "Warner TV Film", "Netflix Germany 24/7", "Prime Video"],
      },
      {
        category: CAT_NEWS_KIDS,
        channels: ["ntv", "WELT", "Tagesschau24", "DMAX", "National Geographic", "Super RTL", "KiKA", "Nickelodeon DE"],
      },
    ],
    localVodHighlights: ["Germany Movies & Series", "Germany Fussball", "Joyn & Sky VOD"],
  },
  {
    id: "benelux",
    panelName: "Pays-Bas / Benelux",
    flag: "🇳🇱",
    flagCodes: ["nl", "be"],
    region: "europe",
    defaultLangs: [],
    localePrefixes: ["nl"],
    name: {
      fr: "Pays-Bas & Benelux",
      en: "Netherlands & Benelux",
      es: "Países Bajos y Benelux",
      pt: "Países Baixos e Benelux",
      ar: "هولندا وبلجيكا (بينيلوكس)",
      ja: "オランダ・ベネルクス",
      zh: "荷兰与比荷卢",
      ru: "Нидерланды и Бенилюкс",
      de: "Niederlande & Benelux",
      it: "Paesi Bassi & Benelux",
      nl: "Nederland & Benelux",
      pl: "Holandia i Beneluks",
      tr: "Hollanda ve Benelüks",
    },
    tagline: {
      fr: "Ziggo Sport, ESPN NL, Viaplay, NPO 1-3, RTL 4-8, VTM, VRT + Suriname inclus.",
      en: "Ziggo Sport, ESPN NL, Viaplay, NPO 1-3, RTL 4-8, VTM, VRT + Suriname included.",
      es: "Ziggo Sport, ESPN NL, Viaplay, NPO 1-3, RTL 4-8, VTM, VRT + Surinam.",
      pt: "Ziggo Sport, ESPN NL, Viaplay, NPO 1-3, RTL 4-8, VTM, VRT + Suriname.",
      ar: "Ziggo Sport و ESPN NL و Viaplay و NPO و RTL و VTM و VRT.",
      ja: "Ziggo Sport、ESPN NL、Viaplay、NPO 1-3、RTL 4-8、VTM、VRT込み。",
      zh: "Ziggo Sport、ESPN NL、Viaplay、NPO 1-3、RTL 4-8、VTM、VRT 及苏里南频道。",
      ru: "Ziggo Sport, ESPN NL, Viaplay, NPO 1-3, RTL 4-8, VTM, VRT + Суринам.",
      de: "Ziggo Sport, ESPN NL, Viaplay, NPO 1-3, RTL 4-8, VTM, VRT + Suriname inklusive.",
      it: "Ziggo Sport, ESPN NL, Viaplay, NPO 1-3, RTL 4-8, VTM, VRT + Suriname incluso.",
      nl: "Ziggo Sport, ESPN NL, Viaplay, NPO 1-3, RTL 4-8, VTM, VRT + Suriname inbegrepen.",
      pl: "Ziggo Sport, ESPN NL, Viaplay, NPO 1-3, RTL 4-8, VTM, VRT + Surinam.",
      tr: "Ziggo Sport, ESPN NL, Viaplay, NPO 1-3, RTL 4-8, VTM, VRT + Surinam dahil.",
    },
    packagesCount: 12,
    vodCount: 27,
    highlights: ["Ziggo Sport & ESPN NL", "Viaplay F1", "NPO 1-3 & RTL 4-8", "Belgique NL & FR", "VOD NL & BE"],
    channelGroups: [
      {
        category: CAT_GENERAL,
        channels: ["NPO 1-3", "RTL 4", "RTL 5", "SBS6", "RTL 7", "Veronica", "Net5", "VTM", "VRT 1", "Play4", "RTBF"],
      },
      {
        category: CAT_SPORTS,
        channels: ["Ziggo Sport Select", "Ziggo Sport Voetbal", "ESPN 1-4 NL", "Viaplay Sport", "Eurosport NL", "Play Sports"],
      },
      {
        category: CAT_CINEMA,
        channels: ["Film1 Premiere", "Film1 Action", "Paramount Network NL", "Comedy Central NL", "HBO & Prime 24/7"],
      },
      {
        category: CAT_NEWS_KIDS,
        channels: ["RTL Z", "Discovery NL", "National Geographic", "TLC", "Nickelodeon NL", "Disney Channel NL", "Ketnet"],
      },
    ],
    localVodHighlights: ["Netherlands VOD", "Belgium Dutch & French VOD", "Viaplay VOD"],
  },
  {
    id: "nordic",
    panelName: "Pays Nordiques",
    flag: "🇸🇪",
    flagCodes: ["se", "dk", "no", "fi"],
    region: "europe",
    defaultLangs: [],
    localePrefixes: ["sv", "da", "nb", "nn", "no", "fi", "is"],
    name: {
      fr: "Pays Nordiques (Scandinavie)",
      en: "Nordic Countries (Scandinavia)",
      es: "Países Nórdicos (Escandinavia)",
      pt: "Países Nórdicos (Escandinávia)",
      ar: "الدول الإسكندنافية",
      ja: "北欧（スカンジナビア）",
      zh: "北欧（斯堪的纳维亚）",
      ru: "Скандинавия (Северная Европа)",
      de: "Nordische Länder (Skandinavien)",
      it: "Paesi Nordici (Scandinavia)",
      nl: "Noordse landen (Scandinavië)",
      pl: "Kraje nordyckie (Skandynawia)",
      tr: "İskandinav Ülkeleri",
    },
    tagline: {
      fr: "Suède, Danemark, Norvège, Finlande & Islande : Viaplay, SVT, DR, NRK, TV2 & VOD Nordic 4K.",
      en: "Sweden, Denmark, Norway, Finland & Iceland: Viaplay, SVT, DR, NRK, TV2 & Nordic 4K VOD.",
      es: "Suecia, Dinamarca, Noruega, Finlandia e Islandia: Viaplay, SVT, DR, NRK, TV2.",
      pt: "Suécia, Dinamarca, Noruega, Finlândia e Islândia: Viaplay, SVT, DR, NRK, TV2.",
      ar: "السويد والدنمارك والنرويج وفنلندا وأيسلندا مع Viaplay و VOD 4K.",
      ja: "スウェーデン、デンマーク、ノルウェー、フィンランド、アイスランド：Viaplay、SVT、DR、NRK等。",
      zh: "瑞典、丹麦、挪威、芬兰与冰岛：Viaplay、SVT、DR、NRK、TV2 及北欧 4K 点播。",
      ru: "Швеция, Дания, Норвегия, Финляндия и Исландия: Viaplay, SVT, DR, NRK, TV2 и Nordic 4K VOD.",
      de: "Schweden, Dänemark, Norwegen, Finnland & Island: Viaplay, SVT, DR, NRK, TV2 & Nordic 4K VOD.",
      it: "Svezia, Danimarca, Norvegia, Finlandia e Islanda: Viaplay, SVT, DR, NRK, TV2 e Nordic 4K VOD.",
      nl: "Zweden, Denemarken, Noorwegen, Finland en IJsland: Viaplay, SVT, DR, NRK, TV2 en Nordic 4K VOD.",
      pl: "Szwecja, Dania, Norwegia, Finlandia i Islandia: Viaplay, SVT, DR, NRK, TV2 i VOD 4K.",
      tr: "İsveç, Danimarka, Norveç, Finlandiya ve İzlanda: Viaplay, SVT, DR, NRK, TV2 ve 4K VOD.",
    },
    packagesCount: 13,
    vodCount: 32,
    highlights: ["Viaplay & C More", "SVT / TV4 / DR1", "NRK / TV2 / Yle", "Nordic 4K Dolby VOD", "Iceland 4K"],
    channelGroups: [
      {
        category: CAT_GENERAL,
        channels: ["SVT 1-2", "TV4", "Kanal 5", "DR1", "TV2 Danmark", "NRK 1-2", "TV2 Norge", "Yle TV1-2", "MTV3", "RÚV"],
      },
      {
        category: CAT_SPORTS,
        channels: ["Viaplay Sport", "V Sport Premium", "V Sport Football", "TV2 Sport", "TV4 Sport Live", "Eurosport Nordic"],
      },
      {
        category: CAT_CINEMA,
        channels: ["V Film Premiere", "V Film Action", "C More First", "SF Kanalen", "HBO & Netflix 24/7"],
      },
      {
        category: CAT_NEWS_KIDS,
        channels: ["TV2 News", "Discovery Nordic", "National Geographic", "SVT Barn", "DR Ramasjang", "NRK Super"],
      },
    ],
    localVodHighlights: ["Nordic 4K Dolby Audio", "Sweden / Denmark / Norway / Finland VOD", "Iceland 4K", "Viaplay VOD"],
  },
  {
    id: "eastern_europe",
    panelName: "Europe de l'Est & Balkans",
    flag: "🇵🇱",
    flagCodes: ["pl", "ro", "gr", "rs"],
    region: "europe",
    defaultLangs: ["ru", "pl"],
    localePrefixes: ["pl", "ro", "hu", "cs", "el", "bg", "sr", "hr", "bs", "sq", "uk", "ru"],
    name: {
      fr: "Europe de l'Est & Balkans",
      en: "Eastern Europe & Balkans",
      es: "Europa del Este y Balcanes",
      pt: "Europa Oriental e Balcãs",
      ar: "أوروبا الشرقية والبلقان",
      ja: "東欧・バルカン諸国",
      zh: "东欧与巴尔干地区",
      ru: "Восточная Европа, СНГ и Балканы",
      de: "Osteuropa & Balkan",
      it: "Europa dell'Est & Balcani",
      nl: "Oost-Europa & Balkan",
      pl: "Europa Wschodnia i Bałkany",
      tr: "Doğu Avrupa ve Balkanlar",
    },
    tagline: {
      fr: "Pologne, Roumanie, Grèce, Balkans (Ex-YU, Albanie), Hongrie, Tchéquie, Ukraine & Russie.",
      en: "Poland, Romania, Greece, Balkans (Ex-YU, Albania), Hungary, Czechia, Ukraine & Russia.",
      es: "Polonia, Rumanía, Grecia, Balcanes (Ex-YU, Albania), Hungría, Chequia, Ucrania y Rusia.",
      pt: "Polônia, Romênia, Grécia, Balcãs (Ex-YU, Albânia), Hungria, Tchéquia, Ucrânia e Rússia.",
      ar: "بولندا ورومانيا واليونان والبلقان والمجر والتشيك وأوكرانيا وروسيا.",
      ja: "ポーランド、ルーマニア、ギリシャ、バルカン諸国、ハンガリー、チェコ、ウクライナ等。",
      zh: "波兰、罗马尼亚、希腊、巴尔干地区、匈牙利、捷克、乌克兰及俄罗斯频道。",
      ru: "Польша, Румыния, Греция, Балканы, Венгрия, Чехия, Украина и Россия + русскоязычный VOD.",
      de: "Polen, Rumänien, Griechenland, Balkan (Ex-YU, Albanien), Ungarn, Tschechien, Ukraine & Russland.",
      it: "Polonia, Romania, Grecia, Balcani (Ex-YU, Albania), Ungheria, Repubblica Ceca, Ucraina e Russia.",
      nl: "Polen, Roemenië, Griekenland, Balkan (Ex-YO, Albanië), Hongarije, Tsjechië, Oekraïne en Rusland.",
      pl: "Polska, Rumunia, Grecja, Bałkany, Węgry, Czechy, Ukraina i Rosja.",
      tr: "Polonya, Romanya, Yunanistan, Balkanlar, Macaristan, Çekya, Ukrayna ve Rusya.",
    },
    packagesCount: 24,
    vodCount: 32,
    highlights: ["Polsat & Canal+ PL", "Arena Sport & Sport Klub", "Cosmote & Nova GR", "Digi Sport RO", "VOD Multi-Pays"],
    channelGroups: [
      {
        category: CAT_GENERAL,
        channels: ["TVP 1-2", "Polsat", "TVN", "Pro TV", "Antena 1", "RTL Klub", "Nova CZ", "ANT1", "Alpha GR", "RTS", "HRT", "Klan AL"],
      },
      {
        category: CAT_SPORTS,
        channels: ["Canal+ Sport PL", "Polsat Sport", "Eleven Sports", "Digi Sport 1-4", "Cosmote Sport", "Nova Sports", "Arena Sport 1-5", "Sport Klub", "SuperSport AL"],
      },
      {
        category: CAT_CINEMA,
        channels: ["HBO Eastern Europe", "Cinemax", "Canal+ Film", "FilmBox", "Kino Polska", "Nova Cinema"],
      },
      {
        category: CAT_NEWS_KIDS,
        channels: ["TVN24", "Digi24", "SKAI", "Discovery", "National Geographic", "MiniMini+", "Cartoon Network"],
      },
    ],
    localVodHighlights: ["Poland / Romania / Hungary VOD", "Greece & Albania VOD", "Ex-YU & Bulgaria VOD", "Russian VOD"],
  },
  {
    id: "turkey",
    panelName: "Turquie",
    flag: "🇹🇷",
    flagCodes: ["tr"],
    region: "europe",
    defaultLangs: ["tr"],
    localePrefixes: ["tr", "ku"],
    name: {
      fr: "Turquie & Kurde",
      en: "Turkey & Kurdish",
      es: "Turquía y Kurdo",
      pt: "Turquia e Curdo",
      ar: "تركيا والأكراد",
      ja: "トルコ・クルド",
      zh: "土耳其与库尔德地区",
      ru: "Турция и Курдистан",
      de: "Türkei & Kurdisch",
      it: "Turchia & Curdo",
      nl: "Turkije & Koerdisch",
      pl: "Turcja i kanały kurdyjskie",
      tr: "Türkiye ve Kürtçe",
    },
    tagline: {
      fr: "beIN Sports Süper Lig, TRT, ATV, Show TV, Star TV, Kanal D, Exxen Spor + chaînes Kurdes & DE.",
      en: "beIN Sports Süper Lig, TRT, ATV, Show TV, Star TV, Kanal D, Exxen Spor + Kurdish & DE.",
      es: "beIN Sports Süper Lig, TRT, ATV, Show TV, Star TV, Kanal D, Exxen Spor + Kurdo y DE.",
      pt: "beIN Sports Süper Lig, TRT, ATV, Show TV, Star TV, Kanal D, Exxen Spor + Curdo e DE.",
      ar: "الدوري التركي beIN Sports TR، TRT، ATV، Show TV، Kanal D والقنوات الكردية.",
      ja: "beIN Sports スュペル・リグ、TRT、ATV、Show TV、Star TV、Kanal D、Exxen Spor。",
      zh: "beIN Sports 土超、TRT、ATV、Show TV、Star TV、Kanal D、Exxen Spor 及库尔德/德国频道。",
      ru: "beIN Sports Суперлига, TRT, ATV, Show TV, Star TV, Kanal D, Exxen Spor + курдские и немецкие каналы.",
      de: "beIN Sports Süper Lig, TRT, ATV, Show TV, Star TV, Kanal D, Exxen Spor + Kurdisch & DE.",
      it: "beIN Sports Süper Lig, TRT, ATV, Show TV, Star TV, Kanal D, Exxen Spor + Curdo & DE.",
      nl: "beIN Sports Süper Lig, TRT, ATV, Show TV, Star TV, Kanal D, Exxen Spor + Koerdisch & DE.",
      pl: "beIN Sports Süper Lig, TRT, ATV, Show TV, Star TV, Kanal D, Exxen Spor + kurdyjskie i DE.",
      tr: "beIN Sports Süper Lig, TRT, ATV, Show TV, Star TV, Kanal D, Exxen Spor + Kürtçe ve DE.",
    },
    packagesCount: 9,
    vodCount: 25,
    highlights: ["beIN Sports TR", "TRT / ATV / Show TV", "Exxen & S Sport", "Chaînes Kurdes", "VOD Séries Turques"],
    channelGroups: [
      {
        category: CAT_GENERAL,
        channels: ["TRT 1", "ATV", "Show TV", "Star TV", "Kanal D", "NOW TV", "TV8", "Kanal 7", "Rudaw", "Kurdistan 24"],
      },
      {
        category: CAT_SPORTS,
        channels: ["beIN Sports 1-4 TR", "S Sport 1-2", "Exxen Spor", "TRT Spor", "A Spor", "Tivibu Spor"],
      },
      {
        category: CAT_CINEMA,
        channels: ["beIN Movies Premiere", "beIN Series", "Sinema TV", "BluTV 24/7", "Netflix 24/7"],
      },
      {
        category: CAT_NEWS_KIDS,
        channels: ["CNN Türk", "HaberTürk", "NTV", "TRT Haber", "TRT Belgesel", "TRT Çocuk", "MinikaGO"],
      },
    ],
    localVodHighlights: ["Turkish Movies & Series (Dizi)", "Kurdish VOD", "Soccer VOD"],
  },
  {
    id: "africa",
    panelName: "Afrique",
    flag: "🌍",
    flagCodes: ["sn", "ci", "cm", "za"],
    region: "africa_asia",
    defaultLangs: ["fr", "en"],
    localePrefixes: ["fr-sn", "fr-ci", "fr-cm", "en-za", "en-ng"],
    name: {
      fr: "Afrique & Caraïbes",
      en: "Africa & Caribbean",
      es: "África y Caribe",
      pt: "África e Caribe",
      ar: "أفريقيا والكاريبي",
      ja: "アフリカ・カリブ海",
      zh: "非洲与加勒比地区",
      ru: "Африка и Карибы",
      de: "Afrika & Karibik",
      it: "Africa e Caraibi",
      nl: "Afrika & Cariben",
      pl: "Afryka i Karaiby",
      tr: "Afrika ve Karayipler",
    },
    tagline: {
      fr: "Canal+ Afrique, SuperSport, A+, Novelas TV, Nollywood, RTI, RTS, CRTV + France & UK.",
      en: "Canal+ Afrique, SuperSport, A+, Novelas TV, Nollywood, RTI, RTS, CRTV + France & UK.",
      es: "Canal+ Afrique, SuperSport, A+, Novelas TV, Nollywood + Francia y Reino Unido.",
      pt: "Canal+ Afrique, SuperSport, A+, Novelas TV, Nollywood + França e Reino Unido.",
      ar: "Canal+ Afrique و SuperSport و A+ و Novelas TV مع قنوات فرنسا وبريطانيا.",
      ja: "Canal+ Afrique、SuperSport、A+、Novelas TV、Nollywood + フランス・英国。",
      zh: "Canal+ Afrique、SuperSport、A+、Novelas TV、Nollywood 及法英频道。",
      ru: "Canal+ Afrique, SuperSport, A+, Novelas TV, Nollywood, RTI, RTS, CRTV + Франция и UK.",
      de: "Canal+ Afrique, SuperSport, A+, Novelas TV, Nollywood, RTI, RTS, CRTV + Frankreich & Großbritannien.",
      it: "Canal+ Afrique, SuperSport, A+, Novelas TV, Nollywood, RTI, RTS, CRTV + Francia & Regno Unito.",
      nl: "Canal+ Afrique, SuperSport, A+, Novelas TV, Nollywood, RTI, RTS, CRTV + Frankrijk & Verenigd Koninkrijk.",
      pl: "Canal+ Afrique, SuperSport, A+, Novelas TV, Nollywood, RTI, RTS, CRTV + Francja i UK.",
      tr: "Canal+ Afrique, SuperSport, A+, Novelas TV, Nollywood, RTI, RTS, CRTV + Fransa ve İngiltere.",
    },
    packagesCount: 11,
    vodCount: 27,
    highlights: ["Canal+ Afrique & Sport", "SuperSport", "Novelas & Nollywood", "Afrique & Cameroun", "France & UK inclus"],
    channelGroups: [
      {
        category: CAT_GENERAL,
        channels: ["Canal+ Pop", "Canal+ Elles", "A+", "Novelas TV", "Nollywood TV", "RTI 1-2", "RTS 1 Sénégal", "CRTV Cameroun", "TF1", "TV5 Monde"],
      },
      {
        category: CAT_SPORTS,
        channels: ["Canal+ Sport 1-5 Afrique", "SuperSport Premier League", "SuperSport Football", "UEFA Champions League", "Football PPV"],
      },
      {
        category: CAT_CINEMA,
        channels: ["Canal+ Cinéma", "Canal+ Action", "M-Net Movies", "Cine 24/7", "Netflix 24/7"],
      },
      {
        category: CAT_NEWS_KIDS,
        channels: ["France 24", "Africanews", "Trace Africa", "Trace Urban", "Gulli Africa", "Disney Junior"],
      },
    ],
    localVodHighlights: ["VOD Afrique", "France & English VOD", "Somalia VOD", "Soccer VOD"],
  },
  {
    id: "south_asia",
    panelName: "Inde / Pakistan",
    flag: "🇮🇳",
    flagCodes: ["in", "pk"],
    region: "africa_asia",
    defaultLangs: ["en"],
    localePrefixes: ["hi", "ur", "bn", "pa", "en-in"],
    name: {
      fr: "Inde, Pakistan & Cricket",
      en: "India, Pakistan & World Cricket",
      es: "India, Pakistán y Cricket",
      pt: "Índia, Paquistão e Críquete",
      ar: "الهند وباكستان والكريكيت",
      ja: "インド・パキスタン・クリケット",
      zh: "印度、巴基斯坦与板球赛事",
      ru: "Индия, Пакистан и крикет",
      de: "Indien, Pakistan & Weltkricket",
      it: "India, Pakistan e Cricket Mondiale",
      nl: "India, Pakistan & Wereldcricket",
      pl: "Indie, Pakistan i krykiet światowy",
      tr: "Hindistan, Pakistan ve Dünya Kriket",
    },
    tagline: {
      fr: "Star Plus, Sony, Zee TV, Geo TV, ARY, Willow & Star Sports Cricket + Bollywood VOD.",
      en: "Star Plus, Sony, Zee TV, Geo TV, ARY, Willow & Star Sports Cricket + Bollywood VOD.",
      es: "Star Plus, Sony, Zee TV, Geo TV, ARY, Willow & Star Sports Cricket + Bollywood VOD.",
      pt: "Star Plus, Sony, Zee TV, Geo TV, ARY, Willow & Star Sports Cricket + Bollywood VOD.",
      ar: "Star Plus و Sony و Zee TV و Geo TV و ARY وقنوات الكريكيت العالمية وبوليوود.",
      ja: "Star Plus、Sony、Zee TV、Geo TV、ARY、Willow・Star Sports + ボリウッドVOD。",
      zh: "Star Plus、Sony、Zee TV、Geo TV、ARY、Willow 与 Star Sports 板球及宝莱坞点播。",
      ru: "Star Plus, Sony, Zee TV, Geo TV, ARY, Willow и Star Sports Cricket + Болливуд VOD.",
      de: "Star Plus, Sony, Zee TV, Geo TV, ARY, Willow & Star Sports Cricket + Bollywood VOD.",
      it: "Star Plus, Sony, Zee TV, Geo TV, ARY, Willow & Star Sports Cricket + Bollywood VOD.",
      nl: "Star Plus, Sony, Zee TV, Geo TV, ARY, Willow & Star Sports Cricket + Bollywood VOD.",
      pl: "Star Plus, Sony, Zee TV, Geo TV, ARY, Willow i Star Sports Cricket + Bollywood VOD.",
      tr: "Star Plus, Sony, Zee TV, Geo TV, ARY, Willow ve Star Sports Cricket + Bollywood VOD.",
    },
    packagesCount: 10,
    vodCount: 26,
    highlights: ["World Cricket PPV", "Star Plus & Sony TV", "Zee TV & Colors", "Geo TV & ARY Digital", "Bollywood & Bengali VOD"],
    channelGroups: [
      {
        category: CAT_GENERAL,
        channels: ["Star Plus", "Sony Entertainment", "Zee TV", "Colors TV", "SAB TV", "Geo Entertainment", "ARY Digital", "Hum TV", "Sun TV"],
      },
      {
        category: CAT_SPORTS,
        channels: ["Star Sports 1-3", "Willow Cricket", "Ten Sports", "PTV Sports", "A Sports", "Sony Six", "World Cricket PPV"],
      },
      {
        category: CAT_CINEMA,
        channels: ["Star Gold", "Sony Max", "Zee Cinema", "&pictures", "B4U Movies", "Netflix 24/7"],
      },
      {
        category: CAT_NEWS_KIDS,
        channels: ["Aaj Tak", "NDTV", "Geo News", "ARY News", "Discovery India", "Pogo", "Nick India"],
      },
    ],
    localVodHighlights: ["India / Bollywood VOD", "Pakistan VOD", "Bengali VOD", "English VOD"],
  },
  {
    id: "asia",
    panelName: "Asie",
    flag: "🇯🇵",
    flagCodes: ["jp", "kr", "cn", "ph"],
    region: "africa_asia",
    defaultLangs: ["en", "ja", "zh"],
    localePrefixes: ["ja", "ko", "zh", "vi", "th", "tl", "ms", "id"],
    name: {
      fr: "Asie (Japon, Corée, Chine, SEA)",
      en: "Asia (Japan, Korea, China, SEA)",
      es: "Asia (Japón, Corea, China, SEA)",
      pt: "Ásia (Japão, Coreia, China, SEA)",
      ar: "آسيا (اليابان، كوريا، الصين، شرق آسيا)",
      ja: "アジア（日本・韓国・中国・東南アジア）",
      zh: "亚洲（中国、日本、韩国与东南亚）",
      ru: "Азия (Япония, Корея, Китай, ЮВА)",
      de: "Asien (Japan, Korea, China, SEA)",
      it: "Asia (Giappone, Corea, Cina, SEA)",
      nl: "Azië (Japan, Korea, China, SEA)",
      pl: "Azja (Japonia, Korea, Chiny, SEA)",
      tr: "Asya (Japonya, Kore, Çin, GDA)",
    },
    tagline: {
      fr: "Japon, Corée du Sud, Chine, Hong Kong, Taïwan, Philippines, Vietnam, Thaïlande, Malaisie & Singapour.",
      en: "Japan, South Korea, China, Hong Kong, Taiwan, Philippines, Vietnam, Thailand, Malaysia & Singapore.",
      es: "Japón, Corea del Sur, China, Hong Kong, Taiwán, Filipinas, Vietnam, Tailandia y Singapur.",
      pt: "Japão, Coreia do Sul, China, Hong Kong, Taiwan, Filipinas, Vietnã, Tailândia e Singapura.",
      ar: "اليابان وكوريا الجنوبية والصين وهونغ كونغ وتايوان والفلبين وفيتنام وتايلاند وماليزيا وسنغافورة.",
      ja: "日本、韓国、中国、香港、台湾、フィリピン、ベトナム、タイ、マレーシア、シンガポール。",
      zh: "覆盖中国内地、中国香港、中国台湾、日本、韩国、菲律宾、越南、泰国、马来西亚及新加坡。",
      ru: "Япония, Южная Корея, Китай, Гонконг, Тайвань, Филиппины, Вьетнам, Таиланд, Малайзия и Сингапур.",
      de: "Japan, Südkorea, China, Hongkong, Taiwan, Philippinen, Vietnam, Thailand, Malaysia & Singapur.",
      it: "Giappone, Corea del Sud, Cina, Hong Kong, Taiwan, Filippine, Vietnam, Thailandia, Malesia e Singapore.",
      nl: "Japan, Zuid-Korea, China, Hongkong, Taiwan, Filipijnen, Vietnam, Thailand, Maleisië & Singapore.",
      pl: "Japonia, Korea Płd., Chiny, Hongkong, Tajwan, Filipiny, Wietnam, Tajlandia, Malezja i Singapur.",
      tr: "Japonya, Güney Kore, Çin, Hong Kong, Tayvan, Filipinler, Vietnam, Tayland, Malezya ve Singapur.",
    },
    packagesCount: 15,
    vodCount: 28,
    highlights: ["NHK & Fuji TV", "KBS / MBC / SBS / tvN", "CCTV & TVB HK", "ABS-CBN & GMA", "K-Drama & Anime VOD"],
    channelGroups: [
      {
        category: CAT_GENERAL,
        channels: ["NHK", "Fuji TV", "TBS Japan", "KBS 1-2", "MBC Korea", "SBS", "tvN", "CCTV 1-6", "TVB Jade", "ABS-CBN", "GMA", "VTV"],
      },
      {
        category: CAT_SPORTS,
        channels: ["J Sports", "SPOTV", "Astro SuperSport", "beIN Sports Asia", "CCTV-5", "Sport On Air 8K"],
      },
      {
        category: CAT_CINEMA,
        channels: ["WOWOW", "OCN", "Celestial Movies", "Star Chinese Movies", "Cinema One", "Netflix 24/7"],
      },
      {
        category: CAT_NEWS_KIDS,
        channels: ["NHK World", "Arirang", "CNA Singapore", "Animax", "Crunchyroll Anime"],
      },
    ],
    localVodHighlights: ["Asia Movies & Series (Multi-Subs)", "Japanese & Anime VOD", "China & Philippines VOD"],
  },
  {
    id: "oceania",
    panelName: "Australie / Océanie",
    flag: "🇦🇺",
    flagCodes: ["au", "nz"],
    region: "africa_asia",
    defaultLangs: ["en"],
    localePrefixes: ["en-au", "en-nz"],
    name: {
      fr: "Australie & Nouvelle-Zélande",
      en: "Australia & New Zealand",
      es: "Australia y Nueva Zelanda",
      pt: "Austrália e Nova Zelândia",
      ar: "أستراليا ونيوزيلندا",
      ja: "オーストラリア・ニュージーランド",
      zh: "澳大利亚与新西兰",
      ru: "Австралия и Новая Зеландия",
      de: "Australien & Neuseeland",
      it: "Australia e Nuova Zelanda",
      nl: "Australië & Nieuw-Zeeland",
      pl: "Australia i Nowa Zelandia",
      tr: "Avustralya ve Yeni Zelanda",
    },
    tagline: {
      fr: "Fox Sports, Kayo, Optus Sport, Sky Sport NZ, Seven, Nine, Ten + UK & USA inclus.",
      en: "Fox Sports, Kayo, Optus Sport, Sky Sport NZ, Seven, Nine, Ten + UK & USA included.",
      es: "Fox Sports, Kayo, Optus Sport, Sky Sport NZ, Seven, Nine, Ten + UK y EE.UU.",
      pt: "Fox Sports, Kayo, Optus Sport, Sky Sport NZ, Seven, Nine, Ten + UK e EUA.",
      ar: "Fox Sports و Kayo و Optus Sport و Sky Sport NZ مع قنوات بريطانيا وأمريكا.",
      ja: "Fox Sports、Kayo、Optus Sport、Sky Sport NZ、Seven、Nine、Ten + 英米込み。",
      zh: "Fox Sports、Kayo、Optus Sport、Sky Sport NZ、Seven、Nine、Ten 及英美频道。",
      ru: "Fox Sports, Kayo, Optus Sport, Sky Sport NZ, Seven, Nine, Ten + каналы UK и США.",
      de: "Fox Sports, Kayo, Optus Sport, Sky Sport NZ, Seven, Nine, Ten + UK & USA inklusive.",
      it: "Fox Sports, Kayo, Optus Sport, Sky Sport NZ, Seven, Nine, Ten + UK e USA inclusi.",
      nl: "Fox Sports, Kayo, Optus Sport, Sky Sport NZ, Seven, Nine, Ten + VK & VS inbegrepen.",
      pl: "Fox Sports, Kayo, Optus Sport, Sky Sport NZ, Seven, Nine, Ten + UK i USA.",
      tr: "Fox Sports, Kayo, Optus Sport, Sky Sport NZ, Seven, Nine, Ten + İngiltere ve ABD dahil.",
    },
    packagesCount: 13,
    vodCount: 23,
    highlights: ["Fox Sports & Kayo", "Optus & Stan Sport", "Sky Sport NZ", "Cricket & Racing", "UK & USA inclus"],
    channelGroups: [
      {
        category: CAT_GENERAL,
        channels: ["Channel 7", "Channel 9", "Network 10", "ABC AU", "SBS", "Fox8", "TVNZ 1-2", "Three NZ"],
      },
      {
        category: CAT_SPORTS,
        channels: ["Fox Sports 501-507", "Fox League", "Fox Footy", "Fox Cricket", "Optus Sport", "Sky Sport 1-9 NZ", "Horse Racing PPV", "Tennis"],
      },
      {
        category: CAT_CINEMA,
        channels: ["Foxtel Movies Premiere", "Fox Showcase", "HBO", "Prime Video", "Netflix 24/7"],
      },
      {
        category: CAT_NEWS_KIDS,
        channels: ["Sky News Australia", "ABC News", "Discovery AU", "ABC Kids", "Nickelodeon AU"],
      },
    ],
    localVodHighlights: ["English 4K/8K Movies", "All Global Streaming Platforms"],
  },
  {
    id: "world_full",
    panelName: "International (Full)",
    flag: "🌐",
    flagCodes: ["fr", "gb", "us", "ma", "br", "es"],
    region: "world",
    defaultLangs: ["fr", "en", "es", "pt", "ar", "ja", "zh", "ru"],
    localePrefixes: [],
    name: {
      fr: "International Full (Monde Entier)",
      en: "International Full (Worldwide)",
      es: "Internacional Full (Todo el Mundo)",
      pt: "Internacional Full (Mundo Inteiro)",
      ar: "الباقة العالمية الشاملة (كل الدول)",
      ja: "インターナショナルフル（世界各国）",
      zh: "全球全包套餐（世界各国）",
      ru: "Международный Full (Весь мир)",
      de: "International Voll (Weltweit)",
      it: "Internazionale Completo (Mondiale)",
      nl: "Internationaal Vol (Wereldwijd)",
      pl: "Pakiet Międzynarodowy (Cały świat)",
      tr: "Uluslararası Tam Paket (Dünya)",
    },
    tagline: {
      fr: "Accès illimité aux 211 packages Live & 262 catégories VOD de tous les pays (sans adulte).",
      en: "Unlimited access to all 211 Live packages & 262 VOD categories worldwide (family-safe).",
      es: "Acceso ilimitado a los 211 paquetes Live y 262 categorías VOD de todo el mundo.",
      pt: "Acesso ilimitado aos 211 pacotes Live e 262 categorias VOD do mundo inteiro.",
      ar: "وصول غير محدود لجميع القنوات العالمية (211 باقة) ومكتبة الأفلام (262 قسم) بدون محتوى للكبار.",
      ja: "世界211のライブパッケージ＆262のVODカテゴリーへ無制限アクセス（ファミリー安心）。",
      zh: "畅享全球 211 个直播频道包与 262 个点播分类，无限制观看（家庭安全无成人内容）。",
      ru: "Неограниченный доступ ко всем 211 Live-пакетам и 262 категориям VOD со всего мира (без 18+).",
      de: "Unbegrenzter Zugang zu allen 211 Live-Paketen und 262 VOD-Kategorien weltweit (familienfreundlich).",
      it: "Accesso illimitato a tutti i 211 pacchetti Live e 262 categorie VOD in tutto il mondo (adatto alle famiglie).",
      nl: "Onbeperkte toegang tot alle 211 Live-pakketten en 262 VOD-categorieën wereldwijd (gezinsvriendelijk).",
      pl: "Nieograniczony dostęp do 211 pakietów Live i 262 kategorii VOD (bez treści 18+).",
      tr: "Dünya genelinde 211 Canlı pakete ve 262 VOD kategorisine sınırsız erişim (aile dostu).",
    },
    packagesCount: 211,
    vodCount: 262,
    highlights: ["Tous les pays inclus", "211 Packages Live", "262 Catégories VOD", "Sports 8K/4K Monde", "Sans contenu adulte"],
    channelGroups: [
      {
        category: CAT_GENERAL,
        channels: ["France / Belgique / Suisse", "UK / USA / Canada", "Maghreb & Moyen-Orient", "Espagne / Portugal / Italie", "Allemagne / Pays-Bas / Nordics", "Brésil / Latino / Asie / Afrique"],
      },
      {
        category: CAT_SPORTS,
        channels: ["beIN Sports 8K/4K", "Canal+ Sport", "Sky Sports", "DAZN", "TNT Sports", "ESPN", "Movistar", "Sport TV", "Premiere FC", "UEFA & PPV"],
      },
      {
        category: CAT_CINEMA,
        channels: ["Netflix 4K Dolby Vision", "Disney+ 4K", "Prime Video", "Apple TV+", "HBO Max 4K", "Paramount+", "Shahid VIP", "OSN+", "Box Office 8K"],
      },
      {
        category: CAT_NEWS_KIDS,
        channels: ["Toutes les chaînes Infos", "Documentaires 4K", "Chaînes Enfants Monde", "Animes & Crunchyroll", "Musique & Radios"],
      },
    ],
    localVodHighlights: ["Toutes les langues (FR, EN, ES, PT, AR, DE, IT, TR...)", "262 catégories Films & Séries", "8K & 4K Dolby Vision"],
  },
];

export function detectDefaultBouquetId(lang: PanelLang, browserLocale?: string): string {
  const loc = (browserLocale || "").toLowerCase().trim();
  if (loc) {
    // Exact prefix match first (e.g. fr-ca -> canada, pt-br -> brazil, ar-ma -> maghreb)
    const exact = VIP_BOUQUETS.find((b) =>
      b.localePrefixes.some((p) => p.includes("-") && loc.startsWith(p))
    );
    if (exact) return exact.id;
    // Language-only prefix match (e.g. de -> germany, it -> italy, tr -> turkey)
    const langPrefix = loc.split("-")[0];
    const loose = VIP_BOUQUETS.find((b) => b.localePrefixes.includes(langPrefix));
    if (loose) return loose.id;
  }
  switch (lang) {
    case "en":
      return "uk";
    case "es":
      return "spain";
    case "pt":
      return "brazil";
    case "ar":
      return "maghreb";
    case "ja":
    case "zh":
      return "asia";
    case "ru":
      return "eastern_europe";
    case "fr":
    default:
      return "france";
  }
}

export function getBouquetById(id: string): VipBouquet | undefined {
  return VIP_BOUQUETS.find((b) => b.id === id);
}

export function getPlanById(id: VipPlanId): VipPlan | undefined {
  return VIP_PLANS.find((p) => p.id === id);
}

export const ADULT_ADDON_CENTS: Record<VipPlanId, number> = {
  sub_1m: 399, // +3,99 € for 1 month
  sub_3m: 799, // +7,99 € for 3 months
  sub_6m: 1199, // +11,99 € for 6 months
  sub_12m: 1999, // +19,99 € for 1 year
};

export function formatEurFromCents(cents: number): string {
  if (cents <= 0) return "0 €";
  if (cents % 100 === 0) return `${cents / 100} €`;
  return `${(cents / 100).toFixed(2).replace(".", ",")} €`;
}

export function computeVipPricing(params: {
  bouquetId: string;
  planId: VipPlanId;
  includeAdult?: boolean;
}): {
  baseCents: number;
  publicBaseCents: number;
  adultCents: number;
  totalCents: number;
  publicTotalCents: number;
  savingsCents: number;
  discountPercent: number;
  baseDisplay: string;
  publicBaseDisplay: string;
  adultDisplay: string;
  totalDisplay: string;
  publicTotalDisplay: string;
  savingsDisplay: string;
  monthlyHint: string | null;
} {
  const isWorldFull = params.bouquetId === "world_full";
  let baseCents = 0;
  let publicBaseCents = 0;
  if (params.planId === "sub_1m") {
    baseCents = isWorldFull ? 1999 : 1499;
    publicBaseCents = isWorldFull ? 2499 : 1999;
  } else if (params.planId === "sub_3m") {
    baseCents = isWorldFull ? 4499 : 3499;
    publicBaseCents = isWorldFull ? 5499 : 4499;
  } else if (params.planId === "sub_6m") {
    baseCents = isWorldFull ? 6999 : 5499;
    publicBaseCents = isWorldFull ? 8999 : 6999;
  } else if (params.planId === "sub_12m") {
    baseCents = isWorldFull ? 12999 : 8999;
    publicBaseCents = isWorldFull ? 16999 : 11999;
  }

  const adultCents = params.includeAdult ? ADULT_ADDON_CENTS[params.planId] : 0;
  const totalCents = baseCents + adultCents;
  const publicTotalCents = publicBaseCents + adultCents;
  const savingsCents = Math.max(0, publicBaseCents - baseCents);
  const discountPercent =
    publicBaseCents > 0 ? Math.round((savingsCents / publicBaseCents) * 100) : 0;

  let monthlyHint: string | null = null;
  if (params.planId === "sub_1m") {
    monthlyHint = `${(totalCents / 100).toFixed(2).replace(".", ",")} €/mois`;
  } else if (params.planId === "sub_3m") {
    monthlyHint = `${(totalCents / 300).toFixed(2).replace(".", ",")} €/mois`;
  } else if (params.planId === "sub_6m") {
    monthlyHint = `${(totalCents / 600).toFixed(2).replace(".", ",")} €/mois`;
  } else if (params.planId === "sub_12m") {
    monthlyHint = `${(totalCents / 1200).toFixed(2).replace(".", ",")} €/mois`;
  }

  return {
    baseCents,
    publicBaseCents,
    adultCents,
    totalCents,
    publicTotalCents,
    savingsCents,
    discountPercent,
    baseDisplay: formatEurFromCents(baseCents),
    publicBaseDisplay: formatEurFromCents(publicBaseCents),
    adultDisplay: formatEurFromCents(adultCents),
    totalDisplay: formatEurFromCents(totalCents),
    publicTotalDisplay: formatEurFromCents(publicTotalCents),
    savingsDisplay: formatEurFromCents(savingsCents),
    monthlyHint,
  };
}

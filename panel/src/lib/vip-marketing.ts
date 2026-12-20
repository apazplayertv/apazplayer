import type { PanelLang } from "./i18n";

export interface UniverseCardData {
  id: string;
  image: string;
  badge: Record<PanelLang, string>;
  title: Record<PanelLang, string>;
  description: Record<PanelLang, string>;
  tags: string[];
  accent: string;
}

export interface VipMarketingCopy {
  heroCtaTrial: string;
  heroCtaBrowse: string;
  stats: Array<{ value: string; label: string }>;
  universesTitle: string;
  universesSub: string;
  savingsBadge: string;
  savingsTitle: string;
  savingsSub: string;
  savingsOldLabel: string;
  savingsOldPrice: string;
  savingsWorldOldPrice: string;
  savingsNewLabel: string;
  savingsWorldNewLabel: string;
  savingsNewPrice: string;
  savingsWorldNewPrice: string;
  savingsNewNote: string;
  savingsWorldNewNote: string;
  devicesTitle: string;
  testimonialsTitle: string;
  testimonialsSub: string;
  testimonials: Array<{ name: string; location: string; flagCode: string; quote: string }>;
  faqTitle: string;
  faqs: Array<{ q: string; a: string }>;
}

export const UNIVERSE_CARDS: UniverseCardData[] = [
  {
    id: "sports",
    image: "/vip/universe-sports.jpg",
    badge: {
      fr: "4K / 8K · 60 FPS",
      en: "4K / 8K · 60 FPS",
      es: "4K / 8K · 60 FPS",
      pt: "4K / 8K · 60 FPS",
      ar: "4K / 8K · 60 إطار",
      ja: "4K / 8K · 60 FPS",
      zh: "4K / 8K · 60 帧",
      ru: "4K / 8K · 60 FPS",
    },
    title: {
      fr: "Sport Live & Grands Matchs",
      en: "Live Sports & Big Matches",
      es: "Deportes en Vivo y PPV",
      pt: "Esportes ao Vivo e PPV",
      ar: "الرياضة المباشرة والبطولات",
      ja: "ライブスポーツ・注目試合",
      zh: "体育直播与焦点赛事",
      ru: "Спорт онлайн и главные матчи",
    },
    description: {
      fr: "Ligue des Champions, Premier League, Ligue 1, NBA, F1, UFC & Tennis en direct sans coupure.",
      en: "Champions League, Premier League, NFL, NBA, F1, UFC & Tennis live with Anti-Freeze.",
      es: "Champions League, LaLiga, Premier, NBA, F1, UFC y Tenis en vivo sin cortes.",
      pt: "Champions League, Brasileirão, Premier, NBA, F1, UFC e Tênis ao vivo sem travar.",
      ar: "دوري الأبطال، الدوري الإنجليزي، الإسباني، الفورمولا 1 و UFC بث مباشر بدون تقطيع.",
      ja: "チャンピオンズリーグ、プレミアリーグ、NBA、F1、UFC、テニスをアンチフリーズで生中継。",
      zh: "欧冠、英超、NBA、F1、UFC 及网球赛事防卡顿高清直播。",
      ru: "Лига чемпионов, АПЛ, НБА, Ф1, UFC и теннис в прямом эфире с защитой от зависаний.",
    },
    tags: ["Canal+ Foot", "beIN 8K", "Sky Sports", "DAZN", "ESPN"],
    accent: "from-emerald-400/25 to-cyan-500/15 border-emerald-400/40 text-emerald-200",
  },
  {
    id: "cinema",
    image: "/vip/universe-cinema.jpg",
    badge: {
      fr: "Dolby Vision & 8K",
      en: "Dolby Vision & 8K",
      es: "Dolby Vision y 8K",
      pt: "Dolby Vision e 8K",
      ar: "Dolby Vision و 8K",
      ja: "Dolby Vision & 8K",
      zh: "杜比视界 & 8K",
      ru: "Dolby Vision и 8K",
    },
    title: {
      fr: "Cinéma & Blockbusters",
      en: "Cinema & Blockbusters",
      es: "Cine y Estrenos 8K",
      pt: "Cinema e Lançamentos 8K",
      ar: "أحدث الأفلام والسينما",
      ja: "映画・最新超大作",
      zh: "院线大片与经典影库",
      ru: "Кино и блокбастеры",
    },
    description: {
      fr: "Les derniers films à peine sortis en salle, en 4K HDR & 8K, VF, VOSTFR et multi-audio.",
      en: "Latest box-office hits and classics in 4K HDR & 8K with multi-audio & subtitles.",
      es: "Últimos estrenos de cine en 4K HDR y 8K con audio múltiple y subtítulos.",
      pt: "Últimos lançamentos do cinema em 4K HDR e 8K dublados e legendados.",
      ar: "أحدث أفلام البوكس أوفيس بجودة 4K و 8K مترجمة ومدبلجة.",
      ja: "最新の話題作から名作まで4K HDR & 8K、マルチ音声・字幕対応。",
      zh: "最新院线热片与经典佳作，支持 4K HDR 与 8K 画质、多音轨及多语字幕。",
      ru: "Свежие кинопремьеры и классика в 4K HDR и 8K с несколькими аудиодорожками и субтитрами.",
    },
    tags: ["8K Movies", "Box Office", "Canal+ Cinéma", "Marvel", "BluRay"],
    accent: "from-amber-400/25 to-orange-500/15 border-amber-400/40 text-amber-200",
  },
  {
    id: "series",
    image: "/vip/universe-series.jpg",
    badge: {
      fr: "Mises à jour quotidiennes",
      en: "Updated Daily",
      es: "Actualizado cada día",
      pt: "Atualizado todo dia",
      ar: "تحديث يومي",
      ja: "毎日更新",
      zh: "每日更新",
      ru: "Обновляется ежедневно",
    },
    title: {
      fr: "Séries & Plateformes VOD",
      en: "Series & Streaming VOD",
      es: "Series y Plataformas VOD",
      pt: "Séries e Plataformas VOD",
      ar: "المسلسلات ومنصات VOD",
      ja: "シリーズ・VODプラットフォーム",
      zh: "热门剧集与流媒体点播",
      ru: "Сериалы и VOD-платформы",
    },
    description: {
      fr: "Toutes vos séries cultes et nouveautés Netflix, Disney+, Prime Video, Apple TV+, HBO Max & Shahid.",
      en: "All trending series from Netflix, Disney+, Prime Video, Apple TV+, HBO Max & Paramount+.",
      es: "Todas las series de Netflix, Disney+, Prime Video, Apple TV+, HBO Max y Paramount+.",
      pt: "Todas as séries da Netflix, Disney+, Prime Video, Apple TV+, HBO Max e Paramount+.",
      ar: "جميع مسلسلات Netflix و Disney+ و Prime و Apple TV+ و HBO Max وشاهد VIP.",
      ja: "Netflix、Disney+、Prime Video、Apple TV+、HBO Max、Paramount+の人気シリーズを網羅。",
      zh: "汇聚 Netflix、Disney+、Prime Video、Apple TV+、HBO Max 与 Paramount+ 全网热剧。",
      ru: "Все хиты Netflix, Disney+, Prime Video, Apple TV+, HBO Max и Paramount+ в одном месте.",
    },
    tags: ["Netflix 4K", "Disney+", "Prime Video", "Apple TV+", "HBO Max"],
    accent: "from-[#40baff]/25 to-[#4870f4]/15 border-[#40baff]/40 text-[#c8f4ff]",
  },
  {
    id: "family",
    image: "/vip/universe-family.jpg",
    badge: {
      fr: "100 % Familial",
      en: "100% Family Safe",
      es: "100 % Familiar",
      pt: "100% Familiar",
      ar: "آمن للعائلة 100%",
      ja: "100% ファミリー安心",
      zh: "100% 家庭安全",
      ru: "100% для всей семьи",
    },
    title: {
      fr: "Famille, Jeunesse & Docs",
      en: "Family, Kids & Docs",
      es: "Familia, Infantil y Docs",
      pt: "Família, Infantil e Docs",
      ar: "العائلة والأطفال والوثائقيات",
      ja: "ファミリー・キッズ・ドキュメンタリー",
      zh: "亲子、动漫与纪录片",
      ru: "Семья, дети и документалистика",
    },
    description: {
      fr: "Dessins animés, mangas Crunchyroll, documentaires 4K National Geographic & Discovery, sans contenu adulte.",
      en: "Cartoons, Crunchyroll anime, 4K National Geographic & Discovery documentaries, family-safe.",
      es: "Dibujos animados, anime Crunchyroll y documentales 4K Nat Geo y Discovery, sin adultos.",
      pt: "Desenhos, animes Crunchyroll e documentários 4K Nat Geo e Discovery, sem conteúdo adulto.",
      ar: "أفلام ومسلسلات الأطفال والأنمي وناشيونال جيوغرافيك بدون أي محتوى للكبار.",
      ja: "アニメ・Crunchyroll、4K National Geographic・Discoveryのドキュメンタリーを安心して楽しめます。",
      zh: "精选动画、Crunchyroll 番剧、4K 国家地理与探索频道纪录片，绿色健康无成人内容。",
      ru: "Мультфильмы, аниме Crunchyroll, документальные фильмы 4K National Geographic и Discovery без контента 18+.",
    },
    tags: ["Disney", "Crunchyroll", "Nat Geo 4K", "Discovery+", "Kids"],
    accent: "from-[#7dede5]/25 to-teal-500/15 border-[#7dede5]/40 text-[#7dede5]",
  },
];

export const VIP_MARKETING: Record<PanelLang, VipMarketingCopy> = {
  fr: {
    heroCtaTrial: "Voir les offres (dès 14,99 €)",
    heroCtaBrowse: "Explorer mon pays",
    stats: [
      { value: "+20 000", label: "Chaînes Live Monde" },
      { value: "+80 000", label: "Films & Séries VOD 4K/8K" },
      { value: "99,9 %", label: "Stabilité Anti-Freeze" },
      { value: "Sous 24h", label: "Activation rapide dans la journée" },
    ],
    universesTitle: "Tout le divertissement réuni dans une seule interface",
    universesSub: "Sport en direct, cinéma 8K, séries à la demande et contenus famille — sans changer d'application.",
    savingsBadge: "Pourquoi payer 5 abonnements ?",
    savingsTitle: "Divisez votre budget TV & Streaming par 10",
    savingsSub: "Plus besoin de cumuler sports, cinéma et plateformes séparées : tout est inclus dans votre bouquet pays sur ApazPlayer.",
    savingsOldLabel: "Abonnements séparés (Sport + Ciné + VOD)",
    savingsOldPrice: "100+ € / mois",
    savingsWorldOldPrice: "200+ € / mois",
    savingsNewLabel: "Votre bouquet complet ApazPlayer VIP",
    savingsWorldNewLabel: "Pack International Full (Monde Entier)",
    savingsNewPrice: "dès 7,50 € / mois",
    savingsWorldNewPrice: "dès 10,83 € / mois",
    savingsNewNote: "Soit 89,99 € / an · Sans prélèvement auto · Formules 1, 3, 6 ou 12 mois",
    savingsWorldNewNote: "Soit 129,99 € / an · Tous les pays du monde (211 Live + 262 VOD) · Sans engagement",
    devicesTitle: "Compatible avec tous vos écrans",
    testimonialsTitle: "Ils profitent déjà de leur bouquet chaque jour",
    testimonialsSub: "Des membres actifs en Europe, Amérique du Nord et au Maghreb.",
    testimonials: [
      {
        name: "Mehdi R.",
        location: "Lyon, France",
        flagCode: "fr",
        quote: "J'ai testé 24h sur ma Samsung TV pour un match de Ligue des Champions : zéro coupure en 4K. J'ai pris l'abonnement 1 an dans la foulée.",
      },
      {
        name: "Karim B.",
        location: "Casablanca, Maroc",
        flagCode: "ma",
        quote: "Le bouquet Maghreb a tout : 2M, beIN 8K, Shahid et même toutes les chaînes françaises. Activation ultra rapide sur mon adresse MAC.",
      },
      {
        name: "Marc-Antoine L.",
        location: "Montréal, Canada",
        flagCode: "ca",
        quote: "Enfin un bouquet bilingue avec RDS, TVA Sports, TSN et toute la VOD Québec + Netflix/Disney+ au même endroit. Top qualité.",
      },
      {
        name: "Nicolas D.",
        location: "Bruxelles, Belgique",
        flagCode: "be",
        quote: "Installé sur ma PS5 et ma LG TV en 2 minutes avec la MAC. Toutes les chaînes belges, françaises et le foot en UHD sans aucun lag.",
      },
      {
        name: "Youssef T.",
        location: "Tunis, Tunisie",
        flagCode: "tn",
        quote: "El Hiwar, Watania, beIN Sports et les derniers films Netflix 4K. Le support répond super vite, je recommande à 100 %.",
      },
      {
        name: "Julien M.",
        location: "Genève, Suisse",
        flagCode: "ch",
        quote: "J'ai pris le pack International Full pour toute la famille : RTS, Canal+, Sky Sports et plus de 80 000 films et séries. Impeccable.",
      },
    ],
    faqTitle: "Questions fréquentes avant de démarrer",
    faqs: [
      {
        q: "Puis-je commencer par 1 mois avant de prendre 1 an ?",
        a: "Oui, nos formules sont 100 % sans engagement ni renouvellement automatique. Vous pouvez démarrer avec 1 mois (14,99 €) ou 3 mois (34,99 €), puis passer sur 6 mois ou 1 an quand vous le souhaitez.",
      },
      {
        q: "Y a-t-il un renouvellement automatique après 6 mois ou 1 an ?",
        a: "Jamais. Vous payez une seule fois (54,99 € pour 6 mois ou 89,99 € pour 1 an). Aucun prélèvement caché ni reconduction tacite.",
      },
      {
        q: "Quelle connexion internet faut-il pour profiter de la 4K ?",
        a: "Une connexion fibre ou 4G/5G classique (20 Mbps minimum pour la 4K, 10 Mbps pour le Full HD) suffit largement grâce à nos serveurs Anti-Freeze.",
      },
      {
        q: "Puis-je changer de bouquet pays plus tard ?",
        a: "Oui ! Avec l'abonnement 1 An, le changement ou l'ajustement de bouquet est offert sur simple demande au support 7j/7.",
      },
    ],
  },
  en: {
    heroCtaTrial: "View plans (from €14.99)",
    heroCtaBrowse: "Explore my country",
    stats: [
      { value: "20,000+", label: "Worldwide Live Channels" },
      { value: "80,000+", label: "4K/8K Movies & Series" },
      { value: "99.9%", label: "Anti-Freeze Uptime" },
      { value: "Same Day", label: "Fast same-day MAC activation" },
    ],
    universesTitle: "All your entertainment in one seamless experience",
    universesSub: "Live sports, 8K cinema, trending series, and family documentaries — all inside ApazPlayer.",
    savingsBadge: "Why pay for 5+ subscriptions?",
    savingsTitle: "Cut your TV & Streaming bill by 90%",
    savingsSub: "Stop juggling separate sports, movie, and streaming plans: get everything in one country bouquet on your MAC.",
    savingsOldLabel: "Separate subscriptions (Sports + Cinema + VOD)",
    savingsOldPrice: "€100+ / mo",
    savingsWorldOldPrice: "€200+ / mo",
    savingsNewLabel: "Your complete ApazPlayer VIP bouquet",
    savingsWorldNewLabel: "International Full Pack (Worldwide)",
    savingsNewPrice: "from €7.50 / mo",
    savingsWorldNewPrice: "from €10.83 / mo",
    savingsNewNote: "€89.99 / year · No auto-renewal · 1, 3, 6 or 12-month plans",
    savingsWorldNewNote: "€129.99 / year · All countries worldwide (211 Live + 262 VOD) · No commitment",
    devicesTitle: "Works on every screen in your home",
    testimonialsTitle: "Loved by members worldwide",
    testimonialsSub: "Active subscribers across the UK, US, Canada, Europe & MENA.",
    testimonials: [
      {
        name: "James T.",
        location: "Manchester, UK",
        flagCode: "gb",
        quote: "Started with the 1-month plan on my LG TV for Premier League weekend — crystal-clear UHD and zero buffering. Upgraded to the 1-year plan right away.",
      },
      {
        name: "Marc-Antoine L.",
        location: "Montreal, Canada",
        flagCode: "ca",
        quote: "Having TSN, Sportsnet, RDS, plus all Netflix/Disney+/Apple TV+ VOD on one app is unbeatable. Activated on my MAC the very same day.",
      },
      {
        name: "David K.",
        location: "Austin, USA",
        flagCode: "us",
        quote: "NFL RedZone, ESPN, HBO and all 4K movies running super smoothly on my Android TV. Great support too.",
      },
      {
        name: "Liam O.",
        location: "Sydney, Australia",
        flagCode: "au",
        quote: "Fox Sports, Optus Sport, UK & US channels all in one place with smooth 4K streams. Best value I've found.",
      },
      {
        name: "Sarah W.",
        location: "London, UK",
        flagCode: "gb",
        quote: "Loved that there's a free 24h test with no card needed. My whole family uses it for movies, kids shows, and Sky Sports.",
      },
      {
        name: "Omar H.",
        location: "Dubai, UAE",
        flagCode: "ae",
        quote: "Took the International Full pack — UK, US, Arabic & European channels all work flawlessly on my Samsung TV.",
      },
    ],
    faqTitle: "Frequently asked questions",
    faqs: [
      {
        q: "Is the 24-hour trial really free with no credit card?",
        a: "Yes, 100% free with zero commitment. Pick your country bouquet, enter your ApazPlayer MAC address, and test everything for 24 hours.",
      },
      {
        q: "Is there any automatic renewal after 6 months or 1 year?",
        a: "Never. It's a one-time payment (€54.99 for 6 months or €89.99 for 1 year) with no hidden recurring charges.",
      },
      {
        q: "What internet speed do I need for 4K streaming?",
        a: "A standard broadband or 4G/5G connection (20 Mbps for 4K, 10 Mbps for Full HD) is more than enough with our Anti-Freeze servers.",
      },
      {
        q: "Can I switch my country bouquet later?",
        a: "Yes! On the 1-Year plan, switching or adjusting your bouquet is free anytime via our 7/7 support.",
      },
    ],
  },
  es: {
    heroCtaTrial: "Ver planes (desde 14,99 €)",
    heroCtaBrowse: "Explorar mi país",
    stats: [
      { value: "+20.000", label: "Canales en Vivo" },
      { value: "+80.000", label: "Películas y Series 4K/8K" },
      { value: "99,9 %", label: "Estabilidad Anti-Freeze" },
      { value: "En el día", label: "Activación rápida el mismo día" },
    ],
    universesTitle: "Todo el entretenimiento en una sola interfaz",
    universesSub: "Deportes en vivo, estrenos 8K, series bajo demanda y contenido familiar sin cambiar de app.",
    savingsBadge: "¿Por qué pagar 5 suscripciones?",
    savingsTitle: "Ahorra hasta un 90 % cada mes",
    savingsSub: "Todo tu deporte, cine y plataformas VOD reunidos en tu paquete de país directamente en ApazPlayer.",
    savingsOldLabel: "Suscripciones separadas (Deporte + Cine + VOD)",
    savingsOldPrice: "100+ € / mes",
    savingsWorldOldPrice: "200+ € / mes",
    savingsNewLabel: "Tu paquete completo ApazPlayer VIP",
    savingsWorldNewLabel: "Pack Internacional Full (Todo el Mundo)",
    savingsNewPrice: "desde 7,50 € / mes",
    savingsWorldNewPrice: "desde 10,83 € / mes",
    savingsNewNote: "89,99 € / año · Sin renovación automática · Planes de 1, 3, 6 o 12 meses",
    savingsWorldNewNote: "129,99 € / año · Todos los países (211 Live + 262 VOD) · Sin compromiso",
    devicesTitle: "Compatible con todas tus pantallas",
    testimonialsTitle: "Opiniones de nuestros miembros",
    testimonialsSub: "Clientes activos en España, Latinoamérica, Europa y Norteamérica.",
    testimonials: [
      {
        name: "Carlos M.",
        location: "Madrid, España",
        flagCode: "es",
        quote: "Probé 24h en mi Smart TV para LaLiga y la Champions: imagen 4K brutal sin un solo corte. Contraté el año entero.",
      },
      {
        name: "Matías G.",
        location: "Buenos Aires, Argentina",
        flagCode: "ar",
        quote: "ESPN, TyC, TNT Sports y todas las películas y series en español. Activación rapidísima en mi dirección MAC.",
      },
      {
        name: "Sofía R.",
        location: "Ciudad de México",
        flagCode: "mx",
        quote: "Tener Netflix, Disney+, HBO y los canales latinos en la misma app es comodísimo. Excelente soporte.",
      },
      {
        name: "Alejandro P.",
        location: "Bogotá, Colombia",
        flagCode: "co",
        quote: "Activé la prueba de 24h en mi Fire Stick y funcionó perfecto desde el primer minuto. Calidad 4K increíble.",
      },
      {
        name: "Javier L.",
        location: "Barcelona, España",
        flagCode: "es",
        quote: "Movistar, DAZN F1 y miles de películas actualizadas cada día. Sin pagos ocultos ni renovaciones automáticas.",
      },
      {
        name: "Diego V.",
        location: "Miami, USA",
        flagCode: "us",
        quote: "Con el pack Internacional tengo canales de EE.UU., España y Latinoamérica para toda la familia.",
      },
    ],
    faqTitle: "Preguntas frecuentes",
    faqs: [
      {
        q: "¿La prueba de 24 horas es realmente gratis y sin tarjeta?",
        a: "Sí, 100 % gratuita y sin compromiso. Elige tu país, indica tu dirección MAC y prueba todo durante 24h.",
      },
      {
        q: "¿Hay renovación automática después de 6 meses o 1 año?",
        a: "Nunca. Pagas una sola vez (54,99 € por 6 meses o 89,99 € por 1 año) sin cargos recurrentes.",
      },
      {
        q: "¿Qué velocidad de internet necesito para 4K?",
        a: "Con 20 Mbps para 4K (o 10 Mbps para Full HD) funciona perfecto gracias a nuestros servidores Anti-Freeze.",
      },
      {
        q: "¿Puedo cambiar de paquete de país más adelante?",
        a: "Sí, con el plan de 1 Año el cambio de paquete está incluido gratis a través de nuestro soporte 7/7.",
      },
    ],
  },
  pt: {
    heroCtaTrial: "Ver planos (desde 14,99 €)",
    heroCtaBrowse: "Explorar meu país",
    stats: [
      { value: "+20.000", label: "Canais ao Vivo" },
      { value: "+80.000", label: "Filmes e Séries 4K/8K" },
      { value: "99,9%", label: "Estabilidade Anti-Freeze" },
      { value: "No mesmo dia", label: "Ativação rápida no mesmo dia" },
    ],
    universesTitle: "Todo o entretenimento em um só lugar",
    universesSub: "Esportes ao vivo, cinema 8K, séries sob demanda e conteúdo família direto no ApazPlayer.",
    savingsBadge: "Por que pagar 5 assinaturas?",
    savingsTitle: "Economize até 90% todos os meses",
    savingsSub: "Esportes, filmes e plataformas reunidos no pacote do seu país com ativação direta no seu MAC.",
    savingsOldLabel: "Assinaturas separadas (Esporte + Cinema + VOD)",
    savingsOldPrice: "100+ € / mês",
    savingsWorldOldPrice: "200+ € / mês",
    savingsNewLabel: "Seu pacote completo ApazPlayer VIP",
    savingsWorldNewLabel: "Pack Internacional Full (Mundo Inteiro)",
    savingsNewPrice: "a partir de 7,50 € / mês",
    savingsWorldNewPrice: "a partir de 10,83 € / mês",
    savingsNewNote: "89,99 € / ano · Sem renovação automática · Planos de 1, 3, 6 ou 12 meses",
    savingsWorldNewNote: "129,99 € / ano · Todos os países (211 Live + 262 VOD) · Sem compromisso",
    devicesTitle: "Compatível com todas as suas telas",
    testimonialsTitle: "Quem testa, aprova",
    testimonialsSub: "Clientes ativos no Brasil, Portugal, Europa e Américas.",
    testimonials: [
      {
        name: "Rafael S.",
        location: "São Paulo, Brasil",
        flagCode: "br",
        quote: "Testei 24h na minha LG TV com Premiere e SporTV: rodou liso em 4K sem travar. Assinei o plano anual na hora.",
      },
      {
        name: "Tiago F.",
        location: "Lisboa, Portugal",
        flagCode: "pt",
        quote: "Sport TV, DAZN, TVCine e toda a biblioteca Netflix/Disney+ numa única aplicação. Ativação super rápida no MAC.",
      },
      {
        name: "Camila O.",
        location: "Porto, Portugal",
        flagCode: "pt",
        quote: "Muito fácil de usar, qualidade excelente e suporte muito atencioso. Recomendo 100%.",
      },
      {
        name: "Lucas M.",
        location: "Rio de Janeiro, Brasil",
        flagCode: "br",
        quote: "Globo, ESPN Brasil, Telecine e todos os filmes 4K no meu Android TV. Melhor custo-benefício.",
      },
      {
        name: "André C.",
        location: "Paris, França",
        flagCode: "fr",
        quote: "Moro na França e com o pacote Internacional tenho Portugal, Brasil e França tudo no mesmo lugar.",
      },
      {
        name: "Bruno R.",
        location: "Genebra, Suíça",
        flagCode: "ch",
        quote: "Estabilidade impressionante nos jogos da Champions League em 4K. Vale muito a pena o plano de 1 ano.",
      },
    ],
    faqTitle: "Perguntas frequentes",
    faqs: [
      {
        q: "O teste de 24 horas é realmente grátis e sem cartão?",
        a: "Sim, 100% grátis e sem compromisso. Escolha o pacote do seu país, informe o MAC e teste tudo por 24h.",
      },
      {
        q: "Existe renovação automática após 6 meses ou 1 ano?",
        a: "Nunca. Pagamento único (54,99 € por 6 meses ou 89,99 € por 1 ano), sem cobranças escondidas.",
      },
      {
        q: "Qual internet preciso para assistir em 4K?",
        a: "Uma conexão de 20 Mbps para 4K (ou 10 Mbps para Full HD) já garante estabilidade total.",
      },
      {
        q: "Posso trocar o pacote de país depois?",
        a: "Sim! No plano de 1 Ano a troca de pacote é gratuita pelo nosso suporte 7/7.",
      },
    ],
  },
  ar: {
    heroCtaTrial: "عرض الباقات (من 14,99 €)",
    heroCtaBrowse: "استكشف باقة دولتك",
    stats: [
      { value: "+20,000", label: "قناة مباشرة عالمية" },
      { value: "+80,000", label: "فيلم ومسلسل 4K/8K" },
      { value: "99.9%", label: "ثبات بدون تقطيع" },
      { value: "نفس اليوم", label: "تفعيل سريع خلال نفس اليوم" },
    ],
    universesTitle: "كل الترفيه في مكان واحد بجودة فائقة",
    universesSub: "الرياضة المباشرة، أحدث أفلام 8K، مسلسلات المنصات العالمية ومحتوى آمن للعائلة.",
    savingsBadge: "لماذا تدفع لـ 5 اشتراكات؟",
    savingsTitle: "وفّر حتى 90% من مصاريف المشاهدة شهرياً",
    savingsSub: "اجمع الرياضة والأفلام والمنصات العالمية في باقة واحدة مفعّلة مباشرة على جهازك.",
    savingsOldLabel: "اشتراكات منفصلة (رياضة + سينما + منصات)",
    savingsOldPrice: "+100 € / شهرياً",
    savingsWorldOldPrice: "+200 € / شهرياً",
    savingsNewLabel: "باقتك الكاملة ApazPlayer VIP",
    savingsWorldNewLabel: "الباقة العالمية الشاملة (كل الدول)",
    savingsNewPrice: "ابتداءً من 7,50 € / شهرياً",
    savingsWorldNewPrice: "ابتداءً من 10,83 € / شهرياً",
    savingsNewNote: "89,99 € سنوياً · بدون تجديد تلقائي · تجربة 24 ساعة مجاناً",
    savingsWorldNewNote: "129,99 € سنوياً · كل دول العالم (211 باقة + 262 VOD) · تجربة 24 ساعة مجاناً",
    devicesTitle: "متوافق مع جميع شاشاتك",
    testimonialsTitle: "آراء عملائنا حول العالم",
    testimonialsSub: "مشتركون نشطون في المغرب العربي، الشرق الأوسط، أوروبا وكندا.",
    testimonials: [
      {
        name: "كريم ب.",
        location: "الدار البيضاء، المغرب",
        flagCode: "ma",
        quote: "جربت 24 ساعة في مباراة دوري الأبطال على beIN 8K: صفر تقطيع وجودة خيالية. اشتركت سنة كاملة فوراً.",
      },
      {
        name: "يوسف ت.",
        location: "تونس",
        flagCode: "tn",
        quote: "الباقة المغاربية فيها كل القنوات التونسية والمغربية والفرنسية وشاهد ونتفليكس. تفعيل سريع جداً على MAC.",
      },
      {
        name: "فهد ع.",
        location: "دبي، الإمارات",
        flagCode: "ae",
        quote: "أفضل جودة وثبات جربتها، خاصة لقنوات الرياضة والمسلسلات العربية والتركية 4K.",
      },
      {
        name: "أمين ز.",
        location: "الجزائر العاصمة",
        flagCode: "dz",
        quote: "باقة كاملة ممتازة للعائلة مع أحدث الأفلام والمسلسلات وتحديث يومي مستمر.",
      },
      {
        name: "سعود م.",
        location: "الرياض، السعودية",
        flagCode: "sa",
        quote: "شاهد VIP، MBC، beIN 8K وقنوات الرياضة كلها شغالة بسلاسة على تلفاز سامسونج بدون أي تقطيع.",
      },
      {
        name: "مهدي ر.",
        location: "باريس، فرنسا",
        flagCode: "fr",
        quote: "اخترت الباقة العالمية لأشاهد قنوات المغرب العربي وفرنسا وبريطانيا على نفس التطبيق. رائعة!",
      },
    ],
    faqTitle: "الأسئلة الشائعة",
    faqs: [
      {
        q: "هل تجربة 24 ساعة مجانية فعلاً وبدون بطاقة بنكية؟",
        a: "نعم، مجانية 100% وبدون أي التزام. اختر باقة دولتك وأدخل عنوان MAC للتجربة فوراً.",
      },
      {
        q: "هل يوجد تجديد تلقائي بعد 6 أشهر أو سنة؟",
        a: "لا أبداً. الدفع لمرة واحدة فقط (54,99 € لـ 6 أشهر أو 89,99 € لسنة) بدون أي خصم تلقائي.",
      },
      {
        q: "ما سرعة الإنترنت المطلوبة لمشاهدة 4K؟",
        a: "سرعة 20 ميجا لـ 4K (أو 10 ميجا لـ Full HD) كافية تماماً بفضل سيرفرات منع التقطيع.",
      },
      {
        q: "هل يمكنني تغيير باقة الدولة لاحقاً؟",
        a: "نعم، مع اشتراك السنة يمكنك تغيير الباقة مجاناً عبر الدعم الفني المتوفر 7/7.",
      },
    ],
  },
  ja: {
    heroCtaTrial: "プランを見る (14.99 €〜)",
    heroCtaBrowse: "国別パッケージを見る",
    stats: [
      { value: "+20,000", label: "世界のライブチャンネル" },
      { value: "+80,000", label: "4K/8K 映画・シリーズ" },
      { value: "99.9%", label: "アンチフリーズ安定性" },
      { value: "当日対応", label: "迅速なMAC有効化" },
    ],
    universesTitle: "すべてのエンターテインメントを最高画質で1か所に",
    universesSub: "ライブスポーツ、最新8K映画、人気VODシリーズ、ファミリー向けコンテンツまで。",
    savingsBadge: "複数のサブスクを一つに",
    savingsTitle: "毎月の視聴コストを最大90%節約",
    savingsSub: "スポーツ・映画・国際プラットフォームを1つのパッケージでお使いのデバイスに。",
    savingsOldLabel: "個別サブスク合計（スポーツ + 映画 + VOD）",
    savingsOldPrice: "+100 € / 月",
    savingsWorldOldPrice: "+200 € / 月",
    savingsNewLabel: "ApazPlayer VIP フルパッケージ",
    savingsWorldNewLabel: "ワールドフルパッケージ（世界各国）",
    savingsNewPrice: "月額 7.50 €〜 相当",
    savingsWorldNewPrice: "月額 10.83 €〜 相当",
    savingsNewNote: "89.99 €/年 · 自動更新なし · 当日有効化",
    savingsWorldNewNote: "129.99 €/年 · 世界各国 (211パッケージ + 262 VOD)",
    devicesTitle: "あらゆる画面に対応",
    testimonialsTitle: "世界中のメンバーからの声",
    testimonialsSub: "日本・ヨーロッパ・北米・中東のアクティブメンバーにご利用いただいています。",
    testimonials: [
      {
        name: "Kenji T.",
        location: "東京、日本",
        flagCode: "jp",
        quote: "PS5で4Kスポーツ中継を視聴していますが、フリーズなしで驚くほど滑らかです。MAC有効化もその日のうちに完了しました。",
      },
      {
        name: "Yuki S.",
        location: "大阪、日本",
        flagCode: "jp",
        quote: "映画やVODの種類が豊富で、日本語インターフェースも分かりやすいです。自動更新がないのも安心。",
      },
      {
        name: "Alex M.",
        location: "ロンドン、イギリス",
        flagCode: "gb",
        quote: "ワールドパックなら海外のスポーツも日本のチャンネルも1つのアプリで見られて最高です。",
      },
      {
        name: "Lucas D.",
        location: "パリ、フランス",
        flagCode: "fr",
        quote: "家族みんなで4K映画やアニメを楽しんでいます。サポートの返信もとても早かったです。",
      },
      {
        name: "David R.",
        location: "ニューヨーク、アメリカ",
        flagCode: "us",
        quote: "NBAとUFCの中継が60fpsで安定しています。他のプレーヤーより断然快適です。",
      },
      {
        name: "Sora K.",
        location: "福岡、日本",
        flagCode: "jp",
        quote: "QRコードからスマホで設定できるのが便利すぎます。TVリモコンで入力する手間がなくなりました。",
      },
    ],
    faqTitle: "よくある質問",
    faqs: [
      {
        q: "自動更新や契約の縛りはありますか？",
        a: "一切ありません。すべて買い切り決済（1・3・6・12ヶ月）で、自動引き落としはありません。",
      },
      {
        q: "有効化にはどのくらい時間がかかりますか？",
        a: "お支払い確認後、当日中（通常数時間以内）にお使いのMACアドレスへ有効化し、メールでお知らせします。",
      },
      {
        q: "4K視聴に必要なインターネット速度は？",
        a: "アンチフリーズサーバーにより、Full HDは10Mbps、4K/8Kは20Mbps以上で快適に視聴できます。",
      },
      {
        q: "後から国別パッケージを変更できますか？",
        a: "はい、1年プランでは年中無休サポートを通じて無料でパッケージ変更が可能です。",
      },
    ],
  },
  zh: {
    heroCtaTrial: "查看套餐（14.99 € 起）",
    heroCtaBrowse: "浏览国家套餐",
    stats: [
      { value: "20,000+", label: "全球直播频道" },
      { value: "80,000+", label: "4K/8K 电影与剧集" },
      { value: "99.9%", label: "防卡顿稳定率" },
      { value: "当天激活", label: "MAC 地址快速开通" },
    ],
    universesTitle: "所有精彩娱乐，尽在一处界面",
    universesSub: "体育直播、8K 影院、热播剧集与家庭纪录片——无需切换应用，全部汇聚于 ApazPlayer。",
    savingsBadge: "何必重复付费 5 个以上平台？",
    savingsTitle: "每月节省高达 90% 的影音开支",
    savingsSub: "无需分别订阅体育、电影和流媒体平台，一个国家/地区套餐直接激活至您的 MAC 设备。",
    savingsOldLabel: "分别订阅合计（体育 + 影院 + 流媒体）",
    savingsOldPrice: "100+ € / 月",
    savingsWorldOldPrice: "200+ € / 月",
    savingsNewLabel: "您的 ApazPlayer VIP 完整套餐",
    savingsWorldNewLabel: "全球全包套餐（覆盖全球）",
    savingsNewPrice: "低至 7.50 € / 月",
    savingsWorldNewPrice: "低至 10.83 € / 月",
    savingsNewNote: "89.99 € / 年 · 不自动续费 · 提供 1、3、6 或 12 个月方案",
    savingsWorldNewNote: "129.99 € / 年 · 覆盖全球各国（211 直播包 + 262 点播库）· 无合约",
    devicesTitle: "兼容您家中的所有屏幕",
    testimonialsTitle: "全球会员的真实好评",
    testimonialsSub: "活跃会员遍布亚洲、欧洲、北美及中东地区。",
    testimonials: [
      {
        name: "Wei C.",
        location: "新加坡",
        flagCode: "sg",
        quote: "在三星电视上用 4K 看欧冠和英超全程零卡顿，画质非常清晰，体验完 1 个月马上换了年费套餐。",
      },
      {
        name: "Lin Z.",
        location: "中国香港",
        flagCode: "hk",
        quote: "亚洲套餐既有 CCTV、TVB 翡翠台，又有日韩频道和 Netflix/Disney+ 4K 点播，MAC 当天就开通了。",
      },
      {
        name: "Kevin W.",
        location: "温哥华，加拿大",
        flagCode: "ca",
        quote: "选了全球全包套餐，家里老人看中文频道，我看 NBA 和欧冠，一个应用搞定全家需求。",
      },
      {
        name: "Mei L.",
        location: "伦敦，英国",
        flagCode: "gb",
        quote: "在 LG 电视和 PS5 上安装都很简单，没有自动扣费让人很放心，客服回复也很快。",
      },
      {
        name: "Jason H.",
        location: "悉尼，澳大利亚",
        flagCode: "au",
        quote: "片库更新很快，最新电影和美剧都有 4K HDR 画质，比同时买好几个流媒体划算太多了。",
      },
      {
        name: "Hao Y.",
        location: "巴黎，法国",
        flagCode: "fr",
        quote: "手机扫码配置特别方便，不用拿电视遥控器一个个输字母了，强烈推荐！",
      },
    ],
    faqTitle: "常见问题解答",
    faqs: [
      {
        q: "可以先买 1 个月体验再决定是否续费 1 年吗？",
        a: "当然可以，所有方案均无合约、不自动续费。您可以先选择 1 个月（14.99 €）或 3 个月（34.99 €）体验，满意后再升级 6 个月或 1 年方案。",
      },
      {
        q: "6 个月或 1 年到期后会自动扣费续订吗？",
        a: "绝对不会。全部为一次性付款（6 个月 54.99 € 或 1 年 89.99 €），无任何隐藏费用或自动续订。",
      },
      {
        q: "流畅观看 4K 需要多快的网速？",
        a: "得益于防卡顿服务器，普通宽带或 4G/5G 网络即可满足：全高清仅需 10 Mbps，4K/8K 建议 20 Mbps 以上。",
      },
      {
        q: "之后可以更换国家/地区套餐吗？",
        a: "可以！订阅 1 年方案即可通过我们的 7 天全天候客服免费更换或调整国家套餐。",
      },
    ],
  },
  ru: {
    heroCtaTrial: "Смотреть тарифы (от 14,99 €)",
    heroCtaBrowse: "Выбрать пакет страны",
    stats: [
      { value: "20 000+", label: "Прямых ТВ-каналов мира" },
      { value: "80 000+", label: "Фильмов и сериалов 4K/8K" },
      { value: "99,9%", label: "Стабильность Anti-Freeze" },
      { value: "В тот же день", label: "Быстрая активация по MAC" },
    ],
    universesTitle: "Все развлечения в одном удобном интерфейсе",
    universesSub: "Спорт в прямом эфире, кино в 8K, популярные сериалы и семейные программы — всё внутри ApazPlayer.",
    savingsBadge: "Зачем платить за 5+ подписок?",
    savingsTitle: "Сократите расходы на ТВ и стриминг до 90%",
    savingsSub: "Больше не нужно оплачивать спорт, кино и онлайн-кинотеатры по отдельности: всё собрано в одном пакете на вашем MAC.",
    savingsOldLabel: "Отдельные подписки (Спорт + Кино + VOD)",
    savingsOldPrice: "100+ € / мес.",
    savingsWorldOldPrice: "200+ € / мес.",
    savingsNewLabel: "Ваш полный пакет ApazPlayer VIP",
    savingsWorldNewLabel: "Международный пакет Full (Весь мир)",
    savingsNewPrice: "от 7,50 € / мес.",
    savingsWorldNewPrice: "от 10,83 € / мес.",
    savingsNewNote: "89,99 € / год · Без автопродления · Тарифы на 1, 3, 6 или 12 месяцев",
    savingsWorldNewNote: "129,99 € / год · Все страны мира (211 Live + 262 VOD) · Без обязательств",
    devicesTitle: "Работает на любом экране дома",
    testimonialsTitle: "Нам доверяют зрители по всему миру",
    testimonialsSub: "Активные подписчики в Европе, СНГ, Северной Америке и на Ближнем Востоке.",
    testimonials: [
      {
        name: "Алексей К.",
        location: "Берлин, Германия",
        flagCode: "de",
        quote: "Подключил на Samsung Smart TV ради Лиги чемпионов и АПЛ — картинка 4K без единого зависания. Сразу взял годовой тариф.",
      },
      {
        name: "Дмитрий В.",
        location: "Варшава, Польша",
        flagCode: "pl",
        quote: "Пакет Восточной Европы просто отличный: спортивные каналы, кино и огромная библиотека фильмов. Активировали по MAC в тот же день.",
      },
      {
        name: "Елена С.",
        location: "Прага, Чехия",
        flagCode: "cz",
        quote: "Netflix, Disney+, HBO и европейские каналы в одном приложении на LG TV. Никаких автосписаний — очень удобно и прозрачно.",
      },
      {
        name: "Максим П.",
        location: "Торонто, Канада",
        flagCode: "ca",
        quote: "Взял международный пакет Full для всей семьи: смотрим хоккей НХЛ, европейский футбол и свежие фильмы в 4K HDR.",
      },
      {
        name: "Игорь М.",
        location: "Дубай, ОАЭ",
        flagCode: "ae",
        quote: "Настроил на Android TV и PS5 за пару минут через QR-код. Поддержка отвечает оперативно, качество потока на высоте.",
      },
      {
        name: "Анна Л.",
        location: "Париж, Франция",
        flagCode: "fr",
        quote: "Отличная подборка детских каналов и документалок 4K без лишнего контента. Пользуемся всей семьёй каждый день.",
      },
    ],
    faqTitle: "Часто задаваемые вопросы",
    faqs: [
      {
        q: "Можно ли начать с 1 месяца, прежде чем брать год?",
        a: "Да, все тарифы полностью без обязательств и автопродления. Вы можете начать с 1 месяца (14,99 €) или 3 месяцев (34,99 €), а затем перейти на 6 или 12 месяцев.",
      },
      {
        q: "Есть ли автоматическое продление после 6 месяцев или 1 года?",
        a: "Никогда. Это разовый платёж (54,99 € за 6 месяцев или 89,99 € за 1 год) без скрытых списаний.",
      },
      {
        q: "Какая скорость интернета нужна для просмотра в 4K?",
        a: "Благодаря серверам Anti-Freeze достаточно 10 Мбит/с для Full HD и от 20 Мбит/с для плавного просмотра в 4K/8K.",
      },
      {
        q: "Могу ли я сменить пакет страны позже?",
        a: "Да! На годовом тарифе смена или корректировка пакета бесплатна по запросу в нашу поддержку 7/7.",
      },
    ],
  },
};

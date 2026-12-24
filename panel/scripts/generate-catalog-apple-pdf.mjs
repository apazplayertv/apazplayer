import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { PORTAL_MULTI_PACKS } from "../src/lib/portal-packs.ts";
import {
  VIP_PLANS,
  STREAMING_PLATFORMS,
  ADULT_ADDON_CENTS,
  computeVipPricing,
  formatEurFromCents,
} from "../src/lib/vip-catalog.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PANEL_DIR = path.resolve(__dirname, "..");
const PUBLIC_DIR = path.join(PANEL_DIR, "public");
const OUTPUT_DIR = path.resolve(PANEL_DIR, "..", "livraison", "catalogues");

const ALL_LANGS = ["fr", "en", "es", "pt", "ar", "ja", "ru", "zh", "de", "it", "nl"];
const TOTAL_PAGES = 5;

function toDataUri(relPublicPath) {
  const clean = relPublicPath.replace(/^\/+/, "");
  const fullPath = path.join(PUBLIC_DIR, clean);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Missing asset: ${fullPath}`);
  }
  const ext = path.extname(fullPath).toLowerCase();
  const mime =
    ext === ".svg"
      ? "image/svg+xml"
      : ext === ".png"
        ? "image/png"
        : ext === ".webp"
          ? "image/webp"
          : "image/jpeg";
  return `data:${mime};base64,${fs.readFileSync(fullPath).toString("base64")}`;
}

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fmtPrice(cents, lang) {
  if (lang === "en") return `€${(cents / 100).toFixed(2)}`;
  if (lang === "ja" || lang === "zh") return `${(cents / 100).toFixed(2)} €`;
  return formatEurFromCents(cents);
}

function fmtMonthly(cents, months, lang) {
  const perMonth = (cents / (months * 100)).toFixed(2);
  if (lang === "en") return `€${perMonth}/mo`;
  if (lang === "es") return `${perMonth.replace(".", ",")} €/mes`;
  if (lang === "pt") return `${perMonth.replace(".", ",")} €/mês`;
  if (lang === "ar") return `${perMonth.replace(".", ",")} € / شهر`;
  if (lang === "ja") return `月額 ${perMonth} €`;
  if (lang === "ru") return `${perMonth.replace(".", ",")} €/мес`;
  if (lang === "zh") return `每月 ${perMonth} €`;
  if (lang === "de") return `${perMonth.replace(".", ",")} €/Monat`;
  if (lang === "it") return `${perMonth.replace(".", ",")} €/mese`;
  if (lang === "nl") return `${perMonth.replace(".", ",")} €/mnd`;
  return `${perMonth.replace(".", ",")} €/mois`;
}

const birdLogoUri = toDataUri("/apaz-bird.svg");
const heroCinemaUri = toDataUri("/vip/hero-cinema.jpg");
const sportsImgUri = toDataUri("/vip/universe-sports.jpg");
const cinemaImgUri = toDataUri("/vip/universe-cinema.jpg");
const seriesImgUri = toDataUri("/vip/universe-series.jpg");

const EDITIONS = {
  fr: {
    dir: "ltr",
    docTitle: "Catalogue ApazPlayer VIP — Édition France",
    editionTop: "Édition France",
    editionPill: "Édition France · Belgique · Suisse",
    footerRight: "Sans engagement · Paiement unique · Support 7j/7",
    coverEyebrow: "CATALOGUE VIP",
    coverH1A: "Tout votre divertissement.",
    coverH1B: "Une seule application.",
    coverLead:
      "TNT, Canal+, CanalSat, beIN Sports, DAZN, Netflix, Disney+, Prime Video et plus de 80 000 films & séries en 4K / 8K — directement sur votre téléviseur, console ou ordinateur.",
    coverCaption: "Qualité cinéma 4K HDR & 8K · Technologie Anti-Freeze 99,9 %",
    pillars: [
      { v: "Dès 7,50 €", u: " / mois", l: "Formules 1, 3, 6 ou 12 mois" },
      { v: "100 % Libre", u: "", l: "Aucun renouvellement automatique" },
      { v: "Sous 24h", u: "", l: "Activation rapide sur adresse MAC" },
    ],
    devicesOneLine:
      "Samsung TV · LG TV · Android TV · Fire Stick · PS5 · Windows · macOS · Apple TV · Mobile",
    p2Header: "Bouquet France, Belgique & Suisse",
    p2Eyebrow: "BOUQUET FRANCOPHONE COMPLET",
    p2H2A: "Vos chaînes françaises.",
    p2H2B: "Sans rien chercher.",
    p2Lead:
      "Un bouquet pensé pour le public francophone : TNT, Canal+, CanalSat, beIN Sports, DAZN, chaînes belges et suisses — classés clairement par catégorie et diffusés en Full HD, 4K & 8K.",
    categories: [
      {
        kicker: "TNT & GÉNÉRALISTES",
        title: "Toutes vos chaînes du quotidien",
        desc: "L'intégralité de la TNT en Full HD & 4K, ainsi que les grandes chaînes belges et suisses.",
        items: [
          "TF1 4K",
          "France 2 · 3 · 5",
          "M6 · W9 · 6ter",
          "Arte · TMC · TFX",
          "RTL9 · Paris Première",
          "RTBF La Une · RTL-TVI",
          "RTS 1 & 2 (Suisse)",
        ],
      },
      {
        kicker: "SPORT LIVE & PPV",
        title: "Chaque grand match en direct",
        desc: "Ligue des Champions, Ligue 1, Premier League, F1, NBA, UFC et Tennis en 60 FPS sans coupure.",
        items: [
          "Canal+ Foot & Sport 360",
          "beIN Sports 1-3 & Max",
          "DAZN Ligue 1",
          "RMC Sport 1 & 2",
          "Eurosport 1 & 2",
          "La Chaîne L'Équipe",
          "UEFA Champions League PPV",
        ],
      },
      {
        kicker: "CINÉMA & CANALSAT",
        title: "Le grand cinéma à la maison",
        desc: "Toutes les chaînes Canal+ cinéma, créations originales, séries exclusives et box-office 24/7.",
        items: [
          "Canal+ · Canal+ Cinéma(s)",
          "Canal+ Grand Écran",
          "Canal+ Box Office",
          "OCS · Ciné+ Premier",
          "Ciné+ Frisson & Famille",
          "Paramount Channel",
          "Warner TV · Ciné 24/7",
        ],
      },
      {
        kicker: "INFOS, DOCS & JEUNESSE",
        title: "Pour toute la famille",
        desc: "Actualités en continu, documentaires 4K et programmes jeunesse — 100 % familial par défaut.",
        items: [
          "BFM TV · CNews · LCI",
          "France Info · France 24",
          "National Geographic",
          "Planète+ · Discovery",
          "Disney Channel · Gulli",
          "Canal J · Télétoon+",
          "Boomerang · Cartoonito",
        ],
      },
    ],
    wnKicker: "BESOIN D'AUTRES PAYS ?",
    wnTitle: "20 autres destinations & Pack International Full disponibles",
    wnDesc:
      "Québec / Canada, Maghreb (2M, MBC, Shahid, beIN 8K), Royaume-Uni, Espagne, Portugal, Italie, Allemagne, États-Unis… ou l'accès illimité au <strong>Monde entier</strong> (211 packages Live & 262 catégories VOD).",
    wnStat1Val: "18",
    wnStat1Lbl: "Packages Live FR",
    wnStat2Val: "28",
    wnStat2Lbl: "Catégories VOD FR",
    p3Header: "Films, Séries & Plateformes VOD",
    p3Eyebrow: "BIBLIOTHÈQUE À LA DEMANDE · MISE À JOUR QUOTIDIENNE",
    p3H2A: "Toutes vos plateformes.",
    p3H2B: "Réunies au même endroit.",
    p3Lead:
      "Plus de <strong>80 000 films et séries</strong> en VF, VOSTFR et multi-audio, en 4K HDR Dolby Vision & 8K. Les dernières sorties cinéma et les nouveaux épisodes ajoutés chaque jour.",
    platBadgeOverride: {},
    showcase: [
      {
        tag: "Dolby Vision & 8K",
        title: "Cinéma & Blockbusters",
        desc: "Dernières sorties box-office, sagas cultes et classiques en VF & VOSTFR.",
      },
      {
        tag: "Nouveaux épisodes chaque jour",
        title: "Séries & Créations Originales",
        desc: "Saisons complètes Netflix, Prime Video, Disney+, Apple TV+ et HBO Max.",
      },
      {
        tag: "4K · 60 FPS",
        title: "Replays & Grands Événements",
        desc: "Football, Formule 1, NBA, UFC et Tennis en direct ultra-fluide.",
      },
    ],
    cmpEyebrow: "DIVISEZ VOTRE BUDGET PAR 10",
    cmpTitle: "Pourquoi payer 5 abonnements séparés ?",
    cmpSub:
      "Sport en direct, chaînes TV françaises et catalogues VOD réunis dans un seul forfait sans engagement.",
    cmpOldLbl: "Abonnements séparés",
    cmpOldVal: "100+ €",
    cmpUnit: "/ mois",
    cmpNewLbl: "ApazPlayer VIP",
    cmpNewVal: "7,50 €",
    p4Header: "Formules & Tarifs",
    p4Eyebrow: "TARIFS SIMPLES · PAIEMENT UNIQUE",
    p4H2A: "Choisissez votre durée.",
    p4H2B: "Zéro prélèvement automatique.",
    p4Lead:
      "Toutes nos formules incluent votre Bouquet France (Belgique & Suisse inclus) ainsi que l'ensemble des plateformes VOD 4K/8K. Aucun engagement, aucune reconduction tacite.",
    monthlyPrefix: "soit",
    oneTimeSuffix: "· paiement unique",
    shortDurs: { sub_1m: "1 Mois", sub_3m: "3 Mois", sub_6m: "6 Mois", sub_12m: "1 An" },
    optWorldPill: "MONDE ENTIER",
    optWorldTitle: "Pack International Full",
    optWorldDesc:
      "Envie d'accéder à tous les pays (Europe, Amériques, Maghreb, Moyen-Orient, Asie… — 211 packages Live & 262 catégories VOD) ?",
    optAdultPill: "OPTION +18",
    optAdultTitle: "100 % Familial par défaut",
    optAdultDesc:
      "Aucun contenu adulte n'est inclus par défaut. L'option Adulte (+18) est facultative et verrouillable par <strong>code PIN parental</strong> dans ApazPlayer.",
    pinSuffix: "PIN parental",
    reassurance: [
      ["Paiement unique", "Zéro reconduction tacite"],
      ["Activation sous 24h", "Directement sur votre MAC"],
      ["Anti-Freeze 99,9 %", "Serveurs Full HD, 4K & 8K"],
      ["Support 7j/7", "Changement de bouquet offert (1 An)"],
    ],
    p5Header: "Installation & Contact",
    p5Eyebrow: "DÉMARRAGE RAPIDE",
    p5H2A: "Prêt en 3 étapes.",
    p5H2B: "Sur tous vos écrans.",
    steps: [
      {
        t: "Ouvrez ApazPlayer",
        d: "Lancez l'application sur votre TV, PS5, PC ou mobile : votre <strong>adresse MAC</strong> s'affiche automatiquement à l'écran.",
      },
      {
        t: "Choisissez votre formule",
        d: "Indiquez votre adresse MAC et votre durée (1, 3, 6 ou 12 mois) dans votre <strong>Espace Membre</strong> ou auprès de notre support.",
      },
      {
        t: "Profitez dans la journée",
        d: "Dès réception de notre e-mail de confirmation, redémarrez ApazPlayer : <strong>toutes vos chaînes et VOD</strong> se chargent toutes seules.",
      },
    ],
    devices: [
      ["Smart TV Samsung", "Tizen OS"],
      ["Smart TV LG", "webOS"],
      ["Android TV & Fire Stick", "Google TV / Box"],
      ["PlayStation 5", "Application dédiée"],
      ["Windows & macOS", "PC & Mac"],
      ["Apple TV & Mobile", "iOS & Android"],
    ],
    revHead: "AVIS DE NOS MEMBRES",
    revSub: "France · Belgique · Suisse",
    reviews: [
      {
        name: "Mehdi R.",
        loc: "Lyon, France",
        quote:
          "Zéro coupure en 4K sur ma Samsung TV pendant la Ligue des Champions. J'ai pris l'abonnement 1 an dans la foulée.",
      },
      {
        name: "Nicolas D.",
        loc: "Bruxelles, Belgique",
        quote:
          "Installé sur ma PS5 et ma LG TV en 2 minutes avec l'adresse MAC. Chaînes belges, françaises et foot UHD sans aucun lag.",
      },
      {
        name: "Julien M.",
        loc: "Genève, Suisse",
        quote:
          "RTS, Canal+, beIN et plus de 80 000 films et séries au même endroit. Qualité d'image bluffante et support très réactif.",
      },
    ],
    faqHead: "QUESTIONS FRÉQUENTES",
    faqSub: "Débit conseillé : 10 Mbps (FHD) · 20 Mbps (4K)",
    faqs: [
      {
        q: "Y a-t-il un renouvellement automatique ?",
        a: "Jamais. Vous réglez une seule fois pour la durée choisie (1, 3, 6 ou 12 mois). Aucun prélèvement caché.",
      },
      {
        q: "Quelle connexion internet faut-il ?",
        a: "Une connexion classique suffit : 10 Mbps pour le Full HD, 20 Mbps pour la 4K / 8K grâce à nos serveurs Anti-Freeze.",
      },
      {
        q: "Puis-je changer de bouquet plus tard ?",
        a: "Oui ! Sur la formule 1 An, le changement ou l'ajustement de bouquet est offert sur simple demande au support 7j/7.",
      },
    ],
    ctaTitle: "Prêt à activer votre accès ApazPlayer VIP ?",
    ctaSub:
      "Connectez-vous à votre Espace Membre avec votre code personnel ou écrivez-nous 7j/7.",
  },

  en: {
    dir: "ltr",
    docTitle: "ApazPlayer VIP Catalog — UK, USA & Canada Edition",
    editionTop: "English Edition",
    editionPill: "UK · USA · Canada Edition",
    footerRight: "No commitment · One-time payment · 7/7 Support",
    coverEyebrow: "VIP CATALOG",
    coverH1A: "All your entertainment.",
    coverH1B: "One seamless app.",
    coverLead:
      "Sky Sports, TNT Sports, ESPN, NFL, NBA, HBO, BBC, ITV, Netflix, Disney+, Prime Video and 80,000+ movies & series in 4K / 8K — straight to your TV, console or computer.",
    coverCaption: "4K HDR & 8K Cinema Quality · 99.9% Anti-Freeze Technology",
    pillars: [
      { v: "From €7.50", u: " / mo", l: "1, 3, 6 or 12-month plans" },
      { v: "100% Free", u: "", l: "Zero automatic renewal" },
      { v: "Same Day", u: "", l: "Fast activation on your MAC" },
    ],
    devicesOneLine:
      "Samsung TV · LG TV · Android TV · Fire Stick · PS5 · Windows · macOS · Apple TV · Mobile",
    p2Header: "UK, USA & Canada Lineup",
    p2Eyebrow: "COMPLETE ENGLISH-SPEAKING LINEUP",
    p2H2A: "Your favorite channels.",
    p2H2B: "Zero clutter.",
    p2Lead:
      "Curated for UK, US & Canadian viewers: Sky Sports, TNT Sports, ESPN, BBC, ITV, NBC, FOX, HBO, Sky Cinema & TSN — cleanly organized in Full HD, 4K & 8K.",
    categories: [
      {
        kicker: "GENERAL & ENTERTAINMENT",
        title: "Every major network",
        desc: "All top UK, US and Canadian broadcast & entertainment networks in crisp Full HD & 4K.",
        items: [
          "BBC One & Two",
          "ITV 1-4 · Channel 4",
          "Sky Atlantic & Max",
          "NBC · CBS · ABC · FOX",
          "TNT · FX · AMC · USA",
          "CTV · CBC · Global TV",
        ],
      },
      {
        kicker: "LIVE SPORTS & PPV",
        title: "Every big game live",
        desc: "Premier League, Champions League, NFL, NBA, F1, UFC, NHL & Tennis in smooth 60 FPS.",
        items: [
          "Sky Sports Main & PL",
          "Sky Sports F1",
          "TNT Sports 1-4",
          "ESPN · Fox Sports 1-2",
          "NFL RedZone · NBA TV",
          "TSN 1-5 · Sportsnet",
        ],
      },
      {
        kicker: "CINEMA & PREMIUM",
        title: "Cinema night, every night",
        desc: "Sky Cinema, HBO, Showtime, Starz and 24/7 box-office channels with multi-audio & subtitles.",
        items: [
          "Sky Cinema Premiere",
          "Sky Cinema Action & Hits",
          "HBO & HBO2",
          "Showtime · Starz",
          "Film4 · MGM+ · Crave",
          "Box Office 24/7 4K",
        ],
      },
      {
        kicker: "NEWS, DOCS & KIDS",
        title: "Built for the whole family",
        desc: "24/7 news, 4K nature & science documentaries, and kids favorites — 100% family-safe by default.",
        items: [
          "Sky News · BBC News",
          "CNN · Fox News · CNBC",
          "National Geographic",
          "Discovery · History",
          "CBeebies · Disney",
          "Cartoon Network · Nick",
        ],
      },
    ],
    wnKicker: "NEED OTHER COUNTRIES?",
    wnTitle: "20 country bouquets & International Full Pack available",
    wnDesc:
      "Choose UK Ultimate, USA Ultimate, Canada (EN/FR), Australia/NZ, Europe, MENA… or unlock the <strong>International Full Pack</strong> (211 Live packages & 262 VOD categories worldwide).",
    wnStat1Val: "20+",
    wnStat1Lbl: "Country Bouquets",
    wnStat2Val: "80k+",
    wnStat2Lbl: "4K / 8K VOD Titles",
    p3Header: "Movies, Series & VOD Platforms",
    p3Eyebrow: "ON-DEMAND LIBRARY · UPDATED DAILY",
    p3H2A: "All your platforms.",
    p3H2B: "Together in one place.",
    p3Lead:
      "Over <strong>80,000 movies and series</strong> in 4K HDR Dolby Vision & 8K with multi-audio and subtitles. Latest theatrical hits and trending episodes added every day.",
    platBadgeOverride: {
      "Films & Séries": "Movies & Series",
      "Docs & Séries": "Docs & Series",
      "Anime VOST/VF": "Subbed & Dubbed",
    },
    showcase: [
      {
        tag: "Dolby Vision & 8K",
        title: "Cinema & Blockbusters",
        desc: "Fresh box-office releases, iconic franchises and classics in 4K & 8K.",
      },
      {
        tag: "New episodes daily",
        title: "Series & Originals",
        desc: "Complete seasons from Netflix, Prime Video, Disney+, Apple TV+ & HBO Max.",
      },
      {
        tag: "4K · 60 FPS",
        title: "Live Sports & Replays",
        desc: "Premier League, NFL, NBA, F1, UFC & Tennis with Anti-Freeze stability.",
      },
    ],
    cmpEyebrow: "CUT YOUR BILL BY 90%",
    cmpTitle: "Why pay for 5 separate subscriptions?",
    cmpSub:
      "Live sports, top TV networks and full VOD libraries united in one commitment-free plan.",
    cmpOldLbl: "Separate plans",
    cmpOldVal: "€100+",
    cmpUnit: "/ mo",
    cmpNewLbl: "ApazPlayer VIP",
    cmpNewVal: "€7.50",
    p4Header: "Plans & Pricing",
    p4Eyebrow: "SIMPLE PRICING · ONE-TIME PAYMENT",
    p4H2A: "Choose your duration.",
    p4H2B: "Zero automatic renewal.",
    p4Lead:
      "Every plan includes your chosen country bouquet (UK, USA, Canada, or any of our 20 destinations) plus all 4K/8K VOD platforms. No contract, no recurring charges.",
    monthlyPrefix: "only",
    oneTimeSuffix: "· one-time",
    shortDurs: { sub_1m: "1 Month", sub_3m: "3 Months", sub_6m: "6 Months", sub_12m: "1 Year" },
    optWorldPill: "WORLDWIDE",
    optWorldTitle: "International Full Pack",
    optWorldDesc:
      "Want every country worldwide (UK, USA, Canada, Europe, MENA, Asia, Australia — 211 Live packages & 262 VOD categories)?",
    optAdultPill: "18+ ADD-ON",
    optAdultTitle: "100% Family-Safe by Default",
    optAdultDesc:
      "Zero adult content is included by default. The optional Adult (18+) add-on can be locked with a <strong>parental PIN code</strong> inside ApazPlayer.",
    pinSuffix: "Parental PIN",
    reassurance: [
      ["One-Time Payment", "Zero auto-renewal"],
      ["Same-Day Activation", "Configured on your MAC"],
      ["99.9% Anti-Freeze", "Full HD, 4K & 8K servers"],
      ["7/7 Support", "Free bouquet switch (1 Year)"],
    ],
    p5Header: "Setup & Contact",
    p5Eyebrow: "QUICK START",
    p5H2A: "Ready in 3 steps.",
    p5H2B: "On every screen.",
    steps: [
      {
        t: "Open ApazPlayer",
        d: "Launch the app on your TV, PS5, PC or mobile: your <strong>MAC address</strong> appears automatically on screen.",
      },
      {
        t: "Pick your plan",
        d: "Share your MAC address and duration (1, 3, 6 or 12 months) in your <strong>Member Area</strong> or with our support team.",
      },
      {
        t: "Watch the same day",
        d: "Once our confirmation email arrives, simply restart ApazPlayer: <strong>all channels & VOD</strong> load automatically.",
      },
    ],
    devices: [
      ["Samsung Smart TV", "Tizen OS"],
      ["LG Smart TV", "webOS"],
      ["Android TV & Fire Stick", "Google TV / Box"],
      ["PlayStation 5", "Dedicated App"],
      ["Windows & macOS", "PC & Mac"],
      ["Apple TV & Mobile", "iOS & Android"],
    ],
    revHead: "MEMBER REVIEWS",
    revSub: "UK · USA · Canada",
    reviews: [
      {
        name: "James T.",
        loc: "Manchester, UK",
        quote:
          "Started with 1 month on my LG TV for Premier League weekend — crystal-clear UHD and zero buffering. Upgraded to 1 year right away.",
      },
      {
        name: "David K.",
        loc: "Austin, USA",
        quote:
          "NFL RedZone, ESPN, HBO and all 4K movies running super smoothly on my Android TV. Fast same-day activation too.",
      },
      {
        name: "Marc-Antoine L.",
        loc: "Montreal, Canada",
        quote:
          "TSN, Sportsnet, RDS plus all Netflix/Disney+/Apple TV+ VOD inside one clean app. Unbeatable quality and support.",
      },
    ],
    faqHead: "FREQUENTLY ASKED QUESTIONS",
    faqSub: "Recommended: 10 Mbps (FHD) · 20 Mbps (4K)",
    faqs: [
      {
        q: "Is there any automatic renewal?",
        a: "Never. You make a single one-time payment for your chosen duration (1, 3, 6 or 12 months). Zero hidden fees.",
      },
      {
        q: "What internet speed do I need?",
        a: "A standard connection is plenty: 10 Mbps for Full HD, 20 Mbps for 4K / 8K thanks to our Anti-Freeze servers.",
      },
      {
        q: "Can I switch bouquets later?",
        a: "Yes! On the 1-Year plan, switching or adjusting your country bouquet is completely free via our 7/7 support.",
      },
    ],
    ctaTitle: "Ready to activate your ApazPlayer VIP access?",
    ctaSub: "Sign in to your Member Area with your personal code or message our team 7/7.",
  },

  es: {
    dir: "ltr",
    docTitle: "Catálogo ApazPlayer VIP — Edición España y Latino",
    editionTop: "Edición Español",
    editionPill: "Edición España · Latinoamérica",
    footerRight: "Sin compromiso · Pago único · Soporte 7/7",
    coverEyebrow: "CATÁLOGO VIP",
    coverH1A: "Todo tu entretenimiento.",
    coverH1B: "Una sola aplicación.",
    coverLead:
      "Movistar Plus+, LaLiga, DAZN, ESPN, Antena 3, Telecinco, Netflix, Disney+, Prime Video y más de 80.000 películas y series en 4K / 8K — directo en tu TV, consola u ordenador.",
    coverCaption: "Calidad cine 4K HDR y 8K · Tecnología Anti-Freeze 99,9 %",
    pillars: [
      { v: "Desde 7,50 €", u: " / mes", l: "Planes de 1, 3, 6 o 12 meses" },
      { v: "100 % Libre", u: "", l: "Sin renovación automática" },
      { v: "En el día", u: "", l: "Activación rápida en tu MAC" },
    ],
    devicesOneLine:
      "Samsung TV · LG TV · Android TV · Fire Stick · PS5 · Windows · macOS · Apple TV · Móvil",
    p2Header: "Paquete España y Latino",
    p2Eyebrow: "PAQUETE HISPANOHABLANTE COMPLETO",
    p2H2A: "Tus canales en español.",
    p2H2B: "Sin buscar nada.",
    p2Lead:
      "Pensado para España y Latinoamérica: Movistar LaLiga, Champions, DAZN F1, TDT completa, ESPN Latino, TyC, Televisa y cine de estreno — ordenados en Full HD, 4K y 8K.",
    categories: [
      {
        kicker: "TDT Y GENERALES",
        title: "Todos tus canales diarios",
        desc: "La TDT española completa en Full HD y 4K, además de las grandes cadenas latinas.",
        items: [
          "La 1 · La 2 · Antena 3",
          "Telecinco · Cuatro · La Sexta",
          "Movistar Plus+ · Neox · Nova",
          "Telefe · El Trece · Caracol",
          "Las Estrellas · Univision",
          "Telemundo · TV Azteca",
        ],
      },
      {
        kicker: "DEPORTES LIVE Y PPV",
        title: "Cada gran partido en vivo",
        desc: "LaLiga, Champions League, Fórmula 1, MotoGP, Libertadores, NBA y UFC a 60 FPS sin cortes.",
        items: [
          "Movistar LaLiga TV",
          "Liga de Campeones",
          "DAZN LaLiga · F1 · MotoGP",
          "#Vamos · Eurosport 1-2",
          "ESPN Latino · TyC Sports",
          "TNT Sports · TUDN",
        ],
      },
      {
        kicker: "CINE Y SERIES",
        title: "Estrenos de cine en casa",
        desc: "Movistar Estrenos, HBO, Warner, AMC y canales de taquilla 24/7 en español y VOSE.",
        items: [
          "Movistar Estrenos",
          "Movistar Acción & Drama",
          "HBO Latino · Warner TV",
          "Canal Hollywood · TCM",
          "AMC · AXN · Space",
          "Cine 24/7 Español",
        ],
      },
      {
        kicker: "NOTICIAS, DOCS E INFANTIL",
        title: "Para toda la familia",
        desc: "Noticias 24h, documentales 4K y canales infantiles — 100 % familiar por defecto.",
        items: [
          "Canal 24 Horas · CNN ES",
          "National Geographic",
          "Historia · DMAX · Discovery",
          "Clan · Boing · Disney ES",
          "Cartoon Network · Nick",
        ],
      },
    ],
    wnKicker: "¿NECESITAS OTROS PAÍSES?",
    wnTitle: "20 destinos y Pack Internacional Full disponibles",
    wnDesc:
      "Elige España Ultimate, Sudamérica y Latino, Estados Unidos, Francia, Reino Unido, Portugal… o accede a <strong>todo el mundo</strong> con el Pack Internacional Full (211 paquetes Live y 262 categorías VOD).",
    wnStat1Val: "20+",
    wnStat1Lbl: "Paquetes País",
    wnStat2Val: "80k+",
    wnStat2Lbl: "Películas y Series",
    p3Header: "Cine, Series y Plataformas VOD",
    p3Eyebrow: "BIBLIOTECA BAJO DEMANDA · ACTUALIZADA CADA DÍA",
    p3H2A: "Todas tus plataformas.",
    p3H2B: "Reunidas en un solo lugar.",
    p3Lead:
      "Más de <strong>80.000 películas y series</strong> en español, latino y VOSE, en 4K HDR Dolby Vision y 8K. Estrenos de cine y nuevos episodios añadidos cada día.",
    platBadgeOverride: {
      "Films & Séries": "Cine y Series",
      "Docs & Séries": "Docs y Series",
      "Anime VOST/VF": "Anime Sub/Esp",
    },
    showcase: [
      {
        tag: "Dolby Vision y 8K",
        title: "Cine y Estrenos",
        desc: "Últimos éxitos de taquilla, sagas míticas y clásicos en español y VOSE.",
      },
      {
        tag: "Nuevos episodios cada día",
        title: "Series y Originales",
        desc: "Temporadas completas de Netflix, Prime Video, Disney+, Apple TV+ y HBO Max.",
      },
      {
        tag: "4K · 60 FPS",
        title: "Deporte y Grandes Eventos",
        desc: "LaLiga, Champions, F1, MotoGP, NBA y UFC en directo sin cortes.",
      },
    ],
    cmpEyebrow: "AHORRA HASTA UN 90 %",
    cmpTitle: "¿Por qué pagar 5 suscripciones aparte?",
    cmpSub:
      "Deporte en vivo, canales TV en español y plataformas VOD reunidos en un solo plan sin compromiso.",
    cmpOldLbl: "Suscripciones aparte",
    cmpOldVal: "100+ €",
    cmpUnit: "/ mes",
    cmpNewLbl: "ApazPlayer VIP",
    cmpNewVal: "7,50 €",
    p4Header: "Planes y Tarifas",
    p4Eyebrow: "PRECIOS CLAROS · PAGO ÚNICO",
    p4H2A: "Elige tu duración.",
    p4H2B: "Cero renovación automática.",
    p4Lead:
      "Todos los planes incluyen tu Paquete España o Latino junto con todas las plataformas VOD 4K/8K. Sin permanencia ni cobros recurrentes.",
    monthlyPrefix: "solo",
    oneTimeSuffix: "· pago único",
    shortDurs: { sub_1m: "1 Mes", sub_3m: "3 Meses", sub_6m: "6 Meses", sub_12m: "1 Año" },
    optWorldPill: "TODO EL MUNDO",
    optWorldTitle: "Pack Internacional Full",
    optWorldDesc:
      "¿Quieres acceso a todos los países (España, Latino, EE.UU., Europa, Magreb, Asia… — 211 paquetes Live y 262 categorías VOD)?",
    optAdultPill: "OPCIÓN +18",
    optAdultTitle: "100 % Familiar por defecto",
    optAdultDesc:
      "Ningún contenido para adultos viene activado por defecto. La opción Adultos (+18) es facultativa y bloqueable con <strong>PIN parental</strong>.",
    pinSuffix: "PIN parental",
    reassurance: [
      ["Pago único", "Cero renovación automática"],
      ["Activación en el día", "Directo en tu dirección MAC"],
      ["Anti-Freeze 99,9 %", "Servidores FHD, 4K y 8K"],
      ["Soporte 7/7", "Cambio de paquete gratis (1 Año)"],
    ],
    p5Header: "Instalación y Contacto",
    p5Eyebrow: "INICIO RÁPIDO",
    p5H2A: "Listo en 3 pasos.",
    p5H2B: "En todas tus pantallas.",
    steps: [
      {
        t: "Abre ApazPlayer",
        d: "Inicia la app en tu TV, PS5, PC o móvil: tu <strong>dirección MAC</strong> aparece automáticamente en pantalla.",
      },
      {
        t: "Elige tu plan",
        d: "Indica tu MAC y duración (1, 3, 6 o 12 meses) en tu <strong>Área de Miembros</strong> o con nuestro soporte 7/7.",
      },
      {
        t: "Disfruta el mismo día",
        d: "Al recibir nuestro correo de confirmación, reinicia ApazPlayer: <strong>todos tus canales y VOD</strong> cargan solos.",
      },
    ],
    devices: [
      ["Smart TV Samsung", "Tizen OS"],
      ["Smart TV LG", "webOS"],
      ["Android TV y Fire Stick", "Google TV / Box"],
      ["PlayStation 5", "App dedicada"],
      ["Windows y macOS", "PC y Mac"],
      ["Apple TV y Móvil", "iOS y Android"],
    ],
    revHead: "OPINIONES DE MIEMBROS",
    revSub: "España · Argentina · México",
    reviews: [
      {
        name: "Carlos M.",
        loc: "Madrid, España",
        quote:
          "Imagen 4K brutal para LaLiga y la Champions sin un solo corte en mi Smart TV. Contraté el año entero enseguida.",
      },
      {
        name: "Matías G.",
        loc: "Buenos Aires, Argentina",
        quote:
          "ESPN, TyC, TNT Sports y todas las películas y series en español. Activación rapidísima en mi dirección MAC.",
      },
      {
        name: "Sofía R.",
        loc: "Ciudad de México",
        quote:
          "Tener Netflix, Disney+, HBO y los canales latinos en la misma app es comodísimo. Excelente soporte.",
      },
    ],
    faqHead: "PREGUNTAS FRECUENTES",
    faqSub: "Recomendado: 10 Mbps (FHD) · 20 Mbps (4K)",
    faqs: [
      {
        q: "¿Hay renovación automática?",
        a: "Nunca. Realizas un único pago por la duración elegida (1, 3, 6 o 12 meses). Cero cobros ocultos.",
      },
      {
        q: "¿Qué conexión a internet necesito?",
        a: "Con 10 Mbps para Full HD o 20 Mbps para 4K / 8K es suficiente gracias a nuestros servidores Anti-Freeze.",
      },
      {
        q: "¿Puedo cambiar de paquete más adelante?",
        a: "¡Sí! Con el plan de 1 Año el cambio o ajuste de paquete es gratuito solicitándolo a nuestro soporte 7/7.",
      },
    ],
    ctaTitle: "¿Listo para activar tu acceso ApazPlayer VIP?",
    ctaSub:
      "Entra en tu Área de Miembros con tu código personal o escríbenos cualquier día 7/7.",
  },

  pt: {
    dir: "ltr",
    docTitle: "Catálogo ApazPlayer VIP — Edição Portugal e Brasil",
    editionTop: "Edição Português",
    editionPill: "Edição Portugal · Brasil",
    footerRight: "Sem compromisso · Pagamento único · Suporte 7/7",
    coverEyebrow: "CATÁLOGO VIP",
    coverH1A: "Todo o seu entretenimento.",
    coverH1B: "Uma única aplicação.",
    coverLead:
      "Sport TV, DAZN, RTP, SIC, TVI, Globo, Premiere FC, SporTV, Netflix, Disney+, Prime Video e mais de 80.000 filmes e séries em 4K / 8K — direto na sua TV, consola ou computador.",
    coverCaption: "Qualidade cinema 4K HDR e 8K · Tecnologia Anti-Freeze 99,9%",
    pillars: [
      { v: "Desde 7,50 €", u: " / mês", l: "Planos de 1, 3, 6 ou 12 meses" },
      { v: "100% Livre", u: "", l: "Sem renovação automática" },
      { v: "No mesmo dia", u: "", l: "Ativação rápida no seu MAC" },
    ],
    devicesOneLine:
      "Samsung TV · LG TV · Android TV · Fire Stick · PS5 · Windows · macOS · Apple TV · Telemóvel",
    p2Header: "Pacote Portugal e Brasil",
    p2Eyebrow: "PACOTE LUSÓFONO COMPLETO",
    p2H2A: "Os seus canais em português.",
    p2H2B: "Tudo num só lugar.",
    p2Lead:
      "Pensado para Portugal e Brasil: Sport TV 1-6, DAZN, BTV, RTP, SIC, TVI, Globo, Premiere FC, SporTV e Telecine — organizados por categoria em Full HD, 4K e 8K.",
    categories: [
      {
        kicker: "GERAIS E ENTRETENIMENTO",
        title: "Todos os seus canais diários",
        desc: "Os grandes canais de Portugal e do Brasil em Full HD & 4K sem cortes.",
        items: [
          "RTP 1 · RTP 2 · SIC · TVI",
          "CMTV · SIC Mulher · TVI Ficção",
          "TV Globo · SBT · Record TV",
          "Band · Multishow · GNT",
          "Globo Portugal · Viva",
        ],
      },
      {
        kicker: "DESPORTO LIVE E PPV",
        title: "Cada grande jogo ao vivo",
        desc: "Liga Portugal, Champions League, Brasileirão, Premier League, F1 e UFC em 60 FPS.",
        items: [
          "Sport TV 1-6",
          "DAZN Portugal 1-6 · BTV",
          "Canal 11 · Sporting TV",
          "Premiere FC 1-8 · SporTV 1-3",
          "ESPN Brasil · Combate",
        ],
      },
      {
        kicker: "CINEMA E SÉRIES",
        title: "O grande cinema em casa",
        desc: "TVCine, Telecine, HBO, Canal Hollywood e estreias 24/7 dobradas e legendadas.",
        items: [
          "TVCine Top · Edition",
          "TVCine Emotion · Action",
          "Telecine Premium & Action",
          "HBO Brasil · Megapix",
          "Canal Hollywood · AXN · STAR",
        ],
      },
      {
        kicker: "NOTÍCIAS, DOCS E INFANTIL",
        title: "Para toda a família",
        desc: "Informação 24h, documentários 4K e programação infantil — 100% familiar por padrão.",
        items: [
          "SIC Notícias · CNN PT",
          "GloboNews · CNN Brasil",
          "National Geographic · Odisseia",
          "Discovery · Animal Planet",
          "Canal Panda · Gloob · Disney",
        ],
      },
    ],
    wnKicker: "PRECISA DE OUTROS PAÍSES?",
    wnTitle: "20 destinos e Pack Internacional Full disponíveis",
    wnDesc:
      "Escolha Portugal (com Brasil incluído), Brasil Ultimate, França, Suíça, Reino Unido, Espanha… ou desbloqueie o <strong>Mundo Inteiro</strong> (211 pacotes Live e 262 categorias VOD).",
    wnStat1Val: "20+",
    wnStat1Lbl: "Pacotes País",
    wnStat2Val: "80k+",
    wnStat2Lbl: "Filmes e Séries",
    p3Header: "Filmes, Séries e Plataformas VOD",
    p3Eyebrow: "BIBLIOTECA SOB DEMANDA · ATUALIZADA TODOS OS DIAS",
    p3H2A: "Todas as suas plataformas.",
    p3H2B: "Reunidas num só lugar.",
    p3Lead:
      "Mais de <strong>80.000 filmes e séries</strong> em português (PT/BR) e legendados, em 4K HDR Dolby Vision e 8K. Novos lançamentos e episódios adicionados diariamente.",
    platBadgeOverride: {
      "Films & Séries": "Filmes e Séries",
      "Docs & Séries": "Docs e Séries",
      "Anime VOST/VF": "Anime Leg/Dub",
    },
    showcase: [
      {
        tag: "Dolby Vision e 8K",
        title: "Cinema e Estreias",
        desc: "Últimos sucessos de bilheteira, sagas e clássicos dobrados e legendados.",
      },
      {
        tag: "Novos episódios todos os dias",
        title: "Séries e Originais",
        desc: "Temporadas completas Netflix, Prime Video, Disney+, Apple TV+ e HBO Max.",
      },
      {
        tag: "4K · 60 FPS",
        title: "Desporto e Grandes Jogos",
        desc: "Liga Portugal, Champions, Brasileirão, F1 e UFC ao vivo sem travar.",
      },
    ],
    cmpEyebrow: "ECONOMIZE ATÉ 90%",
    cmpTitle: "Por que pagar 5 assinaturas separadas?",
    cmpSub:
      "Desporto ao vivo, canais em português e plataformas VOD reunidos num único plano sem compromisso.",
    cmpOldLbl: "Assinaturas separadas",
    cmpOldVal: "100+ €",
    cmpUnit: "/ mês",
    cmpNewLbl: "ApazPlayer VIP",
    cmpNewVal: "7,50 €",
    p4Header: "Planos e Preços",
    p4Eyebrow: "PREÇOS SIMPLES · PAGAMENTO ÚNICO",
    p4H2A: "Escolha a sua duração.",
    p4H2B: "Zero renovação automática.",
    p4Lead:
      "Todos os planos incluem o seu Pacote Portugal ou Brasil junto com todas as plataformas VOD 4K/8K. Sem fidelização nem cobranças automáticas.",
    monthlyPrefix: "apenas",
    oneTimeSuffix: "· pagamento único",
    shortDurs: { sub_1m: "1 Mês", sub_3m: "3 Meses", sub_6m: "6 Meses", sub_12m: "1 Ano" },
    optWorldPill: "MUNDO INTEIRO",
    optWorldTitle: "Pack Internacional Full",
    optWorldDesc:
      "Quer acesso a todos os países (Portugal, Brasil, França, Suíça, Europa, EUA… — 211 pacotes Live e 262 categorias VOD)?",
    optAdultPill: "OPÇÃO +18",
    optAdultTitle: "100% Familiar por padrão",
    optAdultDesc:
      "Nenhum conteúdo adulto está incluído por padrão. A opção Adulto (+18) é facultativa e bloqueável com <strong>PIN parental</strong>.",
    pinSuffix: "PIN parental",
    reassurance: [
      ["Pagamento único", "Zero renovação automática"],
      ["Ativação no dia", "Direto no seu endereço MAC"],
      ["Anti-Freeze 99,9%", "Servidores FHD, 4K e 8K"],
      ["Suporte 7/7", "Troca de pacote grátis (1 Ano)"],
    ],
    p5Header: "Instalação e Contacto",
    p5Eyebrow: "INÍCIO RÁPIDO",
    p5H2A: "Pronto em 3 passos.",
    p5H2B: "Em todas as suas telas.",
    steps: [
      {
        t: "Abra o ApazPlayer",
        d: "Inicie a app na sua TV, PS5, PC ou telemóvel: o seu <strong>endereço MAC</strong> aparece automaticamente.",
      },
      {
        t: "Escolha o seu plano",
        d: "Envie o seu MAC e duração (1, 3, 6 ou 12 meses) na <strong>Área de Membros</strong> ou através do suporte 7/7.",
      },
      {
        t: "Aproveite no mesmo dia",
        d: "Ao receber o e-mail de confirmação, reinicie o ApazPlayer: <strong>todos os canais e VOD</strong> carregam sozinhos.",
      },
    ],
    devices: [
      ["Smart TV Samsung", "Tizen OS"],
      ["Smart TV LG", "webOS"],
      ["Android TV e Fire Stick", "Google TV / Box"],
      ["PlayStation 5", "App dedicada"],
      ["Windows e macOS", "PC e Mac"],
      ["Apple TV e Celular", "iOS e Android"],
    ],
    revHead: "AVALIAÇÕES DOS MEMBROS",
    revSub: "Portugal · Brasil · Suíça",
    reviews: [
      {
        name: "Tiago F.",
        loc: "Lisboa, Portugal",
        quote:
          "Sport TV, DAZN, TVCine e toda a biblioteca Netflix/Disney+ numa única aplicação. Ativação super rápida no MAC.",
      },
      {
        name: "Rafael S.",
        loc: "São Paulo, Brasil",
        quote:
          "Premiere e SporTV rodaram liso em 4K sem travar na minha LG TV. Assinei o plano anual na hora.",
      },
      {
        name: "Bruno R.",
        loc: "Genebra, Suíça",
        quote:
          "Estabilidade impressionante nos jogos da Champions League em 4K. Vale muito a pena o plano de 1 ano.",
      },
    ],
    faqHead: "PERGUNTAS FREQUENTES",
    faqSub: "Recomendado: 10 Mbps (FHD) · 20 Mbps (4K)",
    faqs: [
      {
        q: "Existe renovação automática?",
        a: "Nunca. Pagamento único pela duração escolhida (1, 3, 6 ou 12 meses), sem cobranças escondidas.",
      },
      {
        q: "Qual internet preciso para 4K?",
        a: "Uma ligação normal basta: 10 Mbps para Full HD e 20 Mbps para 4K / 8K graças aos servidores Anti-Freeze.",
      },
      {
        q: "Posso trocar de pacote mais tarde?",
        a: "Sim! No plano de 1 Ano a troca ou ajuste de pacote é gratuita através do nosso suporte 7/7.",
      },
    ],
    ctaTitle: "Pronto para ativar o seu acesso ApazPlayer VIP?",
    ctaSub: "Entre na Área de Membros com o seu código pessoal ou fale connosco 7/7.",
  },

  ar: {
    dir: "rtl",
    docTitle: "كتالوج ApazPlayer VIP — النسخة العربية",
    editionTop: "النسخة العربية",
    editionPill: "المغرب العربي · الشرق الأوسط",
    footerRight: "بدون التزام · دفعة واحدة · دعم فني 7/7",
    coverEyebrow: "كتالوج VIP",
    coverH1A: "كل ترفيهك العالمي.",
    coverH1B: "في تطبيق واحد.",
    coverLead:
      "قنوات المغرب العربي والشرق الأوسط، beIN Sports 8K، شاهد VIP، MBC، OSN، Netflix، Disney+ وأكثر من 80,000 فيلم ومسلسل بدقة 4K / 8K — مباشرة على شاشتك.",
    coverCaption: "جودة سينمائية 4K HDR و 8K · تقنية منع التقطيع Anti-Freeze 99.9%",
    pillars: [
      { v: "من 7,50 €", u: " / شهر", l: "خطط 1 أو 3 أو 6 أو 12 شهراً" },
      { v: "حرية 100%", u: "", l: "بدون أي تجديد تلقائي" },
      { v: "نفس اليوم", u: "", l: "تفعيل سريع على عنوان MAC" },
    ],
    devicesOneLine:
      "Samsung TV · LG TV · Android TV · Fire Stick · PS5 · Windows · macOS · Apple TV · الهواتف",
    p2Header: "باقة المغرب العربي والشرق الأوسط",
    p2Eyebrow: "الباقة العربية الكاملة",
    p2H2A: "قنواتك العربية المفضلة.",
    p2H2B: "بلا بحث ولا تعقيد.",
    p2Lead:
      "باقة مصممة خصيصاً للجمهور العربي: القنوات المغربية والتونسية والجزائرية، قنوات الخليج ومصر والشام، beIN Sports 8K، MBC وشاهد VIP — بدقة Full HD و 4K و 8K.",
    categories: [
      {
        kicker: "قنوات عامة وترفيهية",
        title: "جميع قنواتك اليومية",
        desc: "أشهر قنوات المغرب العربي والشرق الأوسط بالإضافة إلى أبرز القنوات الفرنسية.",
        items: [
          "2M · Al Aoula · Medi1",
          "El Hiwar · Watania · ENTV",
          "MBC 1-5 · MBC Drama",
          "Dubai TV · Abu Dhabi TV",
          "ON E · DMC · LBCI · Roya",
          "TF1 · M6 (فرنسا)",
        ],
      },
      {
        kicker: "الرياضة المباشرة والبطولات",
        title: "كل المباريات الكبرى مباشرة",
        desc: "دوري الأبطال، الدوري الإنجليزي والإسباني، الدوريات العربية، الفورمولا 1 و UFC بدون تقطيع.",
        items: [
          "beIN Sports 8K & 4K",
          "beIN Sports Full 1-9",
          "AD Sports 4K · StarzPlay",
          "TOD Sport · Shahid PPV",
          "Arryadia · Canal+ Foot",
          "UEFA Champions League",
        ],
      },
      {
        kicker: "الأفلام والمسلسلات والمنصات",
        title: "السينما والدراما في بيتك",
        desc: "أحدث المسلسلات العربية والرمضانية والتركية المترجمة وأقوى قنوات الأفلام 24/7.",
        items: [
          "Shahid VIP · Shahid Cinema",
          "OSN Platinum · GOBX",
          "Rotana Cinema & Drama",
          "Watch It · Weyyak",
          "beIN Movies 4K · MBC 2",
          "مسلسلات رمضان والتركية",
        ],
      },
      {
        kicker: "الأخبار والوثائقيات والأطفال",
        title: "آمن ومناسب لكل العائلة",
        desc: "قنوات إخبارية وقرآنية ووثائقية وبرامج أطفال — محتوى عائلي 100% افتراضياً.",
        items: [
          "الجزيرة · العربية · Sky News",
          "القرآن الكريم HD · السادسة",
          "Nat Geo Abu Dhabi",
          "Spacetoon · MBC3",
          "France 24 عربي",
        ],
      },
    ],
    wnKicker: "تحتاج دولاً أخرى؟",
    wnTitle: "20 باقة دولية والباقة العالمية الشاملة متوفرة",
    wnDesc:
      "اختر باقة المغرب العربي، الشرق الأوسط، فرنسا، كندا، بريطانيا، إسبانيا… أو احصل على <strong>الباقة العالمية الشاملة</strong> (211 باقة بث مباشر و 262 قسم VOD).",
    wnStat1Val: "42",
    wnStat1Lbl: "باقة عربية مباشرة",
    wnStat2Val: "52",
    wnStat2Lbl: "قسم VOD عربي",
    p3Header: "الأفلام والمسلسلات ومنصات VOD",
    p3Eyebrow: "مكتبة حسب الطلب · تحديث يومي",
    p3H2A: "جميع المنصات العالمية.",
    p3H2B: "مجموعة في مكان واحد.",
    p3Lead:
      "أكثر من <strong>80,000 فيلم ومسلسل</strong> مترجم ومدبلج بدقة 4K HDR Dolby Vision و 8K. أحدث أفلام البوكس أوفيس والحلقات الجديدة تُضاف يومياً.",
    platBadgeOverride: {
      "Films & Séries": "أفلام ومسلسلات",
      "Docs & Séries": "وثائقيات ومسلسلات",
      "Anime VOST/VF": "أنمي مترجم",
    },
    showcase: [
      {
        tag: "Dolby Vision و 8K",
        title: "أحدث الأفلام والسينما",
        desc: "أفلام البوكس أوفيس والأفلام العربية والعالمية مترجمة بدقة 4K و 8K.",
      },
      {
        tag: "حلقات جديدة يومياً",
        title: "المسلسلات والمنصات",
        desc: "مسلسلات Netflix و Shahid و Prime و Disney+ و Apple TV+ و HBO Max.",
      },
      {
        tag: "4K · 60 إطار",
        title: "الرياضة والبطولات الكبرى",
        desc: "كرة القدم، الفورمولا 1، NBA و UFC ببث مباشر فائق الثبات.",
      },
    ],
    cmpEyebrow: "وفّر حتى 90% شهرياً",
    cmpTitle: "لماذا تدفع لـ 5 اشتراكات منفصلة؟",
    cmpSub: "الرياضة المباشرة والقنوات العربية ومنصات الأفلام في باقة واحدة بدون أي التزام.",
    cmpOldLbl: "اشتراكات منفصلة",
    cmpOldVal: "+100 €",
    cmpUnit: "/ شهر",
    cmpNewLbl: "ApazPlayer VIP",
    cmpNewVal: "7,50 €",
    p4Header: "الخطط والأسعار",
    p4Eyebrow: "أسعار واضحة · دفعة واحدة فقط",
    p4H2A: "اختر المدة المناسبة لك.",
    p4H2B: "بدون أي تجديد تلقائي.",
    p4Lead:
      "تشمل جميع خططنا باقة المغرب العربي أو الشرق الأوسط مع كافة منصات VOD بدقة 4K/8K. بدون التزام وبدون أي خصم تلقائي.",
    monthlyPrefix: "أي",
    oneTimeSuffix: "· دفعة واحدة",
    shortDurs: { sub_1m: "شهر واحد", sub_3m: "3 أشهر", sub_6m: "6 أشهر", sub_12m: "سنة كاملة" },
    optWorldPill: "كل دول العالم",
    optWorldTitle: "الباقة العالمية الشاملة",
    optWorldDesc:
      "هل تريد الوصول إلى جميع دول العالم (المغرب العربي، الشرق الأوسط، أوروبا، أمريكا، آسيا… — 211 باقة و 262 قسم VOD)؟",
    optAdultPill: "خيار +18",
    optAdultTitle: "عائلي 100% افتراضياً",
    optAdultDesc:
      "لا يوجد أي محتوى للكبار بشكل افتراضي. خيار (+18) اختياري تماماً ويمكن قفله عبر <strong>رمز PIN عائلي</strong> داخل التطبيق.",
    pinSuffix: "قفل PIN عائلي",
    reassurance: [
      ["دفعة واحدة فقط", "بدون تجديد تلقائي"],
      ["تفعيل نفس اليوم", "مباشرة على عنوان MAC"],
      ["ثبات Anti-Freeze 99.9%", "سيرفرات FHD و 4K و 8K"],
      ["دعم فني 7/7", "تغيير الباقة مجاناً (سنة)"],
    ],
    p5Header: "التثبيت والتواصل",
    p5Eyebrow: "بدء سريع",
    p5H2A: "جاهز في 3 خطوات.",
    p5H2B: "على جميع شاشاتك.",
    steps: [
      {
        t: "افتح تطبيق ApazPlayer",
        d: "شغّل التطبيق على التلفاز أو PS5 أو الهاتف ليظهر <strong>عنوان MAC</strong> الخاص بك تلقائياً.",
      },
      {
        t: "اختر باقتك والمدة",
        d: "أدخل عنوان MAC والمدة (1 أو 3 أو 6 أو 12 شهراً) في <strong>مساحة الأعضاء</strong> أو عبر فريق الدعم.",
      },
      {
        t: "استمتع في نفس اليوم",
        d: "فور استلام بريد التأكيد، أعد تشغيل ApazPlayer لتتحمّل <strong>جميع القنوات والأفلام</strong> تلقائياً.",
      },
    ],
    devices: [
      ["تلفاز Samsung الذكي", "Tizen OS"],
      ["تلفاز LG الذكي", "webOS"],
      ["Android TV و Fire Stick", "Google TV / Box"],
      ["PlayStation 5", "تطبيق مخصص"],
      ["Windows و macOS", "الكمبيوتر و Mac"],
      ["Apple TV والهواتف", "iOS و Android"],
    ],
    revHead: "آراء عملائنا",
    revSub: "المغرب · تونس · السعودية",
    reviews: [
      {
        name: "كريم ب.",
        loc: "الدار البيضاء، المغرب",
        quote:
          "جربت مباراة دوري الأبطال على beIN 8K: صفر تقطيع وجودة خيالية. اشتركت سنة كاملة فوراً.",
      },
      {
        name: "يوسف ت.",
        loc: "تونس",
        quote:
          "الباقة المغاربية فيها كل القنوات التونسية والمغربية والفرنسية وشاهد ونتفليكس. تفعيل سريع جداً.",
      },
      {
        name: "سعود م.",
        loc: "الرياض، السعودية",
        quote:
          "شاهد VIP و MBC و beIN 8K كلها شغالة بسلاسة على تلفاز سامسونج بدون أي تقطيع.",
      },
    ],
    faqHead: "الأسئلة الشائعة",
    faqSub: "السرعة الموصى بها: 10 ميجا (FHD) · 20 ميجا (4K)",
    faqs: [
      {
        q: "هل يوجد تجديد تلقائي؟",
        a: "لا أبداً. تدفع مرة واحدة فقط للمدة التي تختارها (1 أو 3 أو 6 أو 12 شهراً) بدون أي رسوم خفية.",
      },
      {
        q: "ما سرعة الإنترنت المطلوبة؟",
        a: "سرعة عادية تكفي تماماً: 10 ميجا لـ Full HD و 20 ميجا لـ 4K / 8K بفضل سيرفرات Anti-Freeze.",
      },
      {
        q: "هل يمكنني تغيير الباقة لاحقاً؟",
        a: "نعم! في اشتراك السنة الكاملة يمكنك تغيير أو تعديل الباقة مجاناً عبر الدعم الفني 7/7.",
      },
    ],
    ctaTitle: "جاهز لتفعيل باقة ApazPlayer VIP على جهازك؟",
    ctaSub: "سجّل الدخول إلى مساحة الأعضاء برمزك الشخصي أو راسلنا طوال الأسبوع 7/7.",
  },

  ja: {
    dir: "ltr",
    docTitle: "ApazPlayer VIP カタログ — 日本・アジア版",
    editionTop: "日本語版",
    editionPill: "日本・アジア版",
    footerRight: "契約縛りなし · 買い切り決済 · 年中無休サポート",
    coverEyebrow: "VIP カタログ",
    coverH1A: "すべてのエンタメを、",
    coverH1B: "ひとつのアプリで。",
    coverLead:
      "NHK、フジテレビ、TBS、WOWOW、J Sports、Netflix、Disney+、Prime Video、さらに80,000本以上の映画・シリーズを4K / 8K高画質で — テレビ、PS5、PCへそのままお届けします。",
    coverCaption: "4K HDR & 8K シネマ画質 · アンチフリーズ技術 99.9%",
    pillars: [
      { v: "月額 7.50 €〜", u: "", l: "1・3・6・12ヶ月プラン" },
      { v: "100% 縛りなし", u: "", l: "自動更新・継続課金ゼロ" },
      { v: "当日有効化", u: "", l: "MACアドレスへ迅速設定" },
    ],
    devicesOneLine:
      "Samsung TV · LG TV · Android TV · Fire Stick · PS5 · Windows · macOS · Apple TV · スマホ",
    p2Header: "日本・アジアパッケージ",
    p2Eyebrow: "日本・アジア充実ラインナップ",
    p2H2A: "見たいチャンネルを、",
    p2H2B: "迷わずすぐに。",
    p2Lead:
      "日本およびアジア向けに厳選：NHK、民放キー局、WOWOW、J Sports、韓国・アジア人気局までカテゴリー別に整理し、Full HD・4K・8Kで快適に視聴できます。",
    categories: [
      {
        kicker: "総合・エンターテインメント",
        title: "日本の主要局＆アジア人気局",
        desc: "日本の地上波主要チャンネルから韓国・香港・東南アジアの人気局まで網羅。",
        items: [
          "NHK · フジテレビ · TBS",
          "KBS 1-2 · MBC · SBS · tvN",
          "CCTV 1-6 · TVB Jade",
          "ABS-CBN · GMA · VTV",
        ],
      },
      {
        kicker: "ライブスポーツ・PPV",
        title: "注目の試合をライブ観戦",
        desc: "野球、サッカー、欧州CL、F1、NBA、UFC、テニスを60FPS・フリーズなしで生中継。",
        items: [
          "J Sports · SPOTV",
          "beIN Sports Asia",
          "Astro SuperSport",
          "CCTV-5 · Sport On Air 8K",
          "UEFA 欧州CL · PPV",
        ],
      },
      {
        kicker: "映画・ドラマ・シネマ",
        title: "自宅でプレミアム映画館",
        desc: "WOWOW、OCN、アジア映画チャンネル、24時間シネマ放送を高画質で。",
        items: [
          "WOWOW · OCN",
          "Celestial Movies",
          "Star Chinese Movies",
          "Cinema One",
          "Netflix 24/7 · Box Office",
        ],
      },
      {
        kicker: "ニュース・アニメ・キッズ",
        title: "家族みんなで安心して",
        desc: "国際ニュース、ドキュメンタリー、アニメ専門チャンネル — 標準で100%ファミリー安心。",
        items: [
          "NHK World · Arirang",
          "CNA Singapore",
          "Animax · Crunchyroll",
          "日本アニメ・キッズVOD",
        ],
      },
    ],
    wnKicker: "海外チャンネルも視聴したい方へ",
    wnTitle: "世界20地域別＆インターナショナルフルパック対応",
    wnDesc:
      "日本・アジアに加え、アメリカ、イギリス、フランス、欧州各国…さらに<strong>世界各国すべて</strong>を網羅するインターナショナルフル（211ライブパック＆262 VOD）も選択可能です。",
    wnStat1Val: "15",
    wnStat1Lbl: "アジアライブパック",
    wnStat2Val: "28",
    wnStat2Lbl: "アジアVODカテゴリー",
    p3Header: "映画・シリーズ & VODプラットフォーム",
    p3Eyebrow: "オンデマンド作品 · 毎日更新",
    p3H2A: "人気プラットフォームを、",
    p3H2B: "すべて1か所に集約。",
    p3Lead:
      "<strong>80,000本以上の映画・シリーズ・アニメ</strong>を4K HDR Dolby Vision & 8K、マルチ音声・字幕対応で収録。最新作や新エピソードを毎日追加しています。",
    platBadgeOverride: {
      "Films & Séries": "映画・シリーズ",
      "Docs & Séries": "ドキュメンタリー",
      "Anime VOST/VF": "人気アニメ多数",
    },
    showcase: [
      {
        tag: "Dolby Vision & 8K",
        title: "最新映画＆超大作",
        desc: "話題の最新映画から名作シリーズまで4K・8K高画質で。",
      },
      {
        tag: "毎日エピソード更新",
        title: "ドラマ・オリジナル作品",
        desc: "Netflix、Prime Video、Disney+、Apple TV+、HBO Maxの人気作。",
      },
      {
        tag: "4K · 60 FPS",
        title: "スポーツ中継＆リプレイ",
        desc: "サッカー、F1、NBA、UFC、テニスを滑らかな映像で。",
      },
    ],
    cmpEyebrow: "毎月の視聴コストを最大90%節約",
    cmpTitle: "複数のサブスクを別々に払う必要はありません",
    cmpSub: "ライブスポーツ、TVチャンネル、人気VODを契約縛りなしの1プランにまとめました。",
    cmpOldLbl: "個別サブスク合計",
    cmpOldVal: "100+ €",
    cmpUnit: "/ 月",
    cmpNewLbl: "ApazPlayer VIP",
    cmpNewVal: "7.50 €",
    p4Header: "プラン・料金一覧",
    p4Eyebrow: "明瞭な料金体系 · 買い切り決済",
    p4H2A: "お好みの期間を選ぶだけ。",
    p4H2B: "自動更新は一切ありません。",
    p4Lead:
      "すべてのプランにお好みの地域別パッケージと4K/8K VODプラットフォームが含まれます。契約縛り・自動引き落としなし。",
    monthlyPrefix: "実質",
    oneTimeSuffix: "· 買い切り",
    shortDurs: { sub_1m: "1ヶ月", sub_3m: "3ヶ月", sub_6m: "6ヶ月", sub_12m: "1年" },
    optWorldPill: "世界各国",
    optWorldTitle: "インターナショナルフルパック",
    optWorldDesc:
      "世界中のチャンネル（日本・アジア、英米、欧州、中東など全211ライブパック＆262 VOD）を楽しみたい方へ。",
    optAdultPill: "+18 オプション",
    optAdultTitle: "標準で100%ファミリー安心",
    optAdultDesc:
      "標準ではアダルトコンテンツを一切含みません。任意追加（+18）はアプリ内の<strong>ペアレンタルPIN</strong>でロック可能です。",
    pinSuffix: "PINロック対応",
    reassurance: [
      ["買い切り決済", "自動更新・隠れ課金ゼロ"],
      ["当日スピード有効化", "お客様のMACへ個別設定"],
      ["Anti-Freeze 99.9%", "Full HD・4K・8K安定配信"],
      ["年中無休サポート", "1年プランはパッケージ変更無料"],
    ],
    p5Header: "設定方法・お問い合わせ",
    p5Eyebrow: "クイックスタート",
    p5H2A: "かんたん3ステップ。",
    p5H2B: "あらゆる画面で視聴可能。",
    steps: [
      {
        t: "ApazPlayerを開く",
        d: "TV、PS5、PC、スマホでアプリを起動すると、<strong>MACアドレス</strong>が画面に自動表示されます。",
      },
      {
        t: "プランを選択する",
        d: "<strong>メンバーエリア</strong>またはサポートへMACアドレスと期間（1〜12ヶ月）をお知らせください。",
      },
      {
        t: "当日中に視聴スタート",
        d: "完了メールが届いたらアプリを再起動するだけ。<strong>全チャンネル＆VOD</strong>が自動で読み込まれます。",
      },
    ],
    devices: [
      ["Samsung TV", "Tizen OS"],
      ["LG スマートTV", "webOS"],
      ["Android TV / Fire TV", "Google TV / Box"],
      ["PlayStation 5", "専用アプリ"],
      ["Windows & macOS", "PC & Mac"],
      ["Apple TV & スマホ", "iOS & Android"],
    ],
    revHead: "メンバーからの声",
    revSub: "東京 · 大阪 · 福岡",
    reviews: [
      {
        name: "Kenji T.",
        loc: "東京、日本",
        quote:
          "PS5で4Kスポーツ中継を視聴していますが、フリーズなしで驚くほど滑らかです。当日中に有効化されました。",
      },
      {
        name: "Yuki S.",
        loc: "大阪、日本",
        quote:
          "映画やVODの種類が豊富で、日本語インターフェースも分かりやすいです。自動更新がないのも安心。",
      },
      {
        name: "Sora K.",
        loc: "福岡、日本",
        quote:
          "QRコードからスマホで設定できるのが便利すぎます。家族みんなで4K映画やアニメを楽しんでいます。",
      },
    ],
    faqHead: "よくある質問",
    faqSub: "推奨回線：10 Mbps（FHD）· 20 Mbps（4K）",
    faqs: [
      {
        q: "自動更新はありますか？",
        a: "一切ありません。選んだ期間（1・3・6・12ヶ月）の買い切り決済のみで、自動引き落としはありません。",
      },
      {
        q: "必要なインターネット速度は？",
        a: "通常の光回線や4G/5Gで十分です。Full HDは10Mbps、4K / 8Kは20Mbps以上が目安です。",
      },
      {
        q: "後からパッケージ変更できますか？",
        a: "はい！1年プランでは年中無休サポートへのご連絡で、パッケージの変更・調整を無料で承ります。",
      },
    ],
    ctaTitle: "ApazPlayer VIP を今すぐ始めませんか？",
    ctaSub:
      "メンバーコードでメンバーエリアへログインするか、年中無休サポートへお気軽にご連絡ください。",
  },

  ru: {
    dir: "ltr",
    docTitle: "Каталог ApazPlayer VIP — Русская версия",
    editionTop: "Русская версия",
    editionPill: "Россия · СНГ · Европа",
    footerRight: "Без обязательств · Разовый платёж · Поддержка 7/7",
    coverEyebrow: "VIP КАТАЛОГ",
    coverH1A: "Все развлечения мира.",
    coverH1B: "В одном приложении.",
    coverLead:
      "Первый канал, Россия 1, ТНТ, СТС, Матч ТВ, Setanta Sports, Netflix, Disney+, Prime Video и более 80 000 фильмов и сериалов в 4K / 8K — прямо на вашем ТВ, приставке или компьютере.",
    coverCaption: "Кинокачество 4K HDR и 8K · Технология Anti-Freeze 99,9 %",
    pillars: [
      { v: "От 7,50 €", u: " / мес", l: "Тарифы на 1, 3, 6 или 12 мес." },
      { v: "100 % Свобода", u: "", l: "Без автопродления" },
      { v: "В день заказа", u: "", l: "Быстрая активация по MAC" },
    ],
    devicesOneLine:
      "Samsung TV · LG TV · Android TV · Fire Stick · PS5 · Windows · macOS · Apple TV · Смартфоны",
    p2Header: "Пакет Россия, СНГ и Европа",
    p2Eyebrow: "ПОЛНЫЙ РУССКОЯЗЫЧНЫЙ ПАКЕТ",
    p2H2A: "Любимые каналы.",
    p2H2B: "Ничего лишнего.",
    p2Lead:
      "Подобрано для русскоязычной аудитории: федеральные и развлекательные каналы, Матч ТВ, Setanta, киноканалы, новости и детские программы — в Full HD, 4K и 8K.",
    categories: [
      {
        kicker: "ОБЩИЕ И РАЗВЛЕЧЕНИЯ",
        title: "Все главные телеканалы",
        desc: "Федеральные, развлекательные и популярные каналы России, СНГ и Европы в HD и 4K.",
        items: [
          "Первый канал · Россия 1",
          "НТВ · ТНТ · СТС · Пятница",
          "РЕН ТВ · ТВ-3 · Че",
          "2x2 · Домашний · Звезда",
          "Европейские каналы",
        ],
      },
      {
        kicker: "СПОРТ LIVE И PPV",
        title: "Каждый большой матч в прямом эфире",
        desc: "Лига чемпионов, АПЛ, РПЛ, КХЛ, НХЛ, НБА, Формула-1, UFC и теннис в 60 FPS без зависаний.",
        items: [
          "Матч ТВ · Матч Премьер",
          "Матч Футбол 1-3",
          "Setanta Sports 1-2",
          "Eurosport 1-2 · KHL Prime",
          "UEFA Champions League PPV",
        ],
      },
      {
        kicker: "КИНО И СЕРИАЛЫ",
        title: "Премьеры кино у вас дома",
        desc: "Кинопремьера, Кинохит, Amedia Premium, HBO и круглосуточные киноканалы в 4K.",
        items: [
          "Кинопремьера · Кинохит",
          "Amedia Premium · HBO",
          "Киносемья · Кинокомедия",
          "TV1000 · VIP Premiere",
          "Кино 24/7 Русский VOD",
        ],
      },
      {
        kicker: "НОВОСТИ, ДОК И ДЕТЯМ",
        title: "Для всей семьи",
        desc: "Новости 24/7, документальные каналы 4K и детские программы — 100 % безопасно для семьи.",
        items: [
          "Россия 24 · Euronews",
          "National Geographic",
          "Discovery · Моя Планета",
          "Карусель · Мульт",
          "Cartoon Network · Disney",
        ],
      },
    ],
    wnKicker: "НУЖНЫ ДРУГИЕ СТРАНЫ?",
    wnTitle: "Доступны 20 региональных пакетов и International Full",
    wnDesc:
      "Восточная Европа, Германия, Франция, Великобритания, США, Турция, Азия… или полный доступ ко <strong>всему миру</strong> (211 Live-пакетов и 262 категории VOD).",
    wnStat1Val: "24",
    wnStat1Lbl: "Live-пакетов",
    wnStat2Val: "32",
    wnStat2Lbl: "Категорий VOD",
    p3Header: "Фильмы, сериалы и VOD-платформы",
    p3Eyebrow: "МЕДИАТЕКА ПО ЗАПРОСУ · ОБНОВЛЕНИЕ КАЖДЫЙ ДЕНЬ",
    p3H2A: "Все платформы мира.",
    p3H2B: "Собраны в одном месте.",
    p3Lead:
      "Более <strong>80 000 фильмов и сериалов</strong> с русской озвучкой, субтитрами и мультиязычными дорожками в 4K HDR Dolby Vision и 8K. Новинки добавляются ежедневно.",
    platBadgeOverride: {
      "Films & Séries": "Фильмы и сериалы",
      "Docs & Séries": "Док. и сериалы",
      "Anime VOST/VF": "Аниме озвучка/суб",
    },
    showcase: [
      {
        tag: "Dolby Vision и 8K",
        title: "Кино и блокбастеры",
        desc: "Свежие кинопремьеры, культовые саги и классика в 4K и 8K.",
      },
      {
        tag: "Новые серии каждый день",
        title: "Сериалы и оригиналы",
        desc: "Полные сезоны Netflix, Prime Video, Disney+, Apple TV+ и HBO Max.",
      },
      {
        tag: "4K · 60 FPS",
        title: "Спорт и главные события",
        desc: "Футбол, хоккей, Формула-1, НБА, UFC и теннис без единого зависания.",
      },
    ],
    cmpEyebrow: "ЭКОНОМИЯ ДО 90 % В МЕСЯЦ",
    cmpTitle: "Зачем оплачивать 5 разных подписок?",
    cmpSub:
      "Прямой спорт, любимые телеканалы и все VOD-каталоги в одном простом тарифе без привязки карты.",
    cmpOldLbl: "Разные подписки",
    cmpOldVal: "100+ €",
    cmpUnit: "/ мес",
    cmpNewLbl: "ApazPlayer VIP",
    cmpNewVal: "7,50 €",
    p4Header: "Тарифы и цены",
    p4Eyebrow: "ПРОЗРАЧНЫЕ ЦЕНЫ · РАЗОВЫЙ ПЛАТЁЖ",
    p4H2A: "Выберите удобный срок.",
    p4H2B: "Без автосписаний.",
    p4Lead:
      "Каждый тариф включает выбранный региональный пакет и все 4K/8K VOD-платформы. Без контракта и скрытых продлений.",
    monthlyPrefix: "всего",
    oneTimeSuffix: "· разовый платёж",
    shortDurs: { sub_1m: "1 месяц", sub_3m: "3 месяца", sub_6m: "6 месяцев", sub_12m: "1 год" },
    planCopy: {
      sub_1m: {
        badge: "Старт",
        title: "Подписка 1 месяц",
        features: [
          "1 полный месяц на вашем MAC-адресе",
          "Пакет страны на выбор + 4K/8K VOD",
          "Без автоматического продления",
          "Быстрая активация в день заказа",
        ],
      },
      sub_3m: {
        badge: "Квартал",
        title: "Подписка 3 месяца",
        features: [
          "3 полных месяца на вашем MAC-адресе",
          "Пакет страны на выбор + 4K/8K VOD",
          "Технология Anti-Freeze и стабильность",
          "Поддержка 7/7 и ежедневный VOD",
        ],
      },
      sub_6m: {
        badge: "Гибкий",
        title: "Подписка 6 месяцев",
        features: [
          "6 полных месяцев на вашем MAC-адресе",
          "Пакет страны на выбор + 4K/8K VOD",
          "Технология Anti-Freeze 99,9 %",
          "Ежедневные новинки + поддержка 7/7",
        ],
      },
      sub_12m: {
        badge: "Лучшая цена",
        title: "Подписка 1 год",
        features: [
          "12 полных месяцев на вашем MAC-адресе",
          "Пакет страны на выбор + 4K/8K VOD",
          "Спорт PPV, Лига чемпионов и Live",
          "Приоритет 7/7 и бесплатная смена пакета",
        ],
      },
    },
    optWorldPill: "ВЕСЬ МИР",
    optWorldTitle: "Пакет International Full",
    optWorldDesc:
      "Нужны каналы всех стран мира (Европа, СНГ, США, Канада, Ближний Восток, Азия — 211 Live-пакетов и 262 категории VOD)?",
    optAdultPill: "ОПЦИЯ +18",
    optAdultTitle: "100 % Семейный по умолчанию",
    optAdultDesc:
      "По умолчанию контент 18+ полностью отключён. Опцию можно добавить по желанию и закрыть <strong>родительским PIN-кодом</strong> в ApazPlayer.",
    pinSuffix: "PIN-код",
    reassurance: [
      ["Разовый платёж", "Без автопродления"],
      ["Активация за 24ч", "Прямо на ваш MAC-адрес"],
      ["Anti-Freeze 99,9 %", "Серверы Full HD, 4K и 8K"],
      ["Поддержка 7/7", "Смена пакета бесплатно (1 год)"],
    ],
    p5Header: "Установка и контакты",
    p5Eyebrow: "БЫСТРЫЙ СТАРТ",
    p5H2A: "Готово за 3 шага.",
    p5H2B: "На любых экранах.",
    steps: [
      {
        t: "Откройте ApazPlayer",
        d: "Запустите приложение на ТВ, PS5, ПК или смартфоне — ваш <strong>MAC-адрес</strong> отобразится автоматически.",
      },
      {
        t: "Выберите тариф",
        d: "Укажите MAC-адрес и срок (1, 3, 6 или 12 мес.) в <strong>Личном кабинете</strong> или через службу поддержки 7/7.",
      },
      {
        t: "Смотрите в тот же день",
        d: "После письма о подтверждении перезапустите ApazPlayer: <strong>все каналы и VOD</strong> загрузятся сами.",
      },
    ],
    devices: [
      ["Smart TV Samsung", "Tizen OS"],
      ["Smart TV LG", "webOS"],
      ["Android TV / Fire TV", "Google TV / Box"],
      ["PlayStation 5", "Отдельное приложение"],
      ["Windows и macOS", "ПК и Mac"],
      ["Apple TV и смартфоны", "iOS и Android"],
    ],
    revHead: "ОТЗЫВЫ УЧАСТНИКОВ",
    revSub: "Москва · Алматы · Берлин",
    reviews: [
      {
        name: "Алексей К.",
        loc: "Москва",
        quote:
          "Смотрю Лигу чемпионов и КХЛ в 4K на LG TV — ни одного зависания. Сразу взял подписку на год.",
      },
      {
        name: "Дмитрий В.",
        loc: "Берлин, Германия",
        quote:
          "Подключил на PS5 и Samsung TV за 2 минуты по MAC. Все русские, немецкие каналы и огромная база фильмов в 4K.",
      },
      {
        name: "Тимур С.",
        loc: "Алматы",
        quote:
          "Матч ТВ, Setanta, Netflix и новинки кино в одном приложении. Поддержка отвечает очень быстро, рекомендую.",
      },
    ],
    faqHead: "ЧАСТЫЕ ВОПРОСЫ",
    faqSub: "Рекомендуемая скорость: 10 Мбит/с (FHD) · 20 Мбит/с (4K)",
    faqs: [
      {
        q: "Есть ли автоматическое продление?",
        a: "Никогда. Вы оплачиваете один раз за выбранный срок (1, 3, 6 или 12 месяцев). Никаких скрытых списаний.",
      },
      {
        q: "Какая скорость интернета нужна?",
        a: "Обычного интернета достаточно: 10 Мбит/с для Full HD и 20 Мбит/с для 4K / 8K благодаря серверам Anti-Freeze.",
      },
      {
        q: "Можно ли сменить пакет позже?",
        a: "Да! На годовом тарифе смена или настройка регионального пакета бесплатна через поддержку 7/7.",
      },
    ],
    ctaTitle: "Готовы активировать доступ ApazPlayer VIP?",
    ctaSub:
      "Войдите в Личный кабинет с персональным кодом или напишите в поддержку 7/7.",
  },

  zh: {
    dir: "ltr",
    docTitle: "ApazPlayer VIP 官方目录 — 中文版",
    editionTop: "中文版",
    editionPill: "中国 · 港澳台 · 亚洲版",
    footerRight: "无合约绑定 · 一次性付款 · 7天客服支持",
    coverEyebrow: "VIP 专属目录",
    coverH1A: "汇聚全球精彩视界，",
    coverH1B: "一个应用全部搞定。",
    coverLead:
      "CCTV 央视全套、卫视频道、香港 TVB、凤凰卫视、台湾频道、体育直播、Netflix、Disney+、Prime Video 及 80,000+ 部 4K / 8K 影视剧 — 直达您的电视、主机与电脑。",
    coverCaption: "4K HDR & 8K 影院级画质 · 99.9% 防卡顿技术",
    pillars: [
      { v: "低至 7.50 €", u: " / 月", l: "1、3、6 或 12 个月灵活方案" },
      { v: "100% 自由", u: "", l: "绝无自动续费扣款" },
      { v: "当天开通", u: "", l: "直接绑定您的 MAC 地址" },
    ],
    devicesOneLine:
      "三星电视 · LG 电视 · Android TV · Fire Stick · PS5 · Windows · macOS · Apple TV · 手机",
    p2Header: "华语、港澳台及亚洲精选",
    p2Eyebrow: "完整华语及亚洲直播阵容",
    p2H2A: "想看的华语频道，",
    p2H2B: "一目了然，即点即播。",
    p2Lead:
      "专为华人用户精选：央视 CCTV、各大卫视、香港 TVB、凤凰卫视、台湾热门频道以及日韩东南亚精选，全高清 Full HD、4K 与 8K 流畅呈现。",
    categories: [
      {
        kicker: "综合与华语卫视",
        title: "热门华语与港澳台频道",
        desc: "涵盖内地央视、热门卫视、香港翡翠台、凤凰卫视及台湾主流娱乐频道。",
        items: [
          "CCTV 1-6 央视综合",
          "TVB 翡翠台 · 凤凰卫视",
          "湖南 · 浙江 · 东方卫视",
          "台湾热门综合频道",
          "日韩 NHK · KBS · tvN",
        ],
      },
      {
        kicker: "体育直播与 PPV",
        title: "顶级赛事 60 帧流畅直播",
        desc: "欧冠、英超、NBA、F1、UFC、网球与亚洲顶级赛事，防卡顿高清直击。",
        items: [
          "CCTV-5 体育频道",
          "beIN Sports Asia",
          "SPOTV · J Sports",
          "Astro SuperSport",
          "UEFA 欧冠 & 全球 PPV",
        ],
      },
      {
        kicker: "华语影院与剧集",
        title: "把高清影院搬回家",
        desc: "天映频道、卫视电影台、最新华语大片、港台热剧及 24 小时影院轮播。",
        items: [
          "天映频道 Celestial",
          "卫视电影台 Star Movies",
          "WOWOW · OCN 亚洲剧",
          "最新华语院线 VOD",
          "Netflix 24/7 · 4K 影院",
        ],
      },
      {
        kicker: "新闻、纪录与少儿",
        title: "全家老少安心畅享",
        desc: "国际华语新闻、4K 自然纪录片与热门动漫少儿节目 — 默认 100% 家庭纯净版。",
        items: [
          "凤凰资讯 · CNA 新加坡",
          "NHK World · Arirang",
          "国家地理 · Discovery",
          "Animax · Crunchyroll",
          "动漫与少儿精选专区",
        ],
      },
    ],
    wnKicker: "需要欧美或其他地区频道？",
    wnTitle: "支持全球 20 大地区套餐及全球全能包",
    wnDesc:
      "除华语及亚洲套餐外，还可选择法国、英国、美国、加拿大、欧洲等 20 个地区，或直接升级<strong>全球全能包</strong>（全球 211 个直播包 + 262 个点播分类）。",
    wnStat1Val: "15",
    wnStat1Lbl: "亚洲直播包",
    wnStat2Val: "28",
    wnStat2Lbl: "亚洲点播分类",
    p3Header: "电影、剧集与 VOD 平台",
    p3Eyebrow: "海量点播片库 · 每日持续更新",
    p3H2A: "全球主流流媒体，",
    p3H2B: "尽收眼底，无需切换。",
    p3Lead:
      "收录超过 <strong>80,000 部电影、剧集与动漫</strong>，支持 4K HDR Dolby Vision 与 8K 画质及多语言字幕。最新院线大片与热播剧集每日同步更新。",
    platBadgeOverride: {
      "Films & Séries": "热门电影与剧集",
      "Docs & Séries": "纪录片与剧集",
      "Anime VOST/VF": "热门日漫番剧",
    },
    showcase: [
      {
        tag: "Dolby Vision & 8K",
        title: "院线大片与华语电影",
        desc: "最新票房巨制、经典系列与高分华语影片，4K/8K 超清呈现。",
      },
      {
        tag: "每日同步更新",
        title: "热播剧集与原创大作",
        desc: "Netflix、Prime Video、Disney+、Apple TV+ 与 HBO Max 全季收录。",
      },
      {
        tag: "4K · 60 FPS",
        title: "顶级体育与赛事回放",
        desc: "欧冠、英超、NBA、F1 与 UFC 超流畅直播，告别缓冲。",
      },
    ],
    cmpEyebrow: "每月立省高达 90%",
    cmpTitle: "何必同时订阅 5 个不同的会员？",
    cmpSub: "体育直播、华语电视与全球主流流媒体片库合二为一，无合约无隐形消费。",
    cmpOldLbl: "分开订阅合计",
    cmpOldVal: "100+ €",
    cmpUnit: "/ 月",
    cmpNewLbl: "ApazPlayer VIP",
    cmpNewVal: "7.50 €",
    p4Header: "套餐与价格",
    p4Eyebrow: "透明定价 · 一次性买断付款",
    p4H2A: "按需选择时长，",
    p4H2B: "绝无自动续费。",
    p4Lead:
      "所有方案均包含您自选的地区频道包及全部 4K/8K 点播平台。无需绑定信用卡，无任何自动扣款。",
    monthlyPrefix: "折合",
    oneTimeSuffix: "· 一次性付款",
    shortDurs: { sub_1m: "1 个月", sub_3m: "3 个月", sub_6m: "6 个月", sub_12m: "1 年" },
    planCopy: {
      sub_1m: {
        badge: "体验装",
        title: "1 个月套餐",
        features: [
          "在您的 MAC 地址上完整开通 1 个月",
          "自选地区频道包 + 4K/8K 点播片库",
          "绝无自动续费，零合约压力",
          "下单当天极速配置开通",
        ],
      },
      sub_3m: {
        badge: "季度优惠",
        title: "3 个月套餐",
        features: [
          "在您的 MAC 地址上完整开通 3 个月",
          "自选地区频道包 + 4K/8K 点播片库",
          "防卡顿 Anti-Freeze 高稳定服务器",
          "7 天客服支持与每日影视更新",
        ],
      },
      sub_6m: {
        badge: "灵活之选",
        title: "6 个月套餐",
        features: [
          "在您的 MAC 地址上完整开通 6 个月",
          "自选地区频道包 + 4K/8K 点播片库",
          "99.9% 防卡顿高稳定服务器",
          "每日更新电影剧集 + 7 天客服",
        ],
      },
      sub_12m: {
        badge: "超值推荐",
        title: "1 年套餐",
        features: [
          "在您的 MAC 地址上完整开通 12 个月",
          "自选地区频道包 + 4K/8K 点播片库",
          "全球体育 PPV、欧冠及大型直播",
          "7 天优先客服 + 免费更换地区包",
        ],
      },
    },
    optWorldPill: "全球全能",
    optWorldTitle: "全球全能包 (International Full)",
    optWorldDesc:
      "想畅看全球所有国家与地区（华语亚洲、欧美、中东、拉美等 — 211 个直播包 + 262 个点播分类）？",
    optAdultPill: "+18 可选",
    optAdultTitle: "默认 100% 家庭纯净版",
    optAdultDesc:
      "所有套餐默认不含任何成人内容。如需开通（+18）分类可按需选配，并支持在应用内设置<strong>家长 PIN 密码锁</strong>。",
    pinSuffix: "支持 PIN 锁",
    reassurance: [
      ["一次性付款", "绝无自动续费扣款"],
      ["当天极速开通", "专人配置至您的 MAC"],
      ["99.9% 防卡顿", "Full HD / 4K / 8K 稳定源"],
      ["7 天中文支持", "年卡享免费换包服务"],
    ],
    p5Header: "安装指南与联系我们",
    p5Eyebrow: "快速上手",
    p5H2A: "仅需 3 步，",
    p5H2B: "全设备即刻畅享。",
    steps: [
      {
        t: "打开 ApazPlayer",
        d: "在电视、PS5、电脑或手机上启动应用，屏幕将自动显示您的 <strong>MAC 地址</strong>。",
      },
      {
        t: "选择您的方案",
        d: "在<strong>会员中心</strong>或联系 7 天客服，提供您的 MAC 地址及所需时长（1 至 12 个月）。",
      },
      {
        t: "当天开通即看",
        d: "收到开通确认邮件后重启 ApazPlayer，<strong>全部直播频道与点播片库</strong>将自动加载。",
      },
    ],
    devices: [
      ["三星智能电视", "Tizen OS"],
      ["LG 智能电视", "webOS"],
      ["Android TV / 电视盒", "Google TV / Fire TV"],
      ["PlayStation 5", "专属客户端"],
      ["Windows & macOS", "PC 与 Mac"],
      ["Apple TV 与手机", "iOS 与 Android"],
    ],
    revHead: "会员真实评价",
    revSub: "上海 · 香港 · 巴黎",
    reviews: [
      {
        name: "陈先生",
        loc: "法国 · 巴黎",
        quote:
          "在海外也能流畅看央视、TVB 和国内热剧，画质清晰不卡顿，家人非常满意，直接续了一年。",
      },
      {
        name: "林女士",
        loc: "中国香港",
        quote:
          "界面像 Apple 一样简洁，Netflix、Disney+ 和体育直播都在一个软件里，用 MAC 当天就开通了。",
      },
      {
        name: "张先生",
        loc: "新加坡",
        quote:
          "PS5 和 LG 电视都能用，欧冠 4K 直播非常稳，没有自动续费这点让人很放心。",
      },
    ],
    faqHead: "常见问题",
    faqSub: "建议网速：10 Mbps（全高清）· 20 Mbps（4K）",
    faqs: [
      {
        q: "到期后会自动续费扣款吗？",
        a: "绝对不会。所有方案均为一次性买断付款（1、3、6 或 12 个月），没有任何隐藏费用或自动续费。",
      },
      {
        q: "观看 4K 需要多快的网速？",
        a: "普通家用宽带或 4G/5G 即可：全高清建议 10 Mbps，4K / 8K 建议 20 Mbps 以上即可流畅播放。",
      },
      {
        q: "后续可以更换地区频道包吗？",
        a: "可以！订阅 1 年套餐的用户，随时联系 7 天客服即可免费更换或调整您的地区频道包。",
      },
    ],
    ctaTitle: "准备好开通您的 ApazPlayer VIP 了吗？",
    ctaSub: "使用您的专属会员码登录会员中心，或随时联系我们的 7 天客服团队。",
  },

  de: {
    dir: "ltr",
    docTitle: "ApazPlayer VIP Katalog — Edition Deutschland, Österreich & Schweiz",
    editionTop: "Edition DACH",
    editionPill: "Edition Deutschland · Österreich · Schweiz",
    footerRight: "Ohne Vertragsbindung · Einmalzahlung · Support 7/7",
    coverEyebrow: "VIP-KATALOG",
    coverH1A: "Dein gesamtes Entertainment.",
    coverH1B: "Eine einzige App.",
    coverLead:
      "ARD, ZDF, RTL, ProSieben, Sky Sport Bundesliga, DAZN, ORF, SRF, Netflix, Disney+, Prime Video und über 80.000 Filme & Serien in 4K / 8K — direkt auf deinem TV, deiner Konsole oder deinem Computer.",
    coverCaption: "4K HDR & 8K Kinoqualität · Anti-Freeze-Technologie 99,9 %",
    pillars: [
      { v: "Ab 7,50 €", u: " / Monat", l: "Tarife für 1, 3, 6 oder 12 Monate" },
      { v: "100 % Frei", u: "", l: "Keine automatische Verlängerung" },
      { v: "In 24 Std.", u: "", l: "Schnelle Aktivierung per MAC-Adresse" },
    ],
    devicesOneLine:
      "Samsung TV · LG TV · Android TV · Fire Stick · PS5 · Windows · macOS · Apple TV · Mobil",
    p2Header: "Bouquet Deutschland, Österreich & Schweiz",
    p2Eyebrow: "KOMPLETTES DACH-BOUQUET",
    p2H2A: "Deine deutschsprachigen Sender.",
    p2H2B: "Ohne langes Suchen.",
    p2Lead:
      "Speziell für Deutschland, Österreich & die Schweiz zusammengestellt: ARD, ZDF, RTL, ProSieben, Sky Sport Bundesliga, DAZN, ORF und SRF — übersichtlich sortiert in Full HD, 4K & 8K.",
    categories: [
      {
        kicker: "VOLLPROGRAMM & UNTERHALTUNG",
        title: "Alle deine Lieblingssender",
        desc: "Alle großen Sender aus Deutschland, Österreich und der Schweiz in gestochen scharfem Full HD & 4K.",
        items: [
          "Das Erste (ARD) · ZDF",
          "RTL · Sat.1 · ProSieben",
          "VOX · Kabel Eins · RTLZWEI",
          "ORF 1 & 2 · ServusTV",
          "SRF 1 & 2 (Schweiz)",
          "3sat · Arte · Nitro",
        ],
      },
      {
        kicker: "LIVE-SPORT & PPV",
        title: "Jedes Topspiel live erleben",
        desc: "Bundesliga, Champions League, Formel 1, NBA, UFC, Tennis & Eishockey flüssig in 60 FPS.",
        items: [
          "Sky Sport Bundesliga 1-10",
          "Sky Sport F1 & Top Event",
          "DAZN 1 & 2 DE",
          "MagentaSport",
          "Sport1 · Eurosport DE",
          "UEFA Champions League PPV",
        ],
      },
      {
        kicker: "KINO, SERIEN & PREMIUM",
        title: "Großes Kino für zu Hause",
        desc: "Sky Cinema, Sky Atlantic, Blockbuster-Kanäle und 24/7-Filmprogramme mit Mehrfach-Audio & Untertiteln.",
        items: [
          "Sky Cinema Premieren",
          "Sky Cinema Action & Fun",
          "Sky Atlantic & One",
          "Warner TV Film & Serie",
          "Netflix DE 24/7",
          "Prime Video & Box Office",
        ],
      },
      {
        kicker: "NEWS, DOKUS & KINDER",
        title: "Für die ganze Familie",
        desc: "Nachrichten rund um die Uhr, 4K-Dokumentationen und Kinderprogramme — standardmäßig 100 % familienfreundlich.",
        items: [
          "ntv · WELT · Tagesschau24",
          "National Geographic",
          "Discovery · DMAX",
          "Super RTL · KiKA",
          "Disney Channel DE",
          "Nickelodeon · Cartoonito",
        ],
      },
    ],
    wnKicker: "WEITERE LÄNDER GEWÜNSCHT?",
    wnTitle: "20 weitere Länder-Bouquets & International Full Pack verfügbar",
    wnDesc:
      "Frankreich, Italien, Niederlande, Großbritannien, Spanien, Türkei, USA, Kanada… oder unbegrenzter Zugriff auf die <strong>ganze Welt</strong> (211 Live-Pakete & 262 VOD-Kategorien).",
    wnStat1Val: "13",
    wnStat1Lbl: "Live-Pakete DACH",
    wnStat2Val: "27",
    wnStat2Lbl: "VOD-Kategorien DE",
    p3Header: "Filme, Serien & VOD-Plattformen",
    p3Eyebrow: "ON-DEMAND-MEDIATHEK · TÄGLICH AKTUALISIERT",
    p3H2A: "Alle deine Plattformen.",
    p3H2B: "Vereint an einem Ort.",
    p3Lead:
      "Über <strong>80.000 Filme und Serien</strong> auf Deutsch, Englisch und mit Multi-Audio in 4K HDR Dolby Vision & 8K. Neueste Kinostarts und aktuelle Episoden werden täglich hinzugefügt.",
    platBadgeOverride: {
      "Films & Séries": "Filme & Serien",
      "Docs & Séries": "Dokus & Serien",
      "Anime VOST/VF": "Anime OmU / DE",
    },
    showcase: [
      {
        tag: "Dolby Vision & 8K",
        title: "Kino & Blockbuster",
        desc: "Aktuelle Kinohits, Kult-Sagas und Klassiker auf Deutsch & im Originalton.",
      },
      {
        tag: "Täglich neue Episoden",
        title: "Serien & Originals",
        desc: "Komplette Staffeln von Netflix, Prime Video, Disney+, Apple TV+ und HBO Max.",
      },
      {
        tag: "4K · 60 FPS",
        title: "Replays & Großevents",
        desc: "Bundesliga, Champions League, Formel 1, NBA, UFC und Tennis gestochen scharf.",
      },
    ],
    cmpEyebrow: "BIS ZU 90 % SPAREN",
    cmpTitle: "Warum 5 separate Abos bezahlen?",
    cmpSub:
      "Live-Sport, deutschsprachige TV-Sender und VOD-Kataloge in einem einzigen Paket ohne Abo-Falle.",
    cmpOldLbl: "Einzelne Abos",
    cmpOldVal: "100+ €",
    cmpUnit: "/ Monat",
    cmpNewLbl: "ApazPlayer VIP",
    cmpNewVal: "7,50 €",
    p4Header: "Tarife & Preise",
    p4Eyebrow: "KLARE PREISE · EINMALZAHLUNG",
    p4H2A: "Wähle deine Laufzeit.",
    p4H2B: "Keine automatische Abbuchung.",
    p4Lead:
      "Alle Tarife beinhalten dein DACH-Bouquet (Deutschland, Österreich & Schweiz) sowie alle 4K/8K VOD-Plattformen. Keine Vertragsbindung, keine automatische Verlängerung.",
    monthlyPrefix: "nur",
    oneTimeSuffix: "· Einmalzahlung",
    shortDurs: { sub_1m: "1 Monat", sub_3m: "3 Monate", sub_6m: "6 Monate", sub_12m: "1 Jahr" },
    optWorldPill: "WELTWEIT",
    optWorldTitle: "International Full Pack",
    optWorldDesc:
      "Möchtest du Zugriff auf alle Länder (Europa, Amerika, Naher Osten, Asien… — 211 Live-Pakete & 262 VOD-Kategorien)?",
    optAdultPill: "OPTION +18",
    optAdultTitle: "Standardmäßig 100 % familienfreundlich",
    optAdultDesc:
      "Standardmäßig sind keine Erwachseneninhalte enthalten. Die Option (+18) ist freiwillig und in ApazPlayer per <strong>Jugendschutz-PIN</strong> sperrbar.",
    pinSuffix: "PIN-Schutz",
    reassurance: [
      ["Einmalzahlung", "Keine Abo-Verlängerung"],
      ["Aktiv in 24 Std.", "Direkt auf deiner MAC"],
      ["Anti-Freeze 99,9 %", "Stabile Full HD / 4K / 8K Server"],
      ["Support 7/7", "Gratis Bouquet-Wechsel (1 Jahr)"],
    ],
    p5Header: "Einrichtung & Kontakt",
    p5Eyebrow: "SCHNELLSTART",
    p5H2A: "Startklar in 3 Schritten.",
    p5H2B: "Auf all deinen Bildschirmen.",
    steps: [
      {
        t: "ApazPlayer öffnen",
        d: "Starte die App auf deinem TV, deiner PS5, deinem PC oder Smartphone: deine <strong>MAC-Adresse</strong> erscheint automatisch auf dem Bildschirm.",
      },
      {
        t: "Laufzeit wählen",
        d: "Gib deine MAC-Adresse und Wunschdauer (1, 3, 6 oder 12 Monate) in deinem <strong>Mitgliederbereich</strong> oder bei unserem Support an.",
      },
      {
        t: "Noch heute genießen",
        d: "Nach unserer Bestätigungs-E-Mail startest du ApazPlayer neu: <strong>alle Sender und VOD-Inhalte</strong> laden ganz automatisch.",
      },
    ],
    devices: [
      ["Samsung Smart TV", "Tizen OS"],
      ["LG Smart TV", "webOS"],
      ["Android TV & Fire Stick", "Google TV / TV-Box"],
      ["PlayStation 5", "Eigene App"],
      ["Windows & macOS", "PC & Mac"],
      ["Apple TV & Mobil", "iOS & Android"],
    ],
    revHead: "BEWERTUNGEN UNSERER MITGLIEDER",
    revSub: "Deutschland · Österreich · Schweiz",
    reviews: [
      {
        name: "Markus K.",
        loc: "München, Deutschland",
        quote:
          "Bundesliga und Champions League in 4K ohne einen einzigen Aussetzer auf meinem Samsung TV. Habe direkt das Jahresabo genommen.",
      },
      {
        name: "Lukas W.",
        loc: "Wien, Österreich",
        quote:
          "In 2 Minuten über die MAC-Adresse auf meiner LG TV und PS5 eingerichtet. ORF, Sky Sport und riesige VOD-Auswahl — top!",
      },
      {
        name: "Stefan B.",
        loc: "Zürich, Schweiz",
        quote:
          "SRF, deutsche Sender und über 80.000 Filme & Serien in einer App. Gestochen scharfes Bild und sehr schneller Support.",
      },
    ],
    faqHead: "HÄUFIGE FRAGEN",
    faqSub: "Empfohlene Verbindung: 10 Mbit/s (FHD) · 20 Mbit/s (4K)",
    faqs: [
      {
        q: "Gibt es eine automatische Verlängerung?",
        a: "Niemals. Du zahlst einmalig für die gewählte Laufzeit (1, 3, 6 oder 12 Monate). Keine versteckten Abbuchungen.",
      },
      {
        q: "Welche Internetgeschwindigkeit wird benötigt?",
        a: "Ein normaler Anschluss reicht aus: 10 Mbit/s für Full HD und 20 Mbit/s für 4K / 8K dank unserer Anti-Freeze-Server.",
      },
      {
        q: "Kann ich mein Bouquet später wechseln?",
        a: "Ja! Beim 1-Jahres-Tarif ist der Wechsel oder die Anpassung des Bouquets auf Anfrage beim 7/7-Support kostenlos enthalten.",
      },
    ],
    ctaTitle: "Bereit für deinen ApazPlayer VIP-Zugang?",
    ctaSub:
      "Melde dich mit deinem persönlichen Code im Mitgliederbereich an oder schreib uns 7 Tage die Woche.",
  },

  it: {
    dir: "ltr",
    docTitle: "Catalogo ApazPlayer VIP — Edizione Italia",
    editionTop: "Edizione Italia",
    editionPill: "Edizione Italia · Svizzera",
    footerRight: "Senza vincoli · Pagamento unico · Supporto 7/7",
    coverEyebrow: "CATALOGO VIP",
    coverH1A: "Tutto il tuo intrattenimento.",
    coverH1B: "Un'unica applicazione.",
    coverLead:
      "Rai, Mediaset, Sky Sport, DAZN Serie A, Sky Cinema, Netflix, Disney+, Prime Video e oltre 80.000 film e serie in 4K / 8K — direttamente su TV, console o computer.",
    coverCaption: "Qualità cinema 4K HDR & 8K · Tecnologia Anti-Freeze 99,9%",
    pillars: [
      { v: "Da 7,50 €", u: " / mese", l: "Piani da 1, 3, 6 o 12 mesi" },
      { v: "100% Libero", u: "", l: "Nessun rinnovo automatico" },
      { v: "Entro 24h", u: "", l: "Attivazione rapida su indirizzo MAC" },
    ],
    devicesOneLine:
      "Samsung TV · LG TV · Android TV · Fire Stick · PS5 · Windows · macOS · Apple TV · Mobile",
    p2Header: "Bouquet Italia & Svizzera",
    p2Eyebrow: "BOUQUET ITALIANO COMPLETO",
    p2H2A: "I tuoi canali italiani.",
    p2H2B: "Senza dover cercare.",
    p2Lead:
      "Un bouquet pensato per il pubblico italiano: Rai, Mediaset, Sky Sport, DAZN Serie A, Sky Cinema, Sky Atlantic e canali svizzeri — organizzati per categoria in Full HD, 4K & 8K.",
    categories: [
      {
        kicker: "GENERALISTI & INTRATTENIMENTO",
        title: "Tutti i tuoi canali quotidiani",
        desc: "L'intera offerta del digitale terrestre italiano e dei grandi canali di intrattenimento in Full HD & 4K.",
        items: [
          "Rai 1 · Rai 2 · Rai 3",
          "Canale 5 · Italia 1 · Rete 4",
          "La7 · TV8 · Nove",
          "Sky Uno · Sky Atlantic",
          "RSI La 1 & La 2 (Svizzera)",
          "Real Time · DMAX",
        ],
      },
      {
        kicker: "SPORT LIVE & PPV",
        title: "Ogni grande partita in diretta",
        desc: "Serie A, Champions League, Formula 1, MotoGP, NBA, UFC e Tennis a 60 FPS senza interruzioni.",
        items: [
          "DAZN Italia 1 & 2 (Serie A)",
          "Sky Sport Uno & Calcio",
          "Sky Sport F1 & MotoGP",
          "Sky Sport Tennis & NBA",
          "Eurosport 1 & 2 IT",
          "UEFA Champions League PPV",
        ],
      },
      {
        kicker: "CINEMA, SERIE & PREMIUM",
        title: "Il grande cinema a casa tua",
        desc: "Tutti i canali Sky Cinema, serie originali, anteprime esclusive e canali film 24/7 in italiano.",
        items: [
          "Sky Cinema Uno & Due",
          "Sky Cinema Action & Hits",
          "Sky Atlantic & Sky Serie",
          "Rai Movie · Iris",
          "Cine34 · Paramount",
          "Cinema 24/7 Multi-Audio",
        ],
      },
      {
        kicker: "NEWS, DOCUMENTARI & BAMBINI",
        title: "Per tutta la famiglia",
        desc: "Informazione 24/7, documentari in 4K e programmi per bambini — 100% sicuro per la famiglia di default.",
        items: [
          "Sky TG24 · Rai News 24",
          "Focus · National Geographic",
          "Discovery · History",
          "Rai Yoyo · Rai Gulp",
          "Boing · Cartoonito",
          "Nickelodeon · Disney",
        ],
      },
    ],
    wnKicker: "TI SERVONO ALTRI PAESI?",
    wnTitle: "Altri 20 bouquet internazionali & Pack International Full",
    wnDesc:
      "Francia, Germania, Regno Unito, Spagna, Portogallo, Paesi Bassi, Stati Uniti, Canada… oppure accesso illimitato al <strong>Mondo intero</strong> (211 pacchetti Live & 262 categorie VOD).",
    wnStat1Val: "11",
    wnStat1Lbl: "Pacchetti Live IT",
    wnStat2Val: "24",
    wnStat2Lbl: "Categorie VOD IT",
    p3Header: "Film, Serie & Piattaforme VOD",
    p3Eyebrow: "CATALOGO ON-DEMAND · AGGIORNATO OGNI GIORNO",
    p3H2A: "Tutte le tue piattaforme.",
    p3H2B: "Riunite in un solo posto.",
    p3Lead:
      "Oltre <strong>80.000 film e serie TV</strong> in italiano, lingua originale e multi-audio, in 4K HDR Dolby Vision & 8K. Le ultime uscite al cinema e i nuovi episodi aggiunti ogni giorno.",
    platBadgeOverride: {
      "Films & Séries": "Film & Serie",
      "Docs & Séries": "Doc & Serie",
      "Anime VOST/VF": "Anime SUB / ITA",
    },
    showcase: [
      {
        tag: "Dolby Vision & 8K",
        title: "Cinema & Blockbuster",
        desc: "Ultime uscite al botteghino, saghe cult e classici in italiano e con sottotitoli.",
      },
      {
        tag: "Nuovi episodi ogni giorno",
        title: "Serie & Produzioni Originali",
        desc: "Stagioni complete di Netflix, Prime Video, Disney+, Apple TV+ e HBO Max.",
      },
      {
        tag: "4K · 60 FPS",
        title: "Replay & Grandi Eventi",
        desc: "Serie A, Champions League, Formula 1, MotoGP, NBA e Tennis in diretta fluida.",
      },
    ],
    cmpEyebrow: "RISPARMIA FINO AL 90%",
    cmpTitle: "Perché pagare 5 abbonamenti separati?",
    cmpSub:
      "Sport in diretta, canali TV italiani e cataloghi VOD riuniti in un'unica formula senza vincoli.",
    cmpOldLbl: "Abbonamenti separati",
    cmpOldVal: "100+ €",
    cmpUnit: "/ mese",
    cmpNewLbl: "ApazPlayer VIP",
    cmpNewVal: "7,50 €",
    p4Header: "Piani & Tariffe",
    p4Eyebrow: "TARIFFE CHIARE · PAGAMENTO UNICO",
    p4H2A: "Scegli la tua durata.",
    p4H2B: "Zero addebiti automatici.",
    p4Lead:
      "Tutti i piani includono il tuo Bouquet Italia (Svizzera inclusa) e tutte le piattaforme VOD 4K/8K. Nessun vincolo, nessun rinnovo tacito.",
    monthlyPrefix: "solo",
    oneTimeSuffix: "· pagamento unico",
    shortDurs: { sub_1m: "1 Mese", sub_3m: "3 Mesi", sub_6m: "6 Mesi", sub_12m: "1 Anno" },
    optWorldPill: "MONDO INTERO",
    optWorldTitle: "Pack International Full",
    optWorldDesc:
      "Vuoi accedere a tutti i paesi (Europa, Americhe, Medio Oriente, Asia… — 211 pacchetti Live & 262 categorie VOD)?",
    optAdultPill: "OPZIONE +18",
    optAdultTitle: "100% Famiglia di default",
    optAdultDesc:
      "Nessun contenuto per adulti è incluso di default. L'opzione (+18) è facoltativa e proteggibile con <strong>codice PIN parentale</strong> in ApazPlayer.",
    pinSuffix: "PIN parentale",
    reassurance: [
      ["Pagamento unico", "Zero rinnovo automatico"],
      ["Attivazione in 24h", "Direttamente sul tuo MAC"],
      ["Anti-Freeze 99,9%", "Server Full HD, 4K & 8K"],
      ["Supporto 7/7", "Cambio bouquet gratis (1 Anno)"],
    ],
    p5Header: "Installazione & Contatti",
    p5Eyebrow: "AVVIO RAPIDO",
    p5H2A: "Pronto in 3 passaggi.",
    p5H2B: "Su tutti i tuoi schermi.",
    steps: [
      {
        t: "Apri ApazPlayer",
        d: "Avvia l'app su TV, PS5, PC o smartphone: il tuo <strong>indirizzo MAC</strong> appare automaticamente sullo schermo.",
      },
      {
        t: "Scegli il tuo piano",
        d: "Inserisci il tuo indirizzo MAC e la durata (1, 3, 6 o 12 mesi) nella tua <strong>Area Membri</strong> o tramite il nostro supporto.",
      },
      {
        t: "Guarda subito in giornata",
        d: "Appena ricevi l'e-mail di conferma, riavvia ApazPlayer: <strong>tutti i canali e il catalogo VOD</strong> si caricano da soli.",
      },
    ],
    devices: [
      ["Smart TV Samsung", "Tizen OS"],
      ["Smart TV LG", "webOS"],
      ["Android TV & Fire Stick", "Google TV / Box"],
      ["PlayStation 5", "App dedicata"],
      ["Windows & macOS", "PC & Mac"],
      ["Apple TV & Mobile", "iOS & Android"],
    ],
    revHead: "RECENSIONI DEI NOSTRI MEMBRI",
    revSub: "Italia · Svizzera",
    reviews: [
      {
        name: "Marco T.",
        loc: "Milano, Italia",
        quote:
          "Serie A e Champions League in 4K sulla mia Samsung TV senza alcun blocco. Ho subito scelto l'abbonamento annuale.",
      },
      {
        name: "Alessandro R.",
        loc: "Roma, Italia",
        quote:
          "Configurato su LG TV e PS5 in 2 minuti con l'indirizzo MAC. Sky Sport, DAZN e tantissimi film in italiano fluidissimi.",
      },
      {
        name: "Matteo B.",
        loc: "Lugano, Svizzera",
        quote:
          "RSI, Rai, Sky Cinema e oltre 80.000 film e serie in un'unica app. Qualità video impressionante e assistenza rapidissima.",
      },
    ],
    faqHead: "DOMANDE FREQUENTI",
    faqSub: "Connessione consigliata: 10 Mbps (FHD) · 20 Mbps (4K)",
    faqs: [
      {
        q: "È previsto il rinnovo automatico?",
        a: "Mai. Paghi una sola volta per la durata scelta (1, 3, 6 o 12 mesi). Nessun addebito nascosto.",
      },
      {
        q: "Che connessione internet serve?",
        a: "Basta una normale connessione domestica: 10 Mbps per il Full HD e 20 Mbps per il 4K / 8K grazie ai server Anti-Freeze.",
      },
      {
        q: "Posso cambiare bouquet in seguito?",
        a: "Sì! Con il piano 1 Anno il cambio o l'aggiornamento del bouquet è gratuito su semplice richiesta al supporto 7/7.",
      },
    ],
    ctaTitle: "Pronto ad attivare il tuo accesso ApazPlayer VIP?",
    ctaSub:
      "Accedi alla tua Area Membri con il tuo codice personale oppure scrivici 7 giorni su 7.",
  },

  nl: {
    dir: "ltr",
    docTitle: "ApazPlayer VIP Catalogus — Editie Nederland & België",
    editionTop: "Editie Benelux",
    editionPill: "Editie Nederland · België · Benelux",
    footerRight: "Zonder verplichtingen · Eenmalige betaling · Support 7/7",
    coverEyebrow: "VIP-CATALOGUS",
    coverH1A: "Al je entertainment.",
    coverH1B: "Eén enkele app.",
    coverLead:
      "NPO, RTL, SBS6, VTM, VRT, Ziggo Sport, ESPN NL, Viaplay F1, Netflix, Disney+, Prime Video en meer dan 80.000 films & series in 4K / 8K — direct op je tv, console of computer.",
    coverCaption: "4K HDR & 8K Bioscoopkwaliteit · Anti-Freeze-technologie 99,9%",
    pillars: [
      { v: "Vanaf 7,50 €", u: " / mnd", l: "Pakketten van 1, 3, 6 of 12 maanden" },
      { v: "100% Vrij", u: "", l: "Geen automatische verlenging" },
      { v: "Binnen 24u", u: "", l: "Snelle activatie via MAC-adres" },
    ],
    devicesOneLine:
      "Samsung TV · LG TV · Android TV · Fire Stick · PS5 · Windows · macOS · Apple TV · Mobiel",
    p2Header: "Pakket Nederland & Benelux",
    p2Eyebrow: "COMPLEET NEDERLANDS & BENELUX-PAKKET",
    p2H2A: "Jouw favoriete zenders.",
    p2H2B: "Direct bij de hand.",
    p2Lead:
      "Samengesteld voor Nederland en België: NPO 1-3, RTL 4-8, SBS6, VTM, VRT, Ziggo Sport, ESPN NL en Viaplay — overzichtelijk ingedeeld in Full HD, 4K & 8K.",
    categories: [
      {
        kicker: "ALGEMEEN & ENTERTAINMENT",
        title: "Al je dagelijkse zenders",
        desc: "Alle grote Nederlandse en Vlaamse zenders in haarscherp Full HD & 4K.",
        items: [
          "NPO 1 · NPO 2 · NPO 3",
          "RTL 4 · RTL 5 · RTL 7 · RTL 8",
          "SBS6 · Veronica · Net5",
          "VTM · VRT 1 · Play4",
          "Canvas · RTBF (België)",
          "Comedy Central · Spike",
        ],
      },
      {
        kicker: "LIVE SPORT & PPV",
        title: "Elke topwedstrijd live",
        desc: "Eredivisie, Champions League, Formule 1, Premier League, NBA, UFC & Tennis vloeiend in 60 FPS.",
        items: [
          "Ziggo Sport Select & Voetbal",
          "ESPN 1-4 NL (Eredivisie)",
          "Viaplay Sport & Formule 1",
          "Eurosport 1 & 2 NL",
          "Play Sports (België)",
          "UEFA Champions League PPV",
        ],
      },
      {
        kicker: "FILMS, SERIES & PREMIUM",
        title: "Bioscoopavond bij jou thuis",
        desc: "Film1, HBO, Prime, Paramount en 24/7 filmkanalen met Nederlandse ondertiteling & multi-audio.",
        items: [
          "Film1 Premiere & Action",
          "Film1 Drama & Family",
          "Paramount Network NL",
          "HBO & Prime 24/7",
          "Netflix NL 24/7",
          "Box Office 4K Multi-Subs",
        ],
      },
      {
        kicker: "NIEUWS, DOCU'S & KIDS",
        title: "Voor het hele gezin",
        desc: "24/7 nieuws, 4K-documentaires en kinderzenders — standaard 100% gezinsvriendelijk.",
        items: [
          "RTL Z · NOS · BVN",
          "National Geographic",
          "Discovery NL · TLC",
          "Nickelodeon NL · Nick Jr.",
          "Disney Channel NL",
          "Ketnet · Cartoon Network",
        ],
      },
    ],
    wnKicker: "MEER LANDEN NODIG?",
    wnTitle: "20 andere landenpakketten & International Full Pack beschikbaar",
    wnDesc:
      "Duitsland, Frankrijk, Verenigd Koninkrijk, Spanje, Italië, Turkije, Marokko, Suriname, VS… of onbeperkt toegang tot de <strong>hele wereld</strong> (211 Live-pakketten & 262 VOD-categorieën).",
    wnStat1Val: "12",
    wnStat1Lbl: "Live-pakketten NL/BE",
    wnStat2Val: "27",
    wnStat2Lbl: "VOD-categorieën NL",
    p3Header: "Films, Series & VOD-platforms",
    p3Eyebrow: "ON-DEMAND BIBLIOTHEEK · DAGELIJKS BIJGEWERKT",
    p3H2A: "Al je platforms.",
    p3H2B: "Samen op één plek.",
    p3Lead:
      "Meer dan <strong>80.000 films en series</strong> met Nederlandse ondertiteling en multi-audio, in 4K HDR Dolby Vision & 8K. Nieuwe bioscoopfilms en afleveringen worden dagelijks toegevoegd.",
    platBadgeOverride: {
      "Films & Séries": "Films & Series",
      "Docs & Séries": "Docu's & Series",
      "Anime VOST/VF": "Anime Ondertiteld",
    },
    showcase: [
      {
        tag: "Dolby Vision & 8K",
        title: "Films & Blockbusters",
        desc: "Nieuwste bioscoophits, klassiekers en topfilms met Nederlandse ondertiteling.",
      },
      {
        tag: "Dagelijks nieuwe afleveringen",
        title: "Series & Originals",
        desc: "Volledige seizoenen van Netflix, Prime Video, Disney+, Apple TV+ en HBO Max.",
      },
      {
        tag: "4K · 60 FPS",
        title: "Replays & Sportevents",
        desc: "Eredivisie, Champions League, Formule 1, NBA, UFC en Tennis haarscherp live.",
      },
    ],
    cmpEyebrow: "BESPAAR TOT 90%",
    cmpTitle: "Waarom 5 losse abonnementen betalen?",
    cmpSub:
      "Live sport, Nederlandse & Vlaamse tv-zenders en VOD-catalogi samen in één voordelig pakket.",
    cmpOldLbl: "Losse abonnementen",
    cmpOldVal: "100+ €",
    cmpUnit: "/ mnd",
    cmpNewLbl: "ApazPlayer VIP",
    cmpNewVal: "7,50 €",
    p4Header: "Pakketten & Tarieven",
    p4Eyebrow: "HELDERE PRIJZEN · EENMALIGE BETALING",
    p4H2A: "Kies jouw looptijd.",
    p4H2B: "Geen automatische incasso.",
    p4Lead:
      "Alle pakketten bevatten het complete Nederland & Benelux-pakket plus alle 4K/8K VOD-platforms. Zonder contract, zonder automatische verlenging.",
    monthlyPrefix: "slechts",
    oneTimeSuffix: "· eenmalig",
    shortDurs: { sub_1m: "1 Maand", sub_3m: "3 Maanden", sub_6m: "6 Maanden", sub_12m: "1 Jaar" },
    optWorldPill: "WERELDWIJD",
    optWorldTitle: "International Full Pack",
    optWorldDesc:
      "Wil je toegang tot alle landen (Europa, Amerika, Midden-Oosten, Azië… — 211 Live-pakketten & 262 VOD-categorieën)?",
    optAdultPill: "OPTIE +18",
    optAdultTitle: "Standaard 100% gezinsvriendelijk",
    optAdultDesc:
      "Standaard is er geen 18+-inhoud inbegrepen. De optie (+18) is optioneel en beveiligbaar met een <strong>ouderlijke pincode</strong> in ApazPlayer.",
    pinSuffix: "PIN-beveiliging",
    reassurance: [
      ["Eenmalige betaling", "Geen automatische verlenging"],
      ["Actief binnen 24u", "Direct op jouw MAC-adres"],
      ["Anti-Freeze 99,9%", "Stabiele Full HD / 4K / 8K servers"],
      ["Support 7/7", "Gratis pakketwissel (1 Jaar)"],
    ],
    p5Header: "Installatie & Contact",
    p5Eyebrow: "SNEL VAN START",
    p5H2A: "Klaar in 3 stappen.",
    p5H2B: "Op al je schermen.",
    steps: [
      {
        t: "Open ApazPlayer",
        d: "Start de app op je tv, PS5, pc of mobiel: jouw <strong>MAC-adres</strong> verschijnt automatisch op het scherm.",
      },
      {
        t: "Kies jouw pakket",
        d: "Geef je MAC-adres en gewenste duur (1, 3, 6 of 12 maanden) door in je <strong>Ledenomgeving</strong> of via onze support.",
      },
      {
        t: "Vandaag nog kijken",
        d: "Zodra je onze bevestigingsmail ontvangt, herstart je ApazPlayer: <strong>alle zenders en VOD</strong> worden vanzelf geladen.",
      },
    ],
    devices: [
      ["Samsung Smart TV", "Tizen OS"],
      ["LG Smart TV", "webOS"],
      ["Android TV & Fire Stick", "Google TV / Box"],
      ["PlayStation 5", "Eigen app"],
      ["Windows & macOS", "PC & Mac"],
      ["Apple TV & Mobiel", "iOS & Android"],
    ],
    revHead: "ERVARINGEN VAN ONZE LEDEN",
    revSub: "Nederland · België",
    reviews: [
      {
        name: "Bram V.",
        loc: "Amsterdam, Nederland",
        quote:
          "Formule 1 en Eredivisie in 4K op mijn Samsung TV zonder enige hapering. Direct voor het jaarpakket gekozen.",
      },
      {
        name: "Jeroen D.",
        loc: "Antwerpen, België",
        quote:
          "Binnen 2 minuten geactiveerd op mijn LG TV en PS5 via het MAC-adres. Vlaamse en Nederlandse zenders plus alle films.",
      },
      {
        name: "Sander K.",
        loc: "Rotterdam, Nederland",
        quote:
          "Ziggo Sport, ESPN en meer dan 80.000 films met Nederlandse ondertiteling in één app. Supersnelle reactie van support.",
      },
    ],
    faqHead: "VEELGESTELDE VRAGEN",
    faqSub: "Aanbevolen snelheid: 10 Mbps (FHD) · 20 Mbps (4K)",
    faqs: [
      {
        q: "Wordt het pakket automatisch verlengd?",
        a: "Nooit. Je betaalt eenmalig voor de gekozen looptijd (1, 3, 6 of 12 maanden). Geen verborgen kosten.",
      },
      {
        q: "Welke internetsnelheid heb ik nodig?",
        a: "Een normale verbinding volstaat: 10 Mbps voor Full HD en 20 Mbps voor 4K / 8K dankzij onze Anti-Freeze servers.",
      },
      {
        q: "Kan ik later van pakket wisselen?",
        a: "Ja! Bij het 1-jarig pakket is wisselen of aanpassen van je landenpakket gratis op aanvraag bij onze 7/7 support.",
      },
    ],
    ctaTitle: "Klaar om je ApazPlayer VIP-toegang te activeren?",
    ctaSub:
      "Log in op je Ledenomgeving met je persoonlijke code of neem 7 dagen per week contact met ons op.",
  },
};

function buildHtml(lang) {
  const ed = EDITIONS[lang];
  const isRtl = ed.dir === "rtl";
  const fontStack =
    lang === "ja"
      ? '"Yu Gothic UI", "Meiryo", "Segoe UI", sans-serif'
      : lang === "zh"
        ? '"Microsoft YaHei UI", "Microsoft YaHei", "PingFang SC", "Segoe UI", sans-serif'
        : lang === "ar"
          ? '"Segoe UI", "Tahoma", "Arial", sans-serif'
          : '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", "Inter", Roboto, Helvetica, Arial, sans-serif';

  function renderTopBar(section, pageNum) {
    return `
      <header class="topbar">
        <div class="tb-left">
          <img src="${birdLogoUri}" alt="ApazPlayer" class="tb-logo" />
          <span class="tb-brand" dir="ltr"><strong>Apaz</strong><span>Player</span></span>
          <span class="tb-dot">·</span>
          <span class="tb-sec">${esc(section)}</span>
        </div>
        <div class="tb-right">
          <span class="tb-ed">${esc(ed.editionTop)}</span>
          <span class="tb-num" dir="ltr">${String(pageNum).padStart(2, "0")} / ${String(TOTAL_PAGES).padStart(2, "0")}</span>
        </div>
      </header>
    `;
  }

  function renderBottomBar() {
    return `
      <footer class="bottombar">
        <span dir="ltr">apazplayer.com · panel.apazplayer.com/vip</span>
        <span>${esc(ed.footerRight)}</span>
      </footer>
    `;
  }

  // PAGE 1
  const page1 = `
  <section class="page cover-page">
    <div class="cover-wrap">
      <div class="cover-nav">
        <div class="cover-brand">
          <img src="${birdLogoUri}" alt="ApazPlayer" class="cover-logo" />
          <span class="cover-wordmark" dir="ltr"><strong>Apaz</strong><span>Player</span></span>
        </div>
        <span class="cover-pill">${esc(ed.editionPill)}</span>
      </div>

      <div class="cover-center">
        <div class="eyebrow">${esc(ed.coverEyebrow)}</div>
        <h1 class="hero-h1">
          ${esc(ed.coverH1A)}<br />
          <span class="hero-accent">${esc(ed.coverH1B)}</span>
        </h1>
        <p class="hero-lead">${esc(ed.coverLead)}</p>

        <div class="cover-visual">
          <img src="${heroCinemaUri}" alt="" />
          <div class="cover-visual-fade"></div>
          <div class="cover-visual-caption">
            <span class="cv-dot"></span>
            <span>${esc(ed.coverCaption)}</span>
          </div>
        </div>
      </div>

      <div class="cover-footer">
        <div class="cover-pillars">
          ${ed.pillars
            .map(
              (p) => `
            <div class="pillar">
              <div class="pillar-val">${esc(p.v)}${p.u ? `<span>${esc(p.u)}</span>` : ""}</div>
              <div class="pillar-lbl">${esc(p.l)}</div>
            </div>
          `
            )
            .join("")}
        </div>
        <div class="cover-meta">
          <span>${esc(ed.devicesOneLine)}</span>
          <strong dir="ltr">panel.apazplayer.com/vip</strong>
        </div>
      </div>
    </div>
  </section>
  `;

  // PAGE 2
  const page2 = `
  <section class="page">
    ${renderTopBar(ed.p2Header, 2)}
    <main class="body">
      <div class="page-intro">
        <div class="eyebrow">${esc(ed.p2Eyebrow)}</div>
        <h2 class="h2">${esc(ed.p2H2A)}<br />${esc(ed.p2H2B)}</h2>
        <p class="lead">${esc(ed.p2Lead)}</p>
      </div>

      <div class="cat-grid">
        ${ed.categories
          .map(
            (c) => `
          <div class="glass-panel cat-card">
            <div class="cat-kicker">${esc(c.kicker)}</div>
            <h3 class="cat-title">${esc(c.title)}</h3>
            <p class="cat-desc">${esc(c.desc)}</p>
            <div class="cat-pills">
              ${c.items.map((it) => `<span class="cat-pill">${esc(it)}</span>`).join("")}
            </div>
          </div>
        `
          )
          .join("")}
      </div>

      <div class="world-note">
        <div class="wn-left">
          <div class="wn-kicker">${esc(ed.wnKicker)}</div>
          <div class="wn-title">${esc(ed.wnTitle)}</div>
          <p class="wn-desc">${ed.wnDesc}</p>
        </div>
        <div class="wn-badge">
          <strong dir="ltr">${esc(ed.wnStat1Val)}</strong>
          <span>${esc(ed.wnStat1Lbl)}</span>
        </div>
        <div class="wn-badge">
          <strong dir="ltr">${esc(ed.wnStat2Val)}</strong>
          <span>${esc(ed.wnStat2Lbl)}</span>
        </div>
      </div>
    </main>
    ${renderBottomBar()}
  </section>
  `;

  // PAGE 3
  const showcaseImgs = [cinemaImgUri, seriesImgUri, sportsImgUri];
  const page3 = `
  <section class="page">
    ${renderTopBar(ed.p3Header, 3)}
    <main class="body">
      <div class="page-intro">
        <div class="eyebrow">${esc(ed.p3Eyebrow)}</div>
        <h2 class="h2">${esc(ed.p3H2A)}<br />${esc(ed.p3H2B)}</h2>
        <p class="lead">${ed.p3Lead}</p>
      </div>

      <div class="plat-grid">
        ${STREAMING_PLATFORMS.map((p) => {
          const logoUri = toDataUri(p.logo);
          const invertClass = [
            "Disney+",
            "Prime Video",
            "Apple TV+",
            "Paramount+",
            "Discovery+",
          ].includes(p.name)
            ? "plat-invert"
            : "";
          const badge = ed.platBadgeOverride[p.badge] || p.badge;
          return `
            <div class="plat-tile">
              <div class="plat-logo-area">
                <img src="${logoUri}" alt="${esc(p.name)}" class="plat-img ${invertClass}" />
              </div>
              <div class="plat-meta">
                <div class="plat-name" dir="ltr">${esc(p.name)}</div>
                <div class="plat-sub">${esc(badge)}</div>
              </div>
            </div>
          `;
        }).join("")}
      </div>

      <div class="showcase-row">
        ${ed.showcase
          .map(
            (sc, i) => `
          <div class="showcase-card">
            <img src="${showcaseImgs[i]}" alt="" />
            <div class="sc-fade"></div>
            <div class="sc-content">
              <span class="sc-tag">${esc(sc.tag)}</span>
              <h3>${esc(sc.title)}</h3>
              <p>${esc(sc.desc)}</p>
            </div>
          </div>
        `
          )
          .join("")}
      </div>

      <div class="compare-strip">
        <div class="cmp-text">
          <div class="eyebrow" style="margin-bottom:4px;">${esc(ed.cmpEyebrow)}</div>
          <div class="cmp-title">${esc(ed.cmpTitle)}</div>
          <div class="cmp-sub">${esc(ed.cmpSub)}</div>
        </div>
        <div class="cmp-numbers">
          <div class="cmp-old">
            <span>${esc(ed.cmpOldLbl)}</span>
            <strong>${esc(ed.cmpOldVal)} <small>${esc(ed.cmpUnit)}</small></strong>
          </div>
          <div class="cmp-sep">${isRtl ? "←" : "→"}</div>
          <div class="cmp-new">
            <span>${esc(ed.cmpNewLbl)}</span>
            <strong>${esc(ed.cmpNewVal)} <small>${esc(ed.cmpUnit)}</small></strong>
          </div>
        </div>
      </div>
    </main>
    ${renderBottomBar()}
  </section>
  `;

  // PAGE 4
  const MONTHS_MAP = { sub_1m: 1, sub_3m: 3, sub_6m: 6, sub_12m: 12 };
  const page4 = `
  <section class="page">
    ${renderTopBar(ed.p4Header, 4)}
    <main class="body">
      <div class="page-intro">
        <div class="eyebrow">${esc(ed.p4Eyebrow)}</div>
        <h2 class="h2">${esc(ed.p4H2A)}<br />${esc(ed.p4H2B)}</h2>
        <p class="lead">${esc(ed.p4Lead)}</p>
      </div>

      <div class="pricing-grid">
        ${VIP_PLANS.filter((plan) => plan.id !== "sub_1m").map((plan) => {
          const months = MONTHS_MAP[plan.id];
          const livePack = PORTAL_MULTI_PACKS.find((pk) => pk.months === months);
          const fallback = computeVipPricing({ bouquetId: "france", planId: plan.id });
          const baseCents = livePack?.priceCents ?? fallback.baseCents;
          const publicBaseCents = livePack?.compareAtCents ?? fallback.publicBaseCents;
          const discountPercent =
            publicBaseCents > 0
              ? Math.round(((publicBaseCents - baseCents) / publicBaseCents) * 100)
              : fallback.discountPercent;
          const p = { baseCents, publicBaseCents, discountPercent };
          const isHi = Boolean(plan.highlighted);
          const customPlan = ed.planCopy?.[plan.id];
          const badgeText = customPlan?.badge ?? plan.badge?.[lang] ?? "";
          const titleText = customPlan?.title ?? plan.title[lang] ?? plan.title.fr;
          const featList = customPlan?.features ?? plan.features[lang] ?? plan.features.fr;
          const feats = featList
            .slice(0, 4)
            .map((f) => `<li><span class="ck">✓</span><span>${esc(f)}</span></li>`)
            .join("");
          return `
            <div class="price-card ${isHi ? "price-card-hi" : ""}">
              <div class="pc-head">
                <span class="pc-badge ${isHi ? "pc-badge-hi" : ""}">${esc(badgeText)}</span>
                <span class="pc-disc" dir="ltr">-${p.discountPercent}%</span>
              </div>
              <h3 class="pc-title">${esc(titleText)}</h3>
              <div class="pc-price-wrap" dir="ltr">
                <span class="pc-price">${esc(fmtPrice(p.baseCents, lang))}</span>
                <span class="pc-old">${esc(fmtPrice(p.publicBaseCents, lang))}</span>
              </div>
              <div class="pc-monthly">${esc(ed.monthlyPrefix)} <strong>${esc(fmtMonthly(p.baseCents, months, lang))}</strong> ${esc(ed.oneTimeSuffix)}</div>
              <ul class="pc-list">${feats}</ul>
            </div>
          `;
        }).join("")}
      </div>

      <div class="options-grid" style="grid-template-columns: 1fr;">
        <div class="glass-panel opt-card">
          <div class="opt-head">
            <span class="opt-pill opt-pill-pink">${esc(ed.optAdultPill)}</span>
            <h3>${esc(ed.optAdultTitle)}</h3>
          </div>
          <p class="opt-desc">${ed.optAdultDesc}</p>
          <div class="opt-rows">
            ${VIP_PLANS.filter((plan) => plan.id !== "sub_1m").map((plan) => `
              <div class="opt-row">
                <span class="opt-dur">${esc(ed.shortDurs[plan.id])}</span>
                <span class="opt-val"><strong dir="ltr">+${esc(fmtPrice(ADULT_ADDON_CENTS[plan.id], lang))}</strong> <small>· ${esc(ed.pinSuffix)}</small></span>
              </div>
            `).join("")}
          </div>
        </div>
      </div>

      <div class="reassurance-bar">
        ${ed.reassurance
          .map(
            ([t, s]) => `
          <div class="rb-item">
            <strong>${esc(t)}</strong>
            <span>${esc(s)}</span>
          </div>
        `
          )
          .join("")}
      </div>
    </main>
    ${renderBottomBar()}
  </section>
  `;

  // PAGE 5
  const page5 = `
  <section class="page">
    ${renderTopBar(ed.p5Header, 5)}
    <main class="body">
      <div class="page-intro">
        <div class="eyebrow">${esc(ed.p5Eyebrow)}</div>
        <h2 class="h2">${esc(ed.p5H2A)}<br />${esc(ed.p5H2B)}</h2>
      </div>

      <div class="steps-grid">
        ${ed.steps
          .map(
            (s, i) => `
          <div class="glass-panel step-card">
            <div class="step-num">${i + 1}</div>
            <h3>${esc(s.t)}</h3>
            <p>${s.d}</p>
          </div>
        `
          )
          .join("")}
      </div>

      <div class="devices-strip">
        ${ed.devices
          .map(
            ([n, s]) => `
          <div class="dev-chip">
            <strong>${esc(n)}</strong>
            <span>${esc(s)}</span>
          </div>
        `
          )
          .join("")}
      </div>

      <div class="section-mini-head">
        <span>${esc(ed.revHead)}</span>
        <small>${esc(ed.revSub)}</small>
      </div>
      <div class="reviews-grid">
        ${ed.reviews
          .map(
            (r) => `
          <div class="glass-panel rev-card">
            <div class="rev-stars">★★★★★</div>
            <p class="rev-quote">« ${esc(r.quote)} »</p>
            <div class="rev-foot">
              <strong>${esc(r.name)}</strong>
              <span>${esc(r.loc)}</span>
            </div>
          </div>
        `
          )
          .join("")}
      </div>

      <div class="section-mini-head" style="margin-top: 12px;">
        <span>${esc(ed.faqHead)}</span>
        <small>${esc(ed.faqSub)}</small>
      </div>
      <div class="faq-row">
        ${ed.faqs
          .map(
            (f) => `
          <div class="faq-card">
            <div class="faq-q">${esc(f.q)}</div>
            <div class="faq-a">${esc(f.a)}</div>
          </div>
        `
          )
          .join("")}
      </div>

      <div class="final-cta">
        <div class="fc-left">
          <img src="${birdLogoUri}" alt="ApazPlayer" class="fc-logo" />
          <div>
            <div class="fc-title">${esc(ed.ctaTitle)}</div>
            <div class="fc-sub">${esc(ed.ctaSub)}</div>
          </div>
        </div>
        <div class="fc-right">
          <div class="fc-btn" dir="ltr">panel.apazplayer.com/vip</div>
          <div class="fc-links" dir="ltr">apazplayer.com · panel.apazplayer.com/support</div>
        </div>
      </div>
    </main>
    ${renderBottomBar()}
  </section>
  `;

  return `<!DOCTYPE html>
<html lang="${lang}" dir="${ed.dir}">
<head>
<meta charset="UTF-8" />
<title>${esc(ed.docTitle)}</title>
<style>
  @page { size: A4 portrait; margin: 0; }
  * {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
  html, body {
    width: 210mm;
    background: #060911;
    color: #f5f7fb;
    font-family: ${fontStack};
    font-size: 9.5pt;
    line-height: 1.45;
  }
  .page {
    width: 210mm;
    height: 297mm;
    position: relative;
    overflow: hidden;
    page-break-after: always;
    break-after: page;
    display: flex;
    flex-direction: column;
    background:
      radial-gradient(ellipse 75% 42% at 50% -8%, rgba(86, 156, 255, 0.13), transparent 65%),
      #060911;
  }
  .page:last-child { page-break-after: auto; break-after: auto; }

  .glass-panel {
    background: rgba(255, 255, 255, 0.032);
    border: 1px solid rgba(255, 255, 255, 0.085);
    border-radius: 18px;
  }
  .eyebrow {
    font-size: 7.2pt;
    font-weight: 600;
    letter-spacing: ${isRtl || lang === "ja" || lang === "zh" ? "0.03em" : "0.16em"};
    color: #7dede5;
    text-transform: uppercase;
    margin-bottom: 6px;
  }
  .h2 {
    font-size: ${lang === "ja" || lang === "zh" ? "20pt" : "22pt"};
    font-weight: 700;
    letter-spacing: ${isRtl ? "0" : "-0.03em"};
    line-height: 1.14;
    color: #ffffff;
  }
  .lead {
    font-size: 9.4pt;
    color: #93a1b8;
    line-height: 1.5;
    margin-top: 8px;
    max-width: 162mm;
  }
  .lead strong { color: #e9effa; font-weight: 600; }

  .topbar {
    height: 15mm;
    padding: 0 14mm;
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-bottom: 1px solid rgba(255, 255, 255, 0.065);
    flex-shrink: 0;
  }
  .tb-left { display: flex; align-items: center; gap: 8px; white-space: nowrap; }
  .tb-logo { width: 20px; height: 18px; }
  .tb-brand { font-size: 10.5pt; letter-spacing: -0.02em; }
  .tb-brand strong { color: #ffffff; font-weight: 700; }
  .tb-brand span { color: #9eb0c9; font-weight: 400; }
  .tb-dot { color: #46536a; }
  .tb-sec { font-size: 8.4pt; color: #93a1b8; font-weight: 500; }
  .tb-right { display: flex; align-items: center; gap: 10px; white-space: nowrap; }
  .tb-ed {
    font-size: 7.4pt;
    letter-spacing: ${isRtl || lang === "ja" ? "0.02em" : "0.08em"};
    text-transform: uppercase;
    color: #6f7e98;
  }
  .tb-num {
    font-size: 7.8pt;
    font-weight: 600;
    color: #cfd9ea;
    background: rgba(255, 255, 255, 0.05);
    border: 1px solid rgba(255, 255, 255, 0.09);
    padding: 2px 9px;
    border-radius: 999px;
    font-variant-numeric: tabular-nums;
  }

  .body {
    flex: 1;
    padding: 10mm 14mm 7mm;
    display: flex;
    flex-direction: column;
  }
  .bottombar {
    height: 11mm;
    padding: 0 14mm;
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-top: 1px solid rgba(255, 255, 255, 0.06);
    font-size: 7.4pt;
    color: #687791;
    flex-shrink: 0;
  }

  /* PAGE 1 */
  .cover-page {
    background:
      radial-gradient(ellipse 90% 50% at 50% -5%, rgba(64, 186, 255, 0.16), transparent 60%),
      radial-gradient(ellipse 60% 40% at 85% 95%, rgba(125, 237, 229, 0.08), transparent 60%),
      #050811;
  }
  .cover-wrap {
    height: 100%;
    padding: 15mm 15mm 13mm;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .cover-nav { display: flex; align-items: center; justify-content: space-between; }
  .cover-brand { display: flex; align-items: center; gap: 10px; }
  .cover-logo { width: 34px; height: 30px; }
  .cover-wordmark { font-size: 18pt; letter-spacing: -0.025em; }
  .cover-wordmark strong { color: #ffffff; font-weight: 700; }
  .cover-wordmark span { color: #9eb0c9; font-weight: 400; }
  .cover-pill {
    font-size: 8pt;
    font-weight: 500;
    color: #c5d3e8;
    background: rgba(255, 255, 255, 0.05);
    border: 1px solid rgba(255, 255, 255, 0.10);
    padding: 6px 14px;
    border-radius: 999px;
  }
  .cover-center { margin-top: 6mm; }
  .hero-h1 {
    font-size: ${lang === "ja" || lang === "zh" ? "34pt" : "38pt"};
    font-weight: 700;
    letter-spacing: ${isRtl ? "0" : "-0.035em"};
    line-height: 1.08;
    color: #ffffff;
    margin-bottom: 14px;
  }
  .hero-accent { color: #7dede5; }
  .hero-lead {
    font-size: 11.2pt;
    line-height: 1.55;
    color: #9ba9c0;
    max-width: 158mm;
    margin-bottom: 18px;
  }
  .cover-visual {
    position: relative;
    height: 104mm;
    border-radius: 22px;
    overflow: hidden;
    border: 1px solid rgba(255, 255, 255, 0.11);
    background: #0a101d;
  }
  .cover-visual img { width: 100%; height: 100%; object-fit: cover; }
  .cover-visual-fade {
    position: absolute;
    inset: 0;
    background: linear-gradient(180deg, rgba(5, 8, 17, 0.06) 35%, rgba(5, 8, 17, 0.86) 100%);
  }
  .cover-visual-caption {
    position: absolute;
    bottom: 14px;
    inset-inline-start: 16px;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    background: rgba(6, 9, 17, 0.78);
    border: 1px solid rgba(255, 255, 255, 0.14);
    padding: 6px 13px;
    border-radius: 999px;
    font-size: 8.2pt;
    font-weight: 500;
    color: #e6eefc;
  }
  .cv-dot { width: 7px; height: 7px; border-radius: 999px; background: #34d399; }
  .cover-footer { display: flex; flex-direction: column; gap: 12px; }
  .cover-pillars { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
  .pillar {
    background: rgba(255, 255, 255, 0.032);
    border: 1px solid rgba(255, 255, 255, 0.085);
    border-radius: 16px;
    padding: 13px 15px;
  }
  .pillar-val { font-size: 14.2pt; font-weight: 700; color: #ffffff; letter-spacing: -0.02em; }
  .pillar-val span { font-size: 9pt; font-weight: 500; color: #7dede5; }
  .pillar-lbl { font-size: 7.9pt; color: #8b99b2; margin-top: 2px; }
  .cover-meta {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 7.7pt;
    color: #7e8ca6;
    padding-top: 4px;
  }
  .cover-meta strong { color: #ffffff; font-weight: 600; }

  /* PAGE 2 */
  .page-intro { margin-bottom: 16px; }
  .cat-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 13px; align-content: start; }
  .cat-card { padding: 18px 18px 17px; display: flex; flex-direction: column; }
  .cat-kicker {
    font-size: 7pt;
    font-weight: 600;
    letter-spacing: ${isRtl || lang === "ja" ? "0.02em" : "0.13em"};
    color: #7dede5;
    margin-bottom: 6px;
  }
  .cat-title { font-size: 13.2pt; font-weight: 700; letter-spacing: ${isRtl ? "0" : "-0.02em"}; color: #ffffff; margin-bottom: 6px; }
  .cat-desc {
    font-size: 8.5pt;
    color: #93a1b8;
    line-height: 1.48;
    margin-bottom: 14px;
    padding-bottom: 12px;
    border-bottom: 1px solid rgba(255, 255, 255, 0.065);
  }
  .cat-pills { display: flex; flex-wrap: wrap; gap: 6.5px; }
  .cat-pill {
    font-size: 8pt;
    font-weight: 500;
    color: #e6eefc;
    background: rgba(255, 255, 255, 0.055);
    border: 1px solid rgba(255, 255, 255, 0.09);
    padding: 4.5px 10.5px;
    border-radius: 999px;
  }
  .world-note {
    margin-top: auto;
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 16px 18px;
    border-radius: 18px;
    background: rgba(255, 255, 255, 0.028);
    border: 1px solid rgba(255, 255, 255, 0.09);
  }
  .wn-left { flex: 1; }
  .wn-kicker { font-size: 6.8pt; font-weight: 600; letter-spacing: ${isRtl || lang === "ja" ? "0.02em" : "0.14em"}; color: #fbbf24; margin-bottom: 3px; }
  .wn-title { font-size: 10.4pt; font-weight: 700; color: #ffffff; margin-bottom: 3px; }
  .wn-desc { font-size: 8pt; color: #93a1b8; line-height: 1.42; }
  .wn-desc strong { color: #f5f7fb; }
  .wn-badge {
    text-align: center;
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid rgba(255, 255, 255, 0.09);
    border-radius: 14px;
    padding: 10px 12px;
    min-width: 78px;
  }
  .wn-badge strong { display: block; font-size: 15.5pt; font-weight: 700; color: #7dede5; line-height: 1.05; }
  .wn-badge span { display: block; font-size: 6.7pt; color: #8b99b2; margin-top: 3px; }

  /* PAGE 3 */
  .plat-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 16px; }
  .plat-tile {
    display: flex;
    align-items: center;
    gap: 11px;
    padding: 12px 13px;
    border-radius: 16px;
    background: rgba(255, 255, 255, 0.032);
    border: 1px solid rgba(255, 255, 255, 0.085);
  }
  .plat-logo-area { width: 52px; height: 24px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
  .plat-img { max-width: 50px; max-height: 22px; object-fit: contain; }
  .plat-invert { filter: brightness(0) invert(1); }
  .plat-name { font-size: 9pt; font-weight: 600; color: #ffffff; line-height: 1.15; }
  .plat-sub { font-size: 7.4pt; color: #8b99b2; margin-top: 1px; }

  .showcase-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 11px; flex: 1; margin-bottom: 16px; }
  .showcase-card {
    position: relative;
    border-radius: 18px;
    overflow: hidden;
    border: 1px solid rgba(255, 255, 255, 0.10);
    background: #0a101d;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
  }
  .showcase-card img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  .sc-fade { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(6, 9, 17, 0.10) 15%, rgba(6, 9, 17, 0.92) 82%); }
  .sc-content { position: relative; z-index: 2; padding: 14px; }
  .sc-tag {
    display: inline-block;
    font-size: 6.8pt;
    font-weight: 600;
    color: #7dede5;
    background: rgba(6, 9, 17, 0.72);
    border: 1px solid rgba(125, 237, 229, 0.30);
    padding: 3px 8px;
    border-radius: 999px;
    margin-bottom: 7px;
  }
  .sc-content h3 { font-size: 11pt; font-weight: 700; color: #ffffff; margin-bottom: 4px; }
  .sc-content p { font-size: 7.9pt; color: #b4c0d4; line-height: 1.4; }

  .compare-strip {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 16px 18px;
    border-radius: 20px;
    background: rgba(255, 255, 255, 0.038);
    border: 1px solid rgba(255, 255, 255, 0.10);
  }
  .cmp-text { flex: 1; }
  .cmp-title { font-size: 12.2pt; font-weight: 700; color: #ffffff; letter-spacing: ${isRtl ? "0" : "-0.02em"}; }
  .cmp-sub { font-size: 8.1pt; color: #93a1b8; margin-top: 3px; }
  .cmp-numbers { display: flex; align-items: center; gap: 12px; flex-shrink: 0; }
  .cmp-old, .cmp-new { padding: 10px 14px; border-radius: 14px; text-align: center; font-variant-numeric: tabular-nums; }
  .cmp-old { background: rgba(255, 255, 255, 0.03); border: 1px solid rgba(255, 255, 255, 0.08); }
  .cmp-new { background: #ffffff; color: #060911; }
  .cmp-old span, .cmp-new span { display: block; font-size: 7pt; font-weight: 600; margin-bottom: 2px; }
  .cmp-old span { color: #8b99b2; }
  .cmp-new span { color: #475569; }
  .cmp-old strong { font-size: 13.5pt; color: #f87171; text-decoration: line-through; }
  .cmp-new strong { font-size: 14.5pt; color: #060911; font-weight: 800; }
  .cmp-old small, .cmp-new small { font-size: 7.5pt; font-weight: 500; }
  .cmp-sep { font-size: 14pt; color: #7dede5; font-weight: 700; }

  /* PAGE 4 */
  .pricing-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; margin-bottom: 18px; }
  .price-card {
    background: rgba(255, 255, 255, 0.032);
    border: 1px solid rgba(255, 255, 255, 0.09);
    border-radius: 20px;
    padding: 15px 13px;
    display: flex;
    flex-direction: column;
  }
  .price-card-hi { background: #ffffff; color: #060911; border: 1px solid #ffffff; }
  .pc-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; }
  .pc-badge {
    font-size: 6.7pt;
    font-weight: 600;
    letter-spacing: ${isRtl || lang === "ja" ? "0.01em" : "0.06em"};
    text-transform: uppercase;
    color: #c5d3e8;
    background: rgba(255, 255, 255, 0.08);
    padding: 3px 8px;
    border-radius: 999px;
  }
  .pc-badge-hi { background: #060911; color: #ffffff; }
  .pc-disc { font-size: 7.5pt; font-weight: 700; color: #34d399; }
  .price-card-hi .pc-disc { color: #059669; }
  .pc-title { font-size: 10.2pt; font-weight: 700; color: #ffffff; margin-bottom: 8px; }
  .price-card-hi .pc-title { color: #060911; }
  .pc-price-wrap {
    display: flex;
    align-items: baseline;
    gap: 6px;
    font-variant-numeric: tabular-nums;
    justify-content: ${isRtl ? "flex-end" : "flex-start"};
  }
  .pc-price { font-size: 18.5pt; font-weight: 800; letter-spacing: -0.03em; color: #ffffff; }
  .price-card-hi .pc-price { color: #060911; }
  .pc-old { font-size: 8.3pt; color: #707f99; text-decoration: line-through; }
  .pc-monthly {
    font-size: 7.3pt;
    color: #93a1b8;
    margin: 3px 0 12px;
    padding-bottom: 10px;
    border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  }
  .pc-monthly strong { color: #7dede5; }
  .price-card-hi .pc-monthly { color: #475569; border-bottom-color: rgba(6, 9, 17, 0.12); }
  .price-card-hi .pc-monthly strong { color: #060911; }
  .pc-list { list-style: none; display: flex; flex-direction: column; gap: 7px; }
  .pc-list li { display: flex; align-items: flex-start; gap: 6px; font-size: 7.5pt; color: #cfd9ea; line-height: 1.35; }
  .price-card-hi .pc-list li { color: #1e293b; }
  .ck { color: #7dede5; font-weight: 800; flex-shrink: 0; }
  .price-card-hi .ck { color: #059669; }

  .options-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; margin-bottom: 16px; }
  .opt-card { padding: 15px 16px; display: flex; flex-direction: column; }
  .opt-head { display: flex; align-items: center; gap: 9px; margin-bottom: 6px; }
  .opt-head h3 { font-size: 11pt; font-weight: 700; color: #ffffff; }
  .opt-pill { font-size: 6.6pt; font-weight: 700; letter-spacing: ${isRtl || lang === "ja" ? "0.02em" : "0.08em"}; padding: 3px 8px; border-radius: 999px; white-space: nowrap; }
  .opt-pill-gold { background: rgba(251, 191, 36, 0.15); color: #fbbf24; border: 1px solid rgba(251, 191, 36, 0.35); }
  .opt-pill-pink { background: rgba(244, 114, 182, 0.15); color: #f9a8d4; border: 1px solid rgba(244, 114, 182, 0.35); }
  .opt-desc { font-size: 8pt; color: #93a1b8; line-height: 1.42; margin-bottom: 10px; }
  .opt-desc strong { color: #f5f7fb; }
  .opt-rows { display: flex; flex-direction: column; gap: 6px; margin-top: auto; }
  .opt-row {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    padding: 6.5px 11px;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.035);
    border: 1px solid rgba(255, 255, 255, 0.07);
    font-size: 8.2pt;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .opt-dur { color: #93a1b8; font-weight: 500; }
  .opt-val strong { color: #ffffff; font-weight: 700; }
  .opt-val small { color: #7dede5; font-weight: 500; font-size: 7.3pt; }

  .reassurance-bar { margin-top: auto; display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
  .rb-item { padding: 12px 13px; border-radius: 15px; background: rgba(255, 255, 255, 0.028); border: 1px solid rgba(255, 255, 255, 0.08); }
  .rb-item strong { display: block; font-size: 8.5pt; font-weight: 700; color: #ffffff; margin-bottom: 2px; }
  .rb-item span { font-size: 7.3pt; color: #8b99b2; }

  /* PAGE 5 */
  .steps-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 11px; margin-bottom: 13px; }
  .step-card { padding: 15px; }
  .step-num {
    width: 26px;
    height: 26px;
    border-radius: 999px;
    background: #ffffff;
    color: #060911;
    font-size: 10pt;
    font-weight: 800;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-bottom: 10px;
  }
  .step-card h3 { font-size: 10.3pt; font-weight: 700; color: #ffffff; margin-bottom: 5px; }
  .step-card p { font-size: 8pt; color: #93a1b8; line-height: 1.44; }
  .step-card strong { color: #f5f7fb; }

  .devices-strip { display: grid; grid-template-columns: repeat(6, 1fr); gap: 7px; margin-bottom: 16px; }
  .dev-chip {
    background: rgba(255, 255, 255, 0.03);
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 12px;
    padding: 8px 6px;
    text-align: center;
  }
  .dev-chip strong { display: block; font-size: 7.4pt; font-weight: 600; color: #ffffff; line-height: 1.2; }
  .dev-chip span { display: block; font-size: 6.5pt; color: #7dede5; margin-top: 2px; }

  .section-mini-head { display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 8px; }
  .section-mini-head span { font-size: 7.2pt; font-weight: 700; letter-spacing: ${isRtl || lang === "ja" ? "0.02em" : "0.14em"}; color: #7dede5; }
  .section-mini-head small { font-size: 7.5pt; color: #7e8ca6; }

  .reviews-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
  .rev-card { padding: 13px 14px; display: flex; flex-direction: column; justify-content: space-between; }
  .rev-stars { font-size: 8.5pt; color: #fbbf24; letter-spacing: 0.08em; margin-bottom: 6px; }
  .rev-quote { font-size: 8.1pt; color: #dbe4f5; line-height: 1.45; margin-bottom: 10px; }
  .rev-foot {
    display: flex;
    justify-content: space-between;
    font-size: 7.3pt;
    color: #8b99b2;
    padding-top: 7px;
    border-top: 1px solid rgba(255, 255, 255, 0.07);
  }
  .rev-foot strong { color: #ffffff; }

  .faq-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
  .faq-card {
    background: rgba(255, 255, 255, 0.025);
    border: 1px solid rgba(255, 255, 255, 0.075);
    border-radius: 14px;
    padding: 12px 13px;
  }
  .faq-q { font-size: 8.4pt; font-weight: 700; color: #ffffff; margin-bottom: 4px; }
  .faq-a { font-size: 7.7pt; color: #93a1b8; line-height: 1.42; }

  .final-cta {
    margin-top: auto;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    padding: 16px 18px;
    border-radius: 20px;
    background: rgba(255, 255, 255, 0.045);
    border: 1px solid rgba(255, 255, 255, 0.12);
  }
  .fc-left { display: flex; align-items: center; gap: 12px; }
  .fc-logo { width: 32px; height: 28px; }
  .fc-title { font-size: 10.8pt; font-weight: 700; color: #ffffff; letter-spacing: ${isRtl ? "0" : "-0.015em"}; }
  .fc-sub { font-size: 7.9pt; color: #93a1b8; margin-top: 2px; }
  .fc-right { text-align: ${isRtl ? "left" : "right"}; flex-shrink: 0; }
  .fc-btn {
    display: inline-block;
    font-size: 9pt;
    font-weight: 700;
    color: #060911;
    background: #ffffff;
    padding: 8px 16px;
    border-radius: 999px;
  }
  .fc-links { font-size: 7.2pt; color: #8b99b2; margin-top: 5px; }
</style>
</head>
<body>
  ${page1}
  ${page2}
  ${page3}
  ${page4}
  ${page5}
</body>
</html>`;
}

function findChrome() {
  const candidates = [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  ];
  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  throw new Error("Neither Chrome nor Edge was found.");
}

const arg = (process.argv[2] || "all").toLowerCase();
const langs =
  arg === "all"
    ? ALL_LANGS
    : arg.split(",").map((l) => l.trim()).filter((l) => EDITIONS[l]);

if (langs.length === 0) {
  console.error(`Invalid language(s): ${arg}`);
  process.exit(1);
}

fs.mkdirSync(OUTPUT_DIR, { recursive: true });
const chromePath = findChrome();

const FILENAME_PREFIX = {
  fr: "Catalogue",
  en: "Catalog",
  es: "Catálogo",
  pt: "Catálogo",
  ar: "كتالوج",
  ja: "カタログ",
  ru: "Каталог",
  zh: "目录",
  de: "Katalog",
  it: "Catalogo",
  nl: "Catalogus",
};

for (const lang of langs) {
  const prefix = FILENAME_PREFIX[lang] || "Catalog";
  const htmlPath = path.join(OUTPUT_DIR, `tmp-catalog-${lang}.html`);
  const pdfPath = path.join(OUTPUT_DIR, `${prefix}-ApazPlayer-${lang.toUpperCase()}.pdf`);

  fs.writeFileSync(htmlPath, buildHtml(lang), "utf8");
  const fileUrl = "file:///" + htmlPath.replace(/\\/g, "/");

  execFileSync(
    chromePath,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-sandbox",
      "--no-pdf-header-footer",
      `--print-to-pdf=${pdfPath}`,
      fileUrl,
    ],
    { stdio: "pipe" }
  );

  fs.unlinkSync(htmlPath);
  const stats = fs.statSync(pdfPath);
  console.log(
    `[OK] ${lang.toUpperCase()} -> ${pdfPath} (${(stats.size / 1024 / 1024).toFixed(2)} MB, ${TOTAL_PAGES} pages)`
  );
}

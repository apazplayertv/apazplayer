import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { PORTAL_MULTI_PACKS, YEAR_END_SOFT_PRICES } from "../src/lib/portal-packs.ts";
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

const ALL_LANGS = ["fr", "en", "es", "pt", "ar", "ja", "ru", "zh", "de", "it", "nl", "pl", "tr"];
const TOTAL_PAGES = 2;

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
  if (lang === "pl") return `${perMonth.replace(".", ",")} €/mies.`;
  if (lang === "tr") return `${perMonth.replace(".", ",")} €/ay`;
  return `${perMonth.replace(".", ",")} €/mois`;
}

const birdLogoUri = toDataUri("/apaz-bird.svg");
const heroCinemaUri = toDataUri("/vip/hero-cinema.jpg");
const sportsImgUri = toDataUri("/vip/universe-sports.jpg");
const cinemaImgUri = toDataUri("/vip/universe-cinema.jpg");
const seriesImgUri = toDataUri("/vip/universe-series.jpg");

const vodLogoNetflix = toDataUri("/vip/logos/netflix.svg");
const vodLogoDisney = toDataUri("/vip/logos/disney.svg");
const vodLogoPrime = toDataUri("/vip/logos/prime.svg");
const vodLogoAppleTv = toDataUri("/vip/logos/appletv.svg");
const vodLogoHbo = toDataUri("/vip/logos/hbomax.svg");
const vodLogoParamount = toDataUri("/vip/logos/paramount.svg");
const vodLogoDiscovery = toDataUri("/vip/logos/discovery.svg");
const vodLogoCrunchyroll = toDataUri("/vip/logos/crunchyroll.svg");

// Crisp inline SVG flags (avoid missing emoji fonts in headless Chrome)
const FLAGS = {
  fr: `<svg class="flag-ico" viewBox="0 0 24 16"><rect width="8" height="16" fill="#002395"/><rect x="8" width="8" height="16" fill="#FFFFFF"/><rect x="16" width="8" height="16" fill="#ED2939"/></svg>`,
  be: `<svg class="flag-ico" viewBox="0 0 24 16"><rect width="8" height="16" fill="#000000"/><rect x="8" width="8" height="16" fill="#FDDA24"/><rect x="16" width="8" height="16" fill="#EF3340"/></svg>`,
  ch: `<svg class="flag-ico" viewBox="0 0 24 16"><rect width="24" height="16" fill="#D52B1E"/><rect x="10.2" y="3" width="3.6" height="10" fill="#FFFFFF"/><rect x="7" y="6.2" width="10" height="3.6" fill="#FFFFFF"/></svg>`,
  gb: `<svg class="flag-ico" viewBox="0 0 24 16"><rect width="24" height="16" fill="#012169"/><path d="M0,0 L24,16 M24,0 L0,16" stroke="#FFFFFF" stroke-width="3.2"/><path d="M0,0 L24,16 M24,0 L0,16" stroke="#C8102E" stroke-width="1.6"/><path d="M12,0 V16 M0,8 H24" stroke="#FFFFFF" stroke-width="5"/><path d="M12,0 V16 M0,8 H24" stroke="#C8102E" stroke-width="3"/></svg>`,
  us: `<svg class="flag-ico" viewBox="0 0 24 16"><rect width="24" height="16" fill="#FFFFFF"/><rect y="0" width="24" height="2.2" fill="#B22234"/><rect y="4.5" width="24" height="2.2" fill="#B22234"/><rect y="9" width="24" height="2.2" fill="#B22234"/><rect y="13.5" width="24" height="2.5" fill="#B22234"/><rect width="10" height="8.9" fill="#3C3B6E"/></svg>`,
  ca: `<svg class="flag-ico" viewBox="0 0 24 16"><rect width="24" height="16" fill="#FFFFFF"/><rect width="5.5" height="16" fill="#FF0000"/><rect x="18.5" width="5.5" height="16" fill="#FF0000"/><polygon points="12,3.2 13,6.2 15.6,5.5 14,8 15.5,9.6 12.6,9.4 12.4,12.8 11.6,12.8 11.4,9.4 8.5,9.6 10,8 8.4,5.5 11,6.2" fill="#FF0000"/></svg>`,
  nz: `<svg class="flag-ico" viewBox="0 0 24 16"><rect width="24" height="16" fill="#00247D"/><rect width="11" height="7.5" fill="#012169"/><path d="M0,0 L11,7.5 M11,0 L0,7.5" stroke="#FFFFFF" stroke-width="1.6"/><path d="M5.5,0 V7.5 M0,3.75 H11" stroke="#FFFFFF" stroke-width="2.4"/><path d="M5.5,0 V7.5 M0,3.75 H11" stroke="#C8102E" stroke-width="1.2"/><circle cx="18" cy="4" r="1.2" fill="#CC142B" stroke="#FFFFFF" stroke-width="0.4"/><circle cx="16" cy="8" r="1.1" fill="#CC142B" stroke="#FFFFFF" stroke-width="0.4"/><circle cx="20.5" cy="7.3" r="1" fill="#CC142B" stroke="#FFFFFF" stroke-width="0.4"/><circle cx="18" cy="12" r="1.3" fill="#CC142B" stroke="#FFFFFF" stroke-width="0.4"/></svg>`,
  au: `<svg class="flag-ico" viewBox="0 0 24 16"><rect width="24" height="16" fill="#00008B"/><rect width="11" height="7.5" fill="#012169"/><path d="M0,0 L11,7.5 M11,0 L0,7.5" stroke="#FFFFFF" stroke-width="1.6"/><path d="M5.5,0 V7.5 M0,3.75 H11" stroke="#FFFFFF" stroke-width="2.4"/><path d="M5.5,0 V7.5 M0,3.75 H11" stroke="#C8102E" stroke-width="1.2"/><circle cx="18" cy="4.2" r="1.1" fill="#FFFFFF"/><circle cx="16" cy="8.2" r="1" fill="#FFFFFF"/><circle cx="20.5" cy="7.5" r="0.9" fill="#FFFFFF"/><circle cx="18" cy="11.8" r="1.2" fill="#FFFFFF"/><circle cx="5.5" cy="12" r="1.4" fill="#FFFFFF"/></svg>`,
  es: `<svg class="flag-ico" viewBox="0 0 24 16"><rect width="24" height="16" fill="#AA151B"/><rect y="4" width="24" height="8" fill="#F1BF00"/></svg>`,
  mx: `<svg class="flag-ico" viewBox="0 0 24 16"><rect width="8" height="16" fill="#006847"/><rect x="8" width="8" height="16" fill="#FFFFFF"/><rect x="16" width="8" height="16" fill="#CE1126"/><circle cx="12" cy="8" r="2" fill="#8D6E63"/></svg>`,
  ar: `<svg class="flag-ico" viewBox="0 0 24 16"><rect width="24" height="16" fill="#74ACDF"/><rect y="5.3" width="24" height="5.4" fill="#FFFFFF"/><circle cx="12" cy="8" r="1.7" fill="#F6B40E"/></svg>`,
  pt: `<svg class="flag-ico" viewBox="0 0 24 16"><rect width="24" height="16" fill="#FF0000"/><rect width="9" height="16" fill="#006600"/><circle cx="9" cy="8" r="2.6" fill="#FFCC00"/></svg>`,
  br: `<svg class="flag-ico" viewBox="0 0 24 16"><rect width="24" height="16" fill="#009C3B"/><polygon points="12,2.2 21.5,8 12,13.8 2.5,8" fill="#FFDF00"/><circle cx="12" cy="8" r="3" fill="#002776"/></svg>`,
  ma: `<svg class="flag-ico" viewBox="0 0 24 16"><rect width="24" height="16" fill="#C1272D"/><polygon points="12,4.2 13.1,7.5 16.5,7.5 13.8,9.5 14.8,12.8 12,10.8 9.2,12.8 10.2,9.5 7.5,7.5 10.9,7.5" fill="none" stroke="#006233" stroke-width="1.2"/></svg>`,
  dz: `<svg class="flag-ico" viewBox="0 0 24 16"><rect width="12" height="16" fill="#006233"/><rect x="12" width="12" height="16" fill="#FFFFFF"/><circle cx="12" cy="8" r="3.6" fill="#D21034"/><circle cx="13.2" cy="8" r="2.9" fill="#FFFFFF"/></svg>`,
  ae: `<svg class="flag-ico" viewBox="0 0 24 16"><rect width="24" height="5.33" fill="#00732F"/><rect y="5.33" width="24" height="5.34" fill="#FFFFFF"/><rect y="10.67" width="24" height="5.33" fill="#000000"/><rect width="6" height="16" fill="#FF0000"/></svg>`,
  jp: `<svg class="flag-ico" viewBox="0 0 24 16"><rect width="24" height="16" fill="#FFFFFF"/><circle cx="12" cy="8" r="4.5" fill="#BC002D"/></svg>`,
  ru: `<svg class="flag-ico" viewBox="0 0 24 16"><rect width="24" height="5.33" fill="#FFFFFF"/><rect y="5.33" width="24" height="5.34" fill="#0039A6"/><rect y="10.67" width="24" height="5.33" fill="#D52B1E"/></svg>`,
  kz: `<svg class="flag-ico" viewBox="0 0 24 16"><rect width="24" height="16" fill="#00AFCA"/><circle cx="12" cy="8" r="3.3" fill="#FEC50C"/></svg>`,
  cn: `<svg class="flag-ico" viewBox="0 0 24 16"><rect width="24" height="16" fill="#DE2910"/><circle cx="5.2" cy="4.8" r="2" fill="#FFDE00"/><circle cx="9.2" cy="2.6" r="0.65" fill="#FFDE00"/><circle cx="10.6" cy="4.6" r="0.65" fill="#FFDE00"/><circle cx="10.2" cy="7" r="0.65" fill="#FFDE00"/><circle cx="8.6" cy="8.4" r="0.65" fill="#FFDE00"/></svg>`,
  hk: `<svg class="flag-ico" viewBox="0 0 24 16"><rect width="24" height="16" fill="#DE2910"/><circle cx="12" cy="8" r="3.6" fill="#FFFFFF"/><circle cx="12" cy="8" r="1.4" fill="#DE2910"/></svg>`,
  de: `<svg class="flag-ico" viewBox="0 0 24 16"><rect width="24" height="5.33" fill="#000000"/><rect y="5.33" width="24" height="5.34" fill="#DD0000"/><rect y="10.67" width="24" height="5.33" fill="#FFCE00"/></svg>`,
  at: `<svg class="flag-ico" viewBox="0 0 24 16"><rect width="24" height="5.33" fill="#ED2939"/><rect y="5.33" width="24" height="5.34" fill="#FFFFFF"/><rect y="10.67" width="24" height="5.33" fill="#ED2939"/></svg>`,
  it: `<svg class="flag-ico" viewBox="0 0 24 16"><rect width="8" height="16" fill="#009246"/><rect x="8" width="8" height="16" fill="#FFFFFF"/><rect x="16" width="8" height="16" fill="#CE2B37"/></svg>`,
  nl: `<svg class="flag-ico" viewBox="0 0 24 16"><rect width="24" height="5.33" fill="#AE1C28"/><rect y="5.33" width="24" height="5.34" fill="#FFFFFF"/><rect y="10.67" width="24" height="5.33" fill="#21468B"/></svg>`,
  pl: `<svg class="flag-ico" viewBox="0 0 24 16"><rect width="24" height="8" fill="#FFFFFF"/><rect y="8" width="24" height="8" fill="#DC143C"/></svg>`,
  tr: `<svg class="flag-ico" viewBox="0 0 24 16"><rect width="24" height="16" fill="#E30A17"/><circle cx="10.2" cy="8" r="3.9" fill="#FFFFFF"/><circle cx="11.3" cy="8" r="3.1" fill="#E30A17"/><polygon points="15.2,8 16.3,8.3 15.8,9.4 16.7,8.7 17.6,9.4 17.1,8.3 18.2,8 17.1,7.7 17.6,6.6 16.7,7.3 15.8,6.6 16.3,7.7" fill="#FFFFFF"/></svg>`,
};

function renderFlags(codes) {
  return `<span class="flag-group">${(codes || []).map((c) => FLAGS[c] || "").join("")}</span>`;
}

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
  pl: {
    dir: "ltr",
    docTitle: "Katalog ApazPlayer VIP — Edycja Polska",
    editionTop: "Edycja Polska",
    editionPill: "Edycja Polska · Europa",
    footerRight: "Bez zobowiązań · Płatność jednorazowa · Wsparcie 7/7",
    coverEyebrow: "KATALOG VIP",
    coverH1A: "Cała Twoja rozrywka.",
    coverH1B: "Jedna aplikacja.",
    coverLead:
      "TVP, Polsat, TVN, Canal+ Sport, Eleven Sports, Polsat Sport, Netflix, Disney+, Prime Video i ponad 80 000 filmów i seriali w 4K / 8K — na Twoim TV, konsoli lub komputerze.",
    coverCaption: "Jakość kinowa 4K HDR i 8K · Technologia Anti-Freeze 99,9%",
    pillars: [
      { v: "Od 7,50 €", u: " / mies.", l: "Plany 1, 3, 6 lub 12 miesięcy" },
      { v: "100% swobody", u: "", l: "Bez automatycznego odnawiania" },
      { v: "W 24 godz.", u: "", l: "Szybka aktywacja po adresie MAC" },
    ],
    devicesOneLine:
      "Samsung TV · LG TV · Android TV · Fire Stick · PS5 · Windows · macOS · Apple TV · Telefon",
    p2Header: "Pakiet Polska i Europa",
    p2Eyebrow: "KOMPLETNY POLSKI PAKIET",
    p2H2A: "Twoje ulubione kanały.",
    p2H2B: "Zawsze pod ręką.",
    p2Lead:
      "Przygotowany dla Polski i Polonii: TVP, Polsat, TVN, Canal+ Sport, Eleven Sports i Eurosport — przejrzyście uporządkowane w Full HD, 4K i 8K.",
    categories: [
      {
        kicker: "OGÓLNE I ROZRYWKA",
        title: "Codzienna telewizja",
        desc: "Wszystkie popularne polskie kanały w ostrym Full HD i 4K.",
        items: ["TVP 1 · TVP 2 · TVP Info", "Polsat · TV4 · TV6", "TVN · TVN7 · TTV", "Canal+ Premium", "Puls · Stopklatka", "Comedy Central PL"],
      },
      {
        kicker: "SPORT NA ŻYWO I PPV",
        title: "Każdy wielki mecz na żywo",
        desc: "Ekstraklasa, Liga Mistrzów, LaLiga, Premier League, F1, UFC i tenis płynnie w 60 FPS.",
        items: ["Canal+ Sport 1–5", "Eleven Sports 1–4", "Polsat Sport 1–3", "Eurosport 1 & 2 PL", "TVP Sport HD/4K", "PPV & Wydarzenia na żywo"],
      },
      {
        kicker: "FILMY, SERIALE I PREMIUM",
        title: "Kino w Twoim domu",
        desc: "HBO, Canal+ Film, Cinemax i kanały 24/7 z polskim lektorem i napisami.",
        items: ["HBO 1–3 · Cinemax", "Canal+ Film & Seriale", "FilmBox Premium", "AXN · Ale kino+", "Netflix PL 24/7", "Box Office 4K PL"],
      },
      {
        kicker: "WIADOMOŚCI, DOKUMENTY I DZIECI",
        title: "Dla całej rodziny",
        desc: "Wiadomości 24/7, dokumenty 4K i kanały dziecięce — 100% rodzinne.",
        items: ["TVN24 · Polsat News", "National Geographic", "Discovery PL · History", "Nickelodeon · Nick Jr.", "Disney Channel PL", "Cartoon Network PL"],
      },
    ],
    wnKicker: "POTRZEBUJESZ WIĘCEJ KRAJÓW?",
    wnTitle: "20 innych pakietów krajowych i International Full Pack",
    wnDesc: "Niemcy, UK, Francja, Holandia, USA, Kanada… lub cały świat (211 pakietów Live i 262 kategorie VOD).",
    wnStat1Val: "12",
    wnStat1Lbl: "Pakiety Live PL",
    wnStat2Val: "27",
    wnStat2Lbl: "Kategorie VOD PL",
    p3Header: "Filmy, seriale i VOD",
    p3Eyebrow: "BIBLIOTEKA NA ŻĄDANIE · CODZIENNIE AKTUALIZOWANA",
    p3H2A: "Wszystkie platformy.",
    p3H2B: "W jednym miejscu.",
    p3Lead: "Ponad <strong>80 000 filmów i seriali</strong> z polskim lektorem i napisami w 4K HDR Dolby Vision i 8K.",
    platBadgeOverride: { "Films & Séries": "Filmy i Seriale", "Docs & Séries": "Dokumenty", "Anime VOST/VF": "Anime Napisy" },
    showcase: [
      { tag: "Dolby Vision & 8K", title: "Filmy i hity kinowe", desc: "Najnowsze premiery, klasyki i hity z polskimi napisami i lektorem." },
      { tag: "Codzienne aktualizacje", title: "Seriale i oryginały", desc: "Pełne sezony z Netflix, Prime Video, Disney+, Apple TV+ i HBO Max." },
      { tag: "4K · 60 FPS", title: "Sport i powtórki", desc: "Ekstraklasa, Liga Mistrzów, F1, NBA, UFC i tenis na żywo." },
    ],
    cmpEyebrow: "OSZCZĘDŹ DO 90%",
    cmpTitle: "Po co płacić za 5 osobnych subskrypcji?",
    cmpSub: "Sport na żywo, polskie kanały TV i katalogi VOD razem w jednym pakiecie.",
    cmpOldLbl: "Osobne subskrypcje",
    cmpOldVal: "100+ €",
    cmpUnit: "/ mies.",
    cmpNewLbl: "ApazPlayer VIP",
    cmpNewVal: "7,50 €",
    p4Header: "Pakiety i ceny",
    p4Eyebrow: "PRZEJRZYSTE CENY · JEDNORAZOWA PŁATNOŚĆ",
    p4H2A: "Wybierz czas trwania.",
    p4H2B: "Bez automatycznego odnawiania.",
    p4Lead: "Wszystkie pakiety obejmują kompletny pakiet Polska oraz platformy VOD 4K/8K.",
    monthlyPrefix: "tylko",
    oneTimeSuffix: "· jednorazowo",
    shortDurs: { sub_1m: "1 Miesiąc", sub_3m: "3 Miesiące", sub_6m: "6 Miesięcy", sub_12m: "1 Rok" },
    optWorldPill: "CAŁY ŚWIAT",
    optWorldTitle: "International Full Pack",
    optWorldDesc: "Dostęp do wszystkich krajów (211 pakietów Live i 262 kategorie VOD).",
    optAdultPill: "OPCJA +18",
    optAdultTitle: "Domyślnie 100% rodzinny",
    optAdultDesc: "Bez treści 18+ w standardzie. Opcjonalny dodatek z blokadą <strong>PIN rodzicielski</strong>.",
    pinSuffix: "Ochrona PIN",
    reassurance: [
      ["Płatność jednorazowa", "Bez automatycznego odnawiania"],
      ["Aktywacja w 24 godz.", "Na Twoim adresie MAC"],
      ["Anti-Freeze 99,9%", "Stabilne serwery Full HD / 4K / 8K"],
      ["Wsparcie 7/7", "Darmowa zmiana pakietu (1 Rok)"],
    ],
    p5Header: "Instalacja i kontakt",
    p5Eyebrow: "SZYBKI START",
    p5H2A: "Gotowe w 3 krokach.",
    p5H2B: "Na każdym ekranie.",
    steps: [
      { t: "Otwórz ApazPlayer", d: "Uruchom aplikację: Twój <strong>adres MAC</strong> pojawi się na ekranie." },
      { t: "Wybierz pakiet", d: "Podaj MAC i czas trwania (1, 3, 6 lub 12 mies.) w <strong>Strefie Członkowskiej</strong>." },
      { t: "Oglądaj dziś", d: "Po potwierdzeniu uruchom ponownie ApazPlayer: <strong>wszystko załaduje się automatycznie</strong>." },
    ],
    devices: [
      ["Samsung Smart TV", "Tizen OS"],
      ["LG Smart TV", "webOS"],
      ["Android TV & Fire Stick", "Google TV / Box"],
      ["PlayStation 5", "Natywna aplikacja"],
      ["Windows & macOS", "PC & Mac"],
      ["Apple TV & Telefon", "iOS & Android"],
    ],
    revHead: "OPINIE NASZYCH CZŁONKÓW",
    revSub: "Polska · Europa",
    reviews: [
      { name: "Tomasz K.", loc: "Warszawa, Polska", quote: "Liga Mistrzów i Ekstraklasa w 4K na Samsung TV bez zacięć. Od razu wziąłem plan roczny." },
      { name: "Anna W.", loc: "Kraków, Polska", quote: "Polskie kanały i wszystkie seriale VOD w jednej aplikacji. Aktywacja tego samego dnia!" },
      { name: "Marek N.", loc: "Wrocław, Polska", quote: "Świetna jakość i bardzo szybkie wsparcie. Polecam każdemu." },
    ],
    faqHead: "NAJCZĘŚCIEJ ZADAWANE PYTANIA",
    faqSub: "Zalecane łącze: 10 Mbps (FHD) · 20 Mbps (4K)",
    faqs: [
      { q: "Czy pakiet odnawia się automatycznie?", a: "Nigdy. Płacisz jednorazowo za wybrany okres bez ukrytych kosztów." },
      { q: "Jaka prędkość internetu jest wymagana?", a: "10 Mbps dla Full HD oraz 20 Mbps dla 4K / 8K." },
      { q: "Czy mogę zmienić pakiet później?", a: "Tak! W planie rocznym zmiana pakietu jest bezpłatna przez wsparcie 7/7." },
    ],
    ctaTitle: "Gotowy aktywować dostęp ApazPlayer VIP?",
    ctaSub: "Zaloguj się do Strefy Członkowskiej swoim kodem lub napisz do nas 7 dni w tygodniu.",
  },
  tr: {
    dir: "ltr",
    docTitle: "ApazPlayer VIP Kataloğu — Türkiye Sürümü",
    editionTop: "Türkiye Sürümü",
    editionPill: "Türkiye · Avrupa · Dünya",
    footerRight: "Taahhütsüz · Tek seferlik ödeme · 7/7 Destek",
    coverEyebrow: "VIP KATALOG",
    coverH1A: "Tüm eğlenceniz.",
    coverH1B: "Tek bir uygulama.",
    coverLead:
      "beIN Sports Süper Lig, TRT, ATV, Show TV, Star TV, Kanal D, Exxen Spor, Netflix, Disney+, Prime Video ve 80.000+ film & dizi 4K / 8K — TV, konsol veya bilgisayarınızda.",
    coverCaption: "4K HDR & 8K Sinema Kalitesi · Anti-Freeze %99,9",
    pillars: [
      { v: "7,50 €'dan", u: " / ay", l: "1, 3, 6 veya 12 aylık planlar" },
      { v: "%100 Özgür", u: "", l: "Otomatik yenileme yok" },
      { v: "24 saatte", u: "", l: "MAC adresiyle hızlı aktivasyon" },
    ],
    devicesOneLine:
      "Samsung TV · LG TV · Android TV · Fire Stick · PS5 · Windows · macOS · Apple TV · Mobil",
    p2Header: "Türkiye ve Avrupa Paketi",
    p2Eyebrow: "EKSİKSİZ TÜRKİYE PAKETİ",
    p2H2A: "Favori kanallarınız.",
    p2H2B: "Tek dokunuşta.",
    p2Lead:
      "Türkiye ve Avrupa'daki Türkler için: beIN Sports, Exxen, TRT, ATV, Show TV, Star TV ve Kanal D — Full HD, 4K ve 8K kalitesinde düzenli.",
    categories: [
      {
        kicker: "ULUSAL VE EĞLENCE",
        title: "Tüm günlük kanallarınız",
        desc: "Tüm popüler Türk kanalları net Full HD ve 4K kalitesinde.",
        items: ["TRT 1 · TRT Haber · TRT Belgesel", "ATV · Show TV · Star TV", "Kanal D · NOW · TV8", "Kanal 7 · Beyaz TV", "TLC · DMAX TR", "360 · Teve2"],
      },
      {
        kicker: "CANLI SPOR VE PPV",
        title: "Her büyük maç canlı",
        desc: "Süper Lig, Şampiyonlar Ligi, Premier League, NBA, F1, UFC ve tenis 60 FPS akıcı.",
        items: ["beIN Sports 1–5 (Süper Lig)", "Exxen Spor 1–8", "S Sport 1 & 2", "Tivibu Spor 1–4", "TRT Spor & Tabii Spor", "Eurosport 1 & 2 TR"],
      },
      {
        kicker: "FİLM, DİZİ VE PREMİUM",
        title: "Evinizde sinema keyfi",
        desc: "Türkçe dublaj ve altyazılı 24/7 sinema ve dizi kanalları.",
        items: ["beIN Movies Premiere", "beIN Movies Action & Stars", "Sinema TV 1–2", "FX · DiziSmart", "Netflix TR 24/7", "Box Office 4K TR"],
      },
      {
        kicker: "HABER, BELGESEL VE ÇOCUK",
        title: "Tüm aile için",
        desc: "24/7 haber, 4K belgesel ve çocuk kanalları — %100 aile dostu.",
        items: ["NTV · CNN Türk · Habertürk", "National Geographic TR", "Discovery TR · BBC Earth", "TRT Çocuk · Minika", "Disney Junior TR", "Cartoon Network TR"],
      },
    ],
    wnKicker: "DAHA FAZLA ÜLKE Mİ GEREKİYOR?",
    wnTitle: "20 diğer ülke paketi ve International Full Pack mevcut",
    wnDesc: "Almanya, Fransa, Hollanda, İngiltere, ABD… veya tüm dünya (211 Canlı paket ve 262 VOD kategorisi).",
    wnStat1Val: "12",
    wnStat1Lbl: "Canlı paket TR",
    wnStat2Val: "27",
    wnStat2Lbl: "VOD kategori TR",
    p3Header: "Filmler, Diziler ve VOD",
    p3Eyebrow: "İSTEĞE BAĞLI KÜTÜPHANE · GÜNLÜK GÜNCELLENİR",
    p3H2A: "Tüm platformlarınız.",
    p3H2B: "Tek bir yerde.",
    p3Lead: "Türkçe dublaj ve altyazılı <strong>80.000+ film ve dizi</strong>, 4K HDR Dolby Vision ve 8K kalitesinde.",
    platBadgeOverride: { "Films & Séries": "Film ve Dizi", "Docs & Séries": "Belgesel", "Anime VOST/VF": "Altyazılı Anime" },
    showcase: [
      { tag: "Dolby Vision & 8K", title: "Filmler ve gişe hitleri", desc: "En yeni sinema filmleri ve klasikler Türkçe dublaj ve altyazılı." },
      { tag: "Günlük yeni bölümler", title: "Diziler ve orijinaller", desc: "Netflix, Prime Video, Disney+, Apple TV+ ve HBO Max tam sezonları." },
      { tag: "4K · 60 FPS", title: "Spor ve tekrarlar", desc: "Süper Lig, Şampiyonlar Ligi, F1, NBA, UFC ve tenis canlı." },
    ],
    cmpEyebrow: "%90'A KADAR TASARRUF",
    cmpTitle: "Neden 5 ayrı aboneliğe ödeyesiniz?",
    cmpSub: "Canlı spor, Türk TV kanalları ve VOD katalogları tek uygun pakette.",
    cmpOldLbl: "Ayrı abonelikler",
    cmpOldVal: "100+ €",
    cmpUnit: "/ ay",
    cmpNewLbl: "ApazPlayer VIP",
    cmpNewVal: "7,50 €",
    p4Header: "Paketler ve Fiyatlar",
    p4Eyebrow: "NET FİYATLAR · TEK SEFERLİK ÖDEME",
    p4H2A: "Sürenizi seçin.",
    p4H2B: "Otomatik yenileme yok.",
    p4Lead: "Tüm paketler eksiksiz Türkiye paketini ve tüm 4K/8K VOD platformlarını içerir.",
    monthlyPrefix: "sadece",
    oneTimeSuffix: "· tek seferlik",
    shortDurs: { sub_1m: "1 Ay", sub_3m: "3 Ay", sub_6m: "6 Ay", sub_12m: "1 Yıl" },
    optWorldPill: "DÜNYA ÇAPINDA",
    optWorldTitle: "International Full Pack",
    optWorldDesc: "Tüm ülkelere sınırsız erişim (211 Canlı paket ve 262 VOD kategorisi).",
    optAdultPill: "+18 SEÇENEĞİ",
    optAdultTitle: "Varsayılan %100 aile dostu",
    optAdultDesc: "Varsayılan olarak +18 içerik yoktur. İsteğe bağlı <strong>ebeveyn PIN</strong> kilidi ile.",
    pinSuffix: "PIN koruması",
    reassurance: [
      ["Tek seferlik ödeme", "Otomatik yenileme yok"],
      ["24 saatte aktif", "Doğrudan MAC adresinizde"],
      ["Anti-Freeze %99,9", "Kararlı Full HD / 4K / 8K sunucular"],
      ["7/7 Destek", "Ücretsiz paket değişimi (1 Yıl)"],
    ],
    p5Header: "Kurulum ve İletişim",
    p5Eyebrow: "HIZLI BAŞLANGIÇ",
    p5H2A: "3 adımda hazır.",
    p5H2B: "Tüm ekranlarınızda.",
    steps: [
      { t: "ApazPlayer'ı açın", d: "Uygulamayı başlatın: <strong>MAC adresiniz</strong> ekranda otomatik görünür." },
      { t: "Paketinizi seçin", d: "<strong>Üye Alanınızda</strong> MAC adresinizi ve sürenizi (1, 3, 6 veya 12 ay) seçin." },
      { t: "Bugün izleyin", d: "Onay e-postasından sonra uygulamayı yeniden başlatın: <strong>her şey otomatik yüklenir</strong>." },
    ],
    devices: [
      ["Samsung Smart TV", "Tizen OS"],
      ["LG Smart TV", "webOS"],
      ["Android TV & Fire Stick", "Google TV / Box"],
      ["PlayStation 5", "Yerel uygulama"],
      ["Windows & macOS", "PC & Mac"],
      ["Apple TV & Mobil", "iOS & Android"],
    ],
    revHead: "ÜYE YORUMLARI",
    revSub: "Türkiye · Avrupa",
    reviews: [
      { name: "Emre Y.", loc: "İstanbul, Türkiye", quote: "Süper Lig ve Şampiyonlar Ligi 4K olarak donmadan çalışıyor. Hemen yıllık pakete geçtim." },
      { name: "Elif A.", loc: "Berlin, Almanya", quote: "Türk ve Alman kanalları tek uygulamada. Aynı gün MAC adresime aktive edildi!" },
      { name: "Burak T.", loc: "Ankara, Türkiye", quote: "Görüntü kalitesi çok net ve destek ekibi hızlı yanıt veriyor." },
    ],
    faqHead: "SIKÇA SORULAN SORULAR",
    faqSub: "Önerilen hız: 10 Mbps (FHD) · 20 Mbps (4K)",
    faqs: [
      { q: "Paket otomatik yenilenir mi?", a: "Asla. Seçtiğiniz süre için gizli ücret olmadan tek seferlik ödersiniz." },
      { q: "Hangi internet hızı gerekir?", a: "Full HD için 10 Mbps, 4K / 8K için 20 Mbps yeterlidir." },
      { q: "Paketimi daha sonra değiştirebilir miyim?", a: "Evet! 1 yıllık planda 7/7 destek üzerinden ücretsiz değiştirilebilir." },
    ],
    ctaTitle: "ApazPlayer VIP erişiminizi etkinleştirmeye hazır mısınız?",
    ctaSub: "Kişisel kodunuzla Üye Alanınıza giriş yapın veya haftanın 7 günü bize ulaşın.",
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

  function renderTopBar(section, pageNum, flagCodes) {
    return `
      <header class="topbar">
        <div class="tb-left">
          <img src="${birdLogoUri}" alt="ApazPlayer" class="tb-logo" />
          <span class="tb-brand" dir="ltr"><strong>Apaz</strong><span>Player</span></span>
          <span class="tb-dot">·</span>
          <span class="tb-sec">${esc(section)}</span>
        </div>
        <div class="tb-right">
          <span class="tb-ed">${flagCodes ? renderFlags(flagCodes) : ""}<span>${esc(ed.editionTop)}</span></span>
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

  const cv = CONVERSION_COPY[lang] || CONVERSION_COPY.fr;
  const ch = CHANNEL_SHOWCASES[lang] || CHANNEL_SHOWCASES.fr;
  const p3m = resolveEffectivePackPrice(3);
  const p6m = resolveEffectivePackPrice(6);
  const p12m = resolveEffectivePackPrice(12);
  const lowestMonthlyStr = fmtMonthly(p12m.priceCents, 12, lang);
  const isLocalPrimary = lang === "ja";
  const fxMonthlyStr = INDICATIVE_FX_BY_LANG[lang]
    ? fmtIndicativeFx(Math.round(p12m.priceCents / 12), lang)
    : "";
  const heroMonthlyLine = isLocalPrimary
    ? `月額 約 ${fmtLocalRaw(Math.round(p12m.priceCents / 12), lang)}〜`
    : `${cv.coverFrom} ${lowestMonthlyStr}${lowestMonthlyStr.endsWith(".") ? "" : "."}`;
  const fxStripLine = INDICATIVE_FX_BY_LANG[lang]
    ? `${fmtIndicativeFx(p3m.priceCents, lang)} · ${fmtIndicativeFx(p6m.priceCents, lang)} · ${fmtIndicativeFx(p12m.priceCents, lang)}`
    : "";
  const localStripPrimary = isLocalPrimary
    ? `${fmtLocalRaw(p3m.priceCents, lang)} · ${fmtLocalRaw(p6m.priceCents, lang)} · `
    : "";
  const page1 = `
  <section class="page cover-page">
    <div class="cover-wrap-v2">
      <div class="cover-nav">
        <div class="cover-brand">
          <img src="${birdLogoUri}" alt="ApazPlayer" class="cover-logo" />
          <span class="cover-wordmark" dir="ltr"><strong>Apaz</strong><span>Player</span></span>
        </div>
        <span class="cover-pill">${renderFlags(ch.flags)}<span>${esc(ch.editionPill || ed.editionPill)}</span></span>
      </div>

      <div class="cv2-top">
        <div class="eyebrow">${esc(cv.coverEyebrow)}</div>
        <h1 class="cv2-h1">
          ${esc(cv.coverH1A)}<br />
          <span class="hero-accent">${esc(heroMonthlyLine)}</span>
        </h1>
        <p class="cv2-lead">${esc(ed.coverLead)}</p>
        <div class="cv2-bonus-pill">${esc(cv.bonusPill)}</div>
      </div>

      <div class="cv2-visual">
        <img src="${heroCinemaUri}" alt="" />
        <div class="cover-visual-fade"></div>
        <div class="cover-visual-caption">
          <span class="cv-dot"></span>
          <span>${esc(ed.coverCaption)}</span>
        </div>
      </div>

      <div class="cv2-trust-list">
        ${cv.trustRows
          .map(
            ([t, s]) => `
          <div class="cv2-trust-row">
            <div class="cv2-check">✓</div>
            <div>
              <strong>${esc(t)}</strong>
              <span>${esc(s)}</span>
            </div>
          </div>
        `
          )
          .join("")}
      </div>

      <div class="cv2-price-strip">
        <div class="cv2-ps-left">
          <strong>${esc(cv.priceStripTitle)}</strong>
          ${
            isLocalPrimary
              ? `<span dir="ltr">${esc(localStripPrimary)}<u>${esc(fmtLocalRaw(p12m.priceCents, lang))}</u> ${p12m.discountPct > 0 ? `<small class="cv2-old">${esc(fmtLocalRaw(p12m.compareAtCents, lang))}</small>` : ""} (${esc(cv.priceStripSub)})</span>
                 <span class="cv2-fx-strip" dir="ltr" style="color:#475569 !important; font-weight:600 !important;">${esc(fmtPrice(p3m.priceCents, lang))} · ${esc(fmtPrice(p6m.priceCents, lang))} · ${esc(fmtPrice(p12m.priceCents, lang))}</span>`
              : `<span dir="ltr">${esc(fmtPrice(p3m.priceCents, lang))} · ${esc(fmtPrice(p6m.priceCents, lang))} · <u>${esc(fmtPrice(p12m.priceCents, lang))}</u> ${p12m.discountPct > 0 ? `<small class="cv2-old">${esc(fmtPrice(p12m.compareAtCents, lang))}</small>` : ""} (${esc(cv.priceStripSub)})</span>
                 ${fxStripLine ? `<span class="cv2-fx-strip" dir="ltr">${esc(fxStripLine)}</span>` : ""}`
          }
        </div>
        <div class="cv2-ps-right">${esc(ch.coverCta || cv.priceStripCta)}</div>
      </div>

      <div class="cover-meta">
        <span>${esc(ed.devicesOneLine)}</span>
        <strong dir="ltr">panel.apazplayer.com/vip</strong>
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
            <strong>${esc(fmtPrice(Math.round(p12m.priceCents / 12), lang))} <small>${esc(ed.cmpUnit)}</small></strong>
          </div>
        </div>
      </div>
    </main>
    ${renderBottomBar()}
  </section>
  `;

  // PAGE 2 / 4 (High-conversion pricing page + localized channel showcase + real VOD logos)
  const MONTHS_MAP = { sub_1m: 1, sub_3m: 3, sub_6m: 6, sub_12m: 12 };
  const page4 = `
  <section class="page">
    ${renderTopBar(ch.topSec || ed.p4Header, 2, ch.flags)}
    <main class="body body-p2">
      <div class="page-intro" style="margin-bottom: 6px;">
        <div class="eyebrow" style="margin-bottom: 2px;">${esc(cv.p4Eyebrow)}</div>
        <h2 class="h2" style="font-size: ${lang === "ja" || lang === "zh" ? "21.5pt" : "24pt"};">${esc(cv.p4Title)}</h2>
      </div>

      <div class="cv4-guard-banner">
        ${cv.guardItems.map((it) => `<span>✓ ${esc(it)}</span>`).join('<span class="cv4-sep">•</span>')}
      </div>

      <div class="cv4-grid">
        ${VIP_PLANS.filter((plan) => plan.id !== "sub_1m").map((plan) => {
          const months = MONTHS_MAP[plan.id];
          const p = resolveEffectivePackPrice(months);
          const isHi = Boolean(plan.highlighted);
          const customPlan = ed.planCopy?.[plan.id];
          const badgeText =
            p.discountPct > 0
              ? cv.offerBadge
              : customPlan?.badge ?? plan.badge?.[lang] ?? "";
          const titleText = customPlan?.title ?? plan.title[lang] ?? plan.title.fr;
          const bonusHtml = esc(cv.bonusByPlan[plan.id] || "").replace(/\n/g, "<br/>");
          const feats = (cv.cardFeats[plan.id] || [])
            .map((f) => `<li><span class="ck">✓</span><span>${esc(f)}</span></li>`)
            .join("");
          return `
            <div class="cv4-card ${isHi ? "cv4-card-hi" : ""}">
              <div class="cv4-head">
                <span class="cv4-badge ${isHi ? "cv4-badge-hi" : ""}">${esc(badgeText)}</span>
                ${p.discountPct > 0 ? `<span class="cv4-disc" dir="ltr">-${p.discountPct}%</span>` : ""}
              </div>
              <h3 class="cv4-title">${esc(titleText)}</h3>
              ${
                isLocalPrimary
                  ? `<div class="cv4-price-wrap" dir="ltr">
                       <span class="cv4-price">${esc(fmtLocalRaw(p.priceCents, lang))}</span>
                       ${p.compareAtCents > p.priceCents ? `<span class="cv4-old">${esc(fmtLocalRaw(p.compareAtCents, lang))}</span>` : ""}
                     </div>
                     <div class="cv4-fx" dir="ltr" style="color:${isHi ? "#475569" : "#94a3b8"}; font-weight:600; font-size:7.6pt;">≈ ${esc(fmtPrice(p.priceCents, lang))} (EUR決済)</div>
                     <div class="cv4-monthly">${esc(ed.monthlyPrefix)} <strong>約 ${esc(fmtLocalRaw(Math.round(p.priceCents / months), lang))}/月</strong></div>`
                  : `<div class="cv4-price-wrap" dir="ltr">
                       <span class="cv4-price">${esc(fmtPrice(p.priceCents, lang))}</span>
                       ${p.compareAtCents > p.priceCents ? `<span class="cv4-old">${esc(fmtPrice(p.compareAtCents, lang))}</span>` : ""}
                     </div>
                     ${INDICATIVE_FX_BY_LANG[lang] ? `<div class="cv4-fx" dir="ltr">${esc(fmtIndicativeFx(p.priceCents, lang))}</div>` : ""}
                     <div class="cv4-monthly">${esc(ed.monthlyPrefix)} <strong>${esc(fmtMonthly(p.priceCents, months, lang))}</strong></div>`
              }
              <div class="cv4-bonus">${bonusHtml}</div>
              <ul class="cv4-list">${feats}</ul>
              <div class="cv4-cta-note">${esc(cv.ctaNote)}</div>
            </div>
          `;
        }).join("")}
      </div>

      <div class="cv4-vouchers-strip">
        <div>
          <div class="cv4-vs-title">${esc(cv.vouchersTitle)}</div>
          <div class="cv4-vs-desc">${esc(cv.vouchersDesc)}</div>
        </div>
        <div class="cv4-vs-pill">${esc(cv.vouchersPill).replace(/\n/g, "<br/>")}</div>
      </div>

      <div class="cv4-adult-slim">
        <div class="cv4-adult-left">
          <span class="cv4-adult-tag">${esc(cv.adultTag)}</span>
          <span>${esc(cv.adultText)}</span>
        </div>
        <div class="cv4-adult-prices" dir="ltr">
          ${VIP_PLANS.filter((plan) => plan.id !== "sub_1m")
            .map((plan) => `${MONTHS_MAP[plan.id]}m +${esc(fmtPrice(ADULT_ADDON_CENTS[plan.id], lang))}`)
            .join(" · ")}
        </div>
      </div>

      <div class="ch-showcase">
        <div class="chs-head">
          <div class="chs-title-wrap">
            <div class="chs-kicker">${renderFlags(ch.flags)}<span>${esc(ch.kicker)}</span></div>
            <div class="chs-title">${esc(ch.title)}</div>
          </div>
          <span class="chs-badge" dir="ltr">Full HD · 4K · 8K · 60 FPS</span>
        </div>

        <div class="chs-grid">
          ${ch.categories
            .map(
              (cat) => `
            <div class="chs-cat">
              <div class="chs-cat-head">
                <span class="chs-cat-label"><span class="cat-dot ${cat.dot}"></span>${esc(cat.label)}</span>
                <span class="chs-cat-sub">${esc(cat.sub)}</span>
              </div>
              <div class="chs-pills">
                ${cat.items
                  .map(
                    (item, idx) =>
                      `<span class="ch-pill ${idx < (cat.hiCount || 0) ? cat.hiClass : ""}" dir="auto">${esc(item)}</span>`
                  )
                  .join("")}
              </div>
            </div>
          `
            )
            .join("")}
        </div>

        <div class="chs-vod-strip">
          <span class="chs-vod-label">${esc(ch.vodLabel)}</span>
          <div class="chs-vod-logos" dir="ltr">
            <img src="${vodLogoNetflix}" class="vod-logo" alt="Netflix" />
            <img src="${vodLogoDisney}" class="vod-logo vod-logo-lg vod-inv" alt="Disney+" />
            <img src="${vodLogoPrime}" class="vod-logo vod-logo-lg vod-inv" alt="Prime Video" />
            <img src="${vodLogoAppleTv}" class="vod-logo vod-inv" alt="Apple TV+" />
            <img src="${vodLogoHbo}" class="vod-logo" alt="HBO Max" />
            <img src="${vodLogoParamount}" class="vod-logo vod-logo-lg vod-inv" alt="Paramount+" />
            <img src="${vodLogoDiscovery}" class="vod-logo vod-inv" alt="Discovery+" />
            <img src="${vodLogoCrunchyroll}" class="vod-logo" alt="Crunchyroll" />
          </div>
          <span class="chs-vod-more" dir="ltr">${esc(ch.vodMore)}</span>
        </div>

        <div class="chs-foot-note">${ch.footNote}</div>
      </div>

      <div class="reassurance-bar">
        ${cv.reassurance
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
      radial-gradient(ellipse 85% 48% at 80% 10%, rgba(236, 72, 153, 0.24), transparent 58%),
      radial-gradient(ellipse 75% 45% at 15% 58%, rgba(168, 85, 247, 0.20), transparent 56%),
      radial-gradient(ellipse 65% 40% at 82% 94%, rgba(64, 186, 255, 0.14), transparent 58%),
      #060712;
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
    background:
      linear-gradient(155deg, rgba(236, 72, 153, 0.12) 0%, rgba(168, 85, 247, 0.14) 36%, rgba(190, 24, 93, 0.52) 100%),
      linear-gradient(180deg, rgba(6, 7, 18, 0.08) 28%, rgba(12, 8, 26, 0.80) 100%);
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

  /* V2 CONVERSION PAGES 1 & 4 */
  .cover-wrap-v2 {
    height: 100%;
    padding: 13mm 12mm 11mm;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 10px;
  }
  .cv2-top { margin-top: 2px; }
  .cv2-h1 {
    font-size: ${lang === "ja" || lang === "zh" ? "28pt" : lang === "ru" || lang === "de" ? "31pt" : "36pt"};
    line-height: 1.04;
    font-weight: 800;
    letter-spacing: ${isRtl ? "0" : "-0.032em"};
    color: #ffffff;
    margin-bottom: 8px;
  }
  .cv2-lead {
    font-size: ${lang === "ja" || lang === "zh" ? "11pt" : "12.4pt"};
    line-height: 1.38;
    color: #d6dff0;
    margin-bottom: 11px;
  }
  .cv2-bonus-pill {
    display: inline-flex;
    align-items: center;
    background: linear-gradient(90deg, rgba(16,185,129,0.28), rgba(236,72,153,0.20));
    border: 1.5px solid rgba(52,211,153,0.65);
    color: #ecfdf5;
    padding: 9px 16px;
    border-radius: 999px;
    font-size: 11.4pt;
    font-weight: 700;
    box-shadow: 0 8px 24px rgba(16,185,129,0.16);
  }
  .cv2-visual {
    position: relative;
    height: 86mm;
    border-radius: 22px;
    overflow: hidden;
    border: 1.5px solid rgba(236,72,153,0.38);
    background: #0d0a1a;
    box-shadow: 0 18px 46px rgba(190,24,93,0.22);
    flex-shrink: 0;
  }
  .cv2-visual img { width: 100%; height: 100%; object-fit: cover; filter: saturate(1.18) brightness(1.06); }
  .cv2-trust-list { display: flex; flex-direction: column; gap: 10px; }
  .cv2-trust-row {
    display: flex;
    align-items: center;
    gap: 13px;
    background: rgba(255,255,255,0.055);
    border: 1px solid rgba(255,255,255,0.14);
    border-radius: 16px;
    padding: 13px 16px;
  }
  .cv2-check {
    width: 30px;
    height: 30px;
    border-radius: 999px;
    background: rgba(52,211,153,0.22);
    border: 1.5px solid #34d399;
    color: #34d399;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 14pt;
    font-weight: 800;
    flex-shrink: 0;
  }
  .cv2-trust-row strong { display: block; font-size: 13.2pt; color: #ffffff; font-weight: 700; line-height: 1.16; }
  .cv2-trust-row span { display: block; font-size: 9.8pt; color: #b9c6da; margin-top: 2px; }
  .cv2-price-strip {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    background: #ffffff;
    color: #060911;
    border-radius: 18px;
    padding: 14px 19px;
    box-shadow: 0 14px 36px rgba(0,0,0,0.45);
  }
  .cv2-ps-left strong { font-size: 18.5pt; font-weight: 800; letter-spacing: -0.02em; display: block; }
  .cv2-ps-left span { font-size: 10.4pt; color: #334155; font-weight: 600; display: block; margin-top: 2px; }
  .cv2-ps-left u { text-decoration: none; font-weight: 800; color: #059669; }
  .cv2-old { text-decoration: line-through; color: #64748b; font-size: 9pt; margin-inline-start: 3px; }
  .cv2-fx-strip { font-size: 8.6pt !important; font-weight: 700 !important; color: #b45309 !important; margin-top: 2px !important; font-variant-numeric: tabular-nums; }
  .cv2-ps-right {
    background: #060911;
    color: #ffffff;
    padding: 10px 17px;
    border-radius: 999px;
    font-size: 10.2pt;
    font-weight: 700;
    white-space: nowrap;
    flex-shrink: 0;
  }

  .page:not(.cover-page) {
    background:
      radial-gradient(ellipse 80% 42% at 88% 12%, rgba(236, 72, 153, 0.18), transparent 55%),
      radial-gradient(ellipse 68% 40% at 14% 72%, rgba(168, 85, 247, 0.16), transparent 56%),
      radial-gradient(ellipse 60% 35% at 75% 96%, rgba(64, 186, 255, 0.14), transparent 55%),
      #060712;
  }

  .body-p2 { padding: 5.5mm 13mm 4.5mm; }
  .flag-ico {
    width: 14px;
    height: 9.5px;
    border-radius: 2px;
    display: inline-block;
    vertical-align: middle;
    box-shadow: 0 0 0 0.5px rgba(255,255,255,0.25);
  }
  .flag-group {
    display: inline-flex;
    align-items: center;
    gap: 3px;
  }
  .cover-pill, .tb-ed {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  /* V2 CONVERSION PAGES 1 & 2 */
  .cv4-guard-banner {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 14px;
    background: linear-gradient(90deg, rgba(16,185,129,0.24), rgba(236,72,153,0.16), rgba(16,185,129,0.24));
    border: 1.5px solid rgba(52,211,153,0.62);
    border-radius: 12px;
    padding: 7px 14px;
    margin-bottom: 8px;
    font-size: 9.5pt;
    font-weight: 700;
    color: #ecfdf5;
    white-space: nowrap;
  }
  .cv4-sep { color: #34d399; font-weight: 800; }
  .cv4-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 8px; }
  .cv4-card {
    background: rgba(255,255,255,0.048);
    border: 1.5px solid rgba(255,255,255,0.14);
    border-radius: 17px;
    padding: 11px 11px 9px;
    display: flex;
    flex-direction: column;
  }
  .cv4-card-hi {
    background: #ffffff;
    color: #060911;
    border-color: #ffffff;
    box-shadow: 0 20px 48px rgba(236,72,153,0.24);
  }
  .cv4-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; min-height: 19px; }
  .cv4-badge {
    font-size: 6.9pt;
    font-weight: 700;
    letter-spacing: ${isRtl || lang === "ja" || lang === "zh" ? "0.01em" : "0.05em"};
    text-transform: uppercase;
    padding: 3px 8px;
    border-radius: 999px;
    background: rgba(255,255,255,0.12);
    color: #e2e8f0;
  }
  .cv4-badge-hi { background: #060911; color: #ffffff; }
  .cv4-disc { font-size: 9.2pt; font-weight: 800; color: #34d399; }
  .cv4-card-hi .cv4-disc { color: #059669; }
  .cv4-title { font-size: 11.8pt; font-weight: 800; color: #ffffff; margin-bottom: 3px; }
  .cv4-card-hi .cv4-title { color: #060911; }
  .cv4-price-wrap { display: flex; align-items: baseline; gap: 6px; font-variant-numeric: tabular-nums; justify-content: ${isRtl ? "flex-end" : "flex-start"}; }
  .cv4-price { font-size: 21.5pt; font-weight: 800; letter-spacing: -0.03em; color: #ffffff; }
  .cv4-card-hi .cv4-price { color: #060911; }
  .cv4-old { font-size: 9.4pt; color: #94a3b8; text-decoration: line-through; }
  .cv4-fx {
    font-size: ${lang === "ja" || lang === "zh" ? "9.2pt" : "8.1pt"};
    font-weight: 800;
    color: #fbbf24;
    margin-top: 2px;
    font-variant-numeric: tabular-nums;
    text-align: ${isRtl ? "right" : "left"};
  }
  .cv4-card-hi .cv4-fx { color: #b45309; }
  .cv4-monthly { font-size: 8.6pt; color: #b9c6da; margin: 1px 0 7px; font-weight: 500; }
  .cv4-monthly strong { color: #7dede5; }
  .cv4-card-hi .cv4-monthly { color: #334155; }
  .cv4-card-hi .cv4-monthly strong { color: #060911; }
  .cv4-bonus {
    background: rgba(52,211,153,0.18);
    border: 1.5px solid rgba(52,211,153,0.56);
    color: #a7f3d0;
    border-radius: 10px;
    padding: 6px 6px;
    text-align: center;
    font-size: 7.8pt;
    font-weight: 800;
    line-height: 1.24;
    margin-bottom: 7px;
  }
  .cv4-card-hi .cv4-bonus { background: #ecfdf5; border-color: #10b981; color: #065f46; }
  .cv4-list { list-style: none; display: flex; flex-direction: column; gap: 4px; font-size: 7.9pt; line-height: 1.24; color: #e2e8f0; }
  .cv4-card-hi .cv4-list { color: #1e293b; }
  .cv4-list li { display: flex; gap: 5px; align-items: flex-start; }
  .cv4-cta-note {
    margin-top: auto;
    padding-top: 6px;
    border-top: 1px solid rgba(255,255,255,0.12);
    font-size: 7.2pt;
    font-weight: 600;
    color: #a4b4cc;
    text-align: center;
  }
  .cv4-card-hi .cv4-cta-note { border-top-color: rgba(6,9,17,0.12); color: #475569; }
  .cv4-vouchers-strip {
    background: rgba(255,255,255,0.038);
    border: 1px solid rgba(255,255,255,0.10);
    border-radius: 12px;
    padding: 7px 13px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 6px;
  }
  .cv4-vs-title { font-size: 9.4pt; font-weight: 700; color: #ffffff; margin-bottom: 1px; }
  .cv4-vs-desc { font-size: 7.6pt; color: #a9b8cf; line-height: 1.3; }
  .cv4-vs-pill {
    flex-shrink: 0;
    background: rgba(64,186,255,0.16);
    border: 1px solid rgba(125,237,229,0.4);
    color: #7dede5;
    padding: 5.5px 10px;
    border-radius: 10px;
    font-size: 7.8pt;
    font-weight: 700;
    text-align: center;
    white-space: nowrap;
    line-height: 1.24;
  }
  .cv4-adult-slim {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 5px 11px;
    border-radius: 10px;
    background: rgba(255,255,255,0.025);
    border: 1px solid rgba(255,255,255,0.075);
    font-size: 7.2pt;
    color: #94a3b8;
    margin-bottom: 8px;
  }
  .cv4-adult-left { display: flex; align-items: center; gap: 7px; }
  .cv4-adult-tag {
    font-size: 6.5pt;
    font-weight: 700;
    color: #f9a8d4;
    background: rgba(244,114,182,0.12);
    border: 1px solid rgba(244,114,182,0.28);
    padding: 1.5px 7px;
    border-radius: 999px;
    white-space: nowrap;
  }
  .cv4-adult-prices { white-space: nowrap; color: #cbd5e1; font-variant-numeric: tabular-nums; }

  /* CHANNEL SHOWCASE PANEL (ALL 13 EDITIONS) */
  .ch-showcase {
    background: linear-gradient(160deg, rgba(16,24,42,0.72), rgba(12,16,30,0.82));
    border: 1px solid rgba(125,237,229,0.24);
    border-radius: 16px;
    padding: 9.5px 11px 8px;
    box-shadow: 0 14px 36px rgba(0,0,0,0.38), inset 0 1px 0 rgba(255,255,255,0.06);
    margin-bottom: 7px;
  }
  .chs-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 7px;
    padding-bottom: 5.5px;
    border-bottom: 1px solid rgba(255,255,255,0.08);
  }
  .chs-title-wrap { display: flex; flex-direction: column; gap: 1.5px; }
  .chs-kicker {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 6.5pt;
    font-weight: 700;
    letter-spacing: ${isRtl || lang === "ja" || lang === "zh" ? "0.02em" : "0.12em"};
    color: #7dede5;
    text-transform: uppercase;
  }
  .chs-title {
    font-size: 11.2pt;
    font-weight: 800;
    color: #ffffff;
    letter-spacing: ${isRtl ? "0" : "-0.02em"};
  }
  .chs-badge {
    font-size: 6.9pt;
    font-weight: 700;
    color: #ecfdf5;
    background: rgba(16,185,129,0.18);
    border: 1px solid rgba(52,211,153,0.45);
    padding: 3.5px 9px;
    border-radius: 999px;
    white-space: nowrap;
  }
  .chs-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 7px;
    margin-bottom: 7px;
  }
  .chs-cat {
    background: rgba(255,255,255,0.032);
    border: 1px solid rgba(255,255,255,0.085);
    border-radius: 11px;
    padding: 6.5px 8.5px;
  }
  .chs-cat-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 4.5px;
    gap: 6px;
  }
  .chs-cat-label {
    display: inline-flex;
    align-items: center;
    gap: 5.5px;
    font-size: 7.1pt;
    font-weight: 800;
    letter-spacing: ${isRtl || lang === "ja" || lang === "zh" ? "0.01em" : "0.05em"};
    text-transform: uppercase;
    color: #f8fafc;
  }
  .cat-dot { width: 6.5px; height: 6.5px; border-radius: 999px; display: inline-block; flex-shrink: 0; }
  .dot-sport { background: #34d399; box-shadow: 0 0 8px rgba(52,211,153,0.65); }
  .dot-cine { background: #f472b6; box-shadow: 0 0 8px rgba(244,114,182,0.65); }
  .dot-tnt { background: #38bdf8; box-shadow: 0 0 8px rgba(56,189,248,0.65); }
  .dot-kids { background: #fbbf24; box-shadow: 0 0 8px rgba(251,191,36,0.65); }
  .chs-cat-sub {
    font-size: 6.3pt;
    color: #94a3b8;
    font-weight: 600;
    white-space: nowrap;
  }
  .chs-pills {
    display: flex;
    flex-wrap: wrap;
    gap: 3.5px;
  }
  .ch-pill {
    font-size: 6.85pt;
    font-weight: 600;
    color: #e2e8f0;
    background: rgba(255,255,255,0.065);
    border: 1px solid rgba(255,255,255,0.11);
    padding: 2.2px 6.5px;
    border-radius: 6px;
    line-height: 1.2;
    white-space: nowrap;
  }
  .ch-pill-hi { color: #ffffff; background: rgba(125,237,229,0.13); border-color: rgba(125,237,229,0.34); }
  .ch-pill-cine { color: #fce7f3; background: rgba(236,72,153,0.14); border-color: rgba(244,114,182,0.32); }
  .ch-pill-tnt { color: #e0f2fe; background: rgba(56,189,248,0.13); border-color: rgba(56,189,248,0.30); }
  .ch-pill-kids { color: #fef3c7; background: rgba(251,191,36,0.12); border-color: rgba(251,191,36,0.28); }
  .chs-vod-strip {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    background: rgba(6,9,17,0.58);
    border: 1px solid rgba(255,255,255,0.09);
    border-radius: 10px;
    padding: 6px 10px;
  }
  .chs-vod-label {
    font-size: 6.6pt;
    font-weight: 800;
    letter-spacing: ${isRtl || lang === "ja" || lang === "zh" ? "0.02em" : "0.08em"};
    text-transform: uppercase;
    color: #7dede5;
    white-space: nowrap;
  }
  .chs-vod-logos {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex: 1;
    gap: 8px;
    padding: 0 5px;
  }
  .vod-logo { height: 12px; max-width: 52px; object-fit: contain; opacity: 0.96; }
  .vod-logo-lg { height: 15.5px; }
  .vod-inv { filter: brightness(0) invert(1); }
  .chs-vod-more {
    font-size: 6.7pt;
    font-weight: 700;
    color: #cbd5e1;
    background: rgba(255,255,255,0.08);
    border: 1px solid rgba(255,255,255,0.12);
    padding: 2.5px 7.5px;
    border-radius: 999px;
    white-space: nowrap;
  }
  .chs-foot-note {
    margin-top: 5px;
    font-size: 6.6pt;
    color: #94a3b8;
    text-align: center;
    line-height: 1.25;
  }
  .chs-foot-note strong { color: #e2e8f0; }

  .reassurance-bar {
    margin-top: auto;
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 8px;
  }
  .rb-item {
    padding: 8px 10px;
    border-radius: 12px;
    background: rgba(255,255,255,0.03);
    border: 1px solid rgba(255,255,255,0.085);
  }
  .rb-item strong { display: block; font-size: 8.1pt; font-weight: 700; color: #ffffff; margin-bottom: 1px; }
  .rb-item span { font-size: 6.9pt; color: #8b99b2; }
</style>
</head>
<body>
  ${page1}
  ${page4}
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

// Conversion-focused localized copy for the redesigned Pages 1 & 4 across all 11 languages
const CONVERSION_COPY = {
  fr: {
    coverEyebrow: "CATALOGUE VIP OFFICIEL · 01 / 02",
    coverH1A: "TV 4K + 80 000 Films & Séries.",
    coverFrom: "Dès",
    bonusPill: "🎁 Jusqu'à 3 licences ApazPlayer offertes (valeur 29,97 €)",
    trustRows: [
      ["Garantie 14 jours incluse", "Paiement unique sécurisé · Aucun renouvellement automatique"],
      ["Activé à distance sur votre TV / PS5", "Clé en main dans la journée (7j/7) · Zéro configuration"],
      ["Garantie 14 jours + Support prioritaire 7j/7", "Remboursement accessible depuis votre espace membre"],
    ],
    priceStripTitle: "3 mois · 6 mois · 12 mois",
    priceStripSub: "paiement unique",
    priceStripCta: "Voir les offres p. 2 →",
    p4Eyebrow: "PAIEMENT UNIQUE · ZÉRO PRÉLÈVEMENT AUTOMATIQUE",
    p4Title: "Choisissez votre Pass VIP.",
    guardItems: ["Paiement unique", "Garantie 14 jours", "Sans engagement"],
    offerBadge: "Offre spéciale",
    bonusByPlan: {
      sub_3m: "🎁 + 1 licence App 1 An OFFERTE\n(valeur 5,99 € · 2e écran)",
      sub_6m: "🎁 + 2 licences App 1 An OFFERTES\n(valeur 11,98 € · autres écrans)",
      sub_12m: "🎁 + 3 licences App À VIE OFFERTES\n(valeur 29,97 € · 4 écrans)",
    },
    cardFeats: {
      sub_3m: ["Activé à distance dans la journée (7j/7)", "Bouquet complet + 80 000 VOD 4K / 8K", "Anti-Freeze 99,9 % & Support 7j/7"],
      sub_6m: ["Activé à distance dans la journée (7j/7)", "Bouquet complet + 80 000 VOD 4K / 8K", "Mises à jour quotidiennes & Support 7j/7"],
      sub_12m: ["Activé à distance dans la journée (7j/7)", "Bouquet + Sports PPV + VOD 4K / 8K", "Support prioritaire & changement offert"],
    },
    ctaNote: "Paiement unique · Garantie 14 jours",
    vouchersTitle: "Des licences ApazPlayer offertes pour vos autres écrans",
    vouchersDesc: "Chaque Pass VIP inclut des codes d'activation gratuits à utiliser sur une seconde TV, un téléphone, un PC ou une console — directement depuis votre espace membre.",
    vouchersPill: "Jusqu'à 29,97 €\nde licences offertes",
    adultTag: "+18 FACULTATIF",
    adultText: "Aucun contenu adulte par défaut · Verrouillable par PIN parental",
    reassurance: [
      ["Garantie 14 jours", "Activation le jour même"],
      ["Garantie 14 jours", "Depuis l'espace membre"],
      ["Anti-Freeze 99,9 %", "Serveurs 4K & 8K"],
      ["Support 7j/7", "Messagerie directe VIP"],
    ],
  },
  en: {
    coverEyebrow: "OFFICIAL VIP CATALOGUE · 01 / 02",
    coverH1A: "4K TV + 80,000 Movies & Series.",
    coverFrom: "From",
    bonusPill: "🎁 Up to 3 free ApazPlayer licenses included (€29.97 value)",
    trustRows: [
      ["14-day guarantee included", "One-time secure payment · Zero auto-renewal"],
      ["Activated remotely on your TV / PS5", "Turnkey same-day setup (7/7) · Zero configuration"],
      ["14-day guarantee + Priority 7/7 support", "Refund available directly from your member area"],
    ],
    priceStripTitle: "3 mo · 6 mo · 12 mo",
    priceStripSub: "one-time payment",
    priceStripCta: "See pricing p. 2 →",
    p4Eyebrow: "ONE-TIME PAYMENT · NO AUTO-RENEWAL",
    p4Title: "Choose your VIP Pass.",
    guardItems: ["One-time payment", "14-day guarantee", "No commitment"],
    offerBadge: "Special Offer",
    bonusByPlan: {
      sub_3m: "🎁 + 1 FREE 1-Year App License\n(€5.99 value · 2nd screen)",
      sub_6m: "🎁 + 2 FREE 1-Year App Licenses\n(€11.98 value · extra screens)",
      sub_12m: "🎁 + 3 FREE Lifetime App Licenses\n(€29.97 value · 4 screens)",
    },
    cardFeats: {
      sub_3m: ["Turnkey same-day remote setup (7/7)", "Full bouquet + 80,000 4K / 8K VOD", "99.9% Anti-Freeze & 7/7 Support"],
      sub_6m: ["Turnkey same-day remote setup (7/7)", "Full bouquet + 80,000 4K / 8K VOD", "Daily updates & 7/7 Support"],
      sub_12m: ["Turnkey same-day remote setup (7/7)", "Bouquet + PPV Sports + 4K / 8K VOD", "Priority support & free switch"],
    },
    ctaNote: "One-time payment · 14-day guarantee",
    vouchersTitle: "Free ApazPlayer licenses for your extra screens",
    vouchersDesc: "Every VIP Pass includes free activation codes for a second TV, phone, PC, or console — ready inside your member area.",
    vouchersPill: "Up to €29.97\nin free licenses",
    adultTag: "18+ OPTIONAL",
    adultText: "No adult content by default · Lockable with parental PIN",
    reassurance: [
      ["14-day guarantee", "Same-day setup"],
      ["14-day guarantee", "In member area"],
      ["99.9% Anti-Freeze", "4K & 8K servers"],
      ["7/7 Support", "Direct VIP chat"],
    ],
  },
  es: {
    coverEyebrow: "CATÁLOGO VIP OFICIAL · 01 / 02",
    coverH1A: "TV 4K + 80.000 Películas y Series.",
    coverFrom: "Desde",
    bonusPill: "🎁 Hasta 3 licencias ApazPlayer gratis (valor 29,97 €)",
    trustRows: [
      ["Garantía 14 días incluida", "Pago único seguro · Sin renovación automática"],
      ["Activado a distancia en tu TV / PS5", "Listo en el día (7/7) · Cero configuración"],
      ["Garantía de 14 días + Soporte 7/7", "Reembolso disponible desde tu espacio miembro"],
    ],
    priceStripTitle: "3 meses · 6 meses · 12 meses",
    priceStripSub: "pago único",
    priceStripCta: "Ver precios pág. 2 →",
    p4Eyebrow: "PAGO ÚNICO · SIN RENOVACIÓN AUTOMÁTICA",
    p4Title: "Elige tu Pase VIP.",
    guardItems: ["Pago único", "Garantía 14 días", "Sin permanencia"],
    offerBadge: "Oferta especial",
    bonusByPlan: {
      sub_3m: "🎁 + 1 licencia App 1 Año GRATIS\n(valor 5,99 € · 2ª pantalla)",
      sub_6m: "🎁 + 2 licencias App 1 Año GRATIS\n(valor 11,98 € · otras pantallas)",
      sub_12m: "🎁 + 3 licencias App DE POR VIDA\n(valor 29,97 € · 4 pantallas)",
    },
    cardFeats: {
      sub_3m: ["Activación remota el mismo día (7/7)", "Paquete completo + 80.000 VOD 4K / 8K", "Anti-Freeze 99,9 % y Soporte 7/7"],
      sub_6m: ["Activación remota el mismo día (7/7)", "Paquete completo + 80.000 VOD 4K / 8K", "Actualizaciones diarias y Soporte 7/7"],
      sub_12m: ["Activación remota el mismo día (7/7)", "Paquete + Deportes PPV + VOD 4K / 8K", "Soporte prioritario y cambio gratis"],
    },
    ctaNote: "Pago único · Garantía 14 días",
    vouchersTitle: "Licencias ApazPlayer gratis para otras pantallas",
    vouchersDesc: "Cada Pase VIP incluye códigos gratuitos para una segunda TV, móvil, PC o consola desde tu espacio miembro.",
    vouchersPill: "Hasta 29,97 €\nen licencias gratis",
    adultTag: "+18 OPCIONAL",
    adultText: "Sin contenido adulto por defecto · Bloqueo con PIN parental",
    reassurance: [
      ["Pago único", "Sin renovación auto"],
      ["Garantía 14 días", "En espacio miembro"],
      ["Anti-Freeze 99,9 %", "Servidores 4K / 8K"],
      ["Soporte 7/7", "Mensajería VIP"],
    ],
  },
  pt: {
    coverEyebrow: "CATÁLOGO VIP OFICIAL · 01 / 02",
    coverH1A: "TV 4K + 80.000 Filmes e Séries.",
    coverFrom: "A partir de",
    bonusPill: "🎁 Até 3 licenças ApazPlayer grátis (valor 29,97 €)",
    trustRows: [
      ["Garantia 14 dias incluída", "Pagamento único seguro · Sem renovação automática"],
      ["Ativado à distância na sua TV / PS5", "Pronto no mesmo dia (7/7) · Zero configuração"],
      ["Garantia de 14 dias + Suporte 7/7", "Reembolso direto pela sua área de membro"],
    ],
    priceStripTitle: "3 meses · 6 meses · 12 meses",
    priceStripSub: "pagamento único",
    priceStripCta: "Ver preços pág. 2 →",
    p4Eyebrow: "PAGAMENTO ÚNICO · SEM RENOVAÇÃO AUTOMÁTICA",
    p4Title: "Escolha seu Passe VIP.",
    guardItems: ["Pagamento único", "Garantia 14 dias", "Sem fidelidade"],
    offerBadge: "Oferta especial",
    bonusByPlan: {
      sub_3m: "🎁 + 1 licença App 1 Ano GRÁTIS\n(valor 5,99 € · 2ª tela)",
      sub_6m: "🎁 + 2 licenças App 1 Ano GRÁTIS\n(valor 11,98 € · outras telas)",
      sub_12m: "🎁 + 3 licenças App VITALÍCIAS\n(valor 29,97 € · 4 telas)",
    },
    cardFeats: {
      sub_3m: ["Ativação remota no mesmo dia (7/7)", "Pacote completo + 80.000 VOD 4K / 8K", "Anti-Freeze 99,9 % e Suporte 7/7"],
      sub_6m: ["Ativação remota no mesmo dia (7/7)", "Pacote completo + 80.000 VOD 4K / 8K", "Atualizações diárias e Suporte 7/7"],
      sub_12m: ["Ativação remota no mesmo dia (7/7)", "Pacote + Esportes PPV + VOD 4K / 8K", "Suporte prioritário e troca grátis"],
    },
    ctaNote: "Pagamento único · Garantia 14 dias",
    vouchersTitle: "Licenças ApazPlayer grátis para outras telas",
    vouchersDesc: "Cada Passe VIP inclui códigos gratuitos para uma segunda TV, celular, PC ou console na sua área de membro.",
    vouchersPill: "Até 29,97 €\nem licenças grátis",
    adultTag: "+18 OPCIONAL",
    adultText: "Sem conteúdo adulto por padrão · Bloqueio por PIN parental",
    reassurance: [
      ["Pagamento único", "Sem renovação auto"],
      ["Garantia 14 dias", "Área de membro"],
      ["Anti-Freeze 99,9 %", "Servidores 4K / 8K"],
      ["Suporte 7/7", "Mensagens VIP"],
    ],
  },
  ar: {
    coverEyebrow: "كتالوج VIP الرسمي · 01 / 02",
    coverH1A: "قنوات 4K + 80,000 فيلم ومسلسل.",
    coverFrom: "ابتداءً من",
    bonusPill: "🎁 حتى 3 تراخيص ApazPlayer مجانية (بقيمة 29.97 €)",
    trustRows: [
      ["ضمان 14 يوماً مشمول", "دفع آمن لمرة واحدة · بدون تجديد تلقائي"],
      ["تفعيل عن بُعد على التلفاز أو PS5", "جاهز في نفس اليوم (7/7) · بدون أي إعدادات"],
      ["ضمان 14 يوماً + دعم فني 7/7", "طلب الاسترداد متاح مباشرة من حسابك"],
    ],
    priceStripTitle: "3 أشهر · 6 أشهر · 12 شهراً",
    priceStripSub: "دفع لمرة واحدة",
    priceStripCta: "عرض الأسعار ص 2 ←",
    p4Eyebrow: "دفع لمرة واحدة · بدون تجديد تلقائي",
    p4Title: "اختر باقة VIP الخاصة بك.",
    guardItems: ["دفع لمرة واحدة", "ضمان 14 يوماً", "بدون التزام"],
    offerBadge: "عرض خاص",
    bonusByPlan: {
      sub_3m: "🎁 + ترخيص تطبيق سنة مجاناً\n(بقيمة 5.99 € · شاشة ثانية)",
      sub_6m: "🎁 + ترخيصان سنة مجاناً\n(بقيمة 11.98 € · شاشات إضافية)",
      sub_12m: "🎁 + 3 تراخيص مدى الحياة مجاناً\n(بقيمة 29.97 € · 4 شاشات)",
    },
    cardFeats: {
      sub_3m: ["تفعيل عن بُعد في نفس اليوم (7/7)", "باقة كاملة + 80,000 فيلم ومسلسل 4K", "ثبات 99.9% ودعم فني 7/7"],
      sub_6m: ["تفعيل عن بُعد في نفس اليوم (7/7)", "باقة كاملة + 80,000 فيلم ومسلسل 4K", "تحديثات يومية ودعم فني 7/7"],
      sub_12m: ["تفعيل عن بُعد في نفس اليوم (7/7)", "باقة + رياضة PPV + مكتبة 4K / 8K", "دعم أولوية وتغيير باقة مجاناً"],
    },
    ctaNote: "دفع واحد · ضمان 14 يوماً",
    vouchersTitle: "تراخيص ApazPlayer مجانية لبقية أجهزتك",
    vouchersDesc: "كل باقة VIP تتضمن أكواد تفعيل مجانية لتلفاز ثانٍ أو هاتف أو كمبيوتر أو منصة ألعاب داخل مساحتك الخاصة.",
    vouchersPill: "تراخيص مجانية\nبقيمة 29.97 €",
    adultTag: "+18 اختياري",
    adultText: "بدون محتوى للبالغين افتراضياً · قفل برمز PIN",
    reassurance: [
      ["دفع لمرة واحدة", "بدون تجديد تلقائي"],
      ["ضمان 14 يوماً", "من حسابك"],
      ["ثبات 99.9%", "خوادم 4K و 8K"],
      ["دعم 7/7", "رسائل VIP"],
    ],
  },
  ja: {
    coverEyebrow: "公式VIPカタログ · 01 / 02",
    coverH1A: "4Kテレビ + 80,000本以上の映画・ドラマ。",
    coverFrom: "",
    bonusPill: "🎁 ApazPlayerライセンス最大3本無料（約¥4,945相当）",
    trustRows: [
      ["14日間返金保証付き", "一回払い・自動更新なし"],
      ["TV / PS5へ遠隔アクティベーション", "当日中に設定完了 (7/7) · 手動設定不要"],
      ["14日間返金保証 + 毎日サポート", "会員ページから直接リクエスト可能"],
    ],
    priceStripTitle: "3ヶ月 · 6ヶ月 · 12ヶ月",
    priceStripSub: "一回払い",
    priceStripCta: "料金を見る p.2 →",
    p4Eyebrow: "一回払い · 自動更新なし",
    p4Title: "VIPパスをお選びください。",
    guardItems: ["一回払い", "14日間保証", "縛りなし"],
    offerBadge: "特別オファー",
    bonusByPlan: {
      sub_3m: "🎁 1年ライセンス1本無料\n(約¥988相当 · 2台目)",
      sub_6m: "🎁 1年ライセンス2本無料\n(約¥1,977相当 · 追加端末)",
      sub_12m: "🎁 永久ライセンス3本無料\n(約¥4,945相当 · 4画面)",
    },
    cardFeats: {
      sub_3m: ["当日中の遠隔設定 (7/7)", "全チャンネル + VOD 80,000本以上", "99.9%安定再生 & 毎日サポート"],
      sub_6m: ["当日中の遠隔設定 (7/7)", "全チャンネル + VOD 80,000本以上", "毎日更新 & 毎日サポート"],
      sub_12m: ["当日中の遠隔設定 (7/7)", "全チャンネル + PPVスポーツ + 4K/8K", "優先サポート & 無料変更"],
    },
    ctaNote: "一回払い · 14日間保証",
    vouchersTitle: "他の端末用 ApazPlayer 無料ライセンス付き",
    vouchersDesc: "各VIPパスには、2台目のテレビ・スマホ・PC・コンソールで使える無料コードが含まれています。",
    vouchersPill: "最大¥4,945分の\n無料ライセンス",
    adultTag: "+18 オプション",
    adultText: "初期状態はオフ · ペアレンタルPIN対応",
    reassurance: [
      ["一回払い", "自動更新なし"],
      ["14日間保証", "会員ページ対応"],
      ["99.9%安定", "4K/8Kサーバー"],
      ["7/7サポート", "VIPチャット"],
    ],
  },
  ru: {
    coverEyebrow: "ОФИЦИАЛЬНЫЙ VIP-КАТАЛОГ · 01 / 02",
    coverH1A: "ТВ 4K + 80 000 фильмов и сериалов.",
    coverFrom: "От",
    bonusPill: "🎁 До 3 бесплатных лицензий ApazPlayer (ценность 29,97 €)",
    trustRows: [
      ["Гарантия 14 дней включена", "Разовый безопасный платёж · Без автопродления"],
      ["Удалённая активация на ТВ / PS5", "Готово в тот же день (7/7) · Без настройки"],
      ["Гарантия 14 дней + поддержка 7/7", "Возврат доступен прямо в личном кабинете"],
    ],
    priceStripTitle: "3 мес · 6 мес · 12 мес",
    priceStripSub: "разовый платёж",
    priceStripCta: "Тарифы на стр. 2 →",
    p4Eyebrow: "РАЗОВЫЙ ПЛАТЁЖ · БЕЗ АВТОПРОДЛЕНИЯ",
    p4Title: "Выберите свой VIP-пасс.",
    guardItems: ["Разовый платёж", "Гарантия 14 дней", "Без обязательств"],
    offerBadge: "Спецпредложение",
    bonusByPlan: {
      sub_3m: "🎁 + 1 лицензия на 1 год БЕСПЛАТНО\n(ценность 5,99 € · 2-й экран)",
      sub_6m: "🎁 + 2 лицензии на 1 год БЕСПЛАТНО\n(ценность 11,98 € · доп. экраны)",
      sub_12m: "🎁 + 3 лицензии НАВСЕГДА\n(ценность 29,97 € · 4 экрана)",
    },
    cardFeats: {
      sub_3m: ["Удалённая активация в тот же день (7/7)", "Полный пакет + 80 000 VOD 4K / 8K", "Anti-Freeze 99,9 % и поддержка 7/7"],
      sub_6m: ["Удалённая активация в тот же день (7/7)", "Полный пакет + 80 000 VOD 4K / 8K", "Ежедневные обновления и поддержка 7/7"],
      sub_12m: ["Удалённая активация в тот же день (7/7)", "Пакет + Спорт PPV + VOD 4K / 8K", "Приоритетная поддержка и смена"],
    },
    ctaNote: "Разовый платёж · Гарантия 14 дней",
    vouchersTitle: "Бесплатные лицензии ApazPlayer для других экранов",
    vouchersDesc: "Каждый VIP-пасс включает бесплатные коды для второго ТВ, телефона, ПК или консоли в вашем личном кабинете.",
    vouchersPill: "Лицензии на\n29,97 € бесплатно",
    adultTag: "+18 ОПЦИЯ",
    adultText: "Без контента для взрослых по умолчанию · Защита PIN-кодом",
    reassurance: [
      ["Разовый платёж", "Без автопродления"],
      ["Гарантия 14 дней", "В личном кабинете"],
      ["Anti-Freeze 99,9%", "Серверы 4K и 8K"],
      ["Поддержка 7/7", "VIP-чат"],
    ],
  },
  zh: {
    coverEyebrow: "官方 VIP 目录 · 01 / 02",
    coverH1A: "4K 电视 + 80,000 部电影和剧集。",
    coverFrom: "低至",
    bonusPill: "🎁 最高赠送 3 个 ApazPlayer 授权（价值 29.97 €）",
    trustRows: [
      ["包含14天退款保障", "安全一次性付款 · 无自动续费"],
      ["远程激活您的电视 / PS5", "当天一站式开通 (7/7) · 零配置"],
      ["14天退款保证 + 7/7 客服支持", "可在会员中心直接申请退款"],
    ],
    priceStripTitle: "3个月 · 6个月 · 12个月",
    priceStripSub: "一次性付款",
    priceStripCta: "查看价格 p.2 →",
    p4Eyebrow: "一次性付款 · 无自动续费",
    p4Title: "选择您的 VIP 通行证。",
    guardItems: ["一次性付款", "14天保障", "无合约绑定"],
    offerBadge: "限时特惠",
    bonusByPlan: {
      sub_3m: "🎁 赠送 1 个 1年期授权\n(价值 5.99 € · 第2台设备)",
      sub_6m: "🎁 赠送 2 个 1年期授权\n(价值 11.98 € · 更多设备)",
      sub_12m: "🎁 赠送 3 个终身授权\n(价值 29.97 € · 4台设备)",
    },
    cardFeats: {
      sub_3m: ["当天远程一站式开通 (7/7)", "完整频道包 + 80,000 VOD 4K / 8K", "99.9% 防卡顿 & 7/7 客服"],
      sub_6m: ["当天远程一站式开通 (7/7)", "完整频道包 + 80,000 VOD 4K / 8K", "每日片库更新 & 7/7 客服"],
      sub_12m: ["当天远程一站式开通 (7/7)", "完整频道 + PPV体育 + 4K / 8K", "优先客服 & 免费更换"],
    },
    ctaNote: "一次性付款 · 14天保障",
    vouchersTitle: "赠送其他设备的 ApazPlayer 授权",
    vouchersDesc: "每张 VIP 通行证均附赠免费激活码，可在第二台电视、手机、电脑或主机上直接激活。",
    vouchersPill: "最高赠送\n29.97 € 授权",
    adultTag: "+18 可选",
    adultText: "默认不含成人内容 · 支持家长 PIN 锁",
    reassurance: [
      ["一次性付款", "无自动续费"],
      ["14天保障", "会员中心直办"],
      ["99.9% 防卡顿", "4K/8K 服务器"],
      ["7/7 支持", "VIP 直连客服"],
    ],
  },
  de: {
    coverEyebrow: "OFFIZIELLER VIP-KATALOG · 01 / 02",
    coverH1A: "4K TV + 80.000 Filme & Serien.",
    coverFrom: "Ab",
    bonusPill: "🎁 Bis zu 3 ApazPlayer-Lizenzen gratis (Wert 29,97 €)",
    trustRows: [
      ["14-Tage-Garantie inklusive", "Sichere Einmalzahlung · Kein Abo"],
      ["Aus der Ferne auf TV / PS5 aktiviert", "Am selben Tag einsatzbereit (7/7) · Kein Aufwand"],
      ["14-Tage-Garantie + 7/7 Support", "Erstattung direkt im Mitgliederbereich"],
    ],
    priceStripTitle: "3 Monate · 6 Monate · 12 Monate",
    priceStripSub: "Einmalzahlung",
    priceStripCta: "Preise ansehen S. 2 →",
    p4Eyebrow: "EINMALZAHLUNG · KEINE AUTOMATISCHE VERLÄNGERUNG",
    p4Title: "Wählen Sie Ihren VIP-Pass.",
    guardItems: ["Einmalzahlung", "14-Tage-Garantie", "Keine Bindung"],
    offerBadge: "Sonderangebot",
    bonusByPlan: {
      sub_3m: "🎁 + 1 App-Lizenz 1 Jahr GRATIS\n(Wert 5,99 € · 2. Bildschirm)",
      sub_6m: "🎁 + 2 App-Lizenzen 1 Jahr GRATIS\n(Wert 11,98 € · weitere Geräte)",
      sub_12m: "🎁 + 3 Lifetime-App-Lizenzen GRATIS\n(Wert 29,97 € · 4 Geräte)",
    },
    cardFeats: {
      sub_3m: ["Fernaktivierung am selben Tag (7/7)", "Komplettpaket + 80.000 VOD 4K / 8K", "99,9 % Anti-Freeze & 7/7 Support"],
      sub_6m: ["Fernaktivierung am selben Tag (7/7)", "Komplettpaket + 80.000 VOD 4K / 8K", "Tägliche Updates & 7/7 Support"],
      sub_12m: ["Fernaktivierung am selben Tag (7/7)", "Paket + PPV-Sport + VOD 4K / 8K", "Prioritäts-Support & Gratis-Wechsel"],
    },
    ctaNote: "Einmalzahlung · 14-Tage-Garantie",
    vouchersTitle: "Kostenlose ApazPlayer-Lizenzen für weitere Geräte",
    vouchersDesc: "Jeder VIP-Pass enthält kostenlose Codes für einen zweiten Fernseher, Smartphone, PC oder Konsole im Mitgliederbereich.",
    vouchersPill: "Bis zu 29,97 €\nLizenzen gratis",
    adultTag: "+18 OPTIONAL",
    adultText: "Standardmäßig ohne Inhalte für Erwachsene · PIN-Schutz",
    reassurance: [
      ["14-Tage-Garantie", "Schnelle Aktivierung"],
      ["14-Tage-Garantie", "Im Mitgliederbereich"],
      ["99,9 % Anti-Freeze", "4K- & 8K-Server"],
      ["7/7 Support", "Direkter VIP-Chat"],
    ],
  },
  it: {
    coverEyebrow: "CATALOGO VIP UFFICIALE · 01 / 02",
    coverH1A: "TV 4K + 80.000 Film e Serie.",
    coverFrom: "Da",
    bonusPill: "🎁 Fino a 3 licenze ApazPlayer gratis (valore 29,97 €)",
    trustRows: [
      ["Garanzia 14 giorni inclusa", "Pagamento unico sicuro · Nessun rinnovo"],
      ["Attivato da remoto su TV / PS5", "Pronto in giornata (7/7) · Zero configurazione"],
      ["Garanzia 14 giorni + Supporto 7/7", "Rimborso disponibile dall'area membri"],
    ],
    priceStripTitle: "3 mesi · 6 mesi · 12 mesi",
    priceStripSub: "pagamento unico",
    priceStripCta: "Vedi prezzi p. 2 →",
    p4Eyebrow: "PAGAMENTO UNICO · NESSUN RINNOVO AUTOMATICO",
    p4Title: "Scegli il tuo Pass VIP.",
    guardItems: ["Pagamento unico", "Garanzia 14 giorni", "Senza vincoli"],
    offerBadge: "Offerta speciale",
    bonusByPlan: {
      sub_3m: "🎁 + 1 licenza App 1 Anno GRATIS\n(valore 5,99 € · 2° schermo)",
      sub_6m: "🎁 + 2 licenze App 1 Anno GRATIS\n(valore 11,98 € · altri schermi)",
      sub_12m: "🎁 + 3 licenze App A VITA GRATIS\n(valore 29,97 € · 4 schermi)",
    },
    cardFeats: {
      sub_3m: ["Attivazione remota in giornata (7/7)", "Pacchetto completo + 80.000 VOD 4K / 8K", "Anti-Freeze 99,9% e Supporto 7/7"],
      sub_6m: ["Attivazione remota in giornata (7/7)", "Pacchetto completo + 80.000 VOD 4K / 8K", "Aggiornamenti giornalieri e Supporto 7/7"],
      sub_12m: ["Attivazione remota in giornata (7/7)", "Pacchetto + Sport PPV + VOD 4K / 8K", "Supporto prioritario e cambio gratis"],
    },
    ctaNote: "Pagamento unico · Garanzia 14 giorni",
    vouchersTitle: "Licenze ApazPlayer gratis per gli altri schermi",
    vouchersDesc: "Ogni Pass VIP include codici gratuiti per una seconda TV, smartphone, PC o console nella tua area membri.",
    vouchersPill: "Fino a 29,97 €\ndi licenze gratis",
    adultTag: "+18 OPZIONALE",
    adultText: "Nessun contenuto per adulti di default · Blocco PIN",
    reassurance: [
      ["Pagamento unico", "Nessun rinnovo"],
      ["Garanzia 14 giorni", "In area membri"],
      ["Anti-Freeze 99,9%", "Server 4K e 8K"],
      ["Supporto 7/7", "Chat VIP"],
    ],
  },
  nl: {
    coverEyebrow: "OFFICIËLE VIP-CATALOGUS · 01 / 02",
    coverH1A: "4K TV + 80.000 Films & Series.",
    coverFrom: "Vanaf",
    bonusPill: "🎁 Tot 3 gratis ApazPlayer-licenties (waarde € 29,97)",
    trustRows: [
      ["14 dagen garantie inbegrepen", "Veilige eenmalige betaling · Geen abonnement"],
      ["Op afstand geactiveerd op TV / PS5", "Dezelfde dag klaar (7/7) · Geen instellingen"],
      ["14 dagen garantie + 7/7 ondersteuning", "Terugbetaling direct in je ledenzone"],
    ],
    priceStripTitle: "3 mnd · 6 mnd · 12 mnd",
    priceStripSub: "eenmalig",
    priceStripCta: "Bekijk prijzen p. 2 →",
    p4Eyebrow: "EENMALIGE BETALING · GEEN AUTOMATISCHE VERLENGING",
    p4Title: "Kies je VIP-Pas.",
    guardItems: ["Eenmalige betaling", "14 dagen garantie", "Vrijblijvend"],
    offerBadge: "Speciale aanbieding",
    bonusByPlan: {
      sub_3m: "🎁 + 1 App-licentie 1 Jaar GRATIS\n(waarde € 5,99 · 2e scherm)",
      sub_6m: "🎁 + 2 App-licenties 1 Jaar GRATIS\n(waarde € 11,98 · extra schermen)",
      sub_12m: "🎁 + 3 Lifetime App-licenties GRATIS\n(waarde € 29,97 · 4 schermen)",
    },
    cardFeats: {
      sub_3m: ["Activatie op afstand dezelfde dag (7/7)", "Volledig pakket + 80.000 VOD 4K / 8K", "99,9% Anti-Freeze & 7/7 Support"],
      sub_6m: ["Activatie op afstand dezelfde dag (7/7)", "Volledig pakket + 80.000 VOD 4K / 8K", "Dagelijkse updates & 7/7 Support"],
      sub_12m: ["Activatie op afstand dezelfde dag (7/7)", "Pakket + PPV Sport + VOD 4K / 8K", "Prioriteitssupport & gratis wissel"],
    },
    ctaNote: "Eenmalige betaling · 14 dagen garantie",
    vouchersTitle: "Gratis ApazPlayer-licenties voor extra schermen",
    vouchersDesc: "Elke VIP-Pas bevat gratis codes voor een tweede tv, telefoon, pc of console direct in je ledenzone.",
    vouchersPill: "Tot € 29,97\naan licenties gratis",
    adultTag: "+18 OPTIONEEL",
    adultText: "Standaard geen 18+-content · Ouderlijk PIN-slot",
    reassurance: [
      ["14 dagen garantie", "Snelle activatie"],
      ["14 dagen garantie", "In ledenzone"],
      ["99,9% Anti-Freeze", "4K & 8K servers"],
      ["7/7 Support", "Directe VIP-chat"],
    ],
  },
  pl: {
    coverEyebrow: "OFICJALNY KATALOG VIP · 01 / 02",
    coverH1A: "TV 4K + 80 000 Filmów i Seriali.",
    coverFrom: "Od",
    bonusPill: "🎁 Do 3 darmowych licencji ApazPlayer (wartość 29,97 €)",
    trustRows: [
      ["14 dni gwarancji w zestawie", "Jednorazowa płatność · Bez subskrypcji"],
      ["Zdalna aktywacja na TV / PS5", "Gotowe tego samego dnia (7/7) · Bez konfiguracji"],
      ["14 dni gwarancji + wsparcie 7/7", "Zwrot bezpośrednio w Strefie Członkowskiej"],
    ],
    priceStripTitle: "3 mies. · 6 mies. · 12 mies.",
    priceStripSub: "jednorazowo",
    priceStripCta: "Zobacz ceny str. 2 →",
    p4Eyebrow: "PŁATNOŚĆ JEDNORAZOWA · BEZ AUTOMATYCZNEGO ODNAWIANIA",
    p4Title: "Wybierz swój VIP Pass.",
    guardItems: ["Jednorazowa płatność", "14 dni gwarancji", "Bez zobowiązań"],
    offerBadge: "Oferta specjalna",
    bonusByPlan: {
      sub_3m: "🎁 + 1 licencja App 1 Rok GRATIS\n(wartość 5,99 € · 2. ekran)",
      sub_6m: "🎁 + 2 licencje App 1 Rok GRATIS\n(wartość 11,98 € · dodatkowe ekrany)",
      sub_12m: "🎁 + 3 licencje Lifetime GRATIS\n(wartość 29,97 € · 4 ekrany)",
    },
    cardFeats: {
      sub_3m: ["Zdalna aktywacja tego samego dnia (7/7)", "Pełny pakiet + 80 000 VOD 4K / 8K", "99,9% Anti-Freeze i wsparcie 7/7"],
      sub_6m: ["Zdalna aktywacja tego samego dnia (7/7)", "Pełny pakiet + 80 000 VOD 4K / 8K", "Codzienne aktualizacje i wsparcie 7/7"],
      sub_12m: ["Zdalna aktywacja tego samego dnia (7/7)", "Pakiet + Sport PPV + VOD 4K / 8K", "Priorytetowe wsparcie i zmiana pakietu"],
    },
    ctaNote: "Płatność jednorazowa · 14 dni gwarancji",
    vouchersTitle: "Darmowe licencje ApazPlayer na dodatkowe ekrany",
    vouchersDesc: "Każdy VIP Pass zawiera darmowe kody na drugi TV, telefon, PC lub konsolę.",
    vouchersPill: "Do 29,97 €\ndarmowych licencji",
    adultTag: "+18 OPCJONALNIE",
    adultText: "Bez treści 18+ w standardzie · Blokada PIN",
    reassurance: [
      ["14 dni gwarancji", "Szybka aktywacja"],
      ["14 dni gwarancji", "W Strefie Członkowskiej"],
      ["99,9% Anti-Freeze", "Serwery 4K i 8K"],
      ["Wsparcie 7/7", "Czat VIP"],
    ],
  },
  tr: {
    coverEyebrow: "RESMİ VIP KATALOG · 01 / 02",
    coverH1A: "4K TV + 80.000 Film ve Dizi.",
    coverFrom: "Başlangıç",
    bonusPill: "🎁 3 adede kadar ücretsiz ApazPlayer lisansı (29,97 € değerinde)",
    trustRows: [
      ["14 gün garanti dahil", "Güvenli tek seferlik ödeme · Abonelik yok"],
      ["TV / PS5 üzerinde uzaktan aktivasyon", "Aynı gün hazır (7/7) · Kurulum yok"],
      ["14 gün garanti + 7/7 destek", "Doğrudan Üye Alanında iade"],
    ],
    priceStripTitle: "3 ay · 6 ay · 12 ay",
    priceStripSub: "tek seferlik",
    priceStripCta: "Fiyatları gör s. 2 →",
    p4Eyebrow: "TEK SEFERLİK ÖDEME · OTOMATİK YENİLEME YOK",
    p4Title: "VIP Pass'ınızı seçin.",
    guardItems: ["Tek seferlik ödeme", "14 gün garanti", "Taahhütsüz"],
    offerBadge: "Özel teklif",
    bonusByPlan: {
      sub_3m: "🎁 + 1 Yıllık Uygulama Lisansı ÜCRETSİZ\n(5,99 € değerinde · 2. ekran)",
      sub_6m: "🎁 + 2 adet 1 Yıllık Lisans ÜCRETSİZ\n(11,98 € değerinde · ek ekranlar)",
      sub_12m: "🎁 + 3 adet Ömür Boyu Lisans ÜCRETSİZ\n(29,97 € değerinde · 4 ekran)",
    },
    cardFeats: {
      sub_3m: ["Aynı gün uzaktan aktivasyon (7/7)", "Tam paket + 80.000 VOD 4K / 8K", "%99,9 Anti-Freeze ve 7/7 Destek"],
      sub_6m: ["Aynı gün uzaktan aktivasyon (7/7)", "Tam paket + 80.000 VOD 4K / 8K", "Günlük güncellemeler ve 7/7 Destek"],
      sub_12m: ["Aynı gün uzaktan aktivasyon (7/7)", "Paket + PPV Spor + VOD 4K / 8K", "Öncelikli destek ve ücretsiz değişim"],
    },
    ctaNote: "Tek seferlik ödeme · 14 gün garanti",
    vouchersTitle: "Ek ekranlar için ücretsiz ApazPlayer lisansları",
    vouchersDesc: "Her VIP Pass, ikinci TV, telefon, PC veya konsol için ücretsiz kodlar içerir.",
    vouchersPill: "29,97 €'ya kadar\nücretsiz lisans",
    adultTag: "+18 İSTEĞE BAĞLI",
    adultText: "Varsayılan olarak +18 içerik yok · Ebeveyn PIN",
    reassurance: [
      ["14 gün garanti", "Hızlı aktivasyon"],
      ["14 gün garanti", "Üye Alanında"],
      ["%99,9 Anti-Freeze", "4K ve 8K sunucular"],
      ["7/7 Destek", "Doğrudan VIP sohbet"],
    ],
  },
};

const CHANNEL_SHOWCASES = {
  fr: {
    flags: ["fr", "be", "ch"],
    editionPill: "Édition France · Belgique · Suisse",
    coverCta: "Chaînes & offres p. 2 →",
    topSec: "Formules & Chaînes incluses",
    kicker: "EXEMPLES DE CHAÎNES INCLUSES",
    title: "Bouquet France, Belgique & Suisse",
    vodLabel: "VOD 4K/8K",
    vodMore: "+80 000 titres",
    footNote: "Exemples non exhaustifs · <strong>20+ autres pays disponibles</strong> : UK, USA, Espagne, Italie, Allemagne, Maghreb, Canada, Australie (Rugby)… ou <strong>Pack Monde</strong>.",
    categories: [
      {
        dot: "dot-sport",
        hiClass: "ch-pill-hi",
        hiCount: 4,
        label: "Sport Live & PPV",
        sub: "Foot · Rugby · F1 · NBA · UFC",
        items: ["Canal+ Foot", "Canal+ Sport 360", "beIN Sports 1-3 & Max", "DAZN Ligue 1", "RMC Sport 1 & 2", "Eurosport 1 & 2", "Rugby+ / Top 14", "L'Équipe", "Champions League PPV", "F1 · MotoGP · NBA"],
      },
      {
        dot: "dot-cine",
        hiClass: "ch-pill-cine",
        hiCount: 3,
        label: "Cinéma & CanalSat",
        sub: "Exclusivités & 24/7",
        items: ["Canal+", "Canal+ Cinéma(s)", "Canal+ Box Office", "Canal+ Grand Écran", "OCS", "Ciné+ Premier", "Ciné+ Frisson", "Paramount Channel", "Warner TV", "Ciné 24/7 4K"],
      },
      {
        dot: "dot-tnt",
        hiClass: "ch-pill-tnt",
        hiCount: 3,
        label: "TNT, Belgique & Suisse",
        sub: "Généralistes HD & 4K",
        items: ["TF1 4K", "France 2 · 3 · 5", "M6 · W9 · 6ter", "Arte · TMC · TFX", "RTL9", "Paris Première", "RTBF La Une (BE)", "RTL-TVI (BE)", "Club RTL (BE)", "RTS 1 & 2 (CH)"],
      },
      {
        dot: "dot-kids",
        hiClass: "ch-pill-kids",
        hiCount: 3,
        label: "Infos, Docs & Jeunesse",
        sub: "100 % Familial",
        items: ["BFM TV", "CNews", "LCI", "France Info · 24", "National Geographic", "Discovery", "Planète+", "Disney Channel", "Gulli", "Canal J · Télétoon+"],
      },
    ],
  },
  en: {
    flags: ["gb", "us", "ca", "au", "nz"],
    editionPill: "UK · USA · Canada · AU · NZ",
    coverCta: "Channels & plans p. 2 →",
    topSec: "Plans & Included Channels",
    kicker: "SAMPLE INCLUDED CHANNELS",
    title: "UK, USA, Canada, Australia & New Zealand",
    vodLabel: "VOD 4K/8K",
    vodMore: "80,000+ titles",
    footNote: "Non-exhaustive sample · <strong>20+ more countries available</strong> on request: Europe, MENA, Asia, Rugby PPV… or <strong>World Pack</strong>.",
    categories: [
      {
        dot: "dot-sport",
        hiClass: "ch-pill-hi",
        hiCount: 5,
        label: "Live Sports & Rugby",
        sub: "PL · Rugby · NRL · NFL · F1",
        items: ["Sky Sports Main & PL", "TNT Sports 1-4", "Stan Sport (Rugby AU)", "Sky Sport NZ (Rugby)", "Fox Sports / Kayo AU", "ESPN 1 & 2", "NFL RedZone · NBA TV", "TSN 1-5 · Sportsnet", "Sky Sports F1", "Rugby & UFC PPV"],
      },
      {
        dot: "dot-cine",
        hiClass: "ch-pill-cine",
        hiCount: 3,
        label: "Cinema & Premium",
        sub: "Blockbusters & 24/7",
        items: ["Sky Cinema Premiere", "Sky Cinema Action", "HBO & HBO2", "Showtime", "Starz", "Film4", "MGM+", "Crave", "Peacock", "Box Office 24/7 4K"],
      },
      {
        dot: "dot-tnt",
        hiClass: "ch-pill-tnt",
        hiCount: 4,
        label: "UK, US, CA, AU & NZ TV",
        sub: "Major Networks HD/4K",
        items: ["BBC One & Two", "ITV 1-4 · Channel 4", "NBC · CBS · ABC · FOX", "Seven · Nine · 10 (AU)", "ABC Australia · SBS", "TVNZ 1 & 2 · Three (NZ)", "Sky Atlantic & Max", "CTV · CBC · Global", "AMC · FX · TNT", "Dave · E4"],
      },
      {
        dot: "dot-kids",
        hiClass: "ch-pill-kids",
        hiCount: 3,
        label: "News, Docs & Kids",
        sub: "100% Family-Safe",
        items: ["Sky News", "BBC News", "CNN · Fox News", "CNBC", "National Geographic", "Discovery", "History", "CBeebies · CBBC", "Disney Channel", "Cartoon Network · Nick"],
      },
    ],
  },
  es: {
    flags: ["es", "mx", "ar"],
    editionPill: "España · México · Latinoamérica",
    coverCta: "Canales y precios pág. 2 →",
    topSec: "Planes y Canales incluidos",
    kicker: "EJEMPLOS DE CANALES INCLUIDOS",
    title: "España, México y Latinoamérica",
    vodLabel: "VOD 4K/8K",
    vodMore: "+80.000 títulos",
    footNote: "Ejemplos no exhaustivos · <strong>+20 países disponibles</strong> bajo demanda: Europa, EE. UU., Brasil, Magreb… o <strong>Pack Mundo</strong>.",
    categories: [
      {
        dot: "dot-sport",
        hiClass: "ch-pill-hi",
        hiCount: 5,
        label: "Deportes Live & PPV",
        sub: "LaLiga · Liga MX · UCL · F1",
        items: ["Movistar LaLiga TV", "Movistar Liga Campeones", "TUDN (MX)", "Fox Sports MX", "ESPN 1-4 MX/LATAM", "DAZN LaLiga & F1", "Claro Sports (MX)", "TyC Sports (AR)", "Win Sports+", "UFC / Boxeo PPV"],
      },
      {
        dot: "dot-cine",
        hiClass: "ch-pill-cine",
        hiCount: 3,
        label: "Cine & Series Premium",
        sub: "Estrenos & 24/7",
        items: ["Movistar Plus+", "Movistar Estrenos", "Movistar Cine", "HBO", "Warner TV", "Star Channel", "AXN · Syfy", "AMC", "TCM", "Cine 24/7 4K"],
      },
      {
        dot: "dot-tnt",
        hiClass: "ch-pill-tnt",
        hiCount: 4,
        label: "España, México & LATAM",
        sub: "Generalistas HD & 4K",
        items: ["La 1 · Antena 3", "Telecinco · laSexta", "Las Estrellas (MX)", "TV Azteca · Canal 5", "Imagen TV (MX)", "Telemundo", "Univision", "Telefe · El Trece (AR)", "Caracol · RCN", "Cuatro · La 2"],
      },
      {
        dot: "dot-kids",
        hiClass: "ch-pill-kids",
        hiCount: 3,
        label: "Noticias, Docs & Infantil",
        sub: "100 % Familiar",
        items: ["Canal 24H", "CNN en Español", "Antena 3 Noticias", "National Geographic", "Discovery Channel", "Historia", "Odisea", "Clan TV", "Disney Channel", "Cartoon Network"],
      },
    ],
  },
  pt: {
    flags: ["pt", "br"],
    editionPill: "Portugal · Brasil",
    coverCta: "Canais e planos pág. 2 →",
    topSec: "Planos e Canais incluídos",
    kicker: "EXEMPLOS DE CANAIS INCLUÍDOS",
    title: "Pacote Portugal e Brasil",
    vodLabel: "VOD 4K/8K",
    vodMore: "+80.000 títulos",
    footNote: "Exemplos não exaustivos · <strong>+20 países disponíveis</strong>: Europa, EUA, Espanha, Reino Unido… ou <strong>Pack Mundo</strong>.",
    categories: [
      {
        dot: "dot-sport",
        hiClass: "ch-pill-hi",
        hiCount: 4,
        label: "Esportes Live & PPV",
        sub: "Liga PT · Brasileirão · UCL · F1",
        items: ["Sport TV 1-6", "DAZN / Eleven PT", "Benfica TV (BTV)", "SporTV 1-3", "Premiere Clubes", "ESPN 1-4 BR", "TNT Sports BR", "Combate / UFC", "Eurosport 1 & 2", "CazéTV / BandSports"],
      },
      {
        dot: "dot-cine",
        hiClass: "ch-pill-cine",
        hiCount: 3,
        label: "Cinema & Séries",
        sub: "Estreias & 24/7",
        items: ["TVCine Top & Edition", "TVCine Action", "Telecine Premium", "Telecine Action", "HBO", "Warner TV", "AXN · FOX", "Megapix", "Paramount Network", "Cinema 24/7 4K"],
      },
      {
        dot: "dot-tnt",
        hiClass: "ch-pill-tnt",
        hiCount: 3,
        label: "Abertos PT & Brasil",
        sub: "Generalistas HD & 4K",
        items: ["RTP 1 · 2 · 3", "SIC", "TVI", "CMTV", "Globo 4K", "SBT", "Record TV", "Band", "RedeTV!", "GNT · Multishow"],
      },
      {
        dot: "dot-kids",
        hiClass: "ch-pill-kids",
        hiCount: 3,
        label: "Notícias, Docs & Kids",
        sub: "100% Familiar",
        items: ["SIC Notícias", "CNN Portugal", "GloboNews", "BandNews", "National Geographic", "Discovery", "History", "Canal Panda", "Gloob · Disney", "Cartoon Network"],
      },
    ],
  },
  ar: {
    flags: ["ma", "dz", "ae"],
    editionPill: "المغرب العربي · الشرق الأوسط",
    coverCta: "القنوات والأسعار ص 2 ←",
    topSec: "الباقات والقنوات المشمولة",
    kicker: "أمثلة على القنوات المشمولة",
    title: "باقة المغرب العربي والشرق الأوسط",
    vodLabel: "VOD 4K/8K",
    vodMore: "+80,000 عنوان",
    footNote: "أمثلة غير شاملة · <strong>أكثر من 20 دولة أخرى متاحة</strong>: فرنسا، بريطانيا، أمريكا، تركيا… أو <strong>الباقة العالمية</strong>.",
    categories: [
      {
        dot: "dot-sport",
        hiClass: "ch-pill-hi",
        hiCount: 4,
        label: "الرياضة المباشرة",
        sub: "أبطال أوروبا · روشن · 4K",
        items: ["beIN Sports 1-8", "beIN Sports 4K / 8K", "SSC Sports 1-5", "AD Sports 1-4", "Al Kass 1-4", "ON Time Sports", "Arryadia (المغربية)", "beIN Sports Premium", "Dubai Sports", "UFC / Boxing PPV"],
      },
      {
        dot: "dot-cine",
        hiClass: "ch-pill-cine",
        hiCount: 3,
        label: "الأفلام والمسلسلات",
        sub: "إصدارات حصرية 24/7",
        items: ["Shahid VIP", "OSN Movies", "MBC 2 · Max", "MBC Action", "Rotana Cinema", "ART Aflam", "beIN Movies 1-4", "Zee Aflam", "FOX Movies", "Box Office 24/7"],
      },
      {
        dot: "dot-tnt",
        hiClass: "ch-pill-tnt",
        hiCount: 3,
        label: "القنوات العربية العامة",
        sub: "المغرب · الخليج · مصر",
        items: ["MBC 1 · 3 · 4 · 5", "MBC Drama", "2M Maroc", "Al Aoula", "Echourouk · Ennahar", "El Hiwar · Nessma", "DMC · CBC", "Al Jadeed · LBCI", "Dubai TV", "Abu Dhabi TV"],
      },
      {
        dot: "dot-kids",
        hiClass: "ch-pill-kids",
        hiCount: 3,
        label: "الأخبار والوثائقيات والأطفال",
        sub: "عائلية 100%",
        items: ["Al Jazeera", "Al Arabiya", "Sky News Arabia", "Nat Geo Abu Dhabi", "Discovery", "Al Jazeera Doc", "Spacetoon", "MBC 3", "Cartoon Network AR", "Baraem · Jeem"],
      },
    ],
  },
  ja: {
    flags: ["jp"],
    editionPill: "日本・アジア版",
    coverCta: "チャンネル＆料金 p.2 →",
    topSec: "プラン＆収録チャンネル例",
    kicker: "収録チャンネル例",
    title: "日本・アジア フルパッケージ",
    vodLabel: "VOD 4K/8K",
    vodMore: "80,000本以上",
    footNote: "一例です · <strong>世界20カ国以上に対応</strong>：米国・英国・欧州・韓国・中国… または<strong>ワールドパック</strong>。",
    categories: [
      {
        dot: "dot-sport",
        hiClass: "ch-pill-hi",
        hiCount: 4,
        label: "スポーツ・PPV",
        sub: "野球・サッカー・ラグビー・F1",
        items: ["DAZN Japan", "J SPORTS 1-4", "WOWOW ライブ", "スカパー！サッカー", "ゴルフネットワーク", "GAORA SPORTS", "日テレジータス", "ABEMA スポーツ", "ESPN / NBA TV", "UFC / F1 Live"],
      },
      {
        dot: "dot-cine",
        hiClass: "ch-pill-cine",
        hiCount: 3,
        label: "映画・ドラマ・アニメ",
        sub: "4K / 多言語字幕",
        items: ["WOWOW シネマ", "WOWOW プライム", "スターチャンネル", "日本映画専門ch", "東映チャンネル", "ムービープラス", "AT-X（アニメ）", "アニマックス", "キッズステーション", "Cinema 24/7 4K"],
      },
      {
        dot: "dot-tnt",
        hiClass: "ch-pill-tnt",
        hiCount: 3,
        label: "地上波・BS総合",
        sub: "HD / 4K高画質",
        items: ["NHK 総合・Eテレ", "NHK BS / BS4K", "日本テレビ", "テレビ朝日", "TBS テレビ", "テレビ東京", "フジテレビ", "TOKYO MX", "BSフジ・BS朝日", "MBS・朝日放送"],
      },
      {
        dot: "dot-kids",
        hiClass: "ch-pill-kids",
        hiCount: 3,
        label: "ニュース・ドキュメンタリー",
        sub: "家族全員で安心",
        items: ["NHK World", "日テレNEWS24", "TBS NEWS", "CNN / BBC", "ナショナル ジオグラフィック", "ディスカバリーch", "ヒストリーch", "ディズニーch", "カートゥーン ネットワーク", "NHKEテレ"],
      },
    ],
  },
  ru: {
    flags: ["ru", "kz"],
    editionPill: "Россия · СНГ · Европа",
    coverCta: "Каналы и тарифы стр. 2 →",
    topSec: "Тарифы и примеры каналов",
    kicker: "ПРИМЕРЫ ВКЛЮЧЁННЫХ КАНАЛОВ",
    title: "Пакет Россия, СНГ и Европа",
    vodLabel: "VOD 4K/8K",
    vodMore: "80 000+ фильмов",
    footNote: "Неполный список примеров · <strong>20+ других стран по запросу</strong>: Европа, США, Турция, Азия… или <strong>Пакет Мир</strong>.",
    categories: [
      {
        dot: "dot-sport",
        hiClass: "ch-pill-hi",
        hiCount: 4,
        label: "Спорт Live и PPV",
        sub: "Футбол · Хоккей · F1 · UFC",
        items: ["Матч ТВ", "Матч! Премьер", "Матч! Футбол 1-3", "Setanta Sports 1-2", "Eurosport 1-2", "КХЛ ТВ HD", "Матч! Боец", "Qazsport", "Okko Спорт", "UFC / F1 PPV"],
      },
      {
        dot: "dot-cine",
        hiClass: "ch-pill-cine",
        hiCount: 3,
        label: "Кино и сериалы",
        sub: "Премьеры и 24/7",
        items: ["Кинопремьера HD", "Кинохит", "Киносемья", "Киносвидание", "Amedia Premium", "VIP Premiere", "VIP Megahit", "Дом Кино", "TV1000 Action", "Кино 24/7 4K"],
      },
      {
        dot: "dot-tnt",
        hiClass: "ch-pill-tnt",
        hiCount: 3,
        label: "Федеральные и СНГ",
        sub: "Общие каналы HD/4K",
        items: ["Первый канал", "Россия 1", "НТВ", "ТНТ · СТС", "РЕН ТВ", "Пятый канал", "ТВ-3 · Пятница", "Мир HD", "2+2 · Интер", "Qazaqstan HD"],
      },
      {
        dot: "dot-kids",
        hiClass: "ch-pill-kids",
        hiCount: 3,
        label: "Новости, Док. и Детям",
        sub: "100% семейный",
        items: ["Россия 24", "РБК ТВ", "Euronews", "National Geographic", "Discovery Channel", "Моя Планета", "History", "Карусель", "Мульт", "Disney / Ani"],
      },
    ],
  },
  zh: {
    flags: ["cn", "hk"],
    editionPill: "中国 · 港澳台 · 亚洲版",
    coverCta: "频道与价格 p.2 →",
    topSec: "套餐与频道示例",
    kicker: "包含频道示例",
    title: "中文、港澳台与亚洲精选频道",
    vodLabel: "VOD 4K/8K",
    vodMore: "80,000+ 片源",
    footNote: "仅为部分示例 · <strong>另支持 20+ 国家/地区</strong>：英美、欧洲、日韩、澳洲… 或 <strong>全球全包套餐</strong>。",
    categories: [
      {
        dot: "dot-sport",
        hiClass: "ch-pill-hi",
        hiCount: 4,
        label: "体育直播与 PPV",
        sub: "英超 · 欧冠 · NBA · F1",
        items: ["CCTV-5 体育", "CCTV-5+ 赛事", "爱奇艺体育", "咪咕体育", "Now Sports", "纬来体育", "广东体育", "五星体育", "ESPN / NBA TV", "F1 / UFC 直播"],
      },
      {
        dot: "dot-cine",
        hiClass: "ch-pill-cine",
        hiCount: 3,
        label: "电影与剧集频道",
        sub: "院线大片 24/7",
        items: ["CCTV-6 电影", "CCTV-8 电视剧", "CHC 家庭影院", "HBO Asia", "Now 爆谷台", "卫视电影台", "天映频道", "AMC 电影台", "Fox Movies", "4K 影院 24/7"],
      },
      {
        dot: "dot-tnt",
        hiClass: "ch-pill-tnt",
        hiCount: 3,
        label: "综合与港澳台频道",
        sub: "高清 / 4K 流畅",
        items: ["CCTV-1 综合", "湖南卫视", "浙江卫视", "东方卫视", "江苏卫视", "TVB 翡翠台", "TVB 明珠台", "凤凰中文/资讯", "ViuTV", "中天/民视"],
      },
      {
        dot: "dot-kids",
        hiClass: "ch-pill-kids",
        hiCount: 3,
        label: "新闻、纪录与少儿",
        sub: "100% 家庭安全",
        items: ["CCTV-13 新闻", "CCTV-4 中文国际", "CGTN", "CCTV-9 纪录", "国家地理频道", "探索频道 Discovery", "BBC Earth", "CCTV-14 少儿", "卡通频道", "迪士尼频道"],
      },
    ],
  },
  de: {
    flags: ["de", "at", "ch"],
    editionPill: "Deutschland · Österreich · Schweiz",
    coverCta: "Sender & Preise S. 2 →",
    topSec: "Tarife & Enthaltene Sender",
    kicker: "BEISPIELE ENTHALTENER SENDER",
    title: "DACH-Paket (DE · AT · CH)",
    vodLabel: "VOD 4K/8K",
    vodMore: "80.000+ Titel",
    footNote: "Beispielauswahl · <strong>20+ weitere Länder verfügbar</strong>: UK, USA, Spanien, Italien, Türkei, Maghreb… oder <strong>Welt-Paket</strong>.",
    categories: [
      {
        dot: "dot-sport",
        hiClass: "ch-pill-hi",
        hiCount: 4,
        label: "Live-Sport & PPV",
        sub: "Bundesliga · UCL · F1 · NBA",
        items: ["Sky Sport Bundesliga", "Sky Sport Top Event", "DAZN 1 & 2 DE", "Sky Sport F1", "Eurosport 1 & 2", "Sport1 / Sportdigital", "ORF Sport+", "SRF Sport (CH)", "Magenta Sport", "UFC & Boxing PPV"],
      },
      {
        dot: "dot-cine",
        hiClass: "ch-pill-cine",
        hiCount: 3,
        label: "Kino & Sky Cinema",
        sub: "Blockbuster & 24/7",
        items: ["Sky Cinema Premiere", "Sky Cinema Action", "Sky Cinema Classics", "Sky Atlantic", "Warner TV Film", "13th Street", "SYFY · AXN", "Kinowelt TV", "TNT Film", "Kino 24/7 4K"],
      },
      {
        dot: "dot-tnt",
        hiClass: "ch-pill-tnt",
        hiCount: 3,
        label: "DE, AT & CH Free-TV",
        sub: "Vollprogramme HD & 4K",
        items: ["Das Erste (ARD)", "ZDF HD", "RTL · RTL Zwei", "ProSieben", "SAT.1 · Kabel Eins", "VOX · 3sat", "ARTE", "ORF 1 & 2 (AT)", "ServusTV (AT)", "SRF 1 & 2 (CH)"],
      },
      {
        dot: "dot-kids",
        hiClass: "ch-pill-kids",
        hiCount: 3,
        label: "News, Dokus & Kinder",
        sub: "100 % Familienfreundlich",
        items: ["n-tv · WELT", "Tagesschau24", "ZDFinfo", "National Geographic", "Discovery Channel", "History · Geo TV", "KiKA", "Super RTL", "Disney Channel", "Nickelodeon"],
      },
    ],
  },
  it: {
    flags: ["it", "ch"],
    editionPill: "Italia · Svizzera",
    coverCta: "Canali e prezzi p. 2 →",
    topSec: "Piani e Canali inclusi",
    kicker: "ESEMPI DI CANALI INCLUSI",
    title: "Pacchetto Italia & Svizzera",
    vodLabel: "VOD 4K/8K",
    vodMore: "+80.000 titoli",
    footNote: "Esempi non esaustivi · <strong>+20 altri Paesi disponibili</strong>: UK, USA, Spagna, Francia, Germania… o <strong>Pack Mondo</strong>.",
    categories: [
      {
        dot: "dot-sport",
        hiClass: "ch-pill-hi",
        hiCount: 4,
        label: "Sport Live & PPV",
        sub: "Serie A · UCL · F1 · MotoGP",
        items: ["Sky Sport Uno", "Sky Sport Calcio", "DAZN 1 & 2 IT", "Sky Sport F1", "Sky Sport MotoGP", "Eurosport 1 & 2", "Sky Sport Tennis", "Sportitalia", "RSI Sport", "UFC & Boxing PPV"],
      },
      {
        dot: "dot-cine",
        hiClass: "ch-pill-cine",
        hiCount: 3,
        label: "Cinema & Sky",
        sub: "Anteprime & 24/7",
        items: ["Sky Cinema Uno", "Sky Cinema Action", "Sky Cinema Drama", "Sky Cinema Family", "Sky Atlantic", "Sky Serie", "Iris · Cine34", "Rai Movie", "Warner TV", "Cinema 24/7 4K"],
      },
      {
        dot: "dot-tnt",
        hiClass: "ch-pill-tnt",
        hiCount: 3,
        label: "Generalisti & Svizzera",
        sub: "Canali TV HD & 4K",
        items: ["Rai 1 · 2 · 3", "Canale 5", "Italia 1", "Rete 4", "La7 · TV8", "NOVE", "Sky Uno", "Real Time", "RSI LA 1 (CH)", "RSI LA 2 (CH)"],
      },
      {
        dot: "dot-kids",
        hiClass: "ch-pill-kids",
        hiCount: 3,
        label: "News, Doc & Bambini",
        sub: "100% Per la Famiglia",
        items: ["Sky TG24", "Rai News 24", "TgCom24", "National Geographic", "Discovery Channel", "Focus · History", "Rai Yoyo · Gulp", "Boing · K2", "Cartoon Network", "Disney / Nick"],
      },
    ],
  },
  nl: {
    flags: ["nl", "be"],
    editionPill: "Nederland · België · Benelux",
    coverCta: "Zenders & prijzen p. 2 →",
    topSec: "Pakketten & Zenders",
    kicker: "VOORBEELDEN VAN INBEGREPEN ZENDERS",
    title: "Pakket Nederland & België (Benelux)",
    vodLabel: "VOD 4K/8K",
    vodMore: "80.000+ titels",
    footNote: "Voorbeeldselectie · <strong>20+ andere landen beschikbaar</strong>: UK, USA, Duitsland, Frankrijk, Turkije… of <strong>Wereldpakket</strong>.",
    categories: [
      {
        dot: "dot-sport",
        hiClass: "ch-pill-hi",
        hiCount: 4,
        label: "Live Sport & PPV",
        sub: "Eredivisie · F1 · UCL · Darts",
        items: ["Ziggo Sport 1-6", "ESPN 1-4 NL", "Viaplay Sports", "Eurosport 1 & 2", "DAZN Pro League (BE)", "Play Sports (BE)", "Sporza (BE)", "F1 TV Pro", "NBA & UFC PPV", "Premier League 4K"],
      },
      {
        dot: "dot-cine",
        hiClass: "ch-pill-cine",
        hiCount: 3,
        label: "Film & Series",
        sub: "Bioscoophits & 24/7",
        items: ["Film1 Premiere", "Film1 Action", "Film1 Drama", "Star Channel", "Paramount Network", "Comedy Central", "HBO / Sky Cinema", "RTL Crime", "FilmBox", "Cinema 24/7 4K"],
      },
      {
        dot: "dot-tnt",
        hiClass: "ch-pill-tnt",
        hiCount: 3,
        label: "NL & Vlaamse Zenders",
        sub: "Algemeen HD & 4K",
        items: ["NPO 1 · 2 · 3", "RTL 4 · 5 · 7 · 8", "SBS6 · Veronica", "NET5", "VRT 1 (BE)", "Canvas (BE)", "VTM 1-4 (BE)", "Play4 · Play5 (BE)", "RTBF La Une (BE)", "RTL-TVI (BE)"],
      },
      {
        dot: "dot-kids",
        hiClass: "ch-pill-kids",
        hiCount: 3,
        label: "Nieuws, Docu & Kids",
        sub: "100% Gezinsvriendelijk",
        items: ["NOS Journaal", "RTL Z · NPO Politiek", "National Geographic", "Discovery Channel", "History", "TLC · Animal Planet", "Ketnet (BE)", "Nickelodeon", "Disney Channel", "Cartoon Network"],
      },
    ],
  },
  pl: {
    flags: ["pl"],
    editionPill: "Polska · Europa",
    coverCta: "Kanały i ceny str. 2 →",
    topSec: "Pakiety i Przykładowe Kanały",
    kicker: "PRZYKŁADY DOSTĘPNYCH KANAŁÓW",
    title: "Pakiet Polska & Europa",
    vodLabel: "VOD 4K/8K",
    vodMore: "80 000+ tytułów",
    footNote: "Przykładowa lista · <strong>20+ innych krajów na życzenie</strong>: UK, USA, Niemcy, Hiszpania, Włochy… lub <strong>Pakiet Świat</strong>.",
    categories: [
      {
        dot: "dot-sport",
        hiClass: "ch-pill-hi",
        hiCount: 4,
        label: "Sport na żywo i PPV",
        sub: "Ekstraklasa · UCL · F1 · UFC",
        items: ["Canal+ Sport 1-5", "Eleven Sports 1-4", "Polsat Sport 1-3", "Eurosport 1 & 2", "TVP Sport", "Canal+ Extra (UCL)", "Polsat Sport Fight", "Motowizja", "Extreme Sports", "KSW / UFC PPV"],
      },
      {
        dot: "dot-cine",
        hiClass: "ch-pill-cine",
        hiCount: 3,
        label: "Kino i Seriale",
        sub: "Premiery i 24/7",
        items: ["Canal+ Film", "Canal+ Premium", "HBO 1-3", "Cinemax 1 & 2", "FilmBox Premium", "AXN · FOX", "Warner TV", "Kino Polska", "Paramount Network", "Kino 24/7 4K"],
      },
      {
        dot: "dot-tnt",
        hiClass: "ch-pill-tnt",
        hiCount: 3,
        label: "Kanały Ogólne PL",
        sub: "Polska TV HD & 4K",
        items: ["TVP 1 & 2", "Polsat", "TVN · TVN7", "TV4 · TV6", "Puls · Puls 2", "TTV", "TVP Seriale", "Super Polsat", "Polsat 2", "Zoom TV"],
      },
      {
        dot: "dot-kids",
        hiClass: "ch-pill-kids",
        hiCount: 3,
        label: "News, Dokument i Dzieci",
        sub: "100% Rodzinny",
        items: ["TVN24", "Polsat News", "TVP Info", "National Geographic", "Discovery Channel", "Planete+", "History", "TVP ABC", "Disney Channel", "Cartoon Network"],
      },
    ],
  },
  tr: {
    flags: ["tr"],
    editionPill: "Türkiye · Avrupa · Dünya",
    coverCta: "Kanallar ve fiyatlar s. 2 →",
    topSec: "Paketler ve Dahil Kanallar",
    kicker: "DAHİL KANALLARDAN ÖRNEKLER",
    title: "Türkiye & Avrupa Paketi",
    vodLabel: "VOD 4K/8K",
    vodMore: "80.000+ içerik",
    footNote: "Örnek listedir · <strong>20+ ülke daha mevcut</strong>: İngiltere, ABD, Almanya, Fransa, İtalya… veya <strong>Dünya Paketi</strong>.",
    categories: [
      {
        dot: "dot-sport",
        hiClass: "ch-pill-hi",
        hiCount: 4,
        label: "Canlı Spor & PPV",
        sub: "Süper Lig · UCL · F1 · NBA",
        items: ["beIN Sports 1-5 TR", "beIN Sports 4K", "Exxen Spor", "S Sport 1 & 2", "Tabii Spor", "TRT Spor & Yıldız", "Tivibu Spor", "A Spor", "Eurosport 1 & 2", "UFC / NBA PPV"],
      },
      {
        dot: "dot-cine",
        hiClass: "ch-pill-cine",
        hiCount: 3,
        label: "Sinema & Dizi",
        sub: "Yeni Filmler & 24/7",
        items: ["beIN Movies Premiere", "beIN Movies Stars", "beIN Series", "SinemaTV", "FX · FOX Crime", "Dizi Smart", "Filbox Sinema", "MUBI / Box Office", "Warner TV", "Sinema 24/7 4K"],
      },
      {
        dot: "dot-tnt",
        hiClass: "ch-pill-tnt",
        hiCount: 3,
        label: "Ulusal Kanallar TR",
        sub: "Genel Yayın HD & 4K",
        items: ["TRT 1", "ATV", "Show TV", "Star TV", "Kanal D", "NOW / FOX TR", "TV8 · TV8.5", "Kanal 7", "Beyaz TV", "Teve2"],
      },
      {
        dot: "dot-kids",
        hiClass: "ch-pill-kids",
        hiCount: 3,
        label: "Haber, Belgesel & Çocuk",
        sub: "%100 Aile Dostu",
        items: ["CNN Türk · NTV", "HaberTürk · A Haber", "TRT Haber", "National Geographic", "Discovery Channel", "TRT Belgesel", "History", "TRT Çocuk", "Disney / Cartoon", "Minika GO"],
      },
    ],
  },
};

function resolveEffectivePackPrice(months) {
  const base = PORTAL_MULTI_PACKS.find((pk) => pk.months === months);
  if (!base) return { priceCents: 0, compareAtCents: 0, discountPct: 0 };
  const promo = YEAR_END_SOFT_PRICES[base.code];
  if (promo && promo.discountPct > 0) {
    return promo;
  }
  return { priceCents: base.priceCents, compareAtCents: base.compareAtCents, discountPct: 0 };
}

// Indicative FX rates aligned with src/lib/local-currency.ts
const INDICATIVE_FX_BY_LANG = {
  en: { code: "USD", symbol: "$", rate: 1.09, decimals: 2, prefix: true, sep: "," },
  es: { code: "USD", symbol: "$", rate: 1.09, decimals: 2, prefix: true, sep: "," },
  pt: { code: "BRL", symbol: "R$", rate: 6.1, decimals: 0, prefix: true, sep: "." },
  ar: { code: "USD", symbol: "$", rate: 1.09, decimals: 2, prefix: true, sep: "," },
  zh: { code: "CNY", symbol: "¥", rate: 7.85, decimals: 0, prefix: true, sep: "," },
  ja: { code: "JPY", symbol: "¥", rate: 165, decimals: 0, prefix: true, sep: "," },
  ru: { code: "RUB", symbol: "₽", rate: 105, decimals: 0, prefix: false, sep: " " },
  pl: { code: "PLN", symbol: "zł", rate: 4.28, decimals: 0, prefix: false, sep: " " },
  tr: { code: "TRY", symbol: "₺", rate: 37.5, decimals: 0, prefix: false, sep: "." },
};

function fmtLocalRaw(eurCents, lang) {
  const fx = INDICATIVE_FX_BY_LANG[lang];
  if (!fx) return fmtPrice(eurCents, lang);
  const val = (eurCents / 100) * fx.rate;
  const formatted =
    fx.decimals === 0
      ? Math.round(val).toString().replace(/\B(?=(\d{3})+(?!\d))/g, fx.sep || ",")
      : val.toFixed(fx.decimals);
  return fx.prefix ? `${fx.symbol}${formatted}` : `${formatted} ${fx.symbol}`;
}

function fmtIndicativeFx(eurCents, lang) {
  const fx = INDICATIVE_FX_BY_LANG[lang];
  if (!fx) return "";
  return fx.prefix
    ? `≈ ${fmtLocalRaw(eurCents, lang)} ${fx.code}`
    : `≈ ${fmtLocalRaw(eurCents, lang)} (${fx.code})`;
}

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
  pl: "Katalog",
  tr: "Katalog",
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

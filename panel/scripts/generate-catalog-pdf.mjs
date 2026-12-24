import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import {
  VIP_BOUQUETS,
  VIP_PLANS,
  STREAMING_PLATFORMS,
  ADULT_ADDON_CENTS,
  computeVipPricing,
  formatEurFromCents,
} from "../src/lib/vip-catalog.ts";
import { UNIVERSE_CARDS, VIP_MARKETING } from "../src/lib/vip-marketing.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PANEL_DIR = path.resolve(__dirname, "..");
const PUBLIC_DIR = path.join(PANEL_DIR, "public");
const OUTPUT_DIR = path.resolve(PANEL_DIR, "..", "livraison", "catalogues");

const ALL_LANGS = ["fr", "en", "es", "pt", "ar", "ja"];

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
  const data = fs.readFileSync(fullPath).toString("base64");
  return `data:${mime};base64,${data}`;
}

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fmtPrice(cents, lang) {
  if (lang === "en") {
    return `€${(cents / 100).toFixed(2)}`;
  }
  if (lang === "ja") {
    return `${(cents / 100).toFixed(2)} €`;
  }
  return formatEurFromCents(cents);
}

function fmtMonthly(cents, months, lang) {
  const perMonth = (cents / (months * 100)).toFixed(2);
  if (lang === "en") return `€${perMonth}/mo`;
  if (lang === "es") return `${perMonth.replace(".", ",")} €/mes`;
  if (lang === "pt") return `${perMonth.replace(".", ",")} €/mês`;
  if (lang === "ar") return `${perMonth.replace(".", ",")} € / شهر`;
  if (lang === "ja") return `月額 ${perMonth} €`;
  return `${perMonth.replace(".", ",")} €/mois`;
}

const REGION_ACCENT = {
  europe: "#40baff",
  americas: "#7dede5",
  mena: "#fbbf24",
  africa_asia: "#a78bfa",
  world: "#f59e0b",
};

const ORDERED_IDS = [
  "france",
  "uk",
  "spain",
  "portugal",
  "italy",
  "germany",
  "benelux",
  "nordic",
  "eastern_europe",
  "turkey",
  "canada",
  "usa",
  "latam",
  "brazil",
  "maghreb",
  "middle_east",
  "africa",
  "south_asia",
  "asia",
  "oceania",
  "world_full",
];

const ORDERED_BOUQUETS = ORDERED_IDS.map((id) =>
  VIP_BOUQUETS.find((b) => b.id === id)
).filter(Boolean);

const BOUQUET_PAGES = [];
for (let i = 0; i < ORDERED_BOUQUETS.length; i += 3) {
  BOUQUET_PAGES.push(ORDERED_BOUQUETS.slice(i, i + 3));
}

const TOTAL_PAGES = 3 + BOUQUET_PAGES.length + 1; // 11 pages

const I18N = {
  fr: {
    dir: "ltr",
    docTitle: "Catalogue Offres & Bouquets ApazPlayer VIP (FR)",
    editionBadge: "CATALOGUE OFFICIEL · ÉDITION FRANÇAISE",
    editionShort: "Catalogue Officiel FR",
    footerRight: "Sans engagement · Sans renouvellement automatique · Support 7j/7",
    coverKicker: "COLLECTION VIP · 21 BOUQUETS MONDE & VOD 4K/8K",
    coverTitleLine1: "Offres & Bouquets",
    coverTitleLine2: "ApazPlayer VIP",
    coverSub:
      "Tout le divertissement mondial réuni dans une seule interface : chaînes TV en direct 4K/8K, grands événements sportifs PPV, blockbusters cinéma et plateformes VOD mises à jour chaque jour.",
    coverChips: [
      "21 Bouquets Pays & Monde",
      "Formules 1, 3, 6 ou 12 mois",
      "Dès 7,50 € / mois",
      "100 % Sans engagement",
    ],
    compatLabel: "COMPATIBILITÉ UNIVERSELLE",
    compatVal:
      "Smart TV Samsung & LG · Android TV & Fire Stick · PS5 · Windows · macOS · Apple TV · Mobile",
    memberAccessLabel: "ACCÈS MEMBRE & SUPPORT",
    page2Header: "Univers & Plateformes VOD",
    page2Kicker: "L'EXPÉRIENCE APAZPLAYER",
    vodSectionTitle: "Catalogues VOD 4K / 8K & Plateformes inclus",
    vodSectionNote: "+80 000 films & séries · Mises à jour quotidiennes",
    platBadgeOverride: {},
    savOldLbl: "Abonnements séparés",
    savOldPrice: "100+ €",
    savPerMonth: " / mois",
    savOldNote: "Sport + Cinéma + Plateformes VOD",
    savNewLbl: "Bouquet Pays VIP",
    savNewPrice: "7,50 €",
    savNewNote: "89,99 €/an · Pack Monde : 10,83 €/mois",
    page3Header: "Nos Formules & Tarifs",
    page3Kicker: "TARIFS TRANSPARENTS · PAIEMENT UNIQUE",
    page3Title: "Formules Bouquet Pays (1 à 12 mois)",
    page3Sub:
      "Choisissez votre bouquet pays parmi nos 20 destinations, ou optez pour le Pack International Full (Monde Entier).",
    monthlyPrefix: "soit",
    oneTimeSuffix: "· paiement unique",
    tableTitle: "Tableau récapitulatif : Bouquet Pays vs Pack International Full",
    tableNote: "Pack Monde = 211 packages Live + 262 catégories VOD",
    thDuration: "Durée de l'abonnement",
    thCountry: "Bouquet Pays (au choix)",
    thWorld: "Pack International Full (Monde)",
    thAdult: "Option Adulte (+18)",
    recommendedPill: "Recommandé",
    pinLockable: "Verrouillable PIN",
    adultBadge: "OPTION FACULTATIVE · +18",
    adultTitle: "Contenu 100 % Familial par défaut",
    adultDesc:
      "Tous nos bouquets sont livrés <strong>sans aucun contenu adulte par défaut</strong>. Si vous souhaitez ajouter la catégorie Adulte (+18), elle est disponible en option (+3,99 € / 1 mois · +7,99 € / 3 mois · +11,99 € / 6 mois · +19,99 € / 1 an) et peut être verrouillée par <strong>code PIN parental</strong> directement dans ApazPlayer.",
    guarantees: [
      { t: "Zéro prélèvement auto", s: "Paiement unique sans reconduction tacite" },
      { t: "Activation sous 24h", s: "Configuré sur mesure sur votre adresse MAC" },
      { t: "Anti-Freeze 99,9 %", s: "Serveurs haute stabilité Full HD, 4K & 8K" },
      { t: "Support 7j/7", s: "Changement de bouquet offert sur 1 An" },
    ],
    regions: {
      europe: "Europe",
      americas: "Amériques",
      mena: "Maghreb & Moyen-Orient",
      africa_asia: "Afrique, Asie & Océanie",
      world: "Monde Entier",
    },
    bqShortHeaders: [
      "Bouquets · Europe (1/4)",
      "Bouquets · Europe (2/4)",
      "Bouquets · Europe (3/4)",
      "Bouquets · Europe & Amériques",
      "Bouquets · Amériques & Maghreb",
      "Bouquets · Moyen-Orient, Afrique & Asie",
      "Bouquets · Asie, Océanie & Monde",
    ],
    bqLastSubtitle: "Asie, Océanie & Pack International Full (Monde Entier)",
    bqBannerKicker: "CATALOGUE COMPLET · PAGE",
    bqBannerNote:
      "Tous les bouquets incluent les plateformes VOD 4K/8K (Netflix, Disney+, Prime, Apple TV+, HBO…)",
    worldCode: "MONDE",
    liveMetric: "Packages Live",
    vodMetric: "Catégories VOD",
    vodSelectionsLbl: "VOD & Sélections :",
    priceLineCountry: "14,99 €/1m · 34,99 €/3m · 54,99 €/6m · 89,99 €/1an",
    priceLineWorld: "19,99 €/1m · 44,99 €/3m · 69,99 €/6m · 129,99 €/1an",
    page11Header: "Installation, Avis & FAQ",
    compatKicker: "COMPATIBILITÉ",
    compatTitle: "Compatible avec tous vos écrans",
    devices: [
      { name: "Smart TV Samsung", sub: "Tizen OS" },
      { name: "Smart TV LG", sub: "webOS" },
      { name: "Android TV / Google TV", sub: "Box & Fire Stick" },
      { name: "PlayStation 5", sub: "Application dédiée" },
      { name: "Windows & macOS", sub: "PC & Mac" },
      { name: "Apple TV & Mobile", sub: "iOS & Android" },
    ],
    quickStartKicker: "DÉMARRAGE RAPIDE",
    quickStartTitle: "Mise en place en 3 étapes",
    steps: [
      {
        t: "Relevez votre adresse MAC",
        d: "Ouvrez ApazPlayer sur votre écran : votre adresse MAC (ex: AA:BB:CC:DD:EE:FF) s'affiche automatiquement.",
      },
      {
        t: "Choisissez votre bouquet & durée",
        d: "Sélectionnez votre pays (ou Pack Monde) et votre formule (1, 3, 6 ou 12 mois) via votre Espace Membre ou notre support.",
      },
      {
        t: "Activation dans la journée",
        d: "Dès réception de notre e-mail de confirmation, redémarrez ApazPlayer : toutes vos chaînes et VOD se chargent automatiquement.",
      },
    ],
    faqNote: "Débit conseillé : 10 Mbps (Full HD) · 20 Mbps (4K/8K)",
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
      {
        q: "Comment fonctionne l'option Adulte (+18) ?",
        a: "Par défaut, tous les bouquets sont 100 % familiaux. L'option Adulte (+18) est facultative (+3,99 € à +19,99 € selon la durée) et verrouillable par code PIN parental dans ApazPlayer.",
      },
      {
        q: "Comment commander et activer mon abonnement ?",
        a: "Rendez-vous dans votre Espace Membre (panel.apazplayer.com/vip) ou contactez notre support 7j/7 avec votre adresse MAC et le bouquet souhaité. L'activation est effectuée dans la journée.",
      },
    ],
    ctaTitle: "Prêt à activer votre bouquet ApazPlayer VIP ?",
    ctaSub:
      "Contactez notre équipe 7j/7 ou connectez-vous à votre Espace Membre avec votre code personnel.",
  },

  en: {
    dir: "ltr",
    docTitle: "ApazPlayer VIP Official Offers & Bouquets Catalog (EN)",
    editionBadge: "OFFICIAL CATALOG · ENGLISH EDITION",
    editionShort: "Official Catalog EN",
    footerRight: "No commitment · No auto-renewal · 7/7 Support",
    coverKicker: "VIP COLLECTION · 21 WORLDWIDE BOUQUETS & 4K/8K VOD",
    coverTitleLine1: "Offers & Bouquets",
    coverTitleLine2: "ApazPlayer VIP",
    coverSub:
      "All worldwide entertainment united in one seamless interface: 4K/8K live TV channels, major PPV sports events, cinema blockbusters, and streaming VOD libraries updated daily.",
    coverChips: [
      "21 Country & World Bouquets",
      "1, 3, 6 or 12-Month Plans",
      "From €7.50 / month",
      "100% No Commitment",
    ],
    compatLabel: "UNIVERSAL COMPATIBILITY",
    compatVal:
      "Samsung & LG Smart TV · Android TV & Fire Stick · PS5 · Windows · macOS · Apple TV · Mobile",
    memberAccessLabel: "MEMBER AREA & SUPPORT",
    page2Header: "Universes & VOD Platforms",
    page2Kicker: "THE APAZPLAYER EXPERIENCE",
    vodSectionTitle: "Included 4K / 8K VOD Catalogs & Platforms",
    vodSectionNote: "80,000+ movies & series · Updated daily",
    platBadgeOverride: {
      "Films & Séries": "Movies & Series",
      "Docs & Séries": "Docs & Series",
      "Anime VOST/VF": "Subbed & Dubbed Anime",
    },
    savOldLbl: "Separate subscriptions",
    savOldPrice: "€100+",
    savPerMonth: " / mo",
    savOldNote: "Sports + Cinema + VOD Platforms",
    savNewLbl: "VIP Country Bouquet",
    savNewPrice: "€7.50",
    savNewNote: "€89.99/yr · World Pack: €10.83/mo",
    page3Header: "Plans & Pricing",
    page3Kicker: "TRANSPARENT PRICING · ONE-TIME PAYMENT",
    page3Title: "Country Bouquet Plans (1 to 12 Months)",
    page3Sub:
      "Pick your country bouquet from 20 destinations, or choose the International Full Pack (Worldwide Access).",
    monthlyPrefix: "only",
    oneTimeSuffix: "· one-time payment",
    tableTitle: "Summary Table: Country Bouquet vs International Full Pack",
    tableNote: "World Pack = 211 Live packages + 262 VOD categories",
    thDuration: "Subscription Duration",
    thCountry: "Country Bouquet (Your Choice)",
    thWorld: "International Full Pack (World)",
    thAdult: "Adult Add-on (18+)",
    recommendedPill: "Best Value",
    pinLockable: "PIN Lockable",
    adultBadge: "OPTIONAL ADD-ON · 18+",
    adultTitle: "100% Family-Safe by Default",
    adultDesc:
      "All bouquets are delivered <strong>with zero adult content by default</strong>. If you wish to add the Adult (18+) category, it is available as an optional add-on (+€3.99 / 1m · +€7.99 / 3m · +€11.99 / 6m · +€19.99 / 1y) and can be locked with a <strong>parental PIN code</strong> inside ApazPlayer.",
    guarantees: [
      { t: "Zero Auto-Renewal", s: "One-time payment with no recurring billing" },
      { t: "Same-Day Activation", s: "Custom-configured on your MAC address" },
      { t: "99.9% Anti-Freeze", s: "High-stability Full HD, 4K & 8K servers" },
      { t: "7/7 Support", s: "Free bouquet switch included on 1-Year plan" },
    ],
    regions: {
      europe: "Europe",
      americas: "Americas",
      mena: "Maghreb & Middle East",
      africa_asia: "Africa, Asia & Oceania",
      world: "Worldwide",
    },
    bqShortHeaders: [
      "Bouquets · Europe (1/4)",
      "Bouquets · Europe (2/4)",
      "Bouquets · Europe (3/4)",
      "Bouquets · Europe & Americas",
      "Bouquets · Americas & Maghreb",
      "Bouquets · Middle East, Africa & Asia",
      "Bouquets · Asia, Oceania & World",
    ],
    bqLastSubtitle: "Asia, Oceania & International Full Pack (Worldwide)",
    bqBannerKicker: "COMPLETE CATALOG · PAGE",
    bqBannerNote:
      "Every bouquet includes 4K/8K VOD platforms (Netflix, Disney+, Prime, Apple TV+, HBO…)",
    worldCode: "WORLD",
    liveMetric: "Live Packages",
    vodMetric: "VOD Categories",
    vodSelectionsLbl: "VOD Highlights:",
    priceLineCountry: "€14.99/1m · €34.99/3m · €54.99/6m · €89.99/1y",
    priceLineWorld: "€19.99/1m · €44.99/3m · €69.99/6m · €129.99/1y",
    page11Header: "Setup, Reviews & FAQ",
    compatKicker: "COMPATIBILITY",
    compatTitle: "Works on every screen in your home",
    devices: [
      { name: "Samsung Smart TV", sub: "Tizen OS" },
      { name: "LG Smart TV", sub: "webOS" },
      { name: "Android TV / Google TV", sub: "Box & Fire Stick" },
      { name: "PlayStation 5", sub: "Dedicated App" },
      { name: "Windows & macOS", sub: "PC & Mac" },
      { name: "Apple TV & Mobile", sub: "iOS & Android" },
    ],
    quickStartKicker: "QUICK START",
    quickStartTitle: "3-Step Easy Setup",
    steps: [
      {
        t: "Find your MAC address",
        d: "Open ApazPlayer on your screen: your MAC address (e.g. AA:BB:CC:DD:EE:FF) is displayed automatically.",
      },
      {
        t: "Choose your bouquet & plan",
        d: "Pick your country bouquet (or World Pack) and duration (1, 3, 6 or 12 months) in your Member Area or via support.",
      },
      {
        t: "Same-day activation",
        d: "Once you receive our confirmation email, restart ApazPlayer: all your channels and VOD load automatically.",
      },
    ],
    faqNote: "Recommended speed: 10 Mbps (Full HD) · 20 Mbps (4K/8K)",
    faqs: [
      {
        q: "Can I start with 1 month before committing to 1 year?",
        a: "Yes! All plans are 100% commitment-free with no auto-renewal. Start with 1 month (€14.99) or 3 months (€34.99), and upgrade to 6 or 12 months whenever you like.",
      },
      {
        q: "Is there any automatic renewal after 6 months or 1 year?",
        a: "Never. You make a single one-time payment (€54.99 for 6 months or €89.99 for 1 year) with zero hidden recurring charges.",
      },
      {
        q: "What internet speed do I need for 4K streaming?",
        a: "A standard broadband or 4G/5G connection (20 Mbps for 4K/8K, 10 Mbps for Full HD) is plenty thanks to our Anti-Freeze servers.",
      },
      {
        q: "Can I switch my country bouquet later?",
        a: "Yes! With the 1-Year subscription, switching or adjusting your bouquet is completely free anytime via our 7/7 support.",
      },
      {
        q: "How does the Adult (18+) option work?",
        a: "By default, every bouquet is 100% family-safe. The Adult (18+) add-on is optional (+€3.99 to +€19.99 depending on duration) and can be locked with a parental PIN inside ApazPlayer.",
      },
      {
        q: "How do I order and activate my subscription?",
        a: "Sign in to your Member Area (panel.apazplayer.com/vip) or contact our 7/7 support with your MAC address and chosen bouquet. Activation is completed the same day.",
      },
    ],
    ctaTitle: "Ready to activate your ApazPlayer VIP bouquet?",
    ctaSub:
      "Contact our 7/7 team or sign in to your Member Area using your personal member code.",
  },

  es: {
    dir: "ltr",
    docTitle: "Catálogo Oficial de Ofertas y Paquetes ApazPlayer VIP (ES)",
    editionBadge: "CATÁLOGO OFICIAL · EDICIÓN EN ESPAÑOL",
    editionShort: "Catálogo Oficial ES",
    footerRight: "Sin compromiso · Sin renovación automática · Soporte 7/7",
    coverKicker: "COLECCIÓN VIP · 21 PAQUETES MUNDIALES Y VOD 4K/8K",
    coverTitleLine1: "Ofertas y Paquetes",
    coverTitleLine2: "ApazPlayer VIP",
    coverSub:
      "Todo el entretenimiento mundial reunido en una sola interfaz: canales TV en vivo 4K/8K, grandes eventos deportivos PPV, estrenos de cine y plataformas VOD actualizadas cada día.",
    coverChips: [
      "21 Paquetes País y Mundo",
      "Planes de 1, 3, 6 o 12 meses",
      "Desde 7,50 € / mes",
      "100 % Sin compromiso",
    ],
    compatLabel: "COMPATIBILIDAD UNIVERSAL",
    compatVal:
      "Smart TV Samsung y LG · Android TV y Fire Stick · PS5 · Windows · macOS · Apple TV · Móvil",
    memberAccessLabel: "ÁREA DE MIEMBROS Y SOPORTE",
    page2Header: "Universos y Plataformas VOD",
    page2Kicker: "LA EXPERIENCIA APAZPLAYER",
    vodSectionTitle: "Catálogos VOD 4K / 8K y Plataformas incluidos",
    vodSectionNote: "+80.000 películas y series · Actualizado cada día",
    platBadgeOverride: {
      "Films & Séries": "Cine y Series",
      "Docs & Séries": "Docs y Series",
      "Anime VOST/VF": "Anime Sub/Doblado",
    },
    savOldLbl: "Suscripciones separadas",
    savOldPrice: "100+ €",
    savPerMonth: " / mes",
    savOldNote: "Deporte + Cine + Plataformas VOD",
    savNewLbl: "Paquete País VIP",
    savNewPrice: "7,50 €",
    savNewNote: "89,99 €/año · Pack Mundo: 10,83 €/mes",
    page3Header: "Planes y Tarifas",
    page3Kicker: "PRECIOS TRANSPARENTES · PAGO ÚNICO",
    page3Title: "Planes Paquete País (1 a 12 meses)",
    page3Sub:
      "Elige tu paquete de país entre 20 destinos, o selecciona el Pack Internacional Full (Todo el Mundo).",
    monthlyPrefix: "solo",
    oneTimeSuffix: "· pago único",
    tableTitle: "Tabla comparativa: Paquete País vs Pack Internacional Full",
    tableNote: "Pack Mundo = 211 paquetes Live + 262 categorías VOD",
    thDuration: "Duración del plan",
    thCountry: "Paquete País (a elegir)",
    thWorld: "Pack Internacional Full (Mundo)",
    thAdult: "Opción Adultos (+18)",
    recommendedPill: "Mejor oferta",
    pinLockable: "Bloqueable PIN",
    adultBadge: "OPCIÓN FACULTATIVA · +18",
    adultTitle: "Contenido 100 % Familiar por defecto",
    adultDesc:
      "Todos nuestros paquetes se entregan <strong>sin contenido para adultos por defecto</strong>. Si deseas añadir la categoría Adultos (+18), está disponible como opción (+3,99 € / 1m · +7,99 € / 3m · +11,99 € / 6m · +19,99 € / 1 año) y se puede proteger con <strong>código PIN parental</strong> en ApazPlayer.",
    guarantees: [
      { t: "Cero renovación auto", s: "Pago único sin cargos recurrentes" },
      { t: "Activación en el día", s: "Configurado a medida en tu dirección MAC" },
      { t: "Anti-Freeze 99,9 %", s: "Servidores de alta estabilidad FHD, 4K y 8K" },
      { t: "Soporte 7/7", s: "Cambio de paquete gratis en el plan de 1 Año" },
    ],
    regions: {
      europe: "Europa",
      americas: "Américas",
      mena: "Magreb y Oriente Medio",
      africa_asia: "África, Asia y Oceanía",
      world: "Todo el Mundo",
    },
    bqShortHeaders: [
      "Paquetes · Europa (1/4)",
      "Paquetes · Europa (2/4)",
      "Paquetes · Europa (3/4)",
      "Paquetes · Europa y Américas",
      "Paquetes · Américas y Magreb",
      "Paquetes · Oriente Medio, África y Asia",
      "Paquetes · Asia, Oceanía y Mundo",
    ],
    bqLastSubtitle: "Asia, Oceanía y Pack Internacional Full (Todo el Mundo)",
    bqBannerKicker: "CATÁLOGO COMPLETO · PÁGINA",
    bqBannerNote:
      "Todos los paquetes incluyen plataformas VOD 4K/8K (Netflix, Disney+, Prime, Apple TV+, HBO…)",
    worldCode: "MUNDO",
    liveMetric: "Paquetes Live",
    vodMetric: "Categorías VOD",
    vodSelectionsLbl: "VOD Destacado:",
    priceLineCountry: "14,99 €/1m · 34,99 €/3m · 54,99 €/6m · 89,99 €/1a",
    priceLineWorld: "19,99 €/1m · 44,99 €/3m · 69,99 €/6m · 129,99 €/1a",
    page11Header: "Instalación, Opiniones y FAQ",
    compatKicker: "COMPATIBILIDAD",
    compatTitle: "Compatible con todas tus pantallas",
    devices: [
      { name: "Smart TV Samsung", sub: "Tizen OS" },
      { name: "Smart TV LG", sub: "webOS" },
      { name: "Android TV / Google TV", sub: "Box y Fire Stick" },
      { name: "PlayStation 5", sub: "App dedicada" },
      { name: "Windows y macOS", sub: "PC y Mac" },
      { name: "Apple TV y Móvil", sub: "iOS y Android" },
    ],
    quickStartKicker: "INICIO RÁPIDO",
    quickStartTitle: "Configuración en 3 pasos",
    steps: [
      {
        t: "Consulta tu dirección MAC",
        d: "Abre ApazPlayer en tu pantalla: tu dirección MAC (ej: AA:BB:CC:DD:EE:FF) aparece automáticamente.",
      },
      {
        t: "Elige tu paquete y duración",
        d: "Selecciona tu país (o Pack Mundo) y tu plan (1, 3, 6 o 12 meses) en tu Área de Miembros o con soporte.",
      },
      {
        t: "Activación en el mismo día",
        d: "Al recibir nuestro correo de confirmación, reinicia ApazPlayer: todos tus canales y VOD se cargarán solos.",
      },
    ],
    faqNote: "Velocidad recomendada: 10 Mbps (Full HD) · 20 Mbps (4K/8K)",
    faqs: [
      {
        q: "¿Puedo empezar con 1 mes antes de contratar 1 año?",
        a: "Sí, todos los planes son 100 % sin compromiso ni renovación automática. Puedes empezar con 1 mes (14,99 €) o 3 meses (34,99 €) y ampliar después.",
      },
      {
        q: "¿Hay renovación automática después de 6 meses o 1 año?",
        a: "Nunca. Realizas un único pago (54,99 € por 6 meses o 89,99 € por 1 año), sin cargos ocultos ni cobros recurrentes.",
      },
      {
        q: "¿Qué velocidad de internet necesito para 4K?",
        a: "Con 20 Mbps para 4K/8K (o 10 Mbps para Full HD) funciona perfecto gracias a nuestros servidores Anti-Freeze.",
      },
      {
        q: "¿Puedo cambiar de paquete de país más adelante?",
        a: "Sí, en el plan de 1 Año el cambio o ajuste de paquete está incluido gratis mediante nuestro soporte 7/7.",
      },
      {
        q: "¿Cómo funciona la opción Adultos (+18)?",
        a: "Por defecto todos los paquetes son 100 % familiares. La opción Adultos (+18) es facultativa (+3,99 € a +19,99 € según duración) y protegible con PIN parental.",
      },
      {
        q: "¿Cómo puedo contratar y activar mi plan?",
        a: "Accede a tu Área de Miembros (panel.apazplayer.com/vip) o escribe a nuestro soporte 7/7 indicando tu MAC y paquete deseado. Activamos en el mismo día.",
      },
    ],
    ctaTitle: "¿Listo para activar tu paquete ApazPlayer VIP?",
    ctaSub:
      "Contacta con nuestro equipo 7/7 o entra en tu Área de Miembros con tu código personal.",
  },

  pt: {
    dir: "ltr",
    docTitle: "Catálogo Oficial de Ofertas e Pacotes ApazPlayer VIP (PT)",
    editionBadge: "CATÁLOGO OFICIAL · EDIÇÃO EM PORTUGUÊS",
    editionShort: "Catálogo Oficial PT",
    footerRight: "Sem compromisso · Sem renovação automática · Suporte 7/7",
    coverKicker: "COLEÇÃO VIP · 21 PACOTES MUNDIAIS E VOD 4K/8K",
    coverTitleLine1: "Ofertas e Pacotes",
    coverTitleLine2: "ApazPlayer VIP",
    coverSub:
      "Todo o entretenimento mundial reunido numa única interface: canais TV ao vivo 4K/8K, grandes eventos desportivos PPV, estreias de cinema e plataformas VOD atualizadas diariamente.",
    coverChips: [
      "21 Pacotes País e Mundo",
      "Planos de 1, 3, 6 ou 12 meses",
      "A partir de 7,50 € / mês",
      "100% Sem compromisso",
    ],
    compatLabel: "COMPATIBILIDADE UNIVERSAL",
    compatVal:
      "Smart TV Samsung e LG · Android TV e Fire Stick · PS5 · Windows · macOS · Apple TV · Telemóvel",
    memberAccessLabel: "ÁREA DE MEMBROS E SUPORTE",
    page2Header: "Universos e Plataformas VOD",
    page2Kicker: "A EXPERIÊNCIA APAZPLAYER",
    vodSectionTitle: "Catálogos VOD 4K / 8K e Plataformas incluídos",
    vodSectionNote: "+80.000 filmes e séries · Atualizado todos os dias",
    platBadgeOverride: {
      "Films & Séries": "Filmes e Séries",
      "Docs & Séries": "Docs e Séries",
      "Anime VOST/VF": "Anime Leg/Dub",
    },
    savOldLbl: "Assinaturas separadas",
    savOldPrice: "100+ €",
    savPerMonth: " / mês",
    savOldNote: "Esporte + Cinema + Plataformas VOD",
    savNewLbl: "Pacote País VIP",
    savNewPrice: "7,50 €",
    savNewNote: "89,99 €/ano · Pack Mundo: 10,83 €/mês",
    page3Header: "Planos e Preços",
    page3Kicker: "PREÇOS TRANSPARENTES · PAGAMENTO ÚNICO",
    page3Title: "Planos Pacote País (1 a 12 meses)",
    page3Sub:
      "Escolha o pacote do seu país entre 20 destinos, ou opte pelo Pack Internacional Full (Mundo Inteiro).",
    monthlyPrefix: "apenas",
    oneTimeSuffix: "· pagamento único",
    tableTitle: "Tabela comparativa: Pacote País vs Pack Internacional Full",
    tableNote: "Pack Mundo = 211 pacotes Live + 262 categorias VOD",
    thDuration: "Duração do plano",
    thCountry: "Pacote País (à escolha)",
    thWorld: "Pack Internacional Full (Mundo)",
    thAdult: "Opção Adulto (+18)",
    recommendedPill: "Melhor oferta",
    pinLockable: "Bloqueio PIN",
    adultBadge: "OPÇÃO FACULTATIVA · +18",
    adultTitle: "Conteúdo 100% Familiar por padrão",
    adultDesc:
      "Todos os nossos pacotes são entregues <strong>sem conteúdo adulto por padrão</strong>. Caso queira adicionar a categoria Adulto (+18), está disponível como opção (+3,99 € / 1m · +7,99 € / 3m · +11,99 € / 6m · +19,99 € / 1 ano) e pode ser bloqueada com <strong>PIN parental</strong> no ApazPlayer.",
    guarantees: [
      { t: "Zero renovação auto", s: "Pagamento único sem cobranças ocultas" },
      { t: "Ativação no mesmo dia", s: "Configurado sob medida no seu endereço MAC" },
      { t: "Anti-Freeze 99,9%", s: "Servidores de alta estabilidade FHD, 4K e 8K" },
      { t: "Suporte 7/7", s: "Troca de pacote gratuita no plano de 1 Ano" },
    ],
    regions: {
      europe: "Europa",
      americas: "Américas",
      mena: "Magrebe e Médio Oriente",
      africa_asia: "África, Ásia e Oceania",
      world: "Mundo Inteiro",
    },
    bqShortHeaders: [
      "Pacotes · Europa (1/4)",
      "Pacotes · Europa (2/4)",
      "Pacotes · Europa (3/4)",
      "Pacotes · Europa e Américas",
      "Pacotes · Américas e Magrebe",
      "Pacotes · Médio Oriente, África e Ásia",
      "Pacotes · Ásia, Oceania e Mundo",
    ],
    bqLastSubtitle: "Ásia, Oceania e Pack Internacional Full (Mundo Inteiro)",
    bqBannerKicker: "CATÁLOGO COMPLETO · PÁGINA",
    bqBannerNote:
      "Todos os pacotes incluem plataformas VOD 4K/8K (Netflix, Disney+, Prime, Apple TV+, HBO…)",
    worldCode: "MUNDO",
    liveMetric: "Pacotes Live",
    vodMetric: "Categorias VOD",
    vodSelectionsLbl: "VOD em Destaque:",
    priceLineCountry: "14,99 €/1m · 34,99 €/3m · 54,99 €/6m · 89,99 €/1a",
    priceLineWorld: "19,99 €/1m · 44,99 €/3m · 69,99 €/6m · 129,99 €/1a",
    page11Header: "Instalação, Avaliações e FAQ",
    compatKicker: "COMPATIBILIDADE",
    compatTitle: "Compatível com todas as suas telas",
    devices: [
      { name: "Smart TV Samsung", sub: "Tizen OS" },
      { name: "Smart TV LG", sub: "webOS" },
      { name: "Android TV / Google TV", sub: "Box e Fire Stick" },
      { name: "PlayStation 5", sub: "App dedicada" },
      { name: "Windows e macOS", sub: "PC e Mac" },
      { name: "Apple TV e Celular", sub: "iOS e Android" },
    ],
    quickStartKicker: "INÍCIO RÁPIDO",
    quickStartTitle: "Configuração em 3 passos",
    steps: [
      {
        t: "Veja o seu endereço MAC",
        d: "Abra o ApazPlayer na sua tela: o endereço MAC (ex: AA:BB:CC:DD:EE:FF) aparece automaticamente.",
      },
      {
        t: "Escolha o pacote e a duração",
        d: "Selecione o país (ou Pack Mundo) e o plano (1, 3, 6 ou 12 meses) na Área de Membros ou com o suporte.",
      },
      {
        t: "Ativação no mesmo dia",
        d: "Ao receber o e-mail de confirmação, reinicie o ApazPlayer: todos os canais e VOD carregam automaticamente.",
      },
    ],
    faqNote: "Velocidade recomendada: 10 Mbps (Full HD) · 20 Mbps (4K/8K)",
    faqs: [
      {
        q: "Posso começar com 1 mês antes de assinar 1 ano?",
        a: "Sim, todos os planos são 100% sem compromisso nem renovação automática. Comece com 1 mês (14,99 €) ou 3 meses (34,99 €) e mude quando quiser.",
      },
      {
        q: "Existe renovação automática após 6 meses ou 1 ano?",
        a: "Nunca. Pagamento único (54,99 € por 6 meses ou 89,99 € por 1 ano), sem cobranças escondidas ou recorrentes.",
      },
      {
        q: "Qual internet preciso para assistir em 4K?",
        a: "Uma conexão de 20 Mbps para 4K/8K (ou 10 Mbps para Full HD) já garante estabilidade total com nossos servidores Anti-Freeze.",
      },
      {
        q: "Posso trocar o pacote de país depois?",
        a: "Sim! No plano de 1 Ano a troca ou ajuste de pacote é gratuita através do nosso suporte 7/7.",
      },
      {
        q: "Como funciona a opção Adulto (+18)?",
        a: "Por padrão todos os pacotes são 100% familiares. A opção Adulto (+18) é facultativa (+3,99 € a +19,99 €) e pode ser bloqueada por PIN parental.",
      },
      {
        q: "Como pedir e ativar a minha assinatura?",
        a: "Acesse a Área de Membros (panel.apazplayer.com/vip) ou fale com nosso suporte 7/7 enviando seu MAC e pacote escolhido. Ativamos no mesmo dia.",
      },
    ],
    ctaTitle: "Pronto para ativar o seu pacote ApazPlayer VIP?",
    ctaSub:
      "Fale com nossa equipe 7/7 ou entre na Área de Membros com o seu código pessoal.",
  },

  ar: {
    dir: "rtl",
    docTitle: "الكتالوج الرسمي لعروض وباقات ApazPlayer VIP (AR)",
    editionBadge: "الكتالوج الرسمي · النسخة العربية",
    editionShort: "الكتالوج الرسمي AR",
    footerRight: "بدون التزام · بدون تجديد تلقائي · دعم فني 7/7",
    coverKicker: "مجموعة VIP · 21 باقة عالمية ومكتبة VOD بدقة 4K/8K",
    coverTitleLine1: "عروض وباقات",
    coverTitleLine2: "ApazPlayer VIP",
    coverSub:
      "كل الترفيه العالمي في واجهة واحدة سلسة: قنوات البث المباشر بدقة 4K/8K، أقوى البطولات الرياضية PPV، أحدث أفلام السينما ومنصات VOD المحدّثة يومياً.",
    coverChips: [
      "21 باقة دولية وعالمية",
      "خطط 1 أو 3 أو 6 أو 12 شهراً",
      "ابتداءً من 7,50 € / شهر",
      "100% بدون التزام",
    ],
    compatLabel: "توافق شامل مع جميع الأجهزة",
    compatVal:
      "تلفزيونات Samsung و LG · Android TV و Fire Stick · PS5 · Windows · macOS · Apple TV · الهواتف",
    memberAccessLabel: "مساحة الأعضاء والدعم",
    page2Header: "عوالم الترفيه ومنصات VOD",
    page2Kicker: "تجربة APAZPLAYER",
    vodSectionTitle: "مكتبات VOD بدقة 4K / 8K والمنصات المشمولة",
    vodSectionNote: "+80,000 فيلم ومسلسل · تحديث يومي مستمر",
    platBadgeOverride: {
      "Films & Séries": "أفلام ومسلسلات",
      "Docs & Séries": "وثائقيات ومسلسلات",
      "Anime VOST/VF": "أنمي مترجم",
    },
    savOldLbl: "اشتراكات منفصلة",
    savOldPrice: "+100 €",
    savPerMonth: " / شهر",
    savOldNote: "رياضة + سينما + منصات VOD",
    savNewLbl: "باقة الدولة VIP",
    savNewPrice: "7,50 €",
    savNewNote: "89,99 €/سنة · الباقة العالمية: 10,83 €/شهر",
    page3Header: "الخطط والأسعار",
    page3Kicker: "أسعار شفافة · دفعة واحدة فقط",
    page3Title: "خطط باقة الدولة (من شهر إلى 12 شهراً)",
    page3Sub:
      "اختر باقة دولتك من بين 20 وجهة عالمية، أو اختر الباقة العالمية الشاملة (كل دول العالم).",
    monthlyPrefix: "أي",
    oneTimeSuffix: "· دفعة واحدة",
    tableTitle: "جدول المقارنة: باقة الدولة مقابل الباقة العالمية الشاملة",
    tableNote: "الباقة العالمية = 211 باقة بث مباشر + 262 قسم VOD",
    thDuration: "مدة الاشتراك",
    thCountry: "باقة الدولة (حسب اختيارك)",
    thWorld: "الباقة العالمية الشاملة (كل الدول)",
    thAdult: "خيار (+18)",
    recommendedPill: "أفضل عرض",
    pinLockable: "قابل للقفل بـ PIN",
    adultBadge: "خيار إضافي · +18",
    adultTitle: "محتوى عائلي 100% بشكل افتراضي",
    adultDesc:
      "جميع باقاتنا تُفعّل <strong>بدون أي محتوى للكبار بشكل افتراضي</strong>. في حال رغبتك بإضافة فئة (+18)، فهي متوفرة كخيار إضافي (+3,99 € / شهر · +7,99 € / 3 أشهر · +11,99 € / 6 أشهر · +19,99 € / سنة) ويمكن قفلها عبر <strong>رمز PIN عائلي</strong> داخل ApazPlayer.",
    guarantees: [
      { t: "بدون تجديد تلقائي", s: "دفعة واحدة فقط بدون أي خصم متكرر" },
      { t: "تفعيل خلال نفس اليوم", s: "إعداد مخصص على عنوان MAC الخاص بك" },
      { t: "ثبات Anti-Freeze 99.9%", s: "سيرفرات فائقة الاستقرار لـ FHD و 4K و 8K" },
      { t: "دعم فني 7/7", s: "تغيير الباقة مجاناً في اشتراك السنة" },
    ],
    regions: {
      europe: "أوروبا",
      americas: "الأمريكتان",
      mena: "المغرب العربي والشرق الأوسط",
      africa_asia: "أفريقيا وآسيا وأوقيانوسيا",
      world: "كل دول العالم",
    },
    bqShortHeaders: [
      "الباقات · أوروبا (1/4)",
      "الباقات · أوروبا (2/4)",
      "الباقات · أوروبا (3/4)",
      "الباقات · أوروبا والأمريكتان",
      "الباقات · الأمريكتان والمغرب العربي",
      "الباقات · الشرق الأوسط وأفريقيا وآسيا",
      "الباقات · آسيا وأوقيانوسيا والعالمية",
    ],
    bqLastSubtitle: "آسيا وأوقيانوسيا والباقة العالمية الشاملة (كل الدول)",
    bqBannerKicker: "الكتالوج الكامل · صفحة",
    bqBannerNote:
      "جميع الباقات تشمل منصات VOD بدقة 4K/8K (Netflix و Disney+ و Prime و Apple TV+ و HBO…)",
    worldCode: "العالم",
    liveMetric: "باقة مباشرة",
    vodMetric: "قسم VOD",
    vodSelectionsLbl: "مختارات VOD :",
    priceLineCountry: "14,99 € / شهر · 34,99 € / 3 أشهر · 54,99 € / 6 أشهر · 89,99 € / سنة",
    priceLineWorld: "19,99 € / شهر · 44,99 € / 3 أشهر · 69,99 € / 6 أشهر · 129,99 € / سنة",
    page11Header: "التثبيت وآراء العملاء والأسئلة الشائعة",
    compatKicker: "التوافق",
    compatTitle: "متوافق مع جميع شاشاتك",
    devices: [
      { name: "تلفاز Samsung الذكي", sub: "Tizen OS" },
      { name: "تلفاز LG الذكي", sub: "webOS" },
      { name: "Android TV / Google TV", sub: "Box و Fire Stick" },
      { name: "PlayStation 5", sub: "تطبيق مخصص" },
      { name: "Windows و macOS", sub: "الكمبيوتر و Mac" },
      { name: "Apple TV والهواتف", sub: "iOS و Android" },
    ],
    quickStartKicker: "بدء سريع",
    quickStartTitle: "التشغيل في 3 خطوات بسيطة",
    steps: [
      {
        t: "احصل على عنوان MAC",
        d: "افتح تطبيق ApazPlayer على شاشتك ليظهر عنوان MAC الخاص بك (مثال: AA:BB:CC:DD:EE:FF).",
      },
      {
        t: "اختر باقتك والمدة المناسبة",
        d: "حدد باقة دولتك (أو الباقة العالمية) والمدة (1 أو 3 أو 6 أو 12 شهراً) عبر مساحة الأعضاء أو الدعم.",
      },
      {
        t: "تفعيل سريع خلال نفس اليوم",
        d: "فور استلام رسالة التأكيد عبر البريد، أعد تشغيل ApazPlayer لتتحمّل جميع القنوات والأفلام تلقائياً.",
      },
    ],
    faqNote: "السرعة الموصى بها: 10 ميجا (Full HD) · 20 ميجا (4K/8K)",
    faqs: [
      {
        q: "هل يمكنني البدء بشهر واحد قبل الاشتراك لسنة كاملة؟",
        a: "نعم، جميع خططنا بدون أي التزام أو تجديد تلقائي. يمكنك البدء بشهر (14,99 €) أو 3 أشهر (34,99 €) والترقية متى شئت.",
      },
      {
        q: "هل يوجد تجديد تلقائي بعد 6 أشهر أو سنة؟",
        a: "لا أبداً. الدفع لمرة واحدة فقط (54,99 € لـ 6 أشهر أو 89,99 € لسنة) بدون أي خصم تلقائي أو رسوم خفية.",
      },
      {
        q: "ما سرعة الإنترنت المطلوبة لمشاهدة 4K؟",
        a: "سرعة 20 ميجا لـ 4K/8K (أو 10 ميجا لـ Full HD) كافية تماماً بفضل سيرفرات منع التقطيع Anti-Freeze.",
      },
      {
        q: "هل يمكنني تغيير باقة الدولة لاحقاً؟",
        a: "نعم! مع اشتراك السنة الكاملة يمكنك تغيير الباقة مجاناً عبر التواصل مع الدعم الفني المتوفر 7/7.",
      },
      {
        q: "كيف يعمل خيار (+18)؟",
        a: "جميع الباقات عائلية 100% افتراضياً. خيار (+18) اختياري (+3,99 € إلى +19,99 €) ويمكن قفله برمز PIN عائلي داخل التطبيق.",
      },
      {
        q: "كيف أطلب الاشتراك وأفعّل جهازي؟",
        a: "سجّل الدخول إلى مساحة الأعضاء (panel.apazplayer.com/vip) أو راسل فريق الدعم 7/7 مع عنوان MAC والباقة المطلوبة، ويتم التفعيل في نفس اليوم.",
      },
    ],
    ctaTitle: "جاهز لتفعيل باقة ApazPlayer VIP على جهازك؟",
    ctaSub:
      "تواصل مع فريقنا على مدار الأسبوع أو ادخل إلى مساحة الأعضاء باستخدام رمزك الشخصي.",
  },

  ja: {
    dir: "ltr",
    docTitle: "ApazPlayer VIP 公式プラン・パッケージカタログ (JA)",
    editionBadge: "公式カタログ · 日本語版",
    editionShort: "公式カタログ JA",
    footerRight: "契約縛りなし · 自動更新なし · 年中無休サポート",
    coverKicker: "VIPコレクション · 世界21パッケージ & 4K/8K VOD",
    coverTitleLine1: "公式プラン＆パッケージ",
    coverTitleLine2: "ApazPlayer VIP",
    coverSub:
      "世界中のエンターテインメントを1つのインターフェースに集約：4K/8KライブTV、注目PPVスポーツ中継、最新映画、毎日更新されるVODプラットフォーム。",
    coverChips: [
      "世界21パッケージ対応",
      "1・3・6・12ヶ月プラン",
      "月額 7.50 €〜 相当",
      "100% 契約縛りなし",
    ],
    compatLabel: "マルチデバイス対応",
    compatVal:
      "Samsung & LG スマートTV · Android TV & Fire Stick · PS5 · Windows · macOS · Apple TV · スマホ",
    memberAccessLabel: "メンバーエリア & サポート",
    page2Header: "ジャンル & VODプラットフォーム",
    page2Kicker: "APAZPLAYER エクスペリエンス",
    vodSectionTitle: "収録 4K / 8K VODカタログ＆人気プラットフォーム",
    vodSectionNote: "80,000本以上の映画・シリーズ · 毎日更新",
    platBadgeOverride: {
      "Films & Séries": "映画・シリーズ",
      "Docs & Séries": "ドキュメンタリー",
      "Anime VOST/VF": "人気アニメ多数",
    },
    savOldLbl: "個別サブスク合計",
    savOldPrice: "100+ €",
    savPerMonth: " / 月",
    savOldNote: "スポーツ + 映画 + VODプラットフォーム",
    savNewLbl: "国別パッケージ VIP",
    savNewPrice: "7.50 €",
    savNewNote: "89.99 €/年 · ワールドパック: 月額 10.83 €",
    page3Header: "プラン・料金一覧",
    page3Kicker: "明瞭な料金体系 · 買い切り決済",
    page3Title: "国別パッケージ プラン（1〜12ヶ月）",
    page3Sub:
      "20の国・地域別パッケージからお選びいただくか、全世界対応のインターナショナルフルパックを選択できます。",
    monthlyPrefix: "実質",
    oneTimeSuffix: "· 買い切り決済",
    tableTitle: "料金比較表：国別パッケージ vs インターナショナルフルパック",
    tableNote: "ワールドパック = 世界211ライブパッケージ + 262 VODカテゴリー",
    thDuration: "プラン期間",
    thCountry: "国別パッケージ（お好みを選択）",
    thWorld: "インターナショナルフル（世界各国）",
    thAdult: "アダルト (+18) オプション",
    recommendedPill: "一番お得",
    pinLockable: "PINロック対応",
    adultBadge: "任意オプション · +18",
    adultTitle: "標準で100%ファミリー安心構成",
    adultDesc:
      "すべてのパッケージは<strong>標準でアダルトコンテンツを含みません</strong>。ご希望の方のみ任意オプション（+3.99 €/1ヶ月 · +7.99 €/3ヶ月 · +11.99 €/6ヶ月 · +19.99 €/1年）として追加でき、ApazPlayer内の<strong>ペアレンタルPIN</strong>でロック可能です。",
    guarantees: [
      { t: "自動更新なし", s: "買い切り決済で隠れた継続課金ゼロ" },
      { t: "当日有効化", s: "お客様のMACアドレスへ個別に最適設定" },
      { t: "Anti-Freeze 99.9%", s: "Full HD・4K・8Kの高安定サーバー" },
      { t: "年中無休サポート", s: "1年プランはパッケージ変更が無料" },
    ],
    regions: {
      europe: "ヨーロッパ",
      americas: "北米・南米",
      mena: "マグレブ・中東",
      africa_asia: "アフリカ・アジア・オセアニア",
      world: "世界各国",
    },
    bqShortHeaders: [
      "パッケージ · ヨーロッパ (1/4)",
      "パッケージ · ヨーロッパ (2/4)",
      "パッケージ · ヨーロッパ (3/4)",
      "パッケージ · 欧州・北米",
      "パッケージ · 南米・マグレブ",
      "パッケージ · 中東・アフリカ・アジア",
      "パッケージ · アジア・豪州・ワールド",
    ],
    bqLastSubtitle: "アジア・オセアニア＆インターナショナルフル（世界各国）",
    bqBannerKicker: "フルカタログ · ページ",
    bqBannerNote:
      "全パッケージに4K/8K VODプラットフォーム収録（Netflix、Disney+、Prime、Apple TV+、HBO等）",
    worldCode: "WORLD",
    liveMetric: "ライブパック",
    vodMetric: "VODカテゴリー",
    vodSelectionsLbl: "注目VOD：",
    priceLineCountry: "14.99 €/1ヶ月 · 34.99 €/3ヶ月 · 54.99 €/6ヶ月 · 89.99 €/1年",
    priceLineWorld: "19.99 €/1ヶ月 · 44.99 €/3ヶ月 · 69.99 €/6ヶ月 · 129.99 €/1年",
    page11Header: "設定方法・お客様の声・FAQ",
    compatKicker: "対応デバイス",
    compatTitle: "あらゆる画面に対応",
    devices: [
      { name: "Samsung スマートTV", sub: "Tizen OS" },
      { name: "LG スマートTV", sub: "webOS" },
      { name: "Android TV / Google TV", sub: "Box & Fire Stick" },
      { name: "PlayStation 5", sub: "専用アプリ" },
      { name: "Windows & macOS", sub: "PC & Mac" },
      { name: "Apple TV & スマホ", sub: "iOS & Android" },
    ],
    quickStartKicker: "クイックスタート",
    quickStartTitle: "かんたん3ステップ設定",
    steps: [
      {
        t: "MACアドレスを確認",
        d: "お使いの画面でApazPlayerを開くと、MACアドレス（例: AA:BB:CC:DD:EE:FF）が自動表示されます。",
      },
      {
        t: "パッケージと期間を選択",
        d: "メンバーエリアまたはサポートにて、国別パッケージ（またはワールド）と期間（1〜12ヶ月）を選択します。",
      },
      {
        t: "当日中にスピード有効化",
        d: "完了メールが届いたらApazPlayerを再起動するだけ。全チャンネルとVODが自動で読み込まれます。",
      },
    ],
    faqNote: "推奨回線速度：10 Mbps（Full HD）· 20 Mbps（4K/8K）",
    faqs: [
      {
        q: "まずは1ヶ月だけ試してから1年プランにできますか？",
        a: "はい、すべて自動更新・契約縛りなしの買い切り決済です。1ヶ月（14.99 €）や3ヶ月（34.99 €）から始め、後から6ヶ月・1年プランへ変更できます。",
      },
      {
        q: "6ヶ月や1年後に自動更新されることはありますか？",
        a: "一切ありません。1回のみの買い切り決済（6ヶ月 54.99 € / 1年 89.99 €）で、自動引き落としはありません。",
      },
      {
        q: "4K視聴に必要なインターネット速度は？",
        a: "アンチフリーズサーバーにより、Full HDは10Mbps、4K/8Kは20Mbps以上の光回線や4G/5G回線で快適に視聴できます。",
      },
      {
        q: "後から国別パッケージを変更できますか？",
        a: "はい！1年プランでは年中無休サポートへのご連絡で、パッケージ変更・調整を無料で承ります。",
      },
      {
        q: "アダルトオプション（+18）の仕組みは？",
        a: "標準では100%ファミリー安心構成です。ご希望時のみ任意追加（+3.99 €〜+19.99 €）でき、ペアレンタルPINでロック可能です。",
      },
      {
        q: "注文と有効化の手順を教えてください。",
        a: "メンバーエリア（panel.apazplayer.com/vip）または年中無休サポートへMACアドレスと希望パッケージをお知らせください。当日中に有効化いたします。",
      },
    ],
    ctaTitle: "ApazPlayer VIPパッケージを今すぐ有効化しませんか？",
    ctaSub:
      "年中無休サポートへお問い合わせいただくか、メンバーコードでメンバーエリアへログインしてください。",
  },
};

const birdLogoUri = toDataUri("/apaz-bird.svg");
const heroCinemaUri = toDataUri("/vip/hero-cinema.jpg");
const adultBgUri = toDataUri("/vip/option-adult.jpg");

function buildHtmlForLang(lang) {
  const tr = I18N[lang];
  const mkt = VIP_MARKETING[lang] || VIP_MARKETING.fr;
  const isRtl = tr.dir === "rtl";
  const fontStack =
    lang === "ja"
      ? '"Yu Gothic UI", "Meiryo", "Segoe UI", sans-serif'
      : lang === "ar"
        ? '"Segoe UI", "Tahoma", "Arial", sans-serif'
        : '"Segoe UI", "Inter", -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif';

  function renderPageHeader(sectionLabel, pageNum) {
    return `
      <div class="page-header">
        <div class="ph-brand">
          <img src="${birdLogoUri}" alt="ApazPlayer" class="ph-logo" />
          <span class="ph-wordmark" dir="ltr"><strong>Apaz</strong><span>Player</span></span>
          <span class="ph-sep">·</span>
          <span class="ph-section">${esc(sectionLabel)}</span>
        </div>
        <div class="ph-right">
          <span class="ph-edition">${esc(tr.editionShort)}</span>
          <span class="ph-num" dir="ltr">${String(pageNum).padStart(2, "0")} / ${String(TOTAL_PAGES).padStart(2, "0")}</span>
        </div>
      </div>
    `;
  }

  function renderPageFooter() {
    return `
      <div class="page-footer">
        <span dir="ltr">apazplayer.com · panel.apazplayer.com/vip</span>
        <span>${esc(tr.footerRight)}</span>
      </div>
    `;
  }

  // PAGE 1: COVER
  const statsHtml = mkt.stats
    .map(
      (s) => `
      <div class="cover-stat">
        <div class="cover-stat-val">${esc(s.value)}</div>
        <div class="cover-stat-lbl">${esc(s.label)}</div>
      </div>
    `
    )
    .join("");

  const chipsHtml = tr.coverChips
    .map((c) => `<span class="ch-chip">${esc(c)}</span>`)
    .join("");

  const page1 = `
  <section class="page cover-page">
    <div class="cover-bg-wrap">
      <img src="${heroCinemaUri}" alt="" class="cover-bg-img" />
      <div class="cover-bg-overlay"></div>
    </div>
    <div class="cover-inner">
      <div class="cover-top">
        <div class="cover-brand">
          <img src="${birdLogoUri}" alt="ApazPlayer" class="cover-logo" />
          <div class="cover-wordmark" dir="ltr"><strong>Apaz</strong><span>Player</span></div>
        </div>
        <div class="cover-pill">${esc(tr.editionBadge)}</div>
      </div>

      <div class="cover-hero">
        <div class="cover-kicker">${esc(tr.coverKicker)}</div>
        <h1 class="cover-title">
          ${esc(tr.coverTitleLine1)}<br />
          <span class="grad-text" dir="ltr">${esc(tr.coverTitleLine2)}</span>
        </h1>
        <p class="cover-sub">${esc(tr.coverSub)}</p>
        <div class="cover-highlights">${chipsHtml}</div>
      </div>

      <div class="cover-bottom">
        <div class="cover-stats-grid">${statsHtml}</div>
        <div class="cover-meta-bar">
          <div>
            <div class="cm-label">${esc(tr.compatLabel)}</div>
            <div class="cm-val">${esc(tr.compatVal)}</div>
          </div>
          <div class="cm-right">
            <div class="cm-label">${esc(tr.memberAccessLabel)}</div>
            <div class="cm-val" dir="ltr">panel.apazplayer.com/vip</div>
          </div>
        </div>
      </div>
    </div>
  </section>
  `;

  // PAGE 2: UNIVERSES & VOD
  const universeCardsHtml = UNIVERSE_CARDS.map((u) => {
    const imgUri = toDataUri(u.image);
    const tags = u.tags.map((t) => `<span class="u-tag" dir="ltr">${esc(t)}</span>`).join("");
    return `
      <div class="u-card">
        <div class="u-img-wrap">
          <img src="${imgUri}" alt="" class="u-img" />
          <div class="u-img-fade"></div>
          <span class="u-badge">${esc(u.badge[lang] || u.badge.fr)}</span>
        </div>
        <div class="u-body">
          <h3 class="u-title">${esc(u.title[lang] || u.title.fr)}</h3>
          <p class="u-desc">${esc(u.description[lang] || u.description.fr)}</p>
          <div class="u-tags">${tags}</div>
        </div>
      </div>
    `;
  }).join("");

  const platformsHtml = STREAMING_PLATFORMS.map((p) => {
    const logoUri = toDataUri(p.logo);
    const invertClass = [
      "Disney+",
      "Prime Video",
      "Apple TV+",
      "Paramount+",
      "Discovery+",
    ].includes(p.name)
      ? "plat-logo-invert"
      : "";
    const badge = tr.platBadgeOverride[p.badge] || p.badge;
    return `
      <div class="plat-card">
        <div class="plat-logo-box">
          <img src="${logoUri}" alt="${esc(p.name)}" class="plat-logo ${invertClass}" />
        </div>
        <div class="plat-info">
          <div class="plat-name" dir="ltr">${esc(p.name)}</div>
          <div class="plat-badge">${esc(badge)}</div>
        </div>
      </div>
    `;
  }).join("");

  const page2 = `
  <section class="page content-page">
    ${renderPageHeader(tr.page2Header, 2)}
    <div class="page-body">
      <div class="sec-head">
        <div class="sec-kicker">${esc(tr.page2Kicker)}</div>
        <h2 class="sec-title">${esc(mkt.universesTitle)}</h2>
        <p class="sec-sub">${esc(mkt.universesSub)}</p>
      </div>

      <div class="u-grid">${universeCardsHtml}</div>

      <div class="sub-block">
        <div class="sub-block-head">
          <h3 class="sub-block-title">${esc(tr.vodSectionTitle)}</h3>
          <span class="sub-block-note">${esc(tr.vodSectionNote)}</span>
        </div>
        <div class="plat-grid">${platformsHtml}</div>
      </div>

      <div class="savings-box">
        <div class="sav-left">
          <div class="sav-badge">${esc(mkt.savingsBadge)}</div>
          <h3 class="sav-title">${esc(mkt.savingsTitle)}</h3>
          <p class="sav-sub">${esc(mkt.savingsSub)}</p>
        </div>
        <div class="sav-right">
          <div class="sav-col sav-old">
            <div class="sav-col-lbl">${esc(tr.savOldLbl)}</div>
            <div class="sav-col-price">${esc(tr.savOldPrice)}<span>${esc(tr.savPerMonth)}</span></div>
            <div class="sav-col-note">${esc(tr.savOldNote)}</div>
          </div>
          <div class="sav-arrow">${isRtl ? "←" : "→"}</div>
          <div class="sav-col sav-new">
            <div class="sav-col-lbl">${esc(tr.savNewLbl)}</div>
            <div class="sav-col-price grad-text">${esc(tr.savNewPrice)}<span>${esc(tr.savPerMonth)}</span></div>
            <div class="sav-col-note">${esc(tr.savNewNote)}</div>
          </div>
        </div>
      </div>
    </div>
    ${renderPageFooter()}
  </section>
  `;

  // PAGE 3: PRICING
  const MONTHS_MAP = { sub_1m: 1, sub_3m: 3, sub_6m: 6, sub_12m: 12 };

  const countryPlanCards = VIP_PLANS.map((plan) => {
    const p = computeVipPricing({ bouquetId: "france", planId: plan.id });
    const months = MONTHS_MAP[plan.id];
    const feats = (plan.features[lang] || plan.features.fr)
      .slice(0, 4)
      .map((f) => `<li><span class="chk">✓</span><span>${esc(f)}</span></li>`)
      .join("");
    return `
      <div class="plan-card ${plan.highlighted ? "plan-card-hi" : ""}">
        <div class="plan-top-row">
          <span class="plan-badge ${plan.highlighted ? "plan-badge-hi" : ""}">${esc(plan.badge?.[lang] || "")}</span>
          <span class="plan-disc" dir="ltr">-${p.discountPercent}%</span>
        </div>
        <h3 class="plan-title">${esc(plan.title[lang] || plan.title.fr)}</h3>
        <div class="plan-price-row" dir="ltr">
          <span class="plan-price">${esc(fmtPrice(p.baseCents, lang))}</span>
          <span class="plan-old">${esc(fmtPrice(p.publicBaseCents, lang))}</span>
        </div>
        <div class="plan-monthly">${esc(tr.monthlyPrefix)} <strong>${esc(fmtMonthly(p.baseCents, months, lang))}</strong> ${esc(tr.oneTimeSuffix)}</div>
        <p class="plan-sub">${esc(plan.subtitle[lang] || plan.subtitle.fr)}</p>
        <ul class="plan-feats">${feats}</ul>
      </div>
    `;
  }).join("");

  const worldRows = VIP_PLANS.map((plan) => {
    const months = MONTHS_MAP[plan.id];
    const pCountry = computeVipPricing({ bouquetId: "france", planId: plan.id });
    const pWorld = computeVipPricing({ bouquetId: "world_full", planId: plan.id });
    const adultPrice = fmtPrice(ADULT_ADDON_CENTS[plan.id], lang);
    return `
      <tr class="${plan.highlighted ? "tr-hi" : ""}">
        <td class="td-strong">
          ${esc(plan.title[lang] || plan.title.fr)}
          ${plan.highlighted ? `<span class="mini-pill">${esc(tr.recommendedPill)}</span>` : ""}
        </td>
        <td>
          <strong dir="ltr">${esc(fmtPrice(pCountry.baseCents, lang))}</strong>
          <span class="td-old" dir="ltr">${esc(fmtPrice(pCountry.publicBaseCents, lang))}</span>
          <div class="td-sub">${esc(fmtMonthly(pCountry.baseCents, months, lang))}</div>
        </td>
        <td>
          <strong class="td-gold" dir="ltr">${esc(fmtPrice(pWorld.baseCents, lang))}</strong>
          <span class="td-old" dir="ltr">${esc(fmtPrice(pWorld.publicBaseCents, lang))}</span>
          <div class="td-sub">${esc(fmtMonthly(pWorld.baseCents, months, lang))}</div>
        </td>
        <td>
          <strong dir="ltr">+${esc(adultPrice)}</strong>
          <div class="td-sub">${esc(tr.pinLockable)}</div>
        </td>
      </tr>
    `;
  }).join("");

  const guaranteesHtml = tr.guarantees
    .map(
      (g) => `
      <div class="g-item">
        <div class="g-title">${esc(g.t)}</div>
        <div class="g-sub">${esc(g.s)}</div>
      </div>
    `
    )
    .join("");

  const page3 = `
  <section class="page content-page">
    ${renderPageHeader(tr.page3Header, 3)}
    <div class="page-body">
      <div class="sec-head">
        <div class="sec-kicker">${esc(tr.page3Kicker)}</div>
        <h2 class="sec-title">${esc(tr.page3Title)}</h2>
        <p class="sec-sub">${esc(tr.page3Sub)}</p>
      </div>

      <div class="plans-grid">${countryPlanCards}</div>

      <div class="sub-block" style="margin-top: 15px;">
        <div class="sub-block-head">
          <h3 class="sub-block-title">${esc(tr.tableTitle)}</h3>
          <span class="sub-block-note">${esc(tr.tableNote)}</span>
        </div>
        <table class="price-table">
          <thead>
            <tr>
              <th>${esc(tr.thDuration)}</th>
              <th>${esc(tr.thCountry)}</th>
              <th>${esc(tr.thWorld)}</th>
              <th>${esc(tr.thAdult)}</th>
            </tr>
          </thead>
          <tbody>${worldRows}</tbody>
        </table>
      </div>

      <div class="adult-strip">
        <div class="adult-thumb">
          <img src="${adultBgUri}" alt="" />
        </div>
        <div class="adult-body">
          <div class="adult-title">
            <span class="adult-badge">${esc(tr.adultBadge)}</span>
            <strong>${esc(tr.adultTitle)}</strong>
          </div>
          <p class="adult-desc">${tr.adultDesc}</p>
        </div>
      </div>

      <div class="guarantees-bar">${guaranteesHtml}</div>
    </div>
    ${renderPageFooter()}
  </section>
  `;

  // PAGES 4..10: BOUQUETS
  function renderBouquetCard(b) {
    const isWorld = b.id === "world_full";
    const accent = REGION_ACCENT[b.region] || "#40baff";
    const codes = b.flagCodes.map((c) => c.toUpperCase()).join(" · ");
    const groupsHtml = b.channelGroups
      .map(
        (g) => `
        <div class="bq-group">
          <div class="bq-cat">${esc(g.category[lang] || g.category.fr)}</div>
          <div class="bq-ch" dir="ltr">${esc(g.channels.join(" · "))}</div>
        </div>
      `
      )
      .join("");

    const vodTags = b.localVodHighlights
      .map((v) => `<span class="bq-vod-pill">${esc(v)}</span>`)
      .join("");

    const priceLine = isWorld ? tr.priceLineWorld : tr.priceLineCountry;

    return `
      <article class="bq-card ${isWorld ? "bq-card-world" : ""}" style="--bq-accent: ${accent};">
        <div class="bq-top">
          <div class="bq-title-wrap">
            <span class="bq-code-pill" dir="ltr">${isWorld ? esc(tr.worldCode) : esc(codes)}</span>
            <div>
              <h3 class="bq-name">${esc(b.name[lang] || b.name.fr)}</h3>
              <p class="bq-tagline">${esc(b.tagline[lang] || b.tagline.fr)}</p>
            </div>
          </div>
          <div class="bq-metrics">
            <div class="bq-metric"><strong>${b.packagesCount}</strong><span>${esc(tr.liveMetric)}</span></div>
            <div class="bq-metric"><strong>${b.vodCount}</strong><span>${esc(tr.vodMetric)}</span></div>
          </div>
        </div>

        <div class="bq-groups-grid">${groupsHtml}</div>

        <div class="bq-foot">
          <div class="bq-vod-wrap">
            <span class="bq-vod-lbl">${esc(tr.vodSelectionsLbl)}</span>
            ${vodTags}
          </div>
          <div class="bq-price-mini" dir="${isRtl ? "rtl" : "ltr"}">${esc(priceLine)}</div>
        </div>
      </article>
    `;
  }

  const bouquetPagesHtml = BOUQUET_PAGES.map((bouquets, idx) => {
    const pageNum = 4 + idx;
    const regions = [...new Set(bouquets.map((b) => tr.regions[b.region]))];
    const headerTitle = tr.bqShortHeaders[idx] || regions[0];
    const pageSubtitle =
      idx === BOUQUET_PAGES.length - 1 ? tr.bqLastSubtitle : regions.join(" · ");

    return `
    <section class="page content-page">
      ${renderPageHeader(headerTitle, pageNum)}
      <div class="page-body bq-page-body">
        <div class="bq-page-banner">
          <div>
            <div class="sec-kicker">${esc(tr.bqBannerKicker)} ${idx + 1} / ${BOUQUET_PAGES.length}</div>
            <h2 class="bq-page-h2">${esc(pageSubtitle)}</h2>
          </div>
          <div class="bq-page-note">${esc(tr.bqBannerNote)}</div>
        </div>

        <div class="bq-stack">
          ${bouquets.map(renderBouquetCard).join("")}
        </div>
      </div>
      ${renderPageFooter()}
    </section>
    `;
  }).join("");

  // PAGE 11: FINAL PAGE
  const devicesHtml = tr.devices
    .map(
      (d) => `
      <div class="dev-pill">
        <div class="dev-name">${esc(d.name)}</div>
        <div class="dev-sub">${esc(d.sub)}</div>
      </div>
    `
    )
    .join("");

  const stepsHtml = tr.steps
    .map(
      (s, i) => `
      <div class="step-row">
        <span class="step-num">${i + 1}</span>
        <div>
          <strong>${esc(s.t)}</strong>
          <p>${esc(s.d)}</p>
        </div>
      </div>
    `
    )
    .join("");

  const testimonialsHtml = mkt.testimonials
    .map(
      (t) => `
      <div class="test-card">
        <div class="test-stars">★★★★★</div>
        <p class="test-quote">« ${esc(t.quote)} »</p>
        <div class="test-author">
          <strong>${esc(t.name)}</strong>
          <span>${esc(t.location)}</span>
        </div>
      </div>
    `
    )
    .join("");

  const faqsHtml = tr.faqs
    .map(
      (f) => `
      <div class="faq-item">
        <div class="faq-q">${esc(f.q)}</div>
        <div class="faq-a">${esc(f.a)}</div>
      </div>
    `
    )
    .join("");

  const page11 = `
  <section class="page content-page">
    ${renderPageHeader(tr.page11Header, TOTAL_PAGES)}
    <div class="page-body">
      <div class="two-col-top">
        <div class="panel-box">
          <div class="sec-kicker">${esc(tr.compatKicker)}</div>
          <h3 class="box-title">${esc(tr.compatTitle)}</h3>
          <div class="dev-grid">${devicesHtml}</div>
        </div>

        <div class="panel-box">
          <div class="sec-kicker">${esc(tr.quickStartKicker)}</div>
          <h3 class="box-title">${esc(tr.quickStartTitle)}</h3>
          <div class="steps-list">${stepsHtml}</div>
        </div>
      </div>

      <div class="sub-block" style="margin-top: 13px;">
        <div class="sub-block-head">
          <h3 class="sub-block-title">${esc(mkt.testimonialsTitle)}</h3>
          <span class="sub-block-note">${esc(mkt.testimonialsSub)}</span>
        </div>
        <div class="test-grid">${testimonialsHtml}</div>
      </div>

      <div class="sub-block" style="margin-top: 13px;">
        <div class="sub-block-head">
          <h3 class="sub-block-title">${esc(mkt.faqTitle)}</h3>
          <span class="sub-block-note">${esc(tr.faqNote)}</span>
        </div>
        <div class="faq-grid">${faqsHtml}</div>
      </div>

      <div class="cta-footer-box">
        <div class="cta-left">
          <img src="${birdLogoUri}" alt="ApazPlayer" class="cta-logo" />
          <div>
            <div class="cta-title">${esc(tr.ctaTitle)}</div>
            <div class="cta-sub">${esc(tr.ctaSub)}</div>
          </div>
        </div>
        <div class="cta-links">
          <div class="cta-link-pill" dir="ltr">panel.apazplayer.com/vip</div>
          <div class="cta-link-sub" dir="ltr">apazplayer.com · panel.apazplayer.com/support</div>
        </div>
      </div>
    </div>
    ${renderPageFooter()}
  </section>
  `;

  return `<!DOCTYPE html>
<html lang="${lang}" dir="${tr.dir}">
<head>
<meta charset="UTF-8" />
<title>${esc(tr.docTitle)}</title>
<style>
  @page {
    size: A4 portrait;
    margin: 0;
  }
  * {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
  html, body {
    width: 210mm;
    background: #040812;
    color: #f5f8ff;
    font-family: ${fontStack};
    font-size: 9.5pt;
    line-height: 1.4;
  }
  .page {
    width: 210mm;
    height: 297mm;
    position: relative;
    overflow: hidden;
    page-break-after: always;
    break-after: page;
    background:
      radial-gradient(ellipse 90% 55% at 12% 0%, rgba(42, 107, 255, 0.16), transparent 60%),
      radial-gradient(ellipse 70% 45% at 92% 100%, rgba(125, 237, 229, 0.10), transparent 60%),
      #040812;
  }
  .page:last-child {
    page-break-after: auto;
    break-after: auto;
  }
  .grad-text {
    color: #7dede5;
  }

  /* ==================== COVER PAGE ==================== */
  .cover-page {
    background: #030711;
  }
  .cover-bg-wrap {
    position: absolute;
    inset: 0;
    z-index: 0;
  }
  .cover-bg-img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    opacity: 0.34;
    filter: saturate(1.15);
  }
  .cover-bg-overlay {
    position: absolute;
    inset: 0;
    background:
      linear-gradient(180deg, rgba(3, 7, 17, 0.88) 0%, rgba(3, 7, 17, 0.62) 42%, rgba(3, 7, 17, 0.94) 80%, #030711 100%),
      radial-gradient(circle at 80% 25%, rgba(64, 186, 255, 0.22), transparent 55%);
  }
  .cover-inner {
    position: relative;
    z-index: 2;
    height: 100%;
    padding: 16mm 15mm 14mm;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .cover-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .cover-brand {
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .cover-logo {
    width: 38px;
    height: 34px;
  }
  .cover-wordmark {
    font-size: 20pt;
    letter-spacing: -0.02em;
  }
  .cover-wordmark strong { color: #ffffff; font-weight: 800; }
  .cover-wordmark span { color: #c5d9e8; font-weight: 400; }
  .cover-pill {
    font-size: 7.5pt;
    font-weight: 700;
    letter-spacing: ${isRtl || lang === "ja" ? "0.04em" : "0.14em"};
    color: #7dede5;
    border: 1px solid rgba(125, 237, 229, 0.35);
    background: rgba(125, 237, 229, 0.08);
    padding: 6px 13px;
    border-radius: 999px;
  }
  .cover-hero {
    margin-top: 12mm;
    max-width: 162mm;
  }
  .cover-kicker {
    font-size: 8.5pt;
    font-weight: 700;
    letter-spacing: ${isRtl || lang === "ja" ? "0.03em" : "0.16em"};
    color: #fbbf24;
    margin-bottom: 10px;
  }
  .cover-title {
    font-size: ${lang === "ja" ? "35pt" : "42pt"};
    line-height: 1.08;
    font-weight: 800;
    letter-spacing: ${isRtl ? "0" : "-0.03em"};
    color: #ffffff;
    margin-bottom: 16px;
  }
  .cover-sub {
    font-size: 11.8pt;
    line-height: 1.55;
    color: #cbd7ea;
    max-width: 152mm;
    margin-bottom: 22px;
  }
  .cover-highlights {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .ch-chip {
    font-size: 8.5pt;
    font-weight: 600;
    color: #e6f6ff;
    background: rgba(12, 22, 42, 0.82);
    border: 1px solid rgba(64, 186, 255, 0.32);
    padding: 6px 12px;
    border-radius: 999px;
  }
  .cover-bottom {
    display: flex;
    flex-direction: column;
    gap: 14px;
  }
  .cover-stats-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 10px;
  }
  .cover-stat {
    background: rgba(10, 18, 34, 0.88);
    border: 1px solid rgba(255, 255, 255, 0.12);
    border-top: 2px solid #40baff;
    border-radius: 12px;
    padding: 13px 12px;
  }
  .cover-stat-val {
    font-size: 15.5pt;
    font-weight: 800;
    color: #7dede5;
    letter-spacing: -0.02em;
  }
  .cover-stat-lbl {
    font-size: 7.8pt;
    color: #a9b9d4;
    margin-top: 3px;
  }
  .cover-meta-bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 16px;
    padding: 12px 15px;
    border-radius: 12px;
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid rgba(255, 255, 255, 0.09);
  }
  .cm-label {
    font-size: 6.8pt;
    font-weight: 700;
    letter-spacing: ${isRtl || lang === "ja" ? "0.03em" : "0.14em"};
    color: #7dede5;
    margin-bottom: 2px;
  }
  .cm-val {
    font-size: 8.1pt;
    color: #d7e2f4;
  }
  .cm-right {
    text-align: ${isRtl ? "left" : "right"};
    white-space: nowrap;
  }

  /* ==================== CONTENT PAGES CHROME ==================== */
  .content-page {
    display: flex;
    flex-direction: column;
  }
  .page-header {
    height: 15mm;
    padding: 0 12mm;
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-bottom: 1px solid rgba(255, 255, 255, 0.08);
    background: rgba(4, 8, 18, 0.72);
    flex-shrink: 0;
  }
  .ph-brand {
    display: flex;
    align-items: center;
    gap: 7px;
    white-space: nowrap;
  }
  .ph-logo { width: 20px; height: 18px; }
  .ph-wordmark { font-size: 10.5pt; letter-spacing: -0.01em; }
  .ph-wordmark strong { color: #fff; font-weight: 800; }
  .ph-wordmark span { color: #b7cae0; font-weight: 400; }
  .ph-sep { color: #475875; margin: 0 2px; }
  .ph-section { font-size: 8.2pt; font-weight: 600; color: #7dede5; }
  .ph-right {
    display: flex;
    align-items: center;
    gap: 10px;
    white-space: nowrap;
    flex-shrink: 0;
  }
  .ph-edition {
    font-size: 7.2pt;
    letter-spacing: ${isRtl || lang === "ja" ? "0.02em" : "0.1em"};
    text-transform: uppercase;
    color: #7d8da9;
    white-space: nowrap;
  }
  .ph-num {
    font-size: 8pt;
    font-weight: 700;
    color: #c8f4ff;
    background: rgba(64, 186, 255, 0.12);
    border: 1px solid rgba(64, 186, 255, 0.25);
    padding: 2px 9px;
    border-radius: 999px;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .page-body {
    flex: 1;
    padding: 7mm 12mm 5mm;
    display: flex;
    flex-direction: column;
  }
  .page-footer {
    height: 10mm;
    padding: 0 12mm;
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-top: 1px solid rgba(255, 255, 255, 0.07);
    font-size: 7.2pt;
    color: #6f809e;
    flex-shrink: 0;
  }

  /* ==================== SECTION HEADERS ==================== */
  .sec-head { margin-bottom: 12px; }
  .sec-kicker {
    font-size: 7pt;
    font-weight: 700;
    letter-spacing: ${isRtl || lang === "ja" ? "0.03em" : "0.14em"};
    color: #40baff;
    text-transform: uppercase;
    margin-bottom: 3px;
  }
  .sec-title {
    font-size: ${lang === "ja" ? "14.5pt" : "16pt"};
    font-weight: 800;
    letter-spacing: ${isRtl ? "0" : "-0.02em"};
    color: #ffffff;
    line-height: 1.18;
  }
  .sec-sub { font-size: 8.5pt; color: #9eb0cc; margin-top: 3px; }
  .sub-block { margin-top: 12px; }
  .sub-block-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 8px;
  }
  .sub-block-title { font-size: 10.3pt; font-weight: 700; color: #ffffff; }
  .sub-block-note { font-size: 7.5pt; color: #7dede5; font-weight: 600; white-space: nowrap; }

  /* ==================== PAGE 2: UNIVERSES & PLATFORMS ==================== */
  .u-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; }
  .u-card {
    border-radius: 12px;
    overflow: hidden;
    background: #0a1222;
    border: 1px solid rgba(255, 255, 255, 0.10);
    display: flex;
    flex-direction: column;
  }
  .u-img-wrap { position: relative; height: 31mm; overflow: hidden; }
  .u-img { width: 100%; height: 100%; object-fit: cover; }
  .u-img-fade {
    position: absolute;
    inset: 0;
    background: linear-gradient(180deg, rgba(10,18,34,0.12) 0%, rgba(10,18,34,0.88) 100%);
  }
  .u-badge {
    position: absolute;
    top: 8px;
    inset-inline-start: 9px;
    font-size: 6.8pt;
    font-weight: 700;
    letter-spacing: 0.04em;
    color: #c8f4ff;
    background: rgba(4, 10, 22, 0.84);
    border: 1px solid rgba(125, 237, 229, 0.35);
    padding: 3px 8px;
    border-radius: 999px;
  }
  .u-body { padding: 9px 11px 10px; }
  .u-title { font-size: 10.3pt; font-weight: 700; color: #ffffff; margin-bottom: 3px; }
  .u-desc { font-size: 7.8pt; color: #a9b9d4; line-height: 1.38; margin-bottom: 7px; }
  .u-tags { display: flex; flex-wrap: wrap; gap: 4px; }
  .u-tag {
    font-size: 6.8pt;
    font-weight: 600;
    color: #d4e4fa;
    background: rgba(255, 255, 255, 0.06);
    border: 1px solid rgba(255, 255, 255, 0.09);
    padding: 2px 6px;
    border-radius: 5px;
  }

  .plat-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; }
  .plat-card {
    display: flex;
    align-items: center;
    gap: 9px;
    padding: 8px 10px;
    border-radius: 10px;
    background: #0b1426;
    border: 1px solid rgba(255, 255, 255, 0.09);
  }
  .plat-logo-box {
    width: 48px;
    height: 22px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .plat-logo { max-width: 46px; max-height: 20px; object-fit: contain; }
  .plat-logo-invert { filter: brightness(0) invert(1); }
  .plat-name { font-size: 8.2pt; font-weight: 700; color: #ffffff; line-height: 1.15; }
  .plat-badge { font-size: 6.8pt; color: #7dede5; }

  .savings-box {
    margin-top: auto;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    padding: 12px 14px;
    border-radius: 13px;
    background: linear-gradient(135deg, rgba(64, 186, 255, 0.14) 0%, rgba(12, 21, 38, 0.94) 55%, rgba(125, 237, 229, 0.10) 100%);
    border: 1px solid rgba(125, 237, 229, 0.28);
  }
  .sav-left { flex: 1; }
  .sav-badge {
    display: inline-block;
    font-size: 6.8pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: ${isRtl || lang === "ja" ? "0.02em" : "0.1em"};
    color: #fbbf24;
    margin-bottom: 3px;
  }
  .sav-title { font-size: 11.3pt; font-weight: 800; color: #ffffff; margin-bottom: 3px; }
  .sav-sub { font-size: 7.6pt; color: #b1c2dd; line-height: 1.35; }
  .sav-right { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
  .sav-col { padding: 8px 11px; border-radius: 9px; text-align: center; }
  .sav-old { background: rgba(255, 255, 255, 0.04); border: 1px solid rgba(255, 255, 255, 0.08); }
  .sav-new { background: rgba(64, 186, 255, 0.12); border: 1px solid rgba(125, 237, 229, 0.35); }
  .sav-col-lbl { font-size: 6.8pt; color: #9eb0cc; font-weight: 600; }
  .sav-col-price { font-size: 13pt; font-weight: 800; margin: 2px 0; font-variant-numeric: tabular-nums; }
  .sav-old .sav-col-price { color: #f87171; text-decoration: line-through; }
  .sav-col-price span { font-size: 7.5pt; font-weight: 500; }
  .sav-col-note { font-size: 6.4pt; color: #9eb0cc; }
  .sav-arrow { font-size: 13pt; font-weight: 800; color: #7dede5; }

  /* ==================== PAGE 3: PRICING ==================== */
  .plans-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
  .plan-card {
    background: #0a1324;
    border: 1px solid rgba(255, 255, 255, 0.10);
    border-radius: 12px;
    padding: 11px 10px;
    display: flex;
    flex-direction: column;
  }
  .plan-card-hi {
    background: linear-gradient(180deg, rgba(64, 186, 255, 0.16) 0%, #0b162b 50%, #091224 100%);
    border: 1.5px solid #7dede5;
    box-shadow: 0 0 0 1px rgba(125, 237, 229, 0.18);
  }
  .plan-top-row { display: flex; align-items: center; justify-content: space-between; margin-bottom: 7px; }
  .plan-badge {
    font-size: 6.5pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: ${isRtl || lang === "ja" ? "0.01em" : "0.06em"};
    color: #c8f4ff;
    background: rgba(255, 255, 255, 0.08);
    padding: 2px 7px;
    border-radius: 999px;
  }
  .plan-badge-hi { background: linear-gradient(120deg, #7dede5, #40baff); color: #02101f; }
  .plan-disc { font-size: 7pt; font-weight: 800; color: #34d399; }
  .plan-title { font-size: 9.8pt; font-weight: 800; color: #ffffff; margin-bottom: 5px; }
  .plan-price-row {
    display: flex;
    align-items: baseline;
    gap: 6px;
    font-variant-numeric: tabular-nums;
    justify-content: ${isRtl ? "flex-end" : "flex-start"};
  }
  .plan-price { font-size: 16.5pt; font-weight: 800; color: #ffffff; letter-spacing: -0.02em; }
  .plan-card-hi .plan-price { color: #7dede5; }
  .plan-old { font-size: 7.8pt; color: #7889a6; text-decoration: line-through; }
  .plan-monthly { font-size: 7pt; color: #9eb0cc; margin: 2px 0 7px; }
  .plan-monthly strong { color: #c8f4ff; }
  .plan-sub { font-size: 7.2pt; color: #9eb0cc; line-height: 1.35; margin-bottom: 8px; min-height: 29px; }
  .plan-feats {
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 5px;
    padding-top: 7px;
    border-top: 1px solid rgba(255, 255, 255, 0.08);
  }
  .plan-feats li { display: flex; align-items: flex-start; gap: 5px; font-size: 7pt; color: #d6e2f5; line-height: 1.3; }
  .chk { color: #7dede5; font-weight: 800; flex-shrink: 0; }

  .price-table {
    width: 100%;
    border-collapse: separate;
    border-spacing: 0;
    border-radius: 11px;
    overflow: hidden;
    border: 1px solid rgba(255, 255, 255, 0.10);
    background: #091121;
    font-variant-numeric: tabular-nums;
  }
  .price-table th {
    text-align: ${isRtl ? "right" : "left"};
    padding: 10px 12px;
    font-size: 7.3pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: ${isRtl || lang === "ja" ? "0.01em" : "0.06em"};
    color: #9eb0cc;
    background: rgba(255, 255, 255, 0.04);
    border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  }
  .price-table td {
    padding: 10px 12px;
    font-size: 8.5pt;
    color: #e6eefc;
    border-bottom: 1px solid rgba(255, 255, 255, 0.06);
    vertical-align: middle;
  }
  .price-table tr:last-child td { border-bottom: none; }
  .price-table tr.tr-hi td { background: rgba(64, 186, 255, 0.09); }
  .td-strong { font-weight: 700; color: #ffffff; }
  .td-gold { color: #fbbf24; }
  .td-old { font-size: 7.3pt; color: #6d7d99; text-decoration: line-through; margin-inline-start: 5px; }
  .td-sub { font-size: 6.9pt; color: #8b9dba; margin-top: 1px; }
  .mini-pill {
    display: inline-block;
    margin-inline-start: 6px;
    font-size: 6.3pt;
    font-weight: 700;
    color: #02101f;
    background: #7dede5;
    padding: 1px 6px;
    border-radius: 999px;
    vertical-align: middle;
  }

  .adult-strip {
    margin-top: 15px;
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 13px 14px;
    border-radius: 12px;
    background: #0c1324;
    border: 1px solid rgba(244, 114, 182, 0.28);
  }
  .adult-thumb {
    width: 34mm;
    height: 19mm;
    border-radius: 8px;
    overflow: hidden;
    flex-shrink: 0;
    border: 1px solid rgba(255, 255, 255, 0.12);
  }
  .adult-thumb img { width: 100%; height: 100%; object-fit: cover; }
  .adult-title { display: flex; align-items: center; gap: 8px; margin-bottom: 4px; font-size: 9pt; color: #ffffff; }
  .adult-badge {
    font-size: 6.5pt;
    font-weight: 800;
    color: #f9a8d4;
    background: rgba(236, 72, 153, 0.18);
    border: 1px solid rgba(236, 72, 153, 0.4);
    padding: 2px 7px;
    border-radius: 999px;
  }
  .adult-desc { font-size: 7.6pt; color: #b4c3dc; line-height: 1.4; }
  .adult-desc strong { color: #f5f8ff; }

  .guarantees-bar { margin-top: auto; display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
  .g-item {
    padding: 9px 10px;
    border-radius: 10px;
    background: rgba(125, 237, 229, 0.06);
    border: 1px solid rgba(125, 237, 229, 0.18);
  }
  .g-title { font-size: 8pt; font-weight: 700; color: #7dede5; margin-bottom: 2px; }
  .g-sub { font-size: 6.9pt; color: #a9b9d4; line-height: 1.3; }

  /* ==================== PAGES 4..10: BOUQUET CARDS ==================== */
  .bq-page-body { gap: 9px; }
  .bq-page-banner {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 12px;
    padding-bottom: 6px;
    border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  }
  .bq-page-h2 { font-size: 13pt; font-weight: 800; color: #ffffff; letter-spacing: ${isRtl ? "0" : "-0.02em"}; }
  .bq-page-note {
    font-size: 7.1pt;
    color: #8fa3c2;
    text-align: ${isRtl ? "left" : "right"};
    max-width: 74mm;
  }
  .bq-stack { flex: 1; display: flex; flex-direction: column; justify-content: space-between; gap: 9px; }
  .bq-card {
    flex: 1;
    background: #0a1324;
    border: 1px solid rgba(255, 255, 255, 0.10);
    border-inline-start: 3.5px solid var(--bq-accent);
    border-radius: 12px;
    padding: 10px 12px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .bq-card-world {
    background: linear-gradient(135deg, rgba(245, 158, 11, 0.14) 0%, #0b1428 45%, rgba(64, 186, 255, 0.12) 100%);
    border: 1.2px solid rgba(251, 191, 36, 0.55);
    border-inline-start: 4px solid #fbbf24;
  }
  .bq-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 10px; margin-bottom: 7px; }
  .bq-title-wrap { display: flex; align-items: flex-start; gap: 9px; flex: 1; }
  .bq-code-pill {
    font-size: 7pt;
    font-weight: 800;
    letter-spacing: 0.08em;
    color: #03101f;
    background: var(--bq-accent);
    padding: 3px 8px;
    border-radius: 6px;
    white-space: nowrap;
    margin-top: 2px;
  }
  .bq-name { font-size: 11pt; font-weight: 800; color: #ffffff; line-height: 1.15; }
  .bq-tagline { font-size: 7.6pt; color: #a4b5d1; margin-top: 2px; line-height: 1.3; }
  .bq-metrics { display: flex; gap: 6px; flex-shrink: 0; }
  .bq-metric {
    background: rgba(255, 255, 255, 0.05);
    border: 1px solid rgba(255, 255, 255, 0.09);
    border-radius: 8px;
    padding: 4px 8px;
    text-align: center;
    min-width: 58px;
  }
  .bq-metric strong { display: block; font-size: 10pt; font-weight: 800; color: var(--bq-accent); line-height: 1.1; }
  .bq-metric span { display: block; font-size: 6pt; color: #8fa3c2; margin-top: 1px; }

  .bq-groups-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px 10px; margin-bottom: 7px; }
  .bq-group {
    background: rgba(4, 9, 20, 0.62);
    border: 1px solid rgba(255, 255, 255, 0.06);
    border-radius: 8px;
    padding: 6px 8px;
  }
  .bq-cat {
    font-size: 6.7pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: ${isRtl || lang === "ja" ? "0.02em" : "0.08em"};
    color: var(--bq-accent);
    margin-bottom: 2px;
  }
  .bq-ch { font-size: 7.4pt; color: #dce7f8; line-height: 1.34; text-align: left; }

  .bq-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    padding-top: 6px;
    border-top: 1px solid rgba(255, 255, 255, 0.07);
  }
  .bq-vod-wrap { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; flex: 1; }
  .bq-vod-lbl { font-size: 6.8pt; font-weight: 700; color: #8fa3c2; margin-inline-end: 2px; }
  .bq-vod-pill {
    font-size: 6.5pt;
    font-weight: 600;
    color: #c8f4ff;
    background: rgba(64, 186, 255, 0.10);
    border: 1px solid rgba(64, 186, 255, 0.22);
    padding: 1.5px 6px;
    border-radius: 4px;
  }
  .bq-price-mini { font-size: 6.9pt; font-weight: 700; color: #fbbf24; white-space: nowrap; font-variant-numeric: tabular-nums; }

  /* ==================== PAGE 11: FINAL PAGE ==================== */
  .two-col-top { display: grid; grid-template-columns: 0.92fr 1.08fr; gap: 10px; }
  .panel-box {
    background: #0a1324;
    border: 1px solid rgba(255, 255, 255, 0.10);
    border-radius: 12px;
    padding: 11px 12px;
  }
  .box-title { font-size: 10.3pt; font-weight: 800; color: #ffffff; margin-bottom: 8px; }
  .dev-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 6px; }
  .dev-pill {
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 8px;
    padding: 6px 8px;
  }
  .dev-name { font-size: 7.7pt; font-weight: 700; color: #f5f8ff; }
  .dev-sub { font-size: 6.7pt; color: #7dede5; }

  .steps-list { display: flex; flex-direction: column; gap: 7px; }
  .step-row { display: flex; align-items: flex-start; gap: 8px; }
  .step-num {
    width: 20px;
    height: 20px;
    border-radius: 999px;
    background: linear-gradient(120deg, #7dede5, #40baff);
    color: #02101f;
    font-size: 8.2pt;
    font-weight: 800;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    margin-top: 1px;
  }
  .step-row strong { display: block; font-size: 8.1pt; color: #ffffff; }
  .step-row p { font-size: 7.1pt; color: #a4b5d1; line-height: 1.32; }

  .test-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; }
  .test-card {
    background: #0a1324;
    border: 1px solid rgba(255, 255, 255, 0.09);
    border-radius: 10px;
    padding: 8px 10px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }
  .test-stars { font-size: 8pt; color: #fbbf24; letter-spacing: 0.08em; margin-bottom: 3px; }
  .test-quote { font-size: 7.1pt; color: #d6e2f5; line-height: 1.35; margin-bottom: 6px; }
  .test-author {
    display: flex;
    justify-content: space-between;
    font-size: 6.7pt;
    color: #8fa3c2;
    border-top: 1px solid rgba(255, 255, 255, 0.06);
    padding-top: 4px;
  }
  .test-author strong { color: #7dede5; }

  .faq-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 7px; }
  .faq-item {
    background: #091121;
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 9px;
    padding: 8px 10px;
  }
  .faq-q { font-size: 7.9pt; font-weight: 700; color: #c8f4ff; margin-bottom: 3px; }
  .faq-a { font-size: 7.1pt; color: #a9b9d4; line-height: 1.36; }

  .cta-footer-box {
    margin-top: auto;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 11px 14px;
    border-radius: 12px;
    background: linear-gradient(120deg, rgba(64, 186, 255, 0.16), rgba(125, 237, 229, 0.10));
    border: 1px solid rgba(125, 237, 229, 0.35);
  }
  .cta-left { display: flex; align-items: center; gap: 10px; }
  .cta-logo { width: 30px; height: 27px; }
  .cta-title { font-size: 9.8pt; font-weight: 800; color: #ffffff; }
  .cta-sub { font-size: 7.3pt; color: #b7c8e2; }
  .cta-links { text-align: ${isRtl ? "left" : "right"}; flex-shrink: 0; }
  .cta-link-pill {
    display: inline-block;
    font-size: 8.4pt;
    font-weight: 800;
    color: #02101f;
    background: linear-gradient(120deg, #c8f4ff, #7dede5, #40baff);
    padding: 5px 12px;
    border-radius: 999px;
  }
  .cta-link-sub { font-size: 6.8pt; color: #c8f4ff; margin-top: 3px; }
</style>
</head>
<body>
  ${page1}
  ${page2}
  ${page3}
  ${bouquetPagesHtml}
  ${page11}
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
  throw new Error("Neither Chrome nor Edge was found on this system.");
}

const requestedArg = (process.argv[2] || "fr").toLowerCase();
const langsToBuild =
  requestedArg === "all"
    ? ALL_LANGS
    : requestedArg.split(",").map((l) => l.trim()).filter((l) => I18N[l]);

if (langsToBuild.length === 0) {
  console.error(`Unknown language(s): ${requestedArg}. Valid: ${ALL_LANGS.join(", ")} or all`);
  process.exit(1);
}

fs.mkdirSync(OUTPUT_DIR, { recursive: true });
const chromePath = findChrome();

for (const lang of langsToBuild) {
  const htmlPath = path.join(OUTPUT_DIR, `Catalogue-ApazPlayer-${lang.toUpperCase()}.html`);
  const pdfPath = path.join(OUTPUT_DIR, `Catalogue-ApazPlayer-${lang.toUpperCase()}.pdf`);

  const html = buildHtmlForLang(lang);
  fs.writeFileSync(htmlPath, html, "utf8");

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

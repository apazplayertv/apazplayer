import type { PanelLang } from "./i18n";
import { VIP_BOUQUETS, type VipBouquet } from "./vip-catalog";

export interface DynamicChannelGroup {
  dot: "sport" | "cine" | "general" | "kids";
  label: string;
  sub: string;
  items: string[];
  hiCount: number;
}

export interface ResolvedCountryCatalogue {
  /** 2-letter uppercase ISO country code (e.g. "SA", "YE", "BW", "MX", "JP") or bouquet fallback */
  countryCode: string | null;
  /** Real bouquet ID in VIP_BOUQUETS */
  bouquetId: string;
  /** Localized display title (e.g. "Botswana", "Arabie saoudite", "日本") */
  displayTitle: string;
  /** Lowercase ISO-2 flag codes to display (e.g. ["fr", "be", "ch"] or ["bw"]) */
  flagCodes: string[];
  /** 4 curated channel groups with flagship local channels */
  groups: DynamicChannelGroup[];
  /** Number of Live packages / VOD categories (from VIP_BOUQUETS) */
  packagesCount: number;
  vodCount: number;
}

/**
 * Complete ISO-2 country code -> bouquet ID mapping across all 21 upstream bouquets.
 * Guarantees every visitor from ANY country gets a coherent regional lineup.
 */
const COUNTRY_TO_BOUQUET: Record<string, string> = {
  // Francophone Europe
  FR: "france", MC: "france", LU: "france",
  BE: "france", CH: "france",

  // Benelux
  NL: "benelux",

  // UK & Ireland
  GB: "uk", UK: "uk", IE: "uk", GG: "uk", JE: "uk", IM: "uk",

  // North America
  US: "usa", PR: "usa",
  CA: "canada",

  // Australia, New Zealand & Oceania
  AU: "oceania", NZ: "oceania", FJ: "oceania", PG: "oceania", WS: "oceania",

  // Spain & Latin America
  ES: "spain", AD: "spain",
  MX: "latam", AR: "latam", CL: "latam", CO: "latam", PE: "latam",
  UY: "latam", PY: "latam", BO: "latam", EC: "latam", VE: "latam",
  CR: "latam", PA: "latam", GT: "latam", HN: "latam", SV: "latam",
  NI: "latam", DO: "latam", CU: "latam",

  // Portugal & Brazil
  PT: "portugal",
  BR: "brazil",

  // Italy
  IT: "italy", SM: "italy", VA: "italy",

  // DACH
  DE: "germany", AT: "germany", LI: "germany",

  // Nordic
  SE: "nordic", NO: "nordic", DK: "nordic", FI: "nordic", IS: "nordic",

  // Eastern Europe & Balkans
  PL: "eastern_europe", CZ: "eastern_europe", SK: "eastern_europe",
  HU: "eastern_europe", RO: "eastern_europe", BG: "eastern_europe",
  HR: "eastern_europe", SI: "eastern_europe", RS: "eastern_europe",
  BA: "eastern_europe", ME: "eastern_europe", MK: "eastern_europe",
  AL: "eastern_europe", GR: "eastern_europe", CY: "eastern_europe",
  RU: "eastern_europe", UA: "eastern_europe", BY: "eastern_europe",
  MD: "eastern_europe", KZ: "eastern_europe", UZ: "eastern_europe",
  GE: "eastern_europe", AM: "eastern_europe", AZ: "eastern_europe",
  EE: "eastern_europe", LV: "eastern_europe", LT: "eastern_europe",

  // Turkey
  TR: "turkey",

  // Maghreb
  MA: "maghreb", DZ: "maghreb", TN: "maghreb", LY: "maghreb", MR: "maghreb",

  // Middle East (Gulf + Levant + Yemen + Iraq + Egypt)
  SA: "middle_east", AE: "middle_east", QA: "middle_east", KW: "middle_east",
  BH: "middle_east", OM: "middle_east", YE: "middle_east", IQ: "middle_east",
  JO: "middle_east", LB: "middle_east", SY: "middle_east", PS: "middle_east",
  EG: "middle_east", SD: "middle_east", IL: "middle_east",

  // Sub-Saharan Africa (including Botswana, South Africa, Nigeria, Kenya, etc.)
  BW: "africa", ZA: "africa", NA: "africa", ZM: "africa", ZW: "africa",
  MZ: "africa", AO: "africa", MW: "africa", LS: "africa", SZ: "africa",
  NG: "africa", GH: "africa", KE: "africa", TZ: "africa", UG: "africa",
  RW: "africa", BI: "africa", ET: "africa", SO: "africa", DJ: "africa",
  SN: "africa", CI: "africa", ML: "africa", BF: "africa", TG: "africa",
  BJ: "africa", NE: "africa", GN: "africa", CM: "africa", GA: "africa",
  CG: "africa", CD: "africa", TD: "africa", CF: "africa", GQ: "africa",
  MG: "africa", MU: "africa", SC: "africa", CV: "africa",

  // South Asia
  IN: "south_asia", PK: "south_asia", BD: "south_asia", LK: "south_asia",
  NP: "south_asia", MV: "south_asia",

  // East & Southeast Asia
  JP: "asia", CN: "asia", HK: "asia", MO: "asia", TW: "asia",
  KR: "asia", SG: "asia", MY: "asia", TH: "asia", ID: "asia",
  PH: "asia", VN: "asia", KH: "asia", LA: "asia", MM: "asia",
};

const LANG_DEFAULT_BOUQUET: Record<PanelLang, string> = {
  fr: "france",
  en: "uk",
  es: "spain",
  pt: "portugal",
  ar: "middle_east",
  ja: "asia",
  zh: "asia",
  ru: "eastern_europe",
  de: "germany",
  it: "italy",
  nl: "benelux",
  pl: "eastern_europe",
  tr: "turkey",
};

interface ChannelOverride {
  flagCodes?: string[];
  sport?: string[];
  cine?: string[];
  general?: string[];
  kids?: string[];
  sportSub?: string;
}

/**
 * Country-specific flagship channel overrides so visitors from any major or
 * distinctive market see the EXACT channels they recognize instantly.
 */
const COUNTRY_OVERRIDES: Record<string, ChannelOverride> = {
  SA: {
    sportSub: "Roshn League · UCL · F1 · 4K",
    sport: ["SSC Sports 1-5", "beIN Sports 1-8", "beIN Sports 4K / 8K", "AD Sports 1-4", "Al Kass 1-4", "Dubai Sports", "UFC / Boxing PPV"],
    cine: ["Shahid VIP", "OSN Movies", "MBC 2 · Max", "MBC Action", "Rotana Cinema", "beIN Movies 1-4", "Box Office 24/7"],
    general: ["MBC 1 · 3 · 4 · 5", "Al Saudiya", "SBC HD", "Rotana Khalijiah", "MBC Drama", "Dubai TV", "Abu Dhabi TV"],
    kids: ["Al Arabiya", "Al Ekhbariya", "Al Jazeera", "Nat Geo Abu Dhabi", "Spacetoon", "MBC 3", "Cartoon Network AR"],
  },
  YE: {
    sportSub: "Football · UCL · Gulf · 4K",
    sport: ["beIN Sports 1-8", "beIN Sports 4K / 8K", "SSC Sports 1-5", "AD Sports 1-4", "Al Kass 1-4", "Dubai Sports", "UFC / Boxing PPV"],
    cine: ["Shahid VIP", "MBC 2 · Max", "MBC Action", "Rotana Cinema", "OSN Movies", "beIN Movies 1-4", "Box Office 24/7"],
    general: ["Yemen TV", "Suhail TV", "Al Mahriah", "Belqees TV", "MBC 1 · 3 · 4", "MBC Drama", "Al Saudiya"],
    kids: ["Al Jazeera", "Al Arabiya", "Sky News Arabia", "Nat Geo Abu Dhabi", "Spacetoon", "MBC 3", "Baraem · Jeem"],
  },
  AE: {
    sportSub: "UCL · F1 · Premier League · 4K",
    sport: ["AD Sports 1-4", "beIN Sports 1-8", "beIN Sports 4K / 8K", "SSC Sports 1-5", "Dubai Sports", "StarzPlay Sports", "UFC / F1 PPV"],
    cine: ["OSN Movies", "Shahid VIP", "MBC 2 · Max", "MBC Action", "FOX Movies", "beIN Movies 1-4", "Box Office 24/7"],
    general: ["Dubai TV", "Abu Dhabi TV", "MBC 1 · 4 · 5", "Sama Dubai", "Sharjah TV", "Al Emarat", "MBC Drama"],
    kids: ["Sky News Arabia", "Al Arabiya", "Al Jazeera", "Nat Geo Abu Dhabi", "Spacetoon", "MBC 3", "Cartoon Network AR"],
  },
  MA: {
    sportSub: "Botola · UCL · CAN · 4K",
    sport: ["Arryadia (TNT)", "beIN Sports 1-8", "beIN Sports 4K / 8K", "SSC Sports 1-5", "Canal+ Foot", "RMC Sport 1-2", "UFC / Boxing PPV"],
    cine: ["Shahid VIP", "MBC 2 · Max", "Rotana Cinema", "beIN Movies", "Canal+ Cinéma", "OSN Movies", "Box Office 24/7"],
    general: ["2M Maroc", "Al Aoula", "Medi1 TV", "Al Maghribia", "MBC 5", "MBC 1 · Drama", "TF1 · M6 (FR)"],
    kids: ["Al Jazeera", "Al Arabiya", "France 24", "Nat Geo Abu Dhabi", "Spacetoon", "MBC 3", "Gulli · Disney"],
  },
  DZ: {
    sportSub: "Ligue 1 DZ · UCL · CAN · 4K",
    sport: ["ENTV Programme Nat.", "beIN Sports 1-8", "beIN Sports 4K / 8K", "SSC Sports 1-5", "Canal+ Foot", "RMC Sport 1-2", "UFC / Boxing PPV"],
    cine: ["Shahid VIP", "MBC 2 · Max", "Rotana Cinema", "Canal+ Cinéma", "beIN Movies", "OSN Movies", "Box Office 24/7"],
    general: ["Echourouk TV", "Ennahar TV", "El Bilad", "Samira TV", "Canal Algérie", "MBC 5", "TF1 · M6 (FR)"],
    kids: ["Al Jazeera", "Al Arabiya", "France 24", "Nat Geo Abu Dhabi", "Spacetoon", "MBC 3", "Disney · Gulli"],
  },
  BW: {
    sportSub: "Rugby · Premier League · Cricket",
    sport: ["SuperSport Premier League", "SuperSport Rugby", "SuperSport Grandstand", "SuperSport Cricket", "SuperSport Football", "Sky Sports Main", "UFC / Boxing PPV"],
    cine: ["M-Net Movies 1-4", "M-Net HD", "HBO", "Showtime", "Mzansi Magic", "Africa Magic", "Box Office 24/7"],
    general: ["BTV (Botswana TV)", "DStv Showcase", "e.tv", "SABC 1 · 2 · 3", "BBC One & Two", "ITV · Sky Atlantic", "KyKNET"],
    kids: ["eNCA · SABC News", "BBC News · CNN", "National Geographic", "Discovery Channel", "Cartoon Network", "Nickelodeon", "Disney Channel"],
  },
  ZA: {
    sportSub: "Springboks · Rugby · PL · Cricket",
    sport: ["SuperSport Rugby", "SuperSport Grandstand", "SuperSport Premier League", "SuperSport Cricket", "SuperSport Motorsport", "Sky Sports Main", "UFC / Boxing PPV"],
    cine: ["M-Net HD", "M-Net Movies 1-4", "Mzansi Magic", "HBO", "Showtime", "Studio Universal", "Box Office 24/7"],
    general: ["SABC 1 · 2 · 3", "e.tv", "kykNET", "1Magic", "Moja Love", "BBC One & Two", "Sky Atlantic"],
    kids: ["eNCA", "SABC News", "CNN · BBC News", "National Geographic", "Discovery Channel", "Cartoon Network", "Disney · Nick"],
  },
  NG: {
    sportSub: "Premier League · UCL · AFCON",
    sport: ["SuperSport Premier League", "SuperSport Football", "SuperSport LaLiga", "SuperSport Variety", "beIN Sports", "TNT Sports 1-4", "UFC / Boxing PPV"],
    cine: ["Africa Magic Showcase", "Africa Magic Epic", "Africa Magic Urban", "M-Net Movies", "HBO", "Rok Studios", "Box Office 24/7"],
    general: ["Channels TV", "AIT", "Silverbird TV", "TVC Entertainment", "Wazobia Max", "BBC One", "NTA International"],
    kids: ["Arise News", "Channels 24", "CNN · BBC News", "National Geographic", "Discovery", "Cartoon Network", "Nickelodeon"],
  },
  KE: {
    sportSub: "Premier League · Rugby · Athletics",
    sport: ["SuperSport Premier League", "SuperSport Rugby", "SuperSport Football", "SuperSport Athletics", "TNT Sports 1-4", "Sky Sports Main", "UFC / Boxing PPV"],
    cine: ["Maisha Magic East", "M-Net Movies", "Pearl Magic", "HBO", "Showtime", "Africa Magic", "Box Office 24/7"],
    general: ["Citizen TV", "KTN Home", "NTV Kenya", "KBC Channel 1", "Inooro TV", "Ramogi TV", "BBC One"],
    kids: ["KTN News", "CNN · BBC News", "Al Jazeera", "National Geographic", "Discovery", "Cartoon Network", "Nickelodeon"],
  },
  AU: {
    sportSub: "Rugby · AFL · NRL · Cricket · F1",
    sport: ["Stan Sport (Rugby AU)", "Fox Sports / Kayo", "Fox League (NRL)", "Fox Footy (AFL)", "Fox Cricket", "Sky Sports Main", "ESPN AU · UFC PPV"],
    cine: ["Foxtel Movies", "HBO · Max", "Showtime", "Paramount+", "Disney+", "Sky Cinema", "Box Office 24/7"],
    general: ["Seven · 7mate", "Nine · 9Gem", "Network 10", "ABC Australia", "SBS HD", "BBC One & Two", "Sky Atlantic"],
    kids: ["Sky News AU", "ABC News", "BBC News · CNN", "National Geographic", "Discovery", "ABC Kids", "Cartoon Network"],
  },
  NZ: {
    sportSub: "All Blacks · Rugby · Cricket · PL",
    sport: ["Sky Sport NZ 1-9", "Sky Sport Rugby", "Stan Sport (Rugby)", "Fox Sports AU", "TNT Sports 1-4", "ESPN", "UFC / Boxing PPV"],
    cine: ["Sky Movies Premiere", "Sky Movies Action", "HBO · Max", "Showtime", "Paramount+", "Rialto", "Box Office 24/7"],
    general: ["TVNZ 1 & 2", "Three NZ", "Prime / Sky Open", "Maori TV", "Seven · Nine (AU)", "BBC One & Two", "Sky Atlantic"],
    kids: ["Newshub · 1News", "Sky News", "BBC News · CNN", "National Geographic", "Discovery", "Nickelodeon", "Cartoon Network"],
  },
  MX: {
    sportSub: "Liga MX · NFL · UCL · Boxeo · F1",
    sport: ["TUDN (MX)", "Fox Sports MX 1-3", "ESPN 1-4 MX", "Claro Sports", "Azteca Deportes", "Sky Sports MX", "UFC / Boxeo PPV"],
    cine: ["HBO", "Warner TV", "Star Channel", "Cinemax", "AXN · Syfy", "Golden Premier", "Cine 24/7 4K"],
    general: ["Las Estrellas (2)", "Canal 5 · Canal 9", "Azteca Uno & 7", "Imagen TV", "Telemundo", "Univision", "Foro TV"],
    kids: ["Milenio TV", "CNN en Español", "N+ / Foro TV", "National Geographic", "Discovery Channel", "Cartoon Network", "Disney Channel"],
  },
  BR: {
    sportSub: "Brasileirão · Libertadores · F1",
    sport: ["SporTV 1-3", "Premiere Clubes", "ESPN 1-4 BR", "TNT Sports BR", "CazéTV", "BandSports", "Combate / UFC PPV"],
    cine: ["Telecine Premium", "Telecine Action", "HBO · Max", "Megapix", "Warner TV", "AXN · Space", "Cinema 24/7 4K"],
    general: ["Globo 4K", "SBT", "Record TV", "Band", "RedeTV!", "GNT", "Multishow"],
    kids: ["GloboNews", "CNN Brasil", "BandNews", "National Geographic", "Discovery", "Gloob · Disney", "Cartoon Network"],
  },
  AR: {
    sportSub: "Liga Profesional · Libertadores · F1",
    sport: ["TyC Sports", "ESPN Premium AR", "TNT Sports AR", "Fox Sports AR", "DSports", "DeporTV", "UFC / Boxeo PPV"],
    cine: ["HBO", "Space", "Warner TV", "Star Channel", "Cine.ar", "AXN · TCM", "Cine 24/7 4K"],
    general: ["Telefe", "El Trece", "América TV", "El Nueve", "TV Pública", "Net TV", "Ciudad Magazine"],
    kids: ["TN Todo Noticias", "C5N · LN+", "A24", "National Geographic", "Discovery", "Pakapaka", "Cartoon Network"],
  },
  FR: {
    flagCodes: ["fr", "be", "ch"],
    sportSub: "Foot · Rugby · F1 · NBA · UFC",
    sport: ["Canal+ Foot", "Canal+ Sport 360", "beIN Sports 1-3 & Max", "DAZN Ligue 1", "RMC Sport 1 & 2", "Eurosport 1 & 2", "Rugby+ / Top 14"],
    cine: ["Canal+", "Canal+ Cinéma(s)", "Canal+ Box Office", "Canal+ Grand Écran", "OCS", "Ciné+ Premier", "Ciné 24/7 4K"],
    general: ["TF1 4K", "France 2 · 3 · 5", "M6 · W9 · 6ter", "Arte · TMC · TFX", "RTL9", "RTBF La Une (BE)", "RTS 1 & 2 (CH)"],
    kids: ["BFM TV · CNews", "LCI · France Info", "National Geographic", "Discovery", "Planète+", "Disney Channel", "Gulli · Canal J"],
  },
  BE: {
    flagCodes: ["be", "fr"],
    sportSub: "Pro League · UCL · F1 · Cyclisme",
    sport: ["DAZN Pro League", "Play Sports 1-6", "Sporza", "VOO Sport World", "Canal+ Foot", "beIN Sports", "Eurosport 1 & 2"],
    cine: ["Be 1 · Be Ciné", "Canal+ Cinéma(s)", "OCS", "Ciné+ Premier", "Film1 Premiere", "Warner TV", "Ciné 24/7 4K"],
    general: ["RTBF La Une", "RTL-TVI · Club RTL", "Tipik", "VRT 1 · Canvas", "VTM 1-4", "TF1 4K", "M6 · France 2"],
    kids: ["LN24 · RTL Info", "VRT NWS", "National Geographic", "Discovery", "Ketnet", "Disney Channel", "Nickelodeon"],
  },
  NL: {
    flagCodes: ["nl", "be"],
    sportSub: "Eredivisie · F1 · UCL · Darts",
    sport: ["Ziggo Sport 1-6", "ESPN 1-4 NL", "Viaplay Sports", "Eurosport 1 & 2", "F1 TV Pro", "DAZN Pro League", "NBA & UFC PPV"],
    cine: ["Film1 Premiere", "Film1 Action", "Film1 Drama", "Star Channel", "Paramount Network", "FilmBox", "Cinema 24/7 4K"],
    general: ["NPO 1 · 2 · 3", "RTL 4 · 5 · 7 · 8", "SBS6 · Veronica", "NET5", "VRT 1 (BE)", "Canvas (BE)", "VTM 1-4 (BE)"],
    kids: ["NOS Journaal", "RTL Z", "National Geographic", "Discovery Channel", "History", "Disney Channel", "Cartoon Network"],
  },
  CH: {
    flagCodes: ["ch", "fr", "de", "it"],
    sportSub: "Super League · UCL · Ski · F1",
    sport: ["blue Sport 1-10", "SRF Sport", "RTS Sport", "RSI Sport", "Canal+ Foot", "DAZN", "Sky Sport F1"],
    cine: ["Canal+ Cinéma", "Sky Cinema", "OCS", "Ciné+ Premier", "Warner TV", "SRF Zwei", "Cinema 24/7 4K"],
    general: ["RTS 1 & 2", "SRF 1 & Zwei", "RSI LA 1 & 2", "3+ · 4+", "TF1 4K", "ARD · ZDF", "Rai 1 · Canale 5"],
    kids: ["RTS Info", "SRF Info", "National Geographic", "Discovery", "KiKA", "Disney Channel", "Cartoon Network"],
  },
  JP: {
    sportSub: "野球・サッカー・ラグビー・F1",
    sport: ["DAZN Japan", "J SPORTS 1-4", "WOWOW ライブ", "スカパー！サッカー", "ゴルフネットワーク", "GAORA SPORTS", "UFC / F1 Live"],
    cine: ["WOWOW シネマ", "WOWOW プライム", "スターチャンネル", "日本映画専門ch", "東映チャンネル", "AT-X（アニメ）", "アニマックス"],
    general: ["NHK 総合・Eテレ", "NHK BS / BS4K", "日本テレビ", "テレビ朝日", "TBS テレビ", "テレビ東京", "フジテレビ"],
    kids: ["NHK World", "日テレNEWS24", "TBS NEWS", "ナショナル ジオグラフィック", "ディスカバリーch", "ディズニーch", "カートゥーン NW"],
  },
  GB: {
    sportSub: "Premier League · UCL · F1 · Rugby",
    sport: ["Sky Sports Main & PL", "Sky Sports F1", "TNT Sports 1-4", "Sky Sports Football", "Eurosport 1-2 UK", "Racing TV", "UFC / Boxing PPV"],
    cine: ["Sky Cinema Premiere", "Sky Cinema Action", "Sky Cinema Hits", "Film4", "HBO", "MGM+", "Box Office 24/7"],
    general: ["BBC One & Two", "ITV 1-4", "Channel 4 & 5", "Sky Showcase", "Sky Atlantic", "Sky Max", "Dave · Gold · E4"],
    kids: ["Sky News", "BBC News", "National Geographic", "Discovery UK", "History", "CBeebies · CBBC", "Cartoon Network"],
  },
  US: {
    sportSub: "NFL · NBA · MLB · NHL · UFC",
    sport: ["ESPN 1 & 2", "Fox Sports 1 & 2", "NFL RedZone", "NBA TV", "MLB Network", "CBS Sports", "UFC / Boxing PPV"],
    cine: ["HBO & HBO2", "Showtime", "Starz", "Cinemax", "MGM+", "TCM", "Box Office 24/7"],
    general: ["NBC · CBS · ABC", "FOX", "TNT · TBS · USA", "FX · AMC", "Bravo · HGTV", "Comedy Central", "Paramount"],
    kids: ["CNN · Fox News", "MSNBC · CNBC", "National Geographic", "Discovery", "History", "Disney Channel", "Cartoon Network"],
  },
  IN: {
    sportSub: "IPL · Cricket · Football · F1",
    sport: ["Star Sports 1-3", "Sony Sports 1-5", "JioCinema Sports", "DD Sports", "Eurosport IN", "FanCode", "Cricket & UFC PPV"],
    cine: ["Sony Max", "Star Gold", "Zee Cinema", "&pictures", "HBO", "Colors Cineplex", "Bollywood 24/7"],
    general: ["Star Plus", "Sony TV", "Zee TV", "Colors TV", "SAB TV", "Sun TV", "Star Vijay"],
    kids: ["Aaj Tak · NDTV", "Republic World", "National Geographic", "Discovery IN", "History TV18", "Pogo · Hungama", "Cartoon Network"],
  },
};

function getLocalizedCountryName(cc: string, lang: PanelLang): string {
  try {
    const locale = lang === "zh" ? "zh-CN" : lang === "pt" ? "pt-BR" : lang;
    const dn = new Intl.DisplayNames([locale], { type: "region" });
    return dn.of(cc) || cc;
  } catch {
    return cc;
  }
}

const CAT_LABELS: Record<PanelLang, { sport: string; cine: string; general: string; kids: string; sportSub: string; cineSub: string; genSub: string; kidsSub: string }> = {
  fr: { sport: "Sport Live & PPV", cine: "Cinéma & Séries", general: "Généralistes & TV", kids: "Infos, Docs & Jeunesse", sportSub: "Foot · Rugby · F1 · UFC", cineSub: "Exclusivités & 24/7", genSub: "HD & 4K", kidsSub: "100 % Familial" },
  en: { sport: "Live Sports & PPV", cine: "Cinema & Series", general: "Entertainment & TV", kids: "News, Docs & Kids", sportSub: "Live HD & 60 FPS", cineSub: "Blockbusters & 24/7", genSub: "HD & 4K", kidsSub: "100% Family-Safe" },
  es: { sport: "Deportes Live & PPV", cine: "Cine y Series", general: "Generales y TV", kids: "Noticias, Docs e Infantil", sportSub: "En vivo 60 FPS", cineSub: "Estrenos & 24/7", genSub: "HD & 4K", kidsSub: "100 % Familiar" },
  pt: { sport: "Esportes Live & PPV", cine: "Cinema e Séries", general: "Gerais e TV", kids: "Notícias, Docs e Kids", sportSub: "Ao vivo 60 FPS", cineSub: "Estreias & 24/7", genSub: "HD & 4K", kidsSub: "100% Familiar" },
  ar: { sport: "الرياضة المباشرة", cine: "الأفلام والمسلسلات", general: "القنوات العامة", kids: "الأخبار والوثائقيات والأطفال", sportSub: "مباشر 60 FPS", cineSub: "حصري 24/7", genSub: "HD & 4K", kidsSub: "عائلية 100%" },
  ja: { sport: "スポーツ・PPV", cine: "映画・ドラマ", general: "総合・地上波", kids: "ニュース・キッズ", sportSub: "生中継 60 FPS", cineSub: "24/7 配信", genSub: "HD & 4K", kidsSub: "家族安心" },
  zh: { sport: "体育直播与 PPV", cine: "电影与剧集", general: "综合频道", kids: "新闻、纪录与少儿", sportSub: "60 FPS 直播", cineSub: "24/7 院线", genSub: "HD & 4K", kidsSub: "家庭安全" },
  ru: { sport: "Спорт Live и PPV", cine: "Кино и сериалы", general: "Основные каналы", kids: "Новости, док. и детям", sportSub: "60 FPS Live", cineSub: "Премьеры 24/7", genSub: "HD & 4K", kidsSub: "100% семейный" },
  de: { sport: "Live-Sport & PPV", cine: "Kino & Serien", general: "Vollprogramme", kids: "News, Dokus & Kinder", sportSub: "Live 60 FPS", cineSub: "Blockbuster 24/7", genSub: "HD & 4K", kidsSub: "100 % Familie" },
  it: { sport: "Sport Live & PPV", cine: "Cinema e Serie", general: "Generalisti", kids: "News, Doc e Bambini", sportSub: "Live 60 FPS", cineSub: "Anteprime 24/7", genSub: "HD & 4K", kidsSub: "100% Famiglia" },
  nl: { sport: "Live Sport & PPV", cine: "Film & Series", general: "Algemene Zenders", kids: "Nieuws, Docu & Kids", sportSub: "Live 60 FPS", cineSub: "24/7 Bioscoop", genSub: "HD & 4K", kidsSub: "100% Gezin" },
  pl: { sport: "Sport na żywo i PPV", cine: "Kino i Seriale", general: "Kanały Ogólne", kids: "News, Dokument i Dzieci", sportSub: "Live 60 FPS", cineSub: "Premiery 24/7", genSub: "HD & 4K", kidsSub: "100% Rodzinny" },
  tr: { sport: "Canlı Spor & PPV", cine: "Sinema & Dizi", general: "Ulusal Kanallar", kids: "Haber, Belgesel & Çocuk", sportSub: "Canlı 60 FPS", cineSub: "24/7 Sinema", genSub: "HD & 4K", kidsSub: "%100 Aile" },
};

function findBouquet(id: string): VipBouquet {
  return VIP_BOUQUETS.find((b) => b.id === id) || VIP_BOUQUETS[0];
}

export function resolveCountryCatalogue(params: {
  countryCode?: string | null;
  bouquetIdOverride?: string | null;
  lang: PanelLang;
}): ResolvedCountryCatalogue {
  const { lang } = params;
  const labels = CAT_LABELS[lang] || CAT_LABELS.en;
  const rawCc = (params.countryCode || "").trim().toUpperCase();
  const validCc = /^[A-Z]{2}$/.test(rawCc) ? rawCc : null;

  // 1. If user manually picked a bouquet/country via the expat switcher
  if (params.bouquetIdOverride) {
    const ovId = params.bouquetIdOverride;
    if (ovId.startsWith("cc:")) {
      const cc = ovId.slice(3).toUpperCase();
      if (/^[A-Z]{2}$/.test(cc)) {
        return resolveCountryCatalogue({ countryCode: cc, lang });
      }
    }
    const bq = findBouquet(ovId);
    return {
      countryCode: validCc,
      bouquetId: bq.id,
      displayTitle: bq.name[lang] || bq.name.en || bq.name.fr,
      flagCodes: bq.flagCodes.slice(0, 4),
      packagesCount: bq.packagesCount,
      vodCount: bq.vodCount,
      groups: [
        { dot: "sport", label: labels.sport, sub: labels.sportSub, items: bq.channelGroups[1]?.channels.slice(0, 9) || [], hiCount: 3 },
        { dot: "cine", label: labels.cine, sub: labels.cineSub, items: bq.channelGroups[2]?.channels.slice(0, 9) || [], hiCount: 3 },
        { dot: "general", label: labels.general, sub: labels.genSub, items: bq.channelGroups[0]?.channels.slice(0, 9) || [], hiCount: 3 },
        { dot: "kids", label: labels.kids, sub: labels.kidsSub, items: bq.channelGroups[3]?.channels.slice(0, 9) || [], hiCount: 2 },
      ],
    };
  }

  // 2. Auto-detect from visitor ISO country code
  const bouquetId = (validCc && COUNTRY_TO_BOUQUET[validCc]) || LANG_DEFAULT_BOUQUET[lang] || "france";
  const bq = findBouquet(bouquetId);
  const override = validCc ? COUNTRY_OVERRIDES[validCc] : undefined;

  const flagCodes = override?.flagCodes || (validCc ? [validCc.toLowerCase()] : bq.flagCodes.slice(0, 4));
  const displayTitle = override?.flagCodes && override.flagCodes.length > 1
    ? bq.name[lang] || bq.name.en || bq.name.fr
    : validCc
      ? getLocalizedCountryName(validCc, lang)
      : bq.name[lang] || bq.name.en || bq.name.fr;

  const sportItems = override?.sport || bq.channelGroups[1]?.channels.slice(0, 9) || [];
  const cineItems = override?.cine || bq.channelGroups[2]?.channels.slice(0, 9) || [];
  const generalItems = override?.general || bq.channelGroups[0]?.channels.slice(0, 9) || [];
  const kidsItems = override?.kids || bq.channelGroups[3]?.channels.slice(0, 9) || [];

  return {
    countryCode: validCc,
    bouquetId: bq.id,
    displayTitle,
    flagCodes,
    packagesCount: bq.packagesCount,
    vodCount: bq.vodCount,
    groups: [
      { dot: "sport", label: labels.sport, sub: override?.sportSub || labels.sportSub, items: sportItems, hiCount: 3 },
      { dot: "cine", label: labels.cine, sub: labels.cineSub, items: cineItems, hiCount: 3 },
      { dot: "general", label: labels.general, sub: labels.genSub, items: generalItems, hiCount: 3 },
      { dot: "kids", label: labels.kids, sub: labels.kidsSub, items: kidsItems, hiCount: 2 },
    ],
  };
}

/** Curated list of bouquets & popular expat countries for the 1-click switcher */
export function getSelectableCatalogues(lang: PanelLang): Array<{ value: string; label: string; flag: string }> {
  const fromBouquets = VIP_BOUQUETS.map((b) => ({
    value: b.id,
    label: b.name[lang] || b.name.en || b.name.fr,
    flag: b.flag,
  }));
  const featuredCountries: Array<{ cc: string; flag: string }> = [
    { cc: "SA", flag: "🇸🇦" },
    { cc: "YE", flag: "🇾🇪" },
    { cc: "BW", flag: "🇧🇼" },
    { cc: "ZA", flag: "🇿🇦" },
    { cc: "NG", flag: "🇳🇬" },
    { cc: "MX", flag: "🇲🇽" },
    { cc: "BR", flag: "🇧🇷" },
    { cc: "AR", flag: "🇦🇷" },
    { cc: "AU", flag: "🇦🇺" },
    { cc: "NZ", flag: "🇳🇿" },
    { cc: "JP", flag: "🇯🇵" },
    { cc: "IN", flag: "🇮🇳" },
    { cc: "NL", flag: "🇳🇱" },
    { cc: "BE", flag: "🇧🇪" },
    { cc: "CH", flag: "🇨🇭" },
    { cc: "MA", flag: "🇲🇦" },
    { cc: "DZ", flag: "🇩🇿" },
  ];
  return [
    ...fromBouquets,
    ...featuredCountries.map((c) => ({
      value: `cc:${c.cc}`,
      label: getLocalizedCountryName(c.cc, lang),
      flag: c.flag,
    })),
  ];
}

"use client";

import React, { useMemo } from "react";
import { VipFeaturedReleasesStrip } from "@/components/VipFeaturedReleasesStrip";
import { VipSetupShowcaseStrip } from "@/components/VipSetupShowcaseStrip";
import { Check, Globe2, Lock, ShieldCheck, Sparkles, Tv } from "lucide-react";
import type { PanelLang } from "@/lib/i18n";
import {
  formatCatalogueLocalPrice,
  resolveCatalogueCurrency,
} from "@/lib/local-currency";
import {
  getChristmasFlashSaleStatus,
  PORTAL_MULTI_PACKS,
  CHRISTMAS_FLASH_PRICES,
  YEAR_END_SOFT_PRICES,
  type PortalMultiPackCode,
} from "@/lib/portal-packs";
import {
  getSelectableCatalogues,
  resolveCountryCatalogue,
} from "@/lib/vip-country-catalogue";

interface VipDynamicCatalogueProps {
  lang: PanelLang;
  countryCode?: string | null;
  page: 1 | 2 | 3;
  bouquetOverride?: string | null;
  onBouquetOverrideChange?: (value: string | null) => void;
  onGoToPage?: (page: 1 | 2 | 3) => void;
  onSelectPack?: (code: PortalMultiPackCode) => void;
  compact?: boolean;
}

const STREAMING_LOGOS = [
  { src: "/vip/logos/netflix.svg", alt: "Netflix", inv: false, lg: false },
  { src: "/vip/logos/disney.svg", alt: "Disney+", inv: true, lg: true },
  { src: "/vip/logos/prime.svg", alt: "Prime Video", inv: true, lg: true },
  { src: "/vip/logos/appletv.svg", alt: "Apple TV+", inv: true, lg: false },
  { src: "/vip/logos/hbomax.svg", alt: "HBO Max", inv: false, lg: false },
  { src: "/vip/logos/paramount.svg", alt: "Paramount+", inv: true, lg: true },
  { src: "/vip/logos/discovery.svg", alt: "Discovery+", inv: true, lg: false },
  { src: "/vip/logos/crunchyroll.svg", alt: "Crunchyroll", inv: false, lg: false },
];

const COPY: Record<
  PanelLang,
  {
    eyebrow1: string;
    heroTitle: string;
    heroFrom: (p: string) => string;
    heroSub: (channels: string) => string;
    bonusPill: string;
    caption: string;
    trust: Array<[string, string]>;
    stripTitle: string;
    stripSub: string;
    stripCta: string;
    p2Eyebrow: string;
    p2Title: string;
    guard: [string, string, string];
    badge3: string;
    badge6: string;
    badge12: string;
    title3: string;
    title6: string;
    title12: string;
    perMo: (p: string) => string;
    bonus3: string;
    bonus6: string;
    bonus12: string;
    feats3: [string, string, string];
    feats6: [string, string, string];
    feats12: [string, string, string];
    ctaNote: string;
    sampleKicker: string;
    vodLabel: string;
    vodMore: string;
    otherCountry: string;
    autoDetected: string;
    footNote: string;
    eurNote: string;
    rb: Array<[string, string]>;
  }
> = {
  fr: {
    eyebrow1: "CATALOGUE VIP OFFICIEL · 01 / 03",
    heroTitle: "TV 4K + 80 000 Films & Séries.",
    heroFrom: (p) => `Paiement unique · Dès ${p}.`,
    heroSub: (ch) => `${ch}, Netflix, Disney+, Prime Video et un catalogue ultra-garni de +80 000 films & séries en 4K / 8K — directement sur votre TV, console, ordinateur ou smartphone. Propulsé par des serveurs privés premium TREX : aucun blocage, aucun freeze (à des années-lumière des abonnements low-cost surchargés).`,
    bonusPill: "Jusqu'à 2 licences ApazPlayer offertes (valeur 31,98 €)",
    caption: "Serveurs premium TREX · Vraie 4K HDR & 8K · Zéro blocage, zéro freeze",
    trust: [
      ["Garantie 14 jours incluse", "Paiement unique sécurisé · Aucun renouvellement automatique"],
      ["Activé à distance sur votre TV / PS5", "Clé en main dans la journée (7j/7) · Zéro configuration"],
      ["Support prioritaire 7j/7", "Remboursement accessible depuis votre espace membre"],
    ],
    stripTitle: "1 mois · 3 mois · 12 mois",
    stripSub: "paiement unique",
    stripCta: "Chaînes & offres p. 2 →",
    p2Eyebrow: "PAIEMENT UNIQUE · ZÉRO PRÉLÈVEMENT AUTOMATIQUE",
    p2Title: "Choisissez votre Pass VIP.",
    guard: ["Paiement unique", "Garantie 14 jours", "Sans engagement"],
    badge3: "TRIMESTRIEL",
    badge6: "DÉCOUVERTE",
    badge12: "OFFRE SPÉCIALE",
    title3: "3 Mois",
    title6: "1 Mois",
    title12: "1 An",
    perMo: () => `Paiement unique`,
    bonus3: "+ 1 licence App 1 An OFFERTE",
    bonus6: "+ 1 licence App 1 An OFFERTE",
    bonus12: "+ 2 licences App À VIE OFFERTES",
    feats3: ["Activé à distance (7j/7)", "Bouquet complet + 80 000 VOD 4K", "Anti-Freeze 99,9 % & Support 7j/7"],
    feats6: ["Activé à distance (7j/7)", "Bouquet complet + 80 000 VOD 4K", "Mises à jour quotidiennes & Support"],
    feats12: ["Activé à distance (7j/7)", "Bouquet + Sports PPV + VOD 4K/8K", "Support prioritaire & changement offert"],
    ctaNote: "Paiement unique · Garantie 14 jours",
    sampleKicker: "EXEMPLES DE CHAÎNES INCLUSES",
    vodLabel: "VOD 4K/8K",
    vodMore: "+80 000 titres",
    otherCountry: "Autre pays ?",
    autoDetected: "Détecté automatiquement",
    footNote: "Exemples non exhaustifs · +20 autres bouquets pays disponibles ou Pack Monde sur demande.",
    eurNote: "Paiement EUR",
    rb: [
      ["Paiement unique", "Zéro abonnement"],
      ["Garantie 14 jours", "Depuis l'espace membre"],
      ["Anti-Freeze 99,9 %", "Serveurs 4K & 8K"],
      ["Support 7j/7", "Messagerie directe VIP"],
    ],
  },
  en: {
    eyebrow1: "OFFICIAL VIP CATALOGUE · 01 / 03",
    heroTitle: "4K TV + 80,000 Movies & Series.",
    heroFrom: (p) => `One-time payment · From ${p}.`,
    heroSub: (ch) => `${ch}, Netflix, Disney+, Prime Video & a massive 80,000+ movie & series catalog in 4K / 8K — straight to your TV, console, computer or smartphone. Powered by private premium TREX servers: zero freezing, zero blocking (far from cheap overloaded low-cost lines).`,
    bonusPill: "Up to 2 free ApazPlayer licenses included",
    caption: "Premium TREX servers · True 4K HDR & 8K · Zero freeze, zero blocking",
    trust: [
      ["14-day guarantee included", "One-time secure payment · Zero auto-renewal"],
      ["Activated remotely on your TV / PS5", "Turnkey same-day setup (7/7) · Zero configuration"],
      ["Priority 7/7 support", "Refund available directly from your member area"],
    ],
    stripTitle: "1 mo · 3 mo · 12 mo",
    stripSub: "one-time payment",
    stripCta: "Channels & plans p. 2 →",
    p2Eyebrow: "ONE-TIME PAYMENT · NO AUTO-RENEWAL",
    p2Title: "Choose your VIP Pass.",
    guard: ["One-time payment", "14-day guarantee", "No commitment"],
    badge3: "QUARTERLY",
    badge6: "STARTER",
    badge12: "SPECIAL OFFER",
    title3: "3 Months",
    title6: "1 Month",
    title12: "1 Year",
    perMo: () => `One-time payment`,
    bonus3: "+ 1 FREE 1-Year App License",
    bonus6: "+ 1 FREE 1-Year App License",
    bonus12: "+ 2 FREE Lifetime App Licenses",
    feats3: ["Same-day remote setup (7/7)", "Full bouquet + 80,000 4K VOD", "99.9% Anti-Freeze & 7/7 Support"],
    feats6: ["Same-day remote setup (7/7)", "Full bouquet + 80,000 4K VOD", "Daily updates & 7/7 Support"],
    feats12: ["Same-day remote setup (7/7)", "Bouquet + PPV Sports + 4K/8K VOD", "Priority support & free switch"],
    ctaNote: "One-time payment · 14-day guarantee",
    sampleKicker: "SAMPLE INCLUDED CHANNELS",
    vodLabel: "VOD 4K/8K",
    vodMore: "80,000+ titles",
    otherCountry: "Other country?",
    autoDetected: "Auto-detected",
    footNote: "Non-exhaustive sample · 20+ more country bouquets available or World Pack on request.",
    eurNote: "Charged in EUR",
    rb: [
      ["One-time payment", "Zero subscription"],
      ["14-day guarantee", "In member area"],
      ["99.9% Anti-Freeze", "4K & 8K servers"],
      ["7/7 Support", "Direct VIP chat"],
    ],
  },
  es: {
    eyebrow1: "CATÁLOGO VIP OFICIAL · 01 / 03",
    heroTitle: "TV 4K + 80.000 Películas y Series.",
    heroFrom: (p) => `Pago único · Desde ${p}.`,
    heroSub: (ch) => `${ch}, Netflix, Disney+, Prime Video y +80.000 películas y series en 4K / 8K en tu TV, consola, ordenador o smartphone. Servidores privados premium TREX: sin cortes ni bloqueos (muy lejos de las líneas baratas saturadas).`,
    bonusPill: "Hasta 2 licencias ApazPlayer gratis incluidas",
    caption: "Servidores premium TREX · 4K HDR & 8K · Sin cortes ni bloqueos",
    trust: [
      ["Garantía 14 días incluida", "Pago único seguro · Sin renovación automática"],
      ["Activado a distancia en tu TV / PS5", "Listo el mismo día (7/7) · Cero configuración"],
      ["Soporte prioritario 7/7", "Reembolso disponible desde tu espacio miembro"],
    ],
    stripTitle: "1 mes · 3 meses · 12 meses",
    stripSub: "pago único",
    stripCta: "Canales y planes pág. 2 →",
    p2Eyebrow: "PAGO ÚNICO · SIN RENOVACIÓN AUTOMÁTICA",
    p2Title: "Elige tu Pase VIP.",
    guard: ["Pago único", "Garantía 14 días", "Sin permanencia"],
    badge3: "TRIMESTRAL",
    badge6: "INICIO",
    badge12: "OFERTA ESPECIAL",
    title3: "3 Meses",
    title6: "1 Mes",
    title12: "1 Año",
    perMo: () => `Pago único`,
    bonus3: "+ 1 licencia App 1 Año GRATIS",
    bonus6: "+ 1 licencia App 1 Año GRATIS",
    bonus12: "+ 2 licencias App DE POR VIDA",
    feats3: ["Activación remota (7/7)", "Paquete completo + 80.000 VOD", "Anti-Freeze 99,9 % & Soporte 7/7"],
    feats6: ["Activación remota (7/7)", "Paquete completo + 80.000 VOD", "Actualizaciones diarias & Soporte"],
    feats12: ["Activación remota (7/7)", "Paquete + Deportes PPV + 4K/8K", "Soporte prioritario y cambio gratis"],
    ctaNote: "Pago único · Garantía 14 días",
    sampleKicker: "EJEMPLOS DE CANALES INCLUIDOS",
    vodLabel: "VOD 4K/8K",
    vodMore: "+80.000 títulos",
    otherCountry: "¿Otro país?",
    autoDetected: "Auto-detectado",
    footNote: "Ejemplos no exhaustivos · +20 países disponibles o Pack Mundo bajo demanda.",
    eurNote: "Cobro en EUR",
    rb: [
      ["Pago único", "Sin renovación auto"],
      ["Garantía 14 días", "En espacio miembro"],
      ["Anti-Freeze 99,9 %", "Servidores 4K / 8K"],
      ["Soporte 7/7", "Mensajería VIP"],
    ],
  },
  pt: {
    eyebrow1: "CATÁLOGO VIP OFICIAL · 01 / 03",
    heroTitle: "TV 4K + 80.000 Filmes e Séries.",
    heroFrom: (p) => `Pagamento único · Desde ${p}.`,
    heroSub: (ch) => `${ch}, Netflix, Disney+, Prime Video e +80.000 filmes e séries em 4K / 8K na sua TV, console, PC ou smartphone. Servidores privados premium TREX: sem travamentos nem bloqueios (longe das listas baratas sobrecarregadas).`,
    bonusPill: "Até 2 licenças ApazPlayer grátis incluídas",
    caption: "Servidores premium TREX · 4K HDR & 8K · Sem travamentos",
    trust: [
      ["Garantia 14 dias incluída", "Pagamento único seguro · Sem renovação automática"],
      ["Ativado à distância na sua TV / PS5", "Pronto no mesmo dia (7/7) · Zero configuração"],
      ["Suporte prioritário 7/7", "Reembolso direto pela sua área de membro"],
    ],
    stripTitle: "1 mês · 3 meses · 12 meses",
    stripSub: "pagamento único",
    stripCta: "Canais e planos pág. 2 →",
    p2Eyebrow: "PAGAMENTO ÚNICO · SEM RENOVAÇÃO AUTOMÁTICA",
    p2Title: "Escolha seu Passe VIP.",
    guard: ["Pagamento único", "Garantia 14 dias", "Sem fidelidade"],
    badge3: "TRIMESTRAL",
    badge6: "DESCOBERTA",
    badge12: "OFERTA ESPECIAL",
    title3: "3 Meses",
    title6: "1 Mês",
    title12: "1 Ano",
    perMo: () => `Pagamento único`,
    bonus3: "+ 1 licença App 1 Ano GRÁTIS",
    bonus6: "+ 1 licença App 1 Ano GRÁTIS",
    bonus12: "+ 2 licenças App VITALÍCIAS",
    feats3: ["Ativação remota (7/7)", "Pacote completo + 80.000 VOD", "Anti-Freeze 99,9 % & Suporte 7/7"],
    feats6: ["Ativação remota (7/7)", "Pacote completo + 80.000 VOD", "Atualizações diárias & Suporte"],
    feats12: ["Ativação remota (7/7)", "Pacote + Esportes PPV + 4K/8K", "Suporte prioritário e troca grátis"],
    ctaNote: "Pagamento único · Garantia 14 dias",
    sampleKicker: "EXEMPLOS DE CANAIS INCLUÍDOS",
    vodLabel: "VOD 4K/8K",
    vodMore: "+80.000 títulos",
    otherCountry: "Outro país?",
    autoDetected: "Auto-detectado",
    footNote: "Exemplos não exaustivos · +20 países disponíveis ou Pack Mundo sob consulta.",
    eurNote: "Cobrança em EUR",
    rb: [
      ["Pagamento único", "Sem renovação auto"],
      ["Garantia 14 dias", "Área de membro"],
      ["Anti-Freeze 99,9 %", "Servidores 4K / 8K"],
      ["Suporte 7/7", "Mensagens VIP"],
    ],
  },
  ar: {
    eyebrow1: "كتالوج VIP الرسمي · 01 / 03",
    heroTitle: "قنوات 4K + 80,000 فيلم ومسلسل.",
    heroFrom: (p) => `دفع لمرة واحدة · ابتداءً من ${p}`,
    heroSub: (ch) => `${ch}، Netflix، Disney+، Prime Video وأكثر من 80,000 فيلم ومسلسل بدقة 4K / 8K على التلفاز، الكونسول، الكمبيوتر أو الهاتف الذكي. خوادم TREX الخاصة المميزة: بدون تقطيع أو حظر.`,
    bonusPill: "حتى ترخيصين ApazPlayer مجانيين مشمولين",
    caption: "خوادم TREX المميزة · جودة 4K HDR و 8K · بدون تقطيع",
    trust: [
      ["ضمان 14 يوماً مشمول", "دفع آمن لمرة واحدة · بدون تجديد تلقائي"],
      ["تفعيل عن بُعد على التلفاز أو PS5", "جاهز في نفس اليوم (7/7) · بدون إعدادات"],
      ["دعم فني أولوية 7/7", "طلب الاسترداد متاح مباشرة من حسابك"],
    ],
    stripTitle: "شهر · 3 أشهر · 12 شهراً",
    stripSub: "دفع لمرة واحدة",
    stripCta: "القنوات والأسعار ص 2 ←",
    p2Eyebrow: "دفع لمرة واحدة · بدون تجديد تلقائي",
    p2Title: "اختر باقة VIP الخاصة بك.",
    guard: ["دفع لمرة واحدة", "ضمان 14 يوماً", "بدون التزام"],
    badge3: "ربع سنوي",
    badge6: "تجربة",
    badge12: "عرض خاص",
    title3: "3 أشهر",
    title6: "شهر واحد",
    title12: "12 شهراً",
    perMo: () => `دفع لمرة واحدة`,
    bonus3: "+ ترخيص سنة مجاناً",
    bonus6: "+ ترخيص سنة مجاناً",
    bonus12: "+ ترخيصان مدى الحياة مجاناً",
    feats3: ["تفعيل عن بُعد (7/7)", "باقة كاملة + 80,000 VOD", "ثبات 99.9% ودعم 7/7"],
    feats6: ["تفعيل عن بُعد (7/7)", "باقة كاملة + 80,000 VOD", "تحديثات يومية ودعم 7/7"],
    feats12: ["تفعيل عن بُعد (7/7)", "باقة + رياضة PPV + 4K/8K", "دعم أولوية وتغيير مجاني"],
    ctaNote: "دفع واحد · ضمان 14 يوماً",
    sampleKicker: "أمثلة على القنوات المشمولة",
    vodLabel: "VOD 4K/8K",
    vodMore: "+80,000 عنوان",
    otherCountry: "دولة أخرى؟",
    autoDetected: "تم الكشف تلقائياً",
    footNote: "أمثلة غير شاملة · أكثر من 20 باقة دولة أخرى أو الباقة العالمية عند الطلب.",
    eurNote: "الدفع باليورو EUR",
    rb: [
      ["دفع لمرة واحدة", "بدون تجديد تلقائي"],
      ["ضمان 14 يوماً", "من حسابك"],
      ["ثبات 99.9%", "خوادم 4K و 8K"],
      ["دعم 7/7", "رسائل VIP"],
    ],
  },
  ja: {
    eyebrow1: "公式VIPカタログ · 01 / 03",
    heroTitle: "4Kテレビ + 80,000本以上の映画・ドラマ。",
    heroFrom: (p) => `一回払い · ${p}〜`,
    heroSub: (ch) => `${ch}、Netflix、Disney+、Prime Video、さらに80,000本以上の映画・ドラマを4K / 8KでTV・コンソール・PC・スマホにお届け。プレミアムTREXサーバーでフリーズ・ブロックなし。`,
    bonusPill: "ApazPlayerライセンス最大2本無料付き",
    caption: "プレミアムTREXサーバー · 4K HDR & 8K · フリーズなし",
    trust: [
      ["14日間返金保証付き", "一回払い・自動更新なし"],
      ["TV / PS5へ遠隔アクティベーション", "当日中に設定完了 (7/7) · 手動設定不要"],
      ["毎日VIPサポート", "会員ページから直接リクエスト可能"],
    ],
    stripTitle: "1ヶ月 · 3ヶ月 · 12ヶ月",
    stripSub: "一回払い",
    stripCta: "チャンネル＆料金 p.2 →",
    p2Eyebrow: "一回払い · 自動更新なし",
    p2Title: "VIPパスをお選びください。",
    guard: ["一回払い", "14日間保証", "縛りなし"],
    badge3: "3ヶ月",
    badge6: "お試し",
    badge12: "特別オファー",
    title3: "3ヶ月",
    title6: "1ヶ月",
    title12: "1年",
    perMo: () => `一回払い`,
    bonus3: "+ 1年ライセンス1本無料",
    bonus6: "+ 1年ライセンス1本無料",
    bonus12: "+ 永久ライセンス2本無料",
    feats3: ["当日中の遠隔設定 (7/7)", "全チャンネル + 80,000 VOD", "99.9%安定再生 & 毎日サポート"],
    feats6: ["当日中の遠隔設定 (7/7)", "全チャンネル + 80,000 VOD", "毎日更新 & 毎日サポート"],
    feats12: ["当日中の遠隔設定 (7/7)", "全チャンネル + PPV + 4K/8K", "優先サポート & 無料変更"],
    ctaNote: "一回払い · 14日間保証",
    sampleKicker: "収録チャンネル例",
    vodLabel: "VOD 4K/8K",
    vodMore: "80,000本以上",
    otherCountry: "他の国？",
    autoDetected: "自動検出",
    footNote: "一例です · 世界20カ国以上のパッケージまたはワールドパックに対応。",
    eurNote: "EUR決済",
    rb: [
      ["一回払い", "自動更新なし"],
      ["14日間保証", "会員ページ対応"],
      ["99.9%安定", "4K/8Kサーバー"],
      ["7/7サポート", "VIPチャット"],
    ],
  },
  zh: {
    eyebrow1: "官方 VIP 目录 · 01 / 03",
    heroTitle: "4K 电视 + 80,000 部电影和剧集。",
    heroFrom: (p) => `一次性付款 · ${p} 起`,
    heroSub: (ch) => `${ch}、Netflix、Disney+、Prime Video 及 80,000+ 部 4K / 8K 影视剧，支持电视、主机、电脑和手机。采用高端私有 TREX 服务器：零卡顿、零封锁，远超廉价拥堵线路。`,
    bonusPill: "最高赠送 2 个 ApazPlayer 授权",
    caption: "高端 TREX 服务器 · 4K HDR & 8K · 零卡顿零封锁",
    trust: [
      ["包含14天退款保障", "安全一次性付款 · 无自动续费"],
      ["远程激活您的电视 / PS5", "当天一站式开通 (7/7) · 零配置"],
      ["7/7 优先客服支持", "可在会员中心直接申请退款"],
    ],
    stripTitle: "1个月 · 3个月 · 12个月",
    stripSub: "一次性付款",
    stripCta: "频道与价格 p.2 →",
    p2Eyebrow: "一次性付款 · 无自动续费",
    p2Title: "选择您的 VIP 通行证。",
    guard: ["一次性付款", "14天保障", "无合约绑定"],
    badge3: "季度",
    badge6: "入门体验",
    badge12: "限时特惠",
    title3: "3 个月",
    title6: "1 个月",
    title12: "1 年",
    perMo: () => `一次性付款`,
    bonus3: "+ 赠送 1 个 1年期授权",
    bonus6: "+ 赠送 1 个 1年期授权",
    bonus12: "+ 赠送 2 个终身授权",
    feats3: ["当天远程开通 (7/7)", "完整频道 + 80,000 VOD", "99.9% 防卡顿 & 7/7 客服"],
    feats6: ["当天远程开通 (7/7)", "完整频道 + 80,000 VOD", "每日更新 & 7/7 客服"],
    feats12: ["当天远程开通 (7/7)", "完整频道 + PPV + 4K/8K", "优先客服 & 免费更换"],
    ctaNote: "一次性付款 · 14天保障",
    sampleKicker: "包含频道示例",
    vodLabel: "VOD 4K/8K",
    vodMore: "80,000+ 片源",
    otherCountry: "其他国家？",
    autoDetected: "自动识别",
    footNote: "仅为部分示例 · 另支持 20+ 国家/地区或全球全包套餐。",
    eurNote: "EUR 结算",
    rb: [
      ["一次性付款", "无自动续费"],
      ["14天保障", "会员中心直办"],
      ["99.9% 防卡顿", "4K/8K 服务器"],
      ["7/7 支持", "VIP 直连客服"],
    ],
  },
  ru: {
    eyebrow1: "ОФИЦИАЛЬНЫЙ VIP-КАТАЛОГ · 01 / 03",
    heroTitle: "ТВ 4K + 80 000 фильмов и сериалов.",
    heroFrom: (p) => `Разовый платёж · От ${p}.`,
    heroSub: (ch) => `${ch}, Netflix, Disney+, Prime Video и 80 000+ фильмов и сериалов в 4K / 8K на ТВ, PS5, ПК и смартфоне. Премиум-серверы TREX: без зависаний и блокировок.`,
    bonusPill: "До 2 бесплатных лицензий ApazPlayer",
    caption: "Премиум-серверы TREX · 4K HDR & 8K · Без зависаний",
    trust: [
      ["Гарантия 14 дней включена", "Разовый платёж · Без автопродления"],
      ["Удалённая активация на ТВ / PS5", "Готово в тот же день (7/7) · Без настройки"],
      ["Приоритетная поддержка 7/7", "Возврат доступен в личном кабинете"],
    ],
    stripTitle: "1 мес · 3 мес · 12 мес",
    stripSub: "разовый платёж",
    stripCta: "Каналы и тарифы стр. 2 →",
    p2Eyebrow: "РАЗОВЫЙ ПЛАТЁЖ · БЕЗ АВТОПРОДЛЕНИЯ",
    p2Title: "Выберите свой VIP-пасс.",
    guard: ["Разовый платёж", "Гарантия 14 дней", "Без обязательств"],
    badge3: "3 МЕС.",
    badge6: "СТАРТ",
    badge12: "СПЕЦПРЕДЛОЖЕНИЕ",
    title3: "3 Месяца",
    title6: "1 Месяц",
    title12: "1 Год",
    perMo: () => `Разовый платёж`,
    bonus3: "+ 1 лицензия на 1 год БЕСПЛАТНО",
    bonus6: "+ 1 лицензия на 1 год БЕСПЛАТНО",
    bonus12: "+ 2 лицензии НАВСЕГДА",
    feats3: ["Удалённая активация (7/7)", "Полный пакет + 80 000 VOD", "Anti-Freeze 99,9 % и поддержка"],
    feats6: ["Удалённая активация (7/7)", "Полный пакет + 80 000 VOD", "Ежедневные обновления"],
    feats12: ["Удалённая активация (7/7)", "Пакет + PPV + 4K/8K VOD", "Приоритет и смена пакета"],
    ctaNote: "Разовый платёж · Гарантия 14 дней",
    sampleKicker: "ПРИМЕРЫ ВКЛЮЧЁННЫХ КАНАЛОВ",
    vodLabel: "VOD 4K/8K",
    vodMore: "80 000+ фильмов",
    otherCountry: "Другая страна?",
    autoDetected: "Авто-определение",
    footNote: "Неполный список · 20+ других стран или Пакет Мир по запросу.",
    eurNote: "Оплата в EUR",
    rb: [
      ["Разовый платёж", "Без автопродления"],
      ["Гарантия 14 дней", "В личном кабинете"],
      ["Anti-Freeze 99,9%", "Серверы 4K и 8K"],
      ["Поддержка 7/7", "VIP-чат"],
    ],
  },
  de: {
    eyebrow1: "OFFIZIELLER VIP-KATALOG · 01 / 03",
    heroTitle: "4K TV + 80.000 Filme & Serien.",
    heroFrom: (p) => `Einmalzahlung · Ab ${p}.`,
    heroSub: (ch) => `${ch}, Netflix, Disney+, Prime Video & über 80.000 Filme & Serien in 4K / 8K auf TV, Konsole, PC & Smartphone. Private Premium-TREX-Server: kein Ruckeln, keine Sperren (kein billiger Massen-Stream).`,
    bonusPill: "Bis zu 2 kostenlose ApazPlayer-Lizenzen",
    caption: "Premium-TREX-Server · Echte 4K HDR & 8K · Kein Freeze",
    trust: [
      ["14-Tage-Garantie inklusive", "Sichere Einmalzahlung · Kein Abo"],
      ["Aus der Ferne auf TV / PS5 aktiviert", "Am selben Tag einsatzbereit (7/7)"],
      ["Prioritäts-Support 7/7", "Erstattung direkt im Mitgliederbereich"],
    ],
    stripTitle: "1 Mon. · 3 Mon. · 12 Mon.",
    stripSub: "Einmalzahlung",
    stripCta: "Sender & Preise S. 2 →",
    p2Eyebrow: "EINMALZAHLUNG · KEINE VERLÄNGERUNG",
    p2Title: "Wählen Sie Ihren VIP-Pass.",
    guard: ["Einmalzahlung", "14-Tage-Garantie", "Keine Bindung"],
    badge3: "3 MONATE",
    badge6: "STARTER",
    badge12: "SONDERANGEBOT",
    title3: "3 Monate",
    title6: "1 Monat",
    title12: "1 Jahr",
    perMo: () => `Einmalzahlung`,
    bonus3: "+ 1 Jahreslizenz GRATIS",
    bonus6: "+ 1 Jahreslizenz GRATIS",
    bonus12: "+ 2 Lifetime-Lizenzen GRATIS",
    feats3: ["Fernaktivierung (7/7)", "Komplettpaket + 80.000 VOD", "99,9 % Anti-Freeze & Support"],
    feats6: ["Fernaktivierung (7/7)", "Komplettpaket + 80.000 VOD", "Tägliche Updates & Support"],
    feats12: ["Fernaktivierung (7/7)", "Paket + PPV + 4K/8K VOD", "Priorität & Gratis-Wechsel"],
    ctaNote: "Einmalzahlung · 14-Tage-Garantie",
    sampleKicker: "BEISPIELE ENTHALTENER SENDER",
    vodLabel: "VOD 4K/8K",
    vodMore: "80.000+ Titel",
    otherCountry: "Anderes Land?",
    autoDetected: "Automatisch erkannt",
    footNote: "Beispielauswahl · 20+ weitere Länder oder Welt-Paket auf Anfrage.",
    eurNote: "Abrechnung in EUR",
    rb: [
      ["Einmalzahlung", "Kein Abo"],
      ["14-Tage-Garantie", "Im Mitgliederbereich"],
      ["99,9 % Anti-Freeze", "4K- & 8K-Server"],
      ["7/7 Support", "Direkter VIP-Chat"],
    ],
  },
  it: {
    eyebrow1: "CATALOGO VIP UFFICIALE · 01 / 03",
    heroTitle: "TV 4K + 80.000 Film e Serie.",
    heroFrom: (p) => `Pagamento unico · Da ${p}.`,
    heroSub: (ch) => `${ch}, Netflix, Disney+, Prime Video e 80.000+ film e serie in 4K / 8K su TV, console, PC e smartphone. Server privati premium TREX: zero blocchi, zero freeze (ben lontani dalle liste low-cost sature).`,
    bonusPill: "Fino a 2 licenze ApazPlayer gratis",
    caption: "Server premium TREX · 4K HDR & 8K · Zero blocchi",
    trust: [
      ["Garanzia 14 giorni inclusa", "Pagamento unico · Nessun rinnovo"],
      ["Attivato da remoto su TV / PS5", "Pronto in giornata (7/7)"],
      ["Supporto prioritario 7/7", "Rimborso disponibile dall'area membri"],
    ],
    stripTitle: "1 mese · 3 mesi · 12 mesi",
    stripSub: "pagamento unico",
    stripCta: "Canali e prezzi p. 2 →",
    p2Eyebrow: "PAGAMENTO UNICO · NESSUN RINNOVO",
    p2Title: "Scegli il tuo Pass VIP.",
    guard: ["Pagamento unico", "Garanzia 14 giorni", "Senza vincoli"],
    badge3: "3 MESI",
    badge6: "STARTER",
    badge12: "OFFERTA SPECIALE",
    title3: "3 Mesi",
    title6: "1 Mese",
    title12: "1 Anno",
    perMo: () => `Pagamento unico`,
    bonus3: "+ 1 licenza 1 Anno GRATIS",
    bonus6: "+ 1 licenza 1 Anno GRATIS",
    bonus12: "+ 2 licenze A VITA GRATIS",
    feats3: ["Attivazione remota (7/7)", "Pacchetto + 80.000 VOD", "Anti-Freeze 99,9% & Supporto"],
    feats6: ["Attivazione remota (7/7)", "Pacchetto + 80.000 VOD", "Aggiornamenti giornalieri"],
    feats12: ["Attivazione remota (7/7)", "Pacchetto + PPV + 4K/8K", "Priorità e cambio gratis"],
    ctaNote: "Pagamento unico · Garanzia 14 giorni",
    sampleKicker: "ESEMPI DI CANALI INCLUSI",
    vodLabel: "VOD 4K/8K",
    vodMore: "+80.000 titoli",
    otherCountry: "Altro Paese?",
    autoDetected: "Rilevato in automatico",
    footNote: "Esempi non esaustivi · +20 Paesi disponibili o Pack Mondo su richiesta.",
    eurNote: "Addebito in EUR",
    rb: [
      ["Pagamento unico", "Nessun rinnovo"],
      ["Garanzia 14 giorni", "In area membri"],
      ["Anti-Freeze 99,9%", "Server 4K e 8K"],
      ["Supporto 7/7", "Chat VIP"],
    ],
  },
  nl: {
    eyebrow1: "OFFICIËLE VIP-CATALOGUS · 01 / 03",
    heroTitle: "4K TV + 80.000 Films & Series.",
    heroFrom: (p) => `Eenmalige betaling · Vanaf ${p}.`,
    heroSub: (ch) => `${ch}, Netflix, Disney+, Prime Video en 80.000+ films & series in 4K / 8K op tv, console, pc en smartphone. Private premium TREX-servers: geen haperingen, geen blokkades.`,
    bonusPill: "Tot 2 gratis ApazPlayer-licenties",
    caption: "Premium TREX-servers · 4K HDR & 8K · Geen freeze",
    trust: [
      ["14 dagen garantie inbegrepen", "Eenmalige betaling · Geen abonnement"],
      ["Op afstand geactiveerd op TV / PS5", "Dezelfde dag klaar (7/7)"],
      ["Prioriteitssupport 7/7", "Terugbetaling direct in je ledenzone"],
    ],
    stripTitle: "1 mnd · 3 mnd · 12 mnd",
    stripSub: "eenmalig",
    stripCta: "Zenders & prijzen p. 2 →",
    p2Eyebrow: "EENMALIGE BETALING · GEEN VERLENGING",
    p2Title: "Kies je VIP-Pas.",
    guard: ["Eenmalige betaling", "14 dagen garantie", "Vrijblijvend"],
    badge3: "3 MND",
    badge6: "STARTER",
    badge12: "SPECIALE AANBIEDING",
    title3: "3 Maanden",
    title6: "1 Maand",
    title12: "1 Jaar",
    perMo: () => `Eenmalige betaling`,
    bonus3: "+ 1 Jaarlicentie GRATIS",
    bonus6: "+ 1 Jaarlicentie GRATIS",
    bonus12: "+ 2 Lifetime-licenties GRATIS",
    feats3: ["Activatie op afstand (7/7)", "Volledig pakket + 80.000 VOD", "99,9% Anti-Freeze & Support"],
    feats6: ["Activatie op afstand (7/7)", "Volledig pakket + 80.000 VOD", "Dagelijkse updates & Support"],
    feats12: ["Activatie op afstand (7/7)", "Pakket + PPV + 4K/8K VOD", "Prioriteit & gratis wissel"],
    ctaNote: "Eenmalige betaling · 14 dagen garantie",
    sampleKicker: "VOORBEELDEN VAN ZENDERS",
    vodLabel: "VOD 4K/8K",
    vodMore: "80.000+ titels",
    otherCountry: "Ander land?",
    autoDetected: "Automatisch herkend",
    footNote: "Voorbeeldselectie · 20+ andere landen of Wereldpakket op aanvraag.",
    eurNote: "Betaling in EUR",
    rb: [
      ["Eenmalige betaling", "Geen abonnement"],
      ["14 dagen garantie", "In ledenzone"],
      ["99,9% Anti-Freeze", "4K & 8K servers"],
      ["7/7 Support", "Directe VIP-chat"],
    ],
  },
  pl: {
    eyebrow1: "OFICJALNY KATALOG VIP · 01 / 03",
    heroTitle: "TV 4K + 80 000 Filmów i Seriali.",
    heroFrom: (p) => `Jednorazowa płatność · Od ${p}.`,
    heroSub: (ch) => `${ch}, Netflix, Disney+, Prime Video oraz 80 000+ filmów i seriali w 4K / 8K na TV, konsoli, PC i smartfonie. Prywatne serwery premium TREX: zero zacięć, zero blokad.`,
    bonusPill: "Do 2 darmowych licencji ApazPlayer",
    caption: "Serwery premium TREX · 4K HDR & 8K · Zero zacięć",
    trust: [
      ["14 dni gwarancji w zestawie", "Jednorazowa płatność · Bez subskrypcji"],
      ["Zdalna aktywacja na TV / PS5", "Gotowe tego samego dnia (7/7)"],
      ["Wsparcie priorytetowe 7/7", "Zwrot w Strefie Członkowskiej"],
    ],
    stripTitle: "1 mies. · 3 mies. · 12 mies.",
    stripSub: "jednorazowo",
    stripCta: "Kanały i ceny str. 2 →",
    p2Eyebrow: "PŁATNOŚĆ JEDNORAZOWA · BEZ ODNAWIANIA",
    p2Title: "Wybierz swój VIP Pass.",
    guard: ["Jednorazowa płatność", "14 dni gwarancji", "Bez zobowiązań"],
    badge3: "3 MIES.",
    badge6: "NA START",
    badge12: "OFERTA SPECJALNA",
    title3: "3 Miesiące",
    title6: "1 Miesiąc",
    title12: "1 Rok",
    perMo: () => `Jednorazowa płatność`,
    bonus3: "+ 1 licencja 1 Rok GRATIS",
    bonus6: "+ 1 licencja 1 Rok GRATIS",
    bonus12: "+ 2 licencje Lifetime GRATIS",
    feats3: ["Zdalna aktywacja (7/7)", "Pełny pakiet + 80 000 VOD", "99,9% Anti-Freeze i wsparcie"],
    feats6: ["Zdalna aktywacja (7/7)", "Pełny pakiet + 80 000 VOD", "Codzienne aktualizacje"],
    feats12: ["Zdalna aktywacja (7/7)", "Pakiet + PPV + 4K/8K VOD", "Priorytet i zmiana pakietu"],
    ctaNote: "Jednorazowa płatność · 14 dni gwarancji",
    sampleKicker: "PRZYKŁADY DOSTĘPNYCH KANAŁÓW",
    vodLabel: "VOD 4K/8K",
    vodMore: "80 000+ tytułów",
    otherCountry: "Inny kraj?",
    autoDetected: "Wykryto automatycznie",
    footNote: "Przykładowa lista · 20+ innych krajów lub Pakiet Świat na życzenie.",
    eurNote: "Płatność w EUR",
    rb: [
      ["Jednorazowa płatność", "Bez subskrypcji"],
      ["14 dni gwarancji", "W Strefie Członkowskiej"],
      ["99,9% Anti-Freeze", "Serwery 4K i 8K"],
      ["Wsparcie 7/7", "Czat VIP"],
    ],
  },
  tr: {
    eyebrow1: "RESMİ VIP KATALOG · 01 / 03",
    heroTitle: "4K TV + 80.000 Film ve Dizi.",
    heroFrom: (p) => `Tek seferlik ödeme · ${p}'dan.`,
    heroSub: (ch) => `${ch}, Netflix, Disney+, Prime Video ve 80.000+ film ve dizi 4K / 8K kalitesinde TV, konsol, PC ve akıllı telefonunuzda. Özel premium TREX sunucuları: donma yok, engel yok.`,
    bonusPill: "2 adede kadar ücretsiz ApazPlayer lisansı",
    caption: "Premium TREX sunucuları · 4K HDR & 8K · Donma yok",
    trust: [
      ["14 gün garanti dahil", "Tek seferlik ödeme · Abonelik yok"],
      ["TV / PS5 üzerinde uzaktan aktivasyon", "Aynı gün hazır (7/7)"],
      ["Öncelikli 7/7 destek", "Üye Alanında doğrudan iade"],
    ],
    stripTitle: "1 ay · 3 ay · 12 ay",
    stripSub: "tek seferlik",
    stripCta: "Kanallar ve fiyatlar s. 2 →",
    p2Eyebrow: "TEK SEFERLİK ÖDEME · YENİLEME YOK",
    p2Title: "VIP Pass'ınızı seçin.",
    guard: ["Tek seferlik ödeme", "14 gün garanti", "Taahhütsüz"],
    badge3: "3 AY",
    badge6: "BAŞLANGIÇ",
    badge12: "ÖZEL TEKLİF",
    title3: "3 Ay",
    title6: "1 Ay",
    title12: "1 Yıl",
    perMo: () => `Tek seferlik ödeme`,
    bonus3: "+ 1 Yıllık Lisans ÜCRETSİZ",
    bonus6: "+ 1 Yıllık Lisans ÜCRETSİZ",
    bonus12: "+ 2 Ömür Boyu Lisans ÜCRETSİZ",
    feats3: ["Uzaktan aktivasyon (7/7)", "Tam paket + 80.000 VOD", "%99,9 Anti-Freeze & Destek"],
    feats6: ["Uzaktan aktivasyon (7/7)", "Tam paket + 80.000 VOD", "Günlük güncellemeler"],
    feats12: ["Uzaktan aktivasyon (7/7)", "Paket + PPV + 4K/8K VOD", "Öncelik ve ücretsiz değişim"],
    ctaNote: "Tek seferlik ödeme · 14 gün garanti",
    sampleKicker: "DAHİL KANALLARDAN ÖRNEKLER",
    vodLabel: "VOD 4K/8K",
    vodMore: "80.000+ içerik",
    otherCountry: "Başka ülke?",
    autoDetected: "Otomatik algılandı",
    footNote: "Örnek listedir · 20+ ülke daha veya Dünya Paketi mevcut.",
    eurNote: "EUR tahsilat",
    rb: [
      ["Tek seferlik ödeme", "Abonelik yok"],
      ["14 gün garanti", "Üye Alanında"],
      ["%99,9 Anti-Freeze", "4K ve 8K sunucular"],
      ["7/7 Destek", "VIP sohbet"],
    ],
  },
};

function fmtEur(cents: number, lang: PanelLang): string {
  const num = (cents / 100).toFixed(2);
  if (lang === "en" || lang === "ja" || lang === "zh") return `€${num}`;
  return `${num.replace(".", ",")} €`;
}

function getEffectivePackPrice(code: PortalMultiPackCode) {
  const base = PORTAL_MULTI_PACKS.find((p) => p.code === code)!;
  const baseDiscountPct =
    base.compareAtCents > base.priceCents
      ? Math.round(((base.compareAtCents - base.priceCents) / base.compareAtCents) * 100)
      : 0;
  const flash = getChristmasFlashSaleStatus();
  if (flash.phase === "regular") {
    return { priceCents: base.priceCents, compareAtCents: base.compareAtCents, discountPct: baseDiscountPct, months: base.months };
  }
  const table = flash.phase === "christmas_flash" ? CHRISTMAS_FLASH_PRICES : YEAR_END_SOFT_PRICES;
  const promo = table[code];
  if (promo && promo.discountPct > 0) return { ...promo, months: base.months };
  return { priceCents: base.priceCents, compareAtCents: base.compareAtCents, discountPct: baseDiscountPct, months: base.months };
}

function FlagImg({ code }: { code: string }) {
  return (
    <img
      src={`https://flagcdn.com/24x18/${code.toLowerCase()}.png`}
      alt={code.toUpperCase()}
      width={18}
      height={13}
      className="inline-block rounded-[2px] border border-white/20 object-cover"
      loading="eager"
    />
  );
}

const DOT_CLASS: Record<"sport" | "cine" | "general" | "kids", string> = {
  sport: "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]",
  cine: "bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.6)]",
  general: "bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.75)]",
  kids: "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.75)]",
};

const PILL_HI_CLASS: Record<"sport" | "cine" | "general" | "kids", string> = {
  sport: "border-cyan-300/35 bg-cyan-300/15 text-white",
  cine: "border-sky-400/35 bg-sky-500/12 text-sky-100",
  general: "border-sky-400/35 bg-sky-500/15 text-sky-100",
  kids: "border-amber-400/35 bg-amber-500/15 text-amber-100",
};

const PREFERRED_BOUQUET_KEY = "apaz-vip-preferred-bouquet";

function savePreferredBouquet(value: string | null, label: string | null) {
  try {
    if (!value) {
      window.localStorage.removeItem(PREFERRED_BOUQUET_KEY);
    } else {
      window.localStorage.setItem(
        PREFERRED_BOUQUET_KEY,
        JSON.stringify({ value, label: label || value })
      );
    }
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

const VOD_PAGE3_COPY: Record<
  PanelLang,
  {
    eyebrow: string;
    title: string;
    uni: [[string, string], [string, string], [string, string]];
    breakdownTitle: string;
    q1: [string, string, string[]];
    q2: [string, string, string[]];
    q3: [string, string, string[]];
    q4: [string, string, string[]];
    adultNote: string;
  }
> = {
  fr: {
    eyebrow: "Catalogue Films, Séries & VOD · +80 000 titres mis à jour chaque jour",
    title: "Toutes vos plateformes réunies.",
    uni: [
      ["Sorties & Box-Office", "Films 2025 · 2026 · 2027 en 4K & 8K"],
      ["Séries & Animés", "Saisons complètes · VF · Multi-subs"],
      ["Sport à la demande", "Grands matchs, UFC, FIFA+ & Replays"],
    ],
    breakdownTitle: "Détail du catalogue VOD (inclus)",
    q1: ["Plateformes Streaming 4K", "Films & Séries", ["Netflix 4K Dolby Vision", "Disney+ 4K DV & HD", "Prime Video", "HBO Max 4K & HD", "Paramount+ 4K DV", "Apple TV+", "Discovery+", "Sky · Showtime · Peacock", "Viaplay · Joyn · OSN+ 4K", "Crunchyroll · Nickelodeon"]],
    q2: ["Langues & International", "Multi-Audio & Sous-titres", ["France 4K HDR Dolby", "France VOD", "Belgique (FR)", "Québec (FR)", "VOD English (VO / EN)", "Top Movies Blu-Ray (Multi-subs)", "Asie Films & Séries (Multi-subs)"]],
    q3: ["Cinéma Récent & Ultra HD", "Mis à jour quotidiennement", ["8K Movies (8192p)", "Top Movies Dolby Audio 4K", "Sorties 2025 · 2026 · 2027", "À l’affiche / Tendances", "Archives 2018 – 2024", "Marvel · Universal · DreamWorks", "James Bond 007"]],
    q4: ["Genres, Famille & Sport VOD", "Pour toute la maison", ["Enfants 4K & HD", "Documentaires 4K", "Stand-up & Comédie", "Films d’Horreur", "Films de Noël", "Soccer · FIFA+", "UFC · Catch / Wrestling"]],
    adultNote: "Option Adulte (+18) désactivée par défaut — activable sur demande avec verrouillage par code PIN parental.",
  },
  en: {
    eyebrow: "Movies, Series & VOD Catalog · 80,000+ titles updated daily",
    title: "Every major platform in one place.",
    uni: [
      ["New Releases", "2025 · 2026 · 2027 Movies in 4K & 8K"],
      ["Series & Anime", "Complete Seasons · 4K · Multi-subs"],
      ["Sports On Demand", "Big Matches, UFC, FIFA+ & Replays"],
    ],
    breakdownTitle: "VOD Catalog Breakdown (included)",
    q1: ["4K Streaming Platforms", "Movies & Series", ["Netflix 4K Dolby Vision", "Disney+ 4K DV & HD", "Prime Video", "HBO Max 4K & HD", "Paramount+ 4K DV", "Apple TV+", "Discovery+", "Sky · Showtime · Peacock", "Viaplay · Joyn · OSN+ 4K", "Crunchyroll · Nickelodeon"]],
    q2: ["English & International", "Multi-Audio & Subtitles", ["VOD English", "Top Movies Blu-Ray (Multi-subs)", "Asia Movies (Multi-subs)", "Asia Series (Multi-subs)", "Now Showing Foreign", "Trending Foreign"]],
    q3: ["Latest Releases & Ultra HD", "Updated daily", ["8K Movies (8192p)", "Top Movies Dolby Audio 4K", "2025 · 2026 · 2027 Releases", "In Theaters", "2018 – 2024 Archives", "Marvel · Universal · DreamWorks", "James Bond 007"]],
    q4: ["Genres, Family & Sports VOD", "For the whole home", ["Kids 4K & HD", "Documentaries 4K", "Stand-up & Comedy", "Horror Movies", "Christmas Movies", "Soccer · FIFA+", "UFC · Wrestling"]],
    adultNote: "Adult (+18) option is OFF by default — optional with parental PIN lock.",
  },
  es: {
    eyebrow: "Catálogo de Películas, Series y VOD · 80.000+ títulos diarios",
    title: "Todas tus plataformas en un lugar.",
    uni: [
      ["Estrenos y Cine", "Películas 2025 · 2026 · 2027 en 4K y 8K"],
      ["Series y Anime", "Temporadas completas · 4K · Subtítulos"],
      ["Deporte a la Carta", "Partidos, UFC, FIFA+ y Repeticiones"],
    ],
    breakdownTitle: "Detalle del catálogo VOD (incluido)",
    q1: ["Plataformas Streaming 4K", "Películas y Series", ["Netflix 4K Dolby Vision", "Disney+ 4K DV", "Prime Video", "HBO Max 4K", "Paramount+ 4K DV", "Apple TV+", "Discovery+", "Sky · Showtime · Peacock", "Viaplay · Joyn · OSN+ 4K", "Crunchyroll · Nickelodeon"]],
    q2: ["Español e Internacional", "Multi-Audio y Subtítulos", ["VOD Spain", "Latino España", "VOD English", "Top Movies Blu-Ray", "Asia Movies & Series (Multi-subs)"]],
    q3: ["Estrenos Recientes & Ultra HD", "Actualizado a diario", ["8K Movies (8192p)", "Top Movies Dolby 4K", "Estrenos 2025–2027", "En Cines", "Marvel · Universal · DreamWorks", "James Bond 007"]],
    q4: ["Géneros, Familia y Deporte VOD", "Para toda la casa", ["Infantil 4K & HD", "Documentales 4K", "Stand-up & Comedia", "Terror", "Navidad", "Soccer · FIFA+", "UFC · Wrestling"]],
    adultNote: "Opción Adulto (+18) desactivada por defecto — activable con PIN parental.",
  },
  pt: {
    eyebrow: "Catálogo de Filmes, Séries e VOD · 80.000+ títulos diários",
    title: "Todas as plataformas num só lugar.",
    uni: [
      ["Estreias e Cinema", "Filmes 2025 · 2026 · 2027 em 4K e 8K"],
      ["Séries e Anime", "Temporadas completas · 4K · Legendas"],
      ["Desporto On Demand", "Jogos, UFC, FIFA+ e Replays"],
    ],
    breakdownTitle: "Detalhe do catálogo VOD (incluído)",
    q1: ["Plataformas Streaming 4K", "Filmes e Séries", ["Netflix 4K Dolby Vision", "Disney+ 4K DV", "Prime Video", "HBO Max 4K", "Paramount+ 4K DV", "Apple TV+", "Discovery+", "Sky · Showtime · Peacock", "Viaplay · Joyn · OSN+ 4K", "Crunchyroll · Nickelodeon"]],
    q2: ["Português e Internacional", "Multi-Audio e Legendas", ["VOD Portugal / Brazil", "VOD English", "Top Movies Blu-Ray", "Asia Movies & Series (Multi-subs)"]],
    q3: ["Lançamentos & Ultra HD", "Atualizado diariamente", ["8K Movies (8192p)", "Top Movies Dolby 4K", "Lançamentos 2025–2027", "Nos Cinemas", "Marvel · Universal · DreamWorks", "James Bond 007"]],
    q4: ["Géneros, Família e Desporto", "Para toda a casa", ["Infantil 4K & HD", "Documentários 4K", "Stand-up & Comédia", "Terror", "Natal", "Soccer · FIFA+", "UFC · Wrestling"]],
    adultNote: "Opção Adulto (+18) desativada por defeito — ativável com PIN parental.",
  },
  ar: {
    eyebrow: "كتالوج الأفلام والمسلسلات و VOD · أكثر من 80,000 عنوان يومياً",
    title: "كل المنصات الكبرى في مكان واحد.",
    uni: [
      ["أحدث الإصدارات", "أفلام 2025 · 2026 · 2027 بجودة 4K & 8K"],
      ["المسلسلات والأنمي", "مواسم كاملة · 4K · مترجمة"],
      ["الرياضة حسب الطلب", "أهم المباريات، UFC، FIFA+ وملخصات"],
    ],
    breakdownTitle: "تفاصيل مكتبة VOD (مشمولة)",
    q1: ["منصات البث 4K", "أفلام ومسلسلات", ["Netflix 4K Dolby Vision", "Disney+ 4K DV", "Prime Video", "HBO Max 4K", "Paramount+ 4K DV", "Apple TV+", "Discovery+ MENA", "OSN+ 4K", "Sky · Showtime · Peacock", "Crunchyroll"]],
    q2: ["العربي والعالمي", "متعدد اللغات", ["أفلام أجنبية 4K", "مسلسلات أجنبية 4K", "VOD English", "Top Movies Blu-Ray", "أفلام ومسلسلات آسيوية"]],
    q3: ["أحدث الأفلام & Ultra HD", "تحديث يومي", ["8K Movies (8192p)", "Top Movies Dolby 4K", "إصدارات 2025–2027", "Marvel · Universal · DreamWorks", "James Bond 007"]],
    q4: ["التصنيفات والعائلة والرياضة", "لكل أفراد المنزل", ["أطفال 4K & HD", "وثائقيات 4K", "ستاند أب كوميدي", "أفلام رعب", "Soccer · FIFA+", "UFC · مصارعة"]],
    adultNote: "خيار الكبار (+18) معطّل افتراضياً — متاح عند الطلب مع قفل PIN.",
  },
  ja: {
    eyebrow: "映画・ドラマ・VOD カタログ · 80,000+ 作品を毎日更新",
    title: "主要プラットフォームを一つに。",
    uni: [
      ["最新作", "2025 · 2026 · 2027 映画 4K & 8K"],
      ["ドラマ・アニメ", "全シーズン · 4K · 字幕対応"],
      ["スポーツ VOD", "試合・UFC・FIFA+ リプレイ"],
    ],
    breakdownTitle: "VOD 内訳（収録済み）",
    q1: ["4K 配信プラットフォーム", "映画・ドラマ", ["Netflix 4K Dolby Vision", "Disney+ 4K DV", "Prime Video", "HBO Max 4K", "Paramount+ 4K DV", "Apple TV+", "Discovery+", "Crunchyroll", "Sky · Showtime · Peacock"]],
    q2: ["日本・アジア・海外", "多言語・字幕", ["VOD Japanese", "Asia Movies & Series", "VOD English", "Top Movies Blu-Ray"]],
    q3: ["新作 & Ultra HD", "毎日更新", ["8K Movies (8192p)", "Top Movies Dolby 4K", "2025–2027 新作", "Marvel · Universal · DreamWorks", "James Bond 007"]],
    q4: ["ジャンル・家族・スポーツ", "家族みんなで", ["キッズ 4K & HD", "ドキュメンタリー 4K", "コメディ", "ホラー", "Soccer · FIFA+", "UFC · Wrestling"]],
    adultNote: "+18 オプションは初期オフ — PIN ロック付きでご希望時のみ有効化。",
  },
  zh: {
    eyebrow: "电影・剧集・点播目录 · 80,000+ 部每日更新",
    title: "主流流媒体平台一站聚合。",
    uni: [
      ["院线新片", "2025 · 2026 · 2027 4K & 8K"],
      ["剧集与动漫", "全季完结 · 4K · 多字幕"],
      ["体育回看", "热门赛事、UFC、FIFA+ 回放"],
    ],
    breakdownTitle: "VOD 点播详情（已包含）",
    q1: ["4K 流媒体平台", "电影与剧集", ["Netflix 4K Dolby Vision", "Disney+ 4K DV", "Prime Video", "HBO Max 4K", "Paramount+ 4K DV", "Apple TV+", "Discovery+", "Crunchyroll", "Sky · Showtime · Peacock"]],
    q2: ["亚洲与国际片库", "多语言与字幕", ["VOD China", "Asia Movies & Series", "VOD English", "Top Movies Blu-Ray"]],
    q3: ["最新大片 & Ultra HD", "每日更新", ["8K Movies (8192p)", "Top Movies Dolby 4K", "2025–2027 新片", "Marvel · Universal · DreamWorks", "James Bond 007"]],
    q4: ["类型・家庭・体育点播", "全家共享", ["少儿 4K & HD", "纪录片 4K", "脱口秀喜剧", "恐怖电影", "Soccer · FIFA+", "UFC · 摔角"]],
    adultNote: "+18 选项默认关闭 — 可按需开启并设置 PIN 锁。",
  },
  ru: {
    eyebrow: "Каталог фильмов, сериалов и VOD · 80 000+ тайтлов ежедневно",
    title: "Все платформы в одном месте.",
    uni: [
      ["Новинки", "Фильмы 2025 · 2026 · 2027 в 4K & 8K"],
      ["Сериалы и Аниме", "Все сезоны · 4K · Субтитры"],
      ["Спорт по запросу", "Матчи, UFC, FIFA+ и Повторы"],
    ],
    breakdownTitle: "Состав VOD-каталога (включено)",
    q1: ["Стриминг-платформы 4K", "Фильмы и сериалы", ["Netflix 4K Dolby Vision", "Disney+ 4K DV", "Prime Video", "HBO Max 4K", "Paramount+ 4K DV", "Apple TV+", "Discovery+", "Sky · Showtime · Peacock", "Crunchyroll · Nickelodeon"]],
    q2: ["Русский и Международный", "Multi-Audio и субтитры", ["VOD Russian", "VOD Malta", "VOD English", "Top Movies Blu-Ray", "Asia Movies & Series"]],
    q3: ["Новинки & Ultra HD", "Ежедневно", ["8K Movies (8192p)", "Top Movies Dolby 4K", "Новинки 2025–2027", "Marvel · Universal · DreamWorks", "James Bond 007"]],
    q4: ["Жанры, Семья и Спорт", "Для всей семьи", ["Детское 4K & HD", "Документальное 4K", "Стендап и комедия", "Ужасы", "Soccer · FIFA+", "UFC · Wrestling"]],
    adultNote: "Опция +18 выключена по умолчанию — включается по запросу с PIN-кодом.",
  },
  de: {
    eyebrow: "Filme, Serien & VOD-Katalog · 80.000+ Titel täglich aktualisiert",
    title: "Alle großen Plattformen vereint.",
    uni: [
      ["Neuheiten", "Filme 2025 · 2026 · 2027 in 4K & 8K"],
      ["Serien & Anime", "Komplette Staffeln · 4K · Untertitel"],
      ["Sport On Demand", "Top-Spiele, UFC, FIFA+ & Replays"],
    ],
    breakdownTitle: "VOD-Übersicht (inklusive)",
    q1: ["4K Streaming-Plattformen", "Filme & Serien", ["Netflix 4K Dolby Vision", "Disney+ 4K DV", "Prime Video", "HBO Max 4K", "Paramount+ 4K DV", "Joyn", "Sky", "Apple TV+", "Showtime · Peacock · Viaplay", "Crunchyroll · OSN+ 4K"]],
    q2: ["Deutsch & International", "Multi-Audio & Untertitel", ["VOD Germany", "VOD English", "Top Movies Blu-Ray", "Asia Movies & Series (Multi-subs)"]],
    q3: ["Aktuelle Filme & Ultra HD", "Täglich aktualisiert", ["8K Movies (8192p)", "Top Movies Dolby 4K", "Releases 2025–2027", "Marvel · Universal · DreamWorks", "James Bond 007"]],
    q4: ["Genres, Familie & Sport", "Für die ganze Familie", ["Kinder 4K & HD", "Dokus 4K", "Stand-up & Comedy", "Horrorfilme", "Soccer · FIFA+", "UFC · Wrestling"]],
    adultNote: "+18-Option ist standardmäßig aus — optional mit Kindersicherungs-PIN.",
  },
  it: {
    eyebrow: "Catalogo Film, Serie e VOD · 80.000+ titoli ogni giorno",
    title: "Tutte le piattaforme in un unico posto.",
    uni: [
      ["Nuove Uscite", "Film 2025 · 2026 · 2027 in 4K & 8K"],
      ["Serie e Anime", "Stagioni complete · 4K · Sottotitoli"],
      ["Sport On Demand", "Big Match, UFC, FIFA+ e Replay"],
    ],
    breakdownTitle: "Dettaglio catalogo VOD (incluso)",
    q1: ["Piattaforme Streaming 4K", "Film e Serie", ["Netflix 4K Dolby Vision", "Disney+ 4K DV", "Prime Video", "HBO Max 4K", "Paramount+ 4K DV", "Apple TV+", "Discovery+", "Sky · Showtime · Peacock", "Viaplay · Joyn · OSN+ 4K", "Crunchyroll · Nickelodeon"]],
    q2: ["Italiano e Internazionale", "Multi-Audio e Sottotitoli", ["VOD Italy", "VOD Malta", "VOD English", "Top Movies Blu-Ray", "Asia Movies & Series (Multi-subs)"]],
    q3: ["Ultime Uscite & Ultra HD", "Aggiornato ogni giorno", ["8K Movies (8192p)", "Top Movies Dolby 4K", "Uscite 2025–2027", "Marvel · Universal · DreamWorks", "James Bond 007"]],
    q4: ["Generi, Famiglia e Sport", "Per tutta la casa", ["Bambini 4K & HD", "Documentari 4K", "Stand-up & Comedy", "Horror", "Soccer · FIFA+", "UFC · Wrestling"]],
    adultNote: "Opzione Adulti (+18) disattivata di default — attivabile su richiesta con PIN.",
  },
  nl: {
    eyebrow: "Films, Series & VOD Catalogus · 80.000+ titels dagelijks bijgewerkt",
    title: "Alle grote platforms op één plek.",
    uni: [
      ["Nieuwe Releases", "Films 2025 · 2026 · 2027 in 4K & 8K"],
      ["Series & Anime", "Complete Seizoenen · 4K · Ondertitels"],
      ["Sport On Demand", "Topwedstrijden, UFC, FIFA+ & Replays"],
    ],
    breakdownTitle: "VOD Overzicht (inbegrepen)",
    q1: ["4K Streaming Platforms", "Films & Series", ["Netflix 4K Dolby Vision", "Disney+ 4K DV", "Prime Video", "HBO Max 4K", "Paramount+ 4K DV", "Viaplay", "Apple TV+", "Discovery+", "Sky · Showtime · Peacock", "Joyn · OSN+ 4K · Crunchyroll"]],
    q2: ["Nederlands & Internationaal", "Multi-Audio & Ondertitels", ["VOD Netherlands", "VOD Belgium (Dutch)", "VOD Belgium (French)", "VOD English", "Top Movies Blu-Ray", "Asia Movies & Series (Multi-subs)"]],
    q3: ["Nieuwe Films & Ultra HD", "Dagelijks bijgewerkt", ["8K Movies (8192p)", "Top Movies Dolby 4K", "Releases 2025–2027", "Marvel · Universal · DreamWorks", "James Bond 007"]],
    q4: ["Genres, Familie & Sport", "Voor het hele gezin", ["Kids 4K & HD", "Documentaires 4K", "Stand-up & Comedy", "Horrorfilms", "Soccer · FIFA+", "UFC · Wrestling"]],
    adultNote: "Volwassenen (+18) staat standaard uit — op verzoek te activeren met pincode.",
  },
  pl: {
    eyebrow: "Filmy, Seriale i VOD · 80 000+ tytułów aktualizowanych codziennie",
    title: "Wszystkie platformy w jednym miejscu.",
    uni: [
      ["Nowości", "Filmy 2025 · 2026 · 2027 w 4K & 8K"],
      ["Seriale i Anime", "Pełne sezony · 4K · Napisy"],
      ["Sport On Demand", "Mecze, UFC, FIFA+ i Powtórki"],
    ],
    breakdownTitle: "Katalog VOD (w zestawie)",
    q1: ["Platformy Streaming 4K", "Filmy i Seriale", ["Netflix 4K Dolby Vision", "Disney+ 4K DV", "Prime Video", "HBO Max 4K", "Paramount+ 4K DV", "Apple TV+", "Discovery+", "Sky · Showtime · Peacock", "Crunchyroll · Nickelodeon"]],
    q2: ["Polska i Świat", "Multi-Audio i Napisy", ["VOD Poland", "VOD Malta", "VOD English", "Top Movies Blu-Ray", "Asia Movies & Series (Multi-subs)"]],
    q3: ["Nowości & Ultra HD", "Codziennie", ["8K Movies (8192p)", "Top Movies Dolby 4K", "Nowości 2025–2027", "Marvel · Universal · DreamWorks", "James Bond 007"]],
    q4: ["Gatunki, Rodzina i Sport", "Dla całego domu", ["Dla Dzieci 4K & HD", "Dokumenty 4K", "Stand-up & Komedia", "Horror", "Soccer · FIFA+", "UFC · Wrestling"]],
    adultNote: "Opcja +18 wyłączona domyślnie — aktywacja na życzenie z kodem PIN.",
  },
  tr: {
    eyebrow: "Film, Dizi ve VOD Kataloğu · 80.000+ içerik her gün güncellenir",
    title: "Tüm platformlar tek yerde.",
    uni: [
      ["Yeni Çıkanlar", "2025 · 2026 · 2027 Filmleri 4K & 8K"],
      ["Dizi & Anime", "Tüm Sezonlar · 4K · Altyazılı"],
      ["Spor On Demand", "Maçlar, UFC, FIFA+ & Tekrarlar"],
    ],
    breakdownTitle: "VOD Katalog Detayı (dahil)",
    q1: ["4K Streaming Platformları", "Film & Dizi", ["Netflix 4K Dolby Vision", "Disney+ 4K DV", "Prime Video", "HBO Max 4K", "Paramount+ 4K DV", "Apple TV+", "Discovery+", "Sky · Showtime · Peacock", "Crunchyroll · Nickelodeon"]],
    q2: ["Türkçe & Uluslararası", "Çoklu Ses & Altyazı", ["VOD Turkish", "VOD English", "Top Movies Blu-Ray", "Asia Movies & Series (Multi-subs)"]],
    q3: ["Son Çıkanlar & Ultra HD", "Günlük güncellenir", ["8K Movies (8192p)", "Top Movies Dolby 4K", "2025–2027 Vizyon", "Marvel · Universal · DreamWorks", "James Bond 007"]],
    q4: ["Türler, Aile & Spor VOD", "Tüm ev için", ["Çocuk 4K & HD", "Belgesel 4K", "Stand-up & Komedi", "Korku", "Soccer · FIFA+", "UFC · Wrestling"]],
    adultNote: "+18 seçeneği varsayılan kapalıdır — isteğe bağlı PIN ile açılır.",
  },
};

export function VipDynamicCatalogue({
  lang,
  countryCode,
  page,
  bouquetOverride,
  onBouquetOverrideChange,
  onGoToPage,
  onSelectPack,
  compact = false,
}: VipDynamicCatalogueProps) {
  const c = COPY[lang] || COPY.en;
  const isRtl = lang === "ar";

  // Effective country/language currency display (visitor country first, then language default like zh->CNY, ja->JPY, ar->SAR)
  const localInfo = useMemo(() => resolveCatalogueCurrency(countryCode, lang), [countryCode, lang]);
  const catalogue = useMemo(
    () => resolveCountryCatalogue({ countryCode, bouquetIdOverride: bouquetOverride, lang }),
    [countryCode, bouquetOverride, lang]
  );
  const selectable = useMemo(() => getSelectableCatalogues(lang), [lang]);

  const p1 = getEffectivePackPrice("b2c_vip_1m");
  const p3 = getEffectivePackPrice("b2c_family_5");
  const p12 = getEffectivePackPrice("b2c_pro_20");

  const displayPrimary = (cents: number): string => {
    const local = formatCatalogueLocalPrice(cents, countryCode, lang);
    return local || fmtEur(cents, lang);
  };
  const displaySecondary = (cents: number): string | null => {
    if (!localInfo) return null;
    return `≈ ${fmtEur(cents, lang)} (${c.eurNote})`;
  };

  const heroChannels = useMemo(() => {
    const top = [
      ...(catalogue.groups[0]?.items.slice(0, 3) || []),
      ...(catalogue.groups[1]?.items.slice(0, 2) || []),
      ...(catalogue.groups[2]?.items.slice(0, 2) || []),
    ];
    return top.join(", ");
  }, [catalogue]);

  const cards = [
    { code: "b2c_vip_1m" as PortalMultiPackCode, data: p1, badge: c.badge6, title: c.title6, bonus: c.bonus6, feats: c.feats6, hi: false },
    { code: "b2c_family_5" as PortalMultiPackCode, data: p3, badge: c.badge3, title: c.title3, bonus: c.bonus3, feats: c.feats3, hi: false },
    { code: "b2c_pro_20" as PortalMultiPackCode, data: p12, badge: c.badge12, title: c.title12, bonus: c.bonus12, feats: c.feats12, hi: true },
  ];

  const flash = getChristmasFlashSaleStatus();
  const hasEndOfYearPromo = flash.active && p12.discountPct > 0;
  const promoUrgencyByLang: Record<PanelLang, string> = {
    fr: `Offre Spéciale -${p12.discountPct} % sur le 12 mois · fin le 31 déc. (${flash.jLabel})`,
    en: `Special Offer -${p12.discountPct}% on 12 mo · ends Dec 31`,
    es: `Oferta Especial -${p12.discountPct} % en 12 meses · hasta el 31 dic.`,
    pt: `Oferta Especial -${p12.discountPct}% no 12 meses · até 31 dez.`,
    ar: `عرض خاص -${p12.discountPct}% على 12 شهراً · ينتهي 31 ديسمبر`,
    ja: `特別オファー 12ヶ月 -${p12.discountPct}% · 12/31まで`,
    zh: `年终特惠 12个月 -${p12.discountPct}% · 12/31止`,
    ru: `Спецпредложение -${p12.discountPct}% на 12 мес. · до 31 дек.`,
    de: `Sonderangebot -${p12.discountPct}% (12 Mon.) · bis 31. Dez.`,
    it: `Offerta Speciale -${p12.discountPct}% su 12 mesi · fino al 31 dic.`,
    nl: `Speciale Actie -${p12.discountPct}% op 12 mnd · tot 31 dec.`,
    pl: `Oferta Specjalna -${p12.discountPct}% na 12 mies. · do 31 gru.`,
    tr: `Özel Fırsat 12 ay -%${p12.discountPct} · 31 Ara'ya kadar`,
  };
  const promoUrgencyLabel = hasEndOfYearPromo
    ? promoUrgencyByLang[lang] || promoUrgencyByLang.en
    : null;

  const pad = compact ? "p-4 sm:p-5" : "p-5 sm:p-7";

  return (
    <div
      dir={isRtl ? "rtl" : "ltr"}
      className={`relative overflow-hidden rounded-2xl border border-white/10 bg-[#060712] text-white shadow-[0_24px_60px_rgba(0,0,0,0.55)] ${pad}`}
      style={{
        backgroundImage:
          "radial-gradient(ellipse 75% 42% at 88% 12%, rgba(56,189,248,0.14), transparent 58%), radial-gradient(ellipse 68% 40% at 14% 72%, rgba(20,184,166,0.13), transparent 58%), radial-gradient(ellipse 60% 35% at 75% 96%, rgba(14,116,144,0.12), transparent 58%)",
      }}
    >
      {/* Top Bar + Expat Country Switcher */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
        <div className="flex items-center gap-2">
          <img src="/apaz-bird.svg" alt="ApazPlayer" className="h-5 w-6" />
          <span className="text-sm font-bold tracking-tight" dir="ltr">
            Apaz<span className="font-normal text-slate-300">Player</span>
          </span>
          <span className="hidden rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[10px] font-semibold text-slate-200 sm:inline-flex sm:items-center sm:gap-1.5">
            {catalogue.flagCodes.map((fc) => (
              <FlagImg key={fc} code={fc} />
            ))}
            <span>{catalogue.displayTitle}</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          {onBouquetOverrideChange && (
            <label className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] font-medium text-slate-200 hover:border-cyan-300/40">
              <Globe2 className="h-3 w-3 text-[#7dede5]" />
              <select
                value={bouquetOverride || ""}
                onChange={(e) => {
                  const val = e.target.value || null;
                  const opt = val ? selectable.find((o) => o.value === val) : null;
                  savePreferredBouquet(val, opt ? opt.label : null);
                  onBouquetOverrideChange(val);
                }}
                aria-label={c.otherCountry}
                className="max-w-[140px] cursor-pointer bg-transparent text-[10px] font-semibold text-white outline-none"
              >
                <option value="" className="bg-[#0b1020] text-white">
                  {c.otherCountry}
                </option>
                {selectable.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-[#0b1020] text-white">
                    {opt.flag} {opt.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[10px] font-bold tabular-nums text-slate-200" dir="ltr">
            {page === 1 ? "01 / 03" : page === 2 ? "02 / 03" : "03 / 03"}
          </span>
        </div>
      </div>

      {page === 1 ? (
        <div className="space-y-4">
          {/* Hero */}
          <div>
            <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[#7dede5]">
              {c.eyebrow1}
            </p>
            <h3 className="text-2xl font-extrabold leading-[1.08] tracking-tight sm:text-3xl">
              {c.heroTitle}
              <br />
              <span className="text-[#7dede5]">
                {c.heroFrom(displayPrimary(p1.priceCents))}
              </span>
            </h3>
            <p className="mt-2 max-w-2xl text-xs leading-relaxed text-slate-300 sm:text-sm">
              {c.heroSub(heroChannels)}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-teal-400/45 bg-gradient-to-r from-teal-500/20 to-sky-500/15 px-3.5 py-1.5 text-xs font-bold text-teal-100">
                <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
                <span>{c.bonusPill}</span>
              </div>
              {promoUrgencyLabel && (
                onGoToPage ? (
                  <button
                    type="button"
                    onClick={() => onGoToPage(2)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-500/15 px-3.5 py-1.5 text-xs font-bold text-amber-100 transition hover:border-amber-300/80 hover:bg-amber-500/25"
                  >
                    <span>{promoUrgencyLabel} →</span>
                  </button>
                ) : (
                  <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/50 bg-amber-500/15 px-3.5 py-1.5 text-xs font-bold text-amber-100">
                    <span>{promoUrgencyLabel}</span>
                  </div>
                )
              )}
            </div>
          </div>

          {/* Visual */}
          <div className="relative h-44 overflow-hidden rounded-2xl border border-cyan-300/25 bg-[#070b14] shadow-[0_14px_38px_rgba(0,0,0,0.45)] sm:h-52">
            <img
              src="/vip/hero-tv-app.jpg"
              alt="ApazPlayer TV"
              className="h-full w-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#06090f]/80 via-transparent to-transparent" />
            <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#060712]/75 px-3 py-1 text-[10px] font-semibold text-slate-100 backdrop-blur-sm">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                {c.caption}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#060712]/75 px-3 py-1 text-[10px] font-semibold text-white backdrop-blur-sm">
                {catalogue.flagCodes.map((fc) => (
                  <FlagImg key={fc} code={fc} />
                ))}
                <span>{catalogue.displayTitle}</span>
              </span>
            </div>
          </div>

          {/* Trust Rows */}
          <div className="grid gap-2">
            {c.trust.map(([title, sub]) => (
              <div
                key={title}
                className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.045] px-3.5 py-2.5"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-emerald-400 bg-emerald-500/20 text-emerald-300">
                  <Check className="h-3.5 w-3.5" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-white sm:text-sm">{title}</p>
                  <p className="text-[10px] text-slate-400 sm:text-xs">{sub}</p>
                </div>
              </div>
            ))}
          </div>

        </div>
      ) : page === 2 ? (
        <div className="space-y-3.5">
          {/* Guard banner */}
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 rounded-xl border border-teal-400/40 bg-gradient-to-r from-teal-500/16 via-sky-500/10 to-teal-500/16 px-3 py-2 text-xs font-bold text-teal-100">
            {c.guard.map((g, i) => (
              <React.Fragment key={g}>
                {i > 0 && <span className="text-emerald-400">•</span>}
                <span>✓ {g}</span>
              </React.Fragment>
            ))}
          </div>
          {promoUrgencyLabel && (
            <div className="flex justify-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/45 bg-amber-500/15 px-3.5 py-1 text-[11px] font-bold text-amber-100">
                {promoUrgencyLabel}
              </span>
            </div>
          )}

          {/* DYNAMIC COUNTRY CHANNEL SHOWCASE */}
          <div className="rounded-2xl border border-[#7dede5]/25 bg-gradient-to-br from-[#10182a]/80 to-[#0c101e]/90 p-3.5 shadow-[0_12px_32px_rgba(0,0,0,0.35)]">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
              <div>
                <div className="mb-0.5 flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.12em] text-[#7dede5]">
                  {catalogue.flagCodes.map((fc) => (
                    <FlagImg key={fc} code={fc} />
                  ))}
                  <span>{c.sampleKicker}</span>
                </div>
                <p className="flex items-center gap-1.5 text-sm font-extrabold text-white sm:text-base">
                  <Tv className="h-4 w-4 text-[#7dede5]" />
                  <span>{catalogue.displayTitle}</span>
                </p>
              </div>
              <span
                className="rounded-full border border-emerald-400/45 bg-emerald-500/15 px-2.5 py-1 text-[10px] font-bold text-emerald-100"
                dir="ltr"
              >
                Full HD · 4K · 8K · 60 FPS
              </span>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              {catalogue.groups.map((grp) => (
                <div
                  key={grp.label}
                  className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5"
                >
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wide text-slate-100">
                      <span className={`h-2 w-2 rounded-full ${DOT_CLASS[grp.dot]}`} />
                      {grp.label}
                    </span>
                    <span className="truncate text-[9px] font-semibold text-slate-400">
                      {grp.sub}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {grp.items.map((item, idx) => (
                      <span
                        key={item}
                        dir="auto"
                        className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold leading-tight ${
                          idx < grp.hiCount
                            ? PILL_HI_CLASS[grp.dot]
                            : "border-white/10 bg-white/[0.06] text-slate-200"
                        }`}
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Real VOD Logos Strip */}
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#060911]/60 px-3 py-2">
              <span className="text-[9px] font-extrabold uppercase tracking-wider text-[#7dede5]">
                {c.vodLabel}
              </span>
              <div className="flex flex-1 flex-wrap items-center justify-around gap-3 px-1" dir="ltr">
                {STREAMING_LOGOS.map((l) => (
                  <img
                    key={l.alt}
                    src={l.src}
                    alt={l.alt}
                    className={`object-contain opacity-95 ${l.lg ? "h-4" : "h-3"} ${
                      l.inv ? "brightness-0 invert" : ""
                    }`}
                  />
                ))}
              </div>
              <span
                className="rounded-full border border-white/15 bg-white/10 px-2 py-0.5 text-[9px] font-bold text-slate-200"
                dir="ltr"
              >
                {c.vodMore}
              </span>
            </div>

            <p className="mt-2 text-center text-[10px] text-slate-400">{c.footNote}</p>
          </div>

          {/* Reassurance Footer */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {c.rb.map(([title, sub]) => (
              <div
                key={title}
                className="rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-2"
              >
                <p className="flex items-center gap-1 text-[10px] font-bold text-white">
                  <ShieldCheck className="h-3 w-3 shrink-0 text-[#7dede5]" />
                  <span className="truncate">{title}</span>
                </p>
                <p className="mt-0.5 truncate text-[9px] text-slate-400">{sub}</p>
              </div>
            ))}
          </div>
        </div>
      ) : (() => {
        const v = VOD_PAGE3_COPY[lang] || VOD_PAGE3_COPY.en;
        const uniImgs = ["/vip/universe-cinema.jpg", "/vip/universe-series.jpg", "/vip/universe-sports.jpg"];
        const quads: Array<{ dot: "cine" | "general" | "sport" | "kids"; data: [string, string, string[]] }> = [
          { dot: "cine", data: v.q1 },
          { dot: "general", data: v.q2 },
          { dot: "sport", data: v.q3 },
          { dot: "kids", data: v.q4 },
        ];
        return (
          <div className="space-y-3.5">
            <div>
              <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#7dede5]">
                {v.eyebrow}
              </p>
              <h3 className="text-xl font-extrabold leading-tight tracking-tight text-white sm:text-2xl">
                {v.title}
              </h3>
            </div>

            {/* High-impact proof & fresh content first (above the fold) */}
            <VipFeaturedReleasesStrip lang={lang} />

            <VipSetupShowcaseStrip lang={lang} />

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {v.uni.map(([kicker, text], idx) => (
                <div
                  key={kicker}
                  className="relative h-28 overflow-hidden rounded-xl border border-white/10 bg-[#06090f]"
                >
                  <img
                    src={uniImgs[idx]}
                    alt=""
                    className="h-full w-full object-cover object-center"
                  />
                  <div className="absolute inset-x-2.5 bottom-2">
                    <p className="text-[9px] font-extrabold uppercase tracking-wider text-[#7dede5]">
                      {kicker}
                    </p>
                    <p className="text-[11px] font-bold leading-tight text-white">
                      {text}
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {STREAMING_LOGOS.map((l) => (
                <div
                  key={l.alt}
                  className="flex h-12 items-center justify-center rounded-xl border border-white/10 bg-white/[0.045] px-3"
                >
                  <img
                    src={l.src}
                    alt={l.alt}
                    className={`max-h-6 max-w-full object-contain ${l.inv ? "brightness-0 invert opacity-95" : "opacity-95"}`}
                  />
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {["+ Sky", "+ Showtime", "+ Peacock", "+ Viaplay", "+ Joyn", "+ Nickelodeon", "+ OSN+ 4K", "+ Marvel", "+ Universal", "+ DreamWorks"].map((p) => (
                <span
                  key={p}
                  className="rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-0.5 text-[10px] font-semibold text-slate-200"
                >
                  {p}
                </span>
              ))}
            </div>

            <div className="rounded-2xl border border-[#7dede5]/20 bg-[#070d19]/80 p-3.5">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
                <span className="text-xs font-extrabold text-white sm:text-sm">
                  {v.breakdownTitle}
                </span>
                <span className="rounded-full border border-teal-400/40 bg-teal-500/15 px-2.5 py-0.5 text-[10px] font-bold text-teal-100" dir="ltr">
                  8K · 4K HDR · Dolby Vision
                </span>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {quads.map(({ dot, data: [title, sub, items] }) => (
                  <div
                    key={title}
                    className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5"
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wide text-slate-100">
                        <span className={`h-2 w-2 rounded-full ${DOT_CLASS[dot]}`} />
                        {title}
                      </span>
                      <span className="truncate text-[9px] font-semibold text-slate-400">{sub}</span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {items.map((item, idx) => (
                        <span
                          key={item}
                          className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold leading-tight ${
                            idx < 3
                              ? PILL_HI_CLASS[dot]
                              : "border-white/10 bg-white/[0.06] text-slate-200"
                          }`}
                        >
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-[#ff5fa2]/35 bg-gradient-to-r from-[#ff5fa2]/[0.12] via-purple-500/[0.10] to-[#00e5ff]/[0.08] px-3.5 py-2.5 shadow-[0_8px_24px_-12px_rgba(255,95,162,0.5)] backdrop-blur-md">
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-gradient-to-r from-[#ff5fa2] to-[#a855f7] px-2.5 py-0.5 text-[10.5px] font-black tracking-wide text-white shadow-[0_0_14px_-3px_rgba(255,95,162,0.75)]">
                  <Lock className="h-3 w-3 stroke-[2.4]" />
                  +18
                </span>
                <p className="text-center text-[11.5px] font-medium leading-snug text-slate-100">
                  {v.adultNote}
                </p>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

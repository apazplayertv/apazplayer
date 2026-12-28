"use client";

import React, { useMemo } from "react";
import { Check, ChevronRight, Globe2, ShieldCheck, Sparkles, Tv } from "lucide-react";
import type { PanelLang } from "@/lib/i18n";
import {
  formatLocalApproxPrice,
  LOCAL_CURRENCY_NOTE,
  resolveLocalCurrency,
} from "@/lib/local-currency";
import {
  PORTAL_MULTI_PACKS,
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
  page: 1 | 2;
  bouquetOverride?: string | null;
  onBouquetOverrideChange?: (value: string | null) => void;
  onGoToPage?: (page: 1 | 2) => void;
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
    eyebrow1: "CATALOGUE VIP OFFICIEL · 01 / 02",
    heroTitle: "TV 4K + 80 000 Films & Séries.",
    heroFrom: (p) => `Dès ${p}/mois.`,
    heroSub: (ch) => `${ch}, Netflix, Disney+, Prime Video et plus de 80 000 films & séries en 4K / 8K — directement sur votre TV, console ou ordinateur.`,
    bonusPill: "Jusqu'à 3 licences ApazPlayer offertes (valeur 29,97 €)",
    caption: "Qualité cinéma 4K HDR & 8K · Technologie Anti-Freeze 99,9 %",
    trust: [
      ["Garantie 14 jours incluse", "Paiement unique sécurisé · Aucun renouvellement automatique"],
      ["Activé à distance sur votre TV / PS5", "Clé en main dans la journée (7j/7) · Zéro configuration"],
      ["Support prioritaire 7j/7", "Remboursement accessible depuis votre espace membre"],
    ],
    stripTitle: "3 mois · 6 mois · 12 mois",
    stripSub: "paiement unique",
    stripCta: "Chaînes & offres p. 2 →",
    p2Eyebrow: "PAIEMENT UNIQUE · ZÉRO PRÉLÈVEMENT AUTOMATIQUE",
    p2Title: "Choisissez votre Pass VIP.",
    guard: ["Paiement unique", "Garantie 14 jours", "Sans engagement"],
    badge3: "TRIMESTRIEL",
    badge6: "FLEXIBLE",
    badge12: "OFFRE SPÉCIALE",
    title3: "3 Mois",
    title6: "6 Mois",
    title12: "1 An",
    perMo: (p) => `soit ${p}/mois`,
    bonus3: "+ 1 licence App 1 An OFFERTE",
    bonus6: "+ 2 licences App 1 An OFFERTES",
    bonus12: "+ 3 licences App À VIE OFFERTES",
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
    eyebrow1: "OFFICIAL VIP CATALOGUE · 01 / 02",
    heroTitle: "4K TV + 80,000 Movies & Series.",
    heroFrom: (p) => `From ${p}/mo.`,
    heroSub: (ch) => `${ch}, Netflix, Disney+, Prime Video & 80,000+ movies & series in 4K / 8K — straight to your TV, console or computer.`,
    bonusPill: "Up to 3 free ApazPlayer licenses included",
    caption: "4K HDR & 8K Cinema Quality · 99.9% Anti-Freeze Technology",
    trust: [
      ["14-day guarantee included", "One-time secure payment · Zero auto-renewal"],
      ["Activated remotely on your TV / PS5", "Turnkey same-day setup (7/7) · Zero configuration"],
      ["Priority 7/7 support", "Refund available directly from your member area"],
    ],
    stripTitle: "3 mo · 6 mo · 12 mo",
    stripSub: "one-time payment",
    stripCta: "Channels & plans p. 2 →",
    p2Eyebrow: "ONE-TIME PAYMENT · NO AUTO-RENEWAL",
    p2Title: "Choose your VIP Pass.",
    guard: ["One-time payment", "14-day guarantee", "No commitment"],
    badge3: "QUARTERLY",
    badge6: "FLEXIBLE",
    badge12: "SPECIAL OFFER",
    title3: "3 Months",
    title6: "6 Months",
    title12: "1 Year",
    perMo: (p) => `${p}/mo`,
    bonus3: "+ 1 FREE 1-Year App License",
    bonus6: "+ 2 FREE 1-Year App Licenses",
    bonus12: "+ 3 FREE Lifetime App Licenses",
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
    eyebrow1: "CATÁLOGO VIP OFICIAL · 01 / 02",
    heroTitle: "TV 4K + 80.000 Películas y Series.",
    heroFrom: (p) => `Desde ${p}/mes.`,
    heroSub: (ch) => `${ch}, Netflix, Disney+, Prime Video y +80.000 películas y series en 4K / 8K en tu TV, consola o PC.`,
    bonusPill: "Hasta 3 licencias ApazPlayer gratis incluidas",
    caption: "Calidad cine 4K HDR & 8K · Tecnología Anti-Freeze 99,9 %",
    trust: [
      ["Garantía 14 días incluida", "Pago único seguro · Sin renovación automática"],
      ["Activado a distancia en tu TV / PS5", "Listo el mismo día (7/7) · Cero configuración"],
      ["Soporte prioritario 7/7", "Reembolso disponible desde tu espacio miembro"],
    ],
    stripTitle: "3 meses · 6 meses · 12 meses",
    stripSub: "pago único",
    stripCta: "Canales y planes pág. 2 →",
    p2Eyebrow: "PAGO ÚNICO · SIN RENOVACIÓN AUTOMÁTICA",
    p2Title: "Elige tu Pase VIP.",
    guard: ["Pago único", "Garantía 14 días", "Sin permanencia"],
    badge3: "TRIMESTRAL",
    badge6: "FLEXIBLE",
    badge12: "OFERTA ESPECIAL",
    title3: "3 Meses",
    title6: "6 Meses",
    title12: "1 Año",
    perMo: (p) => `${p}/mes`,
    bonus3: "+ 1 licencia App 1 Año GRATIS",
    bonus6: "+ 2 licencias App 1 Año GRATIS",
    bonus12: "+ 3 licencias App DE POR VIDA",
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
    eyebrow1: "CATÁLOGO VIP OFICIAL · 01 / 02",
    heroTitle: "TV 4K + 80.000 Filmes e Séries.",
    heroFrom: (p) => `A partir de ${p}/mês.`,
    heroSub: (ch) => `${ch}, Netflix, Disney+, Prime Video e +80.000 filmes e séries em 4K / 8K na sua TV, console ou PC.`,
    bonusPill: "Até 3 licenças ApazPlayer grátis incluídas",
    caption: "Qualidade cinema 4K HDR & 8K · Tecnologia Anti-Freeze 99,9 %",
    trust: [
      ["Garantia 14 dias incluída", "Pagamento único seguro · Sem renovação automática"],
      ["Ativado à distância na sua TV / PS5", "Pronto no mesmo dia (7/7) · Zero configuração"],
      ["Suporte prioritário 7/7", "Reembolso direto pela sua área de membro"],
    ],
    stripTitle: "3 meses · 6 meses · 12 meses",
    stripSub: "pagamento único",
    stripCta: "Canais e planos pág. 2 →",
    p2Eyebrow: "PAGAMENTO ÚNICO · SEM RENOVAÇÃO AUTOMÁTICA",
    p2Title: "Escolha seu Passe VIP.",
    guard: ["Pagamento único", "Garantia 14 dias", "Sem fidelidade"],
    badge3: "TRIMESTRAL",
    badge6: "FLEXÍVEL",
    badge12: "OFERTA ESPECIAL",
    title3: "3 Meses",
    title6: "6 Meses",
    title12: "1 Ano",
    perMo: (p) => `${p}/mês`,
    bonus3: "+ 1 licença App 1 Ano GRÁTIS",
    bonus6: "+ 2 licenças App 1 Ano GRÁTIS",
    bonus12: "+ 3 licenças App VITALÍCIAS",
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
    eyebrow1: "كتالوج VIP الرسمي · 01 / 02",
    heroTitle: "قنوات 4K + 80,000 فيلم ومسلسل.",
    heroFrom: (p) => `ابتداءً من ${p}/شهر`,
    heroSub: (ch) => `${ch}، Netflix، Disney+، Prime Video وأكثر من 80,000 فيلم ومسلسل بدقة 4K / 8K مباشرة على شاشتك.`,
    bonusPill: "حتى 3 تراخيص ApazPlayer مجانية مشمولة",
    caption: "جودة سينمائية 4K HDR و 8K · تقنية ثبات 99.9%",
    trust: [
      ["ضمان 14 يوماً مشمول", "دفع آمن لمرة واحدة · بدون تجديد تلقائي"],
      ["تفعيل عن بُعد على التلفاز أو PS5", "جاهز في نفس اليوم (7/7) · بدون إعدادات"],
      ["دعم فني أولوية 7/7", "طلب الاسترداد متاح مباشرة من حسابك"],
    ],
    stripTitle: "3 أشهر · 6 أشهر · 12 شهراً",
    stripSub: "دفع لمرة واحدة",
    stripCta: "القنوات والأسعار ص 2 ←",
    p2Eyebrow: "دفع لمرة واحدة · بدون تجديد تلقائي",
    p2Title: "اختر باقة VIP الخاصة بك.",
    guard: ["دفع لمرة واحدة", "ضمان 14 يوماً", "بدون التزام"],
    badge3: "ربع سنوي",
    badge6: "مرن",
    badge12: "عرض خاص",
    title3: "3 أشهر",
    title6: "6 أشهر",
    title12: "12 شهراً",
    perMo: (p) => `${p}/شهر`,
    bonus3: "+ ترخيص سنة مجاناً",
    bonus6: "+ ترخيصان سنة مجاناً",
    bonus12: "+ 3 تراخيص مدى الحياة مجاناً",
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
    eyebrow1: "公式VIPカタログ · 01 / 02",
    heroTitle: "4Kテレビ + 80,000本以上の映画・ドラマ。",
    heroFrom: (p) => `月額 ${p}〜`,
    heroSub: (ch) => `${ch}、Netflix、Disney+、Prime Video、さらに80,000本以上の映画・ドラマを4K / 8Kでお届けします。`,
    bonusPill: "ApazPlayerライセンス最大3本無料付き",
    caption: "4K HDR & 8K シネマ画質 · アンチフリーズ技術 99.9%",
    trust: [
      ["14日間返金保証付き", "一回払い・自動更新なし"],
      ["TV / PS5へ遠隔アクティベーション", "当日中に設定完了 (7/7) · 手動設定不要"],
      ["毎日VIPサポート", "会員ページから直接リクエスト可能"],
    ],
    stripTitle: "3ヶ月 · 6ヶ月 · 12ヶ月",
    stripSub: "一回払い",
    stripCta: "チャンネル＆料金 p.2 →",
    p2Eyebrow: "一回払い · 自動更新なし",
    p2Title: "VIPパスをお選びください。",
    guard: ["一回払い", "14日間保証", "縛りなし"],
    badge3: "3ヶ月",
    badge6: "フレキシブル",
    badge12: "特別オファー",
    title3: "3ヶ月",
    title6: "6ヶ月",
    title12: "1年",
    perMo: (p) => `${p}/月`,
    bonus3: "+ 1年ライセンス1本無料",
    bonus6: "+ 1年ライセンス2本無料",
    bonus12: "+ 永久ライセンス3本無料",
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
    eyebrow1: "官方 VIP 目录 · 01 / 02",
    heroTitle: "4K 电视 + 80,000 部电影和剧集。",
    heroFrom: (p) => `低至 ${p}/月`,
    heroSub: (ch) => `${ch}、Netflix、Disney+、Prime Video 及 80,000+ 部 4K / 8K 影视剧，直达您的电视与主机。`,
    bonusPill: "最高赠送 3 个 ApazPlayer 授权",
    caption: "4K HDR & 8K 影院级画质 · 99.9% 防卡顿技术",
    trust: [
      ["包含14天退款保障", "安全一次性付款 · 无自动续费"],
      ["远程激活您的电视 / PS5", "当天一站式开通 (7/7) · 零配置"],
      ["7/7 优先客服支持", "可在会员中心直接申请退款"],
    ],
    stripTitle: "3个月 · 6个月 · 12个月",
    stripSub: "一次性付款",
    stripCta: "频道与价格 p.2 →",
    p2Eyebrow: "一次性付款 · 无自动续费",
    p2Title: "选择您的 VIP 通行证。",
    guard: ["一次性付款", "14天保障", "无合约绑定"],
    badge3: "季度",
    badge6: "灵活",
    badge12: "限时特惠",
    title3: "3 个月",
    title6: "6 个月",
    title12: "1 年",
    perMo: (p) => `${p}/月`,
    bonus3: "+ 赠送 1 个 1年期授权",
    bonus6: "+ 赠送 2 个 1年期授权",
    bonus12: "+ 赠送 3 个终身授权",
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
    eyebrow1: "ОФИЦИАЛЬНЫЙ VIP-КАТАЛОГ · 01 / 02",
    heroTitle: "ТВ 4K + 80 000 фильмов и сериалов.",
    heroFrom: (p) => `От ${p}/мес.`,
    heroSub: (ch) => `${ch}, Netflix, Disney+, Prime Video и 80 000+ фильмов и сериалов в 4K / 8K на ТВ, PS5 и ПК.`,
    bonusPill: "До 3 бесплатных лицензий ApazPlayer",
    caption: "Качество 4K HDR & 8K · Антифриз 99,9 %",
    trust: [
      ["Гарантия 14 дней включена", "Разовый платёж · Без автопродления"],
      ["Удалённая активация на ТВ / PS5", "Готово в тот же день (7/7) · Без настройки"],
      ["Приоритетная поддержка 7/7", "Возврат доступен в личном кабинете"],
    ],
    stripTitle: "3 мес · 6 мес · 12 мес",
    stripSub: "разовый платёж",
    stripCta: "Каналы и тарифы стр. 2 →",
    p2Eyebrow: "РАЗОВЫЙ ПЛАТЁЖ · БЕЗ АВТОПРОДЛЕНИЯ",
    p2Title: "Выберите свой VIP-пасс.",
    guard: ["Разовый платёж", "Гарантия 14 дней", "Без обязательств"],
    badge3: "3 МЕС.",
    badge6: "ГИБКИЙ",
    badge12: "СПЕЦПРЕДЛОЖЕНИЕ",
    title3: "3 Месяца",
    title6: "6 Месяцев",
    title12: "1 Год",
    perMo: (p) => `${p}/мес`,
    bonus3: "+ 1 лицензия на 1 год БЕСПЛАТНО",
    bonus6: "+ 2 лицензии на 1 год БЕСПЛАТНО",
    bonus12: "+ 3 лицензии НАВСЕГДА",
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
    eyebrow1: "OFFIZIELLER VIP-KATALOG · 01 / 02",
    heroTitle: "4K TV + 80.000 Filme & Serien.",
    heroFrom: (p) => `Ab ${p}/Monat.`,
    heroSub: (ch) => `${ch}, Netflix, Disney+, Prime Video & über 80.000 Filme & Serien in 4K / 8K auf TV, PS5 & PC.`,
    bonusPill: "Bis zu 3 kostenlose ApazPlayer-Lizenzen",
    caption: "4K HDR & 8K Kinoqualität · 99,9 % Anti-Freeze",
    trust: [
      ["14-Tage-Garantie inklusive", "Sichere Einmalzahlung · Kein Abo"],
      ["Aus der Ferne auf TV / PS5 aktiviert", "Am selben Tag einsatzbereit (7/7)"],
      ["Prioritäts-Support 7/7", "Erstattung direkt im Mitgliederbereich"],
    ],
    stripTitle: "3 Mon. · 6 Mon. · 12 Mon.",
    stripSub: "Einmalzahlung",
    stripCta: "Sender & Preise S. 2 →",
    p2Eyebrow: "EINMALZAHLUNG · KEINE VERLÄNGERUNG",
    p2Title: "Wählen Sie Ihren VIP-Pass.",
    guard: ["Einmalzahlung", "14-Tage-Garantie", "Keine Bindung"],
    badge3: "3 MONATE",
    badge6: "FLEXIBEL",
    badge12: "SONDERANGEBOT",
    title3: "3 Monate",
    title6: "6 Monate",
    title12: "1 Jahr",
    perMo: (p) => `${p}/Mon.`,
    bonus3: "+ 1 Jahreslizenz GRATIS",
    bonus6: "+ 2 Jahreslizenzen GRATIS",
    bonus12: "+ 3 Lifetime-Lizenzen GRATIS",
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
    eyebrow1: "CATALOGO VIP UFFICIALE · 01 / 02",
    heroTitle: "TV 4K + 80.000 Film e Serie.",
    heroFrom: (p) => `Da ${p}/mese.`,
    heroSub: (ch) => `${ch}, Netflix, Disney+, Prime Video e 80.000+ film e serie in 4K / 8K su TV, PS5 e PC.`,
    bonusPill: "Fino a 3 licenze ApazPlayer gratis",
    caption: "Qualità cinema 4K HDR & 8K · Anti-Freeze 99,9%",
    trust: [
      ["Garanzia 14 giorni inclusa", "Pagamento unico · Nessun rinnovo"],
      ["Attivato da remoto su TV / PS5", "Pronto in giornata (7/7)"],
      ["Supporto prioritario 7/7", "Rimborso disponibile dall'area membri"],
    ],
    stripTitle: "3 mesi · 6 mesi · 12 mesi",
    stripSub: "pagamento unico",
    stripCta: "Canali e prezzi p. 2 →",
    p2Eyebrow: "PAGAMENTO UNICO · NESSUN RINNOVO",
    p2Title: "Scegli il tuo Pass VIP.",
    guard: ["Pagamento unico", "Garanzia 14 giorni", "Senza vincoli"],
    badge3: "3 MESI",
    badge6: "FLESSIBILE",
    badge12: "OFFERTA SPECIALE",
    title3: "3 Mesi",
    title6: "6 Mesi",
    title12: "1 Anno",
    perMo: (p) => `${p}/mese`,
    bonus3: "+ 1 licenza 1 Anno GRATIS",
    bonus6: "+ 2 licenze 1 Anno GRATIS",
    bonus12: "+ 3 licenze A VITA GRATIS",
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
    eyebrow1: "OFFICIËLE VIP-CATALOGUS · 01 / 02",
    heroTitle: "4K TV + 80.000 Films & Series.",
    heroFrom: (p) => `Vanaf ${p}/mnd.`,
    heroSub: (ch) => `${ch}, Netflix, Disney+, Prime Video en 80.000+ films & series in 4K / 8K op tv, PS5 en pc.`,
    bonusPill: "Tot 3 gratis ApazPlayer-licenties",
    caption: "4K HDR & 8K bioscoopkwaliteit · 99,9% Anti-Freeze",
    trust: [
      ["14 dagen garantie inbegrepen", "Eenmalige betaling · Geen abonnement"],
      ["Op afstand geactiveerd op TV / PS5", "Dezelfde dag klaar (7/7)"],
      ["Prioriteitssupport 7/7", "Terugbetaling direct in je ledenzone"],
    ],
    stripTitle: "3 mnd · 6 mnd · 12 mnd",
    stripSub: "eenmalig",
    stripCta: "Zenders & prijzen p. 2 →",
    p2Eyebrow: "EENMALIGE BETALING · GEEN VERLENGING",
    p2Title: "Kies je VIP-Pas.",
    guard: ["Eenmalige betaling", "14 dagen garantie", "Vrijblijvend"],
    badge3: "3 MND",
    badge6: "FLEXIBEL",
    badge12: "SPECIALE AANBIEDING",
    title3: "3 Maanden",
    title6: "6 Maanden",
    title12: "1 Jaar",
    perMo: (p) => `${p}/mnd`,
    bonus3: "+ 1 Jaarlicentie GRATIS",
    bonus6: "+ 2 Jaarlicenties GRATIS",
    bonus12: "+ 3 Lifetime-licenties GRATIS",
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
    eyebrow1: "OFICJALNY KATALOG VIP · 01 / 02",
    heroTitle: "TV 4K + 80 000 Filmów i Seriali.",
    heroFrom: (p) => `Od ${p}/mies.`,
    heroSub: (ch) => `${ch}, Netflix, Disney+, Prime Video oraz 80 000+ filmów i seriali w 4K / 8K na TV, PS5 i PC.`,
    bonusPill: "Do 3 darmowych licencji ApazPlayer",
    caption: "Jakość 4K HDR & 8K · 99,9% Anti-Freeze",
    trust: [
      ["14 dni gwarancji w zestawie", "Jednorazowa płatność · Bez subskrypcji"],
      ["Zdalna aktywacja na TV / PS5", "Gotowe tego samego dnia (7/7)"],
      ["Wsparcie priorytetowe 7/7", "Zwrot w Strefie Członkowskiej"],
    ],
    stripTitle: "3 mies. · 6 mies. · 12 mies.",
    stripSub: "jednorazowo",
    stripCta: "Kanały i ceny str. 2 →",
    p2Eyebrow: "PŁATNOŚĆ JEDNORAZOWA · BEZ ODNAWIANIA",
    p2Title: "Wybierz swój VIP Pass.",
    guard: ["Jednorazowa płatność", "14 dni gwarancji", "Bez zobowiązań"],
    badge3: "3 MIES.",
    badge6: "ELASTYCZNY",
    badge12: "OFERTA SPECJALNA",
    title3: "3 Miesiące",
    title6: "6 Miesięcy",
    title12: "1 Rok",
    perMo: (p) => `${p}/mies.`,
    bonus3: "+ 1 licencja 1 Rok GRATIS",
    bonus6: "+ 2 licencje 1 Rok GRATIS",
    bonus12: "+ 3 licencje Lifetime GRATIS",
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
    eyebrow1: "RESMİ VIP KATALOG · 01 / 02",
    heroTitle: "4K TV + 80.000 Film ve Dizi.",
    heroFrom: (p) => `${p}/ay'dan`,
    heroSub: (ch) => `${ch}, Netflix, Disney+, Prime Video ve 80.000+ film ve dizi 4K / 8K kalitesinde TV, PS5 ve PC'nizde.`,
    bonusPill: "3 adede kadar ücretsiz ApazPlayer lisansı",
    caption: "4K HDR & 8K sinema kalitesi · %99,9 Anti-Freeze",
    trust: [
      ["14 gün garanti dahil", "Tek seferlik ödeme · Abonelik yok"],
      ["TV / PS5 üzerinde uzaktan aktivasyon", "Aynı gün hazır (7/7)"],
      ["Öncelikli 7/7 destek", "Üye Alanında doğrudan iade"],
    ],
    stripTitle: "3 ay · 6 ay · 12 ay",
    stripSub: "tek seferlik",
    stripCta: "Kanallar ve fiyatlar s. 2 →",
    p2Eyebrow: "TEK SEFERLİK ÖDEME · YENİLEME YOK",
    p2Title: "VIP Pass'ınızı seçin.",
    guard: ["Tek seferlik ödeme", "14 gün garanti", "Taahhütsüz"],
    badge3: "3 AY",
    badge6: "ESNEK",
    badge12: "ÖZEL TEKLİF",
    title3: "3 Ay",
    title6: "6 Ay",
    title12: "1 Yıl",
    perMo: (p) => `${p}/ay`,
    bonus3: "+ 1 Yıllık Lisans ÜCRETSİZ",
    bonus6: "+ 2 Yıllık Lisans ÜCRETSİZ",
    bonus12: "+ 3 Ömür Boyu Lisans ÜCRETSİZ",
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
  const promo = YEAR_END_SOFT_PRICES[code];
  if (promo && promo.discountPct > 0) return { ...promo, months: base.months };
  return { priceCents: base.priceCents, compareAtCents: base.compareAtCents, discountPct: 0, months: base.months };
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
  cine: "bg-pink-400 shadow-[0_0_8px_rgba(244,114,182,0.75)]",
  general: "bg-sky-400 shadow-[0_0_8px_rgba(56,189,248,0.75)]",
  kids: "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.75)]",
};

const PILL_HI_CLASS: Record<"sport" | "cine" | "general" | "kids", string> = {
  sport: "border-cyan-300/35 bg-cyan-300/15 text-white",
  cine: "border-pink-400/35 bg-pink-500/15 text-pink-100",
  general: "border-sky-400/35 bg-sky-500/15 text-sky-100",
  kids: "border-amber-400/35 bg-amber-500/15 text-amber-100",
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

  // Effective country code for currency display (if user picked an explicit cc:XX via expat switcher, keep visitor's real billing currency unless none)
  const localInfo = useMemo(() => resolveLocalCurrency(countryCode), [countryCode]);
  const catalogue = useMemo(
    () => resolveCountryCatalogue({ countryCode, bouquetIdOverride: bouquetOverride, lang }),
    [countryCode, bouquetOverride, lang]
  );
  const selectable = useMemo(() => getSelectableCatalogues(lang), [lang]);

  const p3 = getEffectivePackPrice("b2c_family_5");
  const p6 = getEffectivePackPrice("b2c_home_10");
  const p12 = getEffectivePackPrice("b2c_pro_20");

  const displayPrimary = (cents: number): string => {
    const local = formatLocalApproxPrice(cents, countryCode, lang);
    return local ? local.replace(/^≈\s*/, "") : fmtEur(cents, lang);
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
    { code: "b2c_family_5" as PortalMultiPackCode, data: p3, badge: c.badge3, title: c.title3, bonus: c.bonus3, feats: c.feats3, hi: false },
    { code: "b2c_home_10" as PortalMultiPackCode, data: p6, badge: c.badge6, title: c.title6, bonus: c.bonus6, feats: c.feats6, hi: false },
    { code: "b2c_pro_20" as PortalMultiPackCode, data: p12, badge: c.badge12, title: c.title12, bonus: c.bonus12, feats: c.feats12, hi: true },
  ];

  const pad = compact ? "p-4 sm:p-5" : "p-5 sm:p-7";

  return (
    <div
      dir={isRtl ? "rtl" : "ltr"}
      className={`relative overflow-hidden rounded-2xl border border-white/10 bg-[#060712] text-white shadow-[0_24px_60px_rgba(0,0,0,0.55)] ${pad}`}
      style={{
        backgroundImage:
          "radial-gradient(ellipse 80% 42% at 88% 12%, rgba(236,72,153,0.20), transparent 55%), radial-gradient(ellipse 68% 40% at 14% 72%, rgba(168,85,247,0.16), transparent 56%), radial-gradient(ellipse 60% 35% at 75% 96%, rgba(64,186,255,0.14), transparent 55%)",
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
                onChange={(e) => onBouquetOverrideChange(e.target.value || null)}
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
            {page === 1 ? "01 / 02" : "02 / 02"}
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
                {c.heroFrom(displayPrimary(Math.round(p12.priceCents / 12)))}
              </span>
            </h3>
            <p className="mt-2 max-w-2xl text-xs leading-relaxed text-slate-300 sm:text-sm">
              {c.heroSub(heroChannels)}
            </p>
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-emerald-400/50 bg-gradient-to-r from-emerald-500/25 to-pink-500/15 px-3.5 py-1.5 text-xs font-bold text-emerald-100">
              <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
              <span>{c.bonusPill}</span>
            </div>
          </div>

          {/* Visual */}
          <div className="relative h-44 overflow-hidden rounded-2xl border border-pink-400/35 bg-[#0d0a1a] shadow-[0_14px_38px_rgba(190,24,93,0.22)] sm:h-52">
            <img
              src="/vip/hero-cinema.jpg"
              alt=""
              className="h-full w-full object-cover brightness-105 saturate-125"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#060712]/90 via-[#060712]/20 to-transparent" />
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

          {/* Bottom Price Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 text-[#060911] shadow-xl">
            <div>
              <p className="text-sm font-extrabold sm:text-base">{c.stripTitle}</p>
              <p className="text-xs font-semibold text-slate-700" dir="ltr">
                {displayPrimary(p3.priceCents)} · {displayPrimary(p6.priceCents)} ·{" "}
                <span className="font-extrabold text-emerald-700">
                  {displayPrimary(p12.priceCents)}
                </span>{" "}
                <span className="text-slate-500">({c.stripSub})</span>
              </p>
              {localInfo && (
                <p className="text-[10px] font-semibold text-slate-500" dir="ltr">
                  {LOCAL_CURRENCY_NOTE[lang](localInfo.currency)}
                </p>
              )}
            </div>
            {onGoToPage && (
              <button
                type="button"
                onClick={() => onGoToPage(2)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#060911] px-4 py-2 text-xs font-bold text-white transition hover:bg-slate-800"
              >
                <span>{c.stripCta}</span>
                <ChevronRight className={`h-3.5 w-3.5 ${isRtl ? "rotate-180" : ""}`} />
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3.5">
          {/* Header */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#7dede5]">
              {c.p2Eyebrow}
            </p>
            <h3 className="text-xl font-extrabold tracking-tight sm:text-2xl">
              {c.p2Title}
            </h3>
          </div>

          {/* Guard banner */}
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 rounded-xl border border-emerald-400/50 bg-gradient-to-r from-emerald-500/20 via-pink-500/10 to-emerald-500/20 px-3 py-2 text-xs font-bold text-emerald-100">
            {c.guard.map((g, i) => (
              <React.Fragment key={g}>
                {i > 0 && <span className="text-emerald-400">•</span>}
                <span>✓ {g}</span>
              </React.Fragment>
            ))}
          </div>

          {/* 3 Pricing Cards */}
          <div className="grid gap-2.5 sm:grid-cols-3">
            {cards.map((card) => {
              const sec = displaySecondary(card.data.priceCents);
              return (
                <div
                  key={card.code}
                  className={`flex flex-col rounded-2xl border p-3.5 transition ${
                    card.hi
                      ? "border-white bg-white text-[#060911] shadow-[0_14px_34px_rgba(236,72,153,0.22)]"
                      : "border-white/15 bg-white/[0.045] text-white"
                  }`}
                >
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide ${
                        card.hi ? "bg-[#060911] text-white" : "bg-white/10 text-slate-200"
                      }`}
                    >
                      {card.badge}
                    </span>
                    {card.data.discountPct > 0 && (
                      <span
                        className={`text-xs font-extrabold ${
                          card.hi ? "text-emerald-600" : "text-emerald-400"
                        }`}
                        dir="ltr"
                      >
                        -{card.data.discountPct}%
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-extrabold">{card.title}</p>
                  <div className="mt-0.5 flex flex-wrap items-baseline gap-1.5 tabular-nums" dir="ltr">
                    <span className="text-2xl font-extrabold tracking-tight">
                      {displayPrimary(card.data.priceCents)}
                    </span>
                    {card.data.compareAtCents > card.data.priceCents && (
                      <span className="text-xs text-slate-400 line-through">
                        {displayPrimary(card.data.compareAtCents)}
                      </span>
                    )}
                  </div>
                  {sec && (
                    <p
                      className={`text-[10px] font-semibold ${
                        card.hi ? "text-slate-600" : "text-slate-400"
                      }`}
                      dir="ltr"
                    >
                      {sec}
                    </p>
                  )}
                  <p
                    className={`mb-2 text-[11px] font-medium ${
                      card.hi ? "text-slate-700" : "text-slate-300"
                    }`}
                  >
                    {c.perMo(displayPrimary(Math.round(card.data.priceCents / card.data.months)))}
                  </p>
                  <div
                    className={`mb-2.5 rounded-lg border px-2 py-1.5 text-center text-[10px] font-bold leading-tight ${
                      card.hi
                        ? "border-emerald-500 bg-emerald-50 text-emerald-800"
                        : "border-emerald-400/45 bg-emerald-500/15 text-emerald-200"
                    }`}
                  >
                    🎁 {card.bonus}
                  </div>
                  <ul
                    className={`mb-2.5 space-y-1 text-[10px] leading-snug ${
                      card.hi ? "text-slate-800" : "text-slate-200"
                    }`}
                  >
                    {card.feats.map((f) => (
                      <li key={f} className="flex items-start gap-1.5">
                        <span className={card.hi ? "font-bold text-emerald-600" : "font-bold text-[#7dede5]"}>
                          ✓
                        </span>
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-auto pt-2">
                    {onSelectPack ? (
                      <button
                        type="button"
                        onClick={() => onSelectPack(card.code)}
                        className={`w-full cursor-pointer rounded-xl py-2 text-[11px] font-bold transition ${
                          card.hi
                            ? "bg-[#060911] text-white hover:bg-slate-800"
                            : "border border-white/20 bg-white/10 text-white hover:bg-white/20"
                        }`}
                      >
                        {displayPrimary(card.data.priceCents)}
                      </button>
                    ) : (
                      <p
                        className={`border-t pt-2 text-center text-[9px] font-semibold ${
                          card.hi
                            ? "border-slate-200 text-slate-500"
                            : "border-white/10 text-slate-400"
                        }`}
                      >
                        {c.ctaNote}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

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
      )}
    </div>
  );
}

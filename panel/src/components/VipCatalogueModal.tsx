"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Gift,
  Loader2,
  MessageCircle,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  X,
  ZoomIn,
} from "lucide-react";
import type { PanelLang } from "@/lib/i18n";
import {
  formatLocalApproxPrice,
  LOCAL_CURRENCY_NOTE,
  resolveLocalCurrency,
} from "@/lib/local-currency";
import {
  getChristmasFlashSaleStatus,
  getLocalizedPortalMultiPack,
  PORTAL_MULTI_PACKS,
  type PortalMultiPackCode,
} from "@/lib/portal-packs";
import type { CartEntry } from "@/components/PortalCartDrawer";
import { trackVipEvent } from "@/lib/vip-analytics";

interface PageMeta {
  page: number;
  width: number;
  height: number;
  bytes: number;
}

interface CatalogueManifestEntry {
  lang: string;
  pageCount: number;
  pages: PageMeta[];
}

interface VipCatalogueModalProps {
  open: boolean;
  lang: PanelLang;
  countryCode?: string | null;
  initialPackCode: PortalMultiPackCode;
  cartItems: CartEntry[];
  onClose: () => void;
  onOrderPack: (packCode: PortalMultiPackCode) => void;
  onAskQuestion: (draft: { subject: string; body: string }) => void;
  eligibleForFree1yLicense?: boolean;
}

const MONTHS_BY_CODE: Record<PortalMultiPackCode, number> = {
  b2c_vip_1m: 1,
  b2c_family_5: 3,
  b2c_home_10: 6,
  b2c_pro_20: 12,
};

const COPY: Record<
  PanelLang,
  {
    headerBadge: string;
    headerTitle: string;
    closeAria: string;
    loading: string;
    errorLoad: string;
    retry: string;
    pageOf: (cur: number, total: number) => string;
    tapToZoom: string;
    choosePackTitle: string;
    choosePackSub: string;
    perMonth: (price: string) => string;
    shortMonths: Record<PortalMultiPackCode, string>;
    orderBtn: (price: string) => string;
    orderInCartBtn: (price: string) => string;
    ctaHint: string;
    inCartBadge: string;
    trust1: string;
    trust2: string;
    trust3: string;
    trust4: string;
    chatPrompt: string;
    chatBtn: string;
    chatAria: string;
    chatSubject: (label: string, price: string) => string;
    chatBody: (label: string) => string;
    endTitle: string;
    endSub: string;
    freeLicenseBanner: string;
  }
> = {
  fr: {
    headerBadge: "Catalogue Officiel",
    headerTitle: "Catalogue Pass VIP",
    closeAria: "Fermer le catalogue",
    loading: "Chargement du catalogue…",
    errorLoad: "Impossible de charger le catalogue pour le moment.",
    retry: "Réessayer",
    pageOf: (cur, total) => `Page ${cur} / ${total}`,
    tapToZoom: "Cliquer pour agrandir",
    choosePackTitle: "Choisissez votre Pass VIP",
    choosePackSub: "Pass VIP avec contenu clé en main — distinct de l'essai gratuit 30 j du lecteur ApazPlayer.",
    perMonth: (p) => `soit ${p}/mois`,
    shortMonths: { b2c_vip_1m: "1 mois", b2c_family_5: "3 mois", b2c_home_10: "6 mois", b2c_pro_20: "12 mois" },
    orderBtn: (p) => `Ajouter au panier — ${p}`,
    orderInCartBtn: (p) => `Voir mon panier — ${p}`,
    ctaHint: "Aucun débit immédiat — récapitulatif complet avant paiement.",
    inCartBadge: "Dans le panier",
    trust1: "Paiement sécurisé unique (sans prélèvement auto)",
    trust2: "Activé directement à distance sur votre matériel (zéro configuration)",
    trust3: "Assistance prioritaire 7j/7 dans votre messagerie",
    trust4: "Garantie 14 jours (droit de rétractation) depuis votre espace membre",
    chatPrompt: "Une question sur le catalogue ou une offre ?",
    chatBtn: "Discuter avec notre équipe",
    chatAria: "Poser une question à notre équipe",
    chatSubject: (label, price) => `Question sur ${label} (${price})`,
    chatBody: (label) =>
      `Bonjour,\n\nJe viens de consulter le catalogue Pass VIP et j'aurais une question concernant le ${label} : `,
    endTitle: "Prêt à activer votre Pass VIP ?",
    endSub: "Sélectionnez votre durée et finalisez en quelques secondes.",
    freeLicenseBanner: "+ Licence ApazPlayer 1 An OFFERTE incluse",
  },
  en: {
    headerBadge: "Official Catalogue",
    headerTitle: "VIP Pass Catalogue",
    closeAria: "Close catalogue",
    loading: "Loading catalogue…",
    errorLoad: "Unable to load the catalogue right now.",
    retry: "Retry",
    pageOf: (cur, total) => `Page ${cur} / ${total}`,
    tapToZoom: "Click to zoom",
    choosePackTitle: "Choose your VIP Pass",
    choosePackSub: "Turnkey VIP Pass with content — separate from the free 30-day ApazPlayer app trial.",
    perMonth: (p) => `${p}/mo`,
    shortMonths: { b2c_vip_1m: "1 mo", b2c_family_5: "3 mo", b2c_home_10: "6 mo", b2c_pro_20: "12 mo" },
    orderBtn: (p) => `Add to cart — ${p}`,
    orderInCartBtn: (p) => `View cart — ${p}`,
    ctaHint: "No immediate charge — full summary before payment.",
    inCartBadge: "In cart",
    trust1: "One-time secure payment (no auto-renewal)",
    trust2: "Activated remotely directly on your device (zero setup needed)",
    trust3: "Priority 7/7 assistance via direct messaging",
    trust4: "14-day money-back guarantee directly from your member area",
    chatPrompt: "Have a question about the catalogue or a pack?",
    chatBtn: "Chat with our team",
    chatAria: "Ask our team a question",
    chatSubject: (label, price) => `Question about ${label} (${price})`,
    chatBody: (label) =>
      `Hello,\n\nI just viewed the VIP Pass catalogue and I have a question regarding ${label}: `,
    endTitle: "Ready to activate your VIP Pass?",
    endSub: "Pick your duration and complete checkout in seconds.",
    freeLicenseBanner: "+ FREE 1-Year ApazPlayer License included",
  },
  es: {
    headerBadge: "Catálogo Oficial",
    headerTitle: "Catálogo Pase VIP",
    closeAria: "Cerrar catálogo",
    loading: "Cargando catálogo…",
    errorLoad: "No se pudo cargar el catálogo en este momento.",
    retry: "Reintentar",
    pageOf: (cur, total) => `Página ${cur} / ${total}`,
    tapToZoom: "Toca para ampliar",
    choosePackTitle: "Elige tu Pase VIP",
    choosePackSub: "Pase VIP con contenido llave en mano — distinto de la prueba de 30 días de la app ApazPlayer.",
    perMonth: (p) => `${p}/mes`,
    shortMonths: { b2c_vip_1m: "1 mes", b2c_family_5: "3 meses", b2c_home_10: "6 meses", b2c_pro_20: "12 meses" },
    orderBtn: (p) => `Añadir al carrito — ${p}`,
    orderInCartBtn: (p) => `Ver carrito — ${p}`,
    ctaHint: "Sin cobro inmediato — resumen completo antes de pagar.",
    inCartBadge: "En el carrito",
    trust1: "Pago único seguro (sin renovación automática)",
    trust2: "Activado directamente a distancia en tu dispositivo (cero configuración)",
    trust3: "Asistencia prioritaria 7/7 en tu mensajería",
    trust4: "Garantía de 14 días (reembolso disponible en tu espacio miembro)",
    chatPrompt: "¿Tienes alguna duda sobre el catálogo o un plan?",
    chatBtn: "Hablar con nuestro equipo",
    chatAria: "Hacer una pregunta al equipo",
    chatSubject: (label, price) => `Consulta sobre ${label} (${price})`,
    chatBody: (label) =>
      `Hola,\n\nAcabo de ver el catálogo del Pase VIP y tengo una consulta sobre ${label}: `,
    endTitle: "¿Listo para activar tu Pase VIP?",
    endSub: "Selecciona tu duración y finaliza en segundos.",
    freeLicenseBanner: "+ Licencia ApazPlayer 1 Año GRATIS incluida",
  },
  pt: {
    headerBadge: "Catálogo Oficial",
    headerTitle: "Catálogo Passe VIP",
    closeAria: "Fechar catálogo",
    loading: "Carregando catálogo…",
    errorLoad: "Não foi possível carregar o catálogo agora.",
    retry: "Tentar novamente",
    pageOf: (cur, total) => `Página ${cur} / ${total}`,
    tapToZoom: "Clique para ampliar",
    choosePackTitle: "Escolha seu Passe VIP",
    choosePackSub: "Passe VIP com conteúdo pronto — distinto do teste de 30 dias da app ApazPlayer.",
    perMonth: (p) => `${p}/mês`,
    shortMonths: { b2c_vip_1m: "1 mês", b2c_family_5: "3 meses", b2c_home_10: "6 meses", b2c_pro_20: "12 meses" },
    orderBtn: (p) => `Adicionar ao carrinho — ${p}`,
    orderInCartBtn: (p) => `Ver carrinho — ${p}`,
    ctaHint: "Sem cobrança imediata — resumo completo antes do pagamento.",
    inCartBadge: "No carrinho",
    trust1: "Pagamento único seguro (sem renovação automática)",
    trust2: "Ativado diretamente à distância no seu aparelho (zero configuração)",
    trust3: "Suporte prioritário 7/7 nas suas mensagens",
    trust4: "Garantia de 14 dias (reembolso direto pela área de membro)",
    chatPrompt: "Alguma dúvida sobre o catálogo ou um plano?",
    chatBtn: "Falar com nossa equipe",
    chatAria: "Tirar dúvida com a equipe",
    chatSubject: (label, price) => `Dúvida sobre ${label} (${price})`,
    chatBody: (label) =>
      `Olá,\n\nAcabei de ver o catálogo do Passe VIP e tenho uma dúvida sobre ${label}: `,
    endTitle: "Pronto para ativar seu Passe VIP?",
    endSub: "Selecione sua duração e finalize em segundos.",
    freeLicenseBanner: "+ Licença ApazPlayer 1 Ano GRÁTIS inclusa",
  },
  ar: {
    headerBadge: "الكتالوج الرسمي",
    headerTitle: "كتالوج باقة VIP",
    closeAria: "إغلاق الكتالوج",
    loading: "جاري تحميل الكتالوج…",
    errorLoad: "تعذر تحميل الكتالوج حالياً.",
    retry: "إعادة المحاولة",
    pageOf: (cur, total) => `صفحة ${cur} / ${total}`,
    tapToZoom: "اضغط للتكبير",
    choosePackTitle: "اختر باقة VIP المناسبة لك",
    choosePackSub: "باقة VIP بمحتوى جاهز — منفصلة عن تجربة تطبيق ApazPlayer المجانية لمدة 30 يوماً.",
    perMonth: (p) => `${p}/شهر`,
    shortMonths: { b2c_vip_1m: "شهر", b2c_family_5: "3 أشهر", b2c_home_10: "6 أشهر", b2c_pro_20: "12 شهراً" },
    orderBtn: (p) => `أضف إلى السلة — ${p}`,
    orderInCartBtn: (p) => `عرض السلة — ${p}`,
    ctaHint: "لا يوجد خصم فوري — ملخص كامل قبل الدفع.",
    inCartBadge: "في السلة",
    trust1: "دفع آمن لمرة واحدة (بدون تجديد تلقائي)",
    trust2: "تفعيل مباشر عن بُعد على جهازك (بدون أي إعدادات)",
    trust3: "دعم مباشر طوال الأسبوع عبر الرسائل",
    trust4: "ضمان 14 يوماً (طلب الاسترداد متاح مباشرة من مساحتك الخاصة)",
    chatPrompt: "هل لديك سؤال حول الكتالوج أو إحدى الباقات؟",
    chatBtn: "تحدث مع فريقنا",
    chatAria: "طرح سؤال على فريقنا",
    chatSubject: (label, price) => `استفسار حول ${label} (${price})`,
    chatBody: (label) =>
      `مرحباً،\n\nلقد اطلعت للتو على كتالوج VIP ولدي سؤال حول ${label}: `,
    endTitle: "جاهز لتفعيل باقة VIP الخاصة بك؟",
    endSub: "اختر المدة المناسبة وأتمم الطلب خلال ثوانٍ.",
    freeLicenseBanner: "+ ترخيص ApazPlayer لمدة سنة مجاناً مع الباقة",
  },
  ja: {
    headerBadge: "公式カタログ",
    headerTitle: "VIPパス カタログ",
    closeAria: "カタログを閉じる",
    loading: "カタログを読み込み中…",
    errorLoad: "現在カタログを読み込めません。",
    retry: "再試行",
    pageOf: (cur, total) => `${cur} / ${total} ページ`,
    tapToZoom: "クリックで拡大",
    choosePackTitle: "VIPパスを選択",
    choosePackSub: "コンテンツ付きVIPパス（ApazPlayerアプリ単体30日間無料体験とは別サービス）。",
    perMonth: (p) => `月額 ${p}`,
    shortMonths: { b2c_vip_1m: "1ヶ月", b2c_family_5: "3ヶ月", b2c_home_10: "6ヶ月", b2c_pro_20: "12ヶ月" },
    orderBtn: (p) => `カートに追加 — ${p}`,
    orderInCartBtn: (p) => `カートを見る — ${p}`,
    ctaHint: "すぐには課金されません。お支払い前に内容を確認できます。",
    inCartBadge: "カート内",
    trust1: "安全な買い切り決済（自動更新なし）",
    trust2: "端末へリモートで直接有効化（設定は一切不要）",
    trust3: "メッセージで年中無休の優先サポート",
    trust4: "14日間返金保証（メンバーエリアから申請可能）",
    chatPrompt: "カタログやプランについてご質問はありますか？",
    chatBtn: "サポートチームに相談する",
    chatAria: "チームに質問する",
    chatSubject: (label, price) => `${label}（${price}）についてのご質問`,
    chatBody: (label) =>
      `こんにちは。\n\nVIPパスのカタログを拝見し、${label}について質問があります：`,
    endTitle: "VIPパスを有効化する準備はできましたか？",
    endSub: "期間を選んで数秒で注文を完了できます。",
    freeLicenseBanner: "+ ApazPlayer 1年間ライセンス無料特典付き",
  },
  zh: {
    headerBadge: "官方目录",
    headerTitle: "VIP 通行证目录",
    closeAria: "关闭目录",
    loading: "正在加载目录…",
    errorLoad: "暂时无法加载目录。",
    retry: "重试",
    pageOf: (cur, total) => `第 ${cur} / ${total} 页`,
    tapToZoom: "点击放大",
    choosePackTitle: "选择您的 VIP 通行证",
    choosePackSub: "含内容的 VIP 通行证（与 ApazPlayer 应用 30 天免费试用不同）。",
    perMonth: (p) => `约 ${p}/月`,
    shortMonths: { b2c_vip_1m: "1个月", b2c_family_5: "3个月", b2c_home_10: "6个月", b2c_pro_20: "12个月" },
    orderBtn: (p) => `加入购物车 — ${p}`,
    orderInCartBtn: (p) => `查看购物车 — ${p}`,
    ctaHint: "不会立即扣款，付款前可查看完整订单摘要。",
    inCartBadge: "已在购物车",
    trust1: "安全一次性付款（无自动续费）",
    trust2: "直接远程激活至您的设备（无需任何配置）",
    trust3: "7×24 小时站内消息优先支持",
    trust4: "14 天退款保障（可在会员专区直接申请）",
    chatPrompt: "对目录或套餐有任何疑问？",
    chatBtn: "联系专属团队",
    chatAria: "向团队咨询",
    chatSubject: (label, price) => `关于 ${label}（${price}）的咨询`,
    chatBody: (label) =>
      `您好，\n\n我刚刚查看了 VIP 目录，想咨询关于 ${label} 的问题：`,
    endTitle: "准备好开启您的 VIP 通行证了吗？",
    endSub: "选择套餐时长，几秒即可完成下单。",
    freeLicenseBanner: "+ 免费赠送 ApazPlayer 1 年期许可证",
  },
  ru: {
    headerBadge: "Официальный каталог",
    headerTitle: "Каталог VIP-пропуска",
    closeAria: "Закрыть каталог",
    loading: "Загрузка каталога…",
    errorLoad: "Не удалось загрузить каталог.",
    retry: "Повторить",
    pageOf: (cur, total) => `Стр. ${cur} / ${total}`,
    tapToZoom: "Нажмите для увеличения",
    choosePackTitle: "Выберите VIP-пропуск",
    choosePackSub: "VIP-пропуск с контентом — отдельно от 30-дневной пробы приложения ApazPlayer.",
    perMonth: (p) => `${p}/мес`,
    shortMonths: { b2c_vip_1m: "1 мес", b2c_family_5: "3 мес", b2c_home_10: "6 мес", b2c_pro_20: "12 мес" },
    orderBtn: (p) => `В корзину — ${p}`,
    orderInCartBtn: (p) => `Открыть корзину — ${p}`,
    ctaHint: "Без списания — полный итог перед оплатой.",
    inCartBadge: "В корзине",
    trust1: "Разовая безопасная оплата (без автосписаний)",
    trust2: "Удалённая активация прямо на вашем устройстве (без настройки)",
    trust3: "Приоритетная поддержка 7/7 в сообщениях",
    trust4: "Гарантия 14 дней (запрос возврата прямо в личном кабинете)",
    chatPrompt: "Остались вопросы по каталогу или тарифам?",
    chatBtn: "Написать команде",
    chatAria: "Задать вопрос команде",
    chatSubject: (label, price) => `Вопрос по ${label} (${price})`,
    chatBody: (label) =>
      `Здравствуйте!\n\nЯ посмотрел(а) VIP-каталог и хотел(а) бы уточнить по ${label}: `,
    endTitle: "Готовы активировать VIP-пропуск?",
    endSub: "Выберите срок и оформите заказ за несколько секунд.",
    freeLicenseBanner: "+ Лицензия ApazPlayer на 1 год В ПОДАРОК",
  },
  de: {
    headerBadge: "Offizieller Katalog",
    headerTitle: "VIP-Pass-Katalog",
    closeAria: "Katalog schließen",
    loading: "Katalog wird geladen…",
    errorLoad: "Der Katalog kann im Moment nicht geladen werden.",
    retry: "Erneut versuchen",
    pageOf: (cur, total) => `Seite ${cur} / ${total}`,
    tapToZoom: "Klicken zum Vergrößern",
    choosePackTitle: "Wähle deinen VIP-Pass",
    choosePackSub: "VIP-Pass mit Inhalten — getrennt vom kostenlosen 30-Tage-App-Test von ApazPlayer.",
    perMonth: (p) => `${p}/Monat`,
    shortMonths: { b2c_vip_1m: "1 Monat", b2c_family_5: "3 Monate", b2c_home_10: "6 Monate", b2c_pro_20: "12 Monate" },
    orderBtn: (p) => `In den Warenkorb — ${p}`,
    orderInCartBtn: (p) => `Warenkorb ansehen — ${p}`,
    ctaHint: "Keine sofortige Abbuchung — volle Übersicht vor Zahlung.",
    inCartBadge: "Im Warenkorb",
    trust1: "Einmalige sichere Zahlung (keine automatische Verlängerung)",
    trust2: "Fernaktivierung direkt auf deinem Gerät (keine Einrichtung erforderlich)",
    trust3: "Priorisierte Unterstützung 7/7 über Direktnachrichten",
    trust4: "14-tägige Geld-zurück-Garantie direkt aus deinem Mitgliederbereich",
    chatPrompt: "Hast du eine Frage zum Katalog oder zu einem Paket?",
    chatBtn: "Chatte mit unserem Team",
    chatAria: "Stelle unserem Team eine Frage",
    chatSubject: (label, price) => `Frage zu ${label} (${price})`,
    chatBody: (label) =>
      `Hallo,\n\nIch habe gerade den VIP-Pass-Katalog angesehen und habe eine Frage zu ${label}: `,
    endTitle: "Bereit, deinen VIP-Pass zu aktivieren?",
    endSub: "Wähle deine Dauer und schließe den Checkout in Sekunden ab.",
    freeLicenseBanner: "+ KOSTENLOSE 1-Jahres-Lizenz für ApazPlayer inklusive",
  },
  it: {
    headerBadge: "Catalogo Ufficiale",
    headerTitle: "Catalogo Pass VIP",
    closeAria: "Chiudi catalogo",
    loading: "Caricamento catalogo…",
    errorLoad: "Impossibile caricare il catalogo in questo momento.",
    retry: "Riprova",
    pageOf: (cur, total) => `Pagina ${cur} / ${total}`,
    tapToZoom: "Clicca per ingrandire",
    choosePackTitle: "Scegli il tuo Pass VIP",
    choosePackSub: "Pass VIP con contenuti inclusi — distinto dalla prova di 30 giorni dell'app ApazPlayer.",
    perMonth: (p) => `${p}/mese`,
    shortMonths: { b2c_vip_1m: "1 mese", b2c_family_5: "3 mesi", b2c_home_10: "6 mesi", b2c_pro_20: "12 mesi" },
    orderBtn: (p) => `Aggiungi al carrello — ${p}`,
    orderInCartBtn: (p) => `Vedi carrello — ${p}`,
    ctaHint: "Nessun addebito immediato — riepilogo completo prima del pagamento.",
    inCartBadge: "Nel carrello",
    trust1: "Pagamento sicuro una tantum (senza rinnovo automatico)",
    trust2: "Attivato da remoto direttamente sul tuo dispositivo (nessuna configurazione necessaria)",
    trust3: "Assistenza prioritaria 7/7 tramite messaggi diretti",
    trust4: "Garanzia di rimborso di 14 giorni direttamente dalla tua area membri",
    chatPrompt: "Hai domande sul catalogo o su un pacchetto?",
    chatBtn: "Chatta con il nostro team",
    chatAria: "Fai una domanda al nostro team",
    chatSubject: (label, price) => `Domanda su ${label} (${price})`,
    chatBody: (label) =>
      `Ciao,\n\nHo appena visualizzato il catalogo del Pass VIP e ho una domanda riguardo a ${label}: `,
    endTitle: "Pronto per attivare il tuo Pass VIP?",
    endSub: "Scegli la tua durata e completa il checkout in pochi secondi.",
    freeLicenseBanner: "+ LICENZA ApazPlayer di 1 anno GRATUITA inclusa",
  },
  nl: {
    headerBadge: "Officiële Catalogus",
    headerTitle: "VIP-Pas Catalogus",
    closeAria: "Catalogus sluiten",
    loading: "Catalogus laden…",
    errorLoad: "De catalogus kan op dit moment niet worden geladen.",
    retry: "Opnieuw proberen",
    pageOf: (cur, total) => `Pagina ${cur} / ${total}`,
    tapToZoom: "Klik om in te zoomen",
    choosePackTitle: "Kies je VIP-Pas",
    choosePackSub: "VIP-pas met inhoud — los van de gratis 30-daagse ApazPlayer app-proef.",
    perMonth: (p) => `${p}/maand`,
    shortMonths: { b2c_vip_1m: "1 maand", b2c_family_5: "3 maanden", b2c_home_10: "6 maanden", b2c_pro_20: "12 maanden" },
    orderBtn: (p) => `In winkelwagen — ${p}`,
    orderInCartBtn: (p) => `Bekijk winkelwagen — ${p}`,
    ctaHint: "Geen directe afschrijving — volledig overzicht vóór betaling.",
    inCartBadge: "In winkelwagen",
    trust1: "Eenmalige veilige betaling (geen automatische verlenging)",
    trust2: "Op afstand geactiveerd direct op jouw apparaat (geen installatie nodig)",
    trust3: "Prioriteit 7/7 ondersteuning via directe berichten",
    trust4: "14 dagen geld-terug-garantie direct vanuit jouw ledengebied",
    chatPrompt: "Heb je een vraag over de catalogus of een pakket?",
    chatBtn: "Chat met ons team",
    chatAria: "Stel ons team een vraag",
    chatSubject: (label, price) => `Vraag over ${label} (${price})`,
    chatBody: (label) =>
      `Hallo,\n\nIk heb net de VIP-Pas catalogus bekeken en heb een vraag over ${label}: `,
    endTitle: "Klaar om je VIP-Pas te activeren?",
    endSub: "Kies je duur en rond de checkout in enkele seconden af.",
    freeLicenseBanner: "+ GRATIS 1-Jaar ApazPlayer Licentie inbegrepen",
  },
  pl: {
    headerBadge: "Oficjalny katalog",
    headerTitle: "Katalog VIP Pass",
    closeAria: "Zamknij katalog",
    loading: "Ładowanie katalogu…",
    errorLoad: "Nie można teraz załadować katalogu.",
    retry: "Spróbuj ponownie",
    pageOf: (cur, total) => `Strona ${cur} / ${total}`,
    tapToZoom: "Kliknij, aby powiększyć",
    choosePackTitle: "Wybierz swój VIP Pass",
    choosePackSub: "VIP Pass z treściami — osobno od 30-dniowego testu aplikacji ApazPlayer.",
    perMonth: (p) => `${p}/mies.`,
    shortMonths: { b2c_vip_1m: "1 mies.", b2c_family_5: "3 mies.", b2c_home_10: "6 mies.", b2c_pro_20: "12 mies." },
    orderBtn: (p) => `Dodaj do koszyka — ${p}`,
    orderInCartBtn: (p) => `Zobacz koszyk — ${p}`,
    ctaHint: "Bez natychmiastowej opłaty — pełne podsumowanie przed płatnością.",
    inCartBadge: "W koszyku",
    trust1: "Jednorazowa bezpieczna płatność (bez automatycznego odnawiania)",
    trust2: "Zdalna aktywacja na Twoim urządzeniu (bez konfiguracji)",
    trust3: "Priorytetowe wsparcie 7/7 przez wiadomości",
    trust4: "14-dniowa gwarancja zwrotu pieniędzy",
    chatPrompt: "Masz pytanie o katalog lub pakiet?",
    chatBtn: "Napisz do zespołu",
    chatAria: "Zadaj pytanie zespołowi",
    chatSubject: (label, price) => `Pytanie o ${label} (${price})`,
    chatBody: (label) =>
      `Cześć,\n\nprzejrzałem katalog VIP Pass i mam pytanie dotyczące ${label}: `,
    endTitle: "Gotowy, aby aktywować VIP Pass?",
    endSub: "Wybierz czas trwania i sfinalizuj zamówienie w kilka sekund.",
    freeLicenseBanner: "+ DARMOWA roczna licencja ApazPlayer w zestawie",
  },
  tr: {
    headerBadge: "Resmi Katalog",
    headerTitle: "VIP Pass Kataloğu",
    closeAria: "Kataloğu kapat",
    loading: "Katalog yükleniyor…",
    errorLoad: "Katalog şu anda yüklenemiyor.",
    retry: "Tekrar dene",
    pageOf: (cur, total) => `Sayfa ${cur} / ${total}`,
    tapToZoom: "Yakınlaştırmak için tıkla",
    choosePackTitle: "VIP Pass'ınızı seçin",
    choosePackSub: "İçerikli VIP Pass — 30 günlük ApazPlayer uygulama denemesinden ayrıdır.",
    perMonth: (p) => `${p}/ay`,
    shortMonths: { b2c_vip_1m: "1 ay", b2c_family_5: "3 ay", b2c_home_10: "6 ay", b2c_pro_20: "12 ay" },
    orderBtn: (p) => `Sepete ekle — ${p}`,
    orderInCartBtn: (p) => `Sepeti görüntüle — ${p}`,
    ctaHint: "Anında çekim yok — ödemeden önce tam özet.",
    inCartBadge: "Sepette",
    trust1: "Güvenli tek seferlik ödeme (otomatik yenileme yok)",
    trust2: "Cihazınızda uzaktan aktivasyon (kurulum gerekmez)",
    trust3: "Doğrudan mesajla 7/7 öncelikli destek",
    trust4: "14 gün para iade garantisi",
    chatPrompt: "Katalog veya bir paket hakkında sorunuz mu var?",
    chatBtn: "Ekibimizle sohbet et",
    chatAria: "Ekibimize soru sor",
    chatSubject: (label, price) => `${label} (${price}) hakkında soru`,
    chatBody: (label) =>
      `Merhaba,\n\nVIP Pass kataloğunu inceledim ve ${label} hakkında bir sorum var: `,
    endTitle: "VIP Pass'ınızı etkinleştirmeye hazır mısınız?",
    endSub: "Sürenizi seçin ve birkaç saniyede tamamlayın.",
    freeLicenseBanner: "+ ÜCRETSİZ 1 Yıllık ApazPlayer Lisansı dahil",
  },
};

function formatPriceEur(cents: number, lang: PanelLang): string {
  const val = (cents / 100).toFixed(2);
  if (lang === "en" || lang === "ja" || lang === "zh") {
    return `€${val}`;
  }
  return `${val.replace(".", ",")} €`;
}

export function VipCatalogueModal({
  open,
  lang,
  countryCode = null,
  initialPackCode,
  cartItems,
  onClose,
  onOrderPack,
  onAskQuestion,
  eligibleForFree1yLicense = false,
}: VipCatalogueModalProps) {
  const t = COPY[lang] || COPY.fr;
  const isRtl = lang === "ar";

  const [selectedCode, setSelectedCode] = useState<PortalMultiPackCode>(initialPackCode);
  const [manifest, setManifest] = useState<CatalogueManifestEntry | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryTick, setRetryTick] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [zoomPage, setZoomPage] = useState<number | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const pageRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const openedAtRef = useRef<number | null>(null);
  const viewedPagesRef = useRef<Set<number>>(new Set());
  const selectedCodeRef = useRef<PortalMultiPackCode>(selectedCode);
  selectedCodeRef.current = selectedCode;

  // Sync selected pack only when modal opens (not when user clicks another pack!)
  useEffect(() => {
    if (open) {
      openedAtRef.current = Date.now();
      viewedPagesRef.current.clear();
      setSelectedCode(initialPackCode);
      setCurrentPage(1);
      setZoomPage(null);
    } else if (openedAtRef.current !== null) {
      const durationMs = Math.max(0, Date.now() - openedAtRef.current);
      openedAtRef.current = null;
      trackVipEvent({
        event_name: "catalogue_close",
        category: "catalogue",
        label: selectedCodeRef.current,
        duration_ms: durationMs,
        metadata: { pages_viewed: viewedPagesRef.current.size },
      });
    }
  }, [open, initialPackCode]);

  // Fetch catalogue manifest for current language
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch(`/api/vip/catalogue?lang=${encodeURIComponent(lang)}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) {
          const errBody = (await res.json().catch(() => null)) as { error?: string } | null;
          throw new Error(errBody?.error || t.errorLoad);
        }
        return (await res.json()) as CatalogueManifestEntry;
      })
      .then((data) => {
        if (cancelled) return;
        setManifest(data);
        setCurrentPage(1);
        if (scrollContainerRef.current) {
          scrollContainerRef.current.scrollTop = 0;
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          const msg = err instanceof Error && err.message ? err.message : t.errorLoad;
          setError(msg);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, lang, retryTick, t.errorLoad]);

  // Lock body scroll & Escape key handler
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (zoomPage !== null) {
          setZoomPage(null);
        } else {
          onClose();
        }
      } else if (zoomPage !== null && manifest) {
        if (e.key === "ArrowRight") {
          setZoomPage((p) => (p !== null ? Math.min(manifest.pageCount, p + 1) : null));
        } else if (e.key === "ArrowLeft") {
          setZoomPage((p) => (p !== null ? Math.max(1, p - 1) : null));
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose, zoomPage, manifest]);

  // Track visible page on scroll
  useEffect(() => {
    if (!open || !manifest || !scrollContainerRef.current) return;
    const root = scrollContainerRef.current;
    const observer = new IntersectionObserver(
      (entries) => {
        let bestPage = 0;
        let bestRatio = 0;
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio > bestRatio) {
            const p = Number((entry.target as HTMLElement).dataset.page || 0);
            if (p > 0) {
              bestPage = p;
              bestRatio = entry.intersectionRatio;
            }
          }
        }
        if (bestPage > 0) {
          setCurrentPage(bestPage);
          if (!viewedPagesRef.current.has(bestPage)) {
            viewedPagesRef.current.add(bestPage);
            trackVipEvent({
              event_name: "catalogue_page_view",
              category: "catalogue",
              label: `page_${bestPage}`,
              metadata: { page: bestPage, lang },
            });
          }
        }
      },
      { root, threshold: [0.25, 0.5, 0.75] }
    );
    pageRefs.current.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [open, manifest]);

  if (!open) return null;

  const localizedPacks = PORTAL_MULTI_PACKS.map((p) => getLocalizedPortalMultiPack(p, lang));
  const selectedPack =
    localizedPacks.find((p) => p.code === selectedCode) || localizedPacks[1] || localizedPacks[0];
  const selectedPriceStr = formatPriceEur(selectedPack.priceCents, lang);
  const localCurrency = resolveLocalCurrency(countryCode);
  const localPrice = (cents: number) =>
    localCurrency ? formatLocalApproxPrice(cents, countryCode, lang) : null;
  const selectedInCart = cartItems.some((i) => i.code === selectedPack.code);

  function handleAskClick() {
    onAskQuestion({
      subject: t.chatSubject(selectedPack.shortLabel, selectedPriceStr),
      body: t.chatBody(selectedPack.shortLabel),
    });
  }

  return (
    <div
      dir={isRtl ? "rtl" : "ltr"}
      className="fixed inset-x-0 top-0 z-[45] flex h-[100dvh] max-h-[100dvh] flex-col overflow-hidden bg-[#02050d]/95 backdrop-blur-2xl"
      role="dialog"
      aria-modal="true"
      aria-label={t.headerTitle}
    >
      {/* Top Bar */}
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-white/[0.08] bg-[#040917]/90 px-4 py-3 backdrop-blur-xl sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#7dede5]/25 bg-[#7dede5]/10 text-[#7dede5]">
            <BookOpen className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="truncate text-sm font-semibold text-white sm:text-base">
                {t.headerTitle}
              </span>
              <span className="hidden rounded-full border border-white/10 bg-white/[0.05] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#9db4d2] sm:inline-flex">
                {lang.toUpperCase()}
              </span>
            </div>
            {manifest && (
              <div className="text-[11px] font-medium text-[#8e9bb5]">
                {t.pageOf(currentPage, manifest.pageCount)}
              </div>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            aria-label={t.closeAria}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/12 bg-white/[0.06] text-[#c5d9e8] transition hover:border-white/25 hover:bg-white/[0.14] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Split Content */}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_390px]">
        {/* Left: Catalogue Pages Viewer */}
        <div
          ref={scrollContainerRef}
          className="min-h-0 overflow-y-auto px-0 py-2 sm:px-6 sm:py-8"
        >
          <div className="mx-auto max-w-3xl space-y-2 pb-6 sm:space-y-5 sm:pb-8">
            {loading && (
              <div className="flex min-h-[55vh] flex-col items-center justify-center gap-3 text-xs text-[#8e9bb5]">
                <Loader2 className="h-6 w-6 animate-spin text-[#7dede5]" />
                <span>{t.loading}</span>
              </div>
            )}

            {!loading && error && (
              <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 rounded-3xl border border-white/10 bg-white/[0.03] p-8 text-center">
                <p className="text-sm text-rose-200">{error}</p>
                <button
                  type="button"
                  onClick={() => setRetryTick((n) => n + 1)}
                  className="rounded-full bg-white px-5 py-2 text-xs font-semibold text-[#060911] transition hover:bg-white/90"
                >
                  {t.retry}
                </button>
              </div>
            )}

            {!loading &&
              !error &&
              manifest &&
              manifest.pages.map((p) => (
                <div
                  key={`${manifest.lang}-${p.page}`}
                  data-page={p.page}
                  ref={(el) => {
                    if (el) pageRefs.current.set(p.page, el);
                    else pageRefs.current.delete(p.page);
                  }}
                  className="group relative overflow-hidden border-y border-white/[0.08] bg-[#070d1b] shadow-[0_20px_60px_rgba(0,0,0,0.55)] sm:rounded-3xl sm:border"
                  style={{ aspectRatio: `${p.width} / ${p.height}` }}
                >
                  <img
                    src={`/api/vip/catalogue?lang=${encodeURIComponent(manifest.lang)}&page=${p.page}&v=${p.bytes}`}
                    alt={`${t.headerTitle} — ${t.pageOf(p.page, manifest.pageCount)}`}
                    loading={p.page <= 2 ? "eager" : "lazy"}
                    decoding="async"
                    draggable={false}
                    onContextMenu={(e) => e.preventDefault()}
                    onClick={() => setZoomPage(p.page)}
                    style={{ WebkitTouchCallout: "none" }}
                    className="h-full w-full select-none cursor-zoom-in object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => setZoomPage(p.page)}
                    className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/65 px-2.5 py-1 text-[10.5px] font-medium text-white/90 opacity-85 backdrop-blur-md transition hover:bg-black/85 sm:opacity-0 sm:group-hover:opacity-100"
                  >
                    <ZoomIn className="h-3 w-3 text-[#7dede5]" />
                    <span className="hidden sm:inline">{t.tapToZoom}</span>
                    <span>
                      {p.page}/{manifest.pageCount}
                    </span>
                  </button>
                </div>
              ))}

            {/* End-of-catalogue conversion card (matching vip-teaser-card style) */}
            {!loading && !error && manifest && (
              <div className="relative mx-3 overflow-hidden rounded-3xl border border-pink-400/25 bg-[#070614] p-6 text-center shadow-[0_22px_55px_-20px_rgba(236,72,153,0.34)] sm:mx-0">
                <img
                  src="/vip/hero-cinema.jpg"
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-50 saturate-[1.35]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      "radial-gradient(ellipse 65% 85% at 85% 25%, rgba(236,72,153,0.42), transparent 68%), radial-gradient(ellipse 55% 75% at 15% 80%, rgba(125,237,229,0.22), transparent 66%), linear-gradient(180deg, rgba(7,6,20,0.72) 0%, rgba(7,6,20,0.88) 100%)",
                  }}
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/30 to-transparent"
                />
                <div className="relative z-10">
                  <div className="mx-auto mb-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.08] px-3 py-1 backdrop-blur-md">
                    <img
                      src="/apaz-bird.svg"
                      alt=""
                      aria-hidden="true"
                      className="h-4 w-4 drop-shadow-[0_0_8px_rgba(125,237,229,0.5)]"
                    />
                    <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#e6f2ff]/90">
                      PASS VIP
                    </span>
                  </div>
                  <h3 className="text-lg font-extrabold tracking-tight text-white drop-shadow-[0_2px_12px_rgba(0,0,0,0.5)]">
                    {t.endTitle}
                  </h3>
                  <p className="mx-auto mt-1.5 max-w-sm text-xs leading-relaxed text-slate-200/85">
                    {t.endSub}
                  </p>
                  <div className="mt-5 flex flex-col items-center justify-center gap-2.5 sm:flex-row">
                    <button
                      type="button"
                      onClick={() => onOrderPack(selectedPack.code)}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-5 py-3 text-xs font-extrabold text-[#060911] shadow-lg transition hover:bg-white/90 sm:w-auto"
                    >
                      <ShoppingBag className="h-4 w-4" />
                      <span>
                        {selectedInCart
                          ? t.orderInCartBtn(selectedPriceStr)
                          : t.orderBtn(selectedPriceStr)}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={handleAskClick}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/[0.09] px-4 py-3 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-white/[0.16] sm:w-auto"
                    >
                      <MessageCircle className="h-4 w-4 text-[#7dede5]" />
                      <span>{t.chatBtn}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Desktop Sticky Conversion Panel */}
        <aside className="hidden min-h-0 flex-col justify-between overflow-y-auto border-l border-white/[0.08] bg-[#050b18]/95 p-6 lg:flex">
          <div className="space-y-5">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#7dede5]">
                <Sparkles className="h-3.5 w-3.5" />
                {t.headerBadge}
              </span>
              <h2 className="mt-1 text-lg font-semibold tracking-tight text-white">
                {t.choosePackTitle}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#8e9bb5]">{t.choosePackSub}</p>
            </div>

            {/* 3 Selectable Packs */}
            <div className="space-y-2.5">
              {localizedPacks.map((pack) => {
                const isSelected = pack.code === selectedPack.code;
                const priceStr = formatPriceEur(pack.priceCents, lang);
                const compareStr = formatPriceEur(pack.compareAtCents, lang);
                const months = MONTHS_BY_CODE[pack.code];
                const monthlyStr = formatPriceEur(Math.round(pack.priceCents / months), lang);

                return (
                  <button
                    key={pack.code}
                    type="button"
                    onClick={() => setSelectedCode(pack.code)}
                    className={`w-full rounded-2xl border p-3.5 text-left transition ${
                      isSelected
                        ? "border-[#7dede5]/70 bg-[#7dede5]/[0.09] shadow-[0_0_24px_rgba(125,237,229,0.12)]"
                        : "border-white/[0.09] bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.06]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition ${
                            isSelected
                              ? "border-[#7dede5] bg-[#7dede5] text-[#04101c]"
                              : "border-white/25 bg-transparent"
                          }`}
                        >
                          {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                        </span>
                        <div>
                          <div className="text-sm font-semibold text-white">{pack.shortLabel}</div>
                          <div className="text-[11px] text-[#8e9bb5]">
                            {t.perMonth(monthlyStr)}
                          </div>
                        </div>
                      </div>
                      {pack.badge && (
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                            pack.highlighted
                              ? "bg-amber-400/20 text-amber-200 ring-1 ring-amber-400/35"
                              : "bg-white/[0.08] text-[#c5d9e8]"
                          }`}
                        >
                          {pack.badge}
                        </span>
                      )}
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-baseline gap-x-2 gap-y-1 pl-7">
                      <span className="text-lg font-bold tracking-tight text-white">
                        {priceStr}
                      </span>
                      {pack.compareAtCents > pack.priceCents && (
                        <span className="text-xs text-[#6e7e99] line-through">{compareStr}</span>
                      )}
                      {localPrice(pack.priceCents) && (
                        <span className="rounded-full border border-amber-300/25 bg-amber-300/10 px-2 py-0.5 text-[10.5px] font-semibold text-amber-200">
                          {localPrice(pack.priceCents)}
                        </span>
                      )}
                      {cartItems.some((i) => i.code === pack.code) && (
                        <span className="rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                          {t.inCartBadge}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {localCurrency && (
              <p className="text-center text-[10.5px] text-[#7e8ea8]">
                {(LOCAL_CURRENCY_NOTE[lang] || LOCAL_CURRENCY_NOTE.fr)(localCurrency.currency)}
              </p>
            )}

            {/* Free 1-year license bonus callout (only if device has no active license) */}
            {eligibleForFree1yLicense && (
              <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-400/35 bg-emerald-500/[0.11] px-3.5 py-2.5 text-xs font-semibold text-emerald-200">
                <Gift className="h-4 w-4 shrink-0 text-emerald-300" />
                <span>{t.freeLicenseBanner}</span>
              </div>
            )}

            {/* Primary Order CTA */}
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => onOrderPack(selectedPack.code)}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white py-3.5 text-sm font-semibold text-[#060911] shadow-lg transition hover:bg-white/90 active:scale-[0.99]"
              >
                <ShoppingBag className="h-4 w-4" />
                <span>
                  {selectedInCart
                    ? t.orderInCartBtn(selectedPriceStr)
                    : t.orderBtn(selectedPriceStr)}
                </span>
              </button>
              <p className="text-center text-[11px] text-[#8e9bb5]">
                {t.ctaHint}
              </p>
            </div>

            {/* Trust bullets */}
            <ul className="space-y-2 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-3.5 text-[11.5px] text-[#a8bcd6]">
              <li className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7dede5]" />
                <span>{t.trust1}</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7dede5]" />
                <span>{t.trust2}</span>
              </li>
              <li className="flex items-start gap-2">
                <MessageCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7dede5]" />
                <span>{t.trust3}</span>
              </li>
              <li className="flex items-start gap-2 text-emerald-200/95">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300" />
                <span>{t.trust4}</span>
              </li>
            </ul>
          </div>

          {/* Direct Chat Escalation */}
          <div className="mt-6 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-4">
            <p className="text-xs font-medium text-[#c5d9e8]">{t.chatPrompt}</p>
            <button
              type="button"
              onClick={handleAskClick}
              className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] py-2.5 text-xs font-semibold text-white transition hover:border-white/30 hover:bg-white/[0.12]"
            >
              <MessageCircle className="h-3.5 w-3.5 text-[#7dede5]" />
              <span>{t.chatBtn}</span>
            </button>
          </div>
        </aside>
      </div>

      {/* Mobile Sticky Bottom Conversion Bar */}
      <div className="shrink-0 border-t border-white/[0.1] bg-[#040917]/95 px-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] pt-2 backdrop-blur-2xl lg:hidden">
        {(() => {
          const flash = getChristmasFlashSaleStatus();
          const hasPromo =
            flash.active &&
            selectedPack.compareAtCents > selectedPack.priceCents;
          const discountPct = hasPromo
            ? Math.round(
                ((selectedPack.compareAtCents - selectedPack.priceCents) /
                  selectedPack.compareAtCents) *
                  100
              )
            : 0;
          const promoTextByLang: Record<PanelLang, string> = {
            fr: `Spécial Fêtes -${discountPct} % · fin le 31 déc. 23h59`,
            en: `Holiday Sale -${discountPct}% · ends Dec 31`,
            es: `Especial Fiestas -${discountPct} % · hasta 31 dic.`,
            pt: `Especial Festas -${discountPct}% · até 31 dez.`,
            ar: `عرض الأعياد -${discountPct}% · حتى 31 ديسمبر`,
            ja: `年末セール -${discountPct}% · 12/31まで`,
            zh: `年末特惠 -${discountPct}% · 12/31止`,
            ru: `Новогодняя акция -${discountPct}% · до 31 дек.`,
            de: `Feiertags-Angebot -${discountPct}% · bis 31. Dez.`,
            it: `Speciale Feste -${discountPct}% · fino al 31 dic.`,
            nl: `Feestdagen-actie -${discountPct}% · tot 31 dec.`,
            pl: `Promocja świąteczna -${discountPct}% · do 31 gru.`,
            tr: `Yıl sonu indirimi -%${discountPct} · 31 Ara'ya kadar`,
          };
          const bonusByCode: Record<
            PortalMultiPackCode,
            Record<PanelLang, string>
          > = {
            b2c_vip_1m: {
              fr: "+ 1 licence App 1 An offerte (valeur 5,99 €)",
              en: "+ 1 FREE 1-Year App License (€5.99 value)",
              es: "+ 1 licencia App 1 Año gratis (valor 5,99 €)",
              pt: "+ 1 licença App 1 Ano grátis (valor 5,99 €)",
              ar: "+ ترخيص تطبيق سنة مجاناً (بقيمة 5,99 €)",
              ja: "+ 1年ライセンス1本無料（5.99 €相当）",
              zh: "+ 赠送 1 个1年授权（价值 5.99 €）",
              ru: "+ 1 лицензия на 1 год бесплатно (5,99 €)",
              de: "+ 1 App-Lizenz 1 Jahr gratis (Wert 5,99 €)",
              it: "+ 1 licenza App 1 Anno gratis (valore 5,99 €)",
              nl: "+ 1 gratis 1-Jaar App-licentie (€ 5,99)",
              pl: "+ 1 darmowa licencja App 1 rok (wartość 5,99 €)",
              tr: "+ 1 ücretsiz 1 Yıllık Uygulama Lisansı (5,99 € değerinde)",
            },
            b2c_family_5: {
              fr: "+ 1 licence App 1 An offerte (valeur 5,99 €)",
              en: "+ 1 FREE 1-Year App License (€5.99 value)",
              es: "+ 1 licencia App 1 Año gratis (valor 5,99 €)",
              pt: "+ 1 licença App 1 Ano grátis (valor 5,99 €)",
              ar: "+ ترخيص تطبيق سنة مجاناً (بقيمة 5,99 €)",
              ja: "+ 1年ライセンス1本無料（5.99 €相当）",
              zh: "+ 赠送 1 个1年授权（价值 5.99 €）",
              ru: "+ 1 лицензия на 1 год бесплатно (5,99 €)",
              de: "+ 1 App-Lizenz 1 Jahr gratis (Wert 5,99 €)",
              it: "+ 1 licenza App 1 Anno gratis (valore 5,99 €)",
              nl: "+ 1 gratis 1-Jaar App-licentie (€ 5,99)",
              pl: "+ 1 darmowa licencja App 1 rok (wartość 5,99 €)",
              tr: "+ 1 ücretsiz 1 Yıllık Uygulama Lisansı (5,99 € değerinde)",
            },
            b2c_home_10: {
              fr: "+ 2 licences App 1 An offertes (valeur 11,98 €)",
              en: "+ 2 FREE 1-Year App Licenses (€11.98 value)",
              es: "+ 2 licencias App 1 Año gratis (valor 11,98 €)",
              pt: "+ 2 licenças App 1 Ano grátis (valor 11,98 €)",
              ar: "+ ترخيصان سنة مجاناً (بقيمة 11,98 €)",
              ja: "+ 1年ライセンス2本無料（11.98 €相当）",
              zh: "+ 赠送 2 个1年授权（价值 11.98 €）",
              ru: "+ 2 лицензии на 1 год бесплатно (11,98 €)",
              de: "+ 2 App-Lizenzen 1 Jahr gratis (Wert 11,98 €)",
              it: "+ 2 licenze App 1 Anno gratis (valore 11,98 €)",
              nl: "+ 2 gratis 1-Jaar App-licenties (€ 11,98)",
              pl: "+ 2 darmowe licencje App 1 rok (wartość 11,98 €)",
              tr: "+ 2 ücretsiz 1 Yıllık Uygulama Lisansı (11,98 € değerinde)",
            },
            b2c_pro_20: {
              fr: "+ 3 licences App À Vie offertes (valeur 29,97 €)",
              en: "+ 3 FREE Lifetime App Licenses (€29.97 value)",
              es: "+ 3 licencias App de por vida (valor 29,97 €)",
              pt: "+ 3 licenças App vitalícias (valor 29,97 €)",
              ar: "+ 3 تراخيص مدى الحياة مجاناً (بقيمة 29,97 €)",
              ja: "+ 永久ライセンス3本無料（29.97 €相当）",
              zh: "+ 赠送 3 个终身授权（价值 29.97 €）",
              ru: "+ 3 лицензии навсегда бесплатно (29,97 €)",
              de: "+ 3 Lifetime-Lizenzen gratis (Wert 29,97 €)",
              it: "+ 3 licenze App A vita gratis (valore 29,97 €)",
              nl: "+ 3 gratis Lifetime-licenties (€ 29,97)",
              pl: "+ 3 darmowe licencje Lifetime (wartość 29,97 €)",
              tr: "+ 3 ücretsiz Ömür Boyu Lisans (29,97 € değerinde)",
            },
          };
          const bonusText =
            bonusByCode[selectedPack.code]?.[lang] ||
            bonusByCode[selectedPack.code]?.fr ||
            t.freeLicenseBanner;
          return (
            <>
              {hasPromo && (
                <div className="mb-1.5 flex items-center justify-center gap-1.5 rounded-xl border border-red-400/40 bg-gradient-to-r from-red-500/20 to-amber-400/15 px-2.5 py-1 text-[10.5px] font-bold text-amber-100">
                  <span>🔥</span>
                  <span className="truncate">
                    {promoTextByLang[lang] || promoTextByLang.fr}
                  </span>
                </div>
              )}
              <div className="mb-2 flex items-center justify-center gap-1.5 rounded-xl border border-emerald-400/35 bg-emerald-500/[0.13] px-2.5 py-1 text-[10.5px] font-bold text-emerald-200">
                <Gift className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                <span className="truncate">{bonusText}</span>
              </div>
            </>
          );
        })()}
        {/* Compact 4-pack selector */}
        <div className="mb-2.5 grid grid-cols-4 gap-1.5">
          {localizedPacks.map((pack) => {
            const isSelected = pack.code === selectedPack.code;
            const priceStr = formatPriceEur(pack.priceCents, lang);
            return (
              <button
                key={pack.code}
                type="button"
                onClick={() => setSelectedCode(pack.code)}
                className={`relative flex flex-col items-center justify-center rounded-xl border px-2 py-1.5 text-center transition ${
                  isSelected
                    ? "border-[#7dede5]/80 bg-[#7dede5]/15 text-white"
                    : "border-white/10 bg-white/[0.03] text-[#9db4d2]"
                }`}
              >
                <span className="text-[10.5px] font-semibold leading-tight">
                  {t.shortMonths[pack.code]}
                  {pack.highlighted ? " ★" : ""}
                </span>
                <span className="mt-0.5 text-[11.5px] font-bold text-white">
                  {priceStr}
                  {pack.compareAtCents > pack.priceCents && (
                    <span className="ml-1 text-[9.5px] font-normal text-white/45 line-through">
                      {formatPriceEur(pack.compareAtCents, lang)}
                    </span>
                  )}
                </span>
                {localPrice(pack.priceCents) && (
                  <span className="text-[9.5px] font-medium text-amber-200/90">
                    {localPrice(pack.priceCents)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {localCurrency && (
          <p className="mb-2 text-center text-[9.5px] text-[#7e8ea8]">
            {(LOCAL_CURRENCY_NOTE[lang] || LOCAL_CURRENCY_NOTE.fr)(localCurrency.currency)}
          </p>
        )}

        {/* Order + Chat buttons */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onOrderPack(selectedPack.code)}
            className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-white py-3 text-xs font-semibold text-[#060911] shadow-lg active:scale-[0.99]"
          >
            <ShoppingBag className="h-4 w-4 shrink-0" />
            <span className="truncate">
              {selectedInCart
                ? t.orderInCartBtn(selectedPriceStr)
                : t.orderBtn(selectedPriceStr)}
            </span>
          </button>
          <button
            type="button"
            onClick={handleAskClick}
            aria-label={t.chatAria}
            title={t.chatBtn}
            className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-2xl border border-[#7dede5]/35 bg-[#7dede5]/10 px-3 text-[11px] font-semibold text-[#c8f4ff] transition hover:bg-[#7dede5]/18 active:scale-[0.97]"
          >
            <MessageCircle className="h-4 w-4 shrink-0 text-[#7dede5]" />
            <span>
              {lang === "fr"
                ? "Question"
                : lang === "es"
                  ? "Duda"
                  : lang === "pt"
                    ? "Dúvida"
                    : lang === "de"
                      ? "Frage"
                      : lang === "it"
                        ? "Domanda"
                        : lang === "nl"
                          ? "Vraag"
                          : "Help"}
            </span>
          </button>
        </div>
      </div>

      {/* Fullscreen Page Zoom Lightbox */}
      {zoomPage !== null && manifest && (
        <div
          className="fixed inset-0 z-[48] flex items-center justify-center bg-black/95 p-3 backdrop-blur-xl sm:p-6"
          onClick={() => setZoomPage(null)}
        >
          <button
            type="button"
            onClick={() => setZoomPage(null)}
            aria-label={t.closeAria}
            className="absolute right-4 top-4 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/70 text-white transition hover:bg-white/20"
          >
            <X className="h-5 w-5" />
          </button>

          {zoomPage > 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setZoomPage((p) => (p !== null ? Math.max(1, p - 1) : null));
              }}
              className="absolute left-3 top-1/2 z-10 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/70 text-white transition hover:bg-white/20 sm:left-6"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          )}

          {zoomPage < manifest.pageCount && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setZoomPage((p) => (p !== null ? Math.min(manifest.pageCount, p + 1) : null));
              }}
              className="absolute right-3 top-1/2 z-10 inline-flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/70 text-white transition hover:bg-white/20 sm:right-6"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          )}

          <img
            src={`/api/vip/catalogue?lang=${encodeURIComponent(manifest.lang)}&page=${zoomPage}&v=${manifest.pages.find((p) => p.page === zoomPage)?.bytes || 1}`}
            alt={`${t.headerTitle} — ${t.pageOf(zoomPage, manifest.pageCount)}`}
            draggable={false}
            onContextMenu={(e) => e.preventDefault()}
            onClick={(e) => e.stopPropagation()}
            style={{ WebkitTouchCallout: "none" }}
            className="max-h-[92vh] max-w-[94vw] select-none rounded-xl object-contain shadow-2xl"
          />

          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full border border-white/15 bg-black/75 px-3.5 py-1 text-xs font-medium text-white">
            {t.pageOf(zoomPage, manifest.pageCount)}
          </div>
        </div>
      )}
    </div>
  );
}

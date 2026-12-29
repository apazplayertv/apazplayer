"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Clock,
  CreditCard,
  Gift,
  Loader2,
  Minus,
  Phone,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  User,
  X,
} from "lucide-react";
import {
  computeLicenseCreditDiscount,
  getLicenseCreditLabel,
} from "@/lib/payments/license-credit";
import {
  getLocalizedPortalMultiPack,
  getPortalMultiPack,
  type PortalPlanCode,
} from "@/lib/portal-packs";
import {
  formatLocalApproxPrice,
  LOCAL_CURRENCY_CHECKOUT_NOTE,
  resolveLocalCurrency,
} from "@/lib/local-currency";
import {
  formatCountdown,
  getUserTimeZone,
  resolveEffectiveSupportStatus,
  type EffectiveHumanSupportStatus,
  type SupportPresenceConfig,
} from "@/lib/support-hours";
import type { PanelLang } from "@/lib/i18n";
import { usePanelI18n } from "@/components/PanelI18nProvider";

const PRESENCE_LOCALE_BY_LANG: Record<PanelLang, string> = {
  fr: "fr-FR",
  en: "en-US",
  es: "es-ES",
  pt: "pt-PT",
  ar: "ar",
  ja: "ja-JP",
  zh: "zh-CN",
  ru: "ru-RU",
  de: "de-DE",
  it: "it-IT",
  nl: "nl-NL",
  pl: "pl-PL",
  tr: "tr-TR",
};

interface CartPresenceCopy {
  awayTitleWithEta: (time: string, countdown: string) => string;
  awayTitleNoEta: string;
  awaySub: string;
  awayFooterWithEta: (time: string) => string;
  awayFooterNoEta: string;
}

const CART_PRESENCE_COPY: Record<PanelLang, CartPresenceCopy> = {
  fr: {
    awayTitleWithEta: (t, cd) => `Équipe absente · Réouverture à ${t} (dans ${cd})`,
    awayTitleNoEta: "Équipe absente · Activation à la réouverture",
    awaySub:
      "Commandez sereinement : votre Pass VIP sera activé dès notre retour (prévenu par e-mail et messagerie).",
    awayFooterWithEta: (t) => `Paiement sécurisé SSL · Activation dès la réouverture à ${t}`,
    awayFooterNoEta: "Paiement sécurisé SSL · Activation dès notre réouverture",
  },
  en: {
    awayTitleWithEta: (t, cd) => `Team away · Back at ${t} (in ${cd})`,
    awayTitleNoEta: "Team away · Activated on reopening",
    awaySub:
      "Order with peace of mind: your VIP Pass will be activated as soon as we return (notified by email and messaging).",
    awayFooterWithEta: (t) => `SSL secure payment · Activated on reopening at ${t}`,
    awayFooterNoEta: "SSL secure payment · Activated on reopening",
  },
  es: {
    awayTitleWithEta: (t, cd) => `Equipo ausente · Vuelve a las ${t} (en ${cd})`,
    awayTitleNoEta: "Equipo ausente · Activación al reabrir",
    awaySub:
      "Pide con tranquilidad: tu Pase VIP se activará en cuanto volvamos (aviso por correo y mensajería).",
    awayFooterWithEta: (t) => `Pago seguro SSL · Activación al reabrir a las ${t}`,
    awayFooterNoEta: "Pago seguro SSL · Activación al reabrir",
  },
  pt: {
    awayTitleWithEta: (t, cd) => `Equipe ausente · Retorno às ${t} (em ${cd})`,
    awayTitleNoEta: "Equipe ausente · Ativação na reabertura",
    awaySub:
      "Encomende com tranquilidade: o seu Passe VIP será ativado assim que regressarmos (aviso por e-mail e mensagens).",
    awayFooterWithEta: (t) => `Pagamento seguro SSL · Ativação na reabertura às ${t}`,
    awayFooterNoEta: "Pagamento seguro SSL · Ativação na reabertura",
  },
  ar: {
    awayTitleWithEta: (t, cd) => `الفريق غير متاح · العودة الساعة ${t} (خلال ${cd})`,
    awayTitleNoEta: "الفريق غير متاح · التفعيل عند العودة",
    awaySub:
      "اطلب بكل اطمئنان: سيتم تفعيل باقة VIP فور عودتنا (ستصلك رسالة عبر البريد والرسائل).",
    awayFooterWithEta: (t) => `دفع آمن SSL · التفعيل عند العودة الساعة ${t}`,
    awayFooterNoEta: "دفع آمن SSL · التفعيل عند العودة",
  },
  ja: {
    awayTitleWithEta: (t, cd) => `スタッフ不在 · ${t} 再開予定（あと${cd}）`,
    awayTitleNoEta: "スタッフ不在 · 再開後に有効化",
    awaySub:
      "安心してご注文ください。VIPパスはスタッフ復帰後すぐに有効化され、メールとメッセージでお知らせします。",
    awayFooterWithEta: (t) => `SSL安全決済 · ${t} の再開後に有効化`,
    awayFooterNoEta: "SSL安全決済 · 再開後に有効化",
  },
  zh: {
    awayTitleWithEta: (t, cd) => `团队暂时离线 · 预计 ${t} 恢复（${cd}后）`,
    awayTitleNoEta: "团队暂时离线 · 恢复营业后激活",
    awaySub: "请放心下单：VIP通行证将在我们恢复后第一时间为您激活，并通过邮件和消息通知您。",
    awayFooterWithEta: (t) => `SSL安全支付 · 将于 ${t} 恢复后激活`,
    awayFooterNoEta: "SSL安全支付 · 恢复营业后激活",
  },
  ru: {
    awayTitleWithEta: (t, cd) => `Команда офлайн · Возвращение в ${t} (через ${cd})`,
    awayTitleNoEta: "Команда офлайн · Активация после открытия",
    awaySub:
      "Заказывайте спокойно: ваш VIP-пасс будет активирован сразу после нашего возвращения (уведомим по e-mail и в чате).",
    awayFooterWithEta: (t) => `Защищённая оплата SSL · Активация после открытия в ${t}`,
    awayFooterNoEta: "Защищённая оплата SSL · Активация после открытия",
  },
  de: {
    awayTitleWithEta: (t, cd) => `Team abwesend · Zurück um ${t} (in ${cd})`,
    awayTitleNoEta: "Team abwesend · Aktivierung bei Wiederöffnung",
    awaySub:
      "Bestellen Sie ganz entspannt: Ihr VIP-Pass wird sofort nach unserer Rückkehr aktiviert (Benachrichtigung per E-Mail & Nachricht).",
    awayFooterWithEta: (t) => `SSL-sichere Zahlung · Aktivierung bei Wiederöffnung um ${t}`,
    awayFooterNoEta: "SSL-sichere Zahlung · Aktivierung bei Wiederöffnung",
  },
  it: {
    awayTitleWithEta: (t, cd) => `Team assente · Ritorno alle ${t} (tra ${cd})`,
    awayTitleNoEta: "Team assente · Attivazione alla riapertura",
    awaySub:
      "Ordina con tranquillità: il tuo Pass VIP verrà attivato non appena torniamo (avviso via e-mail e messaggistica).",
    awayFooterWithEta: (t) => `Pagamento sicuro SSL · Attivazione alla riapertura alle ${t}`,
    awayFooterNoEta: "Pagamento sicuro SSL · Attivazione alla riapertura",
  },
  nl: {
    awayTitleWithEta: (t, cd) => `Team afwezig · Terug om ${t} (over ${cd})`,
    awayTitleNoEta: "Team afwezig · Activatie bij heropening",
    awaySub:
      "Bestel met een gerust hart: je VIP-pas wordt direct bij onze terugkeer geactiveerd (melding per e-mail en bericht).",
    awayFooterWithEta: (t) => `SSL-veilig betalen · Activatie bij heropening om ${t}`,
    awayFooterNoEta: "SSL-veilig betalen · Activatie bij heropening",
  },
  pl: {
    awayTitleWithEta: (t, cd) => `Zespół nieobecny · Powrót o ${t} (za ${cd})`,
    awayTitleNoEta: "Zespół nieobecny · Aktywacja po ponownym otwarciu",
    awaySub:
      "Zamów spokojnie: Twój Pass VIP zostanie aktywowany zaraz po naszym powrocie (powiadomienie e-mailem i w wiadomości).",
    awayFooterWithEta: (t) => `Bezpieczna płatność SSL · Aktywacja po otwarciu o ${t}`,
    awayFooterNoEta: "Bezpieczna płatność SSL · Aktywacja po otwarciu",
  },
  tr: {
    awayTitleWithEta: (t, cd) => `Ekip çevrimdışı · Dönüş: ${t} (${cd} sonra)`,
    awayTitleNoEta: "Ekip çevrimdışı · Yeniden açılışta etkinleştirilir",
    awaySub:
      "Gönül rahatlığıyla sipariş verin: VIP Pass dönüşümüzde hemen etkinleştirilir (e-posta ve mesajla bilgilendirilirsiniz).",
    awayFooterWithEta: (t) => `SSL güvenli ödeme · ${t} açılışında etkinleştirme`,
    awayFooterNoEta: "SSL güvenli ödeme · Yeniden açılışta etkinleştirme",
  },
};

export interface CartEntry {
  code: PortalPlanCode;
  label: string;
  subtitle?: string;
  image: string;
  unitCents: number;
  currency: string;
  quantity: number;
  isLicense: boolean;
}

export interface CartContact {
  name: string;
  email: string;
  phone: string;
}

const CART_COPY: Record<
  PanelLang,
  {
    contactRequired: string;
    pillTitle: (count: number) => string;
    totalPrefix: string;
    licensePlusBoutique: string;
    checkoutShort: string;
    drawerTitle: (count: number) => string;
    drawerSub: string;
    clearBtn: string;
    closeAria: string;
    emptyTitle: string;
    emptySub: string;
    oneDevice: string;
    decreaseQtyAria: string;
    increaseQtyAria: string;
    removeAria: string;
    shippingTitle: string;
    shippingSub: string;
    liveBadge: string;
    perk1: string;
    perk2: string;
    perk3: string;
    perk4: string;
    vipItemSub: string;
    optionalTag: string;
    namePh: string;
    emailPh: string;
    phonePh: string;
    contactHint: string;
    totalDue: string;
    stripeBusy: string;
    stripePay: string;
    paypalPay: string;
    footerMixed: string;
    footerBoutique: string;
    footerLicense: string;
    freeLicenseBadge: string;
    freeLicenseTitle: string;
    freeLicenseSub: string;
    freeLicenseSubWithDevice: string;
    freeLicenseTags: [string, string];
    freeLicenseCompare: string;
    freeLicensePrice: string;
    pillGiftTag: string;
    checkoutBonusStrip: string;
  }
> = {
  fr: {
    contactRequired:
      "Adresse e-mail invalide. Corrigez-la ou laissez le champ vide (Stripe vous la demandera au paiement).",
    pillTitle: (n) => `Votre panier (${n} article${n > 1 ? "s" : ""})`,
    totalPrefix: "Total :",
    licensePlusBoutique: " · Licence + Assistance",
    checkoutShort: "Valider →",
    drawerTitle: (n) => `Votre panier (${n})`,
    drawerSub: "Paiement unique sécurisé",
    clearBtn: "Vider",
    closeAria: "Fermer le panier",
    emptyTitle: "Votre panier est vide",
    emptySub: "Ajoutez une licence ou une formule d'assistance ApazPlayer.",
    oneDevice: "1 appareil",
    decreaseQtyAria: "Diminuer la quantité",
    increaseQtyAria: "Augmenter la quantité",
    removeAria: "Retirer du panier",
    shippingTitle: "Activation & accompagnement VIP",
    shippingSub:
      "Dès validation, notre équipe vous contacte rapidement dans la journée (généralement entre quelques minutes et quelques heures, 7j/7) pour tout configurer avec vous jusqu'à ce que tout fonctionne parfaitement.",
    liveBadge: "Équipe disponible 7j/7 · Prise en charge le jour même",
    perk1: "Réponse rapide dans la journée (messagerie, e-mail ou WhatsApp)",
    perk2: "Activé directement à distance sur votre matériel — aucune configuration à faire",
    perk3: "Paiement unique 100 % sécurisé — sans renouvellement auto",
    perk4: "Garantie 14 jours (droit de rétractation) · Remboursement en 1 clic depuis votre espace membre",
    vipItemSub: "Activé à distance dans la journée (7j/7 · zéro config) · Prévenu par mail et messagerie",
    optionalTag: "Optionnel",
    namePh: "Prénom ou pseudo",
    emailPh: "Adresse e-mail",
    phonePh: "Téléphone / WhatsApp",
    contactHint: "Vos coordonnées restent strictement confidentielles.",
    totalDue: "Total à régler",
    stripeBusy: "Redirection sécurisée…",
    stripePay: "Payer en toute sécurité (Carte · Apple Pay · PayPal)",
    paypalPay: "Payer avec PayPal",
    footerMixed: "Licence activée immédiatement + accompagnement VIP le jour même",
    footerBoutique: "Paiement sécurisé SSL · Prise en charge dans la journée, 7j/7",
    footerLicense: "Activation instantanée · Paiement unique sans abonnement",
    freeLicenseBadge: "OFFERT",
    freeLicenseTitle: "Code Voucher · Licence ApazPlayer 1 An",
    freeLicenseSub: "Offert avec votre Pass VIP : à activer sur un 2e appareil de votre choix (Windows, Android TV, Smart TV, Mac…) ou à offrir à un proche.",
    freeLicenseSubWithDevice: "Offert avec votre Pass VIP : licence 1 An activée sur votre appareil + 1 code voucher 1 An pour un autre écran (Windows, Android TV, Smart TV, Mac…).",
    freeLicenseTags: ["Windows · Android · Smart TV · Mac", "Transférable à un proche"],
    freeLicenseCompare: "9,99 €",
    freeLicensePrice: "0,00 €",
    pillGiftTag: "+ Voucher 1 An offert",
    checkoutBonusStrip: "Inclus : 1 code voucher Licence 1 An offert · Pass VIP activé dans la journée (garantie 14j)",
  },
  en: {
    contactRequired:
      "Invalid email address. Please fix it or leave it blank (Stripe will collect it at checkout).",
    pillTitle: (n) => `Your cart (${n} item${n > 1 ? "s" : ""})`,
    totalPrefix: "Total:",
    licensePlusBoutique: " · License + Assistance",
    checkoutShort: "Checkout →",
    drawerTitle: (n) => `Your cart (${n})`,
    drawerSub: "Secure one-time payment",
    clearBtn: "Clear",
    closeAria: "Close cart",
    emptyTitle: "Your cart is empty",
    emptySub: "Add a license or an ApazPlayer assistance plan.",
    oneDevice: "1 device",
    decreaseQtyAria: "Decrease quantity",
    increaseQtyAria: "Increase quantity",
    removeAria: "Remove from cart",
    shippingTitle: "VIP Activation & Setup",
    shippingSub:
      "Once confirmed, our team reaches out quickly the same day (usually within minutes to a few hours, 7/7) to get everything set up smoothly with you.",
    liveBadge: "Team available 7/7 · Same-day activation",
    perk1: "Fast same-day contact via Messages, email or WhatsApp",
    perk2: "Activated remotely directly on your device — zero configuration required",
    perk3: "100% secure one-time payment — no auto-renewal",
    perk4: "14-day money-back guarantee · Request a refund anytime from your member area",
    vipItemSub: "Activated remotely the same day (7/7 · zero setup) · Notified by email and message",
    optionalTag: "Optional",
    namePh: "First name or nickname",
    emailPh: "Email address",
    phonePh: "Phone / WhatsApp",
    contactHint: "Your details remain strictly confidential.",
    totalDue: "Total due",
    stripeBusy: "Secure redirect…",
    stripePay: "Pay securely (Card · Apple Pay · PayPal)",
    paypalPay: "Pay with PayPal",
    footerMixed: "Instant license activation + same-day VIP onboarding",
    footerBoutique: "SSL secure checkout · Same-day onboarding, 7/7",
    footerLicense: "Instant activation · One-time payment, no subscription",
    freeLicenseBadge: "FREE GIFT",
    freeLicenseTitle: "Voucher Code · ApazPlayer 1-Year License",
    freeLicenseSub: "Included free with your VIP Pass: activate it on any extra device (Windows, Android TV, Smart TV, Mac…) or gift it to a friend.",
    freeLicenseSubWithDevice: "Included free with your VIP Pass: 1-year license activated on your device + 1 extra 1-year voucher code for another screen (Windows, Android TV, Smart TV, Mac…).",
    freeLicenseTags: ["Windows · Android · Smart TV · Mac", "Giftable to family/friends"],
    freeLicenseCompare: "€9.99",
    freeLicensePrice: "€0.00",
    pillGiftTag: "+ Free 1-Year Voucher",
    checkoutBonusStrip: "Included: Free 1-Year License Voucher · VIP Pass activated same day (14-day guarantee)",
  },
  es: {
    contactRequired:
      "Indica al menos un correo electrónico o un número de teléfono para que nuestro equipo pueda contactarte.",
    pillTitle: (n) => `Tu carrito (${n} artículo${n > 1 ? "s" : ""})`,
    totalPrefix: "Total:",
    licensePlusBoutique: " · Licencia + Asistencia",
    checkoutShort: "Validar →",
    drawerTitle: (n) => `Tu carrito (${n})`,
    drawerSub: "Pago único seguro",
    clearBtn: "Vaciar",
    closeAria: "Cerrar carrito",
    emptyTitle: "Tu carrito está vacío",
    emptySub: "Añade una licencia o un plan de asistencia ApazPlayer.",
    oneDevice: "1 dispositivo",
    decreaseQtyAria: "Reducir cantidad",
    increaseQtyAria: "Aumentar cantidad",
    removeAria: "Quitar del carrito",
    shippingTitle: "Activación y acompañamiento VIP",
    shippingSub:
      "Tras validar el pedido, nuestro equipo te contacta rápidamente en el mismo día (normalmente entre unos minutos y unas horas, 7/7) para dejarlo todo listo contigo.",
    liveBadge: "Equipo disponible 7/7 · Atención el mismo día",
    perk1: "Contacto rápido en el día (mensajería, correo o WhatsApp)",
    perk2: "Activado directamente a distancia en tu dispositivo — sin ninguna configuración",
    perk3: "Pago único 100% seguro — sin renovación automática",
    perk4: "Garantía de 14 días (derecho de desistimiento) · Reembolso desde tu espacio miembro",
    vipItemSub: "Activado a distancia en el mismo día (7/7 · cero config) · Aviso por correo y mensaje",
    optionalTag: "Opcional",
    namePh: "Nombre o alias",
    emailPh: "Correo electrónico",
    phonePh: "Teléfono / WhatsApp",
    contactHint: "Tus datos son estrictamente confidenciales.",
    totalDue: "Total a pagar",
    stripeBusy: "Redirección segura…",
    stripePay: "Pagar de forma segura (Tarjeta · Apple Pay · PayPal)",
    paypalPay: "Pagar con PayPal",
    footerMixed: "Licencia activada al instante + acompañamiento VIP hoy mismo",
    footerBoutique: "Pago seguro SSL · Activación en el mismo día, 7/7",
    footerLicense: "Activación instantánea · Pago único sin suscripción",
    freeLicenseBadge: "REGALO GRATIS",
    freeLicenseTitle: "Código Voucher · Licencia ApazPlayer 1 Año",
    freeLicenseSub: "Incluido gratis con tu Pase VIP: actívalo en otro dispositivo (Windows, Android TV, Smart TV, Mac…) o regálalo a quien quieras.",
    freeLicenseSubWithDevice: "Incluido gratis con tu Pase VIP: licencia 1 año activada en tu dispositivo + 1 código voucher 1 año para otra pantalla (Windows, Android TV, Smart TV, Mac…).",
    freeLicenseTags: ["Windows · Android · Smart TV · Mac", "Transferible / para regalar"],
    freeLicenseCompare: "9,99 €",
    freeLicensePrice: "0,00 €",
    pillGiftTag: "+ Voucher 1 Año gratis",
    checkoutBonusStrip: "Incluido: 1 código voucher Licencia 1 Año gratis · Pase VIP activado en el día (sin cobro antes)",
  },
  pt: {
    contactRequired:
      "Informe pelo menos um e-mail ou número de telefone para que nossa equipe possa entrar em contato.",
    pillTitle: (n) => `Seu carrinho (${n} ${n > 1 ? "itens" : "item"})`,
    totalPrefix: "Total:",
    licensePlusBoutique: " · Licença + Assistência",
    checkoutShort: "Finalizar →",
    drawerTitle: (n) => `Seu carrinho (${n})`,
    drawerSub: "Pagamento único seguro",
    clearBtn: "Limpar",
    closeAria: "Fechar carrinho",
    emptyTitle: "Seu carrinho está vazio",
    emptySub: "Adicione uma licença ou um plano de assistência ApazPlayer.",
    oneDevice: "1 dispositivo",
    decreaseQtyAria: "Diminuir quantidade",
    increaseQtyAria: "Aumentar quantidade",
    removeAria: "Remover do carrinho",
    shippingTitle: "Ativação e acompanhamento VIP",
    shippingSub:
      "Após a confirmação, nossa equipe entra em contato rapidamente no mesmo dia (geralmente entre alguns minutos e algumas horas, 7/7) para configurar tudo com você.",
    liveBadge: "Equipe disponível 7/7 · Atendimento no mesmo dia",
    perk1: "Retorno rápido no mesmo dia (mensagens, e-mail ou WhatsApp)",
    perk2: "Ativado diretamente à distância no seu aparelho — nenhuma configuração necessária",
    perk3: "Pagamento único 100% seguro — sem renovação automática",
    perk4: "Garantia de 14 dias · Solicite reembolso facilmente na sua área de membro",
    vipItemSub: "Ativado à distância no mesmo dia (7/7 · zero config) · Aviso por e-mail e mensagem",
    optionalTag: "Opcional",
    namePh: "Nome ou apelido",
    emailPh: "Endereço de e-mail",
    phonePh: "Telefone / WhatsApp",
    contactHint: "Seus dados permanecem estritamente confidenciais.",
    totalDue: "Total a pagar",
    stripeBusy: "Redirecionamento seguro…",
    stripePay: "Pagar com segurança (Cartão · Apple Pay · PayPal)",
    paypalPay: "Pagar com PayPal",
    footerMixed: "Licença ativada na hora + acompanhamento VIP no mesmo dia",
    footerBoutique: "Pagamento seguro SSL · Atendimento no mesmo dia, 7/7",
    footerLicense: "Ativação instantânea · Pagamento único sem assinatura",
    freeLicenseBadge: "PRESENTE GRÁTIS",
    freeLicenseTitle: "Código Voucher · Licença ApazPlayer 1 Ano",
    freeLicenseSub: "Grátis com seu Passe VIP: ative em outro aparelho (Windows, Android TV, Smart TV, Mac…) ou presenteie alguém.",
    freeLicenseSubWithDevice: "Grátis com seu Passe VIP: licença 1 ano ativada no seu aparelho + 1 código voucher 1 ano para outra tela (Windows, Android TV, Smart TV, Mac…).",
    freeLicenseTags: ["Windows · Android · Smart TV · Mac", "Pode presentear alguém"],
    freeLicenseCompare: "9,99 €",
    freeLicensePrice: "0,00 €",
    pillGiftTag: "+ Voucher 1 Ano grátis",
    checkoutBonusStrip: "Incluso: 1 código voucher Licença 1 Ano grátis · Passe VIP ativado no dia (sem cobrança antes)",
  },
  ar: {
    contactRequired:
      "يرجى إدخال البريد الإلكتروني أو رقم الهاتف على الأقل حتى يتمكن فريقنا من التواصل معك.",
    pillTitle: (n) => `سلتك (${n} ${n > 1 ? "عناصر" : "عنصر"})`,
    totalPrefix: "الإجمالي:",
    licensePlusBoutique: " · ترخيص + مساعدة",
    checkoutShort: "تأكيد ←",
    drawerTitle: (n) => `سلتك (${n})`,
    drawerSub: "دفع آمن لمرة واحدة",
    clearBtn: "إفراغ",
    closeAria: "إغلاق السلة",
    emptyTitle: "سلتك فارغة",
    emptySub: "أضف ترخيصاً أو باقة مساعدة من ApazPlayer.",
    oneDevice: "جهاز واحد",
    decreaseQtyAria: "تقليل الكمية",
    increaseQtyAria: "زيادة الكمية",
    removeAria: "إزالة من السلة",
    shippingTitle: "تفعيل ومرافقة VIP",
    shippingSub:
      "فور تأكيد الطلب، يتواصل معك فريقنا بسرعة خلال نفس اليوم (عادةً بين بضع دقائق وبضع ساعات، 7 أيام في الأسبوع) لإعداد كل شيء معك حتى يعمل بشكل مثالي.",
    liveBadge: "فريقنا متاح 7/7 · متابعة في نفس اليوم",
    perk1: "تواصل سريع في نفس اليوم عبر الرسائل أو البريد أو واتساب",
    perk2: "تفعيل مباشر عن بُعد على جهازك — بدون أي إعدادات من طرفك",
    perk3: "دفع آمن لمرة واحدة 100% — بدون تجديد تلقائي",
    perk4: "ضمان 14 يوماً (حق الاسترداد) · يمكنك طلب استرداد المبلغ بسهولة من مساحتك الخاصة",
    vipItemSub: "يُفعّل عن بُعد خلال نفس اليوم (7/7 · بدون إعداد) · إشعار بالبريد والرسائل",
    optionalTag: "اختياري",
    namePh: "الاسم أو اللقب",
    emailPh: "البريد الإلكتروني",
    phonePh: "الهاتف / واتساب",
    contactHint: "بياناتك تبقى سرية تماماً.",
    totalDue: "المبلغ الإجمالي",
    stripeBusy: "جاري التحويل الآمن…",
    stripePay: "ادفع بأمان (بطاقة · Apple Pay · PayPal)",
    paypalPay: "الدفع عبر PayPal",
    footerMixed: "تفعيل فوري للترخيص + مرافقة VIP في نفس اليوم",
    footerBoutique: "دفع آمن SSL · متابعة وتفعيل في نفس اليوم 7/7",
    footerLicense: "تفعيل فوري · دفعة واحدة بدون اشتراك",
    freeLicenseBadge: "هدية مجانية",
    freeLicenseTitle: "رمز قسيمة · ترخيص ApazPlayer لمدة سنة",
    freeLicenseSub: "مجاناً مع باقة VIP: فعّله على جهاز آخر من اختيارك (Windows أو Android TV أو Smart TV أو Mac…) أو أهده لصديق.",
    freeLicenseSubWithDevice: "مجاناً مع باقة VIP: تفعيل ترخيص سنة على جهازك + رمز قسيمة سنة إضافي لشاشة أخرى (Windows أو Android TV أو Smart TV أو Mac…).",
    freeLicenseTags: ["Windows · Android · Smart TV · Mac", "قابل للإهداء"],
    freeLicenseCompare: "9,99 €",
    freeLicensePrice: "0,00 €",
    pillGiftTag: "+ قسيمة سنة مجاناً",
    checkoutBonusStrip: "مضمّن: رمز قسيمة ترخيص سنة مجاناً · تفعيل باقة VIP في نفس اليوم (لا خصم قبل التفعيل)",
  },
  ja: {
    contactRequired:
      "サポートのご連絡のため、メールアドレスまたは電話番号のいずれかを入力してください。",
    pillTitle: (n) => `カート (${n}点)`,
    totalPrefix: "合計：",
    licensePlusBoutique: " · ライセンス + サポート",
    checkoutShort: "レジへ進む →",
    drawerTitle: (n) => `カート (${n})`,
    drawerSub: "安全な買い切り決済",
    clearBtn: "空にする",
    closeAria: "カートを閉じる",
    emptyTitle: "カートは空です",
    emptySub: "ApazPlayer のライセンスまたはサポートプランを追加してください。",
    oneDevice: "1台",
    decreaseQtyAria: "数量を減らす",
    increaseQtyAria: "数量を増やす",
    removeAria: "カートから削除",
    shippingTitle: "VIPアクティベーション＆サポート",
    shippingSub:
      "ご注文確認後、当日中に専任チームより迅速にご連絡いたします（通常数分〜数時間以内・年中無休）。設定完了まで丁寧にご案内します。",
    liveBadge: "年中無休対応 · 当日中にご案内",
    perk1: "当日中に迅速対応（メッセージ・メール・WhatsApp）",
    perk2: "お使いの端末へリモートで直接有効化 — 設定は一切不要",
    perk3: "安全な1回払い（自動更新なし）",
    perk4: "14日間返金保証付き · メンバーエリアからいつでも返金申請可能",
    vipItemSub: "当日中にリモート有効化（年中無休・設定不要） · メールとメッセージでお知らせ",
    optionalTag: "任意",
    namePh: "お名前またはニックネーム",
    emailPh: "メールアドレス",
    phonePh: "電話番号 / WhatsApp",
    contactHint: "個人情報は厳重に保護されます。",
    totalDue: "お支払い合計",
    stripeBusy: "安全な決済画面へ移動中…",
    stripePay: "安全に支払う (カード · Apple Pay · PayPal)",
    paypalPay: "PayPalで支払う",
    footerMixed: "ライセンス即時有効化 + 当日VIPサポート開始",
    footerBoutique: "SSL暗号化決済 · 年中無休・当日中に対応",
    footerLicense: "即時有効化 · サブスクなしの買い切り決済",
    freeLicenseBadge: "無料ギフト",
    freeLicenseTitle: "バウチャーコード · ApazPlayer 1年間ライセンス",
    freeLicenseSub: "VIPパスに無料付属：別の端末（Windows / Android TV / Smart TV / Mac など）で有効化、またはご家族・ご友人へプレゼントできます。",
    freeLicenseSubWithDevice: "VIPパスに無料付属：現在の端末へ1年ライセンス有効化＋別端末用1年バウチャーコード1点（Windows / Android TV / Smart TV / Mac…）。",
    freeLicenseTags: ["Windows · Android · Smart TV · Mac", "譲渡・プレゼント可"],
    freeLicenseCompare: "€9.99",
    freeLicensePrice: "€0.00",
    pillGiftTag: "+ 1年バウチャー無料",
    checkoutBonusStrip: "特典付き：1年ライセンスバウチャー無料 · VIPパスは当日中に有効化（有効化まで請求なし）",
  },
  zh: {
    contactRequired:
      "请至少填写电子邮箱或电话号码，以便我们的团队与您联系。",
    pillTitle: (n) => `您的购物车（${n} 件）`,
    totalPrefix: "总计：",
    licensePlusBoutique: " · 许可证 + 协助服务",
    checkoutShort: "去结算 →",
    drawerTitle: (n) => `您的购物车（${n}）`,
    drawerSub: "安全一次性付款",
    clearBtn: "清空",
    closeAria: "关闭购物车",
    emptyTitle: "您的购物车是空的",
    emptySub: "添加 ApazPlayer 许可证或协助服务方案。",
    oneDevice: "1 台设备",
    decreaseQtyAria: "减少数量",
    increaseQtyAria: "增加数量",
    removeAria: "从购物车移除",
    shippingTitle: "VIP 激活与专属配置",
    shippingSub:
      "订单确认后，我们的团队将在当天尽快联系您（通常为几分钟至几小时内，全年无休），全程协助您完成配置直至完美运行。",
    liveBadge: "7天在线 · 当天快速对接",
    perk1: "当天快速响应（站内消息、邮箱或 WhatsApp）",
    perk2: "直接远程激活至您的设备 — 无需任何手动配置",
    perk3: "100% 安全一次性付款 — 无自动续费",
    perk4: "14 天退款保障 · 随时可在会员专区一键申请退款",
    vipItemSub: "当天远程激活（7天在线 · 免配置） · 激活后邮件和消息通知",
    optionalTag: "选填",
    namePh: "称呼或昵称",
    emailPh: "电子邮箱",
    phonePh: "电话 / WhatsApp",
    contactHint: "您的联系信息严格保密。",
    totalDue: "应付总额",
    stripeBusy: "正在安全跳转…",
    stripePay: "安全支付（银行卡 · Apple Pay · PayPal）",
    paypalPay: "使用 PayPal 支付",
    footerMixed: "许可证即时激活 + 当天 VIP 专属对接",
    footerBoutique: "SSL 安全加密支付 · 当天快速跟进，7天在线",
    footerLicense: "即时激活 · 一次性买断，无订阅",
    freeLicenseBadge: "免费好礼",
    freeLicenseTitle: "兑换码 · ApazPlayer 1 年期许可证",
    freeLicenseSub: "随 VIP 通行证免费赠送：可在另一台设备（Windows、Android TV、智能电视、Mac 等）激活，或赠送亲友。",
    freeLicenseSubWithDevice: "随 VIP 通行证免费赠送：当前设备自动激活 1 年许可证 + 额外 1 枚 1 年期兑换码用于其他屏幕（Windows、Android TV、智能电视、Mac…）。",
    freeLicenseTags: ["Windows · Android · 智能电视 · Mac", "可转赠亲友"],
    freeLicenseCompare: "€9.99",
    freeLicensePrice: "€0.00",
    pillGiftTag: "+ 赠 1 年兑换码",
    checkoutBonusStrip: "附赠：1 枚 1 年期许可证兑换码 · VIP 通行证当天激活（激活前不扣款）",
  },
  ru: {
    contactRequired:
      "Укажите хотя бы адрес эл. почты или номер телефона, чтобы наша команда могла связаться с вами.",
    pillTitle: (n) => `Корзина (${n} шт.)`,
    totalPrefix: "Итого:",
    licensePlusBoutique: " · Лицензия + Поддержка",
    checkoutShort: "Оформить →",
    drawerTitle: (n) => `Корзина (${n})`,
    drawerSub: "Безопасный разовый платёж",
    clearBtn: "Очистить",
    closeAria: "Закрыть корзину",
    emptyTitle: "Ваша корзина пуста",
    emptySub: "Добавьте лицензию или пакет поддержки ApazPlayer.",
    oneDevice: "1 устройство",
    decreaseQtyAria: "Уменьшить количество",
    increaseQtyAria: "Увеличить количество",
    removeAria: "Удалить из корзины",
    shippingTitle: "VIP-активация и сопровождение",
    shippingSub:
      "После оплаты наша команда оперативно свяжется с вами в течение дня (обычно от нескольких минут до нескольких часов, 7/7) и поможет настроить всё под ключ.",
    liveBadge: "Команда на связи 7/7 · Подключение в тот же день",
    perk1: "Быстрая связь в течение дня (сообщения, e-mail или WhatsApp)",
    perk2: "Удалённая активация прямо на вашем устройстве — никакой настройки не требуется",
    perk3: "100% безопасный разовый платёж — без автопродления",
    perk4: "Гарантия 14 дней (право на возврат) · Запрос возврата в 1 клик из личного кабинета",
    vipItemSub: "Удалённая активация в течение дня (7/7 · без настройки) · Уведомление на почту и в чат",
    optionalTag: "Необязательно",
    namePh: "Имя или псевдоним",
    emailPh: "Адрес эл. почты",
    phonePh: "Телефон / WhatsApp",
    contactHint: "Ваши данные строго конфиденциальны.",
    totalDue: "Итого к оплате",
    stripeBusy: "Безопасный переход…",
    stripePay: "Безопасная оплата (Карта · Apple Pay · PayPal)",
    paypalPay: "Оплатить через PayPal",
    footerMixed: "Мгновенная активация лицензии + VIP-подключение в тот же день",
    footerBoutique: "Защищённая оплата SSL · Подключение в течение дня, 7/7",
    footerLicense: "Мгновенная активация · Разовый платёж без подписки",
    freeLicenseBadge: "В ПОДАРОК",
    freeLicenseTitle: "Промокод · Лицензия ApazPlayer на 1 год",
    freeLicenseSub: "В подарок к VIP-пропуску: активируйте на любом другом устройстве (Windows, Android TV, Smart TV, Mac…) или подарите близким.",
    freeLicenseSubWithDevice: "В подарок к VIP-пропуску: лицензия на 1 год на вашем устройстве + промокод на 1 год для второго экрана (Windows, Android TV, Smart TV, Mac…).",
    freeLicenseTags: ["Windows · Android · Smart TV · Mac", "Можно подарить"],
    freeLicenseCompare: "9,99 €",
    freeLicensePrice: "0,00 €",
    pillGiftTag: "+ Промокод 1 год в подарок",
    checkoutBonusStrip: "В подарок: промокод лицензии на 1 год · VIP-пропуск активируется в течение дня (без списания до активации)",
  },
  de: {
    contactRequired:
      "Bitte gib mindestens eine E-Mail-Adresse oder eine Telefonnummer ein, damit unser Team dich kontaktieren kann.",
    pillTitle: (n) => `Dein Warenkorb (${n} Artikel${n > 1 ? "e" : ""})`,
    totalPrefix: "Gesamt:",
    licensePlusBoutique: " · Lizenz + Unterstützung",
    checkoutShort: "Zur Kasse →",
    drawerTitle: (n) => `Dein Warenkorb (${n})`,
    drawerSub: "Sichere Einmalzahlung",
    clearBtn: "Leeren",
    closeAria: "Warenkorb schließen",
    emptyTitle: "Dein Warenkorb ist leer",
    emptySub: "Füge eine Lizenz oder einen ApazPlayer Unterstützungsplan hinzu.",
    oneDevice: "1 Gerät",
    decreaseQtyAria: "Menge verringern",
    increaseQtyAria: "Menge erhöhen",
    removeAria: "Aus dem Warenkorb entfernen",
    shippingTitle: "VIP-Aktivierung & Einrichtung",
    shippingSub:
      "Sobald bestätigt, kontaktiert unser Team dich schnell am selben Tag (in der Regel innerhalb von Minuten bis zu einigen Stunden, 7/7), um alles reibungslos mit dir einzurichten.",
    liveBadge: "Team verfügbar 7/7 · Aktivierung am selben Tag",
    perk1: "Schneller Kontakt am selben Tag über Nachrichten, E-Mail oder WhatsApp",
    perk2: "Direkt remote auf deinem Gerät aktiviert — keine Konfiguration erforderlich",
    perk3: "100% sichere Einmalzahlung — keine automatische Verlängerung",
    perk4: "14-tägige Geld-zurück-Garantie · Fordere jederzeit eine Rückerstattung aus deinem Mitgliederbereich an",
    vipItemSub: "Am selben Tag remote aktiviert (7/7 · keine Einrichtung) · Benachrichtigt per E-Mail und Nachricht",
    optionalTag: "Optional",
    namePh: "Vorname oder Spitzname",
    emailPh: "E-Mail-Adresse",
    phonePh: "Telefon / WhatsApp",
    contactHint: "Deine Daten bleiben streng vertraulich.",
    totalDue: "Gesamtbetrag",
    stripeBusy: "Sichere Weiterleitung…",
    stripePay: "Sicher bezahlen (Karte · Apple Pay · PayPal)",
    paypalPay: "Mit PayPal bezahlen",
    footerMixed: "Sofortige Lizenzaktivierung + VIP-Onboarding am selben Tag",
    footerBoutique: "SSL-sichere Kasse · Onboarding am selben Tag, 7/7",
    footerLicense: "Sofortige Aktivierung · Einmalzahlung, kein Abonnement",
    freeLicenseBadge: "KOSTENLOSER GESCHENK",
    freeLicenseTitle: "Gutschein-Code · ApazPlayer 1-Jahres-Lizenz",
    freeLicenseSub: "Kostenlos enthalten mit deinem VIP-Pass: aktiviere es auf jedem zusätzlichen Gerät (Windows, Android TV, Smart TV, Mac…) oder verschenke es an einen Freund.",
    freeLicenseSubWithDevice: "Kostenlos enthalten mit deinem VIP-Pass: 1-Jahres-Lizenz auf deinem Gerät aktiviert + 1 zusätzliches 1-Jahres-Gutschein-Code für einen weiteren Bildschirm (Windows, Android TV, Smart TV, Mac…).",
    freeLicenseTags: ["Windows · Android · Smart TV · Mac", "Verschenkbar an Familie/Freunde"],
    freeLicenseCompare: "€9.99",
    freeLicensePrice: "€0.00",
    pillGiftTag: "+ Kostenloser 1-Jahres-Gutschein",
    checkoutBonusStrip: "Enthalten: Kostenloser 1-Jahres-Lizenz-Gutschein · VIP-Pass am selben Tag aktiviert (keine Gebühren vorher)",
  },
  it: {
    contactRequired:
      "Inserisci almeno un indirizzo email o un numero di telefono affinché il nostro team possa contattarti.",
    pillTitle: (n) => `Il tuo carrello (${n} articolo${n > 1 ? "i" : ""})`,
    totalPrefix: "Totale:",
    licensePlusBoutique: " · Licenza + Assistenza",
    checkoutShort: "Checkout →",
    drawerTitle: (n) => `Il tuo carrello (${n})`,
    drawerSub: "Pagamento unico sicuro",
    clearBtn: "Svuota",
    closeAria: "Chiudi carrello",
    emptyTitle: "Il tuo carrello è vuoto",
    emptySub: "Aggiungi una licenza o un piano di assistenza ApazPlayer.",
    oneDevice: "1 dispositivo",
    decreaseQtyAria: "Diminuisci quantità",
    increaseQtyAria: "Aumenta quantità",
    removeAria: "Rimuovi dal carrello",
    shippingTitle: "Attivazione e Configurazione VIP",
    shippingSub:
      "Una volta confermato, il nostro team ti contatterà rapidamente lo stesso giorno (di solito entro pochi minuti a qualche ora, 7/7) per impostare tutto senza problemi con te.",
    liveBadge: "Team disponibile 7/7 · Attivazione lo stesso giorno",
    perk1: "Contatto veloce lo stesso giorno tramite Messaggi, email o WhatsApp",
    perk2: "Attivato da remoto direttamente sul tuo dispositivo — nessuna configurazione richiesta",
    perk3: "Pagamento sicuro una tantum al 100% — nessun rinnovo automatico",
    perk4: "Garanzia di rimborso di 14 giorni · Richiedi un rimborso in qualsiasi momento dalla tua area membri",
    vipItemSub: "Attivato da remoto lo stesso giorno (7/7 · zero configurazione) · Notificato via email e messaggio",
    optionalTag: "Opzionale",
    namePh: "Nome o soprannome",
    emailPh: "Indirizzo email",
    phonePh: "Telefono / WhatsApp",
    contactHint: "I tuoi dati rimangono strettamente riservati.",
    totalDue: "Totale dovuto",
    stripeBusy: "Reindirizzamento sicuro…",
    stripePay: "Paga in sicurezza (Carta · Apple Pay · PayPal)",
    paypalPay: "Paga con PayPal",
    footerMixed: "Attivazione immediata della licenza + onboarding VIP lo stesso giorno",
    footerBoutique: "Checkout sicuro SSL · Onboarding lo stesso giorno, 7/7",
    footerLicense: "Attivazione immediata · Pagamento una tantum, senza abbonamento",
    freeLicenseBadge: "REGALO GRATIS",
    freeLicenseTitle: "Codice Voucher · Licenza ApazPlayer 1 Anno",
    freeLicenseSub: "Incluso gratuitamente con il tuo Pass VIP: attivalo su un altro dispositivo (Windows, Android TV, Smart TV, Mac…) o regalalo a un amico.",
    freeLicenseSubWithDevice: "Incluso gratuitamente con il tuo Pass VIP: licenza di 1 anno attivata sul tuo dispositivo + 1 codice voucher di 1 anno per un altro schermo (Windows, Android TV, Smart TV, Mac…).",
    freeLicenseTags: ["Windows · Android · Smart TV · Mac", "Regalabile a familiari/amici"],
    freeLicenseCompare: "€9.99",
    freeLicensePrice: "€0.00",
    pillGiftTag: "+ Voucher di 1 Anno gratuito",
    checkoutBonusStrip: "Incluso: Voucher di Licenza di 1 Anno gratuito · Pass VIP attivato lo stesso giorno (senza addebiti prima)",
  },
  nl: {
    contactRequired:
      "Voer minimaal een e-mailadres of een telefoonnummer in zodat ons team contact met je kan opnemen.",
    pillTitle: (n) => `Je winkelwagentje (${n} item${n > 1 ? "s" : ""})`,
    totalPrefix: "Totaal:",
    licensePlusBoutique: " · Licentie + Ondersteuning",
    checkoutShort: "Afrekenen →",
    drawerTitle: (n) => `Je winkelwagentje (${n})`,
    drawerSub: "Veilige eenmalige betaling",
    clearBtn: "Leegmaken",
    closeAria: "Winkelwagentje sluiten",
    emptyTitle: "Je winkelwagentje is leeg",
    emptySub: "Voeg een licentie of een ApazPlayer ondersteuningsplan toe.",
    oneDevice: "1 apparaat",
    decreaseQtyAria: "Hoeveelheid verlagen",
    increaseQtyAria: "Hoeveelheid verhogen",
    removeAria: "Verwijderen uit winkelwagentje",
    shippingTitle: "VIP Activatie & Instelling",
    shippingSub:
      "Zodra bevestigd, neemt ons team snel dezelfde dag contact met je op (meestal binnen enkele minuten tot een paar uur, 7/7) om alles soepel met je in te stellen.",
    liveBadge: "Team beschikbaar 7/7 · Activatie op dezelfde dag",
    perk1: "Snelle contact op dezelfde dag via Berichten, e-mail of WhatsApp",
    perk2: "Direct op afstand geactiveerd op je apparaat — geen configuratie vereist",
    perk3: "100% veilige eenmalige betaling — geen automatische verlenging",
    perk4: "14 dagen geld-terug-garantie · Vraag op elk moment een terugbetaling aan vanuit je ledengebied",
    vipItemSub: "Op dezelfde dag op afstand geactiveerd (7/7 · geen instelling) · Genaamd per e-mail en bericht",
    optionalTag: "Optioneel",
    namePh: "Voornaam of bijnaam",
    emailPh: "E-mailadres",
    phonePh: "Telefoon / WhatsApp",
    contactHint: "Je gegevens blijven strikt vertrouwelijk.",
    totalDue: "Totaal verschuldigd",
    stripeBusy: "Veilige doorverwijzing…",
    stripePay: "Veilig betalen (Kaart · Apple Pay · PayPal)",
    paypalPay: "Betalen met PayPal",
    footerMixed: "Directe licentieactivatie + VIP onboarding op dezelfde dag",
    footerBoutique: "SSL veilige checkout · Onboarding op dezelfde dag, 7/7",
    footerLicense: "Directe activatie · Eenmalige betaling, geen abonnement",
    freeLicenseBadge: "GRATIS CADEAU",
    freeLicenseTitle: "Voucher Code · ApazPlayer 1-Jaar Licentie",
    freeLicenseSub: "Gratis inbegrepen bij je VIP-pas: activeer het op elk extra apparaat (Windows, Android TV, Smart TV, Mac…) of geef het cadeau aan een vriend.",
    freeLicenseSubWithDevice: "Gratis inbegrepen bij je VIP-pas: 1-jaar licentie geactiveerd op je apparaat + 1 extra 1-jaar voucher code voor een ander scherm (Windows, Android TV, Smart TV, Mac…).",
    freeLicenseTags: ["Windows · Android · Smart TV · Mac", "Cadeaubaar aan familie/vrienden"],
    freeLicenseCompare: "€9.99",
    freeLicensePrice: "€0.00",
    pillGiftTag: "+ Gratis 1-Jaar Voucher",
    checkoutBonusStrip: "Inbegrepen: Gratis 1-Jaar Licentie Voucher · VIP-pas dezelfde dag geactiveerd (geen kosten vooraf)",
  },
  pl: {
    contactRequired:
      "Podaj co najmniej adres e-mail lub numer telefonu, aby nasz zespół mógł się z Tobą skontaktować.",
    pillTitle: (n) => `Twój koszyk (${n})`,
    totalPrefix: "Suma:",
    licensePlusBoutique: " · Licencja + Wsparcie",
    checkoutShort: "Zapłać →",
    drawerTitle: (n) => `Twój koszyk (${n})`,
    drawerSub: "Bezpieczna jednorazowa płatność",
    clearBtn: "Wyczyść",
    closeAria: "Zamknij koszyk",
    emptyTitle: "Twój koszyk jest pusty",
    emptySub: "Dodaj licencję lub plan wsparcia ApazPlayer.",
    oneDevice: "1 urządzenie",
    decreaseQtyAria: "Zmniejsz ilość",
    increaseQtyAria: "Zwiększ ilość",
    removeAria: "Usuń z koszyka",
    shippingTitle: "Aktywacja i konfiguracja VIP",
    shippingSub:
      "Po potwierdzeniu nasz zespół skontaktuje się z Tobą tego samego dnia (7/7), aby wszystko sprawnie skonfigurować.",
    liveBadge: "Zespół dostępny 7/7 · Aktywacja tego samego dnia",
    perk1: "Szybki kontakt tego samego dnia przez Wiadomości, e-mail lub WhatsApp",
    perk2: "Zdalna aktywacja na Twoim urządzeniu — bez konfiguracji",
    perk3: "100% bezpieczna płatność jednorazowa — bez automatycznego odnawiania",
    perk4: "14-dniowa gwarancja zwrotu pieniędzy",
    vipItemSub: "Zdalna aktywacja tego samego dnia (7/7) · Potwierdzenie e-mailem i wiadomością",
    optionalTag: "Opcjonalnie",
    namePh: "Imię lub pseudonim",
    emailPh: "Adres e-mail",
    phonePh: "Telefon / WhatsApp",
    contactHint: "Twoje dane są ściśle poufne.",
    totalDue: "Do zapłaty",
    stripeBusy: "Bezpieczne przekierowanie…",
    stripePay: "Zapłać bezpiecznie (Karta · Apple Pay · PayPal)",
    paypalPay: "Zapłać przez PayPal",
    footerMixed: "Natychmiastowa aktywacja licencji + wdrożenie VIP tego samego dnia",
    footerBoutique: "Bezpieczna płatność SSL · Wdrożenie tego samego dnia, 7/7",
    footerLicense: "Natychmiastowa aktywacja · Płatność jednorazowa, bez subskrypcji",
    freeLicenseBadge: "DARMOWY PREZENT",
    freeLicenseTitle: "Kod voucher · Roczna licencja ApazPlayer",
    freeLicenseSub: "W zestawie z VIP Pass: aktywuj na dodatkowym urządzeniu (Windows, Android TV, Smart TV, Mac…) lub podaruj bliskiej osobie.",
    freeLicenseSubWithDevice: "W zestawie z VIP Pass: licencja 1 rok na Twoim urządzeniu + dodatkowy kod voucher na 2. ekran.",
    freeLicenseTags: ["Windows · Android · Smart TV · Mac", "Możesz podarować rodzinie/znajomym"],
    freeLicenseCompare: "9,99 €",
    freeLicensePrice: "0,00 €",
    pillGiftTag: "+ Darmowy voucher 1 rok",
    checkoutBonusStrip: "W zestawie: darmowy voucher na licencję 1 rok · VIP Pass aktywowany tego samego dnia",
  },
  tr: {
    contactRequired:
      "Ekibimizin sizinle iletişime geçebilmesi için lütfen en az bir e-posta veya telefon numarası girin.",
    pillTitle: (n) => `Sepetiniz (${n})`,
    totalPrefix: "Toplam:",
    licensePlusBoutique: " · Lisans + Destek",
    checkoutShort: "Öde →",
    drawerTitle: (n) => `Sepetiniz (${n})`,
    drawerSub: "Güvenli tek seferlik ödeme",
    clearBtn: "Temizle",
    closeAria: "Sepeti kapat",
    emptyTitle: "Sepetiniz boş",
    emptySub: "Bir lisans veya ApazPlayer destek planı ekleyin.",
    oneDevice: "1 cihaz",
    decreaseQtyAria: "Adedi azalt",
    increaseQtyAria: "Adedi artır",
    removeAria: "Sepetten kaldır",
    shippingTitle: "VIP Aktivasyon ve Kurulum",
    shippingSub:
      "Onaylandıktan sonra ekibimiz her şeyi sorunsuz kurmak için aynı gün (7/7) sizinle iletişime geçecektir.",
    liveBadge: "Ekip 7/7 müsait · Aynı gün aktivasyon",
    perk1: "Mesajlar, e-posta veya WhatsApp üzerinden aynı gün hızlı iletişim",
    perk2: "Cihazınızda uzaktan aktivasyon — kurulum gerekmez",
    perk3: "%100 güvenli tek seferlik ödeme — otomatik yenileme yok",
    perk4: "14 gün para iade garantisi",
    vipItemSub: "Aynı gün uzaktan aktivasyon (7/7) · E-posta ve mesajla bildirim",
    optionalTag: "İsteğe bağlı",
    namePh: "Ad veya takma ad",
    emailPh: "E-posta adresi",
    phonePh: "Telefon / WhatsApp",
    contactHint: "Bilgileriniz kesinlikle gizli tutulur.",
    totalDue: "Ödenecek toplam",
    stripeBusy: "Güvenli yönlendirme…",
    stripePay: "Güvenle öde (Kart · Apple Pay · PayPal)",
    paypalPay: "PayPal ile öde",
    footerMixed: "Anında lisans aktivasyonu + aynı gün VIP kurulum",
    footerBoutique: "SSL güvenli ödeme · Aynı gün kurulum, 7/7",
    footerLicense: "Anında aktivasyon · Tek seferlik ödeme, abonelik yok",
    freeLicenseBadge: "ÜCRETSİZ HEDİYE",
    freeLicenseTitle: "Kupon kodu · 1 Yıllık ApazPlayer Lisansı",
    freeLicenseSub: "VIP Pass ile ücretsiz: ek bir cihazda (Windows, Android TV, Smart TV, Mac…) etkinleştirin veya hediye edin.",
    freeLicenseSubWithDevice: "VIP Pass ile ücretsiz: cihazınızda 1 yıllık lisans + 2. ekran için ek 1 yıllık kupon kodu.",
    freeLicenseTags: ["Windows · Android · Smart TV · Mac", "Aile/arkadaşlara hediye edilebilir"],
    freeLicenseCompare: "9,99 €",
    freeLicensePrice: "0,00 €",
    pillGiftTag: "+ Ücretsiz 1 Yıllık Kupon",
    checkoutBonusStrip: "Dahil: Ücretsiz 1 Yıllık Lisans Kuponu · VIP Pass aynı gün aktif",
  },
};

function formatCartPrice(cents: number, currency = "EUR", lang: PanelLang = "fr"): string {
  const val =
    lang === "en" || lang === "ja" || lang === "zh"
      ? (cents / 100).toFixed(2)
      : (cents / 100).toFixed(2).replace(".", ",");
  return `${val} ${currency.toUpperCase() === "EUR" ? "€" : currency}`;
}

export function PortalCartDrawer({
  lang: langProp,
  items,
  open,
  onOpenChange,
  onUpdateQty,
  onRemove,
  onUpgradeTo12m,
  onClear,
  onCheckout,
  busy,
  error,
  stripeEnabled = true,
  paypalEnabled = false,
  initialContact,
  eligibleForFree1yLicense = false,
  licenseCreditCents = 0,
  countryCode = null,
  hidePill = false,
}: {
  lang?: PanelLang;
  items: CartEntry[];
  open: boolean;
  onOpenChange: (next: boolean) => void;
  onUpdateQty: (code: PortalPlanCode, delta: number) => void;
  onRemove: (code: PortalPlanCode) => void;
  onUpgradeTo12m?: (fromCode: PortalPlanCode) => void;
  onClear: () => void;
  onCheckout: (provider: "stripe" | "paypal", contact: CartContact) => Promise<void>;
  busy: boolean;
  error: string | null;
  stripeEnabled?: boolean;
  paypalEnabled?: boolean;
  initialContact?: Partial<CartContact>;
  eligibleForFree1yLicense?: boolean;
  licenseCreditCents?: number;
  countryCode?: string | null;
  hidePill?: boolean;
}) {
  const { lang: ctxLang } = usePanelI18n();
  const activeLang: PanelLang = langProp || ctxLang || "fr";
  const t = CART_COPY[activeLang] || CART_COPY.fr;

  const [name, setName] = useState(initialContact?.name || "");
  const [email, setEmail] = useState(initialContact?.email || "");
  const [phone, setPhone] = useState(initialContact?.phone || "");
  const [localErr, setLocalErr] = useState<string | null>(null);
  const [presenceStatus, setPresenceStatus] = useState<EffectiveHumanSupportStatus | null>(null);

  // Sync member profile contact once /api/vip/me resolves
  useEffect(() => {
    if (initialContact?.name && !name) setName(initialContact.name);
    if (initialContact?.email && !email) setEmail(initialContact.email);
    if (initialContact?.phone && !phone) setPhone(initialContact.phone);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialContact?.name, initialContact?.email, initialContact?.phone]);

  const hasBoutique = items.some((i) => !i.isLicense);

  // Fetch live team presence when the drawer opens with a VIP Pass
  useEffect(() => {
    if (!open || !hasBoutique) return;
    let cancelled = false;
    fetch("/api/support/status", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((cfg: Partial<SupportPresenceConfig> | null) => {
        if (cancelled || !cfg) return;
        const locale = PRESENCE_LOCALE_BY_LANG[activeLang] || "fr-FR";
        setPresenceStatus(resolveEffectiveSupportStatus(cfg, new Date(), getUserTimeZone(), locale));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [open, hasBoutique, activeLang]);

  const presenceCopy = CART_PRESENCE_COPY[activeLang] || CART_PRESENCE_COPY.fr;
  const isTeamAway =
    presenceStatus?.effectiveState === "offline" ||
    presenceStatus?.effectiveState === "returning_soon";
  const awayCustomNote =
    isTeamAway && presenceStatus?.customMessage
      ? presenceStatus.customMessageTranslations?.[activeLang] ||
        presenceStatus.customMessageTranslations?.en ||
        presenceStatus.customMessage
      : null;

  const totalCount = items.reduce((acc, item) => acc + item.quantity, 0);
  const rawTotalCents = items.reduce((acc, item) => acc + item.unitCents * item.quantity, 0);
  const creditCalc = computeLicenseCreditDiscount(items, licenseCreditCents);
  const appliedCreditCents = creditCalc.discountCents;
  const totalCents = Math.max(0, rawTotalCents - appliedCreditCents);
  const currency = items[0]?.currency || "EUR";
  const localCurrency = currency.toUpperCase() === "EUR" ? resolveLocalCurrency(countryCode) : null;
  const localApprox = (cents: number, itemCurrency = currency) =>
    itemCurrency.toUpperCase() === "EUR"
      ? formatLocalApproxPrice(cents, countryCode, activeLang)
      : null;
  const hasLicense = items.some((i) => i.isLicense);
  const has12mPass = items.some((i) => i.code === "b2c_pro_20");
  const has6mPass = !has12mPass && items.some((i) => i.code === "b2c_home_10");
  const voucherGift = (() => {
    const count = has12mPass ? 3 : has6mPass ? 2 : 1;
    const isLifetime = has12mPass;
    const compareCents = has12mPass ? 2997 : has6mPass ? 1198 : 599;
    const compareStr = formatCartPrice(compareCents, currency, activeLang);
    const labelMap: Record<PanelLang, { title: string; pill: string; strip: string }> = {
      fr: {
        title: isLifetime
          ? `${count} Codes Vouchers · Licence ApazPlayer À Vie`
          : `${count} Code${count > 1 ? "s" : ""} Voucher${count > 1 ? "s" : ""} · Licence ApazPlayer 1 An`,
        pill: isLifetime ? `+ ${count} Vouchers À Vie offerts` : `+ ${count} Voucher${count > 1 ? "s" : ""} 1 An offert${count > 1 ? "s" : ""}`,
        strip: isLifetime
          ? `Inclus : ${count} vouchers À Vie (${compareStr}) · Garantie 14j`
          : `Inclus : ${count} voucher${count > 1 ? "s" : ""} 1 An (${compareStr}) · Garantie 14j`,
      },
      en: {
        title: isLifetime
          ? `${count} Voucher Codes · ApazPlayer Lifetime License`
          : `${count} Voucher Code${count > 1 ? "s" : ""} · ApazPlayer 1-Year License`,
        pill: isLifetime ? `+ ${count} Free Lifetime Vouchers` : `+ ${count} Free 1-Year Voucher${count > 1 ? "s" : ""}`,
        strip: isLifetime
          ? `Included: ${count} free Lifetime License vouchers (${compareStr} value) · 14-day guarantee`
          : `Included: ${count} free 1-Year License voucher${count > 1 ? "s" : ""} (${compareStr} value) · 14-day guarantee`,
      },
      es: {
        title: isLifetime
          ? `${count} Vouchers · Licencia ApazPlayer de por vida`
          : `${count} Voucher${count > 1 ? "s" : ""} · Licencia ApazPlayer 1 Año`,
        pill: isLifetime ? `+ ${count} Vouchers de por vida` : `+ ${count} Voucher${count > 1 ? "s" : ""} 1 Año`,
        strip: isLifetime
          ? `Incluido: ${count} vouchers Licencia de por vida gratis (valor ${compareStr}) · Garantía 14d`
          : `Incluido: ${count} voucher${count > 1 ? "s" : ""} Licencia 1 Año gratis (valor ${compareStr}) · Garantía 14d`,
      },
      pt: {
        title: isLifetime
          ? `${count} Vouchers · Licença ApazPlayer Vitalícia`
          : `${count} Voucher${count > 1 ? "s" : ""} · Licença ApazPlayer 1 Ano`,
        pill: isLifetime ? `+ ${count} Vouchers Vitalícios` : `+ ${count} Voucher${count > 1 ? "s" : ""} 1 Ano`,
        strip: isLifetime
          ? `Incluso: ${count} vouchers Licença Vitalícia grátis (valor ${compareStr}) · Garantia 14d`
          : `Incluso: ${count} voucher${count > 1 ? "s" : ""} Licença 1 Ano grátis (valor ${compareStr}) · Garantia 14d`,
      },
      ar: {
        title: isLifetime
          ? `${count} أكواد · ترخيص ApazPlayer مدى الحياة`
          : `${count} كود · ترخيص ApazPlayer سنة`,
        pill: isLifetime ? `+ ${count} تراخيص مدى الحياة` : `+ ${count} تراخيص سنة`,
        strip: isLifetime
          ? `مشمول: ${count} تراخيص مدى الحياة مجاناً (بقيمة ${compareStr}) · ضمان 14 يوماً`
          : `مشمول: ${count} تراخيص سنة مجاناً (بقيمة ${compareStr}) · ضمان 14 يوماً`,
      },
      ja: {
        title: isLifetime
          ? `${count}件バウチャー · 永久ライセンス`
          : `${count}件バウチャー · 1年ライセンス`,
        pill: isLifetime ? `+ 永久ライセンス${count}本無料` : `+ 1年ライセンス${count}本無料`,
        strip: isLifetime
          ? `特典：永久ライセンス${count}本無料 (${compareStr}相当) · 14日間保証`
          : `特典：1年ライセンス${count}本無料 (${compareStr}相当) · 14日間保証`,
      },
      zh: {
        title: isLifetime
          ? `${count} 个兑换码 · 终身授权`
          : `${count} 个兑换码 · 1年期授权`,
        pill: isLifetime ? `+ 赠送 ${count} 个终身授权` : `+ 赠送 ${count} 个1年授权`,
        strip: isLifetime
          ? `已含：${count} 个免费终身授权（价值 ${compareStr}）· 14天保障`
          : `已含：${count} 个免费1年期授权（价值 ${compareStr}）· 14天保障`,
      },
      ru: {
        title: isLifetime
          ? `${count} ваучера · Лицензия навсегда`
          : `${count} ваучер(а) · Лицензия 1 год`,
        pill: isLifetime ? `+ ${count} лицензии навсегда` : `+ ${count} лиценз. 1 год`,
        strip: isLifetime
          ? `Включено: ${count} бесплатных лицензий навсегда (ценность ${compareStr}) · Гарантия 14 дней`
          : `Включено: ${count} бесплатных лицензий на 1 год (ценность ${compareStr}) · Гарантия 14 дней`,
      },
      de: {
        title: isLifetime
          ? `${count} Gutscheincodes · Lifetime-Lizenz`
          : `${count} Gutscheincode${count > 1 ? "s" : ""} · 1-Jahres-Lizenz`,
        pill: isLifetime ? `+ ${count} Lifetime-Lizenzen` : `+ ${count} Jahreslizenz${count > 1 ? "en" : ""}`,
        strip: isLifetime
          ? `Inklusive: ${count} kostenlose Lifetime-Lizenzen (Wert ${compareStr}) · 14 Tage Garantie`
          : `Inklusive: ${count} kostenlose 1-Jahres-Lizenz${count > 1 ? "en" : ""} (Wert ${compareStr}) · 14 Tage Garantie`,
      },
      it: {
        title: isLifetime
          ? `${count} Voucher · Licenza ApazPlayer A vita`
          : `${count} Voucher · Licenza ApazPlayer 1 Anno`,
        pill: isLifetime ? `+ ${count} Voucher A vita` : `+ ${count} Voucher 1 Anno`,
        strip: isLifetime
          ? `Incluso: ${count} voucher Licenza A vita gratis (valore ${compareStr}) · Garanzia 14g`
          : `Incluso: ${count} voucher Licenza 1 Anno gratis (valore ${compareStr}) · Garanzia 14g`,
      },
      nl: {
        title: isLifetime
          ? `${count} Vouchers · Lifetime ApazPlayer-licentie`
          : `${count} Voucher${count > 1 ? "s" : ""} · 1-Jaar ApazPlayer-licentie`,
        pill: isLifetime ? `+ ${count} Lifetime-vouchers` : `+ ${count} 1-Jaar voucher${count > 1 ? "s" : ""}`,
        strip: isLifetime
          ? `Inbegrepen: ${count} gratis Lifetime-licenties (waarde ${compareStr}) · 14 dagen garantie`
          : `Inbegrepen: ${count} gratis 1-Jaar licentie${count > 1 ? "s" : ""} (waarde ${compareStr}) · 14 dagen garantie`,
      },
      pl: {
        title: isLifetime
          ? `${count} vouchery · Dożywotnia licencja ApazPlayer`
          : `${count} voucher(y) · Licencja 1 rok ApazPlayer`,
        pill: isLifetime ? `+ ${count} vouchery Lifetime` : `+ ${count} voucher(y) 1 rok`,
        strip: isLifetime
          ? `W zestawie: ${count} darmowe licencje Lifetime (wartość ${compareStr}) · 14 dni gwarancji`
          : `W zestawie: ${count} darmowa licencja 1 rok (wartość ${compareStr}) · 14 dni gwarancji`,
      },
      tr: {
        title: isLifetime
          ? `${count} kupon · Ömür Boyu ApazPlayer Lisansı`
          : `${count} kupon · 1 Yıllık ApazPlayer Lisansı`,
        pill: isLifetime ? `+ ${count} Ömür Boyu kupon` : `+ ${count} 1 Yıllık kupon`,
        strip: isLifetime
          ? `Dahil: ${count} ücretsiz Ömür Boyu lisans (${compareStr} değerinde) · 14 gün garanti`
          : `Dahil: ${count} ücretsiz 1 Yıllık lisans (${compareStr} değerinde) · 14 gün garanti`,
      },
    };
    const localized = labelMap[activeLang] || labelMap.fr;
    return { ...localized, compareStr };
  })();

  async function handlePay(provider: "stripe" | "paypal") {
    setLocalErr(null);
    await onCheckout(provider, {
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
    });
  }

  if (items.length === 0 && !open) return null;

  return (
    <>
      {/* Floating bottom cart pill when drawer is closed */}
      {items.length > 0 && !open && !hidePill && (
        <div className="fixed inset-x-0 bottom-4 z-[49] mx-auto flex max-w-xl justify-center px-4">
          <button
            type="button"
            onClick={() => onOpenChange(true)}
            className="group flex w-full items-center justify-between gap-3 rounded-2xl border border-[#7dede5]/45 bg-[#061126]/95 px-4 py-3 text-left shadow-[0_20px_50px_-15px_rgba(64,186,255,0.55)] backdrop-blur-xl transition hover:border-[#7dede5] hover:bg-[#081733]"
          >
            <div className="flex items-center gap-3">
              <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#7dede5]/25 to-[#4870f4]/30 text-[#7dede5] ring-1 ring-[#7dede5]/40">
                <ShoppingBag className="h-5 w-5" />
                <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#7dede5] px-1 text-[10.5px] font-extrabold text-[#03101f]">
                  {totalCount}
                </span>
              </div>
              <div>
                <div className="text-xs font-extrabold text-white sm:text-sm">
                  {t.pillTitle(totalCount)}
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#9fb8d4]">
                  <span>
                    {t.totalPrefix}{" "}
                    <span className="font-extrabold text-[#7dede5]">
                      {formatCartPrice(totalCents, currency, activeLang)}
                    </span>
                    {localApprox(totalCents) && (
                      <span className="ml-1 font-semibold text-amber-200/90">
                        ({localApprox(totalCents)})
                      </span>
                    )}
                    {hasLicense && hasBoutique ? t.licensePlusBoutique : ""}
                  </span>
                  {hasBoutique && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-400/15 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                      <Gift className="h-2.5 w-2.5 shrink-0" />
                      {voucherGift.pill}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <span className="btn-apaz shrink-0 rounded-xl px-3.5 py-2 text-xs font-extrabold">
              {t.checkoutShort}
            </span>
          </button>
        </div>
      )}

      {/* Slide-over drawer */}
      {open && (
        <div className="fixed inset-x-0 top-0 z-50 flex h-[100dvh] max-h-[100dvh] justify-end overflow-hidden bg-black/70 backdrop-blur-sm">
          <div
            className="fixed inset-0"
            onClick={() => {
              if (!busy) onOpenChange(false);
            }}
          />
          <aside
            className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-pink-400/20 bg-[#070614] shadow-[-20px_0_60px_-20px_rgba(236,72,153,0.22)]"
            style={{
              backgroundImage:
                "radial-gradient(ellipse 75% 45% at 100% 0%, rgba(236,72,153,0.14), transparent 65%), radial-gradient(ellipse 65% 45% at 0% 100%, rgba(125,237,229,0.10), transparent 65%)",
            }}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-gradient-to-br from-[#7dede5]/20 to-pink-500/20 text-[#7dede5]">
                  <ShoppingBag className="h-4 w-4" />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-white">
                    {t.drawerTitle(totalCount)}
                  </h2>
                  <p className="text-[11px] text-[#8e9bb5]">
                    {t.drawerSub}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {items.length > 0 && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={onClear}
                    className="rounded-lg px-2 py-1 text-[11px] font-semibold text-[#8e9bb5] transition hover:bg-white/8 hover:text-white"
                  >
                    {t.clearBtn}
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onOpenChange(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/12 bg-white/5 text-[#c5d9e8] transition hover:bg-white/12 hover:text-white"
                  aria-label={t.closeAria}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
              {items.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <ShoppingBag className="h-10 w-10 text-[#4870f4]/50" />
                  <p className="mt-3 text-sm font-bold text-white">{t.emptyTitle}</p>
                  <p className="mt-1 text-xs text-[#8e9bb5]">
                    {t.emptySub}
                  </p>
                </div>
              ) : (
                <>
                  <div className="space-y-2.5">
                    {items.map((item) => {
                      const rawPack = getPortalMultiPack(item.code);
                      const locPack = rawPack ? getLocalizedPortalMultiPack(rawPack, activeLang) : null;
                      const EDITION_NAMES: Record<string, string> = {
                        b2c_vip_1m: activeLang === "fr" ? "Édition Essential" : "Essential Edition",
                        b2c_family_5: activeLang === "fr" ? "Édition Silver" : "Silver Edition",
                        b2c_home_10: activeLang === "fr" ? "Édition Gold" : "Gold Edition",
                        b2c_pro_20: activeLang === "fr" ? "Édition Prestige" : "Prestige Edition",
                      };
                      const displayLabel = EDITION_NAMES[item.code] || (locPack ? locPack.shortLabel : item.label);
                      const displaySubtitle = locPack
                        ? EDITION_NAMES[item.code]
                          ? `${locPack.shortLabel} · ${locPack.productTag}`
                          : locPack.productTag
                        : item.subtitle;
                      const displayImage = locPack ? locPack.image : item.image;
                      return (
                      <div
                        key={item.code}
                        className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3"
                      >
                        <img
                          src={displayImage}
                          alt={displayLabel}
                          className="h-14 w-14 shrink-0 rounded-xl border border-white/10 bg-[#070d18] object-contain"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-xs font-bold text-white">
                            {displayLabel}
                          </div>
                          {displaySubtitle ? (
                            <div className="truncate text-[10.5px] text-[#8e9bb5]">
                              {displaySubtitle}
                            </div>
                          ) : null}
                          <div className="mt-1 flex items-center justify-between gap-2">
                            <div className="flex flex-wrap items-baseline gap-1.5">
                              <span className="text-xs font-extrabold text-[#7dede5]">
                                {formatCartPrice(item.unitCents * item.quantity, item.currency, activeLang)}
                              </span>
                              {localApprox(item.unitCents * item.quantity, item.currency) && (
                                <span className="text-[10.5px] font-medium text-amber-200/85">
                                  {localApprox(item.unitCents * item.quantity, item.currency)}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5">
                              {item.isLicense ? (
                                <span className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-[#9fb8d4]">
                                  {t.oneDevice}
                                </span>
                              ) : (
                                <div className="inline-flex items-center rounded-lg border border-white/12 bg-[#040a18]">
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => onUpdateQty(item.code, -1)}
                                    className="px-2 py-1 text-[#c5d9e8] hover:text-white"
                                    aria-label={t.decreaseQtyAria}
                                  >
                                    <Minus className="h-3 w-3" />
                                  </button>
                                  <span className="min-w-[20px] text-center text-[11px] font-bold text-white">
                                    {item.quantity}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => onUpdateQty(item.code, 1)}
                                    className="px-2 py-1 text-[#c5d9e8] hover:text-white"
                                    aria-label={t.increaseQtyAria}
                                  >
                                    <Plus className="h-3 w-3" />
                                  </button>
                                </div>
                              )}
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => onRemove(item.code)}
                                className="rounded-lg p-1 text-[#8e9bb5] transition hover:bg-rose-500/15 hover:text-rose-300"
                                aria-label={t.removeAria}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                      );
                    })}

                    {hasBoutique && (
                      <div className="relative overflow-hidden rounded-2xl border border-[#7dede5]/25 bg-gradient-to-br from-emerald-500/[0.12] via-[#7dede5]/[0.06] to-transparent p-3.5">
                        <div className="flex items-start gap-3">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-400/10 text-emerald-300">
                            <Gift className="h-5 w-5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <span className="text-xs font-extrabold text-white">
                                {voucherGift.title}
                              </span>
                              <span className="shrink-0 rounded-full border border-emerald-400/35 bg-emerald-400/15 px-2 py-0.5 text-[9.5px] font-extrabold tracking-wide text-emerald-200">
                                {t.freeLicenseBadge}
                              </span>
                            </div>
                            <div className="mt-1 flex items-center gap-2 text-[11px]">
                              <span className="font-medium text-[#8e9bb5] line-through">
                                {voucherGift.compareStr}
                              </span>
                              <span className="font-extrabold text-emerald-300">
                                {t.freeLicensePrice}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {hasBoutique &&
                    (isTeamAway && presenceStatus ? (
                      <div className="rounded-2xl border border-amber-300/25 bg-amber-400/[0.07] px-3.5 py-3">
                        <div className="flex items-start gap-2.5">
                          <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-amber-300 shadow-[0_0_8px_rgba(252,211,77,0.65)]" />
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-amber-100">
                                {presenceStatus.returnTimeLabel &&
                                presenceStatus.minutesUntilReturn !== null &&
                                presenceStatus.minutesUntilReturn > 0
                                  ? presenceCopy.awayTitleWithEta(
                                      presenceStatus.returnTimeLabel,
                                      formatCountdown(presenceStatus.minutesUntilReturn)
                                    )
                                  : presenceCopy.awayTitleNoEta}
                              </span>
                              <Clock className="h-3.5 w-3.5 shrink-0 text-amber-200/80" />
                            </div>
                            <p className="text-[11px] leading-snug text-amber-100/80">
                              {presenceCopy.awaySub}
                            </p>
                            {awayCustomNote && (
                              <p className="text-[10.5px] italic leading-snug text-amber-200/75">
                                « {awayCustomNote} »
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-400/20 bg-emerald-500/[0.06] px-3.5 py-3">
                        <div className="flex min-w-0 items-center gap-2 text-xs font-medium leading-snug text-emerald-100">
                          <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]" />
                          <span>{t.liveBadge}</span>
                        </div>
                        <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-300/80" />
                      </div>
                    ))}
                </>
              )}
            </div>

            {/* Footer */}
            {items.length > 0 && (
              <div className="shrink-0 space-y-3 border-t border-white/10 bg-[#060612]/95 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 backdrop-blur-xl">
                {(localErr || error) && (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200"
                  >
                    {localErr || error}
                  </div>
                )}

                {appliedCreditCents > 0 && (
                  <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/12 px-3 py-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-200">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                      {getLicenseCreditLabel(activeLang)}
                    </span>
                    <span className="shrink-0 font-extrabold text-emerald-300">
                      -{formatCartPrice(appliedCreditCents, currency, activeLang)}
                    </span>
                  </div>
                )}

                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-xs font-semibold text-[#9fb8d4]">{t.totalDue}</span>
                  <div className="flex flex-wrap items-baseline justify-end gap-2">
                    {appliedCreditCents > 0 && (
                      <span className="text-xs font-semibold text-[#8e9bb5] line-through">
                        {formatCartPrice(rawTotalCents, currency, activeLang)}
                      </span>
                    )}
                    {localApprox(totalCents) && (
                      <span className="rounded-full border border-amber-300/25 bg-amber-300/10 px-2 py-0.5 text-[11px] font-semibold text-amber-200">
                        {localApprox(totalCents)}
                      </span>
                    )}
                    <span className="text-2xl font-extrabold text-white">
                      {formatCartPrice(totalCents, currency, activeLang)}
                    </span>
                  </div>
                </div>

                {localCurrency && (
                  <p className="text-[10.5px] leading-snug text-[#9fb8d4]">
                    {(LOCAL_CURRENCY_CHECKOUT_NOTE[activeLang] || LOCAL_CURRENCY_CHECKOUT_NOTE.fr)(
                      localCurrency.currency
                    )}
                  </p>
                )}

                {stripeEnabled && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handlePay("stripe")}
                    className="btn-apaz flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-extrabold disabled:opacity-50"
                  >
                    {busy ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <CreditCard className="h-4 w-4" />
                    )}
                    {busy ? t.stripeBusy : t.stripePay}
                  </button>
                )}

                {paypalEnabled && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handlePay("paypal")}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#40baff]/35 bg-[#40baff]/10 py-2.5 text-sm font-semibold text-[#c8f4ff] transition hover:bg-[#40baff]/20 disabled:opacity-40"
                  >
                    {t.paypalPay}
                  </button>
                )}

                <p className="text-center text-[10.5px] text-[#8e9bb5]">
                  {hasLicense && hasBoutique
                    ? t.footerMixed
                    : hasBoutique
                      ? isTeamAway && presenceStatus
                        ? presenceStatus.returnTimeLabel &&
                          presenceStatus.minutesUntilReturn !== null &&
                          presenceStatus.minutesUntilReturn > 0
                          ? presenceCopy.awayFooterWithEta(presenceStatus.returnTimeLabel)
                          : presenceCopy.awayFooterNoEta
                        : t.footerBoutique
                      : t.footerLicense}
                </p>
              </div>
            )}
          </aside>
        </div>
      )}
    </>
  );
}

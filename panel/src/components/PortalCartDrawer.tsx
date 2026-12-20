"use client";

import { useState } from "react";
import {
  CreditCard,
  Loader2,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  getLocalizedPortalMultiPack,
  getPortalMultiPack,
  type PortalPlanCode,
} from "@/lib/portal-packs";
import type { PanelLang } from "@/lib/i18n";
import { usePanelI18n } from "@/components/PanelI18nProvider";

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
    namePh: string;
    emailPh: string;
    phonePh: string;
    totalDue: string;
    stripeBusy: string;
    stripePay: string;
    paypalPay: string;
    footerMixed: string;
    footerBoutique: string;
    footerLicense: string;
  }
> = {
  fr: {
    contactRequired:
      "Renseignez au moins un e-mail ou un numéro de téléphone afin que notre équipe puisse vous contacter.",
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
    shippingTitle: "Vos coordonnées pour votre assistance",
    shippingSub:
      "Dès le paiement validé, notre équipe vous recontacte directement pour mettre en place votre assistance personnalisée.",
    namePh: "Nom / Prénom",
    emailPh: "Adresse e-mail",
    phonePh: "Téléphone / WhatsApp",
    totalDue: "Total à régler",
    stripeBusy: "Redirection Stripe…",
    stripePay: "Payer (Carte · PayPal · Apple Pay)",
    paypalPay: "Payer avec PayPal",
    footerMixed: "Activation immédiate de votre licence + prise en charge de votre assistance",
    footerBoutique: "Notre équipe vous recontacte rapidement après validation",
    footerLicense: "Activation instantanée · Paiement unique sans abonnement",
  },
  en: {
    contactRequired:
      "Please enter at least an email address or a phone number so our team can reach out to you.",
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
    shippingTitle: "Your contact details for assistance",
    shippingSub:
      "Once payment is confirmed, our team will contact you directly to set up your personalized assistance.",
    namePh: "Full name",
    emailPh: "Email address",
    phonePh: "Phone / WhatsApp",
    totalDue: "Total due",
    stripeBusy: "Redirecting to Stripe…",
    stripePay: "Pay (Card · PayPal · Apple Pay)",
    paypalPay: "Pay with PayPal",
    footerMixed: "Instant license activation + personalized assistance follow-up",
    footerBoutique: "Our team will contact you shortly after payment",
    footerLicense: "Instant activation · One-time payment, no subscription",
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
    shippingTitle: "Tus datos de contacto para la asistencia",
    shippingSub:
      "Tras validar el pago, nuestro equipo te contactará directamente para iniciar tu asistencia personalizada.",
    namePh: "Nombre completo",
    emailPh: "Correo electrónico",
    phonePh: "Teléfono / WhatsApp",
    totalDue: "Total a pagar",
    stripeBusy: "Redirigiendo a Stripe…",
    stripePay: "Pagar (Tarjeta · PayPal · Apple Pay)",
    paypalPay: "Pagar con PayPal",
    footerMixed: "Activación inmediata de tu licencia + seguimiento de tu asistencia",
    footerBoutique: "Nuestro equipo te contactará rápidamente tras el pago",
    footerLicense: "Activación instantánea · Pago único sin suscripción",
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
    shippingTitle: "Seus dados de contato para a assistência",
    shippingSub:
      "Assim que o pagamento for validado, nossa equipe entrará em contato diretamente para iniciar sua assistência personalizada.",
    namePh: "Nome completo",
    emailPh: "Endereço de e-mail",
    phonePh: "Telefone / WhatsApp",
    totalDue: "Total a pagar",
    stripeBusy: "Redirecionando para o Stripe…",
    stripePay: "Pagar (Cartão · PayPal · Apple Pay)",
    paypalPay: "Pagar com PayPal",
    footerMixed: "Ativação imediata da licença + acompanhamento da assistência",
    footerBoutique: "Nossa equipe entrará em contato rapidamente após o pagamento",
    footerLicense: "Ativação instantânea · Pagamento único sem assinatura",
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
    shippingTitle: "بيانات التواصل لخدمة المساعدة",
    shippingSub:
      "فور تأكيد الدفع، سيتواصل معك فريقنا مباشرة لبدء خدمتك والمساعدة المخصصة لك.",
    namePh: "الاسم الكامل",
    emailPh: "البريد الإلكتروني",
    phonePh: "الهاتف / واتساب",
    totalDue: "المبلغ الإجمالي",
    stripeBusy: "جاري التحويل إلى Stripe…",
    stripePay: "الدفع (بطاقة · PayPal · Apple Pay)",
    paypalPay: "الدفع عبر PayPal",
    footerMixed: "تفعيل فوري لترخيصك + متابعة مباشرة لخدمة المساعدة",
    footerBoutique: "سيتواصل معك فريقنا بسرعة بعد تأكيد الدفع",
    footerLicense: "تفعيل فوري · دفعة واحدة بدون اشتراك",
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
    shippingTitle: "サポート用の連絡先",
    shippingSub:
      "お支払い確認後、専任サポート開始のためチームより直接ご連絡いたします。",
    namePh: "お名前",
    emailPh: "メールアドレス",
    phonePh: "電話番号 / WhatsApp",
    totalDue: "お支払い合計",
    stripeBusy: "Stripeへ移動中…",
    stripePay: "お支払い (カード · PayPal · Apple Pay)",
    paypalPay: "PayPalで支払う",
    footerMixed: "ライセンス即時有効化 + 専任サポートをご案内",
    footerBoutique: "お支払い確認後、チームより速やかにご連絡いたします",
    footerLicense: "即時有効化 · サブスクなしの買い切り決済",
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
    shippingTitle: "您的协助服务联系方式",
    shippingSub:
      "付款确认后，我们的团队将直接联系您，为您安排专属技术协助。",
    namePh: "姓名",
    emailPh: "电子邮箱",
    phonePh: "电话 / WhatsApp",
    totalDue: "应付总额",
    stripeBusy: "正在跳转至 Stripe…",
    stripePay: "立即支付（银行卡 · PayPal · Apple Pay）",
    paypalPay: "使用 PayPal 支付",
    footerMixed: "许可证即时激活 + 专属技术协助跟进",
    footerBoutique: "确认付款后，我们的团队将尽快与您联系",
    footerLicense: "即时激活 · 一次性买断，无订阅",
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
    shippingTitle: "Контактные данные для поддержки",
    shippingSub:
      "После подтверждения оплаты наша команда свяжется с вами напрямую для настройки персональной поддержки.",
    namePh: "Имя и фамилия",
    emailPh: "Адрес эл. почты",
    phonePh: "Телефон / WhatsApp",
    totalDue: "Итого к оплате",
    stripeBusy: "Переход к Stripe…",
    stripePay: "Оплатить (Карта · PayPal · Apple Pay)",
    paypalPay: "Оплатить через PayPal",
    footerMixed: "Мгновенная активация лицензии + сопровождение поддержки",
    footerBoutique: "Наша команда свяжется с вами вскоре после оплаты",
    footerLicense: "Мгновенная активация · Разовый платёж без подписки",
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
  onClear,
  onCheckout,
  busy,
  error,
  stripeEnabled = true,
  paypalEnabled = false,
  initialContact,
}: {
  lang?: PanelLang;
  items: CartEntry[];
  open: boolean;
  onOpenChange: (next: boolean) => void;
  onUpdateQty: (code: PortalPlanCode, delta: number) => void;
  onRemove: (code: PortalPlanCode) => void;
  onClear: () => void;
  onCheckout: (provider: "stripe" | "paypal", contact: CartContact) => Promise<void>;
  busy: boolean;
  error: string | null;
  stripeEnabled?: boolean;
  paypalEnabled?: boolean;
  initialContact?: Partial<CartContact>;
}) {
  const { lang: ctxLang } = usePanelI18n();
  const activeLang: PanelLang = langProp || ctxLang || "fr";
  const t = CART_COPY[activeLang] || CART_COPY.fr;

  const [name, setName] = useState(initialContact?.name || "");
  const [email, setEmail] = useState(initialContact?.email || "");
  const [phone, setPhone] = useState(initialContact?.phone || "");
  const [localErr, setLocalErr] = useState<string | null>(null);

  const totalCount = items.reduce((acc, item) => acc + item.quantity, 0);
  const totalCents = items.reduce((acc, item) => acc + item.unitCents * item.quantity, 0);
  const currency = items[0]?.currency || "EUR";
  const hasBoutique = items.some((i) => !i.isLicense);
  const hasLicense = items.some((i) => i.isLicense);

  async function handlePay(provider: "stripe" | "paypal") {
    setLocalErr(null);
    if (hasBoutique && !email.trim() && !phone.trim()) {
      setLocalErr(t.contactRequired);
      return;
    }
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
      {items.length > 0 && !open && (
        <div className="fixed inset-x-0 bottom-4 z-40 mx-auto flex max-w-xl justify-center px-4">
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
                <div className="text-[11px] text-[#9fb8d4]">
                  {t.totalPrefix}{" "}
                  <span className="font-extrabold text-[#7dede5]">
                    {formatCartPrice(totalCents, currency, activeLang)}
                  </span>
                  {hasLicense && hasBoutique ? t.licensePlusBoutique : ""}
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
        <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm">
          <div
            className="fixed inset-0"
            onClick={() => {
              if (!busy) onOpenChange(false);
            }}
          />
          <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-white/15 bg-[#060f21] shadow-2xl">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#7dede5]/15 text-[#7dede5]">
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
                      const displayLabel = locPack ? locPack.shortLabel : item.label;
                      const displaySubtitle = locPack ? locPack.productTag : item.subtitle;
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
                          {displaySubtitle && (
                            <div className="truncate text-[10.5px] text-[#8e9bb5]">
                              {displaySubtitle}
                            </div>
                          )}
                          <div className="mt-1 flex items-center justify-between gap-2">
                            <span className="text-xs font-extrabold text-[#7dede5]">
                              {formatCartPrice(item.unitCents * item.quantity, item.currency, activeLang)}
                            </span>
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
                  </div>

                  {hasBoutique && (
                    <div className="rounded-2xl border border-[#7dede5]/25 bg-[#40baff]/[0.06] p-4">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold text-white">
                        <Sparkles className="h-3.5 w-3.5 text-[#7dede5]" />
                        {t.shippingTitle}
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#9fb8d4]">
                        {t.shippingSub}
                      </p>
                      <div className="mt-3 space-y-2.5">
                        <input
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder={t.namePh}
                          className="input-apaz w-full rounded-xl px-3 py-2 text-xs"
                        />
                        <input
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder={t.emailPh}
                          className="input-apaz w-full rounded-xl px-3 py-2 text-xs"
                        />
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder={t.phonePh}
                          className="input-apaz w-full rounded-xl px-3 py-2 text-xs"
                        />
                      </div>
                    </div>
                  )}

                  {(localErr || error) && (
                    <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                      {localErr || error}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Footer */}
            {items.length > 0 && (
              <div className="border-t border-white/10 bg-[#050c1b] px-5 py-4 space-y-3">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-semibold text-[#9fb8d4]">{t.totalDue}</span>
                  <span className="text-2xl font-extrabold text-white">
                    {formatCartPrice(totalCents, currency, activeLang)}
                  </span>
                </div>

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
                      ? t.footerBoutique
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

import type { PanelLang } from "./i18n.ts";
import { resolveCatalogueFollowupLang } from "./catalogue-followup-rules.ts";

export { resolveCatalogueFollowupLang };

export type ExpiredCheckoutSegment = "license" | "vip_pass";

export function resolveExpiredCheckoutSegment(
  metadata?: Record<string, unknown> | null
): ExpiredCheckoutSegment {
  if (!metadata || typeof metadata !== "object") return "license";
  if (metadata.order_voucher || metadata.pack_label) return "vip_pass";
  return "license";
}

export function resolveExpiredCheckoutItemLabel(params: {
  kind?: string | null;
  metadata?: Record<string, unknown> | null;
  lang: PanelLang;
}): string {
  const meta = (params.metadata && typeof params.metadata === "object"
    ? params.metadata
    : {}) as Record<string, unknown>;
  const packLabel = String(meta.pack_label || "").trim();
  if (packLabel) return packLabel;

  const isLifetime = String(params.kind || "").trim() === "b2c_lifetime" || meta.plan_code === "b2c_lifetime";
  if (isLifetime) {
    const map: Partial<Record<PanelLang, string>> = {
      fr: "Licence À Vie ApazPlayer",
      en: "ApazPlayer Lifetime License",
      es: "Licencia Vitalicia ApazPlayer",
      pt: "Licença Vitalícia ApazPlayer",
      de: "ApazPlayer Lifetime-Lizenz",
      it: "Licenza a Vita ApazPlayer",
      nl: "ApazPlayer Levenslange Licentie",
      pl: "Licencja Dożywotnia ApazPlayer",
      tr: "ApazPlayer Ömür Boyu Lisans",
      ar: "ترخيص ApazPlayer مدى الحياة",
      ru: "Пожизненная лицензия ApazPlayer",
      ja: "ApazPlayer 永久ライセンス",
      zh: "ApazPlayer 终身授权",
    };
    return map[params.lang] || "ApazPlayer Lifetime License";
  }

  const map1y: Partial<Record<PanelLang, string>> = {
    fr: "Licence 1 An ApazPlayer",
    en: "ApazPlayer 1-Year License",
    es: "Licencia 1 Año ApazPlayer",
    pt: "Licença 1 Ano ApazPlayer",
    de: "ApazPlayer 1-Jahres-Lizenz",
    it: "Licenza 1 Anno ApazPlayer",
    nl: "ApazPlayer 1-Jaars Licentie",
    pl: "Licencja 1 Rok ApazPlayer",
    tr: "ApazPlayer 1 Yıllık Lisans",
    ar: "ترخيص ApazPlayer لمدة سنة",
    ru: "Лицензия ApazPlayer на 1 год",
    ja: "ApazPlayer 1年ライセンス",
    zh: "ApazPlayer 1 年授权",
  };
  return map1y[params.lang] || "ApazPlayer 1-Year License";
}

export function formatExpiredCheckoutPrice(amountCents: number, lang: PanelLang): string {
  const num = (Math.max(0, amountCents) / 100).toFixed(2);
  return lang === "en" || lang === "ja" || lang === "zh" ? `€${num}` : `${num.replace(".", ",")} €`;
}

function formatPlatformLabel(platform?: string | null): string {
  const p = String(platform || "").trim().toLowerCase();
  const map: Record<string, string> = {
    ps5: "PS5",
    android_tv: "Android TV",
    android: "Android",
    tizen: "Samsung TV",
    webos: "LG TV",
    windows: "Windows",
    macos: "Mac",
    ios: "iOS",
    tvos: "Apple TV",
  };
  return map[p] || "ApazPlayer";
}

interface ExpiredCopy {
  subject: Record<ExpiredCheckoutSegment, string>;
  body: (p: {
    segment: ExpiredCheckoutSegment;
    name: string;
    device: string;
    itemLabel: string;
    priceText: string;
  }) => string;
}

const EXPIRED_CHECKOUT_COPY: Record<PanelLang, ExpiredCopy> = {
  fr: {
    subject: {
      license: "Votre paiement a expiré (0 € débité)",
      vip_pass: "Votre commande VIP a expiré (0 € débité)",
    },
    body: ({ segment, name, device, itemLabel, priceText }) => {
      const hi = name ? `Bonjour ${name} 👋` : "Bonjour 👋";
      if (segment === "vip_pass") {
        return `${hi}\n\nNous avons vu que votre tentative de paiement pour ${itemLabel} (${priceText}) a expiré. Rassurez-vous : 0 € n'a été débité.\n\nSi vous avez rencontré un blocage carte ou une question sur l'activation pour ${device}, répondez simplement ici et on vous aide en quelques minutes !`;
      }
      return `${hi}\n\nNous avons vu que votre session de paiement pour ${itemLabel} (${priceText}) a expiré. Rassurez-vous : 0 € n'a été débité.\n\nRappel : c'est un paiement unique sécurisé, sans renouvellement automatique, qui active ${device} (+ vos clés bonus incluses). Répondez simplement ici si vous avez eu un souci ou une question !`;
    },
  },
  en: {
    subject: {
      license: "Your checkout expired (€0 charged)",
      vip_pass: "Your VIP checkout expired (€0 charged)",
    },
    body: ({ segment, name, device, itemLabel, priceText }) => {
      const hi = name ? `Hey ${name} 👋` : "Hey 👋";
      if (segment === "vip_pass") {
        return `${hi}\n\nWe noticed your checkout for ${itemLabel} (${priceText}) expired before completion. No worries — €0 was charged.\n\nIf you ran into a card issue or have any question about activation on ${device}, just reply here and we'll help right away!`;
      }
      return `${hi}\n\nWe noticed your checkout for ${itemLabel} (${priceText}) expired before completion. No worries — €0 was charged.\n\nQuick reminder: it's a secure one-time payment with no auto-renewal, activating ${device} (plus bonus keys included). Just reply here if you had any issue or question!`;
    },
  },
  es: {
    subject: {
      license: "Tu pago expiró (0 € cobrado)",
      vip_pass: "Tu pedido VIP expiró (0 € cobrado)",
    },
    body: ({ segment, name, device, itemLabel, priceText }) => {
      const hi = name ? `Hola ${name} 👋` : "Hola 👋";
      if (segment === "vip_pass") {
        return `${hi}\n\nVimos que tu pago para ${itemLabel} (${priceText}) expiró antes de completarse. Tranquilo: 0 € fue cobrado.\n\nSi tuviste algún problema con la tarjeta o una duda sobre ${device}, responde aquí y te ayudamos enseguida.`;
      }
      return `${hi}\n\nVimos que tu sesión de pago para ${itemLabel} (${priceText}) expiró. Tranquilo: 0 € fue cobrado.\n\nRecordatorio: es un pago único seguro, sin renovación automática, que activa ${device}. ¡Responde aquí si tienes cualquier duda!`;
    },
  },
  pt: {
    subject: {
      license: "O seu pagamento expirou (0 € cobrado)",
      vip_pass: "O seu pedido VIP expirou (0 € cobrado)",
    },
    body: ({ segment, name, device, itemLabel, priceText }) => {
      const hi = name ? `Olá ${name} 👋` : "Olá 👋";
      if (segment === "vip_pass") {
        return `${hi}\n\nNotámos que o pagamento de ${itemLabel} (${priceText}) expirou. Pode ficar tranquilo: 0 € foi cobrado.\n\nSe teve algum problema com o cartão ou dúvida sobre ${device}, responda aqui e ajudamos já!`;
      }
      return `${hi}\n\nNotámos que a sessão de pagamento de ${itemLabel} (${priceText}) expirou. Pode ficar tranquilo: 0 € foi cobrado.\n\nLembrete: pagamento único seguro, sem renovação automática, ativando ${device}. Responda aqui se precisar de ajuda!`;
    },
  },
  ar: {
    subject: {
      license: "انتهت صلاحية جلسة الدفع (تم خصم 0 €)",
      vip_pass: "انتهت صلاحية طلب VIP (تم خصم 0 €)",
    },
    body: ({ segment, name, device, itemLabel, priceText }) => {
      const hi = name ? `مرحباً ${name} 👋` : "مرحباً 👋";
      if (segment === "vip_pass") {
        return `${hi}\n\nلاحظنا انتهاء صلاحية جلسة الدفع لـ ${itemLabel} (${priceText}). لا تقلق: لم يتم خصم أي مبلغ (0 €).\n\nإذا واجهت مشكلة في البطاقة أو لديك سؤال حول التفعيل على ${device}، أجب هنا وسنساعدك فوراً!`;
      }
      return `${hi}\n\nلاحظنا انتهاء صلاحية جلسة الدفع لـ ${itemLabel} (${priceText}). لا تقلق: لم يتم خصم أي مبلغ (0 €).\n\nتذكير: دفعة واحدة آمنة بدون تجديد تلقائي لتفعيل ${device}. أجب هنا لأي استفسار!`;
    },
  },
  ja: {
    subject: {
      license: "お支払いセッションが期限切れです（€0 請求）",
      vip_pass: "VIPのお手続きが期限切れです（€0 請求）",
    },
    body: ({ segment, name, device, itemLabel, priceText }) => {
      const hi = name ? `${name}様、こんにちは 👋` : "こんにちは 👋";
      if (segment === "vip_pass") {
        return `${hi}\n\n${itemLabel}（${priceText}）のお支払いセッションが期限切れになりました。€0 のためご請求は発生していません。\n\nカード決済や ${device} の有効化についてご不明点があれば、このままご返信ください。`;
      }
      return `${hi}\n\n${itemLabel}（${priceText}）のお支払いセッションが期限切れになりました。€0 のためご請求は発生していません。\n\n自動更新なしの1回限りの安全なお支払いで、${device} が有効になります。ご質問があればご返信ください！`;
    },
  },
  zh: {
    subject: {
      license: "您的支付已过期（未扣费 €0）",
      vip_pass: "您的 VIP 订单已过期（未扣费 €0）",
    },
    body: ({ segment, name, device, itemLabel, priceText }) => {
      const hi = name ? `您好 ${name} 👋` : "您好 👋";
      if (segment === "vip_pass") {
        return `${hi}\n\n我们注意到您 ${itemLabel}（${priceText}）的支付会话已过期，请放心，未扣取任何费用（€0）。\n\n如果遇到银行卡问题或对 ${device} 激活有疑问，直接回复这里即可，我们马上帮您处理！`;
      }
      return `${hi}\n\n我们注意到您 ${itemLabel}（${priceText}）的支付会话已过期，请放心，未扣取任何费用（€0）。\n\n温馨提示：一次性安全付款、无自动续费，即可激活 ${device}。如有疑问欢迎直接回复！`;
    },
  },
  ru: {
    subject: {
      license: "Сессия оплаты истекла (0 € списано)",
      vip_pass: "Заказ VIP истёк (0 € списано)",
    },
    body: ({ segment, name, device, itemLabel, priceText }) => {
      const hi = name ? `Здравствуйте, ${name} 👋` : "Здравствуйте 👋";
      if (segment === "vip_pass") {
        return `${hi}\n\nМы заметили, что сессия оплаты для ${itemLabel} (${priceText}) истекла. Не переживайте: 0 € было списано.\n\nЕсли возникла проблема с картой или вопрос по активации на ${device}, просто ответьте здесь!`;
      }
      return `${hi}\n\nМы заметили, что сессия оплаты для ${itemLabel} (${priceText}) истекла. Не переживайте: 0 € было списано.\n\nНапоминание: разовая безопасная оплата без автопродления для активации ${device}. Напишите здесь, если есть вопросы!`;
    },
  },
  de: {
    subject: {
      license: "Deine Zahlung ist abgelaufen (0 € belastet)",
      vip_pass: "Deine VIP-Bestellung ist abgelaufen (0 € belastet)",
    },
    body: ({ segment, name, device, itemLabel, priceText }) => {
      const hi = name ? `Hallo ${name} 👋` : "Hallo 👋";
      if (segment === "vip_pass") {
        return `${hi}\n\nDeine Zahlungssitzung für ${itemLabel} (${priceText}) ist abgelaufen. Keine Sorge: es wurden 0 € belastet.\n\nFalls es ein Kartenproblem gab oder du eine Frage zur Aktivierung auf ${device} hast, antworte einfach hier!`;
      }
      return `${hi}\n\nDeine Zahlungssitzung für ${itemLabel} (${priceText}) ist abgelaufen. Keine Sorge: es wurden 0 € belastet.\n\nHinweis: einmalige sichere Zahlung ohne automatische Verlängerung zur Aktivierung von ${device}. Schreib einfach hier bei Fragen!`;
    },
  },
  it: {
    subject: {
      license: "Il tuo pagamento è scaduto (0 € addebitati)",
      vip_pass: "Il tuo ordine VIP è scaduto (0 € addebitati)",
    },
    body: ({ segment, name, device, itemLabel, priceText }) => {
      const hi = name ? `Ciao ${name} 👋` : "Ciao 👋";
      if (segment === "vip_pass") {
        return `${hi}\n\nAbbiamo visto che il pagamento per ${itemLabel} (${priceText}) è scaduto. Tranquillo: 0 € è stato addebitato.\n\nSe hai avuto un problema con la carta o una domanda su ${device}, rispondi qui e ti aiutiamo subito!`;
      }
      return `${hi}\n\nAbbiamo visto che la sessione di pagamento per ${itemLabel} (${priceText}) è scaduta. Tranquillo: 0 € è stato addebitato.\n\nPromemoria: pagamento unico sicuro, senza rinnovo automatico, che attiva ${device}. Rispondi qui se hai domande!`;
    },
  },
  nl: {
    subject: {
      license: "Je betaling is verlopen (€0 afgeschreven)",
      vip_pass: "Je VIP-bestelling is verlopen (€0 afgeschreven)",
    },
    body: ({ segment, name, device, itemLabel, priceText }) => {
      const hi = name ? `Hoi ${name} 👋` : "Hoi 👋";
      if (segment === "vip_pass") {
        return `${hi}\n\nWe zagen dat je betaling voor ${itemLabel} (${priceText}) is verlopen. Geen zorgen: er is €0 afgeschreven.\n\nHad je een kaartprobleem of een vraag over activatie op ${device}? Antwoord hier en we helpen je direct!`;
      }
      return `${hi}\n\nWe zagen dat je betaalsessie voor ${itemLabel} (${priceText}) is verlopen. Geen zorgen: er is €0 afgeschreven.\n\nTer herinnering: eenmalige veilige betaling zonder automatische verlenging voor ${device}. Reageer gerust bij vragen!`;
    },
  },
  pl: {
    subject: {
      license: "Twoja płatność wygasła (0 € pobrano)",
      vip_pass: "Twoje zamówienie VIP wygasło (0 € pobrano)",
    },
    body: ({ segment, name, device, itemLabel, priceText }) => {
      const hi = name ? `Cześć ${name} 👋` : "Cześć 👋";
      if (segment === "vip_pass") {
        return `${hi}\n\nZauważyliśmy, że płatność za ${itemLabel} (${priceText}) wygasła. Spokojnie: 0 € zostało pobrane.\n\nJeśli wystąpił problem z kartą lub masz pytanie o aktywację na ${device}, po prostu odpisz tutaj!`;
      }
      return `${hi}\n\nZauważyliśmy, że sesja płatności za ${itemLabel} (${priceText}) wygasła. Spokojnie: 0 € zostało pobrane.\n\nPrzypomnienie: jednorazowa bezpieczna płatność bez automatycznego odnawiania dla ${device}. Napisz tutaj w razie pytań!`;
    },
  },
  tr: {
    subject: {
      license: "Ödeme oturumunuz sona erdi (€0 çekildi)",
      vip_pass: "VIP siparişiniz sona erdi (€0 çekildi)",
    },
    body: ({ segment, name, device, itemLabel, priceText }) => {
      const hi = name ? `Merhaba ${name} 👋` : "Merhaba 👋";
      if (segment === "vip_pass") {
        return `${hi}\n\n${itemLabel} (${priceText}) için ödeme oturumunuzun sona erdiğini gördük. Merak etmeyin: €0 çekildi.\n\nKart sorunu yaşadıysanız veya ${device} aktivasyonu hakkında sorunuz varsa buradan yazabilirsiniz!`;
      }
      return `${hi}\n\n${itemLabel} (${priceText}) için ödeme oturumunuzun sona erdiğini gördük. Merak etmeyin: €0 çekildi.\n\nHatırlatma: otomatik yenileme olmadan tek seferlik güvenli ödeme ile ${device} aktif edilir. Sorunuz varsa buradan yazabilirsiniz!`;
    },
  },
};

export function buildExpiredCheckoutFollowupMessage(params: {
  lang: PanelLang;
  segment: ExpiredCheckoutSegment;
  name?: string | null;
  platform?: string | null;
  itemLabel: string;
  priceText: string;
}): { subject: string; body: string } {
  const copy = EXPIRED_CHECKOUT_COPY[params.lang] || EXPIRED_CHECKOUT_COPY.en;
  return {
    subject: copy.subject[params.segment],
    body: copy.body({
      segment: params.segment,
      name: String(params.name || "").trim(),
      device: formatPlatformLabel(params.platform),
      itemLabel: params.itemLabel,
      priceText: params.priceText,
    }),
  };
}

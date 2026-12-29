import type { PanelLang } from "./i18n.ts";

export type CatalogueFollowupSegment = "cart" | "no_playlist" | "has_playlist";

export function shouldSkipCatalogueFollowupForMessages(params: {
  messages: Array<{ sender: string; body: string; created_at?: string | null }>;
  firstOpenMs: number;
}): boolean {
  for (const m of params.messages || []) {
    const body = String(m.body || "");
    const msgMs = m.created_at ? Date.parse(String(m.created_at)) : NaN;
    // Only stop if the user wrote AFTER opening the catalogue (active follow-up chat).
    // A user message sent BEFORE opening the catalogue (e.g. answered only by AI) must not block follow-up.
    if (m.sender === "user") {
      if (!Number.isFinite(msgMs) || msgMs >= params.firstOpenMs) {
        return true;
      }
      continue;
    }
    const isAutoMessage =
      body.includes("[[AI_ASSISTANT]]") ||
      body.includes("has been added and synced") ||
      body.includes("a été ajoutée et synchronisée") ||
      body.includes("+1 free month") ||
      body.includes("+1 mois offert") ||
      body.includes("+14 free days") ||
      body.includes("+14 jours offerts") ||
      body.includes("+14-day") ||
      body.includes("+14 jours") ||
      body.includes("+7 free days") ||
      body.includes("+7 jours offerts") ||
      body.includes("+30-day") ||
      body.includes("+30 jours");
    if (m.sender === "admin" && !isAutoMessage) {
      return true;
    }
  }
  return false;
}

const COUNTRY_LANG_MAP: Record<string, PanelLang> = {
  FR: "fr", BE: "fr", CH: "fr", LU: "fr", MC: "fr", MA: "fr", DZ: "fr", TN: "fr", SN: "fr", CI: "fr",
  ES: "es", MX: "es", AR: "es", CO: "es", CL: "es", PE: "es", VE: "es", EC: "es", UY: "es", CR: "es", PA: "es", DO: "es",
  PT: "pt", BR: "pt", AO: "pt", MZ: "pt",
  DE: "de", AT: "de",
  IT: "it",
  NL: "nl",
  SA: "ar", AE: "ar", EG: "ar", QA: "ar", KW: "ar", BH: "ar", OM: "ar", JO: "ar", LB: "ar", IQ: "ar",
  JP: "ja",
  CN: "zh", TW: "zh", HK: "zh", SG: "zh",
  RU: "ru", BY: "ru", KZ: "ru", UA: "ru",
  PL: "pl",
  TR: "tr",
};

const SUPPORTED_LANGS = new Set<PanelLang>([
  "fr", "en", "es", "pt", "ar", "ja", "zh", "ru", "de", "it", "nl", "pl", "tr",
]);

export function resolveCatalogueFollowupLang(params: {
  eventLang?: string | null;
  countryCode?: string | null;
}): PanelLang {
  const raw = String(params.eventLang || "").trim().toLowerCase().slice(0, 2) as PanelLang;
  if (SUPPORTED_LANGS.has(raw)) return raw;
  const cc = String(params.countryCode || "").trim().toUpperCase();
  if (cc && COUNTRY_LANG_MAP[cc]) return COUNTRY_LANG_MAP[cc];
  return "en";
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

interface SegmentCopy {
  subject: Record<CatalogueFollowupSegment, string>;
  body: (segment: CatalogueFollowupSegment, name: string, device: string) => string;
}

const CATALOGUE_FOLLOWUP_COPY: Record<PanelLang, SegmentCopy> = {
  fr: {
    subject: {
      cart: "Une question sur votre sélection ?",
      no_playlist: "Bien démarrer avec le Pass VIP 1 mois",
      has_playlist: "Une question sur notre catalogue ?",
    },
    body: (seg, n, d) => {
      const hi = n ? `Bonjour ${n} 👋` : "Bonjour 👋";
      if (seg === "cart") {
        return `${hi}\n\nJ'ai vu que vous avez regardé notre catalogue et ajouté un pass à votre panier. Rappel utile : paiement unique sécurisé, sans renouvellement automatique et avec garantie 14 jours.\n\nSi vous préférez commencer petit sur ${d}, notre Pass VIP 1 mois inclut déjà une licence ApazPlayer 1 an — dites-moi simplement ici si vous avez une question !`;
      }
      if (seg === "no_playlist") {
        return `${hi}\n\nJ'ai vu que vous avez consulté notre catalogue. Comme aucune playlist n'est encore ajoutée sur ${d}, le plus simple pour démarrer sans engagement est notre Pass VIP 1 mois (paiement unique, sans renouvellement automatique, licence ApazPlayer 1 an incluse et garantie 14 jours).\n\nLes formules 3, 6 et 12 mois sont aussi disponibles pour plus d'économies. Répondez ici si vous avez une question !`;
      }
      return `${hi}\n\nJ'ai vu que vous avez consulté notre catalogue sur ${d}. Si vous voulez découvrir notre qualité sans engagement, le Pass VIP 1 mois (paiement unique, sans renouvellement automatique, garantie 14 jours) est idéal pour démarrer.\n\nDites-moi simplement ici si vous avez une question !`;
    },
  },
  en: {
    subject: {
      cart: "Any question about your selection?",
      no_playlist: "Easy start with the 1-Month VIP Pass",
      has_playlist: "Any question about our catalogue?",
    },
    body: (seg, n, d) => {
      const hi = n ? `Hey ${n} 👋` : "Hey 👋";
      if (seg === "cart") {
        return `${hi}\n\nI saw you checked out our catalogue and added a pass to your cart. Quick reminder: one-time secure payment, no auto-renewal, and a 14-day guarantee.\n\nIf you prefer starting small on ${d}, our 1-Month VIP Pass already includes a 1-Year ApazPlayer license—just reply here if you have any questions!`;
      }
      if (seg === "no_playlist") {
        return `${hi}\n\nI saw you checked out our catalogue. Since no playlist is added on ${d} yet, the easiest way to start with no commitment is our 1-Month VIP Pass (one-time payment, no auto-renewal, 1-Year ApazPlayer license included, 14-day guarantee).\n\n3, 6 and 12-month options are also available for bigger savings. Reply here if you have any questions!`;
      }
      return `${hi}\n\nI saw you browsing our catalogue on ${d}. If you'd like to try our service with no commitment, the 1-Month VIP Pass (one-time payment, no auto-renewal, 14-day guarantee) is an easy place to start.\n\nJust reply here if you have any questions!`;
    },
  },
  es: {
    subject: {
      cart: "¿Alguna duda sobre tu selección?",
      no_playlist: "Empieza fácil con el Pase VIP de 1 mes",
      has_playlist: "¿Alguna duda sobre nuestro catálogo?",
    },
    body: (seg, n, d) => {
      const hi = n ? `Hola ${n} 👋` : "Hola 👋";
      if (seg === "cart") {
        return `${hi}\n\nVi que miraste nuestro catálogo y añadiste un pase al carrito. Recordatorio: pago único seguro, sin renovación automática y con garantía de 14 días.\n\nSi prefieres empezar con algo pequeño en ${d}, nuestro Pase VIP de 1 mes ya incluye una licencia ApazPlayer de 1 año. ¡Escríbeme si tienes dudas!`;
      }
      if (seg === "no_playlist") {
        return `${hi}\n\nVi que consultaste nuestro catálogo. Como aún no hay una lista añadida en ${d}, lo más sencillo para empezar sin compromiso es nuestro Pase VIP de 1 mes (pago único, sin renovación automática, licencia ApazPlayer de 1 año incluida y garantía de 14 días).\n\nTambién tienes opciones de 3, 6 y 12 meses. ¡Responde aquí si tienes alguna duda!`;
      }
      return `${hi}\n\nVi que miraste nuestro catálogo en ${d}. Si quieres empezar sin compromiso, el Pase VIP de 1 mes (pago único, sin renovación automática y garantía de 14 días) es la opción ideal.\n\n¡Escríbeme aquí si tienes cualquier pregunta!`;
    },
  },
  pt: {
    subject: {
      cart: "Alguma dúvida sobre sua escolha?",
      no_playlist: "Comece fácil com o Passe VIP de 1 mês",
      has_playlist: "Alguma dúvida sobre nosso catálogo?",
    },
    body: (seg, n, d) => {
      const hi = n ? `Olá ${n} 👋` : "Olá 👋";
      if (seg === "cart") {
        return `${hi}\n\nVi que você conferiu nosso catálogo e adicionou um passe ao carrinho. Lembrete: pagamento único seguro, sem renovação automática e com garantia de 14 dias.\n\nSe preferir começar aos poucos no ${d}, nosso Passe VIP de 1 mês já inclui uma licença ApazPlayer de 1 ano — responda aqui se tiver dúvidas!`;
      }
      if (seg === "no_playlist") {
        return `${hi}\n\nVi que você olhou nosso catálogo. Como ainda não há nenhuma lista adicionada no ${d}, o jeito mais simples de começar sem compromisso é nosso Passe VIP de 1 mês (pagamento único, sem renovação automática, licença ApazPlayer de 1 ano incluída e garantia de 14 dias).\n\nTambém há planos de 3, 6 e 12 meses. Responda aqui se tiver qualquer dúvida!`;
      }
      return `${hi}\n\nVi que você conferiu nosso catálogo no ${d}. Se quiser começar sem compromisso, o Passe VIP de 1 mês (pagamento único, sem renovação automática e garantia de 14 dias) é ideal.\n\nResponda aqui se tiver alguma dúvida!`;
    },
  },
  ar: {
    subject: {
      cart: "هل لديك سؤال حول اختيارك؟",
      no_playlist: "ابدأ بسهولة مع باقة VIP لمدة شهر",
      has_playlist: "هل لديك سؤال حول الكتالوج؟",
    },
    body: (seg, n, d) => {
      const hi = n ? `مرحباً ${n} 👋` : "مرحباً 👋";
      if (seg === "cart") {
        return `${hi}\n\nلاحظت أنك تصفحت الكتالوج وأضفت باقة إلى السلة. تذكير: دفعة واحدة آمنة، بدون تجديد تلقائي ومع ضمان 14 يوماً.\n\nإذا كنت تفضل البدء بخيار صغير على ${d}، فباقة VIP لمدة شهر تشمل رخصة ApazPlayer لمدة سنة. أجب هنا إذا كان لديك أي سؤال!`;
      }
      if (seg === "no_playlist") {
        return `${hi}\n\nلاحظت أنك تصفحت الكتالوج. بما أنه لم تتم إضافة قائمة تشغيل على ${d} بعد، فأسهل طريقة للبدء بدون التزام هي باقة VIP لمدة شهر (دفعة واحدة، بدون تجديد تلقائي، تشمل رخصة ApazPlayer لمدة سنة وضمان 14 يوماً).\n\nتتوفر أيضاً باقات 3 و6 و12 شهراً. أجب هنا لأي استفسار!`;
      }
      return `${hi}\n\nلاحظت أنك تصفحت الكتالوج على ${d}. إذا كنت ترغب في البدء بدون التزام، فباقة VIP لمدة شهر (دفعة واحدة، بدون تجديد تلقائي وضمان 14 يوماً) هي الخيار الأسهل.\n\nأجب هنا إذا كان لديك أي سؤال.`;
    },
  },
  ja: {
    subject: {
      cart: "ご選択内容についてご質問はありますか？",
      no_playlist: "1ヶ月VIPパスで気軽にスタート",
      has_playlist: "カタログについてご質問はありますか？",
    },
    body: (seg, n, d) => {
      const hi = n ? `${n}様、こんにちは 👋` : "こんにちは 👋";
      if (seg === "cart") {
        return `${hi}\n\nカタログをご覧になりカートに追加いただいたことを確認しました。1回限りの安全なお支払い、自動更新なし・14日間保証付きです。\n\nまずは${d}で気軽に始めたい場合は、ApazPlayer 1年ライセンス付きの1ヶ月VIPパスがおすすめです。ご質問があればお気軽にご返信ください。`;
      }
      if (seg === "no_playlist") {
        return `${hi}\n\nカタログをご覧いただきありがとうございます。${d}にまだプレイリストが登録されていないため、気軽に始められる1ヶ月VIPパス（1回払い・自動更新なし・ApazPlayer 1年ライセンス付き・14日間保証）がおすすめです。\n\n3・6・12ヶ月プランもございます。ご不明点があればご返信ください。`;
      }
      return `${hi}\n\n${d}でカタログをご覧いただきありがとうございます。気軽に試したい場合は、1ヶ月VIPパス（1回払い・自動更新なし・14日間保証）がぴったりです。\n\nご質問があればお気軽にここへご返信ください。`;
    },
  },
  zh: {
    subject: {
      cart: "对您的选择有任何疑问吗？",
      no_playlist: "从 1 个月 VIP 通行证轻松开始",
      has_playlist: "对我们的目录有疑问吗？",
    },
    body: (seg, n, d) => {
      const hi = n ? `您好 ${n} 👋` : "您好 👋";
      if (seg === "cart") {
        return `${hi}\n\n看到您浏览了我们的目录并将套餐加入了购物车。温馨提示：一次性安全付款，无自动续费，且享有 14 天保障。\n\n如果您想在 ${d} 上轻松起步，1 个月 VIP 通行证已包含 1 年期 ApazPlayer 授权。有任何问题欢迎直接回复！`;
      }
      if (seg === "no_playlist") {
        return `${hi}\n\n看到您浏览了我们的目录。由于 ${d} 上尚未添加播放列表，最省心的入门选择是 1 个月 VIP 通行证（一次性付款、无自动续费、含 1 年期 ApazPlayer 授权及 14 天保障）。\n\n我们也提供 3、6 和 12 个月方案。有任何疑问欢迎直接回复！`;
      }
      return `${hi}\n\n看到您在 ${d} 上浏览了我们的目录。如果想无压力体验，1 个月 VIP 通行证（一次性付款、无自动续费、14 天保障）是不错的起点。\n\n有任何问题欢迎直接在这里回复！`;
    },
  },
  ru: {
    subject: {
      cart: "Есть вопросы по вашему выбору?",
      no_playlist: "Простой старт с VIP-пропуском на 1 месяц",
      has_playlist: "Есть вопросы по нашему каталогу?",
    },
    body: (seg, n, d) => {
      const hi = n ? `Здравствуйте, ${n} 👋` : "Здравствуйте 👋";
      if (seg === "cart") {
        return `${hi}\n\nМы заметили, что вы посмотрели каталог и добавили пропуск в корзину. Напомним: разовая безопасная оплата, без автопродления и с гарантией 14 дней.\n\nЕсли хотите начать с малого на ${d}, VIP-пропуск на 1 месяц уже включает лицензию ApazPlayer на 1 год — просто напишите, если есть вопросы!`;
      }
      if (seg === "no_playlist") {
        return `${hi}\n\nМы заметили, что вы смотрели наш каталог. Поскольку на ${d} ещё не добавлен плейлист, проще всего начать без обязательств с VIP-пропуска на 1 месяц (разовый платёж, без автопродления, лицензия ApazPlayer на 1 год и гарантия 14 дней).\n\nТакже доступны планы на 3, 6 и 12 месяцев. Напишите здесь, если есть вопросы!`;
      }
      return `${hi}\n\nМы заметили, что вы смотрели каталог на ${d}. Если хотите попробовать без обязательств, подойдёт VIP-пропуск на 1 месяц (разовый платёж, без автопродления, гарантия 14 дней).\n\nНапишите здесь, если есть вопросы!`;
    },
  },
  de: {
    subject: {
      cart: "Eine Frage zu deiner Auswahl?",
      no_playlist: "Einfacher Start mit dem 1-Monats-VIP-Pass",
      has_playlist: "Eine Frage zu unserem Katalog?",
    },
    body: (seg, n, d) => {
      const hi = n ? `Hallo ${n} 👋` : "Hallo 👋";
      if (seg === "cart") {
        return `${hi}\n\nIch habe gesehen, dass du unseren Katalog angesehen und einen Pass in den Warenkorb gelegt hast. Kurzer Hinweis: einmalige sichere Zahlung, keine automatische Verlängerung und 14 Tage Garantie.\n\nWenn du auf ${d} klein starten möchtest, enthält unser 1-Monats-VIP-Pass bereits eine 1-Jahres-Lizenz für ApazPlayer — schreib mir einfach bei Fragen!`;
      }
      if (seg === "no_playlist") {
        return `${hi}\n\nIch habe gesehen, dass du unseren Katalog angesehen hast. Da auf ${d} noch keine Playlist hinterlegt ist, ist der 1-Monats-VIP-Pass der einfachste Start ohne Bindung (einmalige Zahlung, keine automatische Verlängerung, 1-Jahres-ApazPlayer-Lizenz inklusive, 14 Tage Garantie).\n\nAuch 3-, 6- und 12-Monats-Optionen sind verfügbar. Antworte einfach bei Fragen!`;
      }
      return `${hi}\n\nIch habe gesehen, dass du unseren Katalog auf ${d} angesehen hast. Wenn du ohne Bindung starten möchtest, ist der 1-Monats-VIP-Pass (einmalige Zahlung, keine automatische Verlängerung, 14 Tage Garantie) ideal.\n\nSchreib einfach hier, wenn du Fragen hast!`;
    },
  },
  it: {
    subject: {
      cart: "Hai domande sulla tua selezione?",
      no_playlist: "Inizia facilmente con il Pass VIP 1 mese",
      has_playlist: "Hai domande sul nostro catalogo?",
    },
    body: (seg, n, d) => {
      const hi = n ? `Ciao ${n} 👋` : "Ciao 👋";
      if (seg === "cart") {
        return `${hi}\n\nHo visto che hai guardato il catalogo e aggiunto un pass al carrello. Promemoria: pagamento unico sicuro, nessun rinnovo automatico e garanzia 14 giorni.\n\nSe preferisci iniziare in piccolo su ${d}, il nostro Pass VIP 1 mese include già una licenza ApazPlayer di 1 anno — scrivimi pure se hai domande!`;
      }
      if (seg === "no_playlist") {
        return `${hi}\n\nHo visto che hai consultato il catalogo. Dato che non c'è ancora una playlist su ${d}, il modo più semplice per iniziare senza impegno è il Pass VIP 1 mese (pagamento unico, nessun rinnovo automatico, licenza ApazPlayer di 1 anno inclusa e garanzia 14 giorni).\n\nSono disponibili anche i piani 3, 6 e 12 mesi. Rispondi qui se hai domande!`;
      }
      return `${hi}\n\nHo visto che hai consultato il catalogo su ${d}. Se vuoi iniziare senza impegno, il Pass VIP 1 mese (pagamento unico, nessun rinnovo automatico e garanzia 14 giorni) è la scelta ideale.\n\nScrivimi qui se hai domande!`;
    },
  },
  nl: {
    subject: {
      cart: "Een vraag over je keuze?",
      no_playlist: "Eenvoudig starten met de 1-maands VIP-pas",
      has_playlist: "Een vraag over onze catalogus?",
    },
    body: (seg, n, d) => {
      const hi = n ? `Hoi ${n} 👋` : "Hoi 👋";
      if (seg === "cart") {
        return `${hi}\n\nIk zag dat je onze catalogus hebt bekeken en een pas aan je winkelwagen hebt toegevoegd. Ter herinnering: eenmalige veilige betaling, geen automatische verlenging en 14 dagen garantie.\n\nWil je klein beginnen op ${d}? Onze 1-maands VIP-pas bevat al een 1-jaars ApazPlayer-licentie — stuur gerust een bericht als je vragen hebt!`;
      }
      if (seg === "no_playlist") {
        return `${hi}\n\nIk zag dat je onze catalogus hebt bekeken. Omdat er nog geen afspeellijst op ${d} staat, is de 1-maands VIP-pas de makkelijkste start zonder verplichtingen (eenmalige betaling, geen automatische verlenging, 1-jaars ApazPlayer-licentie inbegrepen en 14 dagen garantie).\n\nOok 3, 6 en 12 maanden zijn beschikbaar. Reageer gerust bij vragen!`;
      }
      return `${hi}\n\nIk zag dat je onze catalogus op ${d} hebt bekeken. Wil je vrijblijvend starten? Dan is de 1-maands VIP-pas (eenmalige betaling, geen automatische verlenging, 14 dagen garantie) ideaal.\n\nLaat het hier weten als je vragen hebt!`;
    },
  },
  pl: {
    subject: {
      cart: "Pytanie dotyczące Twojego wyboru?",
      no_playlist: "Łatwy start z 1-miesięcznym Pass VIP",
      has_playlist: "Pytanie dotyczące naszego katalogu?",
    },
    body: (seg, n, d) => {
      const hi = n ? `Cześć ${n} 👋` : "Cześć 👋";
      if (seg === "cart") {
        return `${hi}\n\nWidziałem, że przeglądałeś nasz katalog i dodałeś przepustkę do koszyka. Przypomnienie: jednorazowa bezpieczna płatność, bez automatycznego odnawiania i z 14-dniową gwarancją.\n\nJeśli wolisz zacząć od małego planu na ${d}, 1-miesięczny Pass VIP zawiera już roczną licencję ApazPlayer — napisz tutaj, jeśli masz pytania!`;
      }
      if (seg === "no_playlist") {
        return `${hi}\n\nWidziałem, że przeglądałeś nasz katalog. Ponieważ na ${d} nie ma jeszcze dodanej listy, najprostszy start bez zobowiązań to 1-miesięczny Pass VIP (jednorazowa płatność, bez auto-odnawiania, roczna licencja ApazPlayer w zestawie i 14-dniowa gwarancja).\n\nDostępne są też pakiety 3, 6 i 12 miesięcy. Napisz tutaj w razie pytań!`;
      }
      return `${hi}\n\nWidziałem, że przeglądałeś nasz katalog na ${d}. Jeśli chcesz zacząć bez zobowiązań, 1-miesięczny Pass VIP (jednorazowa płatność, bez automatycznego odnawiania, 14 dni gwarancji) to świetny wybór.\n\nNapisz tutaj, jeśli masz pytania!`;
    },
  },
  tr: {
    subject: {
      cart: "Seçiminizle ilgili bir sorunuz mu var?",
      no_playlist: "1 Aylık VIP Pass ile kolayca başlayın",
      has_playlist: "Kataloğumuz hakkında sorunuz mu var?",
    },
    body: (seg, n, d) => {
      const hi = n ? `Merhaba ${n} 👋` : "Merhaba 👋";
      if (seg === "cart") {
        return `${hi}\n\nKataloğumuzu inceleyip sepetinize bir paket eklediğinizi gördüm. Kısa hatırlatma: tek seferlik güvenli ödeme, otomatik yenileme yok ve 14 gün garanti.\n\n${d} cihazınızda küçük bir paketle başlamak isterseniz 1 Aylık VIP Pass zaten 1 yıllık ApazPlayer lisansı içerir — sorunuz olursa buradan yazabilirsiniz!`;
      }
      if (seg === "no_playlist") {
        return `${hi}\n\nKataloğumuzu incelediğinizi gördüm. ${d} cihazınızda henüz bir liste ekli olmadığı için taahhütsüz en kolay başlangıç 1 Aylık VIP Pass'tir (tek seferlik ödeme, otomatik yenileme yok, 1 yıllık ApazPlayer lisansı dahil ve 14 gün garanti).\n\n3, 6 ve 12 aylık seçenekler de mevcuttur. Sorunuz varsa buradan yazabilirsiniz!`;
      }
      return `${hi}\n\n${d} cihazınızda kataloğumuzu incelediğinizi gördüm. Taahhütsüz başlamak isterseniz 1 Aylık VIP Pass (tek seferlik ödeme, otomatik yenileme yok, 14 gün garanti) idealdir.\n\nSorunuz varsa buradan yazabilirsiniz!`;
    },
  },
};

export function buildCatalogueFollowupMessage(params: {
  lang: PanelLang;
  segment: CatalogueFollowupSegment;
  name?: string | null;
  platform?: string | null;
}): { subject: string; body: string } {
  const copy = CATALOGUE_FOLLOWUP_COPY[params.lang] || CATALOGUE_FOLLOWUP_COPY.en;
  const cleanName = String(params.name || "").trim();
  const device = formatPlatformLabel(params.platform);
  return {
    subject: copy.subject[params.segment],
    body: copy.body(params.segment, cleanName, device),
  };
}

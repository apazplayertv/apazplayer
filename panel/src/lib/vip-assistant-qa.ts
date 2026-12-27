import type { PanelLang } from "./i18n";

export interface VipQaItem {
  keywords: string[];
  reply: Record<PanelLang, string>;
}

export const VIP_ASSISTANT_UI: Record<
  PanelLang,
  {
    title: string;
    online: string;
    welcome: string;
    fallback: string;
    chips: Array<{ label: string; query: string }>;
  }
> = {
  fr: {
    title: "Assistant VIP ApazPlayer",
    online: "En ligne · Guide Abonnements & MAC",
    welcome:
      "Bonjour ! Je suis votre assistant VIP. Posez-moi vos questions sur nos bouquets par pays, nos formules (1, 3, 6 ou 12 mois), la compatibilité ou l'activation sur votre adresse MAC.",
    fallback:
      "Je n'ai pas la réponse exacte — cliquez sur « Ticket Support » juste au-dessus pour écrire directement à notre équipe, on vous répond dans la journée !",
    chips: [
      { label: "Formules 3, 6 et 12 mois", query: "formules 3 mois 6 mois 1 an sans engagement" },
      { label: "Tarifs Pass VIP", query: "tarifs prix 3 mois 6 mois 1 an" },
      { label: "Délai d'activation", query: "delai temps activation combien" },
      { label: "Chaînes & Netflix/VOD", query: "chaines netflix disney vod inclus" },
      { label: "Appareils & Installation", query: "appareils compatibles installation mac" },
      { label: "Option Adulte (+18)", query: "option adulte 18 pin" },
    ],
  },
  en: {
    title: "ApazPlayer VIP Assistant",
    online: "Online · Plans & MAC Guide",
    welcome:
      "Hello! I'm your VIP assistant. Ask me anything about country bouquets, our flexible plans (1, 3, 6 or 12 months), device compatibility, or MAC activation.",
    fallback:
      "I don't have the exact answer for that — switch to the “Support Ticket” tab above to message our team directly, we reply the same day!",
    chips: [
      { label: "3, 6 & 12-Month Plans", query: "3 months 6 months 1 year no commitment" },
      { label: "VIP Pass Pricing", query: "price cost 3 months 6 months 1 year" },
      { label: "Activation Time", query: "activation time how long delay" },
      { label: "Channels & Netflix/VOD", query: "channels netflix disney vod included" },
      { label: "Devices & Setup", query: "compatible devices setup mac" },
      { label: "Adult Option (18+)", query: "adult option 18 pin" },
    ],
  },
  es: {
    title: "Asistente VIP ApazPlayer",
    online: "En línea · Guía de Planes y MAC",
    welcome:
      "¡Hola! Soy tu asistente VIP. Pregúntame sobre nuestros paquetes por país, nuestros planes (1, 3, 6 o 12 meses), compatibilidad o activación en tu MAC.",
    fallback:
      "Abre la pestaña « Ticket Soporte » arriba para escribir directamente a nuestro equipo, ¡respondemos en el mismo día!",
    chips: [
      { label: "Planes 3, 6 y 12 meses", query: "planes 3 meses 6 meses 1 año sin compromiso" },
      { label: "Precios Pases VIP", query: "precio tarifas 3 meses 6 meses 1 año" },
      { label: "Tiempo de activación", query: "tiempo activacion cuanto tarda" },
      { label: "Canales y Netflix/VOD", query: "canales netflix disney vod" },
      { label: "Dispositivos e Instalación", query: "dispositivos compatibles instalacion mac" },
      { label: "Opción Adultos (+18)", query: "opcion adultos 18 pin" },
    ],
  },
  pt: {
    title: "Assistente VIP ApazPlayer",
    online: "Online · Guia de Planos e MAC",
    welcome:
      "Olá! Sou seu assistente VIP. Tire dúvidas sobre pacotes por país, planos (1, 3, 6 ou 12 meses), compatibilidade ou ativação no seu MAC.",
    fallback:
      "Clique na aba « Ticket Suporte » acima para falar diretamente com nossa equipe — respondemos no mesmo dia!",
    chips: [
      { label: "Planos 3, 6 e 12 meses", query: "planos 3 meses 6 meses 1 ano sem compromisso" },
      { label: "Preços Passes VIP", query: "preco planos 3 meses 6 meses 1 ano" },
      { label: "Prazo de ativação", query: "tempo ativacao prazo" },
      { label: "Canais e Netflix/VOD", query: "canais netflix disney vod" },
      { label: "Aparelhos e Instalação", query: "aparelhos compativeis instalacao mac" },
      { label: "Opção Adulto (+18)", query: "opcao adulto 18 pin" },
    ],
  },
  ar: {
    title: "مساعد VIP ApazPlayer",
    online: "متصل · دليل الباقات والتفعيل",
    welcome:
      "مرحباً! أنا مساعدك الخاص للباقات. اسألني عن الباقات حسب الدولة، خطط الاشتراك (شهر، 3، 6 أو 12 شهراً)، الأجهزة المتوافقة أو التفعيل على MAC.",
    fallback:
      "افتح تبويب « تذكرة دعم » بالأعلى لمراسلة فريقنا مباشرة، وسنرد عليك خلال نفس اليوم!",
    chips: [
      { label: "خطط من شهر إلى سنة", query: "خطط شهر 3 اشهر 6 اشهر سنة بدون التزام" },
      { label: "الأسعار والباقة العالمية", query: "اسعار شهر 3 اشهر 6 اشهر سنة عالمية" },
      { label: "مدة التفعيل", query: "مدة وقت التفعيل" },
      { label: "القنوات و Netflix", query: "قنوات netflix disney vod" },
      { label: "الأجهزة والتثبيت", query: "اجهزة متوافقة تثبيت mac" },
      { label: "خيار (+18)", query: "خيار 18 pin" },
    ],
  },
  ja: {
    title: "ApazPlayer VIP アシスタント",
    online: "オンライン · プラン・MACガイド",
    welcome:
      "こんにちは！VIPアシスタントです。国別パッケージ、柔軟なプラン（1・3・6・12ヶ月）、対応デバイス、MACアドレスでの有効化について何でもお尋ねください。",
    fallback:
      "正確な回答が見つかりませんでした。上の「サポートチケット」タブからチームに直接ご連絡いただければ、当日中にご返信いたします！",
    chips: [
      { label: "1〜12ヶ月プラン", query: "プラン 1ヶ月 3ヶ月 6ヶ月 1年" },
      { label: "料金・ワールドパック", query: "料金 価格 1ヶ月 3ヶ月 6ヶ月 1年 ワールド" },
      { label: "有効化までの時間", query: "有効化 時間 いつ" },
      { label: "チャンネル・VOD", query: "チャンネル netflix disney vod" },
      { label: "対応デバイス・設定", query: "デバイス 対応 設定 mac" },
      { label: "アダルトオプション (+18)", query: "アダルト 18 pin" },
    ],
  },
  zh: {
    title: "ApazPlayer VIP 助手",
    online: "在线 · 套餐与 MAC 指南",
    welcome:
      "您好！我是您的 VIP 助手。欢迎咨询各国频道套餐、灵活订阅方案（1、3、6 或 12 个月）、设备兼容性或 MAC 地址激活相关问题。",
    fallback:
      "我暂时无法提供确切答案——请点击上方的「支持工单」直接联系我们的团队，我们会在当天回复您！",
    chips: [
      { label: "1 至 12 个月套餐", query: "套餐 1个月 3个月 6个月 1年 无合约" },
      { label: "价格与全球全包", query: "价格 费用 1个月 3个月 6个月 1年 全球" },
      { label: "激活所需时间", query: "激活 时间 多久" },
      { label: "频道与 Netflix/VOD", query: "频道 netflix disney vod 包含" },
      { label: "兼容设备与安装", query: "设备 兼容 安装 mac" },
      { label: "成人选项 (+18)", query: "成人 选项 18 pin" },
    ],
  },
  ru: {
    title: "VIP-ассистент ApazPlayer",
    online: "Онлайн · Гид по тарифам и MAC",
    welcome:
      "Здравствуйте! Я ваш VIP-ассистент. Спросите меня о пакетах по странам, гибких тарифах (1, 3, 6 или 12 месяцев), совместимости устройств или активации по MAC-адресу.",
    fallback:
      "У меня нет точного ответа — откройте вкладку «Тикет в поддержку» выше, чтобы написать нашей команде напрямую, мы ответим в тот же день!",
    chips: [
      { label: "Тарифы от 1 до 12 мес.", query: "тарифы 1 месяц 3 месяца 6 месяцев 1 год без обязательств" },
      { label: "Цены и пакет Весь мир", query: "цена стоимость 1 месяц 3 месяца 6 месяцев 1 год мир" },
      { label: "Срок активации", query: "активация время сколько ждать" },
      { label: "Каналы и Netflix/VOD", query: "каналы netflix disney vod включено" },
      { label: "Устройства и установка", query: "устройства совместимость установка mac" },
      { label: "Опция для взрослых (18+)", query: "взрослые опция 18 pin" },
    ],
  },
  de: {
    title: "ApazPlayer VIP-Assistent",
    online: "Online · Tarife & MAC-Leitfaden",
    welcome:
      "Hallo! Ich bin dein VIP-Assistent. Frag mich alles über unsere Länderpakete, flexible Laufzeiten (1, 3, 6 oder 12 Monate), kompatible Geräte oder die MAC-Aktivierung.",
    fallback:
      "Dazu habe ich keine genaue Antwort — wechsle oben zum Tab „Support-Ticket“, um unserem Team direkt zu schreiben. Wir antworten noch am selben Tag!",
    chips: [
      { label: "Tarife 1 bis 12 Monate", query: "tarife 1 monat 3 monate 6 monate 1 jahr ohne bindung" },
      { label: "Preise & Welt-Paket", query: "preise kosten 1 monat 3 monate 6 monate 1 jahr welt" },
      { label: "Aktivierungsdauer", query: "aktivierung dauer wie lange zeit" },
      { label: "Sender & Netflix/VOD", query: "sender netflix disney vod inklusive" },
      { label: "Geräte & Einrichtung", query: "geraete kompatibel installation mac" },
      { label: "Erwachsenen-Option (+18)", query: "erwachsene option 18 pin" },
    ],
  },
  it: {
    title: "Assistente VIP ApazPlayer",
    online: "Online · Guida Piani & MAC",
    welcome:
      "Ciao! Sono il tuo assistente VIP. Chiedimi tutto sui pacchetti per Paese, i piani flessibili (1, 3, 6 o 12 mesi), la compatibilità dei dispositivi o l'attivazione tramite indirizzo MAC.",
    fallback:
      "Non ho la risposta esatta: apri la scheda «Ticket Supporto» qui sopra per scrivere direttamente al nostro team, rispondiamo in giornata!",
    chips: [
      { label: "Piani 3, 6 e 12 mesi", query: "piani 3 mesi 6 mesi 1 anno senza vincoli" },
      { label: "Prezzi Pass VIP", query: "prezzi costi 3 mesi 6 mesi 1 anno" },
      { label: "Tempo di attivazione", query: "tempo attivazione quanto ci vuole" },
      { label: "Canali e Netflix/VOD", query: "canali netflix disney vod inclusi" },
      { label: "Dispositivi e Installazione", query: "dispositivi compatibili installazione mac" },
      { label: "Opzione Adulti (+18)", query: "opzione adulti 18 pin" },
    ],
  },
  nl: {
    title: "ApazPlayer VIP-assistent",
    online: "Online · Abonnementen & MAC-gids",
    welcome:
      "Hallo! Ik ben je VIP-assistent. Stel me al je vragen over onze landenpakketten, flexibele looptijden (1, 3, 6 of 12 maanden), compatibiliteit of activering op je MAC-adres.",
    fallback:
      "Ik heb daar geen exact antwoord op — open het tabblad 'Supportticket' hierboven om rechtstreeks contact op te nemen met ons team, we reageren dezelfde dag nog!",
    chips: [
      { label: "Pakketten 1 t/m 12 maanden", query: "pakketten 1 maand 3 maanden 6 maanden 1 jaar vrijblijvend" },
      { label: "Prijzen & Wereldpakket", query: "prijzen kosten 1 maand 3 maanden 6 maanden 1 jaar wereld" },
      { label: "Activatietijd", query: "activatie tijd hoe lang duurt" },
      { label: "Zenders & Netflix/VOD", query: "zenders netflix disney vod inbegrepen" },
      { label: "Apparaten & Installatie", query: "apparaten compatibel installatie mac" },
      { label: "18+-optie", query: "volwassenen optie 18 pin" },
    ],
  },
  pl: {
    title: "Asystent VIP ApazPlayer",
    online: "Online · Pakiety i przewodnik MAC",
    welcome:
      "Cześć! Jestem Twoim asystentem VIP. Zapytaj o pakiety krajowe, elastyczne plany (1, 3, 6 lub 12 miesięcy), zgodność urządzeń lub aktywację po adresie MAC.",
    fallback:
      "Nie mam dokładnej odpowiedzi — otwórz zakładkę «Zgłoszenie» powyżej, aby napisać bezpośrednio do naszego zespołu, odpowiadamy tego samego dnia!",
    chips: [
      { label: "Plany 1–12 miesięcy", query: "plany 1 miesiąc 3 miesiące 6 miesięcy 1 rok bez zobowiązań" },
      { label: "Ceny i pakiet Świat", query: "ceny koszt 1 miesiąc 3 miesiące 6 miesięcy 1 rok świat" },
      { label: "Czas aktywacji", query: "czas aktywacji jak długo trwa" },
      { label: "Kanały i Netflix/VOD", query: "kanały netflix disney vod w zestawie" },
      { label: "Urządzenia i instalacja", query: "urządzenia kompatybilne instalacja mac" },
      { label: "Opcja 18+", query: "opcja dorośli 18 pin" },
    ],
  },
  tr: {
    title: "ApazPlayer VIP Asistanı",
    online: "Çevrimiçi · Paketler ve MAC rehberi",
    welcome:
      "Merhaba! Ben VIP asistanınızım. Ülke paketleri, esnek süreler (1, 3, 6 veya 12 ay), cihaz uyumluluğu veya MAC adresiyle aktivasyon hakkında her şeyi sorabilirsiniz.",
    fallback:
      "Bunun için kesin bir yanıtım yok — ekibimize doğrudan yazmak için yukarıdaki «Destek Talebi» sekmesini açın, aynı gün içinde yanıt veriyoruz!",
    chips: [
      { label: "1–12 aylık planlar", query: "planlar 1 ay 3 ay 6 ay 1 yıl taahhütsüz" },
      { label: "Fiyatlar ve Dünya paketi", query: "fiyatlar ücret 1 ay 3 ay 6 ay 1 yıl dünya" },
      { label: "Aktivasyon süresi", query: "aktivasyon süresi ne kadar sürer" },
      { label: "Kanallar ve Netflix/VOD", query: "kanallar netflix disney vod dahil" },
      { label: "Cihazlar ve kurulum", query: "cihazlar uyumlu kurulum mac" },
      { label: "+18 seçeneği", query: "yetişkin seçeneği 18 pin" },
    ],
  },
};

export const VIP_QA_ITEMS: VipQaItem[] = [
  {
    keywords: ["essai", "24h", "gratuit", "test", "trial", "free", "prueba", "gratis", "teste", "تجربة", "مجانا", "1 mois", "1 month", "1 mes", "engagement", "commitment", "1个月", "试用", "无合约", "套餐", "1 месяц", "тест", "пробный", "без обязательств", "тарифы"],
    reply: {
      fr: "Nous ne proposons plus d'essai 24 h : nos Pass VIP sont disponibles en 1 mois, 3 mois, 6 mois ou 1 an, en paiement unique sans engagement ni renouvellement automatique. Activation dans la journée par notre équipe (7j/7) et vous bénéficiez d'une garantie 14 jours.",
      en: "We no longer offer a 24h trial: our VIP Passes are available in 3, 6, or 12-month plans as a one-time payment with no commitment or auto-renewal. Nothing is charged before our team activates your Pass (7/7), and every Pass includes a 14-day guarantee.",
      es: "Ya no ofrecemos prueba de 24 h: nuestros Pases VIP están disponibles en 3, 6 o 12 meses en pago único sin compromiso ni renovación automática. No se cobra nada antes de la activación (7/7) e incluyen garantía de 14 días.",
      pt: "Não oferecemos mais teste de 24 h: os nossos Passes VIP estão disponíveis em 3, 6 ou 12 meses em pagamento único sem fidelização nem renovação automática. Nada é cobrado antes da ativação (7/7) e incluem garantia de 14 dias.",
      ar: "لم نعد نوفر تجربة 24 ساعة: باقات VIP متاحة لمدة 3 أشهر أو 6 أشهر أو سنة واحدة بدفعة واحدة بدون التزام أو تجديد تلقائي، بدون خصم قبل التفعيل (7/7) ومع ضمان 14 يوماً.",
      ja: "24時間無料お試しは終了しました。VIPパスは3ヶ月・6ヶ月・1年の買い切りプラン（自動更新なし）をご用意しています。有効化まで請求は発生せず（毎日対応）、14日間保証付きです。",
      zh: "我们不再提供 24 小时免费试用：VIP 通行证提供 3 个月、6 个月和 1 年方案，一次性付费无自动续费，团队 7/7 激活前不扣款，并享 14 天保障。",
      ru: "Пробный период 24 ч больше не предоставляется: VIP-пропуска доступны на 3, 6 или 12 месяцев с разовой оплатой без автопродления. Списание происходит только после активации (7/7), действует гарантия 14 дней.",
      de: "Wir bieten keinen 24-Stunden-Test mehr an: Unsere VIP-Pässe sind für 3, 6 oder 12 Monate als Einmalzahlung ohne automatische Verlängerung verfügbar. Vor der Aktivierung (7/7) wird nichts abgebucht, inklusive 14-Tage-Garantie.",
      it: "Non offriamo più la prova gratuita di 24 h: i nostri Pass VIP sono disponibili per 3, 6 o 12 mesi con pagamento unico senza rinnovo automatico. Nessun addebito prima dell'attivazione (7/7) e garanzia di 14 giorni inclusa.",
      nl: "We bieden geen gratis 24-uursproef meer aan: onze VIP-passen zijn beschikbaar voor 3, 6 of 12 maanden als eenmalige betaling zonder automatische verlenging. Er wordt niets afgeschreven vóór activatie (7/7), inclusief 14 dagen garantie.",
      pl: "Nie oferujemy już 24-godzinnego testu: nasze pakiety VIP Pass są dostępne na 3, 6 lub 12 miesięcy jako jednorazowa płatność bez automatycznego odnawiania. Przed aktywacją (7/7) nie pobieramy żadnej opłaty i zapewniamy 14-dniową gwarancję.",
      tr: "Artık 24 saatlik deneme sunmuyoruz: VIP Pass paketlerimiz otomatik yenileme olmadan tek seferlik ödeme ile 3, 6 veya 12 aylık olarak sunuluyor. Aktivasyondan önce (7/7) ücret alınmaz ve 14 gün garanti dahildir.",
    },
  },
  {
    keywords: ["prix", "tarif", "combien", "cout", "3 mois", "6 mois", "1 an", "monde", "world", "international", "price", "cost", "precio", "preco", "اسعار", "سعر", "料金", "価格", "ワールド", "价格", "费用", "全球", "3个月", "6个月", "1年", "цена", "стоимость", "мир", "3 месяца", "6 месяцев", "1 год"],
    reply: {
      fr: "Nos Pass VIP sont en paiement unique, zéro renouvellement automatique : 3 mois, 6 mois ou 1 an. Tous les tarifs exacts s'affichent directement dans la section Pass VIP de votre espace membre.",
      en: "All our VIP Passes are one-time payments with zero auto-renewal: 3 months, 6 months, or 1 year. Exact pricing is displayed directly in the VIP Pass section of your member area.",
      es: "Todos nuestros Pases VIP son de pago único sin renovación automática: 3, 6 o 12 meses. Los precios exactos aparecen directamente en la sección Pase VIP de tu espacio miembro.",
      pt: "Todos os nossos Passes VIP são de pagamento único sem renovação automática: 3, 6 ou 12 meses. Os preços exatos aparecem diretamente na secção Passe VIP da sua área de membro.",
      ar: "جميع باقات VIP بدفعة واحدة وبدون تجديد تلقائي: 3 أشهر، 6 أشهر أو سنة. تظهر الأسعار الدقيقة مباشرة في قسم باقات VIP في مساحتك الخاصة.",
      ja: "すべてのVIPパスは自動更新なしの買い切り決済です：3ヶ月、6ヶ月、1年。正確な料金はメンバーエリアのVIPパスセクションに表示されます。",
      zh: "所有 VIP 通行证均为一次性付费、绝不自动续费：3 个月、6 个月或 1 年。准确价格直接显示在会员专区的 VIP 通行证板块。",
      ru: "Все VIP-пропуска — это разовый платёж без автопродления: 3, 6 или 12 месяцев. Точные цены отображаются в разделе VIP-пропусков вашего личного кабинета.",
      de: "Alle VIP-Pässe sind Einmalzahlungen ohne automatische Verlängerung: 3, 6 oder 12 Monate. Die genauen Preise stehen direkt im VIP-Pass-Bereich deines Mitgliederbereichs.",
      it: "Tutti i nostri Pass VIP prevedono un pagamento unico senza rinnovo automatico: 3, 6 o 12 mesi. I prezzi esatti sono visibili direttamente nella sezione Pass VIP della tua area membri.",
      nl: "Al onze pakketten zijn eenmalige betalingen zonder automatische verlenging: 1, 3, 6 of 12 maanden (Landenpakket of Internationaal Full Wereldpakket). De exacte prijzen worden direct in Stap 2 weergegeven zodra je een pakket kiest.",
      pl: "Wszystkie nasze pakiety VIP Pass to płatność jednorazowa bez automatycznego odnawiania: 3, 6 lub 12 miesięcy. Dokładne ceny są widoczne bezpośrednio w sekcji VIP Pass w Twojej strefie członkowskiej.",
      tr: "Tüm VIP Pass paketlerimiz otomatik yenileme olmadan tek seferlik ödemedir: 3, 6 veya 12 ay. Kesin fiyatlar üye alanınızdaki VIP Pass bölümünde doğrudan gösterilir.",
    },
  },
  {
    keywords: ["delai", "temps", "rapide", "quand", "heure", "jour", "activer", "activation", "how long", "time", "delay", "cuando", "tarda", "prazo", "مدة", "وقت", "有効化", "時間", "いつ", "激活", "时间", "多久", "активация", "время", "сколько", "ждать"],
    reply: {
      fr: "Chaque abonnement est configuré sur mesure sur votre adresse MAC par notre équipe (avec votre bouquet pays exact) pour garantir une stabilité optimale. L'activation est assurée dans la journée (souvent en quelques heures) et vous recevez un e-mail dès que tout est prêt : il vous suffira de redémarrer ApazPlayer !",
      en: "Every subscription is personally configured on your MAC address by our team with your exact country bouquet for optimal stability. Activation is guaranteed the same day (often within a few hours), and we email you as soon as it's ready — just restart ApazPlayer!",
      es: "Cada suscripción se configura manualmente en tu dirección MAC por nuestro equipo para garantizar la máxima estabilidad. La activación se realiza en el mismo día (a menudo en pocas horas) y recibirás un correo en cuanto esté lista.",
      pt: "Cada assinatura é configurada pessoalmente no seu endereço MAC pela nossa equipe para estabilidade máxima. A ativação é feita no mesmo dia (muitas vezes em poucas horas) e você recebe um e-mail assim que estiver pronto.",
      ar: "يتم إعداد كل اشتراك يدوياً على عنوان MAC الخاص بك من طرف فريقنا لضمان أعلى ثبات. التفعيل مضمون خلال نفس اليوم (وغالباً خلال ساعات قليلة) وسنرسل لك بريداً فور جاهزيته.",
      ja: "最適な安定性を保つため、すべてのサブスクリプションはチームがお客様のMACアドレスに個別に設定します。当日中（通常数時間以内）に有効化され、完了次第メールでお知らせしますので、ApazPlayerを再起動するだけでご利用いただけます！",
      zh: "为确保最佳稳定性，每份订阅均由我们的团队在您的 MAC 地址上专属配置您所选的国家/地区套餐。我们保证当天激活（通常仅需数小时），就绪后会立即发邮件通知您，重启 ApazPlayer 即可观看！",
      ru: "Для максимальной стабильности каждая подписка настраивается нашей командой индивидуально под ваш MAC-адрес и выбранный пакет. Активация выполняется в тот же день (обычно за несколько часов), и вы получите письмо — достаточно просто перезапустить ApazPlayer!",
      de: "Für maximale Stabilität wird jedes Abonnement individuell von unserem Team für deine MAC-Adresse und dein gewähltes Länderpaket eingerichtet. Die Aktivierung erfolgt noch am selben Tag (meist innerhalb weniger Stunden) und du erhältst eine E-Mail — starte ApazPlayer danach einfach neu!",
      it: "Per garantire la massima stabilità, ogni abbonamento viene configurato manualmente dal nostro team sul tuo indirizzo MAC con il pacchetto Paese scelto. L'attivazione avviene in giornata (spesso in poche ore) e riceverai un'email appena è pronto: ti basterà riavviare ApazPlayer!",
      nl: "Voor optimale stabiliteit wordt elk abonnement handmatig door ons team op jouw MAC-adres ingesteld met het gekozen landenpakket. Activering gebeurt dezelfde dag nog (vaak binnen enkele uren) en je ontvangt een e-mail zodra alles klaarstaat — herstart ApazPlayer daarna gewoon!",
      pl: "Dla maksymalnej stabilności każda subskrypcja jest konfigurowana ręcznie przez nasz zespół na Twoim adresie MAC z wybranym pakietem krajowym. Aktywacja następuje tego samego dnia (zwykle w ciągu kilku godzin) i otrzymasz e-mail, gdy wszystko będzie gotowe — wystarczy uruchomić ponownie ApazPlayer!",
      tr: "En yüksek kararlılık için her abonelik ekibimiz tarafından seçtiğiniz ülke paketiyle MAC adresinize özel olarak yapılandırılır. Aktivasyon aynı gün (genellikle birkaç saat içinde) tamamlanır ve hazır olduğunda e-posta alırsınız — ardından ApazPlayer'ı yeniden başlatmanız yeterlidir!",
    },
  },
  {
    keywords: ["chaine", "netflix", "disney", "prime", "apple", "hbo", "canal", "bein", "sport", "vod", "film", "serie", "bouquet", "channel", "canales", "canais", "قنوات", "チャンネル", "频道", "电影", "剧集", "каналы", "фильмы", "сериалы", "спорт"],
    reply: {
      fr: "Chaque bouquet pays inclut toutes les chaînes locales populaires (Généralistes, Sports PPV, Cinéma, Infos, Jeunesse) en 4K/8K ainsi que les catalogues VOD complets (Netflix, Disney+, Prime Video, Apple TV+, HBO Max, Paramount+, Crunchyroll…). Vous pouvez rechercher n'importe quelle chaîne directement dans la barre de recherche de cette page !",
      en: "Every country bouquet includes all popular local channels (General, Live Sports & PPV, Cinema, News, Kids) in 4K/8K plus full VOD libraries (Netflix, Disney+, Prime Video, Apple TV+, HBO Max, Paramount+, Crunchyroll…). Use the search bar on this page to find any channel!",
      es: "Cada paquete de país incluye los canales locales más vistos (Deportes, Cine, Noticias, Infantil) en 4K/8K y las bibliotecas VOD (Netflix, Disney+, Prime Video, Apple TV+, HBO Max, Paramount+…). Usa el buscador de esta página para encontrar cualquier canal.",
      pt: "Cada pacote inclui os canais locais mais assistidos (Esportes, Cinema, Notícias, Infantil) em 4K/8K e as bibliotecas VOD (Netflix, Disney+, Prime Video, Apple TV+, HBO Max, Paramount+…). Use a busca desta página para conferir qualquer canal.",
      ar: "تشمل كل باقة أشهر القنوات المحلية والرياضية (4K/8K) بالإضافة إلى مكتبات VOD الكاملة (Netflix و Disney+ و Prime Video و Apple TV+ و HBO Max و Paramount+…). يمكنك البحث عن أي قناة مباشرة في شريط البحث بهذه الصفحة.",
      ja: "各国パッケージには人気のローカルチャンネル（総合・スポーツPPV・映画・ニュース・キッズ）の4K/8K配信に加え、豊富なVODカタログが含まれます。このページの検索バーからチャンネルを検索できます！",
      zh: "每个国家/地区套餐均包含当地热门电视频道（综合、体育 PPV、影院、新闻、少儿）4K/8K 直播，以及完整点播片库（Netflix、Disney+、Prime Video、Apple TV+、HBO Max、Paramount+、Crunchyroll 等）。您可以直接在本页搜索栏中查找任意频道！",
      ru: "Каждый региональный пакет включает все популярные локальные каналы (общие, спорт PPV, кино, новости, детские) в 4K/8K, а также полные VOD-библиотеки (Netflix, Disney+, Prime Video, Apple TV+, HBO Max, Paramount+, Crunchyroll и др.). Воспользуйтесь поиском на этой странице, чтобы найти любой канал!",
      de: "Jedes Länderpaket enthält alle beliebten lokalen Sender (Vollprogramm, Live-Sport & PPV, Kino, Nachrichten, Kinder) in 4K/8K sowie vollständige VOD-Bibliotheken (Netflix, Disney+, Prime Video, Apple TV+, HBO Max, Paramount+, Crunchyroll…). Nutze die Suchleiste auf dieser Seite, um jeden Sender zu finden!",
      it: "Ogni pacchetto Paese include tutti i canali locali più popolari (Generalisti, Sport PPV, Cinema, News, Bambini) in 4K/8K e i cataloghi VOD completi (Netflix, Disney+, Prime Video, Apple TV+, HBO Max, Paramount+, Crunchyroll…). Usa la barra di ricerca su questa pagina per trovare qualsiasi canale!",
      nl: "Elk landenpakket bevat alle populaire lokale zenders (Algemeen, Live Sport & PPV, Film, Nieuws, Kinderen) in 4K/8K plus volledige VOD-bibliotheken (Netflix, Disney+, Prime Video, Apple TV+, HBO Max, Paramount+, Crunchyroll…). Gebruik de zoekbalk op deze pagina om elke zender te vinden!",
      pl: "Każdy pakiet krajowy obejmuje najpopularniejsze kanały lokalne (ogólne, sport na żywo i PPV, film, wiadomości, dla dzieci) w 4K/8K oraz pełne biblioteki VOD (Netflix, Disney+, Prime Video, Apple TV+, HBO Max, Paramount+, Crunchyroll…). Użyj wyszukiwarki na tej stronie, aby znaleźć dowolny kanał!",
      tr: "Her ülke paketi popüler yerel kanalları (Genel, Canlı Spor ve PPV, Sinema, Haber, Çocuk) 4K/8K kalitesinde ve eksiksiz VOD kütüphanelerini (Netflix, Disney+, Prime Video, Apple TV+, HBO Max, Paramount+, Crunchyroll…) içerir. Herhangi bir kanalı bulmak için bu sayfadaki arama çubuğunu kullanın!",
    },
  },
  {
    keywords: ["appareil", "compatible", "tv", "samsung", "lg", "android", "fire", "ps5", "pc", "mac", "iphone", "apple tv", "install", "installer", "mise en place", "device", "setup", "dispositivo", "aparelho", "اجهزة", "تثبيت", "デバイス", "対応", "設定", "设备", "兼容", "安装", "устройства", "совместимость", "установка"],
    reply: {
      fr: "ApazPlayer fonctionne sur Smart TV Samsung (Tizen) & LG (webOS), Android TV / Google TV / Fire Stick, PlayStation 5, PC Windows, macOS, Apple TV et mobile.\nMise en place en 3 étapes :\n1. Ouvrez ApazPlayer sur votre écran : votre adresse MAC (ex: AA:BB:CC:DD:EE:FF) s'affiche.\n2. Renseignez-la dans le formulaire de cette page.\n3. Dès réception de notre e-mail de confirmation dans la journée, relancez l'app : tout est chargé automatiquement !",
      en: "ApazPlayer works on Samsung (Tizen) & LG (webOS) Smart TVs, Android TV / Google TV / Fire Stick, PlayStation 5, Windows PC, macOS, Apple TV & mobile.\n3-step setup:\n1. Open ApazPlayer on your screen to see your MAC address (e.g. AA:BB:CC:DD:EE:FF).\n2. Enter it in the form on this page.\n3. Once you receive our same-day confirmation email, restart the app — everything loads automatically!",
      es: "ApazPlayer funciona en Smart TV Samsung y LG, Android TV / Fire Stick, PlayStation 5, PC Windows, macOS, Apple TV y móvil.\nInstalación en 3 pasos: abre ApazPlayer para ver tu MAC, introdúcela en el formulario de esta página y reinicia la app cuando recibas nuestro correo de activación.",
      pt: "O ApazPlayer funciona em Smart TVs Samsung e LG, Android TV / Fire Stick, PlayStation 5, Windows, macOS, Apple TV e celular.\nConfiguração em 3 passos: abra o ApazPlayer para ver seu MAC, preencha o formulário nesta página e reinicie o app após nosso e-mail de confirmação.",
      ar: "يعمل ApazPlayer على تلفزيونات Samsung و LG الذكية و Android TV و Fire Stick و PS5 و Windows و macOS و Apple TV والهواتف.\nالخطوات: افتح التطبيق لترى عنوان MAC، أدخله في النموذج بهذه الصفحة، ثم أعد تشغيل التطبيق بعد استلام بريد التفعيل.",
      ja: "ApazPlayerはSamsung (Tizen) / LG (webOS) スマートTV、Android TV / Google TV / Fire Stick、PlayStation 5、Windows PC、macOS、Apple TV、スマホに対応しています。\n3ステップ設定：アプリでMACアドレスを確認し、このページのフォームに入力。当日中に届く確認メール後にアプリを再起動すると自動読み込みされます！",
      zh: "ApazPlayer 支持三星（Tizen）与 LG（webOS）智能电视、Android TV / Google TV / Fire Stick、PlayStation 5、Windows 电脑、macOS、Apple TV 及手机。\n3 步快速配置：\n1. 在屏幕上打开 ApazPlayer 查看您的 MAC 地址（如 AA:BB:CC:DD:EE:FF）。\n2. 在本页表单中填写该 MAC 地址。\n3. 当天收到激活确认邮件后重启应用，频道与片库将自动加载！",
      ru: "ApazPlayer работает на Smart TV Samsung (Tizen) и LG (webOS), Android TV / Google TV / Fire Stick, PlayStation 5, ПК Windows, macOS, Apple TV и смартфонах.\nНастройка за 3 шага:\n1. Откройте ApazPlayer на экране, чтобы увидеть ваш MAC-адрес (напр. AA:BB:CC:DD:EE:FF).\n2. Введите его в форму на этой странице.\n3. Получив письмо о подтверждении активации в тот же день, перезапустите приложение — всё загрузится автоматически!",
      de: "ApazPlayer läuft auf Samsung (Tizen) & LG (webOS) Smart TVs, Android TV / Google TV / Fire Stick, PlayStation 5, Windows PC, macOS, Apple TV und Mobilgeräten.\nEinrichtung in 3 Schritten:\n1. Öffne ApazPlayer auf deinem Bildschirm, um deine MAC-Adresse (z. B. AA:BB:CC:DD:EE:FF) zu sehen.\n2. Gib sie in das Formular auf dieser Seite ein.\n3. Sobald du noch am selben Tag unsere Bestätigungs-E-Mail erhältst, starte die App neu — alles wird automatisch geladen!",
      it: "ApazPlayer funziona su Smart TV Samsung (Tizen) e LG (webOS), Android TV / Google TV / Fire Stick, PlayStation 5, PC Windows, macOS, Apple TV e smartphone.\nConfigurazione in 3 passaggi:\n1. Apri ApazPlayer sullo schermo per visualizzare il tuo indirizzo MAC (es. AA:BB:CC:DD:EE:FF).\n2. Inseriscilo nel modulo su questa pagina.\n3. Non appena ricevi la nostra email di conferma in giornata, riavvia l'app: tutto si caricherà automaticamente!",
      nl: "ApazPlayer werkt op Samsung (Tizen) & LG (webOS) Smart TV's, Android TV / Google TV / Fire Stick, PlayStation 5, Windows PC, macOS, Apple TV en mobiel.\nInstellen in 3 stappen:\n1. Open ApazPlayer op je scherm om je MAC-adres (bijv. AA:BB:CC:DD:EE:FF) te zien.\n2. Vul het in op het formulier op deze pagina.\n3. Zodra je dezelfde dag onze bevestigingsmail ontvangt, herstart je de app — alles wordt automatisch geladen!",
      pl: "ApazPlayer działa na Smart TV Samsung (Tizen) i LG (webOS), Android TV / Google TV / Fire Stick, PlayStation 5, Windows, macOS, Apple TV i telefonach.\nKonfiguracja w 3 krokach:\n1. Otwórz ApazPlayer, aby zobaczyć swój adres MAC (np. AA:BB:CC:DD:EE:FF).\n2. Wpisz go w formularzu na tej stronie.\n3. Po otrzymaniu e-maila potwierdzającego tego samego dnia uruchom ponownie aplikację — wszystko załaduje się automatycznie!",
      tr: "ApazPlayer; Samsung (Tizen) ve LG (webOS) Smart TV'lerde, Android TV / Google TV / Fire Stick, PlayStation 5, Windows PC, macOS, Apple TV ve mobilde çalışır.\n3 adımda kurulum:\n1. MAC adresinizi (ör. AA:BB:CC:DD:EE:FF) görmek için ApazPlayer'ı açın.\n2. Bu sayfadaki forma girin.\n3. Aynı gün onay e-postamızı aldığınızda uygulamayı yeniden başlatın — her şey otomatik yüklenecektir!",
    },
  },
  {
    keywords: ["adulte", "adult", "18", "+18", "pin", "parental", "enfant", "famille", "adulto", "خاصة", "アダルト", "成人", "家长", "взрослые", "родительский"],
    reply: {
      fr: "Par défaut, tous nos bouquets sont 100 % familiaux (sans contenu adulte). Si vous le souhaitez, vous pouvez cocher l'Option Adulte (+18) avant de valider (+11,99 € pour 6 mois ou +19,99 € pour 1 an). Elle peut être verrouillée par code PIN parental dans ApazPlayer.",
      en: "By default, all bouquets are 100% family-safe (no adult content). If you wish, you can toggle the optional Adult (18+) add-on (+€11.99 for 6 months or +€19.99 for 1 year), which can be locked with a parental PIN inside ApazPlayer.",
      es: "Por defecto, todos los paquetes son 100 % familiares. Si lo deseas, puedes activar la Opción Adultos (+18) por +11,99 € (6 meses) o +19,99 € (1 año), protegible con PIN parental en ApazPlayer.",
      pt: "Por padrão, todos os pacotes são 100% familiares. Se quiser, você pode marcar a Opção Adulto (+18) por +11,99 € (6 meses) ou +19,99 € (1 ano), protegida por PIN parental no ApazPlayer.",
      ar: "بشكل افتراضي جميع الباقات عائلية 100%. يمكنك تفعيل خيار (+18) اختيارياً (+11,99 € لـ 6 أشهر أو +19,99 € لسنة) مع إمكانية قفله برمز PIN عائلي داخل التطبيق.",
      ja: "標準ではすべてのパッケージがファミリー向け（アダルトなし）です。ご希望の場合は注文前にアダルトオプション（+18）を追加でき、ApazPlayer内のペアレンタルPINでロックすることも可能です。",
      zh: "默认情况下，所有套餐均为 100% 家庭安全内容（不含成人内容）。如有需要，您可在确认前勾选成人附加选项（+18，6 个月 +11.99 € 或 1 年 +19.99 €），并可在 ApazPlayer 内设置家长 PIN 码锁定。",
      ru: "По умолчанию все пакеты на 100% семейные (без контента для взрослых). При желании вы можете добавить опцию «Для взрослых (18+)» (+11,99 € за 6 мес. или +19,99 € за 1 год) и защитить её родительским PIN-кодом в ApazPlayer.",
      de: "Standardmäßig sind alle Pakete 100 % familienfreundlich (ohne Erwachseneninhalte). Auf Wunsch kannst du die optionale Erwachsenen-Option (+18) hinzufügen (+11,99 € für 6 Monate oder +19,99 € für 1 Jahr), die in ApazPlayer mit einer Jugendschutz-PIN gesperrt werden kann.",
      it: "Per impostazione predefinita tutti i pacchetti sono adatti a tutta la famiglia (senza contenuti per adulti). Se vuoi, puoi aggiungere l'opzione Adulti (+18) (+11,99 € per 6 mesi o +19,99 € per 1 anno), proteggibile con un PIN parentale in ApazPlayer.",
      nl: "Standaard zijn alle pakketten 100% gezinsvriendelijk (zonder 18+-content). Indien gewenst kun je de optionele 18+-optie toevoegen (+€11,99 voor 6 maanden of +€19,99 voor 1 jaar), die je in ApazPlayer kunt vergrendelen met een pincode voor ouderlijk toezicht.",
      pl: "Domyślnie wszystkie pakiety są w 100% rodzinne (bez treści dla dorosłych). Jeśli chcesz, możesz włączyć opcjonalny dodatek dla dorosłych (+18) za +11,99 € (6 miesięcy) lub +19,99 € (1 rok), z blokadą PIN kontroli rodzicielskiej w ApazPlayer.",
      tr: "Varsayılan olarak tüm paketler %100 aile dostudur (yetişkin içeriği içermez). İsterseniz isteğe bağlı Yetişkin (+18) eklentisini (+11,99 € 6 ay veya +19,99 € 1 yıl) ekleyebilir ve ApazPlayer içinde ebeveyn PIN'iyle kilitleyebilirsiniz.",
    },
  },
  {
    keywords: ["paiement", "payer", "stripe", "carte", "paypal", "renouvellement", "engagement", "payment", "card", "pago", "pagamento", "دفع", "支払い", "決済", "支付", "付款", "续费", "оплата", "карта", "продление"],
    reply: {
      fr: "Lorsque vous validez votre demande (3 mois, 6 mois ou 1 an), elle est envoyée directement par message à notre équipe support. Il n'y a aucun prélèvement automatique ni engagement : notre équipe vous répond directement dans l'onglet Messages pour finaliser votre activation.",
      en: "When you submit your request (3, 6 or 12 months), it is sent directly as a message to our support team. There is zero auto-renewal or commitment: our team replies directly in your Messages tab to finalize your activation.",
      es: "Cuando envías tu solicitud (3, 6 o 12 meses), se transmite directamente por mensaje a nuestro equipo de soporte. Sin renovación automática ni compromiso: nuestro equipo te responde directamente en la pestaña Mensajes.",
      pt: "Ao enviar seu pedido (3, 6 ou 12 meses), ele é encaminhado diretamente por mensagem à nossa equipe de suporte. Sem renovação automática nem compromisso: nossa equipe responde diretamente na aba Mensagens.",
      ar: "عند إرسال طلبك (3 أشهر، 6 أشهر أو سنة)، يتم إرساله مباشرة كرسالة إلى فريق الدعم لدينا. لا يوجد أي تجديد تلقائي أو التزام: سيتواصل معك فريقنا مباشرة في تبويب الرسائل لإتمام التفعيل.",
      ja: "プラン（3ヶ月・6ヶ月・1年）を選択して送信すると、サポートチームへ直接メッセージとして送信されます。自動更新や継続課金はなく、メッセージタブにてスタッフがご案内いたします。",
      zh: "提交您的申请（3、6 或 12 个月）后，系统会直接将其发送给我们的支持团队。无自动扣费、无合约限制，我们的团队会在「消息」标签页直接回复您以完成激活。",
      ru: "После отправки заявки (3, 6 или 12 месяцев) она напрямую передаётся нашей службе поддержки. Никаких автосписаний и обязательств: команда ответит вам прямо во вкладке «Сообщения» для завершения активации.",
      de: "Wenn du deine Anfrage (3, 6 oder 12 Monate) absendest, geht sie direkt als Nachricht an unser Support-Team. Es gibt keine automatische Abbuchung und keine Bindung: Unser Team antwortet dir direkt im Tab „Nachrichten“, um deine Aktivierung abzuschließen.",
      it: "Quando invii la tua richiesta (3, 6 o 12 mesi), viene inoltrata direttamente come messaggio al nostro team di supporto. Nessun rinnovo automatico né vincolo: il nostro team ti risponderà direttamente nella scheda Messaggi per completare l'attivazione.",
      nl: "Wanneer je je aanvraag (3, 6 of 12 maanden) verstuurt, wordt deze rechtstreeks als bericht naar ons supportteam verzonden. Geen automatische incasso of verplichtingen: ons team reageert direct in het tabblad Berichten om je activering af te ronden.",
      pl: "Po wysłaniu prośby (3, 6 lub 12 miesięcy) trafia ona bezpośrednio jako wiadomość do naszego zespołu wsparcia. Bez automatycznego odnawiania i zobowiązań: nasz zespół odpowie w zakładce Wiadomości, aby dokończyć aktywację.",
      tr: "Talebinizi (3, 6 veya 12 ay) gönderdiğinizde doğrudan destek ekibimize mesaj olarak iletilir. Otomatik yenileme veya taahhüt yoktur: ekibimiz aktivasyonunuzu tamamlamak için Mesajlar sekmesinden doğrudan yanıt verir.",
    },
  },
  {
    keywords: ["connexion", "internet", "debit", "wifi", "4k", "8k", "coupure", "freeze", "lag", "bug", "changer", "bouquet", "speed", "buffer", "انترنت", "回線", "速度", "网络", "网速", "卡顿", "更换", "интернет", "скорость", "сменить"],
    reply: {
      fr: "Nos serveurs Anti-Freeze assurent une lecture fluide dès 10 Mbps (Full HD) et 20 Mbps (4K/8K). Une connexion Ethernet ou bon Wi-Fi 5 GHz est idéale. Besoin de changer de bouquet pays ou de transférer vers une nouvelle TV ? Notre support 7j/7 s'en occupe gratuitement sur l'offre 1 An !",
      en: "Our Anti-Freeze servers stream smoothly from 10 Mbps (Full HD) and 20 Mbps (4K/8K). Ethernet or strong 5GHz Wi-Fi is recommended. Need to switch country bouquets or transfer to a new TV? Our 7/7 support handles it for free on the 1-Year plan!",
      es: "Nuestros servidores Anti-Freeze funcionan fluidos desde 10 Mbps (Full HD) y 20 Mbps (4K/8K). En el plan de 1 Año el cambio de paquete está incluido gratis vía soporte 7/7.",
      pt: "Nossos servidores Anti-Freeze rodam lisos a partir de 10 Mbps (Full HD) e 20 Mbps (4K/8K). No plano de 1 Ano a troca de pacote é gratuita pelo suporte 7/7.",
      ar: "سيرفرات منع التقطيع تعمل بسلاسة ابتداءً من 10 ميجا لـ Full HD و 20 ميجا لـ 4K/8K. ومع اشتراك السنة يمكنك تغيير باقة الدولة مجاناً عبر الدعم الفني 7/7.",
      ja: "アンチフリーズサーバーにより、10Mbps（Full HD）および20Mbps（4K/8K）から快適に視聴できます。有線LANまたは5GHz Wi-Fiを推奨します。パッケージ変更や機種変更も1年プランなら年中無休サポートが無料で対応します！",
      zh: "我们的防卡顿服务器只需 10 Mbps（全高清）或 20 Mbps（4K/8K）即可流畅播放，推荐使用有线网络或 5GHz Wi-Fi。需要更换国家套餐或转移到新电视？1 年方案享 7 天全天候客服免费办理！",
      ru: "Наши серверы Anti-Freeze обеспечивают плавное воспроизведение от 10 Мбит/с (Full HD) и 20 Мбит/с (4K/8K). Рекомендуем кабель Ethernet или стабильный Wi-Fi 5 ГГц. Нужно сменить пакет страны или перенести на новый ТВ? На годовом тарифе поддержка 7/7 сделает это бесплатно!",
      de: "Unsere Anti-Freeze-Server sorgen für flüssiges Streaming ab 10 Mbit/s (Full HD) und 20 Mbit/s (4K/8K). Ethernet oder stabiles 5-GHz-WLAN wird empfohlen. Du möchtest das Länderpaket wechseln oder auf einen neuen Fernseher umziehen? Im 1-Jahres-Tarif erledigt unser 7/7-Support das kostenlos!",
      it: "I nostri server Anti-Freeze garantiscono uno streaming fluido da 10 Mbps (Full HD) e 20 Mbps (4K/8K). Consigliamo cavo Ethernet o un buon Wi-Fi 5 GHz. Devi cambiare pacchetto Paese o trasferire su una nuova TV? Con il piano annuale il nostro supporto 7/7 lo fa gratis!",
      nl: "Onze Anti-Freeze-servers zorgen voor vloeiende streaming vanaf 10 Mbps (Full HD) en 20 Mbps (4K/8K). Een Ethernet-kabel of sterke 5 GHz wifi wordt aanbevolen. Wil je van landenpakket wisselen of overzetten naar een nieuwe tv? Bij het jaarplan regelt onze 7/7-support dit gratis!",
      pl: "Nasze serwery Anti-Freeze zapewniają płynne odtwarzanie od 10 Mbps (Full HD) i 20 Mbps (4K/8K). Zalecamy kabel Ethernet lub stabilne Wi-Fi 5 GHz. Chcesz zmienić pakiet krajowy lub przenieść na nowy TV? W planie rocznym nasze wsparcie 7/7 zrobi to bezpłatnie!",
      tr: "Anti-Freeze sunucularımız 10 Mbps (Full HD) ve 20 Mbps'den (4K/8K) itibaren akıcı yayın sağlar. Ethernet veya güçlü 5 GHz Wi-Fi önerilir. Ülke paketi değiştirmek veya yeni TV'ye taşımak mı istiyorsunuz? 1 yıllık planda 7/7 desteğimiz bunu ücretsiz yapar!",
    },
  },
];

function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

export function findVipAssistantAnswer(query: string, lang: PanelLang): { text: string } {
  const norm = normalizeText(query);
  let bestScore = 0;
  let bestItem: VipQaItem | null = null;
  for (const item of VIP_QA_ITEMS) {
    let score = 0;
    for (const kw of item.keywords) {
      if (norm.includes(normalizeText(kw))) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestItem = item;
    }
  }
  if (bestItem && bestScore > 0) {
    return { text: bestItem.reply[lang] ?? bestItem.reply.fr };
  }
  return { text: (VIP_ASSISTANT_UI[lang] ?? VIP_ASSISTANT_UI.fr).fallback };
}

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
      { label: "Formules 1 à 12 mois", query: "formules 1 mois 3 mois 6 mois 1 an sans engagement" },
      { label: "Tarifs & Pack Monde", query: "tarifs prix 1 mois 3 mois 6 mois 1 an monde" },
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
      { label: "1 to 12-Month Plans", query: "1 month 3 months 6 months 1 year no commitment" },
      { label: "Pricing & World Pack", query: "price cost 1 month 3 months 6 months 1 year world" },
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
      { label: "Planes 1 a 12 meses", query: "planes 1 mes 3 meses 6 meses 1 año sin compromiso" },
      { label: "Precios y Pack Mundial", query: "precio tarifas 1 mes 3 meses 6 meses 1 año mundial" },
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
      { label: "Planos de 1 a 12 meses", query: "planos 1 mes 3 meses 6 meses 1 ano sem compromisso" },
      { label: "Preços e Pack Mundial", query: "preco planos 1 mes 3 meses 6 meses 1 ano mundial" },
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
};

export const VIP_QA_ITEMS: VipQaItem[] = [
  {
    keywords: ["essai", "24h", "gratuit", "test", "trial", "free", "prueba", "gratis", "teste", "تجربة", "مجانا", "1 mois", "1 month", "1 mes", "engagement", "commitment", "1个月", "试用", "无合约", "套餐", "1 месяц", "тест", "пробный", "без обязательств", "тарифы"],
    reply: {
      fr: "Pour découvrir le service en toute liberté, nous proposons une formule 1 mois sans engagement ni renouvellement automatique (également disponible en 3 mois, 6 mois ou 1 an). Choisissez votre bouquet pays sur cette page, sélectionnez votre durée et renseignez votre adresse MAC ApazPlayer : notre équipe active votre accès dans la journée.",
      en: "To try the service with zero commitment, we offer a flexible 1-month plan with no auto-renewal (as well as 3, 6 and 12-month plans). Select your country bouquet on this page, pick your duration and enter your ApazPlayer MAC address — our team activates your line the same day.",
      es: "Para probar el servicio sin compromiso, ofrecemos un plan flexible de 1 mes sin renovación automática (además de 3, 6 y 12 meses). Elige tu paquete país en esta página, selecciona tu duración e indica tu MAC de ApazPlayer: activamos tu acceso en el mismo día.",
      pt: "Para experimentar sem compromisso, oferecemos um plano flexível de 1 mês sem renovação automática (além de 3, 6 e 12 meses). Escolha seu pacote país nesta página, selecione a duração e informe seu endereço MAC do ApazPlayer: ativamos no mesmo dia.",
      ar: "لتجربة الخدمة بحرية وبدون التزام، نوفر خطة شهر واحد بدون تجديد تلقائي (بالإضافة إلى 3 أشهر، 6 أشهر أو سنة). اختر باقة دولتك والمدة المناسبة وأدخل عنوان MAC الخاص بك وسيتم التفعيل خلال نفس اليوم.",
      ja: "気軽にお試しいただけるよう、自動更新なしの1ヶ月プラン（および3ヶ月・6ヶ月・1年プラン）をご用意しています。このページで国別パッケージと期間を選び、ApazPlayerのMACアドレスを入力していただければ、当日中に有効化いたします。",
      zh: "为了方便您无忧体验，我们提供无合约、不自动续费的 1 个月灵活方案（同时提供 3 个月、6 个月及 1 年方案）。在本页选择您需要的国家套餐与时长，并填写 ApazPlayer MAC 地址，我们的团队将在当天为您激活。",
      ru: "Чтобы вы могли попробовать сервис без обязательств, мы предлагаем гибкий тариф на 1 месяц без автопродления (а также на 3, 6 и 12 месяцев). Выберите пакет страны на этой странице, укажите срок и свой MAC-адрес ApazPlayer — наша команда активирует доступ в тот же день.",
    },
  },
  {
    keywords: ["prix", "tarif", "combien", "cout", "3 mois", "6 mois", "1 an", "monde", "world", "international", "price", "cost", "precio", "preco", "اسعار", "سعر", "料金", "価格", "ワールド", "价格", "费用", "全球", "3个月", "6个月", "1年", "цена", "стоимость", "мир", "3 месяца", "6 месяцев", "1 год"],
    reply: {
      fr: "Nos formules sont en paiement unique, zéro renouvellement automatique : 1 mois, 3 mois, 6 mois ou 1 an (en Bouquet Pays ou Pack International Full Monde). Tous les tarifs exacts s'affichent directement dans l'étape 2 juste après avoir sélectionné votre bouquet.",
      en: "All our plans are one-time payments with zero auto-renewal: 1 month, 3 months, 6 months or 1 year (Country Bouquet or Worldwide International Full). Exact pricing is displayed directly in Step 2 as soon as you select your bouquet.",
      es: "Todos nuestros planes son de pago único sin renovación automática: 1 mes, 3 meses, 6 meses o 1 año (Paquete País o Internacional Full). Los precios exactos aparecen en el Paso 2 al elegir tu paquete.",
      pt: "Todos os nossos planos são de pagamento único sem renovação automática: 1 mês, 3 meses, 6 meses ou 1 ano (Pacote País ou Internacional Full). Os preços exatos aparecem na Etapa 2 ao escolher seu pacote.",
      ar: "جميع خططنا بدفعة واحدة وبدون تجديد تلقائي: شهر واحد، 3 أشهر، 6 أشهر أو سنة (باقة دولة أو الباقة العالمية الشاملة). تظهر الأسعار الدقيقة مباشرة في الخطوة 2 بعد اختيار الباقة.",
      ja: "すべてのプランは自動更新なしの買い切り決済です：1ヶ月、3ヶ月、6ヶ月、1年（国別パッケージまたはワールドフルパッケージ）。正確な料金はパッケージ選択後のステップ2に表示されます。",
      zh: "我们所有方案均为一次性买断，绝不自动续费：提供 1 个月、3 个月、6 个月或 1 年（国家/地区套餐或全球全包套餐）。选择套餐后，第 2 步将直接显示准确价格。",
      ru: "Все наши тарифы — это разовый платёж без автопродления: 1, 3, 6 или 12 месяцев (пакет конкретной страны или международный пакет «Весь мир»). Точные цены отображаются на Шаге 2 сразу после выбора пакета.",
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
    },
  },
  {
    keywords: ["paiement", "payer", "stripe", "carte", "paypal", "renouvellement", "engagement", "payment", "card", "pago", "pagamento", "دفع", "支払い", "決済", "支付", "付款", "续费", "оплата", "карта", "продление"],
    reply: {
      fr: "Lorsque vous validez votre demande (1 mois, 3 mois, 6 mois ou 1 an), elle est envoyée directement par message à notre équipe support. Il n'y a aucun prélèvement automatique ni engagement : notre équipe vous répond directement dans l'onglet Messages pour finaliser votre activation.",
      en: "When you submit your request (1, 3, 6 or 12 months), it is sent directly as a message to our support team. There is zero auto-renewal or commitment: our team replies directly in your Messages tab to finalize your activation.",
      es: "Cuando envías tu solicitud (1, 3, 6 o 12 meses), se transmite directamente por mensaje a nuestro equipo de soporte. Sin renovación automática ni compromiso: nuestro equipo te responde directamente en la pestaña Mensajes.",
      pt: "Ao enviar seu pedido (1, 3, 6 ou 12 meses), ele é encaminhado diretamente por mensagem à nossa equipe de suporte. Sem renovação automática nem compromisso: nossa equipe responde diretamente na aba Mensagens.",
      ar: "عند إرسال طلبك (شهر، 3 أشهر، 6 أشهر أو سنة)، يتم إرساله مباشرة كرسالة إلى فريق الدعم لدينا. لا يوجد أي تجديد تلقائي أو التزام: سيتواصل معك فريقنا مباشرة في تبويب الرسائل لإتمام التفعيل.",
      ja: "プラン（1ヶ月・3ヶ月・6ヶ月・1年）を選択して送信すると、サポートチームへ直接メッセージとして送信されます。自動更新や継続課金はなく、メッセージタブにてスタッフがご案内いたします。",
      zh: "提交您的申请（1、3、6 或 12 个月）后，系统会直接将其发送给我们的支持团队。无自动扣费、无合约限制，我们的团队会在「消息」标签页直接回复您以完成激活。",
      ru: "После отправки заявки (1, 3, 6 или 12 месяцев) она напрямую передаётся нашей службе поддержки. Никаких автосписаний и обязательств: команда ответит вам прямо во вкладке «Сообщения» для завершения активации.",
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

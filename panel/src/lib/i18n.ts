export type PanelLang = "fr" | "en" | "es" | "pt" | "ar";

export const PANEL_LANGUAGES: ReadonlyArray<{
  code: PanelLang;
  short: string;
  label: string;
  dir: "ltr" | "rtl";
}> = [
  { code: "fr", short: "FR", label: "Français", dir: "ltr" },
  { code: "en", short: "EN", label: "English", dir: "ltr" },
  { code: "es", short: "ES", label: "Español", dir: "ltr" },
  { code: "pt", short: "PT", label: "Português", dir: "ltr" },
  { code: "ar", short: "AR", label: "العربية", dir: "rtl" },
];

export const SUPPORTED_PANEL_LANGS: PanelLang[] = ["fr", "en", "es", "pt", "ar"];

type DictEntry = { en: string; es: string; pt: string; ar: string };

const DICT: Record<string, DictEntry> = {
  // Header & Nav
  "Portail Client": { en: "Client Portal", es: "Portal Cliente", pt: "Portal Cliente", ar: "بوابة العميل" },
  "Revendeurs": { en: "Resellers", es: "Revendedores", pt: "Revendedores", ar: "الموزعون" },
  "Super-Admin": { en: "Super-Admin", es: "Super-Admin", pt: "Super-Admin", ar: "الإدارة العليا" },
  "Déconnexion": { en: "Sign out", es: "Cerrar sesión", pt: "Sair", ar: "تسجيل الخروج" },
  "Télécharger l'app": { en: "Download app", es: "Descargar app", pt: "Baixar app", ar: "تحميل التطبيق" },
  "Espace Pro": { en: "Pro Area", es: "Área Pro", pt: "Área Pro", ar: "مساحة المحترفين" },
  "Chargement…": { en: "Loading…", es: "Cargando…", pt: "Carregando…", ar: "جاري التحميل…" },

  // Homepage Hero
  "14 jours d'essai gratuit inclus": {
    en: "14-day free trial included",
    es: "14 días de prueba gratis incluidos",
    pt: "14 dias de teste grátis incluídos",
    ar: "تجربة مجانية لمدة 14 يوماً مشمولة",
  },
  "Activez": { en: "Activate", es: "Activa", pt: "Ative", ar: "فعّل" },
  "et gérez vos écrans en un clic.": {
    en: "and manage your screens in one click.",
    es: "y gestiona tus pantallas en un clic.",
    pt: "e gerencie suas telas em um clique.",
    ar: "وأدر شاشاتك بنقرة واحدة.",
  },
  "Connectez-vous avec l'": { en: "Sign in with the", es: "Conéctate con la", pt: "Entre com o", ar: "سجّل الدخول باستخدام" },
  "adresse MAC": { en: "MAC address", es: "dirección MAC", pt: "endereço MAC", ar: "عنوان MAC" },
  "et la": { en: "and the", es: "y la", pt: "e a", ar: "و" },
  "affichées sur votre TV, PS5 ou PC. Envoyez vos playlists M3U / Xtream depuis votre téléphone et débloquez votre licence en un paiement unique.": {
    en: "shown on your TV, PS5 or PC. Send your M3U / Xtream playlists from your phone and unlock your license with a one-time payment.",
    es: "mostrados en tu TV, PS5 o PC. Envía tus listas M3U / Xtream desde tu teléfono y desbloquea tu licencia con un pago único.",
    pt: "exibidos na sua TV, PS5 ou PC. Envie suas playlists M3U / Xtream pelo celular e desbloqueie sua licença com pagamento único.",
    ar: "المعروضين على التلفاز أو PS5 أو الكمبيوتر. أرسل قوائم M3U / Xtream من هاتفك وفعّل رخصتك بدفعة واحدة.",
  },
  "Activer mon appareil (MAC + Key)": {
    en: "Activate my device (MAC + Key)",
    es: "Activar mi dispositivo (MAC + Key)",
    pt: "Ativar meu dispositivo (MAC + Key)",
    ar: "تفعيل جهازي (MAC + Key)",
  },
  "Voir les tarifs": { en: "See pricing", es: "Ver precios", pt: "Ver preços", ar: "عرض الأسعار" },
  "Panel Revendeurs": { en: "Reseller Panel", es: "Panel Revendedores", pt: "Painel Revendedores", ar: "لوحة الموزعين" },
  "Paiement unique Stripe": { en: "One-time Stripe payment", es: "Pago único Stripe", pt: "Pagamento único Stripe", ar: "دفع لمرة واحدة عبر Stripe" },
  "Déblocage instantané": { en: "Instant unlock", es: "Desbloqueo instantáneo", pt: "Desbloqueio instantâneo", ar: "تفعيل فوري" },
  "Chiffrement AES-256": { en: "AES-256 encryption", es: "Cifrado AES-256", pt: "Criptografia AES-256", ar: "تشفير AES-256" },

  // Hero widget
  "Appareil connecté": { en: "Connected device", es: "Dispositivo conectado", pt: "Dispositivo conectado", ar: "جهاز متصل" },
  "Licence active": { en: "Active license", es: "Licencia activa", pt: "Licença ativa", ar: "رخصة نشطة" },
  "Adresse MAC": { en: "MAC Address", es: "Dirección MAC", pt: "Endereço MAC", ar: "عنوان MAC" },
  "Device Key": { en: "Device Key", es: "Clave de dispositivo", pt: "Chave do dispositivo", ar: "مفتاح الجهاز" },
  "Essai gratuit 14 jours": { en: "14-day free trial", es: "Prueba gratis 14 días", pt: "Teste grátis 14 dias", ar: "تجربة مجانية 14 يوماً" },
  "Activé en 2 secondes": { en: "Activated in 2 seconds", es: "Activado en 2 segundos", pt: "Ativado em 2 segundos", ar: "تفعيل في ثانيتين" },
  "Salon Principal": { en: "Living Room", es: "Salón Principal", pt: "Sala Principal", ar: "غرفة المعيشة" },
  "Chiffré AES-256": { en: "AES-256 encrypted", es: "Cifrado AES-256", pt: "Criptografado AES-256", ar: "مشفر AES-256" },
  "Playlist TV & VOD": { en: "TV & VOD Playlist", es: "Lista TV y VOD", pt: "Playlist TV e VOD", ar: "قائمة TV و VOD" },
  "Synchronisé": { en: "Synced", es: "Sincronizado", pt: "Sincronizado", ar: "متزامن" },
  "Signature Ed25519 · Grâce hors-ligne 72h": {
    en: "Ed25519 signature · 72h offline grace",
    es: "Firma Ed25519 · Gracia sin conexión 72h",
    pt: "Assinatura Ed25519 · Carência offline 72h",
    ar: "توقيع Ed25519 · مهلة 72 ساعة بدون إنترنت",
  },
  "Ouvrir le portail": { en: "Open portal", es: "Abrir portal", pt: "Abrir portal", ar: "فتح البوابة" },

  // 3 Steps
  "Simple & Rapide": { en: "Simple & Fast", es: "Simple y Rápido", pt: "Simples e Rápido", ar: "بسيط وسريع" },
  "Comment activer votre appareil en 3 étapes ?": {
    en: "How to activate your device in 3 steps?",
    es: "¿Cómo activar tu dispositivo en 3 pasos?",
    pt: "Como ativar seu dispositivo em 3 passos?",
    ar: "كيف تفعّل جهازك في 3 خطوات؟",
  },
  "ÉTAPE 01": { en: "STEP 01", es: "PASO 01", pt: "PASSO 01", ar: "الخطوة 01" },
  "ÉTAPE 02": { en: "STEP 02", es: "PASO 02", pt: "PASSO 02", ar: "الخطوة 02" },
  "ÉTAPE 03": { en: "STEP 03", es: "PASO 03", pt: "PASSO 03", ar: "الخطوة 03" },
  "Relevez votre MAC & Key": { en: "Find your MAC & Key", es: "Anota tu MAC y Key", pt: "Anote seu MAC e Key", ar: "احصل على MAC و Key" },
  "Ouvrez ApazPlayer sur votre TV, PS5 ou PC. Votre adresse MAC, votre code à 6 chiffres et un QR Code s'affichent à l'écran.": {
    en: "Open ApazPlayer on your TV, PS5 or PC. Your MAC address, 6-digit code and a QR Code appear on screen.",
    es: "Abre ApazPlayer en tu TV, PS5 o PC. Tu dirección MAC, tu código de 6 dígitos y un código QR aparecen en pantalla.",
    pt: "Abra o ApazPlayer na sua TV, PS5 ou PC. Seu endereço MAC, código de 6 dígitos e um QR Code aparecem na tela.",
    ar: "افتح ApazPlayer على التلفاز أو PS5 أو الكمبيوتر. سيظهر عنوان MAC والرمز المكون من 6 أرقام ورمز QR على الشاشة.",
  },
  "Envoyez vos playlists à distance": {
    en: "Send your playlists remotely",
    es: "Envía tus listas a distancia",
    pt: "Envie suas playlists remotamente",
    ar: "أرسل قوائمك عن بُعد",
  },
  "Depuis votre smartphone, ajoutez vos liens M3U ou comptes Xtream sans utiliser la télécommande. Tout est chiffré AES-256.": {
    en: "From your smartphone, add your M3U links or Xtream accounts without using the remote. Everything is AES-256 encrypted.",
    es: "Desde tu teléfono, añade tus enlaces M3U o cuentas Xtream sin usar el mando. Todo está cifrado con AES-256.",
    pt: "Do seu celular, adicione seus links M3U ou contas Xtream sem usar o controle remoto. Tudo é criptografado com AES-256.",
    ar: "من هاتفك الذكي، أضف روابط M3U أو حسابات Xtream دون استخدام جهاز التحكم. كل شيء مشفر بـ AES-256.",
  },
  "Activez en 1 clic — À vie ou 1 An": {
    en: "Activate in 1 click — Lifetime or 1 Year",
    es: "Activa en 1 clic — De por vida o 1 Año",
    pt: "Ative em 1 clique — Vitalício ou 1 Ano",
    ar: "فعّل بنقرة واحدة — مدى الحياة أو سنة",
  },
  "Profitez de 14 jours gratuits puis activez par carte (Stripe) ou code Voucher. Votre écran se débloque instantanément.": {
    en: "Enjoy 14 free days then activate by card (Stripe) or Voucher code. Your screen unlocks instantly.",
    es: "Disfruta de 14 días gratis y luego activa con tarjeta (Stripe) o código Voucher. Tu pantalla se desbloquea al instante.",
    pt: "Aproveite 14 dias grátis e ative com cartão (Stripe) ou código Voucher. Sua tela desbloqueia instantaneamente.",
    ar: "استمتع بـ 14 يوماً مجاناً ثم فعّل بالبطاقة (Stripe) أو رمز قسيمة. يُفتح جهازك فوراً.",
  },
  "Essai 14j": { en: "14d Trial", es: "Prueba 14d", pt: "Teste 14d", ar: "تجربة 14 يوم" },
  "✓ Actif À Vie": { en: "✓ Lifetime Active", es: "✓ Activo De Por Vida", pt: "✓ Ativo Vitalício", ar: "✓ مفعل مدى الحياة" },

  // Pricing
  "Tarifs transparents": { en: "Transparent pricing", es: "Precios transparentes", pt: "Preços transparentes", ar: "أسعار شفافة" },
  "Sans abonnement mensuel, sans renouvellement caché": {
    en: "No monthly subscription, no hidden renewal",
    es: "Sin suscripción mensual, sin renovación oculta",
    pt: "Sem assinatura mensal, sem renovação oculta",
    ar: "بدون اشتراك شهري، بدون تجديد مخفي",
  },
  "Offre de lancement valable jusqu'au 31 décembre — Paiement international accepté (EUR, USD, GBP, MAD…)": {
    en: "Launch offer valid until December 31 — International cards accepted (EUR, USD, GBP, MAD…)",
    es: "Oferta de lanzamiento válida hasta el 31 de diciembre — Pago internacional aceptado (EUR, USD, GBP, MAD…)",
    pt: "Oferta de lançamento válida até 31 de dezembro — Pagamento internacional aceito (EUR, USD, GBP, MAD…)",
    ar: "عرض الإطلاق سارٍ حتى 31 ديسمبر — الدفع الدولي مقبول (EUR، USD، GBP، MAD…)",
  },
  "-40% jusqu'au 31 déc.": {
    en: "-40% until Dec 31",
    es: "-40% hasta el 31 dic.",
    pt: "-40% até 31 dez.",
    ar: "خصم 40% حتى 31 ديسمبر",
  },
  "-38% jusqu'au 31 déc.": {
    en: "-38% until Dec 31",
    es: "-38% hasta el 31 dic.",
    pt: "-38% até 31 dez.",
    ar: "خصم 38% حتى 31 ديسمبر",
  },
  "-40% · Jusqu'au 31 déc.": {
    en: "-40% · Until Dec 31",
    es: "-40% · Hasta 31 dic.",
    pt: "-40% · Até 31 dez.",
    ar: "خصم 40% · حتى 31 ديسمبر",
  },
  "-38% · Jusqu'au 31 déc.": {
    en: "-38% · Until Dec 31",
    es: "-38% · Hasta 31 dic.",
    pt: "-38% · Até 31 dez.",
    ar: "خصم 38% · حتى 31 ديسمبر",
  },
  "Cartes internationales acceptées (EUR, USD, GBP, MAD…)": {
    en: "International cards accepted (EUR, USD, GBP, MAD…)",
    es: "Tarjetas internacionales aceptadas (EUR, USD, GBP, MAD…)",
    pt: "Cartões internacionais aceitos (EUR, USD, GBP, MAD…)",
    ar: "البطاقات الدولية مقبولة (EUR، USD، GBP، MAD…)",
  },
  "Activation complète d'un appareil pendant 12 mois sans renouvellement automatique.": {
    en: "Full activation for 1 device for 12 months with no automatic renewal.",
    es: "Activación completa de un dispositivo durante 12 meses sin renovación automática.",
    pt: "Ativação completa de um dispositivo por 12 meses sem renovação automática.",
    ar: "تفعيل كامل لجهاز واحد لمدة 12 شهراً بدون تجديد تلقائي.",
  },
  "Activation définitive d'un appareil, toutes mises à jour incluses.": {
    en: "Permanent activation for 1 device, all updates included.",
    es: "Activación definitiva de un dispositivo, todas las actualizaciones incluidas.",
    pt: "Ativação definitiva de um dispositivo, todas as atualizações incluídas.",
    ar: "تفعيل دائم لجهاز واحد مع جميع التحديثات مشمولة.",
  },
  "Activation 1 an sur 1 appareil (TV, PC, PS5 ou mobile).": {
    en: "1-year activation on 1 device (TV, PC, PS5 or mobile).",
    es: "Activación 1 año en 1 dispositivo (TV, PC, PS5 o móvil).",
    pt: "Ativação de 1 ano em 1 dispositivo (TV, PC, PS5 ou celular).",
    ar: "تفعيل لمدة سنة على جهاز واحد (تلفاز، كمبيوتر، PS5 أو هاتف).",
  },
  "Activation à vie sur 1 appareil, paiement unique sans abonnement.": {
    en: "Lifetime activation on 1 device, one-time payment with no subscription.",
    es: "Activación de por vida en 1 dispositivo, pago único sin suscripción.",
    pt: "Ativação vitalícia em 1 dispositivo, pagamento único sem assinatura.",
    ar: "تفعيل مدى الحياة على جهاز واحد، دفعة واحدة بدون اشتراك.",
  },
  "Activation complète pour 1 appareil pendant 12 mois.": {
    en: "Full activation for 1 device for 12 months.",
    es: "Activación completa para 1 dispositivo durante 12 meses.",
    pt: "Ativação completa para 1 dispositivo por 12 meses.",
    ar: "تفعيل كامل لجهاز واحد لمدة 12 شهراً.",
  },
  "Paiement unique : activation permanente pour 1 appareil.": {
    en: "One-time payment: permanent activation for 1 device.",
    es: "Pago único: activación permanente para 1 dispositivo.",
    pt: "Pagamento único: ativação permanente para 1 dispositivo.",
    ar: "دفعة واحدة: تفعيل دائم لجهاز واحد.",
  },
  "Particuliers": { en: "Personal", es: "Particulares", pt: "Pessoal", ar: "الأفراد" },
  "Licence 1 An": { en: "1-Year License", es: "Licencia 1 Año", pt: "Licença 1 Ano", ar: "رخصة سنة واحدة" },
  "/ 12 mois": { en: "/ 12 months", es: "/ 12 meses", pt: "/ 12 meses", ar: "/ 12 شهراً" },
  "Activation complète pour 1 appareil": { en: "Full activation for 1 device", es: "Activación completa para 1 dispositivo", pt: "Ativação completa para 1 dispositivo", ar: "تفعيل كامل لجهاز واحد" },
  "Gestion playlists M3U & Xtream à distance": { en: "Remote M3U & Xtream playlist management", es: "Gestión remota de listas M3U y Xtream", pt: "Gestão remota de playlists M3U e Xtream", ar: "إدارة قوائم M3U و Xtream عن بُعد" },
  "Aucun prélèvement automatique": { en: "No automatic recurring charge", es: "Sin cobro automático", pt: "Sem cobrança automática", ar: "بدون خصم تلقائي" },
  "Activer 1 An": { en: "Activate 1 Year", es: "Activar 1 Año", pt: "Ativar 1 Ano", ar: "تفعيل سنة واحدة" },
  "Le plus populaire": { en: "Most popular", es: "Más popular", pt: "Mais popular", ar: "الأكثر شعبية" },
  "Recommandé": { en: "Recommended", es: "Recomendado", pt: "Recomendado", ar: "موصى به" },
  "Licence À Vie": { en: "Lifetime License", es: "Licencia De Por Vida", pt: "Licença Vitalícia", ar: "رخصة مدى الحياة" },
  "paiement unique": { en: "one-time payment", es: "pago único", pt: "pagamento único", ar: "دفعة واحدة" },
  "Activation permanente sur votre appareil": { en: "Permanent activation on your device", es: "Activación permanente en tu dispositivo", pt: "Ativação permanente no seu dispositivo", ar: "تفعيل دائم على جهازك" },
  "Toutes les mises à jour incluses": { en: "All updates included", es: "Todas las actualizaciones incluidas", pt: "Todas as atualizações incluídas", ar: "جميع التحديثات مشمولة" },
  "Synchro playlists illimitée + code PIN": { en: "Unlimited playlist sync + PIN lock", es: "Sincronización ilimitada + código PIN", pt: "Sincronização ilimitada + código PIN", ar: "مزامنة غير محدودة + رمز PIN" },
  "Activer À Vie": { en: "Activate Lifetime", es: "Activar De Por Vida", pt: "Ativar Vitalício", ar: "تفعيل مدى الحياة" },
  "Professionnels & Revendeurs": { en: "Professionals & Resellers", es: "Profesionales y Revendedores", pt: "Profissionais e Revendedores", ar: "المحترفون والموزعون" },
  "Panel Crédits B2B": { en: "B2B Credits Panel", es: "Panel Créditos B2B", pt: "Painel Créditos B2B", ar: "لوحة رصيد الموزعين B2B" },
  "dès / crédit": { en: "from / credit", es: "desde / crédito", pt: "a partir / crédito", ar: "ابتداءً من / رصيد" },
  "1 crédit = 1 An · 2 crédits = À Vie": { en: "1 credit = 1 Year · 2 credits = Lifetime", es: "1 crédito = 1 Año · 2 créditos = De Por Vida", pt: "1 crédito = 1 Ano · 2 créditos = Vitalício", ar: "1 رصيد = سنة · 2 رصيد = مدى الحياة" },
  "Activation MAC en 1 clic + sous-revendeurs": { en: "1-click MAC activation + sub-resellers", es: "Activación MAC en 1 clic + sub-revendedores", pt: "Ativação MAC em 1 clique + sub-revendedores", ar: "تفعيل MAC بنقرة واحدة + موزعين فرعيين" },
  "Transfert MAC & remplacement DNS en masse": { en: "MAC transfer & bulk DNS replacement", es: "Transferencia MAC y reemplazo DNS masivo", pt: "Transferência MAC e troca DNS em massa", ar: "نقل MAC وتغيير DNS بالجملة" },
  "Ouvrir l'Espace Revendeur": { en: "Open Reseller Area", es: "Abrir Área Revendedor", pt: "Abrir Área Revendedor", ar: "فتح مساحة الموزع" },

  // FAQ & Footer
  "Questions fréquentes": { en: "Frequently Asked Questions", es: "Preguntas frecuentes", pt: "Perguntas frequentes", ar: "الأسئلة الشائعة" },
  "ApazPlayer fournit-il des chaînes TV ou des abonnements IPTV ?": {
    en: "Does ApazPlayer provide TV channels or IPTV subscriptions?",
    es: "¿ApazPlayer proporciona canales de TV o suscripciones IPTV?",
    pt: "O ApazPlayer fornece canais de TV ou assinaturas IPTV?",
    ar: "هل يوفر ApazPlayer قنوات تلفزيونية أو اشتراكات IPTV؟",
  },
  "Non. ApazPlayer est exclusivement un lecteur multimédia logiciel. L'activation débloque uniquement l'application sur votre appareil ; vous ajoutez librement vos propres playlists M3U ou comptes Xtream.": {
    en: "No. ApazPlayer is strictly a software media player. Activation only unlocks the app on your device; you freely add your own M3U playlists or Xtream accounts.",
    es: "No. ApazPlayer es exclusivamente un reproductor multimedia. La activación solo desbloquea la app en tu dispositivo; tú añades libremente tus propias listas M3U o cuentas Xtream.",
    pt: "Não. O ApazPlayer é exclusivamente um reprodutor multimídia. A ativação apenas desbloqueia o app no seu dispositivo; você adiciona livremente suas próprias playlists M3U ou contas Xtream.",
    ar: "لا. ApazPlayer هو مشغل وسائط برمجي فقط. التفعيل يفتح التطبيق على جهازك فقط؛ ويمكنك إضافة قوائم M3U أو حسابات Xtream الخاصة بك بحرية.",
  },
  "Comment fonctionne l'essai gratuit de 14 jours ?": {
    en: "How does the 14-day free trial work?",
    es: "¿Cómo funciona la prueba gratuita de 14 días?",
    pt: "Como funciona o teste grátis de 14 dias?",
    ar: "كيف تعمل التجربة المجانية لمدة 14 يوماً؟",
  },
  "Dès la première ouverture d'ApazPlayer sur votre TV, PS5 ou PC, vous profitez de 14 jours complets sans carte bancaire. Vous pouvez activer votre licence quand vous le souhaitez, dès le 1er jour ou à la fin de l'essai.": {
    en: "From the first time you open ApazPlayer on your TV, PS5 or PC, you get 14 full days with no credit card required. You can activate your license whenever you want, on day 1 or at the end of the trial.",
    es: "Desde la primera vez que abres ApazPlayer en tu TV, PS5 o PC, disfrutas de 14 días completos sin tarjeta. Puedes activar tu licencia cuando quieras, desde el día 1 o al final de la prueba.",
    pt: "Desde a primeira abertura do ApazPlayer na sua TV, PS5 ou PC, você aproveita 14 dias completos sem cartão. Pode ativar sua licença quando quiser, no 1º dia ou no fim do teste.",
    ar: "منذ أول فتح لـ ApazPlayer على التلفاز أو PS5 أو الكمبيوتر، تحصل على 14 يوماً كاملاً بدون بطاقة بنكية. يمكنك تفعيل رخصتك متى شئت.",
  },
  "Comment envoyer mes playlists sans tout taper à la télécommande ?": {
    en: "How do I send my playlists without typing on the remote?",
    es: "¿Cómo envío mis listas sin escribir con el mando?",
    pt: "Como envio minhas playlists sem digitar no controle remoto?",
    ar: "كيف أرسل قوائم التشغيل دون الكتابة بجهاز التحكم؟",
  },
  "Scannez le QR Code affiché dans ApazPlayer (ou saisissez votre Adresse MAC + Device Key sur le Portail Client). Vous collez votre lien M3U ou vos identifiants Xtream depuis votre téléphone : tout est chiffré (AES-256) et synchronisé sur votre écran.": {
    en: "Scan the QR Code shown in ApazPlayer (or enter your MAC Address + Device Key on the Client Portal). Paste your M3U link or Xtream credentials from your phone: everything is encrypted (AES-256) and synced to your screen.",
    es: "Escanea el código QR en ApazPlayer (o introduce tu Dirección MAC + Device Key en el Portal Cliente). Pega tu enlace M3U o tus datos Xtream desde tu teléfono: todo se cifra (AES-256) y se sincroniza en tu pantalla.",
    pt: "Escaneie o QR Code exibido no ApazPlayer (ou digite seu Endereço MAC + Device Key no Portal Cliente). Cole seu link M3U ou dados Xtream do celular: tudo é criptografado (AES-256) e sincronizado na sua tela.",
    ar: "امسح رمز QR المعروض في ApazPlayer (أو أدخل عنوان MAC ومفتاح الجهاز في بوابة العميل). الصق رابط M3U أو بيانات Xtream من هاتفك ليتم تشفيرها (AES-256) ومزامنتها على شاشتك.",
  },
  "Que se passe-t-il si je change de télévision ou de boîtier ?": {
    en: "What happens if I change my TV or box?",
    es: "¿Qué pasa si cambio de televisor o decodificador?",
    pt: "O que acontece se eu trocar de TV ou aparelho?",
    ar: "ماذا يحدث إذا غيرت التلفاز أو الجهاز؟",
  },
  "Une licence est liée à l'adresse MAC de l'appareil. En cas de changement d'équipement, nos revendeurs et notre support peuvent transférer votre licence active (et vos playlists) vers votre nouvelle MAC.": {
    en: "A license is tied to the device's MAC address. If you change hardware, our resellers and support can transfer your active license (and playlists) to your new MAC.",
    es: "Una licencia está vinculada a la dirección MAC del dispositivo. Si cambias de equipo, nuestros revendedores y soporte pueden transferir tu licencia activa (y tus listas) a tu nueva MAC.",
    pt: "Uma licença é vinculada ao endereço MAC do dispositivo. Se trocar de aparelho, nossos revendedores e suporte podem transferir sua licença ativa (e playlists) para o novo MAC.",
    ar: "الرخصة مرتبطة بعنوان MAC للجهاز. عند تغيير الجهاز، يمكن لموزعينا أو الدعم نقل رخصتك النشطة وقوائمك إلى عنوان MAC الجديد.",
  },
  "Licences signées Ed25519": { en: "Ed25519-signed licenses", es: "Licencias firmadas Ed25519", pt: "Licenças assinadas Ed25519", ar: "رخص موقعة بـ Ed25519" },
  "Vérification cryptographique fiable avec grâce hors-ligne de 72h.": {
    en: "Reliable cryptographic verification with 72h offline grace.",
    es: "Verificación criptográfica fiable con gracia sin conexión de 72h.",
    pt: "Verificação criptográfica confiável com carência offline de 72h.",
    ar: "تحقق تشفيري موثوق مع مهلة 72 ساعة بدون إنترنت.",
  },
  "Paiement sécurisé Stripe": { en: "Secure Stripe payment", es: "Pago seguro Stripe", pt: "Pagamento seguro Stripe", ar: "دفع آمن عبر Stripe" },
  "Cartes bancaires chiffrées et déblocage immédiat de votre appareil.": {
    en: "Encrypted cards and instant unlock of your device.",
    es: "Tarjetas cifradas y desbloqueo inmediato de tu dispositivo.",
    pt: "Cartões criptografados e desbloqueio imediato do seu dispositivo.",
    ar: "بطاقات مشفرة وتفعيل فوري لجهازك.",
  },
  "Lecteur logiciel uniquement": { en: "Software player only", es: "Solo reproductor de software", pt: "Apenas reprodutor de software", ar: "مشغل برمجي فقط" },
  "ApazPlayer ne fournit, n'héberge et ne vend aucun contenu multimédia.": {
    en: "ApazPlayer does not provide, host or sell any media content.",
    es: "ApazPlayer no proporciona, aloja ni vende ningún contenido multimedia.",
    pt: "O ApazPlayer não fornece, hospeda nem vende nenhum conteúdo multimídia.",
    ar: "لا يوفر ApazPlayer أو يستضيف أو يبيع أي محتوى وسائط.",
  },

  // Login page
  "Console Super-Admin": { en: "Super-Admin Console", es: "Consola Super-Admin", pt: "Console Super-Admin", ar: "لوحة الإدارة العليا" },
  "Connexion Revendeur": { en: "Reseller Sign In", es: "Acceso Revendedor", pt: "Login Revendedor", ar: "تسجيل دخول الموزع" },
  "Espace Revendeur": { en: "Reseller Area", es: "Área Revendedor", pt: "Área Revendedor", ar: "مساحة الموزع" },
  "Espace Revendeur B2B": { en: "B2B Reseller Area", es: "Área Revendedor B2B", pt: "Área Revendedor B2B", ar: "مساحة الموزع B2B" },
  "Connexion Espace Pro": { en: "Pro Area Sign In", es: "Acceso Área Pro", pt: "Login Área Pro", ar: "تسجيل دخول المحترفين" },
  "Accès sécurisé réservé aux administrateurs ApazPlayer.": {
    en: "Secure access reserved for ApazPlayer administrators.",
    es: "Acceso seguro reservado a los administradores de ApazPlayer.",
    pt: "Acesso seguro reservado aos administradores do ApazPlayer.",
    ar: "دخول آمن مخصص لمسؤولي ApazPlayer.",
  },
  "Connectez-vous pour gérer vos crédits, activer des MAC et suivre vos clients.": {
    en: "Sign in to manage your credits, activate MACs and track your clients.",
    es: "Inicia sesión para gestionar tus créditos, activar MACs y seguir a tus clientes.",
    pt: "Entre para gerenciar seus créditos, ativar MACs e acompanhar seus clientes.",
    ar: "سجّل الدخول لإدارة رصيدك وتفعيل عناوين MAC ومتابعة عملائك.",
  },
  "Accès unifié pour les revendeurs, sous-revendeurs et administrateurs (redirection automatique selon votre rôle).": {
    en: "Unified access for resellers, sub-resellers and administrators (automatic redirect by role).",
    es: "Acceso unificado para revendedores, sub-revendedores y administradores (redirección automática según tu rol).",
    pt: "Acesso unificado para revendedores, sub-revendedores e administradores (redirecionamento automático pelo cargo).",
    ar: "دخول موحد للموزعين والموزعين الفرعيين والمسؤولين (توجيه تلقائي حسب الدور).",
  },
  "Adresse e-mail": { en: "Email address", es: "Correo electrónico", pt: "Endereço de e-mail", ar: "البريد الإلكتروني" },
  "Mot de passe": { en: "Password", es: "Contraseña", pt: "Senha", ar: "كلمة المرور" },
  "Connexion en cours…": { en: "Signing in…", es: "Iniciando sesión…", pt: "Entrando…", ar: "جاري تسجيل الدخول…" },
  "Se connecter": { en: "Sign in", es: "Iniciar sesión", pt: "Entrar", ar: "تسجيل الدخول" },
  "Identifiants incorrects ou compte inexistant.": {
    en: "Invalid credentials or account not found.",
    es: "Credenciales incorrectas o cuenta inexistente.",
    pt: "Credenciais incorretas ou conta inexistente.",
    ar: "بيانات الدخول غير صحيحة أو الحساب غير موجود.",
  },
  "Profil revendeur/admin introuvable pour ce compte.": {
    en: "Reseller/admin profile not found for this account.",
    es: "Perfil de revendedor/admin no encontrado para esta cuenta.",
    pt: "Perfil de revendedor/admin não encontrado para esta conta.",
    ar: "لم يتم العثور على ملف الموزع/المسؤول لهذا الحساب.",
  },
  "Ce compte est suspendu.": { en: "This account is suspended.", es: "Esta cuenta está suspendida.", pt: "Esta conta está suspensa.", ar: "هذا الحساب موقوف." },
  "Erreur de connexion.": { en: "Sign-in error.", es: "Error de conexión.", pt: "Erro de conexão.", ar: "خطأ في الاتصال." },
  "Pas encore revendeur ApazPlayer ?": { en: "Not an ApazPlayer reseller yet?", es: "¿Aún no eres revendedor de ApazPlayer?", pt: "Ainda não é revendedor ApazPlayer?", ar: "لست موزعاً لـ ApazPlayer بعد؟" },
  "Vous souhaitez activer votre propre TV / PS5 / PC ?": {
    en: "Want to activate your own TV / PS5 / PC?",
    es: "¿Quieres activar tu propia TV / PS5 / PC?",
    pt: "Deseja ativar sua própria TV / PS5 / PC?",
    ar: "هل تريد تفعيل التلفاز أو PS5 أو الكمبيوتر الخاص بك؟",
  },
  "Ouvrir le Portail Client MAC + Key": {
    en: "Open Client Portal (MAC + Key)",
    es: "Abrir Portal Cliente (MAC + Key)",
    pt: "Abrir Portal Cliente (MAC + Key)",
    ar: "فتح بوابة العميل (MAC + Key)",
  },

  // Login page extra fragments
  "Tarifs dégressifs réservés aux pros et crédits sans expiration.": {
    en: "Exclusive volume pricing for pros and non-expiring credits.",
    es: "Tarifas exclusivas para profesionales y créditos sin caducidad.",
    pt: "Preços exclusivos para profissionais e créditos sem validade.",
    ar: "أسعار تفضيلية للمحترفين ورصيد بدون انتهاء صلاحية.",
  },
  "Demander un compte Revendeur": {
    en: "Request a Reseller account",
    es: "Solicitar una cuenta Revendedor",
    pt: "Solicitar conta de Revendedor",
    ar: "طلب حساب موزع",
  },
  "ou écrivez directement à": { en: "or email us directly at", es: "o escríbenos a", pt: "ou escreva para", ar: "أو راسلنا مباشرة على" },
  "Votre nom ou enseigne *": { en: "Your name or company *", es: "Tu nombre o empresa *", pt: "Seu nome ou empresa *", ar: "الاسم أو الشركة *" },
  "Votre adresse e-mail *": { en: "Your email address *", es: "Tu correo electrónico *", pt: "Seu e-mail *", ar: "بريدك الإلكتروني *" },
  "Message, WhatsApp ou Telegram (optionnel)": {
    en: "Message, WhatsApp or Telegram (optional)",
    es: "Mensaje, WhatsApp o Telegram (opcional)",
    pt: "Mensagem, WhatsApp ou Telegram (opcional)",
    ar: "رسالة، واتساب أو تيليغرام (اختياري)",
  },
  "Envoyer ma demande": { en: "Send my request", es: "Enviar solicitud", pt: "Enviar solicitação", ar: "إرسال الطلب" },
  "Envoi…": { en: "Sending…", es: "Enviando…", pt: "Enviando…", ar: "جاري الإرسال…" },
  "Notre équipe vous répond très rapidement par e-mail avec vos accès revendeur.": {
    en: "Our team will reply shortly by email with your reseller access.",
    es: "Nuestro equipo te responderá muy pronto por correo con tus accesos.",
    pt: "Nossa equipe responderá em breve por e-mail com seu acesso.",
    ar: "سيرد فريقنا قريباً عبر البريد الإلكتروني ببيانات حساب الموزع.",
  },
  "Vous êtes revendeur ou professionnel ?": {
    en: "Are you a reseller or professional?",
    es: "¿Eres revendedor o profesional?",
    pt: "Você é revendedor ou profissional?",
    ar: "هل أنت موزع أو محترف؟",
  },
  "Tarifs dégressifs réservés aux pros · Crédits sans expiration · Activation MAC en 1 clic, sous-revendeurs & transfert MAC.": {
    en: "Exclusive pro volume pricing · Non-expiring credits · 1-click MAC activation, sub-resellers & MAC transfer.",
    es: "Tarifas exclusivas pro · Créditos sin caducidad · Activación MAC en 1 clic, sub-revendedores y transferencia MAC.",
    pt: "Preços exclusivos pro · Créditos sem validade · Ativação MAC em 1 clique, sub-revendedores e transferência MAC.",
    ar: "أسعار حصرية للمحترفين · رصيد بدون انتهاء · تفعيل MAC بنقرة واحدة، موزعين فرعيين ونقل MAC.",
  },

  // StatusBadge
  "Actif (1 An)": { en: "Active (1 Year)", es: "Activo (1 Año)", pt: "Ativo (1 Ano)", ar: "نشط (سنة واحدة)" },
  "Actif À Vie": { en: "Active Lifetime", es: "Activo De Por Vida", pt: "Ativo Vitalício", ar: "نشط مدى الحياة" },
  "Banni": { en: "Banned", es: "Suspendido", pt: "Banido", ar: "محظور" },

  // Portal Client — exact strings
  "Chargement du portail…": { en: "Loading portal…", es: "Cargando portal…", pt: "Carregando portal…", ar: "جاري تحميل البوابة…" },
  "Chargement de votre espace appareil…": { en: "Loading your device space…", es: "Cargando el espacio de tu dispositivo…", pt: "Carregando o espaço do seu dispositivo…", ar: "جاري تحميل مساحة جهازك…" },
  "Saisissez l'adresse MAC et la Device Key affichées dans": {
    en: "Enter the MAC address and Device Key shown in",
    es: "Introduce la dirección MAC y la Device Key mostradas en",
    pt: "Digite o endereço MAC e a Device Key exibidos em",
    ar: "أدخل عنوان MAC ومفتاح الجهاز المعروضين في",
  },
  "Paramètres → Activation": { en: "Settings → Activation", es: "Ajustes → Activación", pt: "Configurações → Ativação", ar: "الإعدادات ← التفعيل" },
  "sur votre TV, PS5 ou PC.": { en: "on your TV, PS5 or PC.", es: "en tu TV, PS5 o PC.", pt: "na sua TV, PS5 ou PC.", ar: "على التلفاز أو PS5 أو الكمبيوتر." },
  "Device Key (6 chiffres)": { en: "Device Key (6 digits)", es: "Device Key (6 dígitos)", pt: "Device Key (6 dígitos)", ar: "مفتاح الجهاز (6 أرقام)" },
  "Vérification…": { en: "Checking…", es: "Verificando…", pt: "Verificando…", ar: "جاري التحقق…" },
  "Astuce : scannez le QR Code affiché sur votre TV/PS5 pour vous connecter sans rien taper.": {
    en: "Tip: scan the QR Code shown on your TV/PS5 to sign in without typing anything.",
    es: "Consejo: escanea el código QR en tu TV/PS5 para conectarte sin escribir nada.",
    pt: "Dica: escaneie o QR Code na sua TV/PS5 para entrar sem digitar nada.",
    ar: "نصيحة: امسح رمز QR المعروض على التلفاز/PS5 لتسجيل الدخول دون كتابة أي شيء.",
  },
  "Aperçu de votre espace": { en: "Your space preview", es: "Vista previa de tu espacio", pt: "Prévia do seu espaço", ar: "معاينة مساحتك" },
  "Essai 14 jours": { en: "14-day trial", es: "Prueba 14 días", pt: "Teste 14 dias", ar: "تجربة 14 يوماً" },
  "1. Saisissez MAC + Device Key": { en: "1. Enter MAC + Device Key", es: "1. Introduce MAC + Device Key", pt: "1. Digite MAC + Device Key", ar: "1. أدخل MAC ومفتاح الجهاز" },
  "2. Envoyez vos playlists": { en: "2. Send your playlists", es: "2. Envía tus listas", pt: "2. Envie suas playlists", ar: "2. أرسل قوائم التشغيل" },
  "3. Activez en 1 clic": { en: "3. Activate in 1 click", es: "3. Activa en 1 clic", pt: "3. Ative em 1 clique", ar: "3. فعّل بنقرة واحدة" },
  "Paiement unique": { en: "One-time payment", es: "Pago único", pt: "Pagamento único", ar: "دفعة واحدة" },
  "Stripe sécurisé ou code Voucher — aucun prélèvement caché.": {
    en: "Secure Stripe or Voucher code — no hidden recurring charges.",
    es: "Stripe seguro o código Voucher — sin cobros ocultos.",
    pt: "Stripe seguro ou código Voucher — sem cobranças ocultas.",
    ar: "دفع آمن عبر Stripe أو رمز قسيمة — بدون خصومات مخفية.",
  },
  "Vos liens M3U & Xtream sont protégés de bout en bout.": {
    en: "Your M3U & Xtream links are protected end to end.",
    es: "Tus enlaces M3U y Xtream están protegidos de extremo a extremo.",
    pt: "Seus links M3U e Xtream são protegidos de ponta a ponta.",
    ar: "روابط M3U و Xtream الخاصة بك محمية بالكامل.",
  },
  "Plateforme :": { en: "Platform:", es: "Plataforma:", pt: "Plataforma:", ar: "المنصة:" },
  "· Version playlists :": { en: "· Playlists version:", es: "· Versión de listas:", pt: "· Versão das playlists:", ar: "· إصدار القوائم:" },
  "· Dernier contact :": { en: "· Last seen:", es: "· Último contacto:", pt: "· Último contato:", ar: "· آخر اتصال:" },
  "Actualiser": { en: "Refresh", es: "Actualizar", pt: "Atualizar", ar: "تحديث" },
  "Changer Device Key": { en: "Change Device Key", es: "Cambiar Device Key", pt: "Alterar Device Key", ar: "تغيير مفتاح الجهاز" },
  "Nouvelle Device Key :": { en: "New Device Key:", es: "Nueva Device Key:", pt: "Nova Device Key:", ar: "مفتاح الجهاز الجديد:" },
  "Copier": { en: "Copy", es: "Copiar", pt: "Copiar", ar: "نسخ" },
  "Période d'essai gratuite (14 jours)": { en: "Free trial period (14 days)", es: "Período de prueba gratis (14 días)", pt: "Período de teste grátis (14 dias)", ar: "فترة التجربة المجانية (14 يوماً)" },
  "Licence 1 An active jusqu'au": { en: "1-Year license active until", es: "Licencia 1 Año activa hasta", pt: "Licença 1 Ano ativa até", ar: "رخصة سنة نشطة حتى" },
  "Licence": { en: "License", es: "Licencia", pt: "Licença", ar: "رخصة" },
  "À Vie": { en: "Lifetime", es: "De Por Vida", pt: "Vitalícia", ar: "مدى الحياة" },
  "activée définitivement sur cet appareil.": { en: "permanently activated on this device.", es: "activada definitivamente en este dispositivo.", pt: "ativada permanentemente neste dispositivo.", ar: "مفعلة بشكل دائم على هذا الجهاز." },
  "Payer par Carte (Stripe)": { en: "Pay by Card (Stripe)", es: "Pagar con Tarjeta (Stripe)", pt: "Pagar com Cartão (Stripe)", ar: "الدفع بالبطاقة (Stripe)" },
  "Redirection Stripe…": { en: "Redirecting to Stripe…", es: "Redirigiendo a Stripe…", pt: "Redirecionando para Stripe…", ar: "جاري التحويل إلى Stripe…" },
  "Redirection PayPal…": { en: "Redirecting to PayPal…", es: "Redirigiendo a PayPal…", pt: "Redirecionando para PayPal…", ar: "جاري التحويل إلى PayPal…" },
  "Code d'activation": { en: "Activation code", es: "Código de activación", pt: "Código de ativação", ar: "رمز التفعيل" },
  "Vous disposez d'un code prépayé (Voucher) remis par un revendeur ou partenaire ?": {
    en: "Have a prepaid Voucher code from a reseller or partner?",
    es: "¿Tienes un código prepago (Voucher) de un revendedor o socio?",
    pt: "Possui um código pré-pago (Voucher) de um revendedor ou parceiro?",
    ar: "هل لديك رمز قسيمة مسبق الدفع من موزع أو شريك؟",
  },
  "Activer mon code": { en: "Redeem my code", es: "Activar mi código", pt: "Ativar meu código", ar: "تفعيل الرمز" },
  "Validation…": { en: "Validating…", es: "Validando…", pt: "Validando…", ar: "جاري التحقق…" },
  "Ajouter une playlist à distance": { en: "Add a remote playlist", es: "Añadir una lista a distancia", pt: "Adicionar playlist remota", ar: "إضافة قائمة تشغيل عن بُعد" },
  "Envoyez vos liens M3U ou identifiants Xtream directement sur votre TV / PS5 / PC sans tout taper à la télécommande.": {
    en: "Send your M3U links or Xtream credentials straight to your TV / PS5 / PC without typing on the remote.",
    es: "Envía tus enlaces M3U o datos Xtream directamente a tu TV / PS5 / PC sin escribir con el mando.",
    pt: "Envie seus links M3U ou dados Xtream direto para sua TV / PS5 / PC sem digitar no controle.",
    ar: "أرسل روابط M3U أو بيانات Xtream مباشرة إلى التلفاز / PS5 / الكمبيوتر دون الكتابة بجهاز التحكم.",
  },
  "Playlist M3U (URL)": { en: "M3U Playlist (URL)", es: "Lista M3U (URL)", pt: "Playlist M3U (URL)", ar: "قائمة M3U (رابط)" },
  "Compte Xtream": { en: "Xtream Account", es: "Cuenta Xtream", pt: "Conta Xtream", ar: "حساب Xtream" },
  "Nom (ex. Salon Principal)": { en: "Name (e.g. Living Room)", es: "Nombre (ej. Salón Principal)", pt: "Nome (ex. Sala Principal)", ar: "الاسم (مثال: غرفة المعيشة)" },
  "Utilisateur": { en: "Username", es: "Usuario", pt: "Usuário", ar: "اسم المستخدم" },
  "Code PIN parental (optionnel, 4-6 chiffres)": {
    en: "Parental PIN code (optional, 4-6 digits)",
    es: "Código PIN parental (opcional, 4-6 dígitos)",
    pt: "Código PIN parental (opcional, 4-6 dígitos)",
    ar: "رمز PIN للرقابة الأبوية (اختياري، 4-6 أرقام)",
  },
  "Envoyer sur mon appareil": { en: "Send to my device", es: "Enviar a mi dispositivo", pt: "Enviar para meu dispositivo", ar: "إرسال إلى جهازي" },
  "Enregistrement chiffré…": { en: "Saving encrypted…", es: "Guardando cifrado…", pt: "Salvando criptografado…", ar: "جاري الحفظ المشفر…" },
  "Chiffrement AES-256-GCM": { en: "AES-256-GCM encryption", es: "Cifrado AES-256-GCM", pt: "Criptografia AES-256-GCM", ar: "تشفير AES-256-GCM" },
  "Aucune playlist distante configurée pour cet appareil. Ajoutez une URL M3U ou un compte Xtream à gauche.": {
    en: "No remote playlist configured for this device. Add an M3U URL or Xtream account on the left.",
    es: "No hay listas remotas configuradas para este dispositivo. Añade una URL M3U o cuenta Xtream a la izquierda.",
    pt: "Nenhuma playlist remota configurada para este dispositivo. Adicione uma URL M3U ou conta Xtream à esquerda.",
    ar: "لا توجد قوائم تشغيل عن بُعد لهذا الجهاز. أضف رابط M3U أو حساب Xtream.",
  },
  "Protégée revendeur": { en: "Reseller locked", es: "Protegida revendedor", pt: "Protegida revendedor", ar: "مقفلة من الموزع" },
  "Supprimer cette playlist": { en: "Delete this playlist", es: "Eliminar esta lista", pt: "Excluir esta playlist", ar: "حذف هذه القائمة" },
  "Rappel : vos sources locales ajoutées directement dans ApazPlayer restent indépendantes et privées.": {
    en: "Reminder: local sources added directly in ApazPlayer remain independent and private.",
    es: "Recordatorio: tus fuentes locales añadidas en ApazPlayer siguen siendo independientes y privadas.",
    pt: "Lembrete: suas fontes locais adicionadas no ApazPlayer continuam independentes e privadas.",
    ar: "تذكير: المصادر المحلية المضافة مباشرة في ApazPlayer تبقى مستقلة وخاصة.",
  },
  "Connexion impossible.": { en: "Unable to sign in.", es: "No se pudo iniciar sesión.", pt: "Não foi possível entrar.", ar: "تعذر تسجيل الدخول." },
  "Erreur réseau.": { en: "Network error.", es: "Error de red.", pt: "Erro de rede.", ar: "خطأ في الشبكة." },
  "Code invalide.": { en: "Invalid code.", es: "Código inválido.", pt: "Código inválido.", ar: "رمز غير صالح." },
  "Paiement annulé. Aucun montant n'a été débité.": {
    en: "Payment cancelled. No amount was charged.",
    es: "Pago cancelado. No se ha realizado ningún cargo.",
    pt: "Pagamento cancelado. Nenhum valor foi cobrado.",
    ar: "تم إلغاء الدفع. لم يتم خصم أي مبلغ.",
  },
  "Code activé avec succès ! Votre licence est désormais active.": {
    en: "Code redeemed successfully! Your license is now active.",
    es: "¡Código activado con éxito! Tu licencia ya está activa.",
    pt: "Código ativado com sucesso! Sua licença já está ativa.",
    ar: "تم تفعيل الرمز بنجاح! رخصتك نشطة الآن.",
  },
  "Playlist retirée de votre appareil.": {
    en: "Playlist removed from your device.",
    es: "Lista eliminada de tu dispositivo.",
    pt: "Playlist removida do seu dispositivo.",
    ar: "تمت إزالة القائمة من جهازك.",
  },

  // Portal Client legacy keys
  "Portail d'Activation & Playlists": {
    en: "Activation & Playlists Portal",
    es: "Portal de Activación y Listas",
    pt: "Portal de Ativação e Playlists",
    ar: "بوابة التفعيل وقوائم التشغيل",
  },
  "Connectez votre appareil": { en: "Connect your device", es: "Conecta tu dispositivo", pt: "Conecte seu dispositivo", ar: "اربط جهازك" },
  "Saisissez l'Adresse MAC et la Device Key affichées dans ApazPlayer (ou scannez le QR code sur votre écran).": {
    en: "Enter the MAC Address and Device Key displayed in ApazPlayer (or scan the QR code on your screen).",
    es: "Introduce la Dirección MAC y la Device Key mostradas en ApazPlayer (o escanea el código QR en tu pantalla).",
    pt: "Digite o Endereço MAC e a Device Key exibidos no ApazPlayer (ou escaneie o QR code na sua tela).",
    ar: "أدخل عنوان MAC ومفتاح الجهاز المعروضين في ApazPlayer (أو امسح رمز QR على شاشتك).",
  },
  "Accéder à mon appareil": { en: "Access my device", es: "Acceder a mi dispositivo", pt: "Acessar meu dispositivo", ar: "الدخول إلى جهازي" },
  "Connexion…": { en: "Connecting…", es: "Conectando…", pt: "Conectando…", ar: "جاري الاتصال…" },
  "Statut de la licence": { en: "License status", es: "Estado de la licencia", pt: "Status da licença", ar: "حالة الرخصة" },
  "Essai gratuit": { en: "Free trial", es: "Prueba gratis", pt: "Teste grátis", ar: "تجربة مجانية" },
  "Expiré": { en: "Expired", es: "Expirado", pt: "Expirado", ar: "منتهي" },
  "Actif": { en: "Active", es: "Activo", pt: "Ativo", ar: "نشط" },
  "À vie": { en: "Lifetime", es: "De por vida", pt: "Vitalício", ar: "مدى الحياة" },
  "Mes Playlists": { en: "My Playlists", es: "Mis Listas", pt: "Minhas Playlists", ar: "قوائم التشغيل" },
  "Activation": { en: "Activation", es: "Activación", pt: "Ativação", ar: "التفعيل" },
  "Ajouter une playlist": { en: "Add playlist", es: "Añadir lista", pt: "Adicionar playlist", ar: "إضافة قائمة تشغيل" },
  "Ajouter": { en: "Add", es: "Añadir", pt: "Adicionar", ar: "إضافة" },
  "Supprimer": { en: "Delete", es: "Eliminar", pt: "Excluir", ar: "حذف" },
  "Enregistrer": { en: "Save", es: "Guardar", pt: "Salvar", ar: "حفظ" },
  "Annuler": { en: "Cancel", es: "Cancelar", pt: "Cancelar", ar: "إلغاء" },
  "Payer par carte (Stripe)": { en: "Pay by card (Stripe)", es: "Pagar con tarjeta (Stripe)", pt: "Pagar com cartão (Stripe)", ar: "الدفع بالبطاقة (Stripe)" },
  "Payer avec PayPal": { en: "Pay with PayPal", es: "Pagar con PayPal", pt: "Pagar com PayPal", ar: "الدفع عبر PayPal" },
  "Utiliser un code Voucher": { en: "Redeem a Voucher code", es: "Usar un código Voucher", pt: "Usar um código Voucher", ar: "استخدام رمز قسيمة" },
  "Appliquer le code": { en: "Apply code", es: "Aplicar código", pt: "Aplicar código", ar: "تطبيق الرمز" },
  "Changer d'appareil": { en: "Switch device", es: "Cambiar dispositivo", pt: "Trocar dispositivo", ar: "تغيير الجهاز" },
  "Régénérer la Device Key": { en: "Regenerate Device Key", es: "Regenerar Device Key", pt: "Regenerar Device Key", ar: "إعادة توليد مفتاح الجهاز" },
  "Nom de la playlist": { en: "Playlist name", es: "Nombre de la lista", pt: "Nome da playlist", ar: "اسم القائمة" },
  "Lien M3U / M3U8": { en: "M3U / M3U8 link", es: "Enlace M3U / M3U8", pt: "Link M3U / M3U8", ar: "رابط M3U / M3U8" },
  "Serveur Xtream": { en: "Xtream server", es: "Servidor Xtream", pt: "Servidor Xtream", ar: "خادم Xtream" },
  "Nom d'utilisateur": { en: "Username", es: "Usuario", pt: "Usuário", ar: "اسم المستخدم" },
  "Aucune playlist enregistrée pour le moment.": {
    en: "No playlist saved yet.",
    es: "Ninguna lista guardada todavía.",
    pt: "Nenhuma playlist salva ainda.",
    ar: "لا توجد قوائم تشغيل محفوظة حالياً.",
  },
  "Paiement confirmé ! Votre licence est désormais active.": {
    en: "Payment confirmed! Your license is now active.",
    es: "¡Pago confirmado! Tu licencia ya está activa.",
    pt: "Pagamento confirmado! Sua licença já está ativa.",
    ar: "تم تأكيد الدفع! رخصتك نشطة الآن.",
  },

  // Reseller & Admin common labels
  "Crédits disponibles": { en: "Available credits", es: "Créditos disponibles", pt: "Créditos disponíveis", ar: "الرصيد المتاح" },
  "Activer un appareil": { en: "Activate a device", es: "Activar un dispositivo", pt: "Ativar um dispositivo", ar: "تفعيل جهاز" },
  "Acheter des crédits": { en: "Buy credits", es: "Comprar créditos", pt: "Comprar créditos", ar: "شراء رصيد" },
  "Sous-revendeurs": { en: "Sub-resellers", es: "Sub-revendedores", pt: "Sub-revendedores", ar: "الموزعون الفرعيون" },
  "Transfert MAC": { en: "MAC Transfer", es: "Transferencia MAC", pt: "Transferência MAC", ar: "نقل MAC" },
  "Remplacement DNS": { en: "DNS Replace", es: "Reemplazo DNS", pt: "Troca DNS", ar: "تغيير DNS" },
  "Appareils": { en: "Devices", es: "Dispositivos", pt: "Dispositivos", ar: "الأجهزة" },
  "Vouchers": { en: "Vouchers", es: "Vouchers", pt: "Vouchers", ar: "القسائم" },
  "Tarifs": { en: "Pricing", es: "Precios", pt: "Preços", ar: "الأسعار" },
  "Vue d'ensemble": { en: "Overview", es: "Resumen", pt: "Visão geral", ar: "نظرة عامة" },
  "Rechercher": { en: "Search", es: "Buscar", pt: "Pesquisar", ar: "بحث" },
};

export function normalizeLang(raw?: string | null): PanelLang {
  if (!raw) return "fr";
  const low = raw.trim().toLowerCase().slice(0, 2);
  if (low === "en" || low === "es" || low === "pt" || low === "ar" || low === "fr") {
    return low;
  }
  return "fr";
}

export function translatePanelText(text: string, lang: PanelLang): string {
  if (lang === "fr") return text;
  const key = text.replace(/\u2019/g, "'").replace(/\s+/g, " ").trim();
  if (!key) return text;
  const lead = text.match(/^\s*/)?.[0] ?? "";
  const trail = text.match(/\s*$/)?.[0] ?? "";

  const entry = DICT[key];
  if (entry?.[lang]) return lead + entry[lang] + trail;

  // Dynamic patterns
  let m = key.match(/^Playlists synchronisées \((\d+)\)$/);
  if (m) {
    const t = { en: `Synced playlists (${m[1]})`, es: `Listas sincronizadas (${m[1]})`, pt: `Playlists sincronizadas (${m[1]})`, ar: `قوائم التشغيل المتزامنة (${m[1]})` }[lang];
    return lead + t + trail;
  }
  m = key.match(/^(\d+) jour\(s\) restant\(s\) — fin le (.+)$/);
  if (m) {
    const t = { en: `${m[1]} day(s) left — ends ${m[2]}`, es: `${m[1]} día(s) restante(s) — termina ${m[2]}`, pt: `${m[1]} dia(s) restante(s) — termina ${m[2]}`, ar: `متبقي ${m[1]} يوم — تنتهي ${m[2]}` }[lang];
    return lead + t + trail;
  }
  m = key.match(/^\((\d+) jours restants\)\.$/);
  if (m) {
    const t = { en: `(${m[1]} days remaining).`, es: `(${m[1]} días restantes).`, pt: `(${m[1]} dias restantes).`, ar: `(متبقي ${m[1]} يوماً).` }[lang];
    return lead + t + trail;
  }
  m = key.match(/^Hôte : (.+) · Mise à jour le (.+)$/);
  if (m) {
    const t = { en: `Host: ${m[1]} · Updated ${m[2]}`, es: `Host: ${m[1]} · Actualizado ${m[2]}`, pt: `Host: ${m[1]} · Atualizado ${m[2]}`, ar: `المضيف: ${m[1]} · آخر تحديث ${m[2]}` }[lang];
    return lead + t + trail;
  }
  return text;
}

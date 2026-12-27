"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Crown,
  Mail,
  Send,
  Tv,
  Users,
} from "lucide-react";
import { BrandHeader } from "@/components/BrandHeader";
import { SupportHoursBanner } from "@/components/SupportHoursBanner";
import { usePanelI18n } from "@/components/PanelI18nProvider";
import type { PanelLang } from "@/lib/i18n";

interface SupportCopy {
  status: string;
  title: string;
  subtitle: string;
  vipTitle: string;
  vipSubtitle: string;
  vipPlaceholder: string;
  vipBtn: string;
  vipHint: string;
  tgTitle: string;
  tgSub: string;
  portalTitle: string;
  portalSub: string;
  mailTitle: string;
  mailSub: string;
  faqTitle: string;
  faqs: Array<{ q: string; a: string }>;
  resellerLink: string;
}

const SUPPORT_COPY: Record<PanelLang, SupportCopy> = {
  fr: {
    status: "Support en ligne",
    title: "Support ApazPlayer",
    subtitle: "Besoin d'aide ? Contactez notre équipe ou accédez à votre Espace Membre.",
    vipTitle: "Espace Membre VIP",
    vipSubtitle: "Saisissez le code affiché dans les paramètres de votre application.",
    vipPlaceholder: "APZ-XXXXXX",
    vipBtn: "Continuer",
    vipHint: "ApazPlayer → Paramètres → Espace Membre",
    tgTitle: "Telegram",
    tgSub: "Réponse rapide · @apazplayer",
    portalTitle: "Portail Client",
    portalSub: "Playlists & licences MAC",
    mailTitle: "Email",
    mailSub: "support@apazplayer.com",
    faqTitle: "Questions fréquentes",
    faqs: [
      {
        q: "Comment ajouter ma playlist sans taper sur ma TV ?",
        a: "Scannez le QR code depuis votre téléphone pour ouvrir le Portail Client, ajoutez votre lien Xtream ou M3U, puis actualisez ApazPlayer.",
      },
      {
        q: "Comment activer une licence 1 An ou À Vie ?",
        a: "Rendez-vous sur le Portail Client et activez instantanément par carte (Stripe), PayPal ou code prépayé.",
      },
      {
        q: "ApazPlayer fournit-il des chaînes ou abonnements ?",
        a: "Non. ApazPlayer est uniquement un lecteur multimédia logiciel et ne fournit aucun contenu.",
      },
    ],
    resellerLink: "Espace Revendeurs",
  },
  en: {
    status: "Support online",
    title: "ApazPlayer Support",
    subtitle: "Need help? Contact our team or open your Member Area.",
    vipTitle: "VIP Member Area",
    vipSubtitle: "Enter the personal code shown in your app settings.",
    vipPlaceholder: "APZ-XXXXXX",
    vipBtn: "Continue",
    vipHint: "ApazPlayer → Settings → Member Area",
    tgTitle: "Telegram",
    tgSub: "Fast reply · @apazplayer",
    portalTitle: "Client Portal",
    portalSub: "Playlists & MAC licenses",
    mailTitle: "Email",
    mailSub: "support@apazplayer.com",
    faqTitle: "Frequently Asked Questions",
    faqs: [
      {
        q: "How do I add a playlist without typing on my TV?",
        a: "Scan the QR code on your phone to open the Client Portal, add your Xtream or M3U link, then refresh ApazPlayer.",
      },
      {
        q: "How do I activate a 1-Year or Lifetime license?",
        a: "Open the Client Portal and activate instantly via card (Stripe), PayPal, or a prepaid code.",
      },
      {
        q: "Does ApazPlayer provide TV channels or subscriptions?",
        a: "No. ApazPlayer is strictly a software media player and provides no content.",
      },
    ],
    resellerLink: "Reseller Area",
  },
  es: {
    status: "Soporte en línea",
    title: "Mi Cuenta y Soporte",
    subtitle: "Accede a tu espacio miembro o contacta con nuestro equipo.",
    vipTitle: "Espacio Miembro VIP",
    vipSubtitle: "Introduce el código que aparece en los ajustes de tu app.",
    vipPlaceholder: "APZ-XXXXXX",
    vipBtn: "Continuar",
    vipHint: "ApazPlayer → Ajustes → Soporte",
    tgTitle: "Telegram",
    tgSub: "Respuesta rápida · @apazplayer",
    portalTitle: "Portal Cliente",
    portalSub: "Listas y licencias MAC",
    mailTitle: "Email",
    mailSub: "support@apazplayer.com",
    faqTitle: "Preguntas frecuentes",
    faqs: [
      {
        q: "¿Cómo añadir mi lista sin escribir en la TV?",
        a: "Escanea el código QR con tu móvil para abrir el Portal Cliente, añade tu cuenta Xtream o M3U y actualiza ApazPlayer.",
      },
      {
        q: "¿Cómo activo una licencia de 1 Año o De por vida?",
        a: "Desde el Portal Cliente puedes activar al instante con tarjeta (Stripe), PayPal o código prepago.",
      },
      {
        q: "¿ApazPlayer incluye canales o suscripciones?",
        a: "No. ApazPlayer es solo un reproductor multimedia y no incluye ningún contenido.",
      },
    ],
    resellerLink: "Área Revendedores",
  },
  pt: {
    status: "Suporte online",
    title: "Minha Conta e Suporte",
    subtitle: "Acesse sua área de membro ou fale com nossa equipe.",
    vipTitle: "Área de Membro VIP",
    vipSubtitle: "Digite o código exibido nas configurações do aplicativo.",
    vipPlaceholder: "APZ-XXXXXX",
    vipBtn: "Continuar",
    vipHint: "ApazPlayer → Configurações → Suporte",
    tgTitle: "Telegram",
    tgSub: "Resposta rápida · @apazplayer",
    portalTitle: "Portal do Cliente",
    portalSub: "Playlists e licenças MAC",
    mailTitle: "Email",
    mailSub: "support@apazplayer.com",
    faqTitle: "Perguntas frequentes",
    faqs: [
      {
        q: "Como adicionar minha playlist sem digitar na TV?",
        a: "Leia o código QR no telemóvel para abrir o Portal do Cliente, adicione sua conta Xtream ou M3U e atualize o ApazPlayer.",
      },
      {
        q: "Como ativar uma licença de 1 Ano ou Vitalícia?",
        a: "No Portal do Cliente, ative instantaneamente via cartão (Stripe), PayPal ou código pré-pago.",
      },
      {
        q: "O ApazPlayer fornece canais ou assinaturas?",
        a: "Não. O ApazPlayer é apenas um reprodutor de mídia e não fornece nenhum conteúdo.",
      },
    ],
    resellerLink: "Área Revendedores",
  },
  ar: {
    status: "الدعم متصل",
    title: "حسابي والدعم",
    subtitle: "ادخل إلى مساحة الأعضاء أو تواصل مع فريقنا.",
    vipTitle: "مساحة الأعضاء VIP",
    vipSubtitle: "أدخل الرمز الظاهر في إعدادات التطبيق.",
    vipPlaceholder: "APZ-XXXXXX",
    vipBtn: "متابعة",
    vipHint: "ApazPlayer ← الإعدادات ← الدعم",
    tgTitle: "Telegram",
    tgSub: "رد سريع · @apazplayer",
    portalTitle: "بوابة العميل",
    portalSub: "القوائم وتراخيص MAC",
    mailTitle: "البريد الإلكتروني",
    mailSub: "support@apazplayer.com",
    faqTitle: "الأسئلة الشائعة",
    faqs: [
      {
        q: "كيف أضيف قائمتي دون الكتابة على التلفاز؟",
        a: "امسح رمز QR بهاتفك لفتح بوابة العميل، أضف حساب Xtream أو رابط M3U، ثم حدّث التطبيق.",
      },
      {
        q: "كيف أفعّل ترخيص سنة واحدة أو مدى الحياة؟",
        a: "من بوابة العميل يمكنك التفعيل فوراً عبر البطاقة (Stripe) أو PayPal أو رمز مسبق الدفع.",
      },
      {
        q: "هل يوفر ApazPlayer قنوات أو اشتراكات؟",
        a: "لا. ApazPlayer مشغل وسائط برمجي فقط ولا يوفر أي محتوى.",
      },
    ],
    resellerLink: "مساحة الموزعين",
  },
  ja: {
    status: "サポート対応中",
    title: "アカウント＆サポート",
    subtitle: "メンバーエリアへのアクセス、またはサポートへのご連絡。",
    vipTitle: "VIP メンバーエリア",
    vipSubtitle: "アプリの設定に表示されているコードを入力してください。",
    vipPlaceholder: "APZ-XXXXXX",
    vipBtn: "続ける",
    vipHint: "ApazPlayer → 設定 → サポート",
    tgTitle: "Telegram",
    tgSub: "迅速対応 · @apazplayer",
    portalTitle: "クライアントポータル",
    portalSub: "プレイリスト・MACライセンス",
    mailTitle: "メール",
    mailSub: "support@apazplayer.com",
    faqTitle: "よくある質問",
    faqs: [
      {
        q: "TVで文字入力せずにプレイリストを追加するには？",
        a: "スマホでQRコードをスキャンしてクライアントポータルを開き、XtreamまたはM3Uを追加してアプリを更新してください。",
      },
      {
        q: "1年・永久ライセンスはどうやって有効化しますか？",
        a: "クライアントポータルからStripe、PayPal、またはプリペイドコードで即座に有効化できます。",
      },
      {
        q: "ApazPlayerはチャンネルや契約を提供していますか？",
        a: "いいえ。ApazPlayerはソフトウェアメディアプレーヤー専用であり、コンテンツは含まれません。",
      },
    ],
    resellerLink: "販売代理店エリア",
  },
  zh: {
    status: "在线支持",
    title: "我的账户与支持",
    subtitle: "进入会员专区或联系我们的团队。",
    vipTitle: "VIP 会员专区",
    vipSubtitle: "输入应用设置中显示的专属会员码。",
    vipPlaceholder: "APZ-XXXXXX",
    vipBtn: "继续",
    vipHint: "ApazPlayer → 设置 → 会员专区",
    tgTitle: "Telegram",
    tgSub: "快速回复 · @apazplayer",
    portalTitle: "客户门户",
    portalSub: "播放列表与 MAC 许可证",
    mailTitle: "电子邮件",
    mailSub: "support@apazplayer.com",
    faqTitle: "常见问题",
    faqs: [
      {
        q: "如何在电视上免输入添加播放列表？",
        a: "用手机扫描二维码打开客户门户，添加您的 Xtream 或 M3U 链接，然后刷新 ApazPlayer 即可。",
      },
      {
        q: "如何激活 1 年或终身许可证？",
        a: "打开客户门户，通过银行卡 (Stripe)、PayPal 或预付激活码即可即时激活。",
      },
      {
        q: "ApazPlayer 是否提供电视频道或订阅服务？",
        a: "不提供。ApazPlayer 仅是一款软件媒体播放器，不提供任何内容。",
      },
    ],
    resellerLink: "经销商专区",
  },
  ru: {
    status: "Поддержка онлайн",
    title: "Мой аккаунт и поддержка",
    subtitle: "Откройте личный кабинет участника или свяжитесь с нашей командой.",
    vipTitle: "VIP-кабинет участника",
    vipSubtitle: "Введите персональный код из настроек приложения.",
    vipPlaceholder: "APZ-XXXXXX",
    vipBtn: "Продолжить",
    vipHint: "ApazPlayer → Настройки → Кабинет участника",
    tgTitle: "Telegram",
    tgSub: "Быстрый ответ · @apazplayer",
    portalTitle: "Клиентский портал",
    portalSub: "Плейлисты и MAC-лицензии",
    mailTitle: "Эл. почта",
    mailSub: "support@apazplayer.com",
    faqTitle: "Частые вопросы",
    faqs: [
      {
        q: "Как добавить плейлист без ввода с пульта ТВ?",
        a: "Отсканируйте QR-код телефоном, чтобы открыть Клиентский портал, добавьте ссылку Xtream или M3U и обновите ApazPlayer.",
      },
      {
        q: "Как активировать лицензию на 1 год или Навсегда?",
        a: "Откройте Клиентский портал и активируйте мгновенно картой (Stripe), через PayPal или предоплаченным кодом.",
      },
      {
        q: "Предоставляет ли ApazPlayer телеканалы или подписки?",
        a: "Нет. ApazPlayer — это исключительно программный медиаплеер, который не предоставляет никакого контента.",
      },
    ],
    resellerLink: "Кабинет реселлеров",
  },
  de: {
    status: "Support online",
    title: "Mein Konto & Support",
    subtitle: "Greife auf deinen Mitgliederbereich zu oder kontaktiere unser Team.",
    vipTitle: "VIP-Mitgliederbereich",
    vipSubtitle: "Gib deinen persönlichen Code aus den App-Einstellungen ein.",
    vipPlaceholder: "APZ-XXXXXX",
    vipBtn: "Weiter",
    vipHint: "ApazPlayer → Einstellungen → Mitgliederbereich",
    tgTitle: "Telegram",
    tgSub: "Schnelle Antwort · @apazplayer",
    portalTitle: "Kundenportal",
    portalSub: "Playlists & MAC-Lizenzen",
    mailTitle: "E-Mail",
    mailSub: "support@apazplayer.com",
    faqTitle: "Häufige Fragen",
    faqs: [
      {
        q: "Wie füge ich eine Playlist hinzu, ohne auf dem TV tippen zu müssen?",
        a: "Scanne den QR-Code mit deinem Smartphone, um das Kundenportal zu öffnen, füge deinen Xtream- oder M3U-Link hinzu und aktualisiere ApazPlayer.",
      },
      {
        q: "Wie aktiviere ich eine 1-Jahres- oder lebenslange Lizenz?",
        a: "Öffne das Kundenportal und aktiviere sofort per Karte (Stripe), PayPal oder Prepaid-Code.",
      },
      {
        q: "Stellt ApazPlayer TV-Sender oder Abonnements bereit?",
        a: "Nein. ApazPlayer ist ausschließlich ein Software-Mediaplayer und stellt keinerlei Inhalte bereit.",
      },
    ],
    resellerLink: "Reseller-Bereich",
  },
  it: {
    status: "Supporto online",
    title: "Il mio account e supporto",
    subtitle: "Accedi alla tua area membri o contatta il nostro team.",
    vipTitle: "Area Membri VIP",
    vipSubtitle: "Inserisci il tuo codice personale visibile nelle impostazioni dell'app.",
    vipPlaceholder: "APZ-XXXXXX",
    vipBtn: "Continua",
    vipHint: "ApazPlayer → Impostazioni → Area Membri",
    tgTitle: "Telegram",
    tgSub: "Risposta rapida · @apazplayer",
    portalTitle: "Portale Clienti",
    portalSub: "Playlist e licenze MAC",
    mailTitle: "Email",
    mailSub: "support@apazplayer.com",
    faqTitle: "Domande frequenti",
    faqs: [
      {
        q: "Come aggiungo la mia playlist senza scrivere sulla TV?",
        a: "Scansiona il codice QR con il telefono per aprire il Portale Clienti, aggiungi il link Xtream o M3U e aggiorna ApazPlayer.",
      },
      {
        q: "Come attivo la licenza da 1 anno o a vita?",
        a: "Apri il Portale Clienti e attiva subito con carta (Stripe), PayPal o codice prepagato.",
      },
      {
        q: "ApazPlayer fornisce canali TV o abbonamenti?",
        a: "No. ApazPlayer è esclusivamente un lettore multimediale software e non fornisce alcun contenuto.",
      },
    ],
    resellerLink: "Area Rivenditori",
  },
  nl: {
    status: "Support online",
    title: "Mijn account & support",
    subtitle: "Ga naar je ledengebied of neem contact op met ons team.",
    vipTitle: "VIP-ledengebied",
    vipSubtitle: "Vul je persoonlijke code in uit de app-instellingen.",
    vipPlaceholder: "APZ-XXXXXX",
    vipBtn: "Doorgaan",
    vipHint: "ApazPlayer → Instellingen → Ledengebied",
    tgTitle: "Telegram",
    tgSub: "Snel antwoord · @apazplayer",
    portalTitle: "Klantenportaal",
    portalSub: "Afspeellijsten & MAC-licenties",
    mailTitle: "E-mail",
    mailSub: "support@apazplayer.com",
    faqTitle: "Veelgestelde vragen",
    faqs: [
      {
        q: "Hoe voeg ik mijn afspeellijst toe zonder op de tv te typen?",
        a: "Scan de QR-code met je telefoon om het Klantenportaal te openen, voeg je Xtream- of M3U-link toe en vernieuw ApazPlayer.",
      },
      {
        q: "Hoe activeer ik een 1-jarige of levenslange licentie?",
        a: "Open het Klantenportaal en activeer direct via kaart (Stripe), PayPal of prepaidcode.",
      },
      {
        q: "Levert ApazPlayer tv-zenders of abonnementen?",
        a: "Nee. ApazPlayer is uitsluitend een software-mediaspeler en levert geen enkele content.",
      },
    ],
    resellerLink: "Reseller-omgeving",
  },
  pl: {
    status: "Wsparcie online",
    title: "Moje konto i wsparcie",
    subtitle: "Otwórz strefę członkowską lub skontaktuj się z naszym zespołem.",
    vipTitle: "Strefa Członkowska VIP",
    vipSubtitle: "Wpisz swój osobisty kod z ustawień aplikacji.",
    vipPlaceholder: "APZ-XXXXXX",
    vipBtn: "Kontynuuj",
    vipHint: "ApazPlayer → Ustawienia → Strefa Członkowska",
    tgTitle: "Telegram",
    tgSub: "Szybka odpowiedź · @apazplayer",
    portalTitle: "Portal Klienta",
    portalSub: "Listy i licencje MAC",
    mailTitle: "E-mail",
    mailSub: "support@apazplayer.com",
    faqTitle: "Najczęściej zadawane pytania",
    faqs: [
      {
        q: "Jak dodać listę bez wpisywania na telewizorze?",
        a: "Zeskanuj kod QR telefonem, aby otworzyć Portal Klienta, dodaj link Xtream lub M3U i odśwież ApazPlayer.",
      },
      {
        q: "Jak aktywować licencję na 1 rok lub dożywotnią?",
        a: "Otwórz Portal Klienta i aktywuj od razu kartą (Stripe), PayPal lub kodem przedpłaconym.",
      },
      {
        q: "Czy ApazPlayer dostarcza kanały TV lub subskrypcje?",
        a: "Nie. ApazPlayer jest wyłącznie odtwarzaczem multimedialnym i nie dostarcza żadnych treści.",
      },
    ],
    resellerLink: "Strefa Partnerów",
  },
  tr: {
    status: "Destek çevrimiçi",
    title: "Hesabım ve destek",
    subtitle: "Üye alanınızı açın veya ekibimizle iletişime geçin.",
    vipTitle: "VIP Üye Alanı",
    vipSubtitle: "Uygulama ayarlarında gösterilen kişisel kodunuzu girin.",
    vipPlaceholder: "APZ-XXXXXX",
    vipBtn: "Devam et",
    vipHint: "ApazPlayer → Ayarlar → Üye Alanı",
    tgTitle: "Telegram",
    tgSub: "Hızlı yanıt · @apazplayer",
    portalTitle: "Müşteri Portalı",
    portalSub: "Listeler ve MAC lisansları",
    mailTitle: "E-posta",
    mailSub: "support@apazplayer.com",
    faqTitle: "Sıkça sorulan sorular",
    faqs: [
      {
        q: "TV'de yazmadan listemi nasıl eklerim?",
        a: "Müşteri Portalını açmak için QR kodu telefonunuzla tarayın, Xtream veya M3U bağlantınızı ekleyin ve ApazPlayer'ı yenileyin.",
      },
      {
        q: "1 yıllık veya ömür boyu lisansı nasıl etkinleştiririm?",
        a: "Müşteri Portalını açıp kart (Stripe), PayPal veya ön ödemeli kod ile anında etkinleştirin.",
      },
      {
        q: "ApazPlayer TV kanalları veya abonelik sağlıyor mu?",
        a: "Hayır. ApazPlayer yalnızca bir yazılım medya oynatıcısıdır ve hiçbir içerik sağlamaz.",
      },
    ],
    resellerLink: "Bayi Alanı",
  },
};

export default function SupportPage() {
  const router = useRouter();
  const { lang } = usePanelI18n();
  const copy = SUPPORT_COPY[lang] ?? SUPPORT_COPY.fr;
  const langSuffix = `?lang=${lang}`;
  const [memberCode, setMemberCode] = useState("");

  function handleVipSubmit(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    params.set("lang", lang);
    const cleaned = memberCode.trim().toUpperCase();
    if (cleaned) params.set("code", cleaned);
    router.push(`/vip?${params.toString()}`);
  }

  return (
    <div className="min-h-screen" data-no-i18n>
      <BrandHeader />

      <main className="mx-auto max-w-4xl px-5 pb-24 pt-12 sm:px-8 sm:pt-20">
        {/* Centered Apple-style Hero */}
        <section className="mx-auto max-w-xl text-center">
          <div className="inline-flex items-center gap-2 text-xs font-medium tracking-wide text-[#8e9bb5]">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            <span>{copy.status}</span>
          </div>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-5xl sm:leading-[1.08]">
            {copy.title}
          </h1>
          <p className="mt-3 text-base font-normal text-[#8e9bb5] sm:text-lg">
            {copy.subtitle}
          </p>
          <div className="mt-6 text-start">
            <SupportHoursBanner lang={lang} />
          </div>
        </section>

        {/* VIP Member Access — Clean Frosted Surface */}
        <section className="mt-12 sm:mt-14">
          <div className="relative overflow-hidden rounded-[28px] border border-white/[0.09] bg-white/[0.03] p-6 backdrop-blur-2xl sm:p-9">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-amber-300/[0.07] blur-3xl"
            />
            <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="max-w-sm space-y-2">
                <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-amber-300">
                  <Crown className="h-4 w-4" />
                  <span>VIP</span>
                </div>
                <h2 className="text-xl font-semibold tracking-tight text-white sm:text-2xl">
                  {copy.vipTitle}
                </h2>
                <p className="text-sm leading-relaxed text-[#8e9bb5]">
                  {copy.vipSubtitle}
                </p>
              </div>

              <form onSubmit={handleVipSubmit} className="w-full max-w-sm space-y-2.5">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    id="panel-vip-code"
                    type="text"
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={24}
                    value={memberCode}
                    onChange={(e) => setMemberCode(e.target.value)}
                    placeholder={copy.vipPlaceholder}
                    aria-label={copy.vipTitle}
                    dir="ltr"
                    className="mac-mono w-full flex-1 rounded-2xl border border-white/12 bg-black/30 px-4 py-3 text-sm font-medium uppercase tracking-wider text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30 focus:bg-black/45"
                  />
                  <button
                    type="submit"
                    className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-white px-5 py-3 text-sm font-semibold text-[#060911] transition hover:bg-white/90 active:scale-[0.98]"
                  >
                    <span>{copy.vipBtn}</span>
                    <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                  </button>
                </div>
                <p className="text-center text-xs text-[#6e7e99] sm:text-start">
                  {copy.vipHint}
                </p>
              </form>
            </div>
          </div>
        </section>

        {/* Direct Channels — 3 Minimal Interactive Tiles */}
        <section className="mt-5 grid gap-3.5 sm:grid-cols-3">
          <a
            href="https://t.me/apazplayer"
            target="_blank"
            rel="noopener noreferrer"
            className="group flex flex-col justify-between gap-6 rounded-3xl border border-white/[0.08] bg-white/[0.025] p-6 backdrop-blur-xl transition duration-200 hover:border-white/[0.16] hover:bg-white/[0.05]"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-sky-400/12 text-sky-300">
                <Send className="h-4.5 w-4.5" />
              </span>
              <ArrowUpRight className="h-4 w-4 text-[#5d6b85] transition duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white" />
            </div>
            <div>
              <h3 className="text-base font-semibold tracking-tight text-white">
                {copy.tgTitle}
              </h3>
              <p className="mt-1 text-xs text-[#8e9bb5]">{copy.tgSub}</p>
            </div>
          </a>

          <Link
            href={`/portal${langSuffix}`}
            className="group flex flex-col justify-between gap-6 rounded-3xl border border-white/[0.08] bg-white/[0.025] p-6 backdrop-blur-xl transition duration-200 hover:border-white/[0.16] hover:bg-white/[0.05]"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-[#7dede5]/12 text-[#7dede5]">
                <Tv className="h-4.5 w-4.5" />
              </span>
              <ArrowRight className="h-4 w-4 text-[#5d6b85] transition duration-200 group-hover:translate-x-0.5 group-hover:text-white rtl:rotate-180" />
            </div>
            <div>
              <h3 className="text-base font-semibold tracking-tight text-white">
                {copy.portalTitle}
              </h3>
              <p className="mt-1 text-xs text-[#8e9bb5]">{copy.portalSub}</p>
            </div>
          </Link>

          <a
            href="mailto:support@apazplayer.com?subject=ApazPlayer%20Support"
            className="group flex flex-col justify-between gap-6 rounded-3xl border border-white/[0.08] bg-white/[0.025] p-6 backdrop-blur-xl transition duration-200 hover:border-white/[0.16] hover:bg-white/[0.05]"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-white/[0.08] text-white/90">
                <Mail className="h-4.5 w-4.5" />
              </span>
              <ArrowUpRight className="h-4 w-4 text-[#5d6b85] transition duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white" />
            </div>
            <div>
              <h3 className="text-base font-semibold tracking-tight text-white">
                {copy.mailTitle}
              </h3>
              <p className="mt-1 text-xs text-[#8e9bb5]">{copy.mailSub}</p>
            </div>
          </a>
        </section>

        {/* Minimal FAQ */}
        <section className="mx-auto mt-16 max-w-2xl sm:mt-20">
          <h2 className="text-center text-lg font-semibold tracking-tight text-white sm:text-xl">
            {copy.faqTitle}
          </h2>
          <div className="mt-6 divide-y divide-white/[0.08] border-y border-white/[0.08]">
            {copy.faqs.map((item, idx) => (
              <details key={idx} className="group py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-medium text-white/95 transition hover:text-white">
                  <span>{item.q}</span>
                  <ChevronDown className="h-4 w-4 shrink-0 text-[#6e7e99] transition-transform duration-200 group-open:rotate-180 group-open:text-white" />
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-[#8e9bb5]">
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </section>

        {/* Quiet Footer */}
        <footer className="mt-16 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-6 text-xs text-[#6e7e99]">
          <span>© 2026 ApazPlayer</span>
          <Link
            href={`/reseller${langSuffix}`}
            className="inline-flex items-center gap-1.5 transition hover:text-white"
          >
            <Users className="h-3.5 w-3.5" />
            {copy.resellerLink}
          </Link>
        </footer>
      </main>
    </div>
  );
}

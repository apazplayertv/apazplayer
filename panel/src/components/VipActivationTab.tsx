"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  CreditCard,
  Crown,
  Gift,
  KeyRound,
  ListMusic,
  Loader2,
  Mail,
  MessageSquare,
  MonitorSmartphone,
  Pencil,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from "lucide-react";
import type { PanelLang } from "@/lib/i18n";
import type { MemberMePayload } from "@/components/VipMemberHub";
import { AppDownloadsSection } from "@/components/AppDownloadsSection";
import { VipMultiScreenCard } from "@/components/VipMultiScreenCard";
import { VipFamilyProfilesCard } from "@/components/VipFamilyProfilesCard";
import { VipLinkedDevicesCard } from "@/components/VipLinkedDevicesCard";
import { getChristmasFlashSaleStatus, getPortalMultiPacks } from "@/lib/portal-packs";
import { formatAppVersionLabel } from "@/lib/app-version";
import { trackVipEvent } from "@/lib/vip-analytics";
import {
  formatLocalApproxPrice,
  LOCAL_CURRENCY_NOTE,
  resolveLocalCurrency,
} from "@/lib/local-currency";

interface Copy {
  badge: string;
  title: string;
  sub: string;
  step1: string;
  step2: string;
  step3: string;
  availableTitle: string;
  autoSelectedHint: string;
  memberLabel: string;
  memberPlaceholder: string;
  voucherLabel: string;
  voucherPlaceholder: string;
  checking: string;
  deviceFound: string;
  currentDeviceHint: string;
  submit: string;
  submitting: string;
  successTitle: string;
  successSub: string;
  openMessages: string;
  activateAnother: string;
  noVoucherHint: string;
  noVoucherBtn: string;
  errGeneric: string;
}

const COPY: Record<PanelLang, Copy> = {
  fr: {
    badge: "Activation instantanée",
    title: "Activer un appareil",
    sub: "Entrez le n° membre de votre application + votre code voucher. La MAC est détectée automatiquement.",
    step1: "Installez l'app ci-dessous",
    step2: "Relevez le n° APZ-XXXXXX",
    step3: "Activez en 1 clic",
    availableTitle: "Vos codes disponibles",
    autoSelectedHint: "Pré-rempli automatiquement",
    memberLabel: "N° membre de l'application",
    memberPlaceholder: "APZ-XXXXXX",
    voucherLabel: "Code Voucher",
    voucherPlaceholder: "APZ2-XXXX-XXXX",
    checking: "Vérification de l'appareil…",
    deviceFound: "Appareil détecté",
    currentDeviceHint: "Appareil actuel",
    submit: "Activer maintenant",
    submitting: "Activation…",
    successTitle: "Appareil activé !",
    successSub: "Confirmation envoyée dans votre messagerie et par e-mail. Relancez simplement l'app.",
    openMessages: "Voir ma Messagerie",
    activateAnother: "Activer un autre appareil",
    noVoucherHint: "Pas encore de voucher 2ᵉ écran ?",
    noVoucherBtn: "Récupérer mon code offert",
    errGeneric: "Activation impossible. Vérifiez le code.",
  },
  en: {
    badge: "Instant activation",
    title: "Activate a device",
    sub: "Enter your app's member number + voucher code. The MAC address is matched automatically.",
    step1: "Install the app below",
    step2: "Find your APZ-XXXXXX code",
    step3: "Activate in 1 click",
    availableTitle: "Your available codes",
    autoSelectedHint: "Auto-filled",
    memberLabel: "App member number",
    memberPlaceholder: "APZ-XXXXXX",
    voucherLabel: "Voucher code",
    voucherPlaceholder: "APZ2-XXXX-XXXX",
    checking: "Checking device…",
    deviceFound: "Device matched",
    currentDeviceHint: "Current device",
    submit: "Activate now",
    submitting: "Activating…",
    successTitle: "Device activated!",
    successSub: "Confirmation sent to your Messages and email. Simply restart the app.",
    openMessages: "Open Messages",
    activateAnother: "Activate another device",
    noVoucherHint: "Need your free 2nd-screen voucher?",
    noVoucherBtn: "Claim free code",
    errGeneric: "Activation failed. Please check your code.",
  },
  es: {
    badge: "Activación instantánea",
    title: "Activar un dispositivo",
    sub: "Introduce el n.º de miembro de tu app + código voucher. La MAC se detecta automáticamente.",
    step1: "Instala la app abajo",
    step2: "Anota el n.º APZ-XXXXXX",
    step3: "Activa en 1 clic",
    availableTitle: "Tus códigos disponibles",
    autoSelectedHint: "Rellenado automáticamente",
    memberLabel: "N.º de miembro de la app",
    memberPlaceholder: "APZ-XXXXXX",
    voucherLabel: "Código Voucher",
    voucherPlaceholder: "APZ2-XXXX-XXXX",
    checking: "Verificando dispositivo…",
    deviceFound: "Dispositivo detectado",
    currentDeviceHint: "Dispositivo actual",
    submit: "Activar ahora",
    submitting: "Activando…",
    successTitle: "¡Dispositivo activado!",
    successSub: "Confirmación enviada a Mensajería y correo. Reinicia la app.",
    openMessages: "Abrir Mensajería",
    activateAnother: "Activar otro dispositivo",
    noVoucherHint: "¿Aún no tienes tu voucher gratis?",
    noVoucherBtn: "Obtener código gratis",
    errGeneric: "No se pudo activar. Revisa el código.",
  },
  pt: {
    badge: "Ativação instantânea",
    title: "Ativar um aparelho",
    sub: "Informe o n.º de membro do app + código voucher. O MAC é detectado automaticamente.",
    step1: "Instale o app abaixo",
    step2: "Veja o n.º APZ-XXXXXX",
    step3: "Ative em 1 clique",
    availableTitle: "Seus códigos disponíveis",
    autoSelectedHint: "Preenchido automaticamente",
    memberLabel: "N.º de membro do app",
    memberPlaceholder: "APZ-XXXXXX",
    voucherLabel: "Código Voucher",
    voucherPlaceholder: "APZ2-XXXX-XXXX",
    checking: "Verificando aparelho…",
    deviceFound: "Aparelho detectado",
    currentDeviceHint: "Aparelho atual",
    submit: "Ativar agora",
    submitting: "Ativando…",
    successTitle: "Aparelho ativado!",
    successSub: "Confirmação enviada em Mensagens e e-mail. Reinicie o app.",
    openMessages: "Abrir Mensagens",
    activateAnother: "Ativar outro aparelho",
    noVoucherHint: "Ainda não pegou seu voucher grátis?",
    noVoucherBtn: "Pegar código grátis",
    errGeneric: "Não foi possível ativar. Verifique o código.",
  },
  ar: {
    badge: "تفعيل فوري",
    title: "تفعيل جهاز",
    sub: "أدخل رقم العضو للتطبيق الجديد + رمز القسيمة ليتم التفعيل تلقائياً.",
    step1: "ثبّت التطبيق أدناه",
    step2: "انسخ رقم APZ-XXXXXX",
    step3: "فعّل بنقرة واحدة",
    availableTitle: "رموزك المتاحة",
    autoSelectedHint: "مُعبّأ تلقائياً",
    memberLabel: "رقم عضو التطبيق",
    memberPlaceholder: "APZ-XXXXXX",
    voucherLabel: "رمز القسيمة",
    voucherPlaceholder: "APZ2-XXXX-XXXX",
    checking: "جاري التحقق من الجهاز…",
    deviceFound: "تم العثور على الجهاز",
    currentDeviceHint: "الجهاز الحالي",
    submit: "تفعيل الآن",
    submitting: "جاري التفعيل…",
    successTitle: "تم تفعيل الجهاز!",
    successSub: "تم إرسال التأكيد إلى الرسائل والبريد. أعد تشغيل التطبيق.",
    openMessages: "فتح الرسائل",
    activateAnother: "تفعيل جهاز آخر",
    noVoucherHint: "لم تحصل على قسيمتك المجانية بعد؟",
    noVoucherBtn: "احصل على الرمز",
    errGeneric: "تعذر التفعيل. تحقق من الرمز.",
  },
  ja: {
    badge: "即時有効化",
    title: "端末を有効化",
    sub: "新しいアプリのメンバー番号とバウチャーを入力すると、MACアドレスを自動認識して有効化します。",
    step1: "下のアプリをインストール",
    step2: "APZ-XXXXXX を確認",
    step3: "ワンクリックで有効化",
    availableTitle: "利用可能なコード",
    autoSelectedHint: "自動入力済み",
    memberLabel: "アプリのメンバー番号",
    memberPlaceholder: "APZ-XXXXXX",
    voucherLabel: "バウチャーコード",
    voucherPlaceholder: "APZ2-XXXX-XXXX",
    checking: "端末を確認中…",
    deviceFound: "端末を確認しました",
    currentDeviceHint: "現在の端末",
    submit: "今すぐ有効化",
    submitting: "有効化中…",
    successTitle: "有効化が完了しました！",
    successSub: "メッセージとメールに確認を送信しました。アプリを再起動してください。",
    openMessages: "メッセージを開く",
    activateAnother: "別の端末を有効化",
    noVoucherHint: "無料バウチャーをまだ受け取っていませんか？",
    noVoucherBtn: "無料コードを取得",
    errGeneric: "有効化できませんでした。",
  },
  zh: {
    badge: "即时激活",
    title: "激活设备",
    sub: "输入新应用的会员编号和激活码，系统将自动匹配 MAC 并激活。",
    step1: "安装下方官方应用",
    step2: "查看 APZ-XXXXXX 编号",
    step3: "一键激活",
    availableTitle: "您的可用激活码",
    autoSelectedHint: "已自动填写",
    memberLabel: "应用会员编号",
    memberPlaceholder: "APZ-XXXXXX",
    voucherLabel: "激活码",
    voucherPlaceholder: "APZ2-XXXX-XXXX",
    checking: "正在验证设备…",
    deviceFound: "已匹配设备",
    currentDeviceHint: "当前设备",
    submit: "立即激活",
    submitting: "正在激活…",
    successTitle: "设备已激活！",
    successSub: "确认信息已发送至站内信和邮箱，重启应用即可生效。",
    openMessages: "查看消息",
    activateAnother: "激活另一台设备",
    noVoucherHint: "还没领取免费跨设备激活码？",
    noVoucherBtn: "领取免费激活码",
    errGeneric: "激活失败，请检查激活码。",
  },
  ru: {
    badge: "Мгновенная активация",
    title: "Активировать устройство",
    sub: "Введите номер участника нового приложения и ваучер — MAC определится автоматически.",
    step1: "Установите приложение ниже",
    step2: "Найдите номер APZ-XXXXXX",
    step3: "Активируйте в 1 клик",
    availableTitle: "Доступные коды",
    autoSelectedHint: "Заполнено автоматически",
    memberLabel: "Номер участника",
    memberPlaceholder: "APZ-XXXXXX",
    voucherLabel: "Код ваучера",
    voucherPlaceholder: "APZ2-XXXX-XXXX",
    checking: "Проверка устройства…",
    deviceFound: "Устройство найдено",
    currentDeviceHint: "Текущее устройство",
    submit: "Активировать",
    submitting: "Активация…",
    successTitle: "Устройство активировано!",
    successSub: "Подтверждение отправлено в Сообщения и на почту. Перезапустите приложение.",
    openMessages: "Открыть сообщения",
    activateAnother: "Активировать другое",
    noVoucherHint: "Ещё нет бесплатного ваучера?",
    noVoucherBtn: "Получить бесплатно",
    errGeneric: "Ошибка активации. Проверьте код.",
  },
  de: {
    badge: "Sofortige Aktivierung",
    title: "Ein Gerät aktivieren",
    sub: "Gib die Mitgliedsnummer deiner App + Gutscheincode ein. Die MAC-Adresse wird automatisch zugeordnet.",
    step1: "Installiere die App unten",
    step2: "Finde deinen APZ-XXXXXX-Code",
    step3: "In 1 Klick aktivieren",
    availableTitle: "Deine verfügbaren Codes",
    autoSelectedHint: "Automatisch ausgefüllt",
    memberLabel: "Mitgliedsnummer der App",
    memberPlaceholder: "APZ-XXXXXX",
    voucherLabel: "Gutscheincode",
    voucherPlaceholder: "APZ2-XXXX-XXXX",
    checking: "Gerät wird überprüft…",
    deviceFound: "Gerät zugeordnet",
    currentDeviceHint: "Aktuelles Gerät",
    submit: "Jetzt aktivieren",
    submitting: "Aktivierung…",
    successTitle: "Gerät aktiviert!",
    successSub: "Bestätigung an deine Nachrichten und E-Mail gesendet. Starte einfach die App neu.",
    openMessages: "Nachrichten öffnen",
    activateAnother: "Ein weiteres Gerät aktivieren",
    noVoucherHint: "Brauchst du deinen kostenlosen 2nd-Screen-Gutschein?",
    noVoucherBtn: "Kostenlosen Code anfordern",
    errGeneric: "Aktivierung fehlgeschlagen. Bitte überprüfe deinen Code."
  },
  it: {
    badge: "Attivazione istantanea",
    title: "Attiva un dispositivo",
    sub: "Inserisci il numero di membro della tua app + codice voucher. L'indirizzo MAC viene abbinato automaticamente.",
    step1: "Installa l'app qui sotto",
    step2: "Trova il tuo codice APZ-XXXXXX",
    step3: "Attiva con 1 clic",
    availableTitle: "I tuoi codici disponibili",
    autoSelectedHint: "Compilato automaticamente",
    memberLabel: "Numero di membro dell'app",
    memberPlaceholder: "APZ-XXXXXX",
    voucherLabel: "Codice voucher",
    voucherPlaceholder: "APZ2-XXXX-XXXX",
    checking: "Controllando il dispositivo…",
    deviceFound: "Dispositivo abbinato",
    currentDeviceHint: "Dispositivo attuale",
    submit: "Attiva ora",
    submitting: "Attivazione…",
    successTitle: "Dispositivo attivato!",
    successSub: "Conferma inviata ai tuoi Messaggi e email. Riavvia semplicemente l'app.",
    openMessages: "Apri Messaggi",
    activateAnother: "Attiva un altro dispositivo",
    noVoucherHint: "Hai bisogno del tuo voucher gratuito per il secondo schermo?",
    noVoucherBtn: "Richiedi codice gratuito",
    errGeneric: "Attivazione fallita. Controlla il tuo codice."
  },
  nl: {
    badge: "Directe activatie",
    title: "Activeer een apparaat",
    sub: "Voer het lidnummer van je app + vouchercode in. Het MAC-adres wordt automatisch gematcht.",
    step1: "Installeer de app hieronder",
    step2: "Vind je APZ-XXXXXX-code",
    step3: "Activeer met 1 klik",
    availableTitle: "Je beschikbare codes",
    autoSelectedHint: "Automatisch ingevuld",
    memberLabel: "App-lidnummer",
    memberPlaceholder: "APZ-XXXXXX",
    voucherLabel: "Vouchercode",
    voucherPlaceholder: "APZ2-XXXX-XXXX",
    checking: "Apparaat controleren…",
    deviceFound: "Apparaat gematcht",
    currentDeviceHint: "Huidig apparaat",
    submit: "Activeer nu",
    submitting: "Bezig met activeren…",
    successTitle: "Apparaat geactiveerd!",
    successSub: "Bevestiging verzonden naar je Berichten en e-mail. Start de app gewoon opnieuw op.",
    openMessages: "Berichten openen",
    activateAnother: "Activeer een ander apparaat",
    noVoucherHint: "Heb je je gratis 2e-scherm voucher nodig?",
    noVoucherBtn: "Vraag gratis code aan",
    errGeneric: "Activatie mislukt. Controleer je code."
  },
  pl: {
    badge: "Natychmiastowa aktywacja",
    title: "Aktywuj urządzenie",
    sub: "Wpisz kod członkowski z aplikacji + kod vouchera. Adres MAC zostanie dopasowany automatycznie.",
    step1: "Zainstaluj aplikację poniżej",
    step2: "Znajdź swój kod APZ-XXXXXX",
    step3: "Aktywuj jednym kliknięciem",
    availableTitle: "Twoje dostępne kody",
    autoSelectedHint: "Wypełniono automatycznie",
    memberLabel: "Kod członkowski aplikacji",
    memberPlaceholder: "APZ-XXXXXX",
    voucherLabel: "Kod vouchera",
    voucherPlaceholder: "APZ2-XXXX-XXXX",
    checking: "Sprawdzanie urządzenia…",
    deviceFound: "Urządzenie dopasowane",
    currentDeviceHint: "Bieżące urządzenie",
    submit: "Aktywuj teraz",
    submitting: "Aktywowanie…",
    successTitle: "Urządzenie aktywowane!",
    successSub: "Potwierdzenie wysłane do Wiadomości i na e-mail. Uruchom ponownie aplikację.",
    openMessages: "Otwórz wiadomości",
    activateAnother: "Aktywuj kolejne urządzenie",
    noVoucherHint: "Potrzebujesz darmowego vouchera na 2. ekran?",
    noVoucherBtn: "Odbierz darmowy kod",
    errGeneric: "Aktywacja nie powiodła się. Sprawdź swój kod."
  },
  tr: {
    badge: "Anında aktivasyon",
    title: "Cihaz etkinleştir",
    sub: "Uygulamanızın üye kodunu + kupon kodunu girin. MAC adresi otomatik eşleşir.",
    step1: "Aşağıdan uygulamayı yükleyin",
    step2: "APZ-XXXXXX kodunuzu bulun",
    step3: "1 tıkla etkinleştirin",
    availableTitle: "Mevcut kodlarınız",
    autoSelectedHint: "Otomatik dolduruldu",
    memberLabel: "Uygulama üye kodu",
    memberPlaceholder: "APZ-XXXXXX",
    voucherLabel: "Kupon kodu",
    voucherPlaceholder: "APZ2-XXXX-XXXX",
    checking: "Cihaz kontrol ediliyor…",
    deviceFound: "Cihaz eşleşti",
    currentDeviceHint: "Mevcut cihaz",
    submit: "Şimdi etkinleştir",
    submitting: "Etkinleştiriliyor…",
    successTitle: "Cihaz etkinleştirildi!",
    successSub: "Onay mesajlarınıza ve e-postanıza gönderildi. Uygulamayı yeniden başlatın.",
    openMessages: "Mesajları aç",
    activateAnother: "Başka bir cihaz etkinleştir",
    noVoucherHint: "Ücretsiz 2. ekran kuponunuz mu gerekiyor?",
    noVoucherBtn: "Ücretsiz kod iste",
    errGeneric: "Aktivasyon başarısız. Kodunuzu kontrol edin."
  },
};

const MEMBER_CODE_RE = /^APZ-[A-Z2-9]{6}$/;

interface TargetDevicePreview {
  member_code: string;
  platform: string;
  masked_mac: string;
  effective_status: string;
  is_current_device: boolean;
}

interface OverviewCopy {
  profileTitle: string;
  twoFaOn: string;
  twoFaOff: string;
  copied: string;
  copy: string;
  licenseTitle: string;
  statusTrial: string;
  statusActive1y: string;
  statusLifetime: string;
  statusExpired: string;
  daysLeft: (n: number) => string;
  expiresOn: (d: string) => string;
  noDevice: string;
  vipTitle: string;
  vipNone: string;
  vipOrdersCount: (n: number) => string;
  vipValidating: string;
  vipValidated: string;
  trialPending: string;
  trialActive: string;
  trialExpired: string;
  trialAvailable: string;
  playlistsTitle: string;
  playlistsSub: (cloud: number, local: number) => string;
  codesTitle: string;
  codesSub: (avail: number, used: number) => string;
  codesSectionTitle: string;
  codeAvailable: string;
  codeUsed: string;
  useCodeBtn: string;
  usedOn: (d: string) => string;
  ordersSectionTitle: string;
  giftCodeLabel: string;
}

const OVERVIEW_COPY: Record<PanelLang, OverviewCopy> = {
  fr: {
    profileTitle: "Mon profil",
    twoFaOn: "2FA active",
    twoFaOff: "2FA inactive",
    copied: "Copié",
    copy: "Copier",
    licenseTitle: "Licence ApazPlayer",
    statusTrial: "Essai gratuit",
    statusActive1y: "Active · 1 an",
    statusLifetime: "Active · À vie",
    statusExpired: "Expirée",
    daysLeft: (n) => `${n} j restant${n > 1 ? "s" : ""}`,
    expiresOn: (d) => `Jusqu'au ${d}`,
    noDevice: "Aucun appareil lié",
    vipTitle: "Pass VIP",
    vipNone: "Aucun Pass VIP actif",
    vipOrdersCount: (n) => `${n} commande${n > 1 ? "s" : ""} Pass VIP`,
    vipValidating: "En validation",
    vipValidated: "Validé",
    trialPending: "Essai 24 h en attente",
    trialActive: "Essai 24 h actif",
    trialExpired: "Essai 24 h utilisé",
    trialAvailable: "Essai 24 h disponible",
    playlistsTitle: "Playlists",
    playlistsSub: (c, l) => `${c} cloud · ${l} locale${l > 1 ? "s" : ""}`,
    codesTitle: "Codes & vouchers",
    codesSub: (a, u) => `${a} dispo · ${u} utilisé${u > 1 ? "s" : ""}`,
    codesSectionTitle: "Mes codes d'activation",
    codeAvailable: "Disponible",
    codeUsed: "Utilisé",
    useCodeBtn: "Utiliser",
    usedOn: (d) => `Utilisé le ${d}`,
    ordersSectionTitle: "Mes commandes Pass VIP",
    giftCodeLabel: "Bon licence 1 an offert",
  },
  en: {
    profileTitle: "My profile",
    twoFaOn: "2FA on",
    twoFaOff: "2FA off",
    copied: "Copied",
    copy: "Copy",
    licenseTitle: "ApazPlayer license",
    statusTrial: "Free trial",
    statusActive1y: "Active · 1 year",
    statusLifetime: "Active · Lifetime",
    statusExpired: "Expired",
    daysLeft: (n) => `${n} day${n > 1 ? "s" : ""} left`,
    expiresOn: (d) => `Until ${d}`,
    noDevice: "No device linked",
    vipTitle: "VIP Pass",
    vipNone: "No active VIP Pass",
    vipOrdersCount: (n) => `${n} VIP Pass order${n > 1 ? "s" : ""}`,
    vipValidating: "Validating",
    vipValidated: "Validated",
    trialPending: "24h trial pending",
    trialActive: "24h trial active",
    trialExpired: "24h trial used",
    trialAvailable: "24h trial available",
    playlistsTitle: "Playlists",
    playlistsSub: (c, l) => `${c} cloud · ${l} local`,
    codesTitle: "Codes & vouchers",
    codesSub: (a, u) => `${a} available · ${u} used`,
    codesSectionTitle: "My activation codes",
    codeAvailable: "Available",
    codeUsed: "Used",
    useCodeBtn: "Use",
    usedOn: (d) => `Used on ${d}`,
    ordersSectionTitle: "My VIP Pass orders",
    giftCodeLabel: "Free 1-year license voucher",
  },
  es: {
    profileTitle: "Mi perfil",
    twoFaOn: "2FA activo",
    twoFaOff: "2FA inactivo",
    copied: "Copiado",
    copy: "Copiar",
    licenseTitle: "Licencia ApazPlayer",
    statusTrial: "Prueba gratis",
    statusActive1y: "Activa · 1 año",
    statusLifetime: "Activa · De por vida",
    statusExpired: "Expirada",
    daysLeft: (n) => `${n} día${n > 1 ? "s" : ""} restante${n > 1 ? "s" : ""}`,
    expiresOn: (d) => `Hasta el ${d}`,
    noDevice: "Sin dispositivo",
    vipTitle: "Pase VIP",
    vipNone: "Sin Pase VIP activo",
    vipOrdersCount: (n) => `${n} pedido${n > 1 ? "s" : ""} Pase VIP`,
    vipValidating: "Validando",
    vipValidated: "Validado",
    trialPending: "Prueba 24 h pendiente",
    trialActive: "Prueba 24 h activa",
    trialExpired: "Prueba 24 h usada",
    trialAvailable: "Prueba 24 h disponible",
    playlistsTitle: "Playlists",
    playlistsSub: (c, l) => `${c} nube · ${l} local${l > 1 ? "es" : ""}`,
    codesTitle: "Códigos y vouchers",
    codesSub: (a, u) => `${a} disp. · ${u} usado${u > 1 ? "s" : ""}`,
    codesSectionTitle: "Mis códigos de activación",
    codeAvailable: "Disponible",
    codeUsed: "Usado",
    useCodeBtn: "Usar",
    usedOn: (d) => `Usado el ${d}`,
    ordersSectionTitle: "Mis pedidos Pase VIP",
    giftCodeLabel: "Voucher 1 año gratis",
  },
  pt: {
    profileTitle: "Meu perfil",
    twoFaOn: "2FA ativo",
    twoFaOff: "2FA inativo",
    copied: "Copiado",
    copy: "Copiar",
    licenseTitle: "Licença ApazPlayer",
    statusTrial: "Teste grátis",
    statusActive1y: "Ativa · 1 ano",
    statusLifetime: "Ativa · Vitalícia",
    statusExpired: "Expirada",
    daysLeft: (n) => `${n} dia${n > 1 ? "s" : ""} restante${n > 1 ? "s" : ""}`,
    expiresOn: (d) => `Até ${d}`,
    noDevice: "Sem aparelho vinculado",
    vipTitle: "Passe VIP",
    vipNone: "Nenhum Passe VIP ativo",
    vipOrdersCount: (n) => `${n} pedido${n > 1 ? "s" : ""} Passe VIP`,
    vipValidating: "Em validação",
    vipValidated: "Validado",
    trialPending: "Teste 24 h pendente",
    trialActive: "Teste 24 h ativo",
    trialExpired: "Teste 24 h usado",
    trialAvailable: "Teste 24 h disponível",
    playlistsTitle: "Playlists",
    playlistsSub: (c, l) => `${c} nuvem · ${l} loca${l > 1 ? "is" : "l"}`,
    codesTitle: "Códigos e vouchers",
    codesSub: (a, u) => `${a} disp. · ${u} usado${u > 1 ? "s" : ""}`,
    codesSectionTitle: "Meus códigos de ativação",
    codeAvailable: "Disponível",
    codeUsed: "Usado",
    useCodeBtn: "Usar",
    usedOn: (d) => `Usado em ${d}`,
    ordersSectionTitle: "Meus pedidos Passe VIP",
    giftCodeLabel: "Voucher 1 ano grátis",
  },
  ar: {
    profileTitle: "ملفي الشخصي",
    twoFaOn: "2FA مفعل",
    twoFaOff: "2FA غير مفعل",
    copied: "تم النسخ",
    copy: "نسخ",
    licenseTitle: "رخصة ApazPlayer",
    statusTrial: "تجربة مجانية",
    statusActive1y: "نشطة · سنة",
    statusLifetime: "نشطة · مدى الحياة",
    statusExpired: "منتهية",
    daysLeft: (n) => `متبقي ${n} يوم`,
    expiresOn: (d) => `حتى ${d}`,
    noDevice: "لا يوجد جهاز مرتبط",
    vipTitle: "بطاقة VIP",
    vipNone: "لا توجد بطاقة VIP نشطة",
    vipOrdersCount: (n) => `${n} طلب VIP`,
    vipValidating: "قيد التحقق",
    vipValidated: "مؤكد",
    trialPending: "تجربة 24 س بالانتظار",
    trialActive: "تجربة 24 س نشطة",
    trialExpired: "تم استخدام تجربة 24 س",
    trialAvailable: "تجربة 24 س متاحة",
    playlistsTitle: "قوائم التشغيل",
    playlistsSub: (c, l) => `${c} سحابة · ${l} محلية`,
    codesTitle: "الرموز والقسائم",
    codesSub: (a, u) => `${a} متاح · ${u} مستخدم`,
    codesSectionTitle: "رموز التفعيل الخاصة بي",
    codeAvailable: "متاح",
    codeUsed: "مستخدم",
    useCodeBtn: "استخدام",
    usedOn: (d) => `استُخدم في ${d}`,
    ordersSectionTitle: "طلبات بطاقة VIP",
    giftCodeLabel: "قسيمة رخصة سنة مجانية",
  },
  ja: {
    profileTitle: "マイプロフィール",
    twoFaOn: "2FA 有効",
    twoFaOff: "2FA 無効",
    copied: "コピー済",
    copy: "コピー",
    licenseTitle: "ApazPlayer ライセンス",
    statusTrial: "無料トライアル",
    statusActive1y: "有効 · 1年",
    statusLifetime: "有効 · 永久",
    statusExpired: "期限切れ",
    daysLeft: (n) => `残り ${n} 日`,
    expiresOn: (d) => `${d} まで`,
    noDevice: "端末未連携",
    vipTitle: "VIPパス",
    vipNone: "有効なVIPパスなし",
    vipOrdersCount: (n) => `VIP注文 ${n}件`,
    vipValidating: "確認中",
    vipValidated: "承認済",
    trialPending: "24時間お試し申請中",
    trialActive: "24時間お試し有効",
    trialExpired: "24時間お試し利用済",
    trialAvailable: "24時間お試し可能",
    playlistsTitle: "プレイリスト",
    playlistsSub: (c, l) => `クラウド ${c} · ローカル ${l}`,
    codesTitle: "コード・バウチャー",
    codesSub: (a, u) => `利用可 ${a} · 使用済 ${u}`,
    codesSectionTitle: "有効化コード一覧",
    codeAvailable: "利用可能",
    codeUsed: "使用済",
    useCodeBtn: "使う",
    usedOn: (d) => `使用日: ${d}`,
    ordersSectionTitle: "VIPパス注文履歴",
    giftCodeLabel: "無料1年ライセンスバウチャー",
  },
  zh: {
    profileTitle: "我的资料",
    twoFaOn: "2FA 已启用",
    twoFaOff: "2FA 未启用",
    copied: "已复制",
    copy: "复制",
    licenseTitle: "ApazPlayer 许可证",
    statusTrial: "免费试用",
    statusActive1y: "有效 · 1 年",
    statusLifetime: "有效 · 终身",
    statusExpired: "已过期",
    daysLeft: (n) => `剩余 ${n} 天`,
    expiresOn: (d) => `有效期至 ${d}`,
    noDevice: "未绑定设备",
    vipTitle: "VIP 通行证",
    vipNone: "暂无有效 VIP 通行证",
    vipOrdersCount: (n) => `${n} 个 VIP 订单`,
    vipValidating: "审核中",
    vipValidated: "已确认",
    trialPending: "24 小时试用待激活",
    trialActive: "24 小时试用生效中",
    trialExpired: "24 小时试用已使用",
    trialAvailable: "可申请 24 小时试用",
    playlistsTitle: "播放列表",
    playlistsSub: (c, l) => `云端 ${c} · 本地 ${l}`,
    codesTitle: "激活码与兑换券",
    codesSub: (a, u) => `可用 ${a} · 已用 ${u}`,
    codesSectionTitle: "我的激活码",
    codeAvailable: "可用",
    codeUsed: "已使用",
    useCodeBtn: "使用",
    usedOn: (d) => `使用于 ${d}`,
    ordersSectionTitle: "我的 VIP 订单",
    giftCodeLabel: "赠送 1 年许可证兑换码",
  },
  ru: {
    profileTitle: "Мой профиль",
    twoFaOn: "2FA вкл.",
    twoFaOff: "2FA выкл.",
    copied: "Скопировано",
    copy: "Копировать",
    licenseTitle: "Лицензия ApazPlayer",
    statusTrial: "Пробный период",
    statusActive1y: "Активна · 1 год",
    statusLifetime: "Активна · Навсегда",
    statusExpired: "Истекла",
    daysLeft: (n) => `Осталось ${n} дн.`,
    expiresOn: (d) => `До ${d}`,
    noDevice: "Нет привязанного устройства",
    vipTitle: "VIP-пропуск",
    vipNone: "Нет активного VIP-пропуска",
    vipOrdersCount: (n) => `Заказов VIP: ${n}`,
    vipValidating: "На проверке",
    vipValidated: "Подтверждён",
    trialPending: "Тест 24 ч ожидает активации",
    trialActive: "Тест 24 ч активен",
    trialExpired: "Тест 24 ч использован",
    trialAvailable: "Тест 24 ч доступен",
    playlistsTitle: "Плейлисты",
    playlistsSub: (c, l) => `Облако ${c} · Локал. ${l}`,
    codesTitle: "Коды и ваучеры",
    codesSub: (a, u) => `Дост. ${a} · Исп. ${u}`,
    codesSectionTitle: "Мои коды активации",
    codeAvailable: "Доступен",
    codeUsed: "Использован",
    useCodeBtn: "Использовать",
    usedOn: (d) => `Использован ${d}`,
    ordersSectionTitle: "Мои заказы VIP",
    giftCodeLabel: "Подарочный ваучер на 1 год",
  },
  de: {
    profileTitle: "Mein Profil",
    twoFaOn: "2FA aktiv",
    twoFaOff: "2FA inaktiv",
    copied: "Kopiert",
    copy: "Kopieren",
    licenseTitle: "ApazPlayer-Lizenz",
    statusTrial: "Gratis-Testphase",
    statusActive1y: "Aktiv · 1 Jahr",
    statusLifetime: "Aktiv · Lebenslang",
    statusExpired: "Abgelaufen",
    daysLeft: (n) => `Noch ${n} Tag${n > 1 ? "e" : ""}`,
    expiresOn: (d) => `Bis ${d}`,
    noDevice: "Kein Gerät verknüpft",
    vipTitle: "VIP-Pass",
    vipNone: "Kein aktiver VIP-Pass",
    vipOrdersCount: (n) => `${n} VIP-Bestellung${n > 1 ? "en" : ""}`,
    vipValidating: "In Prüfung",
    vipValidated: "Bestätigt",
    trialPending: "24-Std.-Test ausstehend",
    trialActive: "24-Std.-Test aktiv",
    trialExpired: "24-Std.-Test genutzt",
    trialAvailable: "24-Std.-Test verfügbar",
    playlistsTitle: "Playlists",
    playlistsSub: (c, l) => `${c} Cloud · ${l} lokal`,
    codesTitle: "Codes & Gutscheine",
    codesSub: (a, u) => `${a} frei · ${u} genutzt`,
    codesSectionTitle: "Meine Aktivierungscodes",
    codeAvailable: "Verfügbar",
    codeUsed: "Verwendet",
    useCodeBtn: "Nutzen",
    usedOn: (d) => `Genutzt am ${d}`,
    ordersSectionTitle: "Meine VIP-Bestellungen",
    giftCodeLabel: "Gratis 1-Jahres-Lizenzcode",
  },
  it: {
    profileTitle: "Il mio profilo",
    twoFaOn: "2FA attivo",
    twoFaOff: "2FA inattivo",
    copied: "Copiato",
    copy: "Copia",
    licenseTitle: "Licenza ApazPlayer",
    statusTrial: "Prova gratuita",
    statusActive1y: "Attiva · 1 anno",
    statusLifetime: "Attiva · A vita",
    statusExpired: "Scaduta",
    daysLeft: (n) => `${n} giorn${n > 1 ? "i" : "o"} rimast${n > 1 ? "i" : "o"}`,
    expiresOn: (d) => `Fino al ${d}`,
    noDevice: "Nessun dispositivo collegato",
    vipTitle: "Pass VIP",
    vipNone: "Nessun Pass VIP attivo",
    vipOrdersCount: (n) => `${n} ordin${n > 1 ? "i" : "e"} VIP`,
    vipValidating: "In verifica",
    vipValidated: "Convalidato",
    trialPending: "Prova 24 h in attesa",
    trialActive: "Prova 24 h attiva",
    trialExpired: "Prova 24 h usata",
    trialAvailable: "Prova 24 h disponibile",
    playlistsTitle: "Playlist",
    playlistsSub: (c, l) => `${c} cloud · ${l} local${l > 1 ? "i" : "e"}`,
    codesTitle: "Codici e voucher",
    codesSub: (a, u) => `${a} disp. · ${u} usat${u > 1 ? "i" : "o"}`,
    codesSectionTitle: "I miei codici di attivazione",
    codeAvailable: "Disponibile",
    codeUsed: "Usato",
    useCodeBtn: "Usa",
    usedOn: (d) => `Usato il ${d}`,
    ordersSectionTitle: "I miei ordini VIP",
    giftCodeLabel: "Voucher 1 anno omaggio",
  },
  nl: {
    profileTitle: "Mijn profiel",
    twoFaOn: "2FA aan",
    twoFaOff: "2FA uit",
    copied: "Gekopieerd",
    copy: "Kopiëren",
    licenseTitle: "ApazPlayer-licentie",
    statusTrial: "Gratis proef",
    statusActive1y: "Actief · 1 jaar",
    statusLifetime: "Actief · Levenslang",
    statusExpired: "Verlopen",
    daysLeft: (n) => `Nog ${n} dag${n > 1 ? "en" : ""}`,
    expiresOn: (d) => `Tot ${d}`,
    noDevice: "Geen apparaat gekoppeld",
    vipTitle: "VIP-pas",
    vipNone: "Geen actieve VIP-pas",
    vipOrdersCount: (n) => `${n} VIP-bestelling${n > 1 ? "en" : ""}`,
    vipValidating: "In controle",
    vipValidated: "Bevestigd",
    trialPending: "24u-test in afwachting",
    trialActive: "24u-test actief",
    trialExpired: "24u-test gebruikt",
    trialAvailable: "24u-test beschikbaar",
    playlistsTitle: "Afspeellijsten",
    playlistsSub: (c, l) => `${c} cloud · ${l} lokaal`,
    codesTitle: "Codes & vouchers",
    codesSub: (a, u) => `${a} vrij · ${u} gebruikt`,
    codesSectionTitle: "Mijn activeringscodes",
    codeAvailable: "Beschikbaar",
    codeUsed: "Gebruikt",
    useCodeBtn: "Gebruiken",
    usedOn: (d) => `Gebruikt op ${d}`,
    ordersSectionTitle: "Mijn VIP-bestellingen",
    giftCodeLabel: "Gratis 1-jaar licentiecode",
  },
  pl: {
    profileTitle: "Mój profil",
    twoFaOn: "2FA wł.",
    twoFaOff: "2FA wył.",
    copied: "Skopiowano",
    copy: "Kopiuj",
    licenseTitle: "Licencja ApazPlayer",
    statusTrial: "Okres próbny",
    statusActive1y: "Aktywna · 1 rok",
    statusLifetime: "Aktywna · Dożywotnia",
    statusExpired: "Wygasła",
    daysLeft: (n) => `Zostało ${n} dni`,
    expiresOn: (d) => `Do ${d}`,
    noDevice: "Brak powiązanego urządzenia",
    vipTitle: "VIP Pass",
    vipNone: "Brak aktywnego VIP Pass",
    vipOrdersCount: (n) => `${n} zamówień VIP`,
    vipValidating: "Weryfikacja",
    vipValidated: "Zatwierdzono",
    trialPending: "Test 24h oczekuje",
    trialActive: "Test 24h aktywny",
    trialExpired: "Test 24h wykorzystany",
    trialAvailable: "Test 24h dostępny",
    playlistsTitle: "Listy odtwarzania",
    playlistsSub: (c, l) => `${c} chmura · ${l} lokalnie`,
    codesTitle: "Kody i vouchery",
    codesSub: (a, u) => `${a} wolne · ${u} użyte`,
    codesSectionTitle: "Moje kody aktywacyjne",
    codeAvailable: "Dostępny",
    codeUsed: "Użyty",
    useCodeBtn: "Użyj",
    usedOn: (d) => `Użyto ${d}`,
    ordersSectionTitle: "Moje zamówienia VIP",
    giftCodeLabel: "Darmowy kod na 1 rok",
  },
  tr: {
    profileTitle: "Profilim",
    twoFaOn: "2FA açık",
    twoFaOff: "2FA kapalı",
    copied: "Kopyalandı",
    copy: "Kopyala",
    licenseTitle: "ApazPlayer Lisansı",
    statusTrial: "Ücretsiz deneme",
    statusActive1y: "Aktif · 1 yıl",
    statusLifetime: "Aktif · Ömür boyu",
    statusExpired: "Süresi doldu",
    daysLeft: (n) => `${n} gün kaldı`,
    expiresOn: (d) => `${d} tarihine kadar`,
    noDevice: "Bağlı cihaz yok",
    vipTitle: "VIP Pass",
    vipNone: "Aktif VIP Pass yok",
    vipOrdersCount: (n) => `${n} VIP siparişi`,
    vipValidating: "Doğrulanıyor",
    vipValidated: "Onaylandı",
    trialPending: "24 saat test bekliyor",
    trialActive: "24 saat test aktif",
    trialExpired: "24 saat test kullanıldı",
    trialAvailable: "24 saat test mevcut",
    playlistsTitle: "Oynatma listeleri",
    playlistsSub: (c, l) => `${c} bulut · ${l} yerel`,
    codesTitle: "Kodlar ve kuponlar",
    codesSub: (a, u) => `${a} müsait · ${u} kullanıldı`,
    codesSectionTitle: "Aktivasyon kodlarım",
    codeAvailable: "Müsait",
    codeUsed: "Kullanıldı",
    useCodeBtn: "Kullan",
    usedOn: (d) => `${d} tarihinde kullanıldı`,
    ordersSectionTitle: "VIP siparişlerim",
    giftCodeLabel: "Ücretsiz 1 yıllık lisans kodu",
  },
};

const CONTACT_COPY: Record<
  PanelLang,
  {
    title: string;
    sub: string;
    savedBadge: string;
    emailPh: string;
    namePh: string;
    saveBtn: string;
    saving: string;
    savedOk: string;
    privacy: string;
    errRequired: string;
    errGeneric: string;
  }
> = {
  fr: {
    title: "Mes coordonnées",
    sub: "Pour recevoir vos confirmations d'activation et vos factures.",
    savedBadge: "Enregistré",
    emailPh: "votre@email.com",
    namePh: "Votre prénom / nom (optionnel)",
    saveBtn: "Enregistrer",
    saving: "Enregistrement…",
    savedOk: "Coordonnées enregistrées.",
    privacy: "Utilisées uniquement pour le suivi de votre compte et de vos activations.",
    errRequired: "Renseignez au moins une adresse e-mail.",
    errGeneric: "Impossible d'enregistrer vos coordonnées.",
  },
  en: {
    title: "My details",
    sub: "To receive your activation confirmations and invoices.",
    savedBadge: "Saved",
    emailPh: "you@email.com",
    namePh: "Your name (optional)",
    saveBtn: "Save",
    saving: "Saving…",
    savedOk: "Details saved.",
    privacy: "Used only to manage your account and activations.",
    errRequired: "Please enter an email address.",
    errGeneric: "Unable to save your details.",
  },
  es: {
    title: "Mis datos",
    sub: "Para recibir tus confirmaciones de activación y facturas.",
    savedBadge: "Guardado",
    emailPh: "tu@email.com",
    namePh: "Tu nombre (opcional)",
    saveBtn: "Guardar",
    saving: "Guardando…",
    savedOk: "Datos guardados.",
    privacy: "Solo se usan para gestionar tu cuenta y activaciones.",
    errRequired: "Introduce un correo electrónico.",
    errGeneric: "No se pudieron guardar tus datos.",
  },
  pt: {
    title: "Meus dados",
    sub: "Para receber as suas confirmações de ativação e faturas.",
    savedBadge: "Guardado",
    emailPh: "seu@email.com",
    namePh: "Seu nome (opcional)",
    saveBtn: "Guardar",
    saving: "A guardar…",
    savedOk: "Dados guardados.",
    privacy: "Usados apenas para gerir a sua conta e ativações.",
    errRequired: "Indique um endereço de e-mail.",
    errGeneric: "Não foi possível guardar os seus dados.",
  },
  ar: {
    title: "بياناتي",
    sub: "لاستلام تأكيدات التفعيل والفواتير.",
    savedBadge: "تم الحفظ",
    emailPh: "you@email.com",
    namePh: "الاسم (اختياري)",
    saveBtn: "حفظ",
    saving: "جاري الحفظ…",
    savedOk: "تم حفظ البيانات.",
    privacy: "تُستخدم فقط لإدارة حسابك وتفعيلاتك.",
    errRequired: "يرجى إدخال بريد إلكتروني.",
    errGeneric: "تعذر حفظ البيانات.",
  },
  ja: {
    title: "登録情報",
    sub: "有効化の確認メールや領収書を受け取るため。",
    savedBadge: "保存済み",
    emailPh: "you@email.com",
    namePh: "お名前（任意）",
    saveBtn: "保存",
    saving: "保存中…",
    savedOk: "登録情報を保存しました。",
    privacy: "アカウントと有効化の管理のみに使用されます。",
    errRequired: "メールアドレスを入力してください。",
    errGeneric: "登録情報を保存できませんでした。",
  },
  zh: {
    title: "我的联系方式",
    sub: "用于接收激活确认与账单通知。",
    savedBadge: "已保存",
    emailPh: "you@email.com",
    namePh: "姓名（可选）",
    saveBtn: "保存",
    saving: "保存中…",
    savedOk: "联系方式已保存。",
    privacy: "仅用于管理您的账户和激活服务。",
    errRequired: "请输入电子邮箱地址。",
    errGeneric: "无法保存联系方式。",
  },
  ru: {
    title: "Мои контакты",
    sub: "Для получения подтверждений активации и счетов.",
    savedBadge: "Сохранено",
    emailPh: "you@email.com",
    namePh: "Ваше имя (необязательно)",
    saveBtn: "Сохранить",
    saving: "Сохранение…",
    savedOk: "Контакты сохранены.",
    privacy: "Используются только для управления аккаунтом и активациями.",
    errRequired: "Введите адрес электронной почты.",
    errGeneric: "Не удалось сохранить контакты.",
  },
  de: {
    title: "Meine Daten",
    sub: "Für Aktivierungsbestätigungen und Rechnungen.",
    savedBadge: "Gespeichert",
    emailPh: "du@email.com",
    namePh: "Ihr Name (optional)",
    saveBtn: "Speichern",
    saving: "Speichern…",
    savedOk: "Daten gespeichert.",
    privacy: "Nur für Ihr Konto und Ihre Aktivierungen.",
    errRequired: "Bitte eine E-Mail-Adresse eingeben.",
    errGeneric: "Daten konnten nicht gespeichert werden.",
  },
  it: {
    title: "I miei dati",
    sub: "Per ricevere conferme di attivazione e fatture.",
    savedBadge: "Salvato",
    emailPh: "tu@email.com",
    namePh: "Il tuo nome (opzionale)",
    saveBtn: "Salva",
    saving: "Salvataggio…",
    savedOk: "Dati salvati.",
    privacy: "Usati solo per gestire il tuo account e le attivazioni.",
    errRequired: "Inserisci un indirizzo e-mail.",
    errGeneric: "Impossibile salvare i dati.",
  },
  nl: {
    title: "Mijn gegevens",
    sub: "Voor activeringsbevestigingen en facturen.",
    savedBadge: "Opgeslagen",
    emailPh: "jij@email.com",
    namePh: "Je naam (optioneel)",
    saveBtn: "Opslaan",
    saving: "Opslaan…",
    savedOk: "Gegevens opgeslagen.",
    privacy: "Alleen gebruikt voor je account en activeringen.",
    errRequired: "Vul een e-mailadres in.",
    errGeneric: "Kan gegevens niet opslaan.",
  },
  pl: {
    title: "Moje dane",
    sub: "Do potwierdzeń aktywacji i faktur.",
    savedBadge: "Zapisano",
    emailPh: "ty@email.com",
    namePh: "Twoje imię (opcjonalnie)",
    saveBtn: "Zapisz",
    saving: "Zapisywanie…",
    savedOk: "Dane zapisane.",
    privacy: "Używane wyłącznie do obsługi konta i aktywacji.",
    errRequired: "Wpisz adres e-mail.",
    errGeneric: "Nie udało się zapisać danych.",
  },
  tr: {
    title: "Bilgilerim",
    sub: "Aktivasyon onayları ve faturalar için.",
    savedBadge: "Kaydedildi",
    emailPh: "siz@email.com",
    namePh: "Adınız (isteğe bağlı)",
    saveBtn: "Kaydet",
    saving: "Kaydediliyor…",
    savedOk: "Bilgiler kaydedildi.",
    privacy: "Yalnızca hesabınız ve aktivasyonlarınız için kullanılır.",
    errRequired: "Lütfen bir e-posta adresi girin.",
    errGeneric: "Bilgiler kaydedilemedi.",
  },
};

const VERSION_COPY: Record<
  PanelLang,
  { upToDate: string; updateShort: string; updateTitle: (latest: string) => string }
> = {
  fr: {
    upToDate: "À jour",
    updateShort: "MAJ dispo",
    updateTitle: (v) => `Mise à jour ${v} disponible via votre store habituel.`,
  },
  en: {
    upToDate: "Up to date",
    updateShort: "Update available",
    updateTitle: (v) => `Update ${v} is available via your usual store.`,
  },
  es: {
    upToDate: "Al día",
    updateShort: "Actualización",
    updateTitle: (v) => `Actualización ${v} disponible en tu tienda habitual.`,
  },
  pt: {
    upToDate: "Atualizado",
    updateShort: "Atualização",
    updateTitle: (v) => `Atualização ${v} disponível na sua loja habitual.`,
  },
  ar: {
    upToDate: "محدّث",
    updateShort: "تحديث متاح",
    updateTitle: (v) => `التحديث ${v} متاح عبر متجرك المعتاد.`,
  },
  ja: {
    upToDate: "最新",
    updateShort: "更新あり",
    updateTitle: (v) => `アップデート ${v} が通常のストアで利用できます。`,
  },
  zh: {
    upToDate: "最新",
    updateShort: "有更新",
    updateTitle: (v) => `新版本 ${v} 已在您的常用商店上架。`,
  },
  ru: {
    upToDate: "Актуально",
    updateShort: "Есть обновление",
    updateTitle: (v) => `Обновление ${v} доступно в вашем магазине.`,
  },
  de: {
    upToDate: "Aktuell",
    updateShort: "Update verfügbar",
    updateTitle: (v) => `Update ${v} ist in Ihrem gewohnten Store verfügbar.`,
  },
  it: {
    upToDate: "Aggiornata",
    updateShort: "Aggiornamento",
    updateTitle: (v) => `Aggiornamento ${v} disponibile nel tuo store abituale.`,
  },
  nl: {
    upToDate: "Up-to-date",
    updateShort: "Update",
    updateTitle: (v) => `Update ${v} beschikbaar via je gebruikelijke store.`,
  },
  pl: {
    upToDate: "Aktualna",
    updateShort: "Aktualizacja",
    updateTitle: (v) => `Aktualizacja ${v} dostępna w Twoim sklepie.`,
  },
  tr: {
    upToDate: "Güncel",
    updateShort: "Güncelleme",
    updateTitle: (v) => `${v} güncellemesi mağazanızda mevcut.`,
  },
};

export function VipActivationTab({
  lang,
  me,
  initialVoucherCode,
  onVoucherConsumed,
  onActivated,
  onOpenMessages,
  onGoClaimVoucher,
  onOpenCatalog,
}: {
  lang: PanelLang;
  me: MemberMePayload | null;
  initialVoucherCode?: string | null;
  onVoucherConsumed?: () => void;
  onActivated?: () => void;
  onOpenMessages: () => void;
  onGoClaimVoucher: () => void;
  onOpenCatalog?: () => void;
}) {
  const c = COPY[lang] || COPY.fr;
  const ov = OVERVIEW_COPY[lang] || OVERVIEW_COPY.fr;
  const ct = CONTACT_COPY[lang] || CONTACT_COPY.fr;
  const [contactOpen, setContactOpen] = useState(false);
  const [contactEmail, setContactEmail] = useState(
    (me?.contact?.email || me?.customer_email || "").trim()
  );
  const [contactName, setContactName] = useState((me?.contact?.name || "").trim());
  const [contactBusy, setContactBusy] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactSavedOk, setContactSavedOk] = useState(false);
  const hasSavedContact = Boolean(
    (me?.contact?.email || me?.customer_email || "").trim() || (me?.contact?.phone || "").trim()
  );

  useEffect(() => {
    setContactEmail((me?.contact?.email || me?.customer_email || "").trim());
    setContactName((me?.contact?.name || "").trim());
  }, [me?.contact?.email, me?.contact?.name, me?.customer_email]);

  async function handleSaveContact(e: React.FormEvent) {
    e.preventDefault();
    if (!contactEmail.trim()) {
      setContactError(ct.errRequired);
      return;
    }
    setContactBusy(true);
    setContactError(null);
    setContactSavedOk(false);
    try {
      const res = await fetch("/api/vip/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: contactEmail.trim(),
          name: contactName.trim() || undefined,
          lang,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setContactError(data.error || ct.errGeneric);
      } else {
        setContactSavedOk(true);
        onActivated?.();
        window.setTimeout(() => {
          setContactSavedOk(false);
          setContactOpen(false);
        }, 1600);
      }
    } catch {
      setContactError(ct.errGeneric);
    } finally {
      setContactBusy(false);
    }
  }
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [memberCode, setMemberCode] = useState("");
  const [voucherCode, setVoucherCode] = useState(initialVoucherCode ? initialVoucherCode.toUpperCase() : "");
  const [voucherTouched, setVoucherTouched] = useState(Boolean(initialVoucherCode));
  const [preview, setPreview] = useState<TargetDevicePreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [activatedResult, setActivatedResult] = useState<{
    member_code: string;
    platform: string;
    masked_mac: string;
  } | null>(null);
  const [activationMode, setActivationMode] = useState<"voucher" | "buy">(
    initialVoucherCode ? "voucher" : "buy"
  );
  const [modeTouched, setModeTouched] = useState(Boolean(initialVoucherCode));
  const [buyBusy, setBuyBusy] = useState<"b2c_1y" | "b2c_lifetime" | null>(null);
  const [buyError, setBuyError] = useState<string | null>(null);
  const [activationSectionOpen, setActivationSectionOpen] = useState(Boolean(initialVoucherCode));

  useEffect(() => {
    if (initialVoucherCode) {
      setVoucherCode(initialVoucherCode.toUpperCase());
      setVoucherTouched(true);
      setActivationMode("voucher");
      setModeTouched(true);
      onVoucherConsumed?.();
    }
  }, [initialVoucherCode, onVoucherConsumed]);

  // Track already-redeemed voucher codes so we never surface consumed gift codes
  const redeemedCodes = new Set<string>();
  if (me?.external_voucher?.code && me.external_voucher.redeemed_at) {
    redeemedCodes.add(me.external_voucher.code.toUpperCase());
  }
  for (const pv of me?.pack_vouchers || []) {
    if (pv.redeemed_at && pv.code) {
      redeemedCodes.add(pv.code.toUpperCase());
    }
  }

  // Collect all unredeemed vouchers belonging to this member
  const availableCodes: Array<{ code: string; label: string }> = [];
  if (me?.external_voucher?.claimed && me.external_voucher.code && !me.external_voucher.redeemed_at) {
    availableCodes.push({ code: me.external_voucher.code, label: "2ᵉ écran" });
  }
  for (const pv of me?.pack_vouchers || []) {
    if (!pv.redeemed_at && !availableCodes.some((a) => a.code === pv.code)) {
      availableCodes.push({ code: pv.code, label: pv.plan === "lifetime" ? "À vie" : "1 an" });
    }
  }
  for (const o of me?.vip_orders || []) {
    if (
      o.status === "validated" &&
      o.gift_voucher_code &&
      !redeemedCodes.has(o.gift_voucher_code.toUpperCase()) &&
      !availableCodes.some((a) => a.code === o.gift_voucher_code)
    ) {
      availableCodes.push({ code: o.gift_voucher_code, label: "Cadeau" });
    }
  }

  const firstAvailableCode = availableCodes[0]?.code || "";

  // Auto-prefill the first available voucher and current unactivated device code
  // so multi-device clients can activate in 1 click without typing anything.
  useEffect(() => {
    if (!voucherTouched && !voucherCode && firstAvailableCode) {
      setVoucherCode(firstAvailableCode.toUpperCase());
    }
    if (!modeTouched && firstAvailableCode) {
      setActivationMode("voucher");
    }
    const devStatus = me?.device?.effective_status;
    const currentCode = (me?.code || "").trim().toUpperCase();
    if (
      firstAvailableCode &&
      !memberCode &&
      MEMBER_CODE_RE.test(currentCode) &&
      (devStatus === "trial" || devStatus === "expired")
    ) {
      setMemberCode(currentCode);
    }
  }, [voucherTouched, voucherCode, firstAvailableCode, modeTouched, memberCode, me?.code, me?.device?.effective_status]);

  // Live debounced device preview when a valid APZ-XXXXXX code is entered
  useEffect(() => {
    const clean = memberCode.trim().toUpperCase().replace(/\s+/g, "");
    if (!MEMBER_CODE_RE.test(clean)) {
      setPreview(null);
      setPreviewError(null);
      setPreviewLoading(false);
      return;
    }

    let cancelled = false;
    setPreviewLoading(true);
    setPreviewError(null);
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch(`/api/vip/activate?member_code=${encodeURIComponent(clean)}`, {
          cache: "no-store",
        });
        const data = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (!res.ok || !data.device) {
          setPreview(null);
          setPreviewError(data.error || "Appareil introuvable.");
        } else {
          setPreview(data.device as TargetDevicePreview);
          setPreviewError(null);
        }
      } catch {
        if (!cancelled) {
          setPreview(null);
          setPreviewError(c.errGeneric);
        }
      } finally {
        if (!cancelled) setPreviewLoading(false);
      }
    }, 320);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [memberCode, c.errGeneric]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await fetch("/api/vip/activate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          member_code: memberCode.trim().toUpperCase(),
          voucher_code: voucherCode.trim().toUpperCase(),
          lang,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSubmitError(data.error || c.errGeneric);
        return;
      }
      setActivatedResult(
        data.device || {
          member_code: memberCode.trim().toUpperCase(),
          platform: preview?.platform || "ApazPlayer",
          masked_mac: preview?.masked_mac || "",
        }
      );
      onActivated?.();
    } catch {
      setSubmitError(c.errGeneric);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRemoteLicenseCheckout(planCode: "b2c_1y" | "b2c_lifetime") {
    const clean = memberCode.trim().toUpperCase().replace(/\s+/g, "");
    if (!MEMBER_CODE_RE.test(clean) || buyBusy) return;
    setBuyBusy(planCode);
    setBuyError(null);
    trackVipEvent({
      event_name: "checkout_click",
      category: "commerce",
      label: `activation_remote_${planCode}`,
      metadata: {
        is_current_device: Boolean(preview?.is_current_device),
        target_platform: preview?.platform || "",
      },
    });
    try {
      const res = await fetch("/api/vip/license-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan_code: planCode,
          target_member_code: clean,
          lang,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.checkout_url) {
        setBuyError(
          data.error_code === "already_lifetime"
            ? remoteBuyCopy.alreadyLifetime
            : data.error_code === "target_device_not_found"
              ? remoteBuyCopy.notFound
              : data.error || c.errGeneric
        );
        return;
      }
      window.location.href = data.checkout_url;
    } catch {
      setBuyError(c.errGeneric);
    } finally {
      setBuyBusy(null);
    }
  }

  const lowestVipPack = getPortalMultiPacks().reduce(
    (min, pk) => (pk.priceCents < min.priceCents ? pk : min),
    getPortalMultiPacks()[0]
  );
  const commaSep =
    lang === "fr" || lang === "de" || lang === "es" || lang === "pt" || lang === "it" || lang === "nl";
  const fmtEur = (cents: number) =>
    `${(cents / 100).toFixed(2).replace(".", commaSep ? "," : ".")} €`;
  const effectiveCountry = me?.visitor_country || me?.device?.country_code || null;
  const localCurrencyInfo = resolveLocalCurrency(effectiveCountry);
  const localPrice1y = formatLocalApproxPrice(599, effectiveCountry, lang);
  const localPriceLifetime = formatLocalApproxPrice(999, effectiveCountry, lang);
  const fromVipPrice = lowestVipPack ? fmtEur(lowestVipPack.priceCents) : "24,99 €";

  const remoteBuyCopy =
    lang === "fr"
      ? {
          tabBuy: "Acheter une licence",
          tabVoucher: "Code Voucher",
          useMyDevice: "Mon appareil",
          buySub: "Activez n'importe quel appareil (TV, Android, Windows, PS5…) à distance.",
          plan1yTitle: "Licence 1 An",
          plan1yDesc: "Activation immédiate · 365 jours · sans renouvellement",
          plan1yBtn: "Activer 1 An",
          planLifeTitle: "Licence À Vie",
          planLifeBadge: "Populaire",
          planLifeDesc: "Paiement unique · valable à vie sur cet appareil",
          planLifeBtn: "Activer À Vie",
          redirecting: "Redirection Stripe…",
          enterCodeFirst: "Saisissez d'abord le n° APZ-XXXXXX de l'appareil à activer ci-dessus.",
          alreadyLifetime: "Cet appareil dispose déjà d'une licence À Vie.",
          notFound: "Appareil introuvable. Vérifiez le code APZ-XXXXXX.",
          vipBannerBadge: "PASS VIP CLÉ EN MAIN",
          vipBannerTitle: `Pass VIP dès ${fromVipPrice} · Bon 1 An offert pour un 2ᵉ appareil`,
          vipBannerSub: "Activé 7j/7 par notre équipe · Paiement unique · Garantie 14 j.",
          vipBannerCta: "Voir les Pass VIP",
          tileCta: "Voir les Passes →",
        }
      : lang === "es"
        ? {
            tabBuy: "Comprar licencia",
            tabVoucher: "Código Voucher",
            useMyDevice: "Mi dispositivo",
            buySub: "Activa cualquier dispositivo (TV, Android, Windows, PS5…) a distancia.",
            plan1yTitle: "Licencia 1 Año",
            plan1yDesc: "Activación inmediata · 365 días · sin renovación",
            plan1yBtn: "Activar 1 Año",
            planLifeTitle: "Licencia De por vida",
            planLifeBadge: "Popular",
            planLifeDesc: "Pago único · válida de por vida en este dispositivo",
            planLifeBtn: "Activar De por vida",
            redirecting: "Redirigiendo a Stripe…",
            enterCodeFirst: "Introduce primero el código APZ-XXXXXX del dispositivo arriba.",
            alreadyLifetime: "Este dispositivo ya tiene licencia De por vida.",
            notFound: "Dispositivo no encontrado. Comprueba el código APZ-XXXXXX.",
            vipBannerBadge: "PASE VIP LLAVE EN MANO",
            vipBannerTitle: `Pase VIP desde ${fromVipPrice} · Voucher 1 Año gratis para 2.º dispositivo`,
            vipBannerSub: "Activado 7/7 por nuestro equipo · 0 € antes de validar · Garantía 14 días.",
            vipBannerCta: "Ver Pases VIP",
            tileCta: "Ver Pases →",
          }
        : lang === "pt"
          ? {
              tabBuy: "Comprar licença",
              tabVoucher: "Código Voucher",
              useMyDevice: "Meu aparelho",
              buySub: "Ative qualquer aparelho (TV, Android, Windows, PS5…) à distância.",
              plan1yTitle: "Licença 1 Ano",
              plan1yDesc: "Ativação imediata · 365 dias · sem renovação",
              plan1yBtn: "Ativar 1 Ano",
              planLifeTitle: "Licença Vitalícia",
              planLifeBadge: "Popular",
              planLifeDesc: "Pagamento único · válida para sempre neste aparelho",
              planLifeBtn: "Ativar Vitalícia",
              redirecting: "A redirecionar para Stripe…",
              enterCodeFirst: "Indique primeiro o código APZ-XXXXXX do aparelho acima.",
              alreadyLifetime: "Este aparelho já tem uma licença Vitalícia.",
              notFound: "Aparelho não encontrado. Verifique o código APZ-XXXXXX.",
              vipBannerBadge: "PASSE VIP PRONTO A USAR",
              vipBannerTitle: `Passe VIP desde ${fromVipPrice} · Voucher 1 Ano grátis para 2.º aparelho`,
              vipBannerSub: "Ativado 7/7 pela nossa equipa · 0 € antes de validar · Garantia 14 dias.",
              vipBannerCta: "Ver Passes VIP",
              tileCta: "Ver Passes →",
            }
          : lang === "de"
            ? {
                tabBuy: "Lizenz kaufen",
                tabVoucher: "Gutscheincode",
                useMyDevice: "Mein Gerät",
                buySub: "Aktiviere jedes Gerät (TV, Android, Windows, PS5…) aus der Ferne.",
                plan1yTitle: "1-Jahres-Lizenz",
                plan1yDesc: "Sofortige Aktivierung · 365 Tage · kein Abo",
                plan1yBtn: "1 Jahr aktivieren",
                planLifeTitle: "Lebenslange Lizenz",
                planLifeBadge: "Beliebt",
                planLifeDesc: "Einmalzahlung · dauerhaft für dieses Gerät",
                planLifeBtn: "Lebenslang aktivieren",
                redirecting: "Weiterleitung zu Stripe…",
                enterCodeFirst: "Gib zuerst den APZ-XXXXXX-Code des Geräts oben ein.",
                alreadyLifetime: "Dieses Gerät hat bereits eine lebenslange Lizenz.",
                notFound: "Gerät nicht gefunden. Prüfe den Code APZ-XXXXXX.",
                vipBannerBadge: "VIP-PASS SCHLÜSSELFERTIG",
                vipBannerTitle: `VIP-Pass ab ${fromVipPrice} · 1-Jahres-Gutschein für 2. Gerät inklusive`,
                vipBannerSub: "7/7 von unserem Team aktiviert · Einmalzahlung · 14 Tage Garantie.",
                vipBannerCta: "VIP-Pässe ansehen",
                tileCta: "Pässe ansehen →",
              }
            : lang === "it"
              ? {
                  tabBuy: "Acquista licenza",
                  tabVoucher: "Codice Voucher",
                  useMyDevice: "Il mio dispositivo",
                  buySub: "Attiva qualsiasi dispositivo (TV, Android, Windows, PS5…) da remoto.",
                  plan1yTitle: "Licenza 1 Anno",
                  plan1yDesc: "Attivazione immediata · 365 giorni · nessun rinnovo",
                  plan1yBtn: "Attiva 1 Anno",
                  planLifeTitle: "Licenza A Vita",
                  planLifeBadge: "Popolare",
                  planLifeDesc: "Pagamento unico · valida per sempre su questo dispositivo",
                  planLifeBtn: "Attiva A Vita",
                  redirecting: "Reindirizzamento a Stripe…",
                  enterCodeFirst: "Inserisci prima il codice APZ-XXXXXX del dispositivo qui sopra.",
                  alreadyLifetime: "Questo dispositivo ha già una licenza A Vita.",
                  notFound: "Dispositivo non trovato. Controlla il codice APZ-XXXXXX.",
                  vipBannerBadge: "PASS VIP CHIAVI IN MANO",
                  vipBannerTitle: `Pass VIP da ${fromVipPrice} · Voucher 1 Anno omaggio per 2° dispositivo`,
                  vipBannerSub: "Attivato 7/7 dal nostro team · 0 € prima dell'attivazione · Garanzia 14 giorni.",
                  vipBannerCta: "Vedi i Pass VIP",
                  tileCta: "Vedi Pass →",
                }
              : lang === "nl"
                ? {
                    tabBuy: "Licentie kopen",
                    tabVoucher: "Vouchercode",
                    useMyDevice: "Mijn apparaat",
                    buySub: "Activeer elk apparaat (TV, Android, Windows, PS5…) op afstand.",
                    plan1yTitle: "1-Jaarslicentie",
                    plan1yDesc: "Directe activatie · 365 dagen · geen abonnement",
                    plan1yBtn: "1 Jaar activeren",
                    planLifeTitle: "Levenslange licentie",
                    planLifeBadge: "Populair",
                    planLifeDesc: "Eenmalige betaling · blijvend actief op dit apparaat",
                    planLifeBtn: "Levenslang activeren",
                    redirecting: "Doorsturen naar Stripe…",
                    enterCodeFirst: "Vul eerst hierboven de APZ-XXXXXX-code van het apparaat in.",
                    alreadyLifetime: "Dit apparaat heeft al een levenslange licentie.",
                    notFound: "Apparaat niet gevonden. Controleer de APZ-XXXXXX-code.",
                    vipBannerBadge: "KANT-EN-KLARE VIP-PAS",
                    vipBannerTitle: `VIP-pas vanaf ${fromVipPrice} · Gratis 1-jaar voucher voor 2e apparaat`,
                    vipBannerSub: "7/7 door ons team geactiveerd · Eenmalige betaling · 14 dagen garantie.",
                    vipBannerCta: "Bekijk VIP-passen",
                    tileCta: "Bekijk passen →",
                  }
                : lang === "ar"
                  ? {
                      tabBuy: "شراء ترخيص",
                      tabVoucher: "رمز قسيمة",
                      useMyDevice: "جهازي الحالي",
                      buySub: "فعّل أي جهاز (TV، Android، Windows، PS5…) عن بُعد.",
                      plan1yTitle: "ترخيص سنة واحدة",
                      plan1yDesc: "تفعيل فوري · 365 يوماً · بدون تجديد تلقائي",
                      plan1yBtn: "تفعيل سنة",
                      planLifeTitle: "ترخيص مدى الحياة",
                      planLifeBadge: "الأكثر طلباً",
                      planLifeDesc: "دفع مرة واحدة · صالح مدى الحياة على هذا الجهاز",
                      planLifeBtn: "تفعيل مدى الحياة",
                      redirecting: "جاري التحويل إلى Stripe…",
                      enterCodeFirst: "أدخل أولاً رمز الجهاز APZ-XXXXXX أعلاه.",
                      alreadyLifetime: "هذا الجهاز يملك بالفعل ترخيصاً مدى الحياة.",
                      notFound: "لم يتم العثور على الجهاز. تحقق من الرمز APZ-XXXXXX.",
                      vipBannerBadge: "باقة VIP جاهزة",
                      vipBannerTitle: `باقة VIP ابتداءً من ${fromVipPrice} · قسيمة سنة مجانية لجهاز ثانٍ`,
                      vipBannerSub: "تفعيل 7/7 بواسطة فريقنا · 0 € قبل التفعيل · ضمان 14 يوماً.",
                      vipBannerCta: "عرض باقات VIP",
                      tileCta: "عرض الباقات ←",
                    }
                  : lang === "ja"
                    ? {
                        tabBuy: "ライセンス購入",
                        tabVoucher: "バウチャーコード",
                        useMyDevice: "この端末を使う",
                        buySub: "どの端末（TV・Android・Windows・PS5等）でもコード入力で即時有効化できます。",
                        plan1yTitle: "1年ライセンス",
                        plan1yDesc: "即時有効化 · 365日間 · 自動更新なし",
                        plan1yBtn: "1年を購入",
                        planLifeTitle: "永久ライセンス",
                        planLifeBadge: "人気",
                        planLifeDesc: "買い切り · この端末で永久に利用可能",
                        planLifeBtn: "永久版を購入",
                        redirecting: "Stripeへ移動中…",
                        enterCodeFirst: "上に有効化したい端末の APZ-XXXXXX を入力してください。",
                        alreadyLifetime: "この端末はすでに永久ライセンスが有効です。",
                        notFound: "端末が見つかりません。APZ-XXXXXX を確認してください。",
                        vipBannerBadge: "おまかせVIPパス",
                        vipBannerTitle: `VIPパス ${fromVipPrice}〜 · 2台目用1年バウチャー無料特典`,
                        vipBannerSub: "専任チームが毎日設定 · 有効化まで0円 · 14日間保証。",
                        vipBannerCta: "VIPパスを見る",
                        tileCta: "パスを見る →",
                      }
                    : lang === "zh"
                      ? {
                          tabBuy: "购买许可证",
                          tabVoucher: "使用激活码",
                          useMyDevice: "当前设备",
                          buySub: "支持为任意设备（电视、Android、Windows、PS5 等）远程在线购买并即时激活。",
                          plan1yTitle: "1 年许可证",
                          plan1yDesc: "即时激活 · 365 天 · 无自动续费",
                          plan1yBtn: "购买 1 年",
                          planLifeTitle: "终身许可证",
                          planLifeBadge: "热门",
                          planLifeDesc: "一次付费 · 该设备永久有效",
                          planLifeBtn: "购买终身版",
                          redirecting: "正在跳转 Stripe…",
                          enterCodeFirst: "请先在上方输入目标设备的 APZ-XXXXXX 编号。",
                          alreadyLifetime: "该设备已拥有终身许可证。",
                          notFound: "未找到该设备，请检查 APZ-XXXXXX 编号。",
                          vipBannerBadge: "一站式 VIP 通行证",
                          vipBannerTitle: `VIP 通行证 ${fromVipPrice} 起 · 赠送第 2 台设备 1 年激活码`,
                          vipBannerSub: "团队 7/7 代配激活 · 激活前不扣款 · 14 天保障。",
                          vipBannerCta: "查看 VIP 通行证",
                          tileCta: "查看通行证 →",
                        }
                      : lang === "ru"
                        ? {
                            tabBuy: "Купить лицензию",
                            tabVoucher: "Код ваучера",
                            useMyDevice: "Моё устройство",
                            buySub: "Активируйте любое устройство (TV, Android, Windows, PS5…) удалённо.",
                            plan1yTitle: "Лицензия на 1 год",
                            plan1yDesc: "Мгновенная активация · 365 дней · без автопродления",
                            plan1yBtn: "Купить на 1 год",
                            planLifeTitle: "Лицензия навсегда",
                            planLifeBadge: "Популярно",
                            planLifeDesc: "Разовый платёж · действует бессрочно на устройстве",
                            planLifeBtn: "Купить навсегда",
                            redirecting: "Переход в Stripe…",
                            enterCodeFirst: "Сначала введите код APZ-XXXXXX нужного устройства выше.",
                            alreadyLifetime: "На этом устройстве уже активна бессрочная лицензия.",
                            notFound: "Устройство не найдено. Проверьте код APZ-XXXXXX.",
                            vipBannerBadge: "VIP-ПРОПУСК ПОД КЛЮЧ",
                            vipBannerTitle: `VIP-пропуск от ${fromVipPrice} · Ваучер на 1 год для 2-го устройства в подарок`,
                            vipBannerSub: "Активация 7/7 нашей командой · 0 € до подтверждения · Гарантия 14 дн.",
                            vipBannerCta: "Смотреть VIP-пропуска",
                            tileCta: "Смотреть →",
                          }
                        : {
                            tabBuy: "Buy a license",
                            tabVoucher: "Voucher code",
                            useMyDevice: "My device",
                            buySub: "Activate any device (TV, Android, Windows, PS5…) remotely.",
                            plan1yTitle: "1-Year License",
                            plan1yDesc: "Instant activation · 365 days · no auto-renewal",
                            plan1yBtn: "Activate 1 Year",
                            planLifeTitle: "Lifetime License",
                            planLifeBadge: "Popular",
                            planLifeDesc: "One-time payment · valid forever on this device",
                            planLifeBtn: "Activate Lifetime",
                            redirecting: "Redirecting to Stripe…",
                            enterCodeFirst: "Enter the target device's APZ-XXXXXX code above first.",
                            alreadyLifetime: "This device already has a Lifetime license.",
                            notFound: "Device not found. Check the APZ-XXXXXX code.",
                            vipBannerBadge: "TURNKEY VIP PASS",
                            vipBannerTitle: `VIP Pass from ${fromVipPrice} · Free 1-Year voucher for a 2nd device`,
                            vipBannerSub: "Activated 7/7 by our team · One-time payment · 14-day guarantee.",
                            vipBannerCta: "Explore VIP Passes",
                            tileCta: "See Passes →",
                          };

  const dev = me?.device || null;
  const orders = me?.vip_orders || [];
  const allPackVouchers = me?.pack_vouchers || [];
  const usedVouchers = allPackVouchers.filter((v) => Boolean(v.redeemed_at));
  const usedCodesCount = usedVouchers.length + (me?.external_voucher?.redeemed_at ? 1 : 0);

  async function copyValue(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      // ignore
    }
  }

  function formatShortDate(iso: string | null | undefined): string {
    if (!iso) return "";
    try {
      return new Date(iso).toLocaleDateString(lang === "fr" ? "fr-FR" : lang, {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });
    } catch {
      return iso.slice(0, 10);
    }
  }

  const licStatus = dev?.effective_status || "";
  const licLabel = !dev
    ? ov.noDevice
    : licStatus === "active_lifetime"
      ? ov.statusLifetime
      : licStatus === "active_1y" || licStatus === "active_annual"
        ? ov.statusActive1y
        : licStatus === "trial"
          ? ov.statusTrial
          : ov.statusExpired;
  const licBadgeCls =
    licStatus === "active_lifetime" || licStatus === "active_1y" || licStatus === "active_annual"
      ? "border-emerald-400/30 bg-emerald-400/12 text-emerald-200"
      : licStatus === "trial"
        ? "border-cyan-300/30 bg-cyan-400/12 text-cyan-200"
        : "border-white/15 bg-white/[0.06] text-[#9fb0c9]";
  const licDate =
    licStatus === "active_lifetime"
      ? ""
      : dev?.license_expires_at
        ? formatShortDate(dev.license_expires_at)
        : dev?.trial_ends_at
          ? formatShortDate(dev.trial_ends_at)
          : "";

  const isTrialPausedForFlash = getChristmasFlashSaleStatus().phase === "christmas_flash";
  const hideVipPassTile = Boolean(me?.vip_region_blocked && !me?.vip_pass && orders.length === 0);
  const trialCardTitle = ov.vipTitle;
  const trialStatusText = me?.vip_pass
    ? me.vip_pass.label
    : orders.length > 0
      ? ov.vipOrdersCount(orders.length)
      : ov.vipNone;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {/* 1. Profile & Subscriptions Overview */}
      {me && (
        <section className="space-y-4">
          {/* Compact profile strip */}
          <div
            className="overflow-hidden rounded-[28px] border border-pink-400/20 bg-[#070614]/85 shadow-[0_18px_50px_-24px_rgba(236,72,153,0.22)] backdrop-blur-2xl transition-colors"
            style={{
              backgroundImage:
                "radial-gradient(ellipse 65% 120% at 100% 0%, rgba(236,72,153,0.14), transparent 65%), radial-gradient(ellipse 55% 120% at 0% 100%, rgba(125,237,229,0.11), transparent 65%)",
            }}
          >
            <div className="flex flex-col items-center gap-3 px-5 py-5 text-center sm:flex-row sm:justify-between sm:py-4 sm:text-left">
              <div className="flex min-w-0 flex-col items-center gap-2.5 sm:flex-row sm:gap-3.5">
                <button
                  type="button"
                  onClick={() => {
                    setContactError(null);
                    setContactOpen((prev) => !prev);
                  }}
                  aria-expanded={contactOpen}
                  aria-label={ct.title}
                  title={ct.title}
                  className={`group relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border transition-all duration-200 ${
                    contactOpen
                      ? "border-pink-400/45 bg-gradient-to-br from-[#7dede5]/25 to-pink-500/25 text-white shadow-[0_0_20px_-4px_rgba(236,72,153,0.4)]"
                      : "border-white/15 bg-gradient-to-br from-[#7dede5]/20 to-pink-500/20 text-[#7dede5] hover:border-pink-400/40 hover:from-[#7dede5]/25 hover:to-pink-500/25 hover:text-white hover:shadow-[0_0_18px_-4px_rgba(236,72,153,0.3)]"
                  }`}
                >
                  <User className="h-5 w-5 transition-transform duration-200 group-hover:scale-105" />
                  <span
                    className={`absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full border border-[#0b1020] transition-all duration-200 ${
                      contactOpen
                        ? "bg-cyan-300 text-[#060911]"
                        : "bg-white/15 text-[#c5d9e8] opacity-80 group-hover:bg-cyan-300 group-hover:text-[#060911] group-hover:opacity-100"
                    }`}
                  >
                    {contactOpen ? <X className="h-2.5 w-2.5" /> : <Pencil className="h-2.5 w-2.5" />}
                  </span>
                </button>
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                    <span className="text-sm font-semibold text-white">
                      {me.contact?.name || ov.profileTitle}
                    </span>
                    <button
                      type="button"
                      onClick={() => void copyValue("member", me.code)}
                      className="mac-mono inline-flex items-center gap-1 rounded-full border border-[#7dede5]/25 bg-gradient-to-r from-[#7dede5]/[0.08] to-pink-500/[0.06] px-2.5 py-0.5 text-[11px] font-semibold text-[#c8f7f3] transition hover:border-[#7dede5]/40 hover:from-[#7dede5]/[0.14] hover:to-pink-500/[0.10]"
                    >
                      {me.code}
                      {copiedKey === "member" ? (
                        <Check className="h-3 w-3 text-emerald-300" />
                      ) : (
                        <Copy className="h-3 w-3 opacity-70" />
                      )}
                    </button>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                        me.mfa_enabled
                          ? "border-emerald-400/25 bg-emerald-400/10 text-emerald-200"
                          : "border-white/10 bg-white/[0.04] text-[#8e9bb5]"
                      }`}
                    >
                      <ShieldCheck className="h-3 w-3" />
                      {me.mfa_enabled ? ov.twoFaOn : ov.twoFaOff}
                    </span>
                  </div>
                  {(me.contact?.email || me.customer_email || me.contact?.phone) && (
                    <button
                      type="button"
                      onClick={() => {
                        setContactError(null);
                        setContactOpen((prev) => !prev);
                      }}
                      className="max-w-full truncate text-xs text-[#8e9bb5] transition hover:text-cyan-200"
                      title={ct.title}
                    >
                      {[me.contact?.email || me.customer_email, me.contact?.phone]
                        .filter(Boolean)
                        .join(" · ")}
                    </button>
                  )}
                </div>
              </div>
              {dev && (
                <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-end">
                  <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-black/25 px-3 py-1.5 text-[11px] text-[#c5d9e8]">
                    <MonitorSmartphone className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
                    <span className="font-medium">{dev.platform}</span>
                    <span className="opacity-40">·</span>
                    <span className="mac-mono text-[#8e9bb5]">{dev.mac_address}</span>
                  </div>
                  {(() => {
                    const currentVer = formatAppVersionLabel(dev.app_version);
                    const latestVer = formatAppVersionLabel(dev.latest_version);
                    if (!currentVer) return null;
                    const vc = VERSION_COPY[lang] || VERSION_COPY.en;
                    if (dev.update_available && latestVer) {
                      return (
                        <span
                          title={vc.updateTitle(latestVer)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/20 bg-amber-300/[0.08] px-2.5 py-1.5 text-[11px] font-medium text-amber-200/90 backdrop-blur-md"
                        >
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-300" />
                          <span className="font-mono text-[10.5px] opacity-75">{currentVer}</span>
                          <span className="opacity-45">→</span>
                          <span className="font-mono text-[10.5px] text-amber-100">{latestVer}</span>
                        </span>
                      );
                    }
                    if (latestVer) {
                      return (
                        <span
                          title={`${currentVer} · ${vc.upToDate}`}
                          className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11px] text-[#9fb0cc]"
                        >
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400/80" />
                          <span className="font-mono text-[10.5px]">{currentVer}</span>
                          <span className="hidden opacity-40 sm:inline">·</span>
                          <span className="hidden text-[10.5px] text-[#8e9bb5] sm:inline">
                            {vc.upToDate}
                          </span>
                        </span>
                      );
                    }
                    return (
                      <span className="inline-flex items-center rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1.5 font-mono text-[10.5px] text-[#7e8ca6]">
                        {currentVer}
                      </span>
                    );
                  })()}
                </div>
              )}
            </div>

            {/* Discreet collapsible contact panel revealed from the profile avatar */}
            {contactOpen && (
              <div className="border-t border-white/[0.07] bg-black/20 px-5 py-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-white">
                      <Mail className="h-3.5 w-3.5 text-[#7dede5]" />
                      {ct.title}
                    </span>
                    {hasSavedContact && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-200">
                        <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                        {ct.savedBadge}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setContactOpen(false)}
                    aria-label="Close"
                    className="flex h-7 w-7 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-[#8e9bb5] transition hover:bg-white/[0.1] hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <form onSubmit={handleSaveContact} className="mt-3">
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
                    <label className="relative flex items-center sm:col-span-5">
                      <Mail className="pointer-events-none absolute left-3.5 h-3.5 w-3.5 text-[#6e7e99]" />
                      <input
                        type="email"
                        value={contactEmail}
                        onChange={(e) => setContactEmail(e.target.value)}
                        placeholder={ct.emailPh}
                        autoComplete="email"
                        className="w-full rounded-2xl border border-white/12 bg-black/30 py-2 pl-9 pr-3 text-xs text-white placeholder-[#5d6b85] outline-none transition focus:border-cyan-300/40"
                      />
                    </label>
                    <label className="relative flex items-center sm:col-span-4">
                      <User className="pointer-events-none absolute left-3.5 h-3.5 w-3.5 text-[#6e7e99]" />
                      <input
                        type="text"
                        value={contactName}
                        onChange={(e) => setContactName(e.target.value)}
                        placeholder={ct.namePh}
                        autoComplete="name"
                        maxLength={100}
                        className="w-full rounded-2xl border border-white/12 bg-black/30 py-2 pl-9 pr-3 text-xs text-white placeholder-[#5d6b85] outline-none transition focus:border-cyan-300/40"
                      />
                    </label>
                    <button
                      type="submit"
                      disabled={contactBusy}
                      className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-white px-4 py-2 text-xs font-semibold text-[#060911] transition hover:bg-white/90 disabled:opacity-60 sm:col-span-3"
                    >
                      {contactBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      {contactBusy ? ct.saving : ct.saveBtn}
                    </button>
                  </div>
                  {contactError ? (
                    <p className="mt-2 text-xs font-medium text-rose-300">{contactError}</p>
                  ) : contactSavedOk ? (
                    <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {ct.savedOk}
                    </p>
                  ) : (
                    <p className="mt-2 text-[11px] text-[#6e7e99]">{ct.privacy}</p>
                  )}
                </form>
              </div>
            )}
          </div>

          {/* Summary Grid */}
          <div className={`grid grid-cols-2 gap-3 ${hideVipPassTile ? "lg:grid-cols-3" : "lg:grid-cols-4"}`}>
            <div className="flex flex-col items-center rounded-2xl border border-white/[0.08] bg-white/[0.03] px-3 py-4 text-center backdrop-blur-xl">
              <p className="text-[10px] font-medium uppercase tracking-wider text-[#8e9bb5]">
                {ov.licenseTitle}
              </p>
              <div className="mt-2 flex items-center justify-center">
                <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${licBadgeCls}`}>
                  {licLabel}
                </span>
              </div>
              <p className="mt-1.5 text-[11px] text-[#8e9bb5]">
                {dev?.days_remaining != null && licStatus !== "active_lifetime"
                  ? ov.daysLeft(dev.days_remaining)
                  : licDate
                    ? ov.expiresOn(licDate)
                    : "—"}
              </p>
            </div>

            {hideVipPassTile ? null : (
              <div
                className={`flex flex-col items-center rounded-2xl border px-3 py-4 text-center backdrop-blur-xl ${
                  me.vip_pass
                    ? "border-emerald-400/30 bg-emerald-500/[0.06]"
                    : "border-white/[0.08] bg-white/[0.03]"
                }`}
              >
                <p className="text-[10px] font-medium uppercase tracking-wider text-[#8e9bb5]">
                  {trialCardTitle}
                </p>
                {me.vip_pass ? (
                  <div className="mt-2 flex items-center justify-center">
                    <span className="inline-flex rounded-full border border-emerald-400/35 bg-emerald-400/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                      {me.vip_pass.label}
                    </span>
                  </div>
                ) : (
                  <p className="mt-2 text-xs font-semibold text-white sm:text-sm">
                    {trialStatusText}
                  </p>
                )}
                <p className="mt-1.5 text-[11px] text-[#8e9bb5]">
                  {me.vip_pass?.expires_at ? ov.expiresOn(formatShortDate(me.vip_pass.expires_at)) : "—"}
                </p>
              </div>
            )}

            <div className="flex flex-col items-center rounded-2xl border border-white/[0.08] bg-white/[0.03] px-3 py-4 text-center backdrop-blur-xl">
              <p className="text-[10px] font-medium uppercase tracking-wider text-[#8e9bb5]">
                {ov.playlistsTitle}
              </p>
              <div className="mt-2 flex items-center justify-center gap-2">
                <ListMusic className="h-4 w-4 text-cyan-300" />
                <span className="text-lg font-semibold tabular-nums text-white">
                  {dev ? dev.playlists_count + dev.local_sources_count : 0}
                </span>
              </div>
              <p className="mt-0.5 text-[11px] text-[#8e9bb5]">
                {ov.playlistsSub(dev?.playlists_count || 0, dev?.local_sources_count || 0)}
              </p>
            </div>

            <div className="flex flex-col items-center rounded-2xl border border-white/[0.08] bg-white/[0.03] px-3 py-4 text-center backdrop-blur-xl">
              <p className="text-[10px] font-medium uppercase tracking-wider text-[#8e9bb5]">
                {ov.codesTitle}
              </p>
              <div className="mt-2 flex items-center justify-center gap-2">
                <Gift className="h-4 w-4 text-amber-300" />
                <span className="text-lg font-semibold tabular-nums text-white">
                  {availableCodes.length}
                </span>
              </div>
              <p className="mt-0.5 text-[11px] text-[#8e9bb5]">
                {ov.codesSub(availableCodes.length, usedCodesCount)}
              </p>
            </div>
          </div>

          {/* Active VIP Pass / Subscription (visible on all profiles) */}
          {dev && me?.vip_pass && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[22px] border border-emerald-400/25 bg-gradient-to-r from-emerald-500/[0.10] via-cyan-500/[0.06] to-transparent px-5 py-3.5 backdrop-blur-2xl">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-400/15 text-emerald-300">
                  <Sparkles className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-white">
                      {me.vip_pass.label}
                    </span>
                    <span className="rounded-full border border-emerald-400/30 bg-emerald-400/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-200">
                      {lang === "fr" ? "Actif" : "Active"}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#9fb0c9]">
                    {me.vip_pass.expires_at
                      ? lang === "fr"
                        ? `Valable jusqu'au ${formatShortDate(me.vip_pass.expires_at)}`
                        : `Valid until ${formatShortDate(me.vip_pass.expires_at)}`
                      : lang === "fr"
                        ? "Abonnement VIP actif sur cet appareil"
                        : "Active VIP subscription on this device"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenMessages}
                className="rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-[11px] font-medium text-white transition hover:bg-white/[0.12]"
              >
                {lang === "fr" ? "Support VIP" : "VIP Support"}
              </button>
            </div>
          )}

          {/* VIP Pass Orders */}
          {orders.length > 0 && (
            <div className="rounded-[24px] border border-white/[0.08] bg-white/[0.03] p-5 backdrop-blur-2xl">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#a8bcd6]">
                {ov.ordersSectionTitle}
              </h2>
              <div className="mt-3 space-y-2.5">
                {orders.map((order) => {
                  const isValidated = order.status === "validated";
                  return (
                    <div
                      key={order.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-black/25 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-white">{order.pack_label}</span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-semibold ${
                              isValidated
                                ? "border-emerald-400/30 bg-emerald-400/12 text-emerald-200"
                                : "border-amber-300/30 bg-amber-300/12 text-amber-200"
                            }`}
                          >
                            {isValidated ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                            {isValidated ? ov.vipValidated : ov.vipValidating}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#8e9bb5]">
                          {order.order_code ? `${order.order_code} · ` : ""}
                          {formatShortDate(order.created_at)}
                        </p>
                      </div>
                      {isValidated && order.gift_voucher_code && (
                        <button
                          type="button"
                          onClick={() => void copyValue(`gift-${order.id}`, order.gift_voucher_code!)}
                          className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-[11px] font-semibold text-emerald-100 transition hover:bg-emerald-400/20"
                        >
                          <Gift className="h-3 w-3" />
                          <span className="mac-mono">{order.gift_voucher_code}</span>
                          {copiedKey === `gift-${order.id}` ? (
                            <Check className="h-3 w-3 text-emerald-300" />
                          ) : (
                            <Copy className="h-3 w-3 opacity-75" />
                          )}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Activation Codes & History */}
          {(availableCodes.length > 0 || usedVouchers.length > 0) && (
            <div className="rounded-[24px] border border-white/[0.08] bg-white/[0.03] p-5 backdrop-blur-2xl">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[#a8bcd6]">
                {ov.codesSectionTitle}
              </h2>
              <div className="mt-3 space-y-2">
                {availableCodes.map((item) => (
                  <div
                    key={item.code}
                    className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-cyan-300/20 bg-cyan-400/[0.06] px-4 py-2.5"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="mac-mono text-xs font-bold text-white sm:text-sm">{item.code}</span>
                      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-cyan-200">
                        {item.label}
                      </span>
                      <span className="rounded-full border border-emerald-400/25 bg-emerald-400/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                        {ov.codeAvailable}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void copyValue(`code-${item.code}`, item.code)}
                        className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-[11px] font-medium text-white transition hover:bg-white/[0.12]"
                      >
                        {copiedKey === `code-${item.code}` ? (
                          <Check className="h-3 w-3 text-emerald-300" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                        {copiedKey === `code-${item.code}` ? ov.copied : ov.copy}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setVoucherTouched(true);
                          setVoucherCode(item.code);
                          setActivationMode("voucher");
                          setModeTouched(true);
                          document
                            .getElementById("activation-form-section")
                            ?.scrollIntoView({ behavior: "smooth", block: "start" });
                        }}
                        className="rounded-full bg-cyan-300 px-3 py-1 text-[11px] font-semibold text-[#060911] transition hover:bg-cyan-200"
                      >
                        {ov.useCodeBtn}
                      </button>
                    </div>
                  </div>
                ))}

                {usedVouchers.map((v) => (
                  <div
                    key={v.code}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/[0.06] bg-black/20 px-4 py-2 opacity-75"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="mac-mono text-xs font-medium text-[#a8bcd6]">{v.code}</span>
                      <span className="rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] text-[#8e9bb5]">
                        {ov.codeUsed}
                      </span>
                    </div>
                    {v.redeemed_at && (
                      <span className="text-[11px] text-[#6e7e99]">{ov.usedOn(formatShortDate(v.redeemed_at))}</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Linked devices & sync */}
      {me && <VipLinkedDevicesCard />}

      {/* Family profiles (names, avatars, kids mode) */}
      {me && <VipFamilyProfilesCard />}

      {/* 2. Activate a device form (collapsible, closed by default) */}
      <section
        id="activation-form-section"
        className="relative overflow-hidden rounded-[28px] border border-white/[0.08] bg-white/[0.025] backdrop-blur-2xl"
      >
        <button
          type="button"
          onClick={() => setActivationSectionOpen((open) => !open)}
          aria-expanded={activationSectionOpen}
          className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left transition hover:bg-white/[0.03] sm:px-7 sm:py-5"
        >
          <div className="flex min-w-0 items-center gap-3">
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.05] text-[#7dede5]">
              <KeyRound className="h-4 w-4" />
            </span>
            <h1 className="truncate text-base font-semibold tracking-tight text-white sm:text-lg">
              {c.title}
            </h1>
          </div>
          <ChevronDown
            className={`h-5 w-5 shrink-0 text-[#9db4d2] transition-transform duration-200 ${
              activationSectionOpen ? "rotate-180" : ""
            }`}
          />
        </button>

        {activationSectionOpen && (
        <div className="relative z-10 border-t border-white/[0.08] px-6 pb-6 pt-5 text-center sm:px-7 sm:pb-7">

          {me?.external_voucher?.claimed && (
            <div className="mt-5 border-t border-white/[0.08] pt-5">
              <VipMultiScreenCard
                lang={lang}
                initialState={me.external_voucher}
                defaultName={me.contact?.name || ""}
                defaultEmail={me.contact?.email || me.customer_email || ""}
                onOpenActivation={(code) => {
                  if (code) {
                    setVoucherTouched(true);
                    setVoucherCode(code.toUpperCase());
                  }
                }}
              />
            </div>
          )}

          {activatedResult ? (
            <div className="mt-6 space-y-4 rounded-2xl border border-emerald-400/30 bg-emerald-500/[0.09] p-5">
              <div className="flex items-start gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-emerald-400/20 text-emerald-300">
                  <CheckCircle2 className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-base font-semibold text-white">{c.successTitle}</p>
                  <p className="mt-1 text-xs text-emerald-100/90">
                    {activatedResult.platform} ·{" "}
                    <span className="mac-mono font-semibold">{activatedResult.member_code}</span>
                    {activatedResult.masked_mac ? ` · ${activatedResult.masked_mac}` : ""}
                  </p>
                  <p className="mt-1.5 text-xs text-[#a8bcd6]">{c.successSub}</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={onOpenMessages}
                  className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs font-semibold text-[#060911] transition hover:bg-white/90"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  {c.openMessages}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActivatedResult(null);
                    setMemberCode("");
                    setVoucherCode("");
                    setVoucherTouched(false);
                    setPreview(null);
                  }}
                  className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-4 py-2 text-xs font-medium text-white transition hover:bg-white/[0.12]"
                >
                  {c.activateAnother}
                </button>
              </div>
            </div>
          ) : (
            <div className="mx-auto mt-5 max-w-2xl space-y-4">
              {/* Mode switcher: Buy a license remotely vs Redeem a voucher */}
              <div className="flex justify-center">
                <div className="inline-flex rounded-full border border-white/12 bg-black/30 p-1 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => {
                      setActivationMode("buy");
                      setModeTouched(true);
                      setBuyError(null);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 transition ${
                      activationMode === "buy"
                        ? "bg-white text-[#060911] shadow-sm"
                        : "text-[#9fb0c9] hover:text-white"
                    }`}
                  >
                    <CreditCard className="h-3.5 w-3.5" />
                    <span>{remoteBuyCopy.tabBuy}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActivationMode("voucher");
                      setModeTouched(true);
                      setSubmitError(null);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 transition ${
                      activationMode === "voucher"
                        ? "bg-white text-[#060911] shadow-sm"
                        : "text-[#9fb0c9] hover:text-white"
                    }`}
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    <span>{remoteBuyCopy.tabVoucher}</span>
                    {availableCodes.length > 0 && (
                      <span
                        className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                          activationMode === "voucher"
                            ? "bg-cyan-500/20 text-cyan-900"
                            : "bg-cyan-400/20 text-cyan-200"
                        }`}
                      >
                        {availableCodes.length}
                      </span>
                    )}
                  </button>
                </div>
              </div>

              {activationMode === "buy" ? (
                <div className="space-y-4">
                  <div className="mx-auto max-w-sm">
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <label className="text-[11px] font-medium text-[#c5d9e8]">
                        {c.memberLabel}
                      </label>
                      {me?.code && MEMBER_CODE_RE.test(me.code) && memberCode.trim().toUpperCase() !== me.code && (
                        <button
                          type="button"
                          onClick={() => setMemberCode(me.code)}
                          className="rounded-full border border-cyan-300/30 bg-cyan-400/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-cyan-200 transition hover:bg-cyan-400/20"
                        >
                          {remoteBuyCopy.useMyDevice} ({me.code})
                        </button>
                      )}
                    </div>
                    <input
                      required
                      value={memberCode}
                      onChange={(e) => {
                        setMemberCode(e.target.value.toUpperCase());
                        setBuyError(null);
                      }}
                      placeholder={c.memberPlaceholder}
                      maxLength={12}
                      autoComplete="off"
                      className="input-apaz mac-mono w-full rounded-xl px-3.5 py-3 text-center text-sm uppercase placeholder:text-[#5c6b85]"
                    />
                  </div>

                  {/* Live target device preview */}
                  {previewLoading && (
                    <div className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-xs text-[#8e9bb5]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-300" />
                      <span>{c.checking}</span>
                    </div>
                  )}

                  {!previewLoading && preview && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-400/25 bg-emerald-500/[0.08] px-3.5 py-2.5 text-xs">
                      <div className="flex items-center gap-2 text-emerald-100">
                        <MonitorSmartphone className="h-4 w-4 shrink-0 text-emerald-300" />
                        <span className="font-semibold">{preview.platform}</span>
                        <span className="text-emerald-200/70">·</span>
                        <span className="mac-mono text-emerald-200">{preview.masked_mac}</span>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-400/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                        <ShieldCheck className="h-3 w-3" />
                        {preview.is_current_device ? c.currentDeviceHint : c.deviceFound}
                      </span>
                    </div>
                  )}

                  {!previewLoading && previewError && (
                    <div className="flex items-center gap-2 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      <span>{previewError}</span>
                    </div>
                  )}

                  {buyError && (
                    <div className="flex items-center gap-2 rounded-xl border border-rose-400/30 bg-rose-500/12 px-3.5 py-2.5 text-xs text-rose-200">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      <span>{buyError}</span>
                    </div>
                  )}

                  {preview?.effective_status === "active_lifetime" ? (
                    <div className="flex items-center justify-center gap-2 rounded-2xl border border-emerald-400/30 bg-emerald-500/12 px-4 py-3 text-xs font-semibold text-emerald-200">
                      <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                      <span>{remoteBuyCopy.alreadyLifetime}</span>
                    </div>
                  ) : (
                    <div className="space-y-2.5 pt-1">
                      <div className="grid gap-3 sm:grid-cols-2">
                        {/* 1-Year License Card */}
                        <div className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4 text-left">
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <span className="text-sm font-semibold text-white">
                                {remoteBuyCopy.plan1yTitle}
                              </span>
                              <div className="text-right">
                                <span className="block text-lg font-bold leading-tight tabular-nums text-white">
                                  {fmtEur(599)}
                                </span>
                                {localPrice1y && (
                                  <span className="block text-[10.5px] font-medium tabular-nums text-cyan-200/80">
                                    {localPrice1y}
                                  </span>
                                )}
                              </div>
                            </div>
                            <p className="mt-1 text-[11px] text-[#8e9bb5]">
                              {remoteBuyCopy.plan1yDesc}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={
                              buyBusy !== null ||
                              !MEMBER_CODE_RE.test(memberCode.trim().toUpperCase()) ||
                              Boolean(previewError)
                            }
                            onClick={() => void handleRemoteLicenseCheckout("b2c_1y")}
                            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/[0.12] disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            {buyBusy === "b2c_1y" ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <CreditCard className="h-3.5 w-3.5 opacity-80" />
                            )}
                            <span>
                              {buyBusy === "b2c_1y"
                                ? remoteBuyCopy.redirecting
                                : remoteBuyCopy.plan1yBtn}
                            </span>
                          </button>
                        </div>

                        {/* Lifetime License Card */}
                        <div className="flex flex-col justify-between rounded-2xl border border-cyan-300/25 bg-gradient-to-b from-cyan-400/[0.07] to-white/[0.02] p-4 text-left">
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-sm font-semibold text-white">
                                  {remoteBuyCopy.planLifeTitle}
                                </span>
                                <span className="rounded-full bg-cyan-300/15 px-2 py-0.5 text-[10px] font-semibold text-cyan-200">
                                  {remoteBuyCopy.planLifeBadge}
                                </span>
                              </div>
                              <div className="text-right">
                                <span className="block text-lg font-bold leading-tight tabular-nums text-white">
                                  {fmtEur(999)}
                                </span>
                                {localPriceLifetime && (
                                  <span className="block text-[10.5px] font-medium tabular-nums text-cyan-200/80">
                                    {localPriceLifetime}
                                  </span>
                                )}
                              </div>
                            </div>
                            <p className="mt-1 text-[11px] text-[#a8bcd6]">
                              {remoteBuyCopy.planLifeDesc}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={
                              buyBusy !== null ||
                              !MEMBER_CODE_RE.test(memberCode.trim().toUpperCase()) ||
                              Boolean(previewError)
                            }
                            onClick={() => void handleRemoteLicenseCheckout("b2c_lifetime")}
                            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-white px-4 py-2.5 text-xs font-semibold text-[#060911] transition hover:bg-white/90 disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            {buyBusy === "b2c_lifetime" ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <CreditCard className="h-3.5 w-3.5 opacity-80" />
                            )}
                            <span>
                              {buyBusy === "b2c_lifetime"
                                ? remoteBuyCopy.redirecting
                                : remoteBuyCopy.planLifeBtn}
                            </span>
                          </button>
                        </div>
                      </div>
                      {localCurrencyInfo && (
                        <p className="text-center text-[10.5px] text-[#7f8fa8]">
                          {(LOCAL_CURRENCY_NOTE[lang] || LOCAL_CURRENCY_NOTE.en)(
                            localCurrencyInfo.currency
                          )}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  {availableCodes.length > 0 && (
                    <div className="space-y-2 text-center">
                      <div className="flex flex-wrap items-center justify-center gap-2">
                        <p className="text-[11px] font-medium text-[#8e9bb5]">{c.availableTitle}</p>
                        {availableCodes.some((a) => a.code === voucherCode.trim().toUpperCase()) && (
                          <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-emerald-300/90">
                            <CheckCircle2 className="h-3 w-3" />
                            {c.autoSelectedHint}
                          </span>
                        )}
                      </div>
                      <div className="flex flex-wrap justify-center gap-2">
                        {availableCodes.map((item) => {
                          const selected = voucherCode.trim().toUpperCase() === item.code;
                          return (
                            <button
                              key={item.code}
                              type="button"
                              onClick={() => {
                                setVoucherTouched(true);
                                setVoucherCode(item.code);
                              }}
                              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition ${
                                selected
                                  ? "border-cyan-300/60 bg-cyan-400/20 text-white"
                                  : "border-white/12 bg-white/[0.04] text-[#c5d9e8] hover:border-cyan-300/40 hover:bg-white/[0.08]"
                              }`}
                            >
                              <Sparkles className="h-3 w-3 text-cyan-300" />
                              <span className="mac-mono font-semibold">{item.code}</span>
                              <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] text-cyan-200">
                                {item.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-center text-[11px] font-medium text-[#c5d9e8]">
                        {c.memberLabel}
                      </label>
                      <input
                        required
                        value={memberCode}
                        onChange={(e) => setMemberCode(e.target.value.toUpperCase())}
                        placeholder={c.memberPlaceholder}
                        maxLength={12}
                        autoComplete="off"
                        className="input-apaz mac-mono w-full rounded-xl px-3.5 py-3 text-center text-sm uppercase placeholder:text-[#5c6b85]"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-center text-[11px] font-medium text-[#c5d9e8]">
                        {c.voucherLabel}
                      </label>
                      <input
                        required
                        value={voucherCode}
                        onChange={(e) => {
                          setVoucherTouched(true);
                          setVoucherCode(e.target.value.toUpperCase());
                        }}
                        placeholder={c.voucherPlaceholder}
                        maxLength={32}
                        autoComplete="off"
                        className="input-apaz mac-mono w-full rounded-xl px-3.5 py-3 text-center text-sm uppercase placeholder:text-[#5c6b85]"
                      />
                    </div>
                  </div>

                  {/* Live target device preview */}
                  {previewLoading && (
                    <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-xs text-[#8e9bb5]">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-300" />
                      <span>{c.checking}</span>
                    </div>
                  )}

                  {!previewLoading && preview && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-400/25 bg-emerald-500/[0.08] px-3.5 py-2.5 text-xs">
                      <div className="flex items-center gap-2 text-emerald-100">
                        <MonitorSmartphone className="h-4 w-4 shrink-0 text-emerald-300" />
                        <span className="font-semibold">{preview.platform}</span>
                        <span className="text-emerald-200/70">·</span>
                        <span className="mac-mono text-emerald-200">{preview.masked_mac}</span>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-400/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                        <ShieldCheck className="h-3 w-3" />
                        {preview.is_current_device ? c.currentDeviceHint : c.deviceFound}
                      </span>
                    </div>
                  )}

                  {!previewLoading && previewError && (
                    <div className="flex items-center gap-2 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      <span>{previewError}</span>
                    </div>
                  )}

                  {submitError && (
                    <div className="flex items-center gap-2 rounded-xl border border-rose-400/30 bg-rose-500/12 px-3.5 py-2.5 text-xs text-rose-200">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      <span>{submitError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting || !MEMBER_CODE_RE.test(memberCode.trim().toUpperCase()) || voucherCode.trim().length < 8}
                    className="btn-apaz cta-sweep inline-flex w-full items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold disabled:opacity-45"
                  >
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
                    {submitting ? c.submitting : c.submit}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
        )}
      </section>

      <AppDownloadsSection lang={lang} collapsible defaultOpen={true} />
    </div>
  );
}

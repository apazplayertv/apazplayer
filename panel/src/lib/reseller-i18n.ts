import type { PanelLang } from "@/lib/i18n";
import {
  APK_SHORT_URL,
  DOWNLOADER_AFTV_URL,
  DOWNLOADER_CODE,
  DOWNLOAD_URLS,
} from "@/components/AppDownloadsSection";

export type ResellerLang = "fr" | "en" | "es" | "pt" | "ar";

export function toResellerLang(lang: PanelLang | string): ResellerLang {
  if (lang === "fr" || lang === "en" || lang === "es" || lang === "pt" || lang === "ar") {
    return lang;
  }
  return "en";
}

export const RESELLER_LANG_OPTIONS: ReadonlyArray<{
  code: ResellerLang;
  short: string;
  label: string;
}> = [
  { code: "fr", short: "FR", label: "Français" },
  { code: "en", short: "EN", label: "English" },
  { code: "es", short: "ES", label: "Español" },
  { code: "pt", short: "PT", label: "Português" },
  { code: "ar", short: "AR", label: "العربية" },
];

export type ResellerCopy = {
  loadingPanel: string;
  creditsUnit: string;
  mfaActive: string;
  mfaEnable: string;
  mfaTitleActive: string;
  mfaTitleEnable: string;
  accountSuperAdmin: string;
  accountReseller: string;
  // KPIs
  kpiCredits: string;
  kpiCreditsSub: string;
  kpiActive: string;
  kpiManagedSuffix: string;
  kpiExpiring: string;
  kpiExpiringAction: string;
  kpiSubs: string;
  // Alerts & Onboarding
  lowCreditTitle: string;
  lowCreditDesc: string;
  lowCreditBtn: string;
  welcomeTitle: string;
  welcomeDesc: string;
  welcomeStep1: string;
  welcomeStep2: string;
  welcomeStep3: string;
  // Payment banners
  paySuccess: string;
  payPending: string;
  payCancelled: string;
  payError: string;
  // Tabs
  tabActivate: string;
  tabDevices: string;
  tabKit: string;
  tabTools: string;
  tabSubs: string;
  tabCredits: string;
  tabDownloads: string;
  // Activate form
  activateTitle: string;
  activateSub: string;
  macLabel: string;
  appLabel: string;
  plan1yTitle: string;
  plan1yCost: string;
  planLifeTitle: string;
  planLifeCost: string;
  notePlaceholder: string;
  withPlaylistLabel: string;
  playlistNamePlaceholder: string;
  xtreamServerPlaceholder: string;
  xtreamUserPlaceholder: string;
  xtreamPassPlaceholder: string;
  lockUrlLabel: string;
  activateBusy: string;
  activateSubmit1y: string;
  activateSubmitLife: string;
  activateErrFallback: string;
  activateSuccessMsg: (mac: string, balance: number) => string;
  // Post-activation recap
  recapTitle: string;
  recapSub: string;
  recapCopyBtn: string;
  recapCopiedBtn: string;
  recapDismiss: string;
  recapMessage: (params: {
    mac: string;
    planLabel: string;
    expiresLabel: string;
  }) => string;
  // Devices tab
  searchPlaceholder: string;
  filterAll: string;
  filterActive: string;
  filterExpiring: string;
  filterExpired: string;
  colMacNote: string;
  colPlatform: string;
  colStatus: string;
  colExpiry: string;
  colPlaylists: string;
  colActions: string;
  permanent: string;
  noDevices: string;
  pageLabel: string;
  deviceWord: string;
  devicesWord: string;
  prevBtn: string;
  nextBtn: string;
  actionCopyMac: string;
  actionCopiedMac: string;
  actionRenew: string;
  actionTransfer: string;
  actionPlaylist: string;
  actionDeletePl: string;
  sendPlTitle: string;
  closeBtn: string;
  sendPlBtn: string;
  plSentOk: string;
  plDeletedOk: string;
  plErrFallback: string;
  // Tools tab
  transferTitle: string;
  transferDesc: string;
  oldMacPlaceholder: string;
  newMacPlaceholder: string;
  transferBtn: string;
  transferOk: (oldMac: string, newMac: string) => string;
  transferErr: string;
  dnsTitle: string;
  dnsDesc: string;
  oldDnsPlaceholder: string;
  newDnsPlaceholder: string;
  dnsBtn: string;
  dnsOk: (playlists: number, devices: number) => string;
  dnsErr: string;
  // Sub-resellers tab
  createSubTitle: string;
  subNamePlaceholder: string;
  subEmailPlaceholder: string;
  subPassPlaceholder: string;
  subCreditsPlaceholder: string;
  createSubBtn: string;
  subCreatedOk: string;
  subCreatedErr: string;
  sendCreditsTitle: string;
  chooseSubPlaceholder: string;
  sendCreditsBtn: string;
  creditsSentOk: (amount: number) => string;
  creditsSentErr: string;
  networkTitle: string;
  noSubs: string;
  statusSuspended: string;
  statusActive: string;
  // Credits tab
  subCreditsTitle: string;
  subCreditsDesc: (balance: number) => string;
  creditsRulePrefix: string;
  creditsRule1y: string;
  creditsRuleLife: string;
  creditsInstantInvoice: string;
  popularBadge: string;
  perCredit: string;
  payCardBtn: string;
  payPaypalBtn: string;
  checkoutErr: string;
  ledgerTitle: string;
  colDate: string;
  colOp: string;
  colDelta: string;
  colBalanceAfter: string;
  colNote: string;
  noLedger: string;
  // Client kit
  kitEyebrow: string;
  kitTitle: string;
  kitSubtitle: string;
  kitClientLangLabel: string;
  kitCopyMessage: string;
  kitCopied: string;
  kitCopyLink: string;
  kitOpenLink: string;
  kitChecklistTitle: string;
  kitChecklistSub: string;
  kitTipBadge: string;
};

export const RESELLER_COPY: Record<ResellerLang, ResellerCopy> = {
  fr: {
    loadingPanel: "Chargement du panel revendeur…",
    creditsUnit: "crédits",
    mfaActive: "2FA active",
    mfaEnable: "Activer 2FA",
    mfaTitleActive: "Double authentification (2FA) activée",
    mfaTitleEnable: "Activer la double authentification (2FA)",
    accountSuperAdmin: "Super-Admin",
    accountReseller: "Revendeur",
    kpiCredits: "Solde crédits",
    kpiCreditsSub: "sans expiration",
    kpiActive: "Appareils actifs",
    kpiManagedSuffix: "gérés",
    kpiExpiring: "Expirent < 15j",
    kpiExpiringAction: "Voir à relancer",
    kpiSubs: "Sous-revendeurs",
    lowCreditTitle: "Solde de crédits bas",
    lowCreditDesc:
      "Rechargez votre compte maintenant pour éviter de faire attendre un client lors de sa prochaine activation.",
    lowCreditBtn: "Recharger des crédits",
    welcomeTitle: "Bien démarrer avec votre espace revendeur",
    welcomeDesc:
      "Tout est prêt pour activer vos premiers clients en moins d'une minute.",
    welcomeStep1: "1. Rechargez un pack de crédits (1 crédit = 1 An · 2 = À Vie)",
    welcomeStep2: "2. Envoyez le guide d'installation depuis l'onglet Kit client",
    welcomeStep3: "3. Activez la MAC client et envoyez le récapitulatif en 1 clic",
    paySuccess: "Recharge confirmée ! Vos crédits ont été ajoutés à votre solde.",
    payPending:
      "Paiement en cours de confirmation. Vos crédits seront ajoutés automatiquement dès validation.",
    payCancelled: "Achat de crédits annulé.",
    payError:
      "Impossible de vérifier le paiement. Contactez le support si vous avez été débité.",
    tabActivate: "Activer MAC",
    tabDevices: "Mes appareils",
    tabKit: "Guides & Kit client",
    tabTools: "Transfert MAC & DNS",
    tabSubs: "Sous-revendeurs",
    tabCredits: "Crédits & Historique",
    tabDownloads: "Téléchargements",
    activateTitle: "Activation instantanée par MAC",
    activateSub:
      "1 crédit = 1 An · 2 crédits = À Vie. L'appareil doit avoir ouvert ApazPlayer au moins une fois.",
    macLabel: "Adresse MAC client",
    appLabel: "Application",
    plan1yTitle: "Licence 1 An",
    plan1yCost: "Coût : 1 crédit",
    planLifeTitle: "Licence À Vie",
    planLifeCost: "Coût : 2 crédits",
    notePlaceholder: "Note client (ex. M. Dupont — TV Salon)",
    withPlaylistLabel:
      "Injecter une playlist M3U / Xtream en même temps que l'activation",
    playlistNamePlaceholder: "Nom playlist",
    xtreamServerPlaceholder: "http://serveur:8080",
    xtreamUserPlaceholder: "Utilisateur",
    xtreamPassPlaceholder: "Mot de passe",
    lockUrlLabel: "Protéger l'URL (masquer sur le portail client)",
    activateBusy: "Activation en cours…",
    activateSubmit1y: "Activer (1 crédit)",
    activateSubmitLife: "Activer (2 crédits)",
    activateErrFallback: "Activation impossible.",
    activateSuccessMsg: (mac, balance) =>
      `Appareil ${mac} activé ! Nouveau solde : ${balance} crédit(s).`,
    recapTitle: "Récapitulatif prêt à envoyer au client",
    recapSub: "Copiez ce message et collez-le sur WhatsApp, Telegram ou par email.",
    recapCopyBtn: "Copier le message client",
    recapCopiedBtn: "Message copié !",
    recapDismiss: "Fermer",
    recapMessage: ({ mac, planLabel, expiresLabel }) =>
      [
        "✅ Votre licence ApazPlayer est activée !",
        "",
        `• Adresse MAC : ${mac}`,
        `• Offre : ${planLabel}`,
        `• Expiration : ${expiresLabel}`,
        "",
        "📺 Si l'application affiche encore l'essai, fermez puis rouvrez ApazPlayer.",
        `• Ajouter ou gérer votre playlist (QR / MAC) : https://panel.apazplayer.com/portal`,
        `• Android TV / Firestick (Downloader) : code ${DOWNLOADER_CODE} (${DOWNLOADER_AFTV_URL})`,
        `• Tous les téléchargements : https://apazplayer.com`,
      ].join("\n"),
    searchPlaceholder: "Rechercher MAC ou note…",
    filterAll: "Tous",
    filterActive: "Actifs",
    filterExpiring: "Expire < 15j",
    filterExpired: "Expirés",
    colMacNote: "MAC / Note",
    colPlatform: "Plateforme",
    colStatus: "Statut",
    colExpiry: "Expiration",
    colPlaylists: "Playlists",
    colActions: "Actions",
    permanent: "Permanent",
    noDevices: "Aucun appareil trouvé.",
    pageLabel: "Page",
    deviceWord: "appareil",
    devicesWord: "appareils",
    prevBtn: "Précédent",
    nextBtn: "Suivant",
    actionCopyMac: "Copier MAC",
    actionCopiedMac: "Copié",
    actionRenew: "Prolonger",
    actionTransfer: "Transférer",
    actionPlaylist: "Playlist",
    actionDeletePl: "Supprimer",
    sendPlTitle: "Envoyer une playlist vers",
    closeBtn: "Fermer",
    sendPlBtn: "Envoyer la playlist",
    plSentOk: "Playlist envoyée sur l'appareil du client.",
    plDeletedOk: "Playlist supprimée.",
    plErrFallback: "Erreur d'injection.",
    transferTitle: "Transfert de licence MAC → MAC",
    transferDesc:
      "Migrez une licence active et ses playlists vers une nouvelle MAC (1 transfert/an inclus).",
    oldMacPlaceholder: "Ancienne MAC (ex. AA:BB:CC:11:22:33)",
    newMacPlaceholder: "Nouvelle MAC (ex. DD:EE:FF:44:55:66)",
    transferBtn: "Transférer la licence",
    transferOk: (oldMac, newMac) =>
      `Licence et playlists transférées de ${oldMac} vers ${newMac}.`,
    transferErr: "Transfert impossible.",
    dnsTitle: "Remplacement DNS en masse",
    dnsDesc:
      "Changez un nom de domaine serveur sur toutes les playlists M3U et Xtream de vos clients gérés.",
    oldDnsPlaceholder: "Ancien domaine (ex. old-dns.example:8080)",
    newDnsPlaceholder: "Nouveau domaine (ex. https://new-dns.example)",
    dnsBtn: "Remplacer sur toute ma flotte",
    dnsOk: (playlists, devices) =>
      `DNS mis à jour sur ${playlists} playlist(s) (${devices} appareil(s)).`,
    dnsErr: "Remplacement DNS impossible.",
    createSubTitle: "Créer un sous-revendeur",
    subNamePlaceholder: "Nom du sous-revendeur",
    subEmailPlaceholder: "Email de connexion",
    subPassPlaceholder: "Mot de passe (8 car. min)",
    subCreditsPlaceholder: "Crédits initiaux",
    createSubBtn: "Créer le compte",
    subCreatedOk: "Sous-revendeur créé avec succès.",
    subCreatedErr: "Création impossible.",
    sendCreditsTitle: "Transférer des crédits",
    chooseSubPlaceholder: "Choisir un sous-revendeur…",
    sendCreditsBtn: "Envoyer les crédits",
    creditsSentOk: (amount) => `${amount} crédits transférés au sous-revendeur.`,
    creditsSentErr: "Transfert refusé.",
    networkTitle: "Votre réseau",
    noSubs: "Aucun sous-revendeur créé pour le moment.",
    statusSuspended: "Suspendu",
    statusActive: "Actif",
    subCreditsTitle: "Recharger vos crédits",
    subCreditsDesc: (balance) =>
      `En tant que sous-revendeur, vos recharges s'effectuent directement auprès de votre revendeur principal. Solde actuel : ${balance} crédit(s) (1 crédit = 1 An · 2 crédits = À Vie).`,
    creditsRulePrefix: "1 crédit",
    creditsRule1y: "= 1 licence 1 An",
    creditsRuleLife: "= 1 licence À Vie",
    creditsInstantInvoice: "Crédit instantané après paiement · Facture PDF Stripe",
    popularBadge: "Populaire",
    perCredit: "/ crédit",
    payCardBtn: "Carte / PayPal (Stripe)",
    payPaypalBtn: "PayPal",
    checkoutErr: "Erreur checkout.",
    ledgerTitle: "Journal comptable des crédits",
    colDate: "Date",
    colOp: "Opération",
    colDelta: "Variation",
    colBalanceAfter: "Solde après",
    colNote: "Note",
    noLedger: "Aucune opération enregistrée.",
    kitEyebrow: "KIT PARTENAIRE · PRÊT À ENVOYER",
    kitTitle: "Guides & messages clients",
    kitSubtitle:
      "Gagnez du temps sur WhatsApp, Telegram ou par email : choisissez la langue de votre client et copiez le bon guide en un clic.",
    kitClientLangLabel: "Langue du message client",
    kitCopyMessage: "Copier le message",
    kitCopied: "Copié !",
    kitCopyLink: "Copier le lien",
    kitOpenLink: "Ouvrir",
    kitChecklistTitle: "Dépannage rapide (avant de contacter le support)",
    kitChecklistSub:
      "Les 4 réponses qui règlent 90 % des questions clients en quelques secondes.",
    kitTipBadge: "Astuce revendeur",
  },
  en: {
    loadingPanel: "Loading reseller panel…",
    creditsUnit: "credits",
    mfaActive: "2FA active",
    mfaEnable: "Enable 2FA",
    mfaTitleActive: "Two-factor authentication (2FA) enabled",
    mfaTitleEnable: "Enable two-factor authentication (2FA)",
    accountSuperAdmin: "Super-Admin",
    accountReseller: "Reseller",
    kpiCredits: "Credit balance",
    kpiCreditsSub: "never expires",
    kpiActive: "Active devices",
    kpiManagedSuffix: "managed",
    kpiExpiring: "Expiring < 15d",
    kpiExpiringAction: "Follow up",
    kpiSubs: "Sub-resellers",
    lowCreditTitle: "Low credit balance",
    lowCreditDesc:
      "Top up now so you never keep a customer waiting on their next activation.",
    lowCreditBtn: "Top up credits",
    welcomeTitle: "Get started with your reseller portal",
    welcomeDesc:
      "Everything is ready to activate your first customers in under a minute.",
    welcomeStep1: "1. Top up a credit pack (1 credit = 1 Year · 2 = Lifetime)",
    welcomeStep2: "2. Share an install guide from the Client Kit tab",
    welcomeStep3: "3. Activate the client MAC and copy the ready-to-send recap",
    paySuccess: "Top-up confirmed! Credits have been added to your balance.",
    payPending:
      "Payment is confirming. Your credits will be added automatically once cleared.",
    payCancelled: "Credit purchase cancelled.",
    payError:
      "Unable to verify payment. Contact support if you were charged.",
    tabActivate: "Activate MAC",
    tabDevices: "My devices",
    tabKit: "Guides & Client Kit",
    tabTools: "MAC Transfer & DNS",
    tabSubs: "Sub-resellers",
    tabCredits: "Credits & History",
    tabDownloads: "Downloads",
    activateTitle: "Instant MAC activation",
    activateSub:
      "1 credit = 1 Year · 2 credits = Lifetime. The device must have opened ApazPlayer at least once.",
    macLabel: "Customer MAC address",
    appLabel: "Application",
    plan1yTitle: "1-Year License",
    plan1yCost: "Cost: 1 credit",
    planLifeTitle: "Lifetime License",
    planLifeCost: "Cost: 2 credits",
    notePlaceholder: "Customer note (e.g. Mr. Smith — Living Room TV)",
    withPlaylistLabel:
      "Inject an M3U / Xtream playlist during activation",
    playlistNamePlaceholder: "Playlist name",
    xtreamServerPlaceholder: "http://server:8080",
    xtreamUserPlaceholder: "Username",
    xtreamPassPlaceholder: "Password",
    lockUrlLabel: "Protect URL (hide it from the customer portal)",
    activateBusy: "Activating…",
    activateSubmit1y: "Activate (1 credit)",
    activateSubmitLife: "Activate (2 credits)",
    activateErrFallback: "Activation failed.",
    activateSuccessMsg: (mac, balance) =>
      `Device ${mac} activated! New balance: ${balance} credit(s).`,
    recapTitle: "Ready-to-send customer recap",
    recapSub: "Copy this message and paste it into WhatsApp, Telegram, or email.",
    recapCopyBtn: "Copy customer message",
    recapCopiedBtn: "Message copied!",
    recapDismiss: "Close",
    recapMessage: ({ mac, planLabel, expiresLabel }) =>
      [
        "✅ Your ApazPlayer license is now active!",
        "",
        `• MAC Address: ${mac}`,
        `• Plan: ${planLabel}`,
        `• Expiration: ${expiresLabel}`,
        "",
        "📺 If the app still shows the trial screen, close and reopen ApazPlayer.",
        `• Add or manage your playlist (QR / MAC): https://panel.apazplayer.com/portal`,
        `• Android TV / Firestick (Downloader): code ${DOWNLOADER_CODE} (${DOWNLOADER_AFTV_URL})`,
        `• All downloads: https://apazplayer.com`,
      ].join("\n"),
    searchPlaceholder: "Search MAC or note…",
    filterAll: "All",
    filterActive: "Active",
    filterExpiring: "Expiring < 15d",
    filterExpired: "Expired",
    colMacNote: "MAC / Note",
    colPlatform: "Platform",
    colStatus: "Status",
    colExpiry: "Expiration",
    colPlaylists: "Playlists",
    colActions: "Actions",
    permanent: "Permanent",
    noDevices: "No devices found.",
    pageLabel: "Page",
    deviceWord: "device",
    devicesWord: "devices",
    prevBtn: "Previous",
    nextBtn: "Next",
    actionCopyMac: "Copy MAC",
    actionCopiedMac: "Copied",
    actionRenew: "Renew",
    actionTransfer: "Transfer",
    actionPlaylist: "Playlist",
    actionDeletePl: "Delete",
    sendPlTitle: "Send a playlist to",
    closeBtn: "Close",
    sendPlBtn: "Send playlist",
    plSentOk: "Playlist sent to the customer's device.",
    plDeletedOk: "Playlist deleted.",
    plErrFallback: "Injection error.",
    transferTitle: "MAC → MAC license transfer",
    transferDesc:
      "Move an active license and its playlists to a new MAC address (1 transfer/year included).",
    oldMacPlaceholder: "Old MAC (e.g. AA:BB:CC:11:22:33)",
    newMacPlaceholder: "New MAC (e.g. DD:EE:FF:44:55:66)",
    transferBtn: "Transfer license",
    transferOk: (oldMac, newMac) =>
      `License and playlists moved from ${oldMac} to ${newMac}.`,
    transferErr: "Transfer failed.",
    dnsTitle: "Bulk DNS replacement",
    dnsDesc:
      "Update a server domain across all M3U and Xtream playlists on your managed devices.",
    oldDnsPlaceholder: "Old domain (e.g. old-dns.example:8080)",
    newDnsPlaceholder: "New domain (e.g. https://new-dns.example)",
    dnsBtn: "Replace across my fleet",
    dnsOk: (playlists, devices) =>
      `DNS updated on ${playlists} playlist(s) (${devices} device(s)).`,
    dnsErr: "DNS replacement failed.",
    createSubTitle: "Create a sub-reseller",
    subNamePlaceholder: "Sub-reseller name",
    subEmailPlaceholder: "Login email",
    subPassPlaceholder: "Password (min 8 chars)",
    subCreditsPlaceholder: "Initial credits",
    createSubBtn: "Create account",
    subCreatedOk: "Sub-reseller created successfully.",
    subCreatedErr: "Creation failed.",
    sendCreditsTitle: "Transfer credits",
    chooseSubPlaceholder: "Select a sub-reseller…",
    sendCreditsBtn: "Send credits",
    creditsSentOk: (amount) => `${amount} credits sent to the sub-reseller.`,
    creditsSentErr: "Transfer denied.",
    networkTitle: "Your network",
    noSubs: "No sub-resellers created yet.",
    statusSuspended: "Suspended",
    statusActive: "Active",
    subCreditsTitle: "Top up your credits",
    subCreditsDesc: (balance) =>
      `As a sub-reseller, credit top-ups are handled directly by your parent reseller. Current balance: ${balance} credit(s) (1 credit = 1 Year · 2 credits = Lifetime).`,
    creditsRulePrefix: "1 credit",
    creditsRule1y: "= 1-Year license",
    creditsRuleLife: "= Lifetime license",
    creditsInstantInvoice: "Instant credit after payment · Stripe PDF invoice",
    popularBadge: "Popular",
    perCredit: "/ credit",
    payCardBtn: "Card / PayPal (Stripe)",
    payPaypalBtn: "PayPal",
    checkoutErr: "Checkout error.",
    ledgerTitle: "Credit ledger",
    colDate: "Date",
    colOp: "Operation",
    colDelta: "Change",
    colBalanceAfter: "Balance after",
    colNote: "Note",
    noLedger: "No transactions recorded.",
    kitEyebrow: "PARTNER KIT · READY TO SEND",
    kitTitle: "Customer guides & messages",
    kitSubtitle:
      "Save time on WhatsApp, Telegram, or email: pick your customer's language and copy the right guide in one click.",
    kitClientLangLabel: "Customer message language",
    kitCopyMessage: "Copy message",
    kitCopied: "Copied!",
    kitCopyLink: "Copy link",
    kitOpenLink: "Open",
    kitChecklistTitle: "Quick troubleshooting (before contacting support)",
    kitChecklistSub:
      "The 4 answers that resolve 90% of customer questions in seconds.",
    kitTipBadge: "Reseller tip",
  },
  es: {
    loadingPanel: "Cargando panel de revendedor…",
    creditsUnit: "créditos",
    mfaActive: "2FA activo",
    mfaEnable: "Activar 2FA",
    mfaTitleActive: "Autenticación en dos pasos (2FA) activada",
    mfaTitleEnable: "Activar autenticación en dos pasos (2FA)",
    accountSuperAdmin: "Super-Admin",
    accountReseller: "Revendedor",
    kpiCredits: "Saldo créditos",
    kpiCreditsSub: "sin caducidad",
    kpiActive: "Dispositivos activos",
    kpiManagedSuffix: "gestionados",
    kpiExpiring: "Caducan < 15d",
    kpiExpiringAction: "Dar seguimiento",
    kpiSubs: "Sub-revendedores",
    lowCreditTitle: "Saldo de créditos bajo",
    lowCreditDesc:
      "Recarga ahora para no hacer esperar a tu próximo cliente.",
    lowCreditBtn: "Recargar créditos",
    welcomeTitle: "Empieza rápido en tu panel de revendedor",
    welcomeDesc:
      "Todo está listo para activar tus primeros clientes en menos de un minuto.",
    welcomeStep1: "1. Recarga un pack (1 crédito = 1 Año · 2 = De por vida)",
    welcomeStep2: "2. Envía la guía desde la pestaña Kit cliente",
    welcomeStep3: "3. Activa la MAC y copia el resumen listo para enviar",
    paySuccess: "¡Recarga confirmada! Los créditos se añadieron a tu saldo.",
    payPending:
      "Pago en confirmación. Tus créditos se añadirán automáticamente al validarse.",
    payCancelled: "Compra de créditos cancelada.",
    payError:
      "No se pudo verificar el pago. Contacta a soporte si hubo un cargo.",
    tabActivate: "Activar MAC",
    tabDevices: "Mis dispositivos",
    tabKit: "Guías & Kit cliente",
    tabTools: "Transferir MAC & DNS",
    tabSubs: "Sub-revendedores",
    tabCredits: "Créditos & Historial",
    tabDownloads: "Descargas",
    activateTitle: "Activación instantánea por MAC",
    activateSub:
      "1 crédito = 1 Año · 2 créditos = De por vida. El dispositivo debe haber abierto ApazPlayer al menos una vez.",
    macLabel: "Dirección MAC del cliente",
    appLabel: "Aplicación",
    plan1yTitle: "Licencia 1 Año",
    plan1yCost: "Costo: 1 crédito",
    planLifeTitle: "Licencia De por vida",
    planLifeCost: "Costo: 2 créditos",
    notePlaceholder: "Nota cliente (ej. Sr. García — TV Salón)",
    withPlaylistLabel:
      "Inyectar una playlist M3U / Xtream junto con la activación",
    playlistNamePlaceholder: "Nombre playlist",
    xtreamServerPlaceholder: "http://servidor:8080",
    xtreamUserPlaceholder: "Usuario",
    xtreamPassPlaceholder: "Contraseña",
    lockUrlLabel: "Proteger URL (ocultar en el portal del cliente)",
    activateBusy: "Activando…",
    activateSubmit1y: "Activar (1 crédito)",
    activateSubmitLife: "Activar (2 créditos)",
    activateErrFallback: "No se pudo activar.",
    activateSuccessMsg: (mac, balance) =>
      `¡Dispositivo ${mac} activado! Nuevo saldo: ${balance} crédito(s).`,
    recapTitle: "Resumen listo para enviar al cliente",
    recapSub: "Copia este mensaje y pégalo en WhatsApp, Telegram o correo.",
    recapCopyBtn: "Copiar mensaje cliente",
    recapCopiedBtn: "¡Mensaje copiado!",
    recapDismiss: "Cerrar",
    recapMessage: ({ mac, planLabel, expiresLabel }) =>
      [
        "✅ ¡Tu licencia ApazPlayer está activada!",
        "",
        `• Dirección MAC: ${mac}`,
        `• Plan: ${planLabel}`,
        `• Expiración: ${expiresLabel}`,
        "",
        "📺 Si todavía ves la prueba, cierra y vuelve a abrir ApazPlayer.",
        `• Añadir o gestionar playlist (QR / MAC): https://panel.apazplayer.com/portal`,
        `• Android TV / Firestick (Downloader): código ${DOWNLOADER_CODE} (${DOWNLOADER_AFTV_URL})`,
        `• Todas las descargas: https://apazplayer.com`,
      ].join("\n"),
    searchPlaceholder: "Buscar MAC o nota…",
    filterAll: "Todos",
    filterActive: "Activos",
    filterExpiring: "Caduca < 15d",
    filterExpired: "Expirados",
    colMacNote: "MAC / Nota",
    colPlatform: "Plataforma",
    colStatus: "Estado",
    colExpiry: "Expiración",
    colPlaylists: "Playlists",
    colActions: "Acciones",
    permanent: "Permanente",
    noDevices: "No se encontraron dispositivos.",
    pageLabel: "Página",
    deviceWord: "dispositivo",
    devicesWord: "dispositivos",
    prevBtn: "Anterior",
    nextBtn: "Siguiente",
    actionCopyMac: "Copiar MAC",
    actionCopiedMac: "Copiado",
    actionRenew: "Renovar",
    actionTransfer: "Transferir",
    actionPlaylist: "Playlist",
    actionDeletePl: "Eliminar",
    sendPlTitle: "Enviar playlist a",
    closeBtn: "Cerrar",
    sendPlBtn: "Enviar playlist",
    plSentOk: "Playlist enviada al dispositivo del cliente.",
    plDeletedOk: "Playlist eliminada.",
    plErrFallback: "Error de inyección.",
    transferTitle: "Transferencia de licencia MAC → MAC",
    transferDesc:
      "Migra una licencia activa y sus playlists a una nueva MAC (1 transferencia/año incluida).",
    oldMacPlaceholder: "MAC antigua (ej. AA:BB:CC:11:22:33)",
    newMacPlaceholder: "MAC nueva (ej. DD:EE:FF:44:55:66)",
    transferBtn: "Transferir licencia",
    transferOk: (oldMac, newMac) =>
      `Licencia y playlists transferidas de ${oldMac} a ${newMac}.`,
    transferErr: "Transferencia fallida.",
    dnsTitle: "Reemplazo DNS masivo",
    dnsDesc:
      "Cambia el dominio del servidor en todas las playlists M3U y Xtream de tus clientes.",
    oldDnsPlaceholder: "Dominio antiguo (ej. old-dns.example:8080)",
    newDnsPlaceholder: "Dominio nuevo (ej. https://new-dns.example)",
    dnsBtn: "Reemplazar en toda mi flota",
    dnsOk: (playlists, devices) =>
      `DNS actualizado en ${playlists} playlist(s) (${devices} dispositivo(s)).`,
    dnsErr: "No se pudo reemplazar el DNS.",
    createSubTitle: "Crear sub-revendedor",
    subNamePlaceholder: "Nombre del sub-revendedor",
    subEmailPlaceholder: "Email de acceso",
    subPassPlaceholder: "Contraseña (mín. 8 car.)",
    subCreditsPlaceholder: "Créditos iniciales",
    createSubBtn: "Crear cuenta",
    subCreatedOk: "Sub-revendedor creado correctamente.",
    subCreatedErr: "No se pudo crear.",
    sendCreditsTitle: "Transferir créditos",
    chooseSubPlaceholder: "Elegir sub-revendedor…",
    sendCreditsBtn: "Enviar créditos",
    creditsSentOk: (amount) => `${amount} créditos transferidos.`,
    creditsSentErr: "Transferencia rechazada.",
    networkTitle: "Tu red",
    noSubs: "Aún no hay sub-revendedores.",
    statusSuspended: "Suspendido",
    statusActive: "Activo",
    subCreditsTitle: "Recargar tus créditos",
    subCreditsDesc: (balance) =>
      `Como sub-revendedor, las recargas se gestionan con tu revendedor principal. Saldo actual: ${balance} crédito(s) (1 crédito = 1 Año · 2 = De por vida).`,
    creditsRulePrefix: "1 crédito",
    creditsRule1y: "= 1 licencia 1 Año",
    creditsRuleLife: "= 1 licencia De por vida",
    creditsInstantInvoice: "Crédito instantáneo · Factura PDF Stripe",
    popularBadge: "Popular",
    perCredit: "/ crédito",
    payCardBtn: "Tarjeta / PayPal (Stripe)",
    payPaypalBtn: "PayPal",
    checkoutErr: "Error de pago.",
    ledgerTitle: "Historial de créditos",
    colDate: "Fecha",
    colOp: "Operación",
    colDelta: "Variación",
    colBalanceAfter: "Saldo después",
    colNote: "Nota",
    noLedger: "Sin movimientos registrados.",
    kitEyebrow: "KIT SOCIO · LISTO PARA ENVIAR",
    kitTitle: "Guías y mensajes para clientes",
    kitSubtitle:
      "Ahorra tiempo en WhatsApp, Telegram o correo: elige el idioma de tu cliente y copia la guía en un clic.",
    kitClientLangLabel: "Idioma del mensaje cliente",
    kitCopyMessage: "Copiar mensaje",
    kitCopied: "¡Copiado!",
    kitCopyLink: "Copiar enlace",
    kitOpenLink: "Abrir",
    kitChecklistTitle: "Solución rápida (antes de contactar soporte)",
    kitChecklistSub:
      "Las 4 respuestas que resuelven el 90 % de dudas de los clientes.",
    kitTipBadge: "Consejo revendedor",
  },
  pt: {
    loadingPanel: "Carregando painel de revendedor…",
    creditsUnit: "créditos",
    mfaActive: "2FA ativo",
    mfaEnable: "Ativar 2FA",
    mfaTitleActive: "Autenticação em dois fatores (2FA) ativa",
    mfaTitleEnable: "Ativar autenticação em dois fatores (2FA)",
    accountSuperAdmin: "Super-Admin",
    accountReseller: "Revendedor",
    kpiCredits: "Saldo de créditos",
    kpiCreditsSub: "sem validade",
    kpiActive: "Dispositivos ativos",
    kpiManagedSuffix: "gerenciados",
    kpiExpiring: "Expiram < 15d",
    kpiExpiringAction: "Acompanhar",
    kpiSubs: "Sub-revendedores",
    lowCreditTitle: "Saldo de créditos baixo",
    lowCreditDesc:
      "Recarregue agora para não deixar seu próximo cliente esperando.",
    lowCreditBtn: "Recarregar créditos",
    welcomeTitle: "Comece rápido no painel de revendedor",
    welcomeDesc:
      "Tudo pronto para ativar seus primeiros clientes em menos de um minuto.",
    welcomeStep1: "1. Recarregue um pacote (1 crédito = 1 Ano · 2 = Vitalício)",
    welcomeStep2: "2. Envie o guia pela aba Kit cliente",
    welcomeStep3: "3. Ative o MAC e copie o resumo pronto para enviar",
    paySuccess: "Recarga confirmada! Os créditos foram adicionados ao seu saldo.",
    payPending:
      "Pagamento em confirmação. Os créditos serão adicionados automaticamente.",
    payCancelled: "Compra de créditos cancelada.",
    payError:
      "Não foi possível verificar o pagamento. Contate o suporte se houve cobrança.",
    tabActivate: "Ativar MAC",
    tabDevices: "Meus dispositivos",
    tabKit: "Guias & Kit cliente",
    tabTools: "Transferir MAC & DNS",
    tabSubs: "Sub-revendedores",
    tabCredits: "Créditos & Histórico",
    tabDownloads: "Downloads",
    activateTitle: "Ativação instantânea por MAC",
    activateSub:
      "1 crédito = 1 Ano · 2 créditos = Vitalício. O dispositivo precisa ter aberto o ApazPlayer ao menos uma vez.",
    macLabel: "Endereço MAC do cliente",
    appLabel: "Aplicativo",
    plan1yTitle: "Licença 1 Ano",
    plan1yCost: "Custo: 1 crédito",
    planLifeTitle: "Licença Vitalícia",
    planLifeCost: "Custo: 2 créditos",
    notePlaceholder: "Nota do cliente (ex. João — TV Sala)",
    withPlaylistLabel:
      "Injetar uma playlist M3U / Xtream junto com a ativação",
    playlistNamePlaceholder: "Nome da playlist",
    xtreamServerPlaceholder: "http://servidor:8080",
    xtreamUserPlaceholder: "Usuário",
    xtreamPassPlaceholder: "Senha",
    lockUrlLabel: "Proteger URL (ocultar no portal do cliente)",
    activateBusy: "Ativando…",
    activateSubmit1y: "Ativar (1 crédito)",
    activateSubmitLife: "Ativar (2 créditos)",
    activateErrFallback: "Não foi possível ativar.",
    activateSuccessMsg: (mac, balance) =>
      `Dispositivo ${mac} ativado! Novo saldo: ${balance} crédito(s).`,
    recapTitle: "Resumo pronto para enviar ao cliente",
    recapSub: "Copie esta mensagem e cole no WhatsApp, Telegram ou e-mail.",
    recapCopyBtn: "Copiar mensagem cliente",
    recapCopiedBtn: "Mensagem copiada!",
    recapDismiss: "Fechar",
    recapMessage: ({ mac, planLabel, expiresLabel }) =>
      [
        "✅ Sua licença ApazPlayer está ativada!",
        "",
        `• Endereço MAC: ${mac}`,
        `• Plano: ${planLabel}`,
        `• Validade: ${expiresLabel}`,
        "",
        "📺 Se o app ainda mostrar o teste, feche e abra o ApazPlayer novamente.",
        `• Adicionar ou gerenciar playlist (QR / MAC): https://panel.apazplayer.com/portal`,
        `• Android TV / Firestick (Downloader): código ${DOWNLOADER_CODE} (${DOWNLOADER_AFTV_URL})`,
        `• Todos os downloads: https://apazplayer.com`,
      ].join("\n"),
    searchPlaceholder: "Buscar MAC ou nota…",
    filterAll: "Todos",
    filterActive: "Ativos",
    filterExpiring: "Expira < 15d",
    filterExpired: "Expirados",
    colMacNote: "MAC / Nota",
    colPlatform: "Plataforma",
    colStatus: "Status",
    colExpiry: "Expiração",
    colPlaylists: "Playlists",
    colActions: "Ações",
    permanent: "Permanente",
    noDevices: "Nenhum dispositivo encontrado.",
    pageLabel: "Página",
    deviceWord: "dispositivo",
    devicesWord: "dispositivos",
    prevBtn: "Anterior",
    nextBtn: "Próximo",
    actionCopyMac: "Copiar MAC",
    actionCopiedMac: "Copiado",
    actionRenew: "Renovar",
    actionTransfer: "Transferir",
    actionPlaylist: "Playlist",
    actionDeletePl: "Excluir",
    sendPlTitle: "Enviar playlist para",
    closeBtn: "Fechar",
    sendPlBtn: "Enviar playlist",
    plSentOk: "Playlist enviada para o dispositivo do cliente.",
    plDeletedOk: "Playlist excluída.",
    plErrFallback: "Erro ao injetar.",
    transferTitle: "Transferência de licença MAC → MAC",
    transferDesc:
      "Migre uma licença ativa e suas playlists para um novo MAC (1 transferência/ano incluída).",
    oldMacPlaceholder: "MAC antigo (ex. AA:BB:CC:11:22:33)",
    newMacPlaceholder: "MAC novo (ex. DD:EE:FF:44:55:66)",
    transferBtn: "Transferir licença",
    transferOk: (oldMac, newMac) =>
      `Licença e playlists transferidas de ${oldMac} para ${newMac}.`,
    transferErr: "Transferência falhou.",
    dnsTitle: "Substituição de DNS em massa",
    dnsDesc:
      "Troque o domínio do servidor em todas as playlists M3U e Xtream dos seus clientes.",
    oldDnsPlaceholder: "Domínio antigo (ex. old-dns.example:8080)",
    newDnsPlaceholder: "Novo domínio (ex. https://new-dns.example)",
    dnsBtn: "Substituir em toda minha frota",
    dnsOk: (playlists, devices) =>
      `DNS atualizado em ${playlists} playlist(s) (${devices} dispositivo(s)).`,
    dnsErr: "Falha ao substituir DNS.",
    createSubTitle: "Criar sub-revendedor",
    subNamePlaceholder: "Nome do sub-revendedor",
    subEmailPlaceholder: "E-mail de login",
    subPassPlaceholder: "Senha (mín. 8 car.)",
    subCreditsPlaceholder: "Créditos iniciais",
    createSubBtn: "Criar conta",
    subCreatedOk: "Sub-revendedor criado com sucesso.",
    subCreatedErr: "Não foi possível criar.",
    sendCreditsTitle: "Transferir créditos",
    chooseSubPlaceholder: "Escolha um sub-revendedor…",
    sendCreditsBtn: "Enviar créditos",
    creditsSentOk: (amount) => `${amount} créditos transferidos.`,
    creditsSentErr: "Transferência recusada.",
    networkTitle: "Sua rede",
    noSubs: "Nenhum sub-revendedor criado ainda.",
    statusSuspended: "Suspenso",
    statusActive: "Ativo",
    subCreditsTitle: "Recarregar seus créditos",
    subCreditsDesc: (balance) =>
      `Como sub-revendedor, recargas são feitas com seu revendedor principal. Saldo atual: ${balance} crédito(s) (1 crédito = 1 Ano · 2 = Vitalício).`,
    creditsRulePrefix: "1 crédito",
    creditsRule1y: "= 1 licença 1 Ano",
    creditsRuleLife: "= 1 licença Vitalícia",
    creditsInstantInvoice: "Crédito instantâneo · Fatura PDF Stripe",
    popularBadge: "Popular",
    perCredit: "/ crédito",
    payCardBtn: "Cartão / PayPal (Stripe)",
    payPaypalBtn: "PayPal",
    checkoutErr: "Erro no checkout.",
    ledgerTitle: "Histórico de créditos",
    colDate: "Data",
    colOp: "Operação",
    colDelta: "Variação",
    colBalanceAfter: "Saldo após",
    colNote: "Nota",
    noLedger: "Nenhuma operação registrada.",
    kitEyebrow: "KIT PARCEIRO · PRONTO PARA ENVIAR",
    kitTitle: "Guias e mensagens para clientes",
    kitSubtitle:
      "Economize tempo no WhatsApp, Telegram ou e-mail: escolha o idioma do cliente e copie o guia em um clique.",
    kitClientLangLabel: "Idioma da mensagem do cliente",
    kitCopyMessage: "Copiar mensagem",
    kitCopied: "Copiado!",
    kitCopyLink: "Copiar link",
    kitOpenLink: "Abrir",
    kitChecklistTitle: "Solução rápida (antes de acionar o suporte)",
    kitChecklistSub:
      "As 4 respostas que resolvem 90% das dúvidas dos clientes.",
    kitTipBadge: "Dica revendedor",
  },
  ar: {
    loadingPanel: "جارٍ تحميل لوحة الموزع…",
    creditsUnit: "رصيد",
    mfaActive: "2FA مفعّل",
    mfaEnable: "تفعيل 2FA",
    mfaTitleActive: "المصادقة الثنائية (2FA) مفعّلة",
    mfaTitleEnable: "تفعيل المصادقة الثنائية (2FA)",
    accountSuperAdmin: "إدارة عليا",
    accountReseller: "موزع",
    kpiCredits: "رصيد النقاط",
    kpiCreditsSub: "لا تنتهي صلاحيته",
    kpiActive: "الأجهزة النشطة",
    kpiManagedSuffix: "مُدار",
    kpiExpiring: "تنتهي خلال < 15 يوم",
    kpiExpiringAction: "متابعة العملاء",
    kpiSubs: "الموزعون الفرعيون",
    lowCreditTitle: "رصيد منخفض",
    lowCreditDesc:
      "اشحن رصيدك الآن حتى لا ينتظر عميلك عند التفعيل القادم.",
    lowCreditBtn: "شحن الرصيد",
    welcomeTitle: "ابدأ بسرعة في لوحة الموزع",
    welcomeDesc:
      "كل شيء جاهز لتفعيل أول عملائك خلال أقل من دقيقة.",
    welcomeStep1: "1. اشحن باقة رصيد (1 نقطة = سنة · 2 = مدى الحياة)",
    welcomeStep2: "2. أرسل دليل التثبيت من تبويب أدوات العميل",
    welcomeStep3: "3. فعّل عنوان MAC وانسخ رسالة الترحيب للعميل بنقرة واحدة",
    paySuccess: "تم تأكيد الشحن! أُضيف الرصيد إلى حسابك.",
    payPending:
      "جارٍ تأكيد الدفع. سيُضاف الرصيد تلقائياً فور التحقق.",
    payCancelled: "تم إلغاء شراء الرصيد.",
    payError:
      "تعذّر التحقق من الدفع. تواصل مع الدعم إذا تم الخصم.",
    tabActivate: "تفعيل MAC",
    tabDevices: "أجهزتي",
    tabKit: "الأدلة ورسائل العميل",
    tabTools: "نقل MAC و DNS",
    tabSubs: "الموزعون الفرعيون",
    tabCredits: "الرصيد والسجل",
    tabDownloads: "التحميلات",
    activateTitle: "تفعيل فوري عبر MAC",
    activateSub:
      "1 نقطة = سنة · 2 نقطة = مدى الحياة. يجب فتح ApazPlayer مرة واحدة على الأقل على الجهاز.",
    macLabel: "عنوان MAC للعميل",
    appLabel: "التطبيق",
    plan1yTitle: "ترخيص سنة واحدة",
    plan1yCost: "التكلفة: 1 نقطة",
    planLifeTitle: "ترخيص مدى الحياة",
    planLifeCost: "التكلفة: 2 نقطة",
    notePlaceholder: "ملاحظة العميل (مثال: أحمد — تلفاز الصالة)",
    withPlaylistLabel:
      "إضافة قائمة M3U / Xtream مباشرة أثناء التفعيل",
    playlistNamePlaceholder: "اسم القائمة",
    xtreamServerPlaceholder: "http://server:8080",
    xtreamUserPlaceholder: "اسم المستخدم",
    xtreamPassPlaceholder: "كلمة المرور",
    lockUrlLabel: "حماية الرابط (إخفاؤه في بوابة العميل)",
    activateBusy: "جارٍ التفعيل…",
    activateSubmit1y: "تفعيل (1 نقطة)",
    activateSubmitLife: "تفعيل (2 نقطة)",
    activateErrFallback: "تعذّر التفعيل.",
    activateSuccessMsg: (mac, balance) =>
      `تم تفعيل الجهاز ${mac}! الرصيد الجديد: ${balance} نقطة.`,
    recapTitle: "ملخص جاهز للإرسال إلى العميل",
    recapSub: "انسخ هذه الرسالة وأرسلها عبر واتساب أو تيليغرام أو البريد.",
    recapCopyBtn: "نسخ رسالة العميل",
    recapCopiedBtn: "تم النسخ!",
    recapDismiss: "إغلاق",
    recapMessage: ({ mac, planLabel, expiresLabel }) =>
      [
        "✅ تم تفعيل ترخيص ApazPlayer بنجاح!",
        "",
        `• عنوان MAC: ${mac}`,
        `• الباقة: ${planLabel}`,
        `• تاريخ الانتهاء: ${expiresLabel}`,
        "",
        "📺 إذا ما زالت التجربة ظاهرة، أغلق التطبيق وأعد فتحه.",
        `• إضافة أو إدارة القائمة (QR / MAC): https://panel.apazplayer.com/portal`,
        `• Android TV / Firestick (Downloader): الرمز ${DOWNLOADER_CODE} (${DOWNLOADER_AFTV_URL})`,
        `• جميع التحميلات: https://apazplayer.com`,
      ].join("\n"),
    searchPlaceholder: "ابحث بـ MAC أو الملاحظة…",
    filterAll: "الكل",
    filterActive: "نشط",
    filterExpiring: "ينتهي < 15 يوم",
    filterExpired: "منتهي",
    colMacNote: "MAC / ملاحظة",
    colPlatform: "المنصة",
    colStatus: "الحالة",
    colExpiry: "الانتهاء",
    colPlaylists: "القوائم",
    colActions: "إجراءات",
    permanent: "دائم",
    noDevices: "لم يتم العثور على أجهزة.",
    pageLabel: "صفحة",
    deviceWord: "جهاز",
    devicesWord: "أجهزة",
    prevBtn: "السابق",
    nextBtn: "التالي",
    actionCopyMac: "نسخ MAC",
    actionCopiedMac: "تم",
    actionRenew: "تجديد",
    actionTransfer: "نقل",
    actionPlaylist: "قائمة",
    actionDeletePl: "حذف",
    sendPlTitle: "إرسال قائمة إلى",
    closeBtn: "إغلاق",
    sendPlBtn: "إرسال القائمة",
    plSentOk: "تم إرسال القائمة إلى جهاز العميل.",
    plDeletedOk: "تم حذف القائمة.",
    plErrFallback: "حدث خطأ أثناء الإرسال.",
    transferTitle: "نقل الترخيص MAC → MAC",
    transferDesc:
      "انقل ترخيصاً نشطاً وقوائمه إلى عنوان MAC جديد (نقل واحد سنوياً مشمول).",
    oldMacPlaceholder: "MAC القديم (مثال: AA:BB:CC:11:22:33)",
    newMacPlaceholder: "MAC الجديد (مثال: DD:EE:FF:44:55:66)",
    transferBtn: "نقل الترخيص",
    transferOk: (oldMac, newMac) =>
      `تم نقل الترخيص والقوائم من ${oldMac} إلى ${newMac}.`,
    transferErr: "تعذّر النقل.",
    dnsTitle: "تغيير DNS جماعي",
    dnsDesc:
      "حدّث نطاق الخادم في جميع قوائم M3U و Xtream لأجهزتك المُدارة.",
    oldDnsPlaceholder: "النطاق القديم (مثال: old-dns.example:8080)",
    newDnsPlaceholder: "النطاق الجديد (مثال: https://new-dns.example)",
    dnsBtn: "استبدال في جميع الأجهزة",
    dnsOk: (playlists, devices) =>
      `تم تحديث DNS في ${playlists} قائمة (${devices} جهاز).`,
    dnsErr: "تعذّر تحديث DNS.",
    createSubTitle: "إنشاء موزع فرعي",
    subNamePlaceholder: "اسم الموزع الفرعي",
    subEmailPlaceholder: "البريد الإلكتروني",
    subPassPlaceholder: "كلمة المرور (8 أحرف على الأقل)",
    subCreditsPlaceholder: "الرصيد الابتدائي",
    createSubBtn: "إنشاء الحساب",
    subCreatedOk: "تم إنشاء الموزع الفرعي بنجاح.",
    subCreatedErr: "تعذّر الإنشاء.",
    sendCreditsTitle: "تحويل الرصيد",
    chooseSubPlaceholder: "اختر موزعاً فرعياً…",
    sendCreditsBtn: "إرسال الرصيد",
    creditsSentOk: (amount) => `تم تحويل ${amount} نقطة للموزع الفرعي.`,
    creditsSentErr: "تم رفض التحويل.",
    networkTitle: "شبكتك",
    noSubs: "لا يوجد موزعون فرعيون حالياً.",
    statusSuspended: "معلّق",
    statusActive: "نشط",
    subCreditsTitle: "شحن رصيدك",
    subCreditsDesc: (balance) =>
      `كموزع فرعي، يتم شحن رصيدك عبر الموزع الرئيسي. رصيدك الحالي: ${balance} نقطة (1 = سنة · 2 = مدى الحياة).`,
    creditsRulePrefix: "1 نقطة",
    creditsRule1y: "= ترخيص سنة واحدة",
    creditsRuleLife: "= ترخيص مدى الحياة",
    creditsInstantInvoice: "رصيد فوري · فاتورة Stripe PDF",
    popularBadge: "الأكثر طلباً",
    perCredit: "/ نقطة",
    payCardBtn: "بطاقة / PayPal (Stripe)",
    payPaypalBtn: "PayPal",
    checkoutErr: "خطأ في الدفع.",
    ledgerTitle: "سجل الرصيد",
    colDate: "التاريخ",
    colOp: "العملية",
    colDelta: "التغيير",
    colBalanceAfter: "الرصيد بعد",
    colNote: "ملاحظة",
    noLedger: "لا توجد عمليات مسجلة.",
    kitEyebrow: "أدوات الشريك · جاهز للإرسال",
    kitTitle: "أدلة ورسائل جاهزة للعملاء",
    kitSubtitle:
      "وفّر الوقت على واتساب أو تيليغرام أو البريد: اختر لغة عميلك وانسخ الدليل المناسب بنقرة واحدة.",
    kitClientLangLabel: "لغة رسالة العميل",
    kitCopyMessage: "نسخ الرسالة",
    kitCopied: "تم النسخ!",
    kitCopyLink: "نسخ الرابط",
    kitOpenLink: "فتح",
    kitChecklistTitle: "حل سريع للمشاكل الشائعة",
    kitChecklistSub:
      "4 إجابات تحل 90٪ من استفسارات العملاء خلال ثوانٍ.",
    kitTipBadge: "نصيحة للموزع",
  },
};

export interface ClientGuideCard {
  id: "android" | "ps5" | "windows" | "mac" | "portal" | "welcome";
  tag: string;
  title: string;
  summary: string;
  steps: string[];
  linkUrl?: string;
  linkLabel?: string;
  message: string;
}

export interface TroubleshootingItem {
  q: string;
  a: string;
}

export const CLIENT_GUIDES: Record<ResellerLang, ClientGuideCard[]> = {
  fr: [
    {
      id: "android",
      tag: "ANDROID TV · FIRESTICK",
      title: `Installer avec Downloader (${DOWNLOADER_CODE})`,
      summary: "Le plus simple pour Firestick, Google TV, Nvidia Shield et box Android.",
      steps: [
        "Installez l'application orange « Downloader » depuis le store de la TV.",
        `Saisissez le code ${DOWNLOADER_CODE} (ou le lien ${DOWNLOADER_AFTV_URL}).`,
        "Installez l'APK ApazPlayer puis ouvrez l'app une première fois.",
        "Envoyez-moi l'adresse MAC affichée à l'écran.",
      ],
      linkUrl: APK_SHORT_URL,
      linkLabel: "apazplayer.com/apk",
      message: [
        "📺 Installer ApazPlayer sur Android TV / Firestick :",
        "1. Installez l'app orange « Downloader ».",
        `2. Tapez le code ${DOWNLOADER_CODE} (ou ${DOWNLOADER_AFTV_URL}).`,
        "3. Installez et ouvrez ApazPlayer.",
        "4. Envoyez-moi une photo ou l'adresse MAC affichée à l'écran pour que j'active votre accès 👍",
      ].join("\n"),
    },
    {
      id: "ps5",
      tag: "PLAYSTATION 5",
      title: "Guide PS5 Homebrew (PPSA88127)",
      summary: "Installation sur PS5 compatible (FW 4.xx – 13.60 via etaHEN / itemzflow).",
      steps: [
        "Ouvrez la page officielle apazplayer.com/ps5 pour télécharger l'archive.",
        "Copiez / installez le package via votre gestionnaire PS5 habituel.",
        "Lancez ApazPlayer puis notez l'adresse MAC et la clé appareil.",
      ],
      linkUrl: "https://apazplayer.com/ps5",
      linkLabel: "apazplayer.com/ps5",
      message: [
        "🎮 Installer ApazPlayer sur PlayStation 5 (Homebrew) :",
        `• Téléchargement & guide : https://apazplayer.com/ps5`,
        `• Lien direct : ${DOWNLOAD_URLS.ps5}`,
        "Une fois l'application ouverte, envoyez-moi l'adresse MAC affichée à l'écran 👍",
      ].join("\n"),
    },
    {
      id: "windows",
      tag: "WINDOWS 10 / 11",
      title: "Installer sur PC Windows",
      summary: "Installateur officiel 64-bit avec mises à jour intégrées.",
      steps: [
        "Téléchargez l'installateur officiel Setup (.exe).",
        "Lancez l'installation et ouvrez ApazPlayer.",
        "Récupérez l'adresse MAC affichée dans l'application.",
      ],
      linkUrl: DOWNLOAD_URLS.windows,
      linkLabel: "Setup Windows (.exe)",
      message: [
        "💻 Installer ApazPlayer sur Windows 10/11 :",
        `• Lien direct (Setup .exe) : ${DOWNLOAD_URLS.windows}`,
        `• Version portable : ${DOWNLOAD_URLS.windowsPortable}`,
        "Ouvrez l'application et envoyez-moi votre adresse MAC pour activation 👍",
      ].join("\n"),
    },
    {
      id: "mac",
      tag: "MACOS · LINUX",
      title: "Installer sur Mac (M1–M4) & Linux",
      summary: "Paquets officiels pour Apple Silicon et distributions Linux.",
      steps: [
        "Téléchargez le paquet adapté (macOS .dmg ou Linux .AppImage / .deb).",
        "Ouvrez ApazPlayer une première fois.",
        "Partagez l'adresse MAC pour activer la licence ou ajouter la playlist.",
      ],
      linkUrl: DOWNLOAD_URLS.mac,
      linkLabel: "macOS (.dmg)",
      message: [
        "🍎 Installer ApazPlayer sur Mac / Linux :",
        `• macOS (Apple Silicon M1–M4) : ${DOWNLOAD_URLS.mac}`,
        `• Linux : ${DOWNLOAD_URLS.linux}`,
        "Une fois ouvert, envoyez-moi votre adresse MAC 👍",
      ].join("\n"),
    },
    {
      id: "portal",
      tag: "PLAYLIST & QR CODE",
      title: "Configurer la playlist en 20 secondes",
      summary: "Évite au client de taper une longue URL avec sa télécommande TV.",
      steps: [
        "Ouvrez ApazPlayer sur la TV pour afficher le QR code, la MAC et la clé.",
        "Scannez le QR code avec votre téléphone (ou allez sur panel.apazplayer.com/portal).",
        "Ajoutez la playlist M3U ou Xtream puis rafraîchissez l'application.",
      ],
      linkUrl: "https://panel.apazplayer.com/portal",
      linkLabel: "panel.apazplayer.com/portal",
      message: [
        "🔗 Ajouter votre playlist facilement (sans télécommande) :",
        "1. Ouvrez ApazPlayer sur votre écran.",
        "2. Scannez le QR code affiché OU rendez-vous sur https://panel.apazplayer.com/portal",
        "3. Connectez-vous avec votre adresse MAC + clé appareil.",
        "4. Ajoutez votre playlist puis redémarrez l'application ✅",
      ].join("\n"),
    },
    {
      id: "welcome",
      tag: "BIENVENUE · ESSAI 14 JOURS",
      title: "Message d'accueil avant activation",
      summary: "Parfait pour lancer un nouveau client avec les 14 jours d'essai offerts.",
      steps: [
        "Explique l'essai gratuit de 14 jours sans carte bancaire.",
        "Donne immédiatement le code Downloader et les liens officiels.",
        "Demande la MAC pour finaliser dès que le client a testé.",
      ],
      message: [
        "👋 Bienvenue sur ApazPlayer !",
        "Vous bénéficiez automatiquement de 14 jours d'essai gratuit (sans carte bancaire).",
        "",
        `📺 Android TV / Firestick : app Downloader → code ${DOWNLOADER_CODE}`,
        `💻 Windows : ${DOWNLOAD_URLS.windows}`,
        `🎮 PS5 / autres écrans : https://apazplayer.com`,
        "",
        "Dès que l'application est ouverte, envoyez-moi votre adresse MAC pour que je vous active 👍",
      ].join("\n"),
    },
  ],
  en: [
    {
      id: "android",
      tag: "ANDROID TV · FIRESTICK",
      title: `Install with Downloader (${DOWNLOADER_CODE})`,
      summary: "Easiest method for Firestick, Google TV, Nvidia Shield, and Android boxes.",
      steps: [
        "Install the orange 'Downloader' app from your TV app store.",
        `Enter code ${DOWNLOADER_CODE} (or ${DOWNLOADER_AFTV_URL}).`,
        "Install the ApazPlayer APK and open it once.",
        "Send me the MAC address shown on screen.",
      ],
      linkUrl: APK_SHORT_URL,
      linkLabel: "apazplayer.com/apk",
      message: [
        "📺 Install ApazPlayer on Android TV / Firestick:",
        "1. Install the orange 'Downloader' app.",
        `2. Enter code ${DOWNLOADER_CODE} (or ${DOWNLOADER_AFTV_URL}).`,
        "3. Install and open ApazPlayer.",
        "4. Send me the MAC address displayed on your screen so I can activate your license 👍",
      ].join("\n"),
    },
    {
      id: "ps5",
      tag: "PLAYSTATION 5",
      title: "PS5 Homebrew Guide (PPSA88127)",
      summary: "Compatible PS5 consoles (FW 4.xx – 13.60 via etaHEN / itemzflow).",
      steps: [
        "Open apazplayer.com/ps5 to grab the official package.",
        "Install the package using your usual PS5 homebrew manager.",
        "Launch ApazPlayer and note your MAC address & device key.",
      ],
      linkUrl: "https://apazplayer.com/ps5",
      linkLabel: "apazplayer.com/ps5",
      message: [
        "🎮 Install ApazPlayer on PlayStation 5 (Homebrew):",
        "• Guide & download: https://apazplayer.com/ps5",
        `• Direct package: ${DOWNLOAD_URLS.ps5}`,
        "Once opened, send me your on-screen MAC address 👍",
      ].join("\n"),
    },
    {
      id: "windows",
      tag: "WINDOWS 10 / 11",
      title: "Install on Windows PC",
      summary: "Official 64-bit installer with simple updates.",
      steps: [
        "Download the official Setup (.exe) installer.",
        "Run setup and open ApazPlayer.",
        "Send the MAC address shown in the app.",
      ],
      linkUrl: DOWNLOAD_URLS.windows,
      linkLabel: "Windows Setup (.exe)",
      message: [
        "💻 Install ApazPlayer on Windows 10/11:",
        `• Direct installer (.exe): ${DOWNLOAD_URLS.windows}`,
        `• Portable version: ${DOWNLOAD_URLS.windowsPortable}`,
        "Open the app and send me your MAC address for activation 👍",
      ].join("\n"),
    },
    {
      id: "mac",
      tag: "MACOS · LINUX",
      title: "Install on Mac (M1–M4) & Linux",
      summary: "Official packages for Apple Silicon and Linux desktops.",
      steps: [
        "Download the right package (macOS .dmg or Linux build).",
        "Launch ApazPlayer once.",
        "Share your MAC address to activate or add your playlist.",
      ],
      linkUrl: DOWNLOAD_URLS.mac,
      linkLabel: "macOS (.dmg)",
      message: [
        "🍎 Install ApazPlayer on Mac / Linux:",
        `• macOS (Apple Silicon M1–M4): ${DOWNLOAD_URLS.mac}`,
        `• Linux: ${DOWNLOAD_URLS.linux}`,
        "Once opened, send me your MAC address 👍",
      ].join("\n"),
    },
    {
      id: "portal",
      tag: "PLAYLIST & QR CODE",
      title: "Set up playlist in 20 seconds",
      summary: "No need to type long URLs with a TV remote.",
      steps: [
        "Open ApazPlayer on the TV to view the QR code, MAC & device key.",
        "Scan the QR code with a phone (or visit panel.apazplayer.com/portal).",
        "Add the M3U or Xtream playlist and refresh the app.",
      ],
      linkUrl: "https://panel.apazplayer.com/portal",
      linkLabel: "panel.apazplayer.com/portal",
      message: [
        "🔗 Add your playlist easily (no TV typing):",
        "1. Open ApazPlayer on your screen.",
        "2. Scan the QR code OR visit https://panel.apazplayer.com/portal",
        "3. Sign in with your MAC address + Device Key.",
        "4. Add your playlist and restart the app ✅",
      ].join("\n"),
    },
    {
      id: "welcome",
      tag: "WELCOME · 14-DAY TRIAL",
      title: "Pre-activation welcome message",
      summary: "Great for onboarding new prospects with the free 14-day trial.",
      steps: [
        "Highlights the 14-day free trial with no credit card.",
        "Shares the Downloader code and official links upfront.",
        "Asks for the MAC address once they're ready.",
      ],
      message: [
        "👋 Welcome to ApazPlayer!",
        "You automatically get a 14-day free trial (no credit card required).",
        "",
        `📺 Android TV / Firestick: Downloader app → code ${DOWNLOADER_CODE}`,
        `💻 Windows: ${DOWNLOAD_URLS.windows}`,
        "🎮 PS5 / other devices: https://apazplayer.com",
        "",
        "Once you open the app, send me your MAC address and I'll activate you 👍",
      ].join("\n"),
    },
  ],
  es: [
    {
      id: "android",
      tag: "ANDROID TV · FIRESTICK",
      title: `Instalar con Downloader (${DOWNLOADER_CODE})`,
      summary: "La forma más rápida para Firestick, Google TV, Shield y TV Box.",
      steps: [
        "Instala la app naranja 'Downloader' en tu TV o Firestick.",
        `Introduce el código ${DOWNLOADER_CODE} (o ${DOWNLOADER_AFTV_URL}).`,
        "Instala ApazPlayer y ábrelo una vez.",
        "Envíame la dirección MAC que aparece en pantalla.",
      ],
      linkUrl: APK_SHORT_URL,
      linkLabel: "apazplayer.com/apk",
      message: [
        "📺 Instalar ApazPlayer en Android TV / Firestick:",
        "1. Instala la app naranja 'Downloader'.",
        `2. Introduce el código ${DOWNLOADER_CODE} (o ${DOWNLOADER_AFTV_URL}).`,
        "3. Instala y abre ApazPlayer.",
        "4. Envíame la dirección MAC en pantalla para activarte 👍",
      ].join("\n"),
    },
    {
      id: "ps5",
      tag: "PLAYSTATION 5",
      title: "Guía PS5 Homebrew (PPSA88127)",
      summary: "PS5 compatible (FW 4.xx – 13.60 con etaHEN / itemzflow).",
      steps: [
        "Visita apazplayer.com/ps5 para descargar el paquete oficial.",
        "Instálalo con tu gestor habitual de PS5.",
        "Abre ApazPlayer y envía tu dirección MAC.",
      ],
      linkUrl: "https://apazplayer.com/ps5",
      linkLabel: "apazplayer.com/ps5",
      message: [
        "🎮 Instalar ApazPlayer en PlayStation 5 (Homebrew):",
        "• Guía y descarga: https://apazplayer.com/ps5",
        `• Descarga directa: ${DOWNLOAD_URLS.ps5}`,
        "Cuando se abra, envíame tu dirección MAC 👍",
      ].join("\n"),
    },
    {
      id: "windows",
      tag: "WINDOWS 10 / 11",
      title: "Instalar en PC Windows",
      summary: "Instalador oficial de 64 bits.",
      steps: [
        "Descarga el instalador Setup (.exe).",
        "Instala y abre ApazPlayer.",
        "Envíame la dirección MAC mostrada.",
      ],
      linkUrl: DOWNLOAD_URLS.windows,
      linkLabel: "Setup Windows (.exe)",
      message: [
        "💻 Instalar ApazPlayer en Windows 10/11:",
        `• Instalador (.exe): ${DOWNLOAD_URLS.windows}`,
        `• Versión portátil: ${DOWNLOAD_URLS.windowsPortable}`,
        "Abre la app y envíame tu MAC para activarte 👍",
      ].join("\n"),
    },
    {
      id: "mac",
      tag: "MACOS · LINUX",
      title: "Instalar en Mac (M1–M4) & Linux",
      summary: "Paquetes oficiales para Apple Silicon y Linux.",
      steps: [
        "Descarga el instalador de macOS (.dmg) o Linux.",
        "Abre ApazPlayer una primera vez.",
        "Comparte tu MAC para activar o cargar tu lista.",
      ],
      linkUrl: DOWNLOAD_URLS.mac,
      linkLabel: "macOS (.dmg)",
      message: [
        "🍎 Instalar ApazPlayer en Mac / Linux:",
        `• macOS (M1–M4): ${DOWNLOAD_URLS.mac}`,
        `• Linux: ${DOWNLOAD_URLS.linux}`,
        "Al abrirlo, envíame tu MAC 👍",
      ].join("\n"),
    },
    {
      id: "portal",
      tag: "PLAYLIST & CÓDIGO QR",
      title: "Configurar playlist en 20 segundos",
      summary: "Sin escribir URLs largas con el mando de la TV.",
      steps: [
        "Abre ApazPlayer en la TV para ver el código QR, MAC y clave.",
        "Escanea el QR con el móvil (o entra en panel.apazplayer.com/portal).",
        "Añade tu playlist M3U o Xtream y reinicia la app.",
      ],
      linkUrl: "https://panel.apazplayer.com/portal",
      linkLabel: "panel.apazplayer.com/portal",
      message: [
        "🔗 Añade tu playlist fácilmente (sin escribir en la TV):",
        "1. Abre ApazPlayer en tu pantalla.",
        "2. Escanea el código QR o entra en https://panel.apazplayer.com/portal",
        "3. Inicia sesión con tu MAC + clave.",
        "4. Añade tu playlist y reinicia la app ✅",
      ].join("\n"),
    },
    {
      id: "welcome",
      tag: "BIENVENIDA · 14 DÍAS GRATIS",
      title: "Mensaje de bienvenida",
      summary: "Ideal para invitar a nuevos clientes a probar la app.",
      steps: [
        "Presenta la prueba gratis de 14 días sin tarjeta.",
        "Incluye código Downloader y enlaces oficiales.",
        "Pide la dirección MAC para activar.",
      ],
      message: [
        "👋 ¡Bienvenido a ApazPlayer!",
        "Tienes 14 días de prueba gratis automáticamente (sin tarjeta).",
        "",
        `📺 Android TV / Firestick: app Downloader → código ${DOWNLOADER_CODE}`,
        `💻 Windows: ${DOWNLOAD_URLS.windows}`,
        "🎮 PS5 / otros dispositivos: https://apazplayer.com",
        "",
        "Cuando abras la app, envíame tu dirección MAC para activarte 👍",
      ].join("\n"),
    },
  ],
  pt: [
    {
      id: "android",
      tag: "ANDROID TV · FIRESTICK",
      title: `Instalar com Downloader (${DOWNLOADER_CODE})`,
      summary: "Mais rápido para Firestick, Google TV, Shield e TV Box.",
      steps: [
        "Instale o app laranja 'Downloader' na sua TV.",
        `Digite o código ${DOWNLOADER_CODE} (ou ${DOWNLOADER_AFTV_URL}).`,
        "Instale e abra o ApazPlayer uma vez.",
        "Envie o endereço MAC exibido na tela.",
      ],
      linkUrl: APK_SHORT_URL,
      linkLabel: "apazplayer.com/apk",
      message: [
        "📺 Instalar ApazPlayer no Android TV / Firestick:",
        "1. Instale o app laranja 'Downloader'.",
        `2. Digite o código ${DOWNLOADER_CODE} (ou ${DOWNLOADER_AFTV_URL}).`,
        "3. Instale e abra o ApazPlayer.",
        "4. Envie o endereço MAC da tela para eu ativar seu acesso 👍",
      ].join("\n"),
    },
    {
      id: "ps5",
      tag: "PLAYSTATION 5",
      title: "Guia PS5 Homebrew (PPSA88127)",
      summary: "PS5 compatível (FW 4.xx – 13.60 via etaHEN / itemzflow).",
      steps: [
        "Acesse apazplayer.com/ps5 para baixar o pacote oficial.",
        "Instale pelo seu gerenciador PS5 habitual.",
        "Abra o ApazPlayer e envie seu endereço MAC.",
      ],
      linkUrl: "https://apazplayer.com/ps5",
      linkLabel: "apazplayer.com/ps5",
      message: [
        "🎮 Instalar ApazPlayer no PlayStation 5 (Homebrew):",
        "• Guia e download: https://apazplayer.com/ps5",
        `• Download direto: ${DOWNLOAD_URLS.ps5}`,
        "Depois de abrir, envie seu endereço MAC 👍",
      ].join("\n"),
    },
    {
      id: "windows",
      tag: "WINDOWS 10 / 11",
      title: "Instalar no PC Windows",
      summary: "Instalador oficial 64-bit.",
      steps: [
        "Baixe o instalador Setup (.exe).",
        "Instale e abra o ApazPlayer.",
        "Envie o endereço MAC exibido.",
      ],
      linkUrl: DOWNLOAD_URLS.windows,
      linkLabel: "Setup Windows (.exe)",
      message: [
        "💻 Instalar ApazPlayer no Windows 10/11:",
        `• Instalador (.exe): ${DOWNLOAD_URLS.windows}`,
        `• Versão portátil: ${DOWNLOAD_URLS.windowsPortable}`,
        "Abra o app e envie seu MAC para ativação 👍",
      ].join("\n"),
    },
    {
      id: "mac",
      tag: "MACOS · LINUX",
      title: "Instalar no Mac (M1–M4) & Linux",
      summary: "Pacotes oficiais para Apple Silicon e Linux.",
      steps: [
        "Baixe o pacote para macOS (.dmg) ou Linux.",
        "Abra o ApazPlayer pela primeira vez.",
        "Envie seu MAC para ativar ou configurar a playlist.",
      ],
      linkUrl: DOWNLOAD_URLS.mac,
      linkLabel: "macOS (.dmg)",
      message: [
        "🍎 Instalar ApazPlayer no Mac / Linux:",
        `• macOS (M1–M4): ${DOWNLOAD_URLS.mac}`,
        `• Linux: ${DOWNLOAD_URLS.linux}`,
        "Ao abrir, envie seu MAC 👍",
      ].join("\n"),
    },
    {
      id: "portal",
      tag: "PLAYLIST & QR CODE",
      title: "Configurar playlist em 20 segundos",
      summary: "Sem digitar URLs longas no controle remoto da TV.",
      steps: [
        "Abra o ApazPlayer na TV para ver o QR code, MAC e chave.",
        "Escaneie o QR com o celular (ou acesse panel.apazplayer.com/portal).",
        "Adicione a playlist M3U ou Xtream e reinicie o app.",
      ],
      linkUrl: "https://panel.apazplayer.com/portal",
      linkLabel: "panel.apazplayer.com/portal",
      message: [
        "🔗 Adicione sua playlist facilmente:",
        "1. Abra o ApazPlayer na tela.",
        "2. Escaneie o QR code OU acesse https://panel.apazplayer.com/portal",
        "3. Entre com seu MAC + chave do dispositivo.",
        "4. Adicione a playlist e reinicie o app ✅",
      ].join("\n"),
    },
    {
      id: "welcome",
      tag: "BOAS-VINDAS · 14 DIAS GRÁTIS",
      title: "Mensagem de boas-vindas",
      summary: "Perfeito para apresentar o teste grátis de 14 dias.",
      steps: [
        "Destaca o teste de 14 dias sem cartão.",
        "Entrega o código Downloader e os links oficiais.",
        "Pede o MAC para ativar depois.",
      ],
      message: [
        "👋 Bem-vindo ao ApazPlayer!",
        "Você ganha automaticamente 14 dias de teste grátis (sem cartão).",
        "",
        `📺 Android TV / Firestick: app Downloader → código ${DOWNLOADER_CODE}`,
        `💻 Windows: ${DOWNLOAD_URLS.windows}`,
        "🎮 PS5 / outros dispositivos: https://apazplayer.com",
        "",
        "Assim que abrir o app, me envie o endereço MAC para ativar 👍",
      ].join("\n"),
    },
  ],
  ar: [
    {
      id: "android",
      tag: "ANDROID TV · FIRESTICK",
      title: `التثبيت عبر Downloader (${DOWNLOADER_CODE})`,
      summary: "أسهل طريقة لأجهزة Firestick و Google TV و Android TV.",
      steps: [
        "ثبّت تطبيق Downloader البرتقالي من متجر التلفاز.",
        `أدخل الرمز ${DOWNLOADER_CODE} (أو الرابط ${DOWNLOADER_AFTV_URL}).`,
        "ثبّت التطبيق وافتحه مرة واحدة.",
        "أرسل لي عنوان MAC الظاهر على الشاشة.",
      ],
      linkUrl: APK_SHORT_URL,
      linkLabel: "apazplayer.com/apk",
      message: [
        "📺 تثبيت ApazPlayer على Android TV / Firestick:",
        "1. ثبّت تطبيق Downloader البرتقالي.",
        `2. أدخل الرمز ${DOWNLOADER_CODE} (أو ${DOWNLOADER_AFTV_URL}).`,
        "3. ثبّت ApazPlayer وافتحه.",
        "4. أرسل لي عنوان MAC الظاهر على الشاشة لتفعيل اشتراكك 👍",
      ].join("\n"),
    },
    {
      id: "ps5",
      tag: "PLAYSTATION 5",
      title: "دليل PS5 Homebrew (PPSA88127)",
      summary: "لأجهزة PS5 المتوافقة (FW 4.xx – 13.60).",
      steps: [
        "افتح apazplayer.com/ps5 لتحميل الحزمة الرسمية.",
        "ثبّت الحزمة عبر أدوات PS5 المعتادة.",
        "افتح ApazPlayer وأرسل عنوان MAC.",
      ],
      linkUrl: "https://apazplayer.com/ps5",
      linkLabel: "apazplayer.com/ps5",
      message: [
        "🎮 تثبيت ApazPlayer على PlayStation 5:",
        "• الدليل والتحميل: https://apazplayer.com/ps5",
        `• رابط مباشر: ${DOWNLOAD_URLS.ps5}`,
        "بعد الفتح أرسل لي عنوان MAC 👍",
      ].join("\n"),
    },
    {
      id: "windows",
      tag: "WINDOWS 10 / 11",
      title: "التثبيت على Windows",
      summary: "مثبّت رسمي 64-bit مع تحديثات سهلة.",
      steps: [
        "حمّل مثبّت Setup (.exe).",
        "ثبّت التطبيق وافتحه.",
        "أرسل لي عنوان MAC الظاهر.",
      ],
      linkUrl: DOWNLOAD_URLS.windows,
      linkLabel: "Setup Windows (.exe)",
      message: [
        "💻 تثبيت ApazPlayer على Windows 10/11:",
        `• المثبّت المباشر (.exe): ${DOWNLOAD_URLS.windows}`,
        `• النسخة المحمولة: ${DOWNLOAD_URLS.windowsPortable}`,
        "افتح التطبيق وأرسل لي عنوان MAC للتفعيل 👍",
      ].join("\n"),
    },
    {
      id: "mac",
      tag: "MACOS · LINUX",
      title: "التثبيت على Mac و Linux",
      summary: "حزم رسمية لأجهزة Apple Silicon و Linux.",
      steps: [
        "حمّل نسخة macOS (.dmg) أو Linux.",
        "افتح التطبيق مرة واحدة.",
        "أرسل عنوان MAC للتفعيل أو إضافة القائمة.",
      ],
      linkUrl: DOWNLOAD_URLS.mac,
      linkLabel: "macOS (.dmg)",
      message: [
        "🍎 تثبيت ApazPlayer على Mac / Linux:",
        `• macOS (M1–M4): ${DOWNLOAD_URLS.mac}`,
        `• Linux: ${DOWNLOAD_URLS.linux}`,
        "بعد الفتح أرسل لي عنوان MAC 👍",
      ].join("\n"),
    },
    {
      id: "portal",
      tag: "القائمة ورمز QR",
      title: "إعداد القائمة خلال 20 ثانية",
      summary: "بدون كتابة روابط طويلة عبر ريموت التلفاز.",
      steps: [
        "افتح ApazPlayer على التلفاز لإظهار QR و MAC والمفتاح.",
        "امسح الرمز بهاتفك أو ادخل إلى panel.apazplayer.com/portal.",
        "أضف قائمة M3U أو Xtream وأعد فتح التطبيق.",
      ],
      linkUrl: "https://panel.apazplayer.com/portal",
      linkLabel: "panel.apazplayer.com/portal",
      message: [
        "🔗 أضف قائمتك بسهولة (بدون كتابة على التلفاز):",
        "1. افتح ApazPlayer على شاشتك.",
        "2. امسح رمز QR أو ادخل إلى https://panel.apazplayer.com/portal",
        "3. سجّل الدخول باستخدام MAC + مفتاح الجهاز.",
        "4. أضف قائمتك ثم أعد تشغيل التطبيق ✅",
      ].join("\n"),
    },
    {
      id: "welcome",
      tag: "ترحيب · تجربة 14 يوماً",
      title: "رسالة ترحيب قبل التفعيل",
      summary: "مثالية لدعوة العملاء الجدد لتجربة التطبيق مجاناً.",
      steps: [
        "توضح التجربة المجانية 14 يوماً بدون بطاقة.",
        "تتضمن رمز Downloader والروابط الرسمية.",
        "تطلب عنوان MAC عند الجاهزية.",
      ],
      message: [
        "👋 أهلاً بك في ApazPlayer!",
        "تحصل تلقائياً على تجربة مجانية لمدة 14 يوماً (بدون بطاقة).",
        "",
        `📺 Android TV / Firestick: تطبيق Downloader ← الرمز ${DOWNLOADER_CODE}`,
        `💻 Windows: ${DOWNLOAD_URLS.windows}`,
        "🎮 PS5 / أجهزة أخرى: https://apazplayer.com",
        "",
        "عند فتح التطبيق، أرسل لي عنوان MAC وسأقوم بالتفعيل 👍",
      ].join("\n"),
    },
  ],
};

export const RESELLER_TROUBLESHOOTING: Record<ResellerLang, TroubleshootingItem[]> = {
  fr: [
    {
      q: "« Appareil introuvable » lors de l'activation",
      a: "Demandez au client d'ouvrir ApazPlayer une première fois (connecté à Internet) pour que l'adresse MAC soit enregistrée sur le serveur.",
    },
    {
      q: "L'écran affiche encore la période d'essai après activation",
      a: "Fermez complètement l'application puis rouvrez-la : la licence est synchronisée dès le redémarrage.",
    },
    {
      q: "La playlist ne se charge pas / erreur serveur",
      a: "Vérifiez l'URL (http/https), l'utilisateur et le mot de passe. Si votre fournisseur a changé de domaine, utilisez « Remplacement DNS en masse ».",
    },
    {
      q: "Le code Downloader 8012916 ne passe pas",
      a: "Faites saisir le lien complet aftv.news/8012916 ou apazplayer.com/apk directement dans la barre de l'app Downloader.",
    },
  ],
  en: [
    {
      q: "'Device not found' during activation",
      a: "Ask the customer to open ApazPlayer once with an internet connection so the MAC address registers on the server.",
    },
    {
      q: "App still shows the trial screen after activation",
      a: "Force-close and reopen ApazPlayer — the license syncs immediately on restart.",
    },
    {
      q: "Playlist won't load / server error",
      a: "Double-check the URL (http/https), username, and password. If your provider changed domain, use 'Bulk DNS replacement'.",
    },
    {
      q: "Downloader code 8012916 doesn't resolve",
      a: "Have the customer enter the full URL aftv.news/8012916 or apazplayer.com/apk directly inside Downloader.",
    },
  ],
  es: [
    {
      q: "«Dispositivo no encontrado» al activar",
      a: "Pide al cliente abrir ApazPlayer una vez con conexión a internet para registrar su MAC.",
    },
    {
      q: "Sigue apareciendo el periodo de prueba",
      a: "Cierra por completo la app y vuélvela a abrir: la licencia se sincroniza al reiniciar.",
    },
    {
      q: "La playlist no carga / error de servidor",
      a: "Revisa URL (http/https), usuario y contraseña. Si cambió el dominio, usa «Reemplazo DNS masivo».",
    },
    {
      q: "El código Downloader 8012916 no funciona",
      a: "Usa el enlace completo aftv.news/8012916 o apazplayer.com/apk en la barra de Downloader.",
    },
  ],
  pt: [
    {
      q: "«Dispositivo não encontrado» ao ativar",
      a: "Peça ao cliente para abrir o ApazPlayer uma vez com internet para registrar o endereço MAC.",
    },
    {
      q: "O app ainda mostra o teste após ativar",
      a: "Feche completamente o app e abra novamente — a licença sincroniza ao reiniciar.",
    },
    {
      q: "Playlist não carrega / erro de servidor",
      a: "Verifique URL (http/https), usuário e senha. Se o domínio mudou, use «Substituição de DNS em massa».",
    },
    {
      q: "O código Downloader 8012916 não funciona",
      a: "Digite o link completo aftv.news/8012916 ou apazplayer.com/apk diretamente no Downloader.",
    },
  ],
  ar: [
    {
      q: "«الجهاز غير موجود» أثناء التفعيل",
      a: "اطلب من العميل فتح ApazPlayer مرة واحدة مع اتصال بالإنترنت لتسجيل عنوان MAC.",
    },
    {
      q: "التطبيق ما زال يعرض الفترة التجريبية بعد التفعيل",
      a: "أغلق التطبيق بالكامل ثم أعد فتحه ليتم تحديث الترخيص فوراً.",
    },
    {
      q: "القائمة لا تعمل أو يوجد خطأ في الخادم",
      a: "تحقق من الرابط واسم المستخدم وكلمة المرور. إذا تغيّر النطاق استخدم «تغيير DNS جماعي».",
    },
    {
      q: "رمز Downloader 8012916 لا يعمل",
      a: "اجعل العميل يكتب الرابط الكامل aftv.news/8012916 أو apazplayer.com/apk مباشرة.",
    },
  ],
};

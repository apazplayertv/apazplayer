"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  Lock,
  Mail,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Ticket,
  Trash2,
  Tv,
  Users,
  X,
} from "lucide-react";
import { BrandHeader } from "@/components/BrandHeader";
import { usePanelI18n } from "@/components/PanelI18nProvider";
import type { PanelLang } from "@/lib/i18n";
import { PayPalMeModal, type PayPalMeSession } from "@/components/PayPalMeModal";
import { getLicenseImagePath } from "@/lib/portal-packs";
import { normalizePlaylistUrl } from "@/lib/playlist-url";
import {
  formatDateFr,
  formatMacInput,
  formatPrice,
  StatusBadge,
} from "@/components/StatusBadge";

const PORTAL_CHECKOUT_COPY: Record<
  PanelLang,
  {
    sectionTitle: string;
    methodsLabel: string;
    methodsList: string;
    emailHint: string;
    emailPh: string;
    activeBadge: string;
    oneTime: string;
    already1y: string;
    stripeBusy: string;
    stripePay: string;
    paypalBusy: string;
    paypalPay: string;
    instantNote: string;
    voucherTitle: string;
    voucherDesc: string;
    voucherBusy: string;
    voucherBtn: string;
  }
> = {
  fr: {
    sectionTitle: "Activer votre licence (optionnel pendant l'essai)",
    methodsLabel: "Moyens de paiement acceptés :",
    methodsList: "Carte bancaire · Apple Pay · Link · PayPal",
    emailHint: "Paiement unique sécurisé via Stripe (sans abonnement). E-mail optionnel pour recevoir votre reçu :",
    emailPh: "votre@email.com (optionnel)",
    activeBadge: "Active",
    oneTime: "paiement unique",
    already1y: "Licence 1 An déjà active",
    stripeBusy: "Redirection Stripe…",
    stripePay: "Payer (Carte · PayPal · Apple Pay)",
    paypalBusy: "Redirection PayPal…",
    paypalPay: "Payer avec PayPal",
    instantNote: "Activation instantanée · Lecteur logiciel uniquement",
    voucherTitle: "Code d'activation",
    voucherDesc: "Vous disposez d'un code prépayé (Voucher) remis par un revendeur ou partenaire ?",
    voucherBusy: "Validation…",
    voucherBtn: "Activer mon code",
  },
  en: {
    sectionTitle: "Activate your license (optional during trial)",
    methodsLabel: "Accepted payment methods:",
    methodsList: "Card · Apple Pay · Google Pay · Link · PayPal",
    emailHint: "Secure one-time payment via Stripe (no subscription). Optional email for your receipt:",
    emailPh: "you@email.com (optional)",
    activeBadge: "Active",
    oneTime: "one-time payment",
    already1y: "1-Year license already active",
    stripeBusy: "Redirecting to Stripe…",
    stripePay: "Pay (Card · PayPal · Apple Pay)",
    paypalBusy: "Redirecting to PayPal…",
    paypalPay: "Pay with PayPal",
    instantNote: "Instant activation · Software media player only",
    voucherTitle: "Activation code",
    voucherDesc: "Do you have a prepaid voucher code from a reseller or partner?",
    voucherBusy: "Validating…",
    voucherBtn: "Activate my code",
  },
  es: {
    sectionTitle: "Activar tu licencia (opcional durante la prueba)",
    methodsLabel: "Métodos de pago aceptados:",
    methodsList: "Tarjeta · Apple Pay · Google Pay · Link · PayPal",
    emailHint: "Pago único seguro vía Stripe (sin suscripción). Correo opcional para recibir tu recibo:",
    emailPh: "tu@email.com (opcional)",
    activeBadge: "Activa",
    oneTime: "pago único",
    already1y: "Licencia de 1 año ya activa",
    stripeBusy: "Redirigiendo a Stripe…",
    stripePay: "Pagar (Tarjeta · PayPal · Apple Pay)",
    paypalBusy: "Redirigiendo a PayPal…",
    paypalPay: "Pagar con PayPal",
    instantNote: "Activación instantánea · Solo reproductor de software",
    voucherTitle: "Código de activación",
    voucherDesc: "¿Tienes un código prepago (Voucher) de un revendedor o socio?",
    voucherBusy: "Validando…",
    voucherBtn: "Activar mi código",
  },
  pt: {
    sectionTitle: "Ativar sua licença (opcional durante o teste)",
    methodsLabel: "Métodos de pagamento aceitos:",
    methodsList: "Cartão · Apple Pay · Google Pay · Link · PayPal",
    emailHint: "Pagamento único seguro via Stripe (sem assinatura). E-mail opcional para seu recibo:",
    emailPh: "voce@email.com (opcional)",
    activeBadge: "Ativa",
    oneTime: "pagamento único",
    already1y: "Licença de 1 ano já ativa",
    stripeBusy: "Redirecionando para Stripe…",
    stripePay: "Pagar (Cartão · PayPal · Apple Pay)",
    paypalBusy: "Redirecionando para PayPal…",
    paypalPay: "Pagar com PayPal",
    instantNote: "Ativação instantânea · Apenas player de software",
    voucherTitle: "Código de ativação",
    voucherDesc: "Você tem um código pré-pago (Voucher) de um revendedor ou parceiro?",
    voucherBusy: "Validando…",
    voucherBtn: "Ativar meu código",
  },
  ar: {
    sectionTitle: "تفعيل الترخيص (اختياري خلال التجربة)",
    methodsLabel: "طرق الدفع المقبولة:",
    methodsList: "بطاقة بنكية · Apple Pay · Google Pay · Link · PayPal",
    emailHint: "دفع آمن لمرة واحدة عبر Stripe (بدون اشتراك). بريد إلكتروني اختياري لإرسال الإيصال:",
    emailPh: "you@email.com (اختياري)",
    activeBadge: "مفعّل",
    oneTime: "دفعة واحدة",
    already1y: "ترخيص السنة مفعّل بالفعل",
    stripeBusy: "جاري التحويل إلى Stripe…",
    stripePay: "ادفع (بطاقة · PayPal · Apple Pay)",
    paypalBusy: "جاري التحويل إلى PayPal…",
    paypalPay: "الدفع عبر PayPal",
    instantNote: "تفعيل فوري · مشغل وسائط برمجي فقط",
    voucherTitle: "رمز التفعيل",
    voucherDesc: "هل لديك رمز مسبق الدفع (Voucher) من موزع أو شريك؟",
    voucherBusy: "جاري التحقق…",
    voucherBtn: "تفعيل الرمز",
  },
  ja: {
    sectionTitle: "ライセンスを有効化（試用期間中は任意）",
    methodsLabel: "ご利用可能なお支払い方法：",
    methodsList: "カード · Apple Pay · Google Pay · Link · PayPal",
    emailHint: "Stripeによる安全な買い切り決済（サブスクなし）。領収書送付用メール（任意）：",
    emailPh: "you@email.com（任意）",
    activeBadge: "有効",
    oneTime: "1回払い",
    already1y: "1年ライセンスは既に有効です",
    stripeBusy: "Stripeへ移動中…",
    stripePay: "支払う（カード · PayPal · Apple Pay）",
    paypalBusy: "PayPalへ移動中…",
    paypalPay: "PayPalで支払う",
    instantNote: "即時有効化 · ソフトウェアプレイヤー専用",
    voucherTitle: "アクティベーションコード",
    voucherDesc: "販売店やパートナーから受け取ったプリペイドコード（バウチャー）をお持ちですか？",
    voucherBusy: "確認中…",
    voucherBtn: "コードを有効化",
  },
  zh: {
    sectionTitle: "激活您的许可证（试用期内可选）",
    methodsLabel: "支持的支付方式：",
    methodsList: "银行卡 · Apple Pay · Google Pay · Link · PayPal",
    emailHint: "通过 Stripe 安全一次性付款（无订阅）。可选填写邮箱以接收收据：",
    emailPh: "you@email.com（选填）",
    activeBadge: "已激活",
    oneTime: "一次性付款",
    already1y: "1年期许可证已激活",
    stripeBusy: "正在跳转至 Stripe…",
    stripePay: "支付（银行卡 · PayPal · Apple Pay）",
    paypalBusy: "正在跳转至 PayPal…",
    paypalPay: "使用 PayPal 支付",
    instantNote: "即时激活 · 仅提供软件播放器",
    voucherTitle: "激活码",
    voucherDesc: "您是否拥有经销商或合作伙伴提供的预付激活码（Voucher）？",
    voucherBusy: "验证中…",
    voucherBtn: "激活我的代码",
  },
  ru: {
    sectionTitle: "Активация лицензии (необязательно во время триала)",
    methodsLabel: "Доступные способы оплаты:",
    methodsList: "Карта · Apple Pay · Google Pay · Link · PayPal",
    emailHint: "Безопасный разовый платёж через Stripe (без подписки). E-mail для чека (необязательно):",
    emailPh: "you@email.com (необязательно)",
    activeBadge: "Активна",
    oneTime: "разовый платёж",
    already1y: "Лицензия на 1 год уже активна",
    stripeBusy: "Переход к Stripe…",
    stripePay: "Оплатить (Карта · PayPal · Apple Pay)",
    paypalBusy: "Переход к PayPal…",
    paypalPay: "Оплатить через PayPal",
    instantNote: "Мгновенная активация · Только программный плеер",
    voucherTitle: "Код активации",
    voucherDesc: "У вас есть предоплаченный код (Voucher) от реселлера или партнёра?",
    voucherBusy: "Проверка…",
    voucherBtn: "Активировать код",
  },
  de: {
    sectionTitle: "Lizenz aktivieren (während der Testphase optional)",
    methodsLabel: "Akzeptierte Zahlungsmethoden:",
    methodsList: "Karte · Apple Pay · Google Pay · Link · PayPal",
    emailHint: "Sichere Einmalzahlung über Stripe (kein Abo). Optionale E-Mail für deinen Beleg:",
    emailPh: "du@email.com (optional)",
    activeBadge: "Aktiv",
    oneTime: "Einmalzahlung",
    already1y: "1-Jahres-Lizenz bereits aktiv",
    stripeBusy: "Weiterleitung zu Stripe…",
    stripePay: "Bezahlen (Karte · PayPal · Apple Pay)",
    paypalBusy: "Weiterleitung zu PayPal…",
    paypalPay: "Mit PayPal bezahlen",
    instantNote: "Sofortige Aktivierung · Nur Software-Player",
    voucherTitle: "Aktivierungscode",
    voucherDesc: "Hast du einen Prepaid-Code (Voucher) von einem Händler oder Partner?",
    voucherBusy: "Wird geprüft…",
    voucherBtn: "Code aktivieren",
  },
  it: {
    sectionTitle: "Attiva la tua licenza (opzionale durante la prova)",
    methodsLabel: "Metodi di pagamento accettati:",
    methodsList: "Carta · Apple Pay · Google Pay · Link · PayPal",
    emailHint: "Pagamento unico sicuro tramite Stripe (senza abbonamento). Email opzionale per la ricevuta:",
    emailPh: "tu@email.com (opzionale)",
    activeBadge: "Attiva",
    oneTime: "pagamento unico",
    already1y: "Licenza 1 Anno già attiva",
    stripeBusy: "Reindirizzamento a Stripe…",
    stripePay: "Paga (Carta · PayPal · Apple Pay)",
    paypalBusy: "Reindirizzamento a PayPal…",
    paypalPay: "Paga con PayPal",
    instantNote: "Attivazione istantanea · Solo lettore software",
    voucherTitle: "Codice di attivazione",
    voucherDesc: "Hai un codice prepagato (Voucher) fornito da un rivenditore o partner?",
    voucherBusy: "Convalida…",
    voucherBtn: "Attiva il mio codice",
  },
  nl: {
    sectionTitle: "Activeer je licentie (optioneel tijdens proefperiode)",
    methodsLabel: "Geaccepteerde betaalmethoden:",
    methodsList: "Kaart · Apple Pay · Google Pay · Link · PayPal",
    emailHint: "Veilige eenmalige betaling via Stripe (geen abonnement). Optionele e-mail voor je bon:",
    emailPh: "jij@email.com (optioneel)",
    activeBadge: "Actief",
    oneTime: "eenmalige betaling",
    already1y: "1-jaars licentie al actief",
    stripeBusy: "Doorverwijzen naar Stripe…",
    stripePay: "Betalen (Kaart · PayPal · Apple Pay)",
    paypalBusy: "Doorverwijzen naar PayPal…",
    paypalPay: "Betalen met PayPal",
    instantNote: "Directe activatie · Alleen softwaremediaspeler",
    voucherTitle: "Activatiecode",
    voucherDesc: "Heb je een prepaid code (Voucher) van een reseller of partner?",
    voucherBusy: "Valideren…",
    voucherBtn: "Activeer mijn code",
  },
  pl: {
    sectionTitle: "Aktywuj licencję (opcjonalne w okresie próbnym)",
    methodsLabel: "Akceptowane metody płatności:",
    methodsList: "Karta · Apple Pay · Google Pay · Link · PayPal",
    emailHint: "Bezpieczna jednorazowa płatność przez Stripe (bez subskrypcji). Opcjonalny e-mail do potwierdzenia:",
    emailPh: "ty@email.com (opcjonalnie)",
    activeBadge: "Aktywna",
    oneTime: "płatność jednorazowa",
    already1y: "Licencja 1 rok jest już aktywna",
    stripeBusy: "Przekierowanie do Stripe…",
    stripePay: "Zapłać (Karta · PayPal · Apple Pay)",
    paypalBusy: "Przekierowanie do PayPal…",
    paypalPay: "Zapłać przez PayPal",
    instantNote: "Natychmiastowa aktywacja · Wyłącznie odtwarzacz multimedialny",
    voucherTitle: "Kod aktywacyjny",
    voucherDesc: "Masz kod przedpłacony (Voucher) od partnera lub sprzedawcy?",
    voucherBusy: "Sprawdzanie…",
    voucherBtn: "Aktywuj mój kod",
  },
  tr: {
    sectionTitle: "Lisansınızı etkinleştirin (deneme süresince isteğe bağlı)",
    methodsLabel: "Kabul edilen ödeme yöntemleri:",
    methodsList: "Kart · Apple Pay · Google Pay · Link · PayPal",
    emailHint: "Stripe üzerinden güvenli tek seferlik ödeme (abonelik yok). Makbuz için isteğe bağlı e-posta:",
    emailPh: "siz@email.com (isteğe bağlı)",
    activeBadge: "Aktif",
    oneTime: "tek seferlik ödeme",
    already1y: "1 yıllık lisans zaten aktif",
    stripeBusy: "Stripe'a yönlendiriliyor…",
    stripePay: "Öde (Kart · PayPal · Apple Pay)",
    paypalBusy: "PayPal'a yönlendiriliyor…",
    paypalPay: "PayPal ile öde",
    instantNote: "Anında aktivasyon · Yalnızca yazılım medya oynatıcısı",
    voucherTitle: "Aktivasyon kodu",
    voucherDesc: "Bir bayiden veya ortaktan ön ödemeli kodunuz (Voucher) var mı?",
    voucherBusy: "Doğrulanıyor…",
    voucherBtn: "Kodumu etkinleştir",
  },
};

interface PortalData {
  authenticated: boolean;
  device: {
    id: string;
    app_id: string;
    mac_address: string;
    platform: string;
    app_version: string;
    status: string;
    usable: boolean;
    days_remaining: number | null;
    trial_starts_at: string;
    trial_ends_at: string;
    license_activated_at: string | null;
    license_expires_at: string | null;
    playlists_version: number;
    last_seen_at: string;
  };
  playlists: Array<{
    id: string;
    name: string;
    type: "m3u" | "xtream";
    host_preview: string;
    is_locked_by_reseller: boolean;
    has_pin: boolean;
    url?: string;
    server?: string;
    username?: string;
    updated_at: string;
  }>;
  plans: Array<{
    id: string;
    code: "b2c_1y" | "b2c_lifetime";
    label: string;
    description: string;
    price_cents: number;
    currency: string;
  }>;
  providers: {
    stripe: boolean;
    paypal: boolean;
    paypal_mode?: "api" | "paypal_me" | "none";
    paypal_me_handle?: string;
  };
}

function PortalContent() {
  const searchParams = useSearchParams();
  const { lang } = usePanelI18n();
  const checkoutT = PORTAL_CHECKOUT_COPY[lang] || PORTAL_CHECKOUT_COPY.fr;
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<PortalData | null>(null);
  const [macInput, setMacInput] = useState("");
  const [keyInput, setKeyInput] = useState("");
  const [authError, setAuthError] = useState("");
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [banner, setBanner] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // Playlist form state (Xtream first by default)
  const [editingPlaylistId, setEditingPlaylistId] = useState<string | null>(null);
  const [plType, setPlType] = useState<"xtream" | "m3u">("xtream");
  const [plName, setPlName] = useState("");
  const [plUrl, setPlUrl] = useState("");
  const [plServer, setPlServer] = useState("");
  const [plUser, setPlUser] = useState("");
  const [plPass, setPlPass] = useState("");
  const [showPlPass, setShowPlPass] = useState(false);
  const [plPin, setPlPin] = useState("");
  const [plSaving, setPlSaving] = useState(false);
  const [plProgress, setPlProgress] = useState(0);
  const [plSuccessName, setPlSuccessName] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmRegenKey, setConfirmRegenKey] = useState(false);
  const [showSecurityInfo, setShowSecurityInfo] = useState(false);

  // Voucher state
  const [voucherCode, setVoucherCode] = useState("");
  const [voucherBusy, setVoucherBusy] = useState(false);

  // Checkout / Key regen state
  const [checkoutBusy, setCheckoutBusy] = useState<string | null>(null);
  const [checkoutEmail, setCheckoutEmail] = useState("");
  const [paypalMeSession, setPaypalMeSession] = useState<PayPalMeSession | null>(null);
  const [newGeneratedKey, setNewGeneratedKey] = useState<string | null>(null);

  const fetchMe = useCallback(async () => {
    try {
      const res = await fetch("/api/portal/me", { cache: "no-store" });
      if (res.ok) {
        setData(await res.json());
      } else {
        setData(null);
      }
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const paymentState = searchParams.get("payment");
    if (paymentState === "success") {
      setBanner({
        kind: "ok",
        text: "Paiement confirmé ! Votre licence ApazPlayer est activée. Cliquez sur « Actualiser » dans votre application.",
      });
    } else if (paymentState === "pending") {
      setBanner({
        kind: "ok",
        text: "Paiement en cours de confirmation. Votre licence sera activée automatiquement dès validation.",
      });
    } else if (paymentState === "cancelled") {
      setBanner({ kind: "err", text: "Paiement annulé. Aucun montant n'a été débité." });
    } else if (paymentState === "error") {
      setBanner({ kind: "err", text: "Le paiement n'a pas pu être finalisé. Réessayez." });
    }

    const qMac = searchParams.get("mac");
    const qKey = searchParams.get("key");
    const qLang = searchParams.get("lang");
    if (qMac && !qKey) {
      setMacInput(formatMacInput(qMac));
    }
    if (qMac && qKey) {
      setMacInput(formatMacInput(qMac));
      setKeyInput(qKey);
      // Connexion automatique depuis QR Code TV/PS5
      fetch("/api/portal/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mac_address: qMac, device_key: qKey }),
      })
        .then(async (r) => {
          if (r.ok) {
            const cleanUrl = qLang ? `/portal?lang=${encodeURIComponent(qLang)}` : "/portal";
            window.history.replaceState({}, "", cleanUrl);
          } else {
            const errJson = await r.json().catch(() => ({}));
            setAuthError(
              errJson.error ||
                "QR code expiré ou invalide. Saisissez votre MAC et Device Key manuellement."
            );
          }
          return fetchMe();
        })
        .catch(() => {
          setAuthError("QR code expiré ou invalide. Saisissez votre MAC et Device Key manuellement.");
          return fetchMe();
        });
    } else {
      fetchMe();
    }
  }, [searchParams, fetchMe]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError("");
    setAuthSubmitting(true);
    try {
      const res = await fetch("/api/portal/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mac_address: macInput, device_key: keyInput }),
      });
      const json = await res.json();
      if (!res.ok) {
        setAuthError(json.error || "Connexion impossible.");
      } else {
        await fetchMe();
      }
    } catch {
      setAuthError("Erreur réseau.");
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/portal/logout", { method: "POST" });
    setData(null);
    setNewGeneratedKey(null);
  }

  function normalizeUrlInput(raw: string): string {
    return normalizePlaylistUrl(raw);
  }

  function startEditPlaylist(pl: PortalData["playlists"][number]) {
    setEditingPlaylistId(pl.id);
    setPlType(pl.type);
    setPlName(pl.name);
    setPlUrl(pl.type === "m3u" ? pl.url || "" : "");
    setPlServer(pl.type === "xtream" ? pl.server || "" : "");
    setPlUser(pl.type === "xtream" ? pl.username || "" : "");
    setPlPass("");
    setPlPin("");
    setShowPlPass(false);
    setPlSuccessName(null);
    setBanner(null);
    document
      .getElementById("portal-add-playlist")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function cancelEditPlaylist() {
    setEditingPlaylistId(null);
    setPlName("");
    setPlUrl("");
    setPlServer("");
    setPlUser("");
    setPlPass("");
    setPlPin("");
    setShowPlPass(false);
  }

  async function handleAddPlaylist(e: React.FormEvent) {
    e.preventDefault();
    const submittedName = plName.trim();
    const isEditing = Boolean(editingPlaylistId);
    setPlSaving(true);
    setPlSuccessName(null);
    setPlProgress(35);
    setBanner(null);
    try {
      const normalizedUrl = normalizeUrlInput(plUrl);
      const normalizedServer = normalizeUrlInput(plServer);
      const body =
        plType === "m3u"
          ? { type: "m3u", name: submittedName, url: normalizedUrl, pin: plPin }
          : {
              type: "xtream",
              name: submittedName,
              server: normalizedServer,
              username: plUser.trim(),
              password: plPass.trim(),
              pin: plPin,
            };
      const endpoint = isEditing
        ? `/api/portal/playlists/${editingPlaylistId}`
        : "/api/portal/playlists";
      const res = await fetch(endpoint, {
        method: isEditing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!res.ok) {
        setPlProgress(0);
        setBanner({ kind: "err", text: json.error || "Impossible d'ajouter la playlist." });
      } else {
        setPlProgress(100);
        setEditingPlaylistId(null);
        setPlName("");
        setPlUrl("");
        setPlServer("");
        setPlUser("");
        setPlPass("");
        setPlPin("");
        setShowPlPass(false);
        setPlSuccessName(submittedName || "Playlist");
        setBanner({
          kind: "ok",
          text: isEditing
            ? "Playlist mise à jour ! Cliquez sur « Actualiser » dans ApazPlayer."
            : "Validé ! Votre playlist a bien été envoyée à votre application.",
        });
        await fetchMe();
      }
    } catch {
      setPlProgress(0);
      setBanner({ kind: "err", text: "Erreur réseau." });
    } finally {
      setPlSaving(false);
    }
  }

  async function handleDeletePlaylist(id: string) {
    setBanner(null);
    setConfirmDeleteId(null);
    if (editingPlaylistId === id) {
      cancelEditPlaylist();
    }
    const res = await fetch(`/api/portal/playlists/${id}`, { method: "DELETE" });
    const json = await res.json();
    if (!res.ok) {
      setBanner({ kind: "err", text: json.error || "Suppression impossible." });
    } else {
      setBanner({ kind: "ok", text: "Playlist retirée de votre appareil." });
      await fetchMe();
    }
  }

  async function handleRedeemVoucher(e: React.FormEvent) {
    e.preventDefault();
    setVoucherBusy(true);
    setBanner(null);
    try {
      const res = await fetch("/api/portal/voucher", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: voucherCode }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ kind: "err", text: json.error || "Code invalide." });
      } else {
        setVoucherCode("");
        setBanner({ kind: "ok", text: "Code activé avec succès ! Votre licence est désormais active." });
        await fetchMe();
      }
    } finally {
      setVoucherBusy(false);
    }
  }

  async function handleCheckout(planCode: "b2c_1y" | "b2c_lifetime", provider: "stripe" | "paypal") {
    setCheckoutBusy(`${planCode}:${provider}`);
    setBanner(null);
    try {
      const trimmedEmail = checkoutEmail.trim();
      const res = await fetch("/api/portal/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan_code: planCode,
          provider,
          lang,
          ...(trimmedEmail ? { contact: { email: trimmedEmail } } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({ kind: "err", text: json.error || "Impossible de lancer le paiement." });
      } else if (json.mode === "paypal_me" && json.paypal_me_url) {
        setPaypalMeSession({
          paypal_me_url: json.paypal_me_url,
          paypal_me_handle: json.paypal_me_handle || "ApazPlayer",
          plan_code: json.plan_code,
          plan_label: json.plan_label,
          amount_cents: json.amount_cents,
          currency: json.currency,
          reference: json.reference,
        });
      } else if (json.checkout_url) {
        window.location.href = json.checkout_url;
      } else {
        setBanner({ kind: "err", text: "Impossible de lancer le paiement." });
      }
    } finally {
      setCheckoutBusy(null);
    }
  }

  async function handleRegenerateKey() {
    if (!confirmRegenKey) {
      setConfirmRegenKey(true);
      return;
    }
    setConfirmRegenKey(false);
    const res = await fetch("/api/portal/regenerate-key", { method: "POST" });
    const json = await res.json();
    if (res.ok && json.device_key) {
      setNewGeneratedKey(json.device_key);
      setBanner({ kind: "ok", text: "Nouvelle Device Key générée. Notez-la précieusement." });
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen">
        <BrandHeader />
        <div className="mx-auto max-w-4xl px-4 py-24 text-center text-sm text-[#8e9bb5]">
          Chargement de votre espace appareil…
        </div>
      </div>
    );
  }

  if (!data?.authenticated) {
    return (
      <div className="min-h-screen">
        <BrandHeader />
        <main className="mx-auto max-w-4xl px-5 pb-24 pt-12 sm:px-8 sm:pt-20">
          {/* Centered Apple-style Hero */}
          <section className="mx-auto max-w-xl text-center">
            <div className="inline-flex items-center gap-2 text-xs font-medium tracking-wide text-[#8e9bb5]">
              <Tv className="h-3.5 w-3.5 text-[#7dede5]" />
              <span>TV · PS5 · PC · Mobile</span>
            </div>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight text-white sm:text-5xl sm:leading-[1.08]">
              Portail Client
            </h1>
            <p className="mt-3 text-base font-normal text-[#8e9bb5] sm:text-lg">
              Saisissez votre adresse MAC et votre Device Key.
            </p>
          </section>

          {/* Centered Frosted Login Card */}
          <section className="mx-auto mt-10 max-w-md sm:mt-12">
            <div className="relative overflow-hidden rounded-[28px] border border-white/[0.09] bg-white/[0.03] p-6 backdrop-blur-2xl sm:p-8">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-24 -top-24 h-56 w-56 rounded-full bg-[#7dede5]/[0.06] blur-3xl"
              />
              <form onSubmit={handleLogin} className="relative space-y-4">
                <label className="block">
                  <span className="mb-2 block text-xs font-medium text-[#8e9bb5]">
                    Adresse MAC
                  </span>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={macInput}
                    onChange={(e) => setMacInput(formatMacInput(e.target.value))}
                    placeholder="A4:7F:2C:91:0B:E3"
                    className="mac-mono w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-3.5 text-sm font-medium uppercase tracking-wider text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30 focus:bg-black/45"
                  />
                </label>

                <label className="block">
                  <span className="mb-2 block text-xs font-medium text-[#8e9bb5]">
                    Device Key (6 chiffres)
                  </span>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={keyInput}
                    onChange={(e) => setKeyInput(e.target.value.replace(/\s+/g, ""))}
                    placeholder="482917"
                    className="mac-mono w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-3.5 text-sm font-medium tracking-widest text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30 focus:bg-black/45"
                  />
                </label>

                {authError && (
                  <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
                    {authError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-white py-3.5 text-sm font-semibold text-[#060911] transition hover:bg-white/90 active:scale-[0.99] disabled:opacity-50"
                >
                  <span>{authSubmitting ? "Vérification…" : "Accéder à mon appareil"}</span>
                  {!authSubmitting && <ArrowRight className="h-4 w-4 rtl:rotate-180" />}
                </button>
              </form>

              <p className="relative mt-5 text-center text-xs text-[#6e7e99]">
                Paramètres → Activation ou scannez le QR Code sur votre écran.
              </p>
            </div>
          </section>

          {/* 3 Quiet Highlights */}
          <section className="mx-auto mt-6 grid max-w-2xl gap-3 sm:grid-cols-3">
            <div className="rounded-3xl border border-white/[0.08] bg-white/[0.025] p-5 text-center backdrop-blur-xl">
              <div className="text-sm font-semibold text-white">Essai 14 jours</div>
              <p className="mt-1 text-xs text-[#8e9bb5]">Inclus gratuitement</p>
            </div>
            <div className="rounded-3xl border border-white/[0.08] bg-white/[0.025] p-5 text-center backdrop-blur-xl">
              <div className="text-sm font-semibold text-white">M3U · Xtream</div>
              <p className="mt-1 text-xs text-[#8e9bb5]">Chiffrement AES-256</p>
            </div>
            <div className="rounded-3xl border border-white/[0.08] bg-white/[0.025] p-5 text-center backdrop-blur-xl">
              <div className="text-sm font-semibold text-white">Paiement unique</div>
              <p className="mt-1 text-xs text-[#8e9bb5]">5,99 € / 9,99 €</p>
            </div>
          </section>
        </main>
      </div>
    );
  }

  const { device, playlists, plans, providers } = data;
  const isPs5LongTrial =
    device.platform === "ps5" ||
    (device.days_remaining !== null && device.days_remaining > 30);
  const trialTotalDays = isPs5LongTrial ? 365 : 14;
  const trialPct =
    device.status === "trial" && device.days_remaining !== null
      ? Math.max(4, Math.min(100, Math.round((device.days_remaining / trialTotalDays) * 100)))
      : 0;

  return (
    <div className="min-h-screen">
      <div>
        <BrandHeader
          userLabel={device.mac_address}
          onLogout={handleLogout}
        />

      <main className="mx-auto max-w-5xl space-y-8 px-5 pb-24 pt-10 sm:px-8 sm:pt-14">
        {banner && (
          <div
            className={`rounded-2xl border px-5 py-3.5 text-sm backdrop-blur-xl ${
              banner.kind === "ok"
                ? "border-emerald-400/25 bg-emerald-500/10 text-emerald-200"
                : "border-rose-500/25 bg-rose-500/10 text-rose-200"
            }`}
          >
            {banner.text}
          </div>
        )}

        {/* Carte Statut Appareil */}
        <section className="rounded-[28px] border border-white/[0.09] bg-white/[0.03] p-6 backdrop-blur-2xl sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <h1
                  dir="ltr"
                  className="mac-mono text-2xl font-semibold tracking-tight text-white [unicode-bidi:isolate] sm:text-3xl"
                >
                  {device.mac_address}
                </h1>
                <StatusBadge status={device.status} />
              </div>
              <p className="mt-2 text-xs text-[#8e9bb5]">
                Plateforme : <strong className="uppercase text-white">{device.platform}</strong> ·
                Version playlists : <strong className="text-white">v{device.playlists_version}</strong> ·
                Dernier contact : <strong className="text-white">{formatDateFr(device.last_seen_at, lang)}</strong>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={fetchMe}
                className="inline-flex items-center gap-1.5 rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-white/[0.08]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Actualiser
              </button>
              <button
                type="button"
                onClick={handleRegenerateKey}
                className={`inline-flex items-center gap-1.5 rounded-2xl border px-3.5 py-2 text-xs font-medium transition ${
                  confirmRegenKey
                    ? "border-amber-400/50 bg-amber-400/15 text-amber-200 hover:bg-amber-400/25"
                    : "border-white/10 bg-white/[0.04] text-[#c5d9e8] hover:bg-white/[0.08]"
                }`}
              >
                <KeyRound className="h-3.5 w-3.5" />
                {confirmRegenKey ? "Confirmer la régénération" : "Changer Device Key"}
              </button>
              {confirmRegenKey && (
                <button
                  type="button"
                  onClick={() => setConfirmRegenKey(false)}
                  className="rounded-2xl border border-white/10 bg-white/[0.04] p-2 text-[#8e9bb5] transition hover:bg-white/[0.08] hover:text-white"
                  aria-label="Annuler"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {newGeneratedKey && (
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#7dede5]/30 bg-[#7dede5]/[0.07] px-4 py-3 text-sm text-[#c8f4ff]">
              <span>
                Nouvelle Device Key :{" "}
                <strong
                  dir="ltr"
                  className="mac-mono text-lg text-white [unicode-bidi:isolate]"
                >
                  {newGeneratedKey}
                </strong>
              </span>
              <button
                type="button"
                onClick={() => navigator.clipboard.writeText(newGeneratedKey)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-white/20"
              >
                <Copy className="h-3.5 w-3.5" />
                Copier
              </button>
            </div>
          )}

          {device.status === "trial" && (
            <div className="mt-6 rounded-2xl border border-white/[0.08] bg-black/20 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-medium text-[#c5d9e8]">
                  {isPs5LongTrial
                    ? "Offre PS5 — 1 an gratuit inclus"
                    : "Période d'essai gratuite (14 jours)"}
                </span>
                <span className="font-semibold text-white">
                  {device.days_remaining} jour(s) restant(s) — fin le {formatDateFr(device.trial_ends_at)}
                </span>
              </div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-white transition-all"
                  style={{ width: `${trialPct}%` }}
                />
              </div>
            </div>
          )}

          {device.status === "active_1y" && (
            <div className="mt-5 flex items-center gap-2 text-sm text-emerald-300">
              <ShieldCheck className="h-4.5 w-4.5" />
              Licence 1 An active jusqu&apos;au <strong>{formatDateFr(device.license_expires_at)}</strong> ({device.days_remaining} jours restants).
            </div>
          )}

          {device.status === "active_lifetime" && (
            <div className="mt-5 flex items-center gap-2 text-sm text-[#7dede5]">
              <Sparkles className="h-4.5 w-4.5" />
              Licence <strong>À Vie</strong> activée définitivement sur cet appareil.
            </div>
          )}

          {device.platform === "ps5" && (
            <div className="mt-4 rounded-xl border border-amber-400/25 bg-amber-500/[0.08] px-3.5 py-2.5 text-xs text-amber-200/95">
              <strong>PS5 :</strong> lors d&apos;une mise à jour, ne supprimez jamais le dossier{" "}
              <code className="rounded bg-black/30 px-1 py-0.5 font-mono text-[11px] text-amber-100">
                /data/apazplayer
              </code>{" "}
              (cela réinitialise votre identifiant et détache votre licence).
            </div>
          )}

          {(device.status === "active_1y" || device.status === "active_lifetime") &&
            playlists.length === 0 && (
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.1] bg-white/[0.04] px-4 py-3.5 text-xs text-[#c5d9e8]">
                <div>
                  <div className="font-semibold text-white">
                    Dernière étape : ajoutez votre playlist M3U ou Xtream
                  </div>
                  <div className="mt-0.5 text-[#8e9bb5]">
                    Votre licence est active ! Envoyez votre source ci-dessous.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    document
                      .getElementById("portal-add-playlist")
                      ?.scrollIntoView({ behavior: "smooth", block: "center" });
                  }}
                  className="shrink-0 rounded-xl bg-white px-3.5 py-2 text-xs font-semibold text-[#060911] transition hover:bg-white/90"
                >
                  Ajouter ma playlist ↓
                </button>
              </div>
            )}
        </section>

        <div className="flex flex-col gap-8">
        {/* Section Activation / Paiement (si pas encore Lifetime) */}
        {device.status !== "active_lifetime" && device.status !== "banned" && (
          <div id="portal-activation-section" className={`space-y-4 ${device.usable ? "order-2" : "order-1"}`}>
            {device.status === "trial" && (
              <div className="px-1">
                <h2 className="text-base font-semibold tracking-tight text-white">
                  {checkoutT.sectionTitle}
                </h2>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.025] px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-[#c5d9e8]">
                  {checkoutT.methodsLabel}{" "}
                  <strong className="text-white">{checkoutT.methodsList}</strong>
                </p>
                <p className="mt-0.5 text-[11px] text-[#8e9bb5]">
                  {checkoutT.emailHint}
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#7dede5]/75" />
                <input
                  type="email"
                  value={checkoutEmail}
                  onChange={(e) => setCheckoutEmail(e.target.value)}
                  placeholder={checkoutT.emailPh}
                  autoComplete="email"
                  className="input-apaz w-full rounded-xl py-2 pl-9 pr-3 text-xs"
                />
              </div>
            </div>

          <section className="grid gap-4 lg:grid-cols-3">
            {plans.map((plan) => {
              const isLifetime = plan.code === "b2c_lifetime";
              const is1yAlreadyActive = !isLifetime && device.status === "active_1y";
              const planImage = getLicenseImagePath(
                isLifetime ? "b2c_lifetime" : "b2c_1y",
                lang
              );
              return (
                <div
                  key={plan.id}
                  className={`group flex flex-col justify-between rounded-[28px] border p-6 backdrop-blur-2xl transition ${
                    is1yAlreadyActive
                      ? "border-emerald-400/35 bg-emerald-500/[0.04]"
                      : isLifetime
                      ? "border-white/20 bg-white/[0.03] hover:bg-white/[0.045]"
                      : "border-white/[0.09] bg-white/[0.03] hover:bg-white/[0.045]"
                  }`}
                >
                  <div>
                    <div className="mb-5 aspect-[16/9] overflow-hidden rounded-2xl border border-white/[0.08] bg-black/30">
                      <img
                        src={planImage}
                        alt={plan.label}
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-base font-semibold tracking-tight text-white">{plan.label}</h2>
                      {is1yAlreadyActive ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                          <ShieldCheck className="h-3 w-3" />
                          {checkoutT.activeBadge}
                        </span>
                      ) : !isLifetime ? (
                        <span className="rounded-full bg-white/[0.08] px-2.5 py-0.5 text-[11px] font-medium text-[#c5d9e8]">
                          -40%
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#8e9bb5]">{plan.description}</p>
                    <div className="mt-5 flex items-baseline gap-2">
                      <span className="text-3xl font-semibold tracking-tight text-white">
                        {formatPrice(isLifetime ? 999 : plan.price_cents, plan.currency, lang)}
                      </span>
                      <span className="text-sm text-[#6e7e99] line-through">
                        {isLifetime ? "15,99 €" : "9,99 €"}
                      </span>
                      <span className="text-xs text-[#8e9bb5]">
                        {checkoutT.oneTime}
                      </span>
                    </div>
                  </div>

                  <div className="mt-6 space-y-2.5">
                    {is1yAlreadyActive ? (
                      <div className="flex w-full items-center justify-center gap-2 rounded-2xl border border-emerald-400/30 bg-emerald-500/15 py-3 text-sm font-semibold text-emerald-200">
                        <ShieldCheck className="h-4 w-4 text-emerald-300" />
                        {checkoutT.already1y}
                      </div>
                    ) : (
                    <>
                    <button
                      type="button"
                      disabled={!providers.stripe || checkoutBusy !== null}
                      onClick={() => handleCheckout(plan.code, "stripe")}
                      className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white py-3 text-sm font-semibold text-[#060911] transition hover:bg-white/90 active:scale-[0.99] disabled:opacity-40"
                    >
                      <CreditCard className="h-4 w-4" />
                      {checkoutBusy === `${plan.code}:stripe`
                        ? checkoutT.stripeBusy
                        : checkoutT.stripePay}
                    </button>
                    {providers.paypal && (
                      <button
                        type="button"
                        disabled={checkoutBusy !== null}
                        onClick={() => handleCheckout(plan.code, "paypal")}
                        className="flex w-full items-center justify-center gap-2 rounded-2xl border border-white/12 bg-white/[0.04] py-2.5 text-sm font-medium text-white transition hover:bg-white/[0.09] disabled:opacity-40"
                      >
                        {checkoutBusy === `${plan.code}:paypal`
                          ? checkoutT.paypalBusy
                          : checkoutT.paypalPay}
                      </button>
                    )}
                    {providers.stripe && (
                      <p className="text-center text-[11px] text-[#6e7e99]">
                        {checkoutT.instantNote}
                      </p>
                    )}
                    {!providers.stripe && !providers.paypal && (
                      <p className="text-center text-[11px] text-amber-300/90">
                        Configurez vos clés Stripe / PayPal dans .env.local pour activer le paiement en ligne.
                      </p>
                    )}
                    </>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Activation par Voucher */}
            <div className="flex flex-col justify-between rounded-[28px] border border-white/[0.09] bg-white/[0.03] p-6 backdrop-blur-2xl">
              <div>
                <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-2xl bg-white/[0.07] text-white/90">
                  <Ticket className="h-4.5 w-4.5" />
                </div>
                <h2 className="text-base font-semibold tracking-tight text-white">{checkoutT.voucherTitle}</h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#8e9bb5]">
                  {checkoutT.voucherDesc}
                </p>
              </div>
              <form onSubmit={handleRedeemVoucher} className="mt-6 space-y-2.5">
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={voucherCode}
                  onChange={(e) => setVoucherCode(e.target.value.toUpperCase())}
                  placeholder="APAZ-XXXX-XXXX"
                  className="mac-mono w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-3 text-sm font-medium uppercase tracking-wider text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30 focus:bg-black/45"
                />
                <button
                  type="submit"
                  disabled={voucherBusy}
                  className="w-full rounded-2xl border border-white/15 bg-white/[0.08] py-3 text-sm font-semibold text-white transition hover:bg-white/[0.14] disabled:opacity-50"
                >
                  {voucherBusy ? checkoutT.voucherBusy : checkoutT.voucherBtn}
                </button>
              </form>
            </div>
          </section>
          </div>
        )}

        {/* Section Gestion à distance des Playlists M3U & Xtream */}
        <section
          id="portal-add-playlist"
          className={`grid gap-5 lg:grid-cols-5 ${device.usable ? "order-1" : "order-2"}`}
        >
          <div className="min-w-0 rounded-[28px] border border-white/[0.09] bg-white/[0.03] p-6 backdrop-blur-2xl sm:p-7 lg:col-span-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight text-white">
                {editingPlaylistId ? (
                  <Pencil className="h-4.5 w-4.5 shrink-0 text-[#7dede5]" />
                ) : (
                  <Plus className="h-4.5 w-4.5 shrink-0 text-[#7dede5]" />
                )}
                {editingPlaylistId ? "Modifier la playlist" : "Ajouter une playlist à distance"}
              </h2>
              {editingPlaylistId && (
                <button
                  type="button"
                  onClick={cancelEditPlaylist}
                  className="rounded-xl border border-white/10 bg-white/[0.05] px-2.5 py-1 text-xs font-medium text-[#c5d9e8] transition hover:bg-white/10 hover:text-white"
                >
                  Annuler
                </button>
              )}
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#8e9bb5]">
              Envoyez vos identifiants Xtream ou liens M3U directement sur votre écran.
            </p>

            <div className="mt-5 grid grid-cols-2 gap-1 rounded-2xl border border-white/[0.07] bg-black/30 p-1">
              <button
                type="button"
                onClick={() => setPlType("xtream")}
                className={`rounded-xl py-2 text-xs font-medium transition ${
                  plType === "xtream" ? "bg-white/[0.14] text-white" : "text-[#8e9bb5] hover:text-white"
                }`}
              >
                Compte Xtream
              </button>
              <button
                type="button"
                onClick={() => setPlType("m3u")}
                className={`rounded-xl py-2 text-xs font-medium transition ${
                  plType === "m3u" ? "bg-white/[0.14] text-white" : "text-[#8e9bb5] hover:text-white"
                }`}
              >
                Playlist M3U (URL)
              </button>
            </div>

            <form onSubmit={handleAddPlaylist} className="mt-4 space-y-3">
              <input
                type="text"
                required
                value={plName}
                onChange={(e) => setPlName(e.target.value)}
                placeholder="Nom (ex. Salon Principal)"
                className="w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-3 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30 focus:bg-black/45"
              />

              {plType === "m3u" ? (
                <input
                  type="text"
                  inputMode="url"
                  dir="ltr"
                  required={!editingPlaylistId}
                  value={plUrl}
                  onChange={(e) => setPlUrl(e.target.value)}
                  placeholder={
                    editingPlaylistId
                      ? "Laisser inchangé ou saisir une nouvelle URL M3U"
                      : "https://fournisseur.example/playlist.m3u"
                  }
                  className="w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-3 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30 focus:bg-black/45"
                />
              ) : (
                <>
                  <input
                    type="text"
                    inputMode="url"
                    dir="ltr"
                    required
                    value={plServer}
                    onChange={(e) => setPlServer(e.target.value)}
                    placeholder="http://serveur-xtream.example:8080"
                    className="w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-3 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30 focus:bg-black/45"
                  />
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <input
                      type="text"
                      dir="ltr"
                      required
                      value={plUser}
                      onChange={(e) => setPlUser(e.target.value)}
                      placeholder="Utilisateur"
                      className="w-full rounded-2xl border border-white/12 bg-black/30 px-4 py-3 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30 focus:bg-black/45"
                    />
                    <div className="relative">
                      <input
                        type={showPlPass ? "text" : "password"}
                        dir="ltr"
                        required={!editingPlaylistId}
                        value={plPass}
                        onChange={(e) => setPlPass(e.target.value)}
                        placeholder={
                          editingPlaylistId
                            ? "Laissez vide pour conserver le mot de passe actuel"
                            : "Mot de passe"
                        }
                        className="w-full rounded-2xl border border-white/12 bg-black/30 py-3 pe-10 ps-4 text-sm text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30 focus:bg-black/45"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPlPass((v) => !v)}
                        className="absolute end-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#8e9bb5] transition hover:text-white"
                        aria-label={showPlPass ? "Masquer" : "Afficher"}
                      >
                        {showPlPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={plSaving}
                className="w-full rounded-2xl bg-white py-3 text-sm font-semibold text-[#060911] transition hover:bg-white/90 active:scale-[0.99] disabled:opacity-50"
              >
                {plSaving
                  ? "Envoi chiffré en cours…"
                  : editingPlaylistId
                  ? "Enregistrer les modifications"
                  : "Envoyer sur mon appareil"}
              </button>

              <p className="flex items-center justify-center gap-1.5 pt-0.5 text-center text-[11px] text-[#7a89a6]">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400/75" />
                <span>Identifiants chiffrés (AES-256) · Mot de passe masqué après l&apos;envoi</span>
              </p>

              {plSaving && (
                <div className="space-y-2 rounded-2xl border border-white/10 bg-white/[0.04] p-3.5">
                  <div className="flex items-center justify-between text-[11px] font-medium text-[#c5d9e8]">
                    <span>Chiffrement AES-256 et envoi vers votre application…</span>
                    <span data-no-i18n>{plProgress}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div
                      className="h-full rounded-full bg-white transition-all duration-300"
                      style={{ width: `${plProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {!plSaving && plSuccessName && (
                <div className="space-y-3 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-4 text-xs text-emerald-100">
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-emerald-300" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white">
                        Validé ! Votre playlist a bien été envoyée à votre application.
                      </div>
                      <p className="mt-1 text-emerald-100/80">
                        Appuyez sur Actualiser (△) ou relancez ApazPlayer sur votre écran.
                      </p>
                    </div>
                  </div>
                  {device.status !== "active_lifetime" && device.status !== "banned" && (
                    <button
                      type="button"
                      onClick={() => {
                        document
                          .getElementById("portal-activation-section")
                          ?.scrollIntoView({ behavior: "smooth", block: "start" });
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-semibold text-[#060911] transition hover:bg-white/90"
                    >
                      Activer ma licence ↓
                    </button>
                  )}
                </div>
              )}
            </form>
          </div>

          <div className="min-w-0 rounded-[28px] border border-white/[0.09] bg-white/[0.03] p-6 backdrop-blur-2xl sm:p-7 lg:col-span-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight text-white">
                <Link2 className="h-4.5 w-4.5 shrink-0 text-[#7dede5]" />
                <span>Playlists synchronisées</span>
                <span data-no-i18n className="text-[#8e9bb5]">({playlists.length})</span>
              </h2>
              <button
                type="button"
                onClick={() => setShowSecurityInfo((v) => !v)}
                aria-expanded={showSecurityInfo}
                className="inline-flex items-center gap-1 rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[11px] font-medium text-[#8e9bb5] transition hover:border-white/20 hover:text-white"
              >
                <Lock className="h-3 w-3 text-emerald-400/80" />
                <span data-no-i18n>AES-256-GCM</span>
              </button>
            </div>

            {showSecurityInfo && (
              <div className="mt-3 rounded-2xl border border-white/[0.08] bg-black/25 px-3.5 py-2.5 text-[11px] leading-relaxed text-[#9fb0cc]">
                Vos liens M3U et identifiants Xtream sont transmis en HTTPS et chiffrés (AES-256-GCM) en base de données. Le mot de passe est masqué et l&apos;accès est strictement limité à votre appareil authentifié.
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3 text-xs text-[#9fb0cc]">
              <div className="flex min-w-0 items-center gap-2.5">
                <Tv className="h-4 w-4 shrink-0 text-[#7dede5]/85" />
                <p className="leading-relaxed">
                  Liez vos autres écrans dans l&apos;Espace Membre pour retrouver automatiquement vos playlists et vos reprises partout.
                </p>
              </div>
              <a
                href="/vip"
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/[0.1] bg-white/[0.04] px-3 py-1 text-[11px] font-medium text-white transition hover:border-[#7dede5]/40 hover:bg-white/[0.08]"
              >
                <span>Espace Membre</span>
                <ArrowRight className="h-3 w-3 text-[#7dede5]" />
              </a>
            </div>

            {playlists.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-dashed border-white/[0.1] p-10 text-center text-sm text-[#8e9bb5]">
                Aucune playlist distante configurée pour cet appareil.
              </div>
            ) : (
              <div className="mt-5 space-y-2.5">
                {playlists.map((pl) => (
                  <div
                    key={pl.id}
                    className="flex items-center justify-between gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.025] px-4 py-3.5 transition hover:border-white/[0.14]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-white/[0.08] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#c5d9e8]">
                          {pl.type}
                        </span>
                        <span className="truncate text-sm font-medium text-white">{pl.name}</span>
                        {pl.has_pin && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-white/[0.07] px-1.5 py-0.5 text-[10px] text-[#c5d9e8]">
                            <Lock className="h-3 w-3" /> PIN
                          </span>
                        )}
                        {pl.is_locked_by_reseller && (
                          <span className="rounded-md bg-amber-400/12 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">
                            Protégée revendeur
                          </span>
                        )}
                      </div>
                      <p className="mt-1 truncate text-xs text-[#6e7e99]">
                        {pl.host_preview || "masqué"} · {formatDateFr(pl.updated_at, lang)}
                      </p>
                    </div>

                    {!pl.is_locked_by_reseller && (
                      <div className="flex shrink-0 items-center gap-1.5">
                        {confirmDeleteId === pl.id ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleDeletePlaylist(pl.id)}
                              className="rounded-xl border border-rose-500/40 bg-rose-500/20 px-2.5 py-1.5 text-[11px] font-semibold text-rose-200 transition hover:bg-rose-500/30"
                            >
                              Oui, supprimer
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-xl border border-white/10 bg-white/[0.05] p-1.5 text-[#8e9bb5] transition hover:bg-white/10 hover:text-white"
                              aria-label="Annuler"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => startEditPlaylist(pl)}
                              className="rounded-xl border border-white/10 bg-white/[0.04] p-2 text-[#c5d9e8] transition hover:bg-white/10 hover:text-white"
                              title="Modifier"
                              aria-label="Modifier"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(pl.id)}
                              className="rounded-xl border border-white/10 bg-white/[0.04] p-2 text-[#8e9bb5] transition hover:border-rose-500/30 hover:bg-rose-500/15 hover:text-rose-300"
                              title="Supprimer cette playlist"
                              aria-label="Supprimer cette playlist"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <p className="mt-5 text-xs text-[#6e7e99]">
              Vos sources locales ajoutées directement dans ApazPlayer restent privées.
            </p>
          </div>
        </section>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] pt-6 text-xs text-[#6e7e99]">
          <span>© 2026 ApazPlayer</span>
          <a
            href="/reseller"
            className="inline-flex items-center gap-1.5 transition hover:text-white"
          >
            <Users className="h-3.5 w-3.5" />
            Espace Revendeurs
          </a>
        </footer>
      </main>
      <PayPalMeModal
        session={paypalMeSession}
        declareEndpoint="/api/portal/paypal-me/declare"
        onClose={() => setPaypalMeSession(null)}
        onDeclared={(message) => {
          setPaypalMeSession(null);
          setBanner({ kind: "ok", text: message });
        }}
      />
      </div>
    </div>
  );
}

export default function PortalPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen">
          <BrandHeader />
          <div className="py-24 text-center text-sm text-[#8e9bb5]">Chargement du portail…</div>
        </div>
      }
    >
      <PortalContent />
    </Suspense>
  );
}

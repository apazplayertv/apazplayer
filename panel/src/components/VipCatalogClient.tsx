"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Home,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  MessageSquare,
  Shield,
  ShieldCheck,
  Tv,
} from "lucide-react";

const TURNSTILE_SITE_KEY = (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "").trim();
import { LanguageSwitcher, usePanelI18n } from "@/components/PanelI18nProvider";
import {
  PortalCartDrawer,
  type CartContact,
  type CartEntry,
} from "@/components/PortalCartDrawer";
import { VipCatalogueModal } from "@/components/VipCatalogueModal";
import { VipCatalogueSpotlightTeaser } from "@/components/VipCatalogueSpotlightTeaser";
import { VipActivationTab } from "@/components/VipActivationTab";
import { VipChristmasSnow } from "@/components/VipChristmasSnow";
import { VipMfaModal } from "@/components/VipMfaModal";
import { VipUpdateModal } from "@/components/VipUpdateModal";
import {
  MemberHomeTab,
  MemberMessagesTab,
  type MemberMePayload,
} from "@/components/VipMemberHub";
import type { PanelLang } from "@/lib/i18n";
import { startVipSessionTracker, trackVipEvent } from "@/lib/vip-analytics";
import {
  getLocalizedPortalMultiPack,
  getPortalMultiPack,
  type PortalMultiPackCode,
  type PortalPlanCode,
} from "@/lib/portal-packs";

interface VipCatalogClientProps {
  initialAuthenticated: boolean;
}

const UI: Record<
  PanelLang,
  {
    privateBadge: string;
    lockTitle: string;
    lockSubtitle: string;
    passwordPlaceholder: string;
    unlockBtn: string;
    unlocking: string;
    lockBtn: string;
    backPortal: string;
    homeTab: string;
    activationTab: string;
    messagesTab: string;
    errInvalidCode: string;
    errWrongCode: string;
    errNetwork: string;
  }
> = {
  fr: {
    privateBadge: "Accès Membre Privé",
    lockTitle: "Espace Membre ApazPlayer",
    lockSubtitle:
      "Saisissez votre Code Membre personnel (APZ-XXXXXX) affiché dans les Paramètres de votre application ApazPlayer.",
    passwordPlaceholder: "Votre Code Membre (APZ-XXXXXX)",
    unlockBtn: "Accéder à mon espace",
    unlocking: "Connexion…",
    lockBtn: "Verrouiller",
    backPortal: "Portail Client",
    homeTab: "Accueil",
    activationTab: "Activation",
    messagesTab: "Messages",
    errInvalidCode: "Code invalide ou expiré.",
    errWrongCode: "Code incorrect.",
    errNetwork: "Erreur réseau. Réessayez.",
  },
  en: {
    privateBadge: "Private Member Access",
    lockTitle: "ApazPlayer Member Area",
    lockSubtitle:
      "Enter your personal Member Code (APZ-XXXXXX) displayed in your ApazPlayer app Settings.",
    passwordPlaceholder: "Your Member Code (APZ-XXXXXX)",
    unlockBtn: "Access my area",
    unlocking: "Signing in…",
    lockBtn: "Lock",
    backPortal: "Client Portal",
    homeTab: "Home",
    activationTab: "Activation",
    messagesTab: "Messages",
    errInvalidCode: "Invalid or expired code.",
    errWrongCode: "Incorrect code.",
    errNetwork: "Network error. Please try again.",
  },
  es: {
    privateBadge: "Acceso Miembro Privado",
    lockTitle: "Área de Miembros ApazPlayer",
    lockSubtitle:
      "Introduce tu Código de Miembro personal (APZ-XXXXXX) que aparece en los Ajustes de tu aplicación ApazPlayer.",
    passwordPlaceholder: "Tu Código de Miembro (APZ-XXXXXX)",
    unlockBtn: "Entrar a mi espacio",
    unlocking: "Conectando…",
    lockBtn: "Bloquear",
    backPortal: "Portal Cliente",
    homeTab: "Inicio",
    activationTab: "Activación",
    messagesTab: "Mensajes",
    errInvalidCode: "Código inválido o caducado.",
    errWrongCode: "Código incorrecto.",
    errNetwork: "Error de red. Inténtalo de nuevo.",
  },
  pt: {
    privateBadge: "Acesso Membro Privado",
    lockTitle: "Área de Membros ApazPlayer",
    lockSubtitle:
      "Digite seu Código de Membro pessoal (APZ-XXXXXX) exibido nas Configurações do aplicativo ApazPlayer.",
    passwordPlaceholder: "Seu Código de Membro (APZ-XXXXXX)",
    unlockBtn: "Acessar minha área",
    unlocking: "Conectando…",
    lockBtn: "Bloquear",
    backPortal: "Portal Cliente",
    homeTab: "Início",
    activationTab: "Ativação",
    messagesTab: "Mensagens",
    errInvalidCode: "Código inválido ou expirado.",
    errWrongCode: "Código incorreto.",
    errNetwork: "Erro de rede. Tente novamente.",
  },
  ar: {
    privateBadge: "دخول الأعضاء الخاص",
    lockTitle: "مساحة أعضاء ApazPlayer",
    lockSubtitle:
      "أدخل رمز العضو الشخصي (APZ-XXXXXX) الظاهر في إعدادات تطبيق ApazPlayer الخاص بك.",
    passwordPlaceholder: "رمز العضو (APZ-XXXXXX)",
    unlockBtn: "الدخول إلى مساحتي",
    unlocking: "جاري الدخول…",
    lockBtn: "قفل",
    backPortal: "بوابة العميل",
    homeTab: "الرئيسية",
    activationTab: "التفعيل",
    messagesTab: "الرسائل",
    errInvalidCode: "الرمز غير صالح أو منتهي الصلاحية.",
    errWrongCode: "الرمز غير صحيح.",
    errNetwork: "خطأ في الشبكة. حاول مرة أخرى.",
  },
  ja: {
    privateBadge: "会員専用アクセス",
    lockTitle: "ApazPlayer メンバーエリア",
    lockSubtitle:
      "ApazPlayer アプリの設定画面に表示されるメンバーコード（APZ-XXXXXX）を入力してください。",
    passwordPlaceholder: "メンバーコード（APZ-XXXXXX）",
    unlockBtn: "マイエリアへ進む",
    unlocking: "接続中…",
    lockBtn: "ロック",
    backPortal: "クライアントポータル",
    homeTab: "ホーム",
    activationTab: "有効化",
    messagesTab: "メッセージ",
    errInvalidCode: "コードが無効または期限切れです。",
    errWrongCode: "コードが正しくありません。",
    errNetwork: "ネットワークエラー。もう一度お試しください。",
  },
  zh: {
    privateBadge: "私密会员通道",
    lockTitle: "ApazPlayer 会员专区",
    lockSubtitle:
      "请输入 ApazPlayer 应用设置中显示的专属会员码（APZ-XXXXXX）。",
    passwordPlaceholder: "您的会员码（APZ-XXXXXX）",
    unlockBtn: "进入我的专区",
    unlocking: "连接中…",
    lockBtn: "锁定",
    backPortal: "客户门户",
    homeTab: "首页",
    activationTab: "激活",
    messagesTab: "消息",
    errInvalidCode: "会员码无效或已过期。",
    errWrongCode: "会员码不正确。",
    errNetwork: "网络错误，请重试。",
  },
  ru: {
    privateBadge: "Закрытый доступ участников",
    lockTitle: "Кабинет участника ApazPlayer",
    lockSubtitle:
      "Введите персональный код участника (APZ-XXXXXX), указанный в настройках приложения ApazPlayer.",
    passwordPlaceholder: "Ваш код участника (APZ-XXXXXX)",
    unlockBtn: "Войти в кабинет",
    unlocking: "Подключение…",
    lockBtn: "Выйти",
    backPortal: "Клиентский портал",
    homeTab: "Главная",
    activationTab: "Активация",
    messagesTab: "Сообщения",
    errInvalidCode: "Недействительный или просроченный код.",
    errWrongCode: "Неверный код.",
    errNetwork: "Ошибка сети. Попробуйте ещё раз.",
  },
  de: {
    privateBadge: "Privater Mitgliederzugang",
    lockTitle: "ApazPlayer Mitgliederbereich",
    lockSubtitle:
      "Gib deinen persönlichen Mitgliedscode (APZ-XXXXXX) ein, der in den Einstellungen deiner ApazPlayer-App angezeigt wird.",
    passwordPlaceholder: "Dein Mitgliedscode (APZ-XXXXXX)",
    unlockBtn: "Zugriff auf meinen Bereich",
    unlocking: "Anmeldung…",
    lockBtn: "Sperren",
    backPortal: "Kundenportal",
    homeTab: "Startseite",
    activationTab: "Aktivierung",
    messagesTab: "Nachrichten",
    errInvalidCode: "Ungültiger oder abgelaufener Code.",
    errWrongCode: "Falscher Code.",
    errNetwork: "Netzwerkfehler. Bitte versuche es erneut.",
  },
  it: {
    privateBadge: "Accesso Riservato ai Membri",
    lockTitle: "Area Membri di ApazPlayer",
    lockSubtitle:
      "Inserisci il tuo Codice Personale per i Membri (APZ-XXXXXX) visualizzato nelle Impostazioni della tua app ApazPlayer.",
    passwordPlaceholder: "Il tuo Codice per i Membri (APZ-XXXXXX)",
    unlockBtn: "Accedi alla mia area",
    unlocking: "Accesso in corso…",
    lockBtn: "Blocca",
    backPortal: "Portale Clienti",
    homeTab: "Home",
    activationTab: "Attivazione",
    messagesTab: "Messaggi",
    errInvalidCode: "Codice non valido o scaduto.",
    errWrongCode: "Codice errato.",
    errNetwork: "Errore di rete. Riprova.",
  },
  nl: {
    privateBadge: "Privé Lidmaatschap Toegang",
    lockTitle: "ApazPlayer Ledengebied",
    lockSubtitle:
      "Voer je persoonlijke Lidcode (APZ-XXXXXX) in, die wordt weergegeven in de Instellingen van je ApazPlayer-app.",
    passwordPlaceholder: "Je Lidcode (APZ-XXXXXX)",
    unlockBtn: "Toegang tot mijn gebied",
    unlocking: "Aanmelden…",
    lockBtn: "Vergrendelen",
    backPortal: "Klantenportaal",
    homeTab: "Home",
    activationTab: "Activatie",
    messagesTab: "Berichten",
    errInvalidCode: "Ongeldige of verlopen code.",
    errWrongCode: "Onjuiste code.",
    errNetwork: "Netwerkfout. Probeer het opnieuw.",
  },
  pl: {
    privateBadge: "Prywatny dostęp członkowski",
    lockTitle: "Strefa Członkowska ApazPlayer",
    lockSubtitle:
      "Wpisz swój osobisty kod członkowski (APZ-XXXXXX), widoczny w Ustawieniach aplikacji ApazPlayer.",
    passwordPlaceholder: "Twój kod członkowski (APZ-XXXXXX)",
    unlockBtn: "Wejdź do mojej strefy",
    unlocking: "Logowanie…",
    lockBtn: "Zablokuj",
    backPortal: "Portal Klienta",
    homeTab: "Start",
    activationTab: "Aktywacja",
    messagesTab: "Wiadomości",
    errInvalidCode: "Nieprawidłowy lub wygasły kod.",
    errWrongCode: "Błędny kod.",
    errNetwork: "Błąd sieci. Spróbuj ponownie.",
  },
  tr: {
    privateBadge: "Özel Üyelik Erişimi",
    lockTitle: "ApazPlayer Üye Alanı",
    lockSubtitle:
      "ApazPlayer uygulamanızın Ayarlar bölümünde görünen kişisel Üye Kodunuzu (APZ-XXXXXX) girin.",
    passwordPlaceholder: "Üye Kodunuz (APZ-XXXXXX)",
    unlockBtn: "Alanıma gir",
    unlocking: "Giriş yapılıyor…",
    lockBtn: "Kilitle",
    backPortal: "Müşteri Portalı",
    homeTab: "Ana Sayfa",
    activationTab: "Aktivasyon",
    messagesTab: "Mesajlar",
    errInvalidCode: "Geçersiz veya süresi dolmuş kod.",
    errWrongCode: "Hatalı kod.",
    errNetwork: "Ağ hatası. Tekrar deneyin.",
  },
};

export function VipCatalogClient({ initialAuthenticated }: VipCatalogClientProps) {
  const { lang } = usePanelI18n();
  const t = UI[lang] || UI.fr;

  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [mfaPendingCode, setMfaPendingCode] = useState<string | null>(null);
  const [mfaTotp, setMfaTotp] = useState("");
  const [mfaModalOpen, setMfaModalOpen] = useState(false);
  const [mfaEnabled, setMfaEnabled] = useState(false);
  const [captchaToken, setCaptchaToken] = useState("");
  const [turnstileReady, setTurnstileReady] = useState(false);
  const [pendingMagicCode, setPendingMagicCode] = useState<string | null>(null);
  const turnstileContainerRef = useRef<HTMLDivElement | null>(null);
  const turnstileWidgetIdRef = useRef<string | null>(null);
  const magicAutoSubmittedRef = useRef(false);

  const resetTurnstile = useCallback(() => {
    setCaptchaToken("");
    if (turnstileWidgetIdRef.current && window.turnstile) {
      try {
        window.turnstile.reset(turnstileWidgetIdRef.current);
      } catch {
        // ignore
      }
    }
  }, []);

  const [activeTab, setActiveTab] = useState<"home" | "activation" | "messages">("home");
  const [vipPassRevealedByChat, setVipPassRevealedByChat] = useState(false);
  const [openAiSignal, setOpenAiSignal] = useState(0);
  const [vipIntroMode, setVipIntroMode] = useState(false);
  const hasAutoScrolledToVipPassRef = useRef(false);
  const [headerHidden, setHeaderHidden] = useState(false);
  const lastScrollYRef = useRef(0);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY || 0;
      const last = lastScrollYRef.current;
      const delta = y - last;
      if (y <= 24) {
        setHeaderHidden(false);
      } else if (y > 40 && delta > 6) {
        setHeaderHidden(true);
      } else if (delta < -6) {
        setHeaderHidden(false);
      }
      if (Math.abs(delta) >= 6 || y <= 24) {
        lastScrollYRef.current = y;
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const [activationVoucherDraft, setActivationVoucherDraft] = useState<string | null>(null);
  const [externalVoucherOpenSignal, setExternalVoucherOpenSignal] = useState(0);
  const [messageDraft, setMessageDraft] = useState<{ subject: string; body: string } | null>(null);
  const [memberMe, setMemberMe] = useState<MemberMePayload | null>(null);
  const canShowVipPasses = Boolean(
    memberMe?.boutique_unlocked &&
      !memberMe?.vip_region_blocked &&
      memberMe?.vip_passes_visible !== false &&
      (memberMe?.code === "MASTER" ||
        memberMe?.device?.effective_status === "active_1y" ||
        memberMe?.device?.effective_status === "active_lifetime" ||
        memberMe?.device?.free_offer_claimed)
  );
  useEffect(() => {
    if (!memberMe?.code) return;
    if (!canShowVipPasses) {
      setVipPassRevealedByChat(false);
      return;
    }
    try {
      const saved = window.localStorage.getItem(`apaz_vip_unlocked_${memberMe.code}`);
      if (saved === "1") {
        setVipPassRevealedByChat(true);
        hasAutoScrolledToVipPassRef.current = true;
      }
    } catch {
      // ignore storage errors
    }
  }, [memberMe?.code, canShowVipPasses]);
  const scrollToVipPassSection = useCallback(() => {
    window.setTimeout(() => {
      const target =
        document.getElementById("vip-messages-catalogue") ||
        document.getElementById("member-boutique-section");
      target?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 180);
  }, []);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [seenActivationCodes, setSeenActivationCodes] = useState<number>(0);

  const availableActivationCodes =
    (memberMe?.external_voucher?.claimed && !memberMe?.external_voucher?.redeemed_at ? 1 : 0) +
    (memberMe?.pack_vouchers?.filter((v) => !v.redeemed_at).length || 0);

  const activationSeenKey = memberMe?.code
    ? `apaz_vip_seen_activation_codes:${memberMe.code}`
    : null;

  useEffect(() => {
    if (!activationSeenKey) return;
    try {
      const saved = Number(window.localStorage.getItem(activationSeenKey) || 0);
      setSeenActivationCodes(Number.isFinite(saved) && saved >= 0 ? saved : 0);
    } catch {
      setSeenActivationCodes(0);
    }
  }, [activationSeenKey]);

  useEffect(() => {
    if (!activationSeenKey || activeTab !== "activation") return;
    setSeenActivationCodes(availableActivationCodes);
    try {
      window.localStorage.setItem(activationSeenKey, String(availableActivationCodes));
    } catch {
      // ignore storage quota / privacy mode errors
    }
  }, [activationSeenKey, activeTab, availableActivationCodes]);

  const activationBadge =
    availableActivationCodes > seenActivationCodes
      ? availableActivationCodes - seenActivationCodes
      : 0;
  const [email, setEmail] = useState("");
  const [sessionVersion, setSessionVersion] = useState(0);
  const [switchingMagicCode, setSwitchingMagicCode] = useState(false);
  const switchingMagicRef = useRef(false);

  // Unified cart state (shared across Home cards, Catalogue modal, and Messages)
  const [cartItems, setCartItems] = useState<CartEntry[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [cartBusy, setCartBusy] = useState(false);
  const [cartError, setCartError] = useState<string | null>(null);

  // Interactive multilingual Catalogue modal
  const [catalogueOpen, setCatalogueOpen] = useState(false);
  const [cataloguePackCode, setCataloguePackCode] = useState<PortalMultiPackCode>("b2c_pro_20");

  function addToCart(entry: Omit<CartEntry, "quantity">) {
    setCartError(null);
    setCartItems((prev) => {
      if (entry.isLicense) {
        const withoutLicenses = prev.filter((i) => !i.isLicense);
        return [{ ...entry, quantity: 1 }, ...withoutLicenses];
      }
      const existing = prev.find((i) => i.code === entry.code);
      if (existing) {
        return prev.map((i) =>
          i.code === entry.code ? { ...i, quantity: Math.min(20, i.quantity + 1) } : i
        );
      }
      return [...prev, { ...entry, quantity: 1 }];
    });
  }

  function updateCartQty(code: PortalPlanCode, delta: number) {
    setCartItems((prev) =>
      prev
        .map((i) =>
          i.code === code ? { ...i, quantity: Math.min(20, i.quantity + delta) } : i
        )
        .filter((i) => i.quantity > 0)
    );
  }

  function removeFromCart(code: PortalPlanCode) {
    setCartItems((prev) => prev.filter((i) => i.code !== code));
  }

  function upgradeCartItemTo12m(fromCode: PortalPlanCode) {
    const raw12 = getPortalMultiPack("b2c_pro_20");
    if (!raw12) return;
    const pack12 = getLocalizedPortalMultiPack(raw12, lang);
    setCartItems((prev) => {
      const withoutOld = prev.filter((i) => i.code !== fromCode && i.code !== "b2c_pro_20");
      return [
        ...withoutOld,
        {
          code: pack12.code,
          label: pack12.shortLabel,
          subtitle: pack12.productTag,
          image: pack12.image,
          unitCents: pack12.priceCents,
          currency: pack12.currency,
          quantity: 1,
          isLicense: false,
        },
      ];
    });
  }

  async function handleMemberCartCheckout(_provider: "stripe" | "paypal", contact: CartContact) {
    if (cartItems.length === 0) return;
    trackVipEvent({
      event_name: "checkout_click",
      category: "commerce",
      label: cartItems.map((i) => i.code).join(",").slice(0, 120),
      metadata: {
        items_count: cartItems.length,
        total_cents: cartItems.reduce((sum, i) => sum + i.unitCents * i.quantity, 0),
      },
    });
    setCartBusy(true);
    setCartError(null);
    try {
      let preferredBouquet: string | undefined;
      let preferredBouquetLabel: string | undefined;
      try {
        const rawBq = window.localStorage.getItem("apaz-vip-preferred-bouquet");
        if (rawBq) {
          const parsedBq = JSON.parse(rawBq) as { value?: unknown; label?: unknown };
          if (typeof parsedBq.value === "string" && parsedBq.value.trim()) {
            preferredBouquet = parsedBq.value.trim().slice(0, 64);
          }
          if (typeof parsedBq.label === "string" && parsedBq.label.trim()) {
            preferredBouquetLabel = parsedBq.label.trim().slice(0, 120);
          }
        }
      } catch {
        // ignore storage errors
      }
      const res = await fetch("/api/vip/license-checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: cartItems.map((i) => ({ code: i.code, quantity: i.quantity })),
          contact,
          lang,
          ...(preferredBouquet ? { preferred_bouquet: preferredBouquet } : {}),
          ...(preferredBouquetLabel ? { preferred_bouquet_label: preferredBouquetLabel } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setCartError(json.error || t.errNetwork);
        return;
      }
      if (json.checkout_url) {
        window.location.href = json.checkout_url;
        return;
      }
      setCartError(t.errNetwork);
    } catch {
      setCartError(t.errNetwork);
    } finally {
      setCartBusy(false);
    }
  }

  function handleOpenCatalogue(packCode: PortalMultiPackCode = "b2c_pro_20", source?: string) {
    setCataloguePackCode(packCode);
    setCatalogueOpen(true);
    trackVipEvent({
      event_name: "catalogue_open",
      category: "catalogue",
      label: packCode,
      ...(source ? { metadata: { source } } : {}),
    });
  }

  function handleOrderFromCatalogue(packCode: PortalMultiPackCode) {
    trackVipEvent({
      event_name: "cart_add",
      category: "commerce",
      label: packCode,
      metadata: { source: "catalogue" },
    });
    const raw = getPortalMultiPack(packCode);
    if (!raw) return;
    const pack = getLocalizedPortalMultiPack(raw, lang);
    const alreadyInCart = cartItems.some((i) => i.code === pack.code);
    if (!alreadyInCart) {
      addToCart({
        code: pack.code,
        label: pack.shortLabel,
        subtitle: pack.productTag,
        image: pack.image,
        unitCents: pack.priceCents,
        currency: pack.currency,
        isLicense: false,
      });
    }
    setCatalogueOpen(false);
    setCartOpen(true);
    trackVipEvent({
      event_name: "cart_open",
      category: "commerce",
      label: pack.code,
      metadata: { source: "catalogue" },
    });
  }

  // Track active session duration & page views on /vip
  useEffect(() => {
    return startVipSessionTracker(initialAuthenticated ? "vip_member" : "vip_gate");
  }, [initialAuthenticated]);

  // Magic link ?code=APZ-XXXXXX — ALWAYS authenticate and bind the scanned device,
  // even if the browser already has a super_admin session or a previous device's VIP cookie.
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const qEmail = params.get("email")?.trim();
      if (qEmail && !email) {
        setEmail(qEmail);
      }
      if (params.get("tab") === "messages") {
        setActiveTab("messages");
      } else if (params.get("tab") === "activation") {
        setActiveTab("activation");
      }

      const magicCode = params.get("code")?.trim();
      if (magicCode) {
        // Pre-fill code and wait for Cloudflare Turnstile verification before calling /api/vip/auth
        setAuthenticated(false);
        setMemberMe(null);
        setEmail(qEmail || "");
        setUnreadMessages(0);
        setCartItems([]);
        setMessageDraft(null);
        setPassword(magicCode);
        setPendingMagicCode(magicCode);
        magicAutoSubmittedRef.current = false;
        params.delete("code");
        const nextQs = params.toString();
        window.history.replaceState({}, "", `/vip${nextQs ? `?${nextQs}` : ""}`);
      }
    } catch {
      // ignore
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load Cloudflare Turnstile script when unauthenticated
  useEffect(() => {
    if (authenticated) return;
    if (!TURNSTILE_SITE_KEY) {
      setTurnstileReady(true);
      return;
    }
    if (window.turnstile) {
      setTurnstileReady(true);
      return;
    }
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src*="challenges.cloudflare.com/turnstile/v0/api.js"]'
    );
    if (existing) {
      const check = window.setInterval(() => {
        if (window.turnstile) {
          setTurnstileReady(true);
          window.clearInterval(check);
        }
      }, 150);
      return () => window.clearInterval(check);
    }
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.defer = true;
    script.onload = () => setTurnstileReady(true);
    document.head.appendChild(script);
  }, [authenticated]);

  // Render Turnstile widget on the login screen
  useEffect(() => {
    if (authenticated || !TURNSTILE_SITE_KEY || !turnstileReady) return;
    const container = turnstileContainerRef.current;
    if (!container || !window.turnstile || turnstileWidgetIdRef.current) return;

    const widgetId = window.turnstile.render(container, {
      sitekey: TURNSTILE_SITE_KEY,
      theme: "dark",
      callback: (token: string) => {
        setCaptchaToken(token);
        setAuthError(null);
      },
      "expired-callback": () => setCaptchaToken(""),
      "error-callback": () => setCaptchaToken(""),
    });
    turnstileWidgetIdRef.current = widgetId;

    return () => {
      if (turnstileWidgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(turnstileWidgetIdRef.current);
        } catch {
          // ignore
        }
      }
      turnstileWidgetIdRef.current = null;
    };
  }, [authenticated, turnstileReady]);

  const stripeReturnTrackedRef = useRef(false);

  // Track Stripe Checkout return (?canceled=1 or ?paid=1) once per load
  useEffect(() => {
    if (stripeReturnTrackedRef.current) return;
    stripeReturnTrackedRef.current = true;
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("canceled") === "1") {
        trackVipEvent({
          event_name: "checkout_canceled",
          category: "commerce",
          label: "stripe_return_canceled",
        });
      } else if (params.get("paid") === "1") {
        trackVipEvent({
          event_name: "checkout_paid",
          category: "commerce",
          label: "stripe_return_paid",
        });
      }
    } catch {
      // ignore URL parsing errors
    }
  }, []);

  // Auto-submit magic link (?code=APZ-XXXXXX) once Turnstile passes
  useEffect(() => {
    if (!pendingMagicCode || authenticated || magicAutoSubmittedRef.current) return;
    if (TURNSTILE_SITE_KEY && !captchaToken) return;
    magicAutoSubmittedRef.current = true;
    switchingMagicRef.current = true;
    setSwitchingMagicCode(true);
    setAuthLoading(true);
    fetch("/api/vip/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: pendingMagicCode,
        captcha_token: captchaToken || "dev-bypass",
      }),
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.authenticated) {
          trackVipEvent({
            event_name: "vip_login_success",
            category: "auth",
            label: "qr_magic",
          });
          setAuthenticated(true);
          setMfaPendingCode(null);
          setMfaTotp("");
          setPendingMagicCode(null);
          setPassword("");
          setSessionVersion((v) => v + 1);
        } else if (data.mfa_required) {
          setAuthenticated(false);
          setMfaPendingCode(pendingMagicCode);
          setMfaTotp("");
          setPendingMagicCode(null);
          setAuthError(null);
          resetTurnstile();
        } else {
          setAuthenticated(false);
          setPendingMagicCode(null);
          setAuthError(data.error || t.errInvalidCode);
          resetTurnstile();
        }
      })
      .catch(() => {
        setAuthenticated(false);
        setPendingMagicCode(null);
        setAuthError(t.errNetwork);
        resetTurnstile();
      })
      .finally(() => {
        switchingMagicRef.current = false;
        setAuthLoading(false);
        setSwitchingMagicCode(false);
      });
  }, [pendingMagicCode, captchaToken, authenticated, resetTurnstile, t.errInvalidCode, t.errNetwork]);

  // Fetch member summary (linked device, unread messages) once authenticated
  useEffect(() => {
    if (switchingMagicCode || switchingMagicRef.current) return;
    if (!authenticated) {
      setMemberMe(null);
      setUnreadMessages(0);
      setEmail("");
      setMfaEnabled(false);
      setCartItems([]);
      setMessageDraft(null);
      return;
    }
    let cancelled = false;
    fetch("/api/vip/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: MemberMePayload | null) => {
        if (cancelled || !data) return;
        setMemberMe(data);
        setUnreadMessages(data.unread_messages || 0);
        setMfaEnabled(Boolean(data.mfa_enabled));
        setEmail(data.contact?.email || data.customer_email || "");
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [authenticated, sessionVersion, switchingMagicCode]);

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    if (TURNSTILE_SITE_KEY && !captchaToken) {
      setAuthError(
        lang === "fr"
          ? "Veuillez valider la vérification anti-robot."
          : "Please complete the anti-bot verification."
      );
      return;
    }
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await fetch("/api/vip/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          mfaPendingCode
            ? {
                code: mfaPendingCode,
                totp_code: mfaTotp.replace(/\s+/g, ""),
                captcha_token: captchaToken || "dev-bypass",
              }
            : {
                password,
                captcha_token: captchaToken || "dev-bypass",
              }
        ),
      });
      const data = await res.json();
      if (data.mfa_required && !data.authenticated) {
        if (!mfaPendingCode) {
          setMfaPendingCode(password.trim());
          setMfaTotp("");
        }
        resetTurnstile();
        if (!res.ok && data.error) {
          setAuthError(data.error);
        }
      } else if (!res.ok) {
        setAuthError(data.error || t.errWrongCode);
        resetTurnstile();
      } else {
        trackVipEvent({
          event_name: "vip_login_success",
          category: "auth",
          label: mfaPendingCode ? "mfa_code" : "code",
        });
        setMemberMe(null);
        setEmail("");
        setUnreadMessages(0);
        setCartItems([]);
        setMessageDraft(null);
        setAuthenticated(true);
        setPassword("");
        setMfaPendingCode(null);
        setMfaTotp("");
        setPendingMagicCode(null);
        setCaptchaToken("");
        setSessionVersion((v) => v + 1);
      }
    } catch {
      setAuthError(t.errNetwork);
      resetTurnstile();
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleLock() {
    trackVipEvent({ event_name: "vip_logout", category: "auth", label: "manual" });
    try {
      await fetch("/api/vip/auth", { method: "DELETE" });
    } catch {
      // ignore
    }
    setMemberMe(null);
    setEmail("");
    setUnreadMessages(0);
    setMfaEnabled(false);
    setCartItems([]);
    setMessageDraft(null);
    setActiveTab("home");
    setAuthenticated(false);
  }

  // Only offer the free 1-year app license bonus if the member's device does NOT already have an active license
  const eligibleForFree1yLicense = Boolean(
    memberMe?.device &&
      memberMe.device.effective_status !== "active_1y" &&
      memberMe.device.effective_status !== "active_lifetime"
  );

  // ==================== PASSWORD GATE ====================
  if (!authenticated) {
    return (
      <div
        data-no-i18n
        className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-5 py-10"
      >
        <VipChristmasSnow />

        {/* Ambient radial light behind hero */}
        <div
          aria-hidden="true"
          className="pointer-events-none fixed left-1/2 top-1/3 h-[380px] w-[380px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-sky-500/15 blur-[110px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none fixed left-1/2 top-1/2 h-[260px] w-[260px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-400/10 blur-[95px]"
        />

        {/* Compact top bar with language switcher */}
        <div className="fixed right-4 top-4 z-30 sm:right-6 sm:top-6">
          <LanguageSwitcher />
        </div>

        {/* Glowing Apaz Bird Hero */}
        <div className="relative z-10 flex flex-col items-center text-center">
          <Link href="/" className="group relative flex items-center justify-center">
            <span
              aria-hidden="true"
              className="absolute h-28 w-28 animate-pulse rounded-full bg-gradient-to-tr from-sky-400/40 via-cyan-300/30 to-emerald-400/35 blur-2xl transition duration-700 group-hover:scale-110"
            />
            <span
              aria-hidden="true"
              className="absolute h-[88px] w-[88px] rounded-full border border-sky-300/25 bg-gradient-to-b from-white/[0.08] to-white/[0.02] shadow-[0_0_40px_-6px_rgba(56,189,248,0.55),inset_0_1px_0_rgba(255,255,255,0.22)] backdrop-blur-xl"
            />
            <img
              src="/apaz-bird.svg"
              alt="ApazPlayer"
              className="relative h-12 w-14 drop-shadow-[0_0_18px_rgba(56,189,248,0.85)] transition duration-500 group-hover:scale-105"
            />
          </Link>

          <h1 className="mt-6 text-2xl font-bold tracking-tight sm:text-3xl" dir="ltr">
            <span className="text-white">Apaz</span>
            <span className="bg-gradient-to-r from-sky-300 via-cyan-200 to-emerald-300 bg-clip-text font-semibold text-transparent">
              Player
            </span>
          </h1>

          <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.05] px-3 py-1 text-[11px] font-medium tracking-wide text-[#c5d9e8] backdrop-blur-md">
            <ShieldCheck className="h-3.5 w-3.5 text-amber-300" />
            <span>{t.privateBadge}</span>
          </div>
        </div>

        {/* Sleek glass card */}
        <div className="relative z-10 mt-7 w-full max-w-sm rounded-[28px] border border-white/[0.11] bg-gradient-to-b from-white/[0.06] to-white/[0.02] p-5 shadow-[0_24px_70px_-25px_rgba(0,0,0,0.9),0_0_40px_-20px_rgba(56,189,248,0.25)] backdrop-blur-2xl sm:p-6">
          <form onSubmit={handleUnlock} className="space-y-4">
            {mfaPendingCode ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 rounded-2xl border border-amber-300/20 bg-amber-300/[0.07] px-3.5 py-2.5 text-xs text-amber-100">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-amber-300" />
                    Google Authenticator (2FA)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setMfaPendingCode(null);
                      setMfaTotp("");
                      setAuthError(null);
                    }}
                    className="text-[11px] font-semibold text-white/80 underline underline-offset-2 hover:text-white"
                  >
                    {lang === "fr" ? "Changer de code" : "Change code"}
                  </button>
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={7}
                  value={mfaTotp}
                  onChange={(e) => setMfaTotp(e.target.value.replace(/[^\d\s]/g, ""))}
                  placeholder="000 000"
                  autoFocus
                  required
                  dir="ltr"
                  className="mac-mono w-full rounded-2xl border border-white/15 bg-black/40 py-3.5 text-center text-2xl tracking-[0.3em] text-white placeholder:text-[#5d6b85] outline-none transition focus:border-amber-300/60"
                />
              </div>
            ) : (
              <div className="relative">
                <KeyRound className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-sky-300/75" />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="APZ-XXXXXX"
                  autoFocus
                  required
                  dir="ltr"
                  className="mac-mono w-full rounded-2xl border border-white/15 bg-black/40 py-3.5 pl-11 pr-11 text-[16px] tracking-[0.06em] text-white placeholder:text-[#667794] outline-none transition focus:border-sky-300/60 focus:bg-black/55 focus:shadow-[0_0_0_3px_rgba(56,189,248,0.14)] sm:text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#8e9bb5] transition hover:text-white"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            )}

            {TURNSTILE_SITE_KEY && (
              <div className="flex min-h-[65px] flex-col items-center justify-center">
                {!turnstileReady && (
                  <div className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-black/25 px-3.5 py-2.5 text-xs text-[#8e9bb5]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-sky-300" />
                    <span>{lang === "fr" ? "Chargement…" : "Loading…"}</span>
                  </div>
                )}
                <div ref={turnstileContainerRef} />
              </div>
            )}

            {authError && (
              <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-200">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={
                authLoading ||
                (Boolean(TURNSTILE_SITE_KEY) && !captchaToken) ||
                (mfaPendingCode ? mfaTotp.replace(/\s+/g, "").length !== 6 : !password.trim())
              }
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-sky-400 via-cyan-300 to-emerald-300 py-3.5 text-sm font-bold text-[#03131d] shadow-[0_12px_32px_-10px_rgba(56,189,248,0.65)] transition hover:scale-[1.01] hover:brightness-105 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
            >
              <span>{authLoading ? t.unlocking : t.unlockBtn}</span>
              <ArrowRight className="h-4 w-4 rtl:rotate-180" />
            </button>
          </form>
        </div>
      </div>
    );
  }

  // ==================== UNLOCKED MEMBER AREA ====================
  return (
    <div data-no-i18n className="min-h-screen pb-24">
      <VipChristmasSnow />
      <header
        className={`sticky top-0 z-40 border-b border-white/[0.08] bg-[#02050d]/85 backdrop-blur-2xl transition-[opacity,transform] duration-300 ease-out will-change-[opacity,transform] ${
          headerHidden
            ? "pointer-events-none -translate-y-full opacity-0"
            : "translate-y-0 opacity-100"
        }`}
      >
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-3 sm:gap-3 sm:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              href="/"
              className="flex shrink-0 items-center gap-2 text-[15px] font-bold tracking-tight sm:text-lg"
            >
              <img src="/apaz-bird.svg" alt="ApazPlayer" className="h-6 w-7 sm:h-7 sm:w-8" />
              <span dir="ltr">
                <span className="font-extrabold text-white">Apaz</span>
                <span className="font-normal text-[#c5d9e8]">Player</span>
              </span>
            </Link>
            <span className="hidden items-center gap-1 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[11px] font-medium text-[#8e9bb5] sm:inline-flex">
              <Lock className="h-3 w-3 shrink-0 text-amber-300" />
              VIP
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <LanguageSwitcher />
            {memberMe?.device && (
              <button
                type="button"
                onClick={() => setMfaModalOpen(true)}
                title="Google 2FA"
                className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition sm:h-auto sm:px-3 sm:py-1.5 ${
                  mfaEnabled
                    ? "border-emerald-400/30 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                    : "border-white/10 bg-white/[0.04] text-[#c5d9e8] hover:bg-white/[0.1] hover:text-white"
                }`}
              >
                <Shield className="h-3.5 w-3.5" />
                <span>2FA</span>
              </button>
            )}
            <button
              type="button"
              onClick={async () => {
                try {
                  await fetch("/api/vip/portal-handoff", { method: "POST" });
                } catch {
                  // fall back to /portal directly
                }
                window.location.href = "/portal";
              }}
              className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs font-medium text-[#c5d9e8] transition hover:bg-white/[0.1] hover:text-white sm:inline-flex"
            >
              <Tv className="h-3.5 w-3.5 text-[#7dede5]" />
              {t.backPortal}
            </button>
            <button
              type="button"
              onClick={handleLock}
              aria-label={t.lockBtn}
              title={t.lockBtn}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-xs font-medium text-[#c5d9e8] transition hover:bg-white/[0.1] hover:text-white sm:h-auto sm:w-auto sm:gap-1.5 sm:px-3.5 sm:py-1.5"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.lockBtn}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pt-6 sm:px-8 sm:pt-10">
        <div className="mb-6 flex justify-center sm:mb-8">
          <nav
            aria-label="Member navigation"
            className="grid w-full grid-cols-3 gap-1 rounded-2xl border border-white/[0.08] bg-black/30 p-1 backdrop-blur-xl sm:inline-flex sm:w-auto"
          >
            {(
              [
                {
                  id: "home" as const,
                  icon: Home,
                  label: t.homeTab,
                  badge: 0,
                  badgeTone: "amber" as const,
                },
                {
                  id: "activation" as const,
                  icon: KeyRound,
                  label: t.activationTab,
                  badge: activationBadge,
                  badgeTone: "cyan" as const,
                },
                {
                  id: "messages" as const,
                  icon: MessageSquare,
                  label: t.messagesTab,
                  badge: unreadMessages,
                  badgeTone: "amber" as const,
                },
              ]
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    trackVipEvent({
                      event_name: "tab_change",
                      category: "navigation",
                      label: tab.id,
                    });
                  }}
                  className={`relative flex min-w-0 items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-medium transition sm:gap-2 sm:whitespace-nowrap sm:px-4 ${
                    active
                      ? "bg-white/[0.14] text-white shadow-sm"
                      : "text-[#8e9bb5] hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                  {tab.badge > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                        tab.badgeTone === "cyan"
                          ? "bg-cyan-300 text-[#02101f]"
                          : "bg-amber-400 text-[#140e02]"
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {activeTab === "home" && (
          <MemberHomeTab
            key={`home:${memberMe?.code || "loading"}`}
            lang={lang}
            me={memberMe}
            hideBoutiqueSection
            cartItems={cartItems}
            onAddToCart={addToCart}
            onOpenCart={() => setCartOpen(true)}
            onOpenCatalogue={handleOpenCatalogue}
            onDeviceLinked={() => setSessionVersion((v) => v + 1)}
            externalVoucherOpenSignal={externalVoucherOpenSignal}
            onInterceptBoutiqueOpen={
              canShowVipPasses
                ? undefined
                : () => {
                    setVipIntroMode(true);
                    setOpenAiSignal((n) => n + 1);
                    setActiveTab("messages");
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }
            }
            onOpenActivation={(voucherCode) => {
              if (voucherCode) setActivationVoucherDraft(voucherCode);
              setActiveTab("activation");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onOpenMessages={(draft) => {
              if (draft) setMessageDraft(draft);
              setActiveTab("messages");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        )}

        {activeTab === "activation" && (
          <VipActivationTab
            key={`activation:${memberMe?.code || "loading"}`}
            lang={lang}
            me={memberMe}
            initialVoucherCode={activationVoucherDraft}
            onVoucherConsumed={() => setActivationVoucherDraft(null)}
            onActivated={() => setSessionVersion((v) => v + 1)}
            onOpenMessages={() => {
              setActiveTab("messages");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onGoClaimVoucher={() => {
              setActiveTab("home");
              setExternalVoucherOpenSignal((n) => n + 1);
              window.setTimeout(() => {
                document
                  .getElementById("vip-multiscreen-card")
                  ?.scrollIntoView({ behavior: "smooth", block: "center" });
              }, 80);
            }}
            onOpenCatalog={() => {
              setActiveTab("home");
              window.setTimeout(() => {
                document
                  .getElementById("member-boutique-section")
                  ?.scrollIntoView({ behavior: "smooth", block: "start" });
              }, 80);
            }}
          />
        )}

        {activeTab === "messages" && (
          <>
          <MemberMessagesTab
            key={`messages:${memberMe?.code || "loading"}`}
            lang={lang}
            boutiqueUnlocked={canShowVipPasses}
            refundEligible={Boolean(memberMe?.has_paid_purchase)}
            openAiSignal={openAiSignal}
            vipIntroMode={vipIntroMode}
            onOpenCatalogue={
              canShowVipPasses
                ? () => handleOpenCatalogue("b2c_pro_20", "free_trial_message_cta")
                : undefined
            }
            onRevealVipPass={() => {
              if (!canShowVipPasses) return;
              setVipPassRevealedByChat(true);
              if (memberMe?.code) {
                try {
                  window.localStorage.setItem(`apaz_vip_unlocked_${memberMe.code}`, "1");
                } catch {
                  // ignore storage errors
                }
              }
              if (!hasAutoScrolledToVipPassRef.current) {
                hasAutoScrolledToVipPassRef.current = true;
                scrollToVipPassSection();
              }
            }}
            defaultName={memberMe?.contact?.name || ""}
            defaultEmail={memberMe?.contact?.email || memberMe?.customer_email || ""}
            defaultPhone={memberMe?.contact?.phone || ""}
            initialDraft={messageDraft}
            onDraftConsumed={() => setMessageDraft(null)}
            onUnreadChanged={setUnreadMessages}
            onContactSaved={(saved) => {
              if (saved.email) setEmail(saved.email);
              setMemberMe((prev) =>
                prev
                  ? {
                      ...prev,
                      contact: {
                        email: saved.email || prev.contact?.email || null,
                        phone: saved.phone || prev.contact?.phone || null,
                        name: prev.contact?.name || null,
                      },
                    }
                  : prev
              );
            }}
          />
          {canShowVipPasses && (
            <div id="vip-messages-catalogue" className="mt-5 scroll-mt-8">
              <VipCatalogueSpotlightTeaser
                lang={lang}
                onOpen={() => handleOpenCatalogue("b2c_pro_20", "spotlight_teaser")}
              />
            </div>
          )}
          </>
        )}
      </main>

      <VipCatalogueModal
        open={catalogueOpen}
        lang={lang}
        countryCode={memberMe?.visitor_country || memberMe?.device?.country_code || null}
        initialPackCode={cataloguePackCode}
        cartItems={cartItems}
        eligibleForFree1yLicense={eligibleForFree1yLicense}
        onClose={() => setCatalogueOpen(false)}
        onOrderPack={handleOrderFromCatalogue}
        onAskQuestion={(draft) => {
          setCatalogueOpen(false);
          setMessageDraft(draft);
          setActiveTab("messages");
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      />

      <VipMfaModal
        open={mfaModalOpen}
        lang={lang}
        onClose={() => setMfaModalOpen(false)}
        onStatusChange={(next) => setMfaEnabled(next)}
      />

      <VipUpdateModal lang={lang} device={memberMe?.device} />

      <PortalCartDrawer
        key={`cart:${memberMe?.code || "loading"}`}
        lang={lang}
        items={cartItems}
        open={cartOpen}
        onOpenChange={setCartOpen}
        onUpdateQty={updateCartQty}
        onRemove={removeFromCart}
        onUpgradeTo12m={upgradeCartItemTo12m}
        onClear={() => setCartItems([])}
        onCheckout={handleMemberCartCheckout}
        busy={cartBusy}
        error={cartError}
        stripeEnabled={true}
        paypalEnabled={false}
        eligibleForFree1yLicense={eligibleForFree1yLicense}
        licenseCreditCents={
          memberMe?.license_credit?.eligible ? memberMe.license_credit.amount_cents : 0
        }
        hidePill={catalogueOpen}
        countryCode={memberMe?.visitor_country || memberMe?.device?.country_code || null}
        initialContact={{
          name: memberMe?.contact?.name || "",
          email: memberMe?.contact?.email || memberMe?.customer_email || "",
          phone: memberMe?.contact?.phone || "",
        }}
      />
    </div>
  );
}

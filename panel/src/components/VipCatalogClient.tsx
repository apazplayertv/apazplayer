"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Home,
  KeyRound,
  Lock,
  LogOut,
  MessageSquare,
  ShieldCheck,
  Tv,
} from "lucide-react";
import { LanguageSwitcher, usePanelI18n } from "@/components/PanelI18nProvider";
import {
  MemberHomeTab,
  MemberMessagesTab,
  type MemberMePayload,
} from "@/components/VipMemberHub";
import type { PanelLang } from "@/lib/i18n";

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
    messagesTab: "Messagerie",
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
    messagesTab: "Mensajería",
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
    messagesTab: "Сообщения",
    errInvalidCode: "Недействительный или просроченный код.",
    errWrongCode: "Неверный код.",
    errNetwork: "Ошибка сети. Попробуйте ещё раз.",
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

  const [activeTab, setActiveTab] = useState<"home" | "messages">("home");
  const [messageDraft, setMessageDraft] = useState<{ subject: string; body: string } | null>(null);
  const [memberMe, setMemberMe] = useState<MemberMePayload | null>(null);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [email, setEmail] = useState("");
  const [sessionVersion, setSessionVersion] = useState(0);

  // Magic link ?code=APZ-XXXXXX — ALWAYS authenticate and bind the scanned device,
  // even if the browser already has a super_admin session or a previous device's VIP cookie.
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const qEmail = params.get("email")?.trim();
      if (qEmail && !email) {
        setEmail(qEmail);
      }

      const magicCode = params.get("code")?.trim();
      if (magicCode) {
        setAuthLoading(true);
        fetch("/api/vip/auth", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: magicCode }),
        })
          .then(async (res) => {
            const data = await res.json();
            if (res.ok && data.authenticated) {
              setAuthenticated(true);
              setSessionVersion((v) => v + 1);
              params.delete("code");
              const nextQs = params.toString();
              window.history.replaceState({}, "", `/vip${nextQs ? `?${nextQs}` : ""}`);
            } else if (!authenticated) {
              setAuthError(data.error || t.errInvalidCode);
            }
          })
          .catch(() => {
            if (!authenticated) setAuthError(t.errNetwork);
          })
          .finally(() => setAuthLoading(false));
      }
    } catch {
      // ignore
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fetch member summary (linked device, unread messages) once authenticated
  useEffect(() => {
    if (!authenticated) {
      setMemberMe(null);
      setUnreadMessages(0);
      return;
    }
    fetch("/api/vip/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: MemberMePayload | null) => {
        if (!data) return;
        setMemberMe(data);
        setUnreadMessages(data.unread_messages || 0);
        if (data.customer_email && !email) {
          setEmail(data.customer_email);
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authenticated, sessionVersion]);

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await fetch("/api/vip/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || t.errWrongCode);
      } else {
        setAuthenticated(true);
        setPassword("");
      }
    } catch {
      setAuthError(t.errNetwork);
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleLock() {
    try {
      await fetch("/api/vip/auth", { method: "DELETE" });
    } catch {
      // ignore
    }
    setAuthenticated(false);
  }

  // ==================== PASSWORD GATE ====================
  if (!authenticated) {
    return (
      <div data-no-i18n className="flex min-h-screen flex-col items-center justify-center px-5 py-12">
        <div className="mb-8 flex items-center gap-3">
          <Link href="/" className="flex items-center gap-2 text-lg font-bold tracking-tight">
            <img src="/apaz-bird.svg" alt="ApazPlayer" className="h-7 w-8" />
            <span dir="ltr">
              <span className="font-extrabold text-white">Apaz</span>
              <span className="font-normal text-[#c5d9e8]">Player</span>
            </span>
          </Link>
          <LanguageSwitcher />
        </div>

        <div className="w-full max-w-md text-center">
          <div className="inline-flex items-center gap-1.5 text-xs font-medium tracking-wide text-[#8e9bb5]">
            <ShieldCheck className="h-3.5 w-3.5 text-amber-300" />
            <span>{t.privateBadge}</span>
          </div>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            {t.lockTitle}
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[#8e9bb5]">{t.lockSubtitle}</p>
        </div>

        <div className="mt-8 w-full max-w-md rounded-[28px] border border-white/[0.09] bg-white/[0.03] p-6 backdrop-blur-2xl sm:p-8">
          <form onSubmit={handleUnlock} className="space-y-4">
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6e7e99]" />
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t.passwordPlaceholder}
                autoFocus
                required
                dir="ltr"
                className="mac-mono w-full rounded-2xl border border-white/12 bg-black/30 py-3.5 pl-11 pr-11 text-[16px] text-white placeholder:text-[#5d6b85] outline-none transition focus:border-white/30 focus:bg-black/45 sm:text-sm"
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

            {authError && (
              <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-200">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading || !password.trim()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-white py-3.5 text-sm font-semibold text-[#060911] transition hover:bg-white/90 active:scale-[0.99] disabled:opacity-50"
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
      <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#02050d]/85 backdrop-blur-2xl">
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
            <Link
              href={memberMe?.device?.portal_url || "/portal"}
              className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs font-medium text-[#c5d9e8] transition hover:bg-white/[0.1] hover:text-white sm:inline-flex"
            >
              <Tv className="h-3.5 w-3.5 text-[#7dede5]" />
              {t.backPortal}
            </Link>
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
        <div className="mb-6 flex justify-center sm:mb-8 sm:justify-start">
          <nav
            aria-label="Member navigation"
            className="grid w-full grid-cols-2 gap-1 rounded-2xl border border-white/[0.08] bg-black/30 p-1 backdrop-blur-xl sm:inline-flex sm:w-auto"
          >
            {(
              [
                {
                  id: "home" as const,
                  icon: Home,
                  label: t.homeTab,
                  badge: 0,
                },
                {
                  id: "messages" as const,
                  icon: MessageSquare,
                  label: t.messagesTab,
                  badge: unreadMessages,
                },
              ]
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative flex min-w-0 items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-medium transition sm:whitespace-nowrap ${
                    active
                      ? "bg-white/[0.14] text-white shadow-sm"
                      : "text-[#8e9bb5] hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                  {tab.badge > 0 && (
                    <span className="rounded-full bg-amber-400 px-1.5 py-0.5 text-[10px] font-bold text-[#140e02]">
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
            lang={lang}
            me={memberMe}
            onDeviceLinked={() => setSessionVersion((v) => v + 1)}
            onOpenMessages={(draft) => {
              if (draft) setMessageDraft(draft);
              setActiveTab("messages");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        )}

        {activeTab === "messages" && (
          <MemberMessagesTab
            lang={lang}
            defaultEmail={email || memberMe?.customer_email || ""}
            initialDraft={messageDraft}
            onDraftConsumed={() => setMessageDraft(null)}
            onUnreadChanged={setUnreadMessages}
          />
        )}
      </main>
    </div>
  );
}

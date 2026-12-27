"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Crown, HelpCircle, LogOut, Menu, Pin, PinOff, Shield, Tv, Users, X } from "lucide-react";
import { LanguageSwitcher, usePanelI18n } from "@/components/PanelI18nProvider";
import type { PanelLang } from "@/lib/i18n";

const PIN_STORAGE_KEY = "apaz-panel-header-pinned";

const HEADER_COPY: Record<
  PanelLang,
  {
    portal: string;
    member: string;
    support: string;
    reseller: string;
    admin: string;
    logout: string;
    pin: string;
    unpin: string;
    reveal: string;
    menu: string;
    close: string;
  }
> = {
  fr: {
    portal: "Activer",
    member: "Membre",
    support: "Support",
    reseller: "Revendeurs",
    admin: "Super-Admin",
    logout: "Déconnexion",
    pin: "Épingler la barre de menu",
    unpin: "Masquer automatiquement la barre",
    reveal: "Afficher la barre de menu",
    menu: "Menu",
    close: "Fermer",
  },
  en: {
    portal: "Activate",
    member: "Member",
    support: "Support",
    reseller: "Resellers",
    admin: "Super-Admin",
    logout: "Sign out",
    pin: "Pin menu bar",
    unpin: "Auto-hide menu bar",
    reveal: "Show menu bar",
    menu: "Menu",
    close: "Close",
  },
  es: {
    portal: "Activar",
    member: "Miembro",
    support: "Soporte",
    reseller: "Revendedores",
    admin: "Super-Admin",
    logout: "Cerrar sesión",
    pin: "Fijar barra de menú",
    unpin: "Ocultar automáticamente la barra",
    reveal: "Mostrar barra de menú",
    menu: "Menú",
    close: "Cerrar",
  },
  pt: {
    portal: "Ativar",
    member: "Membro",
    support: "Suporte",
    reseller: "Revendedores",
    admin: "Super-Admin",
    logout: "Sair",
    pin: "Fixar barra de menu",
    unpin: "Ocultar automaticamente a barra",
    reveal: "Mostrar barra de menu",
    menu: "Menu",
    close: "Fechar",
  },
  ar: {
    portal: "تفعيل",
    member: "العضو",
    support: "الدعم",
    reseller: "الموزعون",
    admin: "الإدارة",
    logout: "تسجيل الخروج",
    pin: "تثبيت شريط القائمة",
    unpin: "إخفاء شريط القائمة تلقائياً",
    reveal: "إظهار شريط القائمة",
    menu: "القائمة",
    close: "إغلاق",
  },
  ja: {
    portal: "有効化",
    member: "メンバー",
    support: "サポート",
    reseller: "販売代理店",
    admin: "管理者",
    logout: "ログアウト",
    pin: "メニューバーを固定",
    unpin: "メニューバーを自動非表示",
    reveal: "メニューバーを表示",
    menu: "メニュー",
    close: "閉じる",
  },
  zh: {
    portal: "激活",
    member: "会员",
    support: "支持",
    reseller: "经销商",
    admin: "超级管理员",
    logout: "退出登录",
    pin: "固定菜单栏",
    unpin: "自动隐藏菜单栏",
    reveal: "显示菜单栏",
    menu: "菜单",
    close: "关闭",
  },
  ru: {
    portal: "Активация",
    member: "Кабинет",
    support: "Поддержка",
    reseller: "Реселлерам",
    admin: "Супер-админ",
    logout: "Выйти",
    pin: "Закрепить меню",
    unpin: "Автоскрытие меню",
    reveal: "Показать меню",
    menu: "Меню",
    close: "Закрыть",
  },
  de: {
    portal: "Aktivieren",
    member: "Mitglied",
    support: "Support",
    reseller: "Wiederverkäufer",
    admin: "Super-Admin",
    logout: "Abmelden",
    pin: "Menüleiste anheften",
    unpin: "Menüleiste automatisch ausblenden",
    reveal: "Menüleiste anzeigen",
    menu: "Menü",
    close: "Schließen",
  },
  it: {
    portal: "Attiva",
    member: "Membro",
    support: "Supporto",
    reseller: "Rivenditori",
    admin: "Super-Admin",
    logout: "Disconnetti",
    pin: "Fissa barra dei menu",
    unpin: "Nascondi automaticamente la barra",
    reveal: "Mostra barra dei menu",
    menu: "Menu",
    close: "Chiudi",
  },
  nl: {
    portal: "Activeren",
    member: "Lid",
    support: "Support",
    reseller: "Resellers",
    admin: "Super-Admin",
    logout: "Uitloggen",
    pin: "Menubalk vastzetten",
    unpin: "Menubalk automatisch verbergen",
    reveal: "Menubalk tonen",
    menu: "Menu",
    close: "Sluiten",
  },
  pl: {
    portal: "Aktywuj",
    member: "Członek",
    support: "Pomoc",
    reseller: "Partnerzy",
    admin: "Super-Admin",
    logout: "Wyloguj",
    pin: "Przypnij pasek menu",
    unpin: "Automatycznie ukrywaj pasek",
    reveal: "Pokaż pasek menu",
    menu: "Menu",
    close: "Zamknij",
  },
  tr: {
    portal: "Etkinleştir",
    member: "Üye",
    support: "Destek",
    reseller: "Bayiler",
    admin: "Süper Yönetici",
    logout: "Çıkış",
    pin: "Menü çubuğunu sabitle",
    unpin: "Menü çubuğunu otomatik gizle",
    reveal: "Menü çubuğunu göster",
    menu: "Menü",
    close: "Kapat",
  },
};

interface BrandHeaderProps {
  rightSlot?: React.ReactNode;
  onLogout?: () => void;
  userLabel?: string;
  showAdminNav?: boolean;
  /** Auto-hide on desktop hover devices (>=1024px with mouse); always usable on touch/mobile. */
  autoHideOnDesktop?: boolean;
}

export function BrandHeader({
  rightSlot,
  onLogout,
  userLabel,
  showAdminNav = false,
  autoHideOnDesktop = false,
}: BrandHeaderProps) {
  const pathname = usePathname();
  const { lang } = usePanelI18n();
  const copy = HEADER_COPY[lang] || HEADER_COPY.fr;
  const isAdminRoute = pathname.startsWith("/admin");
  const logoSrc = isAdminRoute ? "/apaz-bird-gold.svg" : "/apaz-bird.svg";
  const langSuffix = `?lang=${lang}`;
  const memberHref = `/vip${langSuffix}`;
  const supportHref = `/support${langSuffix}`;

  const [hiddenOnMobile, setHiddenOnMobile] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const lastScrollYRef = useRef(0);

  // Desktop hover-reveal state (never enabled on touch / tablet / mobile)
  const [supportsHoverReveal, setSupportsHoverReveal] = useState(false);
  const [isPinned, setIsPinned] = useState(false);
  const [isRevealed, setIsRevealed] = useState(false);
  const [isFocusInside, setIsFocusInside] = useState(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const revealHeader = useCallback(() => {
    clearCloseTimer();
    setIsRevealed(true);
  }, [clearCloseTimer]);

  const scheduleHideHeader = useCallback(() => {
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      setIsRevealed(false);
    }, 260);
  }, [clearCloseTimer]);

  useEffect(() => {
    return () => clearCloseTimer();
  }, [clearCloseTimer]);

  useEffect(() => {
    if (!autoHideOnDesktop || typeof window === "undefined") {
      setSupportsHoverReveal(false);
      return;
    }
    const mq = window.matchMedia("(min-width: 1024px) and (hover: hover) and (pointer: fine)");
    const sync = () => setSupportsHoverReveal(mq.matches);
    sync();
    try {
      setIsPinned(window.localStorage.getItem(PIN_STORAGE_KEY) === "1");
    } catch {
      setIsPinned(false);
    }
    if (typeof mq.addEventListener === "function") {
      mq.addEventListener("change", sync);
      return () => mq.removeEventListener("change", sync);
    }
    mq.addListener(sync);
    return () => mq.removeListener(sync);
  }, [autoHideOnDesktop]);

  const togglePin = useCallback(() => {
    setIsPinned((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(PIN_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // ignore storage errors
      }
      if (next) {
        clearCloseTimer();
        setIsRevealed(true);
      }
      return next;
    });
  }, [clearCloseTimer]);

  const hoverAutoHideActive = autoHideOnDesktop && supportsHoverReveal && !isPinned;
  const isHeaderShown = !hoverAutoHideActive || isRevealed || isFocusInside;

  useEffect(() => {
    setHiddenOnMobile(false);
    setMobileMenuOpen(false);
    setIsRevealed(false);
    lastScrollYRef.current = typeof window !== "undefined" ? Math.max(0, window.scrollY || 0) : 0;
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (!hoverAutoHideActive) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isRevealed && !isFocusInside) {
        setIsRevealed(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [hoverAutoHideActive, isRevealed, isFocusInside]);

  useEffect(() => {
    const onScroll = () => {
      if (mobileMenuOpen) return;
      const currentY = Math.max(0, window.scrollY || 0);
      const delta = currentY - lastScrollYRef.current;
      if (currentY <= 24) {
        setHiddenOnMobile(false);
      } else if (currentY > 48 && delta > 6) {
        setHiddenOnMobile(true);
      } else if (delta < -5) {
        setHiddenOnMobile(false);
      }
      lastScrollYRef.current = currentY;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [mobileMenuOpen]);

  const handleFocusCapture = () => {
    if (!hoverAutoHideActive) return;
    clearCloseTimer();
    setIsFocusInside(true);
    setIsRevealed(true);
  };

  const handleBlurCapture = (e: React.FocusEvent<HTMLElement>) => {
    if (!hoverAutoHideActive) return;
    const next = e.relatedTarget as Node | null;
    if (next && headerRef.current?.contains(next)) return;
    setIsFocusInside(false);
    if (!headerRef.current?.matches(":hover")) {
      scheduleHideHeader();
    }
  };

  const desktopNavLinkClass = (active: boolean) =>
    `inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[13px] font-medium transition lg:px-3 ${
      active
        ? "bg-white/[0.12] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
        : "text-[#94a3bd] hover:bg-white/[0.06] hover:text-white"
    }`;

  const mobileNavLinkClass = (active: boolean) =>
    `inline-flex min-h-[32px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold transition ${
      active
        ? "bg-white/14 text-white"
        : "text-[#8e9bb5] hover:bg-white/5 hover:text-white"
    }`;

  return (
    <>
      {/* Subtle top-edge trigger zone when desktop auto-hide is active */}
      {hoverAutoHideActive && (
        <div
          data-no-i18n
          onMouseEnter={revealHeader}
          onClick={revealHeader}
          role="button"
          tabIndex={0}
          aria-label={copy.reveal}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              revealHeader();
            }
          }}
          className={`group fixed inset-x-0 top-0 z-40 flex h-4 cursor-pointer items-start justify-center transition-opacity duration-200 ${
            isHeaderShown ? "pointer-events-none opacity-0" : "opacity-100"
          }`}
        >
          <span className="mt-1.5 h-1 w-16 rounded-full bg-white/25 shadow-[0_0_10px_rgba(125,237,229,0.2)] backdrop-blur-sm transition-all duration-200 group-hover:w-24 group-hover:bg-[#7dede5]/80" />
        </div>
      )}

      {/* Mobile tap-outside backdrop */}
      {mobileMenuOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 z-30 bg-black/55 backdrop-blur-[2px] md:hidden"
        />
      )}

      <header
        ref={headerRef}
        data-no-i18n
        onMouseEnter={hoverAutoHideActive ? revealHeader : undefined}
        onMouseLeave={hoverAutoHideActive ? scheduleHideHeader : undefined}
        onFocusCapture={handleFocusCapture}
        onBlurCapture={handleBlurCapture}
        className={`${
          hoverAutoHideActive
            ? "fixed inset-x-0 top-0 z-50 shadow-[0_14px_40px_-16px_rgba(0,0,0,0.85)]"
            : "sticky top-0 z-40"
        } border-b border-white/[0.08] bg-[#02050d]/85 backdrop-blur-2xl transition-[transform,opacity] duration-[250ms] ease-out will-change-transform md:border-white/10 md:bg-[#02050d]/90 ${
          hoverAutoHideActive
            ? isHeaderShown
              ? "translate-y-0 opacity-100"
              : "pointer-events-none -translate-y-full opacity-0"
            : hiddenOnMobile && !mobileMenuOpen
              ? "-translate-y-full md:translate-y-0"
              : "translate-y-0"
        }`}
      >
        {/* Ultra-compact mobile top bar (tap to open full menu) */}
        <div className="flex h-10 items-center justify-between gap-2 px-3 md:hidden">
          <Link
            href={`/${langSuffix}`}
            onClick={() => setMobileMenuOpen(false)}
            className="flex shrink-0 items-center gap-1.5 whitespace-nowrap text-sm font-bold tracking-tight"
          >
            <img src={logoSrc} alt="ApazPlayer" className="h-5 w-6 shrink-0" />
            <span dir="ltr">
              <span className="font-extrabold text-white">Apaz</span>
              <span className="font-normal text-[#c5d9e8]">Player</span>
            </span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? copy.close : copy.menu}
            className={`inline-flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-[11px] font-semibold transition ${
              mobileMenuOpen
                ? "border-[#7dede5]/40 bg-[#7dede5]/15 text-[#7dede5]"
                : "border-white/12 bg-white/[0.06] text-[#c5d9e8] active:bg-white/15"
            }`}
          >
            {mobileMenuOpen ? <X className="h-3.5 w-3.5" /> : <Menu className="h-3.5 w-3.5" />}
            <span>{mobileMenuOpen ? copy.close : copy.menu}</span>
          </button>
        </div>

        {/* Mobile expandable overlay menu sheet */}
        {mobileMenuOpen && (
          <div className="absolute inset-x-0 top-full z-50 border-b border-white/12 bg-[#050b18]/96 px-3 py-3 shadow-[0_20px_48px_-12px_rgba(0,0,0,0.92)] backdrop-blur-2xl md:hidden">
            <nav className="grid grid-cols-2 gap-2" aria-label="Navigation mobile">
              <Link
                href={`/portal${langSuffix}`}
                onClick={() => setMobileMenuOpen(false)}
                className={`${mobileNavLinkClass(pathname.startsWith("/portal"))} min-h-[42px] justify-center rounded-xl border ${
                  pathname.startsWith("/portal")
                    ? "border-white/20 bg-white/14 text-white"
                    : "border-white/[0.08] bg-white/[0.04] text-[#c5d9e8]"
                }`}
              >
                <Tv className="h-4 w-4 shrink-0" />
                <span>{copy.portal}</span>
              </Link>
              <Link
                href={memberHref}
                onClick={() => setMobileMenuOpen(false)}
                className={`inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                  pathname.startsWith("/vip")
                    ? "border-white/20 bg-white/14 text-white"
                    : "border-white/[0.08] bg-white/[0.04] text-[#c5d9e8]"
                }`}
              >
                <Crown className="h-3.5 w-3.5 shrink-0 text-amber-300/90" />
                <span>{copy.member}</span>
                <span className="rounded-full border border-amber-300/25 bg-amber-300/10 px-1.5 py-0.5 text-[8px] font-bold uppercase leading-none tracking-wider text-amber-200/90">
                  VIP
                </span>
              </Link>
              <Link
                href={supportHref}
                onClick={() => setMobileMenuOpen(false)}
                className={`${mobileNavLinkClass(pathname.startsWith("/support"))} min-h-[42px] justify-center rounded-xl border ${
                  pathname.startsWith("/support")
                    ? "border-white/20 bg-white/14 text-white"
                    : "border-white/[0.08] bg-white/[0.04] text-[#c5d9e8]"
                }`}
              >
                <HelpCircle className="h-4 w-4 shrink-0" />
                <span>{copy.support}</span>
              </Link>
              <Link
                href={`/reseller${langSuffix}`}
                onClick={() => setMobileMenuOpen(false)}
                className={`${mobileNavLinkClass(pathname.startsWith("/reseller") || pathname.startsWith("/login"))} min-h-[42px] justify-center rounded-xl border ${
                  pathname.startsWith("/reseller") || pathname.startsWith("/login")
                    ? "border-white/20 bg-white/14 text-white"
                    : "border-white/[0.08] bg-white/[0.04] text-[#c5d9e8]"
                }`}
              >
                <Users className="h-4 w-4 shrink-0" />
                <span>{copy.reseller}</span>
              </Link>
              {(showAdminNav || isAdminRoute) && (
                <Link
                  href={`/admin${langSuffix}`}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`${mobileNavLinkClass(pathname.startsWith("/admin"))} min-h-[42px] justify-center rounded-xl border ${
                    pathname.startsWith("/admin")
                      ? "border-white/20 bg-white/14 text-white"
                      : "border-white/[0.08] bg-white/[0.04] text-[#c5d9e8]"
                  }`}
                >
                  <Shield className="h-4 w-4 shrink-0" />
                  <span>{copy.admin}</span>
                </Link>
              )}
            </nav>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] pt-3">
              <div className="flex flex-wrap items-center gap-2">
                <LanguageSwitcher />
                {rightSlot}
              </div>
              <div className="flex items-center gap-2">
                {userLabel && (
                  <span className="max-w-[140px] truncate rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-[#c5d9e8]">
                    {userLabel}
                  </span>
                )}
                {onLogout && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onLogout();
                    }}
                    className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/12 bg-white/[0.06] px-3 text-xs font-medium text-[#c5d9e8] transition hover:bg-white/12 hover:text-white"
                    aria-label={copy.logout}
                  >
                    <LogOut className="h-3.5 w-3.5 shrink-0" />
                    <span>{copy.logout}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Tablet & Desktop single-line header */}
        <div className="mx-auto hidden h-14 max-w-7xl items-center justify-between gap-2 px-5 md:flex lg:px-6">
          {/* Logo */}
          <Link
            href={`/${langSuffix}`}
            className="flex shrink-0 items-center gap-2 whitespace-nowrap text-base font-bold tracking-tight sm:gap-2.5"
          >
            <img src={logoSrc} alt="ApazPlayer" className="h-6 w-7 shrink-0" />
            <span dir="ltr">
              <span className="font-extrabold text-white">Apaz</span>
              <span className="font-normal text-[#c5d9e8]">Player</span>
            </span>
            <span
              className={`hidden rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider xl:inline-block ${
                isAdminRoute
                  ? "border-[#f5d070]/30 bg-[#f5d070]/[0.08] text-[#f5d070]"
                  : "border-[#7dede5]/25 bg-[#7dede5]/[0.08] text-[#7dede5]"
              }`}
            >
              Panel
            </span>
          </Link>

          {/* Desktop single-line capsule navigation */}
          <nav
            className="flex items-center gap-0.5 rounded-full border border-white/[0.08] bg-white/[0.03] p-1"
            aria-label="Navigation principale"
          >
            <Link href={`/portal${langSuffix}`} className={desktopNavLinkClass(pathname.startsWith("/portal"))}>
              <Tv className="h-3.5 w-3.5 shrink-0" />
              <span>{copy.portal}</span>
            </Link>
            <Link
              href={memberHref}
              className={`inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[13px] font-medium transition lg:px-3 ${
                pathname.startsWith("/vip")
                  ? "bg-white/[0.12] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]"
                  : "text-[#9fb0c8] hover:bg-white/[0.06] hover:text-white"
              }`}
            >
              <Crown className="h-3.5 w-3.5 shrink-0 text-amber-300/85" />
              <span>{copy.member}</span>
              <span className="rounded-full border border-amber-300/25 bg-amber-300/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase leading-none tracking-wider text-amber-200/90">
                VIP
              </span>
            </Link>
            <Link href={supportHref} className={desktopNavLinkClass(pathname.startsWith("/support"))}>
              <HelpCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{copy.support}</span>
            </Link>
            <Link
              href={`/reseller${langSuffix}`}
              className={desktopNavLinkClass(pathname.startsWith("/reseller") || pathname.startsWith("/login"))}
            >
              <Users className="h-3.5 w-3.5 shrink-0" />
              <span>{copy.reseller}</span>
            </Link>
            {(showAdminNav || isAdminRoute) && (
              <Link href={`/admin${langSuffix}`} className={desktopNavLinkClass(pathname.startsWith("/admin"))}>
                <Shield className="h-3.5 w-3.5 shrink-0" />
                <span>{copy.admin}</span>
              </Link>
            )}
          </nav>

          {/* Right actions */}
          <div className="flex shrink-0 items-center gap-2">
            <LanguageSwitcher />
            {rightSlot}
            {userLabel && (
              <span
                title={userLabel}
                className="hidden max-w-[160px] shrink-0 truncate whitespace-nowrap rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs font-medium text-[#c5d9e8] xl:inline-block"
              >
                {userLabel}
              </span>
            )}
            {autoHideOnDesktop && supportsHoverReveal && (
              <button
                type="button"
                onClick={togglePin}
                title={isPinned ? copy.unpin : copy.pin}
                aria-label={isPinned ? copy.unpin : copy.pin}
                aria-pressed={isPinned}
                className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition ${
                  isPinned
                    ? "border-[#7dede5]/40 bg-[#7dede5]/15 text-[#7dede5] hover:bg-[#7dede5]/25"
                    : "border-white/10 bg-white/[0.04] text-[#94a3bd] hover:bg-white/10 hover:text-white"
                }`}
              >
                {isPinned ? <Pin className="h-3.5 w-3.5" /> : <PinOff className="h-3.5 w-3.5" />}
              </button>
            )}
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                title={copy.logout}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/10 bg-white/[0.04] px-2.5 text-xs font-medium text-[#c5d9e8] transition hover:bg-white/12 hover:text-white"
                aria-label={copy.logout}
              >
                <LogOut className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden lg:inline">{copy.logout}</span>
              </button>
            )}
          </div>
        </div>
      </header>
    </>
  );
}

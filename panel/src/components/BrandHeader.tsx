"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Crown, LogOut, Shield, Tv, Users } from "lucide-react";
import { LanguageSwitcher, usePanelI18n } from "@/components/PanelI18nProvider";
import type { PanelLang } from "@/lib/i18n";

const HEADER_COPY: Record<
  PanelLang,
  { portal: string; support: string; reseller: string; admin: string; logout: string }
> = {
  fr: {
    portal: "Portail Client",
    support: "Mon Compte",
    reseller: "Revendeurs",
    admin: "Super-Admin",
    logout: "Déconnexion",
  },
  en: {
    portal: "Client Portal",
    support: "My Account",
    reseller: "Resellers",
    admin: "Super-Admin",
    logout: "Sign out",
  },
  es: {
    portal: "Portal Cliente",
    support: "Mi Cuenta",
    reseller: "Revendedores",
    admin: "Super-Admin",
    logout: "Cerrar sesión",
  },
  pt: {
    portal: "Portal Cliente",
    support: "Minha Conta",
    reseller: "Revendedores",
    admin: "Super-Admin",
    logout: "Sair",
  },
  ar: {
    portal: "بوابة العميل",
    support: "حسابي",
    reseller: "الموزعون",
    admin: "الإدارة",
    logout: "تسجيل الخروج",
  },
  ja: {
    portal: "クライアントポータル",
    support: "マイアカウント",
    reseller: "販売代理店",
    admin: "管理者",
    logout: "ログアウト",
  },
  zh: {
    portal: "客户门户",
    support: "我的账户",
    reseller: "经销商",
    admin: "超级管理员",
    logout: "退出登录",
  },
  ru: {
    portal: "Клиентский портал",
    support: "Мой аккаунт",
    reseller: "Реселлерам",
    admin: "Супер-админ",
    logout: "Выйти",
  },
};

interface BrandHeaderProps {
  rightSlot?: React.ReactNode;
  onLogout?: () => void;
  userLabel?: string;
  showAdminNav?: boolean;
}

export function BrandHeader({ rightSlot, onLogout, userLabel, showAdminNav = false }: BrandHeaderProps) {
  const pathname = usePathname();
  const { lang } = usePanelI18n();
  const copy = HEADER_COPY[lang] || HEADER_COPY.fr;
  const isAdminRoute = pathname.startsWith("/admin");
  const langSuffix = `?lang=${lang}`;
  const supportHref = `/support${langSuffix}`;

  const [hiddenOnMobile, setHiddenOnMobile] = useState(false);
  const lastScrollYRef = useRef(0);

  useEffect(() => {
    setHiddenOnMobile(false);
    lastScrollYRef.current = typeof window !== "undefined" ? Math.max(0, window.scrollY || 0) : 0;
  }, [pathname]);

  useEffect(() => {
    const onScroll = () => {
      const currentY = Math.max(0, window.scrollY || 0);
      const delta = currentY - lastScrollYRef.current;
      if (currentY <= 32) {
        setHiddenOnMobile(false);
      } else if (currentY > 64 && delta > 8) {
        setHiddenOnMobile(true);
      } else if (delta < -6) {
        setHiddenOnMobile(false);
      }
      lastScrollYRef.current = currentY;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      data-no-i18n
      className={`sticky top-0 z-40 border-b border-white/10 bg-[#02050d]/85 backdrop-blur-xl transition-transform duration-300 ease-out will-change-transform ${
        hiddenOnMobile ? "-translate-y-full md:translate-y-0" : "translate-y-0"
      }`}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:gap-4 sm:px-6 sm:py-3.5">
        <Link href={`/${langSuffix}`} className="flex shrink-0 items-center gap-2 text-base font-bold tracking-tight sm:gap-2.5 sm:text-lg">
          <img src="/apaz-bird.svg" alt="ApazPlayer" className="h-6 w-7 sm:h-7 sm:w-8" />
          <span dir="ltr">
            <span className="font-extrabold text-white">Apaz</span>
            <span className="font-normal text-[#c5d9e8]">Player</span>
          </span>
          <span className="hidden rounded-full border border-[#7dede5]/30 bg-[#7dede5]/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#7dede5] sm:inline-block">
            Panel
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Navigation principale">
          <Link
            href={`/portal${langSuffix}`}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
              pathname.startsWith("/portal")
                ? "bg-white/12 text-white shadow-inner"
                : "text-[#8e9bb5] hover:bg-white/5 hover:text-white"
            }`}
          >
            <Tv className="h-4 w-4" />
            {copy.portal}
          </Link>
          <Link
            href={supportHref}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition ${
              pathname.startsWith("/support") || pathname.startsWith("/vip")
                ? "border-amber-400/60 bg-gradient-to-r from-amber-400/25 via-amber-300/20 to-amber-500/25 text-amber-100 shadow-[0_0_18px_-4px_rgba(251,191,36,0.55)]"
                : "border-amber-400/35 bg-gradient-to-r from-amber-400/12 to-amber-500/8 text-amber-200 hover:border-amber-400/60 hover:bg-amber-400/20 hover:text-amber-100"
            }`}
          >
            <Crown className="h-4 w-4 text-amber-300" />
            <span>{copy.support}</span>
            <span className="rounded-full bg-gradient-to-r from-amber-200 to-amber-400 px-1.5 py-0.5 text-[9px] font-extrabold uppercase leading-none tracking-wider text-[#140e02]">
              VIP
            </span>
          </Link>
          <Link
            href={`/reseller${langSuffix}`}
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
              pathname.startsWith("/reseller") || pathname.startsWith("/login")
                ? "bg-white/12 text-white shadow-inner"
                : "text-[#8e9bb5] hover:bg-white/5 hover:text-white"
            }`}
          >
            <Users className="h-4 w-4" />
            {copy.reseller}
          </Link>
          {(showAdminNav || isAdminRoute) && (
            <Link
              href={`/admin${langSuffix}`}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                pathname.startsWith("/admin")
                  ? "bg-white/12 text-white shadow-inner"
                  : "text-[#8e9bb5] hover:bg-white/5 hover:text-white"
              }`}
            >
              <Shield className="h-4 w-4" />
              {copy.admin}
            </Link>
          )}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          <LanguageSwitcher />
          {rightSlot}
          {userLabel && (
            <span className="hidden rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-[#c5d9e8] lg:inline-block">
              {userLabel}
            </span>
          )}
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-[#c5d9e8] transition hover:bg-white/12 hover:text-white sm:px-3"
              aria-label={copy.logout}
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{copy.logout}</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile navigation bar */}
      <nav
        className="flex flex-wrap items-center justify-center gap-1.5 border-t border-white/8 px-2.5 py-1.5 md:hidden"
        aria-label="Navigation mobile"
      >
        <Link
          href={`/portal${langSuffix}`}
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition ${
            pathname.startsWith("/portal")
              ? "bg-white/14 text-white"
              : "text-[#8e9bb5] hover:bg-white/5 hover:text-white"
          }`}
        >
          <Tv className="h-3.5 w-3.5" />
          {copy.portal}
        </Link>
        <Link
          href={supportHref}
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
            pathname.startsWith("/support") || pathname.startsWith("/vip")
              ? "border-amber-400/60 bg-gradient-to-r from-amber-400/25 via-amber-300/20 to-amber-500/25 text-amber-100 shadow-[0_0_14px_-4px_rgba(251,191,36,0.55)]"
              : "border-amber-400/35 bg-gradient-to-r from-amber-400/12 to-amber-500/8 text-amber-200 hover:border-amber-400/60 hover:bg-amber-400/20 hover:text-amber-100"
          }`}
        >
          <Crown className="h-3.5 w-3.5 text-amber-300" />
          <span>{copy.support}</span>
          <span className="rounded-full bg-gradient-to-r from-amber-200 to-amber-400 px-1.5 py-0.5 text-[8px] font-extrabold uppercase leading-none tracking-wider text-[#140e02]">
            VIP
          </span>
        </Link>
        <Link
          href={`/reseller${langSuffix}`}
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition ${
            pathname.startsWith("/reseller") || pathname.startsWith("/login")
              ? "bg-white/14 text-white"
              : "text-[#8e9bb5] hover:bg-white/5 hover:text-white"
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          {copy.reseller}
        </Link>
        {(showAdminNav || isAdminRoute) && (
          <Link
            href={`/admin${langSuffix}`}
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
              pathname.startsWith("/admin")
                ? "bg-white/14 text-white"
                : "text-[#8e9bb5] hover:bg-white/5 hover:text-white"
            }`}
          >
            <Shield className="h-3.5 w-3.5" />
            {copy.admin}
          </Link>
        )}
      </nav>
    </header>
  );
}

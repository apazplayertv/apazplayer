"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LifeBuoy, LogOut, Shield, Tv, Users } from "lucide-react";
import { LanguageSwitcher } from "@/components/PanelI18nProvider";

interface BrandHeaderProps {
  rightSlot?: React.ReactNode;
  onLogout?: () => void;
  userLabel?: string;
  showAdminNav?: boolean;
}

export function BrandHeader({ rightSlot, onLogout, userLabel, showAdminNav = false }: BrandHeaderProps) {
  const pathname = usePathname();
  const isAdminRoute = pathname.startsWith("/admin");
  const navItems = [
    { href: "/portal", label: "Portail Client", icon: Tv },
    { href: "/reseller", label: "Revendeurs", icon: Users },
    ...(showAdminNav || isAdminRoute ? [{ href: "/admin", label: "Super-Admin", icon: Shield }] : []),
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#02050d]/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-3 sm:gap-4 sm:px-6 sm:py-3.5">
        <Link href="/" className="flex shrink-0 items-center gap-2 text-base font-bold tracking-tight sm:gap-2.5 sm:text-lg">
          <img src="/apaz-bird.svg" alt="ApazPlayer" className="h-6 w-7 sm:h-7 sm:w-8" />
          <span>
            <span className="font-extrabold text-white">Apaz</span>
            <span className="font-normal text-[#c5d9e8]">Player</span>
          </span>
          <span className="hidden rounded-full border border-[#7dede5]/30 bg-[#7dede5]/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#7dede5] sm:inline-block">
            Panel
          </span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Navigation principale">
          {navItems.map((item) => {
            const active = pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium transition ${
                  active
                    ? "bg-white/12 text-white shadow-inner"
                    : "text-[#8e9bb5] hover:bg-white/5 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
          <a
            href="https://apazplayer.com/support"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium text-[#8e9bb5] transition hover:bg-white/5 hover:text-white"
          >
            <LifeBuoy className="h-4 w-4" />
            Support
          </a>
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
              aria-label="Déconnexion"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Déconnexion</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile navigation bar */}
      <nav
        className="flex items-center justify-center gap-1.5 border-t border-white/8 px-3 py-2 md:hidden"
        aria-label="Navigation mobile"
      >
        {navItems.map((item) => {
          const active = pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                active
                  ? "bg-white/14 text-white"
                  : "text-[#8e9bb5] hover:bg-white/5 hover:text-white"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </Link>
          );
        })}
        <a
          href="https://apazplayer.com/support"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold text-[#8e9bb5] transition hover:bg-white/5 hover:text-white"
        >
          <LifeBuoy className="h-3.5 w-3.5" />
          Support
        </a>
      </nav>
    </header>
  );
}

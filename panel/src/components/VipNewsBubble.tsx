"use client";

import React, { useEffect, useState } from "react";
import { ArrowUpRight, ChevronDown, X } from "lucide-react";
import type { PanelLang } from "@/lib/i18n";
import {
  formatRelativeNewsDate,
  getVipNewsTagLabel,
  getVipNewsUiCopy,
  isVipNewsCatalogOnly,
  resolveVipNewsLinkLabel,
  resolveVipNewsText,
  type VipNewsCategory,
  type VipNewsItem,
} from "@/lib/vip-news";

const DISMISS_KEY = "apaz_vip_news_dismissed_id";

const TAG_BADGE_STYLE: Record<VipNewsCategory, string> = {
  ps5: "bg-sky-400/15 text-sky-200 border-sky-300/30",
  android: "bg-emerald-400/15 text-emerald-200 border-emerald-300/30",
  windows: "bg-cyan-400/15 text-cyan-200 border-cyan-300/30",
  tv: "bg-indigo-400/15 text-indigo-200 border-indigo-300/30",
  sync: "bg-fuchsia-400/15 text-fuchsia-200 border-fuchsia-300/30",
  feature: "bg-cyan-400/15 text-cyan-100 border-cyan-300/30",
  offer: "bg-gradient-to-r from-fuchsia-400/20 to-amber-300/20 text-amber-100 border-amber-300/35",
  info: "bg-white/10 text-slate-100 border-white/20",
};

interface VipNewsBubbleProps {
  lang: PanelLang;
  catalogBlocked?: boolean;
  onOpenCatalog?: () => void;
}

export function VipNewsBubble({
  lang,
  catalogBlocked = false,
  onOpenCatalog,
}: VipNewsBubbleProps) {
  const ui = getVipNewsUiCopy(lang);
  const [items, setItems] = useState<VipNewsItem[]>([]);
  const [dismissedId, setDismissedId] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(DISMISS_KEY);
      if (saved) setDismissedId(saved);
    } catch {
      // ignore storage errors
    }

    let cancelled = false;
    fetch("/api/vip/news", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data || !data.enabled) return;
        const list = Array.isArray(data.items) ? (data.items as VipNewsItem[]) : [];
        setItems(list);
      })
      .catch(() => {
        // silent fail: bubble is purely optional
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const visibleItems = catalogBlocked
    ? items.filter((it) => !isVipNewsCatalogOnly(it))
    : items;

  if (visibleItems.length === 0) return null;
  const latest = visibleItems[0];
  if (!latest || dismissedId === latest.id) return null;

  const extraItems = visibleItems.slice(1);
  const headline = resolveVipNewsText(latest, lang);
  const linkLabel = resolveVipNewsLinkLabel(latest, lang);
  const isExternal = Boolean(latest.link_url && /^https?:\/\//i.test(latest.link_url));

  const handleDismiss = () => {
    setDismissedId(latest.id);
    try {
      window.localStorage.setItem(DISMISS_KEY, latest.id);
    } catch {
      // ignore
    }
  };

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, url: string) => {
    if (url.startsWith("#")) {
      e.preventDefault();
      const target = document.getElementById(url.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      } else if (url === "#member-boutique-section" && onOpenCatalog) {
        onOpenCatalog();
      }
    }
  };

  return (
    <div className="w-full">
      {/* Main soft cyan -> magenta pill */}
      <div className="group relative overflow-hidden rounded-2xl sm:rounded-full border border-cyan-300/25 bg-gradient-to-r from-cyan-500/[0.09] via-sky-500/[0.05] to-fuchsia-500/[0.09] px-3.5 py-2.5 sm:py-2 backdrop-blur-md shadow-[0_8px_28px_-14px_rgba(34,211,238,0.35)] transition-all duration-300 hover:border-fuchsia-300/35 hover:shadow-[0_10px_32px_-12px_rgba(217,70,239,0.28)]">
        {/* Soft ambient aurora glow */}
        <div className="pointer-events-none absolute -left-8 -top-6 h-20 w-36 rounded-full bg-cyan-400/20 blur-2xl" />
        <div className="pointer-events-none absolute -right-8 -bottom-6 h-20 w-36 rounded-full bg-fuchsia-400/20 blur-2xl" />

        <div className="relative flex items-center gap-2.5 text-xs sm:text-[13px]">
          {/* Gentle pulsing dot */}
          <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full rounded-full bg-cyan-300 opacity-50 animate-ping" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-gradient-to-r from-cyan-300 to-fuchsia-400" />
          </span>

          {/* Tag pill */}
          <span
            className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-wide ${TAG_BADGE_STYLE[latest.tag]}`}
          >
            {getVipNewsTagLabel(latest.tag, lang)}
          </span>

          {/* Headline */}
          <p className="flex-1 min-w-0 leading-snug text-slate-100/95 sm:truncate">
            {headline}
          </p>

          {/* Date (desktop) */}
          <span className="hidden md:inline shrink-0 text-[11px] text-slate-300/65">
            {formatRelativeNewsDate(latest.created_at, lang)}
          </span>

          {/* Optional link */}
          {latest.link_url && (
            <a
              href={latest.link_url}
              target={isExternal ? "_blank" : undefined}
              rel={isExternal ? "noopener noreferrer" : undefined}
              onClick={(e) => handleLinkClick(e, latest.link_url!)}
              className="shrink-0 inline-flex items-center gap-0.5 rounded-full border border-cyan-300/30 bg-white/[0.06] px-2.5 py-0.5 text-[11px] font-medium text-cyan-100 hover:bg-white/[0.12] hover:border-fuchsia-300/40 transition"
            >
              {linkLabel}
              <ArrowUpRight className="h-3 w-3" />
            </a>
          )}

          {/* Expand recent updates toggle */}
          {extraItems.length > 0 && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-expanded={expanded}
              title={ui.moreTitle}
              className="shrink-0 inline-flex items-center gap-0.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] px-2 py-0.5 text-[10px] font-medium text-slate-200 transition"
            >
              +{extraItems.length}
              <ChevronDown
                className={`h-3 w-3 transition-transform duration-200 ${expanded ? "rotate-180" : ""}`}
              />
            </button>
          )}

          {/* Dismiss */}
          <button
            type="button"
            onClick={handleDismiss}
            aria-label={ui.dismiss}
            title={ui.dismiss}
            className="shrink-0 rounded-full p-1 text-slate-300/60 hover:bg-white/10 hover:text-white transition"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Expandable soft list of previous updates */}
      {expanded && extraItems.length > 0 && (
        <div className="mt-2 rounded-2xl border border-cyan-300/20 bg-gradient-to-br from-slate-950/75 via-slate-900/65 to-slate-950/75 px-3.5 py-2.5 backdrop-blur-md space-y-2">
          {extraItems.map((item) => {
            const text = resolveVipNewsText(item, lang);
            const ext = Boolean(item.link_url && /^https?:\/\//i.test(item.link_url));
            const lbl = resolveVipNewsLinkLabel(item, lang);
            return (
              <div
                key={item.id}
                className="flex items-center gap-2.5 text-xs text-slate-200/90 border-b border-white/[0.05] last:border-b-0 pb-2 last:pb-0"
              >
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${TAG_BADGE_STYLE[item.tag]}`}
                >
                  {getVipNewsTagLabel(item.tag, lang)}
                </span>
                <span className="flex-1 min-w-0 leading-snug">{text}</span>
                <span className="shrink-0 text-[10px] text-slate-400">
                  {formatRelativeNewsDate(item.created_at, lang)}
                </span>
                {item.link_url && (
                  <a
                    href={item.link_url}
                    target={ext ? "_blank" : undefined}
                    rel={ext ? "noopener noreferrer" : undefined}
                    onClick={(e) => handleLinkClick(e, item.link_url!)}
                    className="shrink-0 inline-flex items-center gap-0.5 text-[11px] text-cyan-200 hover:text-fuchsia-200 transition"
                  >
                    {lbl}
                    <ArrowUpRight className="h-3 w-3" />
                  </a>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

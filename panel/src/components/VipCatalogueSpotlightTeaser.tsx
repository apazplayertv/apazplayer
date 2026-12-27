"use client";

import React from "react";
import { ArrowUpRight } from "lucide-react";
import type { PanelLang } from "@/lib/i18n";
import { trackVipEvent } from "@/lib/vip-analytics";

const ARIA_LABEL: Record<PanelLang, string> = {
  fr: "Ouvrir le catalogue Pass VIP — TV 4K & 80 000+ Films & Séries dès 5,83 €/mois",
  en: "Open the VIP Pass catalogue — 4K TV & 80,000+ Movies & Series from €5.83/mo",
  es: "Abrir el catálogo Pase VIP",
  pt: "Abrir o catálogo Passe VIP",
  ar: "فتح كتالوج باقة VIP",
  ja: "VIPパスカタログを開く",
  zh: "打开 VIP 通行证目录",
  ru: "Открыть каталог VIP-пасс",
  de: "VIP-Pass-Katalog öffnen",
  it: "Apri il catalogo Pass VIP",
  nl: "Open de VIP-pas catalogus",
  pl: "Otwórz katalog VIP Pass",
  tr: "VIP Pass kataloğunu aç",
};

export function VipCatalogueSpotlightTeaser({
  lang,
  onOpen,
  className = "",
}: {
  lang: PanelLang;
  onOpen: () => void;
  className?: string;
}) {
  function handleClick() {
    trackVipEvent({
      event_name: "catalogue_open",
      category: "catalogue",
      label: "home_spotlight_teaser",
    });
    onOpen();
  }

  const isRtl = lang === "ar";
  const imgSrc =
    !lang || lang === "fr"
      ? "/vip/vip-teaser-card.jpg?v=3"
      : `/vip/vip-teaser-card-${lang}.jpg?v=3`;

  return (
    <button
      type="button"
      dir={isRtl ? "rtl" : "ltr"}
      onClick={handleClick}
      aria-label={ARIA_LABEL[lang] || ARIA_LABEL.fr}
      className={`group relative block w-full cursor-pointer overflow-hidden rounded-[22px] border border-white/[0.12] bg-[#070614] shadow-[0_18px_46px_-22px_rgba(236,72,153,0.32)] transition duration-300 hover:border-pink-400/45 focus:outline-none focus:ring-2 focus:ring-[#7dede5]/40 active:scale-[0.992] ${className}`}
    >
      <img
        src={imgSrc}
        alt={ARIA_LABEL[lang] || ARIA_LABEL.fr}
        loading="eager"
        draggable={false}
        className="block aspect-[1200/420] w-full object-cover transition duration-500 group-hover:scale-[1.02]"
      />
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-3 inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/20 bg-black/45 text-white/90 backdrop-blur-md transition duration-200 group-hover:scale-105 group-hover:border-white/40 group-hover:bg-black/65 ${
          isRtl ? "left-3" : "right-3"
        }`}
      >
        <ArrowUpRight className="h-3.5 w-3.5" />
      </span>
    </button>
  );
}

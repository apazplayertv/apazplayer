"use client";

import React from "react";
import { ArrowUpRight } from "lucide-react";
import type { PanelLang } from "@/lib/i18n";

const ARIA_LABEL: Record<PanelLang, string> = {
  fr: "Ouvrir le catalogue Pass VIP — TV 4K & 80 000+ Films & Séries",
  en: "Open the VIP Pass catalogue — 4K TV & 80,000+ Movies & Series",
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

const SUBLINE: Record<PanelLang, string> = {
  fr: "Contenu clé en main · Dès 14,99 € sans renouvellement auto",
  en: "Turnkey content · From €14.99, no auto-renewal",
  es: "Contenido llave en mano · Desde 14,99 € sin renovación auto",
  pt: "Conteúdo pronto · A partir de 14,99 € sem renovação auto",
  ar: "محتوى جاهز · ابتداءً من 14.99 € بدون تجديد تلقائي",
  ja: "コンテンツ付き · €14.99から・自動更新なし",
  zh: "含内容即开即用 · €14.99 起无自动续费",
  ru: "Готовый контент · От €14.99 без автопродления",
  de: "Inhalte inklusive · Ab 14,99 € ohne Abo",
  it: "Contenuti inclusi · Da 14,99 € senza rinnovo auto",
  nl: "Kant-en-klare inhoud · Vanaf €14,99 zonder verlenging",
  pl: "Gotowe treści · Od 14,99 € bez auto-odnawiania",
  tr: "Hazır içerik · 14,99 €'dan itibaren otomatik yenileme yok",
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
    onOpen();
  }

  const isRtl = lang === "ar";
  const imgSrc =
    !lang || lang === "fr"
      ? "/vip/vip-teaser-card.jpg?v=4"
      : `/vip/vip-teaser-card-${lang}.jpg?v=4`;

  return (
    <div dir={isRtl ? "rtl" : "ltr"} className={className}>
      <button
        type="button"
        onClick={handleClick}
        aria-label={ARIA_LABEL[lang] || ARIA_LABEL.fr}
        className="group relative block w-full cursor-pointer overflow-hidden rounded-[22px] border border-white/[0.12] bg-[#070614] shadow-[0_18px_46px_-22px_rgba(236,72,153,0.32)] transition duration-300 hover:border-pink-400/45 focus:outline-none focus:ring-2 focus:ring-[#7dede5]/40 active:scale-[0.992]"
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
      <p className="mt-2 px-1 text-center text-[11px] font-medium text-[#8e9bb5]">
        {SUBLINE[lang] || SUBLINE.fr}
      </p>
    </div>
  );
}

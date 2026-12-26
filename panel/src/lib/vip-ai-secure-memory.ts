import type { PanelLang } from "@/lib/i18n";
import {
  ADULT_ADDON_CENTS,
  detectDefaultBouquetId,
  formatEurFromCents,
  STREAMING_PLATFORMS,
  VIP_BOUQUETS,
} from "@/lib/vip-catalog";

/**
 * Server-side ONLY secure catalog memory for the VIP in-thread AI assistant.
 *
 * SECURITY INVARIANT:
 * Returns an empty string unless the caller proves ALL of:
 *   1. verifiedMember === true (authenticated VIP session)
 *   2. regionBlocked === false (verified IP/device country is NOT in blocked_countries)
 *   3. shopUnlocked === true (active 1Y/Lifetime license, claimed +1 free month, or MASTER)
 *
 * Never expose this output directly in a public API response. It is strictly injected
 * into the server-side OpenAI system prompt for verified, safe member sessions.
 */
export function buildSecureVipAiMemory(params: {
  verifiedMember: boolean;
  regionBlocked: boolean;
  shopUnlocked: boolean;
  lang: PanelLang;
  countryCode?: string | null;
}): string {
  if (!params.verifiedMember || params.regionBlocked || !params.shopUnlocked) {
    return "";
  }

  const lang = params.lang;
  const cc = (params.countryCode || "").trim().toLowerCase();
  const browserLocaleHint = cc ? `${lang}-${cc}` : undefined;
  const defaultBouquetId = detectDefaultBouquetId(lang, browserLocaleHint);
  const defaultBouquet = VIP_BOUQUETS.find((b) => b.id === defaultBouquetId);

  const bouquetLines = VIP_BOUQUETS.map((b) => {
    const localizedName = b.name[lang] || b.name.en || b.name.fr;
    const isDefault = b.id === defaultBouquetId ? " [MEMBER DEFAULT REGION]" : "";
    return `  * ${localizedName} (${b.id}): ${b.packagesCount} packages, ${b.vodCount} VOD categories${isDefault}`;
  });

  const platformNames = STREAMING_PLATFORMS.map((p) => p.name).join(", ");
  const adultSummary = `1m +${formatEurFromCents(ADULT_ADDON_CENTS.sub_1m)}, 3m +${formatEurFromCents(ADULT_ADDON_CENTS.sub_3m)}, 6m +${formatEurFromCents(ADULT_ADDON_CENTS.sub_6m)}, 12m +${formatEurFromCents(ADULT_ADDON_CENTS.sub_12m)} (optional, PIN-protected)`;

  const defaultLabel = defaultBouquet
    ? `${defaultBouquet.name[lang] || defaultBouquet.name.en || defaultBouquet.name.fr} (${defaultBouquet.packagesCount} packages, ${defaultBouquet.vodCount} VOD categories)`
    : "worldwide";

  const defaultDetailLines: string[] = [];
  if (defaultBouquet) {
    const tagline = defaultBouquet.tagline[lang] || defaultBouquet.tagline.en || defaultBouquet.tagline.fr;
    if (tagline) defaultDetailLines.push(`  * Summary: ${tagline}`);
    if (defaultBouquet.highlights.length > 0) {
      defaultDetailLines.push(`  * Highlights: ${defaultBouquet.highlights.slice(0, 6).join(", ")}`);
    }
    if (defaultBouquet.localVodHighlights.length > 0) {
      defaultDetailLines.push(
        `  * VOD / Movies & Series highlights: ${defaultBouquet.localVodHighlights.slice(0, 5).join(", ")}`
      );
    }
    if (defaultBouquet.channelGroups.length > 0) {
      const groupSummary = defaultBouquet.channelGroups
        .slice(0, 4)
        .map((g) => {
          const cat = g.category[lang] || g.category.en || g.category.fr;
          const samples = g.channels.slice(0, 4).join(", ");
          return `${cat}: ${samples}`;
        })
        .join(" | ");
      defaultDetailLines.push(`  * Sample groups: ${groupSummary}`);
    }
  }

  return [
    "SECURE VERIFIED-MEMBER CATALOG MEMORY (CONFIDENTIAL — only for this verified session):",
    `- Member's session locale/region: lang=${lang}${cc ? `, country=${cc.toUpperCase()}` : ""} -> MATCHED DEFAULT CATALOG: ${defaultLabel}.`,
    ...defaultDetailLines,
    `- Worldwide coverage: ${VIP_BOUQUETS.length} regional catalogs available (full worldwide catalog, customizable to what the member wants):`,
    ...bouquetLines,
    `- VOD & streaming universes referenced in the catalog: ${platformNames} (speak generally about wide VOD/cinema/series/sports/family/kids coverage without promising specific individual titles).`,
    `- Optional Adult (+18) add-on: ${adultSummary}.`,
    "- Quality & flexibility: fast same-day activation 7/7, attentive human support that tailors playlists on request, 48h test available on request via the team, 1-Year / Lifetime licenses (unlimited playlists) and Lifetime includes a 1-month VIP Pass bonus on request.",
    "- PRESENT MATCHED CATALOG FIRST: when the member asks about movies, channels, playlists, or \"what you got\", proactively lead with their MATCHED DEFAULT CATALOG above (name, package/VOD counts, and 2-3 highlights adapted to their language/region), then briefly note that other regional catalogs can be customized on request. Never dump the full list of all regions at once.",
  ].join("\n");
}

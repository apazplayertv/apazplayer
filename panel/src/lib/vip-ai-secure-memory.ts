import type { PanelLang } from "@/lib/i18n";
import {
  ADULT_ADDON_CENTS,
  detectDefaultBouquetId,
  formatEurFromCents,
  VIP_BOUQUETS,
} from "@/lib/vip-catalog";
import { HOME_TAB_LABEL, VIP_PASS_SECTION_LABEL } from "@/lib/vip-pass-facts";

/**
 * Server-side ONLY secure catalog memory for the VIP in-thread AI assistant.
 *
 * SECURITY INVARIANT:
 * Returns an empty string unless the caller proves ALL of:
 *   1. verifiedMember === true (authenticated VIP session)
 *   2. regionBlocked === false (verified IP/device country is NOT in blocked_countries)
 *   3. shopUnlocked === true (active 1Y/Lifetime license, claimed +14 free days, or MASTER)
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
  const homeTabLabel = HOME_TAB_LABEL[lang] || "Home";
  const sectionLabel = VIP_PASS_SECTION_LABEL[lang] || "VIP Pass";
  const cc = (params.countryCode || "").trim().toLowerCase();
  const browserLocaleHint = cc ? `${lang}-${cc}` : undefined;
  const defaultBouquetId = detectDefaultBouquetId(lang, browserLocaleHint);
  const defaultBouquet = VIP_BOUQUETS.find((b) => b.id === defaultBouquetId);

  const bouquetLines = VIP_BOUQUETS.map((b) => {
    const localizedName = b.name[lang] || b.name.en || b.name.fr;
    const isDefault = b.id === defaultBouquetId ? " [MEMBER DEFAULT REGION]" : "";
    return `  * ${localizedName} (${b.id}): ${b.packagesCount} packages, ${b.vodCount} VOD categories${isDefault}`;
  });

  const adultSummary = `3m +${formatEurFromCents(ADULT_ADDON_CENTS.sub_3m)}, 6m +${formatEurFromCents(ADULT_ADDON_CENTS.sub_6m)}, 12m +${formatEurFromCents(ADULT_ADDON_CENTS.sub_12m)} (optional add-on for VIP Passes, PIN-protected)`;

  const defaultLabel = defaultBouquet
    ? `${defaultBouquet.name[lang] || defaultBouquet.name.en || defaultBouquet.name.fr} (${defaultBouquet.packagesCount} packages, ${defaultBouquet.vodCount} VOD categories)`
    : "worldwide";

  const defaultDetailLines: string[] = [];
  if (defaultBouquet) {
    const tagline = defaultBouquet.tagline[lang] || defaultBouquet.tagline.en || defaultBouquet.tagline.fr;
    if (tagline) defaultDetailLines.push(`  * Summary: ${tagline}`);
  }

  return [
    "SECURE VERIFIED-MEMBER CATALOG MEMORY (CONFIDENTIAL — only for this verified session):",
    `- Member's session locale/region: lang=${lang}${cc ? `, country=${cc.toUpperCase()}` : ""} -> MATCHED DEFAULT CATALOG: ${defaultLabel}.`,
    ...defaultDetailLines,
    `- Worldwide coverage: ${VIP_BOUQUETS.length} regional catalogs available (full worldwide catalog, customizable to what the member wants):`,
    ...bouquetLines,
    `- Content categories (keep chat discreet — do NOT cite TV channel brands or platform trademarks in chat): live TV & international channels, live sports & replays, movies & series VOD, documentaries, kids/family. Guide the member to the "${homeTabLabel}" tab to open the Catalogue / "${sectionLabel}" section and order directly (NEVER say "right below this chat").`,
    `- Optional Adult (+18) add-on: ${adultSummary}.`,
    "- Quality & flexibility: fast same-day activation 7/7, attentive human support that tailors playlists on request, 1-Year (up to 3 playlists) / Lifetime (up to 10 playlists) licenses, and Lifetime includes a 1-month VIP Pass bonus on request.",
    `- PRESENT 1/3/6/12-MONTH OFFERS & CATALOG POINTER: when the member asks about movies, series, sports, channels, playlists, or "what you got", briefly confirm we cover that in their matched regional catalog (mention the catalog name + packages/VOD counts, NO specific brand/channel names), lead with the easy 1-month "${sectionLabel}" starter option from the verified facts (one-time payment, no auto-renewal, 14-day guarantee) and briefly note 3, 6 and 12 months exist for bigger savings (12 months is best value), and invite them to go to the "${homeTabLabel}" tab -> "${sectionLabel}" / Catalogue to view everything and order directly (NEVER say "right below this chat"). Never dump the full list of all regions at once.`,
  ].join("\n");
}

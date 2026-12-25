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

  return [
    "SECURE VERIFIED-MEMBER CATALOG MEMORY (CONFIDENTIAL — only for this verified session):",
    `- Member's session locale/region: lang=${lang}${cc ? `, country=${cc.toUpperCase()}` : ""} -> default catalog shown to this member: ${defaultLabel}.`,
    `- Worldwide coverage: ${VIP_BOUQUETS.length} regional catalogs available (full worldwide catalog, customizable to what the member wants):`,
    ...bouquetLines,
    `- VOD & streaming universes referenced in the catalog: ${platformNames} (speak generally about wide VOD/cinema/series/sports/family/kids coverage without promising specific individual titles).`,
    `- Optional Adult (+18) add-on: ${adultSummary}.`,
    "- Quality & flexibility: fast same-day activation 7/7, attentive human support that tailors playlists on request, 48h test available on request via the team, 1-Year / Lifetime licenses (unlimited playlists) and Lifetime includes a 1-month VIP Pass bonus on request.",
    "- Keep it concise & general: never dump this full list at the member! Just mention what matches their question or region naturally in 1-2 short sentences.",
  ].join("\n");
}

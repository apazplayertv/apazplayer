import type { PanelLang } from "@/lib/i18n";
import { getChristmasFlashSaleStatus, getPortalMultiPacks } from "@/lib/portal-packs";

export const HOME_TAB_LABEL: Record<PanelLang, string> = {
  fr: "Accueil",
  en: "Home",
  es: "Inicio",
  pt: "Início",
  ar: "الرئيسية",
  ja: "ホーム",
  zh: "首页",
  ru: "Главная",
  de: "Startseite",
  it: "Home",
  nl: "Home",
  pl: "Start",
  tr: "Ana Sayfa",
};

export const VIP_PASS_SECTION_LABEL: Record<PanelLang, string> = {
  fr: "Pass VIP",
  en: "VIP Pass",
  es: "Pase VIP",
  pt: "Passe VIP",
  ar: "بطاقة VIP",
  ja: "VIPパス",
  zh: "VIP 通行证",
  ru: "VIP-пропуск",
  de: "VIP-Pass",
  it: "Pass VIP",
  nl: "VIP-pas",
  pl: "Pass VIP",
  tr: "VIP Pass",
};

function eur(cents: number): string {
  return `${(cents / 100).toFixed(2)} EUR`;
}

/**
 * Single source of truth for what the AI assistant may say about the VIP Passes.
 * Prices and savings are computed from the same catalogue used by the shop UI,
 * so the assistant can never contradict the page.
 */
export function buildVipPassFacts(options?: {
  includeLifetimeVipBonus?: boolean;
  lang?: PanelLang;
}): string {
  const includeLifetimeVipBonus = options?.includeLifetimeVipBonus ?? true;
  const lang = options?.lang ?? "fr";
  const homeTabLabel = HOME_TAB_LABEL[lang] || "Home";
  const sectionLabel = VIP_PASS_SECTION_LABEL[lang] || "VIP Pass";
  const flash = getChristmasFlashSaleStatus();
  const plans = getPortalMultiPacks().map((p) => {
    const perMonth = Math.round(p.priceCents / p.months);
    const save = Math.max(0, p.compareAtCents - p.priceCents);
    const compareNote = save > 0 ? `instead of ${eur(p.compareAtCents)}, ` : "";
    const saveNote = save > 0 ? `, you save ${eur(save)}` : "";
    const bonusNote =
      p.months === 12
        ? " | includes 3 free Lifetime App License vouchers (4 screens for life)"
        : p.months === 6
          ? " | includes 2 free 1-Year App License vouchers (extra screens)"
          : " | includes 1 free 1-Year App License voucher (2nd screen)";
    const bestValueTag = p.highlighted ? " - BEST VALUE (ONLY label this plan as best value)" : "";
    return `  * VIP Pass ${p.months} months: ${eur(p.priceCents)} (${compareNote}about ${eur(perMonth)}/month${saveNote})${bonusNote}${bestValueTag}`;
  });
  const promoLine =
    flash.phase === "christmas_flash"
      ? `  * Current promo: Christmas Flash Sale (${flash.jLabel}) valid until December 25 at 23:59 (Paris time). On December 26–31, discounted Year-End Holiday prices apply (29.99 / 44.99 / 69.99 EUR), then regular rates return on January 1.`
      : flash.phase === "year_end_soft"
        ? `  * Current promo: Year-End Holiday Special (${flash.jLabel}) valid until December 31 at 23:59 (Paris time). Prices automatically return to regular rates on January 1.`
        : "  * VIP Pass promo status: NO temporary promo is currently running on the 1/3/6/12-month VIP Passes (regular rates apply). Promotions DO currently apply on the standalone ApazPlayer app licenses (1-Year and Lifetime — see below).";

  const trialLine =
    "  * 48-hour VIP Pass test (ON EXPLICIT REQUEST ONLY): NEVER proactively offer or mention the free 48h test (NOT to beginners, NOT to lost members, NOT to members without a playlist, NOT to members just asking for info/prices). Always guide them first to the 1-Month VIP Pass starter option (one-time payment, no auto-renewal, includes a 1-Year ApazPlayer license voucher, 14-day guarantee) and briefly note the 3, 6 and 12-month options for better value. ONLY if the member EXPLICITLY asks to test/try the service before buying (e.g. \"can I test?\", \"free trial?\", \"essai\", \"tester\", \"prueba\"), warmly confirm a 48h test can be arranged by our team and set should_escalate=true.";

  const lifetimeBonusLine = includeLifetimeVipBonus
    ? "  * ApazPlayer App Licenses (current promo, one-time payment): 1-Year License is 5.99 EUR (instead of 9.99 EUR, up to 3 playlists) | Lifetime License is 9.99 EUR (instead of 15.99 EUR, up to 10 playlists). BONUS: with a Lifetime license, we can include a 1-month VIP Pass on request (permanent offer)."
    : "  * ApazPlayer App Licenses (current promo, one-time payment): 1-Year License is 5.99 EUR (instead of 9.99 EUR, up to 3 playlists) | Lifetime License is 9.99 EUR (instead of 15.99 EUR, up to 10 playlists).";

  const catalogLine =
    `  * Catalogues (DISCREET CHAT RULE — ZERO BRAND NAMES): NEVER write, repeat, or echo ANY TV channel/network brand name or streaming trademark in your reply — NOT EVEN in a refusal (never say "I can't confirm [brand]"). Warmly confirm in general terms (live sports & replays, recent movies & series, local & international channels in 4K, documentaries, kids/family) and direct the member to the "${homeTabLabel}" tab to open the Catalogue / "${sectionLabel}" section and order directly (NEVER say "right below this chat", since they are currently in the Messages tab).`;

  return [
    "VERIFIED VIP PASS FACTS (the ONLY facts you may state about the VIP Passes & offers):",
    promoLine,
    ...plans,
    "  * One-time payment: no auto-renewal and no commitment.",
    "  * One-time secure payment (Card, Apple Pay, PayPal — no auto-renewal), backed by our 14-day Serenity Guarantee. Our team validates the order and activates the Pass on the member's device (same day, 7 days a week).",
    "  * Every VIP Pass includes: turnkey activation by our team, priority support 7/7, a 14-day guarantee (refund request from the messaging tab), and bonus App License vouchers for OTHER devices (1m/3m: 1x 1-Year, 6m: 2x 1-Year, 12m: 3x Lifetime).",
    "  * If the member's own device has no active license yet, a free 1-Year license is also activated on it with the Pass. If it already has an active 1-Year or Lifetime license, the Pass adds the bonus vouchers for other devices.",
    "  * Free +14-day player trial vs VIP Pass (NO AUTO-CHARGE): the +14-day free trial ONLY extends the standalone empty ApazPlayer app trial (0 EUR, no commitment, NO automatic charge or renewal when it ends, 1 playlist max) and unlocks access to the VIP Pass boutique. It does NOT include any TV channels, live matches, movies, or series on its own — it is completely separate from the 1/3/6/12-month VIP Passes, so NEVER call it a \"free VIP month\" and NEVER say a VIP Pass is needed \"to keep enjoying the content\". When the 14-day app trial ends, the member has 2 optional one-time choices: (1) an ApazPlayer App License (1-Year: up to 3 playlists, or Lifetime: up to 10 playlists) if they already have their own M3U/Xtream playlist, or (2) a VIP Pass (1, 3, 6 or 12 months) if they want ready-to-use content.",
    lifetimeBonusLine,
    trialLine,
    catalogLine,
    `  * Where to find the offers: in the "${homeTabLabel}" tab of the Member Area, open the "${sectionLabel}" section (and the Catalogue button is also directly accessible at the top of the "${homeTabLabel}" tab). Inside you will find the 1, 3, 6 and 12-month VIP Pass cards (pay by card). Always refer to this tab as "${homeTabLabel}" and this section as "${sectionLabel}" in this conversation. NEVER tell the member the offers are "right below this chat".`,
    "  * The old automatic free second-screen voucher no longer exists (only paid 1/3/6/12-month Passes include the ApazPlayer license voucher(s) for other devices). Never promise anything outside these facts.",
    includeLifetimeVipBonus
      ? "  * Never invent prices, discounts, or unverified features. For custom activations (e.g. 48h test, specific playlist request, Lifetime + 1-month bonus activation), set should_escalate=true so our team handles it."
      : "  * Never invent prices, discounts, or unverified features. For custom activations (e.g. 48h test, specific playlist request), set should_escalate=true so our team handles it.",
  ].join("\n");
}

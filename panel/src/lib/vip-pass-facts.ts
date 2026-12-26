import { getChristmasFlashSaleStatus, getPortalMultiPacks } from "@/lib/portal-packs";

function eur(cents: number): string {
  return `${(cents / 100).toFixed(2)} EUR`;
}

/**
 * Single source of truth for what the AI assistant may say about the VIP Passes.
 * Prices and savings are computed from the same catalogue used by the shop UI,
 * so the assistant can never contradict the page.
 */
export function buildVipPassFacts(): string {
  const flash = getChristmasFlashSaleStatus();
  const plans = getPortalMultiPacks().map((p) => {
    const perMonth = Math.round(p.priceCents / p.months);
    const save = p.compareAtCents - p.priceCents;
    return `  * VIP Pass ${p.months} months: ${eur(p.priceCents)} (instead of ${eur(p.compareAtCents)}, about ${eur(perMonth)}/month, you save ${eur(save)})${p.highlighted ? " - best value" : ""}`;
  });
  const promoLine =
    flash.phase === "christmas_flash"
      ? `  * Current promo: Christmas Flash Sale (${flash.jLabel}) valid until December 25 at 23:59 (Paris time). On December 26–31, discounted Year-End Holiday prices apply (29.99 / 44.99 / 69.99 EUR), then regular rates return on January 1.`
      : flash.phase === "year_end_soft"
        ? `  * Current promo: Year-End Holiday Special (${flash.jLabel}) valid until December 31 at 23:59 (Paris time). Prices automatically return to regular rates on January 1.`
        : "  * Regular pricing is active (no temporary flash sale currently running).";

  const trialLine =
    "  * 48-hour VIP Pass test: STRICTLY ON EXPLICIT REQUEST ONLY. NEVER mention, suggest, or offer a 48h/24h test proactively! ONLY if the member explicitly asks to try or test before buying (e.g. \"can I test?\", \"essai\", \"tester\", \"prueba\"), warmly confirm we can activate a 48-hour VIP Pass test on request, and set should_escalate=true so our team activates it manually.";

  const lifetimeBonusLine =
    "  * ApazPlayer Licenses: 1-Year and Lifetime licenses unlock unlimited playlists on the device. BONUS: with a Lifetime license, we can include a 1-month VIP Pass on request (permanent offer).";

  const catalogLine =
    "  * Catalogues (DISCREET CHAT RULE): DO NOT recite specific TV channel/network brand names or streaming trademarks in chat. Stay concise and general (e.g. live sports & replays, recent movies & series, local & international channels, documentaries, kids/family). Always direct the member to open the Catalogue / \"Pass VIP\" section right below the chat so they can inspect the full catalog visually and order directly.";

  return [
    "VERIFIED VIP PASS FACTS (the ONLY facts you may state about the VIP Passes & offers):",
    promoLine,
    ...plans,
    "  * One-time payment: no auto-renewal and no commitment.",
    "  * Card payment is only pre-authorized: nothing is charged until our team has validated the order and activated the Pass on the member's device (same day, 7 days a week).",
    "  * Every VIP Pass includes: turnkey activation by our team, priority support 7/7, a 14-day guarantee (refund request from the messaging tab), and a free 1-Year ApazPlayer license voucher for ANOTHER device.",
    "  * If the member's own device has no active license yet, a free 1-Year license is also activated on it with the Pass. If it already has an active 1-Year or Lifetime license, the Pass only adds the voucher for another device.",
    lifetimeBonusLine,
    trialLine,
    catalogLine,
    "  * Where to find the offers: in the Home tab of the Member Area, open the \"Pass VIP\" section (and the Catalogue button is also directly accessible at the top of the Home tab). Inside you will find the 3, 6 and 12-month VIP Pass cards (pay by card).",
    "  * The old automatic free second-screen voucher no longer exists (only paid 3/6/12-month Passes include the 1-Year ApazPlayer license voucher for another device). Never promise anything outside these facts.",
    "  * Never invent prices, discounts, or unverified features. For custom activations (e.g. 48h test, specific playlist request, Lifetime + 1-month bonus activation), set should_escalate=true so our team handles it.",
  ].join("\n");
}

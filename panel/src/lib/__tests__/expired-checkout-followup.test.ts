import test from "node:test";
import assert from "node:assert/strict";
import {
  buildExpiredCheckoutFollowupMessage,
  formatExpiredCheckoutPrice,
  resolveExpiredCheckoutItemLabel,
  resolveExpiredCheckoutSegment,
} from "../expired-checkout-followup-rules.ts";

test("resolveExpiredCheckoutSegment distinguishes license vs vip_pass", () => {
  assert.equal(resolveExpiredCheckoutSegment({}), "license");
  assert.equal(resolveExpiredCheckoutSegment({ plan_code: "b2c_lifetime" }), "license");
  assert.equal(resolveExpiredCheckoutSegment({ pack_label: "Pass VIP 1 mois" }), "vip_pass");
  assert.equal(resolveExpiredCheckoutSegment({ order_voucher: true }), "vip_pass");
});

test("resolveExpiredCheckoutItemLabel and formatExpiredCheckoutPrice", () => {
  assert.equal(
    resolveExpiredCheckoutItemLabel({ kind: "b2c_lifetime", metadata: {}, lang: "fr" }),
    "Licence À Vie ApazPlayer"
  );
  assert.equal(
    resolveExpiredCheckoutItemLabel({ kind: "b2c_1y", metadata: { pack_label: "Pass VIP 1 mois" }, lang: "en" }),
    "Pass VIP 1 mois"
  );
  assert.equal(formatExpiredCheckoutPrice(999, "fr"), "9,99 €");
  assert.equal(formatExpiredCheckoutPrice(999, "en"), "€9.99");
});

test("buildExpiredCheckoutFollowupMessage generates clean localized copy for all languages", () => {
  const langs = ["fr", "en", "es", "pt", "ar", "ja", "zh", "ru", "de", "it", "nl", "pl", "tr"] as const;
  const segments = ["license", "vip_pass"] as const;
  for (const lang of langs) {
    for (const segment of segments) {
      const msg = buildExpiredCheckoutFollowupMessage({
        lang,
        segment,
        name: "Alex",
        platform: "ps5",
        itemLabel: segment === "vip_pass" ? "Pass VIP 1 mois" : "ApazPlayer Lifetime License",
        priceText: lang === "en" ? "€9.99" : "9,99 €",
      });
      assert.ok(msg.subject.length > 3, `missing subject for ${lang}/${segment}`);
      assert.ok(msg.body.includes("PS5"), `missing platform label for ${lang}/${segment}`);
      assert.ok(!/\biptv\b/i.test(msg.body), `forbidden term in ${lang}/${segment}`);
      assert.ok(!msg.body.includes("**"), `raw markdown in ${lang}/${segment}`);
    }
  }
});

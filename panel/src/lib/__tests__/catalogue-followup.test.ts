import test from "node:test";
import assert from "node:assert/strict";
import {
  buildCatalogueFollowupMessage,
  resolveCatalogueFollowupLang,
} from "../catalogue-followup-rules.ts";

test("resolveCatalogueFollowupLang prefers event UI lang over country code", () => {
  assert.equal(resolveCatalogueFollowupLang({ eventLang: "es", countryCode: "US" }), "es");
  assert.equal(resolveCatalogueFollowupLang({ eventLang: "fr-CA", countryCode: "CA" }), "fr");
  assert.equal(resolveCatalogueFollowupLang({ eventLang: null, countryCode: "FR" }), "fr");
  assert.equal(resolveCatalogueFollowupLang({ eventLang: null, countryCode: "MX" }), "es");
  assert.equal(resolveCatalogueFollowupLang({ eventLang: null, countryCode: "BR" }), "pt");
  assert.equal(resolveCatalogueFollowupLang({ eventLang: null, countryCode: "DE" }), "de");
  assert.equal(resolveCatalogueFollowupLang({ eventLang: null, countryCode: "PL" }), "pl");
  assert.equal(resolveCatalogueFollowupLang({ eventLang: null, countryCode: "TR" }), "tr");
  assert.equal(resolveCatalogueFollowupLang({ eventLang: null, countryCode: "US" }), "en");
});

test("buildCatalogueFollowupMessage generates clean localized messages without forbidden terms", () => {
  const langs = ["fr", "en", "es", "pt", "ar", "ja", "zh", "ru", "de", "it", "nl", "pl", "tr"] as const;
  const segments = ["cart", "no_playlist", "has_playlist"] as const;
  for (const lang of langs) {
    for (const segment of segments) {
      const msg = buildCatalogueFollowupMessage({
        lang,
        segment,
        name: "Alex",
        platform: "ps5",
      });
      assert.ok(msg.subject.length > 3, `missing subject for ${lang}/${segment}`);
      assert.ok(msg.body.includes("PS5"), `missing platform label for ${lang}/${segment}`);
      assert.ok(!/\biptv\b/i.test(msg.body), `forbidden term in ${lang}/${segment}`);
      assert.ok(!msg.body.includes("**"), `raw markdown in ${lang}/${segment}`);
    }
  }
});

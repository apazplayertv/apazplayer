import test from "node:test";
import assert from "node:assert/strict";
import {
  buildCatalogueFollowupMessage,
  resolveCatalogueFollowupLang,
  shouldSkipCatalogueFollowupForMessages,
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

test("shouldSkipCatalogueFollowupForMessages allows follow-up when user wrote before opening catalogue and only AI replied", () => {
  const firstOpenMs = Date.parse("2026-12-28T03:59:02.000Z");

  // Exact APZ-RXVMN4 scenario: auto welcome, user msg 36s before catalogue open, AI reply, playlist synced
  assert.equal(
    shouldSkipCatalogueFollowupForMessages({
      firstOpenMs,
      messages: [
        { sender: "admin", body: "Your +30-day free trial is active", created_at: "2026-12-28T03:56:13.000Z" },
        { sender: "user", body: "Looking for something to get started", created_at: "2026-12-28T03:58:26.000Z" },
        { sender: "admin", body: "[[AI_ASSISTANT]]\nGreat! We have options.", created_at: "2026-12-28T03:58:29.000Z" },
        { sender: "admin", body: "Your playlist has been added and synced.", created_at: "2026-12-28T04:04:16.000Z" },
      ],
    }),
    false
  );

  // Skip if user wrote AFTER opening the catalogue
  assert.equal(
    shouldSkipCatalogueFollowupForMessages({
      firstOpenMs,
      messages: [
        { sender: "user", body: "Question about the 1 month pass", created_at: "2026-12-28T04:00:10.000Z" },
      ],
    }),
    true
  );

  // Skip if a human admin replied
  assert.equal(
    shouldSkipCatalogueFollowupForMessages({
      firstOpenMs,
      messages: [
        { sender: "admin", body: "Hello, I can help you choose your pack!", created_at: "2026-12-28T04:02:00.000Z" },
      ],
    }),
    true
  );
});

import test from "node:test";
import assert from "node:assert/strict";
import {
  hasActiveLongerVipPass,
  isEndingSoonDue,
  isFollowupDue,
  isMidPassNudgeDue,
} from "../vip-bonus-followup-rules.ts";

test("isFollowupDue returns true for recently expired pass with no prior followup", () => {
  const nowMs = Date.parse("2026-12-21T16:00:00.000Z");
  assert.equal(
    isFollowupDue({
      endsAt: "2026-12-21T15:30:00.000Z",
      nowMs,
    }),
    true
  );
});

test("isFollowupDue returns false for active (not yet expired) pass", () => {
  const nowMs = Date.parse("2026-12-21T16:00:00.000Z");
  assert.equal(
    isFollowupDue({
      endsAt: "2026-12-21T17:00:00.000Z",
      nowMs,
    }),
    false
  );
});

test("isFollowupDue returns false when expired beyond lookback window", () => {
  const nowMs = Date.parse("2026-12-21T16:00:00.000Z");
  assert.equal(
    isFollowupDue({
      endsAt: "2026-12-19T12:00:00.000Z",
      nowMs,
      lookbackHours: 24,
    }),
    false
  );
});

test("isFollowupDue prevents duplicate send for same cycle, but allows after 24h extension", () => {
  const nowMs = Date.parse("2026-12-21T16:00:00.000Z");
  const endsAt = "2026-12-21T15:00:00.000Z";

  // Already sent after endsAt -> skip
  assert.equal(
    isFollowupDue({
      endsAt,
      handledAtMs: Date.parse("2026-12-21T15:05:00.000Z"),
      nowMs,
    }),
    false
  );

  // Sent for an earlier cycle before extension -> due again
  assert.equal(
    isFollowupDue({
      endsAt,
      handledAtMs: Date.parse("2026-12-20T15:05:00.000Z"),
      nowMs,
    }),
    true
  );
});

test("hasActiveLongerVipPass skips 1m/3m/6m/12m upgrades but not 24h, 48h or null", () => {
  assert.equal(hasActiveLongerVipPass(null), false);
  assert.equal(hasActiveLongerVipPass({ plan: "24h" }), false);
  assert.equal(hasActiveLongerVipPass({ plan: "48h" }), false);
  assert.equal(hasActiveLongerVipPass({ plan: "1m" }), true);
  assert.equal(hasActiveLongerVipPass({ plan: "3m" }), true);
  assert.equal(hasActiveLongerVipPass({ plan: "6m" }), true);
  assert.equal(hasActiveLongerVipPass({ plan: "12m" }), true);
});

test("isMidPassNudgeDue returns true when <= 12h and > 2h remain and app was never opened after activation", () => {
  const activatedAt = "2026-12-21T00:00:00.000Z";
  const endsAt = "2026-12-22T00:00:00.000Z";
  const nowMs = Date.parse("2026-12-21T12:15:00.000Z"); // 11h45 remaining

  assert.equal(
    isMidPassNudgeDue({
      activatedAt,
      endsAt,
      lastSeenAt: "2026-12-20T22:00:00.000Z", // before activation
      nowMs,
    }),
    true
  );

  assert.equal(
    isMidPassNudgeDue({
      activatedAt,
      endsAt,
      lastSeenAt: null,
      nowMs,
    }),
    true
  );
});

test("isMidPassNudgeDue skips when > 12h remain, <= 2h remain, already connected, or already nudged", () => {
  const activatedAt = "2026-12-21T00:00:00.000Z";
  const endsAt = "2026-12-22T00:00:00.000Z";

  // 12h41 remaining -> too early
  assert.equal(
    isMidPassNudgeDue({
      activatedAt,
      endsAt,
      lastSeenAt: null,
      nowMs: Date.parse("2026-12-21T11:19:00.000Z"),
    }),
    false
  );

  // 1h30 remaining -> too close to expiry (followup handles it)
  assert.equal(
    isMidPassNudgeDue({
      activatedAt,
      endsAt,
      lastSeenAt: null,
      nowMs: Date.parse("2026-12-21T22:30:00.000Z"),
    }),
    false
  );

  // Connected on app after activation -> skip
  assert.equal(
    isMidPassNudgeDue({
      activatedAt,
      endsAt,
      lastSeenAt: "2026-12-21T03:00:00.000Z",
      nowMs: Date.parse("2026-12-21T12:15:00.000Z"),
    }),
    false
  );

  // Already nudged during this cycle -> skip
  assert.equal(
    isMidPassNudgeDue({
      activatedAt,
      endsAt,
      lastSeenAt: null,
      nudgedAtMs: Date.parse("2026-12-21T08:00:00.000Z"),
      nowMs: Date.parse("2026-12-21T12:15:00.000Z"),
    }),
    false
  );
});

test("isEndingSoonDue returns true only when 0 < remaining <= 2h and not alerted this cycle", () => {
  const activatedAt = "2026-12-21T05:30:00.000Z";
  const endsAt = "2026-12-22T05:30:00.000Z";

  // 1h remaining -> due
  assert.equal(
    isEndingSoonDue({
      activatedAt,
      endsAt,
      nowMs: Date.parse("2026-12-22T04:30:00.000Z"),
    }),
    true
  );

  // 3h remaining -> too early
  assert.equal(
    isEndingSoonDue({
      activatedAt,
      endsAt,
      nowMs: Date.parse("2026-12-22T02:30:00.000Z"),
    }),
    false
  );

  // Already expired -> false (followup handles it)
  assert.equal(
    isEndingSoonDue({
      activatedAt,
      endsAt,
      nowMs: Date.parse("2026-12-22T05:31:00.000Z"),
    }),
    false
  );

  // Already alerted during this cycle -> false
  assert.equal(
    isEndingSoonDue({
      activatedAt,
      endsAt,
      alertedAtMs: Date.parse("2026-12-22T03:45:00.000Z"),
      nowMs: Date.parse("2026-12-22T04:30:00.000Z"),
    }),
    false
  );
});

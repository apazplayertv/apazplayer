import test from "node:test";
import assert from "node:assert/strict";
import {
  formatCountdown,
  formatSupportPresenceForAi,
  getHumanSupportStatus,
  isHumanSupportOpenAt,
  resolveEffectiveSupportStatus,
} from "../support-hours.ts";

test("isHumanSupportOpenAt handles Paris winter time (CET, UTC+1)", () => {
  // 2026-12-25: Paris is UTC+1
  assert.equal(isHumanSupportOpenAt(new Date("2026-12-25T10:59:00Z")), false); // 11:59 Paris
  assert.equal(isHumanSupportOpenAt(new Date("2026-12-25T11:00:00Z")), true); // 12:00 Paris
  assert.equal(isHumanSupportOpenAt(new Date("2026-12-25T23:00:00Z")), true); // 00:00 Paris
  assert.equal(isHumanSupportOpenAt(new Date("2026-12-26T04:59:00Z")), true); // 05:59 Paris
  assert.equal(isHumanSupportOpenAt(new Date("2026-12-26T05:00:00Z")), false); // 06:00 Paris
});

test("isHumanSupportOpenAt handles Paris summer time (CEST, UTC+2)", () => {
  // 2026-07-15: Paris is UTC+2
  assert.equal(isHumanSupportOpenAt(new Date("2026-07-15T09:59:00Z")), false); // 11:59 Paris
  assert.equal(isHumanSupportOpenAt(new Date("2026-07-15T10:00:00Z")), true); // 12:00 Paris
  assert.equal(isHumanSupportOpenAt(new Date("2026-07-16T03:59:00Z")), true); // 05:59 Paris
  assert.equal(isHumanSupportOpenAt(new Date("2026-07-16T04:00:00Z")), false); // 06:00 Paris
});

test("getHumanSupportStatus converts 12:00-06:00 Paris to local timezones accurately", () => {
  // 2026-12-25 14:00 UTC = 15:00 Paris (open)
  const now = new Date("2026-12-25T14:00:00Z");

  const paris = getHumanSupportStatus(now, "Europe/Paris", "fr-FR");
  assert.equal(paris.isOpen, true);
  assert.equal(paris.openTimeLabel, "12:00");
  assert.equal(paris.closeTimeLabel, "06:00");
  assert.equal(paris.minutesUntilChange, 15 * 60);

  // America/Toronto in winter is UTC-5 (6h behind Paris)
  const toronto = getHumanSupportStatus(now, "America/Toronto", "fr-FR");
  assert.equal(toronto.isOpen, true);
  assert.equal(toronto.openTimeLabel, "06:00");
  assert.equal(toronto.closeTimeLabel, "00:00");

  // America/Martinique is UTC-4 (5h behind Paris in winter)
  const martinique = getHumanSupportStatus(now, "America/Martinique", "fr-FR");
  assert.equal(martinique.isOpen, true);
  assert.equal(martinique.openTimeLabel, "07:00");
  assert.equal(martinique.closeTimeLabel, "01:00");

  // Asia/Tokyo is UTC+9 (8h ahead of Paris in winter)
  const tokyo = getHumanSupportStatus(now, "Asia/Tokyo", "fr-FR");
  assert.equal(tokyo.isOpen, true);
  assert.equal(tokyo.openTimeLabel, "20:00");
  assert.equal(tokyo.closeTimeLabel, "14:00");
});

test("getHumanSupportStatus computes closed state and countdown correctly", () => {
  // 2026-12-25 08:30 UTC = 09:30 Paris (closed, opens in 2h30 = 150 min)
  const now = new Date("2026-12-25T08:30:00Z");
  const paris = getHumanSupportStatus(now, "Europe/Paris", "fr-FR");
  assert.equal(paris.isOpen, false);
  assert.equal(paris.nextChangeTimeLabel, "12:00");
  assert.equal(paris.minutesUntilChange, 150);
  assert.equal(formatCountdown(paris.minutesUntilChange), "2h30");
});

test("getHumanSupportStatus falls back to Europe/Paris on invalid timezone", () => {
  const now = new Date("2026-12-25T14:00:00Z");
  const status = getHumanSupportStatus(now, "Invalid/Zone_Name", "fr-FR");
  assert.equal(status.timeZone, "Europe/Paris");
  assert.equal(status.openTimeLabel, "12:00");
  assert.equal(status.closeTimeLabel, "06:00");
});

test("formatCountdown handles minutes, exact hours, and mixed values", () => {
  assert.equal(formatCountdown(0), "1 min");
  assert.equal(formatCountdown(45), "45 min");
  assert.equal(formatCountdown(120), "2h");
  assert.equal(formatCountdown(135), "2h15");
});

test("resolveEffectiveSupportStatus handles manual online override outside schedule", () => {
  // 2026-12-25 08:30 UTC = 09:30 Paris (normally closed)
  const now = new Date("2026-12-25T08:30:00Z");
  const status = resolveEffectiveSupportStatus(
    { mode: "online", returnAt: null, reason: null },
    now,
    "Europe/Paris",
    "fr-FR"
  );
  assert.equal(status.isOpen, true);
  assert.equal(status.scheduleIsOpen, true);
  assert.equal(status.effectiveState, "online");
  assert.equal(status.isManualOverride, true);
});

test("resolveEffectiveSupportStatus handles offline override with future returnAt and local timezone", () => {
  // 2026-12-25 14:00 UTC = 15:00 Paris (normally open), back at 15:00 UTC = 16:00 Paris
  const now = new Date("2026-12-25T14:00:00Z");
  const returnAt = "2026-12-25T15:00:00Z";
  const paris = resolveEffectiveSupportStatus(
    { mode: "offline", returnAt, reason: "break" },
    now,
    "Europe/Paris",
    "fr-FR"
  );
  assert.equal(paris.isOpen, false);
  assert.equal(paris.effectiveState, "offline");
  assert.equal(paris.returnTimeLabel, "16:00");
  assert.equal(paris.minutesUntilReturn, 60);
  assert.equal(paris.reason, "break");
  assert.equal(paris.returnOverdue, false);

  // America/Toronto in winter is UTC-5 => 15:00 UTC = 10:00
  const toronto = resolveEffectiveSupportStatus(
    { mode: "offline", returnAt, reason: "break" },
    now,
    "America/Toronto",
    "fr-FR"
  );
  assert.equal(toronto.returnTimeLabel, "10:00");
});

test("resolveEffectiveSupportStatus shows returning_soon when returnAt passed <= 4h ago", () => {
  const now = new Date("2026-12-25T15:20:00Z");
  const status = resolveEffectiveSupportStatus(
    { mode: "offline", returnAt: "2026-12-25T15:00:00Z", reason: "back_soon" },
    now,
    "Europe/Paris",
    "fr-FR"
  );
  assert.equal(status.isOpen, false);
  assert.equal(status.effectiveState, "returning_soon");
  assert.equal(status.returnOverdue, true);
  assert.equal(status.minutesUntilReturn, 0);
});

test("resolveEffectiveSupportStatus falls back to online when returnAt is overdue > 4h", () => {
  // 2026-12-25 20:00 UTC = 21:00 Paris (open on schedule)
  const now = new Date("2026-12-25T20:00:00Z");
  const status = resolveEffectiveSupportStatus(
    { mode: "offline", returnAt: "2026-12-25T15:00:00Z", reason: "break" },
    now,
    "Europe/Paris",
    "fr-FR"
  );
  assert.equal(status.mode, "online");
  assert.equal(status.isManualOverride, false);
  assert.equal(status.isOpen, true);
  assert.equal(status.effectiveState, "online");
});

test("formatSupportPresenceForAi reflects live state without false promises", () => {
  const now = new Date("2026-12-25T14:00:00Z");
  const offline = formatSupportPresenceForAi(
    { mode: "offline", returnAt: "2026-12-25T15:00:00Z", reason: "break" },
    now
  );
  assert.match(offline, /OFFLINE\/AWAY/);
  assert.match(offline, /16:00 Europe\/Paris/);
  assert.match(offline, /~1h/);

  const returning = formatSupportPresenceForAi(
    { mode: "offline", returnAt: "2026-12-25T13:50:00Z", reason: "back_soon" },
    now
  );
  assert.match(returning, /return very soon/i);
});

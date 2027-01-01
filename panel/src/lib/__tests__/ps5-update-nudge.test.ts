import assert from "node:assert/strict";
import test from "node:test";
import { isVersionBelow } from "../ps5-update-nudge-rules.ts";

test("isVersionBelow compares numeric semver versions against 1.0.60", () => {
  assert.equal(isVersionBelow("1.0.8", "1.0.60"), true);
  assert.equal(isVersionBelow("1.0.30", "1.0.60"), true);
  assert.equal(isVersionBelow("1.0.49", "1.0.60"), true);
  assert.equal(isVersionBelow("v1.0.59", "1.0.60"), true);
  assert.equal(isVersionBelow("1.0.60", "1.0.60"), false);
  assert.equal(isVersionBelow("1.0.79", "1.0.60"), false);
  assert.equal(isVersionBelow("1.1.0", "1.0.60"), false);
  assert.equal(isVersionBelow(null, "1.0.60"), false);
  assert.equal(isVersionBelow("", "1.0.60"), false);
});

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { analyzePs5IpGroups } from "../ps5-trial-reset.ts";

describe("analyzePs5IpGroups", () => {
  it("classifies same-day PS5 pair with free offer as same_ip, not reset_suspect", () => {
    const map = analyzePs5IpGroups([
      {
        id: "dev-1",
        platform: "ps5",
        last_ip: "103.112.10.57",
        status: "trial",
        effective_status: "trial",
        note: "Offre +1 mois offert (VIP)",
        created_at: "2026-12-27T11:00:44.000Z",
        trial_ends_at: "2027-01-29T11:00:44.000Z",
      },
      {
        id: "dev-2",
        platform: "ps5",
        last_ip: "103.112.10.57",
        status: "trial",
        effective_status: "trial",
        note: "Offre +1 mois offert (VIP)",
        created_at: "2026-12-27T11:38:56.000Z",
        trial_ends_at: "2027-01-29T11:38:56.000Z",
      },
    ]);

    assert.equal(map.get("dev-1")?.kind, "same_ip");
    assert.equal(map.get("dev-2")?.kind, "same_ip");
    assert.equal(map.get("dev-1")?.count, 2);
  });

  it("does not flag paid PS5 devices as reset_suspect even if they claimed the free offer", () => {
    const map = analyzePs5IpGroups([
      {
        id: "paid-1",
        platform: "ps5",
        last_ip: "88.165.207.153",
        status: "active_1y",
        effective_status: "active_1y",
        note: "Offre +1 mois offert (VIP)",
        created_at: "2026-12-21T21:28:24.000Z",
        trial_ends_at: "2026-12-21T21:28:24.000Z",
      },
      {
        id: "paid-2",
        platform: "ps5",
        last_ip: "88.165.207.153",
        status: "active_1y",
        effective_status: "active_1y",
        note: "Offre +1 mois offert (VIP)",
        created_at: "2026-12-22T20:37:26.000Z",
        trial_ends_at: "2026-12-22T20:37:26.000Z",
      },
    ]);

    assert.equal(map.get("paid-1")?.kind, "same_ip");
    assert.equal(map.get("paid-2")?.kind, "same_ip");
  });

  it("flags unpaid PS5 pair created after the older trial expired as reset_suspect", () => {
    const map = analyzePs5IpGroups([
      {
        id: "old",
        platform: "ps5",
        last_ip: "1.2.3.4",
        status: "trial",
        effective_status: "expired",
        note: null,
        created_at: "2026-12-01T10:00:00.000Z",
        trial_ends_at: "2026-12-04T10:00:00.000Z",
      },
      {
        id: "new",
        platform: "ps5",
        last_ip: "1.2.3.4",
        status: "trial",
        effective_status: "trial",
        note: null,
        created_at: "2026-12-05T10:00:00.000Z",
        trial_ends_at: "2026-12-08T10:00:00.000Z",
      },
    ]);

    assert.equal(map.get("old")?.kind, "reset_suspect");
    assert.equal(map.get("new")?.kind, "reset_suspect");
  });

  it("flags unpaid PS5 pair created >= 48h after an older device claimed the free offer", () => {
    const map = analyzePs5IpGroups([
      {
        id: "old",
        platform: "ps5",
        last_ip: "5.6.7.8",
        status: "trial",
        effective_status: "trial",
        note: "Offre +1 mois offert (VIP)",
        created_at: "2026-12-01T10:00:00.000Z",
        trial_ends_at: "2027-01-03T10:00:00.000Z",
      },
      {
        id: "new",
        platform: "ps5",
        last_ip: "5.6.7.8",
        status: "trial",
        effective_status: "trial",
        note: null,
        created_at: "2026-12-04T12:00:00.000Z",
        trial_ends_at: "2026-12-07T12:00:00.000Z",
      },
    ]);

    assert.equal(map.get("old")?.kind, "reset_suspect");
    assert.equal(map.get("new")?.kind, "reset_suspect");
  });

  it("ignores non-PS5 devices and unknown IPs", () => {
    const map = analyzePs5IpGroups([
      { id: "a", platform: "android_tv", last_ip: "1.2.3.4", status: "expired" },
      { id: "b", platform: "android_tv", last_ip: "1.2.3.4", status: "trial" },
      { id: "c", platform: "ps5", last_ip: "unknown", status: "expired" },
      { id: "d", platform: "ps5", last_ip: "unknown", status: "trial" },
    ]);

    assert.equal(map.size, 0);
  });
});

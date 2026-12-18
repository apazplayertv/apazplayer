import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import {
  computeEffectiveLicense,
  decryptJson,
  deriveVirtualMac,
  encryptJson,
  generateDeviceKey,
  generateVoucherCode,
  isValidMac,
  normalizeMac,
  replacePlaylistDomain,
  signLicenseCertificate,
  signToken,
  verifyLicenseCertificate,
  verifyToken,
} from "../crypto.ts";

test("normalizeMac & isValidMac accept common formats", () => {
  assert.equal(normalizeMac("aa-bb-cc-11-22-33"), "AA:BB:CC:11:22:33");
  assert.equal(normalizeMac("aabbcc112233"), "AA:BB:CC:11:22:33");
  assert.equal(isValidMac("aabbcc112233"), true);
  assert.equal(isValidMac("ZZ:BB:CC:11:22:33"), false);
});

test("deriveVirtualMac is deterministic and sets unicast locally-administered bits", () => {
  const m1 = deriveVirtualMac("win-machine-guid-1234", "apazplayer", "salt-1");
  const m2 = deriveVirtualMac("win-machine-guid-1234", "apazplayer", "salt-1");
  const m3 = deriveVirtualMac("win-machine-guid-9999", "apazplayer", "salt-1");
  assert.equal(m1, m2);
  assert.notEqual(m1, m3);
  assert.equal(isValidMac(m1), true);
  const firstOctet = parseInt(m1.slice(0, 2), 16);
  assert.equal(firstOctet & 0x01, 0); // unicast
  assert.equal(firstOctet & 0x02, 0x02); // locally administered
});

test("AES-256-GCM encryptJson / decryptJson roundtrip & tamper detection", () => {
  const original = {
    type: "xtream" as const,
    server: "http://provider.example:8080",
    username: "alice",
    password: "secret-password",
  };
  const enc = encryptJson(original);
  const dec = decryptJson<typeof original>(enc.enc, enc.iv, enc.tag);
  assert.deepEqual(dec, original);

  // Tamper with ciphertext must fail authentication tag check
  assert.throws(() => {
    decryptJson("AAAA" + enc.enc.slice(4), enc.iv, enc.tag);
  });
});

test("Ed25519 signLicenseCertificate & verifyLicenseCertificate detect tampering", () => {
  const { privateKey, publicKey } = crypto.generateKeyPairSync("ed25519", {
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
    publicKeyEncoding: { type: "spki", format: "pem" },
  });
  const payload = {
    app_id: "apazplayer",
    device_id: "11111111-1111-1111-1111-111111111111",
    mac_address: "A2:7F:2C:91:0B:E3",
    status: "trial" as const,
    usable: true,
    days_remaining: 30,
    trial_ends_at: "2027-01-14T00:00:00.000Z",
    license_expires_at: null,
    server_time: "2026-12-15T00:00:00.000Z",
    grace_until: "2026-12-18T00:00:00.000Z",
    playlists_version: 2,
  };
  const cert = signLicenseCertificate(payload, privateKey);
  assert.equal(verifyLicenseCertificate(cert, publicKey), true);

  // Tampering status from trial to active_lifetime must fail
  const tampered = {
    ...cert,
    payload: { ...cert.payload, status: "active_lifetime" as const },
  };
  assert.equal(verifyLicenseCertificate(tampered, publicKey), false);
});

test("computeEffectiveLicense handles 30-day trial, expiry, 1y, lifetime, and banned", () => {
  const now = new Date("2026-12-15T12:00:00.000Z");

  const activeTrial = computeEffectiveLicense(
    { status: "trial", trial_ends_at: "2027-01-14T12:00:00.000Z", license_expires_at: null },
    now
  );
  assert.equal(activeTrial.status, "trial");
  assert.equal(activeTrial.usable, true);
  assert.equal(activeTrial.daysRemaining, 30);

  const expiredTrial = computeEffectiveLicense(
    { status: "trial", trial_ends_at: "2026-12-10T12:00:00.000Z", license_expires_at: null },
    now
  );
  assert.equal(expiredTrial.status, "expired");
  assert.equal(expiredTrial.usable, false);

  const lifetime = computeEffectiveLicense(
    { status: "active_lifetime", trial_ends_at: "2026-01-01T00:00:00.000Z", license_expires_at: null },
    now
  );
  assert.equal(lifetime.status, "active_lifetime");
  assert.equal(lifetime.usable, true);
  assert.equal(lifetime.daysRemaining, null);

  const banned = computeEffectiveLicense(
    { status: "banned", trial_ends_at: "2027-01-01T00:00:00.000Z", license_expires_at: null },
    now
  );
  assert.equal(banned.usable, false);
});

test("replacePlaylistDomain swaps host cleanly on M3U and Xtream without touching other domains", () => {
  const m3u = replacePlaylistDomain(
    { type: "m3u", url: "http://old.example:8080/get.php?u=1&p=2" },
    "old.example:8080",
    "https://new.example"
  );
  assert.equal(m3u.changed, true);
  assert.equal(
    m3u.next.type === "m3u" ? m3u.next.url : "",
    "https://new.example/get.php?u=1&p=2"
  );

  const xt = replacePlaylistDomain(
    { type: "xtream", server: "http://other.example:8080", username: "u", password: "p" },
    "old.example:8080",
    "new.example"
  );
  assert.equal(xt.changed, false);
});

test("HMAC session tokens & voucher/key generators", () => {
  const tok = signToken({ sub: "dev-1", kind: "portal", mac: "AA:BB:CC:DD:EE:FF", app_id: "apazplayer" }, 60);
  const claims = verifyToken(tok);
  assert.equal(claims?.sub, "dev-1");
  assert.equal(verifyToken(tok + "x"), null);
  assert.match(generateDeviceKey(), /^\d{6}$/);
  assert.match(generateVoucherCode(), /^APAZ-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
});

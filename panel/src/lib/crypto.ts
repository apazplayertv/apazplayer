import crypto from "node:crypto";
import type {
  DeviceRow,
  LicenseCertificatePayload,
  LicenseStatus,
  PlaylistPayload,
  SignedLicenseCertificate,
} from "./types";

const MAC_REGEX = /^([0-9A-F]{2}:){5}[0-9A-F]{2}$/;
const VOUCHER_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

let ephemeralDevKeyPair: { privateKey: string; publicKey: string } | null = null;

function getEphemeralDevKeys() {
  if (!ephemeralDevKeyPair) {
    const pair = crypto.generateKeyPairSync("ed25519", {
      privateKeyEncoding: { type: "pkcs8", format: "pem" },
      publicKeyEncoding: { type: "spki", format: "pem" },
    });
    ephemeralDevKeyPair = pair;
  }
  return ephemeralDevKeyPair;
}

function getEncryptionKey(): Buffer {
  const hex = process.env.PLAYLIST_ENCRYPTION_KEY_HEX?.trim();
  if (hex && /^[0-9a-fA-F]{64}$/.test(hex)) {
    return Buffer.from(hex, "hex");
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("PLAYLIST_ENCRYPTION_KEY_HEX (64 hex chars) is required in production");
  }
  return crypto.createHash("sha256").update("apazplayer-dev-playlist-key").digest();
}

function getSessionSecret(): Buffer {
  const hex = process.env.SESSION_SECRET_HEX?.trim();
  if (hex && hex.length >= 32) {
    return Buffer.from(hex, "utf8");
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET_HEX is required in production");
  }
  return Buffer.from("apazplayer-dev-session-secret-change-me", "utf8");
}

function getEd25519PrivateKeyPem(): string {
  const b64 = process.env.LICENSE_ED25519_PRIVATE_KEY_B64?.trim();
  if (b64) {
    return Buffer.from(b64, "base64").toString("utf8");
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("LICENSE_ED25519_PRIVATE_KEY_B64 is required in production");
  }
  return getEphemeralDevKeys().privateKey;
}

export function getEd25519PublicKeyPem(): string {
  const b64 = process.env.LICENSE_ED25519_PUBLIC_KEY_B64?.trim();
  if (b64) {
    return Buffer.from(b64, "base64").toString("utf8");
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("LICENSE_ED25519_PUBLIC_KEY_B64 is required in production");
  }
  return getEphemeralDevKeys().publicKey;
}

/** Normalize MAC strings like "aa-bb-cc-dd-ee-ff" or "aabbccddeeff" to "AA:BB:CC:DD:EE:FF". */
export function normalizeMac(raw: string): string {
  const cleaned = String(raw || "")
    .trim()
    .toUpperCase()
    .replace(/[^0-9A-F]/g, "");
  if (cleaned.length !== 12) {
    return String(raw || "").trim().toUpperCase();
  }
  return cleaned.match(/.{2}/g)!.join(":");
}

export function isValidMac(mac: string): boolean {
  return MAC_REGEX.test(normalizeMac(mac));
}

/**
 * Derive a deterministic, locally-administered unicast virtual MAC address
 * from a hardware fingerprint + appId + server salt.
 */
export function deriveVirtualMac(
  hardwareFingerprint: string,
  appId = "apazplayer",
  salt?: string
): string {
  const resolvedSalt = salt?.trim() || process.env.MAC_DERIVATION_SALT?.trim();
  if (!resolvedSalt && process.env.NODE_ENV === "production") {
    throw new Error("MAC_DERIVATION_SALT is required in production");
  }
  const effectiveSalt = resolvedSalt || "apazplayer-dev-mac-salt";
  const digest = crypto
    .createHmac("sha256", effectiveSalt)
    .update(`${appId}:${hardwareFingerprint.trim()}`)
    .digest();
  const bytes = Uint8Array.from(digest.subarray(0, 6));
  // Unicast (bit 0 = 0), Locally Administered (bit 1 = 1)
  bytes[0] = (bytes[0] & 0xfe) | 0x02;
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0").toUpperCase())
    .join(":");
}

export function generateRandomVirtualMac(): string {
  const bytes = crypto.randomBytes(6);
  bytes[0] = (bytes[0] & 0xfe) | 0x02;
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0").toUpperCase())
    .join(":");
}

export function generateDeviceKey(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export function hashSecret(value: string): string {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(String(value).trim())
    .digest("hex");
}

export function verifySecret(value: string, expectedHash: string): boolean {
  const candidate = hashSecret(value);
  const a = Buffer.from(candidate, "hex");
  const b = Buffer.from(expectedHash, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function hashFingerprint(fingerprint: string): string {
  return crypto
    .createHash("sha256")
    .update(`fp:${fingerprint.trim()}`)
    .digest("hex");
}

export function encryptString(plaintext: string): {
  enc: string;
  iv: string;
  tag: string;
} {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return {
    enc: encrypted.toString("base64"),
    iv: iv.toString("base64"),
    tag: tag.toString("base64"),
  };
}

export function decryptString(enc: string, iv: string, tag: string): string {
  const key = getEncryptionKey();
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(iv, "base64")
  );
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(enc, "base64")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}

export function encryptJson<T>(data: T): { enc: string; iv: string; tag: string } {
  return encryptString(JSON.stringify(data));
}

export function decryptJson<T>(enc: string, iv: string, tag: string): T {
  return JSON.parse(decryptString(enc, iv, tag)) as T;
}

/** Canonical deterministic JSON serialization for cryptographic signing. */
export function canonicalJson(obj: unknown): string {
  if (obj === null || typeof obj !== "object") {
    return JSON.stringify(obj);
  }
  if (Array.isArray(obj)) {
    return `[${obj.map(canonicalJson).join(",")}]`;
  }
  const entries = Object.entries(obj as Record<string, unknown>).sort(([a], [b]) =>
    a.localeCompare(b)
  );
  return `{${entries
    .map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`)
    .join(",")}}`;
}

export function signLicenseCertificate(
  payload: LicenseCertificatePayload,
  privateKeyPem?: string
): SignedLicenseCertificate {
  const pem = privateKeyPem || getEd25519PrivateKeyPem();
  const canonical = canonicalJson(payload);
  const signature = crypto.sign(null, Buffer.from(canonical, "utf8"), pem);
  return {
    payload,
    signature_b64: signature.toString("base64"),
    alg: "Ed25519",
  };
}

export function verifyLicenseCertificate(
  cert: SignedLicenseCertificate,
  publicKeyPem?: string
): boolean {
  try {
    const pem = publicKeyPem || getEd25519PublicKeyPem();
    const canonical = canonicalJson(cert.payload);
    return crypto.verify(
      null,
      Buffer.from(canonical, "utf8"),
      pem,
      Buffer.from(cert.signature_b64, "base64")
    );
  } catch {
    return false;
  }
}

export interface SignedTokenClaims {
  sub: string;
  kind: "portal" | "device" | "vip" | "vip_boutique";
  mac: string;
  app_id: string;
  exp: number;
}

export function signToken(
  claims: Omit<SignedTokenClaims, "exp">,
  ttlSeconds = 60 * 60 * 12
): string {
  const full: SignedTokenClaims = {
    ...claims,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const body = Buffer.from(JSON.stringify(full), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(body)
    .digest("base64url");
  return `${body}.${sig}`;
}

export function verifyToken(token: string): SignedTokenClaims | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [body, sig] = parts;
    const expected = crypto
      .createHmac("sha256", getSessionSecret())
      .update(body)
      .digest("base64url");
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const claims = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8")
    ) as SignedTokenClaims;
    if (!claims.exp || claims.exp < Math.floor(Date.now() / 1000)) return null;
    return claims;
  } catch {
    return null;
  }
}

export function generateVoucherCode(prefix = "APAZ"): string {
  const block = () => {
    let out = "";
    for (let i = 0; i < 4; i++) {
      out += VOUCHER_ALPHABET[crypto.randomInt(0, VOUCHER_ALPHABET.length)];
    }
    return out;
  };
  return `${prefix}-${block()}-${block()}`;
}

export function isPs5FreeOfferDevice(
  device: Pick<DeviceRow, "platform" | "status" | "license_activated_at">
): boolean {
  return (
    device.platform === "ps5" &&
    device.status === "active_1y" &&
    !device.license_activated_at
  );
}

export function computeEffectiveLicense(
  device: Pick<DeviceRow, "status" | "trial_ends_at" | "license_expires_at">,
  now = new Date()
): {
  status: LicenseStatus;
  usable: boolean;
  daysRemaining: number | null;
} {
  const nowMs = now.getTime();
  if (device.status === "banned") {
    return { status: "banned", usable: false, daysRemaining: 0 };
  }
  if (device.status === "active_lifetime") {
    return { status: "active_lifetime", usable: true, daysRemaining: null };
  }
  if (device.status === "active_1y" && device.license_expires_at) {
    const expMs = new Date(device.license_expires_at).getTime();
    if (expMs > nowMs) {
      return {
        status: "active_1y",
        usable: true,
        daysRemaining: Math.max(1, Math.ceil((expMs - nowMs) / 86_400_000)),
      };
    }
    return { status: "expired", usable: false, daysRemaining: 0 };
  }
  if (device.status === "trial") {
    const trialEndMs = new Date(device.trial_ends_at).getTime();
    if (trialEndMs > nowMs) {
      return {
        status: "trial",
        usable: true,
        daysRemaining: Math.max(1, Math.ceil((trialEndMs - nowMs) / 86_400_000)),
      };
    }
    return { status: "expired", usable: false, daysRemaining: 0 };
  }
  return { status: "expired", usable: false, daysRemaining: 0 };
}

export function extractHostPreview(payload: PlaylistPayload): string {
  try {
    const raw = payload.type === "m3u" ? payload.url : payload.server;
    const u = new URL(raw);
    return u.host;
  } catch {
    return "";
  }
}

export function replacePlaylistDomain(
  payload: PlaylistPayload,
  oldHost: string,
  newHost: string
): { changed: boolean; next: PlaylistPayload } {
  const normalizeHostInput = (value: string) =>
    value
      .trim()
      .replace(/^https?:\/\//i, "")
      .replace(/\/+$/, "");

  const oldClean = normalizeHostInput(oldHost);
  const newClean = normalizeHostInput(newHost);
  if (!oldClean || !newClean) return { changed: false, next: payload };

  const swapUrl = (rawUrl: string): { changed: boolean; url: string } => {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.host.toLowerCase() === oldClean.toLowerCase()) {
        const hasProtocol = /^https?:\/\//i.test(newHost.trim());
        const target = new URL(hasProtocol ? newHost.trim() : `${parsed.protocol}//${newClean}`);
        parsed.protocol = target.protocol;
        parsed.hostname = target.hostname;
        parsed.port = target.port;
        return { changed: true, url: parsed.toString() };
      }
      return { changed: false, url: rawUrl };
    } catch {
      return { changed: false, url: rawUrl };
    }
  };

  if (payload.type === "m3u") {
    const res = swapUrl(payload.url);
    return { changed: res.changed, next: { ...payload, url: res.url } };
  }
  const res = swapUrl(payload.server);
  return { changed: res.changed, next: { ...payload, server: res.url } };
}

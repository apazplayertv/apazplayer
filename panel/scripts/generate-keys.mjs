#!/usr/bin/env node
import crypto from "node:crypto";

const { privateKey, publicKey } = crypto.generateKeyPairSync("ed25519", {
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
  publicKeyEncoding: { type: "spki", format: "pem" },
});

const privB64 = Buffer.from(privateKey, "utf8").toString("base64");
const pubB64 = Buffer.from(publicKey, "utf8").toString("base64");
const playlistKey = crypto.randomBytes(32).toString("hex");
const sessionSecret = crypto.randomBytes(32).toString("hex");
const macSalt = crypto.randomBytes(24).toString("hex");

console.log("# Copiez ces variables dans .env.local et dans les Environment Variables Vercel :");
console.log(`LICENSE_ED25519_PRIVATE_KEY_B64=${privB64}`);
console.log(`LICENSE_ED25519_PUBLIC_KEY_B64=${pubB64}`);
console.log(`PLAYLIST_ENCRYPTION_KEY_HEX=${playlistKey}`);
console.log(`SESSION_SECRET_HEX=${sessionSecret}`);
console.log(`MAC_DERIVATION_SALT=${macSalt}`);
console.log("\n# Clé publique Ed25519 (PEM) à embarquer dans les clients ApazPlayer :");
console.log(publicKey.trim());

/**
 * Détection interne (admin uniquement) des passages automatisés ou manuels
 * issus des datacenters/réseaux corporate des stores (Google Play, Amazon,
 * Apple, Samsung, LG).
 *
 * IMPORTANT : utilisé exclusivement pour étiqueter/filtrer le tableau de bord
 * super-admin (stats, carte, alertes « Nouveau »). Ne modifie JAMAIS ce que
 * l'application ou le portail membre sert aux utilisateurs.
 */

export type ReviewBotVendor = "Google" | "Amazon" | "Apple" | "Samsung" | "LG";

export interface ReviewBotDetection {
  isReviewBot: boolean;
  vendor: ReviewBotVendor | null;
  reason: string | null;
}

interface CidrRule {
  vendor: ReviewBotVendor;
  label: string;
  network: number;
  mask: number;
}

function ipv4ToInt(ip: string): number | null {
  const clean = ip.trim().replace(/^::ffff:/i, "");
  const parts = clean.split(".");
  if (parts.length !== 4) return null;
  let n = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const v = Number(part);
    if (v < 0 || v > 255) return null;
    n = ((n << 8) | v) >>> 0;
  }
  return n;
}

function compileCidr(cidr: string, vendor: ReviewBotVendor, label: string): CidrRule {
  const [ipStr, prefixStr] = cidr.split("/");
  const ip = ipv4ToInt(ipStr);
  const prefix = Number(prefixStr);
  if (ip === null || !Number.isInteger(prefix) || prefix < 0 || prefix > 32) {
    throw new Error(`Invalid CIDR: ${cidr}`);
  }
  const mask = prefix === 0 ? 0 : (~0 << (32 - prefix)) >>> 0;
  return { vendor, label, network: (ip & mask) >>> 0, mask };
}

const STORE_REVIEW_CIDRS: CidrRule[] = [
  // Google Play Review / Play Protect / Pre-launch / Google Corp & Cloud
  compileCidr("66.102.0.0/20", "Google", "Google Proxy / Play Review"),
  compileCidr("66.249.64.0/19", "Google", "Googlebot / Play Scan"),
  compileCidr("104.132.0.0/14", "Google", "Google Corp / Review"),
  compileCidr("64.233.160.0/19", "Google", "Google LLC"),
  compileCidr("72.14.192.0/18", "Google", "Google LLC"),
  compileCidr("74.125.0.0/16", "Google", "Google LLC"),
  compileCidr("108.177.0.0/17", "Google", "Google LLC"),
  compileCidr("142.250.0.0/15", "Google", "Google LLC"),
  compileCidr("172.217.0.0/16", "Google", "Google LLC"),
  compileCidr("209.85.128.0/17", "Google", "Google LLC"),
  compileCidr("216.58.192.0/19", "Google", "Google LLC"),
  compileCidr("216.239.32.0/19", "Google", "Google LLC"),
  compileCidr("35.184.0.0/13", "Google", "Google Cloud / Firebase Test Lab"),
  compileCidr("35.192.0.0/12", "Google", "Google Cloud / Firebase Test Lab"),
  compileCidr("34.64.0.0/10", "Google", "Google Cloud / Pre-launch"),

  // Amazon Appstore / Fire TV Corp
  compileCidr("205.251.192.0/18", "Amazon", "Amazon Corp / Appstore"),
  compileCidr("72.21.192.0/19", "Amazon", "Amazon Corp"),
  compileCidr("54.239.0.0/16", "Amazon", "Amazon Corp"),
  compileCidr("52.94.0.0/15", "Amazon", "Amazon Corp"),
  compileCidr("176.32.96.0/20", "Amazon", "Amazon Corp"),

  // Apple App Store Review (17.0.0.0/8 appartient exclusivement à Apple Inc.)
  compileCidr("17.0.0.0/8", "Apple", "Apple Corp / App Store Review"),

  // Samsung Seller Office / Tizen QA
  compileCidr("203.254.0.0/16", "Samsung", "Samsung Electronics / Tizen QA"),
  compileCidr("112.106.0.0/16", "Samsung", "Samsung SDS / QA"),
  compileCidr("210.118.0.0/16", "Samsung", "Samsung Corp"),

  // LG Seller Lounge / webOS QA
  compileCidr("156.147.0.0/16", "LG", "LG Electronics / webOS QA"),
  compileCidr("165.186.0.0/16", "LG", "LG Electronics / QA"),
];

export function detectReviewBot(input: {
  last_ip?: string | null;
  city?: string | null;
  country_code?: string | null;
  effective_status?: string | null;
  local_sources_count?: number | null;
  playlists_count?: number | null;
}): ReviewBotDetection {
  // Un client payant ou ayant configuré une playlist n'est jamais étiqueté bot.
  if (
    input.effective_status === "active_1y" ||
    input.effective_status === "active_lifetime" ||
    (input.local_sources_count || 0) > 0 ||
    (input.playlists_count || 0) > 0
  ) {
    return { isReviewBot: false, vendor: null, reason: null };
  }

  const rawIp = (input.last_ip || "").trim();
  if (!rawIp) {
    return { isReviewBot: false, vendor: null, reason: null };
  }

  const ipInt = ipv4ToInt(rawIp);
  if (ipInt === null) {
    return { isReviewBot: false, vendor: null, reason: null };
  }

  for (const rule of STORE_REVIEW_CIDRS) {
    if (((ipInt & rule.mask) >>> 0) === rule.network) {
      const loc = [input.city, input.country_code].filter(Boolean).join(", ");
      return {
        isReviewBot: true,
        vendor: rule.vendor,
        reason: `${rule.label} (${rawIp}${loc ? ` · ${loc}` : ""})`,
      };
    }
  }

  return { isReviewBot: false, vendor: null, reason: null };
}

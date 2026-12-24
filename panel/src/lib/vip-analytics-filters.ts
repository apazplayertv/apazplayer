/**
 * Shared test / admin IP filtering for VIP behavioral analytics and login counters.
 * Prevents local development (`::1`, `127.0.0.1`, missing IP) and configured admin IPs
 * from polluting customer dashboards or "Espace VIP ×N" device counters.
 */

const DEFAULT_EXCLUDED_TEST_IPS = ["81.65.167.41", "127.0.0.1", "::1", "::ffff:127.0.0.1", "localhost", "unknown"];

export function getExcludedVipTestIps(): Set<string> {
  const ips = new Set<string>(DEFAULT_EXCLUDED_TEST_IPS);
  const raw = process.env.VIP_ANALYTICS_EXCLUDED_IPS;
  if (raw && raw.trim()) {
    for (const part of raw.split(",")) {
      const cleaned = part.trim().toLowerCase();
      if (cleaned) ips.add(cleaned);
    }
  }
  return ips;
}

export function isExcludedVipTestIp(ip: string | null | undefined, excludedSet?: Set<string>): boolean {
  if (!ip) return true;
  const normalized = ip.trim().toLowerCase();
  if (!normalized) return true;
  if (
    normalized === "::1" ||
    normalized === "127.0.0.1" ||
    normalized.startsWith("::ffff:127.") ||
    normalized === "localhost" ||
    normalized === "unknown"
  ) {
    return true;
  }
  const set = excludedSet || getExcludedVipTestIps();
  return set.has(normalized);
}

import { createSupabaseAdmin, isSupabaseConfigured } from "./supabase/server";

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

export function checkRateLimit(
  key: string,
  maxRequests = 10,
  windowMs = 60_000
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    if (buckets.size > 5000) {
      for (const [k, v] of buckets) {
        if (v.resetAt <= now) buckets.delete(k);
      }
    }
    return { allowed: true, retryAfterSec: 0 };
  }
  if (existing.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }
  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

/**
 * Distributed rate-limit backed by Supabase Postgres (migration 027).
 * Falls back transparently to the in-memory bucket if Supabase is unavailable
 * or if the migration has not been applied yet, so requests are never blocked.
 */
export async function checkRateLimitShared(
  key: string,
  maxRequests = 10,
  windowMs = 60_000
): Promise<{ allowed: boolean; retryAfterSec: number }> {
  if (!isSupabaseConfigured()) {
    return checkRateLimit(key, maxRequests, windowMs);
  }
  try {
    const admin = createSupabaseAdmin();
    const { data, error } = await admin.rpc("rpc_check_rate_limit", {
      p_key: key,
      p_max_requests: maxRequests,
      p_window_ms: windowMs,
    });
    if (error || !data || typeof data !== "object") {
      return checkRateLimit(key, maxRequests, windowMs);
    }
    const res = data as { allowed?: unknown; retry_after_sec?: unknown };
    return {
      allowed: Boolean(res.allowed),
      retryAfterSec: Number(res.retry_after_sec || 0),
    };
  } catch {
    return checkRateLimit(key, maxRequests, windowMs);
  }
}

export function getClientIp(request: Request): string {
  const vercelForwarded = request.headers.get("x-vercel-forwarded-for");
  if (vercelForwarded) return vercelForwarded.split(",")[0].trim();
  const realIp = request.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return "unknown";
}

export function getRequestGeoMeta(request: Request): {
  ip: string;
  country: string | null;
  city: string | null;
  userAgent: string | null;
} {
  const ip = getClientIp(request);
  const rawCountry = (request.headers.get("x-vercel-ip-country") || "").trim().toUpperCase();
  const rawCity = (request.headers.get("x-vercel-ip-city") || "").trim();
  let city: string | null = null;
  if (rawCity) {
    try {
      city = decodeURIComponent(rawCity).slice(0, 80);
    } catch {
      city = rawCity.slice(0, 80);
    }
  }
  const ua = (request.headers.get("user-agent") || "").trim().slice(0, 220);
  return {
    ip,
    country: /^[A-Z]{2}$/.test(rawCountry) ? rawCountry : null,
    city,
    userAgent: ua || null,
  };
}

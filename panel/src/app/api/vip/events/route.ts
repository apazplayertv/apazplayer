import { NextResponse } from "next/server";
import { z } from "zod";
import { getVipSession } from "@/lib/vip-auth";
import { createSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";
import { checkRateLimit, getRequestGeoMeta } from "@/lib/rate-limit";
import { sendAdminTelegramAlert } from "@/lib/telegram";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_CATEGORIES = [
  "session",
  "auth",
  "navigation",
  "catalogue",
  "playlist",
  "reviews",
  "download",
  "commerce",
  "refund",
  "support",
  "engagement",
  "security",
  "general",
] as const;

const eventSchema = z.object({
  session_id: z.string().min(6).max(64).optional(),
  event_name: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[a-zA-Z0-9_.:-]+$/),
  category: z.enum(ALLOWED_CATEGORIES).optional().default("general"),
  label: z.string().max(120).optional().default(""),
  page_path: z.string().max(160).optional().default("/vip"),
  duration_ms: z.number().int().min(0).max(86_400_000).optional(),
  metadata: z.record(z.unknown()).optional(),
});

const batchSchema = z.object({
  session_id: z.string().min(6).max(64),
  events: z.array(eventSchema).min(1).max(30),
});

function sanitizeMetadata(raw: Record<string, unknown> | undefined): Record<string, unknown> {
  if (!raw || typeof raw !== "object") return {};
  try {
    const serialized = JSON.stringify(raw);
    if (serialized.length <= 2000) return raw;
    return { truncated: true, preview: serialized.slice(0, 500) };
  } catch {
    return {};
  }
}

export async function POST(request: Request) {
  const geo = getRequestGeoMeta(request);
  const rl = checkRateLimit(`vip_analytics:${geo.ip}`, 180, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: "Trop de requêtes." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Payload JSON invalide." }, { status: 400 });
  }

  const parsed = batchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Format d'événements invalide." }, { status: 400 });
  }

  const session = await getVipSession().catch(() => null);
  const { session_id, events } = parsed.data;

  // Don't drop analytics errors on the client — return 200 quietly if DB is unconfigured
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ ok: true, skipped: true });
  }

  const rows = events.map((ev) => ({
    session_id: ev.session_id || session_id,
    vip_code: session?.code || null,
    device_id: session?.deviceId || null,
    mac_address: session?.macAddress || null,
    is_authenticated: Boolean(session),
    event_name: ev.event_name,
    category: ev.category,
    label: ev.label || "",
    page_path: ev.page_path || "/vip",
    duration_ms: typeof ev.duration_ms === "number" ? ev.duration_ms : null,
    metadata: sanitizeMetadata(ev.metadata),
    country_code: geo.country,
    city: geo.city,
    ip_address: geo.ip !== "unknown" ? geo.ip : null,
    user_agent: geo.userAgent,
  }));

  try {
    const admin = createSupabaseAdmin();
    const { error } = await admin.from("vip_analytics_events").insert(rows);
    if (error) {
      // Missing table before migration runs should not cause noisy 500s
      console.error("[vip-analytics] insert error:", error.message);
      return NextResponse.json({ ok: false, error: "db_error" }, { status: 202 });
    }
  } catch (err) {
    console.error("[vip-analytics] unexpected insert error:", err);
    return NextResponse.json({ ok: false, error: "db_exception" }, { status: 202 });
  }

  // Send Telegram alert for refund request clicks (rate-limited per session to avoid spam)
  const refundEvent = events.find((ev) => ev.event_name === "refund_request_click");
  if (refundEvent) {
    const alertRl = checkRateLimit(`vip_refund_alert:${session_id}`, 2, 10 * 60_000);
    if (alertRl.allowed) {
      const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://panel.apazplayer.com";
      void sendAdminTelegramAlert({
        title: "⚠️ Clic Demande de remboursement (Panel VIP)",
        lines: [
          `Code VIP : ${session?.code || "Non connecté"}`,
          session?.macAddress ? `MAC : ${session.macAddress}` : null,
          geo.country ? `Pays : ${geo.country}${geo.city ? ` (${geo.city})` : ""}` : null,
          `Session : ${session_id}`,
          refundEvent.label ? `Action : ${refundEvent.label}` : null,
        ],
        ctaLabel: "Ouvrir le panel Admin",
        ctaUrl: `${siteUrl}/admin`,
      }).catch(() => {});
    }
  }

  return NextResponse.json({ ok: true, count: rows.length });
}

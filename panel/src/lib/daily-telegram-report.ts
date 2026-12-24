import type { SupabaseClient } from "@supabase/supabase-js";
import { sendAdminTelegramAlert, type TelegramAlertResult } from "./telegram";

export interface DailyReportStats {
  newDevices24h: number;
  activeDevices24h: number;
  topPlatforms: Array<[string, number]>;
  topCountries: Array<[string, number]>;
  vipLogins24h: number;
  completedPayments24h: number;
  revenueCents24h: number;
  pendingPreAuthCount: number;
  unreadSupportCount: number;
  totalDevices: number;
}

function getPlatformKey(d: { platform?: string | null; app_version?: string | null }): string {
  if (/vega/i.test(d.app_version || "")) return "Vega";
  const key = (d.platform || "other").toLowerCase();
  const labels: Record<string, string> = {
    windows: "Win",
    macos: "Mac",
    android: "And",
    android_tv: "ATV",
    ps5: "PS5",
    tizen: "Tizen",
    webos: "webOS",
    ios: "iOS",
    other: "Autre",
  };
  return labels[key] || key.toUpperCase();
}

function countryFlag(code: string): string {
  if (!/^[A-Z]{2}$/i.test(code)) return "🌍";
  return code
    .toUpperCase()
    .split("")
    .map((c) => String.fromCodePoint(127397 + c.charCodeAt(0)))
    .join("");
}

function formatEur(cents: number): string {
  return `${(cents / 100).toFixed(2).replace(".", ",")} €`;
}

export async function collectDailyReportStats(
  admin: SupabaseClient,
  now: Date = new Date(),
  windowHours: number = 24
): Promise<DailyReportStats> {
  const sinceIso = new Date(now.getTime() - windowHours * 60 * 60 * 1000).toISOString();

  const [
    totalDevicesRes,
    newDevicesRes,
    activeDevicesRes,
    vipLoginsRes,
    paymentsCompletedRes,
    paymentsPendingRes,
    unreadSupportRes,
  ] = await Promise.all([
    admin.from("devices").select("id", { count: "exact", head: true }),
    admin
      .from("devices")
      .select("platform, app_version, country_code")
      .gte("created_at", sinceIso)
      .limit(2000),
    admin
      .from("devices")
      .select("id", { count: "exact", head: true })
      .gte("last_seen_at", sinceIso),
    admin
      .from("audit_logs")
      .select("id", { count: "exact", head: true })
      .gte("created_at", sinceIso)
      .in("action", ["vip.login", "vip.code_login", "vip.member_login", "vip.member_ping"]),
    admin
      .from("payments")
      .select("amount_cents, currency")
      .eq("status", "completed")
      .gte("completed_at", sinceIso)
      .limit(500),
    admin
      .from("payments")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending")
      .contains("metadata", { stripe_auth_status: "requires_capture" }),
    admin
      .from("support_tickets")
      .select("id", { count: "exact", head: true })
      .eq("unread_by_admin", true),
  ]);

  const newRows = (newDevicesRes.data || []) as Array<{
    platform?: string | null;
    app_version?: string | null;
    country_code?: string | null;
  }>;

  const platformCounts = new Map<string, number>();
  const countryCounts = new Map<string, number>();
  for (const row of newRows) {
    const plat = getPlatformKey(row);
    platformCounts.set(plat, (platformCounts.get(plat) || 0) + 1);
    const cc = (row.country_code || "").trim().toUpperCase();
    if (/^[A-Z]{2}$/.test(cc)) {
      countryCounts.set(cc, (countryCounts.get(cc) || 0) + 1);
    }
  }

  const topPlatforms = Array.from(platformCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const topCountries = Array.from(countryCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);

  const completedRows = (paymentsCompletedRes.data || []) as Array<{
    amount_cents?: number | null;
  }>;
  const revenueCents24h = completedRows.reduce(
    (sum, r) => sum + (typeof r.amount_cents === "number" ? r.amount_cents : 0),
    0
  );

  return {
    newDevices24h: newRows.length,
    activeDevices24h: activeDevicesRes.count || 0,
    topPlatforms,
    topCountries,
    vipLogins24h: vipLoginsRes.count || 0,
    completedPayments24h: completedRows.length,
    revenueCents24h,
    pendingPreAuthCount: paymentsPendingRes.count || 0,
    unreadSupportCount: unreadSupportRes.count || 0,
    totalDevices: totalDevicesRes.count || 0,
  };
}

export async function sendDailyMorningTelegramReport(
  admin: SupabaseClient,
  options?: { now?: Date; test?: boolean; slot?: "morning" | "evening" }
): Promise<{ result: TelegramAlertResult; stats: DailyReportStats }> {
  const now = options?.now || new Date();
  const slot = options?.slot || "morning";
  const isEvening = slot === "evening";
  const windowHours = isEvening ? 12 : 24;
  const w = `${windowHours}h`;
  const stats = await collectDailyReportStats(admin, now, windowHours);

  const dateLabel = new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Europe/Paris",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(now);

  const platformsStr =
    stats.topPlatforms.length > 0
      ? stats.topPlatforms.map(([k, v]) => `${k} ${v}`).join(" · ")
      : "—";
  const countriesStr =
    stats.topCountries.length > 0
      ? stats.topCountries.map(([cc, v]) => `${countryFlag(cc)} ${cc} ${v}`).join(" · ")
      : "—";

  const baseTitle = isEvening ? "🌙 BRIEF DU SOIR — " : "☀️ BRIEF MATINAL — ";
  const titlePrefix = options?.test ? `[TEST] ${baseTitle}` : baseTitle;

  const result = await sendAdminTelegramAlert({
    title: `${titlePrefix}${dateLabel}`,
    lines: [
      `📱 Nouveaux appareils (${w}) : ${stats.newDevices24h} (total : ${stats.totalDevices})`,
      stats.newDevices24h > 0 ? `   Plateformes : ${platformsStr}` : null,
      stats.topCountries.length > 0 ? `   Top pays : ${countriesStr}` : null,
      `🔌 Appareils actifs (${w}) : ${stats.activeDevices24h}`,
      `🔑 Activité Espace VIP (${w}) : ${stats.vipLogins24h}`,
      `💰 Paiements encaissés (${w}) : ${stats.completedPayments24h} (${formatEur(stats.revenueCents24h)})`,
      stats.pendingPreAuthCount > 0
        ? `⏳ Pré-autorisations Pass VIP à valider : ${stats.pendingPreAuthCount}`
        : `⏳ Pré-autorisations Pass VIP : aucune en attente`,
      stats.unreadSupportCount > 0
        ? `💬 Messages support non lus : ${stats.unreadSupportCount}`
        : `💬 Support : aucun message en attente`,
    ],
    ctaLabel: "Ouvrir le panel Admin",
    ctaUrl: "https://panel.apazplayer.com/admin",
    // Silent delivery as requested: no sound/vibration for the 10:00 and 22:00 briefs.
    silent: true,
  });

  return { result, stats };
}

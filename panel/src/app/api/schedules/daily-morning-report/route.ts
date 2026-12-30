import { handleSchedule } from "@vercel/schedules";
import { sendDailyMorningTelegramReport } from "@/lib/daily-telegram-report";
import { createSupabaseAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Runs at 08:00, 09:00, 20:00, and 21:00 UTC daily (`0 8,9,20,21 * * *`),
 * and sends the silent Telegram brief ONLY when local Europe/Paris time is:
 * - 10:00 (morning brief, last 24h)
 * - 22:00 (evening brief, last 12h)
 * Handles winter CET (UTC+1) and summer CEST (UTC+2) automatically.
 */
export const POST = handleSchedule(async (metadata) => {
  const parisHour = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Paris",
    hour: "2-digit",
    hour12: false,
  }).format(metadata.scheduledAt);

  const slot = parisHour === "10" ? "morning" : parisHour === "22" ? "evening" : null;
  if (!slot) {
    console.log(
      `[schedule:${metadata.name}] skipped (parisHour=${parisHour}, scheduledAt=${metadata.scheduledAt.toISOString()})`
    );
    return;
  }

  const admin = createSupabaseAdmin();

  if (slot === "morning") {
    try {
      const { data: deletedEvents, error: cleanupErr } = await admin.rpc(
        "cleanup_old_vip_analytics_events",
        { p_retention_days: 90 }
      );
      if (cleanupErr) {
        console.warn("[schedule:cleanup_vip_analytics] error:", cleanupErr.message);
      } else {
        console.log(`[schedule:cleanup_vip_analytics] deleted=${deletedEvents ?? 0}`);
      }
    } catch (err) {
      console.warn(
        "[schedule:cleanup_vip_analytics] exception:",
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  const { result, stats } = await sendDailyMorningTelegramReport(admin, {
    now: metadata.scheduledAt,
    slot,
  });

  console.log(
    `[schedule:${metadata.name}] run=${metadata.executionId} parisHour=${parisHour} slot=${slot}`,
    { result, stats }
  );
});

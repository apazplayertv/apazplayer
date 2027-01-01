import { handleSchedule } from "@vercel/schedules";
import { processCatalogueFollowups } from "@/lib/catalogue-followup";
import { processExpiredCheckoutFollowups } from "@/lib/expired-checkout-followup";
import { processFreeMonthFollowups } from "@/lib/free-month-followup";
import { processPs5UpdateNudges } from "@/lib/ps5-update-nudge";
import { processPreAuthExpiryReminders } from "@/lib/stripe-preauth-reminder";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { processAbandonedVipCheckouts } from "@/lib/vip-abandoned-cart";
import { processPendingVipAiAutoReplies } from "@/lib/vip-ai-autoreply-sweep";
import {
  processEndingSoonVip24hAlerts,
  processExpiredVip24hFollowups,
  processMidPass24hNudges,
} from "@/lib/vip-bonus-followup";

export const runtime = "nodejs";
export const maxDuration = 60;

export const POST = handleSchedule(async (metadata) => {
  const admin = createSupabaseAdmin();
  const [
    followupSummary,
    nudgeSummary,
    endingSoonSummary,
    abandonedCartSummary,
    preAuthReminderSummary,
    freeMonthFollowupSummary,
    catalogueFollowupSummary,
    expiredCheckoutFollowupSummary,
    vipAiAutoReplySummary,
    ps5UpdateNudgeSummary,
  ] = await Promise.all([
    processExpiredVip24hFollowups(admin, {
      executionId: metadata.executionId,
    }),
    processMidPass24hNudges(admin, {
      executionId: metadata.executionId,
    }),
    processEndingSoonVip24hAlerts(admin, {
      executionId: metadata.executionId,
    }),
    processAbandonedVipCheckouts(admin, {
      executionId: metadata.executionId,
    }),
    processPreAuthExpiryReminders(admin, metadata.scheduledAt),
    processFreeMonthFollowups(admin, {
      executionId: metadata.executionId,
    }),
    processCatalogueFollowups(admin, {
      executionId: metadata.executionId,
    }),
    processExpiredCheckoutFollowups(admin, {
      executionId: metadata.executionId,
    }),
    processPendingVipAiAutoReplies(admin, {
      executionId: metadata.executionId,
    }),
    processPs5UpdateNudges(admin, {
      executionId: metadata.executionId,
    }),
  ]);
  console.log(
    `[schedule:${metadata.name}] run=${metadata.executionId} scheduledAt=${metadata.scheduledAt.toISOString()}`,
    {
      followup: followupSummary,
      midPassNudge: nudgeSummary,
      endingSoon: endingSoonSummary,
      abandonedCart: abandonedCartSummary,
      preAuthReminders: preAuthReminderSummary,
      freeMonthFollowups: freeMonthFollowupSummary,
      catalogueFollowups: catalogueFollowupSummary,
      expiredCheckoutFollowups: expiredCheckoutFollowupSummary,
      vipAiAutoReplies: vipAiAutoReplySummary,
      ps5UpdateNudges: ps5UpdateNudgeSummary,
    }
  );
});

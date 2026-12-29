import type { SupabaseClient } from "@supabase/supabase-js";
import { writeAuditLog } from "@/lib/auth";
import { extractDeviceContact } from "@/lib/device-contact";
import {
  buildExpiredCheckoutFollowupMessage,
  formatExpiredCheckoutPrice,
  resolveCatalogueFollowupLang,
  resolveExpiredCheckoutItemLabel,
  resolveExpiredCheckoutSegment,
} from "@/lib/expired-checkout-followup-rules";
import { deriveDeviceMemberCode } from "@/lib/vip-auth";
import { postVipThreadMessage } from "@/lib/vip-bonus-email";
import { isVipRegionBlocked } from "@/lib/vip-region";
import { getVipPassesVisibilityState } from "@/lib/vip-visibility";

export interface ExpiredCheckoutFollowupSummary {
  checked: number;
  sent: number;
  sent_license: number;
  sent_vip_pass: number;
  skipped: number;
  failed: number;
}

const MIN_IDLE_MS = 2 * 3_600_000; // Wait at least 2h after Stripe checkout expiry
const MAX_LOOKBACK_MS = 36 * 3_600_000; // Ignore expired checkouts older than 36h
const AUDIT_ACTION = "vip.expired_checkout_followup_sent";
const CATALOGUE_AUDIT_ACTION = "vip.catalogue_followup_sent";

interface ExpiredPaymentRow {
  id: string;
  device_id: string | null;
  kind: string | null;
  amount_cents: number;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

/**
 * Sends a single, gentle, deduplicated in-thread follow-up message when a Stripe
 * checkout session expires without payment — works even when no email was collected.
 * Zero DB migration required: deduplicated via `audit_logs`.
 */
export async function processExpiredCheckoutFollowups(
  admin: SupabaseClient,
  options?: { now?: Date; executionId?: string }
): Promise<ExpiredCheckoutFollowupSummary> {
  const now = options?.now ?? new Date();
  const nowMs = now.getTime();
  const sinceIso = new Date(nowMs - MAX_LOOKBACK_MS).toISOString();

  const summary: ExpiredCheckoutFollowupSummary = {
    checked: 0,
    sent: 0,
    sent_license: 0,
    sent_vip_pass: 0,
    skipped: 0,
    failed: 0,
  };

  try {
    const { data: rows, error } = await admin
      .from("payments")
      .select("id, device_id, kind, amount_cents, metadata, created_at")
      .eq("provider", "stripe")
      .eq("status", "failed")
      .not("device_id", "is", null)
      .gte("created_at", sinceIso)
      .order("created_at", { ascending: false })
      .limit(120);

    if (error || !rows || rows.length === 0) return summary;

    // Keep the most recent expired checkout per device inside the [2h, 36h] window
    const latestByDevice = new Map<string, { row: ExpiredPaymentRow; createdMs: number; expiredMs: number }>();
    for (const raw of rows as ExpiredPaymentRow[]) {
      const devId = String(raw.device_id || "").trim();
      if (!devId) continue;
      const meta = (raw.metadata && typeof raw.metadata === "object" ? raw.metadata : {}) as Record<string, unknown>;
      if (meta.expire_reason !== "checkout_session_expired") continue;

      const createdMs = Date.parse(raw.created_at);
      const expiredMs = Date.parse(String(meta.expired_at || raw.created_at));
      if (!Number.isFinite(expiredMs)) continue;

      const idleMs = nowMs - expiredMs;
      if (idleMs < MIN_IDLE_MS || idleMs > MAX_LOOKBACK_MS) continue;

      const prev = latestByDevice.get(devId);
      if (!prev || expiredMs > prev.expiredMs) {
        latestByDevice.set(devId, { row: raw, createdMs: Number.isFinite(createdMs) ? createdMs : expiredMs, expiredMs });
      }
    }

    const candidates = [...latestByDevice.entries()];
    if (candidates.length === 0) return summary;
    summary.checked = candidates.length;

    const deviceIds = candidates.map(([devId]) => devId);
    const [vipVisibility, devicesRes, sentAuditsRes, catalogueAuditsRes, paidPaymentsRes, recentCartRes] =
      await Promise.all([
        getVipPassesVisibilityState(admin),
        admin
          .from("devices")
          .select("id, mac_address, member_code, platform, country_code, status, contact_email, contact_name")
          .in("id", deviceIds),
        admin
          .from("audit_logs")
          .select("target_id")
          .eq("action", AUDIT_ACTION)
          .in("target_id", deviceIds),
        admin
          .from("audit_logs")
          .select("target_id, created_at")
          .eq("action", CATALOGUE_AUDIT_ACTION)
          .in("target_id", deviceIds)
          .gte("created_at", sinceIso),
        admin
          .from("payments")
          .select("device_id, created_at")
          .in("device_id", deviceIds)
          .in("status", ["paid", "authorized", "completed"])
          .gte("created_at", sinceIso),
        admin
          .from("vip_analytics_events")
          .select("device_id, created_at")
          .in("device_id", deviceIds)
          .eq("event_name", "cart_add")
          .gte("created_at", sinceIso),
      ]);

    const alreadySent = new Set<string>(
      (sentAuditsRes.data || []).map((a) => String(a.target_id || "")).filter(Boolean)
    );
    const recentCatalogueSent = new Set<string>(
      (catalogueAuditsRes.data || []).map((a) => String(a.target_id || "")).filter(Boolean)
    );
    const devMap = new Map<string, Record<string, unknown>>();
    for (const d of devicesRes.data || []) {
      devMap.set(String(d.id), d as Record<string, unknown>);
    }

    const latestPaidByDevice = new Map<string, number>();
    for (const p of paidPaymentsRes.data || []) {
      const id = String(p.device_id || "");
      const ms = Date.parse(String(p.created_at || ""));
      if (!id || !Number.isFinite(ms)) continue;
      if (ms > (latestPaidByDevice.get(id) ?? 0)) latestPaidByDevice.set(id, ms);
    }

    const latestCartByDevice = new Map<string, number>();
    for (const e of recentCartRes.data || []) {
      const id = String(e.device_id || "");
      const ms = Date.parse(String(e.created_at || ""));
      if (!id || !Number.isFinite(ms)) continue;
      if (ms > (latestCartByDevice.get(id) ?? 0)) latestCartByDevice.set(id, ms);
    }

    for (const [deviceId, { row, createdMs }] of candidates) {
      if (alreadySent.has(deviceId) || recentCatalogueSent.has(deviceId)) {
        summary.skipped++;
        continue;
      }

      // Skip if the device converted afterwards
      if ((latestPaidByDevice.get(deviceId) ?? 0) >= createdMs) {
        summary.skipped++;
        continue;
      }

      // Defer to catalogue-followup if the user moved on to adding an item to cart after this expired checkout
      if ((latestCartByDevice.get(deviceId) ?? 0) > createdMs) {
        summary.skipped++;
        continue;
      }

      const d = devMap.get(deviceId);
      if (!d) {
        summary.skipped++;
        continue;
      }

      const meta = (row.metadata && typeof row.metadata === "object" ? row.metadata : {}) as Record<string, unknown>;
      const segment = resolveExpiredCheckoutSegment(meta);
      const devStatus = String(d.status || "");

      // Skip license follow-up if the device already has a lifetime license
      if (segment === "license" && devStatus === "active_lifetime") {
        summary.skipped++;
        continue;
      }

      const mac = String(d.mac_address || "").trim();
      const memberCode =
        (typeof d.member_code === "string" && d.member_code.trim().toUpperCase()) ||
        (mac ? deriveDeviceMemberCode(mac) : "");
      if (!memberCode) {
        summary.skipped++;
        continue;
      }

      const countryCode = (d.country_code as string | null) || null;
      if (
        segment === "vip_pass" &&
        isVipRegionBlocked({
          deviceCountry: countryCode,
          sessionCode: memberCode,
          macAddress: mac,
          blockedCountries: vipVisibility.blocked_countries,
        })
      ) {
        summary.skipped++;
        continue;
      }

      // Skip if a user or human admin replied in the thread after this checkout started
      const { data: tickets } = await admin
        .from("support_tickets")
        .select("id")
        .ilike("subject", `[Membre ${memberCode}]%`)
        .order("updated_at", { ascending: false })
        .limit(3);

      let hasRecentHumanConvo = false;
      const ticketIds = (tickets || []).map((t) => String(t.id));
      if (ticketIds.length > 0) {
        const sinceCheckoutIso = new Date(createdMs - 10 * 60_000).toISOString();
        const { data: recentMsgs } = await admin
          .from("support_messages")
          .select("sender, body, created_at")
          .in("ticket_id", ticketIds)
          .gte("created_at", sinceCheckoutIso)
          .order("created_at", { ascending: false })
          .limit(10);
        for (const m of recentMsgs || []) {
          const body = String(m.body || "");
          if (m.sender === "user") {
            hasRecentHumanConvo = true;
            break;
          }
          const isAutoMessage =
            body.includes("[[AI_ASSISTANT]]") ||
            body.includes("has been added and synced") ||
            body.includes("a été ajoutée et synchronisée") ||
            body.includes("+1 free month") ||
            body.includes("+1 mois offert") ||
            body.includes("+14 free days") ||
            body.includes("+14 jours offerts") ||
            body.includes("+14-day") ||
            body.includes("+14 jours") ||
            body.includes("+30-day") ||
            body.includes("+7 free days") ||
            body.includes("+7 jours offerts");
          if (m.sender === "admin" && !isAutoMessage) {
            hasRecentHumanConvo = true;
            break;
          }
        }
      }

      if (hasRecentHumanConvo) {
        summary.skipped++;
        continue;
      }

      const lang = resolveCatalogueFollowupLang({
        eventLang: typeof meta.lang === "string" ? meta.lang : null,
        countryCode,
      });
      const itemLabel = resolveExpiredCheckoutItemLabel({
        kind: row.kind,
        metadata: meta,
        lang,
      });
      const priceText = formatExpiredCheckoutPrice(row.amount_cents || 0, lang);
      const contact = extractDeviceContact(d);
      const { subject, body } = buildExpiredCheckoutFollowupMessage({
        lang,
        segment,
        name: contact.name,
        platform: d.platform as string | null,
        itemLabel,
        priceText,
      });

      try {
        await postVipThreadMessage(admin, {
          deviceId,
          macAddress: mac,
          memberCode,
          email: contact.email || "",
          subject,
          body,
          category: "support",
        });
        await writeAuditLog({
          actorRole: "system",
          action: AUDIT_ACTION,
          targetType: "device",
          targetId: deviceId,
          metadata: {
            payment_id: row.id,
            mac,
            memberCode,
            segment,
            lang,
            item_label: itemLabel,
            amount_cents: row.amount_cents,
            execution_id: options?.executionId,
          },
        });
        summary.sent++;
        if (segment === "vip_pass") summary.sent_vip_pass++;
        else summary.sent_license++;
      } catch (err) {
        console.error("[expired-checkout-followup] send failed:", deviceId, err);
        summary.failed++;
      }
    }
  } catch (err) {
    console.error("[expired-checkout-followup] run failed:", err);
  }

  return summary;
}

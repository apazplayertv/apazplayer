import type { SupabaseClient } from "@supabase/supabase-js";
import { writeAuditLog } from "@/lib/auth";
import {
  buildCatalogueFollowupMessage,
  resolveCatalogueFollowupLang,
  shouldSkipCatalogueFollowupForMessages,
  type CatalogueFollowupSegment,
} from "@/lib/catalogue-followup-rules";
import { extractDeviceContact } from "@/lib/device-contact";
import { deriveDeviceMemberCode } from "@/lib/vip-auth";
import { postVipThreadMessage } from "@/lib/vip-bonus-email";
import { resolveVipPassMaps } from "@/lib/vip-pass";
import { isVipRegionBlocked } from "@/lib/vip-region";
import { getVipPassesVisibilityState } from "@/lib/vip-visibility";

export { buildCatalogueFollowupMessage, resolveCatalogueFollowupLang, type CatalogueFollowupSegment };

export interface CatalogueFollowupSummary {
  checked: number;
  sent: number;
  sent_cart: number;
  sent_no_playlist: number;
  sent_has_playlist: number;
  skipped: number;
  failed: number;
}

const MIN_IDLE_MS = 2 * 3_600_000; // Wait at least 2h after last catalogue/cart event
const MAX_LOOKBACK_MS = 36 * 3_600_000; // Do not message stale visits older than 36h
const AUDIT_ACTION = "vip.catalogue_followup_sent";

interface CandidateState {
  deviceId: string;
  vipCode: string;
  countryCode: string | null;
  eventLang: string | null;
  opens: number;
  maxPages: number;
  hasCart: boolean;
  hasPaid: boolean;
  firstOpenMs: number;
  lastEventMs: number;
}

/**
 * Automated, single-shot, deduplicated in-thread follow-up for members who viewed
 * the VIP catalogue warmly (2+ opens, 2+ pages viewed, or added to cart) without buying.
 * Adapts copy to 11 languages and 3 segments: cart / no_playlist / has_playlist.
 */
export async function processCatalogueFollowups(
  admin: SupabaseClient,
  options?: { now?: Date; executionId?: string }
): Promise<CatalogueFollowupSummary> {
  const now = options?.now ?? new Date();
  const nowMs = now.getTime();
  const sinceIso = new Date(nowMs - MAX_LOOKBACK_MS).toISOString();

  const summary: CatalogueFollowupSummary = {
    checked: 0,
    sent: 0,
    sent_cart: 0,
    sent_no_playlist: 0,
    sent_has_playlist: 0,
    skipped: 0,
    failed: 0,
  };

  try {
    const { data: events, error } = await admin
      .from("vip_analytics_events")
      .select("device_id, vip_code, country_code, event_name, metadata, created_at")
      .gte("created_at", sinceIso)
      .in("event_name", [
        "catalogue_open",
        "catalogue_page_view",
        "catalogue_close",
        "cart_add",
        "checkout_paid",
      ])
      .not("device_id", "is", null)
      .order("created_at", { ascending: true })
      .limit(800);

    if (error || !events || events.length === 0) return summary;

    const byDevice = new Map<string, CandidateState>();
    for (const e of events) {
      const devId = String(e.device_id || "").trim();
      if (!devId) continue;
      const ms = Date.parse(String(e.created_at || ""));
      if (!Number.isFinite(ms)) continue;

      if (!byDevice.has(devId)) {
        byDevice.set(devId, {
          deviceId: devId,
          vipCode: String(e.vip_code || "").trim().toUpperCase(),
          countryCode: (e.country_code as string | null) || null,
          eventLang: null,
          opens: 0,
          maxPages: 0,
          hasCart: false,
          hasPaid: false,
          firstOpenMs: ms,
          lastEventMs: ms,
        });
      }
      const c = byDevice.get(devId)!;
      if (!c.vipCode && e.vip_code) c.vipCode = String(e.vip_code).trim().toUpperCase();
      if (!c.countryCode && e.country_code) c.countryCode = String(e.country_code);
      if (ms < c.firstOpenMs) c.firstOpenMs = ms;
      if (ms > c.lastEventMs) c.lastEventMs = ms;

      const meta = (e.metadata || {}) as Record<string, unknown>;
      if (typeof meta.lang === "string" && meta.lang.trim()) {
        c.eventLang = meta.lang.trim().toLowerCase().slice(0, 2);
      }

      if (e.event_name === "catalogue_open") c.opens++;
      if (e.event_name === "catalogue_page_view") {
        const p = Number(meta.page || 0);
        if (p > c.maxPages) c.maxPages = p;
      }
      if (e.event_name === "catalogue_close") {
        const pv = Number(meta.pages_viewed || 0);
        if (pv > c.maxPages) c.maxPages = pv;
      }
      if (e.event_name === "cart_add") c.hasCart = true;
      if (e.event_name === "checkout_paid") c.hasPaid = true;
    }

    const candidates = [...byDevice.values()].filter((c) => {
      if (c.hasPaid) return false;
      const isWarm = c.hasCart || c.opens >= 2 || c.maxPages >= 2;
      if (!isWarm) return false;
      const idleMs = nowMs - c.lastEventMs;
      return idleMs >= MIN_IDLE_MS && idleMs <= MAX_LOOKBACK_MS;
    });

    if (candidates.length === 0) return summary;
    summary.checked = candidates.length;

    const deviceIds = candidates.map((c) => c.deviceId);
    const [vipVisibility, devicesRes, sentAuditsRes, playlistsRes, passAuditsRes, paymentsRes] =
      await Promise.all([
        getVipPassesVisibilityState(admin),
        admin
          .from("devices")
          .select("id, mac_address, member_code, platform, country_code, local_sources_count, contact_email, contact_name, last_ip")
          .in("id", deviceIds),
        admin
          .from("audit_logs")
          .select("target_id")
          .eq("action", AUDIT_ACTION)
          .in("target_id", deviceIds),
        admin
          .from("device_playlists")
          .select("device_id")
          .in("device_id", deviceIds),
        admin
          .from("audit_logs")
          .select("action, target_id, metadata, created_at")
          .in("action", ["admin.device.set_vip_pass", "vip.stripe_paid", "boutique.order_paid"])
          .in("target_id", deviceIds),
        admin
          .from("payments")
          .select("device_id, status, provider, metadata, completed_at, created_at")
          .eq("status", "completed")
          .in("device_id", deviceIds),
      ]);

    const alreadySent = new Set<string>(
      (sentAuditsRes.data || []).map((a) => String(a.target_id || "")).filter(Boolean)
    );
    const hasRemotePlaylist = new Set<string>(
      (playlistsRes.data || []).map((p) => String(p.device_id || "")).filter(Boolean)
    );
    const devMap = new Map<string, Record<string, unknown>>();
    for (const d of devicesRes.data || []) {
      devMap.set(String(d.id), d as Record<string, unknown>);
    }

    const passMaps = resolveVipPassMaps({
      audits: passAuditsRes.data || [],
      payments: paymentsRes.data || [],
      nowMs,
    });

    // Cross-device guard: skip commercial follow-ups if the same household/IP
    // already completed a VIP Pass / boutique order in the last 30 days on another device.
    const paidSameIpSet = new Set<string>();
    const candidateIps = [
      ...new Set(
        [...devMap.values()]
          .map((d) => (typeof d.last_ip === "string" ? d.last_ip.trim() : ""))
          .filter(Boolean)
      ),
    ];
    if (candidateIps.length > 0) {
      const { data: sameIpDevs } = await admin
        .from("devices")
        .select("id, last_ip")
        .in("last_ip", candidateIps);
      const ipByDevId = new Map<string, string>();
      for (const sd of sameIpDevs || []) {
        const ip = typeof sd.last_ip === "string" ? sd.last_ip.trim() : "";
        if (ip) ipByDevId.set(String(sd.id), ip);
      }
      const relatedIds = [...ipByDevId.keys()].filter((id) => !deviceIds.includes(id));
      if (relatedIds.length > 0) {
        const { data: relatedPays } = await admin
          .from("payments")
          .select("device_id, metadata")
          .eq("status", "completed")
          .gte("created_at", new Date(nowMs - 30 * 24 * 3_600_000).toISOString())
          .in("device_id", relatedIds);
        for (const rp of relatedPays || []) {
          const rMeta = (rp.metadata || {}) as Record<string, unknown>;
          if (rMeta.order_voucher || rMeta.pack_label || rMeta.vip_pass) {
            const ip = ipByDevId.get(String(rp.device_id));
            if (ip) paidSameIpSet.add(ip);
          }
        }
      }
    }

    for (const c of candidates) {
      if (alreadySent.has(c.deviceId)) {
        summary.skipped++;
        continue;
      }
      const d = devMap.get(c.deviceId);
      if (!d) {
        summary.skipped++;
        continue;
      }
      const mac = String(d.mac_address || "").trim();
      const macNorm = mac.toUpperCase();
      const devIp = typeof d.last_ip === "string" ? d.last_ip.trim() : "";
      if (
        passMaps.byDeviceId.has(c.deviceId) ||
        (macNorm && passMaps.byMac.has(macNorm)) ||
        (devIp && paidSameIpSet.has(devIp))
      ) {
        summary.skipped++;
        continue;
      }

      const memberCode =
        (typeof d.member_code === "string" && d.member_code.trim().toUpperCase()) ||
        c.vipCode ||
        (mac ? deriveDeviceMemberCode(mac) : "");
      if (!memberCode) {
        summary.skipped++;
        continue;
      }

      const countryCode = (d.country_code as string | null) || c.countryCode || null;
      if (
        !vipVisibility.visible ||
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

      // Check if there was already a human admin reply or user reply after the catalogue visit started
      const { data: tickets } = await admin
        .from("support_tickets")
        .select("id")
        .ilike("subject", `[Membre ${memberCode}]%`)
        .order("updated_at", { ascending: false })
        .limit(3);

      let hasRecentHumanConvo = false;
      const ticketIds = (tickets || []).map((t) => String(t.id));
      if (ticketIds.length > 0) {
        const sinceVisitIso = new Date(c.firstOpenMs - 10 * 60_000).toISOString();
        const { data: recentMsgs } = await admin
          .from("support_messages")
          .select("sender, body, created_at")
          .in("ticket_id", ticketIds)
          .gte("created_at", sinceVisitIso)
          .order("created_at", { ascending: false })
          .limit(10);
        hasRecentHumanConvo = shouldSkipCatalogueFollowupForMessages({
          messages: (recentMsgs || []) as Array<{ sender: string; body: string; created_at?: string | null }>,
          firstOpenMs: c.firstOpenMs,
        });
      }

      if (hasRecentHumanConvo) {
        summary.skipped++;
        continue;
      }

      const hasAnyPlaylist =
        hasRemotePlaylist.has(c.deviceId) || Number(d.local_sources_count || 0) > 0;
      const segment: CatalogueFollowupSegment = c.hasCart
        ? "cart"
        : hasAnyPlaylist
          ? "has_playlist"
          : "no_playlist";

      const lang = resolveCatalogueFollowupLang({
        eventLang: c.eventLang,
        countryCode,
      });
      const contact = extractDeviceContact(d);
      const { subject, body } = buildCatalogueFollowupMessage({
        lang,
        segment,
        name: contact.name,
        platform: d.platform as string | null,
      });

      try {
        await postVipThreadMessage(admin, {
          deviceId: c.deviceId,
          macAddress: mac,
          memberCode,
          email: contact.email || "",
          subject,
          body,
          category: "support",
          bumpThread: false,
        });
        await writeAuditLog({
          actorRole: "system",
          action: AUDIT_ACTION,
          targetType: "device",
          targetId: c.deviceId,
          metadata: {
            mac,
            memberCode,
            segment,
            lang,
            opens: c.opens,
            maxPages: c.maxPages,
            hasCart: c.hasCart,
            hasAnyPlaylist,
            execution_id: options?.executionId,
          },
        });
        summary.sent++;
        if (segment === "cart") summary.sent_cart++;
        else if (segment === "no_playlist") summary.sent_no_playlist++;
        else summary.sent_has_playlist++;
      } catch (err) {
        console.error("[catalogue-followup] send failed:", c.deviceId, err);
        summary.failed++;
      }
    }
  } catch (err) {
    console.error("[catalogue-followup] run failed:", err);
  }

  return summary;
}

import type { SupabaseClient } from "@supabase/supabase-js";
import { writeAuditLog } from "@/lib/auth";
import { extractDeviceContact } from "@/lib/device-contact";
import { deriveDeviceMemberCode } from "@/lib/vip-auth";
import { BONUS_HOURS, expireElapsedBonuses, isMissingBonusTable } from "@/lib/vip-bonus";
import {
  postBonusFollowupVipMessage,
  postBonusNudgeVipMessage,
  postPassEndingSoonVipMessage,
  sendBonusEmail,
} from "@/lib/vip-bonus-email";
import { inferVipPassPlan, resolveVipPassMaps } from "@/lib/vip-pass";
import { normalizeMailLocale, resolveWelcomeLocale } from "@/lib/welcome-email";
import {
  AUTO_ENDING_MAX_REMAINING_HOURS,
  AUTO_FOLLOWUP_LOOKBACK_HOURS,
  AUTO_NUDGE_MAX_REMAINING_HOURS,
  AUTO_NUDGE_MIN_REMAINING_HOURS,
  hasActiveLongerVipPass,
  isEndingSoonDue,
  isFollowupDue,
  isMidPassNudgeDue,
} from "@/lib/vip-bonus-followup-rules";

export {
  AUTO_ENDING_MAX_REMAINING_HOURS,
  AUTO_FOLLOWUP_LOOKBACK_HOURS,
  AUTO_NUDGE_MAX_REMAINING_HOURS,
  AUTO_NUDGE_MIN_REMAINING_HOURS,
  hasActiveLongerVipPass,
  isEndingSoonDue,
  isFollowupDue,
  isMidPassNudgeDue,
};

const FRANCOPHONE_COUNTRIES = new Set(["FR", "BE", "CH", "LU", "MC", "MA", "DZ", "TN"]);

export interface FollowupRunSummary {
  checked_claims: number;
  checked_manual: number;
  sent: number;
  skipped_already_handled: number;
  skipped_upgraded: number;
  failed: number;
}

function inferLocaleFromCountry(countryCode?: string | null) {
  return resolveWelcomeLocale(countryCode);
}

async function isAlreadyHandledInDb(
  admin: SupabaseClient,
  targetId: string,
  endsAtIso: string
): Promise<boolean> {
  const { count, error } = await admin
    .from("audit_logs")
    .select("id", { count: "exact", head: true })
    .eq("target_id", targetId)
    .in("action", ["vip.bonus_followup_sent", "vip.bonus_followup_dismissed"])
    .gte("created_at", endsAtIso);
  if (error) {
    // En cas d'erreur de lecture, mieux vaut ne pas risquer un doublon sur ce run
    console.error("[vip-bonus-followup] dedupe lookup failed:", error);
    return true;
  }
  return (count || 0) > 0;
}

/**
 * Traite automatiquement tous les Pass VIP 24 h récemment expirés (bonus réclamés + pass 24 h manuels)
 * et envoie l'e-mail + le message dans la messagerie VIP une seule fois par cycle.
 */
export async function processExpiredVip24hFollowups(
  admin: SupabaseClient,
  options?: {
    now?: Date;
    lookbackHours?: number;
    executionId?: string;
  }
): Promise<FollowupRunSummary> {
  const now = options?.now ?? new Date();
  const nowMs = now.getTime();
  const nowIso = now.toISOString();
  const lookbackHours = options?.lookbackHours ?? AUTO_FOLLOWUP_LOOKBACK_HOURS;
  const cutoffIso = new Date(nowMs - lookbackHours * 3_600_000).toISOString();
  const manualAuditCutoffIso = new Date(nowMs - (lookbackHours + 72) * 3_600_000).toISOString();

  const summary: FollowupRunSummary = {
    checked_claims: 0,
    checked_manual: 0,
    sent: 0,
    skipped_already_handled: 0,
    skipped_upgraded: 0,
    failed: 0,
  };

  // 1. Passer en statut "expired" les bonus actifs dont la fin est dépassée
  try {
    await expireElapsedBonuses(admin);
  } catch (err) {
    console.error("[vip-bonus-followup] expireElapsedBonuses failed:", err);
  }

  // 2. Charger en parallèle les bonus récemment expirés, les audits de suivi et les pass VIP actifs
  const [claimsRes, handledRes, passAuditsRes, paymentsRes] = await Promise.all([
    admin
      .from("vip_bonus_claims")
      .select(
        "id, device_id, mac_address, member_code, contact_name, contact_email, lang, status, duration_hours, activated_at, ends_at"
      )
      .in("status", ["active", "expired"])
      .not("ends_at", "is", null)
      .lte("ends_at", nowIso)
      .gte("ends_at", cutoffIso)
      .order("ends_at", { ascending: true })
      .limit(50),
    admin
      .from("audit_logs")
      .select("target_id, action, created_at")
      .in("action", ["vip.bonus_followup_sent", "vip.bonus_followup_dismissed"])
      .gte("created_at", cutoffIso)
      .order("created_at", { ascending: false })
      .limit(500),
    admin
      .from("audit_logs")
      .select("action, target_id, metadata, created_at")
      .in("action", ["admin.device.set_vip_pass", "vip.stripe_paid", "boutique.order_paid"])
      .order("created_at", { ascending: false })
      .limit(500),
    admin
      .from("payments")
      .select("device_id, status, provider, metadata, completed_at, created_at")
      .eq("status", "completed")
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  const handledAtByTarget = new Map<string, number>();
  for (const row of handledRes.data || []) {
    if (!row.target_id) continue;
    const ts = Date.parse(row.created_at || "");
    if (!Number.isFinite(ts)) continue;
    const prev = handledAtByTarget.get(row.target_id) ?? -Infinity;
    if (ts > prev) handledAtByTarget.set(row.target_id, ts);
  }

  const vipPassMaps = resolveVipPassMaps({
    audits: passAuditsRes.data || [],
    payments: paymentsRes.data || [],
    nowMs,
  });

  const processedDeviceIds = new Set<string>();
  const processedMacs = new Set<string>();

  // 3. Traiter les bonus Pass VIP 24 h issus de vip_bonus_claims
  if (claimsRes.error && !isMissingBonusTable(claimsRes.error)) {
    console.error("[vip-bonus-followup] claims query failed:", claimsRes.error);
  }
  const claims = claimsRes.error ? [] : claimsRes.data || [];
  summary.checked_claims = claims.length;

  for (const claim of claims) {
    const macNorm = claim.mac_address ? String(claim.mac_address).trim().toUpperCase() : "";
    if (claim.device_id) processedDeviceIds.add(claim.device_id);
    if (macNorm) processedMacs.add(macNorm);

    if (
      !isFollowupDue({
        endsAt: claim.ends_at,
        handledAtMs: handledAtByTarget.get(claim.id),
        nowMs,
        lookbackHours,
      })
    ) {
      summary.skipped_already_handled += 1;
      continue;
    }

    const activePass =
      (claim.device_id ? vipPassMaps.byDeviceId.get(claim.device_id) : undefined) ||
      (macNorm ? vipPassMaps.byMac.get(macNorm) : undefined);
    if (hasActiveLongerVipPass(activePass)) {
      summary.skipped_upgraded += 1;
      continue;
    }

    // Double-vérification fraîche en base juste avant l'envoi (anti-doublon si exécution concurrente)
    if (await isAlreadyHandledInDb(admin, claim.id, claim.ends_at!)) {
      summary.skipped_already_handled += 1;
      continue;
    }

    const memberCode =
      (claim.member_code && claim.member_code.trim()) ||
      (macNorm ? deriveDeviceMemberCode(macNorm) : "");
    const locale = normalizeMailLocale(claim.lang);
    const hours = claim.duration_hours || BONUS_HOURS;

    let emailSent = Boolean(claim.contact_email);
    let vipMessageSent = false;
    let ticketId: string | null = null;

    const tasks: Promise<unknown>[] = [
      postBonusFollowupVipMessage(admin, {
        deviceId: claim.device_id,
        macAddress: claim.mac_address,
        memberCode,
        email: claim.contact_email || "",
        name: claim.contact_name || "",
        lang: locale,
        durationHours: hours,
      })
        .then((res) => {
          vipMessageSent = res.sent;
          ticketId = res.ticketId;
        })
        .catch((err) => {
          console.error("[vip-bonus-followup] VIP message failed for claim", claim.id, err);
        }),
    ];

    if (claim.contact_email) {
      tasks.push(
        sendBonusEmail({
          kind: "followup",
          to: claim.contact_email,
          name: claim.contact_name || "",
          lang: locale,
          memberCode,
          durationHours: hours,
        }).catch((err) => {
          emailSent = false;
          console.error("[vip-bonus-followup] email failed for claim", claim.id, err);
        })
      );
    }

    await Promise.all(tasks);

    if (emailSent || vipMessageSent) {
      await writeAuditLog({
        actorId: null,
        actorRole: "system",
        action: "vip.bonus_followup_sent",
        targetType: "vip_bonus_claim",
        targetId: claim.id,
        metadata: {
          ends_at: claim.ends_at,
          member_code: memberCode,
          mac: macNorm || null,
          email_sent: emailSent,
          vip_message_sent: vipMessageSent,
          ticket_id: ticketId,
          auto: true,
          ...(options?.executionId ? { execution_id: options.executionId } : {}),
        },
      });
      summary.sent += 1;
    } else {
      summary.failed += 1;
    }
  }

  // 4. Traiter les Pass VIP 24 h attribués manuellement (sans ligne vip_bonus_claims)
  const latestManualByDevice = new Map<
    string,
    {
      createdAt: string;
      plan: string;
      source: string;
      mac: string;
      expiresAt: string | null;
    }
  >();

  for (const row of passAuditsRes.data || []) {
    if (row.action !== "admin.device.set_vip_pass" || !row.target_id) continue;
    if (latestManualByDevice.has(row.target_id)) continue; // Déjà trié desc par created_at
    const meta = (row.metadata || {}) as Record<string, unknown>;
    const rawPlan = typeof meta.plan === "string" ? meta.plan : "";
    const inferredPlan = rawPlan === "none" ? "none" : inferVipPassPlan(rawPlan) || inferVipPassPlan(meta.label) || "";
    const createdAt = row.created_at || "";
    const expiresAt =
      typeof meta.expires_at === "string" && meta.expires_at
        ? meta.expires_at
        : null;
    latestManualByDevice.set(row.target_id, {
      createdAt,
      plan: inferredPlan,
      source: typeof meta.source === "string" ? meta.source : "",
      mac: typeof meta.mac === "string" ? meta.mac.trim().toUpperCase() : "",
      expiresAt,
    });
  }

  const manualCandidates: Array<{ deviceId: string; mac: string; expiresAt: string; durationHours: number }> = [];
  for (const [deviceId, entry] of latestManualByDevice.entries()) {
    if (entry.plan !== "24h" && entry.plan !== "48h") continue;
    if (entry.source === "vip_bonus") continue; // Déjà géré via vip_bonus_claims
    if (entry.createdAt && entry.createdAt < manualAuditCutoffIso) continue;
    if (!entry.expiresAt) continue;
    if (processedDeviceIds.has(deviceId) || (entry.mac && processedMacs.has(entry.mac))) continue;

    if (
      !isFollowupDue({
        endsAt: entry.expiresAt,
        handledAtMs: handledAtByTarget.get(deviceId),
        nowMs,
        lookbackHours,
      })
    ) {
      continue;
    }

    manualCandidates.push({
      deviceId,
      mac: entry.mac,
      expiresAt: entry.expiresAt,
      durationHours: entry.plan === "48h" ? 48 : BONUS_HOURS,
    });
  }

  summary.checked_manual = manualCandidates.length;

  for (const cand of manualCandidates) {
    const activePass =
      vipPassMaps.byDeviceId.get(cand.deviceId) ||
      (cand.mac ? vipPassMaps.byMac.get(cand.mac) : undefined);
    if (hasActiveLongerVipPass(activePass)) {
      summary.skipped_upgraded += 1;
      continue;
    }

    if (await isAlreadyHandledInDb(admin, cand.deviceId, cand.expiresAt)) {
      summary.skipped_already_handled += 1;
      continue;
    }

    const { data: devRow } = await admin
      .from("devices")
      .select("id, mac_address, country_code, note, contact_name, contact_email, contact_phone")
      .eq("id", cand.deviceId)
      .maybeSingle();
    if (!devRow) continue;

    const contact = extractDeviceContact(devRow as unknown as Record<string, unknown>);
    const macNorm = devRow.mac_address ? String(devRow.mac_address).trim().toUpperCase() : cand.mac;
    const memberCode = macNorm ? deriveDeviceMemberCode(macNorm) : "";
    const locale = inferLocaleFromCountry(devRow.country_code);

    let emailSent = Boolean(contact.email);
    let vipMessageSent = false;
    let ticketId: string | null = null;

    const tasks: Promise<unknown>[] = [
      postBonusFollowupVipMessage(admin, {
        deviceId: devRow.id,
        macAddress: macNorm || null,
        memberCode,
        email: contact.email || "",
        name: contact.name || "",
        lang: locale,
        durationHours: cand.durationHours,
      })
        .then((res) => {
          vipMessageSent = res.sent;
          ticketId = res.ticketId;
        })
        .catch((err) => {
          console.error("[vip-bonus-followup] manual VIP message failed for device", devRow.id, err);
        }),
    ];

    if (contact.email) {
      tasks.push(
        sendBonusEmail({
          kind: "followup",
          to: contact.email,
          name: contact.name || "",
          lang: locale,
          memberCode,
          durationHours: cand.durationHours,
        }).catch((err) => {
          emailSent = false;
          console.error("[vip-bonus-followup] manual email failed for device", devRow.id, err);
        })
      );
    }

    await Promise.all(tasks);

    if (emailSent || vipMessageSent) {
      await writeAuditLog({
        actorId: null,
        actorRole: "system",
        action: "vip.bonus_followup_sent",
        targetType: "device",
        targetId: devRow.id,
        metadata: {
          ends_at: cand.expiresAt,
          member_code: memberCode,
          mac: macNorm || null,
          email_sent: emailSent,
          vip_message_sent: vipMessageSent,
          ticket_id: ticketId,
          auto: true,
          manual_pass: true,
          ...(options?.executionId ? { execution_id: options.executionId } : {}),
        },
      });
      summary.sent += 1;
    } else {
      summary.failed += 1;
    }
  }

  return summary;
}

export interface MidPassNudgeRunSummary {
  checked_claims: number;
  checked_manual: number;
  sent: number;
  skipped_connected: number;
  skipped_already_nudged: number;
  skipped_upgraded: number;
  failed: number;
}

async function isNudgeAlreadySentInDb(
  admin: SupabaseClient,
  params: {
    targetIds: string[];
    macNorm?: string;
    activatedAtIso: string;
  }
): Promise<boolean> {
  const { data, error } = await admin
    .from("audit_logs")
    .select("target_id, metadata")
    .eq("action", "vip.pass24h_nudge_sent")
    .gte("created_at", params.activatedAtIso)
    .limit(100);
  if (error) {
    console.error("[vip-bonus-nudge] dedupe lookup failed:", error);
    return true;
  }
  const idSet = new Set(params.targetIds.filter(Boolean));
  const macNorm = params.macNorm ? params.macNorm.trim().toUpperCase() : "";
  for (const row of data || []) {
    if (row.target_id && idSet.has(row.target_id)) return true;
    const meta = (row.metadata || {}) as Record<string, unknown>;
    if (typeof meta.device_id === "string" && idSet.has(meta.device_id)) return true;
    if (macNorm && typeof meta.mac === "string" && meta.mac.trim().toUpperCase() === macNorm) {
      return true;
    }
  }
  return false;
}

/**
 * Relance automatiquement (e-mail + messagerie VIP) les utilisateurs d'un Pass VIP 24 h actif
 * qui ne se sont toujours pas connectés sur ApazPlayer lorsqu'il reste <= 12 h (et > 2 h).
 * Ne relance jamais les appareils déjà connectés (`active_app`), upgradés (3m/6m/12m) ou déjà relancés.
 */
export async function processMidPass24hNudges(
  admin: SupabaseClient,
  options?: {
    now?: Date;
    maxRemainingHours?: number;
    minRemainingHours?: number;
    executionId?: string;
  }
): Promise<MidPassNudgeRunSummary> {
  const now = options?.now ?? new Date();
  const nowMs = now.getTime();
  const maxRemainingHours = options?.maxRemainingHours ?? AUTO_NUDGE_MAX_REMAINING_HOURS;
  const minRemainingHours = options?.minRemainingHours ?? AUTO_NUDGE_MIN_REMAINING_HOURS;
  const minEndsIso = new Date(nowMs + minRemainingHours * 3_600_000).toISOString();
  const maxEndsIso = new Date(nowMs + maxRemainingHours * 3_600_000).toISOString();
  const nudgeLookupCutoffIso = new Date(nowMs - 48 * 3_600_000).toISOString();
  const manualAuditCutoffIso = new Date(nowMs - 72 * 3_600_000).toISOString();

  const summary: MidPassNudgeRunSummary = {
    checked_claims: 0,
    checked_manual: 0,
    sent: 0,
    skipped_connected: 0,
    skipped_already_nudged: 0,
    skipped_upgraded: 0,
    failed: 0,
  };

  const [claimsRes, nudgesRes, passAuditsRes, paymentsRes] = await Promise.all([
    admin
      .from("vip_bonus_claims")
      .select(
        "id, device_id, mac_address, member_code, contact_name, contact_email, lang, status, duration_hours, activated_at, ends_at"
      )
      .eq("status", "active")
      .not("activated_at", "is", null)
      .not("ends_at", "is", null)
      .gt("ends_at", minEndsIso)
      .lte("ends_at", maxEndsIso)
      .order("ends_at", { ascending: true })
      .limit(50),
    admin
      .from("audit_logs")
      .select("target_id, metadata, created_at")
      .eq("action", "vip.pass24h_nudge_sent")
      .gte("created_at", nudgeLookupCutoffIso)
      .order("created_at", { ascending: false })
      .limit(500),
    admin
      .from("audit_logs")
      .select("action, target_id, metadata, created_at")
      .in("action", ["admin.device.set_vip_pass", "vip.stripe_paid", "boutique.order_paid"])
      .order("created_at", { ascending: false })
      .limit(500),
    admin
      .from("payments")
      .select("device_id, status, provider, metadata, completed_at, created_at")
      .eq("status", "completed")
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  const latestNudgeByKey = new Map<string, number>();
  const recordNudgeMs = (key: string | null | undefined, ts: number) => {
    if (!key || !Number.isFinite(ts)) return;
    const prev = latestNudgeByKey.get(key) ?? -Infinity;
    if (ts > prev) latestNudgeByKey.set(key, ts);
  };
  for (const row of nudgesRes.data || []) {
    const ts = Date.parse(row.created_at || "");
    if (!Number.isFinite(ts)) continue;
    const meta = (row.metadata || {}) as Record<string, unknown>;
    if (row.target_id) recordNudgeMs(`id:${row.target_id}`, ts);
    if (typeof meta.device_id === "string" && meta.device_id) {
      recordNudgeMs(`dev:${meta.device_id}`, ts);
    }
    if (typeof meta.mac === "string" && meta.mac.trim()) {
      recordNudgeMs(`mac:${meta.mac.trim().toUpperCase()}`, ts);
    }
  }
  const getLatestNudgeMs = (opts: { claimId?: string | null; deviceId?: string | null; macNorm?: string }): number | undefined => {
    let latest: number | undefined;
    const candidates = [
      opts.claimId ? latestNudgeByKey.get(`id:${opts.claimId}`) : undefined,
      opts.deviceId ? latestNudgeByKey.get(`id:${opts.deviceId}`) : undefined,
      opts.deviceId ? latestNudgeByKey.get(`dev:${opts.deviceId}`) : undefined,
      opts.macNorm ? latestNudgeByKey.get(`mac:${opts.macNorm}`) : undefined,
    ];
    for (const ts of candidates) {
      if (ts !== undefined && (latest === undefined || ts > latest)) latest = ts;
    }
    return latest;
  };

  const vipPassMaps = resolveVipPassMaps({
    audits: passAuditsRes.data || [],
    payments: paymentsRes.data || [],
    nowMs,
  });

  if (claimsRes.error && !isMissingBonusTable(claimsRes.error)) {
    console.error("[vip-bonus-nudge] claims query failed:", claimsRes.error);
  }
  const claims = claimsRes.error ? [] : claimsRes.data || [];
  summary.checked_claims = claims.length;

  // Précharger les appareils liés aux claims (pour vérifier last_seen_at)
  const claimDeviceIds = Array.from(
    new Set(claims.map((c) => c.device_id).filter((id): id is string => Boolean(id)))
  );
  const claimMacs = Array.from(
    new Set(
      claims
        .map((c) => (c.mac_address ? String(c.mac_address).trim().toUpperCase() : ""))
        .filter(Boolean)
    )
  );
  const deviceById = new Map<string, { id: string; mac_address: string | null; last_seen_at: string | null }>();
  const deviceByMac = new Map<string, { id: string; mac_address: string | null; last_seen_at: string | null }>();

  const devLookups: Promise<unknown>[] = [];
  if (claimDeviceIds.length > 0) {
    devLookups.push(
      Promise.resolve(
        admin
          .from("devices")
          .select("id, mac_address, last_seen_at")
          .in("id", claimDeviceIds)
      ).then(({ data }) => {
        for (const d of data || []) {
          deviceById.set(d.id, d);
          if (d.mac_address) deviceByMac.set(String(d.mac_address).trim().toUpperCase(), d);
        }
      })
    );
  }
  if (claimMacs.length > 0) {
    devLookups.push(
      Promise.resolve(
        admin
          .from("devices")
          .select("id, mac_address, last_seen_at")
          .in("mac_address", claimMacs)
      ).then(({ data }) => {
        for (const d of data || []) {
          deviceById.set(d.id, d);
          if (d.mac_address) deviceByMac.set(String(d.mac_address).trim().toUpperCase(), d);
        }
      })
    );
  }
  await Promise.all(devLookups);

  const processedDeviceIds = new Set<string>();
  const processedMacs = new Set<string>();

  // 1. Claims bonus 24 h actifs
  for (const claim of claims) {
    const macNorm = claim.mac_address ? String(claim.mac_address).trim().toUpperCase() : "";
    const dev =
      (claim.device_id ? deviceById.get(claim.device_id) : undefined) ||
      (macNorm ? deviceByMac.get(macNorm) : undefined) ||
      null;
    const resolvedDevId = dev?.id || claim.device_id || null;
    if (resolvedDevId) processedDeviceIds.add(resolvedDevId);
    if (macNorm) processedMacs.add(macNorm);

    const activePass =
      (resolvedDevId ? vipPassMaps.byDeviceId.get(resolvedDevId) : undefined) ||
      (macNorm ? vipPassMaps.byMac.get(macNorm) : undefined);
    if (hasActiveLongerVipPass(activePass)) {
      summary.skipped_upgraded += 1;
      continue;
    }

    const nudgedAtMs = getLatestNudgeMs({
      claimId: claim.id,
      deviceId: resolvedDevId,
      macNorm,
    });
    const activatedAt = claim.activated_at!;
    const endsAtIso = claim.ends_at!;

    if (
      !isMidPassNudgeDue({
        activatedAt,
        endsAt: endsAtIso,
        lastSeenAt: dev?.last_seen_at || null,
        nudgedAtMs,
        nowMs,
        maxRemainingHours,
        minRemainingHours,
      })
    ) {
      if (dev?.last_seen_at && Date.parse(dev.last_seen_at) > Date.parse(activatedAt)) {
        summary.skipped_connected += 1;
      } else if (nudgedAtMs !== undefined && nudgedAtMs >= Date.parse(activatedAt)) {
        summary.skipped_already_nudged += 1;
      }
      continue;
    }

    if (
      await isNudgeAlreadySentInDb(admin, {
        targetIds: [claim.id, ...(resolvedDevId ? [resolvedDevId] : [])],
        macNorm,
        activatedAtIso: activatedAt,
      })
    ) {
      summary.skipped_already_nudged += 1;
      continue;
    }

    const memberCode =
      (claim.member_code && claim.member_code.trim()) ||
      (macNorm ? deriveDeviceMemberCode(macNorm) : "");
    const locale = normalizeMailLocale(claim.lang);
    const hours = claim.duration_hours || BONUS_HOURS;
    const endsAtDate = Number.isFinite(Date.parse(endsAtIso)) ? new Date(endsAtIso) : null;

    let emailSent = Boolean(claim.contact_email);
    let vipMessageSent = false;
    let ticketId: string | null = null;

    const tasks: Promise<unknown>[] = [
      postBonusNudgeVipMessage(admin, {
        deviceId: resolvedDevId,
        macAddress: claim.mac_address,
        memberCode,
        email: claim.contact_email || "",
        name: claim.contact_name || "",
        lang: locale,
        endsAt: endsAtDate,
        durationHours: hours,
      })
        .then((res) => {
          vipMessageSent = res.sent;
          ticketId = res.ticketId;
        })
        .catch((err) => {
          console.error("[vip-bonus-nudge] VIP message failed for claim", claim.id, err);
        }),
    ];

    if (claim.contact_email) {
      tasks.push(
        sendBonusEmail({
          kind: "nudge",
          to: claim.contact_email,
          name: claim.contact_name || "",
          lang: locale,
          endsAt: endsAtDate,
          memberCode,
          durationHours: hours,
        }).catch((err) => {
          emailSent = false;
          console.error("[vip-bonus-nudge] email failed for claim", claim.id, err);
        })
      );
    }

    await Promise.all(tasks);

    if (emailSent || vipMessageSent) {
      await writeAuditLog({
        actorId: null,
        actorRole: "system",
        action: "vip.pass24h_nudge_sent",
        targetType: "vip_bonus_claim",
        targetId: claim.id,
        metadata: {
          device_id: resolvedDevId,
          mac: macNorm || null,
          ends_at: endsAtIso,
          member_code: memberCode,
          email_sent: emailSent,
          vip_message_sent: vipMessageSent,
          ticket_id: ticketId,
          auto: true,
          trigger: "mid_pass_12h",
          ...(options?.executionId ? { execution_id: options.executionId } : {}),
        },
      });
      summary.sent += 1;
    } else {
      summary.failed += 1;
    }
  }

  // 2. Pass VIP 24 h attribués manuellement (sans ligne vip_bonus_claims)
  const latestManualByDevice = new Map<
    string,
    {
      createdAt: string;
      plan: string;
      source: string;
      mac: string;
      expiresAt: string | null;
    }
  >();

  for (const row of passAuditsRes.data || []) {
    if (row.action !== "admin.device.set_vip_pass" || !row.target_id) continue;
    if (latestManualByDevice.has(row.target_id)) continue;
    const meta = (row.metadata || {}) as Record<string, unknown>;
    const rawPlan = typeof meta.plan === "string" ? meta.plan : "";
    const inferredPlan = rawPlan === "none" ? "none" : inferVipPassPlan(rawPlan) || inferVipPassPlan(meta.label) || "";
    const createdAt = row.created_at || "";
    const expiresAt =
      typeof meta.expires_at === "string" && meta.expires_at
        ? meta.expires_at
        : null;
    latestManualByDevice.set(row.target_id, {
      createdAt,
      plan: inferredPlan,
      source: typeof meta.source === "string" ? meta.source : "",
      mac: typeof meta.mac === "string" ? meta.mac.trim().toUpperCase() : "",
      expiresAt,
    });
  }

  const manualCandidates: Array<{ deviceId: string; mac: string; activatedAt: string; expiresAt: string }> = [];
  for (const [deviceId, entry] of latestManualByDevice.entries()) {
    if (entry.plan !== "24h") continue;
    if (entry.source === "vip_bonus") continue;
    if (!entry.createdAt || entry.createdAt < manualAuditCutoffIso) continue;
    if (!entry.expiresAt) continue;
    if (processedDeviceIds.has(deviceId) || (entry.mac && processedMacs.has(entry.mac))) continue;

    const endsMs = Date.parse(entry.expiresAt);
    const minMs = nowMs + minRemainingHours * 3_600_000;
    const maxMs = nowMs + maxRemainingHours * 3_600_000;
    if (!Number.isFinite(endsMs) || endsMs <= minMs || endsMs > maxMs) continue;

    manualCandidates.push({
      deviceId,
      mac: entry.mac,
      activatedAt: entry.createdAt,
      expiresAt: entry.expiresAt,
    });
  }

  summary.checked_manual = manualCandidates.length;

  for (const cand of manualCandidates) {
    const activePass =
      vipPassMaps.byDeviceId.get(cand.deviceId) ||
      (cand.mac ? vipPassMaps.byMac.get(cand.mac) : undefined);
    if (hasActiveLongerVipPass(activePass)) {
      summary.skipped_upgraded += 1;
      continue;
    }

    const { data: devRow } = await admin
      .from("devices")
      .select("id, mac_address, country_code, note, contact_name, contact_email, contact_phone, last_seen_at")
      .eq("id", cand.deviceId)
      .maybeSingle();
    if (!devRow) continue;

    const macNorm = devRow.mac_address ? String(devRow.mac_address).trim().toUpperCase() : cand.mac;
    const nudgedAtMs = getLatestNudgeMs({
      deviceId: devRow.id,
      macNorm,
    });

    if (
      !isMidPassNudgeDue({
        activatedAt: cand.activatedAt,
        endsAt: cand.expiresAt,
        lastSeenAt: devRow.last_seen_at || null,
        nudgedAtMs,
        nowMs,
        maxRemainingHours,
        minRemainingHours,
      })
    ) {
      if (devRow.last_seen_at && Date.parse(devRow.last_seen_at) > Date.parse(cand.activatedAt)) {
        summary.skipped_connected += 1;
      } else if (nudgedAtMs !== undefined && nudgedAtMs >= Date.parse(cand.activatedAt)) {
        summary.skipped_already_nudged += 1;
      }
      continue;
    }

    if (
      await isNudgeAlreadySentInDb(admin, {
        targetIds: [devRow.id],
        macNorm,
        activatedAtIso: cand.activatedAt,
      })
    ) {
      summary.skipped_already_nudged += 1;
      continue;
    }

    const contact = extractDeviceContact(devRow as unknown as Record<string, unknown>);
    const memberCode = macNorm ? deriveDeviceMemberCode(macNorm) : "";
    const locale = inferLocaleFromCountry(devRow.country_code);
    const endsAtDate = Number.isFinite(Date.parse(cand.expiresAt)) ? new Date(cand.expiresAt) : null;

    let emailSent = Boolean(contact.email);
    let vipMessageSent = false;
    let ticketId: string | null = null;

    const tasks: Promise<unknown>[] = [
      postBonusNudgeVipMessage(admin, {
        deviceId: devRow.id,
        macAddress: macNorm || null,
        memberCode,
        email: contact.email || "",
        name: contact.name || "",
        lang: locale,
        endsAt: endsAtDate,
        durationHours: BONUS_HOURS,
      })
        .then((res) => {
          vipMessageSent = res.sent;
          ticketId = res.ticketId;
        })
        .catch((err) => {
          console.error("[vip-bonus-nudge] manual VIP message failed for device", devRow.id, err);
        }),
    ];

    if (contact.email) {
      tasks.push(
        sendBonusEmail({
          kind: "nudge",
          to: contact.email,
          name: contact.name || "",
          lang: locale,
          endsAt: endsAtDate,
          memberCode,
          durationHours: BONUS_HOURS,
        }).catch((err) => {
          emailSent = false;
          console.error("[vip-bonus-nudge] manual email failed for device", devRow.id, err);
        })
      );
    }

    await Promise.all(tasks);

    if (emailSent || vipMessageSent) {
      await writeAuditLog({
        actorId: null,
        actorRole: "system",
        action: "vip.pass24h_nudge_sent",
        targetType: "device",
        targetId: devRow.id,
        metadata: {
          device_id: devRow.id,
          mac: macNorm || null,
          ends_at: cand.expiresAt,
          member_code: memberCode,
          email_sent: emailSent,
          vip_message_sent: vipMessageSent,
          ticket_id: ticketId,
          auto: true,
          manual_pass: true,
          trigger: "mid_pass_12h",
          ...(options?.executionId ? { execution_id: options.executionId } : {}),
        },
      });
      summary.sent += 1;
    } else {
      summary.failed += 1;
    }
  }

  return summary;
}

export interface EndingSoonRunSummary {
  checked_claims: number;
  sent: number;
  skipped_already_alerted: number;
  skipped_upgraded: number;
  skipped_no_email: number;
  failed: number;
}

/**
 * Envoie un e-mail doux « dernières heures » (modèle `ending`, localisé dans la langue du membre)
 * aux Pass VIP 24 h actifs à moins de 2 h de l'expiration, une seule fois par cycle.
 */
export async function processEndingSoonVip24hAlerts(
  admin: SupabaseClient,
  options?: {
    now?: Date;
    maxRemainingHours?: number;
    executionId?: string;
  }
): Promise<EndingSoonRunSummary> {
  const now = options?.now ?? new Date();
  const nowMs = now.getTime();
  const nowIso = now.toISOString();
  const maxRemainingHours = options?.maxRemainingHours ?? AUTO_ENDING_MAX_REMAINING_HOURS;
  const maxEndsIso = new Date(nowMs + maxRemainingHours * 3_600_000).toISOString();
  const lookupCutoffIso = new Date(nowMs - 36 * 3_600_000).toISOString();

  const summary: EndingSoonRunSummary = {
    checked_claims: 0,
    sent: 0,
    skipped_already_alerted: 0,
    skipped_upgraded: 0,
    skipped_no_email: 0,
    failed: 0,
  };

  const [claimsRes, alertsRes, passAuditsRes, paymentsRes] = await Promise.all([
    admin
      .from("vip_bonus_claims")
      .select(
        "id, device_id, mac_address, member_code, contact_name, contact_email, lang, status, duration_hours, activated_at, ends_at"
      )
      .eq("status", "active")
      .not("ends_at", "is", null)
      .gt("ends_at", nowIso)
      .lte("ends_at", maxEndsIso)
      .order("ends_at", { ascending: true })
      .limit(50),
    admin
      .from("audit_logs")
      .select("target_id, created_at")
      .eq("action", "vip.pass24h_ending_sent")
      .gte("created_at", lookupCutoffIso)
      .order("created_at", { ascending: false })
      .limit(500),
    admin
      .from("audit_logs")
      .select("action, target_id, metadata, created_at")
      .in("action", ["admin.device.set_vip_pass", "vip.stripe_paid", "boutique.order_paid"])
      .order("created_at", { ascending: false })
      .limit(500),
    admin
      .from("payments")
      .select("device_id, status, provider, metadata, completed_at, created_at")
      .eq("status", "completed")
      .order("created_at", { ascending: false })
      .limit(200),
  ]);

  if (claimsRes.error && !isMissingBonusTable(claimsRes.error)) {
    console.error("[vip-bonus-ending] claims query failed:", claimsRes.error);
  }
  const claims = claimsRes.error ? [] : claimsRes.data || [];
  summary.checked_claims = claims.length;

  const alertedAtByTarget = new Map<string, number>();
  for (const row of alertsRes.data || []) {
    if (!row.target_id) continue;
    const ts = Date.parse(row.created_at || "");
    if (!Number.isFinite(ts)) continue;
    const prev = alertedAtByTarget.get(row.target_id) ?? -Infinity;
    if (ts > prev) alertedAtByTarget.set(row.target_id, ts);
  }

  const vipPassMaps = resolveVipPassMaps({
    audits: passAuditsRes.data || [],
    payments: paymentsRes.data || [],
    nowMs,
  });

  for (const claim of claims) {
    if (!claim.contact_email) {
      summary.skipped_no_email += 1;
      continue;
    }
    const macNorm = claim.mac_address ? String(claim.mac_address).trim().toUpperCase() : "";
    const activePass =
      (claim.device_id ? vipPassMaps.byDeviceId.get(claim.device_id) : undefined) ||
      (macNorm ? vipPassMaps.byMac.get(macNorm) : undefined);
    if (hasActiveLongerVipPass(activePass)) {
      summary.skipped_upgraded += 1;
      continue;
    }

    if (
      !isEndingSoonDue({
        activatedAt: claim.activated_at,
        endsAt: claim.ends_at,
        alertedAtMs: alertedAtByTarget.get(claim.id),
        nowMs,
        maxRemainingHours,
      })
    ) {
      summary.skipped_already_alerted += 1;
      continue;
    }

    const memberCode =
      (claim.member_code && claim.member_code.trim()) ||
      (macNorm ? deriveDeviceMemberCode(macNorm) : "");
    const locale = normalizeMailLocale(claim.lang);
    const hours = claim.duration_hours || BONUS_HOURS;
    const endsAtDate = claim.ends_at && Number.isFinite(Date.parse(claim.ends_at)) ? new Date(claim.ends_at) : null;

    try {
      await sendBonusEmail({
        kind: "ending",
        to: claim.contact_email,
        name: claim.contact_name || "",
        lang: locale,
        endsAt: endsAtDate,
        memberCode,
        durationHours: hours,
      });
      await writeAuditLog({
        actorId: null,
        actorRole: "system",
        action: "vip.pass24h_ending_sent",
        targetType: "vip_bonus_claim",
        targetId: claim.id,
        metadata: {
          ends_at: claim.ends_at,
          member_code: memberCode,
          mac: macNorm || null,
          lang: locale,
          auto: true,
          trigger: "ending_2h",
          ...(options?.executionId ? { execution_id: options.executionId } : {}),
        },
      });
      summary.sent += 1;
    } catch (err) {
      console.error("[vip-bonus-ending] email failed for claim", claim.id, err);
      summary.failed += 1;
    }
  }

  // 2. Pass VIP 48 h attribués manuellement (message chaleureux dans la messagerie VIP + e-mail avant expiration, à H-4)
  const manualEndingCutoffIso = new Date(nowMs - 72 * 3_600_000).toISOString();
  const seenManualDevice = new Set<string>();
  const manualEndingCandidates: Array<{
    deviceId: string;
    mac: string;
    activatedAt: string;
    expiresAt: string;
  }> = [];

  for (const row of passAuditsRes.data || []) {
    if (row.action !== "admin.device.set_vip_pass" || !row.target_id) continue;
    if (seenManualDevice.has(row.target_id)) continue;
    seenManualDevice.add(row.target_id);
    const meta = (row.metadata || {}) as Record<string, unknown>;
    const rawPlan = typeof meta.plan === "string" ? meta.plan : "";
    const inferredPlan =
      rawPlan === "none" ? "none" : inferVipPassPlan(rawPlan) || inferVipPassPlan(meta.label) || "";
    if (inferredPlan !== "48h") continue;
    if (row.created_at && row.created_at < manualEndingCutoffIso) continue;
    const expiresAt = typeof meta.expires_at === "string" && meta.expires_at ? meta.expires_at : null;
    if (!expiresAt) continue;

    if (
      !isEndingSoonDue({
        activatedAt: row.created_at,
        endsAt: expiresAt,
        alertedAtMs: alertedAtByTarget.get(row.target_id),
        nowMs,
        maxRemainingHours: 4,
      })
    ) {
      continue;
    }

    manualEndingCandidates.push({
      deviceId: row.target_id,
      mac: typeof meta.mac === "string" ? meta.mac.trim().toUpperCase() : "",
      activatedAt: row.created_at || nowIso,
      expiresAt,
    });
  }

  for (const cand of manualEndingCandidates) {
    const activePass =
      vipPassMaps.byDeviceId.get(cand.deviceId) ||
      (cand.mac ? vipPassMaps.byMac.get(cand.mac) : undefined);
    if (hasActiveLongerVipPass(activePass)) {
      summary.skipped_upgraded += 1;
      continue;
    }

    const { data: devRow } = await admin
      .from("devices")
      .select("id, mac_address, country_code, note, contact_name, contact_email, contact_phone")
      .eq("id", cand.deviceId)
      .maybeSingle();
    if (!devRow) continue;

    const contact = extractDeviceContact(devRow as unknown as Record<string, unknown>);
    const macNorm = devRow.mac_address ? String(devRow.mac_address).trim().toUpperCase() : cand.mac;
    const memberCode = macNorm ? deriveDeviceMemberCode(macNorm) : "";
    const locale = resolveWelcomeLocale(devRow.country_code);
    const endsAtDate = Number.isFinite(Date.parse(cand.expiresAt)) ? new Date(cand.expiresAt) : null;

    let emailSent = false;
    let vipMessageSent = false;
    let ticketId: string | null = null;

    const tasks: Promise<unknown>[] = [
      postPassEndingSoonVipMessage(admin, {
        deviceId: devRow.id,
        macAddress: macNorm || null,
        memberCode,
        email: contact.email || "",
        name: contact.name || "",
        lang: locale,
        endsAt: endsAtDate,
        durationHours: 48,
      })
        .then((res) => {
          vipMessageSent = res.sent;
          ticketId = res.ticketId;
        })
        .catch((err) => {
          console.error("[vip-bonus-ending] manual 48h VIP message failed for device", devRow.id, err);
        }),
    ];

    if (contact.email) {
      tasks.push(
        sendBonusEmail({
          kind: "ending",
          to: contact.email,
          name: contact.name || "",
          lang: locale,
          endsAt: endsAtDate,
          memberCode,
          durationHours: 48,
        })
          .then(() => {
            emailSent = true;
          })
          .catch((err) => {
            console.error("[vip-bonus-ending] manual 48h email failed for device", devRow.id, err);
          })
      );
    }

    await Promise.all(tasks);

    if (vipMessageSent || emailSent) {
      await writeAuditLog({
        actorId: null,
        actorRole: "system",
        action: "vip.pass24h_ending_sent",
        targetType: "device",
        targetId: devRow.id,
        metadata: {
          ends_at: cand.expiresAt,
          member_code: memberCode,
          mac: macNorm || null,
          lang: locale,
          plan: "48h",
          email_sent: emailSent,
          vip_message_sent: vipMessageSent,
          ticket_id: ticketId,
          auto: true,
          manual_pass: true,
          trigger: "ending_4h",
          ...(options?.executionId ? { execution_id: options.executionId } : {}),
        },
      });
      summary.sent += 1;
    } else {
      summary.failed += 1;
    }
  }

  return summary;
}

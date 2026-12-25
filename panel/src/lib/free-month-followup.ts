import type { SupabaseClient } from "@supabase/supabase-js";
import { writeAuditLog } from "@/lib/auth";
import { extractDeviceContact } from "@/lib/device-contact";
import { FREE_OFFER_NOTE_TAG } from "@/lib/free-offer";
import { deriveDeviceMemberCode } from "@/lib/vip-auth";
import { postVipThreadMessage } from "@/lib/vip-bonus-email";
import { resolveVipPassMaps } from "@/lib/vip-pass";
import { isVipRegionBlocked } from "@/lib/vip-region";
import { getVipPassesVisibilityState } from "@/lib/vip-visibility";

const FRANCOPHONE_COUNTRIES = new Set(["FR", "BE", "CH", "LU", "MC", "MA", "DZ", "TN"]);
const J2_MIN_AGE_MS = 48 * 3_600_000; // 48h after activating +1 free month
const J5_MAX_REMAINING_MS = 5 * 86_400_000; // <= 5 days remaining

export interface FreeMonthFollowupSummary {
  checked: number;
  j2_sent: number;
  j5_sent: number;
  skipped: number;
  failed: number;
}

function getLocale(countryCode?: string | null): "fr" | "en" {
  const cc = String(countryCode || "").trim().toUpperCase();
  return cc && FRANCOPHONE_COUNTRIES.has(cc) ? "fr" : "en";
}

function formatDate(iso: string, locale: "fr" | "en"): string {
  try {
    return new Intl.DateTimeFormat(locale === "fr" ? "fr-FR" : "en-GB", {
      day: "2-digit",
      month: "long",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

/**
 * Automated, deduplicated in-thread reminders for devices on the +1 free month trial:
 * - J+2 (48h+ after claim, 0 playlists added): friendly guide to add a playlist or view turnkey VIP Passes.
 * - J-5 (<= 5 days before trial_ends_at): gentle heads-up before the free month ends.
 * Never mentions "IPTV" and never duplicates via audit_logs checks.
 */
export async function processFreeMonthFollowups(
  admin: SupabaseClient,
  options?: { now?: Date; executionId?: string }
): Promise<FreeMonthFollowupSummary> {
  const now = options?.now ?? new Date();
  const nowMs = now.getTime();
  const nowIso = now.toISOString();

  const summary: FreeMonthFollowupSummary = {
    checked: 0,
    j2_sent: 0,
    j5_sent: 0,
    skipped: 0,
    failed: 0,
  };

  try {
    const { data: devices, error } = await admin
      .from("devices")
      .select("id, mac_address, member_code, country_code, status, trial_ends_at, local_sources_count, note, contact_email, contact_name")
      .eq("status", "trial")
      .ilike("note", `%${FREE_OFFER_NOTE_TAG}%`)
      .gt("trial_ends_at", nowIso)
      .limit(80);

    if (error || !devices || devices.length === 0) return summary;
    summary.checked = devices.length;

    const deviceIds = devices.map((d) => String(d.id));
    const [vipVisibility, claimAuditsRes, sentAuditsRes, playlistsRes, passAuditsRes, paymentsRes] =
      await Promise.all([
        getVipPassesVisibilityState(admin),
        admin
          .from("audit_logs")
          .select("target_id, created_at")
          .eq("action", "vip.free_trial_30d_claimed")
          .in("target_id", deviceIds),
        admin
          .from("audit_logs")
          .select("target_id, action")
          .in("action", ["vip.free_month_j2_sent", "vip.free_month_j5_sent"])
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

    const claimedAtByDev = new Map<string, number>();
    for (const a of claimAuditsRes.data || []) {
      const id = String(a.target_id || "");
      const ms = Date.parse(String(a.created_at || ""));
      if (id && Number.isFinite(ms)) claimedAtByDev.set(id, ms);
    }

    const j2Sent = new Set<string>();
    const j5Sent = new Set<string>();
    for (const a of sentAuditsRes.data || []) {
      const id = String(a.target_id || "");
      if (a.action === "vip.free_month_j2_sent") j2Sent.add(id);
      if (a.action === "vip.free_month_j5_sent") j5Sent.add(id);
    }

    const hasRemotePlaylist = new Set<string>();
    for (const p of playlistsRes.data || []) {
      if (p.device_id) hasRemotePlaylist.add(String(p.device_id));
    }

    const passMaps = resolveVipPassMaps({
      audits: passAuditsRes.data || [],
      payments: paymentsRes.data || [],
      nowMs,
    });

    for (const d of devices) {
      const devId = String(d.id);
      const mac = String(d.mac_address || "").trim();
      const macNorm = mac.toUpperCase();

      // Skip members who already bought a VIP Pass
      if (passMaps.byDeviceId.has(devId) || (macNorm && passMaps.byMac.has(macNorm))) {
        summary.skipped++;
        continue;
      }

      const memberCode =
        (typeof d.member_code === "string" && d.member_code.trim().toUpperCase()) ||
        (mac ? deriveDeviceMemberCode(mac) : "");

      // Strictly respect regional geoblocking: never send VIP Pass reminders to blocked countries
      if (
        isVipRegionBlocked({
          deviceCountry: d.country_code as string | null,
          sessionCode: memberCode,
          macAddress: mac,
          blockedCountries: vipVisibility.blocked_countries,
        })
      ) {
        summary.skipped++;
        continue;
      }
      const contact = extractDeviceContact(d as Record<string, unknown>);
      const locale = getLocale(d.country_code as string | null);
      const name = (contact.name || "").trim();
      const trialEndsAt = String(d.trial_ends_at || "");
      const endsMs = Date.parse(trialEndsAt);
      const remainingMs = Number.isFinite(endsMs) ? endsMs - nowMs : Infinity;
      const localSources = Number(d.local_sources_count || 0);
      const hasAnyPlaylist = hasRemotePlaylist.has(devId) || localSources > 0;
      const claimedMs = claimedAtByDev.get(devId);

      // J-5 reminder (trial ending soon)
      if (!j5Sent.has(devId) && remainingMs > 0 && remainingMs <= J5_MAX_REMAINING_MS) {
        const endLabel = formatDate(trialEndsAt, locale);
        try {
          await postVipThreadMessage(admin, {
            deviceId: devId,
            macAddress: mac,
            memberCode,
            email: contact.email || "",
            subject:
              locale === "fr"
                ? "Votre mois offert se termine bientôt"
                : "Your free month ends soon",
            body:
              locale === "fr"
                ? `${name ? `Bonjour ${name}` : "Bonjour"},\n\nPetit rappel : votre mois d'essai offert se termine le ${endLabel}.\n\nPour continuer sans coupure, activez votre Licence 1 An / À vie ou découvrez nos Pass VIP clé en main (3, 6 ou 12 mois) depuis l'onglet Accueil.\n\nBesoin d'aide ? Répondez simplement ici.`
                : `${name ? `Hi ${name}` : "Hi"},\n\nQuick reminder: your free trial month ends on ${endLabel}.\n\nTo keep watching without interruption, activate a 1-Year / Lifetime License or explore our turnkey VIP Passes (3, 6, or 12 months) on the Home tab.\n\nNeed help? Just reply right here.`,
            category: "activation",
          });
          await writeAuditLog({
            actorRole: "system",
            action: "vip.free_month_j5_sent",
            targetType: "device",
            targetId: devId,
            metadata: { mac, memberCode, trial_ends_at: trialEndsAt, execution_id: options?.executionId },
          });
          summary.j5_sent++;
        } catch (err) {
          console.error("[free-month-followup] J-5 failed:", devId, err);
          summary.failed++;
        }
        continue;
      }

      // J+2 reminder (48h+ after claim, still 0 playlists configured)
      if (
        !j2Sent.has(devId) &&
        !hasAnyPlaylist &&
        claimedMs !== undefined &&
        nowMs - claimedMs >= J2_MIN_AGE_MS
      ) {
        try {
          await postVipThreadMessage(admin, {
            deviceId: devId,
            macAddress: mac,
            memberCode,
            email: contact.email || "",
            subject:
              locale === "fr"
                ? "Besoin d'aide pour démarrer ?"
                : "Need help getting started?",
            body:
              locale === "fr"
                ? `${name ? `Bonjour ${name}` : "Bonjour"},\n\nVous avez activé votre mois offert mais aucune playlist n'est encore ajoutée.\n\nAjoutez votre lien M3U / Xtream depuis l'onglet Accueil — ou, si vous n'en avez pas encore, nos Pass VIP clé en main (3, 6 ou 12 mois) sont ouverts dans votre espace (0 € débité avant validation · cumulables après votre mois offert).\n\nUne question ? Répondez ici.`
                : `${name ? `Hi ${name}` : "Hi"},\n\nYou activated your free month, and no playlist is added yet.\n\nAdd your M3U / Xtream link on the Home tab — or if you don't have one yet, our turnkey VIP Passes (3, 6, or 12 months) are open in your Member Area (€0 charged before activation · starts after your free month).\n\nAny question? Just reply here.`,
            category: "activation",
          });
          await writeAuditLog({
            actorRole: "system",
            action: "vip.free_month_j2_sent",
            targetType: "device",
            targetId: devId,
            metadata: { mac, memberCode, execution_id: options?.executionId },
          });
          summary.j2_sent++;
        } catch (err) {
          console.error("[free-month-followup] J+2 failed:", devId, err);
          summary.failed++;
        }
        continue;
      }

      summary.skipped++;
    }
  } catch (err) {
    console.error("[free-month-followup] run failed:", err);
  }

  return summary;
}

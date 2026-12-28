import { hasDeviceClaimedFreeOffer, isDeviceLicensePaid } from "./free-offer.ts";

export interface Ps5IpGroupCandidate {
  id: string;
  platform?: string | null;
  last_ip?: string | null;
  status?: string | null;
  effective_status?: string | null;
  note?: string | null;
  created_at?: string | null;
  trial_ends_at?: string | null;
}

export type Ps5IpGroupKind = "reset_suspect" | "same_ip";

export interface Ps5IpGroupInfo {
  kind: Ps5IpGroupKind;
  count: number;
  ip: string;
  spreadHours: number;
  reason: string;
}

export const PS5_TRIAL_RESET_MIN_DELAY_HOURS = 48;

function parseTimeMs(value?: string | null): number | null {
  if (!value) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
}

function formatSpreadFr(hours: number): string {
  if (!Number.isFinite(hours) || hours < 1) {
    const mins = Math.max(0, Math.round(hours * 60));
    return `${mins} min`;
  }
  if (hours < 48) {
    return `${Math.round(hours)} h`;
  }
  const days = Math.round((hours / 24) * 10) / 10;
  return `${days} j`;
}

/**
 * Groups non-bot PS5 devices by shared IP and distinguishes:
 * - `reset_suspect`: 2+ unpaid/non-banned PS5 on the same IP where a newer device
 *   was created AFTER an older one's trial ended, or >= 48h after an older one
 *   that already claimed the free +1-month offer.
 * - `same_ip`: 2+ PS5 on the same IP without reset-after-expiry signals
 *   (e.g. paid licenses, multi-console households, CGNAT, or same-day setup).
 */
export function analyzePs5IpGroups(
  devices: Ps5IpGroupCandidate[]
): Map<string, Ps5IpGroupInfo> {
  const byIp = new Map<string, Ps5IpGroupCandidate[]>();

  for (const d of devices) {
    if (String(d.platform || "").trim().toLowerCase() !== "ps5") continue;
    const ip = String(d.last_ip || "").trim();
    if (!ip || ip === "unknown") continue;
    const list = byIp.get(ip);
    if (list) list.push(d);
    else byIp.set(ip, [d]);
  }

  const result = new Map<string, Ps5IpGroupInfo>();

  for (const [ip, group] of byIp.entries()) {
    if (group.length < 2) continue;

    const times = group
      .map((d) => parseTimeMs(d.created_at))
      .filter((ms): ms is number => ms !== null);
    const spreadHours =
      times.length >= 2
        ? (Math.max(...times) - Math.min(...times)) / 3_600_000
        : 0;
    const spreadLabel = formatSpreadFr(spreadHours);

    const paidCount = group.filter((d) =>
      isDeviceLicensePaid(d.effective_status || d.status)
    ).length;

    const unpaid = group
      .filter((d) => {
        const eff = String(d.effective_status || d.status || "").toLowerCase();
        return !isDeviceLicensePaid(eff) && eff !== "banned";
      })
      .sort((a, b) => (parseTimeMs(a.created_at) ?? 0) - (parseTimeMs(b.created_at) ?? 0));

    let resetAfterExpiry = false;
    let delayedOfferReset = false;

    if (unpaid.length >= 2) {
      for (let i = 0; i < unpaid.length; i++) {
        const older = unpaid[i];
        const olderCreated = parseTimeMs(older.created_at);
        const olderTrialEnd = parseTimeMs(older.trial_ends_at);
        const olderClaimedOffer = hasDeviceClaimedFreeOffer(older);

        for (let j = i + 1; j < unpaid.length; j++) {
          const newer = unpaid[j];
          const newerCreated = parseTimeMs(newer.created_at);
          if (newerCreated === null) continue;

          if (olderTrialEnd !== null && newerCreated > olderTrialEnd) {
            resetAfterExpiry = true;
          }
          if (
            olderClaimedOffer &&
            olderCreated !== null &&
            newerCreated - olderCreated >= PS5_TRIAL_RESET_MIN_DELAY_HOURS * 3_600_000
          ) {
            delayedOfferReset = true;
          }
        }
      }
    }

    const isSuspect = unpaid.length >= 2 && (resetAfterExpiry || delayedOfferReset);

    if (isSuspect) {
      const why = resetAfterExpiry
        ? "nouvelle créée après la fin d'essai d'une précédente"
        : "nouvelle créée ≥ 48 h après une précédente ayant déjà utilisé l'offre";
      const reason = `${unpaid.length} PS5 non payantes sur la même IP (${ip}) — ${why} (écart : ${spreadLabel}). Cliquer pour filtrer cette IP.`;
      for (const d of unpaid) {
        result.set(d.id, {
          kind: "reset_suspect",
          count: unpaid.length,
          ip,
          spreadHours,
          reason,
        });
      }
      // If there are also paid devices on the same IP, tag them neutrally only.
      for (const d of group) {
        if (result.has(d.id)) continue;
        result.set(d.id, {
          kind: "same_ip",
          count: group.length,
          ip,
          spreadHours,
          reason: `${group.length} PS5 sur la même IP (${ip}), dont ${paidCount} licence(s) active(s) — écart : ${spreadLabel}. Cliquer pour filtrer cette IP.`,
        });
      }
    } else {
      const detail =
        paidCount > 0
          ? `dont ${paidCount} licence(s) active(s)`
          : "pas de reset après expiration";
      const reason = `${group.length} PS5 sur la même IP (${ip}), créées à ${spreadLabel} d'écart (${detail}). Cliquer pour filtrer cette IP.`;
      for (const d of group) {
        result.set(d.id, {
          kind: "same_ip",
          count: group.length,
          ip,
          spreadHours,
          reason,
        });
      }
    }
  }

  return result;
}

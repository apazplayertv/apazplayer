/** Fenêtre de rattrapage maximale après expiration (évite de relancer d'anciens pass vieux de plusieurs jours/semaines). */
export const AUTO_FOLLOWUP_LOOKBACK_HOURS = 24;

/** Seuil maximal de temps restant pour déclencher la relance automatique d'inactivité (12 h restantes = H+12 sur un Pass 24 h). */
export const AUTO_NUDGE_MAX_REMAINING_HOURS = 12;

/** Seuil minimal de temps restant (évite d'envoyer "il vous reste du temps" juste avant l'expiration ; le followup prend le relais). */
export const AUTO_NUDGE_MIN_REMAINING_HOURS = 2;

/** Fenêtre d'alerte avant expiration d'un Pass 24 h (ex. entre 0 et 2 h restantes). */
export const AUTO_ENDING_MAX_REMAINING_HOURS = 2;

/** Détermine si un Pass 24 h actif doit recevoir l'e-mail d'avertissement « dernières heures » (H-2). */
export function isEndingSoonDue(params: {
  activatedAt: string | null | undefined;
  endsAt: string | null | undefined;
  alertedAtMs?: number;
  nowMs: number;
  maxRemainingHours?: number;
}): boolean {
  if (!params.endsAt) return false;
  const endsMs = Date.parse(params.endsAt);
  if (!Number.isFinite(endsMs)) return false;

  const remainingMs = endsMs - params.nowMs;
  const maxRemainingMs = (params.maxRemainingHours ?? AUTO_ENDING_MAX_REMAINING_HOURS) * 3_600_000;
  if (remainingMs <= 0 || remainingMs > maxRemainingMs) {
    return false;
  }

  const activatedMs = params.activatedAt ? Date.parse(params.activatedAt) : NaN;
  const cycleStartMs = Number.isFinite(activatedMs) ? activatedMs : endsMs - 24 * 3_600_000;
  if (params.alertedAtMs !== undefined && params.alertedAtMs >= cycleStartMs) {
    return false;
  }

  return true;
}

/** Détermine si un Pass 24 h expiré est éligible à la relance automatique pour ce cycle. */
export function isFollowupDue(params: {
  endsAt: string | null | undefined;
  handledAtMs?: number;
  nowMs: number;
  lookbackHours?: number;
}): boolean {
  if (!params.endsAt) return false;
  const endsMs = Date.parse(params.endsAt);
  if (!Number.isFinite(endsMs)) return false;
  if (endsMs > params.nowMs) return false;

  const lookbackMs = (params.lookbackHours ?? AUTO_FOLLOWUP_LOOKBACK_HOURS) * 3_600_000;
  if (endsMs < params.nowMs - lookbackMs) return false;

  if (params.handledAtMs !== undefined && params.handledAtMs >= endsMs) {
    return false;
  }
  return true;
}

/**
 * Détermine si un Pass 24 h actif et non ouvert sur ApazPlayer est éligible
 * à la relance automatique à mi-parcours (ex. entre 2 h et 12 h restantes).
 */
export function isMidPassNudgeDue(params: {
  activatedAt: string | null | undefined;
  endsAt: string | null | undefined;
  lastSeenAt: string | null | undefined;
  nudgedAtMs?: number;
  nowMs: number;
  maxRemainingHours?: number;
  minRemainingHours?: number;
}): boolean {
  if (!params.activatedAt || !params.endsAt) return false;
  const activatedMs = Date.parse(params.activatedAt);
  const endsMs = Date.parse(params.endsAt);
  if (!Number.isFinite(activatedMs) || !Number.isFinite(endsMs) || endsMs <= activatedMs) {
    return false;
  }

  // L'appareil s'est déjà connecté sur ApazPlayer depuis l'activation -> aucune relance
  if (params.lastSeenAt) {
    const lastSeenMs = Date.parse(params.lastSeenAt);
    if (Number.isFinite(lastSeenMs) && lastSeenMs > activatedMs) {
      return false;
    }
  }

  const remainingMs = endsMs - params.nowMs;
  const maxRemainingMs = (params.maxRemainingHours ?? AUTO_NUDGE_MAX_REMAINING_HOURS) * 3_600_000;
  const minRemainingMs = (params.minRemainingHours ?? AUTO_NUDGE_MIN_REMAINING_HOURS) * 3_600_000;

  if (remainingMs > maxRemainingMs || remainingMs <= minRemainingMs) {
    return false;
  }

  // Déjà relancé (manuellement ou automatiquement) pour ce cycle
  if (params.nudgedAtMs !== undefined && params.nudgedAtMs >= activatedMs) {
    return false;
  }

  return true;
}

/** Retourne true si l'appareil dispose déjà d'un Pass VIP longue durée actif (1m / 3m / 6m / 12m). */
export function hasActiveLongerVipPass(pass: { plan: string } | null | undefined): boolean {
  return Boolean(pass && pass.plan !== "24h" && pass.plan !== "48h");
}

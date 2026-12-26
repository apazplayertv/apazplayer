/**
 * Support opening hours helper.
 *
 * Human support reference schedule:
 *   12:00 -> 06:00 (next day), 7/7 in Europe/Paris (CET/CEST DST-aware).
 *
 * AI assistant is available 24/7.
 * All displayed hours are converted dynamically into the user's local IANA timezone.
 */

export const SUPPORT_REF_TIMEZONE = "Europe/Paris";
export const HUMAN_SUPPORT_OPEN_HOUR = 12; // 12:00 Europe/Paris
export const HUMAN_SUPPORT_CLOSE_HOUR = 6; // 06:00 Europe/Paris (next day)

export interface HumanSupportStatus {
  isOpen: boolean;
  /** User's resolved IANA timezone (falls back to Europe/Paris if unavailable). */
  timeZone: string;
  /** Short timezone label such as "CET", "EST", "GMT-4". */
  timeZoneShort: string;
  /** Local opening hour formatted, e.g. "06:00" or "12:00". */
  openTimeLabel: string;
  /** Local closing hour formatted, e.g. "00:00" or "06:00". */
  closeTimeLabel: string;
  /** Exact UTC timestamp of the next open/close transition. */
  nextChangeDate: Date;
  /** Local formatted time of the next open/close transition. */
  nextChangeTimeLabel: string;
  /** Rounded minutes until the next open/close transition (>= 1). */
  minutesUntilChange: number;
}

interface ZonedParts {
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  hour: number; // 0-23
  minute: number; // 0-59
  second: number; // 0-59
}

function isValidTimeZone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function getUserTimeZone(): string {
  try {
    const resolved = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (resolved && isValidTimeZone(resolved)) {
      return resolved;
    }
  } catch {
    // Fallback below
  }
  return SUPPORT_REF_TIMEZONE;
}

function getZonedParts(date: Date, timeZone: string): ZonedParts {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const map: Record<string, number> = {};
  for (const part of fmt.formatToParts(date)) {
    if (part.type !== "literal") {
      map[part.type] = Number(part.value);
    }
  }
  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour: map.hour === 24 ? 0 : map.hour,
    minute: map.minute,
    second: map.second,
  };
}

/**
 * Converts a wall-clock time in `timeZone` to the corresponding UTC Date.
 * Uses a two-pass offset adjustment so DST boundaries are resolved accurately.
 */
function zonedWallTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string
): Date {
  const guessUtcMs = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  const pass1 = getZonedParts(new Date(guessUtcMs), timeZone);
  const pass1AsUtcMs = Date.UTC(
    pass1.year,
    pass1.month - 1,
    pass1.day,
    pass1.hour,
    pass1.minute,
    pass1.second,
    0
  );
  const offset1Ms = pass1AsUtcMs - guessUtcMs;
  const refinedUtcMs = guessUtcMs - offset1Ms;

  const pass2 = getZonedParts(new Date(refinedUtcMs), timeZone);
  const pass2AsUtcMs = Date.UTC(
    pass2.year,
    pass2.month - 1,
    pass2.day,
    pass2.hour,
    pass2.minute,
    pass2.second,
    0
  );
  const offset2Ms = pass2AsUtcMs - refinedUtcMs;
  return new Date(guessUtcMs - offset2Ms);
}

function addCalendarDays(year: number, month: number, day: number, delta: number): {
  year: number;
  month: number;
  day: number;
} {
  const d = new Date(Date.UTC(year, month - 1, day + delta));
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
  };
}

export function isHumanSupportOpenAt(date: Date = new Date()): boolean {
  const { hour } = getZonedParts(date, SUPPORT_REF_TIMEZONE);
  // Open from 12:00 (inclusive) through 05:59 (inclusive) Paris time.
  // Closed from 06:00 (inclusive) through 11:59 (inclusive) Paris time.
  return hour >= HUMAN_SUPPORT_OPEN_HOUR || hour < HUMAN_SUPPORT_CLOSE_HOUR;
}

function formatTimeInZone(date: Date, timeZone: string, locale: string): string {
  try {
    return new Intl.DateTimeFormat(locale, {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: locale.startsWith("en") ? undefined : "h23",
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat("fr-FR", {
      timeZone: SUPPORT_REF_TIMEZONE,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(date);
  }
}

function getShortTimeZoneLabel(date: Date, timeZone: string, locale: string): string {
  try {
    const parts = new Intl.DateTimeFormat(locale, {
      timeZone,
      timeZoneName: "short",
    }).formatToParts(date);
    const tzPart = parts.find((p) => p.type === "timeZoneName")?.value;
    if (tzPart) return tzPart;
  } catch {
    // Fallback below
  }
  return timeZone;
}

export function getHumanSupportStatus(
  now: Date = new Date(),
  userTimeZone?: string,
  locale: string = "fr-FR"
): HumanSupportStatus {
  const tz = userTimeZone && isValidTimeZone(userTimeZone) ? userTimeZone : getUserTimeZone();
  const paris = getZonedParts(now, SUPPORT_REF_TIMEZONE);
  const isOpen = paris.hour >= HUMAN_SUPPORT_OPEN_HOUR || paris.hour < HUMAN_SUPPORT_CLOSE_HOUR;

  // Determine the current or upcoming Paris-time window [openDate, closeDate]
  let openCal: { year: number; month: number; day: number };
  let closeCal: { year: number; month: number; day: number };

  if (paris.hour >= HUMAN_SUPPORT_OPEN_HOUR) {
    // Currently open in the afternoon/evening shift (today 12:00 -> tomorrow 06:00)
    openCal = { year: paris.year, month: paris.month, day: paris.day };
    closeCal = addCalendarDays(paris.year, paris.month, paris.day, 1);
  } else if (paris.hour < HUMAN_SUPPORT_CLOSE_HOUR) {
    // Currently open in the after-midnight shift (yesterday 12:00 -> today 06:00)
    openCal = addCalendarDays(paris.year, paris.month, paris.day, -1);
    closeCal = { year: paris.year, month: paris.month, day: paris.day };
  } else {
    // Currently closed (06:00 -> 11:59): show today's upcoming shift (today 12:00 -> tomorrow 06:00)
    openCal = { year: paris.year, month: paris.month, day: paris.day };
    closeCal = addCalendarDays(paris.year, paris.month, paris.day, 1);
  }

  const openDate = zonedWallTimeToUtc(
    openCal.year,
    openCal.month,
    openCal.day,
    HUMAN_SUPPORT_OPEN_HOUR,
    0,
    SUPPORT_REF_TIMEZONE
  );
  const closeDate = zonedWallTimeToUtc(
    closeCal.year,
    closeCal.month,
    closeCal.day,
    HUMAN_SUPPORT_CLOSE_HOUR,
    0,
    SUPPORT_REF_TIMEZONE
  );

  const nextChangeDate = isOpen ? closeDate : openDate;
  const diffMs = Math.max(60_000, nextChangeDate.getTime() - now.getTime());
  const minutesUntilChange = Math.ceil(diffMs / 60_000);

  return {
    isOpen,
    timeZone: tz,
    timeZoneShort: getShortTimeZoneLabel(now, tz, locale),
    openTimeLabel: formatTimeInZone(openDate, tz, locale),
    closeTimeLabel: formatTimeInZone(closeDate, tz, locale),
    nextChangeDate,
    nextChangeTimeLabel: formatTimeInZone(nextChangeDate, tz, locale),
    minutesUntilChange,
  };
}

export type SupportPresenceMode = "auto" | "online" | "offline";

export type SupportPresenceReason =
  | "break"
  | "back_soon"
  | "away"
  | "after_hours"
  | "holiday";

export interface SupportPresenceConfig {
  mode: SupportPresenceMode;
  /** ISO-8601 UTC timestamp when offline admin expects to return (optional). */
  returnAt: string | null;
  /** Predefined reason code (translated on client across all 11 languages). */
  reason: SupportPresenceReason | null;
  /** Optional manual message written by admin when offline (e.g. "Je reviens dans 1h"). */
  customMessage: string | null;
  /** Optional map of pre-translated versions of `customMessage` keyed by panel lang code. */
  customMessageTranslations: Record<string, string> | null;
  /** ISO-8601 UTC timestamp of the last status change. */
  updatedAt: string | null;
}

export const DEFAULT_SUPPORT_PRESENCE: SupportPresenceConfig = {
  mode: "online",
  returnAt: null,
  reason: null,
  customMessage: null,
  customMessageTranslations: null,
  updatedAt: null,
};

/**
 * Guardrail: if an offline returnAt timestamp is overdue by more than 4 hours,
 * fall back automatically to the scheduled hours (`auto`) so support is never
 * accidentally left stuck offline.
 */
export const OFFLINE_OVERDUE_FALLBACK_MS = 4 * 60 * 60_000;

export type EffectivePresenceState =
  | "online"
  | "offline"
  | "returning_soon"
  | "closed_schedule";

export interface EffectiveHumanSupportStatus extends HumanSupportStatus {
  mode: SupportPresenceMode;
  effectiveState: EffectivePresenceState;
  scheduleIsOpen: boolean;
  isManualOverride: boolean;
  reason: SupportPresenceReason | null;
  customMessage: string | null;
  customMessageTranslations: Record<string, string> | null;
  returnAt: string | null;
  returnTimeLabel: string | null;
  /** Rounded minutes until expected return (null if none, 0 if overdue/returning soon). */
  minutesUntilReturn: number | null;
  /** True when `returnAt` passed (<= 4h ago) and admin has not switched back yet. */
  returnOverdue: boolean;
  updatedAt: string | null;
}

export function formatCountdown(minutes: number): string {
  const safe = Math.max(1, Math.round(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h}h`;
  return `${h}h${String(m).padStart(2, "0")}`;
}

export function resolveEffectiveSupportStatus(
  config: Partial<SupportPresenceConfig> | null | undefined,
  now: Date = new Date(),
  userTimeZone?: string,
  locale: string = "fr-FR"
): EffectiveHumanSupportStatus {
  const base = getHumanSupportStatus(now, userTimeZone, locale);
  const rawMode: SupportPresenceMode =
    config?.mode === "online" || config?.mode === "offline" || config?.mode === "auto"
      ? config.mode
      : "auto";
  const reason: SupportPresenceReason | null =
    config?.reason === "break" ||
    config?.reason === "back_soon" ||
    config?.reason === "away" ||
    config?.reason === "after_hours" ||
    config?.reason === "holiday"
      ? config.reason
      : null;
  const updatedAt = typeof config?.updatedAt === "string" ? config.updatedAt : null;
  const customMessage =
    typeof config?.customMessage === "string" && config.customMessage.trim()
      ? config.customMessage.trim().slice(0, 200)
      : null;
  let customMessageTranslations: Record<string, string> | null = null;
  if (
    customMessage &&
    config?.customMessageTranslations &&
    typeof config.customMessageTranslations === "object"
  ) {
    const cleaned: Record<string, string> = {};
    for (const [k, v] of Object.entries(config.customMessageTranslations)) {
      if (typeof v === "string" && v.trim()) {
        cleaned[k.toLowerCase().trim()] = v.trim().slice(0, 260);
      }
    }
    if (Object.keys(cleaned).length > 0) {
      customMessageTranslations = cleaned;
    }
  }

  let parsedReturnDate: Date | null = null;
  if (typeof config?.returnAt === "string" && config.returnAt.trim()) {
    const candidate = new Date(config.returnAt);
    if (!Number.isNaN(candidate.getTime())) {
      parsedReturnDate = candidate;
    }
  }

  // Automatic guardrail: if offline returnAt is overdue by > 4h, revert to online
  const effectiveMode: SupportPresenceMode =
    rawMode === "offline" &&
    parsedReturnDate &&
    now.getTime() - parsedReturnDate.getTime() > OFFLINE_OVERDUE_FALLBACK_MS
      ? "online"
      : rawMode === "auto"
        ? "online"
        : rawMode;

  if (effectiveMode === "online") {
    return {
      ...base,
      isOpen: true,
      scheduleIsOpen: true,
      mode: "online",
      effectiveState: "online",
      isManualOverride: rawMode === "online",
      reason: null,
      customMessage: null,
      customMessageTranslations: null,
      returnAt: null,
      returnTimeLabel: null,
      minutesUntilReturn: null,
      returnOverdue: false,
      updatedAt,
    };
  }

  if (effectiveMode === "offline") {
    if (parsedReturnDate) {
      const diffMs = parsedReturnDate.getTime() - now.getTime();
      if (diffMs > 0) {
        return {
          ...base,
          isOpen: false,
          scheduleIsOpen: true,
          mode: "offline",
          effectiveState: "offline",
          isManualOverride: true,
          reason,
          customMessage,
          customMessageTranslations,
          returnAt: parsedReturnDate.toISOString(),
          returnTimeLabel: formatTimeInZone(parsedReturnDate, base.timeZone, locale),
          minutesUntilReturn: Math.max(1, Math.ceil(diffMs / 60_000)),
          returnOverdue: false,
          updatedAt,
        };
      }
      // Overdue (<= 4h): honest "returning soon" state instead of fake online
      return {
        ...base,
        isOpen: false,
        scheduleIsOpen: true,
        mode: "offline",
        effectiveState: "returning_soon",
        isManualOverride: true,
        reason,
        customMessage,
        customMessageTranslations,
        returnAt: parsedReturnDate.toISOString(),
        returnTimeLabel: null,
        minutesUntilReturn: 0,
        returnOverdue: true,
        updatedAt,
      };
    }

    return {
      ...base,
      isOpen: false,
      scheduleIsOpen: true,
      mode: "offline",
      effectiveState: "offline",
      isManualOverride: true,
      reason,
      customMessage,
      customMessageTranslations,
      returnAt: null,
      returnTimeLabel: null,
      minutesUntilReturn: null,
      returnOverdue: false,
      updatedAt,
    };
  }

  return {
    ...base,
    isOpen: true,
    scheduleIsOpen: true,
    mode: "online",
    effectiveState: "online",
    isManualOverride: false,
    reason: null,
    customMessage: null,
    customMessageTranslations: null,
    returnAt: null,
    returnTimeLabel: null,
    minutesUntilReturn: null,
    returnOverdue: false,
    updatedAt,
  };
}

/**
 * Concise status snippet injected into the support AI system prompt so the AI
 * stays aligned with the real human support availability displayed in the UI.
 */
export function formatSupportPresenceForAi(
  config: Partial<SupportPresenceConfig> | null | undefined,
  now: Date = new Date()
): string {
  const s = resolveEffectiveSupportStatus(config, now, SUPPORT_REF_TIMEZONE, "fr-FR");
  const base = "AI assistant is available 24/7. Human support availability is controlled manually by the admin (no fixed opening hours — never quote 12:00–06:00).";

  if (s.effectiveState === "online") {
    return `${base} CURRENT LIVE STATUS: Human support is ONLINE right now.`;
  }
  const notePart = s.customMessage ? ` Admin return note: "${s.customMessage}".` : "";
  if (s.effectiveState === "returning_soon") {
    return `${base} CURRENT LIVE STATUS: Human support is temporarily AWAY and expected to return very soon.${notePart} Do NOT promise an immediate human reply right this second; reassure the member they can leave a message or keep chatting with you in the meantime.`;
  }
  if (s.returnTimeLabel && s.minutesUntilReturn !== null) {
    const cd = formatCountdown(s.minutesUntilReturn);
    return `${base} CURRENT LIVE STATUS: Human support is currently OFFLINE/AWAY and is expected back around ${s.returnTimeLabel} Europe/Paris (in ~${cd}).${notePart} If the member asks for a human reply, mention this naturally (do NOT say a human will reply instantly) and offer to help meanwhile.`;
  }
  return `${base} CURRENT LIVE STATUS: Human support is currently OFFLINE/AWAY.${notePart} Do NOT promise an instant human reply; invite them to leave a message or ask you in the meantime.`;
}

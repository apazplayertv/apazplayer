/**
 * In-thread AI assistant helpers for automated VIP trial (+7 days / +14 free days) messaging threads.
 * Uses inline metadata markers inside `support_messages.body` (same pattern as
 * `[[ATTACHMENT:...]]` in `support-attachments.ts`) so no schema migration is required.
 */

export const AI_ASSISTANT_MARKER = "[[AI_ASSISTANT]]";
export const AI_ESCALATE_MARKER = "[[AI_ESCALATE]]";
export const ESCALATED_TO_HUMAN_MARKER = "[[ESCALATED_TO_HUMAN]]";

const AUTO_TRIAL_SUBJECT_RE =
  /(\+7\s*(jours|free\s*days|d[ií]as|dias|أيام|日間|天|бесплатных|gratis-tage|giorni|gratis\s*dagen)|\+14\s*(-?days?|free\s*days|jours|d[ií]as|dias|يوماً|日間|天|дней|бесплатных\s+дней|gratis-tage|tage|giorni|gratis\s+dagen|dagen|darmowych\s+dni|dni|ücretsiz\s+gün|gün)|\+30\s*(-?days?|jours|d[ií]as|dias|يوماً|日間|天|дней|tage|giorni|dagen|dni|gün)|\+1\s*(mois|free\s*trial\s*month|free\s*month|month|mes|m[eê]s|شهر|ヶ月|个月|бесплатный\s+месяц|месяц|gratis-monat|monat|mese|gratis\s+maand|maand)|1\s*(free\s*trial\s*month|free\s*month|mois\s*d['’]essai|mois\s*offert)|تم\s+تفعيل\s+(?:ال)?شهر\s+(?:ال)?مجاني|شهر\s+مجاني\s+إضافي|تم\s+تفعيل\s+تجربة\s+المشغل|تفعيل\s+14\s+يوماً\s+مجانياً)/i;

export interface ParsedAiMarkers {
  text: string;
  isAi: boolean;
  suggestEscalate: boolean;
  isEscalatedNote: boolean;
}

export function stripAiMarkers(rawBody: string): ParsedAiMarkers {
  let body = String(rawBody || "");
  const isAi = body.includes(AI_ASSISTANT_MARKER);
  const suggestEscalate = body.includes(AI_ESCALATE_MARKER);
  const isEscalatedNote = body.includes(ESCALATED_TO_HUMAN_MARKER);

  if (isAi || suggestEscalate || isEscalatedNote) {
    body = body
      .replaceAll(AI_ASSISTANT_MARKER, "")
      .replaceAll(AI_ESCALATE_MARKER, "")
      .replaceAll(ESCALATED_TO_HUMAN_MARKER, "")
      .replace(/^\s+/, "")
      .trim();
  }

  return {
    text: body,
    isAi,
    suggestEscalate,
    isEscalatedNote,
  };
}

export function formatAiMessageBody(reply: string, shouldEscalate: boolean): string {
  const markers = shouldEscalate
    ? `${AI_ASSISTANT_MARKER}${AI_ESCALATE_MARKER}`
    : AI_ASSISTANT_MARKER;
  return `${markers}\n${String(reply || "").trim()}`;
}

export function formatEscalatedNoteBody(text: string): string {
  return `${ESCALATED_TO_HUMAN_MARKER}\n${String(text || "").trim()}`;
}

export function isAutoTrialThread(
  subject: string,
  messages?: Array<{ sender: string; body: string }>
): boolean {
  if (AUTO_TRIAL_SUBJECT_RE.test(subject || "")) return true;
  const first = messages?.[0];
  if (first && first.sender === "admin" && AUTO_TRIAL_SUBJECT_RE.test(first.body || "")) {
    return true;
  }
  return false;
}

export function isThreadHandedToHuman(
  messages: Array<{ sender: string; body: string }>
): boolean {
  for (let i = 0; i < messages.length; i++) {
    const m = messages[i];
    if (String(m.body || "").includes(ESCALATED_TO_HUMAN_MARKER)) {
      return true;
    }
    // Any admin message after the initial welcome message that is NOT from the AI
    // means a real human team member took over this conversation.
    if (i > 0 && m.sender === "admin" && !String(m.body || "").includes(AI_ASSISTANT_MARKER)) {
      return true;
    }
  }
  return false;
}

export function isThreadAiActive(
  subject: string,
  messages: Array<{ sender: string; body: string }>
): boolean {
  const s = String(subject || "").trim();
  if (/^\[Boutique\]/i.test(s)) return false;
  return !isThreadHandedToHuman(messages);
}

export function hasPendingAiEscalation(
  messages: Array<{ sender: string; body: string }>
): boolean {
  if (isThreadHandedToHuman(messages)) return false;
  return messages.some(
    (m) =>
      m.sender === "admin" &&
      String(m.body || "").includes(AI_ASSISTANT_MARKER) &&
      String(m.body || "").includes(AI_ESCALATE_MARKER)
  );
}

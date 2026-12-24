/**
 * Lightweight automatic translation helper for Telegram admin alerts & replies.
 * Reuses OPENAI_API_KEY (gpt-4o-mini) with strict short timeouts so it never
 * blocks support message delivery or Telegram webhooks.
 */

const LANG_NAMES: Record<string, string> = {
  fr: "français",
  en: "anglais",
  es: "espagnol",
  pt: "portugais",
  ar: "arabe",
  de: "allemand",
  it: "italien",
  nl: "néerlandais",
  ru: "russe",
  zh: "chinois",
  ja: "japonais",
  tr: "turc",
};

export interface IncomingTranslationResult {
  detectedLang: string;
  isFrench: boolean;
  frenchText: string | null;
}

export function getLangDisplayName(code: string): string {
  const clean = code.toLowerCase().trim();
  return LANG_NAMES[clean] || clean.toUpperCase();
}

async function callOpenAiJson(params: {
  system: string;
  user: string;
  maxTokens?: number;
  timeoutMs?: number;
}): Promise<Record<string, unknown> | null> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) return null;

  const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        response_format: { type: "json_object" },
        temperature: 0.15,
        max_tokens: params.maxTokens ?? 450,
        messages: [
          { role: "system", content: params.system },
          { role: "user", content: params.user },
        ],
      }),
      signal: AbortSignal.timeout(params.timeoutMs ?? 6000),
    });

    if (!res.ok) {
      console.error("[telegram-translate] OpenAI HTTP error:", res.status);
      return null;
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = data.choices?.[0]?.message?.content?.trim();
    if (!raw) return null;
    return JSON.parse(raw) as Record<string, unknown>;
  } catch (err) {
    console.error("[telegram-translate] error:", err instanceof Error ? err.message : String(err));
    return null;
  }
}

/**
 * Detects the language of a client message and translates it to French if it is
 * not already French. Safe fallback returns `isFrench: true` without throwing.
 */
export async function translateToFrenchIfNeeded(
  text: string
): Promise<IncomingTranslationResult> {
  const clean = text.trim();
  if (clean.length < 3) {
    return { detectedLang: "fr", isFrench: true, frenchText: null };
  }

  const out = await callOpenAiJson({
    system: [
      "You detect the language of customer support messages and translate them into natural French if not already in French.",
      "Preserve MAC addresses, ticket codes (TKT-..., MEM-..., BON-...), emails, URLs, and numbers verbatim.",
      'Return ONLY JSON: {"lang":"<iso-639-1 lowercase>","is_french":<boolean>,"translation":"<French text or empty string if already French>"}',
    ].join(" "),
    user: clean.slice(0, 1200),
    maxTokens: 450,
    timeoutMs: 6000,
  });

  if (!out) {
    return { detectedLang: "fr", isFrench: true, frenchText: null };
  }

  const lang =
    typeof out.lang === "string" && /^[a-z]{2}$/i.test(out.lang.trim())
      ? out.lang.trim().toLowerCase()
      : "fr";
  const isFrench = Boolean(out.is_french) || lang === "fr";
  const translation =
    typeof out.translation === "string" && out.translation.trim()
      ? out.translation.trim()
      : null;

  if (isFrench || !translation) {
    return { detectedLang: lang, isFrench: true, frenchText: null };
  }

  return {
    detectedLang: lang,
    isFrench: false,
    frenchText: translation,
  };
}

/**
 * Translates an admin reply written in French into the client's language.
 * Keeps MAC addresses, codes, URLs, prices, and emails verbatim.
 */
export async function translateFromFrenchToLang(
  frenchText: string,
  targetLang: string
): Promise<{ text: string; translated: boolean }> {
  const clean = frenchText.trim();
  const lang = targetLang.trim().toLowerCase();
  if (!clean || !lang || lang === "fr" || !/^[a-z]{2}$/.test(lang)) {
    return { text: clean, translated: false };
  }

  const langName = getLangDisplayName(lang);
  const out = await callOpenAiJson({
    system: [
      `You translate short customer support replies from French into natural, polite, clear ${langName} (${lang}).`,
      "Preserve MAC addresses, ticket codes (TKT-..., MEM-..., BON-...), URLs, email addresses, prices, and numbers verbatim.",
      "Do NOT add greetings or signatures that were not in the source text.",
      'Return ONLY JSON: {"translation":"<translated text>"}',
    ].join(" "),
    user: clean.slice(0, 1800),
    maxTokens: 700,
    timeoutMs: 7000,
  });

  const translated =
    out && typeof out.translation === "string" && out.translation.trim()
      ? out.translation.trim()
      : null;

  if (!translated) {
    return { text: clean, translated: false };
  }

  return { text: translated, translated: true };
}

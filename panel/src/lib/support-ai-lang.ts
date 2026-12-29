import type { PanelLang } from "./i18n.ts";

export const SUPPORT_AI_LANG_NAME: Record<PanelLang, string> = {
  fr: "French",
  en: "English",
  es: "Spanish",
  pt: "Portuguese",
  ar: "Arabic",
  ja: "Japanese",
  zh: "Chinese (Simplified)",
  ru: "Russian",
  de: "German",
  it: "Italian",
  nl: "Dutch",
  pl: "Polish",
  tr: "Turkish",
};

const LATIN_LANG_CUES: Array<{ lang: PanelLang; re: RegExp; weight?: number }> = [
  {
    lang: "fr",
    re: /\b(bonjour|bonsoir|salut|merci|oui|non|je|j'ai|vous|tu|nous|mon|ma|mes|ton|ta|tes|votre|vos|notre|nos|pour|avec|dans|sur|est|suis|sommes|etes|avez|avons|veux|voudrais|souhaite|cherche|besoin|essai|gratuit|gratuite|mois|jour|jours|chaine|chaines|serie|series|film|films|proposez|propose|proposer|contient|offrez|offre|offres|pack|packs|tarif|tarifs|prix|catalogue|pas|plus|mais|tres|comment|pourquoi|quand|combien|ou|deja|encore|aussi|bientot|probleme|marche|fonctionne|france|francais|francaise|c'est|qu'est|est-ce|quel|quelle|quels|quelles|les|des|du|au|aux|une|sous|vers|chez|tout|tous|toutes|rien|aucun|aucune|ici|voila|svp)\b/gi,
  },
  {
    lang: "en",
    re: /\b(hello|hi|hey|thanks|thank|yes|yeah|yep|sure|okay|ok|no|nope|please|i|i'm|im|my|your|you|we|our|the|and|for|with|from|this|that|is|are|am|was|have|has|had|want|need|looking|get|started|start|free|month|months|day|days|trial|test|channel|channels|playlist|playlists|movie|movies|show|shows|series|offer|options|price|pricing|usa|uk|canada|where|what|when|how|why|can|could|would|should|just|already|not|don't|dont|doesn't|doesnt|working|issue|problem|help|here)\b/gi,
  },
  {
    lang: "es",
    // Exclude short cross-language collision tokens (en, de, la, un, que, si, no)
    // that are equally common in French, Portuguese, Italian, or Dutch.
    re: /\b(hola|buenos|buenas|gracias|vale|claro|por\s+favor|yo|mi|mis|tu|tus|su|sus|nosotros|para|con|el|los|las|del|una|como|cuando|donde|cual|cuales|quiero|necesito|busco|tienes|tienen|ofrecen|ofrece|tengo|hay|prueba|probar|gratis|mes|meses|dia|dias|canal|canales|pelicula|peliculas|pero|muy|tambien|funciona|problema|ayuda|espana|espanol|nada|todo|todos|aqui|esto|esta|estan|soy|eres|somos|puedes|puede|pueden|quisiera|algo|mas)\b/gi,
  },
  {
    lang: "pt",
    re: /\b(ola|oi|bom\s+dia|boa\s+tarde|boa\s+noite|obrigado|obrigada|sim|nao|por\s+favor|eu|meu|minha|meus|minhas|seu|sua|voce|nos|para|com|em|do|da|dos|das|uma|como|quando|onde|qual|quais|quero|preciso|procuro|tenho|tem|oferecem|teste|testar|gratis|mes|meses|dia|dias|canal|canais|filme|filmes|mas|muito|tambem|funciona|problema|ajuda|brasil|portugal|portugues)\b/gi,
  },
  {
    lang: "de",
    re: /\b(hallo|guten|danke|ja|nein|bitte|ich|mein|meine|du|dein|sie|ihr|wir|unser|und|fur|mit|auf|der|die|das|ein|eine|ist|bin|sind|habe|habt|mochte|will|brauche|suche|test|testen|kostenlos|monat|monate|tag|tage|sender|filme|serien|wie|was|wann|wo|warum|aber|sehr|auch|nicht|funktioniert|problem|hilfe|deutsch|deutschland)\b/gi,
  },
  {
    lang: "it",
    re: /\b(ciao|buongiorno|buonasera|grazie|per\s+favore|io|mio|mia|miei|tuo|tua|voi|noi|per|con|del|della|una|che|come|quando|dove|quale|voglio|vorrei|cerco|bisogno|prova|provare|gratis|mese|mesi|giorno|giorni|canale|canali|film|serie|ma|molto|anche|non|funziona|problema|aiuto|italia|italiano)\b/gi,
  },
  {
    lang: "nl",
    re: /\b(hallo|hoi|bedankt|dank\s+je|ja|nee|alsjeblieft|ik|mijn|jij|jouw|u|uw|wij|ons|voor|met|op|het|een|is|ben|zijn|heb|wil|graag|zoek|nodig|proef|gratis|maand|maanden|dag|dagen|zender|zenders|hoe|wat|wanneer|waar|waarom|maar|heel|ook|niet|werkt|probleem|hulp|nederland|nederlands)\b/gi,
  },
  {
    lang: "pl",
    re: /\b(czesc|dzien\s+dobry|witam|dziekuje|dzieki|tak|nie|prosze|ja|moj|moja|moje|twoj|twoja|my|nasz|dla|z|w|na|jest|jestem|mam|chce|potrzebuje|szukam|test|proba|darmowy|darmowa|miesiac|miesiace|dzien|dni|kanal|kanaly|lista|playlista|film|filmy|seriale|jak|co|kiedy|gdzie|dlaczego|ale|bardzo|tez|dziala|problem|pomoc|polska|polski)\b/gi,
  },
  {
    lang: "tr",
    re: /\b(merhaba|selam|gunaydin|iyi\s+gunler|tesekkur|tesekkurler|sagol|evet|hayir|lutfen|ben|benim|sen|senin|biz|bizim|icin|ile|ve|bu|var|yok|istiyorum|lazim|ariyorum|test|deneme|ucretsiz|ay|gun|kanal|kanallar|liste|film|filmler|dizi|diziler|nasil|ne|zaman|nerede|neden|ama|cok|de|calisiyor|sorun|yardim|turkiye|turkce)\b/gi,
  },
];

const STRONG_SINGLE_WORD_RE =
  /^(bonjour|bonsoir|salut|merci|hello|thanks|hola|gracias|ola|obrigado|obrigada|hallo|danke|ciao|grazie|bedankt|czesc|witam|dziekuje|dzieki|merhaba|selam|tesekkurler|tesekkur)$/i;

interface DetectedLangResult {
  lang: PanelLang;
  strong: boolean;
}

function detectTextLangDetailed(rawText: string): DetectedLangResult | null {
  const text = String(rawText || "")
    .replace(/\[Membre\s+APZ-[A-Z0-9]+\]/gi, " ")
    .replace(/\bAPZ-[A-Z0-9]+\b/gi, " ")
    .replace(/\b(?:[0-9a-f]{2}:){5}[0-9a-f]{2}\b/gi, " ")
    .replace(/https?:\/\/\S+/gi, " ")
    .trim();

  if (text.length < 2) return null;

  // Script-based detection first (unambiguous across all languages)
  if (/[\u0600-\u06FF\u0750-\u077F]/.test(text)) return { lang: "ar", strong: true };
  if (/[\u0400-\u04FF]/.test(text)) return { lang: "ru", strong: true };
  if (/[\u3040-\u30FF]/.test(text)) return { lang: "ja", strong: true };
  if (/[\u4E00-\u9FFF]/.test(text)) return { lang: "zh", strong: true };

  // Very short neutral/universal tokens should inherit conversation language
  const lowered = text.toLowerCase().trim();
  const normalized = lowered.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (/^(ok|okay|k|yes|yep|yeah|no|nope|sure|thanks|thx|ty|hi|hey|hello|1|2|3|4|5|\+|\?+|!+|👍|👌|🙏|✅)+$/i.test(normalized)) {
    return null;
  }

  const scores = new Map<PanelLang, number>();
  for (const entry of LATIN_LANG_CUES) {
    entry.re.lastIndex = 0;
    const matches = normalized.match(entry.re);
    const score = (matches ? matches.length : 0) * (entry.weight ?? 1);
    if (score > 0) {
      scores.set(entry.lang, (scores.get(entry.lang) || 0) + score);
    }
  }

  // Distinctive diacritics on the original (accented) text break ties & boost confidence
  if (/[àâèêëîïôùûüœ]/i.test(text)) {
    scores.set("fr", (scores.get("fr") || 0) + 2);
  }
  if (/[ñ¿¡]/i.test(text)) {
    scores.set("es", (scores.get("es") || 0) + 3);
  }
  if (/[ãõ]/i.test(text)) {
    scores.set("pt", (scores.get("pt") || 0) + 3);
  }
  if (/[äöüß]/i.test(text)) {
    scores.set("de", (scores.get("de") || 0) + 3);
  }
  if (/[ąćęłńśźż]/i.test(text)) {
    scores.set("pl", (scores.get("pl") || 0) + 3);
  }
  if (/[ğşıİ]/i.test(text)) {
    scores.set("tr", (scores.get("tr") || 0) + 3);
  }

  let bestLang: PanelLang | null = null;
  let bestScore = 0;
  let secondScore = 0;
  for (const [lang, score] of scores.entries()) {
    if (score > bestScore) {
      secondScore = bestScore;
      bestScore = score;
      bestLang = lang;
    } else if (score > secondScore) {
      secondScore = score;
    }
  }

  if (bestScore === 0 || !bestLang) {
    if (/[éç]/i.test(text)) return { lang: "fr", strong: false };
    return null;
  }

  // Tie between two languages -> ambiguous, let conversation history decide
  if (bestScore === secondScore) return null;

  const isStrongSingle = STRONG_SINGLE_WORD_RE.test(normalized);
  const wordCount = normalized.split(/\s+/).length;

  // A single generic match on a very short message isn't enough to override history
  if (bestScore === 1 && wordCount <= 2 && !isStrongSingle) {
    return null;
  }

  const strong = isStrongSingle || (bestScore >= 2 && bestScore - secondScore >= 2);
  return { lang: bestLang, strong };
}

/**
 * Best-effort language detector for short customer messages across all supported
 * panel languages. Returns `null` when the text is too ambiguous (e.g. "ok", "?",
 * a MAC address, or a single neutral token).
 */
export function detectTextLang(rawText: string): PanelLang | null {
  return detectTextLangDetailed(rawText)?.lang ?? null;
}

/**
 * Resolves the active conversation language with strict persistence so short or
 * ambiguous replies ("yes", "ok", "looking to get started", "USA", etc.) NEVER
 * randomly snap back to French or to an unrelated UI default, and French messages
 * with shared Latin stopwords ("Que proposez vous en série ?") NEVER flip to Spanish.
 *
 * Priority:
 *   1. High-confidence language in the member's latest message
 *   2. Most recent clear language in previous member messages
 *   3. Most recent clear language in previous assistant/welcome messages
 *   4. Thread subject (e.g. "+14 free days activated (PS5)")
 *   5. UI fallback language
 */
export function resolveConversationLang(params: {
  message?: string;
  history?: Array<{ role: "user" | "assistant"; content: string }>;
  threadSubject?: string;
  fallbackLang: PanelLang;
}): PanelLang {
  const { message, history = [], threadSubject, fallbackLang } = params;

  const latestDetected = message ? detectTextLangDetailed(message) : null;
  if (latestDetected?.strong) return latestDetected.lang;

  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i].role !== "user") continue;
    const detected = detectTextLang(history[i].content);
    if (detected) return detected;
  }

  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i].role !== "assistant") continue;
    const detected = detectTextLang(history[i].content);
    if (detected) return detected;
  }

  if (threadSubject) {
    const subjDetected = detectTextLang(threadSubject);
    if (subjDetected) return subjDetected;
  }

  return fallbackLang;
}

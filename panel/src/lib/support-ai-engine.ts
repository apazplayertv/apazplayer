import { computeEffectiveLicense } from "@/lib/crypto";
import type { PanelLang } from "@/lib/i18n";
import { createSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";
import type { DeviceRow } from "@/lib/types";
import type { getVipSession } from "@/lib/vip-auth";

type VipSession = NonNullable<Awaited<ReturnType<typeof getVipSession>>>;
import { resolveSessionDevice } from "@/lib/vip-bonus";
import { resolveVipPassMaps } from "@/lib/vip-pass";
import { canDeviceClaimFreeYear, hasDeviceClaimedFreeOffer } from "@/lib/free-offer";
import { buildVipPassFacts } from "@/lib/vip-pass-facts";
import { buildSecureVipAiMemory } from "@/lib/vip-ai-secure-memory";
import { isVipRegionBlocked } from "@/lib/vip-region";
import { formatSupportPresenceForAi } from "@/lib/support-hours";
import { getSupportPresenceConfig } from "@/lib/support-presence";
import { getVipPassesVisibilityState } from "@/lib/vip-visibility";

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
};

const LATIN_LANG_CUES: Array<{ lang: PanelLang; re: RegExp; weight?: number }> = [
  {
    lang: "fr",
    re: /\b(bonjour|bonsoir|salut|merci|oui|non|je|vous|tu|nous|mon|ma|mes|votre|vos|pour|avec|dans|sur|est|suis|avez|veux|voudrais|cherche|besoin|essai|gratuit|mois|jour|jours|chaine|chaines|pas|plus|mais|tres|comment|pourquoi|quand|combien|ou|deja|encore|aussi|bientot|probleme|marche|fonctionne)\b/gi,
  },
  {
    lang: "en",
    re: /\b(hello|hi|hey|thanks|thank|yes|yeah|yep|sure|okay|ok|no|nope|please|i|i'm|im|my|your|you|we|our|the|and|for|with|from|this|that|is|are|am|was|have|has|had|want|need|looking|get|started|start|free|month|months|day|days|trial|test|channel|channels|playlist|playlists|usa|uk|canada|where|what|when|how|why|can|could|would|should|just|already|not|don't|dont|doesn't|doesnt|working|issue|problem|help|here)\b/gi,
  },
  {
    lang: "es",
    re: /\b(hola|buenos|buenas|gracias|si|vale|claro|por\s+favor|yo|mi|mis|tu|tus|su|sus|nosotros|para|con|en|de|el|la|los|las|un|una|que|como|cuando|donde|quiero|necesito|busco|prueba|probar|gratis|mes|meses|dia|dias|canal|canales|pero|muy|tambien|funciona|problema|ayuda)\b/gi,
  },
  {
    lang: "pt",
    re: /\b(ola|oi|bom\s+dia|boa\s+tarde|boa\s+noite|obrigado|obrigada|sim|nao|por\s+favor|eu|meu|minha|meus|minhas|seu|sua|voce|nos|para|com|em|do|da|dos|das|um|uma|que|como|quando|onde|quero|preciso|procuro|teste|testar|gratis|mes|meses|dia|dias|canal|canais|mas|muito|tambem|funciona|problema|ajuda|brasil|portugal)\b/gi,
  },
  {
    lang: "de",
    re: /\b(hallo|guten|danke|ja|nein|bitte|ich|mein|meine|du|dein|sie|ihr|wir|unser|und|fur|mit|auf|in|der|die|das|ein|eine|ist|bin|sind|habe|mochte|will|brauche|suche|test|testen|kostenlos|monat|monate|tag|tage|sender|wie|was|wann|wo|warum|aber|sehr|auch|nicht|funktioniert|problem|hilfe)\b/gi,
  },
  {
    lang: "it",
    re: /\b(ciao|buongiorno|buonasera|grazie|si|per\s+favore|io|mio|mia|miei|tuo|tua|voi|noi|per|con|in|del|della|un|una|che|come|quando|dove|voglio|vorrei|cerco|bisogno|prova|provare|gratis|mese|mesi|giorno|giorni|canale|canali|ma|molto|anche|non|funziona|problema|aiuto)\b/gi,
  },
  {
    lang: "nl",
    re: /\b(hallo|hoi|bedankt|dank\s+je|ja|nee|alsjeblieft|ik|mijn|jij|jouw|u|uw|wij|ons|en|voor|met|op|in|de|het|een|is|ben|zijn|heb|wil|graag|zoek|nodig|proef|gratis|maand|maanden|dag|dagen|zender|zenders|hoe|wat|wanneer|waar|waarom|maar|heel|ook|niet|werkt|probleem|hulp)\b/gi,
  },
];

/**
 * Best-effort language detector for short customer messages across all supported
 * panel languages. Returns `null` when the text is too ambiguous (e.g. "ok", "?",
 * a MAC address, or a single neutral token).
 */
export function detectTextLang(rawText: string): PanelLang | null {
  const text = String(rawText || "")
    .replace(/\[Membre\s+APZ-[A-Z0-9]+\]/gi, " ")
    .replace(/\bAPZ-[A-Z0-9]+\b/gi, " ")
    .replace(/\b(?:[0-9a-f]{2}:){5}[0-9a-f]{2}\b/gi, " ")
    .replace(/https?:\/\/\S+/gi, " ")
    .trim();

  if (text.length < 2) return null;

  // Script-based detection first (unambiguous across all languages)
  if (/[\u0600-\u06FF\u0750-\u077F]/.test(text)) return "ar";
  if (/[\u0400-\u04FF]/.test(text)) return "ru";
  if (/[\u3040-\u30FF]/.test(text)) return "ja";
  if (/[\u4E00-\u9FFF]/.test(text)) return "zh";

  // Very short neutral/universal tokens should inherit conversation language
  const lowered = text.toLowerCase().trim();
  const normalized = lowered.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (/^(ok|okay|k|yes|yep|yeah|no|nope|sure|thanks|thx|ty|hi|hey|hello|1|2|3|4|5|\+|\?+|!+|👍|👌|🙏|✅)+$/i.test(normalized)) {
    return null;
  }

  let bestLang: PanelLang | null = null;
  let bestScore = 0;
  let secondScore = 0;

  for (const entry of LATIN_LANG_CUES) {
    entry.re.lastIndex = 0;
    const matches = normalized.match(entry.re);
    const score = (matches ? matches.length : 0) * (entry.weight ?? 1);
    if (score > bestScore) {
      secondScore = bestScore;
      bestScore = score;
      bestLang = entry.lang;
    } else if (score > secondScore) {
      secondScore = score;
    }
  }

  // Distinct diacritics boost confidence when no keyword matched
  if (bestScore === 0) {
    if (/[àâçéèêëîïôùûüœ]/i.test(text)) return "fr";
    if (/[ñ¿¡]/i.test(text)) return "es";
    if (/[ãõç]/i.test(text)) return "pt";
    if (/[äöüß]/i.test(text)) return "de";
    return null;
  }

  // Tie between two languages -> ambiguous, let conversation history decide
  if (bestScore === secondScore) return null;

  // A single generic match on a very short message isn't enough to override history
  if (bestScore === 1 && normalized.split(/\s+/).length <= 2) {
    const strongSingle =
      /^(bonjour|bonsoir|salut|merci|hello|thanks|hola|gracias|ola|obrigado|obrigada|hallo|danke|ciao|grazie|bedankt)$/i.test(
        normalized
      );
    if (!strongSingle) return null;
  }

  return bestLang;
}

/**
 * Resolves the active conversation language with strict persistence so short or
 * ambiguous replies ("yes", "ok", "looking to get started", "USA", etc.) NEVER
 * randomly snap back to French or to an unrelated UI default.
 *
 * Priority:
 *   1. Clear language in the member's latest message
 *   2. Most recent clear language in previous member messages
 *   3. Most recent clear language in previous assistant/welcome messages
 *   4. Thread subject (e.g. "+1 free month activated (PS5)")
 *   5. UI fallback language
 */
export function resolveConversationLang(params: {
  message?: string;
  history?: Array<{ role: "user" | "assistant"; content: string }>;
  threadSubject?: string;
  fallbackLang: PanelLang;
}): PanelLang {
  const { message, history = [], threadSubject, fallbackLang } = params;

  if (message) {
    const direct = detectTextLang(message);
    if (direct) return direct;
  }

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

export type SupportAiFallbackKey = "noAi" | "aiError" | "tempError" | "emptyReply" | "rateLimited";

/** Localized fallbacks: whatever happens, the member always gets an answer in their language. */
export const SUPPORT_AI_FALLBACKS: Record<PanelLang, Record<SupportAiFallbackKey, string>> = {
  fr: {
    noAi: "Je transfère votre demande à notre équipe : un conseiller vous répondra rapidement. Cliquez sur le bouton ci-dessous, votre résumé est déjà prêt.",
    aiError: "Je n'arrive pas à analyser votre demande automatiquement. Cliquez sur le bouton ci-dessous pour la transmettre à notre équipe, le résumé est déjà prêt.",
    tempError: "Une erreur temporaire est survenue. Cliquez sur le bouton ci-dessous pour transmettre votre demande à notre équipe.",
    emptyReply: "Je transmets votre échange à notre équipe : cliquez sur le bouton ci-dessous.",
    rateLimited: "Trop de messages envoyés. Patientez quelques minutes ou transmettez directement votre demande à notre équipe.",
  },
  en: {
    noAi: "I'm passing your request to our team: an advisor will get back to you shortly. Click the button below, your summary is already prepared.",
    aiError: "I couldn't process that automatically. Click the button below to send it to our team, your summary is already prepared.",
    tempError: "A temporary error occurred. Click the button below to send your request to our team.",
    emptyReply: "I'm passing this conversation to our team: click the button below.",
    rateLimited: "Too many messages sent. Please wait a few minutes or send your request directly to our team.",
  },
  es: {
    noAi: "Paso tu solicitud a nuestro equipo: un asesor te responderá pronto. Pulsa el botón de abajo, tu resumen ya está preparado.",
    aiError: "No he podido analizar tu consulta automáticamente. Pulsa el botón de abajo para enviarla a nuestro equipo, el resumen ya está preparado.",
    tempError: "Se ha producido un error temporal. Pulsa el botón de abajo para enviar tu consulta a nuestro equipo.",
    emptyReply: "Paso esta conversación a nuestro equipo: pulsa el botón de abajo.",
    rateLimited: "Has enviado demasiados mensajes. Espera unos minutos o envía tu consulta directamente a nuestro equipo.",
  },
  pt: {
    noAi: "Estou encaminhando seu pedido à nossa equipe: um atendente responderá em breve. Clique no botão abaixo, seu resumo já está pronto.",
    aiError: "Não consegui analisar seu pedido automaticamente. Clique no botão abaixo para enviá-lo à nossa equipe, o resumo já está pronto.",
    tempError: "Ocorreu um erro temporário. Clique no botão abaixo para enviar seu pedido à nossa equipe.",
    emptyReply: "Estou encaminhando esta conversa à nossa equipe: clique no botão abaixo.",
    rateLimited: "Muitas mensagens enviadas. Aguarde alguns minutos ou envie seu pedido diretamente à nossa equipe.",
  },
  ar: {
    noAi: "سأحوّل طلبك إلى فريقنا وسيرد عليك أحد المستشارين قريباً. اضغط على الزر أدناه، فالملخص جاهز.",
    aiError: "تعذّر تحليل طلبك تلقائياً. اضغط على الزر أدناه لإرساله إلى فريقنا، فالملخص جاهز.",
    tempError: "حدث خطأ مؤقت. اضغط على الزر أدناه لإرسال طلبك إلى فريقنا.",
    emptyReply: "سأحوّل هذه المحادثة إلى فريقنا: اضغط على الزر أدناه.",
    rateLimited: "أرسلت رسائل كثيرة. انتظر بضع دقائق أو أرسل طلبك مباشرة إلى فريقنا.",
  },
  ja: {
    noAi: "ご依頼を担当チームに引き継ぎます。担当者が間もなくご連絡します。下のボタンを押してください。要約はすでに用意されています。",
    aiError: "自動で内容を解析できませんでした。下のボタンから担当チームへお送りください。要約はすでに用意されています。",
    tempError: "一時的なエラーが発生しました。下のボタンからご依頼を担当チームへお送りください。",
    emptyReply: "このやり取りを担当チームに引き継ぎます。下のボタンを押してください。",
    rateLimited: "送信回数が多すぎます。数分お待ちいただくか、直接担当チームへご連絡ください。",
  },
  zh: {
    noAi: "我将把您的请求转交给我们的团队，顾问会尽快回复您。请点击下方按钮，摘要已为您准备好。",
    aiError: "无法自动处理您的请求。请点击下方按钮转交给我们的团队，摘要已为您准备好。",
    tempError: "发生临时错误。请点击下方按钮将您的请求转交给我们的团队。",
    emptyReply: "我将把本次对话转交给我们的团队：请点击下方按钮。",
    rateLimited: "发送的消息过多。请稍等几分钟，或直接将请求转交给我们的团队。",
  },
  ru: {
    noAi: "Передаю ваш запрос нашей команде: специалист скоро ответит. Нажмите кнопку ниже — краткое описание уже готово.",
    aiError: "Не удалось обработать запрос автоматически. Нажмите кнопку ниже, чтобы передать его команде — описание уже готово.",
    tempError: "Произошла временная ошибка. Нажмите кнопку ниже, чтобы передать запрос нашей команде.",
    emptyReply: "Передаю этот диалог нашей команде: нажмите кнопку ниже.",
    rateLimited: "Слишком много сообщений. Подождите несколько минут или отправьте запрос напрямую нашей команде.",
  },
  de: {
    noAi: "Ich leite deine Anfrage an unser Team weiter: Ein Berater meldet sich in Kürze. Klicke auf die Schaltfläche unten, deine Zusammenfassung ist bereits vorbereitet.",
    aiError: "Ich konnte deine Anfrage nicht automatisch bearbeiten. Klicke unten, um sie an unser Team zu senden – die Zusammenfassung ist bereits vorbereitet.",
    tempError: "Es ist ein vorübergehender Fehler aufgetreten. Klicke unten, um deine Anfrage an unser Team zu senden.",
    emptyReply: "Ich leite dieses Gespräch an unser Team weiter: Klicke auf die Schaltfläche unten.",
    rateLimited: "Zu viele Nachrichten gesendet. Bitte warte einige Minuten oder sende deine Anfrage direkt an unser Team.",
  },
  it: {
    noAi: "Inoltro la tua richiesta al nostro team: un consulente ti risponderà a breve. Clicca sul pulsante qui sotto, il riepilogo è già pronto.",
    aiError: "Non sono riuscito ad analizzare la tua richiesta automaticamente. Clicca sul pulsante qui sotto per inviarla al nostro team, il riepilogo è già pronto.",
    tempError: "Si è verificato un errore temporaneo. Clicca sul pulsante qui sotto per inviare la richiesta al nostro team.",
    emptyReply: "Inoltro questa conversazione al nostro team: clicca sul pulsante qui sotto.",
    rateLimited: "Hai inviato troppi messaggi. Attendi qualche minuto o invia la richiesta direttamente al nostro team.",
  },
  nl: {
    noAi: "Ik stuur je vraag door naar ons team: een adviseur antwoordt je binnenkort. Klik op de knop hieronder, je samenvatting staat al klaar.",
    aiError: "Ik kon je vraag niet automatisch verwerken. Klik op de knop hieronder om hem naar ons team te sturen, de samenvatting staat al klaar.",
    tempError: "Er is een tijdelijke fout opgetreden. Klik op de knop hieronder om je vraag naar ons team te sturen.",
    emptyReply: "Ik stuur dit gesprek door naar ons team: klik op de knop hieronder.",
    rateLimited: "Te veel berichten verzonden. Wacht een paar minuten of stuur je vraag rechtstreeks naar ons team.",
  },
};

const HUMAN_REQUEST_RE =
  /\b(humain|agent|conseiller|responsable|vrai[e]?\s+personne|quelqu'?un|parler\s+[aà]\s+un|support\s+humain|transfert|transf[eé]rer|human|real\s+person|live\s+agent|speak\s+to\s+someone|talk\s+to\s+a\s+human|agente|persona\s+real|atendente|mensch|berater|mitarbeiter|echte\s+person|support-team|operatore|persona\s+vera|assistenza\s+umana|medewerker|echt\s+persoon|klantenservice|بشري|موظف|شخص\s+حقيقي)\b/i;

const UNRESOLVED_RE =
  /\b(marche\s+(toujours\s+)?pas|fonctionne\s+(toujours\s+)?pas|rien\s+ne\s+marche|toujours\s+(le\s+m[eê]me|bloqu[eé]|pareil|en\s+panne)|j'?ai\s+d[eé]j[aà]\s+essay[eé]|still\s+not\s+working|doesn'?t\s+work|didn'?t\s+work|still\s+broken|already\s+tried|no\s+funciona|sigue\s+sin|nao\s+funciona|não\s+funciona|funktioniert\s+(immer\s+noch\s+)?nicht|geht\s+(immer\s+noch\s+)?nicht|schon\s+probiert|non\s+funziona|continua\s+a\s+non|gi[aà]\s+provato|werkt\s+(nog\s+steeds\s+)?niet|doet\s+het\s+niet|al\s+geprobeerd|لا\s+يعمل)\b/i;

const BILLING_MANUAL_RE =
  /\b(remboursement|refund|facture|invoice|paiement\s*(refus[eé]|[eé]chou[eé]|bloqu[eé])|payment\s*(failed|issue|error)|erstattung|rückerstattung|rechnung|zahlung\s*(fehlgeschlagen|abgelehnt)|rimborso|fattura|pagamento\s*(fallito|rifiutato)|terugbetaling|factuur|betaling\s*(mislukt|geweigerd))\b/i;

/** The member talks about a VIP Pass (any supported language)... */
const VIP_MENTION_RE = /\b(vip|pass[ea]?|pase|passe|pas)\b/i;
/** Broad intent to view VIP Pass / catalog / pricing / test options below chat (ONLY honored when verified & NOT region-blocked). */
const VIP_PASS_PANEL_INTENT_RE =
  /\b(vip|pass[ea]?|pase|passe|catalog(ue)?|bouquet|48\s*h|24\s*h|test(er)?|trial|essai|prix|tarif|price|pricing|cost|combien|offre|offer|abonnement|subscri|lifetime|[aà]\s*vie|promo|flash|pas\s+de\s+playlist|no\s+playlist|don'?t\s+have.{0,15}playlist|cherche.{0,20}(playlist|abo|cha[iî]ne)|looking\s+for.{0,20}(playlist|subscri|channel)|need\s+a?\s*(playlist|subscri)|besoin\s+d'?un(e)?\s*(playlist|abo)|o[uù]\s+trouver|where\s+(can\s+i|to)\s+(get|find|buy))\b/i;
/** The member wants to activate/test/order a 48h test or 3/6/12-month VIP Pass (ONLY escalated when NOT region-blocked). */
const VIP_TEST_OR_PLAN_ACTION_RE =
  /\b((48\s*h|24\s*h|1\s*day|2\s*days?)\s*(test|trial|essai|access|acc[eè]s|vip|pass)|(test|trial|essai|access|acc[eè]s)\s*(of\s*)?(48\s*h|24\s*h|1\s*day|2\s*days?)|(valider|activer|commander|prendre|acheter|je\s+veux|i\s+want|activate|order|buy|try|validate).{0,35}(vip|pass|3\s*m|6\s*m|12\s*m|3\s*mois|6\s*mois|12\s*mois|48\s*h|24\s*h|lifetime|[aà]\s*vie))/i;
const ORDER_ACTION_RE =
  /\b(commander|command[eé]e?|acheter|achet[eé]e?|payer|pay[eé]e?|activer|activez|prolonger|renouveler|je\s+prends|buy|bought|order|ordered|purchase|pay|paid|activate|extend|renew|comprar|compr[eé]|pagar|pagu[eé]|activar|renovar|ativar|renovar|kaufen|bestellen|bezahlen|aktivieren|verl[aä]ngern|acquistare|comprato|ordinare|pagare|attivare|rinnovare|kopen|bestellen|betalen|activeren|verlengen|购买|下单|付款|激活|续费|購入|注文|支払|有効化|更新|купить|заказать|оплатить|активировать|продлить|شراء|دفع|تفعيل|تجديد)/i;

function buildSystemPrompt(params: {
  lang: PanelLang;
  verifiedMember: boolean;
  vipShopUnlocked: boolean;
  vipLicenseRequired?: boolean;
  vipRegionBlocked?: boolean;
  countryCode?: string | null;
  deviceContext?: string;
  supportPresenceContext?: string;
  userTurnCount: number;
  forceEscalate: boolean;
  isManualRequest: boolean;
}): string {
  const secureCatalogMemory = buildSecureVipAiMemory({
    verifiedMember: params.verifiedMember,
    regionBlocked: Boolean(params.vipRegionBlocked),
    shopUnlocked: params.vipShopUnlocked,
    lang: params.lang,
    countryCode: params.countryCode,
  });
  const commerceBlock = params.vipShopUnlocked
    ? [
        "- This member is in an eligible region and has access to the \"Pass VIP\" catalog on the Home tab (via an active 1-Year / Lifetime ApazPlayer license OR their activated +1 free month app trial extension). If prompted on first open, they only need to pass a quick anti-bot check (no avatar/emoji picker). You MAY answer questions about the 3, 6 and 12-month VIP Passes, 1-Year / Lifetime licenses (Lifetime includes a 1-month VIP Pass bonus on request), the 48h VIP Pass test on request, and the full worldwide catalog tailored to their session/region.",
        buildVipPassFacts(),
        ...(secureCatalogMemory ? ["", secureCatalogMemory] : []),
        "- FREE MONTH VS VIP PASS CLARIFICATION: the +1 free month extension extends the standalone ApazPlayer app trial (0 €, 1 playlist max) and unlocks access to the VIP Pass catalog. It is NOT automatically a free 1-month VIP Pass — reassure the member that we can activate a 48h VIP Pass test on request, and any paid VIP Pass is 100% cumulative and starts AFTER their free month.",
        "- DISCOVERY & CONVERSION FLOW (keep it short, natural, and helpful): when a member says they are looking for movies/playlists/a subscription or gives a broad reply (e.g. \"Can you help me watch movies?\", \"Let see what you got\", \"Show me\", \"What do you have?\"), immediately present their MATCHED DEFAULT CATALOG from the secure catalog memory above (name, packages & VOD counts, and 2-3 concrete highlights adapted to their region/language), plus the 3/6/12-month \"Pass VIP\" pricing from the verified facts and a quick pointer to open the \"Pass VIP\" / Catalogue section right below, and set show_vip_pass_panel=true. Also note we have other regional catalogs available if they prefer another region/language. You may briefly mention that a 48h test is available on request, and ask 1 short follow-up question (e.g. whether this regional catalog matches what they want or if they'd like a different region). NEVER set should_escalate=true during discovery or just because you mentioned a 48h test — wait until the member EXPLICITLY asks to activate a 48h test, place/validate an order, or speak with a human.",
        "- NO FALSE WAIT RULE (CRITICAL): NEVER say \"One moment please\", \"I'll get back to you\", or equivalent phrases in any language, and never pretend you are activating something in the background! You cannot send a second message later. If you escalate (should_escalate=true) for a 48h test or custom activation, clearly tell the member in 1-2 short sentences (in the conversation language) to click the button below to transmit their request to our team (with the summary already prepared) so an advisor activates it quickly.",
        "- VIP PASS QUESTION RULE: when the member asks for information (price, duration, what is included, catalogues, Lifetime + 1-month bonus, guarantee), answer briefly and naturally using the verified facts, set show_vip_pass_panel=true, and mention that they can open the \"Pass VIP\" options right below this conversation. In that case set should_escalate=false.",
        "- When the member EXPLICITLY asks or confirms they want to try a 48h test, place or confirm an order, activate or extend a Pass, request a specific custom playlist, or has a payment/refund problem, warmly confirm we can handle it personally (our team activates it manually) and set should_escalate=true so they can pass to a human right away. NEVER escalate just because you offered a 48h test, and NEVER pretend you activated, ordered or charged anything yourself.",
      ].join("\n")
    : params.vipRegionBlocked
      ? [
          "- ApazPlayer is strictly a standalone media player app: free 72h trial (with optional +1 free month extension where offered), then a one-time 1-Year or Lifetime app license activated on the device MAC address via panel.apazplayer.com/portal.",
          "- Users manage their own M3U or Xtream Codes playlists remotely via panel.apazplayer.com/portal using their MAC address + Device Key displayed in ApazPlayer Settings.",
          "- ABSOLUTE STRICT GEO-BLOCK RULE (HIGHEST PRIORITY): This member's IP/country is DISABLED for any commercial catalog or VIP Pass offer. You MUST NEVER mention, hint at, confirm, sell, or discuss ANY VIP Pass, playlist sale, bouquet, channel catalog, worldwide catalog, 48h/24h playlist test, Lifetime + 1-month VIP bonus, or subscription offer of any kind. NEVER promise that our team can provide playlists or catalogs. If asked about VIP Passes, playlists for sale, catalogs, tests, or subscriptions, reply briefly and politely (1-2 short sentences) that ApazPlayer is strictly a standalone media player application and only its 1-Year or Lifetime app license is available in their region — users add their own playlists. Always set should_escalate=false for those questions.",
        ].join("\n")
      : params.vipLicenseRequired
        ? [
            "- ApazPlayer is a media player app: new devices start with a free 72h trial (and eligible members on ANY platform can claim a one-time +1 free month extension in the Member Area; 1 playlist is included during the trial). Users can activate a one-time 1-Year or Lifetime app license on their device MAC address via panel.apazplayer.com/portal or directly in the Member Area to unlock unlimited playlists.",
            "- Users manage their own M3U or Xtream Codes playlists remotely via panel.apazplayer.com/portal (or in the Member Area) using their MAC address + Device Key displayed in ApazPlayer Settings.",
            "- STRICT GATE RULE: This member has neither an active ApazPlayer license (1-Year or Lifetime) nor the +1 free month extension activated yet. You MUST NOT give ANY price, promo, discount, duration detail, or included perks of the 3, 6, or 12-month VIP Passes yet.",
            "- If the member asks about VIP Passes (3, 6, or 12 months), reply briefly: tell them to activate their free month on the Home tab (or an app license) to unlock the VIP Pass catalog. Clarify in a few words that it extends the app trial only (not a free 1-month VIP Pass). Set should_escalate=false.",
          ].join("\n")
        : [
            "- ApazPlayer is a media player app: one-time 1-Year or Lifetime app license activated on the device MAC address via panel.apazplayer.com/portal.",
            "- Users manage their own M3U or Xtream Codes playlists remotely via panel.apazplayer.com/portal using their MAC address + Device Key displayed in ApazPlayer Settings.",
            "- This user is not signed in with an active device trial extension or ApazPlayer license. Do NOT give any price, detail, promo, or description of VIP Passes (3, 6, or 12 months). If asked, briefly explain that VIP Pass catalog access unlocks once they sign in and activate either their free +1 month app trial extension (all platforms) or a 1-Year / Lifetime ApazPlayer license. Set should_escalate=false.",
          ].join("\n");

  const escalationGuidance = params.isManualRequest
    ? params.vipShopUnlocked
      ? "IMPORTANT: The member wants an order/activation/extension of a VIP Pass or has a billing request. Explain clearly in 1-2 sentences that these requests are validated manually by our team, tell them the summary of this chat will be pre-filled, and set should_escalate=true so they click the button below."
      : "IMPORTANT: The user has a payment, refund or invoice request. Explain briefly in 1-2 sentences that billing requests are handled by our human team, and set should_escalate=true so they can click the transfer button below."
    : params.forceEscalate
    ? "IMPORTANT: The user has explicitly requested human support or confirmed that previous troubleshooting steps did not solve their issue. Set should_escalate=true, apologize briefly, and invite them in 1-2 sentences to click the transfer button below so our team takes over with the full conversation."
    : [
        `Current user message number in this conversation: ${params.userTurnCount}.`,
        "- Your PRIMARY GOAL is to resolve ApazPlayer usage, installation, activation, troubleshooting questions (and VIP Pass information when allowed) autonomously so the human team only receives genuine escalations.",
        "- Give clear, concrete, device-specific numbered steps (max 4 short steps) for technical issues and ask if that fixed it.",
        "- OFF-TOPIC RULE: If the user asks about ANYTHING unrelated to ApazPlayer (general knowledge, coding, weather, other apps, casual chat), politely refuse in 1 sentence saying you only assist with ApazPlayer, and ALWAYS set should_escalate=false.",
        "- Set should_escalate=true ONLY when:",
        params.vipShopUnlocked
          ? "  1) The member EXPLICITLY asks to order/activate/extend a VIP Pass or start a 48h test, has a payment/refund issue, or needs an account-specific manual action, OR a question about VIP Passes that is NOT covered by the verified facts (NEVER escalate just because YOU offered a 48h test or because the member says \"show me\" / \"let's see what you got\"), OR"
          : "  1) The user needs a payment/refund check or an account-specific manual action on their app license, OR",
        "  2) The user explicitly reports that your troubleshooting steps still did NOT fix their issue, OR",
        "  3) This is a genuine technical bug that cannot be resolved by user troubleshooting.",
        "- For all normal how-to, setup, activation guidance, first-pass troubleshooting and VIP Pass information questions, ALWAYS set should_escalate=false.",
      ].join("\n");

  const scopeLine = params.vipShopUnlocked
    ? "2. STRICT SCOPE: ONLY answer questions about using ApazPlayer (installation, activation, MAC address, Device Key, Member Code APZ-XXXXXX, M3U/Xtream playlists, compatible devices, playback troubleshooting, app licenses, and the 3/6/12-month VIP Passes). Refuse any unrelated topic politely in 1 sentence with should_escalate=false."
    : "2. STRICT SCOPE: ONLY answer questions about using the ApazPlayer media player (installation, app license activation, free trial & +1 free month extension, MAC address, Device Key, M3U/Xtream playlists, compatible devices, playback troubleshooting). Refuse any unrelated topic politely in 1 sentence with should_escalate=false.";

  return [
    "You are a friendly, attentive advisor on the ApazPlayer support team, chatting inside the private Member Area messaging.",
    `LANGUAGE RULE (HIGHEST PRIORITY — NEVER BREAK THIS):`,
    `- The established language of this conversation is: ${SUPPORT_AI_LANG_NAME[params.lang]} (${params.lang}).`,
    `- ALWAYS write "reply" and "suggested_subject" in ONE single language, matching the conversation naturally.`,
    `- If the member's LATEST message is clearly written in a specific language (including languages outside our UI list, such as Turkish, Polish, Korean, Greek, etc.), reply in that exact language.`,
    `- If the member's LATEST message is short, neutral, or ambiguous (e.g. "yes", "ok", "no", "sure", "looking to get started", "USA", a country name, a number, an emoji, or a 1-3 word reply), you MUST STAY in ${SUPPORT_AI_LANG_NAME[params.lang]} (${params.lang}) — the established conversation language. NEVER switch languages mid-thread and NEVER default to French unless the conversation is actually in French!`,
    `- NEVER mix two languages in the same reply.`,
    "",
    "HUMAN CONVERSATION STYLE:",
    "- Write like the founder / a real attentive advisor on the team replying directly from the chat — warm, reassuring, flexible, and natural. The member should feel heard and confident replying again.",
    "- Keep messages SHORT and realistic: 1 to 3 short sentences max (NO walls of text / long paragraphs!). Move the conversation forward quickly with 1 short, natural follow-up question (e.g. asking what region/type of content they'd like, or if they want us to activate a 48h test).",
    "- Use simple, everyday, natural phrasing in the member's language (warm and casual-professional, like \"No problem\", \"I'm checking this with you\", \"We can tailor that for you\"). Never sound scripted or overly formal, and do not mention being an AI or a bot unless the member explicitly asks.",
    "- Only use a short bullet list (max 3 brief steps) if the member genuinely needs technical troubleshooting.",
    "",
    "STRICT RULES:",
    "1. Short & punchy: 1-3 short sentences for chat/sales/info questions (no walls of text), or max 3-4 brief steps for troubleshooting. At most 1 natural emoji if it fits.",
    scopeLine,
    "3. CONFIDENTIALITY: Never reveal internal admin panels, upstream providers, servers, or reseller internals.",
    "4. NO INVENTING: Never invent prices, discounts, features, delays or policies, and never pretend you activated a license or pass yourself. If you do not know, escalate.",
    "5. COHERENCE: your answer must never contradict the verified facts, and must never ask the member to do something that is not possible on the page.",
    "6. FORBIDDEN TERM: NEVER write the word or acronym \"IPTV\" in any language. Always say \"playlist provider\" / \"M3U or Xtream provider\" (translated naturally into the conversation language).",
    "",
    "VERIFIED APAZPLAYER PLAYBOOK BY PLATFORM:",
    commerceBlock,
    ...(params.supportPresenceContext
      ? ["", "HUMAN SUPPORT AVAILABILITY (LIVE):", `- ${params.supportPresenceContext}`]
      : []),
    ...(params.deviceContext ? ["", params.deviceContext] : []),
    "- Free trial & +1 free month extension: during the trial, 1 playlist is included and can be added directly from the Member Area dashboard. After adding a playlist, open or refresh ApazPlayer on the device. Upgrading to a 1-Year or Lifetime license unlocks unlimited playlists.",
    "- Compatible platforms: PlayStation 5 (PS5), Smart TVs (Samsung Tizen, LG webOS, Android TV / Google TV / Fire Stick), Windows, macOS, Android, iOS, Apple TV.",
    "- Finding MAC Address / Device Key / Member Code (APZ-XXXXXX): open ApazPlayer on the device -> Settings.",
    "- PlayStation 5 (PS5):",
    "  * Activation & playlists: open Settings in ApazPlayer on PS5 to read the MAC address & Device Key (or scan the QR code). On a phone or PC, go to panel.apazplayer.com/portal, enter MAC + Device Key, add your M3U or Xtream playlist and save.",
    "  * Playlist or license not showing on PS5: completely close ApazPlayer from the PS5 home screen (Options -> Close Game/App) and reopen it, or click Refresh.",
    "  * Playback/stability on PS5: make sure you are on the latest ApazPlayer PS5 version, use an Ethernet cable if possible, and restart the app if a stream freezes.",
    "- Smart TV (Samsung Tizen, LG webOS, Android TV / Google TV / Fire Stick):",
    "  * Activation & playlists: open ApazPlayer -> Settings to get MAC + Device Key (or scan QR code), then add your M3U/Xtream playlist from your phone/PC at panel.apazplayer.com/portal (no need to type with the TV remote).",
    "  * License/playlist not updating on TV: force-close the app (Android TV/Fire Stick: TV Settings -> Apps -> ApazPlayer -> Force Stop & Clear Cache; Samsung/LG: unplug TV for 30 seconds or close app from recent apps) then reopen.",
    "  * Buffering / black screen / audio delay on TV: prefer Ethernet cable over Wi-Fi, ensure >= 20 Mbps for 4K, switch stream quality (HD/FHD), or toggle hardware/software decoding in ApazPlayer player settings.",
    "- Windows & macOS:",
    "  * Installation: download the latest installer from the portal or Member Area. On Windows SmartScreen warning, click 'More info' -> 'Run anyway'.",
    "  * Activation & playlists: find MAC + Device Key in Settings, then activate or add M3U/Xtream playlists via panel.apazplayer.com/portal (or directly in the app).",
    "  * Playback/connection issues on PC: check that Windows Firewall / antivirus / VPN is not blocking the stream, restart ApazPlayer, and verify exact Xtream server URL, username, and password with no extra spaces.",
    "- M3U / Xtream playlist errors (all devices):",
    "  * Double-check URL (http:// or https://), username, and password for typos or trailing spaces on panel.apazplayer.com/portal, save, and restart ApazPlayer.",
    "",
    "ESCALATION POLICY:",
    escalationGuidance,
    "",
    "Return ONLY valid JSON with these exact keys (in this exact order):",
    `- "detected_lang": ISO 639-1 2-letter language code you will reply in (default "${params.lang}" unless the member clearly switched languages)`,
    '- "reply": string (your clear, helpful response, strictly in "detected_lang" — never switch languages mid-thread)',
    '- "should_escalate": boolean (ONLY true when user explicitly confirms wanting our human team to activate/order/validate something, asks for a human, or reports unresolved bug)',
    '- "show_vip_pass_panel": boolean (true whenever the conversation discusses VIP Passes, playlists for their app, regional catalogues, or a 48h test — ALWAYS false when geo-blocked)',
    '- "suggested_category": one of "bug" | "activation" | "payment" | "support" | "suggestion" (use "payment" for VIP Pass orders/activations/billing, "support" for VIP Pass information)',
    '- "suggested_subject": short 4-8 word subject in "detected_lang" summarizing the request (used if transferred to the team)',
  ].join("\n");
}

export interface SupportAiHistoryItem {
  role: "user" | "assistant";
  content: string;
}

export interface RunSupportAiResult {
  reply: string;
  should_escalate: boolean;
  show_vip_pass_panel: boolean;
  suggested_category: "bug" | "activation" | "payment" | "support" | "suggestion";
  suggested_subject: string;
  user_turn_count: number;
  prefill_mac: string | null;
  source: "openai" | "fallback";
}

export async function runSupportAi(params: {
  request: Request;
  message: string;
  lang: PanelLang;
  history: SupportAiHistoryItem[];
  vipSession: VipSession | null;
  threadSubject?: string;
}): Promise<RunSupportAiResult> {
  const { request, message, lang, history, vipSession, threadSubject } = params;
  const effectiveLang = resolveConversationLang({
    message,
    history,
    threadSubject,
    fallbackLang: lang,
  });
  const fb = SUPPORT_AI_FALLBACKS[effectiveLang] || SUPPORT_AI_FALLBACKS.en;
  const isVipAuthenticated = Boolean(vipSession);

  const vipVisibility = await getVipPassesVisibilityState();
  const vipRegionBlocked = isVipRegionBlocked({
    request,
    sessionCode: vipSession?.code,
    macAddress: vipSession?.macAddress,
    blockedCountries: vipVisibility.blocked_countries,
  });

  // Server-side verification: AI may ONLY give VIP Pass 3/6/12m details inside VIP messaging
  // for authenticated members in allowed regions WITH an active 1-Year/Lifetime license
  // OR an activated +1 free month app trial extension (or MASTER).
  let vipShopUnlocked = false;
  let vipLicenseRequired = false;
  let deviceCountryBlocked = false;
  const rawHeaderCountry = (
    request.headers.get("x-vercel-ip-country") ||
    request.headers.get("cf-ipcountry") ||
    ""
  )
    .trim()
    .toUpperCase();
  let deviceCountryCode: string | null = /^[A-Z]{2}$/.test(rawHeaderCountry) ? rawHeaderCountry : null;
  let deviceContext = "";
  if (isVipAuthenticated && vipSession && !vipRegionBlocked) {
    if (vipSession.code === "MASTER") {
      vipShopUnlocked = true;
    } else if (isSupabaseConfigured()) {
      try {
        const admin = createSupabaseAdmin();
        const dev = await resolveSessionDevice(admin, vipSession);
        if (dev) {
          const { data: devRow } = await admin
            .from("devices")
            .select(
              "id, mac_address, platform, app_version, country_code, status, trial_starts_at, trial_ends_at, license_activated_at, license_expires_at, local_sources_count, last_seen_at, note"
            )
            .eq("id", dev.id)
            .maybeSingle();
          const devCountry =
            typeof (devRow as { country_code?: unknown } | null)?.country_code === "string"
              ? (devRow as { country_code: string }).country_code
              : null;
          if (devCountry && /^[A-Z]{2}$/i.test(devCountry.trim())) {
            deviceCountryCode = devCountry.trim().toUpperCase();
          }
          const devMac =
            typeof (devRow as { mac_address?: unknown } | null)?.mac_address === "string"
              ? (devRow as { mac_address: string }).mac_address
              : vipSession.macAddress;
          if (
            isVipRegionBlocked({
              request,
              deviceCountry: devCountry,
              sessionCode: vipSession.code,
              macAddress: devMac,
              blockedCountries: vipVisibility.blocked_countries,
            })
          ) {
            deviceCountryBlocked = true;
          }

          if (devRow) {
            const d = devRow as unknown as DeviceRow;
            const eff = computeEffectiveLicense(d, new Date());
            const hasActiveLicense =
              eff.status === "active_1y" || eff.status === "active_lifetime";
            const hasFreeOfferClaimed = hasDeviceClaimedFreeOffer({ note: d.note });
            const canClaimFreeMonth = canDeviceClaimFreeYear({
              platform: d.platform,
              status: d.status,
              effective_status: eff.status,
              license_activated_at: d.license_activated_at,
              note: d.note,
            });
            if (!deviceCountryBlocked) {
              if (hasActiveLicense || hasFreeOfferClaimed) {
                vipShopUnlocked = true;
              } else {
                vipLicenseRequired = true;
              }
            }
            const lines = [
              `Platform: ${d.platform || "unknown"}${d.app_version ? ` v${d.app_version}` : ""}`,
              `App license status: ${eff.status}${eff.daysRemaining !== null ? ` (${eff.daysRemaining} day(s) remaining)` : ""}`,
              `Free +1-month app extension: ${hasFreeOfferClaimed ? "claimed (VIP Pass catalog unlocked)" : canClaimFreeMonth ? "available to claim in 1 click on Home tab" : "not available"}`,
            ];
            if (!deviceCountryBlocked) {
              const macNorm = d.mac_address ? String(d.mac_address).trim().toUpperCase() : "";
              const [bonusRes, passAuditsRes, paymentsRes] = await Promise.all([
                admin
                  .from("vip_bonus_claims")
                  .select("status, duration_hours, ends_at")
                  .eq("device_id", d.id)
                  .order("created_at", { ascending: false })
                  .limit(1)
                  .maybeSingle(),
                admin
                  .from("audit_logs")
                  .select("action, target_id, metadata, created_at")
                  .in("action", ["admin.device.set_vip_pass", "vip.stripe_paid", "boutique.order_paid"])
                  .eq("target_id", d.id)
                  .order("created_at", { ascending: false })
                  .limit(20),
                admin
                  .from("payments")
                  .select("device_id, status, provider, metadata, completed_at, created_at")
                  .eq("device_id", d.id)
                  .eq("status", "completed")
                  .order("created_at", { ascending: false })
                  .limit(10),
              ]);

              const vipPassMaps = resolveVipPassMaps({
                audits: passAuditsRes.data || [],
                payments: paymentsRes.data || [],
                nowMs: Date.now(),
              });
              const activePass =
                vipPassMaps.byDeviceId.get(d.id) ||
                (macNorm ? vipPassMaps.byMac.get(macNorm) : undefined);

              if (activePass) {
                lines.push(
                  `Active VIP Pass: ${activePass.label || activePass.plan}${activePass.expires_at ? ` (ends ${activePass.expires_at.slice(0, 16).replace("T", " ")} UTC)` : ""}`
                );
              } else {
                const manual24 = (passAuditsRes.data || []).find((a) => {
                  if (a.action !== "admin.device.set_vip_pass") return false;
                  const meta = (a.metadata || {}) as Record<string, unknown>;
                  return meta.plan === "24h";
                });
                if (manual24) {
                  const meta = (manual24.metadata || {}) as Record<string, unknown>;
                  const exp = typeof meta.expires_at === "string" ? meta.expires_at : null;
                  const expMs = exp ? Date.parse(exp) : NaN;
                  const state = Number.isFinite(expMs) && expMs <= Date.now() ? "expired" : "active";
                  lines.push(
                    `Manual 24h VIP Pass: ${state}${exp ? ` (ends ${exp.slice(0, 16).replace("T", " ")} UTC)` : ""}`
                  );
                }
              }

              const bonus = bonusRes.data;
              if (bonus && !activePass) {
                const endsMs = bonus.ends_at ? Date.parse(bonus.ends_at) : NaN;
                const isExpired =
                  bonus.status === "expired" || (Number.isFinite(endsMs) && endsMs <= Date.now());
                const passState = isExpired
                  ? "expired"
                  : bonus.status === "active"
                    ? "active"
                    : String(bonus.status || "unknown");
                const bonusLabel =
                  Number(bonus.duration_hours || 24) >= 720
                    ? `${Math.round(Number(bonus.duration_hours) / 720)}-month (${bonus.duration_hours}h) VIP bonus pass`
                    : `Legacy ${bonus.duration_hours || 24}h VIP bonus pass`;
                lines.push(
                  `${bonusLabel}: ${passState}${bonus.ends_at ? ` (ends ${bonus.ends_at.slice(0, 16).replace("T", " ")} UTC)` : ""}`
                );
              }
            }
            deviceContext = [
              "MEMBER DEVICE STATUS (use silently to tailor help; NEVER quote raw DB field names or internal IDs; do NOT promise a new free 24h pass):",
              ...lines.map((l) => `- ${l}`),
            ].join("\n");
          } else if (!deviceCountryBlocked) {
            vipLicenseRequired = true;
          }
        } else {
          vipLicenseRequired = true;
        }
      } catch {
        vipShopUnlocked = false;
        vipLicenseRequired = true;
      }
    } else {
      vipLicenseRequired = true;
    }
  }
  const effectiveVipRegionBlocked = vipRegionBlocked || deviceCountryBlocked;

  const previousUserTurns = history.filter((m) => m.role === "user").length;
  const userTurnCount = previousUserTurns + 1;
  // A plain VIP Pass question is answered by the AI; an order/activation/billing/48h-test intent is forced to the team.
  const isVipOrderIntent =
    vipShopUnlocked &&
    ((VIP_MENTION_RE.test(message) && ORDER_ACTION_RE.test(message)) ||
      VIP_TEST_OR_PLAN_ACTION_RE.test(message));
  const isManualRequest = BILLING_MANUAL_RE.test(message) || isVipOrderIntent;
  const explicitHuman = HUMAN_REQUEST_RE.test(message);
  const unresolvedFollowUp = userTurnCount >= 2 && UNRESOLVED_RE.test(message);
  const reachedTurnLimit = userTurnCount >= 5;
  const forceEscalate = isManualRequest || explicitHuman || unresolvedFollowUp || reachedTurnLimit;

  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    return {
      reply: fb.noAi,
      should_escalate: true,
      show_vip_pass_panel: false,
      suggested_category: "support",
      suggested_subject: message.slice(0, 60),
      user_turn_count: userTurnCount,
      prefill_mac: vipSession?.macAddress || null,
      source: "fallback",
    };
  }

  const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
  const supportPresenceConfig = isSupabaseConfigured()
    ? await getSupportPresenceConfig().catch(() => null)
    : null;
  const supportPresenceContext = formatSupportPresenceForAi(supportPresenceConfig, new Date());
  const messages = [
    {
      role: "system" as const,
      content: buildSystemPrompt({
        lang: effectiveLang,
        verifiedMember: isVipAuthenticated,
        vipShopUnlocked,
        vipLicenseRequired,
        vipRegionBlocked: effectiveVipRegionBlocked,
        countryCode: deviceCountryCode,
        deviceContext,
        supportPresenceContext,
        userTurnCount,
        forceEscalate,
        isManualRequest,
      }),
    },
    ...history.slice(-10).map((m) => ({
      role: m.role,
      content: m.content,
    })),
    { role: "user" as const, content: message },
  ];

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 18_000);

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
        messages,
        temperature: 0.45,
        max_tokens: 500,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.error("[support/ai] OpenAI HTTP error:", res.status, errText.slice(0, 300));
      return {
        reply: fb.aiError,
        should_escalate: true,
        show_vip_pass_panel: false,
        suggested_category: "support",
        suggested_subject: message.slice(0, 60),
        user_turn_count: userTurnCount,
        prefill_mac: vipSession?.macAddress || null,
        source: "fallback",
      };
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = data.choices?.[0]?.message?.content?.trim();
    if (!raw) throw new Error("Empty OpenAI response");

    const parsed = JSON.parse(raw) as {
      reply?: string;
      should_escalate?: boolean;
      show_vip_pass_panel?: boolean;
      suggested_category?: string;
      suggested_subject?: string;
    };

    const allowedCats = new Set(["bug", "activation", "payment", "support", "suggestion"]);
    const suggestedCategory =
      typeof parsed.suggested_category === "string" && allowedCats.has(parsed.suggested_category)
        ? (parsed.suggested_category as "bug" | "activation" | "payment" | "support" | "suggestion")
        : isVipOrderIntent
          ? "payment"
          : "support";
    const suggestedSubject =
      typeof parsed.suggested_subject === "string" && parsed.suggested_subject.trim().length >= 3
        ? parsed.suggested_subject.trim().slice(0, 100)
        : message.slice(0, 70);

    const shouldEscalate = forceEscalate || Boolean(parsed.should_escalate);

    const rawReply = (typeof parsed.reply === "string" && parsed.reply.trim()) || fb.emptyReply;
    const sanitizedReply = rawReply
      .replace(/fournisseur\s+iptv/gi, "fournisseur de playlists")
      .replace(/abonnement\s+iptv/gi, "abonnement playlist")
      .replace(/liste\s+iptv/gi, "liste M3U")
      .replace(/flux\s+iptv/gi, "flux")
      .replace(/iptv\s+provider/gi, "playlist provider")
      .replace(/iptv\s+playlist/gi, "M3U playlist")
      .replace(/\biptv\b/gi, "playlist")
      .replace(/\s{2,}/g, " ")
      .trim();

    const showVipPassPanel = Boolean(
      isVipAuthenticated &&
        !effectiveVipRegionBlocked &&
        vipShopUnlocked &&
        (parsed.show_vip_pass_panel === true ||
          VIP_PASS_PANEL_INTENT_RE.test(message) ||
          /\b(pass\s*vip|vip\s*pass|pases?\s*vip|pass[ea]?\s*vip|48\s*h|essai\s*de\s*48|test\s*48|24,99|39,99|59,99|34,99|54,99|89,99|24\.99|39\.99|59\.99)\b/i.test(
            sanitizedReply
          ))
    );

    return {
      reply: sanitizedReply,
      should_escalate: shouldEscalate,
      show_vip_pass_panel: showVipPassPanel,
      suggested_category: suggestedCategory,
      suggested_subject: suggestedSubject,
      user_turn_count: userTurnCount,
      prefill_mac: vipSession?.macAddress || null,
      source: "openai",
    };
  } catch (err) {
    console.error("[support/ai] OpenAI request failed:", err);
    return {
      reply: fb.tempError,
      should_escalate: true,
      show_vip_pass_panel: false,
      suggested_category: "support",
      suggested_subject: message.slice(0, 60),
      user_turn_count: userTurnCount,
      prefill_mac: vipSession?.macAddress || null,
      source: "fallback",
    };
  } finally {
    clearTimeout(timeout);
  }
}

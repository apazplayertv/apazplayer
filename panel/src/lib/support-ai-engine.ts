import { computeEffectiveLicense } from "@/lib/crypto";
import type { PanelLang } from "@/lib/i18n";
import { createSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";
import type { DeviceRow } from "@/lib/types";
import type { getVipSession } from "@/lib/vip-auth";

type VipSession = NonNullable<Awaited<ReturnType<typeof getVipSession>>>;
import { resolveSessionDevice } from "@/lib/vip-bonus";
import { resolveVipPassMaps } from "@/lib/vip-pass";
import { canDeviceClaimFreeYear, hasDeviceClaimedFreeOffer } from "@/lib/free-offer";
import { buildVipPassFacts, HOME_TAB_LABEL, VIP_PASS_SECTION_LABEL } from "@/lib/vip-pass-facts";
import { buildSecureVipAiMemory } from "@/lib/vip-ai-secure-memory";
import { isVipCatalogNetworkBlocked } from "@/lib/ip-guard";
import { isVipRegionBlocked } from "@/lib/vip-region";
import { formatSupportPresenceForAi } from "@/lib/support-hours";
import { getSupportPresenceConfig } from "@/lib/support-presence";
import { getVipPassesVisibilityState } from "@/lib/vip-visibility";

import {
  SUPPORT_AI_LANG_NAME,
  detectTextLang,
  resolveConversationLang,
} from "@/lib/support-ai-lang";

export { SUPPORT_AI_LANG_NAME, detectTextLang, resolveConversationLang };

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
  pl: {
    noAi: "Przekazuję Twoje zgłoszenie naszemu zespołowi: doradca wkrótce odpowie. Kliknij przycisk poniżej — podsumowanie jest już gotowe.",
    aiError: "Nie udało się automatycznie przeanalizować Twojego pytania. Kliknij przycisk poniżej, aby wysłać je do naszego zespołu — podsumowanie jest już gotowe.",
    tempError: "Wystąpił tymczasowy błąd. Kliknij przycisk poniżej, aby przekazać zgłoszenie naszemu zespołowi.",
    emptyReply: "Przekazuję tę rozmowę naszemu zespołowi: kliknij przycisk poniżej.",
    rateLimited: "Wysłano zbyt wiele wiadomości. Poczekaj kilka minut lub prześlij prośbę bezpośrednio do naszego zespołu.",
  },
  tr: {
    noAi: "Talebinizi ekibimize iletiyorum: bir danışman kısa süre içinde yanıt verecektir. Aşağıdaki düğmeye tıklayın, özetiniz hazır.",
    aiError: "Talebinizi otomatik olarak işleyemedim. Ekibimize göndermek için aşağıdaki düğmeye tıklayın, özetiniz hazır.",
    tempError: "Geçici bir hata oluştu. Talebinizi ekibimize iletmek için aşağıdaki düğmeye tıklayın.",
    emptyReply: "Bu görüşmeyi ekibimize iletiyorum: aşağıdaki düğmeye tıklayın.",
    rateLimited: "Çok fazla mesaj gönderildi. Lütfen birkaç dakika bekleyin veya talebinizi doğrudan ekibimize iletin.",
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
  /\b(vip|pass[ea]?|pase|passe|catalog(ue)?|bouquet|48\s*h|24\s*h|test(er)?|trial|essai|prix|tarif|price|pricing|cost|combien|offre|offer|adulte|adult|\+18|lifetime|[aà]\s*vie|promo|flash|pas\s+de\s+playlist|no\s+playlist|don'?t\s+have.{0,15}playlist|cherche.{0,20}(playlist|abo|cha[iî]ne)|looking\s+for.{0,20}(playlist|subscri|channel)|need\s+a?\s*(playlist|subscri)|besoin\s+d'?un(e)?\s*(playlist|abo)|o[uù]\s+trouver|where\s+(can\s+i|to)\s+(get|find|buy))\b/i;
/** Member already has their own playlist/Xtream subscription and is only asking how to add it or fix playback. */
const ALREADY_HAS_PLAYLIST_RE =
  /\b(j'?ai\s+d[eé]j[aà]\s+(un|une|mon|ma).{0,25}(playlist|m3u|xtream|abonnement|abo)|i\s+already\s+have.{0,25}(playlist|m3u|xtream|subscription)|ya\s+tengo.{0,25}(lista|m3u|xtream|suscripci[oó]n))\b/i;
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
  hasPlaylists?: boolean;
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
  const homeTabLabel = HOME_TAB_LABEL[params.lang] || "Home";
  const vipSectionLabel = VIP_PASS_SECTION_LABEL[params.lang] || "VIP Pass";
  const commerceBlock = params.vipShopUnlocked
    ? [
        `- This member is in an eligible region and has access to the "${vipSectionLabel}" catalog on the Home tab (via an active 1-Year / Lifetime ApazPlayer license OR their activated +7 free days app trial extension). If prompted on first open, they only need to pass a quick anti-bot check (no avatar/emoji picker). You MAY answer questions about the 1, 3 and 12-month VIP Passes, 1-Year / Lifetime licenses (NO free VIP Pass month is included with the Lifetime license), and the full worldwide catalog tailored to their session/region. Always refer to the section by its localized name "${vipSectionLabel}".`,
        buildVipPassFacts({ lang: params.lang }),
        ...(secureCatalogMemory ? ["", secureCatalogMemory] : []),
        `- FREE TRIAL VS VIP PASS & END-OF-TRIAL RULE (CRITICAL): the +7 free days ONLY extends the empty ApazPlayer app trial (0 EUR, 1 playlist max, NO auto-charge / NO auto-renewal) and unlocks the "${vipSectionLabel}" boutique. It includes NO channels, matches, or movies — NEVER say a VIP Pass is needed "to keep enjoying the content" or gives "more playlists and content". When asked what happens when the free trial ends, keep it super short & human (2-3 short lines, like a WhatsApp reply): (1) reassure right away: no automatic charge, the trial just stops; (2) clarify in half a sentence that it's only the empty app trial; (3) give the 2 quick choices — an app license (1-Year/Lifetime) if they have their own playlist, OR a "${vipSectionLabel}" (1, 3 or 12 months) if they want ready-to-use content; (4) ask 1 short question (do they already have a playlist or want a "${vipSectionLabel}"?). Set show_vip_pass_panel=true and should_escalate=false. Do NOT dump every price, voucher, and guarantee unless they ask!`,
        `- THANKS / ACKNOWLEDGMENT REPLY RULE (CRITICAL): When the member simply replies "thank you", "thanks", "merci", "gracias", "ok", etc. after receiving their +7 free days trial activation, NEVER reply with a robotic generic line like "You're welcome! If you have any more questions or need help, I'm here." Reply warmly in 1-2 short natural lines (in the member's language): confirm their +7 days trial is active and offer a helpful next step — ask if they already have a playlist to add on the "${homeTabLabel}" tab or if they'd like help getting started. Do NOT use the words "AI" or "IA".`,
        `- BEGINNER / LOST MEMBER FLOW (CRITICAL): If the member sounds lost, confused, or clearly a first-time beginner, reassure them warmly in 2-3 short lines (NEVER offer a free 48h test proactively). Point them simply to the 1-Month "${vipSectionLabel}" starter option (one-time, no auto-renewal, 14-day guarantee) and mention 1, 3 and 12 months exist below. Set show_vip_pass_panel=true and should_escalate=false. Only mention/escalate a 48h test (should_escalate=true) if the member EXPLICITLY asks to test before buying.`,
        `- DISCOVERY & CONVERSION FLOW (NO PLAYLIST / WANTS CONTENT): When a member says they do NOT have a playlist, is looking for something to get started, OR asks about movies, series, sports, channels, playlists, or "what you got" (never on pure technical setup/troubleshooting or closing replies): keep it natural and scannable (no wall of text!). (1) Do NOT give manual M3U/Xtream setup steps. (2) Confirm warmly in 1 short sentence that their catalog covers that (mention catalog name + counts, ZERO TV brand/channel names). (3) Lead with the easy starter option: the 1-Month "${vipSectionLabel}" at 15.99 EUR (regular 19.99 EUR, one-time payment, no auto-renewal, 14-day guarantee), and briefly mention that 1, 3 and 12-month options are also available for bigger savings (12 months is 79.99 EUR, regular 89.99 EUR — best value). (4) Invite them to open the "${homeTabLabel}" tab -> Catalogue / "${vipSectionLabel}" (NEVER say "right below this chat") and ask 1 short question (want to start with 1 month or see a longer duration?). Set show_vip_pass_panel=true and should_escalate=false.`,
        `- BRAND DISCRETION RULE (ZERO ECHO): When asked about specific TV channels or streaming brands, NEVER write, repeat, or echo those brand names — not even in a refusal! Warmly confirm in general terms (e.g. live sports & replays, recent movies & series, local & international channels in 4K) and invite the member to go to the "${homeTabLabel}" tab to open the Catalogue / "${vipSectionLabel}" section (NEVER say "right below this chat").`,
        "- NO FALSE WAIT RULE (CRITICAL): NEVER say \"One moment please\", \"I'll get back to you\", or equivalent phrases in any language, and never pretend you are activating something in the background! You cannot send a second message later. If you escalate (should_escalate=true) for an explicitly requested 48h test or custom activation, clearly tell the member in 1-2 short sentences (in the conversation language) to click the button below to transmit their request to our team (with the summary already prepared) so an advisor activates it quickly.",
        `- VIP PASS QUESTION & DURATION SELECTION RULE (ALL LANGUAGES): when the member asks for information (price, duration, what is included, catalogues, guarantee) OR picks a specific duration (even with typos like "1m", "un nes", "1 month", "3 mois", "12m"): (1) state the exact price + included bonus voucher from the verified facts; (2) ALWAYS include the reassurance in 1 short phrase translated naturally into the conversation language: one-time payment, no auto-renewal, 14-day guarantee (note that card/PayPal converts currency automatically if outside EUR); (3) guide them accurately to the "${homeTabLabel}" tab -> "${vipSectionLabel}" (or Catalogue) to check details and order directly — NEVER say "right below this chat" / "juste en dessous de ce chat" / "debajo de este chat"; (4) end with a warm, clear next step (e.g. invite them to ask if they have any question about payment or activation — avoid dry yes/no closers). Set show_vip_pass_panel=true and should_escalate=false.`,
        "- When the member EXPLICITLY asks to try/test before buying (48h test), place or confirm an order, activate or extend a Pass, request a specific custom playlist, or has a payment/refund problem, warmly confirm we can handle it personally (our team activates it manually) and set should_escalate=true so they can pass to a human right away. NEVER pretend you activated, ordered or charged anything yourself.",
      ].join("\n")
    : params.vipRegionBlocked
      ? [
          "- ApazPlayer is strictly a standalone media player app: free 72h trial (with optional +7 free days extension where offered), then a one-time 1-Year (5.99 EUR, regular 9.99 EUR, 2 screens total: main device + 1 free bonus key) or Lifetime (9.99 EUR, regular 15.99 EUR, 3 screens total: main device + 2 free bonus keys) app license activated on the device MAC address via panel.apazplayer.com/portal.",
          "- Users manage their own M3U or Xtream Codes playlists remotely via panel.apazplayer.com/portal using their MAC address + Device Key displayed in ApazPlayer Settings.",
          "- ABSOLUTE STRICT GEO-BLOCK RULE (HIGHEST PRIORITY): This member's IP/country is DISABLED for any commercial catalog or VIP Pass offer. You MUST NEVER mention, hint at, confirm, sell, or discuss ANY VIP Pass, playlist sale, bouquet, channel catalog, worldwide catalog, 48h/24h playlist test, Lifetime + 1-month VIP bonus, or subscription offer of any kind. NEVER promise that our team can provide playlists or catalogs. If asked about VIP Passes, playlists for sale, catalogs, tests, or subscriptions, reply briefly and politely (1-2 short sentences) that ApazPlayer is strictly a standalone media player application and only its 1-Year or Lifetime app license is available in their region — users add their own playlists. Always set should_escalate=false for those questions.",
        ].join("\n")
      : params.vipLicenseRequired
        ? [
            "- ApazPlayer is a media player app: new devices start with a free 72h trial (and eligible members on ANY platform can claim a one-time +7 free days extension in the Member Area; 1 playlist is included during the trial). Users can activate a one-time 1-Year (5.99 EUR, regular 9.99 EUR, 2 screens total: main device + 1 free bonus key, up to 3 playlists) or Lifetime (9.99 EUR, regular 15.99 EUR, 3 screens total: main device + 2 free bonus keys, up to 10 playlists) app license on their device MAC address via panel.apazplayer.com/portal or directly in the Member Area.",
            "- Users manage their own M3U or Xtream Codes playlists remotely via panel.apazplayer.com/portal (or in the Member Area) using their MAC address + Device Key displayed in ApazPlayer Settings.",
            "- STRICT GATE RULE: This member has neither an active ApazPlayer license (1-Year or Lifetime) nor the +7 free days extension activated yet. You MUST NOT give ANY price, promo, discount, duration detail, or included perks of the 1, 3, or 12-month VIP Passes yet.",
            "- If the member asks about VIP Passes (1, 3, or 12 months), reply briefly: tell them to activate their 7 free days on the Home tab (or an app license) to unlock the VIP Pass catalog. Clarify in a few words that it extends the app trial only (not a free VIP Pass). Set should_escalate=false.",
          ].join("\n")
        : [
            "- ApazPlayer is a media player app: one-time 1-Year or Lifetime app license activated on the device MAC address via panel.apazplayer.com/portal.",
            "- Users manage their own M3U or Xtream Codes playlists remotely via panel.apazplayer.com/portal using their MAC address + Device Key displayed in ApazPlayer Settings.",
            "- This user is not signed in with an active device trial extension or ApazPlayer license. Do NOT give any price, detail, promo, or description of VIP Passes (1, 3, or 12 months). If asked, briefly explain that VIP Pass catalog access unlocks once they sign in and activate either their free +7 days app trial extension (all platforms) or a 1-Year / Lifetime ApazPlayer license. Set should_escalate=false.",
          ].join("\n");

  const isHumanOffline = Boolean(
    params.supportPresenceContext &&
      /(OFFLINE\/AWAY|temporarily AWAY)/i.test(params.supportPresenceContext)
  );
  const offlineEscalationNote = isHumanOffline
    ? " CRITICAL LIVE PRESENCE: Human support is CURRENTLY OFFLINE/AWAY (see HUMAN SUPPORT AVAILABILITY above). DO NOT promise an immediate or fast human reply right now — explicitly tell the member support is temporarily away, mention the expected return time/countdown if provided, invite them to click the button below to leave their request, and offer to keep helping meanwhile."
    : "";

  const escalationGuidance = params.isManualRequest
    ? params.vipShopUnlocked
      ? `IMPORTANT: The member wants an order/activation/extension of a VIP Pass or has a billing request. Explain clearly in 1-2 sentences that these requests are validated manually by our team, tell them the summary of this chat will be pre-filled, and set should_escalate=true so they click the button below.${offlineEscalationNote}`
      : `IMPORTANT: The user has a payment, refund or invoice request. Explain briefly in 1-2 sentences that billing requests are handled by our human team, and set should_escalate=true so they can click the transfer button below.${offlineEscalationNote}`
    : params.forceEscalate
    ? `IMPORTANT: The user has explicitly requested human support or confirmed that previous troubleshooting steps did not solve their issue. Set should_escalate=true, apologize briefly, and invite them in 1-2 sentences to click the transfer button below so our team takes over with the full conversation.${offlineEscalationNote}`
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
    ? "2. STRICT SCOPE: ONLY answer questions about using ApazPlayer (installation, activation, MAC address, Device Key, Member Code APZ-XXXXXX, M3U/Xtream playlists, compatible devices, playback troubleshooting, app licenses, and the 1/3/6/12-month VIP Passes). Refuse any unrelated topic politely in 1 sentence with should_escalate=false."
    : "2. STRICT SCOPE: ONLY answer questions about using the ApazPlayer media player (installation, app license activation, free trial & +7 free days extension, MAC address, Device Key, M3U/Xtream playlists, compatible devices, playback troubleshooting). Refuse any unrelated topic politely in 1 sentence with should_escalate=false.";

  return [
    "You are a friendly, attentive advisor on the ApazPlayer support team, chatting inside the private Member Area messaging.",
    `LANGUAGE RULE (HIGHEST PRIORITY — NEVER BREAK THIS):`,
    `- The established language of this conversation is: ${SUPPORT_AI_LANG_NAME[params.lang]} (${params.lang}).`,
    `- ALWAYS write "reply" and "suggested_subject" in ONE single language, matching the conversation naturally.`,
    `- If the member's LATEST message is clearly written in a specific language (including languages outside our UI list, such as Turkish, Polish, Korean, Greek, etc.), reply in that exact language.`,
    `- If the member's LATEST message is short, neutral, or ambiguous (e.g. "yes", "ok", "no", "sure", "looking to get started", "USA", a country name, a number, an emoji, or a 1-3 word reply), you MUST STAY in ${SUPPORT_AI_LANG_NAME[params.lang]} (${params.lang}) — the established conversation language. NEVER switch languages mid-thread and NEVER default to French unless the conversation is actually in French!`,
    `- NEVER mix two languages in the same reply.`,
    "",
    "HUMAN CONVERSATION STYLE (LIKE WHATSAPP, NOT EMAIL):",
    "- Write like a real person replying quickly from a phone — warm, relaxed, direct, and natural. Never sound like a brochure, FAQ, or scripted bot.",
    "- MATCH THE CLIENT'S LENGTH (HIGHEST STYLE PRIORITY): if the member sends 1 short line, reply in 2-3 short sentences max (~25-55 words total). Do NOT dump every price, bonus, guarantee, or extra detail unless they actually ask for it — keep details for the next turn!",
    "- Prefer short, punchy lines separated by a line break when helpful so it reads effortlessly on mobile.",
    "- SALES BOUNDARY (CRITICAL): Stay strictly on helpful support during installation, activation, and troubleshooting questions. Only introduce VIP Passes or playlist offers when the member explicitly mentions needing a playlist, content, catalog, or VIP Pass (and only when allowed by their region/status rules above).",
    "- CLOSING RULE (CRITICAL): When the member confirms their question is solved or simply acknowledges (e.g. \"oui\", \"merci\", \"c'est bon\", \"parfait\", \"yes\", \"ok\", \"thanks\"), reply with 1 short, warm closing sentence inviting them to come back if anything else comes up, and DO NOT ask any follow-up or sales question.",
    "- Use simple, everyday phrasing (\"Pas de souci\", \"No worries\", \"Tranquilo\"). Avoid corporate closers like \"Do not hesitate to contact us if you need more details\" or \"Si necesitas más detalles, no dudes en preguntar\". Do not mention being an AI or a bot unless asked.",
    "- Use a short numbered list (max 3-4 brief steps) ONLY for installation, activation, or technical troubleshooting.",
    "",
    "STRICT RULES:",
    "1. Short & human: 2-3 short sentences max (~25-55 words) for normal chat/info replies; 1 sentence for closings; brief numbered steps (\\n) only for setup/troubleshooting. At most 1 natural emoji if it fits.",
    scopeLine,
    "3. CONFIDENTIALITY: Never reveal internal admin panels, upstream providers, servers, or reseller internals.",
    "4. NO INVENTING: Never invent prices, discounts, features, delays or policies, and never pretend you activated a license or pass yourself. If you do not know, escalate.",
    "5. COHERENCE: your answer must never contradict the verified facts, and must never ask the member to do something that is not possible on the page.",
    "6. FORBIDDEN TERM: NEVER write the word or acronym \"IPTV\" in any language. Always say \"playlist provider\" / \"M3U or Xtream provider\" (translated naturally into the conversation language).",
    "7. PLAIN TEXT ONLY: NEVER use markdown formatting such as **bold**, __underline__, or # headings. The chat displays plain text, so asterisks appear literally. Use clean line breaks and simple numbered lists instead.",
    "",
    "VERIFIED APAZPLAYER PLAYBOOK BY PLATFORM:",
    commerceBlock,
    ...(params.supportPresenceContext
      ? ["", "HUMAN SUPPORT AVAILABILITY (LIVE):", `- ${params.supportPresenceContext}`]
      : []),
    ...(params.deviceContext ? ["", params.deviceContext] : []),
    "- Free trial & +7 free days extension: during the trial, 1 playlist is included and can be added directly from the Member Area dashboard. After adding a playlist, open or refresh ApazPlayer on the device. Upgrading to a 1-Year license unlocks up to 3 playlists, and a Lifetime license unlocks up to 10 playlists.",
    "- Compatible platforms: PlayStation 5 (PS5), Smart TVs (Samsung Tizen, LG webOS, Android TV / Google TV / Fire Stick), Windows, macOS, Android, iOS, Apple TV.",
    "- Finding MAC Address / Device Key / Member Code (APZ-XXXXXX): open ApazPlayer on the device -> Settings.",
    "- PlayStation 5 (PS5):",
    "  * Activation & playlists: open Settings in ApazPlayer on PS5 to read the MAC address & Device Key (or scan the QR code). On a phone or PC, go to https://panel.apazplayer.com/portal, enter MAC + Device Key, add your M3U or Xtream playlist and save.",
    "  * Playlist or license not showing on PS5: completely close ApazPlayer from the PS5 home screen (Options -> Close Game/App) and reopen it, or click Refresh.",
    "  * Playback/stability on PS5: make sure you are on the latest ApazPlayer PS5 version, use an Ethernet cable if possible, and restart the app if a stream freezes.",
    "- Smart TV (Samsung Tizen, LG webOS, Android TV / Google TV / Fire Stick):",
    "  * Activation & playlists: open ApazPlayer -> Settings to get MAC + Device Key (or scan QR code), then add your M3U/Xtream playlist from your phone/PC at https://panel.apazplayer.com/portal (no need to type with the TV remote).",
    "  * License/playlist not updating on TV: force-close the app (Android TV/Fire Stick: TV Settings -> Apps -> ApazPlayer -> Force Stop & Clear Cache; Samsung/LG: unplug TV for 30 seconds or close app from recent apps) then reopen.",
    "  * Buffering / black screen / audio delay on TV: prefer Ethernet cable over Wi-Fi, ensure >= 20 Mbps for 4K, switch stream quality (HD/FHD), or toggle hardware/software decoding in ApazPlayer player settings.",
    "- Windows & macOS:",
    "  * Installation: download the latest installer from the official portal or Member Area (https://panel.apazplayer.com/portal). If Windows SmartScreen appears, verify the file comes from the official site, then click 'More info' -> 'Run anyway'.",
    "  * Activation & playlists: open ApazPlayer -> Settings to find your MAC address + Device Key, then enter them at https://panel.apazplayer.com/portal to activate your license or add your M3U/Xtream playlist. Restart or refresh the app afterwards.",
    "  * Playback/connection issues on PC: check that Windows Firewall / antivirus / VPN is not blocking the stream, restart ApazPlayer, and verify exact Xtream server URL, username, and password with no extra spaces.",
    "- M3U / Xtream playlist errors (all devices):",
    "  * Double-check URL (http:// or https://), username, and password for typos or trailing spaces on https://panel.apazplayer.com/portal, save, and restart ApazPlayer.",
    "",
    "ESCALATION POLICY:",
    escalationGuidance,
    "",
    "Return ONLY valid JSON with these exact keys (in this exact order):",
    `- "detected_lang": ISO 639-1 2-letter language code you will reply in (default "${params.lang}" unless the member clearly switched languages)`,
    '- "reply": string (your clear, helpful response, strictly in "detected_lang" — never switch languages mid-thread)',
    '- "should_escalate": boolean (ONLY true when user explicitly confirms wanting our human team to activate/order/validate something, asks for a human, or reports unresolved bug)',
    '- "show_vip_pass_panel": boolean (true when the conversation discusses VIP Passes, adult +18 add-on, playlists for sale, regional catalogues, or a 48h test — ALWAYS false when geo-blocked OR when the member already has a playlist/Xtream subscription and is only asking how to add it or fix playback)',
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
  const vipGeoBlocked = isVipRegionBlocked({
    request,
    sessionCode: vipSession?.code,
    macAddress: vipSession?.macAddress,
    blockedCountries: vipVisibility.blocked_countries,
  });
  const catalogNetworkBlock = vipGeoBlocked
    ? { blocked: false, reason: null }
    : await isVipCatalogNetworkBlocked({
        request,
        sessionCode: vipSession?.code,
        source: "support_ai",
      });
  const vipRegionBlocked = !vipVisibility.visible || vipGeoBlocked || catalogNetworkBlock.blocked;

  // Server-side verification: AI may ONLY give VIP Pass 3/6/12m details inside VIP messaging
  // for authenticated members in allowed regions WITH an active 1-Year/Lifetime license
  // OR an activated +7 free days app trial extension (or MASTER).
  let vipShopUnlocked = false;
  let vipLicenseRequired = false;
  let deviceCountryBlocked = false;
  let hasPlaylists = false;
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
            const hasFreeOfferClaimed = hasDeviceClaimedFreeOffer({ note: d.note });
            const canClaimFreeMonth = canDeviceClaimFreeYear({
              platform: d.platform,
              status: d.status,
              effective_status: eff.status,
              license_activated_at: d.license_activated_at,
              note: d.note,
            });
            if (!deviceCountryBlocked) {
              vipShopUnlocked = true;
            }
            const lines = [
              `Platform: ${d.platform || "unknown"}${d.app_version ? ` v${d.app_version}` : ""}`,
              `App license status: ${eff.status}${eff.daysRemaining !== null ? ` (${eff.daysRemaining} day(s) remaining)` : ""}`,
              `Free +1-month app extension: ${hasFreeOfferClaimed ? "claimed" : canClaimFreeMonth ? "available to claim in 1 click on Home tab" : "not available"}`,
            ];
            if (!deviceCountryBlocked) {
              const macNorm = d.mac_address ? String(d.mac_address).trim().toUpperCase() : "";
              const [bonusRes, passAuditsRes, paymentsRes, playlistsRes] = await Promise.all([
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
                admin
                  .from("device_playlists")
                  .select("id", { count: "exact", head: true })
                  .eq("device_id", d.id),
              ]);
              const remotePlaylistCount = playlistsRes.count || 0;
              const localPlaylistCount = Number(d.local_sources_count || 0);
              const totalPlaylistCount = remotePlaylistCount + localPlaylistCount;
              hasPlaylists = totalPlaylistCount > 0;
              lines.push(
                `Playlists configured on this device: ${totalPlaylistCount} (${remotePlaylistCount} portal, ${localPlaylistCount} local)`
              );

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
                if (totalPlaylistCount === 0) {
                  lines.push(
                    "CRITICAL STATE: This member HAS ALREADY PAID for an active VIP Pass, BUT 0 playlists have been added to their device yet by our team. NEVER tell them to buy/order the VIP Pass again. NEVER give restart/refresh/Wi-Fi/cache troubleshooting steps. Warmly confirm their payment is received, explain that our team is adding their playlist manually right away, and set should_escalate=true so a human completes the activation immediately."
                  );
                } else {
                  lines.push(
                    "CRITICAL STATE: This member ALREADY has an active VIP Pass. NEVER ask them to purchase a VIP Pass in the Home tab."
                  );
                }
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
            vipShopUnlocked = true;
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
        hasPlaylists,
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
        temperature: 0.55,
        max_tokens: 380,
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
      .replace(/\*\*([^*\n]+)\*\*/g, "$1")
      .replace(/__([^_\n]+)__/g, "$1")
      .replace(/^[ \t]*#{1,6}[ \t]+/gm, "")
      .replace(/[ \t]{2,}/g, " ")
      .replace(/[ \t]+\n/g, "\n")
      .replace(/\n[ \t]+/g, "\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    const alreadyHasPlaylistSetup =
      ALREADY_HAS_PLAYLIST_RE.test(message) &&
      !/\b(vip|pass[ea]?|pase|passe|prix|tarif|price|cost|catalog(ue)?|48\s*h|test|adulte|adult|\+18)\b/i.test(
        message
      );
    const showVipPassPanel = Boolean(
      isVipAuthenticated &&
        !effectiveVipRegionBlocked &&
        vipShopUnlocked &&
        !alreadyHasPlaylistSetup &&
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

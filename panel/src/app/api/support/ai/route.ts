import { NextResponse } from "next/server";
import { z } from "zod";
import type { PanelLang } from "@/lib/i18n";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getVipSession } from "@/lib/vip-auth";

export const runtime = "nodejs";

const RequestSchema = z.object({
  message: z.string().trim().min(1).max(600),
  lang: z.enum(["fr", "en", "es", "pt", "ar", "ja", "zh", "ru"]).optional().default("fr"),
  is_vip: z.boolean().optional().default(false),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(800),
      })
    )
    .max(12)
    .optional()
    .default([]),
});

const LANG_NAME: Record<PanelLang, string> = {
  fr: "French",
  en: "English",
  es: "Spanish",
  pt: "Portuguese",
  ar: "Arabic",
  ja: "Japanese",
  zh: "Chinese (Simplified)",
  ru: "Russian",
};

const HUMAN_REQUEST_RE =
  /\b(humain|agent|conseiller|responsable|vrai[e]?\s+personne|quelqu'?un|parler\s+[aà]\s+un|support\s+humain|transfert|transf[eé]rer|human|real\s+person|live\s+agent|speak\s+to\s+someone|talk\s+to\s+a\s+human|agente|persona\s+real|atendente|بشري|موظف|شخص\s+حقيقي)\b/i;

const UNRESOLVED_RE =
  /\b(marche\s+(toujours\s+)?pas|fonctionne\s+(toujours\s+)?pas|rien\s+ne\s+marche|toujours\s+(le\s+m[eê]me|bloqu[eé]|pareil|en\s+panne)|j'?ai\s+d[eé]j[aà]\s+essay[eé]|still\s+not\s+working|doesn'?t\s+work|didn'?t\s+work|still\s+broken|already\s+tried|no\s+funciona|sigue\s+sin|nao\s+funciona|não\s+funciona|لا\s+يعمل)\b/i;

function buildSystemPrompt(params: {
  lang: PanelLang;
  isVip: boolean;
  userTurnCount: number;
  forceEscalate: boolean;
}): string {
  const vipBlock = params.isVip
    ? [
        "- Member subscriptions on /vip (one-time payment, ZERO auto-renewal, no commitment): 1 month, 3 months, 6 months, or 1 year. No 24h free trial.",
        "- Country Bouquet pricing: 1m 14.99€, 3m 34.99€, 6m 54.99€, 1y 89.99€. International Full (Worldwide): 1m 19.99€, 3m 44.99€, 6m 69.99€, 1y 129.99€. Optional Adult (+18) add-on: +3.99€ (1m), +7.99€ (3m), +11.99€ (6m), +19.99€ (1y).",
        "- Subscription activation is linked to the device MAC address and completed the same day after payment confirmation (email sent, then user restarts ApazPlayer).",
      ].join("\n")
    : [
        "- ApazPlayer app license: 14-day free trial, then one-time 1 Year or Lifetime license activated on the device MAC address via /portal (Stripe or PayPal).",
        "- ApazPlayer is a media player: on the public portal, users add their own M3U or Xtream Codes playlists via /portal (using MAC address + Device Key displayed in the app).",
      ].join("\n");

  const escalationGuidance = params.forceEscalate
    ? "IMPORTANT: The user has already exchanged multiple messages or explicitly requested human support. You MUST set should_escalate=true, apologize briefly that the issue isn't solved yet, and tell them clearly in 1-2 sentences to click the transfer button below so our human support team takes over immediately with the full conversation."
    : [
        `Current user message number in this conversation: ${params.userTurnCount}.`,
        "- For technical issues (app not loading, black screen, buffering, playlist error, activation not showing, login/MAC problem), give clear, concrete, numbered troubleshooting steps (max 3 short steps) and ask if that resolved it.",
        "- Set should_escalate=true ONLY when:",
        "  1) The issue requires human action on an account/payment/refund/manual activation/bug report, OR",
        "  2) The user says the previous troubleshooting steps still did not work, OR",
        "  3) This is user turn 3 or more and the problem is still unresolved.",
        "- Otherwise set should_escalate=false so you can try to solve it first.",
      ].join("\n");

  return [
    "You are the ApazPlayer Level-1 AI Technical & Customer Support Agent.",
    `Always reply in ${LANG_NAME[params.lang]} (or match the user's language if they clearly write in another language).`,
    "",
    "STRICT RULES:",
    "1. Be concise, clear, and practical: 2 to 4 short sentences or up to 3 short numbered steps. Give ONLY what the user needs, no fluff.",
    "2. SCOPE: Only help with ApazPlayer technical troubleshooting, activation, MAC/Device Key, playlists (M3U/Xtream), compatible devices, licenses, and (if on /vip) member subscriptions. Refuse unrelated topics in 1 polite sentence.",
    "3. CONFIDENTIALITY: Never reveal internal panels, upstream providers, servers, reseller internals, or admin workflows.",
    "4. NO INVENTING: Never invent prices, discounts, or promises.",
    "",
    "VERIFIED APAZPLAYER KNOWLEDGE:",
    vipBlock,
    "- Compatible platforms: Windows, macOS, Android, Android TV / Google TV / Fire Stick, PlayStation 5, Samsung Smart TV (Tizen), LG Smart TV (webOS), Apple TV, iOS.",
    "- Technical troubleshooting playbook:",
    "  * Find MAC address / Device Key / Member Code (APZ-XXXXXX): open ApazPlayer -> Settings.",
    "  * Activation or playlist not appearing after purchase/update: fully close ApazPlayer (force stop on TV/Android) and reopen it, or click Refresh/Sync playlists.",
    "  * Playlist error (M3U / Xtream): verify exact URL, username, password (no spaces), test internet connection, and re-save on panel.apazplayer.com/portal.",
    "  * Buffering / freezing / black screen / audio delay: check internet speed (min 20 Mbps for 4K), prefer Ethernet cable on Smart TV, restart router & TV, switch stream quality (HD/FHD) or hardware decoding in player settings.",
    "  * App crash / freeze: update ApazPlayer to the latest version, clear app cache on Android/TV, restart the device.",
    "",
    "ESCALATION POLICY:",
    escalationGuidance,
    "",
    "Return ONLY valid JSON with these exact keys:",
    '- "reply": string (your clear message to the user)',
    '- "should_escalate": boolean',
    '- "suggested_category": one of "bug" | "activation" | "payment" | "support" | "suggestion"',
    '- "suggested_subject": short 4-8 word subject in the user\'s language summarizing the issue (used if transferred to human support)',
  ].join("\n");
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`support:ai:${ip}`, 25, 15 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        error:
          "Trop de messages envoyés. Patientez quelques minutes ou transférez directement votre demande au support humain.",
      },
      { status: 429 }
    );
  }

  let body: z.infer<typeof RequestSchema>;
  try {
    body = RequestSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Message invalide." }, { status: 400 });
  }

  const lang = body.lang as PanelLang;
  const vipSession = body.is_vip ? await getVipSession() : null;
  const isVipAuthenticated = Boolean(body.is_vip && vipSession);

  const previousUserTurns = body.history.filter((m) => m.role === "user").length;
  const userTurnCount = previousUserTurns + 1;
  const explicitHuman = HUMAN_REQUEST_RE.test(body.message);
  const unresolvedFollowUp = userTurnCount >= 2 && UNRESOLVED_RE.test(body.message);
  const reachedTurnLimit = userTurnCount >= 3;
  const forceEscalate = explicitHuman || unresolvedFollowUp || reachedTurnLimit;

  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      {
        reply:
          lang === "fr"
            ? "Je transfère votre demande directement à notre équipe support afin qu'un conseiller vous réponde rapidement."
            : "I am transferring your request directly to our human support team so an agent can help you shortly.",
        should_escalate: true,
        suggested_category: "support",
        suggested_subject: body.message.slice(0, 60),
        source: "fallback",
      },
      { status: 200 }
    );
  }

  const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
  const messages = [
    {
      role: "system" as const,
      content: buildSystemPrompt({
        lang,
        isVip: isVipAuthenticated,
        userTurnCount,
        forceEscalate,
      }),
    },
    ...body.history.slice(-10).map((m) => ({
      role: m.role,
      content: m.content,
    })),
    { role: "user" as const, content: body.message },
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
        temperature: 0.2,
        max_tokens: 320,
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.error("[support/ai] OpenAI HTTP error:", res.status, errText.slice(0, 300));
      return NextResponse.json({
        reply:
          lang === "fr"
            ? "Je n'arrive pas à analyser votre demande automatiquement. Cliquez ci-dessous pour transférer l'échange directement à notre équipe support."
            : "I couldn't process that automatically. Click below to transfer this conversation directly to our human support team.",
        should_escalate: true,
        suggested_category: "support",
        suggested_subject: body.message.slice(0, 60),
        source: "fallback",
      });
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = data.choices?.[0]?.message?.content?.trim();
    if (!raw) throw new Error("Empty OpenAI response");

    const parsed = JSON.parse(raw) as {
      reply?: string;
      should_escalate?: boolean;
      suggested_category?: string;
      suggested_subject?: string;
    };

    const allowedCats = new Set(["bug", "activation", "payment", "support", "suggestion"]);
    const suggestedCategory =
      typeof parsed.suggested_category === "string" && allowedCats.has(parsed.suggested_category)
        ? parsed.suggested_category
        : "support";
    const suggestedSubject =
      typeof parsed.suggested_subject === "string" && parsed.suggested_subject.trim().length >= 3
        ? parsed.suggested_subject.trim().slice(0, 100)
        : body.message.slice(0, 70);

    const shouldEscalate = forceEscalate || Boolean(parsed.should_escalate);

    return NextResponse.json({
      reply:
        (typeof parsed.reply === "string" && parsed.reply.trim()) ||
        (lang === "fr"
          ? "Je transfère votre échange à notre équipe support."
          : "I am transferring your conversation to our support team."),
      should_escalate: shouldEscalate,
      suggested_category: suggestedCategory,
      suggested_subject: suggestedSubject,
      user_turn_count: userTurnCount,
      prefill_mac: vipSession?.macAddress || null,
      source: "openai",
    });
  } catch (err) {
    console.error("[support/ai] OpenAI request failed:", err);
    return NextResponse.json({
      reply:
        lang === "fr"
          ? "Une erreur temporaire est survenue. Cliquez ci-dessous pour transférer directement votre demande à notre équipe support."
          : "A temporary error occurred. Click below to transfer your request directly to our human support team.",
      should_escalate: true,
      suggested_category: "support",
      suggested_subject: body.message.slice(0, 60),
      source: "fallback",
    });
  } finally {
    clearTimeout(timeout);
  }
}

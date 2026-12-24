import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePanelUser } from "@/lib/auth";
import { computeEffectiveLicense } from "@/lib/crypto";
import { createSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";
import type { DeviceRow } from "@/lib/types";
import { buildVipPassFacts } from "@/lib/vip-pass-facts";

export const runtime = "nodejs";

const TranslateSchema = z.object({
  action: z.literal("translate"),
  text: z.string().trim().min(1).max(8000),
  target_lang: z.enum(["fr", "en", "es", "pt", "ar", "ja", "zh", "ru", "de", "it", "nl"]).optional().default("fr"),
});

const DraftReplySchema = z.object({
  action: z.literal("draft_reply"),
  channel: z.enum(["ticket", "email"]).optional().default("ticket"),
  subject: z.string().trim().max(300).optional().default(""),
  conversation: z
    .array(
      z.object({
        sender: z.enum(["client", "admin"]),
        text: z.string().trim().min(1).max(4000),
      })
    )
    .min(1)
    .max(20),
  mac_address: z.string().trim().max(32).nullable().optional(),
  client_email: z.string().trim().max(160).nullable().optional(),
  instruction: z.string().trim().max(600).optional().default(""),
  target_lang: z.enum(["auto", "fr", "en", "es", "pt", "ar", "ja", "zh", "ru", "de", "it", "nl"]).optional().default("auto"),
});

const RewriteSchema = z.object({
  action: z.literal("rewrite"),
  draft: z.string().trim().min(1).max(5000),
  instruction: z.string().trim().max(600).optional().default(""),
  target_lang: z.enum(["auto", "fr", "en", "es", "pt", "ar", "ja", "zh", "ru", "de", "it", "nl"]).optional().default("auto"),
  context_subject: z.string().trim().max(300).optional().default(""),
});

const BodySchema = z.discriminatedUnion("action", [
  TranslateSchema,
  DraftReplySchema,
  RewriteSchema,
]);

const LANG_LABEL: Record<string, string> = {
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

const APAZ_FACTS = [
  "VERIFIED APAZPLAYER FACTS:",
  "- ApazPlayer is a media player app available on Samsung Smart TV (Tizen), LG Smart TV (webOS), Android TV / Google TV / Fire Stick, PlayStation 5, Windows, macOS, Apple TV, and iOS/Android mobile.",
  "- Activation is linked to the device MAC address (Settings in ApazPlayer). After activation, the user simply closes and restarts ApazPlayer.",
  buildVipPassFacts(),
  "- Free 24-hour trial: discontinued — do NOT offer or promise a free 24h VIP Pass trial. Point interested members to our 3, 6, or 12-month VIP Passes (no charge before activation, 14-day Serenity Guarantee).",
  "- NEVER reveal internal panels, upstream providers, server names, reseller details, or admin workflows.",
  "- Keep replies warm, polite, clear, and concise (strict minimum needed, no fluff). Do NOT include an email signature (the system adds the ApazPlayer signature automatically).",
].join("\n");

async function callOpenAiJson(params: {
  system: string;
  user: string;
  maxTokens?: number;
  temperature?: number;
}): Promise<Record<string, unknown>> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY non configurée sur le serveur.");
  }

  const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);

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
        temperature: params.temperature ?? 0.25,
        max_tokens: params.maxTokens ?? 700,
        messages: [
          { role: "system", content: params.system },
          { role: "user", content: params.user },
        ],
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.error("[admin/ai] OpenAI HTTP error:", res.status, errText.slice(0, 300));
      throw new Error(`Erreur OpenAI (${res.status}).`);
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = data.choices?.[0]?.message?.content?.trim();
    if (!raw) throw new Error("Réponse IA vide.");
    return JSON.parse(raw) as Record<string, unknown>;
  } finally {
    clearTimeout(timeout);
  }
}

async function lookupDeviceContext(macAddress?: string | null): Promise<string> {
  if (!macAddress || !isSupabaseConfigured()) return "";
  try {
    const admin = createSupabaseAdmin();
    const { data } = await admin
      .from("devices")
      .select(
        "id, mac_address, platform, app_version, country_code, city, status, trial_starts_at, trial_ends_at, license_activated_at, license_expires_at, local_sources_count, last_seen_at"
      )
      .ilike("mac_address", macAddress.trim())
      .maybeSingle();

    if (!data) return "";
    const d = data as unknown as DeviceRow;
    const eff = computeEffectiveLicense(d, new Date());
    const parts = [
      `MAC: ${d.mac_address}`,
      `Platform: ${d.platform || "unknown"}${d.app_version ? ` v${d.app_version}` : ""}`,
      `License status: ${eff.status}${eff.daysRemaining !== null ? ` (${eff.daysRemaining} days remaining)` : ""}`,
      d.country_code ? `Country: ${d.country_code}${d.city ? ` (${d.city})` : ""}` : "",
      `Local playlists configured: ${Number(d.local_sources_count || 0)}`,
    ].filter(Boolean);
    return `\nDEVICE CONTEXT FROM DATABASE (use only if relevant to the client's question, never expose raw DB fields):\n- ${parts.join("\n- ")}`;
  } catch {
    return "";
  }
}

export async function POST(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: z.infer<typeof BodySchema>;
  try {
    body = BodySchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Paramètres IA invalides." }, { status: 400 });
  }

  try {
    if (body.action === "translate") {
      const targetName = LANG_LABEL[body.target_lang] || "French";
      const out = await callOpenAiJson({
        system: [
          `You are a precise translator. Translate the user's message faithfully into ${targetName}.`,
          "Preserve MAC addresses, tracking codes (VIP-..., APZ-...), emails, and URLs untouched.",
          `Return ONLY valid JSON: { "detected_lang": "<2-letter ISO code of source text>", "translated": "<translated text>" }.`,
        ].join("\n"),
        user: body.text,
        maxTokens: 900,
        temperature: 0.1,
      });

      return NextResponse.json({
        detected_lang: typeof out.detected_lang === "string" ? out.detected_lang.toLowerCase() : "unknown",
        translated: typeof out.translated === "string" ? out.translated.trim() : "",
      });
    }

    if (body.action === "draft_reply") {
      const deviceCtx = await lookupDeviceContext(body.mac_address);
      const langInstruction =
        body.target_lang === "auto"
          ? "Detect the client's language from their messages and write the reply in THAT EXACT SAME LANGUAGE."
          : `Write the reply in ${LANG_LABEL[body.target_lang]}.`;

      const threadText = body.conversation
        .map((m) => `${m.sender === "client" ? "CLIENT" : "SUPPORT"}: ${m.text}`)
        .join("\n\n");

      const out = await callOpenAiJson({
        system: [
          "You are the ApazPlayer Support Copilot helping the admin draft a reply to a customer.",
          APAZ_FACTS,
          deviceCtx,
          "",
          langInstruction,
          "If the admin provided a specific instruction, follow it accurately while keeping a polite, natural support tone.",
          "Return ONLY valid JSON with these exact keys:",
          `- "detected_lang": 2-letter ISO code of the reply language (e.g. "fr", "en", "es", "pt", "ar")`,
          `- "summary_fr": 1 short sentence in French summarizing what the client is asking`,
          `- "reply": the ready-to-send reply text (no subject line, no signature)`,
          `- "reply_fr": faithful French translation of "reply" (empty string "" if detected_lang is already "fr")`,
        ].join("\n"),
        user: [
          `Channel: ${body.channel}`,
          body.subject ? `Subject: ${body.subject}` : "",
          body.client_email ? `Client email: ${body.client_email}` : "",
          body.instruction ? `ADMIN INSTRUCTION: ${body.instruction}` : "",
          "",
          "CONVERSATION:",
          threadText,
        ]
          .filter(Boolean)
          .join("\n"),
        maxTokens: 900,
        temperature: 0.25,
      });

      const detected =
        typeof out.detected_lang === "string" ? out.detected_lang.toLowerCase().slice(0, 5) : "fr";
      return NextResponse.json({
        detected_lang: detected,
        summary_fr: typeof out.summary_fr === "string" ? out.summary_fr.trim() : "",
        reply: typeof out.reply === "string" ? out.reply.trim() : "",
        reply_fr:
          detected === "fr"
            ? ""
            : typeof out.reply_fr === "string"
              ? out.reply_fr.trim()
              : "",
      });
    }

    // action === "rewrite"
    const langInstruction =
      body.target_lang === "auto"
        ? "Keep the same language as the draft unless the instruction explicitly asks to translate into another language."
        : `Write the final result in ${LANG_LABEL[body.target_lang]}.`;

    const out = await callOpenAiJson({
      system: [
        "You are the ApazPlayer Support Copilot helping the admin polish, reformulate, or translate a reply before sending it to a customer.",
        APAZ_FACTS,
        langInstruction,
        "Preserve MAC addresses, codes (APZ-..., VIP-...), emails, and URLs untouched.",
        "Return ONLY valid JSON with these exact keys:",
        `- "detected_lang": 2-letter ISO code of the resulting reply (e.g. "fr", "en", "es", "pt", "ar")`,
        `- "reply": the rewritten/translated reply text (no signature)`,
        `- "reply_fr": faithful French translation of "reply" (empty string "" if detected_lang is already "fr")`,
      ].join("\n"),
      user: [
        body.context_subject ? `Context subject: ${body.context_subject}` : "",
        body.instruction ? `INSTRUCTION: ${body.instruction}` : "INSTRUCTION: Améliore la formulation pour qu'elle soit claire, polie et concise.",
        "",
        "DRAFT TO REWRITE:",
        body.draft,
      ]
        .filter(Boolean)
        .join("\n"),
      maxTokens: 900,
      temperature: 0.25,
    });

    const detected =
      typeof out.detected_lang === "string" ? out.detected_lang.toLowerCase().slice(0, 5) : "fr";
    return NextResponse.json({
      detected_lang: detected,
      reply: typeof out.reply === "string" ? out.reply.trim() : "",
      reply_fr:
        detected === "fr"
          ? ""
          : typeof out.reply_fr === "string"
            ? out.reply_fr.trim()
            : "",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Erreur IA inattendue.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

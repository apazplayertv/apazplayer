import { NextResponse } from "next/server";
import { z } from "zod";
import type { PanelLang } from "@/lib/i18n";
import { enforceIpGuard } from "@/lib/ip-guard";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { runSupportAi, SUPPORT_AI_FALLBACKS } from "@/lib/support-ai-engine";
import { getVipSession } from "@/lib/vip-auth";

export const runtime = "nodejs";

const RequestSchema = z.object({
  message: z.string().trim().min(1).max(600),
  lang: z
    .enum(["fr", "en", "es", "pt", "ar", "ja", "zh", "ru", "de", "it", "nl"])
    .optional()
    .default("fr"),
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

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`support:ai:${ip}`, 25, 15 * 60_000);

  let body: z.infer<typeof RequestSchema>;
  try {
    body = RequestSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Message invalide." }, { status: 400 });
  }

  const lang = body.lang as PanelLang;
  const fb = SUPPORT_AI_FALLBACKS[lang] || SUPPORT_AI_FALLBACKS.fr;

  if (!rl.allowed) {
    return NextResponse.json({ error: fb.rateLimited, should_escalate: true }, { status: 429 });
  }

  const vipSession = body.is_vip ? await getVipSession() : null;

  // Block suspicious IPs (VPN, proxy, Tor, datacenter, abuser, crawler, gov, manual rules)
  // except for the admin MASTER session.
  if (vipSession?.code !== "MASTER") {
    const guard = await enforceIpGuard(request, { source: "support_ai" });
    if (guard.blockedResponse) return guard.blockedResponse;
  }

  const result = await runSupportAi({
    request,
    message: body.message,
    lang,
    history: body.history,
    vipSession,
  });

  return NextResponse.json(result);
}

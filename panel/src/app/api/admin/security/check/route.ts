import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePanelUser } from "@/lib/auth";
import {
  evaluateClassification,
  isPrivateIp,
  loadIpGuardConfig,
  lookupAndCacheIp,
  normalizeIp,
} from "@/lib/ip-guard";

export const runtime = "nodejs";

const CheckSchema = z.object({
  ip: z.string().min(3).max(64),
  forceRefresh: z.boolean().optional(),
});

export async function POST(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: z.infer<typeof CheckSchema>;
  try {
    body = CheckSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Adresse IP invalide." }, { status: 400 });
  }

  const ip = normalizeIp(body.ip);
  if (!ip) {
    return NextResponse.json({ error: "Format d'adresse IP invalide." }, { status: 400 });
  }
  if (isPrivateIp(ip)) {
    return NextResponse.json({
      ok: true,
      ip,
      private: true,
      classification: null,
      decision: { allow: true, reason: "private_ip", flags: ["PRIVATE"] },
    });
  }

  const { settings, rules, schemaReady } = await loadIpGuardConfig();
  const classification = await lookupAndCacheIp(ip, {
    forceRefresh: body.forceRefresh,
    ttlHours: settings.cache_ttl_hours,
    persist: schemaReady,
  });

  if (!classification) {
    return NextResponse.json(
      { error: "Impossible d'interroger ipapi.is pour cette adresse IP." },
      { status: 502 }
    );
  }

  const decision = evaluateClassification(classification, settings, rules);

  return NextResponse.json({
    ok: true,
    ip,
    private: false,
    classification,
    decision,
  });
}

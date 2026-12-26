import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePanelUser } from "@/lib/auth";
import { getClientIp } from "@/lib/rate-limit";
import { getSupportPresenceConfig, setSupportPresenceConfig } from "@/lib/support-presence";
import { translateToAllPanelLangs } from "@/lib/telegram-translate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UpdateSchema = z.object({
  mode: z.enum(["auto", "online", "offline"]),
  /** Quick duration shortcut in minutes (1..10080). Ignored when mode !== "offline". */
  durationMinutes: z.number().int().min(1).max(10_080).nullable().optional(),
  /** Explicit ISO UTC return timestamp. Takes precedence over durationMinutes if provided. */
  returnAt: z.string().trim().min(1).nullable().optional(),
  reason: z
    .enum(["break", "back_soon", "away", "after_hours", "holiday"])
    .nullable()
    .optional(),
  /** Optional manual return message shown to users when offline. */
  customMessage: z.string().trim().max(200).nullable().optional(),
});

export async function GET() {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const config = await getSupportPresenceConfig();
  return NextResponse.json(config, {
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}

export async function PATCH(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: z.infer<typeof UpdateSchema>;
  try {
    body = UpdateSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Paramètres invalides." }, { status: 400 });
  }

  let returnAt: string | null = null;
  if (body.mode === "offline") {
    if (body.returnAt !== undefined) {
      if (body.returnAt === null) {
        returnAt = null;
      } else {
        const parsed = new Date(body.returnAt);
        if (Number.isNaN(parsed.getTime())) {
          return NextResponse.json({ error: "Heure de retour invalide." }, { status: 400 });
        }
        returnAt = parsed.toISOString();
      }
    } else if (typeof body.durationMinutes === "number" && body.durationMinutes > 0) {
      returnAt = new Date(Date.now() + body.durationMinutes * 60_000).toISOString();
    }
  }

  try {
    const customMessage = body.mode === "offline" ? (body.customMessage ?? null) : null;
    const customMessageTranslations = customMessage
      ? await translateToAllPanelLangs(customMessage).catch(() => null)
      : null;

    const saved = await setSupportPresenceConfig({
      mode: body.mode,
      returnAt,
      reason: body.mode === "offline" ? (body.reason ?? null) : null,
      customMessage,
      customMessageTranslations,
      actorId: auth.profile.id,
      actorRole: auth.profile.role,
      ipAddress: getClientIp(request),
    });

    return NextResponse.json(saved, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (err) {
    console.error("[admin/support-status] update failed:", err);
    return NextResponse.json(
      { error: "Impossible d'enregistrer le statut de support." },
      { status: 500 }
    );
  }
}

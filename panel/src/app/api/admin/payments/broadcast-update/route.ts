import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePanelUser, writeAuditLog } from "@/lib/auth";
import { sendBulkSupportEmails, type MailLocale } from "@/lib/mail";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { buildUpdateAnnouncementEmail } from "@/lib/update-email";

const BroadcastUpdateSchema = z.object({
  payment_ids: z.array(z.string().uuid()).min(1).max(200),
  version: z.string().trim().min(1).max(32),
  platform: z.string().trim().max(32).default("auto"),
  notes_by_locale: z
    .object({
      fr: z.string().max(1500).optional(),
      en: z.string().max(1500).optional(),
      es: z.string().max(1500).optional(),
      pt: z.string().max(1500).optional(),
      ar: z.string().max(1500).optional(),
    })
    .optional(),
});

export async function POST(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: z.infer<typeof BroadcastUpdateSchema>;
  try {
    body = BroadcastUpdateSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Paramètres d'envoi invalides." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const { data: payments, error: payErr } = await admin
    .from("payments")
    .select("id, kind, status, device_id, customer_email, metadata, created_at")
    .in("id", body.payment_ids)
    .eq("status", "completed")
    .in("kind", ["b2c_1y", "b2c_lifetime"])
    .order("created_at", { ascending: false });

  if (payErr) {
    return NextResponse.json({ error: "Impossible de charger les paiements sélectionnés." }, { status: 500 });
  }

  const rows = payments || [];
  if (rows.length === 0) {
    return NextResponse.json({ error: "Aucun paiement client valide sélectionné." }, { status: 400 });
  }

  const deviceIds = Array.from(
    new Set(rows.map((p) => p.device_id).filter((id): id is string => Boolean(id)))
  );
  const macs = Array.from(
    new Set(
      rows
        .map((p) => {
          const meta = (p.metadata || {}) as Record<string, unknown>;
          return typeof meta.mac_address === "string" ? meta.mac_address : null;
        })
        .filter((m): m is string => Boolean(m))
    )
  );

  type DeviceInfo = {
    id: string;
    mac_address: string;
    country_code: string | null;
    platform: string | null;
    app_version: string | null;
  };
  const deviceById = new Map<string, DeviceInfo>();
  const deviceByMac = new Map<string, DeviceInfo>();

  if (deviceIds.length > 0) {
    const { data: devs } = await admin
      .from("devices")
      .select("id, mac_address, country_code, platform, app_version")
      .in("id", deviceIds);
    for (const d of (devs || []) as DeviceInfo[]) {
      deviceById.set(d.id, d);
      deviceByMac.set(d.mac_address, d);
    }
  }
  if (macs.length > 0) {
    const { data: devs } = await admin
      .from("devices")
      .select("id, mac_address, country_code, platform, app_version")
      .in("mac_address", macs);
    for (const d of (devs || []) as DeviceInfo[]) {
      deviceById.set(d.id, d);
      deviceByMac.set(d.mac_address, d);
    }
  }

  // Deduplicate by lowercase email so each customer receives at most 1 email
  const seenEmails = new Set<string>();
  const messages = [];
  const byLocale: Record<MailLocale, number> = { fr: 0, en: 0, es: 0, pt: 0, ar: 0, ja: 0, zh: 0, ru: 0, de: 0, it: 0, nl: 0, pl: 0, tr: 0 };
  let skipped = 0;

  for (const p of rows) {
    const rawEmail = (p.customer_email || "").trim();
    if (!rawEmail || !rawEmail.includes("@")) {
      skipped++;
      continue;
    }
    const key = rawEmail.toLowerCase();
    if (seenEmails.has(key)) {
      skipped++;
      continue;
    }
    seenEmails.add(key);

    const meta = (p.metadata || {}) as Record<string, unknown>;
    const metaMac = typeof meta.mac_address === "string" ? meta.mac_address : null;
    const device =
      (p.device_id ? deviceById.get(p.device_id) : undefined) ||
      (metaMac ? deviceByMac.get(metaMac) : undefined) ||
      null;

    const { locale, message } = buildUpdateAnnouncementEmail({
      to: rawEmail,
      version: body.version,
      countryCode: device?.country_code ?? null,
      platform: device?.platform ?? null,
      appVersion: device?.app_version ?? null,
      overridePlatform: body.platform,
      notesByLocale: body.notes_by_locale,
    });
    byLocale[locale]++;
    messages.push(message);
  }

  if (messages.length === 0) {
    return NextResponse.json(
      { error: "Aucune adresse e-mail client exploitable dans la sélection." },
      { status: 400 }
    );
  }

  try {
    const result = await sendBulkSupportEmails(messages);

    await writeAuditLog({
      actorId: auth.profile.id,
      actorRole: "super_admin",
      action: "admin.payments.broadcast_update",
      targetType: "payments",
      targetId: `v${body.version.replace(/^v/i, "")}`,
      metadata: {
        version: body.version,
        platform: body.platform,
        unique_recipients: messages.length,
        sent: result.sent,
        failed: result.failed,
        skipped,
        by_locale: byLocale,
      },
    });

    return NextResponse.json({
      ok: true,
      unique_recipients: messages.length,
      sent: result.sent,
      failed: result.failed,
      skipped,
      by_locale: byLocale,
      errors: result.errors,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Échec de l'envoi groupé.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

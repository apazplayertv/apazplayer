import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePanelUser } from "@/lib/auth";
import { createSupabaseAdmin } from "@/lib/supabase/server";

const MarkSeenSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(200),
});

export async function POST(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: z.infer<typeof MarkSeenSchema>;
  try {
    body = MarkSeenSchema.parse(await request.json());
  } catch {
    return NextResponse.json(
      { error: "Liste d'identifiants de paiement invalide." },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdmin();
  const uniqueIds = Array.from(new Set(body.ids));

  const { data: rows, error: fetchErr } = await admin
    .from("payments")
    .select("id, metadata")
    .eq("status", "completed")
    .in("id", uniqueIds);

  if (fetchErr) {
    return NextResponse.json(
      { error: "Impossible de charger les paiements." },
      { status: 500 }
    );
  }

  const nowIso = new Date().toISOString();
  const toUpdate = (rows || []).filter((row) => {
    const meta = (row.metadata || {}) as Record<string, unknown>;
    return typeof meta.admin_seen_at !== "string" || !meta.admin_seen_at;
  });

  if (toUpdate.length === 0) {
    return NextResponse.json({ ok: true, updated: 0, seen_at: nowIso });
  }

  const results = await Promise.all(
    toUpdate.map((row) => {
      const meta = (row.metadata || {}) as Record<string, unknown>;
      return admin
        .from("payments")
        .update({
          metadata: {
            ...meta,
            admin_seen_at: nowIso,
          },
        })
        .eq("id", row.id)
        .eq("status", "completed");
    })
  );

  const failed = results.filter((r) => r.error);
  if (failed.length === toUpdate.length) {
    return NextResponse.json(
      { error: "Impossible d'enregistrer le statut vu des paiements." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    updated: toUpdate.length - failed.length,
    seen_at: nowIso,
  });
}

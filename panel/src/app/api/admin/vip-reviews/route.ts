import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePanelUser, writeAuditLog } from "@/lib/auth";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import {
  deleteReviewPhoto,
  formatPlatformLabel,
  getReviewMediaType,
  getReviewPhotoUrl,
  isMissingReviewsTable,
} from "@/lib/vip-reviews";

export const runtime = "nodejs";

const PatchSchema = z.discriminatedUnion("action", [
  z.object({
    id: z.string().uuid(),
    action: z.enum(["approve", "reject", "toggle_featured", "delete"]),
  }),
  z.object({
    id: z.string().uuid(),
    action: z.literal("update"),
    comment: z
      .string()
      .trim()
      .min(1, "Le commentaire ne peut pas être vide.")
      .max(600, "Message trop long (600 caractères max)."),
    platform: z
      .string()
      .trim()
      .max(24, "Nom de plateforme trop long (24 caractères max)."),
  }),
]);

export async function GET() {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = createSupabaseAdmin();
  const { data, error } = await admin
    .from("vip_reviews")
    .select(
      "id, device_id, mac_address, member_code, author_name, platform, rating, comment, photo_path, lang, status, featured, created_at, updated_at, approved_at"
    )
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) {
    if (isMissingReviewsTable(error)) {
      return NextResponse.json({ enabled: false, reviews: [] });
    }
    return NextResponse.json({ error: "Lecture impossible." }, { status: 500 });
  }

  const reviews = (data || []).map((r) => ({
    ...r,
    platform_label: formatPlatformLabel(r.platform),
    photo_url: getReviewPhotoUrl(r.photo_path),
    media_type: getReviewMediaType(r.photo_path),
  }));

  return NextResponse.json({ enabled: true, reviews }, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: z.infer<typeof PatchSchema>;
  try {
    body = PatchSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Paramètres invalides." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const { data: row, error: fetchErr } = await admin
    .from("vip_reviews")
    .select("id, photo_path, status, featured, author_name, platform, comment")
    .eq("id", body.id)
    .maybeSingle();

  if (fetchErr || !row) {
    return NextResponse.json({ error: "Avis introuvable." }, { status: 404 });
  }

  if (body.action === "delete") {
    const { error: delErr } = await admin.from("vip_reviews").delete().eq("id", row.id);
    if (delErr) {
      return NextResponse.json({ error: "Suppression impossible." }, { status: 500 });
    }
    if (row.photo_path) {
      void deleteReviewPhoto(admin, row.photo_path);
    }
    await writeAuditLog({
      actorId: auth.profile.id,
      actorRole: auth.profile.role,
      action: "vip.review_deleted",
      targetType: "vip_review",
      targetId: row.id,
      metadata: { author_name: row.author_name },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "approve") {
    const nowIso = new Date().toISOString();
    const { error } = await admin
      .from("vip_reviews")
      .update({ status: "approved", approved_at: nowIso, updated_at: nowIso })
      .eq("id", row.id);
    if (error) {
      return NextResponse.json({ error: "Validation impossible." }, { status: 500 });
    }
    await writeAuditLog({
      actorId: auth.profile.id,
      actorRole: auth.profile.role,
      action: "vip.review_approved",
      targetType: "vip_review",
      targetId: row.id,
      metadata: { author_name: row.author_name },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "reject") {
    const { error } = await admin
      .from("vip_reviews")
      .update({ status: "rejected", featured: false, updated_at: new Date().toISOString() })
      .eq("id", row.id);
    if (error) {
      return NextResponse.json({ error: "Refus impossible." }, { status: 500 });
    }
    await writeAuditLog({
      actorId: auth.profile.id,
      actorRole: auth.profile.role,
      action: "vip.review_rejected",
      targetType: "vip_review",
      targetId: row.id,
      metadata: { author_name: row.author_name },
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "toggle_featured") {
    const nextFeatured = !row.featured;
    const { error } = await admin
      .from("vip_reviews")
      .update({ featured: nextFeatured, updated_at: new Date().toISOString() })
      .eq("id", row.id);
    if (error) {
      return NextResponse.json({ error: "Mise à jour impossible." }, { status: 500 });
    }
    return NextResponse.json({ ok: true, featured: nextFeatured });
  }

  if (body.action === "update") {
    const nextPlatform = body.platform.toLowerCase();
    const { error } = await admin
      .from("vip_reviews")
      .update({
        comment: body.comment,
        platform: nextPlatform,
        updated_at: new Date().toISOString(),
      })
      .eq("id", row.id);
    if (error) {
      return NextResponse.json({ error: "Modification impossible." }, { status: 500 });
    }
    await writeAuditLog({
      actorId: auth.profile.id,
      actorRole: auth.profile.role,
      action: "vip.review_updated",
      targetType: "vip_review",
      targetId: row.id,
      metadata: {
        author_name: row.author_name,
        previous_platform: row.platform,
        platform: nextPlatform,
        comment_changed: row.comment !== body.comment,
      },
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Action inconnue." }, { status: 400 });
}

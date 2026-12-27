import { NextResponse } from "next/server";
import { z } from "zod";
import { writeAuditLog } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";
import { getVipSession } from "@/lib/vip-auth";
import { resolveSessionDevice } from "@/lib/vip-bonus";
import {
  deleteReviewPhoto,
  formatPlatformLabel,
  getReviewMediaType,
  getReviewPhotoUrl,
  isMissingReviewsTable,
  type PublicVipReview,
  type VipReviewStatus,
} from "@/lib/vip-reviews";

export const runtime = "nodejs";

const LANGS = ["fr", "en", "es", "pt", "ar", "ja", "zh", "ru", "de", "it", "nl", "pl", "tr"] as const;

const ReviewSchema = z.object({
  author_name: z
    .string()
    .trim()
    .min(2, "Indiquez un pseudo (2 caractères minimum).")
    .max(40, "Pseudo trop long (40 caractères max)."),
  rating: z.number().int().min(1).max(5),
  comment: z
    .string()
    .trim()
    .min(8, "Écrivez un petit message (8 caractères minimum).")
    .max(600, "Message trop long (600 caractères max)."),
  photo_path: z
    .string()
    .trim()
    .max(220)
    .nullable()
    .optional(),
  lang: z.enum(LANGS).optional().default("fr"),
});

export async function GET() {
  const session = await getVipSession();
  if (!session) {
    return NextResponse.json({ error: "Accès membre requis." }, { status: 401 });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ enabled: false, reviews: [], stats: { count: 0, average: 0 }, my_review: null, can_submit: false });
  }

  try {
    const admin = createSupabaseAdmin();
    const [device, approvedRes] = await Promise.all([
      resolveSessionDevice(admin, session),
      admin
        .from("vip_reviews")
        .select("id, mac_address, author_name, platform, rating, comment, photo_path, featured, created_at, approved_at")
        .eq("status", "approved")
        .order("featured", { ascending: false })
        .order("approved_at", { ascending: false, nullsFirst: false })
        .order("created_at", { ascending: false })
        .limit(40),
    ]);

    if (approvedRes.error) {
      if (isMissingReviewsTable(approvedRes.error)) {
        return NextResponse.json({ enabled: false, reviews: [], stats: { count: 0, average: 0 }, my_review: null, can_submit: false });
      }
      console.error("[vip/reviews] GET failed:", approvedRes.error);
      return NextResponse.json({ error: "Impossible de charger les avis." }, { status: 500 });
    }

    const myMac = device?.mac_address?.toUpperCase() || null;
    const approvedRows = approvedRes.data || [];

    const reviews: PublicVipReview[] = approvedRows.map((r) => ({
      id: r.id,
      author_name: r.author_name,
      platform: formatPlatformLabel(r.platform),
      rating: Number(r.rating) || 5,
      comment: r.comment,
      photo_url: getReviewPhotoUrl(r.photo_path),
      media_type: getReviewMediaType(r.photo_path),
      featured: Boolean(r.featured),
      created_at: r.approved_at || r.created_at,
      is_mine: Boolean(myMac && String(r.mac_address || "").toUpperCase() === myMac),
    }));

    let myReview: PublicVipReview | null = null;
    if (device) {
      const { data: own } = await admin
        .from("vip_reviews")
        .select("id, author_name, platform, rating, comment, photo_path, featured, status, created_at")
        .eq("mac_address", device.mac_address)
        .maybeSingle();
      if (own) {
        myReview = {
          id: own.id,
          author_name: own.author_name,
          platform: formatPlatformLabel(own.platform),
          rating: Number(own.rating) || 5,
          comment: own.comment,
          photo_url: getReviewPhotoUrl(own.photo_path),
          media_type: getReviewMediaType(own.photo_path),
          photo_path: own.photo_path || null,
          featured: Boolean(own.featured),
          status: own.status as VipReviewStatus,
          created_at: own.created_at,
          is_mine: true,
        };
      }
    }

    const count = reviews.length;
    const average =
      count > 0
        ? Math.round((reviews.reduce((sum, r) => sum + r.rating, 0) / count) * 10) / 10
        : 0;

    return NextResponse.json(
      {
        enabled: true,
        reviews,
        stats: { count, average },
        my_review: myReview,
        can_submit: Boolean(device),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[vip/reviews] GET exception:", err);
    return NextResponse.json({ enabled: false, reviews: [], stats: { count: 0, average: 0 }, my_review: null, can_submit: false });
  }
}

export async function POST(request: Request) {
  const session = await getVipSession();
  if (!session) {
    return NextResponse.json({ error: "Accès membre requis." }, { status: 401 });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Service indisponible." }, { status: 503 });
  }

  const ip = getClientIp(request);
  const limit = checkRateLimit(`vip-review:${ip}`, 5, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Trop de tentatives. Réessayez dans un instant." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
    );
  }

  let body: z.infer<typeof ReviewSchema>;
  try {
    body = ReviewSchema.parse(await request.json());
  } catch (err) {
    const msg = err instanceof z.ZodError ? err.issues[0]?.message : "Données invalides.";
    return NextResponse.json({ error: msg || "Données invalides." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const device = await resolveSessionDevice(admin, session);
  if (!device) {
    return NextResponse.json({ error: "Appareil introuvable pour ce code membre." }, { status: 404 });
  }

  // Ensure photo_path (if provided) strictly belongs to this device's folder
  let cleanPhotoPath: string | null = null;
  if (body.photo_path) {
    const p = body.photo_path.replace(/^\/+/, "");
    const prefix = `${device.id}/`;
    if (!p.startsWith(prefix) || p.includes("..")) {
      return NextResponse.json({ error: "Photo invalide." }, { status: 400 });
    }
    cleanPhotoPath = p;
  }

  // Fetch device platform + existing review (to clean up replaced photo)
  const [devRowRes, existingRes] = await Promise.all([
    admin.from("devices").select("platform").eq("id", device.id).maybeSingle(),
    admin.from("vip_reviews").select("id, photo_path").eq("mac_address", device.mac_address).maybeSingle(),
  ]);

  const platform = String(devRowRes.data?.platform || "");
  const oldPhotoPath = existingRes.data?.photo_path || null;

  const nowIso = new Date().toISOString();
  const { data: saved, error: saveErr } = await admin
    .from("vip_reviews")
    .upsert(
      {
        device_id: device.id,
        mac_address: device.mac_address,
        member_code: session.code,
        author_name: body.author_name,
        platform,
        rating: body.rating,
        comment: body.comment,
        photo_path: cleanPhotoPath,
        lang: body.lang,
        status: "pending",
        ip_address: ip,
        updated_at: nowIso,
      },
      { onConflict: "mac_address" }
    )
    .select("id, author_name, platform, rating, comment, photo_path, featured, status, created_at")
    .single();

  if (saveErr || !saved) {
    console.error("[vip/reviews] POST upsert failed:", saveErr);
    if (isMissingReviewsTable(saveErr)) {
      return NextResponse.json({ error: "Section avis momentanément indisponible." }, { status: 503 });
    }
    return NextResponse.json({ error: "Impossible d'enregistrer votre avis." }, { status: 500 });
  }

  if (oldPhotoPath && oldPhotoPath !== cleanPhotoPath) {
    void deleteReviewPhoto(admin, oldPhotoPath);
  }

  await writeAuditLog({
    actorRole: "member",
    action: "vip.review_submitted",
    targetType: "vip_review",
    targetId: saved.id,
    metadata: {
      member_code: session.code,
      rating: body.rating,
      has_photo: Boolean(cleanPhotoPath),
      platform,
    },
    ipAddress: ip,
  });

  const myReview: PublicVipReview = {
    id: saved.id,
    author_name: saved.author_name,
    platform: formatPlatformLabel(saved.platform),
    rating: Number(saved.rating) || 5,
    comment: saved.comment,
    photo_url: getReviewPhotoUrl(saved.photo_path),
    media_type: getReviewMediaType(saved.photo_path),
    photo_path: saved.photo_path || null,
    featured: Boolean(saved.featured),
    status: saved.status as VipReviewStatus,
    created_at: saved.created_at,
    is_mine: true,
  };

  return NextResponse.json({ ok: true, my_review: myReview }, { status: 201 });
}

export async function DELETE() {
  const session = await getVipSession();
  if (!session) {
    return NextResponse.json({ error: "Accès membre requis." }, { status: 401 });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Service indisponible." }, { status: 503 });
  }

  const admin = createSupabaseAdmin();
  const device = await resolveSessionDevice(admin, session);
  if (!device) {
    return NextResponse.json({ error: "Appareil introuvable." }, { status: 404 });
  }

  const { data: existing } = await admin
    .from("vip_reviews")
    .select("id, photo_path")
    .eq("mac_address", device.mac_address)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ ok: true });
  }

  await admin.from("vip_reviews").delete().eq("id", existing.id);
  if (existing.photo_path) {
    void deleteReviewPhoto(admin, existing.photo_path);
  }

  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";
import { getVipSession } from "@/lib/vip-auth";
import { resolveSessionDevice } from "@/lib/vip-bonus";
import { createSignedReviewMediaUpload, uploadReviewPhoto } from "@/lib/vip-reviews";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const session = await getVipSession();
  if (!session) {
    return NextResponse.json({ error: "Accès membre requis." }, { status: 401 });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Service indisponible." }, { status: 503 });
  }

  const ip = getClientIp(request);
  const limit = checkRateLimit(`vip-review-photo:${ip}`, 10, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Trop d'envois. Réessayez dans un instant." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
    );
  }

  const admin = createSupabaseAdmin();
  const device = await resolveSessionDevice(admin, session);
  if (!device) {
    return NextResponse.json({ error: "Appareil introuvable pour ce code membre." }, { status: 404 });
  }

  const contentTypeHeader = (request.headers.get("content-type") || "").toLowerCase();

  // Preferred mode: JSON request -> returns a Supabase direct signed upload URL
  // Bypasses Vercel's 4.5 MB body limit so videos up to 25 MB upload reliably!
  if (contentTypeHeader.includes("application/json")) {
    let body: { filename?: string; content_type?: string; size?: number };
    try {
      body = (await request.json()) as { filename?: string; content_type?: string; size?: number };
    } catch {
      return NextResponse.json({ error: "Requête JSON invalide." }, { status: 400 });
    }

    try {
      const signed = await createSignedReviewMediaUpload(admin, device.id, {
        filename: String(body.filename || ""),
        contentType: String(body.content_type || ""),
        size: Number(body.size || 0),
      });
      return NextResponse.json(
        {
          photo_path: signed.path,
          photo_url: signed.url,
          signed_url: signed.signedUrl,
          content_type: signed.contentType,
          media_type: signed.mediaType,
        },
        { status: 201 }
      );
    } catch (err) {
      return NextResponse.json(
        { error: (err as Error).message || "Impossible de préparer l'envoi du fichier." },
        { status: 400 }
      );
    }
  }

  // Fallback multipart mode for direct small image uploads
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Requête multipart invalide." }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Aucun fichier fourni." }, { status: 400 });
  }

  try {
    const uploaded = await uploadReviewPhoto(admin, device.id, file);
    return NextResponse.json(
      { photo_path: uploaded.path, photo_url: uploaded.url, media_type: uploaded.mediaType },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message || "Impossible d'envoyer l'image." },
      { status: 400 }
    );
  }
}

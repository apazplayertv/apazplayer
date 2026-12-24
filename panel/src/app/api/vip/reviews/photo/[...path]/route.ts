import { NextResponse } from "next/server";
import { getAuthenticatedProfile } from "@/lib/auth";
import { createSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";
import { getVipSession } from "@/lib/vip-auth";
import { resolveSessionDevice } from "@/lib/vip-bonus";
import { VIP_REVIEWS_BUCKET } from "@/lib/vip-reviews";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ path: string[] }> }
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Service indisponible." }, { status: 503 });
  }

  const { path: segments } = await context.params;
  if (!Array.isArray(segments) || segments.length !== 2) {
    return NextResponse.json({ error: "Média introuvable." }, { status: 404 });
  }
  const [deviceFolder, fileName] = segments;
  if (
    !/^[0-9a-f-]{36}$/i.test(deviceFolder) ||
    !/^[0-9a-f-]{36}\.(jpg|png|webp|gif|mp4|mov|webm)$/i.test(fileName)
  ) {
    return NextResponse.json({ error: "Média introuvable." }, { status: 404 });
  }

  const storagePath = `${deviceFolder}/${fileName}`;
  const admin = createSupabaseAdmin();

  // Check authorization: super_admin OR VIP member viewing an approved review or their own uploaded media
  const panelUser = await getAuthenticatedProfile();
  const isAdmin = panelUser?.role === "super_admin";

  if (!isAdmin) {
    const vipSession = await getVipSession();
    if (!vipSession) {
      return NextResponse.json({ error: "Accès refusé." }, { status: 401 });
    }

    const device = await resolveSessionDevice(admin, vipSession);
    const isOwner = Boolean(device && device.id.toLowerCase() === deviceFolder.toLowerCase());

    if (!isOwner) {
      const { data: review } = await admin
        .from("vip_reviews")
        .select("id")
        .eq("photo_path", storagePath)
        .eq("status", "approved")
        .maybeSingle();
      if (!review) {
        return NextResponse.json({ error: "Média introuvable." }, { status: 404 });
      }
    }
  }

  // Redirect to a 1-hour Supabase Storage signed URL so videos support native
  // HTTP 206 Range requests (required for iOS Safari) and bypass Vercel's 4.5 MB response limit.
  const { data: signed, error } = await admin.storage
    .from(VIP_REVIEWS_BUCKET)
    .createSignedUrl(storagePath, 3600);

  if (error || !signed?.signedUrl) {
    return NextResponse.json({ error: "Média introuvable." }, { status: 404 });
  }

  return NextResponse.redirect(signed.signedUrl, {
    status: 307,
    headers: {
      "Cache-Control": "private, max-age=300",
    },
  });
}

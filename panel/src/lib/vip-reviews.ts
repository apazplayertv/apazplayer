import type { SupabaseClient } from "@supabase/supabase-js";

export const VIP_REVIEWS_BUCKET = "vip-review-photos";
export const MAX_REVIEW_PHOTO_BYTES = 5 * 1024 * 1024; // 5 MB for images
export const MAX_REVIEW_VIDEO_BYTES = 25 * 1024 * 1024; // 25 MB for short videos
export const ALLOWED_REVIEW_PHOTO_ACCEPT = "image/jpeg,image/png,image/webp,image/gif";
export const ALLOWED_REVIEW_MEDIA_ACCEPT =
  "image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime,video/webm";

const ALLOWED_BUCKET_MIMES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "video/mp4",
  "video/quicktime",
  "video/webm",
];

export type VipReviewStatus = "pending" | "approved" | "rejected";
export type VipReviewMediaType = "image" | "video";

export interface PublicVipReview {
  id: string;
  author_name: string;
  platform: string;
  rating: number;
  comment: string;
  photo_url: string | null;
  media_type?: VipReviewMediaType | null;
  featured: boolean;
  created_at: string;
  status?: VipReviewStatus;
  photo_path?: string | null;
  is_mine?: boolean;
}

export function isMissingReviewsTable(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return err.code === "42P01" || err.code === "PGRST205" || /vip_reviews/i.test(err.message || "");
}

export const VIP_REVIEW_PLATFORM_OPTIONS = [
  { value: "ps5", label: "PlayStation 5" },
  { value: "android_tv", label: "Android TV" },
  { value: "android", label: "Android" },
  { value: "windows", label: "Windows" },
  { value: "macos", label: "macOS" },
  { value: "webos", label: "LG webOS" },
  { value: "tizen", label: "Samsung TV" },
  { value: "ios", label: "iOS" },
] as const;

export function formatPlatformLabel(raw: string | null | undefined): string {
  const s = String(raw || "").trim().toLowerCase();
  if (!s) return "ApazPlayer";
  if (s === "ps5") return "PlayStation 5";
  if (s === "android_tv" || s === "androidtv") return "Android TV";
  if (s === "android") return "Android";
  if (s === "windows" || s === "win32") return "Windows";
  if (s === "macos" || s === "darwin" || s === "mac") return "macOS";
  if (s === "webos" || s === "lg") return "LG webOS";
  if (s === "tizen" || s === "samsung") return "Samsung TV";
  if (s === "ios") return "iOS";
  return s.slice(0, 24);
}

export function getReviewMediaType(pathOrUrl: string | null | undefined): VipReviewMediaType | null {
  if (!pathOrUrl) return null;
  const clean = pathOrUrl.split("?")[0].toLowerCase();
  if (/\.(mp4|mov|webm)$/.test(clean)) return "video";
  if (/\.(jpg|jpeg|png|webp|gif)$/.test(clean)) return "image";
  return "image";
}

export function getReviewPhotoUrl(path: string | null | undefined): string | null {
  if (!path) return null;
  const encoded = path
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
  return `/api/vip/reviews/photo/${encoded}`;
}

export function validateReviewMediaMeta(params: {
  filename: string;
  contentType?: string;
  size: number;
}):
  | { ok: true; ext: string; mime: string; mediaType: VipReviewMediaType }
  | { ok: false; error: string } {
  const size = Number(params.size || 0);
  if (!Number.isFinite(size) || size <= 0) {
    return { ok: false, error: "Fichier vide ou invalide." };
  }

  const rawExt = (String(params.filename || "").split(".").pop() || "").toLowerCase();
  const rawMime = String(params.contentType || "").toLowerCase().split(";")[0].trim();

  // Video formats
  if (
    rawExt === "mp4" ||
    rawMime === "video/mp4" ||
    rawExt === "mov" ||
    rawMime === "video/quicktime" ||
    rawExt === "webm" ||
    rawMime === "video/webm"
  ) {
    if (size > MAX_REVIEW_VIDEO_BYTES) {
      return { ok: false, error: "Vidéo trop lourde (max 25 Mo)." };
    }
    if (rawExt === "mov" || rawMime === "video/quicktime") {
      return { ok: true, ext: "mov", mime: "video/quicktime", mediaType: "video" };
    }
    if (rawExt === "webm" || rawMime === "video/webm") {
      return { ok: true, ext: "webm", mime: "video/webm", mediaType: "video" };
    }
    return { ok: true, ext: "mp4", mime: "video/mp4", mediaType: "video" };
  }

  // Image formats
  if (
    rawExt === "jpg" ||
    rawExt === "jpeg" ||
    rawMime === "image/jpeg" ||
    rawExt === "png" ||
    rawMime === "image/png" ||
    rawExt === "webp" ||
    rawMime === "image/webp" ||
    rawExt === "gif" ||
    rawMime === "image/gif"
  ) {
    if (size > MAX_REVIEW_PHOTO_BYTES) {
      return { ok: false, error: "Image trop lourde (max 5 Mo)." };
    }
    if (rawExt === "png" || rawMime === "image/png") {
      return { ok: true, ext: "png", mime: "image/png", mediaType: "image" };
    }
    if (rawExt === "webp" || rawMime === "image/webp") {
      return { ok: true, ext: "webp", mime: "image/webp", mediaType: "image" };
    }
    if (rawExt === "gif" || rawMime === "image/gif") {
      return { ok: true, ext: "gif", mime: "image/gif", mediaType: "image" };
    }
    return { ok: true, ext: "jpg", mime: "image/jpeg", mediaType: "image" };
  }

  return {
    ok: false,
    error: "Format non supporté. Utilisez une photo (JPG, PNG, WEBP, GIF) ou une vidéo (MP4, MOV, WEBM).",
  };
}

/** Detect image format from magic bytes for direct FormData uploads. */
function detectImageSignature(buf: Buffer): { ext: string; mime: string } | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: "jpg", mime: "image/jpeg" };
  }
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { ext: "png", mime: "image/png" };
  }
  if (buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") {
    return { ext: "webp", mime: "image/webp" };
  }
  const gifHead = buf.toString("ascii", 0, 6);
  if (gifHead === "GIF87a" || gifHead === "GIF89a") {
    return { ext: "gif", mime: "image/gif" };
  }
  return null;
}

let reviewBucketReady = false;

export async function ensureReviewPhotosBucket(admin: SupabaseClient): Promise<void> {
  if (reviewBucketReady) return;
  const { data: existing } = await admin.storage.getBucket(VIP_REVIEWS_BUCKET);
  if (!existing) {
    await admin.storage.createBucket(VIP_REVIEWS_BUCKET, {
      public: false,
      fileSizeLimit: MAX_REVIEW_VIDEO_BYTES,
      allowedMimeTypes: ALLOWED_BUCKET_MIMES,
    });
  } else {
    // Ensure existing bucket supports video MIME types and 25 MB limit
    await admin.storage
      .updateBucket(VIP_REVIEWS_BUCKET, {
        public: false,
        fileSizeLimit: MAX_REVIEW_VIDEO_BYTES,
        allowedMimeTypes: ALLOWED_BUCKET_MIMES,
      })
      .catch(() => {});
  }
  reviewBucketReady = true;
}

export async function createSignedReviewMediaUpload(
  admin: SupabaseClient,
  deviceId: string,
  meta: { filename: string; contentType?: string; size: number }
): Promise<{
  path: string;
  url: string;
  signedUrl: string;
  contentType: string;
  mediaType: VipReviewMediaType;
}> {
  const check = validateReviewMediaMeta(meta);
  if (!check.ok) {
    throw new Error(check.error);
  }
  await ensureReviewPhotosBucket(admin);
  const id = globalThis.crypto.randomUUID();
  const path = `${deviceId}/${id}.${check.ext}`;

  const { data, error } = await admin.storage.from(VIP_REVIEWS_BUCKET).createSignedUploadUrl(path);
  if (error || !data?.signedUrl) {
    throw new Error(error?.message || "Impossible de préparer l'envoi du fichier.");
  }

  return {
    path,
    url: getReviewPhotoUrl(path) as string,
    signedUrl: data.signedUrl,
    contentType: check.mime,
    mediaType: check.mediaType,
  };
}

export async function uploadReviewPhoto(
  admin: SupabaseClient,
  deviceId: string,
  file: File
): Promise<{ path: string; url: string; mediaType: VipReviewMediaType }> {
  if (!file || typeof file.size !== "number" || file.size <= 0) {
    throw new Error("Image vide ou invalide.");
  }
  if (file.size > MAX_REVIEW_PHOTO_BYTES) {
    throw new Error("Image trop lourde (max 5 Mo).");
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  const detected = detectImageSignature(buffer);
  if (!detected) {
    throw new Error("Format non supporté. Utilisez JPG, PNG, WEBP ou GIF.");
  }

  await ensureReviewPhotosBucket(admin);
  const id = globalThis.crypto.randomUUID();
  const path = `${deviceId}/${id}.${detected.ext}`;

  const { error } = await admin.storage.from(VIP_REVIEWS_BUCKET).upload(path, buffer, {
    contentType: detected.mime,
    upsert: false,
  });
  if (error) {
    throw new Error(error.message || "Impossible d'envoyer l'image.");
  }
  return {
    path,
    url: getReviewPhotoUrl(path) as string,
    mediaType: "image",
  };
}

export async function deleteReviewPhoto(admin: SupabaseClient, path: string | null | undefined): Promise<void> {
  if (!path) return;
  await admin.storage.from(VIP_REVIEWS_BUCKET).remove([path]).catch(() => {});
}

export function getMimeFromPhotoPath(path: string): string {
  const ext = (path.split(".").pop() || "").toLowerCase();
  if (ext === "png") return "image/png";
  if (ext === "webp") return "image/webp";
  if (ext === "gif") return "image/gif";
  if (ext === "mp4") return "video/mp4";
  if (ext === "mov") return "video/quicktime";
  if (ext === "webm") return "video/webm";
  return "image/jpeg";
}

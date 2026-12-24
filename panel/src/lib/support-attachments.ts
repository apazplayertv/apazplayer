import type { SupabaseClient } from "@supabase/supabase-js";

export const SUPPORT_ATTACHMENTS_BUCKET = "support-attachments";
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10 MB
export const ALLOWED_ATTACHMENT_ACCEPT =
  "image/png,image/jpeg,image/webp,image/gif,application/pdf,text/plain,.log,.m3u,.m3u8,.json,.zip,audio/*,.webm,.ogg,.m4a,.mp3,.wav,.aac";

const AUDIO_EXTENSIONS = new Set([
  "webm",
  "ogg",
  "mp4",
  "m4a",
  "mp3",
  "wav",
  "aac",
]);

const ALLOWED_EXTENSIONS = new Set([
  "png",
  "jpg",
  "jpeg",
  "webp",
  "gif",
  "pdf",
  "txt",
  "log",
  "m3u",
  "m3u8",
  "json",
  "zip",
  ...AUDIO_EXTENSIONS,
]);

const MIME_BY_EXT: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  pdf: "application/pdf",
  txt: "text/plain; charset=utf-8",
  log: "text/plain; charset=utf-8",
  m3u: "text/plain; charset=utf-8",
  m3u8: "text/plain; charset=utf-8",
  json: "application/json; charset=utf-8",
  zip: "application/zip",
  webm: "audio/webm",
  ogg: "audio/ogg",
  mp4: "audio/mp4",
  m4a: "audio/mp4",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  aac: "audio/aac",
};

export interface MessageAttachment {
  id: string;
  name: string;
  mime: string;
  size: number;
  path: string;
}

const MARKER_REGEX = /\[\[ATTACHMENT:(\{[^\n]+\})\]\]/g;

export function parseMessageAttachments(rawBody: string): {
  text: string;
  attachments: MessageAttachment[];
} {
  const attachments: MessageAttachment[] = [];
  const text = String(rawBody || "")
    .replace(MARKER_REGEX, (_match, jsonStr: string) => {
      try {
        const parsed = JSON.parse(jsonStr) as Partial<MessageAttachment>;
        if (parsed && typeof parsed.path === "string" && typeof parsed.name === "string") {
          attachments.push({
            id: typeof parsed.id === "string" ? parsed.id : globalThis.crypto.randomUUID(),
            name: parsed.name.slice(0, 140),
            mime: typeof parsed.mime === "string" ? parsed.mime : "application/octet-stream",
            size: typeof parsed.size === "number" ? parsed.size : 0,
            path: parsed.path,
          });
        }
      } catch {
        // ignore malformed marker
      }
      return "";
    })
    .trim();
  return { text, attachments };
}

export function formatMessageWithAttachments(
  text: string,
  attachments: MessageAttachment[]
): string {
  const cleanText = text.trim();
  if (!attachments || attachments.length === 0) return cleanText;
  const markers = attachments.map((att) => `[[ATTACHMENT:${JSON.stringify(att)}]]`).join("\n");
  return cleanText ? `${cleanText}\n${markers}` : markers;
}

export function stripAttachmentsForEmail(rawBody: string): string {
  const { text, attachments } = parseMessageAttachments(rawBody);
  if (attachments.length === 0) return text;
  const lines = attachments.map((a) =>
    isAudioAttachment(a)
      ? `🎤 Message vocal (${formatFileSize(a.size)})`
      : `📎 Pièce jointe : ${a.name} (${formatFileSize(a.size)})`
  );
  return [text, ...lines].filter(Boolean).join("\n\n");
}

export function formatFileSize(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 Ko";
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

export function isImageAttachment(att: MessageAttachment): boolean {
  return att.mime.toLowerCase().startsWith("image/");
}

export function isAudioAttachment(att: MessageAttachment): boolean {
  const mime = (att.mime || "").toLowerCase();
  if (mime.startsWith("audio/")) return true;
  const ext = (att.name.split(".").pop() || att.path.split(".").pop() || "").toLowerCase();
  return AUDIO_EXTENSIONS.has(ext);
}

export function getAttachmentUrl(att: MessageAttachment): string {
  const encoded = att.path
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
  return `/api/support/attachments/${encoded}`;
}

export function sanitizeFilename(name: string): string {
  const base = name.split(/[/\\]/).pop() || "fichier";
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/_+/g, "_");
  return cleaned.slice(0, 80) || "fichier";
}

export function validateAttachmentFile(file: File): {
  ok: true;
  ext: string;
  mime: string;
  safeName: string;
} | { ok: false; error: string } {
  if (!file || typeof file.size !== "number" || file.size <= 0) {
    return { ok: false, error: "Fichier vide ou invalide." };
  }
  if (file.size > MAX_ATTACHMENT_BYTES) {
    return { ok: false, error: "Fichier trop volumineux (max 10 Mo)." };
  }
  const safeName = sanitizeFilename(file.name || "fichier");
  const ext = (safeName.split(".").pop() || "").toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return {
      ok: false,
      error:
        "Format non autorisé. Acceptés : images (PNG, JPG, WEBP, GIF), audio (WEBM, OGG, MP4, M4A, MP3, WAV), PDF, TXT, LOG, M3U, JSON, ZIP.",
    };
  }
  const mime = MIME_BY_EXT[ext] || file.type || "application/octet-stream";
  return { ok: true, ext, mime, safeName };
}

let bucketReady = false;

export async function ensureAttachmentsBucket(admin: SupabaseClient): Promise<void> {
  if (bucketReady) return;
  const { data: existing } = await admin.storage.getBucket(SUPPORT_ATTACHMENTS_BUCKET);
  if (!existing) {
    await admin.storage.createBucket(SUPPORT_ATTACHMENTS_BUCKET, {
      public: false,
      fileSizeLimit: MAX_ATTACHMENT_BYTES,
    });
  }
  bucketReady = true;
}

export async function uploadSupportAttachment(
  admin: SupabaseClient,
  ticketId: string,
  file: File
): Promise<MessageAttachment> {
  const check = validateAttachmentFile(file);
  if (!check.ok) {
    throw new Error(check.error);
  }
  await ensureAttachmentsBucket(admin);
  const id = globalThis.crypto.randomUUID();
  const path = `${ticketId}/${id}_${check.safeName}`;
  const buffer = Buffer.from(await file.arrayBuffer());
  const { error } = await admin.storage.from(SUPPORT_ATTACHMENTS_BUCKET).upload(path, buffer, {
    contentType: check.mime,
    upsert: false,
  });
  if (error) {
    throw new Error(error.message || "Échec de l'envoi du fichier.");
  }
  return {
    id,
    name: file.name.slice(0, 140) || check.safeName,
    mime: check.mime,
    size: file.size,
    path,
  };
}

export async function deleteSupportAttachments(
  admin: SupabaseClient,
  attachments: MessageAttachment[]
): Promise<void> {
  if (!attachments || attachments.length === 0) return;
  const paths = attachments.map((a) => a.path).filter(Boolean);
  if (paths.length === 0) return;
  await admin.storage.from(SUPPORT_ATTACHMENTS_BUCKET).remove(paths).catch(() => {});
}

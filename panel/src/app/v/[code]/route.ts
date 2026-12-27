import { NextResponse } from "next/server";

export const runtime = "nodejs";

const VALID_LANGS = new Set(["fr", "en", "es", "pt", "ar", "ja", "zh", "ru", "de", "it", "nl", "pl", "tr"]);

/**
 * Short redirect route for TV / PS5 QR codes:
 *   /v/APZ-XXXXXX?l=fr  ->  /vip?code=APZ-XXXXXX&lang=fr
 * Keeps QR codes compact and fast to scan from a couch across the room.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const cleanCode = String(code || "").trim().toUpperCase();
  const reqUrl = new URL(request.url);
  const rawLang = (reqUrl.searchParams.get("l") || reqUrl.searchParams.get("lang") || "")
    .trim()
    .toLowerCase();
  const target = new URL("/vip", reqUrl.origin);

  if (/^(APZ|VIP)-[A-Z2-9]{6}$/.test(cleanCode)) {
    target.searchParams.set("code", cleanCode);
  }
  if (VALID_LANGS.has(rawLang)) {
    target.searchParams.set("lang", rawLang);
  }

  return NextResponse.redirect(target, 307);
}

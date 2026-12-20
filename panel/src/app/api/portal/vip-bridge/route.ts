import { NextResponse } from "next/server";

export const runtime = "nodejs";

/**
 * Disabled for security: Member Area (/vip) access is strictly gated by
 * Member QR code (?code=APZ-XXXXXX) or manual Member Code entry.
 */
export async function POST() {
  return NextResponse.json(
    { error: "Accès membre requis via QR code ou Code Membre." },
    { status: 403 }
  );
}

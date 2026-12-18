import { NextResponse } from "next/server";
import { clearPortalSessionCookie } from "@/lib/auth";

export async function POST() {
  await clearPortalSessionCookie();
  return NextResponse.json({ ok: true });
}

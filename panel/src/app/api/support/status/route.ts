import { NextResponse } from "next/server";
import { DEFAULT_SUPPORT_PRESENCE } from "@/lib/support-hours";
import { getSupportPresenceConfig } from "@/lib/support-presence";
import { isSupabaseConfigured } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const config = isSupabaseConfigured()
    ? await getSupportPresenceConfig()
    : { ...DEFAULT_SUPPORT_PRESENCE };

  return NextResponse.json(config, {
    headers: {
      "Cache-Control": "no-store, max-age=0",
    },
  });
}

import { NextResponse } from "next/server";
import { createSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";
import { getVipSession } from "@/lib/vip-auth";
import { getActiveVipNewsItems } from "@/lib/vip-news";
import { getVipNewsState } from "@/lib/vip-news-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getVipSession();
  if (!session) {
    return NextResponse.json({ error: "Accès membre requis." }, { status: 401 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ enabled: false, items: [] });
  }

  const state = await getVipNewsState(createSupabaseAdmin());
  return NextResponse.json({
    enabled: state.enabled,
    items: getActiveVipNewsItems(state),
  });
}

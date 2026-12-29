import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePanelUser } from "@/lib/auth";
import { getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import {
  MAX_VIP_NEWS_ITEMS,
  sanitizeVipNewsItems,
  VIP_NEWS_ACTION,
  VIP_NEWS_TARGET,
} from "@/lib/vip-news";
import { getVipNewsState } from "@/lib/vip-news-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NewsItemSchema = z.object({
  id: z.string().min(1).max(64),
  tag: z.enum(["ps5", "android", "windows", "tv", "sync", "feature", "info"]),
  text_fr: z.string().trim().min(1).max(160),
  text_en: z.string().trim().max(160).optional(),
  link_url: z.string().trim().max(300).optional(),
  link_label_fr: z.string().trim().max(40).optional(),
  link_label_en: z.string().trim().max(40).optional(),
  active: z.boolean(),
  created_at: z.string().min(1).max(64),
});

const PutSchema = z.object({
  enabled: z.boolean().optional(),
  items: z.array(NewsItemSchema).max(MAX_VIP_NEWS_ITEMS).optional(),
});

export async function GET() {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const state = await getVipNewsState(createSupabaseAdmin());
  return NextResponse.json(state);
}

export async function PUT(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: z.infer<typeof PutSchema>;
  try {
    body = PutSchema.parse(await request.json());
  } catch {
    return NextResponse.json(
      { error: "Données invalides. Vérifiez les champs (160 caractères max)." },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdmin();
  const current = await getVipNewsState(admin);
  const nextEnabled = typeof body.enabled === "boolean" ? body.enabled : current.enabled;
  const nextItems = Array.isArray(body.items)
    ? sanitizeVipNewsItems(body.items)
    : current.items;

  const updatedAt = new Date().toISOString();
  const { error } = await admin.from("audit_logs").insert({
    actor_id: auth.profile.id,
    actor_role: auth.profile.role,
    action: VIP_NEWS_ACTION,
    target_type: "settings",
    target_id: VIP_NEWS_TARGET,
    metadata: {
      enabled: nextEnabled,
      items: nextItems,
      actor_name: auth.profile.display_name || auth.profile.email,
    },
    ip_address: getClientIp(request),
    created_at: updatedAt,
  });

  if (error) {
    console.error("[vip-news] insert failed:", error);
    return NextResponse.json(
      { error: "Impossible d'enregistrer les actualités." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    ok: true,
    enabled: nextEnabled,
    items: nextItems,
    updated_at: updatedAt,
    updated_by_role: auth.profile.role,
  });
}

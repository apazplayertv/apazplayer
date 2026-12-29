import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePanelUser } from "@/lib/auth";
import { getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { translateToAllPanelLangs } from "@/lib/telegram-translate";
import {
  MAX_VIP_NEWS_ITEMS,
  sanitizeVipNewsItems,
  VIP_NEWS_ACTION,
  VIP_NEWS_TARGET,
  type VipNewsItem,
  type VipNewsTranslations,
} from "@/lib/vip-news";
import { getVipNewsState } from "@/lib/vip-news-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TranslationsSchema = z.record(z.string(), z.string().max(260)).optional();

const NewsItemSchema = z.object({
  id: z.string().min(1).max(64),
  tag: z.enum(["ps5", "android", "windows", "tv", "sync", "feature", "offer", "info"]),
  audience: z.enum(["all", "catalog"]).optional(),
  text_fr: z.string().trim().min(1).max(160),
  text_en: z.string().trim().max(160).optional(),
  translations: TranslationsSchema,
  link_url: z.string().trim().max(300).optional(),
  link_label_fr: z.string().trim().max(40).optional(),
  link_label_en: z.string().trim().max(40).optional(),
  link_label_translations: z.record(z.string(), z.string().max(60)).optional(),
  expires_at: z.string().trim().max(64).optional(),
  active: z.boolean(),
  created_at: z.string().min(1).max(64),
});

const PutSchema = z.object({
  enabled: z.boolean().optional(),
  items: z.array(NewsItemSchema).max(MAX_VIP_NEWS_ITEMS).optional(),
});

async function ensureItemTranslations(
  items: VipNewsItem[],
  previousItems: VipNewsItem[]
): Promise<{ items: VipNewsItem[]; translatedCount: number }> {
  const prevById = new Map(previousItems.map((it) => [it.id, it]));
  let translatedCount = 0;

  const enriched = await Promise.all(
    items.map(async (item) => {
      const prev = prevById.get(item.id);
      const textChanged = !prev || prev.text_fr !== item.text_fr;
      const prevTransCount = prev?.translations ? Object.keys(prev.translations).length : 0;
      const curTransCount = item.translations ? Object.keys(item.translations).length : 0;

      let nextTranslations: VipNewsTranslations | undefined = item.translations;
      if (textChanged || (curTransCount < 5 && prevTransCount < 5)) {
        const auto = await translateToAllPanelLangs(item.text_fr);
        if (auto) {
          nextTranslations = {
            ...(auto as VipNewsTranslations),
            fr: item.text_fr,
            ...(item.text_en ? { en: item.text_en } : {}),
          };
          translatedCount += 1;
        }
      } else if (!nextTranslations && prev?.translations) {
        nextTranslations = {
          ...prev.translations,
          fr: item.text_fr,
          ...(item.text_en ? { en: item.text_en } : {}),
        };
      }

      // Optional link button label translation
      let nextLinkTranslations: VipNewsTranslations | undefined = item.link_label_translations;
      if (item.link_url && item.link_label_fr) {
        const labelChanged = !prev || prev.link_label_fr !== item.link_label_fr;
        const curLblCount = item.link_label_translations
          ? Object.keys(item.link_label_translations).length
          : 0;
        if (labelChanged || curLblCount < 5) {
          const autoLabel = await translateToAllPanelLangs(item.link_label_fr);
          if (autoLabel) {
            nextLinkTranslations = {
              ...(autoLabel as VipNewsTranslations),
              fr: item.link_label_fr,
              ...(item.link_label_en ? { en: item.link_label_en } : {}),
            };
          }
        } else if (!nextLinkTranslations && prev?.link_label_translations) {
          nextLinkTranslations = {
            ...prev.link_label_translations,
            fr: item.link_label_fr,
            ...(item.link_label_en ? { en: item.link_label_en } : {}),
          };
        }
      }

      return {
        ...item,
        ...(nextTranslations ? { translations: nextTranslations } : {}),
        ...(nextLinkTranslations ? { link_label_translations: nextLinkTranslations } : {}),
      };
    })
  );

  return { items: sanitizeVipNewsItems(enriched), translatedCount };
}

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

  let nextItems = current.items;
  let translatedCount = 0;
  if (Array.isArray(body.items)) {
    const cleaned = sanitizeVipNewsItems(body.items);
    const enriched = await ensureItemTranslations(cleaned, current.items);
    nextItems = enriched.items;
    translatedCount = enriched.translatedCount;
  }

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
    translated_count: translatedCount,
    updated_at: updatedAt,
    updated_by_role: auth.profile.role,
  });
}

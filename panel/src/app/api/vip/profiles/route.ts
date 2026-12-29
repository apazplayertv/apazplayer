import { NextResponse } from "next/server";
import { z } from "zod";
import { ensureAccountForDevice, getAccountLinkForDevice } from "@/lib/account-sync";
import {
  DEFAULT_FAMILY_PROFILES,
  MAX_FAMILY_PROFILES,
  normalizeProfileList,
  parseProfilesState,
  sanitizeProfileId,
} from "@/lib/family-profiles";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { resolveVipSessionAndDevice } from "@/lib/vip-device";

export const runtime = "nodejs";

const ProfileItemSchema = z.object({
  id: z.string().min(1).max(32),
  name: z.string().min(1).max(24),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  avatar_url: z.string().max(500).nullable().optional(),
  kids: z.boolean().optional(),
});

const UpdateProfilesSchema = z.object({
  profiles: z.array(ProfileItemSchema).min(1).max(MAX_FAMILY_PROFILES),
});

export async function GET() {
  const { session, device } = await resolveVipSessionAndDevice();
  if (!session) {
    return NextResponse.json(
      { error: "Member access required.", error_code: "auth_required" },
      { status: 401 }
    );
  }
  if (!device) {
    return NextResponse.json({
      synced: false,
      profiles: DEFAULT_FAMILY_PROFILES,
      max_profiles: MAX_FAMILY_PROFILES,
    });
  }

  const admin = createSupabaseAdmin();
  const link = await getAccountLinkForDevice(admin, device.id);
  if (!link) {
    // Allow single-device users to customize profiles immediately;
    // the account link is created lazily on the first PUT/avatar upload.
    return NextResponse.json({
      synced: true,
      profiles: DEFAULT_FAMILY_PROFILES,
      max_profiles: MAX_FAMILY_PROFILES,
    });
  }

  const { data, error } = await admin
    .from("account_library_state")
    .select("profiles_state")
    .eq("account_id", link.account_id)
    .maybeSingle();

  if (error) {
    return NextResponse.json({
      synced: true,
      account_id: link.account_id,
      profiles: DEFAULT_FAMILY_PROFILES,
      max_profiles: MAX_FAMILY_PROFILES,
    });
  }

  const parsed = parseProfilesState(data?.profiles_state);
  return NextResponse.json({
    synced: true,
    account_id: link.account_id,
    profiles: parsed.profiles,
    max_profiles: MAX_FAMILY_PROFILES,
  });
}

export async function PUT(request: Request) {
  const { session, device } = await resolveVipSessionAndDevice();
  if (!session) {
    return NextResponse.json(
      { error: "Member access required.", error_code: "auth_required" },
      { status: 401 }
    );
  }
  if (!device) {
    return NextResponse.json(
      { error: "Aucun appareil lié à cette session." },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdmin();
  let link = await getAccountLinkForDevice(admin, device.id);
  if (!link) {
    const ensured = await ensureAccountForDevice(admin, device);
    if (!ensured) {
      return NextResponse.json(
        { error: "Impossible d'initialiser votre espace profils." },
        { status: 500 }
      );
    }
    link = {
      account_id: ensured.id,
      device_id: device.id,
      label: device.platform.toUpperCase(),
      sync_enabled: true,
      linked_at: ensured.created_at,
    };
  }

  let body: z.infer<typeof UpdateProfilesSchema>;
  try {
    body = UpdateProfilesSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Liste de profils invalide." }, { status: 400 });
  }

  const { data: existing, error: readErr } = await admin
    .from("account_library_state")
    .select("account_id, profiles_state")
    .eq("account_id", link.account_id)
    .maybeSingle();

  if (readErr) {
    return NextResponse.json({ error: "Lecture des profils impossible." }, { status: 500 });
  }

  const current = parseProfilesState(existing?.profiles_state);
  const prevById = new Map(current.profiles.map((p) => [p.id, p]));

  // Keep existing avatar_url if not explicitly modified to null
  const normalized = normalizeProfileList(
    body.profiles.map((p) => {
      const id = sanitizeProfileId(p.id);
      const prev = prevById.get(id);
      return {
        ...p,
        id,
        avatar_url: p.avatar_url === undefined ? (prev?.avatar_url ?? null) : p.avatar_url,
      };
    })
  );

  // Clean up orphaned state slices only for deleted custom profiles (keep Principal untouched)
  const keepIds = new Set(normalized.map((p) => p.id));
  const nextStates = { ...current.states };
  for (const key of Object.keys(nextStates)) {
    if (!keepIds.has(key)) {
      delete nextStates[key];
    }
  }

  const nextProfilesState = {
    profiles: normalized,
    states: nextStates,
  };

  const { error: saveErr } = existing
    ? await admin
        .from("account_library_state")
        .update({ profiles_state: nextProfilesState })
        .eq("account_id", link.account_id)
    : await admin.from("account_library_state").insert({
        account_id: link.account_id,
        profiles_state: nextProfilesState,
      });

  if (saveErr) {
    return NextResponse.json({ error: "Sauvegarde des profils impossible." }, { status: 500 });
  }

  return NextResponse.json({
    synced: true,
    account_id: link.account_id,
    profiles: normalized,
    max_profiles: MAX_FAMILY_PROFILES,
  });
}

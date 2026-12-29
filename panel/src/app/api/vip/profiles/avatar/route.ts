import { NextResponse } from "next/server";
import { ensureAccountForDevice, getAccountLinkForDevice } from "@/lib/account-sync";
import { parseProfilesState, sanitizeProfileId } from "@/lib/family-profiles";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { resolveVipSessionAndDevice } from "@/lib/vip-device";

export const runtime = "nodejs";

const BUCKET = "profile-avatars";
const MAX_BYTES = 512 * 1024;
const ALLOWED_TYPES: Record<string, string> = {
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/png": "png",
};

function extractStoragePath(publicUrl: string | null | undefined): string | null {
  if (!publicUrl) return null;
  const marker = `/storage/v1/object/public/${BUCKET}/`;
  const idx = publicUrl.indexOf(marker);
  if (idx < 0) return null;
  const path = publicUrl.slice(idx + marker.length).split("?")[0];
  return path && !path.includes("..") ? path : null;
}

export async function POST(request: Request) {
  const { session, device } = await resolveVipSessionAndDevice();
  if (!session) {
    return NextResponse.json(
      { error: "Member access required.", error_code: "auth_required" },
      { status: 401 }
    );
  }
  if (!device) {
    return NextResponse.json({ error: "Aucun appareil lié." }, { status: 400 });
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

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Formulaire invalide." }, { status: 400 });
  }

  const profileId = sanitizeProfileId(formData.get("profile_id"));
  const file = formData.get("file");

  if (!profileId) {
    return NextResponse.json({ error: "Profil invalide." }, { status: 400 });
  }
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Aucune image fournie." }, { status: 400 });
  }
  const ext = ALLOWED_TYPES[file.type];
  if (!ext) {
    return NextResponse.json(
      { error: "Format non supporté (WebP, JPEG ou PNG uniquement)." },
      { status: 400 }
    );
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "Image trop lourde (max 512 Ko)." },
      { status: 400 }
    );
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
  const idx = current.profiles.findIndex((p) => p.id === profileId);
  if (idx < 0) {
    return NextResponse.json({ error: "Profil introuvable." }, { status: 404 });
  }

  const oldPath = extractStoragePath(current.profiles[idx].avatar_url);
  const storagePath = `${link.account_id}/${profileId}-${Date.now()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadErr } = await admin.storage
    .from(BUCKET)
    .upload(storagePath, buffer, {
      contentType: file.type,
      cacheControl: "31536000",
      upsert: true,
    });

  if (uploadErr) {
    return NextResponse.json({ error: "Envoi de l'image impossible." }, { status: 500 });
  }

  const { data: pubData } = admin.storage.from(BUCKET).getPublicUrl(storagePath);
  const avatarUrl = pubData.publicUrl;

  const updatedProfiles = current.profiles.map((p, i) =>
    i === idx ? { ...p, avatar_url: avatarUrl } : p
  );

  const nextProfilesState = {
    profiles: updatedProfiles,
    states: current.states,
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
    await admin.storage.from(BUCKET).remove([storagePath]).catch(() => undefined);
    return NextResponse.json({ error: "Sauvegarde de l'avatar impossible." }, { status: 500 });
  }

  if (oldPath && oldPath !== storagePath) {
    await admin.storage.from(BUCKET).remove([oldPath]).catch(() => undefined);
  }

  return NextResponse.json({
    ok: true,
    avatar_url: avatarUrl,
    profiles: updatedProfiles,
  });
}

export async function DELETE(request: Request) {
  const { session, device } = await resolveVipSessionAndDevice();
  if (!session) {
    return NextResponse.json(
      { error: "Member access required.", error_code: "auth_required" },
      { status: 401 }
    );
  }
  if (!device) {
    return NextResponse.json({ error: "Aucun appareil lié." }, { status: 400 });
  }

  const url = new URL(request.url);
  const profileId = sanitizeProfileId(url.searchParams.get("profile_id"));
  if (!profileId) {
    return NextResponse.json({ error: "Profil invalide." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const link = await getAccountLinkForDevice(admin, device.id);
  if (!link) {
    return NextResponse.json({ error: "Compte non lié." }, { status: 409 });
  }

  const { data: existing } = await admin
    .from("account_library_state")
    .select("account_id, profiles_state")
    .eq("account_id", link.account_id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ ok: true, profiles: [] });
  }

  const current = parseProfilesState(existing.profiles_state);
  const target = current.profiles.find((p) => p.id === profileId);
  const oldPath = extractStoragePath(target?.avatar_url);

  const updatedProfiles = current.profiles.map((p) =>
    p.id === profileId ? { ...p, avatar_url: null } : p
  );

  await admin
    .from("account_library_state")
    .update({ profiles_state: { profiles: updatedProfiles, states: current.states } })
    .eq("account_id", link.account_id);

  if (oldPath) {
    await admin.storage.from(BUCKET).remove([oldPath]).catch(() => undefined);
  }

  return NextResponse.json({ ok: true, profiles: updatedProfiles });
}

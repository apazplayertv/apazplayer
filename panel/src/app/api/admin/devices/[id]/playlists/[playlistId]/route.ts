import { NextResponse } from "next/server";
import { requirePanelUser, writeAuditLog } from "@/lib/auth";
import { decryptJson } from "@/lib/crypto";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import type { PlaylistPayload } from "@/lib/types";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string; playlistId: string }> }
) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id, playlistId } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id) || !/^[0-9a-f-]{36}$/i.test(playlistId)) {
    return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const { data: row, error } = await admin
    .from("device_playlists")
    .select(
      "id, device_id, name, type, host_preview, is_locked_by_reseller, payload_enc, payload_iv, payload_tag, created_at"
    )
    .eq("id", playlistId)
    .eq("device_id", id)
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: "Impossible de charger la playlist." },
      { status: 500 }
    );
  }
  if (!row) {
    return NextResponse.json({ error: "Playlist introuvable." }, { status: 404 });
  }

  // Confidentialité : ne jamais déchiffrer ni exposer en clair une playlist ajoutée par un client.
  // Seules les playlists ajoutées/gérées par l'admin ou le revendeur sont consultables ici.
  if (!row.is_locked_by_reseller) {
    return NextResponse.json(
      {
        error:
          "Cette playlist appartient au client (privée). Ses identifiants sont chiffrés et ne peuvent pas être consultés depuis le panel admin.",
        error_code: "client_playlist_private",
      },
      { status: 403 }
    );
  }

  let payload: PlaylistPayload;
  try {
    payload = decryptJson<PlaylistPayload>(
      row.payload_enc,
      row.payload_iv,
      row.payload_tag
    );
  } catch {
    return NextResponse.json(
      { error: "Impossible de déchiffrer les identifiants de cette playlist." },
      { status: 500 }
    );
  }

  await writeAuditLog({
    actorId: auth.profile.id,
    actorRole: auth.profile.role,
    action: "admin.playlist.view_credentials",
    targetType: "device",
    targetId: id,
    metadata: {
      playlist_id: row.id,
      playlist_name: row.name,
      type: row.type,
      host: row.host_preview,
    },
  });

  return NextResponse.json({
    id: row.id,
    name: row.name,
    type: row.type,
    is_locked_by_reseller: row.is_locked_by_reseller,
    credentials: payload,
  });
}

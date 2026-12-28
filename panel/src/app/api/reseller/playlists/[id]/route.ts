import { NextResponse } from "next/server";
import { syncAccountPlaylistsFromDevice } from "@/lib/account-sync";
import { requirePanelUser } from "@/lib/auth";
import { createSupabaseAdmin } from "@/lib/supabase/server";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePanelUser(["reseller", "sub_reseller", "super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { profile } = auth;
  const { id } = await context.params;

  const admin = createSupabaseAdmin();
  const { data: row } = await admin
    .from("device_playlists")
    .select("id, device_id, is_locked_by_reseller")
    .eq("id", id)
    .maybeSingle();

  if (!row) {
    // Fallback : suppression directe d'une playlist partagée dans account_playlists
    const { data: syncedRow } = await admin
      .from("account_playlists")
      .select("id, account_id, is_locked_by_reseller")
      .eq("id", id)
      .is("deleted_at", null)
      .maybeSingle();

    if (!syncedRow) {
      return NextResponse.json({ error: "Playlist introuvable." }, { status: 404 });
    }

    if (profile.role !== "super_admin") {
      return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
    }

    if (!syncedRow.is_locked_by_reseller) {
      return NextResponse.json(
        {
          error:
            "Cette playlist appartient au client et ne peut pas être supprimée depuis le panel.",
          error_code: "client_playlist_private",
        },
        { status: 403 }
      );
    }

    await admin
      .from("account_playlists")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", id)
      .eq("account_id", syncedRow.account_id);

    const { data: account } = await admin
      .from("apaz_accounts")
      .select("playlists_version")
      .eq("id", syncedRow.account_id)
      .maybeSingle();
    const nextVersion = Number(account?.playlists_version || 0) + 1;
    await admin
      .from("apaz_accounts")
      .update({ playlists_version: nextVersion, updated_at: new Date().toISOString() })
      .eq("id", syncedRow.account_id);

    const { data: peers } = await admin
      .from("account_devices")
      .select("device_id")
      .eq("account_id", syncedRow.account_id)
      .eq("sync_enabled", true);
    const peerIds = (peers || []).map((p) => p.device_id);
    if (peerIds.length > 0) {
      await admin
        .from("devices")
        .update({ playlists_version: nextVersion })
        .in("id", peerIds);
    }

    return NextResponse.json({ ok: true });
  }

  const { data: device } = await admin
    .from("devices")
    .select("id, managed_by_reseller_id, playlists_version")
    .eq("id", row.device_id)
    .single();

  if (
    !device ||
    (profile.role !== "super_admin" && device.managed_by_reseller_id !== profile.id)
  ) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }

  if (!row.is_locked_by_reseller) {
    return NextResponse.json(
      {
        error:
          "Cette playlist appartient au client et ne peut pas être supprimée depuis le panel.",
        error_code: "client_playlist_private",
      },
      { status: 403 }
    );
  }

  await admin.from("device_playlists").delete().eq("id", id);
  await admin
    .from("devices")
    .update({ playlists_version: device.playlists_version + 1 })
    .eq("id", device.id);

  try {
    await syncAccountPlaylistsFromDevice(admin, device.id);
  } catch {
    // Fallback silencieux pour ne jamais bloquer la suppression admin/revendeur
  }

  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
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
    .select("id, device_id")
    .eq("id", id)
    .maybeSingle();

  if (!row) {
    return NextResponse.json({ error: "Playlist introuvable." }, { status: 404 });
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

  await admin.from("device_playlists").delete().eq("id", id);
  await admin
    .from("devices")
    .update({ playlists_version: device.playlists_version + 1 })
    .eq("id", device.id);

  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePanelUser, writeAuditLog } from "@/lib/auth";
import { syncAccountPlaylistsFromDevice } from "@/lib/account-sync";
import { decryptJson } from "@/lib/crypto";
import { deriveDeviceMemberCode } from "@/lib/vip-auth";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import type { PlaylistPayload } from "@/lib/types";

export const runtime = "nodejs";

const TransferSchema = z.object({
  target_device_id: z.string().uuid(),
});

function playlistKey(
  name: string,
  enc: string,
  iv: string,
  tag: string
): string {
  try {
    const p = decryptJson<PlaylistPayload>(enc, iv, tag);
    if (p.type === "xtream") {
      const server = String(p.server || "").trim().toLowerCase().replace(/\/+$/, "");
      const user = String(p.username || "").trim();
      if (server && user) return `xtream|${server}|${user}`;
    } else if (p.type === "m3u") {
      const url = String(p.url || "").trim().replace(/\/+$/, "");
      if (url) return `m3u|${url}`;
    }
  } catch {
    // Fallback par nom
  }
  return `name|${name.trim().toLowerCase()}`;
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id: sourceId } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(sourceId)) {
    return NextResponse.json({ error: "Identifiant source invalide." }, { status: 400 });
  }

  let body: z.infer<typeof TransferSchema>;
  try {
    body = TransferSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Appareil cible invalide." }, { status: 400 });
  }

  if (body.target_device_id === sourceId) {
    return NextResponse.json(
      { error: "L'appareil source et la cible sont identiques." },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdmin();
  const [{ data: source }, { data: target }] = await Promise.all([
    admin
      .from("devices")
      .select(
        "id, mac_address, member_code, platform, contact_name, contact_email, contact_phone, note"
      )
      .eq("id", sourceId)
      .maybeSingle(),
    admin
      .from("devices")
      .select(
        "id, mac_address, member_code, platform, app_version, contact_name, contact_email, contact_phone, playlists_version"
      )
      .eq("id", body.target_device_id)
      .maybeSingle(),
  ]);

  if (!source || !target) {
    return NextResponse.json({ error: "Appareil source ou cible introuvable." }, { status: 404 });
  }

  const sourceCode =
    source.member_code || (source.mac_address ? deriveDeviceMemberCode(source.mac_address) : source.id);
  const targetCode =
    target.member_code || (target.mac_address ? deriveDeviceMemberCode(target.mac_address) : target.id);

  // 1) Copier les coordonnées manquantes sur la cible
  const targetPatch: Record<string, unknown> = {};
  if (!target.contact_name && source.contact_name) targetPatch.contact_name = source.contact_name;
  if (!target.contact_email && source.contact_email) targetPatch.contact_email = source.contact_email;
  if (!target.contact_phone && source.contact_phone) targetPatch.contact_phone = source.contact_phone;
  if (Object.keys(targetPatch).length > 0) {
    targetPatch.contact_updated_at = new Date().toISOString();
    await admin.from("devices").update(targetPatch).eq("id", target.id);
  }

  // 2) Copier les playlists manquantes de la source vers la cible
  const [{ data: srcPls }, { data: dstPls }] = await Promise.all([
    admin
      .from("device_playlists")
      .select(
        "name, type, host_preview, payload_enc, payload_iv, payload_tag, sort_order, pin_hash, is_locked_by_reseller"
      )
      .eq("device_id", source.id)
      .order("sort_order", { ascending: true }),
    admin
      .from("device_playlists")
      .select("name, payload_enc, payload_iv, payload_tag, sort_order")
      .eq("device_id", target.id),
  ]);

  const existingKeys = new Set(
    (dstPls || []).map((r) => playlistKey(r.name, r.payload_enc, r.payload_iv, r.payload_tag))
  );
  let nextOrder = (dstPls || []).reduce(
    (max, r) => Math.max(max, Number(r.sort_order || 0) + 1),
    0
  );
  const toInsert = (srcPls || [])
    .filter((r) => {
      const k = playlistKey(r.name, r.payload_enc, r.payload_iv, r.payload_tag);
      if (existingKeys.has(k)) return false;
      existingKeys.add(k);
      return true;
    })
    .map((r) => ({
      device_id: target.id,
      ...r,
      sort_order: nextOrder++,
    }));

  if (toInsert.length > 0) {
    await admin.from("device_playlists").insert(toInsert);
    await admin
      .from("devices")
      .update({ playlists_version: Number(target.playlists_version || 1) + 1 })
      .eq("id", target.id);
    try {
      await syncAccountPlaylistsFromDevice(admin, target.id);
    } catch {
      // Fallback silencieux
    }
  }

  // 3) Mettre à jour les tickets placeholder de la cible avec le vrai e-mail client
  const effectiveEmail = source.contact_email || target.contact_email;
  let updatedTickets = 0;
  if (effectiveEmail && target.mac_address) {
    const { data: updatedRows } = await admin
      .from("support_tickets")
      .update({ email: effectiveEmail })
      .eq("mac_address", target.mac_address)
      .ilike("email", "%@member.apazplayer.local")
      .select("id");
    updatedTickets = updatedRows?.length || 0;
  }

  // 4) Annoter l'ancien appareil (sans supprimer son historique de paiements)
  const noteText = `Ancienne install — transférée vers ${targetCode}${target.app_version ? ` (v${target.app_version})` : ""}`;
  await admin
    .from("devices")
    .update({ note: noteText })
    .eq("id", source.id);

  await writeAuditLog({
    actorId: auth.profile.id,
    actorRole: auth.profile.role,
    action: "admin.device.transfer_profile",
    targetType: "device",
    targetId: target.id,
    metadata: {
      source_device_id: source.id,
      source_code: sourceCode,
      target_code: targetCode,
      copied_playlists: toInsert.length,
      updated_tickets: updatedTickets,
    },
  });

  return NextResponse.json({
    ok: true,
    target_code: targetCode,
    copied_playlists: toInsert.length,
    updated_tickets: updatedTickets,
    copied_contact: Object.keys(targetPatch).length > 0,
  });
}

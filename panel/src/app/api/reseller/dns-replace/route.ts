import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePanelUser, writeAuditLog } from "@/lib/auth";
import {
  decryptJson,
  encryptJson,
  extractHostPreview,
  replacePlaylistDomain,
} from "@/lib/crypto";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import type { DevicePlaylistRow, PlaylistPayload } from "@/lib/types";

const DnsReplaceSchema = z.object({
  old_domain: z.string().trim().min(3).max(255),
  new_domain: z.string().trim().min(3).max(255),
});

export async function POST(request: Request) {
  const auth = await requirePanelUser(["reseller", "sub_reseller", "super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { profile } = auth;

  let body: z.infer<typeof DnsReplaceSchema>;
  try {
    body = DnsReplaceSchema.parse(await request.json());
  } catch {
    return NextResponse.json(
      { error: "Veuillez indiquer l'ancien et le nouveau nom de domaine." },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdmin();
  const { data: devices } = await admin
    .from("devices")
    .select("id, playlists_version")
    .eq("managed_by_reseller_id", profile.id);

  if (!devices || devices.length === 0) {
    return NextResponse.json({ updated_playlists: 0, affected_devices: 0 });
  }

  const deviceMap = new Map(devices.map((d) => [d.id, d.playlists_version]));
  const deviceIds = Array.from(deviceMap.keys());

  const { data: playlists } = await admin
    .from("device_playlists")
    .select("*")
    .in("device_id", deviceIds);

  let updatedPlaylists = 0;
  const affectedDevices = new Set<string>();

  for (const row of (playlists || []) as DevicePlaylistRow[]) {
    const current = decryptJson<PlaylistPayload>(
      row.payload_enc,
      row.payload_iv,
      row.payload_tag
    );
    const swapped = replacePlaylistDomain(current, body.old_domain, body.new_domain);
    if (swapped.changed) {
      const enc = encryptJson(swapped.next);
      await admin
        .from("device_playlists")
        .update({
          payload_enc: enc.enc,
          payload_iv: enc.iv,
          payload_tag: enc.tag,
          host_preview: extractHostPreview(swapped.next),
        })
        .eq("id", row.id);
      updatedPlaylists += 1;
      affectedDevices.add(row.device_id);
    }
  }

  for (const deviceId of affectedDevices) {
    const prev = deviceMap.get(deviceId) ?? 1;
    await admin
      .from("devices")
      .update({ playlists_version: prev + 1 })
      .eq("id", deviceId);
  }

  await writeAuditLog({
    actorId: profile.id,
    actorRole: profile.role,
    action: "reseller.dns.bulk_replace",
    targetType: "reseller",
    targetId: profile.id,
    metadata: {
      old_domain: body.old_domain,
      new_domain: body.new_domain,
      updated_playlists: updatedPlaylists,
      affected_devices: affectedDevices.size,
    },
  });

  return NextResponse.json({
    updated_playlists: updatedPlaylists,
    affected_devices: affectedDevices.size,
  });
}

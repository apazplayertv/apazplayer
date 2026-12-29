import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePanelUser, writeAuditLog } from "@/lib/auth";
import { syncAccountPlaylistsFromDevice } from "@/lib/account-sync";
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

async function runInBatches<T>(
  items: T[],
  batchSize: number,
  worker: (item: T) => Promise<void>
): Promise<void> {
  for (let i = 0; i < items.length; i += batchSize) {
    const batch = items.slice(i, i + batchSize);
    await Promise.all(batch.map(worker));
  }
}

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

  // 1. Paginate all reseller devices safely (never capped at PostgREST 1,000 rows)
  const deviceMap = new Map<string, number>();
  const devicePageSize = 1000;
  for (let page = 0; page < 50; page++) {
    const from = page * devicePageSize;
    const to = from + devicePageSize - 1;
    const { data: batch } = await admin
      .from("devices")
      .select("id, playlists_version")
      .eq("managed_by_reseller_id", profile.id)
      .order("id", { ascending: true })
      .range(from, to);

    if (!batch || batch.length === 0) break;
    for (const d of batch) {
      deviceMap.set(d.id, Number(d.playlists_version || 1));
    }
    if (batch.length < devicePageSize) break;
  }

  if (deviceMap.size === 0) {
    return NextResponse.json({ updated_playlists: 0, affected_devices: 0 });
  }

  // 2. Fetch playlists in 150-device chunks (avoids URL length & 1,000-row limits)
  const allDeviceIds = Array.from(deviceMap.keys());
  const deviceChunks: string[][] = [];
  for (let i = 0; i < allDeviceIds.length; i += 150) {
    deviceChunks.push(allDeviceIds.slice(i, i + 150));
  }

  const pendingPlaylistUpdates: Array<{
    id: string;
    device_id: string;
    payload_enc: string;
    payload_iv: string;
    payload_tag: string;
    host_preview: string;
  }> = [];

  for (const chunkIds of deviceChunks) {
    const { data: playlists } = await admin
      .from("device_playlists")
      .select("*")
      .in("device_id", chunkIds)
      .eq("is_locked_by_reseller", true);

    for (const row of (playlists || []) as DevicePlaylistRow[]) {
      const current = decryptJson<PlaylistPayload>(
        row.payload_enc,
        row.payload_iv,
        row.payload_tag
      );
      const swapped = replacePlaylistDomain(current, body.old_domain, body.new_domain);
      if (swapped.changed) {
        const enc = encryptJson(swapped.next);
        pendingPlaylistUpdates.push({
          id: row.id,
          device_id: row.device_id,
          payload_enc: enc.enc,
          payload_iv: enc.iv,
          payload_tag: enc.tag,
          host_preview: extractHostPreview(swapped.next),
        });
      }
    }
  }

  // 3. Apply playlist updates in parallel batches of 20
  const affectedDevices = new Set<string>();
  await runInBatches(pendingPlaylistUpdates, 20, async (upd) => {
    await admin
      .from("device_playlists")
      .update({
        payload_enc: upd.payload_enc,
        payload_iv: upd.payload_iv,
        payload_tag: upd.payload_tag,
        host_preview: upd.host_preview,
      })
      .eq("id", upd.id);
    affectedDevices.add(upd.device_id);
  });

  // 4. Bump playlists_version on affected devices in parallel batches of 20
  await runInBatches(Array.from(affectedDevices), 20, async (deviceId) => {
    const prev = deviceMap.get(deviceId) ?? 1;
    await admin
      .from("devices")
      .update({ playlists_version: prev + 1 })
      .eq("id", deviceId);
    try {
      await syncAccountPlaylistsFromDevice(admin, deviceId);
    } catch {
      // Fallback silencieux
    }
  });

  const updatedPlaylists = pendingPlaylistUpdates.length;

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

import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getAccountLinkForDevice,
  syncAccountPlaylistsFromDevice,
  type AccountPlaylistRow,
} from "@/lib/account-sync";
import { writeAuditLog } from "@/lib/auth";
import { decryptJson, encryptJson, extractHostPreview, hashSecret } from "@/lib/crypto";
import {
  isMaskedPlaylistUrl,
  isValidHttpUrl,
  normalizePlaylistUrl,
} from "@/lib/playlist-url";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import type { DevicePlaylistRow, PlaylistPayload } from "@/lib/types";
import { resolveVipSessionAndDevice } from "@/lib/vip-device";

export const runtime = "nodejs";

const HttpUrlSchema = (maxLen: number) =>
  z
    .string()
    .trim()
    .transform((v) => normalizePlaylistUrl(v))
    .refine((v) => v.length > 0 && v.length <= maxLen && isValidHttpUrl(v), {
      message: "URL invalide (http:// ou https:// requis).",
    });

const PlaylistUpdateSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("m3u"),
    name: z.string().trim().min(1).max(80),
    url: z.string().trim().max(4096).optional().or(z.literal("")),
    pin: z.string().trim().regex(/^\d{4,6}$/).optional().or(z.literal("")),
  }),
  z.object({
    type: z.literal("xtream"),
    name: z.string().trim().min(1).max(80),
    server: HttpUrlSchema(1024),
    username: z.string().trim().min(1).max(256),
    password: z.string().trim().max(256).optional().or(z.literal("")),
    pin: z.string().trim().regex(/^\d{4,6}$/).optional().or(z.literal("")),
  }),
]);

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, device } = await resolveVipSessionAndDevice();
  if (!session) {
    return NextResponse.json(
      { error: "Member access required.", error_code: "auth_required" },
      { status: 401 }
    );
  }
  if (!device) {
    return NextResponse.json(
      { error: "Device not found.", error_code: "device_not_found" },
      { status: 404 }
    );
  }

  const { id } = await context.params;
  const admin = createSupabaseAdmin();

  const { data: existingData } = await admin
    .from("device_playlists")
    .select("*")
    .eq("id", id)
    .eq("device_id", device.id)
    .maybeSingle();

  let existing: (DevicePlaylistRow | AccountPlaylistRow) | null =
    (existingData as DevicePlaylistRow | null) ?? null;
  let isSyncedAccountPlaylist = false;
  let syncedAccountId: string | null = null;

  if (!existing) {
    // Fallback : modification directe d'une playlist partagée dans account_playlists (Sync ON)
    const link = await getAccountLinkForDevice(admin, device.id);
    if (link && link.sync_enabled) {
      const { data: syncedRow } = await admin
        .from("account_playlists")
        .select("*")
        .eq("id", id)
        .eq("account_id", link.account_id)
        .is("deleted_at", null)
        .maybeSingle();
      if (syncedRow) {
        existing = syncedRow as AccountPlaylistRow;
        isSyncedAccountPlaylist = true;
        syncedAccountId = link.account_id;
      }
    }
  }

  if (!existing) {
    return NextResponse.json(
      { error: "Playlist not found.", error_code: "playlist_not_found" },
      { status: 404 }
    );
  }
  if (existing.is_locked_by_reseller) {
    return NextResponse.json(
      {
        error: "This playlist is locked by your reseller.",
        error_code: "reseller_locked",
      },
      { status: 403 }
    );
  }

  let body: z.infer<typeof PlaylistUpdateSchema>;
  try {
    body = PlaylistUpdateSchema.parse(await request.json());
  } catch (err) {
    const issues = err instanceof z.ZodError ? err.issues : [];
    const errorFields = Array.from(
      new Set(
        issues
          .map((i) => String(i.path[0] ?? "").trim())
          .filter(Boolean)
      )
    );
    const issueCodes = Array.from(new Set(issues.map((i) => i.code)));
    const firstField = errorFields[0] || null;
    const fieldHint =
      errorFields.length > 0 ? ` (${errorFields.join(", ")})` : "";
    return NextResponse.json(
      {
        error: `Invalid playlist details${fieldHint}. Please check the URL (http:// or https://) and required fields.`,
        error_code: "invalid_playlist_input",
        error_field: firstField,
        error_fields: errorFields,
        issue_codes: issueCodes,
      },
      { status: 400 }
    );
  }

  let payload: PlaylistPayload;
  if (body.type === "m3u") {
    const rawUrl = (body.url || "").trim();
    let resolvedUrl = "";
    if (!rawUrl || isMaskedPlaylistUrl(rawUrl)) {
      try {
        const prev = decryptJson<PlaylistPayload>(
          existing.payload_enc,
          existing.payload_iv,
          existing.payload_tag
        );
        if (prev.type === "m3u") {
          resolvedUrl = prev.url;
        }
      } catch {
        // fall through
      }
    } else {
      const normalized = normalizePlaylistUrl(rawUrl);
      if (!normalized || normalized.length > 4096 || !isValidHttpUrl(normalized)) {
        return NextResponse.json(
          {
            error: "Invalid playlist details (url). Please check the URL (http:// or https://).",
            error_code: "invalid_playlist_input",
            error_field: "url",
            error_fields: ["url"],
            issue_codes: ["custom"],
          },
          { status: 400 }
        );
      }
      resolvedUrl = normalized;
    }
    if (!resolvedUrl) {
      return NextResponse.json(
        {
          error: "Playlist URL is required.",
          error_code: "invalid_playlist_input",
          error_field: "url",
          error_fields: ["url"],
          issue_codes: ["too_small"],
        },
        { status: 400 }
      );
    }
    payload = { type: "m3u", url: resolvedUrl };
  } else {
    let resolvedPassword = body.password?.trim() || "";
    if (!resolvedPassword) {
      try {
        const prev = decryptJson<PlaylistPayload>(
          existing.payload_enc,
          existing.payload_iv,
          existing.payload_tag
        );
        if (prev.type === "xtream") {
          resolvedPassword = prev.password;
        }
      } catch {
        // fall through
      }
    }
    if (!resolvedPassword) {
      return NextResponse.json(
        {
          error: "Xtream password is required.",
          error_code: "xtream_password_required",
        },
        { status: 400 }
      );
    }
    payload = {
      type: "xtream",
      server: body.server.replace(/\/+$/, ""),
      username: body.username,
      password: resolvedPassword,
    };
  }

  const encrypted = encryptJson(payload);
  const nextHostPreview = extractHostPreview(payload);
  const nextPinHash = body.pin ? hashSecret(body.pin) : existing.pin_hash;

  if (isSyncedAccountPlaylist && syncedAccountId) {
    const nowIso = new Date().toISOString();
    const { error } = await admin
      .from("account_playlists")
      .update({
        name: body.name,
        payload_enc: encrypted.enc,
        payload_iv: encrypted.iv,
        payload_tag: encrypted.tag,
        pin_hash: nextPinHash,
        updated_at: nowIso,
      })
      .eq("id", id)
      .eq("account_id", syncedAccountId);

    if (error) {
      console.error("[vip/playlists PATCH] account_playlists update failed:", { id, syncedAccountId, error });
      return NextResponse.json(
        { error: "Failed to update playlist.", error_code: "playlist_update_failed" },
        { status: 500 }
      );
    }

    const { data: account } = await admin
      .from("apaz_accounts")
      .select("playlists_version")
      .eq("id", syncedAccountId)
      .maybeSingle();
    const nextVersion = Number(account?.playlists_version || device.playlists_version || 0) + 1;
    await admin
      .from("apaz_accounts")
      .update({ playlists_version: nextVersion, updated_at: nowIso })
      .eq("id", syncedAccountId);

    const { data: peers } = await admin
      .from("account_devices")
      .select("device_id")
      .eq("account_id", syncedAccountId)
      .eq("sync_enabled", true);
    const peerIds = (peers || []).map((p) => p.device_id);
    if (peerIds.length > 0) {
      await admin
        .from("devices")
        .update({ playlists_version: nextVersion })
        .in("id", peerIds);
    }

    await writeAuditLog({
      actorRole: "b2c_device",
      action: "vip.playlist.update_synced",
      targetType: "device",
      targetId: device.id,
      metadata: { playlist_id: id, account_id: syncedAccountId, type: body.type },
    });

    return NextResponse.json({ ok: true });
  }

  const { error } = await admin
    .from("device_playlists")
    .update({
      name: body.name,
      type: body.type,
      payload_enc: encrypted.enc,
      payload_iv: encrypted.iv,
      payload_tag: encrypted.tag,
      host_preview: nextHostPreview,
      pin_hash: nextPinHash,
    })
    .eq("id", id)
    .eq("device_id", device.id);

  if (error) {
    console.error("[vip/playlists PATCH] device_playlists update failed:", { id, deviceId: device.id, error });
    return NextResponse.json(
      { error: "Failed to update playlist.", error_code: "playlist_update_failed" },
      { status: 500 }
    );
  }

  await admin
    .from("devices")
    .update({ playlists_version: (device.playlists_version || 0) + 1 })
    .eq("id", device.id);

  try {
    await syncAccountPlaylistsFromDevice(admin, device.id);
  } catch {
    // Fallback silencieux pour ne jamais bloquer la mise à jour de playlist
  }

  await writeAuditLog({
    actorRole: "b2c_device",
    action: "vip.playlist.update",
    targetType: "device",
    targetId: device.id,
    metadata: { playlist_id: id, type: body.type },
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { session, device } = await resolveVipSessionAndDevice();
  if (!session) {
    return NextResponse.json(
      { error: "Member access required.", error_code: "auth_required" },
      { status: 401 }
    );
  }
  if (!device) {
    return NextResponse.json(
      { error: "Device not found.", error_code: "device_not_found" },
      { status: 404 }
    );
  }

  const { id } = await context.params;
  const admin = createSupabaseAdmin();

  const { data: existing } = await admin
    .from("device_playlists")
    .select("id, is_locked_by_reseller")
    .eq("id", id)
    .eq("device_id", device.id)
    .maybeSingle();

  if (!existing) {
    // Fallback : suppression directe d'une playlist partagée dans account_playlists
    const link = await getAccountLinkForDevice(admin, device.id);
    if (!link) {
      return NextResponse.json(
        { error: "Playlist not found.", error_code: "playlist_not_found" },
        { status: 404 }
      );
    }
    const { data: syncedRow } = await admin
      .from("account_playlists")
      .select("id, is_locked_by_reseller")
      .eq("id", id)
      .eq("account_id", link.account_id)
      .is("deleted_at", null)
      .maybeSingle();

    if (!syncedRow) {
      return NextResponse.json(
        { error: "Playlist not found.", error_code: "playlist_not_found" },
        { status: 404 }
      );
    }
    if (syncedRow.is_locked_by_reseller) {
      return NextResponse.json(
        {
          error: "This playlist is locked by your reseller.",
          error_code: "reseller_locked",
        },
        { status: 403 }
      );
    }

    await admin
      .from("account_playlists")
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", id)
      .eq("account_id", link.account_id);

    const { data: account } = await admin
      .from("apaz_accounts")
      .select("playlists_version")
      .eq("id", link.account_id)
      .maybeSingle();
    const nextVersion = Number(account?.playlists_version || device.playlists_version || 0) + 1;
    await admin
      .from("apaz_accounts")
      .update({ playlists_version: nextVersion, updated_at: new Date().toISOString() })
      .eq("id", link.account_id);

    const { data: peers } = await admin
      .from("account_devices")
      .select("device_id")
      .eq("account_id", link.account_id)
      .eq("sync_enabled", true);
    const peerIds = (peers || []).map((p) => p.device_id);
    if (peerIds.length > 0) {
      await admin
        .from("devices")
        .update({ playlists_version: nextVersion })
        .in("id", peerIds);
    }

    await writeAuditLog({
      actorRole: "b2c_device",
      action: "vip.playlist.delete_synced",
      targetType: "device",
      targetId: device.id,
      metadata: { playlist_id: id, account_id: link.account_id },
    });

    return NextResponse.json({ ok: true });
  }
  if (existing.is_locked_by_reseller) {
    return NextResponse.json(
      {
        error: "This playlist is locked by your reseller.",
        error_code: "reseller_locked",
      },
      { status: 403 }
    );
  }

  await admin
    .from("device_playlists")
    .delete()
    .eq("id", id)
    .eq("device_id", device.id);

  await admin
    .from("devices")
    .update({ playlists_version: (device.playlists_version || 0) + 1 })
    .eq("id", device.id);

  try {
    await syncAccountPlaylistsFromDevice(admin, device.id);
  } catch {
    // Fallback silencieux pour ne jamais bloquer la suppression de playlist
  }

  await writeAuditLog({
    actorRole: "b2c_device",
    action: "vip.playlist.delete",
    targetType: "device",
    targetId: device.id,
    metadata: { playlist_id: id },
  });

  return NextResponse.json({ ok: true });
}

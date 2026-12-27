import type { SupabaseClient } from "@supabase/supabase-js";
import { decryptJson } from "@/lib/crypto";
import type { DeviceRow, PlaylistPayload } from "@/lib/types";

export interface ApazAccountRow {
  id: string;
  primary_device_id: string;
  label: string;
  playlists_version: number;
  created_at: string;
  updated_at: string;
}

export interface AccountDeviceRow {
  account_id: string;
  device_id: string;
  label: string;
  sync_enabled: boolean;
  linked_at: string;
}

export interface AccountPlaylistRow {
  id: string;
  account_id: string;
  name: string;
  payload_enc: string;
  payload_iv: string;
  payload_tag: string;
  sort_order: number;
  pin_hash: string | null;
  is_locked_by_reseller: boolean;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface SyncedPlaylistResponse {
  mac_address: string;
  playlists_version: number;
  synced: true;
  playlists: Array<
    PlaylistPayload & {
      id: string;
      name: string;
      has_pin: boolean;
      is_locked_by_reseller: boolean;
      updated_at: string;
    }
  >;
}

/**
 * Détecte proprement si la migration 028 n'est pas encore appliquée en base,
 * afin de garantir un fallback silencieux vers `device_playlists` sans erreur 500.
 */
function isMissingTableError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  if (error.code === "42P01" || error.code === "PGRST205") return true;
  return /apaz_accounts|account_devices|account_playlists|schema cache/i.test(error.message || "");
}

/**
 * Retourne le lien compte/appareil actif si présent, sinon null.
 * Ne lève jamais d'exception si la migration 028 n'est pas encore jouée.
 */
export async function getAccountLinkForDevice(
  admin: SupabaseClient,
  deviceId: string
): Promise<AccountDeviceRow | null> {
  const { data, error } = await admin
    .from("account_devices")
    .select("account_id, device_id, label, sync_enabled, linked_at")
    .eq("device_id", deviceId)
    .maybeSingle();

  if (error) {
    if (isMissingTableError(error)) return null;
    return null;
  }

  return (data as AccountDeviceRow) || null;
}

/**
 * Retourne les playlists synchronisées du compte si l'appareil est lié ET
 * que `sync_enabled` est actif. Retourne `null` dans tous les autres cas
 * (appareil non lié, sync désactivée, migration 028 non appliquée) afin que
 * la route existante continue de servir `device_playlists` à l'identique.
 */
export async function getSyncedPlaylistsForDevice(
  admin: SupabaseClient,
  device: DeviceRow
): Promise<SyncedPlaylistResponse | null> {
  const link = await getAccountLinkForDevice(admin, device.id);
  if (!link || !link.sync_enabled) return null;

  const { data: account, error: accErr } = await admin
    .from("apaz_accounts")
    .select("id, playlists_version")
    .eq("id", link.account_id)
    .maybeSingle();

  if (accErr || !account) return null;

  const { data: rows, error: plErr } = await admin
    .from("account_playlists")
    .select("*")
    .eq("account_id", link.account_id)
    .is("deleted_at", null)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (plErr) return null;

  const playlists = ((rows || []) as AccountPlaylistRow[]).map((row) => {
    const decrypted = decryptJson<PlaylistPayload>(
      row.payload_enc,
      row.payload_iv,
      row.payload_tag
    );
    return {
      id: row.id,
      name: row.name,
      ...decrypted,
      has_pin: Boolean(row.pin_hash),
      is_locked_by_reseller: row.is_locked_by_reseller,
      updated_at: row.updated_at,
    };
  });

  return {
    mac_address: device.mac_address,
    playlists_version: Math.max(device.playlists_version, Number(account.playlists_version || 1)),
    synced: true,
    playlists,
  };
}

/**
 * Crée (si besoin) un compte ApazPlayer à partir d'un appareil principal et
 * copie ses playlists chiffrées existantes vers `account_playlists` SANS
 * supprimer `device_playlists` (un appareil délié retrouve ainsi tout intact).
 */
export async function ensureAccountForDevice(
  admin: SupabaseClient,
  device: DeviceRow,
  deviceLabel = ""
): Promise<ApazAccountRow | null> {
  const existingLink = await getAccountLinkForDevice(admin, device.id);
  if (existingLink) {
    const { data } = await admin
      .from("apaz_accounts")
      .select("*")
      .eq("id", existingLink.account_id)
      .maybeSingle();
    if (data) return data as ApazAccountRow;
  }

  const { data: account, error: createErr } = await admin
    .from("apaz_accounts")
    .insert({
      primary_device_id: device.id,
      label: "Mon compte",
      playlists_version: Math.max(1, device.playlists_version || 1),
    })
    .select("*")
    .single();

  if (createErr || !account) return null;

  const { error: linkErr } = await admin.from("account_devices").insert({
    account_id: account.id,
    device_id: device.id,
    label: deviceLabel || device.platform.toUpperCase(),
    sync_enabled: true,
  });

  if (linkErr) return null;

  // Copie additive des playlists déjà présentes sur l'appareil principal
  const { data: localPlaylists } = await admin
    .from("device_playlists")
    .select("name, payload_enc, payload_iv, payload_tag, sort_order, pin_hash, is_locked_by_reseller")
    .eq("device_id", device.id)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (localPlaylists && localPlaylists.length > 0) {
    await admin.from("account_playlists").insert(
      localPlaylists.map((row) => ({
        account_id: account.id,
        ...row,
      }))
    );
  }

  return account as ApazAccountRow;
}

function playlistDedupeKey(row: {
  name: string;
  payload_enc: string;
  payload_iv: string;
  payload_tag: string;
}): string {
  try {
    const p = decryptJson<PlaylistPayload>(row.payload_enc, row.payload_iv, row.payload_tag);
    if (p.type === "xtream") {
      const server = String(p.server || "").trim().toLowerCase().replace(/\/+$/, "");
      const user = String(p.username || "").trim();
      if (server && user) return `xtream|${server}|${user}`;
    } else if (p.type === "m3u") {
      const url = String(p.url || "").trim().replace(/\/+$/, "");
      if (url) return `m3u|${url}`;
    }
  } catch {
    // Fallback par nom si le payload ne peut pas être déchiffré.
  }
  return `name|${String(row.name || "").trim().toLowerCase()}`;
}

/**
 * Lie un appareil supplémentaire à un compte existant et fusionne de manière
 * additive ses `device_playlists` manquantes dans `account_playlists` afin
 * qu'aucune playlist ne disparaisse après la liaison.
 * Refuse si l'appareil est banni ou déjà rattaché à un autre compte.
 */
export async function linkDeviceToAccount(
  admin: SupabaseClient,
  accountId: string,
  targetDevice: DeviceRow,
  label = ""
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (targetDevice.status === "banned") {
    return { ok: false, error: "Cet appareil est suspendu." };
  }

  const existing = await getAccountLinkForDevice(admin, targetDevice.id);
  if (existing) {
    if (existing.account_id === accountId) {
      return { ok: true };
    }
    return { ok: false, error: "Cet appareil est déjà lié à un autre compte." };
  }

  const { error } = await admin.from("account_devices").insert({
    account_id: accountId,
    device_id: targetDevice.id,
    label: label.trim() || targetDevice.platform.toUpperCase(),
    sync_enabled: true,
  });

  if (error) {
    return { ok: false, error: "Impossible de lier cet appareil pour le moment." };
  }

  // Fusion additive des playlists locales de l'appareil lié vers le compte partagé
  try {
    const { data: localPlaylists } = await admin
      .from("device_playlists")
      .select("name, payload_enc, payload_iv, payload_tag, sort_order, pin_hash, is_locked_by_reseller")
      .eq("device_id", targetDevice.id)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });

    if (localPlaylists && localPlaylists.length > 0) {
      const { data: existingRows } = await admin
        .from("account_playlists")
        .select("name, payload_enc, payload_iv, payload_tag, sort_order")
        .eq("account_id", accountId)
        .is("deleted_at", null);

      const existingKeys = new Set(
        (existingRows || []).map((row) => playlistDedupeKey(row))
      );
      let nextOrder = (existingRows || []).reduce(
        (max, r) => Math.max(max, Number(r.sort_order || 0) + 1),
        0
      );

      const toInsert = localPlaylists
        .filter((row) => {
          const key = playlistDedupeKey(row);
          if (existingKeys.has(key)) return false;
          existingKeys.add(key);
          return true;
        })
        .map((row) => ({
          account_id: accountId,
          ...row,
          sort_order: nextOrder++,
        }));

      if (toInsert.length > 0) {
        await admin.from("account_playlists").insert(toInsert);

        const { data: account } = await admin
          .from("apaz_accounts")
          .select("id, playlists_version")
          .eq("id", accountId)
          .maybeSingle();

        if (account) {
          const nextVersion = Number(account.playlists_version || 1) + 1;
          await admin
            .from("apaz_accounts")
            .update({
              playlists_version: nextVersion,
              updated_at: new Date().toISOString(),
            })
            .eq("id", accountId);

          const { data: peers } = await admin
            .from("account_devices")
            .select("device_id")
            .eq("account_id", accountId)
            .eq("sync_enabled", true);

          const peerIds = (peers || []).map((p) => p.device_id);
          if (peerIds.length > 0) {
            await admin
              .from("devices")
              .update({ playlists_version: nextVersion })
              .in("id", peerIds);
          }
        }
      }
    }
  } catch {
    // La liaison reste valide même si la fusion additive échoue temporairement.
  }

  return { ok: true };
}

/**
 * Délie un appareil d'un compte. Ses `device_playlists` locales n'ayant jamais
 * été supprimées, il redevient immédiatement indépendant sans perte de données.
 */
export async function unlinkDeviceFromAccount(
  admin: SupabaseClient,
  accountId: string,
  deviceId: string
): Promise<boolean> {
  const { error } = await admin
    .from("account_devices")
    .delete()
    .eq("account_id", accountId)
    .eq("device_id", deviceId);
  return !error;
}

/**
 * Active ou désactive la synchronisation pour un appareil donné.
 */
export async function setDeviceSyncEnabled(
  admin: SupabaseClient,
  accountId: string,
  deviceId: string,
  syncEnabled: boolean
): Promise<boolean> {
  const { error } = await admin
    .from("account_devices")
    .update({ sync_enabled: syncEnabled })
    .eq("account_id", accountId)
    .eq("device_id", deviceId);
  return !error;
}

/**
 * Miroir d'écriture sûr (V1) : lorsqu'une playlist est ajoutée, modifiée ou
 * supprimée sur un appareil lié (avec sync_enabled=true), répercute l'état
 * chiffré AES-256 vers `account_playlists` et incrémente `playlists_version`
 * sur le compte ainsi que sur les autres appareils liés actifs.
 * Ne lève jamais d'erreur si la migration 028 n'est pas jouée ou si
 * l'appareil n'est pas lié (zéro impact en production).
 */
export async function syncAccountPlaylistsFromDevice(
  admin: SupabaseClient,
  deviceId: string
): Promise<void> {
  const link = await getAccountLinkForDevice(admin, deviceId);
  if (!link || !link.sync_enabled) return;

  const { data: account, error: accErr } = await admin
    .from("apaz_accounts")
    .select("id, playlists_version")
    .eq("id", link.account_id)
    .maybeSingle();

  if (accErr || !account) return;

  const { data: localRows, error: localErr } = await admin
    .from("device_playlists")
    .select(
      "name, payload_enc, payload_iv, payload_tag, sort_order, pin_hash, is_locked_by_reseller"
    )
    .eq("device_id", deviceId)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (localErr) return;

  // Remplacement atomique logique : soft-delete des anciennes entrées actives
  // puis insertion du snapshot chiffré courant.
  await admin
    .from("account_playlists")
    .update({ deleted_at: new Date().toISOString() })
    .eq("account_id", link.account_id)
    .is("deleted_at", null);

  if (localRows && localRows.length > 0) {
    await admin.from("account_playlists").insert(
      localRows.map((row) => ({
        account_id: link.account_id,
        ...row,
      }))
    );
  }

  const nextVersion = Number(account.playlists_version || 0) + 1;
  await admin
    .from("apaz_accounts")
    .update({
      playlists_version: nextVersion,
      updated_at: new Date().toISOString(),
    })
    .eq("id", link.account_id);

  // Notifie les autres appareils liés actifs via playlists_version
  const { data: peers } = await admin
    .from("account_devices")
    .select("device_id")
    .eq("account_id", link.account_id)
    .eq("sync_enabled", true)
    .neq("device_id", deviceId);

  const peerIds = (peers || []).map((p) => p.device_id);
  if (peerIds.length > 0) {
    await admin
      .from("devices")
      .update({ playlists_version: nextVersion })
      .in("id", peerIds);
  }
}

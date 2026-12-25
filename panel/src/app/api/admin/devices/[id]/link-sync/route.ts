import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ensureAccountForDevice,
  linkDeviceToAccount,
  syncAccountPlaylistsFromDevice,
} from "@/lib/account-sync";
import { requirePanelUser, writeAuditLog } from "@/lib/auth";
import { hashSecret } from "@/lib/crypto";
import { getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import type { DeviceRow } from "@/lib/types";
import { deriveDeviceMemberCode } from "@/lib/vip-auth";

export const runtime = "nodejs";

const BodySchema = z.object({
  peer_device_id: z.string().uuid(),
  notify_client: z.boolean().optional().default(true),
});

function formatPlatform(platform: string): string {
  const map: Record<string, string> = {
    ps5: "PS5",
    android_tv: "Android TV",
    android: "Android",
    windows: "Windows",
    macos: "macOS",
    linux: "Linux",
    tizen: "Samsung Tizen",
    webos: "LG webOS",
    ios: "iOS",
  };
  return map[platform] || platform.replace(/_/g, " ").toUpperCase();
}

function isFrenchCountry(code?: string | null): boolean {
  const c = String(code || "").trim().toUpperCase();
  return ["FR", "BE", "CH", "CA", "LU", "MC", "SN", "CI", "MA", "TN", "DZ", "RE", "GP", "MQ"].includes(c);
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "Identifiant d'appareil invalide." }, { status: 400 });
  }

  let body: z.infer<typeof BodySchema>;
  try {
    body = BodySchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }

  if (body.peer_device_id === id) {
    return NextResponse.json({ error: "Impossible de lier un appareil à lui-même." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();

  const [{ data: currentRow }, { data: peerRow }] = await Promise.all([
    admin.from("devices").select("*").eq("id", id).maybeSingle(),
    admin.from("devices").select("*").eq("id", body.peer_device_id).maybeSingle(),
  ]);

  if (!currentRow || !peerRow) {
    return NextResponse.json({ error: "Appareil introuvable." }, { status: 404 });
  }

  const currentDevice = currentRow as DeviceRow;
  const peerDevice = peerRow as DeviceRow;

  const [{ count: currentPlCount }, { count: peerPlCount }] = await Promise.all([
    admin.from("device_playlists").select("id", { count: "exact", head: true }).eq("device_id", currentDevice.id),
    admin.from("device_playlists").select("id", { count: "exact", head: true }).eq("device_id", peerDevice.id),
  ]);

  // Prefer the device that already has playlists as the account seed
  const primary = (peerPlCount || 0) > (currentPlCount || 0) ? peerDevice : currentDevice;
  const secondary = primary.id === currentDevice.id ? peerDevice : currentDevice;

  const account = await ensureAccountForDevice(admin, primary, formatPlatform(primary.platform));
  if (!account) {
    return NextResponse.json(
      { error: "Impossible de créer ou charger le compte de synchronisation." },
      { status: 500 }
    );
  }

  const linkRes = await linkDeviceToAccount(admin, account.id, secondary, formatPlatform(secondary.platform));
  if (!linkRes.ok) {
    return NextResponse.json({ error: linkRes.error }, { status: 409 });
  }

  // Ensure account_playlists has the playlists from whichever device owns them
  let syncedCount = 0;
  try {
    const { count: accPlCount } = await admin
      .from("account_playlists")
      .select("id", { count: "exact", head: true })
      .eq("account_id", account.id)
      .is("deleted_at", null);

    if ((accPlCount || 0) === 0 && ((peerPlCount || 0) > 0 || (currentPlCount || 0) > 0)) {
      await syncAccountPlaylistsFromDevice(admin, primary.id);
    }

    const { count: finalAccPlCount, data: freshAcc } = await Promise.all([
      admin
        .from("account_playlists")
        .select("id", { count: "exact", head: true })
        .eq("account_id", account.id)
        .is("deleted_at", null),
      admin.from("apaz_accounts").select("playlists_version").eq("id", account.id).maybeSingle(),
    ]).then(([c, a]) => ({ count: c.count || 0, data: a.data }));

    syncedCount = finalAccPlCount;
    const nextVersion = Number(freshAcc?.playlists_version || account.playlists_version || 1);
    await admin
      .from("devices")
      .update({ playlists_version: nextVersion })
      .in("id", [currentDevice.id, peerDevice.id]);
  } catch {
    // Non-blocking
  }

  // Optional automatic client message in the target device's VIP inbox
  let ticketCode: string | null = null;
  if (body.notify_client) {
    try {
      const targetDevice = currentDevice;
      const sourceDevice = peerDevice;
      const targetCode = targetDevice.member_code || deriveDeviceMemberCode(targetDevice.mac_address);
      const sourceCode = sourceDevice.member_code || deriveDeviceMemberCode(sourceDevice.mac_address);
      const targetPlatform = formatPlatform(targetDevice.platform);
      const sourcePlatform = formatPlatform(sourceDevice.platform);
      const useFr = isFrenchCountry(targetDevice.country_code) || isFrenchCountry(sourceDevice.country_code);
      const nowIso = new Date().toISOString();

      const msgBody = useFr
        ? [
            `Bonne nouvelle ! Vos appareils sont maintenant liés et synchronisés.`,
            ``,
            `• Source : ${sourcePlatform} (${sourceCode})`,
            `• Appareil mis à jour : ${targetPlatform} (${targetCode})`,
            syncedCount > 0
              ? `• ${syncedCount} playlist${syncedCount > 1 ? "s" : ""} synchronisée${syncedCount > 1 ? "s" : ""} automatiquement.`
              : `• Toute playlist ajoutée sur l'un apparaîtra automatiquement sur l'autre.`,
            ``,
            `Pour en profiter : ouvrez ou actualisez Sources dans votre application ${targetPlatform}.`,
            `Petit rappel : si votre abonnement IPTV n'autorise qu'1 seule connexion simultanée, évitez de regarder sur les deux appareils en même temps.`,
          ].join("\n")
        : [
            `Good news! Your devices are now linked and synced.`,
            ``,
            `• Source: ${sourcePlatform} (${sourceCode})`,
            `• Updated device: ${targetPlatform} (${targetCode})`,
            syncedCount > 0
              ? `• ${syncedCount} playlist${syncedCount > 1 ? "s" : ""} synced automatically.`
              : `• Any playlist added on one device will automatically appear on the other.`,
            ``,
            `Simply refresh Sources (or restart the app) on your ${targetPlatform}.`,
            `Quick note: if your IPTV provider only allows 1 simultaneous connection, avoid watching on both devices at the exact same time.`,
          ].join("\n");

      const { data: existingTicket } = await admin
        .from("support_tickets")
        .select("id, ticket_code")
        .ilike("mac_address", targetDevice.mac_address)
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (existingTicket?.id) {
        ticketCode = existingTicket.ticket_code;
        await admin.from("support_messages").insert({
          ticket_id: existingTicket.id,
          sender: "admin",
          body: msgBody,
        });
        await admin
          .from("support_tickets")
          .update({
            unread_by_user: true,
            updated_at: nowIso,
          })
          .eq("id", existingTicket.id);
      } else {
        const newTicketCode = `MEM-${crypto.randomInt(10000, 99999)}`;
        const email =
          targetDevice.contact_email ||
          sourceDevice.contact_email ||
          `${targetCode.toLowerCase()}@member.apazplayer.local`;
        const { data: newTicket } = await admin
          .from("support_tickets")
          .insert({
            ticket_code: newTicketCode,
            access_token_hash: hashSecret(crypto.randomBytes(24).toString("hex")),
            email,
            mac_address: targetDevice.mac_address,
            platform: targetDevice.platform,
            category: "support",
            subject: useFr
              ? `[Membre ${targetCode}] Playlist synchronisée (${targetPlatform})`
              : `[Membre ${targetCode}] Playlist synced (${targetPlatform})`,
            status: "in_progress",
            unread_by_admin: false,
            unread_by_user: true,
            updated_at: nowIso,
          })
          .select("id, ticket_code")
          .single();

        if (newTicket?.id) {
          ticketCode = newTicket.ticket_code;
          await admin.from("support_messages").insert({
            ticket_id: newTicket.id,
            sender: "admin",
            body: msgBody,
          });
        }
      }
    } catch {
      // Non-blocking message notification
    }
  }

  await writeAuditLog({
    actorId: auth.profile.id,
    actorRole: "super_admin",
    action: "admin.device.link_sync",
    targetType: "device",
    targetId: currentDevice.id,
    metadata: {
      peer_device_id: peerDevice.id,
      account_id: account.id,
      synced_playlists: syncedCount,
      ticket_code: ticketCode,
    },
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({
    ok: true,
    account_id: account.id,
    synced_playlists: syncedCount,
    ticket_code: ticketCode,
  });
}

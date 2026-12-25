import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ensureAccountForDevice,
  getAccountLinkForDevice,
  linkDeviceToAccount,
  syncAccountPlaylistsFromDevice,
} from "@/lib/account-sync";
import { normalizeMac, verifySecret } from "@/lib/crypto";
import { checkRateLimitShared, getClientIp } from "@/lib/rate-limit";
import { findSameClientSiblingDevices } from "@/lib/sibling-devices";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import type { DeviceRow } from "@/lib/types";
import { findDeviceByMemberCode, resolveVipSessionAndDevice } from "@/lib/vip-device";

export const runtime = "nodejs";

const LinkDeviceSchema = z.union([
  z.object({
    member_code: z
      .string()
      .trim()
      .transform((v) => v.toUpperCase().replace(/\s+/g, ""))
      .refine((v) => /^APZ-[A-Z2-9]{6}$/.test(v), "Code membre invalide (APZ-XXXXXX)."),
    label: z.string().trim().max(48).optional().default(""),
  }),
  z.object({
    mac_address: z.string().trim().min(6).max(32),
    device_key: z.string().trim().min(4).max(128),
    label: z.string().trim().max(48).optional().default(""),
  }),
]);

export async function POST(request: Request) {
  const { session, device } = await resolveVipSessionAndDevice();
  if (!session || !device) {
    return NextResponse.json(
      { error: "Authentification membre requise.", error_code: "auth_required" },
      { status: 401 }
    );
  }

  const ip = getClientIp(request);
  const rl = await checkRateLimitShared(`vip_account_link:${ip}:${device.id}`, 8, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Trop de tentatives. Réessayez dans un instant." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }

  const parsed = LinkDeviceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Veuillez renseigner un code membre APZ-XXXXXX ou une adresse MAC + Device Key valides." },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdmin();
  let target: DeviceRow | null = null;

  if ("member_code" in parsed.data) {
    const code = parsed.data.member_code;
    const found = await findDeviceByMemberCode<DeviceRow>(admin, code, "*", "*");
    if (!found) {
      return NextResponse.json(
        { error: "Aucun appareil trouvé avec ce code membre." },
        { status: 404 }
      );
    }
    const siblings = await findSameClientSiblingDevices(admin, request, device);
    const isSameClient = siblings.some((s) => s.id === found.id || s.memberCode === code);
    if (!isSameClient) {
      return NextResponse.json(
        {
          error:
            "Pour votre sécurité, ouvrez d'abord l'Espace Membre sur cet appareil (ou utilisez son adresse MAC + Device Key).",
        },
        { status: 403 }
      );
    }
    target = found;
  } else {
    const normMac = normalizeMac(parsed.data.mac_address);
    const { data: targetRow } = await admin
      .from("devices")
      .select("*")
      .eq("mac_address", normMac)
      .maybeSingle();

    const candidate = targetRow as DeviceRow | null;
    if (!candidate || !verifySecret(parsed.data.device_key, candidate.device_key_hash)) {
      return NextResponse.json(
        { error: "Adresse MAC ou Device Key incorrecte." },
        { status: 403 }
      );
    }
    target = candidate;
  }

  if (target.id === device.id) {
    return NextResponse.json(
      { error: "Cet appareil est déjà l'appareil principal." },
      { status: 400 }
    );
  }

  // If the current device is unlinked OR alone on an empty solo account,
  // and the target device already belongs to another account, join the target's
  // existing account instead of failing with "déjà lié à un autre compte".
  const [currentLink, targetLink] = await Promise.all([
    getAccountLinkForDevice(admin, device.id),
    getAccountLinkForDevice(admin, target.id),
  ]);

  let canJoinTarget = !currentLink && Boolean(targetLink);
  if (currentLink && targetLink && currentLink.account_id !== targetLink.account_id) {
    const [{ count: peerCount }, { count: curPlCount }] = await Promise.all([
      admin
        .from("account_devices")
        .select("device_id", { count: "exact", head: true })
        .eq("account_id", currentLink.account_id),
      admin
        .from("account_playlists")
        .select("id", { count: "exact", head: true })
        .eq("account_id", currentLink.account_id)
        .is("deleted_at", null),
    ]);
    if ((peerCount || 0) <= 1 && (curPlCount || 0) === 0) {
      await admin
        .from("account_devices")
        .delete()
        .eq("account_id", currentLink.account_id)
        .eq("device_id", device.id);
      canJoinTarget = true;
    }
  }

  if (canJoinTarget && targetLink) {
    const joinRes = await linkDeviceToAccount(
      admin,
      targetLink.account_id,
      device,
      device.platform.toUpperCase()
    );
    if (!joinRes.ok) {
      return NextResponse.json({ error: joinRes.error }, { status: 409 });
    }
    try {
      const { data: targetAccount } = await admin
        .from("apaz_accounts")
        .select("playlists_version")
        .eq("id", targetLink.account_id)
        .maybeSingle();
      if (targetAccount?.playlists_version) {
        await admin
          .from("devices")
          .update({ playlists_version: Number(targetAccount.playlists_version) })
          .eq("id", device.id);
      }
    } catch {
      // Non-blocking best-effort version bump
    }
    return NextResponse.json({
      ok: true,
      account_id: targetLink.account_id,
      linked_device_id: target.id,
      joined_existing: true,
    });
  }

  const account = await ensureAccountForDevice(admin, device, device.platform.toUpperCase());
  if (!account) {
    return NextResponse.json(
      { error: "Synchronisation non encore activée sur ce serveur." },
      { status: 503 }
    );
  }

  const result = await linkDeviceToAccount(admin, account.id, target, parsed.data.label);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 409 });
  }

  // Smart playlist inheritance: if the shared account has 0 playlists yet
  // (e.g. user linked from a fresh Android TV to their PS5), mirror the
  // target device's existing playlists into the shared account and bump
  // playlists_version on all linked devices immediately.
  try {
    const [{ count: accountPlCount }, { count: targetPlCount }] = await Promise.all([
      admin
        .from("account_playlists")
        .select("id", { count: "exact", head: true })
        .eq("account_id", account.id)
        .is("deleted_at", null),
      admin
        .from("device_playlists")
        .select("id", { count: "exact", head: true })
        .eq("device_id", target.id),
    ]);
    if ((accountPlCount || 0) === 0 && (targetPlCount || 0) > 0) {
      await syncAccountPlaylistsFromDevice(admin, target.id);
    } else if ((accountPlCount || 0) > 0) {
      await admin
        .from("devices")
        .update({ playlists_version: Number(account.playlists_version || 1) })
        .eq("id", target.id);
    }
  } catch {
    // Non-blocking best-effort sync
  }

  return NextResponse.json({ ok: true, account_id: account.id, linked_device_id: target.id });
}

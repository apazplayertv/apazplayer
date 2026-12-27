import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ensureAccountForDevice,
  getAccountLinkForDevice,
  linkDeviceToAccount,
  syncAccountPlaylistsFromDevice,
} from "@/lib/account-sync";
import { writeAuditLog } from "@/lib/auth";
import { computeEffectiveLicense, normalizeMac, verifySecret } from "@/lib/crypto";
import {
  canDeviceClaimFreeYear,
  FREE_OFFER_DURATION_DAYS,
  FREE_OFFER_NOTE_TAG,
  hasDeviceClaimedFreeOffer,
} from "@/lib/free-offer";
import { checkRateLimitShared, getClientIp } from "@/lib/rate-limit";
import { findSameClientSiblingDevices } from "@/lib/sibling-devices";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import type { DeviceRow } from "@/lib/types";
import { deriveDeviceMemberCode } from "@/lib/vip-auth";
import { findDeviceByMemberCode, resolveVipSessionAndDevice } from "@/lib/vip-device";

const MAX_FREE_OFFER_CLAIMS_PER_IP_PLATFORM = 2;

async function maybeAutoActivateFreeMonthForLinkedDevice(
  admin: ReturnType<typeof createSupabaseAdmin>,
  dev: DeviceRow,
  accountId: string,
  ip: string
): Promise<boolean> {
  try {
    const now = new Date();
    const eff = computeEffectiveLicense(dev, now);
    if (
      !canDeviceClaimFreeYear({
        platform: dev.platform,
        status: dev.status,
        effective_status: eff.status,
        license_activated_at: dev.license_activated_at,
        note: dev.note,
      })
    ) {
      return false;
    }

    const platformKey = String(dev.platform || "").trim().toLowerCase();
    if (platformKey && ip && ip !== "unknown") {
      const sinceIso = new Date(now.getTime() - 90 * 86_400_000).toISOString();
      const [{ data: sameIpDevices }, { data: recentClaimLogs }] = await Promise.all([
        admin
          .from("devices")
          .select("id, note")
          .eq("platform", platformKey)
          .eq("last_ip", ip)
          .neq("id", dev.id)
          .gte("last_seen_at", sinceIso)
          .limit(20),
        admin
          .from("audit_logs")
          .select("target_id, metadata")
          .eq("action", "vip.free_trial_30d_claimed")
          .eq("ip_address", ip)
          .gte("created_at", sinceIso)
          .limit(20),
      ]);

      const claimedDeviceIds = new Set<string>();
      for (const row of sameIpDevices || []) {
        const rowId = String(row.id || "");
        if (
          rowId &&
          rowId !== dev.id &&
          hasDeviceClaimedFreeOffer({ note: typeof row.note === "string" ? row.note : "" })
        ) {
          claimedDeviceIds.add(rowId);
        }
      }
      for (const log of recentClaimLogs || []) {
        const meta = (log.metadata || {}) as Record<string, unknown>;
        const targetId = String(log.target_id || "");
        if (
          targetId &&
          targetId !== dev.id &&
          String(meta.platform || "").trim().toLowerCase() === platformKey
        ) {
          claimedDeviceIds.add(targetId);
        }
      }
      if (claimedDeviceIds.size >= MAX_FREE_OFFER_CLAIMS_PER_IP_PLATFORM) {
        return false;
      }
    }

    const currentTrialEndMs = dev.trial_ends_at ? Date.parse(dev.trial_ends_at) : 0;
    const baseMs =
      Number.isFinite(currentTrialEndMs) && currentTrialEndMs > now.getTime()
        ? currentTrialEndMs
        : now.getTime();
    const expiresIso = new Date(baseMs + FREE_OFFER_DURATION_DAYS * 86_400_000).toISOString();
    const prevNote = String(dev.note || "").trim();
    const maxPrevLen = 160 - 3 - FREE_OFFER_NOTE_TAG.length;
    const nextNote = prevNote
      ? prevNote.length <= maxPrevLen
        ? `${prevNote} | ${FREE_OFFER_NOTE_TAG}`
        : `${prevNote.slice(0, maxPrevLen).trimEnd()} | ${FREE_OFFER_NOTE_TAG}`
      : FREE_OFFER_NOTE_TAG;

    const { data: claimedDev, error: claimErr } = await admin
      .from("devices")
      .update({
        status: "trial",
        trial_ends_at: expiresIso,
        note: nextNote,
      })
      .eq("id", dev.id)
      .in("status", ["trial", "expired"])
      .select("id")
      .maybeSingle();

    if (claimErr || !claimedDev) return false;

    await writeAuditLog({
      actorRole: "device",
      action: "vip.free_trial_30d_claimed",
      targetType: "device",
      targetId: dev.id,
      metadata: {
        mac: dev.mac_address,
        code: dev.member_code || deriveDeviceMemberCode(dev.mac_address),
        platform: dev.platform,
        country: dev.country_code,
        previous_status: eff.status,
        expires_at: expiresIso,
        duration_days: FREE_OFFER_DURATION_DAYS,
        trigger: "auto_account_link",
        account_id: accountId,
      },
      ipAddress: ip,
    });
    return true;
  } catch {
    return false;
  }
}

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
    let freeMonthAutoActivated = false;
    try {
      const [{ data: targetAccount }, { count: syncedPlCount }] = await Promise.all([
        admin
          .from("apaz_accounts")
          .select("playlists_version")
          .eq("id", targetLink.account_id)
          .maybeSingle(),
        admin
          .from("account_playlists")
          .select("id", { count: "exact", head: true })
          .eq("account_id", targetLink.account_id)
          .is("deleted_at", null),
      ]);
      if (targetAccount?.playlists_version) {
        await admin
          .from("devices")
          .update({ playlists_version: Number(targetAccount.playlists_version) })
          .eq("id", device.id);
      }
      if ((syncedPlCount || 0) > 0) {
        freeMonthAutoActivated = await maybeAutoActivateFreeMonthForLinkedDevice(
          admin,
          device,
          targetLink.account_id,
          ip
        );
      }
    } catch {
      // Non-blocking best-effort version bump & bonus activation
    }
    return NextResponse.json({
      ok: true,
      account_id: targetLink.account_id,
      linked_device_id: target.id,
      joined_existing: true,
      free_month_auto_activated: freeMonthAutoActivated,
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
  let freeMonthAutoActivated = false;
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
    let hasSyncedPlaylists = (accountPlCount || 0) > 0;
    if ((accountPlCount || 0) === 0 && (targetPlCount || 0) > 0) {
      await syncAccountPlaylistsFromDevice(admin, target.id);
      hasSyncedPlaylists = true;
    } else if ((accountPlCount || 0) > 0) {
      await admin
        .from("devices")
        .update({ playlists_version: Number(account.playlists_version || 1) })
        .eq("id", target.id);
    }
    if (hasSyncedPlaylists) {
      const [curActivated, tgtActivated] = await Promise.all([
        maybeAutoActivateFreeMonthForLinkedDevice(admin, device, account.id, ip),
        maybeAutoActivateFreeMonthForLinkedDevice(admin, target, account.id, ip),
      ]);
      freeMonthAutoActivated = curActivated || tgtActivated;
    }
  } catch {
    // Non-blocking best-effort sync
  }

  return NextResponse.json({
    ok: true,
    account_id: account.id,
    linked_device_id: target.id,
    free_month_auto_activated: freeMonthAutoActivated,
  });
}

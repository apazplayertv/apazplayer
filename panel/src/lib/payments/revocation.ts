import { createSupabaseAdmin } from "../supabase/server";

export type RevocationReason = "refund" | "dispute" | "manual_refund";

export interface RevokedVoucherInfo {
  id: string;
  code: string;
  plan: string;
  wasRedeemed: boolean;
  alreadyRevoked: boolean;
  redeemedDeviceId: string | null;
  redeemedDeviceMac: string | null;
  secondaryDeviceRevoked: boolean;
  secondaryDeviceNote: string | null;
}

export interface RevocationResult {
  primaryDeviceMac: string | null;
  previousPrimaryStatus: string | null;
  primaryLicenseRevoked: boolean;
  primaryNote: string;
  vouchersFound: number;
  unusedVouchersRevoked: number;
  secondaryDevicesRevoked: number;
  vouchers: RevokedVoucherInfo[];
  summaryLines: string[];
}

function buildRevocationTag(reason: RevocationReason): string {
  if (reason === "dispute") return "[REVOKED_DISPUTE]";
  if (reason === "manual_refund") return "[REVOKED_MANUAL_REFUND]";
  return "[REVOKED_REFUND]";
}

function getLinkedVoucherNotes(paymentId: string): string[] {
  return [
    `pack:${paymentId}`,
    `gift_1y:${paymentId}`,
    `gift_vip_2x_1y:${paymentId}`,
    `gift_vip_3x_lt:${paymentId}`,
  ];
}

async function hasOtherValidLicensePayment(
  admin: ReturnType<typeof createSupabaseAdmin>,
  deviceId: string,
  excludePaymentId: string
): Promise<string | null> {
  const { data } = await admin
    .from("payments")
    .select("id, kind")
    .eq("device_id", deviceId)
    .eq("status", "completed")
    .in("kind", ["b2c_1y", "b2c_lifetime"])
    .neq("id", excludePaymentId)
    .limit(1);

  if (data && data.length > 0) {
    return data[0].id as string;
  }
  return null;
}

async function revokeDeviceLicenseIfEligible(
  admin: ReturnType<typeof createSupabaseAdmin>,
  params: {
    deviceId: string;
    excludePaymentId: string;
    nowIso: string;
    label: string;
  }
): Promise<{
  mac: string | null;
  previousStatus: string | null;
  revoked: boolean;
  note: string;
}> {
  const { data: device } = await admin
    .from("devices")
    .select("id, mac_address, status")
    .eq("id", params.deviceId)
    .maybeSingle();

  if (!device) {
    return {
      mac: null,
      previousStatus: null,
      revoked: false,
      note: `${params.label} : appareil ${params.deviceId} introuvable.`,
    };
  }

  const mac = device.mac_address as string;
  const previousStatus = device.status as string;

  const otherPaymentId = await hasOtherValidLicensePayment(
    admin,
    device.id as string,
    params.excludePaymentId
  );
  if (otherPaymentId) {
    return {
      mac,
      previousStatus,
      revoked: false,
      note: `${params.label} : licence conservée sur ${mac} (un autre paiement valide existe : ${otherPaymentId}).`,
    };
  }

  if (previousStatus === "active_1y" || previousStatus === "active_lifetime") {
    const { error: devErr } = await admin
      .from("devices")
      .update({
        status: "expired",
        license_expires_at: params.nowIso,
      })
      .eq("id", device.id)
      .in("status", ["active_1y", "active_lifetime"]);

    if (devErr) {
      return {
        mac,
        previousStatus,
        revoked: false,
        note: `⚠️ ${params.label} : échec de révocation sur ${mac} (${devErr.message}).`,
      };
    }

    return {
      mac,
      previousStatus,
      revoked: true,
      note: `✅ ${params.label} (${previousStatus}) révoquée automatiquement sur ${mac} (passé en expired).`,
    };
  }

  return {
    mac,
    previousStatus,
    revoked: false,
    note: `${params.label} : appareil ${mac} déjà en statut "${previousStatus}".`,
  };
}

/**
 * Revokes ALL entitlements tied to a refunded/disputed payment:
 * 1. Primary device license (unless covered by another completed license payment)
 * 2. All bonus / gift vouchers created by fulfillment (`pack:<id>`, `gift_*:<id>`)
 *    - Unused vouchers are immediately expired so `rpc_redeem_voucher` rejects them
 *    - Already redeemed vouchers trigger revocation on their secondary devices
 *      (unless covered by another completed license payment)
 */
export async function revokePaymentEntitlements(params: {
  admin?: ReturnType<typeof createSupabaseAdmin>;
  payment: {
    id: string;
    kind: string;
    device_id: string | null;
    metadata?: Record<string, unknown> | null;
  };
  reason: RevocationReason;
  nowIso?: string;
}): Promise<RevocationResult> {
  const admin = params.admin ?? createSupabaseAdmin();
  const nowIso = params.nowIso ?? new Date().toISOString();
  const meta =
    params.payment.metadata && typeof params.payment.metadata === "object"
      ? params.payment.metadata
      : {};
  const skipLicense = Boolean(meta.skip_license_activation);
  const tag = buildRevocationTag(params.reason);

  const summaryLines: string[] = [];
  let primaryDeviceMac: string | null = null;
  let previousPrimaryStatus: string | null = null;
  let primaryLicenseRevoked = false;
  let primaryNote = "";

  // 1. Primary device license
  if (
    !skipLicense &&
    params.payment.device_id &&
    (params.payment.kind === "b2c_1y" || params.payment.kind === "b2c_lifetime")
  ) {
    const primaryRes = await revokeDeviceLicenseIfEligible(admin, {
      deviceId: params.payment.device_id,
      excludePaymentId: params.payment.id,
      nowIso,
      label: "Licence principale",
    });
    primaryDeviceMac = primaryRes.mac;
    previousPrimaryStatus = primaryRes.previousStatus;
    primaryLicenseRevoked = primaryRes.revoked;
    primaryNote = primaryRes.note;
    summaryLines.push(primaryRes.note);
  } else if (params.payment.kind === "b2b_credits") {
    primaryNote =
      "Paiement crédits revendeur : vérifiez et ajustez le solde de crédits manuellement.";
    summaryLines.push(primaryNote);
  } else {
    primaryNote =
      "Paiement marqué comme remboursé (aucune licence principale à révoquer).";
    summaryLines.push(primaryNote);
  }

  // 2. All bonus / gift vouchers linked to this payment
  const notePrefixes = getLinkedVoucherNotes(params.payment.id);
  const orFilter = notePrefixes.map((n) => `note.ilike.${n}%`).join(",");
  const { data: linkedVouchers, error: vErr } = await admin
    .from("vouchers")
    .select("id, code, plan, note, redeemed_at, redeemed_by_device_id, expires_at")
    .or(orFilter);

  const vouchers: RevokedVoucherInfo[] = [];
  let unusedVouchersRevoked = 0;
  let secondaryDevicesRevoked = 0;

  if (vErr) {
    summaryLines.push(
      `⚠️ Impossible de vérifier les clés bonus liées : ${vErr.message}`
    );
  } else if (linkedVouchers && linkedVouchers.length > 0) {
    for (const v of linkedVouchers) {
      const currentNote = String(v.note || "");
      const alreadyTagged = /\[REVOKED_/i.test(currentNote);
      const nextNote = alreadyTagged ? currentNote : `${currentNote} ${tag}`.trim();

      if (!v.redeemed_at) {
        // Unused voucher -> immediately expire it so rpc_redeem_voucher blocks it
        const { error: updErr } = await admin
          .from("vouchers")
          .update({
            expires_at: nowIso,
            note: nextNote,
          })
          .eq("id", v.id)
          .is("redeemed_at", null);

        if (!updErr && !alreadyTagged) {
          unusedVouchersRevoked += 1;
        }

        vouchers.push({
          id: v.id as string,
          code: v.code as string,
          plan: v.plan as string,
          wasRedeemed: false,
          alreadyRevoked: alreadyTagged,
          redeemedDeviceId: null,
          redeemedDeviceMac: null,
          secondaryDeviceRevoked: false,
          secondaryDeviceNote: updErr ? updErr.message : null,
        });
      } else {
        // Already redeemed voucher -> tag it and revoke the secondary device if eligible
        if (!alreadyTagged) {
          await admin
            .from("vouchers")
            .update({ note: nextNote })
            .eq("id", v.id);
        }

        let secMac: string | null = null;
        let secRevoked = false;
        let secNote: string | null = null;

        if (v.redeemed_by_device_id) {
          const secRes = await revokeDeviceLicenseIfEligible(admin, {
            deviceId: v.redeemed_by_device_id as string,
            excludePaymentId: params.payment.id,
            nowIso,
            label: `Clé bonus ${v.code}`,
          });
          secMac = secRes.mac;
          secRevoked = secRes.revoked;
          secNote = secRes.note;
          if (secRes.revoked) {
            secondaryDevicesRevoked += 1;
          }
          summaryLines.push(secRes.note);
        }

        vouchers.push({
          id: v.id as string,
          code: v.code as string,
          plan: v.plan as string,
          wasRedeemed: true,
          alreadyRevoked: alreadyTagged,
          redeemedDeviceId: (v.redeemed_by_device_id as string | null) ?? null,
          redeemedDeviceMac: secMac,
          secondaryDeviceRevoked: secRevoked,
          secondaryDeviceNote: secNote,
        });
      }
    }

    if (unusedVouchersRevoked > 0) {
      const codes = vouchers
        .filter((v) => !v.wasRedeemed && !v.alreadyRevoked)
        .map((v) => v.code)
        .join(", ");
      summaryLines.push(
        `✅ ${unusedVouchersRevoked} clé(s) bonus non utilisée(s) désactivée(s) : ${codes}.`
      );
    }
  }

  return {
    primaryDeviceMac,
    previousPrimaryStatus,
    primaryLicenseRevoked,
    primaryNote,
    vouchersFound: vouchers.length,
    unusedVouchersRevoked,
    secondaryDevicesRevoked,
    vouchers,
    summaryLines,
  };
}

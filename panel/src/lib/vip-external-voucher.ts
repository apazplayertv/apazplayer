import type { SupabaseClient } from "@supabase/supabase-js";
import { sendSupportEmail, type MailLocale } from "@/lib/mail";
import { postVipThreadMessage } from "@/lib/vip-bonus-email";
import { deriveDeviceMemberCode } from "@/lib/vip-auth";

export interface ExternalVoucherState {
  enabled: boolean;
  claimed: boolean;
  code: string | null;
  plan: "1y" | "lifetime" | null;
  created_at: string | null;
  redeemed_at: string | null;
  redeemed_device?: {
    member_code: string;
    platform: string;
    masked_mac: string;
  } | null;
}

export function isMissingExternalVoucherTable(
  err: { code?: string; message?: string } | null | undefined
): boolean {
  if (!err) return false;
  return (
    err.code === "42P01" ||
    err.code === "PGRST205" ||
    /vip_external_vouchers|rpc_claim_vip_external_voucher/i.test(err.message || "")
  );
}

/** Masque partiellement une adresse MAC pour l'aperçu de confirmation (ex: AA:BB:**:**:EE:FF). */
export function maskMacAddress(mac: string): string {
  const clean = String(mac || "").trim().toUpperCase();
  const parts = clean.split(":");
  if (parts.length === 6) {
    return `${parts[0]}:${parts[1]}:**:**:${parts[4]}:${parts[5]}`;
  }
  if (clean.length <= 6) return clean;
  return `${clean.slice(0, 4)}••••${clean.slice(-4)}`;
}

export function formatPlatformLabel(platform?: string | null): string {
  const p = String(platform || "").trim().toLowerCase();
  switch (p) {
    case "ps5":
      return "PlayStation 5";
    case "android":
    case "android_tv":
    case "androidtv":
      return "Android TV";
    case "webos":
    case "lg":
      return "LG webOS";
    case "tizen":
    case "samsung":
      return "Samsung Tizen";
    case "windows":
    case "win":
      return "Windows";
    case "macos":
    case "mac":
      return "macOS";
    case "ios":
      return "iOS / Apple";
    case "firetv":
    case "vegaos":
      return "Fire TV / VegaOS";
    default:
      return p ? p.toUpperCase() : "ApazPlayer";
  }
}

export async function getExternalVoucherState(
  admin: SupabaseClient,
  device: { id: string; mac_address: string } | null
): Promise<ExternalVoucherState> {
  if (!device) {
    return {
      enabled: true,
      claimed: false,
      code: null,
      plan: null,
      created_at: null,
      redeemed_at: null,
      redeemed_device: null,
    };
  }

  const { data: claim, error } = await admin
    .from("vip_external_vouchers")
    .select("voucher_code, plan, created_at")
    .eq("source_mac", device.mac_address)
    .maybeSingle();

  if (error) {
    if (isMissingExternalVoucherTable(error)) {
      return {
        enabled: false,
        claimed: false,
        code: null,
        plan: null,
        created_at: null,
        redeemed_at: null,
        redeemed_device: null,
      };
    }
    throw error;
  }

  if (!claim) {
    return {
      enabled: true,
      claimed: false,
      code: null,
      plan: null,
      created_at: null,
      redeemed_at: null,
      redeemed_device: null,
    };
  }

  const { data: voucher } = await admin
    .from("vouchers")
    .select("redeemed_at, redeemed_by_device_id")
    .eq("code", claim.voucher_code)
    .maybeSingle();

  let redeemedDevice: ExternalVoucherState["redeemed_device"] = null;
  if (voucher?.redeemed_by_device_id) {
    const { data: targetDev } = await admin
      .from("devices")
      .select("mac_address, platform, member_code")
      .eq("id", voucher.redeemed_by_device_id)
      .maybeSingle();
    if (targetDev?.mac_address) {
      redeemedDevice = {
        member_code: targetDev.member_code || deriveDeviceMemberCode(targetDev.mac_address),
        platform: formatPlatformLabel(targetDev.platform),
        masked_mac: maskMacAddress(targetDev.mac_address),
      };
    }
  }

  return {
    enabled: true,
    claimed: true,
    code: claim.voucher_code,
    plan: claim.plan === "lifetime" ? "lifetime" : "1y",
    created_at: claim.created_at,
    redeemed_at: voucher?.redeemed_at || null,
    redeemed_device: redeemedDevice,
  };
}

function getPanelUrl(): string {
  return (process.env.NEXT_PUBLIC_PANEL_URL || "https://apazplayer.vercel.app").replace(/\/+$/, "");
}

export async function notifyExternalVoucherClaimed(
  admin: SupabaseClient,
  params: {
    deviceId: string;
    macAddress: string;
    memberCode: string;
    name: string;
    email: string;
    voucherCode: string;
    lang: MailLocale;
  }
): Promise<void> {
  const isFr = params.lang === "fr";
  const cleanName = params.name.trim();
  const activationUrl = `${getPanelUrl()}/vip?tab=activation`;

  const chatSubject = isFr ? "Votre code voucher 2ᵉ écran" : "Your 2nd-screen voucher code";
  const chatBody = isFr
    ? `${cleanName ? `Bonjour ${cleanName}` : "Bonjour"} 👋\n\nVoici votre code voucher offert pour activer ApazPlayer sur un autre appareil (TV, Android, PC, Mac) :\n\n🎟️ Code : ${params.voucherCode}\n\nPour l'activer en 10 secondes :\n1. Ouvrez l'onglet « Activation » de votre espace VIP\n2. Entrez le n° membre (APZ-XXXXXX) de votre nouvel appareil + ce code\n\nL'activation est immédiate !`
    : `${cleanName ? `Hello ${cleanName}` : "Hello"} 👋\n\nHere is your free voucher code to activate ApazPlayer on another device (TV, Android, PC, Mac):\n\n🎟️ Code: ${params.voucherCode}\n\nTo activate it in 10 seconds:\n1. Open the "Activation" tab in your VIP space\n2. Enter the member number (APZ-XXXXXX) of your new device + this code\n\nActivation is instant!`;

  await Promise.allSettled([
    postVipThreadMessage(admin, {
      deviceId: params.deviceId,
      macAddress: params.macAddress,
      memberCode: params.memberCode,
      email: params.email,
      subject: chatSubject,
      body: chatBody,
      category: "activation",
    }),
    sendSupportEmail({
      to: params.email,
      subject: isFr
        ? `🎟️ Votre code voucher ApazPlayer : ${params.voucherCode}`
        : `🎟️ Your ApazPlayer voucher code: ${params.voucherCode}`,
      badge: isFr ? "Cadeau Multi-Écran" : "Multi-Screen Gift",
      headline: isFr ? "Votre code voucher est prêt" : "Your voucher code is ready",
      text: isFr
        ? `${cleanName ? `Bonjour ${cleanName},` : "Bonjour,"}\n\nVoici votre code voucher offert pour activer ApazPlayer sur un autre appareil (Smart TV, Android TV, Windows, Mac).\n\nRendez-vous dans l'onglet « Activation » de votre espace VIP, saisissez le numéro de membre de votre nouvelle application et ce code : l'activation se fait automatiquement.`
        : `${cleanName ? `Hello ${cleanName},` : "Hello,"}\n\nHere is your free voucher code to activate ApazPlayer on another device (Smart TV, Android TV, Windows, Mac).\n\nGo to the "Activation" tab in your VIP space, enter your new app's member number and this code for instant activation.`,
      highlightCode: {
        label: isFr ? "Code Voucher" : "Voucher Code",
        value: params.voucherCode,
      },
      ctaLabel: isFr ? "Activer mon appareil" : "Activate my device",
      ctaUrl: activationUrl,
      lang: params.lang,
    }),
  ]);
}

export async function notifyVoucherActivated(
  admin: SupabaseClient,
  params: {
    sourceDeviceId?: string | null;
    sourceMac?: string | null;
    sourceMemberCode: string;
    contactEmail?: string | null;
    contactName?: string | null;
    targetMemberCode: string;
    targetPlatform: string;
    targetMaskedMac: string;
    voucherCode: string;
    plan: string;
    lang: MailLocale;
  }
): Promise<void> {
  const isFr = params.lang === "fr";
  const planLabel =
    params.plan === "lifetime"
      ? isFr
        ? "Licence À Vie"
        : "Lifetime License"
      : isFr
        ? "Licence 1 An"
        : "1-Year License";

  const chatSubject = isFr
    ? `Appareil activé (${params.targetMemberCode})`
    : `Device activated (${params.targetMemberCode})`;
  const chatBody = isFr
    ? `✅ Activation confirmée !\n\nVotre appareil ${params.targetPlatform} (${params.targetMemberCode} · MAC ${params.targetMaskedMac}) est maintenant actif (${planLabel}).\n\nCode utilisé : ${params.voucherCode}\nRedémarrez simplement l'application sur cet appareil si elle était déjà ouverte.`
    : `✅ Activation confirmed!\n\nYour ${params.targetPlatform} device (${params.targetMemberCode} · MAC ${params.targetMaskedMac}) is now active (${planLabel}).\n\nCode used: ${params.voucherCode}\nSimply restart the app on that device if it was already open.`;

  const jobs: Array<Promise<unknown>> = [
    postVipThreadMessage(admin, {
      deviceId: params.sourceDeviceId,
      macAddress: params.sourceMac,
      memberCode: params.sourceMemberCode,
      email: params.contactEmail || "",
      subject: chatSubject,
      body: chatBody,
      category: "activation",
    }),
  ];

  if (params.contactEmail) {
    jobs.push(
      sendSupportEmail({
        to: params.contactEmail,
        subject: isFr
          ? `✅ Appareil ${params.targetPlatform} activé (${params.targetMemberCode})`
          : `✅ ${params.targetPlatform} device activated (${params.targetMemberCode})`,
        badge: isFr ? "Activation confirmée" : "Activation confirmed",
        headline: isFr ? "Votre nouvel appareil est activé" : "Your new device is active",
        text: isFr
          ? `${params.contactName ? `Bonjour ${params.contactName},` : "Bonjour,"}\n\nVotre code voucher ${params.voucherCode} a bien activé votre appareil ${params.targetPlatform} (${params.targetMemberCode} · MAC ${params.targetMaskedMac}) avec une ${planLabel}.\n\nVous pouvez ouvrir ou relancer ApazPlayer sur cet appareil dès maintenant.`
          : `${params.contactName ? `Hello ${params.contactName},` : "Hello,"}\n\nYour voucher code ${params.voucherCode} has activated your ${params.targetPlatform} device (${params.targetMemberCode} · MAC ${params.targetMaskedMac}) with a ${planLabel}.\n\nYou can open or relaunch ApazPlayer on that device right away.`,
        highlightCode: {
          label: `${params.targetPlatform} · ${params.targetMaskedMac}`,
          value: params.targetMemberCode,
        },
        ctaLabel: isFr ? "Ouvrir mon espace VIP" : "Open my VIP space",
        ctaUrl: `${getPanelUrl()}/vip`,
        lang: params.lang,
      })
    );
  }

  await Promise.allSettled(jobs);
}

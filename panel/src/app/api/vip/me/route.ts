import { NextResponse } from "next/server";
import { computeEffectiveLicense } from "@/lib/crypto";
import { fetchLatestAppVersions, resolveDeviceVersionStatus } from "@/lib/app-version";
import { extractDeviceContact } from "@/lib/device-contact";
import {
  canDeviceClaimFreeYear,
  canDeviceClaimNoPlaylistTrialExtension,
  hasDeviceClaimedFreeOffer,
  hasDeviceClaimedNoPlaylistTrialExtension,
} from "@/lib/free-offer";
import { createSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";
import type { DeviceRow } from "@/lib/types";
import {
  deriveDeviceMemberCode,
  getVipSession,
  hasVipBoutiqueAccess,
  setVipBoutiqueUnlockedCookie,
} from "@/lib/vip-auth";
import { buildBonusState, type BonusStatePayload } from "@/lib/vip-bonus";
import { findDeviceByMemberCode } from "@/lib/vip-device";
import { getExternalVoucherState, type ExternalVoucherState } from "@/lib/vip-external-voucher";
import { resolveVipPassMaps, type VipPassInfo } from "@/lib/vip-pass";
import { getVipPassesVisibilityState } from "@/lib/vip-visibility";
import { getVipCreditsAvailability, toPublicVipPassStock } from "@/lib/vip-credits";
import { isVipCatalogNetworkBlocked } from "@/lib/ip-guard";
import { getAvailableLicenseCredit } from "@/lib/payments/license-credit";
import { getRequestCountry, isVipRegionBlocked } from "@/lib/vip-region";
import { getClientIp } from "@/lib/rate-limit";
import { formatCountdown, resolveEffectiveSupportStatus } from "@/lib/support-hours";
import { getSupportPresenceConfig } from "@/lib/support-presence";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const session = await getVipSession();
  if (!session) {
    return NextResponse.json({ error: "Accès membre requis." }, { status: 401 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      code: session.code,
      device: null,
      visitor_country: getRequestCountry(request),
      unread_messages: 0,
      tickets_count: 0,
    });
  }

  const admin = createSupabaseAdmin();

  let rawDevice: Record<string, unknown> | null = null;
  const baseSelect =
    "id, app_id, mac_address, device_key_enc, device_key_iv, device_key_tag, platform, app_version, country_code, status, trial_starts_at, trial_ends_at, license_activated_at, license_expires_at, local_sources_count, local_xtream_count, local_m3u_count, last_playback_at, last_seen_at, note";
  const fullSelect = `${baseSelect}, contact_email, contact_name, contact_phone, contact_updated_at`;
  if (session.deviceId) {
    let { data, error } = await admin.from("devices").select(fullSelect).eq("id", session.deviceId).maybeSingle();
    if (error && /contact_/i.test(error.message || "")) {
      const retry = await admin.from("devices").select(baseSelect).eq("id", session.deviceId).maybeSingle();
      data = retry.data as typeof data;
    }
    if (data) rawDevice = data as Record<string, unknown>;
  } else if (session.macAddress) {
    let { data, error } = await admin.from("devices").select(fullSelect).eq("mac_address", session.macAddress).maybeSingle();
    if (error && /contact_/i.test(error.message || "")) {
      const retry = await admin.from("devices").select(baseSelect).eq("mac_address", session.macAddress).maybeSingle();
      data = retry.data as typeof data;
    }
    if (data) rawDevice = data as Record<string, unknown>;
  } else if (/^APZ-[A-Z2-9]{6}$/i.test(session.code)) {
    const found = await findDeviceByMemberCode<Record<string, unknown>>(
      admin,
      session.code,
      fullSelect,
      baseSelect
    );
    if (found) rawDevice = found;
  }

  let deviceInfo: Record<string, unknown> | null = null;
  let customerEmail: string | null = null;
  let packVouchers: Array<{
    code: string;
    plan: string;
    redeemed_at: string | null;
    created_at: string;
  }> = [];
  let vipOrders: Array<{
    id: string;
    pack_label: string;
    order_code: string | null;
    status: "validating" | "validated";
    gift_voucher_code: string | null;
    created_at: string;
  }> = [];
  let unreadMessages = 0;
  let ticketsCount = 0;
  let bonusState: BonusStatePayload | null = null;
  let externalVoucherState: ExternalVoucherState | null = null;
  let activeVipPass: VipPassInfo | null = null;
  let mfaEnabled = false;
  let hasPaidPurchase = false;

  const { data: byCodeTickets } = await admin
    .from("support_tickets")
    .select("id, unread_by_user")
    .ilike("subject", `[Membre ${session.code}]%`);
  const ticketMap = new Map<string, boolean>();
  for (const t of byCodeTickets || []) {
    ticketMap.set(t.id, Boolean(t.unread_by_user));
  }

  if (rawDevice) {
    const d = rawDevice as unknown as DeviceRow;
    const eff = computeEffectiveLicense(d, new Date());

    const [plRes, payRes, tktRes, bonusRes, mfaRes, extVoucherRes, passAuditsRes, latestVersions] = await Promise.all([
      admin
        .from("device_playlists")
        .select("id, created_at", { count: "exact" })
        .eq("device_id", d.id)
        .order("created_at", { ascending: false }),
      admin
        .from("payments")
        .select("id, provider, status, device_id, customer_email, metadata, created_at, completed_at")
        .eq("device_id", d.id)
        .in("status", ["pending", "completed"])
        .order("created_at", { ascending: false })
        .limit(15),
      admin
        .from("support_tickets")
        .select("id, unread_by_user")
        .ilike("mac_address", d.mac_address),
      buildBonusState(admin, session, { id: d.id, mac_address: d.mac_address }),
      admin.from("vip_device_mfa").select("enabled").eq("device_id", d.id).maybeSingle(),
      getExternalVoucherState(admin, { id: d.id, mac_address: d.mac_address }).catch(() => null),
      admin
        .from("audit_logs")
        .select("action, target_id, metadata, created_at")
        .eq("target_id", d.id)
        .in("action", ["vip.stripe_paid", "boutique.order_paid", "admin.device.set_vip_pass"])
        .order("created_at", { ascending: false })
        .limit(50),
      fetchLatestAppVersions(),
    ]);
    bonusState = bonusRes;
    externalVoucherState = extVoucherRes;
    mfaEnabled = Boolean(mfaRes.data?.enabled);

    const allPaysForPass = (payRes.data || []) as Array<{
      device_id: string | null;
      status: string | null;
      provider: string | null;
      metadata: Record<string, unknown> | null;
      completed_at: string | null;
      created_at: string | null;
    }>;
    const passMaps = resolveVipPassMaps({
      audits: passAuditsRes.data || [],
      payments: allPaysForPass,
    });
    const macNorm = (d.mac_address || "").trim().toUpperCase();
    const latestPlaylistAtMs = (plRes.data || []).reduce((max, row) => {
      const ms = Date.parse(String((row as { created_at?: string | null }).created_at || ""));
      return Number.isFinite(ms) && ms > max ? ms : max;
    }, 0);
    const latestManualVipPassAtMs = (passAuditsRes.data || []).reduce((max, a) => {
      if (a.action !== "admin.device.set_vip_pass") return max;
      const ms = Date.parse(String(a.created_at || ""));
      return Number.isFinite(ms) && ms > max ? ms : max;
    }, 0);
    const rawActiveVipPass =
      passMaps.byDeviceId.get(d.id) || (macNorm ? passMaps.byMac.get(macNorm) : undefined) || null;
    const isOrderActivatedByAdmin = (orderCreatedAt: string) => {
      const orderMs = Date.parse(orderCreatedAt);
      if (!Number.isFinite(orderMs)) return latestManualVipPassAtMs > 0;
      return latestManualVipPassAtMs >= orderMs || latestPlaylistAtMs >= orderMs;
    };
    const isLatestPassActivatedByAdmin = rawActiveVipPass
      ? isOrderActivatedByAdmin(rawActiveVipPass.activated_at)
      : false;
    // Never show a VIP Pass as "active" on the member profile until an admin
    // manually sets it OR adds a portal playlist AFTER the order was placed.
    activeVipPass = isLatestPassActivatedByAdmin ? rawActiveVipPass : null;

    const allPays = (payRes.data || []) as Array<{
      id: string;
      status: string;
      customer_email: string | null;
      metadata: Record<string, unknown> | null;
      created_at: string;
    }>;
    const completedPays = allPays.filter((p) => p.status === "completed");
    if (completedPays.length > 0) {
      hasPaidPurchase = true;
    }
    const savedContact = extractDeviceContact(rawDevice);
    customerEmail =
      savedContact.email ||
      completedPays.find((p) => p.customer_email)?.customer_email ||
      allPays.find((p) => p.customer_email)?.customer_email ||
      null;

    const giftByPaymentId = new Map<string, string>();
    const voucherByCode = new Map<
      string,
      {
        code: string;
        plan: string;
        redeemed_at: string | null;
        created_at: string;
      }
    >();

    const resolvedMemberCode =
      (typeof rawDevice?.member_code === "string" && rawDevice.member_code.trim().toUpperCase()) ||
      (d.mac_address ? deriveDeviceMemberCode(d.mac_address) : "");
    const noteTags = completedPays.flatMap((p) => [`pack:${p.id}`, `gift_1y:${p.id}`]);
    const [noteVouchersRes, deviceVouchersRes, memberNoteVouchersRes] = await Promise.all([
      noteTags.length > 0
        ? admin
            .from("vouchers")
            .select("code, plan, note, redeemed_at, created_at")
            .in("note", noteTags)
            .order("created_at", { ascending: false })
        : Promise.resolve({ data: [] as Array<{ code: string; plan: string; note: string | null; redeemed_at: string | null; created_at: string }> }),
      admin
        .from("vouchers")
        .select("code, plan, note, redeemed_at, created_at")
        .eq("redeemed_by_device_id", d.id)
        .order("created_at", { ascending: false })
        .limit(25),
      /^APZ-[A-Z2-9]{6}$/.test(resolvedMemberCode)
        ? admin
            .from("vouchers")
            .select("code, plan, note, redeemed_at, created_at")
            .ilike("note", `%${resolvedMemberCode}%`)
            .order("created_at", { ascending: false })
            .limit(25)
        : Promise.resolve({ data: [] as Array<{ code: string; plan: string; note: string | null; redeemed_at: string | null; created_at: string }> }),
    ]);

    for (const r of (noteVouchersRes.data || []) as Array<{
      code: string;
      plan: string;
      note: string | null;
      redeemed_at: string | null;
      created_at: string;
    }>) {
      if (r.note && r.note.startsWith("gift_1y:")) {
        giftByPaymentId.set(r.note.slice("gift_1y:".length), r.code);
      }
      voucherByCode.set(r.code, {
        code: r.code,
        plan: r.plan,
        redeemed_at: r.redeemed_at,
        created_at: r.created_at,
      });
    }

    for (const r of [
      ...((deviceVouchersRes.data || []) as Array<{
        code: string;
        plan: string;
        redeemed_at: string | null;
        created_at: string;
      }>),
      ...((memberNoteVouchersRes.data || []) as Array<{
        code: string;
        plan: string;
        redeemed_at: string | null;
        created_at: string;
      }>),
    ]) {
      if (!voucherByCode.has(r.code)) {
        voucherByCode.set(r.code, {
          code: r.code,
          plan: r.plan,
          redeemed_at: r.redeemed_at,
          created_at: r.created_at,
        });
      }
    }

    // Cross-device automation: if this device is not yet permanently activated,
    // surface unredeemed vouchers belonging to the same client's sibling devices
    // (matched via verified contact_email OR exact same browser IP+User-Agent within 24h).
    if (eff.status === "trial" || eff.status === "expired") {
      try {
        const siblingIds = new Set<string>();
        const siblingMemberCodes = new Set<string>();

        if (savedContact.email) {
          const { data: emailSiblings } = await admin
            .from("devices")
            .select("id, mac_address, member_code")
            .ilike("contact_email", savedContact.email)
            .neq("id", d.id)
            .limit(10);
          for (const sib of emailSiblings || []) {
            if (sib.id) siblingIds.add(String(sib.id));
            const code =
              (typeof sib.member_code === "string" && sib.member_code.trim().toUpperCase()) ||
              (sib.mac_address ? deriveDeviceMemberCode(String(sib.mac_address)) : "");
            if (/^APZ-[A-Z2-9]{6}$/.test(code)) siblingMemberCodes.add(code);
          }
        }

        const reqIp = getClientIp(request);
        const reqUa = (request.headers.get("user-agent") || "").trim();
        if (reqIp && reqIp !== "unknown" && reqUa.length >= 20) {
          const sinceIso = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
          const { data: recentLogins } = await admin
            .from("audit_logs")
            .select("target_id, metadata")
            .eq("action", "vip.member_login")
            .eq("ip_address", reqIp)
            .gte("created_at", sinceIso)
            .limit(20);
          for (const log of recentLogins || []) {
            const meta = (log.metadata || {}) as Record<string, unknown>;
            if (typeof meta.user_agent !== "string" || meta.user_agent.trim() !== reqUa) continue;
            const tid = typeof log.target_id === "string" ? log.target_id : "";
            if (tid && tid !== d.id) siblingIds.add(tid);
            const code = typeof meta.code === "string" ? meta.code.trim().toUpperCase() : "";
            if (/^APZ-[A-Z2-9]{6}$/.test(code) && code !== resolvedMemberCode) {
              siblingMemberCodes.add(code);
            }
          }
        }

        const sibVoucherQueries: Array<
          PromiseLike<{
            data: Array<{ code: string; plan: string; redeemed_at: string | null; created_at: string }> | null;
          }>
        > = [];
        for (const sibCode of Array.from(siblingMemberCodes).slice(0, 5)) {
          sibVoucherQueries.push(
            admin
              .from("vouchers")
              .select("code, plan, redeemed_at, created_at")
              .is("redeemed_at", null)
              .ilike("note", `%${sibCode}%`)
              .order("created_at", { ascending: false })
              .limit(10)
          );
        }
        if (siblingIds.size > 0) {
          const { data: sibPays } = await admin
            .from("payments")
            .select("id")
            .in("device_id", Array.from(siblingIds).slice(0, 5))
            .eq("status", "completed")
            .order("created_at", { ascending: false })
            .limit(15);
          const sibNoteTags = (sibPays || []).flatMap((p) => [`pack:${p.id}`, `gift_1y:${p.id}`]);
          if (sibNoteTags.length > 0) {
            sibVoucherQueries.push(
              admin
                .from("vouchers")
                .select("code, plan, redeemed_at, created_at")
                .is("redeemed_at", null)
                .in("note", sibNoteTags)
                .order("created_at", { ascending: false })
                .limit(10)
            );
          }
        }

        if (sibVoucherQueries.length > 0) {
          const sibResults = await Promise.all(sibVoucherQueries);
          for (const res of sibResults) {
            for (const r of res.data || []) {
              if (!r.redeemed_at && !voucherByCode.has(r.code)) {
                voucherByCode.set(r.code, {
                  code: r.code,
                  plan: r.plan,
                  redeemed_at: null,
                  created_at: r.created_at,
                });
              }
            }
          }
        }
      } catch {
        // Non-blocking best-effort helper for multi-device clients
      }
    }

    packVouchers = Array.from(voucherByCode.values()).sort(
      (a, b) => Date.parse(b.created_at || "") - Date.parse(a.created_at || "")
    );

    const pendingOrderRows = allPays
      .filter((p) => {
        const meta = (p.metadata || {}) as Record<string, unknown>;
        if (!meta.order_voucher) return false;
        if (p.status === "completed") return true;
        return (
          meta.stripe_auth_status === "requires_capture" ||
          Boolean(meta.paypal_me_declared)
        );
      })
      .slice(0, 3);

    let supportEtaStatus: ReturnType<typeof resolveEffectiveSupportStatus> | null = null;
    if (
      pendingOrderRows.some(
        (p) => p.status !== "completed" || !isOrderActivatedByAdmin(p.created_at)
      )
    ) {
      try {
        const presenceCfg = await getSupportPresenceConfig(admin);
        supportEtaStatus = resolveEffectiveSupportStatus(presenceCfg, new Date());
      } catch {
        supportEtaStatus = null;
      }
    }

    const nowMs = Date.now();
    vipOrders = pendingOrderRows.map((p) => {
      const meta = (p.metadata || {}) as Record<string, unknown>;
      const label =
        typeof meta.pack_label === "string" && meta.pack_label.trim()
          ? meta.pack_label.trim()
          : "Pass VIP";
      const orderCode =
        typeof meta.order_ticket_code === "string" && meta.order_ticket_code.trim()
          ? meta.order_ticket_code.trim()
          : null;
      const isValidated =
        p.status === "completed" && isOrderActivatedByAdmin(p.created_at);
      let estimatedActivationAt: string | null = null;
      let etaCountdown: string | null = null;
      let progressPct: number | null = null;
      let supportIsOnline: boolean | null = null;

      if (!isValidated) {
        const startMs = Date.parse(p.created_at) || nowMs;
        supportIsOnline = supportEtaStatus ? supportEtaStatus.isOpen : true;
        let etaMs: number;
        if (supportEtaStatus && !supportEtaStatus.isOpen) {
          const retMs = supportEtaStatus.returnAt ? Date.parse(supportEtaStatus.returnAt) : NaN;
          const nextMs = supportEtaStatus.nextChangeDate?.getTime() ?? NaN;
          etaMs = Number.isFinite(retMs) && retMs > nowMs
            ? retMs
            : Number.isFinite(nextMs) && nextMs > nowMs
              ? nextMs
              : nowMs + 2 * 3_600_000;
        } else {
          etaMs = startMs + 30 * 60_000;
          if (etaMs <= nowMs) etaMs = nowMs + 10 * 60_000;
        }
        estimatedActivationAt = new Date(etaMs).toISOString();
        const minsLeft = Math.max(1, Math.round((etaMs - nowMs) / 60_000));
        etaCountdown = formatCountdown(minsLeft);
        const totalSpan = Math.max(60_000, etaMs - startMs);
        const elapsed = Math.max(0, nowMs - startMs);
        progressPct = Math.min(92, Math.max(14, Math.round((elapsed / totalSpan) * 100)));
      }

      return {
        id: p.id,
        pack_label: label,
        order_code: orderCode,
        status: isValidated ? ("validated" as const) : ("validating" as const),
        gift_voucher_code: giftByPaymentId.get(p.id) || null,
        created_at: p.created_at,
        estimated_activation_at: estimatedActivationAt,
        eta_countdown: etaCountdown,
        progress_pct: progressPct,
        support_is_online: supportIsOnline,
      };
    });
    for (const t of tktRes.data || []) {
      ticketMap.set(t.id, Boolean(t.unread_by_user));
    }

    const portalUrl = "/portal";
    const versionStatus = resolveDeviceVersionStatus(d.platform, d.app_version, latestVersions);

    deviceInfo = {
      id: d.id,
      mac_address: d.mac_address,
      platform: d.platform,
      app_version: d.app_version,
      latest_version: versionStatus.latest_version,
      update_available: versionStatus.update_available,
      country_code: (typeof d.country_code === "string" && d.country_code.trim()) || null,
      effective_status: eff.status,
      days_remaining: eff.daysRemaining,
      trial_ends_at: d.trial_ends_at,
      license_expires_at: d.license_expires_at,
      free_year_claimable: canDeviceClaimFreeYear({
        platform: d.platform,
        status: d.status,
        effective_status: eff.status,
        license_activated_at: d.license_activated_at,
        note: d.note,
      }),
      free_offer_claimed: hasDeviceClaimedFreeOffer({ note: d.note }),
      no_playlist_extension_claimable: canDeviceClaimNoPlaylistTrialExtension({
        platform: d.platform,
        status: d.status,
        effective_status: eff.status,
        note: d.note,
        playlists_count: plRes.count || 0,
        local_sources_count: Number(d.local_sources_count || 0),
        last_playback_at: (rawDevice.last_playback_at as string | null | undefined) ?? null,
      }),
      no_playlist_extension_claimed: hasDeviceClaimedNoPlaylistTrialExtension({ note: d.note }),
      playlists_count: plRes.count || 0,
      local_sources_count: Number(d.local_sources_count || 0),
      portal_url: portalUrl,
    };
  }

  ticketsCount = ticketMap.size;
  for (const unread of ticketMap.values()) {
    if (unread) unreadMessages++;
  }

  const savedContact = extractDeviceContact(rawDevice);
  const contact = {
    email: savedContact.email || customerEmail || null,
    name: savedContact.name || null,
    phone: savedContact.phone || null,
  };

  const [vipVisibility, vipCreditsAvailability] = await Promise.all([
    getVipPassesVisibilityState(admin),
    getVipCreditsAvailability(admin),
  ]);
  const vipPassStock = toPublicVipPassStock(vipCreditsAvailability);
  const deviceCountry =
    deviceInfo && typeof deviceInfo.country_code === "string" ? deviceInfo.country_code : null;
  const vipGeoBlocked = isVipRegionBlocked({
    request,
    deviceCountry,
    sessionCode: session.code,
    macAddress:
      (deviceInfo && typeof deviceInfo.mac_address === "string" ? deviceInfo.mac_address : null) ||
      session.macAddress,
    blockedCountries: vipVisibility.blocked_countries,
  });
  const catalogNetworkBlock = vipGeoBlocked
    ? { blocked: false, reason: null }
    : await isVipCatalogNetworkBlocked({
        request,
        sessionCode: session.code,
        source: "vip_me",
      });
  const vipRegionBlocked = vipGeoBlocked || catalogNetworkBlock.blocked;

  const vipPassesVisible = vipVisibility.visible;
  const cookieUnlocked = await hasVipBoutiqueAccess(session);
  const hasBonusClaim = Boolean(bonusState?.claim);
  const hasExternalVoucher = Boolean(externalVoucherState?.claimed);
  const hasVipOrder = vipOrders.length > 0;
  const hasVipPass = Boolean(activeVipPass);
  hasPaidPurchase =
    hasPaidPurchase ||
    vipOrders.some((o) => o.status === "validated") ||
    Boolean(activeVipPass && activeVipPass.source !== "manual");
  const hasProfileName = Boolean(contact.name && contact.name.trim().length >= 2);
  // VIP Passes are shown directly without the extra Club Privé / Turnstile gate (region block + global admin toggle enforced).
  const boutiqueUnlocked = !vipRegionBlocked && vipPassesVisible;
  void hasBonusClaim;
  void hasExternalVoucher;
  void hasVipPass;
  void hasVipOrder;
  void hasProfileName;

  if (boutiqueUnlocked && !cookieUnlocked && session.code !== "MASTER") {
    const mac =
      (deviceInfo && typeof deviceInfo.mac_address === "string" ? deviceInfo.mac_address : "") ||
      session.macAddress ||
      "";
    await setVipBoutiqueUnlockedCookie(session.code, mac).catch(() => {});
  }

  let vipAvatar: string | null = null;
  if (rawDevice) {
    try {
      const { data: avatarLog } = await admin
        .from("audit_logs")
        .select("metadata")
        .eq("target_id", String(rawDevice.id))
        .eq("action", "vip.boutique_unlocked")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      const meta = (avatarLog?.metadata || {}) as Record<string, unknown>;
      if (typeof meta.avatar === "string" && meta.avatar.trim()) {
        vipAvatar = meta.avatar.trim();
      }
    } catch {
      vipAvatar = null;
    }
  }

  const visitorCountry = getRequestCountry(request) || deviceCountry;
  const resolvedDeviceId =
    deviceInfo && typeof deviceInfo.id === "string" ? deviceInfo.id : null;
  const licenseCredit = await getAvailableLicenseCredit(admin, resolvedDeviceId);

  return NextResponse.json({
    code: session.code,
    customer_email: customerEmail,
    contact,
    vip_avatar: vipAvatar,
    device: deviceInfo,
    visitor_country: visitorCountry,
    pack_vouchers: packVouchers,
    vip_orders: vipOrders,
    vip_pass: activeVipPass,
    unread_messages: unreadMessages,
    tickets_count: ticketsCount,
    bonus: bonusState,
    external_voucher: externalVoucherState,
    boutique_unlocked: boutiqueUnlocked,
    vip_passes_visible: vipPassesVisible,
    vip_pass_stock: vipPassStock,
    vip_region_blocked: vipRegionBlocked,
    mfa_enabled: mfaEnabled,
    has_paid_purchase: hasPaidPurchase,
    license_credit: {
      eligible: licenseCredit.eligible,
      amount_cents: licenseCredit.amountCents,
      currency: licenseCredit.currency,
      kind: licenseCredit.licenseKind,
    },
  });
}

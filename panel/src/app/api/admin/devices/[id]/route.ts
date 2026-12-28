import { getExcludedVipTestIps, isExcludedVipTestIp } from "@/lib/vip-analytics-filters";
import { NextResponse } from "next/server";
import { requirePanelUser } from "@/lib/auth";
import { computeEffectiveLicense } from "@/lib/crypto";
import { extractDeviceContact, stripContactFromNote } from "@/lib/device-contact";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import type { DeviceRow } from "@/lib/types";
import { deriveDeviceMemberCode } from "@/lib/vip-auth";
import { resolveVipPassMaps } from "@/lib/vip-pass";

export async function GET(
  _request: Request,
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

  const admin = createSupabaseAdmin();

  const baseSelect =
    "id, app_id, mac_address, platform, app_version, country_code, city, last_ip, device_model, handshake_count, local_sources_count, local_xtream_count, local_m3u_count, status, trial_starts_at, trial_ends_at, license_activated_at, license_expires_at, managed_by_reseller_id, note, transfer_count, playlists_version, last_seen_at, created_at";
  const activitySelect =
    "last_heartbeat_at, live_state, active_source_type, active_playlist_id, active_playlist_name, live_session_started_at, last_browsing_at, last_live_at, last_vod_at, last_series_at, last_playback_at, last_playback_source_type";
  let activityColumnsReady = true;
  let { data: rawDevice, error: devErr } = await admin
    .from("devices")
    .select(`${baseSelect}, contact_email, contact_name, contact_phone, contact_updated_at, ${activitySelect}`)
    .eq("id", id)
    .maybeSingle();
  if (
    devErr &&
    /contact_|last_heartbeat_at|live_state|active_source_type|active_playlist|live_session_started_at|last_browsing_at|last_live_at|last_vod_at|last_series_at|last_playback/i.test(
      devErr.message || ""
    )
  ) {
    activityColumnsReady = false;
    const retryWithContact = await admin
      .from("devices")
      .select(
        `${baseSelect}, contact_email, contact_name, contact_phone, contact_updated_at, last_heartbeat_at, live_state, active_source_type, live_session_started_at`
      )
      .eq("id", id)
      .maybeSingle();
    if (!retryWithContact.error) {
      rawDevice = retryWithContact.data as typeof rawDevice;
      devErr = null;
    } else {
      const retryContactOnly = await admin
        .from("devices")
        .select(`${baseSelect}, contact_email, contact_name, contact_phone, contact_updated_at`)
        .eq("id", id)
        .maybeSingle();
      if (!retryContactOnly.error) {
        rawDevice = retryContactOnly.data as typeof rawDevice;
        devErr = null;
      } else {
        const retryBase = await admin.from("devices").select(baseSelect).eq("id", id).maybeSingle();
        rawDevice = retryBase.data as typeof rawDevice;
        devErr = retryBase.error;
      }
    }
  }

  if (devErr) {
    return NextResponse.json(
      { error: "Impossible de charger l'appareil." },
      { status: 500 }
    );
  }
  if (!rawDevice) {
    return NextResponse.json({ error: "Appareil introuvable." }, { status: 404 });
  }

  const d = rawDevice as unknown as DeviceRow;
  const eff = computeEffectiveLicense(d, new Date());

  const [playlistsRes, paymentsByDeviceRes, ticketsByMacRes, activityHistoryRes] =
    await Promise.all([
    admin
      .from("device_playlists")
      .select("id, name, type, host_preview, is_locked_by_reseller, sort_order, created_at")
      .eq("device_id", d.id)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false }),
    admin
      .from("payments")
      .select(
        "id, provider, kind, amount_cents, currency, status, credits_amount, device_id, customer_email, metadata, created_at, completed_at"
      )
      .eq("device_id", d.id)
      .order("created_at", { ascending: false })
      .limit(30),
    d.mac_address
      ? admin
          .from("support_tickets")
          .select("id, ticket_code, email, mac_address, category, subject, status, unread_by_admin, created_at, updated_at")
          .ilike("mac_address", d.mac_address)
          .order("updated_at", { ascending: false })
          .limit(10)
      : Promise.resolve({ data: [] }),
    admin
      .from("device_activity_history")
      .select("id, live_state, source_type, playlist_name, started_at, ended_at")
      .eq("device_id", d.id)
      .order("started_at", { ascending: false })
      .limit(25),
  ]);

  const playlists = (playlistsRes.data || []).map((pl) =>
    pl.is_locked_by_reseller
      ? pl
      : {
          ...pl,
          host_preview: "Privée (client)",
        }
  );
  const activityHistoryReady = !activityHistoryRes.error;
  const activityHistory = activityHistoryReady ? activityHistoryRes.data || [] : [];
  const payments = paymentsByDeviceRes.data || [];
  const memberContact = extractDeviceContact(rawDevice as unknown as Record<string, unknown>);
  const customerEmail =
    memberContact.email ||
    payments.find((p) => p.status === "completed" && p.customer_email)?.customer_email ||
    payments.find((p) => p.customer_email)?.customer_email ||
    null;

  const targetIds = Array.from(
    new Set([d.id, ...payments.map((p) => p.id)])
  );

  const [
    ticketsByEmailRes,
    vipByEmailRes,
    vipByMacRes,
    auditsRes,
    vipPassAuditsRes,
    vipMemberLoginsRes,
  ] = await Promise.all([
    customerEmail
      ? admin
          .from("support_tickets")
          .select("id, ticket_code, email, mac_address, category, subject, status, unread_by_admin, created_at, updated_at")
          .ilike("email", customerEmail)
          .order("updated_at", { ascending: false })
          .limit(10)
      : Promise.resolve({ data: [] }),
    customerEmail
      ? admin
          .from("vip_access_codes")
          .select("id, code, label, uses_count, max_uses, expires_at, revoked, last_used_at, created_at")
          .ilike("label", `%${customerEmail}%`)
          .order("created_at", { ascending: false })
          .limit(5)
      : Promise.resolve({ data: [] }),
    d.mac_address
      ? admin
          .from("vip_access_codes")
          .select("id, code, label, uses_count, max_uses, expires_at, revoked, last_used_at, created_at")
          .ilike("label", `%${d.mac_address}%`)
          .order("created_at", { ascending: false })
          .limit(5)
      : Promise.resolve({ data: [] }),
    targetIds.length > 0
      ? admin
          .from("audit_logs")
          .select("id, action, target_type, target_id, metadata, created_at")
          .in("target_id", targetIds)
          .order("created_at", { ascending: false })
          .limit(30)
      : Promise.resolve({ data: [] }),
    admin
      .from("audit_logs")
      .select("action, target_id, metadata, created_at")
      .in("action", ["admin.device.set_vip_pass", "boutique.order_paid", "vip.stripe_paid"])
      .in(
        "target_id",
        Array.from(
          new Set(
            [d.id, d.mac_address, d.mac_address?.toUpperCase()].filter((x): x is string => Boolean(x))
          )
        )
      )
      .order("created_at", { ascending: false })
      .limit(20),
    admin
      .from("audit_logs")
      .select("id, target_id, metadata, ip_address, created_at")
      .eq("action", "vip.member_login")
      .eq("target_id", d.id)
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  // Deduplicate tickets & VIP codes
  interface TicketRow {
    id: string;
    ticket_code: string;
    email: string;
    mac_address: string | null;
    category: string;
    subject: string;
    status: string;
    unread_by_admin: boolean;
    created_at: string;
    updated_at: string;
  }
  interface VipCodeRow {
    id: string;
    code: string;
    label: string;
    uses_count: number;
    max_uses: number | null;
    expires_at: string | null;
    revoked: boolean;
    last_used_at: string | null;
    created_at: string;
  }

  const ticketMap = new Map<string, TicketRow>();
  for (const t of [
    ...((ticketsByMacRes.data || []) as TicketRow[]),
    ...((ticketsByEmailRes.data || []) as TicketRow[]),
  ]) {
    if (t && !ticketMap.has(t.id)) ticketMap.set(t.id, t);
  }
  const tickets = Array.from(ticketMap.values()).sort((a, b) =>
    (b.updated_at || "").localeCompare(a.updated_at || "")
  );

  const vipMap = new Map<string, VipCodeRow>();
  for (const v of [
    ...((vipByEmailRes.data || []) as VipCodeRow[]),
    ...((vipByMacRes.data || []) as VipCodeRow[]),
  ]) {
    if (v && !vipMap.has(v.id)) vipMap.set(v.id, v);
  }
  const vipCodes = Array.from(vipMap.values()).sort((a, b) =>
    (b.created_at || "").localeCompare(a.created_at || "")
  );

  const auditEvents = auditsRes.data || [];
  const welcomeSentAt =
    auditEvents.find((a) => a.action === "admin.payment.welcome_email")?.created_at || null;
  const vipInviteSentAt =
    auditEvents.find((a) => a.action === "admin.payment.vip_invite")?.created_at || null;
  const customEmailSentAt =
    auditEvents.find((a) => a.action === "admin.payment.custom_email")?.created_at || null;
  const vipPassOfferSentAt =
    auditEvents.find((a) => {
      if (a.action !== "admin.payment.custom_email") return false;
      const meta = (a.metadata || {}) as Record<string, unknown>;
      return meta.template === "vip_pass_24h";
    })?.created_at || null;
  const excludedVipTestIps = getExcludedVipTestIps();
  const realVipLogins = (vipMemberLoginsRes.data || []).filter(
    (a) => !isExcludedVipTestIp(a.ip_address, excludedVipTestIps)
  );
  const vipLoginsFallback = auditEvents.filter(
    (a) =>
      a.action === "vip.member_login" &&
      !isExcludedVipTestIp((a as { ip_address?: string | null }).ip_address, excludedVipTestIps)
  );
  const vipLoginCount = realVipLogins.length > 0 ? realVipLogins.length : vipLoginsFallback.length;
  const vipLastLoginAt = realVipLogins[0]?.created_at || vipLoginsFallback[0]?.created_at || null;

  // Bonus Pass VIP (if claimed on this device)
  let vipBonus: Record<string, unknown> | null = null;
  try {
    const { data: bonusRow } = await admin
      .from("vip_bonus_claims")
      .select(
        "id, mac_address, member_code, contact_name, contact_email, contact_phone, lang, status, duration_hours, claimed_at, activated_at, ends_at"
      )
      .eq("mac_address", d.mac_address)
      .neq("status", "cancelled")
      .order("claimed_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (bonusRow) {
      if (bonusRow.status === "active" && bonusRow.ends_at && Date.parse(bonusRow.ends_at) < Date.now()) {
        bonusRow.status = "expired";
      }
      vipBonus = bonusRow;
    }
  } catch {
    // Table may not exist yet — ignore
  }

  // VIP 2FA status
  let vipMfaEnabled = false;
  try {
    const { data: mfaRow } = await admin
      .from("vip_device_mfa")
      .select("enabled")
      .eq("device_id", d.id)
      .maybeSingle();
    vipMfaEnabled = Boolean(mfaRow?.enabled);
  } catch {
    // ignore if table missing
  }

  const vipPassMaps = resolveVipPassMaps({
    audits: vipPassAuditsRes.data || [],
    payments,
  });
  const vipPass =
    vipPassMaps.byDeviceId.get(d.id) ||
    (d.mac_address ? vipPassMaps.byMac.get(d.mac_address.toUpperCase()) : undefined) ||
    (vipBonus &&
    vipBonus.status === "active" &&
    typeof vipBonus.ends_at === "string" &&
    Date.parse(vipBonus.ends_at) > Date.now()
      ? {
          plan: "24h" as const,
          label: `Pass VIP ${Number(vipBonus.duration_hours || 24)} h`,
          activated_at: typeof vipBonus.activated_at === "string" ? vipBonus.activated_at : "",
          expires_at: vipBonus.ends_at,
          source: "manual" as const,
        }
      : null);

  // Resolve related devices belonging to the same client for clear admin visibility
  interface RelatedDeviceItem {
    id: string;
    mac_address: string;
    member_code: string | null;
    platform: string;
    app_version: string;
    effective_status: string;
    playlists_count: number;
    local_sources_count: number;
    contact_email: string | null;
    last_seen_at: string;
    match_reasons: string[];
  }
  let relatedDevices: RelatedDeviceItem[] = [];
  try {
    const reasonMap = new Map<string, Set<string>>();
    const addReason = (devId: string, reason: string) => {
      if (!devId || devId === d.id) return;
      const set = reasonMap.get(devId) || new Set<string>();
      set.add(reason);
      reasonMap.set(devId, set);
    };

    const currentLastIp = typeof d.last_ip === "string" && d.last_ip.trim() ? d.last_ip.trim() : null;
    const loginIpsAndUas = new Map<string, Set<string>>();
    for (const login of vipMemberLoginsRes.data || []) {
      const ip = typeof login.ip_address === "string" ? login.ip_address.trim() : "";
      const meta = (login.metadata || {}) as Record<string, unknown>;
      if (meta.admin_preview) continue;
      const ua = typeof meta.user_agent === "string" ? meta.user_agent.trim() : "";
      if (ip && ua.length >= 20) {
        const uas = loginIpsAndUas.get(ip) || new Set<string>();
        uas.add(ua);
        loginIpsAndUas.set(ip, uas);
      }
    }

    const [accountLinkRes, emailSibsRes, ipSibsRes] = await Promise.all([
      admin
        .from("account_devices")
        .select("account_id")
        .eq("device_id", d.id)
        .maybeSingle(),
      customerEmail
        ? admin
            .from("devices")
            .select("id")
            .ilike("contact_email", customerEmail)
            .neq("id", d.id)
            .limit(15)
        : Promise.resolve({ data: [] as Array<{ id: string }> }),
      currentLastIp
        ? admin
            .from("devices")
            .select("id")
            .eq("last_ip", currentLastIp)
            .neq("id", d.id)
            .limit(15)
        : Promise.resolve({ data: [] as Array<{ id: string }> }),
    ]);

    if (accountLinkRes.data?.account_id) {
      const { data: linkedPeers } = await admin
        .from("account_devices")
        .select("device_id")
        .eq("account_id", accountLinkRes.data.account_id)
        .neq("device_id", d.id);
      for (const p of linkedPeers || []) {
        addReason(String(p.device_id || ""), "Compte lié");
      }
    }

    for (const s of emailSibsRes.data || []) {
      addReason(String(s.id || ""), "Même e-mail");
    }

    for (const s of ipSibsRes.data || []) {
      addReason(String(s.id || ""), "Même IP");
    }

    const loginIps = Array.from(loginIpsAndUas.keys()).slice(0, 5);
    if (loginIps.length > 0) {
      const sinceIso = new Date(Date.now() - 30 * 24 * 60 * 60_000).toISOString();
      const { data: peerLogins } = await admin
        .from("audit_logs")
        .select("target_id, ip_address, metadata")
        .eq("action", "vip.member_login")
        .in("ip_address", loginIps)
        .gte("created_at", sinceIso)
        .neq("target_id", d.id)
        .limit(60);

      for (const pl of peerLogins || []) {
        const ip = typeof pl.ip_address === "string" ? pl.ip_address.trim() : "";
        const meta = (pl.metadata || {}) as Record<string, unknown>;
        if (meta.admin_preview) continue;
        const ua = typeof meta.user_agent === "string" ? meta.user_agent.trim() : "";
        if (ip && ua && loginIpsAndUas.get(ip)?.has(ua)) {
          addReason(String(pl.target_id || ""), "Même téléphone /vip");
        }
      }
    }

    const relatedIds = Array.from(reasonMap.keys()).slice(0, 12);
    if (relatedIds.length > 0) {
      const [relDevsRes, relPlsRes] = await Promise.all([
        admin
          .from("devices")
          .select(
            "id, mac_address, member_code, platform, app_version, status, trial_starts_at, trial_ends_at, license_activated_at, license_expires_at, local_sources_count, contact_email, last_seen_at"
          )
          .in("id", relatedIds),
        admin
          .from("device_playlists")
          .select("device_id")
          .in("device_id", relatedIds),
      ]);

      const plCounts = new Map<string, number>();
      for (const row of relPlsRes.data || []) {
        plCounts.set(row.device_id, (plCounts.get(row.device_id) || 0) + 1);
      }

      const now = new Date();
      relatedDevices = ((relDevsRes.data || []) as Array<Record<string, unknown>>)
        .map((row) => {
          const rd = row as unknown as DeviceRow;
          const rEff = computeEffectiveLicense(rd, now);
          const reasons = Array.from(reasonMap.get(rd.id) || []);
          return {
            id: rd.id,
            mac_address: rd.mac_address,
            member_code:
              (typeof row.member_code === "string" && row.member_code) ||
              (rd.mac_address ? deriveDeviceMemberCode(rd.mac_address) : null),
            platform: rd.platform,
            app_version: rd.app_version,
            effective_status: rEff.status,
            playlists_count: plCounts.get(rd.id) || 0,
            local_sources_count: Number(rd.local_sources_count || 0),
            contact_email: typeof row.contact_email === "string" ? row.contact_email : null,
            last_seen_at: rd.last_seen_at,
            match_reasons: reasons,
          };
        })
        .sort((a, b) => (b.last_seen_at || "").localeCompare(a.last_seen_at || ""));
    }
  } catch {
    relatedDevices = [];
  }

  return NextResponse.json({
    device: {
      ...d,
      note: stripContactFromNote(d.note),
      member_code: d.mac_address ? deriveDeviceMemberCode(d.mac_address) : null,
      vip_pass_plan: vipPass?.plan || null,
      vip_pass_label: vipPass?.label || null,
      vip_pass_expires_at: vipPass?.expires_at || null,
      vip_pass_source: vipPass?.source || null,
      playlists_count: playlists.length,
      local_sources_count: Number(d.local_sources_count || 0),
      local_xtream_count: Number(d.local_xtream_count || 0),
      local_m3u_count: Number(d.local_m3u_count || 0),
      effective_status: eff.status,
      days_remaining: eff.daysRemaining,
    },
    vip_pass: vipPass,
    customer_email: customerEmail,
    member_contact: {
      email: memberContact.email || customerEmail,
      name: memberContact.name,
      phone: memberContact.phone,
    },
    playlists,
    payments,
    tickets,
    vip_codes: vipCodes,
    vip_bonus: vipBonus,
    vip_mfa_enabled: vipMfaEnabled,
    related_devices: relatedDevices,
    comms: {
      welcome_sent_at: welcomeSentAt,
      vip_invite_sent_at: vipInviteSentAt,
      custom_email_sent_at: customEmailSentAt,
      vip_pass_offer_sent_at: vipPassOfferSentAt,
    },
    vip_activity: {
      login_count: vipLoginCount,
      last_login_at: vipLastLoginAt,
    },
    activity: (() => {
      const latestPlaylistAt =
        playlists.length > 0
          ? playlists
              .map((p) => p.created_at)
              .filter((x): x is string => typeof x === "string" && x.length > 0)
              .sort((a, b) => b.localeCompare(a))[0] || null
          : null;
      const latestPlaylistMs = latestPlaylistAt ? Date.parse(latestPlaylistAt) : 0;
      const lastLiveAt = d.last_live_at || (d.live_state === "playing_live" ? d.last_heartbeat_at || null : null);
      const lastVodAt = d.last_vod_at || (d.live_state === "playing_vod" ? d.last_heartbeat_at || null : null);
      const lastSeriesAt = d.last_series_at || (d.live_state === "playing_series" ? d.last_heartbeat_at || null : null);
      const lastBrowsingAt = d.last_browsing_at || (d.live_state === "browsing" ? d.last_heartbeat_at || null : null);
      const playbackCandidates = [lastLiveAt, lastVodAt, lastSeriesAt, d.last_playback_at || null]
        .filter((x): x is string => typeof x === "string" && x.length > 0)
        .sort((a, b) => b.localeCompare(a));
      const lastPlaybackAt = playbackCandidates[0] || null;
      const lastPlaybackMs = lastPlaybackAt ? Date.parse(lastPlaybackAt) : 0;
      const lastBrowsingMs = lastBrowsingAt ? Date.parse(lastBrowsingAt) : 0;
      return {
        live_state: d.live_state || null,
        last_heartbeat_at: d.last_heartbeat_at || null,
        active_source_type: d.active_source_type || null,
        active_playlist_name: d.active_playlist_name || null,
        last_browsing_at: lastBrowsingAt,
        last_live_at: lastLiveAt,
        last_vod_at: lastVodAt,
        last_series_at: lastSeriesAt,
        last_playback_at: lastPlaybackAt,
        last_playback_source_type: d.last_playback_source_type || null,
        latest_playlist_at: latestPlaylistAt,
        has_playback_after_playlist: Boolean(
          latestPlaylistMs > 0 && lastPlaybackMs >= latestPlaylistMs
        ),
        has_browsing_after_playlist: Boolean(
          latestPlaylistMs > 0 && lastBrowsingMs >= latestPlaylistMs
        ),
        history: activityHistory,
        migration_ready: activityColumnsReady && activityHistoryReady,
      };
    })(),
  });
}

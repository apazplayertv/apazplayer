import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePanelUser, writeAuditLog } from "@/lib/auth";
import { computeEffectiveLicense } from "@/lib/crypto";
import { getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import type { DeviceRow } from "@/lib/types";
import { generateVipAccessCode } from "@/lib/vip-auth";
import { sendVipInviteEmail } from "@/lib/welcome-email";
import type { MailLocale } from "@/lib/mail";

export const runtime = "nodejs";

const CreateCodeSchema = z.object({
  label: z.string().trim().max(120).optional().default(""),
  custom_code: z.string().trim().max(32).optional().default(""),
  expires_in_hours: z.number().int().min(1).max(8760).nullable().optional().default(168),
  max_uses: z.number().int().min(1).max(1000).nullable().optional().default(null),
  client_email: z.string().trim().max(160).optional().default(""),
  mac_address: z.string().trim().max(24).optional().default(""),
  lang: z.enum(["fr", "en", "es", "pt", "ar", "ja", "zh", "ru", "de", "it", "nl", "pl", "tr"]).optional().default("fr"),
  send_email: z.boolean().optional().default(false),
});

const PatchCodeSchema = z.object({
  id: z.string().uuid(),
  revoked: z.boolean(),
});

function isMissingTableError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return err.code === "42P01" || (err.message || "").includes("vip_access_codes");
}

function dayKeyUtc(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export async function GET() {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const admin = createSupabaseAdmin();
  const [codesRes, loginsRes, devicesCountRes] = await Promise.all([
    admin
      .from("vip_access_codes")
      .select("id, code, label, max_uses, uses_count, expires_at, revoked, last_used_at, created_at")
      .order("created_at", { ascending: false })
      .limit(200),
    admin
      .from("audit_logs")
      .select("id, action, target_id, metadata, ip_address, created_at")
      .in("action", ["vip.member_login", "vip.code_login"])
      .order("created_at", { ascending: false })
      .limit(2000),
    admin.from("devices").select("id", { count: "exact", head: true }),
  ]);

  const tableMissing = Boolean(codesRes.error && isMissingTableError(codesRes.error));
  if (codesRes.error && !tableMissing) {
    return NextResponse.json({ error: codesRes.error.message }, { status: 500 });
  }

  const loginRows = loginsRes.data || [];
  const totalDevices = devicesCountRes.count || 0;

  // Collect all device IDs & MACs referenced in member logins so we can enrich them
  const deviceIds = new Set<string>();
  const macs = new Set<string>();
  for (const row of loginRows) {
    if (row.action === "vip.member_login") {
      if (row.target_id && /^[0-9a-f-]{36}$/i.test(String(row.target_id))) {
        deviceIds.add(String(row.target_id));
      }
      const meta = (row.metadata || {}) as Record<string, unknown>;
      if (typeof meta.mac === "string" && meta.mac.trim()) {
        macs.add(meta.mac.trim().toUpperCase());
      }
    }
  }

  const deviceById = new Map<string, DeviceRow>();
  const deviceByMac = new Map<string, DeviceRow>();
  if (deviceIds.size > 0 || macs.size > 0) {
    const queries = [];
    if (deviceIds.size > 0) {
      queries.push(
        admin
          .from("devices")
          .select(
            "id, app_id, mac_address, platform, app_version, country_code, city, device_model, handshake_count, local_sources_count, local_xtream_count, local_m3u_count, status, trial_starts_at, trial_ends_at, license_activated_at, license_expires_at, note, last_seen_at, created_at"
          )
          .in("id", Array.from(deviceIds))
      );
    }
    if (macs.size > 0) {
      queries.push(
        admin
          .from("devices")
          .select(
            "id, app_id, mac_address, platform, app_version, country_code, city, device_model, handshake_count, local_sources_count, local_xtream_count, local_m3u_count, status, trial_starts_at, trial_ends_at, license_activated_at, license_expires_at, note, last_seen_at, created_at"
          )
          .in("mac_address", Array.from(macs))
      );
    }
    const results = await Promise.all(queries);
    for (const r of results) {
      for (const raw of (r.data || []) as unknown as DeviceRow[]) {
        deviceById.set(raw.id, raw);
        if (raw.mac_address) deviceByMac.set(raw.mac_address.toUpperCase(), raw);
      }
    }
  }

  // Count portal/cloud playlists for matched devices
  const playlistCounts = new Map<string, number>();
  const matchedDeviceIds = Array.from(deviceById.keys());
  if (matchedDeviceIds.length > 0) {
    const chunkSize = 200;
    const chunks: string[][] = [];
    for (let i = 0; i < matchedDeviceIds.length; i += chunkSize) {
      chunks.push(matchedDeviceIds.slice(i, i + chunkSize));
    }
    const plChunkResults = await Promise.all(
      chunks.map((ids) =>
        admin.from("device_playlists").select("device_id").in("device_id", ids)
      )
    );
    for (const chunkRes of plChunkResults) {
      for (const row of chunkRes.data || []) {
        playlistCounts.set(row.device_id, (playlistCounts.get(row.device_id) || 0) + 1);
      }
    }
  }

  const now = new Date();
  const nowMs = now.getTime();
  const startOfTodayMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const cutoff24h = nowMs - 24 * 3_600_000;
  const cutoff7d = nowMs - 7 * 86_400_000;

  // Prepare 14-day buckets (oldest -> today)
  const dailyBuckets: Array<{
    date: string;
    label: string;
    logins: number;
    memberKeys: Set<string>;
  }> = [];
  const dayIndex = new Map<string, number>();
  for (let i = 13; i >= 0; i--) {
    const dt = new Date(nowMs - i * 86_400_000);
    const key = dayKeyUtc(dt);
    const label = dt.toLocaleDateString("fr-FR", { day: "2-digit", month: "short", timeZone: "UTC" });
    dayIndex.set(key, dailyBuckets.length);
    dailyBuckets.push({ date: key, label, logins: 0, memberKeys: new Set() });
  }

  let memberLoginsCount = 0;
  let codeLoginsCount = 0;
  let loginsToday = 0;
  let logins24h = 0;
  let logins7d = 0;
  const uniqueAll = new Set<string>();
  const unique7d = new Set<string>();
  const byDeviceType = { mobile: 0, desktop: 0, tablet: 0, unknown: 0 };

  interface MemberAgg {
    key: string;
    device_id: string | null;
    code: string;
    mac_address: string | null;
    platform: string | null;
    app_version: string | null;
    country_code: string | null;
    city: string | null;
    effective_status: string | null;
    days_remaining: number | null;
    playlists_count: number;
    local_sources_count: number;
    local_xtream_count: number;
    local_m3u_count: number;
    note: string;
    login_count: number;
    first_login_at: string;
    last_login_at: string;
    last_ip: string | null;
    last_device_type: string | null;
  }

  const memberMap = new Map<string, MemberAgg>();
  const recentEvents: Array<{
    id: string;
    kind: "member" | "vip_code";
    code: string;
    device_id: string | null;
    mac_address: string | null;
    label: string;
    platform: string | null;
    country: string | null;
    city: string | null;
    device_type: string | null;
    ip_address: string | null;
    created_at: string;
  }> = [];

  for (const row of loginRows) {
    const meta = (row.metadata || {}) as Record<string, unknown>;
    const isMember = row.action === "vip.member_login";
    const code = typeof meta.code === "string" ? meta.code : String(row.target_id || "");
    const metaMac = typeof meta.mac === "string" ? meta.mac.trim().toUpperCase() : null;
    const label = typeof meta.label === "string" ? meta.label : "";
    const metaCountry = typeof meta.country === "string" ? meta.country : null;
    const metaCity = typeof meta.city === "string" ? meta.city : null;
    const devType =
      meta.device_type === "mobile" || meta.device_type === "tablet" || meta.device_type === "desktop"
        ? meta.device_type
        : null;

    if (devType) byDeviceType[devType]++;
    else byDeviceType.unknown++;

    const matchedDevice = isMember
      ? (row.target_id ? deviceById.get(String(row.target_id)) : undefined) ||
        (metaMac ? deviceByMac.get(metaMac) : undefined) ||
        null
      : null;

    const memberKey = isMember
      ? matchedDevice?.id || metaMac || code || row.id
      : `code:${code || row.id}`;

    if (isMember) memberLoginsCount++;
    else codeLoginsCount++;

    uniqueAll.add(memberKey);

    const ts = Date.parse(row.created_at || "");
    if (Number.isFinite(ts)) {
      if (ts >= startOfTodayMs) loginsToday++;
      if (ts >= cutoff24h) logins24h++;
      if (ts >= cutoff7d) {
        logins7d++;
        unique7d.add(memberKey);
      }
      const bIdx = dayIndex.get(dayKeyUtc(new Date(ts)));
      if (bIdx !== undefined) {
        dailyBuckets[bIdx].logins++;
        dailyBuckets[bIdx].memberKeys.add(memberKey);
      }
    }

    if (recentEvents.length < 60) {
      recentEvents.push({
        id: row.id,
        kind: isMember ? "member" : "vip_code",
        code,
        device_id: matchedDevice?.id || (isMember && row.target_id ? String(row.target_id) : null),
        mac_address: matchedDevice?.mac_address || metaMac,
        label: matchedDevice?.note || label,
        platform: matchedDevice?.platform || null,
        country: metaCountry || matchedDevice?.country_code || null,
        city: metaCity || matchedDevice?.city || null,
        device_type: devType,
        ip_address: row.ip_address || null,
        created_at: row.created_at,
      });
    }

    if (isMember) {
      const existing = memberMap.get(memberKey);
      if (!existing) {
        const eff = matchedDevice ? computeEffectiveLicense(matchedDevice, now) : null;
        memberMap.set(memberKey, {
          key: memberKey,
          device_id: matchedDevice?.id || (row.target_id ? String(row.target_id) : null),
          code,
          mac_address: matchedDevice?.mac_address || metaMac,
          platform: matchedDevice?.platform || null,
          app_version: matchedDevice?.app_version || null,
          country_code: matchedDevice?.country_code || metaCountry,
          city: matchedDevice?.city || metaCity,
          effective_status: eff?.status || null,
          days_remaining: eff ? eff.daysRemaining : null,
          playlists_count: matchedDevice ? playlistCounts.get(matchedDevice.id) || 0 : 0,
          local_sources_count: matchedDevice ? Number(matchedDevice.local_sources_count || 0) : 0,
          local_xtream_count: matchedDevice ? Number(matchedDevice.local_xtream_count || 0) : 0,
          local_m3u_count: matchedDevice ? Number(matchedDevice.local_m3u_count || 0) : 0,
          note: matchedDevice?.note || "",
          login_count: 1,
          first_login_at: row.created_at,
          last_login_at: row.created_at,
          last_ip: row.ip_address || null,
          last_device_type: devType,
        });
      } else {
        existing.login_count += 1;
        if (row.created_at < existing.first_login_at) existing.first_login_at = row.created_at;
        if (row.created_at > existing.last_login_at) {
          existing.last_login_at = row.created_at;
          existing.last_ip = row.ip_address || existing.last_ip;
          existing.last_device_type = devType || existing.last_device_type;
        }
      }
    }
  }

  const members = Array.from(memberMap.values()).sort(
    (a, b) => (Date.parse(b.last_login_at) || 0) - (Date.parse(a.last_login_at) || 0)
  );
  const uniqueMembersCount = members.length;
  const adoptionRate =
    totalDevices > 0 ? Math.round((uniqueMembersCount / totalDevices) * 1000) / 10 : 0;

  return NextResponse.json({
    codes: codesRes.data || [],
    table_missing: tableMissing,
    member_stats: {
      summary: {
        total_logins: loginRows.length,
        member_logins: memberLoginsCount,
        code_logins: codeLoginsCount,
        unique_members: uniqueMembersCount,
        unique_all: uniqueAll.size,
        logins_today: loginsToday,
        logins_24h: logins24h,
        logins_7d: logins7d,
        unique_7d: unique7d.size,
        total_devices: totalDevices,
        adoption_rate: adoptionRate,
        by_device_type: byDeviceType,
      },
      daily_14d: dailyBuckets.map((b) => ({
        date: b.date,
        label: b.label,
        logins: b.logins,
        unique_members: b.memberKeys.size,
      })),
      members,
      recent_events: recentEvents,
    },
  });
}

export async function POST(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: z.infer<typeof CreateCodeSchema>;
  try {
    body = CreateCodeSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Paramètres invalides." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const normalizedCustom = body.custom_code
    ? body.custom_code.toUpperCase().replace(/[^A-Z0-9_-]/g, "")
    : "";
  const code = normalizedCustom.length >= 4 ? normalizedCustom : generateVipAccessCode();
  const expiresAt =
    body.expires_in_hours !== null
      ? new Date(Date.now() + body.expires_in_hours * 3600_000).toISOString()
      : null;

  const { data, error } = await admin
    .from("vip_access_codes")
    .insert({
      code,
      label: body.label,
      max_uses: body.max_uses,
      expires_at: expiresAt,
      created_by: auth.profile.id,
    })
    .select("id, code, label, max_uses, uses_count, expires_at, revoked, last_used_at, created_at")
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json({ error: "Ce code existe déjà." }, { status: 409 });
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await writeAuditLog({
    actorId: auth.profile.id,
    actorRole: auth.profile.role,
    action: "admin.vip_code_created",
    targetType: "vip_access_code",
    targetId: data.id,
    metadata: {
      code: data.code,
      label: data.label,
      expires_at: data.expires_at,
      max_uses: data.max_uses,
      client_email: body.client_email || null,
    },
    ipAddress: getClientIp(request),
  });

  let emailSent = false;
  if (body.send_email && body.client_email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.client_email)) {
    try {
      const res = await sendVipInviteEmail({
        to: body.client_email,
        code: data.code,
        macAddress: body.mac_address || null,
        locale: body.lang as MailLocale,
        clientName: body.label || null,
      });
      emailSent = res.sent;
    } catch (err) {
      console.error("[admin/vip-codes] sendVipInviteEmail failed:", err);
    }
  }

  return NextResponse.json({ code: data, email_sent: emailSent });
}

export async function PATCH(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: z.infer<typeof PatchCodeSchema>;
  try {
    body = PatchCodeSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Paramètres invalides." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const { data, error } = await admin
    .from("vip_access_codes")
    .update({ revoked: body.revoked })
    .eq("id", body.id)
    .select("id, code, revoked")
    .single();

  if (error || !data) {
    return NextResponse.json({ error: error?.message || "Code introuvable." }, { status: 404 });
  }

  await writeAuditLog({
    actorId: auth.profile.id,
    actorRole: auth.profile.role,
    action: body.revoked ? "admin.vip_code_revoked" : "admin.vip_code_reactivated",
    targetType: "vip_access_code",
    targetId: data.id,
    metadata: { code: data.code },
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ code: data });
}

export async function DELETE(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const id = new URL(request.url).searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Paramètre id manquant." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const { error } = await admin.from("vip_access_codes").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ deleted: true });
}

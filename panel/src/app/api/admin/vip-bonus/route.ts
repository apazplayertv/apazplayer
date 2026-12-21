import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePanelUser, writeAuditLog } from "@/lib/auth";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import {
  BONUS_HOURS,
  BONUS_QUOTA,
  expireElapsedBonuses,
  isMissingBonusTable,
} from "@/lib/vip-bonus";
import {
  postBonusActivatedVipMessage,
  postBonusFollowupVipMessage,
  postBonusNudgeVipMessage,
  sendBonusEmail,
} from "@/lib/vip-bonus-email";
import { extractDeviceContact } from "@/lib/device-contact";
import { deriveDeviceMemberCode } from "@/lib/vip-auth";
import { normalizeMailLocale } from "@/lib/welcome-email";

export const runtime = "nodejs";

const PatchSchema = z.object({
  id: z.string().uuid().optional(),
  device_id: z.string().uuid().optional(),
  action: z.enum([
    "activate",
    "mark_activated",
    "send_followup",
    "send_nudge",
    "dismiss_followup",
    "resend_email",
    "cancel",
  ]),
  hours: z.number().int().min(1).max(168).optional(),
  ends_at: z.string().optional().nullable(),
});

export async function GET() {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const admin = createSupabaseAdmin();
  await expireElapsedBonuses(admin);
  const { data, error } = await admin
    .from("vip_bonus_claims")
    .select(
      "id, device_id, mac_address, member_code, contact_name, contact_email, contact_phone, marketing_opt_in, lang, status, duration_hours, claimed_at, activated_at, ends_at"
    )
    .order("claimed_at", { ascending: false })
    .limit(200);

  if (error) {
    if (isMissingBonusTable(error)) {
      return NextResponse.json({ enabled: false, claims: [], quota: BONUS_QUOTA, taken: 0 });
    }
    return NextResponse.json({ error: "Lecture impossible." }, { status: 500 });
  }
  const claims = data || [];
  const taken = claims.filter((c) => c.status !== "cancelled").length;

  const claimIds = claims.map((c) => c.id);
  const lastFollowupByClaim = new Map<string, string>();
  if (claimIds.length > 0) {
    const { data: audits } = await admin
      .from("audit_logs")
      .select("target_id, created_at")
      .eq("action", "vip.bonus_followup_sent")
      .in("target_id", claimIds)
      .order("created_at", { ascending: false });
    for (const row of audits || []) {
      const tid = typeof row.target_id === "string" ? row.target_id : "";
      const ts = typeof row.created_at === "string" ? row.created_at : "";
      if (tid && ts && !lastFollowupByClaim.has(tid)) {
        lastFollowupByClaim.set(tid, ts);
      }
    }
  }

  const enrichedClaims = claims.map((c) => ({
    ...c,
    followup_sent_at: lastFollowupByClaim.get(c.id) || null,
  }));

  return NextResponse.json({ enabled: true, claims: enrichedClaims, quota: BONUS_QUOTA, taken });
}

export async function PATCH(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });

  let body: z.infer<typeof PatchSchema>;
  try {
    body = PatchSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Données invalides." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();

  // Relance d'inactivité pour un Pass 24 h attribué manuellement (sans ligne vip_bonus_claims)
  if (body.action === "send_nudge" && !body.id && body.device_id) {
    const { data: devRow } = await admin
      .from("devices")
      .select("id, mac_address, country_code, note, contact_name, contact_email, contact_phone")
      .eq("id", body.device_id)
      .maybeSingle();
    if (!devRow) {
      return NextResponse.json({ error: "Appareil introuvable." }, { status: 404 });
    }
    const contact = extractDeviceContact(devRow as unknown as Record<string, unknown>);
    const macNorm = devRow.mac_address ? String(devRow.mac_address).trim().toUpperCase() : "";
    const memberCode = macNorm ? deriveDeviceMemberCode(macNorm) : "";
    const locale = normalizeMailLocale(
      devRow.country_code && ["FR", "BE", "CH", "LU", "MC", "MA", "DZ", "TN"].includes(String(devRow.country_code).toUpperCase())
        ? "fr"
        : "en"
    );
    const endsAt = body.ends_at && Number.isFinite(Date.parse(body.ends_at)) ? new Date(body.ends_at) : null;
    const hours = body.hours || BONUS_HOURS;
    let emailSent = false;
    let vipMessageSent = false;
    let ticketId: string | null = null;

    const tasks: Promise<unknown>[] = [
      postBonusNudgeVipMessage(admin, {
        deviceId: devRow.id,
        macAddress: macNorm || null,
        memberCode,
        email: contact.email || "",
        name: contact.name || "",
        lang: locale,
        endsAt,
        durationHours: hours,
      })
        .then((res) => {
          vipMessageSent = res.sent;
          ticketId = res.ticketId;
        })
        .catch((err) => {
          console.error("[admin/vip-bonus] manual nudge VIP message failed:", err);
        }),
    ];

    if (contact.email) {
      emailSent = true;
      tasks.push(
        sendBonusEmail({
          kind: "nudge",
          to: contact.email,
          name: contact.name || "",
          lang: locale,
          endsAt,
          memberCode,
          durationHours: hours,
        }).catch((err) => {
          emailSent = false;
          console.error("[admin/vip-bonus] manual nudge mail failed:", err);
        })
      );
    }

    await Promise.all(tasks);

    await writeAuditLog({
      actorId: auth.profile.id,
      actorRole: auth.profile.role,
      action: "vip.pass24h_nudge_sent",
      targetType: "device",
      targetId: devRow.id,
      metadata: {
        device_id: devRow.id,
        mac: macNorm,
        member_code: memberCode,
        email_sent: emailSent,
        vip_message_sent: vipMessageSent,
        ticket_id: ticketId,
      },
    });

    return NextResponse.json({
      ok: true,
      lang: locale,
      email_sent: emailSent,
      vip_message_sent: vipMessageSent,
      ticket_id: ticketId,
    });
  }

  if (!body.id) {
    return NextResponse.json({ error: "Identifiant manquant." }, { status: 400 });
  }

  const { data: claim, error } = await admin
    .from("vip_bonus_claims")
    .select("id, device_id, mac_address, member_code, status, contact_name, contact_email, lang, duration_hours, activated_at, ends_at")
    .eq("id", body.id)
    .maybeSingle();
  if (error || !claim) return NextResponse.json({ error: "Bonus introuvable." }, { status: 404 });

  const memberCode =
    (claim.member_code && claim.member_code.trim()) ||
    (claim.mac_address ? deriveDeviceMemberCode(claim.mac_address) : "");

  if (body.action === "cancel") {
    await admin.from("vip_bonus_claims").update({ status: "cancelled" }).eq("id", claim.id);
    await writeAuditLog({
      actorId: auth.profile.id,
      actorRole: auth.profile.role,
      action: "vip.bonus_cancelled",
      targetType: "vip_bonus_claim",
      targetId: claim.id,
    });
    return NextResponse.json({ ok: true });
  }

  if (body.action === "resend_email") {
    if (claim.status === "cancelled") {
      return NextResponse.json({ error: "Ce bonus est annulé." }, { status: 409 });
    }
    const endsAt = claim.ends_at ? new Date(claim.ends_at) : null;
    const kind = claim.status === "pending" ? "received" : "activated";
    try {
      await sendBonusEmail({
        kind,
        to: claim.contact_email,
        name: claim.contact_name,
        lang: normalizeMailLocale(claim.lang),
        endsAt,
        memberCode,
        durationHours: claim.duration_hours || BONUS_HOURS,
      });
    } catch (err) {
      console.error("[admin/vip-bonus] resend mail failed:", err);
      return NextResponse.json({ error: "Impossible d'envoyer l'e-mail (vérifiez la config SMTP)." }, { status: 500 });
    }
    await writeAuditLog({
      actorId: auth.profile.id,
      actorRole: auth.profile.role,
      action: "vip.bonus_email_sent",
      targetType: "vip_bonus_claim",
      targetId: claim.id,
      metadata: { to: claim.contact_email, kind, member_code: memberCode },
    });
    return NextResponse.json({ ok: true, email_sent: true });
  }

  if (claim.status === "cancelled") {
    return NextResponse.json({ error: "Ce bonus est annulé." }, { status: 409 });
  }

  if (body.action === "mark_activated") {
    if (claim.status !== "pending") {
      return NextResponse.json({ ok: true, already_active: true });
    }
    const hours = body.hours || claim.duration_hours || BONUS_HOURS;
    const now = new Date();
    const endsAt = new Date(now.getTime() + hours * 3600_000);
    const { error: upErr } = await admin
      .from("vip_bonus_claims")
      .update({
        status: "active",
        duration_hours: hours,
        activated_at: claim.activated_at || now.toISOString(),
        ends_at: endsAt.toISOString(),
      })
      .eq("id", claim.id);
    if (upErr) return NextResponse.json({ error: "Mise à jour impossible." }, { status: 500 });
    await writeAuditLog({
      actorId: auth.profile.id,
      actorRole: auth.profile.role,
      action: "vip.bonus_marked_activated",
      targetType: "vip_bonus_claim",
      targetId: claim.id,
      metadata: { hours, ends_at: endsAt.toISOString(), member_code: memberCode },
    });
    const macNorm = claim.mac_address ? String(claim.mac_address).trim().toUpperCase() : "";
    let targetDeviceId: string | null = claim.device_id || null;
    if (!targetDeviceId && macNorm) {
      const { data: matchedDev } = await admin
        .from("devices")
        .select("id")
        .ilike("mac_address", macNorm)
        .maybeSingle();
      if (matchedDev?.id) targetDeviceId = matchedDev.id;
    }
    if (targetDeviceId || macNorm) {
      await writeAuditLog({
        actorId: auth.profile.id,
        actorRole: auth.profile.role,
        action: "admin.device.set_vip_pass",
        targetType: "device",
        targetId: targetDeviceId || undefined,
        metadata: {
          mac: macNorm,
          plan: "24h",
          label: `Pass VIP ${hours} h`,
          expires_at: endsAt.toISOString(),
          source: "vip_bonus",
        },
      });
    }
    return NextResponse.json({
      ok: true,
      hours,
      ends_at: endsAt.toISOString(),
      silent: true,
    });
  }

  if (body.action === "dismiss_followup") {
    await writeAuditLog({
      actorId: auth.profile.id,
      actorRole: auth.profile.role,
      action: "vip.bonus_followup_dismissed",
      targetType: "vip_bonus_claim",
      targetId: claim.id,
      metadata: { ends_at: claim.ends_at, member_code: memberCode },
    });
    return NextResponse.json({ ok: true, dismissed: true });
  }

  if (body.action === "send_nudge") {
    const locale = normalizeMailLocale(claim.lang);
    const hours = claim.duration_hours || BONUS_HOURS;
    const endsAt = claim.ends_at && Number.isFinite(Date.parse(claim.ends_at)) ? new Date(claim.ends_at) : null;
    let emailSent = Boolean(claim.contact_email);
    let vipMessageSent = false;
    let ticketId: string | null = null;

    const tasks: Promise<unknown>[] = [
      postBonusNudgeVipMessage(admin, {
        deviceId: claim.device_id,
        macAddress: claim.mac_address,
        memberCode,
        email: claim.contact_email,
        name: claim.contact_name,
        lang: locale,
        endsAt,
        durationHours: hours,
      })
        .then((res) => {
          vipMessageSent = res.sent;
          ticketId = res.ticketId;
        })
        .catch((err) => {
          console.error("[admin/vip-bonus] nudge VIP message failed:", err);
        }),
    ];

    if (claim.contact_email) {
      tasks.push(
        sendBonusEmail({
          kind: "nudge",
          to: claim.contact_email,
          name: claim.contact_name,
          lang: locale,
          endsAt,
          memberCode,
          durationHours: hours,
        }).catch((err) => {
          emailSent = false;
          console.error("[admin/vip-bonus] nudge mail failed:", err);
        })
      );
    }

    await Promise.all(tasks);

    await writeAuditLog({
      actorId: auth.profile.id,
      actorRole: auth.profile.role,
      action: "vip.pass24h_nudge_sent",
      targetType: "vip_bonus_claim",
      targetId: claim.id,
      metadata: {
        device_id: claim.device_id || null,
        mac: claim.mac_address ? String(claim.mac_address).trim().toUpperCase() : null,
        ends_at: claim.ends_at,
        member_code: memberCode,
        email_sent: emailSent,
        vip_message_sent: vipMessageSent,
        ticket_id: ticketId,
      },
    });

    return NextResponse.json({
      ok: true,
      lang: locale,
      email_sent: emailSent,
      vip_message_sent: vipMessageSent,
      ticket_id: ticketId,
    });
  }

  if (body.action === "send_followup") {
    const locale = normalizeMailLocale(claim.lang);
    const hours = claim.duration_hours || BONUS_HOURS;
    let emailSent = true;
    let vipMessageSent = false;
    let ticketId: string | null = null;

    await Promise.all([
      sendBonusEmail({
        kind: "followup",
        to: claim.contact_email,
        name: claim.contact_name,
        lang: locale,
        memberCode,
        durationHours: hours,
      }).catch((err) => {
        emailSent = false;
        console.error("[admin/vip-bonus] followup mail failed:", err);
      }),
      postBonusFollowupVipMessage(admin, {
        deviceId: claim.device_id,
        macAddress: claim.mac_address,
        memberCode,
        email: claim.contact_email,
        name: claim.contact_name,
        lang: locale,
        durationHours: hours,
      })
        .then((res) => {
          vipMessageSent = res.sent;
          ticketId = res.ticketId;
        })
        .catch((err) => {
          console.error("[admin/vip-bonus] followup VIP message failed:", err);
        }),
    ]);

    await writeAuditLog({
      actorId: auth.profile.id,
      actorRole: auth.profile.role,
      action: "vip.bonus_followup_sent",
      targetType: "vip_bonus_claim",
      targetId: claim.id,
      metadata: {
        ends_at: claim.ends_at,
        member_code: memberCode,
        email_sent: emailSent,
        vip_message_sent: vipMessageSent,
        ticket_id: ticketId,
      },
    });

    return NextResponse.json({
      ok: true,
      lang: locale,
      email_sent: emailSent,
      vip_message_sent: vipMessageSent,
      ticket_id: ticketId,
    });
  }

  const hours = body.hours || BONUS_HOURS;
  const now = new Date();
  const endsAt = new Date(now.getTime() + hours * 3600_000);
  const wasAlreadyActivated = claim.status !== "pending";
  const updatePayload: Record<string, unknown> = {
    status: "active",
    duration_hours: hours,
    ends_at: endsAt.toISOString(),
  };
  if (!wasAlreadyActivated || !claim.activated_at) {
    updatePayload.activated_at = now.toISOString();
  }
  const { error: upErr } = await admin
    .from("vip_bonus_claims")
    .update(updatePayload)
    .eq("id", claim.id);
  if (upErr) return NextResponse.json({ error: "Activation impossible." }, { status: 500 });

  await writeAuditLog({
    actorId: auth.profile.id,
    actorRole: auth.profile.role,
    action: wasAlreadyActivated ? "vip.bonus_extended" : "vip.bonus_activated",
    targetType: "vip_bonus_claim",
    targetId: claim.id,
    metadata: { hours, ends_at: endsAt.toISOString(), member_code: memberCode },
  });

  const macNorm = claim.mac_address ? String(claim.mac_address).trim().toUpperCase() : "";
  let targetDeviceId: string | null = claim.device_id || null;
  if (!targetDeviceId && macNorm) {
    const { data: matchedDev } = await admin
      .from("devices")
      .select("id")
      .ilike("mac_address", macNorm)
      .maybeSingle();
    if (matchedDev?.id) targetDeviceId = matchedDev.id;
  }
  if (targetDeviceId || macNorm) {
    await writeAuditLog({
      actorId: auth.profile.id,
      actorRole: auth.profile.role,
      action: "admin.device.set_vip_pass",
      targetType: "device",
      targetId: targetDeviceId || undefined,
      metadata: {
        mac: macNorm,
        plan: "24h",
        label: `Pass VIP ${hours} h`,
        expires_at: endsAt.toISOString(),
        source: "vip_bonus",
      },
    });
  }

  const locale = normalizeMailLocale(claim.lang);
  let emailSent = true;
  let vipMessageSent = false;
  let ticketId: string | null = null;

  await Promise.all([
    sendBonusEmail({
      kind: "activated",
      to: claim.contact_email,
      name: claim.contact_name,
      lang: locale,
      endsAt,
      memberCode,
      durationHours: hours,
    }).catch((err) => {
      emailSent = false;
      console.error("[admin/vip-bonus] activation mail failed:", err);
    }),
    postBonusActivatedVipMessage(admin, {
      deviceId: claim.device_id,
      macAddress: claim.mac_address,
      memberCode,
      email: claim.contact_email,
      name: claim.contact_name,
      lang: locale,
      endsAt,
      durationHours: hours,
      extended: wasAlreadyActivated,
    })
      .then((res) => {
        vipMessageSent = res.sent;
        ticketId = res.ticketId;
      })
      .catch((err) => {
        console.error("[admin/vip-bonus] activation VIP message failed:", err);
      }),
  ]);

  return NextResponse.json({
    ok: true,
    hours,
    ends_at: endsAt.toISOString(),
    lang: locale,
    email_sent: emailSent,
    vip_message_sent: vipMessageSent,
    ticket_id: ticketId,
  });
}

export async function DELETE(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const id = new URL(request.url).searchParams.get("id");
  const parsedId = z.string().uuid().safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json({ error: "Identifiant invalide." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const { data: claim, error: fetchErr } = await admin
    .from("vip_bonus_claims")
    .select("id, mac_address, contact_email, status")
    .eq("id", parsedId.data)
    .maybeSingle();

  if (fetchErr) return NextResponse.json({ error: "Lecture impossible." }, { status: 500 });
  if (!claim) return NextResponse.json({ error: "Bonus introuvable." }, { status: 404 });

  const { error: delErr } = await admin.from("vip_bonus_claims").delete().eq("id", claim.id);
  if (delErr) return NextResponse.json({ error: "Suppression impossible." }, { status: 500 });

  await writeAuditLog({
    actorId: auth.profile.id,
    actorRole: auth.profile.role,
    action: "vip.bonus_deleted",
    targetType: "vip_bonus_claim",
    targetId: claim.id,
    metadata: {
      mac_address: claim.mac_address,
      contact_email: claim.contact_email,
      previous_status: claim.status,
    },
  });

  return NextResponse.json({ ok: true, deleted: true });
}

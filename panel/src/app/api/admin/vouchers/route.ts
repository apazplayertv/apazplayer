import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePanelUser, writeAuditLog } from "@/lib/auth";
import { generateVoucherCode, isValidMac, normalizeMac } from "@/lib/crypto";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { deriveDeviceMemberCode } from "@/lib/vip-auth";
import { findDeviceByMemberCode } from "@/lib/vip-device";

const GenerateVouchersSchema = z.object({
  plan: z.enum(["1y", "lifetime"]),
  quantity: z.number().int().min(1).max(100).default(1),
  app_id: z.string().regex(/^[a-z0-9_-]{2,40}$/).default("apazplayer"),
  note: z.string().max(160).default(""),
  member_code: z.string().trim().max(64).optional().default(""),
  device_id: z.string().uuid().optional().nullable().default(null),
  activate_immediately: z.boolean().optional().default(true),
});

interface TargetDevice {
  id: string;
  app_id: string;
  mac_address: string;
  member_code?: string | null;
  status: string;
}

export async function POST(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { profile } = auth;

  let body: z.infer<typeof GenerateVouchersSchema>;
  try {
    body = GenerateVouchersSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Paramètres voucher invalides." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const rawMemberInput = body.member_code.trim();
  const hasTarget = Boolean(body.device_id || rawMemberInput);

  if (!hasTarget) {
    const rows = Array.from({ length: body.quantity }, () => ({
      code: generateVoucherCode("APAZ"),
      app_id: body.app_id,
      plan: body.plan,
      created_by: profile.id,
      note: body.note,
    }));

    const { data, error } = await admin
      .from("vouchers")
      .insert(rows)
      .select("id, code, plan, created_at");

    if (error) {
      return NextResponse.json(
        { error: "Impossible de générer les codes vouchers." },
        { status: 500 }
      );
    }

    await writeAuditLog({
      actorId: profile.id,
      actorRole: "super_admin",
      action: "admin.vouchers.generate",
      targetType: "voucher",
      targetId: body.app_id,
      metadata: { plan: body.plan, quantity: body.quantity },
    });

    return NextResponse.json({ vouchers: data }, { status: 201 });
  }

  if (body.quantity !== 1) {
    return NextResponse.json(
      { error: "La quantité doit être de 1 lorsqu'un membre est sélectionné." },
      { status: 400 }
    );
  }

  // Resolve target member device
  let targetDevice: TargetDevice | null = null;
  if (body.device_id) {
    let { data, error } = await admin
      .from("devices")
      .select("id, app_id, mac_address, member_code, status")
      .eq("id", body.device_id)
      .maybeSingle();
    if (error && /member_code/i.test(error.message || "")) {
      const retry = await admin
        .from("devices")
        .select("id, app_id, mac_address, status")
        .eq("id", body.device_id)
        .maybeSingle();
      data = retry.data as typeof data;
    }
    targetDevice = (data as unknown as TargetDevice) || null;
  } else {
    const normUpper = rawMemberInput.toUpperCase().replace(/\s+/g, "");
    if (/^APZ-[A-Z2-9]{6}$/.test(normUpper)) {
      targetDevice = await findDeviceByMemberCode<TargetDevice>(
        admin,
        normUpper,
        "id, app_id, mac_address, member_code, status",
        "id, app_id, mac_address, status"
      );
    } else if (isValidMac(rawMemberInput)) {
      const normMac = normalizeMac(rawMemberInput);
      let { data, error } = await admin
        .from("devices")
        .select("id, app_id, mac_address, member_code, status")
        .eq("mac_address", normMac)
        .maybeSingle();
      if (error && /member_code/i.test(error.message || "")) {
        const retry = await admin
          .from("devices")
          .select("id, app_id, mac_address, status")
          .eq("mac_address", normMac)
          .maybeSingle();
        data = retry.data as typeof data;
      }
      targetDevice = (data as unknown as TargetDevice) || null;
    } else {
      return NextResponse.json(
        { error: "Code membre invalide. Utilisez APZ-XXXXXX, une adresse MAC ou sélectionnez un membre dans la liste." },
        { status: 400 }
      );
    }
  }

  if (!targetDevice) {
    return NextResponse.json(
      { error: "Membre ou appareil introuvable." },
      { status: 404 }
    );
  }
  if (targetDevice.app_id !== body.app_id) {
    return NextResponse.json(
      { error: "Cet appareil n'appartient pas à cette application." },
      { status: 400 }
    );
  }
  if (targetDevice.status === "banned") {
    return NextResponse.json(
      { error: "Cet appareil est banni." },
      { status: 400 }
    );
  }
  if (body.activate_immediately && targetDevice.status === "active_lifetime") {
    return NextResponse.json(
      { error: "Cet appareil dispose déjà d'une licence À vie. Utilisez le mode « Offrir sur le profil (disponible) » pour lui donner un code supplémentaire." },
      { status: 409 }
    );
  }

  const resolvedMemberCode =
    targetDevice.member_code || deriveDeviceMemberCode(targetDevice.mac_address);
  const rawNote = body.note.trim();
  const note = rawNote
    ? rawNote.toUpperCase().includes(resolvedMemberCode)
      ? rawNote
      : `Offert à ${resolvedMemberCode} · ${rawNote}`
    : `Offert à ${resolvedMemberCode}`;
  const code = generateVoucherCode("APAZ");

  const { data: inserted, error: insertError } = await admin
    .from("vouchers")
    .insert({
      code,
      app_id: body.app_id,
      plan: body.plan,
      created_by: profile.id,
      note,
    })
    .select("id, code, plan, note, created_at")
    .single();

  if (insertError || !inserted) {
    return NextResponse.json(
      { error: "Impossible de générer le code voucher." },
      { status: 500 }
    );
  }

  if (!body.activate_immediately) {
    await writeAuditLog({
      actorId: profile.id,
      actorRole: "super_admin",
      action: "admin.vouchers.gift_to_member",
      targetType: "device",
      targetId: targetDevice.id,
      metadata: {
        code: inserted.code,
        plan: body.plan,
        member_code: resolvedMemberCode,
        mac_address: targetDevice.mac_address,
      },
    });

    return NextResponse.json(
      {
        vouchers: [
          {
            ...inserted,
            redeemed_by_device_id: null,
            redeemed_at: null,
          },
        ],
        gifted: {
          device_id: targetDevice.id,
          member_code: resolvedMemberCode,
          mac_address: targetDevice.mac_address,
          plan: body.plan,
        },
      },
      { status: 201 }
    );
  }

  const { data: redeemData, error: redeemError } = await admin.rpc(
    "rpc_redeem_voucher",
    {
      p_code: inserted.code,
      p_device_id: targetDevice.id,
    }
  );

  if (redeemError) {
    await admin.from("vouchers").delete().eq("id", inserted.id);
    return NextResponse.json(
      { error: redeemError.message || "Impossible d'activer le voucher sur ce profil." },
      { status: 400 }
    );
  }

  const redeemedAt = new Date().toISOString();

  await writeAuditLog({
    actorId: profile.id,
    actorRole: "super_admin",
    action: "admin.vouchers.generate_and_activate",
    targetType: "device",
    targetId: targetDevice.id,
    metadata: {
      code: inserted.code,
      plan: body.plan,
      member_code: resolvedMemberCode,
      mac_address: targetDevice.mac_address,
      result: redeemData,
    },
  });

  return NextResponse.json(
    {
      vouchers: [
        {
          ...inserted,
          redeemed_by_device_id: targetDevice.id,
          redeemed_at: redeemedAt,
        },
      ],
      activated: {
        device_id: targetDevice.id,
        member_code: resolvedMemberCode,
        mac_address: targetDevice.mac_address,
        plan: body.plan,
        status: (redeemData as { status?: string } | null)?.status || (body.plan === "lifetime" ? "active_lifetime" : "active_1y"),
      },
    },
    { status: 201 }
  );
}

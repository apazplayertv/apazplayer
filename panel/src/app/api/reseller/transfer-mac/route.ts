import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePanelUser, writeAuditLog } from "@/lib/auth";
import { isValidMac, normalizeMac } from "@/lib/crypto";
import { getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdmin } from "@/lib/supabase/server";

const TransferMacSchema = z.object({
  old_mac: z.string().min(12).max(32),
  new_mac: z.string().min(12).max(32),
  app_id: z.string().regex(/^[a-z0-9_-]{2,40}$/).default("apazplayer"),
  note: z.string().max(160).default(""),
});

export async function POST(request: Request) {
  const auth = await requirePanelUser(["reseller", "sub_reseller", "super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { profile } = auth;

  let body: z.infer<typeof TransferMacSchema>;
  try {
    body = TransferMacSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Paramètres de transfert invalides." }, { status: 400 });
  }

  const oldMac = normalizeMac(body.old_mac);
  const newMac = normalizeMac(body.new_mac);
  if (!isValidMac(oldMac) || !isValidMac(newMac)) {
    return NextResponse.json({ error: "Adresses MAC invalides." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const { data, error } = await admin.rpc("rpc_transfer_mac_license", {
    p_actor_id: profile.id,
    p_actor_role: profile.role,
    p_old_mac: oldMac,
    p_new_mac: newMac,
    p_app_id: body.app_id,
    p_note: body.note,
  });

  if (error) {
    return NextResponse.json(
      { error: error.message || "Échec du transfert de MAC." },
      { status: 400 }
    );
  }

  await writeAuditLog({
    actorId: profile.id,
    actorRole: profile.role,
    action: "reseller.mac.transfer",
    targetType: "device",
    targetId: newMac,
    metadata: { old_mac: oldMac, new_mac: newMac, app_id: body.app_id },
    ipAddress: getClientIp(request),
  });

  return NextResponse.json({ ok: true, result: data });
}

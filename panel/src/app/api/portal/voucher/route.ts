import { NextResponse } from "next/server";
import { z } from "zod";
import { getPortalDevice, writeAuditLog } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdmin } from "@/lib/supabase/server";

const VoucherSchema = z.object({
  code: z.string().trim().min(8).max(32),
});

export async function POST(request: Request) {
  const device = await getPortalDevice();
  if (!device) {
    return NextResponse.json({ error: "Session expirée." }, { status: 401 });
  }
  const ip = getClientIp(request);
  const limit = checkRateLimit(`voucher:${ip}`, 6, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Trop de tentatives. Réessayez dans une minute." },
      { status: 429 }
    );
  }

  let body: z.infer<typeof VoucherSchema>;
  try {
    body = VoucherSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Format de code invalide." }, { status: 400 });
  }

  const normalizedCode = body.code.toUpperCase();
  if (normalizedCode.startsWith("BON-")) {
    return NextResponse.json(
      {
        error:
          "Ce code est un numéro de suivi de commande, pas un code d'activation de licence. Utilisez votre clé APAZ-...",
      },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdmin();
  const { data, error } = await admin.rpc("rpc_redeem_voucher", {
    p_code: normalizedCode,
    p_device_id: device.id,
  });

  if (error) {
    return NextResponse.json(
      { error: error.message || "Code d'activation invalide." },
      { status: 400 }
    );
  }

  await writeAuditLog({
    actorRole: "b2c_device",
    action: "portal.voucher.redeem",
    targetType: "device",
    targetId: device.id,
    metadata: { code: normalizedCode, result: data },
    ipAddress: ip,
  });

  return NextResponse.json({ ok: true, activation: data });
}

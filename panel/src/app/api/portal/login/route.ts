import { NextResponse } from "next/server";
import { z } from "zod";
import { setPortalSessionCookie, writeAuditLog } from "@/lib/auth";
import { isValidMac, normalizeMac, verifySecret } from "@/lib/crypto";
import { enforceIpGuard } from "@/lib/ip-guard";
import { checkRateLimitShared, getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import type { DeviceRow } from "@/lib/types";

const LoginSchema = z.object({
  mac_address: z.string().min(12).max(32),
  device_key: z.string().min(4).max(16),
  app_id: z.string().regex(/^[a-z0-9_-]{2,40}$/).default("apazplayer"),
});

export async function POST(request: Request) {
  const guard = await enforceIpGuard(request, { source: "portal_login" });
  if (guard.blockedResponse) return guard.blockedResponse;

  const ip = getClientIp(request);
  const rate = await checkRateLimitShared(`portal_login:${ip}`, 8, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Trop de tentatives. Réessayez dans une minute." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
    );
  }

  let body: z.infer<typeof LoginSchema>;
  try {
    body = LoginSchema.parse(await request.json());
  } catch {
    return NextResponse.json(
      { error: "Veuillez saisir une adresse MAC et une Device Key valides." },
      { status: 400 }
    );
  }

  const mac = normalizeMac(body.mac_address);
  if (!isValidMac(mac)) {
    return NextResponse.json(
      { error: "Format d'adresse MAC invalide (ex. A4:7F:2C:91:0B:E3)." },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdmin();
  const { data: device, error } = await admin
    .from("devices")
    .select("*")
    .eq("app_id", body.app_id)
    .eq("mac_address", mac)
    .maybeSingle();

  if (error || !device) {
    return NextResponse.json(
      { error: "Adresse MAC ou Device Key incorrecte." },
      { status: 401 }
    );
  }

  if (!verifySecret(body.device_key, device.device_key_hash)) {
    return NextResponse.json(
      { error: "Adresse MAC ou Device Key incorrecte." },
      { status: 401 }
    );
  }

  await setPortalSessionCookie(device as DeviceRow);

  await writeAuditLog({
    actorRole: "b2c_device",
    action: "portal.login",
    targetType: "device",
    targetId: device.id,
    metadata: { mac },
    ipAddress: ip,
  });

  return NextResponse.json({ ok: true, mac_address: mac });
}

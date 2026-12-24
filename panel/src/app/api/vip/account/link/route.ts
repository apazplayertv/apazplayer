import { NextResponse } from "next/server";
import { z } from "zod";
import { ensureAccountForDevice, linkDeviceToAccount } from "@/lib/account-sync";
import { normalizeMac, verifySecret } from "@/lib/crypto";
import { checkRateLimitShared, getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import type { DeviceRow } from "@/lib/types";
import { resolveVipSessionAndDevice } from "@/lib/vip-device";

export const runtime = "nodejs";

const LinkDeviceSchema = z.object({
  mac_address: z.string().trim().min(6).max(32),
  device_key: z.string().trim().min(4).max(128),
  label: z.string().trim().max(48).optional().default(""),
});

export async function POST(request: Request) {
  const { session, device } = await resolveVipSessionAndDevice();
  if (!session || !device) {
    return NextResponse.json(
      { error: "Authentification membre requise.", error_code: "auth_required" },
      { status: 401 }
    );
  }

  const ip = getClientIp(request);
  const rl = await checkRateLimitShared(`vip_account_link:${ip}:${device.id}`, 8, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Trop de tentatives. Réessayez dans un instant." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }

  const parsed = LinkDeviceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Veuillez renseigner une adresse MAC et une Device Key valides." },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdmin();
  const normMac = normalizeMac(parsed.data.mac_address);

  const { data: targetRow } = await admin
    .from("devices")
    .select("*")
    .eq("mac_address", normMac)
    .maybeSingle();

  const target = targetRow as DeviceRow | null;
  if (!target || !verifySecret(parsed.data.device_key, target.device_key_hash)) {
    return NextResponse.json(
      { error: "Adresse MAC ou Device Key incorrecte." },
      { status: 403 }
    );
  }

  if (target.id === device.id) {
    return NextResponse.json(
      { error: "Cet appareil est déjà l'appareil principal." },
      { status: 400 }
    );
  }

  const account = await ensureAccountForDevice(admin, device, device.platform.toUpperCase());
  if (!account) {
    return NextResponse.json(
      { error: "Synchronisation non encore activée sur ce serveur." },
      { status: 503 }
    );
  }

  const result = await linkDeviceToAccount(admin, account.id, target, parsed.data.label);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 409 });
  }

  return NextResponse.json({ ok: true, account_id: account.id, linked_device_id: target.id });
}

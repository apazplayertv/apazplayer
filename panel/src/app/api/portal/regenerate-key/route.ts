import { NextResponse } from "next/server";
import { getPortalDevice, writeAuditLog } from "@/lib/auth";
import { encryptString, generateDeviceKey, hashSecret } from "@/lib/crypto";
import { createSupabaseAdmin } from "@/lib/supabase/server";

export async function POST() {
  const device = await getPortalDevice();
  if (!device) {
    return NextResponse.json({ error: "Session expirée." }, { status: 401 });
  }

  const newKey = generateDeviceKey();
  const enc = encryptString(newKey);
  const hash = hashSecret(newKey);

  const admin = createSupabaseAdmin();
  const { error } = await admin
    .from("devices")
    .update({
      device_key_hash: hash,
      device_key_enc: enc.enc,
      device_key_iv: enc.iv,
      device_key_tag: enc.tag,
    })
    .eq("id", device.id);

  if (error) {
    return NextResponse.json(
      { error: "Impossible de régénérer la Device Key." },
      { status: 500 }
    );
  }

  await writeAuditLog({
    actorRole: "b2c_device",
    action: "portal.key.regenerate",
    targetType: "device",
    targetId: device.id,
    metadata: { mac: device.mac_address },
  });

  return NextResponse.json({ device_key: newKey });
}

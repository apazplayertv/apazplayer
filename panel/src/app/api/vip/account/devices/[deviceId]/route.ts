import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccountLinkForDevice, setDeviceSyncEnabled, unlinkDeviceFromAccount } from "@/lib/account-sync";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { resolveVipSessionAndDevice } from "@/lib/vip-device";

export const runtime = "nodejs";

const PatchDeviceSchema = z.object({
  sync_enabled: z.boolean().optional(),
  label: z.string().trim().min(1).max(48).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ deviceId: string }> }
) {
  const { session, device } = await resolveVipSessionAndDevice();
  if (!session || !device) {
    return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  }

  const { deviceId } = await context.params;
  if (!deviceId) {
    return NextResponse.json({ error: "Appareil introuvable." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }

  const parsed = PatchDeviceSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Paramètres invalides." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const link = await getAccountLinkForDevice(admin, device.id);
  if (!link) {
    return NextResponse.json({ error: "Aucun compte synchronisé trouvé." }, { status: 404 });
  }

  if (typeof parsed.data.sync_enabled === "boolean") {
    const ok = await setDeviceSyncEnabled(admin, link.account_id, deviceId, parsed.data.sync_enabled);
    if (!ok) {
      return NextResponse.json({ error: "Impossible de modifier la synchronisation." }, { status: 500 });
    }
  }

  if (typeof parsed.data.label === "string") {
    const { error } = await admin
      .from("account_devices")
      .update({ label: parsed.data.label })
      .eq("account_id", link.account_id)
      .eq("device_id", deviceId);
    if (error) {
      return NextResponse.json({ error: "Impossible de renommer l'appareil." }, { status: 500 });
    }
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ deviceId: string }> }
) {
  const { session, device } = await resolveVipSessionAndDevice();
  if (!session || !device) {
    return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  }

  const { deviceId } = await context.params;
  if (!deviceId) {
    return NextResponse.json({ error: "Appareil introuvable." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const link = await getAccountLinkForDevice(admin, device.id);
  if (!link) {
    return NextResponse.json({ error: "Aucun compte synchronisé trouvé." }, { status: 404 });
  }

  const ok = await unlinkDeviceFromAccount(admin, link.account_id, deviceId);
  if (!ok) {
    return NextResponse.json({ error: "Impossible de délier cet appareil." }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}

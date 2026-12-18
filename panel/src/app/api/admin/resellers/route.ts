import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePanelUser, writeAuditLog } from "@/lib/auth";
import { getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdmin } from "@/lib/supabase/server";

const AdminResellerActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create"),
    email: z.string().trim().email(),
    display_name: z.string().trim().min(2).max(80),
    password: z.string().min(8).max(128),
    role: z.enum(["reseller", "sub_reseller", "super_admin"]).default("reseller"),
    initial_credits: z.number().int().min(0).max(100000).default(0),
    notes: z.string().max(250).default(""),
  }),
  z.object({
    action: z.literal("adjust_credits"),
    reseller_id: z.string().uuid(),
    delta: z.number().int().refine((n) => n !== 0),
    note: z.string().max(160).default("Ajustement manuel administrateur"),
  }),
  z.object({
    action: z.literal("toggle_suspend"),
    reseller_id: z.string().uuid(),
    is_suspended: z.boolean(),
  }),
]);

export async function POST(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { profile } = auth;
  const ip = getClientIp(request);

  let body: z.infer<typeof AdminResellerActionSchema>;
  try {
    body = AdminResellerActionSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Paramètres revendeur invalides." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();

  if (body.action === "create") {
    const { data: created, error: authErr } = await admin.auth.admin.createUser({
      email: body.email.toLowerCase(),
      password: body.password,
      email_confirm: true,
    });
    if (authErr || !created.user) {
      return NextResponse.json(
        { error: authErr?.message || "Impossible de créer l'utilisateur." },
        { status: 400 }
      );
    }
    const uid = created.user.id;
    const { error: profErr } = await admin.from("profiles").insert({
      id: uid,
      email: body.email.toLowerCase(),
      display_name: body.display_name,
      role: body.role,
      credits_balance: 0,
      notes: body.notes,
    });
    if (profErr) {
      await admin.auth.admin.deleteUser(uid);
      return NextResponse.json({ error: "Erreur création profil." }, { status: 500 });
    }
    if (body.initial_credits > 0) {
      await admin.rpc("rpc_adjust_credits", {
        p_actor_id: profile.id,
        p_target_reseller_id: uid,
        p_delta: body.initial_credits,
        p_reason: "admin_grant",
        p_note: "Crédits initiaux à la création du compte",
      });
    }
    await writeAuditLog({
      actorId: profile.id,
      actorRole: "super_admin",
      action: "admin.reseller.create",
      targetType: "profile",
      targetId: uid,
      metadata: { email: body.email, role: body.role, initial_credits: body.initial_credits },
      ipAddress: ip,
    });
    return NextResponse.json({ ok: true, id: uid }, { status: 201 });
  }

  if (body.action === "adjust_credits") {
    const { data, error } = await admin.rpc("rpc_adjust_credits", {
      p_actor_id: profile.id,
      p_target_reseller_id: body.reseller_id,
      p_delta: body.delta,
      p_reason: body.delta > 0 ? "admin_grant" : "admin_debit",
      p_note: body.note,
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    await writeAuditLog({
      actorId: profile.id,
      actorRole: "super_admin",
      action: "admin.reseller.adjust_credits",
      targetType: "profile",
      targetId: body.reseller_id,
      metadata: { delta: body.delta, note: body.note },
      ipAddress: ip,
    });
    return NextResponse.json({ ok: true, result: data });
  }

  if (body.action === "toggle_suspend") {
    if (body.reseller_id === profile.id) {
      return NextResponse.json(
        { error: "Impossible de suspendre votre propre compte." },
        { status: 400 }
      );
    }
    await admin
      .from("profiles")
      .update({ is_suspended: body.is_suspended })
      .eq("id", body.reseller_id);
    await writeAuditLog({
      actorId: profile.id,
      actorRole: "super_admin",
      action: body.is_suspended ? "admin.reseller.suspend" : "admin.reseller.unsuspend",
      targetType: "profile",
      targetId: body.reseller_id,
      ipAddress: ip,
    });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Action inconnue." }, { status: 400 });
}

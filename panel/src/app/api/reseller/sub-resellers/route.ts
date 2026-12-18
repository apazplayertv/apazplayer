import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePanelUser, writeAuditLog } from "@/lib/auth";
import { createSupabaseAdmin } from "@/lib/supabase/server";

const CreateSubSchema = z.object({
  email: z.string().trim().email(),
  display_name: z.string().trim().min(2).max(80),
  password: z.string().min(8).max(128),
  initial_credits: z.number().int().min(0).max(10000).default(0),
});

const ToggleSubSchema = z.object({
  sub_reseller_id: z.string().uuid(),
  is_suspended: z.boolean(),
});

export async function POST(request: Request) {
  const auth = await requirePanelUser(["reseller", "super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { profile } = auth;

  let body: z.infer<typeof CreateSubSchema>;
  try {
    body = CreateSubSchema.parse(await request.json());
  } catch {
    return NextResponse.json(
      { error: "Informations sous-revendeur invalides (mot de passe 8 car. min)." },
      { status: 400 }
    );
  }

  if (body.initial_credits > profile.credits_balance && profile.role !== "super_admin") {
    return NextResponse.json(
      { error: `Solde insuffisant pour transférer ${body.initial_credits} crédits.` },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdmin();
  const { data: createdAuth, error: authErr } = await admin.auth.admin.createUser({
    email: body.email.toLowerCase(),
    password: body.password,
    email_confirm: true,
  });

  if (authErr || !createdAuth.user) {
    return NextResponse.json(
      { error: authErr?.message || "Impossible de créer ce compte sous-revendeur." },
      { status: 400 }
    );
  }

  const newUserId = createdAuth.user.id;
  const { error: profErr } = await admin.from("profiles").insert({
    id: newUserId,
    email: body.email.toLowerCase(),
    display_name: body.display_name,
    role: "sub_reseller",
    parent_id: profile.id,
    credits_balance: 0,
  });

  if (profErr) {
    await admin.auth.admin.deleteUser(newUserId);
    return NextResponse.json(
      { error: "Erreur lors de la création du profil." },
      { status: 500 }
    );
  }

  if (body.initial_credits > 0) {
    const { error: transferErr } = await admin.rpc("rpc_transfer_credits", {
      p_from_reseller: profile.id,
      p_to_sub_reseller: newUserId,
      p_amount: body.initial_credits,
      p_note: "Dotation initiale sous-revendeur",
    });
    if (transferErr) {
      return NextResponse.json(
        { error: `Compte créé mais transfert de crédits échoué : ${transferErr.message}` },
        { status: 400 }
      );
    }
  }

  await writeAuditLog({
    actorId: profile.id,
    actorRole: profile.role,
    action: "reseller.sub_reseller.create",
    targetType: "profile",
    targetId: newUserId,
    metadata: { email: body.email, initial_credits: body.initial_credits },
  });

  return NextResponse.json({ ok: true, sub_reseller_id: newUserId }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await requirePanelUser(["reseller", "super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const { profile } = auth;

  let body: z.infer<typeof ToggleSubSchema>;
  try {
    body = ToggleSubSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Paramètres invalides." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const query = admin
    .from("profiles")
    .update({ is_suspended: body.is_suspended })
    .eq("id", body.sub_reseller_id);

  if (profile.role !== "super_admin") {
    query.eq("parent_id", profile.id);
  }

  const { error } = await query;
  if (error) {
    return NextResponse.json({ error: "Impossible de modifier ce sous-revendeur." }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}

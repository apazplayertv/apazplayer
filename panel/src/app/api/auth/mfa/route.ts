import { NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedProfile, getSessionMfaStatus, writeAuditLog } from "@/lib/auth";
import { getRequestGeoMeta } from "@/lib/rate-limit";
import { createSupabaseAdmin, createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase/server";

export const runtime = "nodejs";

const MfaActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("enroll"),
    friendly_name: z.string().trim().min(1).max(60).optional(),
  }),
  z.object({
    action: z.literal("verify"),
    factor_id: z.string().min(1).max(128),
    code: z.string().trim().regex(/^\d{6}$/, "Le code doit contenir exactement 6 chiffres."),
  }),
  z.object({
    action: z.literal("unenroll"),
    factor_id: z.string().min(1).max(128),
  }),
]);

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Service non configuré." }, { status: 503 });
  }

  const profile = await getAuthenticatedProfile();
  if (!profile || profile.is_suspended) {
    return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  }

  const supabase = await createSupabaseServerClient();
  const [mfa, factorsRes] = await Promise.all([
    getSessionMfaStatus(),
    supabase.auth.mfa.listFactors(),
  ]);

  const verifiedTotp = (factorsRes.data?.totp || []).filter((f) => f.status === "verified");

  return NextResponse.json({
    enabled: mfa.enabled,
    required: mfa.required,
    current_level: mfa.currentLevel,
    next_level: mfa.nextLevel,
    factors: verifiedTotp.map((f) => ({
      id: f.id,
      friendly_name: f.friendly_name || "Authenticator",
      created_at: f.created_at,
    })),
  });
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Service non configuré." }, { status: 503 });
  }

  const profile = await getAuthenticatedProfile();
  if (!profile || profile.is_suspended) {
    return NextResponse.json({ error: "Authentification requise." }, { status: 401 });
  }

  let body: z.infer<typeof MfaActionSchema>;
  try {
    body = MfaActionSchema.parse(await request.json());
  } catch (err) {
    const msg =
      err instanceof z.ZodError
        ? err.issues[0]?.message || "Requête invalide."
        : "Requête invalide.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const admin = createSupabaseAdmin();
  const meta = getRequestGeoMeta(request);

  if (body.action === "enroll") {
    // Si 2FA est déjà activée, il faut être en aal2 pour ajouter un autre facteur
    const currentMfa = await getSessionMfaStatus();
    if (currentMfa.required) {
      return NextResponse.json(
        { error: "Veuillez d'abord valider votre code 2FA actuel." },
        { status: 403 }
      );
    }

    // Nettoyer les éventuels facteurs non vérifiés précédents pour éviter les doublons
    const { data: existingFactors } = await supabase.auth.mfa.listFactors();
    const unverified = (existingFactors?.all || []).filter(
      (f) => f.factor_type === "totp" && f.status === "unverified"
    );
    for (const f of unverified) {
      await supabase.auth.mfa.unenroll({ factorId: f.id }).catch(() => {});
    }

    const isSuperAdmin = profile.role === "super_admin";
    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      issuer: isSuperAdmin ? "ApazPlayer Admin" : "ApazPlayer Revendeur",
      friendlyName:
        body.friendly_name ||
        (isSuperAdmin ? "ApazPlayer Admin 2FA" : "ApazPlayer Revendeur 2FA"),
    });

    if (error || !data) {
      return NextResponse.json(
        { error: error?.message || "Impossible d'initialiser la 2FA." },
        { status: 400 }
      );
    }

    return NextResponse.json({
      factor_id: data.id,
      qr_code: data.totp.qr_code,
      secret: data.totp.secret,
      uri: data.totp.uri,
    });
  }

  if (body.action === "verify") {
    const mfaKey = `mfa:${profile.id}`;
    const { data: lockRaw } = await admin.rpc("rpc_check_login_lockout", {
      p_ip: meta.ip,
      p_email: mfaKey,
    });
    if (lockRaw && !lockRaw.allowed) {
      const retrySec = Number(lockRaw.retry_after_sec || 900);
      return NextResponse.json(
        {
          error: `Trop de codes 2FA incorrects. Réessayez dans ${Math.max(1, Math.ceil(retrySec / 60))} minute(s).`,
          retry_after_sec: retrySec,
        },
        { status: 429, headers: { "Retry-After": String(retrySec) } }
      );
    }

    const { error } = await supabase.auth.mfa.challengeAndVerify({
      factorId: body.factor_id,
      code: body.code,
    });

    if (error) {
      await admin.rpc("rpc_record_login_failure", {
        p_ip: meta.ip,
        p_email: mfaKey,
        p_user_agent: meta.userAgent,
        p_country: meta.country,
      });
      await writeAuditLog({
        actorId: profile.id,
        actorRole: profile.role,
        action: "auth.mfa_failed",
        targetType: "profile",
        targetId: profile.id,
        metadata: {
          email: profile.email,
          country: meta.country,
          user_agent: meta.userAgent,
        },
        ipAddress: meta.ip,
      });
      return NextResponse.json(
        { error: "Code 2FA invalide ou expiré." },
        { status: 401 }
      );
    }

    await admin.rpc("rpc_clear_login_failures", {
      p_ip: meta.ip,
      p_email: mfaKey,
    });

    await writeAuditLog({
      actorId: profile.id,
      actorRole: profile.role,
      action: "auth.mfa_verified",
      targetType: "profile",
      targetId: profile.id,
      metadata: {
        email: profile.email,
        country: meta.country,
        user_agent: meta.userAgent,
      },
      ipAddress: meta.ip,
    });

    return NextResponse.json({ ok: true, role: profile.role });
  }

  if (body.action === "unenroll") {
    const currentMfa = await getSessionMfaStatus();
    if (currentMfa.required) {
      return NextResponse.json(
        { error: "Vérification 2FA (aal2) requise pour désactiver ce facteur." },
        { status: 403 }
      );
    }

    const { error } = await supabase.auth.mfa.unenroll({ factorId: body.factor_id });
    if (error) {
      return NextResponse.json(
        { error: error.message || "Impossible de désactiver la 2FA." },
        { status: 400 }
      );
    }

    await writeAuditLog({
      actorId: profile.id,
      actorRole: profile.role,
      action: "auth.mfa_disabled",
      targetType: "profile",
      targetId: profile.id,
      metadata: { email: profile.email, factor_id: body.factor_id },
      ipAddress: meta.ip,
    });

    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Action inconnue." }, { status: 400 });
}

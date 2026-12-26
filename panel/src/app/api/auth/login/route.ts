import { NextResponse } from "next/server";
import { z } from "zod";
import { writeAuditLog } from "@/lib/auth";
import { enforceIpGuard } from "@/lib/ip-guard";
import { getMailConfig, sendSupportEmail } from "@/lib/mail";
import { checkRateLimit, getRequestGeoMeta } from "@/lib/rate-limit";
import { createSupabaseAdmin, createSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase/server";

export const runtime = "nodejs";

const LoginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(256),
  space: z.enum(["admin", "reseller"]).nullable().optional(),
  captcha_token: z.string().max(4096).optional(),
});

interface LockoutCheckResult {
  allowed: boolean;
  retry_after_sec: number;
  scope: string | null;
  failed_count: number;
  locked_until: string | null;
}

interface FailureRecordResult {
  email_failed_count: number;
  ip_failed_count: number;
  locked_until: string | null;
  retry_after_sec: number;
  newly_locked: boolean;
}

function formatRetryMessage(retryAfterSec: number): string {
  if (retryAfterSec >= 3600) {
    const hours = Math.ceil(retryAfterSec / 3600);
    return `Trop de tentatives échouées. Compte temporairement verrouillé pendant ${hours} heure${hours > 1 ? "s" : ""}.`;
  }
  const minutes = Math.max(1, Math.ceil(retryAfterSec / 60));
  return `Trop de tentatives échouées. Réessayez dans ${minutes} minute${minutes > 1 ? "s" : ""}.`;
}

async function notifyAdminBruteForce(params: {
  email: string;
  ip: string;
  country: string | null;
  city: string | null;
  userAgent: string | null;
  failedCount: number;
  retryAfterSec: number;
}) {
  if (!getMailConfig()) return;
  try {
    const admin = createSupabaseAdmin();
    const { data: profile } = await admin
      .from("profiles")
      .select("email, role, display_name")
      .ilike("email", params.email)
      .maybeSingle();

    if (!profile || profile.role !== "super_admin") return;

    const location = [params.city, params.country].filter(Boolean).join(", ") || "Localisation inconnue";
    const lockMin = Math.max(1, Math.ceil(params.retryAfterSec / 60));
    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://panel.apazplayer.com").replace(/\/+$/, "");

    await sendSupportEmail({
      to: profile.email,
      subject: `[Alerte Sécurité] ${params.failedCount} tentatives de connexion échouées sur votre compte Admin`,
      headline: "Tentatives de connexion bloquées",
      badge: "Alerte Sécurité",
      includeSignature: true,
      hidePlayerDisclaimer: true,
      ctaLabel: "Vérifier le journal d'audit",
      ctaUrl: `${appUrl}/admin`,
      text: [
        `Bonjour ${profile.display_name || "Admin"},`,
        "",
        `Le système anti-brute-force a détecté ${params.failedCount} tentatives de connexion consécutives échouées sur votre compte Super-Admin (${profile.email}).`,
        "",
        `• Adresse IP : ${params.ip}`,
        `• Localisation : ${location}`,
        `• Navigateur / Agent : ${params.userAgent || "Inconnu"}`,
        `• Verrouillage appliqué : ${lockMin} minute${lockMin > 1 ? "s" : ""}`,
        `• Date (UTC) : ${new Date().toISOString()}`,
        "",
        "Si vous n'êtes pas à l'origine de ces tentatives, assurez-vous que la double authentification (2FA) est activée sur votre compte Super-Admin.",
      ].join("\n"),
    });
  } catch (err) {
    console.error("[auth/login] admin security alert email failed:", err);
  }
}

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Service d'authentification non configuré." },
      { status: 503 }
    );
  }

  const meta = getRequestGeoMeta(request);

  // Filtrage IP automatisé (respecte l'allowlist admin si configurée)
  const guard = await enforceIpGuard(request, { source: "admin_login" });
  if (guard.blockedResponse) return guard.blockedResponse;

  // Pré-filtre rapide en mémoire contre les rafales sur une même instance
  const burst = checkRateLimit(`panel_login_burst:${meta.ip}`, 15, 60_000);
  if (!burst.allowed) {
    return NextResponse.json(
      { error: formatRetryMessage(burst.retryAfterSec), retry_after_sec: burst.retryAfterSec },
      { status: 429, headers: { "Retry-After": String(burst.retryAfterSec) } }
    );
  }

  let body: z.infer<typeof LoginSchema>;
  try {
    body = LoginSchema.parse(await request.json());
  } catch {
    return NextResponse.json(
      { error: "Veuillez saisir une adresse e-mail et un mot de passe valides." },
      { status: 400 }
    );
  }

  const email = body.email.toLowerCase();
  const admin = createSupabaseAdmin();

  // 1. Vérifier le verrouillage persistant Postgres (par IP et par e-mail)
  const { data: lockoutRaw, error: lockoutErr } = await admin.rpc("rpc_check_login_lockout", {
    p_ip: meta.ip,
    p_email: email,
  });

  if (!lockoutErr && lockoutRaw) {
    const lockout = lockoutRaw as LockoutCheckResult;
    if (!lockout.allowed) {
      await writeAuditLog({
        actorRole: "anonymous",
        action: "auth.login_blocked",
        targetType: "auth",
        targetId: email,
        metadata: {
          email,
          scope: lockout.scope,
          failed_count: lockout.failed_count,
          retry_after_sec: lockout.retry_after_sec,
          country: meta.country,
          city: meta.city,
          user_agent: meta.userAgent,
        },
        ipAddress: meta.ip,
      });
      return NextResponse.json(
        {
          error: formatRetryMessage(lockout.retry_after_sec),
          locked: true,
          retry_after_sec: lockout.retry_after_sec,
        },
        {
          status: 429,
          headers: { "Retry-After": String(lockout.retry_after_sec) },
        }
      );
    }
  }

  const turnstileEnabled = Boolean((process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "").trim());
  const captchaToken = (body.captcha_token || "").trim();
  if (turnstileEnabled && !captchaToken) {
    return NextResponse.json(
      { error: "Veuillez valider la vérification anti-robot avant de vous connecter." },
      { status: 400 }
    );
  }

  // 2. Authentification côté serveur via Supabase SSR (pose les cookies HttpOnly)
  const supabase = await createSupabaseServerClient();
  const { data: signInData, error: signInErr } = await supabase.auth.signInWithPassword({
    email,
    password: body.password,
    ...(captchaToken ? { options: { captchaToken } } : {}),
  });

  if (signInErr || !signInData.user) {
    const { data: recRaw } = await admin.rpc("rpc_record_login_failure", {
      p_ip: meta.ip,
      p_email: email,
      p_user_agent: meta.userAgent,
      p_country: meta.country,
    });
    const rec = (recRaw || {
      email_failed_count: 1,
      ip_failed_count: 1,
      locked_until: null,
      retry_after_sec: 0,
      newly_locked: false,
    }) as FailureRecordResult;

    await writeAuditLog({
      actorRole: "anonymous",
      action: "auth.login_failed",
      targetType: "auth",
      targetId: email,
      metadata: {
        email,
        email_failed_count: rec.email_failed_count,
        ip_failed_count: rec.ip_failed_count,
        locked_until: rec.locked_until,
        country: meta.country,
        city: meta.city,
        user_agent: meta.userAgent,
      },
      ipAddress: meta.ip,
    });

    // Alerte e-mail au super_admin aux paliers de verrouillage (5, 8, 12 échecs)
    if ([5, 8, 12].includes(rec.email_failed_count)) {
      void notifyAdminBruteForce({
        email,
        ip: meta.ip,
        country: meta.country,
        city: meta.city,
        userAgent: meta.userAgent,
        failedCount: rec.email_failed_count,
        retryAfterSec: rec.retry_after_sec || 900,
      });
    }

    // Délai progressif anti-brute-force (250 ms -> 1500 ms)
    const delayMs = Math.min(1500, Math.max(250, rec.email_failed_count * 250));
    await new Promise((r) => setTimeout(r, delayMs));

    if (rec.newly_locked && rec.retry_after_sec > 0) {
      return NextResponse.json(
        {
          error: formatRetryMessage(rec.retry_after_sec),
          locked: true,
          retry_after_sec: rec.retry_after_sec,
        },
        {
          status: 429,
          headers: { "Retry-After": String(rec.retry_after_sec) },
        }
      );
    }

    return NextResponse.json(
      { error: "Identifiants incorrects." },
      { status: 401 }
    );
  }

  // 3. Vérifier le profil (sans fuiter l'état suspendu, et en détruisant la session si invalide)
  const { data: profile } = await admin
    .from("profiles")
    .select("id, email, role, display_name, is_suspended")
    .eq("id", signInData.user.id)
    .maybeSingle();

  if (!profile || profile.is_suspended) {
    await supabase.auth.signOut().catch(() => {});
    await writeAuditLog({
      actorId: signInData.user.id,
      actorRole: profile?.role || "anonymous",
      action: "auth.login_rejected",
      targetType: "profile",
      targetId: signInData.user.id,
      metadata: {
        email,
        reason: !profile ? "missing_profile" : "suspended",
        country: meta.country,
        city: meta.city,
        user_agent: meta.userAgent,
      },
      ipAddress: meta.ip,
    });
    return NextResponse.json(
      { error: "Identifiants incorrects ou accès refusé." },
      { status: 401 }
    );
  }

  // 4. Connexion mot de passe validée : réinitialiser le compteur d'échecs e-mail
  await admin.rpc("rpc_clear_login_failures", {
    p_ip: meta.ip,
    p_email: email,
  });

  // 5. Vérifier si la 2FA (MFA TOTP) est active sur ce compte
  const { data: aalData } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel(
    signInData.session?.access_token
  );
  if (aalData && aalData.nextLevel === "aal2" && aalData.currentLevel !== "aal2") {
    const { data: factorsData } = await supabase.auth.mfa.listFactors();
    const verifiedTotp = factorsData?.totp?.find((f) => f.status === "verified");
    if (verifiedTotp) {
      await writeAuditLog({
        actorId: profile.id,
        actorRole: profile.role,
        action: "auth.login_mfa_challenge",
        targetType: "profile",
        targetId: profile.id,
        metadata: {
          email,
          country: meta.country,
          city: meta.city,
          user_agent: meta.userAgent,
        },
        ipAddress: meta.ip,
      });
      return NextResponse.json({
        ok: true,
        mfa_required: true,
        factor_id: verifiedTotp.id,
        role: profile.role,
      });
    }
  }

  await writeAuditLog({
    actorId: profile.id,
    actorRole: profile.role,
    action: "auth.login_success",
    targetType: "profile",
    targetId: profile.id,
    metadata: {
      email,
      country: meta.country,
      city: meta.city,
      user_agent: meta.userAgent,
    },
    ipAddress: meta.ip,
  });

  return NextResponse.json({
    ok: true,
    mfa_required: false,
    role: profile.role,
  });
}

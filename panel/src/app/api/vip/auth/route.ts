import { NextResponse } from "next/server";
import { getAuthenticatedProfile, writeAuditLog } from "@/lib/auth";
import { decryptString } from "@/lib/crypto";
import { enforceIpGuard } from "@/lib/ip-guard";
import { checkRateLimitShared, getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdmin, isSupabaseConfigured } from "@/lib/supabase/server";
import { isMissingVipMfaTable, verifyTotpCode } from "@/lib/totp";
import { verifyTurnstileToken } from "@/lib/turnstile";
import {
  clearVipSessionCookie,
  hasValidVipSession,
  setVipSessionCookie,
  verifyVipCredential,
} from "@/lib/vip-auth";

export const runtime = "nodejs";

function getPaymentCapabilities() {
  return {
    stripe: false,
    paypal_me: false,
    paypal_me_handle: "",
  };
}

export async function GET() {
  const authenticated = await hasValidVipSession();
  return NextResponse.json({
    authenticated,
    payment_methods: authenticated ? getPaymentCapabilities() : null,
  });
}

function detectWebDeviceType(ua: string): "mobile" | "tablet" | "desktop" {
  const s = ua.toLowerCase();
  if (/ipad|tablet|playbook|silk/.test(s) || (/android/.test(s) && !/mobile/.test(s))) {
    return "tablet";
  }
  if (/iphone|ipod|android.*mobile|windows phone|blackberry|mobile/.test(s)) {
    return "mobile";
  }
  return "desktop";
}

function getRequestContextMeta(request: Request) {
  const ua = (request.headers.get("user-agent") || "").slice(0, 220);
  const rawCountry = (request.headers.get("x-vercel-ip-country") || "").trim().toUpperCase();
  const rawCity = (request.headers.get("x-vercel-ip-city") || "").trim();
  let city: string | null = null;
  if (rawCity) {
    try {
      city = decodeURIComponent(rawCity).slice(0, 80);
    } catch {
      city = rawCity.slice(0, 80);
    }
  }
  return {
    country: /^[A-Z]{2}$/.test(rawCountry) ? rawCountry : null,
    city,
    device_type: ua ? detectWebDeviceType(ua) : "desktop",
    user_agent: ua || null,
  };
}

export async function POST(request: Request) {
  const guard = await enforceIpGuard(request, { source: "vip_auth" });
  if (guard.blockedResponse) return guard.blockedResponse;

  const ip = getClientIp(request);
  const rl = await checkRateLimitShared(`vip:auth:${ip}`, 12, 15 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Trop de tentatives. Réessayez dans quelques minutes." },
      { status: 429 }
    );
  }

  let body: {
    password?: string;
    code?: string;
    totp_code?: string;
    captcha_token?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }

  // Cloudflare Turnstile server-side anti-bot verification
  const captchaCheck = await verifyTurnstileToken(body.captcha_token || "", ip);
  if (!captchaCheck.ok) {
    return NextResponse.json({ error: captchaCheck.error }, { status: 400 });
  }

  const candidate = String(body.password || body.code || "").trim();
  const totpCode = String(body.totp_code || "").replace(/\s+/g, "");
  const check = await verifyVipCredential(candidate);
  if (!check.ok) {
    const messages: Record<typeof check.reason, string> = {
      invalid: "Code d'accès ou mot de passe incorrect.",
      revoked: "Ce code d'accès a été révoqué.",
      expired: "Ce code d'accès a expiré. Demandez-en un nouveau.",
      max_uses: "Ce code d'accès a atteint sa limite d'utilisation.",
    };
    return NextResponse.json({ error: messages[check.reason] }, { status: 401 });
  }

  let mfaVerified = false;
  if (check.source === "device_code" && isSupabaseConfigured()) {
    try {
      const admin = createSupabaseAdmin();
      const { data: mfaRow, error: mfaErr } = await admin
        .from("vip_device_mfa")
        .select("secret_enc, secret_iv, secret_tag, enabled")
        .eq("device_id", check.deviceId)
        .maybeSingle();

      if (mfaErr && !isMissingVipMfaTable(mfaErr)) {
        console.error("[vip/auth] MFA lookup error:", mfaErr.message);
        return NextResponse.json(
          { error: "Service de vérification 2FA temporairement indisponible. Réessayez." },
          { status: 503 }
        );
      }

      if (mfaRow?.enabled) {
        if (!totpCode) {
          return NextResponse.json({
            authenticated: false,
            mfa_required: true,
            code_hint: check.code,
          });
        }
        const mfaIpRl = await checkRateLimitShared(`vip:mfa:ip:${ip}`, 8, 15 * 60_000);
        const mfaDevRl = await checkRateLimitShared(`vip:mfa:dev:${check.deviceId}`, 10, 15 * 60_000);
        if (!mfaIpRl.allowed || !mfaDevRl.allowed) {
          return NextResponse.json(
            {
              error: "Trop de tentatives 2FA. Réessayez dans quelques minutes.",
              mfa_required: true,
            },
            { status: 429 }
          );
        }
        const secret = decryptString(mfaRow.secret_enc, mfaRow.secret_iv, mfaRow.secret_tag);
        if (!verifyTotpCode(secret, totpCode)) {
          return NextResponse.json(
            {
              error: "Code Google Authenticator incorrect ou expiré.",
              mfa_required: true,
            },
            { status: 401 }
          );
        }
        mfaVerified = true;
      }
    } catch (err) {
      console.error("[vip/auth] MFA check error:", err);
      return NextResponse.json(
        { error: "Erreur de vérification 2FA. Réessayez dans un instant." },
        { status: 503 }
      );
    }
  }

  const reqMeta = getRequestContextMeta(request);

  let isAdminPreview = false;
  try {
    const adminProfile = await getAuthenticatedProfile();
    if (adminProfile?.role === "super_admin") {
      isAdminPreview = true;
    }
  } catch {
    // Never block client login if admin session check fails
  }

  if (check.source === "device_code") {
    await writeAuditLog({
      actorRole: "device",
      action: "vip.member_login",
      targetType: "device",
      targetId: check.deviceId,
      metadata: {
        code: check.code,
        mac: check.macAddress,
        ...(mfaVerified ? { mfa_verified: true } : {}),
        ...(isAdminPreview ? { admin_preview: true } : {}),
        ...reqMeta,
      },
      ipAddress: ip,
    });
  } else if (check.source === "client_code") {
    await writeAuditLog({
      actorRole: "device",
      action: "vip.code_login",
      targetType: "vip_access_code",
      targetId: check.code,
      metadata: {
        code: check.code,
        label: check.label,
        ...reqMeta,
      },
      ipAddress: ip,
    });
  }

  await setVipSessionCookie(
    check.code,
    check.source === "device_code" ? check.macAddress : "",
    check.source === "device_code" ? check.deviceId : ""
  );
  return NextResponse.json({
    authenticated: true,
    mac_address: check.source === "device_code" ? check.macAddress : null,
    payment_methods: getPaymentCapabilities(),
  });
}

export async function DELETE() {
  await clearVipSessionCookie();
  return NextResponse.json({ authenticated: false });
}

import { NextResponse } from "next/server";
import { writeAuditLog } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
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
  const ip = getClientIp(request);
  const rl = checkRateLimit(`vip:auth:${ip}`, 12, 15 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Trop de tentatives. Réessayez dans quelques minutes." },
      { status: 429 }
    );
  }

  let body: { password?: string; code?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Requête invalide." }, { status: 400 });
  }

  const candidate = String(body.password || body.code || "").trim();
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

  const reqMeta = getRequestContextMeta(request);

  if (check.source === "device_code") {
    await writeAuditLog({
      actorRole: "device",
      action: "vip.member_login",
      targetType: "device",
      targetId: check.deviceId,
      metadata: {
        code: check.code,
        mac: check.macAddress,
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

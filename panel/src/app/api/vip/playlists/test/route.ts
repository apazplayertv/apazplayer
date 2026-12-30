import { NextResponse } from "next/server";
import { z } from "zod";
import { getAccountLinkForDevice } from "@/lib/account-sync";
import { decryptJson } from "@/lib/crypto";
import { testXtreamCredentials } from "@/lib/playlist-test";
import { checkRateLimitShared, getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import type { PlaylistPayload } from "@/lib/types";
import { resolveVipSessionAndDevice } from "@/lib/vip-device";

export const runtime = "nodejs";

const TestSchema = z.object({
  server: z.string().trim().min(4).max(1024),
  username: z.string().trim().min(1).max(255),
  password: z.string().max(255).optional().default(""),
  playlist_id: z.string().uuid().optional(),
});

function noStoreJson(body: unknown, status = 200, extraHeaders?: Record<string, string>) {
  return NextResponse.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store, private",
      ...extraHeaders,
    },
  });
}

export async function POST(request: Request) {
  const { session, device } = await resolveVipSessionAndDevice();
  if (!session) {
    return noStoreJson({ error: "Member access required.", error_code: "auth_required" }, 401);
  }
  if (!device) {
    return noStoreJson(
      { error: "No ApazPlayer device linked to this member code.", error_code: "device_not_found" },
      404
    );
  }

  // Distributed rate limit: per-device and per-IP to prevent abuse / SSRF scanning.
  const ip = getClientIp(request);
  const devLimit = await checkRateLimitShared(`vip_pl_test:dev:${device.id}`, 8, 60_000);
  if (!devLimit.allowed) {
    return noStoreJson(
      {
        ok: false,
        kind: "rate_limited",
        error: "Trop de tests en peu de temps. Patientez quelques secondes.",
        error_code: "rate_limited",
      },
      429,
      { "Retry-After": String(devLimit.retryAfterSec) }
    );
  }
  if (ip && ip !== "unknown") {
    const ipLimit = await checkRateLimitShared(`vip_pl_test:ip:${ip}`, 15, 60_000);
    if (!ipLimit.allowed) {
      return noStoreJson(
        {
          ok: false,
          kind: "rate_limited",
          error: "Trop de tests depuis cette adresse. Patientez quelques secondes.",
          error_code: "rate_limited",
        },
        429,
        { "Retry-After": String(ipLimit.retryAfterSec) }
      );
    }
  }

  let body: z.infer<typeof TestSchema>;
  try {
    body = TestSchema.parse(await request.json());
  } catch {
    return noStoreJson(
      { ok: false, kind: "invalid_input", error: "Paramètres Xtream invalides." },
      400
    );
  }

  let passwordToUse = body.password;

  // When editing an existing Xtream playlist without retyping the password,
  // allow resolving the stored password strictly for this member's own unlocked playlist.
  if (!passwordToUse && body.playlist_id) {
    const admin = createSupabaseAdmin();
    let row: {
      payload_enc: string;
      payload_iv: string;
      payload_tag: string;
      is_locked_by_reseller: boolean;
    } | null = null;

    const { data: devRow } = await admin
      .from("device_playlists")
      .select("payload_enc, payload_iv, payload_tag, is_locked_by_reseller")
      .eq("id", body.playlist_id)
      .eq("device_id", device.id)
      .maybeSingle();

    if (devRow) {
      row = devRow;
    } else {
      try {
        const link = await getAccountLinkForDevice(admin, device.id);
        if (link && link.sync_enabled) {
          const { data: accRow } = await admin
            .from("account_playlists")
            .select("payload_enc, payload_iv, payload_tag, is_locked_by_reseller")
            .eq("id", body.playlist_id)
            .eq("account_id", link.account_id)
            .is("deleted_at", null)
            .maybeSingle();
          if (accRow) row = accRow;
        }
      } catch {
        row = null;
      }
    }

    if (!row || row.is_locked_by_reseller) {
      return noStoreJson(
        { ok: false, kind: "invalid_input", error: "Mot de passe requis pour tester." },
        400
      );
    }

    try {
      const decrypted = decryptJson<PlaylistPayload>(
        row.payload_enc,
        row.payload_iv,
        row.payload_tag
      );
      if (decrypted.type === "xtream") {
        // Only reuse the stored password if the server host & username match,
        // preventing credential exfiltration to an attacker-supplied server URL.
        const norm = (s: string) => s.trim().replace(/\/+$/, "").toLowerCase();
        if (
          norm(decrypted.server) === norm(body.server) &&
          decrypted.username.trim() === body.username.trim()
        ) {
          passwordToUse = decrypted.password;
        } else {
          return noStoreJson(
            {
              ok: false,
              kind: "invalid_input",
              error: "Saisissez le mot de passe pour tester un serveur différent.",
            },
            400
          );
        }
      }
    } catch {
      return noStoreJson(
        { ok: false, kind: "invalid_input", error: "Mot de passe requis pour tester." },
        400
      );
    }
  }

  if (!passwordToUse) {
    return noStoreJson(
      { ok: false, kind: "invalid_input", error: "Mot de passe requis pour tester." },
      400
    );
  }

  const result = await testXtreamCredentials({
    server: body.server,
    username: body.username,
    password: passwordToUse,
    userAgent: "ApazPlayer/VipTest",
  });

  return noStoreJson(result, result.kind === "invalid_input" ? 400 : 200);
}

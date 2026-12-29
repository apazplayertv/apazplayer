import { NextResponse } from "next/server";
import { z } from "zod";
import { requirePanelUser } from "@/lib/auth";

export const runtime = "nodejs";

const TestSchema = z.object({
  server: z.string().trim().min(4).max(1024),
  username: z.string().trim().min(1).max(255),
  password: z.string().min(1).max(255),
});

function isBlockedHostname(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local")) return true;
  if (h === "0.0.0.0" || h === "::1" || h.startsWith("127.")) return true;
  if (h.startsWith("10.") || h.startsWith("192.168.") || h.startsWith("169.254.")) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(h)) return true;
  return false;
}

export async function POST(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: z.infer<typeof TestSchema>;
  try {
    body = TestSchema.parse(await request.json());
  } catch {
    return NextResponse.json({ error: "Paramètres Xtream invalides." }, { status: 400 });
  }

  let base: URL;
  try {
    const raw = /^https?:\/\//i.test(body.server) ? body.server : `http://${body.server}`;
    base = new URL(raw);
  } catch {
    return NextResponse.json({ error: "URL serveur invalide." }, { status: 400 });
  }

  if (base.protocol !== "http:" && base.protocol !== "https:") {
    return NextResponse.json({ error: "Protocole http:// ou https:// requis." }, { status: 400 });
  }
  if (isBlockedHostname(base.hostname)) {
    return NextResponse.json({ error: "Hôte non autorisé." }, { status: 400 });
  }

  const cleanOrigin = `${base.origin}${base.pathname.replace(/\/+$/, "")}`;
  const testUrl = new URL(`${cleanOrigin}/player_api.php`);
  testUrl.searchParams.set("username", body.username);
  testUrl.searchParams.set("password", body.password);

  const startedAt = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  try {
    const resp = await fetch(testUrl.toString(), {
      method: "GET",
      signal: controller.signal,
      redirect: "follow",
      headers: {
        Accept: "application/json, text/plain, */*",
        "User-Agent": "ApazPlayer/PanelTest",
      },
    });
    const ms = Date.now() - startedAt;
    const text = await resp.text();
    const contentType = resp.headers.get("content-type") || "";

    if (!resp.ok) {
      return NextResponse.json({
        ok: false,
        ms,
        http_status: resp.status,
        error: `Le serveur a répondu HTTP ${resp.status}.`,
      });
    }

    const trimmed = text.trim();
    if (/^<!doctype\s+html|^<html/i.test(trimmed)) {
      return NextResponse.json({
        ok: false,
        ms,
        http_status: resp.status,
        content_type: contentType,
        error: "Ce serveur renvoie une page HTML (pas une API Xtream JSON).",
      });
    }

    let parsed: {
      user_info?: {
        auth?: number | string;
        status?: string;
        active_cons?: number | string;
        max_connections?: number | string;
        exp_date?: number | string | null;
      };
    };
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return NextResponse.json({
        ok: false,
        ms,
        http_status: resp.status,
        error: "Réponse invalide (JSON Xtream introuvable).",
      });
    }

    const info = parsed?.user_info;
    const authenticated = Number(info?.auth) === 1;
    const status = String(info?.status || "").trim() || "Unknown";
    const activeCons = info?.active_cons != null ? String(info.active_cons) : "?";
    const maxCons = info?.max_connections != null ? String(info.max_connections) : "?";
    const expUnix = info?.exp_date ? Number(info.exp_date) : null;
    const expIso =
      expUnix && Number.isFinite(expUnix) && expUnix > 0
        ? new Date(expUnix * 1000).toISOString()
        : null;

    return NextResponse.json({
      ok: authenticated && status.toLowerCase() === "active",
      authenticated,
      status,
      active_cons: activeCons,
      max_connections: maxCons,
      exp_date: expIso,
      ms,
      http_status: resp.status,
      error: !authenticated
        ? "Identifiants refusés par le serveur Xtream."
        : status.toLowerCase() !== "active"
          ? `Compte non actif (statut : ${status}).`
          : null,
    });
  } catch (err) {
    const ms = Date.now() - startedAt;
    const aborted = err instanceof Error && err.name === "AbortError";
    return NextResponse.json({
      ok: false,
      ms,
      error: aborted
        ? "Délai dépassé (> 8 s) — serveur trop lent ou injoignable."
        : "Impossible de joindre ce serveur Xtream.",
    });
  } finally {
    clearTimeout(timer);
  }
}

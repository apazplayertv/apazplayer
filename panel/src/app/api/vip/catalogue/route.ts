import fs from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { computeEffectiveLicense } from "@/lib/crypto";
import { hasDeviceClaimedFreeOffer, isDeviceLicensePaid } from "@/lib/free-offer";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { hasVipBoutiqueAccess } from "@/lib/vip-auth";
import { resolveVipSessionAndDevice } from "@/lib/vip-device";
import { isVipCatalogNetworkBlocked } from "@/lib/ip-guard";
import { isVipRegionBlocked } from "@/lib/vip-region";
import { getVipPassesVisibilityState } from "@/lib/vip-visibility";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_LANGS = new Set(["fr", "en", "es", "pt", "ar", "ja", "zh", "ru", "de", "it", "nl", "pl", "tr"]);
const CATALOGUES_ROOT = path.join(process.cwd(), "private", "catalogues");

interface PageMeta {
  page: number;
  width: number;
  height: number;
  bytes: number;
}

interface CatalogueManifestEntry {
  lang: string;
  downloadName: string;
  pdfBytes: number;
  pageCount: number;
  pages: PageMeta[];
}

type CatalogueManifest = Record<string, CatalogueManifestEntry>;

let cachedManifest: CatalogueManifest | null = null;

async function readManifest(): Promise<CatalogueManifest> {
  if (cachedManifest) return cachedManifest;
  const raw = await fs.readFile(path.join(CATALOGUES_ROOT, "manifest.json"), "utf8");
  const parsed = JSON.parse(raw) as CatalogueManifest;
  cachedManifest = parsed;
  return parsed;
}

function normalizeLang(raw: string | null): string {
  const candidate = String(raw || "fr").trim().toLowerCase().slice(0, 2);
  return ALLOWED_LANGS.has(candidate) ? candidate : "fr";
}

export async function GET(req: NextRequest) {
  const { session, device } = await resolveVipSessionAndDevice();
  if (!session) {
    return NextResponse.json({ error: "Accès membre requis." }, { status: 401 });
  }
  const vipVisibility = await getVipPassesVisibilityState();
  const catalogNetworkBlock = await isVipCatalogNetworkBlocked({
    request: req,
    sessionCode: session.code,
    source: "vip_catalogue",
  });
  if (
    isVipRegionBlocked({
      request: req,
      sessionCode: session.code,
      macAddress: session.macAddress,
      blockedCountries: vipVisibility.blocked_countries,
    }) ||
    catalogNetworkBlock.blocked
  ) {
    return NextResponse.json(
      { error: "Ce catalogue n'est pas disponible dans votre région." },
      { status: 403 }
    );
  }
  const vipPassesVisible = vipVisibility.visible;
  if (!vipPassesVisible) {
    return NextResponse.json(
      {
        error: "Les Pass VIP sont temporairement indisponibles.",
        error_code: "vip_passes_disabled",
      },
      { status: 403 }
    );
  }
  const effStatus = device ? computeEffectiveLicense(device, new Date()).status : null;
  const hasFreeOfferClaimed = hasDeviceClaimedFreeOffer({ note: device?.note });
  if (session.code !== "MASTER" && !isDeviceLicensePaid(effStatus) && !hasFreeOfferClaimed) {
    return NextResponse.json(
      {
        error: "Activez votre mois offert ou une Licence pour accéder au catalogue Pass VIP.",
        error_code: "license_required",
      },
      { status: 403 }
    );
  }

  // Authenticated member session + region block + rate limit protect the catalogue directly.

  // Rate limit catalogue access (stops scraping while remaining generous for real users)
  const ip = getClientIp(req);
  const rl = checkRateLimit(`vip-catalogue:${session.code}:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Trop de requêtes. Réessayez dans une minute." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const { searchParams } = new URL(req.url);
  const lang = normalizeLang(searchParams.get("lang"));
  const pageParam = searchParams.get("page");
  const downloadParam = searchParams.get("download");

  let manifest: CatalogueManifest;
  try {
    manifest = await readManifest();
  } catch (err) {
    console.error("[vip/catalogue] Failed to load manifest:", err);
    return NextResponse.json({ error: "Catalogue indisponible." }, { status: 503 });
  }

  const entry = manifest[lang] || manifest.fr;
  if (!entry) {
    return NextResponse.json({ error: "Catalogue introuvable." }, { status: 404 });
  }

  // 1. PDF download is intentionally disabled to keep catalogue assets inside the app
  if (downloadParam !== null) {
    return NextResponse.json(
      { error: "Le téléchargement du PDF est désactivé." },
      { status: 403 }
    );
  }

  // 2. Serve a specific WebP page
  if (pageParam !== null) {
    const pageNum = Number.parseInt(pageParam, 10);
    if (!Number.isInteger(pageNum) || pageNum < 1 || pageNum > entry.pageCount) {
      return NextResponse.json({ error: "Page invalide." }, { status: 400 });
    }
    const imgPath = path.join(CATALOGUES_ROOT, entry.lang, `page-${pageNum}.webp`);
    try {
      const buf = await fs.readFile(imgPath);
      return new NextResponse(buf, {
        status: 200,
        headers: {
          "Content-Type": "image/webp",
          "Content-Length": String(buf.byteLength),
          "Cache-Control": "private, max-age=300, must-revalidate",
          "X-Robots-Tag": "noindex, nofollow",
        },
      });
    } catch (err) {
      console.error("[vip/catalogue] WebP read failed:", err);
      return NextResponse.json({ error: "Page introuvable." }, { status: 404 });
    }
  }

  // 3. Return metadata manifest for this language (without PDF metadata)
  return NextResponse.json(
    {
      lang: entry.lang,
      pageCount: entry.pageCount,
      pages: entry.pages,
    },
    {
      status: 200,
      headers: {
        "Cache-Control": "private, max-age=0, must-revalidate",
        "X-Robots-Tag": "noindex, nofollow",
      },
    }
  );
}

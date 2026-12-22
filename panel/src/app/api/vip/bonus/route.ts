import { NextResponse } from "next/server";
import { getVipSession } from "@/lib/vip-auth";

export const runtime = "nodejs";

const RETIRED_MSG =
  "L'essai gratuit 24 h n'est plus proposé. Découvrez nos Passes VIP 3, 6 et 12 mois (0 € débité avant activation, garantie 14 jours).";

export async function GET() {
  const session = await getVipSession();
  if (!session) {
    return NextResponse.json({ error: "Accès membre requis." }, { status: 401 });
  }
  return NextResponse.json(
    { enabled: false, ended: true, claim: null },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function POST() {
  const session = await getVipSession();
  if (!session) {
    return NextResponse.json({ error: "Accès membre requis." }, { status: 401 });
  }
  return NextResponse.json({ error: RETIRED_MSG }, { status: 410 });
}

export async function PATCH() {
  const session = await getVipSession();
  if (!session) {
    return NextResponse.json({ error: "Accès membre requis." }, { status: 401 });
  }
  return NextResponse.json({ error: RETIRED_MSG }, { status: 410 });
}

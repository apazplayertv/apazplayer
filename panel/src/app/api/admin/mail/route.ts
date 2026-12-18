import { NextResponse } from "next/server";
import { requirePanelUser } from "@/lib/auth";
import { fetchInboxMessages } from "@/lib/mail";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const data = await fetchInboxMessages(30);
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message || "Erreur de connexion IMAP." },
      { status: 502 }
    );
  }
}

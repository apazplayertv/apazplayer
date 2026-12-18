import { NextResponse } from "next/server";
import { requirePanelUser } from "@/lib/auth";
import { sendSupportEmail } from "@/lib/mail";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: { to?: string; subject?: string; text?: string; inReplyTo?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }

  const to = String(body.to || "").trim();
  const subject = String(body.subject || "").trim().slice(0, 200);
  const text = String(body.text || "").trim().slice(0, 10_000);
  const inReplyTo = body.inReplyTo ? String(body.inReplyTo).trim() : undefined;

  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    return NextResponse.json({ error: "Destinataire invalide." }, { status: 400 });
  }
  if (!subject || !text) {
    return NextResponse.json({ error: "Objet et message requis." }, { status: 400 });
  }

  try {
    const res = await sendSupportEmail({ to, subject, text, inReplyTo, includeSignature: true });
    return NextResponse.json({ ok: true, messageId: res.messageId });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message || "Impossible d'envoyer l'e-mail." },
      { status: 502 }
    );
  }
}

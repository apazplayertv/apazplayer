import { NextResponse } from "next/server";
import { requirePanelUser } from "@/lib/auth";
import { sendSupportEmail, type MailLocale } from "@/lib/mail";

export const runtime = "nodejs";

const VALID_LOCALES = new Set<MailLocale>(["fr", "en", "es", "pt", "ar", "ja", "zh", "ru", "de", "it", "nl", "pl", "tr"]);

export async function POST(request: Request) {
  const auth = await requirePanelUser(["super_admin"]);
  if ("error" in auth) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  let body: { to?: string; subject?: string; text?: string; inReplyTo?: string; lang?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }

  const to = String(body.to || "").trim();
  const subject = String(body.subject || "").trim().slice(0, 200);
  const text = String(body.text || "").trim().slice(0, 10_000);
  const inReplyTo = body.inReplyTo ? String(body.inReplyTo).trim() : undefined;
  const rawLang = typeof body.lang === "string" ? (body.lang.trim().toLowerCase() as MailLocale) : undefined;
  const lang = rawLang && VALID_LOCALES.has(rawLang) ? rawLang : undefined;

  if (!to || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    return NextResponse.json({ error: "Destinataire invalide." }, { status: 400 });
  }
  if (!subject || !text) {
    return NextResponse.json({ error: "Objet et message requis." }, { status: 400 });
  }

  try {
    const res = await sendSupportEmail({ to, subject, text, inReplyTo, includeSignature: true, lang });
    return NextResponse.json({ ok: true, messageId: res.messageId });
  } catch (err) {
    return NextResponse.json(
      { error: (err as Error).message || "Impossible d'envoyer l'e-mail." },
      { status: 502 }
    );
  }
}

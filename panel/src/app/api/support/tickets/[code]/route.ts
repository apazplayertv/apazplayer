import { NextResponse } from "next/server";
import { verifySecret } from "@/lib/crypto";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import { sendAdminTelegramAlert } from "@/lib/telegram";
import { translateToFrenchIfNeeded } from "@/lib/telegram-translate";

export async function GET(
  request: Request,
  context: { params: Promise<{ code: string }> }
) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`support:get:${ip}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Trop de requêtes. Patientez un instant." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const { code } = await context.params;
  const url = new URL(request.url);
  const token = (url.searchParams.get("token") || "").trim();
  if (!code || !token) {
    return NextResponse.json({ error: "Code ou jeton manquant." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const { data: ticket, error } = await admin
    .from("support_tickets")
    .select(
      "id, ticket_code, access_token_hash, email, mac_address, platform, category, subject, status, unread_by_user, created_at, updated_at"
    )
    .eq("ticket_code", code.trim().toUpperCase())
    .maybeSingle();

  if (error || !ticket || !verifySecret(token, ticket.access_token_hash)) {
    return NextResponse.json({ error: "Ticket introuvable ou accès refusé." }, { status: 404 });
  }

  const { data: messages } = await admin
    .from("support_messages")
    .select("id, sender, body, created_at")
    .eq("ticket_id", ticket.id)
    .order("created_at", { ascending: true });

  if (ticket.unread_by_user) {
    await admin
      .from("support_tickets")
      .update({ unread_by_user: false })
      .eq("id", ticket.id);
  }

  const { access_token_hash: _hidden, ...safeTicket } = ticket;
  void _hidden;

  return NextResponse.json({
    ticket: { ...safeTicket, unread_by_user: false },
    messages: messages || [],
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ code: string }> }
) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`support:reply:${ip}`, 30, 15 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Trop de messages envoyés. Patientez." }, { status: 429 });
  }

  const { code } = await context.params;
  let payload: { token?: string; body?: string };
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }

  const token = String(payload.token || "").trim();
  const body = String(payload.body || "").trim().slice(0, 4000);
  if (!token || body.length < 1) {
    return NextResponse.json({ error: "Message vide ou jeton manquant." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const { data: ticket } = await admin
    .from("support_tickets")
    .select("id, ticket_code, email, subject, access_token_hash, status")
    .eq("ticket_code", code.trim().toUpperCase())
    .maybeSingle();

  if (!ticket || !verifySecret(token, ticket.access_token_hash)) {
    return NextResponse.json({ error: "Ticket introuvable ou accès refusé." }, { status: 404 });
  }

  const { data: msg, error } = await admin
    .from("support_messages")
    .insert({
      ticket_id: ticket.id,
      sender: "user",
      body,
    })
    .select("id, sender, body, created_at")
    .single();

  if (error || !msg) {
    return NextResponse.json({ error: "Impossible d'envoyer le message." }, { status: 500 });
  }

  await admin
    .from("support_tickets")
    .update({
      status: ticket.status === "resolved" ? "open" : ticket.status,
      unread_by_admin: true,
      updated_at: new Date().toISOString(),
    })
    .eq("id", ticket.id);

  const preview = body.length > 280 ? `${body.slice(0, 277)}...` : body;
  const tr = await translateToFrenchIfNeeded(body);
  const msgLines =
    !tr.isFrench && tr.frenchText
      ? [
          `🌐 Langue : ${tr.detectedLang.toUpperCase()} (traduit auto)`,
          `🇫🇷 ${tr.frenchText.length > 350 ? `${tr.frenchText.slice(0, 347)}...` : tr.frenchText}`,
          `Original : ${preview}`,
        ]
      : [preview];

  await sendAdminTelegramAlert({
    title: `💬 RÉPONSE CLIENT · ${ticket.ticket_code || code.trim().toUpperCase()}`,
    lines: [
      ticket.email ? `E-mail : ${ticket.email}` : null,
      ticket.subject ? `Objet : ${ticket.subject}` : null,
      "",
      ...msgLines,
    ],
    ctaLabel: "Répondre dans le panel Admin",
    ctaUrl: "https://panel.apazplayer.com/admin",
    silent: false,
  }).catch((err) => {
    console.error("[support/tickets/[code]] telegram alert failed:", err);
  });

  return NextResponse.json({ message: msg }, { status: 201 });
}

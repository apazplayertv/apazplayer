import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { hashSecret, isValidMac, normalizeMac } from "@/lib/crypto";
import { enforceIpGuard } from "@/lib/ip-guard";
import { getMailConfig, sendSupportEmail } from "@/lib/mail";
import { resolveTicketEmailLocale, TICKET_CREATED_COPY } from "@/lib/support-email-i18n";
import { normalizeMailLocale } from "@/lib/welcome-email";
import { sendAdminTelegramAlert } from "@/lib/telegram";
import { translateToFrenchIfNeeded } from "@/lib/telegram-translate";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { createSupabaseAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";

const ALLOWED_CATEGORIES = new Set(["activation", "payment", "bug", "suggestion", "support"]);
const ALLOWED_PLATFORMS = new Set([
  "windows",
  "macos",
  "android",
  "android_tv",
  "ps5",
  "tizen",
  "webos",
  "other",
]);

function generateTicketCode(): string {
  const num = crypto.randomInt(10000, 99999);
  return `TKT-${num}`;
}

export async function POST(request: Request) {
  const guard = await enforceIpGuard(request, { source: "support_ticket" });
  if (guard.blockedResponse) return guard.blockedResponse;

  const ip = getClientIp(request);
  const rl = checkRateLimit(`support:create:${ip}`, 10, 60 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Trop de tickets envoyés récemment. Réessayez plus tard." },
      { status: 429 }
    );
  }

  let body: {
    email?: string;
    mac_address?: string;
    platform?: string;
    category?: string;
    subject?: string;
    message?: string;
    lang?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps JSON invalide." }, { status: 400 });
  }

  const email = String(body.email || "").trim().toLowerCase();
  const subject = String(body.subject || "").trim().slice(0, 140);
  const message = String(body.message || "").trim().slice(0, 4000);
  const category = ALLOWED_CATEGORIES.has(String(body.category || ""))
    ? String(body.category)
    : "support";
  const platform = ALLOWED_PLATFORMS.has(String(body.platform || ""))
    ? String(body.platform)
    : "other";
  const rawMac = String(body.mac_address || "").trim();
  const macAddress = rawMac && isValidMac(rawMac) ? normalizeMac(rawMac) : null;

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json({ error: "Adresse e-mail invalide." }, { status: 400 });
  }
  if (subject.length < 3) {
    return NextResponse.json({ error: "Merci d'indiquer un objet (3 caractères min.)." }, { status: 400 });
  }
  if (message.length < 5) {
    return NextResponse.json({ error: "Merci de décrire votre demande (5 caractères min.)." }, { status: 400 });
  }

  const admin = createSupabaseAdmin();
  const accessToken = crypto.randomBytes(24).toString("hex");
  const accessTokenHash = hashSecret(accessToken);

  let ticketCode = generateTicketCode();
  let created: Record<string, unknown> | null = null;
  let lastErr: string | null = null;

  for (let attempt = 0; attempt < 4; attempt++) {
    const { data, error } = await admin
      .from("support_tickets")
      .insert({
        ticket_code: ticketCode,
        access_token_hash: accessTokenHash,
        email,
        mac_address: macAddress,
        platform,
        category,
        subject,
        status: "open",
        unread_by_admin: true,
        unread_by_user: false,
      })
      .select("id, ticket_code, email, mac_address, platform, category, subject, status, created_at, updated_at")
      .single();

    if (!error && data) {
      created = data;
      break;
    }
    lastErr = error?.message || "Erreur création ticket.";
    ticketCode = generateTicketCode();
  }

  if (!created) {
    return NextResponse.json({ error: lastErr || "Impossible de créer le ticket." }, { status: 500 });
  }

  const { data: firstMsg, error: msgErr } = await admin
    .from("support_messages")
    .insert({
      ticket_id: created.id,
      sender: "user",
      body: message,
    })
    .select("id, sender, body, created_at")
    .single();

  if (msgErr) {
    return NextResponse.json({ error: "Ticket créé mais message non enregistré." }, { status: 500 });
  }

  const codeStr = String(created.ticket_code);
  const isResellerReq = subject.startsWith("[Demande Revendeur]");
  const preview = message.length > 280 ? `${message.slice(0, 277)}...` : message;

  const telegramTask = (async () => {
    const tr = await translateToFrenchIfNeeded(message);
    const bodyLines =
      !tr.isFrench && tr.frenchText
        ? [
            `🌐 Langue : ${tr.detectedLang.toUpperCase()} (traduit auto)`,
            `🇫🇷 ${tr.frenchText.length > 350 ? `${tr.frenchText.slice(0, 347)}...` : tr.frenchText}`,
            `Original : ${preview}`,
          ]
        : [preview];

    await sendAdminTelegramAlert({
      title: isResellerReq
        ? `🤝 NOUVELLE DEMANDE REVENDEUR · ${codeStr}`
        : `💬 NOUVEAU TICKET SUPPORT · ${codeStr}`,
      lines: [
        `E-mail : ${email}`,
        macAddress ? `MAC : ${macAddress}` : null,
        `Plateforme : ${platform} · Catégorie : ${category}`,
        `Objet : ${subject}`,
        "",
        ...bodyLines,
      ],
      ctaLabel: "Répondre dans le panel Admin",
      ctaUrl: "https://panel.apazplayer.com/admin",
      silent: false,
    });
  })().catch((err) => {
    console.error("[support/tickets] telegram alert failed:", err);
  });

  // 1 & 2. Envoi SMTP en parallèle (await obligatoire sur Vercel Serverless sinon la fonction se fige avant l'envoi)
  const mailCfg = getMailConfig();
  if (mailCfg) {
    const locale = body.lang
      ? normalizeMailLocale(body.lang)
      : await resolveTicketEmailLocale(admin, macAddress);
    const createdCopy = TICKET_CREATED_COPY[locale] || TICKET_CREATED_COPY.en;

    const userSubject = isResellerReq
      ? `[${codeStr}] Votre demande de compte Revendeur ApazPlayer est bien reçue`
      : createdCopy.subject(codeStr);

    const userText = isResellerReq
      ? [
          `Bonjour,`,
          ``,
          `Merci pour votre intérêt pour ApazPlayer !`,
          `Nous avons bien reçu votre demande d'ouverture de compte Revendeur (référence ${codeStr}).`,
          ``,
          `Notre équipe partenaires étudie votre demande et reviendra vers vous très rapidement avec vos accès dédiés et nos conditions revendeurs.`,
          ``,
          `Vous pouvez répondre directement à cet e-mail si vous souhaitez ajouter une précision.`,
          ``,
          `À très vite,`,
        ].join("\n")
      : createdCopy.body(codeStr, subject);

    // Confirmation e-mail to the user only; admin handles all support tickets directly in the panel messagerie.
    await Promise.all([
      telegramTask,
      sendSupportEmail({
        to: email,
        subject: userSubject,
        text: userText,
        includeSignature: true,
        badge: isResellerReq ? `Demande Revendeur · ${codeStr}` : createdCopy.badge(codeStr),
        headline: isResellerReq
          ? "Votre demande de compte Revendeur est bien reçue"
          : createdCopy.headline,
        ctaLabel: isResellerReq ? "Découvrir le Panel ApazPlayer" : createdCopy.ctaLabel,
        ctaUrl: isResellerReq ? "https://panel.apazplayer.com" : "https://panel.apazplayer.com/portal",
        lang: isResellerReq ? "fr" : locale,
      }).catch(() => {}),
    ]);
  } else {
    await telegramTask;
  }

  return NextResponse.json(
    {
      ticket_code: created.ticket_code,
      access_token: accessToken,
      ticket: created,
      messages: [firstMsg],
    },
    { status: 201 }
  );
}

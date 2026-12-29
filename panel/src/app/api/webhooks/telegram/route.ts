import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { collectDailyReportStats } from "@/lib/daily-telegram-report";
import { getMailConfig, isDeliverableEmail, sendSupportEmail } from "@/lib/mail";
import { createSupabaseAdmin } from "@/lib/supabase/server";
import {
  answerTelegramCallbackQuery,
  editTelegramMessageText,
  escapeTelegramHtml,
  getTelegramConfig,
  sendAdminTelegramAlert,
  sendTelegramChatAction,
  sendTelegramText,
} from "@/lib/telegram";
import {
  consumePendingActionToken,
  createPendingActionToken,
  executePendingTelegramAction,
  runTelegramAssistant,
  sendAssistantReply,
  transcribeTelegramVoice,
} from "@/lib/telegram-assistant";
import {
  getLangDisplayName,
  translateFromFrenchToLang,
  translateToFrenchIfNeeded,
} from "@/lib/telegram-translate";

export const runtime = "nodejs";
export const maxDuration = 60;

interface TelegramUpdate {
  callback_query?: {
    id?: string;
    from?: { id?: number | string };
    data?: string;
    message?: {
      message_id?: number;
      chat?: { id?: number | string };
      text?: string;
    };
  };
  message?: {
    message_id?: number;
    chat?: { id?: number | string };
    text?: string;
    caption?: string;
    voice?: { file_id?: string; duration?: number };
    audio?: { file_id?: string; duration?: number };
    reply_to_message?: {
      text?: string;
      caption?: string;
    };
  };
}

const TICKET_CODE_REGEX = /\b((?:TKT|MEM|BON)-[A-Z0-9-]+)\b/i;
const LANG_TAG_REGEX = /Langue\s*:\s*([A-Z]{2})\b/i;

function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function extractTicketCode(text: string): string | null {
  const match = text.match(TICKET_CODE_REGEX);
  return match ? match[1].toUpperCase() : null;
}

function extractLangCode(text: string): string | null {
  const match = text.match(LANG_TAG_REGEX);
  return match ? match[1].toLowerCase() : null;
}

function formatEur(cents: number): string {
  return `${(cents / 100).toFixed(2).replace(".", ",")} €`;
}

async function handleQuickCommand(
  cmd: string,
  admin: ReturnType<typeof createSupabaseAdmin>
): Promise<boolean> {
  const normalized = cmd.split("@")[0].toLowerCase().trim();

  if (normalized === "/start" || normalized === "/help" || normalized === "/aide") {
    await sendTelegramText({
      text: [
        "<b>🤖 Assistant Admin ApazPlayer</b>",
        "",
        "Pose-moi n'importe quelle question <b>à l'écrit ou en vocal</b> (ex. <i>« Fais-moi un point sur la dernière heure »</i>, <i>« Qui a activé le pass 1 mois ? »</i>, <i>« Prolonge l'essai de 6E:C9:... de 7 jours »</i>).",
        "",
        "<b>Commandes rapides :</b>",
        "• /brief — Résumé KPI 24h",
        "• /live — Appareils en ligne + dernières connexions (1h)",
        "• /stats — Comparatif conversion par version (24h)",
        "• /catalogue — Activité catalogue, playlists &amp; synchro V1 (24h)",
        "• /ip — Événements &amp; blocages IP Guard (24h)",
        "• /tickets — Tickets support non lus",
        "• /repondre <code>CODE message</code> — Répondre à un ticket",
        "",
        "Tu peux aussi toujours <b>glisser (Répondre)</b> sur une alerte ticket pour répondre au client (traduit automatiquement).",
      ].join("\n"),
      silent: true,
    });
    return true;
  }

  if (normalized === "/brief") {
    const stats = await collectDailyReportStats(admin, new Date(), 24);
    const liveSince = new Date(Date.now() - 2 * 60 * 1000).toISOString();
    const { count: liveNow } = await admin
      .from("devices")
      .select("id", { count: "exact", head: true })
      .gte("last_heartbeat_at", liveSince);

    const platforms =
      stats.topPlatforms.length > 0
        ? stats.topPlatforms.map(([k, v]) => `${k} ${v}`).join(" · ")
        : "—";
    const countries =
      stats.topCountries.length > 0
        ? stats.topCountries.map(([k, v]) => `${k} ${v}`).join(" · ")
        : "—";

    await sendTelegramText({
      text: [
        "<b>📊 Brief ApazPlayer (24h)</b>",
        "",
        `🟢 En ligne maintenant (2 min) : <b>${liveNow || 0}</b>`,
        `📱 Nouveaux appareils : <b>${stats.newDevices24h}</b> (total ${stats.totalDevices})`,
        `   Plateformes : ${escapeTelegramHtml(platforms)}`,
        `   Top pays : ${escapeTelegramHtml(countries)}`,
        `🔌 Actifs (24h) : <b>${stats.activeDevices24h}</b>`,
        `🔑 Activité VIP : <b>${stats.vipLogins24h}</b>`,
        `💰 Paiements : <b>${stats.completedPayments24h}</b> (${formatEur(stats.revenueCents24h)})`,
        `💬 Support non lu : <b>${stats.unreadSupportCount}</b>`,
      ].join("\n"),
      buttons: [[{ text: "Ouvrir le panel Admin", url: "https://panel.apazplayer.com/admin" }]],
      silent: true,
    });
    return true;
  }

  if (normalized === "/live") {
    const reply = await runTelegramAssistant(
      admin,
      "Fais-moi un point concis sur les connexions de la dernière heure (pays, version, ancienneté appareil vs durée session VIP si dispo, état live, passage espace VIP, playlist cloud/locale, synchro multi-appareils, offre +14 jours offerts, IP Guard)."
    );
    await sendAssistantReply(reply);
    return true;
  }

  if (normalized === "/stats") {
    const reply = await runTelegramAssistant(
      admin,
      "Donne-moi le comparatif de conversion par version d'application sur les dernières 24h (nouveaux, espace VIP, playlists cloud, sources locales, offre +14 jours offerts)."
    );
    await sendAssistantReply(reply);
    return true;
  }

  if (normalized === "/catalogue" || normalized === "/sync") {
    const reply = await runTelegramAssistant(
      admin,
      "Fais-moi un point concis sur l'activité catalogue/playlists des dernières 24h et l'état des comptes de synchronisation multi-appareils V1."
    );
    await sendAssistantReply(reply);
    return true;
  }

  if (normalized === "/repondre" || normalized === "/reply") {
    await sendTelegramText({
      text: [
        "<b>↩️ Utilisation de /repondre</b>",
        "",
        "Indique le code du ticket puis ton message :",
        "<code>/repondre MEM-12345 Bonjour, votre accès est activé !</code>",
        "",
        "<i>Astuce :</i> tu peux aussi directement <b>glisser (Répondre)</b> sur une alerte ticket Telegram — le message est traduit automatiquement.",
      ].join("\n"),
      silent: true,
    });
    return true;
  }

  if (normalized === "/ip") {
    const reply = await runTelegramAssistant(
      admin,
      "Résume les événements et blocages IP Guard des dernières 24h."
    );
    await sendAssistantReply(reply);
    return true;
  }

  if (normalized === "/tickets") {
    const reply = await runTelegramAssistant(
      admin,
      "Liste les tickets support non lus (avec code, sujet et date). S'il n'y en a aucun, dis-le simplement."
    );
    await sendAssistantReply(reply);
    return true;
  }

  return false;
}

export async function POST(request: Request) {
  const cfg = getTelegramConfig();
  const webhookSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  if (!cfg || !webhookSecret) {
    return NextResponse.json({ ok: false, error: "Telegram webhook not configured." }, { status: 503 });
  }

  const providedSecret = request.headers.get("x-telegram-bot-api-secret-token") || "";
  if (!providedSecret || !timingSafeEqualStr(providedSecret, webhookSecret)) {
    return NextResponse.json({ ok: false, error: "Forbidden." }, { status: 403 });
  }

  let update: TelegramUpdate;
  try {
    update = (await request.json()) as TelegramUpdate;
  } catch {
    return NextResponse.json({ ok: true });
  }

  const admin = createSupabaseAdmin();

  // ------------------------------------------------------------------
  // 1) Inline button confirmation callback_query (admin actions)
  // ------------------------------------------------------------------
  if (update.callback_query) {
    const cq = update.callback_query;
    const cbChatId = String(cq.message?.chat?.id || cq.from?.id || "");
    if (!cq.id || cbChatId !== String(cfg.chatId)) {
      return NextResponse.json({ ok: true });
    }

    const data = String(cq.data || "");

    // Two-step confirmation for Stripe pre-auth reminder buttons (never expire prematurely)
    if (data.startsWith("preauth:cap:") || data.startsWith("preauth:can:")) {
      const isCapture = data.startsWith("preauth:cap:");
      const paymentId = data.slice("preauth:cap:".length).trim();
      if (!/^[0-9a-f-]{36}$/i.test(paymentId)) {
        await answerTelegramCallbackQuery(cq.id, "Identifiant invalide.", true);
        return NextResponse.json({ ok: true });
      }
      const { data: payment } = await admin
        .from("payments")
        .select("id, status, amount_cents, currency, metadata")
        .eq("id", paymentId)
        .maybeSingle();
      if (!payment) {
        await answerTelegramCallbackQuery(cq.id, "Commande introuvable.", true);
        return NextResponse.json({ ok: true });
      }
      if (payment.status !== "pending") {
        await answerTelegramCallbackQuery(
          cq.id,
          payment.status === "completed" ? "Déjà encaissé." : `Statut : ${payment.status}`,
          true
        );
        return NextResponse.json({ ok: true });
      }

      const meta = (payment.metadata || {}) as Record<string, unknown>;
      const orderCode =
        typeof meta.order_ticket_code === "string" && meta.order_ticket_code
          ? meta.order_ticket_code
          : payment.id.slice(0, 8).toUpperCase();
      const amountStr = formatEur(Number(payment.amount_cents || 0));

      const { confirmData, cancelData } = await createPendingActionToken(
        admin,
        isCapture
          ? {
              kind: "stripe_capture",
              paymentId: payment.id,
              orderCode,
              amountStr,
              label: `Encaisser ${orderCode} (${amountStr})`,
            }
          : {
              kind: "stripe_cancel_auth",
              paymentId: payment.id,
              orderCode,
              amountStr,
              label: `Annuler empreinte ${orderCode} (${amountStr})`,
            }
      );

      await answerTelegramCallbackQuery(cq.id, "Confirme ton action ci-dessous.");
      await sendTelegramText({
        text: isCapture
          ? `⚠️ <b>Confirmer l'encaissement Stripe ?</b>\n\nCommande : <code>${escapeTelegramHtml(orderCode)}</code>\nMontant : <b>${escapeTelegramHtml(amountStr)}</b>\n\nLe paiement sera capturé et la livraison déclenchée.`
          : `⚠️ <b>Confirmer l'annulation de l'empreinte ?</b>\n\nCommande : <code>${escapeTelegramHtml(orderCode)}</code>\nMontant : <b>${escapeTelegramHtml(amountStr)}</b>\n\nLa réserve sur la carte sera libérée sans débit.`,
        buttons: [
          [
            {
              text: isCapture ? "✅ Oui, encaisser" : "✅ Oui, annuler l'empreinte",
              callback_data: confirmData,
            },
            { text: "↩️ Retour", callback_data: cancelData },
          ],
        ],
        replyToMessageId: cq.message?.message_id,
        silent: false,
      });
      return NextResponse.json({ ok: true });
    }

    const consumed = await consumePendingActionToken(admin, data);
    if (consumed.error || !consumed.action) {
      await answerTelegramCallbackQuery(cq.id, consumed.error || "Action invalide.", true);
      return NextResponse.json({ ok: true });
    }

    if (consumed.decision === "no") {
      await answerTelegramCallbackQuery(cq.id, "Action annulée.");
      if (cq.message?.message_id) {
        await editTelegramMessageText({
          chatId: cbChatId,
          messageId: cq.message.message_id,
          text: `${escapeTelegramHtml(cq.message.text || "")}\n\n❌ <i>Action annulée.</i>`,
        });
      }
      return NextResponse.json({ ok: true });
    }

    const exec = await executePendingTelegramAction(admin, consumed.action);
    await answerTelegramCallbackQuery(cq.id, exec.ok ? "Exécuté !" : "Erreur", !exec.ok);
    if (cq.message?.message_id) {
      await editTelegramMessageText({
        chatId: cbChatId,
        messageId: cq.message.message_id,
        text: `${escapeTelegramHtml(cq.message.text || "")}\n\n${exec.summary}`,
      });
    } else {
      await sendTelegramText({ text: exec.summary, silent: false });
    }
    return NextResponse.json({ ok: true });
  }

  const msg = update.message;
  if (!msg || !msg.chat?.id) {
    return NextResponse.json({ ok: true });
  }

  // Strictly restrict control to the configured admin chat ID only.
  if (String(msg.chat.id) !== String(cfg.chatId)) {
    return NextResponse.json({ ok: true });
  }

  let rawText = String(msg.text || msg.caption || "").trim();
  const voiceFileId = msg.voice?.file_id || msg.audio?.file_id || null;

  // ------------------------------------------------------------------
  // 2) Voice / audio message → Whisper transcription (FR)
  // ------------------------------------------------------------------
  if (!rawText && voiceFileId) {
    await sendTelegramChatAction("typing", String(msg.chat.id));
    const transcript = await transcribeTelegramVoice(voiceFileId);
    if (!transcript) {
      await sendTelegramText({
        text: "⚠️ Impossible de transcrire ce message vocal. Vérifie que <code>OPENAI_API_KEY</code> est active ou envoie un texte.",
        replyToMessageId: msg.message_id,
        silent: true,
      });
      return NextResponse.json({ ok: true });
    }
    rawText = transcript;
    await sendTelegramText({
      text: `🎙 <i>« ${escapeTelegramHtml(transcript)} »</i>`,
      replyToMessageId: msg.message_id,
      silent: true,
    });
  }

  if (!rawText) {
    return NextResponse.json({ ok: true });
  }

  // ------------------------------------------------------------------
  // 3) Check if this is a support ticket reply (swipe-reply or /repondre)
  // ------------------------------------------------------------------
  let ticketCode: string | null = null;
  let replyBody = rawText;

  const repliedText = msg.reply_to_message?.text || msg.reply_to_message?.caption || "";
  if (repliedText) {
    ticketCode = extractTicketCode(repliedText);
  }

  if (!ticketCode) {
    const cmdMatch = rawText.match(
      /^\/(?:repondre|reply)\s+((?:TKT|MEM|BON)-[A-Z0-9-]+)\s+([\s\S]+)$/i
    );
    if (cmdMatch) {
      ticketCode = cmdMatch[1].toUpperCase();
      replyBody = cmdMatch[2].trim();
    }
  }

  // ------------------------------------------------------------------
  // 4) Not a ticket reply → quick command or AI super-admin assistant
  // ------------------------------------------------------------------
  if (!ticketCode) {
    if (rawText.startsWith("/")) {
      const handled = await handleQuickCommand(rawText.split(/\s+/)[0], admin);
      if (handled) return NextResponse.json({ ok: true });
    }

    await sendTelegramChatAction("typing", String(msg.chat.id));
    const assistantReply = await runTelegramAssistant(admin, rawText);
    await sendAssistantReply(assistantReply, msg.message_id);
    return NextResponse.json({ ok: true });
  }

  // ------------------------------------------------------------------
  // 5) Existing ticket reply flow (unchanged)
  // ------------------------------------------------------------------
  replyBody = replyBody.slice(0, 4000);
  if (!replyBody) {
    return NextResponse.json({ ok: true });
  }

  const { data: ticket } = await admin
    .from("support_tickets")
    .select("id, ticket_code, email, subject")
    .eq("ticket_code", ticketCode)
    .maybeSingle();

  if (!ticket) {
    await sendAdminTelegramAlert({
      title: `⚠️ Ticket introuvable : ${ticketCode}`,
      lines: ["Aucune conversation trouvée avec ce code dans le panel."],
      silent: true,
    });
    return NextResponse.json({ ok: true });
  }

  let targetLang = extractLangCode(repliedText);
  if (!targetLang) {
    const { data: lastUserMsg } = await admin
      .from("support_messages")
      .select("body")
      .eq("ticket_id", ticket.id)
      .eq("sender", "user")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (lastUserMsg?.body) {
      const detected = await translateToFrenchIfNeeded(String(lastUserMsg.body));
      targetLang = detected.detectedLang;
    }
  }

  let finalBody = replyBody;
  let wasTranslated = false;
  if (targetLang && targetLang !== "fr") {
    const tr = await translateFromFrenchToLang(replyBody, targetLang);
    finalBody = tr.text;
    wasTranslated = tr.translated;
  }

  const { error: insertErr } = await admin.from("support_messages").insert({
    ticket_id: ticket.id,
    sender: "admin",
    body: finalBody,
  });

  if (insertErr) {
    await sendAdminTelegramAlert({
      title: `❌ Erreur d'envoi pour ${ticket.ticket_code}`,
      lines: [insertErr.message || "Impossible d'enregistrer le message."],
      silent: true,
    });
    return NextResponse.json({ ok: true });
  }

  await admin
    .from("support_tickets")
    .update({
      status: "in_progress",
      unread_by_admin: false,
      unread_by_user: true,
      updated_at: new Date().toISOString(),
    })
    .eq("id", ticket.id);

  let emailSent = false;
  if (isDeliverableEmail(ticket.email) && getMailConfig()) {
    try {
      await sendSupportEmail({
        to: ticket.email,
        subject: `[${ticket.ticket_code}] Nouvelle réponse — ${ticket.subject}`,
        text: wasTranslated
          ? finalBody
          : [
              "Bonjour,",
              "",
              `Notre équipe Support ApazPlayer vient de répondre à votre ticket ${ticket.ticket_code} :`,
              "",
              finalBody,
              "",
              "Vous pouvez répondre directement à cet e-mail ou continuer la discussion sur https://panel.apazplayer.com.",
            ].join("\n"),
        includeSignature: true,
        badge: `Réponse Support · ${ticket.ticket_code}`,
        headline: ticket.subject,
        ctaLabel: "Ouvrir ApazPlayer Panel",
        ctaUrl: "https://panel.apazplayer.com",
      });
      emailSent = true;
    } catch {
      emailSent = false;
    }
  }

  await sendAdminTelegramAlert({
    title:
      wasTranslated && targetLang
        ? `✅ Réponse envoyée · ${ticket.ticket_code} (traduite en ${getLangDisplayName(targetLang)})`
        : `✅ Réponse envoyée · ${ticket.ticket_code}`,
    lines: [
      wasTranslated ? `Envoyé : ${finalBody}` : null,
      emailSent
        ? `Visible dans le panel / Espace VIP + e-mail envoyé à ${ticket.email}.`
        : "Visible dans le panel / Espace VIP.",
    ],
    silent: true,
  });

  return NextResponse.json({ ok: true });
}

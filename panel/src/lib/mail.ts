import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import nodemailer from "nodemailer";

export interface MailConfig {
  host: string;
  user: string;
  pass: string;
}

export function getMailConfig(): MailConfig | null {
  const host = (process.env.SUPPORT_MAIL_HOST || "ssl0.ovh.net").trim();
  const user = (process.env.SUPPORT_MAIL_USER || "").trim();
  const pass = (process.env.SUPPORT_MAIL_PASS || "").trim();
  if (!user || !pass) return null;
  return { host, user, pass };
}

function createImapClient(cfg: MailConfig) {
  return new ImapFlow({
    host: cfg.host,
    port: 993,
    secure: true,
    auth: { user: cfg.user, pass: cfg.pass },
    logger: false,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
}

export interface InboxItem {
  uid: number;
  subject: string;
  fromName: string;
  fromEmail: string;
  date: string;
  seen: boolean;
  messageId: string;
}

export async function fetchInboxMessages(limit = 30): Promise<{
  account: string;
  unreadCount: number;
  messages: InboxItem[];
}> {
  const cfg = getMailConfig();
  if (!cfg) {
    throw new Error("Variables SUPPORT_MAIL_USER / SUPPORT_MAIL_PASS non configurées.");
  }

  const client = createImapClient(cfg);
  await client.connect();
  const lock = await client.getMailboxLock("INBOX");
  try {
    const total = client.mailbox && typeof client.mailbox !== "boolean" ? client.mailbox.exists : 0;
    if (total === 0) {
      return { account: cfg.user, unreadCount: 0, messages: [] };
    }
    const startSeq = Math.max(1, total - limit + 1);
    const items: InboxItem[] = [];

    for await (const msg of client.fetch(`${startSeq}:${total}`, {
      uid: true,
      envelope: true,
      flags: true,
    })) {
      const from = msg.envelope?.from?.[0];
      items.push({
        uid: msg.uid,
        subject: msg.envelope?.subject || "(Sans objet)",
        fromName: from?.name || from?.address || "Inconnu",
        fromEmail: from?.address || "",
        date: msg.envelope?.date ? new Date(msg.envelope.date).toISOString() : new Date().toISOString(),
        seen: Boolean(msg.flags?.has("\\Seen")),
        messageId: msg.envelope?.messageId || "",
      });
    }

    items.sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
    const unreadCount = items.filter((m) => !m.seen).length;
    return { account: cfg.user, unreadCount, messages: items };
  } finally {
    lock.release();
    await client.logout().catch(() => {});
  }
}

export async function fetchMessageByUid(uid: number): Promise<{
  uid: number;
  subject: string;
  fromName: string;
  fromEmail: string;
  replyToEmail: string;
  to: string;
  date: string;
  messageId: string;
  text: string;
}> {
  const cfg = getMailConfig();
  if (!cfg) {
    throw new Error("Variables SUPPORT_MAIL_USER / SUPPORT_MAIL_PASS non configurées.");
  }

  const client = createImapClient(cfg);
  await client.connect();
  const lock = await client.getMailboxLock("INBOX");
  try {
    const msg = await client.fetchOne(
      String(uid),
      { uid: true, source: true, envelope: true, flags: true },
      { uid: true }
    );
    if (!msg || !msg.source) {
      throw new Error("Message introuvable.");
    }

    const parsed = await simpleParser(msg.source);
    if (!msg.flags?.has("\\Seen")) {
      await client.messageFlagsAdd(String(uid), ["\\Seen"], { uid: true }).catch(() => {});
    }

    const fromObj = parsed.from?.value?.[0];
    const replyToObj = parsed.replyTo?.value?.[0];
    const fallbackText = parsed.html
      ? String(parsed.html)
          .replace(/<style[\s\S]*?<\/style>/gi, " ")
          .replace(/<script[\s\S]*?<\/script>/gi, " ")
          .replace(/<br\s*\/?>/gi, "\n")
          .replace(/<\/p>/gi, "\n\n")
          .replace(/<[^>]+>/g, "")
          .replace(/&nbsp;/g, " ")
          .trim()
      : "";

    const cleanText = (parsed.text || fallbackText || "(Message vide)").trim();
    const bodyEmailMatch =
      !replyToObj?.address && fromObj?.address?.toLowerCase() === cfg.user.toLowerCase()
        ? cleanText.match(/E-mail\s*:\s*([^\s@]+@[^\s@]+\.[^\s@]+)/i)
        : null;

    return {
      uid: msg.uid,
      subject: parsed.subject || "(Sans objet)",
      fromName: fromObj?.name || fromObj?.address || "Inconnu",
      fromEmail: fromObj?.address || "",
      replyToEmail: replyToObj?.address || bodyEmailMatch?.[1] || fromObj?.address || "",
      to: cfg.user,
      date: (parsed.date || new Date()).toISOString(),
      messageId: parsed.messageId || "",
      text: cleanText,
    };
  } finally {
    lock.release();
    await client.logout().catch(() => {});
  }
}

export async function deleteMessageByUid(uid: number): Promise<void> {
  const cfg = getMailConfig();
  if (!cfg) {
    throw new Error("Variables SUPPORT_MAIL_USER / SUPPORT_MAIL_PASS non configurées.");
  }

  const client = createImapClient(cfg);
  await client.connect();
  const lock = await client.getMailboxLock("INBOX");
  try {
    await client.messageDelete(String(uid), { uid: true });
  } finally {
    lock.release();
    await client.logout().catch(() => {});
  }
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export type MailLocale = "fr" | "en" | "es" | "pt" | "ar";

const MAIL_CHROME: Record<
  MailLocale,
  {
    tagline: string;
    officialBadge: string;
    teamLabel: string;
    disclaimer: string;
    dir: "ltr" | "rtl";
    plainSig: string;
  }
> = {
  fr: {
    tagline: "Donnez des ailes à vos envies.",
    officialBadge: "Support Officiel",
    teamLabel: "Équipe Support",
    disclaimer: "ApazPlayer est exclusivement un lecteur multimédia logiciel.",
    dir: "ltr",
    plainSig: [
      "",
      "--",
      "Équipe Support ApazPlayer",
      "Donnez des ailes à vos envies.",
      "Site : https://apazplayer.com",
      "Portail : https://panel.apazplayer.com",
      "E-mail : support@apazplayer.com",
    ].join("\n"),
  },
  en: {
    tagline: "Give wings to your entertainment.",
    officialBadge: "Official Support",
    teamLabel: "Support Team",
    disclaimer: "ApazPlayer is exclusively a software media player. No channels or content are provided.",
    dir: "ltr",
    plainSig: [
      "",
      "--",
      "ApazPlayer Support Team",
      "Website: https://apazplayer.com",
      "Portal: https://panel.apazplayer.com",
      "Email: support@apazplayer.com",
    ].join("\n"),
  },
  es: {
    tagline: "Dale alas a tu entretenimiento.",
    officialBadge: "Soporte Oficial",
    teamLabel: "Equipo de Soporte",
    disclaimer: "ApazPlayer es exclusivamente un reproductor multimedia de software.",
    dir: "ltr",
    plainSig: [
      "",
      "--",
      "Equipo de Soporte ApazPlayer",
      "Web: https://apazplayer.com",
      "Portal: https://panel.apazplayer.com",
      "Email: support@apazplayer.com",
    ].join("\n"),
  },
  pt: {
    tagline: "Dê asas ao seu entretenimento.",
    officialBadge: "Suporte Oficial",
    teamLabel: "Equipe de Suporte",
    disclaimer: "ApazPlayer é exclusivamente um reprodutor multimídia de software.",
    dir: "ltr",
    plainSig: [
      "",
      "--",
      "Equipe de Suporte ApazPlayer",
      "Site: https://apazplayer.com",
      "Portal: https://panel.apazplayer.com",
      "E-mail: support@apazplayer.com",
    ].join("\n"),
  },
  ar: {
    tagline: "تجربة مشاهدة سلسة على جميع أجهزتك.",
    officialBadge: "الدعم الرسمي",
    teamLabel: "فريق دعم",
    disclaimer: "ApazPlayer هو مشغل وسائط برمجي فقط ولا يوفر أي قنوات أو محتوى.",
    dir: "rtl",
    plainSig: [
      "",
      "--",
      "فريق دعم ApazPlayer",
      "https://apazplayer.com",
      "https://panel.apazplayer.com",
      "support@apazplayer.com",
    ].join("\n"),
  },
};

function buildBrandedEmailHtml(params: {
  text: string;
  headline?: string;
  badge?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  lang?: MailLocale;
}): string {
  const locale: MailLocale = params.lang || "fr";
  const chrome = MAIL_CHROME[locale];
  const textAlign = chrome.dir === "rtl" ? "right" : "left";

  const paragraphs = params.text
    .trim()
    .split(/\r?\n\r?\n/)
    .map(
      (p) =>
        `<p style="margin:0 0 14px 0;font-size:14.5px;line-height:1.7;color:#dbe8f5;text-align:${textAlign};">${escapeHtml(
          p
        ).replace(/\r?\n/g, "<br>")}</p>`
    )
    .join("");

  const badgeHtml = params.badge
    ? `<div style="margin-bottom:14px;text-align:${textAlign};"><span style="display:inline-block;padding:5px 12px;border-radius:999px;background-color:#0e2a47;border:1px solid #2b6e99;color:#7dede5;font-size:11px;font-weight:700;letter-spacing:0.9px;text-transform:uppercase;">${escapeHtml(
        params.badge
      )}</span></div>`
    : "";

  const headlineHtml = params.headline
    ? `<h1 style="margin:0 0 18px 0;font-size:21px;line-height:1.3;font-weight:800;color:#ffffff;letter-spacing:-0.3px;text-align:${textAlign};">${escapeHtml(
        params.headline
      )}</h1>`
    : "";

  const ctaHtml =
    params.ctaLabel && params.ctaUrl
      ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 8px 0;border-collapse:collapse;">
          <tr>
            <td align="center" bgcolor="#40baff" style="border-radius:999px;background-color:#40baff;">
              <a href="${escapeHtml(
                params.ctaUrl
              )}" style="display:inline-block;padding:12px 24px;border-radius:999px;background-color:#40baff;color:#02101f;font-size:13.5px;font-weight:800;text-decoration:none;letter-spacing:0.1px;">${escapeHtml(
          params.ctaLabel
        )} &rarr;</a>
            </td>
          </tr>
        </table>`
      : "";

  return `<!doctype html>
<html lang="${locale}" dir="${chrome.dir}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="color-scheme" content="dark">
</head>
<body style="margin:0;padding:0;background-color:#02050d;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#02050d;padding:28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" dir="${chrome.dir}" style="width:100%;max-width:600px;border-collapse:separate;border-spacing:0;background-color:#071124;border:1px solid #183254;border-radius:22px;overflow:hidden;">
          <!-- Top Accent -->
          <tr>
            <td bgcolor="#40baff" style="height:4px;background-color:#40baff;font-size:0;line-height:0;">&nbsp;</td>
          </tr>
          <!-- Brand Header -->
          <tr>
            <td style="padding:24px 28px 18px 28px;border-bottom:1px solid #132845;background-color:#060e1f;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td valign="middle" style="text-align:${textAlign};">
                    <span style="font-size:21px;font-weight:800;letter-spacing:-0.4px;color:#ffffff;">Apaz</span><span style="font-size:21px;font-weight:400;color:#7dede5;">Player</span>
                    <div style="font-size:11.5px;color:#8aa2bf;margin-top:3px;">${escapeHtml(chrome.tagline)}</div>
                  </td>
                  <td valign="middle" align="${chrome.dir === "rtl" ? "left" : "right"}">
                    <span style="display:inline-block;padding:5px 11px;border-radius:999px;background-color:#0e2540;border:1px solid #224c75;color:#7dede5;font-size:10px;font-weight:700;letter-spacing:0.9px;text-transform:uppercase;">${escapeHtml(chrome.officialBadge)}</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <!-- Body Content -->
          <tr>
            <td style="padding:28px 28px 22px 28px;">
              ${badgeHtml}
              ${headlineHtml}
              ${paragraphs}
              ${ctaHtml}
            </td>
          </tr>
          <!-- Branded Signature Footer -->
          <tr>
            <td style="padding:20px 28px 24px 28px;border-top:1px solid #132845;background-color:#050b18;text-align:${textAlign};">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td valign="middle">
                    <div style="font-size:13.5px;font-weight:700;color:#ffffff;">${escapeHtml(chrome.teamLabel)} <span style="color:#7dede5;">ApazPlayer</span></div>
                    <div style="font-size:12px;margin-top:4px;">
                      <a href="https://apazplayer.com" style="color:#7dede5;text-decoration:none;font-weight:600;">apazplayer.com</a>
                      <span style="color:#3b5575;padding:0 6px;">&middot;</span>
                      <a href="https://panel.apazplayer.com" style="color:#40baff;text-decoration:none;font-weight:600;">panel.apazplayer.com</a>
                      <span style="color:#3b5575;padding:0 6px;">&middot;</span>
                      <a href="mailto:support@apazplayer.com" style="color:#c5d9e8;text-decoration:none;">support@apazplayer.com</a>
                    </div>
                  </td>
                </tr>
                <tr>
                  <td style="padding-top:14px;font-size:10.5px;color:#5f7694;line-height:1.5;">
                    Windows &middot; Android TV &middot; PlayStation 5 &middot; Samsung Tizen &middot; LG webOS<br>
                    ${escapeHtml(chrome.disclaimer)}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function sendSupportEmail(params: {
  to: string;
  subject: string;
  text: string;
  inReplyTo?: string;
  replyTo?: string;
  includeSignature?: boolean;
  headline?: string;
  badge?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  lang?: MailLocale;
}): Promise<{ messageId: string }> {
  const cfg = getMailConfig();
  if (!cfg) {
    throw new Error("Variables SUPPORT_MAIL_USER / SUPPORT_MAIL_PASS non configurées.");
  }

  const transporter = nodemailer.createTransport({
    host: cfg.host,
    port: 465,
    secure: true,
    auth: { user: cfg.user, pass: cfg.pass },
  });

  const locale: MailLocale = params.lang || "fr";
  const bodyText = params.includeSignature ? `${params.text}${MAIL_CHROME[locale].plainSig}` : params.text;
  const bodyHtml = params.includeSignature
    ? buildBrandedEmailHtml({
        text: params.text,
        headline: params.headline,
        badge: params.badge,
        ctaLabel: params.ctaLabel,
        ctaUrl: params.ctaUrl,
        lang: locale,
      })
    : undefined;

  const info = await transporter.sendMail({
    from: `"Support ApazPlayer" <${cfg.user}>`,
    to: params.to,
    subject: params.subject,
    text: bodyText,
    ...(bodyHtml ? { html: bodyHtml } : {}),
    ...(params.replyTo ? { replyTo: params.replyTo } : {}),
    ...(params.inReplyTo ? { inReplyTo: params.inReplyTo, references: params.inReplyTo } : {}),
  });

  return { messageId: info.messageId || "" };
}

export interface BulkEmailMessage {
  to: string;
  subject: string;
  text: string;
  replyTo?: string;
  headline?: string;
  badge?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  lang?: MailLocale;
}

export async function sendBulkSupportEmails(
  messages: BulkEmailMessage[],
  delayMs = 450
): Promise<{ sent: number; failed: number; errors: Array<{ to: string; error: string }> }> {
  const cfg = getMailConfig();
  if (!cfg) {
    throw new Error("Variables SUPPORT_MAIL_USER / SUPPORT_MAIL_PASS non configurées.");
  }
  if (messages.length === 0) {
    return { sent: 0, failed: 0, errors: [] };
  }

  const transporter = nodemailer.createTransport({
    host: cfg.host,
    port: 465,
    secure: true,
    pool: true,
    maxConnections: 1,
    maxMessages: 100,
    auth: { user: cfg.user, pass: cfg.pass },
  });

  let sent = 0;
  let failed = 0;
  const errors: Array<{ to: string; error: string }> = [];

  try {
    for (let i = 0; i < messages.length; i++) {
      const m = messages[i];
      const locale: MailLocale = m.lang || "fr";
      const bodyText = `${m.text}${MAIL_CHROME[locale].plainSig}`;
      const bodyHtml = buildBrandedEmailHtml({
        text: m.text,
        headline: m.headline,
        badge: m.badge,
        ctaLabel: m.ctaLabel,
        ctaUrl: m.ctaUrl,
        lang: locale,
      });

      try {
        await transporter.sendMail({
          from: `"Support ApazPlayer" <${cfg.user}>`,
          to: m.to,
          replyTo: m.replyTo || cfg.user,
          subject: m.subject,
          text: bodyText,
          html: bodyHtml,
        });
        sent++;
      } catch (err) {
        failed++;
        errors.push({
          to: m.to,
          error: err instanceof Error ? err.message : "Erreur d'envoi SMTP",
        });
      }

      if (i < messages.length - 1 && delayMs > 0) {
        await new Promise((r) => setTimeout(r, delayMs));
      }
    }
  } finally {
    transporter.close();
  }

  return { sent, failed, errors };
}

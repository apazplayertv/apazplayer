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

const INBOX_CACHE_TTL_MS = 45_000;
const inboxCache = new Map<
  number,
  {
    expiresAt: number;
    data: { account: string; unreadCount: number; messages: InboxItem[] };
  }
>();

export function invalidateInboxCache(): void {
  inboxCache.clear();
}

export async function fetchInboxMessages(
  limit = 30,
  opts?: { forceRefresh?: boolean }
): Promise<{
  account: string;
  unreadCount: number;
  messages: InboxItem[];
}> {
  if (!opts?.forceRefresh) {
    const cached = inboxCache.get(limit);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }
  }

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
      const emptyResult = { account: cfg.user, unreadCount: 0, messages: [] as InboxItem[] };
      inboxCache.set(limit, { expiresAt: Date.now() + INBOX_CACHE_TTL_MS, data: emptyResult });
      return emptyResult;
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
    const result = { account: cfg.user, unreadCount, messages: items };
    inboxCache.set(limit, { expiresAt: Date.now() + INBOX_CACHE_TTL_MS, data: result });
    return result;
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
    invalidateInboxCache();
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

export type MailLocale = "fr" | "en" | "es" | "pt" | "ar" | "ja" | "zh" | "ru" | "de" | "it" | "nl" | "pl" | "tr";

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
  ja: {
    tagline: "すべてのデバイスで快適な視聴体験を。",
    officialBadge: "公式サポート",
    teamLabel: "サポートチーム",
    disclaimer: "ApazPlayerはソフトウェアメディアプレーヤー専用であり、チャンネルやコンテンツは提供しません。",
    dir: "ltr",
    plainSig: [
      "",
      "--",
      "ApazPlayer サポートチーム",
      "サイト: https://apazplayer.com",
      "ポータル: https://panel.apazplayer.com",
      "メール: support@apazplayer.com",
    ].join("\n"),
  },
  zh: {
    tagline: "在您的所有设备上畅享流畅观影体验。",
    officialBadge: "官方支持",
    teamLabel: "支持团队",
    disclaimer: "ApazPlayer 仅是一款软件媒体播放器，不提供任何频道或内容。",
    dir: "ltr",
    plainSig: [
      "",
      "--",
      "ApazPlayer 支持团队",
      "官网：https://apazplayer.com",
      "门户：https://panel.apazplayer.com",
      "邮箱：support@apazplayer.com",
    ].join("\n"),
  },
  ru: {
    tagline: "Дайте крылья вашим развлечениям.",
    officialBadge: "Официальная поддержка",
    teamLabel: "Команда поддержки",
    disclaimer: "ApazPlayer — исключительно программный медиаплеер. Каналы и контент не предоставляются.",
    dir: "ltr",
    plainSig: [
      "",
      "--",
      "Команда поддержки ApazPlayer",
      "Сайт: https://apazplayer.com",
      "Портал: https://panel.apazplayer.com",
      "E-mail: support@apazplayer.com",
    ].join("\n"),
  },
  de: {
    tagline: "Verleih deiner Unterhaltung Flügel.",
    officialBadge: "Offizieller Support",
    teamLabel: "Support-Team",
    disclaimer: "ApazPlayer ist ausschließlich ein Software-Mediaplayer. Es werden keine Sender oder Inhalte bereitgestellt.",
    dir: "ltr",
    plainSig: [
      "",
      "--",
      "ApazPlayer Support-Team",
      "Website: https://apazplayer.com",
      "Portal: https://panel.apazplayer.com",
      "E-Mail: support@apazplayer.com",
    ].join("\n"),
  },
  it: {
    tagline: "Dai le ali al tuo intrattenimento.",
    officialBadge: "Supporto Ufficiale",
    teamLabel: "Team di supporto",
    disclaimer: "ApazPlayer è esclusivamente un lettore multimediale software. Non viene fornito alcun canale o contenuto.",
    dir: "ltr",
    plainSig: [
      "",
      "--",
      "Team di supporto ApazPlayer",
      "Sito: https://apazplayer.com",
      "Portale: https://panel.apazplayer.com",
      "E-mail: support@apazplayer.com",
    ].join("\n"),
  },
  nl: {
    tagline: "Geef je entertainment vleugels.",
    officialBadge: "Officiële ondersteuning",
    teamLabel: "Supportteam",
    disclaimer: "ApazPlayer is uitsluitend een software-mediaspeler. Er worden geen zenders of content geleverd.",
    dir: "ltr",
    plainSig: [
      "",
      "--",
      "ApazPlayer Supportteam",
      "Website: https://apazplayer.com",
      "Portaal: https://panel.apazplayer.com",
      "E-mail: support@apazplayer.com",
    ].join("\n"),
  },
  pl: {
    tagline: "Dodaj skrzydeł swojej rozrywce.",
    officialBadge: "Oficjalne wsparcie",
    teamLabel: "Zespół wsparcia",
    disclaimer: "ApazPlayer jest wyłącznie odtwarzaczem multimedialnym. Nie dostarcza kanałów ani treści.",
    dir: "ltr",
    plainSig: [
      "",
      "--",
      "Zespół wsparcia ApazPlayer",
      "Strona: https://apazplayer.com",
      "Portal: https://panel.apazplayer.com",
      "E-mail: support@apazplayer.com",
    ].join("\n"),
  },
  tr: {
    tagline: "Eğlencenize kanat verin.",
    officialBadge: "Resmi Destek",
    teamLabel: "Destek Ekibi",
    disclaimer: "ApazPlayer yalnızca bir yazılım medya oynatıcısıdır. Hiçbir kanal veya içerik sağlanmaz.",
    dir: "ltr",
    plainSig: [
      "",
      "--",
      "ApazPlayer Destek Ekibi",
      "Web sitesi: https://apazplayer.com",
      "Portal: https://panel.apazplayer.com",
      "E-posta: support@apazplayer.com",
    ].join("\n"),
  },
};

export interface EmailCodeHighlight {
  label: string;
  value: string;
  hint?: string;
}

export interface EmailSecondaryBlock {
  badge?: string;
  title: string;
  body: string;
  codeLabel?: string;
  codeValue?: string;
  ctaLabel: string;
  ctaUrl: string;
}

function buildBrandedEmailHtml(params: {
  text: string;
  headline?: string;
  badge?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  highlightCode?: EmailCodeHighlight;
  secondaryBlock?: EmailSecondaryBlock;
  hidePlayerDisclaimer?: boolean;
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

  const highlightCodeHtml = params.highlightCode
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0 6px 0;border-collapse:separate;border-spacing:0;background-color:#0a1c36;border:1px solid #2a5f8f;border-radius:14px;">
        <tr>
          <td style="padding:14px 18px;text-align:${textAlign};">
            <div style="font-size:10.5px;font-weight:700;letter-spacing:0.9px;text-transform:uppercase;color:#8aa2bf;margin-bottom:6px;">${escapeHtml(
              params.highlightCode.label
            )}</div>
            <div style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:20px;font-weight:800;letter-spacing:1.6px;color:#fcd34d;">${escapeHtml(
              params.highlightCode.value
            )}</div>
            ${
              params.highlightCode.hint
                ? `<div style="font-size:11.5px;color:#9eb6d1;margin-top:5px;">${escapeHtml(
                    params.highlightCode.hint
                  )}</div>`
                : ""
            }
          </td>
        </tr>
      </table>`
    : "";

  const ctaHtml =
    params.ctaLabel && params.ctaUrl
      ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px 0 8px 0;border-collapse:collapse;">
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

  const secondaryBlockHtml = params.secondaryBlock
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:24px 0 4px 0;border-collapse:separate;border-spacing:0;background-color:#0d1a30;border:1px solid #6b5320;border-radius:16px;">
        <tr>
          <td style="padding:18px 20px;text-align:${textAlign};">
            ${
              params.secondaryBlock.badge
                ? `<div style="margin-bottom:8px;"><span style="display:inline-block;padding:4px 10px;border-radius:999px;background-color:#2b210d;border:1px solid #8a6a24;color:#fcd34d;font-size:10px;font-weight:800;letter-spacing:0.9px;text-transform:uppercase;">${escapeHtml(
                    params.secondaryBlock.badge
                  )}</span></div>`
                : ""
            }
            <div style="font-size:16px;font-weight:800;color:#ffffff;margin-bottom:6px;">${escapeHtml(
              params.secondaryBlock.title
            )}</div>
            <p style="margin:0 0 12px 0;font-size:13.5px;line-height:1.65;color:#cbd9ea;text-align:${textAlign};">${escapeHtml(
              params.secondaryBlock.body
            )}</p>
            ${
              params.secondaryBlock.codeValue
                ? `<div style="margin:0 0 14px 0;padding:10px 14px;border-radius:10px;background-color:#071124;border:1px solid #3d341c;">
                    ${
                      params.secondaryBlock.codeLabel
                        ? `<span style="font-size:11px;color:#9eb6d1;margin-right:8px;">${escapeHtml(
                            params.secondaryBlock.codeLabel
                          )}</span>`
                        : ""
                    }
                    <span style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:15px;font-weight:800;letter-spacing:1.2px;color:#fcd34d;">${escapeHtml(
                      params.secondaryBlock.codeValue
                    )}</span>
                  </div>`
                : ""
            }
            <table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
              <tr>
                <td align="center" bgcolor="#f59e0b" style="border-radius:999px;background-color:#f59e0b;">
                  <a href="${escapeHtml(
                    params.secondaryBlock.ctaUrl
                  )}" style="display:inline-block;padding:10px 20px;border-radius:999px;background-color:#f59e0b;color:#0b1120;font-size:13px;font-weight:800;text-decoration:none;">${escapeHtml(
                    params.secondaryBlock.ctaLabel
                  )} &rarr;</a>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>`
    : "";

  const footerMetaHtml = params.hidePlayerDisclaimer
    ? `Windows &middot; Android TV &middot; PlayStation 5 &middot; Samsung Tizen &middot; LG webOS`
    : `Windows &middot; Android TV &middot; PlayStation 5 &middot; Samsung Tizen &middot; LG webOS<br>${escapeHtml(
        chrome.disclaimer
      )}`;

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
              ${highlightCodeHtml}
              ${ctaHtml}
              ${secondaryBlockHtml}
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
                    ${footerMetaHtml}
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

export function isDeliverableEmail(email?: string | null): boolean {
  const e = String(email || "").trim().toLowerCase();
  if (!e || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) return false;
  if (e.endsWith(".local") || e.endsWith("@member.apazplayer.local")) return false;
  return true;
}

export async function sendSupportEmail(params: {
  to: string;
  subject: string;
  text: string;
  plainTextExtra?: string;
  inReplyTo?: string;
  replyTo?: string;
  includeSignature?: boolean;
  headline?: string;
  badge?: string;
  ctaLabel?: string;
  ctaUrl?: string;
  highlightCode?: EmailCodeHighlight;
  secondaryBlock?: EmailSecondaryBlock;
  hidePlayerDisclaimer?: boolean;
  lang?: MailLocale;
}): Promise<{ messageId: string }> {
  if (!isDeliverableEmail(params.to)) {
    return { messageId: "skipped-non-deliverable" };
  }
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
  const plainBody = params.plainTextExtra ? `${params.text}\n${params.plainTextExtra}` : params.text;
  const bodyText = params.includeSignature ? `${plainBody}${MAIL_CHROME[locale].plainSig}` : plainBody;
  const bodyHtml = params.includeSignature
    ? buildBrandedEmailHtml({
        text: params.text,
        headline: params.headline,
        badge: params.badge,
        ctaLabel: params.ctaLabel,
        ctaUrl: params.ctaUrl,
        highlightCode: params.highlightCode,
        secondaryBlock: params.secondaryBlock,
        hidePlayerDisclaimer: params.hidePlayerDisclaimer,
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

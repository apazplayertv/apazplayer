/**
 * Lightweight Telegram Bot alert helper for ApazPlayer admin notifications.
 *
 * Required env vars (Vercel + .env.local):
 * - TELEGRAM_BOT_TOKEN  (from @BotFather)
 * - TELEGRAM_CHAT_ID    (numeric chat/user ID that started the bot)
 *
 * Safe no-op when unconfigured and always bounded by a short timeout so
 * Telegram latency can never break payment webhooks or fulfillment.
 */

export interface TelegramInlineButton {
  text: string;
  url?: string;
  callback_data?: string;
}

export interface TelegramAlertResult {
  sent: boolean;
  skipped?: boolean;
  error?: string;
  messageId?: number;
}

export interface TelegramAlertPayload {
  title: string;
  lines: Array<string | null | undefined | false>;
  ctaLabel?: string;
  ctaUrl?: string;
  /** When true, sends without notification sound (default: false = audible alert). */
  silent?: boolean;
}

export function getTelegramConfig(): { token: string; chatId: string } | null {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim();
  if (!token || !chatId) return null;
  return { token, chatId };
}

export function isTelegramConfigured(): boolean {
  return getTelegramConfig() !== null;
}

export function escapeTelegramHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function escapeHtml(text: string): string {
  return escapeTelegramHtml(text);
}

function formatTelegramMessage(payload: TelegramAlertPayload): string {
  const header = `<b>${escapeHtml(payload.title)}</b>`;
  const bodyLines = payload.lines
    .filter((line): line is string => typeof line === "string" && line.length > 0)
    .map((line) => escapeHtml(line));

  const message = bodyLines.length > 0 ? `${header}\n\n${bodyLines.join("\n")}` : header;
  // Telegram sendMessage limit is 4096 characters.
  return message.length > 4000 ? `${message.slice(0, 3997)}...` : message;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const TELEGRAM_MAX_ATTEMPTS = 3;
const TELEGRAM_RETRY_DELAYS_MS = [800, 1600];
const TELEGRAM_TIMEOUT_MS = 7000;

export async function sendTelegramText(options: {
  text: string;
  parseMode?: "HTML" | null;
  buttons?: TelegramInlineButton[][];
  silent?: boolean;
  replyToMessageId?: number;
  chatId?: string;
}): Promise<TelegramAlertResult> {
  const cfg = getTelegramConfig();
  if (!cfg) {
    return { sent: false, skipped: true };
  }

  const targetChatId = options.chatId || cfg.chatId;
  const body: Record<string, unknown> = {
    chat_id: targetChatId,
    text: options.text.length > 4000 ? `${options.text.slice(0, 3997)}...` : options.text,
    disable_web_page_preview: true,
    disable_notification: Boolean(options.silent),
  };

  if (options.parseMode !== null) {
    body.parse_mode = options.parseMode ?? "HTML";
  }
  if (options.buttons && options.buttons.length > 0) {
    body.reply_markup = { inline_keyboard: options.buttons };
  }
  if (options.replyToMessageId) {
    body.reply_to_message_id = options.replyToMessageId;
  }

  let lastError = "Unknown error";

  for (let attempt = 1; attempt <= TELEGRAM_MAX_ATTEMPTS; attempt++) {
    try {
      const res = await fetch(`https://api.telegram.org/bot${cfg.token}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(TELEGRAM_TIMEOUT_MS),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => "");
        lastError = `HTTP ${res.status}`;
        console.error(
          `[telegram] sendMessage failed (attempt ${attempt}/${TELEGRAM_MAX_ATTEMPTS}):`,
          res.status,
          errText
        );

        // Retry on rate limits (429) or transient Telegram server errors (5xx).
        if ((res.status === 429 || res.status >= 500) && attempt < TELEGRAM_MAX_ATTEMPTS) {
          let delayMs = TELEGRAM_RETRY_DELAYS_MS[attempt - 1] ?? 1600;
          if (res.status === 429) {
            try {
              const parsed = JSON.parse(errText) as { parameters?: { retry_after?: number } };
              const retryAfterSec = parsed.parameters?.retry_after;
              if (typeof retryAfterSec === "number" && retryAfterSec > 0) {
                delayMs = Math.min(retryAfterSec * 1000, 5000);
              }
            } catch {
              // Keep default backoff delay.
            }
          }
          await sleep(delayMs);
          continue;
        }

        // Fallback to plain text if HTML formatting was rejected.
        if (options.parseMode !== null && res.status === 400) {
          const plain = options.text.replace(/<[^>]+>/g, "");
          return sendTelegramText({
            ...options,
            text: plain,
            parseMode: null,
          });
        }
        return { sent: false, error: lastError };
      }

      const data = (await res.json().catch(() => null)) as {
        result?: { message_id?: number };
      } | null;

      return { sent: true, messageId: data?.result?.message_id };
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
      console.error(
        `[telegram] sendMessage error (attempt ${attempt}/${TELEGRAM_MAX_ATTEMPTS}):`,
        lastError
      );
      if (attempt < TELEGRAM_MAX_ATTEMPTS) {
        await sleep(TELEGRAM_RETRY_DELAYS_MS[attempt - 1] ?? 1600);
        continue;
      }
    }
  }

  return { sent: false, error: lastError };
}

export async function sendTelegramChatAction(
  action: "typing" = "typing",
  chatId?: string
): Promise<void> {
  const cfg = getTelegramConfig();
  if (!cfg) return;
  try {
    await fetch(`https://api.telegram.org/bot${cfg.token}/sendChatAction`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId || cfg.chatId, action }),
      signal: AbortSignal.timeout(4000),
    });
  } catch {
    // Non-critical UX hint.
  }
}

export async function answerTelegramCallbackQuery(
  callbackQueryId: string,
  text?: string,
  showAlert = false
): Promise<void> {
  const cfg = getTelegramConfig();
  if (!cfg) return;
  try {
    await fetch(`https://api.telegram.org/bot${cfg.token}/answerCallbackQuery`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        callback_query_id: callbackQueryId,
        ...(text ? { text: text.slice(0, 190) } : {}),
        show_alert: showAlert,
      }),
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    // Non-critical.
  }
}

export async function editTelegramMessageText(options: {
  chatId: string;
  messageId: number;
  text: string;
  buttons?: TelegramInlineButton[][];
}): Promise<void> {
  const cfg = getTelegramConfig();
  if (!cfg) return;
  try {
    await fetch(`https://api.telegram.org/bot${cfg.token}/editMessageText`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: options.chatId,
        message_id: options.messageId,
        text: options.text.length > 4000 ? `${options.text.slice(0, 3997)}...` : options.text,
        parse_mode: "HTML",
        disable_web_page_preview: true,
        reply_markup: { inline_keyboard: options.buttons || [] },
      }),
      signal: AbortSignal.timeout(6000),
    });
  } catch {
    // Non-critical.
  }
}

export async function downloadTelegramFile(
  fileId: string
): Promise<{ buffer: Buffer; filePath: string } | null> {
  const cfg = getTelegramConfig();
  if (!cfg || !fileId) return null;

  try {
    const infoRes = await fetch(
      `https://api.telegram.org/bot${cfg.token}/getFile?file_id=${encodeURIComponent(fileId)}`,
      { signal: AbortSignal.timeout(8000) }
    );
    if (!infoRes.ok) return null;
    const info = (await infoRes.json()) as {
      ok?: boolean;
      result?: { file_path?: string; file_size?: number };
    };
    const filePath = info.result?.file_path;
    if (!info.ok || !filePath) return null;
    if (info.result?.file_size && info.result.file_size > 15 * 1024 * 1024) {
      return null;
    }

    const fileRes = await fetch(
      `https://api.telegram.org/file/bot${cfg.token}/${filePath}`,
      { signal: AbortSignal.timeout(15000) }
    );
    if (!fileRes.ok) return null;
    const arr = await fileRes.arrayBuffer();
    return { buffer: Buffer.from(arr), filePath };
  } catch (err) {
    console.error("[telegram] downloadFile error:", err instanceof Error ? err.message : String(err));
    return null;
  }
}

export async function sendAdminTelegramAlert(
  payload: TelegramAlertPayload
): Promise<TelegramAlertResult> {
  const buttons =
    payload.ctaLabel && payload.ctaUrl
      ? [[{ text: payload.ctaLabel, url: payload.ctaUrl }]]
      : undefined;

  return sendTelegramText({
    text: formatTelegramMessage(payload),
    parseMode: "HTML",
    buttons,
    silent: payload.silent,
  });
}

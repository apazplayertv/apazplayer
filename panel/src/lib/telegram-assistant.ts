import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { collectDailyReportStats } from "./daily-telegram-report";
import { fulfillCompletedPayment } from "./payments/fulfillment";
import {
  cancelStripePaymentIntent,
  captureStripePaymentIntent,
  getStripe,
  isStripeConfigured,
} from "./payments/stripe";
import {
  downloadTelegramFile,
  escapeTelegramHtml,
  sendTelegramText,
  type TelegramInlineButton,
} from "./telegram";
import { deriveDeviceMemberCode } from "./vip-auth";

const CALLBACK_PREFIX = "adm1:";
const PENDING_TTL_SEC = 15 * 60;
const MEMORY_ACTION = "telegram.assistant_turn";
const MEMORY_WINDOW_MS = 30 * 60 * 1000;
const MEMORY_MAX_TURNS = 4;

/**
 * Normalizes LLM output into safe, clean Telegram HTML:
 * - Converts stray Markdown (**bold**, __bold__, `code`, ### heading) to HTML
 * - Wraps bare MAC and IPv4 addresses in <code> so Telegram does not link them as times/URLs
 * - Turns "/VIP" into "VIP" so Telegram does not render a fake clickable bot command
 */
export function formatTelegramAssistantHtml(raw: string): string {
  if (!raw) return "";
  let text = raw.replace(/\r\n/g, "\n").trim();

  // Convert fenced code blocks first.
  text = text.replace(/```(?:\w+)?\n?([\s\S]*?)```/g, (_, code: string) => {
    return `<pre>${escapeTelegramHtml(code.trim())}</pre>`;
  });

  // Convert Markdown headings (### Title -> <b>Title</b>).
  text = text.replace(/^#{1,6}\s+(.+)$/gm, (_, h: string) => `<b>${h.trim()}</b>`);

  // Convert Markdown inline code, bold, and italic.
  text = text.replace(/`([^`\n]+)`/g, (_, code: string) => `<code>${escapeTelegramHtml(code)}</code>`);
  text = text.replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>");
  text = text.replace(/__([^_\n]+)__/g, "<b>$1</b>");

  // Protect existing allowed HTML tags while post-processing plain text segments.
  const segments = text.split(/(<\/?(?:b|i|code|pre|u|s)>|<a\s+href="[^"]+">|<\/a>)/gi);
  let insideCode = false;
  let insideAnchor = false;
  const processed = segments.map((seg) => {
    const lower = seg.toLowerCase();
    if (lower === "<code>" || lower === "<pre>") {
      insideCode = true;
      return seg;
    }
    if (lower === "</code>" || lower === "</pre>") {
      insideCode = false;
      return seg;
    }
    if (lower.startsWith("<a ")) {
      insideAnchor = true;
      return seg;
    }
    if (lower === "</a>") {
      insideAnchor = false;
      return seg;
    }
    if (/^<\/?(?:b|i|u|s)>$/i.test(seg)) {
      return seg;
    }

    if (insideCode || insideAnchor) return seg;

    // Escape any stray angle brackets in plain text so Telegram HTML parser never breaks.
    let s = escapeTelegramHtml(seg);
    // Replace "/VIP" (not preceded by a URL char) so it doesn't become a bogus command link.
    s = s.replace(/(^|[\s(])\/VIP\b/gi, "$1VIP");
    // Wrap bare MAC addresses in <code> so segments like 36:01 aren't auto-linked as times.
    s = s.replace(/\b([0-9A-Fa-f]{2}(?::[0-9A-Fa-f]{2}){5})\b/g, "<code>$1</code>");
    // Wrap bare IPv4 addresses in <code> so Telegram doesn't turn them into https:// links.
    s = s.replace(/\b((?:\d{1,3}\.){3}\d{1,3})\b/g, "<code>$1</code>");
    return s;
  });

  return processed.join("");
}

function formatAgeCompact(seconds: number): string {
  if (seconds < 60) return `${seconds} sec`;
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins} min ${seconds % 60} sec`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ${mins % 60}m`;
  const days = Math.floor(hours / 24);
  return `${days}j ${hours % 24}h`;
}

async function loadRecentAssistantMemory(
  admin: SupabaseClient
): Promise<Array<{ role: "user" | "assistant"; content: string }>> {
  try {
    const sinceIso = new Date(Date.now() - MEMORY_WINDOW_MS).toISOString();
    const { data } = await admin
      .from("audit_logs")
      .select("metadata, created_at")
      .eq("actor_role", "telegram_admin")
      .eq("action", MEMORY_ACTION)
      .gte("created_at", sinceIso)
      .order("created_at", { ascending: false })
      .limit(MEMORY_MAX_TURNS);

    const rows = (data || []).reverse();
    const history: Array<{ role: "user" | "assistant"; content: string }> = [];
    for (const row of rows) {
      const meta = (row.metadata || {}) as { user?: string; assistant?: string };
      if (meta.user && meta.assistant) {
        history.push({ role: "user", content: String(meta.user).slice(0, 600) });
        history.push({ role: "assistant", content: String(meta.assistant).slice(0, 900) });
      }
    }
    return history;
  } catch {
    return [];
  }
}

async function saveAssistantMemoryTurn(
  admin: SupabaseClient,
  userText: string,
  assistantHtml: string
): Promise<void> {
  try {
    const plainAssistant = assistantHtml.replace(/<[^>]+>/g, "").trim();
    await admin.from("audit_logs").insert({
      actor_role: "telegram_admin",
      action: MEMORY_ACTION,
      target_type: "telegram_chat",
      target_id: "admin",
      metadata: {
        user: userText.slice(0, 600),
        assistant: plainAssistant.slice(0, 900),
      },
    });
  } catch {
    // Non-critical conversation memory.
  }
}

export type PendingTelegramAction =
  | {
      kind: "extend_trial";
      deviceId: string;
      mac: string;
      days: number;
      label: string;
      exp: number;
    }
  | {
      kind: "set_status";
      deviceId: string;
      mac: string;
      status: "trial" | "active" | "suspended" | "banned";
      days?: number;
      label: string;
      exp: number;
    }
  | {
      kind: "ip_rule";
      ruleKind: "allow_ip" | "block_ip" | "block_asn";
      value: string;
      note: string;
      label: string;
      exp: number;
    }
  | {
      kind: "add_note";
      deviceId: string;
      mac: string;
      note: string;
      label: string;
      exp: number;
    }
  | {
      kind: "stripe_capture";
      paymentId: string;
      orderCode: string;
      amountStr: string;
      label: string;
      exp: number;
    }
  | {
      kind: "stripe_cancel_auth";
      paymentId: string;
      orderCode: string;
      amountStr: string;
      label: string;
      exp: number;
    };

function getSigningSecret(): string {
  return (
    process.env.TELEGRAM_WEBHOOK_SECRET?.trim() ||
    process.env.SESSION_SECRET_HEX?.trim() ||
    ""
  );
}

/**
 * Compact HMAC-signed action token stored in Telegram callback_data (<= 64 bytes limit).
 * Wait: Telegram limits callback_data to 64 bytes! So for arbitrary payloads we keep a
 * short deterministic UUID stored in `audit_logs` (action='telegram.pending_action').
 */
type PendingActionInput = PendingTelegramAction extends infer T
  ? T extends PendingTelegramAction
    ? Omit<T, "exp">
    : never
  : never;

export async function createPendingActionToken(
  admin: SupabaseClient,
  action: PendingActionInput
): Promise<{ confirmData: string; cancelData: string }> {
  const token = crypto.randomBytes(6).toString("hex");
  const full: PendingTelegramAction = {
    ...(action as PendingTelegramAction),
    exp: Math.floor(Date.now() / 1000) + PENDING_TTL_SEC,
  };
  await admin.from("audit_logs").insert({
    actor_role: "telegram_admin",
    action: "telegram.pending_action",
    target_type: "telegram_action",
    target_id: token,
    metadata: full as unknown as Record<string, unknown>,
  });
  return {
    confirmData: `${CALLBACK_PREFIX}ok:${token}`,
    cancelData: `${CALLBACK_PREFIX}no:${token}`,
  };
}

export async function consumePendingActionToken(
  admin: SupabaseClient,
  callbackData: string
): Promise<{
  decision: "ok" | "no";
  action?: PendingTelegramAction;
  error?: string;
}> {
  if (!callbackData.startsWith(CALLBACK_PREFIX)) {
    return { decision: "no", error: "Action inconnue." };
  }
  const parts = callbackData.slice(CALLBACK_PREFIX.length).split(":");
  const decision = parts[0] === "ok" ? "ok" : parts[0] === "no" ? "no" : null;
  const token = parts[1] || "";
  if (!decision || !/^[a-f0-9]{12}$/.test(token)) {
    return { decision: "no", error: "Jeton d'action invalide." };
  }

  const { data: row } = await admin
    .from("audit_logs")
    .select("id, metadata")
    .eq("action", "telegram.pending_action")
    .eq("target_id", token)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!row) {
    return { decision, error: "Action expirée ou déjà traitée." };
  }

  const meta = (row.metadata || {}) as PendingTelegramAction & { used?: boolean };
  if (meta.used) {
    return { decision, error: "Action déjà exécutée." };
  }

  // Mark as used immediately to prevent replay.
  await admin
    .from("audit_logs")
    .update({ metadata: { ...meta, used: true } })
    .eq("id", row.id);

  if (meta.exp && meta.exp < Math.floor(Date.now() / 1000)) {
    return { decision, error: "Délai expiré (15 min)." };
  }

  return { decision, action: meta };
}

export async function executePendingTelegramAction(
  admin: SupabaseClient,
  action: PendingTelegramAction
): Promise<{ ok: boolean; summary: string }> {
  const now = new Date();
  if (action.kind === "extend_trial") {
    const { data: dev } = await admin
      .from("devices")
      .select("id, mac_address, trial_ends_at, note")
      .eq("id", action.deviceId)
      .maybeSingle();
    if (!dev) return { ok: false, summary: "Appareil introuvable." };

    const base =
      dev.trial_ends_at && new Date(dev.trial_ends_at) > now
        ? new Date(dev.trial_ends_at)
        : now;
    const newEnd = new Date(base.getTime() + action.days * 86400 * 1000);
    const { error } = await admin
      .from("devices")
      .update({
        trial_ends_at: newEnd.toISOString(),
        status: "trial",
        updated_at: now.toISOString(),
      })
      .eq("id", dev.id);
    if (error) return { ok: false, summary: error.message };

    await admin.from("audit_logs").insert({
      actor_role: "telegram_admin",
      action: "device.extend_trial",
      target_type: "device",
      target_id: dev.id,
      metadata: { mac: dev.mac_address, days: action.days, new_trial_ends_at: newEnd.toISOString() },
    });

    return {
      ok: true,
      summary: `✅ Essai prolongé de +${action.days}j pour <code>${escapeTelegramHtml(dev.mac_address)}</code>\nNouvelle fin : <b>${formatParisDate(newEnd.toISOString())}</b>`,
    };
  }

  if (action.kind === "set_status") {
    const patch: Record<string, unknown> = {
      status: action.status,
      updated_at: now.toISOString(),
    };
    if (action.status === "active") {
      const days = action.days && action.days > 0 ? action.days : 365;
      patch.license_activated_at = now.toISOString();
      patch.license_expires_at = new Date(now.getTime() + days * 86400 * 1000).toISOString();
    }
    const { error } = await admin.from("devices").update(patch).eq("id", action.deviceId);
    if (error) return { ok: false, summary: error.message };

    await admin.from("audit_logs").insert({
      actor_role: "telegram_admin",
      action: "device.set_status",
      target_type: "device",
      target_id: action.deviceId,
      metadata: { mac: action.mac, status: action.status, days: action.days ?? null },
    });

    return {
      ok: true,
      summary: `✅ Statut de <code>${escapeTelegramHtml(action.mac)}</code> mis à jour : <b>${escapeTelegramHtml(action.status)}</b>`,
    };
  }

  if (action.kind === "ip_rule") {
    const { error } = await admin.from("ip_guard_rules").upsert(
      {
        kind: action.ruleKind,
        value: action.value.trim(),
        note: action.note || "Ajouté via Telegram",
        created_by: "telegram_admin",
      },
      { onConflict: "kind,value" }
    );
    if (error) return { ok: false, summary: error.message };

    await admin.from("audit_logs").insert({
      actor_role: "telegram_admin",
      action: "ip_guard.rule_upsert",
      target_type: "ip_guard_rule",
      target_id: action.value,
      metadata: { kind: action.ruleKind, note: action.note },
    });

    return {
      ok: true,
      summary: `✅ Règle IP Guard enregistrée : <b>${escapeTelegramHtml(action.ruleKind)}</b> → <code>${escapeTelegramHtml(action.value)}</code>`,
    };
  }

  if (action.kind === "add_note") {
    const { data: dev } = await admin
      .from("devices")
      .select("note")
      .eq("id", action.deviceId)
      .maybeSingle();
    const prev = (dev?.note || "").trim();
    const next = prev ? `${prev} | ${action.note}` : action.note;
    const { error } = await admin
      .from("devices")
      .update({ note: next.slice(0, 500), updated_at: now.toISOString() })
      .eq("id", action.deviceId);
    if (error) return { ok: false, summary: error.message };

    return {
      ok: true,
      summary: `✅ Note ajoutée à <code>${escapeTelegramHtml(action.mac)}</code> : ${escapeTelegramHtml(action.note)}`,
    };
  }

  if (action.kind === "stripe_capture") {
    if (!isStripeConfigured()) {
      return { ok: false, summary: "⚠️ Stripe n'est pas configuré." };
    }
    const { data: payment } = await admin
      .from("payments")
      .select("*")
      .eq("id", action.paymentId)
      .maybeSingle();
    if (!payment) return { ok: false, summary: "Paiement introuvable." };
    if (payment.status === "completed") {
      return { ok: true, summary: `ℹ️ Paiement <b>${escapeTelegramHtml(action.orderCode)}</b> déjà encaissé.` };
    }
    if (payment.status === "cancelled") {
      return { ok: false, summary: `⚠️ Empreinte <b>${escapeTelegramHtml(action.orderCode)}</b> déjà annulée.` };
    }

    const meta = (payment.metadata || {}) as Record<string, unknown>;
    let piId =
      typeof meta.stripe_payment_intent_id === "string" && meta.stripe_payment_intent_id.trim()
        ? meta.stripe_payment_intent_id.trim()
        : null;
    if (!piId && typeof payment.provider_order_id === "string" && payment.provider_order_id.startsWith("cs_")) {
      try {
        const session = await getStripe().checkout.sessions.retrieve(payment.provider_order_id);
        piId =
          typeof session.payment_intent === "string"
            ? session.payment_intent
            : session.payment_intent?.id || null;
      } catch (err) {
        console.error("[telegram/capture] session lookup failed:", err);
      }
    }
    if (!piId) {
      return { ok: false, summary: "Empreinte Stripe (PaymentIntent) introuvable." };
    }

    try {
      const pi = await getStripe().paymentIntents.retrieve(piId);
      if (pi.status === "requires_capture") {
        await captureStripePaymentIntent(piId);
      } else if (pi.status !== "succeeded") {
        return { ok: false, summary: `⚠️ Statut Stripe invalide : <code>${escapeTelegramHtml(pi.status)}</code>` };
      }

      await admin
        .from("payments")
        .update({
          metadata: {
            ...meta,
            stripe_payment_intent_id: piId,
            stripe_auth_status: "captured",
            stripe_captured_at: now.toISOString(),
            stripe_captured_by: "telegram_admin",
          },
        })
        .eq("id", payment.id);

      await fulfillCompletedPayment({
        paymentId: payment.id,
        providerEventId: `telegram_capture_${piId}`,
        customerEmail: payment.customer_email,
      });

      await admin.from("audit_logs").insert({
        actor_role: "telegram_admin",
        action: "admin.stripe.capture",
        target_type: "payment",
        target_id: payment.id,
        metadata: {
          stripe_payment_intent_id: piId,
          tracking_code: meta.order_ticket_code || null,
          amount_cents: payment.amount_cents,
          source: "telegram",
        },
      });

      return {
        ok: true,
        summary: `✅ Paiement <b>${escapeTelegramHtml(action.orderCode)}</b> (${escapeTelegramHtml(action.amountStr)}) encaissé sur Stripe !`,
      };
    } catch (err) {
      return {
        ok: false,
        summary: `⚠️ Échec capture Stripe : ${escapeTelegramHtml((err as Error).message || "erreur")}`,
      };
    }
  }

  if (action.kind === "stripe_cancel_auth") {
    if (!isStripeConfigured()) {
      return { ok: false, summary: "⚠️ Stripe n'est pas configuré." };
    }
    const { data: payment } = await admin
      .from("payments")
      .select("*")
      .eq("id", action.paymentId)
      .maybeSingle();
    if (!payment) return { ok: false, summary: "Paiement introuvable." };
    if (payment.status === "completed") {
      return { ok: false, summary: `⚠️ Paiement <b>${escapeTelegramHtml(action.orderCode)}</b> déjà encaissé.` };
    }
    if (payment.status === "cancelled") {
      return { ok: true, summary: `ℹ️ Empreinte <b>${escapeTelegramHtml(action.orderCode)}</b> déjà annulée.` };
    }

    const meta = (payment.metadata || {}) as Record<string, unknown>;
    let piId =
      typeof meta.stripe_payment_intent_id === "string" && meta.stripe_payment_intent_id.trim()
        ? meta.stripe_payment_intent_id.trim()
        : null;
    if (!piId && typeof payment.provider_order_id === "string" && payment.provider_order_id.startsWith("cs_")) {
      try {
        const session = await getStripe().checkout.sessions.retrieve(payment.provider_order_id);
        piId =
          typeof session.payment_intent === "string"
            ? session.payment_intent
            : session.payment_intent?.id || null;
      } catch (err) {
        console.error("[telegram/cancel-auth] session lookup failed:", err);
      }
    }

    try {
      if (piId) {
        const pi = await getStripe().paymentIntents.retrieve(piId);
        if (
          pi.status === "requires_capture" ||
          pi.status === "requires_payment_method" ||
          pi.status === "requires_confirmation"
        ) {
          await cancelStripePaymentIntent(piId);
        }
      }

      const cancelledAt = now.toISOString();
      await admin
        .from("payments")
        .update({
          status: "cancelled",
          metadata: {
            ...meta,
            stripe_payment_intent_id: piId,
            stripe_auth_status: "cancelled",
            stripe_cancelled_at: cancelledAt,
            stripe_cancelled_by: "telegram_admin",
          },
        })
        .eq("id", payment.id);

      const orderCode =
        typeof meta.order_ticket_code === "string" ? meta.order_ticket_code.trim() : null;
      if (orderCode) {
        const { data: ticket } = await admin
          .from("support_tickets")
          .select("id")
          .eq("ticket_code", orderCode)
          .maybeSingle();
        if (ticket?.id) {
          await admin.from("support_messages").insert({
            ticket_id: ticket.id,
            sender: "admin",
            body: "❌ Empreinte Stripe annulée manuellement par l'équipe. Aucun montant n'a été débité sur votre carte.",
          });
          await admin
            .from("support_tickets")
            .update({
              status: "resolved",
              unread_by_admin: false,
              unread_by_user: true,
              updated_at: cancelledAt,
            })
            .eq("id", ticket.id);
        }
      }

      await admin.from("audit_logs").insert({
        actor_role: "telegram_admin",
        action: "admin.stripe.cancel_auth",
        target_type: "payment",
        target_id: payment.id,
        metadata: {
          stripe_payment_intent_id: piId,
          tracking_code: orderCode,
          amount_cents: payment.amount_cents,
          source: "telegram",
        },
      });

      return {
        ok: true,
        summary: `❌ Empreinte <b>${escapeTelegramHtml(action.orderCode)}</b> (${escapeTelegramHtml(action.amountStr)}) annulée sur Stripe (aucun débit).`,
      };
    } catch (err) {
      return {
        ok: false,
        summary: `⚠️ Échec annulation Stripe : ${escapeTelegramHtml((err as Error).message || "erreur")}`,
      };
    }
  }

  return { ok: false, summary: "Type d'action non supporté." };
}

function formatParisDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("fr-FR", {
      timeZone: "Europe/Paris",
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 16);
  }
}

export async function transcribeTelegramVoice(fileId: string): Promise<string | null> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) return null;

  const dl = await downloadTelegramFile(fileId);
  if (!dl) return null;

  try {
    const ext = dl.filePath.split(".").pop()?.toLowerCase() || "ogg";
    const mime =
      ext === "mp3"
        ? "audio/mpeg"
        : ext === "m4a"
          ? "audio/mp4"
          : ext === "wav"
            ? "audio/wav"
            : "audio/ogg";

    const form = new FormData();
    form.append("model", "whisper-1");
    form.append("language", "fr");
    form.append(
      "prompt",
      "ApazPlayer, Pass VIP, Xtream, M3U, PS5, Android TV, LG webOS, Samsung Tizen, IP Guard, Turnstile, MAC, MEM, TKT, BON, catalogue, playlist."
    );
    form.append(
      "file",
      new Blob([new Uint8Array(dl.buffer)], { type: mime }),
      `voice.${ext}`
    );

    const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form,
      signal: AbortSignal.timeout(20000),
    });

    if (!res.ok) {
      console.error("[telegram-assistant] Whisper HTTP error:", res.status);
      return null;
    }
    const data = (await res.json()) as { text?: string };
    return data.text?.trim() || null;
  } catch (err) {
    console.error("[telegram-assistant] Whisper error:", err instanceof Error ? err.message : String(err));
    return null;
  }
}

// ============================================================================
// Read-only DB tool implementations for OpenAI function calling
// ============================================================================

async function toolGetRecentConnections(
  admin: SupabaseClient,
  args: { hours?: number; app_version?: string; country_code?: string; limit?: number }
) {
  const hours = Math.min(Math.max(Number(args.hours) || 1, 0.25), 168);
  const limit = Math.min(Math.max(Number(args.limit) || 25, 1), 60);
  const sinceIso = new Date(Date.now() - hours * 3600 * 1000).toISOString();

  let q = admin
    .from("devices")
    .select(
      "id, mac_address, platform, app_version, country_code, city, status, trial_ends_at, license_expires_at, note, last_ip, created_at, last_seen_at, last_heartbeat_at, live_state, local_sources_count, handshake_count, contact_email"
    )
    .gte("last_seen_at", sinceIso)
    .order("last_seen_at", { ascending: false })
    .limit(limit);

  if (args.app_version) q = q.eq("app_version", args.app_version.trim());
  if (args.country_code) q = q.eq("country_code", args.country_code.trim().toUpperCase());

  const { data: devs } = await q;
  const rows = devs || [];
  if (rows.length === 0) {
    return { window_hours: hours, count: 0, devices: [] };
  }

  const ids = rows.map((d) => d.id);
  const ips = Array.from(new Set(rows.map((d) => d.last_ip).filter(Boolean))) as string[];

  const [plRes, evRes, ipRes, syncRes] = await Promise.all([
    admin.from("device_playlists").select("device_id, name, type").in("device_id", ids),
    admin
      .from("vip_analytics_events")
      .select("device_id, event_name, label, duration_ms, created_at")
      .in("device_id", ids)
      .gte("created_at", sinceIso)
      .order("created_at", { ascending: true })
      .limit(300),
    ips.length > 0
      ? admin
          .from("ip_guard_events")
          .select("ip, action, reason, risk_score, org, created_at")
          .in("ip", ips)
          .gte("created_at", sinceIso)
          .order("created_at", { ascending: false })
          .limit(100)
      : Promise.resolve({ data: [] }),
    admin.from("account_devices").select("device_id, sync_enabled").in("device_id", ids),
  ]);

  const plByDev = new Map<string, number>();
  for (const p of plRes.data || []) {
    plByDev.set(p.device_id, (plByDev.get(p.device_id) || 0) + 1);
  }

  const syncedByDev = new Map<string, boolean>();
  for (const s of (syncRes.data || []) as Array<{ device_id: string; sync_enabled?: boolean }>) {
    syncedByDev.set(s.device_id, Boolean(s.sync_enabled));
  }

  const evByDev = new Map<string, Array<{ event: string; label: string; at: string; dur_s?: number }>>();
  const vipDurByDev = new Map<string, number>();
  for (const e of evRes.data || []) {
    if (!e.device_id) continue;
    const list = evByDev.get(e.device_id) || [];
    list.push({
      event: e.event_name,
      label: e.label,
      at: formatParisDate(e.created_at),
      ...(e.duration_ms ? { dur_s: Math.round(e.duration_ms / 1000) } : {}),
    });
    evByDev.set(e.device_id, list);
    if (typeof e.duration_ms === "number" && e.duration_ms > 0) {
      const prev = vipDurByDev.get(e.device_id) || 0;
      if (e.duration_ms > prev) vipDurByDev.set(e.device_id, e.duration_ms);
    }
  }

  const ipByAddr = new Map<string, { action: string; reason: string; risk: number; org: string | null }>();
  for (const g of ipRes.data || []) {
    if (!ipByAddr.has(g.ip)) {
      ipByAddr.set(g.ip, {
        action: g.action,
        reason: g.reason,
        risk: g.risk_score,
        org: g.org,
      });
    }
  }

  return {
    window_hours: hours,
    count: rows.length,
    devices: rows.map((d) => {
      const ageSec = Math.max(
        0,
        Math.round((new Date(d.last_seen_at).getTime() - new Date(d.created_at).getTime()) / 1000)
      );
      const vipSessionMs = vipDurByDev.get(d.id) || 0;
      const evs = evByDev.get(d.id) || [];
      const claimedFreeOffer =
        /1\s*(?:mois|an)\s*offert/i.test(d.note || "") ||
        evs.some((e) => e.event === "free_year_claimed");
      return {
        id: d.id,
        mac: d.mac_address,
        vip_code: deriveDeviceMemberCode(d.id),
        platform: d.platform,
        version: d.app_version,
        location: [d.country_code, d.city].filter(Boolean).join(" "),
        status: d.status,
        note: d.note || "",
        offer_label: claimedFreeOffer ? "Offre +14 jours offerts (VIP)" : null,
        trial_ends: formatParisDate(d.trial_ends_at),
        license_expires: d.license_expires_at ? formatParisDate(d.license_expires_at) : null,
        first_seen: formatParisDate(d.created_at),
        last_seen: formatParisDate(d.last_seen_at),
        device_age: formatAgeCompact(ageSec),
        vip_session_duration: vipSessionMs > 0 ? formatAgeCompact(Math.round(vipSessionMs / 1000)) : null,
        live_state: d.live_state,
        handshakes: d.handshake_count,
        local_sources: d.local_sources_count || 0,
        cloud_playlists: plByDev.get(d.id) || 0,
        sync_linked: syncedByDev.has(d.id),
        sync_enabled: syncedByDev.get(d.id) || false,
        ip: d.last_ip,
        ip_guard: d.last_ip ? ipByAddr.get(d.last_ip) || null : null,
        vip_events: evs,
      };
    }),
  };
}

async function toolGetDeviceDetails(admin: SupabaseClient, query: string) {
  const clean = query.trim();
  if (!clean) return { error: "Requête vide." };

  let q = admin
    .from("devices")
    .select(
      "id, mac_address, platform, app_version, country_code, city, status, trial_ends_at, license_expires_at, note, last_ip, created_at, last_seen_at, last_heartbeat_at, live_state, local_sources_count, handshake_count, contact_email, contact_name"
    )
    .limit(5);

  if (/^[0-9a-f-]{36}$/i.test(clean)) {
    q = q.eq("id", clean);
  } else if (/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/i.test(clean)) {
    q = q.ilike("mac_address", clean);
  } else {
    q = q.or(`city.ilike.%${clean}%,country_code.ilike.${clean},mac_address.ilike.%${clean}%,contact_email.ilike.%${clean}%`);
  }

  const { data: devs } = await q;
  if (!devs || devs.length === 0) return { count: 0, devices: [] };

  const d = devs[0];
  const [plRes, evRes, payRes, ipRes] = await Promise.all([
    admin.from("device_playlists").select("name, type, host_preview, created_at").eq("device_id", d.id),
    admin
      .from("vip_analytics_events")
      .select("event_name, category, label, duration_ms, metadata, created_at")
      .eq("device_id", d.id)
      .order("created_at", { ascending: false })
      .limit(25),
    admin
      .from("payments")
      .select("provider, kind, amount_cents, currency, status, created_at")
      .eq("device_id", d.id)
      .order("created_at", { ascending: false })
      .limit(10),
    d.last_ip
      ? admin
          .from("ip_guard_events")
          .select("action, reason, risk_score, org, flags, created_at")
          .eq("ip", d.last_ip)
          .order("created_at", { ascending: false })
          .limit(5)
      : Promise.resolve({ data: [] }),
  ]);

  return {
    device: {
      ...d,
      vip_code: deriveDeviceMemberCode(d.id),
      created_paris: formatParisDate(d.created_at),
      last_seen_paris: formatParisDate(d.last_seen_at),
      trial_ends_paris: formatParisDate(d.trial_ends_at),
    },
    playlists: plRes.data || [],
    vip_events: (evRes.data || []).map((e) => ({
      ...e,
      at_paris: formatParisDate(e.created_at),
    })),
    payments: payRes.data || [],
    ip_guard: ipRes.data || [],
    other_matches: devs.slice(1).map((x) => ({ id: x.id, mac: x.mac_address, loc: `${x.country_code} ${x.city}` })),
  };
}

async function toolGetVersionFunnel(admin: SupabaseClient, hours = 24) {
  const w = Math.min(Math.max(Number(hours) || 24, 1), 168);
  const sinceIso = new Date(Date.now() - w * 3600 * 1000).toISOString();

  const [devRes, plRes, evRes] = await Promise.all([
    admin
      .from("devices")
      .select("id, app_version, local_sources_count, handshake_count, note, status")
      .gte("created_at", sinceIso)
      .limit(1000),
    admin.from("device_playlists").select("device_id").gte("created_at", sinceIso).limit(1000),
    admin
      .from("vip_analytics_events")
      .select("device_id, event_name")
      .gte("created_at", sinceIso)
      .limit(1500),
  ]);

  const plSet = new Set((plRes.data || []).map((p) => p.device_id));
  const vipSet = new Set((evRes.data || []).filter((e) => e.device_id).map((e) => e.device_id));
  const byVer: Record<string, { total: number; vip: number; cloud_pl: number; local_src: number; pass_1m: number; repeat: number }> = {};

  for (const d of devRes.data || []) {
    const v = d.app_version || "unknown";
    if (!byVer[v]) byVer[v] = { total: 0, vip: 0, cloud_pl: 0, local_src: 0, pass_1m: 0, repeat: 0 };
    byVer[v].total++;
    if (vipSet.has(d.id)) byVer[v].vip++;
    if (plSet.has(d.id)) byVer[v].cloud_pl++;
    if ((d.local_sources_count || 0) > 0) byVer[v].local_src++;
    if (/1 mois/i.test(d.note || "")) byVer[v].pass_1m++;
    if ((d.handshake_count || 0) > 1) byVer[v].repeat++;
  }

  return { window_hours: w, total_new: (devRes.data || []).length, by_version: byVer };
}

async function toolGetPaymentsSummary(admin: SupabaseClient, hours = 24) {
  const w = Math.min(Math.max(Number(hours) || 24, 1), 720);
  const sinceIso = new Date(Date.now() - w * 3600 * 1000).toISOString();
  const { data } = await admin
    .from("payments")
    .select("id, provider, kind, amount_cents, currency, status, customer_email, created_at, completed_at")
    .gte("created_at", sinceIso)
    .order("created_at", { ascending: false })
    .limit(50);

  const rows = data || [];
  const completed = rows.filter((r) => r.status === "completed");
  const revenueEur = completed.reduce((s, r) => s + (r.amount_cents || 0), 0) / 100;
  return {
    window_hours: w,
    total_count: rows.length,
    completed_count: completed.length,
    revenue_eur: Number(revenueEur.toFixed(2)),
    payments: rows.map((r) => ({
      provider: r.provider,
      kind: r.kind,
      eur: ((r.amount_cents || 0) / 100).toFixed(2),
      status: r.status,
      email: r.customer_email,
      at: formatParisDate(r.created_at),
    })),
  };
}

async function toolGetIpGuardSummary(admin: SupabaseClient, hours = 24) {
  const w = Math.min(Math.max(Number(hours) || 24, 1), 168);
  const sinceIso = new Date(Date.now() - w * 3600 * 1000).toISOString();
  const { data } = await admin
    .from("ip_guard_events")
    .select("ip, action, reason, risk_score, country_code, city, org, path, created_at")
    .gte("created_at", sinceIso)
    .order("created_at", { ascending: false })
    .limit(200);

  const rows = data || [];
  const byAction: Record<string, number> = {};
  for (const r of rows) {
    byAction[r.action] = (byAction[r.action] || 0) + 1;
  }
  const nonAllow = rows.filter((r) => r.action !== "allow").slice(0, 15).map((r) => ({
    ip: r.ip,
    action: r.action,
    reason: r.reason,
    risk: r.risk_score,
    loc: [r.country_code, r.city].filter(Boolean).join(" "),
    org: r.org,
    at: formatParisDate(r.created_at),
  }));

  return { window_hours: w, total: rows.length, by_action: byAction, flagged: nonAllow };
}

async function toolGetSupportTickets(admin: SupabaseClient, onlyUnread = true, limit = 15) {
  let q = admin
    .from("support_tickets")
    .select("ticket_code, subject, status, unread_by_admin, email, mac_address, updated_at")
    .order("updated_at", { ascending: false })
    .limit(Math.min(Math.max(Number(limit) || 15, 1), 30));
  if (onlyUnread) q = q.eq("unread_by_admin", true);
  const { data } = await q;
  return {
    count: (data || []).length,
    tickets: (data || []).map((t) => ({
      ...t,
      updated_paris: formatParisDate(t.updated_at),
    })),
  };
}

async function toolGetCatalogueAndSyncSummary(admin: SupabaseClient, hours = 24) {
  const w = Math.min(Math.max(Number(hours) || 24, 1), 168);
  const sinceIso = new Date(Date.now() - w * 3600 * 1000).toISOString();

  const [evRes, accRes, devRes, accPlRes] = await Promise.all([
    admin
      .from("vip_analytics_events")
      .select("event_name, category, label, device_id, created_at")
      .in("category", ["catalogue", "playlist"])
      .gte("created_at", sinceIso)
      .order("created_at", { ascending: false })
      .limit(500),
    admin.from("apaz_accounts").select("id", { count: "exact", head: true }),
    admin.from("account_devices").select("device_id, sync_enabled", { count: "exact" }).limit(500),
    admin
      .from("account_playlists")
      .select("id", { count: "exact", head: true })
      .is("deleted_at", null),
  ]);

  const evRows = (evRes.data || []) as Array<{
    event_name: string;
    category: string;
    label: string;
    device_id: string | null;
    created_at: string;
  }>;

  const byEvent: Record<string, number> = {};
  const byCategory: Record<string, number> = {};
  const catDevices = new Set<string>();
  const plDevices = new Set<string>();

  for (const e of evRows) {
    byEvent[e.event_name] = (byEvent[e.event_name] || 0) + 1;
    byCategory[e.category] = (byCategory[e.category] || 0) + 1;
    if (e.device_id) {
      if (e.category === "catalogue") catDevices.add(e.device_id);
      if (e.category === "playlist") plDevices.add(e.device_id);
    }
  }

  const topEvents = Object.entries(byEvent)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([event, count]) => ({ event, count }));

  const syncRows = (devRes.data || []) as Array<{ sync_enabled?: boolean }>;
  const syncAvailable = !accRes.error;

  return {
    window_hours: w,
    catalogue_and_playlist_events: {
      total: evRows.length,
      by_category: byCategory,
      unique_devices_catalogue: catDevices.size,
      unique_devices_playlist: plDevices.size,
      top_events: topEvents,
      recent_labels: evRows.slice(0, 10).map((e) => ({
        category: e.category,
        event: e.event_name,
        label: e.label,
        at: formatParisDate(e.created_at),
      })),
    },
    cross_device_sync_v1: syncAvailable
      ? {
          total_accounts: accRes.count || 0,
          linked_devices: devRes.count || syncRows.length,
          sync_enabled_devices: syncRows.filter((r) => r.sync_enabled !== false).length,
          active_shared_playlists: accPlRes.count || 0,
        }
      : { available: false, reason: "migration_028_not_applied" },
  };
}

const OPENAI_TOOLS = [
  {
    type: "function",
    function: {
      name: "get_overview_brief",
      description: "Vue d'ensemble KPI ApazPlayer (nouveaux appareils, actifs, live en ligne, VIP, paiements, support).",
      parameters: {
        type: "object",
        properties: { hours: { type: "number", description: "Fenêtre en heures (défaut 24)." } },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_recent_connections",
      description: "Liste détaillée des dernières connexions appareils avec durée, état live, playlist cloud/locale, passage /vip, note pass 1 mois et verdict IP Guard.",
      parameters: {
        type: "object",
        properties: {
          hours: { type: "number", description: "Fenêtre en heures (défaut 1)." },
          app_version: { type: "string", description: "Filtrer par version, ex: 1.0.33" },
          country_code: { type: "string", description: "Code pays ISO2, ex: FR, DE, US" },
          limit: { type: "number", description: "Nombre max (défaut 25)." },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_device_details",
      description: "Fiche complète d'un appareil par MAC, ville, code pays, email ou UUID.",
      parameters: {
        type: "object",
        properties: { query: { type: "string" } },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_version_funnel",
      description: "Compare la conversion par version d'app (nouveaux, passages /vip, playlists cloud, sources locales, pass 1 mois).",
      parameters: {
        type: "object",
        properties: { hours: { type: "number", description: "Fenêtre en heures (défaut 24)." } },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_payments_summary",
      description: "Résumé des paiements et revenus récents.",
      parameters: {
        type: "object",
        properties: { hours: { type: "number", description: "Fenêtre en heures (défaut 24)." } },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_ip_guard_summary",
      description: "Résumé des événements et blocages IP Guard.",
      parameters: {
        type: "object",
        properties: { hours: { type: "number", description: "Fenêtre en heures (défaut 24)." } },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_support_tickets",
      description: "Liste des tickets support (non lus ou récents).",
      parameters: {
        type: "object",
        properties: {
          only_unread: { type: "boolean" },
          limit: { type: "number" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_catalogue_and_sync_summary",
      description: "Statistiques d'activité sur le catalogue VIP et les playlists (événements analytics) + état des comptes de synchronisation multi-appareils V1.",
      parameters: {
        type: "object",
        properties: {
          hours: { type: "number", description: "Fenêtre en heures (défaut 24)." },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "propose_extend_device",
      description: "Propose de prolonger l'essai d'un appareil (demande confirmation par bouton Telegram).",
      parameters: {
        type: "object",
        properties: {
          device_query: { type: "string", description: "MAC ou UUID de l'appareil." },
          days: { type: "number", description: "Nombre de jours à ajouter (ex: 30)." },
        },
        required: ["device_query", "days"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "propose_set_device_status",
      description: "Propose de changer le statut d'un appareil (active, trial, suspended, banned) avec confirmation Telegram.",
      parameters: {
        type: "object",
        properties: {
          device_query: { type: "string" },
          status: { type: "string", enum: ["trial", "active", "suspended", "banned"] },
          days: { type: "number", description: "Durée en jours si status=active (défaut 365)." },
        },
        required: ["device_query", "status"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "propose_ip_rule",
      description: "Propose d'ajouter une règle IP Guard (allow_ip, block_ip, block_asn) avec confirmation Telegram.",
      parameters: {
        type: "object",
        properties: {
          kind: { type: "string", enum: ["allow_ip", "block_ip", "block_asn"] },
          value: { type: "string" },
          note: { type: "string" },
        },
        required: ["kind", "value"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "propose_add_device_note",
      description: "Propose d'ajouter une note admin à un appareil avec confirmation Telegram.",
      parameters: {
        type: "object",
        properties: {
          device_query: { type: "string" },
          note: { type: "string" },
        },
        required: ["device_query", "note"],
      },
    },
  },
];

async function resolveDeviceForAction(admin: SupabaseClient, query: string) {
  const clean = query.trim();
  let q = admin.from("devices").select("id, mac_address, country_code, city, status").limit(1);
  if (/^[0-9a-f-]{36}$/i.test(clean)) {
    q = q.eq("id", clean);
  } else if (/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/i.test(clean)) {
    q = q.ilike("mac_address", clean);
  } else {
    q = q.or(`mac_address.ilike.%${clean}%,city.ilike.%${clean}%`);
  }
  const { data } = await q;
  return data?.[0] || null;
}

export interface AssistantReply {
  html: string;
  buttons?: TelegramInlineButton[][];
}

export async function runTelegramAssistant(
  admin: SupabaseClient,
  userPrompt: string
): Promise<AssistantReply> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    return {
      html: "⚠️ <code>OPENAI_API_KEY</code> n'est pas configurée sur Vercel. Utilise /brief, /live, /stats, /ip ou /tickets.",
    };
  }

  const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
  const nowParis = new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Europe/Paris",
    dateStyle: "full",
    timeStyle: "short",
  }).format(new Date());

  const history = await loadRecentAssistantMemory(admin);

  const messages: Array<Record<string, unknown>> = [
    {
      role: "system",
      content: [
        `Tu es l'assistant super-admin d'ApazPlayer sur Telegram. Date/heure locale (Europe/Paris) : ${nowParis}.`,
        "Réponds en français, concis, clair, factuel, directement actionnable.",
        "Formatage OBLIGATOIRE en HTML Telegram simple uniquement : <b>gras</b>, <code>MAC/IP/code</code>, • puces. N'utilise JAMAIS Markdown (**, __, #, ```).",
        "Exemple de formatage : • <b>PS5</b> · <code>12:D6:8B:35:A5:1A</code> · FR Bourges · v1.0.35",
        "N'écris JAMAIS « /VIP » avec un slash (Telegram le transforme en fausse commande) : écris « espace VIP » ou « VIP ».",
        "Appelle les outils pour vérifier les vraies données Supabase avant de répondre. Ne devine jamais.",
        "Utilise le contexte des messages précédents : si l'admin demande « À quelle heure ? » après une question sur une activation, donne l'heure exacte de cette activation (et pas l'heure actuelle).",
        "Dans get_recent_connections, ne confonds JAMAIS device_age (ancienneté depuis la 1re installation) avec vip_session_duration (durée de session VIP mesurée).",
        "Contexte récent du produit : IP Guard est en mode customer-safe (blocage auto VPN/proxy/datacenter/abuser/handshake et auto-ban /24 désactivés ; seul le flood rate-limit est auto-banni). L'accès aux Pass VIP est direct (plus de porte Club Privé / Turnstile). Les comptes de synchro multi-appareils V1 sont suivis via get_catalogue_and_sync_summary.",
        "Pour les actions de modification (prolonger un essai, changer un statut, bloquer une IP, ajouter une note), utilise les outils propose_* qui affichent des boutons de confirmation.",
        "Note importante : l'événement analytics 'free_year_claimed' correspond à l'offre '+14 jours offerts (VIP)' (n'écris plus « 1 an offert » ni « +1 mois offert » pour cette offre).",
      ].join("\n"),
    },
    ...history,
    { role: "user", content: userPrompt.slice(0, 2000) },
  ];

  const pendingConfirmations: Array<{ label: string; buttons: TelegramInlineButton[] }> = [];

  for (let step = 0; step < 5; step++) {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        max_tokens: 900,
        messages,
        tools: OPENAI_TOOLS,
        tool_choice: "auto",
      }),
      signal: AbortSignal.timeout(20000),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.error("[telegram-assistant] OpenAI HTTP error:", res.status, errText);
      return { html: `⚠️ Erreur IA (HTTP ${res.status}). Réessaie dans un instant.` };
    }

    const data = (await res.json()) as {
      choices?: Array<{
        message?: {
          role: string;
          content?: string | null;
          tool_calls?: Array<{
            id: string;
            function: { name: string; arguments: string };
          }>;
        };
      }>;
    };

    const msg = data.choices?.[0]?.message;
    if (!msg) return { html: "⚠️ Réponse IA vide." };

    const toolCalls = msg.tool_calls;
    if (!toolCalls || toolCalls.length === 0) {
      const html = formatTelegramAssistantHtml((msg.content || "Aucune réponse.").trim());
      await saveAssistantMemoryTurn(admin, userPrompt, html);
      const buttons =
        pendingConfirmations.length > 0
          ? pendingConfirmations.map((c) => c.buttons)
          : undefined;
      return { html, buttons };
    }

    messages.push(msg as Record<string, unknown>);

    for (const tc of toolCalls) {
      let args: Record<string, unknown> = {};
      try {
        args = JSON.parse(tc.function.arguments || "{}") as Record<string, unknown>;
      } catch {
        args = {};
      }

      let result: unknown = null;
      try {
        switch (tc.function.name) {
          case "get_overview_brief": {
            const h = Math.min(Math.max(Number(args.hours) || 24, 1), 168);
            const stats = await collectDailyReportStats(admin, new Date(), h);
            const liveSince = new Date(Date.now() - 2 * 60 * 1000).toISOString();
            const { count: liveNow } = await admin
              .from("devices")
              .select("id", { count: "exact", head: true })
              .gte("last_heartbeat_at", liveSince);
            result = { window_hours: h, live_now_2m: liveNow || 0, ...stats };
            break;
          }
          case "get_recent_connections":
            result = await toolGetRecentConnections(admin, args as Parameters<typeof toolGetRecentConnections>[1]);
            break;
          case "get_device_details":
            result = await toolGetDeviceDetails(admin, String(args.query || ""));
            break;
          case "get_version_funnel":
            result = await toolGetVersionFunnel(admin, Number(args.hours) || 24);
            break;
          case "get_payments_summary":
            result = await toolGetPaymentsSummary(admin, Number(args.hours) || 24);
            break;
          case "get_ip_guard_summary":
            result = await toolGetIpGuardSummary(admin, Number(args.hours) || 24);
            break;
          case "get_support_tickets":
            result = await toolGetSupportTickets(
              admin,
              args.only_unread !== false,
              Number(args.limit) || 15
            );
            break;
          case "get_catalogue_and_sync_summary":
            result = await toolGetCatalogueAndSyncSummary(admin, Number(args.hours) || 24);
            break;
          case "propose_extend_device": {
            const dev = await resolveDeviceForAction(admin, String(args.device_query || ""));
            const days = Math.min(Math.max(Math.round(Number(args.days) || 0), 1), 730);
            if (!dev) {
              result = { ok: false, error: "Appareil introuvable." };
              break;
            }
            const label = `+${days}j essai · ${dev.mac_address}`;
            const { confirmData, cancelData } = await createPendingActionToken(admin, {
              kind: "extend_trial",
              deviceId: dev.id,
              mac: dev.mac_address,
              days,
              label,
            });
            pendingConfirmations.push({
              label,
              buttons: [
                { text: `✅ Confirmer +${days}j`, callback_data: confirmData },
                { text: "❌ Annuler", callback_data: cancelData },
              ],
            });
            result = { status: "awaiting_user_confirmation_button", device: dev, days };
            break;
          }
          case "propose_set_device_status": {
            const dev = await resolveDeviceForAction(admin, String(args.device_query || ""));
            const status = String(args.status || "") as "trial" | "active" | "suspended" | "banned";
            if (!dev) {
              result = { ok: false, error: "Appareil introuvable." };
              break;
            }
            const days = args.days ? Math.min(Math.max(Math.round(Number(args.days)), 1), 730) : 365;
            const label = `${status} · ${dev.mac_address}`;
            const { confirmData, cancelData } = await createPendingActionToken(admin, {
              kind: "set_status",
              deviceId: dev.id,
              mac: dev.mac_address,
              status,
              days,
              label,
            });
            pendingConfirmations.push({
              label,
              buttons: [
                { text: `✅ Passer en ${status}`, callback_data: confirmData },
                { text: "❌ Annuler", callback_data: cancelData },
              ],
            });
            result = { status: "awaiting_user_confirmation_button", device: dev, target_status: status, days };
            break;
          }
          case "propose_ip_rule": {
            const ruleKind = String(args.kind || "") as "allow_ip" | "block_ip" | "block_asn";
            const value = String(args.value || "").trim();
            const note = String(args.note || "Ajouté via Telegram").slice(0, 120);
            if (!value) {
              result = { ok: false, error: "IP ou ASN manquant." };
              break;
            }
            const label = `${ruleKind} ${value}`;
            const { confirmData, cancelData } = await createPendingActionToken(admin, {
              kind: "ip_rule",
              ruleKind,
              value,
              note,
              label,
            });
            pendingConfirmations.push({
              label,
              buttons: [
                { text: `✅ ${ruleKind} ${value}`, callback_data: confirmData },
                { text: "❌ Annuler", callback_data: cancelData },
              ],
            });
            result = { status: "awaiting_user_confirmation_button", ruleKind, value, note };
            break;
          }
          case "propose_add_device_note": {
            const dev = await resolveDeviceForAction(admin, String(args.device_query || ""));
            const note = String(args.note || "").trim().slice(0, 200);
            if (!dev || !note) {
              result = { ok: false, error: "Appareil ou note manquant." };
              break;
            }
            const label = `Note · ${dev.mac_address}`;
            const { confirmData, cancelData } = await createPendingActionToken(admin, {
              kind: "add_note",
              deviceId: dev.id,
              mac: dev.mac_address,
              note,
              label,
            });
            pendingConfirmations.push({
              label,
              buttons: [
                { text: "✅ Ajouter la note", callback_data: confirmData },
                { text: "❌ Annuler", callback_data: cancelData },
              ],
            });
            result = { status: "awaiting_user_confirmation_button", device: dev, note };
            break;
          }
          default:
            result = { error: `Outil inconnu: ${tc.function.name}` };
        }
      } catch (err) {
        result = { error: err instanceof Error ? err.message : String(err) };
      }

      messages.push({
        role: "tool",
        tool_call_id: tc.id,
        content: JSON.stringify(result),
      });
    }
  }

  return { html: "⚠️ Trop d'étapes IA pour cette requête, reformule plus simplement." };
}

export async function sendAssistantReply(
  reply: AssistantReply,
  replyToMessageId?: number
): Promise<void> {
  await sendTelegramText({
    text: reply.html,
    parseMode: "HTML",
    buttons: reply.buttons,
    replyToMessageId,
    silent: false,
  });
}

export function unusedSecretGuard(): boolean {
  return Boolean(getSigningSecret());
}

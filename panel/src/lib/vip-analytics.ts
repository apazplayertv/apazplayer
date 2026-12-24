"use client";

export type VipAnalyticsCategory =
  | "session"
  | "auth"
  | "navigation"
  | "catalogue"
  | "playlist"
  | "reviews"
  | "download"
  | "commerce"
  | "refund"
  | "support"
  | "engagement"
  | "security"
  | "general";

export interface VipAnalyticsEventInput {
  event_name: string;
  category?: VipAnalyticsCategory;
  label?: string;
  page_path?: string;
  duration_ms?: number;
  metadata?: Record<string, unknown>;
}

interface QueuedVipEvent extends VipAnalyticsEventInput {
  session_id: string;
  client_ts: string;
}

const SESSION_STORAGE_KEY = "apaz_vip_analytics_sid";
const ENDPOINT = "/api/vip/events";
const FLUSH_INTERVAL_MS = 10_000;
const MAX_BATCH_SIZE = 12;
const MAX_QUEUE_SIZE = 80;

let cachedSessionId: string | null = null;
let eventQueue: QueuedVipEvent[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let lifecycleBound = false;
let sessionTrackerStop: (() => void) | null = null;

function createSessionId(): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return `vs_${crypto.randomUUID().replace(/-/g, "").slice(0, 24)}`;
    }
  } catch {
    // Fallback below
  }
  return `vs_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
}

export function getVipAnalyticsSessionId(): string {
  if (typeof window === "undefined") return "ssr";
  if (cachedSessionId) return cachedSessionId;
  try {
    const existing = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      cachedSessionId = existing;
      return existing;
    }
    const created = createSessionId();
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, created);
    cachedSessionId = created;
    return created;
  } catch {
    cachedSessionId = createSessionId();
    return cachedSessionId;
  }
}

function sendBatch(batch: QueuedVipEvent[], useBeacon: boolean) {
  if (batch.length === 0 || typeof window === "undefined") return;
  const payload = JSON.stringify({
    session_id: getVipAnalyticsSessionId(),
    events: batch,
  });

  try {
    if (useBeacon && typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const blob = new Blob([payload], { type: "application/json" });
      if (navigator.sendBeacon(ENDPOINT, blob)) {
        return;
      }
    }
  } catch {
    // Fallback to fetch
  }

  try {
    void fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: true,
      credentials: "same-origin",
    }).catch(() => {});
  } catch {
    // Ignore analytics network errors silently
  }
}

export function flushVipAnalytics(useBeacon = false) {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (eventQueue.length === 0) return;

  while (eventQueue.length > 0) {
    const chunk = eventQueue.splice(0, 25);
    sendBatch(chunk, useBeacon);
  }
}

function ensureLifecycleListeners() {
  if (lifecycleBound || typeof window === "undefined") return;
  lifecycleBound = true;

  window.addEventListener("pagehide", () => {
    flushVipAnalytics(true);
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      flushVipAnalytics(true);
    }
  });
}

export function trackVipEvent(input: VipAnalyticsEventInput) {
  if (typeof window === "undefined") return;
  ensureLifecycleListeners();

  const item: QueuedVipEvent = {
    session_id: getVipAnalyticsSessionId(),
    event_name: String(input.event_name || "unknown").slice(0, 64),
    category: input.category || "general",
    label: input.label ? String(input.label).slice(0, 120) : "",
    page_path: input.page_path
      ? String(input.page_path).slice(0, 160)
      : window.location.pathname.slice(0, 160) || "/vip",
    duration_ms:
      typeof input.duration_ms === "number" && Number.isFinite(input.duration_ms)
        ? Math.max(0, Math.min(86_400_000, Math.round(input.duration_ms)))
        : undefined,
    metadata: input.metadata || {},
    client_ts: new Date().toISOString(),
  };

  eventQueue.push(item);
  if (eventQueue.length > MAX_QUEUE_SIZE) {
    eventQueue.shift();
  }

  // Critical events (refund click, download, login, playlist changes) flush immediately
  const isImmediate =
    item.category === "refund" ||
    item.category === "download" ||
    item.category === "auth" ||
    item.category === "playlist" ||
    eventQueue.length >= MAX_BATCH_SIZE;

  if (isImmediate) {
    flushVipAnalytics(false);
    return;
  }

  if (!flushTimer) {
    flushTimer = setTimeout(() => {
      flushVipAnalytics(false);
    }, FLUSH_INTERVAL_MS);
  }
}

/**
 * Starts tracking active time spent on the VIP panel (only counts visible time)
 * and sends periodic heartbeats + session_end on hide/unload.
 */
export function startVipSessionTracker(initialLabel = "vip_panel"): () => void {
  if (typeof window === "undefined") return () => {};
  if (sessionTrackerStop) {
    return sessionTrackerStop;
  }

  ensureLifecycleListeners();
  const HEARTBEAT_MS = 120_000;
  let visibleSince: number | null = document.visibilityState === "visible" ? Date.now() : null;
  let totalActiveMs = 0;

  const getCurrentActiveMs = () => {
    const now = Date.now();
    return visibleSince !== null ? totalActiveMs + Math.max(0, now - visibleSince) : totalActiveMs;
  };

  const pauseAndSend = (eventName: "session_heartbeat" | "session_end", beacon: boolean) => {
    const now = Date.now();
    if (visibleSince !== null) {
      totalActiveMs += Math.max(0, now - visibleSince);
      visibleSince = document.visibilityState === "visible" ? now : null;
    }
    if (totalActiveMs < 1000) return;
    trackVipEvent({
      event_name: eventName,
      category: "session",
      label: initialLabel,
      duration_ms: totalActiveMs,
    });
    flushVipAnalytics(beacon);
  };

  let entrySource = "direct";
  try {
    const sp = new URLSearchParams(window.location.search);
    const src = (sp.get("src") || sp.get("from") || sp.get("utm_source") || "").toLowerCase();
    if (src === "qr" || src === "qrcode" || sp.has("qr")) {
      entrySource = "qr";
    } else if (sp.has("code") || sp.has("token") || sp.has("vip")) {
      entrySource = "qr_or_link_code";
    } else if (src) {
      entrySource = src.slice(0, 32);
    }
  } catch {
    // ignore URL parsing errors
  }

  trackVipEvent({
    event_name: "vip_page_view",
    category: "session",
    label: initialLabel,
    metadata: {
      screen: `${window.screen?.width || 0}x${window.screen?.height || 0}`,
      lang: navigator.language || "",
      referrer: document.referrer ? document.referrer.slice(0, 180) : "",
      entry_source: entrySource,
    },
  });

  if (entrySource === "qr" || entrySource === "qr_or_link_code") {
    trackVipEvent({
      event_name: "qr_landing",
      category: "navigation",
      label: entrySource,
    });
  }

  const intervalId = window.setInterval(() => {
    if (document.visibilityState === "visible") {
      pauseAndSend("session_heartbeat", false);
    }
  }, HEARTBEAT_MS);

  const onVisibility = () => {
    if (document.visibilityState === "hidden") {
      pauseAndSend("session_end", true);
    } else if (visibleSince === null) {
      visibleSince = Date.now();
    }
  };

  const onPageHide = () => {
    pauseAndSend("session_end", true);
  };

  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("pagehide", onPageHide);

  const stop = () => {
    window.clearInterval(intervalId);
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("pagehide", onPageHide);
    const active = getCurrentActiveMs();
    if (active >= 1000) {
      trackVipEvent({
        event_name: "session_end",
        category: "session",
        label: initialLabel,
        duration_ms: active,
      });
      flushVipAnalytics(true);
    }
    sessionTrackerStop = null;
  };

  sessionTrackerStop = stop;
  return stop;
}

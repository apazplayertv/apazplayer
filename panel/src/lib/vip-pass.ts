export type VipPassPlan = "48h" | "1m" | "3m" | "6m" | "12m";

export type VipPassSource = "manual" | "stripe" | "boutique";

export interface VipPassInfo {
  plan: VipPassPlan;
  label: string;
  activated_at: string;
  expires_at: string | null;
  source: VipPassSource;
}

const PLAN_MONTHS: Partial<Record<VipPassPlan, number>> = {
  "1m": 1,
  "3m": 3,
  "6m": 6,
  "12m": 12,
};

export const VIP_PASS_LABELS: Record<VipPassPlan, string> = {
  "48h": "Pass VIP 48 h",
  "1m": "Pass VIP 1 mois",
  "3m": "Pass VIP 3 mois",
  "6m": "Pass VIP 6 mois",
  "12m": "Pass VIP 12 mois",
};

export function formatVipPassShort(plan: VipPassPlan | null | undefined): string {
  if (plan === "48h") return "48 h";
  if (plan === "1m") return "1 mois";
  if (plan === "3m") return "3 mois";
  if (plan === "6m") return "6 mois";
  if (plan === "12m") return "12 mois";
  return "";
}

export function inferVipPassPlan(raw: unknown): VipPassPlan | null {
  if (typeof raw !== "string") return null;
  const s = raw.trim().toLowerCase();
  if (!s) return null;
  if (s === "48h" || s === "48_hours" || s === "2d" || s === "2days") return "48h";
  if (s === "12m" || s === "12_months" || s === "1y") return "12m";
  if (s === "6m" || s === "6_months") return "6m";
  if (s === "3m" || s === "3_months") return "3m";
  if (s === "1m" || s === "1_month") return "1m";

  if (/\b48\s*(h|heure|heures|hour|hours|hr|hrs|std|uur|ora|ore|hora|horas)\b/.test(s)) {
    return "48h";
  }

  if (
    /\b12\s*(mois|month|months|m|mes|meses|monat|monate|mese|mesi|maand|maanden)\b/.test(s) ||
    /\b(1\s*an|1\s*year|1\s*año|1\s*ano|1\s*jahr|1\s*anno|1\s*jaar)\b/.test(s)
  ) {
    return "12m";
  }
  if (/\b6\s*(mois|month|months|m|mes|meses|monat|monate|mese|mesi|maand|maanden)\b/.test(s)) {
    return "6m";
  }
  if (/\b3\s*(mois|month|months|m|mes|meses|monat|monate|mese|mesi|maand|maanden)\b/.test(s)) {
    return "3m";
  }
  if (/\b1\s*(mois|month|months|m|mes|meses|monat|monate|mese|mesi|maand|maanden)\b/.test(s)) {
    return "1m";
  }
  return null;
}

export function computeVipPassExpiry(fromIso: string, plan: VipPassPlan): string {
  const base = new Date(fromIso);
  const ts = Number.isFinite(base.getTime()) ? base : new Date();
  if (plan === "48h") {
    return new Date(ts.getTime() + 48 * 3_600_000).toISOString();
  }
  const next = new Date(ts.getTime());
  next.setMonth(next.getMonth() + (PLAN_MONTHS[plan] ?? 1));
  return next.toISOString();
}

export function isVipPassActive(info: VipPassInfo | null | undefined, nowMs = Date.now()): boolean {
  if (!info) return false;
  if (!info.expires_at) return true;
  const expMs = Date.parse(info.expires_at);
  return !Number.isFinite(expMs) || expMs > nowMs;
}

interface AuditLike {
  action?: string | null;
  target_id?: string | null;
  metadata?: unknown;
  created_at?: string | null;
}

interface PaymentLike {
  device_id?: string | null;
  status?: string | null;
  provider?: string | null;
  metadata?: unknown;
  completed_at?: string | null;
  created_at?: string | null;
}

/**
 * Resolves the active VIP pass (3m / 6m / 12m) per device_id and per uppercase MAC address.
 * Precedence: most recent explicit manual admin action (`admin.device.set_vip_pass`, including revocation `"none"`),
 * otherwise the most recent unexpired Stripe / Boutique VIP pass order.
 */
export function resolveVipPassMaps(params: {
  audits: AuditLike[];
  payments?: PaymentLike[];
  nowMs?: number;
}): {
  byDeviceId: Map<string, VipPassInfo>;
  byMac: Map<string, VipPassInfo>;
} {
  const nowMs = params.nowMs ?? Date.now();
  const manualByDevice = new Map<string, { at: number; info: VipPassInfo | null }>();
  const manualByMac = new Map<string, { at: number; info: VipPassInfo | null }>();
  const autoByDevice = new Map<string, { at: number; info: VipPassInfo }>();
  const autoByMac = new Map<string, { at: number; info: VipPassInfo }>();

  const recordAuto = (
    map: Map<string, { at: number; info: VipPassInfo }>,
    key: string,
    info: VipPassInfo,
    at: number
  ) => {
    if (!key || !isVipPassActive(info, nowMs)) return;
    const prev = map.get(key);
    if (!prev || at > prev.at) {
      map.set(key, { at, info });
    }
  };

  for (const row of params.audits || []) {
    const action = row.action || "";
    const meta = (row.metadata || {}) as Record<string, unknown>;
    const createdAt = row.created_at || new Date(nowMs).toISOString();
    const at = Date.parse(createdAt);
    if (!Number.isFinite(at)) continue;

    if (action === "admin.device.set_vip_pass") {
      const devId = row.target_id ? String(row.target_id) : "";
      const mac = typeof meta.mac === "string" ? meta.mac.trim().toUpperCase() : "";
      const rawPlan = typeof meta.plan === "string" ? meta.plan : "";

      let info: VipPassInfo | null = null;
      if (rawPlan !== "none") {
        const plan = inferVipPassPlan(rawPlan) || inferVipPassPlan(meta.label);
        if (plan) {
          const expiresAt =
            typeof meta.expires_at === "string" && meta.expires_at
              ? meta.expires_at
              : computeVipPassExpiry(createdAt, plan);
          info = {
            plan,
            label:
              typeof meta.label === "string" && meta.label.trim()
                ? meta.label.trim()
                : VIP_PASS_LABELS[plan],
            activated_at: createdAt,
            expires_at: expiresAt,
            source: "manual",
          };
        }
      }

      if (devId) {
        const prev = manualByDevice.get(devId);
        if (!prev || at > prev.at) manualByDevice.set(devId, { at, info });
      }
      if (mac) {
        const prev = manualByMac.get(mac);
        if (!prev || at > prev.at) manualByMac.set(mac, { at, info });
      }
      continue;
    }

    if (action === "vip.stripe_paid" || action === "boutique.order_paid") {
      const rawLabel =
        (typeof meta.plan_label === "string" && meta.plan_label) ||
        (typeof meta.pack_label === "string" && meta.pack_label) ||
        "";
      const plan =
        inferVipPassPlan(meta.plan_id) || inferVipPassPlan(rawLabel);
      if (!plan) continue;

      const info: VipPassInfo = {
        plan,
        label: rawLabel.trim() || VIP_PASS_LABELS[plan],
        activated_at: createdAt,
        expires_at: computeVipPassExpiry(createdAt, plan),
        source: action === "vip.stripe_paid" ? "stripe" : "boutique",
      };

      const targetId = row.target_id ? String(row.target_id).trim() : "";
      const metaMac =
        typeof meta.mac_address === "string" ? meta.mac_address.trim().toUpperCase() : "";

      if (action === "vip.stripe_paid") {
        const mac = targetId.toUpperCase() || metaMac;
        if (mac) recordAuto(autoByMac, mac, info, at);
      } else {
        if (targetId && /^[0-9a-f-]{36}$/i.test(targetId)) {
          recordAuto(autoByDevice, targetId, info, at);
        }
        if (metaMac) recordAuto(autoByMac, metaMac, info, at);
      }
    }
  }

  for (const p of params.payments || []) {
    if (p.status !== "completed") continue;
    const meta = (p.metadata || {}) as Record<string, unknown>;
    if (!meta.order_voucher && !meta.vip_pass && !meta.pack_label) continue;
    const rawLabel =
      (typeof meta.pack_label === "string" && meta.pack_label) ||
      (typeof meta.plan_label === "string" && meta.plan_label) ||
      "";
    const plan = inferVipPassPlan(meta.plan_id) || inferVipPassPlan(rawLabel);
    if (!plan) continue;
    const activatedAt = p.completed_at || p.created_at || "";
    const at = Date.parse(activatedAt);
    if (!Number.isFinite(at)) continue;

    const info: VipPassInfo = {
      plan,
      label: rawLabel.trim() || VIP_PASS_LABELS[plan],
      activated_at: activatedAt,
      expires_at: computeVipPassExpiry(activatedAt, plan),
      source: p.provider === "stripe" ? "stripe" : "boutique",
    };

    if (p.device_id) recordAuto(autoByDevice, String(p.device_id), info, at);
    const metaMac =
      typeof meta.mac_address === "string" ? meta.mac_address.trim().toUpperCase() : "";
    if (metaMac) recordAuto(autoByMac, metaMac, info, at);
  }

  const byDeviceId = new Map<string, VipPassInfo>();
  const allDevIds = new Set([...manualByDevice.keys(), ...autoByDevice.keys()]);
  for (const id of allDevIds) {
    const m = manualByDevice.get(id);
    if (m) {
      if (m.info && isVipPassActive(m.info, nowMs)) byDeviceId.set(id, m.info);
      continue;
    }
    const a = autoByDevice.get(id);
    if (a && isVipPassActive(a.info, nowMs)) byDeviceId.set(id, a.info);
  }

  const byMac = new Map<string, VipPassInfo>();
  const allMacs = new Set([...manualByMac.keys(), ...autoByMac.keys()]);
  for (const mac of allMacs) {
    const m = manualByMac.get(mac);
    if (m) {
      if (m.info && isVipPassActive(m.info, nowMs)) byMac.set(mac, m.info);
      continue;
    }
    const a = autoByMac.get(mac);
    if (a && isVipPassActive(a.info, nowMs)) byMac.set(mac, a.info);
  }

  return { byDeviceId, byMac };
}

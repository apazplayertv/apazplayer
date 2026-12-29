const LOCALE_MAP: Record<string, string> = {
  fr: "fr-FR",
  en: "en-US",
  es: "es-ES",
  pt: "pt-PT",
  ar: "ar",
};

export function formatPrice(cents: number, currency = "EUR", lang = "fr"): string {
  const locale = LOCALE_MAP[lang] || "fr-FR";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
  }).format(cents / 100);
}

export function formatDateFr(iso: string | null | undefined, lang = "fr"): string {
  if (!iso) return "—";
  const locale = LOCALE_MAP[lang] || "fr-FR";
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
  }).format(new Date(iso));
}

export function formatDateTimeFr(iso: string | null | undefined, lang = "fr"): string {
  if (!iso) return "—";
  const locale = LOCALE_MAP[lang] || "fr-FR";
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

export function formatMacInput(raw: string): string {
  const hex = raw.toUpperCase().replace(/[^0-9A-F]/g, "").slice(0, 12);
  return hex.match(/.{1,2}/g)?.join(":") ?? "";
}

export function StatusBadge({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    trial: {
      label: "Essai gratuit",
      cls: "border-sky-400/30 bg-sky-400/10 text-sky-300",
    },
    trial_bonus_1m: {
      label: "Essai +14 jours",
      cls: "border-teal-400/40 bg-teal-400/15 text-teal-200",
    },
    trial_bonus_7d: {
      label: "Essai +7 jours",
      cls: "border-cyan-400/35 bg-cyan-400/12 text-cyan-200",
    },
    active_1y: {
      label: "Actif (1 An)",
      cls: "border-emerald-400/30 bg-emerald-400/10 text-emerald-300",
    },
    active_lifetime: {
      label: "Actif À Vie",
      cls: "border-[#7dede5]/40 bg-[#7dede5]/15 text-[#7dede5]",
    },
    expired: {
      label: "Expiré",
      cls: "border-amber-400/30 bg-amber-400/10 text-amber-300",
    },
    banned: {
      label: "Banni",
      cls: "border-rose-500/40 bg-rose-500/15 text-rose-300",
    },
  };
  const cfg = map[status] || {
    label: status,
    cls: "border-white/15 bg-white/5 text-white/70",
  };
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cfg.cls}`}
    >
      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
      {cfg.label}
    </span>
  );
}

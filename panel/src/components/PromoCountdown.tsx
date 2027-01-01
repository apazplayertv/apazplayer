"use client";

import { useEffect, useState } from "react";
import { Flame } from "lucide-react";

/** Fin de l'offre de lancement : dimanche 3 janvier 2027 à 23h59:59 CET (22h59:59 UTC). */
export const PROMO_ENDS_AT_ISO = "2027-01-03T22:59:59Z";

interface TimeLeft {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

function computeTimeLeft(targetMs: number): TimeLeft | null {
  const diff = targetMs - Date.now();
  if (diff <= 0) return null;
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return { days, hours, minutes, seconds };
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function PromoCountdown({ endsAt = PROMO_ENDS_AT_ISO }: { endsAt?: string }) {
  const targetMs = Date.parse(endsAt);
  const [timeLeft, setTimeLeft] = useState<TimeLeft | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    const update = () => setTimeLeft(computeTimeLeft(targetMs));
    update();
    const id = window.setInterval(update, 1000);
    return () => window.clearInterval(id);
  }, [targetMs]);

  if (!mounted || !timeLeft) return null;

  const segments: Array<{ value: string; unit: string }> = [];
  if (timeLeft.days > 0) segments.push({ value: pad2(timeLeft.days), unit: "j" });
  segments.push(
    { value: pad2(timeLeft.hours), unit: "h" },
    { value: pad2(timeLeft.minutes), unit: "m" },
    { value: pad2(timeLeft.seconds), unit: "s" }
  );

  return (
    <div className="mx-auto mt-7 flex max-w-2xl flex-wrap items-center justify-center gap-x-4 gap-y-2.5 rounded-2xl border border-amber-300/35 bg-gradient-to-r from-amber-500/[0.10] via-fuchsia-500/[0.08] to-cyan-500/[0.10] px-5 py-3 shadow-[0_12px_32px_-16px_rgba(245,158,11,0.45)] backdrop-blur-xl">
      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-400/15 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-200">
        <Flame className="h-3.5 w-3.5 animate-pulse text-amber-300" />
        <span>Offre de lancement</span>
      </span>
      <div
        dir="ltr"
        data-no-i18n
        className="inline-flex items-center gap-1.5 font-mono text-sm font-bold tabular-nums text-white"
      >
        {segments.map((seg, idx) => (
          <span key={seg.unit} className="inline-flex items-center gap-1.5">
            <span className="rounded-lg border border-amber-300/30 bg-[#081224]/90 px-2 py-0.5 text-amber-200 shadow-inner">
              {seg.value}
              <span className="ml-0.5 text-[10px] font-semibold text-amber-300/80">{seg.unit}</span>
            </span>
            {idx < segments.length - 1 && <span className="text-amber-300/60">:</span>}
          </span>
        ))}
      </div>
    </div>
  );
}

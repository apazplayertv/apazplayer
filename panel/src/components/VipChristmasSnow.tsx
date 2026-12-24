"use client";

import { useEffect, useState } from "react";

/** Active automatiquement l'habillage de Noël du 1er décembre au 5 janvier inclus. */
export function isChristmasSeason(date = new Date()): boolean {
  const m = date.getMonth(); // 0 = Jan, 11 = Dec
  const d = date.getDate();
  return m === 11 || (m === 0 && d <= 5);
}

interface Flake {
  left: string;
  size: number;
  opacity: number;
  duration: string;
  delay: string;
  drift: string;
  blur: number;
}

const FLAKES: Flake[] = [
  { left: "3%", size: 4, opacity: 0.45, duration: "13s", delay: "-2s", drift: "18px", blur: 0 },
  { left: "8%", size: 2.5, opacity: 0.3, duration: "17s", delay: "-9s", drift: "-14px", blur: 0.5 },
  { left: "13%", size: 5, opacity: 0.5, duration: "11s", delay: "-4s", drift: "22px", blur: 0 },
  { left: "18%", size: 3, opacity: 0.35, duration: "15s", delay: "-11s", drift: "-18px", blur: 0 },
  { left: "23%", size: 6, opacity: 0.35, duration: "19s", delay: "-6s", drift: "26px", blur: 1 },
  { left: "28%", size: 3, opacity: 0.4, duration: "12.5s", delay: "-1s", drift: "-12px", blur: 0 },
  { left: "33%", size: 4.5, opacity: 0.45, duration: "14.5s", delay: "-8s", drift: "16px", blur: 0 },
  { left: "38%", size: 2.5, opacity: 0.28, duration: "18s", delay: "-14s", drift: "-20px", blur: 0.5 },
  { left: "43%", size: 5, opacity: 0.42, duration: "13.5s", delay: "-5s", drift: "20px", blur: 0 },
  { left: "48%", size: 3, opacity: 0.36, duration: "16s", delay: "-12s", drift: "-16px", blur: 0 },
  { left: "53%", size: 6.5, opacity: 0.3, duration: "20s", delay: "-3s", drift: "24px", blur: 1 },
  { left: "58%", size: 3.5, opacity: 0.45, duration: "12s", delay: "-7s", drift: "-14px", blur: 0 },
  { left: "63%", size: 4.5, opacity: 0.4, duration: "15.5s", delay: "-10s", drift: "18px", blur: 0 },
  { left: "68%", size: 2.5, opacity: 0.32, duration: "17.5s", delay: "-2.5s", drift: "-22px", blur: 0.5 },
  { left: "73%", size: 5, opacity: 0.46, duration: "11.5s", delay: "-6.5s", drift: "15px", blur: 0 },
  { left: "78%", size: 3, opacity: 0.34, duration: "14s", delay: "-13s", drift: "-18px", blur: 0 },
  { left: "83%", size: 5.5, opacity: 0.34, duration: "18.5s", delay: "-4.5s", drift: "22px", blur: 1 },
  { left: "88%", size: 3.5, opacity: 0.44, duration: "12.8s", delay: "-9.5s", drift: "-15px", blur: 0 },
  { left: "93%", size: 4, opacity: 0.4, duration: "15s", delay: "-1.5s", drift: "14px", blur: 0 },
  { left: "97%", size: 2.5, opacity: 0.3, duration: "16.5s", delay: "-8.5s", drift: "-12px", blur: 0.5 },
  { left: "21%", size: 3.5, opacity: 0.38, duration: "14.2s", delay: "-15s", drift: "12px", blur: 0 },
  { left: "61%", size: 4, opacity: 0.38, duration: "13.2s", delay: "-16s", drift: "-16px", blur: 0 },
];

export function VipChristmasSnow() {
  const [active, setActive] = useState(false);

  useEffect(() => {
    setActive(isChristmasSeason());
  }, []);

  if (!active) return null;

  return (
    <>
      {/* Fin liseré hivernal doré/givré en haut d'écran */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-40 h-[2px] bg-gradient-to-r from-transparent via-amber-200/60 to-transparent opacity-80"
      />
      {/* Halo hivernal très doux en haut */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-10 h-44 bg-gradient-to-b from-sky-200/[0.045] via-amber-200/[0.02] to-transparent"
      />
      {/* Flocons CSS purs, légers et non-intrusifs */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-30 overflow-hidden"
      >
        {FLAKES.map((f, i) => (
          <span
            key={i}
            className="vip-snowflake"
            style={{
              left: f.left,
              width: `${f.size}px`,
              height: `${f.size}px`,
              opacity: f.opacity,
              filter: f.blur ? `blur(${f.blur}px)` : undefined,
              animationDuration: f.duration,
              animationDelay: f.delay,
              ["--snow-drift" as string]: f.drift,
            }}
          />
        ))}
      </div>
    </>
  );
}

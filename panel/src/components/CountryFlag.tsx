"use client";

import { useState } from "react";

const regionNamesFr =
  typeof Intl !== "undefined" && typeof Intl.DisplayNames === "function"
    ? new Intl.DisplayNames(["fr"], { type: "region" })
    : null;

function getCountryLabel(code: string): string {
  try {
    return regionNamesFr?.of(code) || code;
  } catch {
    return code;
  }
}

export interface CountryFlagProps {
  code: string | null | undefined;
  /** Width in pixels (height scales to 3:2/4:3 ratio automatically). Defaults to 18. */
  width?: number;
  className?: string;
}

export function CountryFlag({ code, width = 18, className = "" }: CountryFlagProps) {
  const [failed, setFailed] = useState(false);
  const normalized = typeof code === "string" ? code.trim().toUpperCase() : "";
  const isValid = /^[A-Z]{2}$/.test(normalized);

  if (!isValid || failed) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center leading-none ${className}`}
        style={{ width, height: Math.round(width * 0.72) }}
        title={isValid ? getCountryLabel(normalized) : "Localisation inconnue"}
        aria-hidden="true"
      >
        🌍
      </span>
    );
  }

  const label = getCountryLabel(normalized);
  const height = Math.round(width * 0.72);

  return (
    <img
      src={`https://flagcdn.com/${normalized.toLowerCase()}.svg`}
      alt={label}
      title={label}
      width={width}
      height={height}
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={() => setFailed(true)}
      className={`inline-block shrink-0 rounded-[3px] object-cover shadow-[0_0_0_1px_rgba(255,255,255,0.18)] ${className}`}
      style={{ width, height }}
    />
  );
}

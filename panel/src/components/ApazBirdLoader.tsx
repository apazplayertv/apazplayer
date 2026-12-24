"use client";

import { useId } from "react";

interface ApazBirdLoaderProps {
  label?: string;
  fullScreen?: boolean;
}

export function ApazBirdLoader({
  label = "Actualisation en cours…",
  fullScreen = false,
}: ApazBirdLoaderProps) {
  const uid = useId().replace(/:/g, "");
  const wingGradId = `apaz-wing-${uid}`;
  const bodyGradId = `apaz-body-${uid}`;
  const playMaskId = `apaz-play-${uid}`;
  const wingGradGhostId = `apaz-wing-g-${uid}`;
  const bodyGradGhostId = `apaz-body-g-${uid}`;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className={
        fullScreen
          ? "fixed inset-0 z-[120] flex flex-col items-center justify-center bg-[#02050d]/92 px-6 backdrop-blur-2xl"
          : "flex min-h-[calc(100vh-88px)] flex-col items-center justify-center px-6 py-16"
      }
    >
      <div className="relative flex flex-col items-center">
        {/* Ambient radial glow + orbital rings */}
        <div className="relative flex h-36 w-36 items-center justify-center">
          <div className="apaz-loader-halo pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(125,237,229,0.28)_0%,rgba(64,186,255,0.14)_45%,transparent_72%)] blur-xl" />
          <div className="apaz-loader-ring pointer-events-none absolute inset-2 rounded-full border border-[#7dede5]/15" />
          <div className="apaz-loader-ring-2 pointer-events-none absolute inset-0 rounded-full border border-dashed border-[#40baff]/15" />

          {/* Wind trail particles underneath the taking-off bird */}
          <span className="apaz-loader-trail apaz-loader-trail-1 pointer-events-none absolute bottom-6 left-9 h-1 w-1 rounded-full bg-[#c8f4ff]/70" />
          <span className="apaz-loader-trail apaz-loader-trail-2 pointer-events-none absolute bottom-4 left-1/2 h-1.5 w-1.5 rounded-full bg-[#7dede5]/80" />
          <span className="apaz-loader-trail apaz-loader-trail-3 pointer-events-none absolute bottom-7 right-9 h-1 w-1 rounded-full bg-[#40baff]/75" />

          {/* ApazPlayer bird with bottom-to-top fill + takeoff flight motion */}
          <div className="apaz-loader-bird relative h-20 w-24">
            {/* Ghost silhouette (unfilled) */}
            <svg
              viewBox="0 0 72 64"
              fill="none"
              aria-hidden="true"
              className="absolute inset-0 h-full w-full opacity-[0.18]"
            >
              <defs>
                <linearGradient id={wingGradGhostId} x1="5" y1="7" x2="39" y2="40" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#C8F4FF" />
                  <stop offset="1" stopColor="#4884FF" />
                </linearGradient>
                <linearGradient id={bodyGradGhostId} x1="62" y1="22" x2="17" y2="55" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#7DEDE5" />
                  <stop offset="0.48" stopColor="#40BAFF" />
                  <stop offset="1" stopColor="#4870F4" />
                </linearGradient>
                <mask id={`${playMaskId}-g`}>
                  <path fill="white" d="M0 0h72v64H0z" />
                  <path fill="black" d="m35 32 10 5-10 5z" />
                </mask>
              </defs>
              <path d="M5 7c15 2 29 10 37 22L28 38C25 24 13 18 5 7Z" fill={`url(#${wingGradGhostId})`} />
              <path d="m5 27 24 9-8 8C14 40 9 34 5 27Z" fill="#427CEB" />
              <path
                d="m12 57 14-21 10-6 5-7c4-6 12-6 16 1l10 5-12 3c-4 10-15 17-30 18L12 57Z"
                fill={`url(#${bodyGradGhostId})`}
                mask={`url(#${playMaskId}-g)`}
              />
            </svg>

            {/* Filled vibrant bird (animated bottom-to-top clip-path fill + subtle wing pulse) */}
            <svg
              viewBox="0 0 72 64"
              fill="none"
              aria-hidden="true"
              className="apaz-loader-fill absolute inset-0 h-full w-full drop-shadow-[0_0_16px_rgba(125,237,229,0.55)]"
            >
              <defs>
                <linearGradient id={wingGradId} x1="5" y1="7" x2="39" y2="40" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#C8F4FF" />
                  <stop offset="1" stopColor="#4884FF" />
                </linearGradient>
                <linearGradient id={bodyGradId} x1="62" y1="22" x2="17" y2="55" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#7DEDE5" />
                  <stop offset="0.48" stopColor="#40BAFF" />
                  <stop offset="1" stopColor="#4870F4" />
                </linearGradient>
                <mask id={playMaskId}>
                  <path fill="white" d="M0 0h72v64H0z" />
                  <path fill="black" d="m35 32 10 5-10 5z" />
                </mask>
              </defs>
              <path
                className="apaz-loader-wing"
                d="M5 7c15 2 29 10 37 22L28 38C25 24 13 18 5 7Z"
                fill={`url(#${wingGradId})`}
              />
              <path d="m5 27 24 9-8 8C14 40 9 34 5 27Z" fill="#427CEB" />
              <path
                d="m12 57 14-21 10-6 5-7c4-6 12-6 16 1l10 5-12 3c-4 10-15 17-30 18L12 57Z"
                fill={`url(#${bodyGradId})`}
                mask={`url(#${playMaskId})`}
              />
            </svg>
          </div>
        </div>

        {/* Wordmark */}
        <div className="mt-2 flex items-center gap-1.5">
          <span className="grad-text text-lg font-bold tracking-tight">ApazPlayer</span>
        </div>

        {/* Sleek glowing progress bar */}
        <div className="relative mt-4 h-1.5 w-48 overflow-hidden rounded-full bg-white/[0.08] ring-1 ring-white/[0.06]">
          <div className="apaz-loader-bar absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[#4870f4] via-[#40baff] to-[#7dede5] shadow-[0_0_12px_rgba(125,237,229,0.7)]" />
        </div>

        {/* Subtle status caption */}
        <p className="mt-3 text-xs font-medium tracking-wide text-[#9fb2cc]">{label}</p>
      </div>
    </div>
  );
}

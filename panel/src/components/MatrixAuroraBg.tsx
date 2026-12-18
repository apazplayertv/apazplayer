"use client";

import { useEffect, useRef } from "react";

/**
 * Apaz-Matrix futuristic digital rain in signature cyan/mint/indigo palette
 * with cursor-reactive energy glow for the B2B Reseller Panel.
 */
export function MatrixAuroraBg() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const fontSize = 15;
    let cols = Math.ceil(width / fontSize);
    let drops = Array.from({ length: cols }, () => Math.random() * -40);
    let speeds = Array.from({ length: cols }, () => 0.28 + Math.random() * 0.45);
    const chars = "0123456789ABCDEF:APAZ";

    const mouse = { x: -9999, y: -9999 };
    const onResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
      cols = Math.ceil(width / fontSize);
      drops = Array.from({ length: cols }, () => Math.random() * -40);
      speeds = Array.from({ length: cols }, () => 0.28 + Math.random() * 0.45);
    };
    const onMove = (e: MouseEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
    };
    const onLeave = () => {
      mouse.x = -9999;
      mouse.y = -9999;
    };

    window.addEventListener("resize", onResize);
    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("mouseleave", onLeave);

    let frame = 0;
    const tick = () => {
      frame++;
      // Soft trail fade keeping deep ink background crisp
      ctx.fillStyle = "rgba(2, 5, 13, 0.14)";
      ctx.fillRect(0, 0, width, height);

      // Subtle cursor energy halo
      if (mouse.x > 0) {
        const g = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 220);
        g.addColorStop(0, "rgba(125, 237, 229, 0.11)");
        g.addColorStop(0.5, "rgba(64, 186, 255, 0.05)");
        g.addColorStop(1, "rgba(2, 5, 13, 0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, width, height);
      }

      ctx.font = `600 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;

      for (let i = 0; i < cols; i++) {
        // Only draw ~60% of columns for an airy, sleek futuristic look
        if (i % 2 === 1 && i % 5 !== 0) continue;

        const x = i * fontSize;
        const y = drops[i] * fontSize;
        const dist = Math.hypot(x - mouse.x, y - mouse.y);
        const nearMouse = dist < 190;

        if (frame % 2 === 0 || nearMouse) {
          const ch = chars[Math.floor(Math.random() * chars.length)];
          if (nearMouse) {
            ctx.fillStyle = "rgba(200, 244, 255, 0.85)";
          } else if (i % 3 === 0) {
            ctx.fillStyle = "rgba(125, 237, 229, 0.26)";
          } else {
            ctx.fillStyle = "rgba(64, 186, 255, 0.22)";
          }
          ctx.fillText(ch, x, y);
        }

        drops[i] += nearMouse ? speeds[i] * 1.55 : speeds[i];
        if (y > height && Math.random() > 0.975) {
          drops[i] = Math.random() * -20;
        }
      }

      raf = window.requestAnimationFrame(tick);
    };

    raf = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseleave", onLeave);
    };
  }, []);

  return (
    <>
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 opacity-80"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 opacity-[0.06]"
        style={{
          backgroundImage:
            "linear-gradient(to right, #7dede5 1px, transparent 1px), linear-gradient(to bottom, #40baff 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />
    </>
  );
}

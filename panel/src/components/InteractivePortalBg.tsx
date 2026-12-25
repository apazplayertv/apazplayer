"use client";

import { useEffect, useRef } from "react";

/**
 * Interactive soft constellation + cursor aurora spotlight for the B2C Client Portal.
 * Respects prefers-reduced-motion and stays lightweight (pointer-events-none).
 */
export function InteractivePortalBg() {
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

    const mouse = { x: width * 0.5, y: height * 0.35, active: false };
    const isMobile = width < 768;
    const maxNodes = isMobile ? 22 : 52;
    const minNodes = isMobile ? 14 : 26;
    const count = Math.min(maxNodes, Math.max(minNodes, Math.floor((width * height) / 30000)));
    const readThemePalette = () => {
      const styles = getComputedStyle(document.documentElement);
      const v = (name: string, fallback: string) => styles.getPropertyValue(name).trim() || fallback;
      return {
        colors: [
          v("--bg-node-1", "#7dede5"),
          v("--bg-node-2", "#40baff"),
          v("--bg-node-3", "#4870f4"),
          v("--bg-node-4", "#c8f4ff"),
        ],
        glow1: v("--bg-glow-1", "rgba(64, 186, 255, 0.16)"),
        glow2: v("--bg-glow-2", "rgba(125, 237, 229, 0.07)"),
        lineRgb: v("--bg-line-rgb", "64, 186, 255"),
        cursorLineRgb: v("--bg-cursor-line-rgb", "125, 237, 229"),
      };
    };

    let theme = readThemePalette();

    const nodes = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.38,
      vy: (Math.random() - 0.5) * 0.38,
      r: 1.4 + Math.random() * 1.9,
      color: theme.colors[i % theme.colors.length],
    }));

    const onThemeChange = () => {
      theme = readThemePalette();
      for (let i = 0; i < nodes.length; i++) {
        nodes[i].color = theme.colors[i % theme.colors.length];
      }
    };

    const onResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    const onMove = (e: MouseEvent) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
    };
    const onLeave = () => {
      mouse.active = false;
    };

    window.addEventListener("resize", onResize);
    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("mouseleave", onLeave);
    window.addEventListener("apaz-admin-theme-change", onThemeChange);

    const tick = () => {
      if (document.hidden) {
        raf = 0;
        return;
      }
      ctx.clearRect(0, 0, width, height);

      // Cursor aurora glow
      if (mouse.active) {
        const grad = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 260);
        grad.addColorStop(0, theme.glow1);
        grad.addColorStop(0.45, theme.glow2);
        grad.addColorStop(1, "rgba(2, 5, 13, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, width, height);
      }

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        n.x += n.vx;
        n.y += n.vy;
        if (n.x < 0 || n.x > width) n.vx *= -1;
        if (n.y < 0 || n.y > height) n.vy *= -1;

        if (mouse.active) {
          const dx = mouse.x - n.x;
          const dy = mouse.y - n.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 170 && dist > 1) {
            n.x += (dx / dist) * 0.35;
            n.y += (dy / dist) * 0.35;
            ctx.beginPath();
            ctx.moveTo(n.x, n.y);
            ctx.lineTo(mouse.x, mouse.y);
            ctx.strokeStyle = `rgba(${theme.cursorLineRgb}, ${(1 - dist / 170) * 0.28})`;
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }

        for (let j = i + 1; j < nodes.length; j++) {
          const m = nodes[j];
          const d = Math.hypot(n.x - m.x, n.y - m.y);
          if (d < 130) {
            ctx.beginPath();
            ctx.moveTo(n.x, n.y);
            ctx.lineTo(m.x, m.y);
            ctx.strokeStyle = `rgba(${theme.lineRgb}, ${(1 - d / 130) * 0.14})`;
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }
        }

        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fillStyle = n.color;
        ctx.globalAlpha = 0.65;
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      raf = window.requestAnimationFrame(tick);
    };

    const onVisibilityChange = () => {
      if (!document.hidden && raf === 0) {
        raf = window.requestAnimationFrame(tick);
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    raf = window.requestAnimationFrame(tick);
    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseleave", onLeave);
      window.removeEventListener("apaz-admin-theme-change", onThemeChange);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="apaz-portal-canvas pointer-events-none fixed inset-0 z-0 opacity-90 transition-opacity duration-500"
    />
  );
}

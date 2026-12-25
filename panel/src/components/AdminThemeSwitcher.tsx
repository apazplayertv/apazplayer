"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Palette, RotateCcw, SlidersHorizontal, Sparkles, X } from "lucide-react";
import {
  ADMIN_THEME_PRESETS,
  CUSTOM_ACCENT_SWATCHES,
  CUSTOM_BASE_SURFACES,
  DEFAULT_ADMIN_THEME,
  applyAdminThemeToDocument,
  clearAdminThemeFromDocument,
  loadAdminTheme,
  resolveAdminThemePalette,
  saveAdminTheme,
  type AdminThemeConfig,
  type AdminThemeIntensity,
} from "@/lib/admin-themes";

type PopoverTab = "presets" | "custom";

export function AdminThemeSwitcher() {
  const [config, setConfig] = useState<AdminThemeConfig>(DEFAULT_ADMIN_THEME);
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<PopoverTab>("presets");
  const [pos, setPos] = useState<{ top: number; left: number; mobile: boolean }>({
    top: 72,
    left: 16,
    mobile: false,
  });

  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  // Hydrate theme from localStorage on mount & reset on leaving /admin
  useEffect(() => {
    setMounted(true);
    const saved = loadAdminTheme();
    setConfig(saved);
    applyAdminThemeToDocument(saved);
    return () => {
      clearAdminThemeFromDocument();
    };
  }, []);

  const updateConfig = useCallback((next: AdminThemeConfig) => {
    setConfig(next);
    saveAdminTheme(next);
    applyAdminThemeToDocument(next);
  }, []);

  const computePosition = useCallback(() => {
    const btn = buttonRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const mobile = vw < 640;
    const panelWidth = mobile ? Math.min(vw - 24, 360) : 344;
    const top = Math.min(rect.bottom + 10, Math.max(16, vh - 460));
    if (mobile) {
      setPos({
        top: Math.max(64, Math.min(rect.bottom + 10, vh - 470)),
        left: Math.max(12, (vw - panelWidth) / 2),
        mobile: true,
      });
    } else {
      const preferredLeft = rect.left - 24;
      const left = Math.max(12, Math.min(preferredLeft, vw - panelWidth - 12));
      setPos({ top, left, mobile: false });
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    computePosition();
    const onResize = () => computePosition();
    const onScroll = () => computePosition();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (buttonRef.current?.contains(target)) return;
      if (popoverRef.current?.contains(target)) return;
      setOpen(false);
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("touchstart", onPointerDown);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("touchstart", onPointerDown);
    };
  }, [open, computePosition]);

  const resolved = resolveAdminThemePalette(config);

  const handleSelectPreset = (presetId: AdminThemeConfig["presetId"]) => {
    updateConfig({ ...config, presetId });
  };

  const handleCustomPatch = (patch: Partial<AdminThemeConfig["custom"]>) => {
    updateConfig({
      ...config,
      presetId: "custom",
      custom: { ...config.custom, ...patch },
    });
  };

  const handleIntensity = (intensity: AdminThemeIntensity) => {
    updateConfig({ ...config, intensity });
  };

  const handleReset = () => {
    updateConfig(DEFAULT_ADMIN_THEME);
    setTab("presets");
  };

  const isDefault =
    config.presetId === DEFAULT_ADMIN_THEME.presetId &&
    config.intensity === DEFAULT_ADMIN_THEME.intensity &&
    config.particles === DEFAULT_ADMIN_THEME.particles;

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => {
          if (!open) computePosition();
          setOpen((v) => !v);
        }}
        title={`Ambiance : ${resolved.name} — Changer le thème`}
        aria-label={`Ambiance : ${resolved.name} — Changer le thème`}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`group relative inline-flex h-[40px] w-[40px] shrink-0 snap-center items-center justify-center rounded-full border transition-all duration-200 active:scale-[0.94] xl:h-[34px] xl:w-[34px] ${
          open
            ? "border-[var(--mint)]/55 bg-[var(--mint)]/[0.14] text-[var(--mint)] shadow-[0_0_16px_-4px_var(--nav-glow-2)]"
            : "border-white/[0.08] bg-white/[0.03] text-[#9fb2cc] hover:border-[var(--mint)]/40 hover:bg-[var(--mint)]/[0.1] hover:text-[var(--mint)]"
        }`}
      >
        <Palette className="h-3.5 w-3.5 shrink-0 transition-transform duration-300 group-hover:rotate-12" />
        <span
          aria-hidden="true"
          className="absolute bottom-[5px] right-[5px] h-1.5 w-1.5 rounded-full ring-1 ring-black/60 xl:bottom-[4px] xl:right-[4px]"
          style={{
            background: `linear-gradient(135deg, ${resolved.palette.accent1}, ${resolved.palette.accent2})`,
          }}
        />
      </button>

      {mounted &&
        open &&
        createPortal(
          <div
            ref={popoverRef}
            role="dialog"
            aria-label="Gestion des thèmes et ambiances"
            style={{
              top: `${pos.top}px`,
              left: `${pos.left}px`,
              width: pos.mobile ? "min(calc(100vw - 24px), 360px)" : "344px",
              background: "var(--nav-bg-top)",
              boxShadow:
                "0 24px 64px -16px rgba(0,0,0,0.85), inset 0 1px 0 rgba(255,255,255,0.12), 0 0 0 1px rgba(255,255,255,0.08)",
            }}
            className="admin-fade-up fixed z-[90] overflow-hidden rounded-3xl backdrop-blur-2xl"
          >
            {/* Ambient accent top line */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-6 top-0 h-px opacity-80"
              style={{
                background: `linear-gradient(90deg, transparent, ${resolved.palette.accent1}, ${resolved.palette.accent2}, transparent)`,
              }}
            />

            {/* Header */}
            <div className="flex items-center justify-between gap-2 border-b border-white/[0.08] px-4 py-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/15 shadow-sm"
                  style={{
                    background: `linear-gradient(135deg, ${resolved.palette.accent1}33, ${resolved.palette.accent2}33)`,
                    color: resolved.palette.accent1,
                  }}
                >
                  <Sparkles className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="truncate text-[13px] font-semibold text-white">
                    Ambiance du panel
                  </div>
                  <div className="truncate text-[11px] text-[var(--muted)]">
                    Active : <span className="font-medium text-white/90">{resolved.name}</span>
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                {!isDefault && (
                  <button
                    type="button"
                    onClick={handleReset}
                    title="Réinitialiser par défaut"
                    aria-label="Réinitialiser par défaut"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04] text-[var(--muted)] transition hover:border-white/20 hover:bg-white/[0.08] hover:text-white"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  title="Fermer"
                  aria-label="Fermer"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04] text-[var(--muted)] transition hover:border-white/20 hover:bg-white/[0.08] hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Tabs */}
            <div className="px-4 pt-3">
              <div className="grid grid-cols-2 gap-1 rounded-full border border-white/[0.08] bg-black/25 p-1">
                <button
                  type="button"
                  onClick={() => setTab("presets")}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium transition ${
                    tab === "presets"
                      ? "bg-white/[0.12] text-white shadow-sm"
                      : "text-[var(--muted)] hover:text-white"
                  }`}
                >
                  <Palette className="h-3.5 w-3.5" />
                  Ambiances
                </button>
                <button
                  type="button"
                  onClick={() => setTab("custom")}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium transition ${
                    tab === "custom"
                      ? "bg-white/[0.12] text-white shadow-sm"
                      : "text-[var(--muted)] hover:text-white"
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Personnaliser
                </button>
              </div>
            </div>

            {/* Content */}
            <div className="admin-scrollbar max-h-[60vh] overflow-y-auto px-4 pb-4 pt-3">
              {tab === "presets" ? (
                <div className="grid grid-cols-2 gap-2">
                  {ADMIN_THEME_PRESETS.map((preset) => {
                    const active = config.presetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleSelectPreset(preset.id)}
                        className={`group relative overflow-hidden rounded-2xl border p-2.5 text-left transition-all duration-200 active:scale-[0.98] ${
                          active
                            ? "border-white/35 bg-white/[0.08] shadow-[0_8px_24px_-12px_rgba(0,0,0,0.9)]"
                            : "border-white/[0.08] bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.05]"
                        }`}
                      >
                        {/* Live mini ambiance preview */}
                        <div
                          className="relative mb-2 h-11 overflow-hidden rounded-xl border border-white/10"
                          style={{
                            background: `radial-gradient(circle at 18% 20%, ${preset.palette.accent3}aa 0%, transparent 62%), radial-gradient(circle at 86% 85%, ${preset.palette.accent1}88 0%, transparent 58%), ${preset.palette.ink}`,
                          }}
                        >
                          <div className="absolute inset-x-2 bottom-2 flex items-center justify-between">
                            <span
                              className="h-1.5 w-8 rounded-full opacity-90"
                              style={{
                                background: `linear-gradient(90deg, ${preset.palette.accent1}, ${preset.palette.accent2})`,
                              }}
                            />
                            <div className="flex -space-x-1">
                              <span
                                className="h-3 w-3 rounded-full border border-black/40"
                                style={{ backgroundColor: preset.palette.accent1 }}
                              />
                              <span
                                className="h-3 w-3 rounded-full border border-black/40"
                                style={{ backgroundColor: preset.palette.accent2 }}
                              />
                            </div>
                          </div>
                          {active && (
                            <span
                              className="absolute right-1.5 top-1.5 inline-flex h-4 w-4 items-center justify-center rounded-full shadow"
                              style={{
                                backgroundColor: preset.palette.accent1,
                                color: "#02101f",
                              }}
                            >
                              <Check className="h-2.5 w-2.5 stroke-[3]" />
                            </span>
                          )}
                        </div>
                        <div className="truncate text-[12px] font-semibold text-white">
                          {preset.name}
                        </div>
                        <div className="truncate text-[10px] text-[var(--muted)]">
                          {preset.tagline}
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Primary accent */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium text-white/90">Couleur principale</span>
                      <span className="mac-mono text-[10px] uppercase text-[var(--muted)]">
                        {config.presetId === "custom"
                          ? config.custom.accent1
                          : resolved.palette.accent1}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {CUSTOM_ACCENT_SWATCHES.map((swatch) => {
                        const selected =
                          config.presetId === "custom" &&
                          config.custom.accent1.toLowerCase() === swatch.toLowerCase();
                        return (
                          <button
                            key={`a1-${swatch}`}
                            type="button"
                            onClick={() => handleCustomPatch({ accent1: swatch })}
                            aria-label={`Couleur principale ${swatch}`}
                            className={`h-6 w-6 rounded-full border transition hover:scale-110 ${
                              selected
                                ? "scale-110 border-white ring-2 ring-white/30"
                                : "border-white/20"
                            }`}
                            style={{ backgroundColor: swatch }}
                          />
                        );
                      })}
                      <label
                        title="Choisir une couleur libre"
                        className="relative inline-flex h-6 cursor-pointer items-center gap-1 rounded-full border border-white/15 bg-white/[0.06] px-2 text-[10px] font-medium text-white/90 transition hover:bg-white/[0.12]"
                      >
                        Libre
                        <input
                          type="color"
                          value={
                            config.presetId === "custom"
                              ? config.custom.accent1
                              : resolved.palette.accent1
                          }
                          onChange={(e) => handleCustomPatch({ accent1: e.target.value })}
                          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Secondary accent */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium text-white/90">Couleur secondaire</span>
                      <span className="mac-mono text-[10px] uppercase text-[var(--muted)]">
                        {config.presetId === "custom"
                          ? config.custom.accent2
                          : resolved.palette.accent2}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {CUSTOM_ACCENT_SWATCHES.map((swatch) => {
                        const selected =
                          config.presetId === "custom" &&
                          config.custom.accent2.toLowerCase() === swatch.toLowerCase();
                        return (
                          <button
                            key={`a2-${swatch}`}
                            type="button"
                            onClick={() => handleCustomPatch({ accent2: swatch })}
                            aria-label={`Couleur secondaire ${swatch}`}
                            className={`h-6 w-6 rounded-full border transition hover:scale-110 ${
                              selected
                                ? "scale-110 border-white ring-2 ring-white/30"
                                : "border-white/20"
                            }`}
                            style={{ backgroundColor: swatch }}
                          />
                        );
                      })}
                      <label
                        title="Choisir une couleur secondaire libre"
                        className="relative inline-flex h-6 cursor-pointer items-center gap-1 rounded-full border border-white/15 bg-white/[0.06] px-2 text-[10px] font-medium text-white/90 transition hover:bg-white/[0.12]"
                      >
                        Libre
                        <input
                          type="color"
                          value={
                            config.presetId === "custom"
                              ? config.custom.accent2
                              : resolved.palette.accent2
                          }
                          onChange={(e) => handleCustomPatch({ accent2: e.target.value })}
                          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                        />
                      </label>
                    </div>
                  </div>

                  {/* Base surface tint */}
                  <div className="space-y-2">
                    <div className="text-[11px] font-medium text-white/90">Fond du panel</div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {CUSTOM_BASE_SURFACES.map((surface) => {
                        const selected =
                          config.presetId === "custom" &&
                          config.custom.ink.toLowerCase() === surface.hex.toLowerCase();
                        return (
                          <button
                            key={surface.id}
                            type="button"
                            onClick={() => handleCustomPatch({ ink: surface.hex })}
                            className={`flex items-center gap-1.5 rounded-xl border px-2 py-1.5 text-[11px] transition ${
                              selected
                                ? "border-white/35 bg-white/[0.1] text-white"
                                : "border-white/[0.08] bg-white/[0.03] text-[var(--muted)] hover:border-white/20 hover:text-white"
                            }`}
                          >
                            <span
                              className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/25"
                              style={{ backgroundColor: surface.hex }}
                            />
                            <span className="truncate">{surface.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Shared mood controls */}
              <div className="mt-4 space-y-3 border-t border-white/[0.08] pt-3">
                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-white/90">
                    Intensité lumineuse
                  </div>
                  <div className="grid grid-cols-3 gap-1 rounded-full border border-white/[0.08] bg-black/25 p-1">
                    {(
                      [
                        { id: "subtle", label: "Subtile" },
                        { id: "normal", label: "Équilibrée" },
                        { id: "vivid", label: "Intense" },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleIntensity(opt.id)}
                        className={`rounded-full px-2 py-1 text-[11px] font-medium transition ${
                          config.intensity === opt.id
                            ? "bg-white/[0.14] text-white"
                            : "text-[var(--muted)] hover:text-white"
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => updateConfig({ ...config, particles: !config.particles })}
                  className="flex w-full items-center justify-between rounded-2xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-[12px] transition hover:border-white/15 hover:bg-white/[0.06]"
                >
                  <span className="font-medium text-white/90">
                    Particules interactives
                  </span>
                  <span
                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition ${
                      config.particles
                        ? "border-transparent"
                        : "border-white/15 bg-white/10"
                    }`}
                    style={
                      config.particles
                        ? {
                            background: `linear-gradient(90deg, ${resolved.palette.accent1}, ${resolved.palette.accent2})`,
                          }
                        : undefined
                    }
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition ${
                        config.particles ? "translate-x-[18px]" : "translate-x-[2px]"
                      }`}
                    />
                  </span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

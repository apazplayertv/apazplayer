export type AdminThemePresetId =
  | "aurora"
  | "emerald"
  | "amethyst"
  | "sunset"
  | "gold"
  | "ruby"
  | "arctic"
  | "oled"
  | "custom";

export type AdminThemeIntensity = "subtle" | "normal" | "vivid";

export interface AdminThemePalette {
  ink: string;
  ink2: string;
  ink3: string;
  accent1: string; // primary highlight (replaces --mint)
  accent2: string; // secondary bright (replaces --sky)
  accent3: string; // deep glow (replaces --indigo)
  ice: string;
  text: string;
  muted: string;
}

export interface AdminThemePreset {
  id: Exclude<AdminThemePresetId, "custom">;
  name: string;
  tagline: string;
  palette: AdminThemePalette;
  /** Optional override for aurora glow opacity */
  auroraOpacity?: number;
}

export interface AdminThemeConfig {
  presetId: AdminThemePresetId;
  custom: {
    ink: string;
    accent1: string;
    accent2: string;
  };
  intensity: AdminThemeIntensity;
  particles: boolean;
}

export const ADMIN_THEME_STORAGE_KEY = "apaz_admin_theme_v1";
export const ADMIN_THEME_CHANGE_EVENT = "apaz-admin-theme-change";

export const ADMIN_THEME_PRESETS: AdminThemePreset[] = [
  {
    id: "aurora",
    name: "Apaz Aurora",
    tagline: "Signature cyan & bleu nuit",
    palette: {
      ink: "#02050d",
      ink2: "#070d1a",
      ink3: "#0c1526",
      accent1: "#7dede5",
      accent2: "#40baff",
      accent3: "#4870f4",
      ice: "#c8f4ff",
      text: "#f5f8ff",
      muted: "#8e9bb5",
    },
  },
  {
    id: "emerald",
    name: "Cyber Émeraude",
    tagline: "Forêt sombre & néon jade",
    palette: {
      ink: "#020a07",
      ink2: "#061510",
      ink3: "#0a2118",
      accent1: "#34d399",
      accent2: "#10b981",
      accent3: "#0d9488",
      ice: "#bbf7d0",
      text: "#f2fff9",
      muted: "#86a89c",
    },
  },
  {
    id: "amethyst",
    name: "Améthyste Néon",
    tagline: "Obsidienne & violet électrique",
    palette: {
      ink: "#07030e",
      ink2: "#10081f",
      ink3: "#180d2d",
      accent1: "#e879f9",
      accent2: "#a855f7",
      accent3: "#6366f1",
      ice: "#f5d0fe",
      text: "#faf5ff",
      muted: "#a596ba",
    },
  },
  {
    id: "sunset",
    name: "Soleil Couchant",
    tagline: "Crépuscule chaud & corail doré",
    palette: {
      ink: "#0d0604",
      ink2: "#170b08",
      ink3: "#24110c",
      accent1: "#fbbf24",
      accent2: "#fb923c",
      accent3: "#f43f5e",
      ice: "#fde68a",
      text: "#fff8f3",
      muted: "#b89c92",
    },
  },
  {
    id: "gold",
    name: "Or Impérial",
    tagline: "Velours noir & champagne",
    palette: {
      ink: "#090704",
      ink2: "#130f08",
      ink3: "#1f180c",
      accent1: "#fde047",
      accent2: "#eab308",
      accent3: "#d97706",
      ice: "#fef9c3",
      text: "#fffdf5",
      muted: "#b3a588",
    },
  },
  {
    id: "ruby",
    name: "Cerise Rubis",
    tagline: "Bordeaux profond & rose néon",
    palette: {
      ink: "#0b0306",
      ink2: "#16070d",
      ink3: "#240b15",
      accent1: "#fda4af",
      accent2: "#fb7185",
      accent3: "#e11d48",
      ice: "#ffe4e6",
      text: "#fff5f7",
      muted: "#b88e99",
    },
  },
  {
    id: "arctic",
    name: "Océan Arctique",
    tagline: "Ardoise bleue & glacier pur",
    palette: {
      ink: "#030912",
      ink2: "#081424",
      ink3: "#0e2036",
      accent1: "#bae6fd",
      accent2: "#38bdf8",
      accent3: "#2563eb",
      ice: "#e0f2fe",
      text: "#f0f9ff",
      muted: "#8ea8c2",
    },
  },
  {
    id: "oled",
    name: "Minuit OLED",
    tagline: "Noir pur minimal & argent",
    palette: {
      ink: "#000000",
      ink2: "#08090c",
      ink3: "#111318",
      accent1: "#e2e8f0",
      accent2: "#94a3b8",
      accent3: "#475569",
      ice: "#f8fafc",
      text: "#ffffff",
      muted: "#8b93a1",
    },
    auroraOpacity: 0.22,
  },
];

export const CUSTOM_BASE_SURFACES: Array<{ id: string; label: string; hex: string }> = [
  { id: "obsidian", label: "Noir pur", hex: "#000000" },
  { id: "midnight", label: "Nuit", hex: "#02050d" },
  { id: "slate", label: "Ardoise", hex: "#060c18" },
  { id: "forest", label: "Forêt", hex: "#030b08" },
  { id: "plum", label: "Prune", hex: "#090412" },
  { id: "espresso", label: "Chaud", hex: "#0c0605" },
];

export const CUSTOM_ACCENT_SWATCHES: string[] = [
  "#7dede5",
  "#40baff",
  "#34d399",
  "#a855f7",
  "#e879f9",
  "#fb7185",
  "#fb923c",
  "#fbbf24",
  "#f43f5e",
  "#38bdf8",
];

export const DEFAULT_ADMIN_THEME: AdminThemeConfig = {
  presetId: "aurora",
  custom: {
    ink: "#02050d",
    accent1: "#7dede5",
    accent2: "#40baff",
  },
  intensity: "normal",
  particles: true,
};

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.trim().replace(/^#/, "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return [64, 186, 255];
  }
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const to = (v: number) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0");
  return `#${to(r)}${to(g)}${to(b)}`;
}

function mixHex(a: string, b: string, weightB: number): string {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const w = clamp(weightB, 0, 1);
  return rgbToHex(ar + (br - ar) * w, ag + (bg - ag) * w, ab + (bb - ab) * w);
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function normalizeHex(value: string, fallback: string): string {
  const clean = value.trim();
  if (/^#[0-9a-fA-F]{6}$/.test(clean)) return clean.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(clean)) {
    const c = clean.slice(1);
    return `#${c[0]}${c[0]}${c[1]}${c[1]}${c[2]}${c[2]}`.toLowerCase();
  }
  return fallback;
}

export function resolveAdminThemePalette(config: AdminThemeConfig): {
  palette: AdminThemePalette;
  auroraOpacity: number;
  name: string;
} {
  const intensityMap: Record<AdminThemeIntensity, number> = {
    subtle: 0.24,
    normal: 0.42,
    vivid: 0.62,
  };

  if (config.presetId === "custom") {
    const ink = normalizeHex(config.custom.ink, "#02050d");
    const accent1 = normalizeHex(config.custom.accent1, "#7dede5");
    const accent2 = normalizeHex(config.custom.accent2, "#40baff");
    const accent3 = mixHex(accent2, "#3b4cca", 0.35);
    const ice = mixHex(accent1, "#ffffff", 0.62);
    const ink2 = mixHex(ink, accent2, 0.06);
    const ink3 = mixHex(ink, accent2, 0.11);
    const muted = mixHex("#8e9bb5", accent1, 0.1);
    return {
      name: "Personnalisé",
      palette: {
        ink,
        ink2,
        ink3,
        accent1,
        accent2,
        accent3,
        ice,
        text: "#f5f8ff",
        muted,
      },
      auroraOpacity: intensityMap[config.intensity],
    };
  }

  const preset =
    ADMIN_THEME_PRESETS.find((p) => p.id === config.presetId) ??
    ADMIN_THEME_PRESETS[0];

  const baseOpacity = preset.auroraOpacity ?? 0.42;
  const multiplier =
    config.intensity === "subtle" ? 0.56 : config.intensity === "vivid" ? 1.4 : 1;

  return {
    name: preset.name,
    palette: preset.palette,
    auroraOpacity: clamp(baseOpacity * multiplier, 0.1, 0.72),
  };
}

export function loadAdminTheme(): AdminThemeConfig {
  if (typeof window === "undefined") return DEFAULT_ADMIN_THEME;
  try {
    const raw = window.localStorage.getItem(ADMIN_THEME_STORAGE_KEY);
    if (!raw) return DEFAULT_ADMIN_THEME;
    const parsed = JSON.parse(raw) as Partial<AdminThemeConfig>;
    const validPreset =
      parsed.presetId === "custom" ||
      ADMIN_THEME_PRESETS.some((p) => p.id === parsed.presetId);
    const validIntensity =
      parsed.intensity === "subtle" ||
      parsed.intensity === "normal" ||
      parsed.intensity === "vivid";
    return {
      presetId: validPreset && parsed.presetId ? parsed.presetId : "aurora",
      custom: {
        ink: normalizeHex(
          parsed.custom?.ink ?? DEFAULT_ADMIN_THEME.custom.ink,
          DEFAULT_ADMIN_THEME.custom.ink
        ),
        accent1: normalizeHex(
          parsed.custom?.accent1 ?? DEFAULT_ADMIN_THEME.custom.accent1,
          DEFAULT_ADMIN_THEME.custom.accent1
        ),
        accent2: normalizeHex(
          parsed.custom?.accent2 ?? DEFAULT_ADMIN_THEME.custom.accent2,
          DEFAULT_ADMIN_THEME.custom.accent2
        ),
      },
      intensity: validIntensity && parsed.intensity ? parsed.intensity : "normal",
      particles: typeof parsed.particles === "boolean" ? parsed.particles : true,
    };
  } catch {
    return DEFAULT_ADMIN_THEME;
  }
}

export function saveAdminTheme(config: AdminThemeConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ADMIN_THEME_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore storage quota errors
  }
}

const MANAGED_CSS_VARS = [
  "--ink",
  "--ink-2",
  "--ink-3",
  "--text",
  "--muted",
  "--ice",
  "--mint",
  "--sky",
  "--blue",
  "--indigo",
  "--grad",
  "--aurora-a",
  "--aurora-b",
  "--aurora-opacity",
  "--nav-bg-top",
  "--nav-bg-bottom",
  "--nav-pill-bg",
  "--nav-pill-border",
  "--nav-glow-1",
  "--nav-glow-2",
  "--card-bg",
  "--card-hover-shadow",
  "--btn-text",
  "--btn-shadow",
  "--btn-shadow-hover",
  "--input-bg",
  "--input-focus-ring",
  "--scroll-hover",
  "--bg-node-1",
  "--bg-node-2",
  "--bg-node-3",
  "--bg-node-4",
  "--bg-glow-1",
  "--bg-glow-2",
  "--bg-line-rgb",
  "--bg-cursor-line-rgb",
  "--accent-1-rgb",
  "--accent-2-rgb",
] as const;

export function applyAdminThemeToDocument(config: AdminThemeConfig): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const { palette, auroraOpacity } = resolveAdminThemePalette(config);

  const [r1, g1, b1] = hexToRgb(palette.accent1);
  const [r2, g2, b2] = hexToRgb(palette.accent2);
  const [r3, g3, b3] = hexToRgb(palette.accent3);
  const [ri2, gi2, bi2] = hexToRgb(palette.ink2);
  const [ri3, gi3, bi3] = hexToRgb(palette.ink3);

  const btnText =
    relativeLuminance(palette.accent1) > 0.35 || relativeLuminance(palette.accent2) > 0.35
      ? "#02101f"
      : "#ffffff";

  root.setAttribute("data-admin-theme", config.presetId);
  root.setAttribute("data-admin-particles", config.particles ? "on" : "off");

  root.style.setProperty("--ink", palette.ink);
  root.style.setProperty("--ink-2", palette.ink2);
  root.style.setProperty("--ink-3", palette.ink3);
  root.style.setProperty("--text", palette.text);
  root.style.setProperty("--muted", palette.muted);
  root.style.setProperty("--ice", palette.ice);
  root.style.setProperty("--mint", palette.accent1);
  root.style.setProperty("--sky", palette.accent2);
  root.style.setProperty("--blue", mixHex(palette.accent2, palette.accent3, 0.5));
  root.style.setProperty("--indigo", palette.accent3);
  root.style.setProperty(
    "--grad",
    `linear-gradient(120deg, ${palette.ice} 0%, ${palette.accent1} 28%, ${palette.accent2} 62%, ${palette.accent3} 100%)`
  );

  root.style.setProperty("--aurora-a", `rgba(${r3}, ${g3}, ${b3}, 0.52)`);
  root.style.setProperty("--aurora-b", `rgba(${r1}, ${g1}, ${b1}, 0.38)`);
  root.style.setProperty("--aurora-opacity", String(auroraOpacity));

  root.style.setProperty("--nav-bg-top", `rgba(${ri3}, ${gi3}, ${bi3}, 0.8)`);
  root.style.setProperty("--nav-bg-bottom", `rgba(${ri2}, ${gi2}, ${bi2}, 0.74)`);
  root.style.setProperty(
    "--nav-pill-bg",
    `linear-gradient(135deg, rgba(${r2}, ${g2}, ${b2}, 0.24) 0%, rgba(${r1}, ${g1}, ${b1}, 0.16) 52%, rgba(${r3}, ${g3}, ${b3}, 0.24) 100%)`
  );
  root.style.setProperty("--nav-pill-border", `rgba(${r1}, ${g1}, ${b1}, 0.38)`);
  root.style.setProperty("--nav-glow-1", `rgba(${r2}, ${g2}, ${b2}, 0.45)`);
  root.style.setProperty("--nav-glow-2", `rgba(${r1}, ${g1}, ${b1}, 0.55)`);

  root.style.setProperty("--card-bg", `rgba(${ri3}, ${gi3}, ${bi3}, 0.72)`);
  root.style.setProperty("--card-hover-shadow", `rgba(${r2}, ${g2}, ${b2}, 0.36)`);
  root.style.setProperty("--btn-text", btnText);
  root.style.setProperty("--btn-shadow", `rgba(${r2}, ${g2}, ${b2}, 0.6)`);
  root.style.setProperty("--btn-shadow-hover", `rgba(${r2}, ${g2}, ${b2}, 0.82)`);
  root.style.setProperty("--input-bg", `rgba(${ri2}, ${gi2}, ${bi2}, 0.86)`);
  root.style.setProperty("--input-focus-ring", `rgba(${r2}, ${g2}, ${b2}, 0.2)`);
  root.style.setProperty("--scroll-hover", `rgba(${r1}, ${g1}, ${b1}, 0.48)`);

  root.style.setProperty("--bg-node-1", palette.accent1);
  root.style.setProperty("--bg-node-2", palette.accent2);
  root.style.setProperty("--bg-node-3", palette.accent3);
  root.style.setProperty("--bg-node-4", palette.ice);
  root.style.setProperty("--bg-glow-1", `rgba(${r2}, ${g2}, ${b2}, 0.17)`);
  root.style.setProperty("--bg-glow-2", `rgba(${r1}, ${g1}, ${b1}, 0.08)`);
  root.style.setProperty("--bg-line-rgb", `${r2}, ${g2}, ${b2}`);
  root.style.setProperty("--bg-cursor-line-rgb", `${r1}, ${g1}, ${b1}`);
  root.style.setProperty("--accent-1-rgb", `${r1}, ${g1}, ${b1}`);
  root.style.setProperty("--accent-2-rgb", `${r2}, ${g2}, ${b2}`);

  window.dispatchEvent(new CustomEvent(ADMIN_THEME_CHANGE_EVENT));
}

export function clearAdminThemeFromDocument(): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.removeAttribute("data-admin-theme");
  root.removeAttribute("data-admin-particles");
  for (const key of MANAGED_CSS_VARS) {
    root.style.removeProperty(key);
  }
  window.dispatchEvent(new CustomEvent(ADMIN_THEME_CHANGE_EVENT));
}

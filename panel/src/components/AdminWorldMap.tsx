"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { geoGraticule10, geoNaturalEarth1, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import worldAtlas from "world-atlas/countries-110m.json";
import {
  Globe2,
  MapPin,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { ISO_NUMERIC_TO_ALPHA2, resolveDeviceCoords } from "@/lib/geo-coords";

export interface WorldMapDevice {
  id: string;
  mac_address: string;
  platform: string;
  app_version: string;
  country_code: string | null;
  city: string | null;
  latitude?: number | null;
  longitude?: number | null;
  device_model: string | null;
  handshake_count: number;
  playlists_count: number;
  local_sources_count: number;
  effective_status: string;
  last_seen_at: string;
}

interface AdminWorldMapProps {
  devices: WorldMapDevice[];
  allDevices?: WorldMapDevice[];
  selectedCountry: string;
  onSelectCountry: (countryCode: string) => void;
  onSelectDevice?: (deviceId: string) => void;
  onRefresh?: () => Promise<void> | void;
}

type AutoRefreshMinutes = 0 | 5 | 30 | 60;

const REFRESH_OPTIONS: Array<{ value: AutoRefreshMinutes; label: string }> = [
  { value: 30, label: "30 min" },
  { value: 60, label: "1 h" },
  { value: 5, label: "5 min" },
  { value: 0, label: "Off" },
];

const LS_REFRESH_KEY = "apaz_map_auto_refresh_min";
const LS_SOUND_KEY = "apaz_map_sound_enabled";

/** Soft, melodic ascending chime synthesized via Web Audio API (no external asset). */
function playArrivalChime(ctxRef: React.MutableRefObject<AudioContext | null>) {
  if (typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!ctxRef.current) {
      ctxRef.current = new AudioCtx();
    }
    const ctx = ctxRef.current;
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    // Gentle E-major warm chime (E5 -> G#5 -> B5 -> E6)
    const notes = [
      { freq: 659.25, delay: 0, dur: 0.42, peak: 0.085 },
      { freq: 830.61, delay: 0.11, dur: 0.45, peak: 0.085 },
      { freq: 987.77, delay: 0.22, dur: 0.52, peak: 0.09 },
      { freq: 1318.51, delay: 0.34, dur: 0.68, peak: 0.065 },
    ];

    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(n.freq, now + n.delay);

      gain.gain.setValueAtTime(0.0001, now + n.delay);
      gain.gain.linearRampToValueAtTime(n.peak, now + n.delay + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + n.delay + n.dur);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.delay);
      osc.stop(now + n.delay + n.dur + 0.02);
    }
  } catch {
    // Ignore audio restrictions silently
  }
}

interface MapCluster {
  key: string;
  x: number;
  y: number;
  city: string | null;
  countryCode: string | null;
  devices: WorldMapDevice[];
  paidCount: number;
  playlistCount: number;
  recent1h: boolean;
  recent24h: boolean;
}

interface Viewport {
  scale: number;
  tx: number;
  ty: number;
}

type PinStatus = "paid" | "active" | "trial";

const PIN_PALETTES: Record<
  PinStatus,
  {
    color: string;
    wingStart: string;
    wingEnd: string;
    accent: string;
    bodyStart: string;
    bodyMid: string;
    bodyEnd: string;
  }
> = {
  paid: {
    color: "#22c55e",
    wingStart: "#dcfce7",
    wingEnd: "#16a34a",
    accent: "#15803d",
    bodyStart: "#86efac",
    bodyMid: "#22c55e",
    bodyEnd: "#15803d",
  },
  active: {
    color: "#7dede5",
    wingStart: "#e6fffa",
    wingEnd: "#2dd4bf",
    accent: "#0d9488",
    bodyStart: "#99f6e4",
    bodyMid: "#7dede5",
    bodyEnd: "#14b8a6",
  },
  trial: {
    color: "#40baff",
    wingStart: "#d6f5ff",
    wingEnd: "#3b82f6",
    accent: "#2563eb",
    bodyStart: "#7dd3fc",
    bodyMid: "#40baff",
    bodyEnd: "#2563eb",
  },
};

function LegendBirdIcon({ status }: { status: PinStatus }) {
  const p = PIN_PALETTES[status];
  const uid = `legend-bird-${status}`;
  return (
    <svg
      viewBox="0 0 72 64"
      className="h-3.5 w-4 shrink-0"
      style={{ filter: `drop-shadow(0 0 4px ${p.color}88)` }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${uid}-w`} x1="5" y1="7" x2="39" y2="40" gradientUnits="userSpaceOnUse">
          <stop stopColor={p.wingStart} />
          <stop offset="1" stopColor={p.wingEnd} />
        </linearGradient>
        <linearGradient id={`${uid}-b`} x1="62" y1="22" x2="17" y2="55" gradientUnits="userSpaceOnUse">
          <stop stopColor={p.bodyStart} />
          <stop offset="0.48" stopColor={p.bodyMid} />
          <stop offset="1" stopColor={p.bodyEnd} />
        </linearGradient>
      </defs>
      <path d="M5 7c15 2 29 10 37 22L28 38C25 24 13 18 5 7Z" fill={`url(#${uid}-w)`} />
      <path d="m5 27 24 9-8 8C14 40 9 34 5 27Z" fill={p.accent} />
      <path
        d="m12 57 14-21 10-6 5-7c4-6 12-6 16 1l10 5-12 3c-4 10-15 17-30 18L12 57Z"
        fill={`url(#${uid}-b)`}
      />
      <path d="m35 32 10 5-10 5z" fill="#041022" opacity={0.8} />
    </svg>
  );
}

const MAP_WIDTH = 960;
const MAP_HEIGHT = 430;
const MIN_SCALE = 1;
const MAX_SCALE = 7;

const REGION_PRESETS: Array<{ id: string; label: string; lon: number; lat: number; scale: number }> = [
  { id: "world", label: "Monde", lon: 0, lat: 15, scale: 1 },
  { id: "eu", label: "Europe", lon: 9, lat: 48, scale: 3.6 },
  { id: "am", label: "Amériques", lon: -72, lat: 10, scale: 2.1 },
  { id: "mena", label: "Maghreb / MO", lon: 15, lat: 29, scale: 3.1 },
];

function clampViewport(scale: number, tx: number, ty: number): Viewport {
  const s = Math.max(MIN_SCALE, Math.min(MAX_SCALE, scale));
  if (s <= 1.001) return { scale: 1, tx: 0, ty: 0 };
  const minTx = MAP_WIDTH * (1 - s);
  const minTy = MAP_HEIGHT * (1 - s);
  return {
    scale: s,
    tx: Math.max(minTx, Math.min(0, tx)),
    ty: Math.max(minTy, Math.min(0, ty)),
  };
}

function countryCodeToFlag(code: string | null): string {
  if (!code || !/^[A-Z]{2}$/i.test(code)) return "🌍";
  return code
    .toUpperCase()
    .split("")
    .map((c) => String.fromCodePoint(127397 + c.charCodeAt(0)))
    .join("");
}

function formatPlatformShort(d: { platform: string; app_version: string }): string {
  if (/vega/i.test(d.app_version || "")) return "VEGA OS";
  return (d.platform || "—").replace("_", " ").toUpperCase();
}

function formatRelativeShort(iso: string): string {
  const diffMin = Math.floor((Date.now() - Date.parse(iso)) / 60_000);
  if (!Number.isFinite(diffMin)) return "—";
  if (diffMin < 2) return "À l'instant";
  if (diffMin < 60) return `${diffMin} min`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `${diffH} h`;
  return `${Math.floor(diffH / 24)} j`;
}

export function AdminWorldMap({
  devices,
  allDevices,
  selectedCountry,
  onSelectCountry,
  onSelectDevice,
  onRefresh,
}: AdminWorldMapProps) {
  const [hoveredClusterKey, setHoveredClusterKey] = useState<string | null>(null);
  const [pinnedClusterKey, setPinnedClusterKey] = useState<string | null>(null);
  const [viewport, setViewport] = useState<Viewport>({ scale: 1, tx: 0, ty: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<"all" | PinStatus>("all");
  const [showLabelsOverride, setShowLabelsOverride] = useState<boolean | null>(null);
  const [autoRefreshMin, setAutoRefreshMin] = useState<AutoRefreshMinutes>(30);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastRefreshLabel, setLastRefreshLabel] = useState<string | null>(null);
  const [recentArrivals, setRecentArrivals] = useState<WorldMapDevice[]>([]);
  const [highlightedIds, setHighlightedIds] = useState<Set<string>>(() => new Set());

  const audioCtxRef = useRef<AudioContext | null>(null);
  const knownDeviceIdsRef = useRef<Set<string> | null>(null);
  const arrivalTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  // Hydrate persisted auto-refresh & sound preferences
  useEffect(() => {
    try {
      const savedMin = Number(localStorage.getItem(LS_REFRESH_KEY));
      if (savedMin === 0 || savedMin === 5 || savedMin === 30 || savedMin === 60) {
        setAutoRefreshMin(savedMin);
      }
      const savedSound = localStorage.getItem(LS_SOUND_KEY);
      if (savedSound === "0") setSoundEnabled(false);
      else if (savedSound === "1") setSoundEnabled(true);
    } catch {
      // ignore storage access issues
    }
  }, []);

  // Unlock Web Audio context on first user interaction so future timed chimes always play
  const unlockAudio = useCallback(() => {
    if (typeof window === "undefined") return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      if (audioCtxRef.current.state === "suspended") {
        audioCtxRef.current.resume().catch(() => {});
      }
    } catch {
      // ignore
    }
  }, []);

  const triggerRefresh = useCallback(async () => {
    if (!onRefresh) return;
    setIsRefreshing(true);
    try {
      await onRefresh();
      setLastRefreshLabel(
        new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
      );
    } finally {
      setIsRefreshing(false);
    }
  }, [onRefresh]);

  // Scheduled auto-refresh (every 30m / 1h / 5m)
  useEffect(() => {
    if (!onRefresh || autoRefreshMin <= 0) return;
    const ms = autoRefreshMin * 60_000;
    const id = setInterval(() => {
      void triggerRefresh();
    }, ms);
    return () => clearInterval(id);
  }, [onRefresh, autoRefreshMin, triggerRefresh]);

  // Detect genuinely new device installations (using unfiltered allDevices when provided)
  const trackedDevices = allDevices ?? devices;
  useEffect(() => {
    if (trackedDevices.length === 0) return;

    if (knownDeviceIdsRef.current === null) {
      knownDeviceIdsRef.current = new Set(trackedDevices.map((d) => d.id));
      return;
    }

    const known = knownDeviceIdsRef.current;
    const newcomers: WorldMapDevice[] = [];
    for (const d of trackedDevices) {
      if (!known.has(d.id)) {
        known.add(d.id);
        newcomers.push(d);
      }
    }

    if (newcomers.length > 0) {
      if (soundEnabledRef.current) {
        playArrivalChime(audioCtxRef);
      }
      setRecentArrivals(newcomers);
      setHighlightedIds(new Set(newcomers.map((d) => d.id)));
      if (arrivalTimerRef.current) clearTimeout(arrivalTimerRef.current);
      arrivalTimerRef.current = setTimeout(() => {
        setRecentArrivals([]);
        setHighlightedIds(new Set());
      }, 15_000);
    }
  }, [trackedDevices]);

  useEffect(() => {
    return () => {
      if (arrivalTimerRef.current) clearTimeout(arrivalTimerRef.current);
    };
  }, []);

  const showCityLabels =
    showLabelsOverride !== null ? showLabelsOverride : isFullscreen || viewport.scale >= 2.2;

  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsFullscreen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isFullscreen]);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startClientX: number;
    startClientY: number;
    startTx: number;
    startTy: number;
  }>({
    active: false,
    moved: false,
    startClientX: 0,
    startClientY: 0,
    startTx: 0,
    startTy: 0,
  });

  const { countries, projection, graticulePath } = useMemo(() => {
    const topo = worldAtlas as unknown as Topology<{
      countries: GeometryCollection;
    }>;
    const fc = feature(topo, topo.objects.countries) as FeatureCollection<Geometry>;
    const filteredFeatures = fc.features.filter((f) => String(f.id) !== "010");
    const collection: FeatureCollection<Geometry> = {
      type: "FeatureCollection",
      features: filteredFeatures,
    };

    const proj = geoNaturalEarth1().fitExtent(
      [
        [10, 10],
        [MAP_WIDTH - 10, MAP_HEIGHT - 10],
      ],
      collection
    );
    const gen = geoPath(proj);
    const grat = gen(geoGraticule10()) || "";

    const items = filteredFeatures.map((f: Feature<Geometry>) => {
      const numericId = String(f.id ?? "").padStart(3, "0");
      return {
        id: numericId,
        alpha2: ISO_NUMERIC_TO_ALPHA2[numericId] || null,
        d: gen(f) || "",
      };
    });

    return {
      countries: items,
      projection: proj,
      graticulePath: grat,
    };
  }, []);

  // Quantize zoom scale so panning stays 60fps while zooming splits dense clusters cleanly
  const clusterZoomBucket = Math.round(viewport.scale * 4) / 4;

  const { clusters, countryCounts, locatedCount, unlocatedCount, active24hCount, statusCounts } =
    useMemo(() => {
      const nowMs = Date.now();
      const byKey = new Map<string, MapCluster & { sumX: number; sumY: number }>();
      const byCountry = new Map<string, number>();
      const counts: Record<PinStatus, number> = { paid: 0, active: 0, trial: 0 };
      let located = 0;
      let unlocated = 0;
      let recent24 = 0;

      // Dynamic grid shrinks as you zoom in so city pins separate smoothly
      const clusterGrid = Math.max(0.6, 5.5 / Math.max(1, clusterZoomBucket));

      for (const d of devices) {
        const coords = resolveDeviceCoords(d);
        const cc = d.country_code ? d.country_code.toUpperCase() : null;
        if (cc) {
          byCountry.set(cc, (byCountry.get(cc) || 0) + 1);
        }

        if (!coords) {
          unlocated++;
          continue;
        }

        const projected = projection(coords);
        if (!projected) {
          unlocated++;
          continue;
        }

        located++;
        const ageHours = d.last_seen_at ? (nowMs - Date.parse(d.last_seen_at)) / 3_600_000 : Infinity;
        const is1h = Number.isFinite(ageHours) && ageHours <= 1;
        const is24h = Number.isFinite(ageHours) && ageHours <= 24;
        if (is24h) recent24++;

        const isPaid = d.effective_status === "active_1y" || d.effective_status === "active_lifetime";
        const deviceStatus: PinStatus = isPaid ? "paid" : is24h ? "active" : "trial";
        counts[deviceStatus]++;

        if (statusFilter !== "all" && deviceStatus !== statusFilter) {
          continue;
        }

        const hasSource = Math.max(d.playlists_count || 0, d.local_sources_count || 0) > 0;

        // Regrouper par position projetée proche (rayon adaptatif au zoom)
        const clusterKey = `${Math.round(projected[0] / clusterGrid)}_${Math.round(projected[1] / clusterGrid)}_${cc || "xx"}`;

        const existing = byKey.get(clusterKey);
        if (existing) {
          existing.devices.push(d);
          existing.sumX += projected[0];
          existing.sumY += projected[1];
          existing.x = existing.sumX / existing.devices.length;
          existing.y = existing.sumY / existing.devices.length;
          if (d.city && !existing.city) existing.city = d.city;
          if (isPaid) existing.paidCount++;
          if (hasSource) existing.playlistCount++;
          if (is1h) existing.recent1h = true;
          if (is24h) existing.recent24h = true;
        } else {
          byKey.set(clusterKey, {
            key: clusterKey,
            x: projected[0],
            y: projected[1],
            sumX: projected[0],
            sumY: projected[1],
            city: d.city,
            countryCode: cc,
            devices: [d],
            paidCount: isPaid ? 1 : 0,
            playlistCount: hasSource ? 1 : 0,
            recent1h: is1h,
            recent24h: is24h,
          });
        }
      }

      // Toujours dessiner les clusters payants au-dessus des essais pour qu'ils restent bien visibles
      const sortedClusters = Array.from(byKey.values()).sort((a, b) => {
        const aPaid = a.paidCount > 0 ? 1 : 0;
        const bPaid = b.paidCount > 0 ? 1 : 0;
        if (aPaid !== bPaid) return aPaid - bPaid;
        return a.devices.length - b.devices.length;
      });

      return {
        clusters: sortedClusters,
        countryCounts: byCountry,
        locatedCount: located,
        unlocatedCount: unlocated,
        active24hCount: recent24,
        statusCounts: counts,
      };
    }, [devices, projection, clusterZoomBucket, statusFilter]);

  const topCountries = useMemo(
    () => Array.from(countryCounts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 8),
    [countryCounts]
  );

  const activeClusterKey = pinnedClusterKey || hoveredClusterKey;
  const activeCluster = useMemo(
    () => (activeClusterKey ? clusters.find((c) => c.key === activeClusterKey) || null : null),
    [clusters, activeClusterKey]
  );
  const isPinned = Boolean(pinnedClusterKey && activeCluster && activeCluster.key === pinnedClusterKey);

  const zoomAt = useCallback((factor: number, focusSvgX = MAP_WIDTH / 2, focusSvgY = MAP_HEIGHT / 2) => {
    setViewport((prev) => {
      const nextScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, prev.scale * factor));
      const ratio = nextScale / prev.scale;
      const nextTx = focusSvgX - (focusSvgX - prev.tx) * ratio;
      const nextTy = focusSvgY - (focusSvgY - prev.ty) * ratio;
      return clampViewport(nextScale, nextTx, nextTy);
    });
  }, []);

  const focusRegion = useCallback(
    (lon: number, lat: number, scale: number) => {
      if (scale <= 1) {
        setViewport({ scale: 1, tx: 0, ty: 0 });
        return;
      }
      const pt = projection([lon, lat]);
      if (!pt) return;
      const tx = MAP_WIDTH / 2 - pt[0] * scale;
      const ty = MAP_HEIGHT / 2 - pt[1] * scale;
      setViewport(clampViewport(scale, tx, ty));
    },
    [projection]
  );

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onNativeWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = svg.getBoundingClientRect();
      const svgX = ((e.clientX - rect.left) / rect.width) * MAP_WIDTH;
      const svgY = ((e.clientY - rect.top) / rect.height) * MAP_HEIGHT;
      const factor = e.deltaY < 0 ? 1.28 : 1 / 1.28;
      zoomAt(factor, svgX, svgY);
    };
    svg.addEventListener("wheel", onNativeWheel, { passive: false });
    return () => svg.removeEventListener("wheel", onNativeWheel);
  }, [zoomAt]);

  function handlePointerDown(e: React.PointerEvent<SVGSVGElement>) {
    if (e.button !== 0 || viewport.scale <= 1) return;
    dragRef.current = {
      active: true,
      moved: false,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startTx: viewport.tx,
      startTy: viewport.ty,
    };
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!dragRef.current.active || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const dx = ((e.clientX - dragRef.current.startClientX) / rect.width) * MAP_WIDTH;
    const dy = ((e.clientY - dragRef.current.startClientY) / rect.height) * MAP_HEIGHT;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
      dragRef.current.moved = true;
    }
    setViewport((prev) =>
      clampViewport(prev.scale, dragRef.current.startTx + dx, dragRef.current.startTy + dy)
    );
  }

  function handlePointerUp(e: React.PointerEvent<SVGSVGElement>) {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  }

  function handleCountryClick(cc: string | null) {
    if (!cc || dragRef.current.moved) return;
    setPinnedClusterKey(null);
    onSelectCountry(selectedCountry === cc ? "all" : cc);
  }

  function handlePinClick(cluster: MapCluster) {
    if (dragRef.current.moved) return;
    if (onSelectDevice && cluster.devices.length === 1) {
      setPinnedClusterKey(null);
      setIsFullscreen(false);
      onSelectDevice(cluster.devices[0].id);
      return;
    }
    if (onSelectDevice && cluster.devices.length > 1) {
      setPinnedClusterKey((prev) => (prev === cluster.key ? null : cluster.key));
      return;
    }
    handleCountryClick(cluster.countryCode);
  }

  // Adaptive pin scale so zoomed-in pins separate crisply without bloating
  const invPinScale = 1 / Math.pow(viewport.scale, 0.72);

  // Screen-space percentage coordinates of the active pin (accounting for zoom + pan)
  const tooltipPos = useMemo(() => {
    if (!activeCluster) return null;
    const sx = activeCluster.x * viewport.scale + viewport.tx;
    const sy = activeCluster.y * viewport.scale + viewport.ty;
    const px = (sx / MAP_WIDTH) * 100;
    const py = (sy / MAP_HEIGHT) * 100;
    return {
      left: `${Math.min(Math.max(px, 12), 68)}%`,
      top: `${py > 54 ? Math.max(py - 44, 4) : Math.min(py + 6, 56)}%`,
    };
  }, [activeCluster, viewport]);

  return (
    <div
      onPointerDown={unlockAudio}
      className={
        isFullscreen
          ? "fixed inset-0 z-50 flex flex-col overflow-hidden bg-[#030b18]/98 p-4 backdrop-blur-xl sm:p-5"
          : "glass-card relative overflow-hidden rounded-3xl border border-[#40baff]/20 p-4 sm:p-5"
      }
    >
      {/* Subtle cyber-glass radial glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 70% 55% at 50% 45%, rgba(64,186,255,0.09) 0%, rgba(125,237,229,0.03) 45%, transparent 75%)",
        }}
      />

      {/* Header */}
      <div className="relative z-10 mb-3 flex shrink-0 flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-2 text-xs font-bold text-white">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#7dede5] opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#7dede5]" />
            </span>
            <Globe2 className="h-4 w-4 text-[#7dede5]" />
            <span>Carte en direct</span>
          </div>
          <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] text-[#c5d9e8]">
            <strong className="text-white">{locatedCount}</strong> localisé{locatedCount > 1 ? "s" : ""} ·{" "}
            <strong className="text-white">{countryCounts.size}</strong> pays
          </span>
          {active24hCount > 0 && (
            <span className="rounded-full border border-[#7dede5]/25 bg-[#7dede5]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#7dede5]">
              {active24hCount} actif{active24hCount > 1 ? "s" : ""} &lt; 24h
            </span>
          )}
          {unlocatedCount > 0 && (
            <span className="text-[11px] text-[#8e9bb5]">
              ({unlocatedCount} en attente de reconnexion)
            </span>
          )}
        </div>

        {/* Region presets + Clickable status legend + City labels + Fullscreen */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-full border border-white/10 bg-white/[0.03] p-0.5">
            {REGION_PRESETS.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => focusRegion(r.lon, r.lat, r.scale)}
                className="rounded-full px-2.5 py-0.5 text-[10px] font-semibold text-[#c5d9e8] transition hover:bg-white/10 hover:text-white"
              >
                {r.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            {(
              [
                { status: "paid" as const, label: "Payant", activeCls: "border-emerald-400/50 bg-emerald-400/15 text-emerald-200" },
                { status: "active" as const, label: "Actif < 24h", activeCls: "border-[#7dede5]/50 bg-[#7dede5]/15 text-[#c7fffb]" },
                { status: "trial" as const, label: "Essai", activeCls: "border-[#40baff]/50 bg-[#40baff]/15 text-[#cfefff]" },
              ] as const
            ).map((item) => {
              const isActive = statusFilter === item.status;
              const isDimmed = statusFilter !== "all" && !isActive;
              return (
                <button
                  key={item.status}
                  type="button"
                  title={`Filtrer : ${item.label}`}
                  onClick={() => {
                    setPinnedClusterKey(null);
                    setStatusFilter((prev) => (prev === item.status ? "all" : item.status));
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 transition ${
                    isActive
                      ? item.activeCls
                      : isDimmed
                        ? "border-white/5 bg-white/[0.02] text-[#8e9bb5] opacity-45 hover:opacity-85"
                        : "border-white/10 bg-white/[0.03] text-[#b4c5dc] hover:border-white/25 hover:text-white"
                  }`}
                >
                  <LegendBirdIcon status={item.status} />
                  <span>{item.label}</span>
                  <span className="text-[10px] opacity-75">{statusCounts[item.status]}</span>
                </button>
              );
            })}
          </div>

          {onRefresh && (
            <div className="inline-flex items-center gap-0.5 rounded-full border border-white/10 bg-white/[0.03] p-0.5 text-[10px]">
              <button
                type="button"
                title={
                  lastRefreshLabel
                    ? `Actualiser maintenant (dernière màj ${lastRefreshLabel})`
                    : "Actualiser la carte maintenant"
                }
                onClick={() => void triggerRefresh()}
                disabled={isRefreshing}
                className="flex h-5 w-5 items-center justify-center rounded-full text-[#7dede5] transition hover:bg-white/10 disabled:opacity-50"
              >
                <RefreshCw className={`h-3 w-3 ${isRefreshing ? "animate-spin" : ""}`} />
              </button>
              <select
                aria-label="Fréquence d'actualisation automatique"
                title="Fréquence de mise à jour automatique de la carte"
                value={autoRefreshMin}
                onChange={(e) => {
                  const val = Number(e.target.value) as AutoRefreshMinutes;
                  setAutoRefreshMin(val);
                  try {
                    localStorage.setItem(LS_REFRESH_KEY, String(val));
                  } catch {
                    // ignore
                  }
                }}
                className="cursor-pointer bg-transparent pr-1.5 text-[10px] font-semibold text-[#c5d9e8] outline-none"
              >
                {REFRESH_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-[#051226] text-white">
                    Auto {opt.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <button
            type="button"
            title={
              soundEnabled
                ? "Alerte sonore activée (cliquer pour couper)"
                : "Alerte sonore coupée (cliquer pour activer et tester)"
            }
            onClick={() => {
              const next = !soundEnabled;
              setSoundEnabled(next);
              try {
                localStorage.setItem(LS_SOUND_KEY, next ? "1" : "0");
              } catch {
                // ignore
              }
              if (next) {
                playArrivalChime(audioCtxRef);
              }
            }}
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-1 text-[10px] font-semibold transition ${
              soundEnabled
                ? "border-[#7dede5]/40 bg-[#7dede5]/10 text-[#7dede5] hover:bg-[#7dede5]/20"
                : "border-white/10 bg-white/[0.03] text-[#8e9bb5] hover:border-white/25 hover:text-white"
            }`}
          >
            {soundEnabled ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
            <span className="hidden sm:inline">{soundEnabled ? "Son" : "Muet"}</span>
          </button>

          <button
            type="button"
            title={showCityLabels ? "Masquer les noms de villes" : "Afficher les noms de villes"}
            onClick={() => setShowLabelsOverride((prev) => (prev === null ? !showCityLabels : !prev))}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold transition ${
              showCityLabels
                ? "border-[#7dede5]/45 bg-[#7dede5]/15 text-[#7dede5]"
                : "border-white/10 bg-white/[0.03] text-[#8e9bb5] hover:border-white/25 hover:text-white"
            }`}
          >
            <MapPin className="h-3 w-3" />
            <span>Villes</span>
          </button>

          <button
            type="button"
            title={isFullscreen ? "Quitter le plein écran (Échap)" : "Afficher en plein écran"}
            onClick={() => setIsFullscreen((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold transition ${
              isFullscreen
                ? "border-[#7dede5]/50 bg-[#7dede5]/15 text-white hover:bg-[#7dede5]/25"
                : "border-[#40baff]/30 bg-[#40baff]/10 text-[#c5d9e8] hover:border-[#7dede5]/50 hover:text-white"
            }`}
          >
            {isFullscreen ? (
              <>
                <Minimize2 className="h-3 w-3" />
                <span>Réduire</span>
              </>
            ) : (
              <>
                <Maximize2 className="h-3 w-3" />
                <span>Plein écran</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Interactive SVG World Map with Zoom & Pan */}
      <div
        className={`relative z-10 w-full overflow-hidden rounded-2xl border border-white/[0.06] bg-[#040d1c]/70 ${
          isFullscreen ? "flex min-h-0 flex-1 items-center justify-center" : ""
        }`}
      >
        {/* Floating zoom & fullscreen controls */}
        <div className="absolute right-3 top-3 z-20 flex flex-col gap-1 rounded-xl border border-white/10 bg-[#051226]/85 p-1 backdrop-blur-md">
          <button
            type="button"
            title="Zoomer"
            onClick={() => zoomAt(1.4)}
            disabled={viewport.scale >= MAX_SCALE}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#c5d9e8] transition hover:bg-white/10 hover:text-white disabled:opacity-35"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            title="Dézoomer"
            onClick={() => zoomAt(1 / 1.4)}
            disabled={viewport.scale <= MIN_SCALE}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#c5d9e8] transition hover:bg-white/10 hover:text-white disabled:opacity-35"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          {viewport.scale > 1.01 && (
            <button
              type="button"
              title="Réinitialiser le zoom"
              onClick={() => setViewport({ scale: 1, tx: 0, ty: 0 })}
              className="flex h-7 w-7 items-center justify-center rounded-lg border-t border-white/10 text-[#7dede5] transition hover:bg-white/10"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          )}
          <button
            type="button"
            title={isFullscreen ? "Quitter le plein écran (Échap)" : "Plein écran"}
            onClick={() => setIsFullscreen((prev) => !prev)}
            className="flex h-7 w-7 items-center justify-center rounded-lg border-t border-white/10 text-[#c5d9e8] transition hover:bg-white/10 hover:text-white"
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        </div>

        {/* Floating arrival toast when a new installation lands on the map */}
        {recentArrivals.length > 0 && (
          <div className="absolute bottom-3 left-3 z-30 flex max-w-xs items-center gap-2.5 rounded-2xl border border-[#7dede5]/50 bg-[#051226]/95 px-3 py-2 text-xs shadow-2xl backdrop-blur-md">
            <LegendBirdIcon status="active" />
            <div className="min-w-0 flex-1">
              <div className="font-bold text-white">
                {recentArrivals.length === 1
                  ? "Nouvelle installation !"
                  : `${recentArrivals.length} nouvelles installations !`}
              </div>
              <div className="truncate text-[11px] text-[#7dede5]">
                {countryCodeToFlag(recentArrivals[0].country_code)}{" "}
                {[recentArrivals[0].city, recentArrivals[0].country_code].filter(Boolean).join(", ") ||
                  "Nouvel appareil"}{" "}
                · {formatPlatformShort(recentArrivals[0])}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setRecentArrivals([])}
              className="rounded-md p-0.5 text-[#8e9bb5] hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Zoom level badge */}
        {viewport.scale > 1.05 && (
          <div className="pointer-events-none absolute bottom-2.5 right-3 z-20 rounded-full border border-white/10 bg-[#051226]/80 px-2.5 py-0.5 text-[10px] font-semibold text-[#7dede5] backdrop-blur">
            {viewport.scale.toFixed(1)}× · Glisser pour déplacer
          </div>
        )}

        <div
          className={isFullscreen ? "relative max-h-full max-w-full w-full" : "relative w-full"}
          style={isFullscreen ? { aspectRatio: `${MAP_WIDTH} / ${MAP_HEIGHT}` } : undefined}
        >
        <svg
          ref={svgRef}
          viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
          className={`block w-full select-none touch-none ${
            isFullscreen ? "h-full" : "h-auto"
          } ${
            viewport.scale > 1 ? (isDragging ? "cursor-grabbing" : "cursor-grab") : ""
          }`}
          role="img"
          aria-label="Carte mondiale interactive des appareils ApazPlayer"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onClick={() => {
            if (!dragRef.current.moved) setPinnedClusterKey(null);
          }}
          onMouseLeave={() => setHoveredClusterKey(null)}
        >
          <defs>
            <filter id="apazPinGlow" x="-80%" y="-80%" width="260%" height="260%">
              <feGaussianBlur stdDeviation="2.2" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            {(Object.keys(PIN_PALETTES) as PinStatus[]).map((status) => {
              const p = PIN_PALETTES[status];
              return (
                <Fragment key={status}>
                  <linearGradient
                    id={`apazBirdWing-${status}`}
                    x1="5"
                    y1="7"
                    x2="39"
                    y2="40"
                    gradientUnits="userSpaceOnUse"
                  >
                    <stop stopColor={p.wingStart} />
                    <stop offset="1" stopColor={p.wingEnd} />
                  </linearGradient>
                  <linearGradient
                    id={`apazBirdBody-${status}`}
                    x1="62"
                    y1="22"
                    x2="17"
                    y2="55"
                    gradientUnits="userSpaceOnUse"
                  >
                    <stop stopColor={p.bodyStart} />
                    <stop offset="0.48" stopColor={p.bodyMid} />
                    <stop offset="1" stopColor={p.bodyEnd} />
                  </linearGradient>
                </Fragment>
              );
            })}
          </defs>

          <g
            transform={`translate(${viewport.tx}, ${viewport.ty}) scale(${viewport.scale})`}
            style={{
              transition: isDragging ? "none" : "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)",
            }}
          >
            {/* Subtle lat/lon radar grid */}
            <path
              d={graticulePath}
              fill="none"
              stroke="rgba(125, 237, 229, 0.045)"
              strokeWidth={0.6 / viewport.scale}
            />

            {/* Countries */}
            <g>
              {countries.map((c) => {
                const count = c.alpha2 ? countryCounts.get(c.alpha2) || 0 : 0;
                const isSelected = Boolean(c.alpha2 && selectedCountry === c.alpha2);
                const fill = isSelected
                  ? "rgba(125, 237, 229, 0.28)"
                  : count > 0
                    ? "rgba(64, 186, 255, 0.17)"
                    : "#0c1b33";
                const stroke = isSelected
                  ? "rgba(125, 237, 229, 0.85)"
                  : count > 0
                    ? "rgba(125, 237, 229, 0.4)"
                    : "rgba(64, 186, 255, 0.16)";

                return (
                  <path
                    key={c.id}
                    d={c.d}
                    fill={fill}
                    stroke={stroke}
                    strokeWidth={(isSelected ? 1.1 : count > 0 ? 0.8 : 0.5) / Math.sqrt(viewport.scale)}
                    className={
                      count > 0
                        ? "cursor-pointer transition-colors duration-200 hover:fill-[#40baff]/30"
                        : ""
                    }
                    onClick={() => {
                      if (count > 0 && c.alpha2) handleCountryClick(c.alpha2);
                    }}
                  />
                );
              })}
            </g>

            {/* Device city pins (Apaz bird markers) */}
            <g>
              {clusters.map((cluster) => {
                const count = cluster.devices.length;
                const isHovered = hoveredClusterKey === cluster.key;
                const isSelected = Boolean(
                  cluster.countryCode && selectedCountry === cluster.countryCode
                );
                const isNewArrival =
                  highlightedIds.size > 0 && cluster.devices.some((d) => highlightedIds.has(d.id));
                const status: PinStatus =
                  cluster.paidCount > 0
                    ? "paid"
                    : cluster.recent24h
                      ? "active"
                      : "trial";
                const palette = PIN_PALETTES[status];
                const color = palette.color;

                // Compact, crisp bird sizing: ~15.5px for single device, gently larger for clusters
                const baseWidth =
                  count === 1
                    ? 15.5
                    : Math.min(23.5, 16.5 + Math.sqrt(count - 1) * 2.7);
                const birdWidth = isHovered ? baseWidth * 1.18 : baseWidth;
                const birdScale = birdWidth / 72;
                const birdHeight = birdWidth * (64 / 72);
                const pulseStart = baseWidth * 0.34;
                const badgeX = birdWidth * 0.36;
                const badgeY = -birdHeight * 0.34;

                return (
                  <g
                    key={cluster.key}
                    transform={`translate(${cluster.x}, ${cluster.y}) scale(${invPinScale})`}
                    className="cursor-pointer"
                    onMouseEnter={() => {
                      if (!pinnedClusterKey) setHoveredClusterKey(cluster.key);
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      handlePinClick(cluster);
                    }}
                  >
                    {/* Special golden-cyan arrival burst when a brand-new installation lands */}
                    {isNewArrival && (
                      <>
                        <circle r={pulseStart} fill="none" stroke="#fde047" strokeWidth={2.1} opacity={0.95}>
                          <animate
                            attributeName="r"
                            from={String(pulseStart)}
                            to={String(pulseStart + 24)}
                            dur="1.4s"
                            repeatCount="indefinite"
                          />
                          <animate
                            attributeName="opacity"
                            from="0.95"
                            to="0"
                            dur="1.4s"
                            repeatCount="indefinite"
                          />
                        </circle>
                        <circle r={pulseStart * 0.8} fill="#fde047" opacity={0.22} />
                      </>
                    )}

                    {/* Lighter animated radar pulse reserved for Paid & Live (<1h) so dense regions stay crisp */}
                    {(cluster.recent1h || cluster.paidCount > 0) && (
                      <circle r={pulseStart} fill="none" stroke={color} strokeWidth={1.15} opacity={0.65}>
                        <animate
                          attributeName="r"
                          from={String(pulseStart)}
                          to={String(pulseStart + 11)}
                          dur={cluster.paidCount > 0 ? "2.1s" : "2.6s"}
                          repeatCount="indefinite"
                        />
                        <animate
                          attributeName="opacity"
                          from="0.6"
                          to="0"
                          dur={cluster.paidCount > 0 ? "2.1s" : "2.6s"}
                          repeatCount="indefinite"
                        />
                      </circle>
                    )}

                    {/* Soft ambient halo */}
                    <circle
                      r={birdWidth * (isHovered || isSelected ? 0.62 : 0.45)}
                      fill={color}
                      opacity={isHovered || isSelected ? 0.28 : 0.14}
                    />

                    {/* Apaz bird vector logo, centered on the pin coordinates */}
                    <g
                      transform={`scale(${birdScale}) translate(-36, -32)`}
                      filter={isHovered || status === "paid" ? "url(#apazPinGlow)" : undefined}
                    >
                      {/* Dark crisp silhouette outline so overlapping birds stay readable */}
                      <g
                        fill="none"
                        stroke="#041022"
                        strokeWidth={5.5}
                        strokeLinejoin="round"
                        strokeLinecap="round"
                      >
                        <path d="M5 7c15 2 29 10 37 22L28 38C25 24 13 18 5 7Z" />
                        <path d="m5 27 24 9-8 8C14 40 9 34 5 27Z" />
                        <path d="m12 57 14-21 10-6 5-7c4-6 12-6 16 1l10 5-12 3c-4 10-15 17-30 18L12 57Z" />
                      </g>

                      {/* Colored bird fills with status gradient */}
                      <path
                        d="M5 7c15 2 29 10 37 22L28 38C25 24 13 18 5 7Z"
                        fill={`url(#apazBirdWing-${status})`}
                      />
                      <path
                        d="m5 27 24 9-8 8C14 40 9 34 5 27Z"
                        fill={palette.accent}
                      />
                      <path
                        d="m12 57 14-21 10-6 5-7c4-6 12-6 16 1l10 5-12 3c-4 10-15 17-30 18L12 57Z"
                        fill={`url(#apazBirdBody-${status})`}
                      />
                      {/* Iconic play cutout */}
                      <path d="m35 32 10 5-10 5z" fill="#041022" opacity={0.82} />
                    </g>

                    {/* Cluster count pill badge in top-right corner */}
                    {count > 1 && (
                      <g transform={`translate(${badgeX}, ${badgeY})`} className="pointer-events-none">
                        <circle
                          r={count >= 10 ? 5.6 : 4.8}
                          fill="#041022"
                          stroke={color}
                          strokeWidth={1.15}
                        />
                        <text
                          y={0.4}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fill="#ffffff"
                          fontSize={count >= 10 ? 6.5 : 7.2}
                          fontWeight={800}
                        >
                          {count}
                        </text>
                      </g>
                    )}

                    {/* Crisp city label when zoomed, in fullscreen, toggled on, or hovered */}
                    {(showCityLabels || isHovered) && cluster.city && (
                      <text
                        y={birdHeight * 0.54 + 6.5}
                        textAnchor="middle"
                        fill={isHovered ? "#ffffff" : "#dbeafe"}
                        stroke="#041022"
                        strokeWidth={2.8}
                        paintOrder="stroke"
                        strokeLinejoin="round"
                        fontSize={isHovered ? 8.2 : 7.2}
                        fontWeight={isHovered ? 700 : 600}
                        className="pointer-events-none select-none"
                      >
                        {cluster.city.length > 15 ? `${cluster.city.slice(0, 14)}…` : cluster.city}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          </g>
        </svg>

        {/* Floating glassmorphic tooltip / interactive multi-device selector */}
        {activeCluster && tooltipPos && !isDragging && (
          <div
            className={`${
              isPinned ? "pointer-events-auto" : "pointer-events-none"
            } absolute z-30 w-72 rounded-2xl border border-[#7dede5]/40 bg-[#051226]/95 p-3 text-xs shadow-2xl backdrop-blur-md`}
            style={{
              left: tooltipPos.left,
              top: tooltipPos.top,
              transform: "translateX(-20%)",
            }}
          >
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-1.5">
              <div className="flex min-w-0 items-center gap-1.5 font-bold text-white">
                <span>{countryCodeToFlag(activeCluster.countryCode)}</span>
                <span className="truncate">
                  {[activeCluster.city, activeCluster.countryCode].filter(Boolean).join(", ") ||
                    "Localisation"}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="rounded-full bg-[#40baff]/20 px-2 py-0.5 text-[10px] font-bold text-[#7dede5]">
                  {activeCluster.devices.length} app.
                </span>
                {isPinned && (
                  <button
                    type="button"
                    onClick={() => setPinnedClusterKey(null)}
                    className="rounded-md p-0.5 text-[#8e9bb5] hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="mt-1.5 flex flex-wrap gap-1.5 text-[10px]">
              {activeCluster.paidCount > 0 && (
                <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-semibold text-emerald-300">
                  {activeCluster.paidCount} payant{activeCluster.paidCount > 1 ? "s" : ""}
                </span>
              )}
              {activeCluster.playlistCount > 0 && (
                <span className="rounded bg-[#7dede5]/15 px-1.5 py-0.5 font-semibold text-[#7dede5]">
                  {activeCluster.playlistCount} avec playlist
                </span>
              )}
            </div>

            <div className="mt-2 max-h-44 space-y-1 overflow-y-auto pr-0.5">
              {(isPinned ? activeCluster.devices : activeCluster.devices.slice(0, 4)).map((d) => {
                const hasSrc = Math.max(d.playlists_count || 0, d.local_sources_count || 0) > 0;
                return isPinned && onSelectDevice ? (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      setPinnedClusterKey(null);
                      setIsFullscreen(false);
                      onSelectDevice(d.id);
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-white/[0.03] px-2 py-1.5 text-left text-[11px] text-[#c5d9e8] transition hover:border-[#7dede5]/45 hover:bg-[#40baff]/15"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-white">
                        <span className="text-[#7dede5]">{formatPlatformShort(d)}</span>
                        {hasSrc ? " · Playlist" : ""}
                      </div>
                      <div className="mac-mono truncate text-[10px] text-[#8e9bb5]">
                        {d.mac_address}
                      </div>
                    </div>
                    <span className="shrink-0 text-[10px] text-[#7dede5]">Ouvrir →</span>
                  </button>
                ) : (
                  <div
                    key={d.id}
                    className="flex items-center justify-between gap-2 text-[11px] text-[#c5d9e8]"
                  >
                    <span className="truncate font-medium">
                      <span className="text-[#7dede5]">{formatPlatformShort(d)}</span>
                      {hasSrc ? " · Playlist" : ""}
                    </span>
                    <span className="shrink-0 text-[10px] text-[#8e9bb5]">
                      {formatRelativeShort(d.last_seen_at)}
                    </span>
                  </div>
                );
              })}
              {!isPinned && activeCluster.devices.length > 4 && (
                <div className="text-[10px] text-[#8e9bb5]">
                  +{activeCluster.devices.length - 4} autre(s) appareil(s)
                </div>
              )}
            </div>

            <div className="mt-2 flex items-center justify-between border-t border-white/5 pt-1.5 text-[10px] text-[#8e9bb5]">
              <span>
                {isPinned
                  ? "Choisis un appareil pour gérer ses playlists"
                  : activeCluster.devices.length === 1
                    ? "Cliquer pour ouvrir la fiche & playlists"
                    : "Cliquer pour choisir un appareil"}
              </span>
              {isPinned && activeCluster.countryCode && (
                <button
                  type="button"
                  onClick={() => handleCountryClick(activeCluster.countryCode)}
                  className="shrink-0 font-semibold text-[#7dede5] hover:underline"
                >
                  Filtrer {activeCluster.countryCode}
                </button>
              )}
            </div>
          </div>
        )}
        </div>
      </div>

      {/* Bottom country quick-jump strip */}
      {topCountries.length > 0 && (
        <div className="relative z-10 mt-3 flex shrink-0 flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {topCountries.map(([cc, count]) => {
              const isSelected = selectedCountry === cc;
              return (
                <button
                  key={cc}
                  type="button"
                  onClick={() => handleCountryClick(cc)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition ${
                    isSelected
                      ? "border-[#7dede5]/60 bg-[#7dede5]/15 text-white"
                      : "border-white/10 bg-white/[0.04] text-[#c5d9e8] hover:border-white/25 hover:bg-white/10"
                  }`}
                >
                  <span>{countryCodeToFlag(cc)}</span>
                  <span>{cc}</span>
                  <span className="text-[#8e9bb5]">{count}</span>
                </button>
              );
            })}
          </div>

          {selectedCountry !== "all" && selectedCountry !== "__none__" && (
            <button
              type="button"
              onClick={() => onSelectCountry("all")}
              className="inline-flex items-center gap-1 rounded-full bg-[#7dede5]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#7dede5] hover:bg-[#7dede5]/25"
            >
              Filtre pays : {countryCodeToFlag(selectedCountry)} {selectedCountry}
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

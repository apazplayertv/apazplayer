"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { geoGraticule10, geoNaturalEarth1, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import worldAtlas from "world-atlas/countries-110m.json";
import { Globe2, Maximize2, Minus, Plus, X } from "lucide-react";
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
  selectedCountry: string;
  onSelectCountry: (countryCode: string) => void;
  onSelectDevice?: (deviceId: string) => void;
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
  selectedCountry,
  onSelectCountry,
  onSelectDevice,
}: AdminWorldMapProps) {
  const [hoveredClusterKey, setHoveredClusterKey] = useState<string | null>(null);
  const [pinnedClusterKey, setPinnedClusterKey] = useState<string | null>(null);
  const [viewport, setViewport] = useState<Viewport>({ scale: 1, tx: 0, ty: 0 });
  const [isDragging, setIsDragging] = useState(false);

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

  const { clusters, countryCounts, locatedCount, unlocatedCount, active24hCount } = useMemo(() => {
    const nowMs = Date.now();
    const byKey = new Map<string, MapCluster>();
    const byCountry = new Map<string, number>();
    let located = 0;
    let unlocated = 0;
    let recent24 = 0;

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
      const hasSource = Math.max(d.playlists_count || 0, d.local_sources_count || 0) > 0;

      // Regrouper par position projetée proche pour éviter qu'un pin ne recouvre un autre au même endroit
      const clusterKey = `${Math.round(projected[0] / 5)}_${Math.round(projected[1] / 5)}_${cc || "xx"}`;

      const existing = byKey.get(clusterKey);
      if (existing) {
        existing.devices.push(d);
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
    };
  }, [devices, projection]);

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

  function handleWheel(e: React.WheelEvent<SVGSVGElement>) {
    e.preventDefault();
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const svgX = ((e.clientX - rect.left) / rect.width) * MAP_WIDTH;
    const svgY = ((e.clientY - rect.top) / rect.height) * MAP_HEIGHT;
    const factor = e.deltaY < 0 ? 1.28 : 1 / 1.28;
    zoomAt(factor, svgX, svgY);
  }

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
    <div className="glass-card relative overflow-hidden rounded-3xl border border-[#40baff]/20 p-4 sm:p-5">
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
      <div className="relative z-10 mb-3 flex flex-wrap items-center justify-between gap-3">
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

        {/* Region presets + Legend */}
        <div className="flex flex-wrap items-center gap-3">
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

          <div className="hidden flex-wrap items-center gap-3 text-[11px] text-[#8e9bb5] md:flex">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
              Payant
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#7dede5] shadow-[0_0_8px_#7dede5]" />
              Actif &lt; 24h
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#40baff]" />
              Essai
            </span>
          </div>
        </div>
      </div>

      {/* Interactive SVG World Map with Zoom & Pan */}
      <div className="relative z-10 w-full overflow-hidden rounded-2xl border border-white/[0.06] bg-[#040d1c]/70">
        {/* Floating zoom controls */}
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
              <Maximize2 className="h-3 w-3" />
            </button>
          )}
        </div>

        {/* Zoom level badge */}
        {viewport.scale > 1.05 && (
          <div className="pointer-events-none absolute bottom-2.5 right-3 z-20 rounded-full border border-white/10 bg-[#051226]/80 px-2.5 py-0.5 text-[10px] font-semibold text-[#7dede5] backdrop-blur">
            {viewport.scale.toFixed(1)}× · Glisser pour déplacer
          </div>
        )}

        <svg
          ref={svgRef}
          viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
          className={`block h-auto w-full select-none touch-none ${
            viewport.scale > 1 ? (isDragging ? "cursor-grabbing" : "cursor-grab") : ""
          }`}
          role="img"
          aria-label="Carte mondiale interactive des appareils ApazPlayer"
          onWheel={handleWheel}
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
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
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

            {/* Device city pins */}
            <g>
              {clusters.map((cluster) => {
                const count = cluster.devices.length;
                const isHovered = hoveredClusterKey === cluster.key;
                const isSelected = Boolean(
                  cluster.countryCode && selectedCountry === cluster.countryCode
                );
                const baseRadius = Math.min(9.5, 4.2 + Math.sqrt(count - 1) * 2.1);
                const color =
                  cluster.paidCount > 0
                    ? "#22c55e"
                    : cluster.recent24h
                      ? "#7dede5"
                      : "#40baff";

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
                    {/* Animated radar pulse for paid or recently active devices */}
                    {(cluster.recent24h || cluster.paidCount > 0) && (
                      <circle r={baseRadius} fill="none" stroke={color} strokeWidth={1.6} opacity={0.9}>
                        <animate
                          attributeName="r"
                          from={String(baseRadius)}
                          to={String(baseRadius + 16)}
                          dur={cluster.recent1h || cluster.paidCount > 0 ? "2s" : "3s"}
                          repeatCount="indefinite"
                        />
                        <animate
                          attributeName="opacity"
                          from="0.85"
                          to="0"
                          dur={cluster.recent1h || cluster.paidCount > 0 ? "2s" : "3s"}
                          repeatCount="indefinite"
                        />
                      </circle>
                    )}

                    {/* Soft halo */}
                    <circle
                      r={baseRadius + (isHovered || isSelected ? 6 : 3.5)}
                      fill={color}
                      opacity={isHovered || isSelected ? 0.32 : 0.16}
                    />

                    {/* Core dot */}
                    <circle
                      r={isHovered ? baseRadius + 1.2 : baseRadius}
                      fill={color}
                      stroke="#041022"
                      strokeWidth={1.3}
                      filter="url(#apazPinGlow)"
                    />

                    {/* Cluster count badge */}
                    {count > 1 && (
                      <text
                        y={0.5}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill="#02101f"
                        fontSize={count >= 10 ? 7.5 : 8.5}
                        fontWeight={800}
                        className="pointer-events-none"
                      >
                        {count}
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

      {/* Bottom country quick-jump strip */}
      {topCountries.length > 0 && (
        <div className="relative z-10 mt-3 flex flex-wrap items-center justify-between gap-2">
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

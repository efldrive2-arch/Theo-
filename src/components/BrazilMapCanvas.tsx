import React, { useMemo, useState } from 'react';
import { Flame, Maximize2, Minimize2, Shield } from 'lucide-react';
import { BrazilStateWorldInfo } from '../data/brazilStatesWorld';
import {
  STATE_TERRITORIES_LORE,
  StateRivalryLore,
  resolveClubGeoCoords,
} from '../data/stateTerritoriesLore';
import { BrazilianRegion, Club } from '../types/football';

interface BrazilMapCanvasProps {
  states: BrazilStateWorldInfo[];
  selectedStateCode: string;
  currentStateCode: string;
  regionFilter: BrazilianRegion | 'ALL';
  zoomToState?: boolean;
  showHeadquarters?: boolean;
  showRivalries?: boolean;
  selectedClubId?: string | null;
  selectedRivalryId?: string | null;
  onSelectState: (code: string) => void;
  onSelectClubHQ?: (club: Club) => void;
  onSelectRivalry?: (rivalry: StateRivalryLore) => void;
  onToggleZoom?: () => void;
  onToggleHeadquarters?: () => void;
  onToggleRivalries?: () => void;
}

// Project geographic [lat, lon] into SVG [x, y] on a 600x590 canvas
export function projectBrazilLatLon([lat, lon]: [number, number]): [number, number] {
  const x = Math.round((30 + (lon + 74) * 13.5) * 10) / 10;
  const y = Math.round((28 + (5.5 - lat) * 13.5) * 10) / 10;
  return [x, y];
}

// Geographic boundary approximations ([lat, lon]) + label centers for all 27 Brazilian UFs
export const STATE_GEO: Record<
  string,
  { coords: [number, number][]; center: [number, number]; labelOffset?: [number, number] }
> = {
  RR: {
    coords: [[5.2, -60.7], [4.4, -59.9], [1.5, -59.6], [-0.5, -60.4], [-1.2, -62.2], [1.2, -64.5], [3.6, -64.0], [4.5, -61.8]],
    center: [2.1, -61.3],
  },
  AP: {
    coords: [[4.4, -51.6], [2.2, -50.6], [0.0, -50.8], [-1.2, -52.2], [0.8, -53.8], [2.3, -54.5], [3.6, -52.8]],
    center: [1.5, -52.0],
  },
  AM: {
    coords: [[2.1, -66.8], [1.2, -64.5], [-1.2, -62.2], [-0.5, -60.4], [-1.8, -56.5], [-3.8, -56.2], [-6.8, -58.2], [-8.8, -60.5], [-9.4, -64.0], [-7.5, -67.2], [-7.3, -73.8], [-4.2, -70.0], [-1.2, -69.5]],
    center: [-3.8, -64.5],
  },
  PA: {
    coords: [[2.3, -54.5], [0.8, -53.8], [-1.2, -52.2], [0.0, -50.8], [-0.6, -47.2], [-2.5, -46.2], [-5.2, -48.5], [-9.2, -49.8], [-9.8, -53.0], [-8.8, -57.5], [-6.8, -58.2], [-3.8, -56.2], [-1.8, -56.5], [1.5, -58.5]],
    center: [-4.2, -52.8],
  },
  AC: {
    coords: [[-7.3, -73.8], [-7.5, -70.0], [-9.2, -67.2], [-11.0, -68.7], [-11.0, -70.6], [-9.4, -73.0]],
    center: [-9.1, -70.5],
  },
  RO: {
    coords: [[-8.8, -63.8], [-8.5, -61.5], [-11.5, -60.2], [-13.6, -60.6], [-13.4, -63.8], [-11.8, -65.4], [-9.6, -65.5]],
    center: [-11.0, -63.0],
  },
  TO: {
    coords: [[-5.2, -48.5], [-6.5, -47.4], [-9.8, -46.2], [-12.8, -46.4], [-13.2, -49.0], [-12.2, -50.4], [-9.2, -49.8]],
    center: [-9.8, -48.3],
  },
  MA: {
    coords: [[-1.1, -45.8], [-2.4, -43.5], [-2.8, -41.8], [-5.5, -42.9], [-7.8, -45.2], [-9.8, -46.2], [-6.5, -47.4], [-5.2, -48.5], [-2.5, -46.2]],
    center: [-5.1, -45.2],
  },
  PI: {
    coords: [[-2.8, -41.8], [-3.4, -41.2], [-6.2, -40.8], [-8.8, -41.6], [-10.8, -44.8], [-9.8, -46.2], [-7.8, -45.2], [-5.5, -42.9]],
    center: [-6.8, -42.9],
  },
  CE: {
    coords: [[-2.8, -40.8], [-3.8, -38.4], [-4.8, -37.2], [-7.5, -38.6], [-7.6, -40.5], [-6.2, -40.8], [-3.4, -41.2]],
    center: [-5.2, -39.3],
  },
  RN: {
    coords: [[-4.8, -37.2], [-5.1, -35.6], [-6.5, -35.0], [-6.6, -37.2], [-6.2, -38.4]],
    center: [-5.8, -36.5],
    labelOffset: [4, -2],
  },
  PB: {
    coords: [[-6.5, -35.0], [-7.5, -34.8], [-7.8, -37.0], [-7.3, -38.5], [-6.6, -37.2]],
    center: [-7.1, -36.6],
    labelOffset: [16, 0],
  },
  PE: {
    coords: [[-7.5, -34.8], [-8.9, -35.1], [-9.4, -38.2], [-9.1, -40.8], [-7.6, -40.5], [-7.3, -38.5], [-7.8, -37.0]],
    center: [-8.3, -37.6],
  },
  AL: {
    coords: [[-8.9, -35.1], [-10.5, -36.4], [-9.8, -37.8], [-9.2, -37.5]],
    center: [-9.6, -36.5],
    labelOffset: [18, 2],
  },
  SE: {
    coords: [[-10.5, -36.4], [-11.5, -37.4], [-11.2, -38.2], [-9.8, -37.8]],
    center: [-10.8, -37.4],
    labelOffset: [18, 4],
  },
  BA: {
    coords: [[-8.8, -41.6], [-9.1, -40.8], [-9.4, -38.2], [-11.5, -37.4], [-13.0, -38.5], [-16.2, -39.0], [-18.2, -39.8], [-17.8, -42.5], [-15.2, -44.2], [-14.8, -46.2], [-11.5, -46.4], [-10.8, -44.8]],
    center: [-12.6, -41.5],
  },
  MT: {
    coords: [[-8.8, -57.5], [-9.8, -53.0], [-9.2, -50.6], [-13.2, -50.6], [-16.0, -52.2], [-17.8, -53.5], [-17.5, -57.5], [-15.8, -60.2], [-13.6, -60.6], [-11.5, -60.2], [-8.8, -60.5]],
    center: [-12.8, -55.8],
  },
  GO: {
    coords: [[-12.8, -46.4], [-14.8, -46.2], [-17.6, -47.4], [-19.4, -50.8], [-17.8, -53.2], [-16.0, -52.2], [-13.2, -50.6], [-13.2, -49.0]],
    center: [-15.9, -49.6],
  },
  DF: {
    coords: [[-15.5, -48.2], [-15.5, -47.3], [-16.05, -47.3], [-16.05, -48.2]],
    center: [-15.8, -47.75],
    labelOffset: [16, -6],
  },
  MS: {
    coords: [[-17.5, -57.5], [-17.8, -53.5], [-19.4, -51.0], [-22.6, -53.2], [-24.0, -54.3], [-22.2, -57.8], [-19.6, -57.9]],
    center: [-20.3, -54.8],
  },
  MG: {
    coords: [[-14.8, -46.2], [-15.2, -44.2], [-17.8, -42.5], [-18.2, -40.8], [-20.8, -41.8], [-22.6, -44.5], [-22.8, -46.4], [-20.0, -48.5], [-19.4, -50.8], [-17.6, -47.4]],
    center: [-18.6, -44.8],
  },
  ES: {
    coords: [[-18.2, -39.8], [-21.3, -40.9], [-20.8, -41.8], [-18.2, -40.8]],
    center: [-19.7, -40.6],
    labelOffset: [18, 2],
  },
  RJ: {
    coords: [[-21.3, -40.9], [-22.9, -42.0], [-23.2, -44.6], [-22.4, -44.5], [-21.4, -42.2]],
    center: [-22.3, -42.7],
    labelOffset: [18, 6],
  },
  SP: {
    coords: [[-19.8, -50.8], [-20.0, -48.5], [-22.6, -44.5], [-23.4, -44.8], [-25.1, -47.9], [-24.5, -49.5], [-22.6, -53.0]],
    center: [-22.2, -48.7],
  },
  PR: {
    coords: [[-22.6, -53.0], [-24.5, -49.5], [-25.1, -48.1], [-26.1, -48.6], [-26.6, -52.2], [-25.6, -54.5], [-24.0, -54.3]],
    center: [-24.6, -51.4],
  },
  SC: {
    coords: [[-26.1, -48.6], [-28.5, -48.8], [-29.2, -49.8], [-27.2, -52.8], [-26.6, -53.6], [-26.4, -51.2]],
    center: [-27.4, -50.5],
    labelOffset: [14, 4],
  },
  RS: {
    coords: [[-27.2, -53.6], [-28.5, -49.7], [-30.0, -50.1], [-33.7, -53.4], [-31.8, -54.5], [-30.2, -57.5], [-28.2, -55.8]],
    center: [-30.1, -53.3],
  },
};

function regionFill(
  region: BrazilianRegion,
  isSelected: boolean,
  isCurrent: boolean,
  isMuted: boolean,
  zoomed: boolean
): string {
  if (isSelected) return zoomed ? '#0b3b2a' : '#10b981';
  if (isCurrent) return zoomed ? '#3b2c0d' : '#f59e0b';
  if (isMuted) return '#0f1714';
  switch (region) {
    case 'Norte':
      return '#133227';
    case 'Nordeste':
      return '#2c2516';
    case 'Centro-Oeste':
      return '#282414';
    case 'Sudeste':
      return '#152936';
    case 'Sul':
      return '#19293b';
  }
}

export const BrazilMapCanvas: React.FC<BrazilMapCanvasProps> = ({
  states,
  selectedStateCode,
  currentStateCode,
  regionFilter,
  zoomToState = false,
  showHeadquarters = true,
  showRivalries = true,
  selectedClubId,
  selectedRivalryId,
  onSelectState,
  onSelectClubHQ,
  onSelectRivalry,
  onToggleZoom,
  onToggleHeadquarters,
  onToggleRivalries,
}) => {
  const [hoveredCode, setHoveredCode] = useState<string | null>(null);
  const [hoveredClub, setHoveredClub] = useState<Club | null>(null);
  const [hoveredRivalry, setHoveredRivalry] = useState<StateRivalryLore | null>(null);

  const statesByCode = useMemo(
    () => Object.fromEntries(states.map((s) => [s.code, s])),
    [states]
  );

  const projectedStates = useMemo(() => {
    return states
      .map((st) => {
        const geo = STATE_GEO[st.code];
        if (!geo) return null;
        const pts = geo.coords.map(projectBrazilLatLon);
        const points = pts.map(([x, y]) => `${x},${y}`).join(' ');
        const [cx, cy] = projectBrazilLatLon(geo.center);
        const lx = cx + (geo.labelOffset?.[0] ?? 0);
        const ly = cy + (geo.labelOffset?.[1] ?? 0);
        return { state: st, geo, pts, points, cx, cy, lx, ly };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [states]);

  const selectedState = statesByCode[selectedStateCode] ?? states[0];
  const selectedTerritoryLore = STATE_TERRITORIES_LORE[selectedStateCode];

  // Compute Club HQ geographic positions for the selected state (avoiding overlaps in same city)
  const selectedStateHQMarkers = useMemo(() => {
    if (!selectedState) return [];
    const fallbackCenter = STATE_GEO[selectedState.code]?.center ?? [-15.8, -47.9];
    const cityGroups = new Map<string, Club[]>();
    for (const c of selectedState.clubs) {
      const arr = cityGroups.get(c.city) ?? [];
      arr.push(c);
      cityGroups.set(c.city, arr);
    }

    return selectedState.clubs.map((club) => {
      const siblings = cityGroups.get(club.city) ?? [club];
      const idx = siblings.findIndex((s) => s.id === club.id);
      const latLon = resolveClubGeoCoords(club, fallbackCenter, idx, siblings.length);
      const [x, y] = projectBrazilLatLon(latLon);
      return { club, x, y, latLon };
    });
  }, [selectedState]);

  const hqCoordsByClubId = useMemo(
    () => Object.fromEntries(selectedStateHQMarkers.map((m) => [m.club.id, m])),
    [selectedStateHQMarkers]
  );

  // Rivalry markers & connecting arcs for the selected state
  const selectedStateRivalries = useMemo(() => {
    if (!selectedTerritoryLore) return [];
    return selectedTerritoryLore.rivalries.map((riv) => {
      const [rx, ry] = projectBrazilLatLon(riv.coords);
      const hqA = hqCoordsByClubId[riv.clubAId];
      const hqB = hqCoordsByClubId[riv.clubBId];
      return { riv, rx, ry, hqA, hqB };
    });
  }, [selectedTerritoryLore, hqCoordsByClubId]);

  // Corridor path connecting football cities inside the selected territory
  const territoryCorridorPath = useMemo(() => {
    if (!selectedTerritoryLore || selectedTerritoryLore.corridorCoords.length < 2) return null;
    const projected = selectedTerritoryLore.corridorCoords.map(projectBrazilLatLon);
    return projected.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x} ${y}`).join(' ');
  }, [selectedTerritoryLore]);

  // Dynamic viewBox when Zoom-to-State territory mode is active
  const svgViewBox = useMemo(() => {
    if (!zoomToState) return '0 0 600 590';
    const geo = STATE_GEO[selectedStateCode];
    if (!geo) return '0 0 600 590';
    const pts = [
      ...geo.coords.map(projectBrazilLatLon),
      ...selectedStateHQMarkers.map((m) => [m.x, m.y] as [number, number]),
      ...selectedStateRivalries.map((r) => [r.rx, r.ry] as [number, number]),
    ];
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const [x, y] of pts) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    const rawW = Math.max(40, maxX - minX);
    const rawH = Math.max(40, maxY - minY);
    const targetSpan = Math.max(105, Math.max(rawW, rawH) * 1.48);
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const vx = Math.max(-10, Math.min(600 - targetSpan, cx - targetSpan / 2));
    const vy = Math.max(-10, Math.min(590 - targetSpan, cy - targetSpan / 2));
    return `${vx.toFixed(1)} ${vy.toFixed(1)} ${targetSpan.toFixed(1)} ${(targetSpan * 0.96).toFixed(1)}`;
  }, [zoomToState, selectedStateCode, selectedStateHQMarkers, selectedStateRivalries]);

  // Scale factor so markers & labels stay crisp in both national and zoomed state modes
  const markerScale = useMemo(() => {
    if (!zoomToState) return 1;
    const parts = svgViewBox.split(' ').map(Number);
    const w = parts[2] || 600;
    return Math.max(0.24, Math.min(0.85, w / 600));
  }, [zoomToState, svgViewBox]);

  const currentGeo = STATE_GEO[currentStateCode];
  const selectedGeo = STATE_GEO[selectedStateCode];
  const routePath = useMemo(() => {
    if (!currentGeo || !selectedGeo || currentStateCode === selectedStateCode || zoomToState) {
      return null;
    }
    const [x1, y1] = projectBrazilLatLon(currentGeo.center);
    const [x2, y2] = projectBrazilLatLon(selectedGeo.center);
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2 - Math.min(70, Math.hypot(x2 - x1, y2 - y1) * 0.25);
    return { d: `M ${x1} ${y1} Q ${mx} ${my} ${x2} ${y2}`, x1, y1, x2, y2 };
  }, [currentGeo, selectedGeo, currentStateCode, selectedStateCode, zoomToState]);

  const hoveredProjectedState = useMemo(
    () => (hoveredCode ? projectedStates.find((item) => item.state.code === hoveredCode) ?? null : null),
    [hoveredCode, projectedStates]
  );

  const hoveredState = hoveredProjectedState?.state ?? null;

  return (
    <div className="relative w-full h-full flex items-center justify-center bg-[#070d0b] rounded-xl border border-white/10 overflow-hidden select-none">
      {/* Top Map Controls Overlay */}
      <div className="absolute top-3 left-3 right-3 z-10 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        <div className="flex flex-wrap items-center gap-1.5 pointer-events-auto">
          {onToggleZoom && (
            <button
              type="button"
              onClick={onToggleZoom}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                zoomToState
                  ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                  : 'bg-[#08120e]/90 hover:bg-[#10241c] text-slate-100 border-white/15'
              }`}
            >
              {zoomToState ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5 text-emerald-400" />
              )}
              {zoomToState ? 'Ver Brasil (27 UFs)' : `Focar Território (${selectedStateCode})`}
            </button>
          )}

          {onToggleHeadquarters && (
            <button
              type="button"
              onClick={onToggleHeadquarters}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                showHeadquarters
                  ? 'bg-sky-400/20 text-sky-200 border-sky-400/45'
                  : 'bg-[#08120e]/90 text-slate-400 border-white/10 hover:text-white'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              Sedes ({selectedState?.clubs.length ?? 0})
            </button>
          )}

          {onToggleRivalries && (
            <button
              type="button"
              onClick={onToggleRivalries}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                showRivalries
                  ? 'bg-amber-400/20 text-amber-200 border-amber-400/45'
                  : 'bg-[#08120e]/90 text-slate-400 border-white/10 hover:text-white'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              Rivalidades ({selectedStateRivalries.length})
            </button>
          )}
        </div>

        {zoomToState && selectedTerritoryLore && (
          <div className="hidden sm:block text-[11px] font-semibold text-emerald-200 bg-[#08120e]/90 border border-white/10 rounded-lg px-2.5 py-1 pointer-events-none">
            {selectedTerritoryLore.corridorLabel}
          </div>
        )}
      </div>

      {/* Interactive Cartographic SVG Map */}
      <svg
        viewBox={svgViewBox}
        className="w-full h-full max-h-[640px] transition-[viewBox] duration-300"
        role="img"
        aria-label="Mapa interativo territorial dos 27 estados brasileiros com sedes regionais e marcadores de rivalidade"
      >
        <defs>
          <pattern id="brMapGrid" width={40 * markerScale} height={40 * markerScale} patternUnits="userSpaceOnUse">
            <path
              d={`M ${40 * markerScale} 0 L 0 0 0 ${40 * markerScale}`}
              fill="none"
              stroke="rgba(255,255,255,0.035)"
              strokeWidth={1 * markerScale}
            />
          </pattern>
          <radialGradient id="oceanGlow" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor="rgba(16, 185, 129, 0.1)" />
            <stop offset="100%" stopColor="rgba(5, 9, 7, 0)" />
          </radialGradient>
        </defs>

        <rect x="-100" y="-100" width="800" height="800" fill="url(#oceanGlow)" />
        <rect x="-100" y="-100" width="800" height="800" fill="url(#brMapGrid)" />

        {/* State Territory Polygons */}
        {projectedStates.map(({ state, points, cx, cy, lx, ly }) => {
          const isSelected = state.code === selectedStateCode;
          const isCurrent = state.code === currentStateCode;
          const isHovered = state.code === hoveredCode;
          const isMuted =
            (regionFilter !== 'ALL' && state.region !== regionFilter) ||
            (zoomToState && !isSelected);

          const hoverScaleClass = isHovered
            ? zoomToState
              ? isSelected
                ? 'scale-[1.012] motion-reduce:scale-100'
                : 'scale-[1.035] motion-reduce:scale-100'
              : 'scale-[1.045] motion-reduce:scale-100'
            : 'scale-100';

          const glowClass = isHovered
            ? isCurrent && !isSelected
              ? 'drop-shadow-[0_0_10px_rgba(251,191,36,0.75)] brightness-115'
              : 'drop-shadow-[0_0_10px_rgba(52,211,153,0.78)] brightness-115'
            : isSelected
            ? 'drop-shadow-[0_0_6px_rgba(16,185,129,0.48)]'
            : isCurrent
            ? 'drop-shadow-[0_0_5px_rgba(245,158,11,0.42)]'
            : '';

          const opacityClass = isMuted
            ? zoomToState
              ? 'opacity-[0.22]'
              : 'opacity-35'
            : 'opacity-100';

          return (
            <g
              key={state.code}
              role="button"
              tabIndex={0}
              aria-label={`${state.name} (${state.code}) — ${state.clubs.length} sede(s)`}
              className={`cursor-pointer focus:outline-none transition-[transform,filter,opacity] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none [transform-box:fill-box] origin-center ${hoverScaleClass} ${glowClass} ${opacityClass}`}
              onMouseEnter={() => setHoveredCode(state.code)}
              onMouseLeave={() => setHoveredCode(null)}
              onFocus={() => setHoveredCode(state.code)}
              onBlur={() => setHoveredCode((prev) => (prev === state.code ? null : prev))}
              onClick={() => onSelectState(state.code)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectState(state.code);
                }
              }}
            >
              <polygon
                points={points}
                fill={regionFill(state.region, isSelected, isCurrent, isMuted, zoomToState)}
                stroke={
                  isSelected
                    ? '#34d399'
                    : isHovered
                    ? '#a7f3d0'
                    : isCurrent
                    ? '#fde047'
                    : 'rgba(255,255,255,0.26)'
                }
                strokeWidth={(isSelected ? 2.4 : isHovered ? 2.2 : 1.1) * markerScale}
                strokeLinejoin="round"
                className="transition-[fill,stroke,stroke-width] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
              />

              {/* Subtle inner territory boundary ring when zoomed into state */}
              {zoomToState && isSelected && (
                <polygon
                  points={points}
                  fill="none"
                  stroke="rgba(52, 211, 153, 0.28)"
                  strokeDasharray={`${5 * markerScale} ${3 * markerScale}`}
                  strokeWidth={1.4 * markerScale}
                  className="pointer-events-none"
                />
              )}

              {/* Leader line for small coastal / DF states when zoomed out */}
              {!zoomToState && (lx !== cx || ly !== cy) && (
                <line
                  x1={cx}
                  y1={cy}
                  x2={lx}
                  y2={ly}
                  stroke={isHovered ? 'rgba(167,243,208,0.85)' : 'rgba(255,255,255,0.35)'}
                  strokeWidth={isHovered ? '1.3' : '0.9'}
                  className="transition-colors duration-150"
                />
              )}

              {/* Capital dot when zoomed out or when HQ layer is hidden */}
              {(!zoomToState || !showHeadquarters) && (
                <circle
                  cx={cx}
                  cy={cy}
                  r={(isSelected ? 4.2 : isHovered ? 3.6 : isCurrent ? 3.8 : 2.3) * markerScale}
                  fill={isSelected ? '#ffffff' : isCurrent ? '#fde047' : state.biome.accentHex}
                  stroke="#050907"
                  strokeWidth={1 * markerScale}
                />
              )}

              {/* UF Label */}
              {(!zoomToState || !isSelected) && (
                <text
                  x={lx}
                  y={ly + (lx === cx && ly === cy ? -6 * markerScale : 3 * markerScale)}
                  textAnchor="middle"
                  fill={
                    isSelected && !zoomToState
                      ? '#04120c'
                      : isHovered
                      ? '#ffffff'
                      : '#e2e8f0'
                  }
                  fontSize={(isSelected || isHovered ? 11 : 9.5) * markerScale}
                  fontWeight="800"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                  className="pointer-events-none"
                >
                  {state.code}
                </text>
              )}
            </g>
          );
        })}

        {/* Top Perimeter Glow Halo on Hovered Territory (prevents clipping by neighbor borders) */}
        {hoveredProjectedState && (
          <g
            className={`pointer-events-none transition-[transform,opacity] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none [transform-box:fill-box] origin-center ${
              zoomToState
                ? hoveredProjectedState.state.code === selectedStateCode
                  ? 'scale-[1.012] motion-reduce:scale-100'
                  : 'scale-[1.035] motion-reduce:scale-100'
                : 'scale-[1.045] motion-reduce:scale-100'
            }`}
          >
            <polygon
              points={hoveredProjectedState.points}
              fill="none"
              stroke={
                hoveredProjectedState.state.code === currentStateCode &&
                hoveredProjectedState.state.code !== selectedStateCode
                  ? '#fde047'
                  : '#6ee7b7'
              }
              strokeWidth={(zoomToState ? 2.1 : 2.5) * markerScale}
              strokeLinejoin="round"
              className={
                hoveredProjectedState.state.code === currentStateCode &&
                hoveredProjectedState.state.code !== selectedStateCode
                  ? 'drop-shadow-[0_0_10px_rgba(251,191,36,0.85)]'
                  : 'drop-shadow-[0_0_10px_rgba(52,211,153,0.88)]'
              }
            />
          </g>
        )}

        {/* Interstate Travel Flight Arc (National View) */}
        {routePath && (
          <g style={{ pointerEvents: 'none' }}>
            <path
              d={routePath.d}
              fill="none"
              stroke="#fbbf24"
              strokeWidth="2.1"
              strokeDasharray="6 4"
              strokeLinecap="round"
            />
            <circle cx={routePath.x1} cy={routePath.y1} r="5.5" fill="none" stroke="#fbbf24" strokeWidth="1.5" />
            <circle cx={routePath.x2} cy={routePath.y2} r="6.5" fill="none" stroke="#34d399" strokeWidth="1.8" />
          </g>
        )}

        {/* Selected State Territory Football Corridor Route */}
        {territoryCorridorPath && (
          <path
            d={territoryCorridorPath}
            fill="none"
            stroke="rgba(56, 189, 248, 0.45)"
            strokeWidth={(zoomToState ? 2.1 : 1.4) * markerScale}
            strokeDasharray={`${4 * markerScale} ${3 * markerScale}`}
            strokeLinecap="round"
            style={{ pointerEvents: 'none' }}
          />
        )}

        {/* Local Rivalry Connecting Arcs (behind markers) */}
        {showRivalries &&
          selectedStateRivalries.map(({ riv, hqA, hqB }) => {
            if (!hqA || !hqB) return null;
            const isActiveRiv = selectedRivalryId === riv.id || hoveredRivalry?.id === riv.id;
            const mx = (hqA.x + hqB.x) / 2;
            const my = (hqA.y + hqB.y) / 2 - 8 * markerScale;
            return (
              <path
                key={`arc-${riv.id}`}
                d={`M ${hqA.x} ${hqA.y} Q ${mx} ${my} ${hqB.x} ${hqB.y}`}
                fill="none"
                stroke={isActiveRiv ? '#fbbf24' : 'rgba(245, 158, 11, 0.55)'}
                strokeWidth={(isActiveRiv ? 2.4 : 1.4) * markerScale}
                strokeDasharray={`${3 * markerScale} ${2.5 * markerScale}`}
                style={{ pointerEvents: 'none' }}
              />
            );
          })}

        {/* Regional Club Headquarters Markers inside Selected State */}
        {showHeadquarters &&
          selectedStateHQMarkers.map(({ club, x, y }) => {
            const isClubSel = selectedClubId === club.id;
            const isClubHov = hoveredClub?.id === club.id;
            const radius = (isClubSel ? 5.6 : isClubHov ? 5.2 : zoomToState ? 4.3 : 3.4) * markerScale;
            return (
              <g
                key={`hq-${club.id}`}
                className={`cursor-pointer transition-[transform,filter] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none [transform-box:fill-box] origin-center ${
                  isClubHov
                    ? 'scale-[1.18] motion-reduce:scale-100 drop-shadow-[0_0_6px_rgba(56,189,248,0.85)]'
                    : isClubSel
                    ? 'drop-shadow-[0_0_5px_rgba(52,211,153,0.75)]'
                    : 'scale-100'
                }`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectClubHQ?.(club);
                }}
                onMouseEnter={() => setHoveredClub(club)}
                onMouseLeave={() => setHoveredClub(null)}
              >
                {isClubSel && (
                  <circle
                    cx={x}
                    cy={y}
                    r={radius * 1.7}
                    fill="none"
                    stroke="#34d399"
                    strokeWidth={1.6 * markerScale}
                  />
                )}
                <circle
                  cx={x}
                  cy={y}
                  r={radius}
                  fill={club.colors.primary}
                  stroke={isClubSel || isClubHov ? '#ffffff' : club.colors.secondary}
                  strokeWidth={(isClubSel ? 2 : 1.3) * markerScale}
                />
                {(zoomToState || isClubSel || isClubHov) && (
                  <g style={{ pointerEvents: 'none' }}>
                    <rect
                      x={x - 14 * markerScale}
                      y={y + radius + 2 * markerScale}
                      width={28 * markerScale}
                      height={10.5 * markerScale}
                      rx={2.5 * markerScale}
                      fill="rgba(4, 10, 8, 0.88)"
                      stroke={isClubSel ? '#34d399' : 'rgba(255,255,255,0.22)'}
                      strokeWidth={0.7 * markerScale}
                    />
                    <text
                      x={x}
                      y={y + radius + 9.6 * markerScale}
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize={7.2 * markerScale}
                      fontWeight="800"
                      fontFamily="Plus Jakarta Sans, sans-serif"
                    >
                      {club.shortName}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

        {/* Local Rivalry Lore Markers */}
        {showRivalries &&
          selectedStateRivalries.map(({ riv, rx, ry }) => {
            const isRivSel = selectedRivalryId === riv.id;
            const isRivHov = hoveredRivalry?.id === riv.id;
            const s = (isRivSel || isRivHov ? 6.4 : zoomToState ? 5.3 : 4.6) * markerScale;
            return (
              <g
                key={`riv-${riv.id}`}
                className={`cursor-pointer transition-[transform,filter] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none [transform-box:fill-box] origin-center ${
                  isRivHov
                    ? 'scale-[1.18] motion-reduce:scale-100 drop-shadow-[0_0_8px_rgba(251,191,36,0.9)]'
                    : isRivSel
                    ? 'drop-shadow-[0_0_6px_rgba(245,158,11,0.7)]'
                    : 'scale-100'
                }`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectRivalry?.(riv);
                }}
                onMouseEnter={() => setHoveredRivalry(riv)}
                onMouseLeave={() => setHoveredRivalry(null)}
              >
                {isRivSel && (
                  <circle
                    cx={rx}
                    cy={ry}
                    r={s * 1.65}
                    fill="rgba(245, 158, 11, 0.16)"
                    stroke="#fbbf24"
                    strokeWidth={1.3 * markerScale}
                  />
                )}
                {/* Diamond Lore Marker */}
                <polygon
                  points={`${rx},${ry - s} ${rx + s},${ry} ${rx},${ry + s} ${rx - s},${ry}`}
                  fill={isRivSel ? '#f59e0b' : '#dc2626'}
                  stroke="#fef3c7"
                  strokeWidth={1.2 * markerScale}
                />
                {/* Crossed derby spark inside diamond */}
                <path
                  d={`M ${rx - s * 0.36} ${ry - s * 0.36} L ${rx + s * 0.36} ${ry + s * 0.36} M ${rx + s * 0.36} ${ry - s * 0.36} L ${rx - s * 0.36} ${ry + s * 0.36}`}
                  stroke="#ffffff"
                  strokeWidth={1.2 * markerScale}
                  strokeLinecap="round"
                />
                {(zoomToState || isRivSel || isRivHov) && (
                  <g style={{ pointerEvents: 'none' }}>
                    <rect
                      x={rx - 34 * markerScale}
                      y={ry - s - 13 * markerScale}
                      width={68 * markerScale}
                      height={11 * markerScale}
                      rx={2.5 * markerScale}
                      fill="rgba(18, 11, 4, 0.92)"
                      stroke="#f59e0b"
                      strokeWidth={0.7 * markerScale}
                    />
                    <text
                      x={rx}
                      y={ry - s - 5 * markerScale}
                      textAnchor="middle"
                      fill="#fde68a"
                      fontSize={6.8 * markerScale}
                      fontWeight="800"
                      fontFamily="Plus Jakarta Sans, sans-serif"
                    >
                      {riv.name.length > 18 ? `${riv.name.slice(0, 16)}…` : riv.name}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
      </svg>

      {/* Bottom Legend (Clean unboxed typography) */}
      <div className="absolute bottom-3 left-4 right-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300 pointer-events-none bg-[#070d0b]/80 px-2.5 py-1 rounded-md">
        <div className="flex items-center gap-3">
          <span>
            Atual: <strong className="text-amber-300">{currentStateCode}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Território: <strong className="text-emerald-300">{selectedStateCode}</strong>
          </span>
        </div>
        {hoveredRivalry ? (
          <span className="text-amber-300 font-semibold truncate">
            Clássico: {hoveredRivalry.name} ({hoveredRivalry.city} · desde {hoveredRivalry.establishedYear})
          </span>
        ) : hoveredClub ? (
          <span className="text-sky-200 font-semibold truncate">
            Sede: {hoveredClub.name} · {hoveredClub.city} ({hoveredClub.stadium})
          </span>
        ) : hoveredState ? (
          <span className="text-white font-semibold">
            {hoveredState.name} ({hoveredState.code}) · {hoveredState.clubs.length} sede(s)
          </span>
        ) : (
          <span className="text-slate-400">
            Clique nos estados, sedes de clubes ou losangos de rivalidade
          </span>
        )}
      </div>
    </div>
  );
};

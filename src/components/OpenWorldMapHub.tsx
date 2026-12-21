import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Dumbbell,
  Filter,
  Flame,
  Footprints,
  Gamepad2,
  Globe,
  Landmark,
  Map as MapIcon,
  MapPin,
  MessageSquare,
  Moon,
  Music,
  Navigation,
  Play,
  RotateCcw,
  RotateCw,
  Search,
  Send,
  Shield,
  Sparkles,
  Sun,
  Sunset,
  Trophy,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import { CLUBS, CLUBS_BY_ID } from '../data/brazilianFootball';
import { BRAZIL_STATES_BY_CODE, BRAZIL_STATES_WORLD, BrazilStateWorldInfo } from '../data/brazilStatesWorld';
import { getClubAnthem, getStateAnthem } from '../data/clubCulture';
import {
  STATE_TERRITORIES_LORE,
  StateRivalryLore,
} from '../data/stateTerritoriesLore';
import {
  OPEN_WORLD_PLACES,
  OpenWorldPlace,
  OpenWorldPlaceCategory,
} from '../data/openWorldPlaces';
import { audioSynth } from '../engine/audioSynth';
import {
  OpenWorldEngine3D,
  OpenWorldNearbyTarget,
  OpenWorldSnapshot,
  OpenWorldZoneId,
} from '../engine/OpenWorldEngine3D';
import { BrazilianRegion, CareerState, Club, CustomPlayerProfile, LightingPreset } from '../types/football';
import { BrazilMapCanvas } from './BrazilMapCanvas';
import { ClubCrest } from './ClubCrest';
import { FootballArcadePanel } from './FootballArcadePanel';
import { ImmersiveAnthemPanel } from './ImmersiveAnthemPanel';

interface OpenWorldMapHubProps {
  customPlayer: CustomPlayerProfile | null;
  career: CareerState | null;
  activeSeasonYear?: number;
  initialViewMode?: 'map' | '3d' | 'places' | 'arcade';
  onBack: () => void;
  onPlayAtClubStadium: (club: Club, rivalClub?: Club) => void;
  onOpenStateCompetition?: (competitionId: string) => void;
}

const REGIONS: { id: BrazilianRegion | 'ALL'; label: string }[] = [
  { id: 'ALL', label: 'Todo o Brasil' },
  { id: 'Sudeste', label: 'Sudeste' },
  { id: 'Sul', label: 'Sul' },
  { id: 'Nordeste', label: 'Nordeste' },
  { id: 'Centro-Oeste', label: 'Centro-Oeste' },
  { id: 'Norte', label: 'Norte' },
];

export const OpenWorldMapHub: React.FC<OpenWorldMapHubProps> = ({
  customPlayer,
  career,
  initialViewMode = 'map',
  onBack,
  onPlayAtClubStadium,
  onOpenStateCompetition,
}) => {
  const initialClub = useMemo(() => {
    if (career && CLUBS_BY_ID[career.clubId]) return CLUBS_BY_ID[career.clubId];
    if (customPlayer && CLUBS_BY_ID[customPlayer.assignedClubId]) {
      return CLUBS_BY_ID[customPlayer.assignedClubId];
    }
    return CLUBS_BY_ID['flamengo'] ?? BRAZIL_STATES_WORLD[0].featuredClub;
  }, [career, customPlayer]);

  const [viewMode, setViewMode] = useState<'map' | '3d' | 'places' | 'arcade'>(initialViewMode);

  useEffect(() => {
    setViewMode(initialViewMode);
  }, [initialViewMode]);
  const [regionFilter, setRegionFilter] = useState<BrazilianRegion | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Visitable Favelas & Unforgettable Places state
  const [placeCat, setPlaceCat] = useState<'ALL' | OpenWorldPlaceCategory>('ALL');
  const [visitedPlaceIds, setVisitedPlaceIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('fsm_br_visited_places_v1');
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [activePlaceModal, setActivePlaceModal] = useState<OpenWorldPlace | null>(null);

  // Currently visited state/club in the 3D world vs selected state on the map
  const [currentStateCode, setCurrentStateCode] = useState<string>(initialClub.state);
  const [selectedStateCode, setSelectedStateCode] = useState<string>(initialClub.state);
  const [activeClub, setActiveClub] = useState<Club>(initialClub);
  const [lighting, setLighting] = useState<LightingPreset>('day');
  const [playingAnthemKey, setPlayingAnthemKey] = useState<string | null>(null);
  const [anthemPanelOpen, setAnthemPanelOpen] = useState(false);
  const [pendingZone, setPendingZone] = useState<OpenWorldZoneId | null>(null);

  // Interactive Map Territory, Headquarters & Rivalry Lore state
  const [zoomToState, setZoomToState] = useState(false);
  const [showHeadquarters, setShowHeadquarters] = useState(true);
  const [showRivalries, setShowRivalries] = useState(true);
  const [mapInspectorTab, setMapInspectorTab] = useState<'sedes' | 'territorio' | 'rivalidades'>('sedes');
  const [selectedMapClubId, setSelectedMapClubId] = useState<string | null>(initialClub.id);
  const [selectedRivalryId, setSelectedRivalryId] = useState<string | null>(
    () => STATE_TERRITORIES_LORE[initialClub.state]?.rivalries[0]?.id ?? null
  );
  const [stateDetailModal, setStateDetailModal] = useState<BrazilStateWorldInfo | null>(null);
  const synthTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 3D World Engine & HUD State
  const canvasHostRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<OpenWorldEngine3D | null>(null);
  const [webglLost, setWebglLost] = useState(false);
  const [snap, setSnap] = useState<OpenWorldSnapshot>({
    playerX: 0,
    playerZ: 12,
    trainingGoals: 0,
    shotsTaken: 0,
    nearbyTarget: null,
    currentZoneLabel: '',
  });

  // Active interaction modal inside 3D campus
  const [activeDialog, setActiveDialog] = useState<OpenWorldNearbyTarget | null>(null);
  const [npcQuestion, setNpcQuestion] = useState('');
  const [npcHistory, setNpcHistory] = useState<{ sender: 'player' | 'npc'; text: string }[]>([]);
  const [npcLoading, setNpcLoading] = useState(false);
  const [npcError, setNpcError] = useState<string | null>(null);

  // On-screen Open World movement controls (Virtual Analog Stick + D-pad + Sprint)
  const owStickRef = useRef<HTMLDivElement | null>(null);
  const owPointerIdRef = useRef<number | null>(null);
  const owVecRef = useRef<{ x: number; z: number }>({ x: 0, z: 0 });
  const [owStickOffset, setOwStickOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [owSprint, setOwSprint] = useState(false);

  // Merge any dynamically created Brazilian custom clubs into state HQ lists
  const statesWorld = useMemo<BrazilStateWorldInfo[]>(() => {
    const customBrClubs = CLUBS.filter((c) => !c.isWorldClub && c.isCustomClub);
    if (customBrClubs.length === 0) return BRAZIL_STATES_WORLD;
    return BRAZIL_STATES_WORLD.map((st) => {
      const extras = customBrClubs.filter(
        (c) => c.state === st.code && !st.clubs.some((existing) => existing.id === c.id)
      );
      if (extras.length === 0) return st;
      const merged = [...extras, ...st.clubs].sort((a, b) => b.rating.ovr - a.rating.ovr);
      return { ...st, clubs: merged, featuredClub: merged[0] ?? st.featuredClub };
    });
  }, []);

  const statesByCode = useMemo(
    () => Object.fromEntries(statesWorld.map((s) => [s.code, s])),
    [statesWorld]
  );

  const currentState: BrazilStateWorldInfo =
    statesByCode[currentStateCode] ?? statesWorld[0];
  const selectedState: BrazilStateWorldInfo =
    statesByCode[selectedStateCode] ?? statesWorld[0];
  const selectedTerritoryLore = STATE_TERRITORIES_LORE[selectedState.code];

  const filteredPlaces = useMemo(() => {
    if (placeCat === 'ALL') return OPEN_WORLD_PLACES;
    return OPEN_WORLD_PLACES.filter((p) => p.category === placeCat);
  }, [placeCat]);

  const handleVisitPlace = (place: OpenWorldPlace) => {
    setActivePlaceModal(place);
    if (!visitedPlaceIds.includes(place.id)) {
      const next = [...visitedPlaceIds, place.id];
      setVisitedPlaceIds(next);
      try {
        localStorage.setItem('fsm_br_visited_places_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
    }
  };

  const filteredStates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return statesWorld.filter((st) => {
      if (regionFilter !== 'ALL' && st.region !== regionFilter) return false;
      if (!q) return true;
      const inState =
        st.name.toLowerCase().includes(q) ||
        st.code.toLowerCase().includes(q) ||
        st.capital.toLowerCase().includes(q) ||
        st.federation.toLowerCase().includes(q);
      const inClubs = st.clubs.some(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.shortName.toLowerCase().includes(q) ||
          c.stadium.toLowerCase().includes(q) ||
          c.city.toLowerCase().includes(q)
      );
      return inState || inClubs;
    });
  }, [regionFilter, searchQuery, statesWorld]);

  const regionCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: statesWorld.length };
    for (const st of statesWorld) {
      counts[st.region] = (counts[st.region] ?? 0) + 1;
    }
    return counts;
  }, [statesWorld]);

  const handleSelectStateTerritory = (code: string) => {
    const nextState = statesByCode[code];
    setSelectedStateCode(code);
    setSelectedMapClubId(nextState?.featuredClub.id ?? null);
    setSelectedRivalryId(STATE_TERRITORIES_LORE[code]?.rivalries[0]?.id ?? null);
  };

  const handleRegionFilterChange = (nextRegion: BrazilianRegion | 'ALL') => {
    setRegionFilter(nextRegion);
    if (nextRegion !== 'ALL' && selectedState.region !== nextRegion) {
      const topStateInRegion = statesWorld
        .filter((st) => st.region === nextRegion)
        .sort((a, b) => b.featuredClub.rating.ovr - a.featuredClub.rating.ovr)[0];
      if (topStateInRegion) {
        handleSelectStateTerritory(topStateInRegion.code);
      }
    }
  };

  const handleSelectMapClubHQ = (club: Club) => {
    setSelectedMapClubId(club.id);
    setMapInspectorTab('sedes');
  };

  const handleSelectMapRivalry = (rivalry: StateRivalryLore) => {
    setSelectedRivalryId(rivalry.id);
    setMapInspectorTab('rivalidades');
  };

  // Mount / unmount OpenWorldEngine3D when entering 3D campus view
  useEffect(() => {
    if (viewMode !== '3d') return;
    const el = canvasHostRef.current;
    if (!el) return;

    setWebglLost(false);
    const engine = new OpenWorldEngine3D(el, {
      stateInfo: currentState,
      club: activeClub,
      customPlayer,
      lighting,
      onSnapshot: (next) => setSnap(next),
      onInteractRequest: (target) => {
        if (target.zone === 'travel') {
          setViewMode('map');
          return;
        }
        setNpcHistory([]);
        setNpcQuestion('');
        setNpcError(null);
        setActiveDialog(target);
      },
    });
    engineRef.current = engine;

    if (pendingZone) {
      engine.teleportToZone(pendingZone);
      setPendingZone(null);
    }

    const canvas = el.querySelector('canvas');
    const onLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const onRestored = () => {
      setWebglLost(false);
    };
    canvas?.addEventListener('webglcontextlost', onLost);
    canvas?.addEventListener('webglcontextrestored', onRestored);

    return () => {
      canvas?.removeEventListener('webglcontextlost', onLost);
      canvas?.removeEventListener('webglcontextrestored', onRestored);
      engine.dispose();
      engineRef.current = null;
    };
    // Intentionally initialize once per viewMode === '3d'; subsequent travels update via setStateAndClub
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewMode]);

  // Suspend 3D WASD movement while dialog modal is open
  useEffect(() => {
    engineRef.current?.setInputSuspended(Boolean(activeDialog));
  }, [activeDialog]);

  // Duck stadium ambience gracefully on unmount while keeping ongoing narration uninterrupted
  useEffect(() => {
    return () => {
      if (synthTimerRef.current) {
        clearTimeout(synthTimerRef.current);
        synthTimerRef.current = null;
      }
      audioSynth.onViewportTransition();
    };
  }, []);

  const handleTravelToState = (
    targetState: BrazilStateWorldInfo,
    targetClub?: Club,
    startZone: OpenWorldZoneId = 'plaza'
  ) => {
    const clubToUse = targetClub ?? targetState.featuredClub;
    setCurrentStateCode(targetState.code);
    setSelectedStateCode(targetState.code);
    setActiveClub(clubToUse);
    setActiveDialog(null);

    if (viewMode === '3d' && engineRef.current) {
      engineRef.current.setStateAndClub(targetState, clubToUse);
      if (startZone !== 'plaza') {
        engineRef.current.teleportToZone(startZone);
      }
    } else {
      setPendingZone(startZone !== 'plaza' ? startZone : null);
      setViewMode('3d');
    }
  };

  const handlePlayStateSynthAnthem = async (stateCode: string) => {
    const code = stateCode.toUpperCase();
    const anthem = getStateAnthem(code);
    const key = `synth-state-${code}`;
    if (synthTimerRef.current) {
      clearTimeout(synthTimerRef.current);
      synthTimerRef.current = null;
    }
    if (playingAnthemKey === key) {
      audioSynth.stopAnthem();
      setPlayingAnthemKey(null);
      return;
    }
    const res = await audioSynth.playSynthesizedAnthem(anthem.melodyHz, anthem.bpm);
    if (res.status === 'muted') {
      setPlayingAnthemKey(null);
      return;
    }
    setPlayingAnthemKey(key);
    synthTimerRef.current = setTimeout(() => {
      setPlayingAnthemKey((prev) => (prev === key ? null : prev));
      synthTimerRef.current = null;
    }, res.durationMs);
  };

  const handleToggleAnthem = async (kind: 'state' | 'club', stateCode: string, club?: Club) => {
    const anthem = kind === 'state' ? getStateAnthem(stateCode) : getClubAnthem(club ?? activeClub);
    const key = anthem.audioKey ?? anthem.id ?? `${kind}-${stateCode}`;
    if (synthTimerRef.current) {
      clearTimeout(synthTimerRef.current);
      synthTimerRef.current = null;
    }
    if (playingAnthemKey === key) {
      audioSynth.stopAnthem();
      setPlayingAnthemKey(null);
      return;
    }
    setPlayingAnthemKey(key);
    const res = await audioSynth.playRealAnthem({
      audioKey: anthem.audioKey ?? anthem.id,
      query: anthem.title,
      melodyHz: anthem.melodyHz,
      bpm: anthem.bpm,
      preferSynth: anthem.preferSynth,
    });
    if (res === 'muted') {
      setPlayingAnthemKey(null);
    }
  };

  const handleCycleLighting = () => {
    const order: LightingPreset[] = ['day', 'sunset', 'night'];
    const next = order[(order.indexOf(lighting) + 1) % order.length];
    setLighting(next);
    engineRef.current?.applyLighting(next);
  };

  const updateOpenWorldAnalog = (clientX: number, clientY: number, sprintOverride?: boolean) => {
    const base = owStickRef.current;
    if (!base) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = Math.max(22, rect.width * 0.4);
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    const nx = dx / maxR;
    const nz = dy / maxR;
    setOwStickOffset({ x: dx, y: dy });
    owVecRef.current = { x: nx, z: nz };
    const rimSprint = dist > maxR * 0.9;
    engineRef.current?.setVirtualInput(nx, nz, (sprintOverride ?? owSprint) || rimSprint);
  };

  const resetOpenWorldAnalog = () => {
    owPointerIdRef.current = null;
    setOwStickOffset({ x: 0, y: 0 });
    owVecRef.current = { x: 0, z: 0 };
    engineRef.current?.setVirtualInput(0, 0, owSprint);
  };

  const setOpenWorldDirHold = (x: number, z: number) => {
    owVecRef.current = { x, z };
    setOwStickOffset({ x: x * 24, y: z * 24 });
    engineRef.current?.setVirtualInput(x, z, owSprint);
  };

  const toggleOpenWorldSprint = (active: boolean) => {
    setOwSprint(active);
    engineRef.current?.setVirtualInput(owVecRef.current.x, owVecRef.current.z, active);
  };

  const handleAskNpc = async (questionOverride?: string) => {
    if (!activeDialog) return;
    const q = (questionOverride ?? npcQuestion).trim();
    if (!q || npcLoading) return;

    setNpcError(null);
    setNpcLoading(true);
    setNpcHistory((prev) => [...prev, { sender: 'player', text: q }]);
    if (!questionOverride) setNpcQuestion('');

    try {
      const resp = await fetch('/api/openworld/npc-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          npcName: activeDialog.npcName || activeDialog.title,
          npcRole: activeDialog.npcRole || 'Integrante do clube',
          clubName: activeClub.name,
          playerName: customPlayer?.name || 'Atleta',
          question: q,
          trainingGoals: snap.trainingGoals,
        }),
      });
      const data = (await resp.json()) as { reply?: string; error?: string };
      if (!resp.ok || !data.reply) {
        throw new Error(data.error || 'Não foi possível conversar com o personagem.');
      }
      setNpcHistory((prev) => [...prev, { sender: 'npc', text: data.reply! }]);
    } catch (err: unknown) {
      setNpcError(err instanceof Error ? err.message : 'Erro de comunicação com o servidor.');
    } finally {
      setNpcLoading(false);
    }
  };

  const dialogClub = activeDialog?.clubId ? CLUBS_BY_ID[activeDialog.clubId] ?? activeClub : activeClub;

  return (
    <div className="min-h-screen bg-[#060b09] text-slate-100 flex flex-col">
      {/* Top Bar (3-zone clean contract) */}
      <header className="px-5 py-3 border-b border-white/10 bg-[#0a1310] flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              audioSynth.stopAnthem();
              onBack();
            }}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/15 text-xs font-semibold text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar
          </button>
          <span className="font-display font-extrabold text-lg sm:text-xl tracking-wide text-white whitespace-nowrap shrink-0">
            Mundo Aberto Brasil
          </span>
          <div className="hidden md:flex items-center gap-2 text-xs text-slate-400 truncate">
            <span>{currentState.name} ({currentState.code})</span>
            <span aria-hidden="true">·</span>
            <span className="text-emerald-300 font-medium truncate">{activeClub.name}</span>
          </div>
        </div>

        {/* Segmented Mode Switcher */}
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#050907] border border-white/10 shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('map')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              viewMode === 'map'
                ? 'bg-emerald-500 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <MapIcon className="w-3.5 h-3.5" />
            Mapa 27 UFs
          </button>
          <button
            type="button"
            onClick={() => setViewMode('3d')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              viewMode === '3d'
                ? 'bg-amber-400 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            Campus 3D ({currentState.code})
          </button>
          <button
            type="button"
            onClick={() => setViewMode('places')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              viewMode === 'places'
                ? 'bg-sky-400 text-slate-950'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            Favelas &amp; Lugares
          </button>
          <button
            type="button"
            onClick={() => setViewMode('arcade')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              viewMode === 'arcade'
                ? 'bg-amber-400 text-slate-950'
                : 'text-amber-300 hover:text-white'
            }`}
          >
            <Gamepad2 className="w-3.5 h-3.5" />
            Arcade dos Clássicos
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleToggleAnthem('club', currentState.code, activeClub)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              playingAnthemKey === (getClubAnthem(activeClub).audioKey ?? activeClub.id)
                ? 'bg-rose-500/20 border-rose-400/50 text-rose-200'
                : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-200'
            }`}
          >
            <Music className="w-3.5 h-3.5 text-emerald-400" />
            {playingAnthemKey === (getClubAnthem(activeClub).audioKey ?? activeClub.id)
              ? 'Parar Hino'
              : `Hino ${activeClub.shortName}`}
          </button>
        </div>
      </header>

      {/* VIEW 1: INTERACTIVE BRAZIL 27-STATE TRAVEL MAP */}
      {viewMode === 'map' && (
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 flex flex-col gap-4">
          {/* Region Quick-Filter Dropdown + Territory Count + Search */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex items-center">
                <Filter className="w-3.5 h-3.5 text-emerald-400 absolute left-3 pointer-events-none" />
                <select
                  aria-label="Filtrar territórios por região"
                  value={regionFilter}
                  onChange={(e) =>
                    handleRegionFilterChange(e.target.value as BrazilianRegion | 'ALL')
                  }
                  className="appearance-none pl-9 pr-9 py-2 rounded-lg bg-[#0b1511] border border-white/15 hover:border-emerald-400/50 text-xs font-bold text-white focus:outline-none focus:border-emerald-400 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {REGIONS.map((reg) => (
                    <option key={reg.id} value={reg.id} className="bg-[#09120f] text-white">
                      {reg.label} ({regionCounts[reg.id] ?? 0})
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-3 pointer-events-none" />
              </div>

              <div className="text-xs text-slate-400 tabular-nums">
                <strong className="text-slate-200">{filteredStates.length}</strong> território(s)
                <span aria-hidden="true" className="mx-1.5">·</span>
                <strong className="text-emerald-300">
                  {filteredStates.reduce((acc, st) => acc + st.clubs.length, 0)}
                </strong>{' '}
                sede(s)
              </div>

              {(regionFilter !== 'ALL' || searchQuery.trim() !== '') && (
                <button
                  type="button"
                  onClick={() => {
                    setRegionFilter('ALL');
                    setSearchQuery('');
                  }}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                  Limpar filtro
                </button>
              )}
            </div>

            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar estado, cidade, clube ou estádio..."
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#0b1511] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
              />
            </div>
          </div>

          {/* Main 2-Column Map + Territory / HQ / Rivalry Inspector */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch flex-1">
            {/* Left: Interactive Geographic SVG Map + Quick UF Directory */}
            <div className="lg:col-span-7 flex flex-col gap-3">
              <div className="flex-1 min-h-[450px]">
                <BrazilMapCanvas
                  states={statesWorld}
                  selectedStateCode={selectedState.code}
                  currentStateCode={currentState.code}
                  regionFilter={regionFilter}
                  zoomToState={zoomToState}
                  showHeadquarters={showHeadquarters}
                  showRivalries={showRivalries}
                  selectedClubId={selectedMapClubId}
                  selectedRivalryId={selectedRivalryId}
                  onSelectState={handleSelectStateTerritory}
                  onSelectClubHQ={handleSelectMapClubHQ}
                  onSelectRivalry={handleSelectMapRivalry}
                  onToggleZoom={() => setZoomToState((z) => !z)}
                  onToggleHeadquarters={() => setShowHeadquarters((s) => !s)}
                  onToggleRivalries={() => setShowRivalries((s) => !s)}
                />
              </div>

              {/* Quick Filtered State Strip */}
              <div className="flex flex-wrap gap-1.5">
                {filteredStates.map((st) => {
                  const isSel = st.code === selectedState.code;
                  const isCurr = st.code === currentState.code;
                  return (
                    <button
                      key={st.code}
                      type="button"
                      onClick={() => handleSelectStateTerritory(st.code)}
                      className={`px-2.5 py-1 rounded-md text-xs font-bold tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0 border ${
                        isSel
                          ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                          : isCurr
                          ? 'bg-amber-400/20 text-amber-300 border-amber-400/40'
                          : 'bg-[#0b1511] text-slate-300 border-white/10 hover:border-white/25 hover:text-white'
                      }`}
                    >
                      {st.code} · {st.clubs.length}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right: Selected State Territory, Regional HQs & Rivalry Lore Panel */}
            <div className="lg:col-span-5 rounded-xl bg-[#0a1410] border border-white/10 p-5 flex flex-col justify-between gap-4">
              <div className="space-y-4">
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                    <span className="text-xs font-bold text-amber-400">
                      {selectedState.region} · {selectedState.capital}
                    </span>
                    <span className="text-xs text-slate-400 tabular-nums">
                      {selectedState.clubs.length} sede(s) · {selectedState.biome.treeLabel}
                    </span>
                  </div>
                  <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                    {selectedState.name} ({selectedState.code})
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {selectedState.federation}
                  </p>
                </div>

                {/* Primary State Travel Actions */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleTravelToState(selectedState, selectedState.featuredClub, 'plaza')}
                    className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Navigation className="w-4 h-4" />
                    Viajar ao Campus 3D ({selectedState.code})
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTravelToState(selectedState, selectedState.featuredClub, 'training')}
                    className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#12221b] hover:bg-[#1a3127] border border-emerald-400/35 text-emerald-200 font-bold text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Dumbbell className="w-4 h-4 text-emerald-400" />
                    Ir ao CT Local ({selectedState.code})
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setStateDetailModal(selectedState)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-400/15 hover:bg-sky-400/25 border border-sky-400/35 text-xs font-semibold text-sky-200 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-sky-300" />
                    Ficha do Estado
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleAnthem('state', selectedState.code)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Music className="w-3.5 h-3.5 text-amber-400" />
                    {playingAnthemKey === (getStateAnthem(selectedState.code).audioKey ?? `state_${selectedState.code.toLowerCase()}`)
                      ? `Parar Hino (${selectedState.code})`
                      : `Hino de ${selectedState.name}`}
                  </button>
                  {onOpenStateCompetition && (
                    <button
                      type="button"
                      onClick={() => onOpenStateCompetition(selectedState.competitionId)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Trophy className="w-3.5 h-3.5 text-amber-400" />
                      Ver Estadual
                    </button>
                  )}
                </div>

                {/* Segmented Territory Inspector Tabs */}
                <div className="border-t border-white/10 pt-3 space-y-3">
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#060c09] border border-white/10">
                    <button
                      type="button"
                      onClick={() => setMapInspectorTab('sedes')}
                      className={`flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        mapInspectorTab === 'sedes'
                          ? 'bg-emerald-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <Shield className="w-3.5 h-3.5" />
                      Sedes ({selectedState.clubs.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setMapInspectorTab('rivalidades')}
                      className={`flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        mapInspectorTab === 'rivalidades'
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <Flame className="w-3.5 h-3.5" />
                      Rivalidades ({selectedTerritoryLore?.rivalries.length ?? 0})
                    </button>
                    <button
                      type="button"
                      onClick={() => setMapInspectorTab('territorio')}
                      className={`flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        mapInspectorTab === 'territorio'
                          ? 'bg-sky-400 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      Território
                    </button>
                  </div>

                  {/* TAB 1: REGIONAL CLUB HEADQUARTERS */}
                  {mapInspectorTab === 'sedes' && (
                    <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                      {selectedState.clubs.map((club) => {
                        const isCurrentClub =
                          club.id === activeClub.id && currentState.code === selectedState.code;
                        const isMapSelected = selectedMapClubId === club.id;
                        return (
                          <div
                            key={club.id}
                            onClick={() => {
                              setSelectedMapClubId(club.id);
                              setShowHeadquarters(true);
                            }}
                            className={`rounded-lg p-3 border transition-colors cursor-pointer ${
                              isMapSelected
                                ? 'bg-emerald-950/55 border-emerald-400/60'
                                : isCurrentClub
                                ? 'bg-[#0e1f18] border-amber-400/40'
                                : 'bg-[#070d0b] border-white/10 hover:border-white/25'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 mb-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <ClubCrest club={club} size={32} />
                                <div className="min-w-0">
                                  <div className="text-sm font-bold text-white truncate">
                                    {club.name}
                                  </div>
                                  <div className="text-[11px] text-slate-400 truncate">
                                    {club.city} · {club.stadium} ·{' '}
                                    <span
                                      className={
                                        club.nationalDivision === 'sem_divisao'
                                          ? 'text-amber-300'
                                          : 'text-emerald-400'
                                      }
                                    >
                                      {club.nationalDivision === 'sem_divisao'
                                        ? 'Sem Divisão'
                                        : `Série ${club.nationalDivision ?? 'A'}`}
                                    </span>
                                    {club.stateDivision && club.stateDivision > 1
                                      ? ` (${club.stateDivision}ª Div. Est.)`
                                      : ''}
                                  </div>
                                </div>
                              </div>
                              <div className="text-right shrink-0">
                                <div className="text-xs font-bold text-emerald-300 tabular-nums">
                                  OVR {club.rating.ovr}
                                </div>
                                <div className="text-[10px] text-slate-400 tabular-nums">
                                  {club.capacity.toLocaleString('pt-BR')} lug.
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleTravelToState(selectedState, club, 'stadium');
                                }}
                                className="flex items-center gap-1 px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-white cursor-pointer whitespace-nowrap shrink-0"
                              >
                                <Shield className="w-3 h-3 text-emerald-400" />
                                Visitar Sede (3D)
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleTravelToState(selectedState, club, 'training');
                                }}
                                className="flex items-center gap-1 px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
                              >
                                <Dumbbell className="w-3 h-3 text-amber-300" />
                                Treinar no CT
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onPlayAtClubStadium(club);
                                }}
                                className="flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/35 text-[11px] font-bold text-emerald-200 cursor-pointer whitespace-nowrap shrink-0 ml-auto"
                              >
                                <Play className="w-3 h-3 fill-current" />
                                Jogar
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* TAB 2: LOCAL RIVALRY LORE MARKERS */}
                  {mapInspectorTab === 'rivalidades' && (
                    <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                      {selectedTerritoryLore && selectedTerritoryLore.rivalries.length > 0 ? (
                        selectedTerritoryLore.rivalries.map((riv) => {
                          const clubA =
                            CLUBS_BY_ID[riv.clubAId] ?? selectedState.clubs[0] ?? activeClub;
                          const clubB =
                            CLUBS_BY_ID[riv.clubBId] ??
                            selectedState.clubs[1] ??
                            selectedState.clubs[0] ??
                            activeClub;
                          const isRivActive = selectedRivalryId === riv.id;
                          return (
                            <div
                              key={riv.id}
                              onClick={() => {
                                setSelectedRivalryId(riv.id);
                                setShowRivalries(true);
                              }}
                              className={`rounded-lg p-3.5 border transition-colors cursor-pointer space-y-2.5 ${
                                isRivActive
                                  ? 'bg-[#1a1408] border-amber-400/60'
                                  : 'bg-[#070d0b] border-white/10 hover:border-white/25'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="text-[11px] font-semibold text-amber-300">
                                    {riv.intensityLabel} · Desde {riv.establishedYear}
                                  </div>
                                  <h4 className="font-display font-extrabold text-base text-white truncate">
                                    {riv.name}
                                  </h4>
                                  <div className="text-[11px] text-slate-400 truncate">
                                    {riv.city} · {riv.epicenterStadium}
                                  </div>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <ClubCrest club={clubA} size={28} />
                                  <span className="text-[10px] font-extrabold text-slate-400">
                                    VS
                                  </span>
                                  <ClubCrest club={clubB} size={28} />
                                </div>
                              </div>

                              <p className="text-xs text-slate-300 leading-relaxed">{riv.lore}</p>

                              <div className="flex flex-wrap items-center gap-2 pt-1">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedRivalryId(riv.id);
                                    setShowRivalries(true);
                                    setZoomToState(true);
                                  }}
                                  className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-white/10 hover:bg-white/20 text-[11px] font-semibold text-slate-100 cursor-pointer whitespace-nowrap shrink-0"
                                >
                                  <MapPin className="w-3 h-3 text-amber-300" />
                                  Focar no Mapa
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onPlayAtClubStadium(clubA, clubB);
                                  }}
                                  className="flex items-center gap-1 px-3 py-1.5 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-extrabold cursor-pointer whitespace-nowrap shrink-0 ml-auto"
                                >
                                  <Play className="w-3 h-3 fill-current" />
                                  Jogar Clássico ({clubA.shortName} x {clubB.shortName})
                                </button>
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <div className="rounded-lg bg-[#070d0b] border border-white/10 p-4 text-xs text-slate-400">
                          Nenhum clássico estadual cadastrado para {selectedState.name}.
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB 3: STATE TERRITORY PROFILE & SUB-REGIONS */}
                  {mapInspectorTab === 'territorio' && (
                    <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
                      <div className="rounded-lg bg-[#070d0b] border border-white/10 p-3.5 space-y-1.5">
                        <div className="text-[11px] font-bold text-sky-300">
                          {selectedTerritoryLore?.corridorLabel || selectedState.region}
                        </div>
                        <h4 className="font-display font-extrabold text-base text-white">
                          {selectedTerritoryLore?.territoryTitle || selectedState.name}
                        </h4>
                        <p className="text-xs text-slate-300 leading-relaxed">
                          {selectedTerritoryLore?.footballIdentity || selectedState.description}
                        </p>
                      </div>

                      {selectedTerritoryLore && selectedTerritoryLore.subRegions.length > 0 && (
                        <div className="space-y-2">
                          <div className="text-xs font-bold text-slate-200">
                            Polos Regionais de Futebol
                          </div>
                          {selectedTerritoryLore.subRegions.map((sub) => (
                            <div
                              key={sub.name}
                              className="rounded-lg bg-[#070d0b] border border-white/10 p-3 space-y-1"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-emerald-300">
                                  {sub.name}
                                </span>
                                <span className="text-[11px] text-slate-400 truncate">
                                  {sub.cities}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-300 leading-relaxed">
                                {sub.character}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setZoomToState(true)}
                          className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-sky-400/15 hover:bg-sky-400/25 border border-sky-400/35 text-xs font-bold text-sky-200 cursor-pointer whitespace-nowrap"
                        >
                          <Compass className="w-3.5 h-3.5" />
                          Ampliar ({selectedState.code})
                        </button>
                        <button
                          type="button"
                          onClick={() => setStateDetailModal(selectedState)}
                          className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                        >
                          <Volume2 className="w-3.5 h-3.5 text-amber-300" />
                          Detalhes &amp; Hino
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* State Detail & Regional Anthem Synthesizer Modal */}
          {stateDetailModal && (() => {
            const modalAnthem = getStateAnthem(stateDetailModal.code);
            const modalLore = STATE_TERRITORIES_LORE[stateDetailModal.code];
            const synthKey = `synth-state-${stateDetailModal.code.toUpperCase()}`;
            const isSynthPlaying = playingAnthemKey === synthKey;
            return (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
                <div className="w-full max-w-xl rounded-xl bg-[#09120f] border border-emerald-400/35 shadow-2xl overflow-hidden text-slate-100">
                  <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-white/10 bg-[#0d1915]">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-amber-400">
                        {stateDetailModal.region} · Capital: {stateDetailModal.capital} · {stateDetailModal.biome.treeLabel}
                      </div>
                      <h3 className="font-display font-extrabold text-2xl text-white truncate">
                        {stateDetailModal.name} ({stateDetailModal.code})
                      </h3>
                      <p className="text-xs text-slate-400 truncate">
                        {stateDetailModal.federation}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStateDetailModal(null)}
                      className="p-2 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 cursor-pointer shrink-0"
                      aria-label="Fechar detalhes do estado"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
                    {modalLore && (
                      <div className="rounded-lg bg-[#070d0b] border border-white/10 p-3.5 space-y-1.5">
                        <div className="text-[11px] font-bold text-sky-300">
                          {modalLore.corridorLabel}
                        </div>
                        <div className="text-sm font-bold text-white">
                          {modalLore.territoryTitle}
                        </div>
                        <p className="text-xs text-slate-300 leading-relaxed">
                          {modalLore.footballIdentity}
                        </p>
                      </div>
                    )}

                    {/* Official State / Regional Anthem Synthesizer Block */}
                    <div className="rounded-lg bg-[#121a16] border border-amber-400/30 p-4 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-bold text-amber-300">
                            Hino Oficial Estadual / Regional · {modalAnthem.bpm} BPM
                          </div>
                          <h4 className="font-display font-extrabold text-lg text-white">
                            {modalAnthem.title}
                          </h4>
                          <div className="text-xs text-slate-400">
                            {modalAnthem.subtitle || stateDetailModal.name}
                            {modalAnthem.chantName ? ` · ${modalAnthem.chantName}` : ''}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => void handlePlayStateSynthAnthem(stateDetailModal.code)}
                          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-extrabold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                            isSynthPlaying
                              ? 'bg-rose-500 hover:bg-rose-400 text-white'
                              : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                          }`}
                        >
                          <Volume2 className="w-4 h-4" />
                          {isSynthPlaying
                            ? `Parar Hino (${stateDetailModal.code})`
                            : 'Tocar Hino (Sintetizador)'}
                        </button>
                      </div>

                      {modalAnthem.lyrics.length > 0 && (
                        <div className="border-t border-white/10 pt-2.5 space-y-1 text-xs text-slate-300 italic">
                          {modalAnthem.lyrics.map((line, i) => (
                            <p key={i}>“{line}”</p>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* State Quick Summary Metrics */}
                    <div className="grid grid-cols-3 gap-2.5 text-center">
                      <div className="rounded-lg bg-[#070d0b] border border-white/10 p-2.5">
                        <div className="text-[11px] text-slate-400">Sedes Regionais</div>
                        <div className="text-base font-extrabold text-emerald-300 tabular-nums">
                          {stateDetailModal.clubs.length}
                        </div>
                      </div>
                      <div className="rounded-lg bg-[#070d0b] border border-white/10 p-2.5">
                        <div className="text-[11px] text-slate-400">Clássicos Locais</div>
                        <div className="text-base font-extrabold text-amber-300 tabular-nums">
                          {modalLore?.rivalries.length ?? 0}
                        </div>
                      </div>
                      <div className="rounded-lg bg-[#070d0b] border border-white/10 p-2.5">
                        <div className="text-[11px] text-slate-400">Clube Destaque</div>
                        <div className="text-xs font-bold text-white truncate mt-1">
                          {stateDetailModal.featuredClub.name}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          const target = stateDetailModal;
                          setStateDetailModal(null);
                          handleTravelToState(target, target.featuredClub, 'plaza');
                        }}
                        className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer whitespace-nowrap"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        Viajar ao Campus 3D ({stateDetailModal.code})
                      </button>
                      <button
                        type="button"
                        onClick={() => setStateDetailModal(null)}
                        className="py-2.5 px-4 rounded-lg bg-white/10 hover:bg-white/20 text-white font-bold text-xs cursor-pointer whitespace-nowrap"
                      >
                        Fechar
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </main>
      )}

      {/* VIEW 2: FULL-VIEWPORT 3D OPEN WORLD CAMPUS */}
      {viewMode === '3d' && (
        <div className="relative flex-1 w-full min-h-[560px] bg-[#050907] overflow-hidden">
          <div ref={canvasHostRef} className="absolute inset-0 w-full h-full" />

          {webglLost && (
            <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#060b09]/95 p-6 text-center gap-3">
              <p className="text-sm font-semibold text-white">
                Contexto gráfico 3D temporariamente suspenso pelo navegador.
              </p>
              <button
                type="button"
                onClick={() => setViewMode('map')}
                className="px-4 py-2 rounded-lg bg-emerald-500 text-slate-950 text-xs font-bold cursor-pointer"
              >
                Voltar para o Mapa dos 27 Estados
              </button>
            </div>
          )}

          {/* Top-Left Campus HUD + Quick Zone Teleport Bar */}
          <div className="absolute top-3 left-3 z-10 flex flex-col gap-2 max-w-lg pointer-events-none">
            <div className="rounded-xl bg-black/60 backdrop-blur-sm border border-white/10 px-3.5 py-2.5 pointer-events-auto">
              <div className="flex items-center gap-2.5">
                <ClubCrest club={activeClub} size={32} />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">
                    {snap.currentZoneLabel || `${currentState.name} (${currentState.code})`}
                  </div>
                  <div className="text-[11px] text-slate-300 tabular-nums">
                    {activeClub.name} · Gols no CT: <strong className="text-emerald-300">{snap.trainingGoals}</strong> · Chutes: {snap.shotsTaken}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pointer-events-auto">
              {(
                [
                  { zone: 'stadium', label: 'Estádio & Sede' },
                  { zone: 'training', label: 'CT Local' },
                  { zone: 'club_totem', label: 'Praça dos Clubes' },
                  { zone: 'press', label: 'Imprensa IA' },
                  { zone: 'coach', label: 'Técnico IA' },
                  { zone: 'travel', label: 'Mapa 27 UFs' },
                ] as { zone: OpenWorldZoneId; label: string }[]
              ).map((btn) => (
                <button
                  key={btn.zone}
                  type="button"
                  onClick={() => {
                    if (btn.zone === 'travel') {
                      setViewMode('map');
                    } else {
                      engineRef.current?.teleportToZone(btn.zone);
                    }
                  }}
                  className="px-2.5 py-1 rounded-lg bg-black/60 hover:bg-emerald-500/25 backdrop-blur-sm border border-white/15 text-[11px] font-semibold text-slate-100 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                >
                  {btn.label}
                </button>
              ))}
            </div>
          </div>

          {/* Top-Right Controls: Travel Map, Local Club Switcher, Lighting */}
          <div className="absolute top-3 right-3 z-10 flex flex-wrap items-center justify-end gap-2 pointer-events-auto">
            <select
              value={activeClub.id}
              onChange={(e) => {
                const chosen = currentState.clubs.find((c) => c.id === e.target.value);
                if (chosen) {
                  setActiveClub(chosen);
                  engineRef.current?.setStateAndClub(currentState, chosen);
                }
              }}
              aria-label="Selecionar clube local"
              className="px-2.5 py-1.5 rounded-lg bg-black/60 backdrop-blur-sm border border-white/15 text-xs font-semibold text-white focus:outline-none"
            >
              {currentState.clubs.map((c) => (
                <option key={c.id} value={c.id} className="bg-slate-900">
                  Sede: {c.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleCycleLighting}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black/60 hover:bg-black/80 backdrop-blur-sm border border-white/15 text-xs font-semibold text-slate-100 cursor-pointer whitespace-nowrap shrink-0"
            >
              {lighting === 'day' ? (
                <Sun className="w-3.5 h-3.5 text-amber-300" />
              ) : lighting === 'sunset' ? (
                <Sunset className="w-3.5 h-3.5 text-orange-400" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-sky-300" />
              )}
              {lighting === 'day' ? 'Dia' : lighting === 'sunset' ? 'Pôr do Sol' : 'Noite'}
            </button>

            <button
              type="button"
              onClick={() => setAnthemPanelOpen((v) => !v)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                anthemPanelOpen
                  ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                  : 'bg-[#08100d]/95 hover:bg-[#11211b] border-emerald-500/35 text-emerald-300'
              }`}
              title="Abrir Painel de Áudio Imersivo (Hinos Oficiais)"
            >
              <Music className="w-3.5 h-3.5" />
              Hinos 3D
            </button>

            <button
              type="button"
              onClick={() => setViewMode('map')}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
            >
              <MapIcon className="w-3.5 h-3.5" />
              Viajar pelo Mapa (27 UFs)
            </button>
          </div>

          {/* Floating Immersive Club Anthem Audio Panel (Open World 3D) */}
          {anthemPanelOpen && (
            <div className="absolute top-16 right-3 z-20 pointer-events-auto">
              <ImmersiveAnthemPanel
                homeClub={activeClub}
                contextLabel={`${currentState.name} (${currentState.code}) · Mundo Aberto 3D`}
                variant="floating"
                onClose={() => setAnthemPanelOpen(false)}
              />
            </div>
          )}

          {/* Bottom-Left On-Screen Movement Controls (Virtual Analog Stick + Directional Arrows) */}
          {!activeDialog && (
            <div className="absolute bottom-4 left-4 z-10 flex items-end gap-3 select-none touch-none pointer-events-auto">
              {/* Smooth Analog Joystick */}
              <div className="flex flex-col items-center gap-1">
                <div
                  ref={owStickRef}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    owPointerIdRef.current = e.pointerId;
                    updateOpenWorldAnalog(e.clientX, e.clientY);
                  }}
                  onPointerMove={(e) => {
                    if (owPointerIdRef.current !== e.pointerId) return;
                    e.preventDefault();
                    updateOpenWorldAnalog(e.clientX, e.clientY);
                  }}
                  onPointerUp={(e) => {
                    if (owPointerIdRef.current !== e.pointerId) return;
                    e.currentTarget.releasePointerCapture(e.pointerId);
                    resetOpenWorldAnalog();
                  }}
                  onPointerCancel={resetOpenWorldAnalog}
                  className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-black/65 border-2 border-emerald-400/50 shadow-2xl flex items-center justify-center cursor-grab active:cursor-grabbing touch-none"
                  aria-label="Analógico de movimento no mundo aberto"
                >
                  <div className="absolute inset-3 rounded-full border border-dashed border-white/15 pointer-events-none" />
                  <div
                    className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-emerald-400 border-2 border-white shadow-lg pointer-events-none transition-transform duration-75"
                    style={{
                      transform: `translate(${owStickOffset.x}px, ${owStickOffset.y}px)`,
                    }}
                  />
                </div>
                <span className="px-2 py-0.5 rounded bg-black/70 border border-white/10 text-[10px] font-bold text-slate-300">
                  Mover · WASD
                </span>
              </div>

              {/* Click/Touch Directional Pad (D-Pad) */}
              <div className="grid grid-cols-3 gap-1 w-24 sm:w-28 bg-black/50 backdrop-blur-sm p-1.5 rounded-xl border border-white/10">
                <div />
                <button
                  type="button"
                  aria-label="Andar para frente"
                  onPointerDown={() => setOpenWorldDirHold(0, -1)}
                  onPointerUp={resetOpenWorldAnalog}
                  onPointerLeave={resetOpenWorldAnalog}
                  onPointerCancel={resetOpenWorldAnalog}
                  className="h-7 rounded bg-white/10 hover:bg-emerald-500/35 active:bg-emerald-500 active:text-slate-950 flex items-center justify-center text-white cursor-pointer touch-none"
                >
                  <ChevronUp className="w-4 h-4" />
                </button>
                <div />
                <button
                  type="button"
                  aria-label="Andar para a esquerda"
                  onPointerDown={() => setOpenWorldDirHold(-1, 0)}
                  onPointerUp={resetOpenWorldAnalog}
                  onPointerLeave={resetOpenWorldAnalog}
                  onPointerCancel={resetOpenWorldAnalog}
                  className="h-7 rounded bg-white/10 hover:bg-emerald-500/35 active:bg-emerald-500 active:text-slate-950 flex items-center justify-center text-white cursor-pointer touch-none"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <div className="h-7 rounded bg-black/40 flex items-center justify-center text-[9px] font-bold text-slate-400">
                  ANDAR
                </div>
                <button
                  type="button"
                  aria-label="Andar para a direita"
                  onPointerDown={() => setOpenWorldDirHold(1, 0)}
                  onPointerUp={resetOpenWorldAnalog}
                  onPointerLeave={resetOpenWorldAnalog}
                  onPointerCancel={resetOpenWorldAnalog}
                  className="h-7 rounded bg-white/10 hover:bg-emerald-500/35 active:bg-emerald-500 active:text-slate-950 flex items-center justify-center text-white cursor-pointer touch-none"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <div />
                <button
                  type="button"
                  aria-label="Andar para trás"
                  onPointerDown={() => setOpenWorldDirHold(0, 1)}
                  onPointerUp={resetOpenWorldAnalog}
                  onPointerLeave={resetOpenWorldAnalog}
                  onPointerCancel={resetOpenWorldAnalog}
                  className="h-7 rounded bg-white/10 hover:bg-emerald-500/35 active:bg-emerald-500 active:text-slate-950 flex items-center justify-center text-white cursor-pointer touch-none"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
                <div />
              </div>
            </div>
          )}

          {/* Nearby Interactable Prompt */}
          {snap.nearbyTarget && !activeDialog && (
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-10 pointer-events-auto">
              <button
                type="button"
                onClick={() => engineRef.current?.triggerNearbyInteract()}
                className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-xl font-bold text-xs cursor-pointer transition-transform active:scale-95 whitespace-nowrap"
              >
                <span className="px-1.5 py-0.5 rounded bg-slate-950 text-emerald-300 font-mono text-[11px]">
                  E
                </span>
                <span>{snap.nearbyTarget.title}</span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold opacity-90">{snap.nearbyTarget.actionLabel}</span>
              </button>
            </div>
          )}

          {/* Bottom-Right Sprint, Camera Orbit & Kick Controls */}
          {!activeDialog && (
            <div className="absolute bottom-4 right-4 z-10 flex flex-col items-end gap-2 select-none pointer-events-auto">
              <div className="hidden lg:block text-[11px] text-slate-300 bg-black/55 backdrop-blur-sm border border-white/10 rounded-lg px-2.5 py-1">
                WASD / Setas Mover · Shift Correr · Arrastar Câmera · Espaço Chutar · E Interagir
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => engineRef.current?.rotateCamera(0.42)}
                  title="Girar câmera para a esquerda"
                  aria-label="Girar câmera para a esquerda"
                  className="p-2.5 rounded-lg bg-black/65 hover:bg-white/15 border border-white/15 text-slate-100 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.rotateCamera(-0.42)}
                  title="Girar câmera para a direita"
                  aria-label="Girar câmera para a direita"
                  className="p-2.5 rounded-lg bg-black/65 hover:bg-white/15 border border-white/15 text-slate-100 cursor-pointer"
                >
                  <RotateCw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onPointerDown={() => toggleOpenWorldSprint(true)}
                  onPointerUp={() => toggleOpenWorldSprint(false)}
                  onPointerLeave={() => toggleOpenWorldSprint(false)}
                  onPointerCancel={() => toggleOpenWorldSprint(false)}
                  onClick={() => toggleOpenWorldSprint(!owSprint)}
                  className={`flex items-center gap-1.5 px-3 py-2.5 rounded-lg border text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 touch-none ${
                    owSprint
                      ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                      : 'bg-black/65 hover:bg-white/15 border-white/15 text-slate-100'
                  }`}
                >
                  <Footprints className="w-3.5 h-3.5" />
                  Correr
                </button>
                <button
                  type="button"
                  onClick={() => engineRef.current?.kickBall()}
                  className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Flame className="w-3.5 h-3.5" />
                  Chutar
                </button>
              </div>
            </div>
          )}

          {/* Landmark / NPC Interaction Modal */}
          {activeDialog && (
            <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4">
              <div className="w-full max-w-lg rounded-xl bg-[#09120f] border border-white/15 shadow-2xl overflow-hidden text-slate-100">
                <div className="flex items-center justify-between px-5 py-4 border-b border-white/10 bg-[#0d1915]">
                  <div className="flex items-center gap-3 min-w-0">
                    {(activeDialog.zone === 'stadium' || activeDialog.zone === 'club_totem') ? (
                      <ClubCrest club={dialogClub} size={36} />
                    ) : (
                      <div className="w-9 h-9 rounded-lg bg-emerald-500/20 border border-emerald-400/35 flex items-center justify-center text-emerald-300 shrink-0">
                        {activeDialog.zone === 'training' ? (
                          <Dumbbell className="w-5 h-5" />
                        ) : (
                          <MessageSquare className="w-5 h-5" />
                        )}
                      </div>
                    )}
                    <div className="min-w-0">
                      <h3 className="font-display font-bold text-lg text-white truncate">
                        {activeDialog.title}
                      </h3>
                      <p className="text-xs text-slate-400 truncate">
                        {activeDialog.npcRole || `${dialogClub.name} · ${currentState.name}`}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveDialog(null)}
                    className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 cursor-pointer"
                    aria-label="Fechar janela"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="p-5 space-y-4">
                  {/* Club HQ / Stadium / Totem Actions */}
                  {(activeDialog.zone === 'stadium' || activeDialog.zone === 'club_totem') && (
                    <>
                      <div className="grid grid-cols-3 gap-3 text-center bg-black/25 rounded-lg p-3 border border-white/10">
                        <div>
                          <div className="text-[11px] text-slate-400">Overall</div>
                          <div className="text-base font-bold text-emerald-300 tabular-nums">
                            {dialogClub.rating.ovr}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-slate-400">Estádio</div>
                          <div className="text-xs font-bold text-white truncate">
                            {dialogClub.stadium}
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-slate-400">Capacidade</div>
                          <div className="text-xs font-bold text-amber-300 tabular-nums flex items-center justify-center gap-1">
                            <Users className="w-3 h-3" />
                            {dialogClub.capacity.toLocaleString('pt-BR')}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {dialogClub.id !== activeClub.id && (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveClub(dialogClub);
                              engineRef.current?.setStateAndClub(currentState, dialogClub);
                              setActiveDialog(null);
                            }}
                            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                          >
                            <Shield className="w-3.5 h-3.5 text-emerald-400" />
                            Representar {dialogClub.shortName}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleToggleAnthem('club', currentState.code, dialogClub)}
                          className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold text-amber-300 cursor-pointer whitespace-nowrap"
                        >
                          <Music className="w-3.5 h-3.5" />
                          Hino do Clube
                        </button>
                        <button
                          type="button"
                          onClick={() => void handlePlayStateSynthAnthem(currentState.code)}
                          className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                            playingAnthemKey === `synth-state-${currentState.code.toUpperCase()}`
                              ? 'bg-rose-500/30 border border-rose-400/50 text-rose-200'
                              : 'bg-white/10 hover:bg-white/20 text-sky-200'
                          }`}
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          {playingAnthemKey === `synth-state-${currentState.code.toUpperCase()}`
                            ? `Parar Hino (${currentState.code})`
                            : `Hino ${currentState.code} (Synth)`}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActiveDialog(null);
                            onPlayAtClubStadium(dialogClub);
                          }}
                          className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          Entrar em Campo (3D)
                        </button>
                      </div>
                    </>
                  )}

                  {/* Training Center Local Actions */}
                  {activeDialog.zone === 'training' && (
                    <div className="space-y-3">
                      <p className="text-xs text-slate-300 leading-relaxed">
                        Você está no Centro de Treinamento de {currentState.name}. Conduza a bola até as metas e pressione <strong className="text-white">Espaço</strong> para finalizar ao gol.
                      </p>
                      <div className="flex items-center justify-between bg-black/25 rounded-lg p-3 border border-white/10 text-xs">
                        <span>Gols marcados nesta sessão</span>
                        <strong className="text-emerald-300 text-base tabular-nums">
                          {snap.trainingGoals}
                        </strong>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          engineRef.current?.teleportToZone('training');
                          setActiveDialog(null);
                        }}
                        className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
                      >
                        Posicionar Bola no Campo de Treino
                      </button>
                    </div>
                  )}

                  {/* AI NPC Conversation (Reporter / Coach) */}
                  {(activeDialog.zone === 'press' || activeDialog.zone === 'coach') && (
                    <div className="space-y-3">
                      <div className="max-h-48 overflow-y-auto space-y-2 bg-black/30 rounded-lg p-3 border border-white/10 text-xs">
                        {npcHistory.length === 0 ? (
                          <p className="text-slate-400">
                            Faça uma pergunta para {activeDialog.npcName || 'o personagem'} sobre o momento do {activeClub.name} em {currentState.name}.
                          </p>
                        ) : (
                          npcHistory.map((m, idx) => (
                            <div
                              key={idx}
                              className={`rounded-lg px-3 py-2 ${
                                m.sender === 'player'
                                  ? 'bg-emerald-500/15 text-emerald-100 ml-6'
                                  : 'bg-white/10 text-slate-100 mr-6'
                              }`}
                            >
                              <div className="text-[10px] font-bold text-slate-400 mb-0.5">
                                {m.sender === 'player'
                                  ? customPlayer?.name || 'Você'
                                  : activeDialog.npcName || 'Entrevistado'}
                              </div>
                              <p className="leading-snug">{m.text}</p>
                            </div>
                          ))
                        )}
                      </div>

                      {npcError && (
                        <div className="rounded-lg bg-rose-950/75 border border-rose-500/40 px-3 py-2 text-xs text-rose-200">
                          {npcError}
                        </div>
                      )}

                      <div className="flex flex-wrap gap-1.5">
                        {[
                          `Como está a preparação do ${activeClub.shortName}?`,
                          `Qual a força do futebol de ${currentState.name}?`,
                        ].map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            disabled={npcLoading}
                            onClick={() => handleAskNpc(preset)}
                            className="flex items-center gap-1 px-2.5 py-1 rounded bg-white/5 hover:bg-white/15 border border-white/10 text-[11px] text-slate-300 cursor-pointer disabled:opacity-50"
                          >
                            <Sparkles className="w-3 h-3 text-amber-300" />
                            {preset}
                          </button>
                        ))}
                      </div>

                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void handleAskNpc();
                        }}
                        className="flex items-center gap-2"
                      >
                        <input
                          type="text"
                          value={npcQuestion}
                          onChange={(e) => setNpcQuestion(e.target.value)}
                          placeholder="Digite sua pergunta..."
                          className="flex-1 px-3 py-2 rounded-lg bg-[#050907] border border-white/15 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
                        />
                        <button
                          type="submit"
                          disabled={npcLoading || !npcQuestion.trim()}
                          className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer disabled:opacity-50"
                        >
                          <Send className="w-3.5 h-3.5" />
                          {npcLoading ? 'Enviando...' : 'Enviar'}
                        </button>
                      </form>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* VIEW 3: FAVELAS & LUGARES INESQUECÍVEIS (BRASIL & MUNDO) */}
      {viewMode === 'places' && (
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
            <div>
              <span className="text-xs font-bold text-sky-400 uppercase tracking-wider">
                Cultura, Comunidades &amp; Raízes do Futebol
              </span>
              <h2 className="font-display font-extrabold text-3xl text-white">
                Visite Favelas Brasileiras e Lugares Inesquecíveis
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Explore comunidades onde nascem os craques da várzea, pontos históricos do Brasil e grandes marcos do mundo.
              </p>
            </div>
            <div className="px-4 py-2 rounded-xl bg-[#0a1410] border border-emerald-500/35 text-xs">
              Passaporte Cultural:{' '}
              <strong className="text-emerald-400 font-mono-tabular">
                {visitedPlaceIds.length}/{OPEN_WORLD_PLACES.length}
              </strong>{' '}
              visitados
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                ['ALL', `Todos os Locais (${OPEN_WORLD_PLACES.length})`],
                ['favela', 'Favelas & Comunidades BR'],
                ['brasil', 'Lugares Inesquecíveis (Brasil)'],
                ['mundo', 'Lugares pelo Mundo'],
              ] as const
            ).map(([cat, label]) => (
              <button
                key={cat}
                type="button"
                onClick={() => setPlaceCat(cat)}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer ${
                  placeCat === cat
                    ? 'bg-sky-400 text-slate-950'
                    : 'bg-[#0a1410] border border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredPlaces.map((place) => {
              const visited = visitedPlaceIds.includes(place.id);
              const linkedClub = CLUBS_BY_ID[place.suggestedClubId] ?? activeClub;
              const linkedState = place.stateCode ? BRAZIL_STATES_BY_CODE[place.stateCode] : undefined;
              return (
                <div
                  key={place.id}
                  className="rounded-xl bg-[#0a1410] border border-white/10 hover:border-white/25 p-5 flex flex-col justify-between gap-4 transition-colors"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="px-2.5 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider"
                        style={{
                          backgroundColor: `${place.accentColor}22`,
                          color: place.accentColor,
                        }}
                      >
                        {place.category === 'favela'
                          ? 'Comunidade / Favela'
                          : place.category === 'brasil'
                          ? 'Brasil Inesquecível'
                          : 'Mundo'}
                      </span>
                      {visited && (
                        <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Visitado
                        </span>
                      )}
                    </div>

                    <div>
                      <h3 className="font-display font-extrabold text-xl text-white">{place.name}</h3>
                      <div className="text-xs text-slate-400">
                        {place.city} · {place.regionOrCountry} ·{' '}
                        <span className="text-amber-300 font-semibold">{place.highlightTag}</span>
                      </div>
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed">{place.description}</p>

                    <div className="p-2.5 rounded-lg bg-[#060b09] border border-white/10 text-[11px] text-emerald-200">
                      <strong className="text-emerald-400">Conexão com o Futebol:</strong>{' '}
                      {place.footballConnection}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => handleVisitPlace(place)}
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 font-extrabold text-xs cursor-pointer"
                    >
                      <MapPin className="w-3.5 h-3.5" />
                      {visited ? 'Rever Visita' : 'Visitar Local'}
                    </button>
                    {linkedState && (
                      <button
                        type="button"
                        onClick={() => handleTravelToState(linkedState, linkedClub, 'training')}
                        className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
                        title={`Ir ao Campus 3D de ${linkedState.name}`}
                      >
                        Campus {linkedState.code}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onPlayAtClubStadium(linkedClub)}
                      className="flex items-center gap-1 px-3 py-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/40 text-emerald-300 text-xs font-bold cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      Jogar ({linkedClub.shortName})
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Visit Confirmation & Postcard Modal */}
          {activePlaceModal && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
              <div className="w-full max-w-lg rounded-xl bg-[#09120f] border border-sky-400/40 p-6 space-y-4 shadow-2xl">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <div>
                    <div className="text-[11px] font-bold text-sky-400 uppercase">
                      Registro de Visita · {activePlaceModal.regionOrCountry}
                    </div>
                    <h3 className="font-display font-extrabold text-2xl text-white">
                      {activePlaceModal.name}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActivePlaceModal(null)}
                    className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
                    aria-label="Fechar visita"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-xs text-slate-200 leading-relaxed">{activePlaceModal.description}</p>
                <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-400/35 text-xs text-emerald-200">
                  <strong>Espírito do Futebol Local:</strong> {activePlaceModal.footballConnection}
                </div>

                <div className="flex flex-wrap gap-2 pt-2">
                  {activePlaceModal.stateCode && BRAZIL_STATES_BY_CODE[activePlaceModal.stateCode] && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handlePlayStateSynthAnthem(activePlaceModal.stateCode!)}
                        className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                          playingAnthemKey === `synth-state-${activePlaceModal.stateCode.toUpperCase()}`
                            ? 'bg-rose-500 hover:bg-rose-400 text-white'
                            : 'bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/40 text-amber-200'
                        }`}
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        {playingAnthemKey === `synth-state-${activePlaceModal.stateCode.toUpperCase()}`
                          ? `Parar Hino (${activePlaceModal.stateCode})`
                          : `Hino ${activePlaceModal.stateCode} (Synth)`}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const st = BRAZIL_STATES_BY_CODE[activePlaceModal.stateCode!];
                          const cl = CLUBS_BY_ID[activePlaceModal.suggestedClubId] ?? st.featuredClub;
                          setActivePlaceModal(null);
                          handleTravelToState(st, cl, 'plaza');
                        }}
                        className="flex-1 py-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-bold text-xs cursor-pointer whitespace-nowrap"
                      >
                        Explorar Campus 3D ({activePlaceModal.stateCode})
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const cl = CLUBS_BY_ID[activePlaceModal.suggestedClubId] ?? activeClub;
                      setActivePlaceModal(null);
                      onPlayAtClubStadium(cl);
                    }}
                    className="flex-1 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer whitespace-nowrap"
                  >
                    Disputar Partida 3D ({(CLUBS_BY_ID[activePlaceModal.suggestedClubId] ?? activeClub).shortName})
                  </button>
                </div>
              </div>
            </div>
          )}
        </main>
      )}

      {/* VIEW 4: ARCADE DOS CLÁSSICOS (QUIZ, SUPER TRUNFO & ROLETA DE CLÁSSICOS) */}
      {viewMode === 'arcade' && (
        <FootballArcadePanel
          favoriteClub={activeClub}
          onPlayDerbyMatch={(homeClub, rivalClub) => onPlayAtClubStadium(homeClub, rivalClub)}
        />
      )}
    </div>
  );
};

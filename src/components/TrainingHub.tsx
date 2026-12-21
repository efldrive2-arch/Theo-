import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  ChevronDown,
  ChevronUp,
  CloudRain,
  Crosshair,
  Moon,
  Music,
  Play,
  RotateCcw,
  Shield,
  Sliders,
  Sparkles,
  Sun,
  Sunset,
  Target,
  Users,
  Zap,
} from 'lucide-react';
import { CLUBS, CLUBS_BY_ID } from '../data/brazilianFootball';
import { applySquadOverrides } from '../data/customization';
import { mergeCustomPlayerIntoSquad } from '../data/careerUtils';
import { LIGHTING_PRESET_OPTIONS } from '../data/customCrestKitUtils';
import { TrainingEngine3D } from '../engine/TrainingEngine3D';
import {
  Club,
  CustomPlayerProfile,
  CustomStadiumConfig,
  GoalkeeperDiveBias,
  GoalkeeperSaveStyle,
  KitChoice,
  LightingPreset,
  ShootingStyleId,
  SquadPlayer,
  SquadPlayerOverride,
  TacticalPlayRoutineId,
  TrainingCameraMode,
  TrainingDrillType,
  TrainingGoalkeeperConfig,
  TrainingShotSettings,
  TrainingTelemetrySnapshot,
  TrainingWallConfig,
} from '../types/football';
import { ClubCrest } from './ClubCrest';
import { ImmersiveAnthemPanel } from './ImmersiveAnthemPanel';

interface TrainingHubProps {
  onBack: () => void;
  customStadiums?: CustomStadiumConfig[];
  selectedStadiumId?: string | null;
  squadOverrides?: Record<string, SquadPlayerOverride>;
  customPlayer?: CustomPlayerProfile | null;
}

const DRILL_TABS: { id: TrainingDrillType; label: string }[] = [
  { id: 'falta', label: 'Cobrança de Falta' },
  { id: 'penalti', label: 'Pênaltis' },
  { id: 'jogada_tatica', label: 'Jogada Tática Ensaiada' },
];

const ROUTINES: { id: TacticalPlayRoutineId; label: string; desc: string }[] = [
  { id: 'falta_ensaiada', label: 'Falta Ensaiada', desc: 'Falsa corrida + passe rolado na meia-lua' },
  { id: 'escanteio_curto', label: 'Escanteio Curto', desc: 'Toca curto no bico da área para batida colocada' },
  { id: 'escanteio_1_pau', label: 'Escanteio 1º Pau', desc: 'Cruzamento fechado buscando desvio no 1º pau' },
  { id: 'tabela_curva', label: 'Tabela Curva', desc: 'Passe no pivô e devolução em profundidade' },
  { id: 'ponte_aerea', label: 'Ponte Aérea', desc: 'Bola alçada no segundo pau para finalização' },
];

const TECHNIQUES: { id: ShootingStyleId; label: string }[] = [
  { id: 'colocado', label: 'Colocado' },
  { id: 'bomba', label: 'Bomba' },
  { id: 'trivela', label: 'Trivela' },
  { id: 'cavadinha', label: 'Cavadinha' },
];

const SPOT_PRESETS: { label: string; x: number; z: number }[] = [
  { label: 'Frontal (21m)', x: 21, z: 0 },
  { label: 'Meia-Lua Esq.', x: 20.5, z: -5.5 },
  { label: 'Meia-Lua Dir.', x: 20.5, z: 5.5 },
  { label: 'Longa (27m)', x: 14.5, z: -2.5 },
];

const CAMERA_MODES: { id: TrainingCameraMode; label: string }[] = [
  { id: 'taker', label: 'Cobrador' },
  { id: 'tv_box', label: 'TV Área' },
  { id: 'gk_view', label: 'Visão Goleiro' },
  { id: 'orbit', label: 'Livre 360°' },
];

function getClubWithCustomSquad(
  club: Club,
  squadOverrides: Record<string, SquadPlayerOverride>,
  customPlayer?: CustomPlayerProfile | null
): SquadPlayer[] {
  const overridden = applySquadOverrides(club.id, club.squad, squadOverrides);
  if (customPlayer && customPlayer.assignedClubId === club.id) {
    return mergeCustomPlayerIntoSquad(overridden, customPlayer);
  }
  return overridden;
}

export const TrainingHub: React.FC<TrainingHubProps> = ({
  onBack,
  customStadiums = [],
  selectedStadiumId = null,
  squadOverrides = {},
  customPlayer = null,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<TrainingEngine3D | null>(null);

  const featuredClubs = useMemo(() => {
    const priorityIds = [
      'flamengo',
      'palmeiras',
      'real_madrid',
      'barcelona',
      'man_city',
      'psg',
      'liverpool',
      'bayern',
      'sel_brasil',
      'sel_argentina',
    ];
    const prio = priorityIds.map((id) => CLUBS_BY_ID[id]).filter((c): c is Club => Boolean(c));
    const rest = CLUBS.filter((c) => !priorityIds.includes(c.id));
    return [...prio, ...rest];
  }, []);

  const [homeClubId, setHomeClubId] = useState<string>(
    () => customPlayer?.assignedClubId || CLUBS_BY_ID['flamengo']?.id || CLUBS[0].id
  );
  const [awayClubId, setAwayClubId] = useState<string>(
    () => CLUBS_BY_ID['real_madrid']?.id || CLUBS[1]?.id || CLUBS[0].id
  );
  const [homeKit, setHomeKit] = useState<KitChoice>('home');
  const [awayKit, setAwayKit] = useState<KitChoice>('away');

  const homeClub = CLUBS_BY_ID[homeClubId] ?? CLUBS[0];
  const awayClub = CLUBS_BY_ID[awayClubId] ?? CLUBS[1] ?? CLUBS[0];

  const homeSquad = useMemo(
    () => getClubWithCustomSquad(homeClub, squadOverrides, customPlayer),
    [homeClub, squadOverrides, customPlayer]
  );
  const awaySquad = useMemo(
    () => getClubWithCustomSquad(awayClub, squadOverrides, customPlayer),
    [awayClub, squadOverrides, customPlayer]
  );

  const [kickerIdx, setKickerIdx] = useState<number>(() => {
    const idx = homeSquad.findIndex((p) => p.position === 'ATA' || p.position === 'MEI');
    return idx >= 0 ? idx : Math.max(0, homeSquad.length - 1);
  });
  const kickerPlayer = homeSquad[kickerIdx] ?? homeSquad[0];

  const awayDefaultGk = useMemo(
    () => awaySquad.find((p) => p.position === 'GOL') ?? awaySquad[0],
    [awaySquad]
  );

  const [drillType, setDrillType] = useState<TrainingDrillType>('falta');
  const [routineId, setRoutineId] = useState<TacticalPlayRoutineId>('falta_ensaiada');
  const [anthemPanelOpen, setAnthemPanelOpen] = useState(false);
  const [ballSpot, setBallSpot] = useState<{ x: number; z: number }>({ x: 21, z: -2.4 });
  const [shot, setShot] = useState<TrainingShotSettings>({
    aimX: 0.58,
    aimY: 0.68,
    power: 78,
    curl: 42,
    technique: 'colocado',
  });
  const [wall, setWall] = useState<TrainingWallConfig>({
    count: 4,
    lateralOffset: 0,
    distanceMeters: 9.15,
    jumpOnShot: true,
    style: 'jogadores',
  });
  const [gk, setGk] = useState<TrainingGoalkeeperConfig>(() => ({
    player: awayDefaultGk,
    reflexes: awayDefaultGk.rating ?? 82,
    reach: 80,
    positioning: 79,
    heightCm: 189,
    diveBias: 'auto',
    style: 'equilibrado',
  }));

  const [lighting, setLighting] = useState<LightingPreset>(() => {
    const std = customStadiums.find((s) => s.id === selectedStadiumId);
    return std?.defaultLighting ?? 'night';
  });
  const [weather, setWeather] = useState<'clear' | 'rain'>(() => {
    const std = customStadiums.find((s) => s.id === selectedStadiumId);
    return std?.defaultLighting === 'heavy_rain' ? 'rain' : 'clear';
  });
  const [cameraMode, setCameraMode] = useState<TrainingCameraMode>('taker');
  const [slowMo, setSlowMo] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(true);
  const [activeTab, setActiveTab] = useState<'mira' | 'barreira' | 'goleiro' | 'jogada'>('mira');

  const [telemetry, setTelemetry] = useState<TrainingTelemetrySnapshot>({
    attempts: 0,
    goals: 0,
    saves: 0,
    posts: 0,
    misses: 0,
    lastOutcome: 'ready',
    lastOutcomeLabel: 'Clique no gol para mirar ou no campo para mover a bola',
    lastSpeedKmh: 0,
    lastSpinRpm: 0,
    activeRoutineStep: 'Aguardando comando',
  });

  const activeStadium = useMemo(
    () => customStadiums.find((s) => s.id === selectedStadiumId) ?? null,
    [customStadiums, selectedStadiumId]
  );

  // Sync GK player when awayClub changes
  useEffect(() => {
    const nextGk = awaySquad.find((p) => p.position === 'GOL') ?? awaySquad[0];
    setGk((prev) => ({
      ...prev,
      player: nextGk,
      reflexes: nextGk.rating ?? prev.reflexes,
    }));
  }, [awaySquad]);

  // Ensure kicker index remains valid when homeClub changes
  useEffect(() => {
    if (kickerIdx >= homeSquad.length) {
      const idx = homeSquad.findIndex((p) => p.position === 'ATA' || p.position === 'MEI');
      setKickerIdx(idx >= 0 ? idx : 0);
    }
  }, [homeSquad, kickerIdx]);

  // Mount Three.js TrainingEngine3D once
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new TrainingEngine3D(
      el,
      {
        homeClub,
        awayClub,
        kicker: kickerPlayer,
        homeKit,
        awayKit,
        drillType,
        routineId,
        wall,
        goalkeeper: gk,
        shot,
        lighting,
        weather,
        customStadium: activeStadium,
        ballSpot,
      },
      {
        onTelemetry: (snap) => setTelemetry(snap),
        onSpotPicked: (spot) => setBallSpot(spot),
        onAimPicked: (aim) => setShot((prev) => ({ ...prev, aimX: aim.aimX, aimY: aim.aimY })),
      }
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // Intentionally mounted cleanly; reactive state propagates via imperative setters below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeStadium]);

  useEffect(() => {
    engineRef.current?.updateShotSettings(shot);
  }, [shot]);

  useEffect(() => {
    engineRef.current?.updateBallSpot(ballSpot);
  }, [ballSpot]);

  useEffect(() => {
    engineRef.current?.updateDrillAndRoutine(drillType, routineId);
  }, [drillType, routineId]);

  useEffect(() => {
    engineRef.current?.updateWallConfig(wall);
  }, [wall]);

  useEffect(() => {
    engineRef.current?.updateGoalkeeperConfig(gk);
  }, [gk]);

  useEffect(() => {
    engineRef.current?.updateKickerAndClubs({
      homeClub,
      awayClub,
      kicker: kickerPlayer,
      homeKit,
      awayKit,
    });
  }, [homeClub, awayClub, kickerPlayer, homeKit, awayKit]);

  useEffect(() => {
    engineRef.current?.applyLighting(lighting);
  }, [lighting]);

  useEffect(() => {
    engineRef.current?.setWeather(weather);
  }, [weather]);

  useEffect(() => {
    engineRef.current?.setCameraMode(cameraMode);
  }, [cameraMode]);

  useEffect(() => {
    engineRef.current?.setSlowMo(slowMo);
  }, [slowMo]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

      if (e.code === 'Space') {
        e.preventDefault();
        engineRef.current?.triggerShot();
      } else if (e.code === 'KeyJ') {
        e.preventDefault();
        engineRef.current?.triggerTacticalRoutine();
      } else if (e.code === 'KeyR') {
        e.preventDefault();
        engineRef.current?.resetDrillPositions();
      } else if (e.code === 'Escape') {
        onBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onBack]);

  const conversionPct =
    telemetry.attempts > 0 ? Math.round((telemetry.goals / telemetry.attempts) * 100) : 0;

  const outcomeColor =
    telemetry.lastOutcome === 'goal'
      ? 'border-emerald-400/70 bg-emerald-950/90 text-emerald-200'
      : telemetry.lastOutcome === 'saved' || telemetry.lastOutcome === 'wall_blocked'
      ? 'border-amber-400/70 bg-amber-950/90 text-amber-200'
      : telemetry.lastOutcome === 'post' || telemetry.lastOutcome === 'miss'
      ? 'border-rose-400/70 bg-rose-950/90 text-rose-200'
      : 'border-white/15 bg-[#08110d]/92 text-slate-200';

  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#050907] select-none">
      {/* Isolated 3D WebGL Training Pitch */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Top Broadcast Header & Drill Selector (No backdrop-blur) */}
      <div className="pointer-events-none absolute top-3 inset-x-3 z-20 flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#09120e]/95 hover:bg-[#13241d] border border-white/15 text-xs font-bold text-slate-100 cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4 text-emerald-400" />
            Voltar
          </button>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#09120e]/95 border border-white/15">
            {DRILL_TABS.map((tab) => {
              const active = drillType === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDrillType(tab.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Live Telemetry & Session Stats */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-3 px-3 py-1.5 rounded-lg bg-[#09120e]/95 border border-white/15 text-xs font-mono-tabular">
            <div className="flex items-center gap-1.5">
              <ClubCrest club={homeClub} size={18} />
              <span className="font-bold text-white">{kickerPlayer.name}</span>
            </div>
            <span className="text-slate-600">|</span>
            <span className="text-emerald-300 font-bold">Gols: {telemetry.goals}/{telemetry.attempts}</span>
            <span className="text-amber-300 font-bold">{conversionPct}%</span>
            {telemetry.lastSpeedKmh > 0 && (
              <span className="hidden sm:inline text-sky-300 font-bold">
                {telemetry.lastSpeedKmh} km/h · {telemetry.lastSpinRpm} RPM
              </span>
            )}
            <button
              type="button"
              onClick={() => engineRef.current?.resetSessionStats()}
              title="Zerar estatísticas do treino"
              className="p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Environment Quick Controls */}
          <div className="hidden md:flex items-center gap-1 p-1 rounded-lg bg-[#09120e]/95 border border-white/15">
            {CAMERA_MODES.map((cam) => (
              <button
                key={cam.id}
                type="button"
                onClick={() => setCameraMode(cam.id)}
                className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                  cameraMode === cam.id ? 'bg-sky-500 text-slate-950 font-bold' : 'text-slate-300 hover:bg-white/10'
                }`}
              >
                <Camera className="w-3 h-3" />
                {cam.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#09120e]/95 border border-white/15">
            {LIGHTING_PRESET_OPTIONS.map((opt) => {
              const Icon =
                opt.id === 'heavy_rain'
                  ? CloudRain
                  : opt.id === 'night'
                  ? Moon
                  : opt.id === 'sunset' || opt.id === 'orange_dusk'
                  ? Sunset
                  : Sun;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setLighting(opt.id);
                    if (opt.id === 'heavy_rain') setWeather('rain');
                  }}
                  title={opt.label}
                  className={`flex items-center gap-1 px-1.5 py-1 rounded text-[10px] font-semibold cursor-pointer whitespace-nowrap ${
                    lighting === opt.id ? 'bg-amber-400 text-slate-950 font-bold' : 'text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-3 h-3 shrink-0" />
                  <span className="hidden xl:inline">{opt.shortLabel}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setWeather((w) => (w === 'clear' ? 'rain' : 'clear'))}
              title="Alternar Chuva"
              className={`p-1.5 rounded cursor-pointer ${
                weather === 'rain' ? 'bg-sky-400 text-slate-950' : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              <CloudRain className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setSlowMo((s) => !s)}
              title="Câmera Lenta (Slow-Mo)"
              className={`px-2 py-1 rounded text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                slowMo ? 'bg-violet-500 text-white' : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              0.4x
            </button>
            <button
              type="button"
              onClick={() => setAnthemPanelOpen((v) => !v)}
              title="Abrir Painel de Áudio Imersivo (Hinos Oficiais)"
              className={`flex items-center gap-1 px-2 py-1 rounded text-[11px] font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                anthemPanelOpen
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-emerald-300 hover:bg-emerald-500/20'
              }`}
            >
              <Music className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Hinos 3D</span>
            </button>
          </div>
        </div>
      </div>

      {/* Floating Immersive Club Anthem Audio Panel (Training 3D) */}
      {anthemPanelOpen && (
        <div className="fixed top-16 right-4 z-30 pointer-events-auto">
          <ImmersiveAnthemPanel
            homeClub={homeClub}
            awayClub={awayClub}
            contextLabel={`Treino 3D · ${activeStadium?.name || homeClub.stadium}`}
            variant="floating"
            onClose={() => setAnthemPanelOpen(false)}
          />
        </div>
      )}

      {/* Live Feedback Status Pill */}
      <div className="pointer-events-none fixed top-16 inset-x-0 z-10 flex justify-center px-4">
        <div className={`px-4 py-1.5 rounded-lg border text-xs font-bold shadow-lg ${outcomeColor}`}>
          {telemetry.lastOutcomeLabel}
          {drillType === 'jogada_tatica' && telemetry.activeRoutineStep && (
            <span className="ml-2 text-amber-300 font-semibold">· {telemetry.activeRoutineStep}</span>
          )}
        </div>
      </div>

      {/* Bottom Action Controls + Collapsible Tactical Drawer */}
      <div className="pointer-events-none fixed bottom-3 inset-x-3 z-20 flex flex-col items-center gap-2">
        {/* Primary Kick / Routine Action Bar */}
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2 px-3 py-2 rounded-xl bg-[#08110d]/95 border border-white/15 shadow-2xl">
          {drillType === 'jogada_tatica' && (
            <button
              type="button"
              onClick={() => engineRef.current?.triggerTacticalRoutine()}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-xs cursor-pointer whitespace-nowrap shrink-0"
            >
              <Zap className="w-4 h-4" />
              Executar Jogada (J)
            </button>
          )}

          <button
            type="button"
            onClick={() => engineRef.current?.triggerShot()}
            className="flex items-center gap-1.5 px-5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer whitespace-nowrap shrink-0"
          >
            <Play className="w-4 h-4 fill-current" />
            {drillType === 'penalti'
              ? 'Bater Pênalti (Espaço)'
              : drillType === 'jogada_tatica'
              ? 'Finalizar Direto (Espaço)'
              : 'Bater Falta (Espaço)'}
          </button>

          <button
            type="button"
            onClick={() => engineRef.current?.resetDrillPositions()}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-slate-100 font-semibold text-xs cursor-pointer whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reposicionar (R)
          </button>

          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-amber-200 font-bold text-xs cursor-pointer whitespace-nowrap shrink-0"
          >
            <Sliders className="w-3.5 h-3.5" />
            Configurar
            {drawerOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Collapsible Single Bottom Drawer */}
        {drawerOpen && (
          <div className="pointer-events-auto w-full max-w-5xl rounded-xl bg-[#07100c]/96 border border-white/15 shadow-2xl overflow-hidden">
            {/* Drawer Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-white/10 bg-[#0b1611]">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['mira', Crosshair, 'Mira, Força & Curva'],
                    ['barreira', Shield, 'Barreira'],
                    ['goleiro', Users, 'Goleiro Customizável'],
                    ['jogada', Sparkles, 'Clubes, Cobrador & Jogadas'],
                  ] as const
                ).map(([id, Icon, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                      activeTab === id
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {label}
                  </button>
                ))}
              </div>
              <span className="hidden lg:inline text-[11px] text-slate-400">
                Dica: clique no gol para mirar ou no gramado para posicionar a falta
              </span>
            </div>

            {/* Tab Content */}
            <div className="p-3.5 max-h-[34vh] overflow-y-auto">
              {activeTab === 'mira' && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
                  {/* Interactive 2D Goal Face Aim Box */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-300">
                      <span>Alvo no Gol (Clique para Mirar)</span>
                      <span className="font-mono-tabular text-emerald-300">
                        X:{shot.aimX.toFixed(2)} Y:{shot.aimY.toFixed(2)}
                      </span>
                    </div>
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
                        const ny = 1 - (e.clientY - rect.top) / rect.height;
                        setShot((prev) => ({
                          ...prev,
                          aimX: Number(Math.max(-1, Math.min(1, nx)).toFixed(2)),
                          aimY: Number(Math.max(0, Math.min(1, ny)).toFixed(2)),
                        }));
                      }}
                      className="relative h-24 w-full rounded-lg bg-[#0d1f17] border-2 border-white/60 cursor-crosshair overflow-hidden"
                    >
                      <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-white/15" />
                      <div className="absolute inset-y-0 left-1/2 border-l border-dashed border-white/15" />
                      <div
                        className="absolute w-4 h-4 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-400 border-2 border-white shadow"
                        style={{
                          left: `${((shot.aimX + 1) / 2) * 100}%`,
                          top: `${(1 - shot.aimY) * 100}%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* Power & Curve Sliders */}
                  <div className="space-y-2.5">
                    <div>
                      <div className="flex justify-between text-xs font-semibold text-slate-200 mb-1">
                        <span>Força do Chute</span>
                        <span className="font-mono-tabular text-amber-300">{shot.power}%</span>
                      </div>
                      <input
                        type="range"
                        min={25}
                        max={100}
                        value={shot.power}
                        onChange={(e) => setShot((p) => ({ ...p, power: Number(e.target.value) }))}
                        className="w-full accent-emerald-400 cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs font-semibold text-slate-200 mb-1">
                        <span>Efeito / Curva Magnus</span>
                        <span className="font-mono-tabular text-sky-300">
                          {shot.curl > 0 ? `+${shot.curl} Dir` : shot.curl < 0 ? `${shot.curl} Esq` : '0 Reto'}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={-100}
                        max={100}
                        value={shot.curl}
                        onChange={(e) => setShot((p) => ({ ...p, curl: Number(e.target.value) }))}
                        className="w-full accent-sky-400 cursor-pointer"
                      />
                    </div>
                  </div>

                  {/* Technique + Free Kick Distance Presets */}
                  <div className="space-y-2.5">
                    <div>
                      <div className="text-[11px] font-bold text-slate-300 mb-1">Tipo de Batida</div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {TECHNIQUES.map((tech) => (
                          <button
                            key={tech.id}
                            type="button"
                            onClick={() => setShot((p) => ({ ...p, technique: tech.id }))}
                            className={`px-2.5 py-1.5 rounded text-xs font-bold cursor-pointer whitespace-nowrap ${
                              shot.technique === tech.id
                                ? 'bg-amber-400 text-slate-950'
                                : 'bg-white/8 text-slate-200 hover:bg-white/15'
                            }`}
                          >
                            {tech.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {drillType === 'falta' && (
                      <div>
                        <div className="text-[11px] font-bold text-slate-300 mb-1">Posição da Falta</div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {SPOT_PRESETS.map((sp) => (
                            <button
                              key={sp.label}
                              type="button"
                              onClick={() => setBallSpot({ x: sp.x, z: sp.z })}
                              className="px-2 py-1 rounded bg-white/8 hover:bg-white/15 text-[11px] font-semibold text-slate-200 cursor-pointer whitespace-nowrap"
                            >
                              {sp.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'barreira' && (
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-start">
                  <div>
                    <div className="flex justify-between text-xs font-semibold text-slate-200 mb-1">
                      <span>Jogadores na Barreira</span>
                      <span className="font-mono-tabular text-emerald-300">{wall.count}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={6}
                      step={1}
                      value={wall.count}
                      onChange={(e) => setWall((p) => ({ ...p, count: Number(e.target.value) }))}
                      className="w-full accent-emerald-400 cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-semibold text-slate-200 mb-1">
                      <span>Distância da Barreira</span>
                      <span className="font-mono-tabular text-amber-300">{wall.distanceMeters.toFixed(2)}m</span>
                    </div>
                    <input
                      type="range"
                      min={7.5}
                      max={11}
                      step={0.15}
                      value={wall.distanceMeters}
                      onChange={(e) => setWall((p) => ({ ...p, distanceMeters: Number(e.target.value) }))}
                      className="w-full accent-amber-400 cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-semibold text-slate-200 mb-1">
                      <span>Deslocamento Lateral</span>
                      <span className="font-mono-tabular text-sky-300">{wall.lateralOffset.toFixed(1)}m</span>
                    </div>
                    <input
                      type="range"
                      min={-3}
                      max={3}
                      step={0.2}
                      value={wall.lateralOffset}
                      onChange={(e) => setWall((p) => ({ ...p, lateralOffset: Number(e.target.value) }))}
                      className="w-full accent-sky-400 cursor-pointer"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex gap-1.5">
                      {(
                        [
                          ['jogadores', 'Jogadores Reais'],
                          ['bonecos', 'Bonecos'],
                        ] as const
                      ).map(([st, lbl]) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setWall((p) => ({ ...p, style: st }))}
                          className={`flex-1 px-2.5 py-1.5 rounded text-xs font-bold cursor-pointer whitespace-nowrap ${
                            wall.style === st ? 'bg-emerald-500 text-slate-950' : 'bg-white/8 text-slate-200'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                    <label className="flex items-center gap-2 text-xs font-semibold text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={wall.jumpOnShot}
                        onChange={(e) => setWall((p) => ({ ...p, jumpOnShot: e.target.checked }))}
                        className="accent-emerald-400"
                      />
                      Barreira salta no momento do chute
                    </label>
                  </div>
                </div>
              )}

              {activeTab === 'goleiro' && (
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-start">
                  <div>
                    <div className="flex justify-between text-xs font-semibold text-slate-200 mb-1">
                      <span>Reflexos</span>
                      <span className="font-mono-tabular text-emerald-300">{gk.reflexes}</span>
                    </div>
                    <input
                      type="range"
                      min={30}
                      max={99}
                      value={gk.reflexes}
                      onChange={(e) => setGk((p) => ({ ...p, reflexes: Number(e.target.value) }))}
                      className="w-full accent-emerald-400 cursor-pointer"
                    />
                    <div className="flex justify-between text-xs font-semibold text-slate-200 mt-2 mb-1">
                      <span>Envergadura / Alcance</span>
                      <span className="font-mono-tabular text-sky-300">{gk.reach}</span>
                    </div>
                    <input
                      type="range"
                      min={30}
                      max={99}
                      value={gk.reach}
                      onChange={(e) => setGk((p) => ({ ...p, reach: Number(e.target.value) }))}
                      className="w-full accent-sky-400 cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-semibold text-slate-200 mb-1">
                      <span>Posicionamento</span>
                      <span className="font-mono-tabular text-amber-300">{gk.positioning}</span>
                    </div>
                    <input
                      type="range"
                      min={30}
                      max={99}
                      value={gk.positioning}
                      onChange={(e) => setGk((p) => ({ ...p, positioning: Number(e.target.value) }))}
                      className="w-full accent-amber-400 cursor-pointer"
                    />
                    <div className="flex justify-between text-xs font-semibold text-slate-200 mt-2 mb-1">
                      <span>Altura do Goleiro</span>
                      <span className="font-mono-tabular text-slate-200">{gk.heightCm} cm</span>
                    </div>
                    <input
                      type="range"
                      min={175}
                      max={204}
                      value={gk.heightCm}
                      onChange={(e) => setGk((p) => ({ ...p, heightCm: Number(e.target.value) }))}
                      className="w-full accent-emerald-400 cursor-pointer"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold text-slate-300">Tendência de Salto</div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          ['auto', 'Automático'],
                          ['esquerda', 'Esquerda'],
                          ['centro', 'Centro'],
                          ['direita', 'Direita'],
                        ] as [GoalkeeperDiveBias, string][]
                      ).map(([id, lbl]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setGk((p) => ({ ...p, diveBias: id }))}
                          className={`px-2 py-1.5 rounded text-xs font-bold cursor-pointer ${
                            gk.diveBias === id ? 'bg-sky-500 text-slate-950' : 'bg-white/8 text-slate-200'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold text-slate-300">Estilo do Goleiro</div>
                    <div className="flex flex-col gap-1.5">
                      {(
                        [
                          ['equilibrado', 'Equilibrado'],
                          ['catador_cantos', 'Catador de Cantos'],
                          ['goleiro_linha', 'Goleiro Adiantado'],
                        ] as [GoalkeeperSaveStyle, string][]
                      ).map(([id, lbl]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setGk((p) => ({ ...p, style: id }))}
                          className={`px-2.5 py-1.5 rounded text-xs font-bold text-left cursor-pointer ${
                            gk.style === id ? 'bg-amber-400 text-slate-950' : 'bg-white/8 text-slate-200'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'jogada' && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
                  <div className="space-y-2">
                    <label className="block text-[11px] font-bold text-slate-300">
                      Clube Cobrador &amp; Uniforme
                    </label>
                    <div className="flex gap-2">
                      <select
                        value={homeClubId}
                        onChange={(e) => setHomeClubId(e.target.value)}
                        className="flex-1 px-2.5 py-1.5 rounded bg-[#0c1a14] border border-white/15 text-xs text-white"
                      >
                        {featuredClubs.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      <select
                        value={homeKit}
                        onChange={(e) => setHomeKit(e.target.value as KitChoice)}
                        className="px-2 py-1.5 rounded bg-[#0c1a14] border border-white/15 text-xs text-white"
                      >
                        <option value="home">Titular</option>
                        <option value="away">Reserva</option>
                        <option value="third">3º Kit</option>
                      </select>
                    </div>

                    <label className="block text-[11px] font-bold text-slate-300 pt-1">
                      Batedor
                    </label>
                    <select
                      value={kickerIdx}
                      onChange={(e) => setKickerIdx(Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 rounded bg-[#0c1a14] border border-white/15 text-xs text-white"
                    >
                      {homeSquad.map((p, idx) => (
                        <option key={`${p.number}-${p.name}-${idx}`} value={idx}>
                          #{p.number} {p.name} ({p.position} · OVR {p.rating})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-[11px] font-bold text-slate-300">
                      Clube Defensor (Goleiro &amp; Barreira)
                    </label>
                    <div className="flex gap-2">
                      <select
                        value={awayClubId}
                        onChange={(e) => setAwayClubId(e.target.value)}
                        className="flex-1 px-2.5 py-1.5 rounded bg-[#0c1a14] border border-white/15 text-xs text-white"
                      >
                        {featuredClubs.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                      <select
                        value={awayKit}
                        onChange={(e) => setAwayKit(e.target.value as KitChoice)}
                        className="px-2 py-1.5 rounded bg-[#0c1a14] border border-white/15 text-xs text-white"
                      >
                        <option value="away">Reserva</option>
                        <option value="home">Titular</option>
                        <option value="third">3º Kit</option>
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-300">
                      <Target className="w-3.5 h-3.5 text-sky-400" />
                      <span>Rotina de Jogada Ensaiada</span>
                    </div>
                    <div className="grid grid-cols-1 gap-1">
                      {ROUTINES.map((r) => (
                        <button
                          key={r.id}
                          type="button"
                          onClick={() => {
                            setDrillType('jogada_tatica');
                            setRoutineId(r.id);
                          }}
                          className={`px-2.5 py-1.5 rounded text-left text-xs cursor-pointer transition-colors ${
                            drillType === 'jogada_tatica' && routineId === r.id
                              ? 'bg-sky-500 text-slate-950 font-extrabold'
                              : 'bg-white/8 text-slate-200 hover:bg-white/15'
                          }`}
                        >
                          <div className="font-bold">{r.label}</div>
                          <div className="text-[10px] opacity-80">{r.desc}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

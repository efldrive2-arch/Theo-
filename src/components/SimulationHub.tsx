import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Cpu,
  FastForward,
  Gauge,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Shirt,
  Sliders,
  Trophy,
  Tv,
  Zap,
} from 'lucide-react';
import {
  ALL_COUNTRY_OPTIONS,
  CLUBS,
  CLUBS_BY_ID,
  COMPETITIONS,
  COMPETITIONS_BY_ID,
  applyMatchResultToSeason,
  createSeasonState,
  getTeamCountryKey,
  groupTeamsByCountry,
  simulateScore,
} from '../data/brazilianFootball';
import { DEFAULT_SUBSTITUTION_PLAN, DEFAULT_TACTICS, formatClubDivisionLabel, mergeCustomPlayerIntoSquad } from '../data/careerUtils';
import { BROADCAST_PROFILES } from '../data/clubCulture';
import {
  BroadcastStyle,
  Club,
  Competition,
  CompetitionSeasonState,
  CustomPlayerProfile,
  CustomStadiumConfig,
  FormationId,
  KitChoice,
  LightingPreset,
  MatchConfig,
  SquadPlayer,
  SubstitutionStrategy,
  TacticalMentality,
} from '../types/football';
import { ClubCrest } from './ClubCrest';
import { KitPreviewSvg } from './KitPreviewSvg';
import { PlayerAvatarPhoto } from './PlayerAvatarPhoto';
import { PostMatchSummary } from './PostMatchSummary';

interface SimulationHubProps {
  customPlayer: CustomPlayerProfile | null;
  customStadiums: CustomStadiumConfig[];
  selectedStadiumId: string | null;
  seasonStates: Record<string, CompetitionSeasonState>;
  onUpdateSeasonState: (competitionId: string, next: CompetitionSeasonState) => void;
  onStartMatch: (config: MatchConfig) => void;
  onBack: () => void;
}

type SimTab = 'live_3d' | 'tactical_panel' | 'season_sim';

interface TacticalEvent {
  id: string;
  minute: number;
  team: 'home' | 'away';
  type: 'goal' | 'yellow' | 'red' | 'save' | 'sub' | 'chance';
  text: string;
}

interface TacticalSimState {
  running: boolean;
  finished: boolean;
  minute: number;
  speed: 1 | 4;
  homeGoals: number;
  awayGoals: number;
  homeShots: number;
  awayShots: number;
  homeOnTarget: number;
  awayOnTarget: number;
  homeXg: number;
  awayXg: number;
  homePossession: number;
  homeSubs: number;
  awaySubs: number;
  events: TacticalEvent[];
}

const MENTALITY_OPTIONS: { id: TacticalMentality; label: string }[] = [
  { id: 'defensive', label: 'Defensiva' },
  { id: 'balanced', label: 'Equilibrada' },
  { id: 'attacking', label: 'Ofensiva' },
  { id: 'high_press', label: 'Pressão Total' },
];

const SUB_STRATEGY_OPTIONS: { id: SubstitutionStrategy; label: string; desc: string }[] = [
  { id: 'balanced', label: 'Equilibrada', desc: 'Troca os mais cansados posição por posição após os 58 min.' },
  { id: 'preserve_stamina', label: 'Poupar Fôlego', desc: 'Substitui cedo qualquer jogador abaixo de 68% de energia.' },
  { id: 'aggressive_attack', label: 'Ofensiva', desc: 'Prioriza entrada de atacantes e meias ofensivos.' },
  { id: 'protect_lead', label: 'Segurar Placar', desc: 'Reforça zaga e volantes quando está vencendo.' },
  { id: 'manual_only', label: 'Manual', desc: 'Apenas você decide as mexidas pelo painel de Subs.' },
];

const KIT_LABELS: { id: KitChoice; label: string }[] = [
  { id: 'home', label: 'Titular' },
  { id: 'away', label: 'Reserva' },
  { id: 'third', label: 'Alternativo' },
];

function pickClubAttacker(club: Club): SquadPlayer {
  const pool = club.squad.filter((p) => p.position === 'ATA' || p.position === 'MEI');
  const arr = pool.length > 0 ? pool : club.squad.slice(1);
  return arr[Math.floor(Math.random() * arr.length)] ?? club.squad[0];
}

function pickClubAssister(club: Club, scorer: SquadPlayer): SquadPlayer | null {
  const pool = club.squad.filter((p) => p.position !== 'GOL' && p.name !== scorer.name);
  if (pool.length === 0) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}

export const SimulationHub: React.FC<SimulationHubProps> = ({
  customPlayer,
  customStadiums,
  selectedStadiumId,
  seasonStates,
  onUpdateSeasonState,
  onStartMatch,
  onBack,
}) => {
  const [tab, setTab] = useState<SimTab>('live_3d');

  // Shared match setup for Live 3D Simulation & Tactical Minute-by-Minute Panel
  const [homeCountryFilter, setHomeCountryFilter] = useState<string>('Todos');
  const [awayCountryFilter, setAwayCountryFilter] = useState<string>('Todos');
  const [homeId, setHomeId] = useState(customPlayer?.assignedClubId ?? 'flamengo');
  const [awayId, setAwayId] = useState('palmeiras');
  const [homeKit, setHomeKit] = useState<KitChoice>('home');
  const [awayKit, setAwayKit] = useState<KitChoice>('home');
  const [broadcastStyle, setBroadcastStyle] = useState<BroadcastStyle>('premiere');
  const [lighting, setLighting] = useState<LightingPreset>('night');
  const [formation, setFormation] = useState<FormationId>('4-3-3');
  const [mentality, setMentality] = useState<TacticalMentality>('balanced');
  const [subStrategy, setSubStrategy] = useState<SubstitutionStrategy>('balanced');
  const [simSpeed, setSimSpeed] = useState<1 | 2 | 4>(2);
  const [halfDuration, setHalfDuration] = useState(75);
  const [stadiumId, setStadiumId] = useState<string>(selectedStadiumId || '');

  const homeClub = CLUBS_BY_ID[homeId] ?? CLUBS[0];
  const awayClub = CLUBS_BY_ID[awayId] ?? CLUBS[1];

  const homeTeamGroups = useMemo(() => {
    const list =
      homeCountryFilter === 'Todos'
        ? CLUBS
        : CLUBS.filter((c) => getTeamCountryKey(c) === homeCountryFilter);
    return groupTeamsByCountry(list);
  }, [homeCountryFilter]);

  const awayTeamGroups = useMemo(() => {
    const list =
      awayCountryFilter === 'Todos'
        ? CLUBS
        : CLUBS.filter((c) => getTeamCountryKey(c) === awayCountryFilter);
    return groupTeamsByCountry(list);
  }, [awayCountryFilter]);

  // Tactical Minute-by-Minute Simulator State
  const createInitialTacticalSim = (): TacticalSimState => {
    const ratingDiff = homeClub.rating.ovr + 2 - awayClub.rating.ovr;
    const basePoss = Math.max(36, Math.min(64, Math.round(50 + ratingDiff * 0.9)));
    return {
      running: false,
      finished: false,
      minute: 0,
      speed: 1,
      homeGoals: 0,
      awayGoals: 0,
      homeShots: 0,
      awayShots: 0,
      homeOnTarget: 0,
      awayOnTarget: 0,
      homeXg: 0,
      awayXg: 0,
      homePossession: basePoss,
      homeSubs: 0,
      awaySubs: 0,
      events: [],
    };
  };

  const [tacticalSim, setTacticalSim] = useState<TacticalSimState>(createInitialTacticalSim);
  const [showTacticalReport, setShowTacticalReport] = useState(false);
  const mentalityRef = useRef(mentality);
  mentalityRef.current = mentality;
  const subStrategyRef = useRef(subStrategy);
  subStrategyRef.current = subStrategy;

  useEffect(() => {
    setTacticalSim(createInitialTacticalSim());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [homeId, awayId]);

  const advanceOneMinute = (prev: TacticalSimState): TacticalSimState => {
    if (prev.finished || prev.minute >= 90) {
      return { ...prev, running: false, finished: true, minute: 90 };
    }

    const nextMin = prev.minute + 1;
    const m = mentalityRef.current;
    const homeAttackMod = m === 'attacking' ? 1.18 : m === 'high_press' ? 1.24 : m === 'defensive' ? 0.84 : 1.0;
    const awayAttackMod = m === 'attacking' ? 1.12 : m === 'high_press' ? 1.18 : m === 'defensive' ? 0.82 : 1.0;

    const homeStrength = (homeClub.rating.att * 0.55 + homeClub.rating.mid * 0.45 + 2) * homeAttackMod;
    const awayStrength = (awayClub.rating.att * 0.55 + awayClub.rating.mid * 0.45) * awayAttackMod;

    let {
      homeGoals,
      awayGoals,
      homeShots,
      awayShots,
      homeOnTarget,
      awayOnTarget,
      homeXg,
      awayXg,
      homePossession,
      homeSubs,
      awaySubs,
      events,
    } = prev;

    const newEvents: TacticalEvent[] = [];

    // Shot & Goal resolution per minute
    const homeChanceProb = Math.min(0.24, Math.max(0.06, 0.12 * (homeStrength / Math.max(60, awayClub.rating.def))));
    const awayChanceProb = Math.min(0.22, Math.max(0.05, 0.105 * (awayStrength / Math.max(60, homeClub.rating.def))));

    if (Math.random() < homeChanceProb) {
      homeShots++;
      const xg = 0.06 + Math.random() * 0.24;
      homeXg = Math.round((homeXg + xg) * 100) / 100;
      const onTarget = Math.random() < 0.48;
      if (onTarget) {
        homeOnTarget++;
        const goalProb = 0.24 + (homeClub.rating.att - awayClub.rating.def) * 0.008;
        if (Math.random() < goalProb) {
          homeGoals++;
          const scorer = pickClubAttacker(homeClub);
          const assist = Math.random() < 0.65 ? pickClubAssister(homeClub, scorer) : null;
          newEvents.push({
            id: `ev-${nextMin}-hg-${Math.random()}`,
            minute: nextMin,
            team: 'home',
            type: 'goal',
            text: `GOL DO ${homeClub.shortName}! ${scorer.name} (#${scorer.number}) manda para as redes${assist ? ` após passe de ${assist.name}` : ''}!`,
          });
        } else {
          const gk = awayClub.squad[0];
          newEvents.push({
            id: `ev-${nextMin}-hs-${Math.random()}`,
            minute: nextMin,
            team: 'home',
            type: 'save',
            text: `Grande defesa de ${gk?.name ?? 'goleiro'} (${awayClub.shortName}) evitando o gol!`,
          });
        }
      }
    }

    if (Math.random() < awayChanceProb) {
      awayShots++;
      const xg = 0.05 + Math.random() * 0.22;
      awayXg = Math.round((awayXg + xg) * 100) / 100;
      const onTarget = Math.random() < 0.45;
      if (onTarget) {
        awayOnTarget++;
        const goalProb = 0.22 + (awayClub.rating.att - homeClub.rating.def) * 0.008;
        if (Math.random() < goalProb) {
          awayGoals++;
          const scorer = pickClubAttacker(awayClub);
          const assist = Math.random() < 0.65 ? pickClubAssister(awayClub, scorer) : null;
          newEvents.push({
            id: `ev-${nextMin}-ag-${Math.random()}`,
            minute: nextMin,
            team: 'away',
            type: 'goal',
            text: `GOL DO ${awayClub.shortName}! ${scorer.name} (#${scorer.number}) marca${assist ? ` com assistência de ${assist.name}` : ''}!`,
          });
        } else {
          const gk = homeClub.squad[0];
          newEvents.push({
            id: `ev-${nextMin}-as-${Math.random()}`,
            minute: nextMin,
            team: 'away',
            type: 'save',
            text: `Defesaça de ${gk?.name ?? 'goleiro'} (${homeClub.shortName})!`,
          });
        }
      }
    }

    // Yellow/Red card chance
    if (Math.random() < 0.042) {
      const side: 'home' | 'away' = Math.random() < 0.5 ? 'home' : 'away';
      const c = side === 'home' ? homeClub : awayClub;
      const player = c.squad[1 + Math.floor(Math.random() * Math.max(1, c.squad.length - 1))];
      const isRed = Math.random() < 0.06;
      newEvents.push({
        id: `ev-${nextMin}-crd-${Math.random()}`,
        minute: nextMin,
        team: side,
        type: isRed ? 'red' : 'yellow',
        text: `${isRed ? 'Cartão Vermelho' : 'Cartão Amarelo'} para ${player?.name ?? 'jogador'} (${c.shortName}).`,
      });
    }

    // Automatic tactical substitutions
    if (subStrategyRef.current !== 'manual_only' && nextMin >= 58 && nextMin <= 84 && homeSubs < 5 && Math.random() < 0.14) {
      const outP = homeClub.squad[1 + Math.floor(Math.random() * Math.min(10, homeClub.squad.length - 1))];
      homeSubs++;
      newEvents.push({
        id: `ev-${nextMin}-hsub-${Math.random()}`,
        minute: nextMin,
        team: 'home',
        type: 'sub',
        text: `Substituição no ${homeClub.shortName}: sai ${outP?.name ?? 'titular'} para entrada de sangue novo (${subStrategyRef.current === 'aggressive_attack' ? 'ataque' : 'tática'}).`,
      });
    }
    if (nextMin >= 60 && nextMin <= 85 && awaySubs < 4 && Math.random() < 0.12) {
      const outP = awayClub.squad[1 + Math.floor(Math.random() * Math.min(10, awayClub.squad.length - 1))];
      awaySubs++;
      newEvents.push({
        id: `ev-${nextMin}-asub-${Math.random()}`,
        minute: nextMin,
        team: 'away',
        type: 'sub',
        text: `Mexida no ${awayClub.shortName}: ${outP?.name ?? 'titular'} deixa o campo cansado.`,
      });
    }

    const possShift = m === 'high_press' ? 1 : m === 'defensive' ? -1 : 0;
    const rawPoss = Math.round(
      50 + ((homeStrength - awayStrength) / 4.5) + possShift * 3 + (Math.random() - 0.5) * 4
    );
    homePossession = Math.max(32, Math.min(68, Math.round(homePossession * 0.85 + rawPoss * 0.15)));

    const finished = nextMin >= 90;
    return {
      ...prev,
      minute: nextMin,
      running: finished ? false : prev.running,
      finished,
      homeGoals,
      awayGoals,
      homeShots,
      awayShots,
      homeOnTarget,
      awayOnTarget,
      homeXg,
      awayXg,
      homePossession,
      homeSubs,
      awaySubs,
      events: newEvents.length > 0 ? [...newEvents, ...events] : events,
    };
  };

  useEffect(() => {
    if (tab !== 'tactical_panel' || !tacticalSim.running || tacticalSim.finished) return;
    const intervalMs = tacticalSim.speed === 4 ? 110 : 420;
    const timer = window.setInterval(() => {
      setTacticalSim((prev) => advanceOneMinute(prev));
    }, intervalMs);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, tacticalSim.running, tacticalSim.finished, tacticalSim.speed, homeId, awayId]);

  const handleInstantTacticalResult = () => {
    let state = createInitialTacticalSim();
    state.running = true;
    while (!state.finished && state.minute < 90) {
      state = advanceOneMinute(state);
    }
    setTacticalSim(state);
  };

  const handleLaunchLive3DSim = () => {
    const customStd = customStadiums.find((s) => s.id === stadiumId) ?? null;
    const customHomeSquad =
      customPlayer && customPlayer.assignedClubId === homeClub.id
        ? mergeCustomPlayerIntoSquad(homeClub.squad, customPlayer)
        : undefined;

    const isSelectionMatch = Boolean(homeClub.isNationalTeam || awayClub.isNationalTeam);
    onStartMatch({
      homeClub,
      awayClub,
      competition: isSelectionMatch
        ? (COMPETITIONS_BY_ID['copa_do_mundo_2026'] ?? COMPETITIONS[0])
        : (COMPETITIONS_BY_ID['brasileirao_a'] ?? COMPETITIONS[0]),
      lighting,
      halfDurationSeconds: halfDuration,
      homeTactics: {
        ...DEFAULT_TACTICS,
        formation,
        mentality,
        substitutionPlan: {
          ...DEFAULT_SUBSTITUTION_PLAN,
          strategy: subStrategy,
          fatigueThreshold: subStrategy === 'preserve_stamina' ? 68 : 62,
          minSubMinute: subStrategy === 'preserve_stamina' ? 52 : 58,
        },
      },
      homeKit,
      awayKit,
      broadcastStyle,
      enableCeremony: true,
      customHomeSquad,
      userSide: 'home',
      simulationMode: true,
      simSpeed,
      customStadium: customStd,
      sourceMode: 'simulation',
    });
  };

  // ==================== SEASON SIMULATOR TAB ====================
  const [simCompId, setSimCompId] = useState<string>('brasileirao_a');
  const activeComp: Competition = COMPETITIONS_BY_ID[simCompId] ?? COMPETITIONS[0];
  const compSeason = useMemo(
    () => seasonStates[activeComp.id] ?? createSeasonState(activeComp, activeComp.clubIds[0]),
    [seasonStates, activeComp]
  );

  const simulateSingleRound = (season: CompetitionSeasonState, comp: Competition): CompetitionSeasonState => {
    if (season.championId) return season;
    const f = season.fixtures.find((fx) => fx.round === season.currentRound && !fx.played);
    if (!f) return season;
    const h = CLUBS_BY_ID[f.homeId];
    const a = CLUBS_BY_ID[f.awayId];
    if (!h || !a) return season;
    const [hg, ag] = simulateScore(h, a, comp.format === 'league');
    return applyMatchResultToSeason(season, comp, f.id, hg, ag);
  };

  const handleSimSeasonRound = () => {
    onUpdateSeasonState(activeComp.id, simulateSingleRound(compSeason, activeComp));
  };

  const handleSimFullSeason = () => {
    let curr = compSeason;
    let safety = 0;
    while (!curr.championId && safety < 80) {
      const next = simulateSingleRound(curr, activeComp);
      if (next === curr) break;
      curr = next;
      safety++;
    }
    onUpdateSeasonState(activeComp.id, curr);
  };

  return (
    <div className="min-h-screen bg-[#070b0e] text-slate-100 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Voltar
            </button>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                Central Tática &amp; IA · Futebol Brasileiro
              </div>
              <h1 className="font-display font-extrabold text-3xl text-white">
                Modo Simulação
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                ['live_3d', Cpu, 'Simulação ao Vivo 3D'],
                ['tactical_panel', Gauge, 'Minuto a Minuto (Painel)'],
                ['season_sim', Trophy, 'Simular Campeonatos'],
              ] as const
            ).map(([id, Icon, label]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  tab === id
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-[#0d1519] border border-white/10 text-slate-300 hover:bg-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* TAB 1 & TAB 2 Club + Tactics Configuration */}
        {tab !== 'season_sim' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left: Club Selection & Kits */}
            <div className="lg:col-span-7 bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display font-bold text-xl text-white">
                  Confronto &amp; Uniformes Oficiais
                </h2>
                <span className="text-xs text-emerald-400 font-semibold">{CLUBS.length} Times · Por País &amp; Copa do Mundo</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Home */}
                <div className="p-4 rounded-xl bg-[#080e11] border border-white/10 space-y-3">
                  <div className="text-xs font-bold text-emerald-400 uppercase">Mandante (Seu Comando)</div>
                  <div className="flex items-center gap-3">
                    <ClubCrest club={homeClub} size={44} />
                    <div className="min-w-0">
                      <div className="font-display font-bold text-lg text-white truncate">{homeClub.name}</div>
                      <div className="text-[11px] text-slate-400">
                        {homeClub.isNationalTeam ? 'Seleção · Copa do Mundo' : (homeClub.countryName ?? homeClub.state)} · ATQ {homeClub.rating.att} · DEF {homeClub.rating.def} · OVR {homeClub.rating.ovr}
                      </div>
                    </div>
                  </div>
                  <select
                    aria-label="País do mandante"
                    value={homeCountryFilter}
                    onChange={(e) => {
                      const next = e.target.value;
                      setHomeCountryFilter(next);
                      if (next !== 'Todos') {
                        const first = CLUBS.find((c) => getTeamCountryKey(c) === next);
                        if (first) setHomeId(first.id);
                      }
                    }}
                    className="w-full px-3 py-1.5 rounded-lg bg-[#0d1519] border border-emerald-500/30 text-[11px] font-semibold text-emerald-300"
                  >
                    <option value="Todos">País / Seleção: Todos ({ALL_COUNTRY_OPTIONS.length})</option>
                    {ALL_COUNTRY_OPTIONS.map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        {opt.label} ({opt.count})
                      </option>
                    ))}
                  </select>
                  <select
                    value={homeId}
                    onChange={(e) => setHomeId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#0d1519] border border-white/15 text-xs text-white"
                  >
                    {homeTeamGroups.map((grp) => (
                      <optgroup key={grp.key} label={grp.label}>
                        {grp.teams.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} ({c.isNationalTeam ? c.continent : (c.leagueName ?? c.state)} · {formatClubDivisionLabel(c)}) · {c.rating.ovr}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  <div className="grid grid-cols-3 gap-1.5">
                    {KIT_LABELS.map((k) => (
                      <button
                        key={k.id}
                        onClick={() => setHomeKit(k.id)}
                        className={`py-1.5 rounded-lg flex flex-col items-center gap-1 border cursor-pointer ${
                          homeKit === k.id
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 font-bold'
                            : 'bg-[#0d1519] border-white/10 text-slate-300'
                        }`}
                      >
                        <KitPreviewSvg club={homeClub} kitChoice={k.id} size="sm" />
                        <span className="text-[10px]">{k.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Away */}
                <div className="p-4 rounded-xl bg-[#080e11] border border-white/10 space-y-3">
                  <div className="text-xs font-bold text-amber-400 uppercase">Visitante</div>
                  <div className="flex items-center gap-3">
                    <ClubCrest club={awayClub} size={44} />
                    <div className="min-w-0">
                      <div className="font-display font-bold text-lg text-white truncate">{awayClub.name}</div>
                      <div className="text-[11px] text-slate-400">
                        {awayClub.isNationalTeam ? 'Seleção · Copa do Mundo' : (awayClub.countryName ?? awayClub.state)} · ATQ {awayClub.rating.att} · DEF {awayClub.rating.def} · OVR {awayClub.rating.ovr}
                      </div>
                    </div>
                  </div>
                  <select
                    aria-label="País do visitante"
                    value={awayCountryFilter}
                    onChange={(e) => {
                      const next = e.target.value;
                      setAwayCountryFilter(next);
                      if (next !== 'Todos') {
                        const first = CLUBS.find((c) => getTeamCountryKey(c) === next);
                        if (first) setAwayId(first.id);
                      }
                    }}
                    className="w-full px-3 py-1.5 rounded-lg bg-[#0d1519] border border-amber-400/30 text-[11px] font-semibold text-amber-300"
                  >
                    <option value="Todos">País / Seleção: Todos ({ALL_COUNTRY_OPTIONS.length})</option>
                    {ALL_COUNTRY_OPTIONS.map((opt) => (
                      <option key={opt.key} value={opt.key}>
                        {opt.label} ({opt.count})
                      </option>
                    ))}
                  </select>
                  <select
                    value={awayId}
                    onChange={(e) => setAwayId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#0d1519] border border-white/15 text-xs text-white"
                  >
                    {awayTeamGroups.map((grp) => (
                      <optgroup key={grp.key} label={grp.label}>
                        {grp.teams.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} ({c.isNationalTeam ? c.continent : (c.leagueName ?? c.state)} · {formatClubDivisionLabel(c)}) · {c.rating.ovr}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                  <div className="grid grid-cols-3 gap-1.5">
                    {KIT_LABELS.map((k) => (
                      <button
                        key={k.id}
                        onClick={() => setAwayKit(k.id)}
                        className={`py-1.5 rounded-lg flex flex-col items-center gap-1 border cursor-pointer ${
                          awayKit === k.id
                            ? 'bg-amber-400/20 border-amber-400 text-amber-300 font-bold'
                            : 'bg-[#0d1519] border-white/10 text-slate-300'
                        }`}
                      >
                        <KitPreviewSvg club={awayClub} kitChoice={k.id} size="sm" />
                        <span className="text-[10px]">{k.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Lineup Highlights */}
              <div className="p-3.5 rounded-xl bg-[#080e11] border border-white/10">
                <div className="text-[11px] font-bold uppercase text-slate-400 mb-2">
                  Principais Nomes em Campo · {homeClub.shortName}
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {[homeClub.squad[0], homeClub.squad[2], homeClub.squad[7], homeClub.squad[8], homeClub.squad[10]]
                    .filter(Boolean)
                    .map((p) => (
                      <div key={p.id ?? p.number} className="flex flex-col items-center text-center min-w-0">
                        <PlayerAvatarPhoto
                          name={p.name}
                          clubName={homeClub.name}
                          number={p.number}
                          primaryColor={homeClub.colors.primary}
                          size="sm"
                        />
                        <span className="text-[11px] font-semibold text-white truncate w-full mt-1">
                          {p.name.split(' ').slice(-1)[0]}
                        </span>
                        <span className="text-[10px] text-amber-400 font-mono-tabular">
                          {p.position} · {p.rating}
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            </div>

            {/* Right: Coaching Strategy & Simulation Controls */}
            <div className="lg:col-span-5 bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-amber-400" />
                <h2 className="font-display font-bold text-xl text-white">Prancheta do Técnico</h2>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 uppercase mb-1.5">Formação Tática</label>
                <div className="grid grid-cols-5 gap-1.5">
                  {(['4-3-3', '4-4-2', '4-2-3-1', '3-5-2', '5-3-2'] as FormationId[]).map((f) => (
                    <button
                      key={f}
                      onClick={() => setFormation(f)}
                      className={`py-2 rounded-lg font-mono-tabular text-xs font-bold cursor-pointer ${
                        formation === f
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-[#080e11] border border-white/10 text-slate-300'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 uppercase mb-1.5">Postura da Equipe</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {MENTALITY_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      onClick={() => setMentality(opt.id)}
                      className={`py-2 px-2 rounded-lg text-[11px] font-bold cursor-pointer ${
                        mentality === opt.id
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-[#080e11] border border-white/10 text-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 uppercase mb-1.5">
                  Lógica Automática de Substituições
                </label>
                <select
                  value={subStrategy}
                  onChange={(e) => setSubStrategy(e.target.value as SubstitutionStrategy)}
                  className="w-full px-3 py-2 rounded-lg bg-[#080e11] border border-white/15 text-xs text-white"
                >
                  {SUB_STRATEGY_OPTIONS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label} — {s.desc}
                    </option>
                  ))}
                </select>
              </div>

              {tab === 'live_3d' && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-400 uppercase mb-1 flex items-center gap-1">
                        <Tv className="w-3 h-3 text-amber-400" /> Transmissão
                      </label>
                      <select
                        value={broadcastStyle}
                        onChange={(e) => setBroadcastStyle(e.target.value as BroadcastStyle)}
                        className="w-full px-2.5 py-2 rounded-lg bg-[#080e11] border border-white/15 text-xs text-white"
                      >
                        {Object.values(BROADCAST_PROFILES).map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.badgeText}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 uppercase mb-1 flex items-center gap-1">
                        <Building2 className="w-3 h-3 text-rose-400" /> Estádio
                      </label>
                      <select
                        value={stadiumId}
                        onChange={(e) => setStadiumId(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-lg bg-[#080e11] border border-white/15 text-xs text-white"
                      >
                        <option value="">{homeClub.stadium}</option>
                        {customStadiums.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-400 uppercase mb-1 flex items-center gap-1">
                        <Gauge className="w-3 h-3 text-emerald-400" /> Velocidade Inicial
                      </label>
                      <div className="grid grid-cols-3 gap-1.5">
                        {([1, 2, 4] as const).map((spd) => (
                          <button
                            key={spd}
                            onClick={() => setSimSpeed(spd)}
                            className={`py-2 rounded-lg font-mono-tabular text-xs font-bold cursor-pointer ${
                              simSpeed === spd
                                ? 'bg-emerald-500 text-slate-950'
                                : 'bg-[#080e11] border border-white/10 text-slate-300'
                            }`}
                          >
                            {spd}x
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] text-slate-400 uppercase mb-1 flex items-center gap-1">
                        <Shirt className="w-3 h-3 text-sky-400" /> Clima / Luz
                      </label>
                      <select
                        value={lighting}
                        onChange={(e) => setLighting(e.target.value as LightingPreset)}
                        className="w-full px-2.5 py-2 rounded-lg bg-[#080e11] border border-white/15 text-xs text-white"
                      >
                        <option value="night">Noite (Refletores)</option>
                        <option value="sunset">Fim de Tarde</option>
                        <option value="day">Dia Ensolarado</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 uppercase mb-1">Duração por Tempo</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[60, 75, 110].map((sec) => (
                        <button
                          key={sec}
                          onClick={() => setHalfDuration(sec)}
                          className={`py-1.5 rounded-lg font-mono-tabular text-xs font-bold cursor-pointer ${
                            halfDuration === sec
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-[#080e11] border border-white/10 text-slate-300'
                          }`}
                        >
                          {sec}s
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    onClick={handleLaunchLive3DSim}
                    className="w-full py-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-lg"
                  >
                    <Cpu className="w-4 h-4" />
                    Assistir &amp; Comandar Simulação 3D ({simSpeed}x)
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {/* TAB 2 Live Minute-by-Minute Panel */}
        {tab === 'tactical_panel' && (
          <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-5">
            {/* Scoreboard Header */}
            <div className="flex flex-wrap items-center justify-between gap-4 bg-[#080e11] border border-white/10 rounded-xl p-4">
              <div className="flex items-center gap-3 min-w-[160px]">
                <ClubCrest club={homeClub} size={46} />
                <div>
                  <div className="font-display font-extrabold text-xl text-white">{homeClub.shortName}</div>
                  <div className="text-[11px] text-slate-400">{homeClub.name}</div>
                </div>
              </div>

              <div className="text-center">
                <div className="text-[11px] font-bold uppercase text-emerald-400 mb-1">
                  {tacticalSim.finished
                    ? 'Fim de Jogo'
                    : tacticalSim.minute === 0
                    ? 'Pré-Jogo'
                    : `${tacticalSim.minute}' · Em Andamento`}
                </div>
                <div className="font-mono-tabular font-extrabold text-4xl text-amber-400">
                  {tacticalSim.homeGoals} - {tacticalSim.awayGoals}
                </div>
                <div className="text-[10px] text-slate-400 mt-0.5">{homeClub.stadium}</div>
              </div>

              <div className="flex items-center gap-3 text-right min-w-[160px] justify-end">
                <div>
                  <div className="font-display font-extrabold text-xl text-white">{awayClub.shortName}</div>
                  <div className="text-[11px] text-slate-400">{awayClub.name}</div>
                </div>
                <ClubCrest club={awayClub} size={46} />
              </div>
            </div>

            {/* Playback Controls */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                {!tacticalSim.finished && (
                  <button
                    onClick={() =>
                      setTacticalSim((prev) => ({ ...prev, running: !prev.running }))
                    }
                    className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer"
                  >
                    {tacticalSim.running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    {tacticalSim.running
                      ? 'Pausar'
                      : tacticalSim.minute === 0
                      ? 'Iniciar Simulação'
                      : 'Continuar'}
                  </button>
                )}

                <button
                  onClick={() =>
                    setTacticalSim((prev) => ({ ...prev, speed: prev.speed === 1 ? 4 : 1 }))
                  }
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold cursor-pointer ${
                    tacticalSim.speed === 4
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-white/10 text-slate-200'
                  }`}
                >
                  <FastForward className="w-3.5 h-3.5" />
                  Velocidade {tacticalSim.speed}x
                </button>

                {!tacticalSim.finished && (
                  <button
                    onClick={handleInstantTacticalResult}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/35 text-sky-300 text-xs font-bold cursor-pointer"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    Resultado Imediato
                  </button>
                )}

                {tacticalSim.finished && (
                  <button
                    onClick={() => setShowTacticalReport(true)}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer"
                  >
                    Resumo &amp; Mapa de Calor
                  </button>
                )}

                <button
                  onClick={() => {
                    setShowTacticalReport(false);
                    setTacticalSim(createInitialTacticalSim());
                  }}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/8 hover:bg-white/15 text-slate-200 text-xs font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reiniciar Partida
                </button>
              </div>

              <div className="text-xs text-slate-400">
                Substituições feitas: <strong className="text-white">{homeClub.shortName} {tacticalSim.homeSubs}/5</strong> ·{' '}
                <strong className="text-white">{awayClub.shortName} {tacticalSim.awaySubs}/4</strong>
              </div>
            </div>

            {/* Stats + Feed Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-5 bg-[#080e11] border border-white/10 rounded-xl p-4 space-y-3 text-xs">
                <div className="font-bold uppercase tracking-wider text-slate-400">Estatísticas ao Vivo</div>
                {[
                  {
                    label: 'Posse de Bola',
                    h: `${tacticalSim.homePossession}%`,
                    a: `${100 - tacticalSim.homePossession}%`,
                    pct: tacticalSim.homePossession,
                  },
                  {
                    label: 'Finalizações',
                    h: tacticalSim.homeShots,
                    a: tacticalSim.awayShots,
                    pct:
                      tacticalSim.homeShots + tacticalSim.awayShots === 0
                        ? 50
                        : (tacticalSim.homeShots / (tacticalSim.homeShots + tacticalSim.awayShots)) * 100,
                  },
                  {
                    label: 'Chutes no Gol',
                    h: tacticalSim.homeOnTarget,
                    a: tacticalSim.awayOnTarget,
                    pct:
                      tacticalSim.homeOnTarget + tacticalSim.awayOnTarget === 0
                        ? 50
                        : (tacticalSim.homeOnTarget / (tacticalSim.homeOnTarget + tacticalSim.awayOnTarget)) * 100,
                  },
                  {
                    label: 'Gols Esperados (xG)',
                    h: tacticalSim.homeXg.toFixed(2),
                    a: tacticalSim.awayXg.toFixed(2),
                    pct:
                      tacticalSim.homeXg + tacticalSim.awayXg === 0
                        ? 50
                        : (tacticalSim.homeXg / (tacticalSim.homeXg + tacticalSim.awayXg)) * 100,
                  },
                ].map((stat) => (
                  <div key={stat.label} className="space-y-1">
                    <div className="flex justify-between font-mono-tabular">
                      <span className="font-bold text-emerald-300">{stat.h}</span>
                      <span className="text-slate-400 font-sans">{stat.label}</span>
                      <span className="font-bold text-amber-300">{stat.a}</span>
                    </div>
                    <div className="h-1.5 rounded bg-amber-500/30 overflow-hidden">
                      <div className="h-full bg-emerald-400 transition-all" style={{ width: `${stat.pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>

              <div className="lg:col-span-7 bg-[#080e11] border border-white/10 rounded-xl p-4">
                <div className="font-bold uppercase tracking-wider text-slate-400 text-xs mb-3">
                  Lance a Lance em Tempo Real
                </div>
                {tacticalSim.events.length === 0 ? (
                  <p className="text-xs text-slate-500 py-8 text-center">
                    Clique em &ldquo;Iniciar Simulação&rdquo; ou &ldquo;Resultado Imediato&rdquo; para acompanhar os lances da partida.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {tacticalSim.events.map((ev) => (
                      <div
                        key={ev.id}
                        className={`flex items-start gap-2.5 p-2 rounded-lg border text-xs ${
                          ev.type === 'goal'
                            ? 'bg-amber-500/15 border-amber-400/40 text-amber-100'
                            : ev.type === 'red'
                            ? 'bg-rose-500/15 border-rose-400/40 text-rose-200'
                            : 'bg-[#0d1519] border-white/10 text-slate-200'
                        }`}
                      >
                        <span className="font-mono-tabular font-extrabold text-emerald-400 w-8 shrink-0">
                          {ev.minute}&apos;
                        </span>
                        <span>{ev.text}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {showTacticalReport && tacticalSim.finished && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
                <PostMatchSummary
                  homeClub={homeClub}
                  awayClub={awayClub}
                  homeGoals={tacticalSim.homeGoals}
                  awayGoals={tacticalSim.awayGoals}
                  stats={{
                    homeGoals: tacticalSim.homeGoals,
                    awayGoals: tacticalSim.awayGoals,
                    homeShots: tacticalSim.homeShots,
                    awayShots: tacticalSim.awayShots,
                    homeShotsOnTarget: tacticalSim.homeOnTarget,
                    awayShotsOnTarget: tacticalSim.awayOnTarget,
                    homePossession: tacticalSim.homePossession,
                    awayPossession: 100 - tacticalSim.homePossession,
                    homePasses: Math.round(tacticalSim.homePossession * 7.2),
                    awayPasses: Math.round((100 - tacticalSim.homePossession) * 7.2),
                    homeTackles: 11 + (tacticalSim.homeGoals % 5),
                    awayTackles: 10 + (tacticalSim.awayGoals % 5),
                    homeSaves: Math.max(0, tacticalSim.awayOnTarget - tacticalSim.awayGoals),
                    awaySaves: Math.max(0, tacticalSim.homeOnTarget - tacticalSim.homeGoals),
                  }}
                  competitionName="Simulação Tática · Mundial 26"
                  stadiumName={homeClub.stadium}
                  userSide="home"
                  primaryActionLabel="Fechar Relatório"
                  onPrimaryAction={() => setShowTacticalReport(false)}
                />
              </div>
            )}
          </div>
        )}

        {/* TAB 3 Season / Competition Simulator */}
        {tab === 'season_sim' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-4">
              <h2 className="font-display font-bold text-xl text-white">Simulador de Campeonatos</h2>
              <div>
                <label className="block text-[11px] text-slate-400 uppercase mb-1">Competição</label>
                <select
                  value={simCompId}
                  onChange={(e) => setSimCompId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg bg-[#080e11] border border-white/15 text-xs text-white"
                >
                  <optgroup label="Copa do Mundo & Seleções">
                    {COMPETITIONS.filter((c) =>
                      ['copa_do_mundo_2026', 'copa_america_selecoes', 'eurocopa_selecoes'].includes(c.id)
                    ).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} (Seleções · {c.clubIds.length})
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Campeonatos Brasileiros">
                    {COMPETITIONS.filter((c) => c.category === 'nacional').map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} (Brasil)
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Ligas por País & Mundiais de Clubes">
                    {COMPETITIONS.filter(
                      (c) =>
                        c.category === 'internacional' &&
                        !['copa_do_mundo_2026', 'copa_america_selecoes', 'eurocopa_selecoes'].includes(c.id)
                    ).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.countryName ?? c.continent ?? 'Mundial'})
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Estaduais do Brasil">
                    {COMPETITIONS.filter((c) => c.category === 'estadual').map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.stateCode} · {c.divisionBadge || `${c.stateDivisionLevel ?? 1}ª Div.`})
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>

              <div className="p-3.5 rounded-xl bg-[#080e11] border border-white/10 text-xs space-y-1">
                <div className="font-bold text-white">{activeComp.name}</div>
                <div className="text-slate-400">{activeComp.description}</div>
                <div className="font-mono-tabular text-emerald-400 font-bold pt-1">
                  {compSeason.championId
                    ? `Campeão: ${CLUBS_BY_ID[compSeason.championId]?.name ?? compSeason.championId}`
                    : `Rodada ${compSeason.currentRound} de ${compSeason.totalRounds}`}
                </div>
              </div>

              <div className="space-y-2">
                <button
                  disabled={Boolean(compSeason.championId)}
                  onClick={handleSimSeasonRound}
                  className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Simular Rodada {compSeason.currentRound}
                </button>

                <button
                  disabled={Boolean(compSeason.championId)}
                  onClick={handleSimFullSeason}
                  className="w-full py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-40"
                >
                  <FastForward className="w-3.5 h-3.5" />
                  Simular Temporada Completa até o Campeão
                </button>

                <button
                  onClick={() =>
                    onUpdateSeasonState(
                      activeComp.id,
                      createSeasonState(activeComp, activeComp.clubIds[0])
                    )
                  }
                  className="w-full py-2 rounded-lg bg-white/8 hover:bg-white/15 text-slate-200 font-semibold text-xs cursor-pointer"
                >
                  Reiniciar Edição
                </button>
              </div>
            </div>

            <div className="lg:col-span-8 bg-[#0d1519] border border-white/10 rounded-xl p-5">
              {compSeason.championId && (
                <div className="mb-4 p-4 rounded-xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Trophy className="w-8 h-8 text-amber-400" />
                    <div>
                      <div className="text-[10px] font-bold uppercase text-amber-300">Campeão Simulado</div>
                      <div className="font-display font-extrabold text-2xl text-white">
                        {CLUBS_BY_ID[compSeason.championId]?.name}
                      </div>
                    </div>
                  </div>
                  <ClubCrest club={CLUBS_BY_ID[compSeason.championId]} size={48} />
                </div>
              )}

              <div className="overflow-x-auto max-h-[520px] overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="bg-[#080e11] text-slate-400 sticky top-0">
                    <tr>
                      <th className="py-2 px-2 text-left">#</th>
                      <th className="py-2 px-2 text-left">Clube</th>
                      <th className="py-2 px-2 text-right">J</th>
                      <th className="py-2 px-2 text-right">V</th>
                      <th className="py-2 px-2 text-right">E</th>
                      <th className="py-2 px-2 text-right">D</th>
                      <th className="py-2 px-2 text-right">SG</th>
                      <th className="py-2 px-2 text-right text-amber-400">Pts</th>
                    </tr>
                  </thead>
                  <tbody>
                    {compSeason.standings.map((row, idx) => {
                      const c = CLUBS_BY_ID[row.clubId];
                      return (
                        <tr key={row.clubId} className="border-t border-white/5 text-slate-200">
                          <td className="py-2 px-2 font-mono-tabular font-bold text-slate-400">{idx + 1}</td>
                          <td className="py-2 px-2">
                            <div className="flex items-center gap-2">
                              {c && <ClubCrest club={c} size={20} />}
                              <span className="font-semibold text-white">{c?.name ?? row.clubId}</span>
                            </div>
                          </td>
                          <td className="py-2 px-2 text-right font-mono-tabular">{row.played}</td>
                          <td className="py-2 px-2 text-right font-mono-tabular">{row.won}</td>
                          <td className="py-2 px-2 text-right font-mono-tabular">{row.drawn}</td>
                          <td className="py-2 px-2 text-right font-mono-tabular">{row.lost}</td>
                          <td className="py-2 px-2 text-right font-mono-tabular">{row.gd}</td>
                          <td className="py-2 px-2 text-right font-mono-tabular font-extrabold text-amber-400">
                            {row.points}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

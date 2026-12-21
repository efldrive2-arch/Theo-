import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Building2,
  CloudRain,
  Cpu,
  FastForward,
  Globe,
  Landmark,
  MapPin,
  Moon,
  Play,
  RefreshCw,
  Search,
  Shirt,
  Sun,
  Sunset,
  Swords,
  Target,
  Trophy,
  Tv,
  Users,
  X,
} from 'lucide-react';
import {
  ALL_COUNTRY_OPTIONS,
  CLUBS,
  CLUBS_BY_ID,
  COMPETITIONS,
  COMPETITIONS_BY_ID,
  NATIONAL_TEAMS,
  SELECOES_COUNTRY_KEY,
  applyMatchResultToSeason,
  createSeasonState,
  getTeamCountryKey,
  groupTeamsByCountry,
  simulateScore,
} from '../data/brazilianFootball';
import { DEFAULT_TACTICS, formatClubDivisionLabel, mergeCustomPlayerIntoSquad } from '../data/careerUtils';
import { BROADCAST_PROFILES, getClubKitColors } from '../data/clubCulture';
import { LIGHTING_PRESET_OPTIONS } from '../data/customCrestKitUtils';
import { useLanguage } from '../data/i18n';
import {
  BrazilianRegion,
  BroadcastStyle,
  CareerState,
  ChampionshipWinnerRecord,
  Club,
  Competition,
  CompetitionSeasonState,
  CustomPlayerProfile,
  CustomStadiumConfig,
  FormationId,
  KitChoice,
  LightingPreset,
  MatchConfig,
  PlayerCareerState,
  TrophyTier,
} from '../types/football';
import { AwardCeremonyModal } from './AwardCeremonyModal';
import { ClubCrest } from './ClubCrest';
import {
  KnockoutSetPieceTrainingModal,
  shouldAutoPromptKnockoutTraining,
} from './KnockoutSetPieceTrainingModal';
import { KitPreviewSvg } from './KitPreviewSvg';
import { PlayerAvatarPhoto } from './PlayerAvatarPhoto';
import { SeasonLeadersPanel } from './SeasonLeadersPanel';
import { Trophy3DViewer } from './Trophy3DViewer';

type HubTabId =
  | 'quick'
  | 'copa_mundo'
  | 'internacionais'
  | 'estaduais'
  | 'nacionais'
  | 'artilheiros'
  | 'champions';

interface ChampionshipsHubProps {
  initialTab?: HubTabId;
  customPlayer: CustomPlayerProfile | null;
  customStadiums: CustomStadiumConfig[];
  selectedStadiumId: string | null;
  seasonStates: Record<string, CompetitionSeasonState>;
  championshipWinners?: ChampionshipWinnerRecord[];
  career?: CareerState | null;
  playerCareer?: PlayerCareerState | null;
  onUpdateSeasonState: (competitionId: string, next: CompetitionSeasonState) => void;
  onStartMatch: (config: MatchConfig) => void;
  onOpenMuseum?: (clubId?: string) => void;
  onBack: () => void;
}

const REGIONS: ('Todos' | BrazilianRegion)[] = ['Todos', 'Sudeste', 'Sul', 'Nordeste', 'Centro-Oeste', 'Norte'];

const KIT_LABELS: { id: KitChoice; label: string }[] = [
  { id: 'home', label: '1º Titular' },
  { id: 'away', label: '2º Reserva' },
  { id: 'third', label: '3º Alternativo' },
];

export const ChampionshipsHub: React.FC<ChampionshipsHubProps> = ({
  initialTab = 'internacionais',
  customPlayer,
  customStadiums,
  selectedStadiumId,
  seasonStates,
  championshipWinners = [],
  career = null,
  playerCareer = null,
  onUpdateSeasonState,
  onStartMatch,
  onOpenMuseum,
  onBack,
}) => {
  const { t } = useLanguage();
  const [tab, setTab] = useState<HubTabId>(initialTab);
  const [regionFilter, setRegionFilter] = useState<'Todos' | BrazilianRegion>('Todos');
  const [stateDivFilter, setStateDivFilter] = useState<'all' | 1 | 2 | 3>('all');
  const [nationalDivFilter, setNationalDivFilter] = useState<
    'Todos' | 'A' | 'B' | 'C' | 'D' | 'sem_divisao' | 'internacional' | 'selecoes'
  >('Todos');
  const [homeCountryFilter, setHomeCountryFilter] = useState<string>('Todos');
  const [awayCountryFilter, setAwayCountryFilter] = useState<string>('Todos');
  const [intlCountryFilter, setIntlCountryFilter] = useState<string>('Todos');
  const [search, setSearch] = useState('');

  // Quick match setup
  const [homeId, setHomeId] = useState(customPlayer?.assignedClubId ?? 'flamengo');
  const [awayId, setAwayId] = useState('palmeiras');
  const [homeKit, setHomeKit] = useState<KitChoice>('home');
  const [awayKit, setAwayKit] = useState<KitChoice>('home');
  const [broadcastStyle, setBroadcastStyle] = useState<BroadcastStyle>('premiere');
  const [lighting, setLighting] = useState<LightingPreset>(() => {
    const std = customStadiums.find((s) => s.id === (selectedStadiumId || ''));
    return std?.defaultLighting ?? 'night';
  });
  const [halfDuration, setHalfDuration] = useState(75);
  const [quickFormation, setQuickFormation] = useState<FormationId>('4-3-3');
  const [quickStadiumId, setQuickStadiumId] = useState<string>(selectedStadiumId || '');

  // Selected competition detail & squad inspector
  const [openCompId, setOpenCompId] = useState<string | null>(null);
  const [compViewTab, setCompViewTab] = useState<'tabela' | 'chaveamento' | 'artilheiros'>('tabela');
  const [inspectSquadClub, setInspectSquadClub] = useState<Club | null>(null);
  const [ceremonyData, setCeremonyData] = useState<{
    championClub: Club;
    competitionName: string;
    shortCompetition: string;
    year: number;
    tier: TrophyTier;
  } | null>(null);
  const [setPieceTraining, setSetPieceTraining] = useState<{
    userClub: Club;
    opponentClub: Club;
    competitionName: string;
    roundLabel: string;
    launchMatchAfter: boolean;
    showAutoPromptToggle: boolean;
    pendingLaunch?: () => void;
  } | null>(null);

  const formatDivisionBadge = (c: Club) => {
    if (c.isNationalTeam) return 'Seleção Nacional · FIFA';
    const base = formatClubDivisionLabel(c);
    const est = !c.isWorldClub && c.stateDivision && c.stateDivision > 1 ? ` · Est. ${c.stateDivision}ª Div.` : '';
    return `${base}${est}`;
  };

  const quickFilteredClubs = useMemo(() => {
    if (nationalDivFilter === 'Todos') return CLUBS;
    if (nationalDivFilter === 'selecoes') return CLUBS.filter((c) => c.isNationalTeam);
    if (nationalDivFilter === 'internacional') return CLUBS.filter((c) => c.isWorldClub && !c.isNationalTeam);
    return CLUBS.filter((c) => !c.isWorldClub && (c.nationalDivision ?? 'A') === nationalDivFilter);
  }, [nationalDivFilter]);

  const homeCountryGroups = useMemo(() => {
    const pool =
      homeCountryFilter === 'Todos'
        ? quickFilteredClubs
        : quickFilteredClubs.filter((c) => getTeamCountryKey(c) === homeCountryFilter);
    return groupTeamsByCountry(pool);
  }, [quickFilteredClubs, homeCountryFilter]);

  const awayCountryGroups = useMemo(() => {
    const pool =
      awayCountryFilter === 'Todos'
        ? quickFilteredClubs
        : quickFilteredClubs.filter((c) => getTeamCountryKey(c) === awayCountryFilter);
    return groupTeamsByCountry(pool);
  }, [quickFilteredClubs, awayCountryFilter]);

  const estaduais = useMemo(() => {
    const q = search.trim().toLowerCase();
    return COMPETITIONS.filter((c) => {
      if (c.category !== 'estadual') return false;
      if (regionFilter !== 'Todos' && c.region !== regionFilter) return false;
      if (stateDivFilter !== 'all' && (c.stateDivisionLevel ?? 1) !== stateDivFilter) return false;
      if (q) {
        return (
          c.name.toLowerCase().includes(q) ||
          (c.stateName?.toLowerCase().includes(q) ?? false) ||
          (c.stateCode?.toLowerCase().includes(q) ?? false) ||
          (c.divisionBadge?.toLowerCase().includes(q) ?? false)
        );
      }
      return true;
    });
  }, [regionFilter, stateDivFilter, search]);

  const nacionais = useMemo(() => COMPETITIONS.filter((c) => c.category === 'nacional'), []);
  const worldCupCompetitions = useMemo(
    () =>
      COMPETITIONS.filter((c) =>
        ['copa_do_mundo_2026', 'copa_america_selecoes', 'eurocopa_selecoes'].includes(c.id)
      ),
    []
  );
  const internacionais = useMemo(() => COMPETITIONS.filter((c) => c.category === 'internacional'), []);

  const intlCountriesList = useMemo(() => {
    const names = Array.from(
      new Set(internacionais.map((c) => c.countryName || c.continent || 'Mundial'))
    );
    return ['Todos', ...names];
  }, [internacionais]);

  const filteredInternacionais = useMemo(() => {
    if (intlCountryFilter === 'Todos') return internacionais;
    return internacionais.filter(
      (c) => (c.countryName || c.continent || 'Mundial') === intlCountryFilter
    );
  }, [internacionais, intlCountryFilter]);

  const homeClub = CLUBS_BY_ID[homeId] ?? CLUBS[0];
  const awayClub = CLUBS_BY_ID[awayId] ?? CLUBS[1];

  const handleLaunchQuickMatch = () => {
    const customStd = customStadiums.find((s) => s.id === quickStadiumId) ?? null;
    const customSquad =
      customPlayer && customPlayer.assignedClubId === homeClub.id
        ? mergeCustomPlayerIntoSquad(homeClub.squad, customPlayer)
        : undefined;
    const isNationalMatch = Boolean(homeClub.isNationalTeam || awayClub.isNationalTeam);

    onStartMatch({
      homeClub,
      awayClub,
      competition: isNationalMatch
        ? COMPETITIONS_BY_ID['copa_do_mundo_2026'] ?? COMPETITIONS_BY_ID['brasileirao_a']
        : COMPETITIONS_BY_ID['brasileirao_a'],
      lighting,
      halfDurationSeconds: halfDuration,
      homeTactics: { ...DEFAULT_TACTICS, formation: quickFormation },
      homeKit,
      awayKit,
      broadcastStyle,
      enableCeremony: true,
      customHomeSquad: customSquad,
      customStadium: customStd,
      sourceMode: 'quick',
    });
  };

  // Squad Inspector Modal
  const renderSquadModal = () => {
    if (!inspectSquadClub) return null;
    return (
      <div className="fixed inset-0 z-40 bg-black/75 flex items-center justify-center p-4">
        <div className="w-full max-w-3xl rounded-xl bg-[#0c1519] border border-white/15 p-5 max-h-[88vh] flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3 mb-4">
            <div className="flex items-center gap-3">
              <ClubCrest club={inspectSquadClub} size={42} />
              <div>
                <h3 className="font-display font-extrabold text-2xl text-white">
                  Elenco Oficial · {inspectSquadClub.name}
                </h3>
                <p className="text-xs text-slate-400">
                  Estádio: {inspectSquadClub.stadium} ({inspectSquadClub.capacity.toLocaleString('pt-BR')} lugares) · OVR {inspectSquadClub.rating.ovr}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#080e11] border border-white/10">
                <KitPreviewSvg club={inspectSquadClub} kitChoice="home" size="sm" />
                <KitPreviewSvg club={inspectSquadClub} kitChoice="away" size="sm" />
              </div>
              <button
                onClick={() => setInspectSquadClub(null)}
                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 overflow-y-auto pr-1">
            {inspectSquadClub.squad.map((p, i) => (
              <div
                key={`${p.number}-${p.name}-${i}`}
                className="flex items-center justify-between p-2.5 rounded-lg bg-[#080e11] border border-white/10"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <PlayerAvatarPhoto
                    name={p.name}
                    clubName={inspectSquadClub.name}
                    number={p.number}
                    primaryColor={inspectSquadClub.colors.primary}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">{p.name}</div>
                    <div className="text-[11px] text-slate-400">
                      {p.position} · VEL {p.pace} · FIN {p.shooting} · PAS {p.passing}
                    </div>
                  </div>
                </div>
                <span className="font-mono-tabular font-extrabold text-sm text-amber-400 ml-2">
                  {p.rating}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  // Competition Detail Screen
  if (openCompId && COMPETITIONS_BY_ID[openCompId]) {
    const comp: Competition = COMPETITIONS_BY_ID[openCompId];
    const season = seasonStates[comp.id] ?? createSeasonState(comp, comp.clubIds[0]);
    const userClub = CLUBS_BY_ID[season.userClubId] ?? CLUBS_BY_ID[comp.clubIds[0]];

    const nextUserFixture = season.fixtures.find(
      (f) =>
        f.round === season.currentRound &&
        !f.played &&
        (f.homeId === userClub.id || f.awayId === userClub.id)
    );

    const handleChangeUserClub = (cid: string) => {
      onUpdateSeasonState(comp.id, createSeasonState(comp, cid));
    };

    const handlePlayFixture = (simulationMode = false) => {
      if (!nextUserFixture) return;
      if (!seasonStates[comp.id]) {
        onUpdateSeasonState(comp.id, season);
      }
      const h = CLUBS_BY_ID[nextUserFixture.homeId];
      const a = CLUBS_BY_ID[nextUserFixture.awayId];
      if (!h || !a) return;
      const customStd = customStadiums.find((s) => s.id === selectedStadiumId) ?? null;
      const isHome = h.id === userClub.id;
      const customSquad =
        customPlayer && customPlayer.assignedClubId === userClub.id
          ? mergeCustomPlayerIntoSquad(userClub.squad, customPlayer)
          : undefined;

      onStartMatch({
        homeClub: h,
        awayClub: a,
        competition: comp,
        lighting: 'night',
        halfDurationSeconds: 75,
        fixtureId: nextUserFixture.id,
        isKnockout: comp.format === 'knockout',
        homeKit: isHome ? homeKit : 'home',
        awayKit: !isHome ? homeKit : 'away',
        broadcastStyle,
        enableCeremony: true,
        customHomeSquad: isHome ? customSquad : undefined,
        customAwaySquad: !isHome ? customSquad : undefined,
        userSide: isHome ? 'home' : 'away',
        simulationMode,
        simSpeed: simulationMode ? 2 : 1,
        customStadium: isHome ? customStd : null,
        sourceMode: 'competition',
      });
    };

    const resolveCompTier = (c: Competition): TrophyTier =>
      c.category === 'internacional'
        ? c.id.includes('world') || c.id.includes('intercontinental') || c.id.includes('copa_do_mundo')
          ? 'mundial'
          : 'continental'
        : c.category === 'estadual'
        ? 'estadual'
        : 'nacional';

    const handleSimulateRound = () => {
      if (season.championId) return;
      const targetFixture =
        nextUserFixture ?? season.fixtures.find((f) => f.round === season.currentRound && !f.played);
      if (!targetFixture) return;
      const h = CLUBS_BY_ID[targetFixture.homeId];
      const a = CLUBS_BY_ID[targetFixture.awayId];
      if (!h || !a) return;
      const [hg, ag] = simulateScore(h, a, comp.format === 'league');
      const next = applyMatchResultToSeason(season, comp, targetFixture.id, hg, ag);
      onUpdateSeasonState(comp.id, next);
      if (next.championId && CLUBS_BY_ID[next.championId]) {
        setCeremonyData({
          championClub: CLUBS_BY_ID[next.championId],
          competitionName: comp.name,
          shortCompetition: comp.shortName,
          year: 2026 + championshipWinners.filter((w) => w.competitionId === comp.id).length,
          tier: resolveCompTier(comp),
        });
      }
    };

    const handleSimulateUntilChampion = () => {
      if (season.championId) return;
      let curr = season;
      let guard = 0;
      while (!curr.championId && guard < 80) {
        guard += 1;
        const fix = curr.fixtures.find((f) => f.round === curr.currentRound && !f.played);
        if (!fix) break;
        const h = CLUBS_BY_ID[fix.homeId];
        const a = CLUBS_BY_ID[fix.awayId];
        if (!h || !a) break;
        const [hg, ag] = simulateScore(h, a, comp.format === 'league');
        curr = applyMatchResultToSeason(curr, comp, fix.id, hg, ag);
      }
      onUpdateSeasonState(comp.id, curr);
      if (curr.championId && CLUBS_BY_ID[curr.championId]) {
        setCeremonyData({
          championClub: CLUBS_BY_ID[curr.championId],
          competitionName: comp.name,
          shortCompetition: comp.shortName,
          year: 2026 + championshipWinners.filter((w) => w.competitionId === comp.id).length,
          tier: resolveCompTier(comp),
        });
      }
    };

    const groupedKnockoutRounds = Array.from(new Set(season.fixtures.map((f) => f.round))).sort(
      (a, b) => a - b
    );

    return (
      <div className="min-h-screen bg-[#070b0e] text-slate-100 p-6">
        {renderSquadModal()}
        <div className="max-w-7xl mx-auto space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
            <div className="flex items-center gap-3">
              <button
                onClick={() => {
                  setOpenCompId(null);
                  setCompViewTab('tabela');
                }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                Campeonatos
              </button>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: comp.trophyColor }}>
                  {comp.federation || 'FIFA'} · {comp.countryName || comp.stateCode || 'MUNDIAL'} · {comp.clubIds.length} CLUBES
                </div>
                <h1 className="font-display font-extrabold text-3xl text-white">{comp.name}</h1>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div>
                <label className="block text-[10px] text-slate-400 uppercase mb-0.5">Seu Clube</label>
                <select
                  value={userClub.id}
                  onChange={(e) => handleChangeUserClub(e.target.value)}
                  className="px-3 py-2 rounded-lg bg-[#0d1519] border border-white/15 text-xs text-white"
                >
                  {comp.clubIds.map((cid) => {
                    const c = CLUBS_BY_ID[cid];
                    return c ? (
                      <option key={cid} value={cid}>
                        {c.name} ({c.rating.ovr})
                      </option>
                    ) : null;
                  })}
                </select>
              </div>
              <button
                onClick={() => setInspectSquadClub(userClub)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-semibold cursor-pointer mt-4"
              >
                <Users className="w-3.5 h-3.5 text-emerald-400" />
                Ver Elenco
              </button>
              <button
                onClick={() => onUpdateSeasonState(comp.id, createSeasonState(comp, userClub.id))}
                className="px-3 py-2 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-semibold cursor-pointer mt-4"
              >
                Reiniciar Edição
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 space-y-5">
              <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>{comp.description}</span>
                  <span className="font-mono-tabular text-emerald-400 font-bold shrink-0 ml-2">
                    {comp.clubIds.length === 2 ? 'FINAL ÚNICA' : `Rodada ${season.currentRound}/${season.totalRounds}`}
                  </span>
                </div>

                {/* Kit & Broadcast selectors for Competition Matches */}
                <div className="flex items-center gap-3 p-3 rounded-lg bg-[#080e11] border border-white/10">
                  <KitPreviewSvg club={userClub} kitChoice={homeKit} size="sm" />
                  <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] text-slate-400 uppercase mb-1">Seu Uniforme</label>
                      <select
                        value={homeKit}
                        onChange={(e) => setHomeKit(e.target.value as KitChoice)}
                        className="w-full px-2.5 py-2 rounded-lg bg-[#0d1519] border border-white/15 text-xs text-white"
                      >
                        {KIT_LABELS.map((k) => (
                          <option key={k.id} value={k.id}>
                            {k.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 uppercase mb-1">Transmissão TV</label>
                      <select
                        value={broadcastStyle}
                        onChange={(e) => setBroadcastStyle(e.target.value as BroadcastStyle)}
                        className="w-full px-2.5 py-2 rounded-lg bg-[#0d1519] border border-white/15 text-xs text-white"
                      >
                        {Object.values(BROADCAST_PROFILES).map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.badgeText} · {b.name.split('(')[0].trim()}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Key Players of Selected Club */}
                <div className="flex items-center justify-between gap-2 px-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Craques de {userClub.shortName}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {userClub.squad.slice(-4).map((p) => (
                      <PlayerAvatarPhoto
                        key={`${userClub.id}-${p.number}-${p.name}`}
                        name={p.name}
                        clubName={userClub.name}
                        number={p.number}
                        primaryColor={userClub.colors.primary}
                        size="sm"
                      />
                    ))}
                  </div>
                </div>

                {season.championId ? (
                  <div className="space-y-4 py-2">
                    <Trophy3DViewer
                      competitionName={comp.name}
                      shortCompetition={comp.shortName}
                      clubShortName={CLUBS_BY_ID[season.championId]?.shortName ?? 'CAM'}
                      year={2026 + Math.max(0, championshipWinners.filter((w) => w.competitionId === comp.id).length - 1)}
                      tier={resolveCompTier(comp)}
                      accentColor={CLUBS_BY_ID[season.championId]?.colors.primary ?? comp.trophyColor}
                      secondaryColor={CLUBS_BY_ID[season.championId]?.colors.secondary}
                      heightClass="h-[260px]"
                      compact
                      autoCelebrate
                      ceremonyMode
                    />
                    <div className="text-center space-y-2">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                        Campeão Oficial · Registrado no Museu
                      </div>
                      <div className="flex items-center justify-center gap-3">
                        <ClubCrest club={CLUBS_BY_ID[season.championId]} size={42} />
                        <div className="font-display font-extrabold text-3xl text-white">
                          {CLUBS_BY_ID[season.championId]?.name}
                        </div>
                      </div>
                      <p className="text-xs text-emerald-300">
                        Taça e equipe vencedora gravadas permanentemente no Museu de Títulos 3D.
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => {
                            const champClub = CLUBS_BY_ID[season.championId!];
                            if (!champClub) return;
                            setCeremonyData({
                              championClub: champClub,
                              competitionName: comp.name,
                              shortCompetition: comp.shortName,
                              year: 2026 + Math.max(0, championshipWinners.filter((w) => w.competitionId === comp.id).length - 1),
                              tier: resolveCompTier(comp),
                            });
                          }}
                          className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer"
                        >
                          <Trophy className="w-4 h-4" />
                          Cerimônia 3D
                        </button>
                        {onOpenMuseum && (
                          <button
                            onClick={() => onOpenMuseum(season.championId!)}
                            className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs cursor-pointer"
                          >
                            <Landmark className="w-4 h-4" />
                            Ver no Museu
                          </button>
                        )}
                        <button
                          onClick={() => onUpdateSeasonState(comp.id, createSeasonState(comp, userClub.id))}
                          className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-white/10 hover:bg-white/15 text-white font-bold text-xs cursor-pointer"
                        >
                          <RefreshCw className="w-4 h-4" />
                          Nova Edição
                        </button>
                      </div>
                    </div>
                  </div>
                ) : nextUserFixture ? (
                  <>
                    <div className="flex items-center justify-between bg-[#080e11] border border-white/10 rounded-lg p-4">
                      <div className="flex items-center gap-2.5">
                        <ClubCrest club={CLUBS_BY_ID[nextUserFixture.homeId]} size={40} />
                        <span className="font-display font-bold text-lg text-white">
                          {CLUBS_BY_ID[nextUserFixture.homeId]?.shortName}
                        </span>
                      </div>
                      <span className="font-display font-bold text-slate-500">VS</span>
                      <div className="flex items-center gap-2.5">
                        <span className="font-display font-bold text-lg text-white">
                          {CLUBS_BY_ID[nextUserFixture.awayId]?.shortName}
                        </span>
                        <ClubCrest club={CLUBS_BY_ID[nextUserFixture.awayId]} size={40} />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <button
                        onClick={() => {
                          const oppClub =
                            CLUBS_BY_ID[
                              nextUserFixture.homeId === userClub.id
                                ? nextUserFixture.awayId
                                : nextUserFixture.homeId
                            ] ?? userClub;
                          if (comp.format === 'knockout' && shouldAutoPromptKnockoutTraining()) {
                            const rLabel =
                              season.currentRound === season.totalRounds
                                ? 'Grande Final'
                                : season.currentRound === season.totalRounds - 1
                                ? 'Semifinal'
                                : season.currentRound === season.totalRounds - 2
                                ? 'Quartas de Final'
                                : 'Mata-Mata';
                            setSetPieceTraining({
                              userClub,
                              opponentClub: oppClub,
                              competitionName: comp.name,
                              roundLabel: rLabel,
                              launchMatchAfter: true,
                              showAutoPromptToggle: true,
                              pendingLaunch: () => handlePlayFixture(false),
                            });
                            return;
                          }
                          handlePlayFixture(false);
                        }}
                        className="flex items-center justify-center gap-1.5 py-3 px-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs sm:text-sm cursor-pointer"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        Jogar em 3D
                      </button>
                      <button
                        onClick={() => handlePlayFixture(true)}
                        className="flex items-center justify-center gap-1.5 py-3 px-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs sm:text-sm cursor-pointer"
                      >
                        <Cpu className="w-4 h-4" />
                        Simular ao Vivo
                      </button>
                      <button
                        onClick={handleSimulateRound}
                        className="flex items-center justify-center gap-1.5 py-3 px-2 rounded-lg bg-white/10 hover:bg-white/15 text-white font-bold text-xs sm:text-sm cursor-pointer"
                      >
                        <RefreshCw className="w-4 h-4" />
                        Simular Rodada
                      </button>
                    </div>
                    {comp.format === 'knockout' && (
                      <button
                        type="button"
                        onClick={() => {
                          const oppClub =
                            CLUBS_BY_ID[
                              nextUserFixture.homeId === userClub.id
                                ? nextUserFixture.awayId
                                : nextUserFixture.homeId
                            ] ?? userClub;
                          const rLabel =
                            season.currentRound === season.totalRounds
                              ? 'Grande Final'
                              : season.currentRound === season.totalRounds - 1
                              ? 'Semifinal'
                              : season.currentRound === season.totalRounds - 2
                              ? 'Quartas de Final'
                              : 'Mata-Mata';
                          setSetPieceTraining({
                            userClub,
                            opponentClub: oppClub,
                            competitionName: comp.name,
                            roundLabel: rLabel,
                            launchMatchAfter: false,
                            showAutoPromptToggle: false,
                            pendingLaunch: () => handlePlayFixture(false),
                          });
                        }}
                        className="w-full flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-emerald-500/12 hover:bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 font-bold text-xs cursor-pointer"
                      >
                        <Target className="w-3.5 h-3.5 text-emerald-300" />
                        Treinar Pênaltis e Faltas (Mata-Mata)
                      </button>
                    )}
                    <button
                      onClick={handleSimulateUntilChampion}
                      className="w-full flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-[#080e11] hover:bg-white/8 border border-white/10 text-slate-300 font-semibold text-xs cursor-pointer"
                    >
                      <FastForward className="w-3.5 h-3.5 text-amber-400" />
                      Simular Torneio até o Campeão
                    </button>
                  </>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      onClick={handleSimulateRound}
                      className="w-full py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm cursor-pointer"
                    >
                      Simular Rodada Atual
                    </button>
                    <button
                      onClick={handleSimulateUntilChampion}
                      className="w-full flex items-center justify-center gap-1.5 py-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm cursor-pointer"
                    >
                      <FastForward className="w-4 h-4" />
                      Simular até o Campeão
                    </button>
                  </div>
                )}
              </div>

              <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5">
                <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-3">
                  Confrontos da Rodada {season.currentRound}
                </h3>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {season.fixtures
                    .filter((f) => f.round === season.currentRound)
                    .map((f) => {
                      const hc = CLUBS_BY_ID[f.homeId];
                      const ac = CLUBS_BY_ID[f.awayId];
                      return (
                        <div
                          key={f.id}
                          className="flex items-center justify-between px-3 py-2 rounded bg-[#080e11] text-xs"
                        >
                          <div className="flex items-center gap-2 w-28 truncate">
                            {hc && <ClubCrest club={hc} size={18} />}
                            <span className="font-semibold truncate">{hc?.shortName}</span>
                          </div>
                          <span className="font-mono-tabular font-bold text-amber-300">
                            {f.played ? `${f.homeGoals} - ${f.awayGoals}` : 'vs'}
                          </span>
                          <div className="flex items-center justify-end gap-2 w-28 truncate">
                            <span className="font-semibold truncate">{ac?.shortName}</span>
                            {ac && <ClubCrest club={ac} size={18} />}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 bg-[#0d1519] border border-white/10 rounded-xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h2 className="font-display font-bold text-2xl text-white">
                  {compViewTab === 'artilheiros'
                    ? 'Artilheiros & Assistências'
                    : comp.format === 'knockout' && compViewTab === 'chaveamento'
                    ? 'Chaveamento Mata-Mata'
                    : 'Tabela Oficial de Classificação'}
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    onClick={() => setCompViewTab('tabela')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      compViewTab === 'tabela' ? 'bg-emerald-500 text-slate-950' : 'bg-white/5 text-slate-300'
                    }`}
                  >
                    Tabela
                  </button>
                  {comp.format === 'knockout' && (
                    <button
                      onClick={() => setCompViewTab('chaveamento')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                        compViewTab === 'chaveamento' ? 'bg-amber-400 text-slate-950' : 'bg-white/5 text-slate-300'
                      }`}
                    >
                      Chaveamento
                    </button>
                  )}
                  <button
                    onClick={() => setCompViewTab('artilheiros')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      compViewTab === 'artilheiros' ? 'bg-amber-400 text-slate-950' : 'bg-white/5 text-slate-300'
                    }`}
                  >
                    Artilheiros
                  </button>
                </div>
              </div>

              {compViewTab === 'artilheiros' ? (
                <SeasonLeadersPanel
                  seasonStates={{ [comp.id]: season }}
                  initialScopeId={`competition:${comp.id}`}
                  compact
                  onSelectClub={(cid) => {
                    const c = CLUBS_BY_ID[cid];
                    if (c) setInspectSquadClub(c);
                  }}
                />
              ) : comp.format === 'knockout' && compViewTab === 'chaveamento' ? (
                <div className="space-y-4 max-h-[560px] overflow-y-auto pr-1">
                  {groupedKnockoutRounds.map((rnd) => {
                    const rFixtures = season.fixtures.filter((f) => f.round === rnd);
                    const roundLabel =
                      rnd === season.totalRounds
                        ? 'GRANDE FINAL'
                        : rnd === season.totalRounds - 1
                        ? 'Semifinais'
                        : rnd === season.totalRounds - 2
                        ? 'Quartas de Final'
                        : rnd === season.totalRounds - 3
                        ? 'Oitavas de Final'
                        : rnd === season.totalRounds - 4
                        ? '16-avos de Final'
                        : `Fase ${rnd}`;
                    return (
                      <div key={rnd} className="space-y-2">
                        <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-400">
                          {roundLabel}
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {rFixtures.map((f) => {
                            const hc = CLUBS_BY_ID[f.homeId];
                            const ac = CLUBS_BY_ID[f.awayId];
                            return (
                              <div
                                key={f.id}
                                className="flex items-center justify-between p-2.5 rounded-lg bg-[#080e11] border border-white/10 text-xs"
                              >
                                <div className="flex items-center gap-1.5 min-w-0">
                                  {hc && <ClubCrest club={hc} size={20} />}
                                  <span className="font-semibold text-white truncate">{hc?.shortName}</span>
                                </div>
                                <span className="font-mono-tabular font-extrabold text-amber-300 px-2">
                                  {f.played ? `${f.homeGoals} - ${f.awayGoals}` : 'vs'}
                                </span>
                                <div className="flex items-center gap-1.5 min-w-0 justify-end">
                                  <span className="font-semibold text-white truncate">{ac?.shortName}</span>
                                  {ac && <ClubCrest club={ac} size={20} />}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <>
                  <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
                    <table className="w-full text-xs">
                      <thead className="sticky top-0 bg-[#0d1519]">
                        <tr className="text-slate-400 border-b border-white/10">
                          <th className="py-2 text-left w-8">#</th>
                          <th className="py-2 text-left">Clube</th>
                          <th className="py-2 text-right">J</th>
                          <th className="py-2 text-right">V</th>
                          <th className="py-2 text-right">E</th>
                          <th className="py-2 text-right">D</th>
                          <th className="py-2 text-right">SG</th>
                          <th className="py-2 text-right">PTS</th>
                        </tr>
                      </thead>
                      <tbody>
                        {season.standings.map((row, idx) => {
                          const c = CLUBS_BY_ID[row.clubId];
                          if (!c) return null;
                          const totalTeams = season.standings.length;
                          const isTopZone =
                            comp.id === 'brasileirao_a' || comp.id === 'brasileirao_b' || comp.id === 'brasileirao_d'
                              ? idx < 6
                              : comp.id === 'brasileirao_c'
                              ? idx < 4
                              : idx < 2;
                          const isDropZone = totalTeams >= 12 && idx >= totalTeams - 4;
                          const zoneBorder = isTopZone
                            ? 'border-l-2 border-l-emerald-400'
                            : isDropZone
                            ? 'border-l-2 border-l-rose-500'
                            : '';

                          return (
                            <tr
                              key={row.clubId}
                              onClick={() => setInspectSquadClub(c)}
                              title="Clique para ver o elenco do clube"
                              className={`border-b border-white/5 cursor-pointer hover:bg-white/5 ${zoneBorder} ${
                                row.clubId === userClub.id ? 'bg-emerald-500/15 text-white font-semibold' : 'text-slate-300'
                              }`}
                            >
                              <td className="py-2 pl-2 font-mono-tabular text-slate-400">{idx + 1}</td>
                              <td className="py-2">
                                <div className="flex items-center gap-2">
                                  <ClubCrest club={c} size={22} />
                                  <span>{c.name}</span>
                                </div>
                              </td>
                              <td className="py-2 text-right font-mono-tabular">{row.played}</td>
                              <td className="py-2 text-right font-mono-tabular">{row.won}</td>
                              <td className="py-2 text-right font-mono-tabular">{row.drawn}</td>
                              <td className="py-2 text-right font-mono-tabular">{row.lost}</td>
                              <td className="py-2 text-right font-mono-tabular">{row.gd}</td>
                              <td className="py-2 text-right font-mono-tabular font-bold text-amber-400">
                                {row.points}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-[10px] text-slate-400 mt-3 pt-2 border-t border-white/8">
                    <span className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-xs bg-emerald-400" />
                      {comp.id === 'brasileirao_a'
                        ? 'Zona Libertadores (G-6)'
                        : comp.id === 'brasileirao_b'
                        ? 'Acesso Direto (G-2) + Playoffs (3º ao 6º)'
                        : comp.id === 'brasileirao_d'
                        ? 'Zona de Acesso à Série C (6 vagas)'
                        : 'Zona de Classificação / Acesso'}
                    </span>
                    {season.standings.length >= 12 && (
                      <span className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-xs bg-rose-500" />
                        Zona de Rebaixamento (Z-4)
                      </span>
                    )}
                    <span className="ml-auto text-slate-500">Clique em um clube para ver o elenco com fotos</span>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const homeKitColors = getClubKitColors(homeClub, homeKit);
  const awayKitColors = getClubKitColors(awayClub, awayKit);

  return (
    <div className="min-h-screen bg-[#070b0e] text-slate-100">
      {renderSquadModal()}
      <header className="border-b border-white/10 bg-[#0b1216] px-6 py-4">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              onClick={onBack}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              {t.backHome}
            </button>
            <div>
              <h1 className="font-display font-extrabold text-3xl text-white">
                {t.championshipsTitle}
              </h1>
              <p className="text-xs text-slate-400">
                {t.championshipsSubtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['copa_mundo', Trophy, 'Copa do Mundo'],
                ['internacionais', Globe, 'Ligas por País & Mundiais'],
                ['nacionais', Trophy, 'Brasileirão & Copas'],
                ['estaduais', MapPin, 'Estaduais BR'],
                ['artilheiros', Award, 'Artilheiros'],
                ['champions', Landmark, `Campeões (${championshipWinners.length})`],
                ['quick', Swords, 'Partida Rápida'],
              ] as const
            ).map(([id, Icon, label]) => (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold cursor-pointer ${
                  tab === id
                    ? id === 'champions' || id === 'copa_mundo' || id === 'artilheiros'
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-emerald-500 text-slate-950'
                    : id === 'copa_mundo'
                    ? 'bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-amber-300'
                    : 'bg-white/5 hover:bg-white/10 text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-6">
        {tab === 'quick' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-[#0d1519] border border-white/10 rounded-xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display font-bold text-2xl text-white">Selecionar Confronto &amp; Uniformes 3D</h2>
                <div className="flex flex-wrap gap-1">
                  {(
                    [
                      ['Todos', 'Todos'],
                      ['selecoes', 'Seleções'],
                      ['internacional', 'Clubes Mundiais'],
                      ['A', 'Série A'],
                      ['B', 'Série B'],
                      ['C', 'Série C'],
                      ['D', 'Série D'],
                      ['sem_divisao', 'Sem Divisão'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      onClick={() => {
                        setNationalDivFilter(id);
                        if (id === 'selecoes') {
                          setHomeCountryFilter(SELECOES_COUNTRY_KEY);
                          setAwayCountryFilter(SELECOES_COUNTRY_KEY);
                        } else {
                          setHomeCountryFilter('Todos');
                          setAwayCountryFilter('Todos');
                        }
                      }}
                      className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer ${
                        nationalDivFilter === id
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-[#080e11] border border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-[#080e11] border border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-400 uppercase">Mandante</span>
                    <button
                      onClick={() => setInspectSquadClub(homeClub)}
                      className="text-[11px] font-semibold text-sky-400 hover:underline cursor-pointer"
                    >
                      Ver Elenco
                    </button>
                  </div>
                  <div className="flex items-center gap-3">
                    <ClubCrest club={homeClub} size={46} />
                    <div>
                      <div className="font-display font-bold text-xl text-white">{homeClub.name}</div>
                      <div className="text-xs text-slate-400">
                        {homeClub.countryName ?? homeClub.state} · {formatDivisionBadge(homeClub)} · OVR {homeClub.rating.ovr}
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 uppercase mb-1">País do Mandante</label>
                    <select
                      value={homeCountryFilter}
                      onChange={(e) => {
                        const nextCountry = e.target.value;
                        setHomeCountryFilter(nextCountry);
                        if (nextCountry !== 'Todos') {
                          const firstMatch = quickFilteredClubs.find((c) => getTeamCountryKey(c) === nextCountry);
                          if (firstMatch) setHomeId(firstMatch.id);
                        }
                      }}
                      className="w-full px-3 py-1.5 rounded-lg bg-[#0d1519] border border-emerald-500/30 text-xs text-emerald-200 mb-2"
                    >
                      <option value="Todos">Todos os Países ({quickFilteredClubs.length})</option>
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
                      {!quickFilteredClubs.some((c) => c.id === homeId) && (
                        <option value={homeClub.id}>
                          {homeClub.name} ({homeClub.countryName ?? homeClub.state} · {formatDivisionBadge(homeClub)}) · {homeClub.rating.ovr}
                        </option>
                      )}
                      {homeCountryGroups.map((grp) => (
                        <optgroup key={grp.key} label={`${grp.label} (${grp.teams.length})`}>
                          {grp.teams.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} ({c.state} · {formatDivisionBadge(c)}) · {c.rating.ovr}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
                      <span className="flex items-center gap-1">
                        <Shirt className="w-3 h-3" /> Escolha o Uniforme
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-3 h-3 rounded-xs border border-white/20" style={{ backgroundColor: homeKitColors.primary }} />
                        <span className="w-3 h-3 rounded-xs border border-white/20" style={{ backgroundColor: homeKitColors.secondary }} />
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {KIT_LABELS.map((k) => (
                        <button
                          key={k.id}
                          onClick={() => setHomeKit(k.id)}
                          className={`py-2 px-1 rounded-lg flex flex-col items-center gap-1 border cursor-pointer transition-colors ${
                            homeKit === k.id
                              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300 font-bold'
                              : 'bg-[#0d1519] border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          <KitPreviewSvg club={homeClub} kitChoice={k.id} size="sm" />
                          <span className="text-[10px]">{k.label.split(' ')[1]}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="pt-2 border-t border-white/10">
                    <div className="text-[10px] font-bold uppercase text-slate-400 mb-1.5">
                      Titulares em Destaque
                    </div>
                    <div className="flex items-center justify-between gap-1.5">
                      {[homeClub.squad[0], homeClub.squad[2], homeClub.squad[7], homeClub.squad[8], homeClub.squad[10]]
                        .filter(Boolean)
                        .map((p) => (
                          <div key={`${homeClub.id}-q-${p.number}`} className="flex flex-col items-center min-w-0 flex-1">
                            <PlayerAvatarPhoto
                              name={p.name}
                              clubName={homeClub.name}
                              number={p.number}
                              primaryColor={homeClub.colors.primary}
                              size="sm"
                            />
                            <span className="text-[9px] text-slate-300 truncate w-full text-center mt-0.5">
                              {p.name.split(' ').slice(-1)[0]}
                            </span>
                          </div>
                        ))}
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#080e11] border border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-400 uppercase">Visitante</span>
                    <button
                      onClick={() => setInspectSquadClub(awayClub)}
                      className="text-[11px] font-semibold text-sky-400 hover:underline cursor-pointer"
                    >
                      Ver Elenco
                    </button>
                  </div>
                  <div className="flex items-center gap-3">
                    <ClubCrest club={awayClub} size={46} />
                    <div>
                      <div className="font-display font-bold text-xl text-white">{awayClub.name}</div>
                      <div className="text-xs text-slate-400">
                        {awayClub.countryName ?? awayClub.state} · {formatDivisionBadge(awayClub)} · OVR {awayClub.rating.ovr}
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 uppercase mb-1">País do Visitante</label>
                    <select
                      value={awayCountryFilter}
                      onChange={(e) => {
                        const nextCountry = e.target.value;
                        setAwayCountryFilter(nextCountry);
                        if (nextCountry !== 'Todos') {
                          const firstMatch = quickFilteredClubs.find((c) => getTeamCountryKey(c) === nextCountry);
                          if (firstMatch) setAwayId(firstMatch.id);
                        }
                      }}
                      className="w-full px-3 py-1.5 rounded-lg bg-[#0d1519] border border-amber-400/30 text-xs text-amber-200 mb-2"
                    >
                      <option value="Todos">Todos os Países ({quickFilteredClubs.length})</option>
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
                      {!quickFilteredClubs.some((c) => c.id === awayId) && (
                        <option value={awayClub.id}>
                          {awayClub.name} ({awayClub.countryName ?? awayClub.state} · {formatDivisionBadge(awayClub)}) · {awayClub.rating.ovr}
                        </option>
                      )}
                      {awayCountryGroups.map((grp) => (
                        <optgroup key={grp.key} label={`${grp.label} (${grp.teams.length})`}>
                          {grp.teams.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} ({c.state} · {formatDivisionBadge(c)}) · {c.rating.ovr}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
                      <span className="flex items-center gap-1">
                        <Shirt className="w-3 h-3" /> Escolha o Uniforme
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="w-3 h-3 rounded-xs border border-white/20" style={{ backgroundColor: awayKitColors.primary }} />
                        <span className="w-3 h-3 rounded-xs border border-white/20" style={{ backgroundColor: awayKitColors.secondary }} />
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {KIT_LABELS.map((k) => (
                        <button
                          key={k.id}
                          onClick={() => setAwayKit(k.id)}
                          className={`py-2 px-1 rounded-lg flex flex-col items-center gap-1 border cursor-pointer transition-colors ${
                            awayKit === k.id
                              ? 'bg-amber-400/20 border-amber-400 text-amber-300 font-bold'
                              : 'bg-[#0d1519] border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          <KitPreviewSvg club={awayClub} kitChoice={k.id} size="sm" />
                          <span className="text-[10px]">{k.label.split(' ')[1]}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="pt-2 border-t border-white/10">
                    <div className="text-[10px] font-bold uppercase text-slate-400 mb-1.5">
                      Titulares em Destaque
                    </div>
                    <div className="flex items-center justify-between gap-1.5">
                      {[awayClub.squad[0], awayClub.squad[2], awayClub.squad[7], awayClub.squad[8], awayClub.squad[10]]
                        .filter(Boolean)
                        .map((p) => (
                          <div key={`${awayClub.id}-q-${p.number}`} className="flex flex-col items-center min-w-0 flex-1">
                            <PlayerAvatarPhoto
                              name={p.name}
                              clubName={awayClub.name}
                              number={p.number}
                              primaryColor={awayClub.colors.primary}
                              size="sm"
                            />
                            <span className="text-[9px] text-slate-300 truncate w-full text-center mt-0.5">
                              {p.name.split(' ').slice(-1)[0]}
                            </span>
                          </div>
                        ))}
                    </div>
                  </div>
                </div>
              </div>

              {customPlayer && customPlayer.assignedClubId === homeClub.id && (
                <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200">
                  Seu jogador criado <strong>#{customPlayer.number} {customPlayer.name}</strong> entrará em campo como titular pelo {homeClub.name}!
                </div>
              )}

              <button
                onClick={handleLaunchQuickMatch}
                className="w-full flex items-center justify-center gap-2 py-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-base tracking-wide cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                Entrar em Campo (Motor 3D)
              </button>
            </div>

            <div className="lg:col-span-5 bg-[#0d1519] border border-white/10 rounded-xl p-6 space-y-4">
              <h2 className="font-display font-bold text-2xl text-white">Transmissão, Estádio &amp; Tática</h2>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center gap-1.5">
                  <Tv className="w-3.5 h-3.5 text-amber-400" />
                  Estilo de Transmissão
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {Object.values(BROADCAST_PROFILES).map((b) => (
                    <button
                      key={b.id}
                      onClick={() => setBroadcastStyle(b.id)}
                      className={`p-2 rounded-lg border text-left cursor-pointer ${
                        broadcastStyle === b.id
                          ? 'bg-emerald-500/15 border-emerald-400'
                          : 'bg-[#080e11] border-white/10'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span
                          className="inline-block px-1.5 py-0.5 rounded text-[10px] font-extrabold uppercase whitespace-nowrap"
                          style={{ backgroundColor: b.accentBg, color: b.accentText }}
                        >
                          {b.badgeText}
                        </span>
                        <span className="text-[9px] font-bold uppercase text-slate-400 whitespace-nowrap">
                          {b.category}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-300 truncate">{b.name.split('(')[0]}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5 flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-rose-400" />
                  Estádio da Partida
                </label>
                <select
                  value={quickStadiumId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setQuickStadiumId(nextId);
                    const picked = customStadiums.find((s) => s.id === nextId);
                    if (picked?.defaultLighting) {
                      setLighting(picked.defaultLighting);
                    }
                  }}
                  className="w-full px-3 py-2.5 rounded-lg bg-[#080e11] border border-white/15 text-xs text-white"
                >
                  <option value="">Estádio Oficial do Mandante ({homeClub.stadium})</option>
                  {customStadiums.map((s) => (
                    <option key={s.id} value={s.id}>
                      Customizado: {s.name} ({s.capacity.toLocaleString('pt-BR')} lug.)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Iluminação & Clima 3D</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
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
                        title={opt.description}
                        onClick={() => setLighting(opt.id)}
                        className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold cursor-pointer ${
                          lighting === opt.id
                            ? 'bg-amber-400 text-slate-950 font-bold'
                            : 'bg-[#080e11] border border-white/10 text-slate-300'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{opt.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Duração de Cada Tempo</label>
                <div className="grid grid-cols-3 gap-2">
                  {[60, 75, 110].map((sec) => (
                    <button
                      key={sec}
                      onClick={() => setHalfDuration(sec)}
                      className={`py-2 rounded-lg font-mono-tabular text-xs font-semibold cursor-pointer ${
                        halfDuration === sec
                          ? 'bg-emerald-500 text-slate-950 font-bold'
                          : 'bg-[#080e11] border border-white/10 text-slate-300'
                      }`}
                    >
                      {sec}s / tempo
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Formação Inicial</label>
                <div className="grid grid-cols-5 gap-1.5">
                  {(['4-3-3', '4-4-2', '4-2-3-1', '3-5-2', '5-3-2'] as FormationId[]).map((f) => (
                    <button
                      key={f}
                      onClick={() => setQuickFormation(f)}
                      className={`py-2 rounded-lg font-mono-tabular text-xs font-bold cursor-pointer ${
                        quickFormation === f
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-[#080e11] border border-white/10 text-slate-300'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'estaduais' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex flex-wrap gap-1.5">
                  {REGIONS.map((reg) => (
                    <button
                      key={reg}
                      onClick={() => setRegionFilter(reg)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                        regionFilter === reg
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-[#0d1519] border border-white/10 text-slate-300'
                      }`}
                    >
                      {reg}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap gap-1 border-l border-white/10 pl-3">
                  {(
                    [
                      ['all', 'Todas Divisões'],
                      [1, '1ª Divisão'],
                      [2, '2ª Divisão'],
                      [3, '3ª Divisão'],
                    ] as const
                  ).map(([lvl, label]) => (
                    <button
                      key={String(lvl)}
                      onClick={() => setStateDivFilter(lvl)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                        stateDivFilter === lvl
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-[#0d1519] border border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar estado, divisão ou campeonato..."
                  className="pl-9 pr-3 py-2 rounded-lg bg-[#0d1519] border border-white/10 text-xs text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {estaduais.map((comp) => (
                <button
                  key={comp.id}
                  onClick={() => setOpenCompId(comp.id)}
                  className="text-left p-5 rounded-xl bg-[#0d1519] hover:bg-[#121d23] border border-white/10 hover:border-emerald-400/50 transition-colors cursor-pointer flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                      <span style={{ color: comp.trophyColor }}>
                        {comp.stateCode} · {comp.divisionBadge || `${comp.stateDivisionLevel ?? 1}ª Divisão`} · {comp.region}
                      </span>
                      <span className="text-slate-400 font-mono-tabular">{comp.clubIds.length} clubes</span>
                    </div>
                    <h3 className="font-display font-extrabold text-xl text-white">{comp.name}</h3>
                    <p className="text-xs text-slate-400 mt-1">{comp.federation}</p>
                  </div>

                  <div className="flex items-center gap-1.5 pt-2 border-t border-white/8">
                    {comp.clubIds.slice(0, 6).map((cid) => {
                      const c = CLUBS_BY_ID[cid];
                      return c ? <ClubCrest key={cid} club={c} size={24} /> : null;
                    })}
                    <span className="ml-auto text-xs font-bold text-emerald-400">Tabela →</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === 'copa_mundo' && (
          <div className="space-y-6">
            {/* Hero Spotlight: Copa do Mundo FIFA 2026 */}
            <div className="rounded-xl bg-gradient-to-br from-[#0e1a14] via-[#0b1318] to-[#1a1508] border border-amber-400/40 p-6 flex flex-col lg:flex-row items-center justify-between gap-6">
              <div className="space-y-3 max-w-2xl">
                <div className="text-xs font-extrabold uppercase tracking-wider text-amber-400 flex items-center gap-2">
                  <Trophy className="w-4 h-4" />
                  FIFA WORLD CUP 2026 · 32 SELEÇÕES OFICIAIS
                </div>
                <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-white">
                  Copa do Mundo de Seleções
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Escolha Brasil, Argentina, França, Espanha, Inglaterra, Alemanha, Portugal ou qualquer uma das 32 seleções classificadas, jogue o mata-mata oficial em 3D com hinos nacionais e eternize o campeão na Sala de Troféus 3D!
                </p>
                <div className="flex flex-wrap gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setOpenCompId('copa_do_mundo_2026');
                      setCompViewTab('chaveamento');
                    }}
                    className="flex items-center gap-2 px-5 py-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs uppercase cursor-pointer"
                  >
                    <Trophy className="w-4 h-4" />
                    Abrir Copa do Mundo 2026 (32 Seleções)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const bra = CLUBS_BY_ID['sel_bra'];
                      const arg = CLUBS_BY_ID['sel_arg'];
                      if (bra && arg) {
                        onStartMatch({
                          homeClub: bra,
                          awayClub: arg,
                          competition: COMPETITIONS_BY_ID['copa_do_mundo_2026'],
                          lighting: 'night',
                          halfDurationSeconds: 75,
                          homeTactics: DEFAULT_TACTICS,
                          homeKit: 'home',
                          awayKit: 'home',
                          broadcastStyle,
                          enableCeremony: true,
                          sourceMode: 'quick',
                        });
                      }
                    }}
                    className="flex items-center gap-2 px-4 py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs uppercase cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Jogar Agora: Brasil x Argentina
                  </button>
                </div>
              </div>

              <div className="w-full lg:w-[260px] shrink-0">
                <Trophy3DViewer
                  competitionName="Copa do Mundo FIFA 2026"
                  shortCompetition="COPA DO MUNDO"
                  clubShortName="FIFA"
                  year={2026}
                  tier="mundial"
                  accentColor="#fde047"
                  heightClass="h-[190px]"
                  compact
                />
              </div>
            </div>

            {/* Tournaments Cards: Copa do Mundo, Copa América, Eurocopa */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {worldCupCompetitions.map((comp) => (
                <button
                  key={comp.id}
                  onClick={() => {
                    setOpenCompId(comp.id);
                    setCompViewTab('chaveamento');
                  }}
                  className="text-left p-5 rounded-xl bg-[#0d1519] hover:bg-[#121d23] border border-amber-400/25 hover:border-amber-400/60 transition-colors cursor-pointer flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                      <span style={{ color: comp.trophyColor }}>{comp.federation || 'FIFA'}</span>
                      <span className="text-slate-400 font-mono-tabular">{comp.clubIds.length} seleções</span>
                    </div>
                    <h3 className="font-display font-extrabold text-2xl text-white">{comp.name}</h3>
                    <p className="text-xs text-slate-400 mt-1">{comp.description}</p>
                  </div>
                  <div className="flex items-center gap-1.5 pt-2 border-t border-white/8">
                    {comp.clubIds.slice(0, 6).map((cid) => {
                      const c = CLUBS_BY_ID[cid];
                      return c ? <ClubCrest key={cid} club={c} size={24} /> : null;
                    })}
                    <span className="ml-auto text-xs font-bold text-amber-400">Chaveamento →</span>
                  </div>
                </button>
              ))}
            </div>

            {/* 32 Participating National Teams Grid */}
            <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display font-bold text-xl text-white">
                  32 Seleções da Copa do Mundo (Clique para ver o elenco)
                </h3>
                <span className="text-xs text-emerald-400 font-semibold">
                  Todos os continentes representados
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-2.5">
                {NATIONAL_TEAMS.map((sel) => (
                  <button
                    key={sel.id}
                    type="button"
                    onClick={() => setInspectSquadClub(sel)}
                    className="p-2.5 rounded-xl bg-[#080e11] hover:bg-white/[0.06] border border-white/10 hover:border-amber-400/50 flex flex-col items-center gap-1.5 text-center cursor-pointer transition-colors"
                  >
                    <ClubCrest club={sel} size={34} />
                    <div className="text-xs font-bold text-white truncate w-full">{sel.countryName}</div>
                    <div className="text-[10px] font-mono-tabular text-amber-400 font-bold">
                      {sel.shortName} · OVR {sel.rating.ovr}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'internacionais' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#0d1519] border border-white/10 rounded-xl p-3.5">
              <div className="text-xs font-bold text-slate-300 flex items-center gap-2">
                <Globe className="w-4 h-4 text-emerald-400" />
                Separar Ligas &amp; Copas por País / Região:
              </div>
              <div className="flex flex-wrap gap-1.5">
                {intlCountriesList.map((cName) => (
                  <button
                    key={cName}
                    type="button"
                    onClick={() => setIntlCountryFilter(cName)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                      intlCountryFilter === cName
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-[#080e11] border border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    {cName}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredInternacionais.map((comp) => (
                <button
                  key={comp.id}
                  onClick={() => {
                    setOpenCompId(comp.id);
                    setCompViewTab(comp.format === 'knockout' ? 'chaveamento' : 'tabela');
                  }}
                  className="text-left p-5 rounded-xl bg-[#0d1519] hover:bg-[#121d23] border border-white/10 hover:border-emerald-400/50 transition-colors cursor-pointer flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                      <span style={{ color: comp.trophyColor }}>
                        {comp.countryName || comp.continent || 'Mundial'} · {comp.federation || 'FIFA'}
                      </span>
                      <span className="text-slate-400 font-mono-tabular">
                        {comp.clubIds.length} {comp.id.includes('copa') && !comp.id.includes('club') ? 'seleções' : 'clubes'}
                      </span>
                    </div>
                    <h3 className="font-display font-extrabold text-2xl text-white">{comp.name}</h3>
                    <p className="text-xs text-slate-400 mt-1">{comp.description}</p>
                  </div>

                  <div className="flex items-center gap-1.5 pt-2 border-t border-white/8">
                    {comp.clubIds.slice(0, 6).map((cid) => {
                      const c = CLUBS_BY_ID[cid];
                      return c ? <ClubCrest key={cid} club={c} size={24} /> : null;
                    })}
                    <span className="ml-auto text-xs font-bold text-emerald-400">Tabela →</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === 'nacionais' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {nacionais.map((comp) => (
              <button
                key={comp.id}
                onClick={() => setOpenCompId(comp.id)}
                className="text-left p-5 rounded-xl bg-[#0d1519] hover:bg-[#121d23] border border-white/10 hover:border-amber-400/50 transition-colors cursor-pointer flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                    <span style={{ color: comp.trophyColor }}>
                      {comp.clubIds.length === 2
                        ? 'FINAL ÚNICA'
                        : comp.format === 'knockout'
                        ? 'MATA-MATA NACIONAL'
                        : 'PONTOS CORRIDOS 2026'}
                    </span>
                    <span className="text-slate-400 font-mono-tabular">{comp.clubIds.length} clubes</span>
                  </div>
                  <h3 className="font-display font-extrabold text-2xl text-white">{comp.name}</h3>
                  <p className="text-xs text-slate-400 mt-1">{comp.description}</p>
                </div>

                <div className="flex items-center gap-1.5 pt-2 border-t border-white/8">
                  {comp.clubIds.slice(0, 6).map((cid) => {
                    const c = CLUBS_BY_ID[cid];
                    return c ? <ClubCrest key={cid} club={c} size={24} /> : null;
                  })}
                  <span className="ml-auto text-xs font-bold text-amber-400">Abrir →</span>
                </div>
              </button>
            ))}
          </div>
        )}

        {tab === 'champions' && (
          <div className="space-y-6">
            <div className="bg-[#0d1519] border border-amber-400/30 rounded-xl p-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display font-extrabold text-2xl text-white flex items-center gap-2">
                  <Landmark className="w-6 h-6 text-amber-400" />
                  Galeria dos Campeões · Modo Campeonato
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Cada campeão coroado nos campeonatos fica gravado aqui com seu título e elenco vencedor diretamente no Museu de Títulos 3D.
                </p>
              </div>
              {onOpenMuseum && (
                <button
                  onClick={() => onOpenMuseum()}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs cursor-pointer"
                >
                  <Landmark className="w-4 h-4" />
                  Abrir Museu de Títulos 3D
                </button>
              )}
            </div>

            {championshipWinners.length === 0 ? (
              <div className="bg-[#0d1519] border border-white/10 rounded-xl p-10 text-center space-y-3">
                <Trophy className="w-12 h-12 text-amber-400/60 mx-auto" />
                <h3 className="font-display font-bold text-xl text-white">
                  Nenhum campeonato finalizado ainda
                </h3>
                <p className="text-xs text-slate-400 max-w-md mx-auto">
                  Escolha qualquer campeonato nas abas acima, jogue ou simule até o fim da competição e o vencedor será imortalizado aqui e no Museu de Títulos 3D.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {championshipWinners.map((rec) => {
                  const winnerClub = CLUBS_BY_ID[rec.winnerClubId];
                  const runnerUp = rec.runnerUpClubId ? CLUBS_BY_ID[rec.runnerUpClubId] : null;
                  if (!winnerClub) return null;
                  return (
                    <div
                      key={rec.id}
                      className="bg-[#0d1519] border border-amber-400/25 rounded-xl p-5 flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between text-[11px] font-bold">
                          <span className="uppercase tracking-wider text-amber-300">
                            {rec.shortName} · Edição {rec.editionYear}
                          </span>
                          <span className="text-emerald-400 font-mono-tabular">No Museu 3D</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <ClubCrest club={winnerClub} size={46} />
                          <div className="min-w-0">
                            <div className="font-display font-extrabold text-2xl text-white truncate">
                              {winnerClub.name}
                            </div>
                            <div className="text-xs text-slate-400 truncate">
                              {rec.competitionName}
                            </div>
                          </div>
                        </div>
                        <div className="p-3 rounded-lg bg-[#080e11] border border-white/8 text-xs space-y-1">
                          <div className="font-bold text-amber-300">{rec.decisiveScore}</div>
                          <div className="text-slate-400 font-mono-tabular">{rec.campaignRecord}</div>
                          {runnerUp && (
                            <div className="text-slate-400">Vice-campeão: {runnerUp.name}</div>
                          )}
                          <div className="text-slate-300">
                            Elenco campeão: {rec.squadSnapshot.length} atletas registrados
                          </div>
                        </div>
                      </div>

                      {onOpenMuseum && (
                        <button
                          onClick={() => onOpenMuseum(winnerClub.id)}
                          className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-amber-300 font-bold text-xs cursor-pointer"
                        >
                          <Landmark className="w-3.5 h-3.5" />
                          Ver Taça 3D &amp; Equipe Vencedora →
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {tab === 'artilheiros' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-extrabold text-3xl text-white flex items-center gap-2.5">
                  <Award className="w-7 h-7 text-amber-400" />
                  Artilheiros &amp; Líderes de Assistências
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Ranking completo da temporada em todas as competições ativas — gols, assistências, participações diretas e média por jogo.
                </p>
              </div>
            </div>

            <SeasonLeadersPanel
              seasonStates={seasonStates}
              career={career}
              playerCareer={playerCareer}
              onSelectClub={(cid) => {
                const c = CLUBS_BY_ID[cid];
                if (c) setInspectSquadClub(c);
              }}
            />
          </div>
        )}
      </main>

      {ceremonyData && (
        <AwardCeremonyModal
          open
          championClub={ceremonyData.championClub}
          competitionName={ceremonyData.competitionName}
          shortCompetition={ceremonyData.shortCompetition}
          year={ceremonyData.year}
          tier={ceremonyData.tier}
          onOpenMuseum={onOpenMuseum}
          onClose={() => setCeremonyData(null)}
        />
      )}
      {setPieceTraining && (
        <KnockoutSetPieceTrainingModal
          open
          userClub={setPieceTraining.userClub}
          opponentClub={setPieceTraining.opponentClub}
          competitionName={setPieceTraining.competitionName}
          roundLabel={setPieceTraining.roundLabel}
          showAutoPromptToggle={setPieceTraining.showAutoPromptToggle}
          launchMatchLabel={
            setPieceTraining.launchMatchAfter ? 'Ir Direto para a Partida em 3D' : 'Jogar em 3D'
          }
          onLaunchMatch={setPieceTraining.pendingLaunch}
          onClose={() => setSetPieceTraining(null)}
        />
      )}
    </div>
  );
};

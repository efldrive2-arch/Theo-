import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Award,
  BarChart3,
  Briefcase,
  CheckCircle2,
  ClipboardList,
  Globe,
  GraduationCap,
  Landmark,
  Newspaper,
  Palette,
  Play,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Sparkles,
  Trash2,
  TrendingUp,
  Trophy,
  Tv,
  User,
  UserPlus,
  Users,
  Wand2,
  Building2,
  CloudRain,
  Coins,
  Dumbbell,
  Flame,
  HeartPulse,
  MessageSquare,
  Sun,
  Target,
  AlertTriangle,
  X,
} from 'lucide-react';
import {
  CLUBS,
  CLUBS_BY_ID,
  CLUB_ONLY_COUNTRY_OPTIONS,
  COMPETITIONS_BY_ID,
  ONLY_CLUBS,
  applyMatchResultToSeason,
  createSeasonState,
  deleteCustomClub,
  getTeamCountryKey,
  simulateScore,
} from '../data/brazilianFootball';
import {
  CAREER_STRATEGIES,
  DEFAULT_SUBSTITUTION_PLAN,
  FORMATIONS,
  advanceYouthAcademyOnNewSeason,
  advanceYouthAcademyOnRound,
  applyCareerMatchRealismPatch,
  applyLockerRoomAction,
  applyWeeklyTrainingToCareer,
  assignMatchReferee,
  autoArrangeBestLineup,
  buildChampionSquadSnapshot,
  buildPromotedSeniorPlayer,
  buildYouthAttributes,
  computeClubMatchRating,
  computePreMatchReport,
  computeSeasonAwards,
  computeSectorStrength,
  computeSquadMonthlyWageMillions,
  computeTournamentScenarioHint,
  createCareerMatchTrendPoint,
  createCareerObjectives,
  createCareerSeasonSummary,
  createInitialCareerState,
  evaluateSeasonDivisionChange,
  findNationalCompetitionForClub,
  findStateCompetitionForClub,
  formatClubDivisionLabel,
  generateIncomingOffers,
  generateTransferMarket,
  getClubEffectiveOverall,
  getMoraleTierLabel,
  getPositionFitInfo,
  hireOrUpgradeStaff,
  mergeCustomPlayerIntoSquad,
  reconcileSavedCareerDivision,
  renewPlayerContractInCareer,
  resolveActiveCareerCompetition,
  saveTacticalPresetInCareer,
  takeOrPayBankLoan,
  upgradeFacilityInCareer,
} from '../data/careerUtils';
import { BROADCAST_PROFILES } from '../data/clubCulture';
import {
  AttackerRole,
  BroadcastStyle,
  CareerDifficulty,
  CareerNewsItem,
  CareerState,
  CareerStrategyId,
  Club,
  ClubFacilities,
  ContinentId,
  CustomPlayerProfile,
  CustomStadiumConfig,
  FormationId,
  FullbackRole,
  KitChoice,
  MatchConfig,
  MidfielderRole,
  PassingStyle,
  PlannedSubstitutionRule,
  PlayerPosition,
  PressBoardRoomType,
  SquadPlayer,
  SubstitutionPlan,
  SubstitutionStrategy,
  TacticalInstructions,
  TacticalMentality,
  TacticalTempo,
  TacticalWidth,
  TeamTactics,
  WeeklyTrainingFocus,
} from '../types/football';
import {
  PressBoardOutcomeSummary,
  PressBoardSessionPayload,
  applyPressBoardSummaryToCareer,
  buildPressBoardSessionPayload,
  evaluateDecisiveMatchContext,
} from '../data/pressAndBoardUtils';
import { AwardCeremonyModal } from './AwardCeremonyModal';
import {
  KnockoutSetPieceTrainingModal,
  shouldAutoPromptKnockoutTraining,
} from './KnockoutSetPieceTrainingModal';
import { CareerPerformanceDashboard } from './CareerPerformanceDashboard';
import { ClubCreatorPanel } from './ClubCreatorPanel';
import { ClubCrest } from './ClubCrest';
import { ClubKitCrestEditor } from './ClubKitCrestEditor';
import { KitPreviewSvg } from './KitPreviewSvg';
import { PlayerAvatarPhoto } from './PlayerAvatarPhoto';
import { PlayerRadarChart } from './PlayerRadarChart';
import { PressAndBoardModal } from './PressAndBoardModal';
import { TacticalAnalyticsPanel } from './TacticalAnalyticsPanel';
import { TransferMarketPanel } from './TransferMarketPanel';
import { Trophy3DViewer } from './Trophy3DViewer';
import { WorldGlobe3D } from './WorldGlobe3D';
import { YouthAcademyPanel } from './YouthAcademyPanel';

interface CareerHubProps {
  career: CareerState | null;
  customPlayer: CustomPlayerProfile | null;
  customStadium: CustomStadiumConfig | null;
  onUpdateCareer: (next: CareerState | null) => void;
  onAssignCustomPlayerClub?: (clubId: string) => void;
  onStartMatch: (config: MatchConfig) => void;
  onOpenMuseum?: (clubId: string) => void;
  onSwitchToPlayerCareer?: () => void;
  onBack: () => void;
}

type CareerTab =
  | 'temporada'
  | 'escalacao'
  | 'taticas'
  | 'analise'
  | 'desempenho'
  | 'elenco'
  | 'base'
  | 'mercado'
  | 'diretoria';

const MENTALITY_OPTIONS: { id: TacticalMentality; label: string; desc: string }[] = [
  { id: 'defensive', label: 'Retranca / Segura', desc: 'Linhas baixas e proteção da área' },
  { id: 'balanced', label: 'Equilibrada', desc: 'Transição controlada nos dois setores' },
  { id: 'attacking', label: 'Ofensiva', desc: 'Laterais avançados e posse no campo rival' },
  { id: 'high_press', label: 'Pressão Total', desc: 'Marcação alta sufocando a saída' },
];

const PASSING_OPTIONS: { id: PassingStyle; label: string }[] = [
  { id: 'short', label: 'Toque Curto (Tiki-Taka)' },
  { id: 'mixed', label: 'Equilibrado' },
  { id: 'direct', label: 'Ligação Direta' },
];

export const CareerHub: React.FC<CareerHubProps> = ({
  career,
  customPlayer,
  customStadium,
  onUpdateCareer,
  onAssignCustomPlayerClub,
  onStartMatch,
  onOpenMuseum,
  onSwitchToPlayerCareer,
  onBack,
}) => {
  const [tab, setTab] = useState<CareerTab>('temporada');
  const [showWizard, setShowWizard] = useState(!career);

  // Setup wizard states
  const [showCareerGlobe, setShowCareerGlobe] = useState(false);
  const [showClubCreator, setShowClubCreator] = useState(false);
  const [editingVisualClub, setEditingVisualClub] = useState<Club | null>(null);
  const [customClubsVersion, setCustomClubsVersion] = useState(0);
  const [clubQuery, setClubQuery] = useState('');
  const [wizardContinentFilter, setWizardContinentFilter] = useState<'Todos' | ContinentId>('Todos');
  const [wizardCountryFilter, setWizardCountryFilter] = useState<string>('Todos');
  const [wizardDivFilter, setWizardDivFilter] = useState<'Todos' | 'criados' | 'A' | 'B' | 'C' | 'D' | 'sem_divisao' | 'internacional'>('Todos');
  const [selectedClubId, setSelectedClubId] = useState(
    customPlayer?.assignedClubId ?? ONLY_CLUBS[0]?.id ?? 'flamengo'
  );
  const [managerName, setManagerName] = useState('Técnico Mundial');
  const [strategy, setStrategy] = useState<CareerStrategyId>('base_talent');

  // Match kit, broadcast & weather selection
  const [matchKit, setMatchKit] = useState<KitChoice>('home');
  const [broadcastStyle, setBroadcastStyle] = useState<BroadcastStyle>('premiere');
  const [matchWeather, setMatchWeather] = useState<'clear' | 'rain' | 'hot'>('clear');

  // Interactive immersion states (InstaBall, Press, Training, Renewal, Filter)
  const [actionToast, setActionToast] = useState<string | null>(null);
  const [pressTakenThisRound, setPressTakenThisRound] = useState(false);
  const [pressBoardModal, setPressBoardModal] = useState<{
    open: boolean;
    room: PressBoardRoomType;
    payload: PressBoardSessionPayload;
    launchMatchAfterSimMode: boolean | null;
    briefingKey?: string;
  } | null>(null);
  const [feedMode, setFeedMode] = useState<'instaball' | 'noticias'>('instaball');
  const [squadSearchQuery, setSquadSearchQuery] = useState('');
  const [renewModalPlayer, setRenewModalPlayer] = useState<SquadPlayer | null>(null);
  const [renewAddYears, setRenewAddYears] = useState(2);
  const [renewWage, setRenewWage] = useState(80);
  const [talkPlayerId, setTalkPlayerId] = useState('');
  const [presetNameInput, setPresetNameInput] = useState('Padrão da Casa');

  // Tactics / Lineup swap selection, squad view toggle & planned substitution draft
  const [swapIdx, setSwapIdx] = useState<number | null>(null);
  const [squadView, setSquadView] = useState<'contracts' | 'stats'>('contracts');
  const [planOutId, setPlanOutId] = useState('');
  const [planInId, setPlanInId] = useState('');
  const [planMinute, setPlanMinute] = useState(65);
  const [planCondition, setPlanCondition] = useState<PlannedSubstitutionRule['condition']>('always');

  // Player Radar Inspection & Award Ceremony modal states
  const [inspectedPlayer, setInspectedPlayer] = useState<{
    player: SquadPlayer;
    clubName: string;
    accentColor: string;
  } | null>(null);
  const [awardCeremonyOpen, setAwardCeremonyOpen] = useState(false);
  const [setPieceTraining, setSetPieceTraining] = useState<{
    autoPrompt: boolean;
    pendingSimMode: boolean | null;
  } | null>(null);
  const [celebratedSeasonKey, setCelebratedSeasonKey] = useState<string | null>(null);

  const wizardCountryOptions = useMemo(() => {
    const pool =
      wizardContinentFilter === 'Todos'
        ? ONLY_CLUBS
        : ONLY_CLUBS.filter((c) => (c.continent ?? 'América do Sul') === wizardContinentFilter);
    const allowed = new Set(pool.map((c) => getTeamCountryKey(c)));
    return CLUB_ONLY_COUNTRY_OPTIONS.filter((opt) => allowed.has(opt.key));
  }, [wizardContinentFilter]);

  const filteredWizardClubs = useMemo(() => {
    void customClubsVersion;
    const q = clubQuery.trim().toLowerCase();
    return ONLY_CLUBS.filter((c) => {
      if (wizardDivFilter === 'criados') {
        if (!c.isCustomClub && !c.id.startsWith('custom_club_')) return false;
      } else {
        if (wizardContinentFilter !== 'Todos' && (c.continent ?? 'América do Sul') !== wizardContinentFilter) {
          return false;
        }
        if (wizardCountryFilter !== 'Todos' && getTeamCountryKey(c) !== wizardCountryFilter) {
          return false;
        }
        if (wizardDivFilter === 'internacional') {
          if (!c.isWorldClub) return false;
        } else if (wizardDivFilter !== 'Todos') {
          if (c.isWorldClub || (c.nationalDivision ?? 'A') !== wizardDivFilter) {
            return false;
          }
        }
      }
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.state.toLowerCase().includes(q) ||
        c.city.toLowerCase().includes(q) ||
        (c.countryName?.toLowerCase().includes(q) ?? false) ||
        (c.leagueName?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [clubQuery, wizardContinentFilter, wizardCountryFilter, wizardDivFilter, customClubsVersion]);

  const activeClub = useMemo(() => {
    void customClubsVersion;
    return career ? CLUBS_BY_ID[career.clubId] ?? CLUBS[0] : CLUBS_BY_ID[selectedClubId] ?? CLUBS[0];
  }, [career, selectedClubId, customClubsVersion]);
  const activeComp = useMemo(
    () => (career ? resolveActiveCareerCompetition(career, activeClub) : null),
    [career, activeClub]
  );

  const visualEditorModal = editingVisualClub ? (
    <ClubKitCrestEditor
      initialClub={editingVisualClub}
      mode="modal"
      onSave={(updatedClub) => {
        setCustomClubsVersion((v) => v + 1);
        if (career && career.clubId === updatedClub.id && updatedClub.isCustomClub) {
          onUpdateCareer({ ...career, customClub: updatedClub });
        }
        setEditingVisualClub(null);
        setActionToast(`Escudo e uniformes de ${updatedClub.name} atualizados.`);
      }}
      onClose={() => setEditingVisualClub(null)}
    />
  ) : null;

  // Auto-reconcile pre-existing saved careers (e.g. Água Santa winning Copa Nacional before division tracking)
  useEffect(() => {
    if (!career || activeClub.isWorldClub || activeClub.isNationalTeam) return;
    if (!career.currentNationalDivision) {
      const fixed = reconcileSavedCareerDivision(career, activeClub);
      if (fixed !== career) {
        onUpdateCareer(fixed);
      }
    }
  }, [career, activeClub, onUpdateCareer]);

  const userFixture = useMemo(() => {
    if (!career) return null;
    return (
      career.seasonState.fixtures.find(
        (f) =>
          f.round === career.seasonState.currentRound &&
          !f.played &&
          (f.homeId === career.clubId || f.awayId === career.clubId)
      ) ?? null
    );
  }, [career]);

  const matchReferee = useMemo(
    () => (userFixture ? assignMatchReferee(userFixture.id) : null),
    [userFixture]
  );

  const decisiveMatchEval = useMemo(() => {
    if (!career || !activeComp || !userFixture) return null;
    const oppId = userFixture.homeId === career.clubId ? userFixture.awayId : userFixture.homeId;
    return evaluateDecisiveMatchContext({
      clubId: career.clubId,
      opponentId: oppId,
      competition: activeComp,
      seasonState: career.seasonState,
      round: userFixture.round,
    });
  }, [career, activeComp, userFixture]);

  const handleStartNewCareer = () => {
    const chosenClub = CLUBS_BY_ID[selectedClubId] ?? CLUBS[0];
    const next = createInitialCareerState(chosenClub, managerName, strategy, customPlayer);
    onUpdateCareer(next);
    setShowWizard(false);
    setTab('temporada');
  };

  const syncObjectivesAndConfidence = (c: CareerState): CareerState => {
    const posIdx = c.seasonState.standings.findIndex((s) => s.clubId === c.clubId);
    const pos = posIdx >= 0 ? posIdx + 1 : c.seasonState.standings.length;
    const myRow = c.seasonState.standings[posIdx];
    const goalsFor = myRow?.gf ?? 0;

    const updatedObjectives = c.objectives.map((obj) => {
      if (obj.targetType === 'position') {
        const done = c.seasonState.championId !== null && pos <= obj.targetValue;
        return { ...obj, currentValue: pos, completed: done || pos <= obj.targetValue };
      }
      if (obj.targetType === 'goals') {
        return { ...obj, currentValue: goalsFor, completed: goalsFor >= obj.targetValue };
      }
      if (obj.targetType === 'youth') {
        return {
          ...obj,
          currentValue: c.youthPromotedCount,
          completed: c.youthPromotedCount >= obj.targetValue,
        };
      }
      return obj;
    });

    const completedCount = updatedObjectives.filter((o) => o.completed).length;
    const targetConf = Math.max(
      28,
      Math.min(99, 64 + completedCount * 10 + (pos <= 3 ? 8 : pos > 10 ? -8 : 0))
    );
    const blendedConf = Math.max(
      12,
      Math.min(100, Math.round(c.boardConfidence * 0.72 + targetConf * 0.28))
    );

    return {
      ...c,
      objectives: updatedObjectives,
      boardConfidence: blendedConf,
    };
  };

  const launchCareerMatchNow = (careerSnapshot: CareerState, simulationMode = false) => {
    if (!activeComp || !userFixture) return;
    const homeClub = CLUBS_BY_ID[userFixture.homeId];
    const awayClub = CLUBS_BY_ID[userFixture.awayId];
    if (!homeClub || !awayClub) return;

    const isUserHome = homeClub.id === careerSnapshot.clubId;
    const opponentId = isUserHome ? awayClub.id : homeClub.id;
    const mergedSquad = mergeCustomPlayerIntoSquad(
      careerSnapshot.squad,
      customPlayer && customPlayer.assignedClubId === careerSnapshot.clubId ? customPlayer : null
    );
    const isPlayerEligible = (p: SquadPlayer) =>
      !(p.suspendedMatches && p.suspendedMatches > 0) &&
      !(p.injuredMatches && p.injuredMatches > 0) &&
      p.onLoanFromClubId !== opponentId;

    const effectiveSquad = [...mergedSquad];
    for (let i = 0; i < Math.min(11, effectiveSquad.length); i++) {
      const starter = effectiveSquad[i];
      if (!isPlayerEligible(starter)) {
        const subIdx = effectiveSquad.findIndex(
          (cand, idx) =>
            idx >= 11 &&
            isPlayerEligible(cand) &&
            (starter.position === 'GOL' ? cand.position === 'GOL' : cand.position !== 'GOL')
        );
        const fallbackIdx =
          subIdx !== -1
            ? subIdx
            : effectiveSquad.findIndex((cand, idx) => idx >= 11 && isPlayerEligible(cand));
        if (fallbackIdx !== -1) {
          const temp = effectiveSquad[i];
          effectiveSquad[i] = effectiveSquad[fallbackIdx];
          effectiveSquad[fallbackIdx] = temp;
        }
      }
    }

    const activePlan =
      careerSnapshot.substitutionPlan ??
      careerSnapshot.tactics.substitutionPlan ??
      DEFAULT_SUBSTITUTION_PLAN;
    const userTacticsWithSubs = {
      ...careerSnapshot.tactics,
      substitutionPlan: activePlan,
    };

    onStartMatch({
      homeClub,
      awayClub,
      competition: activeComp,
      lighting: 'night',
      weather: matchWeather,
      halfDurationSeconds: 75,
      fixtureId: userFixture.id,
      isKnockout: activeComp.format === 'knockout',
      homeTactics: isUserHome ? userTacticsWithSubs : undefined,
      awayTactics: !isUserHome ? userTacticsWithSubs : undefined,
      homeKit: isUserHome ? matchKit : 'home',
      awayKit: !isUserHome ? matchKit : 'away',
      broadcastStyle,
      enableCeremony: true,
      customHomeSquad: isUserHome ? effectiveSquad : undefined,
      customAwaySquad: !isUserHome ? effectiveSquad : undefined,
      userSide: isUserHome ? 'home' : 'away',
      simulationMode,
      simSpeed: simulationMode ? 2 : 1,
      customStadium: isUserHome ? customStadium : null,
      refereeName: matchReferee?.name,
      refereeStrictness: matchReferee?.strictness,
      sourceMode: 'career',
    });
  };

  const openPressBoardRoom = (
    room: PressBoardRoomType,
    timing: 'pre_match' | 'post_match' = 'pre_match',
    launchMatchAfterSimMode: boolean | null = null,
    scoreOverride?: { homeGoals: number; awayGoals: number; homeId: string; awayId: string }
  ) => {
    if (!career || !activeComp) return;
    const refFix = userFixture;
    const hId = scoreOverride?.homeId ?? refFix?.homeId ?? career.clubId;
    const aId =
      scoreOverride?.awayId ??
      refFix?.awayId ??
      (activeComp.clubIds.find((id) => id !== career.clubId) ?? CLUBS[1].id);
    const isUserHome = hId === career.clubId;
    const oppClub = CLUBS_BY_ID[isUserHome ? aId : hId] ?? CLUBS[1];

    const payload = buildPressBoardSessionPayload({
      timing,
      club: activeClub,
      opponentClub: oppClub,
      competition: activeComp,
      seasonState: career.seasonState,
      isUserHome,
      speakerTitle: career.managerName,
      boardConfidence: career.boardConfidence,
      teamMorale: career.teamMorale ?? 78,
      budgetMillions: career.budgetMillions,
      homeGoals: scoreOverride?.homeGoals,
      awayGoals: scoreOverride?.awayGoals,
    });

    const briefingKey = refFix
      ? `${career.seasonYear}-${career.activeCompetitionId}-${refFix.id}`
      : undefined;

    setPressBoardModal({
      open: true,
      room,
      payload,
      launchMatchAfterSimMode,
      briefingKey,
    });
  };

  const handlePlayCareerMatch = (simulationMode = false, skipTrainingPrompt = false) => {
    if (!career || !activeComp || !userFixture) return;
    if (
      !simulationMode &&
      !skipTrainingPrompt &&
      activeComp.format === 'knockout' &&
      shouldAutoPromptKnockoutTraining()
    ) {
      setSetPieceTraining({ autoPrompt: true, pendingSimMode: simulationMode });
      return;
    }
    const briefingKey = `${career.seasonYear}-${career.activeCompetitionId}-${userFixture.id}`;
    if (decisiveMatchEval?.isDecisive && career.lastPreMatchBriefingKey !== briefingKey) {
      openPressBoardRoom('press', 'pre_match', simulationMode);
      return;
    }
    launchCareerMatchNow(career, simulationMode);
  };

  const handleSimulateRound = () => {
    if (!career || !activeComp) return;
    if (career.seasonState.championId) return;

    let nextSeason = career.seasonState;
    let simulatedSummary = '';
    let simMatchResult: {
      fixtureId: string;
      round: number;
      homeId: string;
      awayId: string;
      hg: number;
      ag: number;
    } | null = null;
    if (userFixture) {
      const h = CLUBS_BY_ID[userFixture.homeId];
      const a = CLUBS_BY_ID[userFixture.awayId];
      if (h && a) {
        const [hg, ag] = simulateScore(h, a, activeComp.format === 'league');
        nextSeason = applyMatchResultToSeason(nextSeason, activeComp, userFixture.id, hg, ag);
        simulatedSummary = `${h.shortName} ${hg} x ${ag} ${a.shortName}`;
        simMatchResult = {
          fixtureId: userFixture.id,
          round: userFixture.round,
          homeId: h.id,
          awayId: a.id,
          hg,
          ag,
        };
      }
    } else {
      const anyUnplayed = nextSeason.fixtures.find(
        (f) => f.round === nextSeason.currentRound && !f.played
      );
      if (anyUnplayed) {
        const h = CLUBS_BY_ID[anyUnplayed.homeId];
        const a = CLUBS_BY_ID[anyUnplayed.awayId];
        if (h && a) {
          const [hg, ag] = simulateScore(h, a, activeComp.format === 'league');
          nextSeason = applyMatchResultToSeason(nextSeason, activeComp, anyUnplayed.id, hg, ag);
        }
      }
    }

    const trophies = [...career.trophies];
    let budgetBonus = 0;
    const wonTitle = nextSeason.championId === career.clubId;
    if (wonTitle) {
      budgetBonus = career.phase === 'estadual' ? 12 : 28;
    }

    const simResultDelta = simMatchResult
      ? (simMatchResult.homeId === career.clubId
          ? simMatchResult.hg - simMatchResult.ag
          : simMatchResult.ag - simMatchResult.hg)
      : 0;

    // Update season stats with running match average ratings
    const simSquad = career.squad.map((p, idx) => {
      const prevS = p.seasonStats ?? {
        matches: 0,
        goals: 0,
        assists: 0,
        saves: 0,
        tackles: 0,
        passesCompleted: 0,
        passesAttempted: 0,
        shots: 0,
        yellowCards: 0,
        redCards: 0,
        avgRating: 6.6,
      };
      const prevC = p.careerStats ?? {
        matches: 0,
        goals: 0,
        assists: 0,
        saves: 0,
        tackles: 0,
        titles: 0,
      };
      if (idx >= 11) {
        return wonTitle ? { ...p, careerStats: { ...prevC, titles: prevC.titles + 1 } } : p;
      }
      const gAdd = p.position === 'ATA' && Math.random() < 0.25 ? 1 : p.position === 'MEI' && Math.random() < 0.14 ? 1 : 0;
      const aAdd = (p.position === 'MEI' || p.position === 'LD' || p.position === 'LE') && Math.random() < 0.18 ? 1 : 0;
      const sAdd = p.position === 'GOL' ? 2 + Math.floor(Math.random() * 3) : 0;
      const tAdd = p.position === 'ZAG' || p.position === 'VOL' ? 2 : 1;
      const pComp = 12 + Math.floor(Math.random() * 14);
      const matchRating = Math.max(
        5.5,
        Math.min(
          9.4,
          6.35 + gAdd * 0.85 + aAdd * 0.55 + Math.max(-0.45, Math.min(0.55, simResultDelta * 0.18)) + (Math.random() - 0.4) * 0.4
        )
      );
      const nextMatches = prevS.matches + 1;
      const nextAvgRating =
        Math.round(((prevS.avgRating * prevS.matches + matchRating) / nextMatches) * 100) / 100;
      return {
        ...p,
        seasonStats: {
          ...prevS,
          matches: nextMatches,
          goals: prevS.goals + gAdd,
          assists: prevS.assists + aAdd,
          saves: prevS.saves + sAdd,
          tackles: prevS.tackles + tAdd,
          passesCompleted: prevS.passesCompleted + pComp,
          passesAttempted: prevS.passesAttempted + pComp + 3,
          avgRating: nextAvgRating,
        },
        careerStats: {
          ...prevC,
          matches: prevC.matches + 1,
          goals: prevC.goals + gAdd,
          assists: prevC.assists + aAdd,
          saves: prevC.saves + sAdd,
          tackles: prevC.tackles + tAdd,
          titles: prevC.titles + (wonTitle ? 1 : 0),
        },
      };
    });

    const nextNews: CareerNewsItem[] = [...(career.careerNews ?? [])];
    if (simulatedSummary) {
      nextNews.unshift({
        id: `news-sim-${Date.now()}`,
        category: 'resultado',
        source: 'ge',
        headline: `${simulatedSummary} na rodada do ${activeComp.shortName}`,
        summary: wonTitle
          ? `É CAMPEÃO! ${activeClub.name} conquista o título oficial do ${activeComp.name}!`
          : `Partida simulada movimenta a classificação oficial.`,
        clubId: career.clubId,
        timestamp: 'Agora',
      });
    }

    if (wonTitle) {
      const standingRow = nextSeason.standings.find((s) => s.clubId === career.clubId);
      trophies.push({
        seasonYear: career.seasonYear,
        competitionName: activeComp.name,
        clubName: activeClub.name,
        clubId: career.clubId,
        coachName: career.managerName,
        formation: career.tactics.formation,
        campaignRecord: standingRow
          ? `${standingRow.won}V · ${standingRow.drawn}E · ${standingRow.lost}D · ${standingRow.gf} GP · ${standingRow.ga} GC`
          : undefined,
        decisiveScore: simulatedSummary || `Campeão ${career.seasonYear}`,
        squadSnapshot: buildChampionSquadSnapshot(simSquad),
      });
    }

    let nextMatchHistory = career.matchHistory ?? [];
    if (simMatchResult) {
      const gf = simMatchResult.homeId === career.clubId ? simMatchResult.hg : simMatchResult.ag;
      const ga = simMatchResult.homeId === career.clubId ? simMatchResult.ag : simMatchResult.hg;
      const clubMatchAvg = computeClubMatchRating({
        goalsFor: gf,
        goalsAgainst: ga,
        squad: simSquad,
      });
      const trendPoint = createCareerMatchTrendPoint({
        career,
        comp: activeComp,
        fixtureId: simMatchResult.fixtureId,
        round: simMatchResult.round,
        homeClubId: simMatchResult.homeId,
        awayClubId: simMatchResult.awayId,
        homeGoals: simMatchResult.hg,
        awayGoals: simMatchResult.ag,
        avgRating: clubMatchAvg,
      });
      if (!nextMatchHistory.some((m) => m.id === trendPoint.id)) {
        nextMatchHistory = [...nextMatchHistory, trendPoint];
      }
    }

    const academyPatch = advanceYouthAcademyOnRound(
      { ...career, careerNews: nextNews.slice(0, 14) },
      activeClub
    );

    const realismPatch = simMatchResult
      ? applyCareerMatchRealismPatch({
          career: { ...career, ...academyPatch },
          updatedSquad: simSquad,
          opponentClubId:
            simMatchResult.homeId === career.clubId ? simMatchResult.awayId : simMatchResult.homeId,
          goalsFor: simMatchResult.homeId === career.clubId ? simMatchResult.hg : simMatchResult.ag,
          goalsAgainst: simMatchResult.homeId === career.clubId ? simMatchResult.ag : simMatchResult.hg,
          isHome: simMatchResult.homeId === career.clubId,
        })
      : {};
    const titleSponsorBonus = wonTitle ? career.sponsor?.titleBonus ?? 0 : 0;

    const updated = syncObjectivesAndConfidence({
      ...career,
      ...academyPatch,
      ...realismPatch,
      seasonState: nextSeason,
      squad: realismPatch.squad ?? simSquad,
      matchHistory: nextMatchHistory,
      budgetMillions:
        Math.round(((realismPatch.budgetMillions ?? career.budgetMillions) + budgetBonus + titleSponsorBonus) * 10) / 10,
      trophies,
      incomingOffers:
        nextSeason.currentRound % 3 === 1
          ? generateIncomingOffers(career.clubId, realismPatch.squad ?? simSquad)
          : career.incomingOffers ?? [],
      trainingPoints: Math.min(12, career.trainingPoints + 1),
      scoutingPoints: Math.min(8, (career.scoutingPoints ?? 4) + 2),
    });

    setPressTakenThisRound(false);
    onUpdateCareer(updated);

    if (simMatchResult && decisiveMatchEval?.isDecisive) {
      const isUserHomeSim = simMatchResult.homeId === updated.clubId;
      const oppClub =
        CLUBS_BY_ID[isUserHomeSim ? simMatchResult.awayId : simMatchResult.homeId] ?? CLUBS[1];
      const postPayload = buildPressBoardSessionPayload({
        timing: 'post_match',
        club: activeClub,
        opponentClub: oppClub,
        competition: activeComp,
        seasonState: updated.seasonState,
        isUserHome: isUserHomeSim,
        speakerTitle: updated.managerName,
        boardConfidence: updated.boardConfidence,
        teamMorale: updated.teamMorale ?? 78,
        budgetMillions: updated.budgetMillions,
        homeGoals: simMatchResult.hg,
        awayGoals: simMatchResult.ag,
        tactics: updated.tactics,
      });
      setPressBoardModal({
        open: true,
        room: 'press',
        payload: postPayload,
        launchMatchAfterSimMode: null,
      });
    }
  };

  const handleSimulateRestOfTournament = () => {
    if (!career || !activeComp || career.seasonState.championId) return;
    let nextSeason = career.seasonState;
    let guard = 0;
    while (!nextSeason.championId && guard < 40) {
      guard++;
      const nextFix = nextSeason.fixtures.find(
        (f) => f.round === nextSeason.currentRound && !f.played
      );
      if (!nextFix) break;
      const h = CLUBS_BY_ID[nextFix.homeId];
      const a = CLUBS_BY_ID[nextFix.awayId];
      if (!h || !a) break;
      const [hg, ag] = simulateScore(h, a, activeComp.format === 'league');
      nextSeason = applyMatchResultToSeason(nextSeason, activeComp, nextFix.id, hg, ag);
    }
    const next = syncObjectivesAndConfidence({
      ...career,
      seasonState: nextSeason,
    });
    onUpdateCareer(next);
  };

  const handleAdvancePhaseOrSeason = () => {
    if (!career) return;
    const club = CLUBS_BY_ID[career.clubId] ?? CLUBS[0];
    const currentDiv = career.currentNationalDivision ?? club.nationalDivision ?? 'A';
    const completedSnapshot = createCareerSeasonSummary(career, activeComp);
    const prevSeasonHistory = career.seasonHistory ?? [];
    const nextSeasonHistory = prevSeasonHistory.some((s) => s.id === completedSnapshot.id)
      ? prevSeasonHistory
      : [...prevSeasonHistory, completedSnapshot];

    if (career.phase === 'estadual') {
      const nationalComp = findNationalCompetitionForClub(club, currentDiv);
      const nextSeasonState = createSeasonState(nationalComp, club.id);
      const next: CareerState = {
        ...career,
        currentNationalDivision: club.isWorldClub || club.isNationalTeam ? undefined : currentDiv,
        phase: 'nacional',
        activeCompetitionId: nationalComp.id,
        seasonState: nextSeasonState,
        seasonHistory: nextSeasonHistory,
        budgetMillions: Math.round((career.budgetMillions + 8) * 10) / 10,
        incomingOffers: generateIncomingOffers(club.id, career.squad),
        careerNews: [
          {
            id: `news-nat-${Date.now()}`,
            category: 'resultado' as const,
            source: 'SporTV' as const,
            headline: `${club.name} estreia no ${nationalComp.name} ${career.seasonYear}`,
            summary: `Diretoria libera R$ 8,0M extras para a disputa nacional (${formatClubDivisionLabel(club, currentDiv)}).`,
            clubId: club.id,
            timestamp: 'Agora',
          },
          ...(career.careerNews ?? []),
        ].slice(0, 14),
        objectives: createCareerObjectives(club, nationalComp, career.seasonYear, career.strategy),
        trainingPoints: Math.min(12, career.trainingPoints + 2),
        transferWindowOpen: true,
        transferWindowRoundsLeft: 6,
      };
      onUpdateCareer(next);
    } else {
      const divEval = evaluateSeasonDivisionChange({
        club,
        comp: activeComp,
        seasonState: career.seasonState,
        seasonYear: career.seasonYear,
        currentDivision: currentDiv,
      });
      const nextDiv = divEval.nextDivision;
      const divChange = divEval.change;
      const promoBonus = divChange?.type === 'promoted' ? 6 : 0;

      const nextYear = career.seasonYear + 1;
      const estadualComp = findStateCompetitionForClub(club);
      const nextSeasonState = createSeasonState(estadualComp, club.id);

      // Return expired loan players, retire veterans (36+), and age remaining squad
      const retiredNames: string[] = [];
      const agedSquad = career.squad
        .filter((p) => !p.onLoanFromClubId || (p.loanSeasonsLeft ?? 1) > 1)
        .filter((p, _i, arr) => {
          const nextAge = (p.age ?? 23) + 1;
          if (!p.isCustomPlayer && nextAge >= 37 && arr.length - retiredNames.length > 15) {
            retiredNames.push(p.name);
            return false;
          }
          return true;
        })
        .map((p) => {
          const age = (p.age ?? 23) + 1;
          const boost = age <= 23 && p.rating < (p.potential ?? 86) ? 1 : 0;
          return {
            ...p,
            age,
            contractYears: Math.max(1, (p.contractYears ?? 2) - 1),
            loanSeasonsLeft: p.onLoanFromClubId ? (p.loanSeasonsLeft ?? 1) - 1 : undefined,
            stamina: 96,
            yellowAccumulated: 0,
            suspendedMatches: 0,
            injuredMatches: 0,
            injurySeverity: undefined,
            rating: Math.min(95, p.rating + boost),
            pace: Math.min(96, p.pace + boost),
            shooting: Math.min(96, p.shooting + boost),
            passing: Math.min(96, p.passing + boost),
            seasonStats: {
              matches: 0,
              goals: 0,
              assists: 0,
              saves: 0,
              tackles: 0,
              passesCompleted: 0,
              passesAttempted: 0,
              shots: 0,
              yellowCards: 0,
              redCards: 0,
              avgRating: 6.6,
            },
          };
        });

      // Generate 2 fresh 17-year-old Regens on new season (#5)
      const regenPositions: PlayerPosition[] = ['ATA', 'MEI'];
      const regenNames = ['Kauã Henrique', 'Enzo Gabriel', 'Davi Lucca', 'Ryan Matheus'];
      const usedNums = new Set(agedSquad.map((p) => p.number));
      let nextFreeNum = 32;
      const regens: SquadPlayer[] = regenPositions.map((pos, rIdx) => {
        while (usedNums.has(nextFreeNum)) nextFreeNum++;
        usedNums.add(nextFreeNum);
        const baseOvr = Math.max(64, Math.min(73, club.rating.ovr - 8 + rIdx));
        return {
          id: `regen-${club.id}-${nextYear}-${rIdx}`,
          number: nextFreeNum++,
          name: regenNames[(nextYear + rIdx) % regenNames.length],
          position: pos,
          rating: baseOvr,
          pace: baseOvr + 6,
          shooting: pos === 'ATA' ? baseOvr + 5 : baseOvr + 1,
          passing: pos === 'MEI' ? baseOvr + 6 : baseOvr + 1,
          dribbling: baseOvr + 5,
          defending: 42,
          physical: baseOvr - 2,
          age: 17,
          potential: Math.min(92, baseOvr + 14),
          marketValue: 2.8,
          wageThousands: 28,
          contractYears: 4,
          releaseClauseMillions: 18,
          stamina: 98,
          morale: 85,
          skinTone: rIdx % 2 === 0 ? '#a86e46' : '#d9a47e',
          hairColor: '#181512',
        };
      });
      const refreshedSquad = [...agedSquad, ...regens];

      const seasonYouthPatch = advanceYouthAcademyOnNewSeason(career, club);
      const promoNews: CareerNewsItem[] =
        divChange?.type === 'promoted'
          ? [
              {
                id: `news-promo-${Date.now()}`,
                category: 'resultado',
                source: 'ge',
                headline: `ACESSO HISTÓRICO! ${club.name} garante vaga na ${formatClubDivisionLabel(club, nextDiv)}!`,
                summary: `Com o ${divChange.finishPos}º lugar no ${divChange.competitionName}, a equipe sobe da ${formatClubDivisionLabel(club, divChange.from)} para a ${formatClubDivisionLabel(club, nextDiv)} (+R$ 6,0M de bônus).`,
                clubId: club.id,
                timestamp: 'Agora',
              },
            ]
          : divChange?.type === 'relegated'
          ? [
              {
                id: `news-rel-${Date.now()}`,
                category: 'resultado',
                source: 'ge',
                headline: `${club.name} cai para a ${formatClubDivisionLabel(club, nextDiv)} após ${divChange.finishPos}º lugar`,
                summary: `Diretoria reformula elenco para buscar o retorno imediato na temporada ${nextYear}.`,
                clubId: club.id,
                timestamp: 'Agora',
              },
            ]
          : [];

      const retireNews: CareerNewsItem[] =
        retiredNames.length > 0
          ? [
              {
                id: `news-ret-${Date.now()}`,
                category: 'tecnico',
                source: 'SporTV',
                headline: `Aposentadoria oficial: ${retiredNames.join(', ')} encerra(m) ciclo no ${club.shortName}`,
                summary: `Novas promessas (regens) de 17 anos subiram para compor o elenco na temporada ${nextYear}.`,
                clubId: club.id,
                timestamp: 'Elenco',
              },
            ]
          : [];

      const mergedNews: CareerNewsItem[] = [
        ...promoNews,
        ...retireNews,
        {
          id: `news-yr-${Date.now()}`,
          category: 'transferencia' as const,
          source: 'Transfermarkt BR' as const,
          headline: `Temporada ${nextYear}: ${club.name} (${formatClubDivisionLabel(club, nextDiv)}) abre janela com R$ ${(14 + promoBonus).toFixed(0)}M`,
          summary: `Base atualizada, regens integrados ao elenco e lista de reforços pronta para o ${estadualComp.shortName}.`,
          clubId: club.id,
          timestamp: 'Agora',
        },
        ...(seasonYouthPatch.careerNews ?? career.careerNews ?? []),
      ].slice(0, 14);

      const next: CareerState = {
        ...career,
        ...seasonYouthPatch,
        currentNationalDivision: club.isWorldClub || club.isNationalTeam ? undefined : nextDiv,
        lastDivisionChange: divChange && divChange.type !== 'stayed' ? divChange : career.lastDivisionChange,
        seasonYear: nextYear,
        phase: 'estadual',
        activeCompetitionId: estadualComp.id,
        seasonState: nextSeasonState,
        seasonHistory: nextSeasonHistory,
        squad: refreshedSquad,
        budgetMillions: Math.round((career.budgetMillions + 14 + promoBonus) * 10) / 10,
        transferMarket: generateTransferMarket(club.id, career.strategy, career.scoutedTargetKeys ?? []),
        incomingOffers: generateIncomingOffers(club.id, refreshedSquad),
        careerNews: mergedNews,
        objectives: createCareerObjectives(club, estadualComp, nextYear, career.strategy),
        trainingPoints: Math.min(12, career.trainingPoints + 3),
        scoutingPoints: Math.min(8, (career.scoutingPoints ?? 4) + 3),
        youthPromotedCount: 0,
        transferWindowOpen: true,
        transferWindowRoundsLeft: 6,
      };
      onUpdateCareer(next);
    }
  };

  const handleTrainProspect = (prospectId: string) => {
    if (!career || career.trainingPoints <= 0) return;
    const gain = career.strategy === 'base_talent' ? 50 : 36;

    const updatedAcademy = career.youthAcademy.map((y) => {
      if (y.id !== prospectId) return y;
      let nextProg = y.trainingProgress + gain;
      let nextRating = y.rating;
      const attrs = { ...(y.attributes ?? buildYouthAttributes(y.position, y.rating)) };
      if (nextProg >= 100 && nextRating < y.potential) {
        nextProg -= 100;
        nextRating = Math.min(y.potential, nextRating + 1);
        const focus = y.trainingFocus ?? 'balanced';
        if (focus === 'attack') attrs.shooting = Math.min(95, attrs.shooting + 2);
        else if (focus === 'playmaking') attrs.passing = Math.min(95, attrs.passing + 2);
        else if (focus === 'defense') attrs.defending = Math.min(95, attrs.defending + 2);
        else if (focus === 'physical') attrs.physical = Math.min(95, attrs.physical + 2);
        else {
          attrs.pace = Math.min(95, attrs.pace + 1);
          attrs.passing = Math.min(95, attrs.passing + 1);
        }
      }
      return {
        ...y,
        trainingProgress: Math.min(99, nextProg),
        rating: Math.min(y.potential, nextRating),
        attributes: attrs,
      };
    });

    onUpdateCareer({
      ...career,
      trainingPoints: career.trainingPoints - 1,
      youthAcademy: updatedAcademy,
    });
  };

  const handlePromoteProspect = (prospectId: string, contractYears = 4) => {
    if (!career) return;
    const prospect = career.youthAcademy.find((y) => y.id === prospectId);
    if (!prospect) return;

    const usedNumbers = new Set(career.squad.map((p) => p.number));
    const newPro = buildPromotedSeniorPlayer(prospect, usedNumbers, contractYears);
    const newsItem: CareerNewsItem = {
      id: `news-prom-${Date.now()}`,
      category: 'tecnico',
      source: 'ge',
      headline: `Joia da base! ${activeClub.shortName} promove ${prospect.name} ao profissional`,
      summary: `Após ${prospect.seasonsInAcademy ?? 1} temporada(s) na academia, atleta assina por ${contractYears} anos com camisa #${newPro.number}.`,
      clubId: career.clubId,
      timestamp: 'Agora',
    };

    const next = syncObjectivesAndConfidence({
      ...career,
      squad: [...career.squad, newPro],
      youthAcademy: career.youthAcademy.filter((y) => y.id !== prospectId),
      youthPromotedCount: career.youthPromotedCount + 1,
      careerNews: [newsItem, ...(career.careerNews ?? [])].slice(0, 14),
    });
    onUpdateCareer(next);
  };

  const openRenewContractModal = (player: SquadPlayer) => {
    setRenewModalPlayer(player);
    setRenewAddYears(2);
    setRenewWage(Math.round((player.wageThousands ?? 65) * 1.15));
  };

  const handleConfirmRenewContract = () => {
    if (!career || !renewModalPlayer) return;
    const pid = renewModalPlayer.id ?? renewModalPlayer.name;
    const res = renewPlayerContractInCareer(career, pid, renewAddYears, renewWage);
    setActionToast(res.message);
    if (res.ok) {
      onUpdateCareer(res.nextCareer);
      setRenewModalPlayer(null);
    }
  };

  const handleWeeklyTraining = (focus: WeeklyTrainingFocus) => {
    if (!career) return;
    const res = applyWeeklyTrainingToCareer(career, focus);
    onUpdateCareer(res.nextCareer);
    setActionToast(res.message);
  };

  const handleUpgradeFacility = (key: keyof ClubFacilities) => {
    if (!career) return;
    const res = upgradeFacilityInCareer(career, key);
    if (res.ok) onUpdateCareer(res.nextCareer);
    setActionToast(res.message);
  };

  const handleSellPlayer = (idx: number) => {
    if (!career || career.squad.length <= 11) return;
    const target = career.squad[idx];
    if (!target || target.isCustomPlayer) return;
    const value = target.marketValue ?? Math.max(2, Math.round((target.rating - 56) * 1.1));
    onUpdateCareer({
      ...career,
      budgetMillions: Math.round((career.budgetMillions + value) * 10) / 10,
      squad: career.squad.filter((_, i) => i !== idx),
    });
  };

  const handleSwapPlayers = (idx: number) => {
    if (!career) return;
    if (swapIdx === null) {
      setSwapIdx(idx);
      return;
    }
    if (swapIdx === idx) {
      setSwapIdx(null);
      return;
    }
    const nextSquad = [...career.squad];
    const temp = nextSquad[swapIdx];
    nextSquad[swapIdx] = nextSquad[idx];
    nextSquad[idx] = temp;
    setSwapIdx(null);
    onUpdateCareer({ ...career, squad: nextSquad });
  };

  const handleChangePlayerPosition = (idx: number, newPos: PlayerPosition) => {
    if (!career) return;
    const nextSquad = career.squad.map((p, i) => (i === idx ? { ...p, position: newPos } : p));
    onUpdateCareer({ ...career, squad: nextSquad });
  };

  const handleAutoLineup = () => {
    if (!career) return;
    const arranged = autoArrangeBestLineup(career.squad, career.tactics.formation);
    setSwapIdx(null);
    onUpdateCareer({ ...career, squad: arranged });
  };

  const handleApplyAnalyticsTactics = (nextTactics: TeamTactics, autoArrange = false) => {
    if (!career) return;
    const nextSquad = autoArrange
      ? autoArrangeBestLineup(career.squad, nextTactics.formation)
      : career.squad;
    setSwapIdx(null);
    onUpdateCareer({
      ...career,
      tactics: {
        ...nextTactics,
        substitutionPlan:
          nextTactics.substitutionPlan ??
          career.tactics.substitutionPlan ??
          career.substitutionPlan ??
          DEFAULT_SUBSTITUTION_PLAN,
      },
      squad: nextSquad,
    });
  };

  const handlePromoteBenchPlayer = (starter: SquadPlayer, challenger: SquadPlayer) => {
    if (!career) return;
    const sIdx = career.squad.findIndex(
      (p) => (p.id && starter.id ? p.id === starter.id : p.name === starter.name && p.number === starter.number)
    );
    const cIdx = career.squad.findIndex(
      (p) => (p.id && challenger.id ? p.id === challenger.id : p.name === challenger.name && p.number === challenger.number)
    );
    if (sIdx === -1 || cIdx === -1) return;
    const nextSquad = [...career.squad];
    nextSquad[sIdx] = challenger;
    nextSquad[cIdx] = starter;
    setSwapIdx(null);
    onUpdateCareer({ ...career, squad: nextSquad });
  };

  const activeSubPlan: SubstitutionPlan =
    career?.substitutionPlan ?? career?.tactics.substitutionPlan ?? DEFAULT_SUBSTITUTION_PLAN;

  const handleUpdateSubPlan = (patch: Partial<SubstitutionPlan>) => {
    if (!career) return;
    const nextPlan: SubstitutionPlan = {
      ...activeSubPlan,
      ...patch,
    };
    onUpdateCareer({
      ...career,
      substitutionPlan: nextPlan,
      tactics: {
        ...career.tactics,
        substitutionPlan: nextPlan,
      },
    });
  };

  const handleAddPlannedSub = () => {
    if (!career || activeSubPlan.plannedSubs.length >= 5) return;
    const starters = career.squad.slice(0, 11);
    const reserves = career.squad.slice(11);
    if (!starters.length || !reserves.length) return;
    const outId = planOutId || (starters[starters.length - 1].id ?? `${career.clubId}-p-10`);
    const inId = planInId || (reserves[0].id ?? `${career.clubId}-p-11`);
    const newRule: PlannedSubstitutionRule = {
      id: `psub-${Date.now()}`,
      outPlayerId: outId,
      inPlayerId: inId,
      minute: planMinute,
      condition: planCondition,
    };
    handleUpdateSubPlan({
      plannedSubs: [...activeSubPlan.plannedSubs, newRule].sort((a, b) => a.minute - b.minute),
    });
  };

  const handleRemovePlannedSub = (ruleId: string) => {
    handleUpdateSubPlan({
      plannedSubs: activeSubPlan.plannedSubs.filter((r) => r.id !== ruleId),
    });
  };

  // Setup Wizard Screen
  if (showWizard || !career) {
    if (showClubCreator) {
      return (
        <ClubCreatorPanel
          customPlayer={customPlayer}
          initialManagerName={managerName}
          initialStrategy={strategy}
          onCancel={() => setShowClubCreator(false)}
          onCreateAndStart={({ club, managerName: nextMgr, strategy: nextStrat, includeCustomPlayer }) => {
            const effectiveCustomPlayer =
              includeCustomPlayer && customPlayer
                ? { ...customPlayer, assignedClubId: club.id }
                : null;
            if (includeCustomPlayer && customPlayer) {
              onAssignCustomPlayerClub?.(club.id);
            }
            setSelectedClubId(club.id);
            setManagerName(nextMgr);
            setStrategy(nextStrat);
            setCustomClubsVersion((v) => v + 1);
            const next = createInitialCareerState(club, nextMgr, nextStrat, effectiveCustomPlayer);
            onUpdateCareer(next);
            setShowClubCreator(false);
            setShowWizard(false);
            setTab('temporada');
          }}
        />
      );
    }

    if (showCareerGlobe) {
      return (
        <WorldGlobe3D
          mode="career_pick"
          title="Modo Carreira Mundial · Escolha Seu Clube no Planeta 3D"
          subtitle="Clique em qualquer clube nos 6 continentes para assumir o comando e negociar estratégia"
          initialSelectedClubId={selectedClubId}
          customPlayer={customPlayer}
          onBack={() => setShowCareerGlobe(false)}
          onCreateClub={() => {
            setShowCareerGlobe(false);
            setShowClubCreator(true);
          }}
          onSelectClub={(club) => {
            setSelectedClubId(club.id);
            setShowCareerGlobe(false);
          }}
        />
      );
    }

    return (
      <div className="min-h-screen bg-[#070b0e] text-slate-100 p-6 md:p-10">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4 mb-6">
            <button
              onClick={() => {
                if (career) setShowWizard(false);
                else onBack();
              }}
              className="flex items-center gap-2 text-sm font-semibold text-slate-300 hover:text-white cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              {career ? 'Voltar para Carreira Atual' : 'Voltar ao Início'}
            </button>
            <div className="flex flex-wrap items-center gap-2.5">
              {onSwitchToPlayerCareer && (
                <button
                  type="button"
                  onClick={onSwitchToPlayerCareer}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-amber-300 font-bold text-xs cursor-pointer whitespace-nowrap shrink-0"
                >
                  <User className="w-4 h-4" />
                  Ir para Carreira de Jogador
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowClubCreator(true)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs cursor-pointer whitespace-nowrap shrink-0 shadow-lg"
              >
                <Plus className="w-4 h-4" />
                Criar Clube
              </button>
              <button
                type="button"
                onClick={() => setShowCareerGlobe(true)}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer whitespace-nowrap shrink-0"
              >
                <Globe className="w-4 h-4" />
                Escolher Clube no Mapa-Múndi 3D
              </button>
              <div className="hidden sm:block text-xs font-bold tracking-wider text-emerald-400 uppercase">
                Carreira de Técnico 2026
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-[#0d1519] border border-white/10 rounded-xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <h1 className="font-display font-extrabold text-3xl text-white">
                    Assuma o Comando de um Clube Mundial
                  </h1>
                  <p className="text-xs text-slate-400">
                    Dispute ligas nacionais, Estaduais BR, Champions League, Libertadores e o Mundial FIFA ({ONLY_CLUBS.length} clubes por país).
                  </p>
                </div>
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={clubQuery}
                    onChange={(e) => setClubQuery(e.target.value)}
                    placeholder="Clube, país, liga ou UF..."
                    className="pl-9 pr-3 py-2 rounded-lg bg-[#070b0e] border border-white/10 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 mb-2">
                <div className="flex flex-wrap gap-1.5 flex-1">
                  {(['Todos', 'América do Sul', 'Europa', 'América do Norte', 'África', 'Ásia', 'Oceania'] as const).map(
                    (cont) => (
                      <button
                        key={cont}
                        onClick={() => {
                          setWizardContinentFilter(cont);
                          setWizardCountryFilter('Todos');
                        }}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                          wizardContinentFilter === cont
                            ? 'bg-sky-400 text-slate-950'
                            : 'bg-[#090f12] border border-white/10 text-slate-300 hover:border-white/25'
                        }`}
                      >
                        {cont}
                      </button>
                    )
                  )}
                </div>

                <select
                  aria-label="Separar clubes por país"
                  value={wizardCountryFilter}
                  onChange={(e) => {
                    const nextCountry = e.target.value;
                    setWizardCountryFilter(nextCountry);
                    if (nextCountry !== 'Todos' && nextCountry !== 'Brasil') {
                      setWizardDivFilter('Todos');
                    }
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-[#090f12] border border-emerald-500/35 text-[11px] font-bold text-white focus:outline-none focus:border-emerald-400"
                >
                  <option value="Todos">Todos os Países ({wizardCountryOptions.length})</option>
                  {wizardCountryOptions.map((opt) => (
                    <option key={opt.key} value={opt.key}>
                      {opt.label} ({opt.count})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap gap-1.5 mb-3">
                {(
                  [
                    ['Todos', `Todos (${filteredWizardClubs.length})`],
                    ['criados', 'Clubes Criados'],
                    ['internacional', 'Ligas Internacionais'],
                    ['A', 'BR Série A'],
                    ['B', 'BR Série B'],
                    ['C', 'BR Série C'],
                    ['D', 'BR Série D'],
                    ['sem_divisao', 'Sem Divisão'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => {
                      setWizardDivFilter(id);
                      if (id !== 'Todos' && id !== 'internacional' && id !== 'criados' && wizardCountryFilter !== 'Brasil') {
                        setWizardCountryFilter('Brasil');
                      }
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                      wizardDivFilter === id
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-[#090f12] border border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    {label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setShowClubCreator(true)}
                  className="ml-auto flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/50 text-[11px] font-extrabold text-amber-200 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3 h-3" />
                  Criar Novo Clube
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[430px] overflow-y-auto pr-1">
                {filteredWizardClubs.length === 0 && (
                  <div className="col-span-full py-10 px-4 text-center rounded-lg bg-[#090f12] border border-white/10 space-y-2">
                    <div className="text-sm font-bold text-slate-200">
                      {wizardDivFilter === 'criados'
                        ? 'Você ainda não fundou nenhum clube personalizado.'
                        : 'Nenhum clube encontrado com esses filtros.'}
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowClubCreator(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Criar Meu Clube Agora
                    </button>
                  </div>
                )}
                {filteredWizardClubs.map((club) => {
                  const selected = club.id === selectedClubId;
                  const natDivLabel = formatClubDivisionLabel(club);
                  const stDivLabel =
                    !club.isWorldClub && club.stateDivision && club.stateDivision > 1
                      ? ` · ${club.stateDivision}ª Div. Est.`
                      : '';
                  const isCustom = Boolean(club.isCustomClub || club.id.startsWith('custom_club_'));
                  return (
                    <div
                      key={club.id}
                      onClick={() => setSelectedClubId(club.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedClubId(club.id);
                        }
                      }}
                      className={`flex items-center justify-between p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'bg-emerald-500/15 border-emerald-400 text-white'
                          : 'bg-[#090f12] border-white/8 hover:border-white/25 text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <ClubCrest club={club} size={36} />
                        <div className="min-w-0">
                          <div className="text-sm font-bold truncate">
                            {club.name}
                            {isCustom ? <span className="text-[10px] text-amber-300 ml-1.5">· Criado</span> : null}
                          </div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {club.city} · {club.countryName ?? club.state} · <span className={!club.isWorldClub && club.nationalDivision === 'sem_divisao' ? 'text-amber-300' : 'text-emerald-400'}>{natDivLabel}{stDivLabel}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 ml-2">
                        <div className="flex items-center gap-1 bg-black/30 px-1.5 py-1 rounded border border-white/5">
                          <img
                            src={club.kitHomeUrl}
                            alt={`${club.shortName} Titular`}
                            className="w-4 h-5 object-contain"
                            loading="lazy"
                          />
                          <img
                            src={club.kitAwayUrl}
                            alt={`${club.shortName} Reserva`}
                            className="w-4 h-5 object-contain"
                            loading="lazy"
                          />
                        </div>
                        <span className="font-mono-tabular font-extrabold text-sm text-amber-400">
                          {club.rating.ovr}
                        </span>
                        {isCustom && (
                          <>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingVisualClub(club);
                              }}
                              title="Editar escudo e uniformes"
                              aria-label={`Personalizar ${club.name}`}
                              className="p-1 rounded bg-amber-400/15 hover:bg-amber-400/35 text-amber-300 cursor-pointer"
                            >
                              <Palette className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteCustomClub(club.id);
                                if (selectedClubId === club.id) {
                                  setSelectedClubId(ONLY_CLUBS[0]?.id ?? 'flamengo');
                                }
                                setCustomClubsVersion((v) => v + 1);
                              }}
                              title="Excluir clube criado"
                              aria-label={`Excluir ${club.name}`}
                              className="p-1 rounded bg-rose-500/15 hover:bg-rose-500/35 text-rose-300 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-4">
              <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-4">
                <div className="flex items-center gap-3 pb-3 border-b border-white/10">
                  <ClubCrest club={activeClub} size={52} />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs text-emerald-400 font-semibold uppercase">
                      {activeClub.countryName ?? 'Brasil'} · {formatClubDivisionLabel(activeClub)}
                    </div>
                    <div className="font-display font-extrabold text-2xl text-white truncate">{activeClub.name}</div>
                    <div className="text-xs text-slate-400 truncate">
                      {findStateCompetitionForClub(activeClub).shortName} · {findNationalCompetitionForClub(activeClub).shortName}
                    </div>
                  </div>
                </div>

                {/* Official Crest + Home & Away Kits Showcase */}
                <div className="space-y-2">
                  <div className="grid grid-cols-4 gap-2 p-2.5 rounded-lg bg-[#080e11] border border-white/10">
                    <div className="flex flex-col items-center justify-center py-1.5 rounded bg-white/[0.03]">
                      <ClubCrest club={activeClub} size={42} />
                      <span className="text-[10px] font-semibold text-slate-300 mt-1.5">Escudo</span>
                    </div>
                    <div className="flex flex-col items-center justify-center py-1.5 rounded bg-white/[0.03]">
                      <KitPreviewSvg club={activeClub} kitChoice="home" size="sm" />
                      <span className="text-[10px] font-semibold text-slate-300 mt-1">Titular (1)</span>
                    </div>
                    <div className="flex flex-col items-center justify-center py-1.5 rounded bg-white/[0.03]">
                      <KitPreviewSvg club={activeClub} kitChoice="away" size="sm" />
                      <span className="text-[10px] font-semibold text-slate-300 mt-1">Reserva (2)</span>
                    </div>
                    <div className="flex flex-col items-center justify-center py-1.5 rounded bg-white/[0.03]">
                      <KitPreviewSvg club={activeClub} kitChoice="third" size="sm" />
                      <span className="text-[10px] font-semibold text-slate-300 mt-1">3º Alt.</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingVisualClub(activeClub)}
                    className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#080e11] hover:bg-[#111c22] border border-amber-400/35 text-amber-300 font-bold text-xs cursor-pointer transition-colors"
                  >
                    <Palette className="w-3.5 h-3.5" />
                    Personalizar Escudo e Uniformes deste Clube
                  </button>
                </div>

                {customPlayer && customPlayer.assignedClubId === activeClub.id && (
                  <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200">
                    Seu jogador criado <strong>#{customPlayer.number} {customPlayer.name}</strong> será integrado automaticamente ao elenco titular!
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">Nome do Técnico</label>
                  <input
                    value={managerName}
                    onChange={(e) => setManagerName(e.target.value)}
                    maxLength={28}
                    className="w-full px-3 py-2.5 rounded-lg bg-[#070b0e] border border-white/15 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-2">
                    Estratégia de Longo Prazo do Clube
                  </label>
                  <div className="space-y-2">
                    {CAREER_STRATEGIES.map((st) => (
                      <button
                        key={st.id}
                        onClick={() => setStrategy(st.id)}
                        className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                          strategy === st.id
                            ? 'bg-emerald-500/15 border-emerald-400'
                            : 'bg-[#090f12] border-white/8 hover:border-white/25'
                        }`}
                      >
                        <div className="text-xs font-bold text-white">{st.title}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{st.subtitle}</div>
                        <div className="text-[11px] text-amber-300 mt-1">{st.bonusDesc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  onClick={handleStartNewCareer}
                  className="w-full py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm tracking-wide transition-colors cursor-pointer"
                >
                  Assinar Contrato e Iniciar Carreira
                </button>
              </div>
            </div>
          </div>
        </div>
        {visualEditorModal}
      </div>
    );
  }

  const effectiveOvr = getClubEffectiveOverall(career.squad);
  const incomingOffers = career.incomingOffers ?? [];
  const careerNews = career.careerNews ?? [];

  return (
    <div className="min-h-screen bg-[#070b0e] text-slate-100">
      {/* Player Skill Radar & Bio Inspection Modal */}
      {inspectedPlayer && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-xl bg-[#0d1519] border border-white/15 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-3.5">
                <PlayerAvatarPhoto
                  name={inspectedPlayer.player.name}
                  clubName={inspectedPlayer.clubName}
                  playerPhotoUrl={inspectedPlayer.player.playerPhotoUrl ?? inspectedPlayer.player.photoUrl}
                  number={inspectedPlayer.player.number}
                  primaryColor={inspectedPlayer.accentColor}
                  size="xl"
                />
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                    {inspectedPlayer.clubName} · #{inspectedPlayer.player.number}
                  </div>
                  <h3 className="font-display font-extrabold text-2xl text-white">
                    {inspectedPlayer.player.name}
                  </h3>
                  <div className="text-xs text-slate-300 mt-0.5">
                    {inspectedPlayer.player.position} · {inspectedPlayer.player.age ?? 24} anos ·{' '}
                    <span className="font-bold text-amber-400">OVR {inspectedPlayer.player.rating}</span>
                    {inspectedPlayer.player.potential ? (
                      <span className="text-sky-300 ml-2">POT {inspectedPlayer.player.potential}</span>
                    ) : null}
                  </div>
                </div>
              </div>
              <button
                onClick={() => setInspectedPlayer(null)}
                className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
                aria-label="Fechar ficha do atleta"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="rounded-xl bg-[#080e11] border border-white/10 p-2">
                <PlayerRadarChart
                  player={inspectedPlayer.player}
                  accentColor={inspectedPlayer.accentColor || '#10b981'}
                  size={210}
                />
              </div>

              <div className="space-y-2 text-xs">
                {[
                  ['Velocidade (VEL)', inspectedPlayer.player.pace],
                  ['Finalização (CHU)', inspectedPlayer.player.shooting],
                  ['Passe (PAS)', inspectedPlayer.player.passing],
                  ['Drible (DRI)', inspectedPlayer.player.dribbling ?? Math.max(52, inspectedPlayer.player.rating - 2)],
                  ['Defesa (DEF)', inspectedPlayer.player.defending ?? Math.max(40, inspectedPlayer.player.rating - 10)],
                  ['Físico (FÍS)', inspectedPlayer.player.physical ?? Math.max(54, inspectedPlayer.player.rating - 3)],
                ].map(([label, val]) => (
                  <div key={String(label)}>
                    <div className="flex justify-between text-[11px] mb-0.5">
                      <span className="text-slate-300">{label}</span>
                      <span className="font-mono-tabular font-bold text-white">{val}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-emerald-400"
                        style={{ width: `${Math.min(100, Number(val))}%` }}
                      />
                    </div>
                  </div>
                ))}

                <div className="pt-2 border-t border-white/10 grid grid-cols-2 gap-1.5 text-[11px] text-slate-300">
                  <div>
                    Salário: <strong className="text-white">R${inspectedPlayer.player.wageThousands ?? 80}k</strong>
                  </div>
                  <div>
                    Contrato: <strong className="text-white">{inspectedPlayer.player.contractYears ?? 2} anos</strong>
                  </div>
                  <div>
                    Gols (Temp): <strong className="text-emerald-400">{inspectedPlayer.player.seasonStats?.goals ?? 0}</strong>
                  </div>
                  <div>
                    Nota Média: <strong className="text-amber-300">{(inspectedPlayer.player.seasonStats?.avgRating ?? 6.5).toFixed(1)}</strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Top Career Header */}
      <header className="border-b border-white/10 bg-[#0b1216] px-6 py-4">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              onClick={onBack}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Início
            </button>
            <ClubCrest club={activeClub} size={44} />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display font-extrabold text-2xl text-white">{activeClub.name}</h1>
                <span className="font-mono-tabular text-xs font-bold text-amber-400">
                  OVR {effectiveOvr}
                </span>
              </div>
              <div className="text-xs text-slate-400">
                Técnico {career.managerName} · Temporada {career.seasonYear} ·{' '}
                <span className="text-amber-300 font-semibold">
                  {formatClubDivisionLabel(activeClub, career.currentNationalDivision)}
                </span>{' '}
                · <span className="text-emerald-400 font-semibold">{activeComp?.shortName}</span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div>
              <div className="text-slate-400">Caixa</div>
              <div className="font-mono-tabular font-bold text-base text-emerald-400">
                R$ {career.budgetMillions.toFixed(1)}M
              </div>
            </div>
            <div>
              <div className="text-slate-400">Confiança</div>
              <div className="font-mono-tabular font-bold text-base text-white">
                {career.boardConfidence}%
              </div>
            </div>
            <div>
              <div className="text-slate-400">Moral · Química</div>
              <div className="font-mono-tabular font-bold text-base text-sky-300">
                {career.teamMorale ?? 78}% · {getMoraleTierLabel(career.teamMorale ?? 78).label} ({career.teamChemistry ?? 76}%)
              </div>
            </div>
            <div>
              <div className="text-slate-400">Treinos</div>
              <div className="font-mono-tabular font-bold text-base text-amber-300">
                {career.trainingPoints} PT
              </div>
            </div>
            {onSwitchToPlayerCareer && (
              <div className="flex items-center p-1 rounded-lg bg-[#070b0e] border border-white/10">
                <span className="px-2.5 py-1 rounded bg-emerald-500 text-slate-950 font-bold text-[11px]">
                  Técnico
                </span>
                <button
                  type="button"
                  onClick={onSwitchToPlayerCareer}
                  className="px-2.5 py-1 rounded text-slate-300 hover:text-amber-300 font-bold text-[11px] cursor-pointer"
                >
                  Jogador
                </button>
              </div>
            )}
            <button
              onClick={() => setShowWizard(true)}
              className="px-3 py-2 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              Nova Carreira
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-7xl mx-auto flex flex-wrap gap-1.5 mt-4">
          {(
            [
              ['temporada', Trophy, 'Temporada & Jogos'],
              ['escalacao', ClipboardList, 'Escalação & Subs'],
              ['taticas', Shield, 'Táticas & Formação'],
              ['analise', BarChart3, 'Análise Tática'],
              ['desempenho', Activity, 'Gráficos & Evolução'],
              ['elenco', Users, 'Elenco & Stats'],
              ['base', GraduationCap, `Base (${career.youthAcademy.length})`],
              ['mercado', TrendingUp, `Mercado da Bola${incomingOffers.length ? ` (${incomingOffers.length})` : ''}`],
              ['diretoria', Briefcase, 'Diretoria & Notícias'],
            ] as const
          ).map(([id, Icon, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                tab === id
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-white/5 hover:bg-white/10 text-slate-300'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>
      </header>

      {/* Tab Content */}
      <main className="max-w-7xl mx-auto p-6">
        {tab === 'temporada' && activeComp && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 space-y-5">
              <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-4">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span className="font-semibold text-emerald-400 uppercase">{activeComp.name}</span>
                  <span className="font-mono-tabular">
                    Rodada {career.seasonState.currentRound}/{career.seasonState.totalRounds}
                  </span>
                </div>

                {/* Kit, Broadcast & Weather selectors */}
                <div className="space-y-2">
                  <div className="flex items-center gap-3 p-3 rounded-lg bg-[#080e11] border border-white/10">
                    <KitPreviewSvg club={activeClub} kitChoice={matchKit} size="sm" />
                    <div className="flex-1 grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[10px] text-slate-400 uppercase mb-1">Uniforme</label>
                        <select
                          value={matchKit}
                          onChange={(e) => setMatchKit(e.target.value as KitChoice)}
                          className="w-full px-2 py-2 rounded-lg bg-[#0d1519] border border-white/15 text-xs text-white"
                        >
                          <option value="home">1º Titular</option>
                          <option value="away">2º Reserva</option>
                          <option value="third">3º Alternativo</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 uppercase mb-1">Transmissão TV</label>
                        <select
                          value={broadcastStyle}
                          onChange={(e) => setBroadcastStyle(e.target.value as BroadcastStyle)}
                          className="w-full px-2 py-2 rounded-lg bg-[#0d1519] border border-white/15 text-xs text-white"
                        >
                          {Object.values(BROADCAST_PROFILES).map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.badgeText}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 uppercase mb-1">Clima</label>
                        <select
                          value={matchWeather}
                          onChange={(e) => setMatchWeather(e.target.value as 'clear' | 'rain' | 'hot')}
                          className="w-full px-2 py-2 rounded-lg bg-[#0d1519] border border-white/15 text-xs text-white"
                        >
                          <option value="clear">Limpo</option>
                          <option value="rain">Chuva</option>
                          <option value="hot">Calor Forte</option>
                        </select>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingVisualClub(activeClub)}
                    className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-[#080e11] hover:bg-[#111c22] border border-amber-400/35 text-amber-300 font-bold text-xs cursor-pointer transition-colors"
                  >
                    <Palette className="w-3.5 h-3.5" />
                    Editar Escudo e Uniformes do Clube
                  </button>
                </div>

                {career.lastDivisionChange && career.lastDivisionChange.type !== 'stayed' && (
                  <div
                    className={`rounded-lg p-3 border text-xs ${
                      career.lastDivisionChange.type === 'promoted'
                        ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                        : 'bg-rose-500/15 border-rose-400/40 text-rose-200'
                    }`}
                  >
                    <div className="font-extrabold uppercase tracking-wider text-[11px]">
                      {career.lastDivisionChange.type === 'promoted'
                        ? `Acesso Confirmado · Top ${career.lastDivisionChange.finishPos} (${career.lastDivisionChange.seasonYear})`
                        : `Descenso (${career.lastDivisionChange.seasonYear})`}
                    </div>
                    <div className="mt-0.5 text-white font-semibold">
                      {formatClubDivisionLabel(activeClub, career.lastDivisionChange.from)} →{' '}
                      <span className="text-amber-300">
                        {formatClubDivisionLabel(activeClub, career.lastDivisionChange.to)}
                      </span>
                    </div>
                  </div>
                )}

                {career.seasonState.championId ? (
                  <div className="text-center py-2 space-y-4">
                    <Trophy3DViewer
                      competitionName={activeComp.name}
                      shortCompetition={activeComp.shortName}
                      clubShortName={CLUBS_BY_ID[career.seasonState.championId]?.shortName ?? activeClub.shortName}
                      year={career.seasonYear}
                      tier={career.phase === 'estadual' ? 'estadual' : 'nacional'}
                      accentColor={CLUBS_BY_ID[career.seasonState.championId]?.colors.primary ?? activeClub.colors.primary}
                      secondaryColor={CLUBS_BY_ID[career.seasonState.championId]?.colors.secondary ?? activeClub.colors.secondary}
                      heightClass="h-[225px]"
                      compact
                      autoCelebrate
                      ceremonyMode
                    />
                    <div>
                      <div className="text-xs text-amber-300 font-semibold uppercase">Campeão Definido</div>
                      <div className="font-display font-extrabold text-3xl text-white mt-1">
                        {CLUBS_BY_ID[career.seasonState.championId]?.name}
                      </div>
                      {career.phase === 'nacional' && !activeClub.isWorldClub && (() => {
                        const preview = evaluateSeasonDivisionChange({
                          club: activeClub,
                          comp: activeComp,
                          seasonState: career.seasonState,
                          seasonYear: career.seasonYear,
                          currentDivision: career.currentNationalDivision,
                        });
                        if (preview.change?.type === 'promoted') {
                          return (
                            <div className="mt-2 inline-block px-3 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400/45 text-xs font-bold text-emerald-300">
                              ACESSO GARANTIDO ({preview.change.finishPos}º lugar): sobe para a{' '}
                              {formatClubDivisionLabel(activeClub, preview.nextDivision)}!
                            </div>
                          );
                        }
                        if (preview.change?.type === 'relegated') {
                          return (
                            <div className="mt-2 inline-block px-3 py-1 rounded-lg bg-rose-500/20 border border-rose-400/45 text-xs font-bold text-rose-300">
                              Rebaixado ({preview.change.finishPos}º lugar) para a{' '}
                              {formatClubDivisionLabel(activeClub, preview.nextDivision)}
                            </div>
                          );
                        }
                        return null;
                      })()}
                    </div>
                    {(() => {
                      const awards = computeSeasonAwards(career.seasonState, career.clubId, career.squad);
                      return (
                        <div className="text-left rounded-xl bg-[#080e11] border border-amber-400/30 p-3.5 space-y-2 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                              Prêmios Individuais &amp; Resumo da Temporada
                            </div>
                            <button
                              type="button"
                              onClick={() => setAwardCeremonyOpen(true)}
                              className="flex items-center gap-1 px-2.5 py-1 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-[10px] cursor-pointer"
                            >
                              <Sparkles className="w-3 h-3" />
                              Cerimônia de Premiação 3D
                            </button>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <div className="p-2 rounded bg-white/[0.03] border border-white/5">
                              <div className="text-[10px] text-slate-400">Craque do Torneio</div>
                              <div className="font-bold text-white truncate">{awards.mvpName}</div>
                              <div className="text-[10px] text-emerald-400 font-mono-tabular">
                                Nota {awards.mvpRating.toFixed(1)}
                              </div>
                            </div>
                            <div className="p-2 rounded bg-white/[0.03] border border-white/5">
                              <div className="text-[10px] text-slate-400">Artilheiro</div>
                              <div className="font-bold text-white truncate">{awards.topScorerName}</div>
                              <div className="text-[10px] text-amber-300 font-mono-tabular">
                                {awards.topScorerGoals} gol(s)
                              </div>
                            </div>
                            <div className="p-2 rounded bg-white/[0.03] border border-white/5">
                              <div className="text-[10px] text-slate-400">Luva de Ouro</div>
                              <div className="font-bold text-white truncate">{awards.goldenGloveName}</div>
                              <div className="text-[10px] text-sky-300 font-mono-tabular">
                                {awards.goldenGloveSaves} defesas
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-slate-300 pt-1 border-t border-white/10">
                            <span>Balanço do Caixa: <strong className="text-emerald-400">R$ {career.budgetMillions.toFixed(1)}M</strong></span>
                            <span>Moral Final: <strong className="text-sky-300">{career.teamMorale ?? 78}%</strong></span>
                          </div>
                        </div>
                      );
                    })()}
                    <button
                      onClick={handleAdvancePhaseOrSeason}
                      className="w-full py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm cursor-pointer"
                    >
                      {career.phase === 'estadual'
                        ? `Avançar para o ${
                            findNationalCompetitionForClub(activeClub, career.currentNationalDivision).shortName
                          } ${career.seasonYear}`
                        : `Iniciar Temporada ${career.seasonYear + 1}`}
                    </button>
                  </div>
                ) : userFixture ? (
                  <>
                    <div className="flex items-center justify-between bg-[#080e11] border border-white/10 rounded-lg p-4">
                      <div className="flex items-center gap-2.5">
                        <ClubCrest club={CLUBS_BY_ID[userFixture.homeId]} size={42} />
                        <div>
                          <div className="font-display font-bold text-lg text-white">
                            {CLUBS_BY_ID[userFixture.homeId]?.shortName}
                          </div>
                          <div className="text-[11px] text-slate-400">Mandante</div>
                        </div>
                      </div>
                      <span className="font-display font-extrabold text-xl text-slate-500">VS</span>
                      <div className="flex items-center gap-2.5 text-right">
                        <div>
                          <div className="font-display font-bold text-lg text-white">
                            {CLUBS_BY_ID[userFixture.awayId]?.shortName}
                          </div>
                          <div className="text-[11px] text-slate-400">Visitante</div>
                        </div>
                        <ClubCrest club={CLUBS_BY_ID[userFixture.awayId]} size={42} />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <button
                        onClick={() => handlePlayCareerMatch(false)}
                        className="flex items-center justify-center gap-2 py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs sm:text-sm cursor-pointer"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        Jogar em 3D
                      </button>
                      <button
                        onClick={() => handlePlayCareerMatch(true)}
                        className="flex items-center justify-center gap-2 py-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs sm:text-sm cursor-pointer"
                        title="Assistir o jogo em 3D no Modo Simulação (Técnico + Substituições Automáticas)"
                      >
                        <Tv className="w-4 h-4" />
                        Simular ao Vivo
                      </button>
                      <button
                        onClick={handleSimulateRound}
                        className="flex items-center justify-center gap-2 py-3 rounded-lg bg-white/10 hover:bg-white/15 text-white font-bold text-xs sm:text-sm cursor-pointer"
                      >
                        <RefreshCw className="w-4 h-4" />
                        Simular Rápido
                      </button>
                    </div>
                    {activeComp.format === 'knockout' && (
                      <button
                        type="button"
                        onClick={() => setSetPieceTraining({ autoPrompt: false, pendingSimMode: null })}
                        className="w-full flex items-center justify-center gap-2 py-2 rounded-lg bg-emerald-500/12 hover:bg-emerald-500/20 border border-emerald-400/40 text-xs font-bold text-emerald-200 cursor-pointer transition-colors"
                      >
                        <Target className="w-3.5 h-3.5 text-emerald-300" />
                        Treinar Pênaltis e Faltas (Mata-Mata)
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setTab('analise')}
                      className="w-full flex items-center justify-center gap-2 py-2 rounded-lg bg-[#080e11] hover:bg-white/10 border border-white/10 text-xs font-semibold text-emerald-300 cursor-pointer transition-colors"
                    >
                      <BarChart3 className="w-3.5 h-3.5" />
                      Ver Análise Tática &amp; Scout do Adversário
                    </button>

                    {/* Pre-Match Report, H2H, Rivalries & Unavailability (#26, #32, #39, #46, #510, #513) */}
                    {(() => {
                      const report = computePreMatchReport(career, userFixture);
                      const scenarioHint = computeTournamentScenarioHint(
                        career.seasonState,
                        activeComp,
                        career.clubId
                      );
                      if (!report) return null;
                      return (
                        <div className="rounded-lg bg-[#080e11] border border-white/10 p-3 space-y-2 text-[11px]">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold uppercase tracking-wider text-sky-300">
                              Relatório Pré-Jogo &amp; H2H
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {career.pressTensionNextMatch && (
                                <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-300 font-extrabold text-[10px] uppercase">
                                  Clima Quente
                                </span>
                              )}
                              {report.isRivalry && (
                                <span className="px-2 py-0.5 rounded bg-rose-500/20 border border-rose-400/40 text-rose-300 font-extrabold text-[10px] uppercase">
                                  Clássico Estadual
                                </span>
                              )}
                            </div>
                          </div>
                          {scenarioHint && (
                            <div className="p-2 rounded bg-emerald-500/15 border border-emerald-400/35 text-emerald-200 font-semibold">
                              {scenarioHint}
                            </div>
                          )}
                          <div className="text-slate-300">{report.homeAdvantageNote}</div>
                          {matchReferee && (
                            <div className="text-slate-300">
                              Arbitragem:{' '}
                              <strong className="text-white">{matchReferee.name}</strong> ·{' '}
                              <span
                                className={
                                  matchReferee.strictness === 'strict'
                                    ? 'text-rose-300'
                                    : matchReferee.strictness === 'lenient'
                                    ? 'text-emerald-300'
                                    : 'text-amber-300'
                                }
                              >
                                {matchReferee.strictness === 'strict'
                                  ? 'Rigoroso (Mais cartões)'
                                  : matchReferee.strictness === 'lenient'
                                  ? 'Permissivo (Jogo corrido)'
                                  : 'Equilibrado'}
                              </span>
                            </div>
                          )}
                          <div className="grid grid-cols-2 gap-2 text-slate-300">
                            <div>
                              Histórico H2H:{' '}
                              <strong className="text-white font-mono-tabular">
                                {report.h2h.won}V · {report.h2h.drawn}E · {report.h2h.lost}D
                              </strong>
                            </div>
                            <div className="truncate">
                              Destaque Rival: <strong className="text-amber-300">{report.opponentKeyPlayer}</strong>
                            </div>
                          </div>
                          {(report.unavailablePlayers.length > 0 || report.atRiskYellows.length > 0) && (
                            <div className="pt-1.5 border-t border-white/10 space-y-1">
                              {report.unavailablePlayers.length > 0 && (
                                <div className="text-rose-300">
                                  Desfalques: {report.unavailablePlayers.map((u) => `${u.name} (${u.reason})`).join(', ')}
                                </div>
                              )}
                              {report.atRiskYellows.length > 0 && (
                                <div className="text-amber-300">
                                  Pendurados (2🟨): {report.atRiskYellows.join(', ')}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </>
                ) : (
                  <div className="text-center py-4 space-y-3">
                    <p className="text-xs text-slate-300">
                      Seu clube folga ou encerrou sua participação nesta fase. Simule para definir o campeão e os acessos.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        onClick={handleSimulateRound}
                        className="w-full py-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs sm:text-sm cursor-pointer"
                      >
                        Simular Rodada Atual
                      </button>
                      <button
                        onClick={handleSimulateRestOfTournament}
                        className="w-full py-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs sm:text-sm cursor-pointer"
                      >
                        Finalizar Torneio
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Action Toast Feedback */}
              {actionToast && (
                <div className="px-3.5 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-xs text-emerald-200 flex items-center justify-between gap-2">
                  <span>{actionToast}</span>
                  <button
                    type="button"
                    onClick={() => setActionToast(null)}
                    className="text-emerald-300 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Weekly Training Focus (#36) & Press Conference (#9) */}
              <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                      <Dumbbell className="w-3.5 h-3.5" />
                      Treino da Semana ({career.trainingPoints} PT)
                    </h3>
                    <span className="text-[10px] text-slate-400">
                      Foco atual: {career.weeklyTrainingFocus ?? 'tatico'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    {(
                      [
                        ['finalizacao', 'Finalização'],
                        ['fisico', 'Físico'],
                        ['tatico', 'Tático'],
                        ['recuperacao', 'Recuperação'],
                      ] as const
                    ).map(([fId, fLbl]) => (
                      <button
                        key={fId}
                        type="button"
                        disabled={career.trainingPoints <= 0}
                        onClick={() => handleWeeklyTraining(fId)}
                        className={`py-2 px-2 rounded-lg text-[11px] font-bold cursor-pointer disabled:opacity-40 transition-colors ${
                          career.weeklyTrainingFocus === fId
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-[#080e11] border border-white/10 text-slate-200 hover:border-emerald-400/40'
                        }`}
                      >
                        {fLbl}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="border-t border-white/10 pt-3 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
                      <MessageSquare className="w-3.5 h-3.5" />
                      Imprensa &amp; Diretoria
                    </h3>
                    {decisiveMatchEval?.isDecisive ? (
                      <span className="text-[10px] text-amber-300 font-bold">
                        Decisão: {decisiveMatchEval.importanceLabel}
                      </span>
                    ) : pressTakenThisRound ? (
                      <span className="text-[10px] text-emerald-400 font-semibold">Concedida nesta rodada</span>
                    ) : null}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => openPressBoardRoom('press', 'pre_match', null)}
                      className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-xs font-bold text-amber-200 cursor-pointer whitespace-nowrap"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      Entrevista Coletiva
                    </button>
                    <button
                      type="button"
                      onClick={() => openPressBoardRoom('board', 'pre_match', null)}
                      className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-xs font-bold text-emerald-200 cursor-pointer whitespace-nowrap"
                    >
                      <Briefcase className="w-3.5 h-3.5" />
                      Reunião com a Diretoria
                    </button>
                  </div>
                </div>

                {/* Vestiário, Reunião de Elenco, Bicho & Conversa Individual (#108, #112, #113, #129) */}
                <div className="border-t border-white/10 pt-3 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-bold text-sky-300 uppercase tracking-wider flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5" />
                      Vestiário &amp; Gestão de Grupo
                    </h3>
                    <span className="text-[10px] text-slate-400 font-mono-tabular">
                      Química {career.teamChemistry ?? 76}% · {getMoraleTierLabel(career.teamMorale ?? 78).label}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const res = applyLockerRoomAction(career, 'team_meeting');
                        onUpdateCareer(res.nextCareer);
                        setActionToast(res.message);
                      }}
                      className="py-2 px-2.5 rounded-lg bg-[#080e11] hover:bg-sky-500/15 border border-white/10 text-[11px] font-bold text-sky-200 cursor-pointer whitespace-nowrap"
                    >
                      Reunião de Elenco
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!career.internalBonusActive) {
                          const res = applyLockerRoomAction(career, 'bicho');
                          onUpdateCareer(res.nextCareer);
                          setActionToast(res.message);
                        } else {
                          onUpdateCareer({ ...career, internalBonusActive: false });
                          setActionToast('Bicho extra desativado.');
                        }
                      }}
                      className={`py-2 px-2.5 rounded-lg border text-[11px] font-bold cursor-pointer whitespace-nowrap ${
                        career.internalBonusActive
                          ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                          : 'bg-[#080e11] border-white/10 text-slate-300 hover:border-amber-400/40'
                      }`}
                    >
                      {career.internalBonusActive ? '✓ Bicho Ativo (+R$0,5M)' : 'Combinar Bicho (+R$0,5M)'}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <select
                      value={talkPlayerId || career.squad[0]?.id || ''}
                      onChange={(e) => setTalkPlayerId(e.target.value)}
                      className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-lg bg-[#080e11] border border-white/15 text-[11px] text-white"
                    >
                      {career.squad.slice(0, 18).map((p, i) => (
                        <option key={p.id ?? i} value={p.id ?? p.name}>
                          {p.name} ({p.position} · Moral {p.morale ?? 78}%)
                        </option>
                      ))}
                    </select>
                    {(
                      [
                        ['praise', 'Elogiar'],
                        ['demand', 'Cobrar'],
                        ['promise', 'Prometer Vaga'],
                      ] as const
                    ).map(([act, lbl]) => (
                      <button
                        key={act}
                        type="button"
                        onClick={() => {
                          const targetId = talkPlayerId || career.squad[0]?.id || career.squad[0]?.name;
                          const res = applyLockerRoomAction(career, act, targetId);
                          onUpdateCareer(res.nextCareer);
                          setActionToast(res.message);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-white/8 hover:bg-emerald-500/20 border border-white/10 text-[10px] font-bold text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>

                  {career.squad.some((p) => (p.injuredMatches ?? 0) > 0) && (
                    <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-400/30 text-[11px] text-rose-200 space-y-1">
                      <div className="font-bold flex items-center gap-1">
                        <HeartPulse className="w-3.5 h-3.5 text-rose-400" />
                        Boletim do Departamento Médico
                      </div>
                      {career.squad
                        .filter((p) => (p.injuredMatches ?? 0) > 0)
                        .map((p) => (
                          <div key={p.id ?? p.name} className="text-slate-200">
                            <strong>{p.name}</strong>: {p.injuryType ?? 'Lesão muscular'} ({p.injuredMatches} jogos fora)
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              </div>

              {/* InstaBall Social Feed (#10) & News Switcher */}
              <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setFeedMode('instaball')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer flex items-center gap-1 ${
                        feedMode === 'instaball' ? 'bg-amber-400 text-slate-950' : 'bg-white/5 text-slate-300'
                      }`}
                    >
                      <Flame className="w-3 h-3" />
                      InstaBall
                    </button>
                    <button
                      type="button"
                      onClick={() => setFeedMode('noticias')}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer flex items-center gap-1 ${
                        feedMode === 'noticias' ? 'bg-emerald-500 text-slate-950' : 'bg-white/5 text-slate-300'
                      }`}
                    >
                      <Newspaper className="w-3 h-3" />
                      Notícias
                    </button>
                  </div>
                  <span className="text-[10px] text-slate-400">Repercussão em tempo real</span>
                </div>

                {feedMode === 'instaball' ? (
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {(career.socialFeed ?? []).slice(0, 6).map((post) => (
                      <div key={post.id} className="p-2.5 rounded-lg bg-[#080e11] border border-white/8 text-xs">
                        <div className="flex items-center justify-between text-[10px] mb-1">
                          <span className="font-bold text-sky-300">
                            {post.author} <span className="text-slate-500 font-normal">{post.handle}</span>
                          </span>
                          <span className="text-slate-400">{post.timestamp}</span>
                        </div>
                        <p className="text-slate-200 leading-snug">{post.text}</p>
                        <div className="text-[10px] text-amber-300 mt-1 font-mono-tabular">
                          ♥ {post.likes.toLocaleString('pt-BR')} curtidas
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                    {careerNews.slice(0, 5).map((item) => (
                      <div key={item.id} className="p-2.5 rounded-lg bg-[#080e11] border border-white/8 text-xs">
                        <div className="flex justify-between text-[10px] text-slate-400 mb-0.5">
                          <span className="font-bold text-amber-400">{item.source}</span>
                          <span>{item.timestamp}</span>
                        </div>
                        <div className="font-bold text-white">{item.headline}</div>
                        <p className="text-[11px] text-slate-400 mt-0.5">{item.summary}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Standings */}
            <div className="lg:col-span-7 bg-[#0d1519] border border-white/10 rounded-xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <h2 className="font-display font-bold text-2xl text-white">
                  Classificação · {activeComp.name}
                </h2>
                {['copa_sem_divisao', 'brasileirao_d', 'brasileirao_c', 'brasileirao_b'].includes(activeComp.id) && (
                  <span className="text-[11px] font-bold text-emerald-300 bg-emerald-500/15 border border-emerald-400/35 px-2.5 py-1 rounded-lg">
                    1º ao 5º = Acesso de Divisão
                  </span>
                )}
              </div>
              <div className="overflow-x-auto max-h-[560px] overflow-y-auto">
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
                    {career.seasonState.standings.map((row, idx) => {
                      const c = CLUBS_BY_ID[row.clubId];
                      if (!c) return null;
                      const isUser = row.clubId === career.clubId;
                      const hasPromoZone = ['copa_sem_divisao', 'brasileirao_d', 'brasileirao_c', 'brasileirao_b'].includes(
                        activeComp.id
                      );
                      const isPromoPos = hasPromoZone && idx < 5;
                      return (
                        <tr
                          key={row.clubId}
                          className={`border-b border-white/5 ${
                            isUser
                              ? 'bg-emerald-500/15 text-white font-semibold'
                              : isPromoPos
                              ? 'bg-emerald-500/[0.04] text-slate-200'
                              : 'text-slate-300'
                          }`}
                        >
                          <td className="py-2 font-mono-tabular">
                            <span className={isPromoPos ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
                              {idx + 1}
                            </span>
                          </td>
                          <td className="py-2">
                            <div className="flex items-center gap-2">
                              <ClubCrest club={c} size={22} />
                              <span>{c.name}</span>
                              {isPromoPos && (
                                <span className="text-[10px] font-bold text-emerald-400">▲</span>
                              )}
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
            </div>
          </div>
        )}

        {tab === 'escalacao' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Starting XI & Position Management */}
            <div className="lg:col-span-7 bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                <div>
                  <h2 className="font-display font-bold text-2xl text-white">
                    11 Titulares · Esquema {career.tactics.formation}
                  </h2>
                  <p className="text-xs text-slate-400">
                    Ajuste a posição de cada jogador ou selecione dois atletas para trocar entre titulares e banco.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={career.tactics.formation}
                    onChange={(e) =>
                      onUpdateCareer({
                        ...career,
                        tactics: { ...career.tactics, formation: e.target.value as FormationId },
                      })
                    }
                    className="px-2.5 py-2 rounded-lg bg-[#080e11] border border-white/15 text-xs font-bold text-white"
                  >
                    {(['4-3-3', '4-4-2', '4-2-3-1', '3-5-2', '5-3-2'] as FormationId[]).map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={handleAutoLineup}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                    title="Organizar automaticamente os 11 melhores por posição"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    Auto-Escalar Melhor 11
                  </button>
                </div>
              </div>

              <div className="space-y-2 max-h-[560px] overflow-y-auto pr-1">
                {FORMATIONS[career.tactics.formation].map((slot, idx) => {
                  const player = career.squad[idx];
                  if (!player) return null;
                  const fit = getPositionFitInfo(player.position, slot.label);
                  const selected = swapIdx === idx;
                  return (
                    <div
                      key={`${slot.label}-${idx}-${player.id ?? player.name}`}
                      className={`flex flex-wrap items-center justify-between gap-3 p-2.5 rounded-lg border transition-colors ${
                        selected
                          ? 'bg-amber-400/15 border-amber-400'
                          : 'bg-[#080e11] border-white/10 hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-10 text-center py-1 rounded bg-white/8 font-mono-tabular text-[11px] font-extrabold text-emerald-300">
                          {slot.label}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setInspectedPlayer({
                              player,
                              clubName: activeClub.name,
                              accentColor: activeClub.colors.primary,
                            })
                          }
                          className="cursor-pointer"
                          title="Ver foto e atributos"
                        >
                          <PlayerAvatarPhoto
                            name={player.name}
                            clubName={activeClub.name}
                            playerPhotoUrl={player.playerPhotoUrl ?? player.photoUrl}
                            number={player.number}
                            primaryColor={activeClub.colors.primary}
                            size="sm"
                          />
                        </button>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-white truncate">
                              #{player.number} {player.name}
                            </span>
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                fit.label === 'Natural'
                                  ? 'bg-emerald-500/20 text-emerald-300'
                                  : fit.label === 'Adaptado'
                                  ? 'bg-sky-500/20 text-sky-300'
                                  : 'bg-amber-500/20 text-amber-300'
                              }`}
                            >
                              {fit.label}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-400">
                            VEL {player.pace} · FIN {player.shooting} · PAS {player.passing} · FIS {player.physical ?? 74}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 ml-auto">
                        <select
                          aria-label={`Posição de ${player.name}`}
                          value={player.position}
                          onChange={(e) => handleChangePlayerPosition(idx, e.target.value as PlayerPosition)}
                          className="px-2 py-1.5 rounded bg-[#0d1519] border border-white/15 text-[11px] font-bold text-white"
                        >
                          {(['GOL', 'ZAG', 'LD', 'LE', 'VOL', 'MEI', 'ATA'] as PlayerPosition[]).map((pos) => (
                            <option key={pos} value={pos}>
                              {pos}
                            </option>
                          ))}
                        </select>
                        <span className="font-mono-tabular font-extrabold text-sm text-amber-400 w-8 text-right">
                          {player.rating}
                        </span>
                        <button
                          onClick={() => handleSwapPlayers(idx)}
                          className={`px-2.5 py-1.5 rounded text-[11px] font-bold cursor-pointer ${
                            selected
                              ? 'bg-amber-400 text-slate-950'
                              : swapIdx !== null
                              ? 'bg-emerald-500/25 hover:bg-emerald-500/40 text-emerald-300'
                              : 'bg-white/10 hover:bg-white/20 text-slate-200'
                          }`}
                        >
                          {selected ? 'Selecionado' : swapIdx !== null ? 'Trocar Aqui' : 'Trocar'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Bench + Substitution Logic Panel */}
            <div className="lg:col-span-5 space-y-5">
              {/* Bench Reserves */}
              <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-bold text-xl text-white">
                    Banco de Reservas ({Math.max(0, career.squad.length - 11)})
                  </h3>
                  {swapIdx !== null && (
                    <button
                      onClick={() => setSwapIdx(null)}
                      className="text-[11px] text-amber-300 hover:underline cursor-pointer"
                    >
                      Cancelar troca
                    </button>
                  )}
                </div>

                {career.squad.length <= 11 ? (
                  <p className="text-xs text-slate-400">
                    Contrate jogadores no Mercado ou promova da Base para preencher o banco de reservas.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {career.squad.slice(11).map((sub, bIdx) => {
                      const realIdx = 11 + bIdx;
                      const selected = swapIdx === realIdx;
                      return (
                        <div
                          key={`${sub.id ?? sub.name}-${realIdx}`}
                          className={`flex items-center justify-between gap-2 p-2 rounded-lg border ${
                            selected
                              ? 'bg-amber-400/15 border-amber-400'
                              : 'bg-[#080e11] border-white/10'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <PlayerAvatarPhoto
                              name={sub.name}
                              clubName={activeClub.name}
                              playerPhotoUrl={sub.playerPhotoUrl ?? sub.photoUrl}
                              number={sub.number}
                              primaryColor={activeClub.colors.primary}
                              size="sm"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-white truncate">
                                #{sub.number} {sub.name}
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {sub.position} · OVR {sub.rating}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <select
                              aria-label={`Posição de ${sub.name}`}
                              value={sub.position}
                              onChange={(e) =>
                                handleChangePlayerPosition(realIdx, e.target.value as PlayerPosition)
                              }
                              className="px-1.5 py-1 rounded bg-[#0d1519] border border-white/15 text-[10px] font-bold text-white"
                            >
                              {(['GOL', 'ZAG', 'LD', 'LE', 'VOL', 'MEI', 'ATA'] as PlayerPosition[]).map((pos) => (
                                <option key={pos} value={pos}>
                                  {pos}
                                </option>
                              ))}
                            </select>
                            <button
                              onClick={() => handleSwapPlayers(realIdx)}
                              className={`px-2.5 py-1.5 rounded text-[11px] font-bold cursor-pointer ${
                                selected
                                  ? 'bg-amber-400 text-slate-950'
                                  : swapIdx !== null && swapIdx < 11
                                  ? 'bg-emerald-500 text-slate-950'
                                  : 'bg-white/10 hover:bg-white/20 text-slate-200'
                              }`}
                            >
                              {selected
                                ? 'Selecionado'
                                : swapIdx !== null && swapIdx < 11
                                ? 'Escalar'
                                : 'Trocar'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Automatic & Planned Substitution Logic */}
              <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-4">
                <div>
                  <h3 className="font-display font-bold text-xl text-white">
                    Lógica de Substituição em Campo
                  </h3>
                  <p className="text-xs text-slate-400">
                    Regras executadas automaticamente no motor 3D e no Modo Simulação (até 5 trocas).
                  </p>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-300 uppercase mb-1.5">
                    Critério do Banco de Reservas
                  </label>
                  <select
                    value={activeSubPlan.strategy}
                    onChange={(e) =>
                      handleUpdateSubPlan({ strategy: e.target.value as SubstitutionStrategy })
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#080e11] border border-white/15 text-xs text-white"
                  >
                    <option value="balanced">Equilibrada (por desgaste e posição)</option>
                    <option value="preserve_stamina">Poupar Cansados (priorizar fôlego)</option>
                    <option value="aggressive_attack">Virar o Jogo (atacantes se empatado/perdendo)</option>
                    <option value="protect_lead">Segurar Placar (volantes e zagueiros se vencendo)</option>
                    <option value="manual_only">Apenas Manual (não substituir automaticamente)</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-slate-300">Gatilho Fadiga</span>
                      <span className="font-mono-tabular text-emerald-400 font-bold">
                        {activeSubPlan.fatigueThreshold}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={45}
                      max={80}
                      value={activeSubPlan.fatigueThreshold}
                      onChange={(e) =>
                        handleUpdateSubPlan({ fatigueThreshold: Number(e.target.value) })
                      }
                      className="w-full accent-emerald-500"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] mb-1">
                      <span className="text-slate-300">Minuto Inicial</span>
                      <span className="font-mono-tabular text-amber-400 font-bold">
                        {activeSubPlan.minSubMinute}&apos;
                      </span>
                    </div>
                    <input
                      type="range"
                      min={46}
                      max={78}
                      value={activeSubPlan.minSubMinute}
                      onChange={(e) =>
                        handleUpdateSubPlan({ minSubMinute: Number(e.target.value) })
                      }
                      className="w-full accent-amber-400"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activeSubPlan.autoSubOnYellowOrKnock}
                    onChange={(e) =>
                      handleUpdateSubPlan({ autoSubOnYellowOrKnock: e.target.checked })
                    }
                    className="accent-emerald-500"
                  />
                  Priorizar saída de jogador com cartão amarelo após os {activeSubPlan.minSubMinute}&apos;
                </label>

                {/* Planned Conditional Substitutions */}
                <div className="border-t border-white/10 pt-3 space-y-2.5">
                  <div className="text-[11px] font-bold text-amber-300 uppercase">
                    Substituições Programadas ({activeSubPlan.plannedSubs.length}/5)
                  </div>
                  {career.squad.length > 11 && (
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <select
                        value={planOutId || (career.squad[10]?.id ?? '')}
                        onChange={(e) => setPlanOutId(e.target.value)}
                        className="px-2 py-1.5 rounded bg-[#080e11] border border-white/15 text-xs text-white"
                      >
                        {career.squad.slice(0, 11).map((p, i) => (
                          <option key={p.id ?? i} value={p.id ?? `${career.clubId}-p-${i}`}>
                            Sai: {p.name} ({p.position})
                          </option>
                        ))}
                      </select>
                      <select
                        value={planInId || (career.squad[11]?.id ?? '')}
                        onChange={(e) => setPlanInId(e.target.value)}
                        className="px-2 py-1.5 rounded bg-[#080e11] border border-white/15 text-xs text-white"
                      >
                        {career.squad.slice(11).map((p, i) => (
                          <option key={p.id ?? i} value={p.id ?? `${career.clubId}-p-${11 + i}`}>
                            Entra: {p.name} ({p.position})
                          </option>
                        ))}
                      </select>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] text-slate-400">Min:</span>
                        <input
                          type="number"
                          min={46}
                          max={88}
                          value={planMinute}
                          onChange={(e) => setPlanMinute(Math.max(46, Math.min(88, Number(e.target.value) || 60)))}
                          className="w-16 px-2 py-1 rounded bg-[#080e11] border border-white/15 text-xs text-white"
                        />
                      </div>
                      <select
                        value={planCondition}
                        onChange={(e) =>
                          setPlanCondition(e.target.value as PlannedSubstitutionRule['condition'])
                        }
                        className="px-2 py-1.5 rounded bg-[#080e11] border border-white/15 text-xs text-white"
                      >
                        <option value="always">Sempre</option>
                        <option value="losing">Se Perdendo</option>
                        <option value="tied">Se Empatado</option>
                        <option value="winning">Se Vencendo</option>
                      </select>
                      <button
                        disabled={activeSubPlan.plannedSubs.length >= 5}
                        onClick={handleAddPlannedSub}
                        className="col-span-2 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 disabled:opacity-40 text-emerald-300 font-bold text-xs cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Adicionar Regra de Substituição
                      </button>
                    </div>
                  )}

                  {activeSubPlan.plannedSubs.length > 0 && (
                    <div className="space-y-1.5">
                      {activeSubPlan.plannedSubs.map((rule) => {
                        const outP = career.squad.find((p, i) => (p.id ?? `${career.clubId}-p-${i}`) === rule.outPlayerId);
                        const inP = career.squad.find((p, i) => (p.id ?? `${career.clubId}-p-${i}`) === rule.inPlayerId);
                        const condLabel =
                          rule.condition === 'always'
                            ? 'Sempre'
                            : rule.condition === 'losing'
                            ? 'Se perdendo'
                            : rule.condition === 'winning'
                            ? 'Se vencendo'
                            : 'Se empatado';
                        return (
                          <div
                            key={rule.id}
                            className="flex items-center justify-between px-2.5 py-1.5 rounded bg-[#080e11] border border-white/10 text-[11px]"
                          >
                            <div className="text-slate-200 truncate">
                              <span className="font-mono-tabular font-bold text-amber-400 mr-1.5">
                                {rule.minute}&apos;
                              </span>
                              <span className="text-rose-300">{outP?.name ?? 'Titular'}</span>
                              {' → '}
                              <span className="text-emerald-300">{inP?.name ?? 'Reserva'}</span>
                              <span className="text-slate-400 ml-1">({condLabel})</span>
                            </div>
                            <button
                              onClick={() => handleRemovePlannedSub(rule.id)}
                              className="text-slate-400 hover:text-rose-400 ml-2 cursor-pointer"
                              aria-label="Remover regra"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === 'taticas' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-6 bg-[#0d1519] border border-white/10 rounded-xl p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-display font-bold text-2xl text-white">
                  Prancheta Tática · {career.tactics.formation}
                </h2>
                <span className="text-[11px] text-slate-400">Clique em 2 jogadores para trocar de vaga</span>
              </div>

              <div className="relative w-full aspect-[4/3] rounded-xl bg-gradient-to-b from-[#0e4a2b] to-[#0a361f] border-2 border-white/25 overflow-hidden">
                <div className="absolute inset-4 border border-white/30 rounded-sm pointer-events-none" />
                <div className="absolute top-4 bottom-4 left-1/2 w-px bg-white/30 pointer-events-none" />
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-24 rounded-full border border-white/30 pointer-events-none" />

                {FORMATIONS[career.tactics.formation].map((slot, idx) => {
                  const player = career.squad[idx];
                  if (!player) return null;
                  const leftPct = ((slot.x + 1.05) / 1.55) * 100;
                  const topPct = ((slot.z + 0.9) / 1.8) * 100;
                  const selected = swapIdx === idx;
                  return (
                    <button
                      key={`${slot.label}-${idx}`}
                      onClick={() => handleSwapPlayers(idx)}
                      style={{
                        left: `${Math.max(8, Math.min(92, leftPct))}%`,
                        top: `${Math.max(10, Math.min(90, topPct))}%`,
                      }}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer transition-transform ${
                        selected ? 'scale-115 z-10' : 'hover:scale-105'
                      }`}
                    >
                      <div
                        className={`rounded-xl border-2 shadow-md overflow-hidden ${
                          selected
                            ? 'border-amber-400 ring-2 ring-amber-300/60'
                            : player.isCustomPlayer
                            ? 'border-emerald-400'
                            : 'border-white/40'
                        }`}
                      >
                        <PlayerAvatarPhoto
                          name={player.name}
                          clubName={activeClub.name}
                          playerPhotoUrl={player.playerPhotoUrl ?? player.photoUrl}
                          number={player.number}
                          primaryColor={activeClub.colors.primary}
                          size="sm"
                        />
                      </div>
                      <span className="mt-0.5 px-1.5 py-0.5 rounded bg-black/80 text-[10px] font-semibold text-white whitespace-nowrap">
                        {slot.label} · {player.name.split(' ').slice(-1)[0]} ({player.rating})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-6 space-y-5 bg-[#0d1519] border border-white/10 rounded-xl p-5">
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                  Esquema Tático
                </label>
                <div className="grid grid-cols-5 gap-2">
                  {(['4-3-3', '4-4-2', '4-2-3-1', '3-5-2', '5-3-2'] as FormationId[]).map((f) => (
                    <button
                      key={f}
                      onClick={() =>
                        onUpdateCareer({ ...career, tactics: { ...career.tactics, formation: f } })
                      }
                      className={`py-2.5 rounded-lg font-mono-tabular font-bold text-xs cursor-pointer ${
                        career.tactics.formation === f
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-[#080e11] border border-white/10 text-slate-200 hover:border-white/30'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                  Postura da Equipe
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {MENTALITY_OPTIONS.map((m) => (
                    <button
                      key={m.id}
                      onClick={() =>
                        onUpdateCareer({ ...career, tactics: { ...career.tactics, mentality: m.id } })
                      }
                      className={`p-3 rounded-lg border text-left cursor-pointer ${
                        career.tactics.mentality === m.id
                          ? 'bg-emerald-500/15 border-emerald-400 text-white'
                          : 'bg-[#080e11] border-white/10 text-slate-300'
                      }`}
                    >
                      <div className="text-xs font-bold">{m.label}</div>
                      <div className="text-[11px] text-slate-400">{m.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                  Estilo de Passe
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {PASSING_OPTIONS.map((p) => (
                    <button
                      key={p.id}
                      onClick={() =>
                        onUpdateCareer({ ...career, tactics: { ...career.tactics, passingStyle: p.id } })
                      }
                      className={`py-2.5 px-2 rounded-lg text-xs font-semibold cursor-pointer ${
                        career.tactics.passingStyle === p.id
                          ? 'bg-amber-400 text-slate-950 font-bold'
                          : 'bg-[#080e11] border border-white/10 text-slate-300'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300 font-semibold">Intensidade da Pressão</span>
                    <span className="font-mono-tabular text-emerald-400 font-bold">
                      {career.tactics.pressing}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={95}
                    value={career.tactics.pressing}
                    onChange={(e) =>
                      onUpdateCareer({
                        ...career,
                        tactics: { ...career.tactics, pressing: Number(e.target.value) },
                      })
                    }
                    className="w-full accent-emerald-500"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300 font-semibold">Altura da Linha Defensiva</span>
                    <span className="font-mono-tabular text-amber-400 font-bold">
                      {career.tactics.lineHeight}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={20}
                    max={90}
                    value={career.tactics.lineHeight}
                    onChange={(e) =>
                      onUpdateCareer({
                        ...career,
                        tactics: { ...career.tactics, lineHeight: Number(e.target.value) },
                      })
                    }
                    className="w-full accent-amber-400"
                  />
                </div>
              </div>

              {/* Individual Tactical Instructions (#19) */}
              <div className="pt-2 border-t border-white/10 space-y-2">
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider">
                  Instruções Individuais
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {(
                    [
                      ['tightMarking', 'Marcação Pressão'],
                      ['overlapFullbacks', 'Apoio dos Laterais'],
                      ['fastCounter', 'Contra-Ataque Rápido'],
                    ] as [keyof TacticalInstructions, string][]
                  ).map(([key, lbl]) => {
                    const active = Boolean(career.tactics.instructions?.[key]);
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() =>
                          onUpdateCareer({
                            ...career,
                            tactics: {
                              ...career.tactics,
                              instructions: {
                                ...(career.tactics.instructions ?? {}),
                                [key]: !active,
                              },
                            },
                          })
                        }
                        className={`py-2 px-2.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                          active
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                            : 'bg-[#080e11] border-white/10 text-slate-300'
                        }`}
                      >
                        {active ? '✓ ' : ''}
                        {lbl}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Ritmo, Amplitude & Funções Individuais (#155, #156, #158-160) */}
              <div className="pt-2 border-t border-white/10 space-y-2.5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[10px] text-slate-400 uppercase mb-1">Ritmo de Jogo</label>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          ['slow', 'Cadenciado'],
                          ['balanced', 'Normal'],
                          ['fast', 'Acelerado'],
                        ] as [TacticalTempo, string][]
                      ).map(([tid, tlbl]) => (
                        <button
                          key={tid}
                          type="button"
                          onClick={() =>
                            onUpdateCareer({ ...career, tactics: { ...career.tactics, tempo: tid } })
                          }
                          className={`py-1.5 rounded font-bold text-[11px] cursor-pointer ${
                            (career.tactics.tempo ?? 'balanced') === tid
                              ? 'bg-emerald-500 text-slate-950'
                              : 'bg-[#080e11] border border-white/10 text-slate-300'
                          }`}
                        >
                          {tlbl}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 uppercase mb-1">Amplitude em Campo</label>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          ['narrow', 'Fechado'],
                          ['balanced', 'Médio'],
                          ['wide', 'Aberto'],
                        ] as [TacticalWidth, string][]
                      ).map(([wid, wlbl]) => (
                        <button
                          key={wid}
                          type="button"
                          onClick={() =>
                            onUpdateCareer({ ...career, tactics: { ...career.tactics, width: wid } })
                          }
                          className={`py-1.5 rounded font-bold text-[11px] cursor-pointer ${
                            (career.tactics.width ?? 'balanced') === wid
                              ? 'bg-amber-400 text-slate-950'
                              : 'bg-[#080e11] border border-white/10 text-slate-300'
                          }`}
                        >
                          {wlbl}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-400 uppercase mb-1">Função Atacantes</label>
                    <select
                      value={career.tactics.attackerRole ?? 'pivot'}
                      onChange={(e) =>
                        onUpdateCareer({
                          ...career,
                          tactics: { ...career.tactics, attackerRole: e.target.value as AttackerRole },
                        })
                      }
                      className="w-full px-2 py-1.5 rounded-lg bg-[#080e11] border border-white/15 text-[11px] text-white"
                    >
                      <option value="pivot">Centroavante Pivô</option>
                      <option value="mobile">Atacante Móvel</option>
                      <option value="falso9">Falso 9 (Recua)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 uppercase mb-1">Função Meias</label>
                    <select
                      value={career.tactics.midfielderRole ?? 'box_to_box'}
                      onChange={(e) =>
                        onUpdateCareer({
                          ...career,
                          tactics: { ...career.tactics, midfielderRole: e.target.value as MidfielderRole },
                        })
                      }
                      className="w-full px-2 py-1.5 rounded-lg bg-[#080e11] border border-white/15 text-[11px] text-white"
                    >
                      <option value="maestro">Armador Clássico</option>
                      <option value="box_to_box">Box-to-Box</option>
                      <option value="contencao">Volante Contenção</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 uppercase mb-1">Função Laterais</label>
                    <select
                      value={career.tactics.fullbackRole ?? 'balanced'}
                      onChange={(e) =>
                        onUpdateCareer({
                          ...career,
                          tactics: { ...career.tactics, fullbackRole: e.target.value as FullbackRole },
                        })
                      }
                      className="w-full px-2 py-1.5 rounded-lg bg-[#080e11] border border-white/15 text-[11px] text-white"
                    >
                      <option value="balanced">Lateral Equilibrado</option>
                      <option value="overlap">Apoio / Ala Ofensivo</option>
                      <option value="stay">Zagueiro/Lateral Fixo</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Captain, Set Pieces & Penalty Taker Order 1-2-3 (#34, #35, #163) */}
              <div className="pt-2 border-t border-white/10 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-[10px] text-slate-400 uppercase mb-1">Capitão da Equipe</label>
                  <select
                    value={career.captainPlayerId ?? career.squad[0]?.id ?? ''}
                    onChange={(e) => onUpdateCareer({ ...career, captainPlayerId: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#080e11] border border-white/15 text-xs text-white"
                  >
                    {career.squad.slice(0, 14).map((p, i) => (
                      <option key={p.id ?? i} value={p.id ?? ''}>
                        {p.name} ({p.position} · OVR {p.rating})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 uppercase mb-1">1º Batedor de Pênaltis</label>
                  <select
                    value={career.setPieceTakers?.penaltyId ?? career.squad[9]?.id ?? ''}
                    onChange={(e) => {
                      const prevOrder = career.penaltyOrderIds ?? [];
                      onUpdateCareer({
                        ...career,
                        setPieceTakers: { ...(career.setPieceTakers ?? {}), penaltyId: e.target.value },
                        penaltyOrderIds: [e.target.value, prevOrder[1] ?? '', prevOrder[2] ?? ''],
                      });
                    }}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#080e11] border border-white/15 text-xs text-white"
                  >
                    {career.squad.slice(0, 14).map((p, i) => (
                      <option key={p.id ?? i} value={p.id ?? ''}>
                        {p.name} (FIN {p.shooting})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 uppercase mb-1">Batedor de Faltas</label>
                  <select
                    value={career.setPieceTakers?.freeKickId ?? career.squad[7]?.id ?? ''}
                    onChange={(e) =>
                      onUpdateCareer({
                        ...career,
                        setPieceTakers: { ...(career.setPieceTakers ?? {}), freeKickId: e.target.value },
                      })
                    }
                    className="w-full px-2.5 py-2 rounded-lg bg-[#080e11] border border-white/15 text-xs text-white"
                  >
                    {career.squad.slice(0, 14).map((p, i) => (
                      <option key={p.id ?? i} value={p.id ?? ''}>
                        {p.name} (PAS {p.passing} · FIN {p.shooting})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 uppercase mb-1">Batedor de Escanteios</label>
                  <select
                    value={career.setPieceTakers?.cornerId ?? career.squad[8]?.id ?? ''}
                    onChange={(e) =>
                      onUpdateCareer({
                        ...career,
                        setPieceTakers: { ...(career.setPieceTakers ?? {}), cornerId: e.target.value },
                      })
                    }
                    className="w-full px-2.5 py-2 rounded-lg bg-[#080e11] border border-white/15 text-xs text-white"
                  >
                    {career.squad.slice(0, 14).map((p, i) => (
                      <option key={p.id ?? i} value={p.id ?? ''}>
                        {p.name} (PAS {p.passing})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Sector Comparison vs Next Opponent (#200) */}
              {userFixture && (() => {
                const oppId = userFixture.homeId === career.clubId ? userFixture.awayId : userFixture.homeId;
                const oppClub = CLUBS_BY_ID[oppId];
                if (!oppClub) return null;
                const sec = computeSectorStrength(career.squad);
                return (
                  <div className="p-3 rounded-lg bg-[#080e11] border border-white/10 text-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase text-sky-300">
                        Força por Setor vs {oppClub.shortName}
                      </span>
                      <span className="text-[10px] text-slate-400">Titulares (11)</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 font-mono-tabular">
                      {(
                        [
                          ['Ataque', sec.att, oppClub.rating.att],
                          ['Meio-Campo', sec.mid, oppClub.rating.mid],
                          ['Defesa', sec.def, oppClub.rating.def],
                        ] as const
                      ).map(([lbl, mine, theirs]) => (
                        <div key={lbl} className="p-2 rounded bg-white/[0.03] border border-white/5 text-center">
                          <div className="text-[10px] text-slate-400">{lbl}</div>
                          <div className="font-bold text-sm mt-0.5">
                            <span className={mine >= theirs ? 'text-emerald-400' : 'text-amber-300'}>{mine}</span>
                            <span className="text-slate-500 mx-1">x</span>
                            <span className="text-slate-300">{theirs}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* Saved Tactical Presets (#199) */}
              <div className="pt-2 border-t border-white/10 space-y-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    value={presetNameInput}
                    onChange={(e) => setPresetNameInput(e.target.value)}
                    placeholder="Nome da tática..."
                    className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-lg bg-[#080e11] border border-white/15 text-xs text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const nextCareer = saveTacticalPresetInCareer(career, presetNameInput);
                      onUpdateCareer(nextCareer);
                      setActionToast(`Predefinição tática "${presetNameInput}" salva!`);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/35 text-emerald-300 font-bold text-xs cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Salvar Predefinição
                  </button>
                </div>
                {(career.tacticalPresets ?? []).length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {(career.tacticalPresets ?? []).map((pr) => (
                      <button
                        key={pr.id}
                        type="button"
                        onClick={() =>
                          onUpdateCareer({
                            ...career,
                            tactics: {
                              ...pr.tactics,
                              substitutionPlan: career.tactics.substitutionPlan,
                            },
                          })
                        }
                        className="px-2.5 py-1 rounded bg-[#080e11] hover:bg-white/10 border border-white/15 text-[11px] font-semibold text-slate-200 cursor-pointer"
                      >
                        Carregar: {pr.name} ({pr.tactics.formation})
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setTab('analise')}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/35 text-xs font-bold text-emerald-300 cursor-pointer transition-colors"
              >
                <BarChart3 className="w-4 h-4" />
                Abrir Análise Tática Completa (Sugestões vs Adversário)
              </button>
            </div>
          </div>
        )}

        {tab === 'analise' && (
          <TacticalAnalyticsPanel
            career={career}
            club={activeClub}
            activeComp={activeComp ?? null}
            nextFixture={userFixture}
            onApplyRecommendation={handleApplyAnalyticsTactics}
            onPromoteBenchPlayer={handlePromoteBenchPlayer}
            onInspectPlayer={(player) =>
              setInspectedPlayer({
                player,
                clubName: activeClub.name,
                accentColor: activeClub.colors.primary,
              })
            }
          />
        )}

        {tab === 'desempenho' && (
          <CareerPerformanceDashboard
            career={career}
            activeClub={activeClub}
            activeComp={activeComp ?? null}
            onGoToSeason={() => setTab('temporada')}
          />
        )}

        {tab === 'elenco' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Contract Renewal Modal (#31) */}
            {renewModalPlayer && (
              <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
                <div className="w-full max-w-md rounded-xl bg-[#0d1519] border border-white/15 p-5 space-y-4 shadow-2xl">
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <div>
                      <div className="text-[10px] uppercase font-bold text-emerald-400">Renovação de Contrato</div>
                      <h3 className="font-display font-extrabold text-xl text-white">
                        {renewModalPlayer.name} ({renewModalPlayer.position})
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRenewModalPlayer(null)}
                      className="p-1.5 rounded bg-white/5 hover:bg-white/15 text-slate-300 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="space-y-3 text-xs">
                    <div>
                      <div className="flex justify-between mb-1">
                        <span className="text-slate-300">Anos Adicionais</span>
                        <span className="font-mono-tabular font-bold text-emerald-400">+{renewAddYears} ano(s)</span>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {[1, 2, 3].map((y) => (
                          <button
                            key={y}
                            type="button"
                            onClick={() => setRenewAddYears(y)}
                            className={`py-2 rounded-lg font-bold cursor-pointer ${
                              renewAddYears === y ? 'bg-emerald-500 text-slate-950' : 'bg-[#080e11] border border-white/10 text-slate-300'
                            }`}
                          >
                            +{y} ano{y > 1 ? 's' : ''}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between mb-1">
                        <span className="text-slate-300">Novo Salário Mensal</span>
                        <span className="font-mono-tabular font-bold text-amber-300">R$ {renewWage}k/mês</span>
                      </div>
                      <input
                        type="range"
                        min={Math.max(20, Math.round((renewModalPlayer.wageThousands ?? 60) * 0.9))}
                        max={Math.max(80, Math.round((renewModalPlayer.wageThousands ?? 60) * 1.6))}
                        step={5}
                        value={renewWage}
                        onChange={(e) => setRenewWage(Number(e.target.value))}
                        className="w-full accent-amber-400"
                      />
                    </div>
                  </div>
                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setRenewModalPlayer(null)}
                      className="flex-1 py-2.5 rounded-lg bg-white/10 text-slate-200 font-bold text-xs cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmRenewContract}
                      className="flex-1 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer"
                    >
                      Assinar Renovação
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="lg:col-span-8 bg-[#0d1519] border border-white/10 rounded-xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="font-display font-bold text-2xl text-white">Elenco Profissional</h2>
                  <span className="text-xs text-slate-400">
                    Stamina, cartões, lesões, contratos e estatísticas completas
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      value={squadSearchQuery}
                      onChange={(e) => setSquadSearchQuery(e.target.value)}
                      placeholder="Filtrar atleta..."
                      className="pl-8 pr-2.5 py-1.5 rounded-lg bg-[#080e11] border border-white/15 text-xs text-white w-36"
                    />
                  </div>
                  <button
                    onClick={() => setSquadView('contracts')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      squadView === 'contracts' ? 'bg-emerald-500 text-slate-950' : 'bg-white/5 text-slate-300'
                    }`}
                  >
                    Contratos &amp; Físico
                  </button>
                  <button
                    onClick={() => setSquadView('stats')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      squadView === 'stats' ? 'bg-amber-400 text-slate-950' : 'bg-white/5 text-slate-300'
                    }`}
                  >
                    Estatísticas
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto max-h-[540px] overflow-y-auto">
                {squadView === 'contracts' ? (
                  <table className="w-full text-xs">
                    <thead className="sticky top-0 bg-[#0d1519]">
                      <tr className="text-slate-400 border-b border-white/10">
                        <th className="py-2 text-left">Jogador</th>
                        <th className="py-2 text-left">Pos</th>
                        <th className="py-2 text-right">OVR</th>
                        <th className="py-2 text-right">Fôlego</th>
                        <th className="py-2 text-right">Valor</th>
                        <th className="py-2 text-right">Contrato</th>
                        <th className="py-2 text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody>
                      {career.squad
                        .map((p, idx) => ({ p, idx }))
                        .filter(({ p }) => {
                          const q = squadSearchQuery.trim().toLowerCase();
                          if (!q) return true;
                          return p.name.toLowerCase().includes(q) || p.position.toLowerCase().includes(q);
                        })
                        .map(({ p, idx }) => {
                          const stam = Math.round(p.stamina ?? 96);
                          const expiring = (p.contractYears ?? 2) <= 1;
                          return (
                        <tr key={p.id ?? `${p.name}-${idx}`} className="border-b border-white/5">
                          <td className="py-2">
                            <button
                              type="button"
                              onClick={() =>
                                setInspectedPlayer({
                                  player: p,
                                  clubName: activeClub.name,
                                  accentColor: activeClub.colors.primary,
                                })
                              }
                              className="flex items-center gap-2.5 text-left group cursor-pointer"
                              title="Ver foto e radar de atributos"
                            >
                              <PlayerAvatarPhoto
                                name={p.name}
                                clubName={activeClub.name}
                                playerPhotoUrl={p.playerPhotoUrl ?? p.photoUrl}
                                number={p.number}
                                primaryColor={activeClub.colors.primary}
                                size="sm"
                              />
                              <div>
                                <div className="font-semibold text-white group-hover:text-emerald-300 transition-colors flex flex-wrap items-center gap-1">
                                  <span>{p.name}</span>
                                  <span className={`text-[10px] font-bold ${idx < 11 ? 'text-emerald-400' : 'text-slate-500'}`}>
                                    {idx < 11 ? 'TIT' : 'RES'}
                                  </span>
                                  {(p.suspendedMatches ?? 0) > 0 && (
                                    <span className="px-1 rounded bg-rose-500/25 text-rose-300 text-[9px] font-extrabold">
                                      SUSP
                                    </span>
                                  )}
                                  {(p.injuredMatches ?? 0) > 0 && (
                                    <span
                                      className="px-1 rounded bg-orange-500/25 text-orange-300 text-[9px] font-extrabold"
                                      title={p.injuryType ?? 'Departamento Médico'}
                                    >
                                      DM {p.injuredMatches}j · {p.injuryType ?? 'Lesão'}
                                    </span>
                                  )}
                                  {(p.yellowAccumulated ?? 0) >= 2 && (
                                    <span className="text-[10px]" title="Pendurado (2 cartões amarelos)">🟨🟨</span>
                                  )}
                                  {p.onLoanFromClubId && (
                                    <span className="text-[10px] text-sky-400 font-bold">EMPRÉSTIMO</span>
                                  )}
                                  {p.isCustomPlayer && (
                                    <span className="text-[10px] text-amber-400 font-bold">SEU CRAQUE</span>
                                  )}
                                </div>
                                <div className="text-[10px] text-slate-400">
                                  {p.age ?? 24}a · R${p.wageThousands ?? 80}k · Moral {p.morale ?? 76}% ({getMoraleTierLabel(p.morale ?? 76).label})
                                </div>
                              </div>
                            </button>
                          </td>
                          <td className="py-2 font-mono-tabular text-slate-300">{p.position}</td>
                          <td className="py-2 text-right font-mono-tabular font-bold text-amber-400">{p.rating}</td>
                          <td className="py-2 text-right font-mono-tabular">
                            <span
                              className={`font-bold ${
                                stam >= 75 ? 'text-emerald-400' : stam >= 58 ? 'text-amber-300' : 'text-rose-400'
                              }`}
                            >
                              {stam}%
                            </span>
                          </td>
                          <td className="py-2 text-right font-mono-tabular text-slate-300">
                            R${(p.marketValue ?? 5).toFixed(1)}M
                          </td>
                          <td className="py-2 text-right font-mono-tabular">
                            <span className={expiring ? 'text-rose-400 font-bold' : 'text-slate-300'}>
                              {p.contractYears ?? 2}a{expiring ? ' ⚠' : ''}
                            </span>
                          </td>
                          <td className="py-2 text-right space-x-1 whitespace-nowrap">
                            <button
                              onClick={() =>
                                setInspectedPlayer({
                                  player: p,
                                  clubName: activeClub.name,
                                  accentColor: activeClub.colors.primary,
                                })
                              }
                              className="px-2 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-300 text-[11px] font-semibold cursor-pointer"
                            >
                              Radar
                            </button>
                            <button
                              onClick={() => handleSwapPlayers(idx)}
                              className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                                swapIdx === idx
                                  ? 'bg-amber-400 text-slate-950'
                                  : 'bg-white/10 hover:bg-white/15 text-slate-200'
                              }`}
                            >
                              {swapIdx === idx ? 'Selecionado' : 'Escalar'}
                            </button>
                            {!p.onLoanFromClubId && (
                              <button
                                onClick={() => openRenewContractModal(p)}
                                title="Negociar renovação de contrato"
                                className="px-2 py-1 rounded bg-sky-500/20 hover:bg-sky-500/35 text-sky-300 text-[11px] font-semibold cursor-pointer"
                              >
                                Renovar
                              </button>
                            )}
                            {career.squad.length > 11 && !p.isCustomPlayer && !p.onLoanFromClubId && (
                              <button
                                onClick={() => handleSellPlayer(idx)}
                                className="px-2 py-1 rounded bg-rose-500/20 hover:bg-rose-500/35 text-rose-300 text-[11px] font-semibold cursor-pointer"
                              >
                                Vender
                              </button>
                            )}
                          </td>
                        </tr>
                          );
                        })}
                    </tbody>
                  </table>
                ) : (
                  <table className="w-full text-xs">
                    <thead className="sticky top-0 bg-[#0d1519]">
                      <tr className="text-slate-400 border-b border-white/10">
                        <th className="py-2 text-left">Jogador</th>
                        <th className="py-2 text-right">J (Temp)</th>
                        <th className="py-2 text-right">G</th>
                        <th className="py-2 text-right">A</th>
                        <th className="py-2 text-right">DES</th>
                        <th className="py-2 text-right">DEF</th>
                        <th className="py-2 text-right">PAS%</th>
                        <th className="py-2 text-right">Nota</th>
                        <th className="py-2 text-right">Carreira (G/Tít)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {career.squad.map((p, idx) => {
                        const ss = p.seasonStats;
                        const cs = p.careerStats;
                        const passAcc =
                          ss && ss.passesAttempted > 0
                            ? Math.round((ss.passesCompleted / ss.passesAttempted) * 100)
                            : 82;
                        return (
                          <tr key={p.id ?? `${p.name}-${idx}`} className="border-b border-white/5 text-slate-200">
                            <td className="py-2 font-semibold">
                              <div className="flex items-center gap-2">
                                <PlayerAvatarPhoto
                                  name={p.name}
                                  clubName={activeClub.name}
                                  playerPhotoUrl={p.playerPhotoUrl ?? p.photoUrl}
                                  number={p.number}
                                  primaryColor={activeClub.colors.primary}
                                  size="sm"
                                />
                                <div>
                                  <span>{p.name}</span>{' '}
                                  <span className="text-slate-400 font-normal">({p.position})</span>
                                </div>
                              </div>
                            </td>
                            <td className="py-2 text-right font-mono-tabular">{ss?.matches ?? 0}</td>
                            <td className="py-2 text-right font-mono-tabular text-emerald-400 font-bold">
                              {ss?.goals ?? 0}
                            </td>
                            <td className="py-2 text-right font-mono-tabular">{ss?.assists ?? 0}</td>
                            <td className="py-2 text-right font-mono-tabular">{ss?.tackles ?? 0}</td>
                            <td className="py-2 text-right font-mono-tabular">{ss?.saves ?? 0}</td>
                            <td className="py-2 text-right font-mono-tabular">{passAcc}%</td>
                            <td className="py-2 text-right font-mono-tabular font-bold text-amber-400">
                              {(ss?.avgRating ?? 6.5).toFixed(1)}
                            </td>
                            <td className="py-2 text-right font-mono-tabular text-slate-400">
                              {cs?.goals ?? 0}G · {cs?.titles ?? 0}🏆
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>

            {/* Youth Academy */}
            <div className="lg:col-span-4 bg-[#0d1519] border border-white/10 rounded-xl p-5">
                <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="font-display font-bold text-2xl text-white">Categorias de Base</h2>
                  <p className="text-xs text-slate-400">
                    Nível {career.academyLevel ?? 1} · {career.trainingPoints} PT · {(career.youthScoutMissions?.length ?? 0)} missões
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setTab('base')}
                  className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-500/35 text-emerald-300 text-xs font-bold cursor-pointer"
                >
                  Central da Base →
                </button>
              </div>

              <div className="space-y-3">
                {career.youthAcademy.slice(0, 4).map((y) => (
                  <div key={y.id} className="p-3.5 rounded-lg bg-[#080e11] border border-white/10">
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <div className="text-sm font-bold text-white">{y.name}</div>
                        <div className="text-[11px] text-slate-400">
                          {y.position} · {y.age} anos · {y.originState} · {y.seasonsInAcademy ?? 1}ª temp.
                        </div>
                      </div>
                      <div className="text-right font-mono-tabular">
                        <div className="text-sm font-bold text-emerald-400">OVR {y.rating}</div>
                        <div className="text-[11px] text-amber-300">POT {y.potential}</div>
                      </div>
                    </div>

                    <div className="h-1.5 w-full bg-slate-800 rounded-sm overflow-hidden mb-3">
                      <div
                        className="h-full bg-emerald-500"
                        style={{ width: `${y.trainingProgress}%` }}
                      />
                    </div>

                    <div className="flex gap-2">
                      <button
                        disabled={career.trainingPoints <= 0}
                        onClick={() => handleTrainProspect(y.id)}
                        className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded bg-amber-400/20 hover:bg-amber-400/35 disabled:opacity-40 text-amber-300 text-xs font-bold cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Treinar
                      </button>
                      <button
                        onClick={() => handlePromoteProspect(y.id, 4)}
                        className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        Promover
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'base' && (
          <YouthAcademyPanel
            career={career}
            activeClub={activeClub}
            onUpdateCareer={onUpdateCareer}
            onTrainProspect={handleTrainProspect}
            onPromoteProspect={handlePromoteProspect}
          />
        )}

        {tab === 'mercado' && (
          <TransferMarketPanel
            career={career}
            activeClub={activeClub}
            onUpdateCareer={onUpdateCareer}
          />
        )}

        {tab === 'diretoria' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-4">
              <h2 className="font-display font-bold text-2xl text-white">Objetivos da Diretoria</h2>
              <div className="p-4 rounded-lg bg-[#080e11] border border-white/10">
                <div className="flex justify-between text-xs font-semibold mb-1.5">
                  <span className="text-slate-300">Confiança da Diretoria e Torcida</span>
                  <span className="font-mono-tabular text-emerald-400">{career.boardConfidence}%</span>
                </div>
                <div className="h-2.5 bg-slate-800 rounded-sm overflow-hidden">
                  <div
                    className="h-full bg-emerald-500"
                    style={{ width: `${career.boardConfidence}%` }}
                  />
                </div>
              </div>

              <div className="p-4 rounded-lg bg-[#080e11] border border-white/10 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-white">
                      Agenda com Diretoria &amp; Sala de Imprensa
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Convoque reuniões ou fale com a imprensa para elevar a moral ({career.teamMorale ?? 78}%) e confiança ({career.boardConfidence}%).
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => openPressBoardRoom('board', 'pre_match', null)}
                      className="px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer whitespace-nowrap"
                    >
                      Reunião com a Diretoria
                    </button>
                    <button
                      type="button"
                      onClick={() => openPressBoardRoom('press', 'pre_match', null)}
                      className="px-3 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs cursor-pointer whitespace-nowrap"
                    >
                      Entrevista Coletiva
                    </button>
                  </div>
                </div>
                {(career.pressBoardHistory ?? []).length > 0 && (
                  <div className="pt-2 border-t border-white/10 space-y-1.5">
                    <div className="text-[11px] font-bold text-slate-300">
                      Registros Recentes de Coletivas &amp; Reuniões
                    </div>
                    {(career.pressBoardHistory ?? []).slice(0, 4).map((entry) => (
                      <div
                        key={entry.id}
                        className="flex flex-wrap items-center justify-between gap-2 text-[11px] bg-[#0d1519] border border-white/8 rounded px-2.5 py-1.5"
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-amber-300">
                            {entry.room === 'board' ? 'Diretoria' : 'Coletiva'}
                          </span>
                          <span className="text-slate-500 mx-1">·</span>
                          <span className="text-slate-200 truncate">{entry.headline}</span>
                        </div>
                        <span className="font-mono-tabular text-emerald-300 font-semibold shrink-0">
                          Moral {entry.moraleDelta >= 0 ? '+' : ''}{entry.moraleDelta}% · Dir.{' '}
                          {entry.boardDelta >= 0 ? '+' : ''}{entry.boardDelta}%
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-3">
                {career.objectives.map((obj) => (
                  <div
                    key={obj.id}
                    className={`p-4 rounded-lg border ${
                      obj.completed
                        ? 'bg-emerald-500/10 border-emerald-500/35'
                        : 'bg-[#080e11] border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="text-sm font-bold text-white">{obj.title}</div>
                      {obj.completed ? (
                        <span className="flex items-center gap-1 text-xs font-bold text-emerald-400">
                          <CheckCircle2 className="w-4 h-4" />
                          Meta Atingida
                        </span>
                      ) : (
                        <span className="font-mono-tabular text-xs text-amber-300 font-semibold">
                          Atual: {obj.currentValue} / Meta: {obj.targetValue}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 mt-1">{obj.description}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 space-y-5">
              {/* Club Facilities Upgrade (#21) & Master Sponsor (#20) */}
              <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-bold text-xl text-white flex items-center gap-2">
                    <Building2 className="w-5 h-5 text-emerald-400" />
                    Estrutura do Clube
                  </h3>
                  <span className="text-[11px] font-mono-tabular text-emerald-400 font-bold">
                    Caixa R$ {career.budgetMillions.toFixed(1)}M
                  </span>
                </div>
                {actionToast && (
                  <div className="p-2 rounded bg-emerald-500/15 border border-emerald-400/35 text-[11px] text-emerald-200">
                    {actionToast}
                  </div>
                )}
                <div className="space-y-2">
                  {(
                    [
                      ['trainingCenter', 'Centro de Treinamento', 'Acelera evolução em treinos'],
                      ['medicalDept', 'Departamento Médico', 'Recupera stamina e reduz lesões'],
                      ['stadiumLevel', 'Infraestrutura do Estádio', 'Aumenta bilheteria e renda'],
                    ] as [keyof ClubFacilities, string, string][]
                  ).map(([fKey, title, desc]) => {
                    const lvl = (career.facilities ?? { trainingCenter: 1, medicalDept: 1, stadiumLevel: 1 })[fKey];
                    const cost = lvl === 1 ? 8 : 16;
                    return (
                      <div
                        key={fKey}
                        className="flex items-center justify-between gap-2 p-3 rounded-lg bg-[#080e11] border border-white/10 text-xs"
                      >
                        <div>
                          <div className="font-bold text-white">
                            {title} · <span className="text-amber-300">Nv. {lvl}/3</span>
                          </div>
                          <div className="text-[11px] text-slate-400">{desc}</div>
                        </div>
                        <button
                          type="button"
                          disabled={lvl >= 3 || career.budgetMillions < cost}
                          onClick={() => handleUpgradeFacility(fKey)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:bg-white/10 disabled:text-slate-500 text-slate-950 font-bold text-[11px] cursor-pointer whitespace-nowrap"
                        >
                          {lvl >= 3 ? 'Máximo' : `Melhorar (R$${cost}M)`}
                        </button>
                      </div>
                    );
                  })}
                </div>

                {career.sponsor && (
                  <div className="p-3 rounded-lg bg-[#080e11] border border-amber-400/25 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-amber-300 flex items-center gap-1.5">
                        <Coins className="w-3.5 h-3.5" />
                        Patrocinador: {career.sponsor.name}
                      </span>
                      <span className="font-mono-tabular text-emerald-400 font-bold">Ativo</span>
                    </div>
                    <div className="text-[11px] text-slate-300">
                      Cota fixa: <strong>+R$ {career.sponsor.fixedPerRound.toFixed(1)}M/rodada</strong> · Bônus Título:{' '}
                      <strong className="text-amber-300">+R$ {career.sponsor.titleBonus.toFixed(1)}M</strong>
                    </div>
                  </div>
                )}
              </div>

              <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5">
                <h3 className="font-display font-bold text-xl text-white mb-2">
                  Estratégia do Projeto
                </h3>
                {(() => {
                  const s = CAREER_STRATEGIES.find((x) => x.id === career.strategy);
                  return s ? (
                    <div className="p-3.5 rounded-lg bg-[#080e11] border border-emerald-500/30">
                      <div className="text-sm font-bold text-emerald-400">{s.title}</div>
                      <p className="text-xs text-slate-300 mt-1">{s.subtitle}</p>
                      <p className="text-xs text-amber-300 mt-2">{s.bonusDesc}</p>
                    </div>
                  ) : null;
                })()}
              </div>

              <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h3 className="font-display font-bold text-xl text-white flex items-center gap-2">
                    <Award className="w-5 h-5 text-amber-400" />
                    Sala de Troféus ({career.trophies.length})
                  </h3>
                  {onOpenMuseum && (
                    <button
                      type="button"
                      onClick={() => onOpenMuseum(career.clubId)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-amber-300 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Landmark className="w-3.5 h-3.5" />
                      Museu do Clube
                    </button>
                  )}
                </div>
                {career.trophies.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Nenhum título conquistado nesta carreira ainda. Conquiste o Estadual ou o Brasileirão!
                  </p>
                ) : (
                  <div className="space-y-2">
                    {career.trophies.map((tr, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between p-3 rounded-lg bg-amber-400/10 border border-amber-400/25 text-xs"
                      >
                        <div>
                          <div className="font-bold text-amber-300">{tr.competitionName}</div>
                          <div className="text-slate-300">{tr.clubName}</div>
                        </div>
                        <span className="font-mono-tabular font-bold text-white">{tr.seasonYear}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Comissão Técnica (#82) */}
              <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-3">
                <h3 className="font-display font-bold text-xl text-white">Comissão Técnica</h3>
                <div className="space-y-2">
                  {(
                    career.staff ?? [
                      { role: 'auxiliar', name: 'Carlos Eduardo', level: 1, bonusLabel: '+Entrosamento e tática' },
                      { role: 'preparador', name: 'Rodrigo Santana', level: 1, bonusLabel: '+Recuperação física' },
                      { role: 'analista', name: 'Lucas Mendes', level: 1, bonusLabel: '+Scout e moral pós-jogo' },
                    ]
                  ).map((st) => {
                    const upgradeCost = st.level === 1 ? 3.5 : 7.0;
                    return (
                      <div
                        key={st.role}
                        className="flex items-center justify-between gap-2 p-3 rounded-lg bg-[#080e11] border border-white/10 text-xs"
                      >
                        <div>
                          <div className="font-bold text-white">
                            {st.name} · <span className="text-emerald-400 uppercase">{st.role} Nv. {st.level}/3</span>
                          </div>
                          <div className="text-[11px] text-slate-400">{st.bonusLabel}</div>
                        </div>
                        <button
                          type="button"
                          disabled={st.level >= 3 || career.budgetMillions < upgradeCost}
                          onClick={() => {
                            const res = hireOrUpgradeStaff(career, st.role);
                            if (res.ok) onUpdateCareer(res.nextCareer);
                            setActionToast(res.message);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:bg-white/10 disabled:text-slate-500 text-slate-950 font-bold text-[11px] cursor-pointer whitespace-nowrap shrink-0"
                        >
                          {st.level >= 3 ? 'Nível Máx.' : `Evoluir (R$${upgradeCost.toFixed(1)}M)`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Finanças, Teto Salarial, Banco & Extrato (#271-278, #305) */}
              <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-bold text-xl text-white">Finanças &amp; Empréstimos</h3>
                  <span className="font-mono-tabular text-slate-300">
                    Dívida: <strong className="text-rose-400">R$ {(career.bankDebtMillions ?? 0).toFixed(1)}M</strong>
                  </span>
                </div>
                <div className="flex items-center justify-between p-2.5 rounded-lg bg-[#080e11] border border-white/10">
                  <span className="text-slate-400">Folha Mensal / Teto</span>
                  <span className="font-mono-tabular font-bold text-emerald-400">
                    R$ {computeSquadMonthlyWageMillions(career.squad).toFixed(2)}M / R$ {(career.wageCapMillions ?? 12).toFixed(2)}M
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const res = takeOrPayBankLoan(career, 'take');
                      if (res.ok) onUpdateCareer(res.nextCareer);
                      setActionToast(res.message);
                    }}
                    className="py-2 px-2.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-amber-200 font-bold text-[11px] cursor-pointer whitespace-nowrap"
                  >
                    Empréstimo +R$ 10M
                  </button>
                  <button
                    type="button"
                    disabled={
                      (career.bankDebtMillions ?? 0) <= 0 ||
                      career.budgetMillions < Math.min(career.bankDebtMillions ?? 0, 6)
                    }
                    onClick={() => {
                      const res = takeOrPayBankLoan(career, 'repay');
                      if (res.ok) onUpdateCareer(res.nextCareer);
                      setActionToast(res.message);
                    }}
                    className="py-2 px-2.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-40 border border-emerald-500/35 text-emerald-200 font-bold text-[11px] cursor-pointer whitespace-nowrap"
                  >
                    Amortizar até R$ 6M
                  </button>
                </div>

                {(career.financialLedger ?? []).length > 0 && (
                  <div className="max-h-40 overflow-y-auto space-y-1 pt-1 border-t border-white/10">
                    {(career.financialLedger ?? []).slice(0, 8).map((entry) => (
                      <div key={entry.id} className="flex items-center justify-between text-[11px] py-1 border-b border-white/5">
                        <span className="text-slate-300 truncate pr-2">
                          R{entry.round} · {entry.description}
                        </span>
                        <span
                          className={`font-mono-tabular font-bold shrink-0 ${
                            entry.deltaMillions >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {entry.deltaMillions >= 0 ? '+' : ''}
                          R$ {entry.deltaMillions.toFixed(1)}M
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Dificuldade & Recordes/Conquistas (#295, #401, #437) */}
              <div className="bg-[#0d1519] border border-white/10 rounded-xl p-5 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-bold text-xl text-white">Dificuldade &amp; Conquistas</h3>
                  <div className="flex gap-1">
                    {(
                      [
                        ['facil', 'Fácil'],
                        ['realista', 'Realista'],
                        ['lendario', 'Lendário'],
                      ] as [CareerDifficulty, string][]
                    ).map(([did, dlbl]) => (
                      <button
                        key={did}
                        type="button"
                        onClick={() => onUpdateCareer({ ...career, difficulty: did })}
                        className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer ${
                          (career.difficulty ?? 'realista') === did
                            ? 'bg-emerald-500 text-slate-950'
                            : 'bg-white/10 text-slate-300'
                        }`}
                      >
                        {dlbl}
                      </button>
                    ))}
                  </div>
                </div>

                {career.records && (
                  <div className="grid grid-cols-3 gap-2 font-mono-tabular text-center">
                    <div className="p-2 rounded bg-[#080e11] border border-white/10">
                      <div className="text-[10px] text-slate-400">Maior Goleada</div>
                      <div className="font-bold text-emerald-400 truncate mt-0.5">
                        {career.records.biggestWinScore ?? '—'}
                      </div>
                    </div>
                    <div className="p-2 rounded bg-[#080e11] border border-white/10">
                      <div className="text-[10px] text-slate-400">Série Atual</div>
                      <div className="font-bold text-amber-300 mt-0.5">
                        {career.records.unbeatenStreak ?? 0} jogos
                      </div>
                    </div>
                    <div className="p-2 rounded bg-[#080e11] border border-white/10">
                      <div className="text-[10px] text-slate-400">Maior Invencib.</div>
                      <div className="font-bold text-sky-300 mt-0.5">
                        {career.records.bestUnbeatenStreak ?? 0} jogos
                      </div>
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  {(career.achievements ?? []).length === 0 ? (
                    <div className="p-2.5 rounded-lg bg-[#080e11] border border-white/10 text-[11px] text-slate-400">
                      Jogue partidas (5 jogos invicto, goleada por 3+ gols ou 85% de química) para desbloquear conquistas!
                    </div>
                  ) : (
                    (career.achievements ?? []).map((ach) => (
                      <div
                        key={ach.id}
                        className="p-2 rounded-lg border flex items-center justify-between bg-emerald-500/12 border-emerald-400/35 text-emerald-200"
                      >
                        <div>
                          <div className="font-bold text-[11px]">{ach.title}</div>
                          <div className="text-[10px] opacity-80">{ach.description}</div>
                        </div>
                        <span className="text-[10px] font-bold shrink-0">
                          ✓ {ach.unlockedSeason ?? career.seasonYear}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
      <PressAndBoardModal
        open={Boolean(pressBoardModal?.open)}
        payload={pressBoardModal?.payload ?? null}
        initialRoom={pressBoardModal?.room ?? 'press'}
        coachName={career.managerName}
        currentMorale={career.teamMorale ?? 78}
        currentBoardConfidence={career.boardConfidence}
        currentChemistry={career.teamChemistry ?? 76}
        confirmLabel={
          pressBoardModal?.launchMatchAfterSimMode !== null &&
          pressBoardModal?.launchMatchAfterSimMode !== undefined
            ? 'Aplicar Moral e Ir para o Jogo'
            : undefined
        }
        skipLabel={
          pressBoardModal?.launchMatchAfterSimMode !== null &&
          pressBoardModal?.launchMatchAfterSimMode !== undefined
            ? 'Pular para o Jogo'
            : 'Fechar'
        }
        onComplete={(summary: PressBoardOutcomeSummary) => {
          if (!pressBoardModal) return;
          const afterCareer = applyPressBoardSummaryToCareer({
            career,
            opponentClub: pressBoardModal.payload.opponentClub,
            summary,
          });
          const withKey = pressBoardModal.briefingKey
            ? { ...afterCareer, lastPreMatchBriefingKey: pressBoardModal.briefingKey }
            : afterCareer;
          onUpdateCareer(withKey);
          setPressTakenThisRound(true);
          setActionToast(
            `${summary.headlines[0] ?? 'Agenda concluída'} (Moral ${summary.moraleDelta >= 0 ? '+' : ''}${summary.moraleDelta}%, Diretoria ${summary.boardDelta >= 0 ? '+' : ''}${summary.boardDelta}%)`
          );
          const pendingSim = pressBoardModal.launchMatchAfterSimMode;
          setPressBoardModal(null);
          if (pendingSim !== null && pendingSim !== undefined) {
            launchCareerMatchNow(withKey, pendingSim);
          }
        }}
        onSkip={() => {
          if (!pressBoardModal) return;
          const pendingSim = pressBoardModal.launchMatchAfterSimMode;
          const key = pressBoardModal.briefingKey;
          setPressBoardModal(null);
          if (pendingSim !== null && pendingSim !== undefined) {
            const nextCareer = key ? { ...career, lastPreMatchBriefingKey: key } : career;
            if (key) onUpdateCareer(nextCareer);
            launchCareerMatchNow(nextCareer, pendingSim);
          }
        }}
      />
      {visualEditorModal}
      {career.seasonState.championId && CLUBS_BY_ID[career.seasonState.championId] && activeComp && (
        <AwardCeremonyModal
          open={
            awardCeremonyOpen ||
            (career.seasonState.championId === career.clubId &&
              celebratedSeasonKey !== `${career.seasonYear}-${career.phase}-${career.seasonState.championId}`)
          }
          championClub={CLUBS_BY_ID[career.seasonState.championId]}
          competitionName={activeComp.name}
          shortCompetition={activeComp.shortName}
          year={career.seasonYear}
          tier={career.phase === 'estadual' ? 'estadual' : 'nacional'}
          awards={computeSeasonAwards(career.seasonState, career.clubId, career.squad)}
          playerHighlightName={career.managerName}
          onOpenMuseum={onOpenMuseum}
          onClose={() => {
            setAwardCeremonyOpen(false);
            setCelebratedSeasonKey(`${career.seasonYear}-${career.phase}-${career.seasonState.championId}`);
          }}
        />
      )}
      {setPieceTraining && activeComp && userFixture && CLUBS_BY_ID[career.clubId] && (
        <KnockoutSetPieceTrainingModal
          open
          userClub={{ ...CLUBS_BY_ID[career.clubId], squad: career.squad }}
          opponentClub={
            CLUBS_BY_ID[
              userFixture.homeId === career.clubId ? userFixture.awayId : userFixture.homeId
            ] ?? CLUBS_BY_ID[career.clubId]
          }
          competitionName={activeComp.name}
          roundLabel="Mata-Mata Eliminatório"
          showAutoPromptToggle={setPieceTraining.autoPrompt}
          launchMatchLabel={
            setPieceTraining.autoPrompt ? 'Ir Direto para a Partida em 3D' : 'Jogar em 3D'
          }
          onLaunchMatch={() => handlePlayCareerMatch(false, true)}
          onClose={() => setSetPieceTraining(null)}
        />
      )}
    </div>
  );
};

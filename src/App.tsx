import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CLUBS,
  CLUBS_BY_ID,
  CLUB_VISUAL_OVERRIDES_STORAGE_KEY,
  COMPETITIONS_BY_ID,
  CUSTOM_CLUBS_STORAGE_KEY,
  applyMatchResultToSeason,
  createSeasonState,
  registerCustomClub,
} from './data/brazilianFootball';
import {
  DEFAULT_TACTICS,
  advanceYouthAcademyOnRound,
  applyCareerMatchRealismPatch,
  buildChampionSquadSnapshot,
  computeClubMatchRating,
  createCareerMatchTrendPoint,
  generateIncomingOffers,
  mergeCustomPlayerIntoSquad,
  reconcileSavedCareerDivision,
  resolveActiveCareerCompetition,
} from './data/careerUtils';
import {
  applyMatchOutcomeToPlayerCareer,
  resolvePlayerCareerCompetition,
} from './data/playerCareerUtils';
import { mergeMatchPerformancesIntoSeason } from './data/seasonLeadersUtils';
import {
  COACH_STORAGE_KEY,
  DEFAULT_COACH_PROFILE,
  SQUAD_OVERRIDES_STORAGE_KEY,
  applySquadOverrides,
} from './data/customization';
import {
  CareerNewsItem,
  CareerState,
  ChampionshipWinnerRecord,
  Club,
  CompetitionSeasonState,
  ConsoleModelId,
  ConsoleStoreState,
  ControlDeviceProfile,
  CustomCoachProfile,
  CustomPlayerProfile,
  CustomStadiumConfig,
  MatchConfig,
  MatchPlayerPerformance,
  MatchStats,
  PlayerCareerState,
  PresidentCareerState,
  SquadPlayerOverride,
  TrophyTier,
  UtState,
} from './types/football';
import { UT_STORAGE_KEY, createInitialUtState } from './data/ultimateTeamUtils';
import {
  CONSOLE_STORE_STORAGE_KEY,
  createInitialConsoleStoreState,
} from './data/consoleStoreUtils';
import { CareerHub } from './components/CareerHub';
import { ChampionshipsHub } from './components/ChampionshipsHub';
import { ClubKitCrestEditor } from './components/ClubKitCrestEditor';
import { CoachCreator } from './components/CoachCreator';
import { ConsoleBootOverlay } from './components/ConsoleBootOverlay';
import { ConsoleStoreHub } from './components/ConsoleStoreHub';
import { CoverScreen, MainHubDestination } from './components/CoverScreen';
import { FirstPersonTravelTransition } from './components/FirstPersonTravelTransition';
import { IntroSplashScreen } from './components/IntroSplashScreen';
import { MatchViewport } from './components/MatchViewport';
import { PressAndBoardModal } from './components/PressAndBoardModal';
import {
  PressBoardOutcomeSummary,
  PressBoardSessionPayload,
  applyPressBoardSummaryToCareer,
  applyPressBoardSummaryToPlayerCareer,
  buildPressBoardSessionPayload,
  evaluateDecisiveMatchContext,
} from './data/pressAndBoardUtils';
import { resolveClubCountryInfo } from './data/playerPassportUtils';
import { MultiplayerHub } from './components/MultiplayerHub';
import { NewsPortalHub } from './components/NewsPortalHub';
import { OpenWorldMapHub } from './components/OpenWorldMapHub';
import { PlayerCareerHub } from './components/PlayerCareerHub';
import { PresidentCareerHub } from './components/PresidentCareerHub';
import { PlayerCreator } from './components/PlayerCreator';
import { SimulationHub } from './components/SimulationHub';
import { StadiumEditor } from './components/StadiumEditor';
import { StadiumMapHub } from './components/StadiumMapHub';
import { TrophyMuseumHub } from './components/TrophyMuseumHub';
import { TrainingHub } from './components/TrainingHub';
import { UltimateTeamHub } from './components/UltimateTeamHub';
import { BrazilAnthemsModal } from './components/BrazilAnthemsModal';
import { FootballTutorialModal } from './components/FootballTutorialModal';
import { WorldGlobe3D } from './components/WorldGlobe3D';
import { SettingsHub } from './components/SettingsHub';
import { audioSynth } from './engine/audioSynth';
import { DEFAULT_CONTROL_BINDINGS } from './engine/FootballEngine3D';
import {
  CONSOLE_PRODUCTS_BY_ID,
  DEFAULT_CONSOLE_BUTTON_SCHEME,
} from './data/consoleStoreUtils';
import {
  TutorialActionType,
  loadCompletedTutorialActions,
  markTutorialSeen,
  saveCompletedTutorialActions,
} from './data/tutorialCurriculum';

type AppScreen = 'cover' | MainHubDestination | 'match';

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [showIntro, setShowIntro] = useState<boolean>(true);
  const [screen, setScreen] = useState<AppScreen>('cover');
  const [previousScreen, setPreviousScreen] = useState<Exclude<AppScreen, 'match'>>('cover');
  const [transitionPhase, setTransitionPhase] = useState<'idle' | 'fading-out'>('idle');
  const transitionTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
    };
  }, []);

  const navigateWithFade = (commitFn: () => void) => {
    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = null;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      commitFn();
      window.scrollTo({ top: 0, behavior: 'auto' });
      setTransitionPhase('idle');
      return;
    }

    setTransitionPhase('fading-out');
    transitionTimerRef.current = window.setTimeout(() => {
      transitionTimerRef.current = null;
      commitFn();
      window.scrollTo({ top: 0, behavior: 'auto' });
      setTransitionPhase('idle');
    }, 165);
  };
  const [deviceProfile, setDeviceProfile] = useState<ControlDeviceProfile>(() => {
    try {
      const saved = localStorage.getItem('fsm_br_device_profile_v1');
      if (saved === 'desktop' || saved === 'console' || saved === 'mobile' || saved === 'tablet') {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'desktop';
  });
  const [utState, setUtState] = useState<UtState>(() =>
    loadJson<UtState>(UT_STORAGE_KEY, createInitialUtState())
  );
  const [consoleStore, setConsoleStore] = useState<ConsoleStoreState>(() =>
    loadJson<ConsoleStoreState>(CONSOLE_STORE_STORAGE_KEY, createInitialConsoleStoreState())
  );
  const [bootingConsoleId, setBootingConsoleId] = useState<ConsoleModelId | null>(null);

  const [customPlayer, setCustomPlayer] = useState<CustomPlayerProfile | null>(() =>
    loadJson<CustomPlayerProfile | null>('fsm_br_custom_player', null)
  );
  const [coachProfile, setCoachProfile] = useState<CustomCoachProfile | null>(() =>
    loadJson<CustomCoachProfile | null>(COACH_STORAGE_KEY, DEFAULT_COACH_PROFILE)
  );
  const [squadOverrides, setSquadOverrides] = useState<Record<string, SquadPlayerOverride>>(() =>
    loadJson<Record<string, SquadPlayerOverride>>(SQUAD_OVERRIDES_STORAGE_KEY, {})
  );
  const [customStadiums, setCustomStadiums] = useState<CustomStadiumConfig[]>(() =>
    loadJson<CustomStadiumConfig[]>('fsm_br_custom_stadiums', [])
  );
  const [selectedStadiumId, setSelectedStadiumId] = useState<string | null>(() =>
    localStorage.getItem('fsm_br_selected_stadium_id')
  );
  const [activeCareerSlot, setActiveCareerSlot] = useState<1 | 2 | 3>(() => {
    const raw = Number(localStorage.getItem('fsm_br_active_slot'));
    return raw === 2 || raw === 3 ? raw : 1;
  });
  const [career, setCareer] = useState<CareerState | null>(() => {
    const rawSlot = Number(localStorage.getItem('fsm_br_active_slot'));
    const slot = rawSlot === 2 || rawSlot === 3 ? rawSlot : 1;
    const saved =
      loadJson<CareerState | null>(`fsm_br_career_slot_${slot}`, null) ??
      (slot === 1 ? loadJson<CareerState | null>('fsm_br_career_state', null) : null);
    if (!saved) return null;
    if (saved.customClub) {
      registerCustomClub(saved.customClub, false);
    }
    const clubObj = CLUBS_BY_ID[saved.clubId];
    return clubObj ? reconcileSavedCareerDivision(saved, clubObj) : saved;
  });
  const [playerCareer, setPlayerCareer] = useState<PlayerCareerState | null>(() =>
    loadJson<PlayerCareerState | null>('fsm_br_player_career_v1', null)
  );
  const [presidentCareer, setPresidentCareer] = useState<PresidentCareerState | null>(() =>
    loadJson<PresidentCareerState | null>('fsm_br_president_career_v1', null)
  );
  const [seasonStates, setSeasonStates] = useState<Record<string, CompetitionSeasonState>>(() => {
    const saved = loadJson<Record<string, CompetitionSeasonState>>('fsm_br_seasons', {});
    const synced: Record<string, CompetitionSeasonState> = {};
    for (const [compId, st] of Object.entries(saved)) {
      const comp = COMPETITIONS_BY_ID[compId];
      if (!comp) continue;
      const isBrasileirao = compId.startsWith('brasileirao_');
      const savedSet = new Set(st.standings.map((r) => r.clubId));
      const sameRoster =
        savedSet.size === comp.clubIds.length && comp.clubIds.every((id) => savedSet.has(id));
      if (isBrasileirao && !sameRoster) {
        continue;
      }
      synced[compId] = st;
    }
    return synced;
  });
  const [championshipWinners, setChampionshipWinners] = useState<ChampionshipWinnerRecord[]>(() =>
    loadJson<ChampionshipWinnerRecord[]>('fsm_br_comp_champions', [])
  );

  const [activeMatch, setActiveMatch] = useState<MatchConfig | null>(null);
  const [pendingTravelMatch, setPendingTravelMatch] = useState<{
    config: MatchConfig;
    mode: 'airplane' | 'bus';
    club: Club;
    opponentClub: Club;
    stadiumName: string;
    playerName: string;
    playerNumber: number;
    playerSkinTone?: string;
    passportNumber?: string;
    birthCountryName?: string;
    sportsNationalityName?: string;
    ticketCode: string;
    originLabel: string;
    destinationLabel: string;
    returnScreen: Exclude<AppScreen, 'match'>;
  } | null>(null);
  const [pendingPostMatchInterview, setPendingPostMatchInterview] = useState<{
    sourceMode: 'career' | 'player_career';
    club: Club;
    opponentClub: Club;
    payload: PressBoardSessionPayload;
    returnScreen: Exclude<AppScreen, 'match'>;
  } | null>(null);
  const [anthemsOpen, setAnthemsOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [completedTutorialActions, setCompletedTutorialActions] = useState<TutorialActionType[]>(
    loadCompletedTutorialActions
  );
  const [museumClubId, setMuseumClubId] = useState<string | null>(null);

  useEffect(() => {
    localStorage.setItem('fsm_br_custom_player', JSON.stringify(customPlayer));
  }, [customPlayer]);

  useEffect(() => {
    localStorage.setItem(COACH_STORAGE_KEY, JSON.stringify(coachProfile));
  }, [coachProfile]);

  useEffect(() => {
    localStorage.setItem(SQUAD_OVERRIDES_STORAGE_KEY, JSON.stringify(squadOverrides));
  }, [squadOverrides]);

  useEffect(() => {
    localStorage.setItem('fsm_br_custom_stadiums', JSON.stringify(customStadiums));
  }, [customStadiums]);

  useEffect(() => {
    if (selectedStadiumId) {
      localStorage.setItem('fsm_br_selected_stadium_id', selectedStadiumId);
    } else {
      localStorage.removeItem('fsm_br_selected_stadium_id');
    }
  }, [selectedStadiumId]);

  useEffect(() => {
    const serialized = JSON.stringify(career);
    localStorage.setItem('fsm_br_career_state', serialized);
    localStorage.setItem(`fsm_br_career_slot_${activeCareerSlot}`, serialized);
    localStorage.setItem('fsm_br_active_slot', String(activeCareerSlot));
  }, [career, activeCareerSlot]);

  const handleSwitchCareerSlot = (nextSlot: 1 | 2 | 3) => {
    localStorage.setItem(`fsm_br_career_slot_${activeCareerSlot}`, JSON.stringify(career));
    localStorage.setItem('fsm_br_active_slot', String(nextSlot));
    setActiveCareerSlot(nextSlot);
    const loaded = loadJson<CareerState | null>(`fsm_br_career_slot_${nextSlot}`, null);
    if (loaded?.customClub) {
      registerCustomClub(loaded.customClub, false);
    }
    const clubObj = loaded ? CLUBS_BY_ID[loaded.clubId] : null;
    setCareer(loaded && clubObj ? reconcileSavedCareerDivision(loaded, clubObj) : loaded);
  };

  useEffect(() => {
    localStorage.setItem('fsm_br_player_career_v1', JSON.stringify(playerCareer));
  }, [playerCareer]);

  useEffect(() => {
    localStorage.setItem('fsm_br_president_career_v1', JSON.stringify(presidentCareer));
  }, [presidentCareer]);

  useEffect(() => {
    localStorage.setItem('fsm_br_seasons', JSON.stringify(seasonStates));
  }, [seasonStates]);

  useEffect(() => {
    localStorage.setItem('fsm_br_comp_champions', JSON.stringify(championshipWinners));
  }, [championshipWinners]);

  useEffect(() => {
    try {
      localStorage.setItem('fsm_br_device_profile_v1', deviceProfile);
    } catch {
      // ignore
    }
  }, [deviceProfile]);

  useEffect(() => {
    try {
      localStorage.setItem(UT_STORAGE_KEY, JSON.stringify(utState));
    } catch {
      // ignore
    }
  }, [utState]);

  useEffect(() => {
    try {
      localStorage.setItem(CONSOLE_STORE_STORAGE_KEY, JSON.stringify(consoleStore));
    } catch {
      // ignore
    }
  }, [consoleStore]);

  const recordChampionshipWinner = (
    compId: string,
    prevSeason: CompetitionSeasonState | undefined,
    nextSeason: CompetitionSeasonState,
    performances?: MatchPlayerPerformance[],
    decisiveOverride?: { homeId: string; awayId: string; homeGoals: number; awayGoals: number }
  ) => {
    if (!nextSeason.championId) return;
    // Record only when transitioning to a crowned champion (prevents duplicate inserts on same finished state)
    if (prevSeason?.championId === nextSeason.championId) return;
    const comp = COMPETITIONS_BY_ID[compId];
    const winner = CLUBS_BY_ID[nextSeason.championId];
    if (!comp || !winner) return;

    setChampionshipWinners((prev) => {
      const priorEditions = prev.filter((r) => r.competitionId === compId);
      const editionYear = 2026 + priorEditions.length;
      const tier: TrophyTier =
        comp.category === 'internacional'
          ? comp.id.includes('world') || comp.id.includes('intercontinental') || comp.id.includes('copa_do_mundo')
            ? 'mundial'
            : 'continental'
          : comp.category === 'estadual'
          ? 'estadual'
          : 'nacional';

      const winnerRow = nextSeason.standings.find((r) => r.clubId === winner.id);
      const runnerUpRow = nextSeason.standings.find((r) => r.clubId !== winner.id);

      let runnerUpClubId = runnerUpRow?.clubId ?? null;
      let decisiveScore = winnerRow
        ? `${winnerRow.points} pontos · ${winnerRow.won} vitórias`
        : `Campeão ${editionYear}`;

      if (decisiveOverride && (decisiveOverride.homeId === winner.id || decisiveOverride.awayId === winner.id)) {
        const hClub = CLUBS_BY_ID[decisiveOverride.homeId];
        const aClub = CLUBS_BY_ID[decisiveOverride.awayId];
        if (hClub && aClub) {
          runnerUpClubId = decisiveOverride.homeId === winner.id ? aClub.id : hClub.id;
          if (comp.format === 'knockout') {
            decisiveScore = `${hClub.shortName} ${decisiveOverride.homeGoals} x ${decisiveOverride.awayGoals} ${aClub.shortName}`;
          }
        }
      } else if (comp.format === 'knockout') {
        const finalFix = [...nextSeason.fixtures]
          .filter((f) => f.played && (f.homeId === winner.id || f.awayId === winner.id))
          .sort((a, b) => b.round - a.round)[0];
        if (finalFix && finalFix.homeGoals !== null && finalFix.awayGoals !== null) {
          const hc = CLUBS_BY_ID[finalFix.homeId];
          const ac = CLUBS_BY_ID[finalFix.awayId];
          if (hc && ac) {
            runnerUpClubId = finalFix.homeId === winner.id ? ac.id : hc.id;
            decisiveScore = `${hc.shortName} ${finalFix.homeGoals} x ${finalFix.awayGoals} ${ac.shortName}`;
          }
        }
      }

      const campaignRecord = winnerRow
        ? `${winnerRow.won}V · ${winnerRow.drawn}E · ${winnerRow.lost}D · ${winnerRow.gf} GP · ${winnerRow.ga} GC`
        : `Campeão Oficial ${editionYear}`;

      // Merge live performance data if available for winner's squad
      const baseSquad =
        customPlayer && customPlayer.assignedClubId === winner.id
          ? mergeCustomPlayerIntoSquad(winner.squad, customPlayer)
          : winner.squad;
      const winSide =
        decisiveOverride?.homeId === winner.id
          ? 'home'
          : decisiveOverride?.awayId === winner.id
          ? 'away'
          : null;
      const perfMap = new Map(
        (performances ?? [])
          .filter((pf) => !winSide || pf.team === winSide)
          .map((pf) => [`${pf.number}:${pf.name.toLowerCase()}`, pf])
      );
      const snapshot = buildChampionSquadSnapshot(
        baseSquad.map((p) => {
          const pf = perfMap.get(`${p.number}:${p.name.toLowerCase()}`);
          if (!pf) return p;
          return {
            ...p,
            seasonStats: {
              matches: Math.max(1, (p.seasonStats?.matches ?? 0) + 1),
              goals: (p.seasonStats?.goals ?? 0) + pf.goals,
              assists: (p.seasonStats?.assists ?? 0) + pf.assists,
              saves: (p.seasonStats?.saves ?? 0) + pf.saves,
              tackles: (p.seasonStats?.tackles ?? 0) + pf.tackles,
              passesCompleted: (p.seasonStats?.passesCompleted ?? 0) + pf.passesCompleted,
              passesAttempted: (p.seasonStats?.passesAttempted ?? 0) + pf.passesAttempted,
              shots: (p.seasonStats?.shots ?? 0) + pf.shots,
              yellowCards: (p.seasonStats?.yellowCards ?? 0) + pf.yellowCards,
              redCards: (p.seasonStats?.redCards ?? 0) + pf.redCards,
              avgRating: pf.rating,
            },
          };
        })
      );

      const newRecord: ChampionshipWinnerRecord = {
        id: `${compId}-${winner.id}-${editionYear}-${Date.now()}`,
        competitionId: compId,
        competitionName: comp.name,
        shortName: comp.shortName,
        tier,
        editionYear,
        winnerClubId: winner.id,
        runnerUpClubId,
        userClubId: nextSeason.userClubId,
        decisiveScore,
        campaignRecord,
        coachName: `Comissão Técnica ${winner.shortName}`,
        formation: '4-3-3',
        squadSnapshot: snapshot,
        recordedAt: new Date().toISOString(),
      };
      return [newRecord, ...prev];
    });
  };

  const handleUpdateSeasonState = (compId: string, nextSeason: CompetitionSeasonState) => {
    const prevSeason = seasonStates[compId];
    setSeasonStates((prev) => ({ ...prev, [compId]: nextSeason }));
    if (nextSeason.championId) {
      recordChampionshipWinner(compId, prevSeason, nextSeason);
    }
  };

  const activeCustomStadium = useMemo(
    () => customStadiums.find((s) => s.id === selectedStadiumId) ?? null,
    [customStadiums, selectedStadiumId]
  );

  const activeBindings = useMemo(
    () => loadJson('fsm_br_controls_v1', DEFAULT_CONTROL_BINDINGS),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tutorialOpen, screen]
  );

  const activeConsoleScheme = consoleStore.equippedConsole
    ? CONSOLE_PRODUCTS_BY_ID[consoleStore.equippedConsole].buttonScheme
    : DEFAULT_CONSOLE_BUTTON_SCHEME;

  const handleQuickPlay = () => {
    navigateWithFade(() => {
      setPreviousScreen('cover');
      setScreen('quick_match');
    });
  };

  const handleStartTutorialMatch = () => {
    const homeClub = CLUBS[0];
    const awayClub = CLUBS[1] ?? CLUBS[0];
    const comp =
      COMPETITIONS_BY_ID['brasileirao_a'] ?? Object.values(COMPETITIONS_BY_ID)[0];
    setTutorialOpen(false);
    launchMatch(
      {
        homeClub,
        awayClub,
        competition: comp,
        lighting: 'night',
        halfDurationSeconds: 90,
        homeTactics: DEFAULT_TACTICS,
        homeKit: 'home',
        awayKit: 'away',
        broadcastStyle: 'premiere',
        enableCeremony: false,
        skipTravelTransition: true,
        isTutorialMatch: true,
        customStadium: activeCustomStadium,
        sourceMode: 'quick',
      },
      'cover'
    );
  };

  const enrichMatchConfig = (config: MatchConfig): MatchConfig => {
    const baseHome = config.customHomeSquad ?? config.homeClub.squad;
    const baseAway = config.customAwaySquad ?? config.awayClub.squad;
    const nextHome = applySquadOverrides(config.homeClub.id, baseHome, squadOverrides);
    const nextAway = applySquadOverrides(config.awayClub.id, baseAway, squadOverrides);
    return {
      ...config,
      customHomeSquad: nextHome,
      customAwaySquad: nextAway,
      coachProfile: config.coachProfile ?? coachProfile,
    };
  };

  const handlePlayAtClubStadium = (club: Club) => {
    const rival =
      (club.isWorldClub
        ? CLUBS.find((c) => c.id !== club.id && c.leagueId === club.leagueId) ||
          CLUBS.find((c) => c.id !== club.id && c.continent === club.continent)
        : CLUBS.find((c) => c.id !== club.id && !c.isWorldClub && c.state === club.state)) ||
      CLUBS.find((c) => c.id !== club.id) ||
      CLUBS[1];
    const overriddenHome = applySquadOverrides(club.id, club.squad, squadOverrides);
    const customSquad =
      customPlayer && customPlayer.assignedClubId === club.id
        ? mergeCustomPlayerIntoSquad(overriddenHome, customPlayer)
        : overriddenHome;
    const comp =
      COMPETITIONS_BY_ID[club.leagueId ?? ''] ??
      (club.isWorldClub
        ? COMPETITIONS_BY_ID['world_club_world_cup']
        : COMPETITIONS_BY_ID['brasileirao_a']);

    const returnTarget: Exclude<AppScreen, 'match'> =
      screen === 'world_map' ? 'world_map' : 'stadium_map';
    launchMatch(
      {
        homeClub: club,
        awayClub: rival,
        competition: comp,
        lighting: 'night',
        halfDurationSeconds: 75,
        homeTactics: DEFAULT_TACTICS,
        homeKit: 'home',
        awayKit: 'away',
        broadcastStyle: 'premiere',
        enableCeremony: true,
        customHomeSquad: customSquad,
        customStadium: null,
        sourceMode: 'quick',
      },
      returnTarget
    );
  };

  const resolvePendingTravelMatch = (
    config: MatchConfig,
    returnScreen: Exclude<AppScreen, 'match'>
  ) => {
    if (config.skipTravelTransition) return null;

    const userClub = config.userSide === 'away' ? config.awayClub : config.homeClub;
    const opponentClub =
      userClub.id === config.homeClub.id ? config.awayClub : config.homeClub;

    const hostCountry = resolveClubCountryInfo(config.homeClub).code;
    const awayCountry = resolveClubCountryInfo(config.awayClub).code;
    const userCountry = resolveClubCountryInfo(userClub).code;

    const compId = config.competition.id.toLowerCase();
    const isWorldOrIntl =
      config.competition.category === 'internacional' ||
      compId.includes('mundial') ||
      compId.includes('copa_do_mundo') ||
      compId.includes('world') ||
      Boolean(config.homeClub.isNationalTeam) ||
      Boolean(config.awayClub.isNationalTeam) ||
      hostCountry !== awayCountry ||
      userCountry !== hostCountry;

    const isEstadual = config.competition.category === 'estadual';
    const isAwayOrInterstate =
      userClub.id !== config.homeClub.id ||
      (userClub.state && config.homeClub.state && userClub.state !== config.homeClub.state);

    if (!isWorldOrIntl && !isEstadual && !isAwayOrInterstate) {
      return null;
    }

    const mode: 'airplane' | 'bus' = isWorldOrIntl ? 'airplane' : 'bus';

    const pcActive = config.sourceMode === 'player_career' ? playerCareer : null;
    const matchedCustom =
      customPlayer && customPlayer.assignedClubId === userClub.id ? customPlayer : null;
    const fallbackStarter = userClub.squad[0];

    const playerName =
      pcActive?.player.name ?? matchedCustom?.name ?? fallbackStarter?.name ?? 'Atleta';
    const playerNumber =
      pcActive?.player.number ?? matchedCustom?.number ?? fallbackStarter?.number ?? 10;
    const playerSkinTone =
      pcActive?.player.skinTone ?? matchedCustom?.skinTone ?? fallbackStarter?.skinTone;

    const latestTicket = pcActive?.passport?.tickets[0];
    const ticketCode =
      latestTicket?.code ??
      `${mode === 'airplane' ? 'FLT' : 'BUS'}-${userCountry}-${userClub.shortName
        .slice(0, 3)
        .toUpperCase()}`;

    const originLabel = userClub.city;
    const destinationLabel = config.customStadium?.city ?? config.homeClub.city;
    const stadiumName = config.customStadium?.name ?? config.homeClub.stadium;

    return {
      config,
      mode,
      club: userClub,
      opponentClub,
      stadiumName,
      playerName,
      playerNumber,
      playerSkinTone,
      passportNumber: pcActive?.passport?.passportNumber,
      birthCountryName: pcActive?.birthCountryName ?? matchedCustom?.birthCountryName,
      sportsNationalityName: pcActive?.sportsNationalityName,
      ticketCode,
      originLabel,
      destinationLabel,
      returnScreen,
    };
  };

  const launchMatch = (
    config: MatchConfig,
    returnScreen?: Exclude<AppScreen, 'match'>
  ) => {
    const resolvedReturn: Exclude<AppScreen, 'match'> =
      returnScreen ?? (screen !== 'match' ? screen : previousScreen);

    const travel = resolvePendingTravelMatch(config, resolvedReturn);
    navigateWithFade(() => {
      setPreviousScreen(resolvedReturn);
      if (travel) {
        setPendingTravelMatch(travel);
        return;
      }
      setActiveMatch(enrichMatchConfig(config));
      setScreen('match');
    });
  };

  const handleStartMatch = (config: MatchConfig) => {
    launchMatch(config);
  };

  const handleExitMatch = (result?: {
    homeGoals: number;
    awayGoals: number;
    stats: MatchStats;
    playerPerformances?: MatchPlayerPerformance[];
  }) => {
    const shootoutWinnerId =
      result?.stats.penaltyShootout?.winner === 'home'
        ? activeMatch?.homeClub.id
        : result?.stats.penaltyShootout?.winner === 'away'
        ? activeMatch?.awayClub.id
        : undefined;

    if (result && activeMatch?.sourceMode === 'ultimate_team') {
      const userGoals =
        activeMatch.userSide === 'away' ? result.awayGoals : result.homeGoals;
      const oppGoals =
        activeMatch.userSide === 'away' ? result.homeGoals : result.awayGoals;
      const won =
        shootoutWinnerId !== undefined
          ? shootoutWinnerId === activeMatch.homeClub.id
          : userGoals > oppGoals;
      const draw = userGoals === oppGoals && !shootoutWinnerId;
      const coinReward = (won ? 1400 : draw ? 750 : 450) + userGoals * 180;
      setUtState((prev) => ({
        ...prev,
        coins: prev.coins + coinReward,
        matchesPlayed: prev.matchesPlayed + 1,
        wins: prev.wins + (won ? 1 : 0),
        goalsScored: prev.goalsScored + userGoals,
      }));
    }

    if (result && activeMatch?.fixtureId) {
      if (activeMatch.sourceMode === 'career' && career) {
        const clubObj = CLUBS_BY_ID[career.clubId] ?? CLUBS[0];
        const comp = resolveActiveCareerCompetition(career, clubObj);
        if (comp) {
          const nextSeason = mergeMatchPerformancesIntoSeason(
            applyMatchResultToSeason(
              career.seasonState,
              comp,
              activeMatch.fixtureId,
              result.homeGoals,
              result.awayGoals,
              shootoutWinnerId
            ),
            activeMatch.homeClub,
            activeMatch.awayClub,
            result.playerPerformances
          );
          const posIdx = nextSeason.standings.findIndex((s) => s.clubId === career.clubId);
          const pos = posIdx >= 0 ? posIdx + 1 : nextSeason.standings.length;
          const goalsFor = nextSeason.standings[posIdx]?.gf ?? 0;

          const objectives = career.objectives.map((obj) => {
            if (obj.targetType === 'position') {
              const done = nextSeason.championId !== null && pos <= obj.targetValue;
              return { ...obj, currentValue: pos, completed: done || pos <= obj.targetValue };
            }
            if (obj.targetType === 'goals') {
              return { ...obj, currentValue: goalsFor, completed: goalsFor >= obj.targetValue };
            }
            return obj;
          });

          const trophies = [...career.trophies];
          let prize = 0;
          const wonTitle = nextSeason.championId === career.clubId;
          if (wonTitle) {
            prize = career.phase === 'estadual' ? 12 : 28;
          } else if (nextSeason.championId) {
            recordChampionshipWinner(comp.id, career.seasonState, nextSeason);
          }

          // Merge live player performances into career squad seasonStats & careerStats
          const userTeamSide: 'home' | 'away' =
            activeMatch.homeClub.id === career.clubId ? 'home' : 'away';
          const perfs = (result.playerPerformances ?? []).filter((p) => p.team === userTeamSide);

          const updatedSquad = career.squad.map((p, idx) => {
            const matched = perfs.find(
              (pf) =>
                pf.playerId === p.id ||
                (pf.number === p.number && pf.name.toLowerCase() === p.name.toLowerCase())
            );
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
              avgRating: 6.5,
            };
            const prevC = p.careerStats ?? {
              matches: 0,
              goals: 0,
              assists: 0,
              saves: 0,
              tackles: 0,
              titles: 0,
            };

            const nextInjured = p.injuredMatches && p.injuredMatches > 0 ? p.injuredMatches - 1 : 0;

            if (!matched && idx >= 11) {
              return {
                ...p,
                injuredMatches: nextInjured,
                careerStats: wonTitle ? { ...prevC, titles: prevC.titles + 1 } : prevC,
              };
            }

            const mCount = prevS.matches + 1;
            const matchRating = matched?.rating ?? 6.6;
            const avgRating =
              Math.round(((prevS.avgRating * prevS.matches + matchRating) / mCount) * 10) / 10;

            return {
              ...p,
              injuredMatches: nextInjured,
              seasonStats: {
                matches: mCount,
                goals: prevS.goals + (matched?.goals ?? 0),
                assists: prevS.assists + (matched?.assists ?? 0),
                saves: prevS.saves + (matched?.saves ?? 0),
                tackles: prevS.tackles + (matched?.tackles ?? 0),
                passesCompleted: prevS.passesCompleted + (matched?.passesCompleted ?? 0),
                passesAttempted: prevS.passesAttempted + (matched?.passesAttempted ?? 0),
                shots: prevS.shots + (matched?.shots ?? 0),
                yellowCards: prevS.yellowCards + (matched?.yellowCards ?? 0),
                redCards: prevS.redCards + (matched?.redCards ?? 0),
                avgRating,
              },
              careerStats: {
                matches: prevC.matches + 1,
                goals: prevC.goals + (matched?.goals ?? 0),
                assists: prevC.assists + (matched?.assists ?? 0),
                saves: prevC.saves + (matched?.saves ?? 0),
                tackles: prevC.tackles + (matched?.tackles ?? 0),
                titles: prevC.titles + (wonTitle ? 1 : 0),
              },
            };
          });

          // Dynamic career news item for the match result
          const starScorer = perfs.slice().sort((a, b) => b.goals - a.goals || b.rating - a.rating)[0];
          const matchHeadline: CareerNewsItem = {
            id: `news-res-${Date.now()}`,
            category: 'resultado',
            source: 'ge',
            headline: `${activeMatch.homeClub.shortName} ${result.homeGoals} x ${result.awayGoals} ${activeMatch.awayClub.shortName} pelo ${comp.shortName}`,
            summary: starScorer
              ? `Destaque da partida: ${starScorer.name} (nota ${starScorer.rating.toFixed(1)}, ${starScorer.goals} gol(s), ${starScorer.passesCompleted} passes certos).`
              : `Posse de bola ${result.stats.homePossession}% x ${result.stats.awayPossession}% em duelo movimentado.`,
            clubId: career.clubId,
            timestamp: 'Agora',
          };

          const existingNews = career.careerNews ?? [];
          const refreshedOffers =
            nextSeason.currentRound % 3 === 1
              ? generateIncomingOffers(career.clubId, updatedSquad)
              : career.incomingOffers ?? [];

          const clubObj = CLUBS_BY_ID[career.clubId] ?? CLUBS[0];
          if (wonTitle) {
            const standingRow = nextSeason.standings.find((s) => s.clubId === career.clubId);
            trophies.push({
              seasonYear: career.seasonYear,
              competitionName: comp.name,
              clubName: clubObj.name,
              clubId: career.clubId,
              coachName: career.managerName,
              formation: career.tactics.formation,
              campaignRecord: standingRow
                ? `${standingRow.won}V · ${standingRow.drawn}E · ${standingRow.lost}D · ${standingRow.gf} GP · ${standingRow.ga} GC`
                : undefined,
              decisiveScore: `${activeMatch.homeClub.shortName} ${result.homeGoals} x ${result.awayGoals} ${activeMatch.awayClub.shortName}`,
              squadSnapshot: buildChampionSquadSnapshot(updatedSquad),
            });
          }
          const youthPatch = advanceYouthAcademyOnRound(
            { ...career, careerNews: [matchHeadline, ...existingNews].slice(0, 14) },
            clubObj
          );

          const isUserHome = activeMatch.homeClub.id === career.clubId;
          const matchGoalsFor = isUserHome ? result.homeGoals : result.awayGoals;
          const matchGoalsAgainst = isUserHome ? result.awayGoals : result.homeGoals;
          const opponentClubId = isUserHome ? activeMatch.awayClub.id : activeMatch.homeClub.id;
          const matchAvgRating = computeClubMatchRating({
            performances: perfs,
            goalsFor: matchGoalsFor,
            goalsAgainst: matchGoalsAgainst,
            squad: updatedSquad,
          });
          const trendPoint = createCareerMatchTrendPoint({
            career,
            comp,
            fixtureId: activeMatch.fixtureId,
            round: career.seasonState.currentRound,
            homeClubId: activeMatch.homeClub.id,
            awayClubId: activeMatch.awayClub.id,
            homeGoals: result.homeGoals,
            awayGoals: result.awayGoals,
            avgRating: matchAvgRating,
            possession: isUserHome ? result.stats.homePossession : result.stats.awayPossession,
            shotsOnTarget: isUserHome
              ? result.stats.homeShotsOnTarget
              : result.stats.awayShotsOnTarget,
          });
          const prevHistory = career.matchHistory ?? [];
          const nextHistory = prevHistory.some((h) => h.id === trendPoint.id)
            ? prevHistory
            : [...prevHistory, trendPoint];

          const realismPatch = applyCareerMatchRealismPatch({
            career: {
              ...career,
              ...youthPatch,
            },
            updatedSquad,
            opponentClubId,
            goalsFor: matchGoalsFor,
            goalsAgainst: matchGoalsAgainst,
            isHome: isUserHome,
            performances: perfs,
            matchStats: result.stats,
            userSide: userTeamSide,
          });
          const titleSponsorBonus = wonTitle ? career.sponsor?.titleBonus ?? 0 : 0;

          const nextCareerState: CareerState = {
            ...career,
            ...youthPatch,
            ...realismPatch,
            currentNationalDivision:
              clubObj.isWorldClub || clubObj.isNationalTeam
                ? undefined
                : career.currentNationalDivision ?? clubObj.nationalDivision ?? 'A',
            seasonState: nextSeason,
            objectives,
            trophies,
            incomingOffers: refreshedOffers,
            matchHistory: nextHistory,
            budgetMillions:
              Math.round(((realismPatch.budgetMillions ?? career.budgetMillions) + prize + titleSponsorBonus) * 10) / 10,
            trainingPoints: Math.min(12, career.trainingPoints + 1),
            scoutingPoints: Math.min(8, (career.scoutingPoints ?? 4) + 2),
          };
          setCareer(nextCareerState);

          const oppObj = CLUBS_BY_ID[opponentClubId] ?? activeMatch.awayClub;
          const decisiveEval = evaluateDecisiveMatchContext({
            clubId: career.clubId,
            opponentId: opponentClubId,
            competition: comp,
            seasonState: career.seasonState,
          });
          if (decisiveEval.isDecisive || wonTitle) {
            const payload = buildPressBoardSessionPayload({
              timing: 'post_match',
              club: clubObj,
              opponentClub: oppObj,
              competition: comp,
              seasonState: nextSeason,
              isUserHome,
              speakerTitle: career.managerName,
              boardConfidence: nextCareerState.boardConfidence,
              teamMorale: nextCareerState.teamMorale ?? 78,
              budgetMillions: nextCareerState.budgetMillions,
              homeGoals: result.homeGoals,
              awayGoals: result.awayGoals,
              matchStats: result.stats,
              tactics: nextCareerState.tactics,
              performances: perfs,
            });
            setPendingPostMatchInterview({
              sourceMode: 'career',
              club: clubObj,
              opponentClub: oppObj,
              payload,
              returnScreen: previousScreen,
            });
          }
        }
      } else if (activeMatch.sourceMode === 'player_career' && playerCareer) {
        const clubObj = CLUBS_BY_ID[playerCareer.clubId] ?? CLUBS[0];
        const comp = resolvePlayerCareerCompetition(playerCareer, clubObj);
        const fixture = playerCareer.seasonState.fixtures.find((f) => f.id === activeMatch.fixtureId);
        if (comp && fixture) {
          const nextPlayerCareer = applyMatchOutcomeToPlayerCareer({
            state: playerCareer,
            comp,
            fixture,
            homeGoals: result.homeGoals,
            awayGoals: result.awayGoals,
            performances: result.playerPerformances,
          });
          setPlayerCareer(nextPlayerCareer);

          const isUserHomePc = fixture.homeId === playerCareer.clubId;
          const oppIdPc = isUserHomePc ? fixture.awayId : fixture.homeId;
          const oppObjPc = CLUBS_BY_ID[oppIdPc] ?? activeMatch.awayClub;
          const decisiveEvalPc = evaluateDecisiveMatchContext({
            clubId: playerCareer.clubId,
            opponentId: oppIdPc,
            competition: comp,
            seasonState: playerCareer.seasonState,
            round: fixture.round,
          });
          if (decisiveEvalPc.isDecisive || nextPlayerCareer.seasonState.championId === playerCareer.clubId) {
            const payload = buildPressBoardSessionPayload({
              timing: 'post_match',
              club: clubObj,
              opponentClub: oppObjPc,
              competition: comp,
              seasonState: nextPlayerCareer.seasonState,
              isUserHome: isUserHomePc,
              speakerTitle: playerCareer.player.name,
              boardConfidence: nextPlayerCareer.coachTrust,
              teamMorale: nextPlayerCareer.fanPopularity,
              homeGoals: result.homeGoals,
              awayGoals: result.awayGoals,
              isPlayerCareer: true,
              matchStats: result.stats,
              performances: result.playerPerformances,
            });
            setPendingPostMatchInterview({
              sourceMode: 'player_career',
              club: clubObj,
              opponentClub: oppObjPc,
              payload,
              returnScreen: previousScreen,
            });
          }
        }
      } else if (activeMatch.sourceMode === 'competition') {
        const comp = activeMatch.competition;
        const userClubId =
          activeMatch.userSide === 'away' ? activeMatch.awayClub.id : activeMatch.homeClub.id;
        const currentSeason = seasonStates[comp.id] ?? createSeasonState(comp, userClubId);
        const nextSeason = mergeMatchPerformancesIntoSeason(
          applyMatchResultToSeason(
            currentSeason,
            comp,
            activeMatch.fixtureId,
            result.homeGoals,
            result.awayGoals,
            shootoutWinnerId
          ),
          activeMatch.homeClub,
          activeMatch.awayClub,
          result.playerPerformances
        );
        setSeasonStates((prev) => ({ ...prev, [comp.id]: nextSeason }));
        if (nextSeason.championId) {
          recordChampionshipWinner(
            comp.id,
            currentSeason,
            nextSeason,
            result.playerPerformances,
            {
              homeId: activeMatch.homeClub.id,
              awayId: activeMatch.awayClub.id,
              homeGoals: result.homeGoals,
              awayGoals: result.awayGoals,
            }
          );
        }
      }
    }

    navigateWithFade(() => {
      setActiveMatch(null);
      setScreen(previousScreen);
    });
  };

  const currentViewKey = showIntro
    ? 'intro'
    : bootingConsoleId
    ? `boot-${bootingConsoleId}`
    : pendingTravelMatch
    ? 'travel'
    : pendingPostMatchInterview
    ? 'press'
    : screen === 'match' && activeMatch
    ? 'match'
    : `screen-${screen}`;

  const renderCurrentView = () => {
    if (showIntro) {
      return (
        <IntroSplashScreen
          deviceProfile={deviceProfile}
          onChangeDeviceProfile={setDeviceProfile}
          onEnterGame={() => navigateWithFade(() => setShowIntro(false))}
        />
      );
    }

    if (bootingConsoleId) {
      return (
        <ConsoleBootOverlay
          consoleId={bootingConsoleId}
          onFinish={() => {
            navigateWithFade(() => {
              setBootingConsoleId(null);
              setScreen('ultimate_team');
            });
          }}
        />
      );
    }

    if (pendingTravelMatch) {
      return (
        <FirstPersonTravelTransition
          mode={pendingTravelMatch.mode}
          club={pendingTravelMatch.club}
          opponentClub={pendingTravelMatch.opponentClub}
          competition={pendingTravelMatch.config.competition}
          stadiumName={pendingTravelMatch.stadiumName}
          playerName={pendingTravelMatch.playerName}
          playerNumber={pendingTravelMatch.playerNumber}
          playerSkinTone={pendingTravelMatch.playerSkinTone}
          passportNumber={pendingTravelMatch.passportNumber}
          birthCountryName={pendingTravelMatch.birthCountryName}
          sportsNationalityName={pendingTravelMatch.sportsNationalityName}
          ticketCode={pendingTravelMatch.ticketCode}
          originLabel={pendingTravelMatch.originLabel}
          destinationLabel={pendingTravelMatch.destinationLabel}
          onContinueToMatch={() => {
            const next = pendingTravelMatch;
            navigateWithFade(() => {
              setPendingTravelMatch(null);
              setPreviousScreen(next.returnScreen);
              setActiveMatch(enrichMatchConfig(next.config));
              setScreen('match');
            });
          }}
          onCancel={() => {
            const next = pendingTravelMatch;
            navigateWithFade(() => {
              setPendingTravelMatch(null);
              setScreen(next.returnScreen);
            });
          }}
        />
      );
    }

    if (pendingPostMatchInterview) {
      const isCareer = pendingPostMatchInterview.sourceMode === 'career';
      return (
        <PressAndBoardModal
          open={true}
          payload={pendingPostMatchInterview.payload}
          initialRoom="press"
          coachName={isCareer ? career?.managerName : undefined}
          playerName={!isCareer ? playerCareer?.player.name : undefined}
          currentMorale={
            isCareer
              ? career?.teamMorale ?? 78
              : playerCareer?.fanPopularity ?? 65
          }
          currentBoardConfidence={
            isCareer
              ? career?.boardConfidence ?? 75
              : playerCareer?.coachTrust ?? 65
          }
          currentChemistry={
            isCareer
              ? career?.teamChemistry ?? 76
              : Math.min(
                  100,
                  Math.round(((playerCareer?.coachTrust ?? 65) + (playerCareer?.fanPopularity ?? 65)) / 2)
                )
          }
          confirmLabel="Confirmar e Voltar ao Clube"
          skipLabel="Pular Coletiva"
          onComplete={(summary: PressBoardOutcomeSummary) => {
            if (isCareer && career) {
              setCareer(
                applyPressBoardSummaryToCareer({
                  career,
                  opponentClub: pendingPostMatchInterview.opponentClub,
                  summary,
                })
              );
            } else if (!isCareer && playerCareer) {
              setPlayerCareer(
                applyPressBoardSummaryToPlayerCareer({
                  state: playerCareer,
                  club: pendingPostMatchInterview.club,
                  summary,
                })
              );
            }
            const ret = pendingPostMatchInterview.returnScreen;
            navigateWithFade(() => {
              setPendingPostMatchInterview(null);
              setScreen(ret);
            });
          }}
          onSkip={() => {
            const ret = pendingPostMatchInterview.returnScreen;
            navigateWithFade(() => {
              setPendingPostMatchInterview(null);
              setScreen(ret);
            });
          }}
        />
      );
    }

    if (screen === 'match' && activeMatch) {
      return (
        <MatchViewport
          config={activeMatch}
          deviceProfile={deviceProfile}
          equippedConsole={consoleStore.equippedConsole}
          hapticsEnabled={consoleStore.hapticsEnabled}
          switchHandheldHud={consoleStore.switchHandheldHud}
          onOpenConsoleStore={() => {
            navigateWithFade(() => {
              setActiveMatch(null);
              setScreen('console_store');
            });
          }}
          onChangeDeviceProfile={setDeviceProfile}
          onExit={handleExitMatch}
        />
      );
    }

    if (screen === 'console_store') {
      return (
        <ConsoleStoreHub
          storeState={consoleStore}
          utCoins={utState.coins}
          onUpdateStore={setConsoleStore}
          onUpdateUtCoins={(nextCoins) => setUtState((prev) => ({ ...prev, coins: nextCoins }))}
          onSelectConsoleForPlay={(consoleId) => {
            setConsoleStore((prev) => ({ ...prev, equippedConsole: consoleId }));
            setDeviceProfile('console');
            navigateWithFade(() => setBootingConsoleId(consoleId));
          }}
          onBack={() => navigateWithFade(() => setScreen('cover'))}
        />
      );
    }

    if (screen === 'ultimate_team') {
      return (
        <UltimateTeamHub
          utState={utState}
          deviceProfile={deviceProfile}
          equippedConsole={consoleStore.equippedConsole}
          onOpenConsoleStore={() => navigateWithFade(() => setScreen('console_store'))}
          onChangeDeviceProfile={setDeviceProfile}
          onUpdateUtState={setUtState}
          onStartMatch={handleStartMatch}
          onBack={() => navigateWithFade(() => setScreen('cover'))}
        />
      );
    }

    if (screen === 'quick_match') {
      return (
        <>
          <WorldGlobe3D
            mode="quick_match"
            customPlayer={customPlayer}
            customStadium={activeCustomStadium}
            onBack={() => navigateWithFade(() => setScreen('cover'))}
            onStartQuickMatch={(config) => {
              launchMatch(config, 'quick_match');
            }}
            onOpenAnthems={() => setAnthemsOpen(true)}
          />
          <BrazilAnthemsModal
            open={anthemsOpen}
            onClose={() => {
              audioSynth.stopAnthem();
              setAnthemsOpen(false);
            }}
          />
        </>
      );
    }

    if (screen === 'world_map') {
      return (
        <>
          <WorldGlobe3D
            mode="explore"
            customPlayer={customPlayer}
            onBack={() =>
              navigateWithFade(() =>
                setScreen(previousScreen === 'player_career' ? 'player_career' : 'cover')
              )
            }
            onPlayClubStadium={handlePlayAtClubStadium}
            onOpenCampus3D={() => navigateWithFade(() => setScreen('open_world'))}
            onOpenAnthems={() => setAnthemsOpen(true)}
          />
          <BrazilAnthemsModal
            open={anthemsOpen}
            onClose={() => {
              audioSynth.stopAnthem();
              setAnthemsOpen(false);
            }}
          />
        </>
      );
    }

    if (screen === 'competitions' || screen === 'world_cup') {
      return (
        <ChampionshipsHub
          initialTab={screen === 'world_cup' ? 'copa_mundo' : 'internacionais'}
          customPlayer={customPlayer}
          customStadiums={customStadiums}
          selectedStadiumId={selectedStadiumId}
          seasonStates={seasonStates}
          championshipWinners={championshipWinners}
          career={career}
          playerCareer={playerCareer}
          onUpdateSeasonState={handleUpdateSeasonState}
          onStartMatch={handleStartMatch}
          onOpenMuseum={(clubId) => {
            navigateWithFade(() => {
              setMuseumClubId(clubId ?? null);
              setPreviousScreen('competitions');
              setScreen('trophy_museum');
            });
          }}
          onBack={() => navigateWithFade(() => setScreen('cover'))}
        />
      );
    }

    if (screen === 'career') {
      return (
        <CareerHub
          career={career}
          customPlayer={customPlayer}
          customStadium={activeCustomStadium}
          onUpdateCareer={setCareer}
          onAssignCustomPlayerClub={(clubId) =>
            setCustomPlayer((prev) => (prev ? { ...prev, assignedClubId: clubId } : prev))
          }
          onStartMatch={handleStartMatch}
          onOpenMuseum={(clubId) => {
            navigateWithFade(() => {
              setMuseumClubId(clubId);
              setPreviousScreen('career');
              setScreen('trophy_museum');
            });
          }}
          onSwitchToPlayerCareer={() => navigateWithFade(() => setScreen('player_career'))}
          onBack={() => navigateWithFade(() => setScreen('cover'))}
        />
      );
    }

    if (screen === 'player_career') {
      return (
        <PlayerCareerHub
          playerCareer={playerCareer}
          customPlayer={customPlayer}
          customStadium={activeCustomStadium}
          onUpdatePlayerCareer={setPlayerCareer}
          onStartMatch={handleStartMatch}
          onOpenPlayerCreator={() => {
            navigateWithFade(() => {
              setPreviousScreen('player_career');
              setScreen('player_creator');
            });
          }}
          onOpenMuseum={(clubId) => {
            navigateWithFade(() => {
              setMuseumClubId(clubId);
              setPreviousScreen('player_career');
              setScreen('trophy_museum');
            });
          }}
          onVisitStates={() => {
            navigateWithFade(() => {
              setPreviousScreen('player_career');
              setScreen('open_world');
            });
          }}
          onVisitCountries={() => {
            navigateWithFade(() => {
              setPreviousScreen('player_career');
              setScreen('world_map');
            });
          }}
          onSwitchToManagerCareer={() => navigateWithFade(() => setScreen('career'))}
          onBack={() => navigateWithFade(() => setScreen('cover'))}
        />
      );
    }

    if (screen === 'president_career') {
      return (
        <PresidentCareerHub
          presidentCareer={presidentCareer}
          onUpdatePresidentCareer={setPresidentCareer}
          onPlayClubMatch3D={(club, rivalClub) => {
            const rival =
              rivalClub ||
              CLUBS.find((c) => c.id !== club.id && c.state === club.state) ||
              CLUBS.find((c) => c.id !== club.id) ||
              CLUBS[1];
            const overriddenHome = applySquadOverrides(club.id, club.squad, squadOverrides);
            const customSquad =
              customPlayer && customPlayer.assignedClubId === club.id
                ? mergeCustomPlayerIntoSquad(overriddenHome, customPlayer)
                : overriddenHome;

            launchMatch(
              {
                homeClub: club,
                awayClub: rival,
                competition: COMPETITIONS_BY_ID['brasileirao_a'],
                lighting: 'night',
                halfDurationSeconds: 75,
                homeTactics: DEFAULT_TACTICS,
                homeKit: 'home',
                awayKit: 'away',
                broadcastStyle: 'premiere',
                enableCeremony: true,
                customHomeSquad: customSquad,
                customStadium: activeCustomStadium,
                sourceMode: 'quick',
              },
              'president_career'
            );
          }}
          onBack={() => navigateWithFade(() => setScreen('cover'))}
        />
      );
    }

    if (screen === 'trophy_museum') {
      return (
        <TrophyMuseumHub
          career={career}
          seasonStates={seasonStates}
          championshipWinners={championshipWinners}
          initialClubId={museumClubId}
          onBack={() => {
            navigateWithFade(() => {
              setMuseumClubId(null);
              if (previousScreen === 'career') setScreen('career');
              else if (previousScreen === 'player_career') setScreen('player_career');
              else if (previousScreen === 'competitions') setScreen('competitions');
              else setScreen('cover');
            });
          }}
        />
      );
    }

    if (screen === 'simulation') {
      return (
        <SimulationHub
          customPlayer={customPlayer}
          customStadiums={customStadiums}
          selectedStadiumId={selectedStadiumId}
          seasonStates={seasonStates}
          onUpdateSeasonState={handleUpdateSeasonState}
          onStartMatch={handleStartMatch}
          onBack={() => navigateWithFade(() => setScreen('cover'))}
        />
      );
    }

    if (screen === 'multiplayer') {
      return (
        <MultiplayerHub
          customStadiums={customStadiums}
          selectedStadiumId={selectedStadiumId}
          onBack={() => navigateWithFade(() => setScreen('cover'))}
        />
      );
    }

    if (screen === 'news') {
      return (
        <NewsPortalHub
          career={career}
          onBack={() => navigateWithFade(() => setScreen('cover'))}
        />
      );
    }

    if (screen === 'open_world' || screen === 'arcade' || screen === 'open_world_places') {
      const initialMode =
        screen === 'arcade' ? 'arcade' : screen === 'open_world_places' ? 'places' : 'map';
      return (
        <OpenWorldMapHub
          customPlayer={customPlayer}
          career={career}
          activeSeasonYear={playerCareer?.seasonYear ?? career?.seasonYear ?? 2026}
          initialViewMode={initialMode}
          onBack={() =>
            navigateWithFade(() =>
              setScreen(previousScreen === 'player_career' ? 'player_career' : 'cover')
            )
          }
          onPlayAtClubStadium={(club, rivalClub) => {
            const rival =
              rivalClub ||
              CLUBS.find((c) => c.id !== club.id && c.state === club.state) ||
              CLUBS.find((c) => c.id !== club.id) ||
              CLUBS[1];
            const overriddenHome = applySquadOverrides(club.id, club.squad, squadOverrides);
            const customSquad =
              customPlayer && customPlayer.assignedClubId === club.id
                ? mergeCustomPlayerIntoSquad(overriddenHome, customPlayer)
                : overriddenHome;

            launchMatch(
              {
                homeClub: club,
                awayClub: rival,
                competition: COMPETITIONS_BY_ID['brasileirao_a'],
                lighting: 'night',
                halfDurationSeconds: 75,
                homeTactics: DEFAULT_TACTICS,
                homeKit: 'home',
                awayKit: 'away',
                broadcastStyle: 'premiere',
                enableCeremony: true,
                customHomeSquad: customSquad,
                customStadium: null,
                sourceMode: 'quick',
              },
              screen
            );
          }}
          onOpenStateCompetition={() => navigateWithFade(() => setScreen('competitions'))}
        />
      );
    }

    if (screen === 'stadium_map') {
      return (
        <StadiumMapHub
          onBack={() => navigateWithFade(() => setScreen('cover'))}
          onPlayAtClubStadium={handlePlayAtClubStadium}
        />
      );
    }

    if (screen === 'training') {
      return (
        <TrainingHub
          onBack={() => navigateWithFade(() => setScreen('cover'))}
          customStadiums={customStadiums}
          selectedStadiumId={selectedStadiumId}
          squadOverrides={squadOverrides}
          customPlayer={customPlayer}
        />
      );
    }

    if (screen === 'player_creator') {
      const returnScreen =
        previousScreen === 'player_career'
          ? 'player_career'
          : previousScreen === 'settings'
          ? 'settings'
          : 'cover';
      return (
        <PlayerCreator
          initialProfile={customPlayer}
          squadOverrides={squadOverrides}
          onSave={(profile) => {
            setCustomPlayer(profile);
            navigateWithFade(() => setScreen(returnScreen));
          }}
          onSaveOverride={(ov) => {
            setSquadOverrides((prev) => ({ ...prev, [ov.playerKey]: ov }));
          }}
          onResetOverride={(key) => {
            setSquadOverrides((prev) => {
              const next = { ...prev };
              delete next[key];
              return next;
            });
          }}
          onBack={() => navigateWithFade(() => setScreen(returnScreen))}
        />
      );
    }

    if (screen === 'coach_creator') {
      return (
        <CoachCreator
          initialProfile={coachProfile}
          onSave={(profile) => {
            setCoachProfile(profile);
            navigateWithFade(() => setScreen('cover'));
          }}
          onBack={() => navigateWithFade(() => setScreen('cover'))}
        />
      );
    }

    if (screen === 'stadium_editor') {
      return (
        <StadiumEditor
          stadiums={customStadiums}
          selectedStadiumId={selectedStadiumId}
          onSaveStadium={(stadium) => {
            setCustomStadiums((prev) => {
              const exists = prev.some((s) => s.id === stadium.id);
              return exists ? prev.map((s) => (s.id === stadium.id ? stadium : s)) : [stadium, ...prev];
            });
            setSelectedStadiumId(stadium.id);
          }}
          onDeleteStadium={(id) => {
            setCustomStadiums((prev) => prev.filter((s) => s.id !== id));
            if (selectedStadiumId === id) setSelectedStadiumId(null);
          }}
          onSelectStadium={setSelectedStadiumId}
          onBack={() => navigateWithFade(() => setScreen('cover'))}
        />
      );
    }

    if (screen === 'club_customizer') {
      const initialStudioClub = career ? CLUBS_BY_ID[career.clubId] ?? null : null;
      return (
        <ClubKitCrestEditor
          initialClub={initialStudioClub}
          allowClubSwitch
          mode="page"
          onOpenClubCreator={() => navigateWithFade(() => setScreen('career'))}
          onSave={(updatedClub) => {
            if (career && career.clubId === updatedClub.id && updatedClub.isCustomClub) {
              setCareer((prev) => (prev ? { ...prev, customClub: updatedClub } : prev));
            }
          }}
          onClose={() => navigateWithFade(() => setScreen('cover'))}
        />
      );
    }

    if (screen === 'settings') {
      return (
        <SettingsHub
          onBack={() => navigateWithFade(() => setScreen('cover'))}
          activeCareerSlot={activeCareerSlot}
          onSwitchCareerSlot={handleSwitchCareerSlot}
          deviceProfile={deviceProfile}
          onChangeDeviceProfile={setDeviceProfile}
          onOpenPlayerCreator={() => {
            navigateWithFade(() => {
              setPreviousScreen('settings');
              setScreen('player_creator');
            });
          }}
          onResetLocalData={() => {
            localStorage.removeItem('fsm_br_career_slot_1');
            localStorage.removeItem('fsm_br_career_slot_2');
            localStorage.removeItem('fsm_br_career_slot_3');
            localStorage.removeItem(CUSTOM_CLUBS_STORAGE_KEY);
            localStorage.removeItem(CLUB_VISUAL_OVERRIDES_STORAGE_KEY);
            localStorage.removeItem(UT_STORAGE_KEY);
            localStorage.removeItem(CONSOLE_STORE_STORAGE_KEY);
            setActiveCareerSlot(1);
            setCustomPlayer(null);
            setCoachProfile(DEFAULT_COACH_PROFILE);
            setSquadOverrides({});
            setCustomStadiums([]);
            setSelectedStadiumId(null);
            setCareer(null);
            setPlayerCareer(null);
            setSeasonStates({});
            setChampionshipWinners([]);
            setUtState(createInitialUtState());
            setConsoleStore(createInitialConsoleStoreState());
          }}
        />
      );
    }

    return (
      <>
        <CoverScreen
          onQuickPlay={handleQuickPlay}
          onNavigate={(dest) => navigateWithFade(() => setScreen(dest))}
          onOpenAnthems={() => setAnthemsOpen(true)}
          onReplayIntro={() => navigateWithFade(() => setShowIntro(true))}
          onOpenTutorial={() => {
            setCompletedTutorialActions(loadCompletedTutorialActions());
            setTutorialOpen(true);
          }}
          equippedConsole={consoleStore.equippedConsole}
          disableShortcuts={anthemsOpen || tutorialOpen || transitionPhase === 'fading-out'}
        />
        <BrazilAnthemsModal
          open={anthemsOpen}
          onClose={() => {
            audioSynth.stopAnthem();
            setAnthemsOpen(false);
          }}
        />
        <FootballTutorialModal
          open={tutorialOpen}
          onClose={() => {
            markTutorialSeen();
            setTutorialOpen(false);
          }}
          deviceProfile={deviceProfile}
          onChangeDeviceProfile={setDeviceProfile}
          bindings={activeBindings}
          consoleScheme={activeConsoleScheme}
          completedActions={completedTutorialActions}
          onResetProgress={() => {
            setCompletedTutorialActions([]);
            saveCompletedTutorialActions([]);
          }}
          onLaunchPracticeMatch={handleStartTutorialMatch}
        />
      </>
    );
  };

  return (
    <div className="min-h-screen w-full bg-[#050907]">
      <div
        key={currentViewKey}
        className={
          transitionPhase === 'fading-out'
            ? 'opacity-0 transition-opacity duration-[165ms] ease-out pointer-events-none'
            : 'animate-screen-fade'
        }
      >
        {renderCurrentView()}
      </div>
    </div>
  );
}

import type {
  BrazilianDivision,
  CareerNewsItem,
  CareerTrophyRecord,
  Club,
  Competition,
  CustomPlayerProfile,
  Fixture,
  MatchPlayerPerformance,
  PlayerCareerMatchLog,
  PlayerCareerOffer,
  PlayerCareerSeasonLog,
  PlayerCareerState,
  PlayerPosition,
} from '../types/football.ts';
import {
  CLUBS,
  CLUBS_BY_ID,
  COMPETITIONS_BY_ID,
  ONLY_CLUBS,
  applyMatchResultToSeason,
  createSeasonState,
  simulateScore,
} from './brazilianFootball.ts';
import {
  buildChampionSquadSnapshot,
  computeOverallFromAttributes,
  ensureClubInCompetition,
  evaluateSeasonDivisionChange,
  findNationalCompetitionForClub,
  findStateCompetitionForClub,
  formatClubDivisionLabel,
  mergeCustomPlayerIntoSquad,
} from './careerUtils.ts';
import {
  NATURALIZATION_YEARS_REQUIRED,
  buildInitialPassport,
  ensurePlayerCareerPassport,
  issueTravelTicketAndStamp,
  resolveClubCountryInfo,
  resolveNationalityEntry,
} from './playerPassportUtils.ts';

export type PlayerAttributeKey = keyof CustomPlayerProfile['attributes'];

export type PlayerTrainingFocus = 'finalizacao' | 'velocidade' | 'passe' | 'drible' | 'defesa' | 'fisico';

export const PLAYER_CAREER_XP_PER_POINT = 220;

export function getPlayerOverall(player: CustomPlayerProfile): number {
  return computeOverallFromAttributes(player.attributes, player.position);
}

export function computePlayerMarketValue(ovr: number, age: number): number {
  const ageFactor = age <= 21 ? 1.35 : age <= 26 ? 1.18 : age <= 30 ? 0.92 : 0.6;
  const raw = Math.max(0.8, ((Math.max(58, ovr) - 55) ** 1.48) * 0.42 * ageFactor);
  return Math.round(raw * 10) / 10;
}

export function resolvePlayerCareerCompetition(state: PlayerCareerState, club: Club): Competition | null {
  const base =
    COMPETITIONS_BY_ID[state.activeCompetitionId] ??
    (state.phase === 'estadual'
      ? findStateCompetitionForClub(club)
      : findNationalCompetitionForClub(club, state.currentNationalDivision));
  if (!base) return null;
  const standingIds = state.seasonState?.standings?.map((s) => s.clubId) ?? [];
  if (standingIds.length > 0 && standingIds.includes(state.clubId)) {
    return {
      ...base,
      clubIds: Array.from(new Set(standingIds)),
    };
  }
  return ensureClubInCompetition(base, state.clubId);
}

export function createInitialPlayerCareer(params: {
  profile: CustomPlayerProfile;
  club: Club;
  age?: number;
  lockControlToPlayer?: boolean;
  birthCountryCode?: string;
  birthCountryName?: string;
}): PlayerCareerState {
  const { profile, club, age = 18, lockControlToPlayer = true } = params;
  const birthEntry = resolveNationalityEntry(
    params.birthCountryCode ?? profile.birthCountryCode ?? params.birthCountryName ?? profile.birthCountryName ?? 'BRA'
  );
  const clubCountry = resolveClubCountryInfo(club);
  const syncedProfile: CustomPlayerProfile = {
    ...profile,
    assignedClubId: club.id,
    birthCountryCode: birthEntry.code,
    birthCountryName: birthEntry.name,
  };
  const estadual = findStateCompetitionForClub(club);
  const seasonState = createSeasonState(estadual, club.id);
  const ovr = getPlayerOverall(syncedProfile);
  const mv = computePlayerMarketValue(ovr, age);
  const role: PlayerCareerState['squadRole'] =
    ovr >= club.rating.ovr - 1 ? 'Titular Absoluto' : ovr >= club.rating.ovr - 6 ? 'Rodízio' : 'Promessa';

  const currentDiv: BrazilianDivision | undefined =
    club.isWorldClub || club.isNationalTeam ? undefined : club.nationalDivision ?? 'A';

  const passport = buildInitialPassport({
    playerName: syncedProfile.name,
    birthCountryCode: birthEntry.code,
    birthCountryName: birthEntry.name,
    club,
    seasonYear: 2026,
  });

  return {
    player: syncedProfile,
    clubId: club.id,
    currentNationalDivision: currentDiv,
    lastDivisionChange: null,
    seasonYear: 2026,
    phase: 'estadual',
    activeCompetitionId: estadual.id,
    seasonState,
    age,
    wageThousands: Math.max(12, Math.round(mv * 14 + 18)),
    contractYearsLeft: 3,
    marketValueMillions: mv,
    squadRole: role,
    coachTrust: role === 'Titular Absoluto' ? 78 : 66,
    fanPopularity: 58,
    xp: 0,
    attributePoints: 2,
    energy: 100,
    lockControlToPlayer,
    birthCountryCode: birthEntry.code,
    birthCountryName: birthEntry.name,
    sportsNationalityCode: birthEntry.code,
    sportsNationalityName: birthEntry.name,
    yearsInCountryMap: {
      [clubCountry.code]: 1,
    },
    naturalizationCard: null,
    passport,
    seasonStats: {
      matches: 0,
      goals: 0,
      assists: 0,
      shots: 0,
      passes: 0,
      tackles: 0,
      saves: 0,
      yellowCards: 0,
      redCards: 0,
      motmCount: 0,
      avgRating: 6.7,
    },
    careerTotals: {
      matches: 0,
      goals: 0,
      assists: 0,
      motmCount: 0,
      titles: 0,
      nationalTeamCaps: 0,
      nationalTeamGoals: 0,
    },
    trophies: [],
    matchHistory: [],
    seasonHistory: [],
    transferOffers: generatePlayerCareerOffers(syncedProfile, club, 6.7, age),
    news: [
      {
        id: `pc-init-${Date.now()}`,
        category: 'tecnico',
        source: 'ge',
        headline: `${syncedProfile.name} (#${syncedProfile.number}, ${birthEntry.name}) assina contrato no ${club.shortName}!`,
        summary: `Atuando como ${syncedProfile.position} (OVR ${ovr}), o atleta inicia sua trajetória em ${clubCountry.name} pelo ${estadual.shortName}.`,
        clubId: club.id,
        timestamp: 'Agora',
      },
    ],
  };
}

export function generatePlayerCareerOffers(
  profile: CustomPlayerProfile,
  currentClub: Club,
  avgRating: number,
  age: number
): PlayerCareerOffer[] {
  const ovr = getPlayerOverall(profile);
  const effectiveRating = ovr + (avgRating >= 7.4 ? 3 : avgRating >= 7.0 ? 1 : 0);

  const candidates = ONLY_CLUBS.filter((c) => {
    if (c.id === currentClub.id) return false;
    const diff = c.rating.ovr - effectiveRating;
    return diff >= -6 && diff <= 8;
  }).sort(() => Math.random() - 0.5);

  const picked = candidates.slice(0, 4);
  return picked.map((target, idx) => {
    const mv = computePlayerMarketValue(ovr, age);
    const wageBoost = target.rating.ovr > currentClub.rating.ovr ? 1.35 : 1.05;
    const role: PlayerCareerOffer['role'] =
      ovr >= target.rating.ovr ? 'Titular Absoluto' : ovr >= target.rating.ovr - 5 ? 'Rodízio' : 'Promessa';
    const reasons = [
      `Observado após boas atuações (${avgRating.toFixed(1)} de nota média)`,
      `Projeto esportivo para camisa #${profile.number} na posição ${profile.position}`,
      `Interesse direto da comissão técnica do ${target.shortName}`,
      target.isWorldClub ? `Convite internacional para atuar na ${target.leagueName ?? target.countryName}` : `Chance de brigar por títulos no ${target.state}`,
    ];
    return {
      id: `pco-${target.id}-${Date.now()}-${idx}`,
      clubId: target.id,
      role,
      wageThousands: Math.max(16, Math.round((mv * 15 + 22) * wageBoost)),
      contractYears: age <= 23 ? 4 : 3,
      reason: reasons[idx % reasons.length],
    };
  });
}

function estimateSimulatedPerformance(
  profile: CustomPlayerProfile,
  club: Club,
  goalsFor: number,
  goalsAgainst: number
): {
  goals: number;
  assists: number;
  shots: number;
  passes: number;
  tackles: number;
  saves: number;
  rating: number;
} {
  const pos: PlayerPosition = profile.position;
  const ovr = getPlayerOverall(profile);
  const bonus = Math.max(-0.08, Math.min(0.15, (ovr - club.rating.ovr) * 0.015));

  let goals = 0;
  let assists = 0;
  let shots = 0;
  let passes = 14 + Math.floor(Math.random() * 20);
  let tackles = 1 + Math.floor(Math.random() * 3);
  let saves = 0;

  if (pos === 'GOL') {
    saves = Math.max(1, 2 + Math.floor(Math.random() * 5) - Math.min(2, goalsAgainst));
    shots = 0;
    tackles = 0;
  } else if (pos === 'ATA') {
    shots = 2 + Math.floor(Math.random() * 4);
    for (let g = 0; g < goalsFor; g++) {
      if (Math.random() < 0.42 + bonus) goals++;
      else if (Math.random() < 0.22) assists++;
    }
  } else if (pos === 'MEI') {
    shots = 1 + Math.floor(Math.random() * 3);
    passes += 10;
    for (let g = 0; g < goalsFor; g++) {
      if (Math.random() < 0.24 + bonus) goals++;
      else if (Math.random() < 0.42 + bonus) assists++;
    }
  } else if (pos === 'VOL' || pos === 'LD' || pos === 'LE') {
    tackles += 2;
    shots = Math.random() < 0.5 ? 1 : 0;
    for (let g = 0; g < goalsFor; g++) {
      if (Math.random() < 0.1) goals++;
      else if (Math.random() < 0.24 + bonus) assists++;
    }
  } else {
    tackles += 3;
    shots = Math.random() < 0.35 ? 1 : 0;
    if (goalsFor > 0 && Math.random() < 0.09) goals++;
  }

  const diff = goalsFor - goalsAgainst;
  const rawRating =
    6.4 +
    goals * 0.85 +
    assists * 0.55 +
    (pos === 'GOL' && goalsAgainst === 0 ? 0.7 : 0) +
    Math.max(-0.5, Math.min(0.6, diff * 0.18)) +
    (Math.random() - 0.35) * 0.5;

  return {
    goals,
    assists,
    shots,
    passes,
    tackles,
    saves,
    rating: Math.max(5.2, Math.min(9.9, Math.round(rawRating * 10) / 10)),
  };
}

export function applyMatchOutcomeToPlayerCareer(params: {
  state: PlayerCareerState;
  comp: Competition;
  fixture: Fixture;
  homeGoals: number;
  awayGoals: number;
  performances?: MatchPlayerPerformance[];
}): PlayerCareerState {
  const { state, comp, fixture, homeGoals, awayGoals, performances } = params;
  const club = CLUBS_BY_ID[state.clubId] ?? CLUBS[0];
  const nextSeason = applyMatchResultToSeason(state.seasonState, comp, fixture.id, homeGoals, awayGoals);

  const isHome = fixture.homeId === state.clubId;
  const teamGoals = isHome ? homeGoals : awayGoals;
  const opponentGoals = isHome ? awayGoals : homeGoals;
  const opponentId = isHome ? fixture.awayId : fixture.homeId;
  const opponent = CLUBS_BY_ID[opponentId];
  const userSide: 'home' | 'away' = isHome ? 'home' : 'away';

  // Extract player's exact 3D match performance when available
  const myPerf = performances?.find(
    (pf) =>
      pf.team === userSide &&
      (pf.playerId === 'custom-user-player' ||
        (pf.number === state.player.number && pf.name.toLowerCase() === state.player.name.toLowerCase()))
  );

  const fallback = estimateSimulatedPerformance(state.player, club, teamGoals, opponentGoals);
  const pGoals = myPerf ? myPerf.goals : fallback.goals;
  const pAssists = myPerf ? myPerf.assists : fallback.assists;
  const pShots = myPerf ? myPerf.shots : fallback.shots;
  const pPasses = myPerf ? myPerf.passesCompleted : fallback.passes;
  const pTackles = myPerf ? myPerf.tackles : fallback.tackles;
  const pSaves = myPerf ? myPerf.saves : fallback.saves;
  const pRating = myPerf ? Math.round(myPerf.rating * 10) / 10 : fallback.rating;
  const pYellow = myPerf?.yellowCards ?? 0;
  const pRed = myPerf?.redCards ?? 0;
  const motm = pRating >= 8.2 || pGoals >= 2 || (pGoals >= 1 && pAssists >= 1);

  const wonTitle = nextSeason.championId === state.clubId;
  const prevS = state.seasonStats;
  const nextMatches = prevS.matches + 1;
  const nextAvgRating = Math.round(((prevS.avgRating * prevS.matches + pRating) / nextMatches) * 100) / 100;

  const gainedXp = Math.max(
    65,
    Math.round(75 + pRating * 14 + pGoals * 65 + pAssists * 40 + (motm ? 60 : 0) + (teamGoals > opponentGoals ? 30 : 0))
  );
  const totalXp = state.xp + gainedXp;
  const extraPoints = Math.floor(totalXp / PLAYER_CAREER_XP_PER_POINT);
  const remainingXp = totalXp % PLAYER_CAREER_XP_PER_POINT;

  const logItem: PlayerCareerMatchLog = {
    id: fixture.id,
    seasonYear: state.seasonYear,
    phase: state.phase,
    round: fixture.round,
    competitionName: comp.shortName,
    opponentId,
    opponentShort: opponent?.shortName ?? opponentId,
    isHome,
    teamGoals,
    opponentGoals,
    playerGoals: pGoals,
    playerAssists: pAssists,
    playerShots: pShots,
    playerPasses: pPasses,
    playerTackles: pTackles,
    playerSaves: pSaves,
    matchRating: pRating,
    manOfTheMatch: motm,
  };

  const nextTrophies: CareerTrophyRecord[] = [...state.trophies];
  if (wonTitle) {
    const standingRow = nextSeason.standings.find((s) => s.clubId === state.clubId);
    const effectiveSquad = mergeCustomPlayerIntoSquad(club.squad, state.player);
    nextTrophies.push({
      seasonYear: state.seasonYear,
      competitionName: comp.name,
      clubName: club.name,
      clubId: club.id,
      coachName: `Comissão ${club.shortName}`,
      formation: '4-3-3',
      campaignRecord: standingRow
        ? `${standingRow.won}V · ${standingRow.drawn}E · ${standingRow.lost}D`
        : undefined,
      decisiveScore: `${club.shortName} ${teamGoals} x ${opponentGoals} ${opponent?.shortName ?? ''}`,
      squadSnapshot: buildChampionSquadSnapshot(effectiveSquad),
    });
  }

  const newsAdditions: CareerNewsItem[] = [];
  if (wonTitle) {
    newsAdditions.push({
      id: `pc-title-${Date.now()}`,
      category: 'resultado',
      source: 'ge',
      headline: `CAMPEÃO! ${state.player.name} levanta a taça do ${comp.shortName} com o ${club.shortName}!`,
      summary: `Grande campanha com nota média ${nextAvgRating.toFixed(1)} e ${prevS.goals + pGoals} gol(s) na competição.`,
      clubId: club.id,
      timestamp: 'Agora',
    });
  } else if (motm) {
    newsAdditions.push({
      id: `pc-motm-${Date.now()}`,
      category: 'resultado',
      source: 'SporTV',
      headline: `Craque do Jogo! ${state.player.name} brilha com nota ${pRating.toFixed(1)}`,
      summary: `${pGoals} gol(s) e ${pAssists} assistência(s) no duelo contra ${opponent?.name ?? opponentId}.`,
      clubId: club.id,
      timestamp: 'Agora',
    });
  }

  const trustDelta = pRating >= 7.5 ? 4 : pRating >= 6.8 ? 2 : -2;
  const fanDelta = pGoals * 3 + pAssists * 2 + (motm ? 4 : 1);
  const nextTrust = Math.max(25, Math.min(99, state.coachTrust + trustDelta));
  const nextFans = Math.max(20, Math.min(99, state.fanPopularity + fanDelta));

  const nextRole: PlayerCareerState['squadRole'] =
    nextTrust >= 76 ? 'Titular Absoluto' : nextTrust >= 58 ? 'Rodízio' : 'Promessa';

  const refreshedOffers =
    nextSeason.currentRound % 3 === 1 || wonTitle
      ? generatePlayerCareerOffers(state.player, club, nextAvgRating, state.age)
      : state.transferOffers;

  return {
    ...state,
    seasonState: nextSeason,
    xp: remainingXp,
    attributePoints: state.attributePoints + extraPoints,
    energy: Math.max(45, Math.min(100, state.energy - 14 + 10)),
    coachTrust: nextTrust,
    fanPopularity: nextFans,
    squadRole: nextRole,
    seasonStats: {
      matches: nextMatches,
      goals: prevS.goals + pGoals,
      assists: prevS.assists + pAssists,
      shots: prevS.shots + pShots,
      passes: prevS.passes + pPasses,
      tackles: prevS.tackles + pTackles,
      saves: prevS.saves + pSaves,
      yellowCards: prevS.yellowCards + pYellow,
      redCards: prevS.redCards + pRed,
      motmCount: prevS.motmCount + (motm ? 1 : 0),
      avgRating: nextAvgRating,
    },
    careerTotals: {
      ...state.careerTotals,
      matches: state.careerTotals.matches + 1,
      goals: state.careerTotals.goals + pGoals,
      assists: state.careerTotals.assists + pAssists,
      motmCount: state.careerTotals.motmCount + (motm ? 1 : 0),
      titles: state.careerTotals.titles + (wonTitle ? 1 : 0),
    },
    trophies: nextTrophies,
    matchHistory: [logItem, ...state.matchHistory].slice(0, 40),
    transferOffers: refreshedOffers,
    news: [...newsAdditions, ...state.news].slice(0, 14),
  };
}

export function simulatePlayerCareerRound(state: PlayerCareerState): PlayerCareerState {
  const club = CLUBS_BY_ID[state.clubId] ?? CLUBS[0];
  const comp = resolvePlayerCareerCompetition(state, club);
  if (!comp || state.seasonState.championId) return state;

  const userFixture = state.seasonState.fixtures.find(
    (f) =>
      f.round === state.seasonState.currentRound &&
      !f.played &&
      (f.homeId === state.clubId || f.awayId === state.clubId)
  );

  if (userFixture) {
    const h = CLUBS_BY_ID[userFixture.homeId];
    const a = CLUBS_BY_ID[userFixture.awayId];
    if (!h || !a) return state;
    const [hg, ag] = simulateScore(h, a, comp.format === 'league');
    return applyMatchOutcomeToPlayerCareer({
      state,
      comp,
      fixture: userFixture,
      homeGoals: hg,
      awayGoals: ag,
    });
  }

  const anyFix = state.seasonState.fixtures.find(
    (f) => f.round === state.seasonState.currentRound && !f.played
  );
  if (!anyFix) return state;
  const h = CLUBS_BY_ID[anyFix.homeId];
  const a = CLUBS_BY_ID[anyFix.awayId];
  if (!h || !a) return state;
  const [hg, ag] = simulateScore(h, a, comp.format === 'league');
  const nextSeason = applyMatchResultToSeason(state.seasonState, comp, anyFix.id, hg, ag);
  return {
    ...state,
    seasonState: nextSeason,
  };
}

export function simulateRestOfPlayerTournament(state: PlayerCareerState): PlayerCareerState {
  const club = CLUBS_BY_ID[state.clubId] ?? CLUBS[0];
  const comp = resolvePlayerCareerCompetition(state, club);
  if (!comp || state.seasonState.championId) return state;
  let nextSeason = state.seasonState;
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
    const [hg, ag] = simulateScore(h, a, comp.format === 'league');
    nextSeason = applyMatchResultToSeason(nextSeason, comp, nextFix.id, hg, ag);
  }
  return {
    ...state,
    seasonState: nextSeason,
  };
}

export function upgradePlayerAttribute(
  state: PlayerCareerState,
  attr: PlayerAttributeKey
): PlayerCareerState {
  if (state.attributePoints <= 0) return state;
  const curr = state.player.attributes[attr];
  if (curr >= 98) return state;

  const nextAttrs = {
    ...state.player.attributes,
    [attr]: Math.min(98, curr + 1),
  };
  const nextPlayer: CustomPlayerProfile = {
    ...state.player,
    attributes: nextAttrs,
  };
  const nextOvr = getPlayerOverall(nextPlayer);
  return {
    ...state,
    player: nextPlayer,
    attributePoints: state.attributePoints - 1,
    marketValueMillions: computePlayerMarketValue(nextOvr, state.age),
  };
}

export function runPlayerTrainingSession(
  state: PlayerCareerState,
  focus: PlayerTrainingFocus
): PlayerCareerState {
  if (state.energy < 20) return state;
  const focusMap: Record<PlayerTrainingFocus, PlayerAttributeKey> = {
    finalizacao: 'shooting',
    velocidade: 'pace',
    passe: 'passing',
    drible: 'dribbling',
    defesa: 'defending',
    fisico: 'physical',
  };
  const targetAttr = focusMap[focus];
  const xpGain = 115;
  const totalXp = state.xp + xpGain;
  const gainedPts = Math.floor(totalXp / PLAYER_CAREER_XP_PER_POINT);
  const remXp = totalXp % PLAYER_CAREER_XP_PER_POINT;

  // Direct +1 chance if attribute < 88
  const currVal = state.player.attributes[targetAttr];
  const bonusAttrPoint = currVal < 86 && Math.random() < 0.35 ? 1 : 0;
  const nextAttrs = {
    ...state.player.attributes,
    [targetAttr]: Math.min(97, currVal + bonusAttrPoint),
  };
  const nextPlayer = { ...state.player, attributes: nextAttrs };

  return {
    ...state,
    player: nextPlayer,
    energy: Math.max(10, state.energy - 18),
    xp: remXp,
    attributePoints: state.attributePoints + gainedPts,
    marketValueMillions: computePlayerMarketValue(getPlayerOverall(nextPlayer), state.age),
    coachTrust: Math.min(99, state.coachTrust + 2),
  };
}

export function acceptPlayerTransferOffer(
  state: PlayerCareerState,
  offer: PlayerCareerOffer
): PlayerCareerState {
  const prevClub = CLUBS_BY_ID[state.clubId] ?? CLUBS[0];
  const newClub = CLUBS_BY_ID[offer.clubId];
  if (!newClub) return state;

  const ensured = ensurePlayerCareerPassport(state, prevClub);
  const prevCountry = resolveClubCountryInfo(prevClub);
  const newCountry = resolveClubCountryInfo(newClub);
  const prevYearsMap = { ...(ensured.yearsInCountryMap ?? {}) };
  if (!prevYearsMap[newCountry.code]) {
    prevYearsMap[newCountry.code] = 1;
  }

  const updatedPlayer: CustomPlayerProfile = {
    ...ensured.player,
    assignedClubId: newClub.id,
  };
  const nextComp =
    ensured.phase === 'estadual'
      ? findStateCompetitionForClub(newClub)
      : findNationalCompetitionForClub(newClub);
  const nextSeason = createSeasonState(nextComp, newClub.id);
  const nextDiv: BrazilianDivision | undefined =
    newClub.isWorldClub || newClub.isNationalTeam ? undefined : newClub.nationalDivision ?? 'A';

  const travelMode = newCountry.code !== prevCountry.code ? 'aviao' : 'onibus';
  const { nextState: stampedState } = issueTravelTicketAndStamp({
    state: ensured,
    originClub: prevClub,
    destinationCity: newClub.city,
    destinationCountry: newCountry.name,
    destinationCountryCode: newCountry.code,
    destinationState: newClub.state,
    purpose: `Transferência · ${newClub.shortName}`,
    transportMode: travelMode,
  });

  return {
    ...stampedState,
    player: updatedPlayer,
    clubId: newClub.id,
    currentNationalDivision: nextDiv,
    lastDivisionChange: null,
    activeCompetitionId: nextComp.id,
    seasonState: nextSeason,
    wageThousands: offer.wageThousands,
    contractYearsLeft: offer.contractYears,
    squadRole: offer.role,
    coachTrust: 74,
    yearsInCountryMap: prevYearsMap,
    transferOffers: generatePlayerCareerOffers(updatedPlayer, newClub, ensured.seasonStats.avgRating, ensured.age),
    news: [
      {
        id: `pc-tr-${Date.now()}`,
        category: 'transferencia' as const,
        source: 'Transfermarkt BR' as const,
        headline: `OFICIAL! ${ensured.player.name} é o novo reforço do ${newClub.name}!`,
        summary: `Contrato de ${offer.contractYears} anos, salário de R$ ${offer.wageThousands}k/mês como ${offer.role}.`,
        clubId: newClub.id,
        timestamp: 'Agora',
      },
      ...stampedState.news,
    ].slice(0, 14),
  };
}

export function advancePlayerCareerPhaseOrSeason(state: PlayerCareerState): PlayerCareerState {
  const club = CLUBS_BY_ID[state.clubId] ?? CLUBS[0];
  const comp = resolvePlayerCareerCompetition(state, club);
  const currentDiv = state.currentNationalDivision ?? club.nationalDivision ?? 'A';

  const seasonLog: PlayerCareerSeasonLog = {
    id: `pc-s-${state.seasonYear}-${state.phase}-${state.clubId}`,
    seasonYear: state.seasonYear,
    clubId: state.clubId,
    competitionName: comp?.shortName ?? state.activeCompetitionId,
    matches: state.seasonStats.matches,
    goals: state.seasonStats.goals,
    assists: state.seasonStats.assists,
    avgRating: state.seasonStats.avgRating,
    titlesWon: state.seasonState.championId === state.clubId ? 1 : 0,
    divisionLabel: formatClubDivisionLabel(club, currentDiv),
  };
  const nextSeasonHistory = state.seasonHistory.some((s) => s.id === seasonLog.id)
    ? state.seasonHistory
    : [seasonLog, ...state.seasonHistory];

  if (state.phase === 'estadual') {
    const nationalComp = findNationalCompetitionForClub(club, currentDiv);
    const nextSeasonState = createSeasonState(nationalComp, club.id);
    return {
      ...state,
      currentNationalDivision: club.isWorldClub || club.isNationalTeam ? undefined : currentDiv,
      phase: 'nacional',
      activeCompetitionId: nationalComp.id,
      seasonState: nextSeasonState,
      energy: 100,
      seasonHistory: nextSeasonHistory,
      transferOffers: generatePlayerCareerOffers(state.player, club, state.seasonStats.avgRating, state.age),
      news: [
        {
          id: `pc-nat-${Date.now()}`,
          category: 'resultado' as const,
          source: 'SporTV' as const,
          headline: `${state.player.name} pronto para o ${nationalComp.name} ${state.seasonYear}`,
          summary: `${club.name} disputa a fase nacional na ${formatClubDivisionLabel(club, currentDiv)}.`,
          clubId: club.id,
          timestamp: 'Agora',
        },
        ...state.news,
      ].slice(0, 14),
    };
  }

  // Advancing from Nacional -> Next Season Year (Top 5 climbs division & +1 year of residence in club's country!)
  const ensured = ensurePlayerCareerPassport(state, club);
  const clubCountry = resolveClubCountryInfo(club);
  const birthCode = ensured.birthCountryCode ?? 'BRA';
  const prevYearsInCountry = ensured.yearsInCountryMap?.[clubCountry.code] ?? 1;
  const nextYearsInCountry = prevYearsInCountry + 1;
  const nextYearsMap = {
    ...(ensured.yearsInCountryMap ?? {}),
    [clubCountry.code]: nextYearsInCountry,
  };

  const divEval = evaluateSeasonDivisionChange({
    club,
    comp,
    seasonState: ensured.seasonState,
    seasonYear: ensured.seasonYear,
    currentDivision: currentDiv,
  });
  const nextDiv = divEval.nextDivision;
  const divChange = divEval.change;
  const nextYear = ensured.seasonYear + 1;
  const nextAge = ensured.age + 1;
  const estadualComp = findStateCompetitionForClub(club);
  const nextSeasonState = createSeasonState(estadualComp, club.id);
  const ovr = getPlayerOverall(ensured.player);

  const sportsCountryName = ensured.sportsNationalityName ?? ensured.birthCountryName ?? 'Brasil';
  const unlockedNaturalizationNow =
    clubCountry.code !== birthCode &&
    prevYearsInCountry < NATURALIZATION_YEARS_REQUIRED &&
    nextYearsInCountry >= NATURALIZATION_YEARS_REQUIRED &&
    ensured.sportsNationalityCode !== clubCountry.code;

  // Check National team call-up if OVR >= 77 & good rating
  const selCallup =
    ovr >= 77 && ensured.seasonStats.avgRating >= 6.9
      ? {
          capsAdd: 2,
          goalsAdd: ensured.player.position === 'ATA' || ensured.player.position === 'MEI' ? 1 : 0,
        }
      : { capsAdd: 0, goalsAdd: 0 };

  const naturalizationNews: CareerNewsItem[] = unlockedNaturalizationNow
    ? [
        {
          id: `pc-nat-unlock-${Date.now()}`,
          category: 'tecnico',
          source: 'FSM News',
          headline: `CARTEIRA LIBERADA! ${ensured.player.name} completou ${NATURALIZATION_YEARS_REQUIRED} anos em ${clubCountry.name}!`,
          summary: `Nascido em ${ensured.birthCountryName ?? 'seu país natal'}, o jogador já pode tirar a Carteira de Naturalização para se considerar ${clubCountry.demonym} no Passaporte.`,
          clubId: club.id,
          timestamp: 'Agora',
        },
      ]
    : [];

  const promoNews: CareerNewsItem[] =
    divChange?.type === 'promoted'
      ? [
          {
            id: `pc-promo-${Date.now()}`,
            category: 'resultado',
            source: 'ge',
            headline: `ACESSO CONQUISTADO! ${club.shortName} e ${ensured.player.name} sobem para a ${formatClubDivisionLabel(club, nextDiv)}!`,
            summary: `Após terminar em ${divChange.finishPos}º no ${divChange.competitionName}, a equipe garante acesso de divisão para ${nextYear}.`,
            clubId: club.id,
            timestamp: 'Agora',
          },
        ]
      : [];

  const callupNews: CareerNewsItem[] =
    selCallup.capsAdd > 0
      ? [
          {
            id: `pc-sel-${Date.now()}`,
            category: 'tecnico',
            source: 'FSM News',
            headline: `CONVOCAÇÃO! ${ensured.player.name} veste a camisa da Seleção (${sportsCountryName})!`,
            summary: `Com OVR ${ovr} e nota ${ensured.seasonStats.avgRating.toFixed(1)}, atleta soma ${selCallup.capsAdd} jogos internacionais.`,
            clubId: club.id,
            timestamp: 'Agora',
          },
        ]
      : [];

  return {
    ...ensured,
    currentNationalDivision: club.isWorldClub || club.isNationalTeam ? undefined : nextDiv,
    lastDivisionChange: divChange && divChange.type !== 'stayed' ? divChange : ensured.lastDivisionChange,
    seasonYear: nextYear,
    phase: 'estadual',
    activeCompetitionId: estadualComp.id,
    seasonState: nextSeasonState,
    age: nextAge,
    contractYearsLeft: Math.max(1, ensured.contractYearsLeft - 1),
    marketValueMillions: computePlayerMarketValue(ovr, nextAge),
    energy: 100,
    attributePoints: ensured.attributePoints + 2,
    yearsInCountryMap: nextYearsMap,
    seasonStats: {
      matches: 0,
      goals: 0,
      assists: 0,
      shots: 0,
      passes: 0,
      tackles: 0,
      saves: 0,
      yellowCards: 0,
      redCards: 0,
      motmCount: 0,
      avgRating: 6.7,
    },
    careerTotals: {
      ...ensured.careerTotals,
      nationalTeamCaps: ensured.careerTotals.nationalTeamCaps + selCallup.capsAdd,
      nationalTeamGoals: ensured.careerTotals.nationalTeamGoals + selCallup.goalsAdd,
    },
    seasonHistory: nextSeasonHistory,
    transferOffers: generatePlayerCareerOffers(ensured.player, club, ensured.seasonStats.avgRating, nextAge),
    news: [...naturalizationNews, ...promoNews, ...callupNews, ...ensured.news].slice(0, 14),
  };
}

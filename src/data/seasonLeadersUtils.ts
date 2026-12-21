import { CLUBS_BY_ID, COMPETITIONS_BY_ID } from './brazilianFootball';
import { resolveActiveCareerCompetition } from './careerUtils';
import { resolvePlayerCareerCompetition } from './playerCareerUtils';
import {
  CareerState,
  Club,
  Competition,
  CompetitionCategory,
  CompetitionFormat,
  CompetitionSeasonState,
  MatchPlayerPerformance,
  PlayerCareerState,
  PlayerPosition,
  SeasonPlayerStatRecord,
  SquadPlayer,
} from '../types/football';

export type LeaderCategoryFilter = 'all' | 'estadual' | 'brasileirao' | 'internacional';
export type LeaderFormatFilter = 'all' | CompetitionFormat;

export interface PlayerLeaderEntry {
  playerKey: string;
  name: string;
  number: number;
  position: PlayerPosition;
  clubId: string;
  clubName: string;
  clubShortName: string;
  clubPrimaryColor: string;
  competitionId: string;
  competitionName: string;
  competitionShortName: string;
  competitionCategory: CompetitionCategory;
  competitionCategories?: CompetitionCategory[];
  matches: number;
  goals: number;
  assists: number;
  contributions: number;
  goalsPerMatch: number;
  assistsPerMatch: number;
  isUserClub: boolean;
  isRealStat: boolean;
  competitionBadges?: string[];
}

export interface CompetitionLeadersScope {
  id: string;
  competitionId: string;
  label: string;
  shortLabel: string;
  category: CompetitionCategory;
  filterCategory: Exclude<LeaderCategoryFilter, 'all'>;
  format: CompetitionFormat;
  stateCode?: string;
  stateName?: string;
  region?: string;
  source: 'competition' | 'career' | 'player_career';
  playedMatches: number;
  totalGoals: number;
  userClubId: string;
  entries: PlayerLeaderEntry[];
}

export interface CategoryScopeSummary {
  scopes: number;
  activeScopes: number;
  goals: number;
  matches: number;
}

export interface GlobalSeasonLeadersBundle {
  scopes: CompetitionLeadersScope[];
  combinedEntries: PlayerLeaderEntry[];
  totalGoalsAcrossActive: number;
  totalPlayedMatches: number;
  activeCompetitionCount: number;
  categoryCounts: Record<LeaderCategoryFilter, CategoryScopeSummary>;
}

export function classifyCompetitionCategory(
  comp: Pick<Competition, 'category'>
): Exclude<LeaderCategoryFilter, 'all'> {
  if (comp.category === 'estadual') return 'estadual';
  if (comp.category === 'internacional') return 'internacional';
  return 'brasileirao';
}

function normalizeName(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

function buildPlayerKey(clubId: string, number: number, name: string): string {
  return `${clubId}:${number}:${normalizeName(name)}`;
}

function deterministicHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

function getGoalWeight(p: SquadPlayer): number {
  const posMult =
    p.position === 'ATA'
      ? 3.8
      : p.position === 'MEI'
      ? 2.4
      : p.position === 'VOL'
      ? 0.9
      : p.position === 'LD' || p.position === 'LE'
      ? 0.65
      : p.position === 'ZAG'
      ? 0.45
      : 0.0;
  return posMult * Math.max(0.55, (p.shooting * 0.65 + p.rating * 0.35) / 72);
}

function getAssistWeight(p: SquadPlayer): number {
  const posMult =
    p.position === 'MEI'
      ? 3.7
      : p.position === 'LD' || p.position === 'LE'
      ? 2.2
      : p.position === 'VOL'
      ? 1.8
      : p.position === 'ATA'
      ? 1.7
      : p.position === 'ZAG'
      ? 0.35
      : 0.05;
  return posMult * Math.max(0.55, (p.passing * 0.65 + p.rating * 0.35) / 72);
}

function pickWeightedPlayer(
  pool: SquadPlayer[],
  weights: number[],
  seed: number,
  excludeNumber?: number
): SquadPlayer | null {
  if (pool.length === 0) return null;
  let total = 0;
  for (let i = 0; i < pool.length; i++) {
    if (excludeNumber !== undefined && pool[i].number === excludeNumber) continue;
    total += weights[i];
  }
  if (total <= 0) return pool[0];
  let roll = ((seed % 100000) / 100000) * total;
  for (let i = 0; i < pool.length; i++) {
    if (excludeNumber !== undefined && pool[i].number === excludeNumber) continue;
    roll -= weights[i];
    if (roll <= 0) return pool[i];
  }
  return pool.find((p) => p.number !== excludeNumber) ?? pool[0];
}

export function mergeMatchPerformancesIntoSeason(
  season: CompetitionSeasonState,
  homeClub: Club,
  awayClub: Club,
  performances?: MatchPlayerPerformance[]
): CompetitionSeasonState {
  if (!performances || performances.length === 0) return season;
  const nextStats: Record<string, SeasonPlayerStatRecord> = { ...(season.playerStats ?? {}) };

  for (const perf of performances) {
    const club = perf.team === 'away' ? awayClub : homeClub;
    const key = buildPlayerKey(club.id, perf.number, perf.name);
    const prev = nextStats[key];
    nextStats[key] = {
      playerKey: key,
      name: perf.name,
      number: perf.number,
      position: perf.position,
      clubId: club.id,
      matches: (prev?.matches ?? 0) + 1,
      goals: (prev?.goals ?? 0) + Math.max(0, perf.goals ?? 0),
      assists: (prev?.assists ?? 0) + Math.max(0, perf.assists ?? 0),
      isRealMatchStat: true,
    };
  }

  return {
    ...season,
    playerStats: nextStats,
  };
}

export function buildCompetitionLeaders(params: {
  comp: Competition;
  season: CompetitionSeasonState;
  source?: 'competition' | 'career' | 'player_career';
  scopeId?: string;
  squadOverridesByClubId?: Record<string, SquadPlayer[]>;
}): CompetitionLeadersScope {
  const { comp, season, source = 'competition', scopeId, squadOverridesByClubId } = params;
  const map = new Map<string, PlayerLeaderEntry>();
  const playedFixtures = season.fixtures.filter((f) => f.played);
  const realRecordedClubs = new Map<string, { goals: number; assists: number; matches: number }>();

  const ensureEntry = (club: Club, player: SquadPlayer, isReal = false): PlayerLeaderEntry => {
    const key = buildPlayerKey(club.id, player.number, player.name);
    const existing = map.get(key);
    if (existing) {
      if (isReal) existing.isRealStat = true;
      return existing;
    }
    const created: PlayerLeaderEntry = {
      playerKey: key,
      name: player.name,
      number: player.number,
      position: player.position,
      clubId: club.id,
      clubName: club.name,
      clubShortName: club.shortName,
      clubPrimaryColor: club.colors.primary,
      competitionId: comp.id,
      competitionName: comp.name,
      competitionShortName: comp.shortName,
      competitionCategory: comp.category,
      competitionCategories: [comp.category],
      matches: 0,
      goals: 0,
      assists: 0,
      contributions: 0,
      goalsPerMatch: 0,
      assistsPerMatch: 0,
      isUserClub: club.id === season.userClubId,
      isRealStat: isReal,
    };
    map.set(key, created);
    return created;
  };

  // 1. Seed any real recorded stats from 3D matches or squad overrides (career)
  if (season.playerStats) {
    for (const rec of Object.values(season.playerStats)) {
      const club = CLUBS_BY_ID[rec.clubId];
      if (!club) continue;
      const entry = ensureEntry(
        club,
        {
          number: rec.number,
          name: rec.name,
          position: rec.position,
          rating: 75,
          pace: 75,
          shooting: 75,
          passing: 75,
          skinTone: '#d19a72',
          hairColor: '#1f1612',
        },
        true
      );
      entry.matches += rec.matches;
      entry.goals += rec.goals;
      entry.assists += rec.assists;
      const clubAcc = realRecordedClubs.get(club.id) ?? { goals: 0, assists: 0, matches: 0 };
      clubAcc.goals += rec.goals;
      clubAcc.assists += rec.assists;
      clubAcc.matches = Math.max(clubAcc.matches, rec.matches);
      realRecordedClubs.set(club.id, clubAcc);
    }
  }

  // Also absorb live Career / PlayerCareer squad seasonStats if provided
  if (squadOverridesByClubId) {
    for (const [clubId, squad] of Object.entries(squadOverridesByClubId)) {
      const club = CLUBS_BY_ID[clubId];
      if (!club) continue;
      let squadHasRealStats = false;
      for (const p of squad) {
        if (!p.seasonStats || (p.seasonStats.matches === 0 && p.seasonStats.goals === 0 && p.seasonStats.assists === 0)) {
          continue;
        }
        squadHasRealStats = true;
        const entry = ensureEntry(club, p, true);
        if (p.seasonStats.goals > entry.goals) entry.goals = p.seasonStats.goals;
        if (p.seasonStats.assists > entry.assists) entry.assists = p.seasonStats.assists;
        if (p.seasonStats.matches > entry.matches) entry.matches = p.seasonStats.matches;
        const acc = realRecordedClubs.get(clubId) ?? { goals: 0, assists: 0, matches: 0 };
        acc.goals = Math.max(acc.goals, entry.goals);
        acc.matches = Math.max(acc.matches, p.seasonStats.matches);
        realRecordedClubs.set(clubId, acc);
      }
      if (squadHasRealStats) {
        let totalRealGoals = 0;
        let maxMatches = 0;
        for (const p of squad) {
          totalRealGoals += p.seasonStats?.goals ?? 0;
          maxMatches = Math.max(maxMatches, p.seasonStats?.matches ?? 0);
        }
        realRecordedClubs.set(clubId, { goals: totalRealGoals, assists: 0, matches: maxMatches });
      }
    }
  }

  // 2. Compute total club goals across played fixtures & deterministically fill unattributed goals/assists
  const clubFixtureGoals = new Map<string, number>();
  const clubFixtureMatches = new Map<string, number>();
  let totalGoals = 0;

  for (const fx of playedFixtures) {
    const hg = Math.max(0, fx.homeGoals ?? 0);
    const ag = Math.max(0, fx.awayGoals ?? 0);
    totalGoals += hg + ag;
    clubFixtureGoals.set(fx.homeId, (clubFixtureGoals.get(fx.homeId) ?? 0) + hg);
    clubFixtureGoals.set(fx.awayId, (clubFixtureGoals.get(fx.awayId) ?? 0) + ag);
    clubFixtureMatches.set(fx.homeId, (clubFixtureMatches.get(fx.homeId) ?? 0) + 1);
    clubFixtureMatches.set(fx.awayId, (clubFixtureMatches.get(fx.awayId) ?? 0) + 1);

    const attributeSide = (clubId: string, goals: number, sideTag: string) => {
      if (goals <= 0) return;
      const club = CLUBS_BY_ID[clubId];
      if (!club) return;
      const overrideSquad = squadOverridesByClubId?.[clubId];
      const squad = overrideSquad && overrideSquad.length > 0 ? overrideSquad : club.squad;
      if (!squad || squad.length === 0) return;

      const recorded = realRecordedClubs.get(clubId);
      const totalForClub = clubFixtureGoals.get(clubId) ?? goals;
      // Skip simulated attribution if real stats already account for this club's goals
      if (recorded && recorded.goals >= totalForClub && recorded.matches > 0) return;

      const goalWeights = squad.map(getGoalWeight);
      const assistWeights = squad.map(getAssistWeight);

      for (let g = 0; g < goals; g++) {
        const seed = deterministicHash(`${comp.id}:${fx.id}:${clubId}:${sideTag}:${g}`);
        const scorer = pickWeightedPlayer(squad, goalWeights, seed);
        if (!scorer) continue;
        const sEntry = ensureEntry(club, scorer, false);
        // Only add simulated goal if we haven't already tracked this club's full goals via real stats
        if (!sEntry.isRealStat || !recorded || recorded.goals < totalForClub) {
          sEntry.goals += 1;
          // ~78% of goals in football have an attributed assist
          if (seed % 100 < 78) {
            const assister = pickWeightedPlayer(squad, assistWeights, seed + 7919, scorer.number);
            if (assister) {
              const aEntry = ensureEntry(club, assister, false);
              aEntry.assists += 1;
            }
          }
        }
      }
    };

    attributeSide(fx.homeId, hg, 'H');
    attributeSide(fx.awayId, ag, 'A');
  }

  // Finalize matches, contributions & averages
  const entries: PlayerLeaderEntry[] = [];
  for (const entry of map.values()) {
    const clubPlayed = clubFixtureMatches.get(entry.clubId) ?? 0;
    if (entry.matches < clubPlayed) entry.matches = clubPlayed;
    if (entry.matches === 0 && (entry.goals > 0 || entry.assists > 0)) {
      entry.matches = Math.max(1, entry.goals);
    }
    entry.contributions = entry.goals + entry.assists;
    const denom = Math.max(1, entry.matches);
    entry.goalsPerMatch = Number((entry.goals / denom).toFixed(2));
    entry.assistsPerMatch = Number((entry.assists / denom).toFixed(2));
    if (entry.goals > 0 || entry.assists > 0) {
      entries.push(entry);
    }
  }

  entries.sort(
    (a, b) =>
      b.goals - a.goals ||
      b.assists - a.assists ||
      b.contributions - a.contributions ||
      a.name.localeCompare(b.name)
  );

  const labelSuffix =
    source === 'career'
      ? ' (Carreira Técnico)'
      : source === 'player_career'
      ? ' (Carreira Jogador)'
      : '';

  return {
    id: scopeId ?? `${source}:${comp.id}`,
    competitionId: comp.id,
    label: `${comp.name}${labelSuffix}`,
    shortLabel: `${comp.shortName}${source === 'career' ? ' · CT' : source === 'player_career' ? ' · CJ' : ''}`,
    category: comp.category,
    filterCategory: classifyCompetitionCategory(comp),
    format: comp.format,
    stateCode: comp.stateCode,
    stateName: comp.stateName,
    region: comp.region,
    source,
    playedMatches: playedFixtures.length,
    totalGoals,
    userClubId: season.userClubId,
    entries,
  };
}

export function combineLeaderScopes(scopes: CompetitionLeadersScope[]): {
  entries: PlayerLeaderEntry[];
  totalGoals: number;
  totalPlayedMatches: number;
  activeCompetitionCount: number;
} {
  const combinedMap = new Map<string, PlayerLeaderEntry>();
  let totalGoals = 0;
  let totalPlayedMatches = 0;
  let activeCompetitionCount = 0;

  for (const scope of scopes) {
    if (scope.playedMatches > 0) activeCompetitionCount++;
    totalGoals += scope.totalGoals;
    totalPlayedMatches += scope.playedMatches;

    for (const e of scope.entries) {
      const existing = combinedMap.get(e.playerKey);
      if (existing) {
        existing.matches += e.matches;
        existing.goals += e.goals;
        existing.assists += e.assists;
        existing.contributions = existing.goals + existing.assists;
        const denom = Math.max(1, existing.matches);
        existing.goalsPerMatch = Number((existing.goals / denom).toFixed(2));
        existing.assistsPerMatch = Number((existing.assists / denom).toFixed(2));
        existing.isRealStat = existing.isRealStat || e.isRealStat;
        existing.isUserClub = existing.isUserClub || e.isUserClub;
        const badgeSet = new Set(existing.competitionBadges ?? [existing.competitionShortName]);
        badgeSet.add(scope.shortLabel);
        existing.competitionBadges = Array.from(badgeSet);
        const catSet = new Set(existing.competitionCategories ?? [existing.competitionCategory]);
        catSet.add(scope.category);
        existing.competitionCategories = Array.from(catSet);
      } else {
        combinedMap.set(e.playerKey, {
          ...e,
          competitionBadges: [scope.shortLabel],
          competitionCategories: [scope.category],
        });
      }
    }
  }

  const entries = Array.from(combinedMap.values()).sort(
    (a, b) =>
      b.goals - a.goals ||
      b.assists - a.assists ||
      b.contributions - a.contributions ||
      a.name.localeCompare(b.name)
  );

  return { entries, totalGoals, totalPlayedMatches, activeCompetitionCount };
}

export function buildAllActiveCompetitionsLeaders(params: {
  seasonStates: Record<string, CompetitionSeasonState>;
  career?: CareerState | null;
  playerCareer?: PlayerCareerState | null;
}): GlobalSeasonLeadersBundle {
  const scopes: CompetitionLeadersScope[] = [];

  for (const [compId, season] of Object.entries(params.seasonStates)) {
    const comp = COMPETITIONS_BY_ID[compId];
    if (!comp) continue;
    scopes.push(
      buildCompetitionLeaders({
        comp,
        season,
        source: 'competition',
        scopeId: `competition:${comp.id}`,
      })
    );
  }

  if (params.career) {
    const club = CLUBS_BY_ID[params.career.clubId];
    const comp = club ? resolveActiveCareerCompetition(params.career, club) : null;
    if (comp) {
      scopes.push(
        buildCompetitionLeaders({
          comp,
          season: params.career.seasonState,
          source: 'career',
          scopeId: `career:${comp.id}`,
          squadOverridesByClubId: { [params.career.clubId]: params.career.squad },
        })
      );
    }
  }

  if (params.playerCareer) {
    const club = CLUBS_BY_ID[params.playerCareer.clubId];
    const comp = club ? resolvePlayerCareerCompetition(params.playerCareer, club) : null;
    if (comp) {
      const pc = params.playerCareer;
      const pAttrs = pc.player.attributes;
      const synthUserPlayer: SquadPlayer = {
        number: pc.player.number,
        name: pc.player.name,
        position: pc.player.position,
        rating: Math.round((pAttrs.shooting + pAttrs.passing + pAttrs.pace) / 3),
        pace: pAttrs.pace,
        shooting: pAttrs.shooting,
        passing: pAttrs.passing,
        skinTone: pc.player.skinTone,
        hairColor: pc.player.hairColor,
        seasonStats: {
          matches: pc.seasonStats.matches,
          goals: pc.seasonStats.goals,
          assists: pc.seasonStats.assists,
          saves: 0,
          tackles: 0,
          passesCompleted: 0,
          passesAttempted: 0,
          shots: 0,
          yellowCards: 0,
          redCards: 0,
          avgRating: pc.seasonStats.avgRating,
        },
      };
      const baseSquad = club?.squad ?? [];
      const mergedSquad = [
        synthUserPlayer,
        ...baseSquad.filter((p) => p.name.toLowerCase() !== pc.player.name.toLowerCase()),
      ];
      scopes.push(
        buildCompetitionLeaders({
          comp,
          season: pc.seasonState,
          source: 'player_career',
          scopeId: `player_career:${comp.id}`,
          squadOverridesByClubId: { [pc.clubId]: mergedSquad },
        })
      );
    }
  }

  // Sort scopes: those with matches played first, descending by total goals
  scopes.sort((a, b) => b.totalGoals - a.totalGoals || b.playedMatches - a.playedMatches || a.label.localeCompare(b.label));

  // Combine entries across all active scopes & compute category summaries
  const {
    entries: combinedEntries,
    totalGoals: totalGoalsAcrossActive,
    totalPlayedMatches,
    activeCompetitionCount,
  } = combineLeaderScopes(scopes);

  const emptySummary = (): CategoryScopeSummary => ({
    scopes: 0,
    activeScopes: 0,
    goals: 0,
    matches: 0,
  });

  const categoryCounts: Record<LeaderCategoryFilter, CategoryScopeSummary> = {
    all: {
      scopes: scopes.length,
      activeScopes: activeCompetitionCount,
      goals: totalGoalsAcrossActive,
      matches: totalPlayedMatches,
    },
    estadual: emptySummary(),
    brasileirao: emptySummary(),
    internacional: emptySummary(),
  };

  for (const sc of scopes) {
    const bucket = categoryCounts[sc.filterCategory];
    bucket.scopes += 1;
    if (sc.playedMatches > 0) bucket.activeScopes += 1;
    bucket.goals += sc.totalGoals;
    bucket.matches += sc.playedMatches;
  }

  return {
    scopes,
    combinedEntries,
    totalGoalsAcrossActive,
    totalPlayedMatches,
    activeCompetitionCount,
    categoryCounts,
  };
}

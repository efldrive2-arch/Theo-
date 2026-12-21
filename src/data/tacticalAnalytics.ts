import { CLUBS_BY_ID } from './brazilianFootball';
import { FORMATIONS, autoArrangeBestLineup, getPositionFitInfo } from './careerUtils';
import {
  Club,
  Competition,
  CompetitionSeasonState,
  Fixture,
  FormationId,
  PassingStyle,
  SquadPlayer,
  TacticalMentality,
  TeamTactics,
} from '../types/football';

export interface SectorAnalysis {
  id: 'ATA' | 'MEI' | 'DEF' | 'GOL';
  label: string;
  playerCount: number;
  avgOvr: number;
  avgForm: number;
  goals: number;
  assists: number;
  tackles: number;
  saves: number;
  keyMetricLabel: string;
  keyMetricValue: number;
}

export interface SquadAlert {
  id: string;
  severity: 'warn' | 'info' | 'opportunity';
  title: string;
  detail: string;
  player?: SquadPlayer;
}

export interface BenchChallenger {
  starter: SquadPlayer;
  starterSlot: string;
  challenger: SquadPlayer;
  scoreDiff: number;
  reason: string;
}

export interface SquadPerformanceReport {
  hasMatchSample: boolean;
  matchesRecorded: number;
  totalGoals: number;
  totalAssists: number;
  totalShots: number;
  totalTackles: number;
  totalSaves: number;
  totalYellowCards: number;
  totalRedCards: number;
  passAccuracyPct: number;
  shotConversionPct: number;
  avgTeamForm: number;
  avgStartingOvr: number;
  avgPace: number;
  avgPassing: number;
  avgDefending: number;
  sectors: SectorAnalysis[];
  topScorer: SquadPlayer | null;
  topPlaymaker: SquadPlayer | null;
  defensiveAnchor: SquadPlayer | null;
  highestRated: SquadPlayer | null;
  alerts: SquadAlert[];
  benchChallengers: BenchChallenger[];
}

export interface OpponentScoutReport {
  opponent: Club;
  isHome: boolean;
  venueName: string;
  round: number;
  rank: number;
  totalTeams: number;
  points: number;
  played: number;
  gf: number;
  ga: number;
  recentForm: ('V' | 'E' | 'D')[];
  userSectors: { att: number; mid: number; def: number; ovr: number };
  oppSectors: { att: number; mid: number; def: number; ovr: number };
  deltas: {
    attVsDef: number;
    midVsMid: number;
    defVsAtt: number;
    ovrDiff: number;
  };
  threatTag: string;
  scoutSummary: string;
}

export interface FormationEvaluation {
  formation: FormationId;
  styleTag: string;
  squadFitScore: number; // 0..100
  matchupScore: number; // 0..100
  compositeScore: number; // 0..100
  projectedXIovr: number;
  naturalSlots: number;
  adaptedSlots: number;
  improvisedSlots: number;
  projectedWinProb: number; // %
  suggestedTactics: TeamTactics;
  pros: string[];
  cons: string[];
}

export interface TacticalRecommendation {
  isAlreadyOptimal: boolean;
  currentFormation: FormationId;
  recommendedFormation: FormationId;
  currentEval: FormationEvaluation;
  recommendedEval: FormationEvaluation;
  scoreDelta: number;
  winProbDelta: number;
  reasons: string[];
  tacticalAdjustments: {
    label: string;
    from: string;
    to: string;
    changed: boolean;
  }[];
}

export interface CareerTacticalAnalytics {
  squadReport: SquadPerformanceReport;
  opponentScout: OpponentScoutReport | null;
  leagueAvgOvr: number;
  formations: FormationEvaluation[];
  recommendation: TacticalRecommendation;
}

const ALL_FORMATIONS: FormationId[] = ['4-3-3', '4-4-2', '4-2-3-1', '3-5-2', '5-3-2'];

const MENTALITY_LABELS: Record<TacticalMentality, string> = {
  defensive: 'Retranca / Segura',
  balanced: 'Equilibrada',
  attacking: 'Ofensiva',
  high_press: 'Pressão Total',
};

const PASSING_LABELS: Record<PassingStyle, string> = {
  short: 'Toque Curto',
  mixed: 'Equilibrado',
  direct: 'Ligação Direta',
};

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function avg(nums: number[], fallback = 70): number {
  if (!nums.length) return fallback;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

function getEffectiveFormScore(p: SquadPlayer): number {
  const s = p.seasonStats;
  const formBonus = s && s.matches > 0 ? (s.avgRating - 6.5) * 4.2 : 0;
  const injuryPenalty = (p.injuredMatches ?? 0) > 0 ? 12 : 0;
  return p.rating + formBonus - injuryPenalty;
}

function computeUserSectorRatings(
  club: Club,
  squad: SquadPlayer[]
): { att: number; mid: number; def: number; ovr: number } {
  if (!squad.length) return { ...club.rating };

  const top11 = [...squad].sort((a, b) => b.rating - a.rating).slice(0, 11);
  const attPlayers = squad.filter((p) => p.position === 'ATA');
  const midPlayers = squad.filter((p) => p.position === 'MEI' || p.position === 'VOL');
  const defPlayers = squad.filter(
    (p) => p.position === 'ZAG' || p.position === 'LD' || p.position === 'LE' || p.position === 'GOL'
  );

  const att = Math.round(
    avg(
      attPlayers.sort((a, b) => b.rating - a.rating).slice(0, 3).map((p) => p.rating),
      club.rating.att
    )
  );
  const mid = Math.round(
    avg(
      midPlayers.sort((a, b) => b.rating - a.rating).slice(0, 4).map((p) => p.rating),
      club.rating.mid
    )
  );
  const def = Math.round(
    avg(
      defPlayers.sort((a, b) => b.rating - a.rating).slice(0, 5).map((p) => p.rating),
      club.rating.def
    )
  );
  const ovr = Math.round(avg(top11.map((p) => p.rating), club.rating.ovr));

  return { att, mid, def, ovr };
}

export function buildSquadPerformanceReport(
  squad: SquadPlayer[],
  currentFormation: FormationId
): SquadPerformanceReport {
  const starters = squad.slice(0, 11);
  const bench = squad.slice(11);

  let maxMatches = 0;
  let totalGoals = 0;
  let totalAssists = 0;
  let totalShots = 0;
  let totalTackles = 0;
  let totalSaves = 0;
  let totalPassesCompleted = 0;
  let totalPassesAttempted = 0;
  let totalYellowCards = 0;
  let totalRedCards = 0;
  let weightedFormSum = 0;
  let weightedMatchesSum = 0;

  squad.forEach((p) => {
    const s = p.seasonStats;
    if (!s) return;
    maxMatches = Math.max(maxMatches, s.matches);
    totalGoals += s.goals;
    totalAssists += s.assists;
    totalShots += s.shots;
    totalTackles += s.tackles;
    totalSaves += s.saves;
    totalPassesCompleted += s.passesCompleted;
    totalPassesAttempted += s.passesAttempted;
    totalYellowCards += s.yellowCards;
    totalRedCards += s.redCards;
    if (s.matches > 0) {
      weightedFormSum += s.avgRating * s.matches;
      weightedMatchesSum += s.matches;
    }
  });

  const hasMatchSample = weightedMatchesSum > 0;
  const avgPassing = Math.round(avg(starters.map((p) => p.passing), 72));
  const avgShooting = Math.round(avg(starters.map((p) => p.shooting), 68));
  const avgPace = Math.round(avg(starters.map((p) => p.pace), 74));
  const avgDefending = Math.round(
    avg(starters.map((p) => p.defending ?? Math.max(45, p.rating - 10)), 68)
  );
  const avgStartingOvr = Math.round(avg(starters.map((p) => p.rating), 72));

  const passAccuracyPct =
    totalPassesAttempted > 0
      ? Math.round((totalPassesCompleted / totalPassesAttempted) * 100)
      : clamp(Math.round(avgPassing * 0.96 + 7), 65, 92);

  const shotConversionPct =
    totalShots > 0
      ? Math.round((totalGoals / totalShots) * 100)
      : clamp(Math.round(avgShooting * 0.23), 10, 28);

  const avgTeamForm = hasMatchSample
    ? Math.round((weightedFormSum / weightedMatchesSum) * 10) / 10
    : Math.round((6.3 + (avgStartingOvr - 68) * 0.03) * 10) / 10;

  const buildSector = (
    id: SectorAnalysis['id'],
    label: string,
    filterFn: (p: SquadPlayer) => boolean,
    keyMetricLabel: string,
    keyMetricFn: (p: SquadPlayer) => number
  ): SectorAnalysis => {
    const members = squad.filter(filterFn);
    const matchesMembers = members.filter((p) => (p.seasonStats?.matches ?? 0) > 0);
    const avgForm = matchesMembers.length
      ? Math.round(avg(matchesMembers.map((p) => p.seasonStats?.avgRating ?? 6.5)) * 10) / 10
      : Math.round(avg(members.map(() => avgTeamForm), 6.5) * 10) / 10;
    return {
      id,
      label,
      playerCount: members.length,
      avgOvr: Math.round(avg(members.map((p) => p.rating), 70)),
      avgForm,
      goals: members.reduce((sum, p) => sum + (p.seasonStats?.goals ?? 0), 0),
      assists: members.reduce((sum, p) => sum + (p.seasonStats?.assists ?? 0), 0),
      tackles: members.reduce((sum, p) => sum + (p.seasonStats?.tackles ?? 0), 0),
      saves: members.reduce((sum, p) => sum + (p.seasonStats?.saves ?? 0), 0),
      keyMetricLabel,
      keyMetricValue: Math.round(avg(members.map(keyMetricFn), 70)),
    };
  };

  const sectors: SectorAnalysis[] = [
    buildSector(
      'ATA',
      'Ataque',
      (p) => p.position === 'ATA',
      'Finalização Média',
      (p) => Math.round((p.shooting + p.pace) / 2)
    ),
    buildSector(
      'MEI',
      'Meio-Campo',
      (p) => p.position === 'MEI' || p.position === 'VOL',
      'Criação & Passe',
      (p) => Math.round((p.passing + (p.dribbling ?? p.passing)) / 2)
    ),
    buildSector(
      'DEF',
      'Defesa',
      (p) => p.position === 'ZAG' || p.position === 'LD' || p.position === 'LE',
      'Marcação & Físico',
      (p) => Math.round(((p.defending ?? p.rating) + (p.physical ?? p.rating)) / 2)
    ),
    buildSector(
      'GOL',
      'Goleiros',
      (p) => p.position === 'GOL',
      'Segurança (OVR)',
      (p) => p.rating
    ),
  ];

  const byMetric = (fn: (p: SquadPlayer) => number): SquadPlayer | null => {
    if (!squad.length) return null;
    return [...squad].sort((a, b) => fn(b) - fn(a))[0] ?? null;
  };

  const topScorer = byMetric(
    (p) => (p.seasonStats?.goals ?? 0) * 100 + p.shooting * 0.5 + (p.position === 'ATA' ? 20 : 0)
  );
  const topPlaymaker = byMetric(
    (p) => (p.seasonStats?.assists ?? 0) * 100 + p.passing * 0.6 + (p.position === 'MEI' ? 18 : 0)
  );
  const defensiveAnchor = byMetric(
    (p) =>
      (p.seasonStats?.tackles ?? 0) * 20 +
      (p.defending ?? p.rating - 10) +
      (p.position === 'ZAG' || p.position === 'VOL' ? 15 : 0)
  );
  const highestRated = byMetric((p) => getEffectiveFormScore(p));

  const alerts: SquadAlert[] = [];
  const slots = FORMATIONS[currentFormation];

  starters.forEach((p, idx) => {
    const slot = slots[idx];
    if (slot) {
      const fit = getPositionFitInfo(p.position, slot.label);
      if (fit.label === 'Improvisado') {
        alerts.push({
          id: `fit-${p.id ?? idx}`,
          severity: 'warn',
          title: `${p.name} improvisado em ${slot.label}`,
          detail: `Atuando como ${p.position} na função de ${slot.label} (-${fit.penalty} OVR efetivo).`,
          player: p,
        });
      }
    }
    if ((p.injuredMatches ?? 0) > 0) {
      alerts.push({
        id: `inj-${p.id ?? idx}`,
        severity: 'warn',
        title: `${p.name} no DM (${p.injuredMatches}j)`,
        detail: 'Titular lesionado — considere escalar um substituto imediato.',
        player: p,
      });
    } else if ((p.seasonStats?.yellowCards ?? 0) >= 2) {
      alerts.push({
        id: `card-${p.id ?? idx}`,
        severity: 'warn',
        title: `${p.name} pendurado (${p.seasonStats?.yellowCards} CA)`,
        detail: 'Risco disciplinar alto; ative troca preventiva por amarelo.',
        player: p,
      });
    } else if ((p.seasonStats?.matches ?? 0) >= 2 && (p.seasonStats?.avgRating ?? 6.5) < 6.2) {
      alerts.push({
        id: `form-${p.id ?? idx}`,
        severity: 'info',
        title: `Queda de rendimento: ${p.name}`,
        detail: `Nota média ${(p.seasonStats?.avgRating ?? 6.5).toFixed(1)} nos últimos ${p.seasonStats?.matches} jogos.`,
        player: p,
      });
    }
  });

  // Bench challengers outperforming current starters
  const benchChallengers: BenchChallenger[] = [];
  starters.forEach((starter, idx) => {
    const slot = slots[idx];
    if (!slot) return;
    const starterFit = getPositionFitInfo(starter.position, slot.label);
    const starterScore = getEffectiveFormScore(starter) - starterFit.penalty * 1.4;

    const bestBench = bench
      .filter((b) => (b.injuredMatches ?? 0) === 0)
      .map((candidate) => {
        const fit = getPositionFitInfo(candidate.position, slot.label);
        const candScore = getEffectiveFormScore(candidate) - fit.penalty * 1.4;
        return { candidate, fit, candScore };
      })
      .sort((a, b) => b.candScore - a.candScore)[0];

    if (bestBench && bestBench.candScore - starterScore >= 1.5 && bestBench.fit.penalty <= starterFit.penalty) {
      const diff = Math.round((bestBench.candScore - starterScore) * 10) / 10;
      const reason =
        bestBench.fit.penalty < starterFit.penalty
          ? `Encaixe natural em ${slot.label} vs ${starterFit.label.toLowerCase()} do titular`
          : (bestBench.candidate.seasonStats?.avgRating ?? 6.5) >
            (starter.seasonStats?.avgRating ?? 6.5) + 0.3
          ? `Melhor fase técnica (${(bestBench.candidate.seasonStats?.avgRating ?? 6.5).toFixed(1)} vs ${(
              starter.seasonStats?.avgRating ?? 6.5
            ).toFixed(1)})`
          : `Superioridade técnica (${bestBench.candidate.rating} vs ${starter.rating} OVR)`;
      benchChallengers.push({
        starter,
        starterSlot: slot.label,
        challenger: bestBench.candidate,
        scoreDiff: diff,
        reason,
      });
    }
  });

  benchChallengers.sort((a, b) => b.scoreDiff - a.scoreDiff);

  if (benchChallengers.length > 0) {
    const top = benchChallengers[0];
    alerts.push({
      id: `bench-${top.challenger.id ?? top.challenger.name}`,
      severity: 'opportunity',
      title: `Oportunidade no banco: ${top.challenger.name}`,
      detail: `${top.reason} na vaga de ${top.starter.name} (${top.starterSlot}).`,
      player: top.challenger,
    });
  }

  return {
    hasMatchSample,
    matchesRecorded: maxMatches,
    totalGoals,
    totalAssists,
    totalShots,
    totalTackles,
    totalSaves,
    totalYellowCards,
    totalRedCards,
    passAccuracyPct,
    shotConversionPct,
    avgTeamForm,
    avgStartingOvr,
    avgPace,
    avgPassing,
    avgDefending,
    sectors,
    topScorer,
    topPlaymaker,
    defensiveAnchor,
    highestRated,
    alerts: alerts.slice(0, 6),
    benchChallengers: benchChallengers.slice(0, 4),
  };
}

export function buildOpponentScout(
  club: Club,
  squad: SquadPlayer[],
  seasonState: CompetitionSeasonState,
  nextFixture: Fixture | null
): { scout: OpponentScoutReport | null; leagueAvgOvr: number } {
  const standingOvrs = seasonState.standings
    .map((s) => CLUBS_BY_ID[s.clubId]?.rating.ovr)
    .filter((v): v is number => typeof v === 'number');
  const leagueAvgOvr = Math.round(avg(standingOvrs, 72));

  if (!nextFixture) {
    return { scout: null, leagueAvgOvr };
  }

  const isHome = nextFixture.homeId === club.id;
  const oppId = isHome ? nextFixture.awayId : nextFixture.homeId;
  const opponent = CLUBS_BY_ID[oppId];
  if (!opponent) return { scout: null, leagueAvgOvr };

  const rankIdx = seasonState.standings.findIndex((s) => s.clubId === oppId);
  const rank = rankIdx >= 0 ? rankIdx + 1 : 1;
  const oppRow = rankIdx >= 0 ? seasonState.standings[rankIdx] : undefined;

  const userSectors = computeUserSectorRatings(club, squad);
  const oppSectors = { ...opponent.rating };
  const deltas = {
    attVsDef: userSectors.att - oppSectors.def,
    midVsMid: userSectors.mid - oppSectors.mid,
    defVsAtt: userSectors.def - oppSectors.att,
    ovrDiff: userSectors.ovr - oppSectors.ovr,
  };

  let threatTag = 'Confronto Equilibrado';
  let scoutSummary = `Duelo parelho contra ${opponent.shortName}. A batalha no meio-campo (${userSectors.mid} vs ${oppSectors.mid}) definirá o controle do ritmo.`;

  if (deltas.defVsAtt <= -3) {
    threatTag = 'Ataque Adversário Letal';
    scoutSummary = `${opponent.shortName} tem setor ofensivo forte (${oppSectors.att}) diante da nossa linha defensiva (${userSectors.def}). Compactação e proteção pelos lados são prioridade.`;
  } else if (deltas.attVsDef >= 3 && isHome) {
    threatTag = 'Vantagem Ofensiva em Casa';
    scoutSummary = `Nosso ataque (${userSectors.att}) supera a defesa do ${opponent.shortName} (${oppSectors.def}) com apoio da torcida em ${club.stadium}. Bom cenário para pressionar.`;
  } else if (deltas.ovrDiff <= -4) {
    threatTag = 'Adversário Favorito';
    scoutSummary = `${opponent.shortName} apresenta OVR superior (${oppSectors.ovr} vs ${userSectors.ovr}). Transições rápidas e bloco médio/baixo maximizam nossa eficiência.`;
  } else if (deltas.ovrDiff >= 4) {
    threatTag = 'Superioridade Técnica';
    scoutSummary = `Temos vantagem técnica geral (+${deltas.ovrDiff} OVR). Posse dominante e amplitude ofensiva tendem a sufocar o ${opponent.shortName}.`;
  } else if (deltas.midVsMid >= 3) {
    threatTag = 'Domínio no Meio-Campo';
    scoutSummary = `Nosso meio-campo (${userSectors.mid}) supera o setor rival (${oppSectors.mid}). Formações com superioridade central potencializam a posse.`;
  }

  return {
    leagueAvgOvr,
    scout: {
      opponent,
      isHome,
      venueName: isHome ? club.stadium : opponent.stadium,
      round: nextFixture.round,
      rank,
      totalTeams: seasonState.standings.length || 12,
      points: oppRow?.points ?? 0,
      played: oppRow?.played ?? 0,
      gf: oppRow?.gf ?? 0,
      ga: oppRow?.ga ?? 0,
      recentForm: oppRow?.form ?? [],
      userSectors,
      oppSectors,
      deltas,
      threatTag,
      scoutSummary,
    },
  };
}

function evaluateSingleFormation(
  formation: FormationId,
  squad: SquadPlayer[],
  squadReport: SquadPerformanceReport,
  scout: OpponentScoutReport | null,
  leagueAvgOvr: number,
  baseTactics: TeamTactics
): FormationEvaluation {
  const arranged = autoArrangeBestLineup(squad, formation);
  const xi = arranged.slice(0, 11);
  const slots = FORMATIONS[formation];

  let naturalSlots = 0;
  let adaptedSlots = 0;
  let improvisedSlots = 0;
  let penaltySum = 0;

  xi.forEach((p, idx) => {
    const slot = slots[idx];
    if (!slot) return;
    const fit = getPositionFitInfo(p.position, slot.label);
    penaltySum += fit.penalty;
    if (fit.label === 'Natural') naturalSlots++;
    else if (fit.label === 'Adaptado') adaptedSlots++;
    else improvisedSlots++;
  });

  const projectedXIovr = Math.round(avg(xi.map((p) => p.rating), squadReport.avgStartingOvr));
  const avgXiForm = avg(
    xi.map((p) => (p.seasonStats?.matches ? p.seasonStats.avgRating : 6.5)),
    6.5
  );

  // Squad fit score (0..100)
  const fitRatioBonus = (naturalSlots * 3.1 + adaptedSlots * 1.1 - improvisedSlots * 5.5);
  const ovrFactor = (projectedXIovr - 65) * 1.4;
  const formFactor = (avgXiForm - 6.5) * 8;
  let squadFitScore = 54 + fitRatioBonus + ovrFactor + formFactor - penaltySum * 0.65;

  // Attribute alignment per formation
  const ataCount = squad.filter((p) => p.position === 'ATA' && (p.injuredMatches ?? 0) === 0).length;
  const midCount = squad.filter(
    (p) => (p.position === 'MEI' || p.position === 'VOL') && (p.injuredMatches ?? 0) === 0
  ).length;
  const zagCount = squad.filter((p) => p.position === 'ZAG' && (p.injuredMatches ?? 0) === 0).length;

  const pros: string[] = [];
  const cons: string[] = [];

  if (formation === '4-3-3') {
    if (squadReport.avgPace >= 75) {
      squadFitScore += 4;
      pros.push(`Velocidade alta (${squadReport.avgPace}) potencializa os pontas.`);
    }
    if (ataCount >= 3) pros.push(`${ataCount} atacantes disponíveis garantem amplitude.`);
    else cons.push('Poucos atacantes de ofício para o trio ofensivo.');
  } else if (formation === '4-4-2') {
    if (ataCount >= 2 && midCount >= 4) {
      squadFitScore += 3.5;
      pros.push('Duas linhas de 4 equilibradas com dupla de ataque.');
    }
    if (squadReport.shotConversionPct >= 18) {
      squadFitScore += 2;
      pros.push('Boa conversão de finalizações favorece jogo com dois atacantes.');
    }
  } else if (formation === '4-2-3-1') {
    if (midCount >= 4) {
      squadFitScore += 4.5;
      pros.push(`Meio-campo povoado (${midCount} meias/volantes) dá controle e proteção.`);
    }
    if (squadReport.passAccuracyPct >= 78) {
      squadFitScore += 2;
      pros.push(`Precisão de passe (${squadReport.passAccuracyPct}%) sustenta posse entrelinhas.`);
    }
  } else if (formation === '3-5-2') {
    if (zagCount >= 3 && midCount >= 4) {
      squadFitScore += 4;
      pros.push('Três zagueiros liberam alas e criam superioridade no meio.');
    } else if (zagCount < 3) {
      squadFitScore -= 6;
      cons.push('Elenco tem menos de 3 zagueiros de origem.');
    }
  } else if (formation === '5-3-2') {
    if (zagCount >= 3) {
      squadFitScore += 3;
      pros.push('Linha de 5 oferece máxima proteção contra ataques fortes.');
    } else {
      squadFitScore -= 7;
      cons.push('Falta profundidade de zagueiros para linha de 5.');
    }
  }

  if (naturalSlots >= 9) {
    pros.push(`${naturalSlots}/11 titulares em posição natural.`);
  }
  if (improvisedSlots >= 2) {
    cons.push(`${improvisedSlots} jogadores precisariam atuar improvisados.`);
  }

  // Opponent Matchup Score + Optimal tactical sliders for this formation & matchup
  let matchupScore = 64;
  let suggestedMentality: TacticalMentality = 'balanced';
  let suggestedPassing: PassingStyle = 'mixed';
  let suggestedPressing = 62;
  let suggestedLineHeight = 56;
  let styleTag = 'Equilíbrio Tático';

  const ovrDiff = scout ? scout.deltas.ovrDiff : projectedXIovr - leagueAvgOvr;
  const attVsDef = scout ? scout.deltas.attVsDef : 0;
  const defVsAtt = scout ? scout.deltas.defVsAtt : 0;
  const midVsMid = scout ? scout.deltas.midVsMid : 0;
  const isHome = scout ? scout.isHome : true;

  if (scout) {
    // Adjust matchup score per formation against opponent profile
    if (formation === '5-3-2') {
      styleTag = 'Bloco Baixo & Contra-Ataque';
      if (defVsAtt <= -2 || (!isHome && ovrDiff <= -2)) {
        matchupScore += 14;
        pros.push(`Neutraliza o ataque de ${scout.opponent.shortName} (ATA ${scout.oppSectors.att}).`);
      } else if (isHome && ovrDiff >= 3) {
        matchupScore -= 6;
        cons.push('Conservador demais atuando em casa como favorito.');
      }
      suggestedMentality = defVsAtt <= -3 ? 'defensive' : 'balanced';
      suggestedPassing = 'direct';
      suggestedPressing = 42;
      suggestedLineHeight = 36;
    } else if (formation === '4-2-3-1') {
      styleTag = 'Controle & Dupla Volância';
      if (midVsMid >= 0 || defVsAtt <= -1) {
        matchupScore += 10;
        pros.push('Dupla de volantes protege a zaga sem abrir mão da armação.');
      }
      if (!isHome) matchupScore += 4;
      suggestedMentality = ovrDiff >= 3 && isHome ? 'attacking' : 'balanced';
      suggestedPassing = squadReport.passAccuracyPct >= 78 ? 'short' : 'mixed';
      suggestedPressing = ovrDiff >= 2 ? 66 : 56;
      suggestedLineHeight = ovrDiff >= 2 ? 60 : 50;
    } else if (formation === '4-3-3') {
      styleTag = 'Amplitude & Pressão Alta';
      if ((isHome && ovrDiff >= 0) || attVsDef >= 2) {
        matchupScore += 13;
        pros.push(`Pressiona os flancos da defesa de ${scout.opponent.shortName} (DEF ${scout.oppSectors.def}).`);
      } else if (defVsAtt <= -4 && !isHome) {
        matchupScore -= 6;
        cons.push('Pode deixar espaços nas costas dos laterais fora de casa.');
      }
      suggestedMentality = ovrDiff >= 3 && isHome ? 'high_press' : 'attacking';
      suggestedPassing = squadReport.avgPace >= 76 ? 'mixed' : 'short';
      suggestedPressing = ovrDiff >= 2 ? 78 : 66;
      suggestedLineHeight = ovrDiff >= 2 ? 70 : 60;
    } else if (formation === '3-5-2') {
      styleTag = 'Superioridade Central';
      if (midVsMid <= 1 && attVsDef >= 0) {
        matchupScore += 10;
        pros.push('Ganha o meio-campo com 5 peças e mantém 2 atacantes na área.');
      }
      suggestedMentality = isHome ? 'attacking' : 'balanced';
      suggestedPassing = 'short';
      suggestedPressing = 68;
      suggestedLineHeight = 62;
    } else if (formation === '4-4-2') {
      styleTag = 'Transição Clássica';
      matchupScore += 7 + (Math.abs(ovrDiff) <= 3 ? 4 : 0);
      pros.push('Compactação sólida entre linhas para transições rápidas.');
      suggestedMentality = isHome && ovrDiff >= 2 ? 'attacking' : 'balanced';
      suggestedPassing = squadReport.avgPace >= 75 ? 'direct' : 'mixed';
      suggestedPressing = 58;
      suggestedLineHeight = 52;
    }

    matchupScore += ovrDiff * 2.1 + (isHome ? 4 : -2);
  } else {
    // Season complete / generic benchmark
    if (formation === '4-3-3') styleTag = 'Amplitude & Pressão';
    if (formation === '4-4-2') styleTag = 'Transição Clássica';
    if (formation === '4-2-3-1') styleTag = 'Controle de Posse';
    if (formation === '3-5-2') styleTag = 'Domínio Central';
    if (formation === '5-3-2') styleTag = 'Solidez Defensiva';
    matchupScore += (projectedXIovr - leagueAvgOvr) * 2.2;
    suggestedMentality = projectedXIovr >= leagueAvgOvr + 2 ? 'attacking' : 'balanced';
    suggestedPassing = squadReport.passAccuracyPct >= 78 ? 'short' : 'mixed';
    suggestedPressing = projectedXIovr >= leagueAvgOvr + 2 ? 70 : 58;
    suggestedLineHeight = projectedXIovr >= leagueAvgOvr + 2 ? 64 : 52;
  }

  squadFitScore = clamp(Math.round(squadFitScore), 35, 99);
  matchupScore = clamp(Math.round(matchupScore), 35, 99);
  const compositeScore = Math.round(squadFitScore * 0.55 + matchupScore * 0.45);

  const rawWinProb =
    42 +
    ovrDiff * 4.2 +
    (isHome ? 6 : -3) +
    (compositeScore - 70) * 0.45;
  const projectedWinProb = clamp(Math.round(rawWinProb), 14, 86);

  return {
    formation,
    styleTag,
    squadFitScore,
    matchupScore,
    compositeScore,
    projectedXIovr,
    naturalSlots,
    adaptedSlots,
    improvisedSlots,
    projectedWinProb,
    suggestedTactics: {
      formation,
      mentality: suggestedMentality,
      passingStyle: suggestedPassing,
      pressing: suggestedPressing,
      lineHeight: suggestedLineHeight,
      substitutionPlan: baseTactics.substitutionPlan,
    },
    pros: pros.slice(0, 3),
    cons: cons.slice(0, 2),
  };
}

export function analyzeCareerTactics(params: {
  club: Club;
  squad: SquadPlayer[];
  tactics: TeamTactics;
  seasonState: CompetitionSeasonState;
  nextFixture: Fixture | null;
  competition?: Competition | null;
}): CareerTacticalAnalytics {
  const { club, squad, tactics, seasonState, nextFixture } = params;
  const squadReport = buildSquadPerformanceReport(squad, tactics.formation);
  const { scout, leagueAvgOvr } = buildOpponentScout(club, squad, seasonState, nextFixture);

  const formations = ALL_FORMATIONS.map((f) =>
    evaluateSingleFormation(f, squad, squadReport, scout, leagueAvgOvr, tactics)
  ).sort((a, b) => b.compositeScore - a.compositeScore);

  const recommendedEval = formations[0];
  const currentEval =
    formations.find((f) => f.formation === tactics.formation) ?? formations[0];

  const scoreDelta = recommendedEval.compositeScore - currentEval.compositeScore;
  const winProbDelta = recommendedEval.projectedWinProb - currentEval.projectedWinProb;

  const tacticalAdjustments: TacticalRecommendation['tacticalAdjustments'] = [
    {
      label: 'Formação',
      from: tactics.formation,
      to: recommendedEval.suggestedTactics.formation,
      changed: tactics.formation !== recommendedEval.suggestedTactics.formation,
    },
    {
      label: 'Postura',
      from: MENTALITY_LABELS[tactics.mentality],
      to: MENTALITY_LABELS[recommendedEval.suggestedTactics.mentality],
      changed: tactics.mentality !== recommendedEval.suggestedTactics.mentality,
    },
    {
      label: 'Passe',
      from: PASSING_LABELS[tactics.passingStyle],
      to: PASSING_LABELS[recommendedEval.suggestedTactics.passingStyle],
      changed: tactics.passingStyle !== recommendedEval.suggestedTactics.passingStyle,
    },
    {
      label: 'Pressão / Linha',
      from: `${tactics.pressing}% / ${tactics.lineHeight}%`,
      to: `${recommendedEval.suggestedTactics.pressing}% / ${recommendedEval.suggestedTactics.lineHeight}%`,
      changed:
        Math.abs(tactics.pressing - recommendedEval.suggestedTactics.pressing) >= 8 ||
        Math.abs(tactics.lineHeight - recommendedEval.suggestedTactics.lineHeight) >= 8,
    },
  ];

  const anyChangeNeeded = tacticalAdjustments.some((a) => a.changed);
  const isAlreadyOptimal =
    !anyChangeNeeded && currentEval.formation === recommendedEval.formation;

  const reasons: string[] = [];
  if (recommendedEval.formation !== currentEval.formation) {
    reasons.push(
      `O esquema ${recommendedEval.formation} alcança ${recommendedEval.compositeScore} pts de eficiência contra ${currentEval.compositeScore} pts do ${currentEval.formation} atual.`
    );
  } else {
    reasons.push(
      `Seu esquema atual (${currentEval.formation}) já apresenta o melhor encaixe geral (${currentEval.compositeScore} pts) para o elenco.`
    );
  }
  recommendedEval.pros.forEach((p) => reasons.push(p));
  if (squadReport.benchChallengers[0]) {
    const ch = squadReport.benchChallengers[0];
    reasons.push(
      `Banco pede passagem: ${ch.challenger.name} pode assumir a vaga de ${ch.starter.name} (${ch.starterSlot}).`
    );
  }

  return {
    squadReport,
    opponentScout: scout,
    leagueAvgOvr,
    formations,
    recommendation: {
      isAlreadyOptimal,
      currentFormation: tactics.formation,
      recommendedFormation: recommendedEval.formation,
      currentEval,
      recommendedEval,
      scoreDelta,
      winProbDelta,
      reasons: reasons.slice(0, 4),
      tacticalAdjustments,
    },
  };
}

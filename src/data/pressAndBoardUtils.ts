import { CLUBS, CLUBS_BY_ID } from './brazilianFootball';
import { areRivalClubs } from './careerUtils';
import { STATE_TERRITORIES_LORE } from './stateTerritoriesLore';
import {
  CareerNewsItem,
  CareerState,
  Club,
  Competition,
  CompetitionSeasonState,
  InstaBallPost,
  MatchPlayerPerformance,
  MatchStats,
  PlayerCareerState,
  PressBoardLogEntry,
  PressBoardRoomType,
  PressBoardTiming,
  TeamTactics,
} from '../types/football';

export type RivalryIntensity = 'historica' | 'alta' | 'moderada' | 'nenhuma';

export interface RivalryContext {
  isRivalry: boolean;
  derbyName: string;
  intensity: RivalryIntensity;
  intensityLabel: string;
  establishedYear?: number;
  epicenterStadium?: string;
  city?: string;
  lore?: string;
}

export interface TacticalInsightChip {
  label: string;
  value: string;
  tone: 'positive' | 'warning' | 'neutral';
}

export type PressQuestionCategory =
  | 'resultado'
  | 'rivalidade'
  | 'tatica'
  | 'destaque'
  | 'diretoria';

export interface DecisiveMatchEvaluation {
  isDecisive: boolean;
  reasons: string[];
  importanceLabel: string;
  rivalry: RivalryContext;
}

export interface PressBoardChoice {
  id: string;
  label: string;
  quote: string;
  tone: 'positivo' | 'equilibrado' | 'firme' | 'audacioso';
  moraleDelta: number;
  chemistryDelta: number;
  boardDelta: number;
  fanDelta: number;
  pressTension?: boolean;
  offerWinBonus?: boolean;
  reactionNote: string;
  headline: string;
}

export interface PressBoardQuestion {
  id: string;
  room: PressBoardRoomType;
  category?: PressQuestionCategory;
  contextTag?: string;
  speakerName: string;
  speakerRole: string;
  prompt: string;
  choices: PressBoardChoice[];
}

export interface PressBoardSessionPayload {
  timing: PressBoardTiming;
  club: Club;
  opponentClub: Club;
  competition: Competition;
  isUserHome: boolean;
  homeGoals?: number;
  awayGoals?: number;
  decisiveReasons: string[];
  importanceLabel: string;
  rivalry?: RivalryContext;
  tacticalInsights?: TacticalInsightChip[];
  pressQuestions: PressBoardQuestion[];
  boardQuestions: PressBoardQuestion[];
}

export interface PressBoardOutcomeSummary {
  roomUsed: 'press' | 'board' | 'both';
  timing: PressBoardTiming;
  moraleDelta: number;
  chemistryDelta: number;
  boardDelta: number;
  fanDelta: number;
  pressTension: boolean;
  grantWinBonus: boolean;
  headlines: string[];
  reactions: string[];
}

const SUPPLEMENTAL_RIVALRIES: Array<{
  a: string;
  b: string;
  name: string;
  intensity: RivalryIntensity;
  intensityLabel: string;
  establishedYear?: number;
  epicenterStadium?: string;
  city?: string;
  lore: string;
}> = [
  {
    a: 'saopaulo',
    b: 'corinthians',
    name: 'Majestoso',
    intensity: 'historica',
    intensityLabel: 'Rivalidade Histórica Paulista',
    establishedYear: 1930,
    epicenterStadium: 'Morumbi / Neo Química Arena',
    city: 'São Paulo',
    lore: 'Um dos maiores clássicos do país, marcado por finais memoráveis e arquibancadas lotadas na capital paulista.',
  },
  {
    a: 'saopaulo',
    b: 'palmeiras',
    name: 'Choque-Rei',
    intensity: 'historica',
    intensityLabel: 'Rivalidade Histórica Paulista',
    establishedYear: 1930,
    epicenterStadium: 'Allianz Parque / Morumbi',
    city: 'São Paulo',
    lore: 'Confronto de gigantes do futebol brasileiro repleto de decisões em mata-matas e disputas de liderança.',
  },
  {
    a: 'corinthians',
    b: 'santos',
    name: 'Clássico Alvinegro',
    intensity: 'alta',
    intensityLabel: 'Grande Clássico Estadual',
    establishedYear: 1913,
    epicenterStadium: 'Neo Química Arena / Vila Belmiro',
    city: 'São Paulo / Santos',
    lore: 'Duelo centenário entre duas das camisas mais vencedoras e populares de São Paulo.',
  },
  {
    a: 'palmeiras',
    b: 'santos',
    name: 'Clássico da Saudade',
    intensity: 'alta',
    intensityLabel: 'Grande Clássico Estadual',
    establishedYear: 1915,
    epicenterStadium: 'Allianz Parque / Vila Belmiro',
    city: 'São Paulo / Santos',
    lore: 'Clássico marcado pela tradição ofensiva e grandes decisões paulistas, nacionais e continentais.',
  },
  {
    a: 'vasco',
    b: 'fluminense',
    name: 'Clássico dos Gigantes',
    intensity: 'alta',
    intensityLabel: 'Clássico Carioca',
    establishedYear: 1923,
    epicenterStadium: 'Maracanã',
    city: 'Rio de Janeiro',
    lore: 'Rivalidade tradicional do Rio de Janeiro com capítulos decisivos no Maracanã.',
  },
  {
    a: 'flamengo',
    b: 'botafogo',
    name: 'Clássico da Rivalidade',
    intensity: 'alta',
    intensityLabel: 'Clássico Carioca',
    establishedYear: 1913,
    epicenterStadium: 'Maracanã / Nilton Santos',
    city: 'Rio de Janeiro',
    lore: 'Um dos confrontos mais quentes do futebol carioca, sempre carregado de pressão nas arquibancadas.',
  },
  {
    a: 'botafogo',
    b: 'vasco',
    name: 'Clássico da Amizade',
    intensity: 'moderada',
    intensityLabel: 'Clássico Carioca',
    establishedYear: 1923,
    epicenterStadium: 'Nilton Santos / São Januário',
    city: 'Rio de Janeiro',
    lore: 'Confronto tradicional carioca de respeito histórico, mas sempre decisivo na tabela.',
  },
  {
    a: 'flamengo',
    b: 'palmeiras',
    name: 'Clássico Interestadual',
    intensity: 'alta',
    intensityLabel: 'Rivalidade Nacional Contemporânea',
    epicenterStadium: 'Maracanã / Allianz Parque',
    city: 'Rio / São Paulo',
    lore: 'Duelo entre as duas grandes potências recentes do Brasil e da América do Sul.',
  },
  {
    a: 'flamengo',
    b: 'atleticomg',
    name: 'Clássico Interestadual MG-RJ',
    intensity: 'alta',
    intensityLabel: 'Rivalidade Interestadual',
    establishedYear: 1929,
    epicenterStadium: 'Maracanã / Arena MRV',
    city: 'Rio / BH',
    lore: 'Confronto marcado por grandes duelos nacionais e atmosfera elétrica nas duas torcidas.',
  },
  {
    a: 'corinthians',
    b: 'internacional',
    name: 'Rivalidade Nacional',
    intensity: 'moderada',
    intensityLabel: 'Confronto de Forte Rivalidade',
    epicenterStadium: 'Neo Química Arena / Beira-Rio',
    city: 'São Paulo / Porto Alegre',
    lore: 'Duelo que ganhou capítulos intensos nas disputas nacionais dos últimos anos.',
  },
  {
    a: 'boca',
    b: 'river',
    name: 'Superclásico',
    intensity: 'historica',
    intensityLabel: 'Maior Clássico Sul-Americano',
    establishedYear: 1913,
    city: 'Buenos Aires',
    lore: 'Um dos confrontos mais apaixonados e tensos do futebol mundial.',
  },
  {
    a: 'realmadrid',
    b: 'barcelona',
    name: 'El Clásico',
    intensity: 'historica',
    intensityLabel: 'Maior Clássico Europeu',
    establishedYear: 1902,
    city: 'Madri / Barcelona',
    lore: 'Duelo global que paralisa o mundo da bola a cada edição.',
  },
  {
    a: 'brasil',
    b: 'argentina',
    name: 'Superclássico das Américas',
    intensity: 'historica',
    intensityLabel: 'Maior Clássico de Seleções',
    establishedYear: 1914,
    lore: 'A maior rivalidade entre seleções do planeta, decidida sempre no limite da técnica e da raça.',
  },
];

function normalizeRivalryKey(id: string): string {
  return id.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function resolveRivalryContext(clubAId: string, clubBId: string): RivalryContext {
  const normA = normalizeRivalryKey(clubAId);
  const normB = normalizeRivalryKey(clubBId);

  // 1) Check full Brazilian state territory derby lore
  for (const territory of Object.values(STATE_TERRITORIES_LORE)) {
    for (const r of territory.rivalries) {
      const ra = normalizeRivalryKey(r.clubAId);
      const rb = normalizeRivalryKey(r.clubBId);
      const match =
        (ra === normA && rb === normB) ||
        (ra === normB && rb === normA) ||
        (ra === 'athleticopr' && normA === 'atleticopr' && rb === normB) ||
        (rb === 'athleticopr' && normB === 'atleticopr' && ra === normA);
      if (match) {
        return {
          isRivalry: true,
          derbyName: r.name,
          intensity: /hist|maior|mundo|clássico|super/i.test(r.intensityLabel) ? 'historica' : 'alta',
          intensityLabel: r.intensityLabel,
          establishedYear: r.establishedYear,
          epicenterStadium: r.epicenterStadium,
          city: r.city,
          lore: r.lore,
        };
      }
    }
  }

  // 2) Check supplemental interstate / Paulista / global classics
  for (const s of SUPPLEMENTAL_RIVALRIES) {
    const sa = normalizeRivalryKey(s.a);
    const sb = normalizeRivalryKey(s.b);
    if ((sa === normA && sb === normB) || (sa === normB && sb === normA)) {
      return {
        isRivalry: true,
        derbyName: s.name,
        intensity: s.intensity,
        intensityLabel: s.intensityLabel,
        establishedYear: s.establishedYear,
        epicenterStadium: s.epicenterStadium,
        city: s.city,
        lore: s.lore,
      };
    }
  }

  // 3) Fallback to careerUtils pair list or same-state traditional clash
  if (areRivalClubs(clubAId, clubBId)) {
    return {
      isRivalry: true,
      derbyName: 'Clássico de Rivalidade',
      intensity: 'alta',
      intensityLabel: 'Duelo de Grande Rivalidade',
    };
  }

  const clubA = CLUBS_BY_ID[clubAId];
  const clubB = CLUBS_BY_ID[clubBId];
  if (
    clubA &&
    clubB &&
    clubA.state &&
    clubA.state === clubB.state &&
    !clubA.isNationalTeam &&
    !clubA.isWorldClub &&
    Math.abs((clubA.rating?.ovr ?? 70) - (clubB.rating?.ovr ?? 70)) <= 6
  ) {
    return {
      isRivalry: true,
      derbyName: `Duelo Estadual (${clubA.state})`,
      intensity: 'moderada',
      intensityLabel: 'Confronto Regional',
      city: clubA.city,
    };
  }

  return {
    isRivalry: false,
    derbyName: 'Confronto Oficial',
    intensity: 'nenhuma',
    intensityLabel: 'Partida Oficial',
  };
}

const MENTALITY_PT: Record<TeamTactics['mentality'], string> = {
  defensive: 'postura defensiva',
  balanced: 'equilíbrio tático',
  attacking: 'proposta ofensiva',
  high_press: 'pressão alta',
};

interface TacticalSummary {
  profile:
    | 'posse_dominante'
    | 'posse_esteril'
    | 'contra_ataque'
    | 'pressao_alta'
    | 'muralha_defensiva'
    | 'volume_ofensivo'
    | 'batalha_fisica'
    | 'virada_epica'
    | 'penaltis'
    | 'equilibrado';
  formation: string;
  mentalityLabel: string;
  userPossession: number;
  userShots: number;
  userShotsOnTarget: number;
  oppShotsOnTarget: number;
  userPasses: number;
  userSaves: number;
  userTackles: number;
  userFouls: number;
  oppFouls: number;
  userYellows: number;
  oppYellows: number;
  hasRealStats: boolean;
  heroGkName?: string;
  standoutPlayer?: MatchPlayerPerformance;
  chips: TacticalInsightChip[];
}

function analyzeTacticalPerformance(params: {
  isUserHome: boolean;
  userGoals: number;
  oppGoals: number;
  outcome: 'win' | 'draw' | 'loss';
  matchStats?: MatchStats;
  tactics?: TeamTactics;
  performances?: MatchPlayerPerformance[];
}): TacticalSummary {
  const { isUserHome, userGoals, oppGoals, outcome, matchStats, tactics, performances } = params;
  const formation = tactics?.formation ?? '4-3-3';
  const mentalityLabel = tactics ? MENTALITY_PT[tactics.mentality] : 'equilíbrio tático';
  const userSide: 'home' | 'away' = isUserHome ? 'home' : 'away';

  const userPossession = matchStats
    ? isUserHome
      ? matchStats.homePossession
      : matchStats.awayPossession
    : 50;
  const userShots = matchStats ? (isUserHome ? matchStats.homeShots : matchStats.awayShots) : 0;
  const userShotsOnTarget = matchStats
    ? isUserHome
      ? matchStats.homeShotsOnTarget
      : matchStats.awayShotsOnTarget
    : 0;
  const oppShotsOnTarget = matchStats
    ? isUserHome
      ? matchStats.awayShotsOnTarget
      : matchStats.homeShotsOnTarget
    : 0;
  const userPasses = matchStats ? (isUserHome ? matchStats.homePasses : matchStats.awayPasses) : 0;
  const userSaves = matchStats
    ? (isUserHome ? matchStats.homeSaves : matchStats.awaySaves) ?? 0
    : 0;
  const userTackles = matchStats
    ? (isUserHome ? matchStats.homeTackles : matchStats.awayTackles) ?? 0
    : 0;
  const userFouls = matchStats
    ? (isUserHome ? matchStats.homeFouls : matchStats.awayFouls) ?? 0
    : 0;
  const oppFouls = matchStats
    ? (isUserHome ? matchStats.awayFouls : matchStats.homeFouls) ?? 0
    : 0;
  const userYellows = matchStats
    ? (isUserHome ? matchStats.homeYellowCards : matchStats.awayYellowCards) ?? 0
    : 0;
  const oppYellows = matchStats
    ? (isUserHome ? matchStats.awayYellowCards : matchStats.homeYellowCards) ?? 0
    : 0;

  const hasRealStats = Boolean(matchStats);
  const chips: TacticalInsightChip[] = [];
  if (tactics) {
    chips.push({ label: 'Esquema', value: formation, tone: 'neutral' });
  }
  if (hasRealStats) {
    chips.push({
      label: 'Posse',
      value: `${Math.round(userPossession)}%`,
      tone: userPossession >= 55 ? 'positive' : userPossession <= 42 ? 'warning' : 'neutral',
    });
    chips.push({
      label: 'Finaliz.',
      value: `${userShots} (${userShotsOnTarget} no gol)`,
      tone: userShotsOnTarget >= 5 ? 'positive' : userShots >= 8 && userGoals === 0 ? 'warning' : 'neutral',
    });
    if (userSaves >= 3) {
      chips.push({ label: 'Defesas', value: `${userSaves}`, tone: 'positive' });
    } else if (userTackles >= 8) {
      chips.push({ label: 'Desarmes', value: `${userTackles}`, tone: 'positive' });
    } else if (userFouls + oppFouls >= 10) {
      chips.push({ label: 'Faltas', value: `${userFouls}/${oppFouls}`, tone: 'warning' });
    }
  }

  // Pick standout user-team player from match performances
  const userPerfs = (performances ?? []).filter((p) => p.team === userSide);
  const standoutPlayer = userPerfs
    .slice()
    .sort((a, b) => {
      const scoreA = a.goals * 2.2 + a.assists * 1.4 + (a.isDebutant ? 1.5 : 0) + a.rating;
      const scoreB = b.goals * 2.2 + b.assists * 1.4 + (b.isDebutant ? 1.5 : 0) + b.rating;
      return scoreB - scoreA;
    })[0];

  let profile: TacticalSummary['profile'] = 'equilibrado';
  if (matchStats?.penaltyShootout) {
    profile = 'penaltis';
  } else if ((matchStats?.maxUserDeficit ?? 0) >= 1 && outcome === 'win') {
    profile = 'virada_epica';
  } else if (hasRealStats && userPossession >= 57 && outcome !== 'win' && userShots >= 8) {
    profile = 'posse_esteril';
  } else if (hasRealStats && userPossession >= 57 && outcome === 'win') {
    profile = 'posse_dominante';
  } else if (hasRealStats && userPossession <= 43 && outcome === 'win') {
    profile = 'contra_ataque';
  } else if (
    hasRealStats &&
    (userFouls + oppFouls >= 13 || userYellows + oppYellows >= 4)
  ) {
    profile = 'batalha_fisica';
  } else if (hasRealStats && (oppGoals === 0 || userSaves >= 5) && outcome !== 'loss') {
    profile = 'muralha_defensiva';
  } else if (hasRealStats && userShots >= 11 && userGoals <= 1) {
    profile = 'volume_ofensivo';
  } else if (tactics && (tactics.mentality === 'high_press' || tactics.pressing >= 74)) {
    profile = 'pressao_alta';
  }

  return {
    profile,
    formation,
    mentalityLabel,
    userPossession: Math.round(userPossession),
    userShots,
    userShotsOnTarget,
    oppShotsOnTarget,
    userPasses,
    userSaves,
    userTackles,
    userFouls,
    oppFouls,
    userYellows,
    oppYellows,
    hasRealStats,
    heroGkName: matchStats?.penaltyShootout?.heroGkName,
    standoutPlayer:
      standoutPlayer &&
      (standoutPlayer.goals >= 1 ||
        standoutPlayer.assists >= 1 ||
        standoutPlayer.saves >= 4 ||
        standoutPlayer.isDebutant ||
        standoutPlayer.rating >= 7.6)
        ? standoutPlayer
        : undefined,
    chips: chips.slice(0, 4),
  };
}

export function evaluateDecisiveMatchContext(params: {
  clubId: string;
  opponentId: string;
  competition: Competition;
  seasonState: CompetitionSeasonState;
  round?: number;
}): DecisiveMatchEvaluation {
  const { clubId, opponentId, competition, seasonState } = params;
  const round = params.round ?? seasonState.currentRound;
  const totalRounds = Math.max(1, seasonState.totalRounds);
  const reasons: string[] = [];

  if (competition.format === 'knockout') {
    const roundsRemaining = totalRounds - round;
    if (roundsRemaining <= 0) {
      reasons.push('Grande Final');
    } else if (roundsRemaining === 1) {
      reasons.push('Semifinal Eliminatória');
    } else {
      reasons.push('Mata-Mata Decisivo');
    }
  }

  if (competition.category === 'internacional') {
    reasons.push(
      competition.id.includes('copa_do_mundo') || competition.id.includes('world')
        ? 'Palco Mundial'
        : 'Confronto Internacional'
    );
  }

  const rivalry = resolveRivalryContext(clubId, opponentId);
  if (rivalry.isRivalry) {
    reasons.push(
      rivalry.derbyName !== 'Clássico de Rivalidade'
        ? `Clássico ${rivalry.derbyName}`
        : 'Clássico de Rivalidade'
    );
  }

  const standings = seasonState.standings;
  const userIdx = standings.findIndex((s) => s.clubId === clubId);
  const oppIdx = standings.findIndex((s) => s.clubId === opponentId);

  if (competition.format === 'league') {
    if (round >= totalRounds - 1) {
      reasons.push('Reta Final de Campeonato');
    } else if (round >= totalRounds - 3 && userIdx >= 0 && (userIdx <= 3 || userIdx >= standings.length - 4)) {
      reasons.push(userIdx <= 3 ? 'Briga Direta pelo Título/G-4' : 'Duelo Contra o Rebaixamento');
    }
    if (userIdx >= 0 && oppIdx >= 0 && userIdx <= 3 && oppIdx <= 3 && round >= 3) {
      reasons.push('Confronto Direto do G-4');
    }
  }

  const isDecisive = reasons.length > 0;
  const importanceLabel =
    reasons[0] ?? (competition.category === 'estadual' ? 'Rodada Estadual' : 'Rodada Oficial');

  return {
    isDecisive,
    reasons: reasons.length > 0 ? reasons : ['Compromisso Oficial'],
    importanceLabel,
    rivalry,
  };
}

export function buildPressBoardSessionPayload(params: {
  timing: PressBoardTiming;
  club: Club;
  opponentClub: Club;
  competition: Competition;
  seasonState: CompetitionSeasonState;
  isUserHome: boolean;
  speakerTitle: string;
  boardConfidence?: number;
  teamMorale?: number;
  budgetMillions?: number;
  homeGoals?: number;
  awayGoals?: number;
  isPlayerCareer?: boolean;
  matchStats?: MatchStats;
  tactics?: TeamTactics;
  performances?: MatchPlayerPerformance[];
}): PressBoardSessionPayload {
  const {
    timing,
    club,
    opponentClub,
    competition,
    seasonState,
    isUserHome,
    speakerTitle,
    boardConfidence = 75,
    teamMorale = 78,
    budgetMillions = 20,
    homeGoals = 0,
    awayGoals = 0,
    isPlayerCareer = false,
    matchStats,
    tactics,
    performances,
  } = params;

  const evalCtx = evaluateDecisiveMatchContext({
    clubId: club.id,
    opponentId: opponentClub.id,
    competition,
    seasonState,
  });
  const rivalry = evalCtx.rivalry;

  const userRankIdx = seasonState.standings.findIndex((s) => s.clubId === club.id);
  const userRank = userRankIdx >= 0 ? userRankIdx + 1 : 1;
  const venueLabel = isUserHome
    ? `em casa (${club.stadium})`
    : `fora de casa (${opponentClub.stadium})`;

  const userGoals = isUserHome ? homeGoals : awayGoals;
  const oppGoals = isUserHome ? awayGoals : homeGoals;
  const shootout = matchStats?.penaltyShootout;
  const shootoutOutcome: 'win' | 'loss' | null = shootout
    ? shootout.winner === (isUserHome ? 'home' : 'away')
      ? 'win'
      : 'loss'
    : null;
  const outcome: 'win' | 'draw' | 'loss' =
    userGoals > oppGoals
      ? 'win'
      : userGoals < oppGoals
      ? 'loss'
      : shootoutOutcome ?? 'draw';
  const scoreStr = `${club.shortName} ${userGoals} x ${oppGoals} ${opponentClub.shortName}${
    shootout
      ? ` (${isUserHome ? shootout.homeScore : shootout.awayScore}x${
          isUserHome ? shootout.awayScore : shootout.homeScore
        } pên.)`
      : ''
  }`;

  if (timing === 'pre_match') {
    const pressQuestions: PressBoardQuestion[] = [
      {
        id: 'pre-press-q1',
        room: 'press',
        speakerName: 'Lucas Rezende',
        speakerRole: 'Repórter de Campo · ge',
        prompt: isPlayerCareer
          ? `${speakerTitle}, o ${club.name} encara o ${opponentClub.name} ${venueLabel} em clima de ${evalCtx.importanceLabel.toLowerCase()} pelo ${competition.shortName}. Como você lida com a pressão antes de entrar em campo?`
          : `Técnico ${speakerTitle}, confronto de ${evalCtx.importanceLabel.toLowerCase()} contra o ${opponentClub.name} ${venueLabel} pelo ${competition.shortName}. Qual será a postura do ${club.shortName}?`,
        choices: [
          {
            id: 'pre-p1-confident',
            label: 'Discurso Confiante & Propositivo',
            quote: `"Respeitamos o ${opponentClub.shortName}, mas o ${club.shortName} entra para impor seu ritmo e buscar a vitória desde o primeiro minuto."`,
            tone: 'positivo',
            moraleDelta: 5,
            chemistryDelta: 2,
            boardDelta: 3,
            fanDelta: 4,
            reactionNote: 'Elenco recebeu bem a confiança e a torcida reagiu com entusiasmo.',
            headline: `${speakerTitle} garante ${club.shortName} ofensivo diante do ${opponentClub.shortName}`,
          },
          {
            id: 'pre-p1-balanced',
            label: 'Pés no Chão & Equilíbrio Tático',
            quote: `"É um jogo de detalhes que se decide na disciplina tática. Precisamos de cabeça fria e entrega coletiva."`,
            tone: 'equilibrado',
            moraleDelta: 2,
            chemistryDelta: 3,
            boardDelta: 4,
            fanDelta: 2,
            reactionNote: 'Diretoria e comissão elogiaram a maturidade do posicionamento.',
            headline: `${speakerTitle} pede equilíbrio e foco total contra o ${opponentClub.shortName}`,
          },
          {
            id: 'pre-p1-fierce',
            label: 'Declaração Forte & Provocativa',
            quote: `"Sabemos o tamanho da camisa do ${club.shortName}. Quem vier aqui vai ter que correr o dobro para tentar nos parar."`,
            tone: 'audacioso',
            moraleDelta: 7,
            chemistryDelta: 1,
            boardDelta: -2,
            fanDelta: 5,
            pressTension: true,
            reactionNote: 'Vestiário inflamado (+Moral), mas a imprensa aumentou a cobrança pelo resultado.',
            headline: `Clima quente! ${speakerTitle} manda recado direto antes de ${club.shortName} x ${opponentClub.shortName}`,
          },
        ],
      },
      {
        id: 'pre-press-q2',
        room: 'press',
        speakerName: 'Marina Vasconcelos',
        speakerRole: 'Comentarista · SporTV',
        prompt: `Com o elenco atualmente com ${teamMorale}% de moral e ocupando a ${userRank}ª posição, como está o ambiente interno no vestiário antes dessa decisão?`,
        choices: [
          {
            id: 'pre-p2-unity',
            label: 'Exaltar União do Grupo',
            quote: `"Nosso vestiário está fechado. Titulares e reservas sabem que todos fazem parte dessa caminhada."`,
            tone: 'positivo',
            moraleDelta: 4,
            chemistryDelta: 4,
            boardDelta: 2,
            fanDelta: 3,
            reactionNote: 'Química interna do elenco subiu visivelmente.',
            headline: `Vestiário unido: ${speakerTitle} exalta força coletiva do ${club.shortName}`,
          },
          {
            id: 'pre-p2-demand',
            label: 'Cobrar Concentração Máxima',
            quote: `"Conversamos olho no olho que talento sem intensidade não vence decisão. Espero resposta imediata em campo."`,
            tone: 'firme',
            moraleDelta: 3,
            chemistryDelta: 1,
            boardDelta: 3,
            fanDelta: 2,
            reactionNote: 'Grupo entrou em estado de alerta e foco competitivo.',
            headline: `${speakerTitle} cobra entrega máxima do elenco antes do duelo decisivo`,
          },
          {
            id: 'pre-p2-shield',
            label: 'Blindar o Elenco da Pressão',
            quote: `"A responsabilidade é toda nossa aqui fora. Quero os jogadores leves para fazerem o que treinaram a semana inteira."`,
            tone: 'equilibrado',
            moraleDelta: 5,
            chemistryDelta: 3,
            boardDelta: 1,
            fanDelta: 3,
            reactionNote: 'Jogadores agradeceram a blindagem contra críticas externas.',
            headline: `${speakerTitle} blinda jogadores do ${club.shortName} na véspera da partida`,
          },
        ],
      },
    ];

    const boardQuestions: PressBoardQuestion[] = [
      {
        id: 'pre-board-q1',
        room: 'board',
        speakerName: 'Presidente Henrique Almeida',
        speakerRole: `Presidência · ${club.name}`,
        prompt: `Estamos às vésperas de enfrentar o ${opponentClub.name} (${evalCtx.importanceLabel}). A confiança do conselho está em ${boardConfidence}% e temos R$ ${budgetMillions.toFixed(1)}M em caixa. Qual é a sua meta imediata para este confronto?`,
        choices: [
          {
            id: 'pre-b1-bonus',
            label: 'Negociar Bicho de Vitória com a Diretoria',
            quote: `"Presidente, se o conselho aprovar uma premiação extra pela vitória hoje, eu garanto um vestiário com moral lá no alto."`,
            tone: 'audacioso',
            moraleDelta: 7,
            chemistryDelta: 2,
            boardDelta: -1,
            fanDelta: 2,
            offerWinBonus: true,
            reactionNote: 'Diretoria liberou premiação de vestiário para a partida; moral disparou!',
            headline: `Diretoria do ${club.shortName} aprova incentivo extra antes do jogo decisivo`,
          },
          {
            id: 'pre-b1-promise',
            label: 'Comprometer-se com Entrega & Resultado',
            quote: `"Podem confiar no trabalho. Vamos competir em alto nível e honrar o planejamento da temporada."`,
            tone: 'positivo',
            moraleDelta: 3,
            chemistryDelta: 2,
            boardDelta: 6,
            fanDelta: 2,
            reactionNote: 'Conselho saiu satisfeito e reforçou respaldo ao projeto.',
            headline: `Conselho reforça respaldo a ${speakerTitle} em reunião pré-jogo`,
          },
          {
            id: 'pre-b1-prudence',
            label: 'Alinhar Metas de Longo Prazo',
            quote: `"Independente da tensão dos 90 minutos, seguimos protegendo a saúde financeira e a evolução do elenco."`,
            tone: 'equilibrado',
            moraleDelta: 1,
            chemistryDelta: 2,
            boardDelta: 5,
            fanDelta: 1,
            reactionNote: 'Cúpula administrativa elogiou a responsabilidade financeira.',
            headline: `Reunião na diretoria alinha metas do ${club.shortName} para a reta decisiva`,
          },
        ],
      },
      {
        id: 'pre-board-q2',
        room: 'board',
        speakerName: 'Rodrigo Tavares',
        speakerRole: 'Diretor Executivo de Futebol',
        prompt: `Sobre o vestiário antes do apito inicial contra o ${opponentClub.shortName}: você precisa que a diretoria faça algum movimento junto ao grupo hoje?`,
        choices: [
          {
            id: 'pre-b2-visit',
            label: 'Pedir Presença da Diretoria no Vestiário',
            quote: `"Uma palavra rápida de apoio do presidente no vestiário antes da saída para o túnel vai mostrar que o clube está 100% fechado."`,
            tone: 'positivo',
            moraleDelta: 5,
            chemistryDelta: 3,
            boardDelta: 3,
            fanDelta: 2,
            reactionNote: 'Presença da diretoria no vestiário fortaleceu a confiança mútua.',
            headline: `Cúpula do ${club.shortName} fecha vestiário com elenco antes de decisão`,
          },
          {
            id: 'pre-b2-autonomy',
            label: 'Manter Foco Total Só na Comissão e Atletas',
            quote: `"Prefiro manter o ambiente o mais técnico possível hoje. O foco de cada atleta precisa estar só na bola."`,
            tone: 'equilibrado',
            moraleDelta: 3,
            chemistryDelta: 3,
            boardDelta: 2,
            fanDelta: 1,
            reactionNote: 'Ambiente permaneceu sereno e focado na tática.',
            headline: `${club.shortName} mantém concentração fechada antes de encarar o ${opponentClub.shortName}`,
          },
          {
            id: 'pre-b2-reinforce',
            label: 'Sinalizar Necessidade de Cobrança Firme',
            quote: `"Deixem claro aos jogadores que vestir essa camisa em jogo grande exige intensidade do começo ao fim."`,
            tone: 'firme',
            moraleDelta: 2,
            chemistryDelta: 0,
            boardDelta: 4,
            fanDelta: 1,
            reactionNote: 'Elenco sentiu o peso da responsabilidade exigida pela cúpula.',
            headline: `Diretoria do ${club.shortName} exige postura de decisão para a rodada`,
          },
        ],
      },
    ];

    return {
      timing,
      club,
      opponentClub,
      competition,
      isUserHome,
      decisiveReasons: evalCtx.reasons,
      importanceLabel: evalCtx.importanceLabel,
      rivalry,
      pressQuestions,
      boardQuestions,
    };
  }

  // POST-MATCH QUESTIONS (dynamic: rivalry derby context + real tactical telemetry + standout player)
  const tact = analyzeTacticalPerformance({
    isUserHome,
    userGoals,
    oppGoals,
    outcome,
    matchStats,
    tactics,
    performances,
  });

  const derbyTitle = rivalry.isRivalry ? rivalry.derbyName : '';
  const foundedText = rivalry.establishedYear ? ` (disputado desde ${rivalry.establishedYear})` : '';

  const buildTacticalQuestion = (): PressBoardQuestion => {
    const speakerName = 'Mauro Cezar Mendes';
    const speakerRole = 'Analista Tático · Espaço Mesa Redonda';

    if (tact.profile === 'penaltis') {
      return {
        id: 'post-press-tactics',
        room: 'press',
        category: 'tatica',
        contextTag: 'Drama nos Pênaltis',
        speakerName,
        speakerRole,
        prompt: `Decisão dramática nos pênaltis em ${scoreStr}${
          tact.heroGkName ? ` com protagonismo de ${tact.heroGkName}` : ''
        }. A estratégia no ${tact.formation} foi de levar o jogo no limite ou faltou matar antes?`,
        choices: [
          {
            id: 'post-tac-pen-mental',
            label: 'Exaltar Frieza Emocional e Treino de Pênaltis',
            quote: `"Treinamos cobranças e leitura de goleiro a semana inteira. O emocional do ${club.shortName} falou mais alto na hora da verdade."`,
            tone: 'positivo',
            moraleDelta: outcome === 'win' ? 6 : 2,
            chemistryDelta: 3,
            boardDelta: outcome === 'win' ? 4 : 1,
            fanDelta: outcome === 'win' ? 5 : 1,
            reactionNote: 'Preparação mental e de bolas paradas foi elogiada pela comissão.',
            headline: `${speakerTitle} destaca preparo emocional após disputa de pênaltis em ${scoreStr}`,
          },
          {
            id: 'post-tac-pen-critical',
            label: 'Cobrar Mais Poder de Decisão no Tempo Normal',
            quote: `"Competimos bem no ${tact.formation}, mas não podemos deixar escapar a chance de definir nos 90 minutos."`,
            tone: 'firme',
            moraleDelta: -1,
            chemistryDelta: 1,
            boardDelta: 4,
            fanDelta: 1,
            reactionNote: 'Diretoria valorizou o nível de exigência e a leitura fria.',
            headline: `${speakerTitle} quer ${club.shortName} mais letal nos 90 minutos`,
          },
          {
            id: 'post-tac-pen-luck',
            label: 'Valorizar Coragem dos Batedores',
            quote: `"Bater pênalti numa pressão dessa é para quem tem personalidade. Saio orgulhoso de cada atleta."`,
            tone: 'equilibrado',
            moraleDelta: 4,
            chemistryDelta: 4,
            boardDelta: 2,
            fanDelta: 3,
            reactionNote: 'Batedores e goleiro ganharam confiança para futuras eliminações.',
            headline: `Grupo fechado: ${speakerTitle} exalta coragem do elenco nas penalidades`,
          },
        ],
      };
    }

    if (tact.profile === 'virada_epica') {
      return {
        id: 'post-press-tactics',
        room: 'press',
        category: 'tatica',
        contextTag: 'Virada Tática',
        speakerName,
        speakerRole,
        prompt: `O ${club.shortName} saiu atrás no placar e buscou a virada por ${scoreStr}! O que mudou na leitura do ${tact.formation} e na ${tact.mentalityLabel} para virar a partida?`,
        choices: [
          {
            id: 'post-tac-comeback-adj',
            label: 'Detalhar Ajustes de Posicionamento e Pressão',
            quote: `"Adiantamos as linhas e aceleramos as transições pelos lados. O time entendeu o espaço e asfixiou o ${opponentClub.shortName}."`,
            tone: 'equilibrado',
            moraleDelta: 4,
            chemistryDelta: 3,
            boardDelta: 6,
            fanDelta: 4,
            reactionNote: 'Analistas e diretoria elogiaram a leitura de jogo no intervalo.',
            headline: `Aula no banco! ${speakerTitle} explica ajustes da virada (${scoreStr})`,
          },
          {
            id: 'post-tac-comeback-heart',
            label: 'Creditá-la à Raça do Elenco e Arquibancada',
            quote: `"Tática abre caminho, mas virar um jogo assim exige alma. Essa camisa não aceita desistir."`,
            tone: 'positivo',
            moraleDelta: 7,
            chemistryDelta: 4,
            boardDelta: 3,
            fanDelta: 6,
            reactionNote: 'Moral e sintonia com a torcida foram às alturas!',
            headline: `"Virada na raça": ${speakerTitle} enlouquece torcida do ${club.shortName}`,
          },
          {
            id: 'post-tac-comeback-warn',
            label: 'Celebrar a Reação mas Corrigir Início Desatento',
            quote: `"O caráter foi impecável, mas não podemos começar atrás contra times qualificados como o ${opponentClub.shortName}."`,
            tone: 'firme',
            moraleDelta: 2,
            chemistryDelta: 2,
            boardDelta: 5,
            fanDelta: 2,
            reactionNote: 'Postura equilibrada manteve o elenco focado mesmo em euforia.',
            headline: `${speakerTitle} elogia virada mas cobra atenção inicial ao ${club.shortName}`,
          },
        ],
      };
    }

    if (tact.profile === 'posse_esteril') {
      return {
        id: 'post-press-tactics',
        room: 'press',
        category: 'tatica',
        contextTag: `${tact.userPossession}% de Posse · Eficiência`,
        speakerName,
        speakerRole,
        prompt: `O ${club.shortName} dominou a bola com ${tact.userPossession}% de posse no ${tact.formation} e ${tact.userShots} finalizações, mas saiu sem vencer (${scoreStr}). Faltou verticalidade no último terço?`,
        choices: [
          {
            id: 'post-tac-sterile-fix',
            label: 'Admitir Lentidão e Prometer Mais Verticalidade',
            quote: `"Controlamos o meio, mas circulamos demais sem agredir a última linha. Vamos acelerar as infiltrações no treino."`,
            tone: 'firme',
            moraleDelta: 0,
            chemistryDelta: 2,
            boardDelta: 5,
            fanDelta: 2,
            reactionNote: 'Leitura tática precisa ganhou pontos com a diretoria e crítica.',
            headline: `${speakerTitle} cobra mais agressividade após posse improdutiva (${tact.userPossession}%)`,
          },
          {
            id: 'post-tac-sterile-defend',
            label: 'Valorizar o Controle Territorial e a Ideia de Jogo',
            quote: `"Criar ${tact.userShots} chances e sufocar o adversário mostra que o modelo funciona. A bola vai entrar naturalmente."`,
            tone: 'positivo',
            moraleDelta: 4,
            chemistryDelta: 3,
            boardDelta: 1,
            fanDelta: 1,
            reactionNote: 'Jogadores sentiram confiança na filosofia ofensiva adotada.',
            headline: `${speakerTitle} defende modelo de posse mesmo sem vitória (${scoreStr})`,
          },
          {
            id: 'post-tac-sterile-credit',
            label: 'Reconhecer Bloco Baixo do Adversário',
            quote: `"O ${opponentClub.shortName} fechou muito bem a área. Precisamos variar com chute de média distância e bola parada."`,
            tone: 'equilibrado',
            moraleDelta: 2,
            chemistryDelta: 2,
            boardDelta: 3,
            fanDelta: 1,
            reactionNote: 'Análise equilibrada reduziu a pressão externa pós-jogo.',
            headline: `${speakerTitle} avalia retranca adversária e aponta alternativas para o ${club.shortName}`,
          },
        ],
      };
    }

    if (tact.profile === 'posse_dominante') {
      return {
        id: 'post-press-tactics',
        room: 'press',
        category: 'tatica',
        contextTag: `${tact.userPossession}% de Posse · Domínio`,
        speakerName,
        speakerRole,
        prompt: `Atuação de controle absoluto: ${tact.userPossession}% de posse, ${tact.userPasses} passes e ${tact.userShotsOnTarget} chutes no alvo no ${tact.formation}. Esse é o futebol ideal que você imagina para o ${club.shortName}?`,
        choices: [
          {
            id: 'post-tac-dom-praise',
            label: 'Exaltar Mecânica Coletiva e Qualidade de Passe',
            quote: `"Os jogadores entenderam os triângulos e ditaram o ritmo do início ao fim. Foi uma vitória com a nossa identidade."`,
            tone: 'positivo',
            moraleDelta: 5,
            chemistryDelta: 4,
            boardDelta: 5,
            fanDelta: 4,
            reactionNote: 'Elenco e comissão consolidaram a confiança no modelo tático.',
            headline: `${speakerTitle} celebra domínio tático de ${tact.userPossession}% de posse sobre o ${opponentClub.shortName}`,
          },
          {
            id: 'post-tac-dom-demand',
            label: 'Dizer que o Time Ainda Pode Evoluir Mais',
            quote: `"Jogamos bem, mas ainda cedemos espaços na transição. Queremos um time implacável por 90 minutos."`,
            tone: 'firme',
            moraleDelta: 2,
            chemistryDelta: 2,
            boardDelta: 5,
            fanDelta: 2,
            reactionNote: 'Ambição técnica elevou o sarrafo dentro do CT.',
            headline: `Sem acomodação: ${speakerTitle} vê margem de evolução após vitória dominante`,
          },
          {
            id: 'post-tac-dom-bold',
            label: 'Afirmar que Ninguém Segura Esse Estilo',
            quote: `"Quando encaixamos o ${tact.formation} com essa intensidade de passe, é muito difícil tirar a bola de nós."`,
            tone: 'audacioso',
            moraleDelta: 6,
            chemistryDelta: 2,
            boardDelta: 1,
            fanDelta: 5,
            pressTension: true,
            reactionNote: 'Empolgação alta, mas rivais já prometem marcar mais em cima.',
            headline: `${speakerTitle} avisa: "É difícil tirar a bola do ${club.shortName}"`,
          },
        ],
      };
    }

    if (tact.profile === 'contra_ataque') {
      return {
        id: 'post-press-tactics',
        room: 'press',
        category: 'tatica',
        contextTag: `Transição Letal · ${tact.userPossession}%`,
        speakerName,
        speakerRole,
        prompt: `Mesmo com apenas ${tact.userPossession}% de posse, o ${club.shortName} venceu por ${scoreStr} com transições cirúrgicas no ${tact.formation}. O plano foi mesmo entregar a bola e ferir no contra-ataque?`,
        choices: [
          {
            id: 'post-tac-ctr-master',
            label: 'Assumir Plano Estratégico de Transição Rápida',
            quote: `"Não é preciso ter a bola para controlar o jogo. Fechamos o funil e machucamos exatamente onde o ${opponentClub.shortName} deixou espaço."`,
            tone: 'equilibrado',
            moraleDelta: 4,
            chemistryDelta: 3,
            boardDelta: 6,
            fanDelta: 3,
            reactionNote: 'Pragmatismo inteligente muito elogiado pelos comentaristas.',
            headline: `Estratégia cirúrgica: ${speakerTitle} explica vitória com ${tact.userPossession}% de posse`,
          },
          {
            id: 'post-tac-ctr-defend',
            label: 'Elogiar Sacrifício Defensivo Sem a Bola',
            quote: `"Todo mundo voltou para marcar linha por linha. Esse espírito de sacrifício é o que decide campeonatos."`,
            tone: 'positivo',
            moraleDelta: 6,
            chemistryDelta: 4,
            boardDelta: 4,
            fanDelta: 4,
            reactionNote: 'Química defensiva cresceu após o elogio coletivo.',
            headline: `${speakerTitle} exalta entrega sem a bola na vitória do ${club.shortName}`,
          },
          {
            id: 'post-tac-ctr-sharp',
            label: 'Provocar Críticos do "Futebol de Posse"',
            quote: `"Quem quer estatística leva a bola para casa. Nós levamos os pontos e a classificação."`,
            tone: 'audacioso',
            moraleDelta: 5,
            chemistryDelta: 2,
            boardDelta: 0,
            fanDelta: 6,
            pressTension: true,
            reactionNote: 'Torcida amou a resposta ácida; imprensa debate o estilo.',
            headline: `Polêmica! ${speakerTitle} ironiza posse de bola após triunfo (${scoreStr})`,
          },
        ],
      };
    }

    if (tact.profile === 'batalha_fisica') {
      return {
        id: 'post-press-tactics',
        room: 'press',
        category: 'tatica',
        contextTag: `${tact.userFouls + tact.oppFouls} Faltas · Clima Quente`,
        speakerName,
        speakerRole,
        prompt: `Partida extremamente pegada, com ${tact.userFouls + tact.oppFouls} faltas e ${
          tact.userYellows + tact.oppYellows
        } cartões amarelos. A intensidade passou do ponto ou era exigência do jogo?`,
        choices: [
          {
            id: 'post-tac-phy-intensity',
            label: 'Defender a Entrega e Competitividade nos Duelos',
            quote: `"Em jogo desse peso não existe bola dividida perdida. Nosso time impôs respeito físico dentro da regra."`,
            tone: 'firme',
            moraleDelta: 5,
            chemistryDelta: 2,
            boardDelta: 1,
            fanDelta: 5,
            pressTension: true,
            reactionNote: 'Torcida abraçou a postura aguerrida; atenção disciplinar acesa.',
            headline: `${speakerTitle} defende pegada forte do ${club.shortName} em duelo quente`,
          },
          {
            id: 'post-tac-phy-control',
            label: 'Pedir Mais Frieza e Controle dos Cartões',
            quote: `"Queremos intensidade, sim, mas com cabeça fria para não perder atletas suspensos na sequência."`,
            tone: 'equilibrado',
            moraleDelta: 1,
            chemistryDelta: 2,
            boardDelta: 5,
            fanDelta: 2,
            reactionNote: 'Diretoria valorizou o cuidado disciplinar para o elenco.',
            headline: `${speakerTitle} pede controle emocional após partida com ${tact.userYellows + tact.oppYellows} amarelos`,
          },
          {
            id: 'post-tac-phy-ref',
            label: 'Reclamar das Paradas e do Critério de Faltas',
            quote: `"O jogo parou demais e quebrou nosso ritmo ofensivo no ${tact.formation}. Esperamos mais fluidez."`,
            tone: 'audacioso',
            moraleDelta: 3,
            chemistryDelta: 1,
            boardDelta: -1,
            fanDelta: 4,
            pressTension: true,
            reactionNote: 'Declaração sobre arbitragem virou manchete principal.',
            headline: `${speakerTitle} critica excesso de faltas em ${scoreStr}`,
          },
        ],
      };
    }

    if (tact.profile === 'muralha_defensiva') {
      return {
        id: 'post-press-tactics',
        room: 'press',
        category: 'tatica',
        contextTag: `${oppGoals === 0 ? 'Zero Gols Sofridos' : `${tact.userSaves} Defesas`}`,
        speakerName,
        speakerRole,
        prompt: `${
          oppGoals === 0
            ? `Baliza zerada! O sistema defensivo no ${tact.formation} neutralizou o ${opponentClub.shortName}`
            : `O goleiro operou ${tact.userSaves} defesas importantes`
        }. Qual foi o segredo da compactação sem a bola?`,
        choices: [
          {
            id: 'post-tac-def-system',
            label: 'Creditá-la à Compactação das Linhas',
            quote: `"Defesa começa no atacante fechando a saída. Todo o bloco trabalhou curto e tirou o espaço do ${opponentClub.shortName}."`,
            tone: 'equilibrado',
            moraleDelta: 4,
            chemistryDelta: 4,
            boardDelta: 5,
            fanDelta: 3,
            reactionNote: 'Solidez defensiva consolidou a química do sistema.',
            headline: `Muralha armada: ${speakerTitle} destaca compactação do ${club.shortName}`,
          },
          {
            id: 'post-tac-def-gk',
            label: 'Exaltar Zagueiros e Segurança do Goleiro',
            quote: `"Ter um sistema defensivo confiável e um goleiro decidido lá atrás dá tranquilidade para o ataque brilhar."`,
            tone: 'positivo',
            moraleDelta: 6,
            chemistryDelta: 3,
            boardDelta: 3,
            fanDelta: 4,
            reactionNote: 'Setor defensivo ganhou confiança máxima para o próximo jogo.',
            headline: `${speakerTitle} rasga elogios ao sistema defensivo após ${scoreStr}`,
          },
          {
            id: 'post-tac-def-balance',
            label: 'Pedir Equilíbrio para Produzir Mais no Ataque',
            quote: `"Lá atrás fomos muito sólidos, agora queremos conectar melhor o meio para criar ainda mais chances."`,
            tone: 'firme',
            moraleDelta: 1,
            chemistryDelta: 2,
            boardDelta: 4,
            fanDelta: 1,
            reactionNote: 'Comissão já mapeou transição ofensiva mais agressiva.',
            headline: `${speakerTitle} comemora solidez mas pede evolução ofensiva`,
          },
        ],
      };
    }

    if (tact.profile === 'volume_ofensivo') {
      return {
        id: 'post-press-tactics',
        room: 'press',
        category: 'tatica',
        contextTag: `${tact.userShots} Finalizações`,
        speakerName,
        speakerRole,
        prompt: `Foram ${tact.userShots} finalizações (${tact.userShotsOnTarget} no gol) no ${tact.formation}, mas apenas ${userGoals} gol(s) marcado(s). A pontaria preocupa ou o volume é o melhor sinal?`,
        choices: [
          {
            id: 'post-tac-vol-drill',
            label: 'Focar em Treinos de Finalização e Calma na Área',
            quote: `"Criamos demais para sair só com ${userGoals} gol(s). Vamos caprichar na tomada de decisão no último toque."`,
            tone: 'firme',
            moraleDelta: 0,
            chemistryDelta: 1,
            boardDelta: 4,
            fanDelta: 2,
            reactionNote: 'Diretoria e torcida aprovaram o diagnóstico direto.',
            headline: `${speakerTitle} promete reforçar treinos de finalização após ${tact.userShots} chutes`,
          },
          {
            id: 'post-tac-vol-positive',
            label: 'Valorizar Produção Ofensiva e Confiança nos Atacantes',
            quote: `"Preocupante seria não criar. Com esse volume ofensivo, nossos atacantes vão empilhar gols muito em breve."`,
            tone: 'positivo',
            moraleDelta: 5,
            chemistryDelta: 3,
            boardDelta: 2,
            fanDelta: 3,
            reactionNote: 'Setor ofensivo saiu respaldado e leve da coletiva.',
            headline: `${speakerTitle} confia no ataque após volume de ${tact.userShots} finalizações`,
          },
          {
            id: 'post-tac-vol-merit',
            label: 'Dar Mérito ao Goleiro Adversário',
            quote: `"Construímos bem pelo ${tact.formation}, mas o goleiro do ${opponentClub.shortName} fez uma partida iluminada."`,
            tone: 'equilibrado',
            moraleDelta: 3,
            chemistryDelta: 2,
            boardDelta: 2,
            fanDelta: 1,
            reactionNote: 'Análise sóbria evitou críticas excessivas ao ataque.',
            headline: `${speakerTitle} elogia atuação defensiva adversária em ${scoreStr}`,
          },
        ],
      };
    }

    return {
      id: 'post-press-tactics',
      room: 'press',
      category: 'tatica',
      contextTag: `Tática · ${tact.formation}`,
      speakerName,
      speakerRole,
      prompt: `Você mandou o ${club.shortName} a campo no ${tact.formation} com ${tact.mentalityLabel}${
        tact.hasRealStats
          ? ` (${tact.userPossession}% de posse e ${tact.userShots} finalizações)`
          : ''
      }. A execução tática saiu como o planejado na semana?`,
      choices: [
        {
          id: 'post-tac-gen-yes',
          label: 'Confirmar Execução Fiel do Plano de Jogo',
          quote: `"O grupo cumpriu muito bem as orientações no ${tact.formation}. Fizemos o ${opponentClub.shortName} sofrer com as nossas transições."`,
          tone: 'positivo',
          moraleDelta: 4,
          chemistryDelta: 3,
          boardDelta: 4,
          fanDelta: 2,
          reactionNote: 'Sintonia tática entre banco e elenco saiu fortalecida.',
          headline: `${speakerTitle} aprova execução do ${tact.formation} contra o ${opponentClub.shortName}`,
        },
        {
          id: 'post-tac-gen-adjust',
          label: 'Apontar Ajustes de Marcação e Saída de Bola',
          quote: `"Houve bons momentos, mas deixamos espaços entre linhas. Vamos corrigir isso com vídeo e campo amanhã."`,
          tone: 'equilibrado',
          moraleDelta: 1,
          chemistryDelta: 2,
          boardDelta: 5,
          fanDelta: 1,
          reactionNote: 'Cúpula valorizou a autocrítica tática construtiva.',
          headline: `${speakerTitle} aponta correções táticas após ${scoreStr}`,
        },
        {
          id: 'post-tac-gen-press',
          label: 'Prometer Postura Ainda Mais Agressiva na Sequência',
          quote: `"Quero um ${club.shortName} ainda mais sufocante na próxima rodada. Vamos subir a linha e buscar o resultado."`,
          tone: 'audacioso',
          moraleDelta: 5,
          chemistryDelta: 1,
          boardDelta: 1,
          fanDelta: 4,
          pressTension: true,
          reactionNote: 'Torcida aprovou a coragem ofensiva prometida.',
          headline: `${speakerTitle} promete ${club.shortName} mais ofensivo após ${scoreStr}`,
        },
      ],
    };
  };

  const buildRivalryOrMomentumQuestion = (): PressBoardQuestion => {
    if (rivalry.isRivalry) {
      return {
        id: 'post-press-rivalry',
        room: 'press',
        category: 'rivalidade',
        contextTag: `${derbyTitle}${rivalry.establishedYear ? ` · ${rivalry.establishedYear}` : ''}`,
        speakerName: 'Marina Vasconcelos',
        speakerRole: 'Comentarista · SporTV',
        prompt:
          outcome === 'win'
            ? `Vencer o ${derbyTitle}${foundedText} por ${scoreStr} muda o patamar do ano! Qual é o recado que fica para a torcida e para o rival ${opponentClub.shortName}?`
            : outcome === 'draw'
            ? `Clássico ${derbyTitle}${foundedText} sempre é tenso e terminou em ${scoreStr}. Esse empate pesa mais a favor de quem na rivalidade?`
            : `Perder o ${derbyTitle}${foundedText} por ${scoreStr} dói em dobro para a torcida. Como blindar o grupo da pressão do clássico já nesta semana?`,
        choices:
          outcome === 'win'
            ? [
                {
                  id: 'post-riv-w-pride',
                  label: 'Exaltar Tradição e Festa da Torcida',
                  quote: `"Clássico não se joga, se vence. Hoje o ${club.shortName} honrou a história do ${derbyTitle} e entregou a noite que nossa torcida merece."`,
                  tone: 'positivo',
                  moraleDelta: 7,
                  chemistryDelta: 4,
                  boardDelta: 4,
                  fanDelta: 8,
                  reactionNote: 'Torcida em êxtase total e moral do elenco no pico!',
                  headline: `${derbyTitle} é do ${club.shortName}! ${speakerTitle} celebra noite histórica`,
                },
                {
                  id: 'post-riv-w-provoke',
                  label: 'Mandar Recado Quente ao Rival',
                  quote: `"A cidade/estado sabe quem manda quando a bola rola em jogo grande. Aqui tem camisa pesada."`,
                  tone: 'audacioso',
                  moraleDelta: 8,
                  chemistryDelta: 2,
                  boardDelta: -1,
                  fanDelta: 9,
                  pressTension: true,
                  reactionNote: 'Inflamou o vestiário e a arquibancada; rivalidade ainda mais quente!',
                  headline: `Fogo no ${derbyTitle}! ${speakerTitle} provoca após ${scoreStr}`,
                },
                {
                  id: 'post-riv-w-respect',
                  label: 'Respeitar o Rival e Manter Foco no Título',
                  quote: `"Grande espetáculo contra um rival enorme. Comemoramos hoje, mas amanhã já viramos a chave para a tabela."`,
                  tone: 'equilibrado',
                  moraleDelta: 4,
                  chemistryDelta: 3,
                  boardDelta: 6,
                  fanDelta: 4,
                  reactionNote: 'Elegância e liderança elogiadas pela diretoria e pela crítica.',
                  headline: `Respeito no ${derbyTitle}: ${speakerTitle} valoriza triunfo e mantém foco`,
                },
              ]
            : outcome === 'draw'
            ? [
                {
                  id: 'post-riv-d-weight',
                  label: 'Valorizar Invencibilidade e Peso do Clássico',
                  quote: `"No ${derbyTitle} ninguém cede um centímetro. Não perdemos para o maior rival e seguimos firmes na disputa."`,
                  tone: 'equilibrado',
                  moraleDelta: 3,
                  chemistryDelta: 3,
                  boardDelta: 3,
                  fanDelta: 3,
                  reactionNote: 'Reduziu a tensão pós-clássico e manteve moral estável.',
                  headline: `${speakerTitle} valoriza ponto disputado no ${derbyTitle} (${scoreStr})`,
                },
                {
                  id: 'post-riv-d-better',
                  label: 'Dizer que Merecia Vencer o Rival',
                  quote: `"Respeitamos a história do ${derbyTitle}, mas fomos mais agressivos e saímos com gosto amargo de empate."`,
                  tone: 'audacioso',
                  moraleDelta: 4,
                  chemistryDelta: 1,
                  boardDelta: 1,
                  fanDelta: 5,
                  pressTension: true,
                  reactionNote: 'Discurso ambicioso repercutiu bem nas arquibancadas.',
                  headline: `"Saímos com gosto amargo": ${speakerTitle} vê ${club.shortName} superior no ${derbyTitle}`,
                },
                {
                  id: 'post-riv-d-next',
                  label: 'Prometer Resposta no Próximo Encontro',
                  quote: `"Clássico assim se decide nos detalhes. Da próxima vez entraremos ainda mais preparados para levar os três pontos."`,
                  tone: 'firme',
                  moraleDelta: 2,
                  chemistryDelta: 2,
                  boardDelta: 4,
                  fanDelta: 3,
                  reactionNote: 'Torcida e diretoria cobraram entrega máxima no returno.',
                  headline: `${speakerTitle} já projeta revanche do ${club.shortName} no ${derbyTitle}`,
                },
              ]
            : [
                {
                  id: 'post-riv-l-apologize',
                  label: 'Pedir Desculpas à Torcida e Assumir a Dor',
                  quote: `"Sabemos o que significa perder o ${derbyTitle} para o torcedor. Sentimos a mesma dor e vamos trabalhar dobrado para dar resposta."`,
                  tone: 'positivo',
                  moraleDelta: 4,
                  chemistryDelta: 3,
                  boardDelta: 2,
                  fanDelta: 5,
                  reactionNote: 'Empatia direta reduziu a hostilidade pós-derrota no clássico.',
                  headline: `${speakerTitle} pede desculpas à torcida após revés no ${derbyTitle}`,
                },
                {
                  id: 'post-riv-l-shield',
                  label: 'Blindar Vestiário e Exigir União',
                  quote: `"Derrota em clássico sempre vira tempestade lá fora, mas aqui dentro ninguém solta a mão de ninguém."`,
                  tone: 'equilibrado',
                  moraleDelta: 6,
                  chemistryDelta: 4,
                  boardDelta: 0,
                  fanDelta: 2,
                  reactionNote: 'Vestiário segurou a crise e preservou a união interna.',
                  headline: `${speakerTitle} blinda grupo do ${club.shortName} após derrota no ${derbyTitle}`,
                },
                {
                  id: 'post-riv-l-promise',
                  label: 'Prometer Cobrança Dura e Reação Imediata',
                  quote: `"Clássico exige algo a mais e hoje ficamos devendo. Haverá cobrança séria para reagirmos já na próxima rodada."`,
                  tone: 'firme',
                  moraleDelta: -2,
                  chemistryDelta: -1,
                  boardDelta: 5,
                  fanDelta: 4,
                  pressTension: true,
                  reactionNote: 'Diretoria gostou da firmeza; elenco em estado máximo de alerta.',
                  headline: `Clima pesado! ${speakerTitle} promete cobrança forte após ${derbyTitle}`,
                },
              ],
      };
    }

    return {
      id: 'post-press-q2',
      room: 'press',
      category: 'resultado',
      contextTag: competition.shortName,
      speakerName: 'Marina Vasconcelos',
      speakerRole: 'Comentarista · SporTV',
      prompt: `Como fica o emocional do ${club.shortName} para a sequência do ${competition.shortName} depois desse confronto?`,
      choices: [
        {
          id: 'post-p2-lift',
          label: 'Promover União Total com a Torcida',
          quote: `"Com a arquibancada e o vestiário jogando juntos, ninguém derruba o ${club.shortName} nesta temporada."`,
          tone: 'positivo',
          moraleDelta: 4,
          chemistryDelta: 3,
          boardDelta: 2,
          fanDelta: 4,
          reactionNote: 'Clima positivo se espalhou pelas redes do clube.',
          headline: `Mobilização total: ${club.shortName} foca na sequência do ${competition.shortName}`,
        },
        {
          id: 'post-p2-work',
          label: 'Focar em Trabalho Silencioso no CT',
          quote: `"Menos discurso e mais campo de treino amanhã cedo. É assim que se cresce na competição."`,
          tone: 'equilibrado',
          moraleDelta: 2,
          chemistryDelta: 2,
          boardDelta: 4,
          fanDelta: 2,
          reactionNote: 'Postura profissional bem recebida pela diretoria.',
          headline: `${speakerTitle} prega trabalho no CT após batalha diante do ${opponentClub.shortName}`,
        },
        {
          id: 'post-p2-fire',
          label: 'Desafiar Críticos e Elevar Ambição',
          quote: `"Quem duvida desse grupo vai se surpreender quando chegarmos na hora das taças."`,
          tone: 'audacioso',
          moraleDelta: 5,
          chemistryDelta: 1,
          boardDelta: -1,
          fanDelta: 4,
          pressTension: true,
          reactionNote: 'Moral subiu, mas a imprensa promete cobrar essa declaração.',
          headline: `${speakerTitle} rebate críticas após ${scoreStr} pelo ${competition.shortName}`,
        },
      ],
    };
  };

  const pressQuestions: PressBoardQuestion[] = [
    {
      id: 'post-press-q1',
      room: 'press',
      category: 'resultado',
      contextTag: rivalry.isRivalry ? `Clássico ${derbyTitle}` : evalCtx.importanceLabel,
      speakerName: 'Lucas Rezende',
      speakerRole: 'Repórter de Campo · ge',
      prompt:
        outcome === 'win'
          ? `Grande resultado (${scoreStr}) pelo ${competition.shortName}! O que foi determinante para o ${club.shortName} vencer esse duelo de ${evalCtx.importanceLabel.toLowerCase()}?`
          : outcome === 'draw'
          ? `Empate em ${scoreStr} em jogo pesado pelo ${competition.shortName}. Você sai com sensação de ponto ganho ou dois pontos perdidos?`
          : `Derrota dura por ${scoreStr} diante do ${opponentClub.name}. Como explicar esse resultado e evitar que abale a moral do vestiário?`,
      choices:
        outcome === 'win'
          ? [
              {
                id: 'post-w1-squad',
                label: 'Dedicar Vitória ao Elenco & Torcida',
                quote: `"Esse grupo trabalhou demais por uma noite assim. A vitória é dos jogadores e da nossa torcida que empurrou até o fim."`,
                tone: 'positivo',
                moraleDelta: 6,
                chemistryDelta: 4,
                boardDelta: 4,
                fanDelta: 6,
                reactionNote: 'Moral do elenco disparou após o reconhecimento público.',
                headline: `${speakerTitle} exalta entrega do grupo após vitória do ${club.shortName} (${scoreStr})`,
              },
              {
                id: 'post-w1-humble',
                label: 'Celebrar mas Manter Pés no Chão',
                quote: `"Foi uma grande vitória, mas campeonato não acabou hoje. Amanhã já pensamos no próximo adversário."`,
                tone: 'equilibrado',
                moraleDelta: 3,
                chemistryDelta: 2,
                boardDelta: 5,
                fanDelta: 3,
                reactionNote: 'Conselho elogiou o controle emocional pós-vitória.',
                headline: `${speakerTitle} mantém discurso centrado após triunfo sobre o ${opponentClub.shortName}`,
              },
              {
                id: 'post-w1-statement',
                label: 'Afirmar Força na Briga pelo Título',
                quote: `"Mostramos hoje para todo o campeonato do que o ${club.shortName} é capaz em jogo grande."`,
                tone: 'audacioso',
                moraleDelta: 7,
                chemistryDelta: 2,
                boardDelta: 2,
                fanDelta: 5,
                pressTension: true,
                reactionNote: 'Moral e empolgação da torcida em alta; expectativa máxima na imprensa.',
                headline: `"Mostramos nossa força": ${speakerTitle} manda recado após ${scoreStr}`,
              },
            ]
          : outcome === 'draw'
          ? [
              {
                id: 'post-d1-positive',
                label: 'Valorizar Competitividade da Equipe',
                quote: `"Em jogos grandes cada ponto conta. Gostei da entrega dos atletas e vamos construir em cima disso."`,
                tone: 'positivo',
                moraleDelta: 3,
                chemistryDelta: 3,
                boardDelta: 2,
                fanDelta: 2,
                reactionNote: 'Grupo absorveu o empate sem queda de confiança.',
                headline: `${speakerTitle} valoriza ponto somado pelo ${club.shortName} em ${scoreStr}`,
              },
              {
                id: 'post-d1-demand',
                label: 'Cobrar Mais Eficiência nas Finalizações',
                quote: `"Controlamos parte do jogo, mas em decisão não podemos desperdiçar chances. Vamos ajustar isso nos treinos."`,
                tone: 'firme',
                moraleDelta: -1,
                chemistryDelta: 1,
                boardDelta: 3,
                fanDelta: 1,
                reactionNote: 'Elenco sentiu a cobrança construtiva; diretoria aprovou a leitura.',
                headline: `${speakerTitle} cobra capricho ofensivo após empate contra o ${opponentClub.shortName}`,
              },
              {
                id: 'post-d1-shield',
                label: 'Blindar o Grupo e Olhar Adiante',
                quote: `"Ninguém gosta de empatar, mas o grupo lutou muito. A resposta vem na próxima rodada."`,
                tone: 'equilibrado',
                moraleDelta: 4,
                chemistryDelta: 2,
                boardDelta: 1,
                fanDelta: 2,
                reactionNote: 'Ambiente do vestiário permaneceu estável e unido.',
                headline: `${speakerTitle} protege elenco após duelo equilibrado contra o ${opponentClub.shortName}`,
              },
            ]
          : [
              {
                id: 'post-l1-own',
                label: 'Assumir Responsabilidade & Blindar Elenco',
                quote: `"Quando o resultado não vem, a responsabilidade começa em mim. O grupo se dedicou e vai dar a volta por cima."`,
                tone: 'positivo',
                moraleDelta: 5,
                chemistryDelta: 3,
                boardDelta: -1,
                fanDelta: 3,
                reactionNote: 'Jogadores responderam muito bem à proteção pública após a derrota.',
                headline: `${speakerTitle} assume responsabilidade após revés do ${club.shortName} (${scoreStr})`,
              },
              {
                id: 'post-l1-firm',
                label: 'Reconhecer Erros e Prometer Mudanças',
                quote: `"Não fizemos o jogo que a torcida merece. Vamos cobrar internamente e corrigir a postura imediatamente."`,
                tone: 'firme',
                moraleDelta: -2,
                chemistryDelta: 0,
                boardDelta: 4,
                fanDelta: 2,
                reactionNote: 'Diretoria aprovou a autocrítica firme; vestiário em alerta.',
                headline: `${speakerTitle} promete ajustes imediatos no ${club.shortName} após ${scoreStr}`,
              },
              {
                id: 'post-l1-refocus',
                label: 'Virar a Página Sem Dramatizar',
                quote: `"É uma derrota dolorida, mas o campeonato continua aberto. Cabeça erguida porque temos decisão pela frente."`,
                tone: 'equilibrado',
                moraleDelta: 2,
                chemistryDelta: 2,
                boardDelta: 1,
                fanDelta: 1,
                reactionNote: 'Evitou crise interna no pós-jogo.',
                headline: `${speakerTitle} pede reação rápida ao ${club.shortName} após derrota para o ${opponentClub.shortName}`,
              },
            ],
    },
    buildRivalryOrMomentumQuestion(),
    buildTacticalQuestion(),
  ];

  // Conditional Q4: Highlight individual standout / debutant / multi-goal hero
  if (tact.standoutPlayer) {
    const sp = tact.standoutPlayer;
    const feats: string[] = [];
    if (sp.goals > 0) feats.push(`${sp.goals} gol(s)`);
    if (sp.assists > 0) feats.push(`${sp.assists} assistência(s)`);
    if (sp.saves >= 4) feats.push(`${sp.saves} defesas`);
    if (sp.isDebutant) feats.push('estreia com a camisa');
    const featSummary = feats.length > 0 ? feats.join(', ') : `nota ${sp.rating.toFixed(1)}`;

    pressQuestions.push({
      id: 'post-press-standout',
      room: 'press',
      category: 'destaque',
      contextTag: `#${sp.number} ${sp.name}`,
      speakerName: 'Camila Freitas',
      speakerRole: 'Setorista · CNN Esportes',
      prompt: `Um nome chamou atenção em campo: ${sp.name} (${sp.position}, #${sp.number}), que terminou com ${featSummary}. Que peso essa atuação individual tem no esquema do ${club.shortName}?`,
      choices: [
        {
          id: 'post-sp-praise',
          label: `Exaltar Protagonismo de ${sp.name}`,
          quote: `"${sp.name} tem trabalhado no limite nos treinos e hoje colheu os frutos. Decidiu nos momentos mais quentes."`,
          tone: 'positivo',
          moraleDelta: 5,
          chemistryDelta: 2,
          boardDelta: 2,
          fanDelta: 5,
          reactionNote: `${sp.name} virou xodó imediato da torcida após os elogios públicos.`,
          headline: `${speakerTitle} rasga elogios a ${sp.name} após ${featSummary} em ${scoreStr}`,
        },
        {
          id: 'post-sp-collective',
          label: 'Enfatizar o Coletivo Acima do Individual',
          quote: `"O ${sp.name} foi brilhante, mas o mérito é do conjunto que criou o cenário ideal para ele decidir."`,
          tone: 'equilibrado',
          moraleDelta: 3,
          chemistryDelta: 5,
          boardDelta: 3,
          fanDelta: 2,
          reactionNote: 'Química interna cresceu mantendo todos os atletas valorizados.',
          headline: `${speakerTitle} divide brilho de ${sp.name} com todo o elenco do ${club.shortName}`,
        },
        {
          id: 'post-sp-push',
          label: 'Cobrar Regularidade do Destaque',
          quote: `"Tem qualidade para jogar nesse nível todo domingo. Agora o desafio é manter essa entrega em toda a temporada."`,
          tone: 'firme',
          moraleDelta: 1,
          chemistryDelta: 1,
          boardDelta: 4,
          fanDelta: 2,
          reactionNote: 'Comissão evita acomodação e projeta evolução constante.',
          headline: `${speakerTitle} elogia ${sp.name}, mas cobra constância no ${club.shortName}`,
        },
      ],
    });
  }

  const boardQuestions: PressBoardQuestion[] = [
    {
      id: 'post-board-q1',
      room: 'board',
      category: 'diretoria',
      contextTag: rivalry.isRivalry ? derbyTitle : `${tact.formation}`,
      speakerName: 'Presidente Henrique Almeida',
      speakerRole: `Conselho Deliberativo · ${club.name}`,
      prompt:
        outcome === 'win'
          ? `Parabéns pelo triunfo (${scoreStr})${
              rivalry.isRivalry ? ` no ${derbyTitle}` : ''
            }! O conselho aprovou a resposta tática no ${tact.formation}. Como você projeta moral e metas daqui para frente?`
          : outcome === 'draw'
          ? `Empate em ${scoreStr}${
              rivalry.isRivalry ? ` no ${derbyTitle}` : ''
            }. O conselho acompanha os números (Confiança ${boardConfidence}% · ${tact.userPossession}% posse). Qual sua leitura interna?`
          : `A derrota (${scoreStr})${
              rivalry.isRivalry ? ` no ${derbyTitle}` : ''
            } trouxe cobrança na reunião extraordinária do conselho. Como pretende recuperar vestiário e resultado?`,
      choices:
        outcome === 'win'
          ? [
              {
                id: 'post-bw1-share',
                label: 'Dividir Méritos & Reforçar Projeto',
                quote: `"A estrutura que a diretoria nos deu permitiu o grupo chegar inteiro. Seguiremos firmes buscando os objetivos."`,
                tone: 'positivo',
                moraleDelta: 4,
                chemistryDelta: 3,
                boardDelta: 6,
                fanDelta: 2,
                reactionNote: 'Sintonia total entre diretoria, comissão e vestiário.',
                headline: `Diretoria e comissão celebram sintonia após vitória do ${club.shortName}`,
              },
              {
                id: 'post-bw1-push',
                label: 'Pedir Manutenção do Elenco Forte',
                quote: `"Esse grupo provou valor em jogo grande. Manter a base motivada será nossa maior arma."`,
                tone: 'equilibrado',
                moraleDelta: 5,
                chemistryDelta: 2,
                boardDelta: 3,
                fanDelta: 2,
                reactionNote: 'Atletas sentiram prestígio junto à cúpula do clube.',
                headline: `Cúpula do ${club.shortName} promete respaldo para manter elenco vencedor`,
              },
              {
                id: 'post-bw1-hunger',
                label: 'Sinalizar Ambição por Título',
                quote: `"Não vamos relaxar agora. Queremos brigar no topo até o último minuto."`,
                tone: 'audacioso',
                moraleDelta: 4,
                chemistryDelta: 1,
                boardDelta: 4,
                fanDelta: 3,
                reactionNote: 'Conselho aprovou a mentalidade vencedora.',
                headline: `Conselho do ${club.shortName} alinha meta de título após triunfo decisivo`,
              },
            ]
          : [
              {
                id: 'post-bl1-plan',
                label: 'Apresentar Plano Tático de Reação',
                quote: `"Já mapeamos os ajustes de marcação e bola parada no ${tact.formation}. Na próxima rodada o time responde em campo."`,
                tone: 'equilibrado',
                moraleDelta: 3,
                chemistryDelta: 2,
                boardDelta: 5,
                fanDelta: 1,
                reactionNote: 'Diretoria aceitou bem o plano técnico apresentado.',
                headline: `Reunião na diretoria aprova plano de reação do ${club.shortName}`,
              },
              {
                id: 'post-bl1-shield',
                label: 'Pedir Voto de Confiança no Elenco',
                quote: `"Precisamos manter o grupo blindado agora. Pressão desmedida no vestiário só atrapalha a recuperação."`,
                tone: 'positivo',
                moraleDelta: 6,
                chemistryDelta: 3,
                boardDelta: 1,
                fanDelta: 2,
                reactionNote: 'Moral do grupo foi preservada após intervenção junto à diretoria.',
                headline: `${speakerTitle} defende vestiário em reunião com a diretoria do ${club.shortName}`,
              },
              {
                id: 'post-bl1-shake',
                label: 'Endurecer Cobrança no Clube',
                quote: `"Vamos elevar o sarrafo nos treinos e cobrar comprometimento absoluto de quem entra em campo."`,
                tone: 'firme',
                moraleDelta: -1,
                chemistryDelta: 1,
                boardDelta: 6,
                fanDelta: 1,
                reactionNote: 'Diretoria gostou da firmeza; grupo ficou em alerta.',
                headline: `Cúpula e comando do ${club.shortName} adotam postura firme para reagir`,
              },
            ],
    },
  ];

  return {
    timing,
    club,
    opponentClub,
    competition,
    isUserHome,
    homeGoals,
    awayGoals,
    decisiveReasons: evalCtx.reasons,
    importanceLabel: evalCtx.importanceLabel,
    rivalry,
    tacticalInsights: tact.chips,
    pressQuestions,
    boardQuestions,
  };
}

export function applyPressBoardSummaryToCareer(params: {
  career: CareerState;
  opponentClub: Club;
  summary: PressBoardOutcomeSummary;
}): CareerState {
  const { career, opponentClub, summary } = params;
  const club = CLUBS_BY_ID[career.clubId] ?? CLUBS[0];

  const nextMorale = Math.max(
    20,
    Math.min(100, (career.teamMorale ?? 78) + summary.moraleDelta)
  );
  const nextChemistry = Math.max(
    45,
    Math.min(100, (career.teamChemistry ?? 76) + summary.chemistryDelta)
  );
  const nextConfidence = Math.max(
    12,
    Math.min(100, career.boardConfidence + summary.boardDelta)
  );

  const primaryHeadline =
    summary.headlines[0] ??
    `${career.managerName} concede entrevista após agenda com o ${club.shortName}`;

  const newsEntries: CareerNewsItem[] = summary.headlines.slice(0, 2).map((hl, idx) => ({
    id: `news-pb-${Date.now()}-${idx}`,
    category: 'tecnico' as const,
    source: idx === 0 ? ('ge' as const) : ('SporTV' as const),
    headline: hl,
    summary:
      summary.reactions[idx] ??
      `Impacto imediato: Moral ${summary.moraleDelta >= 0 ? '+' : ''}${summary.moraleDelta}% · Diretoria ${summary.boardDelta >= 0 ? '+' : ''}${summary.boardDelta}%.`,
    clubId: club.id,
    timestamp: 'Agora',
  }));

  const newPost: InstaBallPost = {
    id: `ib-pb-${Date.now()}`,
    author: summary.roomUsed === 'board' ? `Bastidores ${club.shortName}` : 'Canal da Imprensa',
    handle: summary.roomUsed === 'board' ? `@conselho_${club.shortName.toLowerCase()}` : '@coletiva_br',
    text: `"${primaryHeadline}" (${summary.moraleDelta >= 0 ? '+' : ''}${summary.moraleDelta}% moral no vestiário).`,
    likes: 1650 + Math.max(0, summary.moraleDelta * 140),
    timestamp: summary.timing === 'pre_match' ? 'Pré-Jogo' : 'Pós-Jogo',
    sentiment: summary.moraleDelta >= 0 ? 'positive' : 'neutral',
  };

  const logEntry: PressBoardLogEntry = {
    id: `pb-log-${Date.now()}`,
    room: summary.roomUsed === 'board' ? 'board' : 'press',
    timing: summary.timing,
    seasonYear: career.seasonYear,
    round: career.seasonState.currentRound,
    opponentName: opponentClub.shortName,
    headline: primaryHeadline,
    moraleDelta: summary.moraleDelta,
    boardDelta: summary.boardDelta,
    chemistryDelta: summary.chemistryDelta,
    timestamp: `T${career.seasonYear} · R${career.seasonState.currentRound}`,
  };

  return {
    ...career,
    teamMorale: nextMorale,
    teamChemistry: nextChemistry,
    boardConfidence: nextConfidence,
    pressTensionNextMatch:
      summary.timing === 'pre_match'
        ? summary.pressTension || career.pressTensionNextMatch
        : false,
    internalBonusActive:
      summary.grantWinBonus ? true : career.internalBonusActive,
    squad: career.squad.map((p) => ({
      ...p,
      morale: Math.max(20, Math.min(100, (p.morale ?? 76) + summary.moraleDelta)),
    })),
    careerNews: [...newsEntries, ...(career.careerNews ?? [])].slice(0, 14),
    socialFeed: [newPost, ...(career.socialFeed ?? [])].slice(0, 12),
    pressBoardHistory: [logEntry, ...(career.pressBoardHistory ?? [])].slice(0, 20),
  };
}

export function applyPressBoardSummaryToPlayerCareer(params: {
  state: PlayerCareerState;
  club: Club;
  summary: PressBoardOutcomeSummary;
}): PlayerCareerState {
  const { state, club, summary } = params;

  const trustDelta = Math.round(summary.boardDelta * 0.8 + summary.chemistryDelta * 0.4);
  const fanDelta = summary.fanDelta || Math.round(summary.moraleDelta * 0.6);

  const newsEntries: CareerNewsItem[] = summary.headlines.slice(0, 2).map((hl, idx) => ({
    id: `pc-pb-${Date.now()}-${idx}`,
    category: 'tecnico' as const,
    source: 'ge' as const,
    headline: hl,
    summary:
      summary.reactions[idx] ??
      `Repercussão: Moral/Torcida ${fanDelta >= 0 ? '+' : ''}${fanDelta}% · Confiança do Clube ${trustDelta >= 0 ? '+' : ''}${trustDelta}%.`,
    clubId: club.id,
    timestamp: 'Agora',
  }));

  return {
    ...state,
    coachTrust: Math.max(15, Math.min(100, state.coachTrust + trustDelta)),
    fanPopularity: Math.max(5, Math.min(100, state.fanPopularity + fanDelta)),
    energy: Math.max(
      40,
      Math.min(100, state.energy + (summary.moraleDelta > 3 ? 2 : 0))
    ),
    news: [...newsEntries, ...state.news].slice(0, 14),
  };
}

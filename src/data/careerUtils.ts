import type {
  BoardObjective,
  BrazilianDivision,
  BrazilianRegion,
  CareerAchievement,
  CareerDivisionChangeRecord,
  CareerMatchTrendPoint,
  CareerNewsItem,
  CareerSeasonSummary,
  CareerState,
  CareerStrategyId,
  ChampionSquadMember,
  Club,
  ClubFacilities,
  Competition,
  CompetitionSeasonState,
  CustomPlayerProfile,
  FinancialLedgerEntry,
  Fixture,
  FormationId,
  HairStyle,
  HeadToHeadRecord,
  IncomingTransferOffer,
  InstaBallPost,
  MatchPlayerPerformance,
  MatchStats,
  PlayerPosition,
  PreMatchReport,
  RefereeStrictness,
  SeasonAwardWinners,
  SquadPlayer,
  StaffMember,
  SubstitutionPlan,
  TacticalPreset,
  TeamTactics,
  TransferTarget,
  WeeklyTrainingFocus,
  YouthProspect,
  YouthScoutMission,
} from '../types/football.ts';
import {
  CLUBS,
  CLUBS_BY_ID,
  COMPETITIONS,
  COMPETITIONS_BY_ID,
  createSeasonState,
} from './brazilianFootball.ts';

export const DEFAULT_SUBSTITUTION_PLAN: SubstitutionPlan = {
  strategy: 'balanced',
  fatigueThreshold: 62,
  minSubMinute: 56,
  autoSubOnYellowOrKnock: true,
  plannedSubs: [],
};

export const DEFAULT_TACTICS: TeamTactics = {
  formation: '4-3-3',
  mentality: 'balanced',
  passingStyle: 'mixed',
  pressing: 60,
  lineHeight: 55,
  substitutionPlan: { ...DEFAULT_SUBSTITUTION_PLAN },
};

/**
 * Normalized tactical anchors in half-pitch coordinates for Home team attacking +X.
 * x: -0.95 (own goal) .. +0.75 (attacking third)
 * z: -0.88 (left wing) .. +0.88 (right wing)
 */
export interface FormationSlot {
  label: string;
  x: number;
  z: number;
  role: 'gk' | 'def' | 'mid' | 'att';
}

export const FORMATIONS: Record<FormationId, FormationSlot[]> = {
  '4-3-3': [
    { label: 'GOL', x: -0.94, z: 0, role: 'gk' },
    { label: 'LD', x: -0.66, z: 0.65, role: 'def' },
    { label: 'ZAG', x: -0.72, z: 0.22, role: 'def' },
    { label: 'ZAG', x: -0.72, z: -0.22, role: 'def' },
    { label: 'LE', x: -0.66, z: -0.65, role: 'def' },
    { label: 'VOL', x: -0.38, z: 0.0, role: 'mid' },
    { label: 'MC', x: -0.22, z: 0.42, role: 'mid' },
    { label: 'MEI', x: -0.18, z: -0.42, role: 'mid' },
    { label: 'PD', x: 0.16, z: 0.62, role: 'att' },
    { label: 'PE', x: 0.16, z: -0.62, role: 'att' },
    { label: 'CA', x: 0.28, z: 0.0, role: 'att' },
  ],
  '4-4-2': [
    { label: 'GOL', x: -0.94, z: 0, role: 'gk' },
    { label: 'LD', x: -0.68, z: 0.66, role: 'def' },
    { label: 'ZAG', x: -0.74, z: 0.22, role: 'def' },
    { label: 'ZAG', x: -0.74, z: -0.22, role: 'def' },
    { label: 'LE', x: -0.68, z: -0.66, role: 'def' },
    { label: 'MD', x: -0.28, z: 0.64, role: 'mid' },
    { label: 'MC', x: -0.34, z: 0.2, role: 'mid' },
    { label: 'MC', x: -0.34, z: -0.2, role: 'mid' },
    { label: 'ME', x: -0.28, z: -0.64, role: 'mid' },
    { label: 'SA', x: 0.22, z: 0.24, role: 'att' },
    { label: 'CA', x: 0.25, z: -0.24, role: 'att' },
  ],
  '4-2-3-1': [
    { label: 'GOL', x: -0.94, z: 0, role: 'gk' },
    { label: 'LD', x: -0.66, z: 0.65, role: 'def' },
    { label: 'ZAG', x: -0.73, z: 0.22, role: 'def' },
    { label: 'ZAG', x: -0.73, z: -0.22, role: 'def' },
    { label: 'LE', x: -0.66, z: -0.65, role: 'def' },
    { label: 'VOL', x: -0.42, z: 0.22, role: 'mid' },
    { label: 'VOL', x: -0.42, z: -0.22, role: 'mid' },
    { label: 'MEI', x: -0.05, z: 0.0, role: 'mid' },
    { label: 'PD', x: 0.05, z: 0.62, role: 'att' },
    { label: 'PE', x: 0.05, z: -0.62, role: 'att' },
    { label: 'CA', x: 0.3, z: 0.0, role: 'att' },
  ],
  '3-5-2': [
    { label: 'GOL', x: -0.94, z: 0, role: 'gk' },
    { label: 'ZAG', x: -0.72, z: 0.45, role: 'def' },
    { label: 'ZAG', x: -0.75, z: 0.0, role: 'def' },
    { label: 'ZAG', x: -0.72, z: -0.45, role: 'def' },
    { label: 'ALD', x: -0.22, z: 0.72, role: 'mid' },
    { label: 'ALE', x: -0.22, z: -0.72, role: 'mid' },
    { label: 'VOL', x: -0.42, z: 0.16, role: 'mid' },
    { label: 'MC', x: -0.24, z: -0.18, role: 'mid' },
    { label: 'MEI', x: -0.06, z: 0.02, role: 'mid' },
    { label: 'SA', x: 0.22, z: 0.26, role: 'att' },
    { label: 'CA', x: 0.26, z: -0.24, role: 'att' },
  ],
  '5-3-2': [
    { label: 'GOL', x: -0.94, z: 0, role: 'gk' },
    { label: 'ALD', x: -0.58, z: 0.72, role: 'def' },
    { label: 'ZAG', x: -0.75, z: 0.38, role: 'def' },
    { label: 'ZAG', x: -0.77, z: 0.0, role: 'def' },
    { label: 'ZAG', x: -0.75, z: -0.38, role: 'def' },
    { label: 'ALE', x: -0.58, z: -0.72, role: 'def' },
    { label: 'VOL', x: -0.38, z: 0.0, role: 'mid' },
    { label: 'MC', x: -0.26, z: 0.36, role: 'mid' },
    { label: 'MC', x: -0.26, z: -0.36, role: 'mid' },
    { label: 'SA', x: 0.18, z: 0.25, role: 'att' },
    { label: 'CA', x: 0.22, z: -0.25, role: 'att' },
  ],
};

export const CAREER_STRATEGIES: {
  id: CareerStrategyId;
  title: string;
  subtitle: string;
  bonusDesc: string;
}[] = [
  {
    id: 'base_talent',
    title: 'Fábrica de Craques',
    subtitle: 'Foco nas categorias de base e evolução rápida de jovens.',
    bonusDesc: '+35% evolução nos treinos da base e maior potencial Sub-20.',
  },
  {
    id: 'jogo_bonito',
    title: 'Futebol Arte & Ofensivo',
    subtitle: 'Posse de bola, pressão alta e ataque envolvente.',
    bonusDesc: 'Impulso ofensivo para atacantes e meias de criação.',
  },
  {
    id: 'eficiencia_tatica',
    title: 'Solidez & Eficiência',
    subtitle: 'Gestão financeira austera e defesa compacta.',
    bonusDesc: '+25% orçamento inicial e menor custo salarial nas contratações.',
  },
  {
    id: 'hegemonia_nacional',
    title: 'Projeto Campeão',
    subtitle: 'Ambição máxima por títulos estaduais e nacionais.',
    bonusDesc: 'Desbloqueia alvos de elite no Mercado da Bola.',
  },
];

export function computeOverallFromAttributes(attrs: CustomPlayerProfile['attributes'], pos: PlayerPosition): number {
  const { pace, shooting, passing, dribbling, defending, physical } = attrs;
  if (pos === 'GOL') {
    return Math.round((defending * 0.4 + physical * 0.3 + passing * 0.2 + pace * 0.1));
  }
  if (pos === 'ZAG') {
    return Math.round(defending * 0.38 + physical * 0.28 + passing * 0.16 + pace * 0.18);
  }
  if (pos === 'LD' || pos === 'LE') {
    return Math.round(pace * 0.26 + defending * 0.26 + passing * 0.22 + dribbling * 0.14 + physical * 0.12);
  }
  if (pos === 'VOL') {
    return Math.round(defending * 0.28 + passing * 0.26 + physical * 0.22 + dribbling * 0.14 + pace * 0.1);
  }
  if (pos === 'MEI') {
    return Math.round(passing * 0.3 + dribbling * 0.28 + shooting * 0.2 + pace * 0.14 + physical * 0.08);
  }
  return Math.round(shooting * 0.32 + pace * 0.24 + dribbling * 0.24 + physical * 0.12 + passing * 0.08);
}

export function customProfileToSquadPlayer(profile: CustomPlayerProfile): SquadPlayer {
  const ovr = computeOverallFromAttributes(profile.attributes, profile.position);
  const weightKg =
    profile.weightKg ??
    (profile.buildType === 'esguio'
      ? 66
      : profile.buildType === 'robusto'
      ? 92
      : profile.buildType === 'forte'
      ? 87
      : profile.buildType === 'musculoso'
      ? 81
      : 75);
  const muscleTone =
    profile.muscleTone ??
    (profile.buildType === 'musculoso'
      ? 88
      : profile.buildType === 'forte'
      ? 80
      : profile.buildType === 'robusto'
      ? 72
      : profile.buildType === 'atletico'
      ? 70
      : 54);
  const baseBuildScale =
    profile.buildType === 'esguio'
      ? 0.9
      : profile.buildType === 'robusto'
      ? 1.18
      : profile.buildType === 'forte'
      ? 1.13
      : profile.buildType === 'musculoso'
      ? 1.1
      : 1.0;
  const buildScale = Number(
    Math.max(0.84, Math.min(1.24, baseBuildScale + ((weightKg - 75) / 100) * 0.35)).toFixed(3)
  );
  const heightScale = Math.max(0.9, Math.min(1.15, profile.heightCm / 178));

  const mv = Math.max(4, Math.round((ovr - 55) * 1.4));
  return {
    id: 'custom-user-player',
    number: profile.number,
    name: profile.name.trim() || 'Craque BR',
    position: profile.position,
    rating: ovr,
    pace: profile.attributes.pace,
    shooting: profile.attributes.shooting,
    passing: profile.attributes.passing,
    dribbling: profile.attributes.dribbling,
    defending: profile.attributes.defending,
    physical: profile.attributes.physical,
    age: 19,
    potential: Math.min(96, ovr + 10),
    marketValue: mv,
    wageThousands: Math.round(mv * 16 + 35),
    contractYears: 4,
    releaseClauseMillions: Math.round(mv * 2.5 * 10) / 10,
    onLoanFromClubId: null,
    skinTone: profile.skinTone,
    hairColor: profile.hairColor,
    hairStyle: profile.hairStyle,
    beardStyle: profile.beardStyle,
    bootColor: profile.bootColor,
    heightCm: profile.heightCm,
    weightKg,
    muscleTone,
    heightScale,
    buildScale,
    bodyType: profile.buildType,
    preferredFoot: profile.preferredFoot,
    skillMoves: profile.skillMoves ?? 4,
    weakFoot: profile.weakFoot ?? 4,
    workRateAtt: profile.workRateAtt ?? 'Alto',
    workRateDef: profile.workRateDef ?? 'Médio',
    fcPlayStyle: profile.fcPlayStyle ?? 'finesse_shot',
    runningStyle: profile.runningStyle ?? 'explosivo',
    shootingStyle: profile.shootingStyle ?? 'colocado',
    celebrationStyle: profile.celebrationStyle ?? 'passinho_jamal',
    isCustomPlayer: true,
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
      avgRating: 6.8,
    },
    careerStats: {
      matches: 0,
      goals: 0,
      assists: 0,
      saves: 0,
      tackles: 0,
      titles: 0,
    },
  };
}

export function mergeCustomPlayerIntoSquad(baseSquad: SquadPlayer[], customProfile: CustomPlayerProfile | null): SquadPlayer[] {
  if (!customProfile) return baseSquad;
  const customPlayer = customProfileToSquadPlayer(customProfile);
  const next = [...baseSquad];
  // Replace slot matching position or last attacker/midfielder
  let targetIdx = next.findIndex((p) => p.position === customPlayer.position);
  if (targetIdx === -1) {
    targetIdx = customPlayer.position === 'GOL' ? 0 : next.length - 1;
  }
  // Ensure shirt number uniqueness among starters
  const existingConflictIdx = next.findIndex((p, i) => i !== targetIdx && p.number === customPlayer.number);
  if (existingConflictIdx !== -1) {
    next[existingConflictIdx] = { ...next[existingConflictIdx], number: 99 };
  }
  next[targetIdx] = customPlayer;
  return next;
}

const YOUTH_FIRST = [
  'Kauã', 'Endrick', 'Estêvão', 'Rayan', 'Breno', 'Matheus', 'Iago', 'Vitor', 'Lohan',
  'Davi', 'Thales', 'João Pedro', 'Cauê', 'Guilherme', 'Yuri', 'Gabriel', 'Heitor', 'Murilo',
];
const YOUTH_LAST = [
  'Oliveira', 'Silva', 'Nascimento', 'Costa', 'Moura', 'Ribeiro', 'Alencar', 'Teixeira',
  'Nogueira', 'Cavalcante', 'Ferreira', 'Cardoso', 'Duarte', 'Santana', 'Mendes',
];
const YOUTH_POS: PlayerPosition[] = ['ATA', 'MEI', 'VOL', 'ZAG', 'LD', 'LE', 'GOL'];
const YOUTH_HAIR: HairStyle[] = ['fade', 'short', 'afro', 'mohawk'];
const SKINS = ['#f2c9ac', '#d9a47e', '#b57b52', '#8c5533', '#5c341d'];
const HAIRS = ['#181512', '#2c221b', '#4d3624', '#8f6b3a'];

const REGION_STATES: Record<BrazilianRegion | 'Todo o Brasil', string[]> = {
  'Todo o Brasil': ['SP', 'RJ', 'MG', 'RS', 'PR', 'BA', 'PE', 'CE', 'GO', 'PA', 'SC', 'DF'],
  Sudeste: ['SP', 'RJ', 'MG', 'ES'],
  Sul: ['RS', 'PR', 'SC'],
  Nordeste: ['BA', 'PE', 'CE', 'RN', 'AL', 'MA', 'PB', 'SE', 'PI'],
  'Centro-Oeste': ['GO', 'MT', 'MS', 'DF'],
  Norte: ['PA', 'AM', 'TO', 'RO', 'AC', 'AP', 'RR'],
};

const TRAITS_BY_POS: Record<PlayerPosition, string[]> = {
  GOL: ['Muralha na Área', 'Pegador de Pênaltis', 'Saída com os Pés'],
  ZAG: ['Xerife Aéreo', 'Desarme Limpo', 'Líder Defensivo'],
  LD: ['Motor pela Direita', 'Cruzamento Preciso', 'Marcação Firme'],
  LE: ['Apoio Ofensivo', 'Velocista de Beirada', 'Cobertura Rápida'],
  VOL: ['Cão de Guarda', 'Box-to-Box', 'Primeiro Passe'],
  MEI: ['Maestro Camisa 10', 'Visão de Jogo', 'Chute de Fora'],
  ATA: ['Finalizador Nato', 'Dribles Curtos', 'Faro de Gol'],
};

const SCOUT_NAMES = [
  'Olheiro Jairzinho', 'Olheiro Zé Roberto', 'Olheiro Paulo Sérgio', 'Olheiro Mauro Galvão',
];

export function getAcademyCapacity(level: 1 | 2 | 3 = 1): number {
  return level === 3 ? 12 : level === 2 ? 9 : 6;
}

export function getAcademyUpgradeCost(currentLevel: 1 | 2 | 3): number {
  return currentLevel === 1 ? 4.5 : 9.0;
}

export function buildYouthAttributes(pos: PlayerPosition, rating: number): NonNullable<YouthProspect['attributes']> {
  const clamp = (v: number) => Math.max(42, Math.min(95, Math.round(v)));
  return {
    pace: clamp(pos === 'GOL' ? rating - 10 : pos === 'LD' || pos === 'LE' || pos === 'ATA' ? rating + 5 : rating + 1),
    shooting: clamp(pos === 'ATA' ? rating + 4 : pos === 'MEI' ? rating : pos === 'GOL' ? 38 : rating - 9),
    passing: clamp(pos === 'MEI' ? rating + 5 : pos === 'VOL' ? rating + 3 : rating - 2),
    dribbling: clamp(pos === 'ATA' || pos === 'MEI' ? rating + 4 : pos === 'GOL' ? 42 : rating - 3),
    defending: clamp(pos === 'ZAG' || pos === 'GOL' ? rating + 4 : pos === 'VOL' || pos === 'LD' || pos === 'LE' ? rating + 1 : rating - 16),
    physical: clamp(pos === 'ZAG' || pos === 'VOL' ? rating + 3 : rating - 2),
  };
}

export function generateYouthProspects(
  club: Club,
  strategy: CareerStrategyId,
  count = 4,
  options?: {
    region?: BrazilianRegion | 'Todo o Brasil';
    positionFocus?: 'ALL' | PlayerPosition;
    academyLevel?: 1 | 2 | 3;
    signedToAcademy?: boolean;
    scouted?: boolean;
  }
): YouthProspect[] {
  const level = options?.academyLevel ?? 1;
  const potBonus = (strategy === 'base_talent' ? 5 : 0) + (level - 1) * 2;
  const regionStates = REGION_STATES[options?.region ?? 'Todo o Brasil'];
  const signed = options?.signedToAcademy ?? false;
  const scouted = options?.scouted ?? (level >= 3);

  return Array.from({ length: count }).map((_, idx) => {
    const fn = YOUTH_FIRST[Math.floor(Math.random() * YOUTH_FIRST.length)];
    const ln = YOUTH_LAST[Math.floor(Math.random() * YOUTH_LAST.length)];
    const pos =
      options?.positionFocus && options.positionFocus !== 'ALL'
        ? options.positionFocus
        : YOUTH_POS[(idx + Math.floor(Math.random() * YOUTH_POS.length)) % YOUTH_POS.length];
    const baseRating = Math.max(
      56,
      Math.min(73, club.rating.ovr - 14 + Math.floor(Math.random() * 6) + (level - 1))
    );
    const potential = Math.min(95, baseRating + 11 + Math.floor(Math.random() * 10) + potBonus);
    const potLow = Math.max(baseRating + 4, potential - (4 + Math.floor(Math.random() * 4)));
    const potHigh = Math.min(96, potential + 3 + Math.floor(Math.random() * 4));
    const originState =
      options?.region && options.region !== 'Todo o Brasil'
        ? regionStates[Math.floor(Math.random() * regionStates.length)]
        : Math.random() < 0.45
        ? club.state
        : regionStates[Math.floor(Math.random() * regionStates.length)];
    const traits = TRAITS_BY_POS[pos];

    return {
      id: `youth-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${fn} ${ln}`,
      age: 15 + Math.floor(Math.random() * 4),
      position: pos,
      rating: baseRating,
      potential,
      potentialRange: [potLow, potHigh],
      originState,
      skinTone: SKINS[Math.floor(Math.random() * SKINS.length)],
      hairColor: HAIRS[Math.floor(Math.random() * HAIRS.length)],
      hairStyle: YOUTH_HAIR[Math.floor(Math.random() * YOUTH_HAIR.length)],
      trainingProgress: Math.floor(Math.random() * 30),
      preferredFoot: Math.random() < 0.28 ? 'Esquerdo' : 'Direito',
      trait: traits[Math.floor(Math.random() * traits.length)],
      trainingFocus: 'balanced',
      scouted,
      signedToAcademy: signed,
      seasonsInAcademy: signed ? 1 : 0,
      attributes: buildYouthAttributes(pos, baseRating),
    };
  });
}

export function createYouthScoutMission(
  region: BrazilianRegion | 'Todo o Brasil',
  positionFocus: 'ALL' | PlayerPosition,
  academyLevel: 1 | 2 | 3 = 1
): YouthScoutMission {
  const durationRounds = academyLevel >= 3 ? 1 : 2;
  return {
    id: `ymiss-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    region,
    positionFocus,
    durationRounds,
    roundsRemaining: durationRounds,
    scoutName: SCOUT_NAMES[Math.floor(Math.random() * SCOUT_NAMES.length)],
    costMillions: 0.6,
  };
}

function applyTrainingFocusBoost(
  attrs: NonNullable<YouthProspect['attributes']>,
  focus: YouthProspect['trainingFocus'],
  ovrGain: number
): NonNullable<YouthProspect['attributes']> {
  const clamp = (v: number) => Math.max(40, Math.min(96, Math.round(v)));
  const bonus = Math.max(1, ovrGain);
  return {
    pace: clamp(attrs.pace + bonus + (focus === 'physical' || focus === 'attack' ? 1 : 0)),
    shooting: clamp(attrs.shooting + bonus + (focus === 'attack' ? 2 : 0)),
    passing: clamp(attrs.passing + bonus + (focus === 'playmaking' ? 2 : 0)),
    dribbling: clamp(attrs.dribbling + bonus + (focus === 'playmaking' || focus === 'attack' ? 1 : 0)),
    defending: clamp(attrs.defending + bonus + (focus === 'defense' ? 2 : 0)),
    physical: clamp(attrs.physical + bonus + (focus === 'physical' || focus === 'defense' ? 1 : 0)),
  };
}

export function advanceYouthAcademyOnRound(career: CareerState, club: Club): Partial<CareerState> {
  const level = career.academyLevel ?? 1;
  const missions = career.youthScoutMissions ?? [];
  const nextMissions: YouthScoutMission[] = [];
  let nextPool = [...(career.youthScoutPool ?? [])];
  const generatedNews: CareerNewsItem[] = [];

  for (const m of missions) {
    const rem = m.roundsRemaining - 1;
    if (rem <= 0) {
      const count = level >= 2 ? 3 : 2;
      const found = generateYouthProspects(club, career.strategy, count, {
        region: m.region,
        positionFocus: m.positionFocus,
        academyLevel: level,
        signedToAcademy: false,
        scouted: level >= 2,
      });
      nextPool = [...found, ...nextPool].slice(0, 12);
      generatedNews.push({
        id: `news-ymiss-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        category: 'rumor',
        source: 'FSM News',
        headline: `${m.scoutName} descobre ${found.length} jovens talentos no ${m.region}!`,
        summary: `Relatórios disponíveis na aba Base & Promessas para avaliação e assinatura.`,
        clubId: club.id,
        timestamp: 'Agora',
      });
    } else {
      nextMissions.push({ ...m, roundsRemaining: rem });
    }
  }

  // Passive academy weekly training growth for signed prospects
  const passiveGain = 10 + (level - 1) * 5 + (career.strategy === 'base_talent' ? 6 : 0);
  const nextAcademy = career.youthAcademy.map((y) => {
    let prog = y.trainingProgress + passiveGain;
    let rating = y.rating;
    let attrs = y.attributes ?? buildYouthAttributes(y.position, y.rating);
    if (prog >= 100 && rating < y.potential) {
      prog -= 100;
      rating = Math.min(y.potential, rating + 1);
      attrs = applyTrainingFocusBoost(attrs, y.trainingFocus, 1);
    }
    return {
      ...y,
      signedToAcademy: true,
      trainingProgress: Math.min(99, prog),
      rating,
      attributes: attrs,
    };
  });

  return {
    youthAcademy: nextAcademy,
    youthScoutPool: nextPool,
    youthScoutMissions: nextMissions,
    careerNews: generatedNews.length ? [...generatedNews, ...(career.careerNews ?? [])].slice(0, 14) : career.careerNews,
  };
}

export function advanceYouthAcademyOnNewSeason(career: CareerState, club: Club): Partial<CareerState> {
  const level = career.academyLevel ?? 1;
  const baseGrowth = (career.strategy === 'base_talent' ? 3 : 2) + (level - 1);

  const retained: YouthProspect[] = [];
  const agedOutNames: string[] = [];

  for (const y of career.youthAcademy) {
    const nextAge = y.age + 1;
    if (nextAge >= 21) {
      agedOutNames.push(y.name);
      continue;
    }
    const ovrGain = Math.min(y.potential - y.rating, baseGrowth + (y.age <= 17 ? 1 : 0));
    const nextRating = y.rating + Math.max(0, ovrGain);
    const attrs = applyTrainingFocusBoost(
      y.attributes ?? buildYouthAttributes(y.position, y.rating),
      y.trainingFocus,
      Math.max(1, ovrGain)
    );
    retained.push({
      ...y,
      age: nextAge,
      rating: nextRating,
      scouted: true,
      signedToAcademy: true,
      seasonsInAcademy: (y.seasonsInAcademy ?? 1) + 1,
      trainingProgress: Math.min(85, y.trainingProgress + 20),
      attributes: attrs,
    });
  }

  // Refresh scouting pool for the new season
  const freshPool = generateYouthProspects(club, career.strategy, 4, {
    academyLevel: level,
    signedToAcademy: false,
    scouted: level >= 3,
  });

  const extraNews: CareerNewsItem[] = [];
  if (agedOutNames.length > 0) {
    extraNews.push({
      id: `news-ygrad-${Date.now()}`,
      category: 'tecnico',
      source: 'FSM News',
      headline: `${agedOutNames.length} atleta(s) atingiram idade limite no Sub-20 do ${club.shortName}`,
      summary: `${agedOutNames.join(', ')} completaram o ciclo na base sem promoção ao elenco profissional.`,
      clubId: club.id,
      timestamp: 'Agora',
    });
  }

  return {
    youthAcademy: retained,
    youthScoutPool: [...freshPool, ...(career.youthScoutPool ?? []).slice(0, 4)].slice(0, 10),
    careerNews: extraNews.length ? [...extraNews, ...(career.careerNews ?? [])].slice(0, 14) : career.careerNews,
  };
}

export function buildPromotedSeniorPlayer(
  prospect: YouthProspect,
  usedNumbers: Set<number>,
  contractYears = 4
): SquadPlayer {
  let shirtNum = 30;
  while (usedNumbers.has(shirtNum)) shirtNum++;

  const attrs = prospect.attributes ?? buildYouthAttributes(prospect.position, prospect.rating);
  const mv = Math.max(1.5, Math.round((prospect.rating - 54) * 1.15 * 10) / 10);
  const wage = Math.max(14, Math.round(mv * 11 + 16));

  return {
    id: `grad-${prospect.id}`,
    number: shirtNum,
    name: prospect.name,
    position: prospect.position,
    rating: prospect.rating,
    pace: attrs.pace,
    shooting: attrs.shooting,
    passing: attrs.passing,
    dribbling: attrs.dribbling,
    defending: attrs.defending,
    physical: attrs.physical,
    age: prospect.age,
    potential: prospect.potential,
    marketValue: mv,
    wageThousands: wage,
    contractYears,
    releaseClauseMillions: Math.round(mv * 2.8 * 10) / 10,
    skinTone: prospect.skinTone,
    hairColor: prospect.hairColor,
    hairStyle: prospect.hairStyle,
    isYouthGraduate: true,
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
      avgRating: 6.5,
    },
    careerStats: {
      matches: 0,
      goals: 0,
      assists: 0,
      saves: 0,
      tackles: 0,
      titles: 0,
    },
  };
}

export function getPlayerScoutKey(clubId: string, p: Pick<SquadPlayer, 'number' | 'name'>): string {
  return `${clubId}:${p.number}:${p.name}`;
}

export function buildTransferTarget(
  club: Club,
  p: SquadPlayer,
  strategy: CareerStrategyId,
  scouted = false,
  userClub?: Club
): TransferTarget {
  const age = p.age ?? 20 + ((p.number * 3) % 11);
  const potential = p.potential ?? Math.min(94, p.rating + (age <= 22 ? 8 : age <= 26 ? 4 : 1));
  const ageMult = age <= 21 ? 1.24 : age <= 25 ? 1.12 : age <= 29 ? 0.95 : 0.72;
  const divMult = club.isWorldClub
    ? club.rating.ovr >= 85
      ? 1.25
      : club.rating.ovr >= 78
      ? 1.05
      : 0.88
    : club.nationalDivision === 'A'
      ? 1.05
      : club.nationalDivision === 'B'
      ? 0.88
      : club.nationalDivision === 'C'
      ? 0.72
      : club.nationalDivision === 'D'
      ? 0.62
      : 0.55;
  const feeBase = Math.max(
    0.8,
    Math.round((((Math.max(58, p.rating) - 54) ** 1.44) * 0.36 * ageMult * divMult) * 10) / 10
  );
  const fee = strategy === 'eficiencia_tatica' ? Math.round(feeBase * 0.86 * 10) / 10 : feeBase;
  const loanFee = Math.max(0.3, Math.round(fee * 0.22 * 10) / 10);
  const releaseClause = Math.round(fee * 2.35 * 10) / 10;
  const contractYears = p.contractYears ?? 1 + (p.number % 4);
  const wage = Math.max(18, Math.round(fee * 17 + 28));

  const userOvr = userClub?.rating.ovr ?? 76;
  let willingness: 'high' | 'medium' | 'low' = 'medium';
  if (userOvr >= club.rating.ovr + 3 || contractYears <= 1 || p.rating <= 72) {
    willingness = 'high';
  } else if (club.rating.ovr >= userOvr + 5 && p.rating >= 79) {
    willingness = 'low';
  }

  const preferredRole: 'Titular Absoluto' | 'Rodízio' | 'Promessa' =
    age <= 21 && p.rating < 75
      ? 'Promessa'
      : p.rating >= Math.max(75, userOvr - 1)
      ? 'Titular Absoluto'
      : 'Rodízio';

  return {
    id: `tr-${club.id}-${p.number}-${p.name.slice(0, 4).replace(/\s+/g, '')}`,
    player: {
      ...p,
      age,
      potential,
      dribbling: p.dribbling ?? Math.min(93, p.passing + 2),
      defending: p.defending ?? (p.position === 'ZAG' || p.position === 'VOL' ? p.rating + 2 : Math.max(35, p.rating - 14)),
      physical: p.physical ?? Math.min(92, p.rating),
      marketValue: fee,
      wageThousands: wage,
      contractYears,
      releaseClauseMillions: releaseClause,
    },
    fromClubId: club.id,
    fee,
    loanFee,
    wage,
    releaseClause,
    contractYears,
    scouted,
    willingness,
    preferredRole,
  };
}

export function generateTransferMarket(
  userClubId: string,
  strategy: CareerStrategyId,
  scoutedKeys: string[] = []
): TransferTarget[] {
  const candidates: TransferTarget[] = [];
  const userClub = CLUBS_BY_ID[userClubId];
  const scoutSet = new Set(scoutedKeys);
  const otherClubs = CLUBS.filter((c) => c.id !== userClubId && !c.isNationalTeam).sort(
    () => Math.random() - 0.5
  );
  const maxClubs = strategy === 'hegemonia_nacional' ? 26 : 22;

  for (const club of otherClubs.slice(0, maxClubs)) {
    const p = club.squad[Math.floor(Math.random() * club.squad.length)];
    const isPreScouted = scoutSet.has(getPlayerScoutKey(club.id, p)) || candidates.length < 4;
    candidates.push(buildTransferTarget(club, p, strategy, isPreScouted, userClub));
  }
  return candidates.sort((a, b) => b.player.rating - a.player.rating);
}

export interface ScoutSearchFilters {
  query: string;
  division: 'Todos' | 'A' | 'B' | 'C' | 'D' | 'sem_divisao' | 'internacional';
  clubId: string;
  position: 'ALL' | PlayerPosition;
  ageGroup: 'ALL' | 'u21' | 'prime' | 'vet';
  minOvr: number;
  focusAttr: 'rating' | 'pace' | 'shooting' | 'passing' | 'dribbling' | 'defending';
}

export function formatClubDivisionLabel(
  club: Club | undefined,
  overrideDivision?: BrazilianDivision
): string {
  if (!club) return 'Mundo';
  if (club.isNationalTeam) {
    return 'Seleção · Copa do Mundo';
  }
  if (club.isWorldClub) {
    return club.leagueName ?? club.countryName ?? 'Liga Mundial';
  }
  const div = overrideDivision ?? club.nationalDivision ?? 'A';
  if (div === 'sem_divisao') return 'Sem Divisão';
  return `Série ${div}`;
}

export function searchAllClubsForScouting(
  userClubId: string,
  strategy: CareerStrategyId,
  filters: ScoutSearchFilters,
  scoutedKeys: string[] = []
): TransferTarget[] {
  const userClub = CLUBS_BY_ID[userClubId];
  const scoutSet = new Set(scoutedKeys);
  const q = filters.query.trim().toLowerCase();
  const matches: TransferTarget[] = [];

  for (const club of CLUBS) {
    if (club.id === userClubId || club.isNationalTeam) continue;
    if (filters.division === 'internacional') {
      if (!club.isWorldClub) continue;
    } else if (filters.division !== 'Todos') {
      if (club.isWorldClub || (club.nationalDivision ?? 'A') !== filters.division) continue;
    }
    if (filters.clubId !== 'ALL' && club.id !== filters.clubId) continue;

    const clubMatchesQuery =
      !q ||
      club.name.toLowerCase().includes(q) ||
      club.shortName.toLowerCase().includes(q) ||
      club.state.toLowerCase().includes(q) ||
      club.city.toLowerCase().includes(q) ||
      (club.countryName?.toLowerCase().includes(q) ?? false) ||
      (club.leagueName?.toLowerCase().includes(q) ?? false);

    for (const p of club.squad) {
      if (filters.position !== 'ALL' && p.position !== filters.position) continue;
      if (p.rating < filters.minOvr) continue;

      const age = p.age ?? 20 + ((p.number * 3) % 11);
      if (filters.ageGroup === 'u21' && age > 21) continue;
      if (filters.ageGroup === 'prime' && (age < 22 || age > 27)) continue;
      if (filters.ageGroup === 'vet' && age < 28) continue;

      if (q && !clubMatchesQuery && !p.name.toLowerCase().includes(q)) continue;

      const isScouted = scoutSet.has(getPlayerScoutKey(club.id, p));
      matches.push(buildTransferTarget(club, p, strategy, isScouted, userClub));
    }
  }

  const attr = filters.focusAttr;
  return matches
    .sort((a, b) => {
      const av = attr === 'rating' ? a.player.rating : a.player[attr] ?? a.player.rating;
      const bv = attr === 'rating' ? b.player.rating : b.player[attr] ?? b.player.rating;
      return bv - av || b.player.rating - a.player.rating;
    })
    .slice(0, 60);
}

export interface ClubOfferEvalResult {
  status: 'accepted' | 'counter' | 'rejected';
  message: string;
  counterFee?: number;
  effectiveCashNeeded: number;
}

export function evaluateClubTransferOffer(params: {
  target: TransferTarget;
  sellerClub: Club | undefined;
  offerFee: number;
  swapPlayer: SquadPlayer | null;
  sellOnPct: number;
  isScouted: boolean;
}): ClubOfferEvalResult {
  const { target, sellerClub, offerFee, swapPlayer, sellOnPct, isScouted } = params;
  const swapCredit = swapPlayer
    ? Math.round((swapPlayer.marketValue ?? Math.max(1, (swapPlayer.rating - 56) * 0.8)) * 0.85 * 10) / 10
    : 0;
  const sellOnFlex = sellOnPct >= 20 ? 0.08 : sellOnPct >= 15 ? 0.05 : sellOnPct >= 10 ? 0.03 : 0;
  const scoutFlex = isScouted ? 0.04 : 0;
  const minThresholdRatio = Math.max(0.76, 0.92 - sellOnFlex - scoutFlex);
  const minimumPackage = Math.round(target.fee * minThresholdRatio * 10) / 10;
  const totalPackage = Math.round((offerFee + swapCredit) * 10) / 10;
  const sellerName = sellerClub?.shortName ?? 'Clube vendedor';

  if (totalPackage >= minimumPackage) {
    return {
      status: 'accepted',
      message: `${sellerName} aceitou a proposta de R$ ${offerFee.toFixed(1)}M${swapPlayer ? ` + ${swapPlayer.name}` : ''}${sellOnPct > 0 ? ` + ${sellOnPct}% de revenda` : ''}!`,
      effectiveCashNeeded: offerFee,
    };
  }

  const gapRatio = totalPackage / Math.max(0.5, target.fee);
  const suggestedTotal = Math.round(Math.max(minimumPackage, target.fee * 0.95) * 10) / 10;
  const suggestedCash = Math.max(0.5, Math.round((suggestedTotal - swapCredit) * 10) / 10);

  if (gapRatio >= 0.72) {
    return {
      status: 'counter',
      counterFee: suggestedCash,
      effectiveCashNeeded: offerFee,
      message: `${sellerName} recusou R$ ${offerFee.toFixed(1)}M, mas topa fechar por R$ ${suggestedCash.toFixed(1)}M${swapPlayer ? ` com ${swapPlayer.name} incluso` : ''}.`,
    };
  }

  return {
    status: 'rejected',
    counterFee: suggestedCash,
    effectiveCashNeeded: offerFee,
    message: `${sellerName} considerou a oferta muito abaixo do mercado (pedida mínima estimada: R$ ${suggestedCash.toFixed(1)}M).`,
  };
}

export interface AgentOfferEvalResult {
  status: 'accepted' | 'counter' | 'rejected';
  message: string;
  counterWage?: number;
}

export function evaluateAgentContractOffer(params: {
  target: TransferTarget;
  wage: number;
  years: number;
  role: 'Titular Absoluto' | 'Rodízio' | 'Promessa';
  signingBonusMillions: number;
}): AgentOfferEvalResult {
  const { target, wage, years, role, signingBonusMillions } = params;
  const preferred = target.preferredRole ?? 'Rodízio';
  const roleFactor =
    role === 'Titular Absoluto'
      ? 0.94
      : role === preferred
      ? 0.98
      : preferred === 'Titular Absoluto'
      ? 1.14
      : 1.03;
  const bonusRelief = Math.min(0.15, signingBonusMillions * 0.08);
  const willingnessFlex =
    target.willingness === 'high' ? 0.92 : target.willingness === 'low' ? 1.08 : 1.0;

  const minWage = Math.max(
    18,
    Math.round(target.wage * roleFactor * willingnessFlex * (0.92 - bonusRelief))
  );

  if (wage >= minWage && years >= 1) {
    return {
      status: 'accepted',
      message: `Empresário de ${target.player.name} aprovou os termos: ${years} ano(s), salário de R$ ${wage} mil/mês (${role}).`,
    };
  }

  if (wage >= minWage * 0.78) {
    return {
      status: 'counter',
      counterWage: minWage,
      message: `Empresário pediu ajuste salarial para R$ ${minWage} mil/mês (ou melhore o papel/luvas).`,
    };
  }

  return {
    status: 'rejected',
    counterWage: minWage,
    message: `Proposta salarial muito baixa para o padrão de ${target.player.name}. Mínimo aceito: R$ ${minWage} mil/mês.`,
  };
}

export function generateOfferForListedPlayer(
  userClubId: string,
  player: SquadPlayer,
  isLoan: boolean
): IncomingTransferOffer {
  const rivals = CLUBS.filter((c) => c.id !== userClubId && c.rating.ovr >= 68).sort(
    () => Math.random() - 0.5
  );
  const buyer = rivals[0] ?? CLUBS.find((c) => c.id !== userClubId) ?? CLUBS[0];
  const baseVal = player.marketValue ?? Math.max(1.2, (player.rating - 56) * 0.95);
  const offerFeeMillions = isLoan
    ? Math.max(0.4, Math.round(baseVal * 0.24 * 10) / 10)
    : Math.max(0.8, Math.round(baseVal * (0.94 + Math.random() * 0.26) * 10) / 10);

  return {
    id: `offer-listed-${Date.now()}-${player.number}`,
    playerId: player.id ?? `${userClubId}-p-${player.number}`,
    playerName: player.name,
    fromClubId: buyer.id,
    offerFeeMillions,
    isLoanOffer: isLoan,
    wageSharePct: isLoan ? 80 : 100,
  };
}

export function generateIncomingOffers(userClubId: string, squad: SquadPlayer[]): IncomingTransferOffer[] {
  if (squad.length <= 11) return [];
  const rivals = CLUBS.filter((c) => c.id !== userClubId && c.rating.ovr >= 74).sort(() => Math.random() - 0.5);
  const candidates = squad
    .filter((p) => !p.onLoanFromClubId)
    .sort(() => Math.random() - 0.5)
    .slice(0, 3);

  return candidates.map((p, idx) => {
    const buyer = rivals[idx % rivals.length];
    const baseVal = p.marketValue ?? Math.max(2, (p.rating - 55) * 1.1);
    const isLoanOffer = idx === 2 || (p.age ?? 24) <= 21;
    const offerFeeMillions = isLoanOffer
      ? Math.max(0.5, Math.round(baseVal * 0.22 * 10) / 10)
      : Math.round(baseVal * (0.95 + Math.random() * 0.35) * 10) / 10;

    return {
      id: `offer-${Date.now()}-${idx}-${p.number}`,
      playerId: p.id ?? `${userClubId}-p-${p.number}`,
      playerName: p.name,
      fromClubId: buyer.id,
      offerFeeMillions,
      isLoanOffer,
      wageSharePct: isLoanOffer ? 75 : 100,
    };
  });
}

export function generateInitialCareerNews(club: Club, comp: Competition, managerName: string): CareerNewsItem[] {
  const star = club.squad.find((p) => p.number === 10 || p.number === 9) ?? club.squad[0];
  return [
    {
      id: `news-init-1-${club.id}`,
      category: 'tecnico',
      source: 'ge',
      headline: `${club.name} apresenta ${managerName || 'novo técnico'} para comandar o projeto 2026`,
      summary: `Diretoria aposta em planejamento sólido para o ${comp.shortName} e promete reforços pontuais na janela.`,
      clubId: club.id,
      timestamp: 'Hoje',
    },
    {
      id: `news-init-2-${club.id}`,
      category: 'rumor',
      source: 'Transfermarkt BR',
      headline: `${star?.name ?? 'Camisa 10'} desperta interesse do mercado nacional`,
      summary: `Avaliado em R$ ${(star?.marketValue ?? 12).toFixed(1)}M, atleta tem multa rescisória protegida pelo clube.`,
      clubId: club.id,
      timestamp: 'Agora',
    },
    {
      id: `news-init-3-${club.id}`,
      category: 'resultado',
      source: 'SporTV',
      headline: `Tabela oficial do ${comp.name} já está definida com todos os clubes`,
      summary: `Torcida promete casa cheia em ${club.stadium} na abertura da temporada 2026.`,
      clubId: club.id,
      timestamp: 'Ontem',
    },
  ];
}

export function findStateCompetitionForClub(club: Club): Competition {
  if (club.isNationalTeam) {
    return COMPETITIONS_BY_ID['copa_do_mundo_2026'] ?? COMPETITIONS_BY_ID['world_club_world_cup'];
  }
  if (club.isWorldClub) {
    if (club.leagueId && COMPETITIONS_BY_ID[club.leagueId]) {
      return ensureClubInCompetition(COMPETITIONS_BY_ID[club.leagueId], club.id);
    }
    const worldLeague = COMPETITIONS.find(
      (c) => c.category === 'internacional' && c.format === 'league' && c.clubIds.includes(club.id)
    );
    if (worldLeague) return ensureClubInCompetition(worldLeague, club.id);
    return ensureClubInCompetition(
      COMPETITIONS_BY_ID['world_premier'] ?? COMPETITIONS_BY_ID['world_club_world_cup'],
      club.id
    );
  }
  const exactEst = COMPETITIONS.find(
    (c) => c.category === 'estadual' && c.clubIds.includes(club.id)
  );
  if (exactEst) return ensureClubInCompetition(exactEst, club.id);
  const est = COMPETITIONS.find(
    (c) => c.category === 'estadual' && (c.stateDivisionLevel ?? 1) === (club.stateDivision ?? 1) && c.stateCode === club.state
  );
  if (est) return ensureClubInCompetition(est, club.id);
  const fallbackState = COMPETITIONS.find((c) => c.category === 'estadual' && c.stateCode === club.state);
  return ensureClubInCompetition(fallbackState ?? COMPETITIONS_BY_ID['est_sp'], club.id);
}

export function ensureClubInCompetition(comp: Competition, clubId: string): Competition {
  if (comp.clubIds.includes(clubId)) return comp;
  const trimmed =
    comp.clubIds.length >= 20
      ? comp.clubIds.slice(0, comp.clubIds.length - 1)
      : [...comp.clubIds];
  return {
    ...comp,
    clubIds: [...trimmed, clubId],
  };
}

export function resolveActiveCareerCompetition(
  career: { activeCompetitionId: string; clubId: string; seasonState: CompetitionSeasonState },
  club?: Club
): Competition | null {
  const base = COMPETITIONS_BY_ID[career.activeCompetitionId];
  if (!base) {
    return club ? findNationalCompetitionForClub(club) : null;
  }
  const standingIds = career.seasonState?.standings?.map((s) => s.clubId) ?? [];
  const targetClubId = career.clubId;
  if (standingIds.length > 0 && standingIds.includes(targetClubId)) {
    return {
      ...base,
      clubIds: Array.from(new Set([...standingIds])),
    };
  }
  return ensureClubInCompetition(base, targetClubId);
}

export function findNationalCompetitionForClub(
  club: Club,
  overrideDivision?: BrazilianDivision
): Competition {
  if (club.isNationalTeam) {
    return COMPETITIONS_BY_ID['copa_do_mundo_2026'] ?? COMPETITIONS_BY_ID['world_club_world_cup'];
  }
  if (club.isWorldClub) {
    if (club.continent === 'Europa') {
      return COMPETITIONS_BY_ID['world_champions_league'] ?? COMPETITIONS_BY_ID['world_club_world_cup'];
    }
    if (club.continent === 'América do Sul') {
      return COMPETITIONS_BY_ID['world_libertadores'] ?? COMPETITIONS_BY_ID['world_club_world_cup'];
    }
    return COMPETITIONS_BY_ID['world_club_world_cup'] ?? COMPETITIONS_BY_ID['world_champions_league'];
  }

  const effectiveDiv = overrideDivision ?? club.nationalDivision;
  const divToCompId: Record<BrazilianDivision, string> = {
    A: 'brasileirao_a',
    B: 'brasileirao_b',
    C: 'brasileirao_c',
    D: 'brasileirao_d',
    sem_divisao: 'copa_sem_divisao',
  };

  if (effectiveDiv && divToCompId[effectiveDiv]) {
    const base = COMPETITIONS_BY_ID[divToCompId[effectiveDiv]];
    if (base) return ensureClubInCompetition(base, club.id);
  }

  const nat = COMPETITIONS.find(
    (c) =>
      ['brasileirao_a', 'brasileirao_b', 'brasileirao_c', 'brasileirao_d'].includes(c.id) &&
      c.clubIds.includes(club.id)
  );
  if (nat) return nat;
  const fallback = COMPETITIONS_BY_ID['copa_sem_divisao'] ?? COMPETITIONS_BY_ID['brasileirao_d'];
  return ensureClubInCompetition(fallback, club.id);
}

const DIVISION_LADDER: BrazilianDivision[] = ['sem_divisao', 'D', 'C', 'B', 'A'];

export function computeCareerFinishPosition(
  seasonState: CompetitionSeasonState,
  comp: Competition | null,
  clubId: string
): number {
  const standings = seasonState.standings;
  if (!standings.length) return 1;

  if (comp?.format === 'knockout') {
    if (seasonState.championId === clubId) return 1;
    const maxRoundByClub: Record<string, number> = {};
    for (const s of standings) maxRoundByClub[s.clubId] = 0;
    for (const fx of seasonState.fixtures) {
      if (!fx.played) continue;
      maxRoundByClub[fx.homeId] = Math.max(maxRoundByClub[fx.homeId] ?? 0, fx.round);
      maxRoundByClub[fx.awayId] = Math.max(maxRoundByClub[fx.awayId] ?? 0, fx.round);
    }
    const ranked = [...standings].sort((a, b) => {
      if (seasonState.championId === a.clubId && seasonState.championId !== b.clubId) return -1;
      if (seasonState.championId === b.clubId && seasonState.championId !== a.clubId) return 1;
      const ra = maxRoundByClub[a.clubId] ?? 0;
      const rb = maxRoundByClub[b.clubId] ?? 0;
      if (rb !== ra) return rb - ra;
      if (b.points !== a.points) return b.points - a.points;
      if (b.won !== a.won) return b.won - a.won;
      if (b.gd !== a.gd) return b.gd - a.gd;
      return b.gf - a.gf;
    });
    const idx = ranked.findIndex((r) => r.clubId === clubId);
    return idx >= 0 ? idx + 1 : ranked.length;
  }

  const idx = standings.findIndex((s) => s.clubId === clubId);
  return idx >= 0 ? idx + 1 : standings.length;
}

export function evaluateSeasonDivisionChange(params: {
  club: Club;
  comp: Competition | null;
  seasonState: CompetitionSeasonState;
  seasonYear: number;
  currentDivision?: BrazilianDivision;
}): {
  nextDivision: BrazilianDivision;
  change: CareerDivisionChangeRecord | null;
} {
  const { club, comp, seasonState, seasonYear, currentDivision } = params;
  const activeDiv: BrazilianDivision = currentDivision ?? club.nationalDivision ?? 'A';
  if (club.isWorldClub || club.isNationalTeam || !comp) {
    return { nextDivision: activeDiv, change: null };
  }

  const isNationalTierComp = [
    'copa_sem_divisao',
    'brasileirao_d',
    'brasileirao_c',
    'brasileirao_b',
    'brasileirao_a',
  ].includes(comp.id);
  if (!isNationalTierComp) {
    return { nextDivision: activeDiv, change: null };
  }

  const finishPos = computeCareerFinishPosition(seasonState, comp, club.id);
  const ladderIdx = DIVISION_LADDER.indexOf(activeDiv);
  const totalTeams = Math.max(1, seasonState.standings.length || comp.clubIds.length);

  // Top 5 (Campeão até 4º ou 5º colocado) sobe 1 divisão!
  if (finishPos <= 5 && ladderIdx >= 0 && ladderIdx < DIVISION_LADDER.length - 1) {
    const nextDiv = DIVISION_LADDER[ladderIdx + 1];
    return {
      nextDivision: nextDiv,
      change: {
        from: activeDiv,
        to: nextDiv,
        type: 'promoted',
        finishPos,
        competitionName: comp.name,
        seasonYear,
      },
    };
  }

  // Rebaixamento: últimos 4 colocados nas ligas nacionais A, B, C ou D
  const relegationCut = Math.max(totalTeams - 3, 17);
  if (comp.format === 'league' && totalTeams >= 12 && finishPos >= relegationCut && ladderIdx > 0) {
    const nextDiv = DIVISION_LADDER[ladderIdx - 1];
    return {
      nextDivision: nextDiv,
      change: {
        from: activeDiv,
        to: nextDiv,
        type: 'relegated',
        finishPos,
        competitionName: comp.name,
        seasonYear,
      },
    };
  }

  return {
    nextDivision: activeDiv,
    change: {
      from: activeDiv,
      to: activeDiv,
      type: 'stayed',
      finishPos,
      competitionName: comp.name,
      seasonYear,
    },
  };
}

export function reconcileSavedCareerDivision(career: CareerState, club: Club): CareerState {
  if (club.isWorldClub || club.isNationalTeam) return career;
  if (career.currentNationalDivision) return career;

  let derivedDiv: BrazilianDivision = club.nationalDivision ?? 'A';
  let recoveredChange: CareerDivisionChangeRecord | null = career.lastDivisionChange ?? null;

  // Replay past national seasons or trophies if user already won/finished top 5 before division tracking existed
  const nationalHistory = (career.seasonHistory ?? [])
    .filter((s) => s.phase === 'nacional')
    .sort((a, b) => a.seasonYear - b.seasonYear);

  if (nationalHistory.length > 0) {
    for (const hist of nationalHistory) {
      const idx = DIVISION_LADDER.indexOf(derivedDiv);
      if ((hist.trophyWon || hist.finishPos <= 5) && idx >= 0 && idx < DIVISION_LADDER.length - 1) {
        const prev = derivedDiv;
        derivedDiv = DIVISION_LADDER[idx + 1];
        recoveredChange = {
          from: prev,
          to: derivedDiv,
          type: 'promoted',
          finishPos: hist.trophyWon ? 1 : hist.finishPos,
          competitionName: hist.competitionName,
          seasonYear: hist.seasonYear,
        };
      }
    }
  } else {
    // Fallback check against trophies earned in prior seasons
    const wonCopaSemDiv = career.trophies.some(
      (t) =>
        t.seasonYear < career.seasonYear &&
        (t.competitionName.toLowerCase().includes('sem divisão') ||
          t.competitionName.toLowerCase().includes('copa nacional'))
    );
    if (wonCopaSemDiv && derivedDiv === 'sem_divisao') {
      derivedDiv = 'D';
      recoveredChange = {
        from: 'sem_divisao',
        to: 'D',
        type: 'promoted',
        finishPos: 1,
        competitionName: 'Copa Nacional — Clubes Sem Divisão',
        seasonYear: career.seasonYear - 1,
      };
    }
  }

  // If user is in a fresh national round (0 matches played) in copa_sem_divisao after already earning Série D, swap immediately!
  const unplayedFreshRound =
    career.phase === 'nacional' &&
    career.activeCompetitionId === 'copa_sem_divisao' &&
    derivedDiv !== 'sem_divisao' &&
    career.seasonState.standings.every((s) => s.played === 0);

  if (unplayedFreshRound) {
    const promotedComp = findNationalCompetitionForClub(club, derivedDiv);
    return {
      ...career,
      currentNationalDivision: derivedDiv,
      lastDivisionChange: recoveredChange,
      activeCompetitionId: promotedComp.id,
      seasonState: createSeasonState(promotedComp, club.id),
      objectives: createCareerObjectives(club, promotedComp, career.seasonYear, career.strategy),
    };
  }

  return {
    ...career,
    currentNationalDivision: derivedDiv,
    lastDivisionChange: recoveredChange,
  };
}

export function createCareerObjectives(
  club: Club,
  comp: Competition,
  seasonYear: number,
  strategy: CareerStrategyId
): BoardObjective[] {
  const topTarget = club.rating.ovr >= 78 ? 2 : club.rating.ovr >= 72 ? 4 : 6;
  const clampedTarget = Math.min(comp.clubIds.length, topTarget);
  return [
    {
      id: 'obj-pos',
      title: `Classificação no ${comp.shortName}`,
      description: `Terminar entre os ${clampedTarget} primeiros colocados.`,
      targetType: 'position',
      targetValue: clampedTarget,
      currentValue: comp.clubIds.length,
      completed: false,
      seasonTarget: seasonYear,
    },
    {
      id: 'obj-goals',
      title: 'Poder Ofensivo',
      description: 'Marcar pelo menos 12 gols na temporada atual.',
      targetType: 'goals',
      targetValue: 12,
      currentValue: 0,
      completed: false,
      seasonTarget: seasonYear,
    },
    {
      id: 'obj-youth',
      title: strategy === 'base_talent' ? 'Integrar 2 Joias da Base' : 'Revelar Talento da Base',
      description:
        strategy === 'base_talent'
          ? 'Promover 2 jogadores das categorias de base para o elenco principal.'
          : 'Promover 1 jovem da base para o elenco principal.',
      targetType: 'youth',
      targetValue: strategy === 'base_talent' ? 2 : 1,
      currentValue: 0,
      completed: false,
      seasonTarget: seasonYear,
    },
  ];
}

export function createInitialCareerState(
  club: Club,
  managerName: string,
  strategy: CareerStrategyId,
  customPlayer: CustomPlayerProfile | null
): CareerState {
  const estadual = findStateCompetitionForClub(club);
  const seasonState = createSeasonState(estadual, club.id);
  const baseBudget = Math.max(12, Math.round((club.rating.ovr - 58) * 3.8));
  const budgetMillions = strategy === 'eficiencia_tatica' ? Math.round(baseBudget * 1.25) : baseBudget;
  const initialSquad = mergeCustomPlayerIntoSquad(
    club.squad.map((p, i) => {
      const mv = p.marketValue ?? Math.max(2, Math.round((p.rating - 56) * 1.1));
      return {
        ...p,
        id: p.id ?? `${club.id}-p-${i}`,
        dribbling: p.dribbling ?? Math.min(92, p.passing + 2),
        defending: p.defending ?? (p.position === 'ZAG' || p.position === 'VOL' ? p.rating + 3 : p.rating - 14),
        physical: p.physical ?? Math.min(90, p.rating),
        age: p.age ?? 21 + ((i * 3) % 10),
        potential: p.potential ?? Math.min(93, p.rating + 4),
        marketValue: mv,
        wageThousands: p.wageThousands ?? Math.round(mv * 16 + 25),
        contractYears: p.contractYears ?? 1 + (i % 4),
        releaseClauseMillions: p.releaseClauseMillions ?? Math.round(mv * 2.4 * 10) / 10,
        stamina: p.stamina ?? 96,
        morale: p.morale ?? 78,
        yellowAccumulated: p.yellowAccumulated ?? 0,
        suspendedMatches: p.suspendedMatches ?? 0,
        seasonStats: p.seasonStats ?? {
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
        },
        careerStats: p.careerStats ?? {
          matches: 25 + i * 7,
          goals: p.position === 'ATA' ? 14 : 3,
          assists: 5,
          saves: p.position === 'GOL' ? 40 : 0,
          tackles: 15,
          titles: 1,
        },
      };
    }),
    customPlayer && customPlayer.assignedClubId === club.id ? customPlayer : null
  );

  const sponsorNames = ['PixBet Nacional', 'Banco Brasil Sports', 'AeroBrasil Energia', 'SuperBet Pro'];
  const sponsorFixed = Math.max(0.4, Math.round((club.rating.ovr - 62) * 0.08 * 10) / 10);
  const sponsorTitleBonus = Math.max(3, Math.round((club.rating.ovr - 60) * 0.45 * 10) / 10);

  return {
    managerName: managerName.trim() || 'Técnico',
    clubId: club.id,
    customClub: club.isCustomClub ? club : undefined,
    currentNationalDivision: club.isWorldClub || club.isNationalTeam ? undefined : (club.nationalDivision ?? 'A'),
    lastDivisionChange: null,
    seasonYear: 2026,
    phase: 'estadual',
    activeCompetitionId: estadual.id,
    seasonState,
    budgetMillions,
    boardConfidence: 75,
    teamMorale: 78,
    teamChemistry: 72,
    difficulty: 'realista',
    internalBonusActive: false,
    wageCapMillions: Math.max(1.8, Math.round((computeSquadMonthlyWageMillions(initialSquad) * 1.45) * 10) / 10),
    bankDebtMillions: 0,
    strategy,
    tactics: {
      ...DEFAULT_TACTICS,
      mentality: strategy === 'jogo_bonito' ? 'attacking' : 'balanced',
      pressing: strategy === 'jogo_bonito' ? 75 : 60,
      tempo: 'balanced',
      width: 'balanced',
      attackerRole: 'pivot',
      midfielderRole: 'box_to_box',
      fullbackRole: 'balanced',
      substitutionPlan: { ...DEFAULT_SUBSTITUTION_PLAN },
    },
    substitutionPlan: { ...DEFAULT_SUBSTITUTION_PLAN },
    squad: initialSquad,
    youthAcademy: generateYouthProspects(club, strategy, 4, { signedToAcademy: true, scouted: true }),
    youthScoutPool: generateYouthProspects(club, strategy, 4, { signedToAcademy: false, scouted: false }),
    youthScoutMissions: [],
    academyLevel: 1,
    transferMarket: generateTransferMarket(club.id, strategy),
    incomingOffers: generateIncomingOffers(club.id, initialSquad),
    careerNews: generateInitialCareerNews(club, estadual, managerName),
    socialFeed: generateInitialInstaBallFeed(club, estadual),
    objectives: createCareerObjectives(club, estadual, 2026, strategy),
    trophies: [],
    trainingPoints: 3,
    youthPromotedCount: 0,
    scoutingPoints: 5,
    scoutedTargetKeys: [],
    shortlistedTargets: [],
    matchHistory: [],
    seasonHistory: [],
    transferWindowOpen: true,
    transferWindowRoundsLeft: 6,
    weeklyTrainingFocus: 'tatico',
    facilities: {
      trainingCenter: 1,
      medicalDept: 1,
      stadiumLevel: 1,
    },
    sponsor: {
      name: sponsorNames[club.name.length % sponsorNames.length],
      fixedPerRound: sponsorFixed,
      titleBonus: sponsorTitleBonus,
    },
    h2hRecords: {},
    captainPlayerId: initialSquad[2]?.id ?? initialSquad[0]?.id,
    penaltyOrderIds: [
      initialSquad[9]?.id ?? '',
      initialSquad[10]?.id ?? '',
      initialSquad[7]?.id ?? '',
      initialSquad[8]?.id ?? '',
      initialSquad[6]?.id ?? '',
    ].filter(Boolean),
    setPieceTakers: {
      penaltyId: initialSquad[9]?.id ?? initialSquad[0]?.id,
      freeKickId: initialSquad[7]?.id ?? initialSquad[0]?.id,
      cornerId: initialSquad[8]?.id ?? initialSquad[0]?.id,
    },
    transferHistory: [],
    financialLedger: [
      {
        id: 'fin-init-1',
        seasonYear: 2026,
        round: 1,
        category: 'patrocinio',
        description: `Verba inicial da temporada (${club.shortName})`,
        deltaMillions: budgetMillions,
      },
    ],
    staff: [
      { role: 'auxiliar', name: 'Carlos Eduardo', level: 1, bonusLabel: '+Entrosamento e tática' },
      { role: 'preparador', name: 'Rodrigo Santana', level: 1, bonusLabel: '+Recuperação física' },
      { role: 'analista', name: 'Lucas Mendes', level: 1, bonusLabel: '+Scout e moral pós-jogo' },
    ],
    tacticalPresets: [
      {
        id: 'preset-ofensivo',
        name: 'Pressão & Ataque',
        tactics: {
          ...DEFAULT_TACTICS,
          formation: '4-3-3',
          mentality: 'attacking',
          passingStyle: 'direct',
          pressing: 82,
          lineHeight: 72,
          tempo: 'fast',
          width: 'wide',
        },
      },
      {
        id: 'preset-retranca',
        name: 'Retranca Letal',
        tactics: {
          ...DEFAULT_TACTICS,
          formation: '5-3-2',
          mentality: 'defensive',
          passingStyle: 'direct',
          pressing: 38,
          lineHeight: 34,
          tempo: 'fast',
          width: 'narrow',
          instructions: { tightMarking: true, fastCounter: true },
        },
      },
    ],
    achievements: [],
    records: {
      biggestWinScore: undefined,
      biggestWinDiff: 0,
      unbeatenStreak: 0,
      bestUnbeatenStreak: 0,
    },
  };
}

export function getPositionFitInfo(
  playerPos: PlayerPosition,
  slotLabel: string
): { label: 'Natural' | 'Adaptado' | 'Improvisado'; penalty: number } {
  const s = slotLabel.toUpperCase();
  if (playerPos === 'GOL') {
    return s === 'GOL'
      ? { label: 'Natural', penalty: 0 }
      : { label: 'Improvisado', penalty: 18 };
  }
  if (s === 'GOL') {
    return { label: 'Improvisado', penalty: 20 };
  }

  const naturalMap: Record<string, PlayerPosition[]> = {
    ZAG: ['ZAG'],
    LD: ['LD'],
    LE: ['LE'],
    ALD: ['LD', 'MEI'],
    ALE: ['LE', 'MEI'],
    VOL: ['VOL', 'ZAG', 'MEI'],
    MC: ['MEI', 'VOL'],
    MEI: ['MEI'],
    MD: ['MEI', 'ATA', 'LD'],
    ME: ['MEI', 'ATA', 'LE'],
    PD: ['ATA', 'MEI'],
    PE: ['ATA', 'MEI'],
    SA: ['ATA', 'MEI'],
    CA: ['ATA'],
  };

  const adaptedMap: Record<string, PlayerPosition[]> = {
    ZAG: ['VOL', 'LD', 'LE'],
    LD: ['LE', 'ZAG', 'VOL'],
    LE: ['LD', 'ZAG', 'VOL'],
    ALD: ['LE', 'VOL', 'ATA'],
    ALE: ['LD', 'VOL', 'ATA'],
    VOL: ['LD', 'LE', 'ATA'],
    MC: ['LD', 'LE', 'ATA'],
    MEI: ['VOL', 'ATA'],
    MD: ['VOL'],
    ME: ['VOL'],
    PD: ['LD', 'VOL'],
    PE: ['LE', 'VOL'],
    SA: ['VOL'],
    CA: ['MEI'],
  };

  if (naturalMap[s]?.includes(playerPos)) return { label: 'Natural', penalty: 0 };
  if (adaptedMap[s]?.includes(playerPos)) return { label: 'Adaptado', penalty: 4 };
  return { label: 'Improvisado', penalty: 10 };
}

export function autoArrangeBestLineup(squad: SquadPlayer[], formation: FormationId): SquadPlayer[] {
  const slots = FORMATIONS[formation];
  const pool = [...squad];
  const picked: (SquadPlayer | null)[] = new Array(slots.length).fill(null);

  // First pass: assign custom player to preferred slot if possible, then pick best fit per slot
  const customIdx = pool.findIndex((p) => p.isCustomPlayer);
  if (customIdx !== -1) {
    const cp = pool[customIdx];
    let bestSlot = -1;
    let bestPen = 999;
    slots.forEach((slot, sIdx) => {
      const fit = getPositionFitInfo(cp.position, slot.label);
      if (fit.penalty < bestPen) {
        bestPen = fit.penalty;
        bestSlot = sIdx;
      }
    });
    if (bestSlot !== -1) {
      picked[bestSlot] = cp;
      pool.splice(customIdx, 1);
    }
  }

  // Assign GK slot first so an outfielder isn't forced into goal
  for (let sIdx = 0; sIdx < slots.length; sIdx++) {
    if (picked[sIdx] || slots[sIdx].role !== 'gk') continue;
    let bestIdx = 0;
    let bestScore = -999;
    pool.forEach((p, idx) => {
      const fit = getPositionFitInfo(p.position, slots[sIdx].label);
      const score = p.rating - fit.penalty * 2;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = idx;
      }
    });
    if (pool.length > 0) {
      picked[sIdx] = pool.splice(bestIdx, 1)[0];
    }
  }

  // Fill remaining outfield starter slots by fit + OVR
  for (let sIdx = 0; sIdx < slots.length; sIdx++) {
    if (picked[sIdx]) continue;
    let bestIdx = 0;
    let bestScore = -999;
    pool.forEach((p, idx) => {
      const fit = getPositionFitInfo(p.position, slots[sIdx].label);
      const score = p.rating - fit.penalty * 2;
      if (score > bestScore) {
        bestScore = score;
        bestIdx = idx;
      }
    });
    if (pool.length > 0) {
      picked[sIdx] = pool.splice(bestIdx, 1)[0];
    }
  }

  const starters = picked.filter((p): p is SquadPlayer => Boolean(p));
  const bench = pool.sort((a, b) => b.rating - a.rating);
  return [...starters, ...bench];
}

export function getClubEffectiveOverall(squad: SquadPlayer[]): number {
  if (!squad.length) return 70;
  const top11 = [...squad].sort((a, b) => b.rating - a.rating).slice(0, 11);
  return Math.round(top11.reduce((acc, p) => acc + p.rating, 0) / top11.length);
}

export function getClubNameShort(clubId: string): string {
  return CLUBS_BY_ID[clubId]?.shortName ?? clubId.toUpperCase().slice(0, 3);
}

export function computeClubMatchRating(params: {
  performances?: MatchPlayerPerformance[];
  goalsFor: number;
  goalsAgainst: number;
  squad: SquadPlayer[];
}): number {
  const { performances, goalsFor, goalsAgainst, squad } = params;
  if (performances && performances.length > 0) {
    const avg = performances.reduce((acc, p) => acc + p.rating, 0) / performances.length;
    return Math.max(5.5, Math.min(9.5, Math.round(avg * 100) / 100));
  }
  const starters = squad.slice(0, 11);
  const baseAvg =
    starters.length > 0
      ? starters.reduce((acc, p) => acc + (p.seasonStats?.avgRating ?? 6.6), 0) / starters.length
      : 6.6;
  const diff = goalsFor - goalsAgainst;
  const scoreAdjust =
    diff > 0
      ? 0.35 + Math.min(0.65, diff * 0.18)
      : diff < 0
      ? -0.35 - Math.min(0.65, Math.abs(diff) * 0.16)
      : goalsFor >= 2
      ? 0.12
      : -0.05;
  return Math.max(5.6, Math.min(9.2, Math.round((baseAvg * 0.55 + 6.6 * 0.45 + scoreAdjust) * 100) / 100));
}

export function createCareerMatchTrendPoint(params: {
  career: CareerState;
  comp: Competition;
  fixtureId?: string;
  round: number;
  homeClubId: string;
  awayClubId: string;
  homeGoals: number;
  awayGoals: number;
  avgRating: number;
  possession?: number;
  shotsOnTarget?: number;
}): CareerMatchTrendPoint {
  const {
    career,
    comp,
    fixtureId,
    round,
    homeClubId,
    awayClubId,
    homeGoals,
    awayGoals,
    avgRating,
    possession,
    shotsOnTarget,
  } = params;
  const isHome = homeClubId === career.clubId;
  const opponentId = isHome ? awayClubId : homeClubId;
  const opponentShort = getClubNameShort(opponentId);
  const goalsFor = isHome ? homeGoals : awayGoals;
  const goalsAgainst = isHome ? awayGoals : homeGoals;
  const result: 'V' | 'E' | 'D' = goalsFor > goalsAgainst ? 'V' : goalsFor < goalsAgainst ? 'D' : 'E';
  const yrShort = String(career.seasonYear).slice(-2);
  const phaseTag = career.phase === 'estadual' ? 'Est' : 'Nac';

  return {
    id: fixtureId ?? `trend-${career.seasonYear}-${career.phase}-r${round}-${opponentId}-${Date.now()}`,
    label: `${yrShort} ${phaseTag} R${round}`,
    seasonYear: career.seasonYear,
    phase: career.phase,
    round,
    competitionId: comp.id,
    competitionName: comp.shortName,
    opponentId,
    opponentShort,
    isHome,
    goalsFor,
    goalsAgainst,
    avgRating: Math.round(avgRating * 100) / 100,
    result,
    possession,
    shotsOnTarget,
  };
}

export function createCareerSeasonSummary(
  career: CareerState,
  comp: Competition | null
): CareerSeasonSummary {
  const standings = career.seasonState.standings;
  const rowIdx = standings.findIndex((s) => s.clubId === career.clubId);
  const row = rowIdx >= 0 ? standings[rowIdx] : undefined;
  const activePlayers = career.squad.filter((p) => (p.seasonStats?.matches ?? 0) > 0);
  const avgTeamRating =
    activePlayers.length > 0
      ? Math.round(
          (activePlayers.reduce((acc, p) => acc + (p.seasonStats?.avgRating ?? 6.6), 0) /
            activePlayers.length) *
            100
        ) / 100
      : 6.6;

  const topScorer = [...career.squad].sort(
    (a, b) => (b.seasonStats?.goals ?? 0) - (a.seasonStats?.goals ?? 0)
  )[0];

  return {
    id: `season-${career.seasonYear}-${career.phase}-${career.activeCompetitionId}`,
    seasonYear: career.seasonYear,
    phase: career.phase,
    competitionId: career.activeCompetitionId,
    competitionName: comp?.shortName ?? career.activeCompetitionId,
    played: row?.played ?? 0,
    won: row?.won ?? 0,
    drawn: row?.drawn ?? 0,
    lost: row?.lost ?? 0,
    goalsFor: row?.gf ?? 0,
    goalsAgainst: row?.ga ?? 0,
    points: row?.points ?? 0,
    finishPos: computeCareerFinishPosition(career.seasonState, comp, career.clubId),
    avgTeamRating,
    topScorerName: topScorer?.name,
    topScorerGoals: topScorer?.seasonStats?.goals ?? 0,
    trophyWon: career.seasonState.championId === career.clubId,
  };
}

export interface EnrichedCareerMatchPoint extends CareerMatchTrendPoint {
  matchIndex: number;
  goalDiff: number;
  rollingGoalsFor: number;
  rollingRating: number;
  cumPoints: number;
}

export interface EnrichedSeasonSummary extends CareerSeasonSummary {
  label: string;
  goalDiff: number;
  winRatePct: number;
  isCurrent: boolean;
}

export function buildDerivedCareerTrends(
  career: CareerState,
  activeComp: Competition | null
): {
  matches: EnrichedCareerMatchPoint[];
  seasons: EnrichedSeasonSummary[];
} {
  const existing = [...(career.matchHistory ?? [])];
  const seenKey = new Set(
    existing.map((m) => `${m.seasonYear}-${m.phase}-${m.round}-${m.opponentId}`)
  );

  // Backfill any played fixtures from the current active competition if missing in matchHistory
  const playedUserFixtures = career.seasonState.fixtures
    .filter(
      (f) =>
        f.played &&
        f.homeGoals !== null &&
        f.awayGoals !== null &&
        (f.homeId === career.clubId || f.awayId === career.clubId)
    )
    .sort((a, b) => a.round - b.round);

  for (const fx of playedUserFixtures) {
    const isHome = fx.homeId === career.clubId;
    const oppId = isHome ? fx.awayId : fx.homeId;
    const key = `${career.seasonYear}-${career.phase}-${fx.round}-${oppId}`;
    if (seenKey.has(key)) continue;
    seenKey.add(key);

    const hg = fx.homeGoals ?? 0;
    const ag = fx.awayGoals ?? 0;
    const gf = isHome ? hg : ag;
    const ga = isHome ? ag : hg;
    const derivedRating = computeClubMatchRating({
      goalsFor: gf,
      goalsAgainst: ga,
      squad: career.squad,
    });
    existing.push(
      createCareerMatchTrendPoint({
        career,
        comp: activeComp ?? {
          id: career.activeCompetitionId,
          name: career.activeCompetitionId,
          shortName: career.activeCompetitionId,
          category: career.phase,
          format: 'league',
          trophyColor: '#fbbf24',
          accentColor: '#10b981',
          clubIds: [],
          description: '',
        },
        fixtureId: fx.id,
        round: fx.round,
        homeClubId: fx.homeId,
        awayClubId: fx.awayId,
        homeGoals: hg,
        awayGoals: ag,
        avgRating: derivedRating,
      })
    );
  }

  let runningPoints = 0;
  const matches: EnrichedCareerMatchPoint[] = existing.map((m, idx) => {
    const windowStart = Math.max(0, idx - 3);
    const slice = existing.slice(windowStart, idx + 1);
    const rollingGoalsFor =
      Math.round((slice.reduce((acc, item) => acc + item.goalsFor, 0) / slice.length) * 100) / 100;
    const rollingRating =
      Math.round(
        (existing.slice(0, idx + 1).reduce((acc, item) => acc + item.avgRating, 0) / (idx + 1)) * 100
      ) / 100;
    runningPoints += m.result === 'V' ? 3 : m.result === 'E' ? 1 : 0;

    return {
      ...m,
      matchIndex: idx + 1,
      goalDiff: m.goalsFor - m.goalsAgainst,
      rollingGoalsFor,
      rollingRating,
      cumPoints: runningPoints,
    };
  });

  const archived = career.seasonHistory ?? [];
  const currentSnapshot = createCareerSeasonSummary(career, activeComp);
  const alreadyArchivedCurrent = archived.some((s) => s.id === currentSnapshot.id);
  const rawSeasons: { summary: CareerSeasonSummary; isCurrent: boolean }[] = archived.map((s) => ({
    summary: s,
    isCurrent: false,
  }));
  if (!alreadyArchivedCurrent && currentSnapshot.played > 0) {
    rawSeasons.push({ summary: currentSnapshot, isCurrent: true });
  }

  const seasons: EnrichedSeasonSummary[] = rawSeasons.map(({ summary, isCurrent }) => {
    const phaseMatches = matches.filter(
      (m) => m.seasonYear === summary.seasonYear && m.phase === summary.phase
    );
    const computedAvgRating =
      phaseMatches.length > 0
        ? Math.round(
            (phaseMatches.reduce((acc, m) => acc + m.avgRating, 0) / phaseMatches.length) * 100
          ) / 100
        : summary.avgTeamRating;
    const maxPts = Math.max(1, summary.played * 3);
    return {
      ...summary,
      avgTeamRating: computedAvgRating,
      label: `${String(summary.seasonYear).slice(-2)} ${summary.phase === 'estadual' ? 'Est' : 'Nac'}`,
      goalDiff: summary.goalsFor - summary.goalsAgainst,
      winRatePct: Math.round((summary.points / maxPts) * 100),
      isCurrent,
    };
  });

  return { matches, seasons };
}

export function buildChampionSquadSnapshot(squad: SquadPlayer[]): ChampionSquadMember[] {
  const topScorer = [...squad].sort(
    (a, b) => (b.seasonStats?.goals ?? 0) - (a.seasonStats?.goals ?? 0)
  )[0];
  const mvp = [...squad].sort(
    (a, b) =>
      (b.seasonStats?.avgRating ?? 6.5) - (a.seasonStats?.avgRating ?? 6.5) ||
      b.rating - a.rating
  )[0];

  return squad.slice(0, 18).map((p, idx) => {
    const ss = p.seasonStats;
    const isStarter = idx < 11;
    const tags: string[] = [];
    if (p.id && mvp?.id && p.id === mvp.id) tags.push('Craque da Campanha');
    if (p.id && topScorer?.id && p.id === topScorer.id && (ss?.goals ?? 0) > 0) {
      tags.push('Artilheiro');
    }
    if (idx === 0) tags.push('Goleiro Campeão');
    else if (isStarter && idx === 2) tags.push('Capitão');

    return {
      number: p.number,
      name: p.name,
      position: p.position,
      isStarter,
      roleTag: tags.join(' · ') || (isStarter ? 'Titular' : 'Reserva Utilizado'),
      matches: Math.max(isStarter ? 1 : 0, ss?.matches ?? (isStarter ? 6 : 2)),
      goals: ss?.goals ?? 0,
      assists: ss?.assists ?? 0,
      avgRating: ss?.avgRating ?? 6.7,
      rating: p.rating,
      playerPhotoUrl: p.playerPhotoUrl ?? p.photoUrl,
    };
  });
}

export function generateInitialInstaBallFeed(club: Club, comp: Competition): InstaBallPost[] {
  const star = club.squad.find((p) => p.number === 10 || p.number === 9) ?? club.squad[0];
  return [
    {
      id: `ib-init-1-${club.id}`,
      author: `Arquibancada ${club.shortName}`,
      handle: `@torcida_${club.shortName.toLowerCase()}`,
      text: `Expectativa lá em cima para o ${comp.shortName}! Vamos lotar o ${club.stadium} na estreia!`,
      likes: 1420,
      timestamp: 'Agora',
      sentiment: 'positive',
    },
    {
      id: `ib-init-2-${club.id}`,
      author: `${star?.name ?? 'Camisa 10'} Oficial`,
      handle: `@${(star?.name ?? 'craque').split(' ')[0].toLowerCase()}_${star?.number ?? 10}`,
      text: `Treino forte hoje no CT. Foco total para buscar títulos com a camisa do ${club.shortName}!`,
      likes: 3890,
      timestamp: '2h',
      sentiment: 'positive',
    },
  ];
}

export function generatePostMatchInstaBallPosts(params: {
  club: Club;
  opponentClub?: Club;
  goalsFor: number;
  goalsAgainst: number;
  scorerName?: string;
  comebackWin?: boolean;
  superSubName?: string;
  youthDebutScorer?: string;
  penaltyShootout?: MatchStats['penaltyShootout'];
  userSide?: 'home' | 'away';
}): InstaBallPost[] {
  const {
    club,
    opponentClub,
    goalsFor,
    goalsAgainst,
    scorerName,
    comebackWin,
    superSubName,
    youthDebutScorer,
    penaltyShootout,
    userSide,
  } = params;
  const oppShort = opponentClub?.shortName ?? 'Adversário';
  const diff = goalsFor - goalsAgainst;
  const posts: InstaBallPost[] = [];

  if (penaltyShootout) {
    const wonShootout = penaltyShootout.winner === (userSide ?? 'home');
    if (wonShootout) {
      posts.push({
        id: `ib-pen-win-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        author: `Arquibancada ${club.shortName}`,
        handle: `@torcida_${club.shortName.toLowerCase()}`,
        text: `NOS PÊNALTIS (${penaltyShootout.homeScore}x${penaltyShootout.awayScore})! ${
          penaltyShootout.heroGkName ?? 'Nosso goleiro'
        } virou parede e classificou o ${club.shortName}!`,
        likes: 4980,
        timestamp: 'Pênaltis',
        sentiment: 'positive',
      });
    } else {
      posts.push({
        id: `ib-pen-loss-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        author: `Memes do Fut BR`,
        handle: `@memesfut_br`,
        text: `Dor nos pênaltis (${penaltyShootout.homeScore}x${penaltyShootout.awayScore}) contra o ${oppShort}... A torcida do ${club.shortName} não quer nem olhar a timeline hoje.`,
        likes: 3420,
        timestamp: 'Pênaltis',
        sentiment: 'negative',
      });
    }
  } else if (diff > 0) {
    posts.push({
      id: `ib-win-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      author: `Central ${club.shortName}`,
      handle: `@central_${club.shortName.toLowerCase()}`,
      text: `${club.shortName} ${goalsFor}x${goalsAgainst} ${oppShort}! ${
        scorerName ? `${scorerName} jogou demais hoje!` : 'Vitória gigante e 3 pontos na conta!'
      }`,
      likes: 2400 + diff * 850,
      timestamp: 'Pós-jogo',
      sentiment: 'positive',
    });
  } else if (diff === 0) {
    posts.push({
      id: `ib-draw-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      author: `Voz da Galera`,
      handle: `@galera_${club.shortName.toLowerCase()}`,
      text: `Empate em ${goalsFor}x${goalsAgainst} contra o ${oppShort}. Ponto importante, mas dava para buscar a vitória em casa!`,
      likes: 940,
      timestamp: 'Pós-jogo',
      sentiment: 'neutral',
    });
  } else {
    posts.push({
      id: `ib-loss-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      author: `Corneta ${club.shortName}`,
      handle: `@corneta_${club.shortName.toLowerCase()}`,
      text: `Derrota por ${goalsFor}x${goalsAgainst} para o ${oppShort}... Precisamos ajustar a marcação e dar mais ritmo ao elenco!`,
      likes: 1650,
      timestamp: 'Pós-jogo',
      sentiment: 'negative',
    });
  }

  if (comebackWin) {
    posts.push({
      id: `ib-comeback-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      author: `Resenha Nacional`,
      handle: `@resenha_fut`,
      text: `QUE VIRADA DO ${club.shortName.toUpperCase()}! Saiu 2 gols atrás contra o ${oppShort} e mostrou raça até o apito final!`,
      likes: 5120,
      timestamp: 'Viral',
      sentiment: 'positive',
    });
  }

  if (superSubName) {
    posts.push({
      id: `ib-sub-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      author: `Olheiro da Rodada`,
      handle: `@olheiro_br`,
      text: `Estrela do técnico! ${superSubName} saiu do banco no 2º tempo e guardou o dele pelo ${club.shortName}!`,
      likes: 2890,
      timestamp: 'Super-Sub',
      sentiment: 'positive',
    });
  }

  if (youthDebutScorer) {
    posts.push({
      id: `ib-debut-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      author: `Base Forte BR`,
      handle: `@baseforte_br`,
      text: `Joia da base! ${youthDebutScorer} estreou no profissional do ${club.shortName} já balançando as redes!`,
      likes: 4310,
      timestamp: 'Estreia',
      sentiment: 'positive',
    });
  }

  return posts;
}

export function applyPressConferenceTone(
  career: CareerState,
  tone: 'confiante' | 'cauteloso' | 'provocador',
  opponentClubId?: string
): { nextCareer: CareerState; headline: string; summary: string } {
  const club = CLUBS_BY_ID[career.clubId] ?? CLUBS[0];
  const opp = opponentClubId ? CLUBS_BY_ID[opponentClubId] : undefined;

  let moraleDelta = 3;
  let confDelta = 2;
  let headline = '';
  let summary = '';

  if (tone === 'confiante') {
    moraleDelta = 5;
    confDelta = 3;
    headline = `${career.managerName} garante ${club.shortName} ofensivo e confiante`;
    summary = 'Discurso positivo animou o vestiário (+5% Moral do grupo, +3% Confiança da Diretoria).';
  } else if (tone === 'cauteloso') {
    moraleDelta = 2;
    confDelta = 4;
    headline = `${career.managerName} pede pés no chão antes de enfrentar ${opp?.shortName ?? 'rival'}`;
    summary = 'Diretoria elogiou a postura equilibrada (+4% Confiança, +2% Moral).';
  } else {
    moraleDelta = 7;
    confDelta = -2;
    headline = `Clima quente! ${career.managerName} provoca ${opp?.shortName ?? 'adversário'} na coletiva`;
    summary = 'Torcida e elenco compraram a briga (+7% Moral), mas pressão extra na próxima partida (-2% Confiança).';
  }

  const nextMorale = Math.max(25, Math.min(100, (career.teamMorale ?? 78) + moraleDelta));
  const nextConf = Math.max(15, Math.min(100, career.boardConfidence + confDelta));
  const newPost: InstaBallPost = {
    id: `ib-press-${Date.now()}`,
    author: 'Canal da Imprensa',
    handle: '@coletiva_br',
    text: `"${headline}" — repercussão forte entre os torcedores do ${club.shortName}.`,
    likes: 1850,
    timestamp: 'Coletiva',
    sentiment: tone === 'provocador' ? 'neutral' : 'positive',
  };
  const newsItem: CareerNewsItem = {
    id: `news-press-${Date.now()}`,
    category: 'tecnico',
    source: 'ge',
    headline,
    summary,
    clubId: club.id,
    timestamp: 'Agora',
  };

  return {
    headline,
    summary,
    nextCareer: {
      ...career,
      teamMorale: nextMorale,
      boardConfidence: nextConf,
      pressTensionNextMatch: tone === 'provocador',
      squad: career.squad.map((p) => ({
        ...p,
        morale: Math.max(25, Math.min(100, (p.morale ?? 76) + moraleDelta)),
      })),
      socialFeed: [newPost, ...(career.socialFeed ?? [])].slice(0, 12),
      careerNews: [newsItem, ...(career.careerNews ?? [])].slice(0, 14),
    },
  };
}

export function applyWeeklyTrainingToCareer(
  career: CareerState,
  focus: WeeklyTrainingFocus
): { nextCareer: CareerState; message: string } {
  if (career.trainingPoints <= 0) {
    return { nextCareer: career, message: 'Sem pontos de treino disponíveis nesta rodada.' };
  }
  const ctLvl = career.facilities?.trainingCenter ?? 1;
  const bonus = ctLvl === 3 ? 2 : 1;

  const updatedSquad = career.squad.map((p) => {
    const baseStam = p.stamina ?? 92;
    const baseMorale = p.morale ?? 76;
    if (focus === 'recuperacao') {
      return {
        ...p,
        stamina: Math.min(100, baseStam + 12 + ctLvl * 2),
        morale: Math.min(100, baseMorale + 3),
        injuredMatches: Math.max(0, (p.injuredMatches ?? 0) - (ctLvl >= 2 ? 1 : 0)),
      };
    }
    if (focus === 'finalizacao') {
      return {
        ...p,
        shooting: Math.min(97, p.shooting + (p.position === 'ATA' || p.position === 'MEI' ? bonus : 0)),
        stamina: Math.max(40, baseStam - 3),
      };
    }
    if (focus === 'fisico') {
      return {
        ...p,
        pace: Math.min(97, p.pace + (p.age && p.age <= 25 ? bonus : 0)),
        physical: Math.min(97, (p.physical ?? p.rating) + bonus),
        stamina: Math.max(40, baseStam - 4),
      };
    }
    // tatico
    return {
      ...p,
      passing: Math.min(97, p.passing + (p.position === 'MEI' || p.position === 'VOL' ? bonus : 0)),
      defending: Math.min(97, (p.defending ?? p.rating) + (p.position === 'ZAG' || p.position === 'VOL' ? bonus : 0)),
      morale: Math.min(100, baseMorale + 2),
      stamina: Math.max(40, baseStam - 2),
    };
  });

  const labelMap: Record<WeeklyTrainingFocus, string> = {
    finalizacao: 'Finalização & Pontaria concluído (+Chute para atacantes e meias)',
    fisico: 'Preparo Físico concluído (+Físico e arranque)',
    tatico: 'Treino Tático concluído (+Passe, Marcação e Moral)',
    recuperacao: 'Regenerativo no DM concluído (+Fôlego e recuperação física)',
  };

  return {
    message: labelMap[focus],
    nextCareer: {
      ...career,
      trainingPoints: career.trainingPoints - 1,
      weeklyTrainingFocus: focus,
      squad: updatedSquad,
    },
  };
}

export function upgradeFacilityInCareer(
  career: CareerState,
  key: keyof ClubFacilities
): { ok: boolean; nextCareer: CareerState; message: string } {
  const facilities: ClubFacilities = career.facilities ?? {
    trainingCenter: 1,
    medicalDept: 1,
    stadiumLevel: 1,
  };
  const current = facilities[key];
  if (current >= 3) {
    return { ok: false, nextCareer: career, message: 'Esta instalação já está no nível máximo (Nv. 3).' };
  }
  const cost = current === 1 ? 8 : 16;
  if (career.budgetMillions < cost) {
    return {
      ok: false,
      nextCareer: career,
      message: `Orçamento insuficiente. Necessário R$ ${cost},0M para melhorar.`,
    };
  }
  const nextLvl = (current + 1) as 2 | 3;
  const nameMap: Record<keyof ClubFacilities, string> = {
    trainingCenter: 'Centro de Treinamento',
    medicalDept: 'Departamento Médico',
    stadiumLevel: 'Infraestrutura do Estádio',
  };
  return {
    ok: true,
    message: `${nameMap[key]} evoluído para o Nível ${nextLvl}! (-R$ ${cost},0M)`,
    nextCareer: {
      ...career,
      budgetMillions: Math.round((career.budgetMillions - cost) * 10) / 10,
      facilities: {
        ...facilities,
        [key]: nextLvl,
      },
      boardConfidence: Math.min(100, career.boardConfidence + 3),
    },
  };
}

export function renewPlayerContractInCareer(
  career: CareerState,
  playerIdOrName: string,
  addYears: number,
  newWageThousands: number
): { ok: boolean; nextCareer: CareerState; message: string } {
  const target = career.squad.find(
    (p) => (p.id && p.id === playerIdOrName) || p.name === playerIdOrName
  );
  if (!target) {
    return { ok: false, nextCareer: career, message: 'Atleta não encontrado no elenco.' };
  }
  const minAcceptedWage = Math.round((target.wageThousands ?? 50) * 0.9);
  if (newWageThousands < minAcceptedWage) {
    return {
      ok: false,
      nextCareer: career,
      message: `${target.name} e seu empresário pedem ao menos R$ ${minAcceptedWage} mil/mês para renovar.`,
    };
  }
  const newYears = Math.min(5, (target.contractYears ?? 1) + addYears);
  const updatedSquad = career.squad.map((p) =>
    (p.id && p.id === playerIdOrName) || p.name === playerIdOrName
      ? {
          ...p,
          contractYears: newYears,
          wageThousands: newWageThousands,
          morale: Math.min(100, (p.morale ?? 76) + 8),
        }
      : p
  );
  return {
    ok: true,
    message: `Contrato de ${target.name} renovado para ${newYears} ano(s) por R$ ${newWageThousands}k/mês!`,
    nextCareer: {
      ...career,
      squad: updatedSquad,
    },
  };
}

export function computePreMatchReport(
  career: CareerState,
  fixture: Fixture
): PreMatchReport | null {
  const isHome = fixture.homeId === career.clubId;
  const oppId = isHome ? fixture.awayId : fixture.homeId;
  const userClub = CLUBS_BY_ID[career.clubId];
  const oppClub = CLUBS_BY_ID[oppId];
  if (!userClub || !oppClub) return null;

  const isRivalry = !userClub.isWorldClub && !oppClub.isWorldClub && userClub.state === oppClub.state;
  const h2h: HeadToHeadRecord = career.h2hRecords?.[oppId] ?? { won: 0, drawn: 0, lost: 0 };
  const oppStar = [...oppClub.squad].sort((a, b) => b.rating - a.rating)[0];

  const unavailablePlayers: { name: string; reason: string }[] = [];
  const atRiskYellows: string[] = [];

  career.squad.forEach((p) => {
    if ((p.suspendedMatches ?? 0) > 0) {
      unavailablePlayers.push({ name: p.name, reason: 'Suspenso' });
    } else if ((p.injuredMatches ?? 0) > 0) {
      unavailablePlayers.push({ name: p.name, reason: `DM (${p.injuredMatches}j)` });
    } else if (p.onLoanFromClubId && p.onLoanFromClubId === oppId) {
      unavailablePlayers.push({ name: p.name, reason: 'Cláusula vs ex-clube' });
    }
    if ((p.yellowAccumulated ?? 0) >= 2) {
      atRiskYellows.push(p.name);
    }
  });

  const homeAdvantageNote = isHome
    ? `Mandante em ${userClub.stadium}: torcida empurra o time (+2,5% intensidade e bilheteria).`
    : `Visitante em ${oppClub.stadium}: pressão da torcida adversária exigirá solidez defensiva.`;

  return {
    opponentName: oppClub.name,
    opponentShort: oppClub.shortName,
    isRivalry,
    homeAdvantageNote,
    h2h,
    opponentKeyPlayer: oppStar ? `${oppStar.name} (${oppStar.position} · ${oppStar.rating})` : 'Elenco equilibrado',
    unavailablePlayers: unavailablePlayers.slice(0, 5),
    atRiskYellows: atRiskYellows.slice(0, 5),
  };
}

export function computeSeasonAwards(
  seasonState: CompetitionSeasonState,
  userClubId: string,
  squad: SquadPlayer[]
): SeasonAwardWinners {
  const champClub = seasonState.championId ? CLUBS_BY_ID[seasonState.championId] : undefined;
  const pool: SquadPlayer[] =
    seasonState.championId === userClubId || !champClub
      ? squad
      : [...squad.slice(0, 6), ...champClub.squad.slice(0, 6)];

  const mvpSorted = [...pool].sort(
    (a, b) =>
      (b.seasonStats?.avgRating ?? (b.rating / 10) * 0.88) -
        (a.seasonStats?.avgRating ?? (a.rating / 10) * 0.88) || b.rating - a.rating
  );
  const mvp = mvpSorted[0] ?? squad[0];

  const scorerSorted = [...pool].sort(
    (a, b) =>
      (b.seasonStats?.goals ?? 0) - (a.seasonStats?.goals ?? 0) || b.shooting - a.shooting
  );
  const topScorer = scorerSorted[0] ?? squad[9] ?? squad[0];

  const gkSorted = [...pool]
    .filter((p) => p.position === 'GOL')
    .sort((a, b) => (b.seasonStats?.saves ?? 0) - (a.seasonStats?.saves ?? 0) || b.rating - a.rating);
  const goldenGlove = gkSorted[0] ?? squad[0];

  return {
    mvpName: mvp?.name ?? 'Camisa 10',
    mvpRating: Math.round((mvp?.seasonStats?.avgRating ?? 7.4) * 10) / 10,
    topScorerName: topScorer?.name ?? 'Artilheiro',
    topScorerGoals: Math.max(topScorer?.seasonStats?.goals ?? 0, 8),
    goldenGloveName: goldenGlove?.name ?? 'Goleiro Titular',
    goldenGloveSaves: Math.max(goldenGlove?.seasonStats?.saves ?? 0, 24),
  };
}

export function applyCareerMatchRealismPatch(params: {
  career: CareerState;
  updatedSquad: SquadPlayer[];
  opponentClubId: string;
  goalsFor: number;
  goalsAgainst: number;
  isHome: boolean;
  performances?: MatchPlayerPerformance[];
  matchStats?: MatchStats;
  userSide?: 'home' | 'away';
}): Partial<CareerState> {
  const { career, updatedSquad, opponentClubId, goalsFor, goalsAgainst, isHome, performances, matchStats, userSide } = params;
  const dmLvl = career.facilities?.medicalDept ?? 1;
  const stadiumLvl = career.facilities?.stadiumLevel ?? 1;
  const captainId = career.captainPlayerId;

  const perfByKey = new Map<string, MatchPlayerPerformance>();
  if (performances) {
    performances.forEach((pf) => {
      perfByKey.set(pf.playerId, pf);
      perfByKey.set(pf.name, pf);
    });
  }

  const diff = goalsFor - goalsAgainst;
  const comebackWin = (matchStats?.maxUserDeficit ?? 0) >= 2 && diff >= 0;
  let moraleShift = diff > 0 ? 4 : diff === 0 ? 0 : -5;
  if (comebackWin) moraleShift += 5;

  const roundEvents: CareerNewsItem[] = [];
  let superSubName: string | undefined;
  let youthDebutScorer: string | undefined;

  const nextSquad: SquadPlayer[] = updatedSquad.map((p, idx) => {
    const isStarter = idx < 11;
    const pf = perfByKey.get(p.id ?? '') ?? perfByKey.get(p.name);
    const playedThisMatch = isStarter || Boolean(pf);

    // 1. Stamina drain & recovery (#6)
    const prevStam = p.stamina ?? 94;
    let nextStam = prevStam;
    if (pf && typeof pf.stamina === 'number') {
      nextStam = Math.max(25, Math.min(100, Math.round(pf.stamina)));
    } else if (isStarter && (p.suspendedMatches ?? 0) === 0 && (p.injuredMatches ?? 0) === 0) {
      const drain = Math.max(10, 18 - dmLvl * 2 - (p.id === captainId ? 2 : 0));
      nextStam = Math.max(28, prevStam - drain);
    } else {
      nextStam = Math.min(100, prevStam + 9 + dmLvl * 2);
    }

    // 2. Disciplinary yellow accumulation & red cards (#29)
    let susp = p.suspendedMatches ?? 0;
    let yellows = p.yellowAccumulated ?? 0;
    if (susp > 0) {
      susp = Math.max(0, susp - 1);
    } else if (playedThisMatch && (p.injuredMatches ?? 0) === 0) {
      const matchYellows = pf ? pf.yellowCards : Math.random() < 0.14 ? 1 : 0;
      const matchReds = pf ? pf.redCards : 0;
      if (matchReds > 0) {
        susp = 1;
        roundEvents.push({
          id: `news-red-${Date.now()}-${p.number}`,
          category: 'tecnico',
          source: 'ge',
          headline: `Suspensão automática: ${p.name} levou cartão vermelho`,
          summary: 'Desfalque confirmado na próxima partida oficial.',
          clubId: career.clubId,
          timestamp: 'Súmula',
        });
      } else if (matchYellows > 0) {
        yellows += matchYellows;
        if (yellows >= 3) {
          yellows = 0;
          susp = 1;
          roundEvents.push({
            id: `news-y3-${Date.now()}-${p.number}`,
            category: 'tecnico',
            source: 'ge',
            headline: `3º amarelo! ${p.name} está suspenso para a próxima rodada`,
            summary: 'Atleta atingiu o limite disciplinar e cumprirá suspensão automática.',
            clubId: career.clubId,
            timestamp: 'Súmula',
          });
        }
      }
    }

    // 3. Injuries recovery, in-match muscle strain (#505), and relapse guard (#517)
    let inj = p.injuredMatches ?? 0;
    let sev = p.injurySeverity;
    let injType = p.injuryType;
    const prepLvl = career.staff?.find((s) => s.role === 'preparador')?.level ?? 1;
    const agePenalty = (p.age ?? 25) >= 32 ? 0.5 : 1;

    if (pf?.injuredInMatch && !p.isCustomPlayer) {
      inj = dmLvl >= 3 ? 1 : 2;
      sev = 'moderada';
      injType = pf.injuryType || 'Estiramento muscular';
      roundEvents.push({
        id: `news-inj-live-${Date.now()}-${p.number}`,
        category: 'lesao',
        source: 'FSM News',
        headline: `DM pós-jogo: ${p.name} deixou o campo com ${injType} (${inj} jogo${inj > 1 ? 's' : ''})`,
        summary: 'Desgaste nos minutos finais exigiu parada controlada para recuperação.',
        clubId: career.clubId,
        timestamp: 'DM',
      });
    } else if (inj > 0) {
      const wasAboutToReturn = inj === 1;
      const recoveryStep = Math.max(1, Math.round((dmLvl >= 3 ? 2 : 1) * (prepLvl >= 2 ? 1.2 : 1) * agePenalty));
      inj = Math.max(0, inj - recoveryStep);
      if (inj === 0 && wasAboutToReturn && dmLvl < 2 && prevStam < 60 && Math.random() < 0.16) {
        inj = 2;
        sev = 'moderada';
        injType = 'Recidiva muscular';
        roundEvents.push({
          id: `news-relapse-${Date.now()}-${p.number}`,
          category: 'lesao',
          source: 'FSM News',
          headline: `Recidiva no DM: ${p.name} sentiu novamente durante transição física`,
          summary: 'Departamento médico nível baixo recomendou +2 jogos de recuperação.',
          clubId: career.clubId,
          timestamp: 'DM',
        });
      } else if (inj === 0) {
        sev = undefined;
        injType = undefined;
      }
    } else if (
      isStarter &&
      !p.isCustomPlayer &&
      Math.random() < (nextStam < 58 ? 0.085 : 0.025) / (dmLvl * (prepLvl >= 2 ? 1.15 : 1))
    ) {
      const roll = Math.random();
      const lightTypes = ['Pancada no tornozelo', 'Desconforto muscular'];
      const modTypes = ['Estiramento na coxa', 'Entorse de tornozelo'];
      const graveTypes = ['Lesão no joelho', 'Lesão muscular grau 3'];
      if (roll < 0.62) {
        inj = 1;
        sev = 'leve';
        injType = lightTypes[idx % lightTypes.length];
      } else if (roll < 0.90) {
        inj = 3;
        sev = 'moderada';
        injType = modTypes[idx % modTypes.length];
      } else {
        inj = 6;
        sev = 'grave';
        injType = graveTypes[idx % graveTypes.length];
      }
      roundEvents.push({
        id: `news-inj-${Date.now()}-${p.number}`,
        category: 'lesao',
        source: 'FSM News',
        headline: `DM: ${p.name} sofreu ${injType} (${sev} · ${inj} jogo${inj > 1 ? 's' : ''})`,
        summary: 'Departamento médico definiu o cronograma de transição física.',
        clubId: career.clubId,
        timestamp: 'DM',
      });
    }

    // 4. Morale, Super-Sub (#504) & Youth Debutant (#511) growth
    const capLift = p.id === captainId ? 2 : 0;
    const isSuperSubScorer = Boolean(pf?.subbedInMinute !== undefined && (pf.goals ?? 0) > 0);
    if (isSuperSubScorer && !superSubName) {
      superSubName = p.name;
      roundEvents.push({
        id: `news-subgoal-${Date.now()}-${p.number}`,
        category: 'resultado',
        source: 'SporTV',
        headline: `Talismã do banco! ${p.name} entrou aos ${pf?.subbedInMinute}' e decidiu`,
        summary: `Substituição cirúrgica da comissão técnica garantiu gol importante e elevou moral do atleta.`,
        clubId: career.clubId,
        timestamp: 'Pós-jogo',
      });
    }

    const isYouthDebutGoal = Boolean(
      (pf?.isDebutant || (p.isYouthGraduate && (p.careerStats?.matches ?? 0) <= 1)) && (pf?.goals ?? 0) > 0
    );
    if (isYouthDebutGoal && !youthDebutScorer) {
      youthDebutScorer = p.name;
      roundEvents.push({
        id: `news-debut-${Date.now()}-${p.number}`,
        category: 'resultado',
        source: 'ge',
        headline: `ESTREIA HISTÓRICA! Promessa da base ${p.name} marca no primeiro jogo oficial`,
        summary: `Atleta formado no clube brilhou na estreia e ganhou valorização imediata no mercado.`,
        clubId: career.clubId,
        timestamp: 'Base',
      });
    }

    const extraPlayerMorale = (isSuperSubScorer ? 6 : 0) + (isYouthDebutGoal ? 8 : 0);
    const nextPlayerMorale = Math.max(
      25,
      Math.min(100, (p.morale ?? 76) + moraleShift + capLift + extraPlayerMorale)
    );

    let nextRating = p.rating;
    let nextMarketVal = p.marketValue ?? Math.max(1.5, (p.rating - 55) * 1.1);
    const pot = p.potential ?? Math.min(94, p.rating + 5);
    if (isYouthDebutGoal && nextRating < pot) {
      nextRating = Math.min(pot, nextRating + 1);
      nextMarketVal = Math.round((nextMarketVal + 1.5) * 10) / 10;
    } else if ((p.age ?? 24) <= 22 && nextRating < pot && isStarter && ((pf?.rating ?? 0) >= 7.3 || diff >= 2)) {
      if (Math.random() < 0.32) {
        nextRating = Math.min(pot, nextRating + 1);
        nextMarketVal = Math.round((nextMarketVal * 1.08 + 0.4) * 10) / 10;
      }
    } else if (diff > 0 && isStarter && (pf?.rating ?? 0) >= 7.5) {
      nextMarketVal = Math.round((nextMarketVal * 1.03) * 10) / 10;
    }

    return {
      ...p,
      stamina: nextStam,
      morale: nextPlayerMorale,
      yellowAccumulated: yellows,
      suspendedMatches: susp,
      injuredMatches: inj,
      injurySeverity: sev,
      injuryType: injType,
      rating: nextRating,
      marketValue: nextMarketVal,
    };
  });

  // 5. Window countdown (#1), sponsor + attendance gate + wage/maintenance ledger (#20, #21, #516)
  const prevWinLeft = career.transferWindowRoundsLeft ?? 6;
  const nextWinLeft = Math.max(0, prevWinLeft - 1);
  const nextWinOpen = nextWinLeft > 0;

  const club = CLUBS_BY_ID[career.clubId] ?? CLUBS[0];
  const oppClub = CLUBS_BY_ID[opponentClubId];
  const sponsorIncome = career.sponsor?.fixedPerRound ?? 0.6;
  const attendanceFactor = matchStats?.attendance ? Math.max(0.75, Math.min(1.65, matchStats.attendance / 36000)) : 1.0;
  const gateIncome = isHome ? Math.round(0.45 * stadiumLvl * attendanceFactor * 10) / 10 : 0;
  const roundWageCost = Math.round((computeSquadMonthlyWageMillions(nextSquad) * 0.25) * 10) / 10;
  const bichoPaid = career.internalBonusActive && diff > 0 ? 0.5 : 0;
  const goalClauseCost = nextSquad.reduce((acc, p) => {
    const pf = perfByKey.get(p.id ?? '') ?? perfByKey.get(p.name);
    if (pf && pf.goals > 0 && (p.goalBonusMillions ?? 0) > 0) {
      return acc + (p.goalBonusMillions ?? 0) * pf.goals;
    }
    return acc;
  }, 0);

  const netRoundDelta = Math.round((sponsorIncome + gateIncome - roundWageCost - bichoPaid - goalClauseCost) * 10) / 10;
  const nextBudget = Math.round((career.budgetMillions + netRoundDelta) * 10) / 10;

  const newLedgerEntries: FinancialLedgerEntry[] = [
    {
      id: `fin-rd-${Date.now()}`,
      seasonYear: career.seasonYear,
      round: career.seasonState.currentRound,
      category: isHome ? 'bilheteria' : 'patrocinio',
      description: `R${career.seasonState.currentRound}: Patrocínio +${sponsorIncome.toFixed(1)}M${
        gateIncome > 0 ? `, Bilheteria +${gateIncome.toFixed(1)}M` : ''
      }, Folha -${roundWageCost.toFixed(1)}M${bichoPaid > 0 ? ', Bicho -0.5M' : ''}`,
      deltaMillions: netRoundDelta,
    },
  ];

  const prevH2H = career.h2hRecords?.[opponentClubId] ?? { won: 0, drawn: 0, lost: 0 };
  const nextH2H: HeadToHeadRecord = {
    won: prevH2H.won + (diff > 0 ? 1 : 0),
    drawn: prevH2H.drawn + (diff === 0 ? 1 : 0),
    lost: prevH2H.lost + (diff < 0 ? 1 : 0),
  };

  // 6. Chemistry, Board Pressure (#512/#513), Shootout (#508/#515), Streaks & Achievements
  const auxLvl = career.staff?.find((s) => s.role === 'auxiliar')?.level ?? 1;
  const chemDelta = diff > 0 ? 1 + (auxLvl >= 2 ? 1 : 0) : diff === 0 ? 1 : -1;
  const nextChemistry = Math.max(45, Math.min(100, (career.teamChemistry ?? 72) + chemDelta));

  let boardDelta = 0;
  if (isHome && diff < 0) {
    boardDelta -= 4;
    roundEvents.push({
      id: `news-board-${Date.now()}`,
      category: 'tecnico',
      source: 'ge',
      headline: `Pressão no ${club.shortName} após tropeço em casa diante do ${oppClub?.shortName ?? 'rival'}`,
      summary: 'Diretoria cobra reação imediata na próxima rodada para estabilizar a confiança.',
      clubId: career.clubId,
      timestamp: 'Bastidores',
    });
  }
  if (career.pressTensionNextMatch) {
    if (diff > 0) {
      boardDelta += 4;
      moraleShift += 3;
      roundEvents.push({
        id: `news-presser-win-${Date.now()}`,
        category: 'resultado',
        source: 'SporTV',
        headline: `Deu certo! ${club.shortName} vence após coletiva quente do técnico`,
        summary: 'Equipe confirmou o discurso provocador dentro de campo (+4% Confiança).',
        clubId: career.clubId,
        timestamp: 'Pós-jogo',
      });
    } else if (diff < 0) {
      boardDelta -= 4;
      roundEvents.push({
        id: `news-presser-loss-${Date.now()}`,
        category: 'tecnico',
        source: 'ge',
        headline: `Cobrança dobrada! Derrota pesa após declaração polêmica na coletiva`,
        summary: 'Imprensa e diretoria apontam excesso de confiança antes do duelo.',
        clubId: career.clubId,
        timestamp: 'Coletiva',
      });
    }
  }

  const effectiveSide = userSide ?? (isHome ? 'home' : 'away');
  const wonShootout =
    matchStats?.penaltyShootout && matchStats.penaltyShootout.winner === effectiveSide;
  if (matchStats?.penaltyShootout) {
    moraleShift += wonShootout ? 5 : -3;
    roundEvents.push({
      id: `news-pen-${Date.now()}`,
      category: 'resultado',
      source: 'ge',
      headline: wonShootout
        ? `HERÓI NOS PÊNALTIS! ${club.shortName} vence ${oppClub?.shortName ?? ''} por ${matchStats.penaltyShootout.homeScore}x${matchStats.penaltyShootout.awayScore}`
        : `Queda nos pênaltis (${matchStats.penaltyShootout.homeScore}x${matchStats.penaltyShootout.awayScore}) contra o ${oppClub?.shortName ?? 'adversário'}`,
      summary: wonShootout
        ? `${matchStats.penaltyShootout.heroGkName ?? 'Goleiro'} brilhou nas penalidades e garantiu a vaga!`
        : 'Equipe lutou até o fim da prorrogação, mas acabou superada nas cobranças alternadas.',
      clubId: career.clubId,
      timestamp: 'Mata-mata',
    });
  }

  if (comebackWin) {
    roundEvents.push({
      id: `news-comeback-${Date.now()}`,
      category: 'resultado',
      source: 'SporTV',
      headline: `VIRADA HISTÓRICA! ${club.shortName} reage após estar 2+ gols atrás`,
      summary: `Postura agressiva no 2º tempo garantiu reação memorável diante do ${oppClub?.shortName ?? 'adversário'}.`,
      clubId: career.clubId,
      timestamp: 'Épico',
    });
  }

  const prevRec = career.records ?? { biggestWinDiff: 0, unbeatenStreak: 0, bestUnbeatenStreak: 0 };
  const nextUnbeaten = diff >= 0 ? (prevRec.unbeatenStreak ?? 0) + 1 : 0;
  const bestUnbeaten = Math.max(prevRec.bestUnbeatenStreak ?? 0, nextUnbeaten);
  const isNewBiggestWin = diff > (prevRec.biggestWinDiff ?? 0);

  const achievements: CareerAchievement[] = [...(career.achievements ?? [])];
  const unlockAch = (id: string, title: string, description: string) => {
    if (!achievements.some((a) => a.id === id)) {
      achievements.push({ id, title, description, unlockedSeason: career.seasonYear });
    }
  };
  if (nextUnbeaten >= 5) unlockAch('ach-unbeaten-5', 'Muralha Invicta', 'Alcançou 5 jogos seguidos sem derrota.');
  if (diff >= 3) unlockAch('ach-goleada', 'Show de Gols', `Venceu ${oppClub?.shortName ?? 'rival'} por 3+ gols de diferença.`);
  if (nextChemistry >= 85) unlockAch('ach-entrosado', 'Máquina Entrosada', 'Atingiu 85% de entrosamento coletivo.');
  if (comebackWin) unlockAch('ach-virada', 'Virada Heroica', 'Reagiu após estar 2+ gols atrás no placar.');
  if (wonShootout) unlockAch('ach-penaltis', 'Nervos de Aço', 'Venceu decisão por pênaltis em mata-mata.');

  const scorerName = performances?.find((pf) => pf.goals > 0)?.name;
  const newSocialPosts = generatePostMatchInstaBallPosts({
    club,
    opponentClub: oppClub,
    goalsFor,
    goalsAgainst,
    scorerName,
    comebackWin,
    superSubName,
    youthDebutScorer,
    penaltyShootout: matchStats?.penaltyShootout,
    userSide: effectiveSide,
  });

  return {
    squad: nextSquad,
    teamMorale: Math.max(25, Math.min(100, (career.teamMorale ?? 78) + moraleShift + (bichoPaid > 0 ? 3 : 0))),
    teamChemistry: nextChemistry,
    boardConfidence: Math.max(12, Math.min(100, career.boardConfidence + boardDelta)),
    internalBonusActive: false,
    pressTensionNextMatch: false,
    transferWindowRoundsLeft: nextWinLeft,
    transferWindowOpen: nextWinOpen,
    budgetMillions: nextBudget,
    financialLedger: [...newLedgerEntries, ...(career.financialLedger ?? [])].slice(0, 24),
    h2hRecords: {
      ...(career.h2hRecords ?? {}),
      [opponentClubId]: nextH2H,
    },
    records: {
      biggestWinDiff: isNewBiggestWin ? diff : (prevRec.biggestWinDiff ?? 0),
      biggestWinScore: isNewBiggestWin
        ? `${club.shortName} ${goalsFor}x${goalsAgainst} ${oppClub?.shortName ?? ''}`
        : prevRec.biggestWinScore,
      unbeatenStreak: nextUnbeaten,
      bestUnbeatenStreak: bestUnbeaten,
    },
    achievements,
    socialFeed: [...newSocialPosts, ...(career.socialFeed ?? [])].slice(0, 12),
    careerNews: roundEvents.length
      ? [...roundEvents, ...(career.careerNews ?? [])].slice(0, 14)
      : career.careerNews,
  };
}

export function computeTournamentScenarioHint(
  seasonState: CompetitionSeasonState,
  comp: Competition,
  clubId: string
): string | null {
  if (seasonState.championId) return null;
  if (comp.format === 'knockout') {
    const rem = seasonState.totalRounds - seasonState.currentRound;
    if (rem <= 0) return 'Final Única: vitória no tempo normal ou nos pênaltis garante a taça!';
    return `Mata-mata (Fase ${seasonState.currentRound}/${seasonState.totalRounds}): empate leva à prorrogação e pênaltis.`;
  }
  const idx = seasonState.standings.findIndex((s) => s.clubId === clubId);
  if (idx === -1) return null;
  const row = seasonState.standings[idx];
  const leader = seasonState.standings[0];
  const roundsLeft = Math.max(0, seasonState.totalRounds - seasonState.currentRound + 1);
  if (roundsLeft === 1) {
    if (idx === 0) {
      const gap = row.points - (seasonState.standings[1]?.points ?? 0);
      return gap > 0
        ? `Última rodada: líder com +${gap} pt(s) — vitória confirma o título!`
        : 'Final por pontos corridos: precisa vencer e manter melhor saldo/vitórias!';
    }
    if (leader && leader.points - row.points <= 3) {
      return `Última rodada: vitória pode render o título dependendo do saldo (${row.gd})!`;
    }
    if (idx >= seasonState.standings.length - 4) {
      return 'Rodada decisiva contra o Z-4: vitória é obrigatória para escapar do rebaixamento!';
    }
    return `Última rodada (${idx + 1}º lugar): vitória melhora premiação e classificação final.`;
  }
  if (idx === 0) return `Líder com ${row.points} pts (${roundsLeft} rodadas restantes).`;
  if (idx <= 3) return `No G-4 (${idx + 1}º · ${row.points} pts) — a ${Math.max(0, (leader?.points ?? 0) - row.points)} pts da ponta.`;
  if (idx >= seasonState.standings.length - 4 && seasonState.standings.length >= 8) {
    return `Zona de atenção (${idx + 1}º · ${row.points} pts) — foque em pontuar em casa.`;
  }
  return `${idx + 1}º lugar · ${row.points} pts · Faltam ${roundsLeft} rodada(s).`;
}

export function getMoraleTierLabel(morale = 76): { label: string; colorClass: string } {
  if (morale >= 88) return { label: 'Eufórico', colorClass: 'text-emerald-300' };
  if (morale >= 74) return { label: 'Motivado', colorClass: 'text-sky-300' };
  if (morale >= 58) return { label: 'Normal', colorClass: 'text-slate-300' };
  if (morale >= 42) return { label: 'Instável', colorClass: 'text-amber-300' };
  return { label: 'Insatisfeito', colorClass: 'text-rose-300' };
}

export function assignMatchReferee(seedStr: string): {
  name: string;
  strictness: RefereeStrictness;
  label: string;
} {
  const refs: { name: string; strictness: RefereeStrictness; label: string }[] = [
    { name: 'Anderson Daronco', strictness: 'balanced', label: 'Equilibrado' },
    { name: 'Raphael Claus', strictness: 'strict', label: 'Rigoroso nos cartões' },
    { name: 'Wilton Pereira Sampaio', strictness: 'strict', label: 'Rigoroso em faltas' },
    { name: 'Ramon Abatti Abel', strictness: 'lenient', label: 'Deixa o jogo correr' },
    { name: 'Edina Alves Batista', strictness: 'balanced', label: 'Critério técnico' },
    { name: 'Flávio Rodrigues de Souza', strictness: 'lenient', label: 'Jogo físico liberado' },
  ];
  let sum = 0;
  for (let i = 0; i < seedStr.length; i++) sum += seedStr.charCodeAt(i);
  return refs[sum % refs.length];
}

export function computeSquadMonthlyWageMillions(squad: SquadPlayer[]): number {
  const totalK = squad.reduce((acc, p) => acc + (p.wageThousands ?? 45), 0);
  return Math.round((totalK / 1000) * 100) / 100;
}

export function areRivalClubs(clubAId: string, clubBId: string): boolean {
  const pairs: [string, string][] = [
    ['flamengo', 'fluminense'],
    ['flamengo', 'vasco'],
    ['corinthians', 'palmeiras'],
    ['saopaulo', 'corinthians'],
    ['gremio', 'internacional'],
    ['atleticomg', 'cruzeiro'],
    ['bahia', 'vitoria'],
    ['atleticopr', 'coritiba'],
    ['ceara', 'fortaleza'],
    ['goias', 'vilanovago'],
    ['sport', 'nautico'],
    ['sport', 'santacruz'],
  ];
  return pairs.some(([a, b]) => (clubAId === a && clubBId === b) || (clubAId === b && clubBId === a));
}

export function generateFreeAgents(userClub: Club): TransferTarget[] {
  const names = [
    'Diego Costa', 'Willian Arão', 'Alexandre Pato', 'Marcelo Grohe', 'Maicon Roque',
    'Yago Pikachu', 'Romarinho', 'Douglas Costa', 'Leandro Castán', 'Thiago Galhardo',
    'Gustavo Ferrareis', 'Matheus Bidu',
  ];
  const positions: PlayerPosition[] = ['ATA', 'VOL', 'MEI', 'GOL', 'ZAG', 'LD', 'ATA', 'MEI', 'ZAG', 'ATA', 'LD', 'LE'];
  const baseOvr = Math.max(66, Math.min(79, userClub.rating.ovr - 1));

  return names.map((name, idx) => {
    const pos = positions[idx % positions.length];
    const age = 26 + ((idx * 3) % 9);
    const ovr = Math.max(65, Math.min(81, baseOvr + ((idx % 5) - 2)));
    const wage = Math.round((ovr - 55) * 8 + 30);
    const player: SquadPlayer = {
      id: `fa-${idx}-${name.toLowerCase().replace(/\s+/g, '')}`,
      number: 18 + idx,
      name,
      position: pos,
      rating: ovr,
      pace: Math.min(90, ovr + (pos === 'ATA' ? 3 : -2)),
      shooting: pos === 'ATA' ? ovr + 4 : ovr - 4,
      passing: ovr,
      dribbling: ovr + 1,
      defending: pos === 'ZAG' || pos === 'VOL' ? ovr + 3 : ovr - 14,
      physical: ovr,
      age,
      potential: Math.min(84, ovr + 2),
      marketValue: 0,
      wageThousands: wage,
      contractYears: 0,
      skinTone: SKINS[idx % SKINS.length],
      hairColor: HAIRS[idx % HAIRS.length],
      hairStyle: YOUTH_HAIR[idx % YOUTH_HAIR.length],
    };
    return {
      id: `tr-free-${idx}`,
      player,
      fromClubId: 'free_agent',
      fee: 0,
      wage,
      releaseClause: Math.max(4, Math.round((ovr - 56) * 1.1)),
      contractYears: 2,
      scouted: true,
      willingness: 'high',
      preferredRole: ovr >= userClub.rating.ovr ? 'Titular Absoluto' : 'Rodízio',
    };
  });
}

export function applyLockerRoomAction(
  career: CareerState,
  action: 'praise' | 'demand' | 'promise' | 'team_meeting' | 'bicho',
  playerIdOrName?: string
): { ok: boolean; nextCareer: CareerState; message: string } {
  if (action === 'bicho') {
    if (career.internalBonusActive) {
      return { ok: false, nextCareer: career, message: 'O bicho por vitória já está combinado para o próximo jogo!' };
    }
    return {
      ok: true,
      message: 'Premiação interna ("Bicho") combinada! (+6% Moral; paga R$ 0,5M se vencer).',
      nextCareer: {
        ...career,
        internalBonusActive: true,
        teamMorale: Math.min(100, (career.teamMorale ?? 76) + 6),
      },
    };
  }

  if (action === 'team_meeting') {
    return {
      ok: true,
      message: 'Reunião de vestiário realizada! Grupo fechado e +7% Moral coletiva.',
      nextCareer: {
        ...career,
        teamMorale: Math.min(100, (career.teamMorale ?? 76) + 7),
        teamChemistry: Math.min(100, (career.teamChemistry ?? 72) + 3),
        squad: career.squad.map((p) => ({
          ...p,
          morale: Math.min(100, (p.morale ?? 75) + 6),
        })),
      },
    };
  }

  if (!playerIdOrName) return { ok: false, nextCareer: career, message: 'Selecione um atleta.' };

  const target = career.squad.find((p) => (p.id ?? p.name) === playerIdOrName || p.name === playerIdOrName);
  if (!target) return { ok: false, nextCareer: career, message: 'Atleta não encontrado.' };

  const moraleBoost = action === 'praise' ? 9 : action === 'promise' ? 12 : 4;
  const nextSquad = career.squad.map((p) =>
    (p.id ?? p.name) === playerIdOrName || p.name === playerIdOrName
      ? {
          ...p,
          morale: Math.min(100, (p.morale ?? 74) + moraleBoost),
          promisedRole: action === 'promise' ? ('Titular Absoluto' as const) : p.promisedRole,
        }
      : p
  );

  const label =
    action === 'praise'
      ? `Você elogiou os treinos de ${target.name} (+9 Moral).`
      : action === 'promise'
      ? `Titularidade prometida para ${target.name} (+12 Moral).`
      : `Cobrança firme em ${target.name} gerou foco para a rodada (+4 Moral).`;

  return {
    ok: true,
    message: label,
    nextCareer: {
      ...career,
      squad: nextSquad,
    },
  };
}

export function hireOrUpgradeStaff(
  career: CareerState,
  role: StaffMember['role']
): { ok: boolean; nextCareer: CareerState; message: string } {
  const list: StaffMember[] = career.staff ?? [
    { role: 'auxiliar', name: 'Carlos Eduardo', level: 1, bonusLabel: '+Entrosamento e tática' },
    { role: 'preparador', name: 'Rodrigo Santana', level: 1, bonusLabel: '+Recuperação física' },
    { role: 'analista', name: 'Lucas Mendes', level: 1, bonusLabel: '+Scout e moral pós-jogo' },
  ];
  const curr = list.find((s) => s.role === role);
  const currLvl = curr?.level ?? 1;
  if (currLvl >= 3) {
    return { ok: false, nextCareer: career, message: 'Profissional já está no nível máximo (Nv. 3).' };
  }
  const cost = currLvl === 1 ? 3.5 : 7.0;
  if (career.budgetMillions < cost) {
    return { ok: false, nextCareer: career, message: `Caixa insuficiente (precisa R$ ${cost.toFixed(1)}M).` };
  }
  const nextLvl = (currLvl + 1) as 2 | 3;
  const nextStaff = list.map((s) => (s.role === role ? { ...s, level: nextLvl } : s));
  const fin: FinancialLedgerEntry = {
    id: `fin-staff-${Date.now()}`,
    seasonYear: career.seasonYear,
    round: career.seasonState.currentRound,
    category: 'estrutura',
    description: `Aprimoramento comissão (${role} Nv.${nextLvl})`,
    deltaMillions: -cost,
  };
  return {
    ok: true,
    message: `Comissão técnica evoluída para o Nível ${nextLvl}! (-R$ ${cost.toFixed(1)}M)`,
    nextCareer: {
      ...career,
      budgetMillions: Math.round((career.budgetMillions - cost) * 10) / 10,
      staff: nextStaff,
      financialLedger: [fin, ...(career.financialLedger ?? [])].slice(0, 24),
    },
  };
}

export function takeOrPayBankLoan(
  career: CareerState,
  action: 'take' | 'repay'
): { ok: boolean; nextCareer: CareerState; message: string } {
  const debt = career.bankDebtMillions ?? 0;
  if (action === 'take') {
    if (debt >= 20) {
      return { ok: false, nextCareer: career, message: 'Limite de crédito bancário (R$ 20M) atingido.' };
    }
    const fin: FinancialLedgerEntry = {
      id: `fin-loan-${Date.now()}`,
      seasonYear: career.seasonYear,
      round: career.seasonState.currentRound,
      category: 'emprestimo',
      description: 'Empréstimo Bancário (+R$ 10,0M caixa; dívida +R$ 11,5M)',
      deltaMillions: 10,
    };
    return {
      ok: true,
      message: 'Empréstimo de R$ 10,0M creditado no caixa (saldo devedor R$ 11,5M com juros).',
      nextCareer: {
        ...career,
        budgetMillions: Math.round((career.budgetMillions + 10) * 10) / 10,
        bankDebtMillions: Math.round((debt + 11.5) * 10) / 10,
        financialLedger: [fin, ...(career.financialLedger ?? [])].slice(0, 24),
      },
    };
  }

  if (debt <= 0) {
    return { ok: false, nextCareer: career, message: 'Clube não possui dívidas bancárias ativas.' };
  }
  const pay = Math.min(debt, 6);
  if (career.budgetMillions < pay) {
    return { ok: false, nextCareer: career, message: `Caixa insuficiente para amortizar R$ ${pay.toFixed(1)}M.` };
  }
  const fin: FinancialLedgerEntry = {
    id: `fin-repay-${Date.now()}`,
    seasonYear: career.seasonYear,
    round: career.seasonState.currentRound,
    category: 'emprestimo',
    description: `Amortização de empréstimo (-R$ ${pay.toFixed(1)}M)`,
    deltaMillions: -pay,
  };
  return {
    ok: true,
    message: `Amortizado R$ ${pay.toFixed(1)}M da dívida bancária!`,
    nextCareer: {
      ...career,
      budgetMillions: Math.round((career.budgetMillions - pay) * 10) / 10,
      bankDebtMillions: Math.max(0, Math.round((debt - pay) * 10) / 10),
      financialLedger: [fin, ...(career.financialLedger ?? [])].slice(0, 24),
    },
  };
}

export function computeSectorStrength(squad: SquadPlayer[]): {
  gk: number;
  def: number;
  mid: number;
  att: number;
} {
  const starters = squad.slice(0, 11);
  const avg = (arr: SquadPlayer[], fallback: number) =>
    arr.length ? Math.round(arr.reduce((a, p) => a + p.rating, 0) / arr.length) : fallback;
  const gks = starters.filter((p) => p.position === 'GOL');
  const defs = starters.filter((p) => p.position === 'ZAG' || p.position === 'LD' || p.position === 'LE');
  const mids = starters.filter((p) => p.position === 'VOL' || p.position === 'MEI');
  const atts = starters.filter((p) => p.position === 'ATA');
  return {
    gk: avg(gks, 72),
    def: avg(defs, 72),
    mid: avg(mids, 72),
    att: avg(atts, 72),
  };
}

export function saveTacticalPresetInCareer(
  career: CareerState,
  name: string
): CareerState {
  const cleanName = name.trim() || `Esquema ${(career.tacticalPresets?.length ?? 0) + 1}`;
  const newPreset: TacticalPreset = {
    id: `preset-${Date.now()}`,
    name: cleanName,
    tactics: { ...career.tactics },
  };
  return {
    ...career,
    tacticalPresets: [newPreset, ...(career.tacticalPresets ?? [])].slice(0, 4),
  };
}




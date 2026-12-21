export type KitPattern = 'solid' | 'stripes' | 'hoops' | 'sash' | 'half' | 'band';
export type KitChoice = 'home' | 'away' | 'third';
export type ShieldShape = 'classic' | 'circle' | 'diamond' | 'crest' | 'shield';
export type BrazilianRegion = 'Sudeste' | 'Sul' | 'Nordeste' | 'Centro-Oeste' | 'Norte';
export type PlayerPosition = 'GOL' | 'ZAG' | 'LD' | 'LE' | 'VOL' | 'MEI' | 'ATA';

export type HairStyle = 'short' | 'fade' | 'afro' | 'mohawk' | 'long' | 'bald';
export type BeardStyle = 'none' | 'stubble' | 'full' | 'goatee';
export type PlayStyle = 'velocista' | 'maestro' | 'artilheiro' | 'motor' | 'xerife';
export type FcPlayStyleId =
  | 'finesse_shot'
  | 'trivela'
  | 'power_shot'
  | 'speed_dribbler'
  | 'incisive_pass'
  | 'aerial_fortress'
  | 'quick_step'
  | 'chip_shot';
export type RunningStyleId = 'explosivo' | 'elegante' | 'potente' | 'agil';
export type ShootingStyleId = 'colocado' | 'bomba' | 'trivela' | 'cavadinha';
export type CustomCoachOutfit = 'terno_executivo' | 'agasalho_clube' | 'social_esportivo' | 'jaqueta_bone';
export type CoachSidelineStyle = 'motivador' | 'estrategista' | 'pressao_total' | 'elegante';
export type BroadcastStyle =
  | 'tv_aberta'
  | 'tv_domingo'
  | 'premiere'
  | 'ppv_ultra'
  | 'ppv_noir'
  | 'sportv'
  | 'caze_stream';

export interface PlayerSeasonStats {
  matches: number;
  goals: number;
  assists: number;
  saves: number;
  tackles: number;
  passesCompleted: number;
  passesAttempted: number;
  shots: number;
  yellowCards: number;
  redCards: number;
  avgRating: number;
}

export interface PlayerCareerStats {
  matches: number;
  goals: number;
  assists: number;
  saves: number;
  tackles: number;
  titles: number;
}

export interface SquadPlayer {
  id?: string;
  number: number;
  name: string;
  position: PlayerPosition;
  rating: number;
  pace: number;
  shooting: number;
  passing: number;
  dribbling?: number;
  defending?: number;
  physical?: number;
  age?: number;
  potential?: number;
  marketValue?: number;
  wageThousands?: number;
  contractYears?: number;
  releaseClauseMillions?: number;
  onLoanFromClubId?: string | null;
  loanSeasonsLeft?: number;
  injuredMatches?: number;
  injurySeverity?: 'leve' | 'moderada' | 'grave';
  injuryType?: string;
  stamina?: number;
  morale?: number;
  yellowAccumulated?: number;
  suspendedMatches?: number;
  sellOnPct?: number;
  buyOptionMillions?: number;
  buybackMillions?: number;
  goalBonusMillions?: number;
  titleBonusMillions?: number;
  transferStatus?: 'a_venda' | 'negociavel' | 'intocavel';
  consistency?: number;
  composure?: number;
  promisedRole?: 'Titular Absoluto' | 'Rodízio' | 'Promessa';
  photoUrl?: string;
  playerPhotoUrl?: string;
  skinTone: string;
  hairColor: string;
  hairStyle?: HairStyle;
  beardStyle?: BeardStyle;
  bootColor?: string;
  heightCm?: number;
  weightKg?: number;
  muscleTone?: number;
  heightScale?: number;
  buildScale?: number;
  bodyType?: 'esguio' | 'atletico' | 'musculoso' | 'forte' | 'robusto';
  preferredFoot?: 'Direito' | 'Esquerdo';
  skillMoves?: 1 | 2 | 3 | 4 | 5;
  weakFoot?: 1 | 2 | 3 | 4 | 5;
  workRateAtt?: 'Alto' | 'Médio' | 'Baixo';
  workRateDef?: 'Alto' | 'Médio' | 'Baixo';
  fcPlayStyle?: FcPlayStyleId;
  runningStyle?: RunningStyleId;
  shootingStyle?: ShootingStyleId;
  celebrationStyle?: FcCelebrationStyle;
  isCustomPlayer?: boolean;
  isYouthGraduate?: boolean;
  seasonStats?: PlayerSeasonStats;
  careerStats?: PlayerCareerStats;
}

export type BodyBuildType = 'esguio' | 'atletico' | 'musculoso' | 'forte' | 'robusto';

export interface CustomPlayerProfile {
  name: string;
  number: number;
  position: PlayerPosition;
  preferredFoot: 'Direito' | 'Esquerdo';
  playStyle: PlayStyle;
  skinTone: string;
  hairStyle: HairStyle;
  hairColor: string;
  beardStyle: BeardStyle;
  bootColor: string;
  heightCm: number;
  weightKg?: number;
  muscleTone?: number;
  buildType: BodyBuildType;
  attributes: {
    pace: number;
    shooting: number;
    passing: number;
    dribbling: number;
    defending: number;
    physical: number;
  };
  assignedClubId: string;
  fcPlayStyle?: FcPlayStyleId;
  runningStyle?: RunningStyleId;
  shootingStyle?: ShootingStyleId;
  celebrationStyle?: FcCelebrationStyle;
  skillMoves?: 1 | 2 | 3 | 4 | 5;
  weakFoot?: 1 | 2 | 3 | 4 | 5;
  workRateAtt?: 'Alto' | 'Médio' | 'Baixo';
  workRateDef?: 'Alto' | 'Médio' | 'Baixo';
  birthCountryCode?: string;
  birthCountryName?: string;
}

export interface CustomCoachProfile {
  name: string;
  nationalityState: string;
  outfit: CustomCoachOutfit;
  suitColor: string;
  accentColor: string;
  skinTone: string;
  hairStyle: HairStyle;
  hairColor: string;
  beardStyle: BeardStyle;
  glasses: boolean;
  cap: boolean;
  heightCm: number;
  buildType: 'esguio' | 'atletico' | 'forte';
  sidelineStyle: CoachSidelineStyle;
  preferredFormation: FormationId;
}

export interface SquadPlayerOverride {
  clubId: string;
  playerKey: string;
  originalName: string;
  name: string;
  number: number;
  position: PlayerPosition;
  preferredFoot: 'Direito' | 'Esquerdo';
  skinTone: string;
  hairStyle: HairStyle;
  hairColor: string;
  beardStyle: BeardStyle;
  bootColor: string;
  heightCm: number;
  weightKg?: number;
  muscleTone?: number;
  buildType: BodyBuildType;
  fcPlayStyle: FcPlayStyleId;
  runningStyle: RunningStyleId;
  shootingStyle: ShootingStyleId;
  celebrationStyle?: FcCelebrationStyle;
  skillMoves: 1 | 2 | 3 | 4 | 5;
  weakFoot: 1 | 2 | 3 | 4 | 5;
  workRateAtt: 'Alto' | 'Médio' | 'Baixo';
  workRateDef: 'Alto' | 'Médio' | 'Baixo';
  attributes: {
    pace: number;
    shooting: number;
    passing: number;
    dribbling: number;
    defending: number;
    physical: number;
  };
}

export type FormationId = '4-3-3' | '4-4-2' | '4-2-3-1' | '3-5-2' | '5-3-2';
export type TacticalMentality = 'defensive' | 'balanced' | 'attacking' | 'high_press';
export type PassingStyle = 'short' | 'mixed' | 'direct';

export type SubstitutionStrategy =
  | 'balanced'
  | 'preserve_stamina'
  | 'aggressive_attack'
  | 'protect_lead'
  | 'manual_only';

export interface PlannedSubstitutionRule {
  id: string;
  outPlayerId: string;
  inPlayerId: string;
  minute: number; // 46..88
  condition: 'always' | 'losing' | 'winning' | 'tied';
}

export interface SubstitutionPlan {
  strategy: SubstitutionStrategy;
  fatigueThreshold: number; // 45..80 (%)
  minSubMinute: number; // 46..78
  autoSubOnYellowOrKnock: boolean;
  plannedSubs: PlannedSubstitutionRule[];
}

export type TacticalTempo = 'slow' | 'balanced' | 'fast';
export type TacticalWidth = 'narrow' | 'balanced' | 'wide';
export type AttackerRole = 'pivot' | 'mobile' | 'falso9';
export type MidfielderRole = 'maestro' | 'box_to_box' | 'contencao';
export type FullbackRole = 'stay' | 'balanced' | 'overlap';
export type RefereeStrictness = 'lenient' | 'balanced' | 'strict';
export type CareerDifficulty = 'facil' | 'realista' | 'lendario';

export interface TacticalInstructions {
  tightMarking?: boolean;
  overlapFullbacks?: boolean;
  fastCounter?: boolean;
}

export interface TeamTactics {
  formation: FormationId;
  mentality: TacticalMentality;
  passingStyle: PassingStyle;
  pressing: number; // 0..100
  lineHeight: number; // 0..100
  tempo?: TacticalTempo;
  width?: TacticalWidth;
  attackerRole?: AttackerRole;
  midfielderRole?: MidfielderRole;
  fullbackRole?: FullbackRole;
  instructions?: TacticalInstructions;
  substitutionPlan?: SubstitutionPlan;
}

export type CrestEmblemIcon =
  | 'none'
  | 'star'
  | 'crown'
  | 'ball'
  | 'flame'
  | 'lightning'
  | 'wings'
  | 'anchor';

export type CrestRibbonStyle = 'band' | 'bottom' | 'none';

export interface CustomCrestConfig {
  mode?: 'official' | 'custom';
  officialSourceClubId?: string;
  officialSourceClubName?: string;
  officialCrestUrl?: string;
  crestPosX?: number; // 28..72 (% across jersey width, default 62 = left chest)
  crestPosY?: number; // 16..58 (% down jersey height, default 25 = chest)
  crestScale?: number; // 0.65..1.45 (default 1.0)
  shape: ShieldShape;
  pattern: KitPattern;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  borderWidth: number; // 3..7
  icon: CrestEmblemIcon;
  starsCount: 0 | 1 | 2 | 3 | 4 | 5;
  ribbonStyle: CrestRibbonStyle;
  foundedYear?: string;
}

export interface CustomKitVariant extends ClubColors {
  collar?: 'crew' | 'v_neck' | 'polo' | 'mandarin';
  sleeveColor?: string;
  shoulderStripes?: boolean;
  fabricPreset?:
    | 'aero_jacquard'
    | 'dry_mesh'
    | 'pro_knit'
    | 'hex_weave'
    | 'retro_ribbed'
    | 'carbon_stealth'
    | 'diamond_stitch'
    | 'thermal_knit';
  numberColor?: string;
  customCrest?: CustomCrestConfig;
}

export interface CustomKitCollection {
  home?: CustomKitVariant;
  away?: CustomKitVariant;
  third?: CustomKitVariant;
  supplier?:
    | 'nike'
    | 'adidas'
    | 'puma'
    | 'umbro'
    | 'kappa'
    | 'new_balance'
    | 'reebok'
    | 'castore'
    | 'mizuno'
    | 'topper';
  mainSponsor?: string;
}

export interface ClubColors {
  primary: string;
  secondary: string;
  accent: string;
  shorts: string;
  socks: string;
  pattern: KitPattern;
  gkColor: string;
}

export type ChantDrumStyle = 'samba_enredo' | 'bumbo_pesado' | 'charanga' | 'batucada_norte';
export type ChantMotif = 'poropopo' | 'ole_gol' | 'caldeirao' | 'vamo_virar';
export type ChantSituation = 'geral' | 'gol' | 'pressao';

export interface CustomChantEntry {
  title: string;
  lyrics: string;
  bpm: number;
  drumStyle: ChantDrumStyle;
  motif?: ChantMotif;
}

export interface CustomClubAnthem {
  title: string;
  subtitle?: string;
  chantName: string;
  lyrics: string[];
  bpm: number;
  melodyHz: number[];
  styleId?: 'marcha_classica' | 'epico_sinfonico' | 'samba_arquibancada' | 'rock_fanfarra';
  drumStyle?: ChantDrumStyle;
  goalChant?: CustomChantEntry;
  pressureChant?: CustomChantEntry;
}

export type ContinentId =
  | 'América do Sul'
  | 'Europa'
  | 'América do Norte'
  | 'África'
  | 'Ásia'
  | 'Oceania';

export interface Club {
  id: string;
  name: string;
  shortName: string;
  state: string;
  city: string;
  stadium: string;
  capacity: number;
  colors: ClubColors;
  shieldShape: ShieldShape;
  customCrest?: CustomCrestConfig;
  customKits?: CustomKitCollection;
  customAnthem?: CustomClubAnthem;
  nationalDivision?: 'A' | 'B' | 'C' | 'D' | 'sem_divisao';
  stateDivision?: 1 | 2 | 3;
  countryCode?: string;
  countryName?: string;
  continent?: ContinentId;
  leagueId?: string;
  leagueName?: string;
  lat?: number;
  lng?: number;
  isWorldClub?: boolean;
  isNationalTeam?: boolean;
  isCustomClub?: boolean;
  crestUrl: string;
  kitHomeUrl: string;
  kitAwayUrl: string;
  rating: {
    att: number;
    mid: number;
    def: number;
    ovr: number;
  };
  squad: SquadPlayer[];
}

export type CompetitionCategory = 'nacional' | 'estadual' | 'internacional';
export type CompetitionFormat = 'league' | 'knockout';

export interface Competition {
  id: string;
  name: string;
  shortName: string;
  category: CompetitionCategory;
  format: CompetitionFormat;
  region?: BrazilianRegion;
  continent?: ContinentId;
  countryCode?: string;
  countryName?: string;
  stateCode?: string;
  stateName?: string;
  federation?: string;
  stateDivisionLevel?: 1 | 2 | 3;
  divisionBadge?: string;
  trophyColor: string;
  accentColor: string;
  clubIds: string[];
  description: string;
}

export interface StandingRow {
  clubId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
  form: ('V' | 'E' | 'D')[];
}

export interface Fixture {
  id: string;
  round: number;
  homeId: string;
  awayId: string;
  homeGoals: number | null;
  awayGoals: number | null;
  played: boolean;
}

export interface SeasonPlayerStatRecord {
  playerKey: string;
  name: string;
  number: number;
  position: PlayerPosition;
  clubId: string;
  matches: number;
  goals: number;
  assists: number;
  isRealMatchStat?: boolean;
}

export interface CompetitionSeasonState {
  competitionId: string;
  userClubId: string;
  currentRound: number;
  totalRounds: number;
  standings: StandingRow[];
  fixtures: Fixture[];
  championId: string | null;
  playerStats?: Record<string, SeasonPlayerStatRecord>;
}

export interface YouthProspect {
  id: string;
  name: string;
  age: number;
  position: PlayerPosition;
  rating: number;
  potential: number;
  potentialRange?: [number, number];
  originState: string;
  skinTone: string;
  hairColor: string;
  hairStyle: HairStyle;
  trainingProgress: number; // 0..100
  preferredFoot?: 'Direito' | 'Esquerdo';
  trait?: string;
  trainingFocus?: 'balanced' | 'attack' | 'playmaking' | 'defense' | 'physical';
  scouted?: boolean;
  signedToAcademy?: boolean;
  seasonsInAcademy?: number;
  attributes?: {
    pace: number;
    shooting: number;
    passing: number;
    dribbling: number;
    defending: number;
    physical: number;
  };
}

export interface YouthScoutMission {
  id: string;
  region: BrazilianRegion | 'Todo o Brasil';
  positionFocus: 'ALL' | PlayerPosition;
  durationRounds: number;
  roundsRemaining: number;
  scoutName: string;
  costMillions: number;
}

export interface TransferTarget {
  id: string;
  player: SquadPlayer;
  fromClubId: string;
  fee: number; // in millions R$
  loanFee?: number;
  wage: number; // in thousands R$/month
  releaseClause: number;
  contractYears: number;
  scouted?: boolean;
  shortlisted?: boolean;
  willingness?: 'high' | 'medium' | 'low';
  preferredRole?: 'Titular Absoluto' | 'Rodízio' | 'Promessa';
}

export interface IncomingTransferOffer {
  id: string;
  playerId: string;
  playerName: string;
  fromClubId: string;
  offerFeeMillions: number;
  isLoanOffer: boolean;
  wageSharePct?: number;
}

export interface CareerNewsItem {
  id: string;
  category: 'transferencia' | 'resultado' | 'lesao' | 'tecnico' | 'rumor';
  source: 'ge' | 'Transfermarkt BR' | 'SporTV' | 'FSM News';
  headline: string;
  summary: string;
  clubId?: string;
  timestamp: string;
}

export type CareerStrategyId = 'base_talent' | 'jogo_bonito' | 'eficiencia_tatica' | 'hegemonia_nacional';

export interface BoardObjective {
  id: string;
  title: string;
  description: string;
  targetType: 'position' | 'goals' | 'youth' | 'budget' | 'trophy';
  targetValue: number;
  currentValue: number;
  completed: boolean;
  seasonTarget: number;
}

export type TrophyTier = 'mundial' | 'continental' | 'nacional' | 'estadual' | 'regional';

export interface ChampionSquadMember {
  number: number;
  name: string;
  position: PlayerPosition;
  isStarter: boolean;
  roleTag?: string;
  matches: number;
  goals: number;
  assists: number;
  avgRating: number;
  rating?: number;
  playerPhotoUrl?: string;
}

export interface ClubTrophyExhibit {
  id: string;
  clubId: string;
  competitionName: string;
  shortCompetition: string;
  year: number;
  tier: TrophyTier;
  coachName: string;
  formation: FormationId;
  decisiveScore: string;
  decisiveVenue: string;
  campaignRecord: string;
  historicalNote: string;
  mvpName: string;
  topScorerName: string;
  topScorerGoals: number;
  squad: ChampionSquadMember[];
  source: 'historico' | 'carreira' | 'campeonato';
}

export interface CareerTrophyRecord {
  seasonYear: number;
  competitionName: string;
  clubName: string;
  clubId?: string;
  coachName?: string;
  formation?: FormationId;
  campaignRecord?: string;
  decisiveScore?: string;
  squadSnapshot?: ChampionSquadMember[];
}

export interface ChampionshipWinnerRecord {
  id: string;
  competitionId: string;
  competitionName: string;
  shortName: string;
  tier: TrophyTier;
  editionYear: number;
  winnerClubId: string;
  runnerUpClubId?: string | null;
  userClubId: string;
  decisiveScore: string;
  campaignRecord: string;
  coachName: string;
  formation: FormationId;
  squadSnapshot: ChampionSquadMember[];
  recordedAt: string;
}

export interface CareerMatchTrendPoint {
  id: string;
  label: string;
  seasonYear: number;
  phase: 'estadual' | 'nacional';
  round: number;
  competitionId: string;
  competitionName: string;
  opponentId: string;
  opponentShort: string;
  isHome: boolean;
  goalsFor: number;
  goalsAgainst: number;
  avgRating: number;
  result: 'V' | 'E' | 'D';
  possession?: number;
  shotsOnTarget?: number;
}

export interface CareerSeasonSummary {
  id: string;
  seasonYear: number;
  phase: 'estadual' | 'nacional';
  competitionId: string;
  competitionName: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
  finishPos: number;
  avgTeamRating: number;
  topScorerName?: string;
  topScorerGoals?: number;
  trophyWon?: boolean;
}

export type BrazilianDivision = 'A' | 'B' | 'C' | 'D' | 'sem_divisao';

export interface CareerDivisionChangeRecord {
  from: BrazilianDivision;
  to: BrazilianDivision;
  type: 'promoted' | 'relegated' | 'stayed';
  finishPos: number;
  competitionName: string;
  seasonYear: number;
}

export interface InstaBallPost {
  id: string;
  author: string;
  handle: string;
  text: string;
  likes: number;
  timestamp: string;
  sentiment?: 'positive' | 'neutral' | 'negative';
}

export type WeeklyTrainingFocus = 'finalizacao' | 'fisico' | 'tatico' | 'recuperacao';

export interface ClubFacilities {
  trainingCenter: 1 | 2 | 3;
  medicalDept: 1 | 2 | 3;
  stadiumLevel: 1 | 2 | 3;
}

export interface SponsorContract {
  name: string;
  fixedPerRound: number;
  titleBonus: number;
}

export interface HeadToHeadRecord {
  won: number;
  drawn: number;
  lost: number;
}

export interface PreMatchReport {
  opponentName: string;
  opponentShort: string;
  isRivalry: boolean;
  homeAdvantageNote: string;
  h2h: HeadToHeadRecord;
  opponentKeyPlayer: string;
  unavailablePlayers: { name: string; reason: string }[];
  atRiskYellows: string[];
}

export interface SeasonAwardWinners {
  mvpName: string;
  mvpRating: number;
  topScorerName: string;
  topScorerGoals: number;
  goldenGloveName: string;
  goldenGloveSaves: number;
}

export interface TransferLedgerEntry {
  id: string;
  seasonYear: number;
  type: 'compra' | 'venda' | 'emprestimo' | 'livre';
  playerName: string;
  clubShort: string;
  amountMillions: number;
  notes?: string;
}

export interface FinancialLedgerEntry {
  id: string;
  seasonYear: number;
  round: number;
  category: 'bilheteria' | 'patrocinio' | 'salario' | 'mercado' | 'estrutura' | 'emprestimo' | 'premio';
  description: string;
  deltaMillions: number;
}

export interface StaffMember {
  role: 'auxiliar' | 'preparador' | 'analista';
  name: string;
  level: 1 | 2 | 3;
  bonusLabel: string;
}

export interface TacticalPreset {
  id: string;
  name: string;
  tactics: TeamTactics;
}

export interface CareerAchievement {
  id: string;
  title: string;
  description: string;
  unlockedSeason?: number;
}

export type PressBoardRoomType = 'press' | 'board';
export type PressBoardTiming = 'pre_match' | 'post_match';

export interface PressBoardLogEntry {
  id: string;
  room: PressBoardRoomType;
  timing: PressBoardTiming;
  seasonYear: number;
  round: number;
  opponentName: string;
  headline: string;
  moraleDelta: number;
  boardDelta: number;
  chemistryDelta: number;
  timestamp: string;
}

export interface CareerState {
  managerName: string;
  clubId: string;
  customClub?: Club;
  currentNationalDivision?: BrazilianDivision;
  lastDivisionChange?: CareerDivisionChangeRecord | null;
  seasonYear: number;
  phase: 'estadual' | 'nacional';
  activeCompetitionId: string;
  seasonState: CompetitionSeasonState;
  budgetMillions: number;
  boardConfidence: number; // 0..100
  teamMorale?: number; // 0..100
  teamChemistry?: number; // 45..100
  difficulty?: CareerDifficulty;
  internalBonusActive?: boolean;
  wageCapMillions?: number;
  bankDebtMillions?: number;
  strategy: CareerStrategyId;
  tactics: TeamTactics;
  substitutionPlan?: SubstitutionPlan;
  squad: SquadPlayer[];
  youthAcademy: YouthProspect[];
  youthScoutPool?: YouthProspect[];
  youthScoutMissions?: YouthScoutMission[];
  academyLevel?: 1 | 2 | 3;
  transferMarket: TransferTarget[];
  incomingOffers?: IncomingTransferOffer[];
  careerNews?: CareerNewsItem[];
  socialFeed?: InstaBallPost[];
  objectives: BoardObjective[];
  trophies: CareerTrophyRecord[];
  trainingPoints: number;
  youthPromotedCount: number;
  scoutingPoints?: number;
  scoutedTargetKeys?: string[];
  shortlistedTargets?: TransferTarget[];
  matchHistory?: CareerMatchTrendPoint[];
  seasonHistory?: CareerSeasonSummary[];
  transferWindowOpen?: boolean;
  transferWindowRoundsLeft?: number;
  weeklyTrainingFocus?: WeeklyTrainingFocus;
  facilities?: ClubFacilities;
  sponsor?: SponsorContract;
  h2hRecords?: Record<string, HeadToHeadRecord>;
  captainPlayerId?: string;
  penaltyOrderIds?: string[];
  setPieceTakers?: {
    penaltyId?: string;
    freeKickId?: string;
    cornerId?: string;
  };
  transferHistory?: TransferLedgerEntry[];
  financialLedger?: FinancialLedgerEntry[];
  staff?: StaffMember[];
  tacticalPresets?: TacticalPreset[];
  achievements?: CareerAchievement[];
  pressTensionNextMatch?: boolean;
  lastPreMatchBriefingKey?: string;
  pressBoardHistory?: PressBoardLogEntry[];
  records?: {
    biggestWinScore?: string;
    biggestWinDiff?: number;
    unbeatenStreak?: number;
    bestUnbeatenStreak?: number;
  };
}

export interface PlayerCareerOffer {
  id: string;
  clubId: string;
  role: 'Titular Absoluto' | 'Rodízio' | 'Promessa';
  wageThousands: number;
  contractYears: number;
  reason: string;
}

export interface PlayerCareerMatchLog {
  id: string;
  seasonYear: number;
  phase: 'estadual' | 'nacional';
  round: number;
  competitionName: string;
  opponentId: string;
  opponentShort: string;
  isHome: boolean;
  teamGoals: number;
  opponentGoals: number;
  playerGoals: number;
  playerAssists: number;
  playerShots: number;
  playerPasses: number;
  playerTackles: number;
  playerSaves: number;
  matchRating: number;
  manOfTheMatch: boolean;
}

export interface PlayerCareerSeasonLog {
  id: string;
  seasonYear: number;
  clubId: string;
  competitionName: string;
  matches: number;
  goals: number;
  assists: number;
  avgRating: number;
  titlesWon: number;
  divisionLabel: string;
}

export interface NaturalizationCard {
  id: string;
  documentNumber: string;
  birthCountryCode: string;
  birthCountryName: string;
  adoptedCountryCode: string;
  adoptedCountryName: string;
  adoptedDemonym: string;
  issuedYear: number;
  clubIdAtIssue: string;
  clubNameAtIssue: string;
  yearsRequired: number;
  yearsCompleted: number;
}

export interface PassportStampRecord {
  id: string;
  countryCode: string;
  countryName: string;
  city: string;
  year: number;
  reason: string;
  transportMode: 'aviao' | 'onibus';
}

export interface TravelTicketRecord {
  id: string;
  code: string;
  transportMode: 'aviao' | 'onibus';
  originCity: string;
  originCountry: string;
  destinationCity: string;
  destinationCountry: string;
  destinationCountryCode: string;
  destinationState?: string;
  purpose: string;
  competitionShort?: string;
  seat: string;
  gateOrPlatform: string;
  seasonYear: number;
  boarded: boolean;
  createdAtIso: string;
}

export interface AthletePassportState {
  passportNumber: string;
  issuedYear: number;
  stamps: PassportStampRecord[];
  tickets: TravelTicketRecord[];
}

export type FirstPersonSceneMode =
  | 'airplane'
  | 'bus'
  | 'tunnel'
  | 'locker_halftime'
  | 'locker_fulltime';

export interface PlayerCareerState {
  player: CustomPlayerProfile;
  clubId: string;
  currentNationalDivision?: BrazilianDivision;
  lastDivisionChange?: CareerDivisionChangeRecord | null;
  seasonYear: number;
  phase: 'estadual' | 'nacional';
  activeCompetitionId: string;
  seasonState: CompetitionSeasonState;
  age: number;
  wageThousands: number;
  contractYearsLeft: number;
  marketValueMillions: number;
  squadRole: 'Titular Absoluto' | 'Rodízio' | 'Promessa';
  coachTrust: number; // 0..100
  fanPopularity: number; // 0..100
  xp: number;
  attributePoints: number;
  energy: number; // 0..100
  lockControlToPlayer: boolean;
  birthCountryCode?: string;
  birthCountryName?: string;
  sportsNationalityCode?: string;
  sportsNationalityName?: string;
  yearsInCountryMap?: Record<string, number>;
  naturalizationCard?: NaturalizationCard | null;
  passport?: AthletePassportState;
  seasonStats: {
    matches: number;
    goals: number;
    assists: number;
    shots: number;
    passes: number;
    tackles: number;
    saves: number;
    yellowCards: number;
    redCards: number;
    motmCount: number;
    avgRating: number;
  };
  careerTotals: {
    matches: number;
    goals: number;
    assists: number;
    motmCount: number;
    titles: number;
    nationalTeamCaps: number;
    nationalTeamGoals: number;
  };
  trophies: CareerTrophyRecord[];
  matchHistory: PlayerCareerMatchLog[];
  seasonHistory: PlayerCareerSeasonLog[];
  transferOffers: PlayerCareerOffer[];
  news: CareerNewsItem[];
}

export type StadiumArchitecture = 'arena_moderna' | 'caldeirao_classico' | 'estadio_olimpico' | 'alcapao_raiz';
export type StadiumShape = 'oval_redondo' | 'eliptico_moderno' | 'misto_cantos_curvos' | 'retangular_classico';
export type StadiumRoofStyle = 'cobertura_total' | 'cobertura_lateral' | 'aberto';
export type StadiumTurfPattern = 'listras_verticais' | 'xadrez' | 'diagonais' | 'anel_central';
export type StadiumTurfShade = 'esmeralda_vivo' | 'verde_classico' | 'noturno_profundo';
export type StadiumTrackType = 'gramado_proximo' | 'pista_atletica' | 'tapete_escuro';
export type StadiumFloodlightStyle = 'torres_altas' | 'anel_led' | 'refletores_classicos';

export interface CustomStadiumConfig {
  id: string;
  name: string;
  city: string;
  capacity: number;
  architecture: StadiumArchitecture;
  stadiumShape?: StadiumShape;
  bowlRoundness?: number; // 0 (quadrado) .. 1 (totalmente redondo/oval)
  roofStyle: StadiumRoofStyle;
  standColor: string;
  accentColor: string;
  trackType: StadiumTrackType;
  turfPattern: StadiumTurfPattern;
  turfShade: StadiumTurfShade;
  netColor: string;
  floodlightStyle: StadiumFloodlightStyle;
  crowdDensity: number; // 0.3 .. 1.0
  defaultLighting?: LightingPreset;
}

export type CameraPreset = 'tv' | 'hypermotion' | 'dynamic' | 'tactical' | 'behind';
export type LightingPreset =
  | 'night'
  | 'sunset'
  | 'orange_dusk'
  | 'dawn_mist'
  | 'day'
  | 'heavy_rain';

export interface MatchConfig {
  homeClub: Club;
  awayClub: Club;
  competition: Competition;
  lighting: LightingPreset;
  halfDurationSeconds: number;
  fixtureId?: string;
  isKnockout?: boolean;
  homeTactics?: TeamTactics;
  awayTactics?: TeamTactics;
  homeKit?: KitChoice;
  awayKit?: KitChoice;
  broadcastStyle?: BroadcastStyle;
  enableCeremony?: boolean;
  customHomeSquad?: SquadPlayer[];
  customAwaySquad?: SquadPlayer[];
  userSide?: 'home' | 'away';
  simulationMode?: boolean;
  simSpeed?: 1 | 2 | 4;
  customStadium?: CustomStadiumConfig | null;
  coachProfile?: CustomCoachProfile | null;
  lockedPlayerId?: string;
  playerCareerMode?: boolean;
  weather?: 'clear' | 'rain' | 'hot';
  refereeStrictness?: RefereeStrictness;
  refereeName?: string;
  sourceMode?: 'quick' | 'competition' | 'career' | 'player_career' | 'simulation' | 'ultimate_team';
  skipTravelTransition?: boolean;
  isTutorialMatch?: boolean;
}

export interface MatchShotEvent {
  id: string;
  team: 'home' | 'away';
  playerId?: string;
  playerName: string;
  minute: number;
  /** Normalized X across pitch length (0 = home goal line, 1 = away goal line) */
  nx: number;
  /** Normalized Z across pitch width (0 = top sideline, 1 = bottom sideline) */
  nz: number;
  /** Normalized horizontal offset across goal mouth (-1..1 inside posts, beyond ±1 off target) */
  targetYNorm?: number;
  onTarget: boolean;
  isGoal: boolean;
  power?: number;
}

export interface MatchHeatmapData {
  cols: number;
  rows: number;
  homeGrid: number[];
  awayGrid: number[];
  playerGrids?: Record<string, number[]>;
}

export interface MatchStats {
  homeGoals: number;
  awayGoals: number;
  homeShots: number;
  awayShots: number;
  homeShotsOnTarget: number;
  awayShotsOnTarget: number;
  homePossession: number;
  awayPossession: number;
  homePasses: number;
  awayPasses: number;
  homeTackles?: number;
  awayTackles?: number;
  homeFouls?: number;
  awayFouls?: number;
  homeSaves?: number;
  awaySaves?: number;
  homeCorners?: number;
  awayCorners?: number;
  homeYellowCards?: number;
  awayYellowCards?: number;
  addedTimeFirstHalf?: number;
  addedTimeSecondHalf?: number;
  extraTimePlayed?: boolean;
  maxUserDeficit?: number;
  attendance?: number;
  penaltyShootout?: {
    homeScore: number;
    awayScore: number;
    winner: 'home' | 'away';
    heroGkName?: string;
    decisiveTakerName?: string;
  };
  heatmap?: MatchHeatmapData;
  shotsTimeline?: MatchShotEvent[];
}

export interface MatchPlayerPerformance {
  playerId: string;
  name: string;
  number: number;
  team: 'home' | 'away';
  position: PlayerPosition;
  goals: number;
  assists: number;
  saves: number;
  tackles: number;
  passesCompleted: number;
  passesAttempted: number;
  shots: number;
  yellowCards: number;
  redCards: number;
  rating: number;
  stamina?: number;
  subbedInMinute?: number;
  injuredInMatch?: boolean;
  injuryType?: string;
  isDebutant?: boolean;
}

export type CommentaryLineType =
  | 'info'
  | 'goal'
  | 'shot'
  | 'shot_on_target'
  | 'save'
  | 'foul'
  | 'yellow_card'
  | 'red_card'
  | 'card'
  | 'corner'
  | 'tackle'
  | 'sub'
  | 'tactics'
  | 'chant';

export interface CommentaryLine {
  id: string;
  minute: number;
  half?: 1 | 2;
  clockLabel?: string;
  text: string;
  type: CommentaryLineType;
  teamSide?: 'home' | 'away';
  teamShort?: string;
  playerName?: string;
  gameStateLabel?: string;
  importance?: 'low' | 'medium' | 'high';
  isAi?: boolean;
}

export type FcCelebrationStyle =
  | 'passinho_jamal'
  | 'griddy'
  | 'paqueta_dance'
  | 'baila_vini'
  | 'cold_palmer'
  | 'gabigol_flex'
  | 'pigeon_dance'
  | 'mbappe_arms'
  | 'siuuu'
  | 'knee_slide'
  | 'fist_pump'
  | 'motorbike'
  | 'balance'
  | 'jump_dance'
  | 'predator'
  | 'nap'
  | 'shhh';

export interface MatchHudSnapshot {
  homeGoals: number;
  awayGoals: number;
  clockMinutes: number;
  clockSeconds: number;
  half: 1 | 2;
  phase: 'intro' | 'kickoff' | 'playing' | 'goal' | 'halftime' | 'fulltime' | 'paused';
  lastScorerName: string;
  lastScorerClubId: string;
  lastCelebrationLabel?: string;
  shotPower: number;
  activePlayerName: string;
  activePlayerNumber: number;
  activePlayerStamina?: number;
  activePlayerSpeedKmh?: number;
  hyperMotionShot?: {
    speedKmh: number;
    styleLabel: string;
    distanceMeters: number;
    spinRpm: number;
    isGoal: boolean;
    playerName: string;
  } | null;
  radarPoints?: { x: number; z: number; team: 'home' | 'away' | 'ball'; active?: boolean }[];
  homeMentality: TacticalMentality;
  activeChantTitle?: string;
  activeChantSituation?: ChantSituation;
  narratorSpeaking?: boolean;
  aiNarrationEnabled?: boolean;
  aiNarrationError?: string | null;
  introSecondsLeft?: number;
  introHeld?: boolean;
  simulationMode?: boolean;
  simSpeed?: 1 | 2 | 4;
  subsUsedHome?: number;
  subsUsedAway?: number;
  commentaryFeed?: CommentaryLine[];
  playerPerformances?: MatchPlayerPerformance[];
  addedTimeMinutes?: number;
  extraTime?: boolean;
  inMatchAlert?: string | null;
  weather?: 'clear' | 'rain' | 'hot';
  tempo?: TacticalTempo;
  width?: TacticalWidth;
  refereeStrictness?: RefereeStrictness;
  refereeName?: string;
  tacticalInstructions?: TacticalInstructions;
  varReview?: {
    active: boolean;
    title: string;
    detail: string;
    outcome?: 'confirmado' | 'anulado' | 'penalti' | string;
    confirmed?: boolean;
  } | null;
  stats: MatchStats;
}

export interface ControlBindings {
  up: string;
  down: string;
  left: string;
  right: string;
  sprint: string;
  pass: string;
  through: string;
  shoot: string;
  shield?: string;
  trap?: string;
  bodyDuel?: string;
  skill?: string;
}

export interface VirtualAnalogSettings {
  enabled: boolean;
  size: 'sm' | 'md' | 'lg';
  opacity: number; // 0.55..1.0
}

export type ControlDeviceProfile = 'desktop' | 'console' | 'mobile' | 'tablet';

export type UtCardRarity = 'bronze' | 'prata' | 'ouro' | 'totw' | 'heroi' | 'icone';

export interface UtPlayerCard {
  id: string;
  clubId: string;
  clubShortName: string;
  leagueId: string;
  nationality: string;
  rarity: UtCardRarity;
  player: SquadPlayer;
  quickSellCoins: number;
  marketPriceCoins: number;
}

export interface UtDmeChallenge {
  id: string;
  title: string;
  description: string;
  minSquadOvr: number;
  requiredCards: number;
  rewardCoins: number;
  rewardLabel: string;
  completed: boolean;
}

export interface UtState {
  clubName: string;
  coins: number;
  formation: FormationId;
  activeCardIds: string[]; // 11 starters
  clubCardPool: UtPlayerCard[];
  matchesPlayed: number;
  wins: number;
  goalsScored: number;
  completedDmeIds: string[];
}

export type ConsoleModelId = 'ps5' | 'xbox_series_x' | 'switch_oled';

export type ConsolePaymentMethod = 'brl_pix' | 'brl_card_12x' | 'ut_coins';

export interface ConsoleButtonScheme {
  pass: string;
  through: string;
  shoot: string;
  sprint: string;
  switchPlayer: string;
  skillMove: string;
  finesse: string;
}

export interface ConsoleProduct {
  id: ConsoleModelId;
  brand: string;
  name: string;
  subtitle: string;
  imageUrl: string;
  priceBrl: number;
  priceCoins: number;
  storageOptions: string[];
  controllerName: string;
  specs: {
    cpuGpu: string;
    resolution: string;
    storage: string;
    feature: string;
  };
  perks: string[];
  utBonusCoinsOnPurchase: number;
  accentHex: string;
  buttonScheme: ConsoleButtonScheme;
}

export interface ConsoleOrderRecord {
  id: string;
  createdAt: string;
  items: {
    consoleId: ConsoleModelId;
    name: string;
    edition: string;
    quantity: number;
    unitPriceBrl: number;
    unitPriceCoins: number;
  }[];
  paymentMethod: ConsolePaymentMethod;
  totalBrl: number;
  totalCoins: number;
  buyerName: string;
  cep: string;
  city: string;
  status: string;
}

export interface ConsoleStoreState {
  balanceBrl: number;
  ownedConsoles: ConsoleModelId[];
  equippedConsole: ConsoleModelId | null;
  hapticsEnabled: boolean;
  switchHandheldHud: boolean;
  orders: ConsoleOrderRecord[];
}

export type TrainingDrillType = 'falta' | 'penalti' | 'jogada_tatica';

export type TacticalPlayRoutineId =
  | 'falta_ensaiada'
  | 'escanteio_curto'
  | 'escanteio_1_pau'
  | 'tabela_curva'
  | 'ponte_aerea';

export type TrainingWallStyle = 'jogadores' | 'bonecos';
export type GoalkeeperDiveBias = 'auto' | 'esquerda' | 'centro' | 'direita';
export type GoalkeeperSaveStyle = 'equilibrado' | 'catador_cantos' | 'goleiro_linha';
export type TrainingCameraMode = 'taker' | 'tv_box' | 'gk_view' | 'orbit';

export interface TrainingWallConfig {
  count: number; // 0..6
  lateralOffset: number; // -3..3 m
  distanceMeters: number; // 7.5..11 m
  jumpOnShot: boolean;
  style: TrainingWallStyle;
}

export interface TrainingGoalkeeperConfig {
  player: SquadPlayer;
  reflexes: number; // 30..99
  reach: number; // 30..99
  positioning: number; // 30..99
  heightCm: number; // 175..204
  diveBias: GoalkeeperDiveBias;
  style: GoalkeeperSaveStyle;
}

export interface TrainingShotSettings {
  aimX: number; // -1..1 across goal width (+ right corner, - left corner)
  aimY: number; // 0..1 across goal height
  power: number; // 25..100
  curl: number; // -100..100 (negative = left curve, positive = right curve)
  technique: ShootingStyleId;
}

export interface TrainingTelemetrySnapshot {
  attempts: number;
  goals: number;
  saves: number;
  posts: number;
  misses: number;
  lastOutcome:
    | 'ready'
    | 'ball_in_flight'
    | 'goal'
    | 'saved'
    | 'post'
    | 'miss'
    | 'wall_blocked'
    | 'routine_live';
  lastOutcomeLabel: string;
  lastSpeedKmh: number;
  lastSpinRpm: number;
  activeRoutineStep: string;
}

export type PresidentGovernanceStyle = 'investidor' | 'equilibrado' | 'raiz_base';
export type PresidentTicketPolicy = 'popular' | 'equilibrado' | 'premium';

export interface PresidentCoachProfile {
  id: string;
  name: string;
  style: string;
  rating: number; // 65..92
  monthlyWageM: number; // R$ M
  signingFeeM: number; // R$ M
  youthBonus: number;
  attackBonus: number;
}

export interface PresidentSponsorDeal {
  id: string;
  brand: string;
  sector: string;
  monthlyIncomeM: number;
  titleBonusM: number;
  fanDelta: number;
  minReputation: number;
}

export interface PresidentDecisionOption {
  id: string;
  label: string;
  description: string;
  cashDeltaM: number;
  debtDeltaM: number;
  fanDelta: number;
  boardDelta: number;
  squadOvrDelta: number;
  reputationDelta: number;
  resultNote: string;
}

export interface PresidentDecisionEvent {
  id: string;
  title: string;
  category: 'mercado' | 'torcida' | 'financas' | 'vestuario' | 'marketing';
  prompt: string;
  options: PresidentDecisionOption[];
}

export interface PresidentInfrastructure {
  stadium: number; // 1..5
  trainingCenter: number; // 1..5
  academy: number; // 1..5
  marketing: number; // 1..5
}

export interface PresidentLogItem {
  id: string;
  monthLabel: string;
  text: string;
  tone: 'positive' | 'negative' | 'neutral';
}

export interface PresidentSeasonRecord {
  year: number;
  leagueRank: number;
  points: number;
  wins: number;
  draws: number;
  losses: number;
  profitM: number;
  wonTitle: boolean;
  coachName: string;
}

export type BoardDirectorId =
  | 'council_president'
  | 'cfo'
  | 'football_vp'
  | 'marketing_vp'
  | 'fan_rep';

export type BoardNegotiationStrategy =
  | 'consenso'
  | 'ambicioso'
  | 'austeridade'
  | 'pressao_popular';

export interface BoardDirectorProfile {
  id: BoardDirectorId;
  name: string;
  role: string;
  archetype: string;
  trust: number; // 0..100
  biasBudget: number; // -1..1 (positive loves high transfer budget)
  biasPopularity: number; // -1..1 (positive prioritizes fan approval)
  biasFiscal: number; // -1..1 (positive prioritizes low debt/cash safety)
}

export interface BoardAgreementState {
  id: string;
  signedAtLabel: string;
  strategy: BoardNegotiationStrategy;
  transferBudgetGrantedM: number;
  popularityTarget: number; // 0..100
  initialFanApproval: number;
  deadlineMonthsTotal: number;
  deadlineMonthsLeft: number;
  bonusCashM: number;
  penaltyBoard: number;
  status: 'active' | 'met' | 'missed';
}

export interface BoardMeetingRecord {
  id: string;
  monthLabel: string;
  strategy: BoardNegotiationStrategy;
  requestedBudgetM: number;
  approvedBudgetM: number;
  popularityTarget: number;
  deadlineMonths: number;
  votesFor: number;
  votesAgainst: number;
  outcome: 'aprovado' | 'contraproposta' | 'rejeitado';
  summary: string;
}

export interface PresidentApprovalPoint {
  key: string; // e.g. '2026-0'
  seasonYear: number;
  monthIndex: number; // 0..11
  monthLabel: string; // e.g. 'Jan/26'
  presidentPopularity: number; // weighted 0..100
  fanApproval: number; // 0..100
  boardApproval: number; // 0..100
  reputation: number; // 0..100
  note?: string;
}

export interface PresidentCareerState {
  presidentName: string;
  clubId: string;
  governanceStyle: PresidentGovernanceStyle;
  seasonYear: number;
  monthIndex: number; // 0..11 (Jan..Dez)
  clubCashM: number;
  debtM: number;
  fanApproval: number; // 0..100
  boardApproval: number; // 0..100
  squadOvr: number; // 55..94
  reputation: number; // 30..100
  ticketPolicy: PresidentTicketPolicy;
  coach: PresidentCoachProfile;
  sponsor: PresidentSponsorDeal;
  infra: PresidentInfrastructure;
  membersCount: number; // Sócios-torcedores
  seasonPoints: number;
  seasonWins: number;
  seasonDraws: number;
  seasonLosses: number;
  seasonProfitM: number;
  trophiesCount: number;
  pendingEvent: PresidentDecisionEvent | null;
  history: PresidentSeasonRecord[];
  logs: PresidentLogItem[];
  lastMonthFinance?: {
    ticketsM: number;
    membersM: number;
    sponsorM: number;
    payrollM: number;
    debtInterestM: number;
    netM: number;
  };
  impeached?: boolean;
  // Interactive Deliberative Council & Directors Negotiation fields
  transferBudgetM?: number;
  boardDirectors?: BoardDirectorProfile[];
  activeAgreement?: BoardAgreementState | null;
  boardMeetings?: BoardMeetingRecord[];
  lastBoardMeetingMonthKey?: string;
  // Monthly evolution of president popularity & fan approval
  approvalHistory?: PresidentApprovalPoint[];
}

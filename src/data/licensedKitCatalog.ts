import { BeardStyle, Club, CustomKitVariant, HairStyle, KitChoice, SquadPlayer } from '../types/football';
import {
  buildCustomCrestDataUrl,
  isCustomVectorCrestActive,
  resolveEffectiveClubCrestUrl,
} from './customCrestKitUtils';

export type KitSupplierId =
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

export type CollarStyle = 'crew' | 'v_neck' | 'polo' | 'mandarin';

export type KitDetailStyle =
  | 'standard'
  | 'flamengo_hoops'
  | 'tricolor_stripes'
  | 'sao_paulo_band'
  | 'corinthians_yoke'
  | 'cruzeiro_stars'
  | 'blaugrana_bold'
  | 'psg_hechter'
  | 'ajax_center'
  | 'boca_band'
  | 'argentina_stripes'
  | 'brasil_canary'
  | 'croatia_checker'
  | 'real_gold';

export interface LicensedKitMetadata {
  clubId: string;
  clubName: string;
  clubShortName: string;
  crestUrl: string;
  supplier: KitSupplierId;
  collar: CollarStyle;
  mainSponsor: string;
  mainSponsorSub?: string;
  backSponsor?: string;
  sleeveSponsor?: string;
  sleeveColor?: string;
  competitionBadge: string;
  shoulderStripes: boolean;
  isNationalTeam: boolean;
  fabricPreset: NonNullable<CustomKitVariant['fabricPreset']>;
  kitDetailStyle: KitDetailStyle;
  crestPosX?: number;
  crestPosY?: number;
  crestScale?: number;
}

interface ClubKitPreset {
  supplier: KitSupplierId;
  collar: CollarStyle;
  mainSponsor: string;
  mainSponsorSub?: string;
  backSponsor?: string;
  sleeveSponsor?: string;
  sleeveColor?: string;
  awaySleeveColor?: string;
  thirdSleeveColor?: string;
  shoulderStripes?: boolean;
  fabricPreset?: CustomKitVariant['fabricPreset'];
  kitDetailStyle?: KitDetailStyle;
  awayDetailStyle?: KitDetailStyle;
  thirdDetailStyle?: KitDetailStyle;
}

const LICENSED_CLUB_PRESETS: Record<string, ClubKitPreset> = {
  // === BRASIL SÉRIE A, B, C & TRADICIONAIS ===
  flamengo: {
    supplier: 'adidas',
    collar: 'v_neck',
    mainSponsor: 'BETANO',
    backSponsor: 'MERCADO LIVRE',
    sleeveSponsor: 'KWAI',
    shoulderStripes: true,
    fabricPreset: 'aero_jacquard',
    kitDetailStyle: 'flamengo_hoops',
    awayDetailStyle: 'standard',
    thirdDetailStyle: 'standard',
  },
  palmeiras: {
    supplier: 'puma',
    collar: 'crew',
    mainSponsor: 'SPORTINGBET',
    backSponsor: 'SIL',
    sleeveSponsor: 'FAM',
    fabricPreset: 'dry_mesh',
  },
  corinthians: {
    supplier: 'nike',
    collar: 'crew',
    mainSponsor: 'ESPORTES DA SORTE',
    backSponsor: 'BMG',
    sleeveSponsor: 'APPGAS',
    fabricPreset: 'aero_jacquard',
    kitDetailStyle: 'corinthians_yoke',
    awayDetailStyle: 'standard',
    thirdDetailStyle: 'standard',
  },
  saopaulo: {
    supplier: 'new_balance',
    collar: 'polo',
    mainSponsor: 'SUPERBET',
    backSponsor: 'ADEMICON',
    sleeveSponsor: 'BLUE',
    fabricPreset: 'pro_knit',
    kitDetailStyle: 'sao_paulo_band',
    awayDetailStyle: 'tricolor_stripes',
    thirdDetailStyle: 'standard',
  },
  santos: {
    supplier: 'umbro',
    collar: 'polo',
    mainSponsor: 'BLAZE',
    backSponsor: 'KICALDO',
    sleeveSponsor: 'TEK BOND',
    fabricPreset: 'pro_knit',
  },
  botafogo: {
    supplier: 'reebok',
    collar: 'v_neck',
    mainSponsor: 'VBET',
    backSponsor: 'CENTAURO',
    sleeveSponsor: 'PARIMATCH',
    fabricPreset: 'aero_jacquard',
  },
  fluminense: {
    supplier: 'puma',
    collar: 'v_neck',
    mainSponsor: 'SUPERBET',
    backSponsor: 'ZÉ DELIVERY',
    sleeveSponsor: 'UNIMED',
    fabricPreset: 'dry_mesh',
    kitDetailStyle: 'tricolor_stripes',
    awayDetailStyle: 'standard',
    thirdDetailStyle: 'standard',
  },
  vasco: {
    supplier: 'nike',
    collar: 'v_neck',
    mainSponsor: 'BETFAIR',
    backSponsor: 'INTER',
    sleeveSponsor: 'BMG',
    fabricPreset: 'aero_jacquard',
  },
  atleticomg: {
    supplier: 'adidas',
    collar: 'v_neck',
    mainSponsor: 'H2BET',
    backSponsor: 'MRV',
    sleeveSponsor: 'BUSER',
    shoulderStripes: true,
    fabricPreset: 'aero_jacquard',
  },
  cruzeiro: {
    supplier: 'adidas',
    collar: 'crew',
    mainSponsor: 'BETFAIR',
    backSponsor: 'BH',
    sleeveSponsor: 'CEMIL',
    shoulderStripes: true,
    fabricPreset: 'aero_jacquard',
    kitDetailStyle: 'cruzeiro_stars',
    awayDetailStyle: 'standard',
    thirdDetailStyle: 'cruzeiro_stars',
  },
  gremio: {
    supplier: 'new_balance',
    collar: 'polo',
    mainSponsor: 'BANRISUL',
    backSponsor: 'ESPORTES DA SORTE',
    sleeveSponsor: 'VERO',
    fabricPreset: 'pro_knit',
    kitDetailStyle: 'tricolor_stripes',
    awayDetailStyle: 'standard',
    thirdDetailStyle: 'standard',
  },
  internacional: {
    supplier: 'adidas',
    collar: 'v_neck',
    mainSponsor: 'BANRISUL',
    backSponsor: 'ESTRELABET',
    sleeveSponsor: 'MARQUES',
    shoulderStripes: true,
    fabricPreset: 'aero_jacquard',
  },
  bahia: {
    supplier: 'puma',
    collar: 'crew',
    mainSponsor: 'ESPORTES DA SORTE',
    backSponsor: 'AXI',
    sleeveSponsor: 'VIVA SORTE',
    fabricPreset: 'dry_mesh',
    kitDetailStyle: 'tricolor_stripes',
    awayDetailStyle: 'standard',
    thirdDetailStyle: 'standard',
  },
  fortaleza: {
    supplier: 'topper',
    collar: 'v_neck',
    mainSponsor: 'CASSINO',
    backSponsor: 'NOVIBET',
    sleeveSponsor: 'LEÃO 1918',
    fabricPreset: 'dry_mesh',
    kitDetailStyle: 'flamengo_hoops',
    awayDetailStyle: 'standard',
    thirdDetailStyle: 'standard',
  },
  athleticopr: {
    supplier: 'umbro',
    collar: 'v_neck',
    mainSponsor: 'ESPORTES DA SORTE',
    backSponsor: 'COPACOL',
    sleeveSponsor: 'FURACÃO',
    fabricPreset: 'pro_knit',
  },
  bragantino: {
    supplier: 'puma',
    collar: 'crew',
    mainSponsor: 'RED BULL',
    backSponsor: 'MRV',
    sleeveSponsor: 'BRAGA',
    fabricPreset: 'aero_jacquard',
  },
  mirassol: {
    supplier: 'kappa',
    collar: 'crew',
    mainSponsor: 'GUARANI',
    backSponsor: 'POTY',
    fabricPreset: 'dry_mesh',
  },
  vitoria: {
    supplier: 'topper',
    collar: 'v_neck',
    mainSponsor: 'BETNACIONAL',
    backSponsor: 'FATAL',
    fabricPreset: 'dry_mesh',
    kitDetailStyle: 'flamengo_hoops',
    awayDetailStyle: 'standard',
    thirdDetailStyle: 'standard',
  },
  sport: {
    supplier: 'umbro',
    collar: 'v_neck',
    mainSponsor: 'BETNACIONAL',
    backSponsor: 'MOURA',
    fabricPreset: 'pro_knit',
    kitDetailStyle: 'flamengo_hoops',
    awayDetailStyle: 'standard',
    thirdDetailStyle: 'standard',
  },
  ceara: {
    supplier: 'kappa',
    collar: 'crew',
    mainSponsor: 'ESTRELABET',
    backSponsor: 'VOZÃO',
    fabricPreset: 'dry_mesh',
  },
  juventude: {
    supplier: 'topper',
    collar: 'crew',
    mainSponsor: 'STAKE',
    backSponsor: 'RANDON',
    fabricPreset: 'dry_mesh',
  },
  criciuma: {
    supplier: 'topper',
    collar: 'v_neck',
    mainSponsor: 'ESTRELABET',
    fabricPreset: 'dry_mesh',
    kitDetailStyle: 'flamengo_hoops',
    awayDetailStyle: 'standard',
  },
  goias: {
    supplier: 'topper',
    collar: 'crew',
    mainSponsor: 'ESPORTES DA SORTE',
    fabricPreset: 'dry_mesh',
  },
  atleticogo: {
    supplier: 'topper',
    collar: 'v_neck',
    mainSponsor: 'BLAZE',
    fabricPreset: 'dry_mesh',
    kitDetailStyle: 'flamengo_hoops',
    awayDetailStyle: 'standard',
  },
  vilanovago: {
    supplier: 'kappa',
    collar: 'crew',
    mainSponsor: 'TIGRÃO BET',
    fabricPreset: 'dry_mesh',
  },
  coritiba: {
    supplier: 'umbro',
    collar: 'polo',
    mainSponsor: 'REALS BET',
    fabricPreset: 'pro_knit',
  },
  americamg: {
    supplier: 'topper',
    collar: 'v_neck',
    mainSponsor: 'ESTRELABET',
    fabricPreset: 'dry_mesh',
  },
  guarani: {
    supplier: 'kappa',
    collar: 'crew',
    mainSponsor: 'CASA DE APOSTAS',
    fabricPreset: 'dry_mesh',
  },
  pontepreta: {
    supplier: 'topper',
    collar: 'v_neck',
    mainSponsor: 'ESTRELABET',
    fabricPreset: 'dry_mesh',
  },
  remo: {
    supplier: 'topper',
    collar: 'v_neck',
    mainSponsor: 'BANPARÁ',
    fabricPreset: 'dry_mesh',
  },
  paysandu: {
    supplier: 'topper',
    collar: 'crew',
    mainSponsor: 'BANPARÁ',
    fabricPreset: 'dry_mesh',
  },
  chapecoense: {
    supplier: 'umbro',
    collar: 'crew',
    mainSponsor: 'AURORA',
    fabricPreset: 'pro_knit',
  },
  avai: {
    supplier: 'umbro',
    collar: 'v_neck',
    mainSponsor: 'PIXBET',
    fabricPreset: 'pro_knit',
  },
  figueirense: {
    supplier: 'topper',
    collar: 'crew',
    mainSponsor: 'AÇO FORT',
    fabricPreset: 'dry_mesh',
  },
  cuiaba: {
    supplier: 'kappa',
    collar: 'v_neck',
    mainSponsor: 'SICREDI',
    fabricPreset: 'dry_mesh',
  },
  novorizontino: {
    supplier: 'kappa',
    collar: 'crew',
    mainSponsor: 'USINA SANTA ISABEL',
    fabricPreset: 'dry_mesh',
  },
  crb: {
    supplier: 'topper',
    collar: 'v_neck',
    mainSponsor: 'ESTRELABET',
    fabricPreset: 'dry_mesh',
  },
  csa: {
    supplier: 'topper',
    collar: 'crew',
    mainSponsor: 'AZULÃO',
    fabricPreset: 'dry_mesh',
  },
  nautico: {
    supplier: 'kappa',
    collar: 'v_neck',
    mainSponsor: 'BETNACIONAL',
    fabricPreset: 'dry_mesh',
  },
  santacruz: {
    supplier: 'topper',
    collar: 'crew',
    mainSponsor: 'BETNACIONAL',
    fabricPreset: 'dry_mesh',
    kitDetailStyle: 'flamengo_hoops',
    awayDetailStyle: 'standard',
  },
  portuguesa: {
    supplier: 'kappa',
    collar: 'polo',
    mainSponsor: 'LUSA PRO',
    fabricPreset: 'pro_knit',
    kitDetailStyle: 'flamengo_hoops',
    awayDetailStyle: 'standard',
  },
  botafogosp: { supplier: 'topper', collar: 'crew', mainSponsor: 'UNIMED', fabricPreset: 'dry_mesh' },
  saobernardo: { supplier: 'kappa', collar: 'crew', mainSponsor: 'MAGNUM', fabricPreset: 'dry_mesh' },
  ituano: { supplier: 'kappa', collar: 'v_neck', mainSponsor: 'ESTRELABET', fabricPreset: 'dry_mesh' },
  operariopr: { supplier: 'topper', collar: 'crew', mainSponsor: 'SICREDI', fabricPreset: 'dry_mesh' },
  londrina: { supplier: 'kappa', collar: 'crew', mainSponsor: 'UNIMED', fabricPreset: 'dry_mesh' },
  amazonas: { supplier: 'topper', collar: 'v_neck', mainSponsor: 'AMAZON', fabricPreset: 'dry_mesh' },
  brusque: { supplier: 'topper', collar: 'crew', mainSponsor: 'HAVAN', fabricPreset: 'dry_mesh' },
  sampaiocorrea: { supplier: 'topper', collar: 'crew', mainSponsor: 'BOLÍVIA', fabricPreset: 'dry_mesh' },
  abc: { supplier: 'kappa', collar: 'v_neck', mainSponsor: 'ESTRELABET', fabricPreset: 'dry_mesh' },
  americarn: { supplier: 'topper', collar: 'crew', mainSponsor: 'SUPERBET', fabricPreset: 'dry_mesh' },
  brasiliense: { supplier: 'kappa', collar: 'crew', mainSponsor: 'METRÓPOLES', fabricPreset: 'dry_mesh' },
  gama: { supplier: 'topper', collar: 'crew', mainSponsor: 'BRB', fabricPreset: 'dry_mesh' },
  tombense: { supplier: 'topper', collar: 'v_neck', mainSponsor: 'SICOOB', fabricPreset: 'dry_mesh' },
  voltaredonda: { supplier: 'kappa', collar: 'crew', mainSponsor: 'CSN', fabricPreset: 'dry_mesh' },
  ferroviariasp: { supplier: 'kappa', collar: 'polo', mainSponsor: 'ESTRELABET', fabricPreset: 'dry_mesh' },
  caxias: { supplier: 'topper', collar: 'v_neck', mainSponsor: 'BANRISUL', fabricPreset: 'dry_mesh' },
  ypirangars: { supplier: 'topper', collar: 'crew', mainSponsor: 'BANRISUL', fabricPreset: 'dry_mesh' },

  // === PREMIER LEAGUE (ALL 20) ===
  mancity: {
    supplier: 'puma',
    collar: 'crew',
    mainSponsor: 'ETIHAD',
    mainSponsorSub: 'AIRWAYS',
    sleeveSponsor: 'OKX',
    fabricPreset: 'dry_mesh',
  },
  liverpool: {
    supplier: 'adidas',
    collar: 'polo',
    mainSponsor: 'STANDARD CHARTERED',
    sleeveSponsor: 'EXPEDIA',
    shoulderStripes: true,
    fabricPreset: 'aero_jacquard',
  },
  arsenal: {
    supplier: 'adidas',
    collar: 'crew',
    mainSponsor: 'EMIRATES',
    mainSponsorSub: 'FLY BETTER',
    sleeveSponsor: 'VISIT RWANDA',
    sleeveColor: '#ffffff',
    shoulderStripes: true,
    fabricPreset: 'aero_jacquard',
  },
  chelsea: {
    supplier: 'nike',
    collar: 'v_neck',
    mainSponsor: 'THREE',
    sleeveSponsor: 'BINGX',
    fabricPreset: 'aero_jacquard',
  },
  manutd: {
    supplier: 'adidas',
    collar: 'crew',
    mainSponsor: 'SNAPDRAGON',
    sleeveSponsor: 'DXC',
    shoulderStripes: true,
    fabricPreset: 'aero_jacquard',
  },
  tottenham: {
    supplier: 'nike',
    collar: 'crew',
    mainSponsor: 'AIA',
    sleeveSponsor: 'KRAKEN',
    fabricPreset: 'aero_jacquard',
  },
  newcastle: {
    supplier: 'adidas',
    collar: 'v_neck',
    mainSponsor: 'SELA',
    shoulderStripes: true,
    fabricPreset: 'aero_jacquard',
  },
  astonvilla: {
    supplier: 'adidas',
    collar: 'crew',
    mainSponsor: 'BETANO',
    sleeveColor: '#93c5fd',
    shoulderStripes: true,
    fabricPreset: 'aero_jacquard',
  },
  brighton: {
    supplier: 'nike',
    collar: 'crew',
    mainSponsor: 'AMERICAN EXPRESS',
    fabricPreset: 'aero_jacquard',
  },
  westham: {
    supplier: 'umbro',
    collar: 'crew',
    mainSponsor: 'BETWAY',
    sleeveColor: '#7dd3fc',
    fabricPreset: 'pro_knit',
  },
  nottinghamforest: {
    supplier: 'adidas',
    collar: 'crew',
    mainSponsor: 'KAIYUN',
    shoulderStripes: true,
    fabricPreset: 'aero_jacquard',
  },
  everton: {
    supplier: 'castore',
    collar: 'v_neck',
    mainSponsor: 'STAKE',
    fabricPreset: 'dry_mesh',
  },
  fulham: {
    supplier: 'adidas',
    collar: 'crew',
    mainSponsor: 'SBOTOP',
    shoulderStripes: true,
    fabricPreset: 'aero_jacquard',
  },
  crystalpalace: {
    supplier: 'kappa',
    collar: 'v_neck',
    mainSponsor: 'NET88',
    fabricPreset: 'dry_mesh',
  },
  brentford: {
    supplier: 'umbro',
    collar: 'crew',
    mainSponsor: 'HOLLYWOODBETS',
    fabricPreset: 'pro_knit',
  },
  bournemouth: {
    supplier: 'umbro',
    collar: 'v_neck',
    mainSponsor: 'BJ88',
    fabricPreset: 'pro_knit',
  },
  wolves: {
    supplier: 'kappa',
    collar: 'crew',
    mainSponsor: 'DEBET',
    fabricPreset: 'dry_mesh',
  },
  leeds: {
    supplier: 'adidas',
    collar: 'crew',
    mainSponsor: 'RED BULL',
    shoulderStripes: true,
    fabricPreset: 'aero_jacquard',
  },
  leicester: {
    supplier: 'adidas',
    collar: 'polo',
    mainSponsor: 'BC.GAME',
    shoulderStripes: true,
    fabricPreset: 'aero_jacquard',
  },
  sunderland: {
    supplier: 'umbro',
    collar: 'v_neck',
    mainSponsor: 'SPREADEX',
    fabricPreset: 'pro_knit',
  },

  // === LALIGA (ALL 14) ===
  realmadrid: {
    supplier: 'adidas',
    collar: 'polo',
    mainSponsor: 'EMIRATES',
    mainSponsorSub: 'FLY BETTER',
    sleeveSponsor: 'HP',
    shoulderStripes: true,
    fabricPreset: 'aero_jacquard',
    kitDetailStyle: 'real_gold',
    awayDetailStyle: 'standard',
    thirdDetailStyle: 'standard',
  },
  barcelona: {
    supplier: 'nike',
    collar: 'v_neck',
    mainSponsor: 'SPOTIFY',
    backSponsor: 'UNHCR',
    sleeveSponsor: 'AMBILIGHT',
    fabricPreset: 'aero_jacquard',
    kitDetailStyle: 'blaugrana_bold',
    awayDetailStyle: 'standard',
    thirdDetailStyle: 'standard',
  },
  atleticomadrid: {
    supplier: 'nike',
    collar: 'v_neck',
    mainSponsor: 'RIYADH AIR',
    backSponsor: 'HYUNDAI',
    fabricPreset: 'aero_jacquard',
  },
  athleticbilbao: {
    supplier: 'castore',
    collar: 'v_neck',
    mainSponsor: 'KUTXABANK',
    fabricPreset: 'dry_mesh',
  },
  villarreal: {
    supplier: 'topper',
    collar: 'crew',
    mainSponsor: 'PAMESA',
    fabricPreset: 'dry_mesh',
  },
  realsociedad: {
    supplier: 'mizuno',
    collar: 'polo',
    mainSponsor: 'YASUDA',
    fabricPreset: 'pro_knit',
  },
  realbetis: {
    supplier: 'kappa',
    collar: 'v_neck',
    mainSponsor: 'GREE',
    fabricPreset: 'dry_mesh',
  },
  sevilla: {
    supplier: 'castore',
    collar: 'v_neck',
    mainSponsor: 'MIDEA',
    fabricPreset: 'dry_mesh',
  },
  valencia: {
    supplier: 'puma',
    collar: 'v_neck',
    mainSponsor: 'TM',
    fabricPreset: 'dry_mesh',
  },
  girona: {
    supplier: 'puma',
    collar: 'crew',
    mainSponsor: 'ETIHAD',
    fabricPreset: 'dry_mesh',
  },
  celtavigo: {
    supplier: 'umbro',
    collar: 'v_neck',
    mainSponsor: 'ESTRELLA GALICIA',
    fabricPreset: 'pro_knit',
  },
  osasuna: {
    supplier: 'kappa',
    collar: 'crew',
    mainSponsor: 'KOSNER',
    fabricPreset: 'dry_mesh',
  },
  mallorca: {
    supplier: 'nike',
    collar: 'crew',
    mainSponsor: 'ALPHA GEL',
    fabricPreset: 'aero_jacquard',
  },
  espanyol: {
    supplier: 'kappa',
    collar: 'v_neck',
    mainSponsor: 'CONSERVAS DANI',
    fabricPreset: 'dry_mesh',
  },

  // === SERIE A (ALL 12) ===
  intermilan: {
    supplier: 'nike',
    collar: 'v_neck',
    mainSponsor: 'BETSSON SPORT',
    backSponsor: 'U-POWER',
    fabricPreset: 'aero_jacquard',
  },
  napoli: {
    supplier: 'kappa',
    collar: 'v_neck',
    mainSponsor: 'MSC',
    backSponsor: 'UPOWER',
    fabricPreset: 'dry_mesh',
  },
  acmilan: {
    supplier: 'puma',
    collar: 'polo',
    mainSponsor: 'EMIRATES',
    mainSponsorSub: 'FLY BETTER',
    backSponsor: 'WEFOX',
    fabricPreset: 'dry_mesh',
  },
  juventus: {
    supplier: 'adidas',
    collar: 'crew',
    mainSponsor: 'JEEP',
    backSponsor: 'CYGAMES',
    shoulderStripes: true,
    fabricPreset: 'aero_jacquard',
  },
  atalanta: {
    supplier: 'topper',
    collar: 'crew',
    mainSponsor: 'LETE',
    fabricPreset: 'dry_mesh',
  },
  roma: {
    supplier: 'adidas',
    collar: 'v_neck',
    mainSponsor: 'RIYADH SEASON',
    shoulderStripes: true,
    fabricPreset: 'aero_jacquard',
  },
  lazio: {
    supplier: 'mizuno',
    collar: 'polo',
    mainSponsor: 'MIZUNO PRO',
    fabricPreset: 'pro_knit',
  },
  fiorentina: {
    supplier: 'kappa',
    collar: 'v_neck',
    mainSponsor: 'MEDIACOM',
    fabricPreset: 'dry_mesh',
  },
  bologna: {
    supplier: 'kappa',
    collar: 'crew',
    mainSponsor: 'SAPUTO',
    fabricPreset: 'dry_mesh',
  },
  torino: {
    supplier: 'kappa',
    collar: 'crew',
    mainSponsor: 'SUZUKI',
    fabricPreset: 'dry_mesh',
  },
  como: {
    supplier: 'adidas',
    collar: 'polo',
    mainSponsor: 'UBER',
    shoulderStripes: true,
    fabricPreset: 'aero_jacquard',
  },
  genoa: {
    supplier: 'kappa',
    collar: 'v_neck',
    mainSponsor: 'PULSEE',
    fabricPreset: 'dry_mesh',
  },

  // === BUNDESLIGA (ALL 10) ===
  bayern: {
    supplier: 'adidas',
    collar: 'crew',
    mainSponsor: 'TELEKOM',
    mainSponsorSub: 'T · · ·',
    sleeveSponsor: 'ALLIANZ',
    shoulderStripes: true,
    fabricPreset: 'aero_jacquard',
  },
  leverkusen: {
    supplier: 'castore',
    collar: 'v_neck',
    mainSponsor: 'BARMENIA',
    fabricPreset: 'dry_mesh',
  },
  dortmund: {
    supplier: 'puma',
    collar: 'crew',
    mainSponsor: 'EVONIK',
    sleeveSponsor: 'GLS',
    fabricPreset: 'dry_mesh',
  },
  rbleipzig: {
    supplier: 'puma',
    collar: 'crew',
    mainSponsor: 'RED BULL',
    fabricPreset: 'dry_mesh',
  },
  stuttgart: {
    supplier: 'kappa',
    collar: 'crew',
    mainSponsor: 'WINAMAX',
    fabricPreset: 'dry_mesh',
  },
  frankfurt: {
    supplier: 'adidas',
    collar: 'v_neck',
    mainSponsor: 'INDEED',
    shoulderStripes: true,
    fabricPreset: 'aero_jacquard',
  },
  gladbach: {
    supplier: 'puma',
    collar: 'crew',
    mainSponsor: 'REUTER',
    fabricPreset: 'dry_mesh',
  },
  werderbremen: {
    supplier: 'umbro',
    collar: 'v_neck',
    mainSponsor: 'MATTHÄI',
    fabricPreset: 'pro_knit',
  },
  wolfsburg: {
    supplier: 'nike',
    collar: 'crew',
    mainSponsor: 'VOLKSWAGEN',
    fabricPreset: 'aero_jacquard',
  },
  schalke04: {
    supplier: 'adidas',
    collar: 'crew',
    mainSponsor: 'SUN MINIMEAL',
    shoulderStripes: true,
    fabricPreset: 'aero_jacquard',
  },

  // === LIGUE 1 (ALL 8) ===
  psg: {
    supplier: 'nike',
    collar: 'v_neck',
    mainSponsor: 'QATAR AIRWAYS',
    sleeveSponsor: 'SNIPES',
    fabricPreset: 'aero_jacquard',
    kitDetailStyle: 'psg_hechter',
    awayDetailStyle: 'standard',
    thirdDetailStyle: 'standard',
  },
  marseille: {
    supplier: 'puma',
    collar: 'crew',
    mainSponsor: 'CMA CGM',
    fabricPreset: 'dry_mesh',
  },
  monaco: {
    supplier: 'kappa',
    collar: 'v_neck',
    mainSponsor: 'APM MONACO',
    fabricPreset: 'dry_mesh',
  },
  lyon: {
    supplier: 'adidas',
    collar: 'crew',
    mainSponsor: 'EMIRATES',
    shoulderStripes: true,
    fabricPreset: 'aero_jacquard',
  },
  lille: {
    supplier: 'new_balance',
    collar: 'v_neck',
    mainSponsor: 'BOULANGER',
    fabricPreset: 'pro_knit',
  },
  nice: {
    supplier: 'kappa',
    collar: 'crew',
    mainSponsor: 'ROBINHOOD',
    fabricPreset: 'dry_mesh',
  },
  lens: {
    supplier: 'puma',
    collar: 'crew',
    mainSponsor: 'AUCHAN',
    fabricPreset: 'dry_mesh',
  },
  rennes: {
    supplier: 'puma',
    collar: 'v_neck',
    mainSponsor: 'SAMSIC',
    fabricPreset: 'dry_mesh',
  },

  // === PORTUGAL, EREDIVISIE & RESTO DA EUROPA ===
  benfica: {
    supplier: 'adidas',
    collar: 'v_neck',
    mainSponsor: 'EMIRATES',
    shoulderStripes: true,
    fabricPreset: 'aero_jacquard',
  },
  porto: {
    supplier: 'new_balance',
    collar: 'crew',
    mainSponsor: 'BETANO',
    fabricPreset: 'pro_knit',
  },
  sporting: {
    supplier: 'nike',
    collar: 'polo',
    mainSponsor: 'BETANO',
    fabricPreset: 'aero_jacquard',
    kitDetailStyle: 'flamengo_hoops',
    awayDetailStyle: 'standard',
    thirdDetailStyle: 'standard',
  },
  braga: {
    supplier: 'puma',
    collar: 'crew',
    mainSponsor: 'MOOSH',
    sleeveColor: '#ffffff',
    fabricPreset: 'dry_mesh',
  },
  psv: {
    supplier: 'puma',
    collar: 'crew',
    mainSponsor: 'BRAINPORT',
    fabricPreset: 'dry_mesh',
  },
  ajax: {
    supplier: 'adidas',
    collar: 'crew',
    mainSponsor: 'ZIGGO',
    sleeveColor: '#ffffff',
    shoulderStripes: true,
    fabricPreset: 'aero_jacquard',
    kitDetailStyle: 'ajax_center',
    awayDetailStyle: 'standard',
    thirdDetailStyle: 'standard',
  },
  feyenoord: {
    supplier: 'castore',
    collar: 'v_neck',
    mainSponsor: 'MEDIAMARKT',
    fabricPreset: 'dry_mesh',
  },
  clubbrugge: { supplier: 'castore', collar: 'crew', mainSponsor: 'UNIBET', fabricPreset: 'dry_mesh' },
  anderlecht: { supplier: 'topper', collar: 'v_neck', mainSponsor: 'NAPOLEON', fabricPreset: 'dry_mesh' },
  celtic: {
    supplier: 'adidas',
    collar: 'polo',
    mainSponsor: 'DAFABET',
    shoulderStripes: true,
    fabricPreset: 'aero_jacquard',
    kitDetailStyle: 'flamengo_hoops',
    awayDetailStyle: 'standard',
  },
  rangers: { supplier: 'castore', collar: 'v_neck', mainSponsor: 'UNIBET', fabricPreset: 'dry_mesh' },
  galatasaray: { supplier: 'puma', collar: 'v_neck', mainSponsor: 'SIXT', fabricPreset: 'dry_mesh' },
  fenerbahce: { supplier: 'puma', collar: 'polo', mainSponsor: 'OTOKOC', fabricPreset: 'dry_mesh' },
  besiktas: { supplier: 'adidas', collar: 'crew', mainSponsor: 'BEKO', shoulderStripes: true, fabricPreset: 'aero_jacquard' },
  olympiacos: { supplier: 'adidas', collar: 'crew', mainSponsor: 'STOIXIMAN', shoulderStripes: true, fabricPreset: 'aero_jacquard' },
  panathinaikos: { supplier: 'adidas', collar: 'v_neck', mainSponsor: 'STOIXIMAN', shoulderStripes: true, fabricPreset: 'aero_jacquard' },
  salzburg: { supplier: 'puma', collar: 'crew', mainSponsor: 'RED BULL', fabricPreset: 'dry_mesh' },
  youngboys: { supplier: 'nike', collar: 'crew', mainSponsor: 'PLUS500', fabricPreset: 'aero_jacquard' },
  copenhagen: { supplier: 'adidas', collar: 'crew', mainSponsor: 'UNIBET', shoulderStripes: true, fabricPreset: 'aero_jacquard' },
  bodoglimt: { supplier: 'puma', collar: 'crew', mainSponsor: 'SPAREBANK 1', fabricPreset: 'dry_mesh' },
  malmo: { supplier: 'puma', collar: 'crew', mainSponsor: 'VOLKSWAGEN', fabricPreset: 'dry_mesh' },
  dinamozagreb: { supplier: 'castore', collar: 'v_neck', mainSponsor: 'PSK', fabricPreset: 'dry_mesh' },
  crvenazvezda: { supplier: 'kappa', collar: 'crew', mainSponsor: 'GAZPROM', fabricPreset: 'dry_mesh' },
  legiawarsaw: { supplier: 'adidas', collar: 'crew', mainSponsor: 'FORTUNA', shoulderStripes: true, fabricPreset: 'aero_jacquard' },
  spartapraha: { supplier: 'adidas', collar: 'v_neck', mainSponsor: 'BETANO', shoulderStripes: true, fabricPreset: 'aero_jacquard' },
  shakhtar: { supplier: 'puma', collar: 'crew', mainSponsor: 'FAVBET', fabricPreset: 'dry_mesh' },
  fcsb: { supplier: 'nike', collar: 'v_neck', mainSponsor: 'BETANO', fabricPreset: 'aero_jacquard' },
  ferencvaros: { supplier: 'kappa', collar: 'crew', mainSponsor: 'TELEKOM', fabricPreset: 'dry_mesh' },

  // === AMÉRICA DO SUL (ALL WORLD CLUBS) ===
  riverplate: {
    supplier: 'adidas',
    collar: 'v_neck',
    mainSponsor: 'CODERE',
    backSponsor: 'DIRECTV',
    shoulderStripes: true,
    fabricPreset: 'aero_jacquard',
  },
  bocajuniors: {
    supplier: 'adidas',
    collar: 'crew',
    mainSponsor: 'BETSSON',
    backSponsor: 'DIRECTV',
    shoulderStripes: true,
    fabricPreset: 'aero_jacquard',
    kitDetailStyle: 'boca_band',
    awayDetailStyle: 'boca_band',
    thirdDetailStyle: 'boca_band',
  },
  racingclub: { supplier: 'kappa', collar: 'v_neck', mainSponsor: 'RCA', fabricPreset: 'dry_mesh' },
  independiente: { supplier: 'puma', collar: 'polo', mainSponsor: 'JELUZ', fabricPreset: 'dry_mesh' },
  sanlorenzo: { supplier: 'nike', collar: 'crew', mainSponsor: 'BRUBANK', fabricPreset: 'aero_jacquard' },
  estudiantes: { supplier: 'umbro', collar: 'v_neck', mainSponsor: 'MATEU SPORTS', fabricPreset: 'pro_knit' },
  velez: { supplier: 'kappa', collar: 'v_neck', mainSponsor: 'BPLAY', fabricPreset: 'dry_mesh' },
  talleres: { supplier: 'kappa', collar: 'crew', mainSponsor: 'ICBC', fabricPreset: 'dry_mesh' },
  rosariocentral: { supplier: 'umbro', collar: 'crew', mainSponsor: 'CITY CENTER', fabricPreset: 'pro_knit' },
  newells: { supplier: 'kappa', collar: 'v_neck', mainSponsor: 'CITY CENTER', fabricPreset: 'dry_mesh' },
  penarol: { supplier: 'puma', collar: 'crew', mainSponsor: 'ANTEL', fabricPreset: 'dry_mesh' },
  nacionaluru: { supplier: 'umbro', collar: 'polo', mainSponsor: 'ANTEL', fabricPreset: 'pro_knit' },
  atleticonacional: { supplier: 'nike', collar: 'v_neck', mainSponsor: 'BETSSON', fabricPreset: 'aero_jacquard' },
  millonarios: { supplier: 'adidas', collar: 'crew', mainSponsor: 'CERVEZA ANDINA', shoulderStripes: true, fabricPreset: 'aero_jacquard' },
  americacali: { supplier: 'kappa', collar: 'v_neck', mainSponsor: 'CERVEZA AGUILA', fabricPreset: 'dry_mesh' },
  junior: { supplier: 'adidas', collar: 'crew', mainSponsor: 'OLÍMPICA', shoulderStripes: true, fabricPreset: 'aero_jacquard' },
  colocolo: { supplier: 'adidas', collar: 'polo', mainSponsor: 'COOLBET', shoulderStripes: true, fabricPreset: 'aero_jacquard' },
  uchile: { supplier: 'adidas', collar: 'crew', mainSponsor: 'JUGABET', shoulderStripes: true, fabricPreset: 'aero_jacquard' },
  olimpia: { supplier: 'nike', collar: 'v_neck', mainSponsor: 'UENO', fabricPreset: 'aero_jacquard' },
  cerroporteno: { supplier: 'puma', collar: 'crew', mainSponsor: 'UENO', fabricPreset: 'dry_mesh' },
  lduquito: { supplier: 'puma', collar: 'v_neck', mainSponsor: 'BANCO PICHINCHA', fabricPreset: 'dry_mesh' },
  idv: { supplier: 'umbro', collar: 'crew', mainSponsor: 'CHERY', fabricPreset: 'pro_knit' },
  alianzalima: { supplier: 'nike', collar: 'polo', mainSponsor: 'APUESTA TOTAL', fabricPreset: 'aero_jacquard' },
  universitario: { supplier: 'umbro', collar: 'crew', mainSponsor: 'APUESTA TOTAL', fabricPreset: 'pro_knit' },
  bolivar: { supplier: 'puma', collar: 'v_neck', mainSponsor: 'SUZUKI', fabricPreset: 'dry_mesh' },
  tachira: { supplier: 'topper', collar: 'crew', mainSponsor: 'JUEGA EN LINEA', fabricPreset: 'dry_mesh' },

  // === CONCACAF (MLS, LIGA MX, COSTA RICA) ===
  intermiami: { supplier: 'adidas', collar: 'crew', mainSponsor: 'ROYAL CARIBBEAN', shoulderStripes: true, fabricPreset: 'aero_jacquard' },
  lagalaxy: { supplier: 'adidas', collar: 'v_neck', mainSponsor: 'HERBALIFE', shoulderStripes: true, fabricPreset: 'aero_jacquard' },
  lafc: { supplier: 'adidas', collar: 'crew', mainSponsor: 'BMO', shoulderStripes: true, fabricPreset: 'aero_jacquard' },
  columbuscrew: { supplier: 'adidas', collar: 'crew', mainSponsor: 'NATIONWIDE', shoulderStripes: true, fabricPreset: 'aero_jacquard' },
  seattlesounders: { supplier: 'adidas', collar: 'v_neck', mainSponsor: 'PROVIDENCE', shoulderStripes: true, fabricPreset: 'aero_jacquard' },
  atlantaunited: { supplier: 'adidas', collar: 'crew', mainSponsor: 'AMERICAN FAMILY', shoulderStripes: true, fabricPreset: 'aero_jacquard' },
  nycfc: { supplier: 'adidas', collar: 'crew', mainSponsor: 'ETIHAD', shoulderStripes: true, fabricPreset: 'aero_jacquard' },
  torontofc: { supplier: 'adidas', collar: 'v_neck', mainSponsor: 'BMO', shoulderStripes: true, fabricPreset: 'aero_jacquard' },
  america_mex: { supplier: 'nike', collar: 'v_neck', mainSponsor: 'CALIENTE', fabricPreset: 'aero_jacquard' },
  chivas: { supplier: 'puma', collar: 'polo', mainSponsor: 'CALIENTE', fabricPreset: 'dry_mesh' },
  cruzazul: { supplier: 'topper', collar: 'crew', mainSponsor: 'CEMENTO CRUZ AZUL', fabricPreset: 'dry_mesh' },
  tigres: { supplier: 'adidas', collar: 'crew', mainSponsor: 'CEMEX', shoulderStripes: true, fabricPreset: 'aero_jacquard' },
  monterrey: { supplier: 'puma', collar: 'v_neck', mainSponsor: 'CODERE', fabricPreset: 'dry_mesh' },
  saprissa: { supplier: 'kappa', collar: 'crew', mainSponsor: 'BAC', fabricPreset: 'dry_mesh' },

  // === ÁFRICA (CAF) ===
  alahly: { supplier: 'adidas', collar: 'v_neck', mainSponsor: 'ETISALAT', shoulderStripes: true, fabricPreset: 'aero_jacquard' },
  zamalek: { supplier: 'kappa', collar: 'crew', mainSponsor: 'NILE', fabricPreset: 'dry_mesh' },
  wydad: { supplier: 'kappa', collar: 'v_neck', mainSponsor: 'INGELEC', fabricPreset: 'dry_mesh' },
  rajacasablanca: { supplier: 'umbro', collar: 'crew', mainSponsor: '1XBET', fabricPreset: 'pro_knit' },
  mamelodi: { supplier: 'puma', collar: 'crew', mainSponsor: 'OUTSURANCE', fabricPreset: 'dry_mesh' },
  orlandopirates: { supplier: 'adidas', collar: 'v_neck', mainSponsor: 'VODACOM', shoulderStripes: true, fabricPreset: 'aero_jacquard' },
  esperancetunis: { supplier: 'kappa', collar: 'crew', mainSponsor: 'OOREDOO', fabricPreset: 'dry_mesh' },
  belouizdad: { supplier: 'umbro', collar: 'crew', mainSponsor: 'MADAR', fabricPreset: 'pro_knit' },
  tpmazembe: { supplier: 'kappa', collar: 'v_neck', mainSponsor: 'TENKE FUNGURUME', fabricPreset: 'dry_mesh' },
  petroluanda: { supplier: 'kappa', collar: 'crew', mainSponsor: 'SONANGOL', fabricPreset: 'dry_mesh' },
  enyimba: { supplier: 'topper', collar: 'crew', mainSponsor: 'STAKE', fabricPreset: 'dry_mesh' },
  asecmimosas: { supplier: 'kappa', collar: 'crew', mainSponsor: 'ORANGE', fabricPreset: 'dry_mesh' },

  // === ÁSIA & OCEANIA (AFC / OFC) ===
  alhilal: { supplier: 'puma', collar: 'v_neck', mainSponsor: 'SAVVY', fabricPreset: 'dry_mesh' },
  alnassr: { supplier: 'adidas', collar: 'crew', mainSponsor: 'KAFD', shoulderStripes: true, fabricPreset: 'aero_jacquard' },
  alittihad: { supplier: 'nike', collar: 'v_neck', mainSponsor: 'ROSHN', fabricPreset: 'aero_jacquard' },
  alahlisaudi: { supplier: 'adidas', collar: 'polo', mainSponsor: 'RED SEA', shoulderStripes: true, fabricPreset: 'aero_jacquard' },
  visselkobe: { supplier: 'topper', collar: 'crew', mainSponsor: 'RAKUTEN', fabricPreset: 'dry_mesh' },
  urawareds: { supplier: 'nike', collar: 'v_neck', mainSponsor: 'POLUS', fabricPreset: 'aero_jacquard' },
  yokohamafm: { supplier: 'adidas', collar: 'crew', mainSponsor: 'NISSAN', shoulderStripes: true, fabricPreset: 'aero_jacquard' },
  kawasakifrontale: { supplier: 'puma', collar: 'crew', mainSponsor: 'FUJITSU', fabricPreset: 'dry_mesh' },
  ulsanhd: { supplier: 'adidas', collar: 'v_neck', mainSponsor: 'HD HYUNDAI', shoulderStripes: true, fabricPreset: 'aero_jacquard' },
  jeonbuk: { supplier: 'adidas', collar: 'crew', mainSponsor: 'HYUNDAI', shoulderStripes: true, fabricPreset: 'aero_jacquard' },
  alain: { supplier: 'nike', collar: 'v_neck', mainSponsor: 'FIRST ABU DHABI', fabricPreset: 'aero_jacquard' },
  alsadd: { supplier: 'new_balance', collar: 'crew', mainSponsor: 'QATAR AIRWAYS', fabricPreset: 'pro_knit' },
  persepolis: { supplier: 'kappa', collar: 'crew', mainSponsor: 'BANK SHAHR', fabricPreset: 'dry_mesh' },
  shanghaiport: { supplier: 'nike', collar: 'crew', mainSponsor: 'SAIC MOTOR', fabricPreset: 'aero_jacquard' },
  mohunbagan: { supplier: 'kappa', collar: 'v_neck', mainSponsor: '1XBAT', fabricPreset: 'dry_mesh' },
  buriram: { supplier: 'kappa', collar: 'crew', mainSponsor: 'CHANG', fabricPreset: 'dry_mesh' },
  melbournecity: { supplier: 'puma', collar: 'crew', mainSponsor: 'ETIHAD', fabricPreset: 'dry_mesh' },
  sydneyfc: { supplier: 'umbro', collar: 'crew', mainSponsor: 'MACQUARIE', fabricPreset: 'pro_knit' },
  melbournevictory: { supplier: 'kappa', collar: 'v_neck', mainSponsor: 'BONZA', fabricPreset: 'dry_mesh' },
  aucklandfc: { supplier: 'new_balance', collar: 'crew', mainSponsor: 'ANCHOR', fabricPreset: 'pro_knit' },
  wellingtonphoenix: { supplier: 'kappa', collar: 'v_neck', mainSponsor: 'OPPO', fabricPreset: 'dry_mesh' },

  // === SELEÇÕES NACIONAIS (32 COPA DO MUNDO FIFA — SEM PATROCÍNIO COMERCIAL) ===
  sel_bra: { supplier: 'nike', collar: 'polo', mainSponsor: '', shoulderStripes: false, fabricPreset: 'aero_jacquard', kitDetailStyle: 'brasil_canary', awayDetailStyle: 'standard' },
  sel_arg: { supplier: 'adidas', collar: 'crew', mainSponsor: '', shoulderStripes: true, fabricPreset: 'aero_jacquard', kitDetailStyle: 'argentina_stripes', awayDetailStyle: 'standard' },
  sel_fra: { supplier: 'nike', collar: 'polo', mainSponsor: '', shoulderStripes: false, fabricPreset: 'aero_jacquard' },
  sel_esp: { supplier: 'adidas', collar: 'v_neck', mainSponsor: '', shoulderStripes: true, fabricPreset: 'aero_jacquard' },
  sel_eng: { supplier: 'nike', collar: 'crew', mainSponsor: '', shoulderStripes: false, fabricPreset: 'aero_jacquard' },
  sel_ger: { supplier: 'adidas', collar: 'crew', mainSponsor: '', shoulderStripes: true, fabricPreset: 'aero_jacquard' },
  sel_por: { supplier: 'puma', collar: 'v_neck', mainSponsor: '', shoulderStripes: false, fabricPreset: 'dry_mesh' },
  sel_ita: { supplier: 'adidas', collar: 'crew', mainSponsor: '', shoulderStripes: true, fabricPreset: 'aero_jacquard' },
  sel_ned: { supplier: 'nike', collar: 'v_neck', mainSponsor: '', shoulderStripes: false, fabricPreset: 'aero_jacquard' },
  sel_uru: { supplier: 'nike', collar: 'crew', mainSponsor: '', shoulderStripes: false, fabricPreset: 'aero_jacquard' },
  sel_col: { supplier: 'adidas', collar: 'v_neck', mainSponsor: '', shoulderStripes: true, fabricPreset: 'aero_jacquard' },
  sel_ecu: { supplier: 'nike', collar: 'v_neck', mainSponsor: '', shoulderStripes: false, fabricPreset: 'aero_jacquard' },
  sel_chi: { supplier: 'adidas', collar: 'crew', mainSponsor: '', shoulderStripes: true, fabricPreset: 'aero_jacquard' },
  sel_bel: { supplier: 'adidas', collar: 'v_neck', mainSponsor: '', shoulderStripes: true, fabricPreset: 'aero_jacquard' },
  sel_cro: { supplier: 'nike', collar: 'crew', mainSponsor: '', shoulderStripes: false, fabricPreset: 'aero_jacquard', kitDetailStyle: 'croatia_checker', awayDetailStyle: 'standard' },
  sel_den: { supplier: 'umbro', collar: 'crew', mainSponsor: '', shoulderStripes: false, fabricPreset: 'pro_knit' },
  sel_sui: { supplier: 'puma', collar: 'crew', mainSponsor: '', shoulderStripes: false, fabricPreset: 'dry_mesh' },
  sel_nor: { supplier: 'nike', collar: 'v_neck', mainSponsor: '', shoulderStripes: false, fabricPreset: 'aero_jacquard' },
  sel_jpn: { supplier: 'adidas', collar: 'v_neck', mainSponsor: '', shoulderStripes: true, fabricPreset: 'aero_jacquard' },
  sel_kor: { supplier: 'nike', collar: 'v_neck', mainSponsor: '', shoulderStripes: false, fabricPreset: 'aero_jacquard' },
  sel_mar: { supplier: 'puma', collar: 'v_neck', mainSponsor: '', shoulderStripes: false, fabricPreset: 'dry_mesh' },
  sel_sen: { supplier: 'puma', collar: 'crew', mainSponsor: '', shoulderStripes: false, fabricPreset: 'dry_mesh' },
  sel_nga: { supplier: 'nike', collar: 'crew', mainSponsor: '', shoulderStripes: false, fabricPreset: 'aero_jacquard' },
  sel_egy: { supplier: 'puma', collar: 'v_neck', mainSponsor: '', shoulderStripes: false, fabricPreset: 'dry_mesh' },
  sel_civ: { supplier: 'puma', collar: 'crew', mainSponsor: '', shoulderStripes: false, fabricPreset: 'dry_mesh' },
  sel_usa: { supplier: 'nike', collar: 'crew', mainSponsor: '', shoulderStripes: false, fabricPreset: 'aero_jacquard' },
  sel_mex: { supplier: 'adidas', collar: 'v_neck', mainSponsor: '', shoulderStripes: true, fabricPreset: 'aero_jacquard' },
  sel_can: { supplier: 'nike', collar: 'crew', mainSponsor: '', shoulderStripes: false, fabricPreset: 'aero_jacquard' },
  sel_crc: { supplier: 'adidas', collar: 'crew', mainSponsor: '', shoulderStripes: true, fabricPreset: 'aero_jacquard' },
  sel_irn: { supplier: 'kappa', collar: 'v_neck', mainSponsor: '', shoulderStripes: false, fabricPreset: 'dry_mesh' },
  sel_ksa: { supplier: 'adidas', collar: 'crew', mainSponsor: '', shoulderStripes: true, fabricPreset: 'aero_jacquard' },
  sel_aus: { supplier: 'nike', collar: 'crew', mainSponsor: '', shoulderStripes: false, fabricPreset: 'aero_jacquard' },
};

const FALLBACK_SUPPLIERS: KitSupplierId[] = [
  'nike',
  'adidas',
  'puma',
  'umbro',
  'kappa',
  'new_balance',
  'mizuno',
  'topper',
  'castore',
];

const FALLBACK_COLLARS: CollarStyle[] = ['v_neck', 'crew', 'polo', 'v_neck'];

const FALLBACK_SPONSORS_BR = [
  'SUPERBET',
  'BETANO',
  'BETFAIR',
  'ESTRELABET',
  'MERCADO LIVRE',
  'BANCO INTER',
  'ESPORTES DA SORTE',
  'MAGALU',
  'NEOENERGIA',
  'IFOOD',
];

const FALLBACK_SPONSORS_WORLD = [
  'EMIRATES',
  'QATAR AIRWAYS',
  'ETIHAD',
  'SPOTIFY',
  'STANDARD CHARTERED',
  'TELEKOM',
  'BETSSON',
  'SNAPDRAGON',
];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function normalizeClubKey(club?: Partial<Club> | null): string {
  const raw = (club?.id || club?.name || 'clube')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '');
  return raw;
}

export function resolveLicensedKitMetadata(
  club?: Partial<Club> | null,
  sponsorOverride?: string,
  kitChoice: KitChoice = 'home'
): LicensedKitMetadata {
  const rawId = club?.id ?? 'clube';
  const normKey = normalizeClubKey(club);
  const preset =
    LICENSED_CLUB_PRESETS[rawId.toLowerCase()] ??
    LICENSED_CLUB_PRESETS[normKey] ??
    undefined;

  const isNationalTeam = Boolean(
    club?.isNationalTeam ||
      club?.leagueId === 'selecoes' ||
      club?.leagueId === 'copa_do_mundo_2026' ||
      rawId.startsWith('sel_') ||
      preset?.mainSponsor === ''
  );

  const customKits = club?.customKits;
  const customVariant = customKits?.[kitChoice];
  const hash = hashString(normKey || rawId);
  const supplier: KitSupplierId =
    customKits?.supplier ??
    preset?.supplier ??
    (isNationalTeam
      ? hash % 2 === 0
        ? 'nike'
        : 'adidas'
      : FALLBACK_SUPPLIERS[hash % FALLBACK_SUPPLIERS.length]);

  const collar: CollarStyle =
    customVariant?.collar ??
    preset?.collar ??
    FALLBACK_COLLARS[(hash >>> 3) % FALLBACK_COLLARS.length];

  const isWorld = Boolean(club?.isWorldClub && club?.countryCode !== 'BR');
  const sponsorPool = isWorld ? FALLBACK_SPONSORS_WORLD : FALLBACK_SPONSORS_BR;
  const customSponsorRaw = customKits?.mainSponsor;
  const mainSponsor = isNationalTeam
    ? ''
    : sponsorOverride?.trim()
    ? sponsorOverride.trim().toUpperCase()
    : customSponsorRaw !== undefined
    ? customSponsorRaw === 'SEM PATROCÍNIO'
      ? ''
      : customSponsorRaw.trim().toUpperCase()
    : preset?.mainSponsor ?? sponsorPool[(hash >>> 5) % sponsorPool.length];

  const competitionBadge = isNationalTeam
    ? 'MUNDIAL 26'
    : club?.leagueId?.startsWith('world_') || club?.isWorldClub
    ? 'ELITE PRO'
    : club?.nationalDivision === 'B'
    ? 'SÉRIE B'
    : club?.nationalDivision === 'C' || club?.nationalDivision === 'D'
    ? 'BRASIL PRO'
    : 'SÉRIE A';

  const isCustomClub = Boolean(club?.isCustomClub || rawId.startsWith('custom_club_'));
  const thirdCrestOverride =
    kitChoice === 'third' ? customKits?.third?.customCrest : undefined;
  const effectiveCrestConfig = thirdCrestOverride ?? club?.customCrest;
  const crestClubView: Partial<Club> | null | undefined =
    thirdCrestOverride && club
      ? {
          ...club,
          customCrest: thirdCrestOverride,
          shieldShape: thirdCrestOverride.shape ?? club.shieldShape,
        }
      : club;
  const hasCustomVectorCrest = Boolean(
    crestClubView &&
      crestClubView.colors &&
      crestClubView.shieldShape &&
      isCustomVectorCrestActive(crestClubView)
  );
  const effectiveOfficialUrl = crestClubView ? resolveEffectiveClubCrestUrl(crestClubView) : '';
  const crestUrl = hasCustomVectorCrest
    ? buildCustomCrestDataUrl({
        id: rawId,
        shortName: crestClubView?.shortName || rawId.slice(0, 3).toUpperCase(),
        colors: crestClubView!.colors!,
        shieldShape: crestClubView!.shieldShape!,
        customCrest: crestClubView!.customCrest,
      })
    : effectiveOfficialUrl ||
      club?.crestUrl ||
      `/api/media/club-crest-image?id=${encodeURIComponent(rawId)}&name=${encodeURIComponent(
        club?.name || rawId
      )}&short=${encodeURIComponent(club?.shortName || rawId.slice(0, 3).toUpperCase())}${
        isCustomClub && club
          ? `&custom=1&p=${encodeURIComponent(club.colors?.primary ?? '#16a34a')}&s=${encodeURIComponent(
              club.colors?.secondary ?? '#ffffff'
            )}&a=${encodeURIComponent(club.colors?.accent ?? '#fbbf24')}&pat=${encodeURIComponent(
              club.colors?.pattern ?? 'solid'
            )}&shape=${encodeURIComponent(club.shieldShape ?? 'shield')}`
          : ''
      }`;

  const resolvedDetailStyle: KitDetailStyle =
    customVariant
      ? 'standard'
      : kitChoice === 'away'
      ? preset?.awayDetailStyle ?? 'standard'
      : kitChoice === 'third'
      ? preset?.thirdDetailStyle ?? 'standard'
      : preset?.kitDetailStyle ?? 'standard';

  const resolvedSleeveColor =
    customVariant?.sleeveColor !== undefined
      ? customVariant.sleeveColor || undefined
      : kitChoice === 'away'
      ? preset?.awaySleeveColor
      : kitChoice === 'third'
      ? preset?.thirdSleeveColor
      : preset?.sleeveColor;

  return {
    clubId: rawId,
    clubName: club?.name || 'Clube FC',
    clubShortName: club?.shortName || rawId.slice(0, 3).toUpperCase(),
    crestUrl,
    supplier,
    collar,
    mainSponsor,
    mainSponsorSub: customSponsorRaw !== undefined ? undefined : preset?.mainSponsorSub,
    backSponsor: isNationalTeam ? undefined : preset?.backSponsor ?? (hash % 3 === 0 ? 'BRASIL AIR' : 'PRO BET'),
    sleeveSponsor: isNationalTeam ? undefined : preset?.sleeveSponsor ?? (hash % 2 === 0 ? 'PIX' : 'ZÉ'),
    sleeveColor: resolvedSleeveColor,
    competitionBadge,
    shoulderStripes:
      customVariant?.shoulderStripes ?? preset?.shoulderStripes ?? supplier === 'adidas',
    isNationalTeam,
    fabricPreset:
      customVariant?.fabricPreset ??
      preset?.fabricPreset ??
      (supplier === 'nike' ? 'aero_jacquard' : supplier === 'puma' ? 'dry_mesh' : 'pro_knit'),
    kitDetailStyle: resolvedDetailStyle,
    crestPosX: effectiveCrestConfig?.crestPosX,
    crestPosY: effectiveCrestConfig?.crestPosY,
    crestScale: effectiveCrestConfig?.crestScale,
  };
}

export interface FaceArchetypeProfile {
  jawWidth: number;
  cheekboneProminence: number;
  browDepth: number;
  noseBridgeWidth: number;
  noseLength: number;
  lipFullness: number;
  eyeColor: string;
  ageLines: number;
  stubbleDensity: number;
}

const STAR_APPEARANCE_HINTS: Record<
  string,
  { skinTone?: string; hairColor?: string; hairStyle?: HairStyle; beardStyle?: BeardStyle }
> = {
  // === ESTRELAS MUNDIAIS & SELEÇÕES ===
  'lionel messi': { skinTone: '#e8baa0', hairColor: '#2b1e16', hairStyle: 'fade', beardStyle: 'full' },
  messi: { skinTone: '#e8baa0', hairColor: '#2b1e16', hairStyle: 'fade', beardStyle: 'full' },
  neymar: { skinTone: '#d39a74', hairColor: '#171412', hairStyle: 'fade', beardStyle: 'goatee' },
  'cristiano ronaldo': { skinTone: '#dfab89', hairColor: '#1b1613', hairStyle: 'fade', beardStyle: 'none' },
  'kylian mbappe': { skinTone: '#8f5938', hairColor: '#111111', hairStyle: 'fade', beardStyle: 'stubble' },
  'erling haaland': { skinTone: '#f4cbb2', hairColor: '#d9b86c', hairStyle: 'long', beardStyle: 'none' },
  'vinicius junior': { skinTone: '#7a492b', hairColor: '#121010', hairStyle: 'fade', beardStyle: 'stubble' },
  'lamine yamal': { skinTone: '#c88c63', hairColor: '#171412', hairStyle: 'afro', beardStyle: 'none' },
  'jude bellingham': { skinTone: '#c38861', hairColor: '#161311', hairStyle: 'fade', beardStyle: 'none' },
  raphinha: { skinTone: '#d69d76', hairColor: '#181512', hairStyle: 'fade', beardStyle: 'stubble' },
  rodrygo: { skinTone: '#b87c54', hairColor: '#151210', hairStyle: 'fade', beardStyle: 'none' },
  'robert lewandowski': { skinTone: '#f0c8ac', hairColor: '#2f2117', hairStyle: 'fade', beardStyle: 'stubble' },
  pedri: { skinTone: '#eac0a2', hairColor: '#241a13', hairStyle: 'short', beardStyle: 'none' },
  'dani olmo': { skinTone: '#eac0a2', hairColor: '#271c15', hairStyle: 'short', beardStyle: 'stubble' },
  'frenkie de jong': { skinTone: '#f5d2ba', hairColor: '#c9a662', hairStyle: 'short', beardStyle: 'none' },
  'jules kounde': { skinTone: '#79482b', hairColor: '#131110', hairStyle: 'afro', beardStyle: 'stubble' },
  'ronald araujo': { skinTone: '#d29973', hairColor: '#181412', hairStyle: 'fade', beardStyle: 'stubble' },
  'pau cubarsi': { skinTone: '#f2ccb2', hairColor: '#4c3523', hairStyle: 'short', beardStyle: 'none' },
  'joan garcia': { skinTone: '#e8bda1', hairColor: '#3a281c', hairStyle: 'short', beardStyle: 'stubble' },
  'thibaut courtois': { skinTone: '#efc4a8', hairColor: '#38271b', hairStyle: 'short', beardStyle: 'full' },
  'federico valverde': { skinTone: '#eac0a2', hairColor: '#2c1e15', hairStyle: 'short', beardStyle: 'stubble' },
  'eder militao': { skinTone: '#995e3a', hairColor: '#141210', hairStyle: 'fade', beardStyle: 'stubble' },
  'antonio rudiger': { skinTone: '#6f4126', hairColor: '#111111', hairStyle: 'fade', beardStyle: 'full' },
  'aurelien tchouameni': { skinTone: '#77472a', hairColor: '#131110', hairStyle: 'fade', beardStyle: 'stubble' },
  'ousmane dembele': { skinTone: '#6c3e23', hairColor: '#121010', hairStyle: 'fade', beardStyle: 'stubble' },
  'khvicha kvaratskhelia': { skinTone: '#eac1a4', hairColor: '#201812', hairStyle: 'short', beardStyle: 'full' },
  'bradley barcola': { skinTone: '#8f5737', hairColor: '#141210', hairStyle: 'afro', beardStyle: 'none' },
  'desire doue': { skinTone: '#9b613c', hairColor: '#141210', hairStyle: 'fade', beardStyle: 'none' },
  'achraf hakimi': { skinTone: '#d8a17c', hairColor: '#1b1613', hairStyle: 'fade', beardStyle: 'stubble' },
  marquinhos: { skinTone: '#d79e77', hairColor: '#1c1511', hairStyle: 'fade', beardStyle: 'stubble' },
  vitinha: { skinTone: '#e5b899', hairColor: '#2a1d14', hairStyle: 'short', beardStyle: 'stubble' },
  'harry kane': { skinTone: '#f3cab0', hairColor: '#6f4e32', hairStyle: 'short', beardStyle: 'stubble' },
  'jamal musiala': { skinTone: '#bf855d', hairColor: '#151210', hairStyle: 'short', beardStyle: 'none' },
  'florian wirtz': { skinTone: '#f4cdb3', hairColor: '#8d6b43', hairStyle: 'short', beardStyle: 'none' },
  'michael olise': { skinTone: '#b67950', hairColor: '#161311', hairStyle: 'afro', beardStyle: 'none' },
  'manuel neuer': { skinTone: '#f4cbb2', hairColor: '#7d5c3a', hairStyle: 'short', beardStyle: 'stubble' },
  'joshua kimmich': { skinTone: '#f1c7ab', hairColor: '#6b4c30', hairStyle: 'short', beardStyle: 'stubble' },
  'mohamed salah': { skinTone: '#c98e63', hairColor: '#141210', hairStyle: 'fade', beardStyle: 'full' },
  'virgil van dijk': { skinTone: '#bb7e54', hairColor: '#141210', hairStyle: 'long', beardStyle: 'full' },
  'alisson becker': { skinTone: '#eabba0', hairColor: '#3a2719', hairStyle: 'short', beardStyle: 'full' },
  ederson: { skinTone: '#d9a17b', hairColor: '#1b1613', hairStyle: 'fade', beardStyle: 'full' },
  'bukayo saka': { skinTone: '#714227', hairColor: '#121010', hairStyle: 'fade', beardStyle: 'stubble' },
  'martin odegaard': { skinTone: '#f4cbb2', hairColor: '#9c783e', hairStyle: 'short', beardStyle: 'stubble' },
  'declan rice': { skinTone: '#f0c4a6', hairColor: '#3d2a1b', hairStyle: 'short', beardStyle: 'stubble' },
  'phil foden': { skinTone: '#f4ccb2', hairColor: '#2c1f16', hairStyle: 'fade', beardStyle: 'none' },
  rodri: { skinTone: '#ebc0a3', hairColor: '#2a1d14', hairStyle: 'short', beardStyle: 'stubble' },
  'cole palmer': { skinTone: '#f2cab0', hairColor: '#4c3826', hairStyle: 'fade', beardStyle: 'none' },
  'bruno fernandes': { skinTone: '#e8bda1', hairColor: '#291c13', hairStyle: 'short', beardStyle: 'stubble' },
  'lautaro martinez': { skinTone: '#dfaa86', hairColor: '#191512', hairStyle: 'fade', beardStyle: 'stubble' },
  'julian alvarez': { skinTone: '#eac0a2', hairColor: '#281d15', hairStyle: 'short', beardStyle: 'none' },
  'antoine griezmann': { skinTone: '#f3cbb2', hairColor: '#8d6c45', hairStyle: 'long', beardStyle: 'stubble' },
  'rafael leao': { skinTone: '#744528', hairColor: '#131110', hairStyle: 'long', beardStyle: 'stubble' },
  'luka modric': { skinTone: '#f1c9ae', hairColor: '#967448', hairStyle: 'long', beardStyle: 'none' },
  'kevin de bruyne': { skinTone: '#f6d2ba', hairColor: '#c4864b', hairStyle: 'short', beardStyle: 'stubble' },
  'kenan yildiz': { skinTone: '#ecc2a6', hairColor: '#201712', hairStyle: 'short', beardStyle: 'none' },
  'dusan vlahovic': { skinTone: '#ecc2a5', hairColor: '#231912', hairStyle: 'short', beardStyle: 'stubble' },
  'luis suarez': { skinTone: '#e4b292', hairColor: '#1c1613', hairStyle: 'short', beardStyle: 'stubble' },
  'nico williams': { skinTone: '#6f4126', hairColor: '#121010', hairStyle: 'fade', beardStyle: 'none' },
  'lucas paqueta': { skinTone: '#c68a62', hairColor: '#181411', hairStyle: 'fade', beardStyle: 'stubble' },
  'bruno guimaraes': { skinTone: '#d8a17b', hairColor: '#241a13', hairStyle: 'fade', beardStyle: 'stubble' },
  'gabriel magalhaes': { skinTone: '#b97e55', hairColor: '#151210', hairStyle: 'fade', beardStyle: 'full' },
  'emiliano martinez': { skinTone: '#e4b393', hairColor: '#261b14', hairStyle: 'fade', beardStyle: 'stubble' },

  // === BRASIL SÉRIE A ===
  pedro: { skinTone: '#e4b391', hairColor: '#231a14', hairStyle: 'short', beardStyle: 'stubble' },
  'giorgian de arrascaeta': { skinTone: '#eabfa1', hairColor: '#2b1f16', hairStyle: 'fade', beardStyle: 'stubble' },
  'bruno henrique': { skinTone: '#bd8159', hairColor: '#181412', hairStyle: 'fade', beardStyle: 'stubble' },
  'gabriel barbosa': { skinTone: '#c78961', hairColor: '#151210', hairStyle: 'fade', beardStyle: 'full' },
  'agustin rossi': { skinTone: '#ebbfa2', hairColor: '#322217', hairStyle: 'short', beardStyle: 'full' },
  'leo ortiz': { skinTone: '#e8bea0', hairColor: '#2b1f16', hairStyle: 'short', beardStyle: 'stubble' },
  'leo pereira': { skinTone: '#ddb08e', hairColor: '#2c1f16', hairStyle: 'fade', beardStyle: 'stubble' },
  'alex sandro': { skinTone: '#8f5938', hairColor: '#141210', hairStyle: 'fade', beardStyle: 'stubble' },
  estevao: { skinTone: '#8c5533', hairColor: '#141210', hairStyle: 'fade', beardStyle: 'none' },
  'vitor roque': { skinTone: '#d89f78', hairColor: '#161311', hairStyle: 'fade', beardStyle: 'none' },
  'raphael veiga': { skinTone: '#e8bea1', hairColor: '#2a1d14', hairStyle: 'short', beardStyle: 'stubble' },
  'gustavo gomez': { skinTone: '#d9a47e', hairColor: '#1d1612', hairStyle: 'short', beardStyle: 'stubble' },
  'andreas pereira': { skinTone: '#eac0a2', hairColor: '#3a2719', hairStyle: 'fade', beardStyle: 'stubble' },
  'carlos miguel': { skinTone: '#c98e63', hairColor: '#181412', hairStyle: 'fade', beardStyle: 'stubble' },
  'memphis depay': { skinTone: '#b77b52', hairColor: '#141210', hairStyle: 'afro', beardStyle: 'full' },
  'yuri alberto': { skinTone: '#e3b290', hairColor: '#231a14', hairStyle: 'short', beardStyle: 'stubble' },
  'rodrigo garro': { skinTone: '#ebc1a4', hairColor: '#2a1e15', hairStyle: 'short', beardStyle: 'stubble' },
  'hugo souza': { skinTone: '#734427', hairColor: '#121010', hairStyle: 'fade', beardStyle: 'stubble' },
  'lucas moura': { skinTone: '#d29a74', hairColor: '#191512', hairStyle: 'short', beardStyle: 'stubble' },
  'jonathan calleri': { skinTone: '#e8bea0', hairColor: '#261b14', hairStyle: 'short', beardStyle: 'full' },
  'robert arboleda': { skinTone: '#6b3d22', hairColor: '#121010', hairStyle: 'fade', beardStyle: 'stubble' },
  'gabigol': { skinTone: '#c78961', hairColor: '#151210', hairStyle: 'fade', beardStyle: 'full' },
  'matheus pereira': { skinTone: '#dda882', hairColor: '#1f1712', hairStyle: 'fade', beardStyle: 'stubble' },
  'kaio jorge': { skinTone: '#d89f79', hairColor: '#191512', hairStyle: 'fade', beardStyle: 'none' },
  gerson: { skinTone: '#9b613c', hairColor: '#141210', hairStyle: 'fade', beardStyle: 'stubble' },
  cassio: { skinTone: '#ebbfa2', hairColor: '#2b1e16', hairStyle: 'long', beardStyle: 'stubble' },
  hulk: { skinTone: '#cb8d62', hairColor: '#181512', hairStyle: 'fade', beardStyle: 'stubble' },
  'gustavo scarpa': { skinTone: '#e7bca0', hairColor: '#271c15', hairStyle: 'short', beardStyle: 'stubble' },
  'thiago silva': { skinTone: '#af724a', hairColor: '#161311', hairStyle: 'fade', beardStyle: 'stubble' },
  fabio: { skinTone: '#eabfa1', hairColor: '#2f2219', hairStyle: 'short', beardStyle: 'full' },
  'german cano': { skinTone: '#ebc1a4', hairColor: '#291e16', hairStyle: 'short', beardStyle: 'stubble' },
  ganso: { skinTone: '#d49a74', hairColor: '#1c1511', hairStyle: 'short', beardStyle: 'stubble' },
  'philippe coutinho': { skinTone: '#e4b494', hairColor: '#241a13', hairStyle: 'fade', beardStyle: 'stubble' },
  'pablo vegetti': { skinTone: '#ecc2a6', hairColor: '#2d2017', hairStyle: 'short', beardStyle: 'stubble' },
  'alan patrick': { skinTone: '#d89e78', hairColor: '#1b1512', hairStyle: 'fade', beardStyle: 'stubble' },
  'rafael borre': { skinTone: '#c58960', hairColor: '#171412', hairStyle: 'fade', beardStyle: 'stubble' },
  'martin braithwaite': { skinTone: '#875131', hairColor: '#121010', hairStyle: 'fade', beardStyle: 'full' },
  'everton ribeiro': { skinTone: '#d49a74', hairColor: '#191512', hairStyle: 'fade', beardStyle: 'stubble' },
  endrick: { skinTone: '#975c38', hairColor: '#141210', hairStyle: 'fade', beardStyle: 'none' },
};

export function resolvePlayerAppearanceHint(player: SquadPlayer): {
  skinTone: string;
  hairColor: string;
  hairStyle: HairStyle;
  beardStyle: BeardStyle;
} {
  const normName = (player.name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  const hint = !player.isCustomPlayer ? STAR_APPEARANCE_HINTS[normName] : undefined;
  return {
    skinTone: hint?.skinTone ?? player.skinTone,
    hairColor: hint?.hairColor ?? player.hairColor,
    hairStyle: player.hairStyle ?? hint?.hairStyle ?? 'short',
    beardStyle: player.beardStyle ?? hint?.beardStyle ?? 'none',
  };
}

const STAR_FACE_PRESETS: Record<string, Partial<FaceArchetypeProfile>> = {
  messi: { jawWidth: 1.03, cheekboneProminence: 1.08, browDepth: 1.15, noseLength: 1.04, eyeColor: '#3b2314', stubbleDensity: 0.72 },
  'lionel messi': { jawWidth: 1.03, cheekboneProminence: 1.08, browDepth: 1.15, noseLength: 1.04, eyeColor: '#3b2314', stubbleDensity: 0.72 },
  neymar: { jawWidth: 0.94, cheekboneProminence: 1.12, browDepth: 1.02, noseLength: 0.98, eyeColor: '#3f2716', stubbleDensity: 0.45 },
  'neymar jr': { jawWidth: 0.94, cheekboneProminence: 1.12, browDepth: 1.02, noseLength: 0.98, eyeColor: '#3f2716', stubbleDensity: 0.45 },
  suarez: { jawWidth: 1.12, cheekboneProminence: 1.16, browDepth: 1.2, noseBridgeWidth: 1.1, eyeColor: '#3a2415', stubbleDensity: 0.5 },
  'luis suarez': { jawWidth: 1.12, cheekboneProminence: 1.16, browDepth: 1.2, noseBridgeWidth: 1.1, eyeColor: '#3a2415', stubbleDensity: 0.5 },
  'cristiano ronaldo': { jawWidth: 1.08, cheekboneProminence: 1.22, browDepth: 1.18, noseLength: 1.06, eyeColor: '#3b2314', ageLines: 0.35 },
  'kylian mbappe': { jawWidth: 0.98, cheekboneProminence: 1.14, browDepth: 1.05, noseBridgeWidth: 1.12, lipFullness: 1.18, eyeColor: '#241710' },
  'erling haaland': { jawWidth: 1.14, cheekboneProminence: 1.18, browDepth: 1.26, noseBridgeWidth: 1.1, eyeColor: '#38bdf8' },
  'vinicius junior': { jawWidth: 0.96, cheekboneProminence: 1.1, noseBridgeWidth: 1.14, lipFullness: 1.16, eyeColor: '#261810' },
  'jude bellingham': { jawWidth: 1.0, cheekboneProminence: 1.12, browDepth: 1.08, eyeColor: '#3b2314' },
  'lamine yamal': { jawWidth: 0.9, cheekboneProminence: 1.02, browDepth: 0.95, eyeColor: '#2e1c11', ageLines: 0 },
  pedro: { jawWidth: 1.01, cheekboneProminence: 1.08, noseLength: 1.05, eyeColor: '#3b2314', stubbleDensity: 0.45 },
  estevao: { jawWidth: 0.91, cheekboneProminence: 1.02, eyeColor: '#261810', ageLines: 0 },
  endrick: { jawWidth: 1.04, cheekboneProminence: 1.08, browDepth: 1.12, lipFullness: 1.15, eyeColor: '#261810' },
  'giorgian de arrascaeta': { jawWidth: 0.98, cheekboneProminence: 1.12, browDepth: 1.1, eyeColor: '#3d5a3c', stubbleDensity: 0.55 },
  raphinha: { jawWidth: 0.97, cheekboneProminence: 1.1, eyeColor: '#2c1b10', stubbleDensity: 0.4 },
  hulk: { jawWidth: 1.14, cheekboneProminence: 1.2, browDepth: 1.24, eyeColor: '#2c1b10', ageLines: 0.45 },
  'harry kane': { jawWidth: 1.09, cheekboneProminence: 1.14, browDepth: 1.14, noseLength: 1.08, eyeColor: '#2e5984', stubbleDensity: 0.55 },
  'mohamed salah': { jawWidth: 0.98, cheekboneProminence: 1.12, browDepth: 1.14, eyeColor: '#2b1b12', stubbleDensity: 0.85 },
  'kevin de bruyne': { jawWidth: 1.04, cheekboneProminence: 1.1, browDepth: 1.1, eyeColor: '#38bdf8', ageLines: 0.3 },
  'robert lewandowski': { jawWidth: 1.06, cheekboneProminence: 1.16, browDepth: 1.16, eyeColor: '#2e5984', ageLines: 0.35, stubbleDensity: 0.5 },
  'memphis depay': { jawWidth: 1.08, cheekboneProminence: 1.18, browDepth: 1.15, eyeColor: '#2c1b10', stubbleDensity: 0.8 },
  'alisson becker': { jawWidth: 1.06, cheekboneProminence: 1.14, browDepth: 1.14, eyeColor: '#2e5984', stubbleDensity: 0.82 },
  'yuri alberto': { jawWidth: 0.99, cheekboneProminence: 1.1, browDepth: 1.05, eyeColor: '#2f4f32', stubbleDensity: 0.4 },
  'vitor roque': {
    jawWidth: 1.05,
    cheekboneProminence: 1.14,
    browDepth: 1.12,
    noseBridgeWidth: 1.06,
    noseLength: 0.97,
    lipFullness: 1.12,
    eyeColor: '#261810',
    ageLines: 0,
    stubbleDensity: 0.08,
  },
  rodrygo: { jawWidth: 0.96, cheekboneProminence: 1.1, browDepth: 1.06, eyeColor: '#2b1b12', ageLines: 0 },
  'flaco lopez': { jawWidth: 1.04, cheekboneProminence: 1.1, browDepth: 1.08, eyeColor: '#3b2314', stubbleDensity: 0.35 },
  'raphael veiga': { jawWidth: 0.98, cheekboneProminence: 1.12, browDepth: 1.05, eyeColor: '#3b2314', stubbleDensity: 0.48 },
};

const EYE_PALETTE = ['#2b1b12', '#3d2516', '#563922', '#2f4f32', '#2e5984'];

export function resolvePlayerFaceProfile(player: SquadPlayer): FaceArchetypeProfile {
  const normName = (player.name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

  const preset = STAR_FACE_PRESETS[normName];
  const h = hashString(normName || String(player.number));

  const age = player.age ?? 25;
  const autoAgeLines = age >= 32 ? 0.55 : age >= 28 ? 0.25 : 0.05;
  const beard = player.beardStyle ?? 'none';
  const autoStubble = beard === 'full' ? 0.85 : beard === 'stubble' ? 0.65 : beard === 'goatee' ? 0.45 : 0.12;

  return {
    jawWidth: preset?.jawWidth ?? 0.93 + ((h & 15) / 15) * 0.18,
    cheekboneProminence: preset?.cheekboneProminence ?? 0.94 + (((h >> 4) & 15) / 15) * 0.24,
    browDepth: preset?.browDepth ?? 0.92 + (((h >> 8) & 15) / 15) * 0.26,
    noseBridgeWidth: preset?.noseBridgeWidth ?? 0.92 + (((h >> 12) & 15) / 15) * 0.2,
    noseLength: preset?.noseLength ?? 0.93 + (((h >> 16) & 15) / 15) * 0.16,
    lipFullness: preset?.lipFullness ?? 0.92 + (((h >> 20) & 15) / 15) * 0.22,
    eyeColor: preset?.eyeColor ?? EYE_PALETTE[(h >> 24) % EYE_PALETTE.length],
    ageLines: preset?.ageLines ?? autoAgeLines,
    stubbleDensity: preset?.stubbleDensity ?? autoStubble,
  };
}

const STAR_PHYSICAL_HINTS: Record<
  string,
  { heightCm: number; weightKg: number; bodyType: 'esguio' | 'atletico' | 'musculoso' | 'forte'; muscleTone: number }
> = {
  'vitor roque': { heightCm: 174, weightKg: 78, bodyType: 'musculoso', muscleTone: 88 },
  hulk: { heightCm: 180, weightKg: 91, bodyType: 'musculoso', muscleTone: 96 },
  'erling haaland': { heightCm: 195, weightKg: 89, bodyType: 'musculoso', muscleTone: 90 },
  'cristiano ronaldo': { heightCm: 187, weightKg: 84, bodyType: 'musculoso', muscleTone: 94 },
  'lionel messi': { heightCm: 170, weightKg: 72, bodyType: 'esguio', muscleTone: 76 },
  messi: { heightCm: 170, weightKg: 72, bodyType: 'esguio', muscleTone: 76 },
  neymar: { heightCm: 175, weightKg: 68, bodyType: 'esguio', muscleTone: 72 },
  'kylian mbappe': { heightCm: 178, weightKg: 75, bodyType: 'atletico', muscleTone: 84 },
  'vinicius junior': { heightCm: 176, weightKg: 73, bodyType: 'atletico', muscleTone: 82 },
  'lamine yamal': { heightCm: 180, weightKg: 68, bodyType: 'esguio', muscleTone: 68 },
  estevao: { heightCm: 176, weightKg: 67, bodyType: 'esguio', muscleTone: 68 },
  endrick: { heightCm: 173, weightKg: 77, bodyType: 'musculoso', muscleTone: 87 },
  pedro: { heightCm: 185, weightKg: 83, bodyType: 'atletico', muscleTone: 80 },
  'memphis depay': { heightCm: 178, weightKg: 81, bodyType: 'musculoso', muscleTone: 89 },
  'yuri alberto': { heightCm: 182, weightKg: 79, bodyType: 'atletico', muscleTone: 81 },
  'virgil van dijk': { heightCm: 195, weightKg: 92, bodyType: 'forte', muscleTone: 86 },
  'antonio rudiger': { heightCm: 190, weightKg: 86, bodyType: 'musculoso', muscleTone: 86 },
  'romelu lukaku': { heightCm: 191, weightKg: 96, bodyType: 'forte', muscleTone: 88 },
  'jude bellingham': { heightCm: 186, weightKg: 78, bodyType: 'atletico', muscleTone: 82 },
  'mohamed salah': { heightCm: 175, weightKg: 73, bodyType: 'musculoso', muscleTone: 88 },
  'raphael veiga': { heightCm: 178, weightKg: 74, bodyType: 'atletico', muscleTone: 76 },
  'gustavo gomez': { heightCm: 185, weightKg: 85, bodyType: 'forte', muscleTone: 83 },
  'jonathan calleri': { heightCm: 181, weightKg: 81, bodyType: 'forte', muscleTone: 80 },
  'robert lewandowski': { heightCm: 185, weightKg: 81, bodyType: 'musculoso', muscleTone: 89 },
  'harry kane': { heightCm: 188, weightKg: 86, bodyType: 'forte', muscleTone: 80 },
  'flaco lopez': { heightCm: 190, weightKg: 83, bodyType: 'atletico', muscleTone: 76 },
};

export function resolvePlayerPhysicalHint(player: Pick<SquadPlayer, 'name' | 'isCustomPlayer' | 'heightCm' | 'heightScale' | 'weightKg' | 'bodyType' | 'muscleTone' | 'physical' | 'position'>): {
  heightScale: number;
  weightKg: number;
  bodyType: 'esguio' | 'atletico' | 'musculoso' | 'forte' | 'robusto';
  muscleTone: number;
} {
  const normName = (player.name || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
  const hint = !player.isCustomPlayer ? STAR_PHYSICAL_HINTS[normName] : undefined;

  const fallbackBody: 'esguio' | 'atletico' | 'musculoso' | 'forte' | 'robusto' =
    player.bodyType ??
    hint?.bodyType ??
    (player.position === 'ZAG' || player.position === 'GOL'
      ? 'forte'
      : player.position === 'MEI'
      ? 'esguio'
      : (player.physical ?? 74) >= 83
      ? 'musculoso'
      : 'atletico');

  const heightScale =
    player.heightCm != null
      ? Math.max(0.9, Math.min(1.15, player.heightCm / 178))
      : player.heightScale ?? (hint ? Math.max(0.9, Math.min(1.15, hint.heightCm / 178)) : 1.0);

  const defaultWeight =
    fallbackBody === 'robusto'
      ? 92
      : fallbackBody === 'forte'
      ? 87
      : fallbackBody === 'musculoso'
      ? 81
      : fallbackBody === 'esguio'
      ? 67
      : 75;

  const weightKg = player.weightKg ?? hint?.weightKg ?? defaultWeight;
  const muscleTone =
    player.muscleTone ??
    hint?.muscleTone ??
    (fallbackBody === 'musculoso'
      ? 88
      : fallbackBody === 'forte'
      ? 81
      : fallbackBody === 'robusto'
      ? 74
      : fallbackBody === 'esguio'
      ? 66
      : 75);

  return { heightScale, weightKg, bodyType: fallbackBody, muscleTone };
}

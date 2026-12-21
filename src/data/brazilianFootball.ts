import type {
  Club,
  ClubColors,
  Competition,
  CompetitionSeasonState,
  ContinentId,
  CustomClubAnthem,
  CustomCrestConfig,
  CustomKitCollection,
  Fixture,
  PlayerPosition,
  ShieldShape,
  SquadPlayer,
  StandingRow,
} from '../types/football.ts';
import { resolveClubKitColors } from './clubCulture.ts';
import {
  CLUB_VISUAL_OVERRIDES_STORAGE_KEY,
  type ClubVisualOverrideRecord,
  generateContrastAwayKit,
  loadClubVisualOverrides,
  resolveClubCrestConfig,
  resolveEffectiveClubCrestUrl,
  saveClubVisualOverrideRecord,
} from './customCrestKitUtils.ts';
import { WORLD_CLUBS, WORLD_COMPETITIONS, resolveBrazilClubCoords } from './worldClubs.ts';
import { WORLD_CUP_SELECTIONS, WORLD_CUP_COMPETITIONS } from './worldCupTeams.ts';

const SKIN_TONES = ['#f2c9ac', '#d9a47e', '#b57b52', '#8c5533', '#5c341d'];
const HAIR_COLORS = ['#181512', '#2c221b', '#4d3624', '#8f6b3a', '#101010'];

const FIRST_NAMES = [
  'Lucas', 'Gabriel', 'Matheus', 'Pedro', 'Rafael', 'Bruno', 'Gustavo', 'Felipe',
  'Rodrigo', 'Thiago', 'Vinícius', 'Caio', 'Leonardo', 'Danilo', 'Igor', 'Murilo',
  'Eduardo', 'Henrique', 'Renan', 'Diego', 'Fábio', 'André', 'Leandro', 'Luan',
  'Yuri', 'Rikelme', 'Cauã', 'Everton', 'Dudu', 'Luiz', 'Marcos', 'Guilherme',
];

const LAST_NAMES = [
  'Silva', 'Santos', 'Oliveira', 'Souza', 'Pereira', 'Costa', 'Rodrigues', 'Almeida',
  'Nascimento', 'Lima', 'Araújo', 'Fernandes', 'Carvalho', 'Gomes', 'Martins', 'Rocha',
  'Ribeiro', 'Alves', 'Monteiro', 'Mendes', 'Barros', 'Freitas', 'Barbosa', 'Cardoso',
  'Teixeira', 'Moura', 'Cavalcanti', 'Dias', 'Castro', 'Campos', 'Nunes', 'Vieira',
];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

const FORMATION_TEMPLATE: { number: number; position: PlayerPosition }[] = [
  { number: 1, position: 'GOL' },
  { number: 2, position: 'LD' },
  { number: 3, position: 'ZAG' },
  { number: 4, position: 'ZAG' },
  { number: 6, position: 'LE' },
  { number: 5, position: 'VOL' },
  { number: 8, position: 'VOL' },
  { number: 10, position: 'MEI' },
  { number: 7, position: 'ATA' },
  { number: 11, position: 'ATA' },
  { number: 9, position: 'ATA' },
];

function generateSquad(clubId: string, ovr: number, starOverrides?: Record<number, string>): SquadPlayer[] {
  const seed = hashString(clubId);
  return FORMATION_TEMPLATE.map((slot, idx) => {
    const h1 = hashString(`${clubId}-fn-${idx}`);
    const h2 = hashString(`${clubId}-ln-${idx}`);
    const generatedName = `${FIRST_NAMES[(h1 + seed) % FIRST_NAMES.length]} ${LAST_NAMES[(h2 + idx * 7) % LAST_NAMES.length]}`;
    const name = starOverrides?.[slot.number] ?? generatedName;
    const delta = ((h1 % 7) - 3);
    const playerRating = Math.max(58, Math.min(91, ovr + delta));
    const isAtt = slot.position === 'ATA' || slot.position === 'MEI';
    const isDef = slot.position === 'ZAG' || slot.position === 'LD' || slot.position === 'LE' || slot.position === 'VOL';
    const isGk = slot.position === 'GOL';

    const pace = Math.max(55, Math.min(95, playerRating + (isAtt ? 5 : isGk ? -18 : 1)));
    const shooting = Math.max(40, Math.min(94, playerRating + (slot.position === 'ATA' ? 6 : isGk ? -30 : -6)));
    const passing = Math.max(55, Math.min(93, playerRating + (slot.position === 'MEI' ? 6 : 0)));
    const dribbling = Math.max(45, Math.min(95, playerRating + (isAtt ? 5 : isGk ? -25 : -2)));
    const defending = Math.max(35, Math.min(94, playerRating + (isDef ? 5 : isGk ? 4 : -18)));
    const physical = Math.max(55, Math.min(93, playerRating + (slot.position === 'ZAG' || slot.position === 'VOL' ? 4 : 0)));
    const age = 19 + ((h1 + idx * 3) % 14);
    const potential = Math.min(94, playerRating + (age <= 23 ? 6 : 1));
    const marketValue = Math.max(1.5, Math.round(((playerRating - 55) ** 1.45) * 0.42 * 10) / 10);
    const wageThousands = Math.round(marketValue * 16 + 25);
    const contractYears = 1 + ((h2 + idx) % 4);
    const releaseClauseMillions = Math.round(marketValue * 2.4 * 10) / 10;

    return {
      id: `${clubId}-p-${slot.number}`,
      number: slot.number,
      name,
      position: slot.position,
      rating: playerRating,
      pace,
      shooting,
      passing,
      dribbling,
      defending,
      physical,
      age,
      potential,
      marketValue,
      wageThousands,
      contractYears,
      releaseClauseMillions,
      onLoanFromClubId: null,
      skinTone: SKIN_TONES[(h1 + idx) % SKIN_TONES.length],
      hairColor: HAIR_COLORS[(h2 + idx) % HAIR_COLORS.length],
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
        matches: 35 + ((h1 + idx * 11) % 160),
        goals: isGk ? 0 : isAtt ? 14 + (h2 % 48) : 2 + (h2 % 14),
        assists: isGk ? 0 : 4 + (h1 % 26),
        saves: isGk ? 45 + (h1 % 120) : 0,
        tackles: isDef ? 40 + (h2 % 90) : 8 + (h2 % 25),
        titles: (playerRating >= 78 ? 2 : 0) + (h1 % 3),
      },
    };
  });
}

interface RawClubDef {
  id: string;
  name: string;
  shortName: string;
  state: string;
  city: string;
  stadium: string;
  capacity: number;
  colors: ClubColors;
  shieldShape: ShieldShape;
  ovr: number;
  stateDivision?: 1 | 2 | 3;
  stars?: Record<number, string>;
}

const SERIE_A_IDS = new Set([
  'flamengo', 'palmeiras', 'cruzeiro', 'fluminense', 'athleticopr', 'bahia',
  'atleticomg', 'bragantino', 'santos', 'vasco', 'saopaulo', 'coritiba',
  'vitoria', 'gremio', 'mirassol', 'corinthians', 'novorizontino', 'juventude',
  'vilanovago', 'fortaleza',
]);
const SERIE_B_IDS = new Set([
  'botafogo', 'internacional', 'remo', 'chapecoense', 'athleticmg', 'atleticogo',
  'botafogosp', 'ceara', 'crb', 'criciuma', 'cuiaba', 'goias',
  'nautico', 'operariopr', 'saobernardo', 'sport', 'maringa', 'ferroviariasp',
  'interlimeira', 'santacruz',
]);
const SERIE_C_IDS = new Set([
  'americamg', 'avai', 'londrina', 'pontepreta', 'amazonas', 'anapolis',
  'barrasc', 'botafogopb', 'brusque', 'caxias', 'figueirense', 'floresta',
  'guarani', 'ituano', 'maranhao', 'paysandu', 'voltaredonda', 'ypirangars',
  'uberlandia', 'asa', 'abc', 'gama', 'nacionalam', 'goiatuba',
]);
const SERIE_D_IDS = new Set([
  'confianca', 'itabaiana', 'americarn', 'brasilpelotas', 'brasiliense', 'campinense',
  'csa', 'ferroviario', 'joinville', 'manaus', 'noroeste', 'portuguesa',
  'portuguesarj', 'retro', 'riverpi', 'santoandre', 'tombense', 'treze',
  'veloclube', 'xvpiracicaba',
]);

function resolveNationalDivision(id: string): Club['nationalDivision'] {
  if (SERIE_A_IDS.has(id)) return 'A';
  if (SERIE_B_IDS.has(id)) return 'B';
  if (SERIE_C_IDS.has(id)) return 'C';
  if (SERIE_D_IDS.has(id)) return 'D';
  return 'sem_divisao';
}

function buildClubKitUrl(raw: RawClubDef, kit: 'home' | 'away'): string {
  const c = resolveClubKitColors(raw.id, raw.colors, kit);
  const params = new URLSearchParams({
    id: raw.id,
    kit,
    short: raw.shortName,
    p: c.primary,
    s: c.secondary,
    a: c.accent,
    sh: c.shorts,
    so: c.socks,
    pat: c.pattern,
  });
  return `/api/media/club-kit-image?${params.toString()}`;
}

function buildClubCrestUrl(raw: RawClubDef): string {
  const params = new URLSearchParams({
    id: raw.id,
    name: raw.name,
    short: raw.shortName,
    p: raw.colors.primary,
    s: raw.colors.secondary,
    a: raw.colors.accent,
  });
  return `/api/media/club-crest-image?${params.toString()}`;
}

function buildClub(raw: RawClubDef): Club {
  const att = Math.min(90, raw.ovr + ((hashString(raw.id + 'a') % 5) - 2));
  const mid = Math.min(90, raw.ovr + ((hashString(raw.id + 'm') % 5) - 2));
  const def = Math.min(90, raw.ovr + ((hashString(raw.id + 'd') % 5) - 2));
  const natDiv = resolveNationalDivision(raw.id);
  const coords = resolveBrazilClubCoords(raw.id, raw.state, raw.city);
  return {
    id: raw.id,
    name: raw.name,
    shortName: raw.shortName,
    state: raw.state,
    city: raw.city,
    countryCode: 'BRA',
    countryName: 'Brasil',
    continent: 'América do Sul',
    leagueName:
      natDiv === 'sem_divisao'
        ? 'Copa Sem Divisão · Brasil'
        : `Brasileirão Série ${natDiv}`,
    lat: coords.lat,
    lng: coords.lng,
    isWorldClub: false,
    stadium: raw.stadium,
    capacity: raw.capacity,
    colors: raw.colors,
    shieldShape: raw.shieldShape,
    nationalDivision: natDiv,
    stateDivision: raw.stateDivision ?? 1,
    crestUrl: buildClubCrestUrl(raw),
    kitHomeUrl: buildClubKitUrl(raw, 'home'),
    kitAwayUrl: buildClubKitUrl(raw, 'away'),
    rating: { att, mid, def, ovr: raw.ovr },
    squad: generateSquad(raw.id, raw.ovr, raw.stars),
  };
}

const RAW_CLUBS: RawClubDef[] = [
  // ==================== SÃO PAULO (SP) ====================
  {
    id: 'palmeiras', name: 'SE Palmeiras', shortName: 'PAL', state: 'SP', city: 'São Paulo',
    stadium: 'Allianz Parque', capacity: 43713, shieldShape: 'circle', ovr: 84,
    colors: { primary: '#006437', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#006437', pattern: 'solid', gkColor: '#1b365d' },
    stars: {
      1: 'Carlos Miguel', 2: 'Agustín Giay', 3: 'Gustavo Gómez', 4: 'Murilo', 6: 'Joaquín Piquerez',
      5: 'Marlon Freitas', 8: 'Andreas Pereira', 10: 'Raphael Veiga', 7: 'Maurício', 11: 'Felipe Anderson', 9: 'Vitor Roque',
    },
  },
  {
    id: 'flamengo', name: 'CR Flamengo', shortName: 'FLA', state: 'RJ', city: 'Rio de Janeiro',
    stadium: 'Maracanã', capacity: 78838, shieldShape: 'shield', ovr: 85,
    colors: { primary: '#c5161d', secondary: '#111111', accent: '#ffffff', shorts: '#ffffff', socks: '#c5161d', pattern: 'hoops', gkColor: '#d9a404' },
    stars: {
      1: 'Agustín Rossi', 2: 'Emerson Royal', 3: 'Léo Ortiz', 4: 'Léo Pereira', 6: 'Alex Sandro',
      5: 'Erick Pulgar', 8: 'Jorginho', 10: 'Giorgian De Arrascaeta', 7: 'Gonzalo Plata', 11: 'Samuel Lino', 9: 'Pedro',
    },
  },
  {
    id: 'saopaulo', name: 'São Paulo FC', shortName: 'SAO', state: 'SP', city: 'São Paulo',
    stadium: 'MorumBIS', capacity: 66795, shieldShape: 'classic', ovr: 82,
    colors: { primary: '#ffffff', secondary: '#d40000', accent: '#111111', shorts: '#ffffff', socks: '#ffffff', pattern: 'band', gkColor: '#1e293b' },
    stars: {
      1: 'Rafael', 2: 'Cédric Soares', 3: 'Robert Arboleda', 4: 'Alan Franco', 6: 'Wendell',
      5: 'Pablo Maia', 8: 'Marcos Antônio', 10: 'Luciano', 7: 'Lucas Moura', 11: 'Ferreira', 9: 'Jonathan Calleri',
    },
  },
  {
    id: 'corinthians', name: 'SC Corinthians', shortName: 'COR', state: 'SP', city: 'São Paulo',
    stadium: 'Neo Química Arena', capacity: 48905, shieldShape: 'crest', ovr: 81,
    colors: { primary: '#f5f5f5', secondary: '#111111', accent: '#d4af37', shorts: '#111111', socks: '#f5f5f5', pattern: 'solid', gkColor: '#0f766e' },
    stars: {
      1: 'Hugo Souza', 2: 'Matheuzinho', 3: 'André Ramalho', 4: 'Gabriel Paulista', 6: 'Matheus Bidu',
      5: 'Raniele', 8: 'Breno Bidon', 10: 'Rodrigo Garro', 7: 'Kaio César', 11: 'Memphis Depay', 9: 'Yuri Alberto',
    },
  },
  {
    id: 'santos', name: 'Santos FC', shortName: 'SAN', state: 'SP', city: 'Santos',
    stadium: 'Vila Belmiro', capacity: 16068, shieldShape: 'classic', ovr: 80,
    colors: { primary: '#ffffff', secondary: '#121212', accent: '#d4af37', shorts: '#ffffff', socks: '#ffffff', pattern: 'solid', gkColor: '#2563eb' },
    stars: {
      1: 'Gabriel Brazão', 2: 'Rodinei', 3: 'Lucas Veríssimo', 4: 'Luan Peres', 6: 'Gonzalo Escobar',
      5: 'Willian Arão', 8: 'Gabriel Bontempo', 10: 'Neymar', 7: 'Philippe Coutinho', 11: 'Everton Cebolinha', 9: 'Gabriel Barbosa',
    },
  },
  {
    id: 'bragantino', name: 'RB Bragantino', shortName: 'RBB', state: 'SP', city: 'Bragança Paulista',
    stadium: 'Nabi Abi Chedid', capacity: 15010, shieldShape: 'shield', ovr: 78,
    colors: { primary: '#f8fafc', secondary: '#db0a40', accent: '#001e4d', shorts: '#db0a40', socks: '#f8fafc', pattern: 'solid', gkColor: '#0f172a' },
    stars: {
      1: 'Cleiton', 2: 'Nathan Mendes', 3: 'Pedro Henrique', 4: 'Eduardo Santos', 6: 'Juninho Capixaba',
      5: 'Jadsom', 8: 'Eric Ramires', 10: 'Lucas Evangelista', 7: 'Helinho', 11: 'Henry Mosquera', 9: 'Eduardo Sasha',
    },
  },
  {
    id: 'mirassol', name: 'Mirassol FC', shortName: 'MIR', state: 'SP', city: 'Mirassol',
    stadium: 'Maião', capacity: 15000, shieldShape: 'shield', ovr: 76,
    colors: { primary: '#facc15', secondary: '#15803d', accent: '#ffffff', shorts: '#15803d', socks: '#facc15', pattern: 'solid', gkColor: '#1e3a8a' },
    stars: {
      1: 'Alex Muralha', 2: 'Lucas Ramon', 3: 'Luiz Otávio', 4: 'João Victor', 6: 'Zeca',
      5: 'Neto Moura', 8: 'Danielzinho', 10: 'Gabriel Santana', 7: 'Negueba', 11: 'Fernandinho', 9: 'Dellatorre',
    },
  },
  {
    id: 'novorizontino', name: 'Novorizontino', shortName: 'NOV', state: 'SP', city: 'Novo Horizonte',
    stadium: 'Jorjão', capacity: 12398, shieldShape: 'classic', ovr: 74,
    colors: { primary: '#facc15', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#facc15', pattern: 'hoops', gkColor: '#047857' },
  },
  {
    id: 'pontepreta', name: 'Ponte Preta', shortName: 'PON', state: 'SP', city: 'Campinas',
    stadium: 'Moisés Lucarelli', capacity: 19728, shieldShape: 'shield', ovr: 73,
    colors: { primary: '#ffffff', secondary: '#111111', accent: '#71717a', shorts: '#111111', socks: '#ffffff', pattern: 'sash', gkColor: '#b91c1c' },
  },
  {
    id: 'guarani', name: 'Guarani FC', shortName: 'GUA', state: 'SP', city: 'Campinas',
    stadium: 'Brinco de Ouro', capacity: 29130, shieldShape: 'circle', ovr: 73,
    colors: { primary: '#007a3d', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#007a3d', pattern: 'solid', gkColor: '#1e293b' },
  },
  {
    id: 'ituano', name: 'Ituano FC', shortName: 'ITU', state: 'SP', city: 'Itu',
    stadium: 'Novelli Júnior', capacity: 18560, shieldShape: 'shield', ovr: 71,
    colors: { primary: '#dc2626', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#dc2626', pattern: 'hoops', gkColor: '#1d4ed8' },
  },
  {
    id: 'portuguesa', name: 'Portuguesa', shortName: 'LUS', state: 'SP', city: 'São Paulo',
    stadium: 'Canindé', capacity: 21004, shieldShape: 'crest', ovr: 71,
    colors: { primary: '#b91c1c', secondary: '#15803d', accent: '#ffffff', shorts: '#ffffff', socks: '#15803d', pattern: 'hoops', gkColor: '#0f172a' },
  },
  {
    id: 'saobernardo', name: 'São Bernardo FC', shortName: 'SBE', state: 'SP', city: 'São Bernardo do Campo',
    stadium: '1º de Maio', capacity: 15159, shieldShape: 'shield', ovr: 72,
    colors: { primary: '#eab308', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#eab308', pattern: 'stripes', gkColor: '#0369a1' },
  },
  {
    id: 'botafogosp', name: 'Botafogo-SP', shortName: 'BSP', state: 'SP', city: 'Ribeirão Preto',
    stadium: 'Santa Cruz', capacity: 29292, shieldShape: 'classic', ovr: 72,
    colors: { primary: '#ffffff', secondary: '#dc2626', accent: '#111111', shorts: '#111111', socks: '#ffffff', pattern: 'stripes', gkColor: '#047857' },
  },
  {
    id: 'aguasanta', name: 'EC Água Santa', shortName: 'AGS', state: 'SP', city: 'Diadema',
    stadium: 'Distrital do Inamar', capacity: 10000, shieldShape: 'shield', ovr: 70,
    colors: { primary: '#0284c7', secondary: '#ffffff', accent: '#0f172a', shorts: '#ffffff', socks: '#0284c7', pattern: 'solid', gkColor: '#b91c1c' },
  },
  {
    id: 'interlimeira', name: 'Inter de Limeira', shortName: 'INL', state: 'SP', city: 'Limeira',
    stadium: 'Limeirão', capacity: 18000, shieldShape: 'shield', ovr: 69,
    colors: { primary: '#ffffff', secondary: '#111111', accent: '#71717a', shorts: '#111111', socks: '#ffffff', pattern: 'stripes', gkColor: '#0f766e' },
  },
  {
    id: 'ferroviariasp', name: 'Ferroviária', shortName: 'FER', state: 'SP', city: 'Araraquara',
    stadium: 'Fonte Luminosa', capacity: 20950, shieldShape: 'shield', ovr: 72,
    colors: { primary: '#7f1d1d', secondary: '#ffffff', accent: '#d4af37', shorts: '#7f1d1d', socks: '#ffffff', pattern: 'solid', gkColor: '#0284c7' },
  },
  {
    id: 'noroeste', name: 'EC Noroeste', shortName: 'NOR', state: 'SP', city: 'Bauru',
    stadium: 'Alfredo de Castilho', capacity: 18866, shieldShape: 'classic', ovr: 69,
    colors: { primary: '#dc2626', secondary: '#ffffff', accent: '#111111', shorts: '#ffffff', socks: '#dc2626', pattern: 'solid', gkColor: '#047857' },
  },
  {
    id: 'veloclube', name: 'Velo Clube', shortName: 'VEL', state: 'SP', city: 'Rio Claro',
    stadium: 'Benitão', capacity: 10000, shieldShape: 'shield', ovr: 68,
    colors: { primary: '#dc2626', secondary: '#15803d', accent: '#ffffff', shorts: '#ffffff', socks: '#15803d', pattern: 'stripes', gkColor: '#1e293b' },
  },

  // ==================== RIO DE JANEIRO (RJ) ====================
  {
    id: 'botafogo', name: 'Botafogo FR', shortName: 'BOT', state: 'RJ', city: 'Rio de Janeiro',
    stadium: 'Nilton Santos', capacity: 46831, shieldShape: 'shield', ovr: 83,
    colors: { primary: '#111111', secondary: '#ffffff', accent: '#d4af37', shorts: '#111111', socks: '#111111', pattern: 'stripes', gkColor: '#0369a1' },
    stars: {
      1: 'Gabriel Batista', 2: 'Vitinho', 3: 'Nahuel Ferraresi', 4: 'Alexander Barboza', 6: 'Alex Telles',
      5: 'Danilo', 8: 'Allan', 10: 'Cristian Medina', 7: 'Júnior Santos', 11: 'Matheus Martins', 9: 'Arthur Cabral',
    },
  },
  {
    id: 'fluminense', name: 'Fluminense FC', shortName: 'FLU', state: 'RJ', city: 'Rio de Janeiro',
    stadium: 'Maracanã', capacity: 78838, shieldShape: 'classic', ovr: 82,
    colors: { primary: '#7f1d1d', secondary: '#15803d', accent: '#ffffff', shorts: '#ffffff', socks: '#7f1d1d', pattern: 'stripes', gkColor: '#0284c7' },
    stars: {
      1: 'Fábio', 2: 'Samuel Xavier', 3: 'Thiago Silva', 4: 'Ignácio', 6: 'Renê',
      5: 'Facundo Bernal', 8: 'Matheus Martinelli', 10: 'Paulo Henrique Ganso', 7: 'Keno', 11: 'Agustín Canobbio', 9: 'Germán Cano',
    },
  },
  {
    id: 'vasco', name: 'CR Vasco da Gama', shortName: 'VAS', state: 'RJ', city: 'Rio de Janeiro',
    stadium: 'São Januário', capacity: 21880, shieldShape: 'crest', ovr: 79,
    colors: { primary: '#111111', secondary: '#ffffff', accent: '#d4af37', shorts: '#111111', socks: '#111111', pattern: 'sash', gkColor: '#047857' },
    stars: {
      1: 'Léo Jardim', 2: 'Paulo Henrique', 3: 'João Victor', 4: 'Lucas Freitas', 6: 'Lucas Piton',
      5: 'Hugo Moura', 8: 'Jair', 10: 'Dimitri Payet', 7: 'David', 11: 'Nuno Moreira', 9: 'Pablo Vegetti',
    },
  },
  {
    id: 'voltaredonda', name: 'Volta Redonda FC', shortName: 'VRE', state: 'RJ', city: 'Volta Redonda',
    stadium: 'Raulino de Oliveira', capacity: 20255, shieldShape: 'shield', ovr: 73,
    colors: { primary: '#facc15', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#facc15', pattern: 'hoops', gkColor: '#1d4ed8' },
  },
  {
    id: 'novaiguacu', name: 'Nova Iguaçu FC', shortName: 'NIG', state: 'RJ', city: 'Nova Iguaçu',
    stadium: 'Laranjão', capacity: 1810, shieldShape: 'shield', ovr: 71,
    colors: { primary: '#ea580c', secondary: '#ffffff', accent: '#111111', shorts: '#111111', socks: '#ea580c', pattern: 'solid', gkColor: '#0f766e' },
  },
  {
    id: 'bangu', name: 'Bangu AC', shortName: 'BAN', state: 'RJ', city: 'Rio de Janeiro',
    stadium: 'Moça Bonita', capacity: 9024, shieldShape: 'crest', ovr: 68,
    colors: { primary: '#dc2626', secondary: '#ffffff', accent: '#111111', shorts: '#ffffff', socks: '#dc2626', pattern: 'stripes', gkColor: '#1e293b' },
  },
  {
    id: 'madureira', name: 'Madureira EC', shortName: 'MAD', state: 'RJ', city: 'Rio de Janeiro',
    stadium: 'Conselheiro Galvão', capacity: 5014, shieldShape: 'shield', ovr: 68,
    colors: { primary: '#7f1d1d', secondary: '#facc15', accent: '#0284c7', shorts: '#ffffff', socks: '#7f1d1d', pattern: 'solid', gkColor: '#0f172a' },
  },
  {
    id: 'boavista', name: 'Boavista SC', shortName: 'BOA', state: 'RJ', city: 'Saquarema',
    stadium: 'Elcyr Resende', capacity: 6000, shieldShape: 'circle', ovr: 69,
    colors: { primary: '#16a34a', secondary: '#ffffff', accent: '#111111', shorts: '#ffffff', socks: '#16a34a', pattern: 'hoops', gkColor: '#b91c1c' },
  },
  {
    id: 'portuguesarj', name: 'Portuguesa-RJ', shortName: 'PRJ', state: 'RJ', city: 'Rio de Janeiro',
    stadium: 'Luso-Brasileiro', capacity: 5044, shieldShape: 'shield', ovr: 70,
    colors: { primary: '#b91c1c', secondary: '#15803d', accent: '#ffffff', shorts: '#ffffff', socks: '#b91c1c', pattern: 'half', gkColor: '#0369a1' },
  },
  {
    id: 'sampaiorj', name: 'Sampaio Corrêa-RJ', shortName: 'SCR', state: 'RJ', city: 'Saquarema',
    stadium: 'Lourival Gomes', capacity: 4500, shieldShape: 'shield', ovr: 67,
    colors: { primary: '#0284c7', secondary: '#facc15', accent: '#ffffff', shorts: '#0284c7', socks: '#facc15', pattern: 'solid', gkColor: '#1e293b' },
  },

  // ==================== MINAS GERAIS (MG) ====================
  {
    id: 'atleticomg', name: 'Atlético Mineiro', shortName: 'CAM', state: 'MG', city: 'Belo Horizonte',
    stadium: 'Arena MRV', capacity: 46000, shieldShape: 'shield', ovr: 82,
    colors: { primary: '#111111', secondary: '#ffffff', accent: '#d4af37', shorts: '#111111', socks: '#111111', pattern: 'stripes', gkColor: '#047857' },
    stars: {
      1: 'Everson', 2: 'Angelo Preciado', 3: 'Lyanco', 4: 'Junior Alonso', 6: 'Renan Lodi',
      5: 'Alan Franco', 8: 'Maycon', 10: 'Gustavo Scarpa', 7: 'Hulk', 11: 'Dudu', 9: 'Tomás Cuello',
    },
  },
  {
    id: 'cruzeiro', name: 'Cruzeiro EC', shortName: 'CRU', state: 'MG', city: 'Belo Horizonte',
    stadium: 'Mineirão', capacity: 61927, shieldShape: 'circle', ovr: 82,
    colors: { primary: '#003a9b', secondary: '#ffffff', accent: '#93c5fd', shorts: '#ffffff', socks: '#003a9b', pattern: 'solid', gkColor: '#ca8a04' },
    stars: {
      1: 'Cássio', 2: 'William', 3: 'Fabrício Bruno', 4: 'Lucas Villalba', 6: 'Kaiki Bruno',
      5: 'Lucas Romero', 8: 'Gerson', 10: 'Matheus Pereira', 7: 'Matheus Henrique', 11: 'Bruno Rodrigues', 9: 'Kaio Jorge',
    },
  },
  {
    id: 'americamg', name: 'América Mineiro', shortName: 'AME', state: 'MG', city: 'Belo Horizonte',
    stadium: 'Independência', capacity: 23018, shieldShape: 'shield', ovr: 76,
    colors: { primary: '#006b3f', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#006b3f', pattern: 'stripes', gkColor: '#dc2626' },
  },
  {
    id: 'tombense', name: 'Tombense FC', shortName: 'TOM', state: 'MG', city: 'Tombos',
    stadium: 'Almeidão', capacity: 6555, shieldShape: 'shield', ovr: 71,
    colors: { primary: '#dc2626', secondary: '#ffffff', accent: '#111111', shorts: '#dc2626', socks: '#ffffff', pattern: 'stripes', gkColor: '#0369a1' },
  },
  {
    id: 'athleticmg', name: 'Athletic Club', shortName: 'ATH', state: 'MG', city: 'São João del-Rei',
    stadium: 'Joaquim Portugal', capacity: 6000, shieldShape: 'shield', ovr: 72,
    colors: { primary: '#111111', secondary: '#ffffff', accent: '#d4af37', shorts: '#111111', socks: '#111111', pattern: 'stripes', gkColor: '#b91c1c' },
  },
  {
    id: 'pousoalegre', name: 'Pouso Alegre FC', shortName: 'POU', state: 'MG', city: 'Pouso Alegre',
    stadium: 'Manduzão', capacity: 26000, shieldShape: 'shield', ovr: 68,
    colors: { primary: '#b91c1c', secondary: '#ffffff', accent: '#111111', shorts: '#ffffff', socks: '#b91c1c', pattern: 'solid', gkColor: '#0f172a' },
  },
  {
    id: 'uberlandia', name: 'Uberlândia EC', shortName: 'UBE', state: 'MG', city: 'Uberlândia',
    stadium: 'Parque do Sabiá', capacity: 53350, shieldShape: 'circle', ovr: 68,
    colors: { primary: '#15803d', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#15803d', pattern: 'solid', gkColor: '#1e3a8a' },
  },
  {
    id: 'villanovamg', name: 'Villa Nova-MG', shortName: 'VIL', state: 'MG', city: 'Nova Lima',
    stadium: 'Castor Cifuentes', capacity: 5160, shieldShape: 'shield', ovr: 67,
    colors: { primary: '#dc2626', secondary: '#ffffff', accent: '#111111', shorts: '#ffffff', socks: '#dc2626', pattern: 'hoops', gkColor: '#047857' },
  },

  // ==================== RIO GRANDE DO SUL (RS) ====================
  {
    id: 'internacional', name: 'SC Internacional', shortName: 'INT', state: 'RS', city: 'Porto Alegre',
    stadium: 'Beira-Rio', capacity: 50842, shieldShape: 'circle', ovr: 82,
    colors: { primary: '#cc0000', secondary: '#ffffff', accent: '#fca5a5', shorts: '#ffffff', socks: '#cc0000', pattern: 'solid', gkColor: '#0f172a' },
    stars: {
      1: 'Sergio Rochet', 2: 'Braian Aguirre', 3: 'Vitão', 4: 'Gabriel Mercado', 6: 'Alexandro Bernabei',
      5: 'Fernando', 8: 'Thiago Maia', 10: 'Alan Patrick', 7: 'Wesley', 11: 'Wanderson', 9: 'Rafael Borré',
    },
  },
  {
    id: 'gremio', name: 'Grêmio FBPA', shortName: 'GRE', state: 'RS', city: 'Porto Alegre',
    stadium: 'Arena do Grêmio', capacity: 55662, shieldShape: 'circle', ovr: 81,
    colors: { primary: '#0d80bf', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#ffffff', pattern: 'stripes', gkColor: '#ca8a04' },
    stars: {
      1: 'Agustín Marchesín', 2: 'João Pedro', 3: 'Jemerson', 4: 'Walter Kannemann', 6: 'Lucas Esteves',
      5: 'Mathías Villasanti', 8: 'Pepê', 10: 'Franco Cristaldo', 7: 'Cristian Pavón', 11: 'Yeferson Soteldo', 9: 'Martin Braithwaite',
    },
  },
  {
    id: 'juventude', name: 'EC Juventude', shortName: 'JUV', state: 'RS', city: 'Caxias do Sul',
    stadium: 'Alfredo Jaconi', capacity: 19924, shieldShape: 'circle', ovr: 76,
    colors: { primary: '#16a34a', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#16a34a', pattern: 'stripes', gkColor: '#1e293b' },
    stars: {
      1: 'Gabriel Vasconcelos', 2: 'João Lucas', 3: 'Danilo Boza', 4: 'Zé Marcos', 6: 'Alan Ruschel',
      5: 'Ronaldo', 8: 'Jadson', 10: 'Nenê', 7: 'Lucas Barbosa', 11: 'Erick Farias', 9: 'Gilberto',
    },
  },
  {
    id: 'caxias', name: 'SER Caxias', shortName: 'CAX', state: 'RS', city: 'Caxias do Sul',
    stadium: 'Centenário', capacity: 22132, shieldShape: 'shield', ovr: 71,
    colors: { primary: '#7f1d1d', secondary: '#0284c7', accent: '#ffffff', shorts: '#7f1d1d', socks: '#ffffff', pattern: 'solid', gkColor: '#047857' },
  },
  {
    id: 'ypirangars', name: 'Ypiranga-RS', shortName: 'YPI', state: 'RS', city: 'Erechim',
    stadium: 'Colosso da Lagoa', capacity: 22000, shieldShape: 'shield', ovr: 70,
    colors: { primary: '#facc15', secondary: '#15803d', accent: '#ffffff', shorts: '#15803d', socks: '#facc15', pattern: 'solid', gkColor: '#1e3a8a' },
  },
  {
    id: 'brasilpelotas', name: 'Brasil de Pelotas', shortName: 'GEB', state: 'RS', city: 'Pelotas',
    stadium: 'Bento Freitas', capacity: 12314, shieldShape: 'shield', ovr: 69,
    colors: { primary: '#dc2626', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#dc2626', pattern: 'solid', gkColor: '#0f766e' },
  },
  {
    id: 'saojosers', name: 'São José-RS', shortName: 'SJO', state: 'RS', city: 'Porto Alegre',
    stadium: 'Passo d’Areia', capacity: 10646, shieldShape: 'shield', ovr: 68,
    colors: { primary: '#1d4ed8', secondary: '#ffffff', accent: '#93c5fd', shorts: '#ffffff', socks: '#1d4ed8', pattern: 'solid', gkColor: '#b91c1c' },
  },
  {
    id: 'novohamburgo', name: 'EC Novo Hamburgo', shortName: 'NHA', state: 'RS', city: 'Novo Hamburgo',
    stadium: 'Estádio do Vale', capacity: 5196, shieldShape: 'shield', ovr: 67,
    colors: { primary: '#0284c7', secondary: '#ffffff', accent: '#0f172a', shorts: '#ffffff', socks: '#0284c7', pattern: 'solid', gkColor: '#ca8a04' },
  },

  // ==================== BAHIA (BA) ====================
  {
    id: 'bahia', name: 'EC Bahia', shortName: 'BAH', state: 'BA', city: 'Salvador',
    stadium: 'Casa de Apostas Arena Fonte Nova', capacity: 47915, shieldShape: 'circle', ovr: 81,
    colors: { primary: '#0047a0', secondary: '#e11d48', accent: '#ffffff', shorts: '#ffffff', socks: '#0047a0', pattern: 'stripes', gkColor: '#ca8a04' },
    stars: {
      1: 'Marcos Felipe', 2: 'Santiago Arias', 3: 'Kanu', 4: 'Gabriel Xavier', 6: 'Luciano Juba',
      5: 'Caio Alexandre', 8: 'Jean Lucas', 10: 'Éverton Ribeiro', 7: 'Cauly', 11: 'Thaciano', 9: 'Everaldo',
    },
  },
  {
    id: 'vitoria', name: 'EC Vitória', shortName: 'VIT', state: 'BA', city: 'Salvador',
    stadium: 'Barradão', capacity: 30793, shieldShape: 'shield', ovr: 77,
    colors: { primary: '#dc2626', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#dc2626', pattern: 'hoops', gkColor: '#0284c7' },
    stars: {
      1: 'Lucas Arcanjo', 2: 'Raúl Cáceres', 3: 'Neris', 4: 'Wagner Leonardo', 6: 'Lucas Esteves',
      5: 'Willian Oliveira', 8: 'Filipe Machado', 10: 'Matheuzinho', 7: 'Carlos Eduardo', 11: 'Janderson', 9: 'Alerrandro',
    },
  },
  {
    id: 'jacuipense', name: 'EC Jacuipense', shortName: 'JAC', state: 'BA', city: 'Riachão do Jacuípe',
    stadium: 'Valfredão', capacity: 5000, shieldShape: 'shield', ovr: 68,
    colors: { primary: '#7f1d1d', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#7f1d1d', pattern: 'solid', gkColor: '#047857' },
  },
  {
    id: 'juazeirense', name: 'SD Juazeirense', shortName: 'JUA', state: 'BA', city: 'Juazeiro',
    stadium: 'Adauto Moraes', capacity: 8000, shieldShape: 'shield', ovr: 67,
    colors: { primary: '#facc15', secondary: '#111111', accent: '#15803d', shorts: '#111111', socks: '#facc15', pattern: 'solid', gkColor: '#1d4ed8' },
  },
  {
    id: 'bahiadefeira', name: 'Bahia de Feira', shortName: 'BDF', state: 'BA', city: 'Feira de Santana',
    stadium: 'Arena Cajueiro', capacity: 7000, shieldShape: 'shield', ovr: 67,
    colors: { primary: '#facc15', secondary: '#1d4ed8', accent: '#ffffff', shorts: '#1d4ed8', socks: '#facc15', pattern: 'solid', gkColor: '#0f172a' },
  },
  {
    id: 'alagoinhas', name: 'Atlético Alagoinhas', shortName: 'AAL', state: 'BA', city: 'Alagoinhas',
    stadium: 'Carneirão', capacity: 16000, shieldShape: 'shield', ovr: 67,
    colors: { primary: '#2563eb', secondary: '#dc2626', accent: '#ffffff', shorts: '#2563eb', socks: '#ffffff', pattern: 'stripes', gkColor: '#047857' },
  },

  // ==================== PARANÁ (PR) ====================
  {
    id: 'athleticopr', name: 'Athletico-PR', shortName: 'CAP', state: 'PR', city: 'Curitiba',
    stadium: 'Ligga Arena', capacity: 42372, shieldShape: 'diamond', ovr: 80,
    colors: { primary: '#c8102e', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#c8102e', pattern: 'sash', gkColor: '#0284c7' },
    stars: {
      1: 'Mycael', 2: 'Madson', 3: 'Kaique Rocha', 4: 'Mateo Gamarra', 6: 'Lucas Esquivel',
      5: 'Fernandinho', 8: 'Erick', 10: 'Bruno Zapelli', 7: 'Nikão', 11: 'Agustín Canobbio', 9: 'Kevin Viveros',
    },
  },
  {
    id: 'coritiba', name: 'Coritiba FC', shortName: 'CFC', state: 'PR', city: 'Curitiba',
    stadium: 'Couto Pereira', capacity: 40502, shieldShape: 'circle', ovr: 77,
    colors: { primary: '#ffffff', secondary: '#006633', accent: '#d4af37', shorts: '#ffffff', socks: '#006633', pattern: 'band', gkColor: '#1e293b' },
    stars: {
      1: 'Pedro Morisco', 2: 'Natanael', 3: 'Marcelo Benevenuto', 4: 'Bruno Melo', 6: 'Rodrigo Gelado',
      5: 'Sebastián Gómez', 8: 'Vini Paulista', 10: 'Josué', 7: 'Lucas Ronier', 11: 'Matheus Frizzo', 9: 'Robson',
    },
  },
  {
    id: 'operariopr', name: 'Operário-PR', shortName: 'OPE', state: 'PR', city: 'Ponta Grossa',
    stadium: 'Germano Krüger', capacity: 10632, shieldShape: 'shield', ovr: 74,
    colors: { primary: '#111111', secondary: '#ffffff', accent: '#94a3b8', shorts: '#111111', socks: '#ffffff', pattern: 'stripes', gkColor: '#b91c1c' },
  },
  {
    id: 'londrina', name: 'Londrina EC', shortName: 'LEC', state: 'PR', city: 'Londrina',
    stadium: 'Estádio do Café', capacity: 31000, shieldShape: 'shield', ovr: 71,
    colors: { primary: '#38bdf8', secondary: '#ffffff', accent: '#0369a1', shorts: '#ffffff', socks: '#38bdf8', pattern: 'stripes', gkColor: '#0f172a' },
  },
  {
    id: 'maringa', name: 'Maringá FC', shortName: 'MFC', state: 'PR', city: 'Maringá',
    stadium: 'Willie Davids', capacity: 21000, shieldShape: 'shield', ovr: 71,
    colors: { primary: '#15803d', secondary: '#ffffff', accent: '#111111', shorts: '#111111', socks: '#15803d', pattern: 'stripes', gkColor: '#ca8a04' },
  },
  {
    id: 'cascavel', name: 'FC Cascavel', shortName: 'CAS', state: 'PR', city: 'Cascavel',
    stadium: 'Olímpico Regional', capacity: 28125, shieldShape: 'shield', ovr: 68,
    colors: { primary: '#facc15', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#facc15', pattern: 'solid', gkColor: '#1d4ed8' },
  },

  // ==================== SANTA CATARINA (SC) ====================
  {
    id: 'criciuma', name: 'Criciúma EC', shortName: 'CRI', state: 'SC', city: 'Criciúma',
    stadium: 'Heriberto Hülse', capacity: 19225, shieldShape: 'shield', ovr: 76,
    colors: { primary: '#facc15', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#facc15', pattern: 'hoops', gkColor: '#0284c7' },
    stars: { 1: 'Gustavo', 3: 'Rodrigo', 8: 'Fellipe Mateus', 10: 'Matheusinho', 7: 'Bolasie', 9: 'Arthur Caíke' },
  },
  {
    id: 'avai', name: 'Avaí FC', shortName: 'AVA', state: 'SC', city: 'Florianópolis',
    stadium: 'Ressacada', capacity: 17800, shieldShape: 'shield', ovr: 74,
    colors: { primary: '#0055a4', secondary: '#ffffff', accent: '#93c5fd', shorts: '#0055a4', socks: '#ffffff', pattern: 'stripes', gkColor: '#ca8a04' },
    stars: { 1: 'César Augusto', 10: 'Giovanni', 7: 'Hygor', 9: 'Vágner Love' },
  },
  {
    id: 'chapecoense', name: 'Chapecoense', shortName: 'CHA', state: 'SC', city: 'Chapecó',
    stadium: 'Arena Condá', capacity: 20089, shieldShape: 'circle', ovr: 75,
    colors: { primary: '#007a33', secondary: '#ffffff', accent: '#d4af37', shorts: '#007a33', socks: '#ffffff', pattern: 'solid', gkColor: '#1e293b' },
    stars: {
      1: 'Léo Vieira', 2: 'Marcelinho', 3: 'Bruno Leonardo', 4: 'Eduardo Doma', 6: 'Mancha',
      5: 'Auremir', 8: 'Tárik', 10: 'Giovanni Augusto', 7: 'Marcinho', 11: 'Ítalo', 9: 'Mário Sérgio',
    },
  },
  {
    id: 'figueirense', name: 'Figueirense FC', shortName: 'FIG', state: 'SC', city: 'Florianópolis',
    stadium: 'Orlando Scarpelli', capacity: 19584, shieldShape: 'shield', ovr: 71,
    colors: { primary: '#111111', secondary: '#ffffff', accent: '#94a3b8', shorts: '#111111', socks: '#ffffff', pattern: 'stripes', gkColor: '#b91c1c' },
  },
  {
    id: 'brusque', name: 'Brusque FC', shortName: 'BRU', state: 'SC', city: 'Brusque',
    stadium: 'Augusto Bauer', capacity: 5000, shieldShape: 'shield', ovr: 71,
    colors: { primary: '#facc15', secondary: '#dc2626', accent: '#15803d', shorts: '#dc2626', socks: '#facc15', pattern: 'solid', gkColor: '#0369a1' },
  },
  {
    id: 'joinville', name: 'Joinville EC', shortName: 'JEC', state: 'SC', city: 'Joinville',
    stadium: 'Arena Joinville', capacity: 22400, shieldShape: 'shield', ovr: 69,
    colors: { primary: '#dc2626', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#dc2626', pattern: 'hoops', gkColor: '#047857' },
  },
  {
    id: 'barrasc', name: 'Barra FC', shortName: 'BAR', state: 'SC', city: 'Balneário Camboriú',
    stadium: 'Arena Barra FC', capacity: 5500, shieldShape: 'shield', ovr: 70,
    colors: { primary: '#0284c7', secondary: '#ffffff', accent: '#1e3a8a', shorts: '#0284c7', socks: '#ffffff', pattern: 'solid', gkColor: '#ca8a04' },
  },

  // ==================== PERNAMBUCO (PE) ====================
  {
    id: 'sport', name: 'Sport Recife', shortName: 'SPT', state: 'PE', city: 'Recife',
    stadium: 'Ilha do Retiro', capacity: 32983, shieldShape: 'crest', ovr: 77,
    colors: { primary: '#d9001b', secondary: '#111111', accent: '#facc15', shorts: '#111111', socks: '#d9001b', pattern: 'hoops', gkColor: '#0369a1' },
    stars: {
      1: 'Caíque França', 2: 'Matheus Alexandre', 3: 'Rafael Thyere', 4: 'Chico', 6: 'Igor Cariús',
      5: 'Fabricio Domínguez', 8: 'Sérgio Oliveira', 10: 'Lucas Lima', 7: 'Chrystian Barletta', 11: 'Lenny Lobato', 9: 'Pablo',
    },
  },
  {
    id: 'nautico', name: 'Clube Náutico', shortName: 'NAU', state: 'PE', city: 'Recife',
    stadium: 'Aflitos', capacity: 22856, shieldShape: 'shield', ovr: 72,
    colors: { primary: '#dc2626', secondary: '#ffffff', accent: '#991b1b', shorts: '#ffffff', socks: '#dc2626', pattern: 'stripes', gkColor: '#0f172a' },
  },
  {
    id: 'santacruz', name: 'Santa Cruz FC', shortName: 'STA', state: 'PE', city: 'Recife',
    stadium: 'Arruda', capacity: 60044, shieldShape: 'shield', ovr: 71,
    colors: { primary: '#111111', secondary: '#dc2626', accent: '#ffffff', shorts: '#111111', socks: '#dc2626', pattern: 'hoops', gkColor: '#047857' },
  },
  {
    id: 'retro', name: 'Retrô FC', shortName: 'RET', state: 'PE', city: 'Camaragibe',
    stadium: 'Arena de Pernambuco', capacity: 45440, shieldShape: 'diamond', ovr: 70,
    colors: { primary: '#1e3a8a', secondary: '#facc15', accent: '#ffffff', shorts: '#1e3a8a', socks: '#facc15', pattern: 'solid', gkColor: '#b91c1c' },
  },
  {
    id: 'petrolina', name: 'Petrolina SFC', shortName: 'PET', state: 'PE', city: 'Petrolina',
    stadium: 'Paulo Coelho', capacity: 5000, shieldShape: 'shield', ovr: 65,
    colors: { primary: '#dc2626', secondary: '#15803d', accent: '#ffffff', shorts: '#15803d', socks: '#dc2626', pattern: 'solid', gkColor: '#1e293b' },
  },
  {
    id: 'centralpe', name: 'Central SC', shortName: 'CEN', state: 'PE', city: 'Caruaru',
    stadium: 'Lacerdão', capacity: 19478, shieldShape: 'shield', ovr: 66,
    colors: { primary: '#111111', secondary: '#ffffff', accent: '#94a3b8', shorts: '#111111', socks: '#ffffff', pattern: 'stripes', gkColor: '#b91c1c' },
  },

  // ==================== CEARÁ (CE) ====================
  {
    id: 'fortaleza', name: 'Fortaleza EC', shortName: 'FOR', state: 'CE', city: 'Fortaleza',
    stadium: 'Arena Castelão', capacity: 63903, shieldShape: 'shield', ovr: 80,
    colors: { primary: '#1d4ed8', secondary: '#dc2626', accent: '#ffffff', shorts: '#1d4ed8', socks: '#dc2626', pattern: 'hoops', gkColor: '#0f172a' },
    stars: {
      1: 'João Ricardo', 2: 'Tinga', 3: 'Emanuel Brítez', 4: 'Titi', 6: 'Bruno Pacheco',
      5: 'Lucas Sasha', 8: 'Hércules', 10: 'Tomás Pochettino', 7: 'Moisés', 11: 'Yago Pikachu', 9: 'Juan Lucero',
    },
  },
  {
    id: 'ceara', name: 'Ceará SC', shortName: 'CEA', state: 'CE', city: 'Fortaleza',
    stadium: 'Arena Castelão', capacity: 63903, shieldShape: 'shield', ovr: 77,
    colors: { primary: '#111111', secondary: '#ffffff', accent: '#d4af37', shorts: '#111111', socks: '#ffffff', pattern: 'stripes', gkColor: '#047857' },
    stars: {
      1: 'Bruno Ferreira', 2: 'Rafael Ramos', 3: 'Matheus Felipe', 4: 'David Ricardo', 6: 'Matheus Bahia',
      5: 'Lourenço', 8: 'De Lucca', 10: 'Lucas Mugni', 7: 'Aylon', 11: 'Saulo Mineiro', 9: 'Pedro Raul',
    },
  },
  {
    id: 'ferroviario', name: 'Ferroviário AC', shortName: 'FER', state: 'CE', city: 'Fortaleza',
    stadium: 'Presidente Vargas', capacity: 20268, shieldShape: 'shield', ovr: 69,
    colors: { primary: '#dc2626', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#dc2626', pattern: 'hoops', gkColor: '#0284c7' },
  },
  {
    id: 'floresta', name: 'Floresta EC', shortName: 'FLO', state: 'CE', city: 'Fortaleza',
    stadium: 'Domingão', capacity: 10500, shieldShape: 'shield', ovr: 68,
    colors: { primary: '#15803d', secondary: '#ffffff', accent: '#facc15', shorts: '#ffffff', socks: '#15803d', pattern: 'solid', gkColor: '#1e293b' },
  },
  {
    id: 'iguatu', name: 'AD Iguatu', shortName: 'IGU', state: 'CE', city: 'Iguatu',
    stadium: 'Morenão', capacity: 3600, shieldShape: 'shield', ovr: 65,
    colors: { primary: '#0284c7', secondary: '#ffffff', accent: '#0f172a', shorts: '#0284c7', socks: '#ffffff', pattern: 'solid', gkColor: '#b91c1c' },
  },

  // ==================== GOIÁS (GO) ====================
  {
    id: 'goias', name: 'Goiás EC', shortName: 'GOI', state: 'GO', city: 'Goiânia',
    stadium: 'Serrinha', capacity: 14525, shieldShape: 'circle', ovr: 75,
    colors: { primary: '#006437', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#006437', pattern: 'solid', gkColor: '#1e293b' },
    stars: { 1: 'Tadeu', 3: 'Lucas Ribeiro', 8: 'Marcão Silva', 10: 'Thiago Galhardo', 9: 'Paulo Baya' },
  },
  {
    id: 'atleticogo', name: 'Atlético-GO', shortName: 'ACG', state: 'GO', city: 'Goiânia',
    stadium: 'Antônio Accioly', capacity: 12500, shieldShape: 'shield', ovr: 75,
    colors: { primary: '#dc2626', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#dc2626', pattern: 'hoops', gkColor: '#0284c7' },
    stars: { 1: 'Ronaldo', 6: 'Guilherme Romão', 8: 'Baralhas', 10: 'Shaylon', 9: 'Luiz Fernando' },
  },
  {
    id: 'vilanovago', name: 'Vila Nova FC', shortName: 'VNO', state: 'GO', city: 'Goiânia',
    stadium: 'OBA', capacity: 11788, shieldShape: 'shield', ovr: 74,
    colors: { primary: '#dc2626', secondary: '#ffffff', accent: '#111111', shorts: '#ffffff', socks: '#dc2626', pattern: 'solid', gkColor: '#047857' },
    stars: { 1: 'Dênis Júnior', 10: 'Alessander', 9: 'Henrique Almeida' },
  },
  {
    id: 'aparecidense', name: 'AA Aparecidense', shortName: 'APA', state: 'GO', city: 'Aparecida de Goiânia',
    stadium: 'Anníbal Batista', capacity: 4800, shieldShape: 'shield', ovr: 69,
    colors: { primary: '#1d4ed8', secondary: '#facc15', accent: '#ffffff', shorts: '#1d4ed8', socks: '#facc15', pattern: 'solid', gkColor: '#b91c1c' },
  },
  {
    id: 'anapolis', name: 'Anápolis FC', shortName: 'ANA', state: 'GO', city: 'Anápolis',
    stadium: 'Jonas Duarte', capacity: 14400, shieldShape: 'shield', ovr: 69,
    colors: { primary: '#ffffff', secondary: '#dc2626', accent: '#1d4ed8', shorts: '#ffffff', socks: '#dc2626', pattern: 'hoops', gkColor: '#0f172a' },
  },
  {
    id: 'crac', name: 'CRAC', shortName: 'CRA', state: 'GO', city: 'Catalão',
    stadium: 'Genervino da Fonseca', capacity: 8500, shieldShape: 'shield', ovr: 66,
    colors: { primary: '#0284c7', secondary: '#ffffff', accent: '#0f172a', shorts: '#ffffff', socks: '#0284c7', pattern: 'solid', gkColor: '#ca8a04' },
  },
  {
    id: 'goiatuba', name: 'Goiatuba EC', shortName: 'GOE', state: 'GO', city: 'Goiatuba',
    stadium: 'Divino Garcia Rosa', capacity: 12000, shieldShape: 'shield', ovr: 67,
    colors: { primary: '#1d4ed8', secondary: '#ffffff', accent: '#93c5fd', shorts: '#1d4ed8', socks: '#ffffff', pattern: 'solid', gkColor: '#b91c1c' },
  },

  // ==================== PARÁ (PA) ====================
  {
    id: 'paysandu', name: 'Paysandu SC', shortName: 'PAY', state: 'PA', city: 'Belém',
    stadium: 'Curuzu', capacity: 16200, shieldShape: 'crest', ovr: 74,
    colors: { primary: '#009fe3', secondary: '#ffffff', accent: '#0f172a', shorts: '#ffffff', socks: '#009fe3', pattern: 'stripes', gkColor: '#ca8a04' },
    stars: { 1: 'Matheus Nogueira', 10: 'Esli García', 9: 'Nicolas' },
  },
  {
    id: 'remo', name: 'Clube do Remo', shortName: 'REM', state: 'PA', city: 'Belém',
    stadium: 'Baenão', capacity: 13792, shieldShape: 'shield', ovr: 75,
    colors: { primary: '#0f1c3f', secondary: '#ffffff', accent: '#38bdf8', shorts: '#0f1c3f', socks: '#0f1c3f', pattern: 'solid', gkColor: '#b91c1c' },
    stars: {
      1: 'Marcelo Rangel', 2: 'Rafael Castro', 3: 'Reynaldo', 4: 'Klaus', 6: 'Sávio',
      5: 'Paulinho Curuá', 8: 'Jaderson', 10: 'Giovanni Pavani', 7: 'Pedro Rocha', 11: 'Ronald', 9: 'Ytalo',
    },
  },
  {
    id: 'aguiamaraba', name: 'Águia de Marabá', shortName: 'AGM', state: 'PA', city: 'Marabá',
    stadium: 'Zinho de Oliveira', capacity: 5000, shieldShape: 'shield', ovr: 67,
    colors: { primary: '#1d4ed8', secondary: '#ffffff', accent: '#facc15', shorts: '#1d4ed8', socks: '#ffffff', pattern: 'solid', gkColor: '#047857' },
  },
  {
    id: 'tunaluso', name: 'Tuna Luso', shortName: 'TUN', state: 'PA', city: 'Belém',
    stadium: 'Souza', capacity: 6000, shieldShape: 'crest', ovr: 66,
    colors: { primary: '#15803d', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#15803d', pattern: 'sash', gkColor: '#1e293b' },
  },

  // ==================== ALAGOAS (AL) ====================
  {
    id: 'crb', name: 'CRB', shortName: 'CRB', state: 'AL', city: 'Maceió',
    stadium: 'Rei Pelé', capacity: 17126, shieldShape: 'shield', ovr: 74,
    colors: { primary: '#dc2626', secondary: '#ffffff', accent: '#111111', shorts: '#ffffff', socks: '#dc2626', pattern: 'sash', gkColor: '#0f172a' },
  },
  {
    id: 'csa', name: 'CSA', shortName: 'CSA', state: 'AL', city: 'Maceió',
    stadium: 'Rei Pelé', capacity: 17126, shieldShape: 'circle', ovr: 71,
    colors: { primary: '#1d4ed8', secondary: '#ffffff', accent: '#93c5fd', shorts: '#1d4ed8', socks: '#ffffff', pattern: 'stripes', gkColor: '#ca8a04' },
  },
  {
    id: 'asa', name: 'ASA de Arapiraca', shortName: 'ASA', state: 'AL', city: 'Arapiraca',
    stadium: 'Fumeirão', capacity: 15332, shieldShape: 'shield', ovr: 67,
    colors: { primary: '#111111', secondary: '#ffffff', accent: '#94a3b8', shorts: '#111111', socks: '#ffffff', pattern: 'stripes', gkColor: '#b91c1c' },
  },
  {
    id: 'murici', name: 'Murici FC', shortName: 'MUR', state: 'AL', city: 'Murici',
    stadium: 'José Gomes da Costa', capacity: 3500, shieldShape: 'shield', ovr: 64,
    colors: { primary: '#15803d', secondary: '#facc15', accent: '#ffffff', shorts: '#15803d', socks: '#facc15', pattern: 'solid', gkColor: '#1e3a8a' },
  },

  // ==================== RIO GRANDE DO NORTE (RN) ====================
  {
    id: 'abc', name: 'ABC FC', shortName: 'ABC', state: 'RN', city: 'Natal',
    stadium: 'Frasqueirão', capacity: 15082, shieldShape: 'shield', ovr: 71,
    colors: { primary: '#111111', secondary: '#ffffff', accent: '#d4af37', shorts: '#111111', socks: '#ffffff', pattern: 'stripes', gkColor: '#0369a1' },
  },
  {
    id: 'americarn', name: 'América-RN', shortName: 'ARN', state: 'RN', city: 'Natal',
    stadium: 'Arena das Dunas', capacity: 31375, shieldShape: 'shield', ovr: 70,
    colors: { primary: '#dc2626', secondary: '#ffffff', accent: '#111111', shorts: '#ffffff', socks: '#dc2626', pattern: 'solid', gkColor: '#047857' },
  },
  {
    id: 'potiguar', name: 'Potiguar de Mossoró', shortName: 'POT', state: 'RN', city: 'Mossoró',
    stadium: 'Nogueirão', capacity: 4000, shieldShape: 'shield', ovr: 65,
    colors: { primary: '#dc2626', secondary: '#ffffff', accent: '#111111', shorts: '#dc2626', socks: '#ffffff', pattern: 'solid', gkColor: '#1e293b' },
  },
  {
    id: 'santacruzrn', name: 'Santa Cruz de Natal', shortName: 'SCN', state: 'RN', city: 'Natal',
    stadium: 'Barrettão', capacity: 10000, shieldShape: 'shield', ovr: 65,
    colors: { primary: '#dc2626', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#dc2626', pattern: 'stripes', gkColor: '#0284c7' },
  },

  // ==================== PARAÍBA (PB) ====================
  {
    id: 'botafogopb', name: 'Botafogo-PB', shortName: 'BPB', state: 'PB', city: 'João Pessoa',
    stadium: 'Almeidão', capacity: 25770, shieldShape: 'shield', ovr: 72,
    colors: { primary: '#111111', secondary: '#ffffff', accent: '#dc2626', shorts: '#111111', socks: '#111111', pattern: 'stripes', gkColor: '#0284c7' },
  },
  {
    id: 'sousa', name: 'Sousa EC', shortName: 'SOU', state: 'PB', city: 'Sousa',
    stadium: 'Marizão', capacity: 12400, shieldShape: 'shield', ovr: 68,
    colors: { primary: '#15803d', secondary: '#ffffff', accent: '#facc15', shorts: '#ffffff', socks: '#15803d', pattern: 'solid', gkColor: '#1e293b' },
  },
  {
    id: 'treze', name: 'Treze FC', shortName: 'TRE', state: 'PB', city: 'Campina Grande',
    stadium: 'Amigão', capacity: 19000, shieldShape: 'shield', ovr: 68,
    colors: { primary: '#111111', secondary: '#ffffff', accent: '#94a3b8', shorts: '#111111', socks: '#ffffff', pattern: 'stripes', gkColor: '#b91c1c' },
  },
  {
    id: 'campinense', name: 'Campinense', shortName: 'CMP', state: 'PB', city: 'Campina Grande',
    stadium: 'Amigão', capacity: 19000, shieldShape: 'shield', ovr: 67,
    colors: { primary: '#dc2626', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#dc2626', pattern: 'solid', gkColor: '#0369a1' },
  },

  // ==================== MARANHÃO (MA) ====================
  {
    id: 'sampaiocorrea', name: 'Sampaio Corrêa', shortName: 'SAM', state: 'MA', city: 'São Luís',
    stadium: 'Castelão-MA', capacity: 40149, shieldShape: 'shield', ovr: 71,
    colors: { primary: '#15803d', secondary: '#facc15', accent: '#dc2626', shorts: '#15803d', socks: '#facc15', pattern: 'hoops', gkColor: '#1e3a8a' },
  },
  {
    id: 'maranhao', name: 'Maranhão AC', shortName: 'MAC', state: 'MA', city: 'São Luís',
    stadium: 'Castelão-MA', capacity: 40149, shieldShape: 'shield', ovr: 67,
    colors: { primary: '#1d4ed8', secondary: '#dc2626', accent: '#ffffff', shorts: '#1d4ed8', socks: '#dc2626', pattern: 'hoops', gkColor: '#047857' },
  },
  {
    id: 'motoclub', name: 'Moto Club', shortName: 'MOT', state: 'MA', city: 'São Luís',
    stadium: 'Nhozinho Santos', capacity: 11429, shieldShape: 'shield', ovr: 67,
    colors: { primary: '#dc2626', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#dc2626', pattern: 'hoops', gkColor: '#0284c7' },
  },
  {
    id: 'imperatriz', name: 'Imperatriz', shortName: 'IMP', state: 'MA', city: 'Imperatriz',
    stadium: 'Frei Epifânio', capacity: 10000, shieldShape: 'shield', ovr: 65,
    colors: { primary: '#dc2626', secondary: '#ffffff', accent: '#111111', shorts: '#ffffff', socks: '#dc2626', pattern: 'solid', gkColor: '#0f172a' },
  },

  // ==================== SERGIPE (SE) ====================
  {
    id: 'confianca', name: 'AD Confiança', shortName: 'CON', state: 'SE', city: 'Aracaju',
    stadium: 'Batistão', capacity: 15575, shieldShape: 'shield', ovr: 71,
    colors: { primary: '#1d4ed8', secondary: '#ffffff', accent: '#93c5fd', shorts: '#1d4ed8', socks: '#ffffff', pattern: 'solid', gkColor: '#ca8a04' },
  },
  {
    id: 'sergipe', name: 'CS Sergipe', shortName: 'SER', state: 'SE', city: 'Aracaju',
    stadium: 'Batistão', capacity: 15575, shieldShape: 'shield', ovr: 68,
    colors: { primary: '#dc2626', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#dc2626', pattern: 'solid', gkColor: '#0f172a' },
  },
  {
    id: 'itabaiana', name: 'AO Itabaiana', shortName: 'ITA', state: 'SE', city: 'Itabaiana',
    stadium: 'Etelvino Mendonça', capacity: 11224, shieldShape: 'shield', ovr: 69,
    colors: { primary: '#0284c7', secondary: '#dc2626', accent: '#ffffff', shorts: '#0284c7', socks: '#dc2626', pattern: 'stripes', gkColor: '#047857' },
  },
  {
    id: 'lagarto', name: 'Lagarto FC', shortName: 'LAG', state: 'SE', city: 'Lagarto',
    stadium: 'Barretão', capacity: 8000, shieldShape: 'shield', ovr: 65,
    colors: { primary: '#15803d', secondary: '#ffffff', accent: '#facc15', shorts: '#15803d', socks: '#ffffff', pattern: 'solid', gkColor: '#b91c1c' },
  },

  // ==================== PIAUÍ (PI) ====================
  {
    id: 'altos', name: 'AE Altos', shortName: 'ALT', state: 'PI', city: 'Altos',
    stadium: 'Albertão', capacity: 52296, shieldShape: 'shield', ovr: 69,
    colors: { primary: '#15803d', secondary: '#ffffff', accent: '#facc15', shorts: '#15803d', socks: '#ffffff', pattern: 'solid', gkColor: '#1e3a8a' },
  },
  {
    id: 'riverpi', name: 'River-PI', shortName: 'RIV', state: 'PI', city: 'Teresina',
    stadium: 'Albertão', capacity: 52296, shieldShape: 'shield', ovr: 67,
    colors: { primary: '#dc2626', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#dc2626', pattern: 'stripes', gkColor: '#0284c7' },
  },
  {
    id: 'fluminenspi', name: 'Fluminense-PI', shortName: 'FPI', state: 'PI', city: 'Teresina',
    stadium: 'Lindolfo Monteiro', capacity: 5144, shieldShape: 'classic', ovr: 66,
    colors: { primary: '#7f1d1d', secondary: '#15803d', accent: '#ffffff', shorts: '#ffffff', socks: '#7f1d1d', pattern: 'stripes', gkColor: '#0f172a' },
  },
  {
    id: 'parnahyba', name: 'Parnahyba SC', shortName: 'PAR', state: 'PI', city: 'Parnaíba',
    stadium: 'Piscinão', capacity: 4146, shieldShape: 'shield', ovr: 64,
    colors: { primary: '#0284c7', secondary: '#ffffff', accent: '#0f172a', shorts: '#0284c7', socks: '#ffffff', pattern: 'solid', gkColor: '#b91c1c' },
  },

  // ==================== AMAZONAS (AM) ====================
  {
    id: 'amazonas', name: 'Amazonas FC', shortName: 'AMA', state: 'AM', city: 'Manaus',
    stadium: 'Arena da Amazônia', capacity: 44300, shieldShape: 'shield', ovr: 74,
    colors: { primary: '#facc15', secondary: '#111111', accent: '#15803d', shorts: '#111111', socks: '#facc15', pattern: 'solid', gkColor: '#0284c7' },
  },
  {
    id: 'manaus', name: 'Manaus FC', shortName: 'MAN', state: 'AM', city: 'Manaus',
    stadium: 'Arena da Amazônia', capacity: 44300, shieldShape: 'shield', ovr: 69,
    colors: { primary: '#15803d', secondary: '#ffffff', accent: '#facc15', shorts: '#15803d', socks: '#ffffff', pattern: 'solid', gkColor: '#b91c1c' },
  },
  {
    id: 'manauara', name: 'Manauara EC', shortName: 'MNR', state: 'AM', city: 'Manaus',
    stadium: 'Colina', capacity: 10000, shieldShape: 'shield', ovr: 67,
    colors: { primary: '#ea580c', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#ea580c', pattern: 'solid', gkColor: '#0369a1' },
  },
  {
    id: 'nacionalam', name: 'Nacional-AM', shortName: 'NAC', state: 'AM', city: 'Manaus',
    stadium: 'Arena da Amazônia', capacity: 44300, shieldShape: 'classic', ovr: 66,
    colors: { primary: '#1d4ed8', secondary: '#ffffff', accent: '#93c5fd', shorts: '#1d4ed8', socks: '#ffffff', pattern: 'solid', gkColor: '#ca8a04' },
  },

  // ==================== MATO GROSSO (MT) ====================
  {
    id: 'cuiaba', name: 'Cuiabá EC', shortName: 'CUI', state: 'MT', city: 'Cuiabá',
    stadium: 'Arena Pantanal', capacity: 44097, shieldShape: 'shield', ovr: 77,
    colors: { primary: '#facc15', secondary: '#006437', accent: '#ffffff', shorts: '#006437', socks: '#facc15', pattern: 'solid', gkColor: '#1e293b' },
    stars: { 1: 'Walter', 9: 'Isidro Pitta', 10: 'Clayson' },
  },
  {
    id: 'luverdense', name: 'Luverdense EC', shortName: 'LUV', state: 'MT', city: 'Lucas do Rio Verde',
    stadium: 'Passo das Emas', capacity: 10000, shieldShape: 'shield', ovr: 68,
    colors: { primary: '#15803d', secondary: '#ffffff', accent: '#facc15', shorts: '#15803d', socks: '#ffffff', pattern: 'solid', gkColor: '#b91c1c' },
  },
  {
    id: 'uniaorondonopolis', name: 'União Rondonópolis', shortName: 'UNI', state: 'MT', city: 'Rondonópolis',
    stadium: 'Luthero Lopes', capacity: 19000, shieldShape: 'shield', ovr: 66,
    colors: { primary: '#dc2626', secondary: '#ffffff', accent: '#111111', shorts: '#ffffff', socks: '#dc2626', pattern: 'solid', gkColor: '#0284c7' },
  },
  {
    id: 'mixto', name: 'Mixto EC', shortName: 'MIX', state: 'MT', city: 'Cuiabá',
    stadium: 'Arena Pantanal', capacity: 44097, shieldShape: 'shield', ovr: 66,
    colors: { primary: '#111111', secondary: '#ffffff', accent: '#d4af37', shorts: '#111111', socks: '#ffffff', pattern: 'stripes', gkColor: '#047857' },
  },

  // ==================== MATO GROSSO DO SUL (MS) ====================
  {
    id: 'operarioms', name: 'Operário-MS', shortName: 'OMS', state: 'MS', city: 'Campo Grande',
    stadium: 'Morenão', capacity: 44200, shieldShape: 'shield', ovr: 66,
    colors: { primary: '#111111', secondary: '#ffffff', accent: '#94a3b8', shorts: '#111111', socks: '#ffffff', pattern: 'stripes', gkColor: '#b91c1c' },
  },
  {
    id: 'costaricams', name: 'Costa Rica-MS', shortName: 'CRE', state: 'MS', city: 'Costa Rica',
    stadium: 'Laertão', capacity: 5000, shieldShape: 'shield', ovr: 65,
    colors: { primary: '#0284c7', secondary: '#ffffff', accent: '#dc2626', shorts: '#0284c7', socks: '#ffffff', pattern: 'solid', gkColor: '#ca8a04' },
  },
  {
    id: 'dourados', name: 'Dourados AC', shortName: 'DAC', state: 'MS', city: 'Dourados',
    stadium: 'Douradão', capacity: 30000, shieldShape: 'shield', ovr: 64,
    colors: { primary: '#1d4ed8', secondary: '#ffffff', accent: '#0f172a', shorts: '#1d4ed8', socks: '#ffffff', pattern: 'solid', gkColor: '#047857' },
  },
  {
    id: 'aquidauanense', name: 'Aquidauanense', shortName: 'AQU', state: 'MS', city: 'Aquidauana',
    stadium: 'Noroeste', capacity: 5000, shieldShape: 'shield', ovr: 63,
    colors: { primary: '#0284c7', secondary: '#ffffff', accent: '#93c5fd', shorts: '#ffffff', socks: '#0284c7', pattern: 'stripes', gkColor: '#1e293b' },
  },

  // ==================== DISTRITO FEDERAL (DF) ====================
  {
    id: 'brasiliense', name: 'Brasiliense FC', shortName: 'BRA', state: 'DF', city: 'Taguatinga',
    stadium: 'Serejão', capacity: 27000, shieldShape: 'shield', ovr: 70,
    colors: { primary: '#facc15', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#facc15', pattern: 'solid', gkColor: '#0284c7' },
  },
  {
    id: 'gama', name: 'SE Gama', shortName: 'GAM', state: 'DF', city: 'Gama',
    stadium: 'Bezerrão', capacity: 20310, shieldShape: 'shield', ovr: 68,
    colors: { primary: '#15803d', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#15803d', pattern: 'solid', gkColor: '#1e293b' },
  },
  {
    id: 'capitaldf', name: 'Capital CF', shortName: 'CAP', state: 'DF', city: 'Brasília',
    stadium: 'Mané Garrincha', capacity: 72788, shieldShape: 'diamond', ovr: 68,
    colors: { primary: '#0284c7', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#0284c7', pattern: 'solid', gkColor: '#b91c1c' },
  },
  {
    id: 'ceilandia', name: 'Ceilândia EC', shortName: 'CEI', state: 'DF', city: 'Ceilândia',
    stadium: 'Abadião', capacity: 4200, shieldShape: 'shield', ovr: 67,
    colors: { primary: '#111111', secondary: '#ffffff', accent: '#94a3b8', shorts: '#111111', socks: '#ffffff', pattern: 'stripes', gkColor: '#047857' },
  },

  // ==================== ESPÍRITO SANTO (ES) ====================
  {
    id: 'riobrancoes', name: 'Rio Branco-ES', shortName: 'RBR', state: 'ES', city: 'Vitória',
    stadium: 'Kleber Andrade', capacity: 21000, shieldShape: 'shield', ovr: 68,
    colors: { primary: '#111111', secondary: '#ffffff', accent: '#d4af37', shorts: '#111111', socks: '#ffffff', pattern: 'stripes', gkColor: '#0284c7' },
  },
  {
    id: 'desportivaes', name: 'Desportiva Ferroviária', shortName: 'DES', state: 'ES', city: 'Cariacica',
    stadium: 'Engenheiro Araripe', capacity: 7700, shieldShape: 'shield', ovr: 66,
    colors: { primary: '#7f1d1d', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#7f1d1d', pattern: 'solid', gkColor: '#047857' },
  },
  {
    id: 'vitoriaes', name: 'Vitória-ES', shortName: 'VES', state: 'ES', city: 'Vitória',
    stadium: 'Salvador Costa', capacity: 3000, shieldShape: 'shield', ovr: 66,
    colors: { primary: '#1d4ed8', secondary: '#ffffff', accent: '#93c5fd', shorts: '#1d4ed8', socks: '#ffffff', pattern: 'stripes', gkColor: '#ca8a04' },
  },
  {
    id: 'realnoroeste', name: 'Real Noroeste', shortName: 'RNO', state: 'ES', city: 'Águia Branca',
    stadium: 'José Olímpio da Rocha', capacity: 5281, shieldShape: 'shield', ovr: 65,
    colors: { primary: '#15803d', secondary: '#facc15', accent: '#ffffff', shorts: '#15803d', socks: '#facc15', pattern: 'solid', gkColor: '#1e293b' },
  },

  // ==================== TOCANTINS (TO) ====================
  {
    id: 'tocantinopolis', name: 'Tocantinópolis EC', shortName: 'TEC', state: 'TO', city: 'Tocantinópolis',
    stadium: 'Ribeirão', capacity: 8000, shieldShape: 'shield', ovr: 67,
    colors: { primary: '#15803d', secondary: '#ffffff', accent: '#facc15', shorts: '#15803d', socks: '#ffffff', pattern: 'solid', gkColor: '#1e3a8a' },
  },
  {
    id: 'capitalto', name: 'Capital-TO', shortName: 'CTO', state: 'TO', city: 'Palmas',
    stadium: 'Nilton Santos-TO', capacity: 12000, shieldShape: 'shield', ovr: 64,
    colors: { primary: '#dc2626', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#dc2626', pattern: 'solid', gkColor: '#0284c7' },
  },
  {
    id: 'araguaina', name: 'Araguaína FR', shortName: 'ARA', state: 'TO', city: 'Araguaína',
    stadium: 'Mirandão', capacity: 10000, shieldShape: 'shield', ovr: 63,
    colors: { primary: '#0284c7', secondary: '#facc15', accent: '#ffffff', shorts: '#0284c7', socks: '#facc15', pattern: 'solid', gkColor: '#0f172a' },
  },
  {
    id: 'uniaoto', name: 'União Araguainense', shortName: 'UAT', state: 'TO', city: 'Araguaína',
    stadium: 'Mirandão', capacity: 10000, shieldShape: 'shield', ovr: 64,
    colors: { primary: '#1d4ed8', secondary: '#ffffff', accent: '#dc2626', shorts: '#1d4ed8', socks: '#ffffff', pattern: 'stripes', gkColor: '#047857' },
  },

  // ==================== ACRE (AC) ====================
  {
    id: 'riobrancoac', name: 'Rio Branco-AC', shortName: 'RBA', state: 'AC', city: 'Rio Branco',
    stadium: 'Arena da Floresta', capacity: 20000, shieldShape: 'shield', ovr: 66,
    colors: { primary: '#dc2626', secondary: '#ffffff', accent: '#15803d', shorts: '#ffffff', socks: '#dc2626', pattern: 'solid', gkColor: '#0284c7' },
  },
  {
    id: 'humaita', name: 'SC Humaitá', shortName: 'HUM', state: 'AC', city: 'Porto Acre',
    stadium: 'Arena da Floresta', capacity: 20000, shieldShape: 'shield', ovr: 64,
    colors: { primary: '#15803d', secondary: '#facc15', accent: '#ffffff', shorts: '#15803d', socks: '#facc15', pattern: 'solid', gkColor: '#1e293b' },
  },
  {
    id: 'independenciaac', name: 'Independência-AC', shortName: 'IND', state: 'AC', city: 'Rio Branco',
    stadium: 'Arena da Floresta', capacity: 20000, shieldShape: 'shield', ovr: 64,
    colors: { primary: '#0284c7', secondary: '#ffffff', accent: '#0f172a', shorts: '#0284c7', socks: '#ffffff', pattern: 'stripes', gkColor: '#b91c1c' },
  },
  {
    id: 'galvez', name: 'Galvez EC', shortName: 'GAL', state: 'AC', city: 'Rio Branco',
    stadium: 'Arena da Floresta', capacity: 20000, shieldShape: 'shield', ovr: 63,
    colors: { primary: '#dc2626', secondary: '#facc15', accent: '#111111', shorts: '#111111', socks: '#dc2626', pattern: 'solid', gkColor: '#047857' },
  },

  // ==================== RONDÔNIA (RO) ====================
  {
    id: 'portovelho', name: 'Porto Velho EC', shortName: 'PVH', state: 'RO', city: 'Porto Velho',
    stadium: 'Aluizão', capacity: 7000, shieldShape: 'shield', ovr: 66,
    colors: { primary: '#0284c7', secondary: '#facc15', accent: '#ffffff', shorts: '#0284c7', socks: '#facc15', pattern: 'solid', gkColor: '#b91c1c' },
  },
  {
    id: 'jiparana', name: 'Ji-Paraná FC', shortName: 'JIP', state: 'RO', city: 'Ji-Paraná',
    stadium: 'Biancão', capacity: 5000, shieldShape: 'shield', ovr: 64,
    colors: { primary: '#1d4ed8', secondary: '#ffffff', accent: '#93c5fd', shorts: '#1d4ed8', socks: '#ffffff', pattern: 'solid', gkColor: '#ca8a04' },
  },
  {
    id: 'vilhenense', name: 'Vilhenense EC', shortName: 'VLH', state: 'RO', city: 'Vilhena',
    stadium: 'Portal da Amazônia', capacity: 7000, shieldShape: 'shield', ovr: 63,
    colors: { primary: '#15803d', secondary: '#ffffff', accent: '#facc15', shorts: '#15803d', socks: '#ffffff', pattern: 'solid', gkColor: '#1e293b' },
  },
  {
    id: 'genus', name: 'SC Genus', shortName: 'GEN', state: 'RO', city: 'Porto Velho',
    stadium: 'Aluizão', capacity: 7000, shieldShape: 'shield', ovr: 62,
    colors: { primary: '#7f1d1d', secondary: '#facc15', accent: '#ffffff', shorts: '#7f1d1d', socks: '#facc15', pattern: 'solid', gkColor: '#0284c7' },
  },

  // ==================== RORAIMA (RR) ====================
  {
    id: 'saoraimundorr', name: 'São Raimundo-RR', shortName: 'SRR', state: 'RR', city: 'Boa Vista',
    stadium: 'Canarinho', capacity: 4556, shieldShape: 'shield', ovr: 66,
    colors: { primary: '#0284c7', secondary: '#ffffff', accent: '#facc15', shorts: '#0284c7', socks: '#ffffff', pattern: 'solid', gkColor: '#b91c1c' },
  },
  {
    id: 'gas', name: 'Grêmio Sampaio (GAS)', shortName: 'GAS', state: 'RR', city: 'Boa Vista',
    stadium: 'Canarinho', capacity: 4556, shieldShape: 'shield', ovr: 64,
    colors: { primary: '#facc15', secondary: '#1d4ed8', accent: '#ffffff', shorts: '#1d4ed8', socks: '#facc15', pattern: 'solid', gkColor: '#0f172a' },
  },
  {
    id: 'nauticorr', name: 'Náutico-RR', shortName: 'NRR', state: 'RR', city: 'Boa Vista',
    stadium: 'Canarinho', capacity: 4556, shieldShape: 'shield', ovr: 62,
    colors: { primary: '#dc2626', secondary: '#ffffff', accent: '#111111', shorts: '#ffffff', socks: '#dc2626', pattern: 'stripes', gkColor: '#047857' },
  },
  {
    id: 'monteroraima', name: 'Monte Roraima FC', shortName: 'MRR', state: 'RR', city: 'Boa Vista',
    stadium: 'Canarinho', capacity: 4556, shieldShape: 'diamond', ovr: 63,
    colors: { primary: '#15803d', secondary: '#facc15', accent: '#ffffff', shorts: '#15803d', socks: '#facc15', pattern: 'solid', gkColor: '#1e3a8a' },
  },

  // ==================== AMAPÁ (AP) ====================
  {
    id: 'trem', name: 'Trem Desportivo', shortName: 'TRE', state: 'AP', city: 'Macapá',
    stadium: 'Zerão', capacity: 13680, shieldShape: 'shield', ovr: 65,
    colors: { primary: '#dc2626', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#dc2626', pattern: 'hoops', gkColor: '#0284c7' },
  },
  {
    id: 'independenteap', name: 'Independente-AP', shortName: 'IAP', state: 'AP', city: 'Santana',
    stadium: 'Zerão', capacity: 13680, shieldShape: 'shield', ovr: 64,
    colors: { primary: '#15803d', secondary: '#ffffff', accent: '#facc15', shorts: '#15803d', socks: '#ffffff', pattern: 'solid', gkColor: '#1e293b' },
  },
  {
    id: 'santosap', name: 'Santos-AP', shortName: 'SAP', state: 'AP', city: 'Macapá',
    stadium: 'Zerão', capacity: 13680, shieldShape: 'classic', ovr: 63,
    colors: { primary: '#ffffff', secondary: '#111111', accent: '#d4af37', shorts: '#111111', socks: '#ffffff', pattern: 'solid', gkColor: '#047857' },
  },
  {
    id: 'ypirangaap', name: 'Ypiranga-AP', shortName: 'YAP', state: 'AP', city: 'Macapá',
    stadium: 'Zerão', capacity: 13680, shieldShape: 'shield', ovr: 63,
    colors: { primary: '#0284c7', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#0284c7', pattern: 'stripes', gkColor: '#b91c1c' },
  },

  // ==================== CLUBES SEM DIVISÃO & DIVISÕES DE ACESSO DOS ESTADUAIS ====================
  // SÃO PAULO — Série A2 & Série A3 (FPF)
  {
    id: 'juventussp', name: 'CA Juventus', shortName: 'JUV-SP', state: 'SP', city: 'São Paulo',
    stadium: 'Rua Javari', capacity: 5200, shieldShape: 'crest', ovr: 68, stateDivision: 2,
    colors: { primary: '#721c24', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#721c24', pattern: 'solid', gkColor: '#0284c7' },
  },
  {
    id: 'xvpiracicaba', name: 'XV de Piracicaba', shortName: 'XVP', state: 'SP', city: 'Piracicaba',
    stadium: 'Barão de Serra Negra', capacity: 18000, shieldShape: 'shield', ovr: 68, stateDivision: 2,
    colors: { primary: '#111111', secondary: '#ffffff', accent: '#94a3b8', shorts: '#ffffff', socks: '#111111', pattern: 'hoops', gkColor: '#047857' },
  },
  {
    id: 'saocaetano', name: 'AD São Caetano', shortName: 'SCA', state: 'SP', city: 'São Caetano do Sul',
    stadium: 'Anacleto Campanella', capacity: 16744, shieldShape: 'shield', ovr: 67, stateDivision: 2,
    colors: { primary: '#1d4ed8', secondary: '#ffffff', accent: '#93c5fd', shorts: '#1d4ed8', socks: '#ffffff', pattern: 'solid', gkColor: '#ca8a04' },
  },
  {
    id: 'santoandre', name: 'EC Santo André', shortName: 'SAD', state: 'SP', city: 'Santo André',
    stadium: 'Bruno José Daniel', capacity: 12000, shieldShape: 'shield', ovr: 67, stateDivision: 2,
    colors: { primary: '#1d4ed8', secondary: '#ffffff', accent: '#facc15', shorts: '#1d4ed8', socks: '#ffffff', pattern: 'solid', gkColor: '#b91c1c' },
  },
  {
    id: 'saobento', name: 'EC São Bento', shortName: 'SBN', state: 'SP', city: 'Sorocaba',
    stadium: 'Walter Ribeiro', capacity: 13772, shieldShape: 'shield', ovr: 67, stateDivision: 2,
    colors: { primary: '#0284c7', secondary: '#ffffff', accent: '#0f172a', shorts: '#ffffff', socks: '#0284c7', pattern: 'solid', gkColor: '#dc2626' },
  },
  {
    id: 'taubate', name: 'EC Taubaté', shortName: 'TAU', state: 'SP', city: 'Taubaté',
    stadium: 'Joaquim de Morais Filho', capacity: 9600, shieldShape: 'shield', ovr: 66, stateDivision: 2,
    colors: { primary: '#1d4ed8', secondary: '#ffffff', accent: '#93c5fd', shorts: '#1d4ed8', socks: '#ffffff', pattern: 'stripes', gkColor: '#047857' },
  },
  {
    id: 'portuguesasantista', name: 'Portuguesa Santista', shortName: 'PSA', state: 'SP', city: 'Santos',
    stadium: 'Ulrico Mursa', capacity: 7635, shieldShape: 'crest', ovr: 66, stateDivision: 2,
    colors: { primary: '#b91c1c', secondary: '#15803d', accent: '#ffffff', shorts: '#ffffff', socks: '#b91c1c', pattern: 'half', gkColor: '#1e293b' },
  },
  {
    id: 'linense', name: 'CA Linense', shortName: 'LIN', state: 'SP', city: 'Lins',
    stadium: 'Gilbertão', capacity: 15770, shieldShape: 'shield', ovr: 66, stateDivision: 2,
    colors: { primary: '#dc2626', secondary: '#ffffff', accent: '#111111', shorts: '#ffffff', socks: '#dc2626', pattern: 'solid', gkColor: '#0284c7' },
  },
  {
    id: 'marilia', name: 'Marília AC', shortName: 'MAR', state: 'SP', city: 'Marília',
    stadium: 'Bento de Abreu', capacity: 15010, shieldShape: 'shield', ovr: 65, stateDivision: 3,
    colors: { primary: '#0284c7', secondary: '#ffffff', accent: '#0f172a', shorts: '#0284c7', socks: '#ffffff', pattern: 'solid', gkColor: '#ca8a04' },
  },
  {
    id: 'comercialrp', name: 'Comercial-RP', shortName: 'COM', state: 'SP', city: 'Ribeirão Preto',
    stadium: 'Palma Travassos', capacity: 18277, shieldShape: 'shield', ovr: 65, stateDivision: 3,
    colors: { primary: '#111111', secondary: '#ffffff', accent: '#94a3b8', shorts: '#111111', socks: '#ffffff', pattern: 'stripes', gkColor: '#b91c1c' },
  },
  {
    id: 'paulistajundiai', name: 'Paulista FC', shortName: 'PAU', state: 'SP', city: 'Jundiaí',
    stadium: 'Jayme Cintra', capacity: 15155, shieldShape: 'shield', ovr: 65, stateDivision: 3,
    colors: { primary: '#ffffff', secondary: '#111111', accent: '#dc2626', shorts: '#111111', socks: '#ffffff', pattern: 'stripes', gkColor: '#047857' },
  },
  {
    id: 'nacionalsp', name: 'Nacional-SP', shortName: 'NSP', state: 'SP', city: 'São Paulo',
    stadium: 'Nicolau Alayon', capacity: 10117, shieldShape: 'shield', ovr: 64, stateDivision: 3,
    colors: { primary: '#1d4ed8', secondary: '#ffffff', accent: '#dc2626', shorts: '#1d4ed8', socks: '#ffffff', pattern: 'band', gkColor: '#ca8a04' },
  },
  {
    id: 'xvjau', name: 'XV de Jaú', shortName: 'XVJ', state: 'SP', city: 'Jaú',
    stadium: 'Zezinho Magalhães', capacity: 12978, shieldShape: 'shield', ovr: 64, stateDivision: 3,
    colors: { primary: '#15803d', secondary: '#facc15', accent: '#ffffff', shorts: '#15803d', socks: '#facc15', pattern: 'stripes', gkColor: '#1e293b' },
  },
  {
    id: 'rioclarosp', name: 'Rio Claro FC', shortName: 'RCL', state: 'SP', city: 'Rio Claro',
    stadium: 'Schmidtão', capacity: 6284, shieldShape: 'shield', ovr: 64, stateDivision: 3,
    colors: { primary: '#0284c7', secondary: '#ffffff', accent: '#0f172a', shorts: '#ffffff', socks: '#0284c7', pattern: 'solid', gkColor: '#b91c1c' },
  },

  // RIO DE JANEIRO — Série A2 & Série B1 (FERJ)
  {
    id: 'americarj', name: 'America-RJ', shortName: 'AME-RJ', state: 'RJ', city: 'Rio de Janeiro',
    stadium: 'Giulite Coutinho', capacity: 13544, shieldShape: 'classic', ovr: 68, stateDivision: 2,
    colors: { primary: '#dc2626', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#dc2626', pattern: 'solid', gkColor: '#0f172a' },
  },
  {
    id: 'olaria', name: 'Olaria AC', shortName: 'OLA', state: 'RJ', city: 'Rio de Janeiro',
    stadium: 'Rua Bariri', capacity: 8300, shieldShape: 'shield', ovr: 66, stateDivision: 2,
    colors: { primary: '#0284c7', secondary: '#ffffff', accent: '#0f172a', shorts: '#0284c7', socks: '#ffffff', pattern: 'solid', gkColor: '#b91c1c' },
  },
  {
    id: 'resende', name: 'Resende FC', shortName: 'RES', state: 'RJ', city: 'Resende',
    stadium: 'Trabalhador', capacity: 4600, shieldShape: 'shield', ovr: 66, stateDivision: 2,
    colors: { primary: '#111111', secondary: '#ffffff', accent: '#94a3b8', shorts: '#111111', socks: '#ffffff', pattern: 'stripes', gkColor: '#047857' },
  },
  {
    id: 'macae', name: 'Macaé Esporte', shortName: 'MAC-RJ', state: 'RJ', city: 'Macaé',
    stadium: 'Moacyrzão', capacity: 15000, shieldShape: 'shield', ovr: 65, stateDivision: 2,
    colors: { primary: '#0284c7', secondary: '#ffffff', accent: '#facc15', shorts: '#0284c7', socks: '#ffffff', pattern: 'solid', gkColor: '#1e293b' },
  },
  {
    id: 'cabofriense', name: 'AD Cabofriense', shortName: 'CAB', state: 'RJ', city: 'Cabo Frio',
    stadium: 'Correão', capacity: 4200, shieldShape: 'shield', ovr: 65, stateDivision: 2,
    colors: { primary: '#15803d', secondary: '#ffffff', accent: '#facc15', shorts: '#ffffff', socks: '#15803d', pattern: 'solid', gkColor: '#b91c1c' },
  },
  {
    id: 'americano', name: 'Americano FC', shortName: 'AMN', state: 'RJ', city: 'Campos dos Goytacazes',
    stadium: 'Godofredo Cruz', capacity: 12000, shieldShape: 'shield', ovr: 65, stateDivision: 2,
    colors: { primary: '#111111', secondary: '#ffffff', accent: '#94a3b8', shorts: '#111111', socks: '#ffffff', pattern: 'stripes', gkColor: '#0284c7' },
  },
  {
    id: 'saocristovao', name: 'São Cristóvão', shortName: 'SCR-RJ', state: 'RJ', city: 'Rio de Janeiro',
    stadium: 'Figueira de Melo', capacity: 8000, shieldShape: 'classic', ovr: 64, stateDivision: 3,
    colors: { primary: '#ffffff', secondary: '#111111', accent: '#d4af37', shorts: '#111111', socks: '#ffffff', pattern: 'solid', gkColor: '#047857' },
  },
  {
    id: 'bonsucesso', name: 'Bonsucesso FC', shortName: 'BON', state: 'RJ', city: 'Rio de Janeiro',
    stadium: 'Leônidas da Silva', capacity: 13000, shieldShape: 'shield', ovr: 63, stateDivision: 3,
    colors: { primary: '#dc2626', secondary: '#0284c7', accent: '#ffffff', shorts: '#0284c7', socks: '#dc2626', pattern: 'stripes', gkColor: '#1e293b' },
  },
  {
    id: 'goytacaz', name: 'Goytacaz FC', shortName: 'GOY', state: 'RJ', city: 'Campos dos Goytacazes',
    stadium: 'Aryzão', capacity: 15000, shieldShape: 'shield', ovr: 64, stateDivision: 3,
    colors: { primary: '#0284c7', secondary: '#ffffff', accent: '#0f172a', shorts: '#ffffff', socks: '#0284c7', pattern: 'solid', gkColor: '#ca8a04' },
  },
  {
    id: 'duquedecaxias', name: 'Duque de Caxias', shortName: 'DUC', state: 'RJ', city: 'Duque de Caxias',
    stadium: 'Marrentão', capacity: 4000, shieldShape: 'shield', ovr: 63, stateDivision: 3,
    colors: { primary: '#ea580c', secondary: '#0284c7', accent: '#ffffff', shorts: '#0284c7', socks: '#ea580c', pattern: 'hoops', gkColor: '#0f172a' },
  },

  // MINAS GERAIS — Módulo II (FMF)
  {
    id: 'ipatinga', name: 'Ipatinga FC', shortName: 'IPA', state: 'MG', city: 'Ipatinga',
    stadium: 'Ipatingão', capacity: 22500, shieldShape: 'shield', ovr: 67, stateDivision: 2,
    colors: { primary: '#15803d', secondary: '#ffffff', accent: '#0284c7', shorts: '#ffffff', socks: '#15803d', pattern: 'solid', gkColor: '#b91c1c' },
  },
  {
    id: 'caldense', name: 'AA Caldense', shortName: 'CAL', state: 'MG', city: 'Poços de Caldas',
    stadium: 'Ronaldão', capacity: 7600, shieldShape: 'shield', ovr: 66, stateDivision: 2,
    colors: { primary: '#15803d', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#15803d', pattern: 'solid', gkColor: '#1e293b' },
  },
  {
    id: 'democratagv', name: 'Democrata-GV', shortName: 'DEM', state: 'MG', city: 'Governador Valadares',
    stadium: 'Mamudão', capacity: 8675, shieldShape: 'shield', ovr: 66, stateDivision: 2,
    colors: { primary: '#111111', secondary: '#ffffff', accent: '#94a3b8', shorts: '#111111', socks: '#ffffff', pattern: 'stripes', gkColor: '#0284c7' },
  },
  {
    id: 'boaesporte', name: 'Boa Esporte', shortName: 'BES', state: 'MG', city: 'Varginha',
    stadium: 'Melão', capacity: 15471, shieldShape: 'shield', ovr: 65, stateDivision: 2,
    colors: { primary: '#dc2626', secondary: '#ffffff', accent: '#111111', shorts: '#ffffff', socks: '#dc2626', pattern: 'solid', gkColor: '#047857' },
  },
  {
    id: 'urt', name: 'URT Patos de Minas', shortName: 'URT', state: 'MG', city: 'Patos de Minas',
    stadium: 'Zama Maciel', capacity: 4858, shieldShape: 'shield', ovr: 65, stateDivision: 2,
    colors: { primary: '#0284c7', secondary: '#ffffff', accent: '#0f172a', shorts: '#0284c7', socks: '#ffffff', pattern: 'solid', gkColor: '#ca8a04' },
  },

  // RIO GRANDE DO SUL — Série A2 Divisão de Acesso (FGF)
  {
    id: 'pelotas', name: 'EC Pelotas', shortName: 'PEL', state: 'RS', city: 'Pelotas',
    stadium: 'Boca do Lobo', capacity: 15478, shieldShape: 'classic', ovr: 67, stateDivision: 2,
    colors: { primary: '#facc15', secondary: '#1d4ed8', accent: '#ffffff', shorts: '#1d4ed8', socks: '#facc15', pattern: 'solid', gkColor: '#1e293b' },
  },
  {
    id: 'aimore', name: 'CE Aimoré', shortName: 'AIM', state: 'RS', city: 'São Leopoldo',
    stadium: 'Cristo Rei', capacity: 10000, shieldShape: 'shield', ovr: 66, stateDivision: 2,
    colors: { primary: '#1d4ed8', secondary: '#ffffff', accent: '#93c5fd', shorts: '#1d4ed8', socks: '#ffffff', pattern: 'solid', gkColor: '#b91c1c' },
  },
  {
    id: 'lajeadense', name: 'CE Lajeadense', shortName: 'LAJ', state: 'RS', city: 'Lajeado',
    stadium: 'Arena Alviazul', capacity: 7000, shieldShape: 'shield', ovr: 65, stateDivision: 2,
    colors: { primary: '#0284c7', secondary: '#ffffff', accent: '#0f172a', shorts: '#ffffff', socks: '#0284c7', pattern: 'solid', gkColor: '#047857' },
  },
  {
    id: 'intersm', name: 'Inter de Santa Maria', shortName: 'ISM', state: 'RS', city: 'Santa Maria',
    stadium: 'Presidente Vargas-RS', capacity: 6523, shieldShape: 'circle', ovr: 65, stateDivision: 2,
    colors: { primary: '#dc2626', secondary: '#ffffff', accent: '#111111', shorts: '#ffffff', socks: '#dc2626', pattern: 'solid', gkColor: '#1e293b' },
  },
  {
    id: 'passofundo', name: 'EC Passo Fundo', shortName: 'PFU', state: 'RS', city: 'Passo Fundo',
    stadium: 'Vermelhão da Serra', capacity: 18000, shieldShape: 'shield', ovr: 64, stateDivision: 2,
    colors: { primary: '#15803d', secondary: '#ffffff', accent: '#d4af37', shorts: '#15803d', socks: '#ffffff', pattern: 'solid', gkColor: '#0284c7' },
  },

  // PARANÁ — 2ª Divisão (FPF-PR)
  {
    id: 'paranaclube', name: 'Paraná Clube', shortName: 'PRC', state: 'PR', city: 'Curitiba',
    stadium: 'Vila Capanema', capacity: 20083, shieldShape: 'crest', ovr: 69, stateDivision: 2,
    colors: { primary: '#dc2626', secondary: '#1d4ed8', accent: '#ffffff', shorts: '#1d4ed8', socks: '#ffffff', pattern: 'half', gkColor: '#0f172a' },
  },
  {
    id: 'riobrancopr', name: 'Rio Branco-PR', shortName: 'RBP', state: 'PR', city: 'Paranaguá',
    stadium: 'Estradinha', capacity: 4500, shieldShape: 'shield', ovr: 65, stateDivision: 2,
    colors: { primary: '#dc2626', secondary: '#ffffff', accent: '#111111', shorts: '#ffffff', socks: '#dc2626', pattern: 'stripes', gkColor: '#047857' },
  },
  {
    id: 'cianorte', name: 'Cianorte FC', shortName: 'CIA', state: 'PR', city: 'Cianorte',
    stadium: 'Albino Turbay', capacity: 4000, shieldShape: 'shield', ovr: 66, stateDivision: 2,
    colors: { primary: '#1d4ed8', secondary: '#ffffff', accent: '#93c5fd', shorts: '#1d4ed8', socks: '#ffffff', pattern: 'solid', gkColor: '#ca8a04' },
  },
  {
    id: 'fozdoiguacu', name: 'Foz do Iguaçu FC', shortName: 'FOZ', state: 'PR', city: 'Foz do Iguaçu',
    stadium: 'ABC', capacity: 6968, shieldShape: 'shield', ovr: 64, stateDivision: 2,
    colors: { primary: '#0284c7', secondary: '#ffffff', accent: '#0f172a', shorts: '#ffffff', socks: '#0284c7', pattern: 'solid', gkColor: '#b91c1c' },
  },

  // SANTA CATARINA — Série B (FCF)
  {
    id: 'marciliodias', name: 'Marcílio Dias', shortName: 'MAR-SC', state: 'SC', city: 'Itajaí',
    stadium: 'Gigantão das Avenidas', capacity: 6010, shieldShape: 'shield', ovr: 67, stateDivision: 2,
    colors: { primary: '#dc2626', secondary: '#1d4ed8', accent: '#ffffff', shorts: '#1d4ed8', socks: '#dc2626', pattern: 'hoops', gkColor: '#047857' },
  },
  {
    id: 'hercilioluz', name: 'Hercílio Luz', shortName: 'HER', state: 'SC', city: 'Tubarão',
    stadium: 'Aníbal Torres Costa', capacity: 3570, shieldShape: 'shield', ovr: 66, stateDivision: 2,
    colors: { primary: '#dc2626', secondary: '#ffffff', accent: '#111111', shorts: '#ffffff', socks: '#dc2626', pattern: 'solid', gkColor: '#0284c7' },
  },
  {
    id: 'concordiasc', name: 'Concórdia AC', shortName: 'CAC', state: 'SC', city: 'Concórdia',
    stadium: 'Domingos Machado de Lima', capacity: 3161, shieldShape: 'shield', ovr: 65, stateDivision: 2,
    colors: { primary: '#15803d', secondary: '#ffffff', accent: '#facc15', shorts: '#15803d', socks: '#ffffff', pattern: 'solid', gkColor: '#1e293b' },
  },
  {
    id: 'metropolitano', name: 'CA Metropolitano', shortName: 'MET', state: 'SC', city: 'Blumenau',
    stadium: 'Sesi', capacity: 3624, shieldShape: 'shield', ovr: 64, stateDivision: 2,
    colors: { primary: '#15803d', secondary: '#ffffff', accent: '#111111', shorts: '#ffffff', socks: '#15803d', pattern: 'stripes', gkColor: '#b91c1c' },
  },

  // BAHIA — Série B (FBF)
  {
    id: 'fluminensedefeira', name: 'Fluminense de Feira', shortName: 'FDE', state: 'BA', city: 'Feira de Santana',
    stadium: 'Joia da Princesa', capacity: 16274, shieldShape: 'classic', ovr: 66, stateDivision: 2,
    colors: { primary: '#7f1d1d', secondary: '#15803d', accent: '#ffffff', shorts: '#ffffff', socks: '#7f1d1d', pattern: 'stripes', gkColor: '#0284c7' },
  },
  {
    id: 'vitoriadaconquista', name: 'Vitória da Conquista', shortName: 'VDC', state: 'BA', city: 'Vitória da Conquista',
    stadium: 'Lomantão', capacity: 12500, shieldShape: 'shield', ovr: 65, stateDivision: 2,
    colors: { primary: '#15803d', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#15803d', pattern: 'solid', gkColor: '#1e293b' },
  },
  {
    id: 'galicia', name: 'Galícia EC', shortName: 'GAL-BA', state: 'BA', city: 'Salvador',
    stadium: 'Pituaçu', capacity: 32157, shieldShape: 'shield', ovr: 64, stateDivision: 2,
    colors: { primary: '#0284c7', secondary: '#ffffff', accent: '#0f172a', shorts: '#ffffff', socks: '#0284c7', pattern: 'solid', gkColor: '#ca8a04' },
  },
  {
    id: 'jequie', name: 'AD Jequié', shortName: 'JEQ', state: 'BA', city: 'Jequié',
    stadium: 'Waldomiro Borges', capacity: 4000, shieldShape: 'shield', ovr: 65, stateDivision: 2,
    colors: { primary: '#facc15', secondary: '#111111', accent: '#15803d', shorts: '#111111', socks: '#facc15', pattern: 'solid', gkColor: '#1d4ed8' },
  },

  // PERNAMBUCO — Série A2 (FPF-PE)
  {
    id: 'ibis', name: 'Íbis SC', shortName: 'IBI', state: 'PE', city: 'Paulista',
    stadium: 'Ademir Cunha', capacity: 12000, shieldShape: 'shield', ovr: 62, stateDivision: 2,
    colors: { primary: '#dc2626', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#dc2626', pattern: 'stripes', gkColor: '#047857' },
  },
  {
    id: 'salgueiro', name: 'Salgueiro AC', shortName: 'SAL', state: 'PE', city: 'Salgueiro',
    stadium: 'Cornélio de Barros', capacity: 12070, shieldShape: 'shield', ovr: 65, stateDivision: 2,
    colors: { primary: '#15803d', secondary: '#dc2626', accent: '#ffffff', shorts: '#15803d', socks: '#ffffff', pattern: 'stripes', gkColor: '#0284c7' },
  },
  {
    id: 'americape', name: 'América-PE', shortName: 'APE', state: 'PE', city: 'Recife',
    stadium: 'Ademir Cunha', capacity: 12000, shieldShape: 'shield', ovr: 64, stateDivision: 2,
    colors: { primary: '#15803d', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#15803d', pattern: 'solid', gkColor: '#1e293b' },
  },
  {
    id: 'afogados', name: 'Afogados FC', shortName: 'AFO', state: 'PE', city: 'Afogados da Ingazeira',
    stadium: 'Vianão', capacity: 7000, shieldShape: 'shield', ovr: 64, stateDivision: 2,
    colors: { primary: '#dc2626', secondary: '#ffffff', accent: '#0284c7', shorts: '#ffffff', socks: '#dc2626', pattern: 'solid', gkColor: '#ca8a04' },
  },

  // CEARÁ — Série B (FCF-CE)
  {
    id: 'icasa', name: 'ADRC Icasa', shortName: 'ICA', state: 'CE', city: 'Juazeiro do Norte',
    stadium: 'Romeirão', capacity: 16000, shieldShape: 'shield', ovr: 66, stateDivision: 2,
    colors: { primary: '#15803d', secondary: '#ffffff', accent: '#facc15', shorts: '#ffffff', socks: '#15803d', pattern: 'solid', gkColor: '#1e293b' },
  },
  {
    id: 'atleticoce', name: 'Atlético Cearense', shortName: 'ACE', state: 'CE', city: 'Fortaleza',
    stadium: 'Domingão', capacity: 10500, shieldShape: 'shield', ovr: 65, stateDivision: 2,
    colors: { primary: '#dc2626', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#dc2626', pattern: 'hoops', gkColor: '#0284c7' },
  },
  {
    id: 'caucaia', name: 'Caucaia EC', shortName: 'CAU', state: 'CE', city: 'Caucaia',
    stadium: 'Raimundão', capacity: 7800, shieldShape: 'shield', ovr: 64, stateDivision: 2,
    colors: { primary: '#dc2626', secondary: '#ffffff', accent: '#facc15', shorts: '#dc2626', socks: '#ffffff', pattern: 'solid', gkColor: '#047857' },
  },
  {
    id: 'guaranysobral', name: 'Guarany de Sobral', shortName: 'GSO', state: 'CE', city: 'Sobral',
    stadium: 'Junco', capacity: 8584, shieldShape: 'shield', ovr: 64, stateDivision: 2,
    colors: { primary: '#dc2626', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#dc2626', pattern: 'stripes', gkColor: '#0284c7' },
  },

  // GOIÁS — Divisão de Acesso (FGF-GO)
  {
    id: 'goiania', name: 'Goiânia EC', shortName: 'GEC', state: 'GO', city: 'Goiânia',
    stadium: 'Serra Dourada', capacity: 42000, shieldShape: 'shield', ovr: 66, stateDivision: 2,
    colors: { primary: '#111111', secondary: '#ffffff', accent: '#94a3b8', shorts: '#111111', socks: '#ffffff', pattern: 'stripes', gkColor: '#b91c1c' },
  },
  {
    id: 'anapolina', name: 'AA Anapolina', shortName: 'ANP', state: 'GO', city: 'Anápolis',
    stadium: 'Jonas Duarte', capacity: 14400, shieldShape: 'shield', ovr: 65, stateDivision: 2,
    colors: { primary: '#dc2626', secondary: '#ffffff', accent: '#111111', shorts: '#ffffff', socks: '#dc2626', pattern: 'solid', gkColor: '#0284c7' },
  },
  {
    id: 'ipora', name: 'Iporá EC', shortName: 'IPO', state: 'GO', city: 'Iporá',
    stadium: 'Ferreirão', capacity: 3500, shieldShape: 'shield', ovr: 64, stateDivision: 2,
    colors: { primary: '#dc2626', secondary: '#0284c7', accent: '#ffffff', shorts: '#0284c7', socks: '#dc2626', pattern: 'solid', gkColor: '#047857' },
  },
  {
    id: 'jataiense', name: 'AE Jataiense', shortName: 'JAT', state: 'GO', city: 'Jataí',
    stadium: 'Arapucão', capacity: 15000, shieldShape: 'shield', ovr: 64, stateDivision: 2,
    colors: { primary: '#15803d', secondary: '#ffffff', accent: '#facc15', shorts: '#15803d', socks: '#ffffff', pattern: 'solid', gkColor: '#1e293b' },
  },

  // PARÁ — Série B1 (FPF-PA)
  {
    id: 'castanhal', name: 'Castanhal EC', shortName: 'CST', state: 'PA', city: 'Castanhal',
    stadium: 'Modelão', capacity: 4200, shieldShape: 'shield', ovr: 65, stateDivision: 2,
    colors: { primary: '#facc15', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#facc15', pattern: 'solid', gkColor: '#1d4ed8' },
  },
  {
    id: 'bragantinopa', name: 'Bragantino-PA', shortName: 'BPA', state: 'PA', city: 'Bragança',
    stadium: 'Diogão', capacity: 5000, shieldShape: 'shield', ovr: 64, stateDivision: 2,
    colors: { primary: '#0284c7', secondary: '#ffffff', accent: '#0f172a', shorts: '#ffffff', socks: '#0284c7', pattern: 'stripes', gkColor: '#b91c1c' },
  },
  {
    id: 'cameta', name: 'Cametá SC', shortName: 'CAM-PA', state: 'PA', city: 'Cametá',
    stadium: 'Parque do Bacurau', capacity: 10230, shieldShape: 'shield', ovr: 64, stateDivision: 2,
    colors: { primary: '#0284c7', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#0284c7', pattern: 'solid', gkColor: '#047857' },
  },
  {
    id: 'saofranciscopa', name: 'São Francisco-PA', shortName: 'SFP', state: 'PA', city: 'Santarém',
    stadium: 'Colosso do Tapajós', capacity: 8500, shieldShape: 'shield', ovr: 63, stateDivision: 2,
    colors: { primary: '#0284c7', secondary: '#ffffff', accent: '#93c5fd', shorts: '#0284c7', socks: '#ffffff', pattern: 'solid', gkColor: '#ca8a04' },
  },

  // DEMAIS ESTADOS — 2ª DIVISÃO ESTADUAL & CLUBES SEM DIVISÃO NACIONAL
  // ES
  { id: 'serraes', name: 'SD Serra', shortName: 'SER-ES', state: 'ES', city: 'Serra', stadium: 'Robertão', capacity: 2000, shieldShape: 'shield', ovr: 64, stateDivision: 2, colors: { primary: '#7f1d1d', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#7f1d1d', pattern: 'solid', gkColor: '#0284c7' } },
  { id: 'estreladonorte', name: 'Estrela do Norte', shortName: 'EST', state: 'ES', city: 'Cachoeiro de Itapemirim', stadium: 'Sumaré', capacity: 6000, shieldShape: 'shield', ovr: 64, stateDivision: 2, colors: { primary: '#111111', secondary: '#ffffff', accent: '#94a3b8', shorts: '#111111', socks: '#ffffff', pattern: 'stripes', gkColor: '#047857' } },
  { id: 'vilavelhense', name: 'Vilavelhense FC', shortName: 'VVL', state: 'ES', city: 'Vila Velha', stadium: 'Engenheiro Araripe', capacity: 7700, shieldShape: 'shield', ovr: 62, stateDivision: 2, colors: { primary: '#0284c7', secondary: '#ffffff', accent: '#0f172a', shorts: '#0284c7', socks: '#ffffff', pattern: 'solid', gkColor: '#b91c1c' } },
  { id: 'capixabasc', name: 'Capixaba SC', shortName: 'CPX', state: 'ES', city: 'Vargem Alta', stadium: 'Kleber Andrade', capacity: 21000, shieldShape: 'shield', ovr: 62, stateDivision: 2, colors: { primary: '#15803d', secondary: '#ffffff', accent: '#facc15', shorts: '#15803d', socks: '#ffffff', pattern: 'solid', gkColor: '#1e293b' } },

  // AL
  { id: 'coruripe', name: 'AA Coruripe', shortName: 'COR-AL', state: 'AL', city: 'Coruripe', stadium: 'Gerson Amaral', capacity: 7000, shieldShape: 'shield', ovr: 64, stateDivision: 2, colors: { primary: '#15803d', secondary: '#ffffff', accent: '#facc15', shorts: '#ffffff', socks: '#15803d', pattern: 'solid', gkColor: '#1e293b' } },
  { id: 'cseal', name: 'CSE Palmeira', shortName: 'CSE', state: 'AL', city: 'Palmeira dos Índios', stadium: 'Juca Sampaio', capacity: 7000, shieldShape: 'shield', ovr: 64, stateDivision: 2, colors: { primary: '#dc2626', secondary: '#15803d', accent: '#ffffff', shorts: '#15803d', socks: '#dc2626', pattern: 'stripes', gkColor: '#0284c7' } },
  { id: 'penedense', name: 'SC Penedense', shortName: 'PEN', state: 'AL', city: 'Penedo', stadium: 'Alfredo Leahy', capacity: 6000, shieldShape: 'shield', ovr: 63, stateDivision: 2, colors: { primary: '#dc2626', secondary: '#ffffff', accent: '#111111', shorts: '#ffffff', socks: '#dc2626', pattern: 'solid', gkColor: '#047857' } },
  { id: 'cruzeiroal', name: 'Cruzeiro-AL', shortName: 'CRU-AL', state: 'AL', city: 'Arapiraca', stadium: 'Coaracy da Mata', capacity: 12000, shieldShape: 'circle', ovr: 62, stateDivision: 2, colors: { primary: '#1d4ed8', secondary: '#ffffff', accent: '#93c5fd', shorts: '#1d4ed8', socks: '#ffffff', pattern: 'solid', gkColor: '#ca8a04' } },

  // RN
  { id: 'globofc', name: 'Globo FC', shortName: 'GLO', state: 'RN', city: 'Ceará-Mirim', stadium: 'Barrettão', capacity: 10000, shieldShape: 'circle', ovr: 64, stateDivision: 2, colors: { primary: '#dc2626', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#dc2626', pattern: 'solid', gkColor: '#0284c7' } },
  { id: 'baraunas', name: 'ACEC Baraúnas', shortName: 'BAR-RN', state: 'RN', city: 'Mossoró', stadium: 'Nogueirão', capacity: 4000, shieldShape: 'shield', ovr: 63, stateDivision: 2, colors: { primary: '#15803d', secondary: '#dc2626', accent: '#ffffff', shorts: '#ffffff', socks: '#15803d', pattern: 'stripes', gkColor: '#1e293b' } },
  { id: 'forcaeluz', name: 'Força e Luz', shortName: 'FEL', state: 'RN', city: 'Natal', stadium: 'Barrettão', capacity: 10000, shieldShape: 'shield', ovr: 62, stateDivision: 2, colors: { primary: '#0284c7', secondary: '#facc15', accent: '#ffffff', shorts: '#0284c7', socks: '#facc15', pattern: 'solid', gkColor: '#b91c1c' } },
  { id: 'alecrim', name: 'Alecrim FC', shortName: 'ALE', state: 'RN', city: 'Natal', stadium: 'Frasqueirão', capacity: 15082, shieldShape: 'shield', ovr: 63, stateDivision: 2, colors: { primary: '#15803d', secondary: '#ffffff', accent: '#d4af37', shorts: '#ffffff', socks: '#15803d', pattern: 'solid', gkColor: '#0284c7' } },

  // PB
  { id: 'nacionalpatos', name: 'Nacional de Patos', shortName: 'NAP', state: 'PB', city: 'Patos', stadium: 'José Cavalcanti', capacity: 4500, shieldShape: 'shield', ovr: 64, stateDivision: 2, colors: { primary: '#15803d', secondary: '#ffffff', accent: '#facc15', shorts: '#15803d', socks: '#ffffff', pattern: 'solid', gkColor: '#1e293b' } },
  { id: 'autoesporte', name: 'Auto Esporte-PB', shortName: 'AUT', state: 'PB', city: 'João Pessoa', stadium: 'Almeidão', capacity: 25770, shieldShape: 'shield', ovr: 63, stateDivision: 2, colors: { primary: '#dc2626', secondary: '#ffffff', accent: '#111111', shorts: '#ffffff', socks: '#dc2626', pattern: 'solid', gkColor: '#0284c7' } },
  { id: 'csppb', name: 'CSP João Pessoa', shortName: 'CSP', state: 'PB', city: 'João Pessoa', stadium: 'Almeidão', capacity: 25770, shieldShape: 'shield', ovr: 63, stateDivision: 2, colors: { primary: '#facc15', secondary: '#1d4ed8', accent: '#ffffff', shorts: '#1d4ed8', socks: '#facc15', pattern: 'solid', gkColor: '#047857' } },
  { id: 'atleticocajazeirense', name: 'Atlético Cajazeirense', shortName: 'ACA', state: 'PB', city: 'Cajazeiras', stadium: 'Perpetão', capacity: 4500, shieldShape: 'shield', ovr: 62, stateDivision: 2, colors: { primary: '#0284c7', secondary: '#ffffff', accent: '#0f172a', shorts: '#0284c7', socks: '#ffffff', pattern: 'solid', gkColor: '#b91c1c' } },

  // MA
  { id: 'tuntum', name: 'Tuntum EC', shortName: 'TUN-MA', state: 'MA', city: 'Tuntum', stadium: 'Rafael Seabra', capacity: 7000, shieldShape: 'shield', ovr: 64, stateDivision: 2, colors: { primary: '#15803d', secondary: '#facc15', accent: '#ffffff', shorts: '#15803d', socks: '#facc15', pattern: 'solid', gkColor: '#1e293b' } },
  { id: 'bacabal', name: 'Bacabal EC', shortName: 'BEC', state: 'MA', city: 'Bacabal', stadium: 'Correão-MA', capacity: 9500, shieldShape: 'shield', ovr: 63, stateDivision: 2, colors: { primary: '#1d4ed8', secondary: '#ffffff', accent: '#93c5fd', shorts: '#1d4ed8', socks: '#ffffff', pattern: 'solid', gkColor: '#b91c1c' } },
  { id: 'cordino', name: 'Cordino EC', shortName: 'CRD', state: 'MA', city: 'Barra do Corda', stadium: 'Leandrão', capacity: 1200, shieldShape: 'shield', ovr: 63, stateDivision: 2, colors: { primary: '#facc15', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#facc15', pattern: 'solid', gkColor: '#0284c7' } },
  { id: 'iape', name: 'IAPE São Luís', shortName: 'IAP-MA', state: 'MA', city: 'São Luís', stadium: 'Nhozinho Santos', capacity: 11429, shieldShape: 'shield', ovr: 62, stateDivision: 2, colors: { primary: '#dc2626', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#dc2626', pattern: 'solid', gkColor: '#047857' } },

  // SE
  { id: 'falcon', name: 'Falcon FC', shortName: 'FAL', state: 'SE', city: 'Barra dos Coqueiros', stadium: 'João Cruz', capacity: 2000, shieldShape: 'shield', ovr: 64, stateDivision: 2, colors: { primary: '#111111', secondary: '#facc15', accent: '#ffffff', shorts: '#111111', socks: '#facc15', pattern: 'solid', gkColor: '#0284c7' } },
  { id: 'atleticogloriense', name: 'Atlético Gloriense', shortName: 'AGL', state: 'SE', city: 'Nossa Senhora da Glória', stadium: 'Editon Oliveira', capacity: 3000, shieldShape: 'shield', ovr: 63, stateDivision: 2, colors: { primary: '#0284c7', secondary: '#facc15', accent: '#ffffff', shorts: '#0284c7', socks: '#facc15', pattern: 'solid', gkColor: '#b91c1c' } },
  { id: 'estanciano', name: 'Estanciano EC', shortName: 'EST-SE', state: 'SE', city: 'Estância', stadium: 'Francão', capacity: 8000, shieldShape: 'shield', ovr: 62, stateDivision: 2, colors: { primary: '#facc15', secondary: '#15803d', accent: '#ffffff', shorts: '#15803d', socks: '#facc15', pattern: 'solid', gkColor: '#1e293b' } },
  { id: 'freipaulistano', name: 'Frei Paulistano', shortName: 'FPA', state: 'SE', city: 'Frei Paulo', stadium: 'Titão', capacity: 4000, shieldShape: 'shield', ovr: 62, stateDivision: 2, colors: { primary: '#15803d', secondary: '#ffffff', accent: '#facc15', shorts: '#ffffff', socks: '#15803d', pattern: 'solid', gkColor: '#1e3a8a' } },

  // PI
  { id: 'quatrodejulho', name: '4 de Julho EC', shortName: '4DJ', state: 'PI', city: 'Piripiri', stadium: 'Arena Ytacoatiara', capacity: 5830, shieldShape: 'shield', ovr: 65, stateDivision: 2, colors: { primary: '#dc2626', secondary: '#ffffff', accent: '#111111', shorts: '#ffffff', socks: '#dc2626', pattern: 'solid', gkColor: '#0284c7' } },
  { id: 'oeirense', name: 'AE Oeirense', shortName: 'OEI', state: 'PI', city: 'Oeiras', stadium: 'Gerson Campos', capacity: 4000, shieldShape: 'shield', ovr: 63, stateDivision: 2, colors: { primary: '#1d4ed8', secondary: '#facc15', accent: '#ffffff', shorts: '#1d4ed8', socks: '#facc15', pattern: 'solid', gkColor: '#047857' } },
  { id: 'piauiec', name: 'Piauí EC', shortName: 'PIA', state: 'PI', city: 'Teresina', stadium: 'Albertão', capacity: 52296, shieldShape: 'shield', ovr: 63, stateDivision: 2, colors: { primary: '#dc2626', secondary: '#ffffff', accent: '#111111', shorts: '#ffffff', socks: '#dc2626', pattern: 'stripes', gkColor: '#1e293b' } },
  { id: 'flamengopi', name: 'Flamengo-PI', shortName: 'FPI-R', state: 'PI', city: 'Teresina', stadium: 'Albertão', capacity: 52296, shieldShape: 'shield', ovr: 63, stateDivision: 2, colors: { primary: '#dc2626', secondary: '#111111', accent: '#ffffff', shorts: '#ffffff', socks: '#dc2626', pattern: 'hoops', gkColor: '#0284c7' } },

  // AM
  { id: 'fastclube', name: 'Fast Clube', shortName: 'FAS', state: 'AM', city: 'Manaus', stadium: 'Colina', capacity: 10000, shieldShape: 'shield', ovr: 65, stateDivision: 2, colors: { primary: '#dc2626', secondary: '#1d4ed8', accent: '#ffffff', shorts: '#1d4ed8', socks: '#dc2626', pattern: 'stripes', gkColor: '#047857' } },
  { id: 'princesasolimo', name: 'Princesa do Solimões', shortName: 'PRI', state: 'AM', city: 'Manacapuru', stadium: 'Gilbertão-AM', capacity: 15000, shieldShape: 'shield', ovr: 65, stateDivision: 2, colors: { primary: '#dc2626', secondary: '#ffffff', accent: '#111111', shorts: '#ffffff', socks: '#dc2626', pattern: 'solid', gkColor: '#0284c7' } },
  { id: 'saoraimundoam', name: 'São Raimundo-AM', shortName: 'SRA', state: 'AM', city: 'Manaus', stadium: 'Colina', capacity: 10000, shieldShape: 'shield', ovr: 64, stateDivision: 2, colors: { primary: '#0284c7', secondary: '#ffffff', accent: '#0f172a', shorts: '#0284c7', socks: '#ffffff', pattern: 'solid', gkColor: '#ca8a04' } },
  { id: 'rioNegroam', name: 'Rio Negro-AM', shortName: 'RNA', state: 'AM', city: 'Manaus', stadium: 'Arena da Amazônia', capacity: 44300, shieldShape: 'classic', ovr: 63, stateDivision: 2, colors: { primary: '#111111', secondary: '#ffffff', accent: '#94a3b8', shorts: '#111111', socks: '#ffffff', pattern: 'stripes', gkColor: '#b91c1c' } },

  // MT
  { id: 'novamutum', name: 'Nova Mutum EC', shortName: 'NMU', state: 'MT', city: 'Nova Mutum', stadium: 'Valdir Doilho Wons', capacity: 1200, shieldShape: 'shield', ovr: 65, stateDivision: 2, colors: { primary: '#0284c7', secondary: '#ffffff', accent: '#0f172a', shorts: '#0284c7', socks: '#ffffff', pattern: 'solid', gkColor: '#b91c1c' } },
  { id: 'dombosco', name: 'CE Dom Bosco', shortName: 'DBO', state: 'MT', city: 'Cuiabá', stadium: 'Arena Pantanal', capacity: 44097, shieldShape: 'shield', ovr: 63, stateDivision: 2, colors: { primary: '#0284c7', secondary: '#ffffff', accent: '#93c5fd', shorts: '#ffffff', socks: '#0284c7', pattern: 'solid', gkColor: '#047857' } },
  { id: 'operariovg', name: 'Operário VG', shortName: 'OVG', state: 'MT', city: 'Várzea Grande', stadium: 'Dito Souza', capacity: 5000, shieldShape: 'shield', ovr: 64, stateDivision: 2, colors: { primary: '#dc2626', secondary: '#15803d', accent: '#ffffff', shorts: '#ffffff', socks: '#15803d', pattern: 'stripes', gkColor: '#1e293b' } },
  { id: 'sinop', name: 'Sinop FC', shortName: 'SIN', state: 'MT', city: 'Sinop', stadium: 'Gigante do Norte', capacity: 13000, shieldShape: 'shield', ovr: 63, stateDivision: 2, colors: { primary: '#0284c7', secondary: '#facc15', accent: '#ffffff', shorts: '#0284c7', socks: '#facc15', pattern: 'solid', gkColor: '#b91c1c' } },

  // MS
  { id: 'comercialms', name: 'EC Comercial-MS', shortName: 'CMS', state: 'MS', city: 'Campo Grande', stadium: 'Morenão', capacity: 44200, shieldShape: 'shield', ovr: 64, stateDivision: 2, colors: { primary: '#dc2626', secondary: '#ffffff', accent: '#111111', shorts: '#ffffff', socks: '#dc2626', pattern: 'solid', gkColor: '#0284c7' } },
  { id: 'aguianegra', name: 'EC Águia Negra', shortName: 'AGN', state: 'MS', city: 'Rio Brilhante', stadium: 'Ninho da Águia', capacity: 8000, shieldShape: 'shield', ovr: 63, stateDivision: 2, colors: { primary: '#dc2626', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#dc2626', pattern: 'stripes', gkColor: '#047857' } },
  { id: 'ivenhema', name: 'Ivinhema FC', shortName: 'IVI', state: 'MS', city: 'Ivinhema', stadium: 'Saraivão', capacity: 5000, shieldShape: 'shield', ovr: 62, stateDivision: 2, colors: { primary: '#0284c7', secondary: '#ffffff', accent: '#0f172a', shorts: '#0284c7', socks: '#ffffff', pattern: 'solid', gkColor: '#ca8a04' } },
  { id: 'naviraiense', name: 'CE Naviraiense', shortName: 'NAV', state: 'MS', city: 'Naviraí', stadium: 'Virotão', capacity: 5000, shieldShape: 'shield', ovr: 62, stateDivision: 2, colors: { primary: '#1d4ed8', secondary: '#ffffff', accent: '#93c5fd', shorts: '#1d4ed8', socks: '#ffffff', pattern: 'solid', gkColor: '#b91c1c' } },

  // DF
  { id: 'realbrasilia', name: 'Real Brasília', shortName: 'RBR-DF', state: 'DF', city: 'Brasília', stadium: 'Defelê', capacity: 1500, shieldShape: 'diamond', ovr: 65, stateDivision: 2, colors: { primary: '#0284c7', secondary: '#ffffff', accent: '#d4af37', shorts: '#0284c7', socks: '#ffffff', pattern: 'solid', gkColor: '#1e293b' } },
  { id: 'sobradinho', name: 'Sobradinho EC', shortName: 'SOB', state: 'DF', city: 'Sobradinho', stadium: 'Augustinho Lima', capacity: 15000, shieldShape: 'shield', ovr: 64, stateDivision: 2, colors: { primary: '#111111', secondary: '#ffffff', accent: '#94a3b8', shorts: '#111111', socks: '#ffffff', pattern: 'stripes', gkColor: '#b91c1c' } },
  { id: 'taguatinga', name: 'Taguatinga EC', shortName: 'TAG', state: 'DF', city: 'Taguatinga', stadium: 'Serejão', capacity: 27000, shieldShape: 'shield', ovr: 63, stateDivision: 2, colors: { primary: '#0284c7', secondary: '#ffffff', accent: '#0f172a', shorts: '#ffffff', socks: '#0284c7', pattern: 'solid', gkColor: '#047857' } },
  { id: 'paranoa', name: 'Paranoá EC', shortName: 'PAR-DF', state: 'DF', city: 'Paranoá', stadium: 'JK', capacity: 6000, shieldShape: 'shield', ovr: 63, stateDivision: 2, colors: { primary: '#facc15', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#facc15', pattern: 'solid', gkColor: '#0284c7' } },

  // TO
  { id: 'palmas', name: 'Palmas FR', shortName: 'PAL-TO', state: 'TO', city: 'Palmas', stadium: 'Nilton Santos-TO', capacity: 12000, shieldShape: 'shield', ovr: 63, stateDivision: 2, colors: { primary: '#0284c7', secondary: '#facc15', accent: '#ffffff', shorts: '#0284c7', socks: '#facc15', pattern: 'solid', gkColor: '#b91c1c' } },
  { id: 'gurupi', name: 'Gurupi EC', shortName: 'GUR', state: 'TO', city: 'Gurupi', stadium: 'Resendão', capacity: 5000, shieldShape: 'shield', ovr: 62, stateDivision: 2, colors: { primary: '#15803d', secondary: '#facc15', accent: '#ffffff', shorts: '#15803d', socks: '#facc15', pattern: 'solid', gkColor: '#1e293b' } },
  { id: 'interporto', name: 'Interporto FC', shortName: 'INT-TO', state: 'TO', city: 'Porto Nacional', stadium: 'General Sampaio', capacity: 2000, shieldShape: 'shield', ovr: 62, stateDivision: 2, colors: { primary: '#1d4ed8', secondary: '#facc15', accent: '#ffffff', shorts: '#1d4ed8', socks: '#facc15', pattern: 'solid', gkColor: '#047857' } },
  { id: 'tocantinsmiracema', name: 'Tocantins EC', shortName: 'TOC', state: 'TO', city: 'Miracema', stadium: 'Castanheirão', capacity: 3000, shieldShape: 'shield', ovr: 61, stateDivision: 2, colors: { primary: '#dc2626', secondary: '#ffffff', accent: '#111111', shorts: '#ffffff', socks: '#dc2626', pattern: 'solid', gkColor: '#0284c7' } },

  // AC
  { id: 'atleticoacreano', name: 'Atlético Acreano', shortName: 'AAC', state: 'AC', city: 'Rio Branco', stadium: 'Arena da Floresta', capacity: 20000, shieldShape: 'shield', ovr: 64, stateDivision: 2, colors: { primary: '#0284c7', secondary: '#ffffff', accent: '#0f172a', shorts: '#0284c7', socks: '#ffffff', pattern: 'solid', gkColor: '#b91c1c' } },
  { id: 'placidodecastro', name: 'Plácido de Castro', shortName: 'PLC', state: 'AC', city: 'Plácido de Castro', stadium: 'Ferreirão-AC', capacity: 3000, shieldShape: 'shield', ovr: 62, stateDivision: 2, colors: { primary: '#15803d', secondary: '#ffffff', accent: '#facc15', shorts: '#15803d', socks: '#ffffff', pattern: 'solid', gkColor: '#1e293b' } },
  { id: 'saofanciscoac', name: 'São Francisco-AC', shortName: 'SFA', state: 'AC', city: 'Rio Branco', stadium: 'Arena da Floresta', capacity: 20000, shieldShape: 'shield', ovr: 62, stateDivision: 2, colors: { primary: '#dc2626', secondary: '#ffffff', accent: '#111111', shorts: '#ffffff', socks: '#dc2626', pattern: 'solid', gkColor: '#047857' } },
  { id: 'adesg', name: 'ADESG Senador Guiomard', shortName: 'ADE', state: 'AC', city: 'Senador Guiomard', stadium: 'Naborzão', capacity: 4000, shieldShape: 'shield', ovr: 61, stateDivision: 2, colors: { primary: '#0284c7', secondary: '#facc15', accent: '#ffffff', shorts: '#0284c7', socks: '#facc15', pattern: 'solid', gkColor: '#b91c1c' } },

  // RO
  { id: 'realariquemes', name: 'Real Ariquemes', shortName: 'RAR', state: 'RO', city: 'Ariquemes', stadium: 'Valerião', capacity: 5000, shieldShape: 'shield', ovr: 63, stateDivision: 2, colors: { primary: '#dc2626', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#dc2626', pattern: 'solid', gkColor: '#0284c7' } },
  { id: 'guapore', name: 'Guaporé FC', shortName: 'GUA-RO', state: 'RO', city: 'Rolim de Moura', stadium: 'Cassolão', capacity: 4000, shieldShape: 'shield', ovr: 62, stateDivision: 2, colors: { primary: '#15803d', secondary: '#ffffff', accent: '#facc15', shorts: '#15803d', socks: '#ffffff', pattern: 'solid', gkColor: '#1e293b' } },
  { id: 'uniaoacoalense', name: 'União Cacoalense', shortName: 'UCA', state: 'RO', city: 'Cacoal', stadium: 'Aglair Tonelli', capacity: 4000, shieldShape: 'shield', ovr: 62, stateDivision: 2, colors: { primary: '#0284c7', secondary: '#ffffff', accent: '#0f172a', shorts: '#0284c7', socks: '#ffffff', pattern: 'solid', gkColor: '#ca8a04' } },
  { id: 'barcelonaRO', name: 'Barcelona-RO', shortName: 'BRO', state: 'RO', city: 'Vilhena', stadium: 'Portal da Amazônia', capacity: 7000, shieldShape: 'shield', ovr: 62, stateDivision: 2, colors: { primary: '#1d4ed8', secondary: '#dc2626', accent: '#facc15', shorts: '#1d4ed8', socks: '#dc2626', pattern: 'stripes', gkColor: '#047857' } },

  // RR
  { id: 'bare', name: 'Baré EC', shortName: 'BAR-RR', state: 'RR', city: 'Boa Vista', stadium: 'Canarinho', capacity: 4556, shieldShape: 'shield', ovr: 63, stateDivision: 2, colors: { primary: '#dc2626', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#dc2626', pattern: 'solid', gkColor: '#0284c7' } },
  { id: 'rionegroRR', name: 'Atlético Roraima', shortName: 'ATR', state: 'RR', city: 'Boa Vista', stadium: 'Canarinho', capacity: 4556, shieldShape: 'shield', ovr: 62, stateDivision: 2, colors: { primary: '#15803d', secondary: '#ffffff', accent: '#facc15', shorts: '#15803d', socks: '#ffffff', pattern: 'solid', gkColor: '#1e293b' } },
  { id: 'riverRR', name: 'River-RR', shortName: 'RIV-RR', state: 'RR', city: 'Boa Vista', stadium: 'Canarinho', capacity: 4556, shieldShape: 'shield', ovr: 61, stateDivision: 2, colors: { primary: '#dc2626', secondary: '#ffffff', accent: '#111111', shorts: '#ffffff', socks: '#dc2626', pattern: 'sash', gkColor: '#047857' } },
  { id: 'progressoRR', name: 'Progresso-RR', shortName: 'PRO-RR', state: 'RR', city: 'Mucajaí', stadium: 'Canarinho', capacity: 4556, shieldShape: 'shield', ovr: 61, stateDivision: 2, colors: { primary: '#0284c7', secondary: '#ffffff', accent: '#0f172a', shorts: '#0284c7', socks: '#ffffff', pattern: 'solid', gkColor: '#ca8a04' } },

  // AP
  { id: 'macapaap', name: 'EC Macapá', shortName: 'MAC-AP', state: 'AP', city: 'Macapá', stadium: 'Zerão', capacity: 13680, shieldShape: 'shield', ovr: 63, stateDivision: 2, colors: { primary: '#0284c7', secondary: '#ffffff', accent: '#0f172a', shorts: '#0284c7', socks: '#ffffff', pattern: 'solid', gkColor: '#b91c1c' } },
  { id: 'oratorioap', name: 'Oratório RC', shortName: 'ORA', state: 'AP', city: 'Macapá', stadium: 'Zerão', capacity: 13680, shieldShape: 'shield', ovr: 63, stateDivision: 2, colors: { primary: '#1d4ed8', secondary: '#facc15', accent: '#ffffff', shorts: '#1d4ed8', socks: '#facc15', pattern: 'solid', gkColor: '#047857' } },
  { id: 'santanap', name: 'Santana EC', shortName: 'SNT-AP', state: 'AP', city: 'Santana', stadium: 'Zerão', capacity: 13680, shieldShape: 'shield', ovr: 61, stateDivision: 2, colors: { primary: '#facc15', secondary: '#111111', accent: '#ffffff', shorts: '#111111', socks: '#facc15', pattern: 'solid', gkColor: '#0284c7' } },
  { id: 'saopauloap', name: 'São Paulo-AP', shortName: 'SPA', state: 'AP', city: 'Macapá', stadium: 'Zerão', capacity: 13680, shieldShape: 'classic', ovr: 61, stateDivision: 2, colors: { primary: '#ffffff', secondary: '#dc2626', accent: '#111111', shorts: '#ffffff', socks: '#dc2626', pattern: 'band', gkColor: '#1e293b' } },
];

export const CUSTOM_CLUBS_STORAGE_KEY = 'fsm_br_custom_clubs_v1';

export interface CustomClubInput {
  id?: string;
  name: string;
  shortName: string;
  regionMode: 'brasil' | 'internacional';
  state: string;
  city: string;
  countryName?: string;
  countryCode?: string;
  continent?: ContinentId;
  leagueId?: string;
  leagueName?: string;
  nationalDivision?: Club['nationalDivision'];
  stateDivision?: 1 | 2 | 3;
  stadium: string;
  capacity: number;
  ovr: number;
  shieldShape: ShieldShape;
  colors: ClubColors;
  customCrest?: CustomCrestConfig;
  customKits?: CustomKitCollection;
  customAnthem?: CustomClubAnthem;
}

const BENCH_TEMPLATE: { number: number; position: PlayerPosition }[] = [
  { number: 12, position: 'GOL' },
  { number: 13, position: 'ZAG' },
  { number: 14, position: 'LD' },
  { number: 15, position: 'VOL' },
  { number: 16, position: 'MEI' },
  { number: 17, position: 'ATA' },
];

export function buildCustomClub(input: CustomClubInput): Club {
  const safeName = input.name.trim() || 'Atlético Mundial FC';
  const safeShort =
    input.shortName
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '')
      .slice(0, 4) || safeName.slice(0, 3).toUpperCase();
  const id = input.id || `custom_club_${Date.now().toString(36)}_${hashString(safeName).toString(36).slice(0, 4)}`;
  const isWorld = input.regionMode === 'internacional';
  const natDiv = isWorld ? undefined : input.nationalDivision ?? 'D';
  const ovr = Math.max(60, Math.min(88, Math.round(input.ovr)));
  const att = Math.min(92, ovr + 1);
  const mid = ovr;
  const def = Math.max(58, ovr - 1);

  const starters = generateSquad(id, ovr);
  const seed = hashString(id + '_bench');
  const bench: SquadPlayer[] = BENCH_TEMPLATE.map((slot, idx) => {
    const h1 = hashString(`${id}-bf-${idx}`);
    const h2 = hashString(`${id}-bl-${idx}`);
    const name = `${FIRST_NAMES[(h1 + seed) % FIRST_NAMES.length]} ${LAST_NAMES[(h2 + idx * 5) % LAST_NAMES.length]}`;
    const playerRating = Math.max(58, Math.min(88, ovr - 3 + (idx % 3)));
    const isAtt = slot.position === 'ATA' || slot.position === 'MEI';
    const isDef = slot.position === 'ZAG' || slot.position === 'LD' || slot.position === 'VOL';
    const isGk = slot.position === 'GOL';
    const mv = Math.max(1.2, Math.round(((playerRating - 55) ** 1.4) * 0.4 * 10) / 10);
    return {
      id: `${id}-p-${slot.number}`,
      number: slot.number,
      name,
      position: slot.position,
      rating: playerRating,
      pace: Math.max(55, Math.min(93, playerRating + (isAtt ? 4 : isGk ? -18 : 1))),
      shooting: Math.max(40, Math.min(91, playerRating + (slot.position === 'ATA' ? 5 : isGk ? -28 : -5))),
      passing: Math.max(55, Math.min(91, playerRating + (slot.position === 'MEI' ? 5 : 0))),
      dribbling: Math.max(45, Math.min(92, playerRating + (isAtt ? 4 : isGk ? -24 : -2))),
      defending: Math.max(35, Math.min(91, playerRating + (isDef ? 4 : isGk ? 3 : -16))),
      physical: Math.max(55, Math.min(90, playerRating)),
      age: 19 + ((h1 + idx * 2) % 9),
      potential: Math.min(92, playerRating + 7),
      marketValue: mv,
      wageThousands: Math.round(mv * 15 + 22),
      contractYears: 2 + (idx % 3),
      releaseClauseMillions: Math.round(mv * 2.4 * 10) / 10,
      onLoanFromClubId: null,
      skinTone: SKIN_TONES[(h1 + idx) % SKIN_TONES.length],
      hairColor: HAIR_COLORS[(h2 + idx) % HAIR_COLORS.length],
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
        matches: 20 + (h1 % 60),
        goals: isGk ? 0 : isAtt ? 8 + (h2 % 20) : 1 + (h2 % 6),
        assists: isGk ? 0 : 2 + (h1 % 12),
        saves: isGk ? 25 + (h1 % 60) : 0,
        tackles: isDef ? 22 + (h2 % 45) : 5 + (h2 % 15),
        titles: 0,
      },
    };
  });

  const awayColors: ClubColors =
    input.customKits?.away ?? {
      ...input.colors,
      primary: input.colors.secondary,
      secondary: input.colors.primary,
      shorts: input.colors.primary,
      socks: input.colors.secondary,
    };
  const homeKitParams = new URLSearchParams({
    id,
    kit: 'home',
    short: safeShort,
    p: input.colors.primary,
    s: input.colors.secondary,
    a: input.colors.accent,
    sh: input.colors.shorts,
    so: input.colors.socks,
    pat: input.colors.pattern,
  });
  const awayKitParams = new URLSearchParams({
    id,
    kit: 'away',
    short: safeShort,
    p: awayColors.primary,
    s: awayColors.secondary,
    a: awayColors.accent,
    sh: awayColors.shorts,
    so: awayColors.socks,
    pat: awayColors.pattern,
  });

  const coords = resolveBrazilClubCoords(id, input.state || 'SP', input.city || 'São Paulo');

  return {
    id,
    name: safeName,
    shortName: safeShort,
    state: isWorld ? 'INT' : input.state || 'SP',
    city: input.city.trim() || (isWorld ? 'Londres' : 'São Paulo'),
    stadium: input.stadium.trim() || `Arena ${safeName}`,
    capacity: Math.max(8000, Math.min(95000, Math.round(input.capacity || 28000))),
    colors: input.colors,
    shieldShape: input.shieldShape,
    customCrest: input.customCrest,
    customKits: input.customKits ?? {
      home: { ...input.colors },
      away: generateContrastAwayKit({ ...input.colors }),
    },
    customAnthem: input.customAnthem,
    nationalDivision: natDiv,
    stateDivision: isWorld ? undefined : input.stateDivision ?? 1,
    countryCode: isWorld ? input.countryCode || 'ENG' : 'BRA',
    countryName: isWorld ? input.countryName || 'Inglaterra' : 'Brasil',
    continent: isWorld ? input.continent || 'Europa' : 'América do Sul',
    leagueId: isWorld ? input.leagueId || 'world_premier' : undefined,
    leagueName: isWorld
      ? input.leagueName || 'Liga Internacional'
      : natDiv === 'sem_divisao'
      ? 'Copa Sem Divisão · Brasil'
      : `Brasileirão Série ${natDiv}`,
    lat: coords.lat,
    lng: coords.lng,
    isWorldClub: isWorld,
    isCustomClub: true,
    crestUrl: input.customCrest
      ? resolveEffectiveClubCrestUrl({
          id,
          name: safeName,
          shortName: safeShort,
          isCustomClub: true,
          colors: input.colors,
          shieldShape: input.shieldShape,
          customCrest: input.customCrest,
          crestUrl: '',
        })
      : '',
    kitHomeUrl: `/api/media/club-kit-image?${homeKitParams.toString()}`,
    kitAwayUrl: `/api/media/club-kit-image?${awayKitParams.toString()}`,
    rating: { att, mid, def, ovr },
    squad: [...starters, ...bench],
  };
}

function loadStoredCustomClubs(): Club[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(CUSTOM_CLUBS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Club[]).map((c) => ({ ...c, isCustomClub: true })) : [];
  } catch {
    return [];
  }
}

function applySavedVisualOverride(club: Club, ov?: ClubVisualOverrideRecord): Club {
  if (!ov) return club;
  const nextShort = (ov.shortName || club.shortName).toUpperCase().slice(0, 4);
  const nextColors = ov.colors ?? club.colors;
  const nextShape = ov.shieldShape ?? club.shieldShape;
  const nextCrest = ov.customCrest ?? club.customCrest;
  const nextKits = ov.customKits ?? club.customKits;
  const nextAnthem = ov.customAnthem ?? club.customAnthem;
  const resolvedCrestUrl = nextCrest
    ? resolveEffectiveClubCrestUrl({
        id: club.id,
        name: club.name,
        shortName: nextShort,
        isCustomClub: club.isCustomClub,
        colors: nextColors,
        shieldShape: nextShape,
        customCrest: nextCrest,
        crestUrl: club.crestUrl,
      })
    : club.crestUrl;
  return {
    ...club,
    shortName: nextShort,
    colors: nextColors,
    shieldShape: nextShape,
    customCrest: nextCrest,
    customKits: nextKits,
    customAnthem: nextAnthem,
    crestUrl: resolvedCrestUrl,
    kitHomeUrl: '',
    kitAwayUrl: '',
  };
}

const VISUAL_OVERRIDES_AT_BOOT = loadClubVisualOverrides();
const BRAZILIAN_CLUBS: Club[] = RAW_CLUBS.map(buildClub);
const INITIAL_CUSTOM_CLUBS: Club[] = loadStoredCustomClubs();
export const ONLY_CLUBS: Club[] = [...INITIAL_CUSTOM_CLUBS, ...BRAZILIAN_CLUBS, ...WORLD_CLUBS].map((c) =>
  applySavedVisualOverride(c, VISUAL_OVERRIDES_AT_BOOT[c.id])
);
export const NATIONAL_TEAMS: Club[] = WORLD_CUP_SELECTIONS.map((c) =>
  applySavedVisualOverride(c, VISUAL_OVERRIDES_AT_BOOT[c.id])
);
export const CLUBS: Club[] = [...ONLY_CLUBS, ...NATIONAL_TEAMS];
export const CLUBS_BY_ID: Record<string, Club> = Object.fromEntries(CLUBS.map((c) => [c.id, c]));

export function getCustomClubs(): Club[] {
  return CLUBS.filter((c) => c.isCustomClub || c.id.startsWith('custom_club_'));
}

export function registerCustomClub(club: Club, persist = true): Club {
  const normalized: Club = { ...club, isCustomClub: true };
  CLUBS_BY_ID[normalized.id] = normalized;
  const idxOnly = ONLY_CLUBS.findIndex((c) => c.id === normalized.id);
  if (idxOnly >= 0) ONLY_CLUBS[idxOnly] = normalized;
  else ONLY_CLUBS.unshift(normalized);

  const idxAll = CLUBS.findIndex((c) => c.id === normalized.id);
  if (idxAll >= 0) CLUBS[idxAll] = normalized;
  else CLUBS.unshift(normalized);

  if (persist && typeof localStorage !== 'undefined') {
    try {
      const existing = loadStoredCustomClubs().filter((c) => c.id !== normalized.id);
      localStorage.setItem(CUSTOM_CLUBS_STORAGE_KEY, JSON.stringify([normalized, ...existing]));
    } catch {
      // ignore storage errors
    }
  }
  return normalized;
}

export function deleteCustomClub(clubId: string): void {
  delete CLUBS_BY_ID[clubId];
  for (let i = ONLY_CLUBS.length - 1; i >= 0; i--) {
    if (ONLY_CLUBS[i].id === clubId) ONLY_CLUBS.splice(i, 1);
  }
  for (let i = CLUBS.length - 1; i >= 0; i--) {
    if (CLUBS[i].id === clubId) CLUBS.splice(i, 1);
  }
  if (typeof localStorage !== 'undefined') {
    try {
      const next = loadStoredCustomClubs().filter((c) => c.id !== clubId);
      localStorage.setItem(CUSTOM_CLUBS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
}

export function saveClubVisualCustomization(
  clubId: string,
  updates: ClubVisualOverrideRecord
): Club | null {
  const base = CLUBS_BY_ID[clubId];
  if (!base) return null;

  const updated = applySavedVisualOverride(base, updates);
  CLUBS_BY_ID[clubId] = updated;

  const idxOnly = ONLY_CLUBS.findIndex((c) => c.id === clubId);
  if (idxOnly >= 0) ONLY_CLUBS[idxOnly] = updated;
  const idxAll = CLUBS.findIndex((c) => c.id === clubId);
  if (idxAll >= 0) CLUBS[idxAll] = updated;
  const idxNat = NATIONAL_TEAMS.findIndex((c) => c.id === clubId);
  if (idxNat >= 0) NATIONAL_TEAMS[idxNat] = updated;

  saveClubVisualOverrideRecord(clubId, updates);

  if ((updated.isCustomClub || updated.id.startsWith('custom_club_')) && typeof localStorage !== 'undefined') {
    try {
      const existing = loadStoredCustomClubs().filter((c) => c.id !== clubId);
      localStorage.setItem(CUSTOM_CLUBS_STORAGE_KEY, JSON.stringify([updated, ...existing]));
    } catch {
      // ignore storage errors
    }
  }
  return updated;
}

export function saveClubCustomAnthem(
  clubId: string,
  customAnthem: CustomClubAnthem
): Club | null {
  const base = CLUBS_BY_ID[clubId];
  if (!base) return null;

  const updated: Club = {
    ...base,
    customAnthem,
  };
  CLUBS_BY_ID[clubId] = updated;

  const idxOnly = ONLY_CLUBS.findIndex((c) => c.id === clubId);
  if (idxOnly >= 0) ONLY_CLUBS[idxOnly] = updated;
  const idxAll = CLUBS.findIndex((c) => c.id === clubId);
  if (idxAll >= 0) CLUBS[idxAll] = updated;
  const idxNat = NATIONAL_TEAMS.findIndex((c) => c.id === clubId);
  if (idxNat >= 0) NATIONAL_TEAMS[idxNat] = updated;

  const existingOverride = loadClubVisualOverrides()[clubId];
  if (existingOverride) {
    saveClubVisualOverrideRecord(clubId, {
      ...existingOverride,
      customAnthem,
    });
  } else {
    saveClubVisualOverrideRecord(clubId, {
      shortName: updated.shortName,
      shieldShape: updated.shieldShape,
      colors: updated.colors,
      customCrest: updated.customCrest ?? resolveClubCrestConfig(updated),
      customKits: updated.customKits ?? {
        home: { ...updated.colors },
        away: generateContrastAwayKit({ ...updated.colors }),
      },
      customAnthem,
    });
  }

  if ((updated.isCustomClub || updated.id.startsWith('custom_club_')) && typeof localStorage !== 'undefined') {
    try {
      const existing = loadStoredCustomClubs().filter((c) => c.id !== clubId);
      localStorage.setItem(CUSTOM_CLUBS_STORAGE_KEY, JSON.stringify([updated, ...existing]));
    } catch {
      // ignore storage errors
    }
  }
  return updated;
}

export { CLUB_VISUAL_OVERRIDES_STORAGE_KEY };

export const SELECOES_COUNTRY_KEY = '__SELECOES__';

export function getTeamCountryKey(team: Club): string {
  return team.isNationalTeam ? SELECOES_COUNTRY_KEY : (team.countryName ?? 'Brasil');
}

export function getTeamCountryLabel(team: Club): string {
  return team.isNationalTeam ? 'Seleções (Copa do Mundo)' : (team.countryName ?? 'Brasil');
}

export interface CountryGroupBucket {
  key: string;
  label: string;
  teams: Club[];
}

export function groupTeamsByCountry(teams: Club[]): CountryGroupBucket[] {
  const buckets = new Map<string, CountryGroupBucket>();
  for (const t of teams) {
    const key = getTeamCountryKey(t);
    const label = getTeamCountryLabel(t);
    const existing = buckets.get(key);
    if (existing) {
      existing.teams.push(t);
    } else {
      buckets.set(key, { key, label, teams: [t] });
    }
  }
  const priorityOrder = [
    'Brasil',
    'Inglaterra',
    'Espanha',
    'Itália',
    'Alemanha',
    'França',
    'Portugal',
    'Países Baixos',
    'Argentina',
    'Estados Unidos',
    'México',
    'Arábia Saudita',
  ];
  return Array.from(buckets.values()).sort((a, b) => {
    if (a.key === SELECOES_COUNTRY_KEY && b.key !== SELECOES_COUNTRY_KEY) return 1;
    if (b.key === SELECOES_COUNTRY_KEY && a.key !== SELECOES_COUNTRY_KEY) return -1;
    const ia = priorityOrder.indexOf(a.key);
    const ib = priorityOrder.indexOf(b.key);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.label.localeCompare(b.label, 'pt-BR');
  });
}

export const ALL_COUNTRY_OPTIONS: { key: string; label: string; count: number }[] = groupTeamsByCountry(
  CLUBS
).map((g) => ({ key: g.key, label: g.label, count: g.teams.length }));

export const CLUB_ONLY_COUNTRY_OPTIONS: { key: string; label: string; count: number }[] =
  groupTeamsByCountry(ONLY_CLUBS).map((g) => ({ key: g.key, label: g.label, count: g.teams.length }));

const BRAZIL_COMPETITIONS: Competition[] = [
  // ==================== NACIONAIS (ATUALIZADO 2027 PÓS-TEMPORADA 2026) ====================
  {
    id: 'brasileirao_a',
    name: 'Brasileirão Série A 2027',
    shortName: 'SÉRIE A',
    category: 'nacional',
    format: 'league',
    trophyColor: '#fbbf24',
    accentColor: '#16a34a',
    clubIds: [
      'flamengo', 'palmeiras', 'cruzeiro', 'fluminense', 'athleticopr', 'bahia',
      'atleticomg', 'bragantino', 'santos', 'vasco', 'saopaulo', 'coritiba',
      'vitoria', 'gremio', 'mirassol', 'corinthians', 'novorizontino', 'juventude',
      'vilanovago', 'fortaleza',
    ],
    description: 'Elite atualizada da Série A 2027 com os acessos de Novorizontino (campeão da B), Juventude (vice), Vila Nova e Fortaleza.',
  },
  {
    id: 'brasileirao_b',
    name: 'Brasileirão Série B 2027',
    shortName: 'SÉRIE B',
    category: 'nacional',
    format: 'league',
    trophyColor: '#e2e8f0',
    accentColor: '#2563eb',
    clubIds: [
      'botafogo', 'internacional', 'remo', 'chapecoense', 'athleticmg', 'atleticogo',
      'botafogosp', 'ceara', 'crb', 'criciuma', 'cuiaba', 'goias',
      'nautico', 'operariopr', 'saobernardo', 'sport', 'maringa', 'ferroviariasp',
      'interlimeira', 'santacruz',
    ],
    description: 'Série B 2027 (2 acessos diretos + playoffs do 3º ao 6º) com Botafogo, Internacional, Remo, Chapecoense e os promovidos Maringá, Ferroviária, Inter de Limeira e Santa Cruz.',
  },
  {
    id: 'brasileirao_c',
    name: 'Brasileirão Série C 2027',
    shortName: 'SÉRIE C',
    category: 'nacional',
    format: 'league',
    trophyColor: '#d97706',
    accentColor: '#0d9488',
    clubIds: [
      'americamg', 'avai', 'londrina', 'pontepreta', 'amazonas', 'anapolis',
      'barrasc', 'botafogopb', 'brusque', 'caxias', 'figueirense', 'floresta',
      'guarani', 'ituano', 'maranhao', 'paysandu', 'voltaredonda', 'ypirangars',
      'uberlandia', 'asa', 'abc', 'gama', 'nacionalam', 'goiatuba',
    ],
    description: 'Série C 2027 com Avaí, Londrina, América-MG e Ponte Preta, além dos 6 acessos da Série D: Uberlândia (campeão), ASA (vice), ABC, Gama, Nacional-AM e Goiatuba.',
  },
  {
    id: 'brasileirao_d',
    name: 'Brasileirão Série D 2027',
    shortName: 'SÉRIE D',
    category: 'nacional',
    format: 'league',
    trophyColor: '#f59e0b',
    accentColor: '#059669',
    clubIds: [
      'confianca', 'itabaiana', 'americarn', 'brasilpelotas', 'brasiliense', 'campinense',
      'csa', 'ferroviario', 'joinville', 'manaus', 'noroeste', 'portuguesa',
      'portuguesarj', 'retro', 'riverpi', 'santoandre', 'tombense', 'treze',
      'veloclube', 'xvpiracicaba',
    ],
    description: 'Série D 2027 (formato expandido para 96 clubes com 6 vagas à Série C) reunindo Confiança, Itabaiana e tradicionais clubes regionais.',
  },
  {
    id: 'copa_do_brasil',
    name: 'Copa do Brasil 2026',
    shortName: 'COPA DO BRASIL',
    category: 'nacional',
    format: 'knockout',
    trophyColor: '#fbbf24',
    accentColor: '#15803d',
    clubIds: [
      'flamengo', 'palmeiras', 'cruzeiro', 'fluminense', 'athleticopr', 'bahia',
      'atleticomg', 'bragantino', 'santos', 'vasco', 'saopaulo', 'coritiba',
      'vitoria', 'botafogo', 'gremio', 'mirassol', 'corinthians', 'internacional',
      'remo', 'chapecoense', 'fortaleza', 'ceara', 'sport', 'juventude',
      'criciuma', 'atleticogo', 'cuiaba', 'goias', 'paysandu', 'nautico',
      'santacruz', 'uberlandia',
    ],
    description: 'Torneio mata-mata nacional oficial 2026 com 32 clubes de todo o país em 5 fases até a final.',
  },
  {
    id: 'supercopa_brasil',
    name: 'Supercopa do Rei 2026',
    shortName: 'SUPERCOPA DO REI',
    category: 'nacional',
    format: 'knockout',
    trophyColor: '#fde047',
    accentColor: '#ca8a04',
    clubIds: ['flamengo', 'corinthians'],
    description: 'Grande Final única reunindo Flamengo (Campeão Brasileiro 2025) e Corinthians (Campeão da Copa do Brasil 2025).',
  },

  {
    id: 'copa_sem_divisao',
    name: 'Copa Nacional — Clubes Sem Divisão',
    shortName: 'COPA SEM DIVISÃO',
    category: 'nacional',
    format: 'knockout',
    divisionBadge: 'Sem Divisão Nacional',
    trophyColor: '#38bdf8',
    accentColor: '#0284c7',
    clubIds: [
      'paranaclube', 'americarj', 'juventussp', 'xvpiracicaba',
      'saocaetano', 'santoandre', 'saobento', 'ipatinga',
      'pelotas', 'marciliodias', 'fluminensedefeira', 'ibis',
      'icasa', 'goiania', 'castanhal', 'olaria',
      'resende', 'caldense', 'democratagv', 'hercilioluz',
      'salgueiro', 'anapolina', 'fastclube', 'bangu',
      'madureira', 'boavista', 'aguasanta', 'motoclub',
      'sergipe', 'riverpi', 'desportivaes', 'realbrasilia',
    ],
    description: 'Mata-mata nacional reunindo 32 clubes tradicionais sem divisão no Brasileirão (A, B, C ou D), como Paraná Clube, America-RJ, Juventus-SP, XV de Piracicaba e Íbis.',
  },

  // ==================== TODOS OS 27 ESTADUAIS & SUAS DIVISÕES (A1, A2, A3, MÓDULO II, 2ª DIVISÃO) ====================
  // SUDESTE — SÃO PAULO (FPF)
  {
    id: 'est_sp', name: 'Paulistão Série A1', shortName: 'PAULISTA A1',
    category: 'estadual', format: 'league', region: 'Sudeste', stateCode: 'SP', stateName: 'São Paulo', federation: 'FPF',
    stateDivisionLevel: 1, divisionBadge: '1ª Divisão · Série A1',
    trophyColor: '#fbbf24', accentColor: '#dc2626',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'SP' && (c.stateDivision ?? 1) === 1).map((c) => c.id),
    description: 'Elite oficial do Campeonato Paulista sob chancela da FPF.',
  },
  {
    id: 'est_sp_a2', name: 'Paulistão Série A2', shortName: 'PAULISTA A2',
    category: 'estadual', format: 'league', region: 'Sudeste', stateCode: 'SP', stateName: 'São Paulo', federation: 'FPF',
    stateDivisionLevel: 2, divisionBadge: '2ª Divisão · Série A2',
    trophyColor: '#94a3b8', accentColor: '#b91c1c',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'SP' && c.stateDivision === 2).map((c) => c.id),
    description: 'Segunda divisão estadual com Juventus-SP, XV de Piracicaba, São Caetano, Santo André e Taubaté.',
  },
  {
    id: 'est_sp_a3', name: 'Paulistão Série A3', shortName: 'PAULISTA A3',
    category: 'estadual', format: 'league', region: 'Sudeste', stateCode: 'SP', stateName: 'São Paulo', federation: 'FPF',
    stateDivisionLevel: 3, divisionBadge: '3ª Divisão · Série A3',
    trophyColor: '#d97706', accentColor: '#0f766e',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'SP' && c.stateDivision === 3).map((c) => c.id),
    description: 'Terceira divisão paulista com Marília, Comercial-RP, Paulista, Nacional-SP e XV de Jaú.',
  },

  // SUDESTE — RIO DE JANEIRO (FERJ)
  {
    id: 'est_rj', name: 'Carioca Série A1 (Elite)', shortName: 'CARIOCA A1',
    category: 'estadual', format: 'league', region: 'Sudeste', stateCode: 'RJ', stateName: 'Rio de Janeiro', federation: 'FERJ',
    stateDivisionLevel: 1, divisionBadge: '1ª Divisão · Série A1',
    trophyColor: '#38bdf8', accentColor: '#0284c7',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'RJ' && (c.stateDivision ?? 1) === 1).map((c) => c.id),
    description: 'Taça Guanabara e elite dos clássicos cariocas na FERJ.',
  },
  {
    id: 'est_rj_a2', name: 'Carioca Série A2', shortName: 'CARIOCA A2',
    category: 'estadual', format: 'league', region: 'Sudeste', stateCode: 'RJ', stateName: 'Rio de Janeiro', federation: 'FERJ',
    stateDivisionLevel: 2, divisionBadge: '2ª Divisão · Série A2',
    trophyColor: '#94a3b8', accentColor: '#0369a1',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'RJ' && c.stateDivision === 2).map((c) => c.id),
    description: 'Segunda divisão do Rio com America-RJ, Olaria, Resende, Macaé, Cabofriense e Americano.',
  },
  {
    id: 'est_rj_b1', name: 'Carioca Série B1', shortName: 'CARIOCA B1',
    category: 'estadual', format: 'league', region: 'Sudeste', stateCode: 'RJ', stateName: 'Rio de Janeiro', federation: 'FERJ',
    stateDivisionLevel: 3, divisionBadge: '3ª Divisão · Série B1',
    trophyColor: '#d97706', accentColor: '#1e3a8a',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'RJ' && c.stateDivision === 3).map((c) => c.id),
    description: 'Terceira divisão carioca com São Cristóvão, Bonsucesso, Goytacaz e Duque de Caxias.',
  },

  // SUDESTE — MINAS GERAIS (FMF)
  {
    id: 'est_mg', name: 'Mineiro Módulo I', shortName: 'MINEIRO I',
    category: 'estadual', format: 'league', region: 'Sudeste', stateCode: 'MG', stateName: 'Minas Gerais', federation: 'FMF',
    stateDivisionLevel: 1, divisionBadge: '1ª Divisão · Módulo I',
    trophyColor: '#fbbf24', accentColor: '#dc2626',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'MG' && (c.stateDivision ?? 1) === 1).map((c) => c.id),
    description: 'Primeira divisão mineira da FMF com Arena MRV, Mineirão e Independência.',
  },
  {
    id: 'est_mg_m2', name: 'Mineiro Módulo II', shortName: 'MINEIRO II',
    category: 'estadual', format: 'league', region: 'Sudeste', stateCode: 'MG', stateName: 'Minas Gerais', federation: 'FMF',
    stateDivisionLevel: 2, divisionBadge: '2ª Divisão · Módulo II',
    trophyColor: '#94a3b8', accentColor: '#991b1b',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'MG' && c.stateDivision === 2).map((c) => c.id),
    description: 'Divisão de acesso de Minas Gerais com Ipatinga, Caldense, Democrata-GV, Boa Esporte e URT.',
  },

  // SUDESTE — ESPÍRITO SANTO (FES)
  {
    id: 'est_es', name: 'Capixaba Série A', shortName: 'CAPIXABA A',
    category: 'estadual', format: 'league', region: 'Sudeste', stateCode: 'ES', stateName: 'Espírito Santo', federation: 'FES',
    stateDivisionLevel: 1, divisionBadge: '1ª Divisão · Série A',
    trophyColor: '#38bdf8', accentColor: '#2563eb',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'ES' && (c.stateDivision ?? 1) === 1).map((c) => c.id),
    description: 'Elite do futebol capixaba no Kleber Andrade e Engenheiro Araripe.',
  },
  {
    id: 'est_es_2', name: 'Capixaba Série B', shortName: 'CAPIXABA B',
    category: 'estadual', format: 'league', region: 'Sudeste', stateCode: 'ES', stateName: 'Espírito Santo', federation: 'FES',
    stateDivisionLevel: 2, divisionBadge: '2ª Divisão · Série B',
    trophyColor: '#94a3b8', accentColor: '#1d4ed8',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'ES' && c.stateDivision === 2).map((c) => c.id),
    description: 'Segunda divisão capixaba com Serra, Estrela do Norte, Vilavelhense e Capixaba SC.',
  },

  // SUL — RIO GRANDE DO SUL (FGF)
  {
    id: 'est_rs', name: 'Gauchão Série A1', shortName: 'GAUCHÃO A1',
    category: 'estadual', format: 'league', region: 'Sul', stateCode: 'RS', stateName: 'Rio Grande do Sul', federation: 'FGF',
    stateDivisionLevel: 1, divisionBadge: '1ª Divisão · Série A1',
    trophyColor: '#fbbf24', accentColor: '#16a34a',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'RS' && (c.stateDivision ?? 1) === 1).map((c) => c.id),
    description: 'Elite dos pampas e o clássico Gre-Nal na tabela oficial da FGF.',
  },
  {
    id: 'est_rs_a2', name: 'Gauchão Série A2 (Acesso)', shortName: 'GAUCHÃO A2',
    category: 'estadual', format: 'league', region: 'Sul', stateCode: 'RS', stateName: 'Rio Grande do Sul', federation: 'FGF',
    stateDivisionLevel: 2, divisionBadge: '2ª Divisão · Acesso',
    trophyColor: '#94a3b8', accentColor: '#15803d',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'RS' && c.stateDivision === 2).map((c) => c.id),
    description: 'Divisão de Acesso gaúcha com Pelotas, Aimoré, Lajeadense, Inter-SM e Passo Fundo.',
  },

  // SUL — PARANÁ (FPF-PR)
  {
    id: 'est_pr', name: 'Paranaense 1ª Divisão', shortName: 'PARANAENSE 1ª',
    category: 'estadual', format: 'league', region: 'Sul', stateCode: 'PR', stateName: 'Paraná', federation: 'FPF-PR',
    stateDivisionLevel: 1, divisionBadge: '1ª Divisão · Ouro',
    trophyColor: '#10b981', accentColor: '#059669',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'PR' && (c.stateDivision ?? 1) === 1).map((c) => c.id),
    description: 'Atletiba e grandes duelos da elite paranaense.',
  },
  {
    id: 'est_pr_2', name: 'Paranaense 2ª Divisão', shortName: 'PARANAENSE 2ª',
    category: 'estadual', format: 'league', region: 'Sul', stateCode: 'PR', stateName: 'Paraná', federation: 'FPF-PR',
    stateDivisionLevel: 2, divisionBadge: '2ª Divisão · Prata',
    trophyColor: '#94a3b8', accentColor: '#047857',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'PR' && c.stateDivision === 2).map((c) => c.id),
    description: 'Divisão de acesso do Paraná com Paraná Clube, Rio Branco-PR, Cianorte e Foz do Iguaçu.',
  },

  // SUL — SANTA CATARINA (FCF)
  {
    id: 'est_sc', name: 'Catarinense Série A', shortName: 'CATARINENSE A',
    category: 'estadual', format: 'league', region: 'Sul', stateCode: 'SC', stateName: 'Santa Catarina', federation: 'FCF',
    stateDivisionLevel: 1, divisionBadge: '1ª Divisão · Série A',
    trophyColor: '#fbbf24', accentColor: '#dc2626',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'SC' && (c.stateDivision ?? 1) === 1).map((c) => c.id),
    description: 'Primeira divisão catarinense da FCF.',
  },
  {
    id: 'est_sc_b', name: 'Catarinense Série B', shortName: 'CATARINENSE B',
    category: 'estadual', format: 'league', region: 'Sul', stateCode: 'SC', stateName: 'Santa Catarina', federation: 'FCF',
    stateDivisionLevel: 2, divisionBadge: '2ª Divisão · Série B',
    trophyColor: '#94a3b8', accentColor: '#991b1b',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'SC' && c.stateDivision === 2).map((c) => c.id),
    description: 'Segunda divisão de Santa Catarina com Marcílio Dias, Hercílio Luz, Concórdia e Metropolitano.',
  },

  // NORDESTE — BAHIA (FBF)
  {
    id: 'est_ba', name: 'Baiano Série A', shortName: 'BAIANO A',
    category: 'estadual', format: 'league', region: 'Nordeste', stateCode: 'BA', stateName: 'Bahia', federation: 'FBF',
    stateDivisionLevel: 1, divisionBadge: '1ª Divisão · Série A',
    trophyColor: '#fbbf24', accentColor: '#2563eb',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'BA' && (c.stateDivision ?? 1) === 1).map((c) => c.id),
    description: 'Emoção do Ba-Vi e elite do futebol baiano na FBF.',
  },
  {
    id: 'est_ba_b', name: 'Baiano Série B', shortName: 'BAIANO B',
    category: 'estadual', format: 'league', region: 'Nordeste', stateCode: 'BA', stateName: 'Bahia', federation: 'FBF',
    stateDivisionLevel: 2, divisionBadge: '2ª Divisão · Série B',
    trophyColor: '#94a3b8', accentColor: '#1d4ed8',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'BA' && c.stateDivision === 2).map((c) => c.id),
    description: 'Divisão de acesso da Bahia com Fluminense de Feira, Vitória da Conquista, Galícia e Jequié.',
  },

  // NORDESTE — PERNAMBUCO (FPF-PE)
  {
    id: 'est_pe', name: 'Pernambucano Série A1', shortName: 'PERNAMBUCO A1',
    category: 'estadual', format: 'league', region: 'Nordeste', stateCode: 'PE', stateName: 'Pernambuco', federation: 'FPF-PE',
    stateDivisionLevel: 1, divisionBadge: '1ª Divisão · Série A1',
    trophyColor: '#fbbf24', accentColor: '#dc2626',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'PE' && (c.stateDivision ?? 1) === 1).map((c) => c.id),
    description: 'O Trio de Ferro do Recife na elite pernambucana.',
  },
  {
    id: 'est_pe_a2', name: 'Pernambucano Série A2', shortName: 'PERNAMBUCO A2',
    category: 'estadual', format: 'league', region: 'Nordeste', stateCode: 'PE', stateName: 'Pernambuco', federation: 'FPF-PE',
    stateDivisionLevel: 2, divisionBadge: '2ª Divisão · Série A2',
    trophyColor: '#94a3b8', accentColor: '#991b1b',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'PE' && c.stateDivision === 2).map((c) => c.id),
    description: 'Segunda divisão pernambucana com Íbis, Salgueiro, América-PE e Afogados.',
  },

  // NORDESTE — CEARÁ (FCF-CE)
  {
    id: 'est_ce', name: 'Cearense Série A', shortName: 'CEARENSE A',
    category: 'estadual', format: 'league', region: 'Nordeste', stateCode: 'CE', stateName: 'Ceará', federation: 'FCF-CE',
    stateDivisionLevel: 1, divisionBadge: '1ª Divisão · Série A',
    trophyColor: '#fbbf24', accentColor: '#16a34a',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'CE' && (c.stateDivision ?? 1) === 1).map((c) => c.id),
    description: 'O Clássico-Rei na Arena Castelão e elite cearense.',
  },
  {
    id: 'est_ce_b', name: 'Cearense Série B', shortName: 'CEARENSE B',
    category: 'estadual', format: 'league', region: 'Nordeste', stateCode: 'CE', stateName: 'Ceará', federation: 'FCF-CE',
    stateDivisionLevel: 2, divisionBadge: '2ª Divisão · Série B',
    trophyColor: '#94a3b8', accentColor: '#15803d',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'CE' && c.stateDivision === 2).map((c) => c.id),
    description: 'Divisão de acesso do Ceará com Icasa, Atlético Cearense, Caucaia e Guarany de Sobral.',
  },

  // NORDESTE — ALAGOAS (FAF)
  {
    id: 'est_al', name: 'Alagoano Série A', shortName: 'ALAGOANO A',
    category: 'estadual', format: 'league', region: 'Nordeste', stateCode: 'AL', stateName: 'Alagoas', federation: 'FAF',
    stateDivisionLevel: 1, divisionBadge: '1ª Divisão · Série A',
    trophyColor: '#38bdf8', accentColor: '#dc2626',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'AL' && (c.stateDivision ?? 1) === 1).map((c) => c.id),
    description: 'Clássico das Multidões no Rei Pelé e elite alagoana.',
  },
  {
    id: 'est_al_2', name: 'Alagoano Série B', shortName: 'ALAGOANO B',
    category: 'estadual', format: 'league', region: 'Nordeste', stateCode: 'AL', stateName: 'Alagoas', federation: 'FAF',
    stateDivisionLevel: 2, divisionBadge: '2ª Divisão · Série B',
    trophyColor: '#94a3b8', accentColor: '#991b1b',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'AL' && c.stateDivision === 2).map((c) => c.id),
    description: 'Segunda divisão alagoana com Coruripe, CSE, Penedense e Cruzeiro-AL.',
  },

  // NORDESTE — RIO GRANDE DO NORTE (FNF)
  {
    id: 'est_rn', name: 'Potiguar 1ª Divisão', shortName: 'POTIGUAR 1ª',
    category: 'estadual', format: 'league', region: 'Nordeste', stateCode: 'RN', stateName: 'Rio Grande do Norte', federation: 'FNF',
    stateDivisionLevel: 1, divisionBadge: '1ª Divisão',
    trophyColor: '#fbbf24', accentColor: '#16a34a',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'RN' && (c.stateDivision ?? 1) === 1).map((c) => c.id),
    description: 'Clássico-Rei potiguar entre ABC, América-RN e rivais da elite.',
  },
  {
    id: 'est_rn_2', name: 'Potiguar 2ª Divisão', shortName: 'POTIGUAR 2ª',
    category: 'estadual', format: 'league', region: 'Nordeste', stateCode: 'RN', stateName: 'Rio Grande do Norte', federation: 'FNF',
    stateDivisionLevel: 2, divisionBadge: '2ª Divisão · Acesso',
    trophyColor: '#94a3b8', accentColor: '#15803d',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'RN' && c.stateDivision === 2).map((c) => c.id),
    description: 'Divisão de acesso do Rio Grande do Norte com Globo FC, Baraúnas, Força e Luz e Alecrim.',
  },

  // NORDESTE — PARAÍBA (FPF-PB)
  {
    id: 'est_pb', name: 'Paraibano 1ª Divisão', shortName: 'PARAIBANO 1ª',
    category: 'estadual', format: 'league', region: 'Nordeste', stateCode: 'PB', stateName: 'Paraíba', federation: 'FPF-PB',
    stateDivisionLevel: 1, divisionBadge: '1ª Divisão',
    trophyColor: '#fbbf24', accentColor: '#dc2626',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'PB' && (c.stateDivision ?? 1) === 1).map((c) => c.id),
    description: 'Elite do futebol paraibano entre João Pessoa, Campina Grande e Sertão.',
  },
  {
    id: 'est_pb_2', name: 'Paraibano 2ª Divisão', shortName: 'PARAIBANO 2ª',
    category: 'estadual', format: 'league', region: 'Nordeste', stateCode: 'PB', stateName: 'Paraíba', federation: 'FPF-PB',
    stateDivisionLevel: 2, divisionBadge: '2ª Divisão · Acesso',
    trophyColor: '#94a3b8', accentColor: '#991b1b',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'PB' && c.stateDivision === 2).map((c) => c.id),
    description: 'Segunda divisão da Paraíba com Nacional de Patos, Auto Esporte, CSP e Atlético Cajazeirense.',
  },

  // NORDESTE — MARANHÃO (FMF-MA)
  {
    id: 'est_ma', name: 'Maranhense Série A', shortName: 'MARANHENSE A',
    category: 'estadual', format: 'league', region: 'Nordeste', stateCode: 'MA', stateName: 'Maranhão', federation: 'FMF-MA',
    stateDivisionLevel: 1, divisionBadge: '1ª Divisão · Série A',
    trophyColor: '#fbbf24', accentColor: '#15803d',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'MA' && (c.stateDivision ?? 1) === 1).map((c) => c.id),
    description: 'Superclássicos maranhenses no Castelão de São Luís.',
  },
  {
    id: 'est_ma_2', name: 'Maranhense Série B', shortName: 'MARANHENSE B',
    category: 'estadual', format: 'league', region: 'Nordeste', stateCode: 'MA', stateName: 'Maranhão', federation: 'FMF-MA',
    stateDivisionLevel: 2, divisionBadge: '2ª Divisão · Série B',
    trophyColor: '#94a3b8', accentColor: '#15803d',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'MA' && c.stateDivision === 2).map((c) => c.id),
    description: 'Divisão de acesso do Maranhão com Tuntum, Bacabal, Cordino e IAPE.',
  },

  // NORDESTE — SERGIPE (FSF)
  {
    id: 'est_se', name: 'Sergipano Série A1', shortName: 'SERGIPANO A1',
    category: 'estadual', format: 'league', region: 'Nordeste', stateCode: 'SE', stateName: 'Sergipe', federation: 'FSF',
    stateDivisionLevel: 1, divisionBadge: '1ª Divisão · Série A1',
    trophyColor: '#fbbf24', accentColor: '#2563eb',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'SE' && (c.stateDivision ?? 1) === 1).map((c) => c.id),
    description: 'Clássico Maior de Sergipe no Batistão e elite estadual.',
  },
  {
    id: 'est_se_2', name: 'Sergipano Série A2', shortName: 'SERGIPANO A2',
    category: 'estadual', format: 'league', region: 'Nordeste', stateCode: 'SE', stateName: 'Sergipe', federation: 'FSF',
    stateDivisionLevel: 2, divisionBadge: '2ª Divisão · Série A2',
    trophyColor: '#94a3b8', accentColor: '#1d4ed8',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'SE' && c.stateDivision === 2).map((c) => c.id),
    description: 'Segunda divisão sergipana com Falcon, Atlético Gloriense, Estanciano e Frei Paulistano.',
  },

  // NORDESTE — PIAUÍ (FFP)
  {
    id: 'est_pi', name: 'Piauiense Série A', shortName: 'PIAUIENSE A',
    category: 'estadual', format: 'league', region: 'Nordeste', stateCode: 'PI', stateName: 'Piauí', federation: 'FFP',
    stateDivisionLevel: 1, divisionBadge: '1ª Divisão · Série A',
    trophyColor: '#fbbf24', accentColor: '#15803d',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'PI' && (c.stateDivision ?? 1) === 1).map((c) => c.id),
    description: 'Elite do futebol do Piauí no Albertão e litoral.',
  },
  {
    id: 'est_pi_2', name: 'Piauiense Série B', shortName: 'PIAUIENSE B',
    category: 'estadual', format: 'league', region: 'Nordeste', stateCode: 'PI', stateName: 'Piauí', federation: 'FFP',
    stateDivisionLevel: 2, divisionBadge: '2ª Divisão · Série B',
    trophyColor: '#94a3b8', accentColor: '#15803d',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'PI' && c.stateDivision === 2).map((c) => c.id),
    description: 'Segunda divisão do Piauí com 4 de Julho, Oeirense, Piauí EC e Flamengo-PI.',
  },

  // CENTRO-OESTE — GOIÁS (FGF-GO)
  {
    id: 'est_go', name: 'Goiano 1ª Divisão', shortName: 'GOIANÃO 1ª',
    category: 'estadual', format: 'league', region: 'Centro-Oeste', stateCode: 'GO', stateName: 'Goiás', federation: 'FGF-GO',
    stateDivisionLevel: 1, divisionBadge: '1ª Divisão · Goianão',
    trophyColor: '#fbbf24', accentColor: '#16a34a',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'GO' && (c.stateDivision ?? 1) === 1).map((c) => c.id),
    description: 'Elite do futebol goiano na capital e interior.',
  },
  {
    id: 'est_go_2', name: 'Goiano Divisão de Acesso', shortName: 'GOIANO 2ª',
    category: 'estadual', format: 'league', region: 'Centro-Oeste', stateCode: 'GO', stateName: 'Goiás', federation: 'FGF-GO',
    stateDivisionLevel: 2, divisionBadge: '2ª Divisão · Acesso',
    trophyColor: '#94a3b8', accentColor: '#15803d',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'GO' && c.stateDivision === 2).map((c) => c.id),
    description: 'Divisão de Acesso de Goiás com Goiânia, Anapolina, Iporá e Jataiense.',
  },

  // CENTRO-OESTE — MATO GROSSO (FMF-MT)
  {
    id: 'est_mt', name: 'Mato-Grossense 1ª Divisão', shortName: 'MT 1ª DIV',
    category: 'estadual', format: 'league', region: 'Centro-Oeste', stateCode: 'MT', stateName: 'Mato Grosso', federation: 'FMF-MT',
    stateDivisionLevel: 1, divisionBadge: '1ª Divisão',
    trophyColor: '#fbbf24', accentColor: '#15803d',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'MT' && (c.stateDivision ?? 1) === 1).map((c) => c.id),
    description: 'Elite pantaneira na Arena Pantanal e interior do MT.',
  },
  {
    id: 'est_mt_2', name: 'Mato-Grossense 2ª Divisão', shortName: 'MT 2ª DIV',
    category: 'estadual', format: 'league', region: 'Centro-Oeste', stateCode: 'MT', stateName: 'Mato Grosso', federation: 'FMF-MT',
    stateDivisionLevel: 2, divisionBadge: '2ª Divisão',
    trophyColor: '#94a3b8', accentColor: '#15803d',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'MT' && c.stateDivision === 2).map((c) => c.id),
    description: 'Segunda divisão de Mato Grosso com Nova Mutum, Dom Bosco, Operário VG e Sinop.',
  },

  // CENTRO-OESTE — MATO GROSSO DO SUL (FFMS)
  {
    id: 'est_ms', name: 'Sul-Mato-Grossense Série A', shortName: 'MS SÉRIE A',
    category: 'estadual', format: 'league', region: 'Centro-Oeste', stateCode: 'MS', stateName: 'Mato Grosso do Sul', federation: 'FFMS',
    stateDivisionLevel: 1, divisionBadge: '1ª Divisão · Série A',
    trophyColor: '#38bdf8', accentColor: '#0284c7',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'MS' && (c.stateDivision ?? 1) === 1).map((c) => c.id),
    description: 'Elite no Morenão e interior sul-mato-grossense.',
  },
  {
    id: 'est_ms_2', name: 'Sul-Mato-Grossense Série B', shortName: 'MS SÉRIE B',
    category: 'estadual', format: 'league', region: 'Centro-Oeste', stateCode: 'MS', stateName: 'Mato Grosso do Sul', federation: 'FFMS',
    stateDivisionLevel: 2, divisionBadge: '2ª Divisão · Série B',
    trophyColor: '#94a3b8', accentColor: '#0369a1',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'MS' && c.stateDivision === 2).map((c) => c.id),
    description: 'Segunda divisão do MS com Comercial-MS, Águia Negra, Ivinhema e Naviraiense.',
  },

  // CENTRO-OESTE — DISTRITO FEDERAL (FFDF)
  {
    id: 'est_df', name: 'Candangão Série A', shortName: 'CANDANGÃO A',
    category: 'estadual', format: 'league', region: 'Centro-Oeste', stateCode: 'DF', stateName: 'Distrito Federal', federation: 'FFDF',
    stateDivisionLevel: 1, divisionBadge: '1ª Divisão · Série A',
    trophyColor: '#fbbf24', accentColor: '#0284c7',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'DF' && (c.stateDivision ?? 1) === 1).map((c) => c.id),
    description: 'Clássico Verde-Amarelo e elite no Mané Garrincha.',
  },
  {
    id: 'est_df_2', name: 'Candangão Série B', shortName: 'CANDANGÃO B',
    category: 'estadual', format: 'league', region: 'Centro-Oeste', stateCode: 'DF', stateName: 'Distrito Federal', federation: 'FFDF',
    stateDivisionLevel: 2, divisionBadge: '2ª Divisão · Série B',
    trophyColor: '#94a3b8', accentColor: '#0369a1',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'DF' && c.stateDivision === 2).map((c) => c.id),
    description: 'Segunda divisão do Distrito Federal com Real Brasília, Sobradinho, Taguatinga e Paranoá.',
  },

  // NORTE — PARÁ (FPF-PA)
  {
    id: 'est_pa', name: 'Parazão Série A', shortName: 'PARAZÃO A',
    category: 'estadual', format: 'league', region: 'Norte', stateCode: 'PA', stateName: 'Pará', federation: 'FPF-PA',
    stateDivisionLevel: 1, divisionBadge: '1ª Divisão · Série A',
    trophyColor: '#38bdf8', accentColor: '#0284c7',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'PA' && (c.stateDivision ?? 1) === 1).map((c) => c.id),
    description: 'O mítico clássico Re-Pa e o calor da torcida paraense.',
  },
  {
    id: 'est_pa_b1', name: 'Parazão Série B1', shortName: 'PARAZÃO B1',
    category: 'estadual', format: 'league', region: 'Norte', stateCode: 'PA', stateName: 'Pará', federation: 'FPF-PA',
    stateDivisionLevel: 2, divisionBadge: '2ª Divisão · Série B1',
    trophyColor: '#94a3b8', accentColor: '#0369a1',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'PA' && c.stateDivision === 2).map((c) => c.id),
    description: 'Segunda divisão do Pará com Castanhal, Bragantino-PA, Cametá e São Francisco-PA.',
  },

  // NORTE — AMAZONAS (FAF-AM)
  {
    id: 'est_am', name: 'Barezão Série A', shortName: 'BAREZÃO A',
    category: 'estadual', format: 'league', region: 'Norte', stateCode: 'AM', stateName: 'Amazonas', federation: 'FAF-AM',
    stateDivisionLevel: 1, divisionBadge: '1ª Divisão · Série A',
    trophyColor: '#fbbf24', accentColor: '#15803d',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'AM' && (c.stateDivision ?? 1) === 1).map((c) => c.id),
    description: 'Duelos na Arena da Amazônia pela elite amazonense.',
  },
  {
    id: 'est_am_2', name: 'Barezão Série B', shortName: 'BAREZÃO B',
    category: 'estadual', format: 'league', region: 'Norte', stateCode: 'AM', stateName: 'Amazonas', federation: 'FAF-AM',
    stateDivisionLevel: 2, divisionBadge: '2ª Divisão · Série B',
    trophyColor: '#94a3b8', accentColor: '#15803d',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'AM' && c.stateDivision === 2).map((c) => c.id),
    description: 'Segunda divisão do Amazonas com Fast Clube, Princesa do Solimões, São Raimundo-AM e Rio Negro-AM.',
  },

  // NORTE — TOCANTINS (FTF)
  {
    id: 'est_to', name: 'Tocantinense 1ª Divisão', shortName: 'TO 1ª DIV',
    category: 'estadual', format: 'league', region: 'Norte', stateCode: 'TO', stateName: 'Tocantins', federation: 'FTF',
    stateDivisionLevel: 1, divisionBadge: '1ª Divisão',
    trophyColor: '#fbbf24', accentColor: '#15803d',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'TO' && (c.stateDivision ?? 1) === 1).map((c) => c.id),
    description: 'Representantes da elite do Tocantins em busca da taça estadual.',
  },
  {
    id: 'est_to_2', name: 'Tocantinense 2ª Divisão', shortName: 'TO 2ª DIV',
    category: 'estadual', format: 'league', region: 'Norte', stateCode: 'TO', stateName: 'Tocantins', federation: 'FTF',
    stateDivisionLevel: 2, divisionBadge: '2ª Divisão',
    trophyColor: '#94a3b8', accentColor: '#15803d',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'TO' && c.stateDivision === 2).map((c) => c.id),
    description: 'Divisão de acesso do Tocantins com Palmas, Gurupi, Interporto e Tocantins EC.',
  },

  // NORTE — ACRE (FFAC)
  {
    id: 'est_ac', name: 'Acreano 1ª Divisão', shortName: 'ACREANO 1ª',
    category: 'estadual', format: 'league', region: 'Norte', stateCode: 'AC', stateName: 'Acre', federation: 'FFAC',
    stateDivisionLevel: 1, divisionBadge: '1ª Divisão',
    trophyColor: '#fbbf24', accentColor: '#15803d',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'AC' && (c.stateDivision ?? 1) === 1).map((c) => c.id),
    description: 'Tradição do Estrelão na Arena da Floresta.',
  },
  {
    id: 'est_ac_2', name: 'Acreano 2ª Divisão', shortName: 'ACREANO 2ª',
    category: 'estadual', format: 'league', region: 'Norte', stateCode: 'AC', stateName: 'Acre', federation: 'FFAC',
    stateDivisionLevel: 2, divisionBadge: '2ª Divisão',
    trophyColor: '#94a3b8', accentColor: '#15803d',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'AC' && c.stateDivision === 2).map((c) => c.id),
    description: 'Segunda divisão do Acre com Atlético Acreano, Plácido de Castro, São Francisco-AC e ADESG.',
  },

  // NORTE — RONDÔNIA (FFER)
  {
    id: 'est_ro', name: 'Rondoniense Série A', shortName: 'RONDONIENSE A',
    category: 'estadual', format: 'league', region: 'Norte', stateCode: 'RO', stateName: 'Rondônia', federation: 'FFER',
    stateDivisionLevel: 1, divisionBadge: '1ª Divisão · Série A',
    trophyColor: '#38bdf8', accentColor: '#0284c7',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'RO' && (c.stateDivision ?? 1) === 1).map((c) => c.id),
    description: 'Elite entre capital e interior de Rondônia.',
  },
  {
    id: 'est_ro_2', name: 'Rondoniense Série B', shortName: 'RONDONIENSE B',
    category: 'estadual', format: 'league', region: 'Norte', stateCode: 'RO', stateName: 'Rondônia', federation: 'FFER',
    stateDivisionLevel: 2, divisionBadge: '2ª Divisão · Série B',
    trophyColor: '#94a3b8', accentColor: '#0369a1',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'RO' && c.stateDivision === 2).map((c) => c.id),
    description: 'Segunda divisão rondoniense com Real Ariquemes, Guaporé, União Cacoalense e Barcelona-RO.',
  },

  // NORTE — RORAIMA (FRF)
  {
    id: 'est_rr', name: 'Roraimense 1ª Divisão', shortName: 'RORAIMENSE 1ª',
    category: 'estadual', format: 'league', region: 'Norte', stateCode: 'RR', stateName: 'Roraima', federation: 'FRF',
    stateDivisionLevel: 1, divisionBadge: '1ª Divisão',
    trophyColor: '#fbbf24', accentColor: '#0284c7',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'RR' && (c.stateDivision ?? 1) === 1).map((c) => c.id),
    description: 'Elite de Boa Vista e do extremo norte do Brasil.',
  },
  {
    id: 'est_rr_2', name: 'Roraimense 2ª Divisão', shortName: 'RORAIMENSE 2ª',
    category: 'estadual', format: 'league', region: 'Norte', stateCode: 'RR', stateName: 'Roraima', federation: 'FRF',
    stateDivisionLevel: 2, divisionBadge: '2ª Divisão',
    trophyColor: '#94a3b8', accentColor: '#0369a1',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'RR' && c.stateDivision === 2).map((c) => c.id),
    description: 'Divisão de acesso de Roraima com Baré, Atlético Roraima, River-RR e Progresso-RR.',
  },

  // NORTE — AMAPÁ (FAF-AP)
  {
    id: 'est_ap', name: 'Amapaense Série A', shortName: 'AMAPAENSE A',
    category: 'estadual', format: 'league', region: 'Norte', stateCode: 'AP', stateName: 'Amapá', federation: 'FAF-AP',
    stateDivisionLevel: 1, divisionBadge: '1ª Divisão · Série A',
    trophyColor: '#fbbf24', accentColor: '#dc2626',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'AP' && (c.stateDivision ?? 1) === 1).map((c) => c.id),
    description: 'Elite do Meio do Mundo no estádio Zerão em Macapá.',
  },
  {
    id: 'est_ap_2', name: 'Amapaense Série B', shortName: 'AMAPAENSE B',
    category: 'estadual', format: 'league', region: 'Norte', stateCode: 'AP', stateName: 'Amapá', federation: 'FAF-AP',
    stateDivisionLevel: 2, divisionBadge: '2ª Divisão · Série B',
    trophyColor: '#94a3b8', accentColor: '#991b1b',
    clubIds: BRAZILIAN_CLUBS.filter((c) => c.state === 'AP' && c.stateDivision === 2).map((c) => c.id),
    description: 'Segunda divisão amapaense com Macapá, Oratório, Santana EC e São Paulo-AP.',
  },
];

export const COMPETITIONS: Competition[] = [
  ...BRAZIL_COMPETITIONS,
  ...WORLD_COMPETITIONS,
  ...WORLD_CUP_COMPETITIONS,
];

export const COMPETITIONS_BY_ID: Record<string, Competition> = Object.fromEntries(
  COMPETITIONS.map((c) => [c.id, c])
);

export function createSeasonState(competition: Competition, userClubId: string): CompetitionSeasonState {
  const clubIds = [...competition.clubIds];
  const standings: StandingRow[] = clubIds.map((clubId) => ({
    clubId,
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    gf: 0,
    ga: 0,
    gd: 0,
    points: 0,
    form: [],
  }));

  const fixtures: Fixture[] = [];

  if (competition.format === 'knockout') {
    // Generate knockout bracket rounds cleanly
    const pairs = Math.floor(clubIds.length / 2);
    for (let i = 0; i < pairs; i++) {
      fixtures.push({
        id: `r1-m${i}`,
        round: 1,
        homeId: clubIds[i * 2],
        awayId: clubIds[i * 2 + 1],
        homeGoals: null,
        awayGoals: null,
        played: false,
      });
    }
    const totalRounds = Math.max(1, Math.round(Math.log2(clubIds.length)));
    return {
      competitionId: competition.id,
      userClubId,
      currentRound: 1,
      totalRounds,
      standings,
      fixtures,
      championId: null,
    };
  }

  // Round-robin schedule (Berger tables)
  const list = [...clubIds];
  if (list.length % 2 !== 0) {
    list.push('__BYE__');
  }
  const n = list.length;
  const totalRounds = n - 1;
  const half = n / 2;

  for (let round = 1; round <= totalRounds; round++) {
    for (let i = 0; i < half; i++) {
      const t1 = list[i];
      const t2 = list[n - 1 - i];
      if (t1 !== '__BYE__' && t2 !== '__BYE__') {
        const flip = (round + i) % 2 === 1;
        fixtures.push({
          id: `r${round}-m${i}`,
          round,
          homeId: flip ? t2 : t1,
          awayId: flip ? t1 : t2,
          homeGoals: null,
          awayGoals: null,
          played: false,
        });
      }
    }
    const last = list.pop()!;
    list.splice(1, 0, last);
  }

  return {
    competitionId: competition.id,
    userClubId,
    currentRound: 1,
    totalRounds,
    standings,
    fixtures,
    championId: null,
  };
}

export function simulateScore(homeClub: Club, awayClub: Club, allowDraw: boolean): [number, number] {
  const diff = (homeClub.rating.ovr + 2 - awayClub.rating.ovr) / 14;
  const homeExp = Math.max(0.4, 1.35 + diff * 0.65);
  const awayExp = Math.max(0.35, 1.15 - diff * 0.55);

  const poisson = (lambda: number) => {
    let L = Math.exp(-lambda);
    let k = 0;
    let p = 1;
    do {
      k++;
      p *= Math.random();
    } while (p > L && k < 7);
    return k - 1;
  };

  let hg = poisson(homeExp);
  let ag = poisson(awayExp);
  if (!allowDraw && hg === ag) {
    if (Math.random() + diff * 0.15 > 0.5) hg += 1;
    else ag += 1;
  }
  return [hg, ag];
}

export function applyMatchResultToSeason(
  season: CompetitionSeasonState,
  competition: Competition,
  fixtureId: string,
  homeGoals: number,
  awayGoals: number,
  shootoutWinnerId?: string
): CompetitionSeasonState {
  const updatedFixtures = season.fixtures.map((f) =>
    f.id === fixtureId ? { ...f, homeGoals, awayGoals, played: true } : f
  );

  // Also simulate all other unplayed fixtures in the current round
  const finalFixtures = updatedFixtures.map((f) => {
    if (f.round === season.currentRound && !f.played) {
      const h = CLUBS_BY_ID[f.homeId];
      const a = CLUBS_BY_ID[f.awayId];
      if (!h || !a) return f;
      const [hg, ag] = simulateScore(h, a, competition.format === 'league');
      return { ...f, homeGoals: hg, awayGoals: ag, played: true };
    }
    return f;
  });

  // Recompute standings from all played fixtures (preserving dynamic promoted/relegated clubs)
  const allClubIds = new Set<string>([
    ...competition.clubIds,
    ...season.standings.map((s) => s.clubId),
  ]);
  const map: Record<string, StandingRow> = {};
  const maxRoundByClub: Record<string, number> = {};
  for (const cid of allClubIds) {
    maxRoundByClub[cid] = 0;
    map[cid] = {
      clubId: cid,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      gf: 0,
      ga: 0,
      gd: 0,
      points: 0,
      form: [],
    };
  }

  for (const f of finalFixtures) {
    if (!f.played || f.homeGoals === null || f.awayGoals === null) continue;
    const hRow = map[f.homeId];
    const aRow = map[f.awayId];
    if (!hRow || !aRow) continue;

    maxRoundByClub[f.homeId] = Math.max(maxRoundByClub[f.homeId] ?? 0, f.round);
    maxRoundByClub[f.awayId] = Math.max(maxRoundByClub[f.awayId] ?? 0, f.round);

    hRow.played++;
    aRow.played++;
    hRow.gf += f.homeGoals;
    hRow.ga += f.awayGoals;
    aRow.gf += f.awayGoals;
    aRow.ga += f.homeGoals;
    hRow.gd = hRow.gf - hRow.ga;
    aRow.gd = aRow.gf - aRow.ga;

    if (f.homeGoals > f.awayGoals) {
      hRow.won++;
      hRow.points += 3;
      hRow.form = [...hRow.form.slice(-4), 'V'];
      aRow.lost++;
      aRow.form = [...aRow.form.slice(-4), 'D'];
    } else if (f.homeGoals < f.awayGoals) {
      aRow.won++;
      aRow.points += 3;
      aRow.form = [...aRow.form.slice(-4), 'V'];
      hRow.lost++;
      hRow.form = [...hRow.form.slice(-4), 'D'];
    } else {
      hRow.drawn++;
      aRow.drawn++;
      hRow.points += 1;
      aRow.points += 1;
      hRow.form = [...hRow.form.slice(-4), 'E'];
      aRow.form = [...aRow.form.slice(-4), 'E'];
    }
  }

  // Handle knockout round progression BEFORE final standings sort so champion ranks #1
  const roundFixtures = finalFixtures.filter((f) => f.round === season.currentRound);
  let nextFixtures = finalFixtures;
  let nextRound = season.currentRound;
  let championId: string | null = season.championId;

  if (competition.format === 'knockout') {
    const winners = roundFixtures.map((f) => {
      const hg = f.homeGoals ?? 0;
      const ag = f.awayGoals ?? 0;
      if (hg > ag) return f.homeId;
      if (ag > hg) return f.awayId;
      if (
        f.id === fixtureId &&
        shootoutWinnerId &&
        (shootoutWinnerId === f.homeId || shootoutWinnerId === f.awayId)
      ) {
        return shootoutWinnerId;
      }
      return f.homeId;
    });
    if (winners.length === 1) {
      championId = winners[0];
    } else if (winners.length > 1) {
      nextRound = season.currentRound + 1;
      const newPairs: Fixture[] = [];
      for (let i = 0; i < Math.floor(winners.length / 2); i++) {
        newPairs.push({
          id: `r${nextRound}-m${i}`,
          round: nextRound,
          homeId: winners[i * 2],
          awayId: winners[i * 2 + 1],
          homeGoals: null,
          awayGoals: null,
          played: false,
        });
      }
      nextFixtures = [...finalFixtures, ...newPairs];
    }
  } else {
    if (season.currentRound < season.totalRounds) {
      nextRound = season.currentRound + 1;
    } else {
      const prelim = Object.values(map).sort((a, b) => {
        if (b.points !== a.points) return b.points - a.points;
        if (b.won !== a.won) return b.won - a.won;
        if (b.gd !== a.gd) return b.gd - a.gd;
        return b.gf - a.gf;
      });
      championId = prelim[0]?.clubId ?? null;
    }
  }

  const sortedStandings = Object.values(map).sort((a, b) => {
    if (competition.format === 'knockout') {
      if (championId === a.clubId && championId !== b.clubId) return -1;
      if (championId === b.clubId && championId !== a.clubId) return 1;
      const ra = maxRoundByClub[a.clubId] ?? 0;
      const rb = maxRoundByClub[b.clubId] ?? 0;
      if (rb !== ra) return rb - ra;
    }
    if (b.points !== a.points) return b.points - a.points;
    if (b.won !== a.won) return b.won - a.won;
    if (b.gd !== a.gd) return b.gd - a.gd;
    return b.gf - a.gf;
  });

  return {
    ...season,
    currentRound: nextRound,
    standings: sortedStandings,
    fixtures: nextFixtures,
    championId,
  };
}

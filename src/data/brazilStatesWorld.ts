import { CLUBS, COMPETITIONS } from './brazilianFootball';
import { BrazilianRegion, Club, Competition } from '../types/football';

export interface BrazilStateWorldInfo {
  code: string; // e.g. 'SP', 'RJ', 'BA'
  name: string;
  region: BrazilianRegion;
  federation: string;
  competitionId: string;
  capital: string;
  description: string;
  clubs: Club[];
  featuredClub: Club;
  biome: {
    skyDay: number;
    skySunset: number;
    skyNight: number;
    groundTint: number;
    plazaTint: number;
    accentHex: string;
    treeLabel: string;
  };
}

const STATE_CAPITALS: Record<string, string> = {
  SP: 'São Paulo',
  RJ: 'Rio de Janeiro',
  MG: 'Belo Horizonte',
  ES: 'Vitória',
  RS: 'Porto Alegre',
  PR: 'Curitiba',
  SC: 'Florianópolis',
  BA: 'Salvador',
  PE: 'Recife',
  CE: 'Fortaleza',
  AL: 'Maceió',
  RN: 'Natal',
  PB: 'João Pessoa',
  MA: 'São Luís',
  SE: 'Aracaju',
  PI: 'Teresina',
  GO: 'Goiânia',
  MT: 'Cuiabá',
  MS: 'Campo Grande',
  DF: 'Brasília',
  PA: 'Belém',
  AM: 'Manaus',
  TO: 'Palmas',
  AC: 'Rio Branco',
  RO: 'Porto Velho',
  RR: 'Boa Vista',
  AP: 'Macapá',
};

function getRegionBiome(region: BrazilianRegion): BrazilStateWorldInfo['biome'] {
  switch (region) {
    case 'Nordeste':
      return {
        skyDay: 0x4fb4f2,
        skySunset: 0xd97342,
        skyNight: 0x0a1626,
        groundTint: 0x2d6d37,
        plazaTint: 0xd9cdb3,
        accentHex: '#f59e0b',
        treeLabel: 'Coqueiros Litorâneos',
      };
    case 'Sul':
      return {
        skyDay: 0x6ba7d6,
        skySunset: 0xc2654c,
        skyNight: 0x09131f,
        groundTint: 0x245b33,
        plazaTint: 0x9aa3ad,
        accentHex: '#38bdf8',
        treeLabel: 'Araucárias do Sul',
      };
    case 'Norte':
      return {
        skyDay: 0x5ab8e8,
        skySunset: 0xd6743c,
        skyNight: 0x081718,
        groundTint: 0x1e5c2b,
        plazaTint: 0xc9b99c,
        accentHex: '#10b981',
        treeLabel: 'Floresta Amazônica',
      };
    case 'Centro-Oeste':
      return {
        skyDay: 0x58b0ea,
        skySunset: 0xe07a36,
        skyNight: 0x0c1322,
        groundTint: 0x3b6830,
        plazaTint: 0xd6c7ae,
        accentHex: '#fbbf24',
        treeLabel: 'Ipês do Cerrado',
      };
    case 'Sudeste':
    default:
      return {
        skyDay: 0x5aaee6,
        skySunset: 0xd26a40,
        skyNight: 0x09121e,
        groundTint: 0x286332,
        plazaTint: 0xb6bec4,
        accentHex: '#10b981',
        treeLabel: 'Palmeiras Imperiais',
      };
  }
}

const stateCompetitions = COMPETITIONS.filter(
  (c): c is Competition & { stateCode: string; stateName: string; region: BrazilianRegion } =>
    c.category === 'estadual' &&
    (c.stateDivisionLevel ?? 1) === 1 &&
    Boolean(c.stateCode && c.stateName && c.region)
);

export const BRAZIL_STATES_WORLD: BrazilStateWorldInfo[] = stateCompetitions.map((comp) => {
  const stateClubs = CLUBS.filter((c) => !c.isWorldClub && c.state === comp.stateCode).sort(
    (a, b) => b.rating.ovr - a.rating.ovr
  );
  const featuredClub = stateClubs[0] ?? CLUBS[0];
  return {
    code: comp.stateCode,
    name: comp.stateName,
    region: comp.region,
    federation: comp.federation ?? `Federação ${comp.stateCode}`,
    competitionId: comp.id,
    capital: STATE_CAPITALS[comp.stateCode] ?? featuredClub.city,
    description: comp.description,
    clubs: stateClubs,
    featuredClub,
    biome: getRegionBiome(comp.region),
  };
});

export const BRAZIL_STATES_BY_CODE: Record<string, BrazilStateWorldInfo> = Object.fromEntries(
  BRAZIL_STATES_WORLD.map((s) => [s.code, s])
);
